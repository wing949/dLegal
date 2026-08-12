'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

function loadLocalEnv() {
    const envPath = path.join(ROOT, '.env');
    if (!fs.existsSync(envPath)) return;
    try {
        const content = fs.readFileSync(envPath, 'utf8');
        content.split(/\r?\n/).forEach(line => {
            const trimmed = line.trim();
            if (!trimmed || trimmed.startsWith('#')) return;
            const equalIndex = trimmed.indexOf('=');
            if (equalIndex > 0) {
                const key = trimmed.slice(0, equalIndex).trim();
                let value = trimmed.slice(equalIndex + 1).trim();
                if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
                    value = value.slice(1, -1);
                }
                if (!process.env[key] && value) {
                    process.env[key] = value;
                }
            }
        });
    } catch (_err) {
        // Ignore read errors
    }
}
loadLocalEnv();

const PORT = Number.parseInt(process.env.PORT || '4173', 10);
const HOST = process.env.HOST || '127.0.0.1';
const MAX_API_BODY_BYTES = 512 * 1024;
const MAX_CONTENT_TRANSLATION_BODY_BYTES = 128 * 1024;

const ROUTES = new Map([
    ['/', 'index.html'],
    ['/app', 'app.html'],
    ['/app/', 'app.html'],
    ['/app/admin/users', 'admin-users.html'],
    ['/app/admin/users/', 'admin-users.html'],
    ['/auth/action', 'auth-action.html'],
    ['/auth/action/', 'auth-action.html']
]);

const MIME_TYPES = new Map([
    ['.css', 'text/css; charset=utf-8'],
    ['.html', 'text/html; charset=utf-8'],
    ['.js', 'text/javascript; charset=utf-8'],
    ['.mjs', 'text/javascript; charset=utf-8'],
    ['.json', 'application/json; charset=utf-8'],
    ['.svg', 'image/svg+xml'],
    ['.png', 'image/png'],
    ['.jpg', 'image/jpeg'],
    ['.jpeg', 'image/jpeg'],
    ['.webp', 'image/webp'],
    ['.woff2', 'font/woff2'],
    ['.pdf', 'application/pdf']
]);

function resolveRequestPath(requestUrl) {
    const url = new URL(requestUrl, `http://${HOST}:${PORT}`);
    const routeFile = ROUTES.get(url.pathname);
    const decodedPath = routeFile || decodeURIComponent(url.pathname);
    if (decodedPath.includes('\0')) return null;
    const relativePath = decodedPath.replace(/^\/+/, '');
    const absolutePath = path.resolve(ROOT, relativePath || 'index.html');

    if (absolutePath !== ROOT && !absolutePath.startsWith(`${ROOT}${path.sep}`)) return null;
    return absolutePath;
}

function sendText(response, statusCode, message) {
    response.writeHead(statusCode, {
        'Cache-Control': 'no-store',
        'Content-Type': 'text/plain; charset=utf-8',
        'X-Content-Type-Options': 'nosniff'
    });
    response.end(message);
}

function handleAuthRpc(request, response) {
    if (!process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
        console.warn('[dev-server] Cảnh báo: Thiếu FIREBASE_SERVICE_ACCOUNT_JSON. Tạo file .env từ .env.example để xác thực Firebase Auth trên localhost.');
    }
    if (request.method !== 'POST') {
        require('../api/auth-rpc')(request, response);
        return;
    }

    const chunks = [];
    let totalBytes = 0;
    request.on('data', chunk => {
        totalBytes += chunk.length;
        if (totalBytes <= MAX_API_BODY_BYTES) chunks.push(chunk);
    });
    request.on('end', () => {
        if (totalBytes > MAX_API_BODY_BYTES) {
            response.writeHead(413, {
                'Cache-Control': 'no-store',
                'Content-Type': 'application/json; charset=utf-8',
                'X-Content-Type-Options': 'nosniff'
            });
            response.end(JSON.stringify({
                error: { code: 'payload-too-large', message: 'Nội dung yêu cầu vượt quá giới hạn cho phép.' }
            }));
            return;
        }
        request.body = Buffer.concat(chunks).toString('utf8');
        require('../api/auth-rpc')(request, response);
    });
    request.on('error', () => sendText(response, 400, 'Bad Request'));
}

function handleApiChat(request, response) {
    if (request.method !== 'POST' && request.method !== 'OPTIONS') {
        require('../api/chat')(request, response);
        return;
    }

    const chunks = [];
    let totalBytes = 0;
    request.on('data', chunk => {
        totalBytes += chunk.length;
        if (totalBytes <= MAX_API_BODY_BYTES) chunks.push(chunk);
    });
    request.on('end', () => {
        if (totalBytes > MAX_API_BODY_BYTES) {
            response.writeHead(413, {
                'Cache-Control': 'no-store',
                'Content-Type': 'application/json; charset=utf-8',
                'X-Content-Type-Options': 'nosniff'
            });
            response.end(JSON.stringify({ error: 'Nội dung yêu cầu vượt quá giới hạn cho phép.' }));
            return;
        }
        request.body = Buffer.concat(chunks).toString('utf8');
        require('../api/chat')(request, response);
    });
    request.on('error', () => sendText(response, 400, 'Bad Request'));
}

function handleContentTranslation(request, response) {
    if (request.method !== 'POST' && request.method !== 'OPTIONS') {
        require('../api/content-translation')(request, response);
        return;
    }

    const chunks = [];
    let totalBytes = 0;
    request.on('data', chunk => {
        totalBytes += chunk.length;
        if (totalBytes <= MAX_CONTENT_TRANSLATION_BODY_BYTES) chunks.push(chunk);
    });
    request.on('end', () => {
        if (totalBytes > MAX_CONTENT_TRANSLATION_BODY_BYTES) {
            response.writeHead(413, {
                'Cache-Control': 'no-store',
                'Content-Type': 'application/json; charset=utf-8',
                'X-Content-Type-Options': 'nosniff'
            });
            response.end(JSON.stringify({ error: 'Nội dung yêu cầu vượt quá giới hạn cho phép.' }));
            return;
        }
        request.body = Buffer.concat(chunks).toString('utf8');
        require('../api/content-translation')(request, response);
    });
    request.on('error', () => sendText(response, 400, 'Bad Request'));
}

function createDlegalServer() {
    return http.createServer((request, response) => {
    const requestUrl = new URL(request.url || '/', `http://${HOST}:${PORT}`);
    if (requestUrl.pathname === '/api/auth-rpc') {
        handleAuthRpc(request, response);
        return;
    }
    if (requestUrl.pathname === '/api/chat') {
        handleApiChat(request, response);
        return;
    }
    if (requestUrl.pathname === '/api/content-translation') {
        handleContentTranslation(request, response);
        return;
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') {
        sendText(response, 405, 'Method Not Allowed');
        return;
    }

    let filePath;
    try {
        filePath = resolveRequestPath(request.url || '/');
    } catch (error) {
        if (!(error instanceof URIError)) throw error;
        sendText(response, 400, 'Bad Request');
        return;
    }
    if (!filePath) {
        sendText(response, 400, 'Bad Request');
        return;
    }

    fs.stat(filePath, (statError, stat) => {
        if (statError || !stat.isFile()) {
            sendText(response, 404, 'Not Found');
            return;
        }

        const contentType = MIME_TYPES.get(path.extname(filePath).toLowerCase())
            || 'application/octet-stream';
        response.writeHead(200, {
            'Cache-Control': 'no-store',
            'Content-Length': stat.size,
            'Content-Type': contentType,
            'X-Content-Type-Options': 'nosniff'
        });

        if (request.method === 'HEAD') {
            response.end();
            return;
        }

        const stream = fs.createReadStream(filePath);
        stream.on('error', () => {
            if (!response.headersSent) sendText(response, 500, 'Internal Server Error');
            else response.destroy();
        });
        stream.pipe(response);
    });
    });
}

if (require.main === module) {
    const server = createDlegalServer();
    server.listen(PORT, HOST, () => {
        console.log(`DLegal local: http://localhost:${PORT}`);
        console.log('Nhấn Ctrl+C để dừng.');
    });
}

module.exports = { createDlegalServer };
