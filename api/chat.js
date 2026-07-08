const DEFAULT_ZAI_ENDPOINT = 'https://api.z.ai/api/paas/v4/chat/completions';
const DEFAULT_MODEL = 'glm-5.2';
const DEFAULT_WEB_SEARCH_ENDPOINT = 'https://api.tavily.com/search';
const MAX_MESSAGES = 16;
const MAX_MESSAGE_LENGTH = 6000;
const MAX_CONTEXT_LENGTH = 32000;
const MAX_WEB_RESULTS = 5;

function sendJson(res, statusCode, payload) {
    res.statusCode = statusCode;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(payload));
}

function normalizeMessages(messages) {
    if (!Array.isArray(messages)) return [];

    return messages
        .filter(item => item && typeof item.content === 'string')
        .slice(-MAX_MESSAGES)
        .map(item => ({
            role: item.role === 'assistant' ? 'assistant' : 'user',
            content: item.content.slice(0, MAX_MESSAGE_LENGTH)
        }));
}

function getLatestUserQuestion(messages) {
    const latest = [...messages].reverse().find(message => message.role === 'user' && message.content);
    return latest?.content || '';
}

function normalizeContext(context) {
    if (!context || typeof context !== 'object') return '';

    const parts = [];
    if (typeof context.page === 'string') parts.push(`Màn hình hiện tại: ${context.page.slice(0, 200)}`);
    if (typeof context.project === 'string') parts.push(`Dự án đang xem: ${context.project.slice(0, 8000)}`);
    if (typeof context.roadmap === 'string') parts.push(`Quy trình đầu tư:\n${context.roadmap.slice(0, 5000)}`);
    if (typeof context.legalDocs === 'string') parts.push(`Thư viện văn bản:\n${context.legalDocs.slice(0, 7000)}`);
    if (typeof context.technicalStandards === 'string') parts.push(`Quy chuẩn, tiêu chuẩn kỹ thuật trong repo:\n${context.technicalStandards.slice(0, 12000)}`);
    if (typeof context.legalBasis === 'string') parts.push(`Căn cứ pháp lý trích yếu:\n${context.legalBasis.slice(0, 5000)}`);
    if (typeof context.internalTemplates === 'string') parts.push(`Biểu mẫu nội bộ và dữ liệu trong repo:\n${context.internalTemplates.slice(0, 6000)}`);

    return parts.join('\n\n').slice(0, MAX_CONTEXT_LENGTH);
}

function formatWebResults(results) {
    if (!Array.isArray(results) || !results.length) return '';
    return results.slice(0, MAX_WEB_RESULTS).map((item, index) => {
        const title = item?.title || item?.url || `Kết quả ${index + 1}`;
        const url = item?.url || '';
        const content = item?.content || item?.snippet || item?.raw_content || '';
        return [
            `${index + 1}. ${title}`,
            url ? `URL: ${url}` : '',
            content ? `Tóm tắt: ${String(content).slice(0, 900)}` : ''
        ].filter(Boolean).join('\n');
    }).join('\n\n');
}

async function fetchWebSearchContext(query) {
    const apiKey = process.env.WEB_SEARCH_API_KEY || process.env.TAVILY_API_KEY;
    if (!apiKey) {
        return {
            warning: 'Người dùng đã bật tra cứu web, nhưng server chưa cấu hình WEB_SEARCH_API_KEY hoặc TAVILY_API_KEY trên Vercel.'
        };
    }

    const endpoint = process.env.WEB_SEARCH_API_URL || DEFAULT_WEB_SEARCH_ENDPOINT;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    try {
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                query,
                max_results: MAX_WEB_RESULTS,
                search_depth: 'basic',
                include_answer: false,
                include_raw_content: false
            }),
            signal: controller.signal
        });

        const rawText = await response.text();
        let data = {};
        try {
            data = rawText ? JSON.parse(rawText) : {};
        } catch (error) {
            data = { raw: rawText };
        }

        if (!response.ok) {
            return {
                warning: data?.error || data?.message || `Search API trả về lỗi HTTP ${response.status}.`
            };
        }

        const webContext = formatWebResults(data?.results);
        return {
            context: webContext,
            warning: webContext ? '' : 'Search API không trả về kết quả phù hợp.'
        };
    } catch (error) {
        const isAbort = error?.name === 'AbortError';
        return {
            warning: isAbort ? 'Search API phản hồi quá lâu.' : `Không thể kết nối Search API: ${error?.message || String(error)}`
        };
    } finally {
        clearTimeout(timeout);
    }
}

function extractAssistantPayload(data) {
    const choice = data?.choices?.[0] || {};
    const message = choice.message || {};
    const answer = message.content || choice.text || data?.output_text || '';
    const thinking =
        message.reasoning_content ||
        message.reasoningContent ||
        message.thinking ||
        data?.reasoning_content ||
        data?.thinking ||
        '';

    return {
        answer: String(answer || '').trim(),
        thinking: String(thinking || '').trim(),
        usage: data?.usage || null,
        model: data?.model || null
    };
}

module.exports = async function handler(req, res) {
    if (req.method === 'OPTIONS') {
        res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
        return sendJson(res, 204, {});
    }

    if (req.method !== 'POST') {
        return sendJson(res, 405, { error: 'Method not allowed' });
    }

    const apiKey = process.env.Z_AI_API_KEY;
    if (!apiKey) {
        return sendJson(res, 500, {
            error: 'Z_AI_API_KEY chưa được cấu hình trên Vercel Environment Variables.'
        });
    }

    let body = req.body && typeof req.body === 'object' ? req.body : {};
    if (typeof req.body === 'string') {
        try {
            body = JSON.parse(req.body);
        } catch (error) {
            return sendJson(res, 400, { error: 'Body JSON không hợp lệ.' });
        }
    }
    const messages = normalizeMessages(body.messages);
    const latestQuestion = getLatestUserQuestion(messages);
    const wantsWebSearch = body.webSearch === true;

    if (!messages.length) {
        return sendJson(res, 400, { error: 'Thiếu nội dung hội thoại.' });
    }

    const webSearch = wantsWebSearch ? await fetchWebSearchContext(latestQuestion) : {};
    const contextText = [
        normalizeContext(body.context),
        webSearch.context ? `Kết quả tra cứu web mới nhất:\n${webSearch.context}` : '',
        webSearch.warning ? `Ghi chú tra cứu web: ${webSearch.warning}` : ''
    ].filter(Boolean).join('\n\n').slice(0, MAX_CONTEXT_LENGTH);

    const systemPrompt = [
        'Bạn là Trợ lý AI pháp lý cho ứng dụng Thông tin pháp lý dự án đầu tư xây dựng.',
        'Trả lời bằng tiếng Việt, ngắn gọn, thực dụng, ưu tiên dự án công nghiệp/KCN/CCN.',
        'Ưu tiên dữ liệu repo trong ngữ cảnh. Nếu người dùng bật tra cứu web và có kết quả web, có thể bổ sung thông tin từ web nhưng phải nêu nguồn/URL ngắn gọn.',
        'Khi không chắc, nói rõ cần kiểm tra văn bản gốc hoặc nguồn chính thức.',
        'Luôn nêu tên văn bản, điều/khoản/mẫu nếu dữ liệu ngữ cảnh có sẵn. Không bịa số điều, số mẫu hoặc hiệu lực.',
        'Không đưa ra tư vấn pháp lý thay thế ý kiến luật sư/cơ quan có thẩm quyền.',
        contextText ? `Ngữ cảnh ứng dụng:\n${contextText}` : ''
    ].filter(Boolean).join('\n\n');

    const endpoint = process.env.Z_AI_API_URL || DEFAULT_ZAI_ENDPOINT;
    const model = process.env.Z_AI_MODEL || DEFAULT_MODEL;

    try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 60000);

        const upstreamResponse = await fetch(endpoint, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                model,
                stream: false,
                temperature: 0.2,
                messages: [
                    { role: 'system', content: systemPrompt },
                    ...messages
                ]
            }),
            signal: controller.signal
        });

        clearTimeout(timeout);

        const rawText = await upstreamResponse.text();
        let upstreamData = {};
        try {
            upstreamData = rawText ? JSON.parse(rawText) : {};
        } catch (error) {
            upstreamData = { raw: rawText };
        }

        if (!upstreamResponse.ok) {
            return sendJson(res, upstreamResponse.status, {
                error: upstreamData?.error?.message || upstreamData?.message || 'Z.ai API trả về lỗi.',
                detail: upstreamData?.error?.code || upstreamData?.code || null
            });
        }

        const payload = extractAssistantPayload(upstreamData);
        if (!payload.answer) {
            return sendJson(res, 502, {
                error: 'Z.ai API không trả về nội dung trả lời.',
                detail: upstreamData
            });
        }

        return sendJson(res, 200, payload);
    } catch (error) {
        const isAbort = error?.name === 'AbortError';
        return sendJson(res, isAbort ? 504 : 500, {
            error: isAbort ? 'Z.ai API phản hồi quá lâu.' : 'Không thể kết nối Z.ai API.',
            detail: error?.message || String(error)
        });
    }
};
