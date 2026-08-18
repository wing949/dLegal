"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");

const app = fs.readFileSync("app.html", "utf8") + fs.readFileSync("assets/js/internal-data.js", "utf8");
const internalData = fs.readFileSync("assets/js/internal-data.js", "utf8");
const firebaseSync = fs.readFileSync("assets/js/firebase-sync.js", "utf8");
const admin = fs.readFileSync("admin-users.html", "utf8");
const adminClient = fs.readFileSync("assets/js/admin-users.js", "utf8");
const internalCss = fs.readFileSync("assets/css/90-internal-directory.css", "utf8");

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

assert.match(internalData, /class="internal-industrial-zone-card[^"]*"[^>]*data-industrial-zone-action="edit"/, "Thẻ KCN/CCN phải có action edit trực tiếp khi click thẻ.");
assert.match(internalData, /class="internal-industrial-zone-card[^"]*"[^>]*role="button"/, "Thẻ KCN/CCN phải có role button để tương tác.");
assert.doesNotMatch(internalData, /data-industrial-zone-action="status"/, "Thẻ KCN/CCN không bố trí nút ẩn/duyệt ở chân thẻ bên ngoài.");
assert.match(internalCss, /\.internal-industrial-zone-card\s*\{[\s\S]*?gap:\s*0;[\s\S]*?padding:\s*var\(--space-2\)\s+var\(--space-3\);/, "Thẻ KCN/CCN phải dùng nhịp compact theo token giao diện.");
assert.doesNotMatch(internalCss, /\.internal-industrial-zone-card\s*\{[\s\S]*?min-height:\s*310px;/, "Thẻ KCN/CCN không được bị ép chiều cao tối thiểu lớn hơn thẻ Đối tác.");
assert.doesNotMatch(internalCss, /\.internal-industrial-zone-card__section\s*\{[^}]*flex:\s*1\s+1\s+auto;/, "Các section KCN/CCN không được kéo giãn để tạo khoảng trống dọc thừa.");
assert.match(internalData, /internal-industrial-zone-card__section-label[^>]*>LIÊN KẾT SHAREPOINT \(\$\{categoryLinks\.length\}\)<\/span>/, "Tên nhóm liên kết phải ngắn gọn và đúng nội dung.");
assert.match(internalData, /fa-solid fa-link[\s\S]*?internal-industrial-zone-card__section-label[^>]*>LIÊN KẾT SHAREPOINT/, "Nhóm liên kết SharePoint phải có icon link đứng trước nhãn.");
assert.match(internalData, /internal-industrial-zone-card__section-label[^>]*>TỆP ĐÍNH KÈM \(\$\{regulations\.length\}\)<\/span>/, "Tên nhóm tệp phải ngắn gọn và đúng nội dung.");
assert.doesNotMatch(internalData, /internal-industrial-zone-card__head-summary/, "Thông tin tệp và liên kết không được nằm ở phần đầu thẻ.");
assert.match(internalData, /class="internal-industrial-zone-card__section-total"[^>]*>Tổng cộng \$\{categoryLinks\.length\}</, "Hàng liên kết phải có prefix Tổng cộng.");
assert.match(internalData, /class="internal-industrial-zone-card__section-total"[^>]*>Tổng cộng \$\{regulations\.length\}</, "Hàng tệp phải có prefix Tổng cộng.");
assert.doesNotMatch(internalData, /class="internal-industrial-zone-status"/, "Trạng thái không được hiển thị bằng badge riêng ở đầu thẻ.");
assert.doesNotMatch(internalData, /internal-industrial-zone-card__summary-item--status/, "Chữ trạng thái không được hiển thị trong thẻ.");
assert.match(internalCss, /\.internal-industrial-zone-card__section\s*\{[^}]*border-bottom:/, "Các vùng nội dung phải giữ line phân cách.");
assert.match(internalCss, /\.internal-industrial-zone-card__section:not\(:last-child\)\s*\{[^}]*padding-bottom:\s*var\(--space-1\);/, "Vùng SharePoint phải có khoảng đệm trước line phân cách.");
assert.match(internalCss, /\.internal-industrial-zone-card__section:last-child\s*\{[^}]*border-bottom:\s*0;/, "Chỉ line dưới cùng của thẻ được bỏ.");

console.log("Internal industrial-zone UI contract checks passed.");
