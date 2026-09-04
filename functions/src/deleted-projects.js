"use strict";

const crypto = require("node:crypto");
const { fail } = require("./errors");
const { PERMISSIONS, assertPermission } = require("./permissions");

const APP_STATE_PATH = "dlegal/app_state";
const ACTIVE_PROJECTS_COLLECTION = "dlegal_active_projects";
const DELETED_PROJECTS_COLLECTION = "dlegal_deleted_projects";
const PERMANENT_DELETION_RECEIPTS_COLLECTION = "dlegal_project_deletion_receipts";
const PROJECT_SPLIT_COLLECTION = "dlegal_projects";
const MAX_PROJECT_ID_LENGTH = 120;
const MAX_PAGE_SIZE = 100;
const MAX_PERMANENT_DELETE_PROJECTS = 25;
const PERMANENT_DELETE_CONFIRMATION = "XÓA VĨNH VIỄN";
const PROJECT_DATA_COLLECTIONS = Object.freeze([
  "dlegal_project_work_items",
  "dlegal_project_schedules",
  "dlegal_project_schedule_versions",
  "dlegal_work_item_schedule_plans",
  "dlegal_project_access",
  "dlegal_notifications",
  "dlegal_project_acceptance_results",
  "dlegal_schedule_baselines",
  "dlegal_schedule_plans",
  "dlegal_bot_quality_logs",
  "dlegal_file_integrity_findings",
]);
const AUDIT_COLLECTION = "dlegal_access_audit";
const QUERY_CHUNK_SIZE = 30;

function normalizeProjectId(value) {
  const projectId = String(value ?? "").trim().normalize("NFC");
  if (
    !projectId ||
    projectId.length > MAX_PROJECT_ID_LENGTH ||
    /[\/\u0000-\u001F\u007F]/.test(projectId)
  ) {
    fail("invalid-argument", "Mã dự án không hợp lệ.");
  }
  return projectId;
}

function encodePathIdentity(value) {
  return encodeURIComponent(value).replace(/[!'()*]/g, character => (
    `%${character.charCodeAt(0).toString(16).toUpperCase()}`
  ));
}

function tombstoneIdForProject(projectId) {
  return `deleted_${encodePathIdentity(normalizeProjectId(projectId))}`;
}

function projectReferenceHash(projectId) {
  return crypto.createHash("sha256")
    .update(normalizeProjectId(projectId), "utf8")
    .digest("hex")
    .slice(0, 24);
}

function projectMarkerIdForProject(projectId) {
  return `active_${Buffer.from(normalizeProjectId(projectId), "utf8").toString("base64url")}`;
}

function activeProjectRef(db, projectId) {
  return db.collection(ACTIVE_PROJECTS_COLLECTION).doc(projectMarkerIdForProject(projectId));
}

function buildActiveProjectMarker({ projectId, actorUid, activatedAt, sourceStateRevision }) {
  const normalizedId = normalizeProjectId(projectId);
  const normalizedActorUid = String(actorUid || "").trim();
  if (
    !normalizedActorUid || normalizedActorUid.length > 128 ||
    /[\u0000-\u001F\u007F]/.test(normalizedActorUid)
  ) {
    fail("invalid-argument", "Tài khoản kích hoạt dự án không hợp lệ.");
  }
  if (
    !Number.isInteger(sourceStateRevision) ||
    sourceStateRevision < 1 || sourceStateRevision > 1000000
  ) {
    fail("invalid-argument", "Revision kích hoạt dự án không hợp lệ.");
  }
  if (!activatedAt) fail("invalid-argument", "Thời điểm kích hoạt dự án không hợp lệ.");
  return {
    schemaVersion: 1,
    id: projectMarkerIdForProject(normalizedId),
    projectId: normalizedId,
    status: "active",
    activatedAt,
    activatedBy: normalizedActorUid,
    sourceStateRevision,
  };
}

function isValidActiveProjectMarker(value, projectId) {
  return Boolean(value) && value.schemaVersion === 1 &&
    value.id === projectMarkerIdForProject(projectId) &&
    value.projectId === projectId && value.status === "active" &&
    Number.isInteger(value.sourceStateRevision) && value.sourceStateRevision >= 1 &&
    value.sourceStateRevision <= 1000000 &&
    typeof value.activatedBy === "string" && value.activatedBy.length >= 1 &&
    value.activatedBy.length <= 128 && Boolean(value.activatedAt);
}

async function assertProjectActive({ db, projectId, projectMarkerId = "", transaction = null }) {
  if (!db?.collection) fail("failed-precondition", "Firestore chưa sẵn sàng.");
  const normalizedId = normalizeProjectId(projectId);
  const expectedMarkerId = projectMarkerIdForProject(normalizedId);
  if (projectMarkerId && String(projectMarkerId) !== expectedMarkerId) {
    fail("failed-precondition", "Marker hoạt động không khớp dự án.", {
      projectId: normalizedId,
    });
  }
  const reference = activeProjectRef(db, normalizedId);
  const snapshot = transaction ? await transaction.get(reference) : await reference.get();
  if (!snapshot.exists || !isValidActiveProjectMarker(snapshot.data() || {}, normalizedId)) {
    fail(
      "failed-precondition",
      "Dự án không còn hoạt động; không thể cập nhật đầu việc hoặc tải tệp.",
      { projectId: normalizedId },
    );
  }
  return normalizedId;
}

function normalizedActor(actor, { manager = false } = {}) {
  const uid = String(actor?.uid || "").trim();
  const role = String(actor?.role || "").trim();
  const displayName = String(actor?.displayName || actor?.email || uid)
    .trim()
    .replace(/\s+/g, " ")
    .normalize("NFC")
    .slice(0, 120);
  if (!uid || uid.length > 128 || !["owner", "admin", "moderator", "editor", "viewer"].includes(role)) {
    fail("permission-denied", "Tài khoản không có quyền truy cập lịch sử dự án.");
  }
  if (manager && !["owner", "admin"].includes(role)) {
    fail("permission-denied", "Chỉ Owner/Admin được quản lý dự án đã xóa.");
  }
  return { uid, role, displayName: displayName || "Người dùng nội bộ" };
}

function projectMetadata(project) {
  const text = (value, maximum) => String(value ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .normalize("NFC")
    .slice(0, maximum);
  return {
    code: text(project?.code, 120),
    shortName: text(project?.shortName, 120),
    name: text(project?.name, 300) || "Dự án không có tên",
    investor: text(project?.investor || project?.owner, 300),
    address: text(project?.address, 500),
    province: text(project?.province || project?.location, 120),
    industrialPark: text(project?.industrialPark, 300),
    scaleDescription: text(project?.scaleDescription, 500),
    scale: text(project?.scale, 40),
    constructionGroup: text(project?.constructionGroup, 80),
    constructionLevel: text(project?.constructionLevel, 40),
  };
}

function buildTombstone({ project, projectId, actor, deletedAt, sourceRevision }) {
  const deletionRevision = sourceRevision + 1;
  return {
    schemaVersion: 1,
    id: tombstoneIdForProject(projectId),
    projectId,
    ...projectMetadata(project),
    deletedAt,
    deletedByUid: actor.uid,
    deletedByName: actor.displayName,
    sourceStateRevision: sourceRevision,
    deletionRevision,
  };
}

function validateStateSnapshot(snapshot) {
  if (!snapshot?.exists) fail("failed-precondition", "Chưa có dữ liệu dự án để cập nhật.");
  const state = snapshot.data() || {};
  if (!Array.isArray(state.projects) || !Number.isInteger(state.revision) || state.revision < 0) {
    fail("failed-precondition", "Dữ liệu dự án hiện tại không hợp lệ.");
  }
  return state;
}

async function assertProjectIdAvailable({ db, projectId, transaction = null }) {
  const normalizedId = normalizeProjectId(projectId);
  const tombstoneRef = db.collection(DELETED_PROJECTS_COLLECTION)
    .doc(tombstoneIdForProject(normalizedId));
  const receiptRef = permanentDeletionReceiptRef(db, normalizedId);
  const markerRef = activeProjectRef(db, normalizedId);
  const stateRef = db.doc(APP_STATE_PATH);
  const read = reference => transaction ? transaction.get(reference) : reference.get();
  const tombstoneSnapshot = await read(tombstoneRef);
  const receiptSnapshot = await read(receiptRef);
  const markerSnapshot = await read(markerRef);
  const stateSnapshot = await read(stateRef);
  if (tombstoneSnapshot.exists) {
    fail(
      "failed-precondition",
      "Mã dự án đã thuộc một dự án bị xóa và không được phép tái sử dụng.",
      { projectId: normalizedId },
    );
  }
  if (receiptSnapshot.exists) {
    fail(
      "failed-precondition",
      "Mã dự án đã được xóa vĩnh viễn và không được phép tái sử dụng.",
      { projectId: normalizedId },
    );
  }
  const activeProjects = stateSnapshot.exists && Array.isArray(stateSnapshot.data()?.projects)
    ? stateSnapshot.data().projects
    : [];
  if (activeProjects.some(project => String(project?.id ?? "").trim() === normalizedId)) {
    fail("already-exists", "Mã dự án đang được sử dụng.", { projectId: normalizedId });
  }
  if (markerSnapshot.exists) {
    fail(
      "failed-precondition",
      "Mã dự án đang có marker hoạt động và chưa thể tái sử dụng.",
      { projectId: normalizedId },
    );
  }
  return normalizedId;
}

async function deleteProjectWithHistory({
  db,
  projectId,
  expectedRevision,
  actor,
  now = new Date(),
}) {
  if (!db?.runTransaction || !db?.doc || !db?.collection) {
    fail("failed-precondition", "Firestore chưa sẵn sàng.");
  }
  const normalizedId = normalizeProjectId(projectId);
  assertPermission(actor, PERMISSIONS.PROJECT_DELETE, "Bạn không có quyền xóa dự án.");
  const normalizedUser = normalizedActor(actor);
  if (!Number.isInteger(expectedRevision) || expectedRevision < 0) {
    fail("invalid-argument", "Revision dữ liệu dự án không hợp lệ.");
  }
  const stateRef = db.doc(APP_STATE_PATH);
  const tombstoneRef = db.collection(DELETED_PROJECTS_COLLECTION)
    .doc(tombstoneIdForProject(normalizedId));
  const markerRef = activeProjectRef(db, normalizedId);

  return db.runTransaction(async transaction => {
    const stateSnapshot = await transaction.get(stateRef);
    const tombstoneSnapshot = await transaction.get(tombstoneRef);
    const state = validateStateSnapshot(stateSnapshot);
    if (tombstoneSnapshot.exists) {
      fail(
        "failed-precondition",
        "Dự án đã được xóa trước đó; mã dự án không được phép tái sử dụng.",
        { projectId: normalizedId },
      );
    }
    if (state.revision !== expectedRevision) {
      fail(
        "failed-precondition",
        "Dữ liệu dự án đã thay đổi trên thiết bị khác. Hãy tải lại trước khi xóa.",
        { expectedRevision, actualRevision: state.revision },
      );
    }
    const matches = state.projects.filter(
      project => String(project?.id ?? "").trim() === normalizedId,
    );
    if (matches.length === 0) {
      fail("not-found", "Không tìm thấy dự án cần xóa.", { projectId: normalizedId });
    }
    if (matches.length !== 1) {
      fail(
        "failed-precondition",
        "Mã dự án bị trùng trong dữ liệu hiện tại; chưa thể xóa an toàn.",
        { projectId: normalizedId, matches: matches.length },
      );
    }

    const tombstone = buildTombstone({
      project: matches[0],
      projectId: normalizedId,
      actor: normalizedUser,
      deletedAt: now,
      sourceRevision: state.revision,
    });
    const nextState = {
      schemaVersion: 1,
      projects: state.projects.filter(
        project => String(project?.id ?? "").trim() !== normalizedId,
      ),
      revision: tombstone.deletionRevision,
      updatedAt: now,
    };
    transaction.create(tombstoneRef, tombstone);
    transaction.set(stateRef, nextState, { merge: false });
    // During dual-write the v2 root is removed in the same transaction as
    // the legacy aggregate and marker. Descendant documents are then removed
    // by the permanent-delete recursive plan; without this deletion a known
    // v2 id could still resolve after the project left the index.
    if (["1", "true", "enabled", "dual-write"].includes(
      String(process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE || "").trim().toLowerCase(),
    )) {
      transaction.delete(db.collection(PROJECT_SPLIT_COLLECTION).doc(normalizedId));
    }
    // Marker removal shares the same transaction as the aggregate/tombstone.
    // Firestore/Storage Rules therefore stop every client mutation immediately
    // after the deletion commits, without scanning the aggregate project list.
    transaction.delete(markerRef);
    return {
      ok: true,
      projectId: normalizedId,
      tombstoneId: tombstone.id,
      revision: nextState.revision,
      deletedProject: serializeTombstone(tombstone),
    };
  });
}

function normalizePageSize(value) {
  if (value === undefined || value === null) return 25;
  if (!Number.isInteger(value) || value < 1 || value > MAX_PAGE_SIZE) {
    fail("invalid-argument", `Số bản ghi mỗi trang phải từ 1 đến ${MAX_PAGE_SIZE}.`);
  }
  return value;
}

function encodeCursor(deletionRevision) {
  return Buffer.from(JSON.stringify({ deletionRevision }), "utf8").toString("base64url");
}

function decodeCursor(value) {
  if (value === undefined || value === null || value === "") return null;
  try {
    const decoded = JSON.parse(Buffer.from(String(value), "base64url").toString("utf8"));
    if (
      !decoded ||
      Object.keys(decoded).length !== 1 ||
      !Number.isInteger(decoded.deletionRevision) ||
      decoded.deletionRevision < 1
    ) throw new Error("invalid cursor");
    return decoded.deletionRevision;
  } catch (_error) {
    fail("invalid-argument", "Con trỏ danh sách dự án đã xóa không hợp lệ.");
  }
}

function timestampToIso(value) {
  if (value?.toDate instanceof Function) return value.toDate().toISOString();
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function serializeTombstone(value = {}) {
  return {
    id: String(value.id || ""),
    projectId: String(value.projectId || ""),
    code: String(value.code || ""),
    shortName: String(value.shortName || ""),
    name: String(value.name || ""),
    investor: String(value.investor || ""),
    address: String(value.address || ""),
    province: String(value.province || ""),
    industrialPark: String(value.industrialPark || ""),
    scaleDescription: String(value.scaleDescription || ""),
    scale: String(value.scale || ""),
    constructionGroup: String(value.constructionGroup || ""),
    constructionLevel: String(value.constructionLevel || ""),
    deletedAt: timestampToIso(value.deletedAt),
    deletedByUid: String(value.deletedByUid || ""),
    deletedByName: String(value.deletedByName || ""),
    sourceStateRevision: Number(value.sourceStateRevision || 0),
    deletionRevision: Number(value.deletionRevision || 0),
  };
}

async function listDeletedProjects({ db, actor, pageSize, cursor } = {}) {
  if (!db?.collection) fail("failed-precondition", "Firestore chưa sẵn sàng.");
  assertPermission(
    actor,
    PERMISSIONS.PROJECT_HISTORY_VIEW,
    "Bạn không có quyền xem dự án đã xóa.",
  );
  normalizedActor(actor, { manager: true });
  const limit = normalizePageSize(pageSize);
  const afterRevision = decodeCursor(cursor);
  let query = db.collection(DELETED_PROJECTS_COLLECTION)
    .orderBy("deletionRevision", "desc");
  if (afterRevision !== null) query = query.startAfter(afterRevision);
  query = query.limit(limit + 1);
  const snapshot = await query.get();
  const pageDocs = snapshot.docs.slice(0, limit);
  const projects = pageDocs.map(document => serializeTombstone(document.data()));
  return {
    projects,
    nextCursor: snapshot.docs.length > limit && projects.length
      ? encodeCursor(projects.at(-1).deletionRevision)
      : null,
  };
}

function normalizePermanentDeleteProjectIds(value) {
  if (!Array.isArray(value) || value.length < 1) {
    fail("invalid-argument", "Hãy chọn ít nhất một dự án để xóa vĩnh viễn.");
  }
  const projectIds = [...new Set(value.map(normalizeProjectId))];
  if (projectIds.length > MAX_PERMANENT_DELETE_PROJECTS) {
    fail(
      "invalid-argument",
      `Chỉ được xóa tối đa ${MAX_PERMANENT_DELETE_PROJECTS} dự án mỗi lần.`,
    );
  }
  return projectIds;
}

function chunks(values, size) {
  const result = [];
  for (let index = 0; index < values.length; index += size) {
    result.push(values.slice(index, index + size));
  }
  return result;
}

function collectStoragePathsFromValue(value, paths, depth = 0) {
  if (!value || typeof value !== "object" || depth > 12) return;
  if (Array.isArray(value)) {
    value.forEach(item => collectStoragePathsFromValue(item, paths, depth + 1));
    return;
  }
  Object.entries(value).forEach(([key, child]) => {
    if (["storagePath", "storage_path"].includes(key)) {
      const storagePath = String(child || "").trim();
      if (
        storagePath.startsWith("private/projects/") &&
        storagePath.length <= 1024 &&
        !/[\u0000\u000A\u000D]/.test(storagePath)
      ) paths.add(storagePath);
    }
    collectStoragePathsFromValue(child, paths, depth + 1);
  });
}

async function queryProjectReferences(db, collectionName, projectIds, field = "projectId", onDocument = null) {
  const references = [];
  for (const projectIdChunk of chunks(projectIds, QUERY_CHUNK_SIZE)) {
    const snapshot = await db.collection(collectionName)
      .where(field, "in", projectIdChunk)
      .get();
    for (const document of snapshot.docs) {
      references.push(document.ref);
      onDocument?.(document);
    }
  }
  return references;
}

async function collectProjectDataReferences(db, projectIds) {
  const storagePaths = new Set();
  const onDocument = document => collectStoragePathsFromValue(document.data?.(), storagePaths);
  const referenceGroups = await Promise.all(PROJECT_DATA_COLLECTIONS.map(collectionName => (
    queryProjectReferences(db, collectionName, projectIds, "projectId", onDocument)
  )));
  const auditReferences = await queryProjectReferences(
    db,
    AUDIT_COLLECTION,
    projectIds.map(projectReferenceHash),
    "metadata.projectRef",
    onDocument,
  );
  const markerReferences = projectIds.map(projectId => activeProjectRef(db, projectId));
  // recursiveDelete on the v2 root removes every project subcollection in the
  // same deletion plan; querying only top-level legacy collections would leave
  // schedules, work items, history and results behind.
  const splitReferences = projectIds.map(projectId => db.collection(PROJECT_SPLIT_COLLECTION).doc(projectId));
  return {
    references: [...new Map(
      [...referenceGroups.flat(), ...auditReferences, ...markerReferences, ...splitReferences]
        .map(reference => [String(reference.path || ""), reference]),
    ).values()],
    storagePaths: [...storagePaths],
  };
}

function permanentDeletionReceiptRef(db, projectId) {
  return db.collection(PERMANENT_DELETION_RECEIPTS_COLLECTION)
    .doc(tombstoneIdForProject(projectId));
}

function normalizeSavedDeletionPaths(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value
    .map(path => String(path || "").trim())
    .filter(path => path && !path.startsWith(`${DELETED_PROJECTS_COLLECTION}/`)))];
}

function normalizeSavedStoragePaths(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value
    .map(path => String(path || "").trim())
    .filter(path => (
      path.startsWith("private/projects/") &&
      path.length <= 1024 &&
      !/[\u0000\u000A\u000D]/.test(path)
    )))];
}

async function preparePermanentDeletionPlans({ db, projectIds, tombstoneRefs, snapshots, now }) {
  const plans = await Promise.all(projectIds.map(async (projectId, index) => {
    const savedPaths = normalizeSavedDeletionPaths(
      snapshots[index].data()?.permanentDeletionPlan?.databaseRootPaths,
    );
    const savedStoragePaths = normalizeSavedStoragePaths(
      snapshots[index].data()?.permanentDeletionPlan?.storagePaths,
    );
    const [referenceResult, splitProjectSnapshot] = await Promise.all([
      collectProjectDataReferences(db, [projectId]),
      db.collection(PROJECT_SPLIT_COLLECTION).doc(projectId).get(),
    ]);
    const storagePaths = new Set([
      ...savedStoragePaths,
      ...referenceResult.storagePaths,
    ]);
    if (splitProjectSnapshot.exists) {
      collectStoragePathsFromValue(splitProjectSnapshot.data?.(), storagePaths);
    }
    return {
      projectId,
      paths: [...new Set([
        ...savedPaths,
        ...referenceResult.references.map(reference => String(reference.path || "")),
      ])],
      storagePaths: [...storagePaths],
    };
  }));
  const batch = db.batch();
  plans.forEach((plan, index) => batch.set(tombstoneRefs[index], {
    permanentDeletionPlan: {
      schemaVersion: 1,
      databaseRootPaths: plan.paths,
      storagePaths: plan.storagePaths,
      preparedAt: now,
    },
  }, { merge: true }));
  await batch.commit();
  return plans;
}

function storageFileBelongsToProjects(file, projectIds) {
  const name = String(file?.name || "");
  const metadataProjectId = String(file?.metadata?.metadata?.projectId || "")
    .trim()
    .normalize("NFC");
  if (metadataProjectId && projectIds.has(metadataProjectId)) return true;
  for (const projectId of projectIds) {
    if (name.startsWith(`private/projects/${projectId}/`)) return true;
  }
  return false;
}

async function collectProjectStorageFiles(bucket, projectIds, knownStoragePaths = []) {
  if (!bucket?.getFiles) fail("failed-precondition", "Firebase Storage chưa sẵn sàng.");
  const matches = new Map();
  const filesByProject = await Promise.all([...projectIds].map(async projectId => {
    const [files] = await bucket.getFiles({
      prefix: `private/projects/${projectId}/`,
      autoPaginate: true,
    });
    return files || [];
  }));
  for (const files of filesByProject) {
    for (const file of files || []) {
      if (storageFileBelongsToProjects(file, projectIds)) {
        matches.set(String(file.name || ""), file);
      }
    }
  }
  if (typeof bucket.file === "function") {
    for (const storagePath of normalizeSavedStoragePaths(knownStoragePaths)) {
      if (matches.has(storagePath)) continue;
      const file = bucket.file(storagePath);
      if (typeof file?.getMetadata !== "function") continue;
      try {
        const [metadata] = await file.getMetadata();
        if (storageFileBelongsToProjects({ name: storagePath, metadata }, projectIds)) {
          matches.set(storagePath, file);
        }
      } catch (_err) {
        // A stale descriptor or finding must not block deletion of the project.
      }
    }
  }
  return [...matches.values()];
}

async function recursivelyDeleteReferences(db, references) {
  if (typeof db?.recursiveDelete !== "function") {
    fail("failed-precondition", "Firestore chưa hỗ trợ xóa dữ liệu dự án theo cây.");
  }
  for (const reference of references) await db.recursiveDelete(reference);
}

async function permanentlyDeleteProjects({
  db,
  bucket,
  projectIds: rawProjectIds,
  actor,
  confirmation,
} = {}) {
  if (!db?.doc || !db?.collection || !db?.batch) {
    fail("failed-precondition", "Firestore chưa sẵn sàng.");
  }
  assertPermission(
    actor,
    PERMISSIONS.PROJECT_DELETE,
    "Bạn không có quyền xóa vĩnh viễn dự án.",
  );
  normalizedActor(actor, { manager: true });
  if (String(confirmation || "").trim().normalize("NFC") !== PERMANENT_DELETE_CONFIRMATION) {
    fail("invalid-argument", "Nội dung xác nhận xóa vĩnh viễn không hợp lệ.");
  }
  const projectIds = normalizePermanentDeleteProjectIds(rawProjectIds);
  const projectIdSet = new Set(projectIds);
  const stateSnapshot = await db.doc(APP_STATE_PATH).get();
  const state = validateStateSnapshot(stateSnapshot);
  const activeIds = state.projects
    .map(project => String(project?.id ?? "").trim().normalize("NFC"))
    .filter(projectId => projectIdSet.has(projectId));
  if (activeIds.length) {
    fail(
      "failed-precondition",
      "Không thể xóa vĩnh viễn dự án đang hoạt động.",
      { projectIds: activeIds },
    );
  }

  const tombstoneRefs = projectIds.map(projectId => db.collection(DELETED_PROJECTS_COLLECTION)
    .doc(tombstoneIdForProject(projectId)));
  const receiptRefs = projectIds.map(projectId => permanentDeletionReceiptRef(db, projectId));
  const [tombstoneSnapshots, receiptSnapshots] = await Promise.all([
    Promise.all(tombstoneRefs.map(reference => reference.get())),
    Promise.all(receiptRefs.map(reference => reference.get())),
  ]);
  const missingIds = projectIds.filter((projectId, index) => {
    const snapshot = tombstoneSnapshots[index];
    if (snapshot.exists) {
      return String(snapshot.data()?.projectId || "").normalize("NFC") !== projectId;
    }
    const receipt = receiptSnapshots[index];
    return !receipt.exists || receipt.data()?.projectRef !== projectReferenceHash(projectId);
  });
  if (missingIds.length) {
    fail("not-found", "Một hoặc nhiều dự án không còn trong danh sách đã xóa.", {
      projectIds: missingIds,
    });
  }

  const pendingIndexes = projectIds
    .map((_projectId, index) => index)
    .filter(index => tombstoneSnapshots[index].exists);
  if (!pendingIndexes.length) {
    return {
      ok: true,
      projectIds,
      deletedProjects: projectIds.length,
      deletedDatabaseRoots: 0,
      deletedStorageFiles: 0,
      alreadyDeleted: true,
    };
  }

  const pendingProjectIds = pendingIndexes.map(index => projectIds[index]);
  const pendingTombstoneRefs = pendingIndexes.map(index => tombstoneRefs[index]);
  const pendingTombstoneSnapshots = pendingIndexes.map(index => tombstoneSnapshots[index]);
  const deletionPlans = await preparePermanentDeletionPlans({
    db,
    projectIds: pendingProjectIds,
    tombstoneRefs: pendingTombstoneRefs,
    snapshots: pendingTombstoneSnapshots,
    now: new Date(),
  });
  const dataReferences = [...new Map(deletionPlans
    .flatMap(plan => plan.paths)
    .map(path => [path, db.doc(path)]))
    .values()];

  const storageFiles = await collectProjectStorageFiles(
    bucket,
    new Set(pendingProjectIds),
    deletionPlans.flatMap(plan => plan.storagePaths),
  );
  await recursivelyDeleteReferences(db, dataReferences);
  const deleteChunks = chunks(storageFiles, 25);
  for (const chunk of deleteChunks) {
    await Promise.all(chunk.map(file => file.delete({ ignoreNotFound: true })));
  }

  const tombstoneBatch = db.batch();
  pendingIndexes.forEach((projectIndex, pendingIndex) => {
    const projectId = projectIds[projectIndex];
    tombstoneBatch.set(receiptRefs[projectIndex], {
      schemaVersion: 1,
      projectRef: projectReferenceHash(projectId),
      completedAt: new Date(),
      deletedDatabaseRoots: deletionPlans[pendingIndex].paths.length,
      deletedStorageFiles: storageFiles.filter(file => (
        storageFileBelongsToProjects(file, new Set([projectId]))
      )).length,
    }, { merge: false });
    tombstoneBatch.delete(tombstoneRefs[projectIndex]);
  });
  await tombstoneBatch.commit();
  return {
    ok: true,
    projectIds,
    deletedProjects: projectIds.length,
    deletedDatabaseRoots: dataReferences.length,
    deletedStorageFiles: storageFiles.length,
  };
}

module.exports = {
  ACTIVE_PROJECTS_COLLECTION,
  APP_STATE_PATH,
  DELETED_PROJECTS_COLLECTION,
  MAX_PERMANENT_DELETE_PROJECTS,
  PERMANENT_DELETION_RECEIPTS_COLLECTION,
  PERMANENT_DELETE_CONFIRMATION,
  PROJECT_DATA_COLLECTIONS,
  activeProjectRef,
  assertProjectIdAvailable,
  assertProjectActive,
  buildActiveProjectMarker,
  buildTombstone,
  decodeCursor,
  deleteProjectWithHistory,
  encodeCursor,
  listDeletedProjects,
  permanentlyDeleteProjects,
  normalizeProjectId,
  isValidActiveProjectMarker,
  projectMarkerIdForProject,
  serializeTombstone,
  tombstoneIdForProject,
};
