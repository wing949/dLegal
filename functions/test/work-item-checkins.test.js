"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { checkInWorkItem, startWorkItem, reopenWorkItem, QUICK_CHECK_IN_NOTE } = require("../src/work-item-checkins");
const { projectMarkerIdForProject } = require("../src/deleted-projects");
const { workItemIdFor } = require("../src/work-item-links");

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
      if (write.type === "create" && this.docs.has(write.ref.path)) throw new Error("duplicate");
      const previous = this.docs.get(write.ref.path) || {};
      this.docs.set(write.ref.path, (write.type === "update" || (write.type === "set" && write.options.merge))
        ? { ...previous, ...write.data }
        : write.data);
    }
    return result;
  }
}

const workItemId = "project-1__s2__submission";
const workItemPath = `dlegal_project_work_items/${workItemId}`;
const markerId = projectMarkerIdForProject("project-1");
const now = new Date("2026-07-22T12:00:00.000Z");
const actor = {
  uid: "editor-1",
  role: "editor",
  displayName: "Trần Dũng",
  email: "editor@dacvn.com.vn",
};

function workItem(overrides = {}) {
  return {
    schemaVersion: 1,
    id: workItemId,
    projectId: "project-1",
    projectMarkerId: markerId,
    stepId: 2,
    itemKey: "submission",
    status: "in_progress",
    latestRevision: 0,
    latestRevisionId: "",
    stateRevision: 2,
    assigneeUid: actor.uid,
    assigneeName: actor.displayName,
    assignees: { [actor.uid]: actor.displayName },
    completedAt: null,
    completedBy: "",
    reopenedAt: null,
    reopenedBy: "",
    reopenReason: "",
    ...overrides,
  };
}

function seed(overrides = {}) {
  return {
    [workItemPath]: workItem(overrides.workItem),
    [`dlegal_active_projects/${markerId}`]: {
      schemaVersion: 1,
      id: markerId,
      projectId: "project-1",
      status: "active",
      activatedAt: now,
      activatedBy: "owner-1",
      sourceStateRevision: 1,
    },
  };
}

function fileInput(overrides = {}) {
  const { revisionId = "rev_file", ...fileOverrides } = overrides;
  return {
    id: "file_first",
    name: "to-trinh.pdf",
    storagePath: `private/projects/project-1/work-items/${workItemId}/revision/${revisionId}/file_first`,
    contentType: "application/pdf",
    size: 1024,
    uploadedAt: "2026-07-22T11:59:00.000Z",
    uploaderUid: actor.uid,
    generation: "1789000000000001",
    md5Hash: "MDEyMzQ1Njc4OWFiY2RlZg==",
    ...fileOverrides,
  };
}

function input(overrides = {}) {
  const revisionId = overrides.revisionId || "rev_first";
  return {
    workItemId,
    revisionId,
    mode: "standard",
    note: "Đã cập nhật hồ sơ quy hoạch.",
    files: [],
    expectedStateRevision: 2,
    ...overrides,
  };
}

function bucketFor(inputValue, overrides = {}) {
  const descriptor = inputValue.files[0];
  const calls = { setMetadata: [], delete: [] };
  if (!descriptor) return { calls, file() { throw new Error("Không được truy cập Storage"); } };
  const state = {
    name: descriptor.storagePath,
    contentType: descriptor.contentType,
    size: String(descriptor.size),
    generation: descriptor.generation,
    metageneration: "3",
    md5Hash: descriptor.md5Hash,
    timeCreated: descriptor.uploadedAt,
    metadata: {
      projectId: "project-1",
      projectMarkerId: markerId,
      workItemId,
      recordType: "revision",
      recordId: inputValue.revisionId,
      fileId: descriptor.id,
      originalName: descriptor.name,
      uploaderUid: descriptor.uploaderUid,
      classification: "internal",
      firebaseStorageDownloadTokens: "persistent-token",
    },
  };
  return {
    calls,
    state,
    file(path) {
      assert.equal(path, descriptor.storagePath);
      return {
        async getMetadata() {
          if (overrides.missing) throw Object.assign(new Error("missing"), { code: 404 });
          return [{ ...state, metadata: { ...state.metadata } }];
        },
        async setMetadata(patch, preconditions) {
          calls.setMetadata.push({ patch, preconditions });
          state.metadata = Object.fromEntries(Object.entries(patch.metadata || {})
            .filter(([, value]) => value !== null));
          state.metageneration = String(Number(state.metageneration) + 1);
          await overrides.afterFinalize?.();
        },
        async delete(options) {
          calls.delete.push(options);
          state.deleted = true;
        },
      };
    },
  };
}

function bucketForMultiple(inputValue) {
  const calls = { setMetadata: [], delete: [] };
  const states = new Map(inputValue.files.map(descriptor => [descriptor.storagePath, {
    name: descriptor.storagePath,
    contentType: descriptor.contentType,
    size: String(descriptor.size),
    generation: descriptor.generation,
    metageneration: "3",
    md5Hash: descriptor.md5Hash,
    timeCreated: descriptor.uploadedAt,
    metadata: {
      projectId: "project-1",
      projectMarkerId: markerId,
      workItemId,
      recordType: "revision",
      recordId: inputValue.revisionId,
      fileId: descriptor.id,
      originalName: descriptor.name,
      uploaderUid: descriptor.uploaderUid,
      classification: "internal",
      firebaseStorageDownloadTokens: `token-${descriptor.id}`,
    },
  }]));
  return {
    calls,
    states,
    file(path) {
      const state = states.get(path);
      assert.ok(state, `Storage path phải thuộc một descriptor đã gửi: ${path}`);
      return {
        async getMetadata() {
          return [{ ...state, metadata: { ...state.metadata } }];
        },
        async setMetadata(patch, preconditions) {
          calls.setMetadata.push({ path, patch, preconditions });
          state.metadata = Object.fromEntries(Object.entries(patch.metadata || {})
            .filter(([, value]) => value !== null));
          state.metageneration = String(Number(state.metageneration) + 1);
        },
        async delete(options) {
          calls.delete.push({ path, options });
          state.deleted = true;
        },
      };
    },
  };
}

test("backend check-in nhanh tạo revision bất biến và chờ kết quả", async () => {
  const db = new Db(seed());
  const result = await checkInWorkItem({
    db,
    actor,
    input: input({ mode: "quick_no_change", note: "Nội dung giả" }),
    now,
    eventIdFactory: () => "evt_quick",
  });
  assert.equal(result.status, "awaiting_result");
  assert.equal(result.revision.note, QUICK_CHECK_IN_NOTE);
  assert.equal(result.revision.revisionNo, 1);
  assert.deepEqual(result.revision.files, []);
  assert.equal(db.docs.get(workItemPath).completedAt, null);
  assert.equal(db.docs.get(`${workItemPath}/events/evt_quick`).toStatus, "awaiting_result");
});

test("check-in đầu việc nguồn đồng bộ trạng thái đầu việc liên kết trước khi transaction hoàn tất", async () => {
  const sourceIrcId = workItemIdFor("project-1", 1, "irc");
  const sourceErcId = workItemIdFor("project-1", 1, "erc");
  const sourceLandId = workItemIdFor("project-1", 1, "land_contract");
  const linkedId = workItemIdFor("project-1", 2, "cdt_legal");
  const source = (id, itemKey, status) => ({
    ...workItem({ id, stepId: 1, itemKey, status, stateRevision: status === "in_progress" ? 1 : 2 }),
    assigneeUid: actor.uid,
    assigneeName: actor.displayName,
    assignees: { [actor.uid]: actor.displayName },
  });
  const data = seed();
  delete data[workItemPath];
  data[`dlegal_project_work_items/${sourceIrcId}`] = source(sourceIrcId, "irc", "in_progress");
  data[`dlegal_project_work_items/${sourceErcId}`] = source(sourceErcId, "erc", "completed");
  data[`dlegal_project_work_items/${sourceLandId}`] = source(sourceLandId, "land_contract", "completed");
  data[`dlegal_project_work_items/${linkedId}`] = {
    id: linkedId,
    projectId: "project-1",
    projectMarkerId: markerId,
    stepId: 2,
    itemKey: "cdt_legal",
    title: "Hồ sơ pháp lý CĐT",
    status: "not_started",
    stateRevision: 1,
    isAutoLinked: true,
    sourceWorkItemIds: [],
  };

  const db = new Db(data);
  const result = await checkInWorkItem({
    db,
    actor,
    input: {
      workItemId: sourceIrcId,
      revisionId: "rev_source_irc",
      mode: "quick_no_change",
      note: "Bỏ qua",
      files: [],
      expectedStateRevision: 1,
    },
    now,
    eventIdFactory: () => "evt_source_irc",
  });

  assert.equal(result.status, "completed");
  assert.equal(db.docs.get(`dlegal_project_work_items/${linkedId}`).status, "completed");
  assert.deepEqual(db.docs.get(`dlegal_project_work_items/${linkedId}`).assigneeUids, [actor.uid]);
  assert.equal(db.docs.get(`dlegal_project_work_items/${linkedId}`).assigneeName, actor.displayName);
  assert.equal(db.docs.get(`dlegal_project_work_items/${linkedId}/events/evt_source_irc`).type, "linked_sync");
});

test("dual-write check-in ghi đầu việc, revision và event sang schema v2", async () => {
  const previous = process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE;
  process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE = "true";
  try {
    const db = new Db(seed());
    await checkInWorkItem({
      db,
      actor,
      input: input({ mode: "quick_no_change", revisionId: "rev_split" }),
      now,
      eventIdFactory: () => "evt_split",
    });
    const splitRoot = `dlegal_projects/project-1/workItems/${workItemId}`;
    assert.equal(db.docs.get(splitRoot).status, "awaiting_result");
    assert.equal(db.docs.get(`${splitRoot}/revisions/rev_split`).revisionNo, 1);
    assert.equal(db.docs.get(`${splitRoot}/events/evt_split`).type, "checkin");
    assert.equal(db.docs.get(`dlegal_projects/project-1/history/event_${workItemId}_evt_split`).type, "checkin");
  } finally {
    if (previous === undefined) delete process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE;
    else process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE = previous;
  }
});

test("start và reopen dùng backend dual-write cho Schema v2", async () => {
  const previous = process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE;
  process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE = "true";
  try {
    const db = new Db(seed({ workItem: { status: "not_started", stateRevision: 2 } }));
    await startWorkItem({ db, actor, input: { workItemId, expectedStateRevision: 2 }, now, eventIdFactory: () => "evt_start_split" });
    assert.equal(db.docs.get(`dlegal_projects/project-1/workItems/${workItemId}`).status, "in_progress");
    db.docs.set(workItemPath, {
      ...db.docs.get(workItemPath),
      status: "completed",
      stateRevision: 3,
      latestRevision: 1,
      actualCompletionDate: "2026-06-15",
    });
    await reopenWorkItem({ db, actor, input: { workItemId, expectedStateRevision: 3, reason: "Cần bổ sung hồ sơ." }, now, eventIdFactory: () => "evt_reopen_split" });
    assert.equal(db.docs.get(`dlegal_projects/project-1/workItems/${workItemId}`).status, "revision_required");
    assert.equal(db.docs.get(workItemPath).actualCompletionDate, "", "Mở lại phải xóa ngày hoàn thành của phiên hiện hành");
    assert.equal(db.docs.get(`dlegal_projects/project-1/history/event_${workItemId}_evt_reopen_split`).type, "reopen");
  } finally {
    if (previous === undefined) delete process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE;
    else process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE = previous;
  }
});

test("backend từ chối ngày hoàn thành thực tế không tồn tại", async () => {
  await assert.rejects(
    checkInWorkItem({
      db: new Db(seed()),
      actor,
      input: input({ actualCompletionDate: "2026-02-30" }),
      now,
    }),
    error => error.code === "invalid-argument" && /Ngày hoàn thành thực tế không hợp lệ/.test(error.message),
  );
});

test("tờ trình ở lần điều chỉnh vẫn phải chờ kết quả cuối cùng", async () => {
  const db = new Db(seed({ workItem: { itemKey: "submission__amendment_1" } }));
  const result = await checkInWorkItem({
    db,
    actor,
    input: input({ mode: "quick_no_change" }),
    now,
    eventIdFactory: () => "evt_amendment_submission",
  });
  assert.equal(result.status, "awaiting_result");
  assert.equal(db.docs.get(workItemPath).completedAt, null);
});

test("người phụ trách thứ hai có thể check-in cùng đầu việc", async () => {
  const secondActor = {
    ...actor,
    uid: "editor-2",
    displayName: "Nguyễn An",
    email: "editor-2@dacvn.com.vn",
  };
  const db = new Db(seed({ workItem: {
    assignees: {
      [actor.uid]: actor.displayName,
      [secondActor.uid]: secondActor.displayName
    },
  } }));
  const result = await checkInWorkItem({
    db,
    actor: secondActor,
    input: input({ mode: "quick_no_change" }),
    now,
    eventIdFactory: () => "evt_second_assignee",
  });
  assert.equal(result.status, "awaiting_result");
  assert.equal(db.docs.get(workItemPath).completedBy, "");
  assert.equal(db.docs.get(`${workItemPath}/events/evt_second_assignee`).actorUid, secondActor.uid);
});

test("Editor theo dự án có thể check-in đầu việc được giao trong đúng dự án", async () => {
  const projectEditor = {
    uid: "project-editor-1",
    role: "viewer",
    permissions: ["workspace.access"],
    displayName: "Nguyễn An",
    email: "project-editor-1@dacvn.com.vn",
  };
  const db = new Db(seed({ workItem: {
    assigneeUid: projectEditor.uid,
    assigneeName: projectEditor.displayName,
    assignees: { [projectEditor.uid]: projectEditor.displayName },
  } }));
  db.docs.set(`dlegal_project_access/${require("../src/governance").projectAccessId("project-1", projectEditor.uid)}`, {
    projectId: "project-1", uid: projectEditor.uid, role: "editor", revision: 1,
  });

  const result = await checkInWorkItem({
    db,
    actor: projectEditor,
    input: input({ mode: "quick_no_change", revisionId: "rev_project_editor" }),
    now,
    eventIdFactory: () => "evt_project_editor",
  });
  assert.equal(result.status, "awaiting_result");
  assert.equal(db.docs.get(workItemPath).updatedBy, projectEditor.uid);
});

test("đầu việc thông thường hoàn thành ngay sau check-in backend", async () => {
  const db = new Db(seed({ workItem: { stepId: 3, itemKey: "technical_report" } }));
  const result = await checkInWorkItem({
    db,
    actor,
    input: input(),
    now,
    eventIdFactory: () => "evt_regular",
  });
  assert.equal(result.status, "completed");
  assert.equal(db.docs.get(workItemPath).completedAt, now);
  assert.equal(db.docs.get(workItemPath).completedBy, actor.uid);
});

test("backend lưu ngày hoàn thành thực tế riêng với thời điểm Check-in", async () => {
  const actualCompletionDate = "2026-06-15";
  const plannedDeadlineDate = "2026-06-16";
  const db = new Db(seed({ workItem: { stepId: 3, itemKey: "quick_completion", plannedDeadlineDate } }));
  const result = await checkInWorkItem({
    db,
    actor,
    input: input({ actualCompletionDate }),
    now,
    eventIdFactory: () => "evt_actual_completion_date",
  });
  const parent = db.docs.get(workItemPath);
  assert.equal(result.status, "completed");
  assert.equal(parent.actualCompletionDate, actualCompletionDate);
  assert.equal(result.revision.actualCompletionDate, actualCompletionDate);
  assert.equal(result.revision.plannedDeadlineDate, plannedDeadlineDate, "Revision phải giữ deadline tại thời điểm Check-in để lịch sử không đổi theo lịch mới");
  assert.equal(parent.completedAt, now, "completedAt vẫn phải giữ thời điểm server để audit");
});

test("backend xác minh Storage trước khi commit descriptor revision", async () => {
  const checkedInput = input({ revisionId: "rev_file" });
  checkedInput.files = [fileInput({ revisionId: "rev_file" })];
  const db = new Db(seed());
  const bucket = bucketFor(checkedInput);
  const result = await checkInWorkItem({
    db,
    bucket,
    actor,
    input: checkedInput,
    now,
    eventIdFactory: () => "evt_file",
  });
  assert.equal(result.revision.files[0].storagePath, checkedInput.files[0].storagePath);
  assert.equal(bucket.state.metadata.finalized, "true");
  assert.equal("firebaseStorageDownloadTokens" in bucket.state.metadata, false);
  assert.equal(bucket.calls.setMetadata.length, 1);
  assert.equal(db.docs.get(`${workItemPath}/revisions/rev_file`).files.length, 1);
});

test("backend chốt nhiều tệp khác nhau trong cùng một revision", async () => {
  const checkedInput = input({ revisionId: "rev_multi_file" });
  checkedInput.files = [
    fileInput({
      revisionId: checkedInput.revisionId,
      id: "file_first",
      name: "to-trinh.pdf",
      generation: "1789000000000011",
      storagePath: `private/projects/project-1/work-items/${workItemId}/revision/${checkedInput.revisionId}/file_first`,
    }),
    fileInput({
      revisionId: checkedInput.revisionId,
      id: "file_second",
      name: "ban-ve.dwg",
      contentType: "application/acad",
      generation: "1789000000000012",
      storagePath: `private/projects/project-1/work-items/${workItemId}/revision/${checkedInput.revisionId}/file_second`,
    }),
  ];
  const db = new Db(seed());
  const bucket = bucketForMultiple(checkedInput);
  const result = await checkInWorkItem({
    db,
    bucket,
    actor,
    input: checkedInput,
    now,
    eventIdFactory: () => "evt_multi_file",
  });
  assert.deepEqual(result.revision.files.map(file => file.id), ["file_first", "file_second"]);
  assert.equal(bucket.calls.setMetadata.length, 2);
  assert.equal(db.docs.get(`${workItemPath}/revisions/${checkedInput.revisionId}`).files.length, 2);
  for (const state of bucket.states.values()) {
    assert.equal(state.metadata.finalized, "true");
    assert.equal("firebaseStorageDownloadTokens" in state.metadata, false);
  }
});

test("backend lưu nhiều Link SharePoint cùng revision check-in", async () => {
  const db = new Db(seed());
  const sharePointUrls = [
    "https://dacvn.sharepoint.com/sites/DLegal/Shared%20Documents/ho-so.pdf?d=abc123",
    "https://dacvn.sharepoint.com/sites/DLegal/Shared%20Documents/ban-ve.dwg?d=def456",
  ];
  const result = await checkInWorkItem({
    db,
    actor,
    input: input({ revisionId: "rev_sharepoint", sharePointUrls }),
    now,
    eventIdFactory: () => "evt_sharepoint",
  });
  assert.deepEqual(result.revision.sharePointUrls, sharePointUrls);
  assert.deepEqual(
    db.docs.get(`${workItemPath}/revisions/rev_sharepoint`).sharePointUrls,
    sharePointUrls,
  );
});

test("backend từ chối URL giả mạo tên miền SharePoint", async () => {
  await assert.rejects(
    checkInWorkItem({
      db: new Db(seed()),
      actor,
      input: input({
        revisionId: "rev_bad_sharepoint",
        sharePointUrls: ["https://dacvn.sharepoint.com.evil.example/ho-so.pdf"],
      }),
      now,
    }),
    error => error.code === "invalid-argument" && /SharePoint/.test(error.message),
  );
});

test("backend cho tối đa mười tệp và mười Link SharePoint mỗi revision", async () => {
  const tooManyLinks = Array.from({ length: 11 }, (_, index) =>
    `https://dacvn.sharepoint.com/sites/DLegal/tai-lieu-${index + 1}.pdf`);
  await assert.rejects(
    checkInWorkItem({
      db: new Db(seed()),
      actor,
      input: input({ revisionId: "rev_many_links", sharePointUrls: tooManyLinks }),
      now,
    }),
    error => error.code === "invalid-argument" && /tối đa 10 Link SharePoint/.test(error.message),
  );

  const tooManyFiles = Array.from({ length: 11 }, (_, index) => fileInput({
    id: `file_${index + 1}`,
    revisionId: "rev_many_files",
    storagePath: `private/projects/project-1/work-items/${workItemId}/revision/rev_many_files/file_${index + 1}`,
  }));
  await assert.rejects(
    checkInWorkItem({
      db: new Db(seed()),
      actor,
      input: input({ revisionId: "rev_many_files", files: tooManyFiles }),
      now,
    }),
    error => error.code === "invalid-argument" && /tối đa 10 tệp/.test(error.message),
  );

  const oversizedBatch = [40, 40, 21].map((megabytes, index) => fileInput({
    id: `large_${index + 1}`,
    revisionId: "rev_oversized_batch",
    size: megabytes * 1024 * 1024,
    storagePath: `private/projects/project-1/work-items/${workItemId}/revision/rev_oversized_batch/large_${index + 1}`,
  }));
  await assert.rejects(
    checkInWorkItem({
      db: new Db(seed()),
      actor,
      input: input({ revisionId: "rev_oversized_batch", files: oversizedBatch }),
      now,
    }),
    error => error.code === "invalid-argument" && /100 MB/.test(error.message),
  );
});

test("descriptor giả hoặc object không tồn tại không thể tạo revision", async () => {
  const checkedInput = input({ revisionId: "rev_missing" });
  checkedInput.files = [fileInput({
    revisionId: "rev_missing",
    storagePath: `private/projects/project-1/work-items/${workItemId}/revision/rev_missing/file_first`,
  })];
  const db = new Db(seed());
  await assert.rejects(
    checkInWorkItem({ db, bucket: bucketFor(checkedInput, { missing: true }), actor, input: checkedInput, now }),
    error => error.code === "not-found",
  );
  assert.equal(db.docs.has(`${workItemPath}/revisions/rev_missing`), false);
});

test("transaction thua tranh chấp giữ tệp cho sweeper khi chưa thể chứng minh mồ côi", async () => {
  const checkedInput = input({ revisionId: "rev_race" });
  checkedInput.files = [fileInput({
    revisionId: "rev_race",
    storagePath: `private/projects/project-1/work-items/${workItemId}/revision/rev_race/file_first`,
  })];
  const db = new Db(seed());
  const bucket = bucketFor(checkedInput, {
    afterFinalize: async () => {
      db.docs.set(workItemPath, workItem({ stateRevision: 3 }));
    },
  });
  await assert.rejects(
    checkInWorkItem({ db, bucket, actor, input: checkedInput, now }),
    error => error.code === "failed-precondition" && /thiết bị khác/.test(error.message),
  );
  assert.deepEqual(bucket.calls.delete, []);
  assert.equal(db.docs.has(`${workItemPath}/revisions/rev_race`), false);
});

test("retry dùng revision đã commit không thể xóa tệp của revision bất biến", async () => {
  const checkedInput = input({ revisionId: "rev_existing" });
  checkedInput.files = [fileInput({
    revisionId: "rev_existing",
    storagePath: `private/projects/project-1/work-items/${workItemId}/revision/rev_existing/file_first`,
  })];
  const data = seed();
  data[`${workItemPath}/revisions/rev_existing`] = {
    id: "rev_existing",
    workItemId,
    projectId: "project-1",
    revisionNo: 1,
    files: [{
      storagePath: checkedInput.files[0].storagePath,
      generation: checkedInput.files[0].generation,
    }],
  };
  const bucket = bucketFor(checkedInput);
  await assert.rejects(
    checkInWorkItem({ db: new Db(data), bucket, actor, input: checkedInput, now }),
    error => error.code === "already-exists",
  );
  assert.deepEqual(bucket.calls.delete, []);
  assert.notEqual(bucket.state.deleted, true);
});

test("editor khác không thể check-in và không được chạm Storage", async () => {
  const checkedInput = input({ revisionId: "rev_denied" });
  checkedInput.files = [fileInput({
    revisionId: "rev_denied",
    storagePath: `private/projects/project-1/work-items/${workItemId}/revision/rev_denied/file_first`,
  })];
  const bucket = bucketFor(checkedInput);
  await assert.rejects(
    checkInWorkItem({
      db: new Db(seed()),
      bucket,
      actor: { ...actor, uid: "editor-2" },
      input: checkedInput,
      now,
    }),
    error => error.code === "permission-denied",
  );
  assert.equal(bucket.calls.setMetadata.length, 0);
});

test("Moderator có thể check-in thay, giữ nguyên người phụ trách và lưu đúng actor", async () => {
  const moderator = {
    uid: "moderator-1",
    role: "moderator",
    displayName: "Pháp lý kiểm duyệt",
    email: "moderator@dacvn.com.vn",
    permissions: ["work_item.check_in", "work_item.check_in_any"],
  };
  const db = new Db(seed({ workItem: {
    assigneeUid: "editor-2",
    assigneeName: "Người phụ trách",
    assignees: { "editor-2": "Người phụ trách" },
  } }));
  const result = await checkInWorkItem({
    db,
    actor: moderator,
    input: input({ mode: "quick_no_change", revisionId: "rev_moderator" }),
    now,
    eventIdFactory: () => "evt_moderator",
  });
  assert.equal(result.revision.createdBy, moderator.uid);
  assert.equal(db.docs.get(workItemPath).assigneeUid, "editor-2");
  assert.deepEqual(db.docs.get(workItemPath).assignees, { "editor-2": "Người phụ trách" });
  assert.equal(db.docs.get(`${workItemPath}/events/evt_moderator`).actorUid, moderator.uid);
  assert.equal(db.docs.get(`${workItemPath}/events/evt_moderator`).actorName, moderator.displayName);
});

test("Moderator mất check_in_any không thể check-in đầu việc người khác", async () => {
  await assert.rejects(
    checkInWorkItem({
      db: new Db(seed({ workItem: { assigneeUid: "editor-2", assignees: { "editor-2": "Người phụ trách" } } })),
      actor: {
        uid: "moderator-1",
        role: "moderator",
        displayName: "Pháp lý kiểm duyệt",
        permissions: ["work_item.check_in"],
      },
      input: input({ mode: "quick_no_change", revisionId: "rev_moderator_denied" }),
      now,
    }),
    error => error.code === "permission-denied",
  );
});

test("Moderator có thể check-in thay kèm tệp đã tải", async () => {
  const checkedInput = input({ revisionId: "rev_moderator_file" });
  checkedInput.files = [fileInput({
    revisionId: "rev_moderator_file",
    uploaderUid: "moderator-1",
    storagePath: `private/projects/project-1/work-items/${workItemId}/revision/rev_moderator_file/file_first`,
  })];
  const bucket = bucketFor(checkedInput);
  const db = new Db(seed({ workItem: {
    assigneeUid: "editor-2",
    assignees: { "editor-2": "Người phụ trách" },
  } }));
  const moderator = {
    uid: "moderator-1",
    role: "moderator",
    displayName: "Pháp lý kiểm duyệt",
    permissions: ["work_item.check_in", "work_item.check_in_any"],
  };
  const result = await checkInWorkItem({ db, bucket, actor: moderator, input: checkedInput, now });
  assert.equal(result.revision.files.length, 1);
  assert.equal(bucket.calls.setMetadata.length, 1);
  assert.equal(db.docs.get(workItemPath).assigneeUid, "editor-2");
});

test("revision cần sửa không được đi đường check-in nhanh", async () => {
  await assert.rejects(
    checkInWorkItem({
      db: new Db(seed({ workItem: {
        status: "revision_required",
        latestRevision: 1,
        latestRevisionId: "rev_old",
        reopenReason: "Cần sửa theo góp ý.",
      } })),
      actor,
      input: input({ mode: "quick_no_change" }),
      now,
    }),
    error => error.code === "failed-precondition" && /check-in đầy đủ/.test(error.message),
  );
});

test("schema check-in chặn field thừa", async () => {
  await assert.rejects(
    checkInWorkItem({
      db: new Db(seed()),
      actor,
      input: { ...input(), status: "completed" },
      now,
    }),
    error => error.code === "invalid-argument" && /trường không được hỗ trợ/.test(error.message),
  );
});

test("backend chặn check-in trực tiếp đầu việc kế thừa tự động", async () => {
  const inheritedId = "project-1__s8__project_approval__amendment_1";
  const inherited = workItem({
    id: inheritedId,
    stepId: 8,
    itemKey: "project_approval__amendment_1",
    status: "in_progress",
  });
  const db = new Db({
    [`dlegal_project_work_items/${inheritedId}`]: inherited,
    [`dlegal_active_projects/${markerId}`]: {
      schemaVersion: 1,
      id: markerId,
      projectId: "project-1",
      status: "active",
      activatedAt: now,
      activatedBy: "owner-1",
      sourceStateRevision: 1,
    },
  });
  await assert.rejects(
    checkInWorkItem({
      db,
      actor,
      input: { ...input({ workItemId: inheritedId }), expectedStateRevision: inherited.stateRevision },
      now,
    }),
    error => error.code === "failed-precondition" && /liên kết tự động/.test(error.message),
  );
});
