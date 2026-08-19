const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const internalDataSource = readUtf8('assets/js/internal-data.js');

for (const retiredSource of [
    'internalOrganizationArchiveBtn',
    'toggleInternalOrganizationArchive',
    'internalOrganizationStatusFilter',
    'internalOrganizationSort',
    ".internal-hero .library-hero-filters"
]) {
    assert.equal(internalDataSource.includes(retiredSource), false, `Không được giữ code control danh bạ đã xóa: ${retiredSource}`);
}

function readUtf8(relativePath) {
    const bytes = fs.readFileSync(path.join(root, relativePath));
    assert.notEqual(bytes[0], 0xef, `${relativePath} không được có UTF-8 BOM`);
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    assert.equal(text.includes('\uFFFD'), false, `${relativePath} chứa ký tự thay thế do lỗi encoding`);
    return text;
}

function loadInternalDataContext() {
    const context = vm.createContext({
        console,
        module: { exports: {} },
        exports: {}
    });
    vm.runInContext(`${readUtf8('assets/js/internal-data.js')}
        ;globalThis.__internalDataCompatibility = Object.freeze({
            normalizeInternalOrganization,
            renderInternalOrganizationCard,
            getInternalOrganizationSnapshots,
            setOrganizations(organizations) {
                internalDirectoryState.organizations = organizations;
            }
        });`, context, { filename: 'internal-data.js' });
    return context;
}

function testCertificateCodeCompatibility() {
    const context = loadInternalDataContext();
    const result = JSON.parse(vm.runInContext(`(() => {
        const explicit = __internalDataCompatibility.normalizeInternalOrganization({
            id: 'org-explicit',
            name: 'Tư vấn mới',
            type: 'design_consultant',
            certificateCode: '  NEW/2026  ',
            capabilityProfile: 'Mã HĐXD: LEGACY-42\\nThiết kế công trình',
            contacts: [],
            attachments: [],
            projectIds: []
        });
        const legacy = __internalDataCompatibility.normalizeInternalOrganization({
            id: 'org-legacy',
            name: 'Tư vấn cũ',
            type: 'review_consultant',
            capabilityProfile: 'Mã chứng chỉ năng lực HĐXD: LEGACY_99\\nThẩm tra thiết kế',
            contacts: [],
            attachments: [],
            projectIds: []
        });
        const fireSafety = __internalDataCompatibility.normalizeInternalOrganization({
            id: 'org-pccc',
            name: 'Tư vấn PCCC',
            type: 'pccc_consultant',
            certificateCode: 'PCCC-2026',
            contacts: [],
            attachments: [],
            projectIds: []
        });
        __internalDataCompatibility.setOrganizations([explicit, legacy, fireSafety]);
        return JSON.stringify({
            explicitCode: explicit.certificateCode,
            legacyCode: legacy.certificateCode,
            explicitCard: __internalDataCompatibility.renderInternalOrganizationCard(explicit),
            legacyCard: __internalDataCompatibility.renderInternalOrganizationCard(legacy),
            fireSafetyCard: __internalDataCompatibility.renderInternalOrganizationCard(fireSafety),
            snapshots: __internalDataCompatibility.getInternalOrganizationSnapshots()
        });
    })()`, context));

    assert.equal(result.explicitCode, 'NEW/2026');
    assert.equal(result.legacyCode, 'LEGACY_99');
    assert.match(result.explicitCard, /Mã HĐXD: NEW\/2026/);
    assert.doesNotMatch(result.explicitCard, /Mã HĐXD: LEGACY-42/);
    assert.match(result.legacyCard, /Mã HĐXD: LEGACY_99/);
    assert.match(result.fireSafetyCard, /Tư vấn PCCC/);
    assert.match(result.fireSafetyCard, /fa-fire-extinguisher/);
    assert.deepEqual(
        result.snapshots.map(organization => organization.certificateCode),
        ['NEW/2026', 'LEGACY_99', 'PCCC-2026']
    );
}

function testProjectParticipationResultUi() {
    const source = readUtf8('assets/js/tracker.js');
    const participationFieldIndex = source.indexOf("label: 'Đơn vị tham gia / tư vấn'");
    const optionalDetailsIndex = source.indexOf('<details class="pwi-result-optional">', participationFieldIndex);
    assert.notEqual(participationFieldIndex, -1, 'Biểu mẫu Kết quả phải hiển thị trực tiếp trường Đơn vị tham gia / tư vấn.');
    assert.match(source, /Dự án được liên kết tự động với đơn vị đã chọn[.]/, 'Trường tham gia phải giải thích rõ cách hệ thống tính dự án liên kết.');
    assert.match(source, /pccc_consultant: 'Tư vấn PCCC'/, 'Danh sách chọn đầu việc phải hiển thị nhãn Tư vấn PCCC.');
    assert.ok(optionalDetailsIndex > participationFieldIndex, 'Trường Đơn vị tham gia / tư vấn không được đặt trong vùng Thông tin văn bản thu gọn.');
}

async function testGeologicalSurveyTypeLabel() {
    const source = readUtf8('assets/js/chatbot.js');
    const marker = '    window.legalChatbot = {';
    assert.equal(source.includes(marker), true, 'Không tìm thấy điểm khởi tạo chatbot để chạy test hành vi');
    const instrumentedSource = source.replace(
        marker,
        `    window.__chatbotCompatibility = Object.freeze({ buildApplicationOrganizationSnapshots });\n\n${marker}`
    );
    const window = {
        dLegalOrganizationDirectory: {
            async ensureLoaded() {},
            getSyncState() { return 'ready'; },
            getOrganizations() {
                return [{
                    id: 'org-geology',
                    name: 'Đơn vị khảo sát',
                    type: 'geological_survey_consultant',
                    province: 'Quảng Ngãi',
                    address: '',
                    certificateCode: 'KSĐC-2026',
                    capabilityProfile: '',
                    notes: '',
                    attachments: [],
                    contacts: [],
                    projectIds: []
                }];
            }
        },
        addEventListener() {}
    };
    const context = vm.createContext({
        AbortController,
        clearTimeout,
        console,
        document: {
            readyState: 'loading',
            addEventListener() {},
            getElementById() { return null; },
            documentElement: { style: { setProperty() {} } }
        },
        fetch: async () => { throw new Error('Test không được gọi mạng'); },
        localStorage: {
            getItem() { return null; },
            setItem() {},
            removeItem() {}
        },
        setTimeout,
        window
    });
    vm.runInContext(instrumentedSource, context, { filename: 'chatbot.js' });

    const result = await window.__chatbotCompatibility.buildApplicationOrganizationSnapshots();
    assert.equal(result.syncState, 'ready');
    assert.equal(result.rows[0].type, 'Khảo sát địa chất');
    assert.equal(result.rows[0].certificateCode, 'KSĐC-2026');
}

async function run() {
    await testGeologicalSurveyTypeLabel();
    testCertificateCodeCompatibility();
    testProjectParticipationResultUi();
    console.log('PASS internal data compatibility');
}

run().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
