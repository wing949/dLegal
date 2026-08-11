"use strict";

const crypto = require("node:crypto");
const { Timestamp } = require("firebase-admin/firestore");
const { fail } = require("./errors");
const { PERMISSIONS, assertPermission, hasPermission } = require("./permissions");
const { finalizeOrganizationAttachments, normalizeOrganizationAttachments } = require("./organization-files");

const ORGANIZATION_COLLECTION = "dlegal_organizations";
const ORGANIZATION_TYPES = Object.freeze([
  "government",
  "review_consultant",
  "design_consultant",
  "geological_survey_consultant",
  "environment_irc_erc_consultant",
]);
const EDITOR_ROLES = Object.freeze(["owner", "admin", "moderator", "editor"]);
const MANAGER_ROLES = Object.freeze(["owner", "admin"]);
const SAVE_FIELDS = Object.freeze([
  "id",
  "expectedRevision",
  "name",
  "type",
  "province",
  "address",
  "certificateCode",
  "capabilityProfile",
  "attachments",
  "contacts",
  "notes",
]);
const ARCHIVE_FIELDS = Object.freeze(["id", "archived", "expectedRevision", "reason"]);
const CONTACT_FIELDS = Object.freeze(["id", "name", "title", "phone", "email", "isPrimary"]);
const PATH_ID_PATTERN = /^[A-Za-z0-9._%~-]{1,360}$/;
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const MAX_REVISION = 999_999;

function objectInput(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail("invalid-argument", `${label} không hợp lệ.`);
  }
  return value;
}

function rejectUnknownFields(value, allowedFields, label) {
  const unsupported = Object.keys(value).filter((key) => !allowedFields.includes(key));
  if (unsupported.length > 0) {
    fail("invalid-argument", `${label} chứa trường không được hỗ trợ.`, {
      fields: unsupported.slice(0, 10),
    });
  }
}

function normalizeText(value, label, maximum, { required = false, multiline = false } = {}) {
  if (value === undefined || value === null || value === "") {
    if (required) fail("invalid-argument", `${label} là thông tin bắt buộc.`);
    return "";
  }
  if (typeof value !== "string") fail("invalid-argument", `${label} không hợp lệ.`);
  const normalized = value.replace(/\r\n?/g, "\n").trim().normalize("NFC");
  const forbidden = multiline
    ? /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/
    : /[\u0000-\u001F\u007F]/;
  if (
    (required && !normalized) ||
    normalized.length > maximum ||
    forbidden.test(normalized)
  ) {
    fail("invalid-argument", `${label} không hợp lệ hoặc vượt quá ${maximum} ký tự.`);
  }
  return normalized;
}

function normalizePathId(value, label) {
  const normalized = normalizeText(value, label, 360, { required: true });
  if (!PATH_ID_PATTERN.test(normalized)) {
    fail("invalid-argument", `${label} chứa ký tự không hợp lệ.`);
  }
  return normalized;
}

function makeRecordId(prefix) {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, "")}`;
}

function normalizeExpectedRevision(value, { allowZero = true } = {}) {
  const minimum = allowZero ? 0 : 1;
  if (!Number.isInteger(value) || value < minimum || value > MAX_REVISION) {
    fail("invalid-argument", "Revision kỳ vọng không hợp lệ.");
  }
  return value;
}

function normalizeStringList(value, label) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > 20) {
    fail("invalid-argument", `${label} chỉ được có tối đa 20 mục.`);
  }
  const result = [];
  const seen = new Set();
  for (const item of value) {
    const normalized = normalizeText(item, label, 120, { required: true });
    if (!seen.has(normalized)) {
      seen.add(normalized);
      result.push(normalized);
    }
  }
  return result;
}

function normalizeOrganizationContacts(value, idFactory = makeRecordId) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > 10) {
    fail("invalid-argument", "Mỗi tổ chức chỉ được có tối đa 10 người liên hệ.");
  }
  const seen = new Set();
  let primaryCount = 0;
  const contacts = value.map((rawContact, index) => {
    const contact = objectInput(rawContact, `Người liên hệ ${index + 1}`);
    rejectUnknownFields(contact, CONTACT_FIELDS, `Người liên hệ ${index + 1}`);
    const id = contact.id
      ? normalizePathId(contact.id, `Mã người liên hệ ${index + 1}`)
      : normalizePathId(idFactory("contact"), `Mã người liên hệ ${index + 1}`);
    if (seen.has(id)) fail("invalid-argument", "Mã người liên hệ không được trùng nhau.");
    seen.add(id);
    if (contact.isPrimary !== undefined && typeof contact.isPrimary !== "boolean") {
      fail("invalid-argument", `Trạng thái liên hệ chính tại dòng ${index + 1} không hợp lệ.`);
    }
    const isPrimary = contact.isPrimary === true;
    if (isPrimary) primaryCount += 1;
    const email = normalizeText(contact.email, `Email người liên hệ ${index + 1}`, 254)
      .toLowerCase();
    if (email && !EMAIL_PATTERN.test(email)) {
      fail("invalid-argument", `Email người liên hệ ${index + 1} không hợp lệ.`);
    }
    return {
      id,
      name: normalizeText(contact.name, `Tên người liên hệ ${index + 1}`, 120, {
        required: true,
      }),
      title: normalizeText(contact.title, `Chức danh người liên hệ ${index + 1}`, 120),
      phone: normalizeText(contact.phone, `Số điện thoại người liên hệ ${index + 1}`, 40),
      email,
      isPrimary,
    };
  });
  if (contacts.length > 0 && primaryCount !== 1) {
    fail("invalid-argument", "Tổ chức phải có đúng một người liên hệ chính.");
  }
  return contacts;
}

function normalizeSaveInput(value, idFactory = makeRecordId) {
  const input = objectInput(value, "Thông tin tổ chức");
  rejectUnknownFields(input, SAVE_FIELDS, "Thông tin tổ chức");
  const id = input.id
    ? normalizePathId(input.id, "Mã tổ chức")
    : normalizePathId(idFactory("org"), "Mã tổ chức");
  const expectedRevision = normalizeExpectedRevision(input.expectedRevision);
  const type = normalizeText(input.type, "Loại tổ chức", 40, { required: true });
  if (!ORGANIZATION_TYPES.includes(type)) {
    fail("invalid-argument", "Loại tổ chức không hợp lệ.");
  }
  const contacts = normalizeOrganizationContacts(input.contacts, idFactory);
  return {
    id,
    expectedRevision,
    profile: {
      name: normalizeText(input.name, "Tên tổ chức", 300, { required: true }),
      type,
      province: normalizeText(input.province, "Tỉnh/thành", 120),
      address: normalizeText(input.address, "Địa chỉ", 500),
      certificateCode: normalizeText(input.certificateCode, "Mã chứng chỉ năng lực HĐXD", 200),
      capabilityProfile: normalizeText(input.capabilityProfile, "Hồ sơ năng lực", 6000, {
        multiline: true,
      }),
      attachments: normalizeOrganizationAttachments(input.attachments),
      contacts,
      primaryContactId: contacts.find((contact) => contact.isPrimary)?.id || "",
      notes: normalizeText(input.notes, "Ghi chú", 4000, { multiline: true }),
    },
  };
}

function normalizeArchiveInput(value) {
  const input = objectInput(value, "Yêu cầu cập nhật trạng thái tổ chức");
  rejectUnknownFields(input, ARCHIVE_FIELDS, "Yêu cầu cập nhật trạng thái tổ chức");
  if (typeof input.archived !== "boolean") {
    fail("invalid-argument", "Trạng thái lưu trữ không hợp lệ.");
  }
  return {
    id: normalizePathId(input.id, "Mã tổ chức"),
    archived: input.archived,
    expectedRevision: normalizeExpectedRevision(input.expectedRevision, { allowZero: false }),
    reason: normalizeText(input.reason, "Lý do cập nhật trạng thái", 1000, { required: true }),
  };
}

function assertActorRole(actor, allowedRoles, message) {
  if (
    !actor ||
    typeof actor.uid !== "string" ||
    !actor.uid.trim() ||
    actor.uid.length > 128 ||
    /[\u0000-\u001F\u007F]/.test(actor.uid) ||
    !allowedRoles.includes(actor.role)
  ) {
    fail("permission-denied", message);
  }
}

function existingRevision(current, organizationId) {
  if (!current) return 0;
  if (
    current.schemaVersion !== 1 ||
    current.id !== organizationId ||
    !["active", "archived"].includes(current.status) ||
    !Number.isInteger(current.revision) ||
    current.revision < 1 ||
    current.revision > MAX_REVISION ||
    typeof current.createdBy !== "string" ||
    !current.createdBy ||
    !current.createdAt
  ) {
    fail("failed-precondition", "Dữ liệu tổ chức hiện tại không hợp lệ; cần quản trị viên kiểm tra.");
  }
  return current.revision;
}

function assertExpectedRevision(expectedRevision, actualRevision) {
  if (expectedRevision !== actualRevision) {
    fail("failed-precondition", "Tổ chức đã được cập nhật ở phiên làm việc khác.", {
      expectedRevision,
      actualRevision,
    });
  }
}

function snapshotData(organization) {
  const {
    createdAt: _createdAt,
    updatedAt: _updatedAt,
    archivedAt: _archivedAt,
    ...data
  } = organization;
  return data;
}

function organizationSnapshot(organization, operation, actorUid, now, operationReason = "") {
  return {
    schemaVersion: 1,
    id: organization.snapshotId,
    organizationId: organization.id,
    revision: organization.revision,
    operation,
    operationReason,
    snapshotAt: now,
    snapshotBy: actorUid,
    data: snapshotData(organization),
  };
}

function isoTimestamp(value) {
  if (!value) return null;
  if (typeof value.toDate === "function") return value.toDate().toISOString();
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function publicOrganization(organization) {
  return {
    ...organization,
    createdAt: isoTimestamp(organization.createdAt),
    updatedAt: isoTimestamp(organization.updatedAt),
    archivedAt: isoTimestamp(organization.archivedAt),
    archived: organization.status === "archived",
    stateRevision: organization.revision,
  };
}

async function saveOrganization({
  db,
  bucket,
  actor,
  input,
  now = Timestamp.now(),
  idFactory = makeRecordId,
}) {
  if (
    !hasPermission(actor, PERMISSIONS.ORGANIZATION_CREATE) &&
    !hasPermission(actor, PERMISSIONS.ORGANIZATION_UPDATE)
  ) {
    fail("permission-denied", "Bạn không có quyền cập nhật danh bạ tổ chức.");
  }
  const normalized = normalizeSaveInput(input, idFactory);
  if (normalized.profile.attachments.length && !bucket?.file) {
    fail("unavailable", "Firebase Storage chưa sẵn sàng.");
  }
  const attachments = normalized.profile.attachments.length
    ? await finalizeOrganizationAttachments({
      bucket,
      organizationId: normalized.id,
      attachments: normalized.profile.attachments,
      actorUid: actor.uid,
    })
    : [];
  const ref = db.collection(ORGANIZATION_COLLECTION).doc(normalized.id);
  let saved;
  let operation;

  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    const current = snapshot.exists ? snapshot.data() : null;
    assertPermission(
      actor,
      current ? PERMISSIONS.ORGANIZATION_UPDATE : PERMISSIONS.ORGANIZATION_CREATE,
      current
        ? "Bạn không có quyền cập nhật tổ chức."
        : "Bạn không có quyền thêm tổ chức.",
    );
    const actualRevision = existingRevision(current, normalized.id);
    assertExpectedRevision(normalized.expectedRevision, actualRevision);
    if (current?.status === "archived") {
      fail("failed-precondition", "Hãy khôi phục tổ chức trước khi chỉnh sửa.");
    }
    if (actualRevision >= MAX_REVISION) {
      fail("failed-precondition", "Tổ chức đã đạt giới hạn revision.");
    }
    const revision = actualRevision + 1;
    operation = current ? "update" : "create";
    saved = {
      schemaVersion: 1,
      id: normalized.id,
      ...normalized.profile,
      attachments,
      // Liên kết dự án là dữ liệu tự động: được bổ sung khi một đầu việc chọn
      // tổ chức này trong Văn bản đến/đi hoặc Kết quả, không nhận từ biểu mẫu.
      projectIds: normalizeStringList(current?.projectIds || [], "Dự án liên kết"),
      status: "active",
      revision,
      snapshotId: `r${String(revision).padStart(6, "0")}`,
      archivedAt: null,
      archivedBy: "",
      archiveReason: "",
      createdAt: current?.createdAt || now,
      createdBy: current?.createdBy || actor.uid,
      updatedAt: now,
      updatedBy: actor.uid,
    };
    if (current) transaction.set(ref, saved);
    else transaction.create(ref, saved);
    transaction.create(
      ref.collection("snapshots").doc(saved.snapshotId),
      organizationSnapshot(saved, operation, actor.uid, now),
    );
  });

  return { operation, organization: publicOrganization(saved) };
}

async function archiveOrganization({ db, actor, input, now = Timestamp.now() }) {
  assertPermission(
    actor,
    PERMISSIONS.ORGANIZATION_ARCHIVE,
    "Chỉ Owner/Admin được lưu trữ hoặc khôi phục tổ chức.",
  );
  const normalized = normalizeArchiveInput(input);
  const ref = db.collection(ORGANIZATION_COLLECTION).doc(normalized.id);
  let saved;
  const operation = normalized.archived ? "archive" : "restore";

  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists) fail("not-found", "Không tìm thấy tổ chức.");
    const current = snapshot.data();
    const currentRevision = existingRevision(current, normalized.id);
    assertExpectedRevision(normalized.expectedRevision, currentRevision);
    const expectedStatus = normalized.archived ? "active" : "archived";
    if (current?.status !== expectedStatus) {
      fail(
        "failed-precondition",
        normalized.archived ? "Tổ chức đã được lưu trữ." : "Tổ chức đang hoạt động.",
      );
    }
    if (currentRevision >= MAX_REVISION) {
      fail("failed-precondition", "Tổ chức đã đạt giới hạn revision.");
    }
    const revision = currentRevision + 1;
    saved = {
      ...current,
      status: normalized.archived ? "archived" : "active",
      revision,
      snapshotId: `r${String(revision).padStart(6, "0")}`,
      archivedAt: normalized.archived ? now : null,
      archivedBy: normalized.archived ? actor.uid : "",
      archiveReason: normalized.archived ? normalized.reason : "",
      updatedAt: now,
      updatedBy: actor.uid,
    };
    transaction.set(ref, saved);
    transaction.create(
      ref.collection("snapshots").doc(saved.snapshotId),
      organizationSnapshot(saved, operation, actor.uid, now, normalized.reason),
    );
  });

  return { operation, organization: publicOrganization(saved) };
}

module.exports = {
  ARCHIVE_FIELDS,
  CONTACT_FIELDS,
  ORGANIZATION_COLLECTION,
  ORGANIZATION_TYPES,
  MAX_REVISION,
  SAVE_FIELDS,
  archiveOrganization,
  existingRevision,
  normalizeArchiveInput,
  normalizeOrganizationContacts,
  normalizeSaveInput,
  organizationSnapshot,
  publicOrganization,
  saveOrganization,
  snapshotData,
};
