const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function readRepoFile(relativePath) {
    return fs.readFileSync(path.resolve(__dirname, relativePath), 'utf8');
}

process.env.NODE_ENV = 'test';
process.env.NVIDIA_API_KEY = 'test-key';
process.env.Z_AI_API_KEY = 'legacy-nvidia-test-key';
process.env.DLEGAL_ALLOWED_ORIGINS = 'https://legal.dacvn.top,https://portal.dacvn.com.vn';
delete process.env.NVIDIA_AI_MODEL;
delete process.env.NVIDIA_API_URL;

const chatApi = require('../api/chat');
chatApi.__test__.setRequestAuthenticator(async () => ({
    uid: 'test-editor',
    email: 'test-editor@dacvn.com.vn',
    role: 'editor'
}));

function invokeChatApi(origin, options = {}) {
    const body = {
        messages: options.messages || [{
            role: 'user',
            content: options.question || 'Cơ quan thẩm định quy hoạch thực hiện những việc gì?'
        }],
        webSearch: options.webSearch === true
    };
    const payload = JSON.stringify(body);
    const headers = {};

    return new Promise((resolve, reject) => {
        const response = {
            statusCode: 200,
            setHeader(name, value) {
                headers[String(name).toLowerCase()] = value;
            },
            end(content) {
                try {
                    resolve({
                        statusCode: this.statusCode,
                        headers,
                        body: JSON.parse(content)
                    });
                } catch (error) {
                    reject(error);
                }
            }
        };

        Promise.resolve(chatApi({
            method: 'POST',
            headers: {
                origin,
                host: options.host || 'legal.dacvn.top',
                'sec-fetch-site': options.fetchSite || 'same-origin',
                'content-length': String(Buffer.byteLength(payload, 'utf8')),
                'x-forwarded-for': '127.0.0.21'
            },
            socket: { remoteAddress: '127.0.0.21' },
            body
        }, response)).catch(reject);
    });
}

async function run() {
    let upstreamRequest = null;
    let webSearchRequest = null;
    let modelAnswer = 'Kết luận: Nội dung phải được đối chiếu theo nguồn đã truy xuất. [S1]';
    const originalFetch = global.fetch;
    global.fetch = async (url, options) => {
        const request = {
            url,
            headers: options.headers,
            body: JSON.parse(options.body)
        };

        if (url === 'https://api.tavily.com/search') {
            webSearchRequest = request;
            return {
                ok: true,
                status: 200,
                text: async () => JSON.stringify({
                    results: [{
                        title: 'Nguồn thử nghiệm',
                        url: 'https://example.test/legal-source',
                        content: 'Nội dung nguồn thử nghiệm có thể kiểm chứng.'
                    }]
                })
            };
        }

        upstreamRequest = request;
        return {
            ok: true,
            status: 200,
            text: async () => JSON.stringify({
                model: 'z-ai/glm-5.2',
                choices: [{
                    message: {
                        content: modelAnswer
                    }
                }]
            })
        };
    };

    try {
        const response = await invokeChatApi('https://portal.dacvn.com.vn');
        assert.equal(response.statusCode, 200);
        assert.equal(response.headers['access-control-allow-origin'], 'https://portal.dacvn.com.vn');
        assert.equal(upstreamRequest.url, 'https://integrate.api.nvidia.com/v1/chat/completions');
        assert.equal(upstreamRequest.body.model, 'z-ai/glm-5.2');
        assert.equal(upstreamRequest.body.max_tokens, 640);
        assert.equal(upstreamRequest.body.stream, true);
        assert.deepEqual(upstreamRequest.body.chat_template_kwargs, { enable_thinking: false });
        assert.equal(upstreamRequest.headers.Accept, 'text/event-stream');
        assert.match(readRepoFile('../api/chat.js'), /AI_UPSTREAM_TIMEOUT_MS\s*=\s*35\s*\*\s*1000/);
        assert.match(readRepoFile('../vercel.json'), /"api\/chat\.js"\s*:\s*\{\s*"maxDuration"\s*:\s*300\s*\}/);
        assert.match(upstreamRequest.headers['Accept-Language'], /^vi-VN/);
        assert.equal(upstreamRequest.headers.Authorization, 'Bearer test-key');
        assert.equal(response.body.citationValidation.valid, true);
        assert.match(upstreamRequest.body.messages[0].content, /5 trục: đối tượng, hành vi, tác động, phạm vi và thời điểm/i);
        assert.match(upstreamRequest.body.messages[0].content, /Kết luận; Căn cứ; Việc cần làm; Lưu ý/);

        const longConversation = Array.from({ length: 15 }, (_, index) => ({
            role: index % 2 === 0 ? 'user' : 'assistant',
            content: `${index % 2 === 0 ? 'Câu hỏi' : 'Câu trả lời'} ${index} ${'x'.repeat(3_000)}`
        }));
        longConversation[14] = {
            role: 'user',
            content: 'Cơ quan thẩm định quy hoạch thực hiện những việc gì?'
        };
        upstreamRequest = null;
        await invokeChatApi('https://legal.dacvn.top', { messages: longConversation });
        const modelConversation = upstreamRequest.body.messages.slice(1);
        assert(modelConversation.length <= 6, 'The NVIDIA prompt retained too much chat history.');
        assert.equal(modelConversation[0].role, 'user');
        assert.equal(modelConversation.at(-1).content, 'Cơ quan thẩm định quy hoạch thực hiện những việc gì?');
        assert(modelConversation.every((message, index) => index === 0 || message.role !== modelConversation[index - 1].role), 'The compacted conversation is not alternating.');
        assert(modelConversation.filter(message => message.role === 'assistant').every(message => message.content.length <= 900), 'An earlier assistant answer was not clipped for NVIDIA.');

        upstreamRequest = null;
        const templateResponse = await invokeChatApi('https://legal.dacvn.top', {
            question: 'Gửi tôi tờ trình quy hoạch tổng mặt bằng'
        });
        assert.equal(templateResponse.statusCode, 200);
        assert.equal(upstreamRequest, null, 'A trusted template request must not wait for the AI provider.');
        assert.equal(templateResponse.body.sourceStatus, 'template_catalog');
        assert.equal(templateResponse.body.citationValidation.status, 'trusted-template-catalog');
        assert.match(templateResponse.body.answer, /Mẫu 05 - Phụ lục III/);
        assert.match(templateResponse.body.answer, /Mẫu 07 - Phụ lục III/);
        assert.match(templateResponse.body.answer, /Tải Mẫu 05 - Phụ lục III/);

        upstreamRequest = null;
        const directEvidenceResponse = await invokeChatApi('https://legal.dacvn.top', {
            question: 'Đối tượng áp dụng Luật Đầu tư 143/2025/QH15 là ai?'
        });
        assert.equal(directEvidenceResponse.statusCode, 200);
        assert.equal(upstreamRequest, null, 'A direct legal fact must not wait for the AI provider.');
        assert.equal(directEvidenceResponse.body.sourceMetadata.answerMode, 'direct-evidence');
        assert.equal(directEvidenceResponse.body.citationValidation.valid, true);
        assert.match(directEvidenceResponse.body.answer, /nhà đầu tư và cơ quan, tổ chức, cá nhân/i);

        upstreamRequest = null;
        const planningClarificationResponse = await invokeChatApi('https://legal.dacvn.top', {
            question: 'Dự án <10 ha thì làm quy hoạch gì'
        });
        assert.equal(planningClarificationResponse.statusCode, 200);
        assert.equal(upstreamRequest, null, 'A planning threshold answer with direct evidence must not wait for the AI provider.');
        assert.equal(planningClarificationResponse.body.sourceMetadata.answerMode, 'direct-evidence');
        assert.equal(planningClarificationResponse.body.citationValidation.valid, true);
        assert.match(planningClarificationResponse.body.answer, /quy hoạch tổng mặt bằng theo quy trình rút gọn/i);

        upstreamRequest = null;
        const planningDossierResponse = await invokeChatApi('https://legal.dacvn.top', {
            question: 'Hồ sơ quy hoạch 1/500 gồm những gì?'
        });
        assert.equal(planningDossierResponse.statusCode, 200);
        assert.equal(upstreamRequest, null, 'A planning dossier answer with direct evidence must not wait for the AI provider.');
        assert.equal(planningDossierResponse.body.sourceMetadata.answerMode, 'direct-evidence');
        assert.equal(planningDossierResponse.body.citationValidation.valid, true);
        assert.match(planningDossierResponse.body.answer, /Tờ trình kèm hồ sơ quy hoạch đã hoàn thiện/i);

        modelAnswer = 'Kết luận này không có trích dẫn nguồn.';
        const fallbackResponse = await invokeChatApi('https://legal.dacvn.top');
        assert.equal(fallbackResponse.statusCode, 200);
        assert.equal(fallbackResponse.body.citationValidation.valid, true);
        assert.equal(fallbackResponse.body.evidenceStatus, 'sufficient_evidence');
        assert.equal(fallbackResponse.body.sourceMetadata.answerMode, 'citation-fallback-unavailable');
        assert.equal(fallbackResponse.body.sourceMetadata.modelCitationValidation.valid, false);
        assert.match(fallbackResponse.body.answer, /Chưa thể tạo câu trả lời đáng tin cậy/i);
        assert.match(fallbackResponse.body.answer, /\[S1\]/);
        assert.deepEqual(fallbackResponse.body.sources.filter(source => source.cited).map(source => source.id), ['S1']);
        modelAnswer = 'Kết luận: Nội dung phải được đối chiếu theo nguồn đã truy xuất. [S1]';

        process.env.TAVILY_API_KEY = 'tavily-test-key';
        const webResearchResponse = await invokeChatApi('https://legal.dacvn.top', { webSearch: true });
        assert.equal(webResearchResponse.statusCode, 200);
        assert.equal(webSearchRequest.url, 'https://api.tavily.com/search');
        assert.equal(webSearchRequest.headers.Authorization, 'Bearer tavily-test-key');
        assert.equal(webSearchRequest.body.query, 'Cơ quan thẩm định quy hoạch thực hiện những việc gì?');
        assert.equal(webSearchRequest.body.max_results, 5);
        assert.equal(upstreamRequest.url, 'https://integrate.api.nvidia.com/v1/chat/completions');
        delete process.env.TAVILY_API_KEY;

        delete process.env.NVIDIA_API_KEY;
        const legacyKeyResponse = await invokeChatApi('https://legal.dacvn.top');
        assert.equal(legacyKeyResponse.statusCode, 200);
        assert.equal(upstreamRequest.headers.Authorization, 'Bearer legacy-nvidia-test-key');
        process.env.NVIDIA_API_KEY = 'test-key';

        process.env.NVIDIA_API_URL = 'https://stale.example.invalid/chat';
        process.env.NVIDIA_AI_MODEL = '"legacy-model"';
        const staleConfigResponse = await invokeChatApi('https://legal.dacvn.top');
        assert.equal(staleConfigResponse.statusCode, 200);
        assert.equal(upstreamRequest.url, 'https://integrate.api.nvidia.com/v1/chat/completions');
        assert.equal(upstreamRequest.body.model, 'z-ai/glm-5.2');

        const compactedKnowledge = chatApi.__test__.compactKnowledgeForModel({
            context: '[S1] Nguồn một\n' + 'a'.repeat(12_100) + '\n\n[S2] Nguồn hai\nNội dung hai',
            sources: [{ id: 'S1' }, { id: 'S2' }],
            retrieval: { selectedChunks: 2 }
        });
        assert.equal(compactedKnowledge.context.length, 6_000);
        assert.deepEqual(compactedKnowledge.sources.map(source => source.id), ['S1']);
        assert.equal(compactedKnowledge.retrieval.selectedChunks, 1);

        const structuredResponse = chatApi.__test__.normalizeStructuredResponse([
            'Kết luận: Có thể tiếp tục theo căn cứ đã truy xuất. [S1]',
            'Căn cứ: - Nguồn nội bộ liên quan. [S1]',
            'Việc cần làm: - Đối chiếu bản gốc trước khi nộp hồ sơ. [S1]',
            'Lưu ý: [Giả định] Chưa có thời điểm áp dụng cụ thể.'
        ].join('\n'), [{ id: 'S1', cited: true }]);
        assert.match(structuredResponse.conclusion, /Có thể tiếp tục/);
        assert.match(structuredResponse.libraryBasis, /Nguồn nội bộ/);
        assert.match(structuredResponse.recommendedActions, /Đối chiếu bản gốc/);
        assert.match(structuredResponse.notes, /Giả định/);

        const streamedPayload = chatApi.__test__.parseNvidiaSsePayload([
            'data: {"model":"z-ai/glm-5.2","choices":[{"delta":{"reasoning_content":"Lý do. "}}]}',
            '',
            'data: {"choices":[{"delta":{"content":"Kết luận: Có căn cứ. [S1]"}}]}',
            '',
            'data: [DONE]'
        ].join('\n'));
        assert.equal(streamedPayload.model, 'z-ai/glm-5.2');
        assert.equal(streamedPayload.choices[0].message.reasoning_content, 'Lý do. ');
        assert.equal(streamedPayload.choices[0].message.content, 'Kết luận: Có căn cứ. [S1]');

        const rejected = await invokeChatApi('https://evil.example');
        assert.equal(rejected.statusCode, 403);
        assert.equal(rejected.body.error, 'Origin không được phép.');

        const configuredOrigins = process.env.DLEGAL_ALLOWED_ORIGINS;
        delete process.env.DLEGAL_ALLOWED_ORIGINS;
        const dynamicDomainResponse = await invokeChatApi('https://legal.dacvn.top');
        assert.equal(dynamicDomainResponse.statusCode, 200);
        process.env.DLEGAL_ALLOWED_ORIGINS = configuredOrigins;

        process.env.VERCEL_ENV = 'production';
        const rejectedLocalOrigin = await invokeChatApi('http://localhost:4173');
        assert.equal(rejectedLocalOrigin.statusCode, 403);
        delete process.env.VERCEL_ENV;
    } finally {
        delete process.env.VERCEL_ENV;
        delete process.env.NVIDIA_API_URL;
        delete process.env.NVIDIA_AI_MODEL;
        delete process.env.NVIDIA_API_KEY;
        delete process.env.Z_AI_API_KEY;
        delete process.env.TAVILY_API_KEY;
        global.fetch = originalFetch;
    }

    console.log('Chat API configuration and upstream contract checks passed.');
}

run().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
