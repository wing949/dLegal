'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const PORT = Number.parseInt(process.env.PORT || '4173', 10);
const HOST = process.env.HOST || '127.0.0.1';
const MAX_API_BODY_BYTES = 512 * 1024;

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
    const relativePath = routeFile || decodeURIComponent(url.pathname).replace(/^\/+/, '');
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

    if (request.method !== 'GET' && request.method !== 'HEAD') {
        sendText(response, 405, 'Method Not Allowed');
        return;
    }

    const filePath = resolveRequestPath(request.url || '/');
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
