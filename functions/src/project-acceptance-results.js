"use strict";

const { Timestamp } = require("firebase-admin/firestore");
const { fail } = require("./errors");
const { PERMISSIONS, hasPermission } = require("./permissions");
const { hasProjectRolePermission } = require("./governance");
const { APP_STATE_PATH, projectMarkerIdForProject } = require("./deleted-projects");
const {
  DOWNLOAD_TTL_MS,
  encodeRfc5987,
  hasPersistentDownloadToken,
  safeDownloadName,
  storagePreconditions,
} = require("./project-files");

const ACCEPTANCE_RESULT_COLLECTION = "dlegal_project_acceptance_results";
const ACCEPTANCE_RESULT_ITEM_IDS = Object.freeze([
  "acceptance-completion",
  "acceptance-fire-safety",
  "acceptance-environment-trial",
]);
const PROCEDURE_RESULT_ITEM_PATTERN = /^procedure-([1-9][0-9]{0,5})-(initial|original|amendment_[1-9][0-9]{0,5})$/;
const UPLOAD_URL_TTL_MS = 10 * 60 * 1000;
const MAX_FILE_BYTES = 50 * 1024 * 1024;
const PATH_ID_PATTERN = /^[A-Za-z0-9._%~-]+$/;
const GENERATION_PATTERN = /^[1-9][0-9]{0,39}$/;
const MD5_PATTERN = /^[A-Za-z0-9+/]{22}==$/;
const ALLOWED_CONTENT_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "image/png",
  "image/jpeg",
  "text/plain",
]);

function text(value, label, maximum, { required = false, url = false } = {}) {
  const normalized = String(value || "").trim().normalize("NFC");
  if ((required && !normalized) || normalized.length > maximum || /[\u0000-\u001F\u007F]/.test(normalized)) {
    fail("invalid-argument", `${label} không hợp lệ.`);
  }
  if (url && normalized) {
    let parsed;
    try { parsed = new URL(normalized); } catch { fail("invalid-argument", `${label} không hợp lệ.`); }
    if (parsed.protocol !== "https:" || !/(^|\.)sharepoint\.com$/i.test(parsed.hostname)) {
      fail("invalid-argument", `${label} phải là liên kết SharePoint HTTPS hợp lệ.`);
    }
  }
  return normalized;
}

function pathId(value, label) {
  const normalized = text(value, label, 180, { required: true });
  if (!PATH_ID_PATTERN.test(normalized) || normalized === "." || normalized === ".." || /%(?![0-9A-Fa-f]{2})/.test(normalized)) {
    fail("invalid-argument", `${label} không hợp lệ.`);
  }
  return normalized;
}

function projectId(value) {
  const normalized = text(value, "Mã dự án", 120, { required: true });
  if (/[\\/]/.test(normalized)) fail("invalid-argument", "Mã dự án không hợp lệ.");
  return normalized;
}

function acceptanceItemId(value) {
  const normalized = String(value || "").trim();
  if (!ACCEPTANCE_RESULT_ITEM_IDS.includes(normalized) && !PROCEDURE_RESULT_ITEM_PATTERN.test(normalized)) {
    fail("invalid-argument", "Hạng mục kết quả thủ tục không hợp lệ.");
  }
  return normalized;
}

function isSupportedResultItemId(value) {
  const normalized = String(value || "").trim();
  return ACCEPTANCE_RESULT_ITEM_IDS.includes(normalized) || PROCEDURE_RESULT_ITEM_PATTERN.test(normalized);
}

async function assertProjectRetained({ db, rawProjectId }) {
  if (!db?.doc) fail("failed-precondition", "Firestore chưa sẵn sàng.");
  const normalizedProjectId = projectId(rawProjectId);
  const snapshot = await db.doc(APP_STATE_PATH).get();
  const retainedProjects = snapshot.exists && Array.isArray(snapshot.data()?.projects)
    ? snapshot.data().projects
    : [];
  if (!retainedProjects.some(project => String(project?.id ?? "").trim() === normalizedProjectId)) {
    fail("failed-precondition", "Dự án không còn tồn tại; không thể truy cập kết quả thủ tục.", {
      projectId: normalizedProjectId,
    });
  }
  return normalizedProjectId;
}

function acceptanceResultId(rawProjectId, rawItemId) {
  return `${encodeURIComponent(projectId(rawProjectId))}__${acceptanceItemId(rawItemId)}`;
}

function expectedAcceptanceResultStoragePath(rawProjectId, rawItemId, rawFileId) {
  return `private/projects/${projectId(rawProjectId)}/acceptance-results/${acceptanceItemId(rawItemId)}/${pathId(rawFileId, "Mã tệp")}`;
}

function normalizeFileDescriptor(value, rawProjectId, rawItemId) {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("invalid-argument", "Tệp kết quả không hợp lệ.");
  const id = pathId(value.id, "Mã tệp");
  const contentType = text(value.contentType, "Định dạng tệp", 160, { required: true }).toLowerCase();
  const size = Number(value.size);
  const generation = String(value.generation || "").trim();
  const md5Hash = String(value.md5Hash || "").trim();
  if (!ALLOWED_CONTENT_TYPES.has(contentType) || !Number.isSafeInteger(size) || size < 1 || size > MAX_FILE_BYTES || !GENERATION_PATTERN.test(generation) || !MD5_PATTERN.test(md5Hash)) {
    fail("invalid-argument", "Tệp kết quả không hợp lệ.");
  }
  const expectedPath = expectedAcceptanceResultStoragePath(rawProjectId, rawItemId, id);
  if (String(value.storagePath || "") !== expectedPath) fail("invalid-argument", "Đường dẫn tệp kết quả không hợp lệ.");
  return {
    id,
    name: text(value.name, "Tên tệp", 240, { required: true }),
    contentType,
    size,
    storagePath: expectedPath,
    uploadedAt: text(value.uploadedAt, "Thời điểm tải tệp", 80, { required: true }),
    uploaderUid: text(value.uploaderUid, "Người tải tệp", 128, { required: true }),
    generation,
    md5Hash,
  };
}

function normalizeAcceptanceResultInput(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) fail("invalid-argument", "Kết quả nghiệm thu không hợp lệ.");
  const allowed = new Set(["projectId", "itemId", "expectedStateRevision", "number", "subject", "sharePointUrl", "files"]);
  if (Object.keys(input).some(key => !allowed.has(key))) fail("invalid-argument", "Kết quả nghiệm thu chứa trường không được hỗ trợ.");
  const normalizedProjectId = projectId(input.projectId);
  const itemId = acceptanceItemId(input.itemId);
  const expectedStateRevision = Number(input.expectedStateRevision);
  if (!Number.isInteger(expectedStateRevision) || expectedStateRevision < 0 || expectedStateRevision > 1_000_000) {
    fail("invalid-argument", "Phiên bản kết quả không hợp lệ.");
  }
  const files = Array.isArray(input.files) ? input.files.map(file => normalizeFileDescriptor(file, normalizedProjectId, itemId)) : null;
  if (!files || files.length > 10 || new Set(files.map(file => file.id)).size !== files.length) fail("invalid-argument", "Danh sách tệp kết quả không hợp lệ.");
  const subject = text(input.subject, "Tên kết quả", 240, { required: true });
  const sharePointUrl = text(input.sharePointUrl, "Liên kết SharePoint", 1200, { url: true });
  if (!files.length && !sharePointUrl) fail("invalid-argument", "Cần đính kèm ít nhất một tệp hoặc liên kết SharePoint.");
  return {
    projectId: normalizedProjectId,
    itemId,
    expectedStateRevision,
    number: text(input.number, "Số hiệu", 120),
    subject,
    sharePointUrl,
    files,
  };
}

function normalizeUploadIntent(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) fail("invalid-argument", "Thông tin tải tệp không hợp lệ.");
  const allowed = new Set(["projectId", "itemId", "fileId", "name", "contentType", "size"]);
  if (Object.keys(input).some(key => !allowed.has(key))) fail("invalid-argument", "Thông tin tải tệp chứa trường không được hỗ trợ.");
  const normalizedProjectId = projectId(input.projectId);
  const itemId = acceptanceItemId(input.itemId);
  const fileId = pathId(input.fileId, "Mã tệp");
  const contentType = text(input.contentType, "Định dạng tệp", 160, { required: true }).toLowerCase();
  const size = Number(input.size);
  if (!ALLOWED_CONTENT_TYPES.has(contentType) || !Number.isSafeInteger(size) || size < 1 || size > MAX_FILE_BYTES) fail("invalid-argument", "Thông tin tệp tải lên không hợp lệ.");
  return { projectId: normalizedProjectId, itemId, fileId, name: text(input.name, "Tên tệp", 240, { required: true }), contentType, size };
}

async function assertMayManage({ db, actor, rawProjectId }) {
  const allowed = hasPermission(actor, PERMISSIONS.PROJECT_UPDATE) || await hasProjectRolePermission({
    db,
    projectId: rawProjectId,
    uid: actor?.uid,
    permission: PERMISSIONS.PROJECT_UPDATE,
  });
  if (!allowed) fail("permission-denied", "Bạn không có quyền cập nhật kết quả thủ tục của dự án.");
  await assertProjectRetained({ db, rawProjectId });
}

async function createProjectAcceptanceResultUploadUrl({ db, bucket, actor, input, nowMs = Date.now() }) {
  if (!db?.collection || !bucket?.file) fail("unavailable", "Firebase Storage chưa sẵn sàng.");
  const intent = normalizeUploadIntent(input);
  await assertMayManage({ db, actor, rawProjectId: intent.projectId });
  const storagePath = expectedAcceptanceResultStoragePath(intent.projectId, intent.itemId, intent.fileId);
  const storedFile = bucket.file(storagePath);
  const [exists] = await storedFile.exists();
  if (exists) fail("already-exists", "Tệp chờ tải đã tồn tại. Vui lòng thử lại.");
  const expiresAtMs = nowMs + UPLOAD_URL_TTL_MS;
  const extensionHeaders = {
    "x-goog-if-generation-match": "0",
    "x-goog-meta-projectid": intent.projectId,
    "x-goog-meta-projectmarkerid": projectMarkerIdForProject(intent.projectId),
    "x-goog-meta-acceptanceitemid": intent.itemId,
    "x-goog-meta-fileid": intent.fileId,
    "x-goog-meta-originalnameencoded": encodeURIComponent(intent.name),
    "x-goog-meta-uploaderuid": String(actor?.uid || ""),
    "x-goog-meta-classification": "internal",
  };
  const [url] = await storedFile.getSignedUrl({ version: "v4", action: "write", expires: expiresAtMs, contentType: intent.contentType, extensionHeaders });
  return { url, headers: { "Content-Type": intent.contentType, ...extensionHeaders }, expiresAt: new Date(expiresAtMs).toISOString() };
}

function metadataMatches(metadata, intent, actorUid) {
  const custom = metadata?.metadata && typeof metadata.metadata === "object" ? metadata.metadata : {};
  return String(metadata?.name || "") === expectedAcceptanceResultStoragePath(intent.projectId, intent.itemId, intent.fileId) &&
    String(metadata?.contentType || "").toLowerCase() === intent.contentType && Number(metadata?.size) === intent.size &&
    String(custom.projectid || custom.projectId || "") === intent.projectId &&
    String(custom.projectmarkerid || custom.projectMarkerId || "") === projectMarkerIdForProject(intent.projectId) &&
    String(custom.acceptanceitemid || custom.acceptanceItemId || "") === intent.itemId &&
    String(custom.fileid || custom.fileId || "") === intent.fileId && String(custom.uploaderuid || custom.uploaderUid || "") === actorUid &&
    String(custom.classification || "") === "internal";
}

async function finalizeProjectAcceptanceResultUpload({ db, bucket, actor, input }) {
  if (!db?.collection || !bucket?.file) fail("unavailable", "Firebase Storage chưa sẵn sàng.");
  const intent = normalizeUploadIntent(input);
  await assertMayManage({ db, actor, rawProjectId: intent.projectId });
  const storedFile = bucket.file(expectedAcceptanceResultStoragePath(intent.projectId, intent.itemId, intent.fileId));
  let metadata;
  try { [metadata] = await storedFile.getMetadata(); } catch (error) {
    if (Number(error?.code) === 404) fail("not-found", "Không tìm thấy tệp vừa tải lên.");
    throw error;
  }
  const actorUid = String(actor?.uid || "");
  if (!metadataMatches(metadata, intent, actorUid)) fail("failed-precondition", "Metadata tệp tải lên không khớp yêu cầu xác nhận.");
  if (String(metadata?.metadata?.finalized || "") !== "true" || hasPersistentDownloadToken(metadata)) {
    await storedFile.setMetadata({ metadata: { ...(metadata.metadata || {}), firebaseStorageDownloadTokens: null, finalized: "true" } }, storagePreconditions(metadata));
    [metadata] = await storedFile.getMetadata();
    if (!metadataMatches(metadata, intent, actorUid) || String(metadata?.metadata?.finalized || "") !== "true" || hasPersistentDownloadToken(metadata)) {
      fail("failed-precondition", "Không thể xác nhận an toàn tệp vừa tải lên.");
    }
  }
  const uploadedAt = new Date(String(metadata?.timeCreated || ""));
  if (Number.isNaN(uploadedAt.getTime()) || !GENERATION_PATTERN.test(String(metadata?.generation || "")) || !MD5_PATTERN.test(String(metadata?.md5Hash || ""))) {
    fail("failed-precondition", "Metadata tệp tải lên không hợp lệ.");
  }
  return { ok: true, file: { id: intent.fileId, name: intent.name, storagePath: expectedAcceptanceResultStoragePath(intent.projectId, intent.itemId, intent.fileId), contentType: intent.contentType, size: intent.size, uploadedAt: uploadedAt.toISOString(), uploaderUid: actorUid, generation: String(metadata.generation), md5Hash: String(metadata.md5Hash) } };
}

function publicResult(data = {}) {
  return { id: String(data.id || ""), projectId: String(data.projectId || ""), itemId: String(data.itemId || ""), stateRevision: Number(data.stateRevision || 0), number: String(data.number || ""), subject: String(data.subject || ""), sharePointUrl: String(data.sharePointUrl || ""), files: Array.isArray(data.files) ? data.files : [], updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate().toISOString() : String(data.updatedAt || "") };
}

async function saveProjectAcceptanceResult({ db, actor, input, now = Timestamp.now() }) {
  if (!db?.collection) fail("unavailable", "Firestore chưa sẵn sàng.");
  const normalized = normalizeAcceptanceResultInput(input);
  await assertMayManage({ db, actor, rawProjectId: normalized.projectId });
  const ref = db.collection(ACCEPTANCE_RESULT_COLLECTION).doc(acceptanceResultId(normalized.projectId, normalized.itemId));
  let result;
  await db.runTransaction(async transaction => {
    const snapshot = await transaction.get(ref);
    const current = snapshot.exists ? snapshot.data() || {} : {};
    const actualRevision = Number.isInteger(current.stateRevision) ? current.stateRevision : 0;
    if (actualRevision !== normalized.expectedStateRevision) fail("failed-precondition", "Kết quả đã được cập nhật ở phiên khác.");
    result = { schemaVersion: 1, id: acceptanceResultId(normalized.projectId, normalized.itemId), projectId: normalized.projectId, projectMarkerId: projectMarkerIdForProject(normalized.projectId), itemId: normalized.itemId, stateRevision: actualRevision + 1, number: normalized.number, subject: normalized.subject, sharePointUrl: normalized.sharePointUrl, files: normalized.files, createdAt: current.createdAt || now, createdBy: current.createdBy || String(actor?.uid || ""), updatedAt: now, updatedBy: String(actor?.uid || "") };
    transaction.set(ref, result, { merge: false });
  });
  return { ok: true, result: publicResult(result) };
}

async function listProjectAcceptanceResults({ db, actor, rawProjectId }) {
  const normalizedProjectId = projectId(rawProjectId);
  if (!hasPermission(actor, PERMISSIONS.WORKSPACE_ACCESS)) fail("permission-denied", "Bạn không có quyền xem kết quả dự án.");
  await assertProjectRetained({ db, rawProjectId: normalizedProjectId });
  const snapshot = await db.collection(ACCEPTANCE_RESULT_COLLECTION).where("projectId", "==", normalizedProjectId).limit(250).get();
  return { results: snapshot.docs.map(document => publicResult(document.data() || {})).filter(item => isSupportedResultItemId(item.itemId)) };
}

async function getProjectAcceptanceResultDownloadUrl({ db, bucket, actor, input, nowMs = Date.now() }) {
  const normalizedProjectId = projectId(input?.projectId);
  const itemId = acceptanceItemId(input?.itemId);
  const fileId = pathId(input?.fileId, "Mã tệp");
  const listed = await listProjectAcceptanceResults({ db, actor, rawProjectId: normalizedProjectId });
  const result = listed.results.find(item => item.itemId === itemId);
  const descriptor = result?.files?.find(file => file?.id === fileId);
  if (!descriptor) fail("not-found", "Không tìm thấy tệp kết quả.");
  const expectedPath = expectedAcceptanceResultStoragePath(normalizedProjectId, itemId, fileId);
  if (descriptor.storagePath !== expectedPath) fail("failed-precondition", "Liên kết tệp kết quả không hợp lệ.");
  const storedFile = bucket.file(expectedPath);
  const [exists] = await storedFile.exists();
  if (!exists) fail("not-found", "Tệp kết quả không còn tồn tại.");
  const [url] = await storedFile.getSignedUrl({ version: "v4", action: "read", expires: nowMs + DOWNLOAD_TTL_MS, queryParams: { generation: String(descriptor.generation) }, responseDisposition: `attachment; filename*=UTF-8''${encodeRfc5987(safeDownloadName(descriptor.name))}` });
  return { url, fileName: safeDownloadName(descriptor.name), expiresAt: new Date(nowMs + DOWNLOAD_TTL_MS).toISOString() };
}

module.exports = { ACCEPTANCE_RESULT_COLLECTION, ACCEPTANCE_RESULT_ITEM_IDS, acceptanceResultId, createProjectAcceptanceResultUploadUrl, expectedAcceptanceResultStoragePath, finalizeProjectAcceptanceResultUpload, getProjectAcceptanceResultDownloadUrl, listProjectAcceptanceResults, normalizeAcceptanceResultInput, saveProjectAcceptanceResult };
