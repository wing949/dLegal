"use strict";

const { fail } = require("./errors");
const {
  ACTIVE_PROJECTS_COLLECTION,
  APP_STATE_PATH,
  DELETED_PROJECTS_COLLECTION,
  buildActiveProjectMarker,
  normalizeProjectId,
  projectMarkerIdForProject,
  tombstoneIdForProject,
} = require("./deleted-projects");

const MAX_PROJECTS = 200;
const MAX_AGGREGATE_BYTES = 450 * 1024;
const MAX_TREE_DEPTH = 12;
const MAX_TREE_NODES = 20000;

function normalizeExpectedRevision(value) {
  if (!Number.isInteger(value) || value < 0 || value > 1000000) {
    fail("invalid-argument", "Revision dữ liệu dự án không hợp lệ.");
  }
  return value;
}

function cloneSafeJson(value) {
  let visited = 0;
  function visit(current, depth) {
    visited += 1;
    if (visited > MAX_TREE_NODES || depth > MAX_TREE_DEPTH) {
      fail("invalid-argument", "Dữ liệu dự án vượt quá độ phức tạp cho phép.");
    }
    if (current === null || typeof current === "boolean") return current;
    if (typeof current === "number") {
      if (!Number.isFinite(current)) fail("invalid-argument", "Dữ liệu dự án chứa số không hợp lệ.");
      return current;
    }
    if (typeof current === "string") {
      if (current.length > 20000 || /\u0000/.test(current)) {
        fail("invalid-argument", "Dữ liệu dự án chứa nội dung không hợp lệ.");
      }
      return current.normalize("NFC");
    }
    if (Array.isArray(current)) {
      if (current.length > 5000) fail("invalid-argument", "Danh sách trong dự án quá dài.");
      return current.map(item => visit(item, depth + 1));
    }
    if (!current || typeof current !== "object" || Object.getPrototypeOf(current) !== Object.prototype) {
      fail("invalid-argument", "Dữ liệu dự án phải là JSON thuần.");
    }
    const result = {};
    for (const [key, item] of Object.entries(current)) {
      if (
        !key || key.length > 120 || /[\u0000-\u001F\u007F]/.test(key) ||
        ["__proto__", "prototype", "constructor"].includes(key)
      ) {
        fail("invalid-argument", "Dữ liệu dự án chứa tên trường không hợp lệ.");
      }
      result[key] = visit(item, depth + 1);
    }
    return result;
  }
  return visit(value, 0);
}

function normalizeProjects(value) {
  if (!Array.isArray(value) || value.length > MAX_PROJECTS) {
    fail("invalid-argument", `Danh sách dự án phải có tối đa ${MAX_PROJECTS} bản ghi.`);
  }
  const cloned = cloneSafeJson(value);
  if (Buffer.byteLength(JSON.stringify(cloned), "utf8") > MAX_AGGREGATE_BYTES) {
    fail("payload-too-large", "Dữ liệu dự án vượt quá giới hạn cho phép.");
  }
  const ids = new Set();
  cloned.forEach((project) => {
    if (!project || typeof project !== "object" || Array.isArray(project)) {
      fail("invalid-argument", "Mỗi dự án phải là một JSON object.");
    }
    const id = normalizeProjectId(project.id);
    if (ids.has(id)) fail("invalid-argument", "Danh sách dự án chứa mã bị trùng.", { projectId: id });
    ids.add(id);
    project.id = Number.isSafeInteger(project.id) && project.id >= 1 ? project.id : id;
  });
  return { projects: cloned, ids };
}

function assertEditor(actor) {
  const uid = String(actor?.uid || "").trim();
  const role = String(actor?.role || "").trim();
  if (!uid || !["owner", "admin", "editor"].includes(role)) {
    fail("permission-denied", "Tài khoản không có quyền cập nhật dự án.");
  }
  return { uid, role };
}

function currentState(snapshot) {
  if (!snapshot.exists) return { schemaVersion: 1, projects: [], revision: 0 };
  const data = snapshot.data() || {};
  if (!Array.isArray(data.projects) || !Number.isInteger(data.revision) || data.revision < 0) {
    fail("failed-precondition", "Dữ liệu dự án hiện tại không hợp lệ.");
  }
  return data;
}

async function saveProjectsAggregate({ db, actor, projects, expectedRevision, now = new Date() }) {
  if (!db?.runTransaction || !db?.doc || !db?.collection) {
    fail("failed-precondition", "Firestore chưa sẵn sàng.");
  }
  const normalizedActor = assertEditor(actor);
  const revision = normalizeExpectedRevision(expectedRevision);
  const normalized = normalizeProjects(projects);
  const stateRef = db.doc(APP_STATE_PATH);

  return db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(stateRef);
    const state = currentState(snapshot);
    if (state.revision !== revision) {
      fail("failed-precondition", "Dữ liệu dự án đã thay đổi trên thiết bị khác.", {
        expectedRevision: revision,
        actualRevision: state.revision,
      });
    }
    const previousIds = new Set(state.projects.map(project => normalizeProjectId(project?.id)));
    const removedIds = [...previousIds].filter(projectId => !normalized.ids.has(projectId));
    if (removedIds.length) {
      fail(
        "failed-precondition",
        "Không được xóa dự án qua thao tác lưu chung. Hãy dùng chức năng xóa có lưu lịch sử.",
        { projectIds: removedIds.slice(0, 10) },
      );
    }

    const newIds = [...normalized.ids].filter(projectId => !previousIds.has(projectId));
    const markerPlans = [];
    for (const projectId of newIds) {
      const tombstoneRef = db.collection(DELETED_PROJECTS_COLLECTION)
        .doc(tombstoneIdForProject(projectId));
      const tombstoneSnapshot = await transaction.get(tombstoneRef);
      if (tombstoneSnapshot.exists) {
        fail(
          "failed-precondition",
          "Mã dự án đã thuộc một dự án bị xóa và không được phép tái sử dụng.",
          { projectId },
        );
      }
      const markerRef = db.collection(ACTIVE_PROJECTS_COLLECTION)
        .doc(projectMarkerIdForProject(projectId));
      const markerSnapshot = await transaction.get(markerRef);
      if (markerSnapshot.exists) {
        fail(
          "failed-precondition",
          "Mã dự án đang có marker hoạt động và chưa thể tái sử dụng.",
          { projectId },
        );
      }
      markerPlans.push({ markerRef, projectId });
    }

    const nextRevision = state.revision + 1;
    transaction.set(stateRef, {
      schemaVersion: 1,
      projects: normalized.projects,
      revision: nextRevision,
      updatedAt: now,
    }, { merge: false });
    for (const { markerRef, projectId } of markerPlans) {
      transaction.create(markerRef, buildActiveProjectMarker({
        projectId,
        actorUid: normalizedActor.uid,
        activatedAt: now,
        sourceStateRevision: nextRevision,
      }));
    }
    return { ok: true, revision: nextRevision };
  });
}

module.exports = {
  MAX_AGGREGATE_BYTES,
  MAX_PROJECTS,
  cloneSafeJson,
  normalizeExpectedRevision,
  normalizeProjects,
  saveProjectsAggregate,
};
