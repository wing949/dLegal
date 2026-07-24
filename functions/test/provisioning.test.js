"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  deterministicUid,
  undisclosedPassword,
  dispatchPasswordSetupEmail,
  provisionMember,
} = require("../src/provisioning");

function createFakeDb(seed = {}) {
  const members = new Map(Object.entries(seed));

  function snapshotFor(uid) {
    const data = members.get(uid);
    return {
      id: uid,
      exists: data !== undefined,
      data: () => data,
    };
  }

  const collection = {
    doc(uid) {
      return {
        id: uid,
        async get() {
          return snapshotFor(uid);
        },
        async create(data) {
          if (members.has(uid)) {
            const error = new Error("Document already exists");
            error.code = 6;
            throw error;
          }
          members.set(uid, data);
        },
        async delete() {
          members.delete(uid);
        },
      };
    },
    where(field, operator, value) {
      assert.equal(field, "normalizedEmail");
      assert.equal(operator, "==");
      return {
        limit(limit) {
          return {
            async get() {
              const docs = [...members.entries()]
                .filter(([, data]) => data.normalizedEmail === value)
                .slice(0, limit)
                .map(([uid]) => snapshotFor(uid));
              return { docs };
            },
          };
        },
      };
    },
  };

  return {
    collection(name) {
      assert.equal(name, "dlegal_workspace_members");
      return collection;
    },
    member(uid) {
      return members.get(uid);
    },
    hasMember(uid) {
      return members.has(uid);
    },
  };
}

function createActor() {
  return { uid: "owner-1" };
}

function createInput(overrides = {}) {
  return {
    email: "existing@dacvn.com.vn",
    displayName: "Existing User",
    role: "viewer",
    ...overrides,
  };
}

test("UID xác định theo email và không làm lộ email", () => {
  const first = deterministicUid("owner@dacvn.com.vn");
  assert.equal(first, deterministicUid("owner@dacvn.com.vn"));
  assert.notEqual(first, deterministicUid("other@dacvn.com.vn"));
  assert.match(first, /^dlegal_[a-f0-9]{40}$/);
  assert.equal(first.includes("owner"), false);
});

test("mật khẩu bootstrap ngẫu nhiên đáp ứng đủ nhóm ký tự", () => {
  const first = undisclosedPassword();
  const second = undisclosedPassword();
  assert.notEqual(first, second);
  assert.ok(first.length >= 40);
  assert.match(first, /[A-Z]/);
  assert.match(first, /[a-z]/);
  assert.match(first, /[0-9]/);
  assert.match(first, /[^A-Za-z0-9]/);
});

test("email thiết lập dùng PASSWORD_RESET và không trả link cho caller", async () => {
  const originalFetch = global.fetch;
  let captured;
  global.fetch = async (url, options) => {
    captured = { url, options };
    return { ok: true };
  };
  try {
    const result = await dispatchPasswordSetupEmail({
      apiKey: "test-key",
      continueUrl: "https://legal.dacvn.top/auth/action",
      email: "owner@dacvn.com.vn",
    });
    assert.equal(result, undefined);
    assert.match(captured.url, /accounts:sendOobCode/);
    assert.deepEqual(JSON.parse(captured.options.body), {
      requestType: "PASSWORD_RESET",
      email: "owner@dacvn.com.vn",
      continueUrl: "https://legal.dacvn.top/auth/action",
      canHandleCodeInApp: false,
    });
  } finally {
    global.fetch = originalFetch;
  }
});

test("liên kết email đã có trong Firebase Authentication bằng UID hiện hữu", async () => {
  const originalFetch = global.fetch;
  global.fetch = async () => ({ ok: true });

  const db = createFakeDb();
  const claimsCalls = [];
  let createUserCalled = false;
  const auth = {
    async getUserByEmail() {
      return {
        uid: "firebase-existing-uid",
        customClaims: {
          unrelatedClaim: "preserved",
          dlegalFutureFlag: "preserved",
          dlegalRiskEditor: false,
        },
      };
    },
    async createUser() {
      createUserCalled = true;
      throw new Error("Không được tạo user mới.");
    },
    async setCustomUserClaims(uid, claims) {
      claimsCalls.push({ uid, claims });
    },
  };

  try {
    const result = await provisionMember({
      db,
      auth,
      actor: createActor(),
      input: createInput(),
      apiKey: "test-key",
      continueUrl: "https://legal.dacvn.top/auth/action",
    });

    assert.deepEqual(result, {
      uid: "firebase-existing-uid",
      email: "existing@dacvn.com.vn",
      status: "created",
      setupEmailSent: true,
      initialPasswordSet: false,
    });
    assert.equal(createUserCalled, false);
    assert.equal(db.hasMember(deterministicUid("existing@dacvn.com.vn")), false);
    assert.equal(db.member("firebase-existing-uid").normalizedEmail, "existing@dacvn.com.vn");
    assert.deepEqual(claimsCalls, [{
      uid: "firebase-existing-uid",
      claims: {
        unrelatedClaim: "preserved",
        dlegalFutureFlag: "preserved",
        dlegalWorkspaceMember: true,
        dlegalRole: "viewer",
        dlegalStatus: "pending",
      },
    }]);
  } finally {
    global.fetch = originalFetch;
  }
});

test("mật khẩu khởi tạo chỉ chuyển tới Firebase Auth, không lưu vào member hoặc gửi email", async () => {
  const db = createFakeDb();
  let createdUser;
  let setupEmailRequested = false;
  const originalFetch = global.fetch;
  global.fetch = async () => {
    setupEmailRequested = true;
    return { ok: true };
  };
  const auth = {
    async getUserByEmail() {
      const error = new Error("missing");
      error.code = "auth/user-not-found";
      throw error;
    },
    async createUser(data) {
      createdUser = data;
    },
    async setCustomUserClaims() {},
  };
  const input = createInput({
    email: "new.member@dacvn.com.vn",
    password: "KhoiTao@2026",
  });

  try {
    const result = await provisionMember({
      db,
      auth,
      actor: createActor(),
      input,
      apiKey: "test-key",
      continueUrl: "https://legal.dacvn.top/auth/action",
    });

    assert.equal(createdUser.password, input.password);
    assert.equal(setupEmailRequested, false);
    assert.deepEqual(result, {
      uid: deterministicUid(input.email),
      email: input.email,
      status: "created",
      setupEmailSent: false,
      initialPasswordSet: true,
    });
    assert.equal(Object.hasOwn(db.member(deterministicUid(input.email)), "password"), false);
  } finally {
    global.fetch = originalFetch;
  }
});

test("từ chối liên kết nếu email đã thuộc member có UID khác", async () => {
  const db = createFakeDb({
    "legacy-member-uid": {
      uid: "legacy-member-uid",
      normalizedEmail: "existing@dacvn.com.vn",
      role: "viewer",
      status: "pending",
    },
  });
  let claimsCalled = false;
  const auth = {
    async getUserByEmail() {
      return { uid: "firebase-existing-uid", customClaims: {} };
    },
    async createUser() {
      throw new Error("Không được tạo user mới.");
    },
    async setCustomUserClaims() {
      claimsCalled = true;
    },
  };

  await assert.rejects(
    provisionMember({
      db,
      auth,
      actor: createActor(),
      input: createInput(),
      apiKey: "test-key",
      continueUrl: "https://legal.dacvn.top/auth/action",
    }),
    (error) => error.code === "already-exists" && /mã người dùng khác/.test(error.message),
  );

  assert.equal(claimsCalled, false);
  assert.equal(db.hasMember("firebase-existing-uid"), false);
  assert.equal(db.hasMember("legacy-member-uid"), true);
});

test("rollback chỉ xóa member vừa tạo khi cập nhật claims thất bại", async () => {
  const db = createFakeDb();
  const auth = {
    async getUserByEmail() {
      return { uid: "firebase-existing-uid", customClaims: {} };
    },
    async createUser() {
      throw new Error("Không được tạo user mới.");
    },
    async setCustomUserClaims() {
      throw new Error("Claims unavailable");
    },
  };

  await assert.rejects(
    provisionMember({
      db,
      auth,
      actor: createActor(),
      input: createInput(),
      apiKey: "test-key",
      continueUrl: "https://legal.dacvn.top/auth/action",
    }),
    (error) => error.message === "Claims unavailable"
      && error.runtimeStage === "provision-auth-claims",
  );

  assert.equal(db.hasMember("firebase-existing-uid"), false);
});

test("lỗi tạo Firebase Auth được gắn chặng chẩn đoán không nhạy cảm", async () => {
  const db = createFakeDb();
  const auth = {
    async getUserByEmail() {
      const error = new Error("missing");
      error.code = "auth/user-not-found";
      throw error;
    },
    async createUser() {
      const error = new Error("Authentication unavailable");
      error.code = "auth/internal-error";
      throw error;
    },
    async setCustomUserClaims() {
      throw new Error("Không được gọi khi tạo user thất bại.");
    },
  };

  await assert.rejects(
    provisionMember({
      db,
      auth,
      actor: createActor(),
      input: createInput({ email: "new.member@dacvn.com.vn" }),
      apiKey: "test-key",
      continueUrl: "https://legal.dacvn.top/auth/action",
    }),
    (error) => error.code === "auth/internal-error"
      && error.runtimeStage === "provision-auth-user",
  );

  assert.equal(db.hasMember(deterministicUid("new.member@dacvn.com.vn")), false);
});
