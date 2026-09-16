"use strict";

const crypto = require("node:crypto");
const { DomainError, fail } = require("./errors");
const { PERMISSIONS, hasPermission } = require("./permissions");
const { hasProjectRolePermission } = require("./governance");
const {
  discardUnreferencedFinalizedWorkItemFiles,
  finalizeStoredWorkItemFile,
} = require("./project-files");
const {
  assertProjectActive,
  projectMarkerIdForProject,
} = require("./deleted-projects");
const { MAX_REVISION, organizationSnapshot } = require("./organizations");
const { mirrorWorkItemMutation } = require("./project-data-split");

const WORK_ITEM_COLLECTION = "dlegal_project_work_items";
const ORGANIZATION_COLLECTION = "dlegal_organizations";
const PURPOSES = new Set(["input", "final_result", "other"]);
const DIRECTIONS = new Set(["none", "incoming", "outgoing"]);
const PATH_ID_PATTERN = /^[A-Za-z0-9._%~-]+$/;
const FILE_FIELDS = new Set([
  "id", "name", "storagePath", "contentType", "size", "uploadedAt", "uploaderUid",
  "generation", "md5Hash",
]);
const DOCUMENT_FIELDS = new Set([
  "id", "purpose", "direction", "number", "issueDate", "receivedDate", "subject",
  "counterpartyOrganizationId", "counterpartyName", "repliesToDocumentId",
  "relatedRevisionId", "note", "sharePointUrl", "files",
]);

function text(value, maximum, { required = false } = {}) {
  const normalized = String(value ?? "").trim().replace(/\s+/g, " ").normalize("NFC");
  if ((required && !normalized) || normalized.length > maximum || /[\u0000-\u001F\u007F]/.test(normalized)) {
    fail("invalid-argument", "Thông tin văn bản không hợp lệ.");
  }
  return normalized;
}

function fileText(value, maximum) {
  const normalized = String(value ?? "").trim().normalize("NFC");
  if (!normalized || normalized.length > maximum || /[\u0000-\u001F\u007F]/.test(normalized)) {
    fail("invalid-argument", "Tên tệp không hợp lệ.");
  }
  return normalized;
}

function pathId(value, label, maximum = 360) {
  const normalized = text(value, maximum, { required: true });
  if (
    !PATH_ID_PATTERN.test(normalized) || normalized === "." || normalized === ".." ||
    /%(?![0-9A-Fa-f]{2})/.test(normalized)
  ) {
    fail("invalid-argument", `${label} không hợp lệ.`);
  }
  return normalized;
}

function storageProjectId(value) {
  const normalized = text(value, 120, { required: true });
  if (/[\/\u0000-\u001F\u007F]/.test(normalized)) {
    fail("invalid-argument", "Mã dự án không hợp lệ.");
  }
  return normalized;
}

function dateOnly(value) {
  const normalized = text(value, 10);
  if (normalized && !/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
    fail("invalid-argument", "Ngày văn bản không hợp lệ.");
  }
  return normalized;
}

function sharePointUrl(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  if (raw.length > 2048 || /[\u0000-\u001F\u007F]/.test(raw)) {
    fail("invalid-argument", "Link SharePoint không hợp lệ.");
  }
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    fail("invalid-argument", "Link SharePoint không hợp lệ.");
  }
  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (
    parsed.protocol !== "https:" ||
    parsed.username ||
    parsed.password ||
    (parsed.port && parsed.port !== "443") ||
    !hostname.endsWith(".sharepoint.com") ||
    hostname === "sharepoint.com"
  ) {
    fail("invalid-argument", "Chỉ chấp nhận link HTTPS thuộc SharePoint.");
  }
  return parsed.href;
}

function isoInstant(value) {
  const normalized = text(value, 40, { required: true });
  const date = new Date(normalized);
  if (!/^\d{4}-\d{2}-\d{2}T.*Z$/.test(normalized) || Number.isNaN(date.getTime())) {
    fail("invalid-argument", "Thời điểm tải tệp không hợp lệ.");
  }
  return normalized;
}

function normalizeFile(file, context, actorUid) {
  if (!file || typeof file !== "object" || Array.isArray(file)) {
    fail("invalid-argument", "Descriptor tệp không hợp lệ.");
  }
  if (Object.keys(file).some(key => !FILE_FIELDS.has(key))) {
    fail("invalid-argument", "Descriptor tệp chứa trường không được hỗ trợ.");
  }
  const id = pathId(file.id, "Mã tệp");
  if (file.generation === undefined || file.generation === null || file.generation === "") {
    fail("invalid-argument", "Phiên bản tệp không hợp lệ.");
  }
  const generation = text(file.generation, 40, { required: true });
  if (!/^[1-9][0-9]{0,39}$/.test(generation)) {
    fail("invalid-argument", "Phiên bản tệp không hợp lệ.");
  }
  if (file.md5Hash === undefined || file.md5Hash === null || file.md5Hash === "") {
    fail("invalid-argument", "Checksum tệp không hợp lệ.");
  }
  const md5Hash = text(file.md5Hash, 100, { required: true });
  if (!/^[A-Za-z0-9+/]{22}==$/.test(md5Hash)) fail("invalid-argument", "Checksum tệp không hợp lệ.");
  const size = Number(file.size);
  if (!Number.isInteger(size) || size < 1 || size > 50 * 1024 * 1024) {
    fail("invalid-argument", "Dung lượng tệp không hợp lệ.");
  }
  const expectedPath = [
    "private", "projects", context.projectId, "work-items", context.workItemId,
    "document", context.documentId, id,
  ].join("/");
  if (String(file.storagePath || "") !== expectedPath || String(file.uploaderUid || "") !== actorUid) {
    fail("failed-precondition", "Đường dẫn hoặc người tải tệp không khớp hồ sơ.");
  }
  return {
    id,
    name: fileText(file.name, 240),
    storagePath: expectedPath,
    contentType: text(file.contentType, 160, { required: true }).toLowerCase(),
    size,
    uploadedAt: isoInstant(file.uploadedAt),
    uploaderUid: actorUid,
    generation,
    md5Hash,
  };
}

function normalizeDocument(value, context, actorUid) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail("invalid-argument", "Thông tin văn bản không hợp lệ.");
  }
  if (Object.keys(value).some(key => !DOCUMENT_FIELDS.has(key))) {
    fail("invalid-argument", "Văn bản chứa trường không được hỗ trợ.");
  }
  const purpose = text(value.purpose || "other", 20, { required: true });
  const direction = text(value.direction || "none", 20, { required: true });
  if (!PURPOSES.has(purpose) || !DIRECTIONS.has(direction)) {
    fail("invalid-argument", "Loại hồ sơ hoặc hướng văn bản không hợp lệ.");
  }
  if (purpose === "final_result" && direction !== "incoming") {
    fail("invalid-argument", "Kết quả cuối cùng phải được ghi nhận là văn bản đến.");
  }
  const sourceFiles = value.files === undefined ? [] : value.files;
  if (!Array.isArray(sourceFiles) || sourceFiles.length > 10) {
    fail("invalid-argument", "Văn bản được đính kèm tối đa 10 tệp.");
  }
  const files = sourceFiles.map(file => normalizeFile(file, context, actorUid));
  if (new Set(files.map(file => file.id)).size !== files.length) {
    fail("invalid-argument", "Danh sách tệp chứa mã bị trùng.");
  }
  const normalizedSharePointUrl = sharePointUrl(value.sharePointUrl);
  if (!files.length && !normalizedSharePointUrl) {
    fail("invalid-argument", "Văn bản phải có ít nhất một tệp hoặc Link SharePoint.");
  }
  const optionalPathId = (input, label) => {
    const normalized = text(input, 360);
    return normalized ? pathId(normalized, label) : "";
  };
  const relatedRevisionId = optionalPathId(value.relatedRevisionId, "Mã revision liên quan");
  if (purpose === "final_result" && !relatedRevisionId) {
    fail("invalid-argument", "Kết quả cuối cùng phải liên kết với một revision đã check-in.");
  }
  return {
    schemaVersion: 1,
    id: context.documentId,
    workItemId: context.workItemId,
    projectId: context.projectId,
    purpose,
    direction,
    number: text(value.number, 120),
    issueDate: dateOnly(value.issueDate),
    receivedDate: dateOnly(value.receivedDate),
    subject: text(value.subject, 500, { required: true }),
    counterpartyOrganizationId: optionalPathId(value.counterpartyOrganizationId, "Mã tổ chức"),
    counterpartyName: text(value.counterpartyName, 300),
    repliesToDocumentId: optionalPathId(value.repliesToDocumentId, "Mã văn bản phản hồi"),
    relatedRevisionId,
    note: text(value.note, 2000),
    sharePointUrl: normalizedSharePointUrl,
    files,
  };
}

function workItemAssigneeUids(workItem) {
  const source = workItem?.assignees && typeof workItem.assignees === "object" && !Array.isArray(workItem.assignees)
    ? Object.keys(workItem.assignees)
    : Array.isArray(workItem?.assigneeUids)
      ? workItem.assigneeUids
      : [workItem?.assigneeUid];
  return [...new Set(source.map(value => String(value || "").trim()).filter(Boolean))];
}

async function hasEffectiveProjectPermission({ db, actor, workItem, permission, transaction = null }) {
  return hasPermission(actor, permission) || hasProjectRolePermission({
    db,
    projectId: workItem?.projectId,
    uid: actor?.uid,
    permission,
    transaction,
  });
}

async function assertMayWork({ db, actor, workItem, transaction = null }) {
  const uid = String(actor?.uid || "").trim();
  const role = String(actor?.role || "").trim();
  if (!uid || !await hasEffectiveProjectPermission({
    db, actor, workItem, permission: PERMISSIONS.WORK_ITEM_CHECK_IN, transaction,
  })) {
    fail("permission-denied", "Tài khoản không có quyền cập nhật đầu việc.");
  }
  if (!workItemAssigneeUids(workItem).includes(uid) &&
      !await hasEffectiveProjectPermission({
        db, actor, workItem, permission: PERMISSIONS.WORK_ITEM_CHECK_IN_ANY, transaction,
      })) {
    fail("permission-denied", "Bạn không phải người phụ trách đầu việc này.");
  }
  return { uid, role, displayName: text(actor.displayName || actor.email || uid, 120, { required: true }) };
}

function workItemRequiresFinalResult(workItem) {
  const itemKey = String(workItem?.itemKey || "").replace(/__amendment_[1-9]\d*$/, "");
  return (Number(workItem?.stepId) === 2 && itemKey === "submission") ||
    (Number(workItem?.stepId) === 3 && itemKey === "infra_submission");
}

function nextEventId() {
  return `evt_${Date.now().toString(36)}_${crypto.randomBytes(8).toString("hex")}`;
}

function serializeTimestamp(value) {
  if (value?.toDate instanceof Function) return value.toDate().toISOString();
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

async function saveWorkItemDocument({
  db,
  bucket,
  actor,
  input,
  now = new Date(),
  eventIdFactory = nextEventId,
}) {
  if (!db?.runTransaction || !db?.collection) fail("failed-precondition", "Firestore chưa sẵn sàng.");
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    fail("invalid-argument", "Yêu cầu lưu văn bản không hợp lệ.");
  }
  const allowedInput = new Set(["workItemId", "document", "reopenForRevision", "expectedStateRevision"]);
  if (Object.keys(input).some(key => !allowedInput.has(key))) {
    fail("invalid-argument", "Yêu cầu lưu văn bản chứa trường không được hỗ trợ.");
  }
  const workItemId = pathId(input.workItemId, "Mã đầu việc");
  const documentId = pathId(input.document?.id, "Mã văn bản");
  if (!Number.isInteger(input.expectedStateRevision) || input.expectedStateRevision < 1) {
    fail("invalid-argument", "Revision đầu việc không hợp lệ.");
  }
  const workItemRef = db.collection(WORK_ITEM_COLLECTION).doc(workItemId);
  const documentRef = workItemRef.collection("documents").doc(documentId);

  const preliminarySnapshot = await workItemRef.get();
  if (!preliminarySnapshot.exists) fail("not-found", "Không tìm thấy đầu việc.");
  const preliminary = { id: preliminarySnapshot.id, ...(preliminarySnapshot.data() || {}) };
  const preliminaryActor = await assertMayWork({ db, actor, workItem: preliminary });
  const expectedMarkerId = projectMarkerIdForProject(preliminary.projectId);
  if (String(preliminary.projectMarkerId || "") !== expectedMarkerId) {
    fail("failed-precondition", "Marker hoạt động của đầu việc không khớp dự án.");
  }
  await assertProjectActive({
    db,
    projectId: preliminary.projectId,
    projectMarkerId: expectedMarkerId,
  });
  if (preliminary.stateRevision !== input.expectedStateRevision) {
    fail("failed-precondition", "Đầu việc đã thay đổi trên thiết bị khác.", {
      expectedRevision: input.expectedStateRevision,
      actualRevision: preliminary.stateRevision,
    });
  }
  const reopenForRevision = input.reopenForRevision === true;
  if (reopenForRevision && !["awaiting_result", "completed"].includes(preliminary.status)) {
    fail("failed-precondition", "Chỉ có thể mở lại đầu việc đã check-in.");
  }
  const document = normalizeDocument(input.document, {
    projectId: storageProjectId(preliminary.projectId),
    workItemId,
    documentId,
  }, preliminaryActor.uid);
  if (reopenForRevision && document.direction !== "incoming") {
    fail("invalid-argument", "Chỉ văn bản đến mới có thể mở lại đầu việc.");
  }
  if (reopenForRevision && document.purpose === "final_result") {
    fail("invalid-argument", "Kết quả cuối cùng không thể đồng thời mở lại đầu việc.");
  }
  if (document.purpose === "final_result") {
    if (!["awaiting_result", "completed"].includes(preliminary.status) || !preliminary.latestRevisionId) {
      fail("failed-precondition", "Hãy check-in revision trước khi lưu kết quả cuối cùng.");
    }
    if (document.relatedRevisionId !== preliminary.latestRevisionId) {
      fail("failed-precondition", "Kết quả cuối cùng phải liên kết với revision hiện hành.");
    }
    if (
      preliminary.latestResultDocumentId &&
      preliminary.latestResultRevisionId === preliminary.latestRevisionId
    ) {
      fail("already-exists", "Revision hiện hành đã có kết quả được xác nhận.");
    }
  }
  const verifiedFiles = [];
  try {
    for (const file of document.files) {
      const verified = await finalizeStoredWorkItemFile({
        bucket,
        descriptor: {
          workItemId,
          recordType: "document",
          recordId: documentId,
          fileId: file.id,
          name: file.name,
          contentType: file.contentType,
          size: file.size,
          generation: file.generation,
          md5Hash: file.md5Hash,
        },
        projectId: preliminary.projectId,
        actorUid: preliminaryActor.uid,
      });
      const { recordId: _recordId, ...descriptor } = verified;
      verifiedFiles.push(descriptor);
    }
    document.files = verifiedFiles;
    return await db.runTransaction(async transaction => {
    const [workItemSnapshot, existingDocument] = await Promise.all([
      transaction.get(workItemRef),
      transaction.get(documentRef),
    ]);
    if (!workItemSnapshot.exists) fail("not-found", "Không tìm thấy đầu việc.");
    if (existingDocument.exists) fail("already-exists", "Mã văn bản đã tồn tại.");
    const current = { id: workItemSnapshot.id, ...(workItemSnapshot.data() || {}) };
    const normalizedActor = await assertMayWork({ db, actor, workItem: current, transaction });
    if (String(current.projectId || "") !== document.projectId) {
      fail("failed-precondition", "Dự án của đầu việc đã thay đổi.");
    }
    await assertProjectActive({
      db,
      projectId: current.projectId,
      projectMarkerId: current.projectMarkerId,
      transaction,
    });
    if (current.stateRevision !== input.expectedStateRevision) {
      fail("failed-precondition", "Đầu việc đã thay đổi trên thiết bị khác.", {
        expectedRevision: input.expectedStateRevision,
        actualRevision: current.stateRevision,
      });
    }
    if (reopenForRevision && !["awaiting_result", "completed"].includes(current.status)) {
      fail("failed-precondition", "Chỉ có thể mở lại đầu việc đã check-in.");
    }

    if (document.counterpartyOrganizationId) {
      const organizationRef = db.collection(ORGANIZATION_COLLECTION)
        .doc(document.counterpartyOrganizationId);
      const organizationDocumentSnapshot = await transaction.get(organizationRef);
      const organization = organizationDocumentSnapshot.exists
        ? organizationDocumentSnapshot.data() || {}
        : null;
      if (!organization || organization.id !== document.counterpartyOrganizationId || organization.status !== "active") {
        fail("failed-precondition", "Tổ chức liên kết không tồn tại hoặc đã lưu trữ.");
      }
      document.counterpartyName = text(organization.name, 300, { required: true });
      const knownProjectIds = Array.isArray(organization.projectIds)
        ? organization.projectIds.map((value) => String(value || "").trim()).filter(Boolean)
        : [];
      if (!knownProjectIds.includes(current.projectId)) {
        if (
          organization.schemaVersion !== 1 || !Number.isInteger(organization.revision) ||
          organization.revision < 1 || organization.revision >= MAX_REVISION
        ) {
          fail("failed-precondition", "Dữ liệu tổ chức hiện tại không hợp lệ; cần quản trị viên kiểm tra.");
        }
        const revision = organization.revision + 1;
        const savedOrganization = {
          ...organization,
          projectIds: [...knownProjectIds, current.projectId],
          revision,
          snapshotId: `r${String(revision).padStart(6, "0")}`,
          updatedAt: now,
          updatedBy: normalizedActor.uid,
        };
        transaction.update(organizationRef, savedOrganization);
        transaction.create(
          organizationRef.collection("snapshots").doc(savedOrganization.snapshotId),
          organizationSnapshot(
            savedOrganization,
            "project_link",
            normalizedActor.uid,
            now,
            `Liên kết tự động từ hồ sơ đầu việc của dự án ${current.projectId}.`,
          ),
        );
      }
    }
    if (document.repliesToDocumentId) {
      if (document.repliesToDocumentId === documentId) {
        fail("invalid-argument", "Văn bản không thể phản hồi chính nó.");
      }
      const linked = await transaction.get(
        workItemRef.collection("documents").doc(document.repliesToDocumentId),
      );
      if (!linked.exists || linked.data()?.workItemId !== workItemId) {
        fail("failed-precondition", "Văn bản được phản hồi không thuộc cùng đầu việc.");
      }
    }
    let linkedRevision = null;
    if (document.relatedRevisionId) {
      const linked = await transaction.get(
        workItemRef.collection("revisions").doc(document.relatedRevisionId),
      );
      const linkedData = linked.exists ? linked.data() || {} : null;
      if (
        !linkedData || linkedData.id !== document.relatedRevisionId ||
        linked.id !== document.relatedRevisionId || linkedData.workItemId !== workItemId ||
        linkedData.projectId !== current.projectId ||
        !Number.isInteger(linkedData.revisionNo) || linkedData.revisionNo < 1
      ) {
        fail("failed-precondition", "Revision liên kết không thuộc cùng đầu việc.");
      }
      linkedRevision = linkedData;
    }
    if (document.purpose === "final_result") {
      if (!["awaiting_result", "completed"].includes(current.status) || !current.latestRevisionId) {
        fail("failed-precondition", "Hãy check-in revision trước khi lưu kết quả cuối cùng.");
      }
      if (
        document.relatedRevisionId !== current.latestRevisionId ||
        Number(linkedRevision?.revisionNo || 0) !== Number(current.latestRevision || 0)
      ) {
        fail("failed-precondition", "Kết quả cuối cùng phải liên kết với revision hiện hành.");
      }
      if (current.latestResultDocumentId && current.latestResultRevisionId === current.latestRevisionId) {
        fail("already-exists", "Revision hiện hành đã có kết quả được xác nhận.");
      }
    }

    const eventId = pathId(eventIdFactory(), "Mã sự kiện");
    const nextStateRevision = current.stateRevision + 1;
    const nextStatus = document.purpose === "final_result"
      ? "completed"
      : reopenForRevision ? "revision_required" : current.status;
    const note = document.note || document.subject;
    const savedDocument = { ...document, createdAt: now, createdBy: normalizedActor.uid };
    const update = {
      stateRevision: nextStateRevision,
      updatedAt: now,
      updatedBy: normalizedActor.uid,
      lastEventId: eventId,
    };
    if (document.purpose === "final_result") Object.assign(update, {
      status: "completed",
      latestResultDocumentId: documentId,
      latestResultRevisionId: document.relatedRevisionId,
      latestResultSubject: document.subject,
      latestResultAt: now,
      latestResultBy: normalizedActor.uid,
      ...(current.status === "awaiting_result" || workItemRequiresFinalResult(current) ? {
        completedAt: now,
        completedBy: normalizedActor.uid,
      } : {}),
    });
    if (reopenForRevision) Object.assign(update, {
      status: nextStatus,
      actualCompletionDate: "",
      completedAt: null,
      completedBy: "",
      reopenedAt: now,
      reopenedBy: normalizedActor.uid,
      reopenReason: note,
    });
    transaction.create(documentRef, savedDocument);
    transaction.update(workItemRef, update);
    const event = {
      schemaVersion: 1,
      id: eventId,
      workItemId,
      projectId: current.projectId,
      type: document.purpose === "final_result" ? "result" : "document",
      actorUid: normalizedActor.uid,
      actorName: normalizedActor.displayName,
      at: now,
      fromStatus: current.status,
      toStatus: nextStatus,
      assigneeUid: String(current.assigneeUid || ""),
      assigneeName: String(current.assigneeName || ""),
      revisionId: document.relatedRevisionId || "",
      revisionNo: Number(linkedRevision?.revisionNo || 0),
      documentId,
      note,
    };
    transaction.create(workItemRef.collection("events").doc(eventId), event);
    mirrorWorkItemMutation({
      db,
      transaction,
      projectId: current.projectId,
      workItem: { ...current, ...update },
      document: savedDocument,
      event,
      now,
    });
    return {
      ok: true,
      workItemId,
      document: { ...savedDocument, createdAt: serializeTimestamp(now) },
      resultSummary: document.purpose === "final_result" ? {
        documentId,
        revisionId: document.relatedRevisionId,
        subject: document.subject,
        at: serializeTimestamp(now),
        by: normalizedActor.uid,
      } : null,
      status: nextStatus,
      stateRevision: nextStateRevision,
    };
    });
  } catch (error) {
    if (error instanceof DomainError) {
      await discardUnreferencedFinalizedWorkItemFiles({
        bucket,
        files: verifiedFiles,
        recordRef: documentRef,
      });
    }
    throw error;
  }
}

module.exports = {
  dateOnly,
  normalizeDocument,
  normalizeFile,
  pathId,
  saveWorkItemDocument,
  sharePointUrl,
  storageProjectId,
};
