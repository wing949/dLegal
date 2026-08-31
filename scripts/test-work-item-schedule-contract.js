"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");

function readUtf8(relativePath) {
  const bytes = fs.readFileSync(path.join(root, relativePath));
  assert.notEqual(bytes[0], 0xef, `${relativePath} không được có UTF-8 BOM`);
  const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  assert.equal(text.includes("\uFFFD"), false, `${relativePath} chứa ký tự thay thế`);
  return text;
}

function includes(text, expected, message) {
  assert.equal(text.includes(expected), true, message);
}

function trackerContext() {
  const project = {
    id: "Dự án KCN 1",
    code: "DA-TEST",
    name: "Dự án kiểm thử deadline",
    completedSteps: [],
    checkedItems: {},
    stepAssignees: {},
    startDates: { 2: "2026-07-27" },
    stepDurations: { 2: 10 },
    deadlines: { 2: "2026-08-07" },
    appraisalType: "cdt",
    schedule: {
      workItemTargets: {},
      draft: {
        startDates: {},
        stepDurations: {},
        deadlines: {},
        stepAssignees: {},
        workItemTargets: {},
        adjustingSteps: { 2: { startedAt: "2026-07-23T02:00:00.000Z" } },
      },
    },
  };
  const elements = new Map();
  const notices = [];
  const windowEvents = new Map();
  let saveProjectsCalls = 0;
  let saveScheduleVersionCalls = 0;
  let lastScheduleVersionPayload = null;
  const testConsole = {
    log: console.log.bind(console),
    warn: console.warn.bind(console),
    info: console.info.bind(console),
    error() {},
  };
  const window = {
    addEventListener(type, handler) {
      const handlers = windowEvents.get(type) || [];
      handlers.push(handler);
      windowEvents.set(type, handlers);
    },
    setTimeout,
    clearTimeout,
    requestAnimationFrame(callback) { callback(); },
    matchMedia() { return { matches: true }; },
    confirm() { return true; },
    prompt() { return "Điều chỉnh deadline có kiểm soát"; },
    dLegalCloudStore: {
      makeWorkItemId(projectId, stepId, itemKey) {
        return `${encodeURIComponent(projectId)}__s${stepId}__${encodeURIComponent(itemKey)}`;
      },
      getCurrentUserId() { return "owner-1"; },
      async saveProjectScheduleVersion(payload) {
        saveScheduleVersionCalls += 1;
        lastScheduleVersionPayload = JSON.parse(JSON.stringify(payload));
        return { ok: true, revision: 2, projects: [project], project };
      },
    },
    getDLegalProjectsRevision() { return 1; },
    applyDLegalProjectAggregateMutation() { return true; },
    async flushDLegalProjectChanges() { return { ok: true }; },
  };
  const context = vm.createContext({
    window,
    document: {
      addEventListener() {},
      getElementById(id) { return elements.get(id) || null; },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      createElement() {
        return {
          className: "",
          id: "",
          textContent: "",
          classList: { add() {}, remove() {} },
          setAttribute() {},
          append() {},
          appendChild() {},
          addEventListener() {},
          querySelector() { return null; },
          focus() {},
          remove() {},
        };
      },
      body: { appendChild() {}, classList: { add() {}, remove() {} } },
    },
    localStorage: { getItem() { return null; }, setItem() {} },
    console: testConsole,
    setTimeout,
    clearTimeout,
    requestAnimationFrame(callback) { callback(); },
    CustomEvent: function CustomEvent(type, options) {
      this.type = type;
      this.detail = options?.detail;
    },
    CSS: { escape(value) { return String(value); } },
    projects: [project],
    projectAccessState: {
      canRead: true,
      canEdit: true,
      canAdmin: true,
      role: "owner",
      user: { displayName: "Trần Văn Chương" },
    },
    currentActiveProjectId: project.id,
    currentActiveStepId: 2,
    currentProjFilter: "all",
    STEPS_DATA: Array.from({ length: 9 }, (_, index) => ({
      id: index + 1,
      title: `Bước ${index + 1}`,
    })),
    LEGAL_DOCS: [],
    escapeHtml(value) {
      return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/"/g, "&quot;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
    },
    saveProjectsState() { saveProjectsCalls += 1; },
    selectProject() {},
  });
  vm.runInContext(readUtf8("assets/js/tracker.js"), context, { filename: "tracker.js" });
  vm.runInContext(`
    showTrackerScheduleNotice = (title, message) => {
      window.__scheduleNotices.push({ title, message });
    };
    window.__scheduleNotices = [];
  `, context);
  return {
    context,
    project,
    window,
    notices,
    getSaveProjectsCalls: () => saveProjectsCalls,
    getSaveScheduleVersionCalls: () => saveScheduleVersionCalls,
    getLastScheduleVersionPayload: () => lastScheduleVersionPayload,
  };
}

function seedScheduleRecords(context) {
  vm.runInContext(`(() => {
    const scheduleStepItems = STEP_DOCUMENTS[2] || [];
    scheduleStepItems.forEach((item, index) => {
      const id = getProjectWorkItemId(projects[0].id, 2, item.key);
      getProjectWorkItemMap(projects[0].id).set(id, {
        id,
        schemaVersion: 1,
        projectId: String(projects[0].id),
        projectMarkerId: 'active-test',
        stepId: 2,
        itemKey: item.key,
        title: item.text,
        status: PROJECT_WORK_ITEM_STATUS.NOT_STARTED,
        stateRevision: 1,
        assigneeUid: '',
        assigneeName: '',
        scheduleMode: PROJECT_WORK_ITEM_SCHEDULE_MODE.INHERIT,
        plannedStartDate: '2026-07-27',
        plannedDurationWorkingDays: 10,
        plannedDeadlineDate: '2026-08-07',
        predecessorWorkItemId: '',
        lagWorkingDays: 0,
        scheduleRevision: 0
      });
    });
    const first = scheduleStepItems[0];
    const second = scheduleStepItems[1];
    const firstId = getProjectWorkItemId(projects[0].id, 2, first.key);
    const secondId = getProjectWorkItemId(projects[0].id, 2, second.key);
    const secondRecord = getProjectWorkItemMap(projects[0].id).get(secondId);
    getProjectWorkItemMap(projects[0].id).set(secondId, {
      ...secondRecord,
      scheduleMode: PROJECT_WORK_ITEM_SCHEDULE_MODE.RELATIVE,
      plannedStartDate: '2026-08-03',
      plannedDurationWorkingDays: 5,
      plannedDeadlineDate: '2026-08-07',
      predecessorWorkItemId: firstId,
      lagWorkingDays: 0
    });
    projectWorkflowState.scheduleHydrationByProject.set(String(projects[0].id), 'ready');
    projectWorkflowState.scheduleSubscriptionProjectId = String(projects[0].id);
    projectWorkflowState.scheduleSubscriptionPending = false;
  })()`, context);
}

async function run() {
  const tracker = readUtf8("assets/js/tracker.js");
  const sync = readUtf8("assets/js/firebase-sync.js");
  const authRpc = readUtf8("api/auth-rpc.js");
  const firestoreRules = readUtf8("firestore.rules");

  const discardFlow = trackerContext();
  vm.runInContext(`(() => {
    const draft = projects[0].schedule.draft;
    draft.startDates[2] = '2026-07-28';
    draft.deadlines[2] = '2026-08-08';
    draft.stepDurations[2] = 10;
    draft.stepAssignees[2] = 'assignee-1';
    draft.workItemTargets.item_2 = { stepId: 2, plannedDeadlineDate: '2026-08-08' };
    draft.adjustingSteps[2] = { isWorkItemBatchEdit: true };
    discardProjectWorkItemScheduleDraft(projects[0], 2);
  })()`, discardFlow.context);
  const discardedDraft = JSON.parse(vm.runInContext(`JSON.stringify({
    start: projects[0].schedule.draft.startDates[2],
    deadline: projects[0].schedule.draft.deadlines[2],
    duration: projects[0].schedule.draft.stepDurations[2],
    assignee: projects[0].schedule.draft.stepAssignees[2],
    target: projects[0].schedule.draft.workItemTargets.item_2,
    adjustment: projects[0].schedule.draft.adjustingSteps[2]
  })`, discardFlow.context));
  assert.equal(discardedDraft.start, undefined, 'Hủy draft phải xóa ngày bắt đầu của step.');
  assert.equal(discardedDraft.deadline, undefined, 'Hủy draft phải xóa deadline của step.');
  assert.equal(discardedDraft.duration, undefined, 'Hủy draft phải xóa thời lượng của step.');
  assert.equal(discardedDraft.assignee, undefined, 'Hủy draft phải xóa người phụ trách của step.');
  assert.equal(discardedDraft.target, undefined, 'Hủy draft phải xóa target đầu việc của step.');
  assert.equal(discardedDraft.adjustment, undefined, 'Hủy draft phải xóa metadata điều chỉnh của step.');

  includes(
    tracker,
    "scheduleMode: target.mode",
    "Payload UI phải gửi đúng field scheduleMode cho backend",
  );
  assert.equal(
    tracker.includes("payload.acceptDeadlineConflicts"),
    false,
    "Client không được gửi cờ bỏ qua deadline vượt khung thủ tục",
  );
  includes(tracker, "predecessorWorkItemId: target.predecessorWorkItemId", "Payload không được làm mất đầu việc tiền nhiệm");
  includes(tracker, "lagWorkingDays: target.lagWorkingDays", "Payload không được làm mất độ trễ phụ thuộc");
  includes(sync, "DLegalAuthClient.call('saveWorkItemSchedulePlan'", "Cloud adapter phải gọi RPC deadline tin cậy");
  includes(authRpc, '"saveWorkItemSchedulePlan"', "RPC allowlist thiếu action deadline");
  includes(authRpc, "PERMISSIONS.SCHEDULE_MANAGE", "RPC deadline phải kiểm tra quyền schedule.manage động");
  includes(firestoreRules, "match /dlegal_project_schedules/{projectMarkerId}", "Rules thiếu canonical schedule");

  const hydration = trackerContext();
  vm.runInContext(`(() => {
    hydrateProjectWorkItemSchedule(projects[0], {
      canonicalSchedule: {
        scheduleRevision: 2,
        latestVersion: 1,
        workItemTargets: {
          work_a: {
            workItemId: 'work_a',
            stepId: 2,
            scheduleMode: 'fixed',
            plannedStartDate: '2026-07-28',
            plannedDurationWorkingDays: 3,
            plannedDeadlineDate: '2026-07-30',
            predecessorWorkItemId: '',
            lagWorkingDays: 0,
            scheduleRevision: 2
          }
        },
        stepSchedules: {
          2: {
            stepId: 2,
            plannedStartDate: '2026-07-27',
            plannedDurationWorkingDays: 10,
            plannedDeadlineDate: '2026-08-07'
          }
        }
      }
    });
  })()`, hydration.context);
  const hydrated = vm.runInContext(`JSON.stringify({
    target: projects[0].schedule.workItemTargets.work_a,
    start: projects[0].startDates[2],
    duration: projects[0].stepDurations[2],
    deadline: projects[0].deadlines[2],
    revision: projects[0].schedule.workItemScheduleRevision,
    planVersion: projects[0].schedule.workItemPlanVersion
  })`, hydration.context);
  assert.deepEqual(JSON.parse(hydrated), {
    target: {
      workItemId: "work_a",
      stepId: 2,
      mode: "fixed",
      plannedStartDate: "2026-07-28",
      plannedDurationWorkingDays: 3,
      plannedDeadlineDate: "2026-07-30",
      predecessorWorkItemId: "",
      lagWorkingDays: 0,
      scheduleRevision: 2,
    },
    start: "2026-07-27",
    duration: 10,
    deadline: "2026-08-07",
    revision: 2,
    planVersion: 1,
  });
  const hydratedRoadmap = vm.runInContext("projects[0].schedule.draft.adjustingSteps = {}; renderComplianceRoadmap(projects[0], 'on-track')", hydration.context);
  assert.match(
    hydratedRoadmap,
    /Khung tiến độ · Chưa có Kế hoạch gốc/,
    "Reload lịch đầu việc chưa xác nhận Baseline phải tiếp tục hiển thị Khung tiến độ, không tự nhận là Revision"
  );

  const presentation = trackerContext();
  seedScheduleRecords(presentation.context);
  const deadlineStates = JSON.parse(vm.runInContext(`(() => {
    getLocalToday = () => parseDateInput('2026-07-31');
    const item = STEP_DOCUMENTS[2][0];
    const id = getProjectWorkItemId(projects[0].id, 2, item.key);
    const base = getProjectWorkItemMap(projects[0].id).get(id);
    const inherited = getProjectWorkItemDeadlineMeta(projects[0], 2, item, base, true);
    projects[0].schedule.draft.workItemTargets[id] = {
      workItemId: id,
      stepId: 2,
      mode: PROJECT_WORK_ITEM_SCHEDULE_MODE.FIXED,
      plannedStartDate: '2026-07-27',
      plannedDurationWorkingDays: 11,
      plannedDeadlineDate: '2026-08-10'
    };
    const conflict = getProjectWorkItemDeadlineMeta(projects[0], 2, item, base, true);
    delete projects[0].schedule.draft.workItemTargets[id];
    const awaiting = getProjectWorkItemDeadlineMeta(projects[0], 2, item, {
      ...base,
      scheduleMode: PROJECT_WORK_ITEM_SCHEDULE_MODE.FIXED,
      plannedStartDate: '2026-07-27',
      plannedDurationWorkingDays: 3,
      plannedDeadlineDate: '2026-07-29',
      status: PROJECT_WORK_ITEM_STATUS.AWAITING_RESULT,
      latestRevision: 1,
      latestRevisionId: 'rev-1'
    }, true);
    const completedEarly = getProjectWorkItemDeadlineMeta(projects[0], 2, item, {
      ...base,
      scheduleMode: PROJECT_WORK_ITEM_SCHEDULE_MODE.FIXED,
      plannedStartDate: '2026-07-27',
      plannedDurationWorkingDays: 5,
      plannedDeadlineDate: '2026-07-31',
      status: PROJECT_WORK_ITEM_STATUS.COMPLETED,
      latestRevision: 1,
      latestRevisionId: 'rev-1',
      latestResultDocumentId: 'result-1',
      latestResultRevisionId: 'rev-1',
      latestResultAt: '2026-07-29T02:00:00.000Z'
    }, true);
    const noDeadlineProject = { ...projects[0], startDates: {}, stepDurations: {}, deadlines: {}, schedule: {} };
    const unset = getProjectWorkItemDeadlineMeta(noDeadlineProject, 2, item, {
      ...base,
      scheduleMode: '',
      plannedStartDate: '',
      plannedDurationWorkingDays: 0,
      plannedDeadlineDate: ''
    }, true);
    return JSON.stringify({
      inherited: { date: inherited.dateLabel, state: inherited.statusLabel, mode: inherited.modeLabel },
      conflict: { conflict: conflict.conflict, state: conflict.statusLabel },
      awaiting: { state: awaiting.statusLabel, tone: awaiting.tone },
      completedEarly: { state: completedEarly.statusLabel, tone: completedEarly.tone },
      unset: { date: unset.dateLabel, state: unset.statusLabel }
    });
  })()`, presentation.context));
  assert.equal(deadlineStates.inherited.date, "07/08/2026");
  assert.equal(deadlineStates.inherited.mode, "Trong khung thủ tục");
  assert.match(deadlineStates.inherited.state, /Còn 5 ngày/);
  assert.equal(deadlineStates.conflict.conflict, true);
  assert.match(deadlineStates.awaiting.state, /Trễ 2 ngày/);
  assert.equal(deadlineStates.awaiting.tone, "danger");
  assert.equal(deadlineStates.completedEarly.state, "Xong sớm 2 ngày");
  assert.equal(deadlineStates.completedEarly.tone, "success");
  assert.equal(deadlineStates.unset.date, "Chưa đặt");

  const completedSnapshot = trackerContext();
  seedScheduleRecords(completedSnapshot.context);
  const completedSnapshotResult = JSON.parse(vm.runInContext(`(() => {
    const item = STEP_DOCUMENTS[2][0];
    const id = getProjectWorkItemId(projects[0].id, 2, item.key);
    const record = getProjectWorkItemMap(projects[0].id).get(id);
    getProjectWorkItemMap(projects[0].id).set(id, {
      ...record,
      status: PROJECT_WORK_ITEM_STATUS.COMPLETED,
      latestRevision: 1,
      latestRevisionId: 'rev-completed',
      latestResultDocumentId: 'result-completed',
      latestResultRevisionId: 'rev-completed',
      latestResultAt: '2026-08-06T02:00:00.000Z',
      scheduleRevision: 1
    });
    projects[0].startDates[2] = '2026-07-27';
    projects[0].stepDurations[2] = 15;
    projects[0].deadlines[2] = '2026-08-14';
    const completed = getProjectWorkItemMap(projects[0].id).get(id);
    const effective = getProjectWorkItemEffectiveScheduleTarget(projects[0], 2, completed, true);
    const payload = buildProjectWorkItemSchedulePayload(projects[0], 2, 'Điều chỉnh lịch thủ tục');
    return JSON.stringify({
      effective,
      payloadTarget: payload.workItems.find(target => target.workItemId === id),
      currentProcedureDeadline: payload.stepSchedule.plannedDeadlineDate
    });
  })()`, completedSnapshot.context));
  assert.equal(completedSnapshotResult.currentProcedureDeadline, "2026-08-14");
  assert.equal(completedSnapshotResult.effective.plannedDeadlineDate, "2026-08-07", "Đầu việc đã xong phải giữ deadline canonical lịch sử");
  assert.equal(completedSnapshotResult.effective.isHistoricalSnapshot, true);
  assert.equal(completedSnapshotResult.payloadTarget.plannedDeadlineDate, "2026-08-07", "Payload không được dịch deadline đầu việc đã hoàn thành theo thủ tục mới");

  const customCalendar = trackerContext();
  seedScheduleRecords(customCalendar.context);
  const calendarResult = JSON.parse(vm.runInContext(`(() => {
    projects[0].schedule.calendarHolidays = ['2026-08-03'];
    getLocalToday = () => parseDateInput('2026-07-31');
    const item = STEP_DOCUMENTS[2][0];
    const id = getProjectWorkItemId(projects[0].id, 2, item.key);
    const record = getProjectWorkItemMap(projects[0].id).get(id);
    const meta = getProjectWorkItemDeadlineMeta(projects[0], 2, item, record, true);
    const start = parseDateInput('2026-07-31');
    const finish = parseDateInput('2026-08-04');
    return JSON.stringify({
      statusLabel: meta.statusLabel,
      countedDays: countProjectWorkingDaysInclusive(projects[0], start, finish),
      calculatedDeadline: formatDateInputValue(addProjectWorkingDays(projects[0], start, 2)),
      shiftedDeadline: shiftProjectWorkItemWorkingDate(projects[0], '2026-07-31', 1)
    });
  })()`, customCalendar.context));
  assert.match(calendarResult.statusLabel, /Còn 4 ngày/, "Đếm ngày còn lại phải loại ngày nghỉ riêng của dự án");
  assert.equal(calendarResult.countedDays, 2);
  assert.equal(calendarResult.calculatedDeadline, "2026-08-04", "Tính deadline phải bỏ qua ngày nghỉ riêng của dự án");
  assert.equal(calendarResult.shiftedDeadline, "2026-08-04", "Dịch deadline phải bỏ qua ngày nghỉ riêng của dự án");

  const multiStepDraft = trackerContext();
  const multiStepResult = JSON.parse(vm.runInContext(`(() => {
    const draft = projects[0].schedule.draft;
    draft.adjustingSteps = {
      1: { startedAt: '2026-07-23T01:00:00.000Z', expectedScheduleRevision: 3 },
      2: { startedAt: '2026-07-23T02:00:00.000Z', expectedScheduleRevision: 3 }
    };
    draft.deadlines[2] = '2026-08-10';
    applyProjectWorkItemScheduleResult(projects[0], 1, {
      expectedScheduleRevision: 3,
      stepSchedule: {
        plannedStartDate: '2026-07-20',
        plannedDurationWorkingDays: 5,
        plannedDeadlineDate: '2026-07-24'
      },
      workItems: []
    }, {
      ok: true,
      scheduleRevision: 4,
      version: 3,
      updatedWorkItems: []
    });
    return JSON.stringify({
      savedStepRemoved: !draft.adjustingSteps[1],
      remainingStepRevision: draft.adjustingSteps[2]?.expectedScheduleRevision,
      remainingStepDeadline: draft.deadlines[2],
      nextPayloadRevision: getProjectWorkItemScheduleExpectedRevision(projects[0], 2)
    });
  })()`, multiStepDraft.context));
  assert.equal(multiStepResult.savedStepRemoved, true);
  assert.equal(multiStepResult.remainingStepRevision, 4, "Lưu bước A phải rebase revision của nháp bước B cùng base");
  assert.equal(multiStepResult.remainingStepDeadline, "2026-08-10", "Rebase không được làm mất nội dung nháp bước B");
  assert.equal(multiStepResult.nextPayloadRevision, 4, "Nháp bước B phải lưu tiếp được trên revision mới");

  const slowHydration = trackerContext();
  const slowHydrationResult = JSON.parse(vm.runInContext(`(() => {
    const project = projects[0];
    const draft = project.schedule.draft;
    draft.adjustingSteps = {};
    projectWorkflowState.scheduleHydrationByProject.set(String(project.id), 'loading');
    const loadingRoadmap = renderComplianceRoadmap(project, 'on-track');
    beginStepScheduleAdjustment(project.id, 2);
    const openedWhileLoading = Boolean(draft.adjustingSteps[2]);

    draft.adjustingSteps[2] = {
      startedAt: '2026-07-23T02:00:00.000Z',
      expectedScheduleRevision: 0
    };
    hydrateProjectWorkItemSchedule(project, {
      scheduleRevision: 4,
      latestVersion: 3,
      workItemTargets: {},
      stepSchedules: {
        2: {
          stepId: 2,
          plannedStartDate: '2026-07-28',
          plannedDurationWorkingDays: 10,
          plannedDeadlineDate: '2026-08-10',
          scheduleRevision: 4
        }
      }
    });
    const cleanDraftRevision = draft.adjustingSteps[2]?.expectedScheduleRevision;
    const readyRoadmap = renderComplianceRoadmap(project, 'on-track');

    draft.workItemTargets.keep_me = {
      workItemId: 'keep_me',
      stepId: 2,
      mode: PROJECT_WORK_ITEM_SCHEDULE_MODE.FIXED,
      plannedStartDate: '2026-07-28',
      plannedDurationWorkingDays: 3,
      plannedDeadlineDate: '2026-07-30'
    };
    hydrateProjectWorkItemSchedule(project, {
      scheduleRevision: 5,
      latestVersion: 4,
      workItemTargets: {},
      stepSchedules: {
        2: {
          stepId: 2,
          plannedStartDate: '2026-07-29',
          plannedDurationWorkingDays: 10,
          plannedDeadlineDate: '2026-08-11',
          scheduleRevision: 5
        }
      }
    });
    return JSON.stringify({
      loadingButtonDisabled: loadingRoadmap.includes('step-schedule-adjust-btn" disabled title="Đang đồng bộ kế hoạch deadline"'),
      openedWhileLoading,
      cleanDraftRevision,
      readyButtonEnabled: !readyRoadmap.includes('step-schedule-adjust-btn" disabled'),
      dirtyDraftRevision: draft.adjustingSteps[2]?.expectedScheduleRevision,
      dirtyDraftPreserved: draft.workItemTargets.keep_me?.plannedDeadlineDate
    });
  })()`, slowHydration.context));
  assert.equal(slowHydrationResult.loadingButtonDisabled, true, "Phải khóa Sửa kế hoạch khi canonical còn đang tải");
  assert.equal(slowHydrationResult.openedWhileLoading, false, "Guard runtime không được mở nháp trước hydration");
  assert.equal(slowHydrationResult.cleanDraftRevision, 4, "Hydration chậm phải cập nhật revision cho nháp chưa có thay đổi");
  assert.equal(slowHydrationResult.readyButtonEnabled, true, "Sửa kế hoạch phải mở lại sau khi hydration sẵn sàng");
  assert.equal(slowHydrationResult.dirtyDraftRevision, 4, "Hydration mới từ thiết bị khác không được tự rebase nháp đã sửa");
  assert.equal(slowHydrationResult.dirtyDraftPreserved, "2026-07-30", "Hydration không được làm mất deadline đang nhập");

  const realtimeRetry = trackerContext();
  const scheduleSubscriptions = [];
  let scheduleUnsubscribeCalls = 0;
  realtimeRetry.window.dLegalCloudStore.subscribeProjectWorkItemSchedule = async (
    projectId,
    onSchedule,
    onError,
  ) => {
    scheduleSubscriptions.push({ projectId, onSchedule, onError });
    return () => { scheduleUnsubscribeCalls += 1; };
  };
  await vm.runInContext(
    "ensureProjectWorkItemScheduleHydrated(projects[0].id, { force: true })",
    realtimeRetry.context,
  );
  assert.equal(scheduleSubscriptions.length, 1, "Phải khởi tạo listener canonical deadline");
  scheduleSubscriptions[0].onError(new Error("Lỗi mạng tạm thời"));
  const failedHydration = JSON.parse(vm.runInContext(`JSON.stringify({
    state: getProjectWorkItemScheduleHydrationState(projects[0].id),
    subscriptionProjectId: projectWorkflowState.scheduleSubscriptionProjectId,
    hasUnsubscribe: typeof projectWorkflowState.scheduleUnsubscribe === 'function',
    roadmap: renderComplianceRoadmap(projects[0], 'on-track')
  })`, realtimeRetry.context));
  assert.equal(failedHydration.state, "error", "Lỗi realtime phải chuyển sang trạng thái có thể thử lại");
  assert.equal(failedHydration.subscriptionProjectId, "", "Listener lỗi phải nhả project ID để lần sau không return sớm");
  assert.equal(failedHydration.hasUnsubscribe, false, "Listener lỗi phải được dọn trước khi retry");
  assert.equal(scheduleUnsubscribeCalls, 1, "Listener lỗi phải được hủy đúng một lần");
  assert.equal(
    failedHydration.roadmap.includes("retryProjectWorkItemScheduleHydration"),
    true,
    "Giao diện lỗi phải có nút Thử lại",
  );
  await vm.runInContext(
    "ensureProjectWorkItemScheduleHydrated(projects[0].id)",
    realtimeRetry.context,
  );
  assert.equal(
    scheduleSubscriptions.length,
    1,
    "Render lại sau lỗi không được tự tạo vòng lặp đăng ký listener",
  );

  await vm.runInContext(
    "retryProjectWorkItemScheduleHydration(projects[0].id)",
    realtimeRetry.context,
  );
  assert.equal(scheduleSubscriptions.length, 2, "Thử lại phải đăng ký listener canonical mới");
  scheduleSubscriptions[1].onSchedule(null);
  const recoveredHydration = JSON.parse(vm.runInContext(`JSON.stringify({
    state: getProjectWorkItemScheduleHydrationState(projects[0].id),
    editEnabled: !renderComplianceRoadmap(projects[0], 'on-track').includes('step-schedule-adjust-btn" disabled')
  })`, realtimeRetry.context));
  assert.equal(recoveredHydration.state, "ready", "Snapshot sau retry phải mở lại trạng thái ready");
  assert.equal(recoveredHydration.editEnabled, true, "Owner/Admin phải sửa được lịch sau khi retry thành công");

  const firstPlanForStep = trackerContext();
  seedScheduleRecords(firstPlanForStep.context);
  let firstPlanRpcCalls = 0;
  let firstPlanPayload = null;
  firstPlanForStep.window.dLegalCloudStore.saveWorkItemSchedulePlan = async (_projectId, payload) => {
    firstPlanRpcCalls += 1;
    firstPlanPayload = JSON.parse(JSON.stringify(payload));
    return {
      ok: true,
      scheduleRevision: 4,
      version: 3,
      updatedWorkItems: payload.workItems.map(item => ({ ...item, scheduleRevision: 4 })),
    };
  };
  vm.runInContext(`
    projects[0].schedule.workItemScheduleRevision = 3;
    projects[0].schedule.workItemPlanVersion = 2;
    projects[0].schedule.workItemStepSchedules = {
      1: {
        stepId: 1,
        plannedStartDate: '2026-07-01',
        plannedDurationWorkingDays: 3,
        plannedDeadlineDate: '2026-07-03',
        scheduleRevision: 3
      }
    };
    window.confirm = () => true;
  `, firstPlanForStep.context);
  await vm.runInContext("saveStepScheduleDraft(projects[0].id, 2)", firstPlanForStep.context);
  assert.equal(firstPlanRpcCalls, 1, "Revision của thủ tục khác không được chặn kế hoạch đầu tiên của thủ tục hiện tại");
  assert.equal(firstPlanPayload.expectedScheduleRevision, 3, "Kế hoạch đầu tiên của thủ tục vẫn phải dùng global revision để chống ghi đè");
  assert.equal(firstPlanPayload.reason, "Xác nhận Kế hoạch gốc");
  assert.equal(firstPlanForStep.getSaveScheduleVersionCalls(), 1, "Lần lưu lịch đầu tiên phải xác lập Baseline qua RPC riêng");
  assert.deepEqual(firstPlanForStep.getLastScheduleVersionPayload(), {
    projectId: "Dự án KCN 1",
    expectedRevision: 1,
    kind: "baseline",
    revisionName: "",
    setAsBaseline: true,
    directChangeCount: 0,
  });

  const retryMissingRevision = trackerContext();
  seedScheduleRecords(retryMissingRevision.context);
  let retryScheduleRpcCalls = 0;
  retryMissingRevision.window.dLegalCloudStore.saveWorkItemSchedulePlan = async () => {
    retryScheduleRpcCalls += 1;
    return { ok: true };
  };
  vm.runInContext(`
    projects[0].schedule.workItemScheduleRevision = 4;
    projects[0].schedule.workItemStepSchedules = {
      2: {
        stepId: 2,
        plannedStartDate: '2026-07-27',
        plannedDurationWorkingDays: 10,
        plannedDeadlineDate: '2026-08-07',
        scheduleRevision: 4
      }
    };
    projects[0].schedule.planVersions = [{
      id: 'Dự án KCN 1_v0', kind: 'baseline', version: 0, name: 'Kế hoạch gốc',
      tasks: [{
        id: '2', plannedStart: '2026-07-20', plannedFinish: '2026-07-31',
        durationWorkingDays: 10, dependencies: []
      }]
    }];
    projects[0].schedule.draft.adjustingSteps = {};
  `, retryMissingRevision.context);
  await vm.runInContext("saveStepScheduleDraft(projects[0].id, 2)", retryMissingRevision.context);
  assert.equal(retryScheduleRpcCalls, 0, "Retry chỉ chốt Revision, không lưu lặp lịch đầu việc đã thành công");
  assert.equal(retryMissingRevision.getSaveScheduleVersionCalls(), 1, "Lịch khác phiên bản gần nhất phải cho phép hoàn tất Revision sau lỗi mạng");
  assert.equal(retryMissingRevision.getLastScheduleVersionPayload()?.kind, "revision");

  const incompleteStep = trackerContext();
  seedScheduleRecords(incompleteStep.context);
  let incompleteRpcCalls = 0;
  incompleteStep.window.dLegalCloudStore.saveWorkItemSchedulePlan = async () => {
    incompleteRpcCalls += 1;
    return { ok: true };
  };
  vm.runInContext(`
    projects[0].startDates[2] = '';
    projects[0].stepDurations[2] = 0;
    projects[0].deadlines[2] = '';
    window.confirm = () => true;
  `, incompleteStep.context);
  await vm.runInContext("saveStepScheduleDraft(projects[0].id, 2)", incompleteStep.context);
  assert.equal(incompleteRpcCalls, 0, "Lịch thủ tục trống hoàn toàn vẫn phải bị chặn trước RPC");
  assert.match(
    incompleteStep.context.window.__scheduleNotices.at(-1)?.message || "",
    /Lịch thủ tục cần có đủ ngày bắt đầu, thời lượng và deadline/,
    "Validation phải hướng dẫn nhập đủ lịch thủ tục",
  );

  const flow = trackerContext();
  seedScheduleRecords(flow.context);
  vm.runInContext(`(() => {
    const firstItem = STEP_DOCUMENTS[2][0];
    const firstId = getProjectWorkItemId(projects[0].id, 2, firstItem.key);
    const firstRecord = getProjectWorkItemMap(projects[0].id).get(firstId);
    projects[0].schedule.draft.workItemTargets[firstId] = {
      workItemId: firstId,
      stepId: 2,
      mode: PROJECT_WORK_ITEM_SCHEDULE_MODE.FIXED,
      plannedStartDate: '2026-07-27',
      plannedDurationWorkingDays: 11,
      plannedDeadlineDate: '2026-08-10',
      predecessorWorkItemId: '',
      lagWorkingDays: 0
    };
  })()`, flow.context);

  let rpcCalls = 0;
  let capturedPayload = null;
  flow.window.dLegalCloudStore.saveWorkItemSchedulePlan = async (_projectId, payload) => {
    rpcCalls += 1;
    capturedPayload = JSON.parse(JSON.stringify(payload));
    return {
      ok: true,
      scheduleRevision: 1,
      version: 0,
      updatedWorkItems: payload.workItems.map(item => ({ ...item, scheduleRevision: 1 })),
    };
  };
  flow.window.confirm = () => {
    throw new Error("Deadline vượt khung phải bị chặn trước bước xác nhận");
  };
  await vm.runInContext("saveStepScheduleDraft(projects[0].id, 2)", flow.context);
  assert.equal(rpcCalls, 0, "Deadline vượt khung thủ tục phải bị chặn trước RPC");
  assert.match(
    flow.context.window.__scheduleNotices.at(-1)?.message || "",
    /ngoài thời gian|sửa lịch thủ tục trước/i,
    "Thông báo phải hướng dẫn sửa deadline hoặc lịch thủ tục",
  );
  assert.equal(flow.getSaveProjectsCalls(), 0, "Deadline không hợp lệ không được lưu aggregate cục bộ");

  vm.runInContext(`(() => {
    const firstItem = STEP_DOCUMENTS[2][0];
    const firstId = getProjectWorkItemId(projects[0].id, 2, firstItem.key);
    projects[0].schedule.draft.workItemTargets[firstId] = {
      ...projects[0].schedule.draft.workItemTargets[firstId],
      plannedDurationWorkingDays: 10,
      plannedDeadlineDate: '2026-08-07'
    };
  })()`, flow.context);
  flow.window.confirm = message => {
    assert.match(message, /Tất cả deadline đầu việc nằm trong khung thủ tục/i, "Preview phải xác nhận kế hoạch không còn xung đột");
    return true;
  };
  await vm.runInContext("saveStepScheduleDraft(projects[0].id, 2)", flow.context);
  assert.equal(rpcCalls, 1);
  assert.equal(Object.prototype.hasOwnProperty.call(capturedPayload, "acceptDeadlineConflicts"), false);
  assert.equal(capturedPayload.workItems[0].scheduleMode, "fixed");
  assert.equal(capturedPayload.workItems[1].scheduleMode, "follow_schedule");
  assert.equal(Boolean(capturedPayload.workItems[1].predecessorWorkItemId), true);
  assert.equal(flow.getSaveProjectsCalls(), 1, "Lịch đã lưu phải đồng bộ tiến độ hiện tại trước khi chốt Baseline");
  assert.equal(flow.getSaveScheduleVersionCalls(), 1, "Lịch hợp lệ phải tạo Baseline qua RPC phiên bản riêng");

  const unavailable = trackerContext();
  seedScheduleRecords(unavailable.context);
  vm.runInContext(`
    projects[0].schedule.draft.deadlines[2] = '2026-08-10';
    window.confirm = () => true;
    delete window.dLegalCloudStore.saveWorkItemSchedulePlan;
  `, unavailable.context);
  await vm.runInContext("saveStepScheduleDraft(projects[0].id, 2)", unavailable.context);
  assert.equal(unavailable.project.deadlines[2], "2026-08-07", "RPC unavailable không được apply draft");
  assert.equal(unavailable.project.schedule.draft.deadlines[2], "2026-08-10", "RPC unavailable phải giữ draft");
  assert.equal(unavailable.getSaveProjectsCalls(), 0);

  const rejected = trackerContext();
  seedScheduleRecords(rejected.context);
  vm.runInContext(`
    projects[0].schedule.draft.deadlines[2] = '2026-08-10';
    window.confirm = () => true;
    window.dLegalCloudStore.saveWorkItemSchedulePlan = async () => {
      throw new Error('Kế hoạch đã đổi trên thiết bị khác');
    };
  `, rejected.context);
  await vm.runInContext("saveStepScheduleDraft(projects[0].id, 2)", rejected.context);
  assert.equal(rejected.project.deadlines[2], "2026-08-07", "RPC lỗi không được apply draft");
  assert.equal(rejected.project.schedule.draft.deadlines[2], "2026-08-10", "RPC lỗi phải giữ draft để sửa lại");
  const drawerEditFlow = trackerContext();
  seedScheduleRecords(drawerEditFlow.context);
  let templateModalOpened = false;
  let drawerRpcCalls = 0;
  drawerEditFlow.window.dLegalCloudStore.saveWorkItemSchedulePlan = async (_projectId, payload) => {
    drawerRpcCalls += 1;
    return {
      ok: true,
      scheduleRevision: 1,
      version: 0,
      updatedWorkItems: payload.workItems.map(item => ({ ...item, scheduleRevision: 1 })),
    };
  };
  drawerEditFlow.context.showTemplateCascadeChoice = async () => {
    templateModalOpened = true;
    return { applyTemplateCascade: false };
  };
  vm.runInContext(`
    editProjectWorkItemScheduleFromDrawer(projects[0].id, 2, 0);
  `, drawerEditFlow.context);
  assert.equal(templateModalOpened, false, 'Sửa kế hoạch từ Drawer đầu việc không được bật popup thủ tục template cascade.');
  assert.equal(drawerEditFlow.project.schedule.draft.adjustingSteps[2].isDrawerEdit, true, 'Sửa kế hoạch từ Drawer phải kích hoạt chế độ isDrawerEdit.');
  vm.runInContext(`
    updateProjectWorkItemDeadline(projects[0].id, 2, 0, '2026-07-31');
  `, drawerEditFlow.context);
  await vm.runInContext("saveStepScheduleDraft(projects[0].id, 2)", drawerEditFlow.context);
  assert.equal(drawerRpcCalls, 1, 'Lưu kế hoạch từ Drawer phải gọi RPC lưu kế hoạch đầu việc.');
  assert.equal(drawerEditFlow.getSaveScheduleVersionCalls(), 0, 'Sửa deadline riêng của đầu việc từ Drawer không được kích hoạt popup version/revision toàn dự án.');

  console.log("Work-item deadline UI/RPC contracts passed.");
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
