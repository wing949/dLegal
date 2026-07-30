'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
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

function extractFunctionSource(source, functionName) {
    const signature = `function ${functionName}`;
    const start = source.indexOf(signature);
    if (start < 0) return '';

    const openingBrace = source.indexOf('{', start);
    if (openingBrace < 0) return '';

    let depth = 0;
    for (let index = openingBrace; index < source.length; index += 1) {
        if (source[index] === '{') depth += 1;
        if (source[index] === '}') depth -= 1;
        if (depth === 0) return source.slice(start, index + 1);
    }

    return '';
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
    '10-tracker.css: vùng nút thu gọn và nội dung phải dùng cột 24px ổn định.'
);
assert(
    /class="roadmap-task-toggle-spacer"\s+aria-hidden="true"/.test(roadmapJs),
    'roadmap.js: hàng không có nút thu gọn phải giữ cột đệm để nội dung thẳng hàng.'
);
assert(
    /class="roadmap-subtask-row\$\{node\.basis\s*\?\s*' has-basis'\s*:\s*''\}"/.test(roadmapJs)
        && /<span class="roadmap-subtask-text">\$\{escapeHtml\(node\.task\)\}<\/span>/.test(roadmapJs)
        && /<span class="roadmap-subtask-basis">\$\{escapeHtml\(node\.basis\)\}<\/span>/.test(roadmapJs),
    'roadmap.js: nội dung và căn cứ của nhánh cây phải là hai cột độc lập để canh mép đồng đều.'
);
assert(
    hasDeclaration(
        trackerCss,
        '.roadmap-step-detail-section .roadmap-subtask-row',
        'grid-template-columns',
        'minmax(0, 1fr) minmax(220px, 38%)'
    ),
    '10-tracker.css: nhánh cây desktop phải có cột nội dung và căn cứ cố định.'
);
assert(
    hasDeclaration(
        trackerCss,
        '.roadmap-step-detail-section .roadmap-subtask-row',
        'width',
        '100%'
    )
        && hasDeclaration(
            trackerCss,
            '.roadmap-step-detail-section .roadmap-subtask-basis',
            'margin-left',
            '0'
        ),
    '10-tracker.css: mỗi hàng cây phải dùng đủ chiều rộng và không có lề căn cứ tùy theo độ dài chữ.'
);
assert(
    !/roadmap-task-branch/.test(roadmapJs)
        && !/\.roadmap-step-detail-section \.roadmap-task-branch/.test(trackerCss),
    'roadmap: không được giữ đường nhánh cũ khi STT đã thể hiện phân cấp.'
);

// Every row owns a stable hierarchical STT: 1, 1.1, 1.2, 2, 2.1...
const numberingFunctionSource = extractFunctionSource(roadmapJs, 'assignRoadmapDisplayNumbers');
assert(
    Boolean(numberingFunctionSource),
    'roadmap.js: thiếu hàm gán STT phân cấp.'
);
assert(
    /const\s+parentMainIndexById\s*=\s*new\s+Map\(sourceRows[\s\S]*?row\.level\s*===\s*1[\s\S]*?\[row\.id,\s*row\.mainIndex\]\)\);/.test(numberingFunctionSource)
        && /const\s+childSequenceByParent\s*=\s*new\s+Map\(\)/.test(numberingFunctionSource)
        && /const\s+nextChildIndex\s*=\s*\(childSequenceByParent\.get\(row\.parentId\)\s*\|\|\s*0\)\s*\+\s*1/.test(roadmapJs)
        && /displayIndex\s*=\s*parentIndex\s*\?\s*`\$\{parentIndex\}\.\$\{nextChildIndex\}`\s*:\s*String\(nextChildIndex\)/.test(roadmapJs),
    'roadmap.js: STT con phải được tính tuần tự theo đúng hàng cha.'
);
if (numberingFunctionSource) {
    try {
        const assignNumbers = vm.runInNewContext(`(${numberingFunctionSource})`);
        const fixture = [
            { id: 'p1', parentId: '', level: 1, mainIndex: 1 },
            ...Array.from({ length: 10 }, (_, index) => ({
                id: `p1-c${index}`,
                parentId: 'p1',
                level: 2,
                mainIndex: ''
            })),
            { id: 'p2', parentId: '', level: 1, mainIndex: 2 },
            { id: 'p3', parentId: '', level: 1, mainIndex: 3 },
            { id: 'p3-c0', parentId: 'p3', level: 2, mainIndex: '' },
            { id: 'p3-c1', parentId: 'p3', level: 2, mainIndex: '' }
        ];
        const actual = Array.from(assignNumbers(fixture), row => row.displayIndex);
        const expected = [
            '1',
            '1.1', '1.2', '1.3', '1.4', '1.5',
            '1.6', '1.7', '1.8', '1.9', '1.10',
            '2',
            '3', '3.1', '3.2'
        ];
        assert(
            JSON.stringify(actual) === JSON.stringify(expected),
            `roadmap.js: STT phân cấp sai. Nhận ${JSON.stringify(actual)}.`
        );
    } catch (error) {
        failures.push(`roadmap.js: không chạy được hàm gán STT phân cấp (${error.message})`);
    }
}
assert(
    /assignRoadmapDisplayNumbers\(rawTaskRows\)/.test(roadmapJs),
    'roadmap.js: selectStep phải dùng kết quả STT phân cấp để dựng bảng.'
);
assert(
    /<tr class="matrix-data-row roadmap-task-row"[^>]*data-level="\$\{row\.level\}"/.test(roadmapJs),
    'roadmap.js: mỗi hàng phải có class roadmap-task-row và data-level để giữ phân cấp.'
);
assert(
    /<td class="step-stt-cell" aria-label="Đầu việc \$\{escapeHtml\(row\.displayIndex\)\}">\$\{escapeHtml\(row\.displayIndex\)\}<\/td>/.test(roadmapJs),
    'roadmap.js: mỗi hàng phải hiển thị STT phân cấp trong cột STT.'
);
assert(
    !/groupRowSpans|rowspan="\$\{|data-expanded-rowspan|\.rowSpan\s*=/.test(roadmapJs),
    'roadmap.js: STT phân cấp không được phụ thuộc rowspan.'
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
// Responsive overflow: horizontal table scroll stays local; vertical wheel belongs to the workspace.
for (const [property, value] of [
    ['width', '100%'],
    ['max-width', '100%'],
    ['min-width', '0'],
    ['overflow-x', 'auto'],
    ['overflow-y', 'visible'],
    ['overscroll-behavior-x', 'contain'],
    ['overscroll-behavior-y', 'auto'],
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
        '.app-container-roadmap.step-detail-active .roadmap-step-detail-section',
        'flex',
        '0 0 auto'
    )
        && hasDeclaration(
            trackerCss,
            '.app-container-roadmap.step-detail-active .roadmap-step-detail-section .legal-matrix-scroll',
            'flex',
            '0 0 auto'
        ),
    '10-tracker.css: bảng chi tiết không được tạo vùng cuộn dọc lồng nhau.'
);
assert(
    hasDeclaration(
        mobileCss,
        '#tabRoadmap .roadmap-step-detail-section .roadmap-subtask-row',
        'grid-template-columns',
        'minmax(0, 1fr)'
    ),
    '60-mobile.css: nhánh cây phải chuyển về một cột trên mobile.'
);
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
console.log('- Hàng con thụt 20px/28px; STT phân cấp 1, 1.1, 1.2 theo từng hàng');
console.log('- Nhánh cây canh hai cột trên desktop, một cột trên mobile');
console.log('- Bảng chỉ cuộn ngang; con lăn dọc tiếp tục cuộn workspace');
