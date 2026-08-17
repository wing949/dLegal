"use strict";

const { COLLECTIONS, ROLES } = require("./constants");
const { fail } = require("./errors");

const PERMISSIONS = Object.freeze({
  WORKSPACE_ACCESS: "workspace.access",
  PROJECT_CREATE: "project.create",
  PROJECT_UPDATE: "project.update",
  PROJECT_DELETE: "project.delete",
  PROJECT_HISTORY_VIEW: "project.history.view",
  LIBRARY_UPLOAD: "library.upload",
  LIBRARY_DELETE: "library.delete",
  INTERNAL_DATA_UPLOAD: "internal_data.upload",
  ORGANIZATION_CREATE: "organization.create",
  ORGANIZATION_UPDATE: "organization.update",
  ORGANIZATION_ARCHIVE: "organization.archive",
  WORK_ITEM_ASSIGN: "work_item.assign",
  WORK_ITEM_CHECK_IN: "work_item.check_in",
  WORK_ITEM_CHECK_IN_ANY: "work_item.check_in_any",
  SCHEDULE_MANAGE: "schedule.manage",
  SCHEDULE_TEMPLATE_MANAGE: "schedule.template.manage",
  MEMBER_MANAGE: "member.manage",
  MASTER_DATA_MANAGE: "master_data.manage",
  ROADMAP_MANAGE: "roadmap.manage",
  NOTIFICATION_MANAGE: "notification.manage",
  AI_GOVERNANCE_MANAGE: "ai.governance.manage",
  ORG_STRUCTURE_MANAGE: "organization.structure.manage",
  PROJECT_ACCESS_MANAGE: "project.access.manage",
  AUDIT_VIEW: "audit.view",
  ANALYTICS_VIEW: "analytics.view",
  ROLE_POLICY_MANAGE: "role_policy.manage",
});

const PERMISSION_CATALOG = Object.freeze([
  Object.freeze({
    id: PERMISSIONS.WORKSPACE_ACCESS,
    group: "workspace",
    groupLabel: "Truy cập hệ thống",
    label: "Truy cập workspace",
    description: "Xem dữ liệu dự án, quy trình, văn bản và dữ liệu nội bộ.",
    locked: true,
  }),
  Object.freeze({
    id: PERMISSIONS.PROJECT_CREATE,
    group: "projects",
    groupLabel: "Dự án",
    label: "Tạo dự án",
    description: "Khởi tạo một dự án mới trong hệ thống.",
  }),
  Object.freeze({
    id: PERMISSIONS.PROJECT_UPDATE,
    group: "projects",
    groupLabel: "Dự án",
    label: "Cập nhật dự án",
    description: "Chỉnh sửa dữ liệu, comment và nội dung tổng quan dự án.",
  }),
  Object.freeze({
    id: PERMISSIONS.PROJECT_DELETE,
    group: "projects",
    groupLabel: "Dự án",
    label: "Xóa dự án",
    description: "Xóa dự án có lưu lịch sử và khóa tái sử dụng mã dự án.",
    sensitive: true,
  }),
  Object.freeze({
    id: PERMISSIONS.PROJECT_HISTORY_VIEW,
    group: "projects",
    groupLabel: "Dự án",
    label: "Xem dự án đã xóa",
    description: "Xem danh sách và metadata lịch sử của dự án đã xóa.",
  }),
  Object.freeze({
    id: PERMISSIONS.WORK_ITEM_ASSIGN,
    group: "work",
    groupLabel: "Đầu việc & tiến độ",
    label: "Giao đầu việc",
    description: "Gán hoặc đổi người phụ trách đầu việc.",
  }),
  Object.freeze({
    id: PERMISSIONS.WORK_ITEM_CHECK_IN,
    group: "work",
    groupLabel: "Đầu việc & tiến độ",
    label: "Check-in đầu việc",
    description: "Bắt đầu, check-in, cập nhật hồ sơ và kết quả đầu việc được giao.",
  }),
  Object.freeze({
    id: PERMISSIONS.WORK_ITEM_CHECK_IN_ANY,
    group: "work",
    groupLabel: "Đầu việc & tiến độ",
    label: "Check-in thay người phụ trách",
    description: "Check-in, mở lại và cập nhật hồ sơ đầu việc được giao cho người khác.",
  }),
  Object.freeze({
    id: PERMISSIONS.SCHEDULE_MANAGE,
    group: "work",
    groupLabel: "Đầu việc & tiến độ",
    label: "Quản lý lịch",
    description: "Sửa thời lượng, deadline thủ tục và deadline đầu việc.",
  }),
  Object.freeze({
    id: PERMISSIONS.SCHEDULE_TEMPLATE_MANAGE,
    group: "work",
    groupLabel: "Đầu việc & tiến độ",
    label: "Quản lý mẫu tiến độ",
    description: "Cấu hình mẫu Gantt mặc định dùng để gợi ý lịch khi tạo dự án mới.",
    sensitive: true,
  }),
  Object.freeze({
    id: PERMISSIONS.LIBRARY_UPLOAD,
    group: "library",
    groupLabel: "Thư viện văn bản",
    label: "Thêm/Upload văn bản",
    description: "Tải tài liệu nội bộ mới vào Thư viện văn bản.",
  }),
  Object.freeze({
    id: PERMISSIONS.LIBRARY_DELETE,
    group: "library",
    groupLabel: "Thư viện văn bản",
    label: "Xóa văn bản đã tải",
    description: "Xóa tệp nội bộ đã tải lên Thư viện văn bản.",
    sensitive: true,
  }),
  Object.freeze({
    id: PERMISSIONS.INTERNAL_DATA_UPLOAD,
    group: "internal_data",
    groupLabel: "Dữ liệu nội bộ",
    label: "Thêm/Upload dữ liệu nội bộ",
    description: "Tải biểu mẫu, tài liệu dùng chung hoặc tệp nội bộ mới vào hệ thống.",
  }),
  Object.freeze({
    id: PERMISSIONS.ORGANIZATION_CREATE,
    group: "organizations",
    groupLabel: "Đối tác & cơ quan",
    label: "Thêm đối tác/tổ chức",
    description: "Tạo tổ chức, đối tác hoặc cơ quan mới trong danh bạ.",
  }),
  Object.freeze({
    id: PERMISSIONS.ORGANIZATION_UPDATE,
    group: "organizations",
    groupLabel: "Đối tác & cơ quan",
    label: "Cập nhật đối tác/tổ chức",
    description: "Sửa hồ sơ năng lực, liên hệ và tệp đính kèm của tổ chức.",
  }),
  Object.freeze({
    id: PERMISSIONS.ORGANIZATION_ARCHIVE,
    group: "organizations",
    groupLabel: "Đối tác & cơ quan",
    label: "Lưu trữ/khôi phục tổ chức",
    description: "Ẩn hoặc khôi phục một tổ chức trong danh bạ dùng chung.",
    sensitive: true,
  }),
  Object.freeze({
    id: PERMISSIONS.MEMBER_MANAGE,
    group: "administration",
    groupLabel: "Quản trị",
    label: "Quản lý người dùng",
    description: "Thêm người dùng, đổi vai trò, khóa tài khoản và thu hồi phiên.",
    sensitive: true,
  }),
  Object.freeze({
    id: PERMISSIONS.MASTER_DATA_MANAGE,
    group: "administration",
    groupLabel: "Quản trị",
    label: "Quản lý danh mục chuẩn",
    description: "Quản lý danh mục KCN/CCN chuẩn và các tên chờ duyệt từ dự án.",
    sensitive: true,
  }),
  Object.freeze({
    id: PERMISSIONS.ROADMAP_MANAGE,
    group: "administration",
    groupLabel: "Quản trị",
    label: "Quản lý lộ trình pháp lý",
    description: "Cấu hình cây roadmap, biểu mẫu theo checkpoint và taxonomy pháp lý.",
    sensitive: true,
  }),
  Object.freeze({
    id: PERMISSIONS.NOTIFICATION_MANAGE,
    group: "administration",
    groupLabel: "Quản trị",
    label: "Quản lý cảnh báo",
    description: "Cấu hình nhắc deadline, escalation và mẫu thông báo hệ thống.",
    sensitive: true,
  }),
  Object.freeze({
    id: PERMISSIONS.AI_GOVERNANCE_MANAGE,
    group: "administration",
    groupLabel: "Quản trị",
    label: "Quản lý AI",
    description: "Cấu hình phong cách trả lời, prompt hệ thống, model và nguồn tri thức AI.",
    sensitive: true,
  }),
  Object.freeze({
    id: PERMISSIONS.ORG_STRUCTURE_MANAGE,
    group: "administration",
    groupLabel: "Quản trị",
    label: "Quản lý cơ cấu đội ngũ",
    description: "Quản lý phòng ban, cấp quản lý và cơ cấu nhân sự nội bộ.",
    sensitive: true,
  }),
  Object.freeze({
    id: PERMISSIONS.PROJECT_ACCESS_MANAGE,
    group: "administration",
    groupLabel: "Quản trị",
    label: "Phân quyền theo dự án",
    description: "Cấp quyền Viewer hoặc Editor bổ sung cho từng dự án.",
    sensitive: true,
  }),
  Object.freeze({
    id: PERMISSIONS.AUDIT_VIEW,
    group: "administration",
    groupLabel: "Quản trị",
    label: "Xem nhật ký audit",
    description: "Xem lịch sử thao tác, người thực hiện, thời điểm và IP ghi nhận được.",
    sensitive: true,
  }),
  Object.freeze({
    id: PERMISSIONS.ANALYTICS_VIEW,
    group: "administration",
    groupLabel: "Quản trị",
    label: "Xem phân tích điều hành",
    description: "Xem điểm nghẽn, deadline quá hạn và chỉ số vận hành dự án.",
    sensitive: true,
  }),
  Object.freeze({
    id: PERMISSIONS.ROLE_POLICY_MANAGE,
    group: "administration",
    groupLabel: "Quản trị",
    label: "Quản lý quyền vai trò",
    description: "Bật hoặc tắt quyền của các vai trò trong toàn hệ thống.",
    sensitive: true,
    ownerOnly: true,
    locked: true,
  }),
]);

const ALL_PERMISSION_IDS = Object.freeze(PERMISSION_CATALOG.map(item => item.id));
const ALL_PERMISSION_SET = new Set(ALL_PERMISSION_IDS);

const DEFAULT_ROLE_PERMISSIONS = Object.freeze({
  owner: Object.freeze([...ALL_PERMISSION_IDS]),
  admin: Object.freeze(ALL_PERMISSION_IDS.filter(
    permission => permission !== PERMISSIONS.ROLE_POLICY_MANAGE,
  )),
  editor: Object.freeze([
    PERMISSIONS.WORKSPACE_ACCESS,
    PERMISSIONS.PROJECT_CREATE,
    PERMISSIONS.PROJECT_UPDATE,
    PERMISSIONS.LIBRARY_UPLOAD,
    PERMISSIONS.ORGANIZATION_CREATE,
    PERMISSIONS.ORGANIZATION_UPDATE,
    PERMISSIONS.WORK_ITEM_CHECK_IN,
  ]),
  moderator: Object.freeze([
    PERMISSIONS.WORKSPACE_ACCESS,
    PERMISSIONS.PROJECT_CREATE,
    PERMISSIONS.PROJECT_UPDATE,
    PERMISSIONS.LIBRARY_UPLOAD,
    PERMISSIONS.ORGANIZATION_CREATE,
    PERMISSIONS.ORGANIZATION_UPDATE,
    PERMISSIONS.WORK_ITEM_CHECK_IN,
    PERMISSIONS.WORK_ITEM_CHECK_IN_ANY,
  ]),
  viewer: Object.freeze([
    PERMISSIONS.WORKSPACE_ACCESS,
  ]),
});

const REQUIRED_ROLE_PERMISSIONS = Object.freeze({
  owner: Object.freeze([
    PERMISSIONS.WORKSPACE_ACCESS,
    PERMISSIONS.ROLE_POLICY_MANAGE,
  ]),
  admin: Object.freeze([PERMISSIONS.WORKSPACE_ACCESS]),
  moderator: Object.freeze([PERMISSIONS.WORKSPACE_ACCESS]),
  editor: Object.freeze([PERMISSIONS.WORKSPACE_ACCESS]),
  viewer: Object.freeze([PERMISSIONS.WORKSPACE_ACCESS]),
});

function normalizeRoleId(value) {
  const role = String(value || "").trim().toLowerCase();
  if (!ROLES.includes(role)) fail("invalid-argument", "Vai trò không hợp lệ.");
  return role;
}

function normalizePermissionList(value, role) {
  if (!Array.isArray(value)) {
    fail("invalid-argument", "Danh sách quyền phải là một mảng.");
  }
  if (value.length > ALL_PERMISSION_IDS.length) {
    fail("invalid-argument", "Danh sách quyền vượt quá giới hạn cho phép.");
  }
  const normalized = [];
  const seen = new Set();
  for (const rawPermission of value) {
    const permission = String(rawPermission || "").trim();
    if (!ALL_PERMISSION_SET.has(permission)) {
      fail("invalid-argument", "Danh sách chứa quyền không được hỗ trợ.", { permission });
    }
    if (!seen.has(permission)) {
      seen.add(permission);
      normalized.push(permission);
    }
  }
  const required = REQUIRED_ROLE_PERMISSIONS[role] || [];
  if (required.some(permission => !seen.has(permission))) {
    fail("failed-precondition", "Không thể bỏ quyền truy cập bắt buộc của vai trò.");
  }
  if (role !== "owner" && seen.has(PERMISSIONS.ROLE_POLICY_MANAGE)) {
    fail("permission-denied", "Chỉ Owner được quản lý chính sách quyền.");
  }
  if (role === "owner" && ALL_PERMISSION_IDS.some(permission => !seen.has(permission))) {
    fail("failed-precondition", "Quyền Owner được khóa để tránh mất quyền quản trị hệ thống.");
  }
  return ALL_PERMISSION_IDS.filter(permission => seen.has(permission));
}

function isCanonicalPolicy(data, role) {
  if (!data || typeof data !== "object" || Array.isArray(data)) return false;
  if (
    data.schemaVersion !== 1 ||
    data.role !== role ||
    !Number.isInteger(data.revision) ||
    data.revision < 1 ||
    data.revision > 1000000 ||
    typeof data.updatedBy !== "string" ||
    !data.updatedBy ||
    typeof data.reason !== "string"
  ) {
    return false;
  }
  try {
    normalizePermissionList(data.permissions, role);
  } catch (_error) {
    return false;
  }
  return true;
}

function defaultPolicy(role) {
  const normalizedRole = normalizeRoleId(role);
  return {
    role: normalizedRole,
    permissions: [...DEFAULT_ROLE_PERMISSIONS[normalizedRole]],
    revision: 0,
    source: "default",
    updatedAt: null,
    updatedBy: "",
    reason: "",
    locked: normalizedRole === "owner",
  };
}

async function loadRolePolicy(db, role, { transaction = null } = {}) {
  const normalizedRole = normalizeRoleId(role);
  if (normalizedRole === "owner") return defaultPolicy(normalizedRole);
  const ref = db.collection(COLLECTIONS.rolePolicies).doc(normalizedRole);
  const snapshot = transaction ? await transaction.get(ref) : await ref.get();
  if (!snapshot.exists || !isCanonicalPolicy(snapshot.data(), normalizedRole)) {
    return defaultPolicy(normalizedRole);
  }
  const data = snapshot.data();
  return {
    role: normalizedRole,
    permissions: normalizePermissionList(data.permissions, normalizedRole),
    revision: data.revision,
    source: "custom",
    updatedAt: data.updatedAt || null,
    updatedBy: data.updatedBy,
    reason: data.reason,
    locked: false,
  };
}

async function attachActorPermissions(db, actor) {
  const role = normalizeRoleId(actor?.role);
  const policy = await loadRolePolicy(db, role);
  return {
    ...actor,
    role,
    permissions: [...policy.permissions],
    policyRevision: policy.revision,
  };
}

function hasPermission(actor, permission) {
  const normalizedPermission = String(permission || "").trim();
  if (!ALL_PERMISSION_SET.has(normalizedPermission)) return false;
  if (actor?.role === "owner") return true;
  if (Array.isArray(actor?.permissions)) return actor.permissions.includes(normalizedPermission);
  const role = String(actor?.role || "").trim().toLowerCase();
  return Array.isArray(DEFAULT_ROLE_PERMISSIONS[role]) &&
    DEFAULT_ROLE_PERMISSIONS[role].includes(normalizedPermission);
}

function assertPermission(actor, permission, message = "Bạn không có quyền thực hiện thao tác này.") {
  if (!hasPermission(actor, permission)) fail("permission-denied", message);
}

async function listRolePolicies({ db, actor }) {
  assertPermission(
    actor,
    PERMISSIONS.ROLE_POLICY_MANAGE,
    "Bạn không có quyền xem chính sách vai trò.",
  );
  const policies = await Promise.all(ROLES.map(role => loadRolePolicy(db, role)));
  return {
    schemaVersion: 1,
    catalog: PERMISSION_CATALOG.map(item => ({ ...item })),
    policies: policies.map(policy => ({
      ...policy,
      updatedAt: policy.updatedAt?.toDate instanceof Function
        ? policy.updatedAt.toDate().toISOString()
        : null,
    })),
  };
}

async function updateRolePolicy({
  db,
  actor,
  role,
  permissions,
  expectedRevision,
  reason,
  now,
}) {
  assertPermission(
    actor,
    PERMISSIONS.ROLE_POLICY_MANAGE,
    "Bạn không có quyền thay đổi chính sách vai trò.",
  );
  const normalizedRole = normalizeRoleId(role);
  if (normalizedRole === "owner") {
    fail("failed-precondition", "Quyền Owner được khóa để tránh tự khóa hệ thống.");
  }
  if (!Number.isInteger(expectedRevision) || expectedRevision < 0 || expectedRevision > 1000000) {
    fail("invalid-argument", "Revision chính sách quyền không hợp lệ.");
  }
  const normalizedPermissions = normalizePermissionList(permissions, normalizedRole);
  const ref = db.collection(COLLECTIONS.rolePolicies).doc(normalizedRole);
  let saved;
  await db.runTransaction(async transaction => {
    const snapshot = await transaction.get(ref);
    const currentRevision = snapshot.exists && isCanonicalPolicy(snapshot.data(), normalizedRole)
      ? snapshot.data().revision
      : 0;
    if (currentRevision !== expectedRevision) {
      fail("failed-precondition", "Chính sách quyền đã thay đổi ở phiên khác.", {
        expectedRevision,
        actualRevision: currentRevision,
      });
    }
    saved = {
      schemaVersion: 1,
      role: normalizedRole,
      permissions: normalizedPermissions,
      revision: currentRevision + 1,
      updatedAt: now,
      updatedBy: actor.uid,
      reason,
    };
    transaction.set(ref, saved, { merge: false });
  });
  return {
    role: normalizedRole,
    permissions: [...saved.permissions],
    revision: saved.revision,
    source: "custom",
    updatedAt: saved.updatedAt?.toDate instanceof Function
      ? saved.updatedAt.toDate().toISOString()
      : null,
    updatedBy: saved.updatedBy,
    reason: saved.reason,
    locked: false,
  };
}

module.exports = {
  ALL_PERMISSION_IDS,
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSION_CATALOG,
  PERMISSIONS,
  REQUIRED_ROLE_PERMISSIONS,
  assertPermission,
  attachActorPermissions,
  defaultPolicy,
  hasPermission,
  isCanonicalPolicy,
  listRolePolicies,
  loadRolePolicy,
  normalizePermissionList,
  normalizeRoleId,
  updateRolePolicy,
};
