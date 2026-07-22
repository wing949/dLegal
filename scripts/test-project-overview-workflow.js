const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const featureFiles = [
    'app.html',
    'api/auth-rpc.js',
    'assets/js/core.js',
    'assets/js/chatbot.js',
    'assets/js/firebase-sync.js',
    'assets/js/tracker.js',
    'assets/js/internal-data.js',
    'assets/js/schedule-manager.js',
    'assets/css/90-project-workflow.css',
    'assets/css/90-internal-directory.css',
    'firestore.rules',
    'storage.rules',
    'scripts/migrate-project-work-items.js'
];

function readUtf8(relativePath) {
    const bytes = fs.readFileSync(path.join(root, relativePath));
    assert.notEqual(bytes[0], 0xef, `${relativePath} không được có UTF-8 BOM`);
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    assert.equal(text.includes('\uFFFD'), false, `${relativePath} chứa ký tự thay thế do lỗi encoding`);
    return text;
}

function includes(text, expected, label) {
    assert.equal(text.includes(expected), true, label);
}

function testContracts() {
    const sources = Object.fromEntries(featureFiles.map(file => [file, readUtf8(file)]));
    const app = sources['app.html'];
    const tracker = sources['assets/js/tracker.js'];
    const directory = sources['assets/js/internal-data.js'];
    const sync = sources['assets/js/firebase-sync.js'];
    const schedule = sources['assets/js/schedule-manager.js'];
    const authRpc = sources['api/auth-rpc.js'];
    const chatbot = sources['assets/js/chatbot.js'];
    const firestoreRules = sources['firestore.rules'];
    const storageRules = sources['storage.rules'];

    for (const asset of [
        'assets/css/90-project-workflow.css?v=20260721-01',
        'assets/css/90-internal-directory.css?v=20260721-01',
        'assets/js/firebase-sync.js?v=20260722-01',
        'assets/js/schedule-manager.js?v=20260721-01',
        'assets/js/core.js?v=20260721-01',
        'assets/js/tracker.js?v=20260722-01',
        'assets/js/internal-data.js?v=20260722-01',
        'assets/js/chatbot.js?v=20260721-01'
    ]) includes(app, asset, `app.html thiếu cache key mới cho ${asset}`);
    assert.equal(app.includes('risk-register.js'), false, 'Ứng dụng không được tải module Sổ đăng ký rủi ro đã loại bỏ');
    assert.equal(app.includes('80-risk-register.css'), false, 'Ứng dụng không được tải CSS Sổ đăng ký rủi ro đã loại bỏ');
    assert.equal(app.includes('internalRiskRegister'), false, 'Dữ liệu nội bộ không được giữ host Sổ đăng ký rủi ro');

    for (const tab of ['overview', 'input', 'revisions', 'result', 'correspondence']) {
        includes(tracker, `{ id: '${tab}'`, `Thiếu tab đầu việc ${tab}`);
    }
    includes(tracker, 'subscribeAllProjectWorkItems', 'Dashboard phải subscribe đầu việc toàn portfolio');
    includes(tracker, 'discardProjectWorkItemDraftFiles(uploadResult.files)', 'Lỗi finalize phải dọn file nháp');
    includes(tracker, "TRACKER_STEP_IDS.find(stepId => !completedSteps.includes(stepId)) || 9", 'Projection hoàn tất phải chuyển sang bước 9');
    includes(tracker, 'getStepActual: getDerivedProjectStepActual', 'Projection phải cung cấp ngày thực tế cho lịch');
    includes(tracker, 'const newId = generateUniqueProjectId()', 'Dự án mới phải dùng ID không tái sử dụng');
    includes(tracker, 'Bạn có thay đổi chưa lưu. Chuyển mục', 'Đổi tab phải cảnh báo draft chưa lưu');
    includes(tracker, 'Đầu việc cũ đã hoàn thành phải được migration trước khi giao người phụ trách', 'Không được giao legacy item hoàn thành trước migration');
    includes(tracker, 'payload.legacyComment = target.record.legacyComment', 'Giao legacy item phải giữ ghi chú cũ');
    includes(sync, "status: 'not_started'", 'Cloud Store chỉ được tạo đầu việc ở trạng thái chưa bắt đầu');
    assert.equal(sync.includes('input.initialStatus'), false, 'Client không được điều khiển trạng thái khởi tạo đầu việc');
    includes(tracker, 'setProjectWorkItemAssignmentBusy(true)', 'Giao việc phải khóa drawer để tránh tranh chấp với check-in');
    includes(tracker, "closeProjectWorkItemDrawer({ force: true, restoreFocus: false })", 'Mất quyền phải đóng drawer mà không hỏi lại');
    includes(tracker, 'trackerProjectActiveStepLabel', 'Header chi tiết phải cập nhật theo trạng thái đầu việc realtime');
    includes(tracker, "ProjectScheduleManager?.mount(project, detailView.querySelector('#projectSchedulePanel'))", 'Lịch dự án phải làm mới theo đầu việc realtime');
    includes(tracker, 'formatProjectWorkflowDate(dateOnly)', 'Ngày văn bản dạng date-only không được hiển thị giờ giả');
    includes(tracker, 'Phản hồi:', 'Thẻ văn bản phải hiển thị liên kết văn bản phản hồi');
    includes(tracker, 'Liên quan:', 'Thẻ văn bản phải hiển thị revision liên quan');
    assert.equal(/onclick="[^"]*toggleChecklistItem\(/.test(tracker), false, 'Không được render checkbox hoàn thành legacy');

    includes(directory, 'Đối tác &amp; cơ quan', 'Thiếu tab danh bạ nội bộ');
    includes(directory, '<span>Biểu mẫu</span>', 'Tab tài nguyên nội bộ phải chỉ còn Biểu mẫu');
    assert.equal(directory.includes('riskRegister'), false, 'Dữ liệu nội bộ không được phụ thuộc Sổ đăng ký rủi ro');
    includes(directory, 'const INTERNAL_MAX_CONTACTS = 10', 'UI phải giới hạn 10 liên hệ');
    includes(directory, 'const INTERNAL_MAX_PROJECT_LINKS = 20', 'UI phải giới hạn 20 dự án liên kết');
    includes(directory, 'setProjectWorkItemDialogSuspended(true)', 'Modal danh bạ lồng nhau phải suspend dialog đầu việc');
    includes(directory, 'drawerGeneration === operationGeneration', 'Callback save không được đóng nhầm drawer mới');
    includes(directory, 'formMutationToken === operationToken', 'Callback cũ không được mở khóa drawer mới');

    for (const method of [
        'subscribeAllProjectWorkItems', 'assignWorkItem', 'uploadWorkItemFile',
        'discardWorkItemDraftFiles', 'checkInWorkItem', 'reopenWorkItem',
        'saveWorkItemDocument', 'loadWorkItemHistory', 'listAssignableMembers',
        'subscribeOrganizations', 'saveOrganization', 'archiveOrganization'
    ]) includes(sync, method, `Cloud Store thiếu ${method}`);
    includes(sync, 'storageProjectPathSegment(input.projectId)', 'Upload phải dùng project ID Unicode/khoảng trắng an toàn');
    includes(sync, 'new Set(contacts.map(contact => contact.id)).size !== contacts.length', 'Cloud Store phải chặn mã liên hệ trùng');
    includes(sync, "boundedText(contact?.name, 120, { required: true })", 'Cloud Store phải yêu cầu tên liên hệ');
    includes(sync, "if (normalized.email && !/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(normalized.email))", 'Cloud Store phải kiểm tra email liên hệ');
    includes(schedule, 'global.dLegalProjectWorkflowProjection?.getStepActual', 'Lịch phải đọc ngày check-in đầu việc');
    includes(chatbot, "status === 'in_progress' || status === 'revision_required'", 'BOT phải nhận biết đầu việc đã bắt đầu hoặc cần sửa');
    includes(authRpc, 'member.emailVerified === true', 'Picker không được trả thành viên chưa xác minh');
    includes(firestoreRules, 'match /dlegal_project_work_items/{workItemId}', 'Thiếu Rules đầu việc');
    includes(firestoreRules, 'match /dlegal_organizations/{organizationId}', 'Thiếu Rules danh bạ');
    includes(firestoreRules, "resource.data.status in ['not_started', 'in_progress', 'revision_required']", 'Rules phải khóa nguồn trạng thái check-in');
    includes(firestoreRules, "resource.data.status == 'completed'", 'Rules phải khóa nguồn trạng thái mở lại');
    includes(firestoreRules, 'eventAfter(workItemId, parent.lastEventId).documentId == documentId', 'Văn bản phải gắn với audit event của parent');
    includes(firestoreRules, "snapshot.diff(data).affectedKeys().hasOnly([", 'Snapshot danh bạ phải khớp đầy đủ parent');
    includes(storageRules, '/work-items/{workItemId}/{recordType}/{recordId}/{fileId}', 'Thiếu Rules file đầu việc');
    includes(storageRules, 'workItemRecordDoesNotExist(workItemId, recordType, recordId)', 'Không được upload sau khi hồ sơ đã chốt');
}

function createTrackerContext() {
    const project = {
        id: 'Dự án KCN 1',
        code: 'DA-TEST',
        name: 'Dự án kiểm thử',
        completedSteps: [],
        checkedItems: {},
        stepAssignees: {},
        deadlines: {},
        appraisalType: 'cdt'
    };
    const window = {
        addEventListener() {},
        setTimeout,
        clearTimeout,
        dLegalCloudStore: {
            makeWorkItemId(projectId, stepId, itemKey) {
                return `${encodeURIComponent(projectId)}__s${stepId}__${encodeURIComponent(itemKey)}`;
            },
            getCurrentUserId() { return 'editor-1'; }
        }
    };
    const context = vm.createContext({
        window,
        document: {
            addEventListener() {},
            getElementById() { return null; },
            querySelector() { return null; },
            querySelectorAll() { return []; },
            body: { appendChild() {}, classList: { add() {}, remove() {} } }
        },
        localStorage: { getItem() { return null; }, setItem() {} },
        console,
        setTimeout,
        clearTimeout,
        requestAnimationFrame(callback) { callback(); },
        CustomEvent: function CustomEvent(type, options) { this.type = type; this.detail = options?.detail; },
        projects: [project],
        projectAccessState: { canRead: true, canEdit: true, canAdmin: true, user: { displayName: 'Quản trị' } },
        currentActiveProjectId: project.id,
        currentActiveStepId: 1,
        currentProjFilter: 'all',
        STEPS_DATA: Array.from({ length: 9 }, (_, index) => ({ id: index + 1, title: `Bước ${index + 1}` })),
        LEGAL_DOCS: [],
        escapeHtml(value) {
            return String(value ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        }
    });
    vm.runInContext(readUtf8('assets/js/tracker.js'), context, { filename: 'tracker.js' });
    return { context, project };
}

function testProjectionBehavior() {
    const { context, project } = createTrackerContext();
    vm.runInContext(`
        TRACKER_STEP_IDS.forEach(stepId => {
            (STEP_DOCUMENTS[stepId] || []).forEach((item, itemIndex) => {
                const id = getProjectWorkItemId(projects[0].id, stepId, item.key);
                getProjectWorkItemMap(projects[0].id).set(id, {
                    id,
                    projectId: String(projects[0].id),
                    stepId,
                    itemKey: item.key,
                    status: 'completed',
                    latestRevision: 1,
                    latestRevisionId: 'rev-1',
                    completedAt: itemIndex === 0 ? '2026-07-20T02:00:00.000Z' : '2026-07-21T02:00:00.000Z',
                    stateRevision: 1,
                    assigneeUid: 'editor-1',
                    assigneeName: 'Nguyễn An'
                });
            });
        });
    `, context);

    const complete = vm.runInContext('getDerivedProjectWorkflowProjection(projects[0])', context);
    assert.equal(complete.activeStep, 9);
    assert.equal(complete.progress, 100);
    assert.deepEqual(Array.from(complete.completedSteps), [1, 2, 3, 4, 5, 6, 7, 8]);

    const actual = vm.runInContext('getDerivedProjectStepActual(projects[0], 3)', context);
    assert.equal(actual.isComplete, true);
    assert.equal(actual.actualFinish, '2026-07-21');
    assert.equal(actual.source, 'work-items');

    vm.runInContext(`
        const migratedItem = STEP_DOCUMENTS[3][0];
        const migratedId = getProjectWorkItemId(projects[0].id, 3, migratedItem.key);
        const migratedRecord = getProjectWorkItemMap(projects[0].id).get(migratedId);
        getProjectWorkItemMap(projects[0].id).set(migratedId, {
            ...migratedRecord,
            latestRevision: 0,
            latestRevisionId: '',
            completedAt: '2026-07-21T02:00:00.000Z'
        });
    `, context);
    const mixedActual = vm.runInContext('getDerivedProjectStepActual(projects[0], 3)', context);
    assert.equal(mixedActual.actualFinish, '2026-07-21', 'Các check-in thật khác vẫn quyết định ngày hoàn thành bước');

    vm.runInContext(`
        (STEP_DOCUMENTS[3] || []).forEach(item => {
            const id = getProjectWorkItemId(projects[0].id, 3, item.key);
            const record = getProjectWorkItemMap(projects[0].id).get(id);
            getProjectWorkItemMap(projects[0].id).set(id, {
                ...record,
                latestRevision: 0,
                latestRevisionId: '',
                completedAt: '2026-07-21T02:00:00.000Z'
            });
        });
    `, context);
    const migrationOnlyActual = vm.runInContext('getDerivedProjectStepActual(projects[0], 3)', context);
    assert.equal(migrationOnlyActual.isComplete, true);
    assert.equal(migrationOnlyActual.actualFinish, '', 'Ngày migration không được giả làm ngày check-in');

    vm.runInContext(`
        const pendingItem = STEP_DOCUMENTS[3][0];
        const pendingId = getProjectWorkItemId(projects[0].id, 3, pendingItem.key);
        const pendingRecord = getProjectWorkItemMap(projects[0].id).get(pendingId);
        getProjectWorkItemMap(projects[0].id).set(pendingId, { ...pendingRecord, status: 'revision_required' });
    `, context);
    const reopened = vm.runInContext('getDerivedProjectWorkflowProjection(projects[0])', context);
    assert.equal(reopened.activeStep, 3);
    assert.equal(reopened.progress < 100, true);

    const inlineLiteral = vm.runInContext("getInlineJavaScriptLiteral('project-legacy 1')", context);
    assert.equal(inlineLiteral, '&quot;project-legacy 1&quot;');
    const freshProjectId = vm.runInContext(`
        projects.splice(0, projects.length, { id: 1, code: 'DA-0001' }, { id: 2, code: 'DA-0002' });
        projects.pop();
        generateUniqueProjectId();
    `, context);
    assert.notEqual(freshProjectId, 2, 'Xóa ID cao nhất rồi tạo mới không được tái sử dụng ID cũ');
    assert.equal(project.id, 'Dự án KCN 1');
}

testContracts();
testProjectionBehavior();
console.log('Project overview workflow contracts and projection behavior passed.');
