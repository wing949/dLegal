"use strict";

const { fail } = require("./errors");
const { PERMISSIONS, assertPermission } = require("./permissions");

const APP_STATE_PATH = "dlegal/app_state";
const ACTIVE_PROJECTS_COLLECTION = "dlegal_active_projects";
const DELETED_PROJECTS_COLLECTION = "dlegal_deleted_projects";
const MAX_PROJECT_ID_LENGTH = 120;
const MAX_PAGE_SIZE = 100;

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
    fail("permission-denied", "Chỉ Owner/Admin được xóa dự án.");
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
    name: text(project?.name, 300) || "Dự án không có tên",
    investor: text(project?.investor || project?.owner, 300),
    province: text(project?.province || project?.location, 120),
    industrialPark: text(project?.industrialPark, 300),
    scaleDescription: text(project?.scaleDescription, 500),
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
  const markerRef = activeProjectRef(db, normalizedId);
  const stateRef = db.doc(APP_STATE_PATH);
  const read = reference => transaction ? transaction.get(reference) : reference.get();
  const tombstoneSnapshot = await read(tombstoneRef);
  const markerSnapshot = await read(markerRef);
  const stateSnapshot = await read(stateRef);
  if (tombstoneSnapshot.exists) {
    fail(
      "failed-precondition",
      "Mã dự án đã thuộc một dự án bị xóa và không được phép tái sử dụng.",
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
    name: String(value.name || ""),
    investor: String(value.investor || ""),
    province: String(value.province || ""),
    industrialPark: String(value.industrialPark || ""),
    scaleDescription: String(value.scaleDescription || ""),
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
  normalizedActor(actor);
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

module.exports = {
  ACTIVE_PROJECTS_COLLECTION,
  APP_STATE_PATH,
  DELETED_PROJECTS_COLLECTION,
  activeProjectRef,
  assertProjectIdAvailable,
  assertProjectActive,
  buildActiveProjectMarker,
  buildTombstone,
  decodeCursor,
  deleteProjectWithHistory,
  encodeCursor,
  listDeletedProjects,
  normalizeProjectId,
  isValidActiveProjectMarker,
  projectMarkerIdForProject,
  serializeTombstone,
  tombstoneIdForProject,
};
