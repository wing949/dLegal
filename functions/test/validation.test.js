"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  normalizeEmail,
  normalizeDisplayName,
  normalizeInitialPassword,
  normalizeImportRows,
} = require("../src/validation");

test("chỉ chấp nhận đúng hai miền email công ty", () => {
  assert.equal(normalizeEmail("  USER@DACVN.COM.VN "), "user@dacvn.com.vn");
  assert.equal(normalizeEmail("user@dinco.com.vn"), "user@dinco.com.vn");
  assert.throws(() => normalizeEmail("user@sub.dacvn.com.vn"), { code: "permission-denied" });
  assert.throws(() => normalizeEmail("user@gmail.com"), { code: "permission-denied" });
  assert.throws(() => normalizeEmail("user@dacvn.com.vn.evil.test"), { code: "permission-denied" });
});

test("chuẩn hóa họ tên nhưng giữ nguyên tiếng Việt", () => {
  assert.equal(normalizeDisplayName("  Nguyễn   Văn  An  "), "Nguyễn Văn An");
});

test("mật khẩu khởi tạo phải theo đúng chính sách và không bị biến đổi", () => {
  const password = "KhoiTao@2026";
  assert.equal(normalizeInitialPassword(password), password);
  assert.throws(() => normalizeInitialPassword("ngan@2026"), { code: "invalid-argument" });
  assert.throws(() => normalizeInitialPassword("Khongcoso@abc"), { code: "invalid-argument" });
  assert.throws(() => normalizeInitialPassword("KhoiTao202612"), { code: "invalid-argument" });
});

test("import từ chối email lặp và vai trò ngoài danh sách", () => {
  assert.throws(
    () => normalizeImportRows([
      { email: "a@dacvn.com.vn", displayName: "A", role: "viewer" },
      { email: "A@DACVN.COM.VN", displayName: "B", role: "editor" },
    ]),
    { code: "invalid-argument" },
  );
  assert.throws(
    () => normalizeImportRows([
      { email: "a@dacvn.com.vn", displayName: "A", role: "superadmin" },
    ]),
    { code: "invalid-argument" },
  );
});
