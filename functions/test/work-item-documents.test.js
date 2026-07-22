"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeDocument, saveWorkItemDocument, storageProjectId } = require("../src/work-item-documents");
const { projectMarkerIdForProject } = require("../src/deleted-projects");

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
    };
    const result = await worker(transaction);
    for (const write of writes) {
      if (write.type === "create" && this.docs.has(write.ref.path)) throw new Error("duplicate");
      const previous = this.docs.get(write.ref.path) || {};
      this.docs.set(write.ref.path, write.type === "update" ? { ...previous, ...write.data } : write.data);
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
    status: "completed",
    stateRevision: 5,
    assigneeUid: "editor-1",
    assigneeName: "Trần Dũng",
    completedAt: new Date("2026-07-20T00:00:00.000Z"),
    completedBy: "editor-1",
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
      id: "org_so_xay_dung",
      name: "Sở Xây dựng Đà Nẵng",
      status: overrides.organizationStatus || "active",
    },
    [`${workItemPath}/documents/doc_submission`]: {
      id: "doc_submission",
      workItemId,
    },
    [`${workItemPath}/revisions/rev_first`]: {
      id: "rev_first",
      workItemId,
    },
  };
}

function bucketForDocument(overrides = {}) {
  const input = documentInput();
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
  const calls = { setMetadata: [] };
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
  assert.equal(result.document.createdAt, now.toISOString());
  assert.equal(db.docs.get(workItemPath).status, "revision_required");
  assert.equal(db.docs.get(workItemPath).lastEventId, "evt_document");
  assert.equal(db.docs.get(`${workItemPath}/events/evt_document`).documentId, "doc_feedback");
  assert.deepEqual(bucket.calls.setMetadata[0].preconditions, {
    ifGenerationMatch: 1789000000000001,
    ifMetagenerationMatch: 3,
  });
  assert.equal(bucket.state.metadata.finalized, "true");
  assert.equal("firebaseStorageDownloadTokens" in bucket.state.metadata, false);
});

test("organization đã lưu trữ và liên kết khác đầu việc đều bị chặn", async () => {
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
});

test("editor không được lưu vào đầu việc của người khác và revision lệch bị chặn", async () => {
  await assert.rejects(
    saveWorkItemDocument({
      db: new Db(seed({ workItem: { assigneeUid: "editor-2" } })),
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
