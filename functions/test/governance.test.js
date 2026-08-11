"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { APP_STATE_PATH } = require("../src/deleted-projects");
const {
  hasProjectEditorAccess,
  getExecutiveAnalytics,
  listMyProjectAccess,
  projectAccessId,
  saveDepartment,
  saveProjectAccess,
} = require("../src/governance");

class Ref {
  constructor(db, path) {
    this.db = db;
    this.path = path;
    this.id = path.split("/").at(-1);
  }

  async get() {
    return this.db.snapshot(this);
  }
}

class Query {
  constructor(db, collectionName, filters = [], maximum = Infinity) {
    this.db = db;
    this.collectionName = collectionName;
    this.filters = filters;
    this.maximum = maximum;
  }

  doc(id) {
    return new Ref(this.db, `${this.collectionName}/${id}`);
  }

  where(field, operator, value) {
    assert.equal(operator, "==");
    return new Query(this.db, this.collectionName, [...this.filters, { field, value }], this.maximum);
  }

  limit(value) {
    return new Query(this.db, this.collectionName, this.filters, value);
  }

  async get() {
    const prefix = `${this.collectionName}/`;
    const docs = [...this.db.docs.entries()]
      .filter(([path, value]) => (
        path.startsWith(prefix) &&
        path.slice(prefix.length).split("/").length === 1 &&
        this.filters.every(filter => value?.[filter.field] === filter.value)
      ))
      .slice(0, this.maximum)
      .map(([path, value]) => {
        const ref = new Ref(this.db, path);
        return { id: ref.id, exists: true, data: () => value };
      });
    return { docs, size: docs.length };
  }
}

class Db {
  constructor(seed = {}) {
    this.docs = new Map(Object.entries(seed));
  }

  doc(path) {
    return new Ref(this, path);
  }

  collection(name) {
    return new Query(this, name);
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
      get: ref => this.snapshot(ref),
      set: (ref, data) => writes.push({ type: "set", ref, data }),
      delete: ref => writes.push({ type: "delete", ref }),
    };
    const result = await worker(transaction);
    writes.forEach(write => {
      if (write.type === "delete") this.docs.delete(write.ref.path);
      else this.docs.set(write.ref.path, write.data);
    });
    return result;
  }
}

const owner = { uid: "owner-1", role: "owner" };

test("department hierarchy rejects indirect cycles", async () => {
  const db = new Db({
    "dlegal_departments/dept_a": { id: "dept_a", code: "A", name: "A", parentId: "dept_b", revision: 1 },
    "dlegal_departments/dept_b": { id: "dept_b", code: "B", name: "B", parentId: "", revision: 1 },
  });
  await assert.rejects(
    saveDepartment({
      db,
      actor: owner,
      input: {
        id: "dept_b",
        code: "B",
        name: "B",
        parentId: "dept_a",
        expectedRevision: 1,
      },
    }),
    error => error.code === "invalid-argument" && /cycle/i.test(error.message),
  );
});

test("department stores distinct active manager and deputy", async () => {
  const db = new Db({
    "dlegal_workspace_members/manager-1": { status: "active" },
    "dlegal_workspace_members/deputy-1": { status: "active" },
  });
  const department = await saveDepartment({
    db,
    actor: owner,
    input: {
      id: "dept_legal",
      code: "LEGAL",
      name: "Legal Department",
      parentId: "",
      managerUid: "manager-1",
      deputyUid: "deputy-1",
      expectedRevision: 0,
    },
  });
  assert.equal(department.managerUid, "manager-1");
  assert.equal(department.deputyUid, "deputy-1");
  await assert.rejects(
    saveDepartment({
      db,
      actor: owner,
      input: {
        id: "dept_legal",
        code: "LEGAL",
        name: "Legal Department",
        parentId: "",
        managerUid: "manager-1",
        deputyUid: "manager-1",
        expectedRevision: 1,
      },
    }),
    error => error.code === "invalid-argument" && /different/i.test(error.message),
  );
});

test("project editor grant is deterministic, discoverable, and scoped", async () => {
  const db = new Db({
    [APP_STATE_PATH]: { schemaVersion: 1, revision: 2, projects: [{ id: "project-a", name: "Project A" }] },
    "dlegal_workspace_members/member-1": { status: "active" },
  });
  const grant = await saveProjectAccess({
    db,
    actor: owner,
    input: { projectId: "project-a", uid: "member-1", role: "editor", expectedRevision: 0 },
  });
  assert.equal(grant.id, projectAccessId("project-a", "member-1"));
  assert.equal(await hasProjectEditorAccess({ db, projectId: "project-a", uid: "member-1" }), true);
  assert.equal(await hasProjectEditorAccess({ db, projectId: "project-b", uid: "member-1" }), false);
  const listed = await listMyProjectAccess({ db, actor: { uid: "member-1", role: "viewer" } });
  assert.deepEqual(listed.grants.map(item => [item.projectId, item.role]), [["project-a", "editor"]]);
});

test("executive analytics identifies overdue work items by procedure", async () => {
  const db = new Db({
    [APP_STATE_PATH]: {
      schemaVersion: 1,
      revision: 1,
      projects: [{ id: "project-a", code: "PA", name: "Project A", deadlines: { 2: "2026-08-09" } }],
    },
    "dlegal_project_work_items/item-1": {
      id: "item-1",
      projectId: "project-a",
      stepId: 2,
      status: "in_progress",
      plannedDeadlineDate: "2026-08-09",
    },
  });
  const report = await getExecutiveAnalytics({ db, actor: owner, now: new Date("2026-08-12T08:00:00.000Z") });
  assert.equal(report.totals.overdueWorkItems, 1);
  assert.deepEqual(report.procedureBottlenecks.map(item => [item.projectId, item.stepId, item.overdueItems]), [
    ["project-a", 2, 1],
  ]);
});
