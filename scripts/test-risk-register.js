"use strict";

const assert = require("node:assert/strict");

function clone(value) {
  if (value instanceof Date) {
    return new Date(value.getTime());
  }
  if (Array.isArray(value)) {
    return value.map(clone);
  }
  if (value && typeof value === "object") {
    const output = {};
    Object.keys(value).forEach(function copyKey(key) {
      output[key] = clone(value[key]);
    });
    return output;
  }
  return value;
}

function makeFakeFirestore() {
  const documents = new Map();
  const writes = [];

  function reference(path) {
    return {
      path: path,
      collection: function collection(name) {
        return query(path + "/" + name);
      },
      get: async function get() {
        return snapshotFor(path);
      }
    };
  }

  function query(path) {
    let order = null;
    let take = null;
    return {
      path: path,
      doc: function doc(id) {
        return reference(path + "/" + id);
      },
      limit: function limit(value) {
        take = value;
        return this;
      },
      orderBy: function orderBy(field, direction) {
        order = { field: field, direction: direction };
        return this;
      },
      get: async function get() {
        const prefix = path + "/";
        const expectedSegments = path.split("/").length + 1;
        let records = Array.from(documents.entries())
          .filter(function filterDirectChildren(entry) {
            return entry[0].startsWith(prefix) && entry[0].split("/").length === expectedSegments;
          })
          .map(function mapEntry(entry) {
            return { id: entry[0].split("/").pop(), data: clone(entry[1]) };
          });
        if (order) {
          records = records.sort(function compare(left, right) {
            const difference = Number(left.data[order.field]) - Number(right.data[order.field]);
            return order.direction === "desc" ? -difference : difference;
          });
        }
        if (take !== null) {
          records = records.slice(0, take);
        }
        return {
          docs: records.map(function toSnapshot(record) {
            return { id: record.id, data: function data() { return clone(record.data); } };
          })
        };
      }
    };
  }

  function snapshotFor(path) {
    const record = documents.get(path);
    return {
      exists: record !== undefined,
      data: function readData() {
        return record === undefined ? undefined : clone(record);
      }
    };
  }

  function resolveServerTimestamps(value, timestamp) {
    if (value && value.__serverTimestamp) {
      return new Date(timestamp.getTime());
    }
    if (Array.isArray(value)) {
      return value.map(function resolveItem(item) {
        return resolveServerTimestamps(item, timestamp);
      });
    }
    if (value && typeof value === "object") {
      const output = {};
      Object.keys(value).forEach(function resolveKey(key) {
        output[key] = resolveServerTimestamps(value[key], timestamp);
      });
      return output;
    }
    return value;
  }

  return {
    collection: function collection(name) {
      return query(name);
    },
    doc: function doc(path) {
      return reference(path);
    },
    runTransaction: async function runTransaction(callback) {
      const pending = [];
      const transaction = {
        get: async function get(ref) {
          return snapshotFor(ref.path);
        },
        set: function set(ref, data) {
          pending.push({ path: ref.path, data: clone(data) });
        }
      };
      const result = await callback(transaction);
      const timestamp = new Date();
      pending.forEach(function commit(operation) {
        documents.set(operation.path, resolveServerTimestamps(operation.data, timestamp));
        writes.push(operation.path);
      });
      return result;
    },
    seed: function seed(path, data) {
      documents.set(path, clone(data));
    },
    read: function read(path) {
      return clone(documents.get(path));
    },
    writes: writes
  };
}

function makeContainer() {
  return {
    innerHTML: "",
    classList: { add: function add() {}, remove: function remove() {} },
    addEventListener: function addEventListener() {},
    removeEventListener: function removeEventListener() {},
    toggleAttribute: function toggleAttribute() {},
    dispatchEvent: function dispatchEvent() {}
  };
}

async function run() {
  const db = makeFakeFirestore();
  const user = { uid: "test-user-123" };
  const app = {
    name: "dlegal-client",
    firestore: function firestore() { return db; },
    auth: function auth() { return { currentUser: user }; }
  };

  global.firebase = {
    apps: [app],
    firestore: { FieldValue: { serverTimestamp: function serverTimestamp() { return { __serverTimestamp: true }; } } }
  };
  global.dLegalCloudStore = {
    isEnabled: function isEnabled() { return true; },
    loadProjects: async function loadProjects() { return { ok: true, projects: [] }; }
  };

  const register = require("../assets/js/risk-register.js");
  const created = register.createRisk({
    projectId: "DA-001",
    title: "Missing permit",
    likelihood: 4,
    impact: 5,
    sourceLinks: [{ label: "Evidence", url: "https://example.test/evidence" }]
  });
  assert.equal(created.valid, true);
  assert.equal(created.value.score, 20);
  assert.equal(created.value.level, "critical");

  const bottleneckDraft = register.createDraftFromBottleneck({
    project: {
      id: "DA-001",
      activeStep: 2,
      deadlines: { 2: "2026-08-15" },
      stepAssignees: { 2: "Tổ pháp lý" }
    },
    step: { id: 2, title: "Quy hoạch 1/500" },
    status: "overdue",
    message: "Hồ sơ quy hoạch chưa được phản hồi",
    days: 6
  }, {
    steps: [{ id: 2, title: "Quy hoạch 1/500" }]
  });
  assert.equal(bottleneckDraft.projectId, "DA-001");
  assert.equal(bottleneckDraft.stepId, "2");
  assert.equal(bottleneckDraft.milestone, "Quy hoạch 1/500");
  assert.equal(bottleneckDraft.owner, "Tổ pháp lý");
  assert.equal(bottleneckDraft.dueDate, "2026-08-15");
  assert.equal(bottleneckDraft.score, 20);
  assert.equal(bottleneckDraft.scheduleImpactWorkingDays, 6);

  const matrix = register.buildRiskMatrix([bottleneckDraft]);
  assert.equal(matrix.cells.length, 5);
  assert.equal(matrix.cells.every(function hasFiveImpacts(row) { return row.length === 5; }), true);
  assert.equal(matrix.cells[1][4][0].title, bottleneckDraft.title);

  const tooManyLinks = register.validateRisk(Object.assign({}, created.value, {
    sourceLinks: Array.from({ length: 9 }, function makeLink(_, index) {
      return { label: "Link " + index, url: "https://example.test/" + index };
    })
  }));
  assert.equal(tooManyLinks.valid, false);

  const container = makeContainer();
  const controller = register.mount(container, {
    persistence: "cloud",
    loadPersisted: false,
    projects: [{ id: "DA-001", name: "Project One" }],
    steps: [{ id: 2, title: "Quy hoạch 1/500" }]
  });
  const openedDraft = controller.createDraftFromBottleneck({
    projectId: "DA-001",
    stepId: 2,
    title: "Điểm nghẽn cần xử lý",
    status: "warning"
  });
  assert.equal(openedDraft.stepId, "2");
  assert.equal(openedDraft.score, 9);
  assert.equal(controller.getRisks().length, 0);
  await controller.refresh({
    projects: [{ id: "DA-001", name: "Project One" }, { id: "DA-002", name: "Project Two" }],
    steps: [{ id: 2, title: "Quy hoạch 1/500" }, { id: 3, title: "Chuẩn bị đầu tư" }]
  });
  const refreshedController = register.refresh(container, { projectId: "DA-001" });
  assert.equal(refreshedController, controller);
  const first = await controller.create({
    projectId: "DA-001",
    title: "Permit dependency",
    likelihood: 3,
    impact: 4
  });
  assert.equal(first.valid, true);
  assert.equal(first.value.revision, 1);
  assert.ok(db.read("dlegal_risks/" + first.value.id));
  assert.ok(db.read("dlegal_risks/" + first.value.id + "/snapshots/r000001"));
  assert.equal(db.read("dlegal_risks/" + first.value.id).revision, 1);

  const second = await controller.update(first.value.id, { title: "Permit dependency delayed" });
  assert.equal(second.valid, true);
  assert.equal(second.value.revision, 2);
  const history = await controller.getHistory(first.value.id, { limit: 10 });
  assert.deepEqual(history.map(function revision(item) { return item.revision; }), [2, 1]);
  const displayedHistory = await controller.openHistory(first.value.id, { limit: 10 });
  assert.equal(displayedHistory.length, 2);
  assert.match(container.innerHTML, /\d{2}\/\d{2}\/\d{4}/);

  const restored = await controller.rollback(first.value.id, history[1]);
  assert.equal(restored.revision, 3);
  assert.equal(restored.title, "Permit dependency");
  const rollbackSnapshot = db.read("dlegal_risks/" + first.value.id + "/snapshots/r000003");
  assert.equal(rollbackSnapshot.operation, "rollback");
  assert.equal(rollbackSnapshot.restoredFromRevision, 1);

  db.seed("dlegal/app_state", {
    schemaVersion: 1,
    projects: [{ id: "DA-001" }],
    updatedAt: new Date(),
    riskRegister: {
      risks: [{
        id: "risk_legacy_001",
        code: "RR-LEGACY-1",
        projectId: "DA-001",
        title: "Legacy risk",
        likelihood: 2,
        impact: 3,
        status: "Mở"
      }]
    }
  });
  const migrationController = register.mount(makeContainer(), { persistence: "cloud" });
  await migrationController.ready;
  assert.ok(db.read("dlegal_risks/risk_legacy_001"));
  assert.ok(db.read("dlegal/app_state").riskRegister);
  assert.equal(db.writes.some(function wroteLegacyState(path) {
    return path === "dlegal/app_state";
  }), false);

  console.log("Risk Register tests passed: dedicated documents, snapshots, rollback, and legacy read-only migration.");
}

run().catch(function fail(error) {
  console.error(error);
  process.exitCode = 1;
});
