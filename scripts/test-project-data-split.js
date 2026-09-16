"use strict";

const assert = require("node:assert/strict");
const {
  PROJECT_COLLECTION,
  INDEX_SCHEMA_VERSION,
  INDEX_WARNING_BYTES,
  INDEX_MAX_BYTES,
  projectDocumentPath,
  projectSubcollectionPath,
  isSplitEnabled,
  isProjectDataSplitReady,
  buildProjectIndexEntry,
  buildProjectDetail,
  splitProjectAggregate,
  mergeProjectWorkItems,
  scheduleVersionDocumentPath,
  scheduleBaselineDocumentPath,
  indexByteSize,
  migrateAppState,
  readProjectIndex,
  readProjectDetails,
  saveProjectDetails,
} = require("../functions/src/project-data-split");

async function run() {
  const project = {
    id: 2503,
    code: "D2503",
    shortName: "FRT2",
    name: "Dự án thử nghiệm",
    lifecycleStatus: "active",
    archived: true,
    logo: { storagePath: "private/projects/D2503_FRT2/logo.png", url: "https://example.test/logo", dataUrl: "data:image/png;base64,should-not-persist" },
    renderings: [{ storagePath: "private/projects/D2503_FRT2/rendering.png" }],
    workflowStepIds: [1, 2],
    metadata: { province: "Quảng Ngãi" },
    startDates: { 1: "2026-08-26" },
    deadlines: { 1: "2026-09-08" },
    workflowWorkItems: { 1: [{ key: "a", text: "Hồ sơ" }] },
    itemComments: { 1: { 0: { text: "nội bộ" } } },
    schedule: { tasks: [{ id: "1", plannedStart: "2026-08-26" }] },
    step_1_iterations: [{ id: "amendment_1", label: "Điều chỉnh 1" }],
  };

  assert.equal(PROJECT_COLLECTION, "dlegal_projects");
  assert.equal(INDEX_SCHEMA_VERSION, 2);
  assert.equal(INDEX_WARNING_BYTES, 350 * 1024);
  assert.equal(INDEX_MAX_BYTES, 450 * 1024);
  assert.equal(projectDocumentPath(2503), "dlegal_projects/2503");
  assert.equal(projectSubcollectionPath(2503, "workItems"), "dlegal_projects/2503/workItems");
  assert.equal(scheduleVersionDocumentPath(2503, "r1"), "dlegal_projects/2503/schedules/version_r1");
  assert.equal(scheduleBaselineDocumentPath(2503, "goc"), "dlegal_projects/2503/schedules/baseline_goc");
  assert.equal(isSplitEnabled({}), false);
  assert.equal(isSplitEnabled({ DLEGAL_PROJECT_DATA_SPLIT: "true" }), true);
  assert.equal(isProjectDataSplitReady({ DLEGAL_PROJECT_DATA_SPLIT_WRITE: "true" }), false);
  assert.equal(isProjectDataSplitReady({ DLEGAL_PROJECT_DATA_SPLIT_WRITE: "true", DLEGAL_PROJECT_DATA_SPLIT_READY: "true" }), true);

  const index = buildProjectIndexEntry(project);
  assert.equal(index.schemaVersion, INDEX_SCHEMA_VERSION);
  assert.equal(index.lifecycleStatus, "active");
  assert.equal(index.archived, false, "valid lifecycleStatus must win over legacy archived");
  assert.equal(index.logoStoragePath, project.logo.storagePath);
  assert.ok(index.dashboardSummary);
  assert.equal(Object.hasOwn(index, "schedule"), false);
  assert.equal(Object.hasOwn(index, "workflowWorkItems"), false);
  assert.equal(Object.hasOwn(index, "itemComments"), false);

  const detail = buildProjectDetail(project);
  assert.equal(detail.id, project.id);
  assert.equal(detail.lifecycleStatus, "active");
  assert.equal(Object.hasOwn(detail, "schedule"), false);
  assert.equal(Object.hasOwn(detail, "workflowWorkItems"), false);
  assert.equal(Object.hasOwn(detail, "itemComments"), false);
  assert.deepEqual(detail.logo, { storagePath: project.logo.storagePath, url: project.logo.url });
  assert.deepEqual(detail.renderings, project.renderings);

  const split = splitProjectAggregate(project);
  assert.equal(split.project.id, project.id);
  assert.equal(split.index.id, project.id);
  assert.equal(split.schedule.projectId, "2503");
  assert.equal(split.workItems[0].projectId, "2503");
  assert.equal(split.workItems[0].id, "2503:1:a");
  assert.equal(split.workItems[0].key, "a");
  assert.equal(split.workItems[0].isAutoFromStep1, false);
  const linkedRows = splitProjectAggregate({
    id: "D2506",
    workflowWorkItems: { 2: [{ key: "cdt_legal", text: "Hồ sơ pháp lý CĐT" }] },
  }).workItems;
  assert.equal(linkedRows[0].isAutoFromStep1, true,
    "Work-item snapshot phải giữ nhận diện đầu việc liên kết từ catalog máy chủ.");
  assert.equal(linkedRows[0].linkedSourceStepId, 1,
    "Work-item snapshot phải lưu bước nguồn để client dựng projection nhất quán.");
  const detailDb = {
    doc(path) {
      return {
        path,
        async get() {
          if (path === "dlegal/app_state") return { exists: true, data: () => ({ projects: [{ id: "D2506" }] }) };
          if (path === "dlegal_projects/D2506") return { exists: true, data: () => ({ id: "D2506", schemaVersion: 2 }) };
          return { exists: false, data: () => ({}) };
        },
      };
    },
    collection(path) {
      return {
        async get() {
          if (path === "dlegal_projects/D2506/workItems") {
            return { docs: [{ id: "D2506__s2__cdt_legal", data: () => ({ projectId: "D2506", stepId: 2, itemKey: "cdt_legal", status: "completed" }) }] };
          }
          return { docs: [] };
        },
      };
    },
  };
  const hydratedDetail = await readProjectDetails(detailDb, "D2506");
  assert.equal(hydratedDetail.workflowWorkItems["2"][0].key, "cdt_legal");
  assert.equal(hydratedDetail.workflowWorkItems["2"][0].isAutoFromStep1, true,
    "Chi tiết Schema v2 phải khôi phục cờ liên kết khi đọc work-item hiện hữu.");
  const merged = mergeProjectWorkItems(project, [{
    id: "2503__s1__a",
    projectId: "2503",
    stepId: 1,
    itemKey: "a",
    status: "completed",
    latestRevision: 3,
  }]);
  assert.equal(merged.items.length, 1);
  assert.equal(merged.items[0].id, "2503__s1__a");
  assert.equal(merged.items[0].projectId, "2503");
  assert.equal(merged.items[0].status, "completed");
  assert.equal(split.results.some(result => result.id === "amendment_1" && result.kind === "iteration"), true);
  assert.equal(indexByteSize([index]) < INDEX_WARNING_BYTES, true);
  assert.equal(indexByteSize([index]) < INDEX_MAX_BYTES, true);

  const fakeDb = {
    doc(path) {
      return {
        path,
        async get() {
          if (path === "dlegal/app_state") return { exists: true, data: () => ({ schemaVersion: 1, revision: 3, projects: [project] }) };
          return { exists: false, data: () => ({}) };
        },
      };
    },
    collection() {
      return {
        where() { return this; },
        async get() { return { docs: [] }; },
        doc() { return { async get() { return { exists: false, data: () => ({}) }; } }; },
      };
    },
  };
  return readProjectIndex(fakeDb, { includeSource: true }).then(async legacyIndex => {
    assert.equal(legacyIndex.legacy, true);
    assert.equal(Array.isArray(legacyIndex.sourceProjects), true);
    assert.equal(legacyIndex.sourceProjects[0].workflowWorkItems[1][0].key, "a");
    return migrateAppState({ db: fakeDb, dryRun: true });
  }).then(async report => {
    assert.equal(report.dryRun, true);
    assert.equal(report.sourceRevision, 3);
    assert.equal(report.projectCount, 1);
    assert.equal(report.projects[0].projectId, "2503");
    const migrationRecords = new Map([
      ["dlegal/app_state", { schemaVersion: 1, revision: 3, projects: [project] }],
    ]);
    const migrationDb = {
      doc(path) {
        return {
          path,
          async get() {
            return {
              exists: migrationRecords.has(path),
              data: () => migrationRecords.get(path) || {},
            };
          },
        };
      },
      collection(path) {
        return {
          where() { return this; },
          async get() { return { docs: [] }; },
          doc(id) { return migrationDb.doc(`${path}/${id}`); },
        };
      },
      batch() {
        const writes = [];
        return {
          set(ref, data, options = {}) { writes.push([ref.path, data, options]); },
          async commit() {
            writes.forEach(([path, data, options]) => {
              const existing = migrationRecords.get(path) || {};
              migrationRecords.set(path, options.merge ? { ...existing, ...data } : data);
            });
          },
        };
      },
    };
    const capturedAt = new Date("2026-09-03T00:00:00.000Z");
    await migrateAppState({ db: migrationDb, dryRun: false, now: capturedAt });
    const backup = migrationRecords.get("dlegal_project_split_backups/3");
    assert.equal(backup.expiresAt.getTime(), Date.parse("2026-10-03T00:00:00.000Z"),
      "Backup migration phải có hạn tự xóa sau 30 ngày.");
    assert.equal(migrationRecords.get("dlegal_projects/2503").splitProjectionComplete, true,
      "Chỉ migration ghi xong toàn bộ dữ liệu mới được đánh dấu projection hoàn tất.");
    const records = {
      "dlegal/app_state": { schemaVersion: 2, revision: 7, projects: [index] },
      "dlegal_projects/2503": { id: 2503, code: "D2503", name: "Cũ", lifecycleStatus: "archived", archived: true, revision: 2, logo: { storagePath: "private/logo.png" } },
    };
    const writeDb = {
      doc(path) {
        return { path, async get() { return { exists: Object.hasOwn(records, path), data: () => records[path] }; } };
      },
      async runTransaction(callback) {
        const writes = [];
        const result = await callback({
          async get(ref) { return { exists: Object.hasOwn(records, ref.path), data: () => records[ref.path] }; },
          set(ref, value) { writes.push([ref.path, value]); },
        });
        writes.forEach(([path, value]) => { records[path] = value; });
        return result;
      },
    };
    const ownerResult = await saveProjectDetails({
      db: writeDb,
      actor: { uid: "owner-1", role: "owner", permissions: [] },
      projectId: "D2503",
      payload: { name: "Đã cập nhật" },
      expectedRevision: 2,
    });
    assert.equal(ownerResult.ok, true);
    assert.equal(records["dlegal_projects/2503"].name, "Đã cập nhật");
    await assert.rejects(() => saveProjectDetails({
      db: writeDb,
      actor: { uid: "viewer-1", role: "viewer", permissions: [] },
      projectId: 2503,
      payload: { name: "Không được sửa" },
      expectedRevision: 3,
    }), error => error?.code === "permission-denied");
  });
}

Promise.resolve(run()).then(() => console.log("project-data-split contract: ok"));
