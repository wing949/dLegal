"use strict";

const { Timestamp } = require("firebase-admin/firestore");
const { fail } = require("./errors");
const { COLLECTIONS } = require("./constants");
const { PERMISSIONS, hasPermission, loadRolePolicy } = require("./permissions");
const { hasProjectRolePermission } = require("./governance");
const { APP_STATE_PATH, projectMarkerIdForProject } = require("./deleted-projects");
const { DEFAULT_PROJECT_WORKFLOW_STEP_IDS } = require("./projects");
const { isDualWriteEnabled, projectDocumentPath } = require("./project-data-split");
const {
  DOWNLOAD_TTL_MS,
  encodeRfc5987,
  hasPersistentDownloadToken,
  safeDownloadName,
  storagePreconditions,
} = require("./project-files");
const { mirrorProjectResultMutation } = require("./project-data-split");

const ACCEPTANCE_RESULT_COLLECTION = "dlegal_project_acceptance_results";
const ACCEPTANCE_RESULT_ITEM_IDS = Object.freeze([
  "acceptance-completion",
  "acceptance-fire-safety",
  "acceptance-environment-trial",
]);
const PROCEDURE_RESULT_ITEM_PATTERN = /^procedure-([1-9][0-9]{0,5})-(initial|original|amendment_[1-9][0-9]{0,5})$/;
const UPLOAD_URL_TTL_MS = 10 * 60 * 1000;
const MAX_FILE_BYTES = 50 * 1024 * 1024;
const PATH_ID_PATTERN = /^[A-Za-z0-9._%~-]+$/;
const GENERATION_PATTERN = /^[1-9][0-9]{0,39}$/;
const MD5_PATTERN = /^[A-Za-z0-9+/]{22}==$/;
const ALLOWED_CONTENT_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "image/png",
  "image/jpeg",
  "text/plain",
]);
const STORAGE_CLEANUP_MAX_ATTEMPTS = 3;
const STORAGE_CLEANUP_RETRY_DELAY_MS = 50;

function isRetryableStorageCleanupError(error) {
  const code = Number(error?.code || error?.response?.statusCode);
  if ([408, 429, 500, 502, 503, 504].includes(code)) return true;
  return ["ETIMEDOUT", "ECONNRESET", "EAI_AGAIN"].includes(String(error?.code || "").toUpperCase());
}

function delayStorageCleanupRetry() {
  return new Promise(resolve => setTimeout(resolve, STORAGE_CLEANUP_RETRY_DELAY_MS));
}

function text(value, label, maximum, { required = false, url = false } = {}) {
  const normalized = String(value || "").trim().normalize("NFC");
  if ((required && !normalized) || normalized.length > maximum || /[\u0000-\u001F\u007F]/.test(normalized)) {
    fail("invalid-argument", `${label} không hợp lệ.`);
  }
  if (url && normalized) {
    let parsed;
    try { parsed = new URL(normalized); } catch { fail("invalid-argument", `${label} không hợp lệ.`); }
    if (parsed.protocol !== "https:" || !/(^|\.)sharepoint\.com$/i.test(parsed.hostname)) {
      fail("invalid-argument", `${label} phải là liên kết SharePoint HTTPS hợp lệ.`);
    }
  }
  return normalized;
}

function pathId(value, label) {
  const normalized = text(value, label, 180, { required: true });
  if (!PATH_ID_PATTERN.test(normalized) || normalized === "." || normalized === ".." || /%(?![0-9A-Fa-f]{2})/.test(normalized)) {
    fail("invalid-argument", `${label} không hợp lệ.`);
  }
  return normalized;
}

function projectId(value) {
  const normalized = text(value, "Mã dự án", 120, { required: true });
  if (/[\\/]/.test(normalized)) fail("invalid-argument", "Mã dự án không hợp lệ.");
  return normalized;
}

function acceptanceItemId(value) {
  const normalized = String(value || "").trim();
  if (!ACCEPTANCE_RESULT_ITEM_IDS.includes(normalized) && !PROCEDURE_RESULT_ITEM_PATTERN.test(normalized)) {
    fail("invalid-argument", "Hạng mục kết quả thủ tục không hợp lệ.");
  }
  return normalized.endsWith("-original") ? `${normalized.slice(0, -9)}-initial` : normalized;
}

function logicalResultItemId(value) {
  const normalized = String(value || "").trim();
  return normalized.endsWith("-original") ? `${normalized.slice(0, -9)}-initial` : normalized;
}

function legacyBaseResultItemId(value) {
  const normalized = String(value || "").trim();
  return normalized.endsWith("-initial") && parseProcedureResultItemId(normalized)
    ? `${normalized.slice(0, -8)}-original`
    : "";
}

function isSupportedResultItemId(value) {
  const normalized = String(value || "").trim();
  return ACCEPTANCE_RESULT_ITEM_IDS.includes(normalized) || PROCEDURE_RESULT_ITEM_PATTERN.test(normalized);
}

function parseProcedureResultItemId(value) {
  const match = String(value || "").trim().match(PROCEDURE_RESULT_ITEM_PATTERN);
  if (!match) return null;
  return { stepId: Number(match[1]), iterationId: match[2] === "original" ? "initial" : match[2] };
}

function normalizeProcedureResultIterationInput(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    fail("invalid-argument", "Yêu cầu thêm đợt điều chỉnh không hợp lệ.");
  }
  const allowed = new Set(["projectId", "stepId"]);
  if (Object.keys(input).some(key => !allowed.has(key))) {
    fail("invalid-argument", "Yêu cầu thêm đợt điều chỉnh chứa trường không được hỗ trợ.");
  }
  const stepId = Number(input.stepId);
  if (!Number.isInteger(stepId) || stepId < 1 || stepId > 999999) {
    fail("invalid-argument", "Mã thủ tục không hợp lệ.");
  }
  return { projectId: projectId(input.projectId), stepId };
}

function normalizeProcedureResultIterationRemovalInput(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    fail("invalid-argument", "Yêu cầu xóa đợt điều chỉnh không hợp lệ.");
  }
  const allowed = new Set(["projectId", "stepId", "iterationId"]);
  if (Object.keys(input).some(key => !allowed.has(key))) {
    fail("invalid-argument", "Yêu cầu xóa đợt điều chỉnh chứa trường không được hỗ trợ.");
  }
  const stepId = Number(input.stepId);
  if (!Number.isInteger(stepId) || stepId < 1 || stepId > 999999) {
    fail("invalid-argument", "Mã thủ tục không hợp lệ.");
  }
  const iterationId = String(input.iterationId || "").trim();
  if (!/^amendment_[1-9][0-9]{0,5}$/.test(iterationId)) {
    fail("invalid-argument", "Chỉ được xóa đợt điều chỉnh hợp lệ.");
  }
  return { projectId: projectId(input.projectId), stepId, iterationId };
}

function normalizeStoredProcedureIterations(value) {
  const seen = new Set();
  const amendments = [];
  (Array.isArray(value) ? value : []).forEach(candidate => {
    const iterationId = String(candidate || "").trim();
    if (!iterationId || iterationId === "initial" || iterationId === "original" || seen.has(iterationId)) return;
    if (!/^amendment_[1-9][0-9]{0,5}$/.test(iterationId)) return;
    seen.add(iterationId);
    amendments.push(iterationId);
  });
  return ["initial", ...amendments];
}

function nextProcedureAmendmentSequence(project, stepId, iterations) {
  const storedSequence = Number(project?.[`step_${stepId}_iteration_sequence`]);
  const lastStoredSequence = Number.isInteger(storedSequence) && storedSequence > 0
    ? storedSequence
    : 0;
  const lastExistingSequence = iterations.reduce((maximum, iterationId) => {
    const match = iterationId.match(/^amendment_([1-9][0-9]{0,5})$/);
    return match ? Math.max(maximum, Number(match[1])) : maximum;
  }, 0);
  const next = Math.max(lastStoredSequence, lastExistingSequence) + 1;
  if (next > 999999) fail("failed-precondition", "Đã đạt số lượng đợt điều chỉnh tối đa cho thủ tục này.");
  return next;
}

function retainedProjectFromState(data, normalizedProjectId) {
  const retainedProjects = Array.isArray(data?.projects) ? data.projects : [];
  return retainedProjects.find(project => String(project?.id ?? "").trim() === normalizedProjectId) || null;
}

function projectHasProcedureResultSlot(project, itemId) {
  const parsed = parseProcedureResultItemId(itemId);
  if (!parsed || !project) return false;
  const workflowStepIds = Array.isArray(project.workflowStepIds) && project.workflowStepIds.length
    ? project.workflowStepIds
    : DEFAULT_PROJECT_WORKFLOW_STEP_IDS;
  if (!workflowStepIds.some(value => Number(value) === parsed.stepId)) return false;
  if (parsed.iterationId === "initial") return true;
  const iterations = Array.isArray(project[`step_${parsed.stepId}_iterations`])
    ? project[`step_${parsed.stepId}_iterations`]
    : [];
  return iterations.some(value => String(value || "").trim() === parsed.iterationId);
}

function assertResultItemAvailable(project, itemId, { allowExisting = false } = {}) {
  if (ACCEPTANCE_RESULT_ITEM_IDS.includes(itemId) || projectHasProcedureResultSlot(project, itemId) || allowExisting) return;
  fail("failed-precondition", "Thủ tục hoặc lần xử lý của kết quả không thuộc dự án hiện tại.");
}

async function assertProjectRetained({ db, rawProjectId }) {
  if (!db?.doc) fail("failed-precondition", "Firestore chưa sẵn sàng.");
  const normalizedProjectId = projectId(rawProjectId);
  const snapshot = await db.doc(APP_STATE_PATH).get();
  const project = snapshot.exists ? retainedProjectFromState(snapshot.data(), normalizedProjectId) : null;
  if (!project) {
    fail("failed-precondition", "Dự án không còn tồn tại; không thể truy cập kết quả thủ tục.", {
      projectId: normalizedProjectId,
    });
  }
  return { projectId: normalizedProjectId, project };
}

function acceptanceResultId(rawProjectId, rawItemId) {
  return `${encodeURIComponent(projectId(rawProjectId))}__${acceptanceItemId(rawItemId)}`;
}

function expectedAcceptanceResultStoragePath(rawProjectId, rawItemId, rawFileId) {
  return `private/projects/${projectId(rawProjectId)}/acceptance-results/${acceptanceItemId(rawItemId)}/${pathId(rawFileId, "Mã tệp")}`;
}

function expectedStoredAcceptanceResultPath(rawProjectId, storedItemId, rawFileId) {
  const normalizedItemId = String(storedItemId || "").trim();
  if (!isSupportedResultItemId(normalizedItemId)) fail("invalid-argument", "Hạng mục kết quả thủ tục không hợp lệ.");
  return `private/projects/${projectId(rawProjectId)}/acceptance-results/${normalizedItemId}/${pathId(rawFileId, "Mã tệp")}`;
}

function acceptedStoredAcceptanceResultPaths(rawProjectId, storedItemId, rawFileId) {
  const normalizedItemId = String(storedItemId || "").trim();
  const paths = [expectedStoredAcceptanceResultPath(rawProjectId, normalizedItemId, rawFileId)];
  if (logicalResultItemId(normalizedItemId).endsWith("-initial")) {
    const originalItemId = `${logicalResultItemId(normalizedItemId).slice(0, -8)}-original`;
    paths.push(expectedStoredAcceptanceResultPath(rawProjectId, originalItemId, rawFileId));
  }
  return paths;
}

function normalizeFileDescriptor(value, rawProjectId, rawItemId) {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("invalid-argument", "Tệp kết quả không hợp lệ.");
  const id = pathId(value.id, "Mã tệp");
  const contentType = text(value.contentType, "Định dạng tệp", 160, { required: true }).toLowerCase();
  const size = Number(value.size);
  const generation = String(value.generation || "").trim();
  const md5Hash = String(value.md5Hash || "").trim();
  if (!ALLOWED_CONTENT_TYPES.has(contentType) || !Number.isSafeInteger(size) || size < 1 || size > MAX_FILE_BYTES || !GENERATION_PATTERN.test(generation) || !MD5_PATTERN.test(md5Hash)) {
    fail("invalid-argument", "Tệp kết quả không hợp lệ.");
  }
  const expectedPath = expectedAcceptanceResultStoragePath(rawProjectId, rawItemId, id);
  const legacyBasePath = String(rawItemId || "").endsWith("-initial")
    ? expectedStoredAcceptanceResultPath(rawProjectId, `${String(rawItemId).slice(0, -8)}-original`, id)
    : "";
  const storagePath = String(value.storagePath || "");
  if (storagePath !== expectedPath && storagePath !== legacyBasePath) fail("invalid-argument", "Đường dẫn tệp kết quả không hợp lệ.");
  return {
    id,
    name: text(value.name, "Tên tệp", 240, { required: true }),
    contentType,
    size,
    storagePath,
    uploadedAt: text(value.uploadedAt, "Thời điểm tải tệp", 80, { required: true }),
    uploaderUid: text(value.uploaderUid, "Người tải tệp", 128, { required: true }),
    generation,
    md5Hash,
  };
}

function normalizeAcceptanceResultInput(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) fail("invalid-argument", "Kết quả nghiệm thu không hợp lệ.");
  const allowed = new Set(["projectId", "itemId", "expectedStateRevision", "number", "subject", "sharePointUrl", "sharePointUrls", "files"]);
  if (Object.keys(input).some(key => !allowed.has(key))) fail("invalid-argument", "Kết quả nghiệm thu chứa trường không được hỗ trợ.");
  const normalizedProjectId = projectId(input.projectId);
  const itemId = acceptanceItemId(input.itemId);
  const expectedStateRevision = Number(input.expectedStateRevision);
  if (!Number.isInteger(expectedStateRevision) || expectedStateRevision < 0 || expectedStateRevision > 1_000_000) {
    fail("invalid-argument", "Phiên bản kết quả không hợp lệ.");
  }
  const files = Array.isArray(input.files) ? input.files.map(file => normalizeFileDescriptor(file, normalizedProjectId, itemId)) : null;
  if (!files || files.length > 10 || new Set(files.map(file => file.id)).size !== files.length) fail("invalid-argument", "Danh sách tệp kết quả không hợp lệ.");
  const subject = text(input.subject, "Tên kết quả", 240, { required: true });
  let sharePointUrls = [];
  if (Array.isArray(input.sharePointUrls)) {
    sharePointUrls = input.sharePointUrls
      .map(u => String(u || "").trim())
      .filter(Boolean)
      .map((u, i) => text(u, `Liên kết SharePoint ${i + 1}`, 1200, { url: true }));
  } else if (input.sharePointUrl) {
    const single = text(input.sharePointUrl, "Liên kết SharePoint", 1200, { url: true });
    if (single) sharePointUrls = [single];
  }
  sharePointUrls = [...new Set(sharePointUrls)];
  if (sharePointUrls.length > 10) fail("invalid-argument", "Tối đa 10 liên kết SharePoint.");
  const sharePointUrl = sharePointUrls[0] || "";
  if (!files.length && !sharePointUrls.length) fail("invalid-argument", "Cần đính kèm ít nhất một tệp hoặc liên kết SharePoint.");
  return {
    projectId: normalizedProjectId,
    itemId,
    expectedStateRevision,
    number: text(input.number, "Số hiệu", 120),
    subject,
    sharePointUrl,
    sharePointUrls,
    files,
  };
}

function normalizeUploadIntent(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) fail("invalid-argument", "Thông tin tải tệp không hợp lệ.");
  const allowed = new Set(["projectId", "itemId", "fileId", "name", "contentType", "size"]);
  if (Object.keys(input).some(key => !allowed.has(key))) fail("invalid-argument", "Thông tin tải tệp chứa trường không được hỗ trợ.");
  const normalizedProjectId = projectId(input.projectId);
  const itemId = acceptanceItemId(input.itemId);
  const fileId = pathId(input.fileId, "Mã tệp");
  const contentType = text(input.contentType, "Định dạng tệp", 160, { required: true }).toLowerCase();
  const size = Number(input.size);
  if (!ALLOWED_CONTENT_TYPES.has(contentType) || !Number.isSafeInteger(size) || size < 1 || size > MAX_FILE_BYTES) fail("invalid-argument", "Thông tin tệp tải lên không hợp lệ.");
  return { projectId: normalizedProjectId, itemId, fileId, name: text(input.name, "Tên tệp", 240, { required: true }), contentType, size };
}

async function assertMayManage({ db, actor, rawProjectId, rawItemId = "" }) {
  const allowed = hasPermission(actor, PERMISSIONS.PROJECT_UPDATE) || await hasProjectRolePermission({
    db,
    projectId: rawProjectId,
    uid: actor?.uid,
    permission: PERMISSIONS.PROJECT_UPDATE,
  });
  if (!allowed) fail("permission-denied", "Bạn không có quyền cập nhật kết quả thủ tục của dự án.");
  const retained = await assertProjectRetained({ db, rawProjectId });
  if (rawItemId) {
    const itemId = acceptanceItemId(rawItemId);
    const resultRef = db.collection(ACCEPTANCE_RESULT_COLLECTION).doc(acceptanceResultId(retained.projectId, itemId));
    const existing = await resultRef.get();
    const legacyItemId = legacyBaseResultItemId(itemId);
    const legacyExisting = legacyItemId
      ? await db.collection(ACCEPTANCE_RESULT_COLLECTION).doc(`${encodeURIComponent(retained.projectId)}__${legacyItemId}`).get()
      : null;
    assertResultItemAvailable(retained.project, itemId, { allowExisting: existing.exists || legacyExisting?.exists });
  }
  return retained;
}

async function assertMayManageInTransaction({ db, transaction, actor, rawProjectId }) {
  const uid = String(actor?.uid || "").trim();
  if (!uid) fail("permission-denied", "Bạn không có quyền cập nhật kết quả thủ tục của dự án.");
  const memberRef = db.collection(COLLECTIONS.members).doc(uid);
  const memberSnapshot = await transaction.get(memberRef);
  const member = memberSnapshot.exists ? memberSnapshot.data() || {} : null;
  if (!member || member.status !== "active" || member.emailVerified !== true) {
    fail("permission-denied", "Bạn không có quyền cập nhật kết quả thủ tục của dự án.");
  }
  const role = String(member.role || "").trim().toLowerCase();
  const policy = await loadRolePolicy(db, role, { transaction });
  if (hasPermission({ role, permissions: policy.permissions }, PERMISSIONS.PROJECT_UPDATE)) return;
  const allowed = await hasProjectRolePermission({
    db,
    transaction,
    projectId: rawProjectId,
    uid,
    permission: PERMISSIONS.PROJECT_UPDATE,
  });
  if (!allowed) fail("permission-denied", "Bạn không có quyền cập nhật kết quả thủ tục của dự án.");
}

async function addProjectAcceptanceResultIteration({ db, actor, input, now = Timestamp.now() }) {
  if (!db?.runTransaction || !db?.doc) fail("unavailable", "Firestore chưa sẵn sàng.");
  const normalized = normalizeProcedureResultIterationInput(input);
  await assertMayManage({ db, actor, rawProjectId: normalized.projectId });
  const stateRef = db.doc(APP_STATE_PATH);

  return db.runTransaction(async transaction => {
    const snapshot = await transaction.get(stateRef);
    const state = snapshot.exists ? snapshot.data() || {} : null;
    if (!state || !Array.isArray(state.projects) || !Number.isInteger(state.revision) || state.revision < 0) {
      fail("failed-precondition", "Dữ liệu dự án hiện tại không hợp lệ.");
    }
    const projectIndex = state.projects.findIndex(project => (
      String(project?.id ?? "").trim() === normalized.projectId
    ));
    if (projectIndex < 0) fail("not-found", "Dự án không còn tồn tại.");

    const currentProject = state.projects[projectIndex];
    const workflowStepIds = Array.isArray(currentProject.workflowStepIds) && currentProject.workflowStepIds.length
      ? currentProject.workflowStepIds
      : DEFAULT_PROJECT_WORKFLOW_STEP_IDS;
    if (!workflowStepIds.some(value => Number(value) === normalized.stepId)) {
      fail("failed-precondition", "Thủ tục không thuộc dự án hiện tại.");
    }
    await assertMayManageInTransaction({ db, transaction, actor, rawProjectId: normalized.projectId });

    const iterationsKey = `step_${normalized.stepId}_iterations`;
    const sequenceKey = `step_${normalized.stepId}_iteration_sequence`;
    const activeKey = `step_${normalized.stepId}_active_iteration`;
    const iterations = normalizeStoredProcedureIterations(currentProject[iterationsKey]);
    const sequence = nextProcedureAmendmentSequence(currentProject, normalized.stepId, iterations);
    const iterationId = `amendment_${sequence}`;
    const project = {
      ...currentProject,
      [iterationsKey]: [...iterations, iterationId],
      [sequenceKey]: sequence,
      [activeKey]: iterationId,
    };
    const projects = state.projects.map((candidate, index) => (
      index === projectIndex ? project : candidate
    ));
    const revision = state.revision + 1;
    transaction.set(stateRef, {
      ...state,
      projects,
      revision,
      updatedAt: now,
      updatedBy: String(actor?.uid || ""),
    }, { merge: false });
    if (isDualWriteEnabled(process.env)) {
      transaction.set(db.doc(projectDocumentPath(normalized.projectId)), {
        schemaVersion: 2,
        id: normalized.projectId,
        [iterationsKey]: project[iterationsKey],
        [sequenceKey]: project[sequenceKey],
        [activeKey]: project[activeKey],
        updatedAt: now,
        updatedBy: String(actor?.uid || ""),
      }, { merge: true });
    }
    return { ok: true, project, revision, iterationId };
  });
}

async function removeProjectAcceptanceResultIteration({ db, bucket, actor, input, now = Timestamp.now() }) {
  if (!db?.runTransaction || !db?.doc) fail("unavailable", "Firestore chưa sẵn sàng.");
  const normalized = normalizeProcedureResultIterationRemovalInput(input);
  await assertMayManage({ db, actor, rawProjectId: normalized.projectId });
  const stateRef = db.doc(APP_STATE_PATH);

  const removeMatchingResults = async (transaction, query, removal) => {
    if (!query?.get) return;
    const resultSnapshot = await transaction.get(query);
    for (const resultDocument of resultSnapshot.docs || []) {
      const result = resultDocument.data() || {};
      const parsed = parseProcedureResultItemId(result.itemId);
      if (
        String(result.projectId || "") !== normalized.projectId ||
        parsed?.stepId !== normalized.stepId ||
        parsed?.iterationId !== normalized.iterationId
      ) continue;
      if (Array.isArray(result.files)) {
        result.files.forEach(file => {
          try {
            const expectedPaths = acceptedStoredAcceptanceResultPaths(
              normalized.projectId,
              result.itemId,
              file?.id,
            );
            if (expectedPaths.includes(String(file?.storagePath || "")) && GENERATION_PATTERN.test(String(file?.generation || ""))) {
              removal.files.push(file);
            }
          } catch {
            // A malformed legacy descriptor must never turn cleanup into an
            // arbitrary Storage delete. The document is still removed; the
            // invalid object can be handled by an explicit storage sweeper.
          }
        });
      }
      transaction.delete(resultDocument.ref);
      removal.count += 1;
    }
  };

  const transactionResult = await db.runTransaction(async transaction => {
    // Firestore may retry the callback after a contention conflict. Keep all
    // cleanup bookkeeping local to this attempt so an aborted attempt cannot
    // delete files or inflate the reported count after the committed retry.
    const removal = { files: [], count: 0 };
    const snapshot = await transaction.get(stateRef);
    const state = snapshot.exists ? snapshot.data() || {} : null;
    if (!state || !Array.isArray(state.projects) || !Number.isInteger(state.revision) || state.revision < 0) {
      fail("failed-precondition", "Dữ liệu dự án hiện tại không hợp lệ.");
    }
    const projectIndex = state.projects.findIndex(project => (
      String(project?.id ?? "").trim() === normalized.projectId
    ));
    if (projectIndex < 0) fail("not-found", "Dự án không còn tồn tại.");

    const currentProject = state.projects[projectIndex];
    const workflowStepIds = Array.isArray(currentProject.workflowStepIds) && currentProject.workflowStepIds.length
      ? currentProject.workflowStepIds
      : DEFAULT_PROJECT_WORKFLOW_STEP_IDS;
    if (!workflowStepIds.some(value => Number(value) === normalized.stepId)) {
      fail("failed-precondition", "Thủ tục không thuộc dự án hiện tại.");
    }
    await assertMayManageInTransaction({ db, transaction, actor, rawProjectId: normalized.projectId });

    const iterationsKey = `step_${normalized.stepId}_iterations`;
    const sequenceKey = `step_${normalized.stepId}_iteration_sequence`;
    const activeKey = `step_${normalized.stepId}_active_iteration`;
    const iterations = normalizeStoredProcedureIterations(currentProject[iterationsKey]);
    if (!iterations.includes(normalized.iterationId)) {
      fail("not-found", "Đợt điều chỉnh không còn tồn tại.");
    }
    const storedSequence = Number(currentProject[sequenceKey]);
    const existingSequence = iterations.reduce((maximum, iterationId) => {
      const match = iterationId.match(/^amendment_([1-9][0-9]{0,5})$/);
      return match ? Math.max(maximum, Number(match[1])) : maximum;
    }, 0);
    const nextIterations = iterations.filter(iterationId => iterationId !== normalized.iterationId);
    const project = {
      ...currentProject,
      [iterationsKey]: nextIterations,
      [sequenceKey]: Math.max(Number.isInteger(storedSequence) && storedSequence > 0 ? storedSequence : 0, existingSequence),
      [activeKey]: nextIterations[nextIterations.length - 1] || "initial",
    };
    const projects = state.projects.map((candidate, index) => (
      index === projectIndex ? project : candidate
    ));
    const revision = state.revision + 1;
    const legacyResults = db.collection(ACCEPTANCE_RESULT_COLLECTION);
    const legacyQuery = typeof legacyResults.where === "function"
      ? legacyResults.where("projectId", "==", normalized.projectId)
      : null;
    await removeMatchingResults(transaction, legacyQuery, removal);
    {
      const v2Results = db.doc(projectDocumentPath(normalized.projectId)).collection("results");
      const v2Query = typeof v2Results.where === "function"
        ? v2Results.where("projectId", "==", normalized.projectId)
        : null;
      await removeMatchingResults(transaction, v2Query, removal);
    }
    transaction.set(stateRef, {
      ...state,
      projects,
      revision,
      updatedAt: now,
      updatedBy: String(actor?.uid || ""),
    }, { merge: false });
    if (isDualWriteEnabled(process.env)) {
      transaction.set(db.doc(projectDocumentPath(normalized.projectId)), {
        schemaVersion: 2,
        id: normalized.projectId,
        [iterationsKey]: project[iterationsKey],
        [sequenceKey]: project[sequenceKey],
        [activeKey]: project[activeKey],
        updatedAt: now,
        updatedBy: String(actor?.uid || ""),
      }, { merge: true });
    }
    return {
      ok: true,
      project,
      revision,
      iterationId: normalized.iterationId,
      removedResultFiles: removal.files,
      removedResultCount: removal.count,
    };
  });
  const { removedResultFiles = [], ...result } = transactionResult || {};
  const cleanup = removedResultFiles.length
    ? await deleteAcceptanceResultFiles(bucket, removedResultFiles)
    : { pending: [] };
  return {
    ...result,
    cleanupPendingCount: cleanup.pending.length,
  };
}

async function createProjectAcceptanceResultUploadUrl({ db, bucket, actor, input, nowMs = Date.now() }) {
  if (!db?.collection || !bucket?.file) fail("unavailable", "Firebase Storage chưa sẵn sàng.");
  const intent = normalizeUploadIntent(input);
  await assertMayManage({ db, actor, rawProjectId: intent.projectId, rawItemId: intent.itemId });
  const storagePath = expectedAcceptanceResultStoragePath(intent.projectId, intent.itemId, intent.fileId);
  const storedFile = bucket.file(storagePath);
  const [exists] = await storedFile.exists();
  if (exists) fail("already-exists", "Tệp chờ tải đã tồn tại. Vui lòng thử lại.");
  const expiresAtMs = nowMs + UPLOAD_URL_TTL_MS;
  const extensionHeaders = {
    "x-goog-if-generation-match": "0",
    "x-goog-meta-projectid": intent.projectId,
    "x-goog-meta-projectmarkerid": projectMarkerIdForProject(intent.projectId),
    "x-goog-meta-acceptanceitemid": intent.itemId,
    "x-goog-meta-fileid": intent.fileId,
    "x-goog-meta-originalnameencoded": encodeURIComponent(intent.name),
    "x-goog-meta-uploaderuid": String(actor?.uid || ""),
    "x-goog-meta-classification": "internal",
  };
  const [url] = await storedFile.getSignedUrl({ version: "v4", action: "write", expires: expiresAtMs, contentType: intent.contentType, extensionHeaders });
  return { url, headers: { "Content-Type": intent.contentType, ...extensionHeaders }, expiresAt: new Date(expiresAtMs).toISOString() };
}

function metadataMatches(metadata, intent, actorUid) {
  const custom = metadata?.metadata && typeof metadata.metadata === "object" ? metadata.metadata : {};
  return String(metadata?.name || "") === expectedAcceptanceResultStoragePath(intent.projectId, intent.itemId, intent.fileId) &&
    String(metadata?.contentType || "").toLowerCase() === intent.contentType && Number(metadata?.size) === intent.size &&
    String(custom.projectid || custom.projectId || "") === intent.projectId &&
    String(custom.projectmarkerid || custom.projectMarkerId || "") === projectMarkerIdForProject(intent.projectId) &&
    String(custom.acceptanceitemid || custom.acceptanceItemId || "") === intent.itemId &&
    String(custom.fileid || custom.fileId || "") === intent.fileId && String(custom.uploaderuid || custom.uploaderUid || "") === actorUid &&
    String(custom.classification || "") === "internal";
}

async function finalizeProjectAcceptanceResultUpload({ db, bucket, actor, input }) {
  if (!db?.collection || !bucket?.file) fail("unavailable", "Firebase Storage chưa sẵn sàng.");
  const intent = normalizeUploadIntent(input);
  await assertMayManage({ db, actor, rawProjectId: intent.projectId, rawItemId: intent.itemId });
  const storedFile = bucket.file(expectedAcceptanceResultStoragePath(intent.projectId, intent.itemId, intent.fileId));
  let metadata;
  try { [metadata] = await storedFile.getMetadata(); } catch (error) {
    if (Number(error?.code) === 404) fail("not-found", "Không tìm thấy tệp vừa tải lên.");
    throw error;
  }
  const actorUid = String(actor?.uid || "");
  if (!metadataMatches(metadata, intent, actorUid)) fail("failed-precondition", "Metadata tệp tải lên không khớp yêu cầu xác nhận.");
  if (String(metadata?.metadata?.finalized || "") !== "true" || hasPersistentDownloadToken(metadata)) {
    await storedFile.setMetadata({ metadata: { ...(metadata.metadata || {}), firebaseStorageDownloadTokens: null, finalized: "true" } }, storagePreconditions(metadata));
    [metadata] = await storedFile.getMetadata();
    if (!metadataMatches(metadata, intent, actorUid) || String(metadata?.metadata?.finalized || "") !== "true" || hasPersistentDownloadToken(metadata)) {
      fail("failed-precondition", "Không thể xác nhận an toàn tệp vừa tải lên.");
    }
  }
  try {
    const retained = await assertProjectRetained({ db, rawProjectId: intent.projectId });
    const resultRef = db.collection(ACCEPTANCE_RESULT_COLLECTION).doc(acceptanceResultId(intent.projectId, intent.itemId));
    const existing = await resultRef.get();
    assertResultItemAvailable(retained.project, intent.itemId, { allowExisting: existing.exists });
  } catch (error) {
    try { await storedFile.delete({ ifGenerationMatch: String(metadata?.generation || "") }); } catch { /* best effort */ }
    throw error;
  }
  const uploadedAt = new Date(String(metadata?.timeCreated || ""));
  if (Number.isNaN(uploadedAt.getTime()) || !GENERATION_PATTERN.test(String(metadata?.generation || "")) || !MD5_PATTERN.test(String(metadata?.md5Hash || ""))) {
    fail("failed-precondition", "Metadata tệp tải lên không hợp lệ.");
  }
  return { ok: true, file: { id: intent.fileId, name: intent.name, storagePath: expectedAcceptanceResultStoragePath(intent.projectId, intent.itemId, intent.fileId), contentType: intent.contentType, size: intent.size, uploadedAt: uploadedAt.toISOString(), uploaderUid: actorUid, generation: String(metadata.generation), md5Hash: String(metadata.md5Hash) } };
}

function publicResult(data = {}) {
  const sharePointUrls = Array.isArray(data.sharePointUrls)
    ? data.sharePointUrls
    : (data.sharePointUrl ? [data.sharePointUrl] : []);
  return { id: String(data.id || ""), projectId: String(data.projectId || ""), itemId: String(data.itemId || ""), stateRevision: Number(data.stateRevision || 0), number: String(data.number || ""), subject: String(data.subject || ""), sharePointUrl: String(data.sharePointUrl || sharePointUrls[0] || ""), sharePointUrls, files: Array.isArray(data.files) ? data.files : [], updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate().toISOString() : String(data.updatedAt || "") };
}

async function deleteAcceptanceResultFiles(bucket, files = []) {
  const report = { attempted: files.length, deleted: 0, pending: [] };
  if (!bucket?.file) {
    report.pending = files.map(file => ({
      storagePath: String(file?.storagePath || ""),
      generation: String(file?.generation || ""),
      reason: "storage-unavailable",
    }));
    return report;
  }
  await Promise.all(files.map(async file => {
    const storagePath = String(file?.storagePath || "").trim();
    const generation = String(file?.generation || "");
    for (let attempt = 1; attempt <= STORAGE_CLEANUP_MAX_ATTEMPTS; attempt += 1) {
      try {
        await bucket.file(storagePath).delete({ ifGenerationMatch: generation });
        report.deleted += 1;
        return;
      } catch (error) {
        if (Number(error?.code) === 404) {
          // The object is already gone, so cleanup is complete.
          report.deleted += 1;
          return;
        }
        if (!isRetryableStorageCleanupError(error) || attempt === STORAGE_CLEANUP_MAX_ATTEMPTS) {
          report.pending.push({ storagePath, generation, reason: String(error?.code || "storage-delete-failed") });
          return;
        }
        await delayStorageCleanupRetry();
      }
    }
  }));
  if (report.pending.length) {
    console.warn("Acceptance result Storage cleanup pending", {
      count: report.pending.length,
      paths: report.pending.map(file => file.storagePath),
    });
  }
  return report;
}

async function saveProjectAcceptanceResult({ db, bucket, actor, input, now = Timestamp.now() }) {
  if (!db?.collection) fail("unavailable", "Firestore chưa sẵn sàng.");
  const normalized = normalizeAcceptanceResultInput(input);
  await assertMayManage({ db, actor, rawProjectId: normalized.projectId, rawItemId: normalized.itemId });
  const ref = db.collection(ACCEPTANCE_RESULT_COLLECTION).doc(acceptanceResultId(normalized.projectId, normalized.itemId));
  const legacyItemId = legacyBaseResultItemId(normalized.itemId);
  const legacyRef = legacyItemId
    ? db.collection(ACCEPTANCE_RESULT_COLLECTION).doc(`${encodeURIComponent(normalized.projectId)}__${legacyItemId}`)
    : null;
  const stateRef = db.doc(APP_STATE_PATH);
  let result;
  let replacedFiles = [];
  try {
    await db.runTransaction(async transaction => {
      const stateSnapshot = await transaction.get(stateRef);
      const project = stateSnapshot.exists
        ? retainedProjectFromState(stateSnapshot.data(), normalized.projectId)
        : null;
      if (!project) fail("failed-precondition", "Dự án không còn tồn tại; không thể lưu kết quả thủ tục.");
      await assertMayManageInTransaction({ db, transaction, actor, rawProjectId: normalized.projectId });
      const snapshot = await transaction.get(ref);
      const legacySnapshot = legacyRef ? await transaction.get(legacyRef) : null;
      const currentSnapshot = snapshot.exists ? snapshot : legacySnapshot?.exists ? legacySnapshot : snapshot;
      const current = currentSnapshot.exists ? currentSnapshot.data() || {} : {};
      assertResultItemAvailable(project, normalized.itemId, { allowExisting: currentSnapshot.exists });
      const actualRevision = Number.isInteger(current.stateRevision) ? current.stateRevision : 0;
      if (actualRevision !== normalized.expectedStateRevision) fail("failed-precondition", "Kết quả đã được cập nhật ở phiên khác.");
      const previousFiles = [
        ...(Array.isArray(snapshot.data()?.files) ? snapshot.data().files : []),
        ...(legacySnapshot?.exists && Array.isArray(legacySnapshot.data()?.files) ? legacySnapshot.data().files : [])
      ];
      replacedFiles = previousFiles.filter(file => (
        !normalized.files.some(next => next.id === file.id && next.generation === file.generation)
      ));
      result = { schemaVersion: 1, id: acceptanceResultId(normalized.projectId, normalized.itemId), projectId: normalized.projectId, projectMarkerId: projectMarkerIdForProject(normalized.projectId), itemId: normalized.itemId, stateRevision: actualRevision + 1, number: normalized.number, subject: normalized.subject, sharePointUrl: normalized.sharePointUrl, sharePointUrls: normalized.sharePointUrls, files: normalized.files, createdAt: current.createdAt || now, createdBy: current.createdBy || String(actor?.uid || ""), updatedAt: now, updatedBy: String(actor?.uid || "") };
      transaction.set(ref, result, { merge: false });
      mirrorProjectResultMutation({ db, transaction, projectId: normalized.projectId, result, now });
      if (legacySnapshot?.exists) transaction.delete(legacyRef);
    });
  } catch (error) {
    if (bucket?.file) {
      let referencedFiles = [];
      let latestRecordWasRead = false;
      try {
        const latest = await ref.get();
        referencedFiles = latest.exists && Array.isArray(latest.data()?.files) ? latest.data().files : [];
        if (legacyRef) {
          const latestLegacy = await legacyRef.get();
          if (latestLegacy.exists && Array.isArray(latestLegacy.data()?.files)) referencedFiles.push(...latestLegacy.data().files);
        }
        latestRecordWasRead = true;
      } catch { /* best effort */ }
      if (latestRecordWasRead) {
        const orphaned = normalized.files.filter(file => !referencedFiles.some(current => (
          current?.id === file.id && current?.generation === file.generation
        )));
        await deleteAcceptanceResultFiles(bucket, orphaned);
      }
    }
    throw error;
  }
  await deleteAcceptanceResultFiles(bucket, replacedFiles);
  return { ok: true, result: publicResult(result) };
}

async function listProjectAcceptanceResults({ db, actor, rawProjectId }) {
  const normalizedProjectId = projectId(rawProjectId);
  if (!hasPermission(actor, PERMISSIONS.WORKSPACE_ACCESS)) fail("permission-denied", "Bạn không có quyền xem kết quả dự án.");
  await assertProjectRetained({ db, rawProjectId: normalizedProjectId });
  const snapshot = await db.collection(ACCEPTANCE_RESULT_COLLECTION).where("projectId", "==", normalizedProjectId).get();
  const resultsByLogicalItem = new Map();
  snapshot.docs.map(document => publicResult(document.data() || {}))
    .filter(item => isSupportedResultItemId(item.itemId))
    .forEach(item => {
      const logicalItemId = logicalResultItemId(item.itemId);
      const current = resultsByLogicalItem.get(logicalItemId);
      const isCanonical = item.itemId === logicalItemId;
      const currentIsCanonical = current?.itemId === logicalItemId;
      if (!current || (isCanonical && !currentIsCanonical) || (isCanonical === currentIsCanonical && item.stateRevision > current.stateRevision)) {
        resultsByLogicalItem.set(logicalItemId, item);
      }
    });
  return { results: [...resultsByLogicalItem.values()] };
}

async function getProjectAcceptanceResultDownloadUrl({ db, bucket, actor, input, nowMs = Date.now() }) {
  const normalizedProjectId = projectId(input?.projectId);
  const itemId = acceptanceItemId(input?.itemId);
  const fileId = pathId(input?.fileId, "Mã tệp");
  const listed = await listProjectAcceptanceResults({ db, actor, rawProjectId: normalizedProjectId });
  const result = listed.results.find(item => logicalResultItemId(item.itemId) === itemId);
  const descriptor = result?.files?.find(file => file?.id === fileId);
  if (!descriptor) fail("not-found", "Không tìm thấy tệp kết quả.");
  const expectedPaths = [expectedStoredAcceptanceResultPath(normalizedProjectId, result.itemId, fileId)];
  if (logicalResultItemId(result.itemId).endsWith("-initial")) {
    expectedPaths.push(expectedStoredAcceptanceResultPath(normalizedProjectId, `${logicalResultItemId(result.itemId).slice(0, -8)}-original`, fileId));
  }
  const expectedPath = String(descriptor.storagePath || "");
  if (!expectedPaths.includes(expectedPath)) fail("failed-precondition", "Liên kết tệp kết quả không hợp lệ.");
  const storedFile = bucket.file(expectedPath);
  const [exists] = await storedFile.exists();
  if (!exists) fail("not-found", "Tệp kết quả không còn tồn tại.");
  const [url] = await storedFile.getSignedUrl({ version: "v4", action: "read", expires: nowMs + DOWNLOAD_TTL_MS, queryParams: { generation: String(descriptor.generation) }, responseDisposition: `attachment; filename*=UTF-8''${encodeRfc5987(safeDownloadName(descriptor.name))}` });
  return { url, fileName: safeDownloadName(descriptor.name), expiresAt: new Date(nowMs + DOWNLOAD_TTL_MS).toISOString() };
}

module.exports = { ACCEPTANCE_RESULT_COLLECTION, ACCEPTANCE_RESULT_ITEM_IDS, addProjectAcceptanceResultIteration, removeProjectAcceptanceResultIteration, acceptanceResultId, createProjectAcceptanceResultUploadUrl, expectedAcceptanceResultStoragePath, finalizeProjectAcceptanceResultUpload, getProjectAcceptanceResultDownloadUrl, listProjectAcceptanceResults, normalizeAcceptanceResultInput, saveProjectAcceptanceResult };
