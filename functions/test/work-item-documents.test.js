"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeDocument, saveWorkItemDocument, storageProjectId } = require("../src/work-item-documents");
const { projectMarkerIdForProject } = require("../src/deleted-projects");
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
    return {
      id: this.id,
      exists: this.db.docs.has(this.path),
      data: () => this.db.docs.get(this.path),
    };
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
  async runTransaction(worker) {
    const writes = [];
    const transaction = {
      get: async ref => ({
        id: ref.id,
        exists: this.docs.has(ref.path),
        data: () => this.docs.get(ref.path),
      }),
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
const actor = {
  uid: "editor-1",
  role: "editor",
  displayName: "Trần Dũng",
  email: "editor@dacvn.com.vn",
};
const now = new Date("2026-07-22T10:00:00.000Z");

function workItem(overrides = {}) {
  return {
    id: workItemId,
    projectId: "project-1",
    projectMarkerId: projectMarkerIdForProject("project-1"),
    stepId: 2,
    itemKey: "submission",
    status: "awaiting_result",
    latestRevision: 1,
    latestRevisionId: "rev_first",
    stateRevision: 5,
    assigneeUid: "editor-1",
    assigneeName: "Trần Dũng",
    assignees: { "editor-1": "Trần Dũng" },
    completedAt: null,
    completedBy: "",
    ...overrides,
  };
}

function documentInput(overrides = {}) {
  const documentId = overrides.id || "doc_feedback";
  return {
    workItemId,
    expectedStateRevision: 5,
    reopenForRevision: true,
    document: {
      id: documentId,
      purpose: "other",
      direction: "incoming",
      number: "01/CV",
      issueDate: "2026-07-20",
      receivedDate: "2026-07-21",
      subject: "Ý kiến góp ý quy hoạch",
      counterpartyOrganizationId: "org_so_xay_dung",
      counterpartyName: "Tên do client gửi",
      repliesToDocumentId: "doc_submission",
      relatedRevisionId: "rev_first",
      note: "Cần cập nhật bản vẽ.",
      files: [{
        id: "file_feedback",
        name: "gop-y.pdf",
        storagePath: `private/projects/project-1/work-items/${workItemId}/document/${documentId}/file_feedback`,
        contentType: "application/pdf",
        size: 1024,
        uploadedAt: "2026-07-22T09:59:00.000Z",
        uploaderUid: "editor-1",
        generation: "1789000000000001",
        md5Hash: "MDEyMzQ1Njc4OWFiY2RlZg==",
      }],
      ...overrides,
    },
  };
}

function seed(overrides = {}) {
  return {
    [workItemPath]: workItem(overrides.workItem),
    [`dlegal_active_projects/${projectMarkerIdForProject("project-1")}`]: {
      schemaVersion: 1,
      id: projectMarkerIdForProject("project-1"),
      projectId: "project-1",
      status: "active",
      activatedAt: new Date("2026-07-01T00:00:00.000Z"),
      activatedBy: "owner-1",
      sourceStateRevision: 1,
    },
    "dlegal_organizations/org_so_xay_dung": {
      schemaVersion: 1,
      id: "org_so_xay_dung",
      name: "Sở Xây dựng Đà Nẵng",
      status: overrides.organizationStatus || "active",
      revision: 1,
      snapshotId: "r000001",
      projectIds: [],
      createdAt: now,
      createdBy: "owner-1",
      updatedAt: now,
      updatedBy: "owner-1",
    },
    [`${workItemPath}/documents/doc_submission`]: {
      id: "doc_submission",
      workItemId,
    },
    [`${workItemPath}/revisions/rev_first`]: {
      id: "rev_first",
      workItemId,
      projectId: "project-1",
      revisionNo: 1,
    },
  };
}

function bucketForDocument(overrides = {}) {
  const input = overrides.input || documentInput();
  const descriptor = input.document.files[0];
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
      projectMarkerId: projectMarkerIdForProject("project-1"),
      workItemId,
      recordType: "document",
      recordId: input.document.id,
      fileId: descriptor.id,
      originalName: descriptor.name,
      uploaderUid: actor.uid,
      classification: "internal",
      firebaseStorageDownloadTokens: "persistent-token",
      ...(overrides.customMetadata || {}),
    },
    ...(overrides.metadata || {}),
  };
  const calls = { setMetadata: [], delete: [] };
  return {
    calls,
    state,
    file(path) {
      assert.equal(path, descriptor.storagePath);
      return {
        async getMetadata() {
          return [{ ...state, metadata: { ...state.metadata } }];
        },
        async setMetadata(patch, preconditions) {
          calls.setMetadata.push({ patch, preconditions });
          if (overrides.setMetadataError) throw overrides.setMetadataError;
          state.metadata = Object.fromEntries(Object.entries(patch.metadata || {})
            .filter(([, value]) => value !== null));
          state.metageneration = String(Number(state.metageneration) + 1);
          await overrides.afterSetMetadata?.();
          return [{ ...state, metadata: { ...state.metadata } }];
        },
        async delete(options) {
          calls.delete.push(options);
          state.deleted = true;
        },
      };
    },
  };
}

test("backend xác minh liên kết và lưu document + parent + event nguyên tử", async () => {
  const db = new Db(seed());
  const bucket = bucketForDocument();
  const result = await saveWorkItemDocument({
    db,
    bucket,
    actor,
    input: documentInput(),
    now,
    eventIdFactory: () => "evt_document",
  });
  assert.equal(result.stateRevision, 6);
  assert.equal(result.document.counterpartyName, "Sở Xây dựng Đà Nẵng");
  assert.equal(result.document.sharePointUrl, "");
  assert.equal(result.document.createdAt, now.toISOString());
  assert.equal(db.docs.get(workItemPath).status, "revision_required");
  assert.equal(db.docs.get(workItemPath).lastEventId, "evt_document");
  assert.equal(db.docs.get(`${workItemPath}/events/evt_document`).documentId, "doc_feedback");
  assert.equal(db.docs.get(`${workItemPath}/events/evt_document`).revisionId, "rev_first");
  assert.equal(db.docs.get(`${workItemPath}/events/evt_document`).revisionNo, 1);
  assert.deepEqual(bucket.calls.setMetadata[0].preconditions, {
    ifGenerationMatch: 1789000000000001,
    ifMetagenerationMatch: 3,
  });
  assert.equal(bucket.state.metadata.finalized, "true");
  assert.equal("firebaseStorageDownloadTokens" in bucket.state.metadata, false);
  const organization = db.docs.get("dlegal_organizations/org_so_xay_dung");
  assert.deepEqual(organization.projectIds, ["project-1"]);
  assert.equal(organization.revision, 2);
  assert.equal(
    db.docs.get("dlegal_organizations/org_so_xay_dung/snapshots/r000002").operation,
    "project_link",
  );
});

test("dual-write lưu hồ sơ và kết quả cuối cùng sang Schema v2", async () => {
  const previous = process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE;
  process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE = "true";
  try {
    const db = new Db(seed());
    const payload = documentInput({
      id: "doc_split_result",
      purpose: "final_result",
      direction: "incoming",
    });
    payload.reopenForRevision = false;
    await saveWorkItemDocument({ db, bucket: bucketForDocument({ input: payload }), actor, input: payload, now, eventIdFactory: () => "evt_split_result" });
    const splitRoot = `dlegal_projects/project-1/workItems/${workItemId}`;
    assert.equal(db.docs.get(`${splitRoot}/documents/doc_split_result`).purpose, "final_result");
    assert.equal(db.docs.get(`${splitRoot}/events/evt_split_result`).type, "result");
    assert.equal(db.docs.get("dlegal_projects/project-1/results/document_doc_split_result").sourceDocumentId, "doc_split_result");
  } finally {
    if (previous === undefined) delete process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE;
    else process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE = previous;
  }
});

test("vai trò Chuyên viên theo dự án được lưu hồ sơ của đầu việc được giao", async () => {
  const scopedActor = {
    uid: "editor-1",
    role: "viewer",
    permissions: ["workspace.access"],
    displayName: "Trần Dũng",
    email: "editor@dacvn.com.vn",
  };
  const data = seed();
  data[`dlegal_project_access/${projectAccessId("project-1", "editor-1")}`] = {
    id: projectAccessId("project-1", "editor-1"),
    projectId: "project-1",
    uid: "editor-1",
    role: "editor",
  };

  const result = await saveWorkItemDocument({
    db: new Db(data),
    bucket: bucketForDocument(),
    actor: scopedActor,
    input: documentInput(),
    now,
    eventIdFactory: () => "evt_project_editor_document",
  });

  assert.equal(result.document.id, "doc_feedback");
});

test("văn bản chỉ có Link SharePoint vẫn lưu đủ hồ sơ và audit mà không cần Storage", async () => {
  const input = documentInput({
    id: "doc_sharepoint_only",
    files: [],
    sharePointUrl: "https://dacvn.sharepoint.com/sites/DLegal/Shared%20Documents/gop-y.docx?d=abc123#section",
  });
  const db = new Db(seed());
  const result = await saveWorkItemDocument({
    db,
    bucket: null,
    actor,
    input,
    now,
    eventIdFactory: () => "evt_sharepoint_only",
  });
  assert.equal(result.stateRevision, 6);
  assert.deepEqual(result.document.files, []);
  assert.equal(
    result.document.sharePointUrl,
    "https://dacvn.sharepoint.com/sites/DLegal/Shared%20Documents/gop-y.docx?d=abc123#section",
  );
  assert.equal(db.docs.get(workItemPath).status, "revision_required");
  assert.equal(db.docs.get(workItemPath).lastEventId, "evt_sharepoint_only");
  assert.equal(
    db.docs.get(`${workItemPath}/documents/doc_sharepoint_only`).sharePointUrl,
    result.document.sharePointUrl,
  );
});

test("văn bản cho phép dùng đồng thời file và Link SharePoint", () => {
  const input = documentInput({
    sharePointUrl: "https://dacvn.sharepoint.com/sites/DLegal/tai-lieu.pdf?download=1",
  }).document;
  const normalized = normalizeDocument(input, {
    projectId: "project-1",
    workItemId,
    documentId: input.id,
  }, actor.uid);
  assert.equal(normalized.files.length, 1);
  assert.equal(normalized.sharePointUrl, "https://dacvn.sharepoint.com/sites/DLegal/tai-lieu.pdf?download=1");
});

test("kết quả cuối cùng liên kết revision hiện hành và ghi bằng chứng lên parent", async () => {
  const input = documentInput({
    id: "doc_result",
    purpose: "final_result",
    direction: "incoming",
    subject: "Quyết định phê duyệt Quy hoạch 1/500",
  });
  input.reopenForRevision = false;
  const db = new Db(seed());
  const result = await saveWorkItemDocument({
    db,
    bucket: bucketForDocument({ input }),
    actor,
    input,
    now,
    eventIdFactory: () => "evt_result",
  });
  const parent = db.docs.get(workItemPath);
  assert.equal(parent.status, "completed");
  assert.equal(parent.completedAt, now);
  assert.equal(parent.completedBy, actor.uid);
  assert.equal(parent.latestResultDocumentId, "doc_result");
  assert.equal(parent.latestResultRevisionId, "rev_first");
  assert.equal(parent.latestResultSubject, "Quyết định phê duyệt Quy hoạch 1/500");
  assert.equal(parent.latestResultAt, now);
  assert.equal(parent.latestResultBy, actor.uid);
  assert.deepEqual(result.resultSummary, {
    documentId: "doc_result",
    revisionId: "rev_first",
    subject: "Quyết định phê duyệt Quy hoạch 1/500",
    at: now.toISOString(),
    by: actor.uid,
  });
  assert.equal(result.status, "completed");
  const event = db.docs.get(`${workItemPath}/events/evt_result`);
  assert.equal(event.type, "result");
  assert.equal(event.revisionId, "rev_first");
  assert.equal(event.revisionNo, 1);
});

test("kết quả cuối cùng chỉ có Link SharePoint vẫn xác nhận hoàn thành revision hiện hành", async () => {
  const input = documentInput({
    id: "doc_sharepoint_result",
    purpose: "final_result",
    direction: "incoming",
    subject: "Quyết định phê duyệt trên SharePoint",
    files: [],
    sharePointUrl: "https://dacvn.sharepoint.com/sites/DLegal/Shared%20Documents/quyet-dinh.pdf?d=result123",
  });
  input.reopenForRevision = false;
  const db = new Db(seed());
  const result = await saveWorkItemDocument({
    db,
    bucket: null,
    actor,
    input,
    now,
    eventIdFactory: () => "evt_sharepoint_result",
  });
  const parent = db.docs.get(workItemPath);
  assert.equal(result.status, "completed");
  assert.equal(parent.status, "completed");
  assert.equal(parent.latestResultDocumentId, "doc_sharepoint_result");
  assert.equal(parent.latestResultRevisionId, "rev_first");
  assert.equal(db.docs.get(`${workItemPath}/events/evt_sharepoint_result`).type, "result");
  assert.deepEqual(result.document.files, []);
  assert.equal(result.document.sharePointUrl, input.document.sharePointUrl);
});

test("kết quả sửa thời điểm hoàn thành của bản ghi final-result từ client cũ", async () => {
  const input = documentInput({
    id: "doc_legacy_result",
    purpose: "final_result",
    direction: "incoming",
    subject: "Kết quả phê duyệt dữ liệu cũ",
  });
  input.reopenForRevision = false;
  const legacyCompletedAt = new Date("2026-07-20T00:00:00.000Z");
  const db = new Db(seed({ workItem: {
    status: "completed",
    completedAt: legacyCompletedAt,
    completedBy: actor.uid,
  } }));
  const result = await saveWorkItemDocument({
    db,
    bucket: bucketForDocument({ input }),
    actor,
    input,
    now,
    eventIdFactory: () => "evt_legacy_result",
  });
  const parent = db.docs.get(workItemPath);
  assert.equal(parent.status, "completed");
  assert.equal(parent.completedAt, now);
  assert.equal(parent.completedBy, actor.uid);
  assert.equal(result.status, "completed");
});

test("kết quả sửa thời điểm hoàn thành của tờ trình lần điều chỉnh từ client cũ", async () => {
  const input = documentInput({
    id: "doc_amendment_legacy_result",
    purpose: "final_result",
    direction: "incoming",
    subject: "Kết quả phê duyệt lần điều chỉnh",
  });
  input.reopenForRevision = false;
  const legacyCompletedAt = new Date("2026-07-20T00:00:00.000Z");
  const db = new Db(seed({ workItem: {
    itemKey: "submission__amendment_1",
    status: "completed",
    completedAt: legacyCompletedAt,
    completedBy: actor.uid,
  } }));
  await saveWorkItemDocument({
    db,
    bucket: bucketForDocument({ input }),
    actor,
    input,
    now,
    eventIdFactory: () => "evt_amendment_legacy_result",
  });
  assert.equal(db.docs.get(workItemPath).completedAt, now);
});

test("kết quả tùy chọn không đổi thời điểm hoàn thành của đầu việc check-in", async () => {
  const input = documentInput({
    id: "doc_optional_result",
    purpose: "final_result",
    direction: "incoming",
    subject: "Kết quả bổ sung",
  });
  input.reopenForRevision = false;
  const originalCompletedAt = new Date("2026-07-20T00:00:00.000Z");
  const db = new Db(seed({ workItem: {
    stepId: 3,
    itemKey: "quick_completion",
    status: "completed",
    completedAt: originalCompletedAt,
    completedBy: actor.uid,
  } }));
  await saveWorkItemDocument({
    db,
    bucket: bucketForDocument({ input }),
    actor,
    input,
    now,
    eventIdFactory: () => "evt_optional_result",
  });
  const parent = db.docs.get(workItemPath);
  assert.equal(parent.completedAt, originalCompletedAt);
  assert.equal(parent.completedBy, actor.uid);
});

test("kết quả cuối cùng bắt buộc revision hiện hành trước khi xác nhận Storage", async () => {
  const missingLink = documentInput({ purpose: "final_result", direction: "incoming", relatedRevisionId: "" });
  missingLink.reopenForRevision = false;
  assert.throws(
    () => normalizeDocument(missingLink.document, {
      projectId: "project-1", workItemId, documentId: missingLink.document.id,
    }, actor.uid),
    /phải liên kết với một revision/,
  );

  for (const workItemOverrides of [
    { status: "in_progress", latestRevisionId: "" },
    { status: "completed", latestRevisionId: "rev_latest" },
  ]) {
    const input = documentInput({ purpose: "final_result", direction: "incoming" });
    input.reopenForRevision = false;
    const bucket = bucketForDocument({ input });
    await assert.rejects(
      saveWorkItemDocument({
        db: new Db(seed({ workItem: workItemOverrides })), bucket, actor, input, now,
      }),
      /check-in revision|revision hiện hành/,
    );
    assert.equal(bucket.calls.setMetadata.length, 0);
  }
});

test("kết quả cuối cùng không thể đồng thời mở lại đầu việc", async () => {
  const input = documentInput({ purpose: "final_result", direction: "incoming" });
  await assert.rejects(
    saveWorkItemDocument({ db: new Db(seed()), bucket: bucketForDocument({ input }), actor, input, now }),
    /không thể đồng thời mở lại/,
  );
});

test("backend chỉ nhận kết quả cuối cùng dưới dạng văn bản đến", () => {
  const input = documentInput({ purpose: "final_result", direction: "none" });
  input.reopenForRevision = false;
  assert.throws(
    () => normalizeDocument(input.document, {
      projectId: "project-1", workItemId, documentId: input.document.id,
    }, actor.uid),
    /phải được ghi nhận là văn bản đến/,
  );
});

test("không cho ghi đè kết quả đã xác nhận của cùng revision", async () => {
  const input = documentInput({
    id: "doc_duplicate_result",
    purpose: "final_result",
    direction: "incoming",
  });
  input.reopenForRevision = false;
  const bucket = bucketForDocument({ input });
  await assert.rejects(
    saveWorkItemDocument({
      db: new Db(seed({ workItem: {
        latestResultDocumentId: "doc_existing_result",
        latestResultRevisionId: "rev_first",
      } })),
      bucket,
      actor,
      input,
      now,
    }),
    error => error.code === "already-exists" && /đã có kết quả/.test(error.message),
  );
  assert.equal(bucket.calls.setMetadata.length, 0, "Kết quả trùng phải bị chặn trước khi finalize Storage");
});

test("request kết quả thua tranh chấp giữ object cho sweeper khi chưa thể chứng minh mồ côi", async () => {
  const input = documentInput({
    id: "doc_race_result",
    purpose: "final_result",
    direction: "incoming",
  });
  input.reopenForRevision = false;
  const db = new Db(seed());
  const bucket = bucketForDocument({
    input,
    afterSetMetadata: async () => {
      db.docs.set(workItemPath, workItem({
        status: "completed",
        stateRevision: 6,
        latestResultDocumentId: "doc_winning_result",
        latestResultRevisionId: "rev_first",
      }));
    },
  });

  await assert.rejects(
    saveWorkItemDocument({ db, bucket, actor, input, now }),
    error => error.code === "failed-precondition" && /thiết bị khác/.test(error.message),
  );
  assert.equal(bucket.calls.setMetadata.length, 1, "Request tranh chấp phải đi qua bước finalize trước khi trạng thái đổi");
  assert.deepEqual(bucket.calls.delete, []);
  assert.notEqual(bucket.state.deleted, true, "Không được xóa khi request đồng thời có thể còn commit");
  assert.equal(db.docs.has(`${workItemPath}/documents/doc_race_result`), false);
});

test("retry dùng document đã commit không thể xóa tệp của hồ sơ bất biến", async () => {
  const input = documentInput();
  const data = seed();
  data[`${workItemPath}/documents/${input.document.id}`] = {
    id: input.document.id,
    workItemId,
    projectId: "project-1",
    files: [{
      storagePath: input.document.files[0].storagePath,
      generation: input.document.files[0].generation,
    }],
  };
  const bucket = bucketForDocument({ input });
  await assert.rejects(
    saveWorkItemDocument({ db: new Db(data), bucket, actor, input, now }),
    error => error.code === "already-exists",
  );
  assert.deepEqual(bucket.calls.delete, []);
  assert.notEqual(bucket.state.deleted, true);
});

test("organization đã lưu trữ và liên kết revision giả mạo đều bị chặn", async () => {
  await assert.rejects(
    saveWorkItemDocument({
      db: new Db(seed({ organizationStatus: "archived" })),
      bucket: bucketForDocument(),
      actor,
      input: documentInput(),
      now,
    }),
    /không tồn tại hoặc đã lưu trữ/,
  );
  const wrongRevisionSeed = seed();
  wrongRevisionSeed[`${workItemPath}/revisions/rev_first`] = {
    id: "rev_first",
    workItemId: "work-item-khac",
  };
  await assert.rejects(
    saveWorkItemDocument({
      db: new Db(wrongRevisionSeed), bucket: bucketForDocument(), actor, input: documentInput(), now,
    }),
    /không thuộc cùng đầu việc/,
  );

  for (const revisionOverride of [
    { id: "rev_forged" },
    { revisionNo: 2 },
  ]) {
    const forgedSeed = seed();
    Object.assign(forgedSeed[`${workItemPath}/revisions/rev_first`], revisionOverride);
    const input = documentInput({ purpose: "final_result", direction: "incoming" });
    input.reopenForRevision = false;
    await assert.rejects(
      saveWorkItemDocument({
        db: new Db(forgedSeed), bucket: bucketForDocument({ input }), actor, input, now,
      }),
      /không thuộc cùng đầu việc|revision hiện hành/,
    );
  }
});

test("editor không được lưu vào đầu việc của người khác và revision lệch bị chặn", async () => {
  await assert.rejects(
    saveWorkItemDocument({
      db: new Db(seed({ workItem: {
        assigneeUid: "editor-2",
        assigneeName: "Người khác",
        assignees: { "editor-2": "Người khác" },
      } })),
      bucket: bucketForDocument(),
      actor,
      input: documentInput(),
      now,
    }),
    /không phải người phụ trách/,
  );
  const input = documentInput();
  input.expectedStateRevision = 4;
  await assert.rejects(
    saveWorkItemDocument({ db: new Db(seed()), bucket: bucketForDocument(), actor, input, now }),
    error => error.code === "failed-precondition" && error.details.actualRevision === 5,
  );
});

test("không cho văn bản tự phản hồi hoặc dùng file sai path/uploader", () => {
  const context = { projectId: "project-1", workItemId, documentId: "doc_feedback" };
  const input = documentInput().document;
  input.repliesToDocumentId = "doc_feedback";
  const normalized = normalizeDocument(input, context, "editor-1");
  assert.equal(normalized.repliesToDocumentId, "doc_feedback");
  const forged = documentInput().document;
  forged.files[0].storagePath = "private/projects/forged";
  assert.throws(() => normalizeDocument(forged, context, "editor-1"), /Đường dẫn hoặc người tải tệp/);
});

test("văn bản bắt buộc có file hoặc Link SharePoint hợp lệ", () => {
  const context = { projectId: "project-1", workItemId, documentId: "doc_feedback" };
  const empty = documentInput({ files: [] }).document;
  assert.throws(
    () => normalizeDocument(empty, context, actor.uid),
    /ít nhất một tệp hoặc Link SharePoint/,
  );

  for (const invalidUrl of [
    "http://dacvn.sharepoint.com/sites/DLegal/tai-lieu.pdf",
    "javascript:alert(1)",
    "https://user:pass@dacvn.sharepoint.com/sites/DLegal/tai-lieu.pdf",
    "https://dacvn.sharepoint.com:8443/sites/DLegal/tai-lieu.pdf",
    "https://sharepoint.com/tai-lieu.pdf",
    "https://evilsharepoint.com/tai-lieu.pdf",
    "https://dacvn.sharepoint.com.evil.example/tai-lieu.pdf",
    `https://dacvn.sharepoint.com/${"a".repeat(2050)}`,
    "https://dacvn.sharepoint.com/sites/DLegal/\u0000tai-lieu.pdf",
  ]) {
    assert.throws(
      () => normalizeDocument(
        { ...empty, sharePointUrl: invalidUrl },
        context,
        actor.uid,
      ),
      /Link SharePoint|HTTPS thuộc SharePoint/,
      `URL phải bị chặn: ${invalidUrl.slice(0, 80)}`,
    );
  }
});

test("chỉ văn bản đến mới được mở lại đầu việc đã hoàn thành", async () => {
  const input = documentInput({ direction: "outgoing" });
  await assert.rejects(
    saveWorkItemDocument({ db: new Db(seed()), bucket: bucketForDocument(), actor, input, now }),
    /Chỉ văn bản đến/,
  );
});

test("không chốt document khi Storage metadata không khớp descriptor", async () => {
  for (const bucket of [
    bucketForDocument({ customMetadata: { originalName: "tep-khac.pdf" } }),
    bucketForDocument({ customMetadata: { projectMarkerId: "active_forged" } }),
    bucketForDocument({ customMetadata: { uploaderUid: "editor-2" } }),
    bucketForDocument({ customMetadata: { classification: "restricted" } }),
    bucketForDocument({ metadata: { generation: "1789000000000002" } }),
    bucketForDocument({ metadata: { md5Hash: "YWJjZGVmZ2hpamtsbW5vcA==" } }),
  ]) {
    const db = new Db(seed());
    await assert.rejects(
      saveWorkItemDocument({ db, bucket, actor, input: documentInput(), now }),
      /Metadata tệp tải lên không khớp/,
    );
    assert.equal(db.docs.has(`${workItemPath}/documents/doc_feedback`), false);
  }
});

test("document bắt buộc generation và MD5 trước khi kiểm tra Storage", async () => {
  for (const override of [{ generation: undefined }, { md5Hash: undefined }]) {
    const input = documentInput();
    Object.assign(input.document.files[0], override);
    await assert.rejects(
      saveWorkItemDocument({ db: new Db(seed()), bucket: bucketForDocument(), actor, input, now }),
      /Phiên bản tệp|Checksum tệp/,
    );
  }
});

test("không xác nhận Storage hoặc chốt document khi marker dự án đã bị xóa", async () => {
  const data = seed();
  delete data[`dlegal_active_projects/${projectMarkerIdForProject("project-1")}`];
  const bucket = bucketForDocument();
  await assert.rejects(
    saveWorkItemDocument({ db: new Db(data), bucket, actor, input: documentInput(), now }),
    /Dự án không còn hoạt động/,
  );
  assert.equal(bucket.calls.setMetadata.length, 0);
});

test("transaction chặn chốt document nếu dự án bị xóa sau bước xác minh Storage", async () => {
  const db = new Db(seed());
  const markerPath = `dlegal_active_projects/${projectMarkerIdForProject("project-1")}`;
  const bucket = bucketForDocument({ afterSetMetadata: async () => db.docs.delete(markerPath) });
  await assert.rejects(
    saveWorkItemDocument({ db, bucket, actor, input: documentInput(), now }),
    /Dự án không còn hoạt động/,
  );
  assert.equal(db.docs.has(`${workItemPath}/documents/doc_feedback`), false);
});

test("mã dự án Unicode hợp lệ cho Storage path nhưng dấu gạch chéo bị chặn", () => {
  assert.equal(storageProjectId("Dự án KCN 1"), "Dự án KCN 1");
  assert.throws(() => storageProjectId("Dự án/sai"), /Mã dự án không hợp lệ/);
});
