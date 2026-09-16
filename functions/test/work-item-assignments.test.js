"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { projectMarkerIdForProject } = require("../src/deleted-projects");
const { assignWorkItem, assignWorkItems } = require("../src/work-item-assignments");
const { projectAccessId } = require("../src/governance");

class Ref {
  constructor(db, path) {
    this.db = db;
    this.path = path;
    this.id = path.split("/").at(-1);
  }

  collection(name) {
    return new Collection(this.db, `${this.path}/${name}`);
  }

  async get() {
    return this.db.snapshot(this);
  }
}

class Collection {
  constructor(db, path) {
    this.db = db;
    this.path = path;
  }

  doc(id) {
    return new Ref(this.db, `${this.path}/${id}`);
  }
}

class Db {
  constructor(seed = {}) {
    this.docs = new Map(Object.entries(seed));
  }

  collection(name) {
    return new Collection(this, name);
  }

  snapshot(ref) {
    return {
      id: ref.id,
      exists: this.docs.has(ref.path),
      data: () => this.docs.get(ref.path),
    };
  }

  async runTransaction(worker) {
    const writes = [];
    const transaction = {
      get: async ref => this.snapshot(ref),
      create: (ref, data) => writes.push({ type: "create", ref, data }),
      update: (ref, data) => writes.push({ type: "update", ref, data }),
      set: (ref, data, options = {}) => writes.push({ type: "set", ref, data, options }),
    };
    const result = await worker(transaction);
    for (const write of writes) {
      if (write.type === "create" && this.docs.has(write.ref.path)) throw new Error("duplicate");
      const previous = this.docs.get(write.ref.path) || {};
      this.docs.set(write.ref.path, (write.type === "update" || (write.type === "set" && write.options.merge))
        ? { ...previous, ...write.data }
        : write.data);
    }
    return result;
  }
}

const projectId = "D2608";
const markerId = projectMarkerIdForProject(projectId);
const workItemId = "D2608__s2__submission";
const now = new Date("2026-08-04T10:00:00.000Z");
const actor = {
  uid: "owner-1",
  role: "owner",
  displayName: "Trần Văn Chương",
  permissions: ["work_item.assign"],
};

function member(uid, displayName, role = "editor", status = "active") {
  return {
    schemaVersion: 1,
    uid,
    displayName,
    role,
    status,
    email: `${uid}@dacvn.com.vn`,
    normalizedEmail: `${uid}@dacvn.com.vn`,
    emailVerified: status === "active",
  };
}

function seed() {
  return {
    [`dlegal_active_projects/${markerId}`]: {
      schemaVersion: 1,
      id: markerId,
      projectId,
      status: "active",
      activatedAt: now,
      activatedBy: actor.uid,
      sourceStateRevision: 1,
    },
    "dlegal_workspace_members/editor-1": member("editor-1", "Nguyễn Hồng Kim"),
    "dlegal_workspace_members/editor-2": member("editor-2", "Nguyễn Lê Linh Giang"),
  };
}

function input(overrides = {}) {
  return {
    projectId,
    stepId: 2,
    itemKey: "submission",
    title: "Tờ trình thẩm định quy hoạch",
    assigneeUids: ["editor-1"],
    expectedStateRevision: 0,
    ...overrides,
  };
}

test("giao đầu việc đầu tiên cho dự án mới không phụ thuộc Firestore Rules của trình duyệt", async () => {
  const db = new Db(seed());
  const result = await assignWorkItem({
    db,
    actor,
    input: input(),
    now,
    eventIdFactory: () => "evt_first",
  });

  assert.deepEqual(result, { ok: true, workItemId, stateRevision: 1 });
  const workItem = db.docs.get(`dlegal_project_work_items/${workItemId}`);
  assert.deepEqual(workItem.assignees, { "editor-1": "Nguyễn Hồng Kim" });
  assert.equal(workItem.projectMarkerId, markerId);
  assert.equal(workItem.createdBy, actor.uid);
  assert.equal(workItem.stateRevision, 1);
  assert.equal(db.docs.get(`dlegal_project_work_items/${workItemId}/events/evt_first`).type, "assignment");
});

test("dual-write phân công ghi đồng thời đầu việc và event sang schema v2", async () => {
  const previous = process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE;
  process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE = "true";
  try {
    const db = new Db(seed());
    await assignWorkItem({
      db,
      actor,
      input: input(),
      now,
      eventIdFactory: () => "evt_split_assignment",
    });

    const splitWorkItemPath = `dlegal_projects/${projectId}/workItems/${workItemId}`;
    assert.equal(db.docs.get(splitWorkItemPath)?.assigneeUid, "editor-1");
    assert.equal(db.docs.get(`${splitWorkItemPath}/events/evt_split_assignment`)?.type, "assignment");
    assert.equal(
      db.docs.get(`dlegal_projects/${projectId}/history/event_${workItemId}_evt_split_assignment`)?.type,
      "assignment",
    );
  } finally {
    if (previous === undefined) delete process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE;
    else process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE = previous;
  }
});

test("vai trò dự án chỉ được giao đầu việc khi chính sách vai trò cấp quyền đó", async () => {
  const data = seed();
  data[`dlegal_project_access/${projectAccessId(projectId, "moderator-1")}`] = {
    id: projectAccessId(projectId, "moderator-1"),
    projectId,
    uid: "moderator-1",
    role: "moderator",
    revision: 1,
  };
  data["dlegal_role_policies/moderator"] = {
    schemaVersion: 1,
    role: "moderator",
    permissions: ["workspace.access", "work_item.assign"],
    revision: 1,
    updatedBy: "owner-1",
    reason: "Điều phối dự án được giao đầu việc.",
  };
  const scopedActor = {
    uid: "moderator-1",
    role: "viewer",
    permissions: ["workspace.access"],
    displayName: "Điều phối dự án",
  };

  const result = await assignWorkItem({
    db: new Db(data),
    actor: scopedActor,
    input: input(),
    now,
    eventIdFactory: () => "evt_project_moderator_assignment",
  });

  assert.equal(result.ok, true);
});

test("giao nhiều người giữ nguyên trạng thái đầu việc và tăng revision", async () => {
  const db = new Db(seed());
  await assignWorkItem({ db, actor, input: input(), now, eventIdFactory: () => "evt_first" });
  const result = await assignWorkItem({
    db,
    actor,
    input: input({ assigneeUids: ["editor-1", "editor-2"], expectedStateRevision: 1 }),
    now,
    eventIdFactory: () => "evt_second",
  });

  assert.deepEqual(result, { ok: true, workItemId, stateRevision: 2 });
  const workItem = db.docs.get(`dlegal_project_work_items/${workItemId}`);
  assert.deepEqual(workItem.assignees, {
    "editor-1": "Nguyễn Hồng Kim",
    "editor-2": "Nguyễn Lê Linh Giang",
  });
  assert.equal(workItem.status, "not_started");
  assert.match(db.docs.get(`dlegal_project_work_items/${workItemId}/events/evt_second`).note, /Nguyễn Lê Linh Giang/);
});

test("giao hàng loạt dùng một transaction và trả về revision của từng đầu việc", async () => {
  const db = new Db(seed());
  let transactionCount = 0;
  const runTransaction = db.runTransaction.bind(db);
  db.runTransaction = async worker => {
    transactionCount += 1;
    return runTransaction(worker);
  };
  const result = await assignWorkItems({
    db,
    actor,
    inputs: [
      input({ itemKey: "submission", title: "Tờ trình 1" }),
      input({ itemKey: "drawings_1_500", title: "Bản vẽ 1/500" }),
      input({ itemKey: "explanation_1_500", title: "Thuyết minh 1/500" }),
    ],
    now,
    eventIdFactory: (() => {
      let index = 0;
      return () => `evt_batch_${++index}`;
    })(),
  });

  assert.equal(transactionCount, 1);
  assert.equal(result.ok, true);
  assert.deepEqual(result.items.map(item => item.stateRevision), [1, 1, 1]);
  assert.equal(result.items.length, 3);
  assert.equal(db.docs.get("dlegal_project_work_items/D2608__s2__drawings_1_500")?.assigneeUid, "editor-1");
  assert.equal(db.docs.get("dlegal_project_work_items/D2608__s2__explanation_1_500")?.assigneeUid, "editor-1");
});

test("phân công đầu việc nguồn đồng bộ người phụ trách sang đầu việc liên kết", async () => {
  const db = new Db(seed());
  await assignWorkItem({
    db,
    actor,
    input: input({ stepId: 1, itemKey: "irc", title: "IRC" }),
    now,
    eventIdFactory: () => "evt_source_assignment",
  });

  const linkedId = "D2608__s2__cdt_legal";
  const linked = db.docs.get(`dlegal_project_work_items/${linkedId}`);
  assert.equal(linked?.isAutoLinked, true);
  assert.deepEqual(linked?.assigneeUids, ["editor-1"]);
  assert.equal(linked?.assigneeName, "Nguyễn Hồng Kim");
  assert.equal(db.docs.get(`dlegal_project_work_items/${linkedId}/events/evt_source_assignment`)?.type, "linked_sync");
});

test("bulk phân công chặn payload vượt ngân sách transaction Firestore", async () => {
  await assert.rejects(
    assignWorkItems({ db: new Db(seed()), actor, inputs: Array.from({ length: 81 }, (_, index) => input({
      itemKey: `submission_${index}`,
    })) }),
    error => error.code === "invalid-argument" && /Danh sách đầu việc phân công không hợp lệ/.test(error.message),
  );
});

test("không giao đầu việc cho tài khoản đã bị khóa", async () => {
  const data = seed();
  data["dlegal_workspace_members/editor-2"] = member("editor-2", "Nguyễn Lê Linh Giang", "editor", "suspended");
  await assert.rejects(
    assignWorkItem({
      db: new Db(data),
      actor,
      input: input({ assigneeUids: ["editor-2"] }),
      now,
    }),
    error => error.code === "failed-precondition" && /không thể nhận đầu việc/.test(error.message),
  );
});

test("bỏ qua an toàn khi payload lỡ chứa đầu việc kế thừa tự động", async () => {
  const first = await assignWorkItem({
    db: new Db(seed()),
    actor,
    input: input({ stepId: 7, itemKey: "land_docs", title: "Hồ sơ pháp lý CĐT" }),
    now,
  });
  assert.equal(first.ok, true);
  assert.equal(first.skipped, true);
  assert.equal(first.workItemId, "D2608__s7__land_docs");

  const second = await assignWorkItem({
    db: new Db(seed()),
    actor,
    input: input({ stepId: 8, itemKey: "project_approval__amendment_1", title: "Quyết định phê duyệt dự án" }),
    now,
  });
  assert.equal(second.ok, true);
  assert.equal(second.skipped, true);
  assert.equal(second.workItemId, "D2608__s8__project_approval__amendment_1");
});
