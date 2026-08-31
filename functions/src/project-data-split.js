"use strict";

const crypto = require("node:crypto");
const { fail } = require("./errors");
const {
  normalizeProjectId,
  projectMarkerIdForProject,
} = require("./deleted-projects");

// Schema v2 is deliberately additive.  The legacy aggregate remains readable
// until the dual-read/verification gate is completed.
const PROJECT_COLLECTION = "dlegal_projects";
const APP_STATE_PATH = "dlegal/app_state";
const MIGRATION_BACKUP_COLLECTION = "dlegal_project_split_backups";
const INDEX_SCHEMA_VERSION = 2;
const INDEX_WARNING_BYTES = 350 * 1024;
const INDEX_MAX_BYTES = 450 * 1024;
const MAX_PROJECTS = 200;
const HEAVY_PROJECT_FIELDS = new Set([
  "schedule", "workflowWorkItems", "itemComments", "history", "results",
  "documents", "draft", "iterations", "acceptanceResults", "activity",
  "startDates", "deadlines", "stepDurations", "stepAssignees", "workItemTargets",
]);
const LEGACY_WORK_ITEM_COLLECTION = "dlegal_project_work_items";
const LEGACY_SCHEDULE_COLLECTION = "dlegal_project_schedules";
const LEGACY_SCHEDULE_VERSION_COLLECTION = "dlegal_project_schedule_versions";
const LEGACY_BASELINE_COLLECTION = "dlegal_schedule_baselines";
const LEGACY_ACCEPTANCE_RESULT_COLLECTION = "dlegal_project_acceptance_results";

function clone(value) {
  if (value === undefined) return undefined;
  return JSON.parse(JSON.stringify(value));
}

function projectDocumentPath(projectId) {
  return `${PROJECT_COLLECTION}/${normalizeProjectId(projectId)}`;
}

function projectIdentity(project) {
  const id = String(project?.id ?? "").trim();
  const code = String(project?.code || "").trim();
  return normalizeProjectId(id || code);
}

function projectIdentityAliases(project) {
  const values = [project?.id, project?.code]
    .map(value => String(value ?? "").trim())
    .filter(Boolean)
    .map(normalizeProjectId);
  return [...new Set(values)];
}

function projectSubcollectionPath(projectId, subcollection) {
  const name = String(subcollection || "").trim();
  if (!/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(name)) {
    fail("invalid-argument", "Tên phân vùng dữ liệu dự án không hợp lệ.");
  }
  return `${projectDocumentPath(projectId)}/${name}`;
}

function childDocumentPath(projectId, subcollection, documentId) {
  const id = String(documentId || "").trim();
  if (!id || id.length > 180 || /[\/\u0000-\u001F\u007F]/.test(id)) {
    fail("invalid-argument", "Mã dữ liệu dự án không hợp lệ.");
  }
  return `${projectSubcollectionPath(projectId, subcollection)}/${id}`;
}

function scheduleVersionDocumentPath(projectId, versionId) {
  const id = String(versionId || "").trim();
  if (!id || id.length > 180 || /[\/\u0000-\u001F\u007F]/.test(id)) {
    fail("invalid-argument", "Mã phiên bản lịch không hợp lệ.");
  }
  return childDocumentPath(projectId, "schedules", `version_${id}`);
}

function scheduleBaselineDocumentPath(projectId, baselineId) {
  const id = String(baselineId || "").trim();
  if (!id || id.length > 180 || /[\/\u0000-\u001F\u007F]/.test(id)) {
    fail("invalid-argument", "Mã kế hoạch gốc không hợp lệ.");
  }
  return childDocumentPath(projectId, "schedules", `baseline_${id}`);
}

function isSplitEnabled(env = process.env) {
  const value = String(env?.DLEGAL_PROJECT_DATA_SPLIT || "").trim().toLowerCase();
  return ["1", "true", "enabled", "v2", "dual-read", "dual-write"].includes(value);
}

function isDualWriteEnabled(env = process.env) {
  const value = String(env?.DLEGAL_PROJECT_DATA_SPLIT_WRITE || "").trim().toLowerCase();
  return ["1", "true", "enabled", "dual-write"].includes(value);
}

function isCutoverEnabled(env = process.env) {
  const value = String(env?.DLEGAL_PROJECT_DATA_SPLIT_CUTOVER || "").trim().toLowerCase();
  return ["1", "true", "enabled", "cutover"].includes(value);
}

// Read/cut-over are intentionally gated by an explicit operator confirmation.
// The readiness flag never enables the rollout by itself; it only becomes true
// after dual-write has already been enabled and parity checks have been signed
// off for the current deployment.
function isProjectDataSplitReady(env = process.env) {
  const value = String(env?.DLEGAL_PROJECT_DATA_SPLIT_READY || "").trim().toLowerCase();
  return isDualWriteEnabled(env) && ["1", "true", "enabled", "ready"].includes(value);
}

function canonicalLifecycleStatus(project) {
  const lifecycleStatus = String(project?.lifecycleStatus || "").trim().toLowerCase();
  if (lifecycleStatus === "archived" || lifecycleStatus === "active") return lifecycleStatus;
  return project?.archived === true ? "archived" : "active";
}

function isArchived(project) {
  return canonicalLifecycleStatus(project) === "archived";
}

function storagePathFromLogo(project) {
  const logo = project?.logo;
  if (typeof logo === "string") return "";
  return String(
    logo?.storagePath || logo?.storage_path || project?.logoStoragePath || "",
  ).trim();
}

function stripInlineMedia(value) {
  if (Array.isArray(value)) return value.map(stripInlineMedia);
  if (!value || typeof value !== "object") return value;
  const result = {};
  Object.entries(value).forEach(([key, item]) => {
    if (["dataUrl", "dataURL", "base64", "base64Data"].includes(key)) return;
    result[key] = stripInlineMedia(item);
  });
  return result;
}

function itemRows(project) {
  const source = project?.workflowWorkItems;
  if (!source || typeof source !== "object" || Array.isArray(source)) return [];
  const projectId = projectIdentity(project);
  const deadlines = project?.deadlines && typeof project.deadlines === "object"
    ? project.deadlines : {};
  const starts = project?.startDates && typeof project.startDates === "object"
    ? project.startDates : {};
  const assignees = project?.stepAssignees && typeof project.stepAssignees === "object"
    ? project.stepAssignees : {};
  const rows = [];
  Object.entries(source).forEach(([stepId, values]) => {
    if (!Array.isArray(values)) return;
    values.forEach((raw, index) => {
      if (!raw || typeof raw !== "object") return;
      const key = String(raw.key || `item_${index + 1}`).trim();
      if (!key) return;
      rows.push({
        id: `${projectId}:${stepId}:${key}`,
        projectId,
        projectLifecycleStatus: canonicalLifecycleStatus(project),
        stepId: Number(stepId) || stepId,
        itemKey: key,
        title: String(raw.title || raw.text || "").trim(),
        text: String(raw.text || raw.title || "").trim(),
        legalRef: raw.legalRef || raw.legalBasis || "",
        completionRequirement: raw.completionRequirement || "",
        templateRef: raw.templateRef || "",
        templateFiles: Array.isArray(raw.templateFiles) ? clone(raw.templateFiles) : [],
        assetIds: Array.isArray(raw.assetIds) ? clone(raw.assetIds) : [],
        active: raw.active !== false,
        order: Number.isInteger(raw.order) ? raw.order : index + 1,
        startDate: starts[stepId] || null,
        deadline: deadlines[stepId] || null,
        assignee: assignees[stepId] || null,
      });
    });
  });
  return rows;
}

function buildDashboardSummary(project) {
  const rows = itemRows(project);
  const now = new Date().toISOString().slice(0, 10);
  const isCompleted = item => (
    item.done === true || ["done", "completed", "complete"].includes(
      String(item.status || "").toLowerCase(),
    )
  );
  const completedWorkItems = rows.filter(isCompleted).length;
  const overdueCount = rows.filter(item => (
    item.deadline && item.deadline < now && !isCompleted(item)
  )).length;
  const stepStatusSummary = {};
  rows.forEach(item => {
    const key = String(item.stepId);
    const current = stepStatusSummary[key] || { total: 0, completed: 0 };
    current.total += 1;
    if (isCompleted(item)) {
      current.completed += 1;
    }
    stepStatusSummary[key] = current;
  });
  const total = rows.length;
  return {
    totalWorkItems: total,
    completedWorkItems,
    overdueCount,
    stepStatusSummary,
    stepDeadlines: clone(project?.deadlines || {}),
    progressPercent: total ? Math.round((completedWorkItems / total) * 1000) / 10 : 0,
  };
}

function buildDashboardSummaryFromRows(project, rows) {
  const sourceRows = Array.isArray(rows) ? rows : [];
  const now = new Date().toISOString().slice(0, 10);
  const completed = row => row.done === true || ["done", "completed", "complete"].includes(String(row.status || "").toLowerCase());
  const completedWorkItems = sourceRows.filter(completed).length;
  const stepStatusSummary = {};
  sourceRows.forEach(row => {
    const key = String(row.stepId || "");
    const current = stepStatusSummary[key] || { total: 0, completed: 0 };
    current.total += 1;
    if (completed(row)) current.completed += 1;
    stepStatusSummary[key] = current;
  });
  return {
    totalWorkItems: sourceRows.length,
    completedWorkItems,
    overdueCount: sourceRows.filter(row => row.deadline && String(row.deadline) < now && !completed(row)).length,
    stepStatusSummary,
    stepDeadlines: clone(project?.deadlines || {}),
    progressPercent: sourceRows.length ? Math.round((completedWorkItems / sourceRows.length) * 1000) / 10 : 0,
  };
}

function buildProjectIndexEntry(project) {
  const source = project || {};
  const id = source.id;
  const lifecycleStatus = canonicalLifecycleStatus(source);
  return {
    schemaVersion: INDEX_SCHEMA_VERSION,
    id,
    code: String(source.code || id || "").trim(),
    shortName: String(source.shortName || "").trim(),
    name: String(source.name || "").trim(),
    lifecycleStatus,
    archived: lifecycleStatus === "archived",
    logoStoragePath: storagePathFromLogo(source),
    ...(source.createdAt !== undefined ? { createdAt: clone(source.createdAt) } : {}),
    dashboardSummary: buildDashboardSummary(source),
  };
}

function buildProjectDetail(project) {
  const detail = clone(project || {});
  for (const key of HEAVY_PROJECT_FIELDS) delete detail[key];
  Object.keys(detail).filter(key => /^step_\d+_iterations$/.test(key)).forEach(key => delete detail[key]);
  detail.schemaVersion = INDEX_SCHEMA_VERSION;
  if (detail.logo) detail.logo = stripInlineMedia(detail.logo);
  if (detail.renderings) detail.renderings = stripInlineMedia(detail.renderings);
  detail.lifecycleStatus = canonicalLifecycleStatus(project);
  detail.archived = detail.lifecycleStatus === "archived";
  detail.revision = Number.isInteger(project?.revision) && project.revision >= 0 ? project.revision : 0;
  return detail;
}

function buildScheduleDocument(project) {
  const schedule = clone(project?.schedule || {});
  return {
    schemaVersion: INDEX_SCHEMA_VERSION,
    projectId: projectIdentity(project),
    projectMarkerId: projectMarkerIdForProject(projectIdentity(project)),
    scheduleRevision: Number(schedule.scheduleRevision || schedule.revision || 0),
    projectStart: project?.projectStart || schedule.projectStart || null,
    projectFinish: project?.projectFinish || schedule.projectFinish || null,
    startDates: clone(project?.startDates || {}),
    deadlines: clone(project?.deadlines || {}),
    stepDurations: clone(project?.stepDurations || {}),
    stepAssignees: clone(project?.stepAssignees || {}),
    workItemTargets: clone(project?.workItemTargets || schedule.workItemTargets || {}),
    ...schedule,
  };
}

function splitProjectAggregate(project) {
  const projectId = projectIdentity(project);
  const workItems = itemRows(project);
  const history = Array.isArray(project?.history)
    ? project.history.map((entry, index) => ({ ...clone(entry), id: String(entry?.id || `${projectId}:history:${index + 1}`), projectId }))
    : [];
  const embeddedIterations = Object.entries(project || {})
    .filter(([key, value]) => /^step_\d+_iterations$/.test(key) && Array.isArray(value))
    .flatMap(([key, values]) => values.map((entry, index) => ({
      ...clone(entry),
      id: String(entry?.id || `${projectId}:${key}:${index + 1}`),
      projectId,
      stepId: Number(key.match(/\d+/)?.[0] || 0),
      kind: "iteration",
    })));
  const results = Array.isArray(project?.results)
    ? project.results.map((entry, index) => ({ ...clone(entry), id: String(entry?.id || `${projectId}:result:${index + 1}`), projectId }))
    : [];
  results.push(...embeddedIterations);
  return {
    project: buildProjectDetail(project),
    index: buildProjectIndexEntry(project),
    schedule: buildScheduleDocument(project),
    workItems,
    history,
    results,
  };
}

function indexByteSize(entries) {
  return Buffer.byteLength(JSON.stringify(Array.isArray(entries) ? entries : []), "utf8");
}

function fingerprint(value) {
  return crypto.createHash("sha256").update(JSON.stringify(value ?? null), "utf8").digest("hex");
}

function assertIndexSize(entries) {
  const size = indexByteSize(entries);
  if (size > INDEX_MAX_BYTES) fail("payload-too-large", "Danh mục dự án vượt quá giới hạn 450 KB.");
  return { bytes: size, warning: size >= INDEX_WARNING_BYTES };
}

async function readProjectIndex(db, { includeSource = false } = {}) {
  const snapshot = await db.doc(APP_STATE_PATH).get();
  if (!snapshot.exists) return { exists: false, revision: 0, projects: [] };
  const data = snapshot.data() || {};
  if (Number(data.schemaVersion) >= INDEX_SCHEMA_VERSION && Array.isArray(data.projects)) {
    assertIndexSize(data.projects);
    return {
      exists: true,
      revision: Number(data.revision) || 0,
      sourceRevision: Number(data.sourceRevision) || 0,
      projects: clone(data.projects),
      schemaVersion: data.schemaVersion,
    };
  }
  const sourceProjects = Array.isArray(data.projects) ? clone(data.projects) : [];
  return {
    exists: true,
    revision: Number(data.revision) || 0,
    projects: sourceProjects.map(buildProjectIndexEntry),
    schemaVersion: INDEX_SCHEMA_VERSION,
    legacy: true,
    ...(includeSource ? { sourceProjects } : {}),
  };
}

async function readProjectDetails(db, projectId, fallbackProject = null) {
  const ref = db.doc(projectDocumentPath(await resolveProjectDataId(db, projectId)));
  const snapshot = await ref.get();
  if (snapshot.exists) return { ...clone(snapshot.data()), id: snapshot.id || projectId };
  return fallbackProject ? buildProjectDetail(fallbackProject) : null;
}

async function resolveProjectDataId(db, projectId) {
  const normalized = normalizeProjectId(projectId);
  if (!db?.doc) return normalized;
  try {
    const stateSnapshot = await db.doc(APP_STATE_PATH).get();
    const projects = stateSnapshot.exists && Array.isArray(stateSnapshot.data()?.projects)
      ? stateSnapshot.data().projects : [];
    const match = projects.find(project => (
      String(project?.id ?? "").trim() === normalized
      || String(project?.code || "").trim() === normalized
    ));
    if (match?.id !== undefined && match?.id !== null && String(match.id).trim()) {
      return normalizeProjectId(match.id);
    }
  } catch (_error) {
    // Keep the caller's identifier when the index is temporarily unavailable;
    // the transaction below will return a precise not-found/conflict error.
  }
  return normalized;
}

async function queryByProjectIds(db, collectionName, projectIds) {
  const seen = new Map();
  for (const projectId of [...new Set((projectIds || []).map(value => String(value || "").trim()).filter(Boolean))]) {
    try {
      const snapshot = await db.collection(collectionName).where("projectId", "==", projectId).get();
      (snapshot.docs || []).forEach(doc => seen.set(doc.ref?.path || doc.id, doc));
    } catch (_error) {
      // A missing legacy collection/index is a valid migration input.  The
      // aggregate remains the source for the next retry and the report records
      // the project with zero rows rather than failing the whole batch.
    }
  }
  return [...seen.values()];
}

async function legacyProjectRows(db, project) {
  const projectId = projectIdentity(project);
  const projectAliases = projectIdentityAliases(project);
  const rows = {
    workItems: [],
    revisions: [],
    documents: [],
    events: [],
    schedule: null,
    scheduleVersions: [],
    baselines: [],
    acceptanceResults: [],
    resultDocuments: [],
  };
  const workItemSnapshotRows = await queryByProjectIds(db, LEGACY_WORK_ITEM_COLLECTION, projectAliases);
  for (const snapshot of workItemSnapshotRows) {
    const data = clone(snapshot.data() || {});
    const id = String(snapshot.id || data.id || "").trim();
    if (!id) continue;
    rows.workItems.push({ ...data, id, projectId, projectLifecycleStatus: canonicalLifecycleStatus(project) });
    const ref = db.collection(LEGACY_WORK_ITEM_COLLECTION).doc(id);
    for (const child of ["revisions", "documents", "events"]) {
      try {
        const childSnapshot = await ref.collection(child).get();
        (childSnapshot.docs || []).forEach(item => {
          const childData = clone(item.data() || {});
          rows[child].push({ ...childData, id: item.id, projectId, projectLifecycleStatus: canonicalLifecycleStatus(project), workItemId: id });
          if (child === "documents" && childData.purpose === "final_result") {
            rows.resultDocuments.push({ ...childData, id: item.id, projectId, workItemId: id });
          }
        });
      } catch (_error) {
        // Child collections are optional for old projects.
      }
    }
  }
  try {
    for (const alias of projectAliases) {
      const markerId = projectMarkerIdForProject(alias);
      const current = await db.collection(LEGACY_SCHEDULE_COLLECTION).doc(markerId).get();
      if (current.exists) {
        rows.schedule = { ...clone(current.data() || {}), id: "current", projectId, projectMarkerId: projectMarkerIdForProject(projectId) };
        break;
      }
    }
  } catch (_error) {
    // Optional until the schedule has been created.
  }
  for (const [collectionName, key] of [
    [LEGACY_SCHEDULE_VERSION_COLLECTION, "scheduleVersions"],
    [LEGACY_BASELINE_COLLECTION, "baselines"],
    [LEGACY_ACCEPTANCE_RESULT_COLLECTION, "acceptanceResults"],
  ]) {
    const snapshots = await queryByProjectIds(db, collectionName, projectAliases);
    snapshots.forEach(item => rows[key].push({ ...clone(item.data() || {}), id: item.id, projectId }));
  }
  return rows;
}

function workItemIdentityKey(item) {
  const stepId = String(item?.stepId ?? "").trim();
  const itemKey = String(item?.itemKey || item?.key || "").trim();
  return stepId && itemKey ? `${stepId}:${itemKey}` : "";
}

function mergeProjectWorkItems(project, legacyItems) {
  const projectId = projectIdentity(project);
  const lifecycleStatus = canonicalLifecycleStatus(project);
  const baseItems = itemRows(project);
  const mergedByKey = new Map(baseItems.map(item => [workItemIdentityKey(item), item]));
  const mergedById = new Map();
  const unmatched = [];
  (Array.isArray(legacyItems) ? legacyItems : []).forEach(raw => {
    const legacy = clone(raw || {}) || {};
    const legacyId = String(legacy.id || "").trim();
    if (!legacyId) return;
    const key = workItemIdentityKey(legacy);
    const base = key ? mergedByKey.get(key) : null;
    const merged = {
      ...(base || {}),
      ...legacy,
      id: legacyId,
      projectId,
      projectLifecycleStatus: lifecycleStatus,
    };
    if (base && key) mergedByKey.set(key, merged);
    else unmatched.push(merged);
    mergedById.set(legacyId, legacyId);
  });
  const result = baseItems.map(item => mergedByKey.get(workItemIdentityKey(item)) || item);
  const knownIds = new Set(result.map(item => String(item.id || "")));
  unmatched.forEach(item => {
    if (!knownIds.has(String(item.id || ""))) {
      result.push(item);
      knownIds.add(String(item.id || ""));
    }
  });
  return { items: result, legacyIdMap: mergedById };
}

function normalizeExpectedRevision(value) {
  if (!Number.isInteger(value) || value < 0 || value > 1000000) {
    fail("invalid-argument", "Revision dự án không hợp lệ.");
  }
  return value;
}

function comparableProject(value) {
  const copy = clone(value || {}) || {};
  delete copy.revision;
  delete copy.updatedAt;
  delete copy.updatedBy;
  return copy;
}

async function saveProjectDetails({ db, actor, projectId, payload, expectedRevision, now = new Date() }) {
  if (!db?.runTransaction || !db?.doc) fail("failed-precondition", "Firestore chưa sẵn sàng.");
  const normalizedId = await resolveProjectDataId(db, projectId);
  const revision = normalizeExpectedRevision(expectedRevision);
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    fail("invalid-argument", "Thông tin chi tiết dự án không hợp lệ.");
  }
  for (const key of Object.keys(payload)) {
    if (HEAVY_PROJECT_FIELDS.has(key) || /^step_\d+_iterations$/.test(key)) {
      fail("invalid-argument", "Lịch, đầu việc và lịch sử phải được cập nhật qua API riêng.");
    }
  }
  const role = String(actor?.role || "").trim().toLowerCase();
  const projectRef = db.doc(projectDocumentPath(normalizedId));
  const stateRef = db.doc(APP_STATE_PATH);
  return db.runTransaction(async transaction => {
    const [projectSnapshot, stateSnapshot] = await Promise.all([
      transaction.get(projectRef), transaction.get(stateRef),
    ]);
    const current = projectSnapshot.exists ? projectSnapshot.data() || {} : {};
    const currentRevision = Number(current.revision || 0);
    if (currentRevision !== revision) {
      fail("failed-precondition", "Dữ liệu dự án đã thay đổi trên thiết bị khác.", { expectedRevision: revision, actualRevision: currentRevision });
    }
    const actorPermissions = Array.isArray(actor?.permissions) ? actor.permissions : [];
    const canCreate = ["owner", "admin"].includes(role) || actorPermissions.includes("project.create");
    const canUpdate = ["owner", "admin"].includes(role) || actorPermissions.includes("project.update");
    if (!projectSnapshot.exists && !canCreate) {
      fail("permission-denied", "Tài khoản không có quyền tạo dự án.");
    }
    if (projectSnapshot.exists && !isArchived(current) && !canUpdate) {
      fail("permission-denied", "Tài khoản không có quyền chỉnh sửa dự án.");
    }
    if (isArchived(current) && !["owner", "admin"].includes(role)) {
      fail("permission-denied", "Chỉ Owner/Admin được chỉnh sửa dự án đã lưu trữ.");
    }
    const requestedLifecycle = canonicalLifecycleStatus({ ...current, ...(payload || {}) });
    if (requestedLifecycle !== canonicalLifecycleStatus(current)) {
      fail("failed-precondition", "Trạng thái lưu trữ chỉ được thay đổi qua thao tác lưu trữ/khôi phục riêng.");
    }
    const next = buildProjectDetail({ ...current, ...(payload || {}), id: normalizedId });
    if (isArchived(current) && JSON.stringify(next.logo || null) !== JSON.stringify(current.logo || null)) {
      fail("failed-precondition", "Dự án đã lưu trữ phải được khôi phục trước khi thay đổi ảnh.");
    }
    if (isArchived(current) && JSON.stringify(next.renderings || []) !== JSON.stringify(current.renderings || [])) {
      fail("failed-precondition", "Dự án đã lưu trữ phải được khôi phục trước khi thay đổi ảnh.");
    }
    if (JSON.stringify(comparableProject(next)) === JSON.stringify(comparableProject(current))) {
      return { ok: true, project: current, revision: currentRevision, indexRevision: Number(stateSnapshot.data()?.revision || 0) };
    }
    next.revision = currentRevision + 1;
    next.updatedAt = now;
    next.updatedBy = String(actor?.uid || "").trim();
    transaction.set(projectRef, next, { merge: false });

    const state = stateSnapshot.exists ? stateSnapshot.data() || {} : {};
    const isIndexState = Number(state.schemaVersion) >= INDEX_SCHEMA_VERSION;
    const entries = Array.isArray(state.projects) ? state.projects.map(clone) : [];
    const indexPosition = entries.findIndex(entry => String(entry?.id) === normalizedId || String(entry?.code) === String(next.code || normalizedId));
    const indexBase = indexPosition >= 0 ? entries[indexPosition] : null;
    if (isIndexState) {
      const indexEntry = buildProjectIndexEntry({ ...indexBase, ...current, ...next });
      // Metadata saves must not erase the dashboard projection when the detail
      // document does not carry schedule/work-item data yet.
      if (indexBase?.dashboardSummary && !current.workflowWorkItems && !next.workflowWorkItems) {
        indexEntry.dashboardSummary = clone(indexBase.dashboardSummary);
      }
      if (indexPosition >= 0) entries[indexPosition] = { ...entries[indexPosition], ...indexEntry };
      else entries.push(indexEntry);
    } else if (indexPosition >= 0) {
      // Before cut-over retain the complete v1 aggregate; replacing one entry
      // by a projection would silently discard its schedule/history fields.
      entries[indexPosition] = { ...entries[indexPosition], ...(payload || {}), id: entries[indexPosition].id };
    } else {
      entries.push({ ...clone(payload), id: normalizedId });
    }
    assertIndexSize(entries);
    transaction.set(stateRef, {
      schemaVersion: isIndexState ? INDEX_SCHEMA_VERSION : (Number(state.schemaVersion) || 1),
      projects: entries,
      revision: Number(state.revision || 0) + 1,
      updatedAt: now,
      updatedBy: String(actor?.uid || "").trim(),
    }, { merge: false });
    return { ok: true, project: next, revision: next.revision, indexRevision: Number(state.revision || 0) + 1 };
  });
}

function assertProjectMutationActor(actor, { allowArchived = false } = {}) {
  const role = String(actor?.role || "").trim().toLowerCase();
  const permissions = Array.isArray(actor?.permissions) ? actor.permissions : [];
  if (!["owner", "admin"].includes(role) && !permissions.includes("project.update")) {
    fail("permission-denied", "Tài khoản không có quyền cập nhật dự án.");
  }
  if (!allowArchived && role !== "owner" && role !== "admin") return role;
  return role;
}

async function saveProjectWorkItem({ db, actor, projectId, workItemId, payload, expectedRevision, now = new Date() }) {
  if (!db?.runTransaction || !db?.doc) fail("failed-precondition", "Firestore chưa sẵn sàng.");
  const normalizedId = await resolveProjectDataId(db, projectId);
  const revision = normalizeExpectedRevision(expectedRevision);
  assertProjectMutationActor(actor);
  const projectRef = db.doc(projectDocumentPath(normalizedId));
  const itemRef = db.doc(childDocumentPath(normalizedId, "workItems", workItemId));
  return db.runTransaction(async transaction => {
    const [projectSnapshot, itemSnapshot] = await Promise.all([transaction.get(projectRef), transaction.get(itemRef)]);
    if (!projectSnapshot.exists) fail("not-found", "Dự án không còn tồn tại.");
    if (isArchived(projectSnapshot.data() || {})) fail("failed-precondition", "Dự án đã lưu trữ phải được khôi phục trước khi thao tác.");
    const current = itemSnapshot.exists ? itemSnapshot.data() || {} : {};
    const actual = Number(current.revision || 0);
    if (actual !== revision) fail("failed-precondition", "Đầu việc đã thay đổi trên thiết bị khác.", { expectedRevision: revision, actualRevision: actual });
    const next = { ...(clone(payload || {})), id: String(workItemId), projectId: normalizedId, revision: actual + 1, updatedAt: now, updatedBy: String(actor?.uid || "").trim() };
    transaction.set(itemRef, next, { merge: false });
    return { ok: true, workItem: next, revision: next.revision };
  });
}

async function saveProjectSchedule({ db, actor, projectId, payload, expectedScheduleRevision, now = new Date() }) {
  if (!db?.runTransaction || !db?.doc) fail("failed-precondition", "Firestore chưa sẵn sàng.");
  const normalizedId = await resolveProjectDataId(db, projectId);
  const revision = normalizeExpectedRevision(expectedScheduleRevision);
  assertProjectMutationActor(actor);
  const projectRef = db.doc(projectDocumentPath(normalizedId));
  const scheduleRef = db.doc(`${projectSubcollectionPath(normalizedId, "schedules")}/current`);
  return db.runTransaction(async transaction => {
    const [projectSnapshot, scheduleSnapshot] = await Promise.all([transaction.get(projectRef), transaction.get(scheduleRef)]);
    if (!projectSnapshot.exists) fail("not-found", "Dự án không còn tồn tại.");
    if (isArchived(projectSnapshot.data() || {})) fail("failed-precondition", "Dự án đã lưu trữ phải được khôi phục trước khi thao tác.");
    const current = scheduleSnapshot.exists ? scheduleSnapshot.data() || {} : {};
    const actual = Number(current.scheduleRevision || 0);
    if (actual !== revision) fail("failed-precondition", "Lịch dự án đã thay đổi trên thiết bị khác.", { expectedRevision: revision, actualRevision: actual });
    const next = { ...(clone(payload || {})), projectId: normalizedId, scheduleRevision: actual + 1, updatedAt: now, updatedBy: String(actor?.uid || "").trim() };
    transaction.set(scheduleRef, next, { merge: false });
    return { ok: true, schedule: next, scheduleRevision: next.scheduleRevision };
  });
}

async function saveProjectResult({ db, actor, projectId, resultId, payload, now = new Date() }) {
  if (!db?.runTransaction || !db?.doc) fail("failed-precondition", "Firestore chưa sẵn sàng.");
  const normalizedId = await resolveProjectDataId(db, projectId);
  assertProjectMutationActor(actor);
  const projectRef = db.doc(projectDocumentPath(normalizedId));
  const resultRef = db.doc(childDocumentPath(normalizedId, "results", resultId));
  return db.runTransaction(async transaction => {
    const projectSnapshot = await transaction.get(projectRef);
    if (!projectSnapshot.exists) fail("not-found", "Dự án không còn tồn tại.");
    if (isArchived(projectSnapshot.data() || {})) fail("failed-precondition", "Dự án đã lưu trữ phải được khôi phục trước khi thao tác.");
    const result = { ...(clone(payload || {})), id: String(resultId), projectId: normalizedId, updatedAt: now, updatedBy: String(actor?.uid || "").trim() };
    transaction.set(resultRef, result, { merge: false });
    return { ok: true, result };
  });
}

async function loadProjectHistory(db, projectId) {
  const normalizedId = await resolveProjectDataId(db, projectId);
  const snapshot = await db.collection(projectSubcollectionPath(normalizedId, "history")).get();
  return (snapshot.docs || []).map(item => ({ id: item.id, ...(clone(item.data() || {})) }));
}

async function migrateAppState({ db, dryRun = true, now = new Date() }) {
  if (!db?.doc || !db?.collection) fail("failed-precondition", "Firestore chưa sẵn sàng.");
  const stateSnapshot = await db.doc(APP_STATE_PATH).get();
  const state = stateSnapshot.exists ? stateSnapshot.data() || {} : {};
  const projects = Array.isArray(state.projects) ? state.projects : [];
  if (projects.length > MAX_PROJECTS) fail("invalid-argument", "Danh sách dự án vượt quá giới hạn.");
  const entries = projects.map(buildProjectIndexEntry);
  const report = {
    dryRun,
    sourceRevision: Number(state.revision || 0),
    projectCount: projects.length,
    indexBytes: 0,
    warning: false,
    projects: [],
  };
  const writes = [];
  for (const project of projects) {
    const split = splitProjectAggregate(project);
    const projectId = projectIdentity(project);
    const legacy = await legacyProjectRows(db, project);
    const mergedWorkItems = mergeProjectWorkItems(project, legacy.workItems);
    const workItems = mergedWorkItems.items;
    const schedule = legacy.schedule || split.schedule;
    split.index.dashboardSummary = buildDashboardSummaryFromRows(project, workItems);
    const indexPosition = entries.findIndex(entry => String(entry?.id) === String(project?.id) || String(entry?.code) === String(project?.code));
    if (indexPosition >= 0) entries[indexPosition] = split.index;
    const itemCount = workItems.length;
    report.projects.push({ projectId, itemCount, hasSchedule: Boolean(schedule), historyCount: split.history.length + legacy.events.length, resultCount: split.results.length + legacy.acceptanceResults.length + legacy.resultDocuments.length });
    if (dryRun) continue;
    split.project.migration = {
      sourceSchemaVersion: Number(state.schemaVersion || 1),
      sourceRevision: Number(state.revision || 0),
      sourceFingerprint: fingerprint(project),
      sourceCounts: { workItems: itemCount, history: split.history.length + legacy.events.length, results: split.results.length + legacy.acceptanceResults.length + legacy.resultDocuments.length },
    };
    writes.push({ path: projectDocumentPath(projectId), data: split.project });
    writes.push({ path: `${projectSubcollectionPath(projectId, "schedules")}/current`, data: schedule });
    for (const item of workItems) writes.push({ path: `${projectSubcollectionPath(projectId, "workItems")}/${item.id}`, data: item });
    for (const child of ["revisions", "documents", "events"]) {
      for (const row of legacy[child]) {
        const workItemId = mergedWorkItems.legacyIdMap.get(String(row.workItemId || "")) || String(row.workItemId || "");
        const childData = { ...row, projectId, workItemId };
        writes.push({ path: `${projectSubcollectionPath(projectId, "workItems")}/${workItemId}/${child}/${row.id}`, data: childData });
      }
    }
    for (const version of legacy.scheduleVersions) writes.push({ path: scheduleVersionDocumentPath(projectId, version.id), data: version });
    for (const baseline of legacy.baselines) writes.push({ path: scheduleBaselineDocumentPath(projectId, baseline.id), data: baseline });
    for (const entry of split.history.concat(legacy.events.map((event, index) => ({
      id: `event_${event.workItemId}_${event.id || index}`,
      ...event,
      projectId,
      workItemId: mergedWorkItems.legacyIdMap.get(String(event.workItemId || "")) || String(event.workItemId || ""),
    })))) writes.push({ path: `${projectSubcollectionPath(projectId, "history")}/${entry.id}`, data: entry });
    for (const entry of split.results.concat(
      legacy.acceptanceResults.map(result => ({ ...result, projectId })),
      legacy.resultDocuments.map(entry => ({
        ...entry,
        id: `document_${entry.id}`,
        projectId,
        workItemId: mergedWorkItems.legacyIdMap.get(String(entry.workItemId || "")) || String(entry.workItemId || ""),
      })),
    )) writes.push({ path: `${projectSubcollectionPath(projectId, "results")}/${entry.id}`, data: entry });
  }
  const size = assertIndexSize(entries);
  report.indexBytes = size.bytes;
  report.warning = size.warning;
  if (!dryRun) {
    if (typeof db.batch !== "function") fail("failed-precondition", "Firestore batch chưa sẵn sàng.");
    // Keep the exact source aggregate before replacing app_state.  This is the
    // rollback anchor; v2 documents are additive and can remain for a later
    // retry if cut-over is reverted.
    const backupBatch = db.batch();
    backupBatch.set(db.doc(`${MIGRATION_BACKUP_COLLECTION}/${Number(state.revision || 0)}`), {
      schemaVersion: 1,
      sourceRevision: Number(state.revision || 0),
      capturedAt: now,
      state: clone(state),
    }, { merge: false });
    await backupBatch.commit();
    for (let offset = 0; offset < writes.length; offset += 400) {
      const batch = db.batch();
      writes.slice(offset, offset + 400).forEach(write => batch.set(db.doc(write.path), { ...write.data, migratedAt: now }, { merge: false }));
      await batch.commit();
    }
    const indexBatch = db.batch();
    indexBatch.set(db.doc(APP_STATE_PATH), {
      schemaVersion: INDEX_SCHEMA_VERSION,
      projects: entries,
      revision: Number(state.revision || 0) + 1,
      sourceRevision: Number(state.revision || 0),
      updatedAt: now,
      migration: { sourceSchemaVersion: Number(state.schemaVersion || 1), migratedAt: now },
    }, { merge: false });
    await indexBatch.commit();
  }
  return report;
}

module.exports = {
  PROJECT_COLLECTION,
  APP_STATE_PATH,
  MIGRATION_BACKUP_COLLECTION,
  INDEX_SCHEMA_VERSION,
  INDEX_WARNING_BYTES,
  INDEX_MAX_BYTES,
  HEAVY_PROJECT_FIELDS,
  isSplitEnabled,
  isDualWriteEnabled,
  isCutoverEnabled,
  isProjectDataSplitReady,
  canonicalLifecycleStatus,
  isArchived,
  projectDocumentPath,
  projectSubcollectionPath,
  childDocumentPath,
  scheduleVersionDocumentPath,
  scheduleBaselineDocumentPath,
  projectIdentity,
  projectIdentityAliases,
  legacyProjectRows,
  mergeProjectWorkItems,
  buildDashboardSummary,
  buildDashboardSummaryFromRows,
  buildProjectIndexEntry,
  buildProjectDetail,
  buildScheduleDocument,
  splitProjectAggregate,
  indexByteSize,
  assertIndexSize,
  readProjectIndex,
  readProjectDetails,
  saveProjectDetails,
  saveProjectWorkItem,
  saveProjectSchedule,
  saveProjectResult,
  loadProjectHistory,
  migrateAppState,
};
