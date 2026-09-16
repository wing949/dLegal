"use strict";

const { fail } = require("./errors");
const { normalizeProjectId } = require("./deleted-projects");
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
  return sourceItems.map(item => `${item.id}:${String(item.status || "not_started")}:${Number(item.stateRevision || 0)}`).join("|");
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
 * Missing linked documents intentionally remain missing: the client legacy
 * fallback derives the same state until the linked document is first created.
 * All reads happen before any write so this helper is safe inside a Firestore
 * transaction and cannot expose a half-synchronized pair.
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
    const linkedComplete = sourceItems.length > 0 && sourceItems.every(item => item.status === "completed");
    const targetId = workItemIdFor(normalizedProjectId, definition.targetStepId, definition.targetItemKey);
    const targetRef = targetRefsById.get(targetId);
    const targetSnapshot = snapshotsByPath.get(targetRef.path);
    if (!targetSnapshot?.exists) continue;
    const current = { id: targetSnapshot.id, ...(targetSnapshot.data() || {}) };
    const nextStatus = linkedComplete ? "completed" : "not_started";
    const sourceIds = sourceItems.map(item => item.id);
    const fingerprint = sourceFingerprint(sourceItems);
    const unchanged = current.status === nextStatus
      && current.isAutoLinked === true
      && JSON.stringify(current.sourceWorkItemIds || []) === JSON.stringify(sourceIds)
      && String(current.linkedSourceFingerprint || "") === fingerprint;
    if (unchanged) continue;

    const eventId = pathId(eventIdFactory(), "Mã sự kiện liên kết");
    const stateRevision = Number(current.stateRevision || 0) + 1;
    const update = {
      status: nextStatus,
      isAutoLinked: true,
      sourceWorkItemIds: sourceIds,
      linkedSourceStepId: definition.sourceStepId,
      linkedSourceFingerprint: fingerprint,
      stateRevision,
      completedAt: linkedComplete ? (current.completedAt || now) : null,
      completedBy: linkedComplete ? (current.completedBy || String(actorUid || "").trim()) : "",
      actualCompletionDate: linkedComplete ? String(current.actualCompletionDate || "") : "",
      updatedAt: now,
      updatedBy: String(actorUid || "").trim(),
      lastEventId: eventId,
    };
    const event = {
      schemaVersion: 1,
      id: eventId,
      workItemId: targetId,
      projectId: normalizedProjectId,
      type: "linked_sync",
      actorUid: String(actorUid || "").trim(),
      actorName: String(actorUid || "").trim() || "Hệ thống",
      at: now,
      fromStatus: String(current.status || "not_started"),
      toStatus: nextStatus,
      assigneeUid: String(current.assigneeUid || ""),
      assigneeName: String(current.assigneeName || ""),
      revisionId: "",
      revisionNo: 0,
      documentId: "",
      note: `Đồng bộ tự động theo Bước ${definition.sourceStepId}.`,
    };
    transaction.update(targetRef, update);
    transaction.create(targetRef.collection("events").doc(eventId), event);
    mirrorWorkItemMutation({
      db,
      transaction,
      projectId: normalizedProjectId,
      workItem: { ...current, ...update, id: targetId },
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
