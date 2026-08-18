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

function loadGuideHelpers(resources = []) {
    const context = vm.createContext({
        console,
            URL,
            URLSearchParams,
        document: { getElementById() { return null; } },
        window: {
            DLegalI18n: { getLocale() { return 'vi'; } },
            dLegalSharedResources: { get() { return resources; } },
            addEventListener() {}
        }
    });
    vm.runInContext(
        `${readUtf8('assets/js/data/project-statutory-approval-guides.js')}\n${readUtf8('assets/js/internal-data.js')}\n;globalThis.__GUIDE_HELPERS__ = Object.freeze({ getInternalStatutoryGuideLocale, getInternalStatutoryGuideResourceGroup, isManagedInternalStatutoryGuideResource, getManagedInternalStatutoryGuideResource, getInternalStatutoryGuide, getInternalStatutoryGuideEmbedUrl, getInternalStatutoryDocumentEmbedUrl, getInternalStatutorySignatureDocumentUrl, getInternalStatutorySignSelection, setInternalStatutorySignSelection });`,
        context,
        { filename: 'internal-data.js' }
    );
    return context.__GUIDE_HELPERS__;
}

function testGuideCatalog() {
    const catalog = loadGuideCatalog();
    assert.equal(catalog.schemaVersion, 2, 'catalog phải chứa metadata tài liệu Word');
    assert.deepEqual(Object.keys(catalog.workbooks).sort(), ['en', 'zh']);

    for (const locale of ['en', 'zh']) {
        const workbook = catalog.workbooks[locale];
        assert.equal(workbook.sheets.length, 17, `${locale} phải có đủ 17 sheet nguồn`);
        assert.match(workbook.downloadPath, /2026_PROJECT_STATUTORY_APPROVAL_MASTER_GUIDE_VN_(?:EN|CN)\.xlsx$/);
        assert.match(workbook.flowchartPath, /project-statutory-approval-flowchart-(?:en|zh)\.png$/);
        assert.match(workbook.documents.request.downloadPath, /FDI_MEMO_01_DE_NGHI_CDT_CUNG_CAP_HO_SO_VN_(?:EN|CN)\.docx$/);
        assert.match(workbook.documents.signature.downloadPath, /FDI_MEMO_02_DE_NGHI_CDT_KY_TEN_DONG_DAU_VN_(?:EN|CN)\.docx$/);
        assert.ok(workbook.sheets.every(sheet => sheet.id && sheet.name));
    }
}

function testLocaleSelection() {
    const helpers = loadGuideHelpers();
    assert.equal(helpers.getInternalStatutoryGuideLocale('vi'), 'en');
    assert.equal(helpers.getInternalStatutoryGuideLocale('en'), 'en');
    assert.equal(helpers.getInternalStatutoryGuideLocale('zh'), 'zh');
    assert.equal(helpers.getInternalStatutoryGuide('zh').locale, 'zh');
    assert.match(helpers.getInternalStatutoryGuide('en').documents.request.downloadPath, /_VN_EN\.docx$/);
    assert.match(helpers.getInternalStatutoryGuide('zh').documents.signature.downloadPath, /_VN_CN\.docx$/);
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

function testManagedWorkbookUsesHighestRevision() {
    const helpers = loadGuideHelpers([
        {
            id: 'guide-en-revision-2',
            scope: 'internal',
            stage: 'Pháp lý Chủ đầu tư',
            type: 'Workbook cẩm nang pháp lý',
            group: 'statutory-guide-en',
            revision: 2,
            file: { id: 'file-revision-2', name: 'guide-revision-2.xlsx', uploadedAt: '2026-08-18T10:00:00.000Z' }
        },
        {
            id: 'guide-en-revision-3',
            scope: 'internal',
            stage: 'Pháp lý Chủ đầu tư',
            type: 'Workbook cẩm nang pháp lý',
            group: 'statutory-guide-en',
            revision: 3,
            file: { id: 'file-revision-3', name: 'guide-revision-3.xlsx', uploadedAt: '2026-08-17T10:00:00.000Z' }
        }
    ]);
    const guide = helpers.getManagedInternalStatutoryGuideResource('en');
    assert.equal(guide.id, 'guide-en-revision-3');
    assert.equal(guide.revision, 3);
}

function testSignatureChecklist() {
    const helpers = loadGuideHelpers();
    assert.deepEqual(Array.from(helpers.getInternalStatutorySignSelection()), ['CP1', 'CP2', 'CP3', 'CP4', 'CP5', 'CP6', 'CP7', 'CP8']);
    assert.deepEqual(Array.from(helpers.setInternalStatutorySignSelection(['CP3', 'CP3', 'invalid', 'CP8'])), ['CP3', 'CP8']);
    const documentUrl = helpers.getInternalStatutorySignatureDocumentUrl('zh', ['CP8', 'invalid', 'CP3', 'CP8']);
    assert.match(documentUrl, /^\/api\/investor-signature-document\?/);
    assert.match(documentUrl, /locale=zh/);
    assert.match(documentUrl, /procedures=CP3%2CCP8/);
    assert.match(
        documentUrl,
        /v=20260818-03/,
        'Mỗi đợt phát hành Word ký, đóng dấu phải đổi URL xem để Office Online không dùng bản cache cũ.'
    );
    assert.match(
        helpers.getInternalStatutorySignatureDocumentUrl('en', ['CP3'], { download: true }),
        /download=1/,
        'Nút tải phải yêu cầu server trả Content-Disposition attachment với tên .docx.'
    );
    assert.match(
        helpers.getInternalStatutoryDocumentEmbedUrl(documentUrl),
        /view\.officeapps\.live\.com\/op\/embed\.aspx\?src=.*investor-signature-document/
    );
}

function testInternalSubtabOrder() {
    const internalData = readUtf8('assets/js/internal-data.js');
    const tabMarkup = internalData.match(/tabList\.innerHTML\s*=\s*`([\s\S]*?)`;\s*main\.prepend/u)?.[1] || '';
    assert.ok(tabMarkup, 'Không tìm thấy markup các tab Dữ liệu nội bộ.');
    assert.ok(
        tabMarkup.indexOf('internalIndustrialZonesTab') < tabMarkup.indexOf('internalStatutoryGuideTab'),
        'Danh mục KCN/CCN phải đứng trước Pháp lý Chủ đầu tư trong thanh tab Dữ liệu nội bộ.'
    );
}

function testIntegrationContract() {
    const app = readUtf8('app.html');
    const internalData = readUtf8('assets/js/internal-data.js');
    const internalDirectoryCss = readUtf8('assets/css/90-internal-directory.css');
    const i18nCatalog = readUtf8('assets/js/i18n-app-catalog.js');
    assert.match(app, /assets\/js\/data\/project-statutory-approval-guides\.js\?v=/);
    assert.match(app, /assets\/js\/i18n-app-catalog\.js\?v=20260818-07|assets\/js\/i18n-app-catalog\.js\?v=20260818-06/);
    assert.match(app, /assets\/js\/data\/project-statutory-approval-guides\.js\?v=20260818-02/);
    assert.match(internalData, /data-internal-view="statutory-guide"/);
    assert.match(internalData, /data-i18n="internal\.guide\.tab"/);
    assert.match(i18nCatalog, /'internal\.guide\.tab': 'Pháp lý Chủ đầu tư'/);
    assert.match(i18nCatalog, /'internal\.guide\.kicker': 'Pháp lý Chủ đầu tư'/);
    assert.match(i18nCatalog, /'internal\.guide\.title': 'Cẩm nang pháp lý Chủ đầu tư'/);
    assert.match(i18nCatalog, /'Đối tác & cơ quan': \{ vi: 'Đối tác & cơ quan', en: 'Partners & agencies', 'zh-CN': '合作伙伴与机构' \}/);
    assert.match(internalData, /data-i18n="internal\.guide\.tab">Pháp lý Chủ đầu tư</);
    assert.match(internalData, /'Pháp lý Chủ đầu tư'/);
    assert.match(internalData, /internal-statutory-guide__document-grid/);
    assert.match(internalData, /data-statutory-guide-document="\$\{kind\}"/);
    assert.match(internalData, /documentCard\(requestDocument, 'request'/);
    assert.match(internalData, /documentCard\(signatureDocument, 'signature'/);
    assert.match(internalData, /data-statutory-guide-sign-procedure/);
    assert.match(internalData, /data-statutory-guide-sign-menu/);
    assert.match(internalData, /data-statutory-guide-signature-preview/);
    assert.match(internalData, /data-statutory-guide-signature-link/);
    assert.match(
        internalData,
        /href="\$\{internalEscapeHtml\(documentDownloadPath\)\}"/,
        'URL tải Word ký đóng dấu phải giữ nguyên mã hóa từ URLSearchParams; encodeURI lần hai sẽ biến dấu phẩy thành %252C.'
    );
    assert.doesNotMatch(
        internalData,
        /encodeURI\(documentDownloadPath\)/,
        'Không được mã hóa URL tải Word ký đóng dấu lần thứ hai.'
    );
    assert.doesNotMatch(internalData, /internal-statutory-guide__sign-table/);
    assert.doesNotMatch(internalData, /Bảng thống kê đầu mục được chọn/);
    assert.doesNotMatch(internalData, /class="internal-statutory-guide__flowchart"/);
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
    assert.match(internalData, /Number\.isSafeInteger\(Number\(right\.revision\)\)/);
    assert.match(internalData, /internal-statutory-guide__status" data-statutory-guide-status/);
    assert.match(internalDirectoryCss, /\.internal-statutory-guide__document-card\s*\{[\s\S]*?align-content:\s*start;/);
    assert.match(internalDirectoryCss, /\.internal-statutory-guide__document-frame\s*\{[\s\S]*?aspect-ratio:\s*210\s*\/\s*297;/);
    assert.match(internalDirectoryCss, /\.internal-statutory-guide__sign-checklist\s*\{[\s\S]*?position:\s*relative;/);
    assert.match(
        internalDirectoryCss,
        /\.internal-statutory-guide__document-actions\s+\.internal-directory-btn,\s*\.internal-statutory-guide__sign-checklist\s+summary\s*\{[\s\S]*?min-height:\s*var\(--control-height-sm\);/,
        'Dropdown checklist phải cao bằng nút tải tệp cùng nhóm thao tác.'
    );
    assert.match(
        internalDirectoryCss,
        /\.internal-directory-btn,\s*\.internal-directory-icon-btn\s*\{[\s\S]*?text-decoration:\s*none;/,
        'Các nút thao tác dạng liên kết không được hiển thị gạch chân.'
    );
    assert.doesNotMatch(i18nCatalog, /Workbook nguồn được nhúng trực tiếp|The source workbook is embedded directly|直接嵌入源工作簿/);
    for (const key of [
        'internal.guide.manage',
        'internal.guide.replace',
        'internal.guide.current',
        'internal.guide.revision',
        'internal.guide.uploading',
        'internal.guide.uploaded',
        'internal.guide.chooseFile',
        'internal.guide.noFileChosen',
        'internal.guide.requestTitle',
        'internal.guide.signatureTitle',
        'internal.guide.openDocument',
        'internal.guide.downloadDocument',
        'internal.guide.signChecklist',
        'internal.guide.signMenu',
        'internal.guide.signRequired'
    ]) {
        assert.match(i18nCatalog, new RegExp(`['"]${key}['"]`), `${key} phải có bản dịch.`);
    }
}

function run() {
    testGuideCatalog();
    testLocaleSelection();
    testManagedWorkbookUsesHighestRevision();
    testSignatureChecklist();
    testInternalSubtabOrder();
    testIntegrationContract();
    console.log('PASS internal statutory approval guide');
}

run();
