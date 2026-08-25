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
  const revisionHelpersSource = sliceFunction(source, "function selectedRoadmapRevisionName()", "function roadmapRevisionReason(revisionName)");
  const collectSource = sliceFunction(source, "function collectRoadmapNodes()", "function captureDrafts()");
  const captureSource = sliceFunction(source, "function captureDrafts()", "function reasonFor(action)");
  const saveAllSource = sliceFunction(source, "async function saveAll()", "async function uploadAssets(kind)");
  const calls = [];
  const workItem = {
    id: "cp1_item_1",
    key: "irc",
    parentId: "",
    title: "IRC",
    legalBasis: "Nghị định mẫu",
    completionRequirement: "Có kết quả chấp thuận",
    templateRef: "templates/irc.docx",
    assetIds: ["asset_1"],
    context: "both",
    order: 1,
    active: true,
  };
  const roadmapNode = {
    id: "cp1",
    code: "CP1",
    parentId: "",
    title: "Giấy tờ pháp lý của Chủ đầu tư",
    description: "",
    legalBasis: "",
    assetIds: [],
    workItems: [workItem],
    order: 1,
    active: true,
  };
  const state = {
    overview: {
      roadmap: { revision: 2, revisionName: "Mốc hiện hành", nodes: [roadmapNode] },
      notifications: { revision: 1 },
      ai: { revision: 1 },
    },
    drafts: {
      roadmap: { nodes: JSON.parse(JSON.stringify([roadmapNode])) },
      notifications: { reminderDays: [7], escalationDays: 3, templates: [] },
      ai: {},
    },
    reasons: {},
    selectedRoadmapRevision: 2,
    expandedRoadmapId: "cp1",
    roadmapRevisions: [
      { revision: 2, revisionName: "Mốc hiện hành" },
      { revision: 1, revisionName: "Mốc lịch sử" },
    ],
  };
  const revisionNameInput = { dataset: { governanceReason: "save-roadmap" }, value: "Mốc hiện hành" };
  const tabRow = {
    querySelector() { return null; },
  };
  const workItemRow = {
    dataset: {
      roadmapWorkItemId: workItem.id,
      roadmapWorkItemKey: workItem.key,
      roadmapWorkItemLegalBasis: workItem.legalBasis,
      roadmapWorkItemContext: workItem.context,
      roadmapWorkItemAssetIds: JSON.stringify(workItem.assetIds),
    },
    querySelector(selector) {
      if (selector.includes('field="title"')) return { value: workItem.title };
      if (selector.includes('field="active"')) return { checked: true };
      return null;
    },
  };
  const target = {
    querySelectorAll(selector) {
      if (selector === "[data-governance-reason]") return [revisionNameInput];
      if (selector === ".admin-roadmap-step-tab-row") return [tabRow];
      if (selector === 'tr[data-roadmap-work-item="true"]') return [workItemRow];
      return [];
    },
    querySelector(selector) {
      if (selector.startsWith('.admin-roadmap-step-tab-row[data-roadmap-id=')) return tabRow;
      if (selector === ".admin-roadmap-step-tab-row") return tabRow;
      return null;
    },
  };
  const context = {
    JSON,
    Number,
    Object,
    String,
    state,
    root() { return target; },
    roadmapRevisionItem(revision) {
      return state.roadmapRevisions.find(item => Number(item.revision) === Number(revision))
        || (Number(state.overview.roadmap.revision) === Number(revision) ? state.overview.roadmap : null);
    },
    roadmapWorkItemsForNode(node) { return node?.workItems || []; },
    byId() { return null; },
    client() {
      return {
        async call(action, payload) {
          calls.push({ action, payload });
          if (action === "renameRoadmapRevision") {
            const item = state.roadmapRevisions.find(revision => revision.revision === payload.revision);
            if (item) item.revisionName = payload.revisionName;
          }
          return {};
        },
      };
    },
    async loadOverview() {},
    showToast() {},
    tr(_key, fallback) { return fallback; },
    roadmapRevisionReason(name) { return `Tạo R3${name ? ` - ${name}` : ""}.`; },
  };
  vm.runInNewContext(`${revisionHelpersSource}\n${collectSource}\n${captureSource}\n${saveAllSource}`, context);

  context.captureDrafts();
  assert.equal(Object.hasOwn(state.reasons, "save-roadmap"), false, "Tên không đổi không được đánh dấu roadmap là dirty.");
  assert.equal(state.drafts.roadmap.nodes[0].workItems[0].completionRequirement, workItem.completionRequirement);
  assert.equal(state.drafts.roadmap.nodes[0].workItems[0].templateRef, workItem.templateRef);
  assert.equal(state.drafts.roadmap.nodes[0].workItems[0].parentId, workItem.parentId);
  assert.equal(context.roadmapNodesFingerprint(state.drafts.roadmap.nodes), context.roadmapNodesFingerprint(state.overview.roadmap.nodes));

  state.reasons["save-notifications"] = "Điều chỉnh lịch cảnh báo.";
  await context.saveAll();
  assert.deepEqual(calls.map(call => call.action), ["saveGovernanceSetting"]);

  calls.length = 0;
  state.selectedRoadmapRevision = 1;
  revisionNameInput.value = "Mốc lịch sử";
  assert.equal(context.selectedRoadmapRevisionName(), "Mốc lịch sử");
  context.captureDrafts();
  assert.equal(Object.hasOwn(state.reasons, "save-roadmap"), false);

  state.reasons = { "save-roadmap": "Tên mới" };
  revisionNameInput.value = "Tên mới";
  await context.saveAll();
  assert.deepEqual(calls.map(call => call.action), ["renameRoadmapRevision"]);
  assert.equal(state.overview.roadmap.revision, 2);
  assert.equal(state.selectedRoadmapRevision, 1);
  assert.equal(context.selectedRoadmapRevisionName(), "Tên mới");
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
