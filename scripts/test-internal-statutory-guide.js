const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');

function readUtf8(relativePath) {
    const bytes = fs.readFileSync(path.join(root, relativePath));
    assert.notEqual(bytes[0], 0xef, `${relativePath} không được có UTF-8 BOM`);
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    assert.equal(text.includes('\uFFFD'), false, `${relativePath} chứa ký tự thay thế do lỗi mã hóa`);
    return text;
}

function loadGuideCatalog() {
    const context = vm.createContext({});
    vm.runInContext(
        `${readUtf8('assets/js/data/project-statutory-approval-guides.js')}\n;globalThis.__GUIDES__ = PROJECT_STATUTORY_APPROVAL_GUIDES;`,
        context,
        { filename: 'project-statutory-approval-guides.js' }
    );
    return context.__GUIDES__;
}

function loadGuideHelpers() {
    const context = vm.createContext({
        console,
        URL,
        document: { getElementById() { return null; } },
        window: {
            DLegalI18n: { getLocale() { return 'vi'; } },
            dLegalSharedResources: { get() { return []; } },
            addEventListener() {}
        }
    });
    vm.runInContext(
        `${readUtf8('assets/js/data/project-statutory-approval-guides.js')}\n${readUtf8('assets/js/internal-data.js')}\n;globalThis.__GUIDE_HELPERS__ = Object.freeze({ getInternalStatutoryGuideLocale, getInternalStatutoryGuideResourceGroup, isManagedInternalStatutoryGuideResource, getManagedInternalStatutoryGuideResource, getInternalStatutoryGuide, getInternalStatutoryGuideEmbedUrl });`,
        context,
        { filename: 'internal-data.js' }
    );
    return context.__GUIDE_HELPERS__;
}

function testGuideCatalog() {
    const catalog = loadGuideCatalog();
    assert.deepEqual(Object.keys(catalog.workbooks).sort(), ['en', 'zh']);

    for (const locale of ['en', 'zh']) {
        const workbook = catalog.workbooks[locale];
        assert.equal(workbook.sheets.length, 17, `${locale} phải có đủ 17 sheet nguồn`);
        assert.match(workbook.downloadPath, /2026_PROJECT_STATUTORY_APPROVAL_MASTER_GUIDE_VN_(?:EN|CN)\.xlsx$/);
        assert.match(workbook.flowchartPath, /project-statutory-approval-flowchart-(?:en|zh)\.png$/);
        assert.ok(workbook.sheets.every(sheet => sheet.id && sheet.name));
    }
}

function testLocaleSelection() {
    const helpers = loadGuideHelpers();
    assert.equal(helpers.getInternalStatutoryGuideLocale('vi'), 'en');
    assert.equal(helpers.getInternalStatutoryGuideLocale('en'), 'en');
    assert.equal(helpers.getInternalStatutoryGuideLocale('zh'), 'zh');
    assert.equal(helpers.getInternalStatutoryGuide('zh').locale, 'zh');
    assert.equal(helpers.getInternalStatutoryGuideResourceGroup('en'), 'statutory-guide-en');
    assert.equal(helpers.getInternalStatutoryGuideResourceGroup('zh'), 'statutory-guide-zh');
    assert.equal(helpers.isManagedInternalStatutoryGuideResource({
        scope: 'internal', stage: 'Pháp lý Chủ đầu tư', type: 'Workbook cẩm nang pháp lý', group: 'statutory-guide-en', file: { id: 'f1', name: 'guide.xlsx' }
    }), true);
    assert.equal(helpers.isManagedInternalStatutoryGuideResource({
        scope: 'internal', stage: 'Biểu mẫu', type: 'Workbook cẩm nang pháp lý', group: 'statutory-guide-en', file: { id: 'f1', name: 'guide.xlsx' }
    }), false);
    assert.match(
        helpers.getInternalStatutoryGuideEmbedUrl(helpers.getInternalStatutoryGuide('zh')),
        /view\.officeapps\.live\.com\/op\/embed\.aspx\?src=.*VN_CN\.xlsx/
    );
}

function testIntegrationContract() {
    const app = readUtf8('app.html');
    const internalData = readUtf8('assets/js/internal-data.js');
    const i18nCatalog = readUtf8('assets/js/i18n-app-catalog.js');
    assert.match(app, /assets\/js\/data\/project-statutory-approval-guides\.js\?v=/);
    assert.match(app, /assets\/js\/i18n-app-catalog\.js\?v=20260818-02/);
    assert.match(internalData, /data-internal-view="statutory-guide"/);
    assert.match(internalData, /data-i18n="internal\.guide\.tab"/);
    assert.match(i18nCatalog, /'internal\.guide\.tab': 'Pháp lý Chủ đầu tư'/);
    assert.match(i18nCatalog, /'internal\.guide\.kicker': 'Pháp lý Chủ đầu tư'/);
    assert.match(i18nCatalog, /'internal\.guide\.title': 'Cẩm nang pháp lý Chủ đầu tư'/);
    assert.match(i18nCatalog, /'Đối tác & cơ quan': \{ vi: 'Đối tác & cơ quan', en: 'Partners & agencies', 'zh-CN': '合作伙伴与机构' \}/);
    assert.match(internalData, /data-i18n="internal\.guide\.tab">Pháp lý Chủ đầu tư</);
    assert.match(internalData, /'Pháp lý Chủ đầu tư'/);
    assert.match(internalData, /internal-statutory-guide__flowchart/);
    assert.match(internalData, /data-statutory-guide-upload/);
    assert.match(internalData, /uploadSharedResource/);
    assert.match(internalData, /statutory-guide-\$\{getInternalStatutoryGuideLocale/);
    assert.match(internalData, /getSharedResourceFileUrl/);
    assert.match(internalData, /\['owner', 'admin'\]\.includes\(role\)/);
    assert.match(internalData, /!isManagedInternalStatutoryGuideResource\(resource\)/);
    assert.match(internalData, /target="_blank"/);
    assert.match(internalData, /downloadPath/);
    assert.match(internalData, /download/);
    assert.equal(
        (internalData.match(/class="internal-statutory-guide__actions"/g) || []).length,
        1,
        'Khu vực thao tác workbook chỉ có một lớp bọc'
    );
    assert.match(internalData, /internal-statutory-guide__manage-controls/);
    assert.match(internalData, /data-statutory-guide-file-button/);
    assert.match(internalData, /data-statutory-guide-file-name/);
    assert.match(internalData, /internal\.guide\.chooseFile/);
    assert.match(internalData, /internal\.guide\.noFileChosen/);
    assert.doesNotMatch(internalData, /internal-statutory-guide__manage["']/);
    assert.doesNotMatch(internalData, /internalStatutoryGuideManageTitle/);
    assert.doesNotMatch(i18nCatalog, /Workbook nguồn được nhúng trực tiếp|The source workbook is embedded directly|直接嵌入源工作簿/);
    for (const key of [
        'internal.guide.manage',
        'internal.guide.replace',
        'internal.guide.current',
        'internal.guide.uploading',
        'internal.guide.uploaded',
        'internal.guide.chooseFile',
        'internal.guide.noFileChosen'
    ]) {
        assert.match(i18nCatalog, new RegExp(`['"]${key}['"]`), `${key} phải có bản dịch.`);
    }
}

function run() {
    testGuideCatalog();
    testLocaleSelection();
    testIntegrationContract();
    console.log('PASS internal statutory approval guide');
}

run();
