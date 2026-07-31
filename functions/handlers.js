"use strict";

const crypto = require("node:crypto");
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const {
  beforeUserCreated,
  beforeUserSignedIn,
  HttpsError: IdentityHttpsError,
} = require("firebase-functions/v2/identity");
const { defineString } = require("firebase-functions/params");
const { logger } = require("firebase-functions");
const { Timestamp } = require("firebase-admin/firestore");
const { auth, db } = require("./src/firebase");
const {
  REGION,
  COLLECTIONS,
  TTL_DAYS,
} = require("./src/constants");
const { DomainError, fail } = require("./src/errors");
const {
  asObject,
  normalizeEmail,
  normalizeDisplayName,
  normalizeInitialPassword,
  normalizeRole,
  normalizeStatus,
  normalizeTargetUid,
  normalizeReason,
  normalizeCursor,
  normalizePageSize,
  normalizeIdempotencyKey,
  normalizeImportRows,
} = require("./src/validation");
const {
  roleRequiresTotp,
  assertMayAssignRole,
  assertMayManageTarget,
  assertOwnerContinuity,
  buildDlegalClaims,
} = require("./src/policy");
const {
  publicMember,
  loadCaller,
  loadMember,
  assertTokenMatchesMember,
} = require("./src/access");
const { ttlFromNow, writeAudit } = require("./src/audit");
const {
  provisionMember,
  dispatchPasswordSetupEmail,
} = require("./src/provisioning");
const { ensureDlegalClaims } = require("./src/session");
const {
  attachActorPermissions,
  listRolePolicies,
  updateRolePolicy,
} = require("./src/permissions");

const AUTH_WEB_API_KEY = defineString("AUTH_WEB_API_KEY");
const AUTH_CONTINUE_URL = defineString("AUTH_CONTINUE_URL", {
  default: "https://legal.dacvn.top/auth/action",
});

const USER_OPTIONS = Object.freeze({
  region: REGION,
  // Giai đoạn rollout: nhận token App Check để theo dõi trước khi bật chặn.
  // Chuyển thành true và deploy lại sau khi Web App đã có site key hợp lệ.
  enforceAppCheck: false,
  timeoutSeconds: 60,
  memory: "256MiB",
  maxInstances: 20,
});

const ADMIN_OPTIONS = Object.freeze({
  ...USER_OPTIONS,
  timeoutSeconds: 120,
});

const IMPORT_OPTIONS = Object.freeze({
  ...ADMIN_OPTIONS,
  timeoutSeconds: 540,
  memory: "512MiB",
  maxInstances: 5,
});

function toCallableError(error) {
  if (error instanceof DomainError) {
    return new HttpsError(error.code, error.message, error.details);
  }
  logger.error("DLegal callable failed", {
    errorCode: typeof error?.code === "string" ? error.code.slice(0, 80) : "unknown",
  });
  return new HttpsError("internal", "Không thể hoàn tất yêu cầu lúc này.");
}

function callable(options, handler) {
  return onCall(options, async (request) => {
    try {
      return await handler(request);
    } catch (error) {
      throw toCallableError(error);
    }
  });
}

async function manager(request, { recentAuth = true } = {}) {
  return loadCaller(db, request, { manager: true, recentAuth });
}

exports.listRolePolicies = callable(ADMIN_OPTIONS, async request => {
  const actor = await loadCaller(db, request, { recentAuth: false });
  return listRolePolicies({ db, actor });
});

exports.updateRolePolicy = callable(ADMIN_OPTIONS, async request => {
  const actor = await loadCaller(db, request, { recentAuth: true });
  if (actor.role !== "owner") {
    fail("permission-denied", "Chỉ Owner được thay đổi quyền của vai trò.");
  }
  const data = asObject(request.data);
  const reason = normalizeReason(data.reason);
  const result = await updateRolePolicy({
    db,
    actor,
    role: data.role,
    permissions: data.permissions,
    expectedRevision: data.expectedRevision,
    reason,
    now: Timestamp.now(),
  });
  const affectedSnapshot = await db.collection(COLLECTIONS.members)
    .where("role", "==", result.role)
    .get();
  const affectedMemberCount = affectedSnapshot.docs.length;
  await writeAudit(db, actor, "role_policy.update", null, {
    role: result.role,
    permissionCount: result.permissions.length,
    revision: result.revision,
    affectedMemberCount,
    reason,
  });
  return {
    ...result,
    affectedMemberCount,
    sessionsRevoked: false,
  };
});

function normalizeCreateInput(data) {
  const input = asObject(data);
  return {
    email: normalizeEmail(input.email),
    password: normalizeInitialPassword(input.password),
    displayName: normalizeDisplayName(input.displayName),
    role: normalizeRole(input.role),
  };
}

function safeTarget(member) {
  return { uid: member.uid, email: member.email };
}

function isoTimestamp(value) {
  if (!value) return null;
  if (typeof value.toDate === "function") return value.toDate().toISOString();
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function memberResult(uid, data, authUser) {
  const factors = authUser?.multiFactor?.enrolledFactors || [];
  return {
    uid,
    email: data.normalizedEmail,
    displayName: data.displayName,
    role: data.role,
    status: data.status,
    emailVerified: Boolean(authUser?.emailVerified || data.emailVerified),
    mfaRequired: Boolean(data.mfaRequired),
    mfaEnrolled: factors.some((factor) => factor.factorId === "totp"),
    createdAt: isoTimestamp(data.createdAt),
    activatedAt: isoTimestamp(data.activatedAt),
    lastSignInAt: authUser?.metadata?.lastSignInTime || isoTimestamp(data.lastSignInAt),
  };
}

async function countActiveOwners(transaction) {
  const ownerQuery = db.collection(COLLECTIONS.members).where("role", "==", "owner");
  const ownerSnaps = await transaction.get(ownerQuery);
  return ownerSnaps.docs.filter((snap) => snap.data().status === "active").length;
}

async function mapConcurrent(items, concurrency, worker) {
  const results = new Array(items.length);
  let next = 0;
  async function run() {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await worker(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, run));
  return results;
}

exports.createWorkspaceMember = callable(ADMIN_OPTIONS, async (request) => {
  const actor = await manager(request);
  const input = normalizeCreateInput(request.data);
  assertMayAssignRole(actor.role, input.role);

  const result = await provisionMember({
    db,
    auth,
    actor,
    input,
    apiKey: AUTH_WEB_API_KEY.value(),
    continueUrl: AUTH_CONTINUE_URL.value(),
  });
  await writeAudit(db, actor, "workspace_member.create", result, {
    role: input.role,
    outcome: result.status,
    setupEmailSent: result.setupEmailSent,
    initialPasswordSet: result.initialPasswordSet === true,
  });
  return result;
});

exports.importWorkspaceMembers = callable(IMPORT_OPTIONS, async (request) => {
  const actor = await manager(request);
  const data = asObject(request.data);
  const rows = normalizeImportRows(data.rows || data.members);
  const idempotencyKey = normalizeIdempotencyKey(data.idempotencyKey);
  for (const row of rows) assertMayAssignRole(actor.role, row.role);

  const jobHash = crypto.createHash("sha256")
    .update(`${actor.uid}:${idempotencyKey}`, "utf8")
    .digest("hex")
    .slice(0, 48);
  const jobId = `import_${jobHash}`;
  const jobRef = db.collection(COLLECTIONS.provisionJobs).doc(jobId);
  const existing = await jobRef.get();
  if (existing.exists) {
    const saved = existing.data();
    return {
      jobId,
      status: saved.status,
      summary: saved.summary || null,
      results: saved.results || [],
      idempotentReplay: true,
    };
  }

  const startedAt = Timestamp.now();
  try {
    await jobRef.create({
      schemaVersion: 1,
      jobId,
      status: "processing",
      actorUid: actor.uid,
      totalRows: rows.length,
      createdAt: startedAt,
      updatedAt: startedAt,
      expiresAt: ttlFromNow(TTL_DAYS.provisionJob),
    });
  } catch (error) {
    if (error?.code === 6 || error?.code === "already-exists") {
      const replay = await jobRef.get();
      const saved = replay.data() || {};
      return {
        jobId,
        status: saved.status || "processing",
        summary: saved.summary || null,
        results: saved.results || [],
        idempotentReplay: true,
      };
    }
    throw error;
  }

  const results = await mapConcurrent(rows, 5, async (row) => {
    try {
      const result = await provisionMember({
        db,
        auth,
        actor,
        input: row,
        apiKey: AUTH_WEB_API_KEY.value(),
        continueUrl: AUTH_CONTINUE_URL.value(),
      });
      return { rowNumber: row.rowNumber, ...result };
    } catch (error) {
      return {
        rowNumber: row.rowNumber,
        email: row.email,
        status: "failed",
        errorCode: error instanceof DomainError ? error.code : "internal",
      };
    }
  });

  const summary = {
    total: results.length,
    created: results.filter((item) => item.status === "created").length,
    existing: results.filter((item) => item.status === "existing").length,
    failed: results.filter((item) => item.status === "failed").length,
    emailFailed: results.filter((item) => item.setupEmailSent === false && item.status === "created").length,
  };
  await jobRef.update({
    status: "completed",
    summary,
    results,
    completedAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  });
  await writeAudit(db, actor, "workspace_member.import", null, { jobId, ...summary });
  return { jobId, status: "completed", summary, results, idempotentReplay: false };
});

exports.resendSetupEmail = callable(ADMIN_OPTIONS, async (request) => {
  const actor = await manager(request);
  const data = asObject(request.data);
  const target = await loadMember(db, normalizeTargetUid(data.uid));
  assertMayManageTarget(actor.role, target.role);
  if (target.status !== "pending") {
    fail("failed-precondition", "Chỉ gửi lại email thiết lập cho tài khoản đang chờ kích hoạt.");
  }
  await dispatchPasswordSetupEmail({
    apiKey: AUTH_WEB_API_KEY.value(),
    continueUrl: AUTH_CONTINUE_URL.value(),
    email: target.email,
  });
  await writeAudit(db, actor, "workspace_member.setup_email_resend", safeTarget(target));
  return { uid: target.uid, sent: true };
});

exports.listWorkspaceMembers = callable(ADMIN_OPTIONS, async (request) => {
  // Listing is read-only. Keep step-up/recent-authentication for mutations.
  await manager(request, { recentAuth: false });
  const data = request.data === undefined || request.data === null ? {} : asObject(request.data);
  const requestedPageSize = data.pageSize === undefined && Number.isInteger(data.limit)
    ? Math.min(data.limit, 100)
    : data.pageSize;
  const pageSize = normalizePageSize(requestedPageSize);
  const cursor = normalizeCursor(data.cursor);
  let query = db.collection(COLLECTIONS.members).orderBy("normalizedEmail").limit(pageSize + 1);
  if (cursor) query = query.startAfter(cursor);
  const snapshot = await query.get();
  const pageDocs = snapshot.docs.slice(0, pageSize);
  const authResult = pageDocs.length
    ? await auth.getUsers(pageDocs.map((doc) => ({ uid: doc.id })))
    : { users: [] };
  const authByUid = new Map(authResult.users.map((user) => [user.uid, user]));
  const members = pageDocs.map((doc) => memberResult(doc.id, doc.data(), authByUid.get(doc.id)));
  return {
    members,
    nextCursor: snapshot.docs.length > pageSize ? members.at(-1)?.email || null : null,
  };
});

exports.updateMemberProfile = callable(ADMIN_OPTIONS, async (request) => {
  const actor = await manager(request);
  const data = asObject(request.data);
  if (Object.prototype.hasOwnProperty.call(data, "email")) {
    fail("invalid-argument", "Không hỗ trợ thay đổi email ở phiên bản này.");
  }
  const target = await loadMember(db, normalizeTargetUid(data.uid));
  assertMayManageTarget(actor.role, target.role);
  const displayName = normalizeDisplayName(data.displayName);
  await auth.updateUser(target.uid, { displayName });
  await target.ref.update({ displayName, updatedAt: Timestamp.now(), updatedBy: actor.uid });
  await writeAudit(db, actor, "workspace_member.profile_update", safeTarget(target));
  return { uid: target.uid, displayName };
});

exports.updateMemberRole = callable(ADMIN_OPTIONS, async (request) => {
  const actor = await manager(request);
  const data = asObject(request.data);
  const uid = normalizeTargetUid(data.uid);
  const role = normalizeRole(data.role);
  const reason = normalizeReason(data.reason);
  const initialTarget = await loadMember(db, uid);
  assertMayManageTarget(actor.role, initialTarget.role);
  assertMayAssignRole(actor.role, role);

  await db.runTransaction(async (transaction) => {
    const snap = await transaction.get(initialTarget.ref);
    if (!snap.exists) fail("not-found", "Không tìm thấy người dùng.");
    const current = { uid, ...snap.data() };
    assertMayManageTarget(actor.role, current.role);
    const activeOwnerCount = await countActiveOwners(transaction);
    assertOwnerContinuity(current, role, current.status, activeOwnerCount);
    transaction.update(snap.ref, {
      role,
      mfaRequired: roleRequiresTotp(role),
      updatedAt: Timestamp.now(),
      updatedBy: actor.uid,
    });
  });

  await auth.setCustomUserClaims(uid, buildDlegalClaims(role, initialTarget.status));
  await auth.revokeRefreshTokens(uid);
  await writeAudit(db, actor, "workspace_member.role_update", safeTarget(initialTarget), {
    fromRole: initialTarget.role,
    toRole: role,
    reason,
  });
  return { uid, role, sessionsRevoked: true };
});

exports.setMemberStatus = callable(ADMIN_OPTIONS, async (request) => {
  const actor = await manager(request);
  const data = asObject(request.data);
  const uid = normalizeTargetUid(data.uid);
  const status = normalizeStatus(data.status);
  const reason = normalizeReason(data.reason);
  if (status === "pending") fail("invalid-argument", "Không thể chuyển thủ công về trạng thái chờ kích hoạt.");
  const initialTarget = await loadMember(db, uid);
  assertMayManageTarget(actor.role, initialTarget.role);
  if (initialTarget.status === "pending" && status === "active" && actor.role !== "owner") {
    fail("permission-denied", "Chỉ Owner được kích hoạt tài khoản đang chờ.");
  }

  let firstActivation = false;
  const statusUpdatedAt = Timestamp.now();
  await db.runTransaction(async (transaction) => {
    const snap = await transaction.get(initialTarget.ref);
    if (!snap.exists) fail("not-found", "Không tìm thấy người dùng.");
    const current = { uid, ...snap.data() };
    assertMayManageTarget(actor.role, current.role);
    if (current.status === "pending" && status === "active" && actor.role !== "owner") {
      fail("permission-denied", "Chỉ Owner được kích hoạt tài khoản đang chờ.");
    }
    const activeOwnerCount = await countActiveOwners(transaction);
    assertOwnerContinuity(current, current.role, status, activeOwnerCount);
    firstActivation = current.status === "pending" && status === "active";
    const statusPatch = {
      status,
      updatedAt: statusUpdatedAt,
      updatedBy: actor.uid,
    };
    if (firstActivation) {
      statusPatch.emailVerified = true;
      statusPatch.activatedAt = statusUpdatedAt;
    }
    transaction.update(snap.ref, statusPatch);
  });
  if (status === "suspended") {
    await auth.setCustomUserClaims(uid, buildDlegalClaims(initialTarget.role, status));
    await auth.revokeRefreshTokens(uid);
    await auth.updateUser(uid, { disabled: true });
  } else {
    await auth.setCustomUserClaims(uid, buildDlegalClaims(initialTarget.role, status));
    await auth.updateUser(uid, {
      disabled: false,
      ...(firstActivation ? { emailVerified: true } : {}),
    });
  }
  await writeAudit(db, actor, "workspace_member.status_update", safeTarget(initialTarget), {
    fromStatus: initialTarget.status,
    toStatus: status,
    reason,
    activationMethod: firstActivation ? "owner" : null,
  });
  return {
    uid,
    status,
    activated: firstActivation,
    sessionsRevoked: status === "suspended",
  };
});

exports.revokeMemberSessions = callable(ADMIN_OPTIONS, async (request) => {
  const actor = await manager(request);
  const data = asObject(request.data);
  const target = await loadMember(db, normalizeTargetUid(data.uid));
  assertMayManageTarget(actor.role, target.role);
  const reason = normalizeReason(data.reason);
  await auth.revokeRefreshTokens(target.uid);
  await writeAudit(db, actor, "workspace_member.sessions_revoke", safeTarget(target), { reason });
  return { uid: target.uid, revoked: true };
});

exports.resetMemberMfa = callable(ADMIN_OPTIONS, async (request) => {
  const actor = await manager(request);
  const data = asObject(request.data);
  const target = await loadMember(db, normalizeTargetUid(data.uid));
  assertMayManageTarget(actor.role, target.role);
  const reason = normalizeReason(data.reason);
  await auth.updateUser(target.uid, { multiFactor: { enrolledFactors: [] } });
  await auth.revokeRefreshTokens(target.uid);
  await target.ref.update({
    mfaEnrolled: false,
    updatedAt: Timestamp.now(),
    updatedBy: actor.uid,
  });
  await writeAudit(db, actor, "workspace_member.mfa_reset", safeTarget(target), { reason });
  return { uid: target.uid, reset: true, sessionsRevoked: true };
});

function assertPasswordSession(token) {
  if (token?.firebase?.sign_in_provider !== "password") {
    fail("permission-denied", "DLegal chỉ chấp nhận đăng nhập bằng email và mật khẩu.");
  }
}

exports.completeFirstActivation = callable(USER_OPTIONS, async (request) => {
  if (!request.auth?.uid || !request.auth?.token) {
    fail("unauthenticated", "Bạn cần đăng nhập để tiếp tục.");
  }
  assertPasswordSession(request.auth.token);
  const target = await loadMember(db, request.auth.uid);
  assertTokenMatchesMember(request.auth.token, target);
  if (target.status === "active") {
    return { uid: target.uid, status: "active", alreadyActivated: true };
  }

  const now = Timestamp.now();
  await auth.updateUser(target.uid, { emailVerified: true, disabled: false });
  await target.ref.update({
    status: "active",
    emailVerified: true,
    activatedAt: now,
    lastSignInAt: now,
    updatedAt: now,
    updatedBy: target.uid,
  });
  await auth.setCustomUserClaims(target.uid, buildDlegalClaims(target.role, "active"));
  const selfActor = { uid: target.uid, email: target.email, role: target.role };
  await writeAudit(db, selfActor, "workspace_member.first_activation", safeTarget(target));
  return {
    uid: target.uid,
    status: "active",
    refreshTokenRequired: true,
    mfaEnrollmentRequired: roleRequiresTotp(target.role),
  };
});

exports.bootstrapSession = callable(USER_OPTIONS, async (request) => {
  if (!request.auth?.uid || !request.auth?.token) {
    fail("unauthenticated", "Bạn cần đăng nhập để tiếp tục.");
  }
  assertPasswordSession(request.auth.token);
  const target = await loadMember(db, request.auth.uid);
  assertTokenMatchesMember(request.auth.token, target);
  const emailVerified = request.auth.token.email_verified === true;
  if (target.status === "active" && (!emailVerified || target.raw.emailVerified !== true)) {
    fail("permission-denied", "Tài khoản chưa xác minh email hoặc chưa được kích hoạt.");
  }
  const claimsState = await ensureDlegalClaims(auth, target, request.auth.token);
  const actor = await attachActorPermissions(db, {
    uid: target.uid,
    email: target.email,
    displayName: target.raw.displayName,
    role: target.role,
    status: target.status,
    emailVerified,
  });
  return {
    member: {
      uid: target.uid,
      email: target.email,
      displayName: target.raw.displayName,
      role: target.role,
      status: target.status,
      emailVerified,
      mfaRequired: roleRequiresTotp(target.role),
      mfaEnrolled: false,
      permissions: actor.permissions,
      policyRevision: actor.policyRevision,
    },
    activationRequired: target.status === "pending",
    refreshTokenRequired: claimsState.refreshTokenRequired,
    mfaEnrollmentRequired: false,
  };
});

async function blockingMember(user) {
  if (!user?.uid || !user?.email) {
    throw new IdentityHttpsError("permission-denied", "Tài khoản không hợp lệ.");
  }
  let email;
  try {
    email = normalizeEmail(user.email);
  } catch (_error) {
    throw new IdentityHttpsError("permission-denied", "Tài khoản không được phép truy cập.");
  }
  const snap = await db.collection(COLLECTIONS.members).doc(user.uid).get();
  if (!snap.exists) {
    throw new IdentityHttpsError("permission-denied", "Tài khoản không có trong allowlist.");
  }
  const member = publicMember(user.uid, snap.data());
  if (member.email !== email || (member.status !== "pending" && member.status !== "active")) {
    throw new IdentityHttpsError("permission-denied", "Tài khoản không được phép truy cập.");
  }
  return member;
}

function isPasswordSignIn(event) {
  const providerId = event.additionalUserInfo?.providerId || event.credential?.providerId;
  if (providerId) return providerId === "password";
  const eventType = String(event.eventType || "");
  if (eventType.includes(":")) return eventType.endsWith(":password");
  return (event.data?.providerData || []).some((provider) => provider.providerId === "password");
}

exports.beforeDlegalUserCreated = beforeUserCreated(
  { region: REGION, timeoutSeconds: 7 },
  async (event) => {
    const member = await blockingMember(event.data);
    return { customClaims: buildDlegalClaims(member.role, member.status) };
  },
);

exports.beforeDlegalUserSignedIn = beforeUserSignedIn(
  { region: REGION, timeoutSeconds: 7 },
  async (event) => {
    if (!isPasswordSignIn(event)) {
      throw new IdentityHttpsError(
        "permission-denied",
        "DLegal chỉ chấp nhận đăng nhập bằng email và mật khẩu.",
      );
    }
    const member = await blockingMember(event.data);
    return { sessionClaims: buildDlegalClaims(member.role, member.status) };
  },
);
