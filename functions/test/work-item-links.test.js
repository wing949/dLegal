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

function item(stepId, itemKey, status = "completed", stateRevision = 2) {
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

  assert.equal(result.updatedCount, 1);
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
