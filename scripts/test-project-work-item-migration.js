"use strict";

const assert = require("node:assert/strict");
const {
  argumentsFrom,
  loadStepDocuments,
  makeWorkItemId,
  migrate,
  migrationRecord,
} = require("./migrate-project-work-items");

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
  constructor(projects) {
    this.projects = projects;
    this.documents = new Map();
  }

  doc(path) {
    if (path === "dlegal/app_state") {
      return {
        get: async () => ({
          exists: true,
          data: () => ({ projects: this.projects }),
        }),
      };
    }
    return new FakeReference(this, path);
  }

  collection(name) {
    return new FakeCollection(this, name);
  }

  async getAll(...refs) {
    return refs.map(ref => ({ exists: this.documents.has(ref.path), ref }));
  }

  batch() {
    const creates = [];
    return {
      create: (ref, value) => creates.push({ ref, value }),
      commit: async () => {
        for (const { ref, value } of creates) {
          if (this.documents.has(ref.path)) throw new Error(`duplicate ${ref.path}`);
          this.documents.set(ref.path, value);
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
  });
  assert.equal(argumentsFrom(["--apply"]).apply, true);
  assert.equal(argumentsFrom(["--apply", "--dry-run"]).apply, false);

  const stepDocuments = loadStepDocuments();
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
  assert.equal(fakeDb.documents.size, 108, "Mỗi đầu việc có đúng một audit event migration");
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
  assert.equal(fakeDb.documents.size, 108, "Chạy lại migration không tạo bản ghi trùng");

  console.log("Project work-item migration tests passed.");
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
