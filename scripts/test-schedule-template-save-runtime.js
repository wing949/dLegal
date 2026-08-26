"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync("assets/js/admin-users.js", "utf8");
const saveStateStart = source.indexOf("function updateScheduleTemplateSaveState()");
const saveStateEnd = source.indexOf("function renderScheduleTemplateAnchor()", saveStateStart);
const start = source.indexOf("async function loadScheduleTemplate()");
const end = source.indexOf("async function renameScheduleTemplateRevision()", start);
assert.ok(saveStateStart >= 0 && saveStateEnd > saveStateStart, "Không tìm thấy trạng thái khóa khi lưu Mẫu tiến độ.");
assert.ok(start >= 0 && end > start, "Không tìm thấy luồng tải và lưu Mẫu tiến độ.");
const scheduleFlow = `${source.slice(saveStateStart, saveStateEnd)}\n${source.slice(start, end)}`;

function element(value = "") {
  return {
    value,
    hidden: false,
    disabled: false,
    textContent: "",
    inert: false,
    focus() {},
    reportValidity() { return true; },
    setAttribute(name, nextValue) { this[name] = nextValue; },
  };
}

async function run() {
  let reauthenticated = false;
  let persisted = {
    id: "default",
    name: "Mẫu tiến độ mặc định",
    revision: 0,
    workflowStepIds: ["1"],
    anchorStepId: "1",
    tasks: { "1": { durationWorkingDays: 45, dependencies: [] } },
  };
  let saveCalls = 0;
  let getRevisionCalls = 0;
  let toastCount = 0;
  let releaseExpiredRequest;
  const expiredRequestGate = new Promise(resolve => { releaseExpiredRequest = resolve; });
  const elements = {
    scheduleTemplateReason: element("Điều chỉnh thời lượng kiểm thử."),
    renameScheduleTemplateRevisionButton: element(),
    scheduleTemplateReauthenticatePanel: element(),
    scheduleTemplateReauthenticateLabel: element(),
    scheduleTemplateReauthenticatePassword: element("MatKhauKiemThu1!"),
    confirmScheduleTemplateReauthenticate: element(),
    scheduleTemplateReauthenticateSubmitLabel: element(),
    saveScheduleTemplateButton: element(),
    scheduleTemplateLoadingState: element(),
    scheduleTemplateErrorState: element(),
    scheduleTemplateEditor: element(),
    scheduleTemplateAnchorField: element(),
    scheduleTemplateAnchor: element(),
    scheduleTemplateRevisionSelect: element("0"),
    scheduleTemplateRoadmapRevisionSelect: element("0"),
    applyScheduleTemplateRevisionButton: element(),
    deleteScheduleTemplateRevisionButton: element(),
    refreshScheduleTemplateButton: element(),
    scheduleTemplateErrorMessage: element(),
  };
  elements.scheduleTemplateReauthenticatePanel.hidden = true;

  const client = {
    async call(action, payload) {
      if (action === "saveDefaultScheduleTemplate") {
        saveCalls += 1;
        if (!reauthenticated) {
          await expiredRequestGate;
          const error = new Error("Vui lòng xác thực lại trước khi thực hiện thao tác quản trị.");
          error.code = "api/failed-precondition";
          error.details = { message: error.message };
          throw error;
        }
        persisted = {
          ...payload.template,
          revision: Number(payload.expectedRevision) + 1,
          reason: payload.reason,
          revisionName: payload.revisionName,
        };
        return persisted;
      }
      if (action === "getDefaultScheduleTemplate") return persisted;
      if (action === "getDefaultScheduleTemplateRevision") {
        getRevisionCalls += 1;
        return {
          id: "default",
          name: "Mẫu tiến độ mặc định",
          revision: 1,
          revisionName: "IRC đã hoàn thành",
          workflowStepIds: ["1"],
          anchorStepId: "1",
          tasks: { "1": { durationWorkingDays: 12, dependencies: [] } },
        };
      }
      if (action === "listDefaultScheduleTemplateRevisions") {
        return persisted.revision > 0 ? [{
          revision: persisted.revision,
          displayRevision: 1,
          reason: persisted.reason,
          revisionName: persisted.revisionName,
        }] : [];
      }
      if (action === "listRoadmapRevisions") return [];
      throw new Error(`RPC không được dự kiến: ${action}`);
    },
    async reauthenticateWithPassword(password) {
      assert.equal(password, "MatKhauKiemThu1!");
      reauthenticated = true;
    },
  };

  const context = {
    Promise,
    Number,
    String,
    elements,
    client,
    scheduleTemplate: persisted,
    scheduleTemplateDraft: { ...persisted, tasks: { "1": { durationWorkingDays: 46, dependencies: [] } } },
    scheduleTemplateRevisions: [],
    scheduleTemplateRoadmapRevisions: [],
    scheduleTemplateLoaded: true,
    scheduleTemplateSaving: false,
    scheduleTemplatePendingDeleteRevision: null,
    hasCurrentPermission() { return true; },
    scheduleTemplateIsDirty() { return true; },
    scheduleTemplatePayload() { return context.scheduleTemplateDraft; },
    scheduleTemplateDisplayRevision(revision) {
      const internalRevision = Number(revision || 0);
      const stored = context.scheduleTemplateRevisions.find(item => Number(item.revision) === internalRevision);
      return Number(stored?.displayRevision) || context.scheduleTemplateRevisions.length + 1;
    },
    updateScheduleTemplateRevisionNameState() {},
    cloneScheduleTemplate(value) { return JSON.parse(JSON.stringify(value)); },
    requiresRecentAuthentication(error) {
      return error?.code === "api/failed-precondition" && String(error?.message || "").includes("xác thực lại");
    },
    apiErrorMessage(error) { return String(error?.details?.message || error?.message || "Lỗi"); },
    setScheduleTemplateError(message = "") { context.lastError = String(message); },
    setScheduleTemplateReauthenticationPanel(visible) {
      elements.scheduleTemplateReauthenticatePanel.hidden = !visible;
      if (!visible) elements.scheduleTemplateReauthenticatePassword.value = "";
    },
    setButtonBusy() {},
    renderScheduleTemplateEditor() {},
    showToast() { toastCount += 1; },
    t(_key, _params, fallback) { return fallback; },
    lastError: "",
  };
  vm.runInNewContext(scheduleFlow, context, { filename: "schedule-template-save-runtime.js" });

  const firstSave = context.saveScheduleTemplate();
  await Promise.resolve();
  assert.equal(saveCalls, 1);
  assert.equal(elements.scheduleTemplateEditor.inert, true);
  assert.equal(elements.scheduleTemplateEditor["aria-busy"], "true");
  assert.equal(elements.scheduleTemplateReason.readOnly, true);
  assert.equal(elements.scheduleTemplateRevisionSelect.disabled, true);
  assert.equal(elements.scheduleTemplateRoadmapRevisionSelect.disabled, true);
  assert.equal(elements.scheduleTemplateAnchor.disabled, true);
  assert.equal(elements.refreshScheduleTemplateButton.disabled, true);
  assert.equal(elements.saveScheduleTemplateButton.disabled, true);
  assert.equal(await context.saveScheduleTemplate(), false);
  assert.equal(saveCalls, 1, "Không được gửi RPC lưu lần hai khi lần đầu vẫn đang chờ.");
  releaseExpiredRequest();
  assert.equal(await firstSave, false);
  assert.equal(elements.scheduleTemplateReauthenticatePanel.hidden, false);
  assert.match(context.lastError, /xác thực quản trị/);
  assert.equal(elements.scheduleTemplateEditor.inert, true, "Bản nháp phải tiếp tục bị khóa trong lúc chờ xác thực lại.");

  elements.scheduleTemplateReauthenticatePassword.value = "MatKhauKiemThu1!";
  await context.reauthenticateAndSaveScheduleTemplate();
  assert.equal(saveCalls, 2);
  assert.equal(persisted.revision, 1);
  assert.equal(persisted.tasks["1"].durationWorkingDays, 46);
  assert.equal(persisted.revisionName, "Điều chỉnh thời lượng kiểm thử.");
  assert.equal(toastCount, 1);
  assert.equal(elements.scheduleTemplateReauthenticatePanel.hidden, true);
  assert.equal(elements.scheduleTemplateEditor.inert, false);
  assert.equal(elements.scheduleTemplateReason.readOnly, false);
  assert.equal(elements.refreshScheduleTemplateButton.disabled, false);

  context.scheduleTemplate = null;
  context.scheduleTemplateDraft = null;
  await context.loadScheduleTemplate();
  assert.equal(context.scheduleTemplate.revision, 1);
  assert.equal(context.scheduleTemplateDraft.tasks["1"].durationWorkingDays, 46);
  assert.deepEqual(Array.from(context.scheduleTemplateRevisions, item => item.revision), [1]);

  const currentTemplate = {
    ...persisted,
    revision: 2,
    revisionName: "Tiến độ hiện hành",
    tasks: { "1": { durationWorkingDays: 50, dependencies: [] } },
  };
  context.scheduleTemplate = currentTemplate;
  context.scheduleTemplateDraft = JSON.parse(JSON.stringify(currentTemplate));
  elements.scheduleTemplateRevisionSelect.value = "1";
  elements.scheduleTemplateReason.value = "IRC đã hoàn thành";

  const saveCallsBeforeApply = saveCalls;
  await context.applyScheduleTemplateRevision();

  assert.equal(getRevisionCalls, 1, "Áp dụng phải đọc đúng Mẫu Tiến độ đã chọn.");
  assert.equal(saveCalls, saveCallsBeforeApply, "Áp dụng không được gọi RPC lưu hoặc tự sinh Mẫu Tiến độ mới.");
  assert.equal(context.scheduleTemplate.revision, 2, "Áp dụng không được thay đổi Mẫu Tiến độ đang lưu trong database.");
  assert.equal(context.scheduleTemplateDraft.revision, 1, "Bản nháp phải giữ dấu vết Mẫu Tiến độ nguồn đã chọn.");
  assert.equal(context.scheduleTemplateDraft.tasks["1"].durationWorkingDays, 12, "Bản nháp phải nhận đúng thời lượng của Mẫu Tiến độ đã chọn.");
  console.log("Schedule template save, reauthentication and reload runtime checks passed.");
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
