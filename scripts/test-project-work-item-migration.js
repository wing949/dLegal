"use strict";

const assert = require("node:assert/strict");
const {
  argumentsFrom,
  loadStepDocuments,
  makeWorkItemId,
  migrate,
  migrationRecord,
  readServiceAccount,
} = require("./migrate-project-work-items");
const { WORK_ITEM_CATALOG } = require("../functions/src/work-item-catalog");

class FakeReference {
  constructor(db, path) {
    this.db = db;
    this.path = path;
    this.id = path.split("/").at(-1);
  }

  collection(name) {
    return new FakeCollection(this.db, `${this.path}/${name}`);
  }
}

class FakeCollection {
  constructor(db, path) {
    this.db = db;
    this.path = path;
  }

  doc(id) {
    return new FakeReference(this.db, `${this.path}/${id}`);
  }
}

class FakeFirestore {
  constructor(projects, options = {}) {
    this.projects = projects;
    this.documents = new Map();
    this.dropCommittedPaths = new Set(options.dropCommittedPaths || []);
  }

  doc(path) {
    if (path === "dlegal/app_state") {
      return {
        get: async () => ({
          exists: true,
          data: () => ({ projects: this.projects, revision: 7 }),
        }),
      };
    }
    return new FakeReference(this, path);
  }

  collection(name) {
    return new FakeCollection(this, name);
  }

  async getAll(...refs) {
    return refs.map(ref => ({
      exists: this.documents.has(ref.path),
      ref,
      data: () => this.documents.get(ref.path),
    }));
  }

  batch() {
    const creates = [];
    const updates = [];
    return {
      create: (ref, value) => creates.push({ ref, value }),
      update: (ref, value) => updates.push({ ref, value }),
      commit: async () => {
        for (const { ref, value } of creates) {
          if (this.documents.has(ref.path)) throw new Error(`duplicate ${ref.path}`);
          if (this.dropCommittedPaths.has(ref.path)) continue;
          this.documents.set(ref.path, value);
        }
        for (const { ref, value } of updates) {
          if (!this.documents.has(ref.path)) throw new Error(`missing ${ref.path}`);
          if (this.dropCommittedPaths.has(ref.path)) continue;
          this.documents.set(ref.path, { ...this.documents.get(ref.path), ...value });
        }
      },
    };
  }
}

async function run() {
  assert.deepEqual(argumentsFrom([]), {
    apply: false,
    projectId: "",
    onlyProjectId: "",
    actorUid: "migration-work-items-v1",
    firebaseCliAuth: false,
  });
  assert.equal(argumentsFrom(["--apply"]).apply, true);
  assert.equal(argumentsFrom(["--apply", "--dry-run"]).apply, false);
  assert.equal(argumentsFrom(["--firebase-cli-auth"]).firebaseCliAuth, true);
  assert.equal(readServiceAccount(""), null);
  assert.deepEqual(
    readServiceAccount('{"project_id":"dlegal-test","client_email":"test@example.invalid"}'),
    { project_id: "dlegal-test", client_email: "test@example.invalid" },
  );
  assert.throws(
    () => readServiceAccount("not-json"),
    /FIREBASE_SERVICE_ACCOUNT_JSON không phải JSON hợp lệ/,
  );
  assert.throws(
    () => readServiceAccount("[]"),
    /FIREBASE_SERVICE_ACCOUNT_JSON phải là một JSON object/,
  );

  const stepDocuments = loadStepDocuments();
  const trackerCatalogIdentity = Object.fromEntries(
    Object.entries(stepDocuments)
      .filter(([stepId]) => Number(stepId) <= 8)
      .map(([stepId, items]) => [stepId, Array.from(items, (item, itemIndex) => ({
        stepId: Number(stepId),
        itemKey: item.key,
        itemIndex,
        isAutoFromStep1: item.isAutoFromStep1 === true,
        isConditionalPermit: item.isConditionalPermit === true,
      }))]),
  );
  const backendCatalogIdentity = Object.fromEntries(
    Object.entries(WORK_ITEM_CATALOG).map(([stepId, items]) => [
      stepId,
      items.map(item => ({ ...item })),
    ]),
  );
  assert.deepEqual(
    backendCatalogIdentity,
    trackerCatalogIdentity,
    "Catalog backend phải khớp chính xác key, thứ tự và cờ nghiệp vụ của STEP_DOCUMENTS",
  );
  const total = Object.entries(stepDocuments)
    .filter(([stepId]) => Number(stepId) <= 8)
    .reduce((sum, [, items]) => sum + items.length, 0);
  assert.equal(total, 54, "Migration phải nhận đủ 54 đầu việc đang hiển thị");
  const ids = Object.entries(stepDocuments)
    .filter(([stepId]) => Number(stepId) <= 8)
    .flatMap(([stepId, items]) => items.map(item => makeWorkItemId("project-1", Number(stepId), item.key)));
  assert.equal(new Set(ids).size, 54, "Mỗi đầu việc phải có ID ổn định và duy nhất");
  assert.equal(
    /[!'()*]/.test(makeWorkItemId("Nhà máy (A)!", 2, "tờ trình (mới)")),
    false,
    "Migration phải dùng cùng RFC3986 ID contract với client",
  );

  const example = migrationRecord({
    project: {
      id: "project-1",
      checkedItems: { 2: [0] },
      stepAssignees: { 2: "Mr.Kim" },
      itemComments: { 2: { 0: { text: "Cần rà soát lại" } } },
      completedSteps: [],
    },
    projectId: "project-1",
    stepId: 2,
    item: stepDocuments[2][0],
    itemIndex: 0,
    actorUid: "migration-work-items-v1",
    now: { testTimestamp: true },
  });
  assert.equal(example.workItem.status, "completed");
  assert.equal(example.workItem.latestRevision, 0, "Không được tạo revision giả cho dữ liệu cũ");
  assert.equal(example.workItem.completedAt, null, "Không được dùng ngày migration làm ngày hoàn thành thực tế");
  assert.equal(example.workItem.completedBy, "", "Không được gán người migration làm người hoàn thành");
  assert.equal(example.workItem.assigneeUid, "", "Tên cũ không được tự động ánh xạ sang UID");
  assert.equal(example.workItem.projectMarkerId, "active_cHJvamVjdC0x");
  assert.equal(example.workItem.legacyAssigneeLabel, "Mr.Kim");
  assert.equal(example.workItem.legacyComment, "Cần rà soát lại");

  const fakeDb = new FakeFirestore([{
    id: "project-1",
    completedSteps: [],
    checkedItems: {},
    stepAssignees: {},
    itemComments: {},
  }]);
  const baseOptions = {
    projectId: "test",
    onlyProjectId: "",
    actorUid: "migration-work-items-v1",
  };
  const dryRun = await migrate({ ...baseOptions, apply: false }, {
    db: fakeDb,
    stepDocuments,
    now: { testTimestamp: true },
  });
  assert.equal(dryRun.discovered, 54);
  assert.equal(dryRun.created, 0);
  assert.equal(dryRun.missing, 54);
  assert.equal(dryRun.verifiedExisting, 0);
  assert.equal(dryRun.conflicts, 0);
  assert.equal(dryRun.missingMigrationEvents, 0);
  assert.equal(dryRun.activeMarkersMissing, 1);
  assert.equal(dryRun.activeMarkersVerifiedExisting, 0);
  assert.equal(dryRun.activeMarkerConflicts, 0);
  assert.equal(dryRun.activeMarkersCreated, 0);
  assert.equal(dryRun.workItemsMissingMarkerLink, 0);
  assert.equal(fakeDb.documents.size, 0, "Dry-run tuyệt đối không được ghi dữ liệu");

  await assert.rejects(
    () => migrate({ ...baseOptions, apply: false }, {
      db: new FakeFirestore([{ id: "project/unsafe" }]),
      stepDocuments,
      now: { testTimestamp: true },
    }),
    /Mã dự án không hợp lệ cho đường dẫn tệp/,
    "Migration phải từ chối mã dự án không dùng được làm Storage path segment",
  );

  const firstApply = await migrate({ ...baseOptions, apply: true }, {
    db: fakeDb,
    stepDocuments,
    now: { testTimestamp: true },
  });
  assert.equal(firstApply.created, 54);
  assert.equal(firstApply.missing, 54);
  assert.equal(firstApply.verifiedExisting, 0);
  assert.equal(firstApply.postVerified, 54);
  assert.equal(firstApply.activeMarkersCreated, 1);
  assert.equal(firstApply.activeMarkersPostVerified, 1);
  assert.equal(firstApply.markerLinksUpdated, 0);
  assert.equal(firstApply.markerLinksPostVerified, 54);
  assert.equal(fakeDb.documents.size, 109, "Mỗi đầu việc có audit event và dự án có marker hoạt động");
  assert.deepEqual(fakeDb.documents.get("dlegal_active_projects/active_cHJvamVjdC0x"), {
    schemaVersion: 1,
    id: "active_cHJvamVjdC0x",
    projectId: "project-1",
    status: "active",
    activatedAt: { testTimestamp: true },
    activatedBy: "migration-work-items-v1",
    sourceStateRevision: 7,
  });
  const migrationEvent = fakeDb.documents.get(
    `dlegal_project_work_items/project-1__s1__irc/events/migration_v1`,
  );
  assert.equal(migrationEvent.actorName, "DLegal Migration", "Audit migration phải có tên tác nhân");

  const secondApply = await migrate({ ...baseOptions, apply: true }, {
    db: fakeDb,
    stepDocuments,
    now: { testTimestamp: true },
  });
  assert.equal(secondApply.created, 0);
  assert.equal(secondApply.skippedExisting, 54);
  assert.equal(secondApply.missing, 0);
  assert.equal(secondApply.verifiedExisting, 54);
  assert.equal(secondApply.postVerified, 54);
  assert.equal(secondApply.conflicts, 0);
  assert.equal(secondApply.missingMigrationEvents, 0);
  assert.equal(secondApply.activeMarkersCreated, 0);
  assert.equal(secondApply.activeMarkersVerifiedExisting, 1);
  assert.equal(secondApply.activeMarkersPostVerified, 1);
  assert.equal(secondApply.markerLinksUpdated, 0);
  assert.equal(secondApply.markerLinksPostVerified, 54);
  assert.equal(fakeDb.documents.size, 109, "Chạy lại migration không tạo bản ghi trùng");

  const markerLinkBootstrapDb = new FakeFirestore(fakeDb.projects);
  markerLinkBootstrapDb.documents = new Map(fakeDb.documents);
  for (const [path, value] of markerLinkBootstrapDb.documents) {
    if (path.startsWith("dlegal_project_work_items/") && path.split("/").length === 2) {
      const legacyValue = { ...value };
      delete legacyValue.projectMarkerId;
      markerLinkBootstrapDb.documents.set(path, legacyValue);
    }
  }
  const markerLinkDryRun = await migrate({ ...baseOptions, apply: false }, {
    db: markerLinkBootstrapDb,
    stepDocuments,
    now: { testTimestamp: true },
  });
  assert.equal(markerLinkDryRun.missing, 0);
  assert.equal(markerLinkDryRun.workItemsMissingMarkerLink, 54);
  assert.equal(markerLinkDryRun.activeMarkersVerifiedExisting, 1);
  const markerLinkApply = await migrate({ ...baseOptions, apply: true }, {
    db: markerLinkBootstrapDb,
    stepDocuments,
    now: { testTimestamp: true },
  });
  assert.equal(markerLinkApply.created, 0);
  assert.equal(markerLinkApply.markerLinksUpdated, 54);
  assert.equal(markerLinkApply.markerLinksPostVerified, 54);
  assert.equal(
    markerLinkBootstrapDb.documents.get("dlegal_project_work_items/project-1__s1__irc").projectMarkerId,
    "active_cHJvamVjdC0x",
  );
  const markerLinkSecondApply = await migrate({ ...baseOptions, apply: true }, {
    db: markerLinkBootstrapDb,
    stepDocuments,
    now: { testTimestamp: true },
  });
  assert.equal(markerLinkSecondApply.markerLinksUpdated, 0, "Bootstrap liên kết phải idempotent");

  const bootstrapOnlyDb = new FakeFirestore(fakeDb.projects);
  bootstrapOnlyDb.documents = new Map(
    [...fakeDb.documents].filter(([path]) => !path.startsWith("dlegal_active_projects/")),
  );
  const bootstrapOnly = await migrate({ ...baseOptions, apply: true }, {
    db: bootstrapOnlyDb,
    stepDocuments,
    now: { testTimestamp: true },
  });
  assert.equal(bootstrapOnly.created, 0, "Bootstrap marker không tạo lại đầu việc đã migration");
  assert.equal(bootstrapOnly.activeMarkersCreated, 1);
  assert.equal(bootstrapOnly.activeMarkersPostVerified, 1);
  assert.equal(bootstrapOnlyDb.documents.size, 109);

  const conflictDb = new FakeFirestore(fakeDb.projects);
  conflictDb.documents = new Map(fakeDb.documents);
  const conflictPath = "dlegal_project_work_items/project-1__s1__irc";
  conflictDb.documents.set(conflictPath, {
    ...conflictDb.documents.get(conflictPath),
    itemKey: "identity-khong-khop",
  });
  const conflictDryRun = await migrate({ ...baseOptions, apply: false }, {
    db: conflictDb,
    stepDocuments,
    now: { testTimestamp: true },
  });
  assert.equal(conflictDryRun.conflicts, 1, "Dry-run phải báo xung đột định danh");
  assert.equal(conflictDryRun.verifiedExisting, 53);
  assert.equal(conflictDryRun.missingMigrationEvents, 0);
  const conflictSize = conflictDb.documents.size;
  await assert.rejects(
    () => migrate({ ...baseOptions, apply: true }, {
      db: conflictDb,
      stepDocuments,
      now: { testTimestamp: true },
    }),
    error => error?.code === "MIGRATION_INTEGRITY_CONFLICT" &&
      error?.summary?.conflicts === 1,
    "Apply phải dừng ở tiền kiểm khi có định danh xung đột",
  );
  assert.equal(conflictDb.documents.size, conflictSize, "Tiền kiểm xung đột không được ghi dữ liệu");

  const missingEventDb = new FakeFirestore(fakeDb.projects);
  missingEventDb.documents = new Map(fakeDb.documents);
  missingEventDb.documents.delete(
    "dlegal_project_work_items/project-1__s1__irc/events/migration_v1",
  );
  const missingEventDryRun = await migrate({ ...baseOptions, apply: false }, {
    db: missingEventDb,
    stepDocuments,
    now: { testTimestamp: true },
  });
  assert.equal(missingEventDryRun.conflicts, 0);
  assert.equal(missingEventDryRun.missingMigrationEvents, 1);
  assert.equal(missingEventDryRun.verifiedExisting, 53);
  const missingEventSize = missingEventDb.documents.size;
  await assert.rejects(
    () => migrate({ ...baseOptions, apply: true }, {
      db: missingEventDb,
      stepDocuments,
      now: { testTimestamp: true },
    }),
    error => error?.code === "MIGRATION_INTEGRITY_CONFLICT" &&
      error?.summary?.missingMigrationEvents === 1,
    "Apply phải dừng khi bản ghi hiện hữu thiếu audit event migration",
  );
  assert.equal(missingEventDb.documents.size, missingEventSize, "Không được tự ý vá audit event thiếu");

  const markerConflictDb = new FakeFirestore(fakeDb.projects);
  markerConflictDb.documents.set("dlegal_active_projects/active_cHJvamVjdC0x", {
    schemaVersion: 1,
    id: "active_cHJvamVjdC0x",
    projectId: "project-khac",
    status: "active",
    activatedAt: { testTimestamp: true },
    activatedBy: "migration-work-items-v1",
    sourceStateRevision: 7,
  });
  const markerConflictDryRun = await migrate({ ...baseOptions, apply: false }, {
    db: markerConflictDb,
    stepDocuments,
    now: { testTimestamp: true },
  });
  assert.equal(markerConflictDryRun.activeMarkerConflicts, 1);
  const markerConflictSize = markerConflictDb.documents.size;
  await assert.rejects(
    () => migrate({ ...baseOptions, apply: true }, {
      db: markerConflictDb,
      stepDocuments,
      now: { testTimestamp: true },
    }),
    error => error?.code === "MIGRATION_INTEGRITY_CONFLICT" &&
      error?.summary?.activeMarkerConflicts === 1,
    "Marker sai định danh phải chặn apply trước mọi ghi dữ liệu",
  );
  assert.equal(markerConflictDb.documents.size, markerConflictSize);

  const twoProjects = [
    { id: "project-1", completedSteps: [], checkedItems: {}, stepAssignees: {}, itemComments: {} },
    { id: "project-2", completedSteps: [], checkedItems: {}, stepAssignees: {}, itemComments: {} },
  ];
  const preflightDb = new FakeFirestore(twoProjects);
  const secondProjectConflict = migrationRecord({
    project: twoProjects[1],
    projectId: "project-2",
    stepId: 1,
    item: stepDocuments[1][0],
    itemIndex: 0,
    actorUid: "migration-work-items-v1",
    now: { testTimestamp: true },
  });
  secondProjectConflict.workItem.title = "Tiêu đề xung đột";
  preflightDb.documents.set(
    `dlegal_project_work_items/${secondProjectConflict.workItem.id}`,
    secondProjectConflict.workItem,
  );
  preflightDb.documents.set(
    `dlegal_project_work_items/${secondProjectConflict.workItem.id}/events/migration_v1`,
    secondProjectConflict.event,
  );
  await assert.rejects(
    () => migrate({ ...baseOptions, apply: true }, {
      db: preflightDb,
      stepDocuments,
      now: { testTimestamp: true },
    }),
    error => error?.code === "MIGRATION_INTEGRITY_CONFLICT" &&
      error?.summary?.conflicts === 1 && error?.summary?.missing === 107,
    "Phải tiền kiểm toàn bộ dự án trước khi ghi batch đầu tiên",
  );
  assert.equal(preflightDb.documents.size, 2, "Xung đột dự án sau không được gây ghi một phần dự án trước");

  const droppedEventPath = "dlegal_project_work_items/project-1__s1__irc/events/migration_v1";
  const postVerifyDb = new FakeFirestore(fakeDb.projects, {
    dropCommittedPaths: [droppedEventPath],
  });
  await assert.rejects(
    () => migrate({ ...baseOptions, apply: true }, {
      db: postVerifyDb,
      stepDocuments,
      now: { testTimestamp: true },
    }),
    error => error?.code === "MIGRATION_INTEGRITY_CONFLICT" &&
      error?.summary?.missingMigrationEvents === 1 &&
      error?.summary?.postVerified === 53,
    "Apply phải hậu kiểm đủ parent và migration event",
  );

  const droppedMarkerPath = "dlegal_active_projects/active_cHJvamVjdC0x";
  const markerPostVerifyDb = new FakeFirestore(fakeDb.projects, {
    dropCommittedPaths: [droppedMarkerPath],
  });
  await assert.rejects(
    () => migrate({ ...baseOptions, apply: true }, {
      db: markerPostVerifyDb,
      stepDocuments,
      now: { testTimestamp: true },
    }),
    error => error?.code === "MIGRATION_INTEGRITY_CONFLICT" &&
      error?.summary?.activeMarkersMissing === 1 &&
      error?.summary?.activeMarkersVerifiedExisting === 0,
    "Apply phải hậu kiểm marker hoạt động sau commit",
  );

  console.log("Project work-item migration tests passed.");
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
