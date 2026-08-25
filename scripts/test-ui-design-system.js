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

function declarations(source, property) {
    const pattern = new RegExp(`${property}\\s*:\\s*([^;{}]+);`, 'gi');
    return Array.from(source.matchAll(pattern), match => match[1].trim());
}

function hasBalancedBraces(source) {
    const structural = source
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '');
    let depth = 0;
    for (const character of structural) {
        if (character === '{') depth += 1;
        if (character === '}') depth -= 1;
        if (depth < 0) return false;
    }
    return depth === 0;
}

const htmlFiles = [
    'app.html',
    'index.html',
    'admin-users.html',
    'auth-action.html',
    '404.html',
    'mindmap.html',
];
const cssFiles = fs.readdirSync(path.join(root, 'assets', 'css'))
    .filter(fileName => fileName.endsWith('.css'))
    .sort()
    .map(fileName => `assets/css/${fileName}`);
const sourceFiles = [...htmlFiles, ...cssFiles];
const sources = new Map(sourceFiles.map(relativePath => [relativePath, read(relativePath)]));
const combinedUiSource = sourceFiles.map(relativePath => sources.get(relativePath)).join('\n');

for (const relativePath of htmlFiles) {
    const html = sources.get(relativePath);
    assert(
        /00-design-tokens\.css/.test(html),
        `${relativePath}: thiếu stylesheet token thiết kế dùng chung`
    );
    assert(
        /<meta\s+name=["']theme-color["']/i.test(html),
        `${relativePath}: thiếu màu giao diện trình duyệt`
    );
    assert(
        !/<button\b(?![^>]*\btype=)[^>]*>/gis.test(html),
        `${relativePath}: còn button tĩnh chưa khai báo type`
    );
}

const tokens = sources.get('assets/css/00-design-tokens.css');
const baseCss = sources.get('assets/css/00-base.css');
for (const [name, value] of [
    ['--font-size-label', '10px'],
    ['--font-size-xs', '11px'],
    ['--font-size-sm', '12px'],
    ['--font-size-base', '14px'],
    ['--font-size-md', '16px'],
    ['--font-size-lg', '20px'],
    ['--font-size-xl', '24px'],
    ['--font-size-giant', '28px'],
    ['--font-weight-regular', '400'],
    ['--font-weight-medium', '500'],
    ['--font-weight-semibold', '600'],
    ['--font-weight-bold', '700'],
    ['--radius-card', '6px'],
    ['--radius-control', '5px'],
    ['--icon-size-inline', '14px'],
    ['--icon-size-control', '16px'],
    ['--motion-fast', '160ms'],
    ['--motion-standard', '200ms'],
]) {
    assert(
        new RegExp(`${name}\\s*:\\s*${value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*;`).test(tokens),
        `00-design-tokens.css: token ${name} phải bằng ${value}`
    );
}
for (const tokenName of ['--color-primary', '--color-success', '--color-warning', '--color-danger', '--color-info', '--focus-outline', '--focus-shadow']) {
    assert(tokens.includes(`${tokenName}:`), `00-design-tokens.css: thiếu token visual state ${tokenName}`);
}

for (const relativePath of cssFiles.filter(fileName => !fileName.endsWith('00-design-tokens.css'))) {
    const css = sources.get(relativePath);
    assert(hasBalancedBraces(css), `${relativePath}: ngoặc khối CSS không cân bằng`);
    assert(
        !/^\s*header\s*\{/gm.test(css),
        `${relativePath}: selector header toàn cục có thể ghi đè header thành phần`
    );
    assert(
        !/\[data-theme=["'][^"']+["']\]\s+header\b/.test(css),
        `${relativePath}: selector theme phải giới hạn vào header cấp trang`
    );

    for (const value of declarations(css, 'font-size')) {
        assert(
            /^var\(--(?:font-size|icon-size)-[a-z-]+\)$/.test(value),
            `${relativePath}: font-size ngoài thang chuẩn (${value})`
        );
    }

    for (const value of declarations(css, 'font-weight')) {
        assert(
            /^var\(--font-weight-(?:regular|medium|semibold|bold)\)$/.test(value) || value === '900',
            `${relativePath}: font-weight ngoài bộ 400/500/600/700 (${value})`
        );
    }

    for (const value of declarations(css, 'font-family')) {
        assert(
            /^var\(--font-(?:ui|brand)\)$/.test(value)
                || value === 'inherit'
                || /Font Awesome 6 Free/.test(value),
            `${relativePath}: font-family ngoài hệ thống (${value})`
        );
    }
}

const mobileCss = sources.get('assets/css/60-mobile.css');
assert(
    /\.step-duration-tooltip\s*\{[^}]*right\s*:\s*0\s*;[^}]*left\s*:\s*auto\s*;[^}]*max-width\s*:\s*min\(240px,\s*calc\(100vw\s*-\s*var\(--space-4\)\s*\*\s*2\)\)\s*;[^}]*transform\s*:\s*none\s*;/s.test(mobileCss),
    '60-mobile.css: tooltip thời lượng phải mở vào trong màn hình để không gây tràn ngang ở 360px.'
);
assert(
    /#tabLibrary\s+\.library-mobile-doc-meta-row\.dates\s*\{[^}]*grid-template-columns\s*:\s*26px\s+minmax\(0,\s*1fr\)\s*;/s.test(mobileCss),
    '60-mobile.css: hàng ngày văn bản phải chỉ chừa cột icon để nội dung nằm sát trái.'
);
assert(
    /#tabLibrary\s+\.library-mobile-doc-meta-row\.dates\s+dd\s*\{[^}]*white-space\s*:\s*nowrap\s*;/s.test(mobileCss),
    '60-mobile.css: ngày ban hành và hiệu lực trên thẻ văn bản mobile phải luôn nằm một hàng.'
);
assert(
    !/(?:font(?:-[a-z-]+)?|line-height|letter-spacing|text-transform)\s*:/i.test(mobileCss),
    '60-mobile.css: responsive chỉ được đổi bố cục, không được đổi typography'
);
assert(
    !/(?:font(?:-[a-z-]+)?|line-height|letter-spacing|text-transform)\s*:[^;{}!]+!important/i.test(combinedUiSource),
    'UI: còn typography dùng !important'
);
assert(!/transition\s*:\s*all\b/i.test(combinedUiSource), 'UI: còn transition: all');
assert(!/outline\s*:\s*(?:none|0)\b/i.test(combinedUiSource), 'UI: còn vô hiệu hóa outline bàn phím');
assert(!/placeholder=["'][^"']*\.\.\./i.test(combinedUiSource), 'UI: placeholder phải dùng ký tự …');
assert(!/auth-intro/.test(combinedUiSource), 'UI: còn lớp giới thiệu đăng nhập đã loại bỏ');
assert(
    /--font-brand\s*:\s*var\(--font-ui\)\s*;/.test(tokens),
    '00-design-tokens.css: font nhận diện phải dùng chung font UI'
);
for (const relativePath of htmlFiles) {
    assert(
        !/family=Outfit|font-family\s*:\s*['"]?Outfit/i.test(sources.get(relativePath)),
        `${relativePath}: không được tải hoặc dùng font Outfit riêng`
    );
}
assert(/font-synthesis\s*:\s*none/.test(tokens), '00-design-tokens.css: thiếu chặn tổng hợp độ đậm giả');
for (const tokenName of [
    '--space-1',
    '--space-2',
    '--space-3',
    '--space-4',
    '--control-height-sm',
    '--control-height-md',
    '--control-height-touch',
    '--z-sticky',
    '--z-popover',
    '--z-modal',
    '--z-toast'
]) {
    assert(tokens.includes(`${tokenName}:`), `00-design-tokens.css: thiếu token hệ thống ${tokenName}`);
}
assert(
    /\.btn\s*\{[^}]*min-height:\s*var\(--control-height-md\);[^}]*padding:\s*0 16px\s*;/s.test(baseCss)
        && /\.btn-primary\s*\{[^}]*background:\s*var\(--accent-blue\)/s.test(baseCss)
        && /\.btn-secondary\s*\{[^}]*background:\s*var\(--card-bg\)/s.test(baseCss)
        && /\.btn-danger\s*\{[^}]*color:\s*var\(--accent-red\)/s.test(baseCss),
    '00-base.css: thiếu định nghĩa bộ 5 class nút bấm chuẩn (.btn-primary, .btn-secondary, .btn-danger)'
);
assert(
    /\.section-divider\s*\{[^}]*background:\s*var\(--panel-border\)/s.test(baseCss)
        && /\.toolbar-separator\s*\{[^}]*background:\s*var\(--panel-border\)/s.test(baseCss),
    '00-base.css: thiếu định nghĩa đường phân cách chuẩn (.section-divider, .toolbar-separator)'
);
assert(/<html\s+lang=["']vi["']/i.test(sources.get('404.html')), '404.html: thiếu ngôn ngữ tiếng Việt');
assert(/Về trang đăng nhập/.test(sources.get('404.html')), '404.html: nội dung 404 chưa được đồng bộ tiếng Việt');
assert(!/<style\b/i.test(sources.get('404.html')), '404.html: phải tái sử dụng lớp Auth Portal thay vì tạo style cục bộ.');
assert(/auth-not-found-page/.test(sources.get('404.html')), '404.html: phải dùng biến thể trang lỗi thuộc Auth Portal.');

const authCss = sources.get('assets/css/auth-portal.css');
const trackerVisualCss = sources.get('assets/css/10-tracker.css');
const internalVisualCss = sources.get('assets/css/90-internal-directory.css');
const projectWorkflowVisualCss = sources.get('assets/css/90-project-workflow.css');
assert(/\.auth-input,[\s\S]*?min-height:\s*var\(--control-height-md\);/s.test(authCss), 'Auth/Admin: input phải dùng control 38px trên desktop.');
assert(/\.auth-toast\s*\{[^}]*border-radius:\s*var\(--radius-card\);[^}]*box-shadow:\s*var\(--shadow-md\);/s.test(authCss), 'Auth/Admin: toast phải dùng elevation chuẩn.');
assert(/\.tracker-kpi-card\s*\{[^}]*border-radius:\s*var\(--radius-card\);[^}]*box-shadow:\s*var\(--shadow-sm\);/s.test(trackerVisualCss), 'Dashboard: KPI card phải dùng card/elevation chuẩn.');
assert(/\.internal-directory-card\s*\{[^}]*border-radius:\s*var\(--radius-card\);[^}]*box-shadow:\s*var\(--shadow-sm\);/s.test(internalVisualCss), 'Dữ liệu nội bộ: card phải dùng card/elevation chuẩn.');
assert(/\.pwi-toast\s*\{[^}]*border-radius:\s*var\(--radius-card\);[^}]*box-shadow:\s*var\(--shadow-md\);/s.test(projectWorkflowVisualCss), 'Chi tiết dự án: toast phải dùng elevation chuẩn.');
assert(/\.pwi-work-title-cell strong\s*\{[^}]*font-weight:\s*var\(--font-weight-regular\);/s.test(projectWorkflowVisualCss), 'Chi tiết dự án: tên đầu việc phải dùng trọng số chữ thường để ưu tiên khả năng đọc.');

const appHtml = sources.get('app.html');
assert(
    !/assets\/css\/10-tracker\.css\?v=20260806-07/.test(appHtml),
    'app.html: phải dùng phiên bản CSS mới để Production tải đúng căn chỉnh bảng Thư viện.'
);
assert(
    !/assets\/css\/10-tracker\.css\?v=20260810-02/.test(appHtml),
    'app.html: phải làm mới cache CSS tracker sau khi thay native file input bằng control căn giữa.'
);
assert(
    !/assets\/css\/00-base\.css\?v=20260728-04/.test(appHtml),
    'app.html: phải làm mới cache CSS nền sau khi chỉnh căn giữa input chọn tệp.'
);
assert(
    !/assets\/css\/60-mobile\.css\?v=20260806-08/.test(appHtml),
    'app.html: phải làm mới cache CSS mobile sau khi chỉnh hàng ngày của thẻ văn bản.'
);
assert(
    !/<i\b(?![^>]*\baria-hidden=)[^>]*>/gis.test(appHtml),
    'app.html: icon trang trí phải có aria-hidden'
);

for (const relativePath of ['assets/js/library.js', 'assets/js/tracker.js']) {
    const source = read(relativePath);
    assert(
        !/<i\b(?![^>]*\baria-hidden=)[^>]*>/gis.test(source),
        `${relativePath}: icon trang trí sinh động phải có aria-hidden`
    );
}

const trackerSource = read('assets/js/tracker.js');
const librarySource = read('assets/js/library.js');
const roadmapSource = read('assets/js/roadmap.js');
const trackerCss = sources.get('assets/css/10-tracker.css');
const libraryCss = sources.get('assets/css/20-library.css');
assert(
    /@media\s*\(min-width:\s*1201px\)\s*\{[\s\S]*?\.internal-template-head\s*\{[\s\S]*?display:\s*grid;[\s\S]*?grid-template-columns:\s*minmax\(250px,\s*0\.85fr\)\s+minmax\(0,\s*2\.15fr\);[\s\S]*?\.internal-template-head\s+\.library-hero-filters\s*\{[\s\S]*?grid-template-columns:\s*repeat\(4,\s*minmax\(0,\s*1fr\)\);/s.test(libraryCss),
    '20-library.css: Desktop phải đặt tiêu đề biểu mẫu và bốn bộ lọc trên cùng một hàng.'
);
assert(
    /@media\s*\(min-width:\s*1201px\)\s*\{[\s\S]*?\.internal-template-head\s+\.library-hero-filters:has\(#internalUploadTrigger\[hidden\]\)\s+select#internalGroupFilter\s*\{[\s\S]*?grid-column:\s*auto;/s.test(libraryCss),
    '20-library.css: Desktop không được để bộ lọc phụ lục chiếm cả hàng khi nút thêm biểu mẫu bị ẩn.'
);
assert(
    /#libraryTable th:nth-child\(2\),\s*#libraryTable td:nth-child\(2\)\s*\{\s*width:\s*185px !important;\s*text-align:\s*center;\s*white-space:\s*nowrap;\s*\}/.test(trackerCss),
    '10-tracker.css: cột Số hiệu phải rộng 185px và căn giữa tiêu đề/dữ liệu.'
);
assert(
    /#libraryTable th:nth-child\(7\),\s*#libraryTable td:nth-child\(7\),\s*#libraryTable th:nth-child\(8\),\s*#libraryTable td:nth-child\(8\)\s*\{\s*width:\s*112px !important;\s*text-align:\s*center;\s*white-space:\s*nowrap;\s*\}/.test(trackerCss),
    '10-tracker.css: cột Ban hành và Hiệu lực phải rộng 112px để ngày dd\/mm\/yyyy căn giữa thực tế.'
);
assert(
    /family=Inter:wght@400;500;600;700/.test(trackerSource)
        && /--font-ui:Inter,"Segoe UI",Arial,sans-serif/.test(trackerSource),
    'assets/js/tracker.js: báo cáo xuất phải tải và dùng cùng font Inter với ứng dụng'
);
assert(
    !/font-size\s*:\s*[0-9.]+(?:px|rem)\b/i.test(trackerSource),
    'assets/js/tracker.js: CSS sinh động còn cỡ chữ ngoài token'
);
assert(
    !/font-weight\s*:\s*(?:[1-9]00|650|750|850|950)\b/i.test(trackerSource),
    'assets/js/tracker.js: CSS sinh động còn độ đậm ngoài token'
);
for (const match of trackerSource.matchAll(/<tr\b[^>]*\bonclick=[^>]*>/gis)) {
    const tag = match[0];
    assert(
        /\brole=["']button["']/.test(tag)
            && /\btabindex=["']0["']/.test(tag)
            && /\bonkeydown=/.test(tag),
        `assets/js/tracker.js: hàng bảng có onclick phải dùng được bằng bàn phím (${tag.slice(0, 90)}…)`
    );
}
assert(
    !/\btr[.]onclick\s*=/.test(librarySource),
    'assets/js/library.js: không được gắn click trực tiếp lên cả hàng bảng; phải dùng nút hoặc liên kết thật'
);
assert(/\.modal-backdrop\s*\{[^}]*z-index:\s*var\(--z-modal\)/s.test(baseCss), 'Modal chuẩn phải dùng lớp z-index modal, không dùng lớp popover thấp hơn.');
assert(
    !/library-mobile-doc-card[\s\S]{0,180}role="button"/.test(librarySource),
    'assets/js/library.js: card không được giả làm button khi đã có nút mở tệp rõ ràng'
);
assert(
    !/\bstyle\s*=\s*["']/.test(librarySource),
    'assets/js/library.js: markup sinh động phải dùng class sở hữu trong 20-library.css, không dùng inline style'
);
assert(
    !/style=["'][^"']*(?:border-color|(?<![-\w])color\s*:|display\s*:\s*inline-flex|padding\s*:|margin\s*:|width\s*:\s*44px)[^"']*["']/i.test(trackerSource),
    'assets/js/tracker.js: style trình bày cố định phải chuyển về class sở hữu; inline style chỉ dành cho biến hình học động'
);
assert(
    !/style=["'][^"']*color\s*:/i.test(roadmapSource),
    'assets/js/roadmap.js: trạng thái rỗng phải dùng class sở hữu, không dùng inline color'
);

const totalImportant = (combinedUiSource.match(/!important/g) || []).length;
for (const [relativePath, source] of sources.entries()) {
    if (!relativePath.endsWith('.css') || relativePath.endsWith('00-design-tokens.css')) continue;
    const hardcodedRadii = Array.from(source.matchAll(/border-radius\s*:\s*(\d+(?:[.]\d+)?(?:px|rem))/gi));
    assert(
        hardcodedRadii.length === 0,
        `${relativePath}: border-radius phải dùng token (${hardcodedRadii.map(match => match[1]).join(', ')})`
    );
    const globalZIndexes = Array.from(source.matchAll(/z-index\s*:\s*(\d{4,})\b/gi));
    assert(
        globalZIndexes.length === 0,
        `${relativePath}: lớp nổi toàn cục phải dùng z-index token (${globalZIndexes.map(match => match[1]).join(', ')})`
    );
}
assert(
    totalImportant < 100,
    `UI: còn ${totalImportant} !important; ngân sách cascade phải dưới 100`
);
const totalFontSizes = cssFiles
    .filter(fileName => !fileName.endsWith('00-design-tokens.css'))
    .reduce((count, relativePath) => count + declarations(sources.get(relativePath), 'font-size').length, 0);

if (failures.length) {
    console.error(`UI design-system audit thất bại (${failures.length} lỗi):`);
    failures.forEach(message => console.error(`- ${message}`));
    process.exit(1);
}

console.log('UI design-system audit: PASS');
console.log(`- ${htmlFiles.length} trang dùng token thiết kế chung`);
console.log(`- ${totalFontSizes} khai báo cỡ chữ đều đi qua thang chuẩn`);
console.log('- Mobile không thay đổi typography');
console.log('- Không còn transition: all, outline bị tắt hoặc typography !important');
console.log(`- ${totalImportant} !important còn lại chỉ thuộc bố cục/trạng thái cũ`);
