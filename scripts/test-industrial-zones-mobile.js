'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { TextDecoder } = require('node:util');

const root = path.resolve(__dirname, '..');
const decoder = new TextDecoder('utf-8', { fatal: true });
const failures = [];

function read(relativePath) {
    return decoder.decode(fs.readFileSync(path.join(root, relativePath)));
}

function assert(condition, message) {
    if (!condition) failures.push(message);
}

const appHtml = read('app.html');
const adminHtml = read('admin-users.html');
const mobileCss = read('assets/css/60-mobile.css');
const adminCss = read('assets/css/auth-portal.css');

assert(
    /assets\/css\/10-tracker\.css\?v=202608(?:11-03|17-\d{2}|18-\d{2}|19-\d{2}|22-\d{2}|25-\d{2}|26-\d{2}|27-\d{2}|29-\d{2})|assets\/css\/10-tracker\.css\?v=20260903-\d{2}/.test(appHtml),
    'Tracker stylesheet cache version must include the industrial-zone mobile styles.'
);
assert(
    /assets\/css\/60-mobile\.css\?v=202608(?:11-03|17-\d{2}|18-\d{2}|25-\d{2}|27-\d{2}|29-\d{2})|assets\/css\/60-mobile\.css\?v=20260903-\d{2}/.test(appHtml),
    'Mobile stylesheet cache version must include the industrial-zone touch target styles.'
);
assert(
    /assets\/css\/auth-portal\.css\?v=202608(?:14-02|17-\d{2}|18-\d{2}|19-\d{2}|25-\d{2}|26-\d{2}|27-\d{2})/.test(adminHtml),
    'Admin stylesheet cache version must include the industrial-zone action touch target styles.'
);
assert(
    /@media\s*\(max-width:\s*768px\)\s*\{[\s\S]*?\.industrial-zone-autocomplete\s+\.tracker-filter-input\s*\{[\s\S]*?min-height\s*:\s*36px;[\s\S]*?height\s*:\s*36px;/s.test(mobileCss),
    'Industrial-zone input must match the 36px form input height on mobile.'
);
assert(
    /@media\s*\(max-width:\s*620px\)\s*\{[\s\S]*?\.admin-industrial-zone-table\s+\.admin-icon-button\s*\{[\s\S]*?width\s*:\s*44px;[\s\S]*?min-width\s*:\s*44px;[\s\S]*?height\s*:\s*44px;/s.test(adminCss),
    'Industrial-zone admin actions must have 44px touch targets on mobile.'
);
assert(
    /@media\s*\(max-width:\s*620px\)\s*\{[\s\S]*?\.admin-industrial-zone-table\s+thead\s*\{[\s\S]*?display\s*:\s*none;[\s\S]*?\.admin-industrial-zone-table\s+td\s*\{[\s\S]*?grid-template-columns\s*:\s*88px\s+minmax\(0,\s*1fr\);/s.test(adminCss),
    'Industrial-zone table must reflow into labeled rows on mobile.'
);

if (failures.length) {
    console.error(`Industrial-zone mobile checks failed (${failures.length}):`);
    failures.forEach(message => console.error(`- ${message}`));
    process.exit(1);
}

console.log('Industrial-zone mobile checks passed.');
