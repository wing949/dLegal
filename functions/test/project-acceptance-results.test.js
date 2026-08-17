"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");

const {
  ACCEPTANCE_RESULT_ITEM_IDS,
  acceptanceResultId,
  expectedAcceptanceResultStoragePath,
  normalizeAcceptanceResultInput,
} = require("../src/project-acceptance-results");

test("acceptance result keeps exactly one direct result for each supported acceptance item", () => {
  assert.deepEqual(ACCEPTANCE_RESULT_ITEM_IDS, [
    "acceptance-completion",
    "acceptance-fire-safety",
    "acceptance-environment-trial",
  ]);
  const normalized = normalizeAcceptanceResultInput({
    projectId: "D2503",
    itemId: "acceptance-fire-safety",
    expectedStateRevision: 0,
    number: "VBNT-PCCC-01",
    subject: "Văn bản nghiệm thu PCCC",
    sharePointUrl: "https://dacvn.sharepoint.com/sites/DLegal/Shared%20Documents/pccc.pdf",
    files: [],
  });
  assert.equal(normalized.itemId, "acceptance-fire-safety");
  assert.equal(acceptanceResultId(normalized.projectId, normalized.itemId), "D2503__acceptance-fire-safety");
  assert.equal(
    expectedAcceptanceResultStoragePath("D2503", "acceptance-fire-safety", "file-01"),
    "private/projects/D2503/acceptance-results/acceptance-fire-safety/file-01",
  );
});

test("acceptance result rejects unsupported items and arbitrary storage paths", () => {
  assert.throws(() => normalizeAcceptanceResultInput({
    projectId: "D2503",
    itemId: "acceptance-other",
    expectedStateRevision: 0,
    subject: "Không hợp lệ",
    files: [],
  }));
  assert.throws(() => normalizeAcceptanceResultInput({
    projectId: "D2503",
    itemId: "acceptance-fire-safety",
    expectedStateRevision: 0,
    subject: "Không hợp lệ",
    files: [{ id: "file-01", storagePath: "private/projects/D2503/work-items/forged" }],
  }));
});
