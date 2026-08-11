"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  getDefaultScheduleTemplate,
  saveDefaultScheduleTemplate,
} = require("../src/schedule-templates");
const { PERMISSIONS } = require("../src/permissions");

class Ref {
  constructor(db, path) {
    this.db = db;
    this.path = path;
  }
  async get() {
    return { exists: this.db.docs.has(this.path), data: () => this.db.docs.get(this.path) };
  }
  collection(name) {
    return { doc: id => new Ref(this.db, `${this.path}/${name}/${id}`) };
  }
}

class Db {
  constructor(seed = {}) {
    this.docs = new Map(Object.entries(seed));
  }
  collection(name) {
    return { doc: id => new Ref(this, `${name}/${id}`) };
  }
  async runTransaction(worker) {
    const writes = [];
    const transaction = {
      get: async ref => ({ exists: this.docs.has(ref.path), data: () => this.docs.get(ref.path) }),
      set: (ref, data) => writes.push({ ref, data, create: false }),
      create: (ref, data) => writes.push({ ref, data, create: true }),
    };
    const result = await worker(transaction);
    writes.filter(write => write.create).forEach(write => {
      if (this.docs.has(write.ref.path) || writes.some(other => other !== write && other.create && other.ref.path === write.ref.path)) {
        const error = new Error(`duplicate ${write.ref.path}`);
        error.code = "already-exists";
        throw error;
      }
    });
    writes.forEach(({ ref, data }) => this.docs.set(ref.path, data));
    return result;
  }
}

const owner = { uid: "owner-1", role: "owner", permissions: [] };
const creator = {
  uid: "creator-1",
  role: "editor",
  permissions: [PERMISSIONS.WORKSPACE_ACCESS, PERMISSIONS.PROJECT_CREATE],
};
const scheduleManager = {
  uid: "scheduler-1",
  role: "editor",
  permissions: [PERMISSIONS.WORKSPACE_ACCESS, PERMISSIONS.SCHEDULE_MANAGE],
};

test("người tạo dự án nhận mẫu mặc định khi chưa có cấu hình", async () => {
  const result = await getDefaultScheduleTemplate({ db: new Db(), actor: creator });
  assert.equal(result.id, "default");
  assert.equal(result.anchorStepId, "2");
  assert.equal(result.revision, 0);
  const forExistingProject = await getDefaultScheduleTemplate({ db: new Db(), actor: scheduleManager });
  assert.equal(forExistingProject.id, "default");
});

test("invalid template data is returned as a safe RPC input error", async () => {
  const db = new Db();
  const template = await getDefaultScheduleTemplate({ db, actor: creator });
  template.tasks["5"].durationWorkingDays = 0;

  await assert.rejects(
    saveDefaultScheduleTemplate({
      db,
      actor: owner,
      template,
      expectedRevision: 0,
      reason: "Chặn dữ liệu thời lượng không hợp lệ.",
      now: new Date(),
    }),
    error => error.code === "invalid-argument" && error.details.templateCode === "SCHEDULE_TEMPLATE_INVALID_DURATION",
  );
});

test("lưu mẫu tạo revision snapshot và không cho ghi đè revision cũ", async () => {
  const db = new Db();
  const current = await getDefaultScheduleTemplate({ db, actor: creator });
  current.tasks[5].durationWorkingDays = 36;
  const saved = await saveDefaultScheduleTemplate({
    db,
    actor: owner,
    template: current,
    expectedRevision: 0,
    reason: "Cập nhật thời lượng thẩm định theo kinh nghiệm vận hành.",
    now: new Date("2026-08-10T07:00:00.000Z"),
  });
  assert.equal(saved.revision, 1);
  assert.equal(saved.tasks["5"].durationWorkingDays, 36);
  assert.equal(db.docs.get("dlegal_schedule_templates/default/revisions/1").revision, 1);

  await assert.rejects(
    saveDefaultScheduleTemplate({
      db,
      actor: owner,
      template: saved,
      expectedRevision: 0,
      reason: "Không được ghi đè phiên mới.",
      now: new Date("2026-08-10T08:00:00.000Z"),
    }),
    error => error.code === "failed-precondition" && error.details.actualRevision === 1,
  );
});

test("lưu mẫu giữ thủ tục bổ sung để dự án mới có thể kế thừa", async () => {
  const db = new Db();
  const template = await getDefaultScheduleTemplate({ db, actor: creator });
  template.workflowStepIds.push("10");
  template.customSteps = {
    "10": { title: "Thỏa thuận cấp điện cho dự án" },
  };
  template.tasks["10"] = {
    durationWorkingDays: 12,
    dependencies: [{ predecessorId: "2", type: "FS", lagWorkingDays: 0 }],
  };
  const saved = await saveDefaultScheduleTemplate({
    db,
    actor: owner,
    template,
    expectedRevision: 0,
    reason: "Bổ sung thủ tục cấp điện vào mẫu dự án mới.",
    now: new Date("2026-08-11T08:00:00.000Z"),
  });
  assert.equal(saved.customSteps["10"].title, "Thỏa thuận cấp điện cho dự án");
  assert.equal(saved.tasks["10"].durationWorkingDays, 12);
  assert.equal(
    db.docs.get("dlegal_schedule_templates/default/revisions/1").customSteps["10"].title,
    "Thỏa thuận cấp điện cho dự án",
  );
});

test("snapshot revision bất biến khi bản ghi mẫu chính bị lệch", async () => {
  const seed = await getDefaultScheduleTemplate({ db: new Db(), actor: creator });
  const db = new Db({
    "dlegal_schedule_templates/default": { ...seed, revision: 0 },
    "dlegal_schedule_templates/default/revisions/1": { ...seed, revision: 1, reason: "Lịch sử cũ" },
  });
  await assert.rejects(
    saveDefaultScheduleTemplate({
      db,
      actor: owner,
      template: seed,
      expectedRevision: 0,
      reason: "Không được ghi đè snapshot revision đã tồn tại.",
      now: new Date("2026-08-10T09:00:00.000Z"),
    }),
    error => error.code === "already-exists",
  );
  assert.equal(db.docs.get("dlegal_schedule_templates/default/revisions/1").reason, "Lịch sử cũ");
});

test("chỉ quyền quản lý mẫu được lưu còn người tạo dự án chỉ được xem", async () => {
  const db = new Db();
  const template = await getDefaultScheduleTemplate({ db, actor: creator });
  await assert.rejects(
    saveDefaultScheduleTemplate({
      db,
      actor: creator,
      template,
      expectedRevision: 0,
      reason: "Không có quyền thay đổi mẫu.",
      now: new Date(),
    }),
    error => error.code === "permission-denied",
  );
});
