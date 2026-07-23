const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function readUtf8(relativePath) {
    return fs.readFileSync(path.join(__dirname, '..', relativePath), 'utf8');
}

const authClient = readUtf8('assets/js/auth-client.mjs');
const sessionSecurity = readUtf8('assets/js/session-security.js');
const authConfig = readUtf8('assets/js/firebase-config.js');

assert.match(authClient, /browserLocalPersistence/);
assert.doesNotMatch(authClient, /browserSessionPersistence/);
assert.match(authClient, /setPersistence\(auth, browserLocalPersistence\)/);

assert.match(sessionSecurity, /function getExpiry\(\)\s*\{\s*return 0;\s*\}/);
assert.doesNotMatch(sessionSecurity, /IDLE_TIMEOUT_MS|ABSOLUTE_TIMEOUT_MS|scheduleExpiryCheck|recordActivity/);
assert.doesNotMatch(sessionSecurity, /setTimeout\(/);
assert.match(sessionSecurity, /Người dùng chỉ mất phiên khi chủ động đăng xuất, xóa Cookies\/site data hoặc bị quản trị viên thu hồi phiên/);

assert.match(authConfig, /persistence:\s*"local"/);
assert.doesNotMatch(authConfig, /idleTimeoutMinutes|absoluteSessionHours/);

console.log('Persistent Firebase auth session contract checks passed.');
