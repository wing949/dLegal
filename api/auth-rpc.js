"use strict";

const crypto = require("node:crypto");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore, Timestamp } = require("firebase-admin/firestore");
const { getStorage } = require("firebase-admin/storage");
const {
  getAdminApp,
  getBearerToken,
  normalizeEmail: normalizeLooseEmail,
  readServiceAccount,
  verifyAppCheck,
} = require("./_firebase-auth");
const {
  COLLECTIONS,
  LIMITS,
  TTL_DAYS,
} = require("../functions/src/constants");
const { DomainError, fail } = require("../functions/src/errors");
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
} = require("../functions/src/validation");
const {
  roleRequiresTotp,
  assertMayAssignRole,
  assertMayManageTarget,
  assertOwnerContinuity,
  buildDlegalClaims,
} = require("../functions/src/policy");
const {
  PERMISSIONS,
  assertPermission,
  attachActorPermissions,
  listRolePolicies: listRolePoliciesRecord,
  loadRolePolicy,
  updateRolePolicy: updateRolePolicyRecord,
} = require("../functions/src/permissions");
const {
  loadCaller,
  loadMember,
  isCanonicalMemberRecord,
  assertTokenMatchesMember,
} = require("../functions/src/access");
const {
  ttlFromNow,
  writeAudit,
} = require("../functions/src/audit");
const {
  provisionMember,
  dispatchPasswordSetupEmail,
} = require("../functions/src/provisioning");
const { ensureDlegalClaims } = require("../functions/src/session");
const {
  SAVE_FIELDS: ORGANIZATION_SAVE_FIELDS,
  ARCHIVE_FIELDS: ORGANIZATION_ARCHIVE_FIELDS,
  saveOrganization: saveOrganizationRecord,
  archiveOrganization: archiveOrganizationRecord,
} = require("../functions/src/organizations");
const {
  deleteProjectWithHistory: deleteProjectWithHistoryRecord,
  listDeletedProjects: listDeletedProjectsRecord,
  permanentlyDeleteProjects: permanentlyDeleteProjectsRecord,
} = require("../functions/src/deleted-projects");
const {
  ensureActiveProjectMarker: ensureActiveProjectMarkerRecord,
  archiveProject: archiveProjectRecord,
  saveProjectComment: saveProjectCommentRecord,
  acceptProjectScheduleProposal: acceptProjectScheduleProposalRecord,
  saveProjectScheduleVersion: saveProjectScheduleVersionRecord,
  saveProjectsAggregate,
} = require("../functions/src/projects");
const {
  readProjectIndex,
  readProjectDetails,
  projectIdentity,
  saveProjectDetails: saveProjectDetailsRecord,
  saveProjectWorkItem: saveProjectWorkItemRecord,
  saveProjectSchedule: saveProjectScheduleRecord,
  saveProjectResult: saveProjectResultRecord,
  loadProjectHistory: loadProjectHistoryRecord,
  isSplitEnabled,
  isProjectDataSplitReady,
} = require("../functions/src/project-data-split");
const {
  createWorkItemDownloadUrl,
  finalizeWorkItemUpload: finalizeWorkItemUploadRecord,
} = require("../functions/src/project-files");
const {
  createOrganizationAttachmentDownloadUrl,
} = require("../functions/src/organization-files");
const {
  createSharedResourceUploadUrl: createSharedResourceUploadUrlRecord,
  createSharedResourceDownloadUrl,
  finalizeSharedResourceSignedUpload: finalizeSharedResourceSignedUploadRecord,
  finalizeSharedResourceUpload: finalizeSharedResourceUploadRecord,
} = require("../functions/src/shared-resources");
const { saveWorkItemDocument: saveWorkItemDocumentRecord } = require("../functions/src/work-item-documents");
const {
  addProjectAcceptanceResultIteration: addProjectAcceptanceResultIterationRecord,
  removeProjectAcceptanceResultIteration: removeProjectAcceptanceResultIterationRecord,
  createProjectAcceptanceResultUploadUrl: createProjectAcceptanceResultUploadUrlRecord,
  finalizeProjectAcceptanceResultUpload: finalizeProjectAcceptanceResultUploadRecord,
  getProjectAcceptanceResultDownloadUrl: getProjectAcceptanceResultDownloadUrlRecord,
  listProjectAcceptanceResults: listProjectAcceptanceResultsRecord,
  saveProjectAcceptanceResult: saveProjectAcceptanceResultRecord,
} = require("../functions/src/project-acceptance-results");
const {
  checkInWorkItem: checkInWorkItemRecord,
  startWorkItem: startWorkItemRecord,
  reopenWorkItem: reopenWorkItemRecord,
} = require("../functions/src/work-item-checkins");
const {
  assignWorkItem: assignWorkItemRecord,
  assignWorkItems: assignWorkItemsRecord,
} = require("../functions/src/work-item-assignments");
const {
  saveWorkItemSchedulePlan: saveWorkItemSchedulePlanRecord,
} = require("../functions/src/work-item-schedules");
const {
  activateDefaultScheduleTemplateRevision: activateDefaultScheduleTemplateRevisionRecord,
  deleteDefaultScheduleTemplateRevision: deleteDefaultScheduleTemplateRevisionRecord,
  getDefaultScheduleTemplate: getDefaultScheduleTemplateRecord,
  getDefaultScheduleTemplateRevision: getDefaultScheduleTemplateRevisionRecord,
  listDefaultScheduleTemplateRevisions: listDefaultScheduleTemplateRevisionsRecord,
  renameDefaultScheduleTemplateRevision: renameDefaultScheduleTemplateRevisionRecord,
  saveDefaultScheduleTemplate: saveDefaultScheduleTemplateRecord,
} = require("../functions/src/schedule-templates");
const {
  SAVE_FIELDS: INDUSTRIAL_ZONE_SAVE_FIELDS,
  SUGGESTION_FIELDS: INDUSTRIAL_ZONE_SUGGESTION_FIELDS,
  listIndustrialZones: listIndustrialZonesRecord,
  saveIndustrialZone: saveIndustrialZoneRecord,
  setIndustrialZoneStatus: setIndustrialZoneStatusRecord,
  submitIndustrialZoneSuggestion: submitIndustrialZoneSuggestionRecord,
} = require("../functions/src/industrial-zones");
const {
  getExecutiveAnalytics: getExecutiveAnalyticsRecord,
  getDefaultProjectWorkflowTemplate: getDefaultProjectWorkflowTemplateRecord,
  getGovernanceOverview: getGovernanceOverviewRecord,
  getLegalTaxonomy: getLegalTaxonomyRecord,
  deleteRoadmapRevision: deleteRoadmapRevisionRecord,
  getRoadmapRevision: getRoadmapRevisionRecord,
  listRoadmapRevisions: listRoadmapRevisionsRecord,
  renameRoadmapRevision: renameRoadmapRevisionRecord,
  listMyProjectAccess: listMyProjectAccessRecord,
  listAuditEvents: listAuditEventsRecord,
  removeProjectAccess: removeProjectAccessRecord,
  saveDepartment: saveDepartmentRecord,
  saveGovernanceSetting: saveGovernanceSettingRecord,
  saveProjectAccess: saveProjectAccessRecord,
  saveRoadmap: saveRoadmapRecord,
} = require("../functions/src/governance");
const {
  disableFirebasePasswordPolicyEnforcement,
} = require("../functions/src/firebase-password-policy");

const MAX_BODY_BYTES = 512 * 1024;
const PREAUTH_WINDOW_MS = 60 * 1000;
const PREAUTH_MAX_REQUESTS = 120;
const RATE_LIMIT_COLLECTION = "dlegal_auth_rpc_rate_limits";
const AVATAR_MAX_CHARS = 90_000;
const ASSIGNABLE_AVATAR_MAX_CHARS = 24_000;
const ASSIGNABLE_AVATAR_PATTERN = /^data:image\/webp;base64,[A-Za-z0-9+/]+={0,2}$/;
const AVATAR_DATA_PREFIX = "data:image/webp;base64,";
const ACTIONS = new Set([
  "createWorkspaceMember",
  "listRolePolicies",
  "updateRolePolicy",
  "getDefaultScheduleTemplate",
  "getDefaultProjectWorkflowTemplate",
  "listDefaultScheduleTemplateRevisions",
  "getDefaultScheduleTemplateRevision",
  "activateDefaultScheduleTemplateRevision",
  "saveDefaultScheduleTemplate",
  "renameDefaultScheduleTemplateRevision",
  "deleteDefaultScheduleTemplateRevision",
  "listIndustrialZones",
  "saveIndustrialZone",
  "setIndustrialZoneStatus",
  "submitIndustrialZoneSuggestion",
  "listMyProjectAccess",
  "getLegalTaxonomy",
  "getGovernanceOverview",
  "listRoadmapRevisions",
  "getRoadmapRevision",
  "deleteRoadmapRevision",
  "saveRoadmap",
  "renameRoadmapRevision",
  "saveGovernanceSetting",
  "saveDepartment",
  "saveProjectAccess",
  "removeProjectAccess",
  "listAuditEvents",
  "getExecutiveAnalytics",
  "importWorkspaceMembers",
  "resendSetupEmail",
  "listWorkspaceMembers",
  "listAssignableMembers",
  "saveMemberAvatar",
  "removeMemberAvatar",
  "saveOrganization",
  "archiveOrganization",
  "getOrganizationAttachmentUrl",
  "createSharedResourceUploadUrl",
  "finalizeSharedResourceSignedUpload",
  "finalizeSharedResourceUpload",
  "getSharedResourceDownloadUrl",
  "saveProjects",
  "loadProjectIndex",
  "loadProjectDetails",
  "saveProjectDetails",
  "saveProjectWorkItem",
  "saveProjectSchedule",
  "saveProjectResult",
  "loadProjectHistory",
  "acceptProjectScheduleProposal",
  "saveProjectScheduleVersion",
  "ensureActiveProjectMarker",
  "archiveProject",
  "saveProjectComment",
  "deleteProjectWithHistory",
  "listDeletedProjects",
  "permanentlyDeleteProjects",
  "finalizeWorkItemUpload",
  "getWorkItemDownloadUrl",
  "saveWorkItemDocument",
  "listProjectAcceptanceResults",
  "addProjectAcceptanceResultIteration",
  "removeProjectAcceptanceResultIteration",
  "createProjectAcceptanceResultUploadUrl",
  "finalizeProjectAcceptanceResultUpload",
  "saveProjectAcceptanceResult",
  "getProjectAcceptanceResultDownloadUrl",
  "assignWorkItem",
  "assignWorkItems",
  "startWorkItem",
  "checkInWorkItem",
  "reopenWorkItem",
  "saveWorkItemSchedulePlan",
  "updateMemberProfile",
  "updateMemberRole",
  "setMemberStatus",
  "revokeMemberSessions",
  "disableFirebasePasswordPolicyEnforcement",
  "completeFirstActivation",
  "bootstrapSession",
]);
const ADMIN_ACTIONS = new Set([
  "createWorkspaceMember",
  "listRolePolicies",
  "updateRolePolicy",
  "saveDefaultScheduleTemplate",
  "renameDefaultScheduleTemplateRevision",
  "listDefaultScheduleTemplateRevisions",
  "getDefaultScheduleTemplateRevision",
  "activateDefaultScheduleTemplateRevision",
  "deleteDefaultScheduleTemplateRevision",
  "getGovernanceOverview",
  "saveRoadmap",
  "renameRoadmapRevision",
  "listRoadmapRevisions",
  "getRoadmapRevision",
  "deleteRoadmapRevision",
  "saveGovernanceSetting",
  "saveDepartment",
  "saveProjectAccess",
  "removeProjectAccess",
  "listAuditEvents",
  "getExecutiveAnalytics",
  "importWorkspaceMembers",
  "resendSetupEmail",
  "listWorkspaceMembers",
  "listAssignableMembers",
  "saveMemberAvatar",
  "removeMemberAvatar",
  "saveOrganization",
  "archiveOrganization",
  "deleteProjectWithHistory",
  "archiveProject",
  "listDeletedProjects",
  "permanentlyDeleteProjects",
  "saveWorkItemSchedulePlan",
  "updateMemberProfile",
  "updateMemberRole",
  "setMemberStatus",
  "revokeMemberSessions",
  "disableFirebasePasswordPolicyEnforcement",
]);
const ACTION_DATA_FIELDS = Object.freeze({
  createWorkspaceMember: ["email", "displayName", "role", "password"],
  listRolePolicies: [],
  updateRolePolicy: ["role", "permissions", "expectedRevision", "reason"],
  getDefaultScheduleTemplate: [],
  getDefaultProjectWorkflowTemplate: [],
  listDefaultScheduleTemplateRevisions: [],
  getDefaultScheduleTemplateRevision: ["revision"],
  activateDefaultScheduleTemplateRevision: ["revision", "expectedRevision"],
  saveDefaultScheduleTemplate: ["template", "expectedRevision", "reason", "revisionName"],
  renameDefaultScheduleTemplateRevision: ["revision", "revisionName"],
  deleteDefaultScheduleTemplateRevision: ["revision"],
  listIndustrialZones: [],
  saveIndustrialZone: INDUSTRIAL_ZONE_SAVE_FIELDS,
  setIndustrialZoneStatus: ["id", "expectedRevision", "status"],
  submitIndustrialZoneSuggestion: INDUSTRIAL_ZONE_SUGGESTION_FIELDS,
  listMyProjectAccess: [],
  getLegalTaxonomy: [],
  getGovernanceOverview: [],
  listRoadmapRevisions: [],
  getRoadmapRevision: ["revision"],
  deleteRoadmapRevision: ["revision"],
  saveRoadmap: ["nodes", "expectedRevision", "reason", "revisionName"],
  renameRoadmapRevision: ["revision", "revisionName"],
  saveGovernanceSetting: ["scope", "value", "expectedRevision", "reason"],
  saveDepartment: ["department"],
  saveProjectAccess: ["projectId", "uid", "role", "expectedRevision"],
  removeProjectAccess: ["projectId", "uid", "expectedRevision"],
  listAuditEvents: ["pageSize", "cursor", "action"],
  getExecutiveAnalytics: [],
  importWorkspaceMembers: ["rows", "members", "idempotencyKey"],
  resendSetupEmail: ["uid"],
  listWorkspaceMembers: ["pageSize", "limit", "cursor"],
  listAssignableMembers: ["pageSize", "cursor"],
  saveMemberAvatar: ["uid", "imageData"],
  removeMemberAvatar: ["uid"],
  saveOrganization: ORGANIZATION_SAVE_FIELDS,
  archiveOrganization: ORGANIZATION_ARCHIVE_FIELDS,
  getOrganizationAttachmentUrl: ["organizationId", "fileId"],
  createSharedResourceUploadUrl: ["scope", "resourceId", "fileId", "name", "contentType", "size"],
  finalizeSharedResourceSignedUpload: [
    "scope", "resourceId", "fileId", "title", "type", "source", "stage", "group",
    "documentNumber", "field", "basis", "issueDate", "effectiveDate",
    "name", "contentType", "size",
  ],
  finalizeSharedResourceUpload: [
    "scope", "resourceId", "fileId", "title", "type", "source", "stage", "group",
    "documentNumber", "field", "basis", "issueDate", "effectiveDate",
    "name", "contentType", "size", "generation", "md5Hash",
  ],
  getSharedResourceDownloadUrl: ["resourceId", "fileId"],
  saveProjects: ["projects", "expectedRevision", "archivedProjectIds"],
  loadProjectIndex: [],
  loadProjectDetails: ["projectId"],
  saveProjectDetails: ["projectId", "payload", "expectedRevision"],
  saveProjectWorkItem: ["projectId", "workItemId", "payload", "expectedRevision"],
  saveProjectSchedule: ["projectId", "payload", "expectedScheduleRevision"],
  saveProjectResult: ["projectId", "resultId", "payload"],
  loadProjectHistory: ["projectId"],
  acceptProjectScheduleProposal: ["projectId", "proposalId", "expectedRevision", "reason"],
  saveProjectScheduleVersion: ["projectId", "expectedRevision", "kind", "revisionName", "setAsBaseline", "directChangeCount"],
  ensureActiveProjectMarker: ["projectId"],
  archiveProject: ["projectId", "archived", "expectedRevision", "reason"],
  saveProjectComment: ["projectId", "stepId", "itemIndex", "comment", "iterationId"],
  deleteProjectWithHistory: ["projectId", "expectedRevision"],
  listDeletedProjects: ["pageSize", "cursor"],
  permanentlyDeleteProjects: ["projectIds", "confirmation"],
  finalizeWorkItemUpload: [
    "workItemId", "recordType", "recordId", "fileId", "name", "contentType",
    "size", "generation", "md5Hash",
  ],
  getWorkItemDownloadUrl: ["workItemId", "recordType", "recordId", "fileId"],
  saveWorkItemDocument: ["workItemId", "document", "reopenForRevision", "expectedStateRevision"],
  listProjectAcceptanceResults: ["projectId"],
  addProjectAcceptanceResultIteration: ["projectId", "stepId"],
  removeProjectAcceptanceResultIteration: ["projectId", "stepId", "iterationId"],
  createProjectAcceptanceResultUploadUrl: ["projectId", "itemId", "fileId", "name", "contentType", "size"],
  finalizeProjectAcceptanceResultUpload: ["projectId", "itemId", "fileId", "name", "contentType", "size"],
  saveProjectAcceptanceResult: ["projectId", "itemId", "expectedStateRevision", "number", "subject", "sharePointUrl", "sharePointUrls", "files"],
  getProjectAcceptanceResultDownloadUrl: ["projectId", "itemId", "fileId"],
  assignWorkItem: [
    "projectId", "stepId", "itemKey", "title", "assigneeUids", "expectedStateRevision",
    "legacyAssigneeLabel", "legacyComment",
  ],
  assignWorkItems: ["items"],
  startWorkItem: ["workItemId", "expectedStateRevision"],
  checkInWorkItem: ["workItemId", "revisionId", "mode", "note", "files", "sharePointUrls", "actualCompletionDate", "expectedStateRevision"],
  reopenWorkItem: ["workItemId", "expectedStateRevision", "reason", "sourceDocumentId"],
  saveWorkItemSchedulePlan: [
    "projectId", "expectedScheduleRevision", "reason", "stepId", "stepSchedule",
    "workItems", "projectStartDate", "projectEndDate", "acceptDeadlineConflicts",
  ],
  updateMemberProfile: ["uid", "displayName", "email"],
  updateMemberRole: ["uid", "role", "reason"],
  setMemberStatus: ["uid", "status", "reason"],
  revokeMemberSessions: ["uid", "reason"],
  disableFirebasePasswordPolicyEnforcement: [],
  completeFirstActivation: [],
  bootstrapSession: [],
});
const preauthRateStore = new Map();

function safeAssignableAvatarImage(value) {
  const imageData = String(value || "").trim();
  return imageData.length >= 30 && imageData.length <= ASSIGNABLE_AVATAR_MAX_CHARS
    && ASSIGNABLE_AVATAR_PATTERN.test(imageData)
    && isWebpContainer(imageData)
    ? imageData
    : "";
}

function isWebpContainer(imageData) {
  try {
    const bytes = Buffer.from(imageData.slice(AVATAR_DATA_PREFIX.length), "base64");
    const chunkType = bytes.subarray(12, 16).toString("ascii");
    return bytes.length >= 16 && bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
      bytes.subarray(8, 12).toString("ascii") === "WEBP" &&
      ["VP8 ", "VP8L", "VP8X"].includes(chunkType);
  } catch {
    return false;
  }
}

function normalizeMemberAvatarImage(value) {
  const imageData = safeAssignableAvatarImage(value);
  if (!imageData) {
    fail("invalid-argument", "Ảnh đại diện phải là ảnh WebP đã tối ưu và không vượt quá 24 KB.");
  }
  return imageData;
}

async function loadSafeMemberAvatarImage(db, uid) {
  return (await loadMemberAvatarSummary(db, uid)).avatarImageData;
}

async function loadMemberAvatarSummary(db, uid) {
  try {
    const avatarSnapshot = await db.collection("dlegal_user_avatars").doc(uid).get();
    const rawImageData = String(avatarSnapshot.data()?.imageData || "").trim();
    return {
      avatarImageData: safeAssignableAvatarImage(rawImageData),
      avatarPresent: rawImageData.length >= 30 && rawImageData.length <= AVATAR_MAX_CHARS &&
        ASSIGNABLE_AVATAR_PATTERN.test(rawImageData),
    };
  } catch {
    // Avatar is optional. A failed lookup must never block member management.
    return { avatarImageData: "", avatarPresent: false };
  }
}

function getHeader(req, name) {
  const value = req?.headers?.[String(name).toLowerCase()];
  return Array.isArray(value) ? String(value[0] || "").trim() : String(value || "").trim();
}

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.end(JSON.stringify(payload));
}

function errorPayload(code, message, details = null) {
  return {
    error: {
      code,
      messageKey: `api.${String(code || "internal").trim().toLowerCase()}`,
      message,
      details: details === undefined ? null : details,
    },
  };
}

function requestId() {
  return crypto.randomBytes(9).toString("base64url");
}

function runtimeRegion() {
  return String(process.env.VERCEL_REGION || process.env.FUNCTION_REGION || "local").trim();
}

function serverTimingValue(timings, totalMs) {
  return [
    `auth;dur=${timings.auth}`,
    `rate_limit;dur=${timings.rateLimit}`,
    `action;dur=${timings.action}`,
    `total;dur=${totalMs}`,
  ].join(", ");
}

function getClientIp(req) {
  const forwarded = getHeader(req, "x-forwarded-for").split(",")[0].trim();
  return forwarded || req?.socket?.remoteAddress || "unknown";
}

function consumePreauthRateLimit(req, now = Date.now()) {
  const key = crypto.createHash("sha256").update(getClientIp(req), "utf8").digest("hex").slice(0, 24);
  if (preauthRateStore.size > 5000) {
    for (const [itemKey, value] of preauthRateStore.entries()) {
      if (now - value.startedAt >= PREAUTH_WINDOW_MS) preauthRateStore.delete(itemKey);
    }
  }
  const current = preauthRateStore.get(key);
  if (!current || now - current.startedAt >= PREAUTH_WINDOW_MS) {
    preauthRateStore.set(key, { startedAt: now, count: 1 });
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (current.count >= PREAUTH_MAX_REQUESTS) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((PREAUTH_WINDOW_MS - (now - current.startedAt)) / 1000)),
    };
  }
  current.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

function parseAllowedOrigins() {
  return new Set(
    String(process.env.DLEGAL_ALLOWED_ORIGINS || "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean),
  );
}

function requestHost(req) {
  return getHeader(req, "x-forwarded-host").split(",")[0].trim() || getHeader(req, "host");
}

function isAllowedOrigin(req) {
  const origin = getHeader(req, "origin");
  const fetchSite = getHeader(req, "sec-fetch-site").toLowerCase();
  if (!origin) return fetchSite !== "cross-site";
  if (origin === "null") return false;

  const configured = parseAllowedOrigins();
  if (configured.has(origin)) return true;
  if (fetchSite === "cross-site") return false;

  try {
    const parsed = new URL(origin);
    const host = requestHost(req).toLowerCase();
    if (!host || parsed.host.toLowerCase() !== host) return false;
    if (parsed.protocol === "https:") return true;
    return parsed.protocol === "http:" &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1" || parsed.hostname === "[::1]");
  } catch (_error) {
    return false;
  }
}

function applyCorsHeaders(req, res) {
  const origin = getHeader(req, "origin");
  if (origin && isAllowedOrigin(req)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "POST");
  res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type, X-Firebase-AppCheck");
}

function decodeRawJsonBody(raw) {
  const bytes = Buffer.isBuffer(raw) ? raw : Buffer.from(raw);
  if (bytes.length > MAX_BODY_BYTES) {
    fail("payload-too-large", "Nội dung yêu cầu vượt quá giới hạn cho phép.");
  }
  let text;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch (_error) {
    fail("invalid-argument", "Body JSON phải dùng mã hóa UTF-8 hợp lệ.");
  }
  try {
    return JSON.parse(text);
  } catch (_error) {
    fail("invalid-argument", "Body JSON không hợp lệ.");
  }
}

function readRawRequestBody(stream) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    const cleanup = () => {
      stream.removeListener("data", onData);
      stream.removeListener("end", onEnd);
      stream.removeListener("error", onError);
      stream.removeListener("aborted", onAborted);
    };
    const onData = (chunk) => {
      const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += bytes.length;
      if (totalBytes > MAX_BODY_BYTES) {
        cleanup();
        reject(new DomainError("payload-too-large", "Nội dung yêu cầu vượt quá giới hạn cho phép."));
        return;
      }
      chunks.push(bytes);
    };
    const onEnd = () => {
      cleanup();
      resolve(Buffer.concat(chunks, totalBytes));
    };
    const onError = () => {
      cleanup();
      reject(new DomainError("invalid-argument", "Không thể đọc Body JSON."));
    };
    const onAborted = () => {
      cleanup();
      reject(new DomainError("invalid-argument", "Yêu cầu đã bị hủy khi đọc Body JSON."));
    };
    stream.on("data", onData);
    stream.once("end", onEnd);
    stream.once("error", onError);
    stream.once("aborted", onAborted);
  });
}

async function readRequestBody(req) {
  const body = req?.body;
  if (Buffer.isBuffer(body) || body instanceof Uint8Array) {
    return decodeRawJsonBody(body);
  }
  if (typeof body === "string") return decodeRawJsonBody(Buffer.from(body, "utf8"));
  if (body && typeof body === "object" && typeof body.on === "function") {
    return decodeRawJsonBody(await readRawRequestBody(body));
  }
  if (body !== undefined) return body;
  if (req && typeof req.on === "function") {
    return decodeRawJsonBody(await readRawRequestBody(req));
  }
  return body;
}

async function parseBody(req) {
  const contentType = getHeader(req, "content-type").split(";", 1)[0].trim().toLowerCase();
  if (contentType !== "application/json") {
    fail("invalid-argument", "Content-Type phải là application/json.");
  }
  const declaredSize = Number(getHeader(req, "content-length") || 0);
  if (Number.isFinite(declaredSize) && declaredSize > MAX_BODY_BYTES) {
    fail("payload-too-large", "Nội dung yêu cầu vượt quá giới hạn cho phép.");
  }

  const body = await readRequestBody(req);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    fail("invalid-argument", "Body JSON không hợp lệ.");
  }
  if (Buffer.byteLength(JSON.stringify(body), "utf8") > MAX_BODY_BYTES) {
    fail("payload-too-large", "Nội dung yêu cầu vượt quá giới hạn cho phép.");
  }

  const keys = Object.keys(body);
  if (keys.some((key) => key !== "action" && key !== "data")) {
    fail("invalid-argument", "Yêu cầu chứa trường không được hỗ trợ.");
  }
  if (typeof body.action !== "string" || !ACTIONS.has(body.action)) {
    fail("not-found", "Thao tác quản trị không tồn tại.");
  }
  const data = body.data === undefined || body.data === null ? {} : asObject(body.data);
  const allowedFields = ACTION_DATA_FIELDS[body.action] || [];
  const unsupportedFields = Object.keys(data).filter((key) => !allowedFields.includes(key));
  if (unsupportedFields.length > 0) {
    fail("invalid-argument", "Dữ liệu chứa trường không được hỗ trợ.", {
      fields: unsupportedFields.slice(0, 10),
    });
  }
  if (body.action === "importWorkspaceMembers") {
    const hasRows = Object.prototype.hasOwnProperty.call(data, "rows");
    const hasMembers = Object.prototype.hasOwnProperty.call(data, "members");
    if (hasRows === hasMembers) {
      fail("invalid-argument", "Chỉ cung cấp một trường rows hoặc members.");
    }
  }
  return { action: body.action, data };
}

function assertPasswordSession(token) {
  if (token?.firebase?.sign_in_provider !== "password") {
    fail("permission-denied", "DLegal chỉ chấp nhận đăng nhập bằng email và mật khẩu.");
  }
}

function isInvalidCredentialError(error) {
  const code = String(
    error?.code ||
    error?.errorInfo?.code ||
    "",
  ).trim().toLowerCase();
  return new Set([
    "app-check/app-check-token-expired",
    "app-check/invalid-argument",
    "app-check/invalid-token",
    "app-check/missing-token",
    "auth/argument-error",
    "auth/id-token-expired",
    "auth/id-token-revoked",
    "auth/invalid-id-token",
    "auth/user-disabled",
    "auth/user-not-found",
  ]).has(code);
}

async function authenticateRequest(req, dependencies) {
  const idToken = getBearerToken(req);
  if (!idToken) fail("unauthenticated", "Bạn cần đăng nhập để tiếp tục.");

  let decodedToken;
  try {
    decodedToken = await dependencies.verifyIdToken(idToken);
  } catch (error) {
    if (!isInvalidCredentialError(error)) {
      fail("unavailable", "Dịch vụ xác thực tạm thời chưa phản hồi. Vui lòng thử lại.");
    }
    fail("unauthenticated", "Phiên đăng nhập không hợp lệ hoặc đã hết hạn.");
  }
  const uid = String(decodedToken?.uid || decodedToken?.sub || "").trim();
  if (!uid) fail("unauthenticated", "Phiên đăng nhập không hợp lệ.");

  let email;
  try {
    // normalizeEmail kiểm tra chính xác hai miền dacvn.com.vn và dinco.com.vn.
    email = normalizeEmail(decodedToken?.email || "");
  } catch (_error) {
    fail("permission-denied", "Tài khoản không thuộc danh sách email công ty được phép.");
  }
  assertPasswordSession(decodedToken);
  try {
    await dependencies.verifyAppCheck(req);
  } catch (error) {
    if (!isInvalidCredentialError(error)) {
      fail("unavailable", "Dịch vụ xác minh thiết bị tạm thời chưa phản hồi. Vui lòng thử lại.");
    }
    // App Check chặn yêu cầu nhưng không có nghĩa phiên Firebase Auth của người
    // dùng đã hỏng. Dùng mã riêng để giao diện giữ phiên và cho phép thử lại,
    // tránh biến lỗi cấu hình/trình duyệt thành vòng đăng xuất - đăng nhập.
    fail("app-check-invalid", "Không thể xác minh trình duyệt. Vui lòng tải lại và thử lại.");
  }
  return {
    uid,
    email,
    token: decodedToken,
    callableRequest: {
      auth: {
        uid,
        token: decodedToken,
      },
    },
  };
}

function ratePolicy(action) {
  if (action === "importWorkspaceMembers" || action === "resendSetupEmail") {
    return { windowMs: 10 * 60 * 1000, maximum: 5 };
  }
  if (action === "createWorkspaceMember") {
    return { windowMs: 10 * 60 * 1000, maximum: 30 };
  }
  if (action === "revokeMemberSessions") {
    return { windowMs: 60 * 1000, maximum: 10 };
  }
  if (ADMIN_ACTIONS.has(action)) {
    return { windowMs: 60 * 1000, maximum: 60 };
  }
  return { windowMs: 60 * 1000, maximum: 90 };
}

async function consumeActorRateLimit(db, identity, action, nowMs = Date.now()) {
  const policy = ratePolicy(action);
  const windowStart = Math.floor(nowMs / policy.windowMs) * policy.windowMs;
  const hash = crypto.createHash("sha256")
    .update(`${identity.uid}:${action}:${windowStart}`, "utf8")
    .digest("hex")
    .slice(0, 48);
  const ref = db.collection(RATE_LIMIT_COLLECTION).doc(`rpc_${hash}`);

  let retryAfterSeconds = 0;
  await db.runTransaction(async (transaction) => {
    const snap = await transaction.get(ref);
    const count = snap.exists ? Number(snap.data()?.count || 0) : 0;
    if (count >= policy.maximum) {
      retryAfterSeconds = Math.max(1, Math.ceil((windowStart + policy.windowMs - nowMs) / 1000));
      return;
    }
    const payload = {
      uidHash: crypto.createHash("sha256").update(identity.uid, "utf8").digest("hex").slice(0, 32),
      action,
      windowStart: Timestamp.fromMillis(windowStart),
      count: count + 1,
      updatedAt: Timestamp.fromMillis(nowMs),
      expiresAt: Timestamp.fromMillis(windowStart + policy.windowMs + 24 * 60 * 60 * 1000),
      schemaVersion: 1,
    };
    if (snap.exists) transaction.update(ref, payload);
    else transaction.create(ref, payload);
  });
  if (retryAfterSeconds > 0) {
    fail(
      "resource-exhausted",
      "Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau.",
      { retryAfterSeconds },
    );
  }
}

function normalizeCreateInput(data) {
  const input = asObject(data);
  const email = normalizeEmail(input.email);
  return {
    email,
    password: normalizeInitialPassword(input.password),
    displayName: normalizeDisplayName(
      input.displayName === undefined || input.displayName === null || input.displayName === ""
        ? deriveDisplayNameFromEmail(email)
        : input.displayName,
    ),
    role: normalizeRole(
      input.role === undefined || input.role === null || input.role === ""
        ? "viewer"
        : input.role,
    ),
  };
}

function deriveDisplayNameFromEmail(email) {
  const localPart = String(email).slice(0, String(email).lastIndexOf("@"));
  const words = localPart
    .replace(/[._+\-]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
  const title = words.replace(/(^|\s)([a-z])/g, (_match, prefix, letter) =>
    `${prefix}${letter.toUpperCase()}`,
  );
  return (title || localPart).slice(0, LIMITS.displayName).trim();
}

function normalizeImportRowsWithDefaults(value) {
  if (!Array.isArray(value)) return normalizeImportRows(value);
  const prepared = value.map((rawRow, index) => {
    const row = typeof rawRow === "string"
      ? { email: rawRow }
      : asObject(rawRow, `Dòng ${index + 1}`);
    const unsupportedFields = Object.keys(row).filter(
      (key) => !["email", "displayName", "role"].includes(key),
    );
    if (unsupportedFields.length > 0) {
      fail("invalid-argument", `Dòng ${index + 1} chứa trường không được hỗ trợ.`, {
        fields: unsupportedFields.slice(0, 10),
      });
    }
    const email = normalizeEmail(row.email);
    return {
      email,
      displayName:
        row.displayName === undefined || row.displayName === null || row.displayName === ""
          ? deriveDisplayNameFromEmail(email)
          : row.displayName,
      role:
        row.role === undefined || row.role === null || row.role === ""
          ? "viewer"
          : row.role,
    };
  });
  return normalizeImportRows(prepared);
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

async function countActiveOwners(db, transaction) {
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

function importRowsDigest(rows) {
  return crypto.createHash("sha256")
    .update(JSON.stringify(rows), "utf8")
    .digest("hex");
}

function hashIdentifier(value) {
  return crypto.createHash("sha256").update(String(value || ""), "utf8").digest("hex").slice(0, 24);
}

async function writeOperationalAudit(dependencies, actor, action, metadata) {
  try {
    await dependencies.writeAudit(dependencies.db, actor, action, null, metadata);
  } catch (error) {
    console.error("[auth-rpc] Operational audit write failed", {
      action,
      errorCode: String(error?.code || error?.name || "unknown").slice(0, 80),
    });
  }
}

async function manager(identity, dependencies, { recentAuth = true } = {}) {
  const actor = await dependencies.loadCaller(
    dependencies.db,
    identity.callableRequest,
    { manager: true, recentAuth },
  );
  if (identity.token?.email_verified !== true) {
    fail("permission-denied", "Tài khoản quản trị chưa xác minh email.");
  }
  return actor;
}

function authSettings() {
  return {
    apiKey: String(process.env.AUTH_WEB_API_KEY || process.env.FIREBASE_WEB_API_KEY || "").trim(),
    continueUrl: String(
      process.env.AUTH_CONTINUE_URL ||
      process.env.FIREBASE_AUTH_CONTINUE_URL ||
      process.env.DLEGAL_AUTH_CONTINUE_URL ||
      "https://legal.dacvn.top/auth/action",
    ).trim(),
  };
}

function runtimeFeatureFlags() {
  return {
    // Never advertise v2 reads to clients until dual-write parity has been
    // explicitly confirmed for this deployment.
    projectDataSplit: isSplitEnabled(process.env) && isProjectDataSplitReady(process.env),
  };
}

async function buildActiveActivationSession(
  dependencies,
  target,
  identity,
  { alreadyActivated = true } = {},
) {
  if (target.raw?.emailVerified !== true) {
    fail("permission-denied", "Hồ sơ thành viên chưa được kích hoạt đầy đủ.");
  }
  let authUser = await dependencies.auth.getUser(target.uid);
  if (authUser.disabled === true) {
    fail("permission-denied", "Tài khoản xác thực đang bị khóa.");
  }
  if (authUser.emailVerified !== true) {
    authUser = await dependencies.auth.updateUser(
      target.uid,
      { emailVerified: true },
    );
  }
  const actor = await attachActorPermissions(dependencies.db, {
    uid: target.uid,
    email: target.email,
    displayName: target.raw.displayName,
    role: target.role,
    status: "active",
    emailVerified: true,
  });
  const claimsState = await ensureDlegalClaims(
    dependencies.auth,
    target,
    identity.token,
  );
  return {
    member: {
      uid: target.uid,
      email: target.email,
      displayName: target.raw.displayName,
      role: target.role,
      status: "active",
      emailVerified: true,
      mfaRequired: roleRequiresTotp(target.role),
      mfaEnrolled: false,
      permissions: actor.permissions,
      policyRevision: actor.policyRevision,
    },
    activationRequired: false,
    refreshTokenRequired:
      identity.token?.email_verified !== true ||
      claimsState.refreshTokenRequired,
    mfaEnrollmentRequired: roleRequiresTotp(target.role),
    alreadyActivated,
    featureFlags: runtimeFeatureFlags(),
  };
}

function createActionExecutor(overrides = {}) {
  const dependencies = {
    db: overrides.db,
    auth: overrides.auth,
    loadCaller: overrides.loadCaller || loadCaller,
    loadMember: overrides.loadMember || loadMember,
    provisionMember: overrides.provisionMember || provisionMember,
    dispatchPasswordSetupEmail: overrides.dispatchPasswordSetupEmail || dispatchPasswordSetupEmail,
    writeAudit: overrides.writeAudit || writeAudit,
    saveOrganization: overrides.saveOrganization || saveOrganizationRecord,
    archiveOrganization: overrides.archiveOrganization || archiveOrganizationRecord,
    createOrganizationAttachmentDownloadUrl:
      overrides.createOrganizationAttachmentDownloadUrl || createOrganizationAttachmentDownloadUrl,
    createSharedResourceDownloadUrl:
      overrides.createSharedResourceDownloadUrl || createSharedResourceDownloadUrl,
    createSharedResourceUploadUrl:
      overrides.createSharedResourceUploadUrl || createSharedResourceUploadUrlRecord,
    finalizeSharedResourceSignedUpload:
      overrides.finalizeSharedResourceSignedUpload || finalizeSharedResourceSignedUploadRecord,
    finalizeSharedResourceUpload:
      overrides.finalizeSharedResourceUpload || finalizeSharedResourceUploadRecord,
    saveProjects: overrides.saveProjects || saveProjectsAggregate,
    loadProjectIndex: overrides.loadProjectIndex || readProjectIndex,
    loadProjectDetails: overrides.loadProjectDetails || readProjectDetails,
    saveProjectDetails: overrides.saveProjectDetails || saveProjectDetailsRecord,
    saveProjectWorkItem: overrides.saveProjectWorkItem || saveProjectWorkItemRecord,
    saveProjectSchedule: overrides.saveProjectSchedule || saveProjectScheduleRecord,
    saveProjectResult: overrides.saveProjectResult || saveProjectResultRecord,
    loadProjectHistory: overrides.loadProjectHistory || loadProjectHistoryRecord,
    acceptProjectScheduleProposal:
      overrides.acceptProjectScheduleProposal || acceptProjectScheduleProposalRecord,
    saveProjectScheduleVersion:
      overrides.saveProjectScheduleVersion || saveProjectScheduleVersionRecord,
    ensureActiveProjectMarker:
      overrides.ensureActiveProjectMarker || ensureActiveProjectMarkerRecord,
    archiveProject: overrides.archiveProject || archiveProjectRecord,
    saveProjectComment: overrides.saveProjectComment || saveProjectCommentRecord,
    deleteProjectWithHistory:
      overrides.deleteProjectWithHistory || deleteProjectWithHistoryRecord,
    listDeletedProjects: overrides.listDeletedProjects || listDeletedProjectsRecord,
    permanentlyDeleteProjects:
      overrides.permanentlyDeleteProjects || permanentlyDeleteProjectsRecord,
    createWorkItemDownloadUrl:
      overrides.createWorkItemDownloadUrl || createWorkItemDownloadUrl,
    finalizeWorkItemUpload:
      overrides.finalizeWorkItemUpload || finalizeWorkItemUploadRecord,
    saveWorkItemDocument:
      overrides.saveWorkItemDocument || saveWorkItemDocumentRecord,
    listProjectAcceptanceResults:
      overrides.listProjectAcceptanceResults || listProjectAcceptanceResultsRecord,
    addProjectAcceptanceResultIteration:
      overrides.addProjectAcceptanceResultIteration || addProjectAcceptanceResultIterationRecord,
    removeProjectAcceptanceResultIteration:
      overrides.removeProjectAcceptanceResultIteration || removeProjectAcceptanceResultIterationRecord,
    createProjectAcceptanceResultUploadUrl:
      overrides.createProjectAcceptanceResultUploadUrl || createProjectAcceptanceResultUploadUrlRecord,
    finalizeProjectAcceptanceResultUpload:
      overrides.finalizeProjectAcceptanceResultUpload || finalizeProjectAcceptanceResultUploadRecord,
    saveProjectAcceptanceResult:
      overrides.saveProjectAcceptanceResult || saveProjectAcceptanceResultRecord,
    getProjectAcceptanceResultDownloadUrl:
      overrides.getProjectAcceptanceResultDownloadUrl || getProjectAcceptanceResultDownloadUrlRecord,
    assignWorkItem:
      overrides.assignWorkItem || assignWorkItemRecord,
    assignWorkItems:
      overrides.assignWorkItems || assignWorkItemsRecord,
    startWorkItem: overrides.startWorkItem || startWorkItemRecord,
    checkInWorkItem:
      overrides.checkInWorkItem || checkInWorkItemRecord,
    reopenWorkItem: overrides.reopenWorkItem || reopenWorkItemRecord,
    saveWorkItemSchedulePlan:
      overrides.saveWorkItemSchedulePlan || saveWorkItemSchedulePlanRecord,
    disableFirebasePasswordPolicyEnforcement:
      overrides.disableFirebasePasswordPolicyEnforcement || disableFirebasePasswordPolicyEnforcement,
    listRolePolicies: overrides.listRolePolicies || listRolePoliciesRecord,
    updateRolePolicy: overrides.updateRolePolicy || updateRolePolicyRecord,
    getDefaultScheduleTemplate:
      overrides.getDefaultScheduleTemplate || getDefaultScheduleTemplateRecord,
    listDefaultScheduleTemplateRevisions:
      overrides.listDefaultScheduleTemplateRevisions || listDefaultScheduleTemplateRevisionsRecord,
    getDefaultScheduleTemplateRevision:
      overrides.getDefaultScheduleTemplateRevision || getDefaultScheduleTemplateRevisionRecord,
    activateDefaultScheduleTemplateRevision:
      overrides.activateDefaultScheduleTemplateRevision || activateDefaultScheduleTemplateRevisionRecord,
    saveDefaultScheduleTemplate:
      overrides.saveDefaultScheduleTemplate || saveDefaultScheduleTemplateRecord,
    renameDefaultScheduleTemplateRevision:
      overrides.renameDefaultScheduleTemplateRevision || renameDefaultScheduleTemplateRevisionRecord,
    deleteDefaultScheduleTemplateRevision:
      overrides.deleteDefaultScheduleTemplateRevision || deleteDefaultScheduleTemplateRevisionRecord,
    listIndustrialZones: overrides.listIndustrialZones || listIndustrialZonesRecord,
    saveIndustrialZone: overrides.saveIndustrialZone || saveIndustrialZoneRecord,
    setIndustrialZoneStatus: overrides.setIndustrialZoneStatus || setIndustrialZoneStatusRecord,
    submitIndustrialZoneSuggestion:
      overrides.submitIndustrialZoneSuggestion || submitIndustrialZoneSuggestionRecord,
    listMyProjectAccess: overrides.listMyProjectAccess || listMyProjectAccessRecord,
    getLegalTaxonomy: overrides.getLegalTaxonomy || getLegalTaxonomyRecord,
    getGovernanceOverview: overrides.getGovernanceOverview || getGovernanceOverviewRecord,
    getDefaultProjectWorkflowTemplate:
      overrides.getDefaultProjectWorkflowTemplate || getDefaultProjectWorkflowTemplateRecord,
    listRoadmapRevisions: overrides.listRoadmapRevisions || listRoadmapRevisionsRecord,
    getRoadmapRevision: overrides.getRoadmapRevision || getRoadmapRevisionRecord,
    deleteRoadmapRevision: overrides.deleteRoadmapRevision || deleteRoadmapRevisionRecord,
    saveRoadmap: overrides.saveRoadmap || saveRoadmapRecord,
    renameRoadmapRevision: overrides.renameRoadmapRevision || renameRoadmapRevisionRecord,
    saveGovernanceSetting: overrides.saveGovernanceSetting || saveGovernanceSettingRecord,
    saveDepartment: overrides.saveDepartment || saveDepartmentRecord,
    saveProjectAccess: overrides.saveProjectAccess || saveProjectAccessRecord,
    removeProjectAccess: overrides.removeProjectAccess || removeProjectAccessRecord,
    listAuditEvents: overrides.listAuditEvents || listAuditEventsRecord,
    getExecutiveAnalytics: overrides.getExecutiveAnalytics || getExecutiveAnalyticsRecord,
    app: overrides.app,
    bucket: overrides.bucket,
  };

  return async function executeAction(action, data, identity) {
    if (action === "listMyProjectAccess") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      return dependencies.listMyProjectAccess({ db: dependencies.db, actor });
    }

    if (action === "getLegalTaxonomy") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      return dependencies.getLegalTaxonomy({ db: dependencies.db, actor });
    }

    if (action === "getGovernanceOverview") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      return dependencies.getGovernanceOverview({ db: dependencies.db, actor });
    }

    if (action === "saveRoadmap") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: true },
      );
      const result = await dependencies.saveRoadmap({
        db: dependencies.db,
        actor,
        nodes: data.nodes,
        expectedRevision: data.expectedRevision,
        reason: data.reason,
        revisionName: data.revisionName,
        now: Timestamp.now(),
      });
      await writeOperationalAudit(dependencies, actor, "governance.roadmap_save", {
        revision: result.revision,
        nodeCount: result.nodes?.length || 0,
      });
      return result;
    }

    if (action === "renameRoadmapRevision") {
      const actor = await dependencies.loadCaller(dependencies.db, identity.callableRequest, { recentAuth: true });
      const result = await dependencies.renameRoadmapRevision({
        db: dependencies.db,
        actor,
        revision: data.revision,
        revisionName: data.revisionName,
        now: Timestamp.now(),
      });
      await writeOperationalAudit(dependencies, actor, "governance.roadmap_revision_rename", result);
      return result;
    }

    if (action === "saveGovernanceSetting") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: true },
      );
      const result = await dependencies.saveGovernanceSetting({
        db: dependencies.db,
        actor,
        scope: data.scope,
        value: data.value,
        expectedRevision: data.expectedRevision,
        reason: data.reason,
        now: Timestamp.now(),
      });
      await writeOperationalAudit(dependencies, actor, `governance.${String(data.scope || "").slice(0, 40)}_save`, {
        revision: result.revision,
      });
      return result;
    }

    if (action === "renameDefaultScheduleTemplateRevision") {
      const actor = await dependencies.loadCaller(dependencies.db, identity.callableRequest, { recentAuth: true });
      const result = await dependencies.renameDefaultScheduleTemplateRevision({
        db: dependencies.db,
        actor,
        revision: data.revision,
        revisionName: data.revisionName,
        now: Timestamp.now(),
      });
      await writeOperationalAudit(dependencies, actor, "schedule_template.revision_rename", result);
      return result;
    }

    if (action === "saveDepartment") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: true },
      );
      const result = await dependencies.saveDepartment({
        db: dependencies.db,
        actor,
        input: data.department,
        now: Timestamp.now(),
      });
      await writeOperationalAudit(dependencies, actor, "governance.department_save", {
        departmentRef: hashIdentifier(result.id),
        revision: result.revision,
      });
      return result;
    }

    if (action === "saveProjectAccess") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: true },
      );
      const result = await dependencies.saveProjectAccess({
        db: dependencies.db,
        actor,
        input: data,
        now: Timestamp.now(),
      });
      await writeOperationalAudit(dependencies, actor, "governance.project_access_save", {
        projectRef: hashIdentifier(result.projectId),
        memberRef: hashIdentifier(result.uid),
        role: result.role,
        revision: result.revision,
      });
      return result;
    }

    if (action === "removeProjectAccess") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: true },
      );
      const result = await dependencies.removeProjectAccess({
        db: dependencies.db,
        actor,
        projectId: data.projectId,
        uid: data.uid,
        expectedRevision: data.expectedRevision,
        now: Timestamp.now(),
      });
      await writeOperationalAudit(dependencies, actor, "governance.project_access_remove", {
        projectRef: hashIdentifier(result.projectId),
        memberRef: hashIdentifier(result.uid),
      });
      return result;
    }

    if (action === "listAuditEvents") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      return dependencies.listAuditEvents({
        db: dependencies.db,
        actor,
        pageSize: data.pageSize,
        cursor: data.cursor,
        action: data.action,
      });
    }

    if (action === "getExecutiveAnalytics") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      return dependencies.getExecutiveAnalytics({ db: dependencies.db, actor, now: new Date() });
    }

    if (action === "listIndustrialZones") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      return dependencies.listIndustrialZones({ db: dependencies.db, actor });
    }

    if (action === "saveIndustrialZone") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      const result = await dependencies.saveIndustrialZone({
        db: dependencies.db,
        actor,
        input: data,
        now: Timestamp.now(),
      });
      await writeOperationalAudit(
        dependencies,
        actor,
        `industrial_zone.${result.operation}`,
        {
          zoneRef: hashIdentifier(result.zone.id),
          status: result.zone.status,
          projectsRevision: result.projectsRevision || null,
        },
      );
      return result;
    }

    if (action === "setIndustrialZoneStatus") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      const result = await dependencies.setIndustrialZoneStatus({
        db: dependencies.db,
        actor,
        id: data.id,
        expectedRevision: data.expectedRevision,
        status: data.status,
        now: Timestamp.now(),
      });
      await writeOperationalAudit(
        dependencies,
        actor,
        `industrial_zone.status_${result.zone.status}`,
        {
          zoneRef: hashIdentifier(result.zone.id),
          projectsRevision: result.projectsRevision || null,
        },
      );
      return result;
    }

    if (action === "submitIndustrialZoneSuggestion") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      const result = await dependencies.submitIndustrialZoneSuggestion({
        db: dependencies.db,
        actor,
        input: data,
        now: Timestamp.now(),
      });
      if (result.created) {
        await writeOperationalAudit(
          dependencies,
          actor,
          "industrial_zone.suggestion_create",
          { zoneRef: hashIdentifier(result.zone.id) },
        );
      }
      return result;
    }

    if (action === "getDefaultScheduleTemplate") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      return dependencies.getDefaultScheduleTemplate({
        db: dependencies.db,
        actor,
      });
    }

    if (action === "getDefaultProjectWorkflowTemplate") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      return dependencies.getDefaultProjectWorkflowTemplate({
        db: dependencies.db,
        actor,
      });
    }

    if (action === "listDefaultScheduleTemplateRevisions") {
      const actor = await dependencies.loadCaller(dependencies.db, identity.callableRequest, { recentAuth: false });
      return dependencies.listDefaultScheduleTemplateRevisions({ db: dependencies.db, actor });
    }

    if (action === "getDefaultScheduleTemplateRevision") {
      const actor = await dependencies.loadCaller(dependencies.db, identity.callableRequest, { recentAuth: false });
      return dependencies.getDefaultScheduleTemplateRevision({ db: dependencies.db, actor, revision: data.revision });
    }

    if (action === "activateDefaultScheduleTemplateRevision") {
      const actor = await dependencies.loadCaller(dependencies.db, identity.callableRequest, { recentAuth: true });
      const result = await dependencies.activateDefaultScheduleTemplateRevision({
        db: dependencies.db,
        actor,
        revision: data.revision,
        expectedRevision: data.expectedRevision,
        now: Timestamp.now(),
      });
      await writeOperationalAudit(dependencies, actor, "schedule_template.revision_activate", {
        revision: result.revision,
        stateRevision: result.stateRevision,
      });
      return result;
    }

    if (action === "saveDefaultScheduleTemplate") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: true },
      );
      const result = await dependencies.saveDefaultScheduleTemplate({
        db: dependencies.db,
        actor,
        template: data.template,
        expectedRevision: data.expectedRevision,
        reason: data.reason,
        revisionName: data.revisionName,
        now: Timestamp.now(),
      });
      await writeOperationalAudit(
        dependencies,
        actor,
        "schedule_template.default_update",
        { revision: result.revision },
      );
      return result;
    }

    if (action === "listRoadmapRevisions") {
      const actor = await dependencies.loadCaller(dependencies.db, identity.callableRequest, { recentAuth: false });
      return dependencies.listRoadmapRevisions({ db: dependencies.db, actor });
    }

    if (action === "getRoadmapRevision") {
      const actor = await dependencies.loadCaller(dependencies.db, identity.callableRequest, { recentAuth: true });
      return dependencies.getRoadmapRevision({ db: dependencies.db, actor, revision: data.revision });
    }

    if (action === "deleteRoadmapRevision") {
      const actor = await dependencies.loadCaller(dependencies.db, identity.callableRequest, { recentAuth: true });
      const result = await dependencies.deleteRoadmapRevision({ db: dependencies.db, actor, revision: data.revision });
      await writeOperationalAudit(dependencies, actor, "governance.roadmap_revision_delete", { revision: result.revision });
      return result;
    }

    if (action === "deleteDefaultScheduleTemplateRevision") {
      const actor = await dependencies.loadCaller(dependencies.db, identity.callableRequest, { recentAuth: true });
      const result = await dependencies.deleteDefaultScheduleTemplateRevision({ db: dependencies.db, actor, revision: data.revision });
      await writeOperationalAudit(dependencies, actor, "schedule_template.default_revision_delete", { revision: result.revision });
      return result;
    }

    if (action === "listRolePolicies") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      return dependencies.listRolePolicies({
        db: dependencies.db,
        actor,
      });
    }

    if (action === "updateRolePolicy") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: true },
      );
      if (actor.role !== "owner") {
        fail("permission-denied", "Chỉ Owner được thay đổi quyền của vai trò.");
      }
      const reason = normalizeReason(data.reason);
      const result = await dependencies.updateRolePolicy({
        db: dependencies.db,
        actor,
        role: data.role,
        permissions: data.permissions,
        expectedRevision: data.expectedRevision,
        reason,
        now: Timestamp.now(),
      });
      const affectedSnapshot = await dependencies.db.collection(COLLECTIONS.members)
        .where("role", "==", result.role)
        .get();
      const affectedMemberCount = affectedSnapshot.docs.length;
      await dependencies.writeAudit(
        dependencies.db,
        actor,
        "role_policy.update",
        null,
        {
          role: result.role,
          permissionCount: result.permissions.length,
          revision: result.revision,
          affectedMemberCount,
          reason,
        },
      );
      return {
        ...result,
        affectedMemberCount,
        sessionsRevoked: false,
      };
    }

    if (action === "disableFirebasePasswordPolicyEnforcement") {
      const actor = await manager(identity, dependencies);
      if (actor.role !== "owner") {
        fail("permission-denied", "Chỉ Owner được thay đổi Firebase Password Policy.");
      }
      const result = await dependencies.disableFirebasePasswordPolicyEnforcement({
        app: dependencies.app || getAdminApp(),
        projectId: String(process.env.FIREBASE_PROJECT_ID || "dlegal-7678-c7a28").trim(),
      });
      await dependencies.writeAudit(
        dependencies.db,
        actor,
        "firebase_password_policy.enforcement_disabled",
        null,
        { enforcementState: result.enforcementState },
      );
      return result;
    }

    if (action === "createWorkspaceMember") {
      const actor = await manager(identity, dependencies);
      const input = normalizeCreateInput(data);
      assertMayAssignRole(actor.role, input.role);
      const result = await dependencies.provisionMember({
        db: dependencies.db,
        auth: dependencies.auth,
        actor,
        input,
        ...authSettings(),
      });
      await dependencies.writeAudit(
        dependencies.db,
        actor,
        "workspace_member.create",
        result,
        {
          role: input.role,
          outcome: result.status,
          setupEmailSent: result.setupEmailSent,
          initialPasswordSet: result.initialPasswordSet === true,
        },
      );
      return result;
    }

    if (action === "importWorkspaceMembers") {
      const actor = await manager(identity, dependencies);
      const rawRows = Object.prototype.hasOwnProperty.call(data, "rows")
        ? data.rows
        : data.members;
      const rows = normalizeImportRowsWithDefaults(rawRows);
      const idempotencyKey = normalizeIdempotencyKey(data.idempotencyKey);
      for (const row of rows) assertMayAssignRole(actor.role, row.role);
      const inputDigest = importRowsDigest(rows);

      const jobHash = crypto.createHash("sha256")
        .update(`${actor.uid}:${idempotencyKey}`, "utf8")
        .digest("hex")
        .slice(0, 48);
      const jobId = `import_${jobHash}`;
      const jobRef = dependencies.db.collection(COLLECTIONS.provisionJobs).doc(jobId);
      const existing = await jobRef.get();
      if (existing.exists) {
        const saved = existing.data() || {};
        if (saved.inputDigest && saved.inputDigest !== inputDigest) {
          fail("invalid-argument", "Khóa chống gửi trùng đã được dùng cho danh sách khác.");
        }
        return {
          jobId,
          status: saved.status || "processing",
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
          inputDigest,
          totalRows: rows.length,
          createdAt: startedAt,
          updatedAt: startedAt,
          expiresAt: ttlFromNow(TTL_DAYS.provisionJob),
        });
      } catch (error) {
        if (error?.code === 6 || error?.code === "already-exists") {
          const replay = await jobRef.get();
          const saved = replay.data() || {};
          if (saved.inputDigest && saved.inputDigest !== inputDigest) {
            fail("invalid-argument", "Khóa chống gửi trùng đã được dùng cho danh sách khác.");
          }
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
          const result = await dependencies.provisionMember({
            db: dependencies.db,
            auth: dependencies.auth,
            actor,
            input: row,
            ...authSettings(),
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
        emailFailed: results.filter(
          (item) => item.setupEmailSent === false && item.status === "created",
        ).length,
      };
      await jobRef.update({
        status: "completed",
        summary,
        results,
        completedAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
      await dependencies.writeAudit(
        dependencies.db,
        actor,
        "workspace_member.import",
        null,
        { jobId, ...summary },
      );
      return { jobId, status: "completed", summary, results, idempotentReplay: false };
    }

    if (action === "resendSetupEmail") {
      const actor = await manager(identity, dependencies);
      const target = await dependencies.loadMember(
        dependencies.db,
        normalizeTargetUid(data.uid),
      );
      assertMayManageTarget(actor.role, target.role);
      if (target.status !== "pending") {
        fail("failed-precondition", "Chỉ gửi lại email thiết lập cho tài khoản đang chờ kích hoạt.");
      }
      await dependencies.dispatchPasswordSetupEmail({
        ...authSettings(),
        email: target.email,
      });
      await dependencies.writeAudit(
        dependencies.db,
        actor,
        "workspace_member.setup_email_resend",
        safeTarget(target),
      );
      return { uid: target.uid, sent: true };
    }

    if (action === "listWorkspaceMembers") {
      // Reading the allowlist still requires an active Owner/Admin, but it must
      // not expire after the 10-minute step-up window used for mutations.
      await manager(identity, dependencies, { recentAuth: false });
      const requestedPageSize = data.pageSize === undefined && Number.isInteger(data.limit)
        ? Math.min(data.limit, 100)
        : data.pageSize;
      const pageSize = normalizePageSize(requestedPageSize);
      const cursor = normalizeCursor(data.cursor);
      let query = dependencies.db.collection(COLLECTIONS.members)
        .orderBy("normalizedEmail")
        .limit(pageSize + 1);
      if (cursor) query = query.startAfter(cursor);
      const snapshot = await query.get();
      const pageDocs = snapshot.docs.slice(0, pageSize);
      const authResult = pageDocs.length
        ? await dependencies.auth.getUsers(pageDocs.map((doc) => ({ uid: doc.id })))
        : { users: [] };
      const authByUid = new Map(authResult.users.map((user) => [user.uid, user]));
      const memberAvatars = await mapConcurrent(pageDocs, 12, async (doc) => {
        const avatar = await loadMemberAvatarSummary(dependencies.db, doc.id);
        return {
          ...memberResult(doc.id, doc.data(), authByUid.get(doc.id)),
          avatarImageData: avatar.avatarImageData,
          ...(avatar.avatarPresent ? { avatarPresent: true } : {}),
        };
      });
      const members = memberAvatars.map(({ avatarImageData, ...member }) => ({
        ...member,
        ...(avatarImageData ? { avatarImageData } : {}),
      }));
      return {
        members,
        nextCursor: snapshot.docs.length > pageSize ? members.at(-1)?.email || null : null,
      };
    }

    if (action === "listAssignableMembers") {
      // The assignment picker receives no email address. Pending members may
      // be assigned work before first login but cannot act on it until they
      // activate their account. Cursor is a UID, never an email address.
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      assertPermission(
        actor,
        PERMISSIONS.WORK_ITEM_ASSIGN,
        "Bạn không có quyền giao đầu việc.",
      );
      const pageSize = normalizePageSize(data.pageSize === undefined ? 100 : data.pageSize);
      const cursor = data.cursor === undefined || data.cursor === null || data.cursor === ""
        ? null
        : normalizeTargetUid(data.cursor);
      let query = dependencies.db.collection(COLLECTIONS.members)
        .orderBy("uid")
        .limit(pageSize + 1);
      if (cursor) query = query.startAfter(cursor);
      const snapshot = await query.get();
      const pageDocs = snapshot.docs.slice(0, pageSize);
      const rolePolicies = new Map(await Promise.all(
        ["owner", "admin", "moderator", "editor", "viewer"].map(async (role) => {
          const policy = await loadRolePolicy(dependencies.db, role);
          return [role, policy];
        }),
      ));
      const eligibleMembers = pageDocs
        .map((doc) => ({ docId: doc.id, data: doc.data() || {} }))
        .filter(({ docId, data: member }) => (
          isCanonicalMemberRecord(docId, member) &&
          (member.status === "pending" || (member.status === "active" && member.emailVerified === true)) &&
          rolePolicies.get(member.role)?.permissions?.includes(PERMISSIONS.WORK_ITEM_CHECK_IN) &&
          member.displayName.length <= LIMITS.displayName
        ))
      const members = (await Promise.all(eligibleMembers.map(async ({ docId, data: member }) => {
        const avatarImageData = await loadSafeMemberAvatarImage(dependencies.db, docId);
        return {
          uid: docId,
          displayName: member.displayName,
          role: member.role,
          activationPending: member.status === "pending",
          ...(avatarImageData ? { avatarImageData } : {}),
        };
      })))
        .sort((left, right) => left.displayName.localeCompare(right.displayName, "vi"));
      return {
        members,
        nextCursor: snapshot.docs.length > pageSize ? pageDocs.at(-1)?.id || null : null,
      };
    }

    if (action === "saveOrganization") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      return dependencies.saveOrganization({
        db: dependencies.db,
        bucket: dependencies.bucket,
        actor,
        input: data,
      });
    }

    if (action === "archiveOrganization") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      return dependencies.archiveOrganization({
        db: dependencies.db,
        actor,
        input: data,
      });
    }

    if (action === "getOrganizationAttachmentUrl") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      if (!dependencies.bucket) fail("unavailable", "Firebase Storage chưa sẵn sàng.");
      const result = await dependencies.createOrganizationAttachmentDownloadUrl({
        db: dependencies.db,
        bucket: dependencies.bucket,
        input: data,
      });
      await dependencies.writeAudit(
        dependencies.db,
        actor,
        "organization_attachment.download_url_issue",
        null,
        {
          fileRef: hashIdentifier(`${data.organizationId}:${data.fileId}`),
          expiresAt: result.expiresAt,
        },
      );
      return result;
    }

    if (action === "createSharedResourceUploadUrl") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      if (!dependencies.bucket) fail("unavailable", "Firebase Storage chưa sẵn sàng.");
      const result = await dependencies.createSharedResourceUploadUrl({
        db: dependencies.db,
        bucket: dependencies.bucket,
        actor,
        input: data,
      });
      await writeOperationalAudit(
        dependencies,
        actor,
        "shared_resource.upload_url_issue",
        {
          resourceRef: hashIdentifier(`${data.scope}:${data.resourceId}:${data.fileId}`),
          scope: data.scope,
          expiresAt: result.expiresAt,
        },
      );
      return result;
    }

    if (action === "finalizeSharedResourceSignedUpload") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      if (!dependencies.bucket) fail("unavailable", "Firebase Storage chưa sẵn sàng.");
      const result = await dependencies.finalizeSharedResourceSignedUpload({
        db: dependencies.db,
        bucket: dependencies.bucket,
        actor,
        input: data,
      });
      await writeOperationalAudit(
        dependencies,
        actor,
        "shared_resource.upload_finalize",
        {
          resourceRef: hashIdentifier(`${data.scope}:${data.resourceId}:${data.fileId}`),
          scope: data.scope,
        },
      );
      return result;
    }

    if (action === "finalizeSharedResourceUpload") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      if (!dependencies.bucket) fail("unavailable", "Firebase Storage chưa sẵn sàng.");
      const result = await dependencies.finalizeSharedResourceUpload({
        db: dependencies.db,
        bucket: dependencies.bucket,
        actor,
        input: data,
      });
      await writeOperationalAudit(
        dependencies,
        actor,
        "shared_resource.upload_finalize",
        {
          resourceRef: hashIdentifier(`${data.scope}:${data.resourceId}:${data.fileId}`),
          scope: data.scope,
        },
      );
      return result;
    }

    if (action === "getSharedResourceDownloadUrl") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      if (!dependencies.bucket) fail("unavailable", "Firebase Storage chưa sẵn sàng.");
      const result = await dependencies.createSharedResourceDownloadUrl({
        db: dependencies.db,
        bucket: dependencies.bucket,
        input: data,
      });
      await dependencies.writeAudit(
        dependencies.db,
        actor,
        "shared_resource.download_url_issue",
        null,
        {
          resourceRef: hashIdentifier(`${data.resourceId}:${data.fileId}`),
          expiresAt: result.expiresAt,
        },
      );
      return result;
    }

    if (action === "saveProjects") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      const result = await dependencies.saveProjects({
        db: dependencies.db,
        actor,
        projects: data.projects,
        archivedProjectIds: data.archivedProjectIds,
        expectedRevision: data.expectedRevision,
        now: Timestamp.now(),
      });
      await writeOperationalAudit(
        dependencies,
        actor,
        "project.aggregate_save",
        {
          revision: result.revision,
          projectCount: Array.isArray(data.projects) ? data.projects.length : 0,
        },
      );
      return result;
    }

    if (action === "loadProjectIndex") {
      await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      return dependencies.loadProjectIndex(dependencies.db);
    }

    if (action === "loadProjectDetails") {
      await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      const projectId = String(data.projectId || "").trim();
      const index = await dependencies.loadProjectIndex(dependencies.db);
      let fallback = index.projects.find(project => (
        String(project?.id || "") === projectId || String(project?.code || "") === projectId
      ));
      if (index.legacy) {
        const legacySnapshot = await dependencies.db.doc("dlegal/app_state").get();
        const legacyProjects = legacySnapshot.exists && Array.isArray(legacySnapshot.data()?.projects)
          ? legacySnapshot.data().projects : [];
        fallback = legacyProjects.find(project => (
          String(project?.id || "") === projectId || String(project?.code || "") === projectId
        )) || fallback;
      }
      if (!fallback) {
        return { ok: true, exists: false, project: null };
      }
      // Schema v2 uses the stable numeric project id as the document key.  A
      // caller may still provide the human-readable code, so resolve it from
      // the index before reading the detail document.
      const detailKey = projectIdentity(fallback || { id: projectId });
      const project = await dependencies.loadProjectDetails(
        dependencies.db,
        detailKey,
        fallback,
      );
      return { ok: true, exists: Boolean(project), project };
    }

    if (action === "saveProjectDetails") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      return dependencies.saveProjectDetails({
        db: dependencies.db,
        actor,
        projectId: data.projectId,
        payload: data.payload,
        expectedRevision: data.expectedRevision,
        now: Timestamp.now(),
      });
    }

    if (action === "saveProjectWorkItem") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      return dependencies.saveProjectWorkItem({
        db: dependencies.db,
        actor,
        projectId: data.projectId,
        workItemId: data.workItemId,
        payload: data.payload,
        expectedRevision: data.expectedRevision,
        now: Timestamp.now(),
      });
    }

    if (action === "saveProjectSchedule") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      return dependencies.saveProjectSchedule({
        db: dependencies.db,
        actor,
        projectId: data.projectId,
        payload: data.payload,
        expectedScheduleRevision: data.expectedScheduleRevision,
        now: Timestamp.now(),
      });
    }

    if (action === "saveProjectResult") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      return dependencies.saveProjectResult({
        db: dependencies.db,
        actor,
        projectId: data.projectId,
        resultId: data.resultId,
        payload: data.payload,
        now: Timestamp.now(),
      });
    }

    if (action === "loadProjectHistory") {
      await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      return { ok: true, history: await dependencies.loadProjectHistory(dependencies.db, data.projectId) };
    }

    if (action === "acceptProjectScheduleProposal") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      const result = await dependencies.acceptProjectScheduleProposal({
        db: dependencies.db,
        actor,
        projectId: data.projectId,
        proposalId: data.proposalId,
        expectedRevision: data.expectedRevision,
        reason: data.reason,
        now: Timestamp.now(),
      });
      await writeOperationalAudit(
        dependencies,
        actor,
        "project.schedule_proposal_accept",
        {
          projectRef: hashIdentifier(data.projectId),
          proposalRef: hashIdentifier(data.proposalId),
          revision: result.revision,
        },
      );
      return result;
    }

    if (action === "saveProjectScheduleVersion") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      const result = await dependencies.saveProjectScheduleVersion({
        db: dependencies.db,
        actor,
        projectId: data.projectId,
        expectedRevision: data.expectedRevision,
        kind: data.kind,
        revisionName: data.revisionName,
        setAsBaseline: data.setAsBaseline,
        directChangeCount: data.directChangeCount,
        now: Timestamp.now(),
      });
      await writeOperationalAudit(
        dependencies,
        actor,
        result.plan?.kind === "baseline" ? "project.schedule_baseline_create" : "project.schedule_revision_create",
        {
          projectRef: hashIdentifier(data.projectId),
          planRef: hashIdentifier(result.plan?.id),
          revision: result.revision,
          scheduleVersion: result.plan?.version,
          affectedMilestoneCount: result.plan?.affectedMilestoneCount,
        },
      );
      return result;
    }

    if (action === "ensureActiveProjectMarker") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      const result = await dependencies.ensureActiveProjectMarker({
        db: dependencies.db,
        actor,
        projectId: data.projectId,
        now: Timestamp.now(),
      });
      if (result.created) {
        await writeOperationalAudit(
          dependencies,
          actor,
          "project.active_marker_repaired",
          { projectRef: hashIdentifier(result.projectId) },
        );
      }
      return result;
    }

    if (action === "saveProjectComment") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      const result = await dependencies.saveProjectComment({
        db: dependencies.db,
        actor,
        input: data,
        now: Timestamp.now(),
      });
      await writeOperationalAudit(
        dependencies,
        actor,
        "project.comment_save",
        {
          projectRef: hashIdentifier(data.projectId),
          stepId: data.stepId,
          itemIndex: data.itemIndex,
          iterationId: data.iterationId || null,
          deleted: data.comment === null,
          revision: result.revision,
        },
      );
      return result;
    }

    if (action === "assignWorkItem") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      assertPermission(
        actor,
        PERMISSIONS.WORK_ITEM_ASSIGN,
        "Bạn không có quyền giao đầu việc.",
      );
      const result = await dependencies.assignWorkItem({
        db: dependencies.db,
        actor,
        input: data,
        now: Timestamp.now(),
      });
      await writeOperationalAudit(
        dependencies,
        actor,
        "project_work_item.assignment_save",
        {
          projectRef: hashIdentifier(data.projectId),
          workItemRef: hashIdentifier(result.workItemId),
          assigneeCount: Array.isArray(data.assigneeUids) ? data.assigneeUids.length : 0,
          stateRevision: result.stateRevision,
        },
      );
      return result;
    }

    if (action === "assignWorkItems") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      assertPermission(
        actor,
        PERMISSIONS.WORK_ITEM_ASSIGN,
        "Bạn không có quyền giao đầu việc.",
      );
      const result = await dependencies.assignWorkItems({
        db: dependencies.db,
        actor,
        inputs: data.items,
        now: Timestamp.now(),
      });
      await writeOperationalAudit(
        dependencies,
        actor,
        "project_work_item.assignment_batch_save",
        {
          projectRef: hashIdentifier(data.items?.[0]?.projectId),
          workItemCount: result.items?.length || 0,
          assigneeCount: new Set((data.items || []).flatMap(item => Array.isArray(item?.assigneeUids) ? item.assigneeUids : [])).size,
        },
      );
      return result;
    }

    if (action === "deleteProjectWithHistory") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      const result = await dependencies.deleteProjectWithHistory({
        db: dependencies.db,
        actor,
        projectId: data.projectId,
        expectedRevision: data.expectedRevision,
        now: Timestamp.now(),
      });
      await writeOperationalAudit(
        dependencies,
        actor,
        "project.delete",
        {
          projectRef: hashIdentifier(result.projectId),
          revision: result.revision,
        },
      );
      return result;
    }

    if (action === "archiveProject") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      const result = await dependencies.archiveProject({
        db: dependencies.db,
        actor,
        input: data,
        now: Timestamp.now(),
      });
      await writeOperationalAudit(
        dependencies,
        actor,
        `project.${result.operation}`,
        {
          projectRef: hashIdentifier(result.projectId),
          revision: result.revision,
          reason: data.reason,
        },
      );
      return result;
    }

    if (action === "listDeletedProjects") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      return dependencies.listDeletedProjects({
        db: dependencies.db,
        actor,
        pageSize: data.pageSize,
        cursor: data.cursor,
      });
    }

    if (action === "permanentlyDeleteProjects") {
      const actor = await manager(identity, dependencies, { recentAuth: true });
      const result = await dependencies.permanentlyDeleteProjects({
        db: dependencies.db,
        bucket: dependencies.bucket,
        actor,
        projectIds: data.projectIds,
        confirmation: data.confirmation,
      });
      await writeOperationalAudit(
        dependencies,
        actor,
        "project.permanent_delete",
        {
          projectCount: result.deletedProjects,
          deletedDatabaseRoots: result.deletedDatabaseRoots,
          deletedStorageFiles: result.deletedStorageFiles,
        },
      );
      return result;
    }

    if (action === "finalizeWorkItemUpload") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      assertPermission(
        actor,
        PERMISSIONS.WORK_ITEM_CHECK_IN,
        "Bạn không có quyền tải hồ sơ đầu việc.",
      );
      if (!dependencies.bucket) fail("unavailable", "Firebase Storage chưa sẵn sàng.");
      const result = await dependencies.finalizeWorkItemUpload({
        db: dependencies.db,
        bucket: dependencies.bucket,
        actor,
        input: data,
      });
      await writeOperationalAudit(
        dependencies,
        actor,
        "project_file.upload_finalize",
        {
          fileRef: hashIdentifier(`${data.workItemId}:${data.recordType}:${data.recordId}:${data.fileId}`),
          recordType: data.recordType,
        },
      );
      return result;
    }

    if (action === "getWorkItemDownloadUrl") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      if (!dependencies.bucket) fail("unavailable", "Firebase Storage chưa sẵn sàng.");
      const result = await dependencies.createWorkItemDownloadUrl({
        db: dependencies.db,
        bucket: dependencies.bucket,
        actor,
        input: data,
      });
      await dependencies.writeAudit(
        dependencies.db,
        actor,
        "project_file.download_url_issue",
        null,
        {
          fileRef: hashIdentifier(`${data.workItemId}:${data.recordType}:${data.recordId}:${data.fileId}`),
          recordType: data.recordType,
          expiresAt: result.expiresAt,
        },
      );
      return result;
    }

    if (action === "listProjectAcceptanceResults") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      return dependencies.listProjectAcceptanceResults({
        db: dependencies.db,
        actor,
        rawProjectId: data.projectId,
      });
    }

    if (action === "addProjectAcceptanceResultIteration") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      const result = await dependencies.addProjectAcceptanceResultIteration({
        db: dependencies.db,
        actor,
        input: data,
        now: Timestamp.now(),
      });
      await writeOperationalAudit(dependencies, actor, "project_acceptance_result.iteration_add", {
        projectRef: hashIdentifier(data.projectId),
        stepId: data.stepId,
        iterationId: result.iterationId,
        revision: result.revision,
      });
      return result;
    }

    if (action === "removeProjectAcceptanceResultIteration") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      const result = await dependencies.removeProjectAcceptanceResultIteration({
        db: dependencies.db,
        bucket: dependencies.bucket,
        actor,
        input: data,
        now: Timestamp.now(),
      });
      await writeOperationalAudit(dependencies, actor, "project_acceptance_result.iteration_remove", {
        projectRef: hashIdentifier(data.projectId),
        stepId: data.stepId,
        iterationId: result.iterationId,
        revision: result.revision,
        cleanupPendingCount: Number(result.cleanupPendingCount || 0),
      });
      return result;
    }

    if (action === "createProjectAcceptanceResultUploadUrl" || action === "finalizeProjectAcceptanceResultUpload") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      if (!dependencies.bucket) fail("unavailable", "Firebase Storage chưa sẵn sàng.");
      const service = action === "createProjectAcceptanceResultUploadUrl"
        ? dependencies.createProjectAcceptanceResultUploadUrl
        : dependencies.finalizeProjectAcceptanceResultUpload;
      const result = await service({ db: dependencies.db, bucket: dependencies.bucket, actor, input: data });
      await writeOperationalAudit(dependencies, actor, `project_acceptance_result.${action === "createProjectAcceptanceResultUploadUrl" ? "upload_url" : "upload_finalize"}`, {
        projectRef: hashIdentifier(data.projectId),
        itemId: data.itemId,
      });
      return result;
    }

    if (action === "saveProjectAcceptanceResult") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      const result = await dependencies.saveProjectAcceptanceResult({
        db: dependencies.db,
        bucket: dependencies.bucket,
        actor,
        input: data,
        now: Timestamp.now(),
      });
      await writeOperationalAudit(dependencies, actor, "project_acceptance_result.save", {
        projectRef: hashIdentifier(data.projectId),
        itemId: data.itemId,
        stateRevision: result.result?.stateRevision,
      });
      return result;
    }

    if (action === "getProjectAcceptanceResultDownloadUrl") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      if (!dependencies.bucket) fail("unavailable", "Firebase Storage chưa sẵn sàng.");
      const result = await dependencies.getProjectAcceptanceResultDownloadUrl({
        db: dependencies.db,
        bucket: dependencies.bucket,
        actor,
        input: data,
      });
      await writeOperationalAudit(dependencies, actor, "project_acceptance_result.download_url_issue", {
        projectRef: hashIdentifier(data.projectId),
        itemId: data.itemId,
      });
      return result;
    }

    if (action === "startWorkItem" || action === "reopenWorkItem") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      assertPermission(
        actor,
        PERMISSIONS.WORK_ITEM_CHECK_IN,
        action === "startWorkItem" ? "Bạn không có quyền bắt đầu đầu việc." : "Bạn không có quyền mở lại đầu việc.",
      );
      const lifecycleAction = action === "startWorkItem" ? dependencies.startWorkItem : dependencies.reopenWorkItem;
      const result = await lifecycleAction({
        db: dependencies.db,
        actor,
        input: data,
        now: Timestamp.now(),
      });
      await writeOperationalAudit(dependencies, actor, `project_work_item.${action === "startWorkItem" ? "start" : "reopen"}`, {
        workItemRef: hashIdentifier(data.workItemId),
        stateRevision: result.stateRevision,
      });
      return result;
    }

    if (action === "checkInWorkItem") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      assertPermission(
        actor,
        PERMISSIONS.WORK_ITEM_CHECK_IN,
        "Bạn không có quyền check-in đầu việc.",
      );
      const result = await dependencies.checkInWorkItem({
        db: dependencies.db,
        bucket: dependencies.bucket,
        actor,
        input: data,
        now: Timestamp.now(),
      });
      await writeOperationalAudit(
        dependencies,
        actor,
        "project_work_item.checkin",
        {
          workItemRef: hashIdentifier(data.workItemId),
          revisionRef: hashIdentifier(result.revision?.id),
          revisionNo: result.revision?.revisionNo,
          status: result.status,
        },
      );
      return result;
    }

    if (action === "saveWorkItemDocument") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      assertPermission(
        actor,
        PERMISSIONS.WORK_ITEM_CHECK_IN,
        "Bạn không có quyền cập nhật hồ sơ đầu việc.",
      );
      const result = await dependencies.saveWorkItemDocument({
        db: dependencies.db,
        bucket: dependencies.bucket,
        actor,
        input: data,
        now: Timestamp.now(),
      });
      await writeOperationalAudit(
        dependencies,
        actor,
        "project_work_item.document_save",
        {
          workItemRef: hashIdentifier(data.workItemId),
          documentRef: hashIdentifier(data.document?.id),
          reopenForRevision: data.reopenForRevision === true,
        },
      );
      return result;
    }

    if (action === "saveWorkItemSchedulePlan") {
      const actor = await dependencies.loadCaller(
        dependencies.db,
        identity.callableRequest,
        { recentAuth: false },
      );
      assertPermission(
        actor,
        PERMISSIONS.SCHEDULE_MANAGE,
        "Bạn không có quyền sửa kế hoạch và deadline.",
      );
      const result = await dependencies.saveWorkItemSchedulePlan({
        db: dependencies.db,
        actor,
        projectId: data.projectId,
        input: {
          expectedScheduleRevision: data.expectedScheduleRevision,
          reason: data.reason,
          stepId: data.stepId,
          stepSchedule: data.stepSchedule,
          workItems: data.workItems,
          ...(data.projectStartDate && data.projectEndDate ? {
            projectStartDate: data.projectStartDate,
            projectEndDate: data.projectEndDate,
          } : {}),
          acceptDeadlineConflicts: data.acceptDeadlineConflicts === true,
        },
        now: Timestamp.now(),
      });
      await writeOperationalAudit(
        dependencies,
        actor,
        "project_work_item.schedule_save",
        {
          projectRef: hashIdentifier(result.projectId),
          planRef: hashIdentifier(result.planId),
          stepId: result.stepId,
          scheduleRevision: result.scheduleRevision,
          workItemCount: result.updatedWorkItems?.length || 0,
          conflictCount: result.conflicts?.length || 0,
        },
      );
      return result;
    }

    if (action === "updateMemberProfile") {
      const actor = await manager(identity, dependencies);
      if (Object.prototype.hasOwnProperty.call(data, "email")) {
        fail("invalid-argument", "Không hỗ trợ thay đổi email ở phiên bản này.");
      }
      const target = await dependencies.loadMember(
        dependencies.db,
        normalizeTargetUid(data.uid),
      );
      assertMayManageTarget(actor.role, target.role);
      const displayName = normalizeDisplayName(data.displayName);
      await dependencies.auth.updateUser(target.uid, { displayName });
      await target.ref.update({
        displayName,
        updatedAt: Timestamp.now(),
        updatedBy: actor.uid,
      });
      await dependencies.writeAudit(
        dependencies.db,
        actor,
        "workspace_member.profile_update",
        safeTarget(target),
      );
      return { uid: target.uid, displayName };
    }

    if (action === "saveMemberAvatar") {
      const actor = await manager(identity, dependencies);
      const target = await dependencies.loadMember(
        dependencies.db,
        normalizeTargetUid(data.uid),
      );
      assertMayManageTarget(actor.role, target.role);
      const imageData = normalizeMemberAvatarImage(data.imageData);
      await dependencies.db.collection("dlegal_user_avatars").doc(target.uid).set({
        schemaVersion: 1,
        uid: target.uid,
        imageData,
        updatedAt: Timestamp.now(),
      });
      await dependencies.writeAudit(
        dependencies.db,
        actor,
        "workspace_member.avatar_update",
        safeTarget(target),
      );
      return { uid: target.uid, avatarImageData: imageData };
    }

    if (action === "removeMemberAvatar") {
      const actor = await manager(identity, dependencies);
      const target = await dependencies.loadMember(
        dependencies.db,
        normalizeTargetUid(data.uid),
      );
      assertMayManageTarget(actor.role, target.role);
      await dependencies.db.collection("dlegal_user_avatars").doc(target.uid).delete();
      await dependencies.writeAudit(
        dependencies.db,
        actor,
        "workspace_member.avatar_remove",
        safeTarget(target),
      );
      return { uid: target.uid, removed: true };
    }

    if (action === "updateMemberRole") {
      const actor = await manager(identity, dependencies);
      const uid = normalizeTargetUid(data.uid);
      const role = normalizeRole(data.role);
      const reason = normalizeReason(data.reason);
      const initialTarget = await dependencies.loadMember(dependencies.db, uid);
      assertMayManageTarget(actor.role, initialTarget.role);
      assertMayAssignRole(actor.role, role);

      let committedTarget;
      await dependencies.db.runTransaction(async (transaction) => {
        const snap = await transaction.get(initialTarget.ref);
        if (!snap.exists) fail("not-found", "Không tìm thấy người dùng.");
        const current = { uid, ...snap.data() };
        assertMayManageTarget(actor.role, current.role);
        const activeOwnerCount = await countActiveOwners(dependencies.db, transaction);
        assertOwnerContinuity(current, role, current.status, activeOwnerCount);
        transaction.update(snap.ref, {
          role,
          mfaRequired: roleRequiresTotp(role),
          updatedAt: Timestamp.now(),
          updatedBy: actor.uid,
        });
        committedTarget = current;
      });
      await dependencies.auth.setCustomUserClaims(
        uid,
        buildDlegalClaims(role, committedTarget.status),
      );
      await dependencies.auth.revokeRefreshTokens(uid);
      await dependencies.writeAudit(
        dependencies.db,
        actor,
        "workspace_member.role_update",
        safeTarget(committedTarget),
        { fromRole: committedTarget.role, toRole: role, reason },
      );
      return { uid, role, sessionsRevoked: true };
    }

    if (action === "setMemberStatus") {
      const actor = await manager(identity, dependencies);
      const uid = normalizeTargetUid(data.uid);
      const status = normalizeStatus(data.status);
      const reason = normalizeReason(data.reason);
      if (status === "pending") {
        fail("invalid-argument", "Không thể chuyển thủ công về trạng thái chờ kích hoạt.");
      }
      const initialTarget = await dependencies.loadMember(dependencies.db, uid);
      assertMayManageTarget(actor.role, initialTarget.role);
      if (initialTarget.status === "pending" && status === "active" && actor.role !== "owner") {
        fail("permission-denied", "Chỉ Owner được kích hoạt tài khoản đang chờ.");
      }
      let committedTarget;
      let firstActivation = false;
      const statusUpdatedAt = Timestamp.now();
      await dependencies.db.runTransaction(async (transaction) => {
        const snap = await transaction.get(initialTarget.ref);
        if (!snap.exists) fail("not-found", "Không tìm thấy người dùng.");
        const current = { uid, ...snap.data() };
        assertMayManageTarget(actor.role, current.role);
        if (current.status === "pending" && status === "active" && actor.role !== "owner") {
          fail("permission-denied", "Chỉ Owner được kích hoạt tài khoản đang chờ.");
        }
        const activeOwnerCount = await countActiveOwners(dependencies.db, transaction);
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
        committedTarget = current;
      });
      await dependencies.auth.setCustomUserClaims(
        uid,
        buildDlegalClaims(committedTarget.role, status),
      );
      if (status === "active") {
        await dependencies.auth.updateUser(uid, {
          disabled: false,
          ...(firstActivation ? { emailVerified: true } : {}),
        });
      } else {
        await dependencies.auth.revokeRefreshTokens(uid);
        await dependencies.auth.updateUser(uid, { disabled: true });
      }
      await dependencies.writeAudit(
        dependencies.db,
        actor,
        "workspace_member.status_update",
        safeTarget(committedTarget),
        {
          fromStatus: committedTarget.status,
          toStatus: status,
          reason,
          activationMethod: firstActivation ? "owner" : null,
        },
      );
      return {
        uid,
        status,
        activated: firstActivation,
        sessionsRevoked: status === "suspended",
      };
    }

    if (action === "revokeMemberSessions") {
      const actor = await manager(identity, dependencies);
      const target = await dependencies.loadMember(
        dependencies.db,
        normalizeTargetUid(data.uid),
      );
      assertMayManageTarget(actor.role, target.role);
      const reason = normalizeReason(data.reason);
      await dependencies.auth.revokeRefreshTokens(target.uid);
      await dependencies.writeAudit(
        dependencies.db,
        actor,
        "workspace_member.sessions_revoke",
        safeTarget(target),
        { reason },
      );
      return { uid: target.uid, revoked: true };
    }

    if (action === "completeFirstActivation") {
      const target = await dependencies.loadMember(dependencies.db, identity.uid);
      assertTokenMatchesMember(identity.token, target);
      if (target.status === "active") {
        return buildActiveActivationSession(dependencies, target, identity);
      }
      const now = Timestamp.now();
      let activatedTarget;
      let newlyActivated = false;
      await dependencies.db.runTransaction(async (transaction) => {
        const snap = await transaction.get(target.ref);
        if (!snap.exists) fail("not-found", "Không tìm thấy người dùng.");
        const currentData = snap.data();
        const current = {
          uid: target.uid,
          ref: snap.ref,
          ...currentData,
          email: currentData.normalizedEmail,
          raw: currentData,
        };
        assertTokenMatchesMember(identity.token, current);
        if (current.status === "active") {
          newlyActivated = false;
          activatedTarget = current;
          return;
        }
        if (current.status !== "pending") {
          fail("permission-denied", "Tài khoản không còn ở trạng thái chờ kích hoạt.");
        }
        const activeData = {
          ...currentData,
          status: "active",
          emailVerified: true,
          activatedAt: now,
          lastSignInAt: now,
          updatedAt: now,
          updatedBy: target.uid,
        };
        transaction.update(snap.ref, {
          status: activeData.status,
          emailVerified: activeData.emailVerified,
          activatedAt: activeData.activatedAt,
          lastSignInAt: activeData.lastSignInAt,
          updatedAt: activeData.updatedAt,
          updatedBy: activeData.updatedBy,
        });
        activatedTarget = {
          uid: target.uid,
          ref: snap.ref,
          ...activeData,
          email: activeData.normalizedEmail,
          raw: activeData,
        };
        newlyActivated = true;
      });
      const session = await buildActiveActivationSession(
        dependencies,
        activatedTarget,
        identity,
        { alreadyActivated: !newlyActivated },
      );
      if (!newlyActivated) return session;
      const selfActor = {
        uid: target.uid,
        email: activatedTarget.email,
        role: activatedTarget.role,
      };
      await dependencies.writeAudit(
        dependencies.db,
        selfActor,
        "workspace_member.first_activation",
        safeTarget(activatedTarget),
      );
      return session;
    }

    if (action === "bootstrapSession") {
      const target = await dependencies.loadMember(dependencies.db, identity.uid);
      assertTokenMatchesMember(identity.token, target);
      const emailVerified = identity.token?.email_verified === true;
      if (target.status === "active" && target.raw.emailVerified !== true) {
        fail("permission-denied", "Tài khoản chưa xác minh email hoặc chưa được kích hoạt.");
      }
      if (target.status === "active" && !emailVerified) {
        // Firestore có thể đã commit activation trong khi Auth/token đang chờ
        // đồng bộ. Trả trạng thái có thể tự phục hồi thay vì đăng xuất vòng lặp.
        return {
          member: {
            uid: target.uid,
            email: target.email,
            displayName: target.raw.displayName,
            role: target.role,
            status: "active",
            emailVerified: false,
            mfaRequired: roleRequiresTotp(target.role),
            mfaEnrolled: false,
            permissions: [],
            policyRevision: 0,
          },
          activationRequired: true,
          refreshTokenRequired: false,
          mfaEnrollmentRequired: false,
          featureFlags: runtimeFeatureFlags(),
        };
      }
      const claimsState = await ensureDlegalClaims(
        dependencies.auth,
        target,
        identity.token,
      );
      const actor = await attachActorPermissions(dependencies.db, {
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
        featureFlags: runtimeFeatureFlags(),
      };
    }

    fail("not-found", "Thao tác quản trị không tồn tại.");
  };
}

function statusForError(error) {
  const code = String(error?.code || "");
  if (code === "payload-too-large") return 413;
  if (code === "invalid-argument") return 400;
  if (code === "unauthenticated") return 401;
  if (code === "app-check-invalid") return 401;
  if (code === "permission-denied") return 403;
  if (code === "not-found") return 404;
  if (code === "already-exists") return 409;
  if (code === "failed-precondition") return 412;
  if (code === "resource-exhausted") return 429;
  if (code === "unavailable") return 503;
  return 500;
}

function publicError(error, id) {
  if (error instanceof DomainError) {
    return {
      code: error.code,
      messageKey: `api.${String(error.code || "internal").trim().toLowerCase()}`,
      message: error.message,
      details: error.details === undefined ? null : error.details,
    };
  }
  return {
    code: "internal",
    messageKey: "api.internal",
    message: "Không thể hoàn tất yêu cầu lúc này.",
    details: { requestId: id },
  };
}

function serviceAccountDiagnostic(
  serviceAccount = readServiceAccount(),
  projectId = process.env.FIREBASE_PROJECT_ID || "dlegal-7678-c7a28",
) {
  const expectedClientEmail = "dlegal-vercel-auth-runtime@dlegal-7678-c7a28.iam.gserviceaccount.com";
  const clientEmail = String(serviceAccount?.client_email || "").trim().toLowerCase();
  const accountProjectId = String(serviceAccount?.project_id || "").trim();
  return {
    serviceAccountIdentity: clientEmail
      ? clientEmail === expectedClientEmail
        ? "runtime"
        : "other"
      : "missing",
    serviceAccountProjectMatches: accountProjectId ? accountProjectId === projectId : null,
  };
}

function safeUpstreamReason(message) {
  const allowedReasons = new Set([
    "EMAIL_EXISTS",
    "FAILED_PRECONDITION",
    "INTERNAL",
    "INVALID_ARGUMENT",
    "INVALID_EMAIL",
    "INVALID_PASSWORD",
    "INVALID_REQUEST",
    "INVALID_UID",
    "MISSING_EMAIL",
    "NOT_FOUND",
    "OPERATION_NOT_ALLOWED",
    "PASSWORD_DOES_NOT_MEET_REQUIREMENTS",
    "PERMISSION_DENIED",
    "PROJECT_NOT_FOUND",
    "RESOURCE_EXHAUSTED",
    "SERVICE_DISABLED",
    "UNAUTHENTICATED",
    "UNAVAILABLE",
    "WEAK_PASSWORD",
  ]);
  const candidates = [
    ...String(message || "").matchAll(/"status"\s*:\s*"([A-Z_]+)"/gi),
    ...String(message || "").matchAll(/\b([A-Z][A-Z_]{2,})\b/g),
  ];
  const match = candidates.find((candidate) => allowedReasons.has(String(candidate[1] || "").toUpperCase()));
  return match ? String(match[1]).toUpperCase() : null;
}

function safeUpstreamHttpStatus(message, explicitStatus) {
  if (Number.isInteger(explicitStatus) && explicitStatus >= 100 && explicitStatus <= 599) {
    return explicitStatus;
  }
  const match = String(message || "").match(/"code"\s*:\s*(\d{3})\b/i);
  const status = Number(match?.[1] || 0);
  return Number.isInteger(status) && status >= 100 && status <= 599 ? status : null;
}

function runtimeDiagnostic(error) {
  const cause = error?.cause || error;
  const rawMessage = String(cause?.message || "");
  const message = rawMessage.toLowerCase();
  const errorInfoCode = String(cause?.errorInfo?.code || "");
  const errorCode = String(cause?.code || errorInfoCode || "unknown");
  const upstreamHttpStatus = Number(
    cause?.errorInfo?.httpErrorCode?.status ??
    cause?.httpErrorCode?.status ??
    cause?.upstreamHttpStatus ??
    0,
  );
  const upstreamReason = safeUpstreamReason(rawMessage) || safeUpstreamReason(cause?.upstreamReason);
  const safeHttpStatus = safeUpstreamHttpStatus(rawMessage, upstreamHttpStatus);
  let category = "unclassified";
  if (message.includes("firebase_service_account_json")) {
    category = "service-account-json";
  } else if (
    message.includes("identitytoolkit") ||
    message.includes("identity toolkit") ||
    message.includes("identity platform")
  ) {
    category = "identity-toolkit-api";
  } else if (
    errorInfoCode === "app/invalid-credential" ||
    message.includes("private key") ||
    message.includes("credential")
  ) {
    category = "firebase-credential";
  } else if (
    message.includes("permission denied") ||
    message.includes("insufficient permission") ||
    message.includes("not authorized") ||
    upstreamReason === "PERMISSION_DENIED"
  ) {
    category = "firebase-permission";
  } else if (upstreamReason === "UNAUTHENTICATED") {
    category = "firebase-credential";
  } else if (upstreamReason === "NOT_FOUND") {
    category = "firebase-project";
  } else if (upstreamReason === "RESOURCE_EXHAUSTED") {
    category = "firebase-auth-quota";
  } else if (upstreamReason === "UNAVAILABLE") {
    category = "firebase-auth-service";
  } else if (
    upstreamReason === "PASSWORD_DOES_NOT_MEET_REQUIREMENTS" ||
    upstreamReason === "WEAK_PASSWORD" ||
    upstreamReason === "INVALID_PASSWORD" ||
    String(error?.runtimeStage || "").startsWith("firebase-password-policy")
  ) {
    category = "firebase-password-policy";
  } else if (upstreamReason === "OPERATION_NOT_ALLOWED") {
    category = "firebase-auth-provider";
  } else if (message.includes("project_id") || message.includes("project id")) {
    category = "firebase-project";
  } else if (message.includes("firestore")) {
    category = "firestore-initialization";
  } else if (errorCode === "auth/internal-error") {
    category = "firebase-auth-internal";
  }
  return {
    errorName: String(error?.name || "Error").slice(0, 80),
    errorCode: errorCode.slice(0, 80),
    category,
    upstreamHttpStatus: safeHttpStatus,
    upstreamReason,
    stage: String(error?.runtimeStage || "request").slice(0, 40),
    ...(String(error?.runtimeStage || "").startsWith("provision-auth-")
      ? serviceAccountDiagnostic()
      : {}),
  };
}

function initializeRuntimePart(stage, factory) {
  try {
    return factory();
  } catch (cause) {
    const error = new Error(`Auth runtime initialization failed at ${stage}.`, {
      cause,
    });
    error.runtimeStage = stage;
    throw error;
  }
}

function createDefaultDependencies() {
  const app = initializeRuntimePart("admin-app", getAdminApp);
  const auth = initializeRuntimePart("firebase-auth", () => getAuth(app));
  const db = initializeRuntimePart("firestore", () => getFirestore(app));
  const projectId = String(process.env.FIREBASE_PROJECT_ID || "dlegal-7678-c7a28").trim();
  const bucketName = String(
    process.env.FIREBASE_STORAGE_BUCKET || `${projectId}.firebasestorage.app`,
  ).trim();
  const bucket = initializeRuntimePart("storage", () => getStorage(app).bucket(bucketName));
  return {
    app,
    auth,
    db,
    bucket,
    // Luôn kiểm tra token đã bị thu hồi; Vercel dùng service account, còn ADC vẫn hỗ trợ cờ này.
    verifyIdToken: (token) => auth.verifyIdToken(token, true),
    verifyAppCheck,
    consumeActorRateLimit: (identity, action) =>
      consumeActorRateLimit(db, identity, action),
  };
}

function createAuthRpcHandler(overrides = {}) {
  let defaults;
  function dependencies() {
    const hasInjectedRuntime = Boolean(
      overrides.db &&
      overrides.auth &&
      (overrides.authenticateRequest || (overrides.verifyIdToken && overrides.verifyAppCheck)),
    );
    if (!defaults) defaults = hasInjectedRuntime ? {} : createDefaultDependencies();
    const db = overrides.db || defaults.db;
    const auth = overrides.auth || defaults.auth;
    return {
      ...defaults,
      ...overrides,
      db,
      auth,
      verifyIdToken: overrides.verifyIdToken || defaults.verifyIdToken,
      verifyAppCheck: overrides.verifyAppCheck || defaults.verifyAppCheck,
      consumeActorRateLimit:
        overrides.consumeActorRateLimit ||
        ((identity, action) => consumeActorRateLimit(db, identity, action)),
    };
  }

  return async function handler(req, res) {
    const id = requestId();
    const startedAt = Date.now();
    const timings = { auth: 0, rateLimit: 0, action: 0 };
    let action = "unknown";
    const timed = async (name, worker) => {
      const stageStartedAt = Date.now();
      try {
        return await worker();
      } finally {
        timings[name] = Date.now() - stageStartedAt;
      }
    };
    const respond = (statusCode, payload) => {
      const totalMs = Date.now() - startedAt;
      const timingHeader = serverTimingValue(timings, totalMs);
      res.setHeader("Server-Timing", timingHeader);
      res.setHeader("X-DLegal-Timing", timingHeader);
      if (overrides.logTiming !== false) {
        console.info(`[auth-rpc:${id}] Request timing`, {
          action,
          statusCode,
          region: runtimeRegion(),
          authMs: timings.auth,
          rateLimitMs: timings.rateLimit,
          actionMs: timings.action,
          totalMs,
        });
      }
      return sendJson(res, statusCode, payload);
    };

    res.setHeader("X-DLegal-Request-Id", id);
    res.setHeader("X-DLegal-Region", runtimeRegion());
    applyCorsHeaders(req, res);
    if (!isAllowedOrigin(req)) {
      return respond(
        403,
        errorPayload("permission-denied", "Origin không được phép."),
      );
    }
    if (req.method !== "POST") {
      res.setHeader("Allow", "POST");
      return respond(
        405,
        errorPayload("method-not-allowed", "Chỉ hỗ trợ phương thức POST."),
      );
    }

    const burst = (overrides.consumePreauthRateLimit || consumePreauthRateLimit)(req);
    if (!burst.allowed) {
      res.setHeader("Retry-After", String(burst.retryAfterSeconds));
      return respond(
        429,
        errorPayload(
          "resource-exhausted",
          "Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau.",
          { retryAfterSeconds: burst.retryAfterSeconds },
        ),
      );
    }

    try {
      const parsed = await parseBody(req);
      action = parsed.action;
      const deps = dependencies();
      const identity = await timed("auth", () => (
        overrides.authenticateRequest
          ? overrides.authenticateRequest(req, deps)
          : authenticateRequest(req, deps)
      ));
      identity.callableRequest.requestIp = getClientIp(req);
      identity.callableRequest.requestId = id;
      await timed("rateLimit", () => deps.consumeActorRateLimit(identity, parsed.action));
      const execute = overrides.executeAction || createActionExecutor(deps);
      const data = await timed("action", () => execute(parsed.action, parsed.data, identity));
      return respond(200, { data });
    } catch (error) {
      const statusCode = statusForError(error);
      if (statusCode === 429 && Number(error?.details?.retryAfterSeconds) > 0) {
        res.setHeader("Retry-After", String(error.details.retryAfterSeconds));
      }
      if (!(error instanceof DomainError)) {
        console.error(
          `[auth-rpc:${id}] Request failed`,
          { ...runtimeDiagnostic(error), action },
        );
      }
      return respond(statusCode, { error: publicError(error, id) });
    }
  };
}

const handler = createAuthRpcHandler();

module.exports = handler;
module.exports.config = {
  api: {
    bodyParser: {
      sizeLimit: "512kb",
    },
  },
};
module.exports.__test__ = {
  ACTIONS,
  ADMIN_ACTIONS,
  ACTION_DATA_FIELDS,
  MAX_BODY_BYTES,
  applyCorsHeaders,
  authenticateRequest,
  authSettings,
  consumeActorRateLimit,
  consumePreauthRateLimit,
  createActionExecutor,
  createAuthRpcHandler,
  deriveDisplayNameFromEmail,
  errorPayload,
  importRowsDigest,
  hashIdentifier,
  runtimeDiagnostic,
  writeOperationalAudit,
  isAllowedOrigin,
  normalizeCreateInput,
  normalizeImportRowsWithDefaults,
  parseBody,
  ratePolicy,
  safeUpstreamHttpStatus,
  safeUpstreamReason,
  serviceAccountDiagnostic,
  statusForError,
  resetPreauthRateStore() {
    preauthRateStore.clear();
  },
  normalizeLooseEmail,
};
