'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

function loadLocalEnv() {
    // `.env.local` chứa credential chỉ dùng trên máy phát triển và đã được
    // gitignore. `.env` giữ các mặc định không bí mật. Giá trị trong file ưu
    // tiên hoặc process hiện tại không bị file đọc sau ghi đè.
    const envPaths = ['.env.local', '.env'].map(fileName => path.join(ROOT, fileName));
    const loadedKeys = new Set();
    envPaths.forEach(envPath => {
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
                if (!loadedKeys.has(key) && !process.env[key] && value && value !== '[SENSITIVE]') {
                    process.env[key] = value;
                    loadedKeys.add(key);
                }
            }
        });
        } catch (_err) {
            // Bỏ qua file local không đọc được; API sẽ trả lỗi cấu hình rõ ràng.
        }
    });
}
loadLocalEnv();

function loadFirebaseCliCredential() {
    if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || process.env.GOOGLE_APPLICATION_CREDENTIALS) return;
    try {
        const globalRoot = process.platform === 'win32'
            ? path.join(process.env.APPDATA || '', 'npm', 'node_modules')
            : path.join(process.env.HOME || '', '.npm-global', 'lib', 'node_modules');
        const { configstore } = require(path.join(globalRoot, 'firebase-tools', 'lib', 'configstore'));
        const firebaseApi = require(path.join(globalRoot, 'firebase-tools', 'lib', 'api'));
        const tokens = configstore.get('tokens');
        if (!tokens?.refresh_token) return;
        const credential = {
            client_id: firebaseApi.clientId(),
            client_secret: firebaseApi.clientSecret(),
            refresh_token: tokens.refresh_token,
            type: 'authorized_user',
            quota_project_id: process.env.FIREBASE_PROJECT_ID || 'dlegal-7678-c7a28'
        };
        const credentialDirectory = path.join(ROOT, '.firebase');
        const credentialPath = path.join(credentialDirectory, 'dlegal-local-adc.json');
        fs.mkdirSync(credentialDirectory, { recursive: true });
        fs.writeFileSync(credentialPath, JSON.stringify(credential), { encoding: 'utf8', mode: 0o600 });
        process.env.GOOGLE_APPLICATION_CREDENTIALS = credentialPath;
    } catch (_error) {
        // Không có Firebase CLI login: dev server sẽ báo thiếu credential khi gọi Auth RPC.
    }
}
loadFirebaseCliCredential();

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
    ['/auth/action/', 'auth-action.html'],
    ['/flowchart', 'flowchart.html'],
    ['/flowchart/', 'flowchart.html'],
    ['/mindmap', 'mindmap.html'],
    ['/mindmap/', 'mindmap.html']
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
    let routeFile = ROUTES.get(url.pathname);
    if (!routeFile && url.pathname.startsWith('/app/assets/')) {
        url.pathname = url.pathname.replace(/^\/app/, '');
    } else if (!routeFile && url.pathname.startsWith('/app/')) {
        routeFile = 'app.html';
    }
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
    if (!process.env.FIREBASE_SERVICE_ACCOUNT_JSON && !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
        console.warn('[dev-server] Cảnh báo: Thiếu Firebase Admin credential. Hãy đăng nhập Firebase CLI hoặc cấu hình FIREBASE_SERVICE_ACCOUNT_JSON.');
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
    if (requestUrl.pathname === '/api/investor-signature-document') {
        request.query = Object.fromEntries(requestUrl.searchParams.entries());
        require('../api/investor-signature-document')(request, response);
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
