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
  permanentlyDeleteProjects,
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

  collection(name) {
    return new FakeQuery(this.db, `${this.path}/${name}`);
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

  where(field, operator, value) {
    return new FakeQuery(this.db, this.path, {
      ...this.options,
      where: { field, operator, value },
    });
  }

  async get() {
    const prefix = `${this.path}/`;
    const expectedSegments = this.path.split("/").length + 1;
    let rows = [...this.db.documents.entries()]
      .filter(([path]) => path.startsWith(prefix) && path.split("/").length === expectedSegments)
      .map(([path, value]) => ({ ref: new FakeReference(this.db, path), value }));
    if (this.options.where) {
      const { field, operator, value } = this.options.where;
      rows = rows.filter(row => {
        const fieldValue = field.split(".").reduce((current, key) => current?.[key], row.value);
        if (operator === "==") return fieldValue === value;
        if (operator === "in") return Array.isArray(value) && value.includes(fieldValue);
        throw new Error(`Unsupported fake operator: ${operator}`);
      });
    }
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
    this.recursiveDeleteFailures = new Map();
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

  async recursiveDelete(ref) {
    const remainingFailures = this.recursiveDeleteFailures.get(ref.path) || 0;
    if (remainingFailures > 0) {
      this.recursiveDeleteFailures.set(ref.path, remainingFailures - 1);
      this.documents.delete(ref.path);
      throw new Error("Mất kết nối sau khi xóa document gốc");
    }
    const prefix = `${ref.path}/`;
    for (const path of [...this.documents.keys()]) {
      if (path === ref.path || path.startsWith(prefix)) this.documents.delete(path);
    }
  }

  batch() {
    const writes = [];
    return {
      delete: ref => writes.push({ type: "delete", ref }),
      set: (ref, value, options) => writes.push({ type: "set", ref, value, options }),
      commit: async () => writes.forEach(write => {
        if (write.type === "delete") this.documents.delete(write.ref.path);
        else if (write.options?.merge) {
          this.documents.set(write.ref.path, {
            ...(this.documents.get(write.ref.path) || {}),
            ...write.value,
          });
        } else this.documents.set(write.ref.path, write.value);
      }),
    };
  }

  failRecursiveDeleteOnce(path) {
    this.recursiveDeleteFailures.set(path, 1);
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

function bucket(files = []) {
  const records = files.map(file => ({
    name: file.name,
    metadata: { metadata: { ...(file.projectId ? { projectId: file.projectId } : {}) } },
    deleted: false,
    async getMetadata() { return [this.metadata]; },
    async delete() { this.deleted = true; },
  }));
  const result = {
    records,
    async getFiles() { return [records.filter(file => !file.deleted)]; },
    file(name) { return records.find(file => file.name === name); },
  };
  return result;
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
      shortName: "",
      name: "Dự án 1",
      investor: "Công ty DAC",
      address: "",
      province: "Thành phố Đà Nẵng",
      industrialPark: "KCN Hòa Khánh",
      scaleDescription: "12 ha",
      scale: "",
      constructionGroup: "",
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

test("tombstone giữ các trường thông tin cơ bản từ biểu mẫu tạo dự án", async () => {
  const projectId = "form-fields";
  const activeMarkerPath = `${ACTIVE_PROJECTS_COLLECTION}/${projectMarkerIdForProject(projectId)}`;
  const db = new FakeFirestore({
    [APP_STATE_PATH]: state([project(projectId, {
      shortName: "FDM",
      address: "Khu công nghiệp Hòa Khánh, Đà Nẵng",
      scale: "nhom-a",
      constructionGroup: "industrial",
    })]),
    [activeMarkerPath]: buildActiveProjectMarker({
      projectId,
      actorUid: "migration-v1",
      activatedAt: new Date("2026-07-21T00:00:00.000Z"),
      sourceStateRevision: 7,
    }),
  });
  const result = await deleteProjectWithHistory({
    db,
    projectId,
    expectedRevision: 7,
    actor: actor("owner"),
    now: new Date("2026-07-22T04:30:00.000Z"),
  });

  assert.equal(result.deletedProject.shortName, "FDM");
  assert.equal(result.deletedProject.address, "Khu công nghiệp Hòa Khánh, Đà Nẵng");
  assert.equal(result.deletedProject.scale, "nhom-a");
  assert.equal(result.deletedProject.constructionGroup, "industrial");
  const listed = await listDeletedProjects({ db, actor: actor("admin"), pageSize: 10 });
  assert.deepEqual(listed.projects[0], result.deletedProject);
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

test("guard tạo dự án không cho tái sử dụng mã đã xóa vĩnh viễn", async () => {
  const projectId = "purged-project";
  const db = new FakeFirestore({
    [APP_STATE_PATH]: state([]),
    [`dlegal_project_deletion_receipts/${tombstoneIdForProject(projectId)}`]: {
      schemaVersion: 1,
      projectRef: "receipt-hash",
    },
  });
  await assert.rejects(
    assertProjectIdAvailable({ db, projectId }),
    error => error.code === "failed-precondition" && /xóa vĩnh viễn/.test(error.message),
  );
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

test("Owner/Admin xóa vĩnh viễn nhiều dự án, gồm dữ liệu con và Storage, không chạm dự án khác", async () => {
  const deletedOne = `${DELETED_PROJECTS_COLLECTION}/${tombstoneIdForProject("deleted-1")}`;
  const deletedTwo = `${DELETED_PROJECTS_COLLECTION}/${tombstoneIdForProject("Dự án 2")}`;
  const retained = `${DELETED_PROJECTS_COLLECTION}/${tombstoneIdForProject("retained")}`;
  const db = new FakeFirestore({
    [APP_STATE_PATH]: state([project("active-1")], 12),
    [deletedOne]: { schemaVersion: 1, id: tombstoneIdForProject("deleted-1"), projectId: "deleted-1", deletionRevision: 8 },
    [deletedTwo]: { schemaVersion: 1, id: tombstoneIdForProject("Dự án 2"), projectId: "Dự án 2", deletionRevision: 9 },
    [retained]: { schemaVersion: 1, id: tombstoneIdForProject("retained"), projectId: "retained", deletionRevision: 10 },
    "dlegal_project_work_items/work-1": { projectId: "deleted-1" },
    "dlegal_project_work_items/work-1/documents/doc-1": { projectId: "deleted-1" },
    "dlegal_project_work_items/work-1/revisions/rev-1": { projectId: "deleted-1" },
    "dlegal_project_work_items/work-1/events/event-1": { projectId: "deleted-1" },
    "dlegal_project_schedules/schedule-2": { projectId: "Dự án 2" },
    "dlegal_project_schedules/schedule-2/events/plan-1": { projectId: "Dự án 2" },
    "dlegal_project_schedule_versions/version-2": { projectId: "Dự án 2" },
    "dlegal_work_item_schedule_plans/plan-2": { projectId: "Dự án 2" },
    "dlegal_project_access/access-2": { projectId: "Dự án 2" },
    "dlegal_notifications/notification-2": { projectId: "Dự án 2" },
    "dlegal_project_acceptance_results/result-2": { projectId: "Dự án 2" },
    "dlegal_schedule_baselines/baseline-2": { projectId: "Dự án 2" },
    "dlegal_schedule_plans/legacy-plan-2": { projectId: "Dự án 2" },
    "dlegal_bot_quality_logs/log-2": { projectId: "Dự án 2" },
    "dlegal_file_integrity_findings/finding-2": {
      projectId: "Dự án 2",
      storagePath: "private/projects/legacy-folder/identity/logo.png",
    },
    "dlegal_project_work_items/work-retained": { projectId: "retained" },
    [`${ACTIVE_PROJECTS_COLLECTION}/${projectMarkerIdForProject("active-1")}`]: buildActiveProjectMarker({
      projectId: "active-1",
      actorUid: "migration-v1",
      activatedAt: new Date("2026-07-21T00:00:00.000Z"),
      sourceStateRevision: 12,
    }),
  });
  const storage = bucket([
    { name: "private/projects/deleted-1/work-items/work-1/revision/rev-1/file-1" },
    { name: "private/projects/legacy-folder/identity/logo.png", projectId: "Dự án 2" },
    { name: "private/projects/retained/documents/final.pdf", projectId: "retained" },
  ]);

  const result = await permanentlyDeleteProjects({
    db,
    bucket: storage,
    projectIds: ["deleted-1", "Dự án 2"],
    actor: actor("admin"),
    confirmation: "XÓA VĨNH VIỄN",
  });

  assert.equal(result.ok, true);
  assert.deepEqual(result.projectIds, ["deleted-1", "Dự án 2"]);
  assert.equal(result.deletedProjects, 2);
  assert.equal(result.deletedStorageFiles, 2);
  assert.equal(db.value(deletedOne), undefined);
  assert.equal(db.value(deletedTwo), undefined);
  assert.equal(db.value(retained).projectId, "retained");
  assert.equal(db.value("dlegal_project_work_items/work-1"), undefined);
  assert.equal(db.value("dlegal_project_work_items/work-1/events/event-1"), undefined);
  assert.equal(db.value("dlegal_project_schedules/schedule-2/events/plan-1"), undefined);
  assert.equal(db.value("dlegal_schedule_baselines/baseline-2"), undefined);
  assert.equal(db.value("dlegal_bot_quality_logs/log-2"), undefined);
  assert.equal(db.value("dlegal_file_integrity_findings/finding-2"), undefined);
  assert.equal(db.value("dlegal_project_work_items/work-retained").projectId, "retained");
  assert.equal(db.value(APP_STATE_PATH).projects[0].id, "active-1");
  assert.equal(storage.records[0].deleted, true);
  assert.equal(storage.records[1].deleted, true);
  assert.equal(storage.records[2].deleted, false);
});

test("xóa vĩnh viễn chỉ quét tiền tố Storage của dự án, không phụ thuộc listing toàn bucket", async () => {
  const projectId = "prefix-only-project";
  const tombstonePath = `${DELETED_PROJECTS_COLLECTION}/${tombstoneIdForProject(projectId)}`;
  const storagePath = `private/projects/${projectId}/documents/file.pdf`;
  const file = {
    name: storagePath,
    deleted: false,
    async delete() {
      this.deleted = true;
    },
  };
  const storage = {
    async getFiles(options = {}) {
      if (options.prefix === "private/projects/") {
        throw Object.assign(new Error("Listing toàn bucket bị từ chối"), { code: "EACCES" });
      }
      if (options.prefix === `private/projects/${projectId}/`) return [[file], {}, {}];
      return [[], {}, {}];
    },
  };
  const db = new FakeFirestore({
    [APP_STATE_PATH]: state([], 40),
    [tombstonePath]: {
      schemaVersion: 1,
      id: tombstoneIdForProject(projectId),
      projectId,
      deletionRevision: 40,
    },
  });

  const result = await permanentlyDeleteProjects({
    db,
    bucket: storage,
    projectIds: [projectId],
    actor: actor("owner"),
    confirmation: "XÓA VĨNH VIỄN",
  });

  assert.equal(result.ok, true);
  assert.equal(result.deletedStorageFiles, 1);
  assert.equal(file.deleted, true);
  assert.equal(db.value(tombstonePath), undefined);
});

test("xóa vĩnh viễn vẫn dọn tệp legacy đã được ghi nhận trong Firestore", async () => {
  const projectId = "legacy-storage-project";
  const tombstonePath = `${DELETED_PROJECTS_COLLECTION}/${tombstoneIdForProject(projectId)}`;
  const storagePath = "private/projects/legacy-folder/identity/logo.png";
  const file = {
    name: storagePath,
    metadata: { metadata: { projectId } },
    deleted: false,
    async getMetadata() {
      return [this.metadata];
    },
    async delete() {
      this.deleted = true;
    },
  };
  const storage = {
    async getFiles(options = {}) {
      assert.equal(options.prefix, `private/projects/${projectId}/`);
      return [[], {}, {}];
    },
    file(name) {
      assert.equal(name, storagePath);
      return file;
    },
  };
  const db = new FakeFirestore({
    [APP_STATE_PATH]: state([], 41),
    [tombstonePath]: {
      schemaVersion: 1,
      id: tombstoneIdForProject(projectId),
      projectId,
      deletionRevision: 41,
    },
    "dlegal_file_integrity_findings/finding-legacy-logo": {
      projectId,
      storagePath,
    },
  });

  const result = await permanentlyDeleteProjects({
    db,
    bucket: storage,
    projectIds: [projectId],
    actor: actor("owner"),
    confirmation: "XÓA VĨNH VIỄN",
  });

  assert.equal(result.ok, true);
  assert.equal(result.deletedStorageFiles, 1);
  assert.equal(file.deleted, true);
  assert.equal(db.value(tombstonePath), undefined);
});

test("xóa vĩnh viễn có thể thử lại sau lỗi giữa chừng mà không bỏ sót subcollection", async () => {
  const projectId = "retry-project";
  const tombstonePath = `${DELETED_PROJECTS_COLLECTION}/${tombstoneIdForProject(projectId)}`;
  const workItemPath = "dlegal_project_work_items/retry-work";
  const childPath = `${workItemPath}/revisions/rev-1`;
  const db = new FakeFirestore({
    [APP_STATE_PATH]: state([], 20),
    [tombstonePath]: {
      schemaVersion: 1,
      id: tombstoneIdForProject(projectId),
      projectId,
      deletionRevision: 20,
    },
    [workItemPath]: { projectId },
    [childPath]: { projectId },
  });
  db.failRecursiveDeleteOnce(workItemPath);

  await assert.rejects(
    permanentlyDeleteProjects({
      db,
      bucket: bucket(),
      projectIds: [projectId],
      actor: actor("owner"),
      confirmation: "XÓA VĨNH VIỄN",
    }),
    /Mất kết nối/,
  );
  assert.equal(db.value(workItemPath), undefined);
  assert.ok(db.value(childPath), "dữ liệu con còn lại để mô phỏng lần xóa dở");
  assert.deepEqual(
    db.value(tombstonePath).permanentDeletionPlan.databaseRootPaths,
    [
      workItemPath,
      `${ACTIVE_PROJECTS_COLLECTION}/${projectMarkerIdForProject(projectId)}`,
      `dlegal_projects/${projectId}`,
    ],
  );
  const lateFindingPath = "dlegal_file_integrity_findings/late-finding";
  db.documents.set(lateFindingPath, {
    projectId,
    storagePath: `private/projects/${projectId}/late-file.pdf`,
  });

  const retried = await permanentlyDeleteProjects({
    db,
    bucket: bucket(),
    projectIds: [projectId],
    actor: actor("owner"),
    confirmation: "XÓA VĨNH VIỄN",
  });
  assert.equal(retried.ok, true);
  assert.equal(db.value(childPath), undefined);
  assert.equal(db.value(lateFindingPath), undefined);
  assert.equal(db.value(tombstonePath), undefined);
});

test("lần gọi lại sau khi đã xóa xong trả về thành công idempotent", async () => {
  const projectId = "already-purged";
  const tombstonePath = `${DELETED_PROJECTS_COLLECTION}/${tombstoneIdForProject(projectId)}`;
  const db = new FakeFirestore({
    [APP_STATE_PATH]: state([], 30),
    [tombstonePath]: {
      schemaVersion: 1,
      id: tombstoneIdForProject(projectId),
      projectId,
      deletionRevision: 30,
    },
    "dlegal_project_schedules/already-purged": { projectId },
  });

  const first = await permanentlyDeleteProjects({
    db,
    bucket: bucket(),
    projectIds: [projectId],
    actor: actor("admin"),
    confirmation: "XÓA VĨNH VIỄN",
  });
  const second = await permanentlyDeleteProjects({
    db,
    bucket: bucket(),
    projectIds: [projectId],
    actor: actor("admin"),
    confirmation: "XÓA VĨNH VIỄN",
  });

  assert.equal(first.ok, true);
  assert.equal(second.ok, true);
  assert.deepEqual(second.projectIds, [projectId]);
  assert.equal(second.alreadyDeleted, true);
});

test("xóa vĩnh viễn chặn user thường, xác nhận sai, dự án đang hoạt động và tombstone thiếu", async () => {
  const tombstonePath = `${DELETED_PROJECTS_COLLECTION}/${tombstoneIdForProject("deleted-1")}`;
  const seed = {
    [APP_STATE_PATH]: state([project("active-1")], 12),
    [tombstonePath]: { schemaVersion: 1, id: tombstoneIdForProject("deleted-1"), projectId: "deleted-1", deletionRevision: 8 },
    [`${DELETED_PROJECTS_COLLECTION}/${tombstoneIdForProject("corrupt")}`]: {
      schemaVersion: 1,
      id: tombstoneIdForProject("corrupt"),
      projectId: "another-project",
      deletionRevision: 9,
    },
    "dlegal_project_work_items/work-1": { projectId: "deleted-1" },
  };
  const cases = [
    { actor: actor("editor"), projectIds: ["deleted-1"], confirmation: "XÓA VĨNH VIỄN", code: "permission-denied" },
    { actor: actor("owner"), projectIds: ["deleted-1"], confirmation: "xóa", code: "invalid-argument" },
    { actor: actor("owner"), projectIds: ["active-1"], confirmation: "XÓA VĨNH VIỄN", code: "failed-precondition" },
    { actor: actor("owner"), projectIds: ["missing"], confirmation: "XÓA VĨNH VIỄN", code: "not-found" },
    { actor: actor("owner"), projectIds: ["corrupt"], confirmation: "XÓA VĨNH VIỄN", code: "not-found" },
  ];
  for (const item of cases) {
    const db = new FakeFirestore(seed);
    await assert.rejects(
      permanentlyDeleteProjects({ db, bucket: bucket(), ...item }),
      error => error.code === item.code,
    );
    assert.equal(db.value(tombstonePath).projectId, "deleted-1");
    assert.equal(db.value("dlegal_project_work_items/work-1").projectId, "deleted-1");
  }
});
