"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");

const app = fs.readFileSync("app.html", "utf8") + fs.readFileSync("assets/js/internal-data.js", "utf8");
const internalData = fs.readFileSync("assets/js/internal-data.js", "utf8");
const firebaseSync = fs.readFileSync("assets/js/firebase-sync.js", "utf8");
const admin = fs.readFileSync("admin-users.html", "utf8");
const adminClient = fs.readFileSync("assets/js/admin-users.js", "utf8");
const internalCss = fs.readFileSync("assets/css/90-internal-directory.css", "utf8");
const tracker = fs.readFileSync("assets/js/tracker.js", "utf8");

assert.match(app, /id="internalIndustrialZonesTab"/, "Dữ liệu nội bộ phải có tab KCN/CCN.");
assert.match(internalData, /data-internal-view="industrial-zones"/, "Tab KCN/CCN phải nằm trong bộ tab Dữ liệu nội bộ.");
assert.match(internalData, /listIndustrialZones/, "Dữ liệu nội bộ phải tải danh mục KCN/CCN qua client store.");
assert.match(internalData, /Quy định quản lý KCN\/CCN/, "Mỗi KCN/CCN phải có vùng tài liệu Quy định quản lý.");
assert.match(internalData, /uploadSharedResource/, "Quy định quản lý phải dùng luồng tải tài liệu dùng chung có xác nhận.");
assert.match(internalData, /industrialZoneRegulationResources/, "Tài liệu phải được lọc theo đúng KCN/CCN, không trộn với biểu mẫu chung.");
assert.match(firebaseSync, /async function saveIndustrialZone\(/, "Client store phải có luồng lưu KCN/CCN.");
assert.match(firebaseSync, /async function setIndustrialZoneStatus\(/, "Client store phải có luồng duyệt/ẩn KCN/CCN.");
assert.doesNotMatch(admin, /id="industrialZoneAdminTab"/, "Danh mục KCN/CCN không được còn là tab riêng trong Quản trị hệ thống.");
assert.doesNotMatch(adminClient, /industrialZone/i, "Client Quản trị hệ thống không được còn mã quản lý KCN/CCN cũ.");
assert.match(internalData, /type: 'Quy định quản lý KCN\/CCN'/, "Tệp quy định phải được ghi nhận với loại tài liệu riêng.");
assert.match(firebaseSync, /MASTER_DATA_MANAGE/, "Các thao tác danh mục phải kiểm tra quyền master_data.manage.");
assert.match(internalData, /id="internalIndustrialZoneLifecycleBtn"/, "Drawer KCN\/CCN phải có nút Ẩn\/Khôi phục dùng chung.");
assert.match(internalData, /function toggleInternalIndustrialZoneVisibility\(/, "Drawer phải có luồng đổi trạng thái Ẩn\/Khôi phục KCN\/CCN.");
assert.match(internalData, /setIndustrialZoneStatus\(\{[\s\S]*?expectedRevision[\s\S]*?status:\s*nextStatus/, "Ẩn\/Khôi phục KCN\/CCN phải dùng API trạng thái với khóa revision.");
assert.match(internalData, /hasInternalIndustrialZonePermission\('master_data\.manage'\)/, "Chỉ người có quyền master_data.manage mới được thấy và dùng nút vòng đời KCN\/CCN.");
assert.match(tracker, /industrialZoneCatalog\s*=\s*\(Array\.isArray\(result\?\.zones\)[\s\S]*?\.filter\(zone\s*=>\s*String\(zone\?\.status\s*\|\|\s*'approved'\)\s*===\s*'approved'\)/, "KCN\/CCN đã ẩn không được xuất hiện trong gợi ý tạo dự án mới.");

assert.match(internalData, /id="internalIndustrialZoneProvince"/, "Drawer KCN/CCN phải có trường chọn Tỉnh/thành.");
assert.match(internalData, /<select[^>]*id="internalIndustrialZoneProvince"/, "Tỉnh/thành phải là dropdown select có sẵn.");
assert.match(internalData, /id="internalIndustrialZoneProvinceFilter"/, "Danh mục KCN/CCN phải có bộ lọc theo tỉnh/thành.");
assert.doesNotMatch(internalData, /id="internalIndustrialZoneStatusFilter"/, "Danh mục KCN/CCN không cần bộ lọc trạng thái riêng.");
assert.match(internalData, /function renderInternalIndustrialZoneProvinceFilter\(/, "Bộ lọc tỉnh/thành phải được sinh theo dữ liệu đang tải.");
assert.match(internalData, /Tên KCN\/\s*CCN/, "Drawer KCN/CCN phải có nhãn Tên KCN/ CCN.");
assert.match(internalData, /internalIndustrialZoneRegulationUrl/, "Mục Quy định quản lý phải có ô nhập link SharePoint riêng.");
assert.match(internalData, /internalIndustrialZonePlanningMapUrl/, "Mục Bản đồ QH 1/2000 phải có ô nhập link SharePoint riêng.");
assert.match(internalData, /internalIndustrialZoneAddDocBtn/, "Drawer phải có nút + Thêm hồ sơ để người dùng thêm hồ sơ khác.");
assert.match(internalData, /internalIndustrialZoneCustomDocsContainer/, "Drawer phải có container chứa hồ sơ tùy chỉnh.");
assert.match(internalData, /createInternalIndustrialZoneCustomDocItem/, "Drawer phải có hàm tạo dòng hồ sơ bổ sung động.");
assert.match(internalData, /syncInternalIndustrialZoneCategoryUrlButton/, "Drawer phải có hàm đồng bộ nút mở link SharePoint trực tiếp.");
assert.match(internalData, /class="iz-form-grid"/, "Tên KCN/CCN và Tỉnh/thành phải được nhóm trên cùng một hàng.");
assert.match(internalData, /class="iz-document-controls"/, "Link SharePoint và chọn tệp phải được gom vào một hàng điều khiển gọn.");
assert.match(internalData, /class="iz-file-input-control"/, "Bộ chọn tệp KCN/CCN phải dùng control tải tệp đồng bộ với ứng dụng.");
assert.match(internalData, /function syncInternalIndustrialZoneFileControl\(/, "Tên tệp đã chọn phải được đồng bộ ngay trên control tải tệp.");
assert.match(internalCss, /\.internal-iz-drawer \.iz-document-controls\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)\s+auto;/, "Hàng điều khiển hồ sơ phải ưu tiên ô link co giãn và giữ control chọn tệp gọn.");
assert.match(internalCss, /\.internal-iz-drawer \.iz-file-input-control\s*\{[\s\S]*?border:\s*1px dashed/, "Control chọn tệp phải dùng style viền nét đứt đồng bộ DLegal.");
assert.match(internalCss, /\.internal-iz-drawer__form\s*\{[\s\S]*?gap:\s*var\(--space-2\);/, "Drawer KCN/CCN phải dùng nhịp dọc gọn giữa các vùng nội dung.");
assert.match(internalCss, /\.internal-iz-drawer \.iz-doc-list\s*\{[\s\S]*?gap:\s*var\(--space-2\);/, "Các hồ sơ quy hoạch phải dùng khoảng cách gọn, không tạo khoảng trống dọc dư thừa.");
assert.match(internalCss, /\.internal-iz-drawer \.iz-related-section\s*\{[\s\S]*?gap:\s*var\(--space-1\);[\s\S]*?padding:\s*var\(--space-2\)\s+0;/, "Các vùng thông tin liên quan phải có line và khoảng đệm gọn, đồng đều.");
assert.match(internalData, /id="internalIndustrialZoneRelatedContent"/, "Drawer phải có vùng hiển thị thông tin liên quan của KCN/CCN.");
assert.match(internalData, /function getInternalIndustrialZoneLinkedProjects\(/, "Drawer phải xác định danh sách dự án liên kết từ dữ liệu hiện hữu.");
assert.match(internalData, /function getInternalIndustrialZoneSharePointLinks\(/, "Liên kết SharePoint của thẻ và drawer phải dùng cùng nguồn dữ liệu.");
assert.match(internalData, /Dự án liên kết[\s\S]*?Liên kết SharePoint[\s\S]*?Tệp đính kèm/, "Drawer phải lần lượt hiển thị dự án, SharePoint và tệp đính kèm.");
assert.match(internalCss, /\.internal-iz-drawer \.iz-form-grid\s*\{[\s\S]*?grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/, "Hai trường nhận diện KCN/CCN phải có hai cột cân bằng.");
assert.match(internalCss, /\.internal-iz-drawer \.iz-related-section\s*\{[\s\S]*?border-top:\s*1px solid var\(--panel-border\)/, "Các danh sách liên quan phải dùng line phân định cùng hệ giao diện.");

const relatedHelpersStart = internalData.indexOf('function getInternalIndustrialZoneSharePointLinks');
const relatedHelpersEnd = internalData.indexOf('function findInternalIndustrialZoneResource');
assert.ok(relatedHelpersStart >= 0 && relatedHelpersEnd > relatedHelpersStart, "Phải trích xuất được helper dữ liệu liên quan để kiểm thử.");
const relatedHelperSource = internalData.slice(relatedHelpersStart, relatedHelpersEnd)
    + '\nreturn { getInternalIndustrialZoneSharePointLinks, getInternalIndustrialZoneLinkedProjects };';
const createRelatedHelpers = new Function('normalizeInternalSearch', 'projects', 'window', relatedHelperSource);
const relatedProjects = [
    { id: 'project-1', code: 'DA-02', industrialZoneId: 'zone-1', industrialPark: 'Tên cũ', province: 'Thành phố Đà Nẵng' },
    { id: 'project-2', code: 'DA-01', industrialPark: 'KCN Mẫu', province: 'Thành phố Đà Nẵng' },
    { id: 'project-3', code: 'DA-03', industrialPark: 'KCN Mẫu', province: 'Tỉnh Quảng Ngãi' },
    { id: 'project-4', code: 'DA-04', industrialZoneId: 'zone-other', industrialPark: 'KCN Mẫu', province: 'Thành phố Đà Nẵng' }
];
const normalizeSearch = value => String(value || '').trim().toLocaleLowerCase('vi');
const relatedHelpers = createRelatedHelpers(normalizeSearch, relatedProjects, {});
const relatedZone = {
    id: 'zone-1',
    name: 'KCN Mẫu',
    aliases: ['Tên cũ'],
    province: 'Thành phố Đà Nẵng',
    regulationUrl: 'https://sharepoint.example/regulation',
    customDocuments: [{ title: 'Bản đồ quy hoạch', sharepointUrl: 'https://sharepoint.example/map' }]
};
assert.deepEqual(
    relatedHelpers.getInternalIndustrialZoneLinkedProjects(relatedZone).map(project => project.id),
    ['project-2', 'project-1'],
    "Danh sách dự án drawer phải gồm dự án gắn ID và dữ liệu cũ khớp tên/tỉnh, theo thứ tự mã dự án."
);
assert.deepEqual(
    relatedHelpers.getInternalIndustrialZoneSharePointLinks(relatedZone).map(link => link.label),
    ['Quy định quản lý', 'Bản đồ quy hoạch'],
    "Danh sách SharePoint drawer phải dùng cả link chuẩn và hồ sơ tùy chỉnh."
);

assert.match(internalData, /class="internal-industrial-zone-card[^"]*"[^>]*data-industrial-zone-action="edit"/, "Thẻ KCN/CCN phải có action edit trực tiếp khi click thẻ.");
assert.match(internalData, /class="internal-industrial-zone-card[^"]*"[^>]*role="button"/, "Thẻ KCN/CCN phải có role button để tương tác.");
assert.doesNotMatch(internalData, /data-industrial-zone-action="status"/, "Thẻ KCN/CCN không bố trí nút ẩn/duyệt ở chân thẻ bên ngoài.");
assert.match(internalCss, /\.internal-industrial-zone-card\s*\{[\s\S]*?min-height:\s*175px;/, "Thẻ KCN/CCN phải có chiều cao tối thiểu 175px (tăng 20% theo yêu cầu).");
assert.doesNotMatch(internalCss, /\.internal-industrial-zone-card\s*\{[\s\S]*?min-height:\s*310px;/, "Thẻ KCN/CCN không được bị ép chiều cao tối thiểu lớn hơn thẻ Đối tác.");
assert.doesNotMatch(internalCss, /\.internal-industrial-zone-card__section\s*\{[^}]*flex:\s*1\s+1\s+auto;/, "Các section KCN/CCN không được kéo giãn để tạo khoảng trống dọc thừa.");
assert.match(internalData, /internal-industrial-zone-card__section-label[^>]*>LK SHAREPOINT \(\$\{categoryLinks\.length\}\)<\/span>/, "Tên nhóm liên kết phải viết tắt LK SHAREPOINT.");
assert.match(internalData, /fa-solid fa-link[\s\S]*?internal-industrial-zone-card__section-label[^>]*>LK SHAREPOINT/, "Nhóm liên kết SharePoint phải có icon link đứng trước nhãn.");
assert.match(internalData, /internal-industrial-zone-card__section-label[^>]*>TỆP ĐÍNH KÈM \(\$\{regulations\.length\}\)<\/span>/, "Tên nhóm tệp phải ngắn gọn và đúng nội dung.");
assert.doesNotMatch(internalData, /internal-industrial-zone-card__head-summary/, "Thông tin tệp và liên kết không được nằm ở phần đầu thẻ.");
assert.doesNotMatch(internalData, /internal-industrial-zone-card__section-total/, "Không hiển thị phần Tổng cộng riêng trong hàng nội dung.");
assert.match(internalCss, /\.internal-industrial-zones__grid\s*\{[^}]*grid-template-columns:\s*repeat\(4,\s*minmax\(0,\s*1fr\)\);/, "Desktop phải hiển thị bốn thẻ KCN/CCN trên một hàng.");
assert.doesNotMatch(internalData, /class="internal-industrial-zone-status"/, "Trạng thái không được hiển thị bằng badge riêng ở đầu thẻ.");
assert.doesNotMatch(internalData, /internal-industrial-zone-card__summary-item--status/, "Chữ trạng thái không được hiển thị trong thẻ.");
assert.match(internalCss, /\.internal-industrial-zone-card__section\s*\{[^}]*border-bottom:/, "Các vùng nội dung phải giữ line phân cách.");
assert.match(internalCss, /\.internal-industrial-zone-card__section\s*\{[^}]*padding:\s*var\(--space-1\)\s+0;/, "Các vùng nội dung phải có khoảng đệm đều trên và dưới.");
assert.match(internalCss, /\.internal-industrial-zone-card__section:last-child\s*\{[^}]*border-bottom:\s*0;/, "Chỉ line dưới cùng của thẻ được bỏ.");

console.log("Internal industrial-zone UI contract checks passed.");
