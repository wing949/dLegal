"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { Timestamp } = require("firebase-admin/firestore");
const { COLLECTIONS } = require("../src/constants");
const {
  ACTIVE_PROJECTS_COLLECTION,
  APP_STATE_PATH,
  DELETED_PROJECTS_COLLECTION,
  buildActiveProjectMarker,
  projectMarkerIdForProject,
  tombstoneIdForProject,
} = require("../src/deleted-projects");
const {
  normalizeProjectCommentInput,
  archiveProject,
  normalizeProjectWorkflowStepIds,
  normalizeProjects,
  acceptProjectScheduleProposal,
  saveProjectScheduleVersion,
  ensureActiveProjectMarker,
  saveProjectComment,
  saveProjectsAggregate,
} = require("../src/projects");
const { projectAccessId } = require("../src/governance");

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
      delete: ref => writes.push({ ref, delete: true }),
    };
    const result = await worker(transaction);
    this.lastWrites = writes.map(write => ({ ...write }));
    for (const write of writes) {
      if (write.create && this.docs.has(write.ref.path)) throw new Error(`duplicate ${write.ref.path}`);
    }
    writes.forEach(write => {
      if (write.delete) this.docs.delete(write.ref.path);
      else this.docs.set(write.ref.path, write.data);
    });
    return result;
  }
}

const actor = { uid: "editor-1", role: "editor" };
const assignmentActor = { uid: "owner-1", role: "owner" };
const scheduleActor = {
  uid: "schedule-1",
  role: "editor",
  permissions: ["workspace.access", "project.update", "schedule.manage"],
};
const state = (projects, revision = 4) => ({ schemaVersion: 1, projects, revision, updatedAt: new Date() });
const activeMarker = (projectId, sourceStateRevision = 4) => buildActiveProjectMarker({
  projectId: String(projectId),
  actorUid: "owner-1",
  activatedAt: new Date("2026-07-22T10:00:00.000Z"),
  sourceStateRevision,
});
const templateRevisionPath = `${COLLECTIONS.scheduleTemplates}/default/revisions/4`;
const templateRevision = {
  schemaVersion: 1,
  id: "default",
  name: "Revision IRC",
  revision: 4,
  workflowStepIds: ["1", "2"],
  anchorStepId: "1",
  customSteps: {},
  tasks: {
    1: { durationWorkingDays: 1, dependencies: [] },
    2: { durationWorkingDays: 2, dependencies: [{ predecessorId: "1", type: "FS", lagWorkingDays: 0 }] },
  },
};

function draftScheduleProposal(id = "template_1") {
  return {
    id,
    type: "template",
    status: "draft",
    template: { id: "default", revision: 4, name: "Revision IRC", anchorStepId: "1", anchorDate: "2026-01-05" },
    workflowStepIds: ["1", "2"],
    proposedSchedule: {
      projectStart: "2026-01-05",
      projectFinish: "2026-01-07",
      projectDurationWorkingDays: 3,
      tasks: [
        {
          id: "1",
          name: "Bước 1",
          plannedStart: "2026-01-05",
          plannedFinish: "2026-01-05",
          durationWorkingDays: 1,
          dependencies: [],
        },
        {
          id: "2",
          name: "Bước 2",
          plannedStart: "2026-01-06",
          plannedFinish: "2026-01-07",
          durationWorkingDays: 2,
          dependencies: [{ predecessorId: "1", type: "FS", lagWorkingDays: 0 }],
        },
      ],
    },
  };
}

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

test("dual-write aggregate chỉ ghi các phần Schema v2 thực sự thay đổi", async () => {
  const previousWrite = process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE;
  process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE = "true";
  try {
    const project = {
      id: "D2503",
      name: "Tên cũ",
      workflowWorkItems: {
        1: [{ key: "permit", text: "Hồ sơ pháp lý" }],
      },
      schedule: { tasks: [{ id: "1", plannedStart: "2026-08-26" }] },
    };
    const db = new Db({
      [APP_STATE_PATH]: state([project]),
      [`${ACTIVE_PROJECTS_COLLECTION}/${projectMarkerIdForProject("D2503")}`]: activeMarker("D2503"),
      "dlegal_projects/D2503": {
        id: "D2503",
        schemaVersion: 2,
        splitProjectionComplete: true,
        revision: 1,
        itemComments: { 1: { 0: { text: "Bình luận đã đồng bộ" } } },
      },
    });

    await saveProjectsAggregate({
      db,
      actor,
      projects: [{ ...project, name: "Tên mới" }],
      expectedRevision: 4,
    });

    const writtenPaths = db.lastWrites.map(write => write.ref.path);
    assert.equal(writtenPaths.includes("dlegal_projects/D2503"), true,
      "Sửa metadata vẫn phải cập nhật project detail Schema v2.");
    assert.equal(writtenPaths.some(path => path.includes("/schedules/current")), false,
      "Sửa metadata không được ghi lại lịch không đổi.");
    assert.equal(writtenPaths.some(path => path.includes("/workItems/")), false,
      "Sửa metadata không được ghi lại toàn bộ đầu việc không đổi.");
    assert.deepEqual(db.docs.get("dlegal_projects/D2503").itemComments, {
      1: { 0: { text: "Bình luận đã đồng bộ" } },
    }, "Sửa metadata không được làm mất comment chỉ có trong project detail Schema v2.");
  } finally {
    if (previousWrite === undefined) delete process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE;
    else process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE = previousWrite;
  }
});

test("dual-write aggregate không đánh dấu projection dở dang là hoàn tất", async () => {
  const previousWrite = process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE;
  process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE = "true";
  try {
    const project = {
      id: "D2504",
      name: "Dự án đang backfill",
      workflowWorkItems: { 1: [{ key: "permit", text: "Hồ sơ pháp lý" }] },
    };
    const db = new Db({
      [APP_STATE_PATH]: state([project]),
      [`${ACTIVE_PROJECTS_COLLECTION}/${projectMarkerIdForProject("D2504")}`]: activeMarker("D2504"),
      "dlegal_projects/D2504": {
        id: "D2504",
        schemaVersion: 2,
        migration: { sourceSchemaVersion: 1, sourceRevision: 4 },
        splitProjectionComplete: false,
        revision: 1,
      },
    });

    await saveProjectsAggregate({
      db,
      actor,
      projects: [{ ...project, name: "Dự án đang backfill - đã sửa" }],
      expectedRevision: 4,
    });

    assert.equal(db.docs.get("dlegal_projects/D2504").splitProjectionComplete, false,
      "Lưu metadata không được hợp thức hóa một migration chưa ghi xong toàn bộ child rows.");
  } finally {
    if (previousWrite === undefined) delete process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE;
    else process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE = previousWrite;
  }
});

test("dual-write aggregate từ chối xóa child row bằng aggregate save", async () => {
  const previousWrite = process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE;
  process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE = "true";
  try {
    const project = {
      id: "D2505",
      name: "Dự án có đầu việc",
      workflowWorkItems: { 1: [{ key: "permit", text: "Hồ sơ pháp lý" }] },
    };
    const db = new Db({
      [APP_STATE_PATH]: state([project]),
      [`${ACTIVE_PROJECTS_COLLECTION}/${projectMarkerIdForProject("D2505")}`]: activeMarker("D2505"),
      "dlegal_projects/D2505": { id: "D2505", schemaVersion: 2, splitProjectionComplete: true, revision: 1 },
    });

    await assert.rejects(
      saveProjectsAggregate({
        db,
        actor,
        projects: [{ ...project, workflowWorkItems: {} }],
        expectedRevision: 4,
      }),
      error => error?.code === "failed-precondition" && /Schema v2|API nghiệp vụ/.test(error.message),
    );
    assert.equal(db.docs.get(APP_STATE_PATH).revision, 4,
      "Không được ghi dở aggregate legacy khi yêu cầu xóa child chưa có API chuyên biệt.");
  } finally {
    if (previousWrite === undefined) delete process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE;
    else process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE = previousWrite;
  }
});

test("dual-write aggregate chặn sớm payload vượt ngân sách transaction", async () => {
  const previousWrite = process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE;
  process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE = "true";
  try {
    const db = new Db({ [APP_STATE_PATH]: state([]) });
    const projects = Array.from({ length: 200 }, (_, index) => ({
      id: `NEW-${index + 1}`,
      name: `Dự án ${index + 1}`,
    }));

    await assert.rejects(
      saveProjectsAggregate({ db, actor: assignmentActor, projects, expectedRevision: 4 }),
      error => error?.code === "failed-precondition" && /transaction/i.test(error.message),
    );
    assert.equal(db.docs.get(APP_STATE_PATH).revision, 4,
      "Payload bị chặn không được ghi một phần vào aggregate legacy.");
  } finally {
    if (previousWrite === undefined) delete process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE;
    else process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE = previousWrite;
  }
});

test("saveProjectsAggregate chặn cut-over khi dual-write chưa bật", async () => {
  const previousWrite = process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE;
  const previousCutover = process.env.DLEGAL_PROJECT_DATA_SPLIT_CUTOVER;
  delete process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE;
  process.env.DLEGAL_PROJECT_DATA_SPLIT_CUTOVER = "true";
  try {
    const db = new Db({ [APP_STATE_PATH]: state([{ id: 1, name: "Dự án hiện tại" }]) });
    await assert.rejects(
      saveProjectsAggregate({
        db,
        actor,
        projects: [{ id: 1, name: "Dự án cập nhật" }],
        expectedRevision: 4,
      }),
      error => error?.code === "failed-precondition" && /dual-write/.test(error.message),
    );
  } finally {
    if (previousWrite === undefined) delete process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE;
    else process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE = previousWrite;
    if (previousCutover === undefined) delete process.env.DLEGAL_PROJECT_DATA_SPLIT_CUTOVER;
    else process.env.DLEGAL_PROJECT_DATA_SPLIT_CUTOVER = previousCutover;
  }
});

test("saveProjectsAggregate chặn cut-over khi chưa xác nhận readiness schema v2", async () => {
  const previousRead = process.env.DLEGAL_PROJECT_DATA_SPLIT;
  const previousWrite = process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE;
  const previousCutover = process.env.DLEGAL_PROJECT_DATA_SPLIT_CUTOVER;
  const previousReady = process.env.DLEGAL_PROJECT_DATA_SPLIT_READY;
  process.env.DLEGAL_PROJECT_DATA_SPLIT = "true";
  process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE = "true";
  process.env.DLEGAL_PROJECT_DATA_SPLIT_CUTOVER = "true";
  delete process.env.DLEGAL_PROJECT_DATA_SPLIT_READY;
  try {
    const db = new Db({ [APP_STATE_PATH]: state([{ id: 1, name: "Dự án hiện tại" }]) });
    await assert.rejects(
      saveProjectsAggregate({
        db,
        actor,
        projects: [{ id: 1, name: "Dự án cập nhật" }],
        expectedRevision: 4,
      }),
      error => error?.code === "failed-precondition" && /readiness|sẵn sàng/.test(error.message),
    );
  } finally {
    if (previousRead === undefined) delete process.env.DLEGAL_PROJECT_DATA_SPLIT;
    else process.env.DLEGAL_PROJECT_DATA_SPLIT = previousRead;
    if (previousWrite === undefined) delete process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE;
    else process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE = previousWrite;
    if (previousCutover === undefined) delete process.env.DLEGAL_PROJECT_DATA_SPLIT_CUTOVER;
    else process.env.DLEGAL_PROJECT_DATA_SPLIT_CUTOVER = previousCutover;
    if (previousReady === undefined) delete process.env.DLEGAL_PROJECT_DATA_SPLIT_READY;
    else process.env.DLEGAL_PROJECT_DATA_SPLIT_READY = previousReady;
  }
});

test("saveProjectsAggregate chặn cut-over khi dual-read chưa bật", async () => {
  const previousRead = process.env.DLEGAL_PROJECT_DATA_SPLIT;
  const previousWrite = process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE;
  const previousCutover = process.env.DLEGAL_PROJECT_DATA_SPLIT_CUTOVER;
  const previousReady = process.env.DLEGAL_PROJECT_DATA_SPLIT_READY;
  delete process.env.DLEGAL_PROJECT_DATA_SPLIT;
  process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE = "true";
  process.env.DLEGAL_PROJECT_DATA_SPLIT_CUTOVER = "true";
  process.env.DLEGAL_PROJECT_DATA_SPLIT_READY = "true";
  try {
    const db = new Db({ [APP_STATE_PATH]: state([{ id: 1, name: "Dự án hiện tại" }]) });
    await assert.rejects(
      saveProjectsAggregate({
        db,
        actor,
        projects: [{ id: 1, name: "Dự án cập nhật" }],
        expectedRevision: 4,
      }),
      error => error?.code === "failed-precondition" && /dual-read|đọc/.test(error.message),
    );
  } finally {
    if (previousRead === undefined) delete process.env.DLEGAL_PROJECT_DATA_SPLIT;
    else process.env.DLEGAL_PROJECT_DATA_SPLIT = previousRead;
    if (previousWrite === undefined) delete process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE;
    else process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE = previousWrite;
    if (previousCutover === undefined) delete process.env.DLEGAL_PROJECT_DATA_SPLIT_CUTOVER;
    else process.env.DLEGAL_PROJECT_DATA_SPLIT_CUTOVER = previousCutover;
    if (previousReady === undefined) delete process.env.DLEGAL_PROJECT_DATA_SPLIT_READY;
    else process.env.DLEGAL_PROJECT_DATA_SPLIT_READY = previousReady;
  }
});

test("saveProjectsAggregate chặn tái sử dụng mã đã có biên nhận xóa vĩnh viễn", async () => {
  const projectId = "2";
  const receiptPath = `dlegal_project_deletion_receipts/${tombstoneIdForProject(projectId)}`;
  const db = new Db({
    [APP_STATE_PATH]: state([{ id: 1, name: "Dự án đang hoạt động" }]),
    [receiptPath]: {
      schemaVersion: 1,
      projectRef: "receipt-project-ref",
      completedAt: new Date("2026-08-27T02:00:00.000Z"),
    },
  });

  await assert.rejects(
    saveProjectsAggregate({
      db,
      actor,
      projects: [
        { id: 1, name: "Dự án đang hoạt động" },
        { id: projectId, name: "Không được tái tạo" },
      ],
      expectedRevision: 4,
    }),
    error => error.code === "failed-precondition" && /xóa vĩnh viễn/.test(error.message),
  );
  assert.equal(db.docs.get(APP_STATE_PATH).projects.length, 1);
});

test("Owner/Admin lưu trữ và khôi phục dự án nguyên tử, marker phản ánh đúng trạng thái", async () => {
  const projectId = "1";
  const markerPath = `${ACTIVE_PROJECTS_COLLECTION}/${projectMarkerIdForProject(projectId)}`;
  const db = new Db({
    [APP_STATE_PATH]: state([{ id: projectId, name: "Dự án lưu trữ" }], 4),
    [markerPath]: activeMarker(projectId),
  });
  const archivedAt = new Date("2026-08-18T01:00:00.000Z");
  const archived = await archiveProject({
    db,
    actor: { uid: "admin-1", role: "admin", displayName: "Quản trị viên" },
    input: { projectId, archived: true, expectedRevision: 4, reason: "Dự án đã hoàn thành." },
    now: archivedAt,
  });
  assert.equal(archived.operation, "archive");
  assert.equal(archived.revision, 5);
  assert.equal(db.docs.get(APP_STATE_PATH).projects[0].lifecycleStatus, "archived");
  assert.equal(db.docs.get(APP_STATE_PATH).projects[0].archivedAt, archivedAt.toISOString());
  assert.equal(db.docs.has(markerPath), false);

  const restored = await archiveProject({
    db,
    actor: { uid: "admin-1", role: "admin", displayName: "Quản trị viên" },
    input: { projectId, archived: false, expectedRevision: 5, reason: "Tiếp tục theo dõi bổ sung." },
    now: new Date("2026-08-18T02:00:00.000Z"),
  });
  assert.equal(restored.operation, "restore");
  assert.equal(restored.revision, 6);
  assert.equal(db.docs.get(APP_STATE_PATH).projects[0].lifecycleStatus, "active");
  assert.equal(db.docs.has(markerPath), true);
});

test("bản archived legacy khác không chặn lưu trữ dự án active mục tiêu", async () => {
  const targetId = "D2503";
  const markerPath = `${ACTIVE_PROJECTS_COLLECTION}/${projectMarkerIdForProject(targetId)}`;
  const archivedLegacy = {
    id: "A-legacy",
    name: "Kho legacy",
    lifecycleStatus: "archived",
    workflowStepIds: [],
  };
  const db = new Db({
    [APP_STATE_PATH]: state([archivedLegacy, { id: targetId, name: "Freetex" }], 4),
    [markerPath]: activeMarker(targetId),
  });

  const archived = await archiveProject({
    db,
    actor: { uid: "admin-1", role: "admin", displayName: "Quản trị viên" },
    input: { projectId: targetId, archived: true, expectedRevision: 4, reason: "Đã hoàn thành." },
    now: new Date("2026-08-28T04:00:00.000Z"),
  });

  assert.equal(archived.operation, "archive");
  assert.deepEqual(db.docs.get(APP_STATE_PATH).projects[0], archivedLegacy);
  assert.equal(db.docs.get(APP_STATE_PATH).projects[1].lifecycleStatus, "archived");
  assert.equal(db.docs.has(markerPath), false);
});

test("Editor không được lưu trữ và save chung không thể sửa kho chỉ đọc", async () => {
  const db = new Db({ [APP_STATE_PATH]: state([{ id: 1, name: "Dự án" }], 4) });
  await assert.rejects(
    archiveProject({
      db,
      actor,
      input: { projectId: 1, archived: true, expectedRevision: 4, reason: "Đã hoàn thành." },
    }),
    error => error.code === "permission-denied",
  );
  const archivedDb = new Db({
    [APP_STATE_PATH]: state([{ id: 1, name: "Dự án", lifecycleStatus: "archived" }], 4),
  });
  await assert.rejects(
    saveProjectsAggregate({
      db: archivedDb,
      actor: assignmentActor,
      projects: [{ id: 1, name: "Không được sửa" }],
      expectedRevision: 4,
    }),
    error => error.code === "failed-precondition" && /lưu trữ/.test(error.message),
  );
});

test("tạo dự án mới không bị chặn bởi bản lưu trữ lệch cục bộ", async () => {
  const archivedProject = {
    id: 1,
    name: "Dự án đã lưu trữ",
    lifecycleStatus: "archived",
    itemComments: { 1: { 0: { text: "Bản máy chủ" } } },
  };
  const db = new Db({ [APP_STATE_PATH]: state([archivedProject], 4) });

  const created = await saveProjectsAggregate({
    db,
    actor: {
      uid: "creator-1",
      role: "viewer",
      permissions: ["workspace.access", "project.create"],
    },
    projects: [
      {
        ...archivedProject,
        itemComments: { 1: { 0: { text: "Bản cục bộ chưa đồng bộ" } } },
      },
      { id: 2, name: "Dự án mới" },
    ],
    expectedRevision: 4,
  });

  assert.equal(created.revision, 5);
  assert.deepEqual(db.docs.get(APP_STATE_PATH).projects[0], archivedProject);
  assert.equal(db.docs.get(APP_STATE_PATH).projects[1].name, "Dự án mới");
  assert.equal(
    db.docs.has(`${ACTIVE_PROJECTS_COLLECTION}/${projectMarkerIdForProject("1")}`),
    false,
    "Lưu aggregate không được tái tạo marker hoạt động cho dự án đã lưu trữ.",
  );
});

test("Owner/Admin chỉ sửa metadata archived khi khai báo đúng đích thao tác", async () => {
  const archivedProject = {
    id: "A-1",
    name: "Tên cũ",
    lifecycleStatus: "archived",
    itemComments: { 1: { 0: { text: "Lịch sử phải được bảo toàn" } } },
  };
  const markerPath = `${ACTIVE_PROJECTS_COLLECTION}/${projectMarkerIdForProject("A-1")}`;
  const db = new Db({ [APP_STATE_PATH]: state([archivedProject], 4) });

  const saved = await saveProjectsAggregate({
    db,
    actor: assignmentActor,
    projects: [{
      ...archivedProject,
      name: "Tên đã sửa",
      itemComments: { 1: { 0: { text: "Không được ghi đè qua form thông tin" } } },
    }],
    archivedProjectIds: ["A-1"],
    expectedRevision: 4,
  });
  assert.equal(saved.revision, 5);
  assert.equal(db.docs.get(APP_STATE_PATH).projects[0].name, "Tên đã sửa");
  assert.deepEqual(
    db.docs.get(APP_STATE_PATH).projects[0].itemComments,
    archivedProject.itemComments,
    "RPC sửa thông tin archived phải giữ nguyên lịch sử nghiệp vụ.",
  );
  assert.equal(db.docs.has(markerPath), false, "Sửa metadata archived không được tái tạo marker active.");

  await assert.rejects(
    saveProjectsAggregate({
      db: new Db({ [APP_STATE_PATH]: state([archivedProject], 4) }),
      actor,
      projects: [{ ...archivedProject, name: "Editor không được sửa" }],
      archivedProjectIds: ["A-1"],
      expectedRevision: 4,
    }),
    error => error.code === "permission-denied" && /Owner\/Admin/.test(error.message),
  );
});

test("sửa dự án active không bị chặn bởi bản archived chỉ khác thứ tự thuộc tính", async () => {
  const archivedProject = {
    id: "A-1",
    name: "Dự án đã lưu trữ",
    lifecycleStatus: "archived",
    logo: { storagePath: "private/projects/A-1/logo.png", url: "https://example.test/logo.png" },
  };
  const activeProject = {
    id: "D2503",
    name: "Freetex",
    logo: { storagePath: "private/projects/D2503/logo.jpg", url: "https://example.test/freetex.jpg" },
  };
  const db = new Db({ [APP_STATE_PATH]: state([archivedProject, activeProject], 4) });

  const saved = await saveProjectsAggregate({
    db,
    actor,
    projects: [
      {
        lifecycleStatus: "archived",
        logo: { url: "https://example.test/logo.png", storagePath: "private/projects/A-1/logo.png" },
        name: "Dự án đã lưu trữ",
        id: "A-1",
      },
      { ...activeProject, name: "Freetex đã cập nhật" },
    ],
    expectedRevision: 4,
  });

  assert.equal(saved.revision, 5);
  assert.deepEqual(db.docs.get(APP_STATE_PATH).projects[0], archivedProject);
  assert.equal(db.docs.get(APP_STATE_PATH).projects[1].name, "Freetex đã cập nhật");
  assert.deepEqual(db.docs.get(APP_STATE_PATH).projects[1].logo, activeProject.logo);
});

test("sửa dự án active giữ bản archived authoritative dù snapshot cục bộ đã cũ", async () => {
  const archivedProject = {
    id: "A-1",
    name: "Tên authoritative",
    lifecycleStatus: "archived",
    itemComments: { 1: { 0: { text: "Bản máy chủ" } } },
  };
  const db = new Db({
    [APP_STATE_PATH]: state([archivedProject, { id: "D2503", name: "Freetex" }], 4),
  });

  await saveProjectsAggregate({
    db,
    actor,
    projects: [
      { id: "A-1", name: "Tên cũ", lifecycleStatus: "archived" },
      { id: "D2503", name: "Freetex đã cập nhật" },
    ],
    expectedRevision: 4,
  });

  assert.deepEqual(db.docs.get(APP_STATE_PATH).projects[0], archivedProject);
  assert.equal(db.docs.get(APP_STATE_PATH).projects[1].name, "Freetex đã cập nhật");
});

test("dữ liệu workflow archived cũ bị lỗi không chặn cập nhật dự án active khác", async () => {
  const archivedProject = {
    id: "A-1",
    name: "Kho authoritative",
    lifecycleStatus: "archived",
    workflowStepIds: [1, 2],
  };
  const activeProject = { id: "D2503", name: "Freetex", workflowStepIds: [1, 2] };
  const db = new Db({ [APP_STATE_PATH]: state([archivedProject, activeProject], 4) });

  const saved = await saveProjectsAggregate({
    db,
    actor,
    projects: [
      { ...archivedProject, workflowStepIds: [] },
      { ...activeProject, name: "Freetex đã cập nhật" },
    ],
    expectedRevision: 4,
  });

  assert.equal(saved.revision, 5);
  assert.deepEqual(db.docs.get(APP_STATE_PATH).projects[0], archivedProject);
  assert.equal(db.docs.get(APP_STATE_PATH).projects[1].name, "Freetex đã cập nhật");
});

test("workflow archived legacy đã lưu trên server không chặn cập nhật dự án active", async () => {
  const archivedProject = {
    id: "A-legacy",
    name: "Kho legacy",
    lifecycleStatus: "archived",
    workflowStepIds: [],
  };
  const activeProject = { id: "D2503", name: "Freetex", workflowStepIds: [1, 2] };
  const db = new Db({ [APP_STATE_PATH]: state([archivedProject, activeProject], 4) });

  const saved = await saveProjectsAggregate({
    db,
    actor,
    projects: [archivedProject, { ...activeProject, name: "Freetex đã cập nhật" }],
    expectedRevision: 4,
  });

  assert.equal(saved.revision, 5);
  assert.deepEqual(db.docs.get(APP_STATE_PATH).projects[0], archivedProject);
  assert.equal(db.docs.get(APP_STATE_PATH).projects[1].name, "Freetex đã cập nhật");
});

test("aggregate sau khi ghép bản lưu trữ authoritative vẫn phải nằm trong giới hạn", async () => {
  const largePayload = Array.from({ length: 12 }, () => "x".repeat(19500));
  const archivedProject = {
    id: 1,
    name: "Dự án đã lưu trữ",
    lifecycleStatus: "archived",
    largePayload,
  };
  const db = new Db({ [APP_STATE_PATH]: state([archivedProject], 4) });

  await assert.rejects(
    saveProjectsAggregate({
      db,
      actor: {
        uid: "creator-1",
        role: "viewer",
        permissions: ["workspace.access", "project.create"],
      },
      projects: [
        { id: 1, name: "Bản cục bộ nhỏ", lifecycleStatus: "archived" },
        { id: 2, name: "Dự án mới", largePayload },
      ],
      expectedRevision: 4,
    }),
    error => error.code === "payload-too-large",
  );
  assert.equal(db.docs.get(APP_STATE_PATH).revision, 4);
  assert.deepEqual(db.docs.get(APP_STATE_PATH).projects, [archivedProject]);
});

test("quyền tạo và quyền cập nhật dự án hoạt động độc lập", async () => {
  const createOnlyActor = {
    uid: "creator-1",
    role: "viewer",
    permissions: ["workspace.access", "project.create"],
  };
  const createDb = new Db({ [APP_STATE_PATH]: state([{ id: 1, name: "Giữ nguyên" }]) });
  const created = await saveProjectsAggregate({
    db: createDb,
    actor: createOnlyActor,
    projects: [{ id: 1, name: "Giữ nguyên" }, { id: 2, name: "Dự án mới" }],
    expectedRevision: 4,
  });
  assert.equal(created.revision, 5);

  const updateOnlyActor = {
    uid: "updater-1",
    role: "viewer",
    permissions: ["workspace.access", "project.update"],
  };
  const updateDb = new Db({ [APP_STATE_PATH]: state([{ id: 1, name: "Dự án cũ" }]) });
  const updated = await saveProjectsAggregate({
    db: updateDb,
    actor: updateOnlyActor,
    projects: [{ id: 1, name: "Dự án đã sửa" }],
    expectedRevision: 4,
  });
  assert.equal(updated.revision, 5);

  await assert.rejects(
    saveProjectsAggregate({
      db: new Db({ [APP_STATE_PATH]: state([{ id: 1, name: "Dự án cũ" }]) }),
      actor: createOnlyActor,
      projects: [{ id: 1, name: "Không được sửa" }],
      expectedRevision: 4,
    }),
    error => error.code === "permission-denied" && /cập nhật dự án/.test(error.message),
  );
  await assert.rejects(
    saveProjectsAggregate({
      db: new Db({ [APP_STATE_PATH]: state([{ id: 1, name: "Dự án cũ" }]) }),
      actor: updateOnlyActor,
      projects: [{ id: 1, name: "Dự án cũ" }, { id: 2, name: "Không được tạo" }],
      expectedRevision: 4,
    }),
    error => error.code === "permission-denied" && /tạo dự án/.test(error.message),
  );
});

test("project editor grant only permits changes to the assigned project", async () => {
  const grantedActor = { uid: "grant-editor-1", role: "viewer", permissions: ["workspace.access"] };
  const db = new Db({
    [APP_STATE_PATH]: state([{ id: 1, name: "Project one" }, { id: 2, name: "Project two" }]),
    [`dlegal_project_access/${projectAccessId("1", grantedActor.uid)}`]: {
      id: projectAccessId("1", grantedActor.uid), projectId: "1", uid: grantedActor.uid, role: "editor", revision: 1,
    },
  });
  const saved = await saveProjectsAggregate({
    db,
    actor: grantedActor,
    projects: [{ id: 1, name: "Project one updated" }, { id: 2, name: "Project two" }],
    expectedRevision: 4,
  });
  assert.equal(saved.revision, 5);

  await assert.rejects(
    saveProjectsAggregate({
      db,
      actor: grantedActor,
      projects: [{ id: 1, name: "Project one updated" }, { id: 2, name: "Project two changed" }],
      expectedRevision: 5,
    }),
    error => error.code === "permission-denied",
  );
});

test("project moderator inherits project update only for its assigned project", async () => {
  const grantedActor = { uid: "grant-moderator-1", role: "viewer", permissions: ["workspace.access"] };
  const db = new Db({
    [APP_STATE_PATH]: state([{ id: 1, name: "Project one" }, { id: 2, name: "Project two" }]),
    [`dlegal_project_access/${projectAccessId("1", grantedActor.uid)}`]: {
      id: projectAccessId("1", grantedActor.uid), projectId: "1", uid: grantedActor.uid, role: "moderator", revision: 1,
    },
  });

  const saved = await saveProjectsAggregate({
    db,
    actor: grantedActor,
    projects: [{ id: 1, name: "Project one coordinated" }, { id: 2, name: "Project two" }],
    expectedRevision: 4,
  });
  assert.equal(saved.revision, 5);
  await assert.rejects(
    saveProjectsAggregate({
      db,
      actor: grantedActor,
      projects: [{ id: 1, name: "Project one coordinated" }, { id: 2, name: "Project two changed" }],
      expectedRevision: 5,
    }),
    error => error.code === "permission-denied",
  );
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

test("tự bổ sung marker hoạt động còn thiếu cho dự án cũ trước khi giao đầu việc", async () => {
  const db = new Db({ [APP_STATE_PATH]: state([{ id: "D2503", name: "Dự án cũ" }], 8) });
  const result = await ensureActiveProjectMarker({
    db,
    actor: assignmentActor,
    projectId: "D2503",
    now: new Date("2026-08-04T10:00:00.000Z"),
  });
  assert.deepEqual(result, { ok: true, created: true, projectId: "D2503" });
  assert.deepEqual(db.docs.get(
    `${ACTIVE_PROJECTS_COLLECTION}/${projectMarkerIdForProject("D2503")}`,
  ), {
    schemaVersion: 1,
    id: "active_RDI1MDM",
    projectId: "D2503",
    status: "active",
    activatedAt: new Date("2026-08-04T10:00:00.000Z"),
    activatedBy: "owner-1",
    sourceStateRevision: 8,
  });
});

test("không tạo marker cho dự án không còn trong danh sách hoạt động", async () => {
  const db = new Db({ [APP_STATE_PATH]: state([{ id: "D2503" }], 8) });
  await assert.rejects(
    ensureActiveProjectMarker({ db, actor: assignmentActor, projectId: "D9999" }),
    error => error.code === "not-found" && /không còn tồn tại/.test(error.message),
  );
});

test("không tạo marker cho dự án đã lưu trữ", async () => {
  const projectId = "D2503";
  const markerPath = `${ACTIVE_PROJECTS_COLLECTION}/${projectMarkerIdForProject(projectId)}`;
  const db = new Db({
    [APP_STATE_PATH]: state([{ id: projectId, lifecycleStatus: "archived" }], 8),
  });

  await assert.rejects(
    ensureActiveProjectMarker({ db, actor: assignmentActor, projectId }),
    error => error.code === "failed-precondition" && /lưu trữ/.test(error.message),
  );
  assert.equal(db.docs.has(markerPath), false);
});

test("không cho tạo mới dự án ở trạng thái archived qua save chung", async () => {
  const db = new Db({ [APP_STATE_PATH]: state([{ id: "D2503", name: "Đang hoạt động" }], 4) });

  await assert.rejects(
    saveProjectsAggregate({
      db,
      actor: assignmentActor,
      projects: [
        { id: "D2503", name: "Đang hoạt động" },
        { id: "A-2", name: "Không hợp lệ", lifecycleStatus: "archived" },
      ],
      expectedRevision: 4,
    }),
    error => error.code === "failed-precondition" && /trạng thái hoạt động/.test(error.message),
  );
  assert.equal(db.docs.get(APP_STATE_PATH).revision, 4);
});

test("khôi phục từ chối marker active hiện hữu nhưng không hợp lệ", async () => {
  const projectId = "A-1";
  const markerPath = `${ACTIVE_PROJECTS_COLLECTION}/${projectMarkerIdForProject(projectId)}`;
  const db = new Db({
    [APP_STATE_PATH]: state([{ id: projectId, name: "Kho", lifecycleStatus: "archived" }], 4),
    [markerPath]: { projectId: "sai-id", status: "active" },
  });

  await assert.rejects(
    archiveProject({
      db,
      actor: assignmentActor,
      input: { projectId, archived: false, expectedRevision: 4, reason: "Khôi phục để tiếp tục." },
    }),
    error => error.code === "failed-precondition" && /Marker/.test(error.message),
  );
  assert.equal(db.docs.get(APP_STATE_PATH).revision, 4);
});

test("khôi phục từ chối marker chỉ có projectId/status nhưng thiếu schema tin cậy", async () => {
  const projectId = "A-1";
  const markerPath = `${ACTIVE_PROJECTS_COLLECTION}/${projectMarkerIdForProject(projectId)}`;
  const db = new Db({
    [APP_STATE_PATH]: state([{ id: projectId, name: "Kho", lifecycleStatus: "archived" }], 4),
    [markerPath]: { projectId, status: "active" },
  });

  await assert.rejects(
    archiveProject({
      db,
      actor: assignmentActor,
      input: { projectId, archived: false, expectedRevision: 4, reason: "Khôi phục để tiếp tục." },
    }),
    error => error.code === "failed-precondition" && /Marker/.test(error.message),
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

test("lộ trình dự án mặc định đủ 8 bước và chấp nhận danh sách rút gọn", () => {
  assert.deepEqual(normalizeProjectWorkflowStepIds(undefined), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual(normalizeProjectWorkflowStepIds([8, 1, 3]), [1, 3, 8]);
  assert.deepEqual(
    normalizeProjects([{ id: 1, name: "Dự án cải tạo", workflowStepIds: [1, 5, 8] }]).projects[0].workflowStepIds,
    [1, 5, 8],
  );
  assert.deepEqual(
    normalizeProjects([{ id: 2, name: "Dự án cũ" }]).projects[0].workflowStepIds,
    [1, 2, 3, 4, 5, 6, 7, 8],
  );
});

test("lộ trình dự án giữ thủ tục bổ sung do mẫu tiến độ khởi tạo", () => {
  const customWorkflowSteps = {
    10: { title: "Thỏa thuận cấp điện cho dự án" },
  };
  assert.deepEqual(
    normalizeProjectWorkflowStepIds([1, 2, 10], customWorkflowSteps),
    [1, 2, 10],
  );
  const project = normalizeProjects([{
    id: 9,
    name: "Dự án có thủ tục bổ sung",
    workflowStepIds: [1, 2, 10],
    customWorkflowSteps,
  }]).projects[0];
  assert.deepEqual(project.workflowStepIds, [1, 2, 10]);
  assert.equal(project.customWorkflowSteps[10].title, "Thỏa thuận cấp điện cho dự án");
  assert.throws(
    () => normalizeProjects([{ id: 11, workflowStepIds: [1, 10] }]),
    /không hợp lệ/,
    "Mã thủ tục bổ sung không kèm định nghĩa phải bị chặn ở backend.",
  );
  assert.throws(
    () => normalizeProjects([{
      id: 12,
      workflowStepIds: [1, 9],
      customWorkflowSteps: { 9: { title: "Không được đụng checklist thi công cũ" } },
    }]),
    /Mã thủ tục bổ sung không hợp lệ/,
    "Mã 9 phải được giữ lại cho checklist thi công lịch sử.",
  );
});

test("lộ trình dự án chặn danh sách rỗng, bước lạ và bước trùng", () => {
  assert.throws(() => normalizeProjectWorkflowStepIds([]), /từ 1 đến/);
  assert.throws(() => normalizeProjectWorkflowStepIds([1, 9]), /không hợp lệ/, "Mã 9 đã được giữ cho checklist thi công cũ.");
  assert.throws(() => normalizeProjectWorkflowStepIds([1, 1]), /bị trùng/);
});

test("save chung không cho project.update sửa dữ liệu lịch hoặc giả chấp nhận đề xuất", async () => {
  const previous = {
    id: 1,
    name: "Dự án có đề xuất",
    schedule: { proposals: [draftScheduleProposal()] },
  };
  const forged = JSON.parse(JSON.stringify(previous));
  forged.schedule.proposals[0].status = "accepted";
  forged.schedule.proposals[0].confirmed = true;
  forged.schedule.proposals[0].acceptedSchedule = forged.schedule.proposals[0].proposedSchedule;

  await assert.rejects(
    saveProjectsAggregate({
      db: new Db({ [APP_STATE_PATH]: state([previous]) }),
      actor: { uid: "editor-1", role: "editor", permissions: ["workspace.access", "project.update"] },
      projects: [forged],
      expectedRevision: 4,
    }),
    error => error.code === "permission-denied" && /kế hoạch tiến độ/.test(error.message),
  );
  await assert.rejects(
    saveProjectsAggregate({
      db: new Db({ [APP_STATE_PATH]: state([previous]) }),
      actor: scheduleActor,
      projects: [forged],
      expectedRevision: 4,
    }),
    error => error.code === "failed-precondition" && /xác nhận chuyên biệt/.test(error.message),
  );
});

test("chấp nhận đề xuất tiến độ chạy nguyên tử, cần schedule.manage và lý do hợp lệ", async () => {
  const db = new Db({
    [APP_STATE_PATH]: state([{
      id: 1,
      name: "Dự án có đề xuất",
      schedule: { proposals: [draftScheduleProposal()] },
    }]),
    [templateRevisionPath]: templateRevision,
  });
  const now = Timestamp.fromDate(new Date("2026-08-10T09:00:00.000Z"));
  const result = await acceptProjectScheduleProposal({
    db,
    actor: scheduleActor,
    projectId: 1,
    proposalId: "template_1",
    expectedRevision: 4,
    reason: "Chấp nhận lịch sau khi rà soát phạm vi thực hiện.",
    now,
  });
  assert.equal(result.revision, 5);
  assert.equal(result.plan, null, "Áp dụng khung mẫu chưa được tự động tạo Baseline");
  assert.deepEqual(result.project.schedule.planVersions || [], [], "Chỉ thao tác xác nhận riêng mới được tạo Baseline/Revision");
  assert.equal(result.project.schedule.proposals[0].status, "accepted");
  assert.equal(result.project.schedule.proposals[0].confirmedBy, "schedule-1");
  assert.equal(result.project.startDates["1"], "2026-01-05");
  assert.equal(result.project.schedule.selectedTemplateRevision, 4, "Revision mẫu đã chọn phải được lưu riêng theo dự án");
  assert.equal(result.project.schedule.template.revision, 4, "Snapshot nguồn áp dụng phải giữ đúng Revision đã chọn");
  assert.equal(db.docs.get(APP_STATE_PATH).revision, 5);
  const canonicalSchedule = db.docs.get(`dlegal_project_schedules/${projectMarkerIdForProject("1")}`);
  assert.equal(canonicalSchedule.scheduleRevision, 1, "Chấp nhận đề xuất phải tạo revision lịch canonical để lần hydrate sau không khôi phục ngày cũ");
  assert.equal(canonicalSchedule.stepSchedules["1"].plannedStartDate, "2026-01-05");
  assert.equal(canonicalSchedule.stepSchedules["2"].plannedDeadlineDate, "2026-01-07");

  const forgedProposal = draftScheduleProposal("template_forged");
  forgedProposal.proposedSchedule.tasks[1].durationWorkingDays = 9;
  forgedProposal.proposedSchedule.tasks[1].plannedFinish = "2026-01-15";
  forgedProposal.proposedSchedule.projectFinish = "2026-01-15";
  await assert.rejects(
    acceptProjectScheduleProposal({
      db: new Db({
        [APP_STATE_PATH]: state([{ id: "forged", schedule: { proposals: [forgedProposal] } }]),
        [templateRevisionPath]: templateRevision,
      }),
      actor: scheduleActor,
      projectId: "forged",
      proposalId: forgedProposal.id,
      expectedRevision: 4,
      reason: "Không được giả mạo nguồn Revision mẫu.",
      now,
    }),
    error => error.code === "failed-precondition" && /không khớp Revision mẫu/.test(error.message),
  );

  await assert.rejects(
    acceptProjectScheduleProposal({
      db,
      actor: { uid: "editor-2", role: "editor", permissions: ["workspace.access", "project.update"] },
      projectId: 1,
      proposalId: "template_1",
      expectedRevision: 5,
      reason: "Lý do hợp lệ nhưng không có quyền lịch.",
    }),
    error => error.code === "permission-denied",
  );
  await assert.rejects(
    acceptProjectScheduleProposal({
      db,
      actor: scheduleActor,
      projectId: 1,
      proposalId: "template_1",
      expectedRevision: 5,
      reason: "ngắn",
    }),
    error => error.code === "invalid-argument",
  );
});

test("áp dụng mẫu tiến độ chỉ làm dữ liệu khởi tạo và cho phép giữ lịch thủ công", async () => {
  const proposal = draftScheduleProposal("template_seed_custom");
  proposal.template.seedOnly = true;
  proposal.proposedSchedule = {
    projectStart: "2026-01-05",
    projectFinish: "2026-01-09",
    projectDurationWorkingDays: 5,
    tasks: [
      {
        ...proposal.proposedSchedule.tasks[0],
        plannedFinish: "2026-01-07",
        durationWorkingDays: 3,
      },
      {
        ...proposal.proposedSchedule.tasks[1],
        plannedStart: "2026-01-08",
        plannedFinish: "2026-01-09",
      },
    ],
  };
  const result = await acceptProjectScheduleProposal({
    db: new Db({
      [APP_STATE_PATH]: state([{ id: "seed-custom", schedule: { proposals: [proposal] } }]),
      [templateRevisionPath]: templateRevision,
    }),
    actor: scheduleActor,
    projectId: "seed-custom",
    proposalId: proposal.id,
    expectedRevision: 4,
    reason: "Áp dụng mẫu làm khung ban đầu, giữ lịch đã điều chỉnh.",
    now: Timestamp.fromDate(new Date("2026-08-10T09:00:00.000Z")),
  });
  assert.equal(result.project.startDates["1"], "2026-01-05");
  assert.equal(result.project.deadlines["1"], "2026-01-07", "Lịch thủ công của mốc phải được giữ sau khi áp dụng mẫu");
  assert.equal(result.project.stepDurations["1"], 3, "Thời lượng thủ công không được bị khóa về mẫu");
  assert.equal(result.project.deadlines["2"], "2026-01-09");
});

test("save chung không thể sửa hoặc xóa Baseline dù có quyền schedule.manage", async () => {
  const baseline = {
    id: "1_v0", kind: "baseline", version: 0, name: "Kế hoạch gốc",
    tasks: [{ id: "1", plannedStart: "2026-01-05", plannedFinish: "2026-01-05", durationWorkingDays: 1 }],
  };
  const previous = { id: 1, name: "Dự án", schedule: { planVersions: [baseline] } };
  const forged = JSON.parse(JSON.stringify(previous));
  forged.schedule.planVersions[0].tasks[0].plannedStart = "2026-02-01";

  await assert.rejects(
    saveProjectsAggregate({
      db: new Db({ [APP_STATE_PATH]: state([previous]) }),
      actor: scheduleActor,
      projects: [forged],
      expectedRevision: 4,
    }),
    error => error.code === "failed-precondition" && /Baseline\/Revision/.test(error.message),
  );
});

test("lần lưu đầu xác lập Baseline bất biến, các lần sau tự sinh R1 và giữ tên tùy chỉnh", async () => {
  const projectId = "baseline-1";
  const db = new Db({
    [APP_STATE_PATH]: state([{
      id: projectId,
      name: "Dự án Baseline",
      workflowStepIds: [1, 2],
      startDates: { 1: "2026-01-05", 2: "2026-01-06" },
      deadlines: { 1: "2026-01-05", 2: "2026-01-07" },
      stepDurations: { 1: 1, 2: 2 },
      schedule: {
        template: { id: "default", revision: 3, name: "Khung mẫu" },
        tasks: {
          1: { plannedStart: "2026-01-05", plannedFinish: "2026-01-05", durationWorkingDays: 1, dependencies: [] },
          2: { plannedStart: "2026-01-06", plannedFinish: "2026-01-07", durationWorkingDays: 2, dependencies: [{ predecessorId: "1", type: "FS", lagWorkingDays: 0 }] },
        },
        planVersions: [],
      },
    }]),
  });

  const baseline = await saveProjectScheduleVersion({
    db, actor: scheduleActor, projectId, expectedRevision: 4,
    kind: "baseline", revisionName: "", directChangeCount: 2,
    now: Timestamp.fromDate(new Date("2026-08-25T09:00:00.000Z")),
  });
  assert.equal(baseline.plan.kind, "baseline");
  assert.equal(baseline.plan.name, "Kế hoạch gốc");
  assert.equal(baseline.plan.version, 0);

  const storedAfterBaseline = db.docs.get(APP_STATE_PATH).projects[0];
  storedAfterBaseline.startDates[2] = "2026-01-12";
  storedAfterBaseline.deadlines[2] = "2026-01-13";
  storedAfterBaseline.schedule.tasks[2].plannedStart = "2026-01-12";
  storedAfterBaseline.schedule.tasks[2].plannedFinish = "2026-01-13";

  const revision = await saveProjectScheduleVersion({
    db, actor: scheduleActor, projectId, expectedRevision: 5,
    kind: "revision", revisionName: "IRC Milestone", directChangeCount: 1,
    now: new Date("2026-08-25T10:00:00.000Z"),
  });
  assert.equal(revision.plan.kind, "revision");
  assert.equal(revision.plan.version, 1);
  assert.equal(revision.plan.name, "R1 - IRC Milestone");
  assert.equal(revision.plan.revisionName, "IRC Milestone");
  assert.equal(revision.plan.changedMilestoneCount, 1);
  assert.equal(revision.plan.affectedMilestoneCount, 1);

  const reloadedPlans = db.docs.get(APP_STATE_PATH).projects[0].schedule.planVersions;
  assert.equal(reloadedPlans.length, 2, "Baseline và R1 phải tồn tại sau khi tải lại dữ liệu");
  assert.equal(reloadedPlans[0].tasks.find(task => task.id === "2").plannedStart, "2026-01-06", "Baseline không được bị ghi đè bởi R1");
  assert.equal(reloadedPlans[1].tasks.find(task => task.id === "2").plannedStart, "2026-01-12");

  await assert.rejects(
    saveProjectScheduleVersion({
      db, actor: scheduleActor, projectId, expectedRevision: 6,
      kind: "revision", revisionName: "Không có thay đổi", directChangeCount: 1,
    }),
    error => error.code === "failed-precondition" && /không có thay đổi/i.test(error.message),
    "Không được tạo Revision trùng khi lịch hiện tại giống phiên bản đã chốt gần nhất",
  );
});

test("lưu Revision chuẩn hóa ngày hiển thị cũ dạng dd/MM/yyyy về ISO", async () => {
  const projectId = "legacy-display-dates";
  const project = {
    id: projectId,
    workflowStepIds: [1, 2],
    startDates: { 1: "01/06/2026", 2: "02/06/2026" },
    deadlines: { 1: "01/06/2026", 2: "03/06/2026" },
    stepDurations: { 1: 1, 2: 2 },
    schedule: {
      tasks: {
        1: { plannedStart: "01/06/2026", plannedFinish: "01/06/2026", durationWorkingDays: 1, dependencies: [] },
        2: { plannedStart: "02/06/2026", plannedFinish: "03/06/2026", durationWorkingDays: 2, dependencies: [] },
      },
      planVersions: [],
    },
  };
  const db = new Db({ [APP_STATE_PATH]: state([project]) });

  const result = await saveProjectScheduleVersion({
    db, actor: scheduleActor, projectId, expectedRevision: 4, kind: "baseline",
  });

  assert.equal(result.plan.tasks[0].plannedStart, "2026-06-01");
  assert.equal(result.plan.tasks[1].plannedFinish, "2026-06-03");
});

test("lưu Kế hoạch gốc từ một thủ tục đã lập lịch khi các bước khác chưa có lịch", async () => {
  const projectId = "partial-schedule";
  const db = new Db({ [APP_STATE_PATH]: state([{
    id: projectId,
    workflowStepIds: [1, 2],
    startDates: { 1: "01/06/2026" },
    deadlines: { 1: "01/06/2026" },
    stepDurations: { 1: 1 },
    schedule: {
      tasks: {
        1: { plannedStart: "01/06/2026", plannedFinish: "01/06/2026", durationWorkingDays: 1, dependencies: [] },
      },
      planVersions: [],
    },
  }]) });

  const result = await saveProjectScheduleVersion({
    db, actor: scheduleActor, projectId, expectedRevision: 4, kind: "baseline",
  });

  assert.equal(result.plan.tasks.length, 1);
  assert.equal(result.plan.tasks[0].id, "1");
  assert.equal(result.plan.tasks[0].plannedStart, "2026-06-01");
  assert.equal(result.plan.projectFinish, "2026-06-01");
});

test("lưu Kế hoạch gốc chuẩn hóa dữ liệu lịch cũ dạng ISO có thời gian", async () => {
  const projectId = "legacy-iso-timestamps";
  const db = new Db({ [APP_STATE_PATH]: state([{
    id: projectId,
    workflowStepIds: [1],
    startDates: { 1: "2026-06-01T00:00:00.000Z" },
    deadlines: { 1: "2026-06-22T00:00:00.000Z" },
    stepDurations: { 1: 16 },
    schedule: {
      projectStartDate: "2026-06-01T00:00:00.000Z",
      projectEndDate: "2026-06-22T00:00:00.000Z",
      tasks: {
        1: {
          plannedStart: "2026-06-01T00:00:00.000Z",
          plannedFinish: "2026-06-22T00:00:00.000Z",
          durationWorkingDays: 16,
          dependencies: [],
        },
      },
      planVersions: [],
    },
  }]) });

  const result = await saveProjectScheduleVersion({
    db, actor: scheduleActor, projectId, expectedRevision: 4, kind: "baseline",
  });

  assert.equal(result.plan.tasks[0].plannedStart, "2026-06-01");
  assert.equal(result.plan.tasks[0].plannedFinish, "2026-06-22");
  assert.equal(result.plan.projectStart, "2026-06-01");
  assert.equal(result.plan.projectFinish, "2026-06-22");
});

test("bỏ qua thủ tục còn thiếu ngày khi tạo Kế hoạch gốc từ lịch từng bước", async () => {
  const projectId = "partial-missing-date";
  const db = new Db({ [APP_STATE_PATH]: state([{
    id: projectId,
    workflowStepIds: [1, 2],
    startDates: { 1: "01/06/2026" },
    deadlines: { 1: "22/06/2026" },
    stepDurations: { 1: 16, 2: 45 },
    schedule: {
      tasks: {
        1: { plannedStart: "01/06/2026", plannedFinish: "22/06/2026", durationWorkingDays: 16, dependencies: [] },
      },
      planVersions: [],
    },
  }]) });

  const result = await saveProjectScheduleVersion({
    db, actor: scheduleActor, projectId, expectedRevision: 4, kind: "baseline",
  });

  assert.deepEqual(result.plan.tasks.map(task => task.id), ["1"]);
  assert.equal(result.plan.tasks[0].plannedStart, "2026-06-01");
  assert.equal(result.plan.tasks[0].plannedFinish, "2026-06-22");
});

test("báo rõ thủ tục khi ngày lịch đã lập bị sai định dạng", async () => {
  const projectId = "invalid-schedule-date";
  const db = new Db({ [APP_STATE_PATH]: state([{
    id: projectId,
    workflowStepIds: [1],
    startDates: { 1: "sai-ngay" },
    deadlines: { 1: "22/06/2026" },
    stepDurations: { 1: 16 },
    schedule: {
      tasks: {
        1: {
          name: "Giấy tờ pháp lý của Chủ đầu tư",
          plannedStart: "sai-ngay",
          plannedFinish: "22/06/2026",
          durationWorkingDays: 16,
          dependencies: [],
        },
      },
      planVersions: [],
    },
  }]) });

  await assert.rejects(
    saveProjectScheduleVersion({
      db, actor: scheduleActor, projectId, expectedRevision: 4, kind: "baseline",
    }),
    error => error.code === "invalid-argument"
      && error.message.includes("Ngày bắt đầu của Giấy tờ pháp lý của Chủ đầu tư"),
  );
});

test("chấp nhận đề xuất lịch cũ chuẩn hóa ngày hiển thị về ISO", async () => {
  const proposal = draftScheduleProposal("legacy-display-proposal");
  proposal.proposedSchedule.projectStart = "05/01/2026";
  proposal.proposedSchedule.projectFinish = "07/01/2026";
  proposal.proposedSchedule.tasks.forEach(task => {
    const [year, month, day] = task.plannedStart.split("-");
    task.plannedStart = `${day}/${month}/${year}`;
    const [finishYear, finishMonth, finishDay] = task.plannedFinish.split("-");
    task.plannedFinish = `${finishDay}/${finishMonth}/${finishYear}`;
  });
  const result = await acceptProjectScheduleProposal({
    db: new Db({
      [APP_STATE_PATH]: state([{ id: "legacy-proposal", schedule: { proposals: [proposal] } }]),
      [templateRevisionPath]: templateRevision,
    }),
    actor: scheduleActor,
    projectId: "legacy-proposal",
    proposalId: proposal.id,
    expectedRevision: 4,
    reason: "Chấp nhận đề xuất lịch từ dữ liệu đã lưu trước đây.",
  });

  assert.equal(result.project.startDates["1"], "2026-01-05");
  assert.equal(result.project.schedule.proposals[0].proposedSchedule.tasks[1].plannedFinish, "2026-01-07");
});

test("không thể tạo Revision trước Baseline hoặc xác lập Baseline lần hai", async () => {
  const project = {
    id: "baseline-guard", workflowStepIds: [1],
    startDates: { 1: "2026-01-05" }, deadlines: { 1: "2026-01-05" }, stepDurations: { 1: 1 },
    schedule: { tasks: { 1: { plannedStart: "2026-01-05", plannedFinish: "2026-01-05", durationWorkingDays: 1, dependencies: [] } }, planVersions: [] },
  };
  const db = new Db({ [APP_STATE_PATH]: state([project]) });
  await assert.rejects(
    saveProjectScheduleVersion({ db, actor: scheduleActor, projectId: project.id, expectedRevision: 4, kind: "revision", revisionName: "Sai" }),
    error => error.code === "failed-precondition" && /Kế hoạch gốc/.test(error.message),
  );
  await saveProjectScheduleVersion({ db, actor: scheduleActor, projectId: project.id, expectedRevision: 4, kind: "baseline" });
  await assert.rejects(
    saveProjectScheduleVersion({ db, actor: scheduleActor, projectId: project.id, expectedRevision: 5, kind: "baseline" }),
    error => error.code === "failed-precondition" && /đã được xác lập/.test(error.message),
  );
});

test("Revision mới có thể được chọn làm Kế hoạch gốc hiện hành mà không xóa lịch sử", async () => {
  const projectId = "rebaseline-1";
  const project = {
    id: projectId,
    workflowStepIds: [1],
    startDates: { 1: "2026-01-05" },
    deadlines: { 1: "2026-01-09" },
    stepDurations: { 1: 5 },
    schedule: { tasks: { 1: { plannedStart: "2026-01-05", plannedFinish: "2026-01-09", durationWorkingDays: 5, dependencies: [] } }, planVersions: [] },
  };
  const db = new Db({ [APP_STATE_PATH]: state([project], 4) });
  const initial = await saveProjectScheduleVersion({
    db, actor: scheduleActor, projectId, expectedRevision: 4, kind: "baseline",
  });
  const stored = db.docs.get(APP_STATE_PATH).projects[0];
  stored.startDates[1] = "2026-01-12";
  stored.deadlines[1] = "2026-01-16";
  stored.schedule.tasks[1].plannedStart = "2026-01-12";
  stored.schedule.tasks[1].plannedFinish = "2026-01-16";

  const rebased = await saveProjectScheduleVersion({
    db,
    actor: scheduleActor,
    projectId,
    expectedRevision: 5,
    kind: "revision",
    revisionName: "Kế hoạch ban đầu cập nhật",
    setAsBaseline: true,
    directChangeCount: 1,
  });

  assert.equal(rebased.plan.version, 1);
  assert.equal(rebased.plan.kind, "revision");
  assert.equal(rebased.plan.setAsBaseline, true);
  assert.equal(rebased.project.schedule.planVersions.length, 2, "Baseline cũ phải được giữ trong lịch sử.");
  assert.equal(rebased.project.schedule.baselinePlanId, rebased.plan.id, "Revision được chọn phải trở thành Baseline hiện hành.");
  assert.equal(rebased.project.schedule.activePlanId, rebased.plan.id);
  assert.equal(initial.plan.id === rebased.plan.id, false, "Không được ghi đè bản Kế hoạch gốc trước đó.");
});

test("khung mẫu cũ kèm điều chỉnh cũ vẫn chưa được coi là Baseline", async () => {
  const project = {
    id: "legacy-frame",
    workflowStepIds: [1],
    startDates: { 1: "2026-01-05" }, deadlines: { 1: "2026-01-05" }, stepDurations: { 1: 1 },
    schedule: {
      tasks: { 1: { plannedStart: "2026-01-05", plannedFinish: "2026-01-05", durationWorkingDays: 1, dependencies: [] } },
      planVersions: [
        { id: "initial", version: 0, createdBy: "Hệ thống", reason: "Áp dụng Mẫu tiến độ mặc định." },
        { id: "legacy-v1", version: 1, name: "Điều chỉnh lần 1", tasks: [] },
      ],
    },
  };
  const db = new Db({ [APP_STATE_PATH]: state([project]) });
  await assert.rejects(
    saveProjectScheduleVersion({ db, actor: scheduleActor, projectId: project.id, expectedRevision: 4, kind: "revision" }),
    error => error.code === "failed-precondition" && /Kế hoạch gốc/.test(error.message),
  );
  const baseline = await saveProjectScheduleVersion({
    db, actor: scheduleActor, projectId: project.id, expectedRevision: 4, kind: "baseline",
  });
  assert.equal(baseline.plan.kind, "baseline");
  assert.equal(baseline.project.schedule.planVersions.length, 1, "Khung mẫu và điều chỉnh cũ không được giữ như Baseline đã xác nhận");
});

test("thay đổi chỉ ở deadline đầu việc vẫn tạo Revision và sống sau reload", async () => {
  const projectId = "work-item-only";
  const markerId = projectMarkerIdForProject(projectId);
  const project = {
    id: projectId,
    workflowStepIds: [1],
    startDates: { 1: "2026-01-05" }, deadlines: { 1: "2026-01-09" }, stepDurations: { 1: 5 },
    schedule: {
      tasks: { 1: { plannedStart: "2026-01-05", plannedFinish: "2026-01-09", durationWorkingDays: 5, dependencies: [] } },
      planVersions: [],
    },
  };
  const db = new Db({
    [APP_STATE_PATH]: state([project]),
    [`dlegal_project_schedules/${markerId}`]: {
      schemaVersion: 1, id: markerId, projectId, projectMarkerId: markerId, scheduleRevision: 1,
      stepSchedules: { 1: { stepId: 1, plannedStartDate: "2026-01-05", plannedDurationWorkingDays: 5, plannedDeadlineDate: "2026-01-09" } },
      workItemTargets: {
        item_1: { workItemId: "item_1", stepId: 1, scheduleMode: "fixed", plannedStartDate: "2026-01-05", plannedDurationWorkingDays: 3, plannedDeadlineDate: "2026-01-07" },
      },
    },
  });
  await saveProjectScheduleVersion({ db, actor: scheduleActor, projectId, expectedRevision: 4, kind: "baseline" });
  db.docs.get(`dlegal_project_schedules/${markerId}`).workItemTargets.item_1.plannedDurationWorkingDays = 4;
  db.docs.get(`dlegal_project_schedules/${markerId}`).workItemTargets.item_1.plannedDeadlineDate = "2026-01-08";
  const revision = await saveProjectScheduleVersion({
    db, actor: scheduleActor, projectId, expectedRevision: 5, kind: "revision", revisionName: "Cập nhật đầu việc", directChangeCount: 1,
  });
  assert.equal(revision.plan.version, 1);
  assert.equal(revision.plan.affectedMilestoneCount, 1);
  assert.equal(revision.plan.workItemTargets[0].plannedDeadlineDate, "2026-01-08");
  assert.equal(db.docs.get(APP_STATE_PATH).projects[0].schedule.planVersions[1].workItemTargets[0].plannedDeadlineDate, "2026-01-08");
});

test("quyền quản lý lịch theo dự án được áp dụng khi chấp nhận đề xuất", async () => {
  const project = {
    id: 1,
    name: "Dự án có đề xuất",
    schedule: { proposals: [draftScheduleProposal()] },
  };
  const actor = {
    uid: "project-scheduler-1",
    role: "viewer",
    permissions: ["workspace.access"],
    displayName: "Điều phối lịch dự án",
  };
  const db = new Db({
    [APP_STATE_PATH]: state([project]),
    [`dlegal_project_access/${projectAccessId("1", actor.uid)}`]: {
      id: projectAccessId("1", actor.uid), projectId: "1", uid: actor.uid, role: "moderator", revision: 1,
    },
    "dlegal_role_policies/moderator": {
      schemaVersion: 1,
      role: "moderator",
      permissions: ["workspace.access", "schedule.manage"],
      revision: 1,
      updatedBy: "owner-1",
      reason: "Điều phối dự án được chấp nhận lịch.",
    },
    [templateRevisionPath]: templateRevision,
  });

  const result = await acceptProjectScheduleProposal({
    db,
    actor,
    projectId: 1,
    proposalId: "template_1",
    expectedRevision: 4,
    reason: "Chấp nhận lịch trong phạm vi dự án đã được giao.",
  });

  assert.equal(result.revision, 5);
});

test("chấp nhận đề xuất cập nhật lịch thủ tục canonical nhưng giữ đầu việc đã lập riêng", async () => {
  const projectId = "D2503";
  const markerId = projectMarkerIdForProject(projectId);
  const proposal = draftScheduleProposal("template_cascade_1");
  proposal.proposedSchedule.tasks[0] = {
    ...proposal.proposedSchedule.tasks[0],
    plannedStart: "2026-02-02",
    plannedFinish: "2026-02-02",
  };
  proposal.proposedSchedule.tasks[1] = {
    ...proposal.proposedSchedule.tasks[1],
    plannedStart: "2026-02-03",
    plannedFinish: "2026-02-04",
  };
  proposal.proposedSchedule.projectStart = "2026-02-02";
  proposal.proposedSchedule.projectFinish = "2026-02-04";
  proposal.template.anchorDate = "2026-02-02";
  const target = {
    workItemId: "D2503__s2__submission",
    stepId: 2,
    scheduleMode: "fixed",
    plannedStartDate: "2026-01-07",
    plannedDurationWorkingDays: 1,
    plannedDeadlineDate: "2026-01-07",
    scheduleRevision: 7,
  };
  const db = new Db({
    [APP_STATE_PATH]: state([{ id: projectId, schedule: { proposals: [proposal] } }]),
    [`dlegal_project_schedules/${markerId}`]: {
      schemaVersion: 1,
      id: markerId,
      projectId,
      projectMarkerId: markerId,
      scheduleRevision: 7,
      stepSchedules: {
        "2": {
          stepId: 2,
          plannedStartDate: "2026-01-06",
          plannedDurationWorkingDays: 2,
          plannedDeadlineDate: "2026-01-07",
          scheduleRevision: 7,
        },
      },
      workItemTargets: { [target.workItemId]: target },
    },
    [templateRevisionPath]: templateRevision,
  });

  await acceptProjectScheduleProposal({
    db,
    actor: scheduleActor,
    projectId,
    proposalId: proposal.id,
    expectedRevision: 4,
    reason: "Áp dụng lại tiến độ chuẩn từ bước mốc mới.",
    now: new Date("2026-08-11T09:00:00.000Z"),
  });

  const canonical = db.docs.get(`dlegal_project_schedules/${markerId}`);
  assert.equal(canonical.scheduleRevision, 8, "Lịch canonical phải tăng revision để subscriber nhận đúng đề xuất mới");
  assert.equal(canonical.stepSchedules["2"].plannedStartDate, "2026-02-03", "Subscriber không được khôi phục ngày thủ tục cũ");
  assert.deepEqual(canonical.workItemTargets[target.workItemId], target, "Đầu việc đã lập lịch riêng phải được giữ để người dùng tự điều chỉnh tiếp");
});

test("Comment được cập nhật nguyên tử mà không ghi đè dữ liệu dự án khác", async () => {
  const db = new Db({
    [APP_STATE_PATH]: state([
      {
        id: 1,
        name: "Dự án giữ nguyên",
        itemComments: { 2: { 1: { text: "Comment cũ", done: false } } },
      },
      { id: 2, name: "Dự án song song", scale: "12 ha" },
    ]),
  });
  const now = new Date("2026-07-23T08:30:00.000Z");
  const result = await saveProjectComment({
    db,
    actor,
    input: {
      projectId: 1,
      stepId: 2,
      itemIndex: 1,
      comment: { text: "  Đã bổ sung hồ sơ tiếng Việt  ", done: true },
    },
    now,
  });

  assert.deepEqual(result, {
    ok: true,
    revision: 5,
    comment: { text: "Đã bổ sung hồ sơ tiếng Việt", done: true },
  });
  const saved = db.docs.get(APP_STATE_PATH);
  assert.equal(saved.projects[0].name, "Dự án giữ nguyên");
  assert.deepEqual(saved.projects[0].itemComments["2"]["1"], {
    text: "Đã bổ sung hồ sơ tiếng Việt",
    done: true,
  });
  assert.deepEqual(saved.projects[1], {
    id: 2,
    name: "Dự án song song",
    scale: "12 ha",
    workflowStepIds: [1, 2, 3, 4, 5, 6, 7, 8],
  });
  assert.equal(saved.updatedBy, "editor-1");
  assert.equal(saved.updatedAt, now);
});

test("Comment của lần điều chỉnh được tách riêng, còn initial và original giữ key cũ", async () => {
  const db = new Db({
    [APP_STATE_PATH]: state([{
      id: 1,
      step_2_iterations: ["initial", "amendment_3"],
      itemComments: {
        2: { 0: { text: "Comment lần đầu", done: false } },
      },
    }]),
  });

  await saveProjectComment({
    db,
    actor,
    input: {
      projectId: 1,
      stepId: 2,
      itemIndex: 0,
      iterationId: "amendment_3",
      comment: { text: "Comment điều chỉnh 3", done: true },
    },
  });
  await saveProjectComment({
    db,
    actor,
    input: {
      projectId: 1,
      stepId: 2,
      itemIndex: 1,
      iterationId: "initial",
      comment: { text: "Comment base qua initial", done: false },
    },
  });
  await saveProjectComment({
    db,
    actor,
    input: {
      projectId: 1,
      stepId: 2,
      itemIndex: 2,
      iterationId: "original",
      comment: { text: "Comment base qua original", done: true },
    },
  });

  const comments = db.docs.get(APP_STATE_PATH).projects[0].itemComments;
  assert.deepEqual(comments["2"], {
    0: { text: "Comment lần đầu", done: false },
    1: { text: "Comment base qua initial", done: false },
    2: { text: "Comment base qua original", done: true },
  });
  assert.deepEqual(comments["2__amendment_3"], {
    0: { text: "Comment điều chỉnh 3", done: true },
  });
  assert.equal(comments["2__initial"], undefined);
  assert.equal(comments["2__original"], undefined);
});

test("Comment từ chối iterationId sai định dạng", async () => {
  const invalidIterationIds = ["", "amendment_0", "amendment_01", "revision_1", 1];

  for (const iterationId of invalidIterationIds) {
    const db = new Db({ [APP_STATE_PATH]: state([{ id: 1 }]) });
    await assert.rejects(
      saveProjectComment({
        db,
        actor,
        input: {
          projectId: 1,
          stepId: 2,
          itemIndex: 0,
          iterationId,
          comment: { text: "Không được lưu", done: false },
        },
      }),
      error => error.code === "invalid-argument",
    );
  }
});

test("Comment từ chối lần điều chỉnh chưa tồn tại trong dự án", async () => {
  const db = new Db({
    [APP_STATE_PATH]: state([{
      id: 1,
      step_2_iterations: ["initial", "amendment_1"],
    }]),
  });

  await assert.rejects(
    saveProjectComment({
      db,
      actor,
      input: {
        projectId: 1,
        stepId: 2,
        itemIndex: 0,
        iterationId: "amendment_2",
        comment: { text: "Không được lưu vào lần điều chỉnh ma", done: false },
      },
    }),
    error => error.code === "failed-precondition" && /không tồn tại/.test(error.message),
  );
  assert.equal(db.docs.get(APP_STATE_PATH).revision, 4);
});

test("Comment có thể xóa và Viewer không thể cập nhật", async () => {
  const db = new Db({
    [APP_STATE_PATH]: state([{
      id: 1,
      itemComments: { 2: { 0: { text: "Cần xử lý", done: false } } },
    }]),
  });
  const deleted = await saveProjectComment({
    db,
    actor,
    input: { projectId: 1, stepId: 2, itemIndex: 0, comment: null },
  });
  assert.equal(deleted.revision, 5);
  assert.deepEqual(db.docs.get(APP_STATE_PATH).projects[0].itemComments, {});

  await assert.rejects(
    saveProjectComment({
      db,
      actor: { uid: "viewer-1", role: "viewer" },
      input: {
        projectId: 1,
        stepId: 2,
        itemIndex: 0,
        comment: { text: "Không được lưu", done: false },
      },
    }),
    error => error.code === "permission-denied",
  );
});

test("Owner/Admin được sửa Comment archived còn Editor bị từ chối", async () => {
  const archivedProject = {
    id: "archived-comment-1",
    lifecycleStatus: "archived",
    itemComments: {},
  };
  const ownerDb = new Db({ [APP_STATE_PATH]: state([archivedProject]) });
  const ownerResult = await saveProjectComment({
    db: ownerDb,
    actor: { uid: "owner-1", role: "owner" },
    input: {
      projectId: archivedProject.id,
      stepId: 1,
      itemIndex: 0,
      comment: { text: "Đã rà soát dự án lưu trữ", done: false },
    },
  });
  assert.equal(ownerResult.ok, true);
  assert.equal(ownerDb.docs.get(APP_STATE_PATH).projects[0].itemComments["1"]["0"].text, "Đã rà soát dự án lưu trữ");

  await assert.rejects(
    saveProjectComment({
      db: new Db({ [APP_STATE_PATH]: state([archivedProject]) }),
      actor: { uid: "editor-1", role: "editor", permissions: ["workspace.access", "project.update"] },
      input: {
        projectId: archivedProject.id,
        stepId: 1,
        itemIndex: 0,
        comment: { text: "Không được sửa", done: false },
      },
    }),
    error => error.code === "permission-denied" && /Owner\/Admin/.test(error.message),
  );
});

test("validation Comment chặn schema và nội dung không hợp lệ", () => {
  assert.deepEqual(normalizeProjectCommentInput({ text: "  Hợp lệ  ", done: false }), {
    text: "Hợp lệ",
    done: false,
  });
  assert.throws(
    () => normalizeProjectCommentInput({ text: "", done: false }),
    /phải có từ 1 đến/,
  );
  assert.throws(
    () => normalizeProjectCommentInput({ text: "Nội dung", done: false, role: "owner" }),
    /trường không được hỗ trợ/,
  );
  assert.throws(
    () => normalizeProjectCommentInput({ text: "Nội dung", done: "false" }),
    /Trạng thái Comment/,
  );
});
