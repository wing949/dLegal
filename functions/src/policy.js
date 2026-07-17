"use strict";

const {
  MANAGER_ROLES,
  ADMIN_ASSIGNABLE_ROLES,
  EDITOR_ROLES,
} = require("./constants");
const { fail } = require("./errors");

function roleRequiresTotp(_role) {
  // Authenticator/TOTP is disabled as a mandatory workspace requirement.
  return false;
}

function roleCanEditProjects(role) {
  return EDITOR_ROLES.includes(role);
}

function assertManagerRole(role) {
  if (!MANAGER_ROLES.includes(role)) {
    fail("permission-denied", "Bạn không có quyền quản trị người dùng.");
  }
}

function assertMayAssignRole(actorRole, role) {
  assertManagerRole(actorRole);
  if (actorRole === "admin" && !ADMIN_ASSIGNABLE_ROLES.includes(role)) {
    fail("permission-denied", "Admin chỉ được cấp vai trò Editor hoặc Viewer.");
  }
}

function assertMayManageTarget(actorRole, targetRole) {
  assertManagerRole(actorRole);
  if (actorRole === "admin" && !ADMIN_ASSIGNABLE_ROLES.includes(targetRole)) {
    fail("permission-denied", "Admin không được quản lý Owner hoặc Admin.");
  }
}

function wouldRemoveActiveOwner(current, nextRole, nextStatus) {
  return current.role === "owner" && current.status === "active" &&
    (nextRole !== "owner" || nextStatus !== "active");
}

function assertOwnerContinuity(current, nextRole, nextStatus, activeOwnerCount) {
  if (wouldRemoveActiveOwner(current, nextRole, nextStatus) && activeOwnerCount <= 1) {
    fail("failed-precondition", "Không thể thay đổi Owner đang hoạt động cuối cùng.");
  }
}

function isRecentAuthentication(authTimeSeconds, nowSeconds, maxAgeSeconds = 600) {
  return Number.isFinite(authTimeSeconds) && authTimeSeconds > 0 &&
    nowSeconds - authTimeSeconds >= 0 && nowSeconds - authTimeSeconds <= maxAgeSeconds;
}

function buildDlegalClaims(role, status) {
  return {
    dlegalWorkspaceMember: true,
    dlegalRole: role,
    dlegalStatus: status,
    dlegalRiskEditor: roleCanEditProjects(role),
  };
}

module.exports = {
  roleRequiresTotp,
  roleCanEditProjects,
  assertManagerRole,
  assertMayAssignRole,
  assertMayManageTarget,
  wouldRemoveActiveOwner,
  assertOwnerContinuity,
  isRecentAuthentication,
  buildDlegalClaims,
};
