"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { projectMarkerIdForProject } = require("../src/deleted-projects");
const { syncLinkedWorkItems, workItemIdFor } = require("../src/work-item-links");

class Ref {
  constructor(db, path) {
    this.db = db;
    this.path = path;
    this.id = path.split("/").at(-1);
  }

  collection(name) {
    return new Collection(this.db, `${this.path}/${name}`);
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
  constructor(seed) {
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
      const previous = this.docs.get(write.ref.path) || {};
      this.docs.set(write.ref.path, write.type === "update" || (write.type === "set" && write.options.merge)
        ? { ...previous, ...write.data }
        : write.data);
    }
    return result;
  }
}

const projectId = "project-1";
const markerId = projectMarkerIdForProject(projectId);
const now = new Date("2026-09-16T08:00:00.000Z");

function item(stepId, itemKey, status = "completed", stateRevision = 2, assigneeUid = "editor-1", assigneeName = "Nguyễn Phúc Thế") {
  const id = workItemIdFor(projectId, stepId, itemKey);
  return {
    id,
    projectId,
    projectMarkerId: markerId,
    stepId,
    itemKey,
    title: itemKey,
    status,
    stateRevision,
    assigneeUid,
    assigneeName,
    assignees: assigneeUid ? { [assigneeUid]: assigneeName } : {},
    assigneeUids: assigneeUid ? [assigneeUid] : [],
    assigneeNames: assigneeUid ? [assigneeName] : [],
    isAutoLinked: stepId === 2,
  };
}

function seed() {
  return {
    [`dlegal_project_work_items/${workItemIdFor(projectId, 1, "irc")}`]: item(1, "irc"),
    [`dlegal_project_work_items/${workItemIdFor(projectId, 1, "erc")}`]: item(1, "erc"),
    [`dlegal_project_work_items/${workItemIdFor(projectId, 1, "land_contract")}`]: item(1, "land_contract"),
    [`dlegal_project_work_items/${workItemIdFor(projectId, 2, "cdt_legal")}`]: item(2, "cdt_legal", "not_started", 1),
  };
}

test("đồng bộ đầu việc liên kết trong cùng transaction khi toàn bộ đầu việc nguồn hoàn thành", async () => {
  const db = new Db(seed());
  const result = await db.runTransaction(transaction => syncLinkedWorkItems({
    db,
    transaction,
    projectId,
    actorUid: "owner-1",
    now,
    eventIdFactory: () => "evt_link_sync",
  }));

  assert.equal(result.updatedCount >= 1, true);
  const linkedId = workItemIdFor(projectId, 2, "cdt_legal");
  const linked = db.docs.get(`dlegal_project_work_items/${linkedId}`);
  assert.equal(linked.status, "completed");
  assert.equal(linked.isAutoLinked, true);
  assert.deepEqual(linked.sourceWorkItemIds, [
    workItemIdFor(projectId, 1, "irc"),
    workItemIdFor(projectId, 1, "erc"),
    workItemIdFor(projectId, 1, "land_contract"),
  ]);
  assert.equal(db.docs.get(`dlegal_project_work_items/${linkedId}/events/evt_link_sync`).type, "linked_sync");
});

test("đồng bộ ngày hoàn thành thực tế mới nhất từ các đầu việc nguồn", async () => {
  const data = seed();
  data[`dlegal_project_work_items/${workItemIdFor(projectId, 1, "irc")}`].actualCompletionDate = "2026-06-15";
  data[`dlegal_project_work_items/${workItemIdFor(projectId, 1, "erc")}`].actualCompletionDate = "2026-06-16";
  data[`dlegal_project_work_items/${workItemIdFor(projectId, 1, "land_contract")}`].actualCompletionDate = "2026-06-14";
  const db = new Db(data);

  await db.runTransaction(transaction => syncLinkedWorkItems({
    db,
    transaction,
    projectId,
    actorUid: "owner-1",
    now,
    eventIdFactory: () => "evt_link_actual_date",
  }));

  const linkedId = workItemIdFor(projectId, 2, "cdt_legal");
  assert.equal(
    db.docs.get(`dlegal_project_work_items/${linkedId}`).actualCompletionDate,
    "2026-06-16",
    "Đầu việc liên kết phải kế thừa ngày hoàn thành thực tế mới nhất của Bước 1",
  );
});

test("materialize đầu việc liên kết còn thiếu và kế thừa người phụ trách từ toàn bộ nguồn", async () => {
  const data = seed();
  const linkedId = workItemIdFor(projectId, 2, "cdt_legal");
  delete data[`dlegal_project_work_items/${linkedId}`];
  data[`dlegal_project_work_items/${workItemIdFor(projectId, 1, "erc")}`] = item(
    1,
    "erc",
    "completed",
    3,
    "editor-2",
    "Nguyễn Thế Phúc",
  );
  const db = new Db(data);

  const result = await db.runTransaction(transaction => syncLinkedWorkItems({
    db,
    transaction,
    projectId,
    actorUid: "owner-1",
    now,
    eventIdFactory: () => "evt_materialize_link",
  }));

  assert.equal(result.updatedCount, 5);
  const linked = db.docs.get(`dlegal_project_work_items/${linkedId}`);
  assert.equal(linked.status, "completed");
  assert.equal(linked.isAutoLinked, true);
  assert.deepEqual(linked.assigneeUids, ["editor-1", "editor-2"]);
  assert.deepEqual(linked.assigneeNames, ["Nguyễn Phúc Thế", "Nguyễn Thế Phúc"]);
  assert.deepEqual(linked.sourceWorkItemIds, [
    workItemIdFor(projectId, 1, "irc"),
    workItemIdFor(projectId, 1, "erc"),
    workItemIdFor(projectId, 1, "land_contract"),
  ]);
});

test("đồng bộ lại trạng thái và người phụ trách khi nguồn chuyển sang đang xử lý", async () => {
  const data = seed();
  const linkedId = workItemIdFor(projectId, 2, "cdt_legal");
  data[`dlegal_project_work_items/${linkedId}`] = {
    ...data[`dlegal_project_work_items/${linkedId}`],
    status: "completed",
    assigneeUid: "editor-old",
    assigneeName: "Người cũ",
    assignees: { "editor-old": "Người cũ" },
    assigneeUids: ["editor-old"],
    assigneeNames: ["Người cũ"],
  };
  data[`dlegal_project_work_items/${workItemIdFor(projectId, 1, "irc")}`] = item(
    1,
    "irc",
    "in_progress",
    5,
    "editor-3",
    "Nguyễn Lê Linh Giang",
  );
  const db = new Db(data);

  const result = await db.runTransaction(transaction => syncLinkedWorkItems({
    db,
    transaction,
    projectId,
    actorUid: "owner-1",
    now,
    eventIdFactory: () => "evt_update_link",
  }));

  assert.equal(result.updatedCount >= 1, true);
  const linked = db.docs.get(`dlegal_project_work_items/${linkedId}`);
  assert.equal(linked.status, "in_progress");
  assert.deepEqual(linked.assigneeUids, ["editor-3", "editor-1"]);
  assert.equal(linked.assigneeUid, "editor-3");
  assert.equal(linked.assigneeName, "Nguyễn Lê Linh Giang");
});
