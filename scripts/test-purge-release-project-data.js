"use strict";

const assert = require("node:assert/strict");

const {
  PROJECT_SCOPED_COLLECTIONS,
  classifyPurgeTargets,
  isStorageFileOwnedByProject,
  parsePurgeArguments,
} = require("./purge-release-project-data");

function project(id, lifecycleStatus) {
  return { id, lifecycleStatus };
}

function run() {
  assert.equal(
    PROJECT_SCOPED_COLLECTIONS.includes("dlegal_project_schedule_versions"),
    true,
    "purge phải dọn cả snapshot Baseline/Revision bất biến theo dự án",
  );
  assert.deepEqual(
    parsePurgeArguments(["--firebase-cli-auth", "--purge-audit"]),
    { apply: false, firebaseCliAuth: true, purgeAudit: true },
    "dry-run must be the default even when audit cleanup is requested",
  );

  assert.throws(
    () => parsePurgeArguments(["--apply", "--unknown"]),
    /Không hỗ trợ tham số/,
    "unknown flags must stop a destructive command before it connects",
  );

  assert.deepEqual(
    classifyPurgeTargets(
      [project("active-project", "active"), project("archived-project", "archived")],
      ["deleted-project"],
    ),
    { archivedProjectIds: ["archived-project"], deletedProjectIds: ["deleted-project"] },
    "only archived and tombstoned projects may become purge targets",
  );

  assert.throws(
    () => classifyPurgeTargets([project("active-project", "active")], ["active-project"]),
    /trùng với dự án đang hoạt động/,
    "a tombstone that overlaps an active project must abort instead of deleting it",
  );

  const targetIds = new Set(["deleted-project"]);
  assert.equal(
    isStorageFileOwnedByProject(
      { name: "private/projects/short-code/identity/logo.png", metadata: { metadata: { projectId: "deleted-project" } } },
      targetIds,
    ),
    true,
    "files in code-based project folders must be recognized from their project metadata",
  );
  assert.equal(
    isStorageFileOwnedByProject(
      { name: "private/projects/deleted-project/documents/final.pdf", metadata: {} },
      targetIds,
    ),
    true,
    "legacy storage paths under the exact project id must be recognized",
  );
  assert.equal(
    isStorageFileOwnedByProject(
      { name: "private/projects/deleted-project-2/documents/final.pdf", metadata: {} },
      targetIds,
    ),
    false,
    "a matching prefix must not delete another project's files",
  );

  console.log("Release purge safeguards: PASS");
}

run();
