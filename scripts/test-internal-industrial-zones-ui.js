"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");

const app = fs.readFileSync("app.html", "utf8") + fs.readFileSync("assets/js/internal-data.js", "utf8");
const internalData = fs.readFileSync("assets/js/internal-data.js", "utf8");
const firebaseSync = fs.readFileSync("assets/js/firebase-sync.js", "utf8");
const admin = fs.readFileSync("admin-users.html", "utf8");
const adminClient = fs.readFileSync("assets/js/admin-users.js", "utf8");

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

console.log("Internal industrial-zone UI contract checks passed.");
