'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');

const source = fs.readFileSync('mindmap.html', 'utf8');

assert.match(source, /00-design-tokens[.]css[?]v=20260819-01/, 'Mindmap phải tải token thiết kế hiện hành.');
assert.match(source, /<svg id="mindmap"><\/svg>/, 'Mindmap phải giữ vùng hiển thị SVG chính.');
assert.match(source, /"initialExpandLevel":2/, 'Mindmap phải chỉ mở hai cấp khi khởi tạo để sơ đồ còn đọc được.');
assert.match(source, /"maxInitialScale":1[.]15/, 'Mindmap phải có tỉ lệ khởi tạo dễ đọc trên desktop.');
assert.match(source, /"fitRatio":0[.]82/, 'Mindmap phải chừa khoảng thở quanh sơ đồ.');
assert.match(source, /"maxWidth":window[.]innerWidth <= 620 \? 160 : 320/, 'Mindmap phải thu hẹp chiều rộng nhãn riêng cho mobile.');
assert.match(source, /@media \(max-width: 620px\)[\s\S]*?[.]mm-toolbar[\s\S]*?bottom: 12px !important;/, 'Toolbar Mindmap phải có khoảng chạm an toàn trên mobile.');

console.log('Mindmap UI contract passed.');
