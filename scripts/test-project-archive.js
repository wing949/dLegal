"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");

const read = path => fs.readFileSync(path, "utf8");
const app = read("app.html");
const tracker = read("assets/js/tracker.js");
const sync = read("assets/js/firebase-sync.js");
const rpc = read("api/auth-rpc.js");
const backend = read("functions/src/projects.js");
const { isProjectArchivedRecord, mergeArchivedProjectMetadata } = require("../functions/src/projects.js");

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
const saveCommentStart = backend.indexOf("async function saveProjectComment");
const saveCommentEnd = backend.indexOf("\nasync function saveProjectsAggregate", saveCommentStart);
assert.ok(saveCommentStart >= 0 && saveCommentEnd > saveCommentStart, "Phải tìm được luồng lưu Comment backend.");
const saveCommentFlow = backend.slice(saveCommentStart, saveCommentEnd);
assert.match(saveCommentFlow, /isProjectArchivedRecord\(project\)/, "Comment archived phải nhận diện trạng thái archived trong backend.");
assert.match(saveCommentFlow, /owner.*admin/, "Comment archived phải giới hạn quyền theo Owner/Admin.");
assert.match(tracker, /canManageProjectResults[\s\S]*isProjectArchived|canEditArchivedProject/, "UI phải dùng quyền theo project khi thao tác kết quả trên archived.");
assert.match(tracker, /async function updateAppraisalType[\s\S]*getProjectSyncOptions\(proj\)/, "Cập nhật hình thức thẩm định phải truyền archivedProjectIds khi lưu dự án lưu trữ.");
assert.equal(isProjectArchivedRecord({ lifecycleStatus: "active", archived: true }), false, "lifecycleStatus active phải thắng marker legacy archived");
assert.equal(isProjectArchivedRecord({ lifecycleStatus: "archived", archived: false }), true, "lifecycleStatus archived phải là trạng thái chính");
assert.equal(isProjectArchivedRecord({ archived: true }), true, "Dữ liệu legacy chỉ có archived=true phải được coi là archived");
assert.equal(isProjectArchivedRecord({ archived: false }), false, "Dữ liệu legacy archived=false phải được coi là active");
const archivedMetadata = mergeArchivedProjectMetadata(
  { id: "D2503", name: "Cũ", logo: { url: "https://example.test/logo.png" }, renderings: [{ url: "https://example.test/rendering.png" }], schedule: { baselines: [{ version: 0 }] } },
  { name: "Mới" },
);
assert.equal(archivedMetadata.name, "Mới", "Archived edit phải cập nhật metadata được gửi lên");
assert.equal(archivedMetadata.logo.url, "https://example.test/logo.png", "Archived edit không được làm mất logo hiện có");
assert.equal(archivedMetadata.renderings[0].url, "https://example.test/rendering.png", "Archived edit không được làm mất ảnh phối cảnh");
assert.deepEqual(archivedMetadata.schedule, { baselines: [{ version: 0 }] }, "Archived edit không được làm mất workflow/lịch");

console.log("Project archive contract tests passed.");
