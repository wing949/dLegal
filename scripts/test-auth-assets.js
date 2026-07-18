'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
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

async function main() {
    await new Promise((resolve, reject) => {
        server.once('error', reject).listen(port, '127.0.0.1', resolve);
    });

    const landing = await get('/', /^text\/html/);
    assert.match(landing, /Đăng nhập — DLegal/);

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
    assert.match(await get('/app', /^text\/html/), /dlegal-auth-pending/);
    assert.match(await get('/app/admin/users', /^text\/html/), /Quản trị người dùng/);
    assert.match(await get('/auth/action', /^text\/html/), /DLegal/);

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

    const missing = await fetch(`${origin}/assets/css/khong-ton-tai.css`);
    assert.equal(missing.status, 404);
    assert.match(missing.headers.get('content-type') || '', /^text\/plain/);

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
