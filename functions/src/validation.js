"use strict";

const {
  ALLOWED_DOMAINS,
  ROLES,
  MEMBER_STATUSES,
  LIMITS,
} = require("./constants");
const { fail } = require("./errors");

const EMAIL_LOCAL_PATTERN = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i;
const UID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

function asObject(value, fieldName = "data") {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail("invalid-argument", `${fieldName} không hợp lệ.`);
  }
  return value;
}

function normalizeEmail(value) {
  if (typeof value !== "string") {
    fail("invalid-argument", "Email không hợp lệ.");
  }
  const email = value.trim().toLowerCase().normalize("NFC");
  if (!email || email.length > LIMITS.email || email.includes("..")) {
    fail("invalid-argument", "Email không hợp lệ.");
  }
  const at = email.lastIndexOf("@");
  if (at <= 0 || at !== email.indexOf("@")) {
    fail("invalid-argument", "Email không hợp lệ.");
  }
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  if (!EMAIL_LOCAL_PATTERN.test(local) || !ALLOWED_DOMAINS.includes(domain)) {
    fail("permission-denied", "Email không nằm trong miền công ty được phép.");
  }
  return email;
}

function normalizeDisplayName(value) {
  if (typeof value !== "string") {
    fail("invalid-argument", "Họ tên không hợp lệ.");
  }
  const result = value.trim().replace(/\s+/g, " ").normalize("NFC");
  if (!result || result.length > LIMITS.displayName || /[\u0000-\u001F\u007F]/.test(result)) {
    fail("invalid-argument", `Họ tên phải có từ 1 đến ${LIMITS.displayName} ký tự.`);
  }
  return result;
}

function normalizeInitialPassword(value) {
  if (typeof value !== "string") {
    fail("invalid-argument", "Mật khẩu khởi tạo không hợp lệ.");
  }
  const password = value;
  const valid = password.length >= 12
    && password.length <= 128
    && /[a-z]/.test(password)
    && /[A-Z]/.test(password)
    && /[0-9]/.test(password)
    && /[^A-Za-z0-9]/.test(password)
    && !/[\u0000-\u001F\u007F]/.test(password);
  if (!valid) {
    fail(
      "invalid-argument",
      "Mật khẩu khởi tạo phải có 12–128 ký tự, gồm chữ thường, chữ hoa, số và ký tự đặc biệt.",
    );
  }
  return password;
}

function normalizeRole(value) {
  if (typeof value !== "string" || !ROLES.includes(value)) {
    fail("invalid-argument", "Vai trò không hợp lệ.");
  }
  return value;
}

function normalizeStatus(value) {
  if (typeof value !== "string" || !MEMBER_STATUSES.includes(value)) {
    fail("invalid-argument", "Trạng thái người dùng không hợp lệ.");
  }
  return value;
}

function normalizeTargetUid(value) {
  if (typeof value !== "string" || !UID_PATTERN.test(value)) {
    fail("invalid-argument", "Mã người dùng không hợp lệ.");
  }
  return value;
}

function normalizeReason(value, { required = true } = {}) {
  if ((value === undefined || value === null || value === "") && !required) {
    return null;
  }
  if (typeof value !== "string") {
    fail("invalid-argument", "Lý do không hợp lệ.");
  }
  const result = value.trim().replace(/\s+/g, " ").normalize("NFC");
  if (result.length < LIMITS.reasonMin || result.length > LIMITS.reasonMax) {
    fail(
      "invalid-argument",
      `Lý do phải có từ ${LIMITS.reasonMin} đến ${LIMITS.reasonMax} ký tự.`,
    );
  }
  return result;
}

function normalizeOptionalString(value, fieldName, maxLength) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") {
    fail("invalid-argument", `${fieldName} không hợp lệ.`);
  }
  const result = value.trim().normalize("NFC");
  if (!result || result.length > maxLength || /[\u0000-\u001F\u007F]/.test(result)) {
    fail("invalid-argument", `${fieldName} không hợp lệ.`);
  }
  return result;
}

function normalizeCursor(value) {
  if (value === undefined || value === null || value === "") return null;
  return normalizeEmail(value);
}

function normalizePageSize(value) {
  if (value === undefined || value === null) return 50;
  if (!Number.isInteger(value) || value < 1 || value > LIMITS.listPage) {
    fail("invalid-argument", `Số bản ghi mỗi trang phải từ 1 đến ${LIMITS.listPage}.`);
  }
  return value;
}

function normalizeIdempotencyKey(value) {
  if (typeof value !== "string") {
    fail("invalid-argument", "Thiếu khóa chống gửi trùng.");
  }
  const result = value.trim();
  if (!result || result.length > LIMITS.idempotencyKey || !/^[A-Za-z0-9._:-]+$/.test(result)) {
    fail("invalid-argument", "Khóa chống gửi trùng không hợp lệ.");
  }
  return result;
}

function normalizeImportRows(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > LIMITS.importRows) {
    fail("invalid-argument", `Danh sách phải có từ 1 đến ${LIMITS.importRows} người dùng.`);
  }
  const seen = new Set();
  return value.map((row, index) => {
    const item = asObject(row, `Dòng ${index + 1}`);
    const email = normalizeEmail(item.email);
    if (seen.has(email)) {
      fail("invalid-argument", `Email bị lặp tại dòng ${index + 1}.`);
    }
    seen.add(email);
    return {
      rowNumber: index + 1,
      email,
      displayName: normalizeDisplayName(item.displayName),
      role: normalizeRole(item.role),
    };
  });
}

module.exports = {
  asObject,
  normalizeEmail,
  normalizeDisplayName,
  normalizeInitialPassword,
  normalizeRole,
  normalizeStatus,
  normalizeTargetUid,
  normalizeReason,
  normalizeOptionalString,
  normalizeCursor,
  normalizePageSize,
  normalizeIdempotencyKey,
  normalizeImportRows,
};
