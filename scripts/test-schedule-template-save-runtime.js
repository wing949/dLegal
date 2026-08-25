"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync("assets/js/admin-users.js", "utf8");
const start = source.indexOf("async function loadScheduleTemplate()");
const end = source.indexOf("async function applyScheduleTemplateRevision()", start);
assert.ok(start >= 0 && end > start, "Không tìm thấy luồng tải và lưu Mẫu tiến độ.");
const scheduleFlow = source.slice(start, end);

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
  let toastCount = 0;
  const elements = {
    scheduleTemplateReason: element("Điều chỉnh thời lượng kiểm thử."),
    scheduleTemplateReauthenticatePanel: element(),
    scheduleTemplateReauthenticatePassword: element("MatKhauKiemThu1!"),
    confirmScheduleTemplateReauthenticate: element(),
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
          const error = new Error("Vui lòng xác thực lại trước khi thực hiện thao tác quản trị.");
          error.code = "api/failed-precondition";
          error.details = { message: error.message };
          throw error;
        }
        persisted = {
          ...payload.template,
          revision: Number(payload.expectedRevision) + 1,
          reason: payload.reason,
        };
        return persisted;
      }
      if (action === "getDefaultScheduleTemplate") return persisted;
      if (action === "listDefaultScheduleTemplateRevisions") {
        return persisted.revision > 0 ? [{ revision: persisted.revision, reason: persisted.reason }] : [];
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
    hasCurrentPermission() { return true; },
    scheduleTemplateIsDirty() { return true; },
    scheduleTemplatePayload() { return context.scheduleTemplateDraft; },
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
    updateScheduleTemplateSaveState() {},
    renderScheduleTemplateEditor() {},
    showToast() { toastCount += 1; },
    t(_key, _params, fallback) { return fallback; },
    lastError: "",
  };
  vm.runInNewContext(scheduleFlow, context, { filename: "schedule-template-save-runtime.js" });

  assert.equal(await context.saveScheduleTemplate(), false);
  assert.equal(saveCalls, 1);
  assert.equal(elements.scheduleTemplateReauthenticatePanel.hidden, false);
  assert.match(context.lastError, /xác thực quản trị/);

  elements.scheduleTemplateReauthenticatePassword.value = "MatKhauKiemThu1!";
  await context.reauthenticateAndSaveScheduleTemplate();
  assert.equal(saveCalls, 2);
  assert.equal(persisted.revision, 1);
  assert.equal(persisted.tasks["1"].durationWorkingDays, 46);
  assert.equal(toastCount, 1);

  context.scheduleTemplate = null;
  context.scheduleTemplateDraft = null;
  await context.loadScheduleTemplate();
  assert.equal(context.scheduleTemplate.revision, 1);
  assert.equal(context.scheduleTemplateDraft.tasks["1"].durationWorkingDays, 46);
  assert.deepEqual(Array.from(context.scheduleTemplateRevisions, item => item.revision), [1]);
  console.log("Schedule template save, reauthentication and reload runtime checks passed.");
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
