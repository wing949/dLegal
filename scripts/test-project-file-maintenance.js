"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const maintenance = require("../api/_project-file-maintenance");
const endpoint = require("../api/project-file-maintenance");
const { tombstoneIdForProject } = require("../functions/src/deleted-projects");

const {
  ORPHAN_MIN_AGE_MS,
  inspectDescriptor,
  inspectStorageObject,
  mapLimit,
  parseAcceptanceResultStoragePath,
  parseWorkItemStoragePath,
  writeFinding,
} = maintenance.__test__;

const NOW_MS = Date.parse("2026-07-22T12:00:00.000Z");
const STORAGE_PATH = "private/projects/project-1/work-items/work-1/revision/rev-1/file-1";

function descriptor(overrides = {}) {
  return {
    id: "file-1",
    name: "To-trinh.pdf",
    storagePath: STORAGE_PATH,
    contentType: "application/pdf",
    size: 128,
    uploadedAt: "2026-07-18T12:00:00.000Z",
    uploaderUid: "editor-1",
    ...overrides,
  };
}

function metadata(overrides = {}) {
  return {
    size: "128",
    contentType: "application/pdf",
    generation: "123456",
    md5Hash: "abc123==",
    timeCreated: new Date(NOW_MS - ORPHAN_MIN_AGE_MS - 60_000).toISOString(),
    metadata: {
      projectId: "project-1",
      projectMarkerId: "active_cHJvamVjdC0x",
      workItemId: "work-1",
      recordType: "revision",
      recordId: "rev-1",
      fileId: "file-1",
      originalName: "To-trinh.pdf",
      uploaderUid: "editor-1",
      classification: "restricted",
      finalized: "true",
    },
    ...overrides,
  };
}

function recordSnapshot(overrides = {}) {
  const data = {
    id: "rev-1",
    projectId: "project-1",
    workItemId: "work-1",
    files: [descriptor()],
    ...overrides,
  };
  return {
    id: data.id,
    exists: true,
    ref: { path: `dlegal_project_work_items/work-1/revisions/${data.id}` },
    data: () => data,
  };
}

function storageFile(fileMetadata = metadata(), overrides = {}) {
  const calls = { getMetadata: 0, delete: [] };
  return {
    name: STORAGE_PATH,
    calls,
    async getMetadata() {
      calls.getMetadata += 1;
      if (overrides.getMetadataError) throw overrides.getMetadataError;
      return [fileMetadata];
    },
    async delete(options) {
      calls.delete.push(options);
      if (overrides.deleteError) throw overrides.deleteError;
    },
  };
}

function createMemoryDb({ groupDocs = {}, documentData = {} } = {}) {
  const values = new Map(Object.entries(documentData));
  const writes = [];
  const audits = [];
  const queryCalls = [];

  function ref(path) {
    return {
      path,
      id: path.split("/").pop(),
      async get() {
        return values.has(path)
          ? { exists: true, ref: this, id: this.id, data: () => values.get(path) }
          : { exists: false, ref: this, id: this.id, data: () => undefined };
      },
      async set(value, options) {
        const previous = values.get(path) || {};
        values.set(path, options?.merge ? { ...previous, ...value } : value);
        writes.push({ path, value, options });
      },
    };
  }

  return {
    writes,
    audits,
    queryCalls,
    values,
    doc: ref,
    async runTransaction(worker) {
      const pending = [];
      const result = await worker({
        get: reference => reference.get(),
        set: (reference, value, options) => pending.push({ reference, value, options }),
      });
      for (const write of pending) await write.reference.set(write.value, write.options);
      return result;
    },
    collection(name) {
      return {
        doc(id) {
          return ref(`${name}/${id}`);
        },
        async add(value) {
          audits.push({ collection: name, value });
          return ref(`${name}/generated-${audits.length}`);
        },
      };
    },
    collectionGroup(group) {
      const state = { group, cursor: "", limit: Infinity };
      const query = {
        orderBy() {
          return query;
        },
        startAfter(cursorRef) {
          state.cursor = String(cursorRef?.path || "");
          return query;
        },
        limit(value) {
          state.limit = value;
          return query;
        },
        async get() {
          queryCalls.push({ ...state });
          const docs = Array.from(groupDocs[group] || [])
            .filter((item) => !state.cursor || String(item.ref?.path || "") > state.cursor)
            .slice(0, state.limit);
          return { docs };
        },
      };
      return query;
    },
  };
}

test("không ghi finding cho dự án đang hoặc đã xóa vĩnh viễn", async () => {
  const projectId = "project-1";
  const deletionId = tombstoneIdForProject(projectId);
  for (const blockedPath of [
    `dlegal_deleted_projects/${deletionId}`,
    `dlegal_project_deletion_receipts/${deletionId}`,
  ]) {
    const db = createMemoryDb({ documentData: { [blockedPath]: { schemaVersion: 1 } } });
    const written = await writeFinding(db, {
      id: `finding-${blockedPath.split("/")[0]}`,
      projectId,
      kind: "descriptor_object_missing",
      direction: "firestore_to_storage",
    }, NOW_MS);
    assert.equal(written, false);
    assert.equal(
      [...db.values.keys()].some(path => path.startsWith("dlegal_file_integrity_findings/")),
      false,
    );
  }
});

function createResponse() {
  return {
    statusCode: 0,
    headers: {},
    body: null,
    setHeader(name, value) {
      this.headers[String(name).toLowerCase()] = String(value);
    },
    end(value) {
      this.body = JSON.parse(String(value));
    },
  };
}

test("chỉ nhận đúng cấu trúc đường dẫn tệp đầu việc", () => {
  assert.deepEqual(parseWorkItemStoragePath(STORAGE_PATH), {
    storagePath: STORAGE_PATH,
    projectId: "project-1",
    workItemId: "work-1",
    recordType: "revision",
    recordGroup: "revisions",
    recordId: "rev-1",
    fileId: "file-1",
  });
  assert.equal(parseWorkItemStoragePath("private/projects/project-1/rendering.png"), null);
  assert.equal(parseWorkItemStoragePath("private/projects/project-1/work-items/work-1/other/r/f"), null);
});

test("nhận diện và dọn tệp kết quả thủ tục không được bản ghi tham chiếu", async () => {
  const acceptancePath = "private/projects/project-1/acceptance-results/procedure-2-amendment_1/acceptance-file-1";
  assert.deepEqual(parseAcceptanceResultStoragePath(acceptancePath), {
    storagePath: acceptancePath,
    projectId: "project-1",
    itemId: "procedure-2-amendment_1",
    fileId: "acceptance-file-1",
    recordType: "acceptance-result",
  });
  const acceptanceMetadata = metadata({
    metadata: {
      projectid: "project-1",
      projectmarkerid: "active_cHJvamVjdC0x",
      acceptanceitemid: "procedure-2-amendment_1",
      fileid: "acceptance-file-1",
      uploaderuid: "editor-1",
      classification: "internal",
      finalized: "true",
    },
  });
  const file = storageFile(acceptanceMetadata);
  file.name = acceptancePath;
  const result = await inspectStorageObject({ db: createMemoryDb(), file, nowMs: NOW_MS, apply: true });
  assert.equal(result.deleted, true);
  assert.equal(result.finding.recordPath, "dlegal_project_acceptance_results/project-1__procedure-2-amendment_1");
});

test("giữ tệp kết quả original còn được bản ghi legacy tham chiếu", async () => {
  const storagePath = "private/projects/project-1/acceptance-results/procedure-1-original/legacy-file";
  const legacyMetadata = metadata({
    metadata: {
      projectid: "project-1",
      projectmarkerid: "active_cHJvamVjdC0x",
      acceptanceitemid: "procedure-1-original",
      fileid: "legacy-file",
      uploaderuid: "editor-1",
      classification: "internal",
      finalized: "true",
    },
  });
  const file = storageFile(legacyMetadata);
  file.name = storagePath;
  const db = createMemoryDb({
    documentData: {
      "dlegal_project_acceptance_results/project-1__procedure-1-original": {
        projectId: "project-1",
        itemId: "procedure-1-original",
        files: [{ id: "legacy-file", storagePath }],
      },
    },
  });
  const result = await inspectStorageObject({ db, file, nowMs: NOW_MS, apply: true });
  assert.equal(result.referenced, true);
  assert.equal(result.deleted, false);
  assert.equal(file.calls.delete.length, 0);
});

test("đối soát descriptor phát hiện object thiếu và metadata sai", async () => {
  const snapshot = recordSnapshot();
  const missing = await inspectDescriptor({
    bucket: {
      file: () => ({ getMetadata: async () => { throw Object.assign(new Error("missing"), { code: 404 }); } }),
    },
    snapshot,
    recordType: "revision",
    descriptor: descriptor(),
  });
  assert.equal(missing.healthy, false);
  assert.equal(missing.finding.kind, "descriptor_object_missing");

  const mismatch = await inspectDescriptor({
    bucket: { file: () => ({ getMetadata: async () => [metadata({ size: "999" })] }) },
    snapshot,
    recordType: "revision",
    descriptor: descriptor(),
  });
  assert.equal(mismatch.healthy, false);
  assert.equal(mismatch.finding.kind, "descriptor_metadata_mismatch");
  assert.deepEqual(mismatch.finding.details.fields, ["size"]);
});

test("descriptor hợp lệ được xác nhận mà không tạo finding", async () => {
  const result = await inspectDescriptor({
    bucket: { file: () => ({ getMetadata: async () => [metadata()] }) },
    snapshot: recordSnapshot(),
    recordType: "revision",
    descriptor: descriptor(),
  });
  assert.equal(result.healthy, true);
  assert.equal(result.finding, null);
});

test("maintenance phát hiện và thu hồi token tải xuống tái xuất hiện", async () => {
  const state = metadata({
    metageneration: "4",
    metadata: {
      ...metadata().metadata,
      firebaseStorageDownloadTokens: "token-tái-xuất-hiện",
    },
  });
  const calls = [];
  const file = {
    async getMetadata() {
      return [{ ...state, metadata: { ...state.metadata } }];
    },
    async setMetadata(patch, preconditions) {
      calls.push({ patch, preconditions });
      state.metadata = Object.fromEntries(Object.entries(patch.metadata || {})
        .filter(([, value]) => value !== null));
      state.metageneration = String(Number(state.metageneration) + 1);
    },
  };
  const result = await inspectDescriptor({
    bucket: { file: () => file },
    snapshot: recordSnapshot(),
    recordType: "revision",
    descriptor: descriptor(),
    apply: true,
  });
  assert.equal(result.healthy, true);
  assert.equal(result.remediated, true);
  assert.equal(result.finding.kind, "persistent_download_token_revoked");
  assert.equal(result.finding.status, "resolved");
  assert.deepEqual(calls[0].preconditions, {
    ifGenerationMatch: 123456,
    ifMetagenerationMatch: 4,
  });
  assert.equal(calls[0].patch.metadata.firebaseStorageDownloadTokens, null);
  assert.equal("firebaseStorageDownloadTokens" in state.metadata, false);
});

test("report-only chỉ ghi nhận token và không thay đổi Storage metadata", async () => {
  const tokenized = metadata({
    metageneration: "2",
    metadata: {
      ...metadata().metadata,
      firebaseStorageDownloadTokens: "persistent-token",
    },
  });
  const result = await inspectDescriptor({
    bucket: { file: () => ({ getMetadata: async () => [tokenized] }) },
    snapshot: recordSnapshot(),
    recordType: "revision",
    descriptor: descriptor(),
    apply: false,
  });
  assert.equal(result.healthy, false);
  assert.deepEqual(result.finding.details.fields, ["metadata.firebaseStorageDownloadTokens"]);
});

test("orphan quá 72 giờ chỉ được báo cáo khi apply tắt", async () => {
  const file = storageFile();
  const db = createMemoryDb();
  const result = await inspectStorageObject({ db, file, nowMs: NOW_MS, apply: false });
  assert.equal(result.finding.kind, "orphan_storage_object");
  assert.equal(result.finding.status, "open");
  assert.equal(result.deleted, false);
  assert.equal(file.calls.delete.length, 0);
  assert.equal(result.finding.details.eligibleForDeletion, true);
});

test("apply chỉ xóa orphan cũ có metadata và generation an toàn", async () => {
  const safeFile = storageFile();
  const db = createMemoryDb();
  const deleted = await inspectStorageObject({ db, file: safeFile, nowMs: NOW_MS, apply: true });
  assert.equal(deleted.deleted, true);
  assert.equal(deleted.finding.status, "deleted");
  assert.deepEqual(safeFile.calls.delete, [{ ifGenerationMatch: 123456 }]);

  const unsafeFile = storageFile(metadata({
    metadata: { ...metadata().metadata, recordId: "record-khac" },
  }));
  const unsafe = await inspectStorageObject({ db, file: unsafeFile, nowMs: NOW_MS, apply: true });
  assert.equal(unsafe.deleted, false);
  assert.equal(unsafe.finding.kind, "orphan_metadata_unsafe");
  assert.equal(unsafeFile.calls.delete.length, 0);
});

test("không xóa draft chưa đủ 72 giờ hoặc object còn được descriptor tham chiếu", async () => {
  const recentFile = storageFile(metadata({
    timeCreated: new Date(NOW_MS - ORPHAN_MIN_AGE_MS + 60_000).toISOString(),
  }));
  const emptyDb = createMemoryDb();
  const recent = await inspectStorageObject({ db: emptyDb, file: recentFile, nowMs: NOW_MS, apply: true });
  assert.equal(recent.young, true);
  assert.equal(recent.finding, null);
  assert.equal(recentFile.calls.delete.length, 0);

  const referencedFile = storageFile();
  const referencedDb = createMemoryDb({
    documentData: {
      "dlegal_project_work_items/work-1/revisions/rev-1": recordSnapshot().data(),
    },
  });
  const referenced = await inspectStorageObject({
    db: referencedDb,
    file: referencedFile,
    nowMs: NOW_MS,
    apply: true,
  });
  assert.equal(referenced.referenced, true);
  assert.equal(referenced.finding, null);
  assert.equal(referencedFile.calls.delete.length, 0);
});

test("mapLimit giữ đúng giới hạn đồng thời", async () => {
  let active = 0;
  let maximum = 0;
  const results = await mapLimit([1, 2, 3, 4, 5], 2, async (value) => {
    active += 1;
    maximum = Math.max(maximum, active);
    await new Promise((resolve) => setTimeout(resolve, 5));
    active -= 1;
    return value * 2;
  });
  assert.deepEqual(results, [2, 4, 6, 8, 10]);
  assert.equal(maximum, 2);
});

test("runner lưu cursor, findings summary và audit TTL mà không xóa ở mặc định", async () => {
  const snapshot = recordSnapshot();
  const db = createMemoryDb({
    groupDocs: { revisions: [snapshot] },
    documentData: {
      "dlegal_project_work_items/work-1/revisions/rev-1": snapshot.data(),
    },
  });
  const listedFile = storageFile();
  const bucket = {
    file: () => listedFile,
    async getFiles(options) {
      assert.equal(options.maxResults, 2);
      assert.equal(options.autoPaginate, false);
      return [[listedFile], null, {}];
    },
  };
  const result = await maintenance.runProjectFileMaintenance({
    db,
    bucket,
    nowMs: NOW_MS,
    batchSize: 2,
    concurrency: 1,
  });
  assert.equal(result.mode, "report-only");
  assert.equal(result.firestore.recordsScanned, 1);
  assert.equal(result.firestore.descriptorsChecked, 1);
  assert.equal(result.firestore.healthy, 1);
  assert.equal(result.storage.referenced, 1);
  assert.equal(result.storage.deleted, 0);
  assert.equal(db.values.get("dlegal_maintenance_state/project_file_integrity").firestoreGroup, "documents");
  assert.equal(db.values.get("dlegal_maintenance_state/project_file_integrity").firestoreCursorPath, "");
  assert.equal(db.audits.length, 1);
  assert.equal(db.audits[0].collection, "dlegal_access_audit");
  assert.ok(db.audits[0].value.expiresAt.toMillis() > NOW_MS);
});

test("runner giữ cursor khi đã lấy đủ batch", async () => {
  const first = recordSnapshot({ id: "rev-1", files: [] });
  const second = recordSnapshot({ id: "rev-2", files: [] });
  const db = createMemoryDb({ groupDocs: { revisions: [first, second] } });
  const bucket = { async getFiles() { return [[], null, {}]; }, file() { throw new Error("unused"); } };
  await maintenance.runProjectFileMaintenance({ db, bucket, nowMs: NOW_MS, batchSize: 2, concurrency: 1 });
  const state = db.values.get("dlegal_maintenance_state/project_file_integrity");
  assert.equal(state.firestoreGroup, "revisions");
  assert.equal(state.firestoreCursorPath, second.ref.path);
});

test("runner lưu page token và finding có TTL trong chế độ report-only", async () => {
  const db = createMemoryDb();
  const orphan = storageFile();
  const bucket = {
    file() {
      throw new Error("unused");
    },
    async getFiles() {
      return [[orphan], { pageToken: "opaque-next-page" }, {}];
    },
  };
  const result = await maintenance.runProjectFileMaintenance({
    db,
    bucket,
    nowMs: NOW_MS,
    batchSize: 5,
    concurrency: 1,
  });
  assert.equal(result.storage.findings, 1);
  assert.equal(result.storage.deleted, 0);
  assert.equal(orphan.calls.delete.length, 0);
  const state = db.values.get("dlegal_maintenance_state/project_file_integrity");
  assert.equal(state.storagePageToken, "opaque-next-page");
  const findingEntry = [...db.values.entries()].find(([path]) => (
    path.startsWith("dlegal_file_integrity_findings/")
  ));
  assert.ok(findingEntry, "Finding phải được ghi vào collection riêng");
  assert.equal(findingEntry[1].status, "open");
  assert.ok(findingEntry[1].expiresAt.toMillis() > NOW_MS);
});

test("endpoint bắt buộc CRON_SECRET, mặc định disabled và khi bật vẫn report-only", async () => {
  const noSecretHandler = endpoint.__test__.createProjectFileMaintenanceHandler({ env: {}, logger: {} });
  const noSecretResponse = createResponse();
  await noSecretHandler({ method: "GET", headers: {} }, noSecretResponse);
  assert.equal(noSecretResponse.statusCode, 503);
  assert.equal(noSecretResponse.headers["cache-control"], "no-store, max-age=0");

  const wrongSecretHandler = endpoint.__test__.createProjectFileMaintenanceHandler({
    env: { CRON_SECRET: "correct" },
    logger: {},
  });
  const wrongSecretResponse = createResponse();
  await wrongSecretHandler({ method: "GET", headers: { authorization: "Bearer wrong" } }, wrongSecretResponse);
  assert.equal(wrongSecretResponse.statusCode, 401);

  let disabledRuntimeCalls = 0;
  const disabledHandler = endpoint.__test__.createProjectFileMaintenanceHandler({
    env: { CRON_SECRET: "correct", DLEGAL_MAINTENANCE_ENABLED: "false" },
    logger: {},
    createRuntime: () => {
      disabledRuntimeCalls += 1;
      return { db: {}, bucket: {} };
    },
  });
  const disabledResponse = createResponse();
  await disabledHandler({ method: "GET", headers: { authorization: "Bearer correct" } }, disabledResponse);
  assert.equal(disabledResponse.statusCode, 200);
  assert.equal(disabledResponse.body.mode, "disabled");
  assert.equal(disabledRuntimeCalls, 0);

  let receivedOptions;
  const validHandler = endpoint.__test__.createProjectFileMaintenanceHandler({
    env: {
      CRON_SECRET: "correct",
      DLEGAL_MAINTENANCE_ENABLED: "true",
      DLEGAL_MAINTENANCE_BATCH_SIZE: "12",
      DLEGAL_MAINTENANCE_CONCURRENCY: "3",
    },
    logger: {},
    createRuntime: () => ({ db: {}, bucket: {} }),
    runMaintenance: async (options) => {
      receivedOptions = options;
      return {
        ok: true,
        mode: "report-only",
        firestore: { recordsScanned: 0, descriptorsChecked: 0, findings: 0, errors: 0 },
        storage: { objectsScanned: 0, findings: 0, deleted: 0, errors: 0 },
        durationMs: 1,
      };
    },
  });
  const validResponse = createResponse();
  await validHandler({ method: "GET", headers: { authorization: "Bearer correct" } }, validResponse);
  assert.equal(validResponse.statusCode, 200);
  assert.equal(receivedOptions.apply, false);
  assert.equal(receivedOptions.batchSize, 12);
  assert.equal(receivedOptions.concurrency, 3);
  assert.equal(validResponse.body.mode, "report-only");
});

test("endpoint chỉ bật apply bằng giá trị true và không log message chứa URL/secret", async () => {
  let receivedApply = false;
  const logEntries = [];
  const handler = endpoint.__test__.createProjectFileMaintenanceHandler({
    env: {
      CRON_SECRET: "secret-value",
      DLEGAL_MAINTENANCE_ENABLED: "true",
      DLEGAL_MAINTENANCE_APPLY: "TRUE",
    },
    logger: { error: (...args) => logEntries.push(args) },
    createRuntime: () => ({ db: {}, bucket: {} }),
    runMaintenance: async (options) => {
      receivedApply = options.apply;
      const error = new Error("https://storage.example/private?token=secret-value");
      error.code = "storage/failure";
      throw error;
    },
  });
  const response = createResponse();
  await handler({ method: "POST", headers: { authorization: "Bearer secret-value" } }, response);
  assert.equal(receivedApply, true);
  assert.equal(response.statusCode, 500);
  const logged = JSON.stringify(logEntries);
  assert.equal(logged.includes("https://"), false);
  assert.equal(logged.includes("secret-value"), false);
  assert.match(logged, /storage\/failure/);
});
