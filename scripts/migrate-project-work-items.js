"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { applicationDefault, cert, getApps, initializeApp } = require("firebase-admin/app");
const { getFirestore, Timestamp } = require("firebase-admin/firestore");
const { Firestore } = require("@google-cloud/firestore");
const { createFirebaseCliGoogleCredentials } = require("./firebase-cli-admin-credential");
const {
  ACTIVE_PROJECTS_COLLECTION,
  buildActiveProjectMarker,
  isValidActiveProjectMarker,
  projectMarkerIdForProject,
} = require("../functions/src/deleted-projects");
const { WORK_ITEM_CATALOG } = require("../functions/src/work-item-catalog");
const { DLEGAL_PROJECT_WORKFLOW_STEPS } = require("../assets/js/data/project-workflow-catalog");

const WORK_ITEM_COLLECTION = "dlegal_project_work_items";
const STATE_DOC_PATH = "dlegal/app_state";
const VISIBLE_STEP_IDS = Object.freeze([1, 2, 3, 4, 5, 6, 7, 8]);
const MIGRATION_EVENT_ID = "migration_v1";
const CONFLICT_SAMPLE_LIMIT = 10;

function argumentsFrom(argv) {
  const options = {
    apply: false,
    projectId: "",
    onlyProjectId: "",
    actorUid: "migration-work-items-v1",
    firebaseCliAuth: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--apply") options.apply = true;
    else if (argument === "--dry-run") options.apply = false;
    else if (argument === "--project-id") options.projectId = String(argv[index += 1] || "").trim();
    else if (argument === "--only-project") options.onlyProjectId = String(argv[index += 1] || "").trim();
    else if (argument === "--actor-uid") options.actorUid = String(argv[index += 1] || "").trim();
    else if (argument === "--firebase-cli-auth") options.firebaseCliAuth = true;
    else throw new Error(`Tham số không được hỗ trợ: ${argument}`);
  }
  if (!/^[A-Za-z0-9._:@~-]{1,128}$/.test(options.actorUid)) {
    throw new Error("--actor-uid không hợp lệ.");
  }
  return options;
}

function loadStepDocuments() {
  if (DLEGAL_PROJECT_WORKFLOW_STEPS && typeof DLEGAL_PROJECT_WORKFLOW_STEPS === "object") {
    return DLEGAL_PROJECT_WORKFLOW_STEPS;
  }
  const trackerPath = path.join(__dirname, "..", "assets", "js", "tracker.js");
  const source = fs.readFileSync(trackerPath, { encoding: "utf8" });
  const marker = "const STEP_DOCUMENTS = ";
  const start = source.indexOf(marker);
  const end = source.indexOf("\n};", start);
  if (start < 0 || end < 0) throw new Error("Không đọc được STEP_DOCUMENTS từ tracker.js.");
  const expression = source.slice(start + marker.length, end + 2);
  const value = vm.runInNewContext(`(${expression})`, Object.create(null), {
    filename: "tracker-step-documents.vm.js",
    timeout: 1000,
  });
  for (const stepId of VISIBLE_STEP_IDS) {
    if (!Array.isArray(value[stepId])) throw new Error(`Thiếu danh sách đầu việc bước ${stepId}.`);
  }
  return value;
}

function pathSegment(value, label) {
  const normalized = String(value ?? "").trim();
  if (!normalized || normalized.length > 360 || !/^[A-Za-z0-9._%~-]+$/.test(normalized)) {
    throw new Error(`${label} không hợp lệ: ${normalized}`);
  }
  return normalized;
}

function encodePathIdentity(value) {
  return encodeURIComponent(value).replace(/[!'()*]/g, char => (
    `%${char.charCodeAt(0).toString(16).toUpperCase()}`
  ));
}

function makeWorkItemId(projectId, stepId, itemKey) {
  return pathSegment(
    `${encodePathIdentity(String(projectId))}__s${stepId}__${encodePathIdentity(String(itemKey))}`,
    "Mã đầu việc",
  );
}

function legacyComment(project, stepId, itemIndex) {
  const value = project?.itemComments?.[stepId]?.[itemIndex]
    ?? project?.itemComments?.[String(stepId)]?.[String(itemIndex)];
  if (typeof value === "string") return value.trim().slice(0, 2000);
  if (value && typeof value === "object") {
    return String(value.text || value.comment || value.note || "").trim().slice(0, 2000);
  }
  return "";
}

function inheritedSourceStepId(item) {
  if (item?.isAutoFromStep1 === true) return 1;
  if (item?.isAutoFromStep6 === true) return 6;
  return 0;
}

function isLegacyCompleted(project, stepId, itemIndex, item) {
  const completedSteps = Array.isArray(project.completedSteps) ? project.completedSteps : [];
  const checkedItems = project?.checkedItems?.[stepId]
    ?? project?.checkedItems?.[String(stepId)]
    ?? [];
  if (completedSteps.some(value => Number(value) === stepId)) return true;
  if (Array.isArray(checkedItems) && checkedItems.some(value => Number(value) === itemIndex)) return true;
  const inheritedStepId = inheritedSourceStepId(item);
  if (inheritedStepId) {
    if (completedSteps.some(value => Number(value) === inheritedStepId)) return true;
    const sourceChecks = project?.checkedItems?.[inheritedStepId]
      ?? project?.checkedItems?.[String(inheritedStepId)]
      ?? [];
    const sourceCatalog = WORK_ITEM_CATALOG[String(inheritedStepId)] || [];
    const checkedIndexes = new Set(
      Array.isArray(sourceChecks)
        ? sourceChecks.map(Number).filter(Number.isInteger)
        : [],
    );
    return sourceCatalog.length > 0 && sourceCatalog.every(source => (
      checkedIndexes.has(source.itemIndex)
    ));
  }
  return false;
}

function sourceWorkItemIds(projectId, item) {
  const sourceStepId = inheritedSourceStepId(item);
  if (!sourceStepId) return [];
  return (WORK_ITEM_CATALOG[String(sourceStepId)] || []).map(source => (
    makeWorkItemId(projectId, sourceStepId, source.itemKey)
  ));
}

function migrationRecord({ project, projectId, stepId, item, itemIndex, actorUid, now }) {
  const id = makeWorkItemId(projectId, stepId, item.key);
  const completed = isLegacyCompleted(project, stepId, itemIndex, item);
  const notApplicable = item?.isConditionalPermit === true
    && String(project?.appraisalType || "").trim().toLowerCase() === "cqcm";
  const legacyAssigneeLabel = String(
    project?.stepAssignees?.[stepId] ?? project?.stepAssignees?.[String(stepId)] ?? "",
  ).trim().slice(0, 120);
  const comment = legacyComment(project, stepId, itemIndex);
  const sources = sourceWorkItemIds(projectId, item);
  const workItem = {
    schemaVersion: 1,
    id,
    projectId,
    projectMarkerId: projectMarkerIdForProject(projectId),
    stepId,
    itemKey: String(item.key).slice(0, 120),
    title: String(item.text).trim().slice(0, 500),
    assigneeUid: "",
    assigneeName: "",
    assignees: {},
    legacyAssigneeLabel,
    legacyComment: comment,
    isAutoLinked: sources.length > 0,
    sourceWorkItemIds: sources,
    status: notApplicable ? "not_applicable" : completed ? "completed" : "not_started",
    latestRevision: 0,
    latestRevisionId: "",
    stateRevision: 1,
    // Dữ liệu legacy không có bằng chứng thời gian check-in; không dùng thời điểm
    // chạy migration làm ngày hoàn thành thực tế.
    completedAt: null,
    completedBy: "",
    reopenedAt: null,
    reopenedBy: "",
    reopenReason: "",
    createdAt: now,
    createdBy: actorUid,
    updatedAt: now,
    updatedBy: actorUid,
    lastEventId: MIGRATION_EVENT_ID,
  };
  const note = [
    "Chuyển đổi dữ liệu đầu việc cũ.",
    legacyAssigneeLabel ? `Phụ trách cũ: ${legacyAssigneeLabel}.` : "",
    comment ? `Ghi chú cũ: ${comment}` : "",
  ].filter(Boolean).join(" ").slice(0, 2000);
  const event = {
    schemaVersion: 1,
    id: MIGRATION_EVENT_ID,
    workItemId: id,
    projectId,
    type: "migration",
    actorUid,
    actorName: "DLegal Migration",
    at: now,
    fromStatus: "",
    toStatus: workItem.status,
    assigneeUid: "",
    assigneeName: "",
    assignees: {},
    revisionId: "",
    revisionNo: 0,
    documentId: "",
    note,
  };
  return { workItem, event };
}

function sameStringList(left, right) {
  return Array.isArray(left) && Array.isArray(right) &&
    left.length === right.length && left.every((value, index) => value === right[index]);
}

function matchesWorkItemCoreIdentity(actual, expected) {
  return actual && typeof actual === "object" &&
    actual.schemaVersion === expected.schemaVersion &&
    actual.id === expected.id &&
    actual.projectId === expected.projectId &&
    actual.stepId === expected.stepId &&
    actual.itemKey === expected.itemKey &&
    actual.title === expected.title &&
    actual.isAutoLinked === expected.isAutoLinked &&
    sameStringList(actual.sourceWorkItemIds, expected.sourceWorkItemIds);
}

function matchesWorkItemIdentity(actual, expected) {
  return matchesWorkItemCoreIdentity(actual, expected) &&
    actual.projectMarkerId === expected.projectMarkerId;
}

function matchesMigrationEvent(actual, expected) {
  return actual && typeof actual === "object" &&
    actual.schemaVersion === expected.schemaVersion &&
    actual.id === MIGRATION_EVENT_ID &&
    actual.workItemId === expected.workItemId &&
    actual.projectId === expected.projectId &&
    actual.type === "migration";
}

function migrationEventReference(db, workItemId) {
  return db.collection(WORK_ITEM_COLLECTION)
    .doc(workItemId)
    .collection("events")
    .doc(MIGRATION_EVENT_ID);
}

async function inspectCandidates(db, candidates) {
  const workItemRefs = candidates.map(candidate => (
    db.collection(WORK_ITEM_COLLECTION).doc(candidate.workItem.id)
  ));
  const workItemSnapshots = workItemRefs.length ? await db.getAll(...workItemRefs) : [];
  const eventCandidates = [];

  workItemSnapshots.forEach((snapshot, index) => {
    if (snapshot.exists) eventCandidates.push({
      candidate: candidates[index],
      ref: migrationEventReference(db, candidates[index].workItem.id),
    });
  });
  const eventSnapshots = eventCandidates.length
    ? await db.getAll(...eventCandidates.map(item => item.ref))
    : [];
  const eventByWorkItemId = new Map(eventSnapshots.map((snapshot, index) => [
    eventCandidates[index].candidate.workItem.id,
    snapshot,
  ]));

  return candidates.map((candidate, index) => {
    const workItemSnapshot = workItemSnapshots[index];
    if (!workItemSnapshot.exists) return { candidate, state: "missing" };
    const actual = workItemSnapshot.data();
    if (!matchesWorkItemCoreIdentity(actual, candidate.workItem)) {
      return { candidate, state: "conflict", reason: "work-item-identity" };
    }
    const markerLinkMissing = actual.projectMarkerId === undefined || actual.projectMarkerId === "";
    if (!markerLinkMissing && actual.projectMarkerId !== candidate.workItem.projectMarkerId) {
      return { candidate, state: "conflict", reason: "project-marker-link" };
    }
    const eventSnapshot = eventByWorkItemId.get(candidate.workItem.id);
    if (!eventSnapshot?.exists) {
      return { candidate, state: "missing-migration-event" };
    }
    if (!matchesMigrationEvent(eventSnapshot.data(), candidate.event)) {
      return { candidate, state: "conflict", reason: "migration-event-identity" };
    }
    return { candidate, state: markerLinkMissing ? "missing-marker-link" : "verified" };
  });
}

function addConflictSample(summary, inspection) {
  if (summary.conflictSamples.length >= CONFLICT_SAMPLE_LIMIT) return;
  summary.conflictSamples.push({
    workItemId: inspection.candidate.workItem.id,
    reason: inspection.reason || inspection.state,
  });
}

async function inspectActiveProjectMarker(db, { projectId, expected }) {
  const ref = db.collection(ACTIVE_PROJECTS_COLLECTION)
    .doc(projectMarkerIdForProject(projectId));
  const [snapshot] = await db.getAll(ref);
  if (!snapshot.exists) return { projectId, expected, ref, state: "missing" };
  if (!isValidActiveProjectMarker(snapshot.data(), projectId)) {
    return { projectId, expected, ref, state: "conflict", reason: "active-project-marker" };
  }
  return { projectId, expected, ref, state: "verified" };
}

function applyMarkerInspectionSummary(summary, inspection) {
  if (inspection.state === "missing") summary.activeMarkersMissing += 1;
  else if (inspection.state === "verified") summary.activeMarkersVerifiedExisting += 1;
  else {
    summary.activeMarkerConflicts += 1;
    addConflictSample(summary, {
      candidate: { workItem: { id: `active-project:${inspection.projectId}` } },
      reason: inspection.reason,
    });
  }
}

function applyInspectionSummary(summary, inspections) {
  for (const inspection of inspections) {
    if (inspection.state === "missing") summary.missing += 1;
    else if (inspection.state === "verified") summary.verifiedExisting += 1;
    else if (inspection.state === "missing-marker-link") {
      summary.workItemsMissingMarkerLink += 1;
    }
    else if (inspection.state === "missing-migration-event") {
      summary.missingMigrationEvents += 1;
      addConflictSample(summary, inspection);
    } else {
      summary.conflicts += 1;
      addConflictSample(summary, inspection);
    }
  }
}

function integrityError(stage, summary) {
  const samples = summary.conflictSamples
    .map(item => `${item.workItemId} (${item.reason})`)
    .join(", ");
  const error = new Error(
    `Migration ${stage} không an toàn: ${summary.missing} bản ghi thiếu, ` +
    `${summary.conflicts} xung đột, ` +
    `${summary.missingMigrationEvents} đầu việc thiếu sự kiện migration, ` +
    `${summary.workItemsMissingMarkerLink} đầu việc thiếu liên kết marker, ` +
    `${summary.activeMarkersMissing} marker hoạt động thiếu, ` +
    `${summary.activeMarkerConflicts} marker hoạt động xung đột.` +
    (samples ? ` Mẫu: ${samples}` : ""),
  );
  error.code = "MIGRATION_INTEGRITY_CONFLICT";
  error.summary = { ...summary, conflictSamples: [...summary.conflictSamples] };
  return error;
}

function readServiceAccount(rawValue = process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
  const raw = String(rawValue || "").trim();
  if (!raw) return null;
  let value;
  try {
    value = JSON.parse(raw);
  } catch (_error) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON không phải JSON hợp lệ.");
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON phải là một JSON object.");
  }
  return value;
}

function initializeAdmin(projectId) {
  if (getApps().length) return getApps()[0];
  const options = {};
  if (projectId) options.projectId = projectId;
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    const serviceAccount = readServiceAccount();
    if (!options.projectId && typeof serviceAccount?.project_id === "string") {
      options.projectId = serviceAccount.project_id;
    }
    options.credential = serviceAccount ? cert(serviceAccount) : applicationDefault();
  }
  return initializeApp(options);
}

async function migrate(options, dependencies = {}) {
  const stepDocuments = dependencies.stepDocuments || loadStepDocuments();
  const db = dependencies.db || (options.firebaseCliAuth === true
    ? new Firestore({
      projectId: options.projectId,
      credentials: createFirebaseCliGoogleCredentials(),
      preferRest: true,
    })
    : getFirestore(initializeAdmin(options.projectId)));
  const now = dependencies.now || Timestamp.now();
  const stateSnapshot = await db.doc(STATE_DOC_PATH).get();
  if (!stateSnapshot.exists) throw new Error(`Không tìm thấy ${STATE_DOC_PATH}.`);
  const projects = Array.isArray(stateSnapshot.data()?.projects)
    ? stateSnapshot.data().projects
    : [];
  const selectedProjects = options.onlyProjectId
    ? projects.filter(project => String(project?.id ?? "") === options.onlyProjectId)
    : projects;
  if (options.onlyProjectId && selectedProjects.length === 0) {
    throw new Error(`Không tìm thấy dự án ${options.onlyProjectId}.`);
  }
  const stateRevision = Number(stateSnapshot.data()?.revision);
  if (!Number.isInteger(stateRevision) || stateRevision < 1 || stateRevision > 1000000) {
    throw new Error(`Revision ${STATE_DOC_PATH} không hợp lệ.`);
  }

  const summary = {
    mode: options.apply ? "apply" : "dry-run",
    projects: selectedProjects.length,
    discovered: 0,
    created: 0,
    skippedExisting: 0,
    missing: 0,
    verifiedExisting: 0,
    conflicts: 0,
    missingMigrationEvents: 0,
    postVerified: 0,
    activeMarkersMissing: 0,
    activeMarkersVerifiedExisting: 0,
    activeMarkerConflicts: 0,
    activeMarkersCreated: 0,
    activeMarkersPostVerified: 0,
    workItemsMissingMarkerLink: 0,
    markerLinksUpdated: 0,
    markerLinksPostVerified: 0,
    autoLinked: 0,
    legacyCompleted: 0,
    conflictSamples: [],
  };
  const plans = [];

  for (const project of selectedProjects) {
    const projectId = String(project?.id ?? "").trim();
    if (!projectId) throw new Error("Dự án không có id hợp lệ.");
    if (projectId.length > 120 || /[\/\u0000-\u001F\u007F]/.test(projectId)) {
      throw new Error(`Mã dự án không hợp lệ cho đường dẫn tệp: ${projectId}`);
    }
    const candidates = [];
    for (const stepId of VISIBLE_STEP_IDS) {
      stepDocuments[stepId].forEach((item, itemIndex) => {
        const record = migrationRecord({
          project,
          projectId,
          stepId,
          item,
          itemIndex,
          actorUid: options.actorUid,
          now,
        });
        candidates.push(record);
        summary.discovered += 1;
        if (record.workItem.isAutoLinked) summary.autoLinked += 1;
        if (record.workItem.status === "completed") summary.legacyCompleted += 1;
      });
    }
    const inspections = await inspectCandidates(db, candidates);
    applyInspectionSummary(summary, inspections);
    const missing = inspections
      .filter(inspection => inspection.state === "missing")
      .map(inspection => inspection.candidate);
    const missingMarkerLinks = inspections
      .filter(inspection => inspection.state === "missing-marker-link")
      .map(inspection => inspection.candidate);
    summary.skippedExisting += candidates.length - missing.length;
    const marker = buildActiveProjectMarker({
      projectId,
      actorUid: options.actorUid,
      activatedAt: now,
      sourceStateRevision: stateRevision,
    });
    const markerInspection = await inspectActiveProjectMarker(db, {
      projectId,
      expected: marker,
    });
    applyMarkerInspectionSummary(summary, markerInspection);
    plans.push({ candidates, missing, missingMarkerLinks, markerInspection });
  }

  if (!options.apply) return summary;
  if (
    summary.conflicts > 0 || summary.missingMigrationEvents > 0 ||
    summary.activeMarkerConflicts > 0
  ) {
    throw integrityError("tiền kiểm", summary);
  }

  for (const plan of plans) {
    if (
      !plan.missing.length && !plan.missingMarkerLinks.length &&
      plan.markerInspection.state !== "missing"
    ) continue;

    const batch = db.batch();
    if (plan.markerInspection.state === "missing") {
      batch.create(plan.markerInspection.ref, plan.markerInspection.expected);
    }
    for (const candidate of plan.missing) {
      const ref = db.collection(WORK_ITEM_COLLECTION).doc(candidate.workItem.id);
      batch.create(ref, candidate.workItem);
      batch.create(ref.collection("events").doc(MIGRATION_EVENT_ID), candidate.event);
    }
    for (const candidate of plan.missingMarkerLinks) {
      const ref = db.collection(WORK_ITEM_COLLECTION).doc(candidate.workItem.id);
      batch.update(ref, { projectMarkerId: candidate.workItem.projectMarkerId });
    }
    await batch.commit();
    summary.created += plan.missing.length;
    summary.markerLinksUpdated += plan.missingMarkerLinks.length;
    if (plan.markerInspection.state === "missing") summary.activeMarkersCreated += 1;
  }

  const postSummary = {
    ...summary,
    missing: 0,
    verifiedExisting: 0,
    conflicts: 0,
    missingMigrationEvents: 0,
    workItemsMissingMarkerLink: 0,
    activeMarkersMissing: 0,
    activeMarkersVerifiedExisting: 0,
    activeMarkerConflicts: 0,
    conflictSamples: [],
  };
  for (const plan of plans) {
    const inspections = await inspectCandidates(db, plan.candidates);
    applyInspectionSummary(postSummary, inspections);
    const markerInspection = await inspectActiveProjectMarker(db, {
      projectId: plan.markerInspection.projectId,
      expected: plan.markerInspection.expected,
    });
    applyMarkerInspectionSummary(postSummary, markerInspection);
  }
  summary.postVerified = postSummary.verifiedExisting;
  summary.activeMarkersPostVerified = postSummary.activeMarkersVerifiedExisting;
  summary.markerLinksPostVerified = postSummary.verifiedExisting;
  if (
    postSummary.missing > 0 ||
    postSummary.conflicts > 0 ||
    postSummary.missingMigrationEvents > 0 ||
    postSummary.workItemsMissingMarkerLink > 0 ||
    postSummary.verifiedExisting !== summary.discovered ||
    postSummary.activeMarkersMissing > 0 ||
    postSummary.activeMarkerConflicts > 0 ||
    postSummary.activeMarkersVerifiedExisting !== selectedProjects.length
  ) {
    postSummary.created = summary.created;
    postSummary.postVerified = postSummary.verifiedExisting;
    throw integrityError("hậu kiểm", postSummary);
  }
  return summary;
}

async function main() {
  const options = argumentsFrom(process.argv.slice(2));
  const summary = await migrate(options);
  console.log(JSON.stringify(summary, null, 2));
  if (!options.apply) {
    console.log("Dry-run hoàn tất. Dùng --apply để ghi dữ liệu sau khi đã kiểm tra báo cáo.");
  }
}

if (require.main === module) {
  main().catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = {
  VISIBLE_STEP_IDS,
  argumentsFrom,
  isLegacyCompleted,
  legacyComment,
  loadStepDocuments,
  makeWorkItemId,
  matchesMigrationEvent,
  matchesWorkItemCoreIdentity,
  matchesWorkItemIdentity,
  inspectActiveProjectMarker,
  migrate,
  migrationRecord,
  readServiceAccount,
};
