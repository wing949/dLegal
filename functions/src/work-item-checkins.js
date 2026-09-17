"use strict";

const crypto = require("node:crypto");
const { DomainError, fail } = require("./errors");
const { PERMISSIONS, hasPermission } = require("./permissions");
const {
  discardUnreferencedFinalizedWorkItemFiles,
  finalizeStoredWorkItemFile,
} = require("./project-files");
const {
  assertProjectActive,
  projectMarkerIdForProject,
} = require("./deleted-projects");
const { hasProjectRolePermission } = require("./governance");
const { mirrorWorkItemMutation } = require("./project-data-split");
const { getWorkItemCatalogEntry } = require("./work-item-catalog");
const { prepareLinkedWorkItemSync, syncLinkedWorkItems } = require("./work-item-links");

const WORK_ITEM_COLLECTION = "dlegal_project_work_items";
const PATH_ID_PATTERN = /^[A-Za-z0-9._%~-]+$/;
const QUICK_CHECK_IN_NOTE = "Hoàn thành nhanh, không có nội dung hoặc tệp thay đổi.";
const MAX_CHECK_IN_FILES = 10;
const MAX_CHECK_IN_TOTAL_FILE_BYTES = 100 * 1024 * 1024;
const MAX_CHECK_IN_SHAREPOINT_URLS = 10;
const INPUT_FIELDS = new Set([
  "workItemId", "revisionId", "mode", "note", "files", "sharePointUrls", "actualCompletionDate", "expectedStateRevision",
]);
const FILE_FIELDS = new Set([
  "id", "name", "storagePath", "contentType", "size", "uploadedAt", "uploaderUid",
  "generation", "md5Hash",
]);

function text(value, maximum, { required = false } = {}) {
  const normalized = String(value ?? "").trim().replace(/\s+/g, " ").normalize("NFC");
  if ((required && !normalized) || normalized.length > maximum || /[\u0000-\u001F\u007F]/.test(normalized)) {
    fail("invalid-argument", "Thông tin check-in không hợp lệ.");
  }
  return normalized;
}

function dateOnly(value, label = "Ngày hoàn thành thực tế") {
  const normalized = text(value, 10);
  if (!normalized) return "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
    fail("invalid-argument", `${label} không hợp lệ.`);
  }
  const [year, month, day] = normalized.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    fail("invalid-argument", `${label} không hợp lệ.`);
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

function normalizeCheckInFile(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail("invalid-argument", "Descriptor tệp check-in không hợp lệ.");
  }
  if (Object.keys(value).some(key => !FILE_FIELDS.has(key))) {
    fail("invalid-argument", "Descriptor tệp check-in chứa trường không được hỗ trợ.");
  }
  return {
    id: pathId(value.id, "Mã tệp"),
    name: text(value.name, 240, { required: true }),
    contentType: text(value.contentType, 160, { required: true }).toLowerCase(),
    size: value.size,
    generation: value.generation,
    md5Hash: value.md5Hash,
  };
}

function normalizeSharePointUrl(value) {
  const normalized = text(value, 2048, { required: true });
  let parsed;
  try {
    parsed = new URL(normalized);
  } catch {
    fail("invalid-argument", "Link SharePoint không hợp lệ.");
  }
  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (
    parsed.protocol !== "https:" || parsed.username || parsed.password ||
    (parsed.port && parsed.port !== "443") ||
    !hostname.endsWith(".sharepoint.com") || hostname === "sharepoint.com"
  ) {
    fail("invalid-argument", "Chỉ chấp nhận link HTTPS thuộc SharePoint.");
  }
  return parsed.href;
}

function normalizeCheckInInput(input, revisionIdFactory) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    fail("invalid-argument", "Yêu cầu check-in không hợp lệ.");
  }
  if (Object.keys(input).some(key => !INPUT_FIELDS.has(key))) {
    fail("invalid-argument", "Yêu cầu check-in chứa trường không được hỗ trợ.");
  }
  const mode = text(input.mode || "standard", 30, { required: true });
  if (!["standard", "quick_no_change"].includes(mode)) {
    fail("invalid-argument", "Chế độ check-in không hợp lệ.");
  }
  if (!Array.isArray(input.files) || input.files.length > MAX_CHECK_IN_FILES) {
    fail("invalid-argument", `Mỗi revision chỉ được đính kèm tối đa ${MAX_CHECK_IN_FILES} tệp.`);
  }
  const files = input.files.map(normalizeCheckInFile);
  const totalFileBytes = files.reduce((total, file) => total + Number(file.size || 0), 0);
  if (!Number.isSafeInteger(totalFileBytes) || totalFileBytes > MAX_CHECK_IN_TOTAL_FILE_BYTES) {
    fail("invalid-argument", "Tổng dung lượng tệp của mỗi revision không được vượt quá 100 MB.");
  }
  const rawSharePointUrls = input.sharePointUrls || [];
  if (!Array.isArray(rawSharePointUrls) || rawSharePointUrls.length > MAX_CHECK_IN_SHAREPOINT_URLS) {
    fail("invalid-argument", `Mỗi revision chỉ được đính kèm tối đa ${MAX_CHECK_IN_SHAREPOINT_URLS} Link SharePoint.`);
  }
  const sharePointUrls = [...new Set(rawSharePointUrls.map(normalizeSharePointUrl))];
  if (mode === "quick_no_change" && (files.length || sharePointUrls.length)) {
    fail("invalid-argument", "Check-in nhanh không được kèm tệp hoặc Link SharePoint thay đổi.");
  }
  if (!Number.isInteger(input.expectedStateRevision) || input.expectedStateRevision < 1) {
    fail("invalid-argument", "Revision trạng thái đầu việc không hợp lệ.");
  }
  return {
    workItemId: pathId(input.workItemId, "Mã đầu việc"),
    revisionId: pathId(input.revisionId || revisionIdFactory(), "Mã revision"),
    mode,
    note: mode === "quick_no_change"
      ? QUICK_CHECK_IN_NOTE
      : text(input.note, 2000, { required: true }),
    files,
    sharePointUrls,
    actualCompletionDate: dateOnly(input.actualCompletionDate),
    expectedStateRevision: input.expectedStateRevision,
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
    projectId: workItem.projectId,
    uid: actor?.uid,
    permission,
    transaction,
  });
}

async function assertMayCheckIn({ db, actor, workItem, transaction = null }) {
  const uid = String(actor?.uid || "").trim();
  if (!uid || !await hasEffectiveProjectPermission({
    db, actor, workItem, permission: PERMISSIONS.WORK_ITEM_CHECK_IN, transaction,
  })) {
    fail("permission-denied", "Tài khoản không có quyền check-in đầu việc.");
  }
  if (!workItemAssigneeUids(workItem).includes(uid) &&
      !await hasEffectiveProjectPermission({
        db, actor, workItem, permission: PERMISSIONS.WORK_ITEM_CHECK_IN_ANY, transaction,
      })) {
    fail("permission-denied", "Bạn không phải người phụ trách đầu việc này.");
  }
  return {
    uid,
    displayName: text(actor.displayName || actor.email || uid, 120, { required: true }),
  };
}

function assertDirectLifecycleAllowed(workItem) {
  const catalogEntry = getWorkItemCatalogEntry(workItem?.stepId, workItem?.itemKey);
  if (catalogEntry?.isAutoFromStep1 || catalogEntry?.isAutoFromStep6 || workItem?.isAutoLinked === true) {
    fail("failed-precondition", "Đầu việc này được liên kết tự động từ bước nguồn và không thể check-in trực tiếp.");
  }
}

function workItemRequiresFinalResult(workItem) {
  const itemKey = String(workItem?.itemKey || "").replace(/__amendment_[1-9]\d*$/, "");
  return (Number(workItem?.stepId) === 2 && itemKey === "submission") ||
    (Number(workItem?.stepId) === 3 && itemKey === "infra_submission");
}

function assertCheckInState(current, normalized) {
  if (Number(current.stateRevision) !== normalized.expectedStateRevision) {
    fail("failed-precondition", "Đầu việc đã thay đổi trên thiết bị khác.", {
      expectedRevision: normalized.expectedStateRevision,
      actualRevision: Number(current.stateRevision || 0),
    });
  }
  if (!workItemAssigneeUids(current).length) fail("failed-precondition", "Đầu việc chưa có người phụ trách.");
  if (!["not_started", "in_progress", "revision_required"].includes(current.status)) {
    fail("failed-precondition", "Đầu việc đã check-in; cần mở lại trước khi tạo revision mới.");
  }
  if (
    normalized.mode === "quick_no_change" &&
    (!["not_started", "in_progress"].includes(current.status) || String(current.reopenReason || "").trim())
  ) {
    fail("failed-precondition", "Revision phát sinh từ yêu cầu chỉnh sửa phải được check-in đầy đủ.");
  }
}

function nextId(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(8).toString("hex")}`;
}

function serializeTimestamp(value) {
  if (value?.toDate instanceof Function) return value.toDate().toISOString();
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

async function checkInWorkItem({
  db,
  bucket,
  actor,
  input,
  now = new Date(),
  revisionIdFactory = () => nextId("rev"),
  eventIdFactory = () => nextId("evt"),
}) {
  if (!db?.runTransaction || !db?.collection) fail("failed-precondition", "Firestore chưa sẵn sàng.");
  const normalized = normalizeCheckInInput(input, revisionIdFactory);
  const workItemRef = db.collection(WORK_ITEM_COLLECTION).doc(normalized.workItemId);
  const revisionRef = workItemRef.collection("revisions").doc(normalized.revisionId);

  const preliminarySnapshot = await workItemRef.get();
  if (!preliminarySnapshot.exists) fail("not-found", "Không tìm thấy đầu việc.");
  const preliminary = { id: preliminarySnapshot.id, ...(preliminarySnapshot.data() || {}) };
  assertDirectLifecycleAllowed(preliminary);
  const preliminaryActor = await assertMayCheckIn({ db, actor, workItem: preliminary });
  assertCheckInState(preliminary, normalized);
  const expectedMarkerId = projectMarkerIdForProject(preliminary.projectId);
  if (String(preliminary.projectMarkerId || "") !== expectedMarkerId) {
    fail("failed-precondition", "Marker hoạt động của đầu việc không khớp dự án.");
  }
  await assertProjectActive({
    db,
    projectId: preliminary.projectId,
    projectMarkerId: expectedMarkerId,
  });
  if (normalized.files.length && !bucket?.file) {
    fail("unavailable", "Firebase Storage chưa sẵn sàng.");
  }

  const verifiedFiles = [];
  try {
    for (const file of normalized.files) {
      verifiedFiles.push(await finalizeStoredWorkItemFile({
        bucket,
        descriptor: {
          workItemId: normalized.workItemId,
          recordType: "revision",
          recordId: normalized.revisionId,
          fileId: file.id,
          name: file.name,
          contentType: file.contentType,
          size: file.size,
          generation: file.generation,
          md5Hash: file.md5Hash,
        },
        projectId: storageProjectId(preliminary.projectId),
        actorUid: preliminaryActor.uid,
      }));
    }

    const eventId = pathId(eventIdFactory(), "Mã sự kiện");
    return await db.runTransaction(async transaction => {
      const currentSnapshot = await transaction.get(workItemRef);
      if (!currentSnapshot.exists) fail("not-found", "Không tìm thấy đầu việc.");
      const existingRevision = await transaction.get(revisionRef);
      if (existingRevision.exists) fail("already-exists", "Mã revision đã tồn tại.");
      const current = { id: currentSnapshot.id, ...(currentSnapshot.data() || {}) };
      assertDirectLifecycleAllowed(current);
      const currentActor = await assertMayCheckIn({ db, actor, workItem: current, transaction });
      assertCheckInState(current, normalized);
      if (String(current.projectId || "") !== String(preliminary.projectId || "")) {
        fail("failed-precondition", "Dự án của đầu việc đã thay đổi.");
      }
      await assertProjectActive({
        db,
        projectId: current.projectId,
        projectMarkerId: current.projectMarkerId,
        transaction,
      });
      const linkedSyncPrepared = [1, 6].includes(Number(current.stepId))
        ? await prepareLinkedWorkItemSync({
          db,
          transaction,
          projectId: current.projectId,
        })
        : null;

      const revisionNo = Number(current.latestRevision || 0) + 1;
      const nextStateRevision = Number(current.stateRevision || 0) + 1;
      const status = workItemRequiresFinalResult(current) ? "awaiting_result" : "completed";
      const plannedDeadlineDate = /^\d{4}-\d{2}-\d{2}$/.test(String(current.plannedDeadlineDate || "").trim())
        ? String(current.plannedDeadlineDate).trim()
        : "";
      const savedRevision = {
        schemaVersion: 1,
        id: normalized.revisionId,
        workItemId: current.id,
        projectId: current.projectId,
        revisionNo,
        mode: normalized.mode,
        note: normalized.note,
        files: verifiedFiles,
        sharePointUrls: normalized.sharePointUrls,
        actualCompletionDate: normalized.actualCompletionDate,
        plannedDeadlineDate,
        createdAt: now,
        createdBy: currentActor.uid,
      };
      transaction.create(revisionRef, savedRevision);
      const update = {
        status,
        latestRevision: revisionNo,
        latestRevisionId: normalized.revisionId,
        stateRevision: nextStateRevision,
        actualCompletionDate: normalized.actualCompletionDate,
        completedAt: status === "completed" ? now : null,
        completedBy: status === "completed" ? currentActor.uid : "",
        updatedAt: now,
        updatedBy: currentActor.uid,
        lastEventId: eventId,
      };
      transaction.update(workItemRef, update);
      const event = {
        schemaVersion: 1,
        id: eventId,
        workItemId: current.id,
        projectId: current.projectId,
        type: "checkin",
        actorUid: currentActor.uid,
        actorName: currentActor.displayName,
        at: now,
        fromStatus: current.status,
        toStatus: status,
        assigneeUid: String(current.assigneeUid || ""),
        assigneeName: String(current.assigneeName || ""),
        revisionId: normalized.revisionId,
        revisionNo,
        documentId: "",
        note: normalized.note,
      };
      transaction.create(workItemRef.collection("events").doc(eventId), event);
      mirrorWorkItemMutation({
        db,
        transaction,
        projectId: current.projectId,
        workItem: { ...current, ...update },
        revision: savedRevision,
        event,
        now,
      });
      if (linkedSyncPrepared) {
        await syncLinkedWorkItems({
          db,
          transaction,
          projectId: current.projectId,
          actorUid: currentActor.uid,
          now,
          eventIdFactory,
          sourceOverrides: new Map([[current.id, { ...current, ...update }]]),
          prepared: linkedSyncPrepared,
        });
      }
      return {
        ok: true,
        workItemId: current.id,
        revision: { ...savedRevision, createdAt: serializeTimestamp(now) },
        actualCompletionDate: normalized.actualCompletionDate,
        status,
        stateRevision: nextStateRevision,
      };
    });
  } catch (error) {
    if (error instanceof DomainError) {
      await discardUnreferencedFinalizedWorkItemFiles({
        bucket,
        files: verifiedFiles,
        recordRef: revisionRef,
      });
    }
    throw error;
  }
}

function normalizeLifecycleInput(input = {}, { reopen = false } = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    fail("invalid-argument", "Yêu cầu cập nhật đầu việc không hợp lệ.");
  }
  const fields = reopen
    ? new Set(["workItemId", "expectedStateRevision", "reason", "sourceDocumentId"])
    : new Set(["workItemId", "expectedStateRevision"]);
  if (Object.keys(input).some(key => !fields.has(key))) {
    fail("invalid-argument", "Yêu cầu cập nhật đầu việc chứa trường không được hỗ trợ.");
  }
  const expectedStateRevision = Number(input.expectedStateRevision);
  if (!Number.isInteger(expectedStateRevision) || expectedStateRevision < 1) {
    fail("invalid-argument", "Revision trạng thái đầu việc không hợp lệ.");
  }
  return {
    workItemId: pathId(input.workItemId, "Mã đầu việc"),
    expectedStateRevision,
    reason: reopen ? text(input.reason, 2000, { required: true }) : "",
    sourceDocumentId: reopen && input.sourceDocumentId
      ? pathId(input.sourceDocumentId, "Mã văn bản") : "",
  };
}

async function mutateWorkItemLifecycle({ db, actor, input, now = new Date(), eventIdFactory = () => nextId("evt"), reopen = false } = {}) {
  if (!db?.runTransaction || !db?.collection) fail("failed-precondition", "Firestore chưa sẵn sàng.");
  const normalized = normalizeLifecycleInput(input, { reopen });
  const workItemRef = db.collection(WORK_ITEM_COLLECTION).doc(normalized.workItemId);
  const eventId = pathId(eventIdFactory(), "Mã sự kiện");
  return db.runTransaction(async transaction => {
    const snapshot = await transaction.get(workItemRef);
    if (!snapshot.exists) fail("not-found", "Không tìm thấy đầu việc.");
    const current = { id: snapshot.id, ...(snapshot.data() || {}) };
    assertDirectLifecycleAllowed(current);
    const currentActor = await assertMayCheckIn({ db, actor, workItem: current, transaction });
    const expectedMarkerId = projectMarkerIdForProject(current.projectId);
    if (String(current.projectMarkerId || "") !== expectedMarkerId) {
      fail("failed-precondition", "Marker hoạt động của đầu việc không khớp dự án.");
    }
    await assertProjectActive({ db, projectId: current.projectId, projectMarkerId: expectedMarkerId, transaction });
    const linkedSyncPrepared = [1, 6].includes(Number(current.stepId))
      ? await prepareLinkedWorkItemSync({
        db,
        transaction,
        projectId: current.projectId,
      })
      : null;
    if (Number(current.stateRevision || 0) !== normalized.expectedStateRevision) {
      fail("failed-precondition", "Đầu việc đã thay đổi trên thiết bị khác.");
    }
    if (!reopen && !workItemAssigneeUids(current).length) fail("failed-precondition", "Đầu việc chưa có người phụ trách.");
    if (!reopen && !["not_started", "revision_required"].includes(current.status)) {
      fail("failed-precondition", "Chỉ đầu việc chưa bắt đầu hoặc đang cần chỉnh sửa mới có thể chuyển sang thực hiện.");
    }
    if (reopen && !["awaiting_result", "completed"].includes(current.status)) {
      fail("failed-precondition", "Chỉ đầu việc đã check-in mới có thể được mở lại.");
    }
    const nextStateRevision = Number(current.stateRevision || 0) + 1;
    const activeRevisionNo = reopen ? Number(current.latestRevision || 0) : Number(current.latestRevision || 0) + 1;
    const note = reopen
      ? normalized.reason
      : current.status === "revision_required"
        ? `Bắt đầu chỉnh sửa R${activeRevisionNo}.`
        : `Bắt đầu thực hiện R${activeRevisionNo}.`;
    const update = reopen ? {
      status: "revision_required", stateRevision: nextStateRevision,
      actualCompletionDate: "",
      completedAt: null, completedBy: "", reopenedAt: now, reopenedBy: currentActor.uid,
      reopenReason: normalized.reason, updatedAt: now, updatedBy: currentActor.uid, lastEventId: eventId,
    } : {
      status: "in_progress", stateRevision: nextStateRevision,
      updatedAt: now, updatedBy: currentActor.uid, lastEventId: eventId,
    };
    const event = {
      schemaVersion: 1, id: eventId, workItemId: current.id, projectId: current.projectId,
      type: reopen ? "reopen" : "start", actorUid: currentActor.uid, actorName: currentActor.displayName,
      at: now, fromStatus: current.status, toStatus: update.status,
      assigneeUid: String(current.assigneeUid || ""), assigneeName: String(current.assigneeName || ""),
      revisionId: "", revisionNo: activeRevisionNo, documentId: normalized.sourceDocumentId, note,
    };
    transaction.update(workItemRef, update);
    transaction.create(workItemRef.collection("events").doc(eventId), event);
    mirrorWorkItemMutation({ db, transaction, projectId: current.projectId, workItem: { ...current, ...update }, event, now });
    if (linkedSyncPrepared) {
      await syncLinkedWorkItems({
        db,
        transaction,
        projectId: current.projectId,
        actorUid: currentActor.uid,
        now,
        eventIdFactory,
        sourceOverrides: new Map([[current.id, { ...current, ...update }]]),
        prepared: linkedSyncPrepared,
      });
    }
    return { ok: true, workItemId: current.id, revisionNo: activeRevisionNo, stateRevision: nextStateRevision };
  });
}

function startWorkItem(args = {}) {
  return mutateWorkItemLifecycle({ ...args, reopen: false });
}

function reopenWorkItem(args = {}) {
  return mutateWorkItemLifecycle({ ...args, reopen: true });
}

module.exports = {
  QUICK_CHECK_IN_NOTE,
  checkInWorkItem,
  startWorkItem,
  reopenWorkItem,
  normalizeCheckInInput,
  workItemRequiresFinalResult,
};
