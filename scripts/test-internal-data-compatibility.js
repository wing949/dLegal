const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const internalDataSource = readUtf8('assets/js/internal-data.js');

for (const retiredSource of [
    'internalOrganizationStatusFilter',
    'internalOrganizationSort',
    ".internal-hero .library-hero-filters"
]) {
    assert.equal(internalDataSource.includes(retiredSource), false, `Không được giữ code control danh bạ đã xóa: ${retiredSource}`);
}

assert.match(internalDataSource, /id="internalOrganizationLifecycleBtn"/, 'Drawer tổ chức phải có nút Lưu trữ\/Khôi phục dùng chung.');
assert.match(internalDataSource, /function toggleInternalOrganizationArchive\(/, 'Danh bạ phải có luồng Lưu trữ\/Khôi phục tổ chức.');
assert.match(internalDataSource, /archiveOrganization\(\{[\s\S]*?expectedRevision[\s\S]*?archived:\s*nextArchived/, 'Lưu trữ\/Khôi phục phải dùng API với khóa revision.');
assert.match(internalDataSource, /hasInternalDirectoryPermission\('organization\.archive'\)/, 'Nút vòng đời tổ chức phải được bảo vệ bằng quyền organization.archive.');
assert.match(internalDataSource, /organization\.archived\s*&&\s*!canViewArchived/, 'Người không có quyền lưu trữ không được thấy tổ chức đã lưu trữ.');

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
            projectIds: ['project-1', 'project-2']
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
        const archived = __internalDataCompatibility.normalizeInternalOrganization({
            id: 'org-archived',
            name: 'Tổ chức lưu trữ',
            type: 'design_consultant',
            status: 'archived',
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
            archivedStatus: archived.status,
            archivedFlag: archived.archived,
            snapshots: __internalDataCompatibility.getInternalOrganizationSnapshots()
        });
    })()`, context));

    assert.equal(result.explicitCode, 'NEW/2026');
    assert.equal(result.legacyCode, 'LEGACY_99');
    assert.match(result.explicitCard, /Mã HĐXD: NEW\/2026/);
    assert.doesNotMatch(result.explicitCard, /Mã HĐXD: LEGACY-42/);
    assert.match(result.explicitCard, /title="Dự án liên kết"[\s\S]*?2 dự án liên kết/);
    assert.ok(
        result.explicitCard.indexOf('title="Dự án liên kết"') < result.explicitCard.indexOf('internal-directory-card__capability-section'),
        'Số dự án liên kết phải nằm trên hàng thông tin cùng tỉnh/thành và mã HĐXD.'
    );
    assert.doesNotMatch(result.explicitCard, /title="Dự án hợp tác"/);
    assert.match(result.legacyCard, /Mã HĐXD: LEGACY_99/);
    assert.match(result.fireSafetyCard, /Tư vấn PCCC/);
    assert.match(result.fireSafetyCard, /fa-fire-extinguisher/);
    assert.equal(result.archivedStatus, 'archived');
    assert.equal(result.archivedFlag, true);
    assert.deepEqual(
        result.snapshots.map(organization => organization.certificateCode),
        ['NEW/2026', 'LEGACY_99', 'PCCC-2026']
    );
}

function testProjectParticipationPickerUi() {
    const source = readUtf8('assets/js/tracker.js');
    assert.match(source, /<select name="counterpartyOrganizationId"/, 'Hồ sơ Văn bản/Kết quả phải giữ một dropdown Cơ quan/đối tác dùng chung.');
    assert.match(source, /pccc_consultant: 'Tư vấn PCCC'/, 'Danh sách chọn đầu việc phải hiển thị nhãn Tư vấn PCCC.');
    assert.doesNotMatch(source, /Đơn vị tham gia \/ tư vấn/, 'Không tạo dropdown liên kết trùng với Cơ quan/đối tác hiện có.');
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
    testProjectParticipationPickerUi();
    console.log('PASS internal data compatibility');
}

run().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
