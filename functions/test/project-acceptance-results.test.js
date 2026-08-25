"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");

const {
  ACCEPTANCE_RESULT_ITEM_IDS,
  acceptanceResultId,
  expectedAcceptanceResultStoragePath,
  listProjectAcceptanceResults,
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

test("procedure result accepts a stable procedure and iteration item id", () => {
  const normalized = normalizeAcceptanceResultInput({
    projectId: "D2503",
    itemId: "procedure-5-amendment_2",
    expectedStateRevision: 0,
    subject: "Kết quả thủ tục điều chỉnh lần 2",
    sharePointUrl: "https://dacvn.sharepoint.com/sites/DLegal/Shared%20Documents/result.pdf",
    files: [],
  });
  assert.equal(normalized.itemId, "procedure-5-amendment_2");
  assert.equal(
    acceptanceResultId(normalized.projectId, normalized.itemId),
    "D2503__procedure-5-amendment_2",
  );
  assert.throws(() => normalizeAcceptanceResultInput({
    projectId: "D2503",
    itemId: "procedure-5-script",
    expectedStateRevision: 0,
    subject: "Sai mã",
    sharePointUrl: "https://dacvn.sharepoint.com/sites/DLegal/result.pdf",
    files: [],
  }));
});

test("archived projects can still list stored procedure results", async () => {
  const storedResult = {
    id: "D2503__procedure-1-initial",
    projectId: "D2503",
    itemId: "procedure-1-initial",
    stateRevision: 1,
    subject: "Kết quả IRC",
    sharePointUrl: "https://dacvn.sharepoint.com/sites/DLegal/irc.pdf",
    files: [],
  };
  const db = {
    doc(path) {
      assert.equal(path, "dlegal/app_state");
      return {
        async get() {
          return {
            exists: true,
            data: () => ({ projects: [{ id: "D2503", lifecycleStatus: "archived" }] }),
          };
        },
      };
    },
    collection(name) {
      assert.equal(name, "dlegal_project_acceptance_results");
      return {
        where(field, operator, value) {
          assert.deepEqual([field, operator, value], ["projectId", "==", "D2503"]);
          return {
            limit(limit) {
              assert.ok(limit >= 50, "Phải tải đủ kết quả cho toàn bộ thủ tục.");
              return {
                async get() {
                  return { docs: [{ data: () => storedResult }] };
                },
              };
            },
          };
        },
      };
    },
  };

  const listed = await listProjectAcceptanceResults({
    db,
    actor: { uid: "owner-1", role: "owner", permissions: ["workspace.access"] },
    rawProjectId: "D2503",
  });
  assert.deepEqual(listed.results.map(item => item.itemId), ["procedure-1-initial"]);
});
