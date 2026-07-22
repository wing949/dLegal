"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { applicationDefault, getApps, initializeApp } = require("firebase-admin/app");
const { getFirestore, Timestamp } = require("firebase-admin/firestore");

const WORK_ITEM_COLLECTION = "dlegal_project_work_items";
const STATE_DOC_PATH = "dlegal/app_state";
const VISIBLE_STEP_IDS = Object.freeze([1, 2, 3, 4, 5, 6, 7, 8]);
const MIGRATION_EVENT_ID = "migration_v1";

function argumentsFrom(argv) {
  const options = {
    apply: false,
    projectId: "",
    onlyProjectId: "",
    actorUid: "migration-work-items-v1",
  };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--apply") options.apply = true;
    else if (argument === "--dry-run") options.apply = false;
    else if (argument === "--project-id") options.projectId = String(argv[index += 1] || "").trim();
    else if (argument === "--only-project") options.onlyProjectId = String(argv[index += 1] || "").trim();
    else if (argument === "--actor-uid") options.actorUid = String(argv[index += 1] || "").trim();
    else throw new Error(`Tham số không được hỗ trợ: ${argument}`);
  }
  if (!/^[A-Za-z0-9._:@~-]{1,128}$/.test(options.actorUid)) {
    throw new Error("--actor-uid không hợp lệ.");
  }
  return options;
}

function loadStepDocuments() {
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

function isLegacyCompleted(project, stepId, itemIndex, item) {
  const completedSteps = Array.isArray(project.completedSteps) ? project.completedSteps : [];
  const checkedItems = project?.checkedItems?.[stepId]
    ?? project?.checkedItems?.[String(stepId)]
    ?? [];
  if (completedSteps.some(value => Number(value) === stepId)) return true;
  if (Array.isArray(checkedItems) && checkedItems.some(value => Number(value) === itemIndex)) return true;
  if (item.isAutoFromStep1) {
    const stepOneCompleted = completedSteps.some(value => Number(value) === 1);
    const stepOneChecks = project?.checkedItems?.[1] ?? project?.checkedItems?.["1"] ?? [];
    return stepOneCompleted || (Array.isArray(stepOneChecks) && stepOneChecks.length >= 3);
  }
  return false;
}

function sourceWorkItemIds(projectId, item) {
  if (!item.isAutoFromStep1) return [];
  return ["irc", "erc", "land_contract"].map(key => makeWorkItemId(projectId, 1, key));
}

function migrationRecord({ project, projectId, stepId, item, itemIndex, actorUid, now }) {
  const id = makeWorkItemId(projectId, stepId, item.key);
  const completed = isLegacyCompleted(project, stepId, itemIndex, item);
  const legacyAssigneeLabel = String(
    project?.stepAssignees?.[stepId] ?? project?.stepAssignees?.[String(stepId)] ?? "",
  ).trim().slice(0, 120);
  const comment = legacyComment(project, stepId, itemIndex);
  const sources = sourceWorkItemIds(projectId, item);
  const workItem = {
    schemaVersion: 1,
    id,
    projectId,
    stepId,
    itemKey: String(item.key).slice(0, 120),
    title: String(item.text).trim().slice(0, 500),
    assigneeUid: "",
    assigneeName: "",
    legacyAssigneeLabel,
    legacyComment: comment,
    isAutoLinked: sources.length > 0,
    sourceWorkItemIds: sources,
    status: completed ? "completed" : "not_started",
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
    revisionId: "",
    revisionNo: 0,
    documentId: "",
    note,
  };
  return { workItem, event };
}

function initializeAdmin(projectId) {
  if (getApps().length) return getApps()[0];
  const options = {};
  if (projectId) options.projectId = projectId;
  if (!process.env.FIRESTORE_EMULATOR_HOST) options.credential = applicationDefault();
  return initializeApp(options);
}

async function migrate(options, dependencies = {}) {
  const stepDocuments = dependencies.stepDocuments || loadStepDocuments();
  const db = dependencies.db || getFirestore(initializeAdmin(options.projectId));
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

  const summary = {
    mode: options.apply ? "apply" : "dry-run",
    projects: selectedProjects.length,
    discovered: 0,
    created: 0,
    skippedExisting: 0,
    autoLinked: 0,
    legacyCompleted: 0,
  };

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
    const refs = candidates.map(candidate => db.collection(WORK_ITEM_COLLECTION).doc(candidate.workItem.id));
    const existingSnapshots = refs.length ? await db.getAll(...refs) : [];
    const missing = candidates.filter((_candidate, index) => !existingSnapshots[index].exists);
    summary.skippedExisting += candidates.length - missing.length;
    if (!options.apply || !missing.length) continue;

    const batch = db.batch();
    for (const candidate of missing) {
      const ref = db.collection(WORK_ITEM_COLLECTION).doc(candidate.workItem.id);
      batch.create(ref, candidate.workItem);
      batch.create(ref.collection("events").doc(MIGRATION_EVENT_ID), candidate.event);
    }
    await batch.commit();
    summary.created += missing.length;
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
  migrate,
  migrationRecord,
};
