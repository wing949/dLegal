"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { COLLECTIONS } = require("../src/constants");
const {
  ALL_PERMISSION_IDS,
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSION_CATALOG,
  PERMISSIONS,
  attachActorPermissions,
  hasPermission,
  listRolePolicies,
  normalizePermissionList,
  updateRolePolicy,
} = require("../src/permissions");

class Ref {
  constructor(db, path) {
    this.db = db;
    this.path = path;
  }
  async get() {
    return {
      exists: this.db.docs.has(this.path),
      data: () => this.db.docs.get(this.path),
    };
  }
}

class Db {
  constructor(seed = {}) {
    this.docs = new Map(Object.entries(seed));
  }
  collection(path) {
    return { doc: id => new Ref(this, `${path}/${id}`) };
  }
  async runTransaction(worker) {
    const writes = [];
    const transaction = {
      get: ref => ref.get(),
      set: (ref, data) => writes.push({ ref, data }),
    };
    const result = await worker(transaction);
    writes.forEach(({ ref, data }) => this.docs.set(ref.path, data));
    return result;
  }
}

const owner = {
  uid: "owner-1",
  role: "owner",
  permissions: [...ALL_PERMISSION_IDS],
};

test("catalog quyền là duy nhất và mặc định giữ quyền truy cập workspace", () => {
  assert.equal(new Set(PERMISSION_CATALOG.map(item => item.id)).size, PERMISSION_CATALOG.length);
  assert.deepEqual(ALL_PERMISSION_IDS, PERMISSION_CATALOG.map(item => item.id));
  ["owner", "admin", "moderator", "editor", "viewer"].forEach(role => {
    assert.equal(DEFAULT_ROLE_PERMISSIONS[role].includes(PERMISSIONS.WORKSPACE_ACCESS), true);
  });
  assert.equal(DEFAULT_ROLE_PERMISSIONS.viewer.length, 1);
  assert.equal(DEFAULT_ROLE_PERMISSIONS.owner.length, ALL_PERMISSION_IDS.length);
  assert.equal(PERMISSIONS.INTERNAL_DATA_UPLOAD, "internal_data.upload");
  assert.equal(DEFAULT_ROLE_PERMISSIONS.admin.includes(PERMISSIONS.INTERNAL_DATA_UPLOAD), true);
  assert.equal(DEFAULT_ROLE_PERMISSIONS.editor.includes(PERMISSIONS.INTERNAL_DATA_UPLOAD), false);
  assert.equal(PERMISSIONS.SCHEDULE_TEMPLATE_MANAGE, "schedule.template.manage");
  assert.equal(DEFAULT_ROLE_PERMISSIONS.admin.includes(PERMISSIONS.SCHEDULE_TEMPLATE_MANAGE), true);
  assert.equal(DEFAULT_ROLE_PERMISSIONS.editor.includes(PERMISSIONS.SCHEDULE_TEMPLATE_MANAGE), false);
  assert.equal(PERMISSIONS.MASTER_DATA_MANAGE, "master_data.manage");
  assert.equal(DEFAULT_ROLE_PERMISSIONS.admin.includes(PERMISSIONS.MASTER_DATA_MANAGE), true);
  assert.equal(DEFAULT_ROLE_PERMISSIONS.moderator.includes(PERMISSIONS.MASTER_DATA_MANAGE), false);
  assert.equal(PERMISSIONS.WORK_ITEM_CHECK_IN_ANY, "work_item.check_in_any");
  assert.equal(DEFAULT_ROLE_PERMISSIONS.moderator.includes(PERMISSIONS.WORK_ITEM_CHECK_IN), true);
  assert.equal(DEFAULT_ROLE_PERMISSIONS.moderator.includes(PERMISSIONS.WORK_ITEM_CHECK_IN_ANY), true);
  assert.equal(DEFAULT_ROLE_PERMISSIONS.moderator.includes(PERMISSIONS.WORK_ITEM_ASSIGN), false);
  assert.equal(DEFAULT_ROLE_PERMISSIONS.moderator.includes(PERMISSIONS.SCHEDULE_MANAGE), false);
  assert.equal(DEFAULT_ROLE_PERMISSIONS.moderator.includes(PERMISSIONS.MEMBER_MANAGE), false);
  assert.equal(DEFAULT_ROLE_PERMISSIONS.moderator.includes(PERMISSIONS.ROLE_POLICY_MANAGE), false);
  [
    PERMISSIONS.ROADMAP_MANAGE,
    PERMISSIONS.NOTIFICATION_MANAGE,
    PERMISSIONS.AI_GOVERNANCE_MANAGE,
    PERMISSIONS.ORG_STRUCTURE_MANAGE,
    PERMISSIONS.PROJECT_ACCESS_MANAGE,
    PERMISSIONS.AUDIT_VIEW,
    PERMISSIONS.ANALYTICS_VIEW,
  ].forEach(permission => {
    assert.equal(ALL_PERMISSION_IDS.includes(permission), true);
    assert.equal(DEFAULT_ROLE_PERMISSIONS.admin.includes(permission), true);
    assert.equal(DEFAULT_ROLE_PERMISSIONS.moderator.includes(permission), false);
  });
  assert.equal(
    PERMISSION_CATALOG.some(item => item.id === PERMISSIONS.INTERNAL_DATA_UPLOAD),
    true,
  );
});

test("chặn bỏ quyền bắt buộc và chặn cấp quyền quản lý policy cho vai trò khác Owner", () => {
  assert.throws(
    () => normalizePermissionList([], "viewer"),
    error => error.code === "failed-precondition",
  );
  assert.throws(
    () => normalizePermissionList(
      [PERMISSIONS.WORKSPACE_ACCESS, PERMISSIONS.ROLE_POLICY_MANAGE],
      "admin",
    ),
    error => error.code === "permission-denied",
  );
  assert.throws(
    () => normalizePermissionList([PERMISSIONS.WORKSPACE_ACCESS], "owner"),
    error => error.code === "failed-precondition",
  );
});

test("Owner cập nhật policy có optimistic revision và actor nhận quyền mới", async () => {
  const db = new Db();
  const now = new Date("2026-07-27T08:00:00.000Z");
  const saved = await updateRolePolicy({
    db,
    actor: owner,
    role: "viewer",
    permissions: [PERMISSIONS.WORKSPACE_ACCESS, PERMISSIONS.ORGANIZATION_CREATE],
    expectedRevision: 0,
    reason: "Cho phép Viewer thêm đối tác theo yêu cầu dự án.",
    now,
  });
  assert.equal(saved.revision, 1);
  assert.deepEqual(saved.permissions, [
    PERMISSIONS.WORKSPACE_ACCESS,
    PERMISSIONS.ORGANIZATION_CREATE,
  ]);
  const actor = await attachActorPermissions(db, { uid: "viewer-1", role: "viewer" });
  assert.equal(hasPermission(actor, PERMISSIONS.ORGANIZATION_CREATE), true);
  assert.equal(hasPermission(actor, PERMISSIONS.PROJECT_DELETE), false);

  await assert.rejects(
    updateRolePolicy({
      db,
      actor: owner,
      role: "viewer",
      permissions: [PERMISSIONS.WORKSPACE_ACCESS],
      expectedRevision: 0,
      reason: "Revision cũ không được ghi đè.",
      now,
    }),
    error => error.code === "failed-precondition" && error.details.actualRevision === 1,
  );
});

test("Owner có quyền mẫu tiến độ cố định, còn quyền mặc định của Admin có thể bị thu hồi", async () => {
  const db = new Db();
  const adminPermissions = DEFAULT_ROLE_PERMISSIONS.admin.filter(
    permission => permission !== PERMISSIONS.SCHEDULE_TEMPLATE_MANAGE,
  );
  await updateRolePolicy({
    db,
    actor: owner,
    role: "admin",
    permissions: adminPermissions,
    expectedRevision: 0,
    reason: "Thu hồi quyền thay đổi mẫu tiến độ khỏi Admin vận hành.",
    now: new Date("2026-08-10T08:00:00.000Z"),
  });
  const admin = await attachActorPermissions(db, { uid: "admin-1", role: "admin" });
  assert.equal(hasPermission(admin, PERMISSIONS.SCHEDULE_TEMPLATE_MANAGE), false);
  assert.equal(hasPermission(owner, PERMISSIONS.SCHEDULE_TEMPLATE_MANAGE), true);
});

test("chỉ actor có role_policy.manage được xem và sửa chính sách", async () => {
  const db = new Db();
  await assert.rejects(
    listRolePolicies({
      db,
      actor: { uid: "admin-1", role: "admin", permissions: [PERMISSIONS.WORKSPACE_ACCESS] },
    }),
    error => error.code === "permission-denied",
  );
  const result = await listRolePolicies({ db, actor: owner });
  assert.equal(result.schemaVersion, 1);
  assert.deepEqual(result.policies.map(policy => policy.role), ["owner", "admin", "moderator", "editor", "viewer"]);
  assert.equal(
    db.docs.has(`${COLLECTIONS.rolePolicies}/owner`),
    false,
    "Owner dùng policy khóa trong code, không ghi document có thể bị sửa",
  );
});
