"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { Timestamp } = require("firebase-admin/firestore");
const { PERMISSIONS } = require("../src/permissions");
const {
  createSharedResourceUploadUrl,
  createSharedResourceDownloadUrl,
  expectedStoragePath,
  finalizeSharedResourceSignedUpload,
  finalizeSharedResourceUpload,
  normalizeSharedResourceUpload,
} = require("../src/shared-resources");

function uploadInput(overrides = {}) {
  return {
    scope: "library",
    resourceId: "shared-resource-1",
    fileId: "file-1",
    title: "Thông tư mẫu",
    type: "Văn bản",
    source: "Nguồn nội bộ",
    stage: "Quy hoạch",
    group: "Biểu mẫu",
    documentNumber: "43/2025/TT-BXD",
    field: "Quy hoạch",
    basis: "Luật Xây dựng",
    issueDate: "15/07/2025",
    effectiveDate: "01/01/2026",
    name: "Thong-tu-mau.pdf",
    contentType: "application/pdf",
    size: 4096,
    generation: "1789000000000001",
    md5Hash: "MDEyMzQ1Njc4OWFiY2RlZg==",
    ...overrides,
  };
}

function fakeDb() {
  const documents = new Map();
  return {
    documents,
    collection(collectionName) {
      assert.equal(collectionName, "dlegal_shared_resources");
      return {
        doc(id) {
          return {
            async create(data) {
              if (documents.has(id)) {
                const error = new Error("already exists");
                error.code = 6;
                throw error;
              }
              documents.set(id, data);
            },
            async get() {
              return {
                exists: documents.has(id),
                data: () => documents.get(id),
              };
            },
          };
        },
      };
    },
  };
}

function fakeBucket(input, options = {}) {
  const path = expectedStoragePath(input.scope, input.resourceId, input.fileId);
  const state = {
    name: path,
    contentType: input.contentType,
    size: String(input.size),
    generation: input.generation,
    metageneration: "7",
    md5Hash: input.md5Hash,
    timeCreated: "2026-08-03T08:30:00.000Z",
    metadata: {
      scope: input.scope,
      resourceId: input.resourceId,
      fileId: input.fileId,
      originalName: input.name,
      uploaderUid: "editor-1",
      classification: "internal",
      ...(options.metadata || {}),
    },
  };
  const calls = { signed: [], setMetadata: [] };
  return {
    calls,
    state,
    file(requestedPath) {
      assert.equal(requestedPath, path);
      return {
        async exists() {
          return [options.exists !== false];
        },
        async getMetadata() {
          return [{
            ...state,
            metadata: { ...state.metadata },
          }];
        },
        async setMetadata(next) {
          calls.setMetadata.push(next);
          state.metadata = { ...state.metadata, ...(next.metadata || {}) };
        },
        async getSignedUrl(options) {
          calls.signed.push(options);
          return ["https://storage.example/signed-short-lived"];
        },
      };
    },
  };
}

test("signed upload URL is constrained and can be finalized", async () => {
  const input = uploadInput();
  const intent = {
    scope: input.scope,
    resourceId: input.resourceId,
    fileId: input.fileId,
    name: input.name,
    contentType: input.contentType,
    size: input.size,
  };
  const actor = {
    uid: "editor-1",
    role: "editor",
    permissions: [PERMISSIONS.WORKSPACE_ACCESS, PERMISSIONS.LIBRARY_UPLOAD],
  };
  const signedBucket = fakeBucket(input, { exists: false });
  const signed = await createSharedResourceUploadUrl({
    db: fakeDb(),
    bucket: signedBucket,
    actor,
    input: intent,
    nowMs: Date.parse("2026-08-03T09:00:00.000Z"),
  });
  assert.equal(signed.url, "https://storage.example/signed-short-lived");
  assert.equal(signed.expiresAt, "2026-08-03T09:10:00.000Z");
  assert.equal(signed.headers["x-goog-if-generation-match"], "0");
  assert.equal(signed.headers["x-goog-meta-uploaderuid"], "editor-1");
  assert.equal(signedBucket.calls.signed[0].action, "write");

  const finalizedDb = fakeDb();
  const finalizedBucket = fakeBucket(input, {
    metadata: {
      resourceId: undefined,
      fileId: undefined,
      originalName: undefined,
      uploaderUid: undefined,
      resourceid: input.resourceId,
      fileid: input.fileId,
      originalnameencoded: encodeURIComponent(input.name),
      uploaderuid: actor.uid,
    },
  });
  const result = await finalizeSharedResourceSignedUpload({
    db: finalizedDb,
    bucket: finalizedBucket,
    actor,
    input: {
      ...intent,
      title: input.title,
      type: input.type,
      source: input.source,
      stage: input.stage,
      group: input.group,
      documentNumber: input.documentNumber,
      field: input.field,
      basis: input.basis,
      issueDate: input.issueDate,
      effectiveDate: input.effectiveDate,
    },
    now: Timestamp.fromDate(new Date("2026-08-03T09:01:00.000Z")),
  });
  assert.equal(result.resource.id, input.resourceId);
  assert.equal(finalizedDb.documents.get(input.resourceId).file.md5Hash, input.md5Hash);
});

test("chuẩn hóa tài liệu dùng chung không cho phép storage path thô", () => {
  const normalized = normalizeSharedResourceUpload(uploadInput());
  assert.equal(normalized.scope, "library");
  assert.equal(normalized.title, "Thông tư mẫu");
  assert.equal(normalized.documentNumber, "43/2025/TT-BXD");
  assert.equal(normalized.effectiveDate, "01/01/2026");
  assert.throws(
    () => normalizeSharedResourceUpload(uploadInput({ storagePath: "private/forged" })),
    /không được hỗ trợ/,
  );
  assert.throws(
    () => normalizeSharedResourceUpload(uploadInput({ scope: "project" })),
    /Khu vực lưu tài liệu không hợp lệ/,
  );
});

test("chỉ Owner/Admin được thay workbook Pháp lý Chủ đầu tư", async () => {
  const input = uploadInput({
    scope: "internal",
    title: "Cẩm nang pháp lý Chủ đầu tư",
    type: "Workbook cẩm nang pháp lý",
    source: "DLegal",
    stage: "Pháp lý Chủ đầu tư",
    group: "statutory-guide-en",
    name: "guide.xlsx",
    contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const editor = {
    uid: "editor-1",
    role: "editor",
    permissions: [PERMISSIONS.WORKSPACE_ACCESS, PERMISSIONS.INTERNAL_DATA_UPLOAD],
  };
  await assert.rejects(
    () => finalizeSharedResourceUpload({
      db: fakeDb(),
      bucket: fakeBucket(input, { metadata: { uploaderUid: editor.uid } }),
      actor: editor,
      input,
    }),
    error => error?.code === "permission-denied",
  );

  const admin = { ...editor, role: "admin" };
  const result = await finalizeSharedResourceUpload({
    db: fakeDb(),
    bucket: fakeBucket(input, { metadata: { uploaderUid: admin.uid } }),
    actor: admin,
    input,
  });
  assert.equal(result.resource.group, "statutory-guide-en");
});

test("chỉ người có quyền được xác nhận upload và token tải lâu dài bị gỡ", async () => {
  const input = uploadInput();
  const db = fakeDb();
  const bucket = fakeBucket(input, {
    metadata: { firebaseStorageDownloadTokens: "legacy-token" },
  });
  const actor = {
    uid: "editor-1",
    role: "editor",
    permissions: [PERMISSIONS.WORKSPACE_ACCESS, PERMISSIONS.LIBRARY_UPLOAD],
  };
  const result = await finalizeSharedResourceUpload({
    db,
    bucket,
    actor,
    input,
    now: Timestamp.fromDate(new Date("2026-08-03T09:00:00.000Z")),
  });
  assert.equal(result.resource.id, input.resourceId);
  assert.equal(result.resource.file.storagePath, expectedStoragePath("library", input.resourceId, input.fileId));
  assert.equal(bucket.state.metadata.finalized, "true");
  assert.equal(bucket.state.metadata.firebaseStorageDownloadTokens, null);
  assert.equal(db.documents.get(input.resourceId).createdBy, "editor-1");
  assert.equal(db.documents.get(input.resourceId).documentNumber, "43/2025/TT-BXD");
  assert.equal(db.documents.get(input.resourceId).basis, "Luật Xây dựng");

  await assert.rejects(
    finalizeSharedResourceUpload({
      db: fakeDb(),
      bucket: fakeBucket(uploadInput({ scope: "internal" })),
      actor,
      input: uploadInput({ scope: "internal" }),
    }),
    error => error.code === "permission-denied",
  );
});

test("liên kết tải tài liệu dùng chung có thời hạn và chỉ dùng tệp đã chốt", async () => {
  const input = uploadInput();
  const db = fakeDb();
  const bucket = fakeBucket(input, { metadata: { finalized: "true" } });
  await finalizeSharedResourceUpload({
    db,
    bucket,
    actor: {
      uid: "editor-1",
      role: "editor",
      permissions: [PERMISSIONS.WORKSPACE_ACCESS, PERMISSIONS.LIBRARY_UPLOAD],
    },
    input,
    now: Timestamp.fromDate(new Date("2026-08-03T09:00:00.000Z")),
  });
  const result = await createSharedResourceDownloadUrl({
    db,
    bucket,
    input: { resourceId: input.resourceId, fileId: input.fileId },
    nowMs: Date.parse("2026-08-03T10:00:00.000Z"),
  });
  assert.equal(result.url, "https://storage.example/signed-short-lived");
  assert.equal(result.expiresAt, "2026-08-03T10:02:00.000Z");
  assert.equal(bucket.calls.signed.length, 1);
  assert.equal(bucket.calls.signed[0].queryParams.generation, input.generation);
});
