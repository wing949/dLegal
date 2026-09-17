"use strict";

const { fail } = require("./errors");
const { COLLECTIONS } = require("./constants");
const { PERMISSIONS, assertPermission, hasPermission } = require("./permissions");
const ScheduleTemplate = require("../../assets/js/schedule-template");
const {
  ACTIVE_PROJECTS_COLLECTION,
  APP_STATE_PATH,
  DELETED_PROJECTS_COLLECTION,
  PERMANENT_DELETION_RECEIPTS_COLLECTION,
  buildActiveProjectMarker,
  isValidActiveProjectMarker,
  normalizeProjectId,
  projectMarkerIdForProject,
  tombstoneIdForProject,
} = require("./deleted-projects");
const { hasProjectEditorAccess, hasProjectRolePermission } = require("./governance");
const ProjectRequirements = require("../../assets/js/data/project-requirements");
const {
  isDualWriteEnabled,
  isSplitEnabled,
  isCutoverEnabled,
  isProjectDataSplitReady,
  mirrorScheduleMutation,
  splitProjectAggregate,
  buildProjectIndexEntry,
  projectIdentity,
  projectDocumentPath,
  projectSubcollectionPath,
  assertIndexSize,
  INDEX_SCHEMA_VERSION,
} = require("./project-data-split");

const MAX_PROJECTS = 200;
const MAX_AGGREGATE_BYTES = 450 * 1024;
// Firestore permits at most 500 writes in one transaction. Keep a safety
// margin for future server-managed records added to this transaction.
const MAX_SPLIT_TRANSACTION_WRITES = 400;
const MAX_TREE_DEPTH = 12;
const MAX_TREE_NODES = 20000;
const MAX_COMMENT_LENGTH = 2000;
const MAX_PROPOSAL_ID_LENGTH = 160;
const MAX_SCHEDULE_REASON_LENGTH = 500;
const ARCHIVED_PROJECT_METADATA_FIELDS = Object.freeze([
  "code",
  "shortName",
  "name",
  "investor",
  "address",
  "scaleDescription",
  "industrialPark",
  "industrialZoneId",
  "province",
  "scale",
  "constructionLevel",
  "location",
  "locationType",
  "planningRoute",
  "permitAssessment",
  "isPermitExempt",
  "hasApprovedUpperPlan",
  "singleInvestor",
]);

function isProjectArchivedRecord(project) {
  const lifecycleStatus = String(project?.lifecycleStatus || "").trim().toLowerCase();
  if (lifecycleStatus === "archived") return true;
  if (lifecycleStatus === "active") return false;
  return project?.archived === true;
}

function mergeArchivedProjectMetadata(previous, requested) {
  const merged = { ...previous };
  for (const field of ARCHIVED_PROJECT_METADATA_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(requested || {}, field)) {
      merged[field] = requested[field];
    }
  }
  return merged;
}
const DEFAULT_PROJECT_WORKFLOW_STEP_IDS = Object.freeze([1, 2, 3, 4, 5, 6, 7, 8]);
// Mã 9 là checklist thi công/nghiệm thu lịch sử, không phải thủ tục có thể cấu hình.
const CUSTOM_PROJECT_WORKFLOW_STEP_ID_MIN = 10;
const CUSTOM_PROJECT_WORKFLOW_STEP_ID_MAX = 99;
const MAX_CUSTOM_PROJECT_WORKFLOW_STEPS = 12;
const MAX_PROJECT_WORKFLOW_STEPS = DEFAULT_PROJECT_WORKFLOW_STEP_IDS.length + MAX_CUSTOM_PROJECT_WORKFLOW_STEPS;
const PROJECT_SCHEDULE_COLLECTION = "dlegal_project_schedules";
const PROJECT_SCHEDULE_VERSION_COLLECTION = "dlegal_project_schedule_versions";
const MAX_REVISION_NAME_LENGTH = 120;
const MAX_WORKFLOW_ITEMS_PER_STEP = 120;

function normalizeProjectWorkflowRequirements(project, workflowStepIds, customWorkflowSteps) {
  const hasRequirementInput = project && (
    Object.hasOwn(project, "workflowRequirementProfile") ||
    Object.hasOwn(project, "landAreaHa") ||
    Object.hasOwn(project, "constructionGroup") ||
    Object.hasOwn(project, "constructionLevel") ||
    Object.hasOwn(project, "location") ||
    Object.hasOwn(project, "locationType") ||
    Object.hasOwn(project, "industrialPark") ||
    Object.hasOwn(project, "industrialZoneId") ||
    Object.hasOwn(project, "planningRoute") ||
    Object.hasOwn(project, "permitAssessment") ||
    Object.hasOwn(project, "isPermitExempt") ||
    Object.hasOwn(project, "is_permit_exempt")
  );
  if (!hasRequirementInput) return;
  const derived = ProjectRequirements.deriveProjectRequirements({
    scaleDescription: project.scaleDescription,
    landAreaHa: project.landAreaHa,
    constructionGroup: project.constructionGroup,
    constructionLevel: project.constructionLevel,
    location: project.location,
    locationType: project.locationType,
    industrialPark: project.industrialPark,
    industrialZoneId: project.industrialZoneId,
    planningRoute: project.planningRoute,
    permitAssessment: project.permitAssessment,
    isPermitExempt: project.isPermitExempt,
    is_permit_exempt: project.is_permit_exempt,
    appraisalType: project.appraisalType,
    hasApprovedUpperPlan: project.hasApprovedUpperPlan,
    singleInvestor: project.singleInvestor,
  });
  const actualIds = new Set(workflowStepIds.map(String));
  const expectedCanonicalIds = new Set(derived.workflowStepIds.map(String));
  if ([...expectedCanonicalIds].some(stepId => !actualIds.has(stepId))) {
    fail("invalid-argument", "Lộ trình dự án chưa áp dụng đủ thủ tục theo thông tin đầu vào.");
  }
  if (!derived.permit.includeStep && actualIds.has("8")) {
    fail("invalid-argument", "Dự án đã xác nhận miễn GPXD không được giữ bước GPXD trong lộ trình khởi tạo.");
  }
  project.workflowRequirementProfile = derived;
  project.workflowStepOverrides = derived.workflowStepOverrides;
  project.landAreaHa = derived.input.landAreaHa;
  project.constructionGroup = derived.input.constructionGroup;
  project.constructionLevel = derived.input.constructionLevel;
  project.locationType = derived.input.locationType;
  project.isPermitExempt = derived.input.isPermitExempt;
  project.planningRoute = derived.input.planningRoute;
  project.permitAssessment = derived.input.permitAssessment;
  project.hasApprovedUpperPlan = derived.input.hasApprovedUpperPlan;
  project.singleInvestor = derived.input.singleInvestor;
  void customWorkflowSteps;
}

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

function normalizeCustomWorkflowStepId(value) {
  const stepId = Number(value);
  if (
    !Number.isInteger(stepId) ||
    stepId < CUSTOM_PROJECT_WORKFLOW_STEP_ID_MIN ||
    stepId > CUSTOM_PROJECT_WORKFLOW_STEP_ID_MAX
  ) {
    fail("invalid-argument", "Mã thủ tục bổ sung không hợp lệ.");
  }
  return stepId;
}

function normalizeCustomWorkflowSteps(value) {
  if (value === undefined || value === null) return {};
  if (!value || typeof value !== "object" || Array.isArray(value) || Object.getPrototypeOf(value) !== Object.prototype) {
    fail("invalid-argument", "Danh sách thủ tục bổ sung không hợp lệ.");
  }
  const entries = Object.entries(value);
  if (entries.length > MAX_CUSTOM_PROJECT_WORKFLOW_STEPS) {
    fail("invalid-argument", `Dự án chỉ hỗ trợ tối đa ${MAX_CUSTOM_PROJECT_WORKFLOW_STEPS} thủ tục bổ sung.`);
  }
  const normalized = {};
  entries.forEach(([rawStepId, rawStep]) => {
    const stepId = normalizeCustomWorkflowStepId(rawStepId);
    if (Object.hasOwn(normalized, stepId)) {
      fail("invalid-argument", "Mã thủ tục bổ sung bị trùng.");
    }
    const title = String(rawStep?.title || "").trim().normalize("NFC");
    if (title.length < 3 || title.length > 120 || /[\u0000-\u001F\u007F]/.test(title)) {
      fail("invalid-argument", "Tên thủ tục bổ sung phải từ 3 đến 120 ký tự.");
    }
    normalized[stepId] = { title };
  });
  return Object.fromEntries(Object.keys(normalized)
    .sort((left, right) => Number(left) - Number(right))
    .map(stepId => [stepId, normalized[stepId]]));
}

function normalizeProjectWorkflowStepIds(value, customWorkflowSteps = {}) {
  if (value === undefined) return [...DEFAULT_PROJECT_WORKFLOW_STEP_IDS];
  if (!Array.isArray(value) || value.length < 1 || value.length > MAX_PROJECT_WORKFLOW_STEPS) {
    fail("invalid-argument", `Lộ trình dự án phải có từ 1 đến ${MAX_PROJECT_WORKFLOW_STEPS} bước thủ tục.`);
  }
  const normalized = value.map(Number);
  if (
    normalized.some(stepId => (
      !Number.isInteger(stepId) ||
      (!DEFAULT_PROJECT_WORKFLOW_STEP_IDS.includes(stepId) && !Object.hasOwn(customWorkflowSteps, stepId))
    )) ||
    new Set(normalized).size !== normalized.length
  ) {
    fail("invalid-argument", "Lộ trình dự án chứa bước thủ tục không hợp lệ hoặc bị trùng.");
  }
  return normalized.sort((left, right) => left - right);
}

function normalizeProjectWorkflowItems(value, workflowStepIds, customWorkflowSteps = {}) {
  if (value === undefined || value === null) return undefined;
  if (!value || typeof value !== "object" || Array.isArray(value) || Object.getPrototypeOf(value) !== Object.prototype) {
    fail("invalid-argument", "Danh sách đầu việc mẫu của dự án không hợp lệ.");
  }
  const allowed = new Set(workflowStepIds.map(String));
  Object.keys(customWorkflowSteps).forEach(stepId => allowed.add(String(stepId)));
  const normalized = {};
  Object.entries(value).forEach(([rawStepId, rawItems]) => {
    const stepId = String(Number(rawStepId));
    if (!allowed.has(stepId) || !Array.isArray(rawItems) || rawItems.length > MAX_WORKFLOW_ITEMS_PER_STEP) {
      fail("invalid-argument", "Danh sách đầu việc mẫu chứa thủ tục không hợp lệ.");
    }
    const keys = new Set();
    normalized[stepId] = rawItems.map((rawItem, index) => {
      if (!rawItem || typeof rawItem !== "object" || Array.isArray(rawItem)) {
        fail("invalid-argument", "Đầu việc mẫu không hợp lệ.");
      }
      const key = String(rawItem.key || `item_${index + 1}`).trim().normalize("NFC");
      const text = String(rawItem.text || rawItem.title || "").trim().normalize("NFC");
      if (!key || key.length > 160 || keys.has(key) || !text || text.length > 500) {
        fail("invalid-argument", "Đầu việc mẫu thiếu mã hoặc tên hợp lệ.");
      }
      keys.add(key);
      return {
        text,
        key,
        legalRef: String(rawItem.legalRef || rawItem.legalBasis || "").trim().slice(0, 1500),
        completionRequirement: String(rawItem.completionRequirement || "").trim().slice(0, 120),
        templateRef: String(rawItem.templateRef || "").trim().slice(0, 500),
        templateFiles: Array.isArray(rawItem.templateFiles) ? rawItem.templateFiles : [],
        assetIds: Array.isArray(rawItem.assetIds)
          ? [...new Set(rawItem.assetIds.map(value => String(value).trim()).filter(Boolean))].slice(0, 50)
          : [],
        active: rawItem.active !== false,
        order: Number.isInteger(rawItem.order) ? rawItem.order : index + 1,
      };
    });
  });
  return normalized;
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
    const customWorkflowSteps = normalizeCustomWorkflowSteps(project.customWorkflowSteps);
    if (Object.keys(customWorkflowSteps).length || project.customWorkflowSteps !== undefined) {
      project.customWorkflowSteps = customWorkflowSteps;
    } else {
      delete project.customWorkflowSteps;
    }
    project.workflowStepIds = normalizeProjectWorkflowStepIds(project.workflowStepIds, customWorkflowSteps);
    normalizeProjectWorkflowRequirements(project, project.workflowStepIds, customWorkflowSteps);
    const workflowWorkItems = normalizeProjectWorkflowItems(project.workflowWorkItems, project.workflowStepIds, customWorkflowSteps);
    if (workflowWorkItems === undefined) delete project.workflowWorkItems;
    else project.workflowWorkItems = workflowWorkItems;
  });
  return { projects: cloned, ids };
}

function normalizeProjectEnvelope(value) {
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

function stableJson(value) {
  function canonicalize(item) {
    if (Array.isArray(item)) return item.map(canonicalize);
    if (item && typeof item === "object") {
      return Object.fromEntries(Object.keys(item).sort().map(key => [key, canonicalize(item[key])]));
    }
    return item;
  }
  return JSON.stringify(canonicalize(value === undefined ? null : value));
}

function projectScheduleSecurityProjection(project) {
  const schedule = project?.schedule || {};
  return {
    startDates: project?.startDates || null,
    deadlines: project?.deadlines || null,
    stepDurations: project?.stepDurations || null,
    schedule: {
      tasks: schedule.tasks || null,
      planVersions: schedule.planVersions || null,
      proposals: schedule.proposals || null,
      draft: schedule.draft || null,
      template: schedule.template || null,
      selectedTemplateRevision: schedule.selectedTemplateRevision || null,
      baselinePlanId: schedule.baselinePlanId || null,
      activePlanId: schedule.activePlanId || null,
      mode: schedule.mode || null,
      planningChoice: schedule.planningChoice || null,
    },
  };
}

function hasProjectScheduleChange(previous, next) {
  return stableJson(projectScheduleSecurityProjection(previous)) !==
    stableJson(projectScheduleSecurityProjection(next));
}

function rowsById(rows) {
  return new Map((rows || []).map(row => [String(row?.id || "").trim(), row]).filter(([id]) => Boolean(id)));
}

// `saveProjects` still accepts the legacy aggregate during the staged rollout.
// Do not replay every child document when only metadata changed: apart from
// wasting writes, that made a multi-project save exceed Firestore's 500-write
// transaction ceiling. A root without a complete aggregate projection is
// deliberately backfilled once so the transition cannot hide legacy data.
function buildSplitAggregateDelta(previousProject, nextProject, rootSnapshot, { isNew = false } = {}) {
  const next = splitProjectAggregate(nextProject);
  const previous = previousProject ? splitProjectAggregate(previousProject) : null;
  // A migration writes the root and child collections in separate batches.
  // `migration` only describes the source; it must never prove that every
  // child write committed.  The explicit marker is written after all batches.
  const projectionComplete = rootSnapshot?.exists &&
    rootSnapshot.data?.()?.splitProjectionComplete === true;
  const writeFullProjection = !projectionComplete;
  const changedRows = (nextRows, previousRows) => {
    if (writeFullProjection) return nextRows;
    const previousById = rowsById(previousRows);
    return nextRows.filter(row => stableJson(previousById.get(String(row.id)) || null) !== stableJson(row));
  };
  const removedRows = (nextRows, previousRows) => {
    if (writeFullProjection) return [];
    const nextIds = new Set((nextRows || []).map(row => String(row?.id || "").trim()).filter(Boolean));
    return (previousRows || []).filter(row => {
      const id = String(row?.id || "").trim();
      return Boolean(id) && !nextIds.has(id);
    });
  };
  return {
    ...next,
    projectionComplete,
    canMarkProjectionComplete: !projectionComplete && isNew === true && rootSnapshot?.exists !== true,
    writeSchedule: writeFullProjection || stableJson(previous?.schedule || null) !== stableJson(next.schedule),
    workItemsToWrite: changedRows(next.workItems, previous?.workItems),
    historyToWrite: changedRows(next.history, previous?.history),
    resultsToWrite: changedRows(next.results, previous?.results),
    removedRows: {
      workItems: removedRows(next.workItems, previous?.workItems),
      history: removedRows(next.history, previous?.history),
      results: removedRows(next.results, previous?.results),
    },
  };
}

function buildSplitProjectRoot(splitProject, nextProject, rootSnapshot) {
  const existingRoot = rootSnapshot?.exists ? (rootSnapshot.data?.() || {}) : {};
  const root = { ...splitProject };
  // Comments are the only project-level heavy field still rendered directly
  // from the detail root. Keep the current aggregate value when available,
  // otherwise preserve the already dual-written v2 value during a metadata
  // save so a stale editor cannot erase comments at cut-over.
  const itemComments = Object.hasOwn(nextProject || {}, "itemComments")
    ? nextProject.itemComments
    : existingRoot.itemComments;
  if (itemComments !== undefined) root.itemComments = cloneSafeJson(itemComments);
  return root;
}

function assertProposalAcceptanceUsesDedicatedRpc(previous, next) {
  const previousById = new Map(
    (Array.isArray(previous?.schedule?.proposals) ? previous.schedule.proposals : [])
      .filter(item => item && typeof item === "object")
      .map(item => [String(item.id || ""), item]),
  );
  const nextProposals = Array.isArray(next?.schedule?.proposals) ? next.schedule.proposals : [];
  for (const proposal of nextProposals) {
    if (!proposal || typeof proposal !== "object") continue;
    const earlier = previousById.get(String(proposal.id || ""));
    const becomesAccepted = String(earlier?.status || "") !== "accepted" && proposal.status === "accepted";
    const becomesConfirmed = earlier?.confirmed !== true && proposal.confirmed === true;
    const addsAcceptedSchedule = !earlier?.acceptedSchedule && Boolean(proposal.acceptedSchedule);
    if (becomesAccepted || becomesConfirmed || addsAcceptedSchedule) {
      fail(
        "failed-precondition",
        "Chấp nhận đề xuất tiến độ phải thực hiện qua thao tác xác nhận chuyên biệt.",
      );
    }
  }
}

function normalizeScheduleReason(value) {
  const reason = String(value || "").trim().normalize("NFC");
  if (reason.length < 5 || reason.length > MAX_SCHEDULE_REASON_LENGTH || /\u0000/.test(reason)) {
    fail(
      "invalid-argument",
      `Lý do chấp nhận đề xuất phải từ 5 đến ${MAX_SCHEDULE_REASON_LENGTH} ký tự.`,
    );
  }
  return reason;
}

function normalizeProposalId(value) {
  const id = String(value || "").trim();
  if (!id || id.length > MAX_PROPOSAL_ID_LENGTH || /[\u0000-\u001F\u007F]/.test(id)) {
    fail("invalid-argument", "Mã đề xuất tiến độ không hợp lệ.");
  }
  return id;
}

function normalizeISODate(value, label) {
  const date = String(value || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    fail("invalid-argument", `${label} phải theo định dạng YYYY-MM-DD.`);
  }
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    fail("invalid-argument", `${label} không hợp lệ.`);
  }
  return date;
}

function normalizeStoredScheduleDate(value, label) {
  const raw = String(value || "").trim();
  const displayMatch = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (displayMatch) {
    const [, day, month, year] = displayMatch;
    return normalizeISODate(
      `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
      label,
    );
  }
  const isoTimestampMatch = raw.match(/^(\d{4}-\d{2}-\d{2})(?:T|\s)/);
  if (isoTimestampMatch) return normalizeISODate(isoTimestampMatch[1], label);
  return normalizeISODate(raw, label);
}

function normalizeOptionalStoredScheduleDate(value, label) {
  const raw = String(value || "").trim();
  return raw ? normalizeStoredScheduleDate(raw, label) : "";
}

function normalizeProposalSchedule(value, customWorkflowSteps = {}) {
  if (!value || typeof value !== "object" || Array.isArray(value) || !Array.isArray(value.tasks)) {
    fail("invalid-argument", "Đề xuất tiến độ không có danh sách thủ tục hợp lệ.");
  }
  const taskIds = value.tasks.map(task => String(task?.id || "").trim());
  if (!taskIds.length || taskIds.length > MAX_PROJECT_WORKFLOW_STEPS) {
    fail("invalid-argument", `Đề xuất tiến độ phải có từ 1 đến ${MAX_PROJECT_WORKFLOW_STEPS} thủ tục.`);
  }
  const expectedIds = normalizeProjectWorkflowStepIds(taskIds, customWorkflowSteps).map(String);
  if (new Set(taskIds).size !== taskIds.length || taskIds.some(id => !expectedIds.includes(id))) {
    fail("invalid-argument", "Đề xuất tiến độ chứa thủ tục trùng hoặc không hợp lệ.");
  }
  const normalizedTasks = value.tasks.map(task => {
    const id = String(task?.id || "").trim();
    const durationWorkingDays = Number(task?.durationWorkingDays);
    if (!Number.isInteger(durationWorkingDays) || durationWorkingDays < 1 || durationWorkingDays > 365) {
      fail("invalid-argument", "Thời lượng thủ tục trong đề xuất phải từ 1 đến 365 ngày làm việc.");
    }
    const plannedStart = normalizeStoredScheduleDate(task?.plannedStart, "Ngày bắt đầu kế hoạch");
    const plannedFinish = normalizeStoredScheduleDate(task?.plannedFinish, "Ngày hoàn thành kế hoạch");
    if (plannedFinish < plannedStart) {
      fail("invalid-argument", "Ngày hoàn thành của thủ tục không thể sớm hơn ngày bắt đầu.");
    }
    return {
      id,
      name: String(task?.name || `Bước ${id}`).trim().slice(0, 240) || `Bước ${id}`,
      plannedStart,
      plannedFinish,
      durationWorkingDays,
      dependencies: (Array.isArray(task?.dependencies) ? task.dependencies : []).map(dependency => ({
        predecessorId: String(dependency?.predecessorId || "").trim(),
        type: String(dependency?.type || "FS").trim().toUpperCase(),
        lagWorkingDays: Number(dependency?.lagWorkingDays ?? 0),
      })),
    };
  });
  try {
    ScheduleTemplate.validateScheduleTemplate({
      id: ScheduleTemplate.TEMPLATE_ID,
      name: "Xác thực đề xuất tiến độ",
      workflowStepIds: expectedIds,
      anchorStepId: expectedIds[0],
      customSteps: customWorkflowSteps,
      tasks: Object.fromEntries(normalizedTasks.map(task => [task.id, {
        durationWorkingDays: task.durationWorkingDays,
        dependencies: task.dependencies,
      }])),
    });
  } catch (error) {
    fail("invalid-argument", error?.message || "Liên kết trong đề xuất tiến độ không hợp lệ.");
  }
  const projectStart = value.projectStart
    ? normalizeStoredScheduleDate(value.projectStart, "Ngày bắt đầu dự án")
    : normalizedTasks.map(task => task.plannedStart).sort()[0];
  const projectFinish = value.projectFinish
    ? normalizeStoredScheduleDate(value.projectFinish, "Ngày hoàn thành dự án")
    : normalizedTasks.map(task => task.plannedFinish).sort().at(-1);
  if (projectFinish < projectStart) {
    fail("invalid-argument", "Ngày hoàn thành dự án không thể sớm hơn ngày bắt đầu.");
  }
  return {
    projectStart,
    projectFinish,
    projectDurationWorkingDays: Number.isInteger(Number(value.projectDurationWorkingDays))
      ? Math.max(0, Number(value.projectDurationWorkingDays))
      : 0,
    tasks: normalizedTasks,
  };
}

function isGeneratedTemplateFrame(plan) {
  return Boolean(
    plan && Number(plan.version) === 0 && String(plan.createdBy || "") === "Hệ thống" &&
    /^Áp dụng\s/u.test(String(plan.reason || "")),
  );
}

function isoTimestamp(value) {
  const date = typeof value?.toDate === "function"
    ? value.toDate()
    : value instanceof Date
      ? value
      : new Date(value);
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    fail("invalid-argument", "Thời điểm lưu tiến độ không hợp lệ.");
  }
  return date.toISOString();
}

function assertScheduleVersionUsesDedicatedRpc(previous, next) {
  const previousVersionState = {
    planVersions: previous?.schedule?.planVersions || [],
    baselinePlanId: previous?.schedule?.baselinePlanId || null,
    activePlanId: previous?.schedule?.activePlanId || null,
  };
  const nextVersionState = {
    planVersions: next?.schedule?.planVersions || [],
    baselinePlanId: next?.schedule?.baselinePlanId || null,
    activePlanId: next?.schedule?.activePlanId || null,
  };
  if (stableJson(previousVersionState) !== stableJson(nextVersionState)) {
    fail(
      "failed-precondition",
      "Baseline/Revision chỉ được lưu qua thao tác phiên bản tiến độ chuyên biệt.",
    );
  }
}

function confirmedSchedulePlans(project) {
  const plans = Array.isArray(project?.schedule?.planVersions)
    ? project.schedule.planVersions.filter(plan => plan && typeof plan === "object")
    : [];
  const hasGeneratedFrame = plans.some(isGeneratedTemplateFrame);
  const explicitPlans = plans.filter(plan => !isGeneratedTemplateFrame(plan));
  const hasExplicitBaseline = explicitPlans.some(plan => (
    plan.kind === "baseline" || (Number(plan.schemaVersion) >= 2 && Number(plan.version) === 0)
  ));
  return hasGeneratedFrame && !hasExplicitBaseline ? [] : explicitPlans;
}

function normalizeRevisionName(value) {
  const name = String(value || "").trim().normalize("NFC");
  if (name.length > MAX_REVISION_NAME_LENGTH || /\u0000/.test(name)) {
    fail("invalid-argument", `Tên Revision không được vượt quá ${MAX_REVISION_NAME_LENGTH} ký tự.`);
  }
  return name;
}

function normalizeScheduleWorkItemTargets(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];
  return Object.entries(value).map(([id, target]) => ({
    workItemId: String(target?.workItemId || target?.id || id),
    stepId: Number(target?.stepId) || 0,
    mode: String(target?.scheduleMode || target?.mode || ""),
    plannedStartDate: normalizeOptionalStoredScheduleDate(target?.plannedStartDate, "Ngày bắt đầu đầu việc"),
    plannedDurationWorkingDays: Math.max(0, Number(target?.plannedDurationWorkingDays) || 0),
    plannedDeadlineDate: normalizeOptionalStoredScheduleDate(target?.plannedDeadlineDate, "Deadline đầu việc"),
    predecessorWorkItemId: String(target?.predecessorWorkItemId || ""),
    lagWorkingDays: Math.max(0, Number(target?.lagWorkingDays) || 0),
  })).filter(target => target.workItemId && target.stepId > 0)
    .sort((left, right) => left.workItemId.localeCompare(right.workItemId));
}

function scheduleSnapshotFromProject(project, canonicalSchedule = null) {
  const workflowStepIds = normalizeProjectWorkflowStepIds(
    project.workflowStepIds,
    project.customWorkflowSteps,
  ).map(String);
  const tasks = workflowStepIds.map(stepId => {
    const stored = project.schedule?.tasks?.[stepId] || {};
    const canonicalStep = canonicalSchedule?.stepSchedules?.[stepId] || {};
    const rawStart = canonicalStep.plannedStartDate || project.startDates?.[stepId] || stored.plannedStart;
    const rawFinish = canonicalStep.plannedDeadlineDate || project.deadlines?.[stepId] || stored.plannedFinish;
    const durationWorkingDays = Number(
      canonicalStep.plannedDurationWorkingDays || project.stepDurations?.[stepId] || stored.durationWorkingDays,
    ) || 0;
    const customTitle = project.customWorkflowSteps?.[stepId]?.title;
    const stepLabel = String(customTitle || stored.name || `Bước ${stepId}`).trim() || `Bước ${stepId}`;
    // A procedure is scheduled only when its complete window is available.
    // Other procedures may still be waiting for their individual schedule.
    if (!rawStart || !rawFinish || !durationWorkingDays) return null;
    const plannedStart = normalizeStoredScheduleDate(rawStart, `Ngày bắt đầu của ${stepLabel}`);
    const plannedFinish = normalizeStoredScheduleDate(rawFinish, `Ngày hoàn thành của ${stepLabel}`);
    if (plannedFinish < plannedStart) {
      fail("invalid-argument", `Ngày hoàn thành của ${stepLabel} không thể sớm hơn ngày bắt đầu.`);
    }
    return {
      id: stepId,
      name: stepLabel,
      plannedStart,
      plannedFinish,
      durationWorkingDays,
      dependencies: Array.isArray(stored.dependencies) ? stored.dependencies : [],
      assignee: String(project.stepAssignees?.[stepId] || ""),
    };
  }).filter(Boolean);
  if (!tasks.length) {
    fail("failed-precondition", "Cần lưu lịch cho ít nhất một thủ tục trước khi tạo Kế hoạch gốc hoặc Revision.");
  }
  const isComplete = tasks.length === workflowStepIds.length;
  const normalized = isComplete
    ? normalizeProposalSchedule({
      tasks,
      projectStart: normalizeOptionalStoredScheduleDate(
        canonicalSchedule?.projectStartDate || project.schedule?.projectStartDate,
        "Ngày bắt đầu dự án",
      ),
      projectFinish: normalizeOptionalStoredScheduleDate(
        canonicalSchedule?.projectEndDate || project.schedule?.projectEndDate,
        "Ngày hoàn thành dự án",
      ),
    }, project.customWorkflowSteps)
    : {
      projectStart: tasks.map(task => task.plannedStart).sort()[0],
      projectFinish: tasks.map(task => task.plannedFinish).sort().at(-1),
      projectDurationWorkingDays: 0,
      tasks,
    };
  const scheduledStepIds = new Set(tasks.map(task => task.id));
  const assignees = new Map(tasks.map(task => [String(task.id), task.assignee]));
  return {
    ...normalized,
    tasks: normalized.tasks.map(task => ({
      ...task,
      dependencies: isComplete
        ? task.dependencies
        : task.dependencies.filter(item => scheduledStepIds.has(String(item.predecessorId))),
      assignee: String(assignees.get(String(task.id)) || ""),
    })),
    workItemTargets: normalizeScheduleWorkItemTargets(
      canonicalSchedule?.workItemTargets || project.schedule?.workItemTargets,
    ).filter(target => scheduledStepIds.has(String(target.stepId))),
  };
}

function countAffectedMilestones(baseline, current) {
  if (!baseline?.tasks?.length) return current?.tasks?.length || 0;
  const original = new Map(baseline.tasks.map(task => [String(task.id), task]));
  const changedStepIds = new Set();
  current.tasks.forEach(task => {
    const previous = original.get(String(task.id));
    const changed = !previous ||
      previous.plannedStart !== task.plannedStart ||
      previous.plannedFinish !== task.plannedFinish ||
      Number(previous.durationWorkingDays) !== Number(task.durationWorkingDays) ||
      stableJson(previous.dependencies || []) !== stableJson(task.dependencies || []) ||
      String(previous.assignee || "") !== String(task.assignee || "");
    if (changed) changedStepIds.add(String(task.id));
  });
  const previousTargets = new Map((baseline.workItemTargets || []).map(target => [String(target.workItemId), target]));
  const currentTargets = new Map((current.workItemTargets || []).map(target => [String(target.workItemId), target]));
  new Set([...previousTargets.keys(), ...currentTargets.keys()]).forEach(workItemId => {
    const previous = previousTargets.get(workItemId);
    const next = currentTargets.get(workItemId);
    if (stableJson(previous || null) !== stableJson(next || null)) {
      changedStepIds.add(String(next?.stepId || previous?.stepId || ""));
    }
  });
  changedStepIds.delete("");
  return changedStepIds.size;
}

function assertProposalMatchesTemplateRevision(proposal, proposedSchedule, templateData) {
  const revision = Number(proposal?.template?.revision);
  if (!Number.isInteger(revision) || revision < 0 || !templateData) {
    fail("failed-precondition", "Không tìm thấy Revision mẫu tiến độ đã chọn.");
  }
  let scheduled;
  try {
    const template = ScheduleTemplate.validateScheduleTemplate(templateData);
    if (Number(template.revision) !== revision) {
      fail("failed-precondition", "Revision mẫu tiến độ đã chọn không khớp snapshot nguồn.");
    }
    const anchorDate = String(proposal?.template?.anchorDate || "");
    if (!anchorDate) fail("invalid-argument", "Đề xuất thiếu ngày neo của Revision mẫu.");
    const anchorYear = Number(anchorDate.slice(0, 4));
    scheduled = ScheduleTemplate.instantiateScheduleTemplate(template, anchorDate, {
      vietnamHolidayYears: [anchorYear - 1, anchorYear, anchorYear + 1],
    });
  } catch (error) {
    if (error?.code) throw error;
    fail("failed-precondition", error?.message || "Revision mẫu tiến độ không thể kiểm tra.");
  }
  const expectedById = new Map(scheduled.tasks.map(task => [String(task.id), task]));
  const appliedIds = new Set(proposedSchedule.tasks.map(task => String(task.id)));
  const seedOnly = proposal?.template?.seedOnly === true;
  proposedSchedule.tasks.forEach(task => {
    const expected = expectedById.get(String(task.id));
    const expectedDependencies = (expected?.dependencies || [])
      .filter(dependency => appliedIds.has(String(dependency.predecessorId)));
    if (!expected || (!seedOnly && (expected.plannedStart !== task.plannedStart || expected.plannedFinish !== task.plannedFinish ||
        Number(expected.durationWorkingDays) !== Number(task.durationWorkingDays))) ||
        stableJson(expectedDependencies) !== stableJson(task.dependencies || [])) {
      fail("failed-precondition", "Tiến độ đề xuất không khớp Revision mẫu đã chọn.", {
        templateRevision: revision,
        stepId: String(task.id),
      });
    }
  });
}

function buildCanonicalScheduleFromProposal({
  current,
  projectId,
  projectMarkerId,
  schedule,
  plan,
  actor,
  now,
}) {
  const existing = current && typeof current === "object" ? current : null;
  if (existing && (
    existing.schemaVersion !== 1 ||
    existing.id !== projectMarkerId ||
    existing.projectId !== projectId ||
    existing.projectMarkerId !== projectMarkerId
  )) {
    fail("failed-precondition", "Lịch deadline canonical không khớp dự án.");
  }
  const currentRevision = existing ? Number(existing.scheduleRevision) : 0;
  if (!Number.isInteger(currentRevision) || currentRevision < 0) {
    fail("failed-precondition", "Revision lịch deadline canonical hiện tại không hợp lệ.");
  }
  const scheduleRevision = currentRevision + 1;
  const existingSteps = existing?.stepSchedules && typeof existing.stepSchedules === "object" &&
    !Array.isArray(existing.stepSchedules)
    ? existing.stepSchedules
    : {};
  const stepSchedules = { ...existingSteps };
  schedule.tasks.forEach(task => {
    stepSchedules[String(task.id)] = {
      stepId: Number(task.id),
      plannedStartDate: task.plannedStart,
      plannedDurationWorkingDays: task.durationWorkingDays,
      plannedDeadlineDate: task.plannedFinish,
      scheduleRevision,
      lastPlanId: String(plan?.id || existingSteps[String(task.id)]?.lastPlanId || ""),
      updatedAt: now,
      updatedBy: actor.uid,
    };
  });
  return {
    schemaVersion: 1,
    id: projectMarkerId,
    projectId,
    projectMarkerId,
    scheduleRevision,
    activePlanId: typeof existing?.activePlanId === "string" ? existing.activePlanId : "",
    latestVersion: Number.isInteger(existing?.latestVersion) && existing.latestVersion >= 0
      ? existing.latestVersion
      : 0,
    projectStartDate: schedule.projectStart,
    projectEndDate: schedule.projectFinish,
    stepSchedules,
    workItemTargets: existing?.workItemTargets && typeof existing.workItemTargets === "object" &&
      !Array.isArray(existing.workItemTargets)
      ? existing.workItemTargets
      : {},
    updatedAt: now,
    updatedBy: actor.uid,
  };
}

function normalizeActor(actor) {
  const uid = String(actor?.uid || "").trim();
  if (!uid) fail("permission-denied", "Tài khoản không có quyền cập nhật dự án.");
  return { ...actor, uid, role: String(actor?.role || "").trim() };
}

async function assertProjectUpdateAccess({ db, transaction, actor, projectIds }) {
  if (hasPermission(actor, PERMISSIONS.PROJECT_UPDATE)) return;
  const allowed = await Promise.all(projectIds.map(projectId => hasProjectEditorAccess({
    db,
    transaction,
    projectId,
    uid: actor.uid,
  })));
  if (allowed.length && allowed.every(Boolean)) return;
  fail("permission-denied", "Tài khoản không có quyền cập nhật dự án được chọn.");
}

async function assertProjectScheduleManageAccess({ db, transaction, actor, projectIds }) {
  if (hasPermission(actor, PERMISSIONS.SCHEDULE_MANAGE)) return;
  const allowed = await Promise.all(projectIds.map(projectId => hasProjectRolePermission({
    db,
    transaction,
    projectId,
    uid: actor.uid,
    permission: PERMISSIONS.SCHEDULE_MANAGE,
  })));
  if (allowed.length && allowed.every(Boolean)) return;
  fail("permission-denied", "Tài khoản không có quyền sửa hoặc chấp nhận kế hoạch tiến độ.");
}

function currentState(snapshot) {
  if (!snapshot.exists) return { schemaVersion: 1, projects: [], revision: 0 };
  const data = snapshot.data() || {};
  if (!Array.isArray(data.projects) || !Number.isInteger(data.revision) || data.revision < 0) {
    fail("failed-precondition", "Dữ liệu dự án hiện tại không hợp lệ.");
  }
  return data;
}

function normalizeProjectArchiveInput(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail("invalid-argument", "Yêu cầu cập nhật trạng thái dự án không hợp lệ.");
  }
  const unsupported = Object.keys(value).filter(field => !["projectId", "archived", "expectedRevision", "reason"].includes(field));
  if (unsupported.length) {
    fail("invalid-argument", "Yêu cầu cập nhật trạng thái dự án chứa trường không được hỗ trợ.", {
      fields: unsupported.slice(0, 10),
    });
  }
  if (typeof value.archived !== "boolean") {
    fail("invalid-argument", "Trạng thái lưu trữ dự án không hợp lệ.");
  }
  const reason = String(value.reason || "").trim().normalize("NFC");
  if (!reason || reason.length > 1000 || /[\u0000-\u001F\u007F]/.test(reason)) {
    fail("invalid-argument", "Lý do cập nhật trạng thái dự án phải từ 1 đến 1000 ký tự.");
  }
  return {
    projectId: normalizeProjectId(value.projectId),
    archived: value.archived,
    expectedRevision: normalizeExpectedRevision(value.expectedRevision),
    reason,
  };
}

function projectLifecycleProjection(project) {
  return {
    lifecycleStatus: isProjectArchivedRecord(project) ? "archived" : "active",
    archived: isProjectArchivedRecord(project),
    archivedAt: project?.archivedAt || null,
    archivedByUid: project?.archivedByUid || "",
    archivedByName: project?.archivedByName || "",
    archiveReason: project?.archiveReason || "",
    restoredAt: project?.restoredAt || null,
    restoredByUid: project?.restoredByUid || "",
    restoredByName: project?.restoredByName || "",
    restoreReason: project?.restoreReason || "",
  };
}

function projectTimestampIso(value) {
  if (value?.toDate instanceof Function) return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
}

async function archiveProject({ db, actor, input, now = new Date() }) {
  if (!db?.runTransaction || !db?.doc || !db?.collection) {
    fail("failed-precondition", "Firestore chưa sẵn sàng.");
  }
  const normalizedActor = normalizeActor(actor);
  assertPermission(
    normalizedActor,
    PERMISSIONS.PROJECT_DELETE,
    "Chỉ Owner/Admin được lưu trữ hoặc khôi phục dự án.",
  );
  const normalized = normalizeProjectArchiveInput(input);
  const stateRef = db.doc(APP_STATE_PATH);
  const markerRef = db.collection(ACTIVE_PROJECTS_COLLECTION)
    .doc(projectMarkerIdForProject(normalized.projectId));
  const operation = normalized.archived ? "archive" : "restore";
  const splitWrite = isDualWriteEnabled(process.env);
  const splitProjectRef = splitWrite ? db.doc(projectDocumentPath(normalized.projectId)) : null;
  // Read the existing v2 work-item refs before the lifecycle transaction. The
  // legacy aggregate is still authoritative during dual-write, while this
  // projection keeps collection-group listeners from treating archived work as
  // active. A missing v2 tree is valid while a project is being backfilled.
  const splitWorkItemCollection = splitWrite && typeof db.collection === "function"
    ? db.collection(projectSubcollectionPath(normalized.projectId, "workItems")) : null;
  const splitWorkItems = typeof splitWorkItemCollection?.get === "function"
    ? (await splitWorkItemCollection.get()).docs || []
    : [];
  let savedProject;
  let nextRevision = 0;
  const timestamp = projectTimestampIso(now);

  await db.runTransaction(async transaction => {
    const [stateSnapshot, markerSnapshot] = await Promise.all([
      transaction.get(stateRef),
      transaction.get(markerRef),
    ]);
    const state = currentState(stateSnapshot);
    if (state.revision !== normalized.expectedRevision) {
      fail("failed-precondition", "Dữ liệu dự án đã thay đổi trên thiết bị khác. Hãy tải lại trước khi cập nhật kho lưu trữ.", {
        expectedRevision: normalized.expectedRevision,
        actualRevision: state.revision,
      });
    }
    const stateEnvelope = normalizeProjectEnvelope(state.projects);
    const projectIndex = stateEnvelope.projects.findIndex(
      project => normalizeProjectId(project?.id) === normalized.projectId,
    );
    if (projectIndex < 0) {
      fail("not-found", "Không tìm thấy dự án cần cập nhật.", { projectId: normalized.projectId });
    }
    // Chỉ validation sâu dự án đang archive/restore. Một bản archived legacy khác
    // không được làm hỏng thao tác vòng đời của dự án mục tiêu.
    const currentRawProject = stateEnvelope.projects[projectIndex];
    const currentProject = isProjectArchivedRecord(currentRawProject)
      ? currentRawProject
      : normalizeProjects([currentRawProject]).projects[0];
    const currentStatus = isProjectArchivedRecord(currentProject) ? "archived" : "active";
    const expectedStatus = normalized.archived ? "active" : "archived";
    if (currentStatus !== expectedStatus) {
      fail(
        "failed-precondition",
        normalized.archived ? "Dự án đã được lưu trữ." : "Dự án đang hoạt động.",
      );
    }
    if (markerSnapshot.exists) {
      if (!isValidActiveProjectMarker(markerSnapshot.data() || {}, normalized.projectId)) {
        fail("failed-precondition", "Marker hoạt động của dự án không hợp lệ.", {
          projectId: normalized.projectId,
        });
      }
    }

    const updatedProject = {
      ...currentProject,
      lifecycleStatus: normalized.archived ? "archived" : "active",
      archived: normalized.archived,
      archivedAt: normalized.archived ? timestamp : (currentProject.archivedAt || null),
      archivedByUid: normalized.archived ? normalizedActor.uid : (currentProject.archivedByUid || ""),
      archivedByName: normalized.archived ? String(normalizedActor.displayName || "Người dùng nội bộ") : (currentProject.archivedByName || ""),
      archiveReason: normalized.archived ? normalized.reason : (currentProject.archiveReason || ""),
      restoredAt: normalized.archived ? (currentProject.restoredAt || null) : timestamp,
      restoredByUid: normalized.archived ? (currentProject.restoredByUid || "") : normalizedActor.uid,
      restoredByName: normalized.archived ? (currentProject.restoredByName || "") : String(normalizedActor.displayName || "Người dùng nội bộ"),
      restoreReason: normalized.archived ? (currentProject.restoreReason || "") : normalized.reason,
      updatedAt: timestamp,
      updatedBy: normalizedActor.uid,
    };
    stateEnvelope.projects[projectIndex] = updatedProject;
    nextRevision = state.revision + 1;
    transaction.set(stateRef, {
      schemaVersion: 1,
      projects: stateEnvelope.projects,
      revision: nextRevision,
      updatedAt: now,
      updatedBy: normalizedActor.uid,
    }, { merge: false });
    if (splitProjectRef) {
      transaction.set(splitProjectRef, {
        schemaVersion: INDEX_SCHEMA_VERSION,
        id: normalized.projectId,
        lifecycleStatus: updatedProject.lifecycleStatus,
        archived: updatedProject.archived,
        archivedAt: updatedProject.archivedAt,
        archivedByUid: updatedProject.archivedByUid,
        archivedByName: updatedProject.archivedByName,
        archiveReason: updatedProject.archiveReason,
        restoredAt: updatedProject.restoredAt,
        restoredByUid: updatedProject.restoredByUid,
        restoredByName: updatedProject.restoredByName,
        restoreReason: updatedProject.restoreReason,
        updatedAt: now,
        updatedBy: normalizedActor.uid,
      }, { merge: true });
      splitWorkItems.forEach(snapshot => transaction.set(snapshot.ref, {
        projectLifecycleStatus: updatedProject.lifecycleStatus,
      }, { merge: true }));
    }
    if (normalized.archived) {
      transaction.delete(markerRef);
    } else if (!markerSnapshot.exists) {
      transaction.create(markerRef, buildActiveProjectMarker({
        projectId: normalized.projectId,
        actorUid: normalizedActor.uid,
        activatedAt: now,
        sourceStateRevision: nextRevision,
      }));
    }
    savedProject = updatedProject;
  });

  return {
    ok: true,
    operation,
    projectId: normalized.projectId,
    revision: nextRevision,
    project: savedProject,
  };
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
  const normalizedActor = normalizeActor(actor);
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
    if (isProjectArchivedRecord(project)) {
      if (!['owner', 'admin'].includes(String(normalizedActor.role || '').trim().toLowerCase())) {
        fail("permission-denied", "Chỉ Owner/Admin được chỉnh sửa Comment của dự án đã lưu trữ.");
      }
    } else {
      await assertProjectUpdateAccess({
        db,
        transaction,
        actor: normalizedActor,
        projectIds: [projectId],
      });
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
    if (isDualWriteEnabled(process.env)) {
      // Comments are project metadata from the legacy aggregate. Keep the
      // exact keyed shape in v2 while the UI still consumes itemComments;
      // this prevents a successful comment save from disappearing for a
      // dual-read client.
      transaction.set(db.doc(projectDocumentPath(projectId)), {
        schemaVersion: INDEX_SCHEMA_VERSION,
        id: projectId,
        itemComments,
        updatedAt: now,
        updatedBy: normalizedActor.uid,
      }, { merge: true });
    }
    return { ok: true, revision: nextRevision, comment };
  });
}

async function saveProjectsAggregate({
  db,
  actor,
  projects,
  archivedProjectIds = [],
  expectedRevision,
  now = new Date(),
}) {
  if (!db?.runTransaction || !db?.doc || !db?.collection) {
    fail("failed-precondition", "Firestore chưa sẵn sàng.");
  }
  const normalizedActor = normalizeActor(actor);
  const revision = normalizeExpectedRevision(expectedRevision);
  const requested = normalizeProjectEnvelope(projects);
  const splitWrite = isDualWriteEnabled(process.env);
  const splitRead = isSplitEnabled(process.env);
  const splitCutover = isCutoverEnabled(process.env);
  const splitReady = isProjectDataSplitReady(process.env);
  if (splitCutover && !splitWrite) {
    fail("failed-precondition", "Không thể bật cut-over khi dual-write chưa được bật.");
  }
  if (splitCutover && !splitRead) {
    fail("failed-precondition", "Không thể bật cut-over khi dual-read chưa được bật.");
  }
  if (splitCutover && !splitReady) {
    fail("failed-precondition", "Chưa xác nhận readiness để chuyển sang Schema v2.");
  }
  if (!Array.isArray(archivedProjectIds) || archivedProjectIds.length > 20) {
    fail("invalid-argument", "Danh sách dự án lưu trữ cần chỉnh sửa không hợp lệ.");
  }
  const archivedMutationIds = new Set(archivedProjectIds.map(normalizeProjectId));
  if (archivedMutationIds.size !== archivedProjectIds.length || archivedMutationIds.has("")) {
    fail("invalid-argument", "Danh sách dự án lưu trữ cần chỉnh sửa không hợp lệ.");
  }
  if (archivedMutationIds.size && !["owner", "admin"].includes(String(normalizedActor.role || "").trim().toLowerCase())) {
    fail("permission-denied", "Chỉ Owner/Admin được chỉnh sửa dự án đã lưu trữ.");
  }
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
    const authoritativeEnvelope = normalizeProjectEnvelope(state.projects);
    const authoritativePreviousProjects = authoritativeEnvelope.projects;
    const normalizedPreviousProjects = authoritativePreviousProjects.map(project => (
      isProjectArchivedRecord(project)
        ? project
        : normalizeProjects([project]).projects[0]
    ));
    const previousIds = new Set(normalizedPreviousProjects.map(project => normalizeProjectId(project?.id)));
    const removedIds = [...previousIds].filter(projectId => !requested.ids.has(projectId));
    if (removedIds.length) {
      fail(
        "failed-precondition",
        "Không được xóa dự án qua thao tác lưu chung. Hãy dùng chức năng xóa có lưu lịch sử.",
        { projectIds: removedIds.slice(0, 10) },
      );
    }

    const newIds = [...requested.ids].filter(projectId => !previousIds.has(projectId));
    const previousById = new Map(
      normalizedPreviousProjects.map(project => [normalizeProjectId(project?.id), project]),
    );
    const authoritativePreviousById = new Map(
      authoritativePreviousProjects.map(project => [normalizeProjectId(project?.id), project]),
    );
    const requestedNextById = new Map(
      requested.projects.map(project => [normalizeProjectId(project?.id), project]),
    );
    const requestedChangedExistingIds = normalizedPreviousProjects
      .map(project => normalizeProjectId(project?.id))
      .filter(projectId => (
        stableJson(previousById.get(projectId)) !== stableJson(requestedNextById.get(projectId))
      ));
    const requestedArchivedChangedIds = requestedChangedExistingIds.filter(
      projectId => isProjectArchivedRecord(previousById.get(projectId)),
    );
    const requestedActiveChangedIds = requestedChangedExistingIds.filter(
      projectId => !isProjectArchivedRecord(previousById.get(projectId)),
    );
    for (const projectId of archivedMutationIds) {
      if (!isProjectArchivedRecord(previousById.get(projectId))) {
        fail("failed-precondition", "Chỉ được khai báo chỉnh sửa đối với dự án đang lưu trữ.", {
          projectId,
        });
      }
    }
    // Một thao tác chỉ nhắm vào kho lưu trữ phải bị từ chối. Khi client đồng thời
    // lưu dự án active/new, snapshot archived cũ được bỏ qua và bản authoritative
    // trên server được giữ nguyên để không gây xung đột giả cho dự án đang sửa.
    const unapprovedArchivedChangedIds = requestedArchivedChangedIds.filter(
      projectId => !archivedMutationIds.has(projectId),
    );
    if (unapprovedArchivedChangedIds.length && !requestedActiveChangedIds.length && !newIds.length) {
      fail(
        "failed-precondition",
        "Dự án đã lưu trữ chỉ được khôi phục trước khi chỉnh sửa.",
        { projectIds: unapprovedArchivedChangedIds.slice(0, 10) },
      );
    }
    // Tạo hoặc sửa dự án vẫn gửi aggregate đầy đủ từ client. Nếu một bản lưu trữ cũ còn
    // trạng thái cục bộ chưa đồng bộ (hoặc lệch snapshot trên client), giữ nguyên bản authoritative
    // trên server cho các dự án lưu trữ để thay đổi không liên quan không chặn dự án đang hoạt động.
    const mergedProjects = requested.projects.map(project => {
      const projectId = normalizeProjectId(project?.id);
      const previous = previousById.get(projectId);
      if (!isProjectArchivedRecord(previous)) return project;
      const authoritativePrevious = authoritativePreviousById.get(projectId);
      return archivedMutationIds.has(projectId)
        ? mergeArchivedProjectMetadata(authoritativePrevious, project)
        : authoritativePrevious;
    });
    // Dự án active/new phải qua validation sâu. Dự án archived không phải đích
    // thao tác được giữ nguyên raw từ server để dữ liệu legacy không chặn dự án khác.
    const nextProjects = mergedProjects.map(project => {
      const projectId = normalizeProjectId(project?.id);
      return isProjectArchivedRecord(previousById.get(projectId))
        ? project
        : normalizeProjects([project]).projects[0];
    });
    const persistedProjects = nextProjects;
    if (Buffer.byteLength(JSON.stringify(persistedProjects), "utf8") > MAX_AGGREGATE_BYTES) {
      fail("payload-too-large", "Dữ liệu dự án vượt quá giới hạn cho phép sau khi đồng bộ.");
    }
    const nextById = new Map(
      nextProjects.map(project => [normalizeProjectId(project?.id), project]),
    );
    const changedExistingIds = normalizedPreviousProjects
      .map(project => normalizeProjectId(project?.id))
      .filter(projectId => (
        stableJson(previousById.get(projectId)) !== stableJson(nextById.get(projectId))
      ));
    if (changedExistingIds.length) {
      const lifecycleChangedIds = changedExistingIds.filter(projectId => {
        const previous = normalizedPreviousProjects.find(project => normalizeProjectId(project?.id) === projectId);
        const next = nextById.get(projectId);
        return stableJson(projectLifecycleProjection(previous)) !== stableJson(projectLifecycleProjection(next));
      });
      if (lifecycleChangedIds.length) {
        fail(
          "failed-precondition",
          "Không được thay đổi trạng thái lưu trữ qua thao tác lưu chung. Hãy dùng chức năng lưu trữ hoặc khôi phục.",
          { projectIds: lifecycleChangedIds.slice(0, 10) },
        );
      }
      const archivedChangedIds = changedExistingIds.filter(projectId => {
        const previous = normalizedPreviousProjects.find(project => normalizeProjectId(project?.id) === projectId);
        return isProjectArchivedRecord(previous) && !archivedMutationIds.has(projectId);
      });
      if (archivedChangedIds.length) {
        fail(
          "failed-precondition",
          "Dự án đã lưu trữ chỉ được khôi phục trước khi chỉnh sửa.",
          { projectIds: archivedChangedIds.slice(0, 10) },
        );
      }
      await assertProjectUpdateAccess({
        db,
        transaction,
        actor: normalizedActor,
        projectIds: changedExistingIds,
      });
      const scheduleChangedIds = changedExistingIds.filter(projectId => hasProjectScheduleChange(
        previousById.get(projectId),
        nextById.get(projectId),
      ));
      if (scheduleChangedIds.length) {
        await assertProjectScheduleManageAccess({
          db,
          transaction,
          actor: normalizedActor,
          projectIds: scheduleChangedIds,
        });
        scheduleChangedIds.forEach(projectId => {
          assertProposalAcceptanceUsesDedicatedRpc(
            previousById.get(projectId),
            nextById.get(projectId),
          );
          assertScheduleVersionUsesDedicatedRpc(
            previousById.get(projectId),
            nextById.get(projectId),
          );
        });
      }
    }
    if (newIds.length) {
      assertPermission(
        actor,
        PERMISSIONS.PROJECT_CREATE,
        "Tài khoản không có quyền tạo dự án.",
      );
      const archivedNewIds = newIds.filter(
        projectId => isProjectArchivedRecord(requestedNextById.get(projectId)),
      );
      if (archivedNewIds.length) {
        fail(
          "failed-precondition",
          "Dự án mới phải được tạo ở trạng thái hoạt động; chỉ lưu trữ qua chức năng riêng.",
          { projectIds: archivedNewIds.slice(0, 10) },
        );
      }
    }
    if (!changedExistingIds.length && !newIds.length) {
      const canUpdateAnyProject = await Promise.all(normalizedPreviousProjects.map(project => (
        hasProjectEditorAccess({
          db,
          transaction,
          projectId: normalizeProjectId(project?.id),
          uid: normalizedActor.uid,
        })
      )));
      if (!hasPermission(actor, PERMISSIONS.PROJECT_CREATE) &&
          !hasPermission(actor, PERMISSIONS.PROJECT_UPDATE) &&
          !canUpdateAnyProject.some(Boolean)) {
        fail("permission-denied", "Tài khoản không có quyền lưu dữ liệu dự án.");
      }
    }
    const markerPlans = [];
    for (const projectId of newIds) {
      const tombstoneRef = db.collection(DELETED_PROJECTS_COLLECTION)
        .doc(tombstoneIdForProject(projectId));
      const markerRef = db.collection(ACTIVE_PROJECTS_COLLECTION)
        .doc(projectMarkerIdForProject(projectId));
      const receiptRef = db.collection(PERMANENT_DELETION_RECEIPTS_COLLECTION)
        .doc(tombstoneIdForProject(projectId));
      const [tombstoneSnapshot, markerSnapshot, receiptSnapshot] = await Promise.all([
        transaction.get(tombstoneRef),
        transaction.get(markerRef),
        transaction.get(receiptRef),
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
      if (receiptSnapshot.exists) {
        fail(
          "failed-precondition",
          "Mã dự án đã được xóa vĩnh viễn và không được phép tái sử dụng.",
          { projectId },
        );
      }
      markerPlans.push({ markerRef, projectId });
    }

    const existingActiveIds = nextProjects
      .filter(project => !isProjectArchivedRecord(project))
      .map(p => normalizeProjectId(p?.id))
      .filter(id => Boolean(id) && !newIds.includes(id));
    for (const projectId of existingActiveIds) {
      const markerRef = db.collection(ACTIVE_PROJECTS_COLLECTION)
        .doc(projectMarkerIdForProject(projectId));
      const markerSnapshot = await transaction.get(markerRef);
      if (markerSnapshot.exists) {
        if (!isValidActiveProjectMarker(markerSnapshot.data() || {}, projectId)) {
          fail("failed-precondition", "Marker hoạt động của dự án không hợp lệ.", { projectId });
        }
      } else {
        markerPlans.push({ markerRef, projectId });
      }
    }

    const nextRevision = state.revision + 1;
    const splitTargets = [...new Set([...newIds, ...changedExistingIds])]
      .map(projectId => nextProjects.find(project => normalizeProjectId(project?.id) === projectId))
      .filter(Boolean);
    let splitSnapshots = [];
    if (splitWrite) {
      splitSnapshots = await Promise.all(splitTargets.map(async project => {
        const splitId = projectIdentity(project);
        const detailRef = db.doc(projectDocumentPath(splitId));
        const previousProject = previousById.get(normalizeProjectId(project?.id));
        const snapshot = await transaction.get(detailRef);
        const split = buildSplitAggregateDelta(previousProject, project, snapshot, {
          isNew: newIds.includes(normalizeProjectId(project?.id)),
        });
        return { project, splitId, split, snapshot };
      }));
    }
    if (splitWrite) {
      const removedRows = splitSnapshots.flatMap(entry => [
        ...entry.split.removedRows.workItems,
        ...entry.split.removedRows.history,
        ...entry.split.removedRows.results,
      ]);
      if (removedRows.length) {
        fail(
          "failed-precondition",
          "Không thể xóa dữ liệu con qua lưu aggregate trong giai đoạn Schema v2. Hãy dùng API nghiệp vụ chuyên biệt để xóa an toàn.",
          { removedRowCount: removedRows.length },
        );
      }
      const estimatedWriteCount = 1 + markerPlans.length + splitSnapshots.reduce((total, entry) => (
        total + 1 + (entry.split.writeSchedule ? 1 : 0) + entry.split.workItemsToWrite.length
          + entry.split.historyToWrite.length + entry.split.resultsToWrite.length
      ), 0);
      if (estimatedWriteCount > MAX_SPLIT_TRANSACTION_WRITES) {
        fail(
          "failed-precondition",
          `Thao tác đồng bộ cần ${estimatedWriteCount} lượt ghi, vượt ngưỡng an toàn transaction. Hãy chia nhỏ thao tác hoặc dùng API nghiệp vụ theo từng dự án.`,
          { estimatedWriteCount, maxWrites: MAX_SPLIT_TRANSACTION_WRITES },
        );
      }
      splitSnapshots = await Promise.all(splitSnapshots.map(async entry => {
        const itemSnapshots = await Promise.all(entry.split.workItemsToWrite.map(async item => ({
          item,
          snapshot: await transaction.get(db.doc(`${projectSubcollectionPath(entry.splitId, "workItems")}/${item.id}`)),
        })));
        return { ...entry, itemSnapshots };
      }));
    }
    const persistedStateProjects = splitCutover
      ? nextProjects.map(buildProjectIndexEntry)
      : persistedProjects;
    if (splitCutover) assertIndexSize(persistedStateProjects);
    transaction.set(stateRef, {
      schemaVersion: splitCutover ? INDEX_SCHEMA_VERSION : 1,
      projects: persistedStateProjects,
      revision: nextRevision,
      updatedAt: now,
    }, { merge: false });
    if (splitWrite) {
      for (const { project, splitId, split, snapshot, itemSnapshots } of splitSnapshots) {
        const projectRevision = Number(snapshot?.exists ? snapshot.data()?.revision : 0) + 1;
        const splitProjectRoot = buildSplitProjectRoot(split.project, project, snapshot);
        splitProjectRoot.revision = projectRevision;
        splitProjectRoot.updatedAt = now;
        splitProjectRoot.updatedBy = normalizedActor.uid;
        splitProjectRoot.splitProjectionComplete = Boolean(
          split.projectionComplete || split.canMarkProjectionComplete,
        );
        transaction.set(db.doc(projectDocumentPath(splitId)), splitProjectRoot, { merge: false });
        if (split.writeSchedule) {
          transaction.set(db.doc(`${projectSubcollectionPath(splitId, "schedules")}/current`), split.schedule, { merge: false });
        }
        for (const { item, snapshot: itemSnapshot } of itemSnapshots) {
          const existing = itemSnapshot?.exists ? itemSnapshot.data() || {} : null;
          const nextItem = existing
            ? { ...existing, ...item, id: item.id, projectId: splitId, projectLifecycleStatus: split.project.lifecycleStatus }
            : item;
          transaction.set(db.doc(`${projectSubcollectionPath(splitId, "workItems")}/${item.id}`), nextItem, { merge: false });
        }
        for (const entry of split.historyToWrite) {
          transaction.set(db.doc(`${projectSubcollectionPath(splitId, "history")}/${entry.id}`), entry, { merge: false });
        }
        for (const entry of split.resultsToWrite) {
          transaction.set(db.doc(`${projectSubcollectionPath(splitId, "results")}/${entry.id}`), entry, { merge: false });
        }
      }
    }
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

async function acceptProjectScheduleProposal({
  db,
  actor,
  projectId,
  proposalId,
  expectedRevision,
  reason,
  now = new Date(),
}) {
  if (!db?.runTransaction || !db?.doc || !db?.collection) {
    fail("failed-precondition", "Firestore chưa sẵn sàng.");
  }
  const normalizedActor = normalizeActor(actor);
  const normalizedProjectId = normalizeProjectId(projectId);
  const normalizedProposalId = normalizeProposalId(proposalId);
  const revision = normalizeExpectedRevision(expectedRevision);
  const normalizedReason = normalizeScheduleReason(reason);
  const stateRef = db.doc(APP_STATE_PATH);
  const projectMarkerId = projectMarkerIdForProject(normalizedProjectId);
  const canonicalScheduleRef = db.collection(PROJECT_SCHEDULE_COLLECTION).doc(projectMarkerId);

  const assertMayManageProposal = async (transaction = null) => {
    if (hasPermission(normalizedActor, PERMISSIONS.SCHEDULE_MANAGE)) return;
    const allowed = await hasProjectRolePermission({
      db,
      transaction,
      projectId: normalizedProjectId,
      uid: normalizedActor.uid,
      permission: PERMISSIONS.SCHEDULE_MANAGE,
    });
    if (allowed) return;
    fail("permission-denied", "Tài khoản không có quyền chấp nhận đề xuất tiến độ.");
  };

  return db.runTransaction(async transaction => {
    const [snapshot, canonicalScheduleSnapshot] = await Promise.all([
      transaction.get(stateRef),
      transaction.get(canonicalScheduleRef),
    ]);
    await assertMayManageProposal(transaction);
    const state = currentState(snapshot);
    if (state.revision !== revision) {
      fail("failed-precondition", "Dữ liệu dự án đã thay đổi trên thiết bị khác.", {
        expectedRevision: revision,
        actualRevision: state.revision,
      });
    }
    const normalized = normalizeProjects(state.projects);
    const project = normalized.projects.find(
      item => normalizeProjectId(item?.id) === normalizedProjectId,
    );
    if (!project) fail("not-found", "Dự án không còn tồn tại.");
    const proposals = Array.isArray(project.schedule?.proposals)
      ? project.schedule.proposals
      : [];
    const proposal = proposals.find(item => (
      item && String(item.id || "") === normalizedProposalId && item.status === "draft"
    ));
    if (!proposal) {
      fail("failed-precondition", "Đề xuất tiến độ không còn ở trạng thái chờ chấp nhận.");
    }
    const proposedSchedule = normalizeProposalSchedule(proposal.proposedSchedule, project.customWorkflowSteps);
    if (proposal.type === "template" && Number(proposal.template?.revision) >= 0) {
      const templateRevision = Number(proposal.template.revision);
      const templateRevisionRef = db.doc(templateRevision > 0
        ? `${COLLECTIONS.scheduleTemplates}/${ScheduleTemplate.TEMPLATE_ID}/revisions/${templateRevision}`
        : `${COLLECTIONS.scheduleTemplates}/${ScheduleTemplate.TEMPLATE_ID}`);
      const templateRevisionSnapshot = await transaction.get(templateRevisionRef);
      assertProposalMatchesTemplateRevision(
        proposal,
        proposedSchedule,
        templateRevisionSnapshot.exists
          ? templateRevisionSnapshot.data()
          : templateRevision === 0
            ? ScheduleTemplate.createDefaultScheduleTemplate()
            : null,
      );
    }
    const proposedWorkflowStepIds = proposal.type === "template"
      ? normalizeProjectWorkflowStepIds(proposal.workflowStepIds, project.customWorkflowSteps).map(String)
      : null;
    if (proposedWorkflowStepIds && (
      proposedWorkflowStepIds.length !== proposedSchedule.tasks.length ||
      proposedSchedule.tasks.some(task => !proposedWorkflowStepIds.includes(task.id))
    )) {
      fail("invalid-argument", "Thủ tục của đề xuất mẫu không khớp với lịch gợi ý.");
    }

    const tasks = {};
    const startDates = {};
    const deadlines = {};
    const stepDurations = {};
    proposedSchedule.tasks.forEach(task => {
      startDates[task.id] = task.plannedStart;
      deadlines[task.id] = task.plannedFinish;
      stepDurations[task.id] = task.durationWorkingDays;
      tasks[task.id] = {
        plannedStart: task.plannedStart,
        plannedFinish: task.plannedFinish,
        durationWorkingDays: task.durationWorkingDays,
        dependencies: task.dependencies.map(dependency => ({ ...dependency })),
      };
    });
    project.startDates = { ...(project.startDates || {}), ...startDates };
    project.deadlines = { ...(project.deadlines || {}), ...deadlines };
    project.stepDurations = { ...(project.stepDurations || {}), ...stepDurations };
    project.schedule = project.schedule || {};
    project.schedule.tasks = { ...(project.schedule.tasks || {}), ...tasks };
    if (proposedWorkflowStepIds) project.workflowStepIds = proposedWorkflowStepIds.map(Number);
    // Chấp nhận đề xuất chỉ cập nhật lịch đang làm việc. Baseline/Revision được
    // xác lập bằng thao tác lưu riêng để khung mẫu không tự biến thành Baseline.
    const plan = null;
    if (proposal.template && typeof proposal.template === "object") {
      const nowIso = isoTimestamp(now);
      project.schedule.template = {
        ...proposal.template,
        selectedAt: nowIso,
        selectedBy: normalizedActor.uid,
      };
      project.schedule.selectedTemplateRevision = Number(proposal.template.revision) || 0;
    }
    proposal.status = "accepted";
    proposal.confirmed = true;
    proposal.confirmedAt = isoTimestamp(now);
    proposal.confirmedBy = normalizedActor.uid;
    proposal.reason = normalizedReason;
    proposal.proposedSchedule = proposedSchedule;
    proposal.acceptedSchedule = proposedSchedule;

    const canonicalSchedule = buildCanonicalScheduleFromProposal({
      current: canonicalScheduleSnapshot.exists ? canonicalScheduleSnapshot.data() : null,
      projectId: normalizedProjectId,
      projectMarkerId,
      schedule: proposedSchedule,
      plan,
      actor: normalizedActor,
      now,
    });

    const nextProjects = normalizeProjects(normalized.projects).projects;
    const nextRevision = state.revision + 1;
    transaction.set(canonicalScheduleRef, canonicalSchedule, { merge: false });
    transaction.set(stateRef, {
      schemaVersion: 1,
      projects: nextProjects,
      revision: nextRevision,
      updatedAt: now,
      updatedBy: normalizedActor.uid,
    }, { merge: false });
    mirrorScheduleMutation({
      db,
      transaction,
      projectId: normalizedProjectId,
      schedule: { ...canonicalSchedule, id: "current" },
      plan,
      now,
    });
    return {
      ok: true,
      revision: nextRevision,
      project: nextProjects.find(item => normalizeProjectId(item?.id) === normalizedProjectId),
      plan,
    };
  });
}

async function saveProjectScheduleVersion({
  db,
  actor,
  projectId,
  expectedRevision,
  kind,
  revisionName = "",
  setAsBaseline = false,
  directChangeCount = 0,
  now = new Date(),
}) {
  if (!db?.runTransaction || !db?.doc || !db?.collection) {
    fail("failed-precondition", "Firestore chưa sẵn sàng.");
  }
  const normalizedActor = normalizeActor(actor);
  const normalizedProjectId = normalizeProjectId(projectId);
  const revision = normalizeExpectedRevision(expectedRevision);
  const normalizedKind = String(kind || "").trim().toLowerCase();
  if (!['baseline', 'revision'].includes(normalizedKind)) {
    fail("invalid-argument", "Loại phiên bản tiến độ không hợp lệ.");
  }
  const customName = normalizeRevisionName(revisionName);
  const shouldSetAsBaseline = normalizedKind === "baseline" || setAsBaseline === true;
  const normalizedDirectCount = Number(directChangeCount);
  if (!Number.isInteger(normalizedDirectCount) || normalizedDirectCount < 0 || normalizedDirectCount > MAX_PROJECT_WORKFLOW_STEPS) {
    fail("invalid-argument", "Số mốc thay đổi trực tiếp không hợp lệ.");
  }
  const stateRef = db.doc(APP_STATE_PATH);
  const canonicalScheduleRef = db.collection(PROJECT_SCHEDULE_COLLECTION)
    .doc(projectMarkerIdForProject(normalizedProjectId));

  return db.runTransaction(async transaction => {
    if (!hasPermission(normalizedActor, PERMISSIONS.SCHEDULE_MANAGE)) {
      const allowed = await hasProjectRolePermission({
        db,
        transaction,
        projectId: normalizedProjectId,
        uid: normalizedActor.uid,
        permission: PERMISSIONS.SCHEDULE_MANAGE,
      });
      if (!allowed) fail("permission-denied", "Tài khoản không có quyền lưu phiên bản tiến độ.");
    }
    const [snapshot, canonicalScheduleSnapshot] = await Promise.all([
      transaction.get(stateRef),
      transaction.get(canonicalScheduleRef),
    ]);
    const state = currentState(snapshot);
    if (state.revision !== revision) {
      fail("failed-precondition", "Dữ liệu dự án đã thay đổi trên thiết bị khác.", {
        expectedRevision: revision,
        actualRevision: state.revision,
      });
    }
    const normalized = normalizeProjects(state.projects);
    const project = normalized.projects.find(item => normalizeProjectId(item?.id) === normalizedProjectId);
    if (!project) fail("not-found", "Dự án không còn tồn tại.");
    project.schedule = project.schedule || {};
    const plans = confirmedSchedulePlans(project);
    const hasBaseline = plans.some(plan => plan.kind === "baseline" || Number(plan.version) === 0);
    if (normalizedKind === "baseline" && hasBaseline) {
      fail("failed-precondition", "Kế hoạch gốc của dự án đã được xác lập và không thể ghi đè.");
    }
    if (normalizedKind === "revision" && !hasBaseline) {
      fail("failed-precondition", "Cần xác lập Kế hoạch gốc trước khi tạo Revision.");
    }

    const schedule = scheduleSnapshotFromProject(
      project,
      canonicalScheduleSnapshot.exists ? canonicalScheduleSnapshot.data() : null,
    );
    const version = normalizedKind === "baseline"
      ? 0
      : plans.reduce((highest, plan) => Math.max(highest, Number(plan.version) || 0), 0) + 1;
    const configuredBaselinePlanId = String(project.schedule.baselinePlanId || "");
    const baseline = plans.find(plan => String(plan?.id || "") === configuredBaselinePlanId)
      || plans.find(plan => plan.kind === "baseline" || Number(plan.version) === 0);
    const latestPlan = plans.at(-1);
    const changedSinceLatestCount = normalizedKind === "revision"
      ? countAffectedMilestones(latestPlan, schedule)
      : 0;
    if (normalizedKind === "revision" && changedSinceLatestCount === 0) {
      fail("failed-precondition", "Tiến độ hiện tại không có thay đổi so với Revision đã chốt gần nhất.");
    }
    const affectedMilestoneCount = normalizedKind === "revision"
      ? countAffectedMilestones(baseline, schedule)
      : 0;
    const name = normalizedKind === "baseline"
      ? "Kế hoạch gốc"
      : `R${version}${customName ? ` - ${customName}` : ""}`;
    const plan = {
      id: `${normalizedProjectId}_v${version}`,
      schemaVersion: 2,
      projectId: normalizedProjectId,
      kind: normalizedKind,
      version,
      name,
      revisionName: normalizedKind === "revision" ? customName : "",
      setAsBaseline: shouldSetAsBaseline,
      reason: normalizedKind === "baseline" ? "Xác nhận Kế hoạch gốc" : (customName || `Lưu Revision R${version}`),
      createdAt: isoTimestamp(now),
      createdBy: normalizedActor.uid,
      changedMilestoneCount: normalizedKind === "revision"
        ? Math.min(Math.max(1, normalizedDirectCount), changedSinceLatestCount)
        : 0,
      affectedMilestoneCount,
      projectStart: schedule.projectStart,
      projectFinish: schedule.projectFinish,
      projectDurationWorkingDays: schedule.projectDurationWorkingDays,
      tasks: schedule.tasks.map(task => ({
        ...task,
        dependencies: task.dependencies.map(dependency => ({ ...dependency })),
      })),
      workItemTargets: schedule.workItemTargets.map(target => ({ ...target })),
    };
    project.schedule.planVersions = plans.concat(plan);
    project.schedule.baselinePlanId = shouldSetAsBaseline ? plan.id : (baseline?.id || plan.id);
    project.schedule.activePlanId = plan.id;

    const versionRef = db.collection(PROJECT_SCHEDULE_VERSION_COLLECTION).doc(plan.id);
    transaction.create(versionRef, plan);
    const nextProjects = normalizeProjects(normalized.projects).projects;
    const nextRevision = state.revision + 1;
    transaction.set(stateRef, {
      schemaVersion: 1,
      projects: nextProjects,
      revision: nextRevision,
      updatedAt: now,
      updatedBy: normalizedActor.uid,
    }, { merge: false });
    mirrorScheduleMutation({
      db,
      transaction,
      projectId: normalizedProjectId,
      schedule: canonicalScheduleSnapshot.exists
        ? { ...(canonicalScheduleSnapshot.data() || {}), id: "current" }
        : null,
      plan,
      now,
    });
    return {
      ok: true,
      revision: nextRevision,
      project: nextProjects.find(item => normalizeProjectId(item?.id) === normalizedProjectId),
      plan,
    };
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
    const project = normalized.projects.find(
      item => normalizeProjectId(item?.id) === normalizedProjectId,
    );
    if (!project || tombstoneSnapshot.exists) {
      fail("not-found", "Dự án không còn tồn tại hoặc đã bị xóa.");
    }
    if (isProjectArchivedRecord(project)) {
      fail("failed-precondition", "Dự án đã lưu trữ phải được khôi phục trước khi thao tác.", {
        projectId: normalizedProjectId,
      });
    }
    if (markerSnapshot.exists) {
      if (!isValidActiveProjectMarker(markerSnapshot.data() || {}, normalizedProjectId)) {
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
  MAX_PROJECT_WORKFLOW_STEPS,
  MAX_AGGREGATE_BYTES,
  MAX_COMMENT_LENGTH,
  MAX_PROJECTS,
  cloneSafeJson,
  isProjectArchivedRecord,
  mergeArchivedProjectMetadata,
  normalizeExpectedRevision,
  normalizeProjectCommentInput,
  normalizeProjectArchiveInput,
  normalizeProjectWorkflowRequirements,
  normalizeProjectWorkflowStepIds,
  normalizeCustomWorkflowSteps,
  normalizeProjects,
  acceptProjectScheduleProposal,
  saveProjectScheduleVersion,
  archiveProject,
  ensureActiveProjectMarker,
  saveProjectComment,
  saveProjectsAggregate,
};
