"use strict";

const { COLLECTIONS } = require("./constants");
const { normalizeEmail } = require("./validation");
const {
  isRecentAuthentication,
} = require("./policy");
const {
  PERMISSIONS,
  assertPermission,
  attachActorPermissions,
} = require("./permissions");
const { fail } = require("./errors");

const MEMBER_RECORD_KEYS = Object.freeze([
  "schemaVersion", "uid", "email", "normalizedEmail", "displayName",
  "role", "status", "emailVerified", "mfaRequired", "mfaEnrolled",
  "createdAt", "createdBy", "updatedAt", "updatedBy", "activatedAt",
  "lastSignInAt",
]);

function isTimestamp(value) {
  return Boolean(value && typeof value.toDate === "function");
}

function isCanonicalMemberRecord(uid, data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) return false;
  const keys = Object.keys(data);
  if (keys.length !== MEMBER_RECORD_KEYS.length || MEMBER_RECORD_KEYS.some((key) => !keys.includes(key))) {
    return false;
  }
  let normalizedEmail;
  try {
    normalizedEmail = normalizeEmail(data.email);
  } catch (_error) {
    return false;
  }
  return data.schemaVersion === 1 && data.uid === uid &&
    typeof uid === "string" && uid.length >= 1 && uid.length <= 128 &&
    data.email === normalizedEmail && data.normalizedEmail === normalizedEmail &&
    typeof data.displayName === "string" && data.displayName.length >= 1 &&
    data.displayName.length <= 120 && data.displayName.trim() === data.displayName &&
    ["owner", "admin", "moderator", "editor", "viewer"].includes(data.role) &&
    ["pending", "active", "suspended"].includes(data.status) &&
    typeof data.emailVerified === "boolean" && typeof data.mfaRequired === "boolean" &&
    typeof data.mfaEnrolled === "boolean" && isTimestamp(data.createdAt) &&
    isTimestamp(data.updatedAt) && typeof data.createdBy === "string" &&
    data.createdBy.length >= 1 && data.createdBy.length <= 128 &&
    typeof data.updatedBy === "string" && data.updatedBy.length >= 1 &&
    data.updatedBy.length <= 128 && (data.activatedAt === null || isTimestamp(data.activatedAt)) &&
    (data.lastSignInAt === null || isTimestamp(data.lastSignInAt));
}

function publicMember(uid, data) {
  return {
    uid,
    email: data.normalizedEmail,
    displayName: data.displayName,
    role: data.role,
    status: data.status,
    emailVerified: data.emailVerified === true,
  };
}

async function loadCaller(db, request, options = {}) {
  if (!request.auth?.uid || !request.auth?.token) {
    fail("unauthenticated", "Bạn cần đăng nhập để tiếp tục.");
  }

  const uid = request.auth.uid;
  const tokenEmail = normalizeEmail(request.auth.token.email || "");
  const snap = await db.collection(COLLECTIONS.members).doc(uid).get();
  if (!snap.exists) {
    fail("permission-denied", "Tài khoản chưa có trong danh sách được phép.");
  }

  const rawMember = snap.data() || {};
  if (!isCanonicalMemberRecord(uid, rawMember)) {
    fail("permission-denied", "Hồ sơ thành viên không đúng chuẩn. Vui lòng liên hệ quản trị viên.");
  }
  const member = publicMember(uid, rawMember);
  if (
    member.email !== tokenEmail ||
    member.status !== "active" ||
    member.emailVerified !== true ||
    request.auth.token.email_verified !== true
  ) {
    fail("permission-denied", "Tài khoản chưa được kích hoạt hoặc đã bị khóa.");
  }

  const actor = await attachActorPermissions(db, member);
  if (options.manager) {
    assertPermission(actor, PERMISSIONS.MEMBER_MANAGE, "Bạn không có quyền quản trị người dùng.");
  }
  if (options.recentAuth) {
    const nowSeconds = Math.floor(Date.now() / 1000);
    if (!isRecentAuthentication(Number(request.auth.token.auth_time), nowSeconds)) {
      fail("failed-precondition", "Vui lòng xác thực lại trước khi thực hiện thao tác quản trị.");
    }
  }
  return {
    ...actor,
    requestIp: String(request?.requestIp || "").trim().slice(0, 80),
    requestId: String(request?.requestId || "").trim().slice(0, 80),
  };
}

async function loadMember(db, uid) {
  const snap = await db.collection(COLLECTIONS.members).doc(uid).get();
  if (!snap.exists) fail("not-found", "Không tìm thấy người dùng.");
  return { ref: snap.ref, ...publicMember(uid, snap.data()), raw: snap.data() };
}

function assertTokenMatchesMember(token, member) {
  const tokenEmail = normalizeEmail(token?.email || "");
  if (tokenEmail !== member.email) {
    fail("permission-denied", "Email đăng nhập không khớp danh sách được phép.");
  }
  if (member.status !== "pending" && member.status !== "active") {
    fail("permission-denied", "Tài khoản đã bị khóa.");
  }
}

module.exports = { publicMember, isCanonicalMemberRecord, loadCaller, loadMember, assertTokenMatchesMember };
