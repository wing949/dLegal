"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync("assets/js/i18n.js", "utf8");
const appCatalogSource = fs.readFileSync("assets/js/i18n-app-catalog.js", "utf8");
const roadmapCatalogSource = fs.readFileSync("assets/js/i18n-roadmap-catalog.js", "utf8");
const projectWorkflowCatalogSource = fs.readFileSync("assets/js/i18n-project-workflow-catalog.js", "utf8");
const governanceCatalogSource = fs.readFileSync("assets/js/i18n-governance-catalog.js", "utf8");
const adminCatalogSource = fs.readFileSync("assets/js/i18n-admin-catalog.js", "utf8");
const adminUsersSource = fs.readFileSync("assets/js/admin-users.js", "utf8");
const storage = new Map();
const window = {
  localStorage: {
    getItem: key => storage.get(key) || null,
    setItem: (key, value) => storage.set(key, String(value)),
  },
  Intl,
  Date,
};
vm.runInNewContext(source, { window }, { filename: "assets/js/i18n.js" });
vm.runInNewContext(appCatalogSource, { window }, { filename: "assets/js/i18n-app-catalog.js" });
vm.runInNewContext(roadmapCatalogSource, { window }, { filename: "assets/js/i18n-roadmap-catalog.js" });
vm.runInNewContext(projectWorkflowCatalogSource, { window }, { filename: "assets/js/i18n-project-workflow-catalog.js" });
vm.runInNewContext(governanceCatalogSource, { window }, { filename: "assets/js/i18n-governance-catalog.js" });
vm.runInNewContext(adminCatalogSource, { window }, { filename: "assets/js/i18n-admin-catalog.js" });

const i18n = window.DLegalI18n;
assert.equal(typeof i18n?.t, "function");
assert.equal(typeof i18n?.setLocale, "function");
assert.equal(typeof i18n?.getLocale, "function");
assert.equal(typeof i18n?.tForLocale, "function");
assert.equal(typeof i18n?.registerCatalog, "function");
assert.equal(typeof i18n?.registerTextCatalog, "function");
assert.equal(typeof i18n?.isManagedInterfaceText, "function");
assert.equal(i18n.getLocale(), "vi");

const referenceKeys = Object.keys(i18n.__catalog.vi).sort();
for (const locale of ["en", "zh-CN"]) {
  assert.deepEqual(Object.keys(i18n.__catalog[locale]).sort(), referenceKeys, `${locale} thiếu hoặc thừa key i18n.`);
}

const extensionKeys = Object.keys(i18n.__extensions.vi).sort();
for (const locale of ["en", "zh-CN"]) {
  assert.deepEqual(Object.keys(i18n.__extensions[locale]).sort(), extensionKeys, `${locale} thiếu hoặc thừa key i18n mở rộng.`);
}
assert.equal(i18n.tForLocale("en", "report.kicker"), "Project legal progress report");
assert.equal(i18n.tForLocale("zh-CN", "report.table.assignee"), "负责人");
assert.equal(i18n.tForLocale("en", "admin.members.stats.total"), "Total users");
assert.equal(i18n.tForLocale("en", "admin.members.status.active"), "Active");
assert.equal(i18n.tForLocale("en", "admin.members.email.verified"), "Verified");
assert.equal(i18n.tForLocale("en", "admin.members.lastSignIn.never"), "Never signed in");
assert.equal(i18n.tForLocale("en", "admin.members.resultCount", { count: 21 }), "21 users");
assert.equal(i18n.tForLocale("zh-CN", "admin.members.action.add"), "添加用户");

i18n.setLocale("en");
assert.equal(i18n.getLocale(), "en");
assert.equal(storage.get("dlegal:locale"), "en");
assert.equal(i18n.t("workflow.confirmCheckIn", { revision: "R2" }), "Confirm check-in R2");
assert.equal(i18n.t("workflow.checkInRevision", { revision: "R1" }), "Check-in R1", "Nút check-in phải dùng cùng nhãn cố định ở mọi ngôn ngữ, không thêm \"for\" hoặc \"thay\".");
assert.equal(i18n.t("library.pagination.summary", { start: 1, end: 12, total: 31 }), "1–12 / 31 documents", "Tóm tắt phân trang Thư viện phải dùng ngôn ngữ đích.");
assert.equal(i18n.t("library.pagination.previous"), "Previous", "Nút lùi trang Thư viện phải dùng ngôn ngữ đích.");
assert.equal(i18n.t("library.pagination.page", { page: 2, pageCount: 3 }), "Page 2/3", "Chỉ báo trang Thư viện phải dùng ngôn ngữ đích.");
assert.equal(i18n.t("library.pagination.next"), "Next", "Nút tiến trang Thư viện phải dùng ngôn ngữ đích.");
assert.equal(i18n.t("library.title"), "Project legal document library", "Tiêu đề Thư viện phải dùng ngôn ngữ đích.");
assert.equal(i18n.t("library.allFields"), "All fields", "Bộ lọc lĩnh vực Thư viện phải dùng ngôn ngữ đích.");
assert.equal(i18n.t("library.column.number"), "Number", "Tiêu đề cột Thư viện phải dùng ngôn ngữ đích.");
assert.equal(i18n.t("library.mobile.openDocument"), "Open document", "Nút mở văn bản trên mobile phải dùng ngôn ngữ đích.");
assert.equal(i18n.translateText("Check-in"), "Check-in", "Nhãn Check-in dạng text node cũng phải giữ gạch nối.");
assert.equal(i18n.t("projectWorkflow.action.updateRevision", { revision: "R1" }), "Update R1", "Nút cập nhật revision phải dùng ngôn ngữ đích.");
assert.equal(i18n.t("projectWorkflow.action.recordResult"), "Record result", "Nút ghi kết quả phải dùng ngôn ngữ đích.");
assert.equal(i18n.t("projectWorkflow.action.viewResult"), "View result", "Nút xem kết quả phải dùng ngôn ngữ đích.");
assert.equal(i18n.t("projectWorkflow.recordCount", { count: 13 }), "13 records", "Số hồ sơ động phải dùng mẫu i18n thay vì ghép chuỗi tiếng Việt.");
assert.equal(i18n.t("projectWorkflow.resultCount", { count: 0 }), "0 results", "Số kết quả động phải dùng mẫu i18n thay vì ghép chuỗi tiếng Việt.");
assert.equal(i18n.t("projectWorkflow.assignedWorkItems", { assigned: 0, total: 12 }), "Assigned 0/12 work items", "Tóm tắt đầu việc được giao phải dịch cả phần câu cố định.");
assert.equal(i18n.t("projectWorkflow.eventCount", { count: 2 }), "2 events", "Số sự kiện audit phải dùng mẫu i18n.");
assert.equal(i18n.t("projectWorkflow.plan.forecastAdjustment", { days: 3, name: "Initial plan" }), "The current forecast is 3 working days late compared with Initial plan.", "Thông báo đề xuất lịch có số liệu động phải dùng mẫu i18n.");
assert.equal(i18n.t("projectWorkflow.plan.versionOriginal"), "Original plan", "Nhãn phiên bản lịch phải dùng ngôn ngữ đích.");
assert.equal(i18n.t("projectWorkflow.plan.actualInProgress"), "In progress", "Trạng thái thực tế trong lịch phải dùng ngôn ngữ đích.");
assert.equal(i18n.t("projectWorkflow.plan.workingDays", { count: 15 }), "15 working days", "Đơn vị ngày làm việc phải dùng mẫu i18n.");
assert.equal(i18n.t("projectWorkflow.plan.saveInitial"), "Save original plan", "Nút lưu kế hoạch gốc phải dùng ngôn ngữ đích.");
assert.equal(i18n.translateText("Chờ xử lý"), "Pending", "Badge trạng thái thủ tục phải được dịch sau khi render.");
assert.equal(i18n.translateText("Hoàn thành (100%)"), "Completed (100%)", "Nhãn chú giải tiến độ hoàn thành phải dùng ngôn ngữ đích.");
assert.equal(i18n.translateText("Các bước pháp lý"), "Legal procedures", "Tiêu đề sidebar thủ tục phải được dịch sau khi render.");
assert.equal(i18n.translateText("Lịch sử kế hoạch & thực tế"), "Plan & actual history", "Tiêu đề lịch sử kế hoạch phải được dịch sau khi render.");
assert.equal(i18n.translateText("Kết quả thủ tục"), "Procedure results", "Tiêu đề tổng hợp kết quả phải được dịch sau khi render.");
assert.equal(i18n.translateText("Thực tế hoàn thành"), "Actual completion", "Cột thực tế trong lịch phải được dịch sau khi render.");
assert.equal(
  i18n.translateText("  Quy trình đầu\n    tư  "),
  "  Investment workflow  ",
  "Nhãn UI được chèn qua template có xuống dòng phải vẫn khớp catalog ngôn ngữ.",
);
assert.equal(i18n.translateText("Khởi tạo dự án mới"), "Create new project");
assert.equal(i18n.translateText("Tự động nếu để trống"), "Auto-generate if blank");
assert.equal(i18n.translateText("Giấy tờ pháp lý của Chủ đầu tư"), "Investor legal documents");
assert.equal(i18n.translateText("Chuẩn bị đầu tư"), "Project preparation");
assert.equal(i18n.translateText("Đấu nối hạ tầng"), "Infrastructure connection");
assert.equal(i18n.translateText("Đấu nối hạ tầng kỹ thuật"), "Technical infrastructure connection");
assert.equal(i18n.translateText("Quy hoạch dự án 1/500"), "Project planning 1/500");
assert.equal(i18n.translateText("Quy hoạch tỷ lệ 1/500"), "1/500 Detailed planning");
assert.equal(i18n.translateText("Thẩm định thiết kế sau phê duyệt dự án"), "Appraisal of post-approval design");
assert.equal(i18n.translateText("Thẩm định thiết kế hệ thống PCCC"), "Fire protection system design appraisal");
assert.equal(i18n.translateText("Giấy phép xây dựng và Thông báo khởi công"), "Construction permit & commencement notice");
assert.equal(i18n.translateText("Giấy phép xây dựng/ Thông báo khởi công"), "Construction permit / Commencement notice");
assert.equal(i18n.translateText("Thi công, nghiệm thu, vận hành"), "Construction, acceptance & operation");
assert.equal(i18n.translateText("Quy trình pháp lý đầu tư dự án xây dựng công nghiệp"), "Industrial investment project legal workflow");
assert.equal(i18n.translateText("Dashboard cá nhân"), "Personal dashboard");
assert.equal(i18n.translateText("Đã đồng bộ"), "Synced");
assert.equal(i18n.translateText("Đã hoàn thành"), "Completed");
assert.equal(i18n.translateText("Cần tiếp tục theo dõi"), "Needs follow-up");
assert.equal(i18n.translateText("Mở đầu việc"), "Open work item");
assert.equal(i18n.t("myWork.step", { step: 1 }), "Step 1");
assert.equal(i18n.t("myWork.participation", { projects: 1, procedures: 2 }), "Involved in 1 project(s) · 2 procedures");
assert.equal(i18n.t("myWork.itemCount", { visible: 2, total: 2 }), "2/2 work items");
assert.equal(i18n.t("myWork.daysRemaining", { days: 10 }), "10 days remaining");
assert.equal(i18n.t("schedule.daysRemaining", { days: 10 }), "10 days remaining");
assert.equal(i18n.t("schedule.dueSoon", { days: 2 }), "Due soon · 2 days remaining");
assert.equal(i18n.translateText("Chọn tệp"), "Choose file");
assert.equal(i18n.translateText("Tìm kiếm dự án, thủ tục, văn bản…"), "Search projects, procedures, documents…");
assert.equal(i18n.translateText("Tìm kiếm dự án, thủ tục, văn bản"), "Search projects, procedures, documents");
assert.equal(i18n.translateText("Nhóm B"), "Group B");
assert.equal(i18n.translateText("Cấp II"), "Level II");
assert.equal(i18n.translateText("Bước thủ tục"), "Procedure step");
assert.equal(i18n.translateText("Thao tác"), "Actions");
assert.equal(i18n.translateText("Trạng thái dự án"), "Project status");
assert.equal(i18n.translateText("Tình trạng"), "Status");
assert.equal(i18n.translateText("Việc cần xử lý"), "Required action");
assert.equal(i18n.translateText("Hạn xử lý"), "Due date");
assert.equal(i18n.translateText("Tất cả cấp công trình"), "All construction levels");
assert.equal(i18n.translateText("Hiển thị:"), "Display:");
assert.equal(i18n.translateText("Tuần"), "Week");
assert.equal(i18n.translateText("Tháng"), "Month");
assert.equal(i18n.translateText("Xem tất cả"), "View all");
assert.equal(i18n.translateText("Đấu nối"), "Infrastructure");
assert.equal(i18n.translateText("hạ tầng"), "connection");
assert.equal(i18n.translateText("Thẩm định BCNCKT"), "Feasibility review");
assert.equal(i18n.translateText("Thiết kế sau phê duyệt"), "Post-approval design");
assert.equal(i18n.translateText("Số ngày"), "Days");
assert.equal(i18n.translateText("Tình trạng pháp lý dự án"), "Project legal status");
assert.equal(i18n.translateText("Đang tải dữ liệu dự án"), "Loading project data");
assert.equal(i18n.translateText("STT"), "No.");
assert.equal(i18n.translateText("Tổng quan dạng biểu đồ"), "Chart overview");
assert.equal(i18n.translateText("Bộ lọc dự án"), "Project filters");
assert.equal(i18n.translateText("Chọn mức hiển thị timeline"), "Select timeline scale");
assert.equal(i18n.translateText("Mã dự án"), "Code");
assert.equal(i18n.translateText("Cấp công trình"), "Cons. level");
assert.equal(i18n.translateText("Hồ sơ quản lý chất lượng công trình"), "Construction quality management documents");
assert.equal(i18n.t("roadmap.stepOverview.9"), "Monitor construction, acceptance, as-built records and operation.");
assert.equal(i18n.t("roadmap.expandChildAria", { task: "Design review" }), "Expand child work items of Design review");
assert.equal(i18n.t("roadmap.workItemFallback"), "work item");
assert.equal(i18n.t("dashboard.itemCount", { count: 3 }), "3 items");
assert.equal(i18n.t("dashboard.overdueProjects", { count: 1 }), "Overdue projects: 1");
assert.equal(i18n.t("dashboard.procedureProgress", { done: 1, total: 3, status: "Overdue" }), "1/3 records · Overdue");
assert.equal(i18n.t("dashboard.bottleneckSummary", { count: 9 }), "9 bottlenecks need attention");
assert.equal(i18n.t("dashboard.assignedWorkItems", { assigned: 1, total: 3 }), "1/3 work items assigned");
assert.equal(i18n.t("dashboard.compactStep.5"), "Feasibility<br>review");
assert.equal(i18n.t("dashboard.compactStep.6"), "Post-approval<br>design");
assert.equal(i18n.t("revision.planned", { revision: "R1" }), "R1 planned");
assert.equal(i18n.getOverflowMode({ tagName: "BUTTON" }), "compact");
assert.equal(i18n.getOverflowMode({ tagName: "LABEL" }), "wrap", "Nhãn biểu mẫu dài phải xuống dòng thay vì che toàn bộ trường nhập.");
assert.equal(i18n.getOverflowMode({ tagName: "TH" }), "wrap");
assert.equal(i18n.isManagedInterfaceText("Project overview"), true, "Nhãn giao diện đã có catalog không được dịch động lần nữa.");
assert.equal(i18n.isManagedInterfaceText("Quy trình đầu\n tư"), true, "Nhãn UI có khoảng trắng template không được gửi sai sang dịch nội dung.");
assert.equal(i18n.isManagedInterfaceText("Nhà máy gia công dự án mới"), false, "Dữ liệu dự án biến động không thuộc catalog nhãn giao diện cố định.");
const lateAttributeInput = {
  dataset: {},
  attributes: { placeholder: "Ví dụ: 15.000 m²" },
  getAttribute(attribute) { return this.attributes[attribute] ?? null; },
  setAttribute(attribute, value) { this.attributes[attribute] = value; },
};
i18n.translateAttribute(lateAttributeInput, "placeholder");
assert.equal(lateAttributeInput.attributes.placeholder, "Example: 15,000 m²", "Thuộc tính được render muộn phải được dịch lại theo locale hiện hành.");
i18n.setLocale("zh-CN");
assert.equal(i18n.t("auth.login"), "登录");
assert.equal(i18n.t("workflow.checkInRevision", { revision: "R1" }), "Check-in R1", "Nhãn Check-in revision giữ thống nhất ở tiếng Trung.");
assert.equal(i18n.t("projectWorkflow.recordCount", { count: 13 }), "13 份资料", "Mẫu số hồ sơ phải có bản dịch tiếng Trung.");
assert.equal(i18n.setLocale("unsupported"), "vi");
assert.equal(i18n.t("role.moderator"), "Kiểm duyệt viên");

for (const file of ["app.html", "index.html", "auth-action.html", "admin-users.html", "404.html"]) {
  const html = fs.readFileSync(file, "utf8");
  assert.match(html, /data-language-switcher/, `${file} phải có bộ chọn ngôn ngữ.`);
  assert.match(html, /assets\/js\/i18n[.]js/, `${file} phải tải DLegalI18n.`);
  assert.doesNotMatch(html, /assets\/js\/content-translation[.]js/, `${file} không được tải dịch vụ dịch nội dung động.`);
}

const app = fs.readFileSync("app.html", "utf8");
const core = fs.readFileSync("assets/js/core.js", "utf8");
const tracker = fs.readFileSync("assets/js/tracker.js", "utf8");
const baseCss = fs.readFileSync("assets/css/00-base.css", "utf8");
const mobileCss = fs.readFileSync("assets/css/60-mobile.css", "utf8");
assert.match(app, /dlegal-language-switcher--app/, "Ứng dụng phải dùng bộ chọn ngôn ngữ toàn cục.");
assert.match(app, /i18n-app-catalog[.]js/, "Ứng dụng phải tải catalog giao diện riêng.");
assert.match(app, /i18n-app-catalog[.]js\?v=(?:202608(?:18-(?:06|07|08)|22-01|25-01|27-0[1-9])|20260904-02)/, "Bản dịch catalog mới phải có URL phiên bản mới để không bị trình duyệt giữ bản cũ.");
assert.match(app, /data-i18n="library[.]title"/, "Tiêu đề Thư viện phải liên kết catalog ngôn ngữ.");
assert.match(app, /data-i18n-placeholder="library[.]searchPlaceholder"/, "Ô tìm kiếm Thư viện phải dùng placeholder theo ngôn ngữ.");
assert.match(app, /data-i18n="library[.]column[.]number"/, "Các cột cố định của Thư viện phải liên kết catalog ngôn ngữ.");
assert.match(app, /i18n-roadmap-catalog[.]js/, "Ứng dụng phải tải catalog tĩnh cho nội dung Quy trình đầu tư và đầu việc chuẩn.");
assert.match(app, /i18n-roadmap-catalog[.]js/, "Ứng dụng phải tải catalog tĩnh cho nội dung Quy trình đầu tư và đầu việc chuẩn.");
assert.match(app, /i18n-project-workflow-catalog[.]js/, "Ứng dụng phải tải catalog riêng cho chi tiết dự án và đầu việc.");
assert.match(core, /addEventListener\('dlegal:locale-change'/, "Đổi ngôn ngữ phải dựng lại tab đang mở để nội suy nhãn cố định trong template JavaScript.");
for (const renderer of ["showProjectDashboard", "runSimulation", "renderLibrary", "renderInternalData"]) {
  assert.match(core, new RegExp(`${renderer}\\(`), `Đổi ngôn ngữ phải làm mới ${renderer} khi tab tương ứng đang mở.`);
}
assert.match(tracker, /dashboard[.]procedureProgress/, "Chuỗi tiến độ có số liệu động phải dùng mẫu dịch cố định.");
assert.match(tracker, /dashboard[.]bottleneckSummary/, "Tóm tắt điểm nghẽn phải dùng một mẫu dịch cố định.");
assert.match(tracker, /formatProjectWorkflowMonthShort/, "Tháng trong tile lịch phải theo locale đang chọn.");
assert.match(tracker, /btn[.]title = projectWorkflowStaticText\(isChartMode/, "Nút đổi dạng Tổng quan phải dịch lại nhãn động theo locale hiện hành.");
assert.match(tracker, /dashboard[.]compactStep/, "Tên thủ tục rút gọn trong Dashboard phải là nhãn tĩnh theo ngôn ngữ.");
const admin = fs.readFileSync("admin-users.html", "utf8");
assert.match(admin, /i18n-governance-catalog[.]js/, "Quản trị phải tải catalog governance tách riêng.");
assert.match(admin, /i18n-admin-catalog[.]js[?]v=20260827-01/, "Quản trị phải tải bản mới của catalog riêng cho giao diện người dùng.");
assert.match(admin, /admin-users-entry[.]mjs[?]v=20260827-01/, "Quản trị phải làm mới module entry khi thay đổi module con.");
assert.match(adminCatalogSource, /admin[.]schedule[.]column[.]duration/, "Catalog Admin phải dịch tiêu đề cột Mẫu tiến độ.");
assert.match(adminCatalogSource, /admin[.]schedule[.]dragHint/, "Catalog Admin phải dịch hướng dẫn kéo Gantt.");
for (const key of [
  'engineUnavailable', 'applicableStepAria', 'disabledStepAria', 'barTitle',
  'savedToast', 'appliedToast', 'deleteConfirm', 'deletedToast',
  'revisionName', 'revisionNamePlaceholder', 'revisionNameRangeError', 'revisionNameSaved',
  'reauthLabel', 'reauthPasswordPlaceholder', 'reauthSubmit', 'reauthBusy', 'reauthRequired'
]) {
  assert.match(adminCatalogSource, new RegExp(`admin[.]schedule[.]${key}`), `Catalog Admin thiếu nhãn động ${key}.`);
}
for (const key of ['reauthLabel', 'reauthPlaceholder', 'reauthHint', 'reauthRequired', 'reauthBusy']) {
  assert.match(adminCatalogSource, new RegExp(`admin[.]members[.]create[.]${key}`), `Catalog Admin thiếu nhãn xác thực thêm người dùng ${key}.`);
}
const scheduleRegion = adminUsersSource.slice(
  adminUsersSource.indexOf('function renderScheduleTemplatePreview'),
  adminUsersSource.indexOf('function normalizeRolePolicy'),
);
assert.doesNotMatch(scheduleRegion, /textContent\s*=\s*['"]Bộ máy Gantt chưa sẵn sàng[.]?['"]/, "Lỗi Gantt động phải dùng catalog i18n.");
assert.doesNotMatch(scheduleRegion, /showToast\(`Đã |window[.]confirm\('Xóa revision mẫu tiến độ/, "Thông báo thao tác revision Mẫu tiến độ phải dùng catalog i18n.");
assert.match(adminUsersSource, /staticText\(SCHEDULE_STEP_LABELS/, "Tên thủ tục chuẩn trong Mẫu tiến độ phải đi qua catalog giao diện.");
assert.match(adminUsersSource, /admin[.]schedule[.]barTitle/, "Tooltip thanh Gantt phải đi qua catalog giao diện.");
assert.match(adminUsersSource, /if \(scheduleTemplateLoaded\) renderScheduleTemplateEditor\(\)/, "Đổi ngôn ngữ phải dựng lại nội dung động của Mẫu tiến độ.");
const scheduleAxisSource = adminUsersSource.match(/function formatSchedulePreviewDate[\s\S]*?function buildSchedulePreviewTimeline/)?.[0] || '';
assert.doesNotMatch(scheduleAxisSource, /Intl[.]DateTimeFormat\('vi-VN'/, "Trục thời gian Admin không được khóa locale tiếng Việt.");
for (const key of ['customLimit', 'titleLengthError', 'durationRangeError', 'noPredecessorMove', 'lagRangeError', 'revisionNameRangeError']) {
  assert.match(adminUsersSource, new RegExp(`admin[.]schedule[.]${key}`), `Thông báo động ${key} phải đi qua catalog.`);
}
assert.match(admin, /data-i18n="admin[.]members[.]stats[.]total"/, "Thống kê người dùng phải dùng key i18n cố định.");
assert.match(admin, /data-i18n-placeholder="admin[.]members[.]searchPlaceholder"/, "Ô tìm kiếm người dùng phải dịch placeholder.");
const adminUsersClient = fs.readFileSync("assets/js/admin-users.js", "utf8");
assert.match(adminUsersClient, /admin[.]members[.]resultCount/, "Số lượng người dùng động phải dùng mẫu i18n.");
assert.match(adminUsersClient, /admin[.]members[.]lastSignIn[.]never/, "Trạng thái chưa đăng nhập phải dùng i18n.");
assert.match(adminUsersClient, /dlegal:locale-change[\s\S]*renderMembers/, "Đổi locale phải render lại danh sách người dùng động.");
assert.match(baseCss, /dlegal-language-switcher--app [^{]*\{[\s\S]*border-radius:\s*var\(--radius-pill\)/, "Nút ngôn ngữ ứng dụng phải là icon tròn.");
assert.match(mobileCss, /dlegal-language-switcher--app [^{]*\{[\s\S]*width:\s*38px/, "Nút ngôn ngữ mobile phải đồng bộ kích thước với nút giao diện cạnh nó.");
assert.match(source, /auth-not-found-page[\s\S]*notFound[.]title/, "Trang 404 phải có tiêu đề theo locale đang chọn.");

console.log("I18n contract tests passed.");
