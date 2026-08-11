"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  assertMayAssignRole,
  assertMayManageTarget,
  assertOwnerContinuity,
  isRecentAuthentication,
  roleRequiresTotp,
  buildDlegalClaims,
} = require("../src/policy");

test("Admin chỉ quản lý và cấp Moderator, Editor hoặc Viewer", () => {
  assert.doesNotThrow(() => assertMayAssignRole("admin", "moderator"));
  assert.doesNotThrow(() => assertMayManageTarget("admin", "moderator"));
  assert.doesNotThrow(() => assertMayAssignRole("admin", "editor"));
  assert.doesNotThrow(() => assertMayManageTarget("admin", "viewer"));
  assert.throws(() => assertMayAssignRole("admin", "admin"), { code: "permission-denied" });
  assert.throws(() => assertMayManageTarget("admin", "owner"), { code: "permission-denied" });
  assert.doesNotThrow(() => assertMayAssignRole("owner", "owner"));
});

test("không được hạ quyền hoặc khóa Owner hoạt động cuối cùng", () => {
  const owner = { role: "owner", status: "active" };
  assert.throws(() => assertOwnerContinuity(owner, "admin", "active", 1), {
    code: "failed-precondition",
  });
  assert.throws(() => assertOwnerContinuity(owner, "owner", "suspended", 1), {
    code: "failed-precondition",
  });
  assert.doesNotThrow(() => assertOwnerContinuity(owner, "admin", "active", 2));
});

test("phiên quản trị phải mới trong 10 phút; Authenticator không bắt buộc", () => {
  assert.equal(isRecentAuthentication(1000, 1599), true);
  assert.equal(isRecentAuthentication(1000, 1601), false);
  assert.equal(roleRequiresTotp("owner"), false);
  assert.equal(roleRequiresTotp("admin"), false);
});

test("claims luôn mang đủ role và trạng thái", () => {
  assert.deepEqual(buildDlegalClaims("editor", "active"), {
    dlegalWorkspaceMember: true,
    dlegalRole: "editor",
    dlegalStatus: "active",
  });
});
