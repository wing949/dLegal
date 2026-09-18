"use strict";

const { fail } = require("./errors");
const { normalizeProjectId, projectMarkerIdForProject } = require("./deleted-projects");
const { WORK_ITEM_CATALOG } = require("./work-item-catalog");
const { mirrorWorkItemMutation } = require("./project-data-split");

const WORK_ITEM_COLLECTION = "dlegal_project_work_items";
const PATH_ID_PATTERN = /^[A-Za-z0-9._%~-]+$/;

// These links are catalog relationships, not user-created dependencies.  A
// linked item represents the aggregate state of every item in its source step.
const LINKED_WORK_ITEM_DEFINITIONS = Object.freeze([
  Object.freeze({ targetStepId: 2, targetItemKey: "cdt_legal", sourceStepId: 1 }),
  Object.freeze({ targetStepId: 4, targetItemKey: "cdt_legal", sourceStepId: 1 }),
  Object.freeze({ targetStepId: 5, targetItemKey: "cdt_legal", sourceStepId: 1 }),
  Object.freeze({ targetStepId: 7, targetItemKey: "land_docs", sourceStepId: 1 }),
  Object.freeze({ targetStepId: 8, targetItemKey: "cdt_legal", sourceStepId: 1 }),
  Object.freeze({ targetStepId: 8, targetItemKey: "project_approval", sourceStepId: 6 }),
]);

function text(value, maximum, { required = false } = {}) {
  const normalized = String(value ?? "").trim().normalize("NFC");
  if ((required && !normalized) || normalized.length > maximum || /[\u0000-\u001F\u007F]/.test(normalized)) {
    fail("invalid-argument", "Thông tin đầu việc liên kết không hợp lệ.");
  }
  return normalized;
}

function encodePathIdentity(value) {
  return encodeURIComponent(value).replace(/[!'()*]/g, character => (
    `%${character.charCodeAt(0).toString(16).toUpperCase()}`
  ));
}

function pathId(value, label) {
  const normalized = text(value, 360, { required: true });
  if (!PATH_ID_PATTERN.test(normalized) || normalized === "." || normalized === ".." || /%(?![0-9A-Fa-f]{2})/.test(normalized)) {
    fail("invalid-argument", `${label} không hợp lệ.`);
  }
  return normalized;
}

function workItemIdFor(project, stepId, itemKey) {
  const normalizedProject = normalizeProjectId(project);
  const normalizedStepId = Number(stepId);
  if (!Number.isInteger(normalizedStepId) || normalizedStepId < 1 || normalizedStepId > 1000) {
    fail("invalid-argument", "Mã thủ tục không hợp lệ.");
  }
  const normalizedItemKey = text(itemKey, 120, { required: true });
  return pathId(
    `${encodePathIdentity(normalizedProject)}__s${normalizedStepId}__${encodePathIdentity(normalizedItemKey)}`,
    "Mã đầu việc",
  );
}

function linkedSourceEntries(sourceStepId) {
  return Array.isArray(WORK_ITEM_CATALOG[String(sourceStepId)])
    ? WORK_ITEM_CATALOG[String(sourceStepId)]
    : [];
}

function createLinkedWorkItemPlan(db, projectId) {
  const normalizedProjectId = normalizeProjectId(projectId);
  const definitions = LINKED_WORK_ITEM_DEFINITIONS.map(definition => ({
    ...definition,
    sourceEntries: linkedSourceEntries(definition.sourceStepId),
  }));
  const sourceRefsById = new Map();
  const targetRefsById = new Map();
  definitions.forEach(definition => {
    definition.sourceEntries.forEach(entry => {
      const id = workItemIdFor(normalizedProjectId, definition.sourceStepId, entry.itemKey);
      sourceRefsById.set(id, db.collection(WORK_ITEM_COLLECTION).doc(id));
    });
    const targetId = workItemIdFor(normalizedProjectId, definition.targetStepId, definition.targetItemKey);
    targetRefsById.set(targetId, db.collection(WORK_ITEM_COLLECTION).doc(targetId));
  });
  return { normalizedProjectId, definitions, sourceRefsById, targetRefsById };
}

async function prepareLinkedWorkItemSync({ db, transaction, projectId } = {}) {
  if (!db?.collection || !transaction?.get) fail("failed-precondition", "Firestore transaction chưa sẵn sàng.");
  const plan = createLinkedWorkItemPlan(db, projectId);
  const refsToRead = [
    ...plan.sourceRefsById.values(),
    ...plan.targetRefsById.values(),
  ];
  const snapshots = await readTransactionSnapshots(transaction, refsToRead);
  return {
    ...plan,
    snapshotsByPath: new Map(refsToRead.map((ref, index) => [ref.path, snapshots[index]])),
  };
}

function sourceFingerprint(sourceItems) {
  return sourceItems.map(item => {
    const assigneeUids = Array.isArray(item.assigneeUids)
      ? item.assigneeUids.map(value => String(value || "").trim()).filter(Boolean)
      : item.assigneeUid ? [String(item.assigneeUid).trim()] : [];
    return [
      item.id,
      String(item.status || "not_started"),
      Number(item.stateRevision || 0),
      assigneeUids.join(","),
      actualCompletionDate(item.actualCompletionDate),
    ].join(":");
  }).join("|");
}

function sourceAssignees(sourceItems) {
  const assigneeUids = [];
  const assigneeNames = [];
  const assignees = {};
  sourceItems.forEach(item => {
    const itemAssigneeUids = Array.isArray(item?.assigneeUids) && item.assigneeUids.length
      ? item.assigneeUids
      : item?.assigneeUid ? [item.assigneeUid] : [];
    const itemAssigneeNames = Array.isArray(item?.assigneeNames) && item.assigneeNames.length
      ? item.assigneeNames
      : item?.assigneeName ? [item.assigneeName] : [];
    itemAssigneeUids.forEach((uidValue, index) => {
      const uid = String(uidValue || "").trim();
      if (!uid || assigneeUids.includes(uid)) return;
      const name = String(itemAssigneeNames[index] || item?.assignees?.[uid] || "").trim();
      assigneeUids.push(uid);
      assigneeNames.push(name);
      assignees[uid] = name;
    });
  });
  return {
    assigneeUid: assigneeUids[0] || "",
    assigneeName: assigneeNames[0] || "",
    assignees,
    assigneeUids,
    assigneeNames,
  };
}

function timestampMilliseconds(value) {
  if (!value) return Number.NaN;
  try {
    const candidate = typeof value?.toDate === "function"
      ? value.toDate()
      : Number.isFinite(Number(value?.seconds))
        ? new Date(Number(value.seconds) * 1000)
        : new Date(value);
    const milliseconds = candidate.getTime();
    return Number.isFinite(milliseconds) ? milliseconds : Number.NaN;
  } catch (error) {
    return Number.NaN;
  }
}

function actualCompletionDate(value) {
  const normalized = String(value || "").trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(normalized) ? normalized : "";
}

function sourceCompletionSnapshot(sourceItems) {
  const completedItems = sourceItems.filter(item => item?.status === "completed");
  const actualDates = completedItems
    .map(item => actualCompletionDate(item?.actualCompletionDate))
    .filter(Boolean)
    .sort();
  const completionTimes = completedItems
    .map(item => {
      const value = item?.completedAt || item?.updatedAt || null;
      return { value, milliseconds: timestampMilliseconds(value) };
    })
    .filter(item => Number.isFinite(item.milliseconds))
    .sort((left, right) => left.milliseconds - right.milliseconds);
  return {
    actualCompletionDate: actualDates.at(-1) || "",
    completedAt: completionTimes.at(-1)?.value || null,
  };
}

function linkedStatus(sourceItems, presentSourceItems) {
  if (!presentSourceItems.length) return "not_started";
  if (sourceItems.length > 0 && presentSourceItems.length === sourceItems.length
      && sourceItems.every(item => item.status === "completed")) return "completed";
  if (presentSourceItems.some(item => item.status === "revision_required")) return "revision_required";
  if (presentSourceItems.some(item => item.status === "in_progress")) return "in_progress";
  if (presentSourceItems.some(item => item.status === "awaiting_result")) return "awaiting_result";
  return "not_started";
}

async function readTransactionSnapshots(transaction, refs) {
  if (!refs.length) return [];
  if (typeof transaction.getAll === "function") return transaction.getAll(...refs);
  const snapshots = [];
  for (const ref of refs) snapshots.push(await transaction.get(ref));
  return snapshots;
}

/**
 * Reconciles existing linked work-item documents with their source step.
 * Linked documents are materialized on first synchronization when a project
 * still has the linked catalog entry. All reads happen before any write so
 * this helper is safe inside a Firestore transaction and cannot expose a
 * half-synchronized pair.
 */
async function syncLinkedWorkItems({
  db,
  transaction,
  projectId,
  actorUid = "",
  now = new Date(),
  eventIdFactory = () => `linked_sync_${Date.now().toString(36)}`,
  sourceOverrides = new Map(),
  prepared = null,
} = {}) {
  if (!db?.collection || !transaction?.get) fail("failed-precondition", "Firestore transaction chưa sẵn sàng.");
  const plan = prepared || await prepareLinkedWorkItemSync({ db, transaction, projectId });
  const normalizedProjectId = plan.normalizedProjectId;
  const overrideMap = sourceOverrides instanceof Map
    ? sourceOverrides
    : new Map(Object.entries(sourceOverrides || {}));
  const { definitions, sourceRefsById, targetRefsById, snapshotsByPath } = plan;
  const sourceById = new Map();
  sourceRefsById.forEach((ref, id) => {
    const override = overrideMap.get(id);
    if (override) sourceById.set(id, { id, ...override });
    else {
      const snapshot = snapshotsByPath.get(ref.path);
      sourceById.set(id, snapshot?.exists ? { id: snapshot.id, ...(snapshot.data() || {}) } : null);
    }
  });

  const updates = [];
  for (const definition of definitions) {
    const sourceItems = definition.sourceEntries.map(entry => {
      const id = workItemIdFor(normalizedProjectId, definition.sourceStepId, entry.itemKey);
      return sourceById.get(id) || { id, status: "not_started", stateRevision: 0 };
    });
    // A legacy project may not have any server-side source rows yet. In that
    // case the client still derives the inherited state from its legacy
    // aggregate, so do not overwrite an existing linked row with a guessed
    // "not_started" state merely because the source rows are absent.
    if (!sourceItems.some(item => sourceById.get(item.id))) continue;
    const presentSourceItems = sourceItems.filter(item => sourceById.get(item.id));
    const nextStatus = linkedStatus(sourceItems, presentSourceItems);
    const targetId = workItemIdFor(normalizedProjectId, definition.targetStepId, definition.targetItemKey);
    const targetRef = targetRefsById.get(targetId);
    const targetSnapshot = snapshotsByPath.get(targetRef.path);
    if (!presentSourceItems.length) continue;
    const current = targetSnapshot?.exists
      ? { id: targetSnapshot.id, ...(targetSnapshot.data() || {}) }
      : null;
    const sourceIds = sourceItems.map(item => item.id);
    const fingerprint = sourceFingerprint(sourceItems);
    const inheritedAssignees = sourceAssignees(presentSourceItems);
    const inheritedCompletion = sourceCompletionSnapshot(presentSourceItems);
    const nextActualCompletionDate = nextStatus === "completed"
      ? inheritedCompletion.actualCompletionDate || actualCompletionDate(current?.actualCompletionDate)
      : "";
    const nextCompletedAt = nextStatus === "completed"
      ? inheritedCompletion.completedAt || current?.completedAt || now
      : null;
    const unchanged = current && current.status === nextStatus
      && current.isAutoLinked === true
      && JSON.stringify(current.sourceWorkItemIds || []) === JSON.stringify(sourceIds)
      && String(current.linkedSourceFingerprint || "") === fingerprint
      && JSON.stringify(current.assigneeUids || []) === JSON.stringify(inheritedAssignees.assigneeUids)
      && JSON.stringify(current.assigneeNames || []) === JSON.stringify(inheritedAssignees.assigneeNames)
      && actualCompletionDate(current.actualCompletionDate) === nextActualCompletionDate;
    if (unchanged) continue;

    const eventId = pathId(eventIdFactory(), "Mã sự kiện liên kết");
    const stateRevision = Number(current?.stateRevision || 0) + 1;
    const update = {
      status: nextStatus,
      isAutoLinked: true,
      sourceWorkItemIds: sourceIds,
      linkedSourceStepId: definition.sourceStepId,
      linkedSourceFingerprint: fingerprint,
      ...inheritedAssignees,
      legacyAssigneeLabel: "",
      stateRevision,
      completedAt: nextCompletedAt,
      completedBy: nextStatus === "completed" ? (current?.completedBy || String(actorUid || "").trim()) : "",
      actualCompletionDate: nextActualCompletionDate,
      updatedAt: now,
      updatedBy: String(actorUid || "").trim(),
      lastEventId: eventId,
    };
    if (current) {
      transaction.update(targetRef, update);
    } else {
      transaction.create(targetRef, {
        schemaVersion: 1,
        id: targetId,
        projectId: normalizedProjectId,
        projectMarkerId: projectMarkerIdForProject(normalizedProjectId),
        stepId: definition.targetStepId,
        itemKey: definition.targetItemKey,
        title: definition.targetItemKey,
        latestRevision: 0,
        latestRevisionId: "",
        actualCompletionDate: "",
        reopenedAt: null,
        reopenedBy: "",
        reopenReason: "",
        createdAt: now,
        createdBy: String(actorUid || "").trim(),
        ...update,
      });
    }
    const event = {
      schemaVersion: 1,
      id: eventId,
      workItemId: targetId,
      projectId: normalizedProjectId,
      type: "linked_sync",
      actorUid: String(actorUid || "").trim(),
      actorName: String(actorUid || "").trim() || "Hệ thống",
      at: now,
      fromStatus: String(current?.status || "not_started"),
      toStatus: nextStatus,
      assigneeUid: inheritedAssignees.assigneeUid,
      assigneeName: inheritedAssignees.assigneeName,
      revisionId: "",
      revisionNo: 0,
      documentId: "",
      note: `Đồng bộ tự động theo Bước ${definition.sourceStepId}.`,
    };
    transaction.create(targetRef.collection("events").doc(eventId), event);
    mirrorWorkItemMutation({
      db,
      transaction,
      projectId: normalizedProjectId,
      workItem: { ...(current || {}), ...update, id: targetId },
      event,
      now,
    });
    updates.push({ workItemId: targetId, stateRevision, status: nextStatus });
  }
  return { updatedCount: updates.length, items: updates };
}

module.exports = {
  LINKED_WORK_ITEM_DEFINITIONS,
  prepareLinkedWorkItemSync,
  syncLinkedWorkItems,
  workItemIdFor,
};
