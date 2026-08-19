"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { Timestamp } = require("firebase-admin/firestore");
const {
  archiveOrganization,
  normalizeSaveInput,
  saveOrganization,
} = require("../src/organizations");

class FakeReference {
  constructor(db, path) {
    this.db = db;
    this.path = path;
    this.id = path.split("/").at(-1);
  }

  collection(name) {
    return {
      doc: (id) => new FakeReference(this.db, `${this.path}/${name}/${id}`),
    };
  }
}

class FakeFirestore {
  constructor(seed = {}) {
    this.documents = new Map(Object.entries(seed));
  }

  collection(name) {
    return {
      doc: (id) => new FakeReference(this, `${name}/${id}`),
    };
  }

  async runTransaction(worker) {
    const transaction = {
      get: async (ref) => {
        const value = this.documents.get(ref.path);
        return {
          id: ref.id,
          ref,
          exists: value !== undefined,
          data: () => value,
        };
      },
      create: (ref, value) => {
        if (this.documents.has(ref.path)) {
          const error = new Error("Document already exists");
          error.code = 6;
          throw error;
        }
        this.documents.set(ref.path, value);
      },
      set: (ref, value) => {
        this.documents.set(ref.path, value);
      },
    };
    return worker(transaction);
  }

  get(path) {
    return this.documents.get(path);
  }
}

function actor(role = "editor") {
  return { uid: `${role}-1`, role, email: `${role}@dacvn.com.vn` };
}

function contact(overrides = {}) {
  return {
    id: "contact_primary",
    name: "Nguyễn An",
    title: "Trưởng phòng",
    phone: "0909000000",
    email: "AN@DACVN.COM.VN",
    isPrimary: true,
    ...overrides,
  };
}

function organizationInput(overrides = {}) {
  return {
    id: "org_don_vi_tu_van",
    expectedRevision: 0,
    name: "  Công ty Tư vấn Ánh Dương  ",
    type: "design_consultant",
    province: "Đà Nẵng",
    address: "123 Đường Mẫu",
    capabilityProfile: "Quy hoạch\r\nMôi trường",
    attachments: [],
    contacts: [contact()],
    notes: "Dòng một\r\nDòng hai",
    ...overrides,
  };
}

const firstTime = Timestamp.fromDate(new Date("2026-07-22T01:02:03.000Z"));
const secondTime = Timestamp.fromDate(new Date("2026-07-22T02:03:04.000Z"));
const thirdTime = Timestamp.fromDate(new Date("2026-07-22T03:04:05.000Z"));

test("server chuẩn hóa, tạo organization và snapshot bất biến trong một transaction", async () => {
  const db = new FakeFirestore();
  const result = await saveOrganization({
    db,
    actor: actor("editor"),
    input: organizationInput(),
    now: firstTime,
  });

  const saved = db.get("dlegal_organizations/org_don_vi_tu_van");
  const snapshot = db.get("dlegal_organizations/org_don_vi_tu_van/snapshots/r000001");
  assert.equal(saved.name, "Công ty Tư vấn Ánh Dương");
  assert.equal(saved.capabilityProfile, "Quy hoạch\nMôi trường");
  assert.deepEqual(saved.attachments, []);
  assert.deepEqual(saved.projectIds, []);
  assert.equal(saved.contacts[0].email, "an@dacvn.com.vn");
  assert.equal(saved.primaryContactId, "contact_primary");
  assert.equal(saved.notes, "Dòng một\nDòng hai");
  assert.equal(saved.revision, 1);
  assert.equal(saved.createdBy, "editor-1");
  assert.equal(snapshot.operation, "create");
  assert.equal(snapshot.snapshotBy, "editor-1");
  assert.equal(Object.hasOwn(snapshot.data, "createdAt"), false);
  assert.equal(Object.hasOwn(snapshot.data, "updatedAt"), false);
  assert.equal(Object.hasOwn(snapshot.data, "archivedAt"), false);
  assert.equal(result.organization.createdAt, "2026-07-22T01:02:03.000Z");
  assert.equal(result.organization.stateRevision, 1);
});

test("cập nhật dùng optimistic revision và giữ nguyên thông tin tạo", async () => {
  const db = new FakeFirestore();
  await saveOrganization({ db, actor: actor(), input: organizationInput(), now: firstTime });
  const result = await saveOrganization({
    db,
    actor: actor("admin"),
    input: organizationInput({ expectedRevision: 1, name: "Tên đã cập nhật" }),
    now: secondTime,
  });

  const saved = db.get("dlegal_organizations/org_don_vi_tu_van");
  assert.equal(saved.name, "Tên đã cập nhật");
  assert.equal(saved.revision, 2);
  assert.equal(saved.snapshotId, "r000002");
  assert.equal(saved.createdBy, "editor-1");
  assert.equal(saved.updatedBy, "admin-1");
  assert.equal(db.get("dlegal_organizations/org_don_vi_tu_van/snapshots/r000002").operation, "update");
  assert.equal(result.operation, "update");

  await assert.rejects(
    saveOrganization({
      db,
      actor: actor(),
      input: organizationInput({ expectedRevision: 1 }),
      now: thirdTime,
    }),
    (error) => error.code === "failed-precondition" && error.details.actualRevision === 2,
  );
});

test("validation backend khóa schema và toàn bộ bất biến của người liên hệ", () => {
  const invalidInputs = [
    organizationInput({ injectedRole: "owner" }),
    organizationInput({ name: "X".repeat(301) }),
    organizationInput({ capabilityProfile: "X".repeat(6001) }),
    organizationInput({ attachments: Array.from({ length: 11 }, () => ({})) }),
    organizationInput({ website: "https://khong-con-ho-tro.example" }),
    organizationInput({ contacts: [contact({ internalRole: "owner" })] }),
    organizationInput({ contacts: [contact({ id: "contact invalid" })] }),
    organizationInput({ contacts: [contact({ name: "" })] }),
    organizationInput({ contacts: [contact({ email: "email-khong-hop-le" })] }),
    organizationInput({ contacts: [contact({ isPrimary: false })] }),
    organizationInput({
      contacts: [
        contact(),
        contact({ name: "Người thứ hai", isPrimary: false }),
      ],
    }),
    organizationInput({ contacts: Array.from({ length: 11 }, () => contact()) }),
  ];
  for (const input of invalidInputs) {
    assert.throws(
      () => normalizeSaveInput(input),
      (error) => error.code === "invalid-argument",
    );
  }
});

test("backend chỉ chấp nhận các nhóm tổ chức trong danh mục mới", () => {
  for (const type of [
    "government",
    "review_consultant",
    "design_consultant",
    "geological_survey_consultant",
    "environment_irc_erc_consultant",
    "pccc_consultant",
  ]) {
    assert.equal(normalizeSaveInput(organizationInput({ type })).profile.type, type);
  }
  assert.throws(
    () => normalizeSaveInput(organizationInput({ type: "partner" })),
    (error) => error.code === "invalid-argument" && error.message === "Loại tổ chức không hợp lệ.",
  );
});

test("server sinh ID an toàn khi client không cung cấp mã", () => {
  let sequence = 0;
  const normalized = normalizeSaveInput(organizationInput({
    id: "",
    contacts: [{ ...contact(), id: "" }],
  }), (prefix) => `${prefix}_generated_${sequence += 1}`);
  assert.equal(normalized.id, "org_generated_1");
  assert.equal(normalized.profile.contacts[0].id, "contact_generated_2");
});

test("Viewer không thể gọi backend ghi danh bạ", async () => {
  await assert.rejects(
    saveOrganization({
      db: new FakeFirestore(),
      actor: actor("viewer"),
      input: organizationInput(),
      now: firstTime,
    }),
    (error) => error.code === "permission-denied",
  );
});

test("chỉ Owner/Admin được archive và restore với lý do, revision chính xác", async () => {
  const db = new FakeFirestore();
  await saveOrganization({ db, actor: actor(), input: organizationInput(), now: firstTime });

  await assert.rejects(
    archiveOrganization({
      db,
      actor: actor("editor"),
      input: { id: "org_don_vi_tu_van", archived: true, expectedRevision: 1, reason: "Tạm dừng" },
      now: secondTime,
    }),
    (error) => error.code === "permission-denied",
  );

  const archived = await archiveOrganization({
    db,
    actor: actor("admin"),
    input: {
      id: "org_don_vi_tu_van",
      archived: true,
      expectedRevision: 1,
      reason: "Ngừng hợp tác theo quyết định mới.",
    },
    now: secondTime,
  });
  assert.equal(archived.organization.archived, true);
  assert.equal(archived.organization.revision, 2);
  assert.equal(archived.organization.archiveReason, "Ngừng hợp tác theo quyết định mới.");
  assert.equal(
    db.get("dlegal_organizations/org_don_vi_tu_van/snapshots/r000002").operation,
    "archive",
  );

  const restored = await archiveOrganization({
    db,
    actor: actor("owner"),
    input: {
      id: "org_don_vi_tu_van",
      archived: false,
      expectedRevision: 2,
      reason: "Khôi phục để tiếp tục sử dụng.",
    },
    now: thirdTime,
  });
  assert.equal(restored.organization.archived, false);
  assert.equal(restored.organization.revision, 3);
  assert.equal(restored.organization.archiveReason, "");
  const restoreSnapshot = db.get("dlegal_organizations/org_don_vi_tu_van/snapshots/r000003");
  assert.equal(restoreSnapshot.operation, "restore");
  assert.equal(restoreSnapshot.operationReason, "Khôi phục để tiếp tục sử dụng.");
});

test("không cho sửa organization đã archive hoặc archive lặp trạng thái", async () => {
  const db = new FakeFirestore();
  await saveOrganization({ db, actor: actor(), input: organizationInput(), now: firstTime });
  await archiveOrganization({
    db,
    actor: actor("owner"),
    input: {
      id: "org_don_vi_tu_van",
      archived: true,
      expectedRevision: 1,
      reason: "Lưu trữ theo yêu cầu quản trị.",
    },
    now: secondTime,
  });
  await assert.rejects(
    saveOrganization({
      db,
      actor: actor(),
      input: organizationInput({ expectedRevision: 2 }),
      now: thirdTime,
    }),
    (error) => error.code === "failed-precondition" && /khôi phục/.test(error.message),
  );
  await assert.rejects(
    archiveOrganization({
      db,
      actor: actor("admin"),
      input: {
        id: "org_don_vi_tu_van",
        archived: true,
        expectedRevision: 2,
        reason: "Thử lưu trữ lần nữa.",
      },
      now: thirdTime,
    }),
    (error) => error.code === "failed-precondition",
  );
});

test("không tự sửa ngầm bản ghi hiện tại có envelope bị hỏng", async () => {
  const db = new FakeFirestore({
    "dlegal_organizations/org_don_vi_tu_van": {
      schemaVersion: 1,
      id: "org_don_vi_tu_van",
      status: "active",
      revision: "1",
      createdAt: firstTime,
      createdBy: "editor-1",
    },
  });
  await assert.rejects(
    saveOrganization({
      db,
      actor: actor(),
      input: organizationInput({ expectedRevision: 1 }),
      now: secondTime,
    }),
    (error) => error.code === "failed-precondition" && /không hợp lệ/.test(error.message),
  );
});
