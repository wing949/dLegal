"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const {
  DOWNLOAD_TTL_MS,
  createWorkItemDownloadUrl: createWorkItemDownloadUrlRecord,
  encodeRfc5987,
  expectedWorkItemStoragePath,
  finalizeWorkItemUpload,
  normalizeFinalizeWorkItemUploadRequest,
  normalizeWorkItemFileRequest,
  normalizeStorageProjectId,
} = require("../src/project-files");
const { projectMarkerIdForProject } = require("../src/deleted-projects");

function createWorkItemDownloadUrl(input) {
  return createWorkItemDownloadUrlRecord({
    actor: { uid: "owner-1", role: "owner", permissions: ["workspace.access"] },
    ...input,
  });
}

function fakeDb(record, options = {}) {
  const projectId = String(options.projectId || record?.projectId || "project-1");
  const markerId = projectMarkerIdForProject(projectId);
  return {
    collection(collectionName) {
      if (collectionName === "dlegal_active_projects") {
        return {
          doc(requestedMarkerId) {
            assert.equal(requestedMarkerId, markerId);
            return {
              async get() {
                return {
                  exists: options.markerExists !== false,
                  data: () => ({
                    schemaVersion: 1,
                    id: markerId,
                    projectId,
                    status: "active",
                    activatedAt: new Date("2026-07-22T00:00:00.000Z"),
                    activatedBy: "owner-1",
                    sourceStateRevision: 1,
                  }),
                };
              },
            };
          },
        };
      }
      assert.equal(collectionName, "dlegal_project_work_items");
      return {
        doc(workItemId) {
          return {
            id: workItemId,
            async get() {
              return {
                id: workItemId,
                exists: options.workItemExists !== false,
                data: () => ({
                  id: workItemId,
                  projectId,
                  projectMarkerId: options.projectMarkerId === undefined
                    ? markerId
                    : options.projectMarkerId,
                }),
              };
            },
            collection(recordCollection) {
              return {
                doc(recordId) {
                  return {
                    async get() {
                      return {
                        exists: options.exists !== false && Boolean(record),
                        data: () => record && (options.preserveIdentity
                          ? { ...record }
                          : { ...record, id: recordId, workItemId }),
                        recordCollection,
                      };
                    },
                  };
                },
              };
            },
          };
        },
      };
    },
  };
}

function fakeBucket(path, descriptor, overrides = {}) {
  const calls = [];
  return {
    calls,
    file(requestedPath) {
      assert.equal(requestedPath, path);
      return {
        async exists() {
          return [overrides.exists !== false];
        },
        async getMetadata() {
          return [{
            name: path,
            contentType: descriptor.contentType,
            size: String(descriptor.size),
            generation: String(overrides.generation || descriptor.generation || "1789000000000001"),
            md5Hash: overrides.md5Hash || descriptor.md5Hash || "MDEyMzQ1Njc4OWFiY2RlZg==",
            metadata: {
              projectId: "project-1",
              projectMarkerId: projectMarkerIdForProject("project-1"),
              workItemId: "work-item-1",
              recordType: "revision",
              recordId: "revision-1",
              fileId: "file-1",
              originalName: descriptor.name,
              uploaderUid: descriptor.uploaderUid,
              classification: "restricted",
              finalized: "true",
              ...(overrides.customMetadata || {}),
            },
          }];
        },
        async getSignedUrl(options) {
          calls.push(options);
          return ["https://storage.example/signed-short-lived"];
        },
      };
    },
  };
}

test("chuẩn hóa yêu cầu tải không nhận raw storage path", () => {
  assert.deepEqual(normalizeWorkItemFileRequest({
    workItemId: "work-item-1",
    recordType: "revision",
    recordId: "revision-1",
    fileId: "file-1",
  }), {
    workItemId: "work-item-1",
    recordType: "revision",
    recordId: "revision-1",
    fileId: "file-1",
  });
  assert.throws(() => normalizeWorkItemFileRequest({
    workItemId: "work-item-1",
    recordType: "revision",
    recordId: "revision-1",
    fileId: "file-1",
    storagePath: "private/forged",
  }), /không được hỗ trợ/);
  assert.throws(() => normalizeWorkItemFileRequest({
    workItemId: "..",
    recordType: "revision",
    recordId: "revision-1",
    fileId: "file-1",
  }), /Mã đầu việc không hợp lệ/);
  assert.throws(() => normalizeWorkItemFileRequest({
    workItemId: "work%ZZ",
    recordType: "revision",
    recordId: "revision-1",
    fileId: "file-1",
  }), /Mã đầu việc không hợp lệ/);
  assert.equal(encodeRfc5987("Quy hoạch (R1)!.pdf"), "Quy%20ho%E1%BA%A1ch%20%28R1%29%21.pdf");
  assert.equal(normalizeStorageProjectId("Dự án KCN 1"), "Dự án KCN 1");
  assert.throws(() => normalizeStorageProjectId("Dự án/sai"), /Mã dự án không hợp lệ/);
});

function finalizeInput(overrides = {}) {
  return {
    workItemId: "work-item-1",
    recordType: "revision",
    recordId: "revision-1",
    fileId: "file-1",
    name: "Tờ trình R1.pdf",
    contentType: "application/pdf",
    size: 4096,
    generation: "1789000000000001",
    md5Hash: "MDEyMzQ1Njc4OWFiY2RlZg==",
    ...overrides,
  };
}

function finalizeDb({
  assigneeUid = "editor-1",
  assignees = { [assigneeUid]: "Người phụ trách" },
  recordExists = false,
  markerExists = true,
  projectAccessRole = "",
} = {}) {
  const workItem = {
    id: "work-item-1",
    projectId: "project-1",
    projectMarkerId: projectMarkerIdForProject("project-1"),
    assigneeUid,
    assignees,
  };
  return {
    collection(name) {
      if (name === "dlegal_active_projects") {
        return {
          doc(markerId) {
            assert.equal(markerId, projectMarkerIdForProject("project-1"));
            return {
              async get() {
                return {
                  exists: markerExists,
                  data: () => ({
                    schemaVersion: 1,
                    id: markerId,
                    projectId: "project-1",
                    status: "active",
                    activatedAt: new Date("2026-07-22T00:00:00.000Z"),
                    activatedBy: "owner-1",
                    sourceStateRevision: 1,
                  }),
                };
              },
            };
          },
        };
      }
      if (name === "dlegal_project_access") {
        return {
          doc() {
            return {
              async get() {
                return {
                  exists: Boolean(projectAccessRole),
                  data: () => ({
                    projectId: "project-1",
                    uid: "editor-1",
                    role: projectAccessRole,
                  }),
                };
              },
            };
          },
        };
      }
      if (name === "dlegal_role_policies") {
        return {
          doc() {
            return {
              async get() {
                return { exists: false, data: () => ({}) };
              },
            };
          },
        };
      }
      assert.equal(name, "dlegal_project_work_items");
      return {
        doc(workItemId) {
          assert.equal(workItemId, "work-item-1");
          return {
            id: workItemId,
            async get() {
              return { id: workItemId, exists: true, data: () => ({ ...workItem }) };
            },
            collection(group) {
              assert.equal(group, "revisions");
              return {
                doc(recordId) {
                  assert.equal(recordId, "revision-1");
                  return {
                    async get() {
                      return { exists: recordExists, data: () => ({ id: recordId }) };
                    },
                  };
                },
              };
            },
          };
        },
      };
    },
  };
}

function finalizeBucket(overrides = {}) {
  const input = finalizeInput();
  const path = expectedWorkItemStoragePath("project-1", input);
  const state = {
    name: path,
    contentType: input.contentType,
    size: String(input.size),
    generation: input.generation,
    metageneration: "7",
    md5Hash: input.md5Hash,
    timeCreated: "2026-07-22T09:59:00.000Z",
    metadata: {
      projectId: "project-1",
      projectMarkerId: projectMarkerIdForProject("project-1"),
      workItemId: input.workItemId,
      recordType: input.recordType,
      recordId: input.recordId,
      fileId: input.fileId,
      originalName: input.name,
      uploaderUid: "editor-1",
      classification: "internal",
      firebaseStorageDownloadTokens: "persistent-token",
      ...(overrides.customMetadata || {}),
    },
    ...(overrides.metadata || {}),
  };
  const calls = { setMetadata: [], getMetadata: 0 };
  return {
    calls,
    state,
    file(requestedPath) {
      assert.equal(requestedPath, path);
      return {
        async getMetadata() {
          calls.getMetadata += 1;
          return [{ ...state, metadata: { ...state.metadata } }];
        },
        async setMetadata(patch, preconditions) {
          calls.setMetadata.push({ patch, preconditions });
          if (overrides.setMetadataError) throw overrides.setMetadataError;
          state.metadata = Object.fromEntries(Object.entries(patch.metadata || {})
            .filter(([, value]) => value !== null));
          state.metageneration = String(Number(state.metageneration) + 1);
          return [{ ...state, metadata: { ...state.metadata } }];
        },
      };
    },
  };
}

test("RPC xác nhận upload xóa token lâu dài và khóa object bằng precondition", async () => {
  const bucket = finalizeBucket();
  const result = await finalizeWorkItemUpload({
    db: finalizeDb(),
    bucket,
    actor: { uid: "editor-1", role: "editor" },
    input: finalizeInput(),
  });
  assert.equal(result.file.storagePath, expectedWorkItemStoragePath("project-1", finalizeInput()));
  assert.equal(result.file.uploadedAt, "2026-07-22T09:59:00.000Z");
  assert.equal(bucket.calls.setMetadata.length, 1);
  assert.deepEqual(bucket.calls.setMetadata[0].preconditions, {
    ifGenerationMatch: 1789000000000001,
    ifMetagenerationMatch: 7,
  });
  assert.equal(bucket.calls.setMetadata[0].patch.metadata.firebaseStorageDownloadTokens, null);
  assert.equal(bucket.state.metadata.finalized, "true");
  assert.equal("firebaseStorageDownloadTokens" in bucket.state.metadata, false);
});

test("ký URL tải tệp bắt buộc actor có quyền workspace", async () => {
  const input = {
    workItemId: "work-item-1",
    recordType: "revision",
    recordId: "revision-1",
    fileId: "file-1",
  };
  await assert.rejects(
    createWorkItemDownloadUrlRecord({
      db: fakeDb({ projectId: "project-1", files: [] }),
      bucket: fakeBucket("unused", {}),
      input,
    }),
    /không có quyền xem tệp đầu việc/i,
  );
});

test("Chuyên viên theo dự án được xác nhận tệp của đầu việc được giao", async () => {
  const bucket = finalizeBucket();
  const result = await finalizeWorkItemUpload({
    db: finalizeDb({ projectAccessRole: "editor" }),
    bucket,
    actor: {
      uid: "editor-1",
      role: "viewer",
      permissions: ["workspace.access"],
    },
    input: finalizeInput(),
  });

  assert.equal(result.ok, true);
  assert.equal(bucket.calls.setMetadata.length, 1);
});

test("RPC xác nhận upload chặn metadata giả mạo và lỗi cạnh tranh", async () => {
  for (const customMetadata of [
    { originalName: "Tệp khác.pdf" },
    { projectMarkerId: "active_forged" },
    { uploaderUid: "editor-2" },
    { classification: "restricted" },
    { recordId: "revision-khac" },
  ]) {
    const bucket = finalizeBucket({ customMetadata });
    await assert.rejects(
      finalizeWorkItemUpload({
        db: finalizeDb(),
        bucket,
        actor: { uid: "editor-1", role: "editor" },
        input: finalizeInput(),
      }),
      /Metadata tệp tải lên không khớp/,
    );
    assert.equal(bucket.calls.setMetadata.length, 0);
  }
  const raced = finalizeBucket({ setMetadataError: Object.assign(new Error("precondition"), { code: 412 }) });
  await assert.rejects(
    finalizeWorkItemUpload({
      db: finalizeDb(),
      bucket: raced,
      actor: { uid: "editor-1", role: "editor" },
      input: finalizeInput(),
    }),
    /đã thay đổi trong lúc xác nhận/,
  );
});

test("yêu cầu xác nhận upload bắt buộc generation và MD5 hợp lệ", () => {
  assert.equal(normalizeFinalizeWorkItemUploadRequest(finalizeInput()).fileId, "file-1");
  assert.throws(
    () => normalizeFinalizeWorkItemUploadRequest(finalizeInput({ generation: "" })),
    /Phiên bản tệp/,
  );
  assert.throws(
    () => normalizeFinalizeWorkItemUploadRequest(finalizeInput({ md5Hash: "không-hợp-lệ" })),
    /Checksum tệp/,
  );
});

test("RPC không finalize upload khi marker dự án đã bị xóa", async () => {
  const bucket = finalizeBucket();
  await assert.rejects(
    finalizeWorkItemUpload({
      db: finalizeDb({ markerExists: false }),
      bucket,
      actor: { uid: "editor-1", role: "editor" },
      input: finalizeInput(),
    }),
    /Dự án không còn hoạt động/,
  );
  assert.equal(bucket.calls.getMetadata, 0);
  assert.equal(bucket.calls.setMetadata.length, 0);
});

test("liên kết tải chỉ được ký khi descriptor và Storage metadata khớp", async () => {
  const input = {
    workItemId: "work-item-1",
    recordType: "revision",
    recordId: "revision-1",
    fileId: "file-1",
  };
  const descriptor = {
    id: "file-1",
    name: "Tờ trình R1.pdf",
    storagePath: expectedWorkItemStoragePath("project-1", input),
    contentType: "application/pdf",
    size: 4096,
    uploaderUid: "editor-1",
  };
  const record = { projectId: "project-1", files: [descriptor] };
  const bucket = fakeBucket(descriptor.storagePath, descriptor);
  const nowMs = Date.UTC(2026, 6, 22, 8, 0, 0);
  const result = await createWorkItemDownloadUrl({
    db: fakeDb(record),
    bucket,
    input,
    nowMs,
  });
  assert.equal(result.url, "https://storage.example/signed-short-lived");
  assert.equal(result.expiresAt, new Date(nowMs + DOWNLOAD_TTL_MS).toISOString());
  assert.equal(bucket.calls.length, 1);
  assert.equal(bucket.calls[0].version, "v4");
  assert.equal(bucket.calls[0].expires, nowMs + DOWNLOAD_TTL_MS);
  assert.deepEqual(bucket.calls[0].queryParams, { generation: "1789000000000001" });
  assert.match(bucket.calls[0].responseDisposition, /T%E1%BB%9D%20tr%C3%ACnh%20R1\.pdf/);

  const forgedBucket = fakeBucket(descriptor.storagePath, descriptor, {
    customMetadata: { workItemId: "another-work-item" },
  });
  await assert.rejects(
    createWorkItemDownloadUrl({ db: fakeDb(record), bucket: forgedBucket, input, nowMs }),
    /Metadata tệp không khớp/,
  );
});

test("không ký URL khi descriptor trỏ sai đường dẫn", async () => {
  const input = {
    workItemId: "work-item-1",
    recordType: "document",
    recordId: "document-1",
    fileId: "file-1",
  };
  const descriptor = {
    id: "file-1",
    name: "Kết quả.pdf",
    storagePath: "private/projects/project-1/work-items/work-item-1/document/forged/file-1",
    contentType: "application/pdf",
    size: 1024,
    uploaderUid: "editor-1",
  };
  await assert.rejects(
    createWorkItemDownloadUrl({
      db: fakeDb({ projectId: "project-1", files: [descriptor] }),
      bucket: fakeBucket(descriptor.storagePath, descriptor),
      input,
    }),
    /Đường dẫn tệp không khớp/,
  );
});

test("không ký URL khi dự án đã bị xóa hoặc marker đầu việc không hợp lệ", async () => {
  const input = {
    workItemId: "work-item-1",
    recordType: "revision",
    recordId: "revision-1",
    fileId: "file-1",
  };
  const descriptor = {
    id: "file-1",
    name: "Tệp dự án đã xóa.pdf",
    storagePath: expectedWorkItemStoragePath("project-1", input),
    contentType: "application/pdf",
    size: 2048,
    uploaderUid: "editor-1",
  };
  const record = { projectId: "project-1", files: [descriptor] };
  const deletedBucket = fakeBucket(descriptor.storagePath, descriptor);

  await assert.rejects(
    createWorkItemDownloadUrl({
      db: fakeDb(record, { markerExists: false }),
      bucket: deletedBucket,
      input,
    }),
    /Dự án không còn hoạt động/,
  );
  assert.equal(deletedBucket.calls.length, 0);

  await assert.rejects(
    createWorkItemDownloadUrl({
      db: fakeDb(record, { projectMarkerId: "active_forged" }),
      bucket: deletedBucket,
      input,
    }),
    /Marker hoạt động của đầu việc không khớp/,
  );
  assert.equal(deletedBucket.calls.length, 0);
});

test("không ký URL khi hồ sơ, tệp hoặc object không tồn tại", async () => {
  const input = {
    workItemId: "work-item-1",
    recordType: "revision",
    recordId: "revision-1",
    fileId: "file-1",
  };
  const descriptor = {
    id: "file-1",
    name: "Tệp kiểm thử.pdf",
    storagePath: expectedWorkItemStoragePath("project-1", input),
    contentType: "application/pdf",
    size: 2048,
    uploaderUid: "editor-1",
  };
  await assert.rejects(
    createWorkItemDownloadUrl({
      db: fakeDb(null, { exists: false }),
      bucket: fakeBucket(descriptor.storagePath, descriptor),
      input,
    }),
    /Không tìm thấy hồ sơ/,
  );
  await assert.rejects(
    createWorkItemDownloadUrl({
      db: fakeDb({ projectId: "project-1", files: [] }),
      bucket: fakeBucket(descriptor.storagePath, descriptor),
      input,
    }),
    /Không tìm thấy tệp/,
  );
  await assert.rejects(
    createWorkItemDownloadUrl({
      db: fakeDb({ projectId: "project-1", files: [descriptor] }),
      bucket: fakeBucket(descriptor.storagePath, descriptor, { exists: false }),
      input,
    }),
    /không còn tồn tại/,
  );
});

test("không ký URL khi identity, tên gốc hoặc checksum không khớp", async () => {
  const input = {
    workItemId: "work-item-1",
    recordType: "revision",
    recordId: "revision-1",
    fileId: "file-1",
  };
  const descriptor = {
    id: "file-1",
    name: "Tệp kiểm thử.pdf",
    storagePath: expectedWorkItemStoragePath("project-1", input),
    contentType: "application/pdf",
    size: 2048,
    uploaderUid: "editor-1",
    generation: "1789000000000001",
    md5Hash: "MDEyMzQ1Njc4OWFiY2RlZg==",
  };
  await assert.rejects(
    createWorkItemDownloadUrl({
      db: fakeDb({ id: "record-khac", workItemId: "work-item-1", projectId: "project-1", files: [descriptor] }, {
        preserveIdentity: true,
      }),
      bucket: fakeBucket(descriptor.storagePath, descriptor),
      input,
    }),
    /Liên kết hồ sơ tệp không hợp lệ/,
  );
  await assert.rejects(
    createWorkItemDownloadUrl({
      db: fakeDb({ projectId: "project-1", files: [descriptor] }),
      bucket: fakeBucket(descriptor.storagePath, descriptor, {
        customMetadata: { originalName: "Tệp khác.pdf" },
      }),
      input,
    }),
    /Metadata tệp không khớp/,
  );
  await assert.rejects(
    createWorkItemDownloadUrl({
      db: fakeDb({ projectId: "project-1", files: [descriptor] }),
      bucket: fakeBucket(descriptor.storagePath, descriptor, { md5Hash: "khac" }),
      input,
    }),
    /Metadata tệp không khớp/,
  );
  await assert.rejects(
    createWorkItemDownloadUrl({
      db: fakeDb({ projectId: "project-1", files: [descriptor] }),
      bucket: fakeBucket(descriptor.storagePath, descriptor, {
        customMetadata: { firebaseStorageDownloadTokens: "persistent-token" },
      }),
      input,
    }),
    /Metadata tệp không khớp/,
  );
});

test("ký URL cho hồ sơ document với metadata khớp", async () => {
  const input = {
    workItemId: "work-item-1",
    recordType: "document",
    recordId: "document-1",
    fileId: "file-1",
  };
  const descriptor = {
    id: "file-1",
    name: "Kết quả (đã duyệt).pdf",
    storagePath: expectedWorkItemStoragePath("project-1", input),
    contentType: "application/pdf",
    size: 1234,
    uploaderUid: "editor-1",
  };
  const bucket = fakeBucket(descriptor.storagePath, descriptor, {
    customMetadata: { recordType: "document", recordId: "document-1" },
  });
  const result = await createWorkItemDownloadUrl({
    db: fakeDb({ projectId: "project-1", files: [descriptor] }),
    bucket,
    input,
  });
  assert.match(result.url, /^https:\/\//);
  assert.match(bucket.calls[0].responseDisposition, /%28%C4%91%C3%A3%20duy%E1%BB%87t%29/);
});
