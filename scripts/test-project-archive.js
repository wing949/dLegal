"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");

const read = path => fs.readFileSync(path, "utf8");
const app = read("app.html");
const tracker = read("assets/js/tracker.js");
const sync = read("assets/js/firebase-sync.js");
const rpc = read("api/auth-rpc.js");
const backend = read("functions/src/projects.js");

assert.match(app, /id="trackerPortfolioScopeTab"[\s\S]*?Dự án đang thực hiện/);
assert.match(app, /id="trackerCompletedScopeTab"[\s\S]*?Dự án đã thực hiện/);
assert.match(tracker, /function updateProjectArchive\(projId, archived, options = \{\}\)/);
assert.match(tracker, /function isProjectArchived\(project\)/);
assert.match(tracker, /if \(isProjectArchived\(project\)\) return false/);
assert.match(sync, /DLegalAuthClient[.]call\('archiveProject'/);
assert.match(sync, /archiveProject,\s*\n\s*listDeletedProjects/);
assert.match(rpc, /"archiveProject"/);
assert.match(rpc, /archiveProject: \["projectId", "archived", "expectedRevision", "reason"\]/);
assert.match(backend, /async function archiveProject\(/);
assert.match(backend, /transaction[.]delete\(markerRef\)/);
assert.match(backend, /Dự án đã lưu trữ chỉ được khôi phục trước khi chỉnh sửa/);

console.log("Project archive contract tests passed.");
