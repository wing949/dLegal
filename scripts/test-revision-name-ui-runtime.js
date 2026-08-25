"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function sliceFunction(source, startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start);
  assert.ok(start >= 0 && end > start, `Không tìm thấy ${startMarker}.`);
  return source.slice(start, end);
}

async function testGovernanceSaveAllDoesNotCreateUnwantedRevision() {
  const source = fs.readFileSync("assets/js/admin-governance.js", "utf8");
  const captureSource = sliceFunction(source, "function captureDrafts()", "function reasonFor(action)");
  const saveAllSource = sliceFunction(source, "async function saveAll()", "async function uploadAssets(kind)");
  const calls = [];
  const state = {
    overview: {
      roadmap: { revision: 2, revisionName: "Mốc hiện hành", nodes: [{ id: "cp1" }] },
      notifications: { revision: 1 },
      ai: { revision: 1 },
    },
    drafts: {
      roadmap: { nodes: [{ id: "cp1" }] },
      notifications: { reminderDays: [7], escalationDays: 3, templates: [] },
      ai: {},
    },
    reasons: {},
    selectedRoadmapRevision: 2,
  };
  const revisionNameInput = { dataset: { governanceReason: "save-roadmap" }, value: "Mốc hiện hành" };
  const target = {
    querySelectorAll(selector) { return selector === "[data-governance-reason]" ? [revisionNameInput] : []; },
    querySelector() { return null; },
  };
  const context = {
    JSON,
    Number,
    Object,
    String,
    state,
    root() { return target; },
    roadmapRevisionItem() { return state.overview.roadmap; },
    byId() { return null; },
    collectRoadmapNodes() { return state.drafts.roadmap.nodes; },
    client() { return { async call(action, payload) { calls.push({ action, payload }); return {}; } }; },
    async loadOverview() {},
    showToast() {},
    tr(_key, fallback) { return fallback; },
    roadmapRevisionReason(name) { return `Tạo R3${name ? ` - ${name}` : ""}.`; },
  };
  vm.runInNewContext(`${captureSource}\n${saveAllSource}`, context);

  context.captureDrafts();
  assert.equal(Object.hasOwn(state.reasons, "save-roadmap"), false, "Tên không đổi không được đánh dấu roadmap là dirty.");

  state.reasons["save-notifications"] = "Điều chỉnh lịch cảnh báo.";
  await context.saveAll();
  assert.deepEqual(calls.map(call => call.action), ["saveGovernanceSetting"]);

  calls.length = 0;
  state.reasons = { "save-roadmap": "Tên mới" };
  revisionNameInput.value = "Tên mới";
  await context.saveAll();
  assert.deepEqual(calls.map(call => call.action), ["renameRoadmapRevision"]);
  assert.equal(state.overview.roadmap.revision, 2);
}

async function testDeleteRevisionResetsNameState() {
  const governanceSource = fs.readFileSync("assets/js/admin-governance.js", "utf8");
  const governanceDeleteSource = sliceFunction(
    governanceSource,
    "async function deleteRoadmapRevision(revisionNumber)",
    "async function saveNotifications()",
  );
  const governanceState = {
    overview: { roadmap: { revision: 2, revisionName: "Hiện hành" } },
    roadmapRevisions: [{ revision: 2, revisionName: "Hiện hành" }, { revision: 1, revisionName: "Tên cũ" }],
    selectedRoadmapRevision: 1,
    reasons: { "save-roadmap": "Tên cũ" },
  };
  const governanceContext = {
    Number,
    state: governanceState,
    window: { confirm() { return true; } },
    tr(_key, fallback) { return fallback; },
    showToast() {},
    render() {},
    client() {
      return {
        async call(action) {
          if (action === "listRoadmapRevisions") return [{ revision: 2, revisionName: "Hiện hành" }];
          return { revision: 1 };
        },
      };
    },
  };
  vm.runInNewContext(governanceDeleteSource, governanceContext);
  await governanceContext.deleteRoadmapRevision(1);
  assert.equal(governanceState.selectedRoadmapRevision, 2);
  assert.equal(Object.hasOwn(governanceState.reasons, "save-roadmap"), false);

  const scheduleSource = fs.readFileSync("assets/js/admin-users.js", "utf8");
  const scheduleDeleteSource = sliceFunction(
    scheduleSource,
    "async function deleteScheduleTemplateRevision()",
    "function normalizeRolePolicy(raw)",
  );
  const elements = {
    scheduleTemplateRevisionSelect: { value: "1" },
    scheduleTemplateReason: { value: "Tên cũ" },
  };
  const scheduleContext = {
    Number,
    elements,
    scheduleTemplate: { revision: 2, revisionName: "Hiện hành" },
    scheduleTemplateRevisions: [],
    window: { confirm() { return true; } },
    t(_key, _params, fallback) { return fallback; },
    showToast() {},
    updateScheduleTemplateRevisionNameState() {},
    renderScheduleTemplateEditor() { elements.scheduleTemplateRevisionSelect.value = "2"; },
    client: {
      async call(action) {
        if (action === "listDefaultScheduleTemplateRevisions") return [{ revision: 2, revisionName: "Hiện hành" }];
        return { revision: 1 };
      },
    },
  };
  vm.runInNewContext(scheduleDeleteSource, scheduleContext);
  await scheduleContext.deleteScheduleTemplateRevision();
  assert.equal(elements.scheduleTemplateRevisionSelect.value, "2");
  assert.equal(elements.scheduleTemplateReason.value, "Hiện hành");
}

Promise.resolve()
  .then(testGovernanceSaveAllDoesNotCreateUnwantedRevision)
  .then(testDeleteRevisionResetsNameState)
  .then(() => console.log("Revision name UI runtime checks passed."))
  .catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
