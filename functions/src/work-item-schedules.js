"use strict";

const crypto = require("node:crypto");
const { fail } = require("./errors");
const {
  APP_STATE_PATH,
  assertProjectActive,
  normalizeProjectId,
  projectMarkerIdForProject,
} = require("./deleted-projects");
const {
  getWorkItemCatalogEntry,
  legacyWorkItemStatus,
} = require("./work-item-catalog");
const { PERMISSIONS, hasPermission } = require("./permissions");
const { hasProjectRolePermission } = require("./governance");
const { mirrorScheduleMutation } = require("./project-data-split");

const PROJECT_SCHEDULE_COLLECTION = "dlegal_project_schedules";
const WORK_ITEM_SCHEDULE_PLAN_COLLECTION = "dlegal_work_item_schedule_plans";
const WORK_ITEM_COLLECTION = "dlegal_project_work_items";
const PATH_ID_PATTERN = /^[A-Za-z0-9._%~-]+$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const SCHEDULE_MODES = Object.freeze([
  "follow_procedure",
  "follow_schedule",
  "fixed",
]);
const MAX_WORK_ITEMS = 100;
const MAX_CANONICAL_BYTES = 500 * 1024;
const MAX_PLAN_BYTES = 900 * 1024;

// Giữ đồng bộ với lịch ngày nghỉ Việt Nam hiện có ở schedule-engine.js.
// Các năm chưa có lịch công bố riêng chỉ loại Thứ Bảy, Chủ nhật và những
// ngày nghỉ bổ sung được lưu trong project.schedule.calendarHolidays.
const VIETNAM_PUBLIC_HOLIDAYS_BY_YEAR = Object.freeze({
  2026: Object.freeze([
    "2026-01-01",
    "2026-02-16",
    "2026-02-17",
    "2026-02-18",
    "2026-02-19",
    "2026-02-20",
    "2026-04-27",
    "2026-04-30",
    "2026-05-01",
    "2026-08-31",
    "2026-09-01",
    "2026-09-02",
  ]),
  2027: Object.freeze([
    "2027-01-01",
    "2027-02-05",
    "2027-02-06",
    "2027-02-07",
    "2027-02-08",
    "2027-02-09",
    "2027-02-10",
    "2027-02-11",
    "2027-04-16",
    "2027-04-30",
    "2027-05-01",
    "2027-05-03",
    "2027-09-02",
    "2027-09-03",
  ]),
});

function plainObject(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail("invalid-argument", `${label} không hợp lệ.`);
  }
  return value;
}

function onlyFields(value, fields, label) {
  const unsupported = Object.keys(value).filter(key => !fields.has(key));
  if (unsupported.length) {
    fail("invalid-argument", `${label} chứa trường không được hỗ trợ.`, {
      fields: unsupported.slice(0, 10),
    });
  }
}

function normalizedText(value, maximum, label, { required = false } = {}) {
  const result = String(value ?? "").trim().replace(/\s+/g, " ").normalize("NFC");
  if (
    (required && !result) || result.length > maximum ||
    /[\u0000-\u001F\u007F]/.test(result)
  ) {
    fail("invalid-argument", `${label} không hợp lệ.`);
  }
  return result;
}

function pathId(value, label) {
  const result = normalizedText(value, 360, label, { required: true });
  if (
    !PATH_ID_PATTERN.test(result) || result === "." || result === ".." ||
    /%(?![0-9A-Fa-f]{2})/.test(result)
  ) {
    fail("invalid-argument", `${label} không hợp lệ.`);
  }
  return result;
}

function encodePathIdentity(value) {
  return encodeURIComponent(value).replace(/[!'()*]/g, character => (
    `%${character.charCodeAt(0).toString(16).toUpperCase()}`
  ));
}

function assertDeterministicWorkItemId(workItemId, projectId, stepId) {
  const prefix = `${encodePathIdentity(projectId)}__s${stepId}__`;
  if (!workItemId.startsWith(prefix)) {
    fail("failed-precondition", "Mã đầu việc chưa khởi tạo không khớp dự án hoặc thủ tục.", {
      workItemId,
    });
  }
  const encodedItemKey = workItemId.slice(prefix.length);
  let itemKey;
  try {
    itemKey = decodeURIComponent(encodedItemKey);
  } catch (_error) {
    fail("failed-precondition", "Mã đầu việc chưa khởi tạo không hợp lệ.", { workItemId });
  }
  if (
    !itemKey || itemKey.length > 120 || itemKey !== itemKey.trim() ||
    itemKey !== itemKey.normalize("NFC") || /[\u0000-\u001F\u007F]/.test(itemKey) ||
    encodePathIdentity(itemKey) !== encodedItemKey
  ) {
    fail("failed-precondition", "Mã đầu việc chưa khởi tạo không hợp lệ.", { workItemId });
  }
  return itemKey;
}

function splitEffectiveItemKey(itemKey) {
  const match = String(itemKey || "").match(/^(.*)__(amendment_([1-9]\d*))$/);
  if (!match) return { baseItemKey: itemKey, iterationId: null };
  const sequence = Number(match[3]);
  if (!match[1] || !Number.isSafeInteger(sequence) || sequence > 1000000) {
    fail("failed-precondition", "Mã lần điều chỉnh của đầu việc không hợp lệ.", { itemKey });
  }
  return { baseItemKey: match[1], iterationId: match[2] };
}

function iterationStateKey(stepId, iterationId) {
  return iterationId ? `${stepId}__${iterationId}` : String(stepId);
}

const ITERATION_SCOPED_PROJECT_FIELDS = [
  "customStepItems", "deletedStepItemKeys", "stepItemTitleOverrides", "itemComments",
];

function hasIterationScopedProjectState(project, stateKey) {
  return ITERATION_SCOPED_PROJECT_FIELDS.some(field => {
    const values = project?.[field];
    return values && typeof values === "object" && !Array.isArray(values) &&
      Object.prototype.hasOwnProperty.call(values, stateKey);
  });
}

function scopedProjectValue(project, field, stateKey, stepId) {
  const values = project?.[field];
  if (!values || typeof values !== "object" || Array.isArray(values)) return undefined;
  if (Object.prototype.hasOwnProperty.call(values, stateKey)) return values[stateKey];
  const baseKey = String(stepId);
  if (stateKey === baseKey) return values[baseKey];
  return hasIterationScopedProjectState(project, stateKey) ? undefined : values[baseKey];
}

function resolveProjectWorkItem(project, stepId, effectiveItemKey) {
  const { baseItemKey, iterationId } = splitEffectiveItemKey(effectiveItemKey);
  if (iterationId) {
    const iterations = project?.[`step_${stepId}_iterations`];
    if (!Array.isArray(iterations) || !iterations.includes(iterationId)) {
      fail("failed-precondition", "Lần điều chỉnh của đầu việc không tồn tại trong dự án.", {
        stepId,
        iterationId,
      });
    }
  }
  const stateKey = iterationStateKey(stepId, iterationId);
  const deletedKeys = scopedProjectValue(project, "deletedStepItemKeys", stateKey, stepId);
  if (Array.isArray(deletedKeys) && (
    deletedKeys.includes(baseItemKey) || deletedKeys.includes(effectiveItemKey)
  )) {
    fail("failed-precondition", "Đầu việc đã bị xóa khỏi lần xử lý hiện tại.", {
      stepId,
      itemKey: effectiveItemKey,
    });
  }
  const catalogEntry = getWorkItemCatalogEntry(stepId, baseItemKey);
  const customItems = scopedProjectValue(project, "customStepItems", stateKey, stepId);
  const customEntry = Array.isArray(customItems)
    ? customItems.find(item => item && String(item.key || "") === baseItemKey)
    : null;
  if (!catalogEntry && !customEntry) {
    fail("failed-precondition", "Đầu việc không tồn tại trong danh mục workflow của lần xử lý.", {
      stepId,
      itemKey: effectiveItemKey,
    });
  }
  return {
    effectiveItemKey,
    baseItemKey,
    iterationId,
    stateKey,
    catalogEntry,
  };
}

function normalizeDate(value, label) {
  const result = normalizedText(value, 10, label, { required: true });
  if (!DATE_PATTERN.test(result)) fail("invalid-argument", `${label} không hợp lệ.`);
  const [year, month, day] = result.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    fail("invalid-argument", `${label} không hợp lệ.`);
  }
  return result;
}

function parseDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function toIsoDate(value) {
  return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, "0")}-${String(value.getUTCDate()).padStart(2, "0")}`;
}

function calendarForProject(project) {
  const holidays = new Set();
  Object.values(VIETNAM_PUBLIC_HOLIDAYS_BY_YEAR).forEach(items => {
    items.forEach(date => holidays.add(date));
  });
  const custom = Array.isArray(project?.schedule?.calendarHolidays)
    ? project.schedule.calendarHolidays
    : [];
  custom.slice(0, 1000).forEach(item => {
    const candidate = typeof item === "string" ? item : item?.date;
    try {
      holidays.add(normalizeDate(candidate, "Ngày nghỉ bổ sung"));
    } catch (_error) {
      fail("failed-precondition", "Lịch ngày nghỉ của dự án không hợp lệ.");
    }
  });
  return {
    isWorkingDay(value) {
      const date = parseDate(value);
      return ![0, 6].includes(date.getUTCDay()) && !holidays.has(value);
    },
  };
}

function nextWorkingDay(value, calendar) {
  const date = parseDate(value);
  for (let count = 0; count < 3660; count += 1) {
    date.setUTCDate(date.getUTCDate() + 1);
    const candidate = toIsoDate(date);
    if (calendar.isWorkingDay(candidate)) return candidate;
  }
  fail("failed-precondition", "Không thể xác định ngày làm việc tiếp theo.");
}

function countWorkingDays(startDate, deadlineDate, calendar) {
  const start = parseDate(startDate);
  const finish = parseDate(deadlineDate);
  if (finish < start) return 0;
  let count = 0;
  for (let date = start; date <= finish; date.setUTCDate(date.getUTCDate() + 1)) {
    if (calendar.isWorkingDay(toIsoDate(date))) count += 1;
  }
  return count;
}

function normalizeDuration(value, label, { allowZero = false } = {}) {
  const minimum = allowZero ? 0 : 1;
  if (!Number.isInteger(value) || value < minimum || value > 10000) {
    fail("invalid-argument", `${label} phải là số ngày làm việc hợp lệ.`);
  }
  return value;
}

function normalizeStepSchedule(value) {
  const input = plainObject(value, "Lịch thủ tục");
  onlyFields(input, new Set([
    "plannedStartDate", "plannedDurationWorkingDays", "plannedDeadlineDate",
  ]), "Lịch thủ tục");
  return {
    plannedStartDate: normalizeDate(input.plannedStartDate, "Ngày bắt đầu thủ tục"),
    plannedDurationWorkingDays: normalizeDuration(
      input.plannedDurationWorkingDays,
      "Thời lượng thủ tục",
    ),
    plannedDeadlineDate: normalizeDate(input.plannedDeadlineDate, "Deadline thủ tục"),
  };
}

function normalizeWorkItemSchedule(value, index) {
  const label = `Deadline đầu việc ${index + 1}`;
  const input = plainObject(value, label);
  onlyFields(input, new Set([
    "workItemId", "scheduleMode", "plannedStartDate",
    "plannedDurationWorkingDays", "plannedDeadlineDate",
    "predecessorWorkItemId", "lagWorkingDays",
  ]), label);
  const scheduleMode = normalizedText(input.scheduleMode, 30, "Kiểu deadline", {
    required: true,
  });
  if (!SCHEDULE_MODES.includes(scheduleMode)) {
    fail("invalid-argument", "Kiểu deadline đầu việc không hợp lệ.");
  }
  const predecessorWorkItemId = input.predecessorWorkItemId
    ? pathId(input.predecessorWorkItemId, "Đầu việc tiền nhiệm")
    : "";
  const lagWorkingDays = input.lagWorkingDays === undefined
    ? 0
    : normalizeDuration(input.lagWorkingDays, "Độ trễ phụ thuộc", { allowZero: true });
  const result = {
    workItemId: pathId(input.workItemId, "Mã đầu việc"),
    scheduleMode,
    plannedStartDate: normalizeDate(input.plannedStartDate, "Ngày bắt đầu đầu việc"),
    plannedDurationWorkingDays: normalizeDuration(
      input.plannedDurationWorkingDays,
      "Thời lượng đầu việc",
    ),
    plannedDeadlineDate: normalizeDate(input.plannedDeadlineDate, "Deadline đầu việc"),
    predecessorWorkItemId,
    lagWorkingDays,
  };
  if (result.predecessorWorkItemId === result.workItemId) {
    fail("invalid-argument", "Đầu việc không thể phụ thuộc vào chính nó.");
  }
  if (scheduleMode === "follow_procedure" && (predecessorWorkItemId || lagWorkingDays)) {
    fail("invalid-argument", "Đầu việc theo thủ tục không được khai báo phụ thuộc riêng.");
  }
  return result;
}

function normalizeScheduleInput(value) {
  const input = plainObject(value, "Kế hoạch deadline");
  onlyFields(input, new Set([
    "expectedScheduleRevision", "reason", "stepId", "stepSchedule", "workItems",
    "acceptDeadlineConflicts", "projectStartDate", "projectEndDate",
  ]), "Kế hoạch deadline");
  if (
    !Number.isInteger(input.expectedScheduleRevision) || input.expectedScheduleRevision < 0 ||
    input.expectedScheduleRevision > 1000000
  ) {
    fail("invalid-argument", "Revision lịch dự án không hợp lệ.");
  }
  if (!Number.isInteger(input.stepId) || input.stepId < 1 || input.stepId > 1000) {
    fail("invalid-argument", "Mã thủ tục không hợp lệ.");
  }
  if (!Array.isArray(input.workItems) || !input.workItems.length || input.workItems.length > MAX_WORK_ITEMS) {
    fail("invalid-argument", `Mỗi lần lưu phải có từ 1 đến ${MAX_WORK_ITEMS} đầu việc.`);
  }
  const workItems = input.workItems.map(normalizeWorkItemSchedule);
  const uniqueIds = new Set(workItems.map(item => item.workItemId));
  if (uniqueIds.size !== workItems.length) {
    fail("invalid-argument", "Danh sách deadline chứa đầu việc bị trùng.");
  }
  if (
    Object.prototype.hasOwnProperty.call(input, "acceptDeadlineConflicts") &&
    typeof input.acceptDeadlineConflicts !== "boolean"
  ) {
    fail("invalid-argument", "Xác nhận xung đột deadline không hợp lệ.");
  }
  const reason = normalizedText(input.reason, 500, "Lý do điều chỉnh", { required: true });
  if (reason.length < 5) {
    fail("invalid-argument", "Lý do điều chỉnh phải có ít nhất 5 ký tự.");
  }
  const hasProjectStart = Object.prototype.hasOwnProperty.call(input, "projectStartDate");
  const hasProjectEnd = Object.prototype.hasOwnProperty.call(input, "projectEndDate");
  if (hasProjectStart !== hasProjectEnd) {
    fail("invalid-argument", "Khoảng thời gian dự án phải có đủ ngày bắt đầu và ngày kết thúc.");
  }
  return {
    expectedScheduleRevision: input.expectedScheduleRevision,
    reason,
    stepId: input.stepId,
    stepSchedule: normalizeStepSchedule(input.stepSchedule),
    workItems,
    projectStartDate: hasProjectStart ? normalizeDate(input.projectStartDate, "Ngày bắt đầu dự án") : "",
    projectEndDate: hasProjectEnd ? normalizeDate(input.projectEndDate, "Ngày kết thúc dự án") : "",
    acceptDeadlineConflicts: input.acceptDeadlineConflicts === true,
  };
}

function assertManager(actor) {
  const uid = normalizedText(actor?.uid, 128, "Tài khoản", { required: true });
  const role = normalizedText(actor?.role, 30, "Vai trò", { required: true });
  return {
    uid,
    role,
    displayName: normalizedText(
      actor?.displayName || actor?.email || uid,
      120,
      "Tên người lập kế hoạch",
      { required: true },
    ),
  };
}

function assertDateRelationship(schedule, calendar, label) {
  if (schedule.plannedDeadlineDate < schedule.plannedStartDate) {
    fail("invalid-argument", `${label}: deadline phải từ ngày bắt đầu trở đi.`);
  }
  if (
    !calendar.isWorkingDay(schedule.plannedStartDate) ||
    !calendar.isWorkingDay(schedule.plannedDeadlineDate)
  ) {
    fail("invalid-argument", `${label}: ngày bắt đầu và deadline phải là ngày làm việc.`);
  }
  const actualDuration = countWorkingDays(
    schedule.plannedStartDate,
    schedule.plannedDeadlineDate,
    calendar,
  );
  if (actualDuration !== schedule.plannedDurationWorkingDays) {
    fail("invalid-argument", `${label}: số ngày thực hiện không khớp ngày bắt đầu và deadline.`, {
      expectedDurationWorkingDays: actualDuration,
      receivedDurationWorkingDays: schedule.plannedDurationWorkingDays,
    });
  }
}

function assertNoDependencyCycles(workItems) {
  const byId = new Map(workItems.map(item => [item.workItemId, item]));
  workItems.forEach(item => {
    if (item.predecessorWorkItemId && !byId.has(item.predecessorWorkItemId)) {
      fail("invalid-argument", "Đầu việc tiền nhiệm phải nằm trong cùng lần lưu kế hoạch.", {
        workItemId: item.workItemId,
        predecessorWorkItemId: item.predecessorWorkItemId,
      });
    }
  });
  const visiting = new Set();
  const visited = new Set();
  function visit(id) {
    if (visiting.has(id)) {
      fail("invalid-argument", "Quan hệ phụ thuộc đầu việc tạo thành vòng lặp.");
    }
    if (visited.has(id)) return;
    visiting.add(id);
    const predecessor = byId.get(id)?.predecessorWorkItemId;
    if (predecessor) visit(predecessor);
    visiting.delete(id);
    visited.add(id);
  }
  workItems.forEach(item => visit(item.workItemId));
}

function assertDependencyDates(workItems, calendar) {
  const byId = new Map(workItems.map(item => [item.workItemId, item]));
  workItems.forEach(item => {
    if (!item.predecessorWorkItemId) return;
    const predecessor = byId.get(item.predecessorWorkItemId);
    let earliest = predecessor.plannedDeadlineDate;
    for (let index = 0; index <= item.lagWorkingDays; index += 1) {
      earliest = nextWorkingDay(earliest, calendar);
    }
    if (item.plannedStartDate < earliest) {
      fail("invalid-argument", "Ngày bắt đầu chưa tôn trọng quan hệ phụ thuộc đầu việc.", {
        workItemId: item.workItemId,
        predecessorWorkItemId: item.predecessorWorkItemId,
        earliestStartDate: earliest,
      });
    }
  });
}

function scheduleProjection(data = {}) {
  return {
    scheduleMode: SCHEDULE_MODES.includes(data.scheduleMode)
      ? data.scheduleMode
      : "follow_procedure",
    plannedStartDate: String(data.plannedStartDate || ""),
    plannedDurationWorkingDays: Number(data.plannedDurationWorkingDays || 0),
    plannedDeadlineDate: String(data.plannedDeadlineDate || ""),
    predecessorWorkItemId: String(data.predecessorWorkItemId || ""),
    lagWorkingDays: Number(data.lagWorkingDays || 0),
    scheduleRevision: Number(data.scheduleRevision || 0),
  };
}

function sameSchedule(left, right) {
  return [
    "scheduleMode", "plannedStartDate", "plannedDurationWorkingDays",
    "plannedDeadlineDate", "predecessorWorkItemId", "lagWorkingDays",
  ].every(key => left[key] === right[key]);
}

function sameStepSchedule(left, right) {
  return Boolean(left) && [
    "plannedStartDate", "plannedDurationWorkingDays", "plannedDeadlineDate",
  ].every(key => left[key] === right[key]);
}

function timestampToIso(value) {
  if (value?.toDate instanceof Function) return value.toDate().toISOString();
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function nextPlanId(projectMarkerId, revision) {
  return `workitem_${projectMarkerId}_r${revision}_${crypto.randomBytes(6).toString("hex")}`;
}

function findProject(state, projectId) {
  if (!state || !Array.isArray(state.projects)) {
    fail("failed-precondition", "Dữ liệu dự án hiện tại không hợp lệ.");
  }
  const matches = state.projects.filter(project => String(project?.id ?? "").trim() === projectId);
  if (matches.length !== 1) {
    fail(matches.length ? "failed-precondition" : "not-found", "Không tìm thấy duy nhất dự án cần lập lịch.");
  }
  return matches[0];
}

function ensureCanonicalSize(value) {
  if (Buffer.byteLength(JSON.stringify(value), "utf8") > MAX_CANONICAL_BYTES) {
    fail("payload-too-large", "Lịch deadline của dự án vượt quá giới hạn lưu trữ an toàn.");
  }
}

function planCanonicalSnapshot(canonicalSchedule, createdAtIso) {
  return {
    ...canonicalSchedule,
    updatedAt: createdAtIso,
    stepSchedules: Object.fromEntries(Object.entries(canonicalSchedule.stepSchedules).map(
      ([stepId, schedule]) => [stepId, {
        ...schedule,
        updatedAt: timestampToIso(schedule.updatedAt) || createdAtIso,
      }],
    )),
  };
}

async function saveWorkItemSchedulePlan({
  db,
  actor,
  projectId,
  input,
  now = new Date(),
  planIdFactory = nextPlanId,
}) {
  if (!db?.runTransaction || !db?.collection || !db?.doc) {
    fail("failed-precondition", "Firestore chưa sẵn sàng.");
  }
  const manager = assertManager(actor);
  const normalizedProjectId = normalizeProjectId(projectId);
  const normalized = normalizeScheduleInput(input);
  const mayManageSchedule = async transaction => (
    hasPermission(actor, PERMISSIONS.SCHEDULE_MANAGE) || hasProjectRolePermission({
      db,
      projectId: normalizedProjectId,
      uid: actor?.uid,
      permission: PERMISSIONS.SCHEDULE_MANAGE,
      transaction,
    })
  );
  if (!await mayManageSchedule()) {
    fail("permission-denied", "Bạn không có quyền thay đổi deadline đầu việc.");
  }
  const projectMarkerId = projectMarkerIdForProject(normalizedProjectId);
  const effectiveItemKeys = normalized.workItems.map(item => (
    assertDeterministicWorkItemId(item.workItemId, normalizedProjectId, normalized.stepId)
  ));
  const scheduleRef = db.collection(PROJECT_SCHEDULE_COLLECTION).doc(projectMarkerId);
  const appStateRef = db.doc(APP_STATE_PATH);
  const workItemRefs = normalized.workItems.map(item => (
    db.collection(WORK_ITEM_COLLECTION).doc(item.workItemId)
  ));

  return db.runTransaction(async transaction => {
    // Firestore yêu cầu hoàn tất toàn bộ lượt đọc trước khi bắt đầu ghi.
    const stateSnapshot = await transaction.get(appStateRef);
    const scheduleSnapshot = await transaction.get(scheduleRef);
    const workItemSnapshots = [];
    for (const reference of workItemRefs) workItemSnapshots.push(await transaction.get(reference));
    if (!await mayManageSchedule(transaction)) {
      fail("permission-denied", "Bạn không có quyền thay đổi deadline đầu việc.");
    }
    await assertProjectActive({
      db,
      projectId: normalizedProjectId,
      projectMarkerId,
      transaction,
    });

    const project = findProject(stateSnapshot.exists ? stateSnapshot.data() : null, normalizedProjectId);
    const workItemIdentities = effectiveItemKeys.map(itemKey => (
      resolveProjectWorkItem(project, normalized.stepId, itemKey)
    ));
    const scopeKeys = new Set(workItemIdentities.map(identity => identity.stateKey));
    if (scopeKeys.size !== 1) {
      fail("invalid-argument", "Mỗi lần lưu lịch chỉ được chứa đầu việc trong cùng một lần xử lý.");
    }
    const currentScopeKey = workItemIdentities[0].stateKey;
    const calendar = calendarForProject(project);
    assertDateRelationship(normalized.stepSchedule, calendar, "Lịch thủ tục");
    if (normalized.projectStartDate && (
      normalized.projectEndDate < normalized.projectStartDate ||
      normalized.stepSchedule.plannedStartDate < normalized.projectStartDate ||
      normalized.stepSchedule.plannedDeadlineDate > normalized.projectEndDate
    )) {
      fail("invalid-argument", "Lịch thủ tục phải nằm trong Ngày bắt đầu và Ngày kết thúc dự án.");
    }
    normalized.workItems.forEach((item, index) => {
      assertDateRelationship(item, calendar, `Đầu việc ${index + 1}`);
    });
    assertNoDependencyCycles(normalized.workItems);
    assertDependencyDates(normalized.workItems, calendar);

    const existingSchedule = scheduleSnapshot.exists ? scheduleSnapshot.data() || {} : {};
    if (scheduleSnapshot.exists && (
      existingSchedule.schemaVersion !== 1 ||
      existingSchedule.projectId !== normalizedProjectId ||
      existingSchedule.projectMarkerId !== projectMarkerId ||
      existingSchedule.id !== projectMarkerId
    )) {
      fail("failed-precondition", "Tài liệu lịch canonical không khớp dự án.");
    }
    const currentRevision = scheduleSnapshot.exists
      ? Number(existingSchedule.scheduleRevision)
      : 0;
    if (!Number.isInteger(currentRevision) || currentRevision < 0) {
      fail("failed-precondition", "Revision lịch canonical hiện tại không hợp lệ.");
    }
    if (currentRevision !== normalized.expectedScheduleRevision) {
      fail("failed-precondition", "Kế hoạch deadline đã thay đổi trên thiết bị khác.", {
        expectedScheduleRevision: normalized.expectedScheduleRevision,
        actualScheduleRevision: currentRevision,
      });
    }

    const submittedIds = new Set(normalized.workItems.map(item => item.workItemId));
    const existingTargets = existingSchedule.workItemTargets &&
      typeof existingSchedule.workItemTargets === "object" &&
      !Array.isArray(existingSchedule.workItemTargets)
      ? existingSchedule.workItemTargets
      : {};
    const currentRows = workItemSnapshots.map((snapshot, index) => {
      const workItemId = normalized.workItems[index].workItemId;
      const identity = workItemIdentities[index];
      if (!snapshot.exists) {
        // Chưa giao việc thì document lifecycle chưa tồn tại. Vẫn cho lập
        // deadline canonical, nhưng ID phải thuộc danh mục hoặc đầu việc tùy
        // chỉnh đã lưu trong đúng lần xử lý; không tự sinh document tùy ý.
        return {
          ...(existingTargets[workItemId] || {}),
          id: workItemId,
          projectId: normalizedProjectId,
          projectMarkerId,
          stepId: normalized.stepId,
          itemKey: identity.effectiveItemKey,
          status: identity.catalogEntry && !identity.iterationId
            ? legacyWorkItemStatus(project, identity.catalogEntry)
            : "not_started",
          canonicalOnly: true,
          documentScheduleProjection: null,
        };
      }
      const rowData = snapshot.data() || {};
      const row = {
        ...(existingTargets[workItemId] || {}),
        ...rowData,
        id: snapshot.id,
        canonicalOnly: false,
        documentScheduleProjection: scheduleProjection(rowData),
      };
      if (
        snapshot.id !== normalized.workItems[index].workItemId ||
        rowData.id !== normalized.workItems[index].workItemId ||
        row.projectId !== normalizedProjectId || Number(row.stepId) !== normalized.stepId ||
        row.projectMarkerId !== projectMarkerId ||
        rowData.itemKey !== identity.effectiveItemKey
      ) {
        fail("failed-precondition", "Đầu việc không thuộc đúng dự án hoặc thủ tục đang lập lịch.", {
          workItemId: row.id,
        });
      }
      return row;
    });

    const omittedTargetIds = Object.entries(existingTargets)
      .filter(([, target]) => Number(target?.stepId) === normalized.stepId)
      .filter(([workItemId, target]) => {
        const targetItemKey = typeof target?.itemKey === "string" && target.itemKey
          ? target.itemKey
          : assertDeterministicWorkItemId(workItemId, normalizedProjectId, normalized.stepId);
        return iterationStateKey(
          normalized.stepId,
          splitEffectiveItemKey(targetItemKey).iterationId,
        ) === currentScopeKey;
      })
      .map(([workItemId]) => workItemId)
      .filter(workItemId => !submittedIds.has(workItemId));
    if (omittedTargetIds.length) {
      fail(
        "failed-precondition",
        "Phải gửi đầy đủ các đầu việc đã có deadline trong thủ tục để kiểm tra kế hoạch.",
        { workItemIds: omittedTargetIds.slice(0, 20) },
      );
    }

    const conflicts = [];
    normalized.workItems.forEach((item, index) => {
      const current = currentRows[index];
      const before = scheduleProjection(current);
      const completedAndPlanned = ["completed", "not_applicable"].includes(current.status) &&
        before.scheduleRevision > 0;
      if (completedAndPlanned && !sameSchedule(before, item)) {
        fail("failed-precondition", "Không được dịch lịch của đầu việc đã hoàn thành.", {
          workItemId: item.workItemId,
        });
      }
      if (!completedAndPlanned && item.scheduleMode === "follow_procedure" && (
        item.plannedStartDate !== normalized.stepSchedule.plannedStartDate ||
        item.plannedDurationWorkingDays !== normalized.stepSchedule.plannedDurationWorkingDays ||
        item.plannedDeadlineDate !== normalized.stepSchedule.plannedDeadlineDate
      )) {
        fail("invalid-argument", "Deadline theo thủ tục phải trùng lịch thủ tục.", {
          workItemId: item.workItemId,
        });
      }
      if (
        item.plannedStartDate < normalized.stepSchedule.plannedStartDate ||
        item.plannedDeadlineDate > normalized.stepSchedule.plannedDeadlineDate
      ) {
        conflicts.push({
          workItemId: item.workItemId,
          type: completedAndPlanned ? "completed_outside_procedure" : "outside_procedure",
          plannedStartDate: item.plannedStartDate,
          plannedDeadlineDate: item.plannedDeadlineDate,
          procedureStartDate: normalized.stepSchedule.plannedStartDate,
          procedureDeadlineDate: normalized.stepSchedule.plannedDeadlineDate,
        });
      }
    });
    const blockingConflicts = conflicts.filter(item => item.type === "outside_procedure");
    if (blockingConflicts.length) {
      fail("failed-precondition", "Deadline đầu việc phải nằm trong khung thời gian thủ tục. Hãy sửa lịch thủ tục trước nếu cần chọn ngày ngoài khoảng này.", {
        conflicts: blockingConflicts.slice(0, 20),
      });
    }

    const previousStepSchedule = existingSchedule.stepSchedules?.[String(normalized.stepId)];
    const projectStartDate = normalized.projectStartDate || String(existingSchedule.projectStartDate || normalized.stepSchedule.plannedStartDate);
    const projectEndDate = normalized.projectEndDate || String(existingSchedule.projectEndDate || normalized.stepSchedule.plannedDeadlineDate);
    const projectionNeedsSync = normalized.workItems.some((item, index) => {
      const current = currentRows[index];
      const targetRevision = Number(existingTargets[item.workItemId]?.scheduleRevision || 0);
      return !current.canonicalOnly && (
        !sameSchedule(current.documentScheduleProjection, item) ||
        current.documentScheduleProjection.scheduleRevision !== targetRevision
      );
    });
    const isNoOp = scheduleSnapshot.exists &&
      !projectionNeedsSync &&
      String(existingSchedule.projectStartDate || "") === projectStartDate &&
      String(existingSchedule.projectEndDate || "") === projectEndDate &&
      sameStepSchedule(previousStepSchedule, normalized.stepSchedule) &&
      normalized.workItems.every(item => {
        const previous = existingTargets[item.workItemId];
        return previous && sameSchedule(scheduleProjection(previous), item);
      });
    if (isNoOp) {
      fail("failed-precondition", "Kế hoạch deadline không có thay đổi để lưu.");
    }

    const scheduleRevision = currentRevision + 1;
    const planId = pathId(
      planIdFactory(projectMarkerId, scheduleRevision),
      "Mã phiên bản kế hoạch",
    );
    // Version kế hoạch dùng chỉ số 0 cho KH gốc; scheduleRevision vẫn bắt đầu
    // từ 1 để khóa tranh chấp và độc lập với stateRevision của đầu việc.
    const version = currentRevision;
    const createdAtIso = timestampToIso(now);
    if (!createdAtIso) fail("failed-precondition", "Thời điểm lưu kế hoạch không hợp lệ.");
    const updatedWorkItems = normalized.workItems.map(item => ({
      ...item,
      scheduleRevision,
    }));
    const stepKey = String(normalized.stepId);
    const stepSchedule = {
      stepId: normalized.stepId,
      ...normalized.stepSchedule,
      scheduleRevision,
      lastPlanId: planId,
      updatedAt: now,
      updatedBy: manager.uid,
    };
    const workItemTargets = { ...existingTargets };
    updatedWorkItems.forEach((item, index) => {
      const identity = workItemIdentities[index];
      workItemTargets[item.workItemId] = {
        workItemId: item.workItemId,
        stepId: normalized.stepId,
        itemKey: identity.effectiveItemKey,
        iterationId: identity.iterationId,
        scheduleMode: item.scheduleMode,
        plannedStartDate: item.plannedStartDate,
        plannedDurationWorkingDays: item.plannedDurationWorkingDays,
        plannedDeadlineDate: item.plannedDeadlineDate,
        predecessorWorkItemId: item.predecessorWorkItemId,
        lagWorkingDays: item.lagWorkingDays,
        scheduleRevision,
      };
    });
    const canonicalSchedule = {
      schemaVersion: 1,
      id: projectMarkerId,
      projectId: normalizedProjectId,
      projectMarkerId,
      scheduleRevision,
      activePlanId: planId,
      latestVersion: version,
      projectStartDate,
      projectEndDate,
      stepSchedules: {
        ...(
          existingSchedule.stepSchedules && typeof existingSchedule.stepSchedules === "object" &&
          !Array.isArray(existingSchedule.stepSchedules)
            ? existingSchedule.stepSchedules
            : {}
        ),
        [stepKey]: stepSchedule,
      },
      workItemTargets,
      updatedAt: now,
      updatedBy: manager.uid,
    };
    ensureCanonicalSize(canonicalSchedule);

    const changes = updatedWorkItems.map((item, index) => ({
      workItemId: item.workItemId,
      before: scheduleProjection(currentRows[index]),
      after: item,
    }));
    const plan = {
      id: planId,
      schemaVersion: 2,
      scope: "work_item_step",
      projectId: normalizedProjectId,
      projectMarkerId,
      version,
      scheduleRevision,
      name: version === 0
        ? "Kế hoạch deadline ban đầu"
        : `Điều chỉnh deadline lần ${version}`,
      reason: normalized.reason,
      createdAt: createdAtIso,
      createdBy: manager.uid,
      createdByName: manager.displayName,
      projectStart: projectStartDate,
      projectFinish: projectEndDate,
      projectDurationWorkingDays: countWorkingDays(projectStartDate, projectEndDate, calendar),
      tasks: [{
        id: stepKey,
        name: `Bước ${normalized.stepId}`,
        plannedStart: normalized.stepSchedule.plannedStartDate,
        plannedFinish: normalized.stepSchedule.plannedDeadlineDate,
        durationWorkingDays: normalized.stepSchedule.plannedDurationWorkingDays,
      }],
      stepId: normalized.stepId,
      stepSchedule: normalized.stepSchedule,
      workItems: updatedWorkItems,
      projectedWorkItemIds: updatedWorkItems
        .filter((_item, index) => !currentRows[index].canonicalOnly)
        .map(item => item.workItemId),
      canonicalOnlyWorkItemIds: updatedWorkItems
        .filter((_item, index) => currentRows[index].canonicalOnly)
        .map(item => item.workItemId),
      canonicalSchedule: planCanonicalSnapshot(canonicalSchedule, createdAtIso),
      changes,
      conflicts,
    };
    if (Buffer.byteLength(JSON.stringify(plan), "utf8") > MAX_PLAN_BYTES) {
      fail("payload-too-large", "Snapshot kế hoạch deadline vượt quá giới hạn lưu trữ an toàn.");
    }
    const planRef = db.collection(WORK_ITEM_SCHEDULE_PLAN_COLLECTION).doc(planId);
    const eventRef = scheduleRef.collection("events").doc(planId);

    updatedWorkItems.forEach((item, index) => {
      if (currentRows[index].canonicalOnly) return;
      transaction.update(workItemRefs[index], {
        scheduleMode: item.scheduleMode,
        plannedStartDate: item.plannedStartDate,
        plannedDurationWorkingDays: item.plannedDurationWorkingDays,
        plannedDeadlineDate: item.plannedDeadlineDate,
        predecessorWorkItemId: item.predecessorWorkItemId,
        lagWorkingDays: item.lagWorkingDays,
        scheduleRevision,
        scheduleUpdatedAt: now,
        scheduleUpdatedBy: manager.uid,
      });
    });
    transaction.set(scheduleRef, canonicalSchedule, { merge: false });
    transaction.create(planRef, {
      schemaVersion: 1,
      projectId: normalizedProjectId,
      version,
      plan,
      createdAt: now,
      createdBy: manager.uid,
    });
    const event = {
      schemaVersion: 1,
      id: planId,
      projectId: normalizedProjectId,
      projectMarkerId,
      stepId: normalized.stepId,
      scheduleRevision,
      planId,
      actorUid: manager.uid,
      actorName: manager.displayName,
      reason: normalized.reason,
      changedWorkItemIds: updatedWorkItems.map(item => item.workItemId),
      projectedWorkItemIds: updatedWorkItems
        .filter((_item, index) => !currentRows[index].canonicalOnly)
        .map(item => item.workItemId),
      canonicalOnlyWorkItemIds: updatedWorkItems
        .filter((_item, index) => currentRows[index].canonicalOnly)
        .map(item => item.workItemId),
      conflictWorkItemIds: conflicts.map(item => item.workItemId),
      at: now,
    };
    transaction.create(eventRef, event);
    mirrorScheduleMutation({
      db,
      transaction,
      projectId: normalizedProjectId,
      schedule: canonicalSchedule,
      plan,
      workItems: updatedWorkItems.map((item, index) => ({ ...currentRows[index], ...item })),
      event,
      now,
    });

    return {
      ok: true,
      projectId: normalizedProjectId,
      stepId: normalized.stepId,
      scheduleRevision,
      version,
      planId,
      updatedWorkItems,
      canonicalSchedule,
      plan,
      conflicts,
    };
  });
}

module.exports = {
  PROJECT_SCHEDULE_COLLECTION,
  SCHEDULE_MODES,
  WORK_ITEM_SCHEDULE_PLAN_COLLECTION,
  WORK_ITEM_COLLECTION,
  calendarForProject,
  countWorkingDays,
  normalizeScheduleInput,
  saveWorkItemSchedulePlan,
};
