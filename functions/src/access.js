"use strict";

const { COLLECTIONS } = require("./constants");
const { normalizeEmail } = require("./validation");
const {
  assertManagerRole,
  isRecentAuthentication,
  hasTotpSecondFactor,
} = require("./policy");
const { fail } = require("./errors");

function publicMember(uid, data) {
  return {
    uid,
    email: data.normalizedEmail,
    displayName: data.displayName,
    role: data.role,
    status: data.status,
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

  const member = publicMember(uid, snap.data());
  if (member.email !== tokenEmail || member.status !== "active") {
    fail("permission-denied", "Tài khoản chưa được kích hoạt hoặc đã bị khóa.");
  }

  if (options.manager) assertManagerRole(member.role);
  if (options.recentAuth) {
    const nowSeconds = Math.floor(Date.now() / 1000);
    if (!isRecentAuthentication(Number(request.auth.token.auth_time), nowSeconds)) {
      fail("failed-precondition", "Vui lòng xác thực lại trước khi thực hiện thao tác quản trị.");
    }
  }
  if (options.totp && !hasTotpSecondFactor(request.auth.token)) {
    fail("failed-precondition", "Cần xác thực TOTP để thực hiện thao tác quản trị.");
  }
  return member;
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

module.exports = { publicMember, loadCaller, loadMember, assertTokenMatchesMember };
