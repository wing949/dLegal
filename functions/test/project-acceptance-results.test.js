"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");

const {
  ACCEPTANCE_RESULT_ITEM_IDS,
  addProjectAcceptanceResultIteration,
  removeProjectAcceptanceResultIteration,
  acceptanceResultId,
  expectedAcceptanceResultStoragePath,
  listProjectAcceptanceResults,
  normalizeAcceptanceResultInput,
  saveProjectAcceptanceResult,
} = require("../src/project-acceptance-results");

class TestRef {
  constructor(db, path) {
    this.db = db;
    this.path = path;
  }

  async get() {
    return {
      exists: this.db.docs.has(this.path),
      data: () => this.db.docs.get(this.path),
    };
  }

  collection(name) {
    return { doc: id => new TestRef(this.db, `${this.path}/${name}/${id}`) };
  }
}

class TestDb {
  constructor({
    outerProjects = [],
    transactionProjects,
    stateRevision = 0,
    transactionRevision,
    documents = {},
  } = {}) {
    const defaultDocuments = {
      "dlegal_workspace_members/owner-1": {
        uid: "owner-1",
        role: "owner",
        status: "active",
        emailVerified: true,
      },
    };
    this.docs = new Map([["dlegal/app_state", {
      schemaVersion: 1,
      projects: outerProjects,
      revision: stateRevision,
    }], ...Object.entries({ ...defaultDocuments, ...documents })]);
    this.transactionProjects = transactionProjects;
    this.stateRevision = stateRevision;
    this.transactionRevision = transactionRevision;
  }

  doc(path) {
    return new TestRef(this, path);
  }

  collection(name) {
    return {
      doc: id => new TestRef(this, `${name}/${id}`),
    };
  }

  async runTransaction(worker) {
    const writes = [];
    const transaction = {
      get: async ref => ({
        exists: ref.path === "dlegal/app_state" ? true : this.docs.has(ref.path),
        data: () => {
          if (ref.path !== "dlegal/app_state") return this.docs.get(ref.path);
          const current = this.docs.get("dlegal/app_state");
          return {
            ...current,
            projects: this.transactionProjects === undefined ? current.projects : this.transactionProjects,
            revision: this.transactionRevision === undefined ? current.revision : this.transactionRevision,
          };
        },
      }),
      set: (ref, data) => writes.push({ ref, data }),
      delete: ref => writes.push({ ref, delete: true }),
    };
    const result = await worker(transaction);
    writes.forEach(write => {
      if (write.delete) this.docs.delete(write.ref.path);
      else this.docs.set(write.ref.path, write.data);
    });
    return result;
  }
}

const manager = {
  uid: "owner-1",
  role: "owner",
  permissions: ["workspace.access", "project.update"],
};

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
  const canonicalBase = normalizeAcceptanceResultInput({
    projectId: "D2503",
    itemId: "procedure-5-original",
    expectedStateRevision: 0,
    subject: "Kết quả thủ tục gốc",
    sharePointUrl: "https://dacvn.sharepoint.com/sites/DLegal/Shared%20Documents/base.pdf",
    files: [],
  });
  assert.equal(canonicalBase.itemId, "procedure-5-initial", "Ghi mới phải dùng một ID canonical cho lần thủ tục gốc.");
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

test("procedure result cannot be created for an adjustment absent from the retained project", async () => {
  const db = new TestDb({
    outerProjects: [{ id: "D2503", workflowStepIds: [1], step_1_iterations: ["initial"] }],
  });
  await assert.rejects(() => saveProjectAcceptanceResult({
    db,
    actor: manager,
    input: {
      projectId: "D2503",
      itemId: "procedure-1-amendment_99",
      expectedStateRevision: 0,
      subject: "Kết quả không có thủ tục nguồn",
      sharePointUrl: "https://dacvn.sharepoint.com/sites/DLegal/invalid",
      files: [],
    },
  }), /không còn tồn tại|không thuộc dự án|không hợp lệ/i);
});

test("adding a procedure adjustment persists its slot before the result form can save", async () => {
  const db = new TestDb({
    outerProjects: [{
      id: "D2503",
      workflowStepIds: [1],
      step_1_iterations: ["initial", "amendment_2"],
      step_1_iteration_sequence: 4,
      step_1_active_iteration: "amendment_2",
    }],
    stateRevision: 7,
  });

  const created = await addProjectAcceptanceResultIteration({
    db,
    actor: manager,
    input: { projectId: "D2503", stepId: 1 },
    now: new Date("2026-08-26T03:00:00.000Z"),
  });

  assert.equal(created.ok, true);
  assert.equal(created.iterationId, "amendment_5", "Mã nội bộ không tái sử dụng sau khi đã xóa một đợt.");
  assert.deepEqual(created.project.step_1_iterations, ["initial", "amendment_2", "amendment_5"]);
  assert.equal(created.project.step_1_active_iteration, "amendment_5");
  assert.equal(created.revision, 8);

  const reloadedProject = db.docs.get("dlegal/app_state").projects[0];
  assert.deepEqual(
    reloadedProject.step_1_iterations,
    ["initial", "amendment_2", "amendment_5"],
    "Tải lại dữ liệu dự án phải còn đợt điều chỉnh vừa tạo.",
  );
  assert.equal(db.docs.get("dlegal/app_state").revision, 8);

  const saved = await saveProjectAcceptanceResult({
    db,
    actor: manager,
    input: {
      projectId: "D2503",
      itemId: "procedure-1-amendment_5",
      expectedStateRevision: 0,
      subject: "Kết quả Điều chỉnh 3",
      sharePointUrl: "https://dacvn.sharepoint.com/sites/DLegal/adjustment-5",
      files: [],
    },
  });
  assert.equal(saved.ok, true, "Đợt đã được ghi nguyên tử phải lưu được kết quả ngay sau đó.");
});

test("removing an archived procedure adjustment persists the slot removal before another adjustment is added", async () => {
  const db = new TestDb({
    outerProjects: [{
      id: "D2503",
      lifecycleStatus: "archived",
      workflowStepIds: [1],
      step_1_iterations: ["initial", "amendment_1", "amendment_3"],
      step_1_iteration_sequence: 3,
      step_1_active_iteration: "amendment_3",
    }],
    stateRevision: 7,
  });

  const removed = await removeProjectAcceptanceResultIteration({
    db,
    actor: manager,
    input: { projectId: "D2503", stepId: 1, iterationId: "amendment_3" },
    now: new Date("2026-08-26T03:15:00.000Z"),
  });

  assert.equal(removed.ok, true);
  assert.equal(removed.iterationId, "amendment_3");
  assert.deepEqual(removed.project.step_1_iterations, ["initial", "amendment_1"]);
  assert.equal(removed.project.step_1_active_iteration, "amendment_1");
  assert.equal(removed.project.step_1_iteration_sequence, 3, "Mã nội bộ không được lùi hoặc tái sử dụng sau khi xóa.");
  assert.equal(removed.revision, 8);
  assert.deepEqual(
    db.docs.get("dlegal/app_state").projects[0].step_1_iterations,
    ["initial", "amendment_1"],
    "Tải lại phải giữ việc xóa đợt của dự án đã lưu trữ.",
  );

  const created = await addProjectAcceptanceResultIteration({
    db,
    actor: manager,
    input: { projectId: "D2503", stepId: 1 },
    now: new Date("2026-08-26T03:16:00.000Z"),
  });
  assert.equal(created.iterationId, "amendment_4", "Đợt mới phải dùng mã nội bộ mới sau khi xóa.");
  assert.deepEqual(created.project.step_1_iterations, ["initial", "amendment_1", "amendment_4"]);
});

test("procedure adjustment transaction rejects a workspace permission revoked after caller loading", async () => {
  const db = new TestDb({
    outerProjects: [{
      id: "D2503",
      lifecycleStatus: "archived",
      workflowStepIds: [1],
      step_1_iterations: ["initial"],
    }],
    documents: {
      "dlegal_workspace_members/owner-1": {
        uid: "owner-1",
        role: "viewer",
        status: "active",
        emailVerified: true,
      },
    },
  });

  await assert.rejects(() => addProjectAcceptanceResultIteration({
    db,
    actor: manager,
    input: { projectId: "D2503", stepId: 1 },
  }), /không có quyền/i);
  assert.deepEqual(
    db.docs.get("dlegal/app_state").projects[0].step_1_iterations,
    ["initial"],
    "Transaction không được ghi khi quyền hiện hành đã bị thu hồi.",
  );
});

test("procedure result save rechecks project retention inside the write transaction", async () => {
  const db = new TestDb({
    outerProjects: [{ id: "D2503", workflowStepIds: [1] }],
    transactionProjects: [],
  });
  await assert.rejects(() => saveProjectAcceptanceResult({
    db,
    actor: manager,
    input: {
      projectId: "D2503",
      itemId: "procedure-1-initial",
      expectedStateRevision: 0,
      subject: "Kết quả IRC",
      sharePointUrl: "https://dacvn.sharepoint.com/sites/DLegal/irc",
      files: [],
    },
  }), /không còn tồn tại/i);
});

test("legacy original result migrates transactionally to the canonical initial slot", async () => {
  const legacyPath = "dlegal_project_acceptance_results/D2503__procedure-1-original";
  const canonicalPath = "dlegal_project_acceptance_results/D2503__procedure-1-initial";
  const legacyFile = {
    id: "legacy-file",
    name: "irc-cu.pdf",
    contentType: "application/pdf",
    size: 128,
    storagePath: "private/projects/D2503/acceptance-results/procedure-1-original/legacy-file",
    uploadedAt: "2026-08-20T08:00:00.000Z",
    uploaderUid: "owner-1",
    generation: "123",
    md5Hash: `${"A".repeat(22)}==`,
  };
  const db = new TestDb({
    outerProjects: [{ id: "D2503", workflowStepIds: [2] }],
    documents: {
      [legacyPath]: {
        id: "D2503__procedure-1-original",
        projectId: "D2503",
        itemId: "procedure-1-original",
        stateRevision: 4,
        subject: "Kết quả IRC cũ",
        sharePointUrl: "",
        files: [legacyFile],
      },
    },
  });
  const saved = await saveProjectAcceptanceResult({
    db,
    actor: manager,
    input: {
      projectId: "D2503",
      itemId: "procedure-1-original",
      expectedStateRevision: 4,
      subject: "Kết quả IRC đã cập nhật",
      sharePointUrl: "",
      files: [legacyFile],
    },
  });
  assert.equal(saved.result.itemId, "procedure-1-initial");
  assert.equal(saved.result.stateRevision, 5);
  assert.equal(saved.result.files[0].storagePath, legacyFile.storagePath);
  assert.equal(db.docs.has(legacyPath), false);
  assert.equal(db.docs.get(canonicalPath).itemId, "procedure-1-initial");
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
  const duplicateLegacyResult = {
    ...storedResult,
    id: "D2503__procedure-1-original",
    itemId: "procedure-1-original",
    stateRevision: 9,
    subject: "Kết quả legacy trùng lần gốc",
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
            async get() {
              return { docs: [{ data: () => duplicateLegacyResult }, { data: () => storedResult }] };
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

test("saveProjectAcceptanceResult stores and returns multiple SharePoint URLs", async () => {
  const db = new TestDb({
    outerProjects: [{ id: "D2503" }],
    documents: {
      "dlegal_workspace_members/manager-1": {
        uid: "manager-1",
        role: "admin",
        status: "active",
        emailVerified: true,
      },
    },
  });
  const manager = { uid: "manager-1", role: "admin", permissions: ["project.update"] };
  const sharePointUrls = [
    "https://dacvn.sharepoint.com/sites/DLegal/doc1.pdf",
    "https://dacvn.sharepoint.com/sites/DLegal/folder2"
  ];
  const saved = await saveProjectAcceptanceResult({
    db,
    actor: manager,
    input: {
      projectId: "D2503",
      itemId: "procedure-1-initial",
      expectedStateRevision: 0,
      number: "123/GPXD",
      subject: "Giấy phép xây dựng",
      sharePointUrls,
      files: [],
    },
  });
  assert.equal(saved.ok, true);
  assert.equal(saved.result.sharePointUrl, sharePointUrls[0]);
  assert.deepEqual(saved.result.sharePointUrls, sharePointUrls);
  assert.equal(saved.result.number, "123/GPXD");
});

test("dual-write kết quả thủ tục ghi bản sao vào Schema v2", async () => {
  const previous = process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE;
  process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE = "true";
  try {
    const db = new TestDb({ outerProjects: [{ id: "D2503" }] });
    const owner = { uid: "owner-1", role: "owner", permissions: ["workspace.access", "project.update"] };
    await saveProjectAcceptanceResult({
      db,
      actor: owner,
      input: {
        projectId: "D2503",
        itemId: "procedure-1-initial",
        expectedStateRevision: 0,
        number: "123/GPXD",
        subject: "Giấy phép xây dựng",
        sharePointUrls: ["https://dacvn.sharepoint.com/sites/DLegal/doc1.pdf"],
        files: [],
      },
    });
    const resultId = "D2503__procedure-1-initial";
    assert.equal(db.docs.get(`dlegal_projects/D2503/results/${resultId}`).subject, "Giấy phép xây dựng");
  } finally {
    if (previous === undefined) delete process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE;
    else process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE = previous;
  }
});
