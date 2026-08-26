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
  const parentWorkItem = {
    id: "cp1_item_parent",
    key: "parent",
    parentId: "",
    title: "Đầu việc cha",
    legalBasis: "",
    completionRequirement: "",
    templateRef: "",
    assetIds: [],
    context: "both",
    order: 1,
    active: true,
  };
  const workItem = {
    id: "cp1_item_1",
    key: "irc",
    parentId: parentWorkItem.id,
    title: "IRC",
    legalBasis: "Nghị định mẫu",
    completionRequirement: "Có kết quả chấp thuận",
    templateRef: "templates/irc.docx",
    assetIds: ["asset_1"],
    context: "both",
    order: 2,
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
    workItems: [parentWorkItem, workItem],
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
  const createWorkItemRow = item => ({
    dataset: {
      roadmapWorkItemId: item.id,
      roadmapWorkItemKey: item.key,
      roadmapWorkItemLegalBasis: item.legalBasis,
      roadmapWorkItemContext: item.context,
      roadmapWorkItemAssetIds: JSON.stringify(item.assetIds),
    },
    querySelector(selector) {
      if (selector.includes('field="title"')) return { value: item.title };
      if (selector.includes('field="active"')) return { checked: item.active };
      return null;
    },
  });
  const workItemRows = [createWorkItemRow(parentWorkItem), createWorkItemRow(workItem)];
  const target = {
    querySelectorAll(selector) {
      if (selector === "[data-governance-reason]") return [revisionNameInput];
      if (selector === ".admin-roadmap-step-tab-row") return [tabRow];
      if (selector === 'tr[data-roadmap-work-item="true"]') return workItemRows;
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
    roadmapWorkItemsForNode(node) {
      if (Array.isArray(node?.workItems) && node.workItems.length) return node.workItems;
      return [parentWorkItem];
    },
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

  state.selectedRoadmapRevision = 0;
  assert.equal(context.roadmapRevisionNameCanBeSaved("Tên R0"), false, "Revision nền R0 không được phép đổi tên.");
  state.selectedRoadmapRevision = 2;
  assert.equal(context.roadmapRevisionNameCanBeSaved("Mốc hiện hành"), false, "Tên không đổi phải khóa nút lưu.");
  assert.equal(context.roadmapRevisionNameCanBeSaved("Tên mới"), true, "Tên mới phải mở nút lưu.");

  context.captureDrafts();
  assert.equal(Object.hasOwn(state.reasons, "save-roadmap"), false, "Tên không đổi không được đánh dấu roadmap là dirty.");
  assert.equal(state.drafts.roadmap.nodes[0].workItems[1].completionRequirement, workItem.completionRequirement);
  assert.equal(state.drafts.roadmap.nodes[0].workItems[1].templateRef, workItem.templateRef);
  assert.equal(state.drafts.roadmap.nodes[0].workItems[1].parentId, parentWorkItem.id);
  assert.equal(context.roadmapNodesFingerprint(state.drafts.roadmap.nodes), context.roadmapNodesFingerprint(state.overview.roadmap.nodes));

  const legacyNode = { ...roadmapNode, id: "legacy", code: "CP0", workItems: [] };
  const renderedLegacyNode = { ...legacyNode, workItems: [parentWorkItem] };
  assert.equal(
    context.roadmapNodesFingerprint([legacyNode]),
    context.roadmapNodesFingerprint([renderedLegacyNode]),
    "Revision 0 hoặc dữ liệu cũ không được bị xem là đã đổi chỉ vì UI dựng đầu việc mặc định.",
  );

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
    "async function deleteScheduleTemplateRevision(options = {})",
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
    scheduleTemplatePendingDeleteRevision: null,
    window: { confirm() { return true; } },
    t(_key, _params, fallback) { return fallback; },
    showToast() {},
    setScheduleTemplateError() {},
    scheduleTemplateDisplayRevision(revision) { return Number(revision); },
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

async function testDeleteOldScheduleRevisionReauthenticatesAndRetries() {
  const scheduleSource = fs.readFileSync("assets/js/admin-users.js", "utf8");
  const reauthenticateSource = sliceFunction(
    scheduleSource,
    "async function reauthenticateAndSaveScheduleTemplate()",
    "async function applyScheduleTemplateRevision(options = {})",
  );
  const deleteSource = sliceFunction(
    scheduleSource,
    "async function deleteScheduleTemplateRevision(options = {})",
    "function normalizeRolePolicy(raw)",
  );
  let reauthenticated = false;
  let deleteCalls = 0;
  let saveCalls = 0;
  let toastCount = 0;
  const elements = {
    scheduleTemplateRevisionSelect: { value: "6" },
    scheduleTemplateReason: { value: "Mẫu cũ" },
    scheduleTemplateReauthenticatePanel: { hidden: true },
    scheduleTemplateReauthenticatePassword: {
      value: "MatKhauKiemThu1!",
      focus() {},
      reportValidity() { return true; },
    },
    confirmScheduleTemplateReauthenticate: {},
  };
  const context = {
    Number,
    elements,
    scheduleTemplate: { revision: 7, revisionName: "Hiện hành" },
    scheduleTemplateRevisions: [
      { revision: 7, displayRevision: 3, revisionName: "Hiện hành" },
      { revision: 6, displayRevision: 2, revisionName: "Mẫu cũ" },
      { revision: 5, displayRevision: 1, revisionName: "Mẫu đầu" },
    ],
    scheduleTemplatePendingApplyRevision: null,
    scheduleTemplatePendingDeleteRevision: null,
    window: { confirm() { return true; } },
    t(_key, _params, fallback) { return fallback; },
    scheduleTemplateDisplayRevision(revision) {
      return context.scheduleTemplateRevisions.find(item => item.revision === Number(revision))?.displayRevision || 0;
    },
    showToast() { toastCount += 1; },
    setButtonBusy() {},
    setScheduleTemplateError(message = "") { context.lastError = String(message); },
    setScheduleTemplateReauthenticationPanel(visible) {
      elements.scheduleTemplateReauthenticatePanel.hidden = !visible;
      if (!visible) elements.scheduleTemplateReauthenticatePassword.value = "";
    },
    updateScheduleTemplateRevisionNameState() {},
    renderScheduleTemplateEditor() { elements.scheduleTemplateRevisionSelect.value = "7"; },
    requiresRecentAuthentication(error) {
      return error?.code === "api/failed-precondition" && String(error?.message || "").includes("xác thực lại");
    },
    apiErrorMessage(error) { return String(error?.details?.message || error?.message || "Lỗi"); },
    async saveScheduleTemplate() { saveCalls += 1; },
    client: {
      async call(action) {
        if (action === "deleteDefaultScheduleTemplateRevision") {
          deleteCalls += 1;
          if (!reauthenticated) {
            const error = new Error("Vui lòng xác thực lại trước khi thực hiện thao tác quản trị.");
            error.code = "api/failed-precondition";
            throw error;
          }
          return { revision: 6 };
        }
        if (action === "listDefaultScheduleTemplateRevisions") {
          return [
            { revision: 7, displayRevision: 2, revisionName: "Hiện hành" },
            { revision: 5, displayRevision: 1, revisionName: "Mẫu đầu" },
          ];
        }
        throw new Error(`Unexpected action: ${action}`);
      },
      async reauthenticateWithPassword(password) {
        assert.equal(password, "MatKhauKiemThu1!");
        reauthenticated = true;
      },
    },
    lastError: "",
  };

  vm.runInNewContext(`${reauthenticateSource}\n${deleteSource}`, context);
  await context.deleteScheduleTemplateRevision();
  assert.equal(deleteCalls, 1);
  assert.equal(elements.scheduleTemplateReauthenticatePanel.hidden, false, "Xóa mẫu cũ phải yêu cầu xác thực lại thay vì thất bại im lặng.");
  assert.match(context.lastError, /xác thực quản trị/);

  elements.scheduleTemplateReauthenticatePassword.value = "MatKhauKiemThu1!";
  await context.reauthenticateAndSaveScheduleTemplate();
  assert.equal(deleteCalls, 2, "Sau xác thực phải tự thử lại đúng thao tác xóa đang chờ.");
  assert.equal(saveCalls, 0, "Xác thực cho thao tác xóa không được gọi nhầm Lưu Mẫu.");
  assert.equal(toastCount, 1);
  assert.equal(elements.scheduleTemplateReauthenticatePanel.hidden, true);
  assert.equal(elements.scheduleTemplateRevisionSelect.value, "7");
  assert.equal(elements.scheduleTemplateReason.value, "Hiện hành");
}

function testScheduleRevisionDisplayNumbersRemainContiguous() {
  const scheduleSource = fs.readFileSync("assets/js/admin-users.js", "utf8");
  const displaySource = sliceFunction(
    scheduleSource,
    "function scheduleTemplateRevisionItem(revision)",
    "function updateScheduleTemplateRevisionNameState()",
  );
  const context = {
    Number,
    scheduleTemplate: { revision: 7 },
    scheduleTemplateRevisions: [
      { revision: 7, displayRevision: 3 },
      { revision: 6, displayRevision: 2 },
      { revision: 5, displayRevision: 1 },
    ],
  };
  vm.runInNewContext(displaySource, context);
  assert.equal(context.scheduleTemplateDisplayRevision(5), 1);
  assert.equal(context.scheduleTemplateDisplayRevision(6), 2);
  assert.equal(context.scheduleTemplateDisplayRevision(7), 3);
  assert.equal(context.scheduleTemplateDisplayRevision(8), 4, "Mẫu mới phải nhận số hiển thị kế tiếp, không dùng khóa nội bộ bị khuyết.");
}

Promise.resolve()
  .then(testGovernanceSaveAllDoesNotCreateUnwantedRevision)
  .then(testDeleteRevisionResetsNameState)
  .then(testScheduleRevisionDisplayNumbersRemainContiguous)
  .then(testDeleteOldScheduleRevisionReauthenticatesAndRetries)
  .then(() => console.log("Revision name UI runtime checks passed."))
  .catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
