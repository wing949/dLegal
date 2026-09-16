"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(
  path.join(__dirname, "..", "assets/js/project-workflow-hydration.js"),
  "utf8",
);

async function run() {
  const projects = new Map([["D2503", { id: "D2503", status: "index" }]]);
  let resolveDetail;
  const detailPromise = new Promise(resolve => { resolveDetail = resolve; });
  const context = {
    window: {
      dLegalCloudStore: {
        isProjectDataSplitEnabled: () => true,
        loadProjectDetails: () => detailPromise,
      },
    },
    setTimeout,
    clearTimeout,
    Date,
    Symbol,
    JSON,
  };
  vm.createContext(context);
  vm.runInContext(source, context, { filename: "project-workflow-hydration.js" });
  const hydration = context.window.DLegalProjectWorkflowHydration;
  assert.equal(hydration.isEnabled(), true);

  let replaced = null;
  let settled = null;
  const first = hydration.ensure("D2503", {
    getProject: id => projects.get(id),
    replaceProject: (id, project) => {
      replaced = { id, project };
      projects.set(id, project);
    },
    onSettled: (id, result) => { settled = { id, result }; },
  });
  const second = hydration.ensure("D2503", {
    getProject: id => projects.get(id),
  });
  assert.equal(hydration.getState("D2503").status, "loading");
  assert.strictEqual(first, second, "Hai lần hydrate đồng thời phải dùng chung một promise.");

  resolveDetail({ status: "ready", workflowWorkItems: { 1: [] } });
  await first;
  assert.equal(hydration.getState("D2503").status, "ready");
  assert.equal(replaced.id, "D2503");
  assert.equal(replaced.project.workflowWorkItems[1].length, 0);
  assert.equal(settled.result.status, "ready");
  hydration.clear("D2503");
  assert.equal(hydration.getState("D2503").status, "idle");
  console.log("project-workflow-hydration contract: ok");
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
