const assert = require('node:assert/strict');

process.env.NODE_ENV = 'test';
process.env.Z_AI_API_KEY = 'test-key';
process.env.DLEGAL_ALLOWED_ORIGINS = 'https://legal.dacvn.top,https://portal.dacvn.com.vn';
delete process.env.Z_AI_MODEL;
delete process.env.Z_AI_API_URL;

const chatApi = require('../api/chat');
chatApi.__test__.setRequestAuthenticator(async () => ({
    uid: 'test-editor',
    email: 'test-editor@dacvn.com.vn',
    role: 'editor'
}));

function invokeChatApi(origin) {
    const body = {
        messages: [{
            role: 'user',
            content: 'Đối tượng áp dụng Luật Đầu tư 143/2025/QH15'
        }]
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
    const originalFetch = global.fetch;
    global.fetch = async (url, options) => {
        upstreamRequest = {
            url,
            headers: options.headers,
            body: JSON.parse(options.body)
        };
        return {
            ok: true,
            status: 200,
            text: async () => JSON.stringify({
                model: 'GLM-5.2',
                choices: [{
                    message: {
                        content: 'Kết luận: Nội dung phải được đối chiếu theo nguồn đã truy xuất. [S1]'
                    }
                }]
            })
        };
    };

    try {
        const response = await invokeChatApi('https://portal.dacvn.com.vn');
        assert.equal(response.statusCode, 200);
        assert.equal(response.headers['access-control-allow-origin'], 'https://portal.dacvn.com.vn');
        assert.equal(upstreamRequest.url, 'https://api.z.ai/api/coding/paas/v4/chat/completions');
        assert.equal(upstreamRequest.body.model, 'GLM-5.2');
        assert.match(upstreamRequest.headers['Accept-Language'], /^vi-VN/);
        assert.equal(response.body.citationValidation.valid, true);

        process.env.Z_AI_API_URL = 'https://stale.example.invalid/chat';
        process.env.Z_AI_MODEL = '"legacy-model"';
        const staleConfigResponse = await invokeChatApi('https://legal.dacvn.top');
        assert.equal(staleConfigResponse.statusCode, 200);
        assert.equal(upstreamRequest.url, 'https://api.z.ai/api/coding/paas/v4/chat/completions');
        assert.equal(upstreamRequest.body.model, 'GLM-5.2');

        const rejected = await invokeChatApi('https://evil.example');
        assert.equal(rejected.statusCode, 403);
        assert.equal(rejected.body.error, 'Origin không được phép.');

        process.env.VERCEL_ENV = 'production';
        const rejectedLocalOrigin = await invokeChatApi('http://localhost:4173');
        assert.equal(rejectedLocalOrigin.statusCode, 403);
        delete process.env.VERCEL_ENV;
    } finally {
        delete process.env.VERCEL_ENV;
        delete process.env.Z_AI_API_URL;
        delete process.env.Z_AI_MODEL;
        global.fetch = originalFetch;
    }

    console.log('Chat API configuration and upstream contract checks passed.');
}

run().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
