"use strict";

const { Timestamp } = require("firebase-admin/firestore");
const { fail } = require("./errors");
const { PERMISSIONS, assertPermission } = require("./permissions");
const {
  DOWNLOAD_TTL_MS,
  encodeRfc5987,
  hasPersistentDownloadToken,
  safeDownloadName,
  storagePreconditions,
} = require("./project-files");

const SHARED_RESOURCE_COLLECTION = "dlegal_shared_resources";
const SHARED_RESOURCE_REVISION_COLLECTION = "dlegal_shared_resource_revisions";
const UPLOAD_URL_TTL_MS = 10 * 60 * 1000;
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
const SHARED_RESOURCE_UPLOAD_FIELDS = Object.freeze([
  "scope", "resourceId", "fileId", "title", "type", "source", "stage", "group",
  "documentNumber", "field", "basis", "issueDate", "effectiveDate",
  "name", "contentType", "size", "generation", "md5Hash",
]);
const SHARED_RESOURCE_UPLOAD_INTENT_FIELDS = Object.freeze([
  "scope", "resourceId", "fileId", "name", "contentType", "size",
]);
const STATUTORY_GUIDE_STAGE = "Pháp lý Chủ đầu tư";
const STATUTORY_GUIDE_TYPE = "Workbook cẩm nang pháp lý";
const STATUTORY_GUIDE_GROUP_PATTERN = /^statutory-guide-(en|zh)$/;

function normalizePathId(value, label) {
  const normalized = String(value || "").trim();
  if (!normalized || normalized.length > 360 || !PATH_ID_PATTERN.test(normalized) ||
    normalized === "." || normalized === ".." || /%(?![0-9A-Fa-f]{2})/.test(normalized)) {
    fail("invalid-argument", `${label} không hợp lệ.`);
  }
  return normalized;
}

function normalizeText(value, label, maxLength, { required = false } = {}) {
  const normalized = String(value || "").trim().normalize("NFC");
  if ((required && !normalized) || normalized.length > maxLength || /[\u0000-\u001F\u007F]/.test(normalized)) {
    fail("invalid-argument", `${label} không hợp lệ.`);
  }
  return normalized;
}

function normalizeScope(value) {
  const scope = String(value || "").trim().toLowerCase();
  if (!["library", "internal"].includes(scope)) {
    fail("invalid-argument", "Khu vực lưu tài liệu không hợp lệ.");
  }
  return scope;
}

function permissionForScope(scope) {
  return scope === "library" ? PERMISSIONS.LIBRARY_UPLOAD : PERMISSIONS.INTERNAL_DATA_UPLOAD;
}

function isStatutoryGuideUpload(input = {}) {
  return String(input.scope || "").trim().toLowerCase() === "internal"
    && String(input.stage || "").trim() === STATUTORY_GUIDE_STAGE
    && String(input.type || "").trim() === STATUTORY_GUIDE_TYPE
    && STATUTORY_GUIDE_GROUP_PATTERN.test(String(input.group || "").trim());
}

function statutoryGuideRevisionCounterId(upload) {
  return `${upload.scope}__${upload.group}`;
}

function storedRevision(value) {
  const revision = Number(value);
  return Number.isSafeInteger(revision) && revision >= 0 ? revision : 0;
}

function assertStatutoryGuideManager(actor, input = {}) {
  if (!isStatutoryGuideUpload(input)) return;
  const role = String(actor?.role || "").trim().toLowerCase();
  if (!['owner', 'admin'].includes(role)) {
    fail("permission-denied", "Chỉ Owner hoặc Admin được thay workbook Pháp lý Chủ đầu tư.");
  }
}

function expectedStoragePath(scope, resourceId, fileId) {
  return `private/shared/${scope}/${resourceId}/${fileId}`;
}

function normalizeSharedResourceUploadIntent(input, { allowResourceFields = false } = {}) {
  const allowedFields = allowResourceFields
    ? SHARED_RESOURCE_UPLOAD_FIELDS.filter(field => !["generation", "md5Hash"].includes(field))
    : SHARED_RESOURCE_UPLOAD_INTENT_FIELDS;
  if (!input || typeof input !== "object" || Array.isArray(input) ||
      Object.keys(input).some(key => !allowedFields.includes(key))) {
    fail("invalid-argument", "Thông tin chuẩn bị tải tài liệu không hợp lệ.");
  }
  const scope = normalizeScope(input.scope);
  const resourceId = normalizePathId(input.resourceId, "Mã tài liệu");
  const fileId = normalizePathId(input.fileId, "Mã tệp");
  const contentType = normalizeText(input.contentType, "Định dạng tệp", 160, { required: true }).toLowerCase();
  const size = Number(input.size);
  if (!ALLOWED_CONTENT_TYPES.has(contentType) || !Number.isSafeInteger(size) || size < 1 || size > 50 * 1024 * 1024) {
    fail("invalid-argument", "Thông tin tệp tải lên không hợp lệ.");
  }
  return {
    scope,
    resourceId,
    fileId,
    name: normalizeText(input.name, "Tên tệp", 240, { required: true }),
    contentType,
    size,
  };
}

function normalizeSharedResourceUpload(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    fail("invalid-argument", "Thông tin tài liệu dùng chung không hợp lệ.");
  }
  const allowed = new Set(SHARED_RESOURCE_UPLOAD_FIELDS);
  if (Object.keys(input).some(key => !allowed.has(key))) {
    fail("invalid-argument", "Thông tin tài liệu dùng chung chứa trường không được hỗ trợ.");
  }
  const scope = normalizeScope(input.scope);
  const resourceId = normalizePathId(input.resourceId, "Mã tài liệu");
  const fileId = normalizePathId(input.fileId, "Mã tệp");
  const contentType = normalizeText(input.contentType, "Định dạng tệp", 160, { required: true }).toLowerCase();
  const size = Number(input.size);
  const generation = String(input.generation || "").trim();
  const md5Hash = String(input.md5Hash || "").trim();
  if (!ALLOWED_CONTENT_TYPES.has(contentType) || !Number.isSafeInteger(size) || size < 1 ||
    size > 50 * 1024 * 1024 || !GENERATION_PATTERN.test(generation) || !MD5_PATTERN.test(md5Hash)) {
    fail("invalid-argument", "Thông tin tệp tải lên không hợp lệ.");
  }
  return {
    scope,
    resourceId,
    fileId,
    title: normalizeText(input.title, "Tên tài liệu", 240, { required: true }),
    type: normalizeText(input.type, "Loại tài liệu", 80, { required: true }),
    source: normalizeText(input.source, "Nguồn tài liệu", 240),
    stage: normalizeText(input.stage, "Thủ tục", 160),
    group: normalizeText(input.group, "Nhóm tài liệu", 120),
    documentNumber: normalizeText(input.documentNumber, "Số hiệu văn bản", 80),
    field: normalizeText(input.field, "Lĩnh vực", 120),
    basis: normalizeText(input.basis, "Căn cứ", 480),
    issueDate: normalizeText(input.issueDate, "Ngày ban hành", 32),
    effectiveDate: normalizeText(input.effectiveDate, "Ngày hiệu lực", 32),
    name: normalizeText(input.name, "Tên tệp", 240, { required: true }),
    contentType,
    size,
    generation,
    md5Hash,
  };
}

function normalizeSharedResourceDownloadRequest(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    fail("invalid-argument", "Thông tin tệp tài liệu không hợp lệ.");
  }
  if (Object.keys(input).some(key => !["resourceId", "fileId"].includes(key))) {
    fail("invalid-argument", "Thông tin tệp tài liệu chứa trường không được hỗ trợ.");
  }
  return {
    resourceId: normalizePathId(input.resourceId, "Mã tài liệu"),
    fileId: normalizePathId(input.fileId, "Mã tệp"),
  };
}

function assertStoredFileMatches(metadata, upload, actorUid) {
  const custom = metadata?.metadata && typeof metadata.metadata === "object" ? metadata.metadata : {};
  const expectedPath = expectedStoragePath(upload.scope, upload.resourceId, upload.fileId);
  const valid = String(metadata?.name || "") === expectedPath &&
    String(metadata?.contentType || "").toLowerCase() === upload.contentType &&
    Number(metadata?.size) === upload.size &&
    String(metadata?.generation || "") === upload.generation &&
    String(metadata?.md5Hash || "") === upload.md5Hash &&
    String(custom.scope || "") === upload.scope &&
    String(custom.resourceId || custom.resourceid || "") === upload.resourceId &&
    String(custom.fileId || custom.fileid || "") === upload.fileId &&
    (
      String(custom.originalName || custom.originalname || "").normalize("NFC") === upload.name ||
      (() => {
        try {
          return decodeURIComponent(String(custom.originalNameEncoded || custom.originalnameencoded || "")).normalize("NFC") === upload.name;
        } catch (_error) {
          return false;
        }
      })()
    ) &&
    String(custom.uploaderUid || custom.uploaderuid || "") === actorUid &&
    String(custom.classification || "") === "internal";
  if (!valid) fail("failed-precondition", "Metadata tệp tải lên không khớp yêu cầu xác nhận.");
}

async function createSharedResourceUploadUrl({ db, bucket, actor, input, nowMs = Date.now() }) {
  if (!db?.collection || !bucket?.file) fail("unavailable", "Firebase Storage chưa sẵn sàng.");
  const intent = normalizeSharedResourceUploadIntent(input);
  assertPermission(actor, permissionForScope(intent.scope), "Bạn không có quyền tải tài liệu vào khu vực này.");
  const resourceSnapshot = await db.collection(SHARED_RESOURCE_COLLECTION).doc(intent.resourceId).get();
  if (resourceSnapshot.exists) fail("already-exists", "Mã tài liệu vừa tạo đã tồn tại. Vui lòng thử lại.");
  const storagePath = expectedStoragePath(intent.scope, intent.resourceId, intent.fileId);
  const storedFile = bucket.file(storagePath);
  const [exists] = await storedFile.exists();
  if (exists) fail("already-exists", "Tệp chờ tải đã tồn tại. Vui lòng thử lại.");
  const expiresAtMs = nowMs + UPLOAD_URL_TTL_MS;
  const extensionHeaders = {
    "x-goog-if-generation-match": "0",
    "x-goog-meta-scope": intent.scope,
    "x-goog-meta-resourceid": intent.resourceId,
    "x-goog-meta-fileid": intent.fileId,
    "x-goog-meta-originalnameencoded": encodeURIComponent(intent.name),
    "x-goog-meta-uploaderuid": actor.uid,
    "x-goog-meta-classification": "internal",
  };
  const [url] = await storedFile.getSignedUrl({
    version: "v4",
    action: "write",
    expires: expiresAtMs,
    contentType: intent.contentType,
    extensionHeaders,
  });
  return {
    url,
    headers: { "Content-Type": intent.contentType, ...extensionHeaders },
    expiresAt: new Date(expiresAtMs).toISOString(),
  };
}

async function finalizeSharedResourceSignedUpload({ db, bucket, actor, input, now = Timestamp.now() }) {
  if (!db?.collection || !bucket?.file) fail("unavailable", "Firebase Storage chưa sẵn sàng.");
  const intent = normalizeSharedResourceUploadIntent(input, { allowResourceFields: true });
  assertPermission(actor, permissionForScope(intent.scope), "Bạn không có quyền tải tài liệu vào khu vực này.");
  assertStatutoryGuideManager(actor, input);
  const storagePath = expectedStoragePath(intent.scope, intent.resourceId, intent.fileId);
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
  return finalizeSharedResourceUpload({
    db,
    bucket,
    actor,
    input: {
      ...input,
      scope: intent.scope,
      resourceId: intent.resourceId,
      fileId: intent.fileId,
      name: intent.name,
      contentType: intent.contentType,
      size: intent.size,
      generation: String(metadata?.generation || ""),
      md5Hash: String(metadata?.md5Hash || ""),
    },
    now,
  });
}

function descriptorFromUpload(upload, metadata, actorUid) {
  const uploadedAt = String(metadata?.timeCreated || "").trim();
  if (!uploadedAt || Number.isNaN(new Date(uploadedAt).getTime())) {
    fail("failed-precondition", "Thời điểm tạo tệp trên Storage không hợp lệ.");
  }
  return {
    id: upload.fileId,
    name: upload.name,
    storagePath: expectedStoragePath(upload.scope, upload.resourceId, upload.fileId),
    contentType: upload.contentType,
    size: upload.size,
    uploadedAt: new Date(uploadedAt).toISOString(),
    uploaderUid: actorUid,
    generation: upload.generation,
    md5Hash: upload.md5Hash,
  };
}

async function finalizeSharedResourceUpload({ db, bucket, actor, input, now = Timestamp.now() }) {
  if (!db?.collection || !bucket?.file) fail("unavailable", "Firebase Storage chưa sẵn sàng.");
  const upload = normalizeSharedResourceUpload(input);
  assertPermission(actor, permissionForScope(upload.scope), "Bạn không có quyền tải tài liệu vào khu vực này.");
  assertStatutoryGuideManager(actor, upload);
  const storagePath = expectedStoragePath(upload.scope, upload.resourceId, upload.fileId);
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
  assertStoredFileMatches(metadata, upload, actor.uid);
  if (String(metadata?.metadata?.finalized || "") !== "true" || hasPersistentDownloadToken(metadata)) {
    await storedFile.setMetadata({
      metadata: {
        ...(metadata.metadata || {}),
        firebaseStorageDownloadTokens: null,
        finalized: "true",
      },
    }, storagePreconditions(metadata));
    [metadata] = await storedFile.getMetadata();
    assertStoredFileMatches(metadata, upload, actor.uid);
  }
  if (String(metadata?.metadata?.finalized || "") !== "true" || hasPersistentDownloadToken(metadata)) {
    fail("failed-precondition", "Không thể vô hiệu hóa liên kết tải xuống tồn tại lâu.");
  }
  const file = descriptorFromUpload(upload, metadata, actor.uid);
  const resource = {
    schemaVersion: 2,
    scope: upload.scope,
    title: upload.title,
    type: upload.type,
    source: upload.source,
    stage: upload.stage,
    group: upload.group,
    documentNumber: upload.documentNumber,
    field: upload.field,
    basis: upload.basis,
    issueDate: upload.issueDate,
    effectiveDate: upload.effectiveDate,
    file,
    createdAt: now,
    createdBy: actor.uid,
    updatedAt: now,
    updatedBy: actor.uid,
  };
  const resourceRef = db.collection(SHARED_RESOURCE_COLLECTION).doc(upload.resourceId);
  let storedResource = resource;
  try {
    if (isStatutoryGuideUpload(upload)) {
      const counterRef = db.collection(SHARED_RESOURCE_REVISION_COLLECTION)
        .doc(statutoryGuideRevisionCounterId(upload));
      await db.runTransaction(async transaction => {
        const [existingResource, existingCounter] = await Promise.all([
          transaction.get(resourceRef),
          transaction.get(counterRef),
        ]);
        if (existingResource.exists) {
          fail("already-exists", "Mã tài liệu vừa tạo đã tồn tại. Vui lòng thử lại.");
        }
        const revision = storedRevision(existingCounter.data?.()?.revision) + 1;
        storedResource = { ...resource, revision };
        transaction.set(resourceRef, storedResource);
        transaction.set(counterRef, {
          schemaVersion: 1,
          scope: upload.scope,
          group: upload.group,
          revision,
          updatedAt: now,
          updatedBy: actor.uid,
        });
      });
    } else {
      await resourceRef.create(resource);
    }
  } catch (error) {
    if (String(error?.code || "") === "6" || String(error?.code || "") === "already-exists") {
      fail("already-exists", "Mã tài liệu vừa tạo đã tồn tại. Vui lòng thử lại.");
    }
    throw error;
  }
  return {
    resource: {
      id: upload.resourceId,
      ...storedResource,
      createdAt: now.toDate().toISOString(),
      updatedAt: now.toDate().toISOString(),
    },
  };
}

async function createSharedResourceDownloadUrl({ db, bucket, input, nowMs = Date.now() }) {
  if (!db?.collection || !bucket?.file) fail("unavailable", "Firebase Storage chưa sẵn sàng.");
  const request = normalizeSharedResourceDownloadRequest(input);
  const snapshot = await db.collection(SHARED_RESOURCE_COLLECTION).doc(request.resourceId).get();
  if (!snapshot.exists) fail("not-found", "Không tìm thấy tài liệu.");
  const resource = snapshot.data() || {};
  const scope = normalizeScope(resource.scope);
  const file = resource.file && typeof resource.file === "object" ? resource.file : {};
  const expectedPath = expectedStoragePath(scope, request.resourceId, request.fileId);
  if (String(file.id || "") !== request.fileId || String(file.storagePath || "") !== expectedPath ||
    !GENERATION_PATTERN.test(String(file.generation || "")) || !MD5_PATTERN.test(String(file.md5Hash || ""))) {
    fail("failed-precondition", "Liên kết tệp tài liệu không hợp lệ.");
  }
  const storedFile = bucket.file(expectedPath);
  const [exists] = await storedFile.exists();
  if (!exists) fail("not-found", "Tệp tài liệu không còn tồn tại.");
  const [metadata] = await storedFile.getMetadata();
  const storedName = String(metadata?.name || "");
  if (storedName !== expectedPath || String(metadata?.generation || "") !== String(file.generation) ||
    String(metadata?.md5Hash || "") !== String(file.md5Hash) ||
    String(metadata?.metadata?.finalized || "") !== "true" || hasPersistentDownloadToken(metadata)) {
    fail("failed-precondition", "Tệp tài liệu chưa được xác nhận an toàn.");
  }
  const expiresAtMs = nowMs + DOWNLOAD_TTL_MS;
  const fileName = safeDownloadName(file.name);
  const [url] = await storedFile.getSignedUrl({
    version: "v4",
    action: "read",
    expires: expiresAtMs,
    queryParams: { generation: String(file.generation) },
    responseDisposition: `attachment; filename*=UTF-8''${encodeRfc5987(fileName)}`,
  });
  return { url, fileName, expiresAt: new Date(expiresAtMs).toISOString() };
}

module.exports = {
  SHARED_RESOURCE_COLLECTION,
  SHARED_RESOURCE_REVISION_COLLECTION,
  UPLOAD_URL_TTL_MS,
  createSharedResourceUploadUrl,
  createSharedResourceDownloadUrl,
  expectedStoragePath,
  finalizeSharedResourceSignedUpload,
  finalizeSharedResourceUpload,
  normalizeSharedResourceDownloadRequest,
  normalizeSharedResourceUploadIntent,
  normalizeSharedResourceUpload,
};
