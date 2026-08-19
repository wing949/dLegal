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
const roadmapCss = read('assets/css/30-roadmap.css');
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
assert(
    /class="legal-matrix-scroll roadmap-step-table-surface"/.test(roadmapJs),
    'roadmap.js: bảng chi tiết phải dùng surface riêng, không lồng khung matrix thứ hai.'
);
for (const [selector, property, value] of [
    [['#tabRoadmap', '.roadmap-step-detail-section.legal-work-matrix'], 'background', 'transparent'],
    [['#tabRoadmap', '.roadmap-step-detail-section.legal-work-matrix'], 'border', '0'],
    [['#tabRoadmap', '.roadmap-step-detail-section.legal-work-matrix'], 'box-shadow', 'none'],
    [['#tabRoadmap', '.roadmap-step-table-surface'], 'box-shadow', 'var(--shadow-sm)'],
    [['#tabRoadmap', '.roadmap-step-table-surface'], 'border-radius', 'var(--radius-control)'],
    [['#tabRoadmap', '.roadmap-stt-col'], 'width', 'calc(var(--space-5) * 2)'],
    [['#tabRoadmap', '.legal-matrix-table th', '.legal-matrix-table td'], 'border', '0'],
    [['#tabRoadmap', '.legal-matrix-table td:nth-child(2)'], 'border-left', '1px solid var(--panel-border)'],
]) {
    assert(
        hasDeclaration(roadmapCss, selector, property, value),
        `30-roadmap.css: surface chi tiết thiếu ${property}: ${value} cho ${JSON.stringify(selector)}.`
    );
}
assert(
    hasDeclaration(
        trackerCss,
        '.roadmap-step-detail-section .legal-matrix-table td.roadmap-task-cell',
        'font-size',
        'var(--font-size-compact)'
    ),
    '10-tracker.css: mọi cấp đầu việc phải giữ cỡ 13px.'
);
assert(
    hasDeclaration(
        trackerCss,
        '.roadmap-step-detail-section .law-basis-cell',
        'font-size',
        'var(--font-size-sm)'
    ),
    '10-tracker.css: căn cứ pháp lý phải dùng cỡ hỗ trợ 12px.'
);

// Hierarchy: numbering communicates depth; every task cell uses the same left/right edge.
assert(
    hasDeclaration(
        trackerCss,
        '.roadmap-step-detail-section .legal-matrix-table td.roadmap-task-cell',
        'padding',
        '8px 12px !important'
    ),
    '10-tracker.css: mọi cấp trong cột Đầu việc phải dùng chung padding trái/phải.'
);
assert(
    hasDeclaration(
        trackerCss,
        '.roadmap-step-detail-section .roadmap-task-main',
        'grid-template-columns',
        'minmax(0, 1fr) 24px'
    ),
    '10-tracker.css: nội dung phải ở cột trái và nút thu gọn ở mép phải.'
);
for (const [selector, property, value] of [
    ['.roadmap-step-detail-section .roadmap-task-content', 'grid-column', '1'],
    ['.roadmap-step-detail-section .roadmap-task-content', 'grid-row', '1'],
    [['.roadmap-task-toggle', '.roadmap-task-toggle-spacer'], 'grid-column', '2'],
    [['.roadmap-task-toggle', '.roadmap-task-toggle-spacer'], 'grid-row', '1'],
]) {
    assert(
        hasDeclaration(trackerCss, selector, property, value),
        `10-tracker.css: thiếu ${property}: ${value} cho ${JSON.stringify(selector)}.`
    );
}
assert(
    /<span class="roadmap-task-content">\$\{escapeHtml\(roadmapStaticText\(row\.task\)\)\}<\/span>\s*\$\{hierarchyControl\}/.test(roadmapJs)
        && /class="roadmap-task-toggle-spacer"\s+aria-hidden="true"/.test(roadmapJs),
    'roadmap.js: nội dung phải đứng trước nút bên phải và hàng thường vẫn giữ cột đệm.'
);
assert(
    /function\s+expandRoadmapTaskRows\(/.test(roadmapJs)
        && /appendRoadmapSubtaskRows\(expandedRows,\s*subtaskTree,\s*row\)/.test(roadmapJs)
        && /const\s+expandedTaskRows\s*=\s*expandRoadmapTaskRows\(rawTaskRows\)/.test(roadmapJs),
    'roadmap.js: thiếu bước chuyển toàn bộ nhánh con thành các hàng bảng độc lập.'
);
assert(
    /<td class="roadmap-task-cell">[\s\S]*?<td>\$\{renderRoadmapBasisCell\(row\)\}<\/td>/.test(roadmapJs),
    'roadmap.js: mỗi đầu việc phải có ô Đầu việc và ô Căn cứ pháp lý riêng.'
);
assert(
    !/renderRoadmapSubtaskTree|toggleRoadmapSubtaskGroup|roadmap-inline-tree|colspan="2"/.test(roadmapJs)
        && !/roadmap-subtask-(?:list|node|row|basis|group)/.test(trackerCss)
        && !/roadmap-subtask-(?:list|node|row|basis)/.test(roadmapCss),
    'roadmap: phải loại bỏ renderer colspan và toàn bộ đường nhánh worktree cũ.'
);
const toggleChildrenSource = extractFunctionSource(roadmapJs, 'toggleRoadmapTaskChildren');
assert(
    Boolean(toggleChildrenSource)
        && /while\s*\(parentId\)/.test(toggleChildrenSource)
        && /row\.hidden\s*=\s*isCollapsing\s*\|\|\s*hasCollapsedAncestor\(row\)/.test(toggleChildrenSource)
        && !/data-inline-owner|inlineRow/.test(toggleChildrenSource),
    'roadmap.js: nút thu gọn phải xử lý mọi cấp phân cấp mà không phụ thuộc hàng colspan.'
);

const buildSubtaskTreeSource = extractFunctionSource(roadmapJs, 'buildRoadmapSubtaskTree');
const appendSubtaskRowsSource = extractFunctionSource(roadmapJs, 'appendRoadmapSubtaskRows');
const expandTaskRowsSource = extractFunctionSource(roadmapJs, 'expandRoadmapTaskRows');
if (buildSubtaskTreeSource && appendSubtaskRowsSource && expandTaskRowsSource) {
    try {
        const expandRows = vm.runInNewContext(`
            (() => {
                ${buildSubtaskTreeSource}
                ${appendSubtaskRowsSource}
                ${expandTaskRowsSource}
                return expandRoadmapTaskRows;
            })()
        `);
        const expanded = Array.from(expandRows([{
            id: 'root',
            parentId: '',
            level: 1,
            stepId: 5,
            stepTitle: 'Thẩm định BCNCKT',
            task: 'Thẩm quyền',
            basis: '',
            hasChildren: false,
            subItems: [
                { task: 'Trình tự xử lý:', basis: 'Căn cứ nhóm' },
                { task: 'Bước 1: Chuẩn bị hồ sơ', basis: 'Căn cứ bước 1' },
                { task: 'Chi tiết hồ sơ', basis: 'Căn cứ chi tiết' },
                { task: 'Bước 2: Nộp hồ sơ', basis: 'Căn cứ bước 2' }
            ]
        }]));
        const shape = expanded.map(row => ({
            task: row.task,
            level: row.level,
            parentId: row.parentId,
            hasChildren: row.hasChildren
        }));
        assert(
            shape.length === 5
                && shape[0].hasChildren === true
                && shape[1].level === 2
                && shape[2].level === 3
                && shape[3].level === 4
                && shape[3].parentId === expanded[2].id
                && shape[4].parentId === expanded[1].id,
            `roadmap.js: mở rộng nhánh con sai cấu trúc. Nhận ${JSON.stringify(shape)}.`
        );
    } catch (error) {
        failures.push(`roadmap.js: không chạy được hàm mở rộng hàng con (${error.message})`);
    }
} else {
    failures.push('roadmap.js: thiếu bộ hàm dựng và mở rộng hàng con.');
}

assert(
    !/roadmap-task-branch/.test(roadmapJs)
        && !/\.roadmap-step-detail-section \.roadmap-task-branch/.test(trackerCss),
    'roadmap: không được giữ đường nhánh cũ khi STT đã thể hiện phân cấp.'
);

// Root rows use Roman numerals; Arabic paths restart under every root.
const romanFunctionSource = extractFunctionSource(roadmapJs, 'formatRoadmapRomanNumeral');
const numberingFunctionSource = extractFunctionSource(roadmapJs, 'assignRoadmapDisplayNumbers');
assert(
    Boolean(romanFunctionSource) && Boolean(numberingFunctionSource),
    'roadmap.js: thiếu hàm gán số La Mã hoặc STT phân cấp.'
);
assert(
    /const\s+childSequenceByParent\s*=\s*new\s+Map\(\)/.test(numberingFunctionSource)
        && /const\s+arabicPathById\s*=\s*new\s+Map\(\)/.test(numberingFunctionSource)
        && /displayIndex\s*=\s*formatRoadmapRomanNumeral\(rootSequence\)/.test(numberingFunctionSource)
        && /const\s+nextChildIndex\s*=\s*\(childSequenceByParent\.get\(row\.parentId\)\s*\|\|\s*0\)\s*\+\s*1/.test(roadmapJs)
        && /const\s+parentPath\s*=\s*arabicPathById\.get\(row\.parentId\)\s*\|\|\s*''/.test(numberingFunctionSource),
    'roadmap.js: số con phải được tính theo đường dẫn cha và đặt lại dưới mỗi số La Mã.'
);
if (romanFunctionSource && numberingFunctionSource) {
    try {
        const assignNumbers = vm.runInNewContext(`
            (() => {
                ${romanFunctionSource}
                ${numberingFunctionSource}
                return assignRoadmapDisplayNumbers;
            })()
        `);
        const fixture = [
            { id: 'p1', parentId: '', level: 1, mainIndex: 1 },
            { id: 'p1-c1', parentId: 'p1', level: 2, mainIndex: '' },
            { id: 'p1-c2', parentId: 'p1', level: 2, mainIndex: '' },
            { id: 'p1-c2-a', parentId: 'p1-c2', level: 3, mainIndex: '' },
            { id: 'p1-c2-a-i', parentId: 'p1-c2-a', level: 4, mainIndex: '' },
            { id: 'p2', parentId: '', level: 1, mainIndex: 2 },
            { id: 'p2-c1', parentId: 'p2', level: 2, mainIndex: '' }
        ];
        const actual = Array.from(assignNumbers(fixture), row => row.displayIndex);
        const expected = ['I', '1', '2', '2.1', '2.1.1', 'II', '1'];
        assert(
            JSON.stringify(actual) === JSON.stringify(expected),
            `roadmap.js: chuỗi La Mã/phân cấp sai. Nhận ${JSON.stringify(actual)}.`
        );
    } catch (error) {
        failures.push(`roadmap.js: không chạy được hàm gán STT phân cấp (${error.message})`);
    }
}
assert(
    /assignRoadmapDisplayNumbers\(expandedTaskRows\)/.test(roadmapJs),
    'roadmap.js: selectStep phải đánh số sau khi đã mở rộng đầy đủ các hàng con.'
);
assert(
    /<tr class="matrix-data-row roadmap-task-row\$\{groupClass\}"[^>]*data-level="\$\{row\.level\}"[^>]*data-has-children="/.test(roadmapJs),
    'roadmap.js: mỗi hàng phải có class roadmap-task-row và data-level để giữ phân cấp.'
);
assert(
    /<td class="step-stt-cell" aria-label="\$\{escapeHtml\(roadmapText\('roadmap\.taskNumberAria', 'Đầu việc \{number\}', \{ number: row\.displayIndex \}\)\)\}">\$\{escapeHtml\(row\.displayIndex\)\}<\/td>/.test(roadmapJs),
    'roadmap.js: mỗi hàng phải hiển thị STT phân cấp bằng nhãn theo ngôn ngữ đang chọn.'
);
assert(
    hasDeclaration(
        trackerCss,
        '.roadmap-step-detail-section .legal-matrix-table .step-stt-cell',
        'text-align',
        'center'
    ),
    '10-tracker.css: tiêu đề và mọi giá trị trong cột STT phải canh giữa.'
);
assert(
    hasDeclaration(
        trackerCss,
        '.roadmap-step-detail-section .roadmap-task-row:not([data-level="1"]) > .step-stt-cell',
        'color',
        'var(--text-secondary)'
    )
        && hasDeclaration(
            trackerCss,
            '.roadmap-step-detail-section .roadmap-task-row:not([data-level="1"]) > .step-stt-cell',
            'font-weight',
            'var(--font-weight-medium)'
        ),
    '10-tracker.css: STT con phải dùng màu và độ đậm dịu hơn STT gốc.'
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
    !/roadmap-inline-tree/.test(mobileCss)
        && !hasDeclaration(
            mobileCss,
            '#tabRoadmap .roadmap-step-detail-section .roadmap-subtask-row',
            'grid-template-columns',
            'minmax(0, 1fr)'
        ),
    '60-mobile.css: không được giữ layout worktree/colspan đã loại bỏ.'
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
console.log('- Đầu việc gốc dùng số La Mã; cấp con dùng 1, 1.1, 1.1.1 và đặt lại theo gốc');
console.log('- Mọi hàng giữ đủ STT, Đầu việc, Căn cứ; cột Đầu việc thẳng một lề');
console.log('- Bảng chỉ cuộn ngang; con lăn dọc tiếp tục cuộn workspace');
