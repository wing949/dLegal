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
    'functions/src/organizations.js',
    'functions/src/project-files.js',
    'functions/src/work-item-documents.js',
    'functions/src/projects.js',
    'functions/src/deleted-projects.js',
    'api/_project-file-maintenance.js',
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

function getCssRuleBody(css, selector) {
    const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = css.match(new RegExp(`${escapedSelector}\\s*\\{([^}]*)\\}`));
    assert.ok(match, `Không tìm thấy CSS rule ${selector}`);
    return match[1];
}

function getHtmlClassTokens(html) {
    return Array.from(html.matchAll(/\bclass="([^"]*)"/g))
        .flatMap(match => match[1].split(/\s+/).filter(Boolean));
}

function normalizeHtmlText(html) {
    return String(html || '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/\s+/g, ' ')
        .trim();
}

function testContracts() {
    const sources = Object.fromEntries(featureFiles.map(file => [file, readUtf8(file)]));
    const app = sources['app.html'];
    const tracker = sources['assets/js/tracker.js'];
    const workflowCss = sources['assets/css/90-project-workflow.css'];
    const directory = sources['assets/js/internal-data.js'];
    const sync = sources['assets/js/firebase-sync.js'];
    const schedule = sources['assets/js/schedule-manager.js'];
    const authRpc = sources['api/auth-rpc.js'];
    const organizationBackend = sources['functions/src/organizations.js'];
    const projectFilesBackend = sources['functions/src/project-files.js'];
    const workItemDocumentsBackend = sources['functions/src/work-item-documents.js'];
    const projectsBackend = sources['functions/src/projects.js'];
    const deletedProjectsBackend = sources['functions/src/deleted-projects.js'];
    const maintenanceBackend = sources['api/_project-file-maintenance.js'];
    const chatbot = sources['assets/js/chatbot.js'];
    const firestoreRules = sources['firestore.rules'];
    const storageRules = sources['storage.rules'];

    for (const asset of [
        'assets/css/10-tracker.css?v=20260722-02',
        'assets/css/90-project-workflow.css?v=20260722-05',
        'assets/css/90-internal-directory.css?v=20260721-01',
        'assets/js/firebase-sync.js?v=20260722-03',
        'assets/js/schedule-manager.js?v=20260721-01',
        'assets/js/core.js?v=20260721-01',
        'assets/js/tracker.js?v=20260722-04',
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
    includes(sync, 'async function startWorkItem(', 'Cloud Store phải có transition bắt đầu revision');
    includes(tracker, 'function getProjectWorkItemRevisionCycle(', 'UI phải dùng một helper duy nhất để diễn giải vòng đời revision');
    includes(tracker, 'Hoàn thành nhanh ${', 'Tab Phiên bản phải có thao tác hoàn thành nhanh theo đúng revision');
    includes(tracker, 'Xác nhận hoàn thành ${', 'Hoàn thành nhanh phải xác nhận inline trước khi ghi');
    includes(tracker, 'pwi-revision-form-details', 'Form check-in đầy đủ phải được thu gọn trong disclosure');
    includes(tracker, 'Bỏ phân công', 'Picker người phụ trách phải cho phép bỏ phân công');
    includes(tracker, 'PROJECT_ASSIGNABLE_MEMBERS_TTL_MS', 'Danh sách người phụ trách không được cache vô thời hạn');
    includes(tracker, 'refreshProjectAssignmentAccessAfterError', 'Lỗi phân công phải làm mới quyền và danh sách thành viên');
    includes(tracker, '{ renderDrawer: false }', 'Xung đột check-in phải làm mới metadata mà vẫn giữ form đang nhập');
    includes(sync, "quick_no_change", 'Check-in nhanh phải có mode nghiệp vụ riêng');
    includes(sync, '{ maximum: 1 }', 'Revision trực tiếp chỉ nhận một tệp để không vượt ngân sách Firestore Rules');
    includes(tracker, "mode: 'quick_no_change'", 'UI hoàn thành nhanh phải gửi đúng mode nghiệp vụ');
    includes(
        `${tracker}\n${sync}`,
        'Hoàn thành nhanh, không có nội dung hoặc tệp thay đổi.',
        'Check-in nhanh phải dùng ghi chú chuẩn thống nhất'
    );
    includes(tracker, 'setProjectWorkItemAssignmentBusy(true)', 'Giao việc phải khóa drawer để tránh tranh chấp với check-in');
    includes(tracker, "closeProjectWorkItemDrawer({ force: true, restoreFocus: false })", 'Mất quyền phải đóng drawer mà không hỏi lại');
    includes(tracker, 'trackerProjectActiveStepLabel', 'Header chi tiết phải cập nhật theo trạng thái đầu việc realtime');
    includes(tracker, "ProjectScheduleManager?.mount(project, detailView.querySelector('#projectSchedulePanel'))", 'Lịch dự án phải làm mới theo đầu việc realtime');
    includes(tracker, 'formatProjectWorkflowDate(dateOnly)', 'Ngày văn bản dạng date-only không được hiển thị giờ giả');
    includes(tracker, 'Phản hồi:', 'Thẻ văn bản phải hiển thị liên kết văn bản phản hồi');
    includes(tracker, 'Liên quan:', 'Thẻ văn bản phải hiển thị revision liên quan');
    includes(tracker, 'data-work-item-id=', 'Nút tải file không được nhận raw Storage path');
    includes(tracker, '<table class="pwi-work-table">', 'Danh sách đầu việc phải dùng bảng semantic riêng theo cột');
    includes(tracker, '<thead>', 'Bảng đầu việc phải có hàng tiêu đề semantic');
    includes(tracker, 'Căn cứ &amp; biểu mẫu', 'Tổng quan đầu việc phải gom căn cứ và biểu mẫu vào một mục');
    includes(tracker, 'pwi-disclosure', 'Các nội dung phụ của đầu việc phải dùng disclosure thu gọn');
    includes(workflowCss, '.pwi-work-table-wrap', 'CSS thiếu vùng cuộn an toàn cho bảng đầu việc');
    includes(workflowCss, '.pwi-work-table', 'CSS thiếu layout bảng đầu việc');
    includes(workflowCss, '.pwi-disclosure', 'CSS thiếu disclosure dùng chung trong drawer đầu việc');
    includes(workflowCss, '@container compliance-roadmap (max-width: 1180px)', 'Layout phải xếp dọc sớm để bảng có đủ chiều rộng');
    const equalWidthControlSelector = [
        '.pwi-work-assignee-cell > .pwi-assignee',
        '.pwi-work-assignee-cell > .pwi-assignee-select-wrap',
        '.pwi-work-status-cell > .pwi-status-badge',
        '.pwi-work-revision-cell > .pwi-revision-stack',
        '.pwi-work-revision-cell .pwi-revision-badge'
    ].join(',\n');
    const equalWidthControlRule = getCssRuleBody(workflowCss, equalWidthControlSelector);
    assert.match(equalWidthControlRule, /width:\s*100%\s*;/, 'Thẻ trong cùng cột phải dùng toàn bộ độ rộng khả dụng');
    assert.match(equalWidthControlRule, /box-sizing:\s*border-box\s*;/, 'Độ rộng thẻ phải bao gồm padding và border');
    const workListShellRule = getCssRuleBody(workflowCss, '.pending-docs-panel.compliance-detail-docs');
    assert.match(workListShellRule, /flex:\s*0\s+1\s+auto\s*;/, 'Khung danh sách không được kéo giãn tạo khoảng trắng đáy');
    assert.match(workListShellRule, /border-radius:\s*8px\s*;/, 'Khung danh sách phải sở hữu bo góc duy nhất');
    assert.match(workListShellRule, /overflow:\s*hidden\s*;/, 'Khung danh sách phải cắt nội dung theo bo góc');
    const workTableShellRule = getCssRuleBody(workflowCss, '.pwi-work-table-wrap.compliance-detail-checklist');
    assert.match(workTableShellRule, /flex:\s*0\s+1\s+auto\s*;/, 'Bảng con không được kéo giãn tạo khoảng trắng đáy');
    assert.match(workTableShellRule, /border:\s*0\s*;/, 'Bảng con không được tạo viền kép');
    assert.match(workTableShellRule, /border-radius:\s*0\s*;/, 'Bảng con không được tạo bo góc kép');
    includes(tracker, 'getProjectWorkItemDocumentClassification(', 'Submit phải chuẩn hóa hai trục Mục đích và Luân chuyển độc lập');
    includes(app, 'Dự án đã xóa', 'Thiếu giao diện tra cứu dự án đã xóa');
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
        'discardWorkItemDraftFiles', 'startWorkItem', 'checkInWorkItem', 'reopenWorkItem',
        'saveWorkItemDocument', 'loadWorkItemHistory', 'listAssignableMembers',
        'subscribeOrganizations', 'saveOrganization', 'archiveOrganization'
    ]) includes(sync, method, `Cloud Store thiếu ${method}`);
    includes(sync, 'storageProjectPathSegment(input.projectId)', 'Upload phải dùng project ID Unicode/khoảng trắng an toàn');
    includes(sync, 'projectMarkerIdForProject(projectId)', 'Upload và đầu việc phải bind marker ASCII của dự án');
    includes(sync, "DLegalAuthClient.call('saveOrganization', input)", 'Cloud Store phải ghi danh bạ qua RPC tin cậy');
    includes(sync, "DLegalAuthClient.call('archiveOrganization', input)", 'Cloud Store phải archive danh bạ qua RPC tin cậy');
    includes(sync, "DLegalAuthClient.call('listAssignableMembers', {", 'Cloud Store phải lấy từng trang người được giao việc');
    includes(sync, "DLegalAuthClient.call('saveProjects', {", 'Dữ liệu dự án phải ghi qua RPC tin cậy');
    includes(sync, "DLegalAuthClient.call('saveWorkItemDocument', { ...input, document })", 'Văn bản đầu việc phải ghi qua RPC tin cậy');
    includes(sync, "DLegalAuthClient.call('finalizeWorkItemUpload', {", 'Mọi upload đầu việc phải được backend chốt metadata');
    includes(sync, "DLegalAuthClient.call('getWorkItemDownloadUrl', input)", 'Tệp đầu việc phải dùng signed URL backend');
    includes(sync, 'seenCursors.has(nextCursor)', 'Cloud Store phải chặn vòng lặp cursor phân trang');
    includes(organizationBackend, 'function normalizeOrganizationContacts', 'Backend phải kiểm tra sâu từng liên hệ');
    includes(organizationBackend, 'Mã người liên hệ không được trùng nhau', 'Backend phải chặn mã liên hệ trùng');
    includes(organizationBackend, 'Tổ chức phải có đúng một người liên hệ chính', 'Backend phải khóa liên hệ chính');
    includes(organizationBackend, 'transaction.create(', 'Backend phải tạo snapshot bất biến');
    includes(projectFilesBackend, 'DOWNLOAD_TTL_MS = 2 * 60 * 1000', 'Signed URL phải sống tối đa 2 phút');
    includes(projectFilesBackend, 'queryParams: { generation }', 'Signed URL phải khóa đúng generation');
    includes(projectFilesBackend, 'firebaseStorageDownloadTokens: null', 'Backend phải thu hồi token tải xuống tồn tại lâu');
    includes(projectFilesBackend, 'ifMetagenerationMatch', 'Chốt metadata phải khóa metageneration');
    includes(projectFilesBackend, 'assertProjectActive({', 'Chốt upload phải kiểm tra marker dự án còn hoạt động');
    includes(projectFilesBackend, 'record.projectId !== workItem.projectId', 'Tải file phải bind hồ sơ vào đầu việc đang hoạt động');
    includes(tracker, 'purgeDeletedProjectsViewState();', 'Thu hồi quyền phải xóa lịch sử dự án khỏi state và DOM');
    includes(workItemDocumentsBackend, 'Tổ chức liên kết không tồn tại hoặc đã lưu trữ', 'Backend phải kiểm tra organization liên kết');
    includes(workItemDocumentsBackend, 'Văn bản được phản hồi không thuộc cùng đầu việc', 'Backend phải kiểm tra văn bản cùng đầu việc');
    includes(workItemDocumentsBackend, 'Revision liên kết không thuộc cùng đầu việc', 'Backend phải kiểm tra revision cùng đầu việc');
    includes(projectsBackend, 'Không được xóa dự án qua thao tác lưu chung', 'RPC save phải chặn xóa vòng qua tombstone');
    includes(deletedProjectsBackend, 'transaction.create(tombstoneRef', 'Xóa dự án phải tạo tombstone nguyên tử');
    includes(maintenanceBackend, 'ORPHAN_MIN_AGE_MS = 72 * 60 * 60 * 1000', 'Sweeper chỉ xét draft quá 72 giờ');
    includes(schedule, 'global.dLegalProjectWorkflowProjection?.getStepActual', 'Lịch phải đọc ngày check-in đầu việc');
    includes(chatbot, "status === 'in_progress' || status === 'revision_required'", 'BOT phải nhận biết đầu việc đã bắt đầu hoặc cần sửa');
    includes(authRpc, 'member.emailVerified === true', 'Picker không được trả thành viên chưa xác minh');
    includes(authRpc, 'nextCursor: snapshot.docs.length > pageSize', 'Picker phải trả cursor để phân trang toàn bộ workspace');
    includes(authRpc, '"saveOrganization"', 'Auth RPC thiếu action lưu danh bạ');
    includes(authRpc, '"archiveOrganization"', 'Auth RPC thiếu action archive danh bạ');
    includes(authRpc, '"saveProjects"', 'Auth RPC thiếu action lưu aggregate dự án');
    includes(authRpc, '"deleteProjectWithHistory"', 'Auth RPC thiếu action xóa có lịch sử');
    includes(authRpc, '"getWorkItemDownloadUrl"', 'Auth RPC thiếu action signed URL');
    includes(authRpc, '"finalizeWorkItemUpload"', 'Auth RPC thiếu action chốt upload an toàn');
    includes(authRpc, '"saveWorkItemDocument"', 'Auth RPC thiếu action lưu văn bản tin cậy');
    includes(firestoreRules, 'match /dlegal_project_work_items/{workItemId}', 'Thiếu Rules đầu việc');
    includes(firestoreRules, 'match /dlegal_organizations/{organizationId}', 'Thiếu Rules danh bạ');
    includes(firestoreRules, 'function validCheckinUpdate', 'Rules phải xác thực transition check-in revision');
    includes(firestoreRules, "'quick_no_change'", 'Rules phải xác thực mode hoàn thành nhanh');
    includes(firestoreRules, 'function validStartUpdate', 'Rules phải xác thực transition bắt đầu revision');
    includes(firestoreRules, "resource.data.status == 'completed'", 'Rules phải khóa nguồn trạng thái mở lại');
    includes(firestoreRules, 'function validAssigneeIdentity(uid, name)', 'Rules phải xác thực danh tính người được giao');
    assert.equal(
        (firestoreRules.match(/validAssigneeIdentity\(data\.assigneeUid, data\.assigneeName\)/g) || []).length >= 2,
        true,
        'Tạo mới và cập nhật phải khóa assigneeName theo hồ sơ thành viên'
    );
    includes(
        firestoreRules,
        'event.assigneeUid == data.assigneeUid &&',
        'Parent transition phải khóa danh tính người phụ trách trong audit event'
    );
    assert.equal(firestoreRules.includes('function validDocumentUpdate'), false, 'Client không được chuyển trạng thái bằng document');
    const workItemDocumentRules = firestoreRules.slice(
        firestoreRules.indexOf('match /documents/{documentId}'),
        firestoreRules.indexOf('match /events/{eventId}')
    );
    includes(workItemDocumentRules, 'allow create, update, delete: if false;', 'Văn bản đầu việc chỉ được ghi qua backend RPC');
    const organizationRules = firestoreRules.slice(
        firestoreRules.indexOf('match /dlegal_organizations/{organizationId}'),
        firestoreRules.indexOf('match /dlegal_schedule_baselines/{baselineId}')
    );
    includes(organizationRules, 'allow create, update, delete: if false;', 'Client phải bị chặn mọi mutation danh bạ');
    const appStateRules = firestoreRules.slice(
        firestoreRules.indexOf('match /dlegal/app_state'),
        firestoreRules.indexOf('match /dlegal_project_work_items/{workItemId}')
    );
    includes(appStateRules, 'allow create, update, delete: if false;', 'Client không được ghi aggregate dự án trực tiếp');
    assert.equal(firestoreRules.includes('function validOrganizationContacts'), false, 'Validation danh bạ phải chuyển khỏi Rules sang backend');
    includes(storageRules, '/work-items/{workItemId}/{recordType}/{recordId}/{fileId}', 'Thiếu Rules file đầu việc');
    includes(storageRules, 'workItemRecordDoesNotExist(workItemId, recordType, recordId)', 'Không được upload sau khi hồ sơ đã chốt');
    const workItemStorageRules = storageRules.slice(
        storageRules.indexOf('match /private/projects/{projectId}/work-items/'),
        storageRules.indexOf('match /{allPaths=**}')
    );
    includes(workItemStorageRules, 'allow read: if false;', 'Client không được tạo bearer download URL cho artifact');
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
    const elements = new Map();
    const windowEvents = new Map();
    const window = {
        addEventListener(type, handler) {
            const handlers = windowEvents.get(type) || [];
            handlers.push(handler);
            windowEvents.set(type, handlers);
        },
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
            getElementById(id) { return elements.get(id) || null; },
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
    return { context, project, elements, windowEvents };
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

function testWorkItemPresentationBehavior() {
    const { context } = createTrackerContext();
    const rendered = vm.runInContext(`(() => {
        projectWorkflowState.membersLoaded = true;
        projectWorkflowState.members = [{
            uid: 'editor-1',
            displayName: 'Nguyễn An',
            role: 'editor'
        }];

        const step = STEPS_DATA.find(candidate => candidate.id === 2);
        const items = STEP_DOCUMENTS[2].slice(0, 3);
        const item = items[0];
        const record = {
            id: getProjectWorkItemId(projects[0].id, 2, item.key),
            projectId: String(projects[0].id),
            stepId: 2,
            itemKey: item.key,
            status: PROJECT_WORK_ITEM_STATUS.NOT_STARTED,
            latestRevision: 0,
            assigneeUid: 'editor-1',
            assigneeName: 'Nguyễn An',
            updatedAt: '2026-07-22T03:15:00.000Z',
            stateRevision: 1
        };
        getProjectWorkItemMap(projects[0].id).set(record.id, record);

        const target = {
            project: projects[0],
            stepId: 2,
            itemIndex: 0,
            item,
            record
        };
        const history = {
            workItem: record,
            revisions: [],
            documents: [],
            events: [{
                type: 'assigned',
                actorUid: 'editor-1',
                actorName: 'Nguyễn An',
                createdAt: '2026-07-22T03:15:00.000Z'
            }]
        };

        const revisionRecords = {
            planned: {
                ...record,
                status: PROJECT_WORK_ITEM_STATUS.NOT_STARTED,
                latestRevision: 0,
                latestRevisionId: '',
                stateRevision: 41
            },
            required: {
                ...record,
                status: PROJECT_WORK_ITEM_STATUS.REVISION_REQUIRED,
                latestRevision: 1,
                latestRevisionId: 'rev-1',
                reopenReason: 'Cơ quan chuyên môn yêu cầu chỉnh sửa.',
                stateRevision: 42
            },
            active: {
                ...record,
                status: PROJECT_WORK_ITEM_STATUS.IN_PROGRESS,
                latestRevision: 1,
                latestRevisionId: 'rev-1',
                reopenReason: 'Cơ quan chuyên môn yêu cầu chỉnh sửa.',
                stateRevision: 43
            },
            quickActive: {
                ...record,
                status: PROJECT_WORK_ITEM_STATUS.IN_PROGRESS,
                latestRevision: 0,
                latestRevisionId: '',
                reopenReason: '',
                stateRevision: 45
            },
            completed: {
                ...record,
                status: PROJECT_WORK_ITEM_STATUS.COMPLETED,
                latestRevision: 2,
                latestRevisionId: 'rev-2',
                stateRevision: 44
            }
        };
        const revisionCycles = Object.fromEntries(Object.entries(revisionRecords).map(([key, value]) => [
            key,
            getProjectWorkItemRevisionCycle(value)
        ]));
        const revisionTables = Object.fromEntries(Object.entries(revisionRecords).map(([key, value]) => {
            getProjectWorkItemMap(projects[0].id).set(record.id, value);
            return [key, renderComplianceStepChecklist(projects[0], step, { items: [item] })];
        }));
        const revisionPanels = Object.fromEntries(Object.entries(revisionRecords).map(([key, value]) => [
            key,
            renderProjectWorkItemRevisions(
                { ...target, record: value },
                value,
                { ...history, workItem: value }
            )
        ]));
        getProjectWorkItemMap(projects[0].id).set(record.id, record);

        return {
            itemCount: items.length,
            table: renderComplianceStepChecklist(projects[0], step, { items }),
            overview: renderProjectWorkItemOverview(target, record, history),
            revisions: renderProjectWorkItemRevisions(target, record, history),
            inputDocuments: renderProjectWorkItemDocuments(target, record, history, 'input'),
            resultDocuments: renderProjectWorkItemDocuments(target, record, history, 'result'),
            correspondenceDocuments: renderProjectWorkItemDocuments(target, record, history, 'correspondence'),
            revisionCyclesJson: JSON.stringify(revisionCycles),
            revisionTables,
            revisionPanels,
            assignedOptions: renderProjectWorkItemAssigneeOptions(record),
            classificationJson: JSON.stringify([
                getProjectWorkItemDocumentClassification('input', 'other', 'incoming'),
                getProjectWorkItemDocumentClassification('result', 'input', 'incoming'),
                getProjectWorkItemDocumentClassification('correspondence', 'final_result', 'incoming'),
                getProjectWorkItemDocumentClassification('correspondence', 'other', 'none')
            ])
        };
    })()`, context);

    const tableTags = rendered.table.match(/<table\b[^>]*class="[^"]*\bpwi-work-table\b[^"]*"[^>]*>/gi) || [];
    assert.equal(tableTags.length, 1, 'Mỗi danh sách đầu việc phải render đúng một bảng semantic');
    includes(rendered.table, 'role="region"', 'Vùng cuộn bảng phải có role truy cập phù hợp');
    includes(rendered.table, '<caption class="pwi-visually-hidden">', 'Bảng đầu việc phải có caption cho trình đọc màn hình');
    assert.equal(rendered.table.includes('datetime=""'), false, 'Đầu việc chưa cập nhật không được render datetime rỗng');

    const thead = rendered.table.match(/<thead\b[^>]*>([\s\S]*?)<\/thead>/i);
    assert.notEqual(thead, null, 'Bảng đầu việc phải có thead');
    const headers = Array.from(thead[1].matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/gi), match => normalizeHtmlText(match[1]));
    assert.deepEqual(headers, ['STT', 'Đầu việc', 'Người phụ trách', 'Trạng thái', 'Revision', 'Cập nhật', 'Chi tiết']);

    const tableClasses = getHtmlClassTokens(rendered.table);
    assert.equal(
        tableClasses.filter(className => className === 'pwi-work-row').length,
        rendered.itemCount,
        'Mỗi đầu việc phải tương ứng đúng một hàng dữ liệu'
    );
    assert.equal(
        (rendered.table.match(/<th scope="row" class="pwi-work-title-cell">/g) || []).length,
        rendered.itemCount,
        'Mỗi hàng phải dùng tên đầu việc làm row header semantic'
    );
    includes(tableClasses, 'pwi-work-title-button', 'Tên đầu việc phải mở được drawer mà không cần cuộn đến cột cuối');
    includes(tableClasses, 'pwi-assignee-select', 'Owner/Admin vẫn phải giao người phụ trách ngay trong cột riêng');
    for (const removedClass of ['pwi-row', 'checklist-template-actions', 'pwi-legacy-comment']) {
        assert.equal(tableClasses.includes(removedClass), false, `Bảng đầu việc không được render class cũ ${removedClass}`);
    }

    const revisionCycles = JSON.parse(rendered.revisionCyclesJson);
    const expectedRevisionLabels = {
        planned: 'R1 dự kiến',
        required: 'R2 cần chỉnh sửa',
        active: 'R2 đang thực hiện',
        completed: 'R2 đã hoàn thành'
    };
    const stateRevisionCounters = { planned: 41, required: 42, active: 43, completed: 44 };
    for (const [state, expectedLabel] of Object.entries(expectedRevisionLabels)) {
        assert.equal(revisionCycles[state].label, expectedLabel, `Helper revision sai nhãn cho trạng thái ${state}`);
        includes(
            normalizeHtmlText(rendered.revisionTables[state]),
            expectedLabel,
            `Bảng đầu việc phải hiển thị ${expectedLabel}`
        );
        assert.equal(
            normalizeHtmlText(rendered.revisionTables[state]).includes(`R${stateRevisionCounters[state]}`),
            false,
            'stateRevision không được hiển thị như số revision nghiệp vụ'
        );
    }
    assert.match(rendered.assignedOptions, /<option\s+value=""[^>]*>\s*Bỏ phân công\s*<\/option>/, 'Đầu việc đã giao phải có lựa chọn bỏ phân công');

    const plannedRevisionPanel = rendered.revisionPanels.planned;
    includes(normalizeHtmlText(plannedRevisionPanel), 'Hoàn thành nhanh R1', 'Revision dự kiến phải có nút hoàn thành nhanh');
    includes(normalizeHtmlText(plannedRevisionPanel), 'Xác nhận hoàn thành R1', 'Xác nhận hoàn thành nhanh phải nằm inline trong panel');
    const fullCheckinDisclosure = plannedRevisionPanel.match(/<details\b[^>]*class="[^"]*\bpwi-revision-form-details\b[^"]*"[^>]*>[\s\S]*?submitProjectWorkItemCheckIn[\s\S]*?<\/details>/i);
    assert.notEqual(fullCheckinDisclosure, null, 'Form cập nhật đầy đủ phải nằm trong disclosure riêng');
    includes(normalizeHtmlText(rendered.revisionPanels.quickActive), 'Hoàn thành nhanh R1', 'R1 đang thực hiện và không có yêu cầu sửa vẫn được hoàn thành nhanh');
    assert.equal(
        normalizeHtmlText(rendered.revisionPanels.required).includes('Hoàn thành nhanh R2'),
        false,
        'Revision cần chỉnh sửa phải dùng form đầy đủ, không được hoàn thành nhanh'
    );
    assert.equal(
        normalizeHtmlText(rendered.revisionPanels.active).includes('Hoàn thành nhanh R2'),
        false,
        'R2 bắt nguồn từ yêu cầu chỉnh sửa vẫn phải dùng form đầy đủ sau khi bắt đầu'
    );
    assert.equal(
        normalizeHtmlText(rendered.revisionPanels.completed).includes('Hoàn thành nhanh R2'),
        false,
        'Revision đã hoàn thành không được tiếp tục hiện thao tác hoàn thành nhanh'
    );

    const overviewText = normalizeHtmlText(rendered.overview);
    includes(overviewText, 'Căn cứ & biểu mẫu', 'Tổng quan phải có mục Căn cứ & biểu mẫu');
    includes(rendered.overview, 'openChecklistTemplateFile(2, 0, 0)', 'Tổng quan phải giữ thao tác mở biểu mẫu');
    includes(rendered.overview, 'download', 'Tổng quan phải giữ thao tác tải biểu mẫu');

    const overviewClasses = getHtmlClassTokens(rendered.overview);
    assert.equal(overviewClasses.includes('pwi-summary-grid'), false, 'Tổng quan không được lặp lại summary grid');
    assert.equal(rendered.overview.includes('submitProjectWorkItemCheckIn'), false, 'Form check-in không được lặp trong tab Tổng quan');

    const disclosures = Array.from(rendered.overview.matchAll(/<details\b[^>]*class="[^"]*\bpwi-disclosure\b[^"]*"[^>]*>[\s\S]*?<\/details>/gi), match => match[0]);
    assert.equal(disclosures.length > 0, true, 'Tổng quan phải dùng disclosure để giảm section trùng lặp');
    assert.equal(
        disclosures.some(disclosure => /Audit log|Lịch sử thao tác/i.test(normalizeHtmlText(disclosure))),
        true,
        'Audit log phải nằm trong disclosure thu gọn'
    );
    includes(rendered.revisions, 'submitProjectWorkItemCheckIn', 'Form check-in phải tiếp tục nằm trong tab Phiên bản');

    for (const [mode, html] of [
        ['Đầu vào', rendered.inputDocuments],
        ['Kết quả', rendered.resultDocuments],
        ['Văn bản đến/đi', rendered.correspondenceDocuments]
    ]) {
        includes(getHtmlClassTokens(html), 'pwi-disclosure--form', `${mode} phải thu gọn form cập nhật trong disclosure`);
    }
    includes(rendered.inputDocuments, '<input type="hidden" name="purpose" value="input">', 'Đầu vào phải mặc định đúng mục đích');
    includes(rendered.resultDocuments, '<input type="hidden" name="purpose" value="final_result">', 'Kết quả phải mặc định đúng mục đích');
    includes(rendered.inputDocuments, '<select name="direction" required', 'Đầu vào vẫn phải có thể đồng thời là văn bản đến/đi');
    includes(rendered.resultDocuments, '<select name="direction" required', 'Kết quả vẫn phải có thể đồng thời là văn bản đến/đi');
    includes(rendered.correspondenceDocuments, '<select name="purpose" required', 'Văn bản đến/đi vẫn phải phân loại được là đầu vào hoặc kết quả');
    includes(rendered.correspondenceDocuments, '<select name="direction" required', 'Tab Văn bản đến/đi phải cho chọn chiều văn bản');
    assert.deepEqual(JSON.parse(rendered.classificationJson), [
        { purpose: 'input', direction: 'incoming' },
        { purpose: 'final_result', direction: 'incoming' },
        { purpose: 'final_result', direction: 'incoming' },
        null
    ], 'Phân loại phải giữ được hồ sơ vừa là Đầu vào/Kết quả vừa là Văn bản đến/đi');
}

async function testWorkItemUnassignmentBehavior() {
    const { context } = createTrackerContext();
    const resultJson = await vm.runInContext(`(async () => {
        const item = STEP_DOCUMENTS[2][0];
        const id = getProjectWorkItemId(projects[0].id, 2, item.key);
        const record = {
            id,
            schemaVersion: 1,
            projectId: String(projects[0].id),
            stepId: 2,
            itemKey: item.key,
            title: item.text,
            status: PROJECT_WORK_ITEM_STATUS.IN_PROGRESS,
            latestRevision: 1,
            latestRevisionId: 'rev-1',
            stateRevision: 7,
            assigneeUid: 'editor-1',
            assigneeName: 'Nguyễn An',
            legacyAssigneeLabel: '',
            isLegacyFallback: false
        };
        getProjectWorkItemMap(projects[0].id).set(id, record);
        projectWorkflowState.membersLoaded = true;
        projectWorkflowState.members = [{ uid: 'editor-1', displayName: 'Nguyễn An', role: 'editor' }];

        window.__assignmentPayload = null;
        window.dLegalCloudStore.assignWorkItem = async payload => {
            window.__assignmentPayload = payload;
            return { ok: true, stateRevision: 8 };
        };
        window.confirm = () => true;
        showProjectWorkflowToast = () => {};
        refreshProjectWorkflowView = () => {};

        const select = { value: '', disabled: false, isConnected: true };
        await assignProjectWorkItem(projects[0].id, 2, 0, select);
        const cached = getProjectWorkItemMap(projects[0].id).get(id);
        return JSON.stringify({
            payload: window.__assignmentPayload,
            cached: {
                assigneeUid: cached.assigneeUid,
                assigneeName: cached.assigneeName,
                status: cached.status,
                latestRevision: cached.latestRevision,
                stateRevision: cached.stateRevision
            },
            selectDisabled: select.disabled
        });
    })()`, context);
    const result = JSON.parse(resultJson);
    assert.notEqual(result.payload, null, 'Chọn Bỏ phân công phải gọi Cloud Store');
    assert.equal(result.payload.assigneeUid, '');
    assert.equal(result.payload.assigneeName, '');
    assert.equal(result.payload.expectedStateRevision, 7, 'Bỏ phân công phải giữ optimistic concurrency');
    assert.deepEqual(result.cached, {
        assigneeUid: '',
        assigneeName: '',
        status: 'in_progress',
        latestRevision: 1,
        stateRevision: 8
    }, 'Bỏ phân công chỉ được đổi assignee, không làm mất trạng thái hoặc revision');
    assert.equal(result.selectDisabled, false, 'Picker phải được mở khóa sau khi bỏ phân công');
}

async function testWorkItemReassignmentBehavior() {
    const { context } = createTrackerContext();
    const resultJson = await vm.runInContext(`(async () => {
        const item = STEP_DOCUMENTS[2][0];
        const id = getProjectWorkItemId(projects[0].id, 2, item.key);
        const record = {
            id,
            schemaVersion: 1,
            projectId: String(projects[0].id),
            stepId: 2,
            itemKey: item.key,
            title: item.text,
            status: PROJECT_WORK_ITEM_STATUS.IN_PROGRESS,
            latestRevision: 1,
            latestRevisionId: 'rev-1',
            stateRevision: 7,
            assigneeUid: 'editor-1',
            assigneeName: 'Nguyễn An',
            legacyAssigneeLabel: '',
            isLegacyFallback: false
        };
        getProjectWorkItemMap(projects[0].id).set(id, record);
        projectWorkflowState.membersLoaded = true;
        projectWorkflowState.members = [
            { uid: 'editor-1', displayName: 'Nguyễn An', role: 'editor' },
            { uid: 'editor-2', displayName: 'Trần Bình', role: 'editor' }
        ];

        window.__assignmentPayload = null;
        window.__confirmation = '';
        window.dLegalCloudStore.assignWorkItem = async payload => {
            window.__assignmentPayload = payload;
            return { ok: true, stateRevision: 8 };
        };
        window.confirm = message => {
            window.__confirmation = message;
            return true;
        };
        showProjectWorkflowToast = () => {};
        refreshProjectWorkflowView = () => {};

        const select = { value: 'editor-2', disabled: false, isConnected: true };
        await assignProjectWorkItem(projects[0].id, 2, 0, select);
        const cached = getProjectWorkItemMap(projects[0].id).get(id);
        return JSON.stringify({
            payload: window.__assignmentPayload,
            confirmation: window.__confirmation,
            cached: {
                assigneeUid: cached.assigneeUid,
                assigneeName: cached.assigneeName,
                status: cached.status,
                latestRevision: cached.latestRevision,
                stateRevision: cached.stateRevision
            },
            selectDisabled: select.disabled
        });
    })()`, context);
    const result = JSON.parse(resultJson);
    assert.match(result.confirmation, /Chuyển đầu việc từ Nguyễn An sang Trần Bình/);
    assert.equal(result.payload.assigneeUid, 'editor-2');
    assert.equal(result.payload.assigneeName, 'Trần Bình');
    assert.equal(result.payload.expectedStateRevision, 7, 'Đổi người phụ trách phải dùng optimistic concurrency');
    assert.deepEqual(result.cached, {
        assigneeUid: 'editor-2',
        assigneeName: 'Trần Bình',
        status: 'in_progress',
        latestRevision: 1,
        stateRevision: 8
    }, 'Đổi người phụ trách không được làm mất trạng thái hoặc lịch sử revision');
    assert.equal(result.selectDisabled, false, 'Picker phải được mở khóa sau khi đổi người phụ trách');
}

function testDeletedProjectsPurgeBehavior() {
    const { context, elements, windowEvents } = createTrackerContext();
    const list = {
        replaced: false,
        replaceChildren() { this.replaced = true; }
    };
    const state = {
        textContent: 'Thông tin nhạy cảm',
        classList: { remove(name) { this.removed = name; } }
    };
    const count = { textContent: '2 dự án đã tải' };
    const loadMore = { hidden: false, disabled: false };
    elements.set('deletedProjectsList', list);
    elements.set('deletedProjectsState', state);
    elements.set('deletedProjectsCount', count);
    elements.set('deletedProjectsLoadMore', loadMore);

    vm.runInContext(`
        deletedProjectsViewState.projects = [{ projectId: 'secret-project' }];
        deletedProjectsViewState.nextCursor = 'secret-cursor';
        deletedProjectsViewState.loading = true;
        deletedProjectsViewState.error = 'secret-error';
        deletedProjectsViewState.returnFocus = {};
        purgeDeletedProjectsViewState();
    `, context);

    const purged = vm.runInContext(`({
        projects: deletedProjectsViewState.projects,
        nextCursor: deletedProjectsViewState.nextCursor,
        loading: deletedProjectsViewState.loading,
        error: deletedProjectsViewState.error,
        returnFocus: deletedProjectsViewState.returnFocus,
        requestToken: deletedProjectsViewState.requestToken
    })`, context);
    assert.equal(Array.from(purged.projects).length, 0);
    assert.equal(purged.nextCursor, null);
    assert.equal(purged.loading, false);
    assert.equal(purged.error, '');
    assert.equal(purged.returnFocus, null);
    assert.equal(purged.requestToken > 0, true, 'Purge phải vô hiệu callback tải trang đang chạy');
    assert.equal(list.replaced, true, 'Purge phải xóa metadata khỏi DOM');
    assert.equal(state.textContent, '');
    assert.equal(state.classList.removed, 'is-error');
    assert.equal(count.textContent, '0 dự án đã tải');
    assert.equal(loadMore.hidden, true);
    assert.equal(loadMore.disabled, true);

    const modal = {
        hidden: false,
        setAttribute(name, value) { this[name] = value; }
    };
    const button = { hidden: false };
    elements.set('deletedProjectsModal', modal);
    elements.set('trackerDeletedProjectsButton', button);
    list.replaced = false;
    vm.runInContext(`
        projectAccessState = { canRead: true, canEdit: true, canAdmin: false };
        projects.splice(0, projects.length);
        deletedProjectsViewState.projects = [{ projectId: 'admin-only-project' }];
        deletedProjectsViewState.nextCursor = 'admin-only-cursor';
        projectWorkflowState.members = [{ uid: 'editor-1', displayName: 'Nguyễn An' }];
        projectWorkflowState.membersLoaded = true;
        projectWorkflowState.membersLoading = true;
    `, context);
    const accessHandlers = windowEvents.get('dlegal:project-access') || [];
    assert.equal(accessHandlers.length > 0, true, 'Phải đăng ký handler thay đổi quyền dự án');
    accessHandlers.forEach(handler => handler({ detail: { canRead: true, canAdmin: false } }));
    const revoked = vm.runInContext(`({
        projects: deletedProjectsViewState.projects,
        cursor: deletedProjectsViewState.nextCursor,
        members: projectWorkflowState.members,
        membersLoaded: projectWorkflowState.membersLoaded,
        membersLoading: projectWorkflowState.membersLoading,
        membersRequestToken: projectWorkflowState.membersRequestToken
    })`, context);
    assert.equal(modal.hidden, true, 'Mất quyền Admin phải đóng modal lịch sử');
    assert.equal(button.hidden, true);
    assert.equal(list.replaced, true, 'Mất quyền Admin phải xóa lịch sử khỏi DOM');
    assert.equal(Array.from(revoked.projects).length, 0);
    assert.equal(revoked.cursor, null);
    assert.equal(Array.from(revoked.members).length, 0, 'Mất quyền Admin phải xóa cache người được giao việc');
    assert.equal(revoked.membersLoaded, false);
    assert.equal(revoked.membersLoading, false);
    assert.equal(revoked.membersRequestToken > 0, true, 'Mất quyền Admin phải vô hiệu yêu cầu thành viên đang chạy');
}

async function run() {
    testContracts();
    testProjectionBehavior();
    testWorkItemPresentationBehavior();
    await testWorkItemUnassignmentBehavior();
    await testWorkItemReassignmentBehavior();
    testDeletedProjectsPurgeBehavior();
    console.log('Project overview workflow contracts and projection behavior passed.');
}

run().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
