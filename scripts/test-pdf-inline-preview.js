'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const vercel = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
const { LOCAL_DOC_FILES } = require(path.join(root, 'assets', 'js', 'data', 'legal-docs.js'));

const defaultHeaders = vercel.headers.find(entry => entry.source === '/(.*)');
const documentHeaders = vercel.headers.find(entry => entry.source === '/Tai_lieu_phap_ly_du_an/(.*)');

assert.ok(defaultHeaders, 'Thiếu header bảo mật mặc định.');
assert.ok(documentHeaders, 'Thiếu header dành riêng cho tệp pháp lý xem trực tiếp.');

const defaultHeaderMap = Object.fromEntries(defaultHeaders.headers.map(header => [header.key, header.value]));
const documentHeaderMap = Object.fromEntries(documentHeaders.headers.map(header => [header.key, header.value]));

assert.equal(defaultHeaderMap['X-Frame-Options'], 'DENY', 'Trang thông thường phải tiếp tục chống nhúng.');
assert.match(defaultHeaderMap['Content-Security-Policy'], /frame-ancestors 'none'/);
assert.equal(documentHeaderMap['X-Frame-Options'], 'SAMEORIGIN', 'PDF nội bộ chỉ được nhúng bởi chính ứng dụng.');
assert.match(documentHeaderMap['Content-Security-Policy'], /frame-ancestors 'self'/);

const pdfPaths = Object.values(LOCAL_DOC_FILES)
    .flat()
    .map(file => file.path)
    .filter(filePath => /\.pdf$/i.test(filePath));

assert.ok(pdfPaths.length > 0, 'Không tìm thấy PDF nào để kiểm tra.');

for (const relativePath of pdfPaths) {
    const absolutePath = path.join(root, relativePath);
    assert.ok(fs.existsSync(absolutePath), `Không tìm thấy PDF: ${relativePath}`);
    const signature = fs.readFileSync(absolutePath).subarray(0, 5).toString('ascii');
    assert.equal(signature, '%PDF-', `Tệp không đúng định dạng PDF: ${relativePath}`);
}

console.log('PDF inline preview contract: PASS');
console.log(`- ${pdfPaths.length} PDF tồn tại và có chữ ký %PDF-`);
console.log('- Trang ứng dụng vẫn chống nhúng; chỉ PDF nội bộ cho phép nhúng cùng nguồn.');
