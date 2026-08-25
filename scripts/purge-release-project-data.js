"use strict";

const { Firestore } = require("@google-cloud/firestore");
const { Storage } = require("@google-cloud/storage");
const { createFirebaseCliGoogleCredentials } = require("./firebase-cli-admin-credential");

const PROJECT_ID = "dlegal-7678-c7a28";
const APP_STATE_PATH = "dlegal/app_state";
const DELETED_PROJECTS_COLLECTION = "dlegal_deleted_projects";
const ACTIVE_PROJECTS_COLLECTION = "dlegal_active_projects";
const AUDIT_COLLECTION = "dlegal_access_audit";
const STORAGE_BUCKET = "dlegal-7678-c7a28.firebasestorage.app";
const PROJECT_SCOPED_COLLECTIONS = [
  "dlegal_project_work_items",
  "dlegal_project_schedules",
  "dlegal_project_schedule_versions",
  "dlegal_work_item_schedule_plans",
  "dlegal_project_access",
  "dlegal_notifications",
  "dlegal_project_acceptance_results",
];
const WORK_ITEM_SUBCOLLECTIONS = ["documents", "revisions"];
const QUERY_CHUNK_SIZE = 30;
const WRITE_BATCH_SIZE = 400;

function parsePurgeArguments(args) {
  const accepted = new Set(["--apply", "--dry-run", "--firebase-cli-auth", "--purge-audit"]);
  for (const arg of args) {
    if (!accepted.has(arg)) throw new Error(`Không hỗ trợ tham số: ${arg}`);
  }
  if (args.includes("--apply") && args.includes("--dry-run")) {
    throw new Error("Chỉ chọn một trong hai chế độ --apply hoặc --dry-run.");
  }
  return {
    apply: args.includes("--apply"),
    firebaseCliAuth: args.includes("--firebase-cli-auth"),
    purgeAudit: args.includes("--purge-audit"),
  };
}

function normalizeProjectId(value) {
  return String(value ?? "").trim();
}

function classifyPurgeTargets(projects, deletedProjectIds) {
  const activeIds = new Set();
  const archivedProjectIds = [];
  for (const project of Array.isArray(projects) ? projects : []) {
    const projectId = normalizeProjectId(project?.id);
    if (!projectId) continue;
    if (project?.lifecycleStatus === "archived") archivedProjectIds.push(projectId);
    else activeIds.add(projectId);
  }
  const deletedIds = [...new Set((deletedProjectIds || []).map(normalizeProjectId).filter(Boolean))];
  const overlappingIds = deletedIds.filter(projectId => activeIds.has(projectId));
  if (overlappingIds.length) {
    throw new Error(`Dừng dọn dữ liệu: mục đã xóa trùng với dự án đang hoạt động (${overlappingIds.join(", ")}).`);
  }
  return {
    archivedProjectIds: [...new Set(archivedProjectIds)],
    deletedProjectIds: deletedIds,
  };
}

function isStorageFileOwnedByProject(file, targetProjectIds) {
  const name = String(file?.name || "");
  const metadata = file?.metadata?.metadata || {};
  const metadataProjectId = normalizeProjectId(metadata.projectId);
  if (metadataProjectId && targetProjectIds.has(metadataProjectId)) return true;
  for (const projectId of targetProjectIds) {
    if (name.startsWith(`private/projects/${projectId}/`)) return true;
  }
  return false;
}

function chunks(values, size) {
  const result = [];
  for (let index = 0; index < values.length; index += size) result.push(values.slice(index, index + size));
  return result;
}

function countByCollection(scopedDocuments) {
  return Object.fromEntries(
    Object.entries(scopedDocuments).map(([name, documents]) => [name, documents.length]),
  );
}

async function queryDocumentsForProjects(db, collectionName, projectIds) {
  const documents = [];
  for (const projectIdChunk of chunks(projectIds, QUERY_CHUNK_SIZE)) {
    const snapshot = await db.collection(collectionName).where("projectId", "in", projectIdChunk).get();
    documents.push(...snapshot.docs);
  }
  return documents;
}

async function collectWorkItemDescendants(workItemDocuments) {
  const descendants = [];
  for (const workItemDocument of workItemDocuments) {
    for (const subcollectionName of WORK_ITEM_SUBCOLLECTIONS) {
      const snapshot = await workItemDocument.ref.collection(subcollectionName).get();
      descendants.push(...snapshot.docs);
    }
  }
  return descendants;
}

async function countCollection(db, collectionName) {
  const snapshot = await db.collection(collectionName).count().get();
  return Number(snapshot.data().count || 0);
}

async function listProjectStorageFiles(bucket, targetProjectIds) {
  if (!targetProjectIds.size) return [];
  const [files] = await bucket.getFiles({ autoPaginate: true });
  const candidates = [];
  for (const file of files) {
    if (isStorageFileOwnedByProject(file, targetProjectIds)) {
      candidates.push(file);
      continue;
    }
    const [metadata] = await file.getMetadata();
    if (isStorageFileOwnedByProject({ name: file.name, metadata }, targetProjectIds)) candidates.push(file);
  }
  return candidates;
}

async function collectReleasePurgePlan({ db, bucket, purgeAudit }) {
  const [stateSnapshot, deletedSnapshot] = await Promise.all([
    db.doc(APP_STATE_PATH).get(),
    db.collection(DELETED_PROJECTS_COLLECTION).get(),
  ]);
  if (!stateSnapshot.exists) throw new Error("Không tìm thấy dữ liệu dự án hiện hành.");
  const state = stateSnapshot.data() || {};
  if (!Array.isArray(state.projects) || !Number.isInteger(state.revision) || state.revision < 0) {
    throw new Error("Dữ liệu dự án hiện hành không hợp lệ; không thể dọn an toàn.");
  }
  const deletedProjectIds = deletedSnapshot.docs.map(document => document.data()?.projectId);
  const targets = classifyPurgeTargets(state.projects, deletedProjectIds);
  const targetProjectIds = [...new Set([...targets.archivedProjectIds, ...targets.deletedProjectIds])];
  const scopedDocuments = {};
  for (const collectionName of PROJECT_SCOPED_COLLECTIONS) {
    scopedDocuments[collectionName] = targetProjectIds.length
      ? await queryDocumentsForProjects(db, collectionName, targetProjectIds)
      : [];
  }
  const workItemDescendants = await collectWorkItemDescendants(scopedDocuments.dlegal_project_work_items);
  const activeMarkers = targetProjectIds.length
    ? await queryDocumentsForProjects(db, ACTIVE_PROJECTS_COLLECTION, targetProjectIds)
    : [];
  const storageFiles = await listProjectStorageFiles(bucket, new Set(targetProjectIds));
  const auditCount = purgeAudit ? await countCollection(db, AUDIT_COLLECTION) : 0;
  return {
    stateRevision: state.revision,
    targets,
    targetProjectIds,
    deletedTombstones: deletedSnapshot.docs,
    scopedDocuments,
    workItemDescendants,
    activeMarkers,
    storageFiles,
    auditCount,
    summary: {
      archivedProjects: targets.archivedProjectIds.length,
      deletedProjects: targets.deletedProjectIds.length,
      projectScopedDocuments: countByCollection(scopedDocuments),
      workItemDescendants: workItemDescendants.length,
      activeMarkers: activeMarkers.length,
      storageFiles: storageFiles.length,
      auditEvents: auditCount,
    },
  };
}

async function deleteDocumentReferences(db, documentReferences) {
  let deleted = 0;
  for (const referenceChunk of chunks(documentReferences, WRITE_BATCH_SIZE)) {
    if (!referenceChunk.length) continue;
    const batch = db.batch();
    for (const reference of referenceChunk) batch.delete(reference);
    await batch.commit();
    deleted += referenceChunk.length;
  }
  return deleted;
}

async function deleteAllDocumentsInCollection(db, collectionName) {
  let deleted = 0;
  while (true) {
    const snapshot = await db.collection(collectionName).limit(WRITE_BATCH_SIZE).get();
    if (snapshot.empty) return deleted;
    deleted += await deleteDocumentReferences(db, snapshot.docs.map(document => document.ref));
  }
}

async function removeArchivedProjectsFromState(db, archivedProjectIds) {
  if (!archivedProjectIds.length) return 0;
  const archivedSet = new Set(archivedProjectIds);
  return db.runTransaction(async transaction => {
    const stateRef = db.doc(APP_STATE_PATH);
    const snapshot = await transaction.get(stateRef);
    if (!snapshot.exists) throw new Error("Dữ liệu dự án hiện hành đã biến mất; đã dừng dọn.");
    const state = snapshot.data() || {};
    if (!Array.isArray(state.projects) || !Number.isInteger(state.revision) || state.revision < 0) {
      throw new Error("Dữ liệu dự án hiện hành không còn hợp lệ; đã dừng dọn.");
    }
    const conflictingIds = state.projects
      .filter(project => archivedSet.has(normalizeProjectId(project?.id)) && project?.lifecycleStatus !== "archived")
      .map(project => normalizeProjectId(project?.id));
    if (conflictingIds.length) {
      throw new Error(`Dừng dọn dữ liệu: dự án lưu trữ đã trở thành dự án hoạt động (${conflictingIds.join(", ")}).`);
    }
    const remainingProjects = state.projects.filter(project => !archivedSet.has(normalizeProjectId(project?.id)));
    const removed = state.projects.length - remainingProjects.length;
    if (!removed) return 0;
    transaction.set(stateRef, {
      schemaVersion: 1,
      projects: remainingProjects,
      revision: state.revision + 1,
      updatedAt: new Date(),
      updatedBy: "release-purge",
    }, { merge: false });
    return removed;
  });
}

async function executeReleasePurge({ db, bucket, plan, purgeAudit }) {
  const deleted = { projectScopedDocuments: {}, workItemDescendants: 0, activeMarkers: 0, tombstones: 0, storageFiles: 0, auditEvents: 0, archivedProjects: 0 };
  deleted.workItemDescendants = await deleteDocumentReferences(db, plan.workItemDescendants.map(document => document.ref));
  for (const collectionName of PROJECT_SCOPED_COLLECTIONS) {
    deleted.projectScopedDocuments[collectionName] = await deleteDocumentReferences(
      db,
      plan.scopedDocuments[collectionName].map(document => document.ref),
    );
  }
  deleted.activeMarkers = await deleteDocumentReferences(db, plan.activeMarkers.map(document => document.ref));
  for (const file of plan.storageFiles) {
    await file.delete({ ignoreNotFound: true });
    deleted.storageFiles += 1;
  }
  deleted.archivedProjects = await removeArchivedProjectsFromState(db, plan.targets.archivedProjectIds);
  deleted.tombstones = await deleteDocumentReferences(db, plan.deletedTombstones.map(document => document.ref));
  if (purgeAudit) deleted.auditEvents = await deleteAllDocumentsInCollection(db, AUDIT_COLLECTION);
  return deleted;
}

async function verifyReleasePurge({ db, bucket, targetProjectIds, purgeAudit }) {
  const [stateSnapshot, deletedCount, auditCount] = await Promise.all([
    db.doc(APP_STATE_PATH).get(),
    countCollection(db, DELETED_PROJECTS_COLLECTION),
    purgeAudit ? countCollection(db, AUDIT_COLLECTION) : Promise.resolve(null),
  ]);
  const state = stateSnapshot.data() || {};
  const archivedProjects = (state.projects || []).filter(project => project?.lifecycleStatus === "archived");
  const residualProjectDocuments = {};
  for (const collectionName of [...PROJECT_SCOPED_COLLECTIONS, ACTIVE_PROJECTS_COLLECTION]) {
    residualProjectDocuments[collectionName] = targetProjectIds.length
      ? (await queryDocumentsForProjects(db, collectionName, targetProjectIds)).length
      : 0;
  }
  const residualStorageFiles = (await listProjectStorageFiles(bucket, new Set(targetProjectIds))).length;
  const isClean = archivedProjects.length === 0 && deletedCount === 0 &&
    (!purgeAudit || auditCount === 0) && residualStorageFiles === 0 &&
    Object.values(residualProjectDocuments).every(count => count === 0);
  return {
    isClean,
    archivedProjects: archivedProjects.length,
    deletedTombstones: deletedCount,
    auditEvents: auditCount,
    residualProjectDocuments,
    residualStorageFiles,
  };
}

function printSummary(label, summary) {
  console.log(`${label}:`);
  console.log(JSON.stringify(summary, null, 2));
}

async function main() {
  const options = parsePurgeArguments(process.argv.slice(2));
  if (!options.firebaseCliAuth) {
    throw new Error("Chỉ hỗ trợ xác thực Firebase CLI trong công cụ này; thêm --firebase-cli-auth.");
  }
  const credentials = createFirebaseCliGoogleCredentials();
  const db = new Firestore({ projectId: PROJECT_ID, credentials, preferRest: true });
  const bucket = new Storage({ projectId: PROJECT_ID, credentials }).bucket(STORAGE_BUCKET);
  const plan = await collectReleasePurgePlan({ db, bucket, purgeAudit: options.purgeAudit });
  printSummary(options.apply ? "Kế hoạch xóa trước khi thực hiện" : "Kế hoạch kiểm tra (chưa xóa)", plan.summary);
  if (!options.apply) return;
  const deleted = await executeReleasePurge({ db, bucket, plan, purgeAudit: options.purgeAudit });
  printSummary("Đã xóa", deleted);
  const verification = await verifyReleasePurge({ db, bucket, targetProjectIds: plan.targetProjectIds, purgeAudit: options.purgeAudit });
  printSummary("Kiểm tra sau khi xóa", verification);
  if (!verification.isClean) throw new Error("Dọn dữ liệu chưa hoàn tất; kiểm tra lại phần còn dư trong báo cáo.");
}

if (require.main === module) {
  main().catch(error => {
    console.error(`Dọn dữ liệu dừng lại: ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = {
  PROJECT_SCOPED_COLLECTIONS,
  classifyPurgeTargets,
  collectReleasePurgePlan,
  isStorageFileOwnedByProject,
  parsePurgeArguments,
  verifyReleasePurge,
};
