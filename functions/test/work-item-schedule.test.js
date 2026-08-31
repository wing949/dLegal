"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  PROJECT_SCHEDULE_COLLECTION,
  WORK_ITEM_COLLECTION,
  WORK_ITEM_SCHEDULE_PLAN_COLLECTION,
  calendarForProject,
  countWorkingDays,
  normalizeScheduleInput,
  saveWorkItemSchedulePlan,
} = require("../src/work-item-schedules");
const { projectMarkerIdForProject } = require("../src/deleted-projects");
const { WORK_ITEM_CATALOG } = require("../src/work-item-catalog");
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
  constructor(seed = {}, options = {}) {
    this.docs = new Map(Object.entries(seed));
    this.failWritePath = options.failWritePath || "";
  }
  doc(path) {
    return new Ref(this, path);
  }
  collection(path) {
    return new Collection(this, path);
  }
  snapshot(ref) {
    return {
      id: ref.id,
      ref,
      exists: this.docs.has(ref.path),
      data: () => this.docs.get(ref.path),
    };
  }
  async runTransaction(worker) {
    const writes = [];
    const transaction = {
      get: async ref => this.snapshot(ref),
      getAll: async (...refs) => refs.map(ref => this.snapshot(ref)),
      create: (ref, data) => writes.push({ type: "create", ref, data }),
      set: (ref, data, options) => writes.push({ type: "set", ref, data, options }),
      update: (ref, data) => writes.push({ type: "update", ref, data }),
      delete: ref => writes.push({ type: "delete", ref }),
    };
    const result = await worker(transaction);
    for (const write of writes) {
      if (this.failWritePath && write.ref.path === this.failWritePath) {
        throw new Error(`injected write failure: ${write.ref.path}`);
      }
      if (write.type === "create" && this.docs.has(write.ref.path)) {
        throw new Error(`duplicate ${write.ref.path}`);
      }
      if (write.type === "update" && !this.docs.has(write.ref.path)) {
        throw new Error(`missing ${write.ref.path}`);
      }
    }
    for (const write of writes) {
      if (write.type === "delete") {
        this.docs.delete(write.ref.path);
        continue;
      }
      const previous = this.docs.get(write.ref.path) || {};
      const merge = write.type === "update" || (write.type === "set" && write.options?.merge);
      this.docs.set(write.ref.path, merge ? { ...previous, ...write.data } : write.data);
    }
    return result;
  }
}

const projectId = "Dự án KCN 1";
const projectMarkerId = projectMarkerIdForProject(projectId);
const firstWorkItemId = `${encodeURIComponent(projectId)}__s2__submission`;
const secondWorkItemId = `${encodeURIComponent(projectId)}__s2__drawings_1_500`;
const now = new Date("2026-07-23T02:00:00.000Z");
const owner = {
  uid: "owner-1",
  role: "owner",
  displayName: "Trần Văn Chương",
  email: "owner@dacvn.com.vn",
};

function activeMarker() {
  return {
    schemaVersion: 1,
    id: projectMarkerId,
    projectId,
    status: "active",
    activatedAt: new Date("2026-07-01T00:00:00.000Z"),
    activatedBy: owner.uid,
    sourceStateRevision: 1,
  };
}

function workItem(id, itemKey, overrides = {}) {
  return {
    schemaVersion: 1,
    id,
    projectId,
    projectMarkerId,
    stepId: 2,
    itemKey,
    title: itemKey === "submission" ? "Tờ trình quy hoạch" : "Hồ sơ bản vẽ",
    status: "not_started",
    stateRevision: 1,
    assigneeUid: "",
    assigneeName: "",
    completedAt: null,
    completedBy: "",
    ...overrides,
  };
}

function seed(overrides = {}) {
  const data = {
    "dlegal/app_state": {
      schemaVersion: 1,
      projects: [{ id: projectId, name: "Dự án kiểm thử", schedule: {} }],
      revision: 1,
      updatedAt: now,
    },
    [`dlegal_active_projects/${projectMarkerId}`]: activeMarker(),
    [`${WORK_ITEM_COLLECTION}/${firstWorkItemId}`]: workItem(firstWorkItemId, "submission"),
    [`${WORK_ITEM_COLLECTION}/${secondWorkItemId}`]: workItem(
      secondWorkItemId,
      "drawings_1_500",
    ),
  };
  return { ...data, ...overrides };
}

function scheduleInput(overrides = {}) {
  return {
    expectedScheduleRevision: 0,
    reason: "Chốt kế hoạch ban đầu cho thủ tục quy hoạch.",
    stepId: 2,
    stepSchedule: {
      plannedStartDate: "2026-07-27",
      plannedDurationWorkingDays: 10,
      plannedDeadlineDate: "2026-08-07",
    },
    workItems: [
      {
        workItemId: firstWorkItemId,
        scheduleMode: "follow_schedule",
        plannedStartDate: "2026-07-27",
        plannedDurationWorkingDays: 5,
        plannedDeadlineDate: "2026-07-31",
      },
      {
        workItemId: secondWorkItemId,
        scheduleMode: "fixed",
        plannedStartDate: "2026-08-03",
        plannedDurationWorkingDays: 5,
        plannedDeadlineDate: "2026-08-07",
      },
    ],
    ...overrides,
  };
}

function save(db, overrides = {}, options = {}) {
  return saveWorkItemSchedulePlan({
    db,
    actor: options.actor || owner,
    projectId: options.projectId || projectId,
    input: scheduleInput(overrides),
    now,
    planIdFactory: () => options.planId || "plan_deadline_1",
  });
}

test("chuẩn hóa quan hệ ngày bắt đầu, thời lượng và deadline theo ngày làm việc", () => {
  assert.equal(
    Object.values(WORK_ITEM_CATALOG).reduce((total, items) => total + items.length, 0),
    54,
    "Backend phải giữ đủ danh mục 54 đầu việc workflow đang được sử dụng",
  );
  const calendar = calendarForProject({ schedule: {} });
  assert.equal(countWorkingDays("2026-07-27", "2026-08-07", calendar), 10);
  assert.equal(countWorkingDays("2026-07-31", "2026-08-03", calendar), 2);
  assert.equal(
    countWorkingDays("2027-02-04", "2027-02-12", calendar),
    2,
    "Backend phải đồng bộ lịch nghỉ Tết 2027 đang dùng ở UI",
  );
  assert.equal(countWorkingDays("2026-12-31", "2027-01-04", calendar), 2);
  assert.equal(countWorkingDays("2027-04-29", "2027-05-04", calendar), 2);
  assert.equal(countWorkingDays("2027-09-01", "2027-09-06", calendar), 2);
  const normalized = normalizeScheduleInput(scheduleInput());
  assert.equal(normalized.stepSchedule.plannedDurationWorkingDays, 10);
  assert.equal(normalized.workItems[0].plannedDurationWorkingDays, 5);
  assert.equal(normalized.workItems[1].scheduleMode, "fixed");
  const projectWindow = normalizeScheduleInput(scheduleInput({
    projectStartDate: "2026-07-20",
    projectEndDate: "2026-08-14",
  }));
  assert.equal(projectWindow.projectStartDate, "2026-07-20");
  assert.equal(projectWindow.projectEndDate, "2026-08-14");
});

test("vai trò dự án chỉ được lưu lịch khi chính sách vai trò cấp quyền quản lý lịch", async () => {
  const data = seed({
    [`dlegal_project_access/${projectAccessId(projectId, "scheduler-1")}`]: {
      id: projectAccessId(projectId, "scheduler-1"),
      projectId,
      uid: "scheduler-1",
      role: "moderator",
      revision: 1,
    },
    "dlegal_role_policies/moderator": {
      schemaVersion: 1,
      role: "moderator",
      permissions: ["workspace.access", "schedule.manage"],
      revision: 1,
      updatedBy: "owner-1",
      reason: "Điều phối dự án được quản lý lịch.",
    },
  });
  const result = await save(new Db(data), {}, {
    actor: {
      uid: "scheduler-1",
      role: "viewer",
      permissions: ["workspace.access"],
      displayName: "Điều phối lịch",
    },
  });

  assert.equal(result.ok, true);
});

test("Owner lưu nguyên tử kế hoạch, snapshot, audit và projection đầu việc", async () => {
  const db = new Db(seed());
  const result = await save(db);
  assert.equal(result.ok, true);
  assert.equal(result.projectId, projectId);
  assert.equal(result.stepId, 2);
  assert.equal(result.scheduleRevision, 1);
  assert.equal(result.version, 0);
  assert.equal(result.plan.version, 0);
  assert.equal(result.plan.name, "Kế hoạch deadline ban đầu");
  assert.equal(result.planId, "plan_deadline_1");
  assert.equal(result.updatedWorkItems.length, 2);

  const canonicalPath = `${PROJECT_SCHEDULE_COLLECTION}/${projectMarkerId}`;
  const planPath = `${WORK_ITEM_SCHEDULE_PLAN_COLLECTION}/plan_deadline_1`;
  const eventPath = `${canonicalPath}/events/plan_deadline_1`;
  assert.equal(db.docs.get(canonicalPath).scheduleRevision, 1);
  assert.equal(db.docs.get(planPath).plan.id, "plan_deadline_1");
  assert.equal(db.docs.get(eventPath).planId || db.docs.get(eventPath).id, "plan_deadline_1");
  assert.equal(db.docs.get(`${WORK_ITEM_COLLECTION}/${firstWorkItemId}`).plannedDeadlineDate, "2026-07-31");
  assert.equal(db.docs.get(`${WORK_ITEM_COLLECTION}/${secondWorkItemId}`).scheduleMode, "fixed");
});

test("khoảng ngày dự án được giữ trong lịch canonical để sống sau reload", async () => {
  const db = new Db(seed());
  const result = await save(db, {
    projectStartDate: "2026-07-20",
    projectEndDate: "2026-08-14",
  });
  assert.equal(result.canonicalSchedule.projectStartDate, "2026-07-20");
  assert.equal(result.canonicalSchedule.projectEndDate, "2026-08-14");
  const canonicalPath = `${PROJECT_SCHEDULE_COLLECTION}/${projectMarkerId}`;
  assert.equal(db.docs.get(canonicalPath).projectStartDate, "2026-07-20");
  assert.equal(db.docs.get(canonicalPath).projectEndDate, "2026-08-14");
});

test("phiên bản kế hoạch bắt đầu từ KH gốc v0 rồi tăng thành ĐC 1", async () => {
  const db = new Db(seed());
  await save(db);
  const adjusted = await save(db, {
    expectedScheduleRevision: 1,
    reason: "Điều chỉnh deadline thủ tục thêm một ngày làm việc.",
    stepSchedule: {
      plannedStartDate: "2026-07-27",
      plannedDurationWorkingDays: 11,
      plannedDeadlineDate: "2026-08-10",
    },
    workItems: scheduleInput().workItems.map(item => item.workItemId === secondWorkItemId
      ? {
        ...item,
        plannedDurationWorkingDays: 6,
        plannedDeadlineDate: "2026-08-10",
      }
      : item),
  }, { planId: "plan_deadline_2" });
  assert.equal(adjusted.scheduleRevision, 2);
  assert.equal(adjusted.version, 1);
  assert.equal(adjusted.plan.version, 1);
  assert.equal(adjusted.plan.name, "Điều chỉnh deadline lần 1");
});

test("Admin được chốt lịch; Editor và Viewer bị từ chối", async () => {
  const adminDb = new Db(seed());
  const adminResult = await save(adminDb, {}, {
    actor: { ...owner, uid: "admin-1", role: "admin" },
    planId: "plan_admin_1",
  });
  assert.equal(adminResult.ok, true);

  for (const role of ["editor", "viewer"]) {
    await assert.rejects(
      save(new Db(seed()), {}, { actor: { ...owner, uid: `${role}-1`, role } }),
      error => error.code === "permission-denied",
      `${role} không được chốt deadline`,
    );
  }
});

test("optimistic concurrency chặn phiên lưu kế hoạch đã cũ", async () => {
  const canonicalPath = `${PROJECT_SCHEDULE_COLLECTION}/${projectMarkerId}`;
  const db = new Db(seed({
    [canonicalPath]: {
      schemaVersion: 1,
      id: projectMarkerId,
      projectId,
      projectMarkerId,
      scheduleRevision: 4,
      currentVersion: 3,
    },
  }));
  await assert.rejects(
    save(db, { expectedScheduleRevision: 3 }),
      error => error.code === "failed-precondition" && error.details?.actualScheduleRevision === 4,
  );
  assert.equal(db.docs.get(canonicalPath).scheduleRevision, 4);
});

test("snapshot plan giữ toàn bộ bước và target canonical đã merge", async () => {
  const canonicalPath = `${PROJECT_SCHEDULE_COLLECTION}/${projectMarkerId}`;
  const oldTargetId = `${encodeURIComponent(projectId)}__s1__legal_basis`;
  const oldStep = {
    stepId: 1,
    plannedStartDate: "2026-07-20",
    plannedDurationWorkingDays: 5,
    plannedDeadlineDate: "2026-07-24",
    scheduleRevision: 3,
    lastPlanId: "plan_old_3",
    updatedAt: new Date("2026-07-20T02:00:00.000Z"),
    updatedBy: owner.uid,
  };
  const oldTarget = {
    workItemId: oldTargetId,
    stepId: 1,
    scheduleMode: "fixed",
    plannedStartDate: "2026-07-20",
    plannedDurationWorkingDays: 5,
    plannedDeadlineDate: "2026-07-24",
    predecessorWorkItemId: "",
    lagWorkingDays: 0,
    scheduleRevision: 3,
  };
  const db = new Db(seed({
    [canonicalPath]: {
      schemaVersion: 1,
      id: projectMarkerId,
      projectId,
      projectMarkerId,
      scheduleRevision: 3,
      activePlanId: "plan_old_3",
      stepSchedules: { 1: oldStep },
      workItemTargets: { [oldTargetId]: oldTarget },
      updatedAt: oldStep.updatedAt,
      updatedBy: owner.uid,
    },
  }));
  const result = await save(db, { expectedScheduleRevision: 3 }, {
    planId: "plan_merge_step_2",
  });
  assert.deepEqual(result.canonicalSchedule.stepSchedules["1"], oldStep);
  assert.deepEqual(result.canonicalSchedule.workItemTargets[oldTargetId], oldTarget);
  assert.deepEqual(result.plan.canonicalSchedule.stepSchedules["1"], {
    ...oldStep,
    updatedAt: oldStep.updatedAt.toISOString(),
  });
  assert.deepEqual(result.plan.canonicalSchedule.workItemTargets[oldTargetId], oldTarget);
  assert.deepEqual(
    db.docs.get(`${WORK_ITEM_SCHEDULE_PLAN_COLLECTION}/plan_merge_step_2`).plan.canonicalSchedule,
    result.plan.canonicalSchedule,
  );
});

test("chặn dữ liệu đầu việc có id nội dung không khớp document id", async () => {
  const poisoned = seed({
    [`${WORK_ITEM_COLLECTION}/${firstWorkItemId}`]: workItem(firstWorkItemId, "submission", {
      id: secondWorkItemId,
    }),
  });
  await assert.rejects(
    save(new Db(poisoned)),
    error => error.code === "failed-precondition" && /không thuộc đúng dự án|thủ tục/i.test(error.message),
  );
});

test("cho lập deadline canonical trước khi đầu việc deterministic được khởi tạo", async () => {
  const initialSeed = seed();
  delete initialSeed[`${WORK_ITEM_COLLECTION}/${secondWorkItemId}`];
  const db = new Db(initialSeed);
  const result = await save(db, {}, { planId: "plan_canonical_only" });
  assert.deepEqual(result.plan.canonicalOnlyWorkItemIds, [secondWorkItemId]);
  assert.deepEqual(result.plan.projectedWorkItemIds, [firstWorkItemId]);
  assert.equal(
    result.canonicalSchedule.workItemTargets[secondWorkItemId].plannedDeadlineDate,
    "2026-08-07",
  );
  assert.equal(db.docs.has(`${WORK_ITEM_COLLECTION}/${secondWorkItemId}`), false);
  const event = db.docs.get(
    `${PROJECT_SCHEDULE_COLLECTION}/${projectMarkerId}/events/plan_canonical_only`,
  );
  assert.deepEqual(event.canonicalOnlyWorkItemIds, [secondWorkItemId]);
  assert.deepEqual(event.projectedWorkItemIds, [firstWorkItemId]);
});

test("chặn ID deterministic giả mạo dự án hoặc thủ tục", async () => {
  const withoutSecond = seed();
  delete withoutSecond[`${WORK_ITEM_COLLECTION}/${secondWorkItemId}`];
  const baseSecond = scheduleInput().workItems[1];
  for (const forgedId of [
    `${encodeURIComponent("Dự án khác")}__s2__drawings_1_500`,
    `${encodeURIComponent(projectId)}__s3__drawings_1_500`,
  ]) {
    await assert.rejects(
      save(new Db(withoutSecond), {
        workItems: [scheduleInput().workItems[0], { ...baseSecond, workItemId: forgedId }],
      }),
      error => error.code === "failed-precondition" && /không khớp dự án hoặc thủ tục/i.test(error.message),
    );
  }
});

test("chặn suffix đầu việc ma dù ID có đúng prefix dự án và thủ tục", async () => {
  const withoutSecond = seed();
  delete withoutSecond[`${WORK_ITEM_COLLECTION}/${secondWorkItemId}`];
  const db = new Db(withoutSecond);
  const before = new Map(db.docs);
  const ghostId = `${encodeURIComponent(projectId)}__s2__ghost_suffix`;

  await assert.rejects(
    save(db, {
      workItems: [
        scheduleInput().workItems[0],
        { ...scheduleInput().workItems[1], workItemId: ghostId },
      ],
    }, { planId: "plan_ghost_suffix" }),
    error => error.code === "failed-precondition" && /danh mục workflow/i.test(error.message),
  );

  assert.deepEqual(db.docs, before, "Đầu việc ma không được làm thay đổi bất kỳ document nào");
  assert.equal(db.docs.has(`${WORK_ITEM_SCHEDULE_PLAN_COLLECTION}/plan_ghost_suffix`), false);
  assert.equal(
    db.docs.has(`${PROJECT_SCHEDULE_COLLECTION}/${projectMarkerId}`),
    false,
    "Đầu việc ma không được đầu độc canonical schedule",
  );
});

test("đồng bộ projection khi document đầu việc xuất hiện sau kế hoạch canonical", async () => {
  const initialSeed = seed();
  delete initialSeed[`${WORK_ITEM_COLLECTION}/${secondWorkItemId}`];
  const db = new Db(initialSeed);
  await save(db, {}, { planId: "plan_before_document" });
  db.docs.set(
    `${WORK_ITEM_COLLECTION}/${secondWorkItemId}`,
    workItem(secondWorkItemId, "drawings_1_500"),
  );
  const synchronized = await save(db, {
    expectedScheduleRevision: 1,
    reason: "Đồng bộ deadline vào đầu việc vừa được khởi tạo.",
  }, { planId: "plan_after_document" });
  assert.deepEqual(synchronized.plan.canonicalOnlyWorkItemIds, []);
  assert.deepEqual(
    synchronized.plan.projectedWorkItemIds.sort(),
    [firstWorkItemId, secondWorkItemId].sort(),
  );
  const projected = db.docs.get(`${WORK_ITEM_COLLECTION}/${secondWorkItemId}`);
  assert.equal(projected.scheduleMode, "fixed");
  assert.equal(projected.plannedDeadlineDate, "2026-08-07");
  assert.equal(projected.scheduleRevision, 2);
  assert.equal(projected.stateRevision, 1, "Đồng bộ lịch không được tăng stateRevision nghiệp vụ");
});

test("lần điều chỉnh phải gửi đủ target cũ trong cùng thủ tục", async () => {
  const db = new Db(seed());
  await save(db);
  await assert.rejects(
    save(db, {
      expectedScheduleRevision: 1,
      reason: "Điều chỉnh có chủ đích nhưng bỏ sót một đầu việc.",
      workItems: [scheduleInput().workItems[0]],
    }, { planId: "plan_omitted_target" }),
    error => error.code === "failed-precondition" && /đầy đủ các đầu việc/i.test(error.message),
  );
  assert.equal(
    db.docs.get(`${PROJECT_SCHEDULE_COLLECTION}/${projectMarkerId}`).scheduleRevision,
    1,
  );
  assert.equal(db.docs.has(`${WORK_ITEM_SCHEDULE_PLAN_COLLECTION}/plan_omitted_target`), false);
});

test("không tạo revision và audit rác khi kế hoạch không thay đổi", async () => {
  const db = new Db(seed());
  await save(db);
  await assert.rejects(
    save(db, {
      expectedScheduleRevision: 1,
      reason: "Bấm lưu lặp lại mà không thay đổi dữ liệu.",
    }, { planId: "plan_noop" }),
    error => error.code === "failed-precondition" && /không có thay đổi/i.test(error.message),
  );
  assert.equal(
    db.docs.get(`${PROJECT_SCHEDULE_COLLECTION}/${projectMarkerId}`).scheduleRevision,
    1,
  );
  assert.equal(db.docs.has(`${WORK_ITEM_SCHEDULE_PLAN_COLLECTION}/plan_noop`), false);
  assert.equal(
    db.docs.has(`${PROJECT_SCHEDULE_COLLECTION}/${projectMarkerId}/events/plan_noop`),
    false,
  );
});

test("revision toàn dự án của thủ tục khác không tạo điều chỉnh giả", async () => {
  const db = new Db(seed());
  await save(db, {}, { planId: "plan_step_2_initial" });
  const canonicalPath = `${PROJECT_SCHEDULE_COLLECTION}/${projectMarkerId}`;
  const canonical = db.docs.get(canonicalPath);
  db.docs.set(canonicalPath, {
    ...canonical,
    scheduleRevision: 2,
    activePlanId: "plan_other_step",
    latestVersion: 1,
    stepSchedules: {
      ...canonical.stepSchedules,
      1: {
        stepId: 1,
        plannedStartDate: "2026-07-20",
        plannedDurationWorkingDays: 5,
        plannedDeadlineDate: "2026-07-24",
        scheduleRevision: 2,
        lastPlanId: "plan_other_step",
        updatedAt: now,
        updatedBy: owner.uid,
      },
    },
  });

  await assert.rejects(
    save(db, {
      expectedScheduleRevision: 2,
      reason: "Không được tạo phiên điều chỉnh giả cho thủ tục này.",
    }, { planId: "plan_false_projection_sync" }),
    error => error.code === "failed-precondition" && /không có thay đổi/i.test(error.message),
  );
  assert.equal(db.docs.get(canonicalPath).scheduleRevision, 2);
  assert.equal(db.docs.has(`${WORK_ITEM_SCHEDULE_PLAN_COLLECTION}/plan_false_projection_sync`), false);
  assert.equal(db.docs.has(`${canonicalPath}/events/plan_false_projection_sync`), false);
});

test("dự án đã xóa hoặc marker sai không thể lưu deadline", async () => {
  const missingMarker = seed();
  delete missingMarker[`dlegal_active_projects/${projectMarkerId}`];
  await assert.rejects(
    save(new Db(missingMarker)),
    error => error.code === "failed-precondition",
  );
  const malformed = seed();
  delete malformed[`dlegal_active_projects/${projectMarkerId}`];
  malformed[`dlegal_active_projects/${projectMarkerId}`] = { ...activeMarker(), projectId: "Dự án khác" };
  await assert.rejects(save(new Db(malformed)), error => error.code === "failed-precondition");
});

test("chặn đầu việc thiếu, khác dự án, khác thủ tục và chu trình phụ thuộc", async () => {
  await assert.rejects(
    save(new Db(seed()), {
      workItems: [{ ...scheduleInput().workItems[0], workItemId: "missing-work-item" }],
    }),
    error => ["not-found", "failed-precondition"].includes(error.code),
  );

  const crossProject = seed({
    [`${WORK_ITEM_COLLECTION}/${secondWorkItemId}`]: workItem(secondWorkItemId, "drawings_1_500", {
      projectId: "Dự án khác",
    }),
  });
  await assert.rejects(save(new Db(crossProject)), error => error.code === "failed-precondition");

  const crossStep = seed({
    [`${WORK_ITEM_COLLECTION}/${secondWorkItemId}`]: workItem(
      secondWorkItemId,
      "drawings_1_500",
      { stepId: 3 },
    ),
  });
  await assert.rejects(save(new Db(crossStep)), error => error.code === "failed-precondition");

  const [first, second] = scheduleInput().workItems;
  await assert.rejects(
    save(new Db(seed()), {
      workItems: [
        { ...first, predecessorWorkItemId: secondWorkItemId },
        { ...second, predecessorWorkItemId: firstWorkItemId },
      ],
    }),
    error => error.code === "invalid-argument" && /chu trình|phụ thuộc/i.test(error.message),
  );
});

test("chặn ngày, thời lượng, mode và schema đầu vào không hợp lệ", () => {
  const invalidInputs = [
    scheduleInput({ stepSchedule: { ...scheduleInput().stepSchedule, plannedStartDate: "2026-02-30" } }),
    scheduleInput({ stepSchedule: { ...scheduleInput().stepSchedule, plannedDurationWorkingDays: 0 } }),
    scheduleInput({ workItems: [{ ...scheduleInput().workItems[0], scheduleMode: "silent_extend" }] }),
    { ...scheduleInput(), injectedRole: "owner" },
  ];
  invalidInputs.forEach(value => assert.throws(
    () => normalizeScheduleInput(value),
    error => error.code === "invalid-argument",
  ));
});

test("chặn deadline trước ngày bắt đầu và thời lượng không khớp", async () => {
  await assert.rejects(
    save(new Db(seed()), {
      workItems: [{
        ...scheduleInput().workItems[0],
        plannedDeadlineDate: "2026-07-24",
      }],
    }),
    error => error.code === "invalid-argument" && /deadline/i.test(error.message),
  );
  await assert.rejects(
    save(new Db(seed()), {
      workItems: [{
        ...scheduleInput().workItems[0],
        plannedDurationWorkingDays: 4,
      }],
    }),
    error => error.code === "invalid-argument" && /số ngày thực hiện/i.test(error.message),
  );
});

test("deadline vượt thủ tục luôn bị chặn, kể cả client gửi xác nhận cũ", async () => {
  const overflow = {
    workItems: [
      scheduleInput().workItems[0],
      {
        ...scheduleInput().workItems[1],
        plannedStartDate: "2026-08-03",
        plannedDurationWorkingDays: 6,
        plannedDeadlineDate: "2026-08-10",
      },
    ],
  };
  await assert.rejects(
    save(new Db(seed()), overflow),
    error => error.code === "failed-precondition" && /deadline|hạn/i.test(error.message),
  );
  await assert.rejects(
    save(new Db(seed()), { ...overflow, acceptDeadlineConflicts: true }, {
      planId: "plan_conflict_rejected",
    }),
    error => error.code === "failed-precondition" && /deadline|thủ tục/i.test(error.message),
  );
});

test("đầu việc đã hoàn thành không bị âm thầm đổi deadline", async () => {
  const db = new Db(seed());
  await save(db);
  const completedPath = `${WORK_ITEM_COLLECTION}/${firstWorkItemId}`;
  db.docs.set(completedPath, {
    ...db.docs.get(completedPath),
    status: "completed",
    completedAt: new Date("2026-07-31T09:00:00.000Z"),
    completedBy: owner.uid,
  });
  await assert.rejects(
    save(db, {
      expectedScheduleRevision: 1,
      reason: "Điều chỉnh nhưng không được đổi mốc đã hoàn thành.",
      workItems: scheduleInput().workItems.map(item => item.workItemId === firstWorkItemId
        ? { ...item, plannedDeadlineDate: "2026-08-03", plannedDurationWorkingDays: 6 }
        : item),
    }, { planId: "plan_deadline_2" }),
    error => error.code === "failed-precondition" && /hoàn thành|deadline|lịch/i.test(error.message),
  );
  assert.equal(db.docs.get(completedPath).plannedDeadlineDate, "2026-07-31");
});

test("đầu việc canonical-only đã hoàn thành theo dữ liệu legacy bị khóa deadline", async () => {
  const initialSeed = seed();
  delete initialSeed[`${WORK_ITEM_COLLECTION}/${secondWorkItemId}`];
  initialSeed["dlegal/app_state"] = {
    ...initialSeed["dlegal/app_state"],
    projects: [{
      id: projectId,
      name: "Dự án kiểm thử",
      schedule: {},
      checkedItems: { 2: [1] },
    }],
  };
  const db = new Db(initialSeed);
  await save(db, {}, { planId: "plan_completed_canonical_only_initial" });

  await assert.rejects(
    save(db, {
      expectedScheduleRevision: 1,
      reason: "Không được thay đổi deadline legacy đã hoàn thành.",
      workItems: scheduleInput().workItems.map(item => item.workItemId === secondWorkItemId
        ? {
          ...item,
          plannedDurationWorkingDays: 4,
          plannedDeadlineDate: "2026-08-06",
        }
        : item),
    }, { planId: "plan_completed_canonical_only_changed" }),
    error => error.code === "failed-precondition" && /hoàn thành|deadline|lịch/i.test(error.message),
  );

  const canonicalPath = `${PROJECT_SCHEDULE_COLLECTION}/${projectMarkerId}`;
  assert.equal(db.docs.get(canonicalPath).scheduleRevision, 1);
  assert.equal(
    db.docs.get(canonicalPath).workItemTargets[secondWorkItemId].plannedDeadlineDate,
    "2026-08-07",
  );
  assert.equal(
    db.docs.has(`${WORK_ITEM_SCHEDULE_PLAN_COLLECTION}/plan_completed_canonical_only_changed`),
    false,
  );
  assert.equal(
    db.docs.has(`${canonicalPath}/events/plan_completed_canonical_only_changed`),
    false,
  );
});

test("lỗi một write làm toàn bộ transaction không thay đổi", async () => {
  const canonicalPath = `${PROJECT_SCHEDULE_COLLECTION}/${projectMarkerId}`;
  const planPath = `${WORK_ITEM_SCHEDULE_PLAN_COLLECTION}/plan_atomic_failure`;
  const db = new Db(seed(), { failWritePath: planPath });
  const before = new Map(db.docs);
  await assert.rejects(
    save(db, {}, { planId: "plan_atomic_failure" }),
    /injected write failure/,
  );
  assert.deepEqual(db.docs, before);
  assert.equal(db.docs.has(canonicalPath), false);
});

test("dual-write lịch ghi schedule, version, đầu việc và lịch sử sang Schema v2", async () => {
  const previous = process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE;
  process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE = "true";
  try {
    const db = new Db(seed());
    const result = await save(db, {}, { planId: "plan_split" });
    const root = `dlegal_projects/${projectId}`;
    assert.equal(db.docs.get(`${root}/schedules/current`).scheduleRevision, 1);
    assert.equal(db.docs.get(`${root}/schedules/version_plan_split`).sourcePlanId, "plan_split");
    assert.equal(db.docs.get(`${root}/workItems/${firstWorkItemId}`).scheduleRevision, 1);
    assert.equal(db.docs.get(`${root}/history/schedule_plan_split`).planId, result.planId);
  } finally {
    if (previous === undefined) delete process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE;
    else process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE = previous;
  }
});

test("lưu deadline riêng cho lần điều chỉnh và không coi target bản gốc là bị bỏ sót", async () => {
  const iterationId = "amendment_1";
  const amendmentFirstId = `${encodeURIComponent(projectId)}__s2__submission__${iterationId}`;
  const amendmentSecondId = `${encodeURIComponent(projectId)}__s2__drawings_1_500__${iterationId}`;
  const data = seed();
  data["dlegal/app_state"].projects[0].step_2_iterations = ["initial", iterationId];
  data[`${WORK_ITEM_COLLECTION}/${amendmentFirstId}`] = workItem(
    amendmentFirstId,
    `submission__${iterationId}`,
  );
  data[`${WORK_ITEM_COLLECTION}/${amendmentSecondId}`] = workItem(
    amendmentSecondId,
    `drawings_1_500__${iterationId}`,
  );
  const db = new Db(data);
  await save(db, {}, { planId: "plan_base_before_amendment" });

  const result = await save(db, {
    expectedScheduleRevision: 1,
    reason: "Lập deadline riêng cho lần điều chỉnh thứ nhất.",
    workItems: scheduleInput().workItems.map((item, index) => ({
      ...item,
      workItemId: index === 0 ? amendmentFirstId : amendmentSecondId,
    })),
  }, { planId: "plan_amendment_1" });

  assert.equal(result.ok, true);
  assert.equal(db.docs.get(`${WORK_ITEM_COLLECTION}/${amendmentFirstId}`).scheduleRevision, 2);
  assert.ok(result.canonicalSchedule.workItemTargets[firstWorkItemId]);
  assert.ok(result.canonicalSchedule.workItemTargets[amendmentFirstId]);
});

test("từ chối iteration không tồn tại và payload trộn bản gốc với lần điều chỉnh", async () => {
  const validIterationId = "amendment_1";
  const unknownId = `${encodeURIComponent(projectId)}__s2__submission__amendment_2`;
  const mixedId = `${encodeURIComponent(projectId)}__s2__drawings_1_500__${validIterationId}`;
  const data = seed();
  data["dlegal/app_state"].projects[0].step_2_iterations = ["initial", validIterationId];
  data[`${WORK_ITEM_COLLECTION}/${unknownId}`] = workItem(unknownId, "submission__amendment_2");
  data[`${WORK_ITEM_COLLECTION}/${mixedId}`] = workItem(
    mixedId,
    `drawings_1_500__${validIterationId}`,
  );

  await assert.rejects(
    save(new Db(data), {
      workItems: [{ ...scheduleInput().workItems[0], workItemId: unknownId }],
    }),
    error => error.code === "failed-precondition" && /lần điều chỉnh.*không tồn tại/i.test(error.message),
  );
  await assert.rejects(
    save(new Db(data), {
      workItems: [
        scheduleInput().workItems[0],
        { ...scheduleInput().workItems[1], workItemId: mixedId },
      ],
    }),
    error => error.code === "invalid-argument" && /cùng một lần xử lý/i.test(error.message),
  );
});

test("custom item chỉ được lập lịch khi tồn tại đúng scope và chưa bị xóa", async () => {
  const iterationId = "amendment_1";
  const customKey = "custom_2_1786000000000_safe";
  const customId = `${encodeURIComponent(projectId)}__s2__${customKey}__${iterationId}`;
  const makeData = deleted => {
    const data = seed();
    data["dlegal/app_state"].projects[0] = {
      ...data["dlegal/app_state"].projects[0],
      step_2_iterations: ["initial", iterationId],
      customStepItems: {
        [`2__${iterationId}`]: [{ key: customKey, text: "Đầu việc bổ sung" }],
      },
      deletedStepItemKeys: deleted ? { [`2__${iterationId}`]: [customKey] } : {},
    };
    return data;
  };
  const customSchedule = {
    ...scheduleInput().workItems[0],
    workItemId: customId,
  };

  const accepted = await save(new Db(makeData(false)), {
    workItems: [customSchedule],
  }, { planId: "plan_custom_amendment" });
  assert.equal(accepted.plan.canonicalOnlyWorkItemIds[0], customId);

  await assert.rejects(
    save(new Db(makeData(true)), { workItems: [customSchedule] }),
    error => error.code === "failed-precondition" && /đã bị xóa/i.test(error.message),
  );
  const ghostId = `${encodeURIComponent(projectId)}__s2__custom_ghost__${iterationId}`;
  await assert.rejects(
    save(new Db(makeData(false)), {
      workItems: [{ ...customSchedule, workItemId: ghostId }],
    }),
    error => error.code === "failed-precondition" && /không thuộc danh mục|không tồn tại/i.test(error.message),
  );
});
