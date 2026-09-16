"use strict";

const crypto = require("node:crypto");
const { COLLECTIONS } = require("./constants");
const { fail } = require("./errors");
const { assertProjectActive, projectMarkerIdForProject } = require("./deleted-projects");
const { loadRolePolicy, PERMISSIONS, hasPermission } = require("./permissions");
const { hasProjectRolePermission } = require("./governance");
const { mirrorWorkItemMutation } = require("./project-data-split");
const { getWorkItemCatalogEntry } = require("./work-item-catalog");
const { prepareLinkedWorkItemSync, syncLinkedWorkItems, workItemIdFor } = require("./work-item-links");

const WORK_ITEM_COLLECTION = "dlegal_project_work_items";
const PATH_ID_PATTERN = /^[A-Za-z0-9._%~-]+$/;
// Each item also mirrors a v2 work item, event and history record. Keep the
// single transaction below safely under Firestore's 500-write limit while
// leaving room for linked-item reconciliation.
const MAX_BULK_ASSIGNMENTS = 80;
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
  const members = await Promise.all(assigneeUids.map(async uid => {
    const snapshot = await db.collection(COLLECTIONS.members).doc(uid).get();
    const member = snapshot.exists ? snapshot.data() || {} : null;
    if (!member || member.uid !== uid || member.status !== "active" || !member.emailVerified) {
      fail("failed-precondition", "Người được chọn không thể nhận đầu việc.", { uid });
    }
    return { uid, member };
  }));
  const roles = [...new Set(members.map(({ member }) => String(member.role || "").trim()))];
  const policies = await Promise.all(roles.map(async role => [role, await loadRolePolicy(db, role)]));
  const policyByRole = new Map(policies);
  return members.map(({ uid, member }) => {
    const policy = policyByRole.get(String(member.role || "").trim());
    if (!policy?.permissions?.includes(PERMISSIONS.WORK_ITEM_CHECK_IN)) {
      fail("failed-precondition", "Người được chọn không thể nhận đầu việc.", { uid });
    }
    return { uid, displayName: text(member.displayName, 120, { required: true }) };
  });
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

function isAutoLinkedAssignment(stepId, itemKey) {
  const catalogEntry = getWorkItemCatalogEntry(stepId, itemKey);
  return Boolean(catalogEntry?.isAutoFromStep1 || catalogEntry?.isAutoFromStep6);
}

async function readTransactionSnapshots(transaction, refs) {
  if (typeof transaction.getAll === "function") return transaction.getAll(...refs);
  const snapshots = [];
  for (const ref of refs) snapshots.push(await transaction.get(ref));
  return snapshots;
}

async function assignWorkItems({ db, actor, inputs, now = new Date(), eventIdFactory = () => nextId("evt") }) {
  if (!db?.runTransaction || !db?.collection) fail("failed-precondition", "Firestore chưa sẵn sàng.");
  if (!Array.isArray(inputs) || inputs.length < 1 || inputs.length > MAX_BULK_ASSIGNMENTS) {
    fail("invalid-argument", "Danh sách đầu việc phân công không hợp lệ.");
  }
  const allNormalizedItems = inputs.map(normalizeInput);
  const projectIds = new Set(allNormalizedItems.map(item => item.projectId));
  if (projectIds.size !== 1) fail("invalid-argument", "Một lần phân công chỉ được áp dụng cho một dự án.");
  const projectId = allNormalizedItems[0].projectId;
  const skippedLinkedItems = allNormalizedItems.filter(item => isAutoLinkedAssignment(item.stepId, item.itemKey));
  const normalizedItems = allNormalizedItems.filter(item => !isAutoLinkedAssignment(item.stepId, item.itemKey));
  const ids = normalizedItems.map(item => workItemIdFor(item.projectId, item.stepId, item.itemKey));
  if (new Set(ids).size !== ids.length) fail("invalid-argument", "Danh sách đầu việc phân công bị trùng.");

  const mayAssign = async transaction => (
    hasPermission(actor, PERMISSIONS.WORK_ITEM_ASSIGN) || hasProjectRolePermission({
      db,
      projectId,
      uid: actor?.uid,
      permission: PERMISSIONS.WORK_ITEM_ASSIGN,
      transaction,
    })
  );
  const selectedUids = [...new Set(normalizedItems.flatMap(item => item.assigneeUids))];
  const selected = await loadAssignees(db, selectedUids);
  const selectedByUid = new Map(selected.map(member => [member.uid, member]));
  const projectMarkerId = projectMarkerIdForProject(projectId);

  return db.runTransaction(async transaction => {
    if (!await mayAssign(transaction)) fail("permission-denied", "Bạn không có quyền giao đầu việc.");
    await assertProjectActive({ db, projectId, projectMarkerId, transaction });
    if (!normalizedItems.length) {
      return {
        ok: true,
        items: [],
        skippedLinkedItems: skippedLinkedItems.map(item => ({
          workItemId: workItemIdFor(item.projectId, item.stepId, item.itemKey),
          stepId: item.stepId,
          itemKey: item.itemKey,
        })),
      };
    }
    const refs = ids.map(id => db.collection(WORK_ITEM_COLLECTION).doc(id));
    const snapshots = await readTransactionSnapshots(transaction, refs);
    const linkedSourceSteps = new Set(normalizedItems
      .filter(item => item.stepId === 1 || item.stepId === 6)
      .map(item => item.stepId));
    const linkedSyncPrepared = linkedSourceSteps.size
      ? await prepareLinkedWorkItemSync({ db, transaction, projectId })
      : null;
    const sourceOverrides = new Map();
    const results = [];

    normalizedItems.forEach((normalized, index) => {
      const selectedForItem = normalized.assigneeUids.map(uid => selectedByUid.get(uid)).filter(Boolean);
      const assignees = Object.fromEntries(selectedForItem.map(member => [member.uid, member.displayName]));
      const first = selectedForItem[0] || { uid: "", displayName: "" };
      const assigneeUids = selectedForItem.map(member => member.uid);
      const assigneeNames = selectedForItem.map(member => member.displayName);
      const ref = refs[index];
      const snapshot = snapshots[index];
      const eventId = pathId(eventIdFactory(), "Mã sự kiện");

      if (!snapshot.exists) {
        if (normalized.expectedStateRevision !== 0) fail("failed-precondition", "Đầu việc đã thay đổi trên thiết bị khác.");
        const workItem = {
          schemaVersion: 1,
          id: ids[index],
          projectId,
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
        transaction.create(ref, workItem);
        const event = eventData({ id: eventId, workItem, actor, toStatus: workItem.status, note: assignmentNote(null, selectedForItem) });
        transaction.create(ref.collection("events").doc(eventId), event);
        mirrorWorkItemMutation({ db, transaction, projectId, workItem, event, now });
        sourceOverrides.set(ids[index], workItem);
        results.push({ workItemId: ids[index], stateRevision: 1 });
        return;
      }

      const current = { id: snapshot.id, ...(snapshot.data() || {}) };
      if (
        current.projectId !== projectId || Number(current.stepId) !== normalized.stepId ||
        current.itemKey !== normalized.itemKey || String(current.projectMarkerId || "") !== projectMarkerId
      ) fail("failed-precondition", "Định danh đầu việc không khớp dữ liệu hiện tại.");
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
      transaction.update(ref, update);
      const eventWorkItem = { ...current, ...update };
      const event = eventData({ id: eventId, workItem: eventWorkItem, actor, fromStatus: current.status, toStatus: current.status, note: assignmentNote(current, selectedForItem) });
      transaction.create(ref.collection("events").doc(eventId), event);
      mirrorWorkItemMutation({ db, transaction, projectId, workItem: eventWorkItem, event, now });
      sourceOverrides.set(ids[index], eventWorkItem);
      results.push({ workItemId: ids[index], stateRevision });
    });

    if (linkedSyncPrepared) {
      await syncLinkedWorkItems({
        db,
        transaction,
        projectId,
        actorUid: actor.uid,
        now,
        eventIdFactory,
        sourceOverrides,
        prepared: linkedSyncPrepared,
      });
    }
    return {
      ok: true,
      items: results,
      skippedLinkedItems: skippedLinkedItems.map(item => ({
        workItemId: workItemIdFor(item.projectId, item.stepId, item.itemKey),
        stepId: item.stepId,
        itemKey: item.itemKey,
      })),
    };
  });
}

async function assignWorkItem({ db, actor, input, now = new Date(), eventIdFactory = () => nextId("evt") }) {
  const result = await assignWorkItems({ db, actor, inputs: [input], now, eventIdFactory });
  const saved = result.items?.[0];
  const response = {
    ok: true,
    workItemId: saved?.workItemId || workItemIdFor(input.projectId, input.stepId, input.itemKey),
    stateRevision: saved?.stateRevision,
  };
  if (!saved && result.skippedLinkedItems?.length) {
    response.skipped = true;
    response.skippedLinkedItems = result.skippedLinkedItems;
  }
  return response;
}

module.exports = { assignWorkItem, assignWorkItems, normalizeInput, workItemIdFor, MAX_BULK_ASSIGNMENTS };
