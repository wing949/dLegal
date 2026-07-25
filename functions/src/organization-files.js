"use strict";

const { fail } = require("./errors");
const {
  DOWNLOAD_TTL_MS,
  encodeRfc5987,
  hasPersistentDownloadToken,
  safeDownloadName,
  storagePreconditions,
} = require("./project-files");

const ORGANIZATION_COLLECTION = "dlegal_organizations";
const PATH_ID_PATTERN = /^[A-Za-z0-9._%~-]+$/;
const GENERATION_PATTERN = /^[1-9][0-9]{0,39}$/;
const MD5_PATTERN = /^[A-Za-z0-9+/]{22}==$/;
const FILE_FIELDS = new Set([
  "id", "name", "storagePath", "contentType", "size", "uploadedAt", "uploaderUid",
  "generation", "md5Hash",
]);
const MAX_FILES = 10;
const MAX_FILE_BYTES = 50 * 1024 * 1024;

function pathId(value, label) {
  const normalized = String(value ?? "").trim();
  if (
    !normalized || normalized.length > 360 || !PATH_ID_PATTERN.test(normalized) ||
    normalized === "." || normalized === ".." || /%(?![0-9A-Fa-f]{2})/.test(normalized)
  ) {
    fail("invalid-argument", `${label} không hợp lệ.`);
  }
  return normalized;
}

function text(value, label, maximum, { required = false } = {}) {
  const normalized = String(value ?? "").trim().normalize("NFC");
  if (
    (required && !normalized) || normalized.length > maximum ||
    /[\u0000-\u001F\u007F]/.test(normalized)
  ) {
    fail("invalid-argument", `${label} không hợp lệ.`);
  }
  return normalized;
}

function isoInstant(value) {
  const normalized = text(value, "Thời điểm tải tệp", 40, { required: true });
  const parsed = new Date(normalized);
  if (!/^\d{4}-\d{2}-\d{2}T.*Z$/.test(normalized) || Number.isNaN(parsed.getTime())) {
    fail("invalid-argument", "Thời điểm tải tệp không hợp lệ.");
  }
  return normalized;
}

function expectedOrganizationStoragePath(organizationId, fileId) {
  return `private/organizations/${pathId(organizationId, "Mã tổ chức")}/profile/${pathId(fileId, "Mã tệp")}`;
}

function normalizeOrganizationAttachment(value, actorUid = "") {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail("invalid-argument", "Descriptor tệp hồ sơ năng lực không hợp lệ.");
  }
  if (Object.keys(value).some((key) => !FILE_FIELDS.has(key))) {
    fail("invalid-argument", "Descriptor tệp hồ sơ năng lực chứa trường không được hỗ trợ.");
  }
  const id = pathId(value.id, "Mã tệp");
  const generation = text(value.generation, "Phiên bản tệp", 40, { required: true });
  const md5Hash = text(value.md5Hash, "Checksum tệp", 100, { required: true });
  const size = Number(value.size);
  if (!GENERATION_PATTERN.test(generation) || !MD5_PATTERN.test(md5Hash)) {
    fail("invalid-argument", "Phiên bản hoặc checksum tệp không hợp lệ.");
  }
  if (!Number.isInteger(size) || size < 1 || size > MAX_FILE_BYTES) {
    fail("invalid-argument", "Dung lượng tệp hồ sơ năng lực không hợp lệ.");
  }
  const uploaderUid = text(value.uploaderUid, "Người tải tệp", 128, { required: true });
  if (actorUid && uploaderUid !== actorUid) {
    fail("failed-precondition", "Người tải tệp không khớp phiên làm việc.");
  }
  return {
    id,
    name: text(value.name, "Tên tệp", 240, { required: true }),
    storagePath: String(value.storagePath || "").trim(),
    contentType: text(value.contentType, "Định dạng tệp", 160, { required: true }).toLowerCase(),
    size,
    uploadedAt: isoInstant(value.uploadedAt),
    uploaderUid,
    generation,
    md5Hash,
  };
}

function normalizeOrganizationAttachments(value, actorUid = "") {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > MAX_FILES) {
    fail("invalid-argument", `Hồ sơ năng lực chỉ được có tối đa ${MAX_FILES} tệp.`);
  }
  const files = value.map((item) => normalizeOrganizationAttachment(item, actorUid));
  const ids = new Set();
  files.forEach((file) => {
    if (ids.has(file.id)) fail("invalid-argument", "Mã tệp hồ sơ năng lực không được trùng nhau.");
    ids.add(file.id);
  });
  return files;
}

function storedFileMetadata(metadata, descriptor, organizationId, { finalized = true } = {}) {
  const custom = metadata?.metadata && typeof metadata.metadata === "object" ? metadata.metadata : {};
  const expectedPath = expectedOrganizationStoragePath(organizationId, descriptor.id);
  const valid = String(metadata?.name || "") === expectedPath &&
    String(metadata?.contentType || "").toLowerCase() === descriptor.contentType &&
    Number(metadata?.size) === descriptor.size &&
    String(metadata?.generation || "") === descriptor.generation &&
    String(metadata?.md5Hash || "") === descriptor.md5Hash &&
    String(custom.organizationId || "") === organizationId &&
    String(custom.fileId || "") === descriptor.id &&
    String(custom.originalName || "").normalize("NFC") === descriptor.name &&
    String(custom.uploaderUid || "") === descriptor.uploaderUid &&
    String(custom.classification || "") === "restricted" &&
    (!finalized || (String(custom.finalized || "") === "true" && !hasPersistentDownloadToken(metadata)));
  if (!valid) fail("failed-precondition", "Metadata tệp hồ sơ năng lực không khớp.");
}

function storedCreatedAt(metadata) {
  const value = String(metadata?.timeCreated || "").trim();
  const parsed = new Date(value);
  if (!value || Number.isNaN(parsed.getTime())) {
    fail("failed-precondition", "Thời điểm tạo tệp trên Storage không hợp lệ.");
  }
  return parsed.toISOString();
}

async function finalizeOrganizationAttachment({ bucket, organizationId, descriptor, actorUid }) {
  if (!bucket?.file) fail("failed-precondition", "Firebase Storage chưa sẵn sàng.");
  const normalizedOrganizationId = pathId(organizationId, "Mã tổ chức");
  const file = normalizeOrganizationAttachment(descriptor);
  const storagePath = expectedOrganizationStoragePath(normalizedOrganizationId, file.id);
  if (file.storagePath !== storagePath) {
    fail("failed-precondition", "Đường dẫn tệp hồ sơ năng lực không khớp.");
  }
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
  storedFileMetadata(metadata, file, normalizedOrganizationId, { finalized: false });
  if (
    String(metadata?.metadata?.finalized || "") !== "true" &&
    String(metadata?.metadata?.uploaderUid || "") !== String(actorUid || "")
  ) {
    fail("permission-denied", "Chỉ người tải lên mới có thể xác nhận tệp nháp.");
  }
  if (String(metadata?.metadata?.finalized || "") !== "true" || hasPersistentDownloadToken(metadata)) {
    try {
      await storedFile.setMetadata({
        metadata: {
          ...(metadata.metadata || {}),
          firebaseStorageDownloadTokens: null,
          finalized: "true",
        },
      }, storagePreconditions(metadata));
    } catch (error) {
      if ([409, 412].includes(Number(error?.code))) {
        fail("failed-precondition", "Tệp đã thay đổi trong lúc xác nhận. Vui lòng tải lại.");
      }
      throw error;
    }
    [metadata] = await storedFile.getMetadata();
  }
  storedFileMetadata(metadata, file, normalizedOrganizationId, { finalized: true });
  return { ...file, storagePath, uploadedAt: storedCreatedAt(metadata) };
}

async function finalizeOrganizationAttachments({ bucket, organizationId, attachments, actorUid }) {
  const normalized = normalizeOrganizationAttachments(attachments);
  const finalized = [];
  for (const attachment of normalized) {
    finalized.push(await finalizeOrganizationAttachment({
      bucket,
      organizationId,
      descriptor: attachment,
      actorUid,
    }));
  }
  return finalized;
}

function normalizeOrganizationAttachmentRequest(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail("invalid-argument", "Thông tin tệp hồ sơ năng lực không hợp lệ.");
  }
  const keys = Object.keys(value);
  if (keys.some((key) => !["organizationId", "fileId"].includes(key))) {
    fail("invalid-argument", "Thông tin tệp hồ sơ năng lực chứa trường không được hỗ trợ.");
  }
  return {
    organizationId: pathId(value.organizationId, "Mã tổ chức"),
    fileId: pathId(value.fileId, "Mã tệp"),
  };
}

async function createOrganizationAttachmentDownloadUrl({ db, bucket, input, nowMs = Date.now() }) {
  if (!db?.collection || !bucket?.file) fail("unavailable", "Firebase Storage chưa sẵn sàng.");
  const request = normalizeOrganizationAttachmentRequest(input);
  const snapshot = await db.collection(ORGANIZATION_COLLECTION).doc(request.organizationId).get();
  if (!snapshot.exists) fail("not-found", "Không tìm thấy tổ chức.");
  const organization = snapshot.data() || {};
  if (organization.id !== request.organizationId) {
    fail("failed-precondition", "Liên kết tổ chức không hợp lệ.");
  }
  const descriptor = Array.isArray(organization.attachments)
    ? organization.attachments.find((file) => file?.id === request.fileId)
    : null;
  if (!descriptor) fail("not-found", "Không tìm thấy tệp hồ sơ năng lực.");
  const file = normalizeOrganizationAttachment(descriptor);
  const storagePath = expectedOrganizationStoragePath(request.organizationId, request.fileId);
  if (file.storagePath !== storagePath) {
    fail("failed-precondition", "Đường dẫn tệp hồ sơ năng lực không khớp.");
  }
  const storedFile = bucket.file(storagePath);
  const [exists] = await storedFile.exists();
  if (!exists) fail("not-found", "Tệp hồ sơ năng lực không còn tồn tại.");
  const [metadata] = await storedFile.getMetadata();
  storedFileMetadata(metadata, file, request.organizationId, { finalized: true });
  const expiresAtMs = nowMs + DOWNLOAD_TTL_MS;
  const fileName = safeDownloadName(file.name);
  const [url] = await storedFile.getSignedUrl({
    version: "v4",
    action: "read",
    expires: expiresAtMs,
    queryParams: { generation: file.generation },
    responseDisposition: `attachment; filename*=UTF-8''${encodeRfc5987(fileName)}`,
  });
  return { url, fileName, expiresAt: new Date(expiresAtMs).toISOString() };
}

module.exports = {
  MAX_FILES,
  createOrganizationAttachmentDownloadUrl,
  expectedOrganizationStoragePath,
  finalizeOrganizationAttachment,
  finalizeOrganizationAttachments,
  normalizeOrganizationAttachmentRequest,
  normalizeOrganizationAttachments,
};
