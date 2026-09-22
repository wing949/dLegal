const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const {
    INTERNAL_TEMPLATE_FILES,
    INTERNAL_TEMPLATE_STAGE_ORDER,
    getInternalTemplateSourceLabel,
    groupInternalTemplatesByStage
} = require('../assets/js/internal-data.js');

const root = path.join(__dirname, '..');
const featureFiles = [
    'app.html',
    'api/auth-rpc.js',
    'assets/js/core.js',
    'assets/js/ui-state.js',
    'assets/js/app-intelligence.js',
    'assets/js/chatbot.js',
    'assets/js/firebase-sync.js',
    'assets/js/project-result-linking.js',
    'assets/js/schedule-engine.js',
    'assets/js/schedule-template.js',
    'assets/js/project-work-item-checkin-ui.js',
    'assets/js/project-work-item-revision-history.js',
    'assets/js/project-workflow-hydration.js',
    'assets/js/tracker-linked-deadline.js',
    'assets/js/tracker.js',
    'assets/js/project-create-fast-path.js',
    'assets/js/data/project-creation-modes.js',
    'assets/js/tracker-deleted-projects-tab.js',
    'assets/js/i18n-app-catalog.js',
    'assets/js/internal-data.js',
    'assets/js/i18n.js',
    'assets/js/schedule-manager.js',
    'assets/js/library.js',
    'assets/js/admin-governance.js',
    'assets/css/10-tracker.css',
    'assets/css/20-library.css',
    'assets/css/30-roadmap.css',
    'assets/css/60-mobile.css',
    'assets/css/90-project-workflow.css',
    'assets/css/90-internal-directory.css',
    'functions/src/organizations.js',
    'functions/src/project-files.js',
    'functions/src/work-item-checkins.js',
    'functions/src/work-item-assignments.js',
    'functions/src/work-item-links.js',
    'functions/src/work-item-catalog.js',
    'functions/src/work-item-documents.js',
    'functions/src/work-item-schedules.js',
    'functions/src/projects.js',
    'functions/src/deleted-projects.js',
    'api/_project-file-maintenance.js',
    'firestore.rules',
    'storage.rules',
    'AGENTS.md',
    '.agents/rules/ui-consistency-rules.md',
    'scripts/migrate-project-work-items.js',
    'flowchart.html'
];

function readUtf8(relativePath) {
    const bytes = fs.readFileSync(path.join(root, relativePath));
    assert.notEqual(bytes[0], 0xef, `${relativePath} không được có UTF-8 BOM`);
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    assert.equal(text.includes('\uFFFD'), false, `${relativePath} chứa ký tự thay thế do lỗi encoding`);
    return text.replace(/\r\n/g, '\n');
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
    const core = sources['assets/js/core.js'];
    const uiState = sources['assets/js/ui-state.js'];
    const tracker = sources['assets/js/tracker.js'];
    const i18n = sources['assets/js/i18n.js'];
    const schedule = sources['assets/js/schedule-manager.js'];
    const library = sources['assets/js/library.js'];
    const governance = sources['assets/js/admin-governance.js'];
    const deletedProjectsTab = sources['assets/js/tracker-deleted-projects-tab.js'];
    const trackerCss = sources['assets/css/10-tracker.css'];
    const agentRules = sources['AGENTS.md'];
    const uiRules = sources['.agents/rules/ui-consistency-rules.md'];
    assert.match(app, /\/assets\/css\/10-tracker\.css\?v=(?:202608(?:29-(?:0[5-9]|[12][0-9])|31-0[1-9])|20260903-01|20260904-0[2-5]|20260914-0[1-5]|20260916-0[6-9])/, 'CSS Tracker phải đổi phiên bản khi có sửa giao diện để Production không giữ bản cũ.');
    assert.match(app, /\/assets\/js\/tracker\.js\?v=202609(?:03-0[1-9]|04-0[1-9]|05-0[1-9]|14-0[1-9]|16-(?:0[1-9]|1[0-2])|17-0[1-9]|18-0[1-9]|22-0[1-9])/, 'JavaScript Tracker phải đổi phiên bản khi có sửa luồng realtime/quyền để Production không giữ bản cũ.');
    assert.match(app, /firebase-work-item-portfolio-subscription\.js\?v=20260917-0[1-9][\s\S]*firebase-sync\.js/, 'Module fan-out đầu việc phải được tải trước Firebase Sync.');
    assert.match(app, /tracker-work-item-cache\.js\?v=20260917-0[1-9][\s\S]*core\.js\?v=20260917-0[1-9]/, 'Module cache đầu việc Dashboard phải được tải trước Core.');
    assert.match(app, /tracker-work-item-cache\.js\?v=20260917-0[1-9][\s\S]*tracker\.js\?v=202609(?:17-0[1-9]|18-0[1-9]|22-0[1-9])/, 'Module cache đầu việc Dashboard phải được tải trước Tracker.');
    assert.match(app, /\/assets\/js\/firebase-sync\.js\?v=20260917-01/, 'Firebase Sync phải đổi phiên bản sau khi tối ưu fan-out đầu việc Dashboard.');
    assert.match(app, /project-result-linking\.js\?v=20260917-03[\s\S]*firebase-sync\.js\?v=20260917-01/, 'Module liên kết kết quả phải được tải trước Firebase Sync.');
    assert.match(app, /project-work-item-revision-history\.js\?v=20260917-02[\s\S]*tracker\.js\?v=202609(?:17-0[1-9]|18-0[1-9]|22-0[1-9])/, 'Module trình bày lịch sử Check-in phải được tải trước Tracker.');
    assert.match(app, /tracker-linked-deadline\.js\?v=202609(?:17-0[1-9]|18-0[1-9])[\s\S]*tracker\.js\?v=202609(?:17-0[1-9]|18-0[1-9]|22-0[1-9])/, 'Module deadline liên kết phải được tải trước Tracker.');
    assert.match(app, /\/assets\/js\/project-create-fast-path\.js\?v=\d{8}-\d{2}/, 'Fast-path tạo dự án phải có cache-buster riêng.');
    assert.match(app, /\/assets\/js\/i18n\.js\?v=20260916-01/, 'Bộ định dạng ngày dùng chung phải được làm mới cache.');
    assert.match(app, /\/assets\/js\/schedule-manager\.js\?v=20260916-01/, 'Schedule manager phải được làm mới cache sau khi đổi định dạng ngày.');
    assert.match(app, /\/assets\/js\/library\.js\?v=20260916-01/, 'Thư viện phải được làm mới cache sau khi chuẩn hóa ngày hiển thị.');
    assert.match(app, /\/assets\/css\/50-workflow-theme\.css\?v=20260903-01/, 'CSS workflow phải đổi phiên bản khi sửa focus ring để Production không giữ bản cũ.');
    includes(trackerCss, '/* Sidebar and Gantt share the same content-height row. */', 'Sidebar must share the Gantt content-height row');
    includes(tracker, 'buildTrackerGanttDependencyLinks(ganttBarModels, row.project.schedule?.tasks)', 'Gantt tổng quan phải vẽ đường nối từ dữ liệu phụ thuộc của dự án');
    includes(tracker, 'window.DLegalDashboardWorkItemHydration', 'Dashboard phải điều phối subscription đầu việc qua module hydration riêng.');
    includes(trackerCss, '.tracker-chart-gantt-links', 'Gantt tổng quan phải có lớp giao diện riêng cho đường nối phụ thuộc');
    const ganttLinksRule = getCssRuleBody(trackerCss, '.tracker-chart-gantt-links');
    const ganttLinkRule = getCssRuleBody(trackerCss, '.tracker-chart-gantt-link');
    const ganttBarRowRule = getCssRuleBody(trackerCss, '.tracker-chart-gantt-bar-row');
    const ganttBarRule = getCssRuleBody(trackerCss, '.tracker-chart-gantt-bar');
    assert.match(ganttLinksRule, /pointer-events:\s*none\s*;/, 'Đường nối Gantt không được chặn thao tác trên thanh tiến độ');
    assert.match(ganttLinksRule, /z-index:\s*3\s*;/, 'Đường nối Gantt phải nằm trên lưới thời gian');
    assert.match(ganttLinkRule, /vector-effect:\s*non-scaling-stroke\s*;/, 'Độ dày đường nối phải ổn định khi timeline co giãn');
    assert.doesNotMatch(ganttBarRowRule, /z-index\s*:/, 'Hàng Gantt không được tạo stacking context khiến đường nối phủ lên thanh');
    assert.match(ganttBarRule, /z-index:\s*4\s*;/, 'Thanh Gantt và nhãn phải nằm trên đường nối phụ thuộc');
    assert.match(tracker, /<svg class="tracker-chart-gantt-links"[^>]*aria-hidden="true"[^>]*focusable="false"/, 'Lớp đường nối trang trí phải được loại khỏi cây trợ năng và thứ tự focus');
    const libraryCss = sources['assets/css/20-library.css'];
    const mobileCss = sources['assets/css/60-mobile.css'];
    const workflowCss = sources['assets/css/90-project-workflow.css'];
    const hydration = sources['assets/js/project-workflow-hydration.js'];
    const revisionHistory = sources['assets/js/project-work-item-revision-history.js'];
    includes(hydration, 'DLegalProjectWorkflowHydration', 'Hydration split project phải dùng façade riêng để không render dữ liệu index cũ.');
    includes(revisionHistory, 'renderRevisionCompletionTiming', 'Lịch sử revision phải có renderer ngày hoàn thành thực tế dùng chung.');
    includes(workflowCss, '.pwi-revision-timing', 'Ngày hoàn thành thực tế của revision phải có style thuộc stylesheet workflow.');
    includes(tracker, 'renderProjectDetailsHydrationPending', 'Tracker phải hiển thị trạng thái đồng bộ trước khi dựng roadmap.');
    includes(tracker, 'shouldWaitForProjectDetails', 'Tracker phải chờ chi tiết dự án trước khi hiển thị trạng thái deadline.');
    includes(tracker, 'shouldWaitForWorkItems', 'Tracker phải chờ snapshot đầu việc realtime trước khi hiển thị trạng thái deadline.');
    includes(tracker, 'workItemsReady', 'Roadmap phải được dựng ngay khi snapshot đầu việc realtime đã sẵn sàng.');
    includes(workflowCss, '.project-detail-hydration-state', 'Trạng thái chờ đồng bộ chi tiết phải có giao diện riêng.');
    for (const retiredSource of [
        'isManagerView',
        'toggleViewMode',
        'renderRoadmapWorkMatrixLegacy',
        'updateProjectCreationScheduleMode',
        'retryProjectCreationScheduleTemplate'
    ]) {
        assert.equal(tracker.includes(retiredSource), false, `Không được giữ code chức năng cũ: ${retiredSource}`);
        assert.equal(core.includes(retiredSource), false, `Core không được giữ trạng thái chức năng cũ: ${retiredSource}`);
    }
    assert.equal(libraryCss.includes('.mindmap-root'), false, 'Không được giữ CSS của thẻ gốc Mindmap đã xóa.');
    assert.equal(mobileCss.includes('.mindmap-root'), false, 'Mobile không được giữ CSS của thẻ gốc Mindmap đã xóa.');
    assert.equal(workflowCss.includes('.pwi-current-revision-actions'), false, 'Không được giữ CSS của cụm nút revision đã xóa.');
    assert.equal(sources['assets/js/schedule-engine.js'].includes('createCalendarLegacy'), false, 'Schedule engine không được giữ implementation migration đã ngừng dùng.');
    const workflowCheckInDateInputRule = getCssRuleBody(workflowCss, '.pwi-field .pwi-checkin-date-input');
    const workflowCheckInNativeDateRule = getCssRuleBody(workflowCss, '.pwi-field .pwi-checkin-date-native-picker');
    const workflowStepsDialogRule = getCssRuleBody(workflowCss, '.project-workflow-steps-dialog');
    const workflowStepsTabPanelRule = getCssRuleBody(workflowCss, '.project-workflow-steps-tab-panel');
    assert.match(workflowCheckInDateInputRule, /padding-right:\s*42px\s*;/, 'Ô ngày Check-in phải chừa chỗ cho nút lịch, không để lịch gốc che định dạng dd/mm/yyyy');
    assert.match(workflowCheckInNativeDateRule, /opacity:\s*0\s*;/, 'Ô ngày ISO kỹ thuật phải được ẩn khỏi giao diện Check-in');
    assert.match(workflowCheckInNativeDateRule, /pointer-events:\s*none\s*;/, 'Ô ngày ISO kỹ thuật không được nhận thao tác trực tiếp trên giao diện Check-in');
    assert.match(workflowStepsDialogRule, /overflow:\s*hidden\s*;/, 'Modal tùy chỉnh thủ tục phải chặn phần chân không tràn khỏi khung');
    assert.match(workflowStepsTabPanelRule, /flex:\s*1\s+1\s+auto\s*;/, 'Nội dung tab phải co trong modal có chiều cao giới hạn');
    assert.match(workflowStepsTabPanelRule, /overflow-y:\s*auto\s*;/, 'Danh sách dài trong tab phải cuộn trong phần nội dung');
    assert.doesNotMatch(app, /assets\/css\/90-project-workflow\.css\?v=20260804-01/, 'CSS ẩn ô ngày ISO phải được làm mới cache sau khi bổ sung định dạng dd/mm/yyyy');
    assert.match(workflowCss, /\.pwi-reopen-reason-templates > div\s*\{[\s\S]*?grid-template-columns:\s*repeat\(4,\s*minmax\(0,\s*1fr\)\)/, 'Lý do mẫu mở lại phải nằm gọn trên một hàng 4 cột ở Desktop');
    assert.match(workflowCss, /\.pwi-reopen-reason-template\s*>\s*span[\s\S]*?-webkit-line-clamp:\s*2\s*;/, 'Nội dung lý do mẫu phải bị giới hạn tối đa 2 dòng');
    includes(tracker, 'function finalizeProjectWorkItemCheckInSuccess', 'Check-in thành công phải có helper đóng popup và làm mới tiến độ');
    assert.match(tracker, /function confirmProjectWorkItemQuickCheckIn[\s\S]*?finalizeProjectWorkItemCheckInSuccess\(target\)/, 'Check-in nhanh phải tự đóng popup sau khi lưu thành công');
    assert.match(tracker, /function submitProjectWorkItemCheckIn[\s\S]*?finalizeProjectWorkItemCheckInSuccess\(target\)/, 'Check-in đầy đủ phải tự đóng popup sau khi lưu thành công');
    const directory = sources['assets/js/internal-data.js'];
    const directoryCss = sources['assets/css/90-internal-directory.css'];
    const sync = sources['assets/js/firebase-sync.js'];
    const scheduleTemplate = sources['assets/js/schedule-template.js'];
    const authRpc = sources['api/auth-rpc.js'];
    const organizationBackend = sources['functions/src/organizations.js'];
    const projectFilesBackend = sources['functions/src/project-files.js'];
    const workItemCheckinsBackend = sources['functions/src/work-item-checkins.js'];
    const workItemAssignmentsBackend = sources['functions/src/work-item-assignments.js'];
    const workItemLinksBackend = sources['functions/src/work-item-links.js'];
    const workItemCatalogBackend = sources['functions/src/work-item-catalog.js'];
    const workItemDocumentsBackend = sources['functions/src/work-item-documents.js'];
    const projectsBackend = sources['functions/src/projects.js'];
    includes(i18n, "{ day: '2-digit', month: '2-digit', year: 'numeric' }", 'Định dạng ngày mặc định phải có đủ ngày/tháng/năm hai chữ số');
    includes(schedule, 'dd/MM/yyyy', 'Mẫu tiến độ phải nhận ngày theo định dạng hiển thị thống nhất');
    includes(schedule, 'toIsoDateKey(anchorInput)', 'Ngày nhập mẫu tiến độ phải được đổi về ISO kỹ thuật trước khi lưu');
    includes(library, "date.toLocaleDateString('vi-VN', {", 'Ngày tài liệu thư viện phải dùng bộ định dạng Việt Nam tường minh');
    includes(governance, 'formatAuditDateTime(event.createdAt)', 'Nhật ký quản trị phải dùng bộ định dạng ngày giờ chung');
    includes(workItemAssignmentsBackend, 'assignWorkItems', 'Backend phải cung cấp API phân công hàng loạt');
    includes(workItemAssignmentsBackend, 'MAX_BULK_ASSIGNMENTS = 80', 'Bulk phân công phải chừa ngân sách transaction Firestore');
    includes(workItemAssignmentsBackend, 'skippedLinkedItems', 'Phân công phải bỏ qua an toàn đầu việc được liên kết tự động');
    includes(workItemLinksBackend, 'syncLinkedWorkItems', 'Backend phải có bước đồng bộ đầu việc liên kết');
    includes(workItemLinksBackend, 'projectMarkerIdForProject', 'Đồng bộ đầu việc liên kết phải ghi đúng marker dự án');
    includes(workItemLinksBackend, 'assigneeUids', 'Đồng bộ đầu việc liên kết phải kế thừa người phụ trách');
    includes(workItemCatalogBackend, 'amendment', 'Catalog phải nhận diện đầu việc liên kết trong lần điều chỉnh');
    includes(tracker, "saveButton.textContent = 'Đang lưu…'", 'UI phải hiển thị rõ trạng thái đang lưu phân công');
    includes(tracker, "pickerElement?.setAttribute?.('aria-busy', 'true')", 'Dialog phân công phải công bố trạng thái đang lưu cho trợ năng');
    const deletedProjectsBackend = sources['functions/src/deleted-projects.js'];
    const maintenanceBackend = sources['api/_project-file-maintenance.js'];
    const appIntelligence = sources['assets/js/app-intelligence.js'];
    const chatbot = sources['assets/js/chatbot.js'];
    const firestoreRules = sources['firestore.rules'];
    const storageRules = sources['storage.rules'];

    for (const asset of [
        'assets/css/10-tracker.css',
        'assets/css/20-library.css',
        'assets/css/30-roadmap.css',
        'assets/css/60-mobile.css',
        'assets/css/90-project-workflow.css',
        'assets/css/90-internal-directory.css',
        'assets/js/firebase-sync.js',
        'assets/js/schedule-engine.js',
        'assets/js/schedule-template.js',
        'assets/js/schedule-manager.js',
        'assets/js/core.js',
        'assets/js/tracker-linked-deadline.js',
        'assets/js/tracker.js',
        'assets/js/project-create-fast-path.js',
        'assets/js/roadmap.js',
        'assets/js/internal-data.js',
        'assets/js/app-intelligence.js',
        'assets/js/chatbot.js'
    ]) {
        const escapedAsset = asset.replace(/\./g, '\\.');
        assert.match(app, new RegExp(`${escapedAsset}\\?v=\\d{8}-\\d{2}`), `app.html thiếu cache key hợp lệ cho ${asset}`);
    }
    includes(app, 'assets/js/schedule-template.js?v=20260810-01', 'Ứng dụng phải tải mẫu tiến độ sau bộ máy lịch');
    assert.match(app, /assets\/js\/data\/project-workflow-catalog[.]js\?v=20260922-02/, 'Ứng dụng phải tải catalog đầu việc của Tổng quan dự án');
    includes(app, 'assets/js/data/project-creation-modes.js?v=20260905-01', 'Ứng dụng phải tải chế độ tạo dự án đã thực hiện trước Tracker');
    assert.match(app, /assets\/js\/project-work-item-checkin-ui\.js\?v=\d{8}-\d{2}/, 'Ứng dụng phải tải module giao diện Check-in trước Tracker.');
    includes(tracker, 'function buildProjectCreationScheduleSetup(', 'Tạo dự án phải tạo snapshot lịch từ mẫu thay vì sinh hạn tuần tự');
    includes(tracker, 'window.DLegalProjectCreationModes?.createCompletedProjectSetup', 'Dự án đã thực hiện phải dùng setup riêng không sinh đầu việc mẫu');
    includes(tracker, 'if (!createPanel.hidden && !isCompletedScope)', 'Render form không được tải Mẫu tiến độ ngầm trong tab đã thực hiện');
    includes(tracker, 'buildProjectWorkflowItemsSnapshot', 'Tạo dự án phải snapshot đầu việc từ Mẫu Lộ trình/Tổng quan dự án');
    includes(tracker, 'template.roadmapTemplate?.nodes', 'Tạo dự án phải ưu tiên đúng revision Mẫu lộ trình đã được backend gắn vào Mẫu tiến độ');
    includes(tracker, 'workflowWorkItems: scheduleSetup.workflowWorkItems', 'Dự án mới phải lưu snapshot đầu việc độc lập của Mẫu Lộ trình');
    includes(tracker, 'project?.workflowWorkItems', 'Tổng quan dự án phải đọc snapshot đầu việc của dự án trước catalog fallback');
    includes(tracker, 'function ensureWorkspaceDeadlineNotificationsSubscription()', 'Cảnh báo phải có helper subscribe dùng chung, không phụ thuộc vào thao tác tạo dự án');
    assert.match(
        tracker,
        /window\.addEventListener\('dlegal:project-access',[\s\S]*?if \(access\.canRead\) ensureWorkspaceDeadlineNotificationsSubscription\(\);/,
        'Người dùng phải bắt đầu nhận cảnh báo ngay khi có quyền đọc workspace'
    );
    assert.doesNotMatch(
        tracker,
        /if \(!stopWorkspaceDeadlineNotifications && typeof window\.DLegalCloudStore\?\.subscribeWorkspaceNotifications === 'function'\)/,
        'Không được chỉ subscribe cảnh báo sau khi tạo một dự án mới'
    );
    assert.equal(app.includes('newProjectScheduleMode'), false, 'Biểu mẫu thêm dự án không được hiển thị lựa chọn khởi tạo tiến độ');
    assert.equal(app.includes('newProjScheduleAnchor'), false, 'Biểu mẫu thêm dự án không được yêu cầu nhập ngày mốc tiến độ');
    assert.equal(app.includes('id="newProjPlanningRoute"'), false, 'Nhánh quy hoạch vẫn do hệ thống suy luận theo dữ liệu dự án');
    assert.equal(app.includes('id="newProjPermitAssessment"'), false, 'Biểu mẫu không được hiển thị lựa chọn điều kiện GPXD thủ công');
    assert.equal(tracker.includes('newProjPermitAssessment'), false, 'Luồng tạo dự án không được đọc lựa chọn GPXD đã loại khỏi UI');
    includes(tracker, 'derivePermitFields', 'Luồng tạo/sửa dự án phải dùng bộ suy luận GPXD tập trung');
    assert.equal(app.includes('id="newProjLocationType"'), false, 'Biểu mẫu tạo không hiển thị lựa chọn vị trí; mặc định KCN');
    assert.equal(app.includes('id="newProjHasApprovedUpperPlan"'), false, 'Biểu mẫu tạo không hiển thị lựa chọn quy hoạch cấp trên; mặc định đã có');
    includes(tracker, "const locationType = 'kcn';", 'Luồng tạo dự án phải mặc định nằm trong Khu công nghiệp');
    assert.equal(app.includes('id="newProjSingleInvestor"'), false, 'Biểu mẫu không nên hỏi lại số chủ đầu tư');
    assert.equal(app.includes('id="newProjRequirementsPreview"'), false, 'Biểu mẫu không nên hiển thị thẻ thủ tục dự kiến');
    assert.equal(app.includes('id="newProjLandAreaHa"'), false, 'Biểu mẫu không nên lặp lại trường diện tích đất');
    assert.equal(app.includes('id="newProjConstructionGroup"'), false, 'Biểu mẫu không nên yêu cầu chọn nhóm công trình');
    includes(tracker, "const hasApprovedUpperPlan = 'yes';", 'Luồng tạo dự án phải mặc định đã có quy hoạch cấp trên');
    assert.equal(tracker.includes("const singleInvestor = 'yes';"), false, 'Luồng tạo dự án không được gán cứng số chủ đầu tư');
    includes(tracker, 'function buildTemplateCascadeProposal(', 'Sửa mốc Bước 1 hoặc 2 phải tạo lịch còn lại từ mẫu chuẩn');
    includes(tracker, 'function showTemplateCascadeChoice(', 'Sửa lịch tại hai bước mốc phải hỏi người dùng có áp dụng mẫu chuẩn hay không');
    includes(tracker, 'Điều chỉnh Tiến độ của thủ tục pháp lý', 'Popup chỉnh lịch phải có tiêu đề phản ánh đúng nghiệp vụ.');
    includes(tracker, '<span>Ngày bắt đầu</span><span class="tracker-template-date-picker">', 'Popup chỉnh lịch phải dùng nhãn Ngày bắt đầu.');
    includes(tracker, '<span>Ngày kết thúc</span><span class="tracker-template-date-picker">', 'Popup chỉnh lịch phải dùng nhãn Ngày kết thúc.');
    includes(tracker, 'id="trackerProjectScheduleStart" type="text" inputmode="numeric" placeholder="dd/mm/yyyy"', 'Ngày bắt đầu trong popup phải hiển thị theo dd/MM/yyyy.');
    includes(tracker, 'id="trackerProjectScheduleEnd" type="text" inputmode="numeric" placeholder="dd/mm/yyyy"', 'Ngày kết thúc trong popup phải hiển thị theo dd/MM/yyyy.');
    includes(tracker, 'id="trackerProjectScheduleStartNative" type="date"', 'Ngày bắt đầu phải giữ input ISO kỹ thuật để mở lịch.');
    includes(tracker, 'id="trackerProjectScheduleEndNative" type="date"', 'Ngày kết thúc phải giữ input ISO kỹ thuật để mở lịch.');
    includes(tracker, 'value="custom" selected>Tự đặt lịch</option>', 'Dropdown Revision trong popup chỉnh lịch phải có lựa chọn Tự đặt lịch và mặc định chọn.');
    includes(tracker, 'data-template-cascade-choice="apply">Áp dụng</button>', 'Popup chỉnh lịch phải dùng nút Áp dụng chung cho lịch thủ công và Revision mẫu.');
    assert.equal(tracker.includes('data-template-cascade-choice="manual"'), false, 'Nút Tự đặt lịch riêng phải được đưa vào dropdown, không hiển thị thành nút thứ hai.');
    includes(tracker, 'seedOnly: true', 'Đề xuất từ mẫu phải ghi rõ đây là dữ liệu khởi tạo, không phải lịch bị khóa.');
    includes(tracker, "displayInput?.addEventListener('input', () => syncDateValue(displayInput.value));", 'Khi gõ ngày, giá trị ISO kỹ thuật phải đồng bộ ngay với ngày hiển thị.');
    includes(agentRules, '**Ngày hiển thị cho người dùng**: BẮT BUỘC dùng `dd/MM/yyyy`.', 'Rules chung phải khóa định dạng ngày Việt Nam.');
    includes(uiRules, '**Ngày hiển thị cho người dùng**: BẮT BUỘC dùng `dd/MM/yyyy`.', 'Rules UI phải khóa định dạng ngày Việt Nam.');
    includes(tracker, 'tracker-baseline-toggle__heading', 'Nút gạt Kế hoạch gốc phải nằm cạnh câu hỏi để nhận biết trực quan.');
    const baselineToggleHeadingRule = getCssRuleBody(trackerCss, '.tracker-baseline-toggle__heading');
    assert.match(baselineToggleHeadingRule, /justify-content:\s*space-between\s*;/, 'Nút gạt Kế hoạch gốc phải căn về mép phải của hàng câu hỏi.');
    const baselineToggleSummaryRule = getCssRuleBody(trackerCss, '.tracker-baseline-toggle__summary');
    assert.match(baselineToggleSummaryRule, /width:\s*100%\s*;/, 'Khối Kế hoạch gốc phải chiếm toàn bộ chiều ngang thẻ để nút gạt bám mép phải.');
    const baselineToggleInputRule = getCssRuleBody(trackerCss, '.tracker-baseline-toggle input');
    assert.match(baselineToggleInputRule, /margin-left:\s*auto\s*;/, 'Nút gạt Kế hoạch gốc phải luôn nằm ở mép phải của thẻ.');
    assert.match(getCssRuleBody(trackerCss, '.tracker-template-cascade-box .comment-modal-body'), /gap:\s*var\(--space-2\)\s*;/, 'Các hàng trong popup điều chỉnh tiến độ phải có nhịp dọc gọn và đồng đều.');
    assert.match(getCssRuleBody(trackerCss, '.tracker-template-cascade-message'), /margin:\s*0\s*;/, 'Thông điệp popup điều chỉnh tiến độ không được tạo thêm khoảng hở phía trên.');
    includes(tracker, 'let anchorSaved = false;', 'Thông báo áp dụng mẫu phải phân biệt lỗi lưu bước mốc với lỗi cascade');
    includes(tracker, 'cascadeRequested && anchorSaved', 'Chỉ được báo đã lưu bước mốc khi RPC lưu lịch đã xác nhận thành công');
    includes(tracker, 'planVersions: []', 'Khung mẫu không được tự động trở thành Kế hoạch gốc của dự án');
    includes(tracker, 'showProjectScheduleVersionDialog', 'Lần lưu đầu và các lần điều chỉnh phải dùng popup Baseline/Revision riêng');
    includes(tracker, 'trackerScheduleBaselineToggle', 'Popup lưu Revision phải có câu hỏi xác nhận Kế hoạch gốc cho các bước 3-8');
    includes(schedule, 'setAsBaseline: versionIntent.setAsBaseline === true', 'Chấp nhận đề xuất lịch phải truyền lựa chọn Kế hoạch gốc về RPC lưu phiên bản');
    includes(schedule, "['FS', 'SS', 'FF', 'SF']", 'Lịch dự án phải giữ đủ bốn loại liên kết của mẫu');
    includes(schedule, 'acceptProjectScheduleProposal', 'Chấp nhận đề xuất lịch phải gọi RPC riêng thay vì ghi trực tiếp từ trình duyệt');
    includes(core, 'applyDLegalProjectAggregateMutation', 'Kết quả chấp nhận đề xuất phải cập nhật snapshot dự án từ phản hồi backend');
    includes(sync, "call('acceptProjectScheduleProposal'", 'Cloud Store phải chuyển chấp nhận đề xuất tiến độ sang RPC');
    includes(authRpc, '"acceptProjectScheduleProposal"', 'Auth RPC phải khai báo action chấp nhận đề xuất tiến độ');
    includes(authRpc, '"saveProjectScheduleVersion"', 'Auth RPC phải lưu Baseline/Revision bằng thao tác chuyên biệt');
    includes(projectsBackend, 'assertProposalAcceptanceUsesDedicatedRpc', 'Backend phải chặn giả chấp nhận đề xuất qua lưu aggregate chung');
    includes(projectsBackend, 'const seedOnly = proposal?.template?.seedOnly === true;', 'Backend phải phân biệt mẫu khởi tạo với lịch mẫu cố định khi kiểm tra đề xuất.');
    includes(schedule, 'function createTemplateProposal(', 'Dự án chưa có lịch phải chỉ tạo đề xuất từ mẫu, không ghi đè ngay');
    includes(schedule, 'function createForecastAdjustmentProposal(', 'Dự báo trễ phải có đề xuất điều chỉnh rõ ràng');
    includes(schedule, 'function acceptProposal(', 'Chỉ thao tác chấp nhận mới được tạo phiên bản kế hoạch dự án');
    includes(schedule, 'Dùng mẫu làm gợi ý', 'Dự án chưa có lịch phải cho người dùng chọn dùng mẫu làm gợi ý');
    includes(appIntelligence, 'function classifyQuestion(', 'Thiếu bộ phân loại câu hỏi dữ liệu ứng dụng');
    includes(appIntelligence, 'function createAnswer(', 'Thiếu bộ trả lời xác định từ dữ liệu ứng dụng');
    includes(chatbot, 'async function buildApplicationSnapshot(', 'Chatbot phải đồng bộ snapshot dữ liệu ứng dụng theo câu hỏi');
    includes(chatbot, 'const application = await buildApplicationSnapshot(query);', 'Payload chatbot phải dựng dữ liệu ứng dụng đã xác thực');
    includes(chatbot, 'fitApplicationSnapshotToBudget(', 'Snapshot AI phải tự co an toàn dưới giới hạn request');
    includes(chatbot, 'waitForApplicationWorkflowReady(', 'AI phải chờ dữ liệu đầu việc đồng bộ trước khi trả lời');
    includes(chatbot, 'startDate: toApplicationDateKey(project.startDates?.[step.id]', 'Snapshot AI phải có ngày bắt đầu từng bước');
    includes(chatbot, 'duration: Number(project.stepDurations?.[step.id]', 'Snapshot AI phải có thời lượng từng bước');
    includes(chatbot, 'projectGroup:', 'Snapshot AI phải có nhóm dự án');
    includes(chatbot, 'constructionLevel:', 'Snapshot AI phải có cấp công trình');
    includes(chatbot, 'revisionCount: Number(latestRevisionNo)', 'Snapshot AI phải có số lần check-in/revision');
    includes(chatbot, 'linkedFromStepId: 1', 'Snapshot AI phải nhận biết đầu việc liên kết từ Bước 1');
    includes(chatbot, "record?.status === 'not_applicable' && !includeNotApplicable", 'Snapshot AI phải xử lý riêng đầu việc không áp dụng');
    includes(chatbot, 'scopedWorkItemRows = annotatedWorkItemRows.filter(row => row.snapshot.isMine)', 'Câu hỏi cá nhân phải ưu tiên đầu việc đúng UID trước khi giới hạn dữ liệu');
    includes(chatbot, 'attachmentNames:', 'Snapshot AI phải có tên tệp hồ sơ năng lực');
    includes(chatbot, 'const directorySyncState = typeof directory.getSyncState', 'AI phải kiểm tra trạng thái đồng bộ danh bạ thật');
    includes(directory, 'hasReceivedSnapshot: false', 'Danh bạ phải phân biệt chưa nhận snapshot với danh bạ trống');
    includes(directory, 'function waitForInternalOrganizationsSync(', 'Danh bạ phải chờ snapshot đầu tiên trước khi AI trả lời');
    includes(directory, 'getSyncState: getInternalOrganizationsSyncState', 'Danh bạ phải công bố trạng thái đồng bộ cho AI');
    includes(chatbot, 'STORAGE_KEY_PREFIX', 'Lịch sử chatbot phải có khóa theo người dùng');
    includes(chatbot, 'encodeURIComponent(normalizedUid)', 'Khóa lịch sử chatbot phải tách theo UID');
    includes(chatbot, 'function buildRequestMessages(', 'Chatbot phải tách câu hỏi mới khỏi lịch sử cũ');
    includes(chatbot, 'if (!isContextualFollowUp(question)) return [currentMessage];', 'Câu hỏi độc lập không được tự gửi lại yêu cầu cũ');
    assert.equal(app.includes('risk-register.js'), false, 'Ứng dụng không được tải module Sổ đăng ký rủi ro đã loại bỏ');
    assert.equal(app.includes('80-risk-register.css'), false, 'Ứng dụng không được tải CSS Sổ đăng ký rủi ro đã loại bỏ');
    assert.equal(app.includes('internalRiskRegister'), false, 'Dữ liệu nội bộ không được giữ host Sổ đăng ký rủi ro');
    includes(app, 'id="trackerDashboardScopeTabs"', 'Dashboard phải có bộ chuyển phạm vi dự án');
    assert.match(
        app,
        /id="trackerPortfolioScopeTab"[\s\S]*?Dự án đang thực hiện[\s\S]*?id="trackerCompletedScopeTab"[\s\S]*?Dự án đã thực hiện[\s\S]*?id="trackerMyWorkScopeTab"[\s\S]*?Công việc của tôi/,
        'Ba tab phải đúng tên và Dự án đã thực hiện phải nằm giữa hai tab còn lại.'
    );
    includes(app, 'id="trackerDeletedProjectsScopeButton"', 'Dashboard phải có lối vào Dự án đã xóa ở khu vực scope.');
    includes(app, 'role="tab"', 'Tab Dự án đã xóa phải dùng semantics tab của dashboard.');
    includes(app, 'id="trackerDeletedWorkspace"', 'Dashboard phải có vùng nội dung riêng cho Dự án đã xóa.');
    includes(app, 'class="tracker-personal-worklist"', 'Dự án đã xóa phải dùng khung danh sách tương tự Công việc của tôi.');
    includes(app, 'class="tracker-deleted-worklist-meta"', 'Thông tin thao tác của Dự án đã xóa phải nằm ở góc phải phần tiêu đề.');
    includes(app, 'id="trackerDeletedProjectsPermanentDelete"', 'Dự án đã xóa phải có nút Xóa vĩnh viễn cạnh khu vực chọn hàng loạt.');
    includes(app, 'id="trackerDeletedWorkspaceState"', 'Dự án đã xóa phải có vùng thông báo trạng thái và danh sách rỗng.');
    includes(app, 'id="trackerDeletedProjectsWorkspaceFooter"', 'Chân danh sách Dự án đã xóa phải có vùng điều khiển phân trang riêng.');
    includes(app, 'class="tracker-personal-table tracker-deleted-project-table"', 'Dự án đã xóa phải hiển thị dạng bảng thông tin dự án.');
    const deletedHeaderStart = app.indexOf('class="tracker-deleted-worklist-meta"');
    const deletedHeaderEnd = app.indexOf('</div>', deletedHeaderStart);
    assert.ok(deletedHeaderStart >= 0 && deletedHeaderEnd > deletedHeaderStart, 'Không xác định được vùng thao tác đầu trang Dự án đã xóa.');
    assert.ok(app.slice(deletedHeaderStart, deletedHeaderEnd).includes('id="trackerDeletedProjectsPermanentDelete"'), 'Nút Xóa vĩnh viễn phải nằm cạnh Chọn tất cả trong phần đầu trang.');
    assert.equal(app.slice(app.indexOf('class="tracker-deleted-workspace-footer"'), app.indexOf('</footer>', app.indexOf('class="tracker-deleted-workspace-footer"'))).includes('trackerDeletedProjectsPermanentDelete'), false, 'Không được lặp nút Xóa vĩnh viễn ở chân danh sách.');
    includes(app, 'id="trackerDeletedProjectsWorkspaceTableBody"', 'Bảng Dự án đã xóa phải có vùng dữ liệu riêng.');
    assert.equal(app.includes('id="trackerDeletedProjectFilter"'), false, 'Tab Dự án đã xóa không hiển thị ô tìm kiếm riêng.');
    assert.equal(app.includes('data-i18n="tracker.deletedWorkspace.industrialParkLabel"'), false, 'Bảng Dự án đã xóa không hiển thị cột Khu công nghiệp.');
    assert.equal(app.includes('data-i18n="tracker.deletedWorkspace.provinceLabel"'), false, 'Bảng Dự án đã xóa không hiển thị cột Tỉnh/thành.');
    includes(app, 'onclick="openDeletedProjectsScope()"', 'Tab Dự án đã xóa phải chuyển sang vùng nội dung riêng.');
    includes(app, 'data-i18n="tracker.table.deletedProjects"', 'Tab Dự án đã xóa phải dùng nhãn đa ngôn ngữ hiện có.');
    includes(app, 'tracker-deleted-projects-tab.js?v=', 'Tab Dự án đã xóa phải được tải qua module riêng có cache-buster.');
    includes(uiState, 'du-an-da-xoa|deleted-projects|deleted', 'UI State phải có sublink riêng cho Tab Dự án đã xóa.');
    includes(uiState, "nextState.scope === 'deleted'", 'UI State phải dựng URL riêng cho phạm vi Dự án đã xóa.');
    includes(deletedProjectsTab, 'function canViewDeletedProjects(', 'Tab Dự án đã xóa phải có helper quyền riêng.');
    includes(deletedProjectsTab, "hasDLegalProjectPermission('project.delete')", 'Tab Dự án đã xóa phải kiểm tra đúng quyền project.delete.');
    includes(deletedProjectsTab, 'button.hidden = !canView;', 'Tab Dự án đã xóa phải ẩn khi tài khoản không đủ quyền.');
    includes(deletedProjectsTab, 'trackerDeletedWorkspace', 'Module phải điều khiển vùng nội dung Dự án đã xóa.');
    includes(deletedProjectsTab, "scope: 'deleted'", 'Module phải đồng bộ sublink Dự án đã xóa khi mở tab.');
    includes(deletedProjectsTab, 'loadDeletedProjectsPage', 'Module phải tái sử dụng luồng tải danh sách đã xóa hiện có.');
    includes(deletedProjectsTab, 'tracker-deleted-projects-empty-row', 'Danh sách rỗng phải hiển thị thông báo ở chính giữa vùng bảng.');
    includes(deletedProjectsTab, 'tracker-deleted-projects-empty-state', 'Thông báo rỗng phải có vùng căn giữa riêng, không lệch về ô đầu tiên.');
    includes(deletedProjectsTab, 'bindScopeObserver', 'Tab Dự án đã xóa phải giữ trạng thái đã chọn sau các lần render lại của Tracker.');
    includes(deletedProjectsTab, "attributeFilter: ['class', 'aria-selected', 'tabindex']", 'Scope observer phải theo dõi đúng các thuộc tính chọn tab.');
    assert.equal(deletedProjectsTab.includes('openDeletedProjectsModal()'), false, 'Bấm tab không được mở popup danh sách đã xóa.');
    includes(deletedProjectsTab, 'tracker.deletedWorkspace.addressLabel', 'Danh sách đã xóa phải hiển thị các trường thông tin từ biểu mẫu tạo dự án.');
    includes(deletedProjectsBackend, 'shortName: text(project?.shortName', 'Tombstone phải lưu tên viết tắt của dự án đã xóa.');
    includes(deletedProjectsBackend, 'address: text(project?.address', 'Tombstone phải lưu địa chỉ dự án đã xóa.');
    includes(deletedProjectsBackend, 'constructionGroup: text(project?.constructionGroup', 'Tombstone phải lưu nhóm dự án đã xóa.');
    includes(core, "['portfolio', 'completed', 'mine'].includes(localStorage.getItem('tracker_dashboard_scope'))", 'Core phải khôi phục đủ ba phạm vi dashboard.');
    includes(tracker, "trackerDashboardScope === 'completed'", 'Dashboard phải có trạng thái riêng cho Dự án đã thực hiện.');
    includes(tracker, "if (scope === 'completed') return source.filter(isProjectArchived);", 'Tab Dự án đã thực hiện chỉ được lấy dự án đã lưu trữ.');
    includes(tracker, "return source.filter(project => !isProjectArchived(project));", 'Tab Dự án đang thực hiện không được lẫn dự án lưu trữ.');
    includes(tracker, 'function getProjectProcedureResultItemId(', 'Mỗi thủ tục phải có mã kết quả trực tiếp ổn định.');
    includes(tracker, "openProjectAcceptanceResultDialog(${getInlineJavaScriptLiteral(row.projectId)}, ${getInlineJavaScriptLiteral(row.resultItemId)})", 'Mọi thủ tục phải mở được hộp tải tệp hoặc gắn SharePoint.');
    includes(tracker, "&& trackerDashboardScope === 'completed';", 'Tạo dự án tại tab đã thực hiện phải ghi nhận đúng vòng đời.');
    includes(tracker, "const projectScope = isProjectArchived(proj) ? 'completed' : 'portfolio';", 'Mở chi tiết dự án đã thực hiện phải giữ đúng tab sau khi tải lại.');
    includes(tracker, 'scope: effectiveScope,', 'Deep link chi tiết dự án phải lưu đúng phạm vi vòng đời.');
    includes(tracker, 'function getComplianceStepNavigationAttributes(project, cell)', 'Dashboard phải có điều hướng dùng chung từ ô tiến độ đến đúng bước thủ tục');
    includes(tracker, '<td class="tracker-chart-progress-cell ${getStepTone(cell)}" ${getComplianceStepNavigationAttributes(row.project, cell)}', 'Bảng tiến độ theo dự án phải mở được đúng bước từ ô phần trăm');
    includes(tracker, '<td class="${getHeatTone(cell)}" ${getComplianceStepNavigationAttributes(row.project, cell)}', 'Ma trận tiến độ phải mở được đúng dự án và bước từ ô phần trăm');
    includes(tracker, 'role="button" tabindex="0" aria-label="${ariaLabel}" onclick="${action}" onkeydown=', 'Ô tiến độ phải hỗ trợ chuột và bàn phím mà không thêm thành phần giao diện');
    includes(tracker, "if (!project || !cell?.step || cell.state === 'not-applicable') return '';", 'Ô không áp dụng không được mở chi tiết thủ tục');
    includes(trackerCss, '.tracker-chart-progress-cell[role="button"],', 'Ô tiến độ có thể mở chi tiết phải dùng con trỏ bàn tay');
    includes(trackerCss, '.tracker-chart-heatmap-table td[role="button"]', 'Ô ma trận có thể mở chi tiết phải dùng con trỏ bàn tay');
    includes(trackerCss, 'cursor: pointer;', 'Ô tiến độ tương tác phải thể hiện rõ khả năng click');
    const mobileMatrixRule = getCssRuleBody(mobileCss, '.tracker-dashboard-view.chart-mode .tracker-chart-heatmap-card .tracker-chart-mobile-matrix');
    const mobileMatrixGridRule = getCssRuleBody(mobileCss, '.tracker-chart-mobile-matrix-grid');
    const mobileMatrixLabelRule = getCssRuleBody(mobileCss, '.tracker-chart-mobile-matrix-label span');
    const mobileMatrixCellRule = getCssRuleBody(mobileCss, '.tracker-chart-mobile-matrix-corner,\n    .tracker-chart-mobile-matrix-code,\n    .tracker-chart-mobile-matrix-label,\n    .tracker-chart-mobile-matrix-cell');
    const mobileMatrixHeadRule = getCssRuleBody(mobileCss, '.tracker-dashboard-view.chart-mode .tracker-chart-heatmap-card .tracker-chart-head');
    const mobileMatrixToolsRule = getCssRuleBody(mobileCss, '.tracker-dashboard-view.chart-mode .tracker-chart-heatmap-card .tracker-chart-heatmap-head-tools');
    const mobileMatrixSelectRule = getCssRuleBody(mobileCss, '.tracker-dashboard-view.chart-mode .tracker-chart-heatmap-card .tracker-chart-view-select-wrap');
    const mobileStatusLegendRule = getCssRuleBody(mobileCss, '.tracker-chart-status-legend');
    assert.match(mobileMatrixHeadRule, /grid-template-columns:\s*minmax\(0,\s*1fr\)\s*;/, 'Bộ chọn Ma trận dự án trên mobile không được bị ép về chiều rộng 0.');
    assert.match(mobileMatrixToolsRule, /width:\s*100%\s*;/, 'Chú giải Ma trận dự án trên mobile phải dùng đúng chiều rộng card.');
    assert.match(mobileMatrixSelectRule, /height:\s*var\(--control-height-touch\)\s*;/, 'Bộ chọn Ma trận dự án trên mobile phải đạt chiều cao vùng chạm chuẩn.');
    assert.match(mobileMatrixSelectRule, /min-height:\s*var\(--control-height-touch\)\s*;/, 'Bộ chọn Ma trận dự án không được co thấp hơn vùng chạm chuẩn.');
    assert.match(mobileStatusLegendRule, /grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)\s*;/, 'Chú giải Ma trận dự án trên mobile phải dùng hai cột gọn.');
    assert.match(mobileStatusLegendRule, /gap:\s*var\(--space-2\)\s+var\(--space-3\)\s*;/, 'Khoảng cách chú giải mobile phải dùng token DLegal.');
    assert.match(mobileMatrixRule, /overflow-x:\s*auto\s*;/, 'Ma trận dự án trên mobile phải cuộn trong vùng riêng khi có nhiều dự án.');
    assert.match(mobileMatrixRule, /overscroll-behavior-inline:\s*contain\s*;/, 'Cuộn ma trận mobile không được kéo tràn toàn trang.');
    assert.match(mobileMatrixGridRule, /minmax\(168px,\s*1fr\)/, 'Cột tên thủ tục trên mobile phải đủ rộng để đọc được.');
    assert.match(mobileMatrixGridRule, /overflow:\s*visible\s*;/, 'Lưới ma trận mobile không được cắt các cột dự án nằm ngoài khung nhìn.');
    assert.match(mobileMatrixLabelRule, /white-space:\s*normal\s*;/, 'Tên thủ tục mobile phải được phép xuống dòng.');
    assert.match(mobileMatrixLabelRule, /overflow-wrap:\s*anywhere\s*;/, 'Tên thủ tục dài trên mobile không được tràn khỏi ô.');
    assert.match(mobileMatrixLabelRule, /-webkit-line-clamp:\s*2\s*;/, 'Tên thủ tục mobile chỉ được chiếm tối đa hai dòng.');
    assert.match(mobileMatrixCellRule, /min-height:\s*var\(--control-height-touch\)\s*;/, 'Ô thao tác trong ma trận mobile phải đạt chiều cao vùng chạm chuẩn.');
    includes(workflowCss, 'width: min(100%, 690px);', 'Cụm lịch thủ tục phải đủ rộng, nhưng vẫn gọn');
    includes(workflowCss, 'width: fit-content;', 'Cụm trường lịch và nút thao tác phải gọn sát nhau ở mép phải');
    includes(workflowCss, 'grid-template-columns: auto 102px 115px 115px max-content;', 'Ba trường lịch thủ tục phải đồng nhất chiều rộng và hiển thị trọn ngày tháng');
    includes(workflowCss, '.compliance-detail-meta .step-meta-actions {', 'Cụm thao tác lịch phải có quy tắc canh chỉnh riêng');
    includes(workflowCss, 'justify-content: flex-end;', 'Thao tác lịch phải canh sát mép phải của cụm lịch');
    includes(workflowCss, '.compliance-detail-meta .step-plan-status {', 'Trạng thái chốt kế hoạch phải dùng dấu tròn gọn');
    includes(workflowCss, 'position: static;\n    display: block;', 'Dấu trạng thái phải nằm trong luồng cụm nút lịch, không được trôi lên góc thẻ');
    includes(workflowCss, 'align-self: center;\n    margin: 0 0 0 2px;', 'Dấu trạng thái phải canh giữa và nằm ngay bên phải nút Lưu lịch');
    includes(tracker, '<button type="button" class="action-btn-custom primary step-schedule-save-btn"', 'Cụm lịch phải có nút Lưu lịch trước dấu trạng thái');
    assert.equal(tracker.indexOf('step-schedule-save-btn'), tracker.lastIndexOf('step-schedule-save-btn'), 'Mỗi lần render chỉ có một nút Lưu lịch để kiểm tra thứ tự dấu trạng thái');
    assert.ok(tracker.indexOf('step-schedule-save-btn') < tracker.indexOf('${planStatusControl}'), 'Dấu trạng thái phải được render sau nút Lưu lịch');
    includes(workflowCss, '@container compliance-detail (min-width: 900px) and (max-width: 960px)', 'Màn hình khoảng 1000px phải giữ lịch và tiêu đề trên cùng một hàng');
    includes(tracker, "label: 'Khung tiến độ · Chưa có Kế hoạch gốc'", 'Dấu trạng thái phải phân biệt Khung tiến độ với Kế hoạch gốc');
    includes(tracker, "'Kế hoạch đã chốt · Kế hoạch gốc'", 'Dấu trạng thái xanh phải giải thích kế hoạch đã chốt khi hover');
    includes(tracker, "projectWorkflow.schedule.days", 'Nhãn thời lượng thủ tục phải là Số ngày và có bản dịch cố định.');
    includes(tracker, "projectWorkflow.schedule.startDate", 'Nhãn Bắt đầu phải đổi thành Ngày bắt đầu và có bản dịch cố định.');
    includes(tracker, "projectWorkflow.schedule.endDate", 'Nhãn deadline thủ tục phải đổi thành Ngày kết thúc và có bản dịch cố định.');
    includes(workflowCss, '.pwi-assignee--button { cursor: pointer; font-family: inherit; }', 'Tên người phụ trách phải giữ cùng token cỡ chữ với Trạng thái và Revision');
    assert.equal(workflowCss.includes('.pwi-assignee--button { cursor: pointer; font: inherit; }'), false, 'Nút người phụ trách không được ghi đè toàn bộ typography bằng font kế thừa');
    includes(tracker, 'function filterProjectWorkItemAssigneeOptions(', 'Bộ chọn người phụ trách phải cho phép lọc nhanh theo tên');
    includes(tracker, 'class="pwi-assignee-search"', 'Hộp phân công phải có ô tìm tên người phụ trách');
    includes(tracker, 'class="pwi-assignee-avatar"', 'Danh sách phân công phải hiển thị avatar hoặc chữ viết tắt');
    includes(workflowCss, '.pwi-assignee-search {', 'Thiếu style đồng bộ cho ô tìm người phụ trách');
    includes(workflowCss, '.pwi-assignee-avatar {', 'Thiếu style avatar người phụ trách');
    includes(sync, "DLegalAuthClient.call('assignWorkItem'", 'Giao đầu việc phải dùng RPC tin cậy thay vì Firestore Rules ở trình duyệt');
    includes(authRpc, '"assignWorkItem"', 'Auth RPC phải cho phép endpoint lưu phân công đầu việc');
    assert.equal(
        sync.includes('await ensureActiveProjectMarker(projectId);'),
        false,
        'Giao đầu việc không được gọi thêm marker repair riêng trước khi lưu vì tạo dự án mới đã có marker trong transaction'
    );
    includes(app, 'id="trackerPersonalDashboard"', 'Ứng dụng thiếu vùng dashboard cá nhân');
    includes(core, "localStorage.getItem('tracker_dashboard_scope')", 'Phạm vi dashboard phải được ghi nhớ theo trình duyệt');
    includes(tracker, 'function getTrackerMyWorkRows()', 'Thiếu phép chiếu đầu việc theo tài khoản đăng nhập');
    includes(tracker, 'isProjectWorkItemAssignedTo(record, currentUid)', 'Dashboard cá nhân phải lọc đúng mọi UID người phụ trách');
    includes(tracker, 'Dự án · Bước thủ tục · Đầu việc', 'Dashboard cá nhân phải cho biết đủ dự án, bước thủ tục và đầu việc');
    includes(tracker, 'function openTrackerMyWorkItem(', 'Dashboard cá nhân phải mở thẳng đúng đầu việc');
    includes(tracker, 'function toggleTrackerDashboardSelect(', 'Dashboard phải dùng bộ chọn tùy biến thay cho danh sách mặc định của trình duyệt');
    includes(tracker, 'function handleTrackerDashboardSelectKeydown(', 'Bộ chọn dashboard phải hỗ trợ bàn phím');
    includes(tracker, 'data-tracker-dashboard-select', 'Bộ chọn dashboard phải có điểm neo thống nhất');
    includes(tracker, 'role="listbox"', 'Danh sách lựa chọn phải có ngữ nghĩa listbox');
    includes(tracker, 'role="option"', 'Từng lựa chọn phải có ngữ nghĩa option');
    assert.equal(
        tracker.includes('<select class="tracker-chart-view-select"'),
        false,
        'Bộ chọn kiểu biểu đồ không được dùng dropdown mặc định gây tràn giao diện'
    );
    assert.equal(
        tracker.includes('<select onchange="selectTrackerGanttProject(this.value)"'),
        false,
        'Bộ chọn dự án Gantt không được dùng dropdown mặc định gây tràn giao diện'
    );
    includes(trackerCss, '.tracker-dashboard-select-menu {', 'Thiếu menu tùy biến đồng bộ cho dashboard');
    includes(trackerCss, 'max-width: min(540px, calc(100vw - 32px));', 'Menu dashboard phải giới hạn trong chiều rộng màn hình');
    includes(trackerCss, 'overscroll-behavior: contain;', 'Menu dashboard phải tự cuộn mà không kéo trang ngoài ý muốn');
    includes(trackerCss, '.tracker-dashboard-select-trigger:focus-visible {', 'Nút mở menu phải có focus bàn phím rõ ràng');
    includes(tracker, 'function buildProjectReportHtml(project)', 'Thiếu bộ dựng báo cáo cho từng dự án');
    includes(tracker, 'function buildProjectReportGanttHtml(project', 'Thiếu bộ dựng Gantt chart cho báo cáo dự án');
    includes(tracker, 'function getProjectReportGanttModel(project', 'Thiếu mô hình tỷ lệ thời gian cho Gantt chart báo cáo');
    includes(tracker, 'function exportProjectReport(projId)', 'Thiếu thao tác xuất báo cáo dự án');
    includes(tracker, 'In / Lưu PDF', 'Báo cáo dự án phải hỗ trợ in hoặc lưu PDF');
    includes(tracker, 'Xuất báo cáo', 'Trang chi tiết dự án phải có nút xuất báo cáo');
    includes(tracker, 'function renderProjectDetailToolbar(project)', 'Thiếu bộ dựng nhóm thao tác trang chi tiết theo quyền');
    includes(tracker, 'class="tracker-project-detail-actions"', 'Xuất báo cáo và xóa dự án phải nằm trong cùng nhóm thao tác bên phải');
    includes(tracker, 'async function saveProjectEditModal(projId)', 'Thiếu thao tác lưu chỉnh sửa thông tin dự án');
    includes(tracker, 'Chỉnh sửa thông tin dự án', 'Hộp chỉnh sửa phải có tiêu đề rõ ràng');
    includes(tracker, 'Mã dự án đã tồn tại. Vui lòng nhập mã khác.', 'Cập nhật dự án phải chặn trùng mã dự án');
    includes(tracker, 'location: locationType', 'Cập nhật dự án phải đồng bộ phân loại vị trí');
    includes(tracker, 'ảnh đã lưu; PNG/JPEG, tối đa 10 MB mỗi ảnh.', 'Cập nhật ảnh phải hiển thị số lượng ảnh đã lưu');
    includes(app, 'id="newProjLogo"', 'Khởi tạo dự án phải có ô đính kèm logo dự án');
    assert.match(
        app,
        /id="newProjLogo"[\s\S]*?<span[^>]*>Ảnh phối cảnh<\/span>/,
        'Ô tải logo phải được đặt ngay trước ảnh phối cảnh'
    );
    includes(app, 'class="tracker-file-input-control"', 'Ô tải ảnh tạo dự án phải dùng bề mặt tệp do ứng dụng quản lý');
    includes(tracker, 'class="tracker-file-input-control"', 'Ô tải ảnh chỉnh sửa dự án phải dùng bề mặt tệp do ứng dụng quản lý');
    assert.doesNotMatch(tracker, /tracker-file-input-button">Choose Files?<\/span>/, 'Popup chỉnh sửa không được để nhãn tệp tiếng Anh cố định');
    includes(tracker, "projectWorkflowText('file.choose'", 'Nhãn chọn tệp phải đi qua bản dịch ứng dụng');
    includes(tracker, "projectWorkflowText('file.chooseMultiple'", 'Nhãn chọn nhiều tệp phải đi qua bản dịch ứng dụng');
    assert.match(
        getCssRuleBody(trackerCss, '.tracker-rendering-upload .tracker-file-input-control'),
        /display:\s*flex\s*;[\s\S]*?align-items:\s*center\s*;/,
        'Bề mặt tải ảnh phải dùng Flex để canh giữa dọc một cách xác định'
    );
    assert.match(
        getCssRuleBody(trackerCss, '.tracker-rendering-upload .tracker-file-input-control'),
        /text-transform:\s*none\s*;/,
        'Nhãn Choose File và tên tệp phải giữ chữ hoa/thường tự nhiên, không kế thừa viết hoa từ nhãn trường'
    );
    assert.match(
        getCssRuleBody(trackerCss, '.project-edit-field > .tracker-file-input-control'),
        /text-transform:\s*none\s*;/,
        'Nhãn tệp trong popup chỉnh sửa phải giữ chữ thường tự nhiên'
    );
    assert.match(
        getCssRuleBody(trackerCss, '.tracker-rendering-upload .tracker-file-input-control input[type="file"]'),
        /opacity:\s*0\s*;/,
        'Input gốc phải chỉ giữ tương tác, không tự vẽ nút native lệch tâm'
    );
    includes(tracker, 'uploadProjectLogo(newProj, logoFile)', 'Luồng tạo dự án phải tải logo đã chọn');
    includes(tracker, 'if (!mediaSync?.ok)', 'Luồng chỉnh sửa không được báo thành công khi đồng bộ logo trả kết quả rỗng hoặc thất bại');
    includes(trackerCss, '.project-edit-dialog {', 'Thiếu giao diện hộp chỉnh sửa dự án');
    includes(trackerCss, '.project-edit-fields {', 'Thiếu lưới trường thông tin dự án');
    includes(trackerCss, '.project-edit-actions {', 'Thiếu nhóm thao tác lưu hoặc hủy khi chỉnh sửa dự án');
    assert.match(
        trackerCss,
        /\.project-edit-fields\s*>\s*\.project-edit-field:has\(>\s*select\[name="locationType"\]\)\s*,\s*\.project-edit-fields\s*>\s*\.project-edit-field:has\(>\s*select\[name="hasApprovedUpperPlan"\]\)\s*\{\s*display:\s*none;\s*\}/,
        'Trường Vị trí dự án và Quy hoạch cấp trên phải ẩn trong giao diện chỉnh sửa nhưng vẫn giữ dữ liệu trong biểu mẫu để không ghi đè giá trị cũ.'
    );
    assert.match(trackerCss, /\.project-edit-dialog\s*\{[\s\S]*?max-height:\s*min\(760px,\s*calc\(100vh - 36px\)\);/, 'Hộp chỉnh sửa phải cuộn trong vùng nhìn thấy');
    assert.match(trackerCss, /@media \(max-width: 640px\)[\s\S]*?\.project-edit-fields\s*\{[\s\S]*?grid-template-columns:\s*1fr;/, 'Biểu mẫu chỉnh sửa phải gọn một cột ở màn hình nhỏ');
    const projectDetailToolbarRule = getCssRuleBody(trackerCss, '.tracker-project-detail-toolbar');
    assert.match(projectDetailToolbarRule, /padding:\s*0\s*;/, 'Header chi tiết dự án phải dùng chiều cao compact');
    assert.match(projectDetailToolbarRule, /border-bottom:\s*0\s*;/, 'Header chi tiết dự án phẳng liền mạch');
    const projectDetailActionRule = getCssRuleBody(trackerCss, '.tracker-project-detail-actions .action-btn-custom');
    assert.match(projectDetailActionRule, /min-height:\s*30px\s*;/, 'Nút thao tác trên header chi tiết phải có chiều cao gọn');
    includes(trackerCss, '.project-edit-dialog {', 'Hộp chỉnh sửa thông tin dự án phải có style riêng đồng bộ');
    includes(trackerCss, '.project-edit-fields {', 'Hộp chỉnh sửa phải dùng lưới trường thông tin gọn');
    includes(trackerCss, 'grid-template-columns: repeat(2, minmax(0, 1fr));', 'Hộp chỉnh sửa desktop phải chia hai cột cân bằng');
    includes(tracker, 'rowspan="${stepItems.length}"', 'Báo cáo phải gộp ô Bước thủ tục cho các đầu việc cùng bước trên màn hình');
    includes(tracker, 'work-step-cell--print', 'Báo cáo phải có ô Bước thủ tục riêng cho từng dòng khi in');
    assert.match(
        tracker,
        /tracker-project-detail-actions[\s\S]*?Xuất báo cáo[\s\S]*?canDeleteTrackedProject\(\)[\s\S]*?Xóa dự án/,
        'Nút xóa phải nằm cạnh Xuất báo cáo và chỉ hiển thị khi có quyền project.delete'
    );
    assert.match(
        authRpc,
        /if \(action === "deleteProjectWithHistory"\)[\s\S]*?\{ recentAuth: false \}/,
        'Xóa dự án không được buộc xác thực lại khi phiên đăng nhập vẫn hợp lệ'
    );
    assert.match(
        trackerCss,
        /\.project-delete-actions button[\s\S]*?font-family: inherit;[\s\S]*?font-size: var\(--font-size-base\);[\s\S]*?font-weight: var\(--font-weight-bold\);/,
        'Các nút trong hộp thoại xóa phải dùng chung font và cấp chữ của ứng dụng'
    );
    includes(tracker, 'function groupTrackerMyWorkRowsByProject(rows = [])', 'Đầu việc cá nhân phải được nhóm theo dự án');
    includes(tracker, 'rowspan="${group.rows.length}"', 'Cột STT và mã dự án phải gộp ô theo số đầu việc');
    includes(tracker, '<th scope="col">STT</th>', 'Bảng công việc cá nhân phải có cột STT');
    includes(tracker, '<th scope="col">Mã dự án</th>', 'Bảng công việc cá nhân phải có cột mã dự án');
    includes(tracker, '<th scope="col">Tên dự án</th>', 'Bảng công việc cá nhân phải tách riêng cột tên dự án');
    includes(tracker, 'data-label="Tên dự án" rowspan="${group.rows.length}"', 'Tên dự án phải được gộp theo nhóm dự án riêng với mã dự án');
    includes(tracker, '<div class="tracker-personal-filters">', 'Bộ lọc công việc cá nhân phải nằm trong phần đầu danh sách');
    includes(trackerCss, 'grid-template-columns: minmax(230px, auto) minmax(480px, 1fr) auto;', 'Bộ lọc phải nằm cùng hàng với tiêu đề danh sách trên desktop');
    includes(trackerCss, '.tracker-my-work-project--name strong {', 'Tên dự án phải có typography riêng ngang cấp nội dung bảng');
    includes(trackerCss, '.tracker-personal-table thead th:nth-child(1) { width: 42px; }', 'Cột STT của bảng công việc cá nhân phải được thu gọn');
    includes(trackerCss, '.tracker-personal-table thead th:nth-child(2) { width: 72px; }', 'Cột mã dự án của bảng công việc cá nhân phải được thu gọn');
    includes(trackerCss, '.tracker-personal-table .pwi-deadline-display small {', 'Thông tin phụ trong bảng cá nhân phải dùng chung cấp typography nhỏ');
    includes(trackerCss, '.tracker-my-work-title strong {', 'Tiêu đề đầu việc phải có cỡ chữ được khóa rõ ràng');
    includes(trackerCss, '.tracker-my-work-status-cell .pwi-status-badge {', 'Badge trạng thái cá nhân phải có style riêng');
    includes(trackerCss, 'white-space: nowrap;', 'Badge Chưa bắt đầu không được xuống dòng');
    includes(mobileCss, '.tracker-personal-table .tracker-my-work-mobile-project {', 'Mobile phải lặp thông tin dự án trong từng thẻ đầu việc');
    includes(tracker, "trackerDashboardScope === 'mine'", 'Dashboard cá nhân phải có trạng thái hiển thị riêng');
    includes(tracker, '<div class="tracker-personal-summary">', 'Phần giới thiệu và KPI cá nhân phải nằm trong cùng một hàng tóm tắt');
    assert.match(
        tracker,
        /function setTrackerDashboardScope[\s\S]*?updateTrackerDashboardScopeUI\(\);\s*updateTrackerOverviewModeUI\(\);/,
        'Đổi phạm vi dashboard phải tắt ngay chiều cao dư của chế độ biểu đồ'
    );
    includes(trackerCss, '.tracker-dashboard-view.personal-mode {', 'Chế độ cá nhân phải chặn chiều cao dư từ chế độ biểu đồ');
    includes(trackerCss, 'grid-template-columns: minmax(280px, 1.15fr) minmax(0, 3fr);', 'Tóm tắt cá nhân desktop phải chia hai vùng trên cùng một hàng');
    includes(trackerCss, 'scrollbar-gutter: stable;', 'Đổi tab dashboard phải giữ ổn định rãnh cuộn, tránh nhảy giao diện');
    includes(trackerCss, 'grid-template-rows: minmax(328px, 1.08fr) minmax(286px, 0.92fr);', 'Gantt desktop phải đủ đọc nhưng không được lấn các thẻ tổng quan phía trên');
    includes(trackerCss, 'grid-template-rows: auto minmax(0, 1fr);', 'Thẻ điểm nghẽn và lịch sắp tới phải được chia chiều cao theo nội dung thực tế');
    includes(trackerCss, 'padding: 10px 8px 10px 14px;', 'Dashboard biểu đồ phải giữ lề phải gọn 8px');
    includes(trackerCss, '.tracker-main:has(.tracker-dashboard-view.chart-mode)::-webkit-scrollbar {', 'Rãnh cuộn nội bộ của dashboard phải được ẩn');
    includes(trackerCss, 'html:has(#tabTracker.active-content #trackerDashboardView.chart-mode:not(.hidden):not([hidden]))::-webkit-scrollbar {', 'Rãnh cuộn trang chỉ được ẩn khi dashboard biểu đồ đang hiển thị');
    includes(trackerCss, '.app-container-tracker > .tracker-sidebar {', 'Cột trái phải dùng cùng quy tắc chiều cao ở dashboard và trang chi tiết');
    includes(trackerCss, '@media (min-width: 1451px) {\n    .app-container-tracker {', 'Mọi chế độ của tracker phải khóa cùng chiều cao khung trên desktop rộng');
    assert.equal(
        trackerCss.includes('#trackerDashboardView:not([hidden])'),
        false,
        'Trang chi tiết dự án không được nhận nhầm quy tắc kéo giãn form của dashboard'
    );
    includes(trackerCss, 'min-height: calc(100vh - 68px);', 'Công việc của tôi phải dùng chiều cao chuẩn của Tổng quan dự án trên desktop rộng');
    includes(trackerCss, 'padding-block: 14px;', 'Cột trái desktop phải có khoảng đệm trên và dưới cân bằng');
    includes(trackerCss, 'height: calc(100vh - 68px);', 'Cột trái desktop phải khóa theo chiều cao chuẩn của Tổng quan');
    includes(trackerCss, 'max-height: calc(100vh - 68px);', 'Chi tiết dự án không được kéo giãn chiều cao cột trái');
    includes(trackerCss, 'flex: 0 0 calc(100vh - 68px);', 'Khung tracker desktop rộng không được đổi chiều cao theo nội dung chi tiết');
    includes(trackerCss, '> .tracker-sidebar\n        > .tracker-create-panel {', 'Form tạo dự án phải chiếm chiều cao còn lại của cột trái');
    includes(trackerCss, 'flex: 1 1 auto;', 'Form tạo dự án phải giãn đến đáy Gantt');
    includes(trackerCss, '> .tracker-primary-btn {\n        margin-top: auto;', 'Nút Thêm dự án phải được neo vào đáy form');
    includes(trackerCss, '@media (min-width: 1451px) and (min-height: 850px)', 'Desktop rộng phải có quy tắc nhịp dọc riêng');
    assert.match(
        trackerCss,
        /@media \(min-width: 1451px\) and \(min-height: 850px\)[\s\S]*?\.tracker-side-nav\s*\{\s*gap:\s*6px;/,
        'Menu trái desktop rộng phải dùng nhịp 6px, không được giãn thưa 10px'
    );
    assert.match(
        trackerCss,
        /@media \(min-width: 1201px\) and \(max-height: 950px\)[\s\S]*?\.tracker-create-fields\s*\{\s*gap:\s*6px;/,
        'Các hàng của form tạo dự án phải có nhịp 6px dễ đọc'
    );
    includes(trackerCss, 'padding: 0 6px;', 'Bảng tiến độ phải bỏ đệm dọc làm cắt hàng cuối');
    includes(trackerCss, '.tracker-chart-progress-table tr > :last-child,', 'Cột cuối của bảng tiến độ phải dùng mép section thay vì vẽ thêm line bên phải');
    includes(trackerCss, '.tracker-chart-progress-table tbody tr:last-child > *,', 'Hàng cuối của bảng tiến độ phải dùng mép section thay vì vẽ thêm line bên dưới');
    assert.equal(trackerCss.includes('align-content: space-between;'), false, 'Các trường tạo dự án không được bị kéo giãn theo chiều cao trang chi tiết');
    includes(trackerCss, '@media (min-width: 1201px) and (max-width: 1600px)', 'Laptop 14–16 inch phải có breakpoint riêng cho biểu đồ');
    includes(trackerCss, 'min-height: calc(100vh - 65px);', 'Khung laptop phải tăng chiều cao theo dashboard nhưng không thấp hơn viewport');
    includes(trackerCss, 'grid-template-areas:\n                    "main side"\n                    "gantt gantt";', 'Laptop phải giữ ma trận và thẻ phụ trên cùng một hàng, Gantt ở hàng riêng');
    includes(trackerCss, 'grid-template-columns: minmax(0, 1fr) minmax(250px, 300px);', 'Cột thẻ phụ trên laptop phải co theo section, không đẩy layout tràn ngang');
    includes(trackerCss, 'grid-template-rows: minmax(328px, 1fr) 320px;', 'Laptop phải dành chiều cao cân bằng cho hàng tổng quan và Gantt');
    includes(trackerCss, 'grid-template-columns: 96px minmax(0, 1fr);', 'Điểm nghẽn trên laptop phải co cột biểu đồ và giữ danh sách trong khung');
    includes(trackerCss, 'overflow: hidden;', 'Layout tổng quan phải cắt nội dung tại hai mép section');
    includes(trackerCss, '@media (min-width: 1201px) and (max-height: 950px)', 'Form tạo dự án phải có chế độ compact theo chiều cao desktop');
    includes(trackerCss, '.app-container-tracker > .tracker-sidebar > .tracker-create-panel {', 'Form tạo dự án phải liền mạch với sidebar');
    includes(trackerCss, 'background: transparent;', 'Form tạo dự án không được giữ nền thẻ lồng nhau');
    includes(trackerCss, 'box-shadow: none;', 'Form tạo dự án không được giữ bóng thẻ lồng nhau');
    includes(trackerCss, '.app-container-tracker .tracker-create-panel .tracker-filter-select,', 'Chế độ compact phải giới hạn đúng trong form tạo dự án');
    includes(trackerCss, 'height: 32px;', 'Ô nhập của form tạo dự án phải được nén chiều cao trên màn hình thấp');
    includes(trackerCss, 'height: 34px;', 'Nút thêm dự án phải được nén chiều cao trên màn hình thấp');
    includes(trackerCss, '@media (min-width: 1201px) and (max-height: 820px)', 'Laptop 1366 × 768 phải có mức compact tăng cường');
    includes(trackerCss, 'height: 30px;', 'Ô nhập trên laptop thấp phải đủ gọn để không cần cuộn form');
    includes(mobileCss, '.tracker-personal-kpi-grid', 'Dashboard cá nhân thiếu bố cục KPI mobile');
    includes(mobileCss, 'grid-template-columns: repeat(2, minmax(0, 1fr));', 'KPI cá nhân trên mobile phải chia hai cột');

    for (const tab of ['overview', 'documents', 'revisions', 'correspondence']) {
        includes(tracker, `{ id: '${tab}'`, `Thiếu tab đầu việc ${tab}`);
    }
    assert.equal(tracker.includes("{ id: 'input'"), false, 'Đầu vào không được chiếm một tab chính riêng');
    assert.equal(tracker.includes("{ id: 'result'"), false, 'Kết quả không được chiếm một tab chính riêng');
    includes(tracker, 'pwi-document-switch', 'Tab Hồ sơ phải có bộ chuyển gọn Đầu vào/Kết quả');
    includes(tracker, 'subscribeAllProjectWorkItems', 'Dashboard phải subscribe đầu việc toàn portfolio');
    assert.match(
        tracker,
        /projectWorkflowState\.subscriptionPending = false;\s*refreshProjectWorkflowView\(\);\s*\} catch \(error\)/,
        'Sau khi đăng ký đồng bộ hoàn tất phải render lại Công việc của tôi, kể cả snapshot đầu tiên đến đồng bộ.'
    );
    includes(tracker, 'discardProjectWorkItemDraftFiles(uploadResult.files)', 'Lỗi finalize phải dọn file nháp');
    includes(tracker, "|| projectStepIds[projectStepIds.length - 1]", 'Projection hoàn tất phải giữ tại bước cuối cùng của đúng lộ trình dự án');
    includes(core, 'customWorkflowSteps = normalizeCustomWorkflowSteps(project.customWorkflowSteps)', 'Dự án phải giữ định nghĩa thủ tục bổ sung của riêng từng dự án');
    includes(core, 'workflowStepIds: normalizeProjectWorkflowStepIds(project.workflowStepIds, customWorkflowSteps)', 'Dự án cũ phải tự nhận đủ 8 bước và dự án mới phải giữ cấu hình riêng');
    includes(tracker, 'function getProjectWorkflowStepIds(project)', 'Thiếu bộ lọc bước thủ tục riêng theo dự án');
    includes(tracker, 'function openProjectWorkflowStepsModal(projId)', 'Thiếu hộp thoại bổ sung đợt điều chỉnh thủ tục');
    includes(tracker, 'Tất cả dữ liệu đợt điều chỉnh cũ và bản gốc vẫn được bảo lưu nguyên vẹn.', 'UI phải giải thích rõ cơ chế bảo toàn dữ liệu');
    includes(tracker, "hasProjectWorkflowPermission('project.update', projectId)", 'Chỉ người có quyền sửa dự án tại đúng dự án mới được đổi lộ trình');
    includes(workflowCss, '.project-workflow-steps-dialog {', 'Hộp thoại lộ trình phải có style đồng bộ');
    includes(tracker, 'getStepActual: getDerivedProjectStepActual', 'Projection phải cung cấp ngày thực tế cho lịch');
    includes(tracker, 'const newId = generateUniqueProjectId()', 'Dự án mới phải dùng ID không tái sử dụng');
    includes(tracker, 'Bạn có thay đổi chưa lưu. Chuyển mục', 'Đổi tab phải cảnh báo draft chưa lưu');
    includes(tracker, 'Đầu việc cũ đã hoàn thành phải được migration trước khi giao người phụ trách', 'Không được giao legacy item hoàn thành trước migration');
    includes(tracker, 'payload.legacyComment = target.record.legacyComment', 'Giao legacy item phải giữ ghi chú cũ');
    includes(workItemAssignmentsBackend, 'status: "not_started"', 'Máy chủ chỉ được tạo đầu việc ở trạng thái chưa bắt đầu');
    assert.equal(sync.includes('input.initialStatus'), false, 'Client không được điều khiển trạng thái khởi tạo đầu việc');
    includes(sync, 'async function startWorkItem(', 'Cloud Store phải có transition bắt đầu revision');
    includes(tracker, 'function getProjectWorkItemRevisionCycle(', 'UI phải dùng một helper duy nhất để diễn giải vòng đời revision');
    includes(tracker, "{ id: 'revisions', label: 'Check-in',", 'Tab Phiên bản phải được đổi nhãn thành Check-in');
    includes(tracker, 'function getProjectWorkItemCheckInLabel(', 'Tab Check-in phải có một formatter revision dùng chung.');
    includes(tracker, "'workflow.checkInRevision'", 'Tab Check-in phải dùng nhãn revision cố định thay vì ghép nhãn delegated.');
    includes(tracker, "'workflow.confirmCheckIn'", 'Check-in nhanh phải xác nhận inline bằng mẫu i18n theo đúng revision.');
    includes(tracker, '{ revision: revisionLabel }', 'Check-in nhanh phải truyền revision hiện hành vào mẫu xác nhận.');
    includes(tracker, "hasProjectWorkflowPermission('work_item.check_in_any', record?.projectId)", 'Moderator phải dùng quyền check-in thay theo đúng dự án thay vì kiểm tra role cứng');
    includes(tracker, 'renderProjectWorkItemDelegatedCheckInNotice', 'UI phải cảnh báo khi check-in thay người phụ trách');
    assert.equal(tracker.includes('pwi-revision-form-details'), false, 'Form Check-in phải hiển thị trực tiếp, không dùng disclosure thu gọn');
    includes(workflowCss, '.pwi-current-revision:not([open]) { gap: 0; }', 'Trạng thái thu gọn không được giữ khoảng trống của nội dung đã ẩn');
    const currentRevisionFocusRule = getCssRuleBody(workflowCss, '.pwi-current-revision-main:focus-visible');
    includes(currentRevisionFocusRule, 'outline: var(--focus-outline);', 'Hàng Revision hiện hành phải dùng token focus có thật của DLegal');
    assert.equal(currentRevisionFocusRule.includes('--focus-ring'), false, 'Không được tham chiếu token focus không tồn tại');
    includes(tracker, 'Bỏ chọn tất cả', 'Picker người phụ trách phải cho phép bỏ toàn bộ phân công');
    includes(tracker, 'PROJECT_ASSIGNABLE_MEMBERS_TTL_MS', 'Danh sách người phụ trách không được cache vô thời hạn');
    includes(tracker, 'refreshProjectAssignmentAccessAfterError', 'Lỗi phân công phải làm mới quyền và danh sách thành viên');
    includes(tracker, '{ renderDrawer: false }', 'Xung đột check-in phải làm mới metadata mà vẫn giữ form đang nhập');
    includes(sync, "quick_no_change", 'Check-in nhanh phải có mode nghiệp vụ riêng');
    includes(sync, '{ maximum: 10 }', 'Revision phải cho phép tối đa mười tệp theo giới hạn Check-in');
    includes(sync, '100 * 1024 * 1024', 'Client phải giới hạn tổng dung lượng tệp của revision ở 100 MB');
    includes(tracker, "mode: 'quick_no_change'", 'UI check-in nhanh phải gửi đúng mode nghiệp vụ');
    includes(tracker, 'actualCompletionDate: formatDateInputValue(getLocalToday())', 'Check-in nhanh phải lưu ngày hoàn thành thực tế để revision có đủ thông tin tiến độ.');
    includes(
        `${tracker}\n${sync}`,
        'Check-in nhanh, không có nội dung hoặc tệp thay đổi.',
        'UI phải diễn giải đúng ghi chú check-in nhanh'
    );
    includes(sync, 'Hoàn thành nhanh, không có nội dung hoặc tệp thay đổi.', 'Wire value cũ phải được giữ để rollout tương thích');
    includes(
        sources['functions/src/work-item-checkins.js'],
        'workItemRequiresFinalResult(current) ? "awaiting_result" : "completed"',
        'Backend check-in phải phân biệt chờ kết quả và hoàn thành'
    );
    includes(tracker, "'2:submission'", 'Policy phải khóa đầu việc quy hoạch chờ kết quả');
    includes(tracker, "'3:infra_submission'", 'Policy phải khóa đầu việc đấu nối chờ kết quả');
    includes(tracker, 'setProjectWorkItemAssignmentBusy(true)', 'Giao việc phải khóa drawer để tránh tranh chấp với check-in');
    includes(tracker, "closeProjectWorkItemDrawer({ force: true, restoreFocus: false })", 'Mất quyền phải đóng drawer mà không hỏi lại');
    assert.equal(tracker.includes('trackerProjectActiveStepLabel'), false, 'Header chi tiết chỉ hiển thị tên dự án, không lặp giai đoạn hiện tại');
    includes(tracker, "mountProjectDetailInformationPanel(project, detailView.querySelector('#projectDetailInformationPanel'))", 'Lịch dự án phải làm mới theo đầu việc realtime trong section thông tin chung.');
    includes(tracker, 'formatProjectWorkflowDate(dateOnly)', 'Ngày văn bản dạng date-only không được hiển thị giờ giả');
    includes(tracker, 'Phản hồi:', 'Thẻ văn bản phải hiển thị liên kết văn bản phản hồi');
    includes(tracker, 'Liên quan:', 'Thẻ văn bản phải hiển thị revision liên quan');
    includes(tracker, 'data-work-item-id=', 'Nút tải file không được nhận raw Storage path');
    includes(tracker, '<table class="pwi-work-table ', 'Danh sách đầu việc phải dùng bảng semantic riêng theo cột');
    includes(tracker, '<thead>', 'Bảng đầu việc phải có hàng tiêu đề semantic');
    includes(tracker, 'Căn cứ & biểu mẫu', 'Tổng quan đầu việc phải gom căn cứ và biểu mẫu vào một mục');
    includes(tracker, 'pwi-disclosure', 'Các nội dung phụ của đầu việc phải dùng disclosure thu gọn');
    includes(workflowCss, '.pwi-work-table-wrap', 'CSS thiếu vùng cuộn an toàn cho bảng đầu việc');
    includes(
        getCssRuleBody(workflowCss, '.pwi-work-table-wrap'),
        'scrollbar-gutter: auto;',
        'Bảng không được chừa dải scrollbar cố định làm mép phải lệch mép trái'
    );
    includes(workflowCss, '.pwi-work-table', 'CSS thiếu layout bảng đầu việc');
    includes(workflowCss, '.pwi-mobile-work-cards', 'Mobile checklist phải có vùng card dọc riêng, không ép bảng rộng 1080px');
    includes(workflowCss, '.pwi-work-card-meta', 'Card mobile phải có vùng metadata dọc cho trạng thái, revision, người phụ trách và deadline');
    const narrowCardLayoutStart = workflowCss.indexOf('@container pwi-work-list (max-width: 1059px)');
    const mobileLayoutStart = workflowCss.indexOf('@media (max-width: 680px)', narrowCardLayoutStart);
    const narrowCardLayout = workflowCss.slice(narrowCardLayoutStart, mobileLayoutStart > narrowCardLayoutStart ? mobileLayoutStart : undefined);
    assert.match(
        narrowCardLayout,
        /\.pwi-work-card-meta \{[^}]*grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\);/,
        'Card ở panel hẹp phải xếp Trạng thái/Revision và Người phụ trách/Deadline thành hai cặp cùng hàng'
    );
    const workTableWrapRule = getCssRuleBody(workflowCss, '.pwi-work-table-wrap');
    assert.match(workTableWrapRule, /overscroll-behavior-x:\s*contain\s*;/, 'Vùng cuộn bảng phải cô lập cuộn ngang trên màn hình cảm ứng');
    assert.match(workTableWrapRule, /-webkit-overflow-scrolling:\s*touch\s*;/, 'Bảng mobile phải hỗ trợ vuốt ngang mượt');
    includes(workflowCss, '.pwi-disclosure', 'CSS thiếu disclosure dùng chung trong drawer đầu việc');
    includes(workflowCss, '.pwi-document-switch', 'CSS thiếu bộ chuyển Đầu vào/Kết quả');
    assert.match(getCssRuleBody(workflowCss, '.pwi-document-switch'), /border-bottom:\s*1px solid var\(--panel-border\)/, 'Tab Đầu vào/Kết quả phải dùng đường gạch chân chung');
    assert.match(getCssRuleBody(workflowCss, '.pwi-document-switch-button.is-active'), /border-bottom-color:\s*var\(--accent-blue\)/, 'Tab Đầu vào/Kết quả đang chọn phải dùng gạch chân xanh');
    assert.match(getCssRuleBody(directoryCss, '.internal-data-subtabs'), /border-bottom:\s*1px solid var\(--panel-border\)/, 'Tab Dữ liệu nội bộ phải dùng đường gạch chân chung');
    assert.match(getCssRuleBody(directoryCss, '.internal-data-subtab.is-active'), /border-bottom-color:\s*var\(--accent-blue\)/, 'Tab Dữ liệu nội bộ đang chọn phải dùng gạch chân xanh');
    includes(workflowCss, '.pwi-result-link', 'CSS thiếu liên kết kết quả trong bảng');
    assert.equal(
        getCssRuleBody(workflowCss, '.pwi-result-link').includes('font: inherit;'),
        false,
        'Liên kết kết quả không được ghi đè cỡ chữ chuẩn của badge trạng thái'
    );
    includes(workflowCss, '.pwi-result-next-step', 'CSS thiếu bước tiếp theo gọn sau khi check-in');
    includes(workflowCss, '.pwi-sharepoint-link', 'CSS thiếu thẻ Link SharePoint đồng bộ trong hồ sơ đầu việc');
    includes(tracker, 'rel="noopener noreferrer external"', 'Link SharePoint phải mở tab mới với quan hệ liên kết an toàn');
    includes(tracker, 'referrerpolicy="no-referrer"', 'Link SharePoint không được gửi URL nội bộ qua Referer');
    includes(workItemDocumentsBackend, '"sharePointUrl"', 'Backend phải đưa Link SharePoint vào allowlist hồ sơ');
    includes(workItemDocumentsBackend, 'parsed.protocol !== "https:"', 'Backend phải chặn Link SharePoint không dùng HTTPS');
    includes(workItemDocumentsBackend, 'hostname.endsWith(".sharepoint.com")', 'Backend phải chặn tên miền giả mạo SharePoint');
    includes(tracker, "INHERIT: 'follow_procedure'", 'Wire mode Theo thủ tục phải khớp backend');
    includes(tracker, "RELATIVE: 'follow_schedule'", 'Wire mode Theo tiến độ phải khớp backend');
    includes(tracker, 'scheduleMode: target.mode', 'Payload deadline phải gửi đúng scheduleMode');
    includes(tracker, 'hydrateProjectWorkItemSchedule(', 'UI phải hydrate canonical deadline sau reload');
    includes(workflowCss, '.pwi-deadline-display', 'CSS thiếu hiển thị deadline hai dòng gọn');
    const compactColumnSelector = [
        '.pwi-work-col-status',
        '.pwi-work-col-revision'
    ].join(',\n');
    includes(
        getCssRuleBody(workflowCss, compactColumnSelector),
        'width: 112px;',
        'Hai cột Trạng thái và Revision phải có cùng độ rộng'
    );
    const deadlineActionColumnSelector = [
        '.pwi-work-col-deadline',
        '.pwi-work-col-action'
    ].join(',\n');
    includes(
        getCssRuleBody(workflowCss, deadlineActionColumnSelector),
        'width: 125px;',
        'Hai cột Deadline và Action phải có cùng độ rộng 125px'
    );
    const lockedCompactCellSelector = [
        '.pwi-work-table:not(.is-delete-mode) thead th:nth-child(4)',
        '.pwi-work-table:not(.is-delete-mode) thead th:nth-child(5)',
        '.pwi-work-table:not(.is-delete-mode) tbody td:nth-child(4)',
        '.pwi-work-table:not(.is-delete-mode) tbody td:nth-child(5)',
        '.pwi-work-table.is-delete-mode thead th:nth-child(5)',
        '.pwi-work-table.is-delete-mode thead th:nth-child(6)',
        '.pwi-work-table.is-delete-mode tbody td:nth-child(5)',
        '.pwi-work-table.is-delete-mode tbody td:nth-child(6)'
    ].join(',\n');
    const lockedCompactCellRule = getCssRuleBody(workflowCss, lockedCompactCellSelector);
    assert.match(lockedCompactCellRule, /width:\s*112px\s*;/, 'Hai cột Trạng thái và Revision phải khóa chiều rộng 112px');
    assert.match(lockedCompactCellRule, /min-width:\s*112px\s*;/, 'Hai cột Trạng thái và Revision không được co hẹp khác nhau');
    assert.match(lockedCompactCellRule, /max-width:\s*112px\s*;/, 'Hai cột Trạng thái và Revision không được giãn rộng khác nhau');
    const lockedDeadlineActionCellSelector = [
        '.pwi-work-table:not(.is-delete-mode) thead th:nth-child(6)',
        '.pwi-work-table:not(.is-delete-mode) thead th:nth-child(7)',
        '.pwi-work-table:not(.is-delete-mode) tbody td:nth-child(6)',
        '.pwi-work-table:not(.is-delete-mode) tbody td:nth-child(7)',
        '.pwi-work-table.is-delete-mode thead th:nth-child(7)',
        '.pwi-work-table.is-delete-mode thead th:nth-child(8)',
        '.pwi-work-table.is-delete-mode tbody td:nth-child(7)',
        '.pwi-work-table.is-delete-mode tbody td:nth-child(8)'
    ].join(',\n');
    const lockedDeadlineActionCellRule = getCssRuleBody(workflowCss, lockedDeadlineActionCellSelector);
    assert.match(lockedDeadlineActionCellRule, /width:\s*125px\s*;/, 'Hai cột Deadline và Action phải khóa chiều rộng 125px');
    includes(tracker, "isDeleteMode ? 'is-delete-mode' : ''", 'Bảng phải đánh dấu trạng thái có cột chọn để CSS dịch đúng vị trí cột');
    const actionColumnRule = getCssRuleBody(workflowCss, '.pwi-work-col-action');
    assert.match(actionColumnRule, /width:\s*125px\s*;/, 'Cột thao tác phải bằng cột Deadline');
    includes(tracker, 'pwi-work-row--has-comment', 'Đầu việc có Comment phải dùng cùng một hàng tích hợp');
    assert.equal(
        tracker.includes('class="pwi-work-comment-row'),
        false,
        'Comment không được tạo hàng phụ gây khoảng trống dưới các cột còn lại'
    );
    includes(tracker, 'window.dLegalProjectSync?.saveComment', 'Comment phải dùng cập nhật nguyên tử riêng');
    includes(sync, "call('saveProjectComment'", 'Cloud Store phải gọi RPC Comment riêng');
    includes(authRpc, '"saveProjectComment"', 'Auth RPC thiếu action lưu Comment nguyên tử');
    const deadlineEditorRule = getCssRuleBody(workflowCss, '.pwi-deadline-editor');
    includes(deadlineEditorRule, 'grid-template-columns: minmax(0, 1fr);', 'Trình sửa deadline chỉ được có một trường ngày gọn');
    includes(deadlineEditorRule, 'min-height: 30px;', 'Trình sửa deadline phải giữ chiều cao ổn định khi bật sửa lịch');
    const tableCellRule = getCssRuleBody(workflowCss, '.pwi-work-table tbody td,\n.pwi-work-table tbody th');
    includes(tableCellRule, 'height: 58px;', 'Hàng đầu việc phải giữ chiều cao nền ổn định khi bật sửa lịch');
    assert.equal(tableCellRule.includes('border-bottom:'), false, 'Không được chia đường ngang thành từng đoạn theo ô');
    const workRowRule = getCssRuleBody(workflowCss, '.pwi-work-row');
    assert.match(workRowRule, /border-bottom:\s*1px\s+solid\s+/, 'Đường phân cách phải chạy xuyên suốt toàn bộ hàng');
    includes(tracker, 'class="pwi-work-action-cell"', 'Bảng phải có cột thao tác rõ ràng cho check-in nhanh');
    includes(tracker, 'openProjectWorkItemQuickCheckIn(', 'Nút check-in nhanh tại bảng phải mở thẳng bước xác nhận');
    includes(tracker, 'openQuickCheckIn: true', 'Mở từ bảng phải hiển thị ngay phần xác nhận check-in nhanh');
    includes(tracker, 'data-pwi-quick-confirm', 'Phần xác nhận check-in nhanh phải có điểm focus rõ ràng');
    assert.equal(
        tracker.includes("new Date().toISOString().slice(0, 10)"),
        false,
        'Ngày hoàn thành mặc định phải dùng ngày địa phương, không được lệch một ngày vào đầu buổi sáng Việt Nam'
    );
    includes(tracker, 'formatDateInputValue(getLocalToday())', 'Ngày hoàn thành mặc định phải dùng helper ngày địa phương chung');
    assert.equal(tracker.includes('trackerProjectStatusBadge'), false, 'Tiêu đề chi tiết dự án không được lặp badge Đúng hạn/Cảnh báo/Trễ hạn');
    const overviewMetaRule = getCssRuleBody(workflowCss, '.pwi-overview-meta');
    includes(overviewMetaRule, 'grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.4fr) minmax(0, 1.2fr);', 'Thanh tóm tắt phải dành đủ chiều rộng để giữ ba nhóm trên một hàng');
    const overviewMetaItemRule = getCssRuleBody(workflowCss, '.pwi-overview-meta > div');
    includes(overviewMetaItemRule, 'gap: 6px;', 'Thanh tóm tắt phải dùng khoảng cách gọn trên một hàng');
    includes(overviewMetaItemRule, 'padding: 8px;', 'Thanh tóm tắt phải dùng padding gọn trên một hàng');
    includes(getCssRuleBody(workflowCss, '.pwi-overview-meta dt'), 'white-space: nowrap;', 'Nhãn tóm tắt không được xuống dòng ở desktop');
    includes(getCssRuleBody(workflowCss, '.pwi-overview-meta dd'), 'white-space: nowrap;', 'Giá trị tóm tắt không được xuống dòng ở desktop');
    includes(workflowCss, '.pwi-overview-meta dd { max-width: 100%; overflow-wrap: anywhere; text-align: left; white-space: normal; }', 'Mobile phải trả lại khả năng xuống dòng an toàn cho thanh tóm tắt');
    includes(tracker, "window.matchMedia?.('(prefers-reduced-motion: reduce)')", 'Cuộn tới kết quả phải tôn trọng tùy chọn giảm chuyển động');
    assert.equal(workflowCss.includes('.pwi-tab span { display: none; }'), false, 'Mobile phải giữ nhãn của cả bốn tab để người dùng không phải đoán icon');
    includes(workflowCss, '.pwi-tab { min-width: max-content;', 'Bốn tab mobile phải cuộn ngang an toàn và giữ đủ nhãn');
    includes(workflowCss, '@container compliance-roadmap (max-width: 1180px)', 'Layout phải xếp dọc sớm để bảng có đủ chiều rộng');
    const equalWidthControlSelector = [
        '.pwi-work-assignee-cell > .pwi-assignee',
        '.pwi-work-status-cell > .pwi-status-badge',
        '.pwi-work-revision-cell > .pwi-revision-badge'
    ].join(',\n');
    const equalWidthControlRule = getCssRuleBody(workflowCss, equalWidthControlSelector);
    assert.match(equalWidthControlRule, /width:\s*100%\s*;/, 'Thẻ trong cùng cột phải dùng toàn bộ độ rộng khả dụng');
    assert.match(equalWidthControlRule, /box-sizing:\s*border-box\s*;/, 'Độ rộng thẻ phải bao gồm padding và border');
    const equalHeightControlSelector = [
        '.pwi-work-assignee-cell > .pwi-assignee',
        '.pwi-work-status-cell > .pwi-status-badge',
        '.pwi-work-revision-cell > .pwi-revision-badge'
    ].join(',\n');
    const equalHeightControlRule = getCssRuleBody(workflowCss, equalHeightControlSelector);
    assert.match(equalHeightControlRule, /height:\s*30px\s*;/, 'Điều khiển trong ba cột phải cao bằng nhau');
    assert.match(equalHeightControlRule, /min-height:\s*30px\s*;/, 'Chiều cao điều khiển không được co theo nội dung');
    const avatarOnlyAssigneeRule = getCssRuleBody(workflowCss, '.pwi-work-assignee-cell > .pwi-assignee.pwi-assignee--avatar-only');
    assert.match(avatarOnlyAssigneeRule, /height:\s*41px\s*;/, 'Nút avatar phải đủ cao cho hình tròn 37px và padding dọc.');
    assert.match(avatarOnlyAssigneeRule, /min-height:\s*41px\s*;/, 'Avatar không được co về chiều cao badge 30px.');
    assert.doesNotMatch(avatarOnlyAssigneeRule, /overflow:\s*visible\s*;/, 'Avatar không được tràn ngang sang cột Trạng thái khi có nhiều người phụ trách.');
    const workListShellRule = getCssRuleBody(workflowCss, '.pending-docs-panel.compliance-detail-docs');
    assert.match(workListShellRule, /flex:\s*1\s+1\s+auto\s*;/, 'Khung danh sách phải phủ phần chiều cao còn lại của section');
    assert.match(workListShellRule, /margin:\s*0\s*;/, 'Khung danh sách không được có lề thụt ngoài');
    assert.match(workListShellRule, /border-radius:\s*0\s*;/, 'Khung danh sách không được tạo card lồng bo góc');
    assert.match(workListShellRule, /overflow:\s*hidden\s*;/, 'Khung danh sách phải cắt nội dung theo bo góc');
    assert.match(workListShellRule, /box-shadow:\s*none\s*;/, 'Khung danh sách không được tạo bóng card lồng');
    const workTableShellRule = getCssRuleBody(workflowCss, '.pwi-work-table-wrap.compliance-detail-checklist');
    assert.match(workTableShellRule, /flex:\s*1\s+1\s+auto\s*;/, 'Bảng con phải phủ toàn bộ section chi tiết');
    assert.match(workTableShellRule, /border:\s*none\s*;/, 'Bảng con không được tạo viền kép');
    assert.match(workTableShellRule, /border-radius:\s*0\s*;/, 'Bảng con không được tạo bo góc kép');
    const workTableRule = getCssRuleBody(workflowCss, '.pwi-work-table');
    assert.match(workTableRule, /border-collapse:\s*collapse\s*;/, 'Bảng đầu việc phải dùng cấu trúc đường kẻ như Thư viện văn bản');
    assert.match(workTableRule, /font-size:\s*var\(--font-size-base\)\s*;/, 'Bảng đầu việc phải dùng cỡ chữ nội dung đồng bộ Thư viện văn bản');
    assert.match(workTableRule, /line-height:\s*var\(--line-height-body\)\s*;/, 'Bảng đầu việc phải dùng nhịp dòng đồng bộ Thư viện văn bản');
    const workTableHeadRule = getCssRuleBody(workflowCss, '.pwi-work-table thead th');
    assert.match(workTableHeadRule, /border-right:\s*1px\s+solid\s+var\(--panel-border\)\s*;/, 'Header bảng đầu việc phải phân cột rõ như Thư viện văn bản');
    assert.match(workTableHeadRule, /font-size:\s*var\(--font-size-sm\)\s*;/, 'Header bảng đầu việc phải dùng typography chuẩn 12px');
    assert.match(workTableHeadRule, /letter-spacing:\s*var\(--tracking-normal\)\s*;/, 'Header bảng đầu việc không được giãn chữ khác Thư viện văn bản');
    assert.match(workTableHeadRule, /text-align:\s*center\s*;/, 'Tất cả tiêu đề bảng đầu việc phải canh giữa cột');
    assert.match(workTableHeadRule, /text-transform:\s*none\s*;/, 'Header bảng đầu việc phải giữ nguyên nhãn');
    includes(workflowCss, '[data-theme="light"] .pwi-work-table tbody tr:nth-child(even)', 'Bảng đầu việc phải có nền xen kẽ đồng bộ Thư viện văn bản');
    includes(workflowCss, '[data-theme="light"] .pwi-work-table tbody .pwi-work-row:hover', 'Bảng đầu việc phải có trạng thái hover đồng bộ Thư viện văn bản');
    includes(tracker, 'getProjectWorkItemDocumentClassification(', 'Submit phải chuẩn hóa hai trục Mục đích và Luân chuyển độc lập');
    includes(app, 'Dự án đã xóa', 'Thiếu giao diện tra cứu dự án đã xóa');
    includes(
        tracker,
        'syncDeletedProjectsAccessUI();',
        'Giao diện dự án đã xóa phải đồng bộ quyền ngay khi tracker khởi tạo'
    );
    includes(
        tracker,
        "window.addEventListener('dlegal:project-access'",
        'Giao diện dự án đã xóa phải tiếp tục theo dõi thay đổi quyền'
    );
    includes(app, 'id="deletedProjectsSelectAll"', 'Danh sách đã xóa phải cho phép chọn tất cả dự án đã tải');
    includes(app, 'id="deletedProjectsPermanentDelete"', 'Danh sách đã xóa thiếu nút Xóa vĩnh viễn');
    includes(app, 'id="permanentDeleteProjectsModal"', 'Thiếu hộp thoại xác nhận xóa vĩnh viễn');
    includes(app, 'XÓA VĨNH VIỄN', 'Xác nhận phải nêu rõ thao tác không thể khôi phục');
    assert.equal(/onclick="[^"]*toggleChecklistItem\(/.test(tracker), false, 'Không được render checkbox hoàn thành legacy');

    includes(directory, 'Đối tác &amp; cơ quan', 'Thiếu tab danh bạ nội bộ');
    includes(directory, '<span>Biểu mẫu</span>', 'Tab tài nguyên nội bộ phải chỉ còn Biểu mẫu');
    includes(app, 'id="internalStageFilter"', 'Biểu mẫu nội bộ phải có bộ lọc theo thủ tục');
    includes(directory, 'function groupInternalTemplatesByStage(templates)', 'Biểu mẫu phải được chia theo từng thủ tục');
    includes(directory, 'internal-procedure-group', 'Mỗi thủ tục phải có một khối biểu mẫu riêng');
    includes(directory, 'internal-procedure-count', 'Mỗi thủ tục phải hiển thị số biểu mẫu');
    assert.equal(getInternalTemplateSourceLabel('Thông tư 43/2025/TT-BXD'), 'TT 43/2025/TT-BXD', 'Nguồn Thông tư trên thẻ phải được viết tắt thành TT');
    assert.equal(getInternalTemplateSourceLabel('Nghị định 217/2026/NĐ-CP'), 'NĐ 217/2026/NĐ-CP', 'Nguồn Nghị định trên thẻ phải được viết tắt thành NĐ');
    assert.equal(getInternalTemplateSourceLabel('Văn bản khác'), 'Văn bản khác', 'Nguồn văn bản khác không được viết tắt nhầm');
    includes(directory, 'getInternalTemplateSourceLabel(template.source)', 'Renderer thẻ biểu mẫu phải dùng nhãn nguồn rút gọn');
    includes(libraryCss, '.internal-procedure-head', 'Khối thủ tục phải có tiêu đề phân tách rõ');
    const templatePanelRule = getCssRuleBody(libraryCss, '.internal-template-panel');
    assert.match(templatePanelRule, /border:\s*0\s*;/, 'Danh mục biểu mẫu không được thêm một khung thẻ bao ngoài');
    assert.match(templatePanelRule, /background:\s*transparent\s*;/, 'Nền của danh mục biểu mẫu phải phẳng, không tạo lớp thẻ lồng');
    const procedureGroupRule = getCssRuleBody(libraryCss, '.internal-procedure-group');
    assert.match(procedureGroupRule, /border:\s*0\s*;/, 'Nhóm thủ tục chỉ là dải phân cách, không phải thẻ lồng');
    assert.match(procedureGroupRule, /background:\s*transparent\s*;/, 'Nhóm thủ tục không được tạo lớp nền lồng');
    const timelineStatusRule = getCssRuleBody(libraryCss, '.compliance-timeline-status');
    includes(timelineStatusRule, 'font-size: var(--font-size-xs)', 'Nhãn trạng thái bước phải dùng cỡ chữ tối thiểu 11px');
    const templateGridRule = getCssRuleBody(libraryCss, '.internal-template-grid');
    assert.match(templateGridRule, /grid-template-columns:\s*repeat\(5,\s*minmax\(0,\s*1fr\)\)\s*;/, 'Lưới biểu mẫu desktop phải hiển thị 5 thẻ mỗi hàng');
    assert.match(templateGridRule, /gap:\s*12px\s*;/, 'Khoảng cách lưới biểu mẫu phải đồng bộ thẻ danh mục');
    const templateCardRule = getCssRuleBody(libraryCss, '.internal-template-card');
    assert.match(templateCardRule, /height:\s*154px\s*;/, 'Thẻ biểu mẫu phải có chiều cao đồng nhất');
    assert.match(templateCardRule, /box-shadow:\s*0 4px 12px rgba\(9, 30, 66, 0\.08\)\s*;/, 'Thẻ biểu mẫu phải dùng đổ bóng đồng bộ thẻ danh mục');
    assert.match(templateCardRule, /background:\s*#ffffff\s*;/, 'Thẻ biểu mẫu phải dùng nền trắng đồng bộ thẻ danh mục');
    assert.match(getCssRuleBody(libraryCss, '.internal-template-meta'), /border-bottom:\s*1px solid/, 'Nhãn biểu mẫu phải có line phân vùng như thẻ danh mục');
    assert.match(templateCardRule + getCssRuleBody(libraryCss, '.internal-template-card h4'), /border-bottom:\s*1px solid/, 'Tiêu đề biểu mẫu phải có line phân vùng trước nhóm thao tác');
    const templateBodyRule = getCssRuleBody(libraryCss, '.internal-template-body');
    assert.match(templateBodyRule, /width:\s*100%\s*;/, 'Nội dung biểu mẫu phải sử dụng gần toàn bộ chiều ngang thẻ');
    assert.match(templateBodyRule, /height:\s*100%\s*;/, 'Nội dung biểu mẫu phải lấp đầy chiều cao thẻ');
    assert.match(templateBodyRule, /grid-template-rows:\s*auto\s+minmax\(0,\s*1fr\)\s+auto\s*;/, 'Nội dung thẻ phải phân bố đều theo ba lớp');
    const templateActionsRule = getCssRuleBody(libraryCss, '.internal-template-actions');
    assert.match(templateActionsRule, /padding-top:\s*var\(--space-2\)\s*;/, 'Nhóm nút biểu mẫu phải có khoảng đệm sau line phân vùng');
    assert.doesNotMatch(libraryCss, /internal-template-grid--count-\d/, 'Chiều rộng thẻ biểu mẫu phải đồng nhất giữa các thủ tục');
    assert.doesNotMatch(directory, /internal-template-grid--count-\$\{/, 'Không được kéo dãn thẻ theo số biểu mẫu của từng thủ tục');
    assert.doesNotMatch(directory, /internal-template-icon/, 'Không hiển thị biểu tượng ở đầu thẻ biểu mẫu');
    const templateMetaRule = getCssRuleBody(libraryCss, '.internal-template-meta');
    assert.match(templateMetaRule, /flex-wrap:\s*nowrap\s*;/, 'Loại, phụ lục và nguồn phải nằm cùng một hàng');
    includes(libraryCss, '@media (max-width: 1500px)', 'Lưới biểu mẫu phải giảm cột theo kích thước màn hình');
    includes(libraryCss, '@media (max-width: 560px)', 'Lưới biểu mẫu phải về một cột trên màn hình điện thoại hẹp');
    const groupedTemplates = groupInternalTemplatesByStage(INTERNAL_TEMPLATE_FILES);
    assert.equal(groupedTemplates.length, INTERNAL_TEMPLATE_STAGE_ORDER.length, 'Phải tạo đủ nhóm thủ tục có biểu mẫu');
    assert.equal(
        groupedTemplates.flatMap(([, templates]) => templates).length,
        INTERNAL_TEMPLATE_FILES.length,
        'Chia nhóm không được làm mất hoặc lặp biểu mẫu'
    );
    groupedTemplates.forEach(([stage, templates], index) => {
        assert.equal(stage, INTERNAL_TEMPLATE_STAGE_ORDER[index], 'Nhóm thủ tục phải theo đúng thứ tự quy trình');
        assert.equal(templates.every(template => template.stage === stage), true, `Biểu mẫu bị lẫn sang thủ tục ${stage}`);
    });
    assert.equal(directory.includes('riskRegister'), false, 'Dữ liệu nội bộ không được phụ thuộc Sổ đăng ký rủi ro');
    includes(directory, 'const INTERNAL_MAX_CONTACTS = 10', 'UI phải giới hạn 10 liên hệ');
    includes(directory, 'const INTERNAL_MAX_ORGANIZATION_ATTACHMENTS = 10', 'UI phải giới hạn tệp hồ sơ năng lực');
    assert.equal(directory.includes('Dự án đang hợp tác') || directory.includes('Dự án đã tham gia'), true, 'Danh bạ phải hiển thị dự án liên kết tự động');
    includes(directory, 'Hồ sơ năng lực', 'Danh bạ phải có hồ sơ năng lực và tệp đính kèm');
    for (const organizationType of [
        'Cơ quan chính quyền',
        'Tư vấn thẩm tra',
        'Tư vấn thiết kế',
        'Khảo sát địa chất',
        'Tư vấn môi trường/ IRC/ ERC'
    ]) includes(directory, organizationType, `Danh mục tổ chức thiếu ${organizationType}`);
    assert.equal(directory.includes("partner: 'Đối tác'"), false, 'Danh mục tổ chức không được giữ loại Đối tác cũ');
    includes(directory, '<select id="internalOrganizationProvince"', 'Tỉnh/thành trong danh bạ phải là dropdown');
    assert.equal(directory.includes('<input type="text" id="internalOrganizationProvince"'), false, 'Tỉnh/thành không được là ô nhập tự do');
    includes(directory, 'setInternalOrganizationProvinceOptions', 'Dropdown Tỉnh/thành phải giữ được giá trị đã lưu');
    includes(directory, 'internal-directory-project-summary', 'Dự án liên kết phải là phần thông tin gọn trong hồ sơ năng lực');
    includes(directoryCss, 'grid-template-columns: repeat(6, minmax(0, 1fr));', 'Lưới tổ chức phải hỗ trợ hai hàng trường có tỷ lệ riêng');
    includes(directoryCss, '.internal-directory-field--organization-name', 'Tên tổ chức và Loại tổ chức phải cùng hàng');
    includes(directoryCss, '.internal-directory-field--organization-province', 'Tỉnh/thành và Địa chỉ phải cùng hàng');
    const organizationFormMarkup = directory.slice(
        directory.indexOf('<div class="internal-directory-form-grid">'),
        directory.indexOf('<section class="internal-directory-form-section internal-directory-form-section--capability">')
    );
    assert.ok(
        organizationFormMarkup.indexOf('internal-directory-field--organization-address')
        < organizationFormMarkup.indexOf('internal-directory-field--organization-province'),
        'Địa chỉ phải nằm trước Tỉnh/thành ở hàng thông tin thứ hai'
    );
    assert.equal(directory.includes('name="internalOrganizationProject"'), false, 'Không được tick dự án thủ công trong danh bạ');
    includes(directory, 'setProjectWorkItemDialogSuspended(true)', 'Modal danh bạ lồng nhau phải suspend dialog đầu việc');
    includes(directory, 'drawerGeneration === operationGeneration', 'Callback save không được đóng nhầm drawer mới');
    includes(directory, 'formMutationToken === operationToken', 'Callback cũ không được mở khóa drawer mới');
    includes(directory, 'createSavedCallback(savedOrganization)', 'Danh bạ phải trả tổ chức vừa tạo về biểu mẫu gọi');
    includes(tracker, 'onSaved: organization =>', 'Biểu mẫu đầu việc phải nhận tổ chức vừa thêm mới');
    includes(tracker, 'select.value = organizationId', 'Tổ chức vừa thêm phải được tự động chọn trong biểu mẫu');
    includes(tracker, 'if (opened === false)', 'Nút thêm mới phải báo rõ khi Danh bạ không thể mở');

    for (const method of [
        'subscribeAllProjectWorkItems', 'assignWorkItem', 'assignWorkItems', 'uploadWorkItemFile',
        'discardWorkItemDraftFiles', 'startWorkItem', 'checkInWorkItem', 'reopenWorkItem',
        'saveWorkItemDocument', 'loadWorkItemHistory', 'listAssignableMembers',
        'subscribeOrganizations', 'saveOrganization', 'archiveOrganization',
        'uploadOrganizationAttachment', 'getOrganizationAttachmentUrl'
    ]) includes(sync, method, `Cloud Store thiếu ${method}`);
    includes(sync, 'storageProjectPathSegment(input.projectId)', 'Upload phải dùng project ID Unicode/khoảng trắng an toàn');
    includes(sync, 'projectMarkerIdForProject(projectId)', 'Upload và đầu việc phải bind marker ASCII của dự án');
    includes(sync, "DLegalAuthClient.call('saveOrganization', input)", 'Cloud Store phải ghi danh bạ qua RPC tin cậy');
    includes(sync, "DLegalAuthClient.call('archiveOrganization', input)", 'Cloud Store phải archive danh bạ qua RPC tin cậy');
    includes(sync, "DLegalAuthClient.call('listAssignableMembers', {", 'Cloud Store phải lấy từng trang người được giao việc');
    includes(sync, "DLegalAuthClient.call('permanentlyDeleteProjects', input)", 'Xóa vĩnh viễn phải đi qua Auth RPC');
    includes(tracker, 'MAX_PERMANENT_DELETE_SELECTION = 25', 'UI phải giới hạn số dự án xóa vĩnh viễn mỗi lần');
    includes(tracker, 'Mỗi lần chỉ được chọn tối đa', 'UI phải thông báo rõ giới hạn chọn dự án');
    includes(sync, "DLegalAuthClient.call('saveProjects', {", 'Dữ liệu dự án phải ghi qua RPC tin cậy');
    includes(sync, "DLegalAuthClient.call('saveWorkItemDocument', { ...input, document })", 'Văn bản đầu việc phải ghi qua RPC tin cậy');
    includes(sync, "DLegalAuthClient.call('checkInWorkItem', {", 'Mọi check-in phải được backend xác minh và commit');
    assert.equal(
        sync.includes("transaction.set(revisionRef"),
        false,
        'Client không được tự tạo revision bằng descriptor tệp chưa được backend xác minh'
    );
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
    includes(workItemCheckinsBackend, 'finalizeStoredWorkItemFile({', 'Backend check-in phải xác minh object Storage thật');
    includes(workItemCheckinsBackend, 'discardUnreferencedFinalizedWorkItemFiles({', 'Check-in lỗi phải dùng cleanup có kiểm tra hồ sơ bất biến');
    includes(projectFilesBackend, 'if (!snapshot.exists)', 'Cleanup không được xóa khi request đồng thời còn có thể commit');
    includes(projectFilesBackend, 'referenced.has(storedFileIdentity(file))', 'Cleanup phải giữ tệp đã được hồ sơ bất biến tham chiếu');
    includes(workItemCheckinsBackend, 'workItemRequiresFinalResult(current) ? "awaiting_result" : "completed"', 'Backend phải giữ đầu việc cần kết quả ở trạng thái chờ');
    includes(tracker, 'purgeDeletedProjectsViewState();', 'Thu hồi quyền phải xóa lịch sử dự án khỏi state và DOM');
    includes(tracker, 'async function confirmPermanentDeleteProjects()', 'UI thiếu luồng xác nhận và gọi xóa vĩnh viễn');
    includes(tracker, "['owner', 'admin'].includes", 'UI xóa vĩnh viễn phải khóa theo vai trò Owner/Admin');
    includes(workItemDocumentsBackend, 'Tổ chức liên kết không tồn tại hoặc đã lưu trữ', 'Backend phải kiểm tra organization liên kết');
    includes(workItemDocumentsBackend, 'Văn bản được phản hồi không thuộc cùng đầu việc', 'Backend phải kiểm tra văn bản cùng đầu việc');
    includes(workItemDocumentsBackend, 'Revision liên kết không thuộc cùng đầu việc', 'Backend phải kiểm tra revision cùng đầu việc');
    includes(workItemDocumentsBackend, 'Kết quả cuối cùng phải liên kết với revision hiện hành', 'Backend phải khóa kết quả vào revision hiện hành');
    includes(workItemDocumentsBackend, 'latestResultDocumentId', 'Backend phải ghi summary kết quả tin cậy lên đầu việc');
    includes(projectsBackend, 'Không được xóa dự án qua thao tác lưu chung', 'RPC save phải chặn xóa vòng qua tombstone');
    includes(deletedProjectsBackend, 'transaction.create(tombstoneRef', 'Xóa dự án phải tạo tombstone nguyên tử');
    includes(core, 'async function flushPendingProjectChanges(options = {})', 'Xóa dự án phải chủ động hoàn tất đồng bộ đang chờ');
    includes(core, 'projectsCloudSavePromise', 'Đồng bộ dự án phải theo dõi Promise đang chạy');
    includes(tracker, 'await flushPendingChanges()', 'Thao tác xóa phải chờ dữ liệu đồng bộ xong');
    assert.equal(
        tracker.includes('Dữ liệu dự án đang được đồng bộ. Vui lòng chờ hoàn tất rồi thử lại.'),
        false,
        'Không được bắt người dùng chờ và thử lại khi ứng dụng có thể tự hoàn tất đồng bộ'
    );
    includes(maintenanceBackend, 'ORPHAN_MIN_AGE_MS = 72 * 60 * 60 * 1000', 'Sweeper chỉ xét draft quá 72 giờ');
    includes(schedule, 'global.dLegalProjectWorkflowProjection?.getStepActual', 'Lịch phải đọc ngày check-in đầu việc');
    includes(schedule, "'workItemTargets'", 'Lịch sử phải nhận biết deadline đầu việc trong bản nháp');
    includes(schedule, "typeof global.saveStepScheduleDraft === 'function'", 'Lịch sử phải nhường thao tác lưu cho lịch thủ tục và deadline đầu việc');
    includes(schedule, 'Lưu tại thủ tục phía trên', 'Không được hiển thị hai nút lưu kế hoạch cạnh tranh nhau');
    includes(chatbot, "status === 'in_progress' || status === 'awaiting_result' || status === 'revision_required'", 'BOT phải nhận biết đầu việc đã bắt đầu, chờ kết quả hoặc cần sửa');
    includes(authRpc, 'member.emailVerified === true', 'Picker không được trả thành viên chưa xác minh');
    includes(authRpc, 'nextCursor: snapshot.docs.length > pageSize', 'Picker phải trả cursor để phân trang toàn bộ workspace');
    includes(authRpc, '"saveOrganization"', 'Auth RPC thiếu action lưu danh bạ');
    includes(authRpc, '"archiveOrganization"', 'Auth RPC thiếu action archive danh bạ');
    includes(authRpc, '"saveProjects"', 'Auth RPC thiếu action lưu aggregate dự án');
    includes(authRpc, '"archivedProjectIds"', 'Auth RPC phải chuyển danh sách dự án archived được Owner/Admin chủ động sửa.');
    includes(core, 'archivedProjectIds', 'Core phải giữ ngữ cảnh đích khi Owner/Admin lưu dự án archived.');
    includes(sync, 'archivedProjectIds', 'Cloud Store phải gửi rõ dự án archived đang được chỉnh sửa.');
    includes(projectsBackend, 'archivedProjectIds', 'Backend phải xác thực rõ đích sửa archived thay vì nới aggregate chung.');
    includes(authRpc, '"deleteProjectWithHistory"', 'Auth RPC thiếu action xóa có lịch sử');
    includes(authRpc, '"permanentlyDeleteProjects"', 'Auth RPC thiếu action xóa vĩnh viễn');
    includes(authRpc, '"getWorkItemDownloadUrl"', 'Auth RPC thiếu action signed URL');
    includes(authRpc, '"finalizeWorkItemUpload"', 'Auth RPC thiếu action chốt upload an toàn');
    includes(authRpc, '"checkInWorkItem"', 'Auth RPC thiếu action check-in tin cậy');
    includes(authRpc, '"saveWorkItemDocument"', 'Auth RPC thiếu action lưu văn bản tin cậy');
    includes(firestoreRules, 'match /dlegal_project_work_items/{workItemId}', 'Thiếu Rules đầu việc');
    includes(firestoreRules, 'match /dlegal_organizations/{organizationId}', 'Thiếu Rules danh bạ');
    includes(firestoreRules, 'function validCheckinUpdate', 'Rules phải xác thực transition check-in revision');
    includes(firestoreRules, "'quick_no_change'", 'Rules phải xác thực mode check-in nhanh');
    includes(firestoreRules, 'Check-in nhanh, không có nội dung hoặc tệp thay đổi.', 'Rules phải dùng ghi chú check-in nhanh thống nhất');
    includes(firestoreRules, 'function validStartUpdate', 'Rules phải xác thực transition bắt đầu revision');
    includes(firestoreRules, "resource.data.status in ['awaiting_result', 'completed']", 'Rules phải cho mở lại đầu việc đã check-in hoặc đã hoàn thành');
    includes(firestoreRules, "data.status == 'awaiting_result'", 'Rules phải xác thực trạng thái chờ kết quả');
    includes(firestoreRules, 'function validAssigneeIdentity(uid, name)', 'Rules phải xác thực danh tính người được giao');
    includes(firestoreRules, 'function validAssigneeSelection(data)', 'Rules phải xác thực danh sách nhiều người phụ trách');
    includes(firestoreRules, 'uid in data.assignees', 'Rules phải cho mọi người phụ trách đã chọn cập nhật đầu việc');
    assert.equal(
        (firestoreRules.match(/validAssigneeSelection\(data\)/g) || []).length >= 3 &&
            firestoreRules.includes("data.type != 'assignment' || validAssigneeIdentity(parent.assigneeUid, parent.assigneeName)"),
        true,
        'Tạo mới và cập nhật phải khóa danh sách người phụ trách theo hồ sơ thành viên'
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
    const testConsole = process.env.DLEGAL_TEST_VERBOSE === '1'
        ? console
        : {
            ...console,
            error() {},
            warn() {}
        };
    const window = {
        addEventListener(type, handler) {
            const handlers = windowEvents.get(type) || [];
            handlers.push(handler);
            windowEvents.set(type, handlers);
        },
        setTimeout,
        clearTimeout,
        dLegalCloudStore: {
            isProjectArchivedRecord(project) {
                const lifecycleStatus = String(project?.lifecycleStatus || '').trim().toLowerCase();
                if (lifecycleStatus === 'archived') return true;
                if (lifecycleStatus === 'active') return false;
                return project?.archived === true;
            },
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
            createElement(tagName) {
                const el = {
                    tagName,
                    id: '',
                    className: '',
                    innerHTML: '',
                    dataset: {},
                    classList: {
                        classes: [],
                        add(cls) { if (!this.classes.includes(cls)) this.classes.push(cls); },
                        remove(cls) { this.classes = this.classes.filter(c => c !== cls); },
                        contains(cls) { return this.classes.includes(cls); }
                    },
                    querySelector(selector) {
                        if (selector.startsWith('#')) {
                            const id = selector.slice(1);
                            return { id, value: 'Dự án KCN 1', textContent: '', dataset: {}, focus() {}, addEventListener() {} };
                        }
                        return { dataset: {}, focus() {}, addEventListener() {} };
                    },
                    querySelectorAll() { return []; },
                    addEventListener() {}
                };
                return el;
            },
            body: { appendChild(el) { if (el && el.id) elements.set(el.id, el); }, classList: { add() {}, remove() {} } }
        },
        localStorage: { getItem() { return null; }, setItem() {} },
        console: testConsole,
        setTimeout,
        clearTimeout,
        requestAnimationFrame(callback) { callback(); },
        URL,
        CustomEvent: function CustomEvent(type, options) { this.type = type; this.detail = options?.detail; },
        projects: [project],
        projectAccessState: {
            canRead: true,
            canEdit: true,
            canAdmin: true,
            role: 'admin',
            permissions: [
                'project.create',
                'project.update',
                'project.delete',
                'work_item.assign',
                'work_item.check_in',
                'schedule.manage'
            ],
            user: { displayName: 'Quản trị' }
        },
        currentActiveProjectId: project.id,
        currentActiveStepId: 1,
        currentProjFilter: 'all',
        STEPS_DATA: Array.from({ length: 9 }, (_, index) => ({ id: index + 1, title: `Bước ${index + 1}` })),
        LEGAL_DOCS: [],
        escapeHtml(value) {
            return String(value ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        },
        VIETNAM_PROVINCES: ['Tỉnh Quảng Ngãi', 'Thành phố Đà Nẵng', 'Tỉnh Quảng Nam']
    });
    vm.runInContext(readUtf8('assets/js/schedule-engine.js'), context, { filename: 'schedule-engine.js' });
    vm.runInContext('globalThis.ProjectScheduleEngine = window.ProjectScheduleEngine;', context);
    vm.runInContext(readUtf8('assets/js/schedule-template.js'), context, { filename: 'schedule-template.js' });
    window.DLegalScheduleTemplate = context.DLegalScheduleTemplate;
    vm.runInContext(readUtf8('assets/js/i18n.js'), context, { filename: 'i18n.js' });
    vm.runInContext(readUtf8('assets/js/i18n-app-catalog.js'), context, { filename: 'i18n-app-catalog.js' });
    vm.runInContext(readUtf8('assets/js/i18n-project-workflow-catalog.js'), context, { filename: 'i18n-project-workflow-catalog.js' });
    vm.runInContext(readUtf8('assets/js/data/project-requirements.js'), context, { filename: 'project-requirements.js' });
    window.DLegalProjectRequirements = context.DLegalProjectRequirements;
    vm.runInContext(readUtf8('assets/js/data/project-creation-modes.js'), context, { filename: 'project-creation-modes.js' });
    window.DLegalProjectCreationModes = context.DLegalProjectCreationModes;
    vm.runInContext(readUtf8('assets/js/project-work-item-checkin-ui.js'), context, { filename: 'project-work-item-checkin-ui.js' });
    vm.runInContext(readUtf8('assets/js/project-work-item-revision-history.js'), context, { filename: 'project-work-item-revision-history.js' });
    vm.runInContext(readUtf8('assets/js/project-result-linking.js'), context, { filename: 'project-result-linking.js' });
    vm.runInContext(readUtf8('assets/js/tracker-linked-deadline.js'), context, { filename: 'tracker-linked-deadline.js' });
    vm.runInContext(readUtf8('assets/js/tracker.js'), context, { filename: 'tracker.js' });
    vm.runInContext(readUtf8('assets/js/schedule-manager.js'), context, { filename: 'schedule-manager.js' });
    return { context, project, elements, windowEvents };
}

function testDeletedProjectsScopePermission() {
    const { context, elements, windowEvents } = createTrackerContext();
    const button = { hidden: true };
    const dashboard = {
        classList: {
            classes: [],
            add(cls) { if (!this.classes.includes(cls)) this.classes.push(cls); },
            remove(cls) { this.classes = this.classes.filter(value => value !== cls); },
            toggle(cls, force) {
                const next = force === undefined ? !this.classes.includes(cls) : Boolean(force);
                if (next) this.add(cls); else this.remove(cls);
                return next;
            }
        }
    };
    const workspace = { hidden: true };
    const modal = { hidden: true };
    let openCalls = 0;
    elements.set('trackerDeletedProjectsScopeButton', button);
    elements.set('trackerDashboardView', dashboard);
    elements.set('trackerDeletedWorkspace', workspace);
    elements.set('deletedProjectsModal', modal);
    context.window.dLegalProjectSync = {
        getState: () => context.projectAccessState
    };
    context.window.hasDLegalProjectPermission = permission => (
        permission === 'project.delete'
        && context.projectAccessState.permissions.includes(permission)
    );
    context.window.openDeletedProjectsModal = () => { openCalls += 1; };
    context.window.setTrackerDashboardScope = () => {};

    vm.runInContext(readUtf8('assets/js/tracker-deleted-projects-tab.js'), context, {
        filename: 'tracker-deleted-projects-tab.js'
    });

    const accessHandlers = windowEvents.get('dlegal:project-access') || [];
    assert.equal(accessHandlers.length > 0, true, 'Tab Dự án đã xóa phải theo dõi thay đổi quyền truy cập.');
    const scopeHandler = accessHandlers[accessHandlers.length - 1];
    const emitAccess = detail => {
        context.projectAccessState = detail;
        scopeHandler({ detail });
    };
    emitAccess({
        canRead: true,
        canAdmin: true,
        role: 'admin',
        permissions: ['project.delete']
    });
    assert.equal(button.hidden, false, 'Admin có project.delete phải thấy Tab Dự án đã xóa.');
    assert.equal(vm.runInContext('window.openDeletedProjectsScope()', context), true, 'Admin phải mở được danh sách dự án đã xóa.');
    assert.equal(workspace.hidden, false, 'Admin phải được chuyển sang vùng nội dung Dự án đã xóa.');
    assert.equal(modal.hidden, true, 'Bấm Tab Dự án đã xóa không được mở popup.');
    assert.equal(openCalls, 0, 'Bấm Tab Dự án đã xóa không được gọi luồng popup cũ.');

    emitAccess({
        canRead: true,
        canAdmin: false,
        role: 'editor',
        permissions: ['project.delete']
    });
    assert.equal(button.hidden, true, 'Tài khoản không có quyền quản trị phải bị ẩn Tab Dự án đã xóa.');
    assert.equal(vm.runInContext('window.openDeletedProjectsScope()', context), false, 'Tài khoản không đủ quyền không được mở danh sách đã xóa.');
    assert.equal(workspace.hidden, true, 'Tài khoản không đủ quyền không được thấy vùng Dự án đã xóa.');
    assert.equal(openCalls, 0);
}

function testProjectReportBehavior() {
    const { context, project } = createTrackerContext();
    Object.assign(project, {
        name: 'Dự án <script>alert("x")</script>',
        investor: 'Công ty kiểm thử',
        address: 'Lô A15, Khu công nghệ cao Đà Nẵng, Phường Liên Chiểu, Thành phố Đà Nẵng',
        logoUrl: { url: 'https://assets.example.test/investor-logo.png' },
        province: 'Thành phố Đà Nẵng',
        industrialPark: 'KHU CÔNG NGHỆ CAO ĐÀ NẴNG',
        scaleDescription: '12 ha, 2 nhà xưởng',
        constructionLevel: 'cap-ii',
        startDates: { 1: '2026-07-01' },
        deadlines: { 1: '2026-07-31' }
    });
    const reportHtml = vm.runInContext('buildProjectReportHtml(projects[0])', context);
    includes(reportHtml, '<meta charset="UTF-8">', 'Báo cáo phải khai báo UTF-8');
    includes(reportHtml, 'family=Inter:wght@400;500;600;700', 'Báo cáo phải tải cùng font Inter với ứng dụng');
    includes(reportHtml, '--font-ui:Inter,"Segoe UI",Arial,sans-serif', 'Báo cáo phải dùng cùng chuỗi font dự phòng với ứng dụng');
    includes(reportHtml, 'Báo cáo tiến độ pháp lý dự án', 'Báo cáo thiếu tiêu đề nghiệp vụ');
    includes(reportHtml, 'Project legal progress report', 'Báo cáo phải luôn có ngôn ngữ thứ hai bên cạnh tiếng Việt');
    assert.equal(reportHtml.includes('KHU CÔNG NGHỆ CAO ĐÀ NẴNG, Thành phố Đà Nẵng'), false, 'Địa chỉ dự án không được lặp lại KCN và tỉnh thành khi địa chỉ đã có');
    includes(reportHtml, '<strong>Lô A15, Khu công nghệ cao Đà Nẵng, Phường Liên Chiểu, Thành phố Đà Nẵng</strong>', 'Địa chỉ dự án phải hiển thị sạch sẽ không bị lặp');
    const chineseReportHtml = vm.runInContext(`(() => {
        window.DLegalI18n.setLocale('zh-CN');
        const report = buildProjectReportHtml(projects[0]);
        window.DLegalI18n.setLocale('vi');
        return report;
    })()`, context);
    includes(chineseReportHtml, '项目法务进度报告', 'Báo cáo phải dùng tiếng Trung làm ngôn ngữ thứ hai khi UI chọn zh-CN');
    includes(chineseReportHtml, 'Báo cáo tiến độ pháp lý dự án', 'Báo cáo tiếng Trung vẫn phải luôn giữ tiếng Việt');
    includes(reportHtml, 'DA-TEST', 'Báo cáo thiếu mã dự án');
    includes(reportHtml, '<span class="report-project-code">DA-TEST</span>', 'Mã dự án phải nằm cùng hàng với tên dự án trong tiêu đề báo cáo');
    includes(reportHtml, '<aside class="report-investor-logo-wrap" aria-label="Logo Chủ đầu tư / Investor logo">', 'Báo cáo phải có vùng logo Chủ đầu tư song ngữ ở phần đầu');
    includes(reportHtml, '<img class="report-investor-logo" src="https://assets.example.test/investor-logo.png" alt="Logo Chủ đầu tư / Investor logo">', 'Báo cáo phải dùng logo đã lưu của dự án làm logo Chủ đầu tư');
    includes(reportHtml, '.report-investor-logo { display:block; max-width:100%; max-height:68px; object-fit:contain; object-position:right top; }', 'Logo Chủ đầu tư phải giữ đúng tỷ lệ trong vùng đầu báo cáo');
    assert.equal(reportHtml.includes('<div class="report-code">'), false, 'Mã dự án không được tách thành thẻ riêng trong đầu báo cáo');
    assert.equal(reportHtml.includes('<span>Mã dự án</span>'), false, 'Mã dự án không được lặp lại ở lưới thông tin dự án');
    includes(reportHtml, 'Công ty kiểm thử', 'Báo cáo thiếu chủ đầu tư');
    includes(reportHtml, 'Thành phố Đà Nẵng', 'Báo cáo thiếu địa điểm');
    includes(reportHtml, 'Tổng hợp các bước thủ tục', 'Báo cáo thiếu bảng thủ tục');
    includes(reportHtml, '2. Tiến độ tổng quan theo thủ tục (Gantt chart)', 'Báo cáo thiếu Gantt chart');
    includes(reportHtml, '3. Chi tiết đầu việc', 'Báo cáo thiếu bảng đầu việc');
    includes(reportHtml, 'class="report-gantt-bar', 'Gantt chart phải có thanh tiến độ thủ tục');
    includes(reportHtml, '7/2026', 'Gantt chart phải có mốc tháng định dạng M/YYYY');
    includes(reportHtml, '.report-gantt-proc-cell strong { font-size:var(--font-size-xs);', 'Tên thủ tục trong Gantt phải dễ đọc và ngang cấp chữ nội dung báo cáo');
    includes(reportHtml, '.report-gantt-step-cell { display:flex; align-items:center;', 'Nhãn bước trong Gantt không được dùng chữ quá nhỏ');
    includes(reportHtml, '.report-gantt-bar > strong { position:absolute; inset:0;', 'Phần trăm trên thanh Gantt phải đủ lớn để đọc');
    includes(reportHtml, '.work-table th:nth-child(5) { width:112px; }', 'Cột Trạng thái trong báo cáo phải đủ rộng');
    includes(reportHtml, '.work-table th:nth-child(6) { width:78px; text-align:center; }', 'Cột Revision trong báo cáo không được ép chữ');
    const ganttModel = vm.runInContext('getProjectReportGanttModel(projects[0])', context);
    assert.equal(ganttModel.empty, false, 'Gantt model không được rỗng khi dự án đã có lịch');
    assert.ok(ganttModel.weeks.length >= 4, 'Lịch trong một tháng phải tạo đúng các dải tuần');
    assert.equal(ganttModel.rows[0].hasSchedule, true, 'Thủ tục có ngày bắt đầu/deadline phải tạo được thanh Gantt');
    assert.ok(ganttModel.rows[0].left >= 0, 'Thanh thủ tục đầu tiên phải bắt đầu đúng đầu dải thời gian');
    assert.ok(ganttModel.rows[0].width > 0, 'Thanh bao trọn tháng phải có chiều rộng');
    includes(reportHtml, 'Người phụ trách', 'Báo cáo thiếu cột người phụ trách');
    includes(reportHtml, 'Revision', 'Báo cáo thiếu cột revision');
    includes(reportHtml, 'Deadline', 'Báo cáo thiếu cột deadline');
    includes(reportHtml, 'class="work-step-cell work-step-cell--screen" rowspan="3"', 'Báo cáo phải gộp ô thủ tục theo toàn bộ đầu việc của bước trên màn hình');
    const expectedPrintableWorkItemCells = vm.runInContext(
        'getProjectWorkflowStepIds(projects[0]).reduce((count, stepId) => count + getStepDocuments(projects[0], stepId).length, 0)',
        context
    );
    assert.equal(
        (reportHtml.match(/class="work-step-cell work-step-cell--print"/g) || []).length,
        expectedPrintableWorkItemCells,
        'Báo cáo phải có một ô thủ tục độc lập cho từng đầu việc khi in để các bước có thể ngắt trang tự nhiên'
    );
    assert.equal(
        reportHtml.includes('class="work-step-cell work-step-cell--print" rowspan='),
        false,
        'Ô thủ tục dùng khi in không được gộp hàng vì dễ tạo khoảng trống lớn giữa các trang'
    );
    assert.ok(
        (reportHtml.match(/<span class="step-reference"><span class="report-bilingual-label">/g) || []).length > 0,
        'Mỗi đầu việc phải giữ nhãn thủ tục song ngữ cho cả hiển thị và in'
    );
    includes(reportHtml, '.work-step-cell--print { display:none; }', 'Ô thủ tục lặp lại chỉ được hiển thị trong bản in');
    includes(reportHtml, '.report-header { display:flex; flex-wrap:nowrap; align-items:flex-start; gap:10px; padding-bottom:8px; }', 'Đầu báo cáo phải khóa logo cùng hàng khi in');
    includes(reportHtml, '.metrics, .info-grid { grid-template-columns:repeat(4,minmax(0,1fr)); }', 'Bản in phải giữ lưới thông tin bốn cột, không dùng bố cục mobile');
    includes(reportHtml, 'onclick="window.print()"', 'Báo cáo phải mở được hộp thoại in/lưu PDF');
    assert.equal(reportHtml.includes('<script>alert("x")</script>'), false, 'Tên dự án không được chèn HTML thực thi vào báo cáo');
    includes(reportHtml, '&lt;script&gt;alert(', 'Tên dự án phải được escape khi xuất báo cáo');
    const reportWithoutLogo = vm.runInContext(`(() => {
        projects[0].logoUrl = '';
        return buildProjectReportHtml(projects[0]);
    })()`, context);
    assert.equal(reportWithoutLogo.includes('<aside class="report-investor-logo-wrap"'), false, 'Báo cáo không được chừa vùng logo trống khi dự án chưa có logo');
    const toolbarByRole = vm.runInContext(`(() => {
        projectAccessState = { role: 'editor', permissions: ['project.update'] };
        const editor = renderProjectDetailToolbar(projects[0]);
        projectAccessState = { role: 'admin', permissions: ['project.delete'] };
        const admin = renderProjectDetailToolbar(projects[0]);
        return { editor, admin };
    })()`, context);
    includes(toolbarByRole.editor, 'Xuất báo cáo', 'Vai trò không có quyền xóa vẫn phải được xuất báo cáo');
    includes(toolbarByRole.editor, 'Chỉnh sửa thông tin', 'Vai trò có project.update phải thấy thao tác chỉnh sửa thông tin');
    assert.equal(toolbarByRole.editor.includes('Lộ trình tuân thủ pháp lý'), false, 'Thanh đầu trang chi tiết không được hiển thị ghi chú thừa');
    includes(toolbarByRole.editor, 'Dự án &lt;script&gt;alert(', 'Tên dự án đã escape phải nằm trong thanh đầu của khung lộ trình');
    assert.equal(toolbarByRole.editor.includes('Chủ đầu tư:'), false, 'Thanh đầu chỉ được hiển thị tên dự án, không lặp metadata');
    assert.equal(toolbarByRole.editor.includes('Xóa dự án'), false, 'Vai trò không có project.delete không được thấy nút xóa');
    assert.equal(toolbarByRole.admin.includes('Chỉnh sửa thông tin'), false, 'Vai trò không có project.update không được thấy thao tác chỉnh sửa thông tin');
    includes(toolbarByRole.admin, 'Xóa dự án', 'Vai trò có project.delete phải thấy nút xóa');
    assert.equal(toolbarByRole.admin.includes('Chỉnh sửa thông tin'), false, 'Vai trò chỉ có project.delete không được thấy nút chỉnh sửa thông tin');
    assert.ok(
        toolbarByRole.admin.indexOf('Xuất báo cáo') < toolbarByRole.admin.indexOf('Xóa dự án'),
        'Xuất báo cáo phải nằm ngay trước nút Xóa dự án trong nhóm thao tác bên phải'
    );
    const exported = vm.runInContext(`(() => {
        let written = '';
        let focused = false;
        const popup = {
            opener: {},
            document: {
                open() {},
                write(value) { written = value; },
                close() {}
            },
            focus() { focused = true; },
            close() {}
        };
        window.open = () => popup;
        exportProjectReport(projects[0].id);
        return { written, focused, opener: popup.opener };
    })()`, context);
    includes(exported.written, 'Báo cáo tiến độ pháp lý dự án', 'Xuất báo cáo phải ghi nội dung vào cửa sổ mới');
    assert.equal(exported.focused, true, 'Cửa sổ báo cáo phải được đưa ra trước');
    assert.equal(exported.opener, null, 'Cửa sổ báo cáo không được giữ liên kết điều khiển trang gốc');
}

function testProjectImageFileControlBehavior() {
    const { context } = createTrackerContext();
    const labels = JSON.parse(vm.runInContext(`JSON.stringify({
        empty: getProjectImageFileSelectionLabel({ files: [] }),
        one: getProjectImageFileSelectionLabel({ files: [{ name: 'logo-du-an.png' }] }),
        many: getProjectImageFileSelectionLabel({
            files: [{ name: 'phoi-canh-1.jpg' }, { name: 'phoi-canh-2.jpg' }]
        })
    })`, context));

    assert.ok(['No file chosen', 'Chưa chọn tệp'].includes(labels.empty), 'Ô tải ảnh chưa chọn phải hiển thị trạng thái rỗng rõ ràng');
    assert.equal(labels.one, 'logo-du-an.png', 'Ô tải ảnh phải hiển thị tên tệp đã chọn');
    assert.ok(['2 files selected', '2 tệp đã chọn'].includes(labels.many), 'Ô tải nhiều ảnh phải hiển thị đúng số tệp đã chọn');
}

function testDashboardProgressCellNavigationBehavior() {
    const { context } = createTrackerContext();
    const attributes = vm.runInContext(`getComplianceStepNavigationAttributes(
        projects[0],
        { step: { id: 4, title: 'Môi trường' }, title: 'Môi trường', state: 'active' }
    )`, context);
    includes(attributes, 'role="button"', 'Ô tiến độ phải có ngữ nghĩa tương tác');
    includes(attributes, 'tabindex="0"', 'Ô tiến độ phải nhận được focus bàn phím');
    includes(attributes, 'selectComplianceStep(&quot;Dự án KCN 1&quot;, 4)', 'Ô tiến độ phải truyền đúng dự án và bước thủ tục');
    includes(attributes, "event.key === 'Enter'", 'Ô tiến độ phải mở bằng phím Enter');
    includes(attributes, "event.key === ' '", 'Ô tiến độ phải mở bằng phím Space');
    includes(attributes, 'Mở Dự án kiểm thử tại bước 4: Môi trường', 'Ô tiến độ phải có mô tả truy cập rõ ràng');

    const notApplicableAttributes = vm.runInContext(`getComplianceStepNavigationAttributes(
        projects[0],
        { step: { id: 4, title: 'Môi trường' }, title: 'Môi trường', state: 'not-applicable' }
    )`, context);
    assert.equal(notApplicableAttributes, '', 'Ô không áp dụng không được có hành vi điều hướng');

    const selectProjectSource = vm.runInContext('selectProject.toString()', context);
    includes(selectProjectSource, 'const requestedStepId = Number(options?.stepId);', 'Mở dự án phải nhận bước đích rõ ràng');
    includes(selectProjectSource, 'currentActiveStepId = requestedStepId;', 'Bước người dùng click phải được ưu tiên khi đổi dự án');

    const selection = vm.runInContext(`(() => {
        let selectionRequest = null;
        selectProject = (projectId, options) => { selectionRequest = { projectId, options }; };
        selectComplianceStep(projects[0].id, 4);
        return selectionRequest;
    })()`, context);
    assert.equal(selection.projectId, 'Dự án KCN 1', 'Điều hướng phải mở đúng dự án');
    assert.equal(selection.options.stepId, 4, 'Điều hướng phải truyền đúng bước thủ tục vào lần mở chi tiết');
}

async function testChecklistCommentPersistenceBehavior() {
    const { context } = createTrackerContext();
    const result = await vm.runInContext(`(async () => {
        let aggregateSaveCount = 0;
        let renderCount = 0;
        let selectCount = 0;
        const rpcCalls = [];
        globalThis.saveProjectsState = () => { aggregateSaveCount += 1; };
        renderTracker = () => { renderCount += 1; };
        selectProject = () => { selectCount += 1; };
        showProjectWorkflowToast = () => {};
        window.dLegalProjectSync = {
            async saveComment(...args) {
                rpcCalls.push(args);
                return { ok: true, revision: 8 };
            }
        };

        const project = projects[0];
        const savedComment = { text: 'Cần bổ sung bản vẽ', done: false };
        setChecklistCommentValue(project, 2, 1, savedComment);
        const saved = await persistChecklistCommentChange(
            project,
            2,
            1,
            null,
            savedComment,
            'Đã lưu Comment.'
        );

        const previousComment = cloneChecklistComment(project.itemComments[2][1]);
        const rejectedComment = { text: 'Nội dung sẽ hoàn tác', done: true };
        setChecklistCommentValue(project, 2, 1, rejectedComment);
        window.dLegalProjectSync.saveComment = async () => ({
            ok: false,
            reason: 'write-error',
            error: new Error('Lỗi kiểm thử')
        });
        const rejected = await persistChecklistCommentChange(
            project,
            2,
            1,
            previousComment,
            rejectedComment,
            'Không được hiển thị'
        );

        return JSON.stringify({
            saved,
            rejected,
            aggregateSaveCount,
            renderCount,
            selectCount,
            rpcCalls,
            finalComment: project.itemComments[2][1]
        });
    })()`, context);
    const parsed = JSON.parse(result);
    assert.equal(parsed.saved, true, 'Comment hợp lệ phải được lưu thành công');
    assert.equal(parsed.rejected, false, 'Comment lỗi phải báo thất bại');
    assert.equal(parsed.aggregateSaveCount, 0, 'Comment không được gọi lưu toàn bộ aggregate dự án');
    assert.equal(parsed.rpcCalls.length, 1, 'Comment phải gọi đúng một RPC riêng');
    assert.deepEqual(parsed.rpcCalls[0], [
        'Dự án KCN 1',
        2,
        1,
        { text: 'Cần bổ sung bản vẽ', done: false }
    ]);
    assert.deepEqual(parsed.finalComment, {
        text: 'Cần bổ sung bản vẽ',
        done: false
    }, 'Lỗi RPC phải hoàn tác Comment tại chỗ, không cần reload');
    assert.equal(parsed.renderCount >= 1, true, 'Hoàn tác phải render lại giao diện ngay');
    assert.equal(parsed.selectCount >= 1, true, 'Hoàn tác phải giữ người dùng tại đúng dự án');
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
                    ...(item.completionRequirement === 'final_result' ? {
                        latestResultDocumentId: 'result-' + item.key,
                        latestResultRevisionId: 'rev-1',
                        latestResultSubject: 'Kết quả ' + item.text,
                        latestResultAt: itemIndex === 0 ? '2026-07-20T02:00:00.000Z' : '2026-07-21T02:00:00.000Z'
                    } : {}),
                    completedAt: itemIndex === 0 ? '2026-07-20T02:00:00.000Z' : '2026-07-21T02:00:00.000Z',
                    stateRevision: 1,
                    assigneeUid: 'editor-1',
                    assigneeName: 'Nguyễn An'
                });
            });
        });
    `, context);

    const complete = vm.runInContext('getDerivedProjectWorkflowProjection(projects[0])', context);
    assert.equal(complete.activeStep, 8);
    assert.equal(complete.progress, 100);
    assert.deepEqual(Array.from(complete.completedSteps), [1, 2, 3, 4, 5, 6, 7, 8]);

    const actual = vm.runInContext('getDerivedProjectStepActual(projects[0], 3)', context);
    assert.equal(actual.isComplete, true);
    assert.equal(actual.actualFinish, '2026-07-21');
    assert.equal(actual.source, 'work-items');

    vm.runInContext(`
        const awaitingItem = STEP_DOCUMENTS[2].find(item => item.key === 'submission');
        const awaitingId = getProjectWorkItemId(projects[0].id, 2, awaitingItem.key);
        const awaitingRecord = getProjectWorkItemMap(projects[0].id).get(awaitingId);
        getProjectWorkItemMap(projects[0].id).set(awaitingId, {
            ...awaitingRecord,
            status: PROJECT_WORK_ITEM_STATUS.AWAITING_RESULT,
            latestResultDocumentId: '',
            latestResultRevisionId: '',
            latestResultSubject: '',
            latestResultAt: ''
        });
    `, context);
    const awaitingResultProjection = vm.runInContext('getDerivedProjectWorkflowProjection(projects[0])', context);
    assert.equal(awaitingResultProjection.activeStep, 2, 'Check-in chưa có kết quả phải giữ dự án tại đúng bước');
    assert.equal(awaitingResultProjection.progress < 100, true, 'Check-in chưa có kết quả không được tính vào tiến độ hoàn thành');
    const awaitingResultActual = vm.runInContext('getDerivedProjectStepActual(projects[0], 2)', context);
    assert.equal(awaitingResultActual.isComplete, false);
    assert.equal(awaitingResultActual.actualFinish, '');
    const awaitingResultStepState = vm.runInContext("getComplianceStepViewState(projects[0], STEPS_DATA.find(step => step.id === 2), 'on-track')", context);
    assert.equal(awaitingResultStepState.isActive, true, 'Bước chờ kết quả phải tiếp tục được xem là đã bắt đầu');
    assert.equal(awaitingResultStepState.badgeText, 'Đang thực hiện');
    vm.runInContext(`
        const restoreItem = STEP_DOCUMENTS[2].find(item => item.key === 'submission');
        const restoreId = getProjectWorkItemId(projects[0].id, 2, restoreItem.key);
        const restoreRecord = getProjectWorkItemMap(projects[0].id).get(restoreId);
        getProjectWorkItemMap(projects[0].id).set(restoreId, {
            ...restoreRecord,
            status: PROJECT_WORK_ITEM_STATUS.COMPLETED,
            latestResultDocumentId: 'result-submission',
            latestResultRevisionId: 'rev-1',
            latestResultSubject: 'Kết quả quy hoạch',
            latestResultAt: '2026-07-21T02:00:00.000Z'
        });
    `, context);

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

function testConfigurableProjectWorkflowBehavior() {
    const { context } = createTrackerContext();
    const configured = JSON.parse(vm.runInContext(`(() => {
        projects[0].workflowStepIds = [1, 3, 8];
        projects[0].startDates = { 1: '2026-07-01', 3: '2026-07-15', 8: '2026-08-01' };
        projects[0].deadlines = { 1: '2026-07-10', 3: '2026-07-31', 8: '2026-08-20' };
        const steps = getTrackerSteps(projects[0]).map(step => step.id);
        const initialProjection = getDerivedProjectWorkflowProjection(projects[0]);
        [1, 3, 8].forEach(stepId => {
            (STEP_DOCUMENTS[stepId] || []).forEach(item => {
                const id = getProjectWorkItemId(projects[0].id, stepId, item.key);
                getProjectWorkItemMap(projects[0].id).set(id, {
                    id,
                    projectId: String(projects[0].id),
                    stepId,
                    itemKey: item.key,
                    status: 'completed',
                    latestRevision: 1,
                    latestRevisionId: 'rev-' + stepId,
                    latestResultDocumentId: 'result-' + item.key,
                    latestResultRevisionId: 'rev-' + stepId,
                    latestResultAt: '2026-07-21T02:00:00.000Z',
                    completedAt: '2026-07-21T02:00:00.000Z',
                    stateRevision: 1
                });
            });
        });
        const completeProjection = getDerivedProjectWorkflowProjection(projects[0]);
        return JSON.stringify({
            steps,
            initialTotal: initialProjection.totalItems,
            expectedTotal: [1, 3, 8].reduce((sum, stepId) => sum + getStepDocuments(projects[0], stepId).length, 0),
            completedSteps: completeProjection.completedSteps,
            activeStep: completeProjection.activeStep,
            progress: completeProjection.progress,
            reportStepCount: getProjectReportGanttModel(projects[0]).rows.length
        });
    })()`, context));

    assert.deepEqual(configured.steps, [1, 3, 8], 'Dự án cải tạo chỉ được hiển thị các bước đã chọn');
    assert.equal(configured.initialTotal, configured.expectedTotal, 'Tiến độ chỉ được tính trên các bước đang áp dụng');
    assert.deepEqual(configured.completedSteps, [1, 3, 8], 'Projection chỉ đánh dấu hoàn thành các bước thuộc lộ trình');
    assert.equal(configured.activeStep, 8, 'Dự án phải hoàn thành tại bước cuối cùng đang áp dụng, không nhảy sang checklist ngoài lộ trình');
    assert.equal(configured.progress, 100);
    assert.equal(configured.reportStepCount, 3, 'Gantt báo cáo chỉ được xuất các bước đang áp dụng');
}

function testProjectCreationScheduleBehavior() {
    const { context } = createTrackerContext();
    const result = JSON.parse(vm.runInContext(`(() => {
        const template = DLegalScheduleTemplate.createDefaultScheduleTemplate();
        template.revision = 7;
        const scheduled = DLegalScheduleTemplate.instantiateScheduleTemplate(template, '2026-06-29', {
            calendar: getProjectCreationScheduleCalendar('2026-06-29')
        });
        const applied = buildProjectCreationScheduleSetup({
            mode: 'template',
            template,
            anchorDate: '2026-06-29',
            appliedAt: '2026-08-10T00:00:00.000Z'
        });
        template.tasks['5'].dependencies[0].lagWorkingDays = 99;
        return JSON.stringify({ applied, scheduled });
    })()`, context));

    assert.deepEqual(result.applied.workflowStepIds, [1, 2, 3, 4, 5, 6, 7, 8], 'Áp dụng mẫu phải nhận đúng tập thủ tục của mẫu');
    assert.equal(result.scheduled.tasks.find(task => task.id === '2').plannedStart, '2026-06-29', 'Bộ máy mẫu vẫn phải tính đúng ngày mốc neo của Bước 2');
    assert.equal(result.scheduled.tasks.find(task => task.id === '1').plannedStart, '2026-04-22', 'Bộ máy mẫu vẫn phải tính lùi tiền nhiệm theo FS và ngày nghỉ Việt Nam');
    assert.equal(result.scheduled.tasks.find(task => task.id === '3').plannedStart, '2026-06-29', 'Liên kết SS+0 vẫn phải cho phép bắt đầu song song');
    assert.equal(result.scheduled.tasks.find(task => task.id === '5').plannedStart, '2026-07-20', 'Liên kết SS+15 vẫn phải dùng ngày làm việc');
    assert.deepEqual(result.applied.startDates, {}, 'Tạo dự án chỉ giữ khung mẫu, chưa xác lập lịch thực hiện.');
    assert.deepEqual(result.applied.deadlines, {}, 'Tạo dự án không được tự gán ngày kết thúc thủ tục.');
    assert.equal(result.applied.schedule.template.revision, 7, 'Dự án phải lưu revision mẫu đã áp dụng');
    assert.equal(result.applied.schedule.tasks['5'].dependencies[0].lagWorkingDays, 15, 'Snapshot dự án phải độc lập với lần sửa mẫu về sau');
    assert.deepEqual(result.applied.schedule.planVersions, [], 'Khung tiến độ mẫu không được tự động trở thành Kế hoạch gốc');
    assert.equal(result.applied.schedule.template.revision, 7, 'Khung mẫu vẫn phải ghi nhận đúng revision đã dùng để khởi tạo');
}

function testDashboardGanttDependencyLinksBehavior() {
    const { context } = createTrackerContext();
    const links = JSON.parse(vm.runInContext(`JSON.stringify(buildTrackerGanttDependencyLinkModels([
        { stepId: '1', left: 10, width: 20 },
        { stepId: '2', left: 40, width: 10 },
        { stepId: '3', left: 50, width: 10 },
        { stepId: '4', left: 60, width: 10 },
        { stepId: '5', left: 70, width: 10 }
    ], {
        1: { dependencies: [] },
        2: { dependencies: [{ predecessorId: '1', type: 'FS' }] },
        3: { dependencies: [{ predecessorId: '1', type: 'SS' }] },
        4: { dependencies: [{ predecessorId: '1', type: 'FF' }] },
        5: { dependencies: [{ predecessorId: '1', type: 'SF' }] }
    }))`, context));

    assert.equal(links.length, 4, 'Gantt phải tạo đủ đường nối giữa các thủ tục đang hiển thị');
    assert.deepEqual(
        links.map(link => ({ type: link.type, sourceX: link.sourceX, targetX: link.targetX })),
        [
            { type: 'FS', sourceX: 30, targetX: 40 },
            { type: 'SS', sourceX: 10, targetX: 50 },
            { type: 'FF', sourceX: 30, targetX: 70 },
            { type: 'SF', sourceX: 10, targetX: 80 }
        ],
        'Điểm đầu và cuối của đường nối phải đúng với loại FS/SS/FF/SF'
    );
    assert.deepEqual(
        links.map(link => [link.sourceY, link.targetY]),
        [[0.5, 1.5], [0.5, 2.5], [0.5, 3.5], [0.5, 4.5]],
        'Đường nối phải đi đúng tâm hàng nguồn và hàng đích'
    );
    const invalidLinks = JSON.parse(vm.runInContext(`JSON.stringify(buildTrackerGanttDependencyLinkModels([
        { stepId: '1', left: 10, width: 20 },
        { stepId: '2', left: 40, width: 10 }
    ], {
        1: { dependencies: [] },
        2: { dependencies: [
            { predecessorId: '1', type: 'INVALID' },
            { predecessorId: '2', type: 'FS' },
            { predecessorId: '99', type: 'FS' }
        ] }
    }))`, context));
    assert.deepEqual(invalidLinks, [], 'Gantt không được vẽ sai liên kết có loại lỗi, tự tham chiếu hoặc tiền nhiệm đang bị ẩn');
    assert.equal(
        vm.runInContext(`buildTrackerGanttDependencyLinks([{ stepId: '1', left: 10, width: 20 }], null)`, context),
        '',
        'Dự án cũ chưa có snapshot tiến độ không được sinh đường nối giả'
    );
}

function testProjectCreationCarriesCustomTemplateProcedure() {
    const { context } = createTrackerContext();
    const result = JSON.parse(vm.runInContext(`(() => {
        const template = DLegalScheduleTemplate.createDefaultScheduleTemplate();
        template.workflowStepIds.push('10');
        template.customSteps = { '10': { title: 'Thỏa thuận cấp điện cho dự án' } };
        template.tasks['10'] = {
            durationWorkingDays: 12,
            dependencies: [{ predecessorId: '2', type: 'FS', lagWorkingDays: 0 }]
        };
        const applied = buildProjectCreationScheduleSetup({
            mode: 'template',
            template,
            anchorDate: '2026-06-29',
            appliedAt: '2026-08-11T00:00:00.000Z'
        });
        const project = {
            id: 99,
            workflowStepIds: applied.workflowStepIds,
            customWorkflowSteps: applied.customWorkflowSteps
        };
        const emptyCustomProject = {
            id: 100,
            workflowStepIds: [10],
            customWorkflowSteps: applied.customWorkflowSteps
        };
        return JSON.stringify({
            applied,
            visibleSteps: getTrackerSteps(project).map(step => ({ id: step.id, title: getTrackerStepTitle(step) })),
            customItems: getStepDocuments(project, 10),
            projection: getDerivedProjectWorkflowProjection(project),
            emptyCustomProjection: getDerivedProjectWorkflowProjection(emptyCustomProject)
        });
    })()`, context));

    assert.deepEqual(result.applied.workflowStepIds, [1, 2, 3, 4, 5, 6, 7, 8, 10]);
    assert.equal(result.applied.customWorkflowSteps['10'].title, 'Thỏa thuận cấp điện cho dự án');
    assert.deepEqual(result.visibleSteps.at(-1), {
        id: 10,
        title: 'Thỏa thuận cấp điện cho dự án'
    }, 'Chi tiết dự án mới phải hiển thị thủ tục được thêm trong mẫu.');
    assert.deepEqual(result.customItems, [], 'Thủ tục bổ sung không được lấy nhầm checklist thi công cũ.');
    assert.equal(result.projection.completedSteps.includes(10), false, 'Thủ tục bổ sung chưa có đầu việc không được tự tính hoàn thành.');
    assert.equal(result.projection.activeStep, 1, 'Thủ tục bổ sung rỗng phải giữ dự án ở trạng thái cần thực hiện.');
    assert.equal(result.projection.progress < 100, true, 'Thủ tục bổ sung rỗng phải tham gia mẫu số tiến độ.');
    assert.deepEqual(result.emptyCustomProjection.completedSteps, [], 'Dự án chỉ có thủ tục bổ sung rỗng không được tự hoàn thành.');
    assert.equal(result.emptyCustomProjection.activeStep, 10, 'Dự án phải giữ tại đúng thủ tục bổ sung đang chờ đầu việc.');
    assert.equal(result.emptyCustomProjection.progress, 0, 'Thủ tục bổ sung rỗng phải đóng góp một đơn vị chưa hoàn thành vào tiến độ.');
}

async function testCreateNewProjectKeepsScheduleUnconfirmed() {
    async function createProject() {
        const { context, elements } = createTrackerContext();
        const input = value => ({ value, files: [] });
        elements.set('newProjCode', input('TPL-001'));
        elements.set('newProjShortName', input('Lịch'));
        elements.set('newProjName', input('Dự án theo mẫu'));
        elements.set('newProjInvestor', input('Chủ đầu tư'));
        elements.set('newProjAddress', input('Đà Nẵng'));
        elements.set('newProjIndustrialPark', { ...input(''), dataset: {} });
        elements.set('newProjScaleDescription', input('10 ha'));
        elements.set('newProjProvince', input('Đà Nẵng'));
        elements.set('newProjScale', input('nhom-b'));
        elements.set('newProjConstructionLevel', input('cap-ii'));
        elements.set('newProjLogo', input(''));
        elements.set('newProjRenderings', input(''));
        context.canCreateProjectWorkspace = () => true;
        context.saveProjectsState = () => {};
        context.selectProject = () => {};
        context.window.flushDLegalProjectChanges = async () => ({ ok: true });
        vm.runInContext(`
            projectCreationScheduleState.template = DLegalScheduleTemplate.createDefaultScheduleTemplate();
            projectCreationScheduleState.template.revision = 3;
            projectCreationScheduleState.status = 'ready';
        `, context);
        await vm.runInContext('createNewProject()', context);
        return JSON.parse(vm.runInContext('JSON.stringify(projects.at(-1))', context));
    }

    const templated = await createProject();
    assert.equal(templated.schedule.mode, 'template');
    assert.deepEqual(templated.startDates, {}, 'Dự án mới chưa được tự gán ngày bắt đầu thủ tục.');
    assert.deepEqual(templated.deadlines, {}, 'Dự án mới chưa được tự gán ngày kết thúc thủ tục.');
    assert.deepEqual(templated.stepDurations, {}, 'Dự án mới chưa được coi là đã thiết lập thời lượng thực hiện.');
    assert.equal(templated.startDate, '', 'Dự án mới chưa có ngày bắt đầu dự án.');
    assert.equal(templated.schedule.template.revision, 3);
    assert.deepEqual(templated.schedule.planVersions, [], 'Dự án mới chỉ có Khung tiến độ mẫu, chưa có Baseline');
    assert.equal(
        Object.values(templated.schedule.tasks).every(task => !task.plannedStart && !task.plannedFinish),
        true,
        'Snapshot mẫu chỉ giữ duration/dependency, không được giả lập lịch đã xác nhận.'
    );
    assert.equal(templated.startDates['9'], undefined, 'Không được giữ logic cũ tạo hạn cho Bước 9 không tồn tại');
}

function testProjectScheduleSetupDefaultsAndVersionIntent() {
    const { context } = createTrackerContext();
    const result = JSON.parse(vm.runInContext(`(() => {
        const fresh = {
            id: 'fresh',
            workflowStepIds: [1, 2],
            startDates: {},
            deadlines: {},
            schedule: { planVersions: [] }
        };
        const planned = {
            id: 'planned',
            workflowStepIds: [1, 2],
            startDates: { 1: '2026-09-01', 2: '2026-09-08' },
            deadlines: { 1: '2026-09-07', 2: '2026-09-18' },
            schedule: {
                baselinePlanId: 'planned_v0',
                planVersions: [{ id: 'planned_v0', schemaVersion: 2, kind: 'baseline', version: 0 }]
            }
        };
        const unversioned = {
            id: 'unversioned',
            workflowStepIds: [1],
            startDates: { 1: '2026-09-01' },
            deadlines: { 1: '2026-09-07' },
            schedule: { planVersions: [] }
        };
        return JSON.stringify({
            freshDefaults: getProjectScheduleSetupDefaults(fresh, '2026-08-29'),
            unversionedDefaults: getProjectScheduleSetupDefaults(unversioned, '2026-08-29'),
            plannedDefaults: getProjectScheduleSetupDefaults(planned, '1', '2026-08-29'),
            freshWithoutBaseline: resolveProjectScheduleVersionIntent(fresh, false),
            freshBaseline: resolveProjectScheduleVersionIntent(fresh, true),
            plannedRevision: resolveProjectScheduleVersionIntent(planned, false),
            plannedRebaseline: resolveProjectScheduleVersionIntent(planned, true)
        });
    })()`, context));

    assert.deepEqual(result.freshDefaults, {
        projectStartDate: '2026-08-29',
        projectEndDate: '',
        markAsBaseline: true,
        hasBaseline: false
    }, 'Lần thiết lập đầu phải gợi ý ngày bắt đầu nhưng chưa tự xác định ngày kết thúc, đồng thời bật Kế hoạch gốc.');
    assert.deepEqual(result.unversionedDefaults, {
        projectStartDate: '2026-09-01',
        projectEndDate: '2026-09-07',
        markAsBaseline: true,
        hasBaseline: false
    }, 'Dự án chưa có Baseline thật thì nút Kế hoạch gốc vẫn bật sẵn kể cả khi lịch chưa phiên bản hóa đã tồn tại.');
    assert.deepEqual(result.plannedDefaults, {
        projectStartDate: '2026-09-01',
        projectEndDate: '2026-09-07',
        markAsBaseline: false,
        hasBaseline: true
    }, 'Popup phải lấy đúng ngày hiện tại của thủ tục đang sửa, không lấy nhầm ngày kết thúc toàn dự án.');
    assert.equal(result.freshWithoutBaseline, null, 'Lần đầu tắt Kế hoạch gốc phải lưu lịch chưa phiên bản hóa, không tạo Revision giả.');
    assert.deepEqual(result.freshBaseline, { kind: 'baseline', setAsBaseline: true, version: 0 }, 'Lần đầu bật phải xác lập Baseline.');
    assert.deepEqual(result.plannedRevision, { kind: 'revision', setAsBaseline: false, version: 1 }, 'Lần sau mặc định phải tạo Revision.');
    assert.deepEqual(result.plannedRebaseline, { kind: 'revision', setAsBaseline: true, version: 1 }, 'Người dùng được chủ động chọn Revision mới làm Kế hoạch gốc mà không xóa lịch sử.');
}

async function testCreateNewProjectUsesToastWhenMediaUploadFails() {
    async function createProject(scope, failureMode) {
        const { context, elements } = createTrackerContext();
        const input = (value, files = []) => ({ value, files });
        const projectCode = `TPL-MEDIA-${scope}-${failureMode}`;
        elements.set('newProjCode', input(projectCode));
        elements.set('newProjShortName', input('Ảnh'));
        elements.set('newProjName', input('Dự án kiểm thử thông báo ảnh'));
        elements.set('newProjInvestor', input('Chủ đầu tư'));
        elements.set('newProjAddress', input('Đà Nẵng'));
        elements.set('newProjIndustrialPark', { ...input(''), dataset: {} });
        elements.set('newProjScaleDescription', input('10 ha'));
        elements.set('newProjProvince', input('Đà Nẵng'));
        elements.set('newProjScale', input('nhom-b'));
        elements.set('newProjConstructionLevel', input('cap-ii'));
        elements.set('newProjLogo', input('', [{ name: 'logo.png', type: 'image/png', size: 1024 }]));
        elements.set('newProjRenderings', input(''));

        const alerts = [];
        const toasts = [];
        context.alert = message => alerts.push(String(message));
        context.showProjectWorkflowToast = (message, type) => toasts.push({ message: String(message), type });
        context.canCreateProjectWorkspace = () => true;
        context.canDeleteTrackedProject = () => true;
        context.saveProjectsState = () => {};
        context.selectProject = () => {};
        context.showProjectDashboard = () => {};
        context.closeCompletedProjectCreateDrawer = () => {};
        context.projectsCloudRevision = 0;
        context.lastProjectsCloudFingerprint = '';
        context.getProjectsFingerprint = () => '';
        let flushCount = 0;
        context.window.flushDLegalProjectChanges = async () => {
            flushCount += 1;
            if (failureMode === 'metadata' && flushCount === 2) {
                return { ok: false, error: { message: 'Không thể lưu thông tin ảnh dự án.' } };
            }
            return { ok: true };
        };
        context.window.dLegalCloudStore.uploadProjectLogo = async () => {
            if (failureMode === 'upload') throw new Error('Không thể tải ảnh dự án.');
            return {
                name: 'logo.png',
                downloadUrl: 'https://assets.example.test/logo.png'
            };
        };
        context.window.dLegalCloudStore.archiveProject = async ({ projectId }) => ({
            ok: true,
            revision: 1,
            project: {
                ...JSON.parse(vm.runInContext(`JSON.stringify(projects.find(project => String(project.id) === ${JSON.stringify(String(projectId))}))`, context)),
                lifecycleStatus: 'archived'
            }
        });
        vm.runInContext(`
            trackerDashboardScope = ${JSON.stringify(scope)};
            projectCreationScheduleState.template = DLegalScheduleTemplate.createDefaultScheduleTemplate();
            projectCreationScheduleState.status = 'ready';
        `, context);

        await vm.runInContext('createNewProject()', context);
        return {
            alerts,
            toasts,
            projects: JSON.parse(vm.runInContext('JSON.stringify(projects)', context)),
            projectCode
        };
    }

    const expectedToast = {
        message: 'Đã tạo dự án. Nếu có nhu cầu thay đổi, vui lòng bổ sung lại trong phần Chỉnh sửa dự án.',
        type: 'success'
    };
    for (const scope of ['portfolio', 'completed']) {
        for (const failureMode of ['upload', 'metadata']) {
            const result = await createProject(scope, failureMode);
            assert.equal(result.alerts.length, 0, `Lỗi ảnh ${failureMode} sau khi tạo dự án ${scope} không được mở popup chặn thao tác.`);
            assert.deepEqual(result.toasts, [expectedToast], `Dự án ${scope}/${failureMode} phải hiển thị đúng một toast nhẹ: ${JSON.stringify(result.toasts)}`);
            const createdProject = result.projects.find(project => project.code === result.projectCode);
            assert.ok(createdProject, `Dự án ${scope}/${failureMode} phải được giữ lại khi bước ảnh gặp lỗi.`);
            if (scope === 'completed') {
                assert.equal(
                    createdProject.lifecycleStatus,
                    'archived',
                    `Dự án ${scope}/${failureMode} vẫn phải hoàn tất luồng lưu trữ sau khi retry đồng bộ.`
                );
            }
            if (failureMode === 'upload') {
                assert.equal(createdProject.logo, null, `Dự án ${scope}/${failureMode} không được tạo metadata khi upload thất bại.`);
            } else {
                assert.equal(
                    createdProject.logo?.downloadUrl,
                    'https://assets.example.test/logo.png',
                    `Dự án ${scope}/${failureMode} phải giữ metadata của tệp đã upload để có thể đồng bộ lại.`
                );
            }
        }
    }
}

async function testCompletedProjectCreationDoesNotSeedWorkflowItems() {
    const { context, elements } = createTrackerContext();
    const input = (value, files = []) => ({ value, files, dataset: {} });
    elements.set('newProjCode', input('COMPLETED-001'));
    elements.set('newProjShortName', input('Đã xong'));
    elements.set('newProjName', input('Dự án đã hoàn thành'));
    elements.set('newProjInvestor', input('Chủ đầu tư'));
    elements.set('newProjAddress', input('Đà Nẵng'));
    elements.set('newProjIndustrialPark', input(''));
    elements.set('newProjScaleDescription', input('10 ha'));
    elements.set('newProjProvince', input('Đà Nẵng'));
    elements.set('newProjScale', input('nhom-b'));
    elements.set('newProjConstructionLevel', input('cap-ii'));
    elements.set('newProjLogo', input(''));
    elements.set('newProjRenderings', input(''));
    vm.runInContext('trackerDashboardScope = "completed";', context);
    context.canCreateProjectWorkspace = () => true;
    context.canDeleteTrackedProject = () => true;
    context.saveProjectsState = () => {};
    context.window.flushDLegalProjectChanges = async () => ({ ok: true });
    context.updateProjectArchive = async projectId => {
        const project = context.projects.find(item => String(item.id) === String(projectId));
        if (project) {
            project.archived = true;
            project.lifecycleStatus = 'archived';
        }
        return true;
    };
    let scheduleTemplateCalls = 0;
    context.window.dLegalCloudStore.getDefaultScheduleTemplate = async () => {
        scheduleTemplateCalls += 1;
        return DLegalScheduleTemplate.createDefaultScheduleTemplate();
    };

    await vm.runInContext('createNewProject()', context);
    const createdProject = JSON.parse(vm.runInContext(
        'JSON.stringify(projects.find(project => project.code === "COMPLETED-001"))',
        context
    ));
    assert.equal(scheduleTemplateCalls, 0, 'Tạo dự án đã thực hiện không được tải Mẫu tiến độ ngầm.');
    assert.ok(createdProject, 'Dự án đã thực hiện phải được tạo.');
    assert.equal(createdProject.lifecycleStatus, 'archived');
    assert.equal(
        Object.values(createdProject.workflowWorkItems || {}).reduce((total, items) => total + items.length, 0),
        0,
        'Dự án đã thực hiện không được tự sinh 54 đầu việc.'
    );
    assert.deepEqual(createdProject.startDates, {});
    assert.deepEqual(createdProject.deadlines, {});
    assert.deepEqual(createdProject.stepDurations, {});
    assert.deepEqual(createdProject.schedule.planVersions, []);
}

function testTemplateCascadeProposalBehavior() {
    const { context } = createTrackerContext();
    const result = JSON.parse(vm.runInContext(`(() => {
        const project = projects[0];
        project.workflowStepIds = [1, 2, 3, 5, 8];
        project.startDates = { 1: '2026-05-01', 2: '2026-06-29' };
        project.deadlines = { 1: '2026-06-26', 2: '2026-08-28' };
        project.stepDurations = { 1: 41, 2: 45 };
        const template = DLegalScheduleTemplate.createDefaultScheduleTemplate();
        template.revision = 9;
        const fromStepTwo = buildTemplateCascadeProposal(project, 2, {
            plannedStartDate: '2026-07-06',
            plannedDeadlineDate: '2026-09-04',
            plannedDurationWorkingDays: 45
        }, template, '2026-08-11T00:00:00.000Z');
        const customAnchorTemplate = DLegalScheduleTemplate.createDefaultScheduleTemplate();
        customAnchorTemplate.anchorStepId = '5';
        const fromStepTwoWithCustomAnchor = buildTemplateCascadeProposal(project, 2, {
            plannedStartDate: '2026-07-06',
            plannedDeadlineDate: '2026-09-04',
            plannedDurationWorkingDays: 45
        }, customAnchorTemplate, '2026-08-11T00:00:00.000Z');
        const fromStepOne = buildTemplateCascadeProposal(project, 1, {
            plannedStartDate: '2026-07-06',
            plannedDeadlineDate: '2026-07-31',
            plannedDurationWorkingDays: 20
        }, DLegalScheduleTemplate.createDefaultScheduleTemplate(), '2026-08-11T00:00:00.000Z');
        return JSON.stringify({ fromStepTwo, fromStepTwoWithCustomAnchor, fromStepOne });
    })()`, context));

    assert.deepEqual(result.fromStepTwo.workflowStepIds, [1, 2, 3, 5, 8], 'Áp dụng lịch chuẩn chỉ được tính các thủ tục hiện đang áp dụng cho dự án');
    assert.equal(result.fromStepTwo.proposedSchedule.tasks.length, 5, 'Đề xuất chuẩn chỉ bao gồm thủ tục đang áp dụng');
    const byId = Object.fromEntries(result.fromStepTwo.proposedSchedule.tasks.map(task => [task.id, task]));
    assert.equal(byId['1'].plannedStart, '2026-05-01', 'Khi sửa Bước 2, mốc Bước 1 đã có phải được giữ nguyên');
    assert.equal(byId['2'].plannedStart, '2026-07-06', 'Khi sửa Bước 2, lịch vừa nhập phải là mốc cho các bước còn lại');
    assert.equal(byId['3'].plannedStart, '2026-07-06', 'Bước SS+0 phải được tính lại song song từ mốc mới');
    assert.equal(byId['5'].plannedStart, '2026-07-27', 'Bước SS+15 phải được tính theo ngày làm việc từ mốc mới');
    assert.equal(result.fromStepTwo.template.revision, 9, 'Đề xuất phải lưu revision của mẫu đã dùng');
    const customAnchorById = Object.fromEntries(result.fromStepTwoWithCustomAnchor.proposedSchedule.tasks.map(task => [task.id, task]));
    assert.equal(customAnchorById['2'].plannedStart, '2026-07-06', 'Mốc Bước 2 vừa lưu phải được giữ ngay cả khi Admin đổi bước neo của mẫu');
    assert.equal(customAnchorById['3'].plannedStart, '2026-07-06', 'Quan hệ song song vẫn phải được tính từ Bước 2 khi mẫu dùng mốc neo khác');
    assert.equal(customAnchorById['5'].plannedStart, '2026-07-27', 'Các bước theo sau phải bám liên kết của mẫu thay vì ngày neo cũ của Admin');
    const fromStepOneById = Object.fromEntries(result.fromStepOne.proposedSchedule.tasks.map(task => [task.id, task]));
    assert.equal(fromStepOneById['2'].plannedStart, '2026-08-03', 'Bước 2 phải bám deadline/thời lượng Bước 1 vừa lưu thay vì thời lượng cũ trong mẫu');
}

function testTemplateCascadeKeepsProjectTemplateSnapshot() {
    const { context } = createTrackerContext();
    const result = JSON.parse(vm.runInContext(`(() => {
        const originalTemplate = DLegalScheduleTemplate.createDefaultScheduleTemplate();
        originalTemplate.revision = 9;
        originalTemplate.workflowStepIds = ['1', '2', '10'];
        originalTemplate.customSteps = { '10': { title: 'Thỏa thuận cấp điện cho dự án' } };
        originalTemplate.tasks['10'] = {
            durationWorkingDays: 12,
            dependencies: [{ predecessorId: '2', type: 'FS', lagWorkingDays: 0 }]
        };
        const setup = buildProjectCreationScheduleSetup({
            mode: 'template',
            template: originalTemplate,
            anchorDate: '2026-06-29',
            appliedAt: '2026-08-11T00:00:00.000Z'
        });
        const project = { id: 71, ...setup };
        const newerGlobalTemplate = DLegalScheduleTemplate.createDefaultScheduleTemplate();
        newerGlobalTemplate.revision = 10;
        const proposal = buildTemplateCascadeProposal(project, 2, {
            plannedStartDate: '2026-07-06',
            plannedDeadlineDate: '2026-09-04',
            plannedDurationWorkingDays: 45
        }, newerGlobalTemplate, '2026-08-11T01:00:00.000Z');
        return JSON.stringify(proposal);
    })()`, context));

    assert.equal(result.template.revision, 9, 'Dự án phải dùng revision mẫu đã nhận khi tạo, không dùng mẫu chung vừa đổi.');
    assert.deepEqual(result.workflowStepIds, [1, 2, 10]);
    const customTask = result.proposedSchedule.tasks.find(task => task.id === '10');
    assert.equal(customTask.name, 'Thỏa thuận cấp điện cho dự án');
    assert.deepEqual(customTask.dependencies, [{ predecessorId: '2', type: 'FS', lagWorkingDays: 0 }]);
}

function testTemplateCascadeUsesExplicitSelectedRevision() {
    const { context } = createTrackerContext();
    const result = JSON.parse(vm.runInContext(`(() => {
        const storedTemplate = DLegalScheduleTemplate.createDefaultScheduleTemplate();
        storedTemplate.revision = 1;
        const setup = buildProjectCreationScheduleSetup({
            mode: 'template',
            template: storedTemplate,
            anchorDate: '2026-06-29',
            appliedAt: '2026-08-11T00:00:00.000Z'
        });
        const project = { id: 72, ...setup };
        const selectedRevision = DLegalScheduleTemplate.createDefaultScheduleTemplate();
        selectedRevision.revision = 4;
        selectedRevision.revisionName = 'IRC đã hoàn thành';
        selectedRevision.tasks['1'].durationWorkingDays = 12;
        selectedRevision.tasks['2'].durationWorkingDays = 10;
        selectedRevision.tasks['3'].durationWorkingDays = 7;
        selectedRevision.tasks['3'].dependencies = [{ predecessorId: '2', type: 'FS', lagWorkingDays: 2 }];
        const proposal = buildTemplateCascadeProposal(project, 2, {
            plannedStartDate: '2026-07-06',
            plannedDeadlineDate: '2026-09-04',
            plannedDurationWorkingDays: 45
        }, selectedRevision, '2026-08-11T01:00:00.000Z', { preferExplicitTemplate: true });
        return JSON.stringify(proposal);
    })()`, context));

    const byId = Object.fromEntries(result.proposedSchedule.tasks.map(task => [task.id, task]));
    assert.equal(result.template.revision, 4, 'Đề xuất phải ghi đúng Revision người dùng đã chọn');
    assert.equal(result.template.seedOnly, true, 'Revision được chọn chỉ được lưu như khung khởi tạo, không phải lịch bị khóa.');
    assert.equal(byId['1'].durationWorkingDays, 12, 'Thủ tục tiền nhiệm phải lấy thời lượng từ Revision mẫu đã chọn');
    assert.equal(byId['2'].plannedStart, '2026-07-06', 'Ngày bắt đầu mốc phải bám ngày neo khi sinh lịch theo Revision mẫu');
    assert.equal(byId['2'].durationWorkingDays, 10, 'Khi chọn Revision mẫu, thủ tục mốc phải được khởi tạo theo thời lượng Owner đã cấu hình');
    assert.equal(byId['2'].plannedFinish, '2026-07-17', 'Ngày kết thúc thủ tục mốc phải được sinh từ lịch của Revision mẫu');
    assert.equal(byId['3'].durationWorkingDays, 7, 'Thời lượng phải lấy từ Revision được chọn, không dùng snapshot cũ');
    assert.deepEqual(byId['3'].dependencies, [{ predecessorId: '2', type: 'FS', lagWorkingDays: 2 }], 'Dependency phải lấy từ Revision được chọn');
}

async function testTemplateCascadeAcceptanceBehavior() {
    const { context } = createTrackerContext();
    const result = JSON.parse(await vm.runInContext(`(async () => {
        const project = projects[0];
        project.workflowStepIds = [1, 2, 3, 5, 8];
        project.startDates = { 1: '2026-05-01', 2: '2026-06-29' };
        project.deadlines = { 1: '2026-06-26', 2: '2026-08-28' };
        project.stepDurations = { 1: 41, 2: 45 };
        const calls = [];
        saveProjectsState = () => calls.push({ type: 'save-draft' });
        window.flushDLegalProjectChanges = async () => {
            calls.push({ type: 'flush' });
            return { ok: true, revision: 17 };
        };
        window.getDLegalProjectsRevision = () => 17;
        window.dLegalCloudStore.getDefaultScheduleTemplate = async () => {
            const template = DLegalScheduleTemplate.createDefaultScheduleTemplate();
            template.revision = 11;
            return template;
        };
        window.dLegalCloudStore.acceptProjectScheduleProposal = async payload => {
            calls.push({ type: 'accept', payload });
            return { ok: true, revision: 18, project: { ...project, schedule: { ...project.schedule } } };
        };
        window.applyDLegalProjectAggregateMutation = mutation => {
            calls.push({ type: 'apply', proposalCount: mutation.project.schedule.proposals.length });
            return true;
        };
        await applyTemplateCascadeAfterAnchorSave(project, 2, {
            plannedStartDate: '2026-07-06',
            plannedDeadlineDate: '2026-09-04',
            plannedDurationWorkingDays: 45
        });
        return JSON.stringify({ calls, proposal: project.schedule.proposals[0] });
    })()`, context));

    assert.deepEqual(result.calls.map(call => call.type), ['save-draft', 'flush', 'accept', 'apply'], 'Bước mốc phải lưu đề xuất trước khi xác nhận qua RPC');
    assert.equal(result.calls[2].payload.expectedRevision, 17, 'Chấp nhận đề xuất phải dùng revision sau khi đồng bộ bản nháp');
    assert.equal(result.calls[2].payload.proposalId, result.proposal.id, 'RPC phải xác nhận chính đề xuất vừa tạo');
    assert.equal(result.proposal.template.revision, 11, 'Đề xuất đã xác nhận phải lưu revision mẫu hiện hành');
}

async function testTemplateCascadeAcceptsRevisionZeroExplicitly() {
    const { context } = createTrackerContext();
    const result = JSON.parse(await vm.runInContext(`(async () => {
        const project = projects[0];
        project.workflowStepIds = [1, 2, 3];
        project.schedule = { tasks: {}, proposals: [] };
        let historicalCalls = 0;
        window.dLegalCloudStore.getDefaultScheduleTemplate = async () => DLegalScheduleTemplate.createDefaultScheduleTemplate();
        window.dLegalCloudStore.getDefaultScheduleTemplateRevision = async () => {
            historicalCalls += 1;
            throw new Error('Revision 0 không được tải qua endpoint lịch sử');
        };
        window.dLegalCloudStore.acceptProjectScheduleProposal = async payload => ({
            ok: true, revision: 2, project: { ...project, schedule: { ...project.schedule } }, payload
        });
        saveProjectsState = () => {};
        window.flushDLegalProjectChanges = async () => ({ ok: true });
        window.getDLegalProjectsRevision = () => 1;
        window.applyDLegalProjectAggregateMutation = () => true;
        const accepted = await applyTemplateCascadeAfterAnchorSave(project, 1, {
            plannedStartDate: '2026-06-29',
            plannedDeadlineDate: '2026-08-28',
            plannedDurationWorkingDays: 45
        }, 0);
        return JSON.stringify({ historicalCalls, proposal: project.schedule.proposals[0], accepted });
    })()`, context));
    assert.equal(result.historicalCalls, 0, 'Revision 0 phải dùng mẫu hiện hành, không bị xem là chưa chọn hoặc revision lịch sử');
    assert.equal(result.proposal.template.revision, 0);
}

function testInitialWorkflowProcedureConfigurationBehavior() {
    const { context } = createTrackerContext();
    const configured = JSON.parse(vm.runInContext(`(() => {
        const project = projects[0];
        const legacyStepIds = getTrackerSteps({ id: 'legacy-project' }).map(step => step.id);
        project.workflowStepIds = [1, 2, 5];
        project.step_5_iterations = ['initial', 'amendment_1'];
        project.step_5_active_iteration = 'amendment_1';
        project.customStepItems = {
            '5__amendment_1': [{ key: 'custom_ke_hoach', text: 'Kế hoạch điều chỉnh', isCustom: true }]
        };
        project.itemComments = {
            '5__amendment_1': { custom_ke_hoach: [{ content: 'Giữ lại ghi chú', createdAt: '2026-08-10T00:00:00.000Z' }] }
        };
        const workItemId = getProjectWorkItemId(project.id, 5, 'submission__amendment_1');
        getProjectWorkItemMap(project.id).set(workItemId, {
            id: workItemId,
            projectId: String(project.id),
            stepId: 5,
            itemKey: 'submission__amendment_1',
            status: 'completed',
            revisions: [{ id: 'revision-ke-qua', files: [{ name: 'ket-qua.pdf' }] }]
        });

        const updated = applyProjectInitialWorkflowStepSelection(project, [8, 2, 2, 99]);
        const hiddenStepIds = getTrackerSteps(project).map(step => step.id);
        const fallbackStepId = getProjectWorkflowFallbackStepId(project, 5);
        const invalid = applyProjectInitialWorkflowStepSelection(project, []);
        const afterInvalidStepIds = getTrackerSteps(project).map(step => step.id);
        const restored = applyProjectInitialWorkflowStepSelection(project, [5, 2]);
        const restoredStepIds = getTrackerSteps(project).map(step => step.id);
        const restoredCurrentStepId = getProjectWorkflowFallbackStepId(project, 5);

        return JSON.stringify({
            updated,
            legacyStepIds,
            hiddenStepIds,
            fallbackStepId,
            invalid,
            afterInvalidStepIds,
            restored,
            restoredStepIds,
            restoredCurrentStepId,
            iterations: project.step_5_iterations,
            activeIteration: project.step_5_active_iteration,
            customItem: project.customStepItems['5__amendment_1'][0].text,
            comment: project.itemComments['5__amendment_1'].custom_ke_hoach[0].content,
            revisionFile: getProjectWorkItemMap(project.id).get(workItemId).revisions[0].files[0].name
        });
    })()`, context));

    assert.deepEqual(configured.updated, { ok: true, stepIds: [2, 8] }, 'Cấp mới phải lưu đúng các bước hợp lệ theo thứ tự chuẩn');
    assert.deepEqual(configured.legacyStepIds, [1, 2, 3, 4, 5, 6, 7, 8], 'Dự án cũ chưa có cấu hình phải mặc định đủ tám thủ tục');
    assert.deepEqual(configured.hiddenStepIds, [2, 8], 'Chọn hai thủ tục phải chỉ hiển thị đúng hai thủ tục trong luồng hiện hành');
    assert.equal(configured.fallbackStepId, 2, 'Bỏ thủ tục đang xem phải chuyển về thủ tục áp dụng đầu tiên');
    assert.deepEqual(configured.invalid, { ok: false, stepIds: [2, 8] }, 'Không được cho phép cấu hình thủ tục trống');
    assert.deepEqual(configured.afterInvalidStepIds, [2, 8], 'Lưu cấu hình rỗng không được làm đổi luồng hiện hành');
    assert.deepEqual(configured.restored, { ok: true, stepIds: [2, 5] });
    assert.deepEqual(configured.restoredStepIds, [2, 5], 'Chọn lại thủ tục phải đưa thủ tục đó trở lại luồng hiện hành');
    assert.equal(configured.restoredCurrentStepId, 5, 'Thủ tục đang xem vẫn được giữ khi còn thuộc cấu hình mới');
    assert.deepEqual(configured.iterations, ['initial', 'amendment_1'], 'Ẩn thủ tục không được xóa đợt điều chỉnh');
    assert.equal(configured.activeIteration, 'amendment_1', 'Ẩn thủ tục không được đổi đợt điều chỉnh đang mở');
    assert.equal(configured.customItem, 'Kế hoạch điều chỉnh', 'Ẩn thủ tục không được xóa đầu việc tùy chỉnh');
    assert.equal(configured.comment, 'Giữ lại ghi chú', 'Ẩn thủ tục không được xóa ghi chú');
    assert.equal(configured.revisionFile, 'ket-qua.pdf', 'Ẩn thủ tục không được xóa revision hay hồ sơ');
}

async function testChecklistCommentModalFailureBehavior() {
    const { context, elements } = createTrackerContext();
    const modal = {
        hidden: false,
        classList: {
            add(name) { if (name === 'hidden') modal.hidden = true; },
            remove(name) { if (name === 'hidden') modal.hidden = false; }
        }
    };
    const input = { value: 'Nội dung mới chưa lưu được' };
    elements.set('checklistCommentModal', modal);
    elements.set('checklistCommentInput', input);
    const result = JSON.parse(await vm.runInContext(`(async () => {
        const project = projects[0];
        project.itemComments = { 2: { 0: { text: 'Nội dung cũ', done: false } } };
        globalThis.canEditProjectWorkspace = () => true;
        globalThis.renderTracker = () => {};
        globalThis.selectProject = () => {};
        globalThis.showProjectWorkflowToast = () => {};
        window.dLegalProjectSync = {
            async saveComment() {
                return { ok: false, reason: 'write-error', error: new Error('Mất kết nối') };
            }
        };
        activeCommentTarget = {
            projId: project.id,
            stepId: 2,
            itemIndex: 0,
            iterationId: 'initial'
        };
        await saveChecklistCommentFromModal();
        return JSON.stringify({
            modalHidden: document.getElementById('checklistCommentModal').hidden,
            activeTarget: activeCommentTarget,
            finalComment: getChecklistComment(project, 2, 0, 'initial')
        });
    })()`, context));

    assert.equal(result.modalHidden, false, 'Lưu Comment lỗi phải giữ modal mở để người dùng thử lại');
    assert.notEqual(result.activeTarget, null, 'Lưu Comment lỗi phải giữ đúng đầu việc đang chỉnh sửa');
    assert.deepEqual(result.finalComment, { text: 'Nội dung cũ', done: false }, 'Lưu lỗi phải hoàn tác dữ liệu cũ');
}

function testSelectProjectIdNormalizationBehavior() {
    const { context, elements } = createTrackerContext();
    const selectProjectSource = vm.runInContext('selectProject.toString()', context);
    includes(
        selectProjectSource,
        'String(previousProjectId) !== String(proj.id)',
        'So sánh dự án hiện tại phải chuẩn hóa ID số/chuỗi trước khi quyết định reset bước'
    );
    elements.set('trackerProjectDetailView', {
        innerHTML: '',
        classList: { add() {}, remove() {} },
        querySelector() { return null; }
    });
    const result = vm.runInContext(`(() => {
        projects[0].id = 42;
        currentActiveProjectId = 42;
        const derivedStepId = getDerivedProjectActiveStepId(projects[0]);
        const preservedStepId = derivedStepId === 4 ? 5 : 4;
        currentActiveStepId = preservedStepId;
        globalThis.renderTrackerProjectsSubNav = () => {};
        globalThis.hydrateProjectRenderings = () => {};
        globalThis.ensureProjectWorkItemsSubscription = () => {};
        globalThis.ensureProjectAssignableMembers = () => {};
        selectProject('42');
        return { activeProjectId: currentActiveProjectId, activeStepId: currentActiveStepId, preservedStepId };
    })()`, context);

    assert.equal(result.activeProjectId, 42, 'ID chuỗi phải resolve về đúng ID thật của dự án');
    assert.equal(result.activeStepId, result.preservedStepId, 'Mở lại cùng dự án bằng ID chuỗi không được tự nhảy về bước khác');

    const mineScopeResult = vm.runInContext(`(() => {
        trackerDashboardScope = 'mine';
        selectProject('42');
        return trackerDashboardScope;
    })()`, context);
    assert.equal(mineScopeResult, 'mine', 'Khi chọn dự án từ scope mine, trackerDashboardScope phải được giữ nguyên');

    const avatarHtml = vm.runInContext('renderProjectAssigneeAvatar(null)', context);
    assert.ok(avatarHtml.includes('pwi-assignee-avatar'), 'renderProjectAssigneeAvatar(null) phải render an toàn không throw exception');
}

function testProcedureIterationIntegrityBehavior() {
    const { context } = createTrackerContext();
    const result = JSON.parse(vm.runInContext(`(() => {
        const project = projects[0];
        let confirmCount = 0;
        let savedCount = 0;
        const toasts = [];
        window.confirm = () => {
            confirmCount += 1;
            return true;
        };
        globalThis.saveProjectsState = () => { savedCount += 1; };
        globalThis.selectProject = () => {};
        globalThis.showProjectWorkflowToast = (message, tone) => toasts.push({ message, tone });

        project.step_2_iterations = ['initial', 'amendment_1', 'amendment_2'];
        project.step_2_active_iteration = 'initial';
        const baseMarkup = renderStepIterationControl(project, 2);
        deleteStepIteration(project.id, 2, 'initial');
        const baseIterations = [...project.step_2_iterations];
        project.step_3_iterations = ['original', 'initial', 'amendment_1', 'amendment_1'];
        const normalizedLegacyIterations = getStepIterations(project, 3);
        project.step_4_iterations = [
            'amendment_0',
            'amendment_01',
            'amendment_2',
            'revision_3',
            'original',
            'amendment_2',
            'amendment_1000001'
        ];
        const normalizedCorruptedIterations = getStepIterations(project, 4);

        project.step_2_iterations = ['initial', 'amendment_1', 'amendment_2'];
        project.step_2_active_iteration = 'amendment_2';
        deleteStepIteration(project.id, 2, 'amendment_2');
        addStepIteration(project.id, 2);

        return JSON.stringify({
            baseMarkupHasDelete: baseMarkup.includes('deleteStepIteration'),
            baseIterations,
            confirmCount,
            savedCount,
            finalIterations: project.step_2_iterations,
            activeIteration: project.step_2_active_iteration,
            normalizedLegacyIterations,
            normalizedCorruptedIterations,
            toasts
        });
    })()`, context));

    assert.equal(result.baseMarkupHasDelete, false, 'Lần cấp phép gốc dùng ID initial không được hiện nút xóa');
    assert.deepEqual(result.baseIterations, ['initial', 'amendment_1', 'amendment_2'], 'Không được xóa lần cấp phép gốc');
    assert.deepEqual(result.normalizedLegacyIterations, ['initial', 'amendment_1'], 'Hai alias original/initial không được tạo hai lựa chọn CP lần đầu');
    assert.deepEqual(
        result.normalizedCorruptedIterations,
        ['initial', 'amendment_2'],
        'Danh sách iteration hỏng chỉ được giữ base và amendment_N hợp lệ'
    );
    assert.equal(result.confirmCount, 1, 'Chỉ lần điều chỉnh hợp lệ mới được hỏi xác nhận xóa');
    assert.equal(result.savedCount, 2, 'Xóa và tạo lại lần điều chỉnh phải lưu đúng hai thay đổi');
    assert.deepEqual(
        result.finalIterations,
        ['initial', 'amendment_1', 'amendment_3'],
        'ID lần điều chỉnh mới phải tăng đơn điệu, không tái dùng ID đã xóa'
    );
    assert.equal(result.activeIteration, 'amendment_3');
}

function testCompletedProjectAmendmentLabelsStayContinuousAfterDeletion() {
    const { context } = createTrackerContext();
    const result = JSON.parse(vm.runInContext(`(() => {
        const project = projects[0];
        project.step_1_iterations = ['initial', 'amendment_1', 'amendment_4'];
        project.step_1_active_iteration = 'amendment_4';
        const iterationTabs = { innerHTML: '' };
        const modal = {
            querySelector(selector) {
                if (selector === '#projectAcceptanceResultIterationTabs') return iterationTabs;
                return { hidden: false };
            }
        };
        renderProjectAcceptanceResultIterationTabs(modal, project, 1, 'amendment_4');
        const metadata = getProjectProcedureResultMetadata(project, 'procedure-1-amendment_4');
        const item = getProjectResultItemDefinition(project, 'procedure-1-amendment_4');
        const state = getProjectResultPortfolioState(project.id);
        state.status = 'ready';
        state.documents = [];
        state.acceptanceResults = [{
            id: 'result-amendment-4',
            projectId: project.id,
            itemId: 'procedure-1-amendment_4',
            subject: 'Kết quả điều chỉnh hiện hành',
            files: [{ id: 'file-amendment-4', name: 'ket-qua.docx' }]
        }, {
            id: 'result-archived-amendment-2',
            projectId: project.id,
            itemId: 'procedure-1-amendment_2',
            subject: 'Kết quả đợt đã xóa',
            files: [{ id: 'file-amendment-2', name: 'ket-qua-cu.docx' }]
        }];
        const completedCell = renderTrackerCompletedResultCell(project, TRACKER_COMPLETED_RESULT_COLUMNS[0]);
        return JSON.stringify({
            tabs: iterationTabs.innerHTML,
            metadata,
            itemTitle: item.title,
            completedCell
        });
    })()`, context));

    includes(result.tabs, '>Điều chỉnh 2<', 'Đợt đang áp dụng phải hiển thị số liên tục sau khi một đợt cũ bị xóa');
    assert.equal(result.tabs.includes('>Điều chỉnh 4<'), false, 'Không được lộ mã nội bộ cũ làm số đợt hiển thị');
    assert.equal(result.metadata.iterationLabel, 'Điều chỉnh 2', 'Metadata của đợt hiện hành phải dùng số hiển thị liên tục');
    assert.equal(result.itemTitle, 'Bước 1 · Điều chỉnh 2', 'Tiêu đề kết quả phải khớp số đợt hiển thị liên tục');
    includes(result.completedCell, '>Điều chỉnh 2<', 'Ô ma trận Dự án đã thực hiện phải dùng số đợt liên tục');
    assert.equal(result.completedCell.includes('>Điều chỉnh 4<'), false, 'Ô ma trận không được hiển thị mã nội bộ làm số đợt');
    includes(result.completedCell, 'openProjectAcceptanceResultDialog(&quot;Dự án KCN 1&quot;, &quot;procedure-1-amendment_4&quot;)', 'Nút sửa trong ma trận phải mở đợt điều chỉnh đang áp dụng');
    assert.equal(result.completedCell.includes('openProjectAcceptanceResultDialog(&quot;Dự án KCN 1&quot;, &quot;procedure-1-amendment_2&quot;)'), false, 'Nút sửa không được mở đợt đã xóa khỏi quy trình');
}

function testLegacyIterationCustomizationFallbackAndCopyOnWrite() {
    const { context } = createTrackerContext();
    const result = JSON.parse(vm.runInContext(`(() => {
        const project = projects[0];
        const baseItems = STEP_DOCUMENTS[2];
        const renamedBaseKey = baseItems[0].key || 'base_2_0';
        const inheritedDeletedKey = baseItems[1].key || 'base_2_1';
        const amendmentDeletedKey = baseItems[2].key || 'base_2_2';
        const legacyCustom = { key: 'legacy_custom_item', text: 'Đầu việc tùy chỉnh legacy', isCustom: true };
        project.step_2_iterations = ['initial', 'amendment_1'];
        project.step_2_active_iteration = 'amendment_1';
        project.customStepItems = { 2: [legacyCustom] };
        project.deletedStepItemKeys = { 2: [inheritedDeletedKey] };
        project.stepItemTitleOverrides = { 2: { [renamedBaseKey]: 'Tên legacy dùng chung' } };
        project.itemComments = { 2: { 0: { text: 'Comment legacy', done: false } } };

        globalThis.confirm = () => true;
        globalThis.saveProjectsState = () => {};
        globalThis.selectProject = () => {};
        globalThis.showProjectWorkflowToast = () => {};

        const beforeItems = getStepDocuments(project, 2).map(item => ({ key: item.key, text: item.text }));
        const beforeComment = getChecklistComment(project, 2, 0);

        document.querySelectorAll = selector => selector === '.pwi-edit-item-title-input'
            ? [{ dataset: { itemIndex: '0' }, value: 'Tên riêng amendment' }]
            : [];
        saveBatchEditWorkItemTitles(project.id, 2);
        setChecklistCommentValue(project, 2, 0, { text: 'Comment riêng amendment', done: true }, 'amendment_1');

        let amendmentItems = getStepDocuments(project, 2);
        deleteCustomWorkItem(
            project.id,
            2,
            amendmentItems.findIndex(item => item.key === legacyCustom.key)
        );
        amendmentItems = getStepDocuments(project, 2);
        deleteCustomWorkItem(
            project.id,
            2,
            amendmentItems.findIndex(item => item.key === amendmentDeletedKey)
        );

        const afterAmendmentItems = getStepDocuments(project, 2).map(item => ({ key: item.key, text: item.text }));
        const amendmentComment = getChecklistComment(project, 2, 0, 'amendment_1');
        project.step_2_active_iteration = 'initial';
        const afterBaseItems = getStepDocuments(project, 2).map(item => ({ key: item.key, text: item.text }));
        const baseComment = getChecklistComment(project, 2, 0, 'initial');

        return JSON.stringify({
            renamedBaseKey,
            inheritedDeletedKey,
            amendmentDeletedKey,
            beforeItems,
            beforeComment,
            afterAmendmentItems,
            afterBaseItems,
            amendmentComment,
            baseComment,
            scopedCustomItems: project.customStepItems['2__amendment_1'],
            scopedDeletedKeys: project.deletedStepItemKeys['2__amendment_1'],
            scopedTitleOverrides: project.stepItemTitleOverrides['2__amendment_1'],
            scopedComments: project.itemComments['2__amendment_1']
        });
    })()`, context));

    assert.equal(result.beforeItems.some(item => item.key === 'legacy_custom_item'), true, 'Amendment chưa tách phải đọc custom item legacy');
    assert.equal(result.beforeItems.some(item => item.key === result.inheritedDeletedKey), false, 'Amendment chưa tách phải kế thừa danh sách xóa legacy');
    assert.equal(result.beforeItems.find(item => item.key === result.renamedBaseKey)?.text, 'Tên legacy dùng chung');
    assert.deepEqual(result.beforeComment, { text: 'Comment legacy', done: false });

    assert.equal(result.afterAmendmentItems.some(item => item.key === 'legacy_custom_item'), false, 'Xóa ở amendment phải tạo bản riêng');
    assert.equal(result.afterAmendmentItems.some(item => item.key === result.amendmentDeletedKey), false);
    assert.equal(result.afterAmendmentItems.find(item => item.key === result.renamedBaseKey)?.text, 'Tên riêng amendment');
    assert.deepEqual(result.amendmentComment, { text: 'Comment riêng amendment', done: true });

    assert.equal(result.afterBaseItems.some(item => item.key === 'legacy_custom_item'), true, 'Sửa amendment không được đổi custom item base');
    assert.equal(result.afterBaseItems.some(item => item.key === result.amendmentDeletedKey), true, 'Xóa ở amendment không được xóa đầu việc base');
    assert.equal(result.afterBaseItems.find(item => item.key === result.renamedBaseKey)?.text, 'Tên legacy dùng chung');
    assert.deepEqual(result.baseComment, { text: 'Comment legacy', done: false });
    assert.deepEqual(result.scopedCustomItems, []);
    assert.deepEqual(result.scopedDeletedKeys.sort(), [result.amendmentDeletedKey, result.inheritedDeletedKey].sort());
    assert.equal(result.scopedTitleOverrides[result.renamedBaseKey], 'Tên riêng amendment');
    assert.deepEqual(result.scopedComments[0], { text: 'Comment riêng amendment', done: true });
}

function testProcedureIterationScopedCustomizationBehavior() {
    const { context } = createTrackerContext();
    const result = JSON.parse(vm.runInContext(`(() => {
        const project = projects[0];
        const baseItem = STEP_DOCUMENTS[2][0];
        const baseKey = baseItem.key || 'base_2_0';
        project.step_2_iterations = ['initial', 'amendment_1'];
        project.customStepItems = {
            2: [{ key: 'custom_initial', text: 'Đầu việc riêng bản gốc', isCustom: true }],
            '2__amendment_1': [{ key: 'custom_amendment', text: 'Đầu việc riêng điều chỉnh', isCustom: true }]
        };
        project.deletedStepItemKeys = { 2: [baseKey] };
        project.stepItemTitleOverrides = {
            '2__amendment_1': { [baseKey]: 'Tên riêng của lần điều chỉnh' }
        };
        project.itemComments = {
            2: { 0: { text: 'Comment bản gốc', done: false } },
            '2__amendment_1': { 0: { text: 'Comment lần điều chỉnh', done: true } }
        };
        project.completedSteps = [2];
        project.checkedItems = { 2: [0] };
        project.stepAssignees = { 2: 'Người phụ trách dữ liệu cũ' };

        project.step_2_active_iteration = 'initial';
        const initialItems = getStepDocuments(project, 2).map(item => ({ key: item.key, text: item.text }));
        const initialComment = getChecklistComment(project, 2, 0);
        const initialRecord = getProjectWorkItemRecord(project, 2, 0, baseItem);
        project.step_2_active_iteration = 'amendment_1';
        const amendmentItems = getStepDocuments(project, 2).map(item => ({ key: item.key, text: item.text }));
        const amendmentComment = getChecklistComment(project, 2, 0);
        const amendmentRecord = getProjectWorkItemRecord(project, 2, 0, baseItem);
        return JSON.stringify({
            baseKey,
            initialItems,
            amendmentItems,
            initialComment,
            amendmentComment,
            initialRecord,
            amendmentRecord
        });
    })()`, context));

    assert.equal(result.initialItems.some(item => item.key === result.baseKey), false, 'Xóa đầu việc ở bản gốc chỉ áp dụng cho bản gốc');
    assert.equal(result.initialItems.some(item => item.key === 'custom_initial'), true);
    assert.equal(result.initialItems.some(item => item.key === 'custom_amendment'), false, 'Custom item của lần điều chỉnh không được rò sang bản gốc');
    assert.equal(result.amendmentItems.some(item => item.key === result.baseKey && item.text === 'Tên riêng của lần điều chỉnh'), true);
    assert.equal(result.amendmentItems.some(item => item.key === 'custom_initial'), false, 'Custom item bản gốc không được rò sang lần điều chỉnh');
    assert.equal(result.amendmentItems.some(item => item.key === 'custom_amendment'), true);
    assert.deepEqual(result.initialComment, { text: 'Comment bản gốc', done: false });
    assert.deepEqual(result.amendmentComment, { text: 'Comment lần điều chỉnh', done: true }, 'Comment phải tách riêng theo lần thủ tục');
    assert.equal(result.initialRecord.status, 'completed', 'Bản gốc vẫn phải đọc trạng thái hoàn thành từ dữ liệu cũ');
    assert.equal(result.initialRecord.legacyAssigneeLabel, 'Người phụ trách dữ liệu cũ');
    assert.equal(result.amendmentRecord.status, 'not_started', 'Lần điều chỉnh mới không được kế thừa trạng thái hoàn thành của bản gốc');
    assert.equal(result.amendmentRecord.legacyAssigneeLabel, '', 'Lần điều chỉnh mới không được kế thừa người phụ trách của bản gốc');
}

function testCustomWorkItemsParticipateInProjectViews() {
    const { context } = createTrackerContext();
    const result = JSON.parse(vm.runInContext(`(() => {
        const project = projects[0];
        project.step_2_active_iteration = 'initial';
        const baselineProjection = getDerivedProjectWorkflowProjection(project);
        const baselineSummary = getProjectProcedureSummary(project);
        const baselineAssignment = getStepAssignmentSummary(project, 2);
        const customItem = { key: 'custom_dashboard_item', text: 'Đầu việc tùy chỉnh cần theo dõi', isCustom: true };
        project.customStepItems = { 2: [customItem] };
        const items = getStepDocuments(project, 2);
        const itemIndex = items.findIndex(item => item.key === customItem.key);
        const id = getProjectWorkItemId(project.id, 2, customItem.key);
        getProjectWorkItemMap(project.id).set(id, {
            id,
            projectId: String(project.id),
            stepId: 2,
            itemKey: customItem.key,
            title: customItem.text,
            status: PROJECT_WORK_ITEM_STATUS.IN_PROGRESS,
            assigneeUid: 'editor-1',
            assigneeName: 'Nguyễn An',
            assigneeUids: ['editor-1'],
            assigneeNames: ['Nguyễn An'],
            stateRevision: 1
        });
        const projection = getDerivedProjectWorkflowProjection(project);
        const summary = getProjectProcedureSummary(project);
        const assignment = getStepAssignmentSummary(project, 2);
        const myWorkRows = getTrackerMyWorkRows();
        const report = buildProjectReportHtml(project);
        return JSON.stringify({
            projectionDelta: projection.totalItems - baselineProjection.totalItems,
            summaryDelta: summary.total - baselineSummary.total,
            assignmentTotalDelta: assignment.total - baselineAssignment.total,
            assignmentAssignedDelta: assignment.assigned - baselineAssignment.assigned,
            myWorkHasCustom: myWorkRows.some(row => row.item.key === customItem.key && row.itemIndex === itemIndex),
            reportHasCustom: report.includes(customItem.text)
        });
    })()`, context));

    assert.equal(result.projectionDelta, 1, 'Custom item phải tham gia phép tính tiến độ dự án');
    assert.equal(result.summaryDelta, 1, 'Custom item phải tham gia số liệu tổng quan');
    assert.equal(result.assignmentTotalDelta, 1, 'Custom item phải tham gia thống kê phân công');
    assert.equal(result.assignmentAssignedDelta, 1);
    assert.equal(result.myWorkHasCustom, true, 'Custom item được giao phải xuất hiện trong Công việc của tôi');
    assert.equal(result.reportHasCustom, true, 'Báo cáo dự án phải liệt kê custom item');
}

function testCustomWorkItemDeletionPreservesCommentAlignment() {
    const { context } = createTrackerContext();
    const result = JSON.parse(vm.runInContext(`(() => {
        const project = projects[0];
        const first = { key: 'custom_comment_a', text: 'Đầu việc A', isCustom: true };
        const second = { key: 'custom_comment_b', text: 'Đầu việc B', isCustom: true };
        project.customStepItems = { 2: [first, second] };
        const baseCount = (STEP_DOCUMENTS[2] || []).length;
        project.itemComments = {
            2: {
                [baseCount]: { text: 'Comment A', done: false },
                [baseCount + 1]: { text: 'Comment B', done: true }
            }
        };
        globalThis.confirm = () => true;
        globalThis.saveProjectsState = () => {};
        globalThis.selectProject = () => {};
        globalThis.showProjectWorkflowToast = () => {};
        deleteCustomWorkItem(project.id, 2, baseCount);
        const remainingItems = getStepDocuments(project, 2);
        return JSON.stringify({
            remainingCustomKeys: remainingItems.filter(item => item.isCustom).map(item => item.key),
            shiftedComment: getChecklistComment(project, 2, baseCount),
            staleComment: getChecklistComment(project, 2, baseCount + 1)
        });
    })()`, context));

    assert.deepEqual(result.remainingCustomKeys, ['custom_comment_b']);
    assert.deepEqual(result.shiftedComment, { text: 'Comment B', done: true }, 'Comment phải đi cùng đúng đầu việc sau khi xóa hàng trước');
    assert.equal(result.staleComment, null, 'Không được để lại Comment ở index cũ sau khi dồn hàng');
}

function testWorkItemDeletionPreservesLegacyCompletionAlignment() {
    const { context } = createTrackerContext();
    const result = JSON.parse(vm.runInContext(`(() => {
        const project = projects[0];
        project.step_2_active_iteration = 'initial';
        globalThis.confirm = () => true;
        globalThis.saveProjectsState = () => {};
        globalThis.selectProject = () => {};
        globalThis.showProjectWorkflowToast = () => {};

        const originalItems = getStepDocuments(project, 2);
        const completedSingleKey = originalItems[2].key;
        project.checkedItems = { 2: [2] };
        deleteCustomWorkItem(project.id, 2, 0);
        const afterSingle = getStepDocuments(project, 2);
        const singleCompletedIndex = project.checkedItems[2][0];

        project.customStepItems = {};
        project.deletedStepItemKeys = {};
        project.stepItemTitleOverrides = {};
        project.itemComments = {};
        const resetItems = getStepDocuments(project, 2);
        const completedBatchKeys = [resetItems[1].key, resetItems[3].key];
        project.checkedItems = { 2: [1, 3] };
        document.querySelectorAll = selector => selector === '.pwi-delete-item-checkbox:checked'
            ? [{ dataset: { itemIndex: '0' } }, { dataset: { itemIndex: '2' } }]
            : [];
        confirmBatchDeleteWorkItems(project.id, 2);
        const afterBatch = getStepDocuments(project, 2);

        return JSON.stringify({
            completedSingleKey,
            singleCompletedIndex,
            singleCompletedKeyAfterDelete: afterSingle[singleCompletedIndex]?.key,
            completedBatchKeys,
            batchCompletedIndices: project.checkedItems[2],
            batchCompletedKeysAfterDelete: project.checkedItems[2].map(index => afterBatch[index]?.key)
        });
    })()`, context));

    assert.equal(result.singleCompletedKeyAfterDelete, result.completedSingleKey, 'Xóa đơn không được làm mất hoặc gắn nhầm trạng thái hoàn thành');
    assert.deepEqual(result.batchCompletedIndices, [0, 1], 'Xóa nhiều dòng phải dồn lại index trạng thái hoàn thành');
    assert.deepEqual(result.batchCompletedKeysAfterDelete, result.completedBatchKeys, 'Xóa nhiều dòng phải giữ trạng thái theo đúng identity đầu việc');
}

async function testCustomWorkItemAssigneeOptionsRefreshAfterAsyncLoad() {
    const { context, elements } = createTrackerContext();
    const select = { value: '', innerHTML: '' };
    elements.set('addCustomWorkItemAssigneeInput', select);
    const optionsHtml = await vm.runInContext(`(async () => {
        globalThis.refreshProjectWorkflowView = () => {};
        window.dLegalCloudStore.listAssignableMembers = async () => [
            { uid: 'editor-2', displayName: 'Trần Bình', role: 'editor' }
        ];
        populateAddCustomWorkItemAssigneeOptions();
        await ensureProjectAssignableMembers({ force: true });
        return document.getElementById('addCustomWorkItemAssigneeInput').innerHTML;
    })()`, context);

    includes(optionsHtml, 'value="editor-2"', 'Modal thêm đầu việc phải cập nhật danh sách người phụ trách sau khi tải bất đồng bộ xong');
    includes(optionsHtml, 'Trần Bình', 'Tên thành viên vừa tải phải xuất hiện mà không cần đóng/mở lại modal');
}

async function testCustomWorkItemCreationAssignmentAndFailureBehavior() {
    const { context, elements } = createTrackerContext();
    const resultJson = await vm.runInContext(`(async () => {
        const project = projects[0];
        projectWorkflowState.members = [{ uid: 'editor-2', displayName: 'Trần Bình', role: 'editor' }];
        const toasts = [];
        const assignmentPayloads = [];
        let saveCount = 0;
        globalThis.saveProjectsState = () => { saveCount += 1; };
        globalThis.selectProject = () => {};
        globalThis.showProjectWorkflowToast = (message, tone) => toasts.push({ message, tone });
        globalThis.refreshProjectWorkflowView = () => {};
        globalThis.closeProjectWorkItemAssigneeDialog = () => {};
        const fields = {
            '#addCustomWorkItemProjectId': { value: String(project.id) },
            '#addCustomWorkItemStepId': { value: '2' },
            '#addCustomWorkItemTextInput': { value: 'Đầu việc có người phụ trách' },
            '#addCustomWorkItemAssigneeInput': { value: 'editor-2' },
            '#addCustomWorkItemDeadlineTextInput': { value: '' },
            '#addCustomWorkItemDeadlineNativeInput': { value: '' }
        };
        const modal = {
            hidden: false,
            querySelector(selector) { return fields[selector] || null; },
            classList: {
                add(name) { if (name === 'hidden') modal.hidden = true; },
                remove(name) { if (name === 'hidden') modal.hidden = false; }
            }
        };
        window.dLegalCloudStore.assignWorkItem = async payload => {
            assignmentPayloads.push(payload);
            return { ok: true, stateRevision: 1 };
        };
        document.getElementById = id => id === 'addCustomWorkItemModal' ? modal : null;
        await submitAddCustomWorkItemForm();
        const successItemCount = getStepDocuments(project, 2).filter(item => item.isCustom).length;
        const firstToastCount = toasts.length;

        modal.hidden = false;
        fields['#addCustomWorkItemTextInput'].value = 'Đầu việc lỗi phân công';
        window.dLegalCloudStore.assignWorkItem = async () => {
            throw new Error('Không thể lưu phân công');
        };
        await submitAddCustomWorkItemForm();
        return JSON.stringify({
            assignmentPayloads,
            successItemCount,
            finalItemCount: getStepDocuments(project, 2).filter(item => item.isCustom).length,
            saveCount,
            firstToastCount,
            modalHiddenAfterFailure: modal.hidden,
            toasts
        });
    })()`, context);
    const result = JSON.parse(resultJson);

    assert.equal(result.assignmentPayloads.length, 1, 'Chọn người phụ trách lúc tạo custom item phải gọi RPC phân công thật');
    assert.equal(result.assignmentPayloads[0].assigneeUid, 'editor-2');
    assert.deepEqual(result.assignmentPayloads[0].assigneeUids, ['editor-2']);
    assert.equal(result.successItemCount, 1);
    assert.equal(result.finalItemCount, 1, 'RPC phân công lỗi phải hoàn tác custom item chưa lưu');
    assert.equal(result.modalHiddenAfterFailure, false, 'Lỗi phải giữ modal mở để người dùng sửa hoặc thử lại');
    assert.equal(result.toasts.some(toast => toast.tone === 'success'), true);
    assert.equal(result.toasts[result.toasts.length - 1].tone, 'error', 'Không được báo thành công khi tạo/phân công bị lỗi');
}

async function testBatchAssignmentFailureBehavior() {
    const { context } = createTrackerContext();
    const resultJson = await vm.runInContext(`(async () => {
        const toasts = [];
        let closeCount = 0;
        const saveButton = { disabled: false, isConnected: true };
        const cancelButton = { disabled: false, isConnected: true };
        const picker = {
            querySelectorAll(selector) {
                if (selector === 'input[name="workItemIndex"]:checked') return [{ value: '0' }];
                if (selector === 'input[name="assigneeUid"]:checked') {
                    return [{ value: 'editor-1', dataset: { name: 'Nguyễn An' } }];
                }
                return [];
            },
            querySelector(selector) {
                if (selector === '.pwi-assignee-save') return saveButton;
                if (selector === '.pwi-assignee-cancel') return cancelButton;
                return null;
            }
        };
        window.dLegalCloudStore.assignWorkItem = async () => {
            throw new Error('Mất kết nối phân công');
        };
        globalThis.showProjectWorkflowToast = (message, tone) => toasts.push({ message, tone });
        globalThis.refreshProjectWorkflowView = () => {};
        globalThis.refreshProjectAssignmentAccessAfterError = async () => {};
        globalThis.closeProjectWorkItemAssigneeDialog = () => { closeCount += 1; };
        await assignBatchProjectWorkItems(projects[0].id, 2, picker);
        return JSON.stringify({
            toasts,
            closeCount,
            saveDisabled: saveButton.disabled,
            cancelDisabled: cancelButton.disabled
        });
    })()`, context);
    const result = JSON.parse(resultJson);

    assert.equal(result.toasts.some(toast => toast.tone === 'success'), false, 'Batch lỗi không được báo lưu thành công');
    assert.equal(result.toasts[result.toasts.length - 1].tone, 'error');
    assert.equal(result.closeCount, 0, 'Batch lỗi phải giữ dialog mở để thử lại');
    assert.equal(result.saveDisabled, false);
    assert.equal(result.cancelDisabled, false);
}

async function testAmendmentAssignmentUsesScopedItemKey() {
    const { context } = createTrackerContext();
    const resultJson = await vm.runInContext(`(async () => {
        const project = projects[0];
        project.step_2_iterations = ['initial', 'amendment_2'];
        project.step_2_active_iteration = 'amendment_2';
        const item = getStepDocuments(project, 2)[0];
        const payloads = [];
        const picker = {
            querySelectorAll(selector) {
                return selector === 'input[name="assigneeUid"]:checked'
                    ? [{ value: 'editor-1', dataset: { name: 'Nguyễn An' } }]
                    : [];
            },
            querySelector() { return null; }
        };
        globalThis.refreshProjectWorkflowView = () => {};
        globalThis.closeProjectWorkItemAssigneeDialog = () => {};
        window.dLegalCloudStore.assignWorkItem = async payload => {
            payloads.push(payload);
            return { stateRevision: 1 };
        };
        const result = await assignProjectWorkItem(project.id, 2, 0, picker, {
            closeDialogOnSuccess: false,
            showErrorToast: false,
            refreshOnError: false
        });
        return JSON.stringify({
            result,
            payloads,
            expectedId: getProjectWorkItemId(project.id, 2, item.key, 'amendment_2')
        });
    })()`, context);
    const result = JSON.parse(resultJson);

    assert.equal(result.result.ok, true);
    assert.equal(result.payloads.length, 1);
    assert.match(result.payloads[0].itemKey, /__amendment_2$/, 'Payload phân công phải dùng itemKey đã scope theo lần điều chỉnh');
    assert.equal(
        result.result.record.id,
        result.expectedId,
        'ID record cache phải trùng deterministic ID mà backend tạo từ itemKey đã scope'
    );
}

async function testStandardCheckInUploadsSelectedFile() {
    const { context } = createTrackerContext();
    assert.equal(
        typeof context.window.syncProjectWorkItemCompletionDate,
        'function',
        'Ô ngày Check-in phải xuất helper đồng bộ ra window để onchange hoạt động trong Production'
    );
    assert.equal(
        typeof context.window.openProjectWorkItemCompletionDatePicker,
        'function',
        'Nút lịch của ô ngày Check-in phải mở được picker trong Production'
    );
    const resultJson = await vm.runInContext(`(async () => {
        const project = projects[0];
        const item = STEP_DOCUMENTS[2][0];
        const record = {
            id: getProjectWorkItemId(project.id, 2, item.key),
            projectId: String(project.id),
            stepId: 2,
            itemKey: item.key,
            title: item.text,
            status: PROJECT_WORK_ITEM_STATUS.IN_PROGRESS,
            assigneeUid: 'editor-1',
            assigneeName: 'Nguyễn An',
            assigneeUids: ['editor-1'],
            assigneeNames: ['Nguyễn An'],
            stateRevision: 3,
            isLegacyFallback: false
        };
        const target = { project, stepId: 2, itemIndex: 0, item, record };
        const file = { name: 'bao-cao.pdf', size: 2048, type: 'application/pdf' };
        const noteInput = { value: 'Đã cập nhật hồ sơ', disabled: false, dataset: {}, focus() {} };
        const sharePointInputs = [
            { value: 'https://dacvn.sharepoint.com/sites/DLegal/Shared%20Documents/bao-cao.pdf?d=abc123', disabled: false, dataset: {}, focus() {} },
            { value: 'https://dacvn.sharepoint.com/sites/DLegal/Shared%20Documents/ban-ve.dwg?d=def456', disabled: false, dataset: {}, focus() {} }
        ];
        const dateDisplayInput = { value: '11/08/2026', disabled: false, dataset: {}, focus() {} };
        const dateInput = { value: '2026-08-10', disabled: false, dataset: {}, focus() {} };
        const secondFile = { name: 'ban-ve.dwg', size: 4096, type: 'application/acad' };
        const fileInput = { files: [file, secondFile], disabled: false, dataset: {}, focus() {} };
        const elements = [noteInput, dateDisplayInput, dateInput, fileInput];
        elements.note = noteInput;
        elements.actualCompletionDateDisplay = dateDisplayInput;
        elements.actualCompletionDate = dateInput;
        elements.files = fileInput;
        const submitButton = { disabled: false, dataset: {}, innerHTML: 'Check-in' };
        const form = {
            elements,
            querySelectorAll(selector) {
                return selector === '[name="sharePointUrls"]' ? sharePointInputs : [];
            },
            querySelector(selector) {
                if (selector === 'button[type="submit"]') return submitButton;
                return null;
            }
        };
        let uploadCalled = false;
        let checkInPayload = null;
        let closeCount = 0;
        let refreshCount = 0;
        globalThis.getOpenProjectWorkItemTarget = () => target;
        globalThis.canUpdateProjectWorkItem = () => true;
        globalThis.getProjectWorkItemDeadlineMeta = () => ({ baselineEndDate: '', deadline: '' });
        globalThis.updateCachedProjectWorkItem = () => {};
        globalThis.loadProjectWorkItemDrawerHistory = async () => {};
        globalThis.closeProjectWorkItemDrawer = () => { closeCount += 1; };
        globalThis.refreshProjectWorkflowView = () => { refreshCount += 1; };
        globalThis.showProjectWorkflowToast = () => {};
        globalThis.announceProjectWorkItemDrawerNotice = () => {};
        globalThis.focusProjectWorkItemFormAfterError = () => {};
        window.dLegalCloudStore.uploadWorkItemFile = async () => {
            uploadCalled = true;
            return {
                storagePath: 'private/projects/p/work-items/w/revision/rev-upload/file.pdf',
                recordId: 'rev-upload',
                originalName: 'bao-cao.pdf'
            };
        };
        window.dLegalCloudStore.checkInWorkItem = async payload => {
            checkInPayload = payload;
            return {
                status: PROJECT_WORK_ITEM_STATUS.COMPLETED,
                stateRevision: 4,
                revision: { id: 'rev-upload', revisionNo: 1 }
            };
        };
        projectWorkflowState.drawer = {
            ...projectWorkflowState.drawer,
            open: true,
            history: { workItem: record, revisions: [] },
            draftDirty: true
        };

        await submitProjectWorkItemCheckIn({ preventDefault() {}, currentTarget: form });
        return JSON.stringify({ uploadCalled, checkInPayload, draftDirty: projectWorkflowState.drawer.draftDirty, closeCount, refreshCount });
    })()`, context);
    const result = JSON.parse(resultJson);

    assert.equal(result.uploadCalled, true, 'File đã chọn phải được tải lên trước khi check-in');
    assert.equal(result.checkInPayload.revisionId, 'rev-upload');
    assert.equal(result.checkInPayload.files.length, 2, 'Nhiều descriptor file phải được gửi vào transaction check-in');
    assert.deepEqual(result.checkInPayload.sharePointUrls, [
        'https://dacvn.sharepoint.com/sites/DLegal/Shared%20Documents/bao-cao.pdf?d=abc123',
        'https://dacvn.sharepoint.com/sites/DLegal/Shared%20Documents/ban-ve.dwg?d=def456'
    ], 'Nhiều Link SharePoint hợp lệ phải được gửi cùng revision check-in');
    assert.equal(
        result.checkInPayload.actualCompletionDate,
        '2026-08-11',
        'Ngày nhập theo dd/mm/yyyy phải được chuẩn hóa trước khi gửi check-in'
    );
    assert.equal(result.draftDirty, false, 'Check-in có file thành công phải xóa trạng thái bản nháp');
    assert.equal(result.closeCount, 1, 'Check-in thành công phải tự động đóng popup đầu việc');
    assert.equal(result.refreshCount, 1, 'Sau khi popup đóng phải làm mới ngay trạng thái tiến độ trên giao diện');
}

function testActualCompletionDateDrivesDeadlineVariance() {
    const { context } = createTrackerContext();
    const result = JSON.parse(vm.runInContext(`(() => {
        const item = STEP_DOCUMENTS[3][1];
        const record = {
            status: PROJECT_WORK_ITEM_STATUS.COMPLETED,
            actualCompletionDate: '2026-06-15',
            completedAt: '2026-08-17T00:00:00.000Z'
        };
        return JSON.stringify({
            actualFinish: getProjectWorkItemActualFinish(record, item),
            meta: getProjectWorkItemDeadlineMeta({
                schedule: {},
                startDates: { 3: '2026-06-01' },
                deadlines: { 3: '2026-06-16' }
            }, 3, item, record, false)
        });
    })()`, context));
    assert.equal(result.actualFinish, '2026-06-15', 'Ngày hoàn thành thực tế phải được ưu tiên hơn timestamp Check-in');
    assert.equal(result.meta.statusLabel, 'Xong sớm 1 ngày', 'Deadline phải so với ngày hoàn thành thực tế đã nhập');
}

function testProjectWorkItemRevisionHistoryShowsCompletionTiming() {
    const { context } = createTrackerContext();
    const result = JSON.parse(vm.runInContext(`(() => {
        const project = projects[0];
        const item = STEP_DOCUMENTS[3][1];
        const record = {
            id: 'project-1__s3__technical_report',
            projectId: project.id,
            stepId: 3,
            itemKey: item.key,
            status: PROJECT_WORK_ITEM_STATUS.COMPLETED,
            plannedDeadlineDate: '2026-06-16',
            actualCompletionDate: '2026-06-15',
            assigneeName: 'Nguyễn An',
            assignees: { 'editor-1': 'Nguyễn An' }
        };
        const html = renderProjectWorkItemRevisions(
            { project, stepId: 3, item, itemIndex: 1 },
            record,
            { revisions: [{ id: 'rev-1', revisionNo: 1, note: 'Đã hoàn thành', actualCompletionDate: '2026-06-15', plannedDeadlineDate: '2026-06-16', createdAt: '2026-06-15T08:00:00.000Z', createdBy: 'editor-1' }] }
        );
        return JSON.stringify({ html });
    })()`, context));
    assert.match(result.html, /Ngày hoàn thành thực tế/, 'Lịch sử revision phải hiển thị ngày hoàn thành thực tế.');
    assert.match(result.html, /15\/06\/2026/, 'Ngày hoàn thành thực tế phải hiển thị theo dd/mm/yyyy.');
    assert.match(result.html, /Xong sớm 1 ngày/, 'Lịch sử revision phải hiển thị chênh lệch so với deadline.');
}

function testCheckInNoteTemplateSelectionBehavior() {
    const { context } = createTrackerContext();
    const result = JSON.parse(vm.runInContext(`(() => {
        const events = [];
        const textarea = {
            value: '',
            focusCount: 0,
            focus() { this.focusCount += 1; },
            dispatchEvent(event) { events.push(event.type); }
        };
        const form = { elements: { note: textarea } };
        const button = {
            dataset: { noteTemplate: 'Đã bổ sung hồ sơ, tài liệu còn thiếu.' },
            closest(selector) { return selector === 'form' ? form : null; }
        };
        applyProjectWorkItemCheckInNoteTemplate(button);
        return JSON.stringify({ value: textarea.value, events, focusCount: textarea.focusCount });
    })()`, context));
    assert.equal(result.value, 'Đã bổ sung hồ sơ, tài liệu còn thiếu.');
    assert.deepEqual(result.events, ['input', 'change'], 'Chọn câu mẫu phải kích hoạt luồng theo dõi thay đổi của form');
    assert.equal(result.focusCount, 1, 'Sau khi chọn mẫu phải đưa focus về ô nội dung để người dùng sửa tiếp');
}

async function testBatchAssignmentUsesBulkRpc() {
    const { context } = createTrackerContext();
    const resultJson = await vm.runInContext(`(async () => {
        const payloads = [];
        const toasts = [];
        let closeCount = 0;
        const picker = {
            querySelectorAll(selector) {
                if (selector === 'input[name="workItemIndex"]:checked') {
                    return [{ value: '0' }, { value: '1' }, { value: '8' }];
                }
                if (selector === 'input[name="assigneeUid"]:checked') {
                    return [{ value: 'editor-1', dataset: { name: 'Nguyễn An' } }];
                }
                return [];
            },
            querySelector(selector) {
                if (selector === '.pwi-assignee-save') return { disabled: false, isConnected: true };
                if (selector === '.pwi-assignee-cancel') return { disabled: false, isConnected: true };
                return null;
            }
        };
        window.dLegalCloudStore.assignWorkItems = async payload => {
            payloads.push(payload);
            return {
                ok: true,
                items: payload.map((item, index) => ({
                    workItemId: getProjectWorkItemId(item.projectId, item.stepId, item.itemKey),
                    stateRevision: index + 1
                }))
            };
        };
        window.dLegalCloudStore.assignWorkItem = async () => {
            throw new Error('Không được gọi RPC đơn lẻ khi bulk RPC sẵn sàng.');
        };
        globalThis.showProjectWorkflowToast = (message, tone) => toasts.push({ message, tone });
        globalThis.refreshProjectWorkflowView = () => {};
        globalThis.closeProjectWorkItemAssigneeDialog = () => { closeCount += 1; };
        const result = await assignBatchProjectWorkItems(projects[0].id, 2, picker);
        return JSON.stringify({ result, payloads, toasts, closeCount });
    })()`, context);
    const result = JSON.parse(resultJson);
    assert.equal(result.result.ok, true, 'Batch phân công phải hoàn tất qua RPC bulk');
    assert.equal(result.payloads.length, 1, 'Nhiều đầu việc phải chỉ gọi một RPC bulk');
    assert.equal(result.payloads[0].length, 2, 'RPC bulk phải bỏ qua đầu việc liên kết nhưng vẫn lưu các đầu việc thường');
    assert.equal(result.result.skippedLinkedCount, 1, 'Kết quả phải ghi nhận đầu việc liên kết được bỏ qua an toàn');
    assert.equal(result.closeCount, 1, 'Dialog đóng sau khi bulk lưu thành công');
    assert.equal(result.toasts.at(-1).tone, 'success');
}

function testReopenReasonTemplateSelectionBehavior() {
    const { context } = createTrackerContext();
    const result = JSON.parse(vm.runInContext(`(() => {
        const events = [];
        const textarea = {
            value: '',
            focusCount: 0,
            focus() { this.focusCount += 1; },
            dispatchEvent(event) { events.push(event.type); }
        };
        const form = { elements: { reason: textarea } };
        const button = {
            dataset: { reasonTemplate: 'Cập nhật số lần thay đổi của IRC.' },
            closest(selector) { return selector === 'form' ? form : null; }
        };
        applyProjectWorkItemReopenReasonTemplate(button);
        return JSON.stringify({ value: textarea.value, events, focusCount: textarea.focusCount });
    })()`, context));
    assert.equal(result.value, 'Cập nhật số lần thay đổi của IRC.');
    assert.deepEqual(result.events, ['input', 'change'], 'Chọn lý do mẫu phải kích hoạt luồng theo dõi thay đổi của form');
    assert.equal(result.focusCount, 1, 'Sau khi chọn lý do mẫu phải đưa focus về ô lý do để người dùng sửa tiếp');
}

function testReopenReasonTemplatePresentationContract() {
    const { context, project } = createTrackerContext();
    const record = {
        id: 'test-reopen-work-item',
        projectId: String(project.id),
        stepId: 1,
        itemKey: 'test-reopen-item',
        status: 'completed',
        assigneeUid: 'editor-1',
        assigneeUids: ['editor-1'],
        stateRevision: 2,
        isLegacyFallback: false
    };
    const markup = vm.runInContext(
        `renderProjectWorkItemActionForms({ project: projects[0], stepId: 1, itemIndex: 0, item: STEP_DOCUMENTS[1][0] }, ${JSON.stringify(record)})`,
        context
    );
    const templates = Array.from(String(markup).matchAll(/class="pwi-reopen-reason-template"[^>]*>[\s\S]*?<span>([\s\S]*?)<\/span>[\s\S]*?<\/button>/g), match => normalizeHtmlText(match[1]));
    assert.equal(templates.length, 4, 'Popup Mở lại đầu việc chỉ được hiển thị đúng 4 lý do mẫu');
    assert.equal(String(markup).includes('IRC'), false, 'Lý do mẫu không được gắn với trường hợp IRC cụ thể');
    assert.deepEqual(templates, [
        'Đã hoàn thiện nội dung theo yêu cầu.',
        'Đã bổ sung hồ sơ, tài liệu còn thiếu.',
        'Đã cập nhật theo ý kiến phản hồi.',
        'Đã gửi hồ sơ và đang chờ kết quả.'
    ], 'Lý do mẫu phải dùng cách diễn đạt nghiệp vụ chung, ngắn gọn');
}

function testLinkedWorkItemPresentationContract() {
    const { context, project } = createTrackerContext();
    const result = JSON.parse(vm.runInContext(`(() => {
        const sourceItems = STEP_DOCUMENTS[1];
        sourceItems.forEach((item, index) => {
            const id = getProjectWorkItemId(projects[0].id, 1, item.key);
            getProjectWorkItemMap(projects[0].id).set(id, {
                id,
                projectId: String(projects[0].id),
                stepId: 1,
                itemKey: item.key,
                title: item.text,
                status: 'completed',
                stateRevision: index + 1,
                assigneeUid: index === 1 ? 'editor-2' : 'editor-1',
                assigneeName: index === 1 ? 'Nguyễn Thế Phúc' : 'Nguyễn An',
                assigneeUids: [index === 1 ? 'editor-2' : 'editor-1'],
                assigneeNames: [index === 1 ? 'Nguyễn Thế Phúc' : 'Nguyễn An'],
                assignees: { [index === 1 ? 'editor-2' : 'editor-1']: index === 1 ? 'Nguyễn Thế Phúc' : 'Nguyễn An' },
                isLegacyFallback: false
            });
        });
        const targetItemIndex = STEP_DOCUMENTS[2].findIndex(item => item.key === 'cdt_legal');
        const targetItem = STEP_DOCUMENTS[2][targetItemIndex];
        const targetId = getProjectWorkItemId(projects[0].id, 2, targetItem.key);
        const targetRecord = {
            id: targetId,
            projectId: String(projects[0].id),
            stepId: 2,
            itemKey: targetItem.key,
            title: targetItem.text,
            status: 'completed',
            stateRevision: 2,
            isAutoLinked: true,
            isLegacyFallback: false,
            assigneeUid: 'editor-1',
            assigneeName: 'Nguyễn An',
            assigneeUids: ['editor-1', 'editor-2'],
            assigneeNames: ['Nguyễn An', 'Nguyễn Thế Phúc'],
            assignees: { 'editor-1': 'Nguyễn An', 'editor-2': 'Nguyễn Thế Phúc' }
        };
        getProjectWorkItemMap(projects[0].id).set(targetId, targetRecord);
        const step = STEPS_DATA.find(candidate => candidate.id === 2);
        const assigneeHtml = renderProjectWorkItemAssigneeControl(projects[0], step, targetItem, targetItemIndex, targetRecord);
        const actionHtml = renderProjectWorkItemActionForms({ project: projects[0], stepId: 2, itemIndex: targetItemIndex, item: targetItem }, targetRecord);
        return JSON.stringify({ assigneeHtml, actionHtml });
    })()`, context));
    assert.match(result.assigneeHtml, /pwi-assignee--linked/, 'Đầu việc liên kết phải có nhận diện UI riêng');
    assert.match(result.assigneeHtml, /pwi-assignee--avatar-only/, 'Ô người phụ trách của đầu việc liên kết phải dùng cùng kiểu avatar-only với đầu việc thường');
    assert.equal(result.assigneeHtml.includes('pwi-assignee-linked-label'), false, 'Đầu việc liên kết không được render nhãn dạng pill trong ô người phụ trách');
    assert.match(result.assigneeHtml, /Nguyễn An/, 'Đầu việc liên kết phải hiển thị người phụ trách được kế thừa');
    assert.match(result.assigneeHtml, /Nguyễn Thế Phúc/, 'Đầu việc liên kết phải hiển thị đủ người phụ trách được kế thừa');
    assert.equal(result.actionHtml, '', 'Đầu việc liên kết không được hiện form Checklist hoặc Check-in riêng');
}

function testLinkedWorkItemDeadlineFollowsSourceProcedure() {
    const { context } = createTrackerContext();
    const result = JSON.parse(vm.runInContext(`(() => {
        const project = projects[0];
        project.startDates = { 1: '2026-06-01', 2: '2026-07-01' };
        project.deadlines = { 1: '2026-06-19', 2: '2026-07-31' };
        project.stepDurations = { 1: 15, 2: 45 };
        const itemIndex = STEP_DOCUMENTS[2].findIndex(item => item.key === 'cdt_legal');
        const item = STEP_DOCUMENTS[2][itemIndex];
        const record = {
            id: getProjectWorkItemId(project.id, 2, item.key),
            projectId: project.id,
            stepId: 2,
            itemKey: item.key,
            status: PROJECT_WORK_ITEM_STATUS.COMPLETED,
            isAutoLinked: true,
            linkedSourceStepId: 1,
            scheduleMode: PROJECT_WORK_ITEM_SCHEDULE_MODE.FIXED,
            plannedStartDate: '2026-06-01',
            plannedDurationWorkingDays: 45,
            plannedDeadlineDate: '2026-07-31',
            actualCompletionDate: '2026-06-15'
        };
        const meta = getProjectWorkItemDeadlineMeta(project, 2, item, record, false);
        return JSON.stringify({
            deadline: meta.target.plannedDeadlineDate,
            dateLabel: meta.dateLabel,
            statusLabel: meta.statusLabel,
            modeLabel: meta.modeLabel,
            conflict: meta.conflict
        });
    })()`, context));
    assert.equal(result.deadline, '2026-06-19', 'Deadline đầu việc liên kết phải lấy theo thủ tục nguồn');
    assert.equal(result.dateLabel, '19/06/2026', 'Deadline liên kết phải hiển thị theo lịch thủ tục nguồn');
    assert.equal(result.statusLabel, 'Xong sớm 4 ngày', 'Trạng thái phải đối chiếu với deadline của thủ tục nguồn');
    assert.equal(result.modeLabel, 'Theo đầu việc nguồn', 'Đầu việc liên kết phải nhận diện nguồn lịch kế thừa');
    assert.equal(result.conflict, false, 'Deadline liên kết không được bị đánh dấu lệch khung của bước đích');
}

function testLinkedWorkItemScheduleModeUsesBackendContract() {
    const { context } = createTrackerContext();
    const result = JSON.parse(vm.runInContext(`(() => {
        const project = projects[0];
        project.startDates = { 1: '2026-06-01' };
        project.deadlines = { 1: '2026-06-19' };
        project.stepDurations = { 1: 15 };
        const target = window.DLegalLinkedDeadline.getProcedureScheduleTarget(project, 1, false);
        const payload = buildProjectWorkItemSchedulePayload(project, 1, '');
        return JSON.stringify({ target, payloadModes: payload.workItems.map(item => item.scheduleMode) });
    })()`, context));
    assert.equal(
        result.target.mode,
        'follow_procedure',
        'Deadline đầu việc liên kết phải gửi đúng scheduleMode mà backend chấp nhận'
    );
    assert.equal(
        result.payloadModes.every(mode => mode === 'follow_procedure'),
        true,
        'Payload lưu lịch không được gửi mode inherit không tồn tại trong backend'
    );
}

function testLinkedWorkItemDeadlineUsesSourceActualCompletionDate() {
    const { context } = createTrackerContext();
    const result = JSON.parse(vm.runInContext(`(() => {
        const project = projects[0];
        project.startDates = { 1: '2026-06-01', 2: '2026-07-01' };
        project.deadlines = { 1: '2026-06-19', 2: '2026-07-31' };
        project.stepDurations = { 1: 15, 2: 45 };
        const sourceItems = STEP_DOCUMENTS[1].map((item, index) => ({
            id: getProjectWorkItemId(project.id, 1, item.key),
            projectId: project.id,
            stepId: 1,
            itemKey: item.key,
            status: 'completed',
            stateRevision: 2,
            latestRevision: 1,
            actualCompletionDate: '2026-06-15',
            completedAt: '2026-09-17T08:00:00.000Z',
            assigneeUid: 'editor-' + index,
            assigneeName: 'Người phụ trách ' + index
        }));
        sourceItems.push({
            id: getProjectWorkItemId(project.id, 2, 'cdt_legal'),
            projectId: project.id,
            stepId: 2,
            itemKey: 'cdt_legal',
            status: 'completed',
            stateRevision: 1,
            actualCompletionDate: '',
            completedAt: '2026-09-17T08:00:00.000Z'
        });
        projectWorkflowState.itemsByProject.set(String(project.id), new Map(sourceItems.map(item => [item.id, item])));
        const itemIndex = STEP_DOCUMENTS[2].findIndex(item => item.key === 'cdt_legal');
        const item = STEP_DOCUMENTS[2][itemIndex];
        const record = getProjectWorkItemRecord(project, 2, itemIndex, item);
        const meta = getProjectWorkItemDeadlineMeta(project, 2, item, record, false);
        return JSON.stringify({
            actualCompletionDate: record.actualCompletionDate,
            sourceStepActualFinish: getDerivedProjectStepActual(project, 1).actualFinish,
            statusLabel: meta.statusLabel
        });
    })()`, context));
    assert.equal(result.actualCompletionDate, '2026-06-15', 'Đầu việc liên kết phải hiển thị ngày hoàn thành thực tế kế thừa từ Bước 1');
    assert.equal(result.sourceStepActualFinish, '2026-06-15', 'Ngày thực tế của Bước 1 phải ưu tiên ngày hoàn thành thực tế thay vì thời điểm đồng bộ');
    assert.equal(result.statusLabel, 'Xong sớm 4 ngày', 'Deadline liên kết phải đối chiếu với ngày hoàn thành thực tế của Bước 1');
}

function testLinkedWorkItemSelectionUsesCatalogMetadata() {
    const { context } = createTrackerContext();
    const result = JSON.parse(vm.runInContext(`(() => {
        const project = projects[0];
        // Mô phỏng snapshot dự án cũ chỉ lưu text/key, không lưu cờ liên kết.
        project.workflowWorkItems = {
            2: STEP_DOCUMENTS[2].map(item => ({ text: item.text, key: item.key }))
        };
        const items = getStepDocuments(project, 2);
        const linkedIndex = items.findIndex(item => item.key === 'cdt_legal');
        const selection = renderWorkItemSelectionList(project, 2, 0);
        return JSON.stringify({
            linked: items[linkedIndex],
            selectionHasLinked: selection.includes('value="' + linkedIndex + '"'),
            selectionHasRegular: selection.includes('value="0"')
        });
    })()`, context));
    assert.equal(result.linked.isAutoFromStep1, true, 'Snapshot thiếu cờ phải được bổ sung metadata liên kết từ catalog client');
    assert.equal(result.selectionHasLinked, false, 'Đầu việc liên kết không được đưa vào danh sách phân công');
    assert.equal(result.selectionHasRegular, true, 'Đầu việc thông thường vẫn phải được đưa vào danh sách phân công');
}

function testLegacyFireSafetySnapshotReceivesNewCanonicalItems() {
    const { context } = createTrackerContext();
    const result = JSON.parse(vm.runInContext(`(() => {
        const project = projects[0];
        project.workflowWorkItems = {
            7: [
                { text: 'Văn bản đề nghị thẩm định thiết kế về phòng cháy và chữa cháy', key: 'fire_request' },
                { text: 'Hồ sơ pháp lý CĐT (IRC, ERC, Giấy tờ hợp pháp về đất đai)', key: 'land_docs', isAutoFromStep1: true },
                { text: 'Hồ sơ thiết kế bản vẽ thi công (Kiến trúc, Kết cấu, MEP, Hạ tầng Kỹ thuật, Bản vẽ điện phục vụ PCCC, PCCC)', key: 'fire_design' }
            ]
        };
        return JSON.stringify(getStepDocuments(project, 7).map(item => ({ key: item.key, text: item.text })));
    })()`, context));
    assert.deepEqual(result.map(item => item.key), [
        'fire_request',
        'land_docs',
        'feasibility_appraisal',
        'total_investment_estimate',
        'fire_design',
        'fire_related_legal_docs'
    ], 'Snapshot bước 7 cũ phải nhận các đầu việc PCCC chuẩn mới mà không nhân đôi đầu việc hiện có');
    assert.equal(
        result.find(item => item.key === 'fire_design').text,
        'Hồ sơ thiết kế + thuyết minh bản vẽ thi công (Kiến trúc, Kết cấu, MEP, Hạ tầng Kỹ thuật, Bản vẽ điện phục vụ PCCC, hệ thống PCCC)',
        'Nhãn thiết kế PCCC trong snapshot cũ phải được chuẩn hóa theo key ổn định'
    );
    assert.equal(
        result.find(item => item.key === 'fire_related_legal_docs').text,
        'Các văn bản pháp lý liên quan khác (bao gồm hồ sơ thẩm duyệt/ thẩm định/nghiệm thu PCCC của các giai đoạn trước, nếu có).',
        'Nhãn hồ sơ pháp lý PCCC liên quan trong snapshot cũ phải được chuẩn hóa theo key ổn định'
    );
}

function testUnifiedDateFormatting() {
    const { context } = createTrackerContext();
    const result = JSON.parse(vm.runInContext(`(() => {
        window.DLegalI18n.setLocale('en');
        const english = window.DLegalI18n.formatDate('2026-06-01');
        const englishMonth = window.DLegalI18n.formatDate('2026-06-01', { month: 'short' });
        window.DLegalI18n.setLocale('vi');
        return JSON.stringify({ english, englishMonth, vietnamese: window.DLegalI18n.formatDate('2026-06-01') });
    })()`, context));
    assert.equal(result.english, '01/06/2026', 'Ngày hiển thị phải giữ dạng dd/MM/yyyy ngay cả khi đổi ngôn ngữ');
    assert.equal(result.englishMonth, 'Jun', 'Nhãn tháng rút gọn của Gantt phải giữ ngôn ngữ đang chọn');
    assert.equal(result.vietnamese, '01/06/2026', 'Ngày hiển thị mặc định phải thống nhất dạng dd/MM/yyyy');
}

function testLegacySchedulePayloadDatesNormalizeToIso() {
    const { context } = createTrackerContext();
    const result = JSON.parse(vm.runInContext(`(() => {
        const project = {
            ...projects[0],
            startDates: { 1: '01/06/2026' },
            deadlines: { 1: '16/06/2026' },
            stepDurations: { 1: 12 },
            schedule: { workItemTargets: {}, workItemStepSchedules: {} }
        };
        const payload = buildProjectWorkItemSchedulePayload(project, 1, '');
        return JSON.stringify({
            start: payload.stepSchedule.plannedStartDate,
            deadline: payload.stepSchedule.plannedDeadlineDate,
            targetDates: payload.workItems.map(item => [item.plannedStartDate, item.plannedDeadlineDate])
        });
    })()`, context));
    assert.equal(result.start, '2026-06-01', 'Ngày bắt đầu cũ dạng dd/MM/yyyy phải đổi về ISO trước khi gọi API');
    assert.equal(result.deadline, '2026-06-16', 'Deadline cũ dạng dd/MM/yyyy phải đổi về ISO trước khi gọi API');
    assert.equal(result.targetDates.every(([start, deadline]) => start === '2026-06-01' && deadline === '2026-06-16'), true, 'Ngày đầu việc kế thừa cũng phải đổi về ISO trước khi gọi API');
}

function testCheckInFileTotalLimitDoesNotAffectDocuments() {
    const { context } = createTrackerContext();
    const result = JSON.parse(vm.runInContext(`(() => {
        const files = [
            { name: 'a.pdf', size: 40 * 1024 * 1024 },
            { name: 'b.pdf', size: 40 * 1024 * 1024 },
            { name: 'c.pdf', size: 40 * 1024 * 1024 }
        ];
        let checkInError = '';
        try {
            validateProjectWorkItemFiles(files, 10, PROJECT_WORK_ITEM_FILE_RULES.maxTotalBytes);
        } catch (error) {
            checkInError = error.message;
        }
        return JSON.stringify({
            documentCount: validateProjectWorkItemFiles(files, 10).length,
            checkInError
        });
    })()`, context));
    assert.equal(result.documentCount, 3, 'Giới hạn tổng 100 MB không được chặn hồ sơ đầu vào/kết quả ngoài Check-in');
    assert.match(result.checkInError, /100 MB/, 'Check-in vẫn phải chặn tổng dung lượng vượt 100 MB');
}

function testCheckInSharePointRowsRenumbering() {
    const { context } = createTrackerContext();
    const result = JSON.parse(vm.runInContext(`(() => {
        function field() {
            return {
                textContent: '',
                attributes: {},
                setAttribute(name, value) { this.attributes[name] = value; }
            };
        }
        const rows = Array.from({ length: 2 }, () => {
            const input = field();
            const remove = field();
            return {
                input, remove,
                querySelector(selector) {
                    if (selector === '[name="sharePointUrls"]') return input;
                    if (selector === '.pwi-checkin-remove-link') return remove;
                    return null;
                }
            };
        });
        refreshProjectWorkItemCheckInSharePointRows({ querySelectorAll() { return rows; } });
        return JSON.stringify(rows.map(row => ({
            inputLabel: row.input.attributes['aria-label'],
            removeLabel: row.remove.attributes['aria-label']
        })));
    })()`, context));
    assert.equal(result[0].inputLabel, 'Liên kết SharePoint');
    assert.equal(result[1].inputLabel, 'Liên kết SharePoint 2');
    assert.equal(result[1].removeLabel, 'Xóa Liên kết SharePoint 2');
}

function testPersonalDashboardProjectionBehavior() {
    const { context } = createTrackerContext();
    const result = JSON.parse(vm.runInContext(`(() => {
        globalThis.getLocalToday = () => new Date(2026, 6, 25);
        globalThis.parseDateInput = value => {
            if (!value) return null;
            const [year, month, day] = String(value).split('-').map(Number);
            return new Date(year, month - 1, day);
        };

        const project = projects[0];
        project.startDates = { 2: '2026-07-01' };
        project.deadlines = { 2: '2026-07-20' };
        project.stepDurations = { 2: 14 };

        const ownOpenItem = STEP_DOCUMENTS[2][0];
        const otherUserItem = STEP_DOCUMENTS[2][1];
        const ownCompletedItem = STEP_DOCUMENTS[2][2];
        const records = [
            {
                item: ownOpenItem,
                itemIndex: 0,
                assigneeUid: 'editor-1',
                assigneeName: 'Nguyễn An',
                status: PROJECT_WORK_ITEM_STATUS.IN_PROGRESS,
                latestRevision: 1,
                latestRevisionId: 'rev-open'
            },
            {
                item: otherUserItem,
                itemIndex: 1,
                assigneeUid: 'editor-2',
                assigneeName: 'Trần Bình',
                status: PROJECT_WORK_ITEM_STATUS.IN_PROGRESS,
                latestRevision: 1,
                latestRevisionId: 'rev-other'
            },
            {
                item: ownCompletedItem,
                itemIndex: 2,
                assigneeUid: 'editor-1',
                assigneeName: 'Nguyễn An',
                status: PROJECT_WORK_ITEM_STATUS.COMPLETED,
                latestRevision: 1,
                latestRevisionId: 'rev-completed',
                completedAt: '2026-07-18T02:00:00.000Z'
            }
        ];
        records.forEach(input => {
            const id = getProjectWorkItemId(project.id, 2, input.item.key);
            getProjectWorkItemMap(project.id).set(id, {
                id,
                projectId: String(project.id),
                stepId: 2,
                itemKey: input.item.key,
                title: input.item.text,
                assigneeUid: input.assigneeUid,
                assigneeName: input.assigneeName,
                status: input.status,
                latestRevision: input.latestRevision,
                latestRevisionId: input.latestRevisionId,
                completedAt: input.completedAt || null,
                stateRevision: 1,
                scheduleMode: PROJECT_WORK_ITEM_SCHEDULE_MODE.INHERIT,
                isLegacyFallback: false
            });
        });

        const rows = getTrackerMyWorkRows();
        trackerMyWorkState.status = 'open';
        const openRows = getFilteredTrackerMyWorkRows(rows);
        trackerMyWorkState.status = 'overdue';
        const overdueRows = getFilteredTrackerMyWorkRows(rows);
        trackerMyWorkState.status = 'all';
        trackerMyWorkState.query = 'quy hoạch';
        const searchedRows = getFilteredTrackerMyWorkRows(rows);
        const projectGroups = groupTrackerMyWorkRowsByProject(rows);
        return JSON.stringify({
            total: rows.length,
            keys: rows.map(row => row.item.key),
            allOwnedByCurrentUser: rows.every(row => row.record.assigneeUid === 'editor-1'),
            projectIds: [...new Set(rows.map(row => row.project.id))],
            stepIds: [...new Set(rows.map(row => row.step.id))],
            openCount: openRows.length,
            overdueCount: overdueRows.length,
            overdueKey: overdueRows[0]?.item.key || '',
            searchedCount: searchedRows.length,
            projectGroupCount: projectGroups.length,
            firstProjectGroupSize: projectGroups[0]?.rows.length || 0
        });
    })()`, context));

    assert.equal(result.total, 2, 'Dashboard cá nhân chỉ được lấy đầu việc của UID hiện tại');
    assert.equal(result.allOwnedByCurrentUser, true);
    assert.deepEqual(result.projectIds, ['Dự án KCN 1']);
    assert.deepEqual(result.stepIds, [2]);
    assert.equal(result.openCount, 1, 'Bộ lọc Đang mở phải loại đầu việc đã hoàn thành');
    assert.equal(result.overdueCount, 1, 'Bộ lọc Quá hạn phải nhận diện deadline đầu việc của cá nhân');
    assert.equal(result.overdueKey, result.keys[0], 'Đầu việc quá hạn phải được ưu tiên lên đầu danh sách');
    assert.equal(result.searchedCount >= 1, true, 'Tìm kiếm cá nhân phải khớp nội dung đầu việc');
    assert.equal(result.projectGroupCount, 1, 'Các đầu việc cùng dự án phải nằm trong một nhóm');
    assert.equal(result.firstProjectGroupSize, 2, 'Nhóm dự án phải giữ đủ các đầu việc của người dùng');
}

function testWorkItemPresentationBehavior() {
    const { context } = createTrackerContext();
    const rendered = vm.runInContext(`(() => {
        projectWorkflowState.membersLoaded = true;
        projectWorkflowState.selectedStepId = 2;
        currentActiveStepId = 2;
        projectWorkflowState.members = [{
            uid: 'editor-1',
            displayName: 'Nguyễn An',
            role: 'editor'
        }];
        projects[0].startDates = { 2: '2026-07-09' };
        projects[0].stepDurations = { 2: 23 };
        projects[0].deadlines = { 2: '2026-08-10' };
        projects[0].itemComments = {
            2: {
                0: {
                    text: 'Đã gửi cơ quan chuyên môn, đang chờ phản hồi.',
                    done: false
                }
            }
        };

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
            assigneeUids: ['editor-1'],
            assigneeNames: ['Nguyễn An'],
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
                status: PROJECT_WORK_ITEM_STATUS.AWAITING_RESULT,
                latestRevision: 2,
                latestRevisionId: 'rev-2',
                stateRevision: 44
            },
            resultCompleted: {
                ...record,
                status: PROJECT_WORK_ITEM_STATUS.COMPLETED,
                latestRevision: 2,
                latestRevisionId: 'rev-2',
                latestResultDocumentId: 'doc-result-2',
                latestResultRevisionId: 'rev-2',
                latestResultSubject: 'Quyết định phê duyệt Quy hoạch 1/500',
                latestResultAt: '2026-07-22T06:30:00.000Z',
                stateRevision: 46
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
        const documentHistory = {
            ...history,
            revisions: [{
                id: 'rev-1',
                workItemId: record.id,
                projectId: String(projects[0].id),
                revisionNo: 1,
                note: 'Check-in R1',
                files: []
            }]
        };
        const checkedInRecord = {
            ...record,
            status: PROJECT_WORK_ITEM_STATUS.AWAITING_RESULT,
            latestRevision: 1,
            latestRevisionId: 'rev-1',
            stateRevision: 47
        };
        const checkedInDocumentHistory = { ...documentHistory, workItem: checkedInRecord };
        const notCheckedInRecord = {
            ...checkedInRecord,
            status: PROJECT_WORK_ITEM_STATUS.IN_PROGRESS,
            reopenReason: 'Đang cập nhật R2 theo ý kiến chuyên môn.',
            stateRevision: 48
        };
        const notCheckedInDocumentHistory = { ...documentHistory, workItem: notCheckedInRecord };
        const rolloutCompletedRecord = {
            ...checkedInRecord,
            status: PROJECT_WORK_ITEM_STATUS.COMPLETED,
            stateRevision: 49
        };
        const currentResultHistory = {
            ...history,
            workItem: revisionRecords.resultCompleted,
            revisions: [{
                id: 'rev-2',
                workItemId: record.id,
                projectId: String(projects[0].id),
                revisionNo: 2,
                note: 'Check-in R2',
                files: []
            }, {
                id: 'rev-1',
                workItemId: record.id,
                projectId: String(projects[0].id),
                revisionNo: 1,
                note: 'Check-in R1',
                files: []
            }],
            documents: [{
                id: 'doc-result-2',
                workItemId: record.id,
                purpose: 'final_result',
                direction: 'incoming',
                subject: 'Quyết định phê duyệt Quy hoạch 1/500',
                relatedRevisionId: 'rev-2',
                createdAt: '2026-07-22T06:30:00.000Z',
                sharePointUrl: 'https://dacvn.sharepoint.com/sites/DLegal/Shared%20Documents/quyet-dinh.pdf?d=abc123',
                files: []
            }, {
                id: 'doc-result-1',
                workItemId: record.id,
                purpose: 'final_result',
                direction: 'incoming',
                subject: 'Kết quả tham khảo R1',
                relatedRevisionId: 'rev-1',
                createdAt: '2026-07-21T06:30:00.000Z',
                files: []
            }]
        };
        projectWorkflowState.drawer.openResultForm = true;
        const openResultDocuments = renderProjectWorkItemDocuments(
            { ...target, record: checkedInRecord },
            checkedInRecord,
            checkedInDocumentHistory,
            'result'
        );
        projectWorkflowState.drawer.openResultForm = false;

        return {
            itemCount: items.length,
            table: renderComplianceStepChecklist(projects[0], step, { items }),
            roadmap: renderComplianceRoadmap(projects[0], 'on-track'),
            roadmapScheduleEditing: (() => {
                const scheduleDraft = getScheduleDraft(projects[0]);
                const previousAdjustment = scheduleDraft.adjustingSteps?.[step.id];
                scheduleDraft.adjustingSteps[step.id] = {
                    startedAt: '2026-07-23T02:00:00.000Z',
                    expectedScheduleRevision: 0
                };
                const html = renderComplianceRoadmap(projects[0], 'on-track');
                if (previousAdjustment) scheduleDraft.adjustingSteps[step.id] = previousAdjustment;
                else delete scheduleDraft.adjustingSteps[step.id];
                return html;
            })(),
            overview: renderProjectWorkItemOverview(target, record, history),
            overviewScheduleEditing: (() => {
                const scheduleDraft = getScheduleDraft(projects[0]);
                const previousAdjustment = scheduleDraft.adjustingSteps?.[step.id];
                scheduleDraft.adjustingSteps[step.id] = {
                    startedAt: '2026-07-23T02:00:00.000Z',
                    expectedScheduleRevision: 0
                };
                const html = renderProjectWorkItemOverview(target, record, history);
                if (previousAdjustment) scheduleDraft.adjustingSteps[step.id] = previousAdjustment;
                else delete scheduleDraft.adjustingSteps[step.id];
                return html;
            })(),
            revisions: renderProjectWorkItemRevisions(target, record, history),
            revisionsWithSharePoint: renderProjectWorkItemRevisions(target, record, {
                ...history,
                revisions: [{
                    id: 'rev-sharepoint',
                    revisionNo: 1,
                    note: 'Đã cập nhật hồ sơ',
                    sharePointUrls: [
                        'https://dacvn.sharepoint.com/sites/DLegal/Shared%20Documents/ho-so.pdf',
                        'https://dacvn.sharepoint.com/sites/DLegal/Shared%20Documents/ban-ve.dwg'
                    ],
                    files: []
                }]
            }),
            inputDocuments: renderProjectWorkItemDocuments(target, record, documentHistory, 'input'),
            resultDocuments: renderProjectWorkItemDocuments({ ...target, record: checkedInRecord }, checkedInRecord, checkedInDocumentHistory, 'result'),
            resultDocumentsNotCheckedIn: renderProjectWorkItemDocuments({ ...target, record: notCheckedInRecord }, notCheckedInRecord, notCheckedInDocumentHistory, 'result'),
            resultDocumentsWithoutRevision: renderProjectWorkItemDocuments(target, record, history, 'result'),
            resultDocumentsOpen: openResultDocuments,
            resultDocumentsConfirmed: renderProjectWorkItemDocuments(
                { ...target, record: revisionRecords.resultCompleted },
                revisionRecords.resultCompleted,
                currentResultHistory,
                'result'
            ),
            rolloutCompletedTable: (() => {
                getProjectWorkItemMap(projects[0].id).set(record.id, rolloutCompletedRecord);
                return renderComplianceStepChecklist(projects[0], step, { items: [item] });
            })(),
            rolloutCompletedPanel: renderProjectWorkItemRevisions(
                { ...target, record: rolloutCompletedRecord },
                rolloutCompletedRecord,
                { ...checkedInDocumentHistory, workItem: rolloutCompletedRecord }
            ),
            correspondenceDocuments: renderProjectWorkItemDocuments(target, record, history, 'correspondence'),
            finalResultPolicyJson: JSON.stringify(TRACKER_STEP_IDS.flatMap(stepId =>
                (STEP_DOCUMENTS[stepId] || []).filter(candidate =>
                    getProjectWorkItemCompletionRequirement(candidate, { stepId, itemKey: candidate.key }) === 'final_result'
                ).map(candidate => String(stepId) + ':' + candidate.key)
            )),
            revisionCyclesJson: JSON.stringify(revisionCycles),
            revisionTables,
            revisionPanels,
            completionJson: JSON.stringify({
                checkedInOnly: isProjectWorkItemCompletionConfirmed(revisionRecords.completed, item),
                resultConfirmed: isProjectWorkItemCompletionConfirmed(revisionRecords.resultCompleted, item),
                currentResult: getProjectWorkItemCurrentResult(revisionRecords.resultCompleted)
            }),
            assignedOptions: renderProjectWorkItemAssigneeOptions(record),
            classificationJson: JSON.stringify([
                getProjectWorkItemDocumentClassification('input', 'other', 'incoming'),
                getProjectWorkItemDocumentClassification('result', 'input', 'incoming'),
                getProjectWorkItemDocumentClassification('correspondence', 'final_result', 'incoming'),
                getProjectWorkItemDocumentClassification('correspondence', 'other', 'none')
            ]),
            sharePointUrlValidationJson: JSON.stringify({
                accepted: normalizeProjectWorkItemSharePointUrl('https://dacvn.sharepoint.com/sites/DLegal/tai-lieu.docx?d=abc123'),
                rejectedHttp: (() => {
                    try {
                        normalizeProjectWorkItemSharePointUrl('http://dacvn.sharepoint.com/sites/DLegal/tai-lieu.docx');
                        return false;
                    } catch {
                        return true;
                    }
                })(),
                rejectedImpostor: (() => {
                    try {
                        normalizeProjectWorkItemSharePointUrl('https://dacvn.sharepoint.com.evil.example/tai-lieu.docx');
                        return false;
                    } catch {
                        return true;
                    }
                })()
            })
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
    assert.deepEqual(headers, ['STT', 'Đầu việc', 'Người phụ trách', 'Trạng thái', 'Revision', 'Deadline', 'Check-in']);

    const desktopTableMarkup = rendered.table.match(/<table\b[\s\S]*?<\/table>/i)?.[0] || '';
    const tableClasses = getHtmlClassTokens(desktopTableMarkup);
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
    includes(tableClasses, 'pwi-work-action', 'Mỗi đầu việc có thể check-in phải có thao tác trực tiếp, không cần tự tìm trong drawer');
    includes(rendered.table, 'openProjectWorkItemQuickCheckIn', 'Check-in nhanh tại bảng phải mở thẳng bước xác nhận an toàn');
    assert.equal(
        tableClasses.filter(className => className === 'pwi-work-comment-trigger').length,
        rendered.itemCount - 1,
        'Đầu việc chưa có Comment phải có nút dấu cộng; đầu việc đã có Comment không được lặp nút sửa'
    );
    assert.equal(
        rendered.table.includes('<span>Comment</span>') || rendered.table.includes('<span>Sửa comment</span>'),
        false,
        'Nút thêm Comment trong tên đầu việc chỉ được hiển thị icon dấu cộng'
    );
    includes(tableClasses, 'pwi-work-row--has-comment', 'Comment đã lưu phải nằm trong chính hàng đầu việc');
    assert.equal(tableClasses.includes('pwi-work-comment-row'), false, 'Không được tạo hàng Comment riêng');
    assert.equal(tableClasses.includes('pwi-work-comment-spacer'), false, 'Không được tạo các ô trống giả cho Comment');
    includes(tableClasses, 'comment-check-btn', 'Comment phải khôi phục thao tác đánh dấu đã xử lý');
    includes(tableClasses, 'comment-edit-btn', 'Comment phải khôi phục thao tác sửa');
    includes(tableClasses, 'comment-delete-btn', 'Comment phải khôi phục thao tác xóa');
    assert.equal(tableClasses.includes('pwi-work-open-button'), false, 'Không được lặp nút mở ở cột Chi tiết');
    includes(tableClasses, 'pwi-assignee--button', 'Owner/Admin vẫn phải mở được bộ chọn nhiều người phụ trách ngay trong cột riêng');
    assert.equal(tableClasses.includes('pwi-revision-state'), false, 'Revision trong bảng phải hiển thị một dòng, không dùng trạng thái phụ bên dưới');
    for (const removedClass of ['pwi-row', 'checklist-template-actions', 'pwi-legacy-comment']) {
        assert.equal(tableClasses.includes(removedClass), false, `Bảng đầu việc không được render class cũ ${removedClass}`);
    }
    includes(rendered.roadmap, 'class="compliance-detail-summary"', 'Số hồ sơ và số đầu việc đã giao phải dùng cùng một dòng tóm tắt');
    includes(rendered.roadmap, 'Đã giao <strong>', 'Dòng tóm tắt phải hiển thị tỷ lệ đã giao đầu việc');
    assert.equal(rendered.roadmap.includes('class="step-duration-control"'), false, 'Nút Sửa không được nằm cạnh số ngày thủ tục');
    assert.match(
        rendered.roadmapScheduleEditing,
        /step-schedule-adjust-btn"[\s\S]*?<\/button>\s*<button[^>]*step-schedule-save-btn/,
        'Khi đang sửa, nút Hủy sửa phải đứng ngay bên cạnh nút Lưu lịch'
    );
    assert.match(
        rendered.overview,
        /pwi-schedule-heading-actions[\s\S]*?pwi-schedule-edit-link[\s\S]*?pwi-schedule-state/,
        'Trong drawer, Sửa kế hoạch phải cùng hàng và đứng cạnh trạng thái còn ngày'
    );
    assert.equal(rendered.overviewScheduleEditing.includes('pwi-deadline-mode-select'), false, 'Tab Tổng quan không được buộc người dùng chọn kiểu deadline');
    includes(rendered.overviewScheduleEditing, 'pwi-deadline-date-input', 'Tab Tổng quan phải cho sửa trực tiếp ngày deadline');
    includes(rendered.overviewScheduleEditing, 'min="', 'Ngày deadline phải có cận dưới theo lịch thủ tục');
    includes(rendered.overviewScheduleEditing, 'max="', 'Ngày deadline phải có cận trên theo lịch thủ tục');
    includes(rendered.overviewScheduleEditing, 'pwi-schedule-save-btn', 'Tab Tổng quan phải có thao tác lưu kế hoạch trực tiếp');

    const revisionCycles = JSON.parse(rendered.revisionCyclesJson);
    assert.deepEqual(JSON.parse(rendered.finalResultPolicyJson), [
        '2:submission',
        '3:infra_submission'
    ], 'Chỉ hai đầu việc nộp hồ sơ không có dòng kết quả riêng mới phải chờ kết quả');
    const expectedRevisionLabels = {
        planned: 'R1',
        required: 'R2 cần chỉnh sửa',
        active: 'R2 đang thực hiện',
        completed: 'R2 đã check-in'
    };
    const expectedRevisionTableLabels = {
        planned: 'R1',
        required: 'R2',
        active: 'R2',
        completed: 'R2'
    };
    const stateRevisionCounters = { planned: 41, required: 42, active: 43, completed: 44 };
    for (const [state, expectedLabel] of Object.entries(expectedRevisionLabels)) {
        assert.equal(revisionCycles[state].label, expectedLabel, `Helper revision sai nhãn cho trạng thái ${state}`);
        includes(
            normalizeHtmlText(rendered.revisionTables[state]),
            expectedRevisionTableLabels[state],
            `Bảng đầu việc phải chỉ hiển thị version ${expectedRevisionTableLabels[state]}`
        );
        assert.equal(
            normalizeHtmlText(rendered.revisionTables[state]).includes(`R${stateRevisionCounters[state]}`),
            false,
            'stateRevision không được hiển thị như số revision nghiệp vụ'
        );
    }
    assert.equal(normalizeHtmlText(rendered.revisionTables.completed).includes('Hoàn thành'), false, 'Đầu việc cần kết quả không được coi check-in là hoàn thành');
    includes(normalizeHtmlText(rendered.revisionTables.completed), 'Chờ kết quả', 'Bảng phải có thao tác kết quả ngay sau khi check-in');
    const completedStatusCell = rendered.revisionTables.completed.match(/<td class="pwi-work-status-cell">([\s\S]*?)<\/td>/i);
    assert.notEqual(completedStatusCell, null, 'Bảng phải có cột Trạng thái');
    assert.equal(
        completedStatusCell[1].includes('fa-circle-check'),
        false,
        'Trạng thái Chờ kết quả không được tự thêm icon khác với các trạng thái cùng cột'
    );
    includes(rendered.revisionTables.completed, 'openProjectWorkItemResultCapture', 'Thao tác chờ kết quả phải mở thẳng biểu mẫu kết quả');
    const completedRevisionCell = rendered.revisionTables.completed.match(/<td class="pwi-work-revision-cell">([\s\S]*?)<\/td>/i);
    assert.notEqual(completedRevisionCell, null, 'Bảng phải có cột Revision');
    assert.equal(normalizeHtmlText(completedRevisionCell[1]), 'R2', 'Cột Revision chỉ được hiển thị version, không trộn trạng thái');
    includes(normalizeHtmlText(rendered.revisionTables.resultCompleted), 'Xem kết quả', 'Có kết quả hiện hành phải tạo liên kết trực tiếp trong bảng');
    includes(rendered.revisionTables.resultCompleted, 'openProjectWorkItemResult', 'Liên kết kết quả phải mở đúng hồ sơ kết quả');
    includes(rendered.revisionTables.resultCompleted, 'aria-label="Xem kết quả Quyết định phê duyệt Quy hoạch 1/500', 'Liên kết kết quả phải có tên truy cập đầy đủ ngữ cảnh');
    const completion = JSON.parse(rendered.completionJson);
    assert.equal(completion.checkedInOnly, false, 'Đầu việc final_result mới check-in chưa được tính hoàn thành');
    assert.equal(completion.resultConfirmed, true, 'Kết quả đúng revision phải xác nhận hoàn thành');
    assert.equal(completion.currentResult.documentId, 'doc-result-2', 'Summary kết quả phải trỏ đúng document');
    assert.match(rendered.assignedOptions, /type="checkbox"[^>]*value="editor-1"[\s\S]*?checked/, 'Đầu việc đã giao phải đánh dấu đúng người phụ trách hiện tại');

    const plannedRevisionPanel = rendered.revisionPanels.planned;
    includes(normalizeHtmlText(plannedRevisionPanel), 'Xác nhận check-in R1', 'Xác nhận check-in nhanh phải nằm inline trong panel');
    assert.match(
        plannedRevisionPanel,
        /<details\b[^>]*class="[^"]*\bpwi-current-revision\b[^"]*"[^>]*open[^>]*>[\s\S]*?<summary\b[^>]*class="pwi-current-revision-main"[\s\S]*?<\/summary>[\s\S]*?class="pwi-revision-form"[\s\S]*?submitProjectWorkItemCheckIn[\s\S]*?<\/details>/i,
        'Nút thu gọn/mở rộng phải nằm ngay trên hàng Revision hiện hành'
    );
    assert.equal(
        (plannedRevisionPanel.match(/<details\b/gi) || []).length,
        1,
        'Form Check-in không được có thêm disclosure con gây tốn chiều cao'
    );
    assert.equal(
        normalizeHtmlText(plannedRevisionPanel).includes('Ghi chú và file (nếu có)'),
        false,
        'Form Check-in không được giữ dòng tiêu đề phụ gây tốn chiều cao'
    );
    includes(plannedRevisionPanel, 'class="pwi-revision-form"', 'Form Check-in phải có vùng bố cục trực tiếp');
    assert.match(
        plannedRevisionPanel,
        /name="actualCompletionDateDisplay"[^>]*type="text"[^>]*placeholder="dd\/mm\/yyyy"/,
        'Ngày hoàn thành thực tế phải hiển thị nhất quán theo dd/mm/yyyy'
    );
    assert.match(
        plannedRevisionPanel,
        /name="actualCompletionDate"[^>]*type="date"/,
        'Lịch chọn ngày vẫn phải giữ giá trị ISO nội bộ cho Check-in'
    );
    includes(normalizeHtmlText(rendered.revisionPanels.quickActive), 'Xác nhận check-in R1', 'R1 đang thực hiện và không có yêu cầu sửa vẫn được check-in nhanh');
    assert.equal(
        normalizeHtmlText(rendered.revisionPanels.required).includes('Xác nhận check-in R2'),
        false,
        'Revision cần chỉnh sửa phải dùng form đầy đủ, không được check-in nhanh'
    );
    assert.equal(
        normalizeHtmlText(rendered.revisionPanels.active).includes('Xác nhận check-in R2'),
        false,
        'R2 bắt nguồn từ yêu cầu chỉnh sửa vẫn phải dùng form đầy đủ sau khi bắt đầu'
    );
    assert.equal(
        normalizeHtmlText(rendered.revisionPanels.completed).includes('Check-in nhanh R2'),
        false,
        'Revision đã check-in không được tiếp tục hiện thao tác check-in nhanh'
    );
    includes(normalizeHtmlText(rendered.revisionPanels.completed), 'Ghi nhận kết quả R2', 'Revision đã check-in phải chỉ rõ bước tiếp theo');
    includes(rendered.revisionPanels.completed, 'openProjectWorkItemResultCapture', 'Bước tiếp theo phải mở thẳng biểu mẫu kết quả');
    includes(normalizeHtmlText(rendered.rolloutCompletedTable), 'Chờ kết quả', 'Bản ghi completed từ client cũ vẫn phải có đường tắt ghi kết quả trong cửa sổ rollout');
    includes(normalizeHtmlText(rendered.rolloutCompletedPanel), 'Ghi nhận kết quả R1', 'Drawer phải hỗ trợ hoàn tất dữ liệu client cũ chưa có summary kết quả');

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
    includes(rendered.revisions, 'submitProjectWorkItemCheckIn', 'Form check-in phải tiếp tục nằm trong tab Check-in');
    includes(rendered.revisions, 'class="pwi-checkin-note-templates"', 'Form Check-in phải có nhóm câu mẫu chọn nhanh');
    includes(rendered.revisionPanels.completed, 'class="pwi-reopen-reason-templates"', 'Form Mở lại đầu việc phải có nhóm lý do mẫu chọn nhanh');
    includes(rendered.revisionPanels.completed, 'applyProjectWorkItemReopenReasonTemplate', 'Lý do mẫu phải được chèn vào đúng ô Lý do yêu cầu sửa');
    assert.doesNotMatch(normalizeHtmlText(rendered.revisions), /Chọn nhanh/, 'Nhóm câu mẫu không được giữ nhãn Chọn nhanh gây tốn chỗ');
    assert.doesNotMatch(
        normalizeHtmlText(rendered.revisions),
        /Check-in đầy đủ|Biểu mẫu đang mở/,
        'Header Check-in không được giữ hai nhãn phụ gây tốn chiều cao'
    );
    includes(rendered.revisions, 'name="sharePointUrls" type="url"', 'Form Check-in phải có thẻ nhập Link SharePoint');
    includes(rendered.revisions, 'addProjectWorkItemCheckInSharePointLink', 'Form Check-in phải cho thêm nhiều Link SharePoint');
    assert.match(rendered.revisions, /class="[^"]*\bpwi-checkin-sharepoint-group\b[^"]*"/, 'Link SharePoint phải dùng nhóm hàng phẳng, không dùng thẻ màu riêng');
    includes(rendered.revisions, 'class="pwi-checkin-sharepoint-title"', 'Tiêu đề Liên kết SharePoint phải nằm riêng phía trên ô nhập');
    assert.doesNotMatch(rendered.revisions, /pwi-checkin-sharepoint-row[\s\S]*?pwi-checkin-sharepoint-label/, 'Mỗi hàng nhập không được lặp lại tiêu đề Liên kết SharePoint');
    assert.doesNotMatch(rendered.revisions, /pwi-checkin-sharepoint-panel/, 'Link SharePoint không được giữ thẻ bao màu xanh');
    assert.match(
        rendered.revisions,
        /pwi-checkin-sharepoint-row[\s\S]*pwi-checkin-add-link[\s\S]*pwi-checkin-remove-link/,
        'Dấu cộng phải nằm ngay trước nút xóa trong cùng hàng Link SharePoint'
    );
    includes(rendered.revisions, 'name="files" type="file" multiple', 'Form Check-in phải cho chọn nhiều tệp');
    includes(
        normalizeHtmlText(rendered.revisions),
        'Khuyến cáo: Ưu tiên dùng Link SharePoint, đặc biệt với hồ sơ lớn hoặc nhiều tài liệu. Tải lên tối đa 10 tệp, 50 MB/tệp.',
        'Form phải hiển thị câu khuyến cáo SharePoint ngắn gọn'
    );
    assert.doesNotMatch(
        rendered.revisions,
        /pwi-checkin-file-limits[^>]*>[\s\S]*?fa-circle-info/,
        'Câu khuyến cáo không được giữ icon phía trước'
    );
    assert.equal(
        (rendered.revisionsWithSharePoint.match(/class="pwi-sharepoint-link"/g) || []).length,
        2,
        'Mỗi Link SharePoint của revision phải hiện thành một thẻ riêng'
    );
    includes(rendered.revisionsWithSharePoint, 'target="_blank"', 'Thẻ SharePoint phải mở an toàn ở tab mới');

    for (const [mode, html] of [
        ['Đầu vào', rendered.inputDocuments],
        ['Kết quả', rendered.resultDocuments],
        ['Văn bản đến/đi', rendered.correspondenceDocuments]
    ]) {
        includes(getHtmlClassTokens(html), 'pwi-disclosure--form', `${mode} phải thu gọn form cập nhật trong disclosure`);
    }
    includes(rendered.inputDocuments, '<input type="hidden" name="purpose" value="input">', 'Đầu vào phải mặc định đúng mục đích');
    includes(rendered.resultDocuments, '<input type="hidden" name="purpose" value="final_result">', 'Kết quả phải mặc định đúng mục đích');
    includes(rendered.inputDocuments, 'data-document-view="input"', 'Hồ sơ phải có lựa chọn Đầu vào');
    includes(rendered.resultDocuments, 'data-document-view="result"', 'Hồ sơ phải có lựa chọn Kết quả');
    includes(rendered.resultDocuments, '<input type="hidden" name="relatedRevisionId" value="rev-1">', 'Kết quả phải khóa đúng revision hiện hành');
    includes(rendered.resultDocuments, 'Kết quả sẽ xác nhận R1', 'Form phải cho biết rõ revision được xác nhận');
    includes(rendered.resultDocuments, 'Thông tin văn bản', 'Metadata tùy chọn phải nằm trong một disclosure gọn');
    includes(rendered.resultDocuments, '<input type="hidden" name="direction" value="incoming">', 'Kết quả phải tự động là văn bản đến để xuất hiện trong tab Văn bản');
    includes(rendered.resultDocuments, 'name="sharePointUrl" type="url"', 'Kết quả phải cho nhập Link SharePoint');
    includes(rendered.inputDocuments, 'name="sharePointUrl" type="url"', 'Hồ sơ đầu vào phải cho nhập Link SharePoint');
    includes(rendered.correspondenceDocuments, 'name="sharePointUrl" type="url"', 'Văn bản đến/đi phải cho nhập Link SharePoint');
    assert.equal(rendered.resultDocuments.includes('name="files" type="file" required'), false, 'Kết quả có Link SharePoint không được bắt buộc thêm file');
    assert.equal(rendered.correspondenceDocuments.includes('name="files" type="file" required'), false, 'Văn bản có Link SharePoint không được bắt buộc thêm file');
    includes(rendered.resultDocuments, 'pwi-empty--compact', 'Khi có thể ghi kết quả, trạng thái rỗng phải gọn để không đẩy biểu mẫu xuống xa');
    includes(rendered.resultDocumentsOpen, 'class="pwi-disclosure pwi-disclosure--form" open', 'CTA ghi nhận kết quả phải tự mở biểu mẫu');
    includes(rendered.resultDocumentsNotCheckedIn, 'Revision chưa check-in', 'Có revision dự kiến vẫn phải check-in trước khi tải kết quả');
    assert.equal(rendered.resultDocumentsNotCheckedIn.includes('onsubmit="submitProjectWorkItemDocument(event)"'), false, 'Không được hiện form kết quả khi revision chưa check-in');
    includes(rendered.resultDocumentsWithoutRevision, 'Chưa có revision', 'Kết quả phải hướng dẫn check-in trước khi tải lên');
    assert.equal(rendered.resultDocumentsWithoutRevision.includes('onsubmit="submitProjectWorkItemDocument(event)"'), false, 'Không được hiện form kết quả khi chưa có revision');
    includes(rendered.inputDocuments, '<select name="direction" required', 'Đầu vào vẫn phải có thể đồng thời là văn bản đến/đi');
    assert.match(
        rendered.inputDocuments,
        /<select name="direction"[\s\S]*?<\/label>\s*<label class="pwi-field"><span>Tiêu đề \/ trích yếu/s,
        'Loại luân chuyển và Tiêu đề / trích yếu phải nằm liền nhau trong cùng hàng lưới'
    );
    assert.match(
        rendered.inputDocuments,
        /<span>Ngày nhận<\/span>[\s\S]*?<\/label>\s*<label class="pwi-field"><span>Ngày ban hành<\/span>/s,
        'Ngày nhận và Ngày ban hành phải nằm liền nhau trong cùng hàng lưới'
    );
    assert.equal(
        (rendered.inputDocuments.match(/>Cơ quan\/đối tác<\/span>/g) || []).length,
        1,
        'Biểu mẫu chỉ được có một trường Cơ quan/đối tác'
    );
    assert.equal(rendered.inputDocuments.includes('Tên cơ quan/đối tác'), false, 'Không được lặp trường tên cơ quan/đối tác');
    includes(rendered.inputDocuments, 'role="group" aria-labelledby="pwiCounterpartyLabel_input"', 'Trường gộp phải có nhãn truy cập chung cho select và nút thêm mới');
    includes(rendered.inputDocuments, 'title="Thêm mới vào danh bạ"', 'Trường Cơ quan/đối tác phải cho thêm mới ngay tại chỗ');
    includes(rendered.inputDocuments, '<option value="">Chọn từ danh bạ</option>', 'Trường Cơ quan/đối tác phải cho chọn từ danh bạ');
    assert.equal(rendered.resultDocuments.includes('<select name="direction"'), false, 'Form Kết quả không được bắt người dùng chọn lại loại luân chuyển');
    assert.match(
        rendered.resultDocuments,
        /<span>Ngày nhận<\/span>[\s\S]*?<\/label>\s*<label class="pwi-field"><span>Ngày ban hành<\/span>/s,
        'Thông tin kết quả cũng phải đặt hai ngày trên cùng một hàng'
    );
    assert.equal(rendered.resultDocuments.includes('Tên cơ quan/đối tác'), false, 'Thông tin kết quả không được lặp trường cơ quan/đối tác');
    includes(rendered.correspondenceDocuments, '<select name="purpose" required', 'Văn bản đến/đi vẫn phải phân loại được là đầu vào hoặc khác');
    assert.equal(rendered.correspondenceDocuments.includes('<option value="final_result">'), false, 'Kết quả chỉ được tạo trong Hồ sơ → Kết quả để tránh hai luồng trùng nhau');
    includes(rendered.correspondenceDocuments, '<select name="direction" required', 'Tab Văn bản đến/đi phải cho chọn chiều văn bản');
    includes(rendered.resultDocumentsConfirmed, 'Kết quả hiện hành · R2', 'Thẻ kết quả hiện hành phải được phân biệt rõ');
    includes(rendered.resultDocumentsConfirmed, 'Mở trên SharePoint', 'Thẻ kết quả phải có thao tác mở Link SharePoint');
    includes(rendered.resultDocumentsConfirmed, 'target="_blank"', 'Link SharePoint phải mở ở tab mới');
    includes(rendered.resultDocumentsConfirmed, '>Lịch sử</span>', 'Kết quả thuộc revision cũ phải được đánh dấu lịch sử');
    includes(rendered.resultDocumentsConfirmed, 'aria-labelledby="pwiDocumentTitle_doc-result-2"', 'Thẻ kết quả đích phải có tên truy cập từ tiêu đề');
    includes(rendered.resultDocumentsConfirmed, 'Kết quả đã xác nhận', 'Revision đã có kết quả phải thông báo rõ trạng thái hoàn thành');
    assert.equal(rendered.resultDocumentsConfirmed.includes('onsubmit="submitProjectWorkItemDocument(event)"'), false, 'Revision đã có kết quả hiện hành không được hiện lại biểu mẫu tạo kết quả');
    assert.deepEqual(JSON.parse(rendered.classificationJson), [
        { purpose: 'input', direction: 'incoming' },
        { purpose: 'final_result', direction: 'incoming' },
        null,
        null
    ], 'Kết quả chỉ được tạo từ Hồ sơ nhưng vẫn tự động xuất hiện như Văn bản đến');
    const sharePointUrlValidation = JSON.parse(rendered.sharePointUrlValidationJson);
    assert.equal(sharePointUrlValidation.accepted.startsWith('https://dacvn.sharepoint.com/'), true, 'Link SharePoint hợp lệ phải được chuẩn hóa');
    assert.equal(sharePointUrlValidation.rejectedHttp, true, 'Link SharePoint không dùng HTTPS phải bị chặn');
    assert.equal(sharePointUrlValidation.rejectedImpostor, true, 'Tên miền giả mạo SharePoint phải bị chặn');

    const createdOrganizationSelection = JSON.parse(vm.runInContext(`(() => {
        let onSaved = null;
        const select = {
            value: '',
            isConnected: true,
            options: [{ value: 'org-new' }],
            appendChild() {}
        };
        const form = { elements: { counterpartyOrganizationId: select } };
        select.form = form;
        window.dLegalOrganizationDirectory = {
            openCreate(input) {
                onSaved = input.onSaved;
                return true;
            }
        };
        projectWorkflowState.drawer.draftDirty = false;
        openProjectWorkItemOrganizationCreate(form);
        onSaved({ id: 'org-new', name: 'Cơ quan mới' });
        return JSON.stringify({
            hasCallback: typeof onSaved === 'function',
            selectedId: select.value,
            draftDirty: projectWorkflowState.drawer.draftDirty
        });
    })()`, context));
    assert.deepEqual(createdOrganizationSelection, {
        hasCallback: true,
        selectedId: 'org-new',
        draftDirty: true
    }, 'Tổ chức vừa thêm mới phải được chọn lại và giữ trạng thái draft của biểu mẫu');
}

function testProjectResultPortfolioBehavior() {
    const { context } = createTrackerContext();
    const rendered = JSON.parse(vm.runInContext(`(() => {
        const project = projects[0];
        project.step_2_iterations = ['initial', 'amendment_1'];
        const baseItem = getStepDocuments(project, 2, 'initial')[0];
        const amendmentItem = getStepDocuments(project, 2, 'amendment_1')[0];
        const baseRecord = {
            id: getProjectWorkItemId(project.id, 2, baseItem.key, 'initial'),
            projectId: String(project.id),
            stepId: 2,
            itemKey: baseItem.key,
            title: 'Tờ trình quy hoạch gốc',
            latestResultDocumentId: 'result-base'
        };
        const baseSecondItem = getStepDocuments(project, 2, 'initial')[1];
        const baseSecondRecord = {
            id: getProjectWorkItemId(project.id, 2, baseSecondItem.key, 'initial'),
            projectId: String(project.id),
            stepId: 2,
            itemKey: baseSecondItem.key,
            title: 'Bản vẽ quy hoạch gốc',
            latestResultDocumentId: 'result-base-second'
        };
        const amendmentRecord = {
            id: getProjectWorkItemId(project.id, 2, amendmentItem.key, 'amendment_1'),
            projectId: String(project.id),
            stepId: 2,
            itemKey: getProjectWorkItemScopedKey(amendmentItem.key, 'amendment_1'),
            title: 'Tờ trình quy hoạch điều chỉnh 1',
            latestResultDocumentId: 'result-amendment'
        };
        const archivedRecord = {
            id: 'archived-result-work-item',
            projectId: String(project.id),
            stepId: 2,
            itemKey: 'historical_submission__amendment_9',
            title: 'Đầu việc đã xóa khỏi quy trình',
            latestResultDocumentId: 'result-archived'
        };
        const records = getProjectWorkItemMap(project.id);
        records.set(baseRecord.id, baseRecord);
        records.set(baseSecondRecord.id, baseSecondRecord);
        records.set(amendmentRecord.id, amendmentRecord);
        records.set(archivedRecord.id, archivedRecord);
        const html = renderProjectResultPortfolio(project, {
            status: 'ready',
            documents: [{
                id: 'result-base',
                projectId: String(project.id),
                workItemId: baseRecord.id,
                purpose: 'final_result',
                number: '12/QĐ-UBND',
                subject: 'Quyết định phê duyệt quy hoạch gốc',
                issueDate: '2026-08-01',
                createdAt: '2026-08-01T08:30:00.000Z',
                files: [{ id: 'base-pdf', name: 'quyet-dinh-goc.pdf', size: 2048 }]
            }, {
                id: 'result-base-second',
                projectId: String(project.id),
                workItemId: baseSecondRecord.id,
                purpose: 'final_result',
                number: '13/QĐ-UBND',
                subject: 'Bản vẽ quy hoạch gốc',
                createdAt: '2026-08-01T09:30:00.000Z',
                files: [{ id: 'base-second-pdf', name: 'ban-ve-quy-hoach-goc.pdf', size: 2048 }]
            }, {
                id: 'result-base-history',
                projectId: String(project.id),
                workItemId: baseRecord.id,
                purpose: 'final_result',
                subject: 'Kết quả lịch sử không được lặp lại ở thủ tục',
                createdAt: '2026-07-31T08:30:00.000Z',
                files: []
            }, {
                id: 'result-amendment',
                projectId: String(project.id),
                workItemId: amendmentRecord.id,
                purpose: 'final_result',
                subject: 'Quyết định phê duyệt điều chỉnh',
                createdAt: '2026-08-02T08:30:00.000Z',
                sharePointUrl: 'https://dacvn.sharepoint.com/sites/DLegal/Shared%20Documents/dieu-chinh.pdf?d=abc123',
                files: []
            }, {
                id: 'result-archived',
                projectId: String(project.id),
                workItemId: archivedRecord.id,
                purpose: 'final_result',
                subject: 'Quyết định lịch sử',
                createdAt: '2026-08-03T08:30:00.000Z',
                files: [{ id: 'archived-pdf', name: 'quyet-dinh-lich-su.pdf', size: 1024 }]
            }, {
                id: 'not-a-result',
                projectId: String(project.id),
                workItemId: baseRecord.id,
                purpose: 'input',
                subject: 'Không phải kết quả',
                files: []
            }]
        });

        let opened = null;
        let saved = 0;
        let warning = '';
        saveProjectsState = () => { saved += 1; };
        selectProject = () => {};
        openProjectWorkItemResult = (...args) => { opened = args; };
        showProjectWorkflowToast = message => { warning = message; };
        const openedSource = openProjectResultSource(project.id, amendmentRecord.id, 'result-amendment');
        const missingSource = openProjectResultSource(project.id, archivedRecord.id, 'result-archived');
        const acceptanceHtml = renderProjectResultPortfolio(project, {
            status: 'ready',
            documents: [],
            acceptanceResults: [{
                id: 'acceptance-project-result',
                projectId: String(project.id),
                itemId: 'acceptance-fire-safety',
                number: 'VBNT-PCCC-01',
                subject: 'Văn bản nghiệm thu PCCC',
                sharePointUrl: 'https://contoso.sharepoint.com/sites/project/fire-safety',
                files: []
            }, {
                id: 'direct-only-archived-amendment',
                projectId: String(project.id),
                itemId: 'procedure-2-amendment_7',
                stateRevision: 2,
                subject: 'Kết quả đợt điều chỉnh đã xóa',
                sharePointUrl: 'https://contoso.sharepoint.com/sites/project/archived-amendment',
                files: []
            }]
        });
        const checkInHtml = renderProjectResultPortfolio(project, {
            status: 'ready',
            documents: [{
                id: 'checkin-result-base-rev-2',
                projectId: String(project.id),
                workItemId: baseRecord.id,
                purpose: 'final_result',
                sourceType: 'checkin_revision',
                sourceRecordType: 'revision',
                sourceRecordId: 'rev-2',
                sourceRevisionId: 'rev-2',
                relatedRevisionId: 'rev-2',
                number: 'R2',
                subject: 'Đã cập nhật hồ sơ IRC',
                sharePointUrls: [],
                files: [{ id: 'irc-pdf', name: 'irc.pdf', size: 1024 }]
            }]
        });
        const checkInCell = renderProjectResultCell({
            isCurrent: false,
            document: {
                id: 'checkin-result-base-rev-2',
                projectId: String(project.id),
                workItemId: baseRecord.id,
                sourceType: 'checkin_revision',
                sourceRecordType: 'revision',
                sourceRecordId: 'rev-2',
                number: 'R2',
                subject: 'Đã cập nhật hồ sơ IRC',
                files: [{ id: 'irc-pdf', name: 'irc.pdf', size: 1024 }]
            }
        }, { record: baseRecord });
        const explicitResultHtml = renderProjectResultPortfolio(project, {
            status: 'ready',
            documents: [{
                id: 'result-explicit-submission',
                projectId: String(project.id),
                workItemId: baseRecord.id,
                purpose: 'final_result',
                number: 'QĐ-01',
                subject: 'Quyết định phê duyệt quy hoạch gốc',
                files: [{ id: 'explicit-result-pdf', name: 'quyet-dinh.pdf', size: 1024 }]
            }]
        });
        return JSON.stringify({
            html,
            acceptanceHtml,
            checkInHtml,
            checkInCell,
            explicitResultHtml,
            openedSource,
            missingSource,
            opened,
            saved,
            activeIteration: project.step_2_active_iteration,
            warning
        });
    })()`, context));

    const text = normalizeHtmlText(rendered.html);
    includes(text, 'Kết quả thủ tục', 'Section tổng hợp Kết quả phải có tiêu đề rõ ràng');
    includes(rendered.html, 'project-result-table', 'Kết quả phải dùng bảng chung thay vì các thẻ disclosure rời.');
    includes(rendered.html, '<details class="project-result-portfolio"', 'Section Kết quả phải dùng disclosure ngữ nghĩa để mặc định thu gọn.');
    assert.equal(rendered.html.includes('<details class="project-result-portfolio" open'), false, 'Kết quả thủ tục phải thu gọn mặc định.');
    includes(rendered.html, 'project-result-portfolio-summary', 'Disclosure Kết quả phải có summary riêng để mở bằng chuột và bàn phím.');
    includes(text, 'Bước 2', 'Kết quả phải được nhóm theo thủ tục');
    includes(text, 'CP lần đầu', 'Kết quả gốc phải nằm trong đợt CP lần đầu');
    assert.equal(text.includes('Bản vẽ quy hoạch gốc'), false, 'Tab Kết quả thủ tục không được hiển thị hồ sơ trung gian của Quy hoạch.');
    includes(text, '3 kết quả', 'Bộ đếm Kết quả phải tính các kết quả cuối cùng của thủ tục và các đợt điều chỉnh.');
    includes(text, 'Điều chỉnh 1', 'Kết quả phải phân biệt Điều chỉnh 1');
    includes(text, 'Điều chỉnh 9 · Đã xóa khỏi quy trình', 'Kết quả của đợt đã xóa vẫn phải giữ để tra cứu lịch sử');
    includes(rendered.html, 'Quyết định phê duyệt quy hoạch gốc', 'Section phải hiển thị kết quả thuộc CP lần đầu');
    includes(rendered.html, 'Quyết định phê duyệt điều chỉnh', 'Section phải hiển thị kết quả thuộc đợt điều chỉnh');
    includes(rendered.html, 'Điều chỉnh 1 · Văn bản chấp thuận', 'Kết quả cuối cùng của đợt điều chỉnh cũng phải dùng nhãn nghiệp vụ tương ứng.');
    assert.equal(text.includes('Kết quả lịch sử không được lặp lại ở thủ tục'), false, 'Mỗi thủ tục chỉ hiển thị một kết quả cuối cùng, không lặp lịch sử đầu việc.');
    includes(rendered.html, 'quyet-dinh-goc.pdf', 'File kết quả phải hiển thị tên tệp');
    includes(rendered.html, 'data-work-item-id=', 'Nút tải phải dùng mã đầu việc, không lộ Storage path');
    includes(rendered.html, 'downloadProjectWorkItemFile(this)', 'File kết quả phải dùng luồng tải có chữ ký hiện có');
    includes(rendered.html, 'Mở trên SharePoint', 'Kết quả chỉ có SharePoint vẫn phải hiển thị');
    includes(rendered.html, 'openProjectResultSource', 'Kết quả phải có thao tác mở đúng đầu việc nguồn');
    includes(rendered.html, 'openProjectAcceptanceResultDialog', 'Ba hạng mục nghiệm thu phải có thao tác tải kết quả trực tiếp.');
    assert.equal(rendered.html.includes('projectWorkflow.result.tableSource'), false, 'Bảng kết quả không được còn cột Đầu việc nguồn.');
    assert.equal(rendered.html.includes('projectWorkflow.result.tableDate'), false, 'Bảng kết quả không được tách cột Ngày.');
    assert.equal(rendered.html.includes('projectWorkflow.result.tableFiles'), false, 'Bảng kết quả không được tách cột Tệp/Link.');
    includes(text, 'Chưa có kết quả', 'Các thủ tục chưa có hồ sơ Kết quả phải vẫn có một dòng trong bảng.');
    includes(text, 'Nghiệm thu hoàn thành công trình đưa vào sử dụng', 'Bảng Kết quả phải có đầu mục nghiệm thu hoàn thành.');
    includes(text, 'Nghiệm thu PCCC', 'Bảng Kết quả phải có đầu mục nghiệm thu PCCC.');
    includes(text, 'Chạy thử môi trường', 'Bảng Kết quả phải có đầu mục chạy thử môi trường.');
    includes(rendered.acceptanceHtml, 'Văn bản nghiệm thu PCCC', 'Hạng mục nghiệm thu phải hiển thị kết quả được tải trực tiếp.');
    includes(rendered.acceptanceHtml, 'Mở trên SharePoint', 'Kết quả nghiệm thu trực tiếp phải hiển thị Link SharePoint an toàn.');
    includes(normalizeHtmlText(rendered.acceptanceHtml), 'Điều chỉnh 7 · Đã xóa khỏi quy trình', 'Kết quả trực tiếp của đợt đã xóa phải còn một dòng lịch sử để tra cứu.');
    includes(rendered.acceptanceHtml, 'Kết quả đợt điều chỉnh đã xóa', 'Kết quả trực tiếp không có đầu việc nguồn không được biến mất khi xóa đợt thủ tục.');
    includes(rendered.acceptanceHtml, "procedure-2-amendment_7", 'Dòng lịch sử trực tiếp phải giữ thao tác cập nhật theo đúng mã kết quả đã lưu.');
    assert.equal(rendered.html.includes('Không phải kết quả'), false, 'Section tổng hợp không được lẫn hồ sơ không phải Kết quả');
    assert.equal(rendered.openedSource, true, 'Mở nguồn kết quả của đợt hiện hành phải thành công');
    assert.deepEqual(rendered.opened, ['Dự án KCN 1', 2, 0, 'result-amendment']);
    assert.equal(rendered.saved, 1, 'Mở nguồn ở đợt khác phải lưu lựa chọn đợt hiện hành');
    assert.equal(rendered.activeIteration, 'amendment_1', 'Mở nguồn phải chuyển đúng đợt điều chỉnh');
    assert.equal(rendered.missingSource, false, 'Đầu việc đã xóa không được điều hướng tới chỉ số sai');
    includes(rendered.warning, 'không còn trong quy trình', 'Đầu việc đã xóa phải báo rõ lý do không mở được');
    includes(rendered.checkInCell, 'Kết quả từ Check-in', 'Kết quả thủ tục phải hiển thị kết quả lấy từ revision Check-in.');
    includes(rendered.checkInCell, 'data-record-type="revision"', 'Tệp lấy từ revision Check-in phải giữ đúng loại bản ghi để tải an toàn.');
    includes(rendered.checkInCell, 'data-record-id="rev-2"', 'Tệp lấy từ revision Check-in phải giữ đúng mã revision.');
    includes(rendered.explicitResultHtml, 'CP lần đầu · Văn bản chấp thuận', 'Kết quả của Tờ trình Quy hoạch phải hiển thị nhãn Văn bản chấp thuận.');
    assert.equal(rendered.explicitResultHtml.includes('CP lần đầu · Tờ trình quy hoạch gốc'), false, 'Embed kết quả đã xác nhận không được giữ nhãn Tờ trình nguồn.');

    const dialogOpened = JSON.parse(vm.runInContext(`(() => {
        const project = projects[0];
        const itemId = 'procedure-1-initial';
        const opened = openProjectAcceptanceResultDialog(project.id, itemId);
        const modal = document.getElementById('projectAcceptanceResultModal');
        return JSON.stringify({
            opened,
            isModalVisible: modal && !modal.classList.contains('hidden'),
            projectIdValue: modal?.querySelector('#projectAcceptanceResultProjectId')?.value
        });
    })()`, context));
    assert.equal(dialogOpened.opened, true, 'openProjectAcceptanceResultDialog phải trả về true ngay lập tức.');
    assert.equal(dialogOpened.isModalVisible, true, 'Modal kết quả thủ tục phải hiển thị ngay khi bấm mà không chờ mạng.');
    assert.equal(dialogOpened.projectIdValue, 'Dự án KCN 1', 'Modal phải được gán đúng ID dự án.');
}

function testProjectImagePersistenceBehavior() {
    const { context } = createTrackerContext();
    const result = JSON.parse(vm.runInContext(`(() => {
        const staleProjectReference = projects[0];
        projects = [{ ...staleProjectReference }];
        const persistentProject = applyUploadedProjectImages(staleProjectReference.id, {
            logo: {
                name: 'logo-du-an.jpg',
                storagePath: 'private/projects/D2503_FRT2/identity/logo_D2503_FRT2_1787626100209.jpg',
                contentType: 'image/jpeg',
                uploadedAt: '2026-08-25T02:48:21.406Z',
                dataUrl: 'data:image/jpeg;base64,preview-only',
                downloadUrl: 'https://firebasestorage.googleapis.com/logo-tokenized.jpg'
            }
        });
        return JSON.stringify({
            staleLogo: staleProjectReference.logo || null,
            persistentProjectIsCurrent: persistentProject === projects[0],
            logo: projects[0].logo,
            logoUrl: projects[0].logoUrl
        });
    })()`, context));

    assert.equal(result.staleLogo, null, 'Logo không được ghi vào tham chiếu dự án cũ sau khi đồng bộ thay thế danh sách.');
    assert.equal(result.persistentProjectIsCurrent, true, 'Phải tìm lại đúng dự án hiện hành trước khi gắn logo đã tải.');
    assert.equal(result.logo.url, 'https://firebasestorage.googleapis.com/logo-tokenized.jpg', 'Logo phải ưu tiên URL Firebase có quyền truy cập lâu dài hơn preview tạm.');
    assert.equal(result.logoUrl, 'https://firebasestorage.googleapis.com/logo-tokenized.jpg', 'Sidebar phải nhận URL logo đã lưu ổn định.');
    assert.equal(Object.hasOwn(result.logo, 'dataUrl'), false, 'Không được nhúng preview base64 trùng lặp vào dữ liệu dự án.');

    const legacyFallback = vm.runInContext(`(() => {
        const project = projects[0];
        project.logo = { name: 'logo-cu-khong-co-url.jpg' };
        project.logoUrl = 'https://assets.example.test/logo-fallback.jpg';
        return getProjectLogoUrl(project);
    })()`, context);
    assert.equal(
        legacyFallback,
        'https://assets.example.test/logo-fallback.jpg',
        'Logo object cũ không có URL phải fallback sang logoUrl còn hợp lệ.'
    );

    const archivedEditAccess = JSON.parse(vm.runInContext(`(() => {
        const project = projects[0];
        project.lifecycleStatus = 'archived';
        const admin = canEditProjectInfo(project.id);
        projectAccessState.role = 'editor';
        const editor = canEditProjectInfo(project.id);
        return JSON.stringify({ admin, editor });
    })()`, context));
    assert.equal(archivedEditAccess.admin, true, 'Owner/Admin phải được chỉnh sửa thông tin dự án archived.');
    assert.equal(archivedEditAccess.editor, false, 'Người dùng thường không được chỉnh sửa thông tin dự án archived.');
}

function testProjectActivityLogTabBehavior() {
    const sync = readUtf8('assets/js/firebase-sync.js');
    includes(sync, 'loadProjectWorkItemActivityEvents', 'Cloud Store phải có luồng đọc nhật ký đầu việc theo dự án.');

    const { context } = createTrackerContext();
    const rendered = JSON.parse(vm.runInContext(`(() => {
        const tabs = ['results', 'plan', 'activity'].map(id => ({
            dataset: { projectDetailTab: id },
            tabIndex: null,
            attributes: {},
            classList: {
                values: new Set(),
                toggle(name, enabled) { if (enabled) this.values.add(name); else this.values.delete(name); },
                contains(name) { return this.values.has(name); }
            },
            setAttribute(name, value) { this.attributes[name] = value; }
        }));
        const panels = ['results', 'plan', 'activity'].map(id => ({ dataset: { projectDetailPanel: id }, hidden: false }));
        const host = {
            querySelectorAll(selector) {
                return selector === '[data-project-detail-tab]' ? tabs : panels;
            }
        };
        setProjectDetailInformationTab(projects[0].id, 'activity', host);
        const html = renderProjectActivityLog(projects[0], {
            status: 'ready',
            events: [{
                id: 'event-1',
                type: 'checked_in',
                workItemTitle: 'ERC (Giấy chứng nhận đăng ký doanh nghiệp)',
                stepId: 1,
                actorName: 'Nguyễn An',
                at: '2026-08-22T08:30:00.000Z'
            }]
        });
        const emptyHtml = renderProjectActivityLog(projects[0], { status: 'ready', events: [] });
        return JSON.stringify({
            activeTab: tabs.find(tab => tab.classList.contains('active'))?.dataset.projectDetailTab,
            visiblePanel: panels.find(panel => !panel.hidden)?.dataset.projectDetailPanel,
            html,
            emptyHtml
        });
    })()`, context));

    assert.equal(rendered.activeTab, 'activity', 'Tab Nhật ký hoạt động phải được kích hoạt độc lập với Kết quả và Lịch sử kế hoạch.');
    assert.equal(rendered.visiblePanel, 'activity', 'Chỉ panel Nhật ký hoạt động được hiển thị sau khi chọn tab.');
    includes(rendered.html, 'Nhật ký hoạt động', 'Tab mới phải có tiêu đề Nhật ký hoạt động.');
    includes(rendered.html, 'ERC (Giấy chứng nhận đăng ký doanh nghiệp)', 'Nhật ký phải xác định đầu việc phát sinh thao tác.');
    includes(rendered.html, 'Nguyễn An', 'Nhật ký phải hiển thị người thực hiện khi dữ liệu có sẵn.');
    includes(rendered.emptyHtml, 'Chưa có hoạt động nào', 'Nhật ký rỗng phải có trạng thái giải thích rõ ràng.');
}

function testProjectAcceptanceResultDialogPresentationContract() {
    const tracker = readUtf8('assets/js/tracker.js');
    const trackerCss = readUtf8('assets/css/10-tracker.css');
    includes(tracker, 'project-acceptance-result-dialog', 'Popup Cập nhật kết quả phải có modifier riêng, không dùng khung Thêm đầu việc chật.');
    includes(tracker, 'tracker-file-input-control', 'Popup Cập nhật kết quả phải tái dùng control chọn tệp chuẩn của ứng dụng.');
    includes(tracker, "projectWorkflowText('file.chooseMultiple'", 'Nút chọn nhiều tệp phải lấy nhãn theo ngôn ngữ ứng dụng.');
    includes(tracker, "projectWorkflowText('file.noneChosen'", 'Trạng thái chưa chọn tệp phải lấy nhãn theo ngôn ngữ ứng dụng.');
    includes(tracker, 'syncProjectImageFileInputLabel(this)', 'Tên tệp đã chọn trong popup phải được cập nhật qua luồng file control dùng chung.');
    const selectionGuard = tracker.indexOf('selectedFiles.length > 10');
    const uploadStart = tracker.indexOf('Promise.all(selectedFiles.map');
    assert.ok(selectionGuard >= 0 && uploadStart > selectionGuard, 'Phải chặn quá 10 tệp trước khi bắt đầu tải lên Firebase.');
    includes(tracker, 'refreshProjectAcceptanceResults', 'Mở lại popup phải tải phiên bản kết quả trực tiếp mới nhất thay vì chỉ dùng cache đầu việc.');
    includes(tracker, "'api/failed-precondition'", 'Xung đột Revision phải được nhận diện để tải lại phiên bản mới nhất trước khi thử lại.');
    includes(tracker, 'acceptanceRequestToken', 'Các lần tải kết quả trực tiếp chồng nhau phải có token để phản hồi cũ không ghi đè Revision mới.');
    includes(tracker, 'entry?.isAcceptance', 'Dòng lịch sử chỉ có kết quả đầu việc phải ẩn thao tác cập nhật trực tiếp không còn được backend hỗ trợ.');
    includes(tracker, 'getProjectResultLogicalItemId(storedResult?.itemId)', 'Popup phải nhận diện cùng một lần thủ tục cho dữ liệu legacy original và initial.');
    includes(tracker, 'id="projectAcceptanceResultExistingFiles"', 'Popup phải có vùng quản lý các tệp kết quả đã lưu.');
    includes(tracker, 'removeProjectAcceptanceResultDraftFile(this)', 'Mỗi tệp đã lưu phải có thao tác xóa riêng trước khi lưu thay đổi.');
    assert.equal(tracker.includes('id="projectAcceptanceResultFiles" class="comment-modal-input" type="file"'), false, 'Popup không được để input file native lộ ra ngoài giao diện.');
    includes(trackerCss, '.project-acceptance-result-dialog', 'Popup Cập nhật kết quả phải có CSS giới hạn trong component sở hữu.');
    includes(tracker, 'comment-field-row--subject-number', 'Tên kết quả và Số hiệu phải nằm cùng hàng.');
    includes(trackerCss, '.comment-field-row--subject-number', 'Hàng Tên kết quả và Số hiệu phải có layout tỉ lệ ưu tiên không gian cho tên kết quả.');
    includes(tracker, 'project-acceptance-sharepoint-group', 'Popup phải có vùng quản lý danh sách liên kết SharePoint.');
    includes(tracker, 'addProjectAcceptanceResultSharePointLink', 'Popup phải có hàm thêm liên kết SharePoint.');
    includes(tracker, 'removeProjectAcceptanceResultSharePointLink', 'Popup phải có hàm xóa liên kết SharePoint.');
    const acceptanceDialogRule = getCssRuleBody(trackerCss, '.comment-modal-box.project-acceptance-result-dialog');
    assert.match(acceptanceDialogRule, /width:\s*min\(640px,\s*100%\)\s*;/, 'Popup Kết quả phải thắng rule modal chung để có chiều rộng form chuẩn.');
    const resultActionRule = getCssRuleBody(trackerCss, '.project-result-source-button');
    assert.match(resultActionRule, /width:\s*100%\s*;/, 'Nút Mở đầu việc và Cập nhật kết quả phải dùng cùng chiều rộng trong cột Thao tác.');
    assert.match(resultActionRule, /box-sizing:\s*border-box\s*;/, 'Chiều rộng nút Kết quả phải bao gồm padding để hai nút khớp chính xác.');
}

function testUpcomingDateAndIndustrialParkPresentationContract() {
    const tracker = readUtf8('assets/js/tracker.js');
    const upcomingStart = tracker.indexOf('function renderTrackerUpcomingList()');
    const upcomingEnd = tracker.indexOf('\nfunction ', upcomingStart + 1);
    assert.ok(upcomingStart >= 0 && upcomingEnd > upcomingStart, 'Phải tìm được renderer Lịch sắp tới để kiểm tra định dạng ngày.');
    const upcoming = tracker.slice(upcomingStart, upcomingEnd);
    includes(upcoming, 'const dateLabel = date ? `${date.getDate()}/${date.getMonth() + 1}` : \'--/--\';', 'Lịch sắp tới phải hiển thị ngày theo dạng ngày/tháng như 27/8.');
    includes(upcoming, '<strong>${dateLabel}</strong>', 'Ô ngày Lịch sắp tới phải dùng một nhãn ngày/tháng duy nhất.');
    assert.equal(upcoming.includes('formatProjectWorkflowMonthShort(date)'), false, 'Lịch sắp tới không được tách tháng thành dòng tiếng Việt riêng.');

    includes(tracker, "const industrialParkPlaceholder = escapeHtml(projectWorkflowStaticText('Chọn tên chuẩn hoặc nhập mới để gửi duyệt'));", 'Hướng dẫn KCN/CCN trong popup sửa dự án phải dùng catalog ngôn ngữ chung.');
    includes(tracker, 'placeholder="${industrialParkPlaceholder}"', 'Ô KCN/CCN trong popup sửa dự án phải chứa hướng dẫn ngay trong placeholder.');
    assert.equal(tracker.includes('class="industrial-zone-hint">Chọn tên chuẩn hoặc nhập mới để gửi duyệt.</small>'), false, 'Popup sửa dự án không được lặp hướng dẫn KCN/CCN bên dưới ô nhập.');
}

function testChartUpcomingDatePresentationContract() {
    const tracker = readUtf8('assets/js/tracker.js');
    const rendererStart = tracker.indexOf('const renderTimelineDate = value => {');
    const rendererEnd = tracker.indexOf('\n    const getStepTone =', rendererStart + 1);
    assert.ok(rendererStart >= 0 && rendererEnd > rendererStart, 'Phải tìm được renderer Lịch sắp tới trong tùy chọn biểu đồ.');
    const renderer = tracker.slice(rendererStart, rendererEnd);
    includes(renderer, 'const dateLabel = date ? `${date.getDate()}/${date.getMonth() + 1}` : \'--/--\';', 'Lịch sắp tới trong biểu đồ phải hiển thị ngày theo dạng ngày/tháng như 27/8.');
    includes(renderer, '<strong>${dateLabel}</strong>', 'Ô ngày trong biểu đồ phải dùng một nhãn ngày/tháng duy nhất.');
    assert.equal(renderer.includes('formatProjectWorkflowMonthShort(date)'), false, 'Lịch sắp tới trong biểu đồ không được tách tháng thành dòng tiếng Việt riêng.');
}

function testConfirmedPlanRegressionContracts() {
    const tracker = readUtf8('assets/js/tracker.js');
    const core = readUtf8('assets/js/core.js');
    const sync = readUtf8('assets/js/firebase-sync.js');
    const overviewTest = readUtf8('scripts/test-project-overview-workflow.js');
    const workflowCss = readUtf8('assets/css/90-project-workflow.css');
    const trackerCss = readUtf8('assets/css/10-tracker.css');
    const editStart = tracker.indexOf('async function saveProjectEditModal(projId)');
    const editEnd = tracker.indexOf('\nfunction getProjectWorkflowCurrentUserId', editStart);
    assert.ok(editStart >= 0 && editEnd > editStart, 'Phải tìm được luồng lưu popup sửa dự án');
    const editFlow = tracker.slice(editStart, editEnd);
    includes(editFlow, 'const syncOptions = getProjectSyncOptions(project);', 'Popup sửa dự án phải tạo syncOptions theo trạng thái lifecycle canonical.');
    assert.match(editFlow, /flushProjectChanges\(syncOptions\)/g, 'Popup sửa dự án phải truyền syncOptions cho mọi lần flush.');
    assert.equal(editFlow.includes('drawer.querySelectorAll'), false, 'Catch popup sửa dự án không được tham chiếu drawer không tồn tại.');
    includes(editFlow, 'Khôi phục dự án trước khi thay logo hoặc ảnh phối cảnh.', 'Dự án archived không được tải media mới khi chưa khôi phục.');
    includes(editFlow, 'rollbackProjectEditSnapshot(project, projectSnapshot, syncOptions, flushProjectChanges)', 'Lỗi media sau khi lưu metadata phải đồng bộ rollback cùng quyền archived.');
    includes(tracker, 'function rollbackProjectEditSnapshot(', 'Luồng sửa dự án phải có rollback đồng bộ để tránh lệch local/server.');
    includes(tracker, 'function hasUnsavedProjectWorkItemDeadlineDraft(', 'Chế độ sửa lịch phải có predicate dirty draft dùng chung.');
    includes(tracker, 'if (isProjectArchived(targetProject))', 'Dự án lưu trữ không được mở listener lịch/đầu việc yêu cầu active marker.');
    assert.match(tracker, /function exitProjectWorkItemDeadlineEditMode[\s\S]*?hasUnsavedProjectWorkItemDeadlineDraft[\s\S]*?window\.confirm/, 'Thoát sửa lịch phải hỏi xác nhận khi có draft thay đổi.');
    includes(tracker, 'class="pwi-mobile-work-cards"', 'Checklist phải có biến thể card dọc dành riêng cho mobile.');
    includes(tracker, 'toggleChecklistCommentDone', 'Card mobile phải giữ thao tác comment hiện có.');
    includes(tracker, 'deleteChecklistComment', 'Card mobile phải hiển thị thao tác xóa comment hiện có.');
    includes(workflowCss, '.pwi-mobile-work-cards', 'Checklist mobile phải có stylesheet thuộc component sở hữu.');
    includes(workflowCss, '.pwi-work-table-wrap .pwi-work-table { display: none;', 'Mobile phải ẩn bảng rộng và hiển thị card dọc.');
    includes(tracker, 'function resolveProjectMediaUrl(', 'Media phải dùng resolver thống nhất cho URL và storagePath.');
    includes(tracker, 'function hasProjectLogo(', 'Form phải nhận diện logo legacy chỉ có storagePath.');
    includes(tracker, 'async function exportProjectReport(', 'Báo cáo phải resolve logo storagePath qua SDK trước khi mở.');
    includes(tracker, 'acceptanceLoadPromise', 'Kết quả thủ tục phải dedupe request đang chạy.');
    includes(sync, 'classifyProjectMediaError', 'Storage URL phải phân loại lỗi để UI diễn giải đúng nguyên nhân.');
    includes(tracker, 'Không có quyền xem ảnh', 'Ảnh phối cảnh bị từ chối quyền phải có thông báo rõ ràng.');
    includes(tracker, 'Ảnh không còn tồn tại', 'Ảnh phối cảnh đã xóa phải có thông báo rõ ràng.');
    includes(tracker, 'Không tải được ảnh — thử lại', 'Lỗi mạng khi tải ảnh phải có hướng dẫn thử lại.');
    assert.match(
        core,
        /if \(!projects\.some\(project => project\.id === currentActiveProjectId\)\) \{\s*currentActiveProjectId = null;\s*\}/,
        'Project hiện tại không còn trong snapshot phải được đặt về null, không tự chọn dự án khác.'
    );
    includes(core, 'const projectListStructureChanged =', 'Snapshot chỉ thay đổi project khác không được buộc re-render chi tiết toàn bộ.');
    includes(core, 'const activeProjectChanged =', 'Snapshot của project đang mở phải được nhận diện riêng để re-render đúng lúc.');
    includes(core, 'Project bị bỏ qua do id không hợp lệ', 'Project có ID lỗi phải được ghi cảnh báo rõ ràng thay vì bị loại im lặng.');
    includes(tracker, 'ensureProjectDetailsHydrated', 'Schema v2 phải tải chi tiết theo project khi mở màn hình chi tiết.');
    includes(sync, 'result?.exists\n                    ? result.project', 'Dual-read schema v2 phải đọc project detail khi document đã được backfill.');
    includes(sync, 'fallbackProject ? cloneProjects([fallbackProject])[0] : null', 'Dual-read schema v2 phải fallback dữ liệu legacy khi detail chưa được backfill.');
    includes(sync, 'isProjectDataSplitEnabled,', 'Client phải công bố trạng thái feature flag schema v2 cho flow hydrate chi tiết.');
    includes(
        tracker,
        'window.dLegalCloudStore?.isProjectArchivedRecord?.(project)',
        'Tracker phải dùng predicate lifecycle canonical từ Cloud Store.'
    );
    assert.doesNotMatch(
        tracker,
        /function isProjectArchived\(project\) \{\s*const lifecycleStatus/,
        'Tracker không được giữ bản sao predicate lifecycle.'
    );
    includes(
        overviewTest,
        'DLEGAL_TEST_VERBOSE',
        'Log của kịch bản lỗi dự kiến phải được ẩn mặc định và chỉ bật khi cần chẩn đoán.'
    );
    includes(workflowCss, 'outline: 2px solid transparent;', 'Focus ring workflow phải dùng contract single sharp.');
    includes(trackerCss, 'outline: 2px solid transparent;', 'Focus ring dashboard phải dùng contract single sharp.');
}

function testAuditRemainingIssueContracts() {
    const tracker = readUtf8('assets/js/tracker.js');
    const sync = readUtf8('assets/js/firebase-sync.js');
    const storageClient = readUtf8('assets/js/storage-client.mjs');
    const workflowCss = readUtf8('assets/css/90-project-workflow.css');
    const workflowThemeCss = readUtf8('assets/css/50-workflow-theme.css');
    const trackerCss = readUtf8('assets/css/10-tracker.css');
    const core = readUtf8('assets/js/core.js');

    includes(tracker, 'function discardProjectWorkItemScheduleDraft(', 'Hủy lịch phải dùng helper xóa toàn bộ draft theo project và step.');
    assert.match(tracker, /function cancelStepScheduleAdjustment[\s\S]*window\.confirm/, 'Hủy chỉnh lịch trong drawer phải hỏi xác nhận khi draft dirty.');
    const myWorkOpenStart = tracker.indexOf('function openTrackerMyWorkItem(');
    const myWorkOpenEnd = tracker.indexOf('\nfunction getProjectWorkItemScopedKey', myWorkOpenStart);
    assert.ok(myWorkOpenStart >= 0 && myWorkOpenEnd > myWorkOpenStart, 'Phải tìm được flow mở đầu việc từ Công việc của tôi.');
    const myWorkOpenFlow = tracker.slice(myWorkOpenStart, myWorkOpenEnd);
    assert.match(myWorkOpenFlow, /selectProject\(project\.id, \{[\s\S]*stepId: Number\(stepId\)[\s\S]*preserveScope: true/, 'Mở đầu việc từ Công việc của tôi phải đi qua guard chọn project dùng chung.');
    assert.doesNotMatch(myWorkOpenFlow, /currentActiveProjectId\s*=/, 'Công việc của tôi không được ghi đè context trước khi guard chạy.');
    assert.match(tracker, /function showProjectDashboard\(options = \{\}\) \{[\s\S]*confirmProjectScheduleDraftNavigation\(\)/, 'Nút quay lại Dashboard phải dùng guard draft chung.');
    assert.match(tracker, /function confirmProjectScheduleDraftBeforeNavigation\(projectId, stepId\) \{[\s\S]*drawerState\.stepId/, 'Điều hướng phải nhận diện draft khi đang sửa deadline trong drawer.');
    assert.match(core, /currentTab === 'tracker'[\s\S]*confirmProjectScheduleDraftNavigation\(\)[\s\S]*history\.forward/, 'Back trình duyệt phải giữ nguyên màn hình khi người dùng hủy bỏ draft.');
    assert.match(tracker, /function stopProjectWorkItemScheduleSubscription[\s\S]*scheduleSubscriptionToken/, 'Listener lịch phải có token vòng đời để chặn callback cũ.');
    assert.match(tracker, /if \(isProjectArchived\(targetProject\)\)[\s\S]*stopProjectWorkItemScheduleSubscription\(\)/, 'Chuyển sang archived phải luôn dừng listener lịch hiện tại.');
    includes(tracker, 'replaceUiState', 'Deep link tới project không tồn tại phải dọn project/step/item khỏi URL.');
    assert.equal(sync.includes('const dataUrl = downloadUrl ? \'\' : uploadResult?.dataUrl || \'\';'), false, 'Upload ảnh không được dùng Base64 làm fallback khi thiếu download URL.');
    assert.equal(storageClient.includes('reader.readAsDataURL'), false, 'Storage client không được tạo Base64 để thay thế download URL.');
    assert.match(workflowCss, /\.pwi-checkin-sharepoint-row input:focus[\s\S]*outline:\s*2px solid transparent[\s\S]*box-shadow:\s*0 0 0 3px color-mix/, 'Focus ring SharePoint phải dùng single sharp contract.');
    includes(core, 'window.stopProjectWorkItemScheduleSubscription', 'Rời tab Tracker phải dừng cả listener lịch.');

    const subscriptionStart = tracker.indexOf('async function ensureProjectWorkItemsSubscription(');
    const subscriptionEnd = tracker.indexOf('\nfunction refreshProjectWorkflowView', subscriptionStart);
    assert.ok(subscriptionStart >= 0 && subscriptionEnd > subscriptionStart, 'Phải tìm được luồng đăng ký realtime đầu việc.');
    const subscriptionFlow = tracker.slice(subscriptionStart, subscriptionEnd);
    assert.match(subscriptionFlow, /async function ensureProjectWorkItemsSubscription\(projectId, \{[\s\S]*?scope = 'project',[\s\S]*?assigneeUid = '',[\s\S]*?projectIds = \[\][\s\S]*?\} = \{\}\)/, 'Theo dõi đầu việc phải nhận scope rõ ràng thay vì mặc định toàn portfolio.');
    assert.match(subscriptionFlow, /const usePortfolioSubscription = scope === 'portfolio' && typeof subscribeAll === 'function';/, 'Chỉ scope portfolio mới được dùng collectionGroup toàn bộ đầu việc.');
    assert.match(tracker, /ensureProjectWorkItemsSubscription\(proj\.id, \{ scope: 'project' \}\);/, 'Mở chi tiết dự án chỉ được theo dõi đầu việc của chính dự án đó.');
    assert.match(tracker, /dashboardScope: trackerDashboardScope[\s\S]*assigneeUid: !isDetailActive && trackerDashboardScope === 'mine'[\s\S]*dashboardHydration\.sync/, 'Dashboard phải truyền đúng scope và assigneeUid cho module đồng bộ đầu việc.');

    assert.match(tracker, /renderProjectDetailToolbar\(project\)[\s\S]*?canDeleteTrackedProject\(project\.id\)/, 'Nút xóa trong toolbar phải kiểm tra đúng projectId đích.');
    assert.match(tracker, /function openProjectActions\(projId\) \{\s*if \(!canDeleteTrackedProject\(projId\)\)/, 'Mở xác nhận xóa phải kiểm tra đúng projectId đích.');
    assert.match(tracker, /canDeleteTrackedProject\(project\.id\) \? `<button type="button" class="tracker-delete-btn"/, 'Nút xóa ở bảng dự án phải kiểm tra đúng projectId của hàng.');
    assert.match(tracker, /function renderProjectWorkItemScheduleSummary\(target, record\) \{[\s\S]*?canManageProjectSchedule\(target\.project\.id\)/, 'Nút sửa lịch đầu việc phải kiểm tra quyền theo projectId đích.');
    assert.match(tracker, /function toggleProjectWorkItemDeadlineEditMode\(projId, stepId\) \{\s*if \(!canManageProjectSchedule\(projId\)\)/, 'Bật sửa deadline phải truyền projectId đích.');
    assert.match(tracker, /canConfigureProjectWorkflow\(project\.id\)[\s\S]*?compliance-steps-config-button/, 'Nút tùy chỉnh thủ tục trong roadmap phải truyền projectId đích.');
    assert.match(tracker, /function openProjectWorkflowStepsModal\(projId\) \{\s*if \(!canConfigureProjectWorkflow\(projId\)\)/, 'Mở modal tùy chỉnh thủ tục phải truyền projectId đích.');
    assert.match(tracker, /function saveProjectWorkflowSteps\(\) \{[\s\S]*?canConfigureProjectWorkflow\(modal\.dataset\.projectId\)/, 'Lưu tùy chỉnh thủ tục phải truyền projectId đích.');
    assert.match(trackerCss, /\.project-edit-field input:focus,[\s\S]*?outline:\s*2px solid transparent;[\s\S]*?outline-offset:\s*0;[\s\S]*?border-color:\s*var\(--accent-blue\);[\s\S]*?box-shadow:\s*0 0 0 3px color-mix\(in srgb, var\(--accent-blue\) 15%, transparent\);/, 'Focus ring project edit field phải dùng single sharp contract.');
    assert.match(trackerCss, /\.project-delete-dialog input:focus,[\s\S]*?outline:\s*2px solid transparent;[\s\S]*?outline-offset:\s*0;[\s\S]*?border-color:\s*var\(--accent-blue\);[\s\S]*?box-shadow:\s*0 0 0 3px color-mix\(in srgb, var\(--accent-blue\) 15%, transparent\);/, 'Focus ring project delete dialog phải dùng single sharp contract.');

    const deepLinkStart = tracker.indexOf('function restoreTrackerStateFromUrl(');
    const deepLinkEnd = tracker.indexOf('\nwindow.restoreTrackerStateFromUrl', deepLinkStart);
    assert.ok(deepLinkStart >= 0 && deepLinkEnd > deepLinkStart, 'Phải tìm được flow khôi phục deep link dự án.');
    const deepLinkFlow = tracker.slice(deepLinkStart, deepLinkEnd);
    assert.match(deepLinkFlow, /getProjectWorkflowAccessState\(\)\.phase !== 'ready'/, 'Deep link chỉ được dọn sau khi quyền và danh sách dự án đã sẵn sàng.');
    assert.match(deepLinkFlow, /showProjectWorkflowToast\('Dự án trong liên kết không còn tồn tại\. Đã quay về Tổng quan dự án\.', 'warning'\)/, 'Deep link dự án không tồn tại phải báo toast rõ ràng trước khi quay về Dashboard.');

    assert.match(workflowThemeCss, /\[data-theme="light"\] \.form-input-custom:focus,[\s\S]*?outline:\s*2px solid transparent;[\s\S]*?outline-offset:\s*0;[\s\S]*?border-color:\s*var\(--accent-blue\);[\s\S]*?box-shadow:\s*0 0 0 3px color-mix\(in srgb, var\(--accent-blue\) 15%, transparent\);/, 'Focus ring light theme phải dùng single sharp contract, không tạo vòng viền thứ hai.');
}

async function testScopedWorkItemSubscriptionAndInvalidDeepLinkBehavior() {
    const { context, project } = createTrackerContext();
    const calls = { project: 0, portfolio: 0, lastOptions: null };
    context.window.setTimeout = setTimeout;
    context.window.clearTimeout = clearTimeout;
    context.window.dLegalCloudStore.subscribeProjectWorkItems = async (projectId, onItems) => {
        calls.project += 1;
        assert.equal(String(projectId), String(project.id), 'Chi tiết chỉ được subscribe đúng project đang mở.');
        onItems([]);
        return () => {};
    };
    context.window.dLegalCloudStore.subscribeAllProjectWorkItems = async (onItems, onError, options) => {
        calls.portfolio += 1;
        calls.lastOptions = options;
        onItems([]);
        return () => {};
    };

    await vm.runInContext(`ensureProjectWorkItemsSubscription(${JSON.stringify(String(project.id))}, { scope: 'project' })`, context);
    assert.deepEqual(calls.project, 1, 'Mở chi tiết dự án không được tạo listener toàn portfolio.');
    assert.deepEqual(calls.portfolio, 0);

    await vm.runInContext(`ensureProjectWorkItemsSubscription(${JSON.stringify(String(project.id))}, { scope: 'portfolio', assigneeUid: 'user_123' })`, context);
    assert.deepEqual(calls.portfolio, 1, 'Scope Công việc của tôi mới được dùng listener toàn portfolio.');
    assert.deepEqual(calls.lastOptions, {
        assigneeUid: 'user_123',
        projectIds: [String(project.id)]
    }, 'Phải truyền assigneeUid và projectIds vào subscribeAllProjectWorkItems.');

    let stoppedCalls = 0;
    context.stopProjectWorkItemsSubscription = () => { stoppedCalls += 1; };
    context.trackerDashboardScope = 'completed';
    context.isDetailActive = false;
    vm.runInContext(`(() => {
        if (!isDetailActive && (trackerDashboardScope === 'completed' || trackerDashboardScope === 'portfolio')) {
            stopProjectWorkItemsSubscription();
        }
    })()`, context);
    assert.equal(stoppedCalls, 1, 'Chuyển sang scope completed hoặc portfolio phải dừng subscription đầu việc.');

    const result = JSON.parse(vm.runInContext(`(() => {
        projects = [];
        projectAccessState.phase = 'ready';
        let replacedState = null;
        let toast = null;
        let dashboardShown = false;
        canAccessProjectWorkspace = () => true;
        window.DLegalUiState = { replaceUiState(state) { replacedState = state; } };
        closeProjectWorkItemDrawer = () => {};
        showProjectDashboard = () => { dashboardShown = true; };
        showProjectWorkflowToast = (message, type) => { toast = { message, type }; };
        const restored = restoreTrackerStateFromUrl({
            tab: 'tracker', scope: 'portfolio', project: 'missing-project', step: '2', item: '1', drawerTab: 'overview'
        });
        return JSON.stringify({ restored, replacedState, toast, dashboardShown });
    })()`, context));
    assert.equal(result.restored, false, 'Deep link dự án không tồn tại phải quay về Dashboard.');
    assert.equal(result.replacedState.project, '', 'Deep link sai phải loại project khỏi URL state.');
    assert.equal(result.replacedState.step, '', 'Deep link sai phải loại step khỏi URL state.');
    assert.deepEqual(result.toast, {
        message: 'Dự án trong liên kết không còn tồn tại. Đã quay về Tổng quan dự án.',
        type: 'warning'
    }, 'Deep link sai phải có toast giải thích cho người dùng.');
    assert.equal(result.dashboardShown, true, 'Deep link sai phải hiển thị Dashboard sau khi dọn URL.');

    const invalidTargetResult = JSON.parse(vm.runInContext(`(() => {
        projects = [${JSON.stringify(project)}];
        const project = projects[0];
        projectAccessState.phase = 'ready';
        let replacedStates = [];
        let drawerOpened = 0;
        let selected = null;
        window.DLegalUiState = { replaceUiState(state) { replacedStates.push(state); } };
        canAccessProjectWorkspace = () => true;
        selectProject = (projectId, options) => { selected = { projectId, options }; };
        openProjectWorkItemDrawer = () => { drawerOpened += 1; };
        closeProjectWorkItemDrawer = () => {};
        showProjectDashboard = () => {};
        showProjectWorkflowToast = () => {};
        const invalidStep = restoreTrackerStateFromUrl({
            tab: 'tracker', scope: 'portfolio', project: project.id, step: '999', item: '0', drawerTab: 'overview'
        });
        const invalidItem = restoreTrackerStateFromUrl({
            tab: 'tracker', scope: 'portfolio', project: project.id, step: '1', item: '999', drawerTab: 'overview'
        });
        return JSON.stringify({ invalidStep, invalidItem, replacedStates, drawerOpened, selected });
    })()`, context));
    assert.equal(invalidTargetResult.invalidStep, true, 'Project hợp lệ nhưng step sai vẫn phải khôi phục về detail an toàn.');
    assert.equal(invalidTargetResult.invalidItem, true, 'Project/step hợp lệ nhưng item sai vẫn phải khôi phục về detail an toàn.');
    assert.equal(invalidTargetResult.drawerOpened, 0, 'Deep link item sai không được mở drawer giả.');
    assert.equal(invalidTargetResult.replacedStates.length, 2, 'Mỗi deep link sai phải dọn URL đúng một lần.');
    assert.equal(invalidTargetResult.replacedStates[0].step, '1', 'Step sai phải được thay bằng step hợp lệ fallback.');
    assert.equal(invalidTargetResult.replacedStates[0].item, '', 'Step sai phải xóa luôn item phụ thuộc.');
    assert.equal(invalidTargetResult.replacedStates[1].step, '1', 'Item sai phải giữ step hợp lệ.');
    assert.equal(invalidTargetResult.replacedStates[1].item, '', 'Item sai phải được dọn khỏi URL.');
}

function testCustomScheduleSelectionBehavior() {
    const { context } = createTrackerContext();
    assert.equal(
        vm.runInContext('typeof resolveTemplateCascadeSelection', context),
        'function',
        'Popup chỉnh lịch phải chuẩn hóa lựa chọn Tiến độ tùy chỉnh trước khi tạo payload.'
    );
    const result = JSON.parse(vm.runInContext(`JSON.stringify({
        custom: resolveTemplateCascadeSelection('custom', true),
        template: resolveTemplateCascadeSelection('4', true),
        manual: resolveTemplateCascadeSelection('4', false)
    })`, context));
    assert.deepEqual(result.custom, {
        isCustomSchedule: true,
        applyTemplateCascade: false,
        templateRevision: null
    }, 'Tiến độ tùy chỉnh phải bỏ cascade mẫu và không gửi Revision số.');
    assert.deepEqual(result.template, {
        isCustomSchedule: false,
        applyTemplateCascade: true,
        templateRevision: 4
    }, 'Revision số phải tiếp tục áp dụng mẫu chuẩn như hiện tại.');
    assert.deepEqual(result.manual, {
        isCustomSchedule: false,
        applyTemplateCascade: false,
        templateRevision: null
    }, 'Nút Tự đặt lịch phải giữ nguyên luồng thủ công, không gửi Revision.');
}

function testCreateProjectButtonBusyState() {
    const { context } = createTrackerContext();
    const result = JSON.parse(vm.runInContext(`(() => {
        const button = {
            innerHTML: '<i class="fa-solid fa-plus"></i><span>Thêm dự án</span>',
            disabled: false,
            dataset: {},
            attributes: {},
            setAttribute(name, value) { this.attributes[name] = value; },
            removeAttribute(name) { delete this.attributes[name]; }
        };
        setCreateProjectButtonBusyState(button, true, false);
        const busy = {
            disabled: button.disabled,
            ariaBusy: button.attributes['aria-busy'],
            html: button.innerHTML
        };
        setCreateProjectButtonBusyState(button, false, false);
        return JSON.stringify({ busy, restored: { disabled: button.disabled, ariaBusy: button.attributes['aria-busy'] || '', html: button.innerHTML } });
    })()`, context));
    assert.equal(result.busy.disabled, true, 'Nút tạo phải bị khóa trong lúc chờ Firebase để tránh bấm lặp.');
    assert.equal(result.busy.ariaBusy, 'true', 'Nút tạo phải phát trạng thái đang xử lý cho trình hỗ trợ.');
    assert.match(result.busy.html, /Đang tạo dự án/u, 'Nút tạo phải phản hồi ngay bằng nhãn đang xử lý.');
    assert.equal(result.restored.disabled, false, 'Nút tạo phải mở lại sau khi luồng kết thúc.');
    assert.equal(result.restored.ariaBusy, '', 'Nút tạo phải xóa aria-busy sau khi luồng kết thúc.');
    assert.equal(result.restored.html, '<i class="fa-solid fa-plus"></i><span>Thêm dự án</span>', 'Nhãn gốc của nút phải được khôi phục sau khi luồng kết thúc.');
}

function testAudit20260903RegressionContracts() {
    const tracker = readUtf8('assets/js/tracker.js');
    const schedule = readUtf8('assets/js/schedule-manager.js');
    const projectFiles = readUtf8('functions/src/project-files.js');
    const authRpc = readUtf8('api/auth-rpc.js');
    const acceptance = readUtf8('functions/src/project-acceptance-results.js');

    assert.match(
        authRpc,
        /createWorkItemDownloadUrl\(\{[\s\S]*?actor,[\s\S]*?input: data/,
        'RPC tải tệp phải truyền actor vào lớp kiểm tra quyền.',
    );
    assert.match(
        projectFiles,
        /async function createWorkItemDownloadUrl\(\{ db, bucket, actor, input/,
        'Lớp ký URL tải tệp phải nhận actor tường minh.',
    );
    assert.match(
        projectFiles,
        /assertPermission\(actor, PERMISSIONS\.WORKSPACE_ACCESS/,
        'Lớp ký URL tải tệp phải kiểm tra quyền workspace trước khi đọc Storage.',
    );
    assert.match(
        tracker,
        /async function flushProjectWorkflowStepsChanges\([\s\S]*?await window\.flushDLegalProjectChanges\(\)/,
        'Lưu tùy chỉnh thủ tục phải flush đồng bộ trước khi đóng modal.',
    );
    assert.match(
        tracker,
        /async function saveProjectWorkflowSteps\(\)[\s\S]*?await flushProjectWorkflowStepsChanges\(/,
        'Lưu tùy chỉnh thủ tục phải chờ helper đồng bộ trước khi đóng modal.',
    );
    assert.match(
        schedule,
        /function canManageSchedule\(projectId = ''\)[\s\S]*?canManageProjectSchedule\?\.\(projectId\)/,
        'Kiểm tra quyền Gantt phải truyền projectId theo ngữ cảnh.',
    );
    assert.match(
        schedule,
        /(?:function ganttDatePercent\(|const ganttDatePercent\s*=)/,
        'Gantt phải có hàm tọa độ dùng chung để clip theo vùng hiển thị và scale.',
    );
    assert.match(
        schedule,
        /scale === 'month'[\s\S]*?ganttDatePercent\(/,
        'Scale tháng phải dùng tọa độ theo cột tháng thay vì phần trăm số ngày thuần túy.',
    );
    assert.match(
        schedule,
        /ganttPeriods\.findIndex\(period => date < addDays\(period\.end, 1\)\)/,
        'Đường đánh dấu hôm nay phải nằm đúng cột ngày hiện tại ở mọi thang đo.',
    );
    assert.match(
        tracker,
        /input type="file" name="logo"[\s\S]*?\$\{archivedMediaDisabled\}/,
        'Modal sửa dự án archived phải vô hiệu hóa input logo ngay khi render.',
    );
    assert.match(
        tracker,
        /input type="file" name="renderings"[\s\S]*?\$\{archivedMediaDisabled\}/,
        'Modal sửa dự án archived phải vô hiệu hóa input phối cảnh ngay khi render.',
    );
    assert.match(
        tracker,
        /while \(isProjectNonWorkingDay\(project, cursor, customHolidays\) && iterations < 3660\)/,
        'Client phải dùng cùng ngưỡng tìm ngày làm việc với backend.',
    );
    assert.match(
        acceptance,
        /removeProjectAcceptanceResultIteration\(\{ db, bucket, actor, input/,
        'Xóa đợt điều chỉnh phải nhận bucket để dọn tệp kết quả liên quan.',
    );
    assert.match(
        acceptance,
        /deleteAcceptanceResultFiles\(/,
        'Xóa đợt điều chỉnh phải dọn các tệp kết quả mồ côi.',
    );
    assert.match(
        acceptance,
        /STORAGE_CLEANUP_MAX_ATTEMPTS = 3/,
        'Dọn Storage phải có số lần thử lại hữu hạn để không âm thầm bỏ sót lỗi tạm thời.',
    );
    assert.match(
        tracker,
        /cleanupPendingCount[\s\S]*?chưa thể dọn khỏi Storage/,
        'UI phải cảnh báo khi document đã xóa nhưng tệp Storage còn chờ dọn.',
    );
}

function testDeadlineNavigationPreservesDraft() {
    const { context, project, elements } = createTrackerContext();
    elements.set('trackerProjectDetailView', {
        innerHTML: '',
        classList: { add() {}, remove() {}, contains() { return true; } },
        querySelector() { return null; }
    });
    const result = JSON.parse(vm.runInContext(`(() => {
        const project = projects[0];
        project.startDates = { 1: '2026-01-01' };
        project.schedule = { draft: {
            startDates: { 1: '2026-01-02' },
            deadlines: {},
            stepDurations: {},
            stepAssignees: {},
            workItemTargets: {},
            adjustingSteps: { 1: { isWorkItemBatchEdit: true } }
        } };
        projectWorkflowState.isDeadlineMode = true;
        projectWorkflowState.deadlineModeStepId = 1;
        currentActiveProjectId = project.id;
        currentActiveStepId = 1;
        canAccessProjectWorkspace = () => true;
        let confirmAnswer = false;
        let confirmCount = 0;
        window.confirm = () => { confirmCount += 1; return confirmAnswer; };
        const cancelled = selectComplianceStep(project.id, 2);
        const afterCancel = {
            result: cancelled,
            step: currentActiveStepId,
            mode: projectWorkflowState.isDeadlineMode,
            draft: project.schedule.draft.startDates[1]
        };
        confirmAnswer = true;
        const confirmed = selectComplianceStep(project.id, 2);
        return JSON.stringify({
            afterCancel,
            confirmed,
            stepAfterConfirm: currentActiveStepId,
            modeAfterConfirm: projectWorkflowState.isDeadlineMode,
            draftAfterConfirm: project.schedule.draft.startDates[1],
            confirmCount
        });
    })()`, context));
    assert.equal(result.afterCancel.result, false, 'Hủy xác nhận bỏ draft phải chặn chuyển thủ tục.');
    assert.equal(result.afterCancel.step, 1, 'Hủy phải giữ nguyên thủ tục đang sửa.');
    assert.equal(result.afterCancel.mode, true, 'Hủy phải giữ chế độ Sửa lịch.');
    assert.equal(result.afterCancel.draft, '2026-01-02', 'Hủy không được xóa dữ liệu người dùng đã nhập.');
    assert.equal(result.confirmed, true, 'Xác nhận bỏ draft phải cho phép chuyển thủ tục.');
    assert.equal(result.stepAfterConfirm, 2, 'Sau khi xác nhận phải chuyển sang thủ tục mới.');
    assert.equal(result.modeAfterConfirm, false, 'Sau khi bỏ draft phải tắt chế độ Sửa lịch cũ.');
    assert.equal(result.draftAfterConfirm, undefined, 'Xác nhận bỏ phải xóa đúng draft của thủ tục cũ.');
    assert.equal(result.confirmCount, 2, 'Mỗi lần điều hướng khi còn draft phải hỏi xác nhận.');

    const navigationGuards = JSON.parse(vm.runInContext(`(() => {
        let selected = null;
        let drawerOpened = 0;
        selectProject = (_projectId, options) => { selected = options; return false; };
        openProjectWorkItemDrawer = () => { drawerOpened += 1; };
        openTrackerMyWorkItem(projects[0].id, 2, 0);

        currentActiveProjectId = projects[0].id;
        currentActiveStepId = 2;
        confirmProjectScheduleDraftNavigation = () => false;
        const dashboardNavigation = showProjectDashboard();
        return JSON.stringify({ selected, drawerOpened, dashboardNavigation, activeProjectId: currentActiveProjectId });
    })()`, context));
    assert.deepEqual(navigationGuards.selected, { stepId: 2, preserveScope: true }, 'Công việc của tôi phải chuyển context qua selectProject để guard được áp dụng.');
    assert.equal(navigationGuards.drawerOpened, 0, 'Khi guard từ chối, Công việc của tôi không được mở drawer mới.');
    assert.equal(navigationGuards.dashboardNavigation, false, 'Nút quay lại Dashboard phải dừng khi người dùng giữ draft.');
    assert.equal(navigationGuards.activeProjectId, project.id, 'Hủy quay lại Dashboard phải giữ nguyên dự án đang mở.');

    const drawerDraftNavigation = JSON.parse(vm.runInContext(`(() => {
        const project = projects[0];
        project.startDates = { 1: '2026-01-01' };
        project.schedule = { draft: {
            startDates: { 1: '2026-01-03' },
            deadlines: {},
            stepDurations: {},
            stepAssignees: {},
            workItemTargets: {},
            adjustingSteps: { 1: { isDrawerEdit: true } }
        } };
        projectWorkflowState.isDeadlineMode = false;
        projectWorkflowState.deadlineModeStepId = null;
        projectWorkflowState.drawer = { open: true, projectId: project.id, stepId: 1, draftDirty: false };
        currentActiveProjectId = project.id;
        currentActiveStepId = 1;
        let confirmCount = 0;
        window.confirm = () => { confirmCount += 1; return false; };
        const cancelled = confirmProjectScheduleDraftBeforeNavigation(project.id, 2);
        const snapshot = { cancelled, confirmCount, draft: project.schedule.draft.startDates[1] };
        projectWorkflowState.drawer.open = false;
        return JSON.stringify(snapshot);
    })()`, context));
    assert.equal(drawerDraftNavigation.cancelled, false, 'Draft trong drawer phải được guard khi chuyển thủ tục.');
    assert.equal(drawerDraftNavigation.confirmCount, 1, 'Draft trong drawer phải hỏi xác nhận đúng một lần.');
    assert.equal(drawerDraftNavigation.draft, '2026-01-03', 'Hủy guard drawer không được xóa ngày đang nhập.');
}

function testProjectAcceptanceResultDraftFileRemoval() {
    const { context } = createTrackerContext();
    const result = JSON.parse(vm.runInContext(`(() => {
        const existingFiles = [
            { id: 'file-a', name: 'Ho so A.pdf' },
            { id: 'file-b', name: 'Ho so B.docx' },
            { id: 'file-c', name: 'Ho so C.xlsx' }
        ];
        return JSON.stringify({
            unchanged: getProjectAcceptanceResultDraftFiles(existingFiles, []),
            removed: getProjectAcceptanceResultDraftFiles(existingFiles, ['file-b']),
            ignoredUnknown: getProjectAcceptanceResultDraftFiles(existingFiles, ['file-x'])
        });
    })()`, context));

    assert.deepEqual(result.unchanged.map(file => file.id), ['file-a', 'file-b', 'file-c'], 'Không đánh dấu xóa thì phải giữ nguyên toàn bộ tệp hiện có.');
    assert.deepEqual(result.removed.map(file => file.id), ['file-a', 'file-c'], 'Chỉ tệp được đánh dấu mới bị loại khỏi dữ liệu gửi lưu.');
    assert.deepEqual(result.ignoredUnknown.map(file => file.id), ['file-a', 'file-b', 'file-c'], 'ID không tồn tại không được làm mất tệp khác.');
}

async function testProjectAcceptanceResultSaveRefreshesRevisionBeforeSubmit() {
    const { context, elements } = createTrackerContext();
    const projectId = 'Dự án KCN 1';
    const itemId = 'procedure-1-amendment_1';
    const controls = {
        '#projectAcceptanceResultProjectId': { value: projectId },
        '#projectAcceptanceResultItemId': { value: itemId },
        '#projectAcceptanceResultRevision': { value: '0' },
        '#projectAcceptanceResultSubject': { value: 'Kết quả tôi đang lưu' },
        '#projectAcceptanceResultNumber': { value: 'VB-01' },
        '#projectAcceptanceResultFiles': {
            files: [{ name: 'ket-qua-moi.pdf', type: 'application/pdf', size: 2048 }],
            value: '',
            focus() {}
        },
        '#projectAcceptanceResultSubmit': { disabled: false }
    };
    const modal = {
        dataset: { removedFileIds: '[]' },
        classList: {
            values: new Set(),
            add(name) { this.values.add(name); },
            contains(name) { return this.values.has(name); }
        },
        querySelector(selector) { return controls[selector] || null; },
        querySelectorAll(selector) {
            return selector === '[name="acceptanceSharePointUrls"]'
                ? [{ value: 'https://dacvn.sharepoint.com/sites/DLegal/ket-qua' }]
                : [];
        }
    };
    elements.set('projectAcceptanceResultModal', modal);
    const result = JSON.parse(await vm.runInContext(`(async () => {
        const projectId = String(projects[0].id);
        const itemId = 'procedure-1-amendment_1';
        const sent = [];
        const toasts = [];
        const pendingLoads = [];
        const latest = {
            projectId,
            itemId,
            stateRevision: 4,
            subject: 'Bản ghi mới nhất trên máy chủ',
            number: 'VB-CU',
            sharePointUrls: ['https://dacvn.sharepoint.com/sites/DLegal/cu'],
            files: []
        };
        window.dLegalCloudStore.loadProjectAcceptanceResults = () => new Promise(resolve => pendingLoads.push(resolve));
        window.dLegalCloudStore.uploadProjectAcceptanceResultFile = async file => ({ id: 'new-file', name: file.file.name });
        window.dLegalCloudStore.saveProjectAcceptanceResult = async input => {
            sent.push(input);
            return { result: { ...input, stateRevision: input.expectedStateRevision + 1 } };
        };
        showProjectWorkflowToast = (message, tone) => toasts.push({ message, tone });
        const saving = submitProjectAcceptanceResultForm();
        await Promise.resolve();
        const competingRefresh = refreshProjectAcceptanceResults(projectId);
        await Promise.resolve();
        pendingLoads[0]([latest]);
        await Promise.resolve();
        pendingLoads[1]([{ ...latest, stateRevision: 3, subject: 'Phản hồi nền cũ hơn' }]);
        const saved = await saving;
        await competingRefresh;
        return JSON.stringify({
            saved,
            expectedStateRevision: sent[0]?.expectedStateRevision,
            submittedSubject: sent[0]?.subject,
            submittedNumber: sent[0]?.number,
            submittedSharePointUrl: sent[0]?.sharePointUrls?.[0],
            submittedFileName: sent[0]?.files?.[0]?.name,
            hidden: document.getElementById('projectAcceptanceResultModal')?.classList.contains('hidden'),
            toasts
        });
    })()`, context));

    assert.equal(result.saved, true, 'Lưu kết quả phải thành công khi cache cũ hơn bản ghi máy chủ.');
    assert.equal(result.expectedStateRevision, 4, 'Lưu kết quả phải dùng Revision vừa tải từ máy chủ, không dùng Revision cache cũ.');
    assert.equal(result.submittedSubject, 'Kết quả tôi đang lưu', 'Đồng bộ Revision trước khi lưu không được làm mất nội dung người dùng vừa nhập.');
    assert.equal(result.submittedNumber, 'VB-01', 'Đồng bộ Revision trước khi lưu không được làm mất số hiệu đang nhập.');
    assert.equal(result.submittedSharePointUrl, 'https://dacvn.sharepoint.com/sites/DLegal/ket-qua', 'Đồng bộ Revision trước khi lưu không được làm mất Link SharePoint đang nhập.');
    assert.equal(result.submittedFileName, 'ket-qua-moi.pdf', 'Đồng bộ Revision trước khi lưu không được làm mất tệp người dùng đã chọn.');
    assert.equal(result.hidden, true, 'Modal phải đóng sau khi lưu thành công.');
    assert.equal(result.toasts.at(-1)?.tone, 'success', 'Luồng cache cũ phải báo lưu thành công thay vì lỗi xung đột.');
}

async function testCompletedProjectAdjustmentPersistsBeforeResultEntry() {
    const { context, elements } = createTrackerContext();
    const projectId = 'Dự án KCN 1';
    const itemId = 'procedure-1-initial';
    const addButton = { disabled: false };
    const controls = {
        '#projectAcceptanceResultProjectId': { value: projectId },
        '#projectAcceptanceResultItemId': { value: itemId },
        '#projectAcceptanceResultAddIterationBtn': addButton
    };
    elements.set('projectAcceptanceResultModal', {
        querySelector(selector) { return controls[selector] || null; }
    });

    const result = JSON.parse(await vm.runInContext(`(async () => {
        const toasts = [];
        const opened = [];
        const operationOrder = [];
        let aggregateSaveCalls = 0;
        projectAccessState.role = 'owner';
        saveProjectsState = () => { aggregateSaveCalls += 1; };
        window.flushDLegalProjectChanges = async () => {
            operationOrder.push('flush');
            return { ok: true, revision: 17 };
        };
        openProjectAcceptanceResultDialog = (projectId, itemId) => {
            opened.push({ projectId, itemId });
            return true;
        };
        showProjectWorkflowToast = (message, tone) => toasts.push({ message, tone });
        window.dLegalCloudStore.addProjectAcceptanceResultIteration = async input => {
            operationOrder.push('add');
            return {
                ok: true,
                project: {
                    ...projects[0],
                    step_1_iterations: ['initial', 'amendment_1'],
                    step_1_iteration_sequence: 1,
                    step_1_active_iteration: 'amendment_1'
                },
                iterationId: 'amendment_1',
                revision: 18
            };
        };
        window.applyDLegalProjectAggregateMutation = mutation => {
            projects[0] = mutation.project;
            return true;
        };
        await handleAddProjectAcceptanceResultAmendment();
        return JSON.stringify({
            aggregateSaveCalls,
            iterations: projects[0].step_1_iterations,
            activeIteration: projects[0].step_1_active_iteration,
            opened,
            operationOrder,
            toasts,
            addButtonDisabled: document.getElementById('projectAcceptanceResultModal')
                .querySelector('#projectAcceptanceResultAddIterationBtn').disabled
        });
    })()`, context));

    assert.equal(result.aggregateSaveCalls, 0, 'Thêm đợt trong Dự án đã thực hiện không được ghi aggregate cũ bất đồng bộ.');
    assert.deepEqual(result.iterations, ['initial', 'amendment_1'], 'Lần điều chỉnh phải chỉ xuất hiện sau khi server trả dữ liệu dự án đã lưu.');
    assert.equal(result.activeIteration, 'amendment_1');
    assert.deepEqual(result.operationOrder, ['flush', 'add'], 'Phải đồng bộ mọi thay đổi dự án đang chờ trước khi ghi đợt điều chỉnh nguyên tử.');
    assert.deepEqual(result.opened, [{ projectId, itemId: 'procedure-1-amendment_1' }], 'Form kết quả phải mở đúng đợt đã được server xác nhận.');
    assert.equal(result.toasts.at(-1)?.tone, 'success', 'Chỉ báo thành công sau khi nhận mutation đã lưu.');
    assert.equal(result.addButtonDisabled, false, 'Nút thêm phải được bật lại sau khi hoàn tất.');
}

async function testArchivedProjectAdjustmentSkipsBlockedAggregateSync() {
    const { context, elements } = createTrackerContext();
    const projectId = 'Dự án KCN 1';
    const addButton = { disabled: false };
    const controls = {
        '#projectAcceptanceResultProjectId': { value: projectId },
        '#projectAcceptanceResultItemId': { value: 'procedure-1-initial' },
        '#projectAcceptanceResultAddIterationBtn': addButton
    };
    elements.set('projectAcceptanceResultModal', {
        querySelector(selector) { return controls[selector] || null; }
    });

    const result = JSON.parse(await vm.runInContext(`(async () => {
        const toasts = [];
        const opened = [];
        const operationOrder = [];
        projectAccessState.role = 'owner';
        projects[0].lifecycleStatus = 'archived';
        window.flushDLegalProjectChanges = async () => {
            operationOrder.push('flush');
            return {
                ok: false,
                error: new Error('Dự án đã lưu trữ chỉ được khôi phục trước khi chỉnh sửa.')
            };
        };
        openProjectAcceptanceResultDialog = (projectId, itemId) => {
            opened.push({ projectId, itemId });
            return true;
        };
        showProjectWorkflowToast = (message, tone) => toasts.push({ message, tone });
        window.dLegalCloudStore.addProjectAcceptanceResultIteration = async input => {
            operationOrder.push('add');
            return {
                ok: true,
                project: {
                    ...projects[0],
                    step_1_iterations: ['initial', 'amendment_1'],
                    step_1_iteration_sequence: 1,
                    step_1_active_iteration: 'amendment_1'
                },
                iterationId: 'amendment_1',
                revision: 18
            };
        };
        window.applyDLegalProjectAggregateMutation = mutation => {
            projects[0] = mutation.project;
            return true;
        };
        await handleAddProjectAcceptanceResultAmendment();
        return JSON.stringify({
            iterations: projects[0].step_1_iterations,
            operationOrder,
            opened,
            toasts,
            addButtonDisabled: document.getElementById('projectAcceptanceResultModal')
                .querySelector('#projectAcceptanceResultAddIterationBtn').disabled
        });
    })()`, context));

    assert.deepEqual(result.operationOrder, ['add'], 'Dự án lưu trữ phải đi thẳng qua giao dịch đợt điều chỉnh chuyên biệt, không gọi đồng bộ aggregate bị cấm.');
    assert.deepEqual(result.iterations, ['initial', 'amendment_1'], 'Đợt điều chỉnh phải lấy từ mutation đã được server xác nhận.');
    assert.deepEqual(result.opened, [{ projectId, itemId: 'procedure-1-amendment_1' }], 'Sau khi thêm phải mở đúng đợt đã lưu.');
    assert.equal(result.toasts.at(-1)?.tone, 'success', 'Chỉ báo thành công sau khi server lưu đợt điều chỉnh.');
    assert.equal(result.addButtonDisabled, false, 'Nút thêm phải được bật lại sau giao dịch.');
}

async function testCompletedProjectAdjustmentWaitsForSuccessfulAggregateSync() {
    const { context, elements } = createTrackerContext();
    const projectId = 'Dự án KCN 1';
    const addButton = { disabled: false };
    const controls = {
        '#projectAcceptanceResultProjectId': { value: projectId },
        '#projectAcceptanceResultItemId': { value: 'procedure-1-initial' },
        '#projectAcceptanceResultAddIterationBtn': addButton
    };
    elements.set('projectAcceptanceResultModal', {
        querySelector(selector) { return controls[selector] || null; }
    });

    const result = JSON.parse(await vm.runInContext(`(async () => {
        const toasts = [];
        let addCalls = 0;
        projectAccessState.role = 'owner';
        showProjectWorkflowToast = (message, tone) => toasts.push({ message, tone });
        window.flushDLegalProjectChanges = async () => ({
            ok: false,
            error: new Error('Dữ liệu dự án đang chờ đồng bộ.')
        });
        window.dLegalCloudStore.addProjectAcceptanceResultIteration = async () => {
            addCalls += 1;
            return { ok: true };
        };
        await handleAddProjectAcceptanceResultAmendment();
        return JSON.stringify({
            addCalls,
            toasts,
            addButtonDisabled: document.getElementById('projectAcceptanceResultModal')
                .querySelector('#projectAcceptanceResultAddIterationBtn').disabled
        });
    })()`, context));

    assert.equal(result.addCalls, 0, 'Không được tạo đợt điều chỉnh khi dữ liệu dự án đang chờ chưa đồng bộ thành công.');
    assert.equal(result.toasts.at(-1)?.tone, 'error', 'Phải báo lỗi đồng bộ thay vì báo thêm đợt thành công.');
    assert.equal(result.addButtonDisabled, false, 'Nút thêm phải được bật lại khi dừng vì đồng bộ thất bại.');
}

async function testActiveProjectAdjustmentRemovalWaitsForSuccessfulAggregateSync() {
    const { context } = createTrackerContext();

    const result = JSON.parse(await vm.runInContext(`(async () => {
        const toasts = [];
        let removeCalls = 0;
        projectAccessState.role = 'owner';
        projects[0].lifecycleStatus = 'active';
        projects[0].step_1_iterations = ['initial', 'amendment_1'];
        projects[0].step_1_active_iteration = 'amendment_1';
        window.confirm = () => true;
        window.flushDLegalProjectChanges = async () => ({
            ok: false,
            error: new Error('Dữ liệu dự án đang chờ đồng bộ.')
        });
        showProjectWorkflowToast = (message, tone) => toasts.push({ message, tone });
        window.dLegalCloudStore.removeProjectAcceptanceResultIteration = async () => {
            removeCalls += 1;
            return { ok: true };
        };
        await handleDeleteProjectAcceptanceResultAmendment('Dự án KCN 1', 1, 'amendment_1');
        return JSON.stringify({ removeCalls, toasts });
    })()`, context));

    assert.equal(result.removeCalls, 0, 'Dự án đang hoạt động không được xóa đợt trước khi đồng bộ aggregate thành công.');
    assert.equal(result.toasts.at(-1)?.tone, 'error', 'Phải báo lỗi đồng bộ và giữ nguyên đợt điều chỉnh.');
}

async function testAdjustmentMutationRequiresExplicitServerSuccess() {
    const { context, elements } = createTrackerContext();
    const addButton = { disabled: false };
    const controls = {
        '#projectAcceptanceResultProjectId': { value: 'Dự án KCN 1' },
        '#projectAcceptanceResultItemId': { value: 'procedure-1-initial' },
        '#projectAcceptanceResultAddIterationBtn': addButton
    };
    elements.set('projectAcceptanceResultModal', {
        querySelector(selector) { return controls[selector] || null; }
    });

    const result = JSON.parse(await vm.runInContext(`(async () => {
        const toasts = [];
        const opened = [];
        projectAccessState.role = 'owner';
        projects[0].lifecycleStatus = 'archived';
        showProjectWorkflowToast = (message, tone) => toasts.push({ message, tone });
        openProjectAcceptanceResultDialog = (projectId, itemId) => opened.push({ projectId, itemId });
        window.applyDLegalProjectAggregateMutation = () => false;
        window.dLegalCloudStore.addProjectAcceptanceResultIteration = async () => ({
            ok: false,
            project: {
                ...projects[0],
                step_1_iterations: ['initial', 'amendment_1'],
                step_1_active_iteration: 'amendment_1'
            },
            iterationId: 'amendment_1',
            revision: 18
        });
        await handleAddProjectAcceptanceResultAmendment();
        return JSON.stringify({ toasts, opened, iterations: projects[0].step_1_iterations });
    })()`, context));

    assert.equal(result.toasts.at(-1)?.tone, 'error', 'Phản hồi không có ok=true phải bị từ chối.');
    assert.deepEqual(result.opened, [], 'Không được mở đợt mới khi server chưa xác nhận thành công.');
    assert.deepEqual(result.iterations || ['initial'], ['initial'], 'Không được áp dụng snapshot từ phản hồi thất bại.');
}

async function testCompletedProjectAdjustmentRequiresAggregateSyncService() {
    const { context, elements } = createTrackerContext();
    const projectId = 'Dự án KCN 1';
    const addButton = { disabled: false };
    const controls = {
        '#projectAcceptanceResultProjectId': { value: projectId },
        '#projectAcceptanceResultItemId': { value: 'procedure-1-initial' },
        '#projectAcceptanceResultAddIterationBtn': addButton
    };
    elements.set('projectAcceptanceResultModal', {
        querySelector(selector) { return controls[selector] || null; }
    });

    const result = JSON.parse(await vm.runInContext(`(async () => {
        const toasts = [];
        let addCalls = 0;
        projectAccessState.role = 'owner';
        delete window.flushDLegalProjectChanges;
        showProjectWorkflowToast = (message, tone) => toasts.push({ message, tone });
        window.dLegalCloudStore.addProjectAcceptanceResultIteration = async () => {
            addCalls += 1;
            return { ok: true };
        };
        await handleAddProjectAcceptanceResultAmendment();
        return JSON.stringify({ addCalls, toasts });
    })()`, context));

    assert.equal(result.addCalls, 0, 'Không được tạo đợt điều chỉnh khi dịch vụ đồng bộ aggregate chưa sẵn sàng.');
    assert.equal(result.toasts.at(-1)?.tone, 'error', 'Phải yêu cầu thử lại thay vì đi tiếp với dữ liệu dự án chưa xác thực.');
}

async function testCompletedProjectAdjustmentRemovalUsesDedicatedMutation() {
    const { context, elements } = createTrackerContext();
    const projectId = 'Dự án KCN 1';
    const addButton = { disabled: false };
    const controls = {
        '#projectAcceptanceResultProjectId': { value: projectId },
        '#projectAcceptanceResultItemId': { value: 'procedure-1-amendment_1' },
        '#projectAcceptanceResultAddIterationBtn': addButton
    };
    elements.set('projectAcceptanceResultModal', {
        querySelector(selector) { return controls[selector] || null; }
    });

    const result = JSON.parse(await vm.runInContext(`(async () => {
        const toasts = [];
        const opened = [];
        const operationOrder = [];
        let aggregateSaveCalls = 0;
        projectAccessState.role = 'owner';
        projects[0].lifecycleStatus = 'archived';
        projects[0].step_1_iterations = ['initial', 'amendment_1'];
        projects[0].step_1_iteration_sequence = 1;
        projects[0].step_1_active_iteration = 'amendment_1';
        saveProjectsState = () => { aggregateSaveCalls += 1; };
        window.confirm = () => true;
        window.flushDLegalProjectChanges = async () => {
            operationOrder.push('flush');
            return { ok: false, error: new Error('Dự án đã lưu trữ chỉ được khôi phục trước khi chỉnh sửa.') };
        };
        openProjectAcceptanceResultDialog = (projectId, itemId) => {
            opened.push({ projectId, itemId });
            return true;
        };
        showProjectWorkflowToast = (message, tone) => toasts.push({ message, tone });
        window.dLegalCloudStore.removeProjectAcceptanceResultIteration = async input => {
            operationOrder.push('remove');
            return {
                ok: true,
                project: {
                    ...projects[0],
                    step_1_iterations: ['initial'],
                    step_1_iteration_sequence: 1,
                    step_1_active_iteration: 'initial'
                },
                iterationId: input.iterationId,
                revision: 18
            };
        };
        window.applyDLegalProjectAggregateMutation = mutation => {
            projects[0] = mutation.project;
            return true;
        };
        await handleDeleteProjectAcceptanceResultAmendment('Dự án KCN 1', 1, 'amendment_1');
        return JSON.stringify({
            aggregateSaveCalls,
            iterations: projects[0].step_1_iterations,
            operationOrder,
            opened,
            toasts
        });
    })()`, context));

    assert.equal(result.aggregateSaveCalls, 0, 'Xóa đợt của dự án đã lưu trữ không được gọi lưu aggregate chung.');
    assert.deepEqual(result.operationOrder, ['remove'], 'Xóa đợt phải dùng giao dịch kết quả chuyên biệt, không gọi đồng bộ aggregate bị cấm.');
    assert.deepEqual(result.iterations, ['initial'], 'Chỉ cập nhật giao diện sau khi server trả dự án đã lưu.');
    assert.deepEqual(result.opened, [{ projectId, itemId: 'procedure-1-initial' }], 'Sau khi xóa phải mở đợt còn lại từ mutation đã lưu.');
    assert.equal(result.toasts.at(-1)?.tone, 'info', 'Chỉ thông báo xóa sau khi giao dịch thành công.');
}

function testCompletedDashboardChartLifecycleIsolation() {
    const { context, project, elements } = createTrackerContext();
    context.VIETNAM_PROVINCES = [];
    project.name = 'Dự án đang thực hiện không được xuất hiện';
    project.deadlines = { 1: '2099-12-31' };
    const chartHost = { innerHTML: '', classList: { toggle() {} } };
    elements.set('trackerChartView', chartHost);

    const result = JSON.parse(vm.runInContext(`(() => {
        trackerDashboardScope = 'completed';
        renderTrackerChartView();
        return JSON.stringify({
            html: document.getElementById('trackerChartView').innerHTML
        });
    })()`, context));

    assert.equal(
        result.html.includes('Dự án đang thực hiện không được xuất hiện'),
        false,
        'Biểu đồ tab Dự án đã thực hiện trống không được hiển thị lịch của dự án đang thực hiện.'
    );
    includes(result.html, 'Lịch sắp tới <small>(0 mục)</small>', 'Lịch sắp tới phải báo 0 mục khi tab đã thực hiện không có dự án lưu trữ.');
    includes(result.html, 'Chưa có dự án nào trong kho lưu trữ.', 'Biểu đồ trống phải giải thích đúng phạm vi Dự án đã thực hiện.');
}

function testCompletedDashboardShowsOnlyProjectInformationAndResults() {
    const { context, elements } = createTrackerContext();
    context.currentTab = 'tracker';
    context.trackerOverviewMode = 'detail';
    const portfolioSectionIds = [
        'trackerPortfolioKpiSection',
        'trackerChartView',
        'trackerPortfolioAnalyticsSection',
        'trackerPortfolioProjectSection',
        'trackerPortfolioPrioritySection'
    ];
    portfolioSectionIds.forEach(id => elements.set(id, { hidden: false }));
    elements.get('trackerChartView').classList = { toggle() {} };
    elements.set('trackerCompletedWorkspace', { hidden: true });
    elements.set('tabTracker', {
        classList: {
            values: new Set(),
            toggle(name, enabled) { if (enabled) this.values.add(name); else this.values.delete(name); },
            contains(name) { return this.values.has(name); }
        }
    });
    elements.set('trackerOverviewModeBtn', {
        hidden: false,
        classList: { toggle() {} },
        setAttribute() {}
    });
    elements.set('trackerOverviewModeIcon', { className: '' });

    const visibility = JSON.parse(vm.runInContext(`(() => {
        trackerDashboardScope = 'completed';
        updateTrackerDashboardScopeUI();
        updateTrackerOverviewModeUI();
        const completedState = {
            portfolioHidden: ${JSON.stringify(portfolioSectionIds)}.map(id => document.getElementById(id).hidden),
            completedHidden: document.getElementById('trackerCompletedWorkspace').hidden,
            overviewToggleHidden: document.getElementById('trackerOverviewModeBtn').hidden,
            sidebarCollapsed: document.getElementById('tabTracker').classList.contains('tracker-sidebar-collapsed')
        };
        trackerDashboardScope = 'mine';
        updateTrackerDashboardScopeUI();
        completedState.myWorkSidebarCollapsed = document.getElementById('tabTracker').classList.contains('tracker-sidebar-collapsed');
        trackerDashboardScope = 'portfolio';
        updateTrackerDashboardScopeUI();
        completedState.sidebarRestored = !document.getElementById('tabTracker').classList.contains('tracker-sidebar-collapsed');
        return JSON.stringify(completedState);
    })()`, context));

    assert.deepEqual(
        visibility.portfolioHidden,
        [true, true, true, true, true],
        'Tab Dự án đã thực hiện phải loại toàn bộ KPI, biểu đồ, lịch, điểm nghẽn, bảng tiến độ và trung tâm ưu tiên.'
    );
    assert.equal(visibility.completedHidden, false, 'Tab Dự án đã thực hiện chỉ được mở workspace Thông tin dự án và Kết quả thủ tục.');
    assert.equal(visibility.overviewToggleHidden, true, 'Tab Dự án đã thực hiện không được hiển thị nút chuyển sang biểu đồ/KPI phụ.');
    assert.equal(visibility.sidebarCollapsed, true, 'Vào Dự án đã thực hiện phải tự thu gọn Left Side Menu.');
    assert.equal(visibility.myWorkSidebarCollapsed, true, 'Vào Công việc của tôi phải tự thu gọn Left Side Menu như Dự án đã thực hiện.');
    assert.equal(visibility.sidebarRestored, true, 'Rời hai tab cần không gian rộng phải trả Left Side Menu về trạng thái thông thường.');
}

function testCompletedWorkspaceRendersElevenProcedureResultColumns() {
    const app = readUtf8('app.html');
    const tracker = readUtf8('assets/js/tracker.js');
    const trackerCss = readUtf8('assets/css/10-tracker.css');
    const mobileCss = readUtf8('assets/css/60-mobile.css');
    const { context, project, elements } = createTrackerContext();
    const archivedProject = {
        ...project,
        id: 'archived-project-1',
        code: 'DA-ARCHIVED',
        name: 'Nhà máy đã thực hiện',
        investor: 'Chủ đầu tư kiểm thử',
        scaleDescription: '120.000 m²',
        province: 'Tỉnh Quảng Ngãi',
        industrialPark: 'KCN VSIP Quảng Ngãi',
        lifecycleStatus: 'archived'
    };
    context.projects.push(archivedProject);
    elements.set('trackerCompletedProjectMatrix', { innerHTML: '' });

    const rendered = JSON.parse(vm.runInContext(`(() => {
        if (typeof renderTrackerCompletedWorkspace !== 'function') {
            return JSON.stringify({ available: false });
        }
        trackerDashboardScope = 'completed';
        const archived = projects.find(item => item.id === 'archived-project-1');
        currentActiveProjectId = archived.id;
        projectWorkflowState.projectStatus.set(String(archived.id), { status: 'ready' });
        const resultState = getProjectResultPortfolioState(archived.id);
        resultState.status = 'ready';
        resultState.sourceSignature = getProjectResultPortfolioSourceSignature(archived);
        renderTrackerCompletedWorkspace([archived]);
        return JSON.stringify({
            available: true,
            matrix: document.getElementById('trackerCompletedProjectMatrix').innerHTML
        });
    })()`, context));

    assert.equal(rendered.available, true, 'Tab Dự án đã thực hiện phải có renderer ma trận chuyên biệt.');
    includes(app, 'id="trackerCompletedProjectFilter"', 'Tab Dự án đã thực hiện phải có ô lọc dự án riêng.');
    assert.match(
        app,
        /class="tracker-completed-head-actions"[\s\S]*?id="trackerCompletedProjectFilter"[\s\S]*?id="trackerCompletedAddProjectButton"/,
        'Bộ lọc phải nằm cùng nhóm thao tác và đứng trước nút Thêm dự án.'
    );
    includes(tracker, 'function handleTrackerCompletedProjectFilter(', 'Bộ lọc phải cập nhật trực tiếp ma trận đã thực hiện.');
    includes(tracker, 'trackerCompletedProjectFilter', 'Renderer phải giữ trạng thái lọc riêng cho dự án đã thực hiện.');
    includes(rendered.matrix, 'tracker-completed-result-matrix', 'Tab đã thực hiện phải dùng bảng ma trận hàng/cột gọn trong màn hình.');
    includes(rendered.matrix, 'tracker-completed-column-layout', 'Ma trận phải có colgroup để phân bổ cố định Mã dự án, Dự án và 11 thủ tục.');
    assert.ok(rendered.matrix.indexOf('Mã<br>dự án') < rendered.matrix.indexOf('>Dự án<'), 'Cột Mã dự án phải nằm ngay trước cột Dự án.');
    includes(rendered.matrix, 'tracker-completed-code-cell', 'Mỗi hàng phải có ô Mã dự án cố định riêng.');
    includes(rendered.matrix, 'Nhà máy đã thực hiện', 'Mỗi dự án đã thực hiện phải là một hàng của ma trận.');
    includes(rendered.matrix, 'Chủ đầu tư kiểm thử', 'Cột dự án phải hiển thị thông tin Chủ đầu tư.');
    includes(rendered.matrix, 'openCompletedProjectDetailDrawer', 'Cột dự án phải có nút bấm mở drawer chi tiết dự án.');
    assert.equal(rendered.matrix.includes('tracker-completed-row-actions'), false, 'Cột dự án trên ma trận không được còn chứa thanh icon thao tác.');
    const detailDrawerHtml = vm.runInContext(`(() => {
        const archived = projects.find(item => item.id === 'archived-project-1');
        return renderCompletedProjectDetailContent(archived);
    })()`, context);
    includes(detailDrawerHtml, 'data-completed-project-edit-form', 'Drawer phải chứa biểu mẫu chỉnh sửa thông tin dự án trực tiếp.');
    includes(detailDrawerHtml, '120.000 m²', 'Drawer chỉnh sửa dự án phải pre-fill thông tin Quy mô.');
    includes(detailDrawerHtml, 'Chủ đầu tư kiểm thử', 'Drawer chỉnh sửa dự án phải pre-fill thông tin Chủ đầu tư.');
    includes(detailDrawerHtml, 'Khôi phục dự án', 'Drawer chỉnh sửa dự án phải có nút Khôi phục dự án.');
    includes(detailDrawerHtml, 'Xóa dự án', 'Drawer chỉnh sửa dự án phải có nút Xóa dự án.');
    includes(detailDrawerHtml, 'Lưu thay đổi', 'Drawer chỉnh sửa dự án phải có nút Lưu thay đổi.');
    for (const title of [
        'Giấy tờ pháp lý của Chủ đầu tư',
        'Quy hoạch dự án 1/500',
        'Đấu nối hạ tầng kỹ thuật',
        'Môi trường',
        'Thẩm định BCNCKT và phê duyệt dự án',
        'Thẩm định thiết kế sau phê duyệt dự án',
        'Thẩm định thiết kế hệ thống PCCC',
        'Giấy phép xây dựng / Thông báo khởi công',
        'Nghiệm thu hoàn thành công trình đưa vào sử dụng',
        'Nghiệm thu PCCC',
        'Chạy thử môi trường'
    ]) {
        includes(rendered.matrix, title, `Ma trận phải có cột ${title}.`);
    }
    assert.equal((rendered.matrix.match(/<th scope="col"/g) || []).length, 13, 'Ma trận phải có đúng cột Mã dự án, cột Dự án và 11 cột thủ tục.');
    assert.equal(/<th scope="col"[^>]*><span>\d+<\/span>/.test(rendered.matrix), false, 'Tiêu đề thủ tục không được hiển thị STT riêng.');
    includes(rendered.matrix, 'title="Giấy tờ pháp lý của Chủ đầu tư"', 'Tên thủ tục rút gọn tối đa hai hàng phải có tooltip đầy đủ.');
    includes(rendered.matrix, 'data-label="Giấy tờ pháp lý của Chủ đầu tư"', 'Ô kết quả phải giữ tên thủ tục để xếp dọc trên mobile.');
    includes(rendered.matrix, 'openProjectAcceptanceResultDialog', 'Mỗi ô thủ tục phải mở lại hộp Cập nhật kết quả hiện có.');
    assert.equal(rendered.matrix.includes('Xuất báo cáo'), false, 'Ma trận đã thực hiện không được có nút Xuất báo cáo.');
    assert.equal(rendered.matrix.includes('Tiến độ chung'), false, 'Ma trận đã thực hiện không được có cột Tiến độ chung.');
    assert.equal(rendered.matrix.includes('Vấn đề'), false, 'Ma trận đã thực hiện không được có cột Vấn đề.');
    assert.equal(rendered.matrix.includes('Lịch sắp tới'), false, 'Ma trận đã thực hiện không được có Lịch sắp tới.');
    assert.equal(rendered.matrix.includes('Điểm nghẽn'), false, 'Ma trận đã thực hiện không được có Điểm nghẽn.');
    const filtered = JSON.parse(vm.runInContext(`(() => {
        handleTrackerCompletedProjectFilter('chủ đầu tư kiểm thử');
        const matched = document.getElementById('trackerCompletedProjectMatrix').innerHTML;
        handleTrackerCompletedProjectFilter('không tồn tại 999');
        const empty = document.getElementById('trackerCompletedProjectMatrix').innerHTML;
        handleTrackerCompletedProjectFilter('');
        return JSON.stringify({ matched, empty });
    })()`, context));
    includes(filtered.matched, 'Nhà máy đã thực hiện', 'Bộ lọc phải tìm được dự án theo Chủ đầu tư, không chỉ theo tên dự án.');
    assert.equal(filtered.empty.includes('Nhà máy đã thực hiện'), false, 'Từ khóa không khớp phải loại hàng dự án khỏi ma trận.');
    includes(filtered.empty, 'Không tìm thấy dự án phù hợp.', 'Bộ lọc không khớp phải có empty state riêng.');
    includes(trackerCss, '.tracker-chart-progress-table:not(.tracker-completed-result-matrix)', 'Responsive chỉ được ẩn bảng biểu đồ cũ, không được ẩn ma trận 11 thủ tục trên mobile.');
    includes(trackerCss, '.app-container-tracker.tracker-sidebar-collapsed', 'Bảng hoàn thành phải có layout Desktop thu gọn riêng cho Left Side Menu.');
    includes(trackerCss, '.tracker-completed-code-column', 'Cột Mã dự án phải có rule kích thước riêng.');
    includes(trackerCss, 'table-layout: fixed', 'Desktop phải phân bổ 13 cột trong đúng chiều rộng màn hình.');
    includes(trackerCss, '-webkit-line-clamp: 2', 'Tên thủ tục dài phải được giới hạn tối đa hai hàng.');
    includes(trackerCss, 'text-align: center', 'Tiêu đề thủ tục phải canh giữa cột.');
    includes(trackerCss, '.project-acceptance-iteration-tabs', 'Phải có CSS cho thanh chọn đợt kết quả trong modal.');
    includes(trackerCss, '.tracker-completed-iteration-entry', 'Phải có CSS cho việc hiển thị đa đợt kết quả trong ô ma trận.');
    includes(tracker, 'handleAddProjectAcceptanceResultAmendment', 'Phải có hàm thêm đợt điều chỉnh kết quả thủ tục.');
    includes(tracker, 'switchProjectAcceptanceResultIteration', 'Phải có hàm chuyển đổi đợt kết quả thủ tục.');
    includes(tracker, 'handleDeleteProjectAcceptanceResultAmendment', 'Phải có hàm xóa đợt điều chỉnh kết quả thủ tục.');
    const completedEmptyRule = getCssRuleBody(trackerCss, '.tracker-completed-empty');
    includes(completedEmptyRule, 'position: static;', 'Trạng thái trống không được neo lệch về mép trái của bảng.');
    includes(completedEmptyRule, 'width: 100%;', 'Trạng thái trống phải chiếm toàn bộ chiều rộng hàng để nội dung nằm giữa bảng.');
    assert.match(
        trackerCss,
        /@media \(min-width: 769px\) and \(max-width: 1200px\)[\s\S]*?\.tracker-chart-progress-table\s*\{\s*min-width:\s*1080px;[\s\S]*?\.tracker-completed-result-matrix:has\(\.tracker-completed-empty\)\s*\{\s*min-width:\s*0;/,
        'Breakpoint tablet chỉ được bỏ chiều rộng tối thiểu khi ma trận đã thực hiện đang trống; hàng có dữ liệu phải giữ nguyên kích thước.'
    );
    includes(mobileCss, '.app-container-tracker.tracker-sidebar-collapsed > .tracker-sidebar', 'Mobile phải bỏ vùng sidebar trống khi đang xem Dự án đã thực hiện.');
    includes(mobileCss, '.tracker-completed-result-matrix thead', 'Mobile phải chuyển ma trận sang bố cục dọc, không tạo thanh cuộn ngang.');
}

function testCompletedProjectQuickCreateUsesExistingCreationFlow() {
    const app = readUtf8('app.html');
    const tracker = readUtf8('assets/js/tracker.js');
    const trackerCss = readUtf8('assets/css/10-tracker.css');
    const mobileCss = readUtf8('assets/css/60-mobile.css');
    for (const id of [
        'newProjCode',
        'newProjShortName',
        'newProjName',
        'newProjInvestor',
        'newProjAddress',
        'newProjIndustrialPark',
        'newProjProvince',
        'newProjScaleDescription',
        'newProjScale',
        'newProjConstructionLevel',
        'newProjLogo',
        'newProjRenderings'
    ]) {
        includes(app, `id="${id}"`, `Drawer thêm dự án đã thực hiện phải tái sử dụng trường ${id} của form đầy đủ.`);
    }
    includes(tracker, 'function openCompletedProjectCreateDrawer()', 'Nút Thêm dự án đã thực hiện phải mở drawer bên phải.');
    includes(tracker, "appendChild(createPanel)", 'Drawer phải di chuyển chính form tạo dự án hiện có, không dựng form trùng lặp.');
    includes(tracker, 'completedProjectCreateDrawerState.originalParent', 'Đóng drawer phải trả form về đúng vị trí ban đầu.');
    includes(tracker, 'function closeCompletedProjectCreateDrawer(', 'Drawer phải có thao tác đóng và khôi phục focus.');
    includes(tracker, "const isCompletedCreateDrawerOpen = document.getElementById('completedProjectCreateDrawer')?.dataset.state === 'open';", 'Render nền không được ẩn form khi drawer đang mở.');
    assert.equal(tracker.includes('data-completed-project-create-form'), false, 'Không được giữ form nhanh 5 trường riêng trong popup giữa màn hình.');
    includes(trackerCss, '.tracker-completed-create-drawer__panel', 'Drawer tạo dự án phải có panel bên phải đồng bộ hệ thống.');
    includes(trackerCss, '.tracker-completed-create-drawer__backdrop', 'Drawer tạo dự án phải có backdrop và vùng đóng rõ ràng.');
    includes(mobileCss, '.tracker-completed-create-drawer__panel', 'Drawer tạo dự án phải vừa màn hình mobile.');
}

async function testCompletedMatrixSkipsArchivedDirectReads() {
    const { context, elements } = createTrackerContext();
    elements.set('trackerCompletedProjectMatrix', { innerHTML: '' });
    const result = JSON.parse(await vm.runInContext(`(async () => {
        const archived = {
            ...projects[0],
            id: 'archived-1',
            lifecycleStatus: 'archived'
        };
        projects.push(archived);
        trackerDashboardScope = 'completed';
        let loadCount = 0;
        window.dLegalCloudStore.loadProjectResultDocuments = projectId => {
            loadCount++;
            return Promise.reject(new Error('Firestore permission denied for archived project'));
        };
        window.dLegalCloudStore.loadProjectAcceptanceResults = () => Promise.resolve([]);

        renderTrackerCompletedWorkspace([archived]);
        await new Promise(resolve => setTimeout(resolve, 50));

        const stateAfterFirstLoad = getProjectResultPortfolioState('archived-1');
        const countAfterFirst = loadCount;

        renderTrackerCompletedWorkspace([archived]);
        await new Promise(resolve => setTimeout(resolve, 50));
        const countAfterSecond = loadCount;

        retryTrackerCompletedProjectResults('archived-1');
        await new Promise(resolve => setTimeout(resolve, 50));
        const countAfterRetry = loadCount;

        return JSON.stringify({
            status: stateAfterFirstLoad.status,
            countAfterFirst,
            countAfterSecond,
            countAfterRetry
        });
    })()`, context));

    assert.equal(result.status, 'ready', 'Dự án lưu trữ phải hoàn tất bằng dữ liệu kết quả từ Auth RPC.');
    assert.equal(result.countAfterFirst, 0, 'Dự án lưu trữ không được gọi trực tiếp Firestore đã bị Rules khóa.');
    assert.equal(result.countAfterSecond, 0, 'Render lại không được phát sinh request Firestore thừa.');
    assert.equal(result.countAfterRetry, 0, 'Thử lại vẫn phải dùng Auth RPC thay vì đọc trực tiếp Firestore.');
}

async function testProjectResultPortfolioAsyncSafety() {
    const { context } = createTrackerContext();
    const getElementById = context.document.getElementById;
    context.document.getElementById = id => (
        id === 'projectResultPortfolioPanel'
            ? context.window.__resultPortfolioHost || null
            : getElementById(id)
    );
    const result = JSON.parse(await vm.runInContext(`(async () => {
        const oldProject = projects[0];
        const nextProject = {
            ...oldProject,
            id: 'project-result-2',
            code: 'RESULT-02',
            name: 'Result project 2'
        };
        projects.push(nextProject);
        const item = getStepDocuments(oldProject, 2, 'initial')[0];
        const oldRecord = {
            id: getProjectWorkItemId(oldProject.id, 2, item.key, 'initial'),
            projectId: String(oldProject.id),
            stepId: 2,
            itemKey: item.key,
            title: 'Old source item'
        };
        const nextRecord = {
            id: getProjectWorkItemId(nextProject.id, 2, item.key, 'initial'),
            projectId: String(nextProject.id),
            stepId: 2,
            itemKey: item.key,
            title: 'Current source item'
        };
        getProjectWorkItemMap(oldProject.id).set(oldRecord.id, oldRecord);
        getProjectWorkItemMap(nextProject.id).set(nextRecord.id, nextRecord);
        projectWorkflowState.projectStatus.set(String(oldProject.id), { status: 'ready' });
        projectWorkflowState.projectStatus.set(String(nextProject.id), { status: 'ready' });

        const oldHost = { innerHTML: '', isConnected: true };
        const nextHost = { innerHTML: '', isConnected: true };
        window.__resultPortfolioHost = nextHost;
        const pending = [];
        window.dLegalCloudStore.loadProjectResultDocuments = projectId => new Promise((resolve, reject) => {
            pending.push({ projectId, resolve, reject });
        });

        mountProjectResultPortfolio(oldProject, oldHost);
        currentActiveProjectId = nextProject.id;
        mountProjectResultPortfolio(nextProject, nextHost);
        await Promise.resolve();
        await Promise.resolve();
        pending.find(request => request.projectId === oldProject.id).resolve([{
            id: 'result-stale', projectId: oldProject.id, workItemId: oldRecord.id, purpose: 'final_result', subject: 'Old result'
        }]);
        await Promise.resolve();
        await Promise.resolve();
        const oldHostAfterSlowResponse = oldHost.innerHTML;

        pending.find(request => request.projectId === nextProject.id).resolve([{
            id: 'result-current', projectId: nextProject.id, workItemId: nextRecord.id, purpose: 'final_result', subject: 'Current result'
        }]);
        await Promise.resolve();
        await Promise.resolve();

        retryProjectResultPortfolio(nextProject.id);
        await Promise.resolve();
        await Promise.resolve();
        pending[pending.length - 1].reject(new Error('Temporary network error'));
        await Promise.resolve();
        await Promise.resolve();
        await Promise.resolve();
        const errorHtml = nextHost.innerHTML;

        retryProjectResultPortfolio(nextProject.id);
        await Promise.resolve();
        await Promise.resolve();
        pending[pending.length - 1].resolve([{
            id: 'result-retried', projectId: nextProject.id, workItemId: nextRecord.id, purpose: 'final_result', subject: 'Retried result'
        }]);
        await Promise.resolve();
        await Promise.resolve();
        await Promise.resolve();
        const state = getProjectResultPortfolioState(nextProject.id);
        const retriedStatus = state.status;
        const retriedDocumentIds = state.documents.map(documentItem => documentItem.id);
        const retriedHtml = nextHost.innerHTML;
        window.dLegalCloudStore.loadProjectResultDocuments = () => {
            throw new Error('Synchronous reader failure');
        };
        retryProjectResultPortfolio(nextProject.id);
        await Promise.resolve();
        await Promise.resolve();
        await Promise.resolve();
        return JSON.stringify({
            requestCount: pending.length,
            oldHostAfterSlowResponse,
            nextHostHtml: retriedHtml,
            errorHtml,
            retriedStatus,
            retriedDocumentIds,
            syncErrorHtml: nextHost.innerHTML,
            status: state.status
        });
    })()`, context));

    assert.equal(result.requestCount, 4, 'Project switch, error, and retry must create independent loads');
    assert.equal(result.oldHostAfterSlowResponse.includes('Old result'), false, 'A slow old-project response must not overwrite the current project UI');
    includes(result.nextHostHtml, 'Retried result', 'Retry must replace the error state with fresh data');
    includes(result.errorHtml, 'retryProjectResultPortfolio', 'A result loading error must expose the retry action');
    assert.equal(result.retriedStatus, 'ready', 'Successful retry must restore the project cache to ready');
    assert.deepEqual(result.retriedDocumentIds, ['result-retried'], 'Retry response must replace only the current project cache');
    includes(result.syncErrorHtml, 'retryProjectResultPortfolio', 'A synchronous data reader failure must render the retry state instead of breaking the view');
    assert.equal(result.status, 'error', 'A synchronous data reader failure must transition the cache to an error state');
}

async function testProjectAcceptanceResultRequestOrdering() {
    const { context } = createTrackerContext();
    const result = JSON.parse(await vm.runInContext(`(async () => {
        const projectId = String(projects[0].id);
        const pending = [];
        window.dLegalCloudStore.loadProjectAcceptanceResults = () => new Promise(resolve => pending.push(resolve));
        const first = refreshProjectAcceptanceResults(projectId);
        const second = refreshProjectAcceptanceResults(projectId);
        await Promise.resolve();
        pending[0]([{ projectId, itemId: 'procedure-1-initial', stateRevision: 2, subject: 'Mới nhất' }]);
        await second;
        await first;
        const afterOverlappingLoads = getProjectAcceptanceResult(projectId, 'procedure-1-initial')?.subject;

        const third = refreshProjectAcceptanceResults(projectId, { force: true });
        applyProjectAcceptanceResultLocally(projectId, 'procedure-1-initial', {
            projectId, itemId: 'procedure-1-initial', stateRevision: 3, subject: 'Vừa lưu'
        });
        await Promise.resolve();
        pending[1]([{ projectId, itemId: 'procedure-1-initial', stateRevision: 2, subject: 'Tải trước lúc lưu' }]);
        await third;
        return JSON.stringify({
            afterOverlappingLoads,
            afterSave: getProjectAcceptanceResult(projectId, 'procedure-1-initial')?.subject
        });
    })()`, context));
    assert.equal(result.afterOverlappingLoads, 'Mới nhất', 'Phản hồi cũ không được ghi đè lần tải mới hơn.');
    assert.equal(result.afterSave, 'Vừa lưu', 'Phản hồi đang chờ không được ghi đè kết quả vừa lưu cục bộ.');
}

async function testProjectActivityLogAsyncSafety() {
    const { context } = createTrackerContext();
    const getElementById = context.document.getElementById;
    context.document.getElementById = id => (
        id === 'projectActivityPanel'
            ? context.window.__activityLogHost || null
            : getElementById(id)
    );
    const result = JSON.parse(await vm.runInContext(`(async () => {
        const oldProject = projects[0];
        const nextProject = {
            ...oldProject,
            id: 'project-activity-2',
            code: 'ACTIVITY-02',
            name: 'Activity project 2'
        };
        projects.push(nextProject);
        projectWorkflowState.projectStatus.set(String(oldProject.id), { status: 'ready' });
        projectWorkflowState.projectStatus.set(String(nextProject.id), { status: 'ready' });

        const oldHost = { innerHTML: '', isConnected: true };
        const nextHost = { innerHTML: '', isConnected: true };
        window.__activityLogHost = nextHost;
        const pending = [];
        window.dLegalCloudStore.loadProjectWorkItemActivityEvents = projectId => new Promise((resolve, reject) => {
            pending.push({ projectId, resolve, reject });
        });

        currentActiveProjectId = oldProject.id;
        loadProjectActivityLog(oldProject, oldHost);
        currentActiveProjectId = nextProject.id;
        loadProjectActivityLog(nextProject, nextHost);
        await Promise.resolve();
        await Promise.resolve();
        pending.find(request => request.projectId === oldProject.id).resolve([{
            id: 'event-stale', projectId: oldProject.id, type: 'assigned', workItemTitle: 'Old activity'
        }]);
        await Promise.resolve();
        await Promise.resolve();
        const oldHostAfterSlowResponse = oldHost.innerHTML;

        pending.find(request => request.projectId === nextProject.id).resolve([{
            id: 'event-current', projectId: nextProject.id, type: 'checked_in', workItemTitle: 'Current activity'
        }]);
        await Promise.resolve();
        await Promise.resolve();

        retryProjectActivityLog(nextProject.id);
        await Promise.resolve();
        await Promise.resolve();
        pending[pending.length - 1].reject(new Error('Temporary activity failure'));
        await Promise.resolve();
        await Promise.resolve();
        await Promise.resolve();
        const errorHtml = nextHost.innerHTML;

        retryProjectActivityLog(nextProject.id);
        await Promise.resolve();
        await Promise.resolve();
        pending[pending.length - 1].resolve([{
            id: 'event-retried', projectId: nextProject.id, type: 'assigned', workItemTitle: 'Retried activity'
        }]);
        await Promise.resolve();
        await Promise.resolve();
        await Promise.resolve();
        const state = getProjectActivityLogState(nextProject.id);
        return JSON.stringify({
            requestCount: pending.length,
            oldHostAfterSlowResponse,
            nextHostHtml: nextHost.innerHTML,
            errorHtml,
            status: state.status,
            eventIds: state.events.map(event => event.id)
        });
    })()`, context));

    assert.equal(result.requestCount, 4, 'Chuyển dự án, lỗi và thử lại phải tạo các lượt tải nhật ký độc lập.');
    assert.equal(result.oldHostAfterSlowResponse.includes('Old activity'), false, 'Phản hồi chậm của dự án cũ không được ghi đè tab Nhật ký đang mở.');
    includes(result.errorHtml, 'retryProjectActivityLog', 'Lỗi tải Nhật ký phải hiển thị thao tác thử lại.');
    includes(result.nextHostHtml, 'Retried activity', 'Thử lại phải thay thế trạng thái lỗi bằng dữ liệu nhật ký mới.');
    assert.equal(result.status, 'ready', 'Tải lại Nhật ký thành công phải đưa cache về trạng thái sẵn sàng.');
    assert.deepEqual(result.eventIds, ['event-retried'], 'Dữ liệu retry chỉ được ghi cho dự án đang xem.');
}

async function testSharePointOnlyDocumentSubmissionBehavior() {
    const { context } = createTrackerContext();
    const resultJson = await vm.runInContext(`(async () => {
        const item = STEP_DOCUMENTS[2][0];
        const record = {
            id: getProjectWorkItemId(projects[0].id, 2, item.key),
            projectId: String(projects[0].id),
            stepId: 2,
            itemKey: item.key,
            title: item.text,
            status: PROJECT_WORK_ITEM_STATUS.IN_PROGRESS,
            stateRevision: 7,
            assigneeUid: 'editor-1',
            assigneeName: 'Nguyễn An'
        };
        const target = {
            project: projects[0],
            stepId: 2,
            itemIndex: 0,
            item,
            record
        };
        const sharePointUrl = 'https://dacvn.sharepoint.com/sites/DLegal/Shared%20Documents/van-ban-den.pdf?d=submit123';
        const fields = {
            subject: 'Văn bản đến chỉ lưu trên SharePoint',
            purpose: 'other',
            direction: 'incoming',
            sharePointUrl,
            number: '',
            issueDate: '',
            receivedDate: '',
            counterpartyOrganizationId: '',
            counterpartyName: '',
            repliesToDocumentId: '',
            relatedRevisionId: '',
            note: '',
            reopenForRevision: ''
        };
        FormData = class FormData {
            constructor(form) { this.values = form.__fields; }
            get(name) { return this.values[name] || ''; }
        };
        const fileInput = { files: [], disabled: false, dataset: {}, focus() {} };
        const sharePointInput = { disabled: false, dataset: {}, focus() {} };
        const subjectInput = { disabled: false, dataset: {}, focus() {} };
        const elements = [subjectInput, fileInput, sharePointInput];
        elements.subject = subjectInput;
        elements.files = fileInput;
        elements.sharePointUrl = sharePointInput;
        const submitButton = { disabled: false, dataset: {}, innerHTML: 'Lưu tài liệu' };
        const form = {
            __fields: fields,
            elements,
            querySelector(selector) {
                return selector === 'button[type="submit"]' ? submitButton : null;
            }
        };

        getOpenProjectWorkItemTarget = () => target;
        canUpdateProjectWorkItem = () => true;
        updateCachedProjectWorkItem = () => {};
        loadProjectWorkItemDrawerHistory = async () => {};
        showProjectWorkflowToast = () => {};
        window.__savedDocumentPayload = null;
        window.__uploadCalled = false;
        window.dLegalCloudStore.uploadWorkItemFile = async () => {
            window.__uploadCalled = true;
            throw new Error('Không được tải Storage khi chỉ dùng Link SharePoint.');
        };
        window.dLegalCloudStore.saveWorkItemDocument = async payload => {
            window.__savedDocumentPayload = payload;
            return { status: PROJECT_WORK_ITEM_STATUS.IN_PROGRESS, stateRevision: 8 };
        };
        projectWorkflowState.drawer = {
            ...projectWorkflowState.drawer,
            open: true,
            tab: 'correspondence',
            documentView: 'input',
            history: { workItem: record, revisions: [] },
            draftDirty: true
        };

        await submitProjectWorkItemDocument({
            preventDefault() {},
            currentTarget: form
        });
        return JSON.stringify({
            payload: window.__savedDocumentPayload,
            uploadCalled: window.__uploadCalled,
            draftDirty: projectWorkflowState.drawer.draftDirty
        });
    })()`, context);
    const result = JSON.parse(resultJson);
    assert.notEqual(result.payload, null, 'Submit chỉ có Link SharePoint phải gọi backend lưu văn bản');
    assert.equal(result.uploadCalled, false, 'Submit chỉ có Link SharePoint không được gọi Storage');
    assert.match(result.payload.document.id, /^doc_[A-Za-z0-9]+$/, 'Link-only vẫn phải có mã document để audit và revision');
    assert.equal(result.payload.document.sharePointUrl, 'https://dacvn.sharepoint.com/sites/DLegal/Shared%20Documents/van-ban-den.pdf?d=submit123');
    assert.deepEqual(result.payload.document.files, []);
    assert.equal(result.payload.document.subject, 'Văn bản đến chỉ lưu trên SharePoint');
    assert.equal(result.payload.document.direction, 'incoming');
    assert.equal(result.payload.document.purpose, 'other');
    assert.equal(result.payload.expectedStateRevision, 7);
    assert.equal(result.draftDirty, false, 'Lưu thành công phải xóa trạng thái bản nháp');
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

        const picker = {
            querySelectorAll() { return []; },
            querySelector() { return null; }
        };
        closeProjectWorkItemAssigneeDialog = () => {};
        await assignProjectWorkItem(projects[0].id, 2, 0, picker);
        const cached = getProjectWorkItemMap(projects[0].id).get(id);
        return JSON.stringify({
            payload: window.__assignmentPayload,
            cached: {
                assigneeUid: cached.assigneeUid,
                assigneeName: cached.assigneeName,
                assigneeUids: cached.assigneeUids,
                assigneeNames: cached.assigneeNames,
                status: cached.status,
                latestRevision: cached.latestRevision,
                stateRevision: cached.stateRevision
            },
            pickerReady: true
        });
    })()`, context);
    const result = JSON.parse(resultJson);
    assert.notEqual(result.payload, null, 'Chọn Bỏ phân công phải gọi Cloud Store');
    assert.equal(result.payload.assigneeUid, '');
    assert.equal(result.payload.assigneeName, '');
    assert.deepEqual(result.payload.assigneeUids, []);
    assert.deepEqual(result.payload.assigneeNames, []);
    assert.equal(result.payload.expectedStateRevision, 7, 'Bỏ phân công phải giữ optimistic concurrency');
    assert.deepEqual(result.cached, {
        assigneeUid: '',
        assigneeName: '',
        assigneeUids: [],
        assigneeNames: [],
        status: 'in_progress',
        latestRevision: 1,
        stateRevision: 8
    }, 'Bỏ phân công chỉ được đổi assignee, không làm mất trạng thái hoặc revision');
    assert.equal(result.pickerReady, true, 'Picker phải hoàn tất sau khi bỏ phân công');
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
            assigneeUids: ['editor-1'],
            assigneeNames: ['Nguyễn An'],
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

        const picker = {
            querySelectorAll() {
                return [
                    { value: 'editor-1', dataset: { name: 'Nguyễn An' } },
                    { value: 'editor-2', dataset: { name: 'Trần Bình' } }
                ];
            },
            querySelector() { return null; }
        };
        closeProjectWorkItemAssigneeDialog = () => {};
        await assignProjectWorkItem(projects[0].id, 2, 0, picker);
        const cached = getProjectWorkItemMap(projects[0].id).get(id);
        return JSON.stringify({
            payload: window.__assignmentPayload,
            confirmation: window.__confirmation,
            cached: {
                assigneeUid: cached.assigneeUid,
                assigneeName: cached.assigneeName,
                assigneeUids: cached.assigneeUids,
                assigneeNames: cached.assigneeNames,
                status: cached.status,
                latestRevision: cached.latestRevision,
                stateRevision: cached.stateRevision
            },
            pickerReady: true
        });
    })()`, context);
    const result = JSON.parse(resultJson);
    assert.equal(result.confirmation, '', 'Lưu phân công không được hiển thị xác nhận trung gian');
    assert.equal(result.payload.assigneeUid, 'editor-1');
    assert.equal(result.payload.assigneeName, 'Nguyễn An');
    assert.deepEqual(result.payload.assigneeUids, ['editor-1', 'editor-2']);
    assert.deepEqual(result.payload.assigneeNames, ['Nguyễn An', 'Trần Bình']);
    assert.equal(result.payload.expectedStateRevision, 7, 'Đổi người phụ trách phải dùng optimistic concurrency');
    assert.deepEqual(result.cached, {
        assigneeUid: 'editor-1',
        assigneeName: 'Nguyễn An',
        assigneeUids: ['editor-1', 'editor-2'],
        assigneeNames: ['Nguyễn An', 'Trần Bình'],
        status: 'in_progress',
        latestRevision: 1,
        stateRevision: 8
    }, 'Thêm người phụ trách không được làm mất trạng thái hoặc lịch sử revision');
    assert.equal(result.pickerReady, true, 'Picker phải hoàn tất sau khi thêm người phụ trách');
}

async function testPermanentDeleteReauthenticationAndErrorReset() {
    const { context, elements } = createTrackerContext();
    const modal = { hidden: false, setAttribute(name, val) { this[name] = val; } };
    const summary = { innerHTML: '' };
    const input = { value: 'XÓA VĨNH VIỄN', disabled: false, focus() {} };
    const errorElement = { textContent: '' };
    const confirmButton = { innerHTML: 'Xóa vĩnh viễn', disabled: false };
    const reauthPanel = { hidden: true };
    const passwordInput = { value: '', focus() {} };
    const reauthButton = { innerHTML: 'Xác thực', disabled: false };

    elements.set('permanentDeleteProjectsModal', modal);
    elements.set('permanentDeleteProjectsSummary', summary);
    elements.set('permanentDeleteProjectsInput', input);
    elements.set('permanentDeleteProjectsError', errorElement);
    elements.set('permanentDeleteProjectsConfirmButton', confirmButton);
    elements.set('permanentDeleteReauthPanel', reauthPanel);
    elements.set('permanentDeletePasswordInput', passwordInput);
    elements.set('permanentDeleteReauthButton', reauthButton);

    let reauthCalls = 0;
    let deleteCalls = 0;
    let failRecentAuth = true;

    context.window.DLegalAuthClient = {
        async reauthenticateWithPassword(password) {
            reauthCalls += 1;
            if (password === 'correct-password') {
                failRecentAuth = false;
                return;
            }
            throw new Error('Mật khẩu không chính xác.');
        }
    };

    context.window.dLegalCloudStore.permanentlyDeleteProjects = async () => {
        deleteCalls += 1;
        if (failRecentAuth) {
            const err = new Error('Vui lòng xác thực lại trước khi thực hiện thao tác quản trị.');
            err.code = 'failed-precondition';
            throw err;
        }
        return { ok: true, projectIds: ['del-1'] };
    };

    vm.runInContext(`
        deletedProjectsViewState.projects = [{ projectId: 'del-1', code: 'D2503' }];
        deletedProjectsViewState.selectedIds.add('del-1');
        deletedProjectsViewState.deleting = false;
    `, context);

    await vm.runInContext('confirmPermanentDeleteProjects()', context);

    assert.equal(deleteCalls, 1);
    assert.equal(reauthPanel.hidden, false, 'Khi backend yêu cầu xác thực lại, panel nhập mật khẩu phải hiện.');
    assert.match(errorElement.textContent, /xác thực/, 'Phải thông báo phiên xác thực đã hết hạn.');
    assert.equal(confirmButton.innerHTML.includes('Xóa vĩnh viễn'), true, 'Nút xác nhận xóa không được kẹt chữ Đang xóa khi xảy ra lỗi.');
    assert.equal(input.disabled, false, 'Ô nhập xác nhận phải mở khóa lại.');

    passwordInput.value = '';
    await vm.runInContext('reauthenticateAndRetryPermanentDelete()', context);
    assert.equal(reauthCalls, 0, 'Mật khẩu trống không được gọi API reauth.');
    assert.match(errorElement.textContent, /Vui lòng nhập mật khẩu/, 'Phải yêu cầu nhập mật khẩu.');

    passwordInput.value = 'wrong-pwd';
    await vm.runInContext('reauthenticateAndRetryPermanentDelete()', context);
    assert.equal(reauthCalls, 1);
    assert.match(errorElement.textContent, /không chính xác/, 'Mật khẩu sai phải hiển thị lỗi.');

    passwordInput.value = 'correct-password';
    await vm.runInContext('reauthenticateAndRetryPermanentDelete()', context);
    assert.equal(reauthCalls, 2);
    assert.equal(deleteCalls, 2, 'Tái xác thực thành công phải tự động kích hoạt lại lệnh xóa.');
    assert.equal(reauthPanel.hidden, true, 'Xác thực thành công phải ẩn panel.');

    const remainingProjects = vm.runInContext('deletedProjectsViewState.projects', context);
    assert.equal(remainingProjects.length, 0, 'Dự án đã xóa phải được loại khỏi danh sách.');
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
        deletedProjectsViewState.selectedIds.add('secret-project');
        deletedProjectsViewState.deleting = true;
        purgeDeletedProjectsViewState();
    `, context);

    const purged = vm.runInContext(`({
        projects: deletedProjectsViewState.projects,
        nextCursor: deletedProjectsViewState.nextCursor,
        loading: deletedProjectsViewState.loading,
        error: deletedProjectsViewState.error,
        returnFocus: deletedProjectsViewState.returnFocus,
        selectedIds: [...deletedProjectsViewState.selectedIds],
        deleting: deletedProjectsViewState.deleting,
        requestToken: deletedProjectsViewState.requestToken
    })`, context);
    assert.equal(Array.from(purged.projects).length, 0);
    assert.equal(purged.nextCursor, null);
    assert.equal(purged.loading, false);
    assert.equal(purged.error, '');
    assert.equal(purged.returnFocus, null);
    assert.equal(Array.from(purged.selectedIds).length, 0);
    assert.equal(purged.deleting, false);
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

async function testActiveProjectDeleteUsesDedicatedMutationWithoutAggregateFlush() {
    const { context, project } = createTrackerContext();
    let flushCalls = 0;
    let deleteCalls = 0;
    let deletedInput = null;

    context.window.flushDLegalProjectChanges = async () => {
        flushCalls += 1;
        return {
            ok: false,
            error: new Error('Dự án đã lưu trữ chỉ được khôi phục trước khi chỉnh sửa.')
        };
    };
    context.window.dLegalCloudStore.deleteProjectWithHistory = async input => {
        deleteCalls += 1;
        deletedInput = input;
        return { ok: true, revision: 7 };
    };
    context.projectsCloudRevision = 0;
    context.getProjectsFingerprint = () => 'after-delete';
    context.lastProjectsCloudFingerprint = 'before-delete';
    context.showProjectDashboard = () => {};
    context.showProjectWorkflowToast = () => {};

    const deleted = await vm.runInContext(`deleteProject(${JSON.stringify(project.id)})`, context);

    assert.equal(deleted, true, 'Xóa dự án đang thực hiện phải hoàn tất qua mutation chuyên biệt.');
    assert.equal(flushCalls, 0, 'Luồng xóa không được gọi lưu aggregate chung vì có thể bị dự án lưu trữ khác chặn.');
    assert.equal(deleteCalls, 1, 'Luồng xóa phải gọi đúng một lần API xóa có lưu lịch sử.');
    assert.deepEqual(
        JSON.parse(JSON.stringify(deletedInput)),
        { projectId: project.id, expectedRevision: 0 },
        'API xóa phải nhận đúng dự án và revision aggregate hiện hành.'
    );
}

function testRoadmapMindmapRemovesRedundantRootCard() {
    const { context, elements } = createTrackerContext();
    const holder = { innerHTML: '' };
    elements.set('roadmapWorkMatrix', holder);

    vm.runInContext(`
        STEPS_DATA[0].title = 'Giấy tờ pháp lý của Chủ đầu tư';
        STEPS_DATA[0].items = [{
            text: 'Hồ sơ pháp lý áp dụng',
            law_basis: 'Điều 1 Luật Đầu tư'
        }];
    `, context);

    vm.runInContext('renderRoadmapWorkMatrix()', context);

    assert.match(holder.innerHTML, /<h4>Quy trình pháp lý đầu tư dự án xây dựng<\/h4>/, 'Mindmap phải giữ tiêu đề khung.');
    assert.match(holder.innerHTML, /href="mindmap\.html"/, 'Mindmap phải giữ liên kết Mindmap Tổng thể.');
    assert.match(holder.innerHTML, /href="flowchart\.html"/, 'Quy trình phải có liên kết Sơ đồ khối.');
    assert.match(holder.innerHTML, /roadmap-overview-actions/, 'Mindmap và Sơ đồ khối phải nằm cùng nhóm thao tác.');
    assert.match(readUtf8('assets/css/30-roadmap.css'), /\.roadmap-flowchart-btn[\s\S]*?text-decoration:\s*none\s*;/, 'Nút Sơ đồ khối không được có gạch chân mặc định của liên kết.');
    assert.match(holder.innerHTML, /class="mindmap-branches"/, 'Mindmap phải giữ các nhánh thủ tục.');
    assert.match(holder.innerHTML, /class="mindmap-step"/, 'Mindmap phải render ít nhất một nhánh thủ tục.');
    assert.equal(
        holder.innerHTML.includes('class="mindmap-root"'),
        false,
        'Mindmap không được render thẻ mô tả quy trình trùng với tiêu đề khung.'
    );
}

function testProjectWorkflowTargetLocaleBehavior() {
    const { context } = createTrackerContext();
    const rendered = JSON.parse(vm.runInContext(`(() => {
        window.DLegalI18n.setLocale('en');
        const project = projects[0];
        project.step_1_iterations = ['initial'];
        project.startDates = { 1: '2026-08-01' };
        project.deadlines = { 1: '2026-08-12' };
        STEPS_DATA[0] = { id: 1, title: 'Giấy tờ pháp lý của Chủ đầu tư' };
        const item = { key: 'erc', text: 'ERC (Giấy chứng nhận đăng ký doanh nghiệp)' };
        const record = {
            id: getProjectWorkItemId(project.id, 1, item.key, 'initial'),
            projectId: String(project.id),
            stepId: 1,
            itemKey: item.key,
            status: PROJECT_WORK_ITEM_STATUS.NOT_STARTED,
            revisionNo: 0,
            revisions: [],
            assigneeUid: 'editor-1',
            assigneeName: 'Quản trị',
            assigneeUids: ['editor-1'],
            assigneeNames: ['Quản trị']
        };
        getProjectWorkItemMap(project.id).set(record.id, record);
        return JSON.stringify({
            iteration: renderStepIterationControl(project, 1),
            action: renderProjectWorkItemActionControl(project, STEPS_DATA[0], item, 0, record),
            forms: renderProjectWorkItemActionForms({ project, stepId: 1, itemIndex: 0, item }, record),
            overview: renderProjectWorkItemOverview({ project, stepId: 1, itemIndex: 0, item, record }, record, { events: [] }),
            results: renderProjectResultPortfolio(project, { status: 'ready', documents: [] }),
            roadmap: renderComplianceRoadmap(project, 'on-track'),
            reassignmentNote: getProjectWorkItemDisplayNote({ note: 'Chuyển từ Nguyễn An sang Trần Bình.' })
        });
    })()`, context));

    const allMarkup = Object.values(rendered).join('\n');
    includes(rendered.iteration, 'License round:', 'Nhãn đợt cấp phép phải dùng ngôn ngữ đích.');
    includes(rendered.action, 'Check-in R1', 'Nút Check-in luôn phải có dạng \"Check-in R1\".');
    assert.equal(rendered.action.includes('Check in for R1'), false, 'Không được thêm \"for\" vào nút Check-in revision.');
    includes(rendered.forms, 'Current revision', 'Biểu mẫu Check-in phải dùng nhãn revision theo ngôn ngữ đích.');
    includes(rendered.forms, 'Actual completion date', 'Nhãn ngày hoàn thành thực tế phải dùng ngôn ngữ đích.');
    includes(rendered.forms, 'Check-in R1', 'Nút Check-in trong biểu mẫu cũng phải có dạng \"Check-in R1\".');
    includes(rendered.overview, 'Work item assessment', 'Nhãn tổng quan đầu việc phải dùng ngôn ngữ đích.');
    includes(rendered.overview, 'Activity history', 'Tiêu đề lịch sử đầu việc phải dùng ngôn ngữ đích.');
    includes(rendered.results, 'Procedure results', 'Section Kết quả thủ tục phải dùng ngôn ngữ đích.');
    includes(rendered.results, 'No result yet', 'Trạng thái rỗng Kết quả phải dùng ngôn ngữ đích.');
    includes(rendered.roadmap, 'Legal procedures', 'Tiêu đề sidebar thủ tục phải dùng ngôn ngữ đích.');
    includes(rendered.roadmap, 'records', 'Số hồ sơ động phải dùng ngôn ngữ đích.');
    assert.equal(rendered.reassignmentNote, 'Changed from Nguyễn An to Trần Bình.', 'Mẫu audit phân công cũ phải dịch phần giao diện, giữ nguyên tên người dùng.');
    assert.equal(/Chờ xử lý|hồ sơ|Đã giao|Các bước pháp lý/.test(allMarkup), false, 'Markup luồng dự án bằng tiếng Anh không được còn nhãn UI tiếng Việt.');
}

function testProjectScheduleTargetLocaleBehavior() {
    const { context } = createTrackerContext();
    const host = { innerHTML: '', querySelector() { return null; }, querySelectorAll() { return []; } };
    vm.runInContext(`(() => {
        window.DLegalI18n.setLocale('en');
        window.canManageProjectSchedule = () => true;
        window.canEditProjectWorkspace = () => true;
        const project = projects[0];
        project.startDates = { 1: '2026-08-03' };
        project.deadlines = { 1: '2026-08-07' };
        project.stepDurations = { 1: 5 };
        STEPS_DATA[0] = { id: 1, title: 'Giấy tờ pháp lý của Chủ đầu tư' };
        window.getTrackerSteps = () => [STEPS_DATA[0]];
        window.ProjectScheduleManager.mount(project, globalThis.__scheduleHost);
    })()`, Object.assign(context, { __scheduleHost: host }));

    includes(host.innerHTML, 'Original and adjusted plan comparison', 'Tiêu đề so sánh kế hoạch phải dùng ngôn ngữ đích.');
    includes(host.innerHTML, 'No saved plan · Forecast:', 'Tóm tắt dự báo chưa có kế hoạch phải dùng mẫu i18n.');
    assert.equal(/Chưa có kế hoạch|Dự báo tạm tính|Dùng mẫu làm gợi ý|Tự lập kế hoạch/.test(host.innerHTML), false, 'Section so sánh kế hoạch tiếng Anh không được còn chuỗi UI tiếng Việt.');

    vm.runInContext(`(() => {
        const project = projects[0];
        project.schedule.planVersions = [{
            id: 'project-localization_v0', version: 0, name: 'Kế hoạch ban đầu', reason: 'Khởi tạo kế hoạch',
            createdAt: '2026-08-12T00:00:00.000Z', projectFinish: '2026-08-07', projectDurationWorkingDays: 5,
            tasks: [{ id: '1', name: '', plannedStart: '2026-08-03', plannedFinish: '2026-08-07', durationWorkingDays: 5 }]
        }];
        window.ProjectScheduleManager.mount(project, globalThis.__scheduleHost);
    })()`, Object.assign(context, { __scheduleHost: host }));

    includes(host.innerHTML, 'Original plan', 'Tên phiên bản kế hoạch gốc phải dùng ngôn ngữ đích.');
    includes(host.innerHTML, 'Original and adjusted plan comparison', 'Tiêu đề so sánh kế hoạch phải dùng ngôn ngữ đích.');
    includes(host.innerHTML, 'Original plan deadline', 'Tóm tắt Kế hoạch gốc phải dùng ngôn ngữ đích.');
    includes(host.innerHTML, 'Gantt comparison of the original plan and latest revision', 'Gantt so sánh phải có nhãn hỗ trợ tiếp cận theo ngôn ngữ đích.');
    includes(host.innerHTML, '5 working days', 'Đơn vị ngày làm việc phải dùng ngôn ngữ đích.');
    includes(host.innerHTML, 'Step 1', 'Tên bước fallback của dữ liệu legacy phải dùng ngôn ngữ đích.');
    const remainingScheduleLabels = host.innerHTML.match(/Kế hoạch ban đầu|Thực tế hoàn thành|ngày làm việc|Hạn mới nhất|Kết quả|So với kế hoạch/g) || [];
    assert.equal(remainingScheduleLabels.join(', '), '', 'Lịch sử kế hoạch có phiên bản không được còn nhãn UI tiếng Việt.');
}

function testProjectScheduleComparesOnlyBaselineAndLatestRevision() {
    const { context } = createTrackerContext();
    const host = { innerHTML: '', querySelector() { return null; }, querySelectorAll() { return []; } };
    vm.runInContext(`(() => {
        const project = projects[0];
        project.startDates = { 1: '2026-08-05', 2: '2026-08-12' };
        project.deadlines = { 1: '2026-08-11', 2: '2026-08-20' };
        project.stepDurations = { 1: 5, 2: 7 };
        project.schedule = project.schedule || {};
        STEPS_DATA.splice(0, STEPS_DATA.length,
            { id: 1, title: 'Giấy tờ pháp lý của Chủ đầu tư' },
            { id: 2, title: 'Quy hoạch tỷ lệ 1/500' }
        );
        window.getTrackerSteps = () => STEPS_DATA.slice();
        project.schedule.planVersions = [
            {
                id: 'project-gantt_v0', schemaVersion: 2, kind: 'baseline', version: 0,
                name: 'Kế hoạch gốc', createdAt: '2026-08-01T00:00:00.000Z',
                projectStart: '2026-08-03', projectFinish: '2026-08-14', projectDurationWorkingDays: 10,
                tasks: [
                    { id: '1', name: 'Giấy tờ pháp lý của Chủ đầu tư', plannedStart: '2026-08-03', plannedFinish: '2026-08-07', durationWorkingDays: 5 },
                    { id: '2', name: 'Quy hoạch tỷ lệ 1/500', plannedStart: '2026-08-10', plannedFinish: '2026-08-14', durationWorkingDays: 5 }
                ]
            },
            {
                id: 'project-gantt_v1', schemaVersion: 2, kind: 'revision', version: 1,
                name: 'R1 - Điều chỉnh cũ', createdAt: '2026-08-10T00:00:00.000Z',
                projectStart: '2026-08-04', projectFinish: '2026-08-18', projectDurationWorkingDays: 11,
                tasks: [
                    { id: '1', name: 'Giấy tờ pháp lý của Chủ đầu tư', plannedStart: '2026-08-04', plannedFinish: '2026-08-10', durationWorkingDays: 5 },
                    { id: '2', name: 'Quy hoạch tỷ lệ 1/500', plannedStart: '2026-08-11', plannedFinish: '2026-08-18', durationWorkingDays: 6 }
                ]
            },
            {
                id: 'project-gantt_v2', schemaVersion: 2, kind: 'revision', version: 2,
                name: 'R2 - Phê duyệt mới nhất', createdAt: '2026-08-20T00:00:00.000Z',
                projectStart: '2026-08-05', projectFinish: '2026-08-20', projectDurationWorkingDays: 12,
                tasks: [
                    { id: '1', name: 'Giấy tờ pháp lý của Chủ đầu tư', plannedStart: '2026-08-05', plannedFinish: '2026-08-11', durationWorkingDays: 5 },
                    { id: '2', name: 'Quy hoạch tỷ lệ 1/500', plannedStart: '2026-08-12', plannedFinish: '2026-08-20', durationWorkingDays: 7 }
                ]
            }
        ];
        window.ProjectScheduleManager.mount(project, globalThis.__scheduleHost);
    })()`, Object.assign(context, { __scheduleHost: host }));

    includes(host.innerHTML, 'plan-comparison-gantt', 'Kết quả so sánh phải được thể hiện bằng Gantt Chart.');
    includes(host.innerHTML, 'So sánh kế hoạch gốc và điều chỉnh', 'Tiêu đề không được tiếp tục mô tả đây là bảng lịch sử nhiều Revision.');
    includes(host.innerHTML, 'data-plan-version="0"', 'Gantt phải luôn hiển thị Kế hoạch gốc.');
    includes(host.innerHTML, 'data-plan-version="2"', 'Gantt phải hiển thị Revision mới nhất ngay dưới Kế hoạch gốc.');
    assert.equal(host.innerHTML.includes('data-plan-version="1"'), false, 'Không được hiển thị Revision cũ trong kết quả so sánh.');
    assert.equal(host.innerHTML.includes('R1 - Điều chỉnh cũ'), false, 'Tên Revision cũ không được xuất hiện trong kết quả so sánh.');
    includes(host.innerHTML, 'R2 - Phê duyệt mới nhất', 'Tên Revision mới nhất phải được hiển thị rõ ràng.');
    assert.ok(
        host.innerHTML.indexOf('data-plan-version="0"') < host.innerHTML.indexOf('data-plan-version="2"'),
        'Trong mỗi mốc, Kế hoạch gốc phải nằm phía trên Revision mới nhất.'
    );

    vm.runInContext(`(() => {
        const project = projects[0];
        project.schedule.baselinePlanId = 'project-gantt_v1';
        window.ProjectScheduleManager.mount(project, globalThis.__scheduleHost);
    })()`, Object.assign(context, { __scheduleHost: host }));
    includes(host.innerHTML, 'data-plan-version="1"', 'Revision được người dùng chọn phải trở thành Kế hoạch gốc hiện hành.');
    includes(host.innerHTML, 'data-plan-version="2"', 'Revision mới nhất sau Kế hoạch gốc hiện hành vẫn phải được so sánh.');
    assert.equal(host.innerHTML.includes('data-plan-version="0"'), false, 'Kế hoạch gốc cũ chỉ được giữ trong lịch sử, không tiếp tục dùng để so sánh.');

    vm.runInContext(`(() => {
        const project = projects[0];
        project.schedule.baselinePlanId = 'project-gantt_v0';
        project.schedule.planVersions = project.schedule.planVersions.slice(0, 1);
        window.ProjectScheduleManager.mount(project, globalThis.__scheduleHost);
    })()`, Object.assign(context, { __scheduleHost: host }));
    includes(host.innerHTML, 'data-plan-version="0"', 'Khi chưa có Revision, Gantt vẫn phải hiển thị Kế hoạch gốc.');
    assert.equal(host.innerHTML.includes('plan-comparison-row--revision'), false, 'Không được dựng hàng kế hoạch điều chỉnh khi chưa có Revision.');
    assert.equal(host.innerHTML.includes('Hạn Revision mới nhất'), false, 'Không hiển thị thẻ tóm tắt Revision khi chưa có kế hoạch điều chỉnh.');
}

async function testIndustrialZoneCatalogSelectionBehavior() {
    const { context } = createTrackerContext();
    const submittedSuggestions = [];
    context.window.dLegalCloudStore = {
        submitIndustrialZoneSuggestion: async payload => {
            submittedSuggestions.push(payload);
            return { created: true };
        }
    };
    const selected = JSON.parse(vm.runInContext(`(() => {
        industrialZoneCatalog = [{
            id: 'iz_vsip_quang_ngai',
            name: 'Khu công nghiệp VSIP Quảng Ngãi',
            province: 'Tỉnh Quảng Ngãi',
            kind: 'industrial_park'
        }];
        const input = {
            value: '',
            dataset: {},
            dispatchEvent() {}
        };
        const province = {
            value: 'Tỉnh Đắk Lắk'
        };
        applyIndustrialZoneSelection(input, province, industrialZoneCatalog[0]);
        return JSON.stringify({
            industrialPark: input.value,
            industrialZoneId: input.dataset.industrialZoneId,
            industrialZoneName: input.dataset.industrialZoneName,
            province: province.value
        });
    })()`, context));

    assert.deepEqual(selected, {
        industrialPark: 'Khu công nghiệp VSIP Quảng Ngãi',
        industrialZoneId: 'iz_vsip_quang_ngai',
        industrialZoneName: 'Khu công nghiệp VSIP Quảng Ngãi',
        province: 'Tỉnh Quảng Ngãi'
    }, 'Chọn KCN/CCN từ danh mục phải giữ mã danh mục và đồng bộ tỉnh/thành chuẩn, không biến thành đề xuất mới.');

    await vm.runInContext(`submitIndustrialZoneSuggestionIfNeeded({
        industrialPark: 'Khu công nghiệp VSIP Quảng Ngãi',
        province: 'Tỉnh Quảng Ngãi',
        industrialZoneId: 'iz_vsip_quang_ngai'
    })`, context);
    assert.deepEqual(submittedSuggestions, [], 'KCN/CCN đã chọn từ danh mục không được gửi yêu cầu tạo đề xuất danh mục mới.');
}

async function run() {
    testContracts();
    testDeletedProjectsScopePermission();
    testProjectImageFileControlBehavior();
    testProjectImagePersistenceBehavior();
    testRoadmapMindmapRemovesRedundantRootCard();
    testProjectionBehavior();
    testConfigurableProjectWorkflowBehavior();
    testProjectCreationScheduleBehavior();
    testDashboardGanttDependencyLinksBehavior();
    testProjectCreationCarriesCustomTemplateProcedure();
    await testCreateNewProjectKeepsScheduleUnconfirmed();
    testProjectScheduleSetupDefaultsAndVersionIntent();
    await testCreateNewProjectUsesToastWhenMediaUploadFails();
    await testCompletedProjectCreationDoesNotSeedWorkflowItems();
    testTemplateCascadeProposalBehavior();
    testCustomScheduleSelectionBehavior();
    testCreateProjectButtonBusyState();
    testTemplateCascadeKeepsProjectTemplateSnapshot();
    testTemplateCascadeUsesExplicitSelectedRevision();
    await testTemplateCascadeAcceptanceBehavior();
    await testTemplateCascadeAcceptsRevisionZeroExplicitly();
    testInitialWorkflowProcedureConfigurationBehavior();
    testProcedureIterationIntegrityBehavior();
    testCompletedProjectAmendmentLabelsStayContinuousAfterDeletion();
    testLegacyIterationCustomizationFallbackAndCopyOnWrite();
    testProcedureIterationScopedCustomizationBehavior();
    testCustomWorkItemsParticipateInProjectViews();
    testCustomWorkItemDeletionPreservesCommentAlignment();
    testWorkItemDeletionPreservesLegacyCompletionAlignment();
    testPersonalDashboardProjectionBehavior();
    testWorkItemPresentationBehavior();
    testProjectResultPortfolioBehavior();
    testProjectActivityLogTabBehavior();
    testProjectAcceptanceResultDialogPresentationContract();
    testProjectAcceptanceResultDraftFileRemoval();
    await testProjectAcceptanceResultSaveRefreshesRevisionBeforeSubmit();
    await testCompletedProjectAdjustmentPersistsBeforeResultEntry();
    await testArchivedProjectAdjustmentSkipsBlockedAggregateSync();
    await testCompletedProjectAdjustmentWaitsForSuccessfulAggregateSync();
    await testActiveProjectAdjustmentRemovalWaitsForSuccessfulAggregateSync();
    await testAdjustmentMutationRequiresExplicitServerSuccess();
    await testCompletedProjectAdjustmentRequiresAggregateSyncService();
    await testCompletedProjectAdjustmentRemovalUsesDedicatedMutation();
    testUpcomingDateAndIndustrialParkPresentationContract();
    testChartUpcomingDatePresentationContract();
    testConfirmedPlanRegressionContracts();
    testAuditRemainingIssueContracts();
    testAudit20260903RegressionContracts();
    await testScopedWorkItemSubscriptionAndInvalidDeepLinkBehavior();
    testDeadlineNavigationPreservesDraft();
    testCompletedDashboardChartLifecycleIsolation();
    testCompletedDashboardShowsOnlyProjectInformationAndResults();
    testCompletedWorkspaceRendersElevenProcedureResultColumns();
    testCompletedProjectQuickCreateUsesExistingCreationFlow();
    await testCompletedMatrixSkipsArchivedDirectReads();
    await testProjectResultPortfolioAsyncSafety();
    await testProjectAcceptanceResultRequestOrdering();
    await testProjectActivityLogAsyncSafety();
    testProjectReportBehavior();
    testDashboardProgressCellNavigationBehavior();
    testSelectProjectIdNormalizationBehavior();
    await testSharePointOnlyDocumentSubmissionBehavior();
    await testWorkItemUnassignmentBehavior();
    await testWorkItemReassignmentBehavior();
    await testCustomWorkItemAssigneeOptionsRefreshAfterAsyncLoad();
    await testCustomWorkItemCreationAssignmentAndFailureBehavior();
    await testBatchAssignmentFailureBehavior();
    await testBatchAssignmentUsesBulkRpc();
    await testAmendmentAssignmentUsesScopedItemKey();
    await testStandardCheckInUploadsSelectedFile();
    testActualCompletionDateDrivesDeadlineVariance();
    testProjectWorkItemRevisionHistoryShowsCompletionTiming();
    testCheckInNoteTemplateSelectionBehavior();
    testReopenReasonTemplateSelectionBehavior();
    testReopenReasonTemplatePresentationContract();
    testLinkedWorkItemPresentationContract();
    testLinkedWorkItemDeadlineFollowsSourceProcedure();
    testLinkedWorkItemScheduleModeUsesBackendContract();
    testLinkedWorkItemDeadlineUsesSourceActualCompletionDate();
    testLinkedWorkItemSelectionUsesCatalogMetadata();
    testLegacyFireSafetySnapshotReceivesNewCanonicalItems();
    testUnifiedDateFormatting();
    testLegacySchedulePayloadDatesNormalizeToIso();
    testCheckInFileTotalLimitDoesNotAffectDocuments();
    testCheckInSharePointRowsRenumbering();
    await testChecklistCommentPersistenceBehavior();
    await testChecklistCommentModalFailureBehavior();
    await testActiveProjectDeleteUsesDedicatedMutationWithoutAggregateFlush();
    testDeletedProjectsPurgeBehavior();
    await testPermanentDeleteReauthenticationAndErrorReset();
    testProjectWorkflowTargetLocaleBehavior();
    testProjectScheduleTargetLocaleBehavior();
    testProjectScheduleComparesOnlyBaselineAndLatestRevision();
    await testIndustrialZoneCatalogSelectionBehavior();
    console.log('Project overview workflow contracts and projection behavior passed.');
}

run().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
