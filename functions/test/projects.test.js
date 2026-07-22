"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  ACTIVE_PROJECTS_COLLECTION,
  APP_STATE_PATH,
  DELETED_PROJECTS_COLLECTION,
  projectMarkerIdForProject,
  tombstoneIdForProject,
} = require("../src/deleted-projects");
const { normalizeProjects, saveProjectsAggregate } = require("../src/projects");

class Ref {
  constructor(db, path) {
    this.db = db;
    this.path = path;
  }
}

class Db {
  constructor(seed = {}) {
    this.docs = new Map(Object.entries(seed));
  }
  doc(path) {
    return new Ref(this, path);
  }
  collection(path) {
    return { doc: id => new Ref(this, `${path}/${id}`) };
  }
  async runTransaction(worker) {
    const writes = [];
    const transaction = {
      get: async ref => ({
        exists: this.docs.has(ref.path),
        data: () => this.docs.get(ref.path),
      }),
      set: (ref, data, options) => writes.push({ ref, data, options }),
      create: (ref, data) => writes.push({ ref, data, create: true }),
    };
    const result = await worker(transaction);
    for (const write of writes) {
      if (write.create && this.docs.has(write.ref.path)) throw new Error(`duplicate ${write.ref.path}`);
    }
    writes.forEach(write => this.docs.set(write.ref.path, write.data));
    return result;
  }
}

const actor = { uid: "editor-1", role: "editor" };
const state = (projects, revision = 4) => ({ schemaVersion: 1, projects, revision, updatedAt: new Date() });

test("lưu chỉnh sửa và tạo dự án mới bằng transaction tin cậy", async () => {
  const db = new Db({ [APP_STATE_PATH]: state([{ id: 1, name: "Dự án cũ" }]) });
  const result = await saveProjectsAggregate({
    db,
    actor,
    projects: [{ id: 1, name: "Dự án cập nhật" }, { id: 2, name: "Dự án mới" }],
    expectedRevision: 4,
    now: new Date("2026-07-22T10:00:00.000Z"),
  });
  assert.deepEqual(result, { ok: true, revision: 5 });
  assert.deepEqual(db.docs.get(APP_STATE_PATH).projects.map(item => item.name), ["Dự án cập nhật", "Dự án mới"]);
  assert.deepEqual(db.docs.get(
    `${ACTIVE_PROJECTS_COLLECTION}/${projectMarkerIdForProject("2")}`,
  ), {
    schemaVersion: 1,
    id: "active_Mg",
    projectId: "2",
    status: "active",
    activatedAt: new Date("2026-07-22T10:00:00.000Z"),
    activatedBy: "editor-1",
    sourceStateRevision: 5,
  });
});

test("chặn xóa vòng qua save chung", async () => {
  const db = new Db({ [APP_STATE_PATH]: state([{ id: 1 }, { id: 2 }]) });
  await assert.rejects(
    saveProjectsAggregate({ db, actor, projects: [{ id: 1 }], expectedRevision: 4 }),
    error => error.code === "failed-precondition" && /xóa có lưu lịch sử/.test(error.message),
  );
});

test("chặn tái sử dụng ID có tombstone trong cùng transaction", async () => {
  const deletedId = `${DELETED_PROJECTS_COLLECTION}/${tombstoneIdForProject("2")}`;
  const db = new Db({ [APP_STATE_PATH]: state([{ id: 1 }]), [deletedId]: { projectId: "2" } });
  await assert.rejects(
    saveProjectsAggregate({ db, actor, projects: [{ id: 1 }, { id: 2 }], expectedRevision: 4 }),
    error => error.code === "failed-precondition" && /không được phép tái sử dụng/.test(error.message),
  );
});

test("chặn tạo dự án nếu còn marker hoạt động mồ côi", async () => {
  const db = new Db({
    [APP_STATE_PATH]: state([{ id: 1 }]),
    [`${ACTIVE_PROJECTS_COLLECTION}/${projectMarkerIdForProject("2")}`]: {
      projectId: "2",
      status: "active",
    },
  });
  await assert.rejects(
    saveProjectsAggregate({ db, actor, projects: [{ id: 1 }, { id: 2 }], expectedRevision: 4 }),
    error => error.code === "failed-precondition" && /marker hoạt động/.test(error.message),
  );
  assert.equal(db.docs.get(APP_STATE_PATH).revision, 4);
});

test("revision lệch và quyền Viewer đều bị từ chối", async () => {
  const db = new Db({ [APP_STATE_PATH]: state([{ id: 1 }]) });
  await assert.rejects(
    saveProjectsAggregate({ db, actor, projects: [{ id: 1 }], expectedRevision: 3 }),
    error => error.code === "failed-precondition" && error.details.actualRevision === 4,
  );
  await assert.rejects(
    saveProjectsAggregate({ db, actor: { uid: "viewer-1", role: "viewer" }, projects: [{ id: 1 }], expectedRevision: 4 }),
    error => error.code === "permission-denied",
  );
});

test("validation chặn ID trùng, prototype key và payload không phải danh sách", () => {
  assert.throws(() => normalizeProjects([{ id: 1 }, { id: "1" }]), /mã bị trùng/);
  assert.throws(() => normalizeProjects(null), /Danh sách dự án/);
  const unsafe = JSON.parse('{"id":1,"__proto__":{"polluted":true}}');
  assert.throws(() => normalizeProjects([unsafe]), /tên trường không hợp lệ/);
});
