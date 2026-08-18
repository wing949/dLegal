"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { Timestamp } = require("firebase-admin/firestore");
const {
  listIndustrialZones,
  saveIndustrialZone,
  setIndustrialZoneStatus,
  submitIndustrialZoneSuggestion,
  zoneIdFor,
} = require("../src/industrial-zones");

class Ref {
  constructor(db, path) {
    this.db = db;
    this.path = path;
    this.id = path.split("/").at(-1);
  }

  async get() {
    const value = this.db.docs.get(this.path);
    return { id: this.id, ref: this, exists: value !== undefined, data: () => value };
  }
}

class Query {
  constructor(db, collectionName) {
    this.db = db;
    this.collectionName = collectionName;
    this.maximum = Infinity;
  }

  orderBy() { return this; }

  limit(value) {
    this.maximum = value;
    return this;
  }

  async get() {
    const prefix = `${this.collectionName}/`;
    const docs = [...this.db.docs.entries()]
      .filter(([path]) => path.startsWith(prefix) && path.slice(prefix.length).split("/").length === 1)
      .map(([path, value]) => {
        const ref = new Ref(this.db, path);
        return { id: ref.id, ref, exists: true, data: () => value };
      })
      .sort((left, right) => String(left.data().name || "").localeCompare(String(right.data().name || ""), "vi"));
    return { docs: docs.slice(0, this.maximum) };
  }
}

class Db {
  constructor(seed = {}) {
    this.docs = new Map(Object.entries(seed));
  }

  doc(path) { return new Ref(this, path); }

  collection(name) {
    const query = new Query(this, name);
    query.doc = id => new Ref(this, `${name}/${id}`);
    return query;
  }

  async runTransaction(worker) {
    const transaction = {
      get: ref => ref.get(),
      create: (ref, value) => {
        if (this.docs.has(ref.path)) throw new Error("Document already exists");
        this.docs.set(ref.path, value);
      },
      set: (ref, value) => this.docs.set(ref.path, value),
    };
    return worker(transaction);
  }
}

function actor(role = "admin") {
  return { uid: `${role}-1`, email: `${role}@dacvn.com.vn`, role };
}

const now = Timestamp.fromDate(new Date("2026-08-11T08:00:00.000Z"));
const zoneInput = (overrides = {}) => ({
  expectedRevision: 0,
  name: "KCN VSIP Quảng Ngãi",
  province: "Tỉnh Quảng Ngãi",
  kind: "industrial_park",
  status: "approved",
  aliases: ["VSIP Quảng Ngãi"],
  ...overrides,
});

test("Admin tạo danh mục chuẩn và đồng bộ tên chuẩn vào dự án liên kết", async () => {
  const db = new Db({
    "dlegal/app_state": {
      schemaVersion: 1,
      revision: 4,
      projects: [{ id: 1, industrialPark: "VSIP Quảng Ngãi", province: "Tỉnh Quảng Ngãi" }],
    },
  });
  const result = await saveIndustrialZone({ db, actor: actor(), input: zoneInput(), now });
  const zoneId = zoneIdFor("KCN VSIP Quảng Ngãi", "Tỉnh Quảng Ngãi", "industrial_park");
  assert.equal(result.operation, "create");
  assert.equal(result.zone.id, zoneId);
  assert.equal(result.zone.projectCount, 1);
  assert.equal(result.projectsRevision, 5);
  assert.equal(db.docs.get(`dlegal_industrial_zones/${zoneId}`).status, "approved");
  const project = db.docs.get("dlegal/app_state").projects[0];
  assert.equal(project.industrialZoneId, zoneId);
  assert.equal(project.industrialPark, "KCN VSIP Quảng Ngãi");
  const listed = await listIndustrialZones({ db, actor: actor("admin") });
  assert.equal(listed.zones[0].projectCount, 1);
});

test("Tên KCN tự do tạo một hàng chờ duyệt có ID ổn định", async () => {
  const db = new Db();
  const input = { name: "CCN Phú Mỹ", province: "Thành phố Hồ Chí Minh", kind: "industrial_cluster" };
  const first = await submitIndustrialZoneSuggestion({ db, actor: actor("editor"), input, now });
  const second = await submitIndustrialZoneSuggestion({ db, actor: actor("editor"), input, now });
  assert.equal(first.created, true);
  assert.equal(first.zone.status, "pending");
  assert.equal(second.created, false);
  assert.equal(first.zone.id, second.zone.id);
});

test("Editor chỉ xem tên đã duyệt, Admin xem được cả tên chờ duyệt", async () => {
  const db = new Db();
  await saveIndustrialZone({ db, actor: actor(), input: zoneInput(), now });
  await submitIndustrialZoneSuggestion({
    db,
    actor: actor("editor"),
    input: { name: "KCN Mới", province: "Tỉnh Quảng Ngãi" },
    now,
  });
  const editorView = await listIndustrialZones({ db, actor: actor("editor") });
  const adminView = await listIndustrialZones({ db, actor: actor("admin") });
  assert.equal(editorView.zones.length, 1);
  assert.equal(adminView.zones.length, 2);
  assert.equal(adminView.zones.some(zone => zone.status === "pending"), true);
});

test("Danh mục yêu cầu quyền riêng, revision đúng và chỉ ẩn mềm", async () => {
  const db = new Db();
  const saved = await saveIndustrialZone({ db, actor: actor(), input: zoneInput(), now });
  await assert.rejects(
    saveIndustrialZone({ db, actor: actor("editor"), input: zoneInput({ expectedRevision: 1 }), now }),
    error => error.code === "permission-denied",
  );
  await assert.rejects(
    setIndustrialZoneStatus({ db, actor: actor(), id: saved.zone.id, expectedRevision: 0, status: "hidden", now }),
    error => error.code === "failed-precondition",
  );
  const hidden = await setIndustrialZoneStatus({
    db,
    actor: actor(),
    id: saved.zone.id,
    expectedRevision: 1,
    status: "hidden",
    now,
  });
  assert.equal(hidden.zone.status, "hidden");
  assert.equal(db.docs.has(`dlegal_industrial_zones/${saved.zone.id}`), true);
});

test("Lưu và trả về liên kết SharePoint của KCN/CCN", async () => {
  const db = new Db();
  const input = zoneInput({
    sharepointUrl: "https://dacvn.sharepoint.com/sites/dlegal/vsip-quang-ngai",
  });
  const saved = await saveIndustrialZone({ db, actor: actor(), input, now });
  assert.equal(saved.zone.sharepointUrl, "https://dacvn.sharepoint.com/sites/dlegal/vsip-quang-ngai");
  const listed = await listIndustrialZones({ db, actor: actor("admin") });
  assert.equal(listed.zones[0].sharepointUrl, "https://dacvn.sharepoint.com/sites/dlegal/vsip-quang-ngai");
});
