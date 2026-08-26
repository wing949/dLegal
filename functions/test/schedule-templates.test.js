"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  getDefaultScheduleTemplate,
  getDefaultScheduleTemplateRevision,
  listDefaultScheduleTemplateRevisions,
  deleteDefaultScheduleTemplateRevision,
  renameDefaultScheduleTemplateRevision,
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
    const prefix = `${this.path}/${name}/`;
    return {
      doc: id => new Ref(this.db, `${prefix}${id}`),
      get: async () => ({
        docs: [...this.db.docs.entries()]
          .filter(([path]) => path.startsWith(prefix) && !path.slice(prefix.length).includes("/"))
          .map(([path, data]) => ({ id: path.slice(prefix.length), exists: true, data: () => data })),
      }),
    };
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
      delete: ref => writes.push({ ref, delete: true }),
    };
    const result = await worker(transaction);
    writes.filter(write => write.create).forEach(write => {
      if (this.docs.has(write.ref.path) || writes.some(other => other !== write && other.create && other.ref.path === write.ref.path)) {
        const error = new Error(`duplicate ${write.ref.path}`);
        error.code = "already-exists";
        throw error;
      }
    });
    writes.forEach(({ ref, data, delete: shouldDelete }) => {
      if (shouldDelete) this.docs.delete(ref.path);
      else this.docs.set(ref.path, data);
    });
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

test("mẫu tiến độ trả về revision Mẫu lộ trình đang làm nguồn", async () => {
  const db = new Db({
    "dlegal_governance_settings/roadmap": { revision: 4 },
  });
  const initial = await getDefaultScheduleTemplate({ db, actor: creator });
  assert.equal(initial.roadmapRevision, 4);
  assert.equal(initial.roadmapCurrentRevision, 4);

  const saved = await saveDefaultScheduleTemplate({
    db,
    actor: owner,
    template: initial,
    expectedRevision: 0,
    reason: "Gắn mẫu tiến độ với lộ trình đang áp dụng.",
    now: new Date("2026-08-13T08:00:00.000Z"),
  });
  assert.equal(saved.roadmapRevision, 4);
  assert.equal(db.docs.get("dlegal_schedule_templates/default").roadmapRevision, 4);
});

test("roadmap revision 0 follows the current roadmap after the first roadmap revision is created", async () => {
  const db = new Db();
  const initial = await getDefaultScheduleTemplate({ db, actor: owner });
  const saved = await saveDefaultScheduleTemplate({
    db,
    actor: owner,
    template: initial,
    expectedRevision: 0,
    reason: "Lưu trước khi có revision lộ trình đầu tiên.",
    now: new Date("2026-08-15T02:00:00.000Z"),
  });
  assert.equal(saved.roadmapRevision, 0);

  db.docs.set("dlegal_governance_settings/roadmap", {
    revision: 1,
    value: {
      nodes: [{
        id: "cp1",
        code: "CP1",
        title: "Lộ trình đầu tiên",
        workItems: [{ id: "cp1_erc", key: "erc", title: "ERC", active: true, order: 1 }],
      }],
    },
  });
  const loaded = await getDefaultScheduleTemplate({ db, actor: creator });
  assert.equal(loaded.roadmapRevision, 1);
  assert.equal(loaded.roadmapCurrentRevision, 1);
  assert.equal(loaded.roadmapTemplate.revision, 1);
  assert.deepEqual(loaded.roadmapTemplate.nodes[0].workItems.map(item => item.key), ["erc"]);
});

test("mẫu tiến độ lưu đúng revision Mẫu lộ trình được chọn và chặn revision không tồn tại", async () => {
  const db = new Db({
    "dlegal_governance_settings/roadmap": {
      revision: 4,
      value: { nodes: [{ id: "cp1", code: "CP1", title: "Lộ trình hiện hành", workItems: [] }] },
    },
    "dlegal_governance_settings/roadmap/revisions/2": {
      revision: 2,
      value: {
        nodes: [{
          id: "cp1",
          code: "CP1",
          title: "Lộ trình đã duyệt",
          workItems: [{ id: "cp1_erc", key: "erc", title: "ERC", active: true, order: 1 }],
        }],
      },
    },
  });
  const template = await getDefaultScheduleTemplate({ db, actor: owner });
  template.roadmapRevision = 2;
  const saved = await saveDefaultScheduleTemplate({
    db,
    actor: owner,
    template,
    expectedRevision: 0,
    reason: "Dùng revision lộ trình đã được kiểm duyệt.",
    now: new Date("2026-08-15T03:00:00.000Z"),
  });
  assert.equal(saved.roadmapRevision, 2);
  assert.equal(saved.roadmapCurrentRevision, 4);
  assert.equal(db.docs.get("dlegal_schedule_templates/default").roadmapRevision, 2);

  const loadedForProject = await getDefaultScheduleTemplate({ db, actor: creator });
  assert.equal(loadedForProject.roadmapTemplate.revision, 2);
  assert.equal(loadedForProject.roadmapTemplate.nodes[0].title, "Giấy tờ pháp lý của Chủ đầu tư");
  assert.deepEqual(loadedForProject.roadmapTemplate.nodes[0].workItems.map(item => item.key), ["erc"]);

  const invalid = { ...saved, roadmapRevision: 3 };
  await assert.rejects(
    saveDefaultScheduleTemplate({
      db,
      actor: owner,
      template: invalid,
      expectedRevision: 1,
      reason: "Không cho dùng revision lộ trình đã mất.",
      now: new Date("2026-08-15T04:00:00.000Z"),
    }),
    error => error.code === "not-found",
  );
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

test("lưu mẫu đi qua database và còn nguyên revision sau khi tải lại", async () => {
  const db = new Db();
  const initial = await getDefaultScheduleTemplate({ db, actor: owner });
  initial.tasks["1"].durationWorkingDays = 46;

  const saved = await saveDefaultScheduleTemplate({
    db,
    actor: owner,
    template: initial,
    expectedRevision: 0,
    reason: "Kiểm tra lưu và tải lại revision mẫu tiến độ.",
    now: new Date("2026-08-25T08:30:00.000Z"),
  });
  const reloaded = await getDefaultScheduleTemplate({ db, actor: owner });
  const revisions = await listDefaultScheduleTemplateRevisions({ db, actor: owner });

  assert.equal(saved.revision, 1);
  assert.equal(db.docs.get("dlegal_schedule_templates/default").revision, 1);
  assert.equal(db.docs.get("dlegal_schedule_templates/default/revisions/1").revision, 1);
  assert.equal(reloaded.revision, 1);
  assert.equal(reloaded.tasks["1"].durationWorkingDays, 46);
  assert.deepEqual(revisions.map(item => item.revision), [1]);
});

test("tên tùy chỉnh của revision được lưu, đổi và xóa mà không tạo revision mới", async () => {
  const db = new Db();
  const initial = await getDefaultScheduleTemplate({ db, actor: owner });
  const saved = await saveDefaultScheduleTemplate({
    db,
    actor: owner,
    template: initial,
    expectedRevision: 0,
    reason: "Tạo revision mẫu tiến độ 1.",
    revisionName: "IRC Milestone",
    now: new Date("2026-08-25T09:00:00.000Z"),
  });
  assert.equal(saved.revision, 1);
  assert.equal(saved.revisionName, "IRC Milestone");

  const renamed = await renameDefaultScheduleTemplateRevision({
    db,
    actor: owner,
    revision: 1,
    revisionName: "IRC hoàn thành",
    now: new Date("2026-08-25T09:05:00.000Z"),
  });
  assert.equal(renamed.revision, 1);
  assert.equal(renamed.revisionName, "IRC hoàn thành");
  assert.equal((await getDefaultScheduleTemplate({ db, actor: owner })).revisionName, "IRC hoàn thành");
  assert.equal((await listDefaultScheduleTemplateRevisions({ db, actor: owner }))[0].revisionName, "IRC hoàn thành");

  const cleared = await renameDefaultScheduleTemplateRevision({
    db,
    actor: owner,
    revision: 1,
    revisionName: "",
    now: new Date("2026-08-25T09:10:00.000Z"),
  });
  assert.equal(cleared.revision, 1);
  assert.equal(cleared.revisionName, "");
  assert.equal(db.docs.size, 2);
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

test("liệt kê, đọc và xóa revision cũ của mẫu nhưng không xóa revision hiện hành", async () => {
  const db = new Db();
  const initial = await getDefaultScheduleTemplate({ db, actor: creator });
  const first = await saveDefaultScheduleTemplate({
    db, actor: owner, template: initial, expectedRevision: 0,
    reason: "Tạo revision đầu tiên cho mẫu tiến độ.", now: new Date("2026-08-10T07:00:00.000Z"),
  });
  const second = await saveDefaultScheduleTemplate({
    db, actor: owner, template: first, expectedRevision: 1,
    reason: "Cập nhật revision thứ hai cho mẫu tiến độ.", now: new Date("2026-08-11T07:00:00.000Z"),
  });
  const revisions = await listDefaultScheduleTemplateRevisions({ db, actor: owner });
  assert.deepEqual(revisions.map(item => item.revision), [2, 1]);
  const loaded = await getDefaultScheduleTemplateRevision({ db, actor: owner, revision: 1 });
  assert.equal(loaded.revision, 1);
  await assert.rejects(
    deleteDefaultScheduleTemplateRevision({ db, actor: owner, revision: second.revision }),
    error => error.code === "failed-precondition",
  );
  const deleted = await deleteDefaultScheduleTemplateRevision({ db, actor: owner, revision: first.revision });
  assert.equal(deleted.revision, 1);
  assert.equal(db.docs.has("dlegal_schedule_templates/default/revisions/1"), false);
  const afterDelete = await listDefaultScheduleTemplateRevisions({ db, actor: owner });
  assert.deepEqual(
    afterDelete.map(item => ({ revision: item.revision, displayRevision: item.displayRevision })),
    [{ revision: 2, displayRevision: 1 }],
    "Khóa nội bộ R2 phải được giữ nguyên nhưng số hiển thị phải liền lại thành R1.",
  );

  await saveDefaultScheduleTemplate({
    db, actor: owner, template: second, expectedRevision: 2,
    reason: "Tạo mẫu mới sau khi đã xóa revision cũ.", now: new Date("2026-08-12T07:00:00.000Z"),
  });
  const afterCreate = await listDefaultScheduleTemplateRevisions({ db, actor: owner });
  assert.deepEqual(
    afterCreate.map(item => ({ revision: item.revision, displayRevision: item.displayRevision })),
    [{ revision: 3, displayRevision: 2 }, { revision: 2, displayRevision: 1 }],
    "Mẫu tạo sau khi xóa phải hiển thị R2, không để danh sách bắt đầu từ R2/R3.",
  );
});

test("người quản lý lịch dự án được xem danh sách và nội dung Revision để áp dụng", async () => {
  const db = new Db();
  const initial = await getDefaultScheduleTemplate({ db, actor: owner });
  await saveDefaultScheduleTemplate({
    db, actor: owner, template: initial, expectedRevision: 0,
    reason: "Tạo revision cho người quản lý dự án chọn.", revisionName: "IRC hoàn thành",
  });

  const revisions = await listDefaultScheduleTemplateRevisions({ db, actor: scheduleManager });
  const selected = await getDefaultScheduleTemplateRevision({ db, actor: scheduleManager, revision: 1 });
  assert.deepEqual(revisions.map(item => item.revision), [1]);
  assert.equal(selected.revisionName, "IRC hoàn thành");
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
