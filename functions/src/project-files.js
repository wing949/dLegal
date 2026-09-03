"use strict";

const { fail } = require("./errors");
const { PERMISSIONS, assertPermission, hasPermission } = require("./permissions");
const { hasProjectRolePermission } = require("./governance");
const {
  assertProjectActive,
  projectMarkerIdForProject,
} = require("./deleted-projects");

const DOWNLOAD_TTL_MS = 2 * 60 * 1000;
const RECORD_COLLECTIONS = Object.freeze({
  document: "documents",
  revision: "revisions",
});
const PATH_ID_PATTERN = /^[A-Za-z0-9._%~-]+$/;
const GENERATION_PATTERN = /^[1-9][0-9]{0,39}$/;
const MD5_PATTERN = /^[A-Za-z0-9+/]{22}==$/;
const WORK_ITEM_COLLECTION = "dlegal_project_work_items";

function normalizePathId(value, label, maximum = 360) {
  const normalized = String(value || "").trim();
  if (
    !normalized ||
    normalized.length > maximum ||
    !PATH_ID_PATTERN.test(normalized) ||
    normalized === "." ||
    normalized === ".." ||
    /%(?![0-9A-Fa-f]{2})/.test(normalized)
  ) {
    fail("invalid-argument", `${label} không hợp lệ.`);
  }
  return normalized;
}

function normalizeWorkItemFileRequest(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail("invalid-argument", "Thông tin tệp không hợp lệ.");
  }
  const allowedFields = new Set(["workItemId", "recordType", "recordId", "fileId"]);
  if (Object.keys(value).some((key) => !allowedFields.has(key))) {
    fail("invalid-argument", "Thông tin tệp chứa trường không được hỗ trợ.");
  }
  const recordType = String(value.recordType || "").trim();
  if (!Object.prototype.hasOwnProperty.call(RECORD_COLLECTIONS, recordType)) {
    fail("invalid-argument", "Loại hồ sơ tệp không hợp lệ.");
  }
  return {
    workItemId: normalizePathId(value.workItemId, "Mã đầu việc"),
    recordType,
    recordId: normalizePathId(value.recordId, "Mã hồ sơ"),
    fileId: normalizePathId(value.fileId, "Mã tệp"),
  };
}

function normalizeFileText(value, label, maximum) {
  const normalized = String(value || "").trim().normalize("NFC");
  if (!normalized || normalized.length > maximum || /[\u0000-\u001F\u007F]/.test(normalized)) {
    fail("invalid-argument", `${label} không hợp lệ.`);
  }
  return normalized;
}

function normalizeFinalizeWorkItemUploadRequest(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail("invalid-argument", "Thông tin xác nhận tệp không hợp lệ.");
  }
  const allowedFields = new Set([
    "workItemId", "recordType", "recordId", "fileId", "name", "contentType",
    "size", "generation", "md5Hash",
  ]);
  if (Object.keys(value).some((key) => !allowedFields.has(key))) {
    fail("invalid-argument", "Thông tin xác nhận tệp chứa trường không được hỗ trợ.");
  }
  const identity = normalizeWorkItemFileRequest({
    workItemId: value.workItemId,
    recordType: value.recordType,
    recordId: value.recordId,
    fileId: value.fileId,
  });
  const size = Number(value.size);
  const generation = String(value.generation || "").trim();
  const md5Hash = String(value.md5Hash || "").trim();
  if (!Number.isInteger(size) || size < 1 || size > 50 * 1024 * 1024) {
    fail("invalid-argument", "Dung lượng tệp không hợp lệ.");
  }
  if (!GENERATION_PATTERN.test(generation)) {
    fail("invalid-argument", "Phiên bản tệp không hợp lệ.");
  }
  if (!MD5_PATTERN.test(md5Hash)) {
    fail("invalid-argument", "Checksum tệp không hợp lệ.");
  }
  return {
    ...identity,
    name: normalizeFileText(value.name, "Tên tệp", 240),
    contentType: normalizeFileText(value.contentType, "Định dạng tệp", 160).toLowerCase(),
    size,
    generation,
    md5Hash,
  };
}

function normalizeStorageProjectId(value) {
  const normalized = String(value || "").trim().normalize("NFC");
  if (!normalized || normalized.length > 120 || /[\/\u0000-\u001F\u007F]/.test(normalized)) {
    fail("invalid-argument", "Mã dự án không hợp lệ.");
  }
  return normalized;
}

function expectedWorkItemStoragePath(projectId, input) {
  return [
    "private/projects",
    normalizeStorageProjectId(projectId),
    "work-items",
    input.workItemId,
    input.recordType,
    input.recordId,
    input.fileId,
  ].join("/");
}

function safeDownloadName(value) {
  return String(value || "tep-dinh-kem")
    .replace(/[\r\n"\\]/g, "-")
    .trim()
    .slice(0, 240) || "tep-dinh-kem";
}

function encodeRfc5987(value) {
  return encodeURIComponent(value).replace(/[!'()*]/g, (character) => (
    `%${character.charCodeAt(0).toString(16).toUpperCase()}`
  ));
}

function assertStoredFileMatches(metadata, descriptor, expectedPath, input) {
  const custom = metadata?.metadata && typeof metadata.metadata === "object"
    ? metadata.metadata
    : {};
  const matches = String(metadata?.name || expectedPath) === expectedPath &&
    String(metadata?.contentType || "") === String(descriptor.contentType || "") &&
    Number(metadata?.size || 0) === Number(descriptor.size || 0) &&
    custom.projectId === String(descriptor.projectId || "") &&
    custom.projectMarkerId === projectMarkerIdForProject(descriptor.projectId) &&
    custom.workItemId === input.workItemId &&
    custom.recordType === input.recordType &&
    custom.recordId === input.recordId &&
    custom.fileId === input.fileId &&
    custom.originalName === String(descriptor.name || "") &&
    custom.uploaderUid === String(descriptor.uploaderUid || "") &&
    ["internal", "restricted"].includes(custom.classification) &&
    custom.finalized === "true" &&
    !hasPersistentDownloadToken(metadata) &&
    (!descriptor.generation || String(metadata?.generation || "") === String(descriptor.generation)) &&
    (!descriptor.md5Hash || String(metadata?.md5Hash || "") === String(descriptor.md5Hash));
  if (!matches) {
    fail("failed-precondition", "Metadata tệp không khớp hồ sơ đã chốt.");
  }
}

function hasPersistentDownloadToken(metadata) {
  return Boolean(String(metadata?.metadata?.firebaseStorageDownloadTokens || "").trim());
}

function workItemAssigneeUids(workItem) {
  const source = workItem?.assignees && typeof workItem.assignees === "object" && !Array.isArray(workItem.assignees)
    ? Object.keys(workItem.assignees)
    : Array.isArray(workItem?.assigneeUids)
      ? workItem.assigneeUids
      : [workItem?.assigneeUid];
  return [...new Set(source.map(value => String(value || "").trim()).filter(Boolean))];
}

async function hasEffectiveProjectPermission({ db, actor, workItem, permission }) {
  return hasPermission(actor, permission) || hasProjectRolePermission({
    db,
    projectId: workItem?.projectId,
    uid: actor?.uid,
    permission,
  });
}

async function assertMayFinalizeUpload({ db, actor, workItem }) {
  const uid = String(actor?.uid || "").trim();
  if (!uid || !await hasEffectiveProjectPermission({
    db, actor, workItem, permission: PERMISSIONS.WORK_ITEM_CHECK_IN,
  })) {
    fail("permission-denied", "Tài khoản không có quyền tải tệp đầu việc.");
  }
  if (!workItemAssigneeUids(workItem).includes(uid) &&
      !await hasEffectiveProjectPermission({
        db, actor, workItem, permission: PERMISSIONS.WORK_ITEM_CHECK_IN_ANY,
      })) {
    fail("permission-denied", "Bạn không phải người phụ trách đầu việc này.");
  }
  return uid;
}

function storagePreconditions(metadata) {
  const generation = Number(metadata?.generation);
  const metageneration = Number(metadata?.metageneration);
  if (
    !Number.isSafeInteger(generation) || generation <= 0 ||
    !Number.isSafeInteger(metageneration) || metageneration <= 0
  ) {
    fail("failed-precondition", "Phiên bản metadata trên Storage không hợp lệ.");
  }
  return {
    ifGenerationMatch: generation,
    ifMetagenerationMatch: metageneration,
  };
}

function assertDraftMetadataMatches(metadata, descriptor, context) {
  const custom = metadata?.metadata && typeof metadata.metadata === "object"
    ? metadata.metadata
    : {};
  const matches = String(metadata?.name || "") === context.storagePath &&
    String(metadata?.contentType || "").toLowerCase() === descriptor.contentType &&
    Number(metadata?.size) === descriptor.size &&
    String(metadata?.generation || "") === descriptor.generation &&
    String(metadata?.md5Hash || "") === descriptor.md5Hash &&
    String(custom.projectId || "") === context.projectId &&
    String(custom.projectMarkerId || "") === context.projectMarkerId &&
    String(custom.workItemId || "") === descriptor.workItemId &&
    String(custom.recordType || "") === descriptor.recordType &&
    String(custom.recordId || "") === descriptor.recordId &&
    String(custom.fileId || "") === descriptor.fileId &&
    String(custom.originalName || "").normalize("NFC") === descriptor.name &&
    String(custom.uploaderUid || "") === context.actorUid &&
    String(custom.classification || "") === "internal";
  if (!matches) {
    fail("failed-precondition", "Metadata tệp tải lên không khớp yêu cầu xác nhận.");
  }
}

function storageCreatedAt(metadata) {
  const value = String(metadata?.timeCreated || "").trim();
  const parsed = new Date(value);
  if (!value || Number.isNaN(parsed.getTime())) {
    fail("failed-precondition", "Thời điểm tạo tệp trên Storage không hợp lệ.");
  }
  return parsed.toISOString();
}

async function finalizeStoredWorkItemFile({ bucket, descriptor, projectId, actorUid }) {
  if (!bucket?.file) fail("failed-precondition", "Firebase Storage chưa sẵn sàng.");
  const normalizedProjectId = normalizeStorageProjectId(projectId);
  const normalized = normalizeFinalizeWorkItemUploadRequest(descriptor);
  const storagePath = expectedWorkItemStoragePath(normalizedProjectId, normalized);
  const storedFile = bucket.file(storagePath);
  let metadata;
  try {
    [metadata] = await storedFile.getMetadata();
  } catch (error) {
    if (Number(error?.code) === 404 || String(error?.code || "") === "storage/object-not-found") {
      fail("not-found", "Không tìm thấy tệp vừa tải lên.");
    }
    throw error;
  }
  assertDraftMetadataMatches(metadata, normalized, {
    actorUid,
    projectId: normalizedProjectId,
    projectMarkerId: projectMarkerIdForProject(normalizedProjectId),
    storagePath,
  });

  const alreadyFinalized = String(metadata?.metadata?.finalized || "") === "true";
  if (!alreadyFinalized || hasPersistentDownloadToken(metadata)) {
    const preconditions = storagePreconditions(metadata);
    try {
      await storedFile.setMetadata({
        metadata: {
          ...(metadata.metadata || {}),
          firebaseStorageDownloadTokens: null,
          finalized: "true",
        },
      }, preconditions);
    } catch (error) {
      if ([409, 412].includes(Number(error?.code))) {
        fail("failed-precondition", "Tệp đã thay đổi trong lúc xác nhận. Vui lòng tải lại.");
      }
      throw error;
    }
    [metadata] = await storedFile.getMetadata();
    assertDraftMetadataMatches(metadata, normalized, {
      actorUid,
      projectId: normalizedProjectId,
      projectMarkerId: projectMarkerIdForProject(normalizedProjectId),
      storagePath,
    });
  }
  if (hasPersistentDownloadToken(metadata) || String(metadata?.metadata?.finalized || "") !== "true") {
    fail("failed-precondition", "Không thể vô hiệu hóa liên kết tải xuống tồn tại lâu.");
  }

  return {
    id: normalized.fileId,
    recordId: normalized.recordId,
    name: normalized.name,
    storagePath,
    contentType: normalized.contentType,
    size: normalized.size,
    uploadedAt: storageCreatedAt(metadata),
    uploaderUid: actorUid,
    generation: normalized.generation,
    md5Hash: normalized.md5Hash,
  };
}

async function discardFinalizedWorkItemFiles({ bucket, files }) {
  if (!bucket?.file) return;
  await Promise.allSettled((Array.isArray(files) ? files : []).map(async file => {
    const generation = Number(file?.generation);
    if (!file?.storagePath || !Number.isSafeInteger(generation) || generation < 1) return;
    await bucket.file(file.storagePath).delete({ ifGenerationMatch: generation });
  }));
}

function storedFileIdentity(file) {
  const storagePath = String(file?.storagePath || "").trim();
  const generation = String(file?.generation || "").trim();
  return storagePath && generation ? `${storagePath}\u0000${generation}` : "";
}

async function discardUnreferencedFinalizedWorkItemFiles({ bucket, files, recordRef }) {
  if (!bucket?.file || !recordRef?.get) return;
  let snapshot;
  try {
    snapshot = await recordRef.get();
  } catch {
    // Dọn mồ côi là best-effort. Nếu không xác minh được hồ sơ bất biến,
    // ưu tiên giữ tệp để sweeper xử lý thay vì mạo hiểm xóa dữ liệu đã commit.
    return;
  }
  if (!snapshot.exists) {
    // Không có reservation xuyên Firestore/Storage nên một request đồng thời
    // vẫn có thể đang chuẩn bị commit cùng record. Giữ lại để sweeper dọn sau.
    return;
  }
  const referenced = new Set(
    (Array.isArray(snapshot.data()?.files) ? snapshot.data().files : [])
      .map(storedFileIdentity)
      .filter(Boolean),
  );
  const unreferenced = (Array.isArray(files) ? files : [])
    .filter(file => !referenced.has(storedFileIdentity(file)));
  await discardFinalizedWorkItemFiles({ bucket, files: unreferenced });
}

async function finalizeWorkItemUpload({ db, bucket, actor, input }) {
  if (!db?.collection) fail("failed-precondition", "Firestore chưa sẵn sàng.");
  const normalized = normalizeFinalizeWorkItemUploadRequest(input);
  const workItemRef = db.collection(WORK_ITEM_COLLECTION).doc(normalized.workItemId);
  const workItemSnapshot = await workItemRef.get();
  if (!workItemSnapshot.exists) fail("not-found", "Không tìm thấy đầu việc.");
  const workItem = { id: workItemSnapshot.id, ...(workItemSnapshot.data() || {}) };
  const actorUid = await assertMayFinalizeUpload({ db, actor, workItem });
  const expectedMarkerId = projectMarkerIdForProject(workItem.projectId);
  if (String(workItem.projectMarkerId || "") !== expectedMarkerId) {
    fail("failed-precondition", "Marker hoạt động của đầu việc không khớp dự án.");
  }
  await assertProjectActive({
    db,
    projectId: workItem.projectId,
    projectMarkerId: expectedMarkerId,
  });
  const recordSnapshot = await workItemRef.collection(RECORD_COLLECTIONS[normalized.recordType])
    .doc(normalized.recordId)
    .get();
  if (recordSnapshot.exists) fail("already-exists", "Hồ sơ đã được chốt, không thể thay tệp.");
  const file = await finalizeStoredWorkItemFile({
    bucket,
    descriptor: normalized,
    projectId: workItem.projectId,
    actorUid,
  });
  return { ok: true, file };
}

async function createWorkItemDownloadUrl({ db, bucket, actor, input, nowMs = Date.now() }) {
  assertPermission(actor, PERMISSIONS.WORKSPACE_ACCESS, "Bạn không có quyền xem tệp đầu việc.");
  const normalized = normalizeWorkItemFileRequest(input);
  const collectionName = RECORD_COLLECTIONS[normalized.recordType];
  const workItemRef = db.collection(WORK_ITEM_COLLECTION).doc(normalized.workItemId);
  const workItemSnapshot = await workItemRef.get();
  if (!workItemSnapshot.exists) fail("not-found", "Không tìm thấy đầu việc.");
  const workItem = { id: workItemSnapshot.id, ...(workItemSnapshot.data() || {}) };
  const expectedMarkerId = projectMarkerIdForProject(workItem.projectId);
  if (String(workItem.projectMarkerId || "") !== expectedMarkerId) {
    fail("failed-precondition", "Marker hoạt động của đầu việc không khớp dự án.");
  }
  await assertProjectActive({
    db,
    projectId: workItem.projectId,
    projectMarkerId: expectedMarkerId,
  });

  const recordSnapshot = await workItemRef
    .collection(collectionName)
    .doc(normalized.recordId)
    .get();
  if (!recordSnapshot.exists) fail("not-found", "Không tìm thấy hồ sơ chứa tệp.");

  const record = recordSnapshot.data() || {};
  if (
    record.id !== normalized.recordId ||
    record.workItemId !== normalized.workItemId ||
    record.projectId !== workItem.projectId
  ) {
    fail("failed-precondition", "Liên kết hồ sơ tệp không hợp lệ.");
  }
  const descriptor = Array.isArray(record.files)
    ? record.files.find((file) => file?.id === normalized.fileId)
    : null;
  if (!descriptor) fail("not-found", "Không tìm thấy tệp trong hồ sơ đã chốt.");

  const expectedPath = expectedWorkItemStoragePath(record.projectId, normalized);
  if (descriptor.storagePath !== expectedPath) {
    fail("failed-precondition", "Đường dẫn tệp không khớp hồ sơ đã chốt.");
  }
  const storedFile = bucket.file(expectedPath);
  const [exists] = await storedFile.exists();
  if (!exists) fail("not-found", "Tệp đính kèm không còn tồn tại.");
  const [metadata] = await storedFile.getMetadata();
  assertStoredFileMatches(metadata, { ...descriptor, projectId: record.projectId }, expectedPath, normalized);
  const generation = String(metadata?.generation || "").trim();
  if (!/^[1-9][0-9]{0,39}$/.test(generation)) {
    fail("failed-precondition", "Phiên bản tệp trên Storage không hợp lệ.");
  }

  const expiresAtMs = nowMs + DOWNLOAD_TTL_MS;
  const fileName = safeDownloadName(descriptor.name);
  const [url] = await storedFile.getSignedUrl({
    version: "v4",
    action: "read",
    expires: expiresAtMs,
    queryParams: { generation },
    responseDisposition: `attachment; filename*=UTF-8''${encodeRfc5987(fileName)}`,
  });
  return {
    url,
    fileName,
    expiresAt: new Date(expiresAtMs).toISOString(),
  };
}

module.exports = {
  DOWNLOAD_TTL_MS,
  createWorkItemDownloadUrl,
  discardFinalizedWorkItemFiles,
  discardUnreferencedFinalizedWorkItemFiles,
  encodeRfc5987,
  expectedWorkItemStoragePath,
  finalizeStoredWorkItemFile,
  finalizeWorkItemUpload,
  hasPersistentDownloadToken,
  normalizeFinalizeWorkItemUploadRequest,
  normalizeWorkItemFileRequest,
  normalizeStorageProjectId,
  safeDownloadName,
  storagePreconditions,
};
