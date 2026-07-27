"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  ACTIVE_PROJECTS_COLLECTION,
  APP_STATE_PATH,
  DELETED_PROJECTS_COLLECTION,
  assertProjectIdAvailable,
  assertProjectActive,
  buildActiveProjectMarker,
  decodeCursor,
  deleteProjectWithHistory,
  encodeCursor,
  listDeletedProjects,
  projectMarkerIdForProject,
  tombstoneIdForProject,
} = require("../src/deleted-projects");

class FakeSnapshot {
  constructor(ref, value) {
    this.ref = ref;
    this.id = ref.id;
    this.exists = value !== undefined;
    this.value = value;
  }

  data() {
    return this.value;
  }
}

class FakeReference {
  constructor(db, path) {
    this.db = db;
    this.path = path;
    this.id = path.split("/").at(-1);
  }

  async get() {
    return new FakeSnapshot(this, this.db.documents.get(this.path));
  }
}

class FakeQuery {
  constructor(db, path, options = {}) {
    this.db = db;
    this.path = path;
    this.options = options;
  }

  doc(id) {
    return new FakeReference(this.db, `${this.path}/${id}`);
  }

  orderBy(field, direction) {
    return new FakeQuery(this.db, this.path, { ...this.options, field, direction });
  }

  startAfter(value) {
    return new FakeQuery(this.db, this.path, { ...this.options, after: value });
  }

  limit(value) {
    return new FakeQuery(this.db, this.path, { ...this.options, limit: value });
  }

  async get() {
    const prefix = `${this.path}/`;
    const expectedSegments = this.path.split("/").length + 1;
    let rows = [...this.db.documents.entries()]
      .filter(([path]) => path.startsWith(prefix) && path.split("/").length === expectedSegments)
      .map(([path, value]) => ({ ref: new FakeReference(this.db, path), value }));
    if (this.options.field) {
      const multiplier = this.options.direction === "desc" ? -1 : 1;
      rows.sort((left, right) => (
        (Number(left.value[this.options.field]) - Number(right.value[this.options.field])) * multiplier
      ));
    }
    if (this.options.after !== undefined) {
      rows = rows.filter(row => this.options.direction === "desc"
        ? Number(row.value[this.options.field]) < Number(this.options.after)
        : Number(row.value[this.options.field]) > Number(this.options.after));
    }
    if (Number.isInteger(this.options.limit)) rows = rows.slice(0, this.options.limit);
    return { docs: rows.map(row => new FakeSnapshot(row.ref, row.value)) };
  }
}

class FakeFirestore {
  constructor(seed = {}) {
    this.documents = new Map(Object.entries(seed));
  }

  doc(path) {
    return new FakeReference(this, path);
  }

  collection(path) {
    return new FakeQuery(this, path);
  }

  async runTransaction(worker) {
    const writes = [];
    const transaction = {
      get: async ref => new FakeSnapshot(ref, this.documents.get(ref.path)),
      create: (ref, value) => writes.push({ type: "create", ref, value }),
      set: (ref, value, options) => writes.push({ type: "set", ref, value, options }),
      delete: ref => writes.push({ type: "delete", ref }),
    };
    const result = await worker(transaction);
    for (const write of writes) {
      if (write.type === "create" && this.documents.has(write.ref.path)) {
        throw Object.assign(new Error("Document already exists"), { code: 6 });
      }
    }
    for (const write of writes) {
      if (write.type === "delete") this.documents.delete(write.ref.path);
      else this.documents.set(write.ref.path, write.value);
    }
    return result;
  }

  value(path) {
    return this.documents.get(path);
  }
}

function actor(role = "owner") {
  return {
    uid: `${role}-1`,
    role,
    displayName: role === "owner" ? "Chủ tài khoản" : "Người dùng thử",
  };
}

function state(projects, revision = 7) {
  return {
    schemaVersion: 1,
    projects,
    revision,
    updatedAt: new Date("2026-07-21T00:00:00.000Z"),
  };
}

function project(id, overrides = {}) {
  return {
    id,
    code: `DA-${id}`,
    name: `Dự án ${id}`,
    investor: "Công ty DAC",
    province: "Thành phố Đà Nẵng",
    industrialPark: "KCN Hòa Khánh",
    scaleDescription: "12 ha",
    constructionLevel: "cap-ii",
    completedSteps: [1, 2],
    ...overrides,
  };
}

test("xóa dự án và tạo tombstone nguyên tử, chỉ lưu metadata cần tra cứu", async () => {
  const activeMarkerPath = `${ACTIVE_PROJECTS_COLLECTION}/${projectMarkerIdForProject("1")}`;
  const db = new FakeFirestore({
    [APP_STATE_PATH]: state([project(1), project(2)]),
    [activeMarkerPath]: buildActiveProjectMarker({
      projectId: "1",
      actorUid: "migration-v1",
      activatedAt: new Date("2026-07-21T00:00:00.000Z"),
      sourceStateRevision: 7,
    }),
  });
  const deletedAt = new Date("2026-07-22T04:30:00.000Z");
  const result = await deleteProjectWithHistory({
    db,
    projectId: 1,
    expectedRevision: 7,
    actor: actor("owner"),
    now: deletedAt,
  });

  assert.deepEqual(result, {
    ok: true,
    projectId: "1",
    tombstoneId: "deleted_1",
    revision: 8,
    deletedProject: {
      id: "deleted_1",
      projectId: "1",
      code: "DA-1",
      name: "Dự án 1",
      investor: "Công ty DAC",
      province: "Thành phố Đà Nẵng",
      industrialPark: "KCN Hòa Khánh",
      scaleDescription: "12 ha",
      constructionLevel: "cap-ii",
      deletedAt: "2026-07-22T04:30:00.000Z",
      deletedByUid: "owner-1",
      deletedByName: "Chủ tài khoản",
      sourceStateRevision: 7,
      deletionRevision: 8,
    },
  });
  assert.deepEqual(db.value(APP_STATE_PATH).projects.map(item => item.id), [2]);
  assert.equal(db.value(APP_STATE_PATH).revision, 8);
  const tombstone = db.value(`${DELETED_PROJECTS_COLLECTION}/deleted_1`);
  assert.equal(tombstone.name, "Dự án 1");
  assert.equal(Object.prototype.hasOwnProperty.call(tombstone, "completedSteps"), false);
  assert.equal(db.value(activeMarkerPath), undefined, "marker phải bị xóa cùng transaction");
});

test("chỉ Owner/Admin được xóa và revision lệch không tạo tombstone", async () => {
  const db = new FakeFirestore({ [APP_STATE_PATH]: state([project(1)]) });
  await assert.rejects(
    deleteProjectWithHistory({
      db,
      projectId: 1,
      expectedRevision: 7,
      actor: actor("editor"),
    }),
    error => error.code === "permission-denied",
  );
  await assert.rejects(
    deleteProjectWithHistory({
      db,
      projectId: 1,
      expectedRevision: 6,
      actor: actor("admin"),
    }),
    error => error.code === "failed-precondition" && error.details.actualRevision === 7,
  );
  assert.deepEqual(db.value(APP_STATE_PATH).projects.map(item => item.id), [1]);
  assert.equal(db.value(`${DELETED_PROJECTS_COLLECTION}/deleted_1`), undefined);
});

test("từ chối xóa nếu tombstone đã tồn tại hoặc mã đang bị trùng", async () => {
  const tombstonePath = `${DELETED_PROJECTS_COLLECTION}/deleted_1`;
  const reusedDb = new FakeFirestore({
    [APP_STATE_PATH]: state([project(1)]),
    [tombstonePath]: { projectId: "1", deletionRevision: 4 },
  });
  await assert.rejects(
    deleteProjectWithHistory({
      db: reusedDb,
      projectId: "1",
      expectedRevision: 7,
      actor: actor("owner"),
    }),
    error => error.code === "failed-precondition" && /không được phép tái sử dụng/.test(error.message),
  );
  assert.equal(reusedDb.value(APP_STATE_PATH).revision, 7);

  const duplicateDb = new FakeFirestore({
    [APP_STATE_PATH]: state([project(1), project("1", { name: "Dự án trùng" })]),
  });
  await assert.rejects(
    deleteProjectWithHistory({
      db: duplicateDb,
      projectId: 1,
      expectedRevision: 7,
      actor: actor("admin"),
    }),
    error => error.code === "failed-precondition" && error.details.matches === 2,
  );
  assert.equal(duplicateDb.value(`${DELETED_PROJECTS_COLLECTION}/deleted_1`), undefined);
});

test("guard tạo dự án chặn cả mã đang dùng và mã đã tombstone", async () => {
  const db = new FakeFirestore({
    [APP_STATE_PATH]: state([project(2)]),
    [`${DELETED_PROJECTS_COLLECTION}/${tombstoneIdForProject("1")}`]: {
      projectId: "1",
      deletionRevision: 3,
    },
  });
  await assert.rejects(
    assertProjectIdAvailable({ db, projectId: 1 }),
    error => error.code === "failed-precondition",
  );
  await assert.rejects(
    assertProjectIdAvailable({ db, projectId: 2 }),
    error => error.code === "already-exists",
  );
  assert.equal(await assertProjectIdAvailable({ db, projectId: 3 }), "3");
});

test("marker hoạt động là nguồn tin cậy cho mutation và chặn marker mồ côi", async () => {
  const validMarker = buildActiveProjectMarker({
    projectId: "Dự án KCN 1",
    actorUid: "migration-v1",
    activatedAt: new Date("2026-07-22T00:00:00.000Z"),
    sourceStateRevision: 9,
  });
  const db = new FakeFirestore({
    [APP_STATE_PATH]: state([]),
    [`${ACTIVE_PROJECTS_COLLECTION}/${projectMarkerIdForProject("Dự án KCN 1")}`]: validMarker,
    [`${ACTIVE_PROJECTS_COLLECTION}/${projectMarkerIdForProject("broken")}`]: {
      ...validMarker,
      projectId: "other",
    },
  });
  assert.equal(
    await assertProjectActive({ db, projectId: "Dự án KCN 1" }),
    "Dự án KCN 1",
  );
  await assert.rejects(
    assertProjectActive({ db, projectId: "missing" }),
    error => error.code === "failed-precondition" && /không còn hoạt động/.test(error.message),
  );
  await assert.rejects(
    assertProjectActive({ db, projectId: "broken" }),
    error => error.code === "failed-precondition",
  );
  await assert.rejects(
    assertProjectIdAvailable({ db, projectId: "Dự án KCN 1" }),
    error => error.code === "failed-precondition" && /marker hoạt động/.test(error.message),
  );
});

test("danh sách dự án đã xóa phân trang ổn định theo deletionRevision", async () => {
  const seed = { [APP_STATE_PATH]: state([]) };
  for (const revision of [3, 5, 8, 9]) {
    seed[`${DELETED_PROJECTS_COLLECTION}/deleted_${revision}`] = {
      schemaVersion: 1,
      id: `deleted_${revision}`,
      projectId: String(revision),
      code: `DA-${revision}`,
      name: `Dự án ${revision}`,
      deletedAt: new Date(`2026-07-${String(revision).padStart(2, "0")}T00:00:00.000Z`),
      deletedByUid: "owner-1",
      deletedByName: "Chủ tài khoản",
      sourceStateRevision: revision - 1,
      deletionRevision: revision,
    };
  }
  const db = new FakeFirestore(seed);
  const first = await listDeletedProjects({ db, actor: actor("admin"), pageSize: 2 });
  assert.deepEqual(first.projects.map(item => item.deletionRevision), [9, 8]);
  assert.equal(decodeCursor(first.nextCursor), 8);

  const second = await listDeletedProjects({
    db,
    actor: actor("admin"),
    pageSize: 2,
    cursor: first.nextCursor,
  });
  assert.deepEqual(second.projects.map(item => item.deletionRevision), [5, 3]);
  assert.equal(second.nextCursor, null);
  assert.equal(decodeCursor(encodeCursor(12)), 12);
  await assert.rejects(
    listDeletedProjects({ db, actor: actor("admin"), cursor: "khong-hop-le" }),
    error => error.code === "invalid-argument",
  );
  await assert.rejects(
    listDeletedProjects({ db, actor: actor("admin"), pageSize: 101 }),
    error => error.code === "invalid-argument",
  );
  await assert.rejects(
    listDeletedProjects({ db, actor: actor("viewer"), pageSize: 2 }),
    error => error.code === "permission-denied",
  );
});
