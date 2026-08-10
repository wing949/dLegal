"use strict";

const { fail } = require("./errors");
const { PERMISSIONS, assertPermission, hasPermission } = require("./permissions");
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
const MAX_COMMENT_LENGTH = 2000;
const DEFAULT_PROJECT_WORKFLOW_STEP_IDS = Object.freeze([1, 2, 3, 4, 5, 6, 7, 8]);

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

function normalizeProjectWorkflowStepIds(value) {
  if (value === undefined) return [...DEFAULT_PROJECT_WORKFLOW_STEP_IDS];
  if (!Array.isArray(value) || value.length < 1 || value.length > DEFAULT_PROJECT_WORKFLOW_STEP_IDS.length) {
    fail("invalid-argument", "Lộ trình dự án phải có từ 1 đến 8 bước thủ tục.");
  }
  const normalized = value.map(Number);
  if (
    normalized.some(stepId => !Number.isInteger(stepId) || !DEFAULT_PROJECT_WORKFLOW_STEP_IDS.includes(stepId)) ||
    new Set(normalized).size !== normalized.length
  ) {
    fail("invalid-argument", "Lộ trình dự án chứa bước thủ tục không hợp lệ hoặc bị trùng.");
  }
  return normalized.sort((left, right) => left - right);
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
    project.workflowStepIds = normalizeProjectWorkflowStepIds(project.workflowStepIds);
  });
  return { projects: cloned, ids };
}

function assertEditor(actor) {
  const uid = String(actor?.uid || "").trim();
  if (!uid) fail("permission-denied", "Tài khoản không có quyền cập nhật dự án.");
  assertPermission(
    actor,
    PERMISSIONS.PROJECT_UPDATE,
    "Tài khoản không có quyền cập nhật dự án.",
  );
  return { ...actor, uid, role: String(actor?.role || "").trim() };
}

function normalizeActor(actor) {
  const uid = String(actor?.uid || "").trim();
  if (!uid) fail("permission-denied", "Tài khoản không có quyền cập nhật dự án.");
  return { ...actor, uid, role: String(actor?.role || "").trim() };
}

function currentState(snapshot) {
  if (!snapshot.exists) return { schemaVersion: 1, projects: [], revision: 0 };
  const data = snapshot.data() || {};
  if (!Array.isArray(data.projects) || !Number.isInteger(data.revision) || data.revision < 0) {
    fail("failed-precondition", "Dữ liệu dự án hiện tại không hợp lệ.");
  }
  return data;
}

function normalizeProjectCommentInput(value) {
  if (value === null) return null;
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail("invalid-argument", "Comment đầu việc không hợp lệ.");
  }
  const unsupportedFields = Object.keys(value).filter(key => !["text", "done"].includes(key));
  if (unsupportedFields.length) {
    fail("invalid-argument", "Comment đầu việc chứa trường không được hỗ trợ.");
  }
  const text = String(value.text || "").trim().normalize("NFC");
  if (!text || text.length > MAX_COMMENT_LENGTH || /\u0000/.test(text)) {
    fail(
      "invalid-argument",
      `Comment đầu việc phải có từ 1 đến ${MAX_COMMENT_LENGTH} ký tự.`,
    );
  }
  if (typeof value.done !== "boolean") {
    fail("invalid-argument", "Trạng thái Comment đầu việc không hợp lệ.");
  }
  return { text, done: value.done };
}

function normalizeProjectCommentIterationId(value) {
  if (value === undefined || value === null || value === "initial" || value === "original") {
    return null;
  }
  if (typeof value !== "string") {
    fail("invalid-argument", "Mã lần xử lý Comment không hợp lệ.");
  }
  const match = value.match(/^amendment_([1-9]\d*)$/);
  const sequence = match ? Number(match[1]) : NaN;
  if (!Number.isSafeInteger(sequence) || sequence > 1000000) {
    fail("invalid-argument", "Mã lần xử lý Comment không hợp lệ.");
  }
  return value;
}

async function saveProjectComment({ db, actor, input, now = new Date() }) {
  if (!db?.runTransaction || !db?.doc) {
    fail("failed-precondition", "Firestore chưa sẵn sàng.");
  }
  const normalizedActor = assertEditor(actor);
  const projectId = normalizeProjectId(input?.projectId);
  const stepId = input?.stepId;
  const itemIndex = input?.itemIndex;
  if (!Number.isInteger(stepId) || stepId < 1 || stepId > 1000) {
    fail("invalid-argument", "Mã thủ tục của Comment không hợp lệ.");
  }
  if (!Number.isInteger(itemIndex) || itemIndex < 0 || itemIndex > 5000) {
    fail("invalid-argument", "Vị trí đầu việc của Comment không hợp lệ.");
  }
  const iterationId = normalizeProjectCommentIterationId(input?.iterationId);
  const comment = normalizeProjectCommentInput(input?.comment);
  const stateRef = db.doc(APP_STATE_PATH);

  return db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(stateRef);
    const state = currentState(snapshot);
    const normalized = normalizeProjects(state.projects);
    const project = normalized.projects.find(
      item => normalizeProjectId(item?.id) === projectId,
    );
    if (!project) {
      fail("not-found", "Dự án không còn tồn tại.");
    }
    if (iterationId) {
      const iterations = project[`step_${stepId}_iterations`];
      if (!Array.isArray(iterations) || !iterations.includes(iterationId)) {
        fail("failed-precondition", "Lần điều chỉnh của Comment không tồn tại trong dự án.");
      }
    }

    const stepKey = iterationId ? `${stepId}__${iterationId}` : String(stepId);
    const itemKey = String(itemIndex);
    const existing = project.itemComments?.[stepKey]?.[itemKey] || null;
    if (
      (comment === null && existing === null) ||
      (
        comment !== null &&
        existing?.text === comment.text &&
        existing?.done === comment.done
      )
    ) {
      return { ok: true, revision: state.revision, comment };
    }

    const itemComments = cloneSafeJson(project.itemComments || {});
    if (comment === null) {
      if (itemComments[stepKey]) {
        delete itemComments[stepKey][itemKey];
        if (Object.keys(itemComments[stepKey]).length === 0) delete itemComments[stepKey];
      }
    } else {
      itemComments[stepKey] = {
        ...(itemComments[stepKey] || {}),
        [itemKey]: comment,
      };
    }
    project.itemComments = itemComments;

    const nextProjects = normalizeProjects(normalized.projects).projects;
    const nextRevision = state.revision + 1;
    transaction.set(stateRef, {
      schemaVersion: 1,
      projects: nextProjects,
      revision: nextRevision,
      updatedAt: now,
      updatedBy: normalizedActor.uid,
    }, { merge: false });
    return { ok: true, revision: nextRevision, comment };
  });
}

async function saveProjectsAggregate({ db, actor, projects, expectedRevision, now = new Date() }) {
  if (!db?.runTransaction || !db?.doc || !db?.collection) {
    fail("failed-precondition", "Firestore chưa sẵn sàng.");
  }
  const normalizedActor = normalizeActor(actor);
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
    const normalizedPreviousProjects = normalizeProjects(state.projects).projects;
    const previousIds = new Set(normalizedPreviousProjects.map(project => normalizeProjectId(project?.id)));
    const removedIds = [...previousIds].filter(projectId => !normalized.ids.has(projectId));
    if (removedIds.length) {
      fail(
        "failed-precondition",
        "Không được xóa dự án qua thao tác lưu chung. Hãy dùng chức năng xóa có lưu lịch sử.",
        { projectIds: removedIds.slice(0, 10) },
      );
    }

    const newIds = [...normalized.ids].filter(projectId => !previousIds.has(projectId));
    const nextById = new Map(
      normalized.projects.map(project => [normalizeProjectId(project?.id), project]),
    );
    const changedExistingIds = normalizedPreviousProjects
      .map(project => normalizeProjectId(project?.id))
      .filter(projectId => (
        JSON.stringify(normalizedPreviousProjects.find(project => normalizeProjectId(project?.id) === projectId)) !==
        JSON.stringify(nextById.get(projectId))
      ));
    if (changedExistingIds.length) {
      assertPermission(
        actor,
        PERMISSIONS.PROJECT_UPDATE,
        "Tài khoản không có quyền cập nhật dự án.",
      );
    }
    if (newIds.length) {
      assertPermission(
        actor,
        PERMISSIONS.PROJECT_CREATE,
        "Tài khoản không có quyền tạo dự án.",
      );
    }
    if (!changedExistingIds.length && !newIds.length) {
      if (
        !hasPermission(actor, PERMISSIONS.PROJECT_CREATE) &&
        !hasPermission(actor, PERMISSIONS.PROJECT_UPDATE)
      ) {
        fail("permission-denied", "Tài khoản không có quyền lưu dữ liệu dự án.");
      }
    }
    const markerPlans = [];
    for (const projectId of newIds) {
      const tombstoneRef = db.collection(DELETED_PROJECTS_COLLECTION)
        .doc(tombstoneIdForProject(projectId));
      const markerRef = db.collection(ACTIVE_PROJECTS_COLLECTION)
        .doc(projectMarkerIdForProject(projectId));
      const [tombstoneSnapshot, markerSnapshot] = await Promise.all([
        transaction.get(tombstoneRef),
        transaction.get(markerRef),
      ]);
      if (tombstoneSnapshot.exists) {
        fail(
          "failed-precondition",
          "Mã dự án đã thuộc một dự án bị xóa và không được phép tái sử dụng.",
          { projectId },
        );
      }
      if (markerSnapshot.exists) {
        fail(
          "failed-precondition",
          "Mã dự án đang có marker hoạt động và chưa thể tái sử dụng.",
          { projectId },
        );
      }
      markerPlans.push({ markerRef, projectId });
    }

    const existingActiveIds = normalized.projects
      .map(p => normalizeProjectId(p?.id))
      .filter(id => Boolean(id) && !newIds.includes(id));
    for (const projectId of existingActiveIds) {
      const markerRef = db.collection(ACTIVE_PROJECTS_COLLECTION)
        .doc(projectMarkerIdForProject(projectId));
      const markerSnapshot = await transaction.get(markerRef);
      if (!markerSnapshot.exists) {
        markerPlans.push({ markerRef, projectId });
      }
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

async function ensureActiveProjectMarker({ db, actor, projectId, now = new Date() }) {
  if (!db?.runTransaction || !db?.doc || !db?.collection) {
    fail("failed-precondition", "Firestore chưa sẵn sàng.");
  }
  const normalizedActor = normalizeActor(actor);
  if (
    !hasPermission(normalizedActor, PERMISSIONS.PROJECT_CREATE) &&
    !hasPermission(normalizedActor, PERMISSIONS.PROJECT_UPDATE) &&
    !hasPermission(normalizedActor, PERMISSIONS.WORK_ITEM_ASSIGN) &&
    !hasPermission(normalizedActor, PERMISSIONS.WORK_ITEM_CHECK_IN)
  ) {
    fail("permission-denied", "Tài khoản không có quyền khởi tạo marker dự án.");
  }
  const normalizedProjectId = normalizeProjectId(projectId);
  const stateRef = db.doc(APP_STATE_PATH);
  const markerRef = db.collection(ACTIVE_PROJECTS_COLLECTION)
    .doc(projectMarkerIdForProject(normalizedProjectId));
  const tombstoneRef = db.collection(DELETED_PROJECTS_COLLECTION)
    .doc(tombstoneIdForProject(normalizedProjectId));

  return db.runTransaction(async (transaction) => {
    const [stateSnapshot, markerSnapshot, tombstoneSnapshot] = await Promise.all([
      transaction.get(stateRef),
      transaction.get(markerRef),
      transaction.get(tombstoneRef),
    ]);
    const state = currentState(stateSnapshot);
    const normalized = normalizeProjects(state.projects);
    const existsInActiveAggregate = normalized.projects.some(
      project => normalizeProjectId(project?.id) === normalizedProjectId,
    );
    if (!existsInActiveAggregate || tombstoneSnapshot.exists) {
      fail("not-found", "Dự án không còn tồn tại hoặc đã bị xóa.");
    }
    if (markerSnapshot.exists) {
      const marker = markerSnapshot.data() || {};
      if (marker.projectId !== normalizedProjectId || marker.status !== "active") {
        fail("failed-precondition", "Marker hoạt động của dự án không hợp lệ.");
      }
      return { ok: true, created: false, projectId: normalizedProjectId };
    }

    transaction.create(markerRef, buildActiveProjectMarker({
      projectId: normalizedProjectId,
      actorUid: normalizedActor.uid,
      activatedAt: now,
      sourceStateRevision: state.revision,
    }));
    return { ok: true, created: true, projectId: normalizedProjectId };
  });
}

module.exports = {
  DEFAULT_PROJECT_WORKFLOW_STEP_IDS,
  MAX_AGGREGATE_BYTES,
  MAX_COMMENT_LENGTH,
  MAX_PROJECTS,
  cloneSafeJson,
  normalizeExpectedRevision,
  normalizeProjectCommentInput,
  normalizeProjectWorkflowStepIds,
  normalizeProjects,
  ensureActiveProjectMarker,
  saveProjectComment,
  saveProjectsAggregate,
};
