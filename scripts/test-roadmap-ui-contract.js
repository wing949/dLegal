'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { TextDecoder } = require('node:util');

const root = path.resolve(__dirname, '..');
const decoder = new TextDecoder('utf-8', { fatal: true });
const failures = [];

function read(relativePath) {
    const absolutePath = path.join(root, relativePath);
    try {
        return decoder.decode(fs.readFileSync(absolutePath));
    } catch (error) {
        failures.push(`${relativePath}: không đọc được dưới dạng UTF-8 (${error.message})`);
        return '';
    }
}

function assert(condition, message) {
    if (!condition) failures.push(message);
}

function escapeRegExp(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasDeclaration(source, selectorFragments, property, value) {
    const fragments = Array.isArray(selectorFragments) ? selectorFragments : [selectorFragments];
    const blockPattern = /([^{}]+)\{([^{}]*)\}/g;

    for (const match of source.matchAll(blockPattern)) {
        const selector = match[1].replace(/\s+/g, ' ').trim();
        const declarations = match[2];
        const selectorMatches = fragments.every(fragment => selector.includes(fragment));
        if (!selectorMatches) continue;

        const declarationPattern = new RegExp(
            `${escapeRegExp(property)}\\s*:\\s*${escapeRegExp(value)}\\s*;`,
            'i'
        );
        if (declarationPattern.test(declarations)) return true;
    }

    return false;
}

const tokens = read('assets/css/00-design-tokens.css');
const trackerCss = read('assets/css/10-tracker.css');
const mobileCss = read('assets/css/60-mobile.css');
const roadmapJs = read('assets/js/roadmap.js');
const appHtml = read('app.html');

// Typography: task rows remain readable at 13px; supporting legal text stays at 12px.
assert(
    /--font-size-compact\s*:\s*13px\s*;/.test(tokens),
    '00-design-tokens.css: thiếu token --font-size-compact = 13px cho nội dung đầu việc.'
);
assert(
    /--font-size-sm\s*:\s*12px\s*;/.test(tokens),
    '00-design-tokens.css: token --font-size-sm phải bằng 12px cho căn cứ và metadata.'
);
assert(
    hasDeclaration(
        trackerCss,
        '.roadmap-step-detail-section .legal-matrix-table td',
        'font-size',
        'var(--font-size-compact)'
    ),
    '10-tracker.css: ô nội dung chi tiết roadmap phải dùng cỡ 13px.'
);
for (const level of [2, 3]) {
    assert(
        hasDeclaration(
            trackerCss,
            `.roadmap-step-detail-section .legal-matrix-table td.matrix-task-level-${level}`,
            'font-size',
            'var(--font-size-compact)'
        ),
        `10-tracker.css: đầu việc cấp ${level} phải giữ cỡ 13px.`
    );
}
for (const selector of [
    '.roadmap-step-detail-section .law-basis-cell',
    '.roadmap-step-detail-section .roadmap-subtask-row',
]) {
    assert(
        hasDeclaration(trackerCss, selector, 'font-size', 'var(--font-size-sm)'),
        `10-tracker.css: ${selector} phải dùng cỡ hỗ trợ 12px.`
    );
}

// Hierarchy: compact, predictable indentation rather than arbitrary nested margins.
assert(
    hasDeclaration(
        trackerCss,
        '.roadmap-step-detail-section .legal-matrix-table td.matrix-task-level-2',
        'padding-left',
        '20px !important'
    ),
    '10-tracker.css: đầu việc cấp 2 phải thụt 20px (cha mặc định 12px).'
);
assert(
    hasDeclaration(
        trackerCss,
        '.roadmap-step-detail-section .legal-matrix-table td.matrix-task-level-3',
        'padding-left',
        '28px !important'
    ),
    '10-tracker.css: đầu việc cấp 3 phải thụt 28px.'
);
assert(
    hasDeclaration(
        trackerCss,
        '.roadmap-step-detail-section .roadmap-task-main',
        'grid-template-columns',
        '24px minmax(0, 1fr)'
    ),
    '10-tracker.css: vùng icon nhánh và nội dung phải dùng cột 24px ổn định.'
);
assert(
    /class="roadmap-task-branch"\s+aria-hidden="true"/.test(roadmapJs),
    'roadmap.js: hàng con phải có dấu nhánh riêng và ẩn khỏi trình đọc màn hình.'
);

// STT belongs to the parent row and spans only its direct child rows.
assert(
    /const\s+groupRowSpans\s*=\s*new\s+Map\([\s\S]*?row\.level\s*===\s*1[\s\S]*?candidate\.parentId\s*===\s*row\.id[\s\S]*?\]\)\);/.test(roadmapJs),
    'roadmap.js: thiếu phép tính rowspan theo đúng các hàng con trực thuộc.'
);
assert(
    /<tr class="matrix-data-row roadmap-task-row"[^>]*data-level="\$\{row\.level\}"/.test(roadmapJs),
    'roadmap.js: mỗi hàng phải có class roadmap-task-row và data-level để giữ phân cấp.'
);
assert(
    /\$\{row\.level\s*===\s*1\s*\?\s*`<td class="step-stt-cell" rowspan="\$\{groupRowSpans\.get\(row\.id\) \|\| 1\}"/.test(roadmapJs),
    'roadmap.js: chỉ hàng cha được sinh ô STT có rowspan.'
);
assert(
    !/<td class="step-stt-cell">\$\{row\.level\s*===\s*1\s*\?\s*row\.mainIndex\s*:\s*''\}<\/td>/.test(roadmapJs),
    'roadmap.js: không được lặp ô STT rỗng trên từng hàng con.'
);
assert(
    /<caption class="roadmap-table-caption">/.test(roadmapJs)
        && (roadmapJs.match(/scope="col"/g) || []).length >= 3,
    'roadmap.js: bảng chi tiết phải có caption và scope cho ba tiêu đề cột.'
);
for (const [property, value] of [
    ['position', 'absolute'],
    ['width', '1px'],
    ['height', '1px'],
    ['overflow', 'hidden'],
    ['white-space', 'nowrap'],
]) {
    assert(
        hasDeclaration(
            trackerCss,
            '.roadmap-step-detail-section .roadmap-table-caption',
            property,
            value
        ),
        `10-tracker.css: caption riêng của bảng roadmap thiếu ${property}: ${value}.`
    );
}
assert(
    /currentRow\?\.querySelector\(':scope > \.step-stt-cell\[rowspan\]'\)/.test(roadmapJs),
    'roadmap.js: toggle phải tìm đúng ô STT/rowspan trực tiếp của hàng cha.'
);
assert(
    /const\s+expandedRowSpan\s*=\s*Number\(groupCell\.dataset\.expandedRowspan\s*\|\|\s*groupCell\.rowSpan\s*\|\|\s*1\)/.test(roadmapJs)
        && /groupCell\.dataset\.expandedRowspan\s*=\s*String\(expandedRowSpan\)/.test(roadmapJs),
    'roadmap.js: toggle phải lưu rowspan mở rộng vào data-expanded-rowspan.'
);
assert(
    /groupCell\.rowSpan\s*=\s*isCollapsing\s*\?\s*1\s*:\s*expandedRowSpan/.test(roadmapJs),
    'roadmap.js: thu gọn phải đặt rowSpan = 1 và mở lại phải khôi phục rowspan ban đầu.'
);

// Responsive overflow: scroll only inside the table wrapper, never widen the page.
for (const [property, value] of [
    ['width', '100%'],
    ['max-width', '100%'],
    ['min-width', '0'],
    ['overflow-x', 'auto'],
    ['overflow-y', 'auto'],
    ['overscroll-behavior', 'contain'],
]) {
    assert(
        hasDeclaration(
            trackerCss,
            '.roadmap-step-detail-section .legal-matrix-scroll',
            property,
            value
        ),
        `10-tracker.css: khung cuộn roadmap thiếu ${property}: ${value}.`
    );
}
assert(
    hasDeclaration(
        trackerCss,
        '.roadmap-step-detail-section .legal-matrix-table',
        'table-layout',
        'fixed'
    )
        && hasDeclaration(
            trackerCss,
            '.roadmap-step-detail-section .legal-matrix-table',
            'min-width',
            '760px'
        ),
    '10-tracker.css: bảng roadmap phải có layout cố định và min-width 760px.'
);
assert(
    hasDeclaration(mobileCss, '.legal-matrix-scroll', 'overflow-x', 'auto')
        && hasDeclaration(
            mobileCss,
            '.legal-matrix-scroll',
            '-webkit-overflow-scrolling',
            'touch'
        ),
    '60-mobile.css: bảng roadmap phải cuộn ngang mượt trong khung trên mobile.'
);
assert(
    hasDeclaration(mobileCss, 'body', 'overflow-x', 'hidden'),
    '60-mobile.css: viewport mobile phải chặn tràn ngang toàn trang.'
);
assert(
    hasDeclaration(trackerCss, '.roadmap-workspace', 'min-width', '0')
        && /grid-template-columns\s*:\s*270px\s+minmax\(0,\s*1fr\)\s*;/.test(trackerCss),
    '10-tracker.css: workspace roadmap phải co trong cột minmax(0, 1fr).'
);

// Stylesheets must preserve the intended cascade: shared table first, roadmap contract next, mobile last.
const libraryCssIndex = appHtml.indexOf('assets/css/20-library.css');
const roadmapCssIndex = appHtml.indexOf('assets/css/30-roadmap.css');
const mobileCssIndex = appHtml.indexOf('assets/css/60-mobile.css');
assert(
    libraryCssIndex >= 0
        && roadmapCssIndex > libraryCssIndex
        && mobileCssIndex > roadmapCssIndex,
    'app.html: thứ tự stylesheet phải là library → roadmap → mobile.'
);

if (failures.length) {
    console.error(`Roadmap UI contract thất bại (${failures.length} lỗi):`);
    failures.forEach(message => console.error(`- ${message}`));
    process.exit(1);
}

console.log('Roadmap UI contract: PASS');
console.log('- Nội dung đầu việc 13px; căn cứ và nội dung phụ 12px');
console.log('- Hàng con thụt 20px/28px; STT chỉ thuộc hàng cha có rowspan');
console.log('- Bảng cuộn trong section và không làm rộng viewport mobile');
