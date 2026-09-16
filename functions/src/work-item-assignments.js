"use strict";

const crypto = require("node:crypto");
const { COLLECTIONS } = require("./constants");
const { fail } = require("./errors");
const { assertProjectActive, projectMarkerIdForProject } = require("./deleted-projects");
const { loadRolePolicy, PERMISSIONS, hasPermission } = require("./permissions");
const { hasProjectRolePermission } = require("./governance");
const { mirrorWorkItemMutation } = require("./project-data-split");
const { getWorkItemCatalogEntry } = require("./work-item-catalog");

const WORK_ITEM_COLLECTION = "dlegal_project_work_items";
const PATH_ID_PATTERN = /^[A-Za-z0-9._%~-]+$/;
const INPUT_FIELDS = new Set([
  "projectId", "stepId", "itemKey", "title", "assigneeUids", "expectedStateRevision",
  "legacyAssigneeLabel", "legacyComment",
]);

function text(value, maximum, { required = false } = {}) {
  const normalized = String(value ?? "").trim().replace(/\s+/g, " ").normalize("NFC");
  if ((required && !normalized) || normalized.length > maximum || /[\u0000-\u001F\u007F]/.test(normalized)) {
    fail("invalid-argument", "Thông tin phân công không hợp lệ.");
  }
  return normalized;
}

function projectId(value) {
  const normalized = text(value, 120, { required: true });
  if (/[\/\u0000-\u001F\u007F]/.test(normalized)) fail("invalid-argument", "Mã dự án không hợp lệ.");
  return normalized;
}

function pathId(value, label) {
  const normalized = text(value, 360, { required: true });
  if (!PATH_ID_PATTERN.test(normalized) || normalized === "." || normalized === ".." || /%(?![0-9A-Fa-f]{2})/.test(normalized)) {
    fail("invalid-argument", `${label} không hợp lệ.`);
  }
  return normalized;
}

function encodePathIdentity(value) {
  return encodeURIComponent(value).replace(/[!'()*]/g, character => (
    `%${character.charCodeAt(0).toString(16).toUpperCase()}`
  ));
}

function workItemIdFor(project, stepId, itemKey) {
  return pathId(
    `${encodePathIdentity(project)}__s${stepId}__${encodePathIdentity(itemKey)}`,
    "Mã đầu việc",
  );
}

function nextId(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(8).toString("hex")}`;
}

function normalizeInput(input = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    fail("invalid-argument", "Yêu cầu phân công không hợp lệ.");
  }
  if (Object.keys(input).some(key => !INPUT_FIELDS.has(key))) {
    fail("invalid-argument", "Yêu cầu phân công chứa trường không được hỗ trợ.");
  }
  const normalizedProjectId = projectId(input.projectId);
  const stepId = Number(input.stepId);
  if (!Number.isInteger(stepId) || stepId < 1 || stepId > 1000) {
    fail("invalid-argument", "Mã thủ tục không hợp lệ.");
  }
  if (!Array.isArray(input.assigneeUids) || input.assigneeUids.length > 20) {
    fail("invalid-argument", "Danh sách người phụ trách không hợp lệ.");
  }
  const assigneeUids = [...new Set(input.assigneeUids.map(uid => text(uid, 128, { required: true })))];
  if (!Number.isInteger(input.expectedStateRevision) || input.expectedStateRevision < 0) {
    fail("invalid-argument", "Revision trạng thái đầu việc không hợp lệ.");
  }
  const itemKey = text(input.itemKey, 120, { required: true });
  return {
    projectId: normalizedProjectId,
    stepId,
    itemKey,
    title: text(input.title, 500, { required: true }),
    assigneeUids,
    expectedStateRevision: input.expectedStateRevision,
    legacyAssigneeLabel: text(input.legacyAssigneeLabel, 120),
    legacyComment: text(input.legacyComment, 2000),
  };
}

async function loadAssignees(db, assigneeUids) {
  const assignees = [];
  for (const uid of assigneeUids) {
    const snapshot = await db.collection(COLLECTIONS.members).doc(uid).get();
    const member = snapshot.exists ? snapshot.data() || {} : null;
    if (!member || member.uid !== uid || member.status !== "active" || !member.emailVerified) {
      fail("failed-precondition", "Người được chọn không thể nhận đầu việc.", { uid });
    }
    const policy = await loadRolePolicy(db, member.role);
    if (!policy.permissions.includes(PERMISSIONS.WORK_ITEM_CHECK_IN)) {
      fail("failed-precondition", "Người được chọn không thể nhận đầu việc.", { uid });
    }
    assignees.push({ uid, displayName: text(member.displayName, 120, { required: true }) });
  }
  return assignees;
}

function eventData({ id, workItem, actor, fromStatus = "", toStatus = "", note }) {
  return {
    schemaVersion: 1,
    id,
    workItemId: workItem.id,
    projectId: workItem.projectId,
    type: "assignment",
    actorUid: actor.uid,
    actorName: text(actor.displayName || actor.email || actor.uid, 120, { required: true }),
    at: workItem.updatedAt,
    fromStatus,
    toStatus,
    assigneeUid: workItem.assigneeUid,
    assigneeName: workItem.assigneeName,
    revisionId: "",
    revisionNo: 0,
    documentId: "",
    note,
  };
}

function assignmentNote(previous, current) {
  const before = Object.values(previous?.assignees || {}).filter(Boolean).join(", ");
  const after = current.map(member => member.displayName).join(", ");
  if (after && before) return `Chuyển từ ${before} sang ${after}.`;
  if (after) return `Giao cho ${after}.`;
  return before ? `Bỏ phân công của ${before}.` : "Chưa phân công.";
}

function assertDirectAssignmentAllowed(stepId, itemKey) {
  const catalogEntry = getWorkItemCatalogEntry(stepId, itemKey);
  if (catalogEntry?.isAutoFromStep1 || catalogEntry?.isAutoFromStep6) {
    fail("failed-precondition", "Đầu việc này được liên kết tự động từ bước nguồn và không thể phân công trực tiếp.");
  }
}

async function assignWorkItem({ db, actor, input, now = new Date(), eventIdFactory = () => nextId("evt") }) {
  if (!db?.runTransaction || !db?.collection) fail("failed-precondition", "Firestore chưa sẵn sàng.");
  const normalized = normalizeInput(input);
  assertDirectAssignmentAllowed(normalized.stepId, normalized.itemKey);
  const mayAssign = async transaction => (
    hasPermission(actor, PERMISSIONS.WORK_ITEM_ASSIGN) || hasProjectRolePermission({
      db,
      projectId: normalized.projectId,
      uid: actor?.uid,
      permission: PERMISSIONS.WORK_ITEM_ASSIGN,
      transaction,
    })
  );
  if (!await mayAssign()) {
    fail("permission-denied", "Bạn không có quyền giao đầu việc.");
  }
  const selected = await loadAssignees(db, normalized.assigneeUids);
  const projectMarkerId = projectMarkerIdForProject(normalized.projectId);
  await assertProjectActive({ db, projectId: normalized.projectId, projectMarkerId });
  const id = workItemIdFor(normalized.projectId, normalized.stepId, normalized.itemKey);
  const workItemRef = db.collection(WORK_ITEM_COLLECTION).doc(id);
  const eventId = pathId(eventIdFactory(), "Mã sự kiện");

  return db.runTransaction(async transaction => {
    const snapshot = await transaction.get(workItemRef);
    if (!await mayAssign(transaction)) {
      fail("permission-denied", "Bạn không có quyền giao đầu việc.");
    }
    await assertProjectActive({
      db,
      projectId: normalized.projectId,
      projectMarkerId,
      transaction,
    });
    const assignees = Object.fromEntries(selected.map(member => [member.uid, member.displayName]));
    const first = selected[0] || { uid: "", displayName: "" };
    const assigneeUids = selected.map(member => member.uid);
    const assigneeNames = selected.map(member => member.displayName);
    if (!snapshot.exists) {
      if (normalized.expectedStateRevision !== 0) {
        fail("failed-precondition", "Đầu việc đã thay đổi trên thiết bị khác.");
      }
      const workItem = {
        schemaVersion: 1,
        id,
        projectId: normalized.projectId,
        projectMarkerId,
        stepId: normalized.stepId,
        itemKey: normalized.itemKey,
        title: normalized.title,
        assigneeUid: first.uid,
        assigneeName: first.displayName,
        assignees,
        assigneeUids,
        assigneeNames,
        legacyAssigneeLabel: normalized.legacyAssigneeLabel,
        legacyComment: normalized.legacyComment,
        isAutoLinked: false,
        sourceWorkItemIds: [],
        status: "not_started",
        latestRevision: 0,
        latestRevisionId: "",
        stateRevision: 1,
        actualCompletionDate: "",
        completedAt: null,
        completedBy: "",
        reopenedAt: null,
        reopenedBy: "",
        reopenReason: "",
        createdAt: now,
        createdBy: actor.uid,
        updatedAt: now,
        updatedBy: actor.uid,
        lastEventId: eventId,
      };
      transaction.create(workItemRef, workItem);
      const event = eventData({
        id: eventId,
        workItem,
        actor,
        toStatus: workItem.status,
        note: assignmentNote(null, selected),
      });
      transaction.create(workItemRef.collection("events").doc(eventId), event);
      mirrorWorkItemMutation({
        db,
        transaction,
        projectId: normalized.projectId,
        workItem,
        event,
        now,
      });
      return { ok: true, workItemId: id, stateRevision: 1 };
    }

    const current = { id: snapshot.id, ...(snapshot.data() || {}) };
    if (
      current.projectId !== normalized.projectId || Number(current.stepId) !== normalized.stepId ||
      current.itemKey !== normalized.itemKey || String(current.projectMarkerId || "") !== projectMarkerId
    ) {
      fail("failed-precondition", "Định danh đầu việc không khớp dữ liệu hiện tại.");
    }
    const currentRevision = Number(current.stateRevision || 0);
    if (currentRevision !== normalized.expectedStateRevision) {
      fail("failed-precondition", "Đầu việc đã thay đổi trên thiết bị khác.", {
        expectedRevision: normalized.expectedStateRevision,
        actualRevision: currentRevision,
      });
    }
    const stateRevision = currentRevision + 1;
    const update = {
      assigneeUid: first.uid,
      assigneeName: first.displayName,
      assignees,
      assigneeUids,
      assigneeNames,
      legacyAssigneeLabel: normalized.legacyAssigneeLabel,
      stateRevision,
      updatedAt: now,
      updatedBy: actor.uid,
      lastEventId: eventId,
    };
    transaction.update(workItemRef, update);
    const eventWorkItem = { ...current, ...update };
    const event = eventData({
      id: eventId,
      workItem: eventWorkItem,
      actor,
      fromStatus: current.status,
      toStatus: current.status,
      note: assignmentNote(current, selected),
    });
    transaction.create(workItemRef.collection("events").doc(eventId), event);
    mirrorWorkItemMutation({
      db,
      transaction,
      projectId: normalized.projectId,
      workItem: eventWorkItem,
      event,
      now,
    });
    return { ok: true, workItemId: id, stateRevision };
  });
}

module.exports = { assignWorkItem, normalizeInput, workItemIdFor };
