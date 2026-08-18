'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const { createDlegalServer } = require('./dev-server');

const port = 43000 + (process.pid % 1000);
const origin = `http://127.0.0.1:${port}`;
const server = createDlegalServer();

async function get(pathname, expectedType) {
    const response = await fetch(`${origin}${pathname}`);
    assert.equal(response.status, 200, `${pathname} phải trả HTTP 200`);
    assert.match(
        response.headers.get('content-type') || '',
        expectedType,
        `${pathname} trả sai Content-Type`
    );
    return response.text();
}

function rawGet(pathname) {
    return new Promise((resolve, reject) => {
        const request = http.get({
            hostname: '127.0.0.1',
            port,
            path: pathname
        }, response => {
            response.resume();
            response.once('end', () => resolve(response));
        });
        request.once('error', reject);
    });
}

async function main() {
    await new Promise((resolve, reject) => {
        server.once('error', reject).listen(port, '127.0.0.1', resolve);
    });

    const landing = await get('/', /^text\/html/);
    assert.match(landing, /Đăng nhập — DLegal/);
    assert.match(
        landing,
        /<link rel="icon" type="image\/png" href="\/assets\/images\/dlegal-favicon\.png\?v=20260725-01">/,
        'Trang đăng nhập phải khai báo favicon DLegal'
    );

    const localAssets = [...landing.matchAll(/(?:href|src)="([.][/]assets\/[^"?]+)(?:[?][^"]*)?"/g)]
        .map(match => match[1].slice(1));
    assert.ok(localAssets.length >= 5, 'Landing phải khai báo đủ CSS, font, ảnh và JavaScript nội bộ.');

    const assetTypes = {
        css: /^text\/css/,
        webp: /^image\/webp/,
        woff2: /^font\/woff2/
    };
    for (const assetPath of localAssets) {
        const extension = assetPath.split('.').pop();
        const expectedType = assetTypes[extension]
            || /^(text\/javascript|application\/javascript|font\/|text\/css)/;
        await get(assetPath, expectedType);
    }

    await get('/assets/js/auth-client.mjs', /^text\/javascript/);
    await get('/assets/js/profile-avatar.mjs', /^text\/javascript/);
    const favicon = await fetch(`${origin}/assets/images/dlegal-favicon.png`);
    assert.equal(favicon.status, 200, 'Favicon DLegal phải tải được');
    assert.match(favicon.headers.get('content-type') || '', /^image\/png/, 'Favicon phải trả đúng MIME image/png');
    assert.ok(Number(favicon.headers.get('content-length')) > 0, 'Favicon không được rỗng');

    const app = await get('/app', /^text\/html/);
    assert.match(app, /dlegal-auth-pending/);
    assert.match(app, /dlegal-favicon\.png\?v=20260725-01/);
    const admin = await get('/app/admin/users', /^text\/html/);
    assert.match(admin, /Quản trị hệ thống/);
    assert.match(admin, /Quyền vai trò/);
    assert.match(admin, /dlegal-favicon\.png\?v=20260725-01/);
    const authAction = await get('/auth/action', /^text\/html/);
    assert.match(authAction, /DLegal/);
    assert.match(authAction, /dlegal-favicon\.png\?v=20260725-01/);

    const rpc = await fetch(`${origin}/api/auth-rpc`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Origin: origin
        },
        body: JSON.stringify({ action: 'bootstrapSession', data: {} })
    });
    assert.equal(rpc.status, 401, 'RPC local phải chạy và từ chối request chưa xác thực');
    const rpcBody = await rpc.json();
    assert.equal(rpcBody?.error?.code, 'unauthenticated');

    const signatureDownload = await fetch(`${origin}/api/investor-signature-document?locale=en&procedures=CP1&download=1`);
    assert.equal(signatureDownload.status, 200, 'Máy chủ localhost phải phục vụ Word đã lọc theo checklist');
    assert.equal(
        signatureDownload.headers.get('content-type'),
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'Tệp Word đã lọc trên localhost phải trả MIME DOCX'
    );
    assert.match(
        signatureDownload.headers.get('content-disposition') || '',
        /^attachment; filename="FDI_MEMO_02_DE_NGHI_CDT_KY_TEN_DONG_DAU_VN_EN_CP1\.docx"$/,
        'Nút tải localhost phải nhận tên tệp .docx, không phải tên route .txt'
    );
    assert.ok((await signatureDownload.arrayBuffer()).byteLength > 1024, 'Tệp Word đã lọc trên localhost không được rỗng');

    const translationPreflight = await fetch(`${origin}/api/content-translation`, {
        method: 'OPTIONS',
        headers: {
            Origin: origin,
            'Access-Control-Request-Method': 'POST'
        }
    });
    assert.equal(translationPreflight.status, 204, 'Dịch nội dung cục bộ phải nhận preflight an toàn');
    assert.match(
        translationPreflight.headers.get('access-control-allow-methods') || '',
        /POST/,
        'Dịch nội dung chỉ cho phép POST'
    );
    assert.equal(
        translationPreflight.headers.get('x-content-type-options'),
        'nosniff',
        'Phản hồi dịch nội dung phải chặn suy diễn MIME'
    );

    const missing = await fetch(`${origin}/assets/css/khong-ton-tai.css`);
    assert.equal(missing.status, 404);
    assert.match(missing.headers.get('content-type') || '', /^text\/plain/);

    const malformedPath = await rawGet('/%');
    assert.equal(malformedPath.statusCode, 400, 'Percent-encoding hỏng phải trả HTTP 400');
    const nullBytePath = await rawGet('/%00');
    assert.equal(nullBytePath.statusCode, 400, 'Đường dẫn chứa null byte phải trả HTTP 400');
    await get('/app', /^text\/html/);

    console.log('Auth static assets, MIME types and clean routes passed.');
}

main()
    .catch(error => {
        console.error(error);
        process.exitCode = 1;
    })
    .finally(() => new Promise(resolve => {
        server.close(() => resolve());
    }));
