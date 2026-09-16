"use strict";

const assert = require("node:assert/strict");
const { Readable } = require("node:stream");
const { Timestamp } = require("firebase-admin/firestore");
const { DomainError } = require("../functions/src/errors");
const { COLLECTIONS } = require("../functions/src/constants");
const { DEFAULT_ROLE_PERMISSIONS } = require("../functions/src/permissions");
const { __test__: rpc } = require("../api/auth-rpc");

const tests = [];

function test(name, fn) {
  tests.push({ name, fn });
}

test("MFA quản trị đã loại bỏ không còn được công bố qua Auth RPC", async () => {
  assert.equal(rpc.ACTIONS.has("resetMemberMfa"), false);
  assert.equal(rpc.ADMIN_ACTIONS.has("resetMemberMfa"), false);
  assert.equal(Object.hasOwn(rpc.ACTION_DATA_FIELDS, "resetMemberMfa"), false);
});

test("RPC exposes scoped project access discovery without admin access", async () => {
  assert.equal(rpc.ACTIONS.has("listMyProjectAccess"), true);
  assert.equal(rpc.ADMIN_ACTIONS.has("listMyProjectAccess"), false);
  assert.deepEqual(rpc.ACTION_DATA_FIELDS.listMyProjectAccess, []);

  const calls = [];
  const execute = rpc.createActionExecutor({
    db: { marker: "db" },
    loadCaller: async () => ({ uid: "member-1", role: "viewer" }),
    listMyProjectAccess: async payload => {
      calls.push(payload);
      return { grants: [{ projectId: "project-a", role: "editor" }] };
    },
  });
  const result = await execute(
    "listMyProjectAccess",
    {},
    { callableRequest: { auth: { uid: "member-1" } } },
  );

  assert.deepEqual(result.grants, [{ projectId: "project-a", role: "editor" }]);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].actor.uid, "member-1");
});

test("RPC exposes legal taxonomy suggestions to workspace users without Admin access", async () => {
  assert.equal(rpc.ACTIONS.has("getLegalTaxonomy"), true);
  assert.equal(rpc.ADMIN_ACTIONS.has("getLegalTaxonomy"), false);
  assert.deepEqual(rpc.ACTION_DATA_FIELDS.getLegalTaxonomy, []);

  const calls = [];
  const execute = rpc.createActionExecutor({
    db: { marker: "db" },
    loadCaller: async () => ({ uid: "member-1", role: "viewer" }),
    getLegalTaxonomy: async payload => {
      calls.push(payload);
      return { revision: 2, documentTypes: ["Luật"], fields: ["Quy hoạch"] };
    },
  });
  const result = await execute(
    "getLegalTaxonomy",
    {},
    { callableRequest: { auth: { uid: "member-1" } } },
  );

  assert.deepEqual(result, { revision: 2, documentTypes: ["Luật"], fields: ["Quy hoạch"] });
  assert.equal(calls[0].actor.uid, "member-1");
});

test("RPC exposes the complete Governance contract through authenticated actions", async () => {
  const expectedActions = [
    "getGovernanceOverview", "saveRoadmap", "renameRoadmapRevision", "saveGovernanceSetting", "saveDepartment",
    "saveProjectAccess", "removeProjectAccess", "listAuditEvents", "getExecutiveAnalytics",
  ];
  expectedActions.forEach(action => {
    assert.equal(rpc.ACTIONS.has(action), true, `${action} is missing from ACTIONS`);
    assert.equal(rpc.ADMIN_ACTIONS.has(action), true, `${action} is missing from ADMIN_ACTIONS`);
  });
  assert.deepEqual(rpc.ACTION_DATA_FIELDS.getGovernanceOverview, []);
  assert.deepEqual(rpc.ACTION_DATA_FIELDS.saveRoadmap, ["nodes", "expectedRevision", "reason", "revisionName"]);
  assert.deepEqual(rpc.ACTION_DATA_FIELDS.renameRoadmapRevision, ["revision", "revisionName"]);
  assert.deepEqual(rpc.ACTION_DATA_FIELDS.saveGovernanceSetting, ["scope", "value", "expectedRevision", "reason"]);

  const calls = [];
  const audits = [];
  const execute = rpc.createActionExecutor({
    db: { marker: "db" },
    loadCaller: async () => ({ uid: "owner-1", role: "owner" }),
    getGovernanceOverview: async payload => {
      calls.push(payload);
      return { capabilities: { roadmap: true }, allowedAiModels: ["z-ai/glm-5.2"], resources: [] };
    },
    renameRoadmapRevision: async payload => {
      calls.push(payload);
      return { revision: payload.revision, revisionName: payload.revisionName };
    },
    writeAudit: async (...args) => audits.push(args),
  });
  const result = await execute(
    "getGovernanceOverview",
    {},
    { callableRequest: { auth: { uid: "owner-1" } } },
  );
  assert.deepEqual(result.allowedAiModels, ["z-ai/glm-5.2"]);
  assert.equal(calls[0].actor.uid, "owner-1");
  const renamed = await execute(
    "renameRoadmapRevision",
    { revision: 2, revisionName: "Mẫu lộ trình 1" },
    { callableRequest: { auth: { uid: "owner-1" } } },
  );
  assert.equal(renamed.revisionName, "Mẫu lộ trình 1");
  assert.equal(calls[1].revision, 2);
  assert.equal(audits[0][2], "governance.roadmap_revision_rename");
});

test("RPC exposes the project-overview roadmap template to project creators", async () => {
  assert.equal(rpc.ACTIONS.has("getDefaultProjectWorkflowTemplate"), true);
  assert.equal(rpc.ADMIN_ACTIONS.has("getDefaultProjectWorkflowTemplate"), false);
  assert.deepEqual(rpc.ACTION_DATA_FIELDS.getDefaultProjectWorkflowTemplate, []);
  const calls = [];
  const execute = rpc.createActionExecutor({
    db: { marker: "db" },
    loadCaller: async () => ({ uid: "editor-1", role: "editor" }),
    getDefaultProjectWorkflowTemplate: async payload => {
      calls.push(payload);
      return { revision: 3, nodes: [{ code: "CP1", workItems: [{ key: "erc" }] }] };
    },
  });
  const result = await execute(
    "getDefaultProjectWorkflowTemplate",
    {},
    { callableRequest: { auth: { uid: "editor-1" } } },
  );
  assert.equal(result.revision, 3);
  assert.equal(calls[0].actor.uid, "editor-1");
});

class MockResponse {
  constructor() {
    this.statusCode = 200;
    this.headers = new Map();
    this.body = "";
  }

  setHeader(name, value) {
    this.headers.set(String(name).toLowerCase(), String(value));
  }

  getHeader(name) {
    return this.headers.get(String(name).toLowerCase());
  }

  end(value = "") {
    this.body = String(value);
  }

  json() {
    return JSON.parse(this.body);
  }
}

class FakeDocumentSnapshot {
  constructor(ref, value) {
    this.ref = ref;
    this.id = ref.id;
    this.exists = value !== undefined;
    this._value = value;
  }

  data() {
    return this.exists ? { ...this._value } : undefined;
  }
}

class FakeDocumentReference {
  constructor(db, collectionName, id) {
    this.db = db;
    this.collectionName = collectionName;
    this.id = id;
  }

  async get() {
    return new FakeDocumentSnapshot(this, this.db._get(this.collectionName, this.id));
  }

  async create(value) {
    if (this.db._get(this.collectionName, this.id) !== undefined) {
      const error = new Error("already exists");
      error.code = 6;
      throw error;
    }
    this.db._set(this.collectionName, this.id, { ...value });
  }

  async update(patch) {
    const current = this.db._get(this.collectionName, this.id);
    if (current === undefined) throw new Error("missing document");
    this.db._set(this.collectionName, this.id, { ...current, ...patch });
  }

  async set(value, options = {}) {
    const current = this.db._get(this.collectionName, this.id);
    this.db._set(
      this.collectionName,
      this.id,
      options.merge && current ? { ...current, ...value } : { ...value },
    );
  }

  async delete() {
    this.db._collection(this.collectionName).delete(this.id);
  }

  collection(name) {
    return new FakeCollectionReference(this.db, `${this.collectionName}/${this.id}/${name}`);
  }
}

class FakeQuery {
  constructor(db, collectionName, state = {}) {
    this.db = db;
    this.collectionName = collectionName;
    this.filters = state.filters || [];
    this.orderField = state.orderField || null;
    this.limitCount = state.limitCount || null;
    this.cursor = state.cursor || null;
  }

  _copy(patch) {
    return new FakeQuery(this.db, this.collectionName, {
      filters: this.filters,
      orderField: this.orderField,
      limitCount: this.limitCount,
      cursor: this.cursor,
      ...patch,
    });
  }

  where(field, operator, value) {
    assert.equal(operator, "==");
    return this._copy({ filters: [...this.filters, { field, value }] });
  }

  orderBy(field) {
    return this._copy({ orderField: field });
  }

  limit(value) {
    return this._copy({ limitCount: value });
  }

  startAfter(value) {
    return this._copy({ cursor: value });
  }

  async get() {
    let rows = [...this.db._collection(this.collectionName).entries()]
      .map(([id, value]) => ({ id, value }));
    for (const filter of this.filters) {
      rows = rows.filter((row) => row.value?.[filter.field] === filter.value);
    }
    if (this.orderField) {
      rows.sort((a, b) => String(a.value?.[this.orderField] || "")
        .localeCompare(String(b.value?.[this.orderField] || "")));
    }
    if (this.cursor !== null && this.orderField) {
      rows = rows.filter((row) => String(row.value?.[this.orderField] || "") > this.cursor);
    }
    if (Number.isInteger(this.limitCount)) rows = rows.slice(0, this.limitCount);
    return {
      docs: rows.map((row) => new FakeDocumentSnapshot(
        new FakeDocumentReference(this.db, this.collectionName, row.id),
        row.value,
      )),
    };
  }
}

class FakeCollectionReference extends FakeQuery {
  doc(id) {
    return new FakeDocumentReference(this.db, this.collectionName, id);
  }

  async add(value) {
    const id = `auto_${this.db.autoId += 1}`;
    const ref = this.doc(id);
    await ref.create(value);
    return ref;
  }
}

class FakeFirestore {
  constructor(seed = {}) {
    this.collections = new Map();
    this.autoId = 0;
    for (const [collectionName, docs] of Object.entries(seed)) {
      this.collections.set(collectionName, new Map(
        Object.entries(docs).map(([id, value]) => [id, { ...value }]),
      ));
    }
  }

  _collection(name) {
    if (!this.collections.has(name)) this.collections.set(name, new Map());
    return this.collections.get(name);
  }

  _get(collectionName, id) {
    return this._collection(collectionName).get(id);
  }

  _set(collectionName, id, value) {
    this._collection(collectionName).set(id, value);
  }

  collection(name) {
    return new FakeCollectionReference(this, name);
  }

  async runTransaction(worker) {
    const transaction = {
      get: (target) => target.get(),
      create: (ref, value) => ref.create(value),
      set: (ref, value) => this._set(ref.collectionName, ref.id, { ...value }),
      update: (ref, patch) => ref.update(patch),
    };
    return worker(transaction);
  }
}

class FakeAuth {
  constructor(users = {}) {
    this.users = new Map(Object.entries(users).map(([uid, user]) => [uid, {
      uid,
      emailVerified: false,
      disabled: false,
      customClaims: {},
      metadata: {},
      multiFactor: { enrolledFactors: [] },
      ...user,
    }]));
    this.calls = [];
  }

  async getUser(uid) {
    const user = this.users.get(uid);
    if (!user) throw new Error(`unknown user ${uid}`);
    return user;
  }

  async getUsers(identifiers) {
    return {
      users: identifiers.map(({ uid }) => this.users.get(uid)).filter(Boolean),
    };
  }

  async updateUser(uid, patch) {
    const user = await this.getUser(uid);
    Object.assign(user, patch);
    this.calls.push({ method: "updateUser", uid, patch });
    return user;
  }

  async setCustomUserClaims(uid, claims) {
    const user = await this.getUser(uid);
    user.customClaims = { ...claims };
    this.calls.push({ method: "setCustomUserClaims", uid, claims: { ...claims } });
  }

  async revokeRefreshTokens(uid) {
    await this.getUser(uid);
    this.calls.push({ method: "revokeRefreshTokens", uid });
  }
}

function member(uid, email, role = "viewer", status = "active", extras = {}) {
  return {
    schemaVersion: 1,
    uid,
    email,
    normalizedEmail: email,
    displayName: email.split("@", 1)[0],
    role,
    status,
    emailVerified: status === "active",
    mfaRequired: false,
    mfaEnrolled: false,
    createdAt: Timestamp.fromMillis(1_700_000_000_000),
    createdBy: "bootstrap",
    updatedAt: Timestamp.fromMillis(1_700_000_000_000),
    updatedBy: "bootstrap",
    activatedAt: status === "active" ? Timestamp.fromMillis(1_700_000_000_000) : null,
    lastSignInAt: null,
    ...extras,
  };
}

const VALID_WEBP_AVATAR = "data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAADQAQCdASoBAAEAAUAmJaQAA3AA/vuUAAA=";

function decodedToken(overrides = {}) {
  return {
    uid: "owner-1",
    sub: "owner-1",
    email: "owner@dacvn.com.vn",
    email_verified: true,
    auth_time: Math.floor(Date.now() / 1000),
    firebase: {
      sign_in_provider: "password",
    },
    ...overrides,
  };
}

function request(overrides = {}) {
  const headers = {
    authorization: "Bearer valid-token",
    "content-type": "application/json; charset=utf-8",
    origin: "https://legal.dacvn.top",
    "x-forwarded-host": "legal.dacvn.top",
    "sec-fetch-site": "same-origin",
    "x-forwarded-for": "203.0.113.10",
    ...(overrides.headers || {}),
  };
  for (const [key, value] of Object.entries(headers)) {
    if (value === null || value === undefined) delete headers[key];
  }
  return {
    method: overrides.method || "POST",
    headers,
    body: overrides.body === undefined
      ? { action: "bootstrapSession", data: {} }
      : overrides.body,
    socket: { remoteAddress: "203.0.113.10" },
  };
}

function assertErrorShape(response, statusCode, code) {
  assert.equal(response.statusCode, statusCode);
  const body = response.json();
  assert.deepEqual(Object.keys(body), ["error"]);
  assert.deepEqual(Object.keys(body.error).sort(), ["code", "details", "message", "messageKey"]);
  assert.equal(body.error.code, code);
  assert.equal(body.error.messageKey, `api.${code}`);
  assert.equal(typeof body.error.message, "string");
  assert.ok(body.error.message.length > 0);
  assert.ok(body.error.details === null || typeof body.error.details === "object");
  return body.error;
}

function baseHandler(overrides = {}) {
  const tokenProvider = overrides.tokenProvider || (() => decodedToken());
  return rpc.createAuthRpcHandler({
    db: overrides.db || {},
    auth: overrides.auth || {},
    verifyIdToken: overrides.verifyIdToken || (async () => tokenProvider()),
    verifyAppCheck: overrides.verifyAppCheck || (async () => ({ verified: true })),
    consumeActorRateLimit: overrides.consumeActorRateLimit || (async () => undefined),
    consumePreauthRateLimit: overrides.consumePreauthRateLimit || (() => ({
      allowed: true,
      retryAfterSeconds: 0,
    })),
    logTiming: false,
    executeAction: overrides.executeAction || (async (_action, _data, identity) => ({
      uid: identity.uid,
      email: identity.email,
    })),
    ...overrides.dependencies,
  });
}

test("RPC Comment dùng quyền Editor, schema hẹp và audit riêng", async () => {
  assert.equal(rpc.ACTIONS.has("saveProjectComment"), true);
  assert.equal(rpc.ADMIN_ACTIONS.has("saveProjectComment"), false);
  assert.deepEqual(
    rpc.ACTION_DATA_FIELDS.saveProjectComment,
    ["projectId", "stepId", "itemIndex", "comment", "iterationId"],
  );

  const input = {
    projectId: 1,
    stepId: 2,
    itemIndex: 0,
    comment: { text: "Cần bổ sung", done: false },
    iterationId: "amendment_2",
  };
  const parsed = await rpc.parseBody(request({
    body: { action: "saveProjectComment", data: input },
  }));
  assert.deepEqual(parsed, { action: "saveProjectComment", data: input });

  const calls = [];
  const audits = [];
  const execute = rpc.createActionExecutor({
    db: { marker: "db" },
    loadCaller: async () => ({ uid: "editor-1", role: "editor" }),
    saveProjectComment: async payload => {
      calls.push(payload);
      return {
        ok: true,
        revision: 9,
        comment: payload.input.comment,
      };
    },
    writeAudit: async (_db, _actor, action, _target, metadata) => {
      audits.push({ action, metadata });
    },
  });
  const result = await execute(
    "saveProjectComment",
    parsed.data,
    { callableRequest: { auth: { uid: "editor-1" } } },
  );

  assert.equal(result.revision, 9);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].input, {
    projectId: 1,
    stepId: 2,
    itemIndex: 0,
    comment: { text: "Cần bổ sung", done: false },
    iterationId: "amendment_2",
  });
  assert.equal(typeof calls[0].now?.toMillis, "function");
  assert.equal(audits[0].action, "project.comment_save");
  assert.equal(audits[0].metadata.deleted, false);
  assert.equal(audits[0].metadata.iterationId, "amendment_2");
  assert.equal(audits[0].metadata.revision, 9);
});

test("RPC thêm đợt điều chỉnh kết quả ghi mutation dự án và audit riêng", async () => {
  assert.equal(rpc.ACTIONS.has("addProjectAcceptanceResultIteration"), true);
  assert.equal(rpc.ADMIN_ACTIONS.has("addProjectAcceptanceResultIteration"), false);
  assert.deepEqual(rpc.ACTION_DATA_FIELDS.addProjectAcceptanceResultIteration, ["projectId", "stepId"]);

  const calls = [];
  const audits = [];
  const execute = rpc.createActionExecutor({
    db: { marker: "db" },
    loadCaller: async (_db, _request, options) => ({
      uid: "editor-1",
      role: "editor",
      permissions: ["workspace.access", "project.update"],
      recentAuth: options.recentAuth,
    }),
    addProjectAcceptanceResultIteration: async input => {
      calls.push(input);
      return {
        ok: true,
        project: { id: "D2503", step_1_iterations: ["initial", "amendment_1"] },
        iterationId: "amendment_1",
        revision: 11,
      };
    },
    writeAudit: async (...args) => audits.push(args),
  });

  const result = await execute(
    "addProjectAcceptanceResultIteration",
    { projectId: "D2503", stepId: 1 },
    { callableRequest: {}, token: { email_verified: true } },
  );

  assert.equal(result.iterationId, "amendment_1");
  assert.equal(calls[0].actor.uid, "editor-1");
  assert.equal(calls[0].actor.recentAuth, false);
  assert.deepEqual(calls[0].input, { projectId: "D2503", stepId: 1 });
  assert.equal(audits[0][2], "project_acceptance_result.iteration_add");
  assert.equal(audits[0][4].stepId, 1);
  assert.equal(audits[0][4].iterationId, "amendment_1");
});

test("RPC xóa đợt điều chỉnh kết quả ghi mutation dự án và audit riêng", async () => {
  assert.equal(rpc.ACTIONS.has("removeProjectAcceptanceResultIteration"), true);
  assert.equal(rpc.ADMIN_ACTIONS.has("removeProjectAcceptanceResultIteration"), false);
  assert.deepEqual(
    rpc.ACTION_DATA_FIELDS.removeProjectAcceptanceResultIteration,
    ["projectId", "stepId", "iterationId"],
  );

  const calls = [];
  const audits = [];
  const execute = rpc.createActionExecutor({
    db: { marker: "db" },
    loadCaller: async (_db, _request, options) => ({
      uid: "editor-1",
      role: "editor",
      permissions: ["workspace.access", "project.update"],
      recentAuth: options.recentAuth,
    }),
    removeProjectAcceptanceResultIteration: async input => {
      calls.push(input);
      return {
        ok: true,
        project: { id: "D2503", step_1_iterations: ["initial"] },
        iterationId: "amendment_1",
        revision: 12,
      };
    },
    writeAudit: async (...args) => audits.push(args),
  });

  const result = await execute(
    "removeProjectAcceptanceResultIteration",
    { projectId: "D2503", stepId: 1, iterationId: "amendment_1" },
    { callableRequest: {}, token: { email_verified: true } },
  );

  assert.equal(result.iterationId, "amendment_1");
  assert.equal(calls[0].actor.uid, "editor-1");
  assert.equal(calls[0].actor.recentAuth, false);
  assert.deepEqual(calls[0].input, { projectId: "D2503", stepId: 1, iterationId: "amendment_1" });
  assert.equal(audits[0][2], "project_acceptance_result.iteration_remove");
  assert.equal(audits[0][4].stepId, 1);
  assert.equal(audits[0][4].iterationId, "amendment_1");
});

test("method và origin bị chặn trước khi khởi tạo Firebase Admin", async () => {
  const handler = baseHandler();
  const methodResponse = new MockResponse();
  await handler(request({ method: "GET" }), methodResponse);
  assertErrorShape(methodResponse, 405, "method-not-allowed");
  assert.equal(methodResponse.getHeader("allow"), "POST");
  assert.match(methodResponse.getHeader("server-timing"), /auth;dur=0.*total;dur=/);
  assert.equal(
    methodResponse.getHeader("x-dlegal-timing"),
    methodResponse.getHeader("server-timing"),
  );
  assert.ok(methodResponse.getHeader("x-dlegal-request-id"));
  assert.ok(methodResponse.getHeader("x-dlegal-region"));

  const originResponse = new MockResponse();
  await handler(request({
    headers: {
      origin: "https://evil.example",
      "x-forwarded-host": "legal.dacvn.top",
      "sec-fetch-site": "cross-site",
    },
  }), originResponse);
  assertErrorShape(originResponse, 403, "permission-denied");

  const nullOriginResponse = new MockResponse();
  await handler(request({ headers: { origin: "null" } }), nullOriginResponse);
  assertErrorShape(nullOriginResponse, 403, "permission-denied");
});

test("origin được cấu hình rõ ràng hoạt động cả với CORS cross-site", () => {
  const previous = process.env.DLEGAL_ALLOWED_ORIGINS;
  process.env.DLEGAL_ALLOWED_ORIGINS = "https://portal.dacvn.com.vn";
  try {
    assert.equal(rpc.isAllowedOrigin(request({
      headers: {
        origin: "https://portal.dacvn.com.vn",
        "sec-fetch-site": "cross-site",
      },
    })), true);
    assert.equal(rpc.isAllowedOrigin(request({
      headers: {
        origin: null,
        "sec-fetch-site": "cross-site",
      },
    })), false);
  } finally {
    if (previous === undefined) delete process.env.DLEGAL_ALLOWED_ORIGINS;
    else process.env.DLEGAL_ALLOWED_ORIGINS = previous;
  }
});

test("payload và action có schema chặt chẽ", async () => {
  const handler = baseHandler();
  const cases = [
    {
      req: request({ headers: { "content-type": null } }),
      status: 400,
      code: "invalid-argument",
    },
    {
      req: request({ body: "{not-json" }),
      status: 400,
      code: "invalid-argument",
    },
    {
      req: request({ body: { action: "bootstrapSession", data: {}, unexpected: true } }),
      status: 400,
      code: "invalid-argument",
    },
    {
      req: request({ body: { action: "bootstrapSession", data: { role: "owner" } } }),
      status: 400,
      code: "invalid-argument",
    },
    {
      req: request({
        body: {
          action: "saveOrganization",
          data: { name: "Tổ chức thử nghiệm", createdBy: "attacker" },
        },
      }),
      status: 400,
      code: "invalid-argument",
    },
    {
      req: request({ body: {
        action: "importWorkspaceMembers",
        data: { rows: [], members: [], idempotencyKey: "same" },
      } }),
      status: 400,
      code: "invalid-argument",
    },
    {
      req: request({ body: { action: "doesNotExist", data: {} } }),
      status: 404,
      code: "not-found",
    },
    {
      req: request({
        headers: { "content-length": String(rpc.MAX_BODY_BYTES + 1) },
      }),
      status: 413,
      code: "payload-too-large",
    },
  ];

  for (const item of cases) {
    const response = new MockResponse();
    await handler(item.req, response);
    assertErrorShape(response, item.status, item.code);
  }
});

test("Bearer, password provider và App Check được xác thực", async () => {
  const noBearerResponse = new MockResponse();
  await baseHandler()(request({ headers: { authorization: null } }), noBearerResponse);
  assertErrorShape(noBearerResponse, 401, "unauthenticated");

  const rawJsonResponse = new MockResponse();
  await baseHandler()(request({
    headers: { authorization: null },
    // Vercel có thể chuyển body JSON ở dạng byte thô. Endpoint vẫn phải đọc
    // được action trước khi trả lỗi xác thực chuẩn, thay vì trả 500/400.
    body: Buffer.from(JSON.stringify({ action: "assignWorkItem", data: {} }), "utf8"),
  }), rawJsonResponse);
  assertErrorShape(rawJsonResponse, 401, "unauthenticated");

  const rawStreamResponse = new MockResponse();
  await baseHandler()(request({
    headers: { authorization: null },
    // Mô phỏng Vercel chuyển request body chưa được body-parser xử lý.
    body: Readable.from([Buffer.from(JSON.stringify({ action: "assignWorkItem", data: {} }), "utf8")]),
  }), rawStreamResponse);
  assertErrorShape(rawStreamResponse, 401, "unauthenticated");

  const invalidBearerResponse = new MockResponse();
  await baseHandler({
    verifyIdToken: async () => {
      const error = new Error("invalid token");
      error.code = "auth/invalid-id-token";
      throw error;
    },
  })(request(), invalidBearerResponse);
  assertErrorShape(invalidBearerResponse, 401, "unauthenticated");

  const googleResponse = new MockResponse();
  await baseHandler({
    tokenProvider: () => decodedToken({
      firebase: { sign_in_provider: "google.com" },
    }),
  })(request(), googleResponse);
  assertErrorShape(googleResponse, 403, "permission-denied");

  const appCheckResponse = new MockResponse();
  await baseHandler({
    verifyAppCheck: async () => {
      const error = new Error("missing app check");
      error.code = "app-check/missing-token";
      error.statusCode = 401;
      throw error;
    },
  })(request(), appCheckResponse);
  assertErrorShape(appCheckResponse, 401, "app-check-invalid");

  const transientTokenResponse = new MockResponse();
  await baseHandler({
    verifyIdToken: async () => {
      const error = new Error("temporary verifier outage");
      error.code = "auth/internal-error";
      throw error;
    },
  })(request(), transientTokenResponse);
  assertErrorShape(transientTokenResponse, 503, "unavailable");

  const transientAppCheckResponse = new MockResponse();
  await baseHandler({
    verifyAppCheck: async () => {
      const error = new Error("temporary app check outage");
      error.statusCode = 503;
      throw error;
    },
  })(request(), transientAppCheckResponse);
  assertErrorShape(transientAppCheckResponse, 503, "unavailable");

  const tokenIamResponse = new MockResponse();
  await baseHandler({
    verifyIdToken: async () => {
      const error = new Error("service account lacks permission");
      error.code = "auth/insufficient-permission";
      error.statusCode = 403;
      throw error;
    },
  })(request(), tokenIamResponse);
  assertErrorShape(tokenIamResponse, 503, "unavailable");

  const appCheckIamResponse = new MockResponse();
  await baseHandler({
    verifyAppCheck: async () => {
      const error = new Error("App Check IAM unavailable");
      error.code = "app-check/permission-denied";
      error.statusCode = 403;
      throw error;
    },
  })(request(), appCheckIamResponse);
  assertErrorShape(appCheckIamResponse, 503, "unavailable");
});

test("chỉ chấp nhận chính xác hai miền email công ty", async () => {
  for (const email of ["USER@DACVN.COM.VN", "user@dinco.com.vn"]) {
    const response = new MockResponse();
    await baseHandler({ tokenProvider: () => decodedToken({ email }) })(request(), response);
    assert.equal(response.statusCode, 200);
    assert.deepEqual(Object.keys(response.json()), ["data"]);
    assert.equal(response.json().data.email, email.toLowerCase());
  }

  for (const email of ["user@sub.dacvn.com.vn", "user@gmail.com", ""]) {
    const response = new MockResponse();
    await baseHandler({ tokenProvider: () => decodedToken({ email }) })(request(), response);
    assertErrorShape(response, 403, "permission-denied");
  }
});

test("mọi phản hồi thành công/lỗi giữ đúng envelope công khai", async () => {
  const successResponse = new MockResponse();
  await baseHandler({ executeAction: async () => ({ ok: true }) })(request(), successResponse);
  assert.equal(successResponse.statusCode, 200);
  assert.deepEqual(successResponse.json(), { data: { ok: true } });

  const domainResponse = new MockResponse();
  await baseHandler({
    executeAction: async () => {
      throw new DomainError("failed-precondition", "Chưa đủ điều kiện.");
    },
  })(request(), domainResponse);
  const domainError = assertErrorShape(domainResponse, 412, "failed-precondition");
  assert.equal(domainError.details, null);

  const internalResponse = new MockResponse();
  const originalConsoleError = console.error;
  console.error = () => undefined;
  try {
    await baseHandler({
      executeAction: async () => {
        throw new Error("secret backend detail");
      },
    })(request(), internalResponse);
  } finally {
    console.error = originalConsoleError;
  }
  const internalError = assertErrorShape(internalResponse, 500, "internal");
  assert.match(internalError.details.requestId, /^[A-Za-z0-9_-]+$/);
  assert.equal(internalResponse.body.includes("secret backend detail"), false);
});

test("chẩn đoán Firebase Auth phân loại Identity Toolkit mà không lộ lỗi gốc", () => {
  const diagnostic = rpc.runtimeDiagnostic({
    name: "FirebaseAuthError",
    runtimeStage: "provision-auth-user",
    errorInfo: {
      code: "auth/internal-error",
      httpErrorCode: { status: 403 },
    },
    message: "Identity Toolkit API has not been used or is disabled.",
  });

  assert.deepEqual(diagnostic, {
    errorName: "FirebaseAuthError",
    errorCode: "auth/internal-error",
    category: "identity-toolkit-api",
    upstreamHttpStatus: 403,
    upstreamReason: null,
    stage: "provision-auth-user",
    serviceAccountIdentity: "missing",
    serviceAccountProjectMatches: null,
  });
  assert.equal(JSON.stringify(diagnostic).includes("Identity Toolkit"), false);

  assert.deepEqual(
    rpc.serviceAccountDiagnostic(
      {
        client_email: "dlegal-vercel-auth-runtime@dlegal-7678-c7a28.iam.gserviceaccount.com",
        project_id: "dlegal-7678-c7a28",
      },
      "dlegal-7678-c7a28",
    ),
    {
      serviceAccountIdentity: "runtime",
      serviceAccountProjectMatches: true,
    },
  );

  const permissionDiagnostic = rpc.runtimeDiagnostic({
    name: "FirebaseAuthError",
    runtimeStage: "provision-auth-user",
    errorInfo: { code: "auth/internal-error" },
    message: 'Raw server response: {"error":{"code":403,"status":"PERMISSION_DENIED"}}',
  });
  assert.equal(permissionDiagnostic.category, "firebase-permission");
  assert.equal(permissionDiagnostic.upstreamHttpStatus, 403);
  assert.equal(permissionDiagnostic.upstreamReason, "PERMISSION_DENIED");
  assert.equal(JSON.stringify(permissionDiagnostic).includes("Raw server response"), false);

  const passwordPolicyDiagnostic = rpc.runtimeDiagnostic({
    name: "FirebaseAuthError",
    runtimeStage: "provision-auth-user",
    errorInfo: { code: "auth/internal-error" },
    message: 'Raw server response: {"error":{"code":400,"message":"PASSWORD_DOES_NOT_MEET_REQUIREMENTS"}}',
  });
  assert.equal(passwordPolicyDiagnostic.category, "firebase-password-policy");
  assert.equal(passwordPolicyDiagnostic.upstreamHttpStatus, 400);
  assert.equal(passwordPolicyDiagnostic.upstreamReason, "PASSWORD_DOES_NOT_MEET_REQUIREMENTS");

  const policyUpdateDiagnostic = rpc.runtimeDiagnostic({
    name: "Error",
    runtimeStage: "firebase-password-policy-update",
    upstreamHttpStatus: 403,
    upstreamReason: "PERMISSION_DENIED",
    message: "Firebase từ chối cập nhật Password Policy.",
  });
  assert.equal(policyUpdateDiagnostic.category, "firebase-permission");
  assert.equal(policyUpdateDiagnostic.upstreamHttpStatus, 403);
  assert.equal(policyUpdateDiagnostic.upstreamReason, "PERMISSION_DENIED");
});

test("rate limit pre-auth và theo actor trả Retry-After chuẩn", async () => {
  rpc.resetPreauthRateStore();
  const sameIpRequest = request({ headers: { "x-forwarded-for": "198.51.100.20" } });
  for (let index = 0; index < 120; index += 1) {
    assert.equal(rpc.consumePreauthRateLimit(sameIpRequest, 1_000).allowed, true);
  }
  const denied = rpc.consumePreauthRateLimit(sameIpRequest, 1_000);
  assert.equal(denied.allowed, false);
  assert.ok(denied.retryAfterSeconds > 0);

  const preauthResponse = new MockResponse();
  await baseHandler({
    consumePreauthRateLimit: () => ({ allowed: false, retryAfterSeconds: 42 }),
  })(request(), preauthResponse);
  const preauthError = assertErrorShape(preauthResponse, 429, "resource-exhausted");
  assert.equal(preauthResponse.getHeader("retry-after"), "42");
  assert.equal(preauthError.details.retryAfterSeconds, 42);

  const actorResponse = new MockResponse();
  await baseHandler({
    consumeActorRateLimit: async () => {
      throw new DomainError(
        "resource-exhausted",
        "Bạn đã gửi quá nhiều yêu cầu.",
        { retryAfterSeconds: 12 },
      );
    },
  })(request(), actorResponse);
  assertErrorShape(actorResponse, 429, "resource-exhausted");
  assert.equal(actorResponse.getHeader("retry-after"), "12");
});

test("distributed actor rate limit dùng ngưỡng thấp cho email nhạy cảm", async () => {
  const db = new FakeFirestore();
  const identity = { uid: "owner-1" };
  const now = 1_700_000_000_000;
  assert.deepEqual(rpc.ratePolicy("resendSetupEmail"), {
    windowMs: 10 * 60 * 1000,
    maximum: 5,
  });
  for (let index = 0; index < 5; index += 1) {
    await rpc.consumeActorRateLimit(db, identity, "resendSetupEmail", now);
  }
  await assert.rejects(
    () => rpc.consumeActorRateLimit(db, identity, "resendSetupEmail", now),
    (error) => error instanceof DomainError && error.code === "resource-exhausted",
  );
});

function workspaceHandler({ db, auth, tokenProvider, ...dependencies }) {
  return rpc.createAuthRpcHandler({
    db,
    auth,
    verifyIdToken: async () => tokenProvider(),
    verifyAppCheck: async () => ({ verified: true }),
    consumePreauthRateLimit: () => ({ allowed: true, retryAfterSeconds: 0 }),
    consumeActorRateLimit: async () => undefined,
    logTiming: false,
    ...dependencies,
  });
}

test("bootstrapSession công bố cờ schema v2 theo cấu hình server", async () => {
  const previous = process.env.DLEGAL_PROJECT_DATA_SPLIT;
  const previousWrite = process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE;
  const previousReady = process.env.DLEGAL_PROJECT_DATA_SPLIT_READY;
  process.env.DLEGAL_PROJECT_DATA_SPLIT = "true";
  process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE = "true";
  process.env.DLEGAL_PROJECT_DATA_SPLIT_READY = "true";
  try {
    const active = member("editor-1", "editor@dinco.com.vn", "editor", "active");
    const handler = workspaceHandler({
      db: new FakeFirestore({ [COLLECTIONS.members]: { "editor-1": active } }),
      auth: new FakeAuth({
        "editor-1": {
          email: active.email,
          emailVerified: true,
          customClaims: {
            dlegalWorkspaceMember: true,
            dlegalRole: "editor",
            dlegalStatus: "active",
          },
        },
      }),
      tokenProvider: () => decodedToken({
        uid: "editor-1",
        sub: "editor-1",
        email: active.email,
        dlegalWorkspaceMember: true,
        dlegalRole: "editor",
        dlegalStatus: "active",
      }),
      writeAudit: async () => undefined,
    });
    const response = new MockResponse();
    await handler(request(), response);
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json().data.featureFlags, { projectDataSplit: true });
  } finally {
    if (previous === undefined) delete process.env.DLEGAL_PROJECT_DATA_SPLIT;
    else process.env.DLEGAL_PROJECT_DATA_SPLIT = previous;
    if (previousWrite === undefined) delete process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE;
    else process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE = previousWrite;
    if (previousReady === undefined) delete process.env.DLEGAL_PROJECT_DATA_SPLIT_READY;
    else process.env.DLEGAL_PROJECT_DATA_SPLIT_READY = previousReady;
  }
});

test("bootstrapSession giữ schema v1 khi cờ đọc chưa được readiness xác nhận", async () => {
  const previousRead = process.env.DLEGAL_PROJECT_DATA_SPLIT;
  const previousWrite = process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE;
  const previousReady = process.env.DLEGAL_PROJECT_DATA_SPLIT_READY;
  process.env.DLEGAL_PROJECT_DATA_SPLIT = "true";
  process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE = "true";
  delete process.env.DLEGAL_PROJECT_DATA_SPLIT_READY;
  try {
    const active = member("editor-1", "editor@dinco.com.vn", "editor", "active");
    const handler = workspaceHandler({
      db: new FakeFirestore({ [COLLECTIONS.members]: { "editor-1": active } }),
      auth: new FakeAuth({
        "editor-1": {
          email: active.email,
          emailVerified: true,
          customClaims: {
            dlegalWorkspaceMember: true,
            dlegalRole: "editor",
            dlegalStatus: "active",
          },
        },
      }),
      tokenProvider: () => decodedToken({
        uid: "editor-1",
        sub: "editor-1",
        email: active.email,
        dlegalWorkspaceMember: true,
        dlegalRole: "editor",
        dlegalStatus: "active",
      }),
      writeAudit: async () => undefined,
    });
    const response = new MockResponse();
    await handler(request(), response);
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json().data.featureFlags, { projectDataSplit: false });
  } finally {
    if (previousRead === undefined) delete process.env.DLEGAL_PROJECT_DATA_SPLIT;
    else process.env.DLEGAL_PROJECT_DATA_SPLIT = previousRead;
    if (previousWrite === undefined) delete process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE;
    else process.env.DLEGAL_PROJECT_DATA_SPLIT_WRITE = previousWrite;
    if (previousReady === undefined) delete process.env.DLEGAL_PROJECT_DATA_SPLIT_READY;
    else process.env.DLEGAL_PROJECT_DATA_SPLIT_READY = previousReady;
  }
});

test("manager phải active, đúng role, email xác minh và đăng nhập gần đây", async () => {
  const ownerData = member("owner-1", "owner@dacvn.com.vn", "owner", "active");
  const ownerAuth = new FakeAuth({
    "owner-1": { email: ownerData.email, emailVerified: true },
  });
  let provisionedInput;
  let createAudit;
  const goodHandler = workspaceHandler({
    db: new FakeFirestore({ [COLLECTIONS.members]: { "owner-1": ownerData } }),
    auth: ownerAuth,
    tokenProvider: () => decodedToken(),
    provisionMember: async ({ input }) => {
      provisionedInput = input;
      return {
        uid: "new-viewer",
        email: input.email,
        status: "created",
        setupEmailSent: true,
      };
    },
    writeAudit: async (...args) => {
      createAudit = args;
    },
  });
  const goodResponse = new MockResponse();
  await goodHandler(request({
    body: {
      action: "createWorkspaceMember",
      data: { email: "new.person@dacvn.com.vn", password: "KhoiTao@2026" },
    },
  }), goodResponse);
  assert.equal(goodResponse.statusCode, 200);
  assert.deepEqual(provisionedInput, {
    email: "new.person@dacvn.com.vn",
    password: "KhoiTao@2026",
    displayName: "New Person",
    role: "viewer",
  });
  assert.doesNotMatch(JSON.stringify(createAudit), /KhoiTao@2026/);

  const rejectedCases = [
    {
      data: member("editor-1", "editor@dacvn.com.vn", "editor", "active"),
      token: decodedToken({ uid: "editor-1", sub: "editor-1", email: "editor@dacvn.com.vn" }),
      status: 403,
      code: "permission-denied",
    },
    {
      data: ownerData,
      token: decodedToken({ auth_time: Math.floor(Date.now() / 1000) - 601 }),
      status: 412,
      code: "failed-precondition",
    },
    {
      data: ownerData,
      token: decodedToken({ email_verified: false }),
      status: 403,
      code: "permission-denied",
    },
    {
      data: { ...ownerData, emailVerified: false },
      token: decodedToken(),
      status: 403,
      code: "permission-denied",
    },
    {
      data: { ...ownerData, schemaVersion: 0 },
      token: decodedToken(),
      status: 403,
      code: "permission-denied",
    },
    {
      data: { ...ownerData, displayName: " Chủ tài khoản " },
      token: decodedToken(),
      status: 403,
      code: "permission-denied",
    },
  ];
  for (const item of rejectedCases) {
    const response = new MockResponse();
    const handler = workspaceHandler({
      db: new FakeFirestore({ [COLLECTIONS.members]: { [item.data.uid]: item.data } }),
      auth: new FakeAuth({ [item.data.uid]: { email: item.data.email, emailVerified: true } }),
      tokenProvider: () => item.token,
      provisionMember: async () => {
        throw new Error("must not provision");
      },
      writeAudit: async () => undefined,
    });
    await handler(request({
      body: {
        action: "createWorkspaceMember",
        data: { email: "blocked@dinco.com.vn" },
      },
    }), response);
    assertErrorShape(response, item.status, item.code);
  }
});

test("import chỉ cần danh sách email, mặc định viewer và chống replay sai payload", async () => {
  const ownerData = member("owner-1", "owner@dacvn.com.vn", "owner", "active");
  const db = new FakeFirestore({ [COLLECTIONS.members]: { "owner-1": ownerData } });
  const auth = new FakeAuth({
    "owner-1": { email: ownerData.email, emailVerified: true },
  });
  const provisioned = [];
  const handler = workspaceHandler({
    db,
    auth,
    tokenProvider: () => decodedToken(),
    provisionMember: async ({ input }) => {
      provisioned.push(input);
      return {
        uid: `uid-${provisioned.length}`,
        email: input.email,
        status: "created",
        setupEmailSent: true,
      };
    },
    writeAudit: async () => undefined,
  });
  const body = {
    action: "importWorkspaceMembers",
    data: {
      rows: ["an.nguyen@dacvn.com.vn", { email: "bao@dinco.com.vn" }],
      idempotencyKey: "email-list-20260717",
    },
  };
  const firstResponse = new MockResponse();
  await handler(request({ body }), firstResponse);
  assert.equal(firstResponse.statusCode, 200);
  assert.equal(firstResponse.json().data.summary.created, 2);
  assert.deepEqual(provisioned, [
    { rowNumber: 1, email: "an.nguyen@dacvn.com.vn", displayName: "An Nguyen", role: "viewer" },
    { rowNumber: 2, email: "bao@dinco.com.vn", displayName: "Bao", role: "viewer" },
  ]);

  const replayResponse = new MockResponse();
  await handler(request({ body }), replayResponse);
  assert.equal(replayResponse.statusCode, 200);
  assert.equal(replayResponse.json().data.idempotentReplay, true);
  assert.equal(provisioned.length, 2);

  const mismatchResponse = new MockResponse();
  await handler(request({
    body: {
      action: "importWorkspaceMembers",
      data: {
        rows: ["khac@dacvn.com.vn"],
        idempotencyKey: "email-list-20260717",
      },
    },
  }), mismatchResponse);
  assertErrorShape(mismatchResponse, 400, "invalid-argument");

  assert.throws(
    () => rpc.normalizeImportRowsWithDefaults(["outsider@gmail.com"]),
    (error) => error instanceof DomainError && error.code === "permission-denied",
  );
});

test("bootstrapSession active dùng fast path không đọc/ghi lặp", async () => {
  const active = member("editor-1", "editor@dinco.com.vn", "editor", "active", {
    mfaEnrolled: true,
  });
  const db = new FakeFirestore({ [COLLECTIONS.members]: { "editor-1": active } });
  const originalDocument = db._get(COLLECTIONS.members, "editor-1");
  const auth = new FakeAuth({
    "editor-1": {
      email: active.email,
      emailVerified: true,
      customClaims: {
        dlegalWorkspaceMember: true,
        dlegalRole: "editor",
        dlegalStatus: "active",
      },
    },
  });
  auth.getUser = async () => {
    throw new Error("Fast path không được gọi Firebase Auth getUser.");
  };
  const handler = workspaceHandler({
    db,
    auth,
    tokenProvider: () => decodedToken({
      uid: "editor-1",
      sub: "editor-1",
      email: active.email,
      dlegalWorkspaceMember: true,
      dlegalRole: "editor",
      dlegalStatus: "active",
    }),
    writeAudit: async () => undefined,
  });
  const response = new MockResponse();
  await handler(request(), response);
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json().data, {
    member: {
      uid: "editor-1",
      email: active.email,
      displayName: "editor",
      role: "editor",
      status: "active",
      emailVerified: true,
      mfaRequired: false,
      mfaEnrolled: false,
      permissions: [...DEFAULT_ROLE_PERMISSIONS.editor],
      policyRevision: 0,
    },
    activationRequired: false,
    refreshTokenRequired: false,
    mfaEnrollmentRequired: false,
    featureFlags: { projectDataSplit: false },
  });
  assert.strictEqual(db._get(COLLECTIONS.members, "editor-1"), originalDocument);
  assert.equal(auth.calls.length, 0);
  assert.match(response.getHeader("server-timing"), /auth;dur=\d+, rate_limit;dur=\d+, action;dur=\d+, total;dur=\d+/);
});

test("bootstrapSession chỉ đồng bộ claims khi token bị lệch", async () => {
  const active = member("editor-1", "editor@dinco.com.vn", "editor", "active");
  const db = new FakeFirestore({ [COLLECTIONS.members]: { "editor-1": active } });
  const auth = new FakeAuth({
    "editor-1": {
      email: active.email,
      emailVerified: true,
      customClaims: {
        dlegalWorkspaceMember: true,
        dlegalRole: "editor",
        dlegalStatus: "active",
        unrelatedClaim: "preserved",
      },
    },
  });
  let getUserCount = 0;
  const originalGetUser = auth.getUser.bind(auth);
  auth.getUser = async (uid) => {
    getUserCount += 1;
    return originalGetUser(uid);
  };
  const handler = workspaceHandler({
    db,
    auth,
    tokenProvider: () => decodedToken({
      uid: "editor-1",
      sub: "editor-1",
      email: active.email,
      dlegalWorkspaceMember: true,
      dlegalRole: "viewer",
      dlegalStatus: "active",
    }),
    writeAudit: async () => undefined,
  });
  const response = new MockResponse();
  await handler(request(), response);
  assert.equal(response.statusCode, 200);
  assert.equal(response.json().data.refreshTokenRequired, true);
  assert.equal(getUserCount, 1);
  assert.equal(auth.calls.some((call) => call.method === "setCustomUserClaims"), false);

  const legacyAuth = new FakeAuth({
    "editor-1": {
      email: active.email,
      emailVerified: true,
      customClaims: {
        dlegalWorkspaceMember: true,
        dlegalRole: "editor",
        dlegalStatus: "active",
        dlegalRiskEditor: true,
        unrelatedClaim: "preserved",
      },
    },
  });
  const legacyHandler = workspaceHandler({
    db,
    auth: legacyAuth,
    tokenProvider: () => decodedToken({
      uid: "editor-1",
      sub: "editor-1",
      email: active.email,
      dlegalWorkspaceMember: true,
      dlegalRole: "editor",
      dlegalStatus: "active",
      dlegalRiskEditor: true,
    }),
    writeAudit: async () => undefined,
  });
  const legacyResponse = new MockResponse();
  await legacyHandler(request(), legacyResponse);
  assert.equal(legacyResponse.statusCode, 200);
  assert.equal(legacyResponse.json().data.refreshTokenRequired, true);
  assert.deepEqual(
    legacyAuth.calls.find((call) => call.method === "setCustomUserClaims")?.claims,
    {
      dlegalWorkspaceMember: true,
      dlegalRole: "editor",
      dlegalStatus: "active",
      unrelatedClaim: "preserved",
    },
  );
});

test("bootstrapSession cho phép tự phục hồi token stale nhưng chặn member sai trạng thái", async () => {
  const active = member("editor-1", "editor@dinco.com.vn", "editor", "active");
  const staleTokenResponse = new MockResponse();
  await workspaceHandler({
    db: new FakeFirestore({ [COLLECTIONS.members]: { "editor-1": active } }),
    auth: new FakeAuth({ "editor-1": { email: active.email, emailVerified: true } }),
    tokenProvider: () => decodedToken({
      uid: "editor-1", sub: "editor-1", email: active.email, email_verified: false,
    }),
    writeAudit: async () => undefined,
  })(request(), staleTokenResponse);
  assert.equal(staleTokenResponse.statusCode, 200);
  assert.equal(staleTokenResponse.json().data.activationRequired, true);
  assert.equal(staleTokenResponse.json().data.member.status, "active");
  assert.equal(staleTokenResponse.json().data.member.emailVerified, false);
  assert.deepEqual(staleTokenResponse.json().data.member.permissions, []);

  const invalidMember = member(
    "editor-1",
    "editor@dinco.com.vn",
    "editor",
    "active",
    { emailVerified: false },
  );
  const invalidMemberResponse = new MockResponse();
  await workspaceHandler({
    db: new FakeFirestore({ [COLLECTIONS.members]: { "editor-1": invalidMember } }),
    auth: new FakeAuth({ "editor-1": { email: invalidMember.email, emailVerified: true } }),
    tokenProvider: () => decodedToken({
      uid: "editor-1",
      sub: "editor-1",
      email: invalidMember.email,
      email_verified: true,
    }),
    writeAudit: async () => undefined,
  })(request(), invalidMemberResponse);
  assertErrorShape(invalidMemberResponse, 403, "permission-denied");
});

test("bootstrapSession cho pending không tự cấp active hoặc custom claims", async () => {
  const pending = member("pending-1", "pending@dinco.com.vn", "viewer", "pending");
  const db = new FakeFirestore({ [COLLECTIONS.members]: { "pending-1": pending } });
  const auth = new FakeAuth({
    "pending-1": {
      email: pending.email,
      emailVerified: false,
      multiFactor: { enrolledFactors: [] },
    },
  });
  const originalDocument = db._get(COLLECTIONS.members, "pending-1");
  const handler = workspaceHandler({
    db,
    auth,
    tokenProvider: () => decodedToken({
      uid: "pending-1",
      sub: "pending-1",
      email: pending.email,
      email_verified: false,
      firebase: { sign_in_provider: "password" },
    }),
    writeAudit: async () => undefined,
  });
  const response = new MockResponse();
  await handler(request(), response);
  assert.equal(response.statusCode, 200);
  const result = response.json().data;
  assert.equal(result.member.uid, "pending-1");
  assert.equal(result.member.email, pending.email);
  assert.equal(result.member.displayName, "pending");
  assert.equal(result.member.role, "viewer");
  assert.equal(result.member.status, "pending");
  assert.equal(result.activationRequired, true);
  assert.equal(result.refreshTokenRequired, false);
  assert.equal(result.member.mfaEnrolled, false);
  assert.equal(result.mfaEnrollmentRequired, false);
  assert.strictEqual(db._get(COLLECTIONS.members, "pending-1"), originalDocument);
  assert.equal(auth.calls.some((call) => call.method === "setCustomUserClaims"), false);
});

test("completeFirstActivation kích hoạt pending một lần và không hồi sinh suspended", async () => {
  const pending = member("pending-1", "pending@dacvn.com.vn", "admin", "pending");
  const db = new FakeFirestore({ [COLLECTIONS.members]: { "pending-1": pending } });
  const auth = new FakeAuth({
    "pending-1": { email: pending.email, emailVerified: false },
  });
  const audit = [];
  const handler = workspaceHandler({
    db,
    auth,
    tokenProvider: () => decodedToken({
      uid: "pending-1",
      sub: "pending-1",
      email: pending.email,
      email_verified: false,
      firebase: { sign_in_provider: "password" },
    }),
    writeAudit: async (...args) => audit.push(args),
  });
  const response = new MockResponse();
  await handler(request({ body: { action: "completeFirstActivation", data: {} } }), response);
  assert.equal(response.statusCode, 200);
  const activated = response.json().data;
  assert.equal(activated.member.uid, "pending-1");
  assert.equal(activated.member.email, pending.email);
  assert.equal(activated.member.displayName, "pending");
  assert.equal(activated.member.role, "admin");
  assert.equal(activated.member.status, "active");
  assert.equal(activated.member.emailVerified, true);
  assert.deepEqual(activated.member.permissions, [...DEFAULT_ROLE_PERMISSIONS.admin]);
  assert.equal(activated.member.policyRevision, 0);
  assert.equal(activated.activationRequired, false);
  assert.equal(activated.refreshTokenRequired, true);
  assert.equal(activated.mfaEnrollmentRequired, false);
  assert.equal(activated.alreadyActivated, false);
  assert.equal(db._get(COLLECTIONS.members, "pending-1").status, "active");
  assert.equal((await auth.getUser("pending-1")).emailVerified, true);
  assert.equal((await auth.getUser("pending-1")).customClaims.dlegalStatus, "active");
  assert.equal(audit.length, 1);

  const suspendedDb = new FakeFirestore({
    [COLLECTIONS.members]: {
      "pending-2": member("pending-2", "pending2@dacvn.com.vn", "viewer", "suspended"),
    },
  });
  const suspendedAuth = new FakeAuth({
    "pending-2": { email: "pending2@dacvn.com.vn", emailVerified: false, disabled: true },
  });
  const suspendedRef = suspendedDb.collection(COLLECTIONS.members).doc("pending-2");
  const stalePending = {
    ref: suspendedRef,
    ...member("pending-2", "pending2@dacvn.com.vn", "viewer", "pending"),
  };
  const raceHandler = workspaceHandler({
    db: suspendedDb,
    auth: suspendedAuth,
    tokenProvider: () => decodedToken({
      uid: "pending-2",
      sub: "pending-2",
      email: "pending2@dacvn.com.vn",
      email_verified: false,
      firebase: { sign_in_provider: "password" },
    }),
    loadMember: async () => stalePending,
    writeAudit: async () => undefined,
  });
  const raceResponse = new MockResponse();
  await raceHandler(request({
    body: { action: "completeFirstActivation", data: {} },
  }), raceResponse);
  assertErrorShape(raceResponse, 403, "permission-denied");
  assert.equal(suspendedDb._get(COLLECTIONS.members, "pending-2").status, "suspended");
  assert.equal((await suspendedAuth.getUser("pending-2")).disabled, true);
  assert.equal((await suspendedAuth.getUser("pending-2")).emailVerified, false);
});

test("completeFirstActivation lặp lại an toàn cho tài khoản đã active", async () => {
  const active = member("active-1", "active@dacvn.com.vn", "editor", "active");
  const db = new FakeFirestore({ [COLLECTIONS.members]: { "active-1": active } });
  const auth = new FakeAuth({
    "active-1": {
      email: active.email,
      emailVerified: true,
      customClaims: {
        dlegalWorkspaceMember: true,
        dlegalRole: "editor",
        dlegalStatus: "active",
      },
    },
  });
  const audit = [];
  const handler = workspaceHandler({
    db,
    auth,
    tokenProvider: () => decodedToken({
      uid: "active-1",
      sub: "active-1",
      email: active.email,
      email_verified: true,
      dlegalWorkspaceMember: true,
      dlegalRole: "editor",
      dlegalStatus: "active",
      firebase: { sign_in_provider: "password" },
    }),
    writeAudit: async (...args) => audit.push(args),
  });
  const response = new MockResponse();
  await handler(request({
    body: { action: "completeFirstActivation", data: {} },
  }), response);

  assert.equal(response.statusCode, 200);
  const result = response.json().data;
  assert.deepEqual(result.member, {
    uid: "active-1",
    email: active.email,
    displayName: "active",
    role: "editor",
    status: "active",
    emailVerified: true,
    mfaRequired: false,
    mfaEnrolled: false,
    permissions: [...DEFAULT_ROLE_PERMISSIONS.editor],
    policyRevision: 0,
  });
  assert.equal(result.activationRequired, false);
  assert.equal(result.refreshTokenRequired, false);
  assert.equal(result.mfaEnrollmentRequired, false);
  assert.equal(result.alreadyActivated, true);
  assert.equal(auth.calls.some((call) => call.method === "setCustomUserClaims"), false);
  assert.equal(audit.length, 0);

  const staleTokenResponse = new MockResponse();
  const staleTokenHandler = workspaceHandler({
    db,
    auth,
    tokenProvider: () => decodedToken({
      uid: "active-1",
      sub: "active-1",
      email: active.email,
      email_verified: false,
      dlegalWorkspaceMember: true,
      dlegalRole: "editor",
      dlegalStatus: "active",
      firebase: { sign_in_provider: "password" },
    }),
    writeAudit: async (...args) => audit.push(args),
  });
  await staleTokenHandler(request({
    body: { action: "completeFirstActivation", data: {} },
  }), staleTokenResponse);
  assert.equal(staleTokenResponse.statusCode, 200);
  assert.equal(staleTokenResponse.json().data.refreshTokenRequired, true);
  assert.equal(staleTokenResponse.json().data.alreadyActivated, true);
  assert.equal(audit.length, 0);
});

test("completeFirstActivation không hoàn nguyên Auth của yêu cầu song song đã thành công", async () => {
  const active = member("parallel-1", "parallel@dacvn.com.vn", "viewer", "active");
  const db = new FakeFirestore({ [COLLECTIONS.members]: { "parallel-1": active } });
  const auth = new FakeAuth({
    "parallel-1": { email: active.email, emailVerified: false },
  });
  const stalePending = {
    ref: db.collection(COLLECTIONS.members).doc("parallel-1"),
    ...member("parallel-1", active.email, "viewer", "pending"),
  };
  const handler = workspaceHandler({
    db,
    auth,
    tokenProvider: () => decodedToken({
      uid: "parallel-1",
      sub: "parallel-1",
      email: active.email,
      email_verified: false,
      firebase: { sign_in_provider: "password" },
    }),
    loadMember: async () => stalePending,
    writeAudit: async () => undefined,
  });
  const response = new MockResponse();
  await handler(request({
    body: { action: "completeFirstActivation", data: {} },
  }), response);

  assert.equal(response.statusCode, 200);
  assert.equal(response.json().data.member.status, "active");
  assert.equal(response.json().data.refreshTokenRequired, true);
  assert.equal(response.json().data.alreadyActivated, true);
  assert.equal((await auth.getUser("parallel-1")).emailVerified, true);
  assert.equal(auth.calls.some((call) =>
    call.method === "updateUser" && call.patch.emailVerified === true), true);
  assert.equal(db._get(COLLECTIONS.members, "parallel-1").status, "active");
});

test("completeFirstActivation không chạm Auth khi transaction chưa commit", async () => {
  const pending = member("transaction-1", "transaction@dacvn.com.vn", "viewer", "pending");
  const db = new FakeFirestore({ [COLLECTIONS.members]: { "transaction-1": pending } });
  db.runTransaction = async () => {
    throw new Error("temporary transaction outage");
  };
  const auth = new FakeAuth({
    "transaction-1": { email: pending.email, emailVerified: false },
  });
  const handler = workspaceHandler({
    db,
    auth,
    tokenProvider: () => decodedToken({
      uid: "transaction-1",
      sub: "transaction-1",
      email: pending.email,
      email_verified: false,
      firebase: { sign_in_provider: "password" },
    }),
    writeAudit: async () => undefined,
  });
  const originalConsoleError = console.error;
  console.error = () => undefined;
  const response = new MockResponse();
  try {
    await handler(request({
      body: { action: "completeFirstActivation", data: {} },
    }), response);
  } finally {
    console.error = originalConsoleError;
  }

  assertErrorShape(response, 500, "internal");
  assert.equal(auth.calls.some((call) => call.method === "updateUser"), false);
  assert.equal((await auth.getUser("transaction-1")).emailVerified, false);
  assert.equal(db._get(COLLECTIONS.members, "transaction-1").status, "pending");
});

test("completeFirstActivation không ghi audit trùng khi Firestore retry transaction", async () => {
  const pending = member("retry-1", "retry@dacvn.com.vn", "viewer", "pending");
  const active = member("retry-1", pending.email, "viewer", "active");
  const db = new FakeFirestore({ [COLLECTIONS.members]: { "retry-1": pending } });
  db.runTransaction = async (worker) => {
    const ref = db.collection(COLLECTIONS.members).doc("retry-1");
    await worker({
      get: async () => new FakeDocumentSnapshot(ref, pending),
      update: () => undefined,
    });
    db._set(COLLECTIONS.members, "retry-1", active);
    return worker({
      get: async () => new FakeDocumentSnapshot(ref, active),
      update: () => {
        throw new Error("Không được update lại activation đã commit.");
      },
    });
  };
  const auth = new FakeAuth({
    "retry-1": { email: pending.email, emailVerified: true },
  });
  const audit = [];
  const handler = workspaceHandler({
    db,
    auth,
    tokenProvider: () => decodedToken({
      uid: "retry-1",
      sub: "retry-1",
      email: pending.email,
      email_verified: false,
      firebase: { sign_in_provider: "password" },
    }),
    writeAudit: async (...args) => audit.push(args),
  });
  const response = new MockResponse();
  await handler(request({
    body: { action: "completeFirstActivation", data: {} },
  }), response);

  assert.equal(response.statusCode, 200);
  assert.equal(response.json().data.member.status, "active");
  assert.equal(response.json().data.alreadyActivated, true);
  assert.equal(audit.length, 0);
});

test("updateMemberRole dùng trạng thái trong transaction và bảo vệ Owner cuối cùng", async () => {
  const owner = member("owner-1", "owner@dacvn.com.vn", "owner", "active");
  const target = member("editor-1", "editor@dinco.com.vn", "editor", "active");
  const db = new FakeFirestore({
    [COLLECTIONS.members]: { "owner-1": owner, "editor-1": target },
  });
  const auth = new FakeAuth({
    "owner-1": { email: owner.email, emailVerified: true },
    "editor-1": { email: target.email, emailVerified: true },
  });
  const handler = workspaceHandler({
    db,
    auth,
    tokenProvider: () => decodedToken(),
    writeAudit: async () => undefined,
  });
  const response = new MockResponse();
  await handler(request({
    body: {
      action: "updateMemberRole",
      data: { uid: "editor-1", role: "viewer", reason: "Điều chỉnh phân quyền" },
    },
  }), response);
  assert.equal(response.statusCode, 200);
  assert.equal(db._get(COLLECTIONS.members, "editor-1").role, "viewer");
  assert.equal((await auth.getUser("editor-1")).customClaims.dlegalRole, "viewer");
  assert.equal((await auth.getUser("editor-1")).customClaims.dlegalStatus, "active");
  assert.ok(auth.calls.some((call) =>
    call.method === "revokeRefreshTokens" && call.uid === "editor-1"));

  const onlyOwnerDb = new FakeFirestore({
    [COLLECTIONS.members]: { "owner-1": owner },
  });
  const continuityHandler = workspaceHandler({
    db: onlyOwnerDb,
    auth: new FakeAuth({ "owner-1": { email: owner.email, emailVerified: true } }),
    tokenProvider: () => decodedToken(),
    writeAudit: async () => undefined,
  });
  const continuityResponse = new MockResponse();
  await continuityHandler(request({
    body: {
      action: "updateMemberRole",
      data: { uid: "owner-1", role: "viewer", reason: "Thử bỏ Owner cuối" },
    },
  }), continuityResponse);
  assertErrorShape(continuityResponse, 412, "failed-precondition");
  assert.equal(onlyOwnerDb._get(COLLECTIONS.members, "owner-1").role, "owner");
});

test("setMemberStatus đồng bộ Firestore, claims, revoke và disabled theo thứ tự an toàn", async () => {
  const owner = member("owner-1", "owner@dacvn.com.vn", "owner", "active");
  const target = member("viewer-1", "viewer@dacvn.com.vn", "viewer", "active");
  const db = new FakeFirestore({
    [COLLECTIONS.members]: { "owner-1": owner, "viewer-1": target },
  });
  const auth = new FakeAuth({
    "owner-1": { email: owner.email, emailVerified: true },
    "viewer-1": { email: target.email, emailVerified: true },
  });
  const handler = workspaceHandler({
    db,
    auth,
    tokenProvider: () => decodedToken(),
    writeAudit: async () => undefined,
  });
  const suspendResponse = new MockResponse();
  await handler(request({
    body: {
      action: "setMemberStatus",
      data: { uid: "viewer-1", status: "suspended", reason: "Tạm khóa theo yêu cầu" },
    },
  }), suspendResponse);
  assert.equal(suspendResponse.statusCode, 200);
  assert.equal(db._get(COLLECTIONS.members, "viewer-1").status, "suspended");
  assert.equal((await auth.getUser("viewer-1")).customClaims.dlegalStatus, "suspended");
  assert.equal((await auth.getUser("viewer-1")).disabled, true);
  const suspendCalls = auth.calls.filter((call) => call.uid === "viewer-1");
  assert.deepEqual(suspendCalls.map((call) => call.method), [
    "setCustomUserClaims",
    "revokeRefreshTokens",
    "updateUser",
  ]);

  auth.calls.length = 0;
  const activateResponse = new MockResponse();
  await handler(request({
    body: {
      action: "setMemberStatus",
      data: { uid: "viewer-1", status: "active", reason: "Khôi phục quyền truy cập" },
    },
  }), activateResponse);
  assert.equal(activateResponse.statusCode, 200);
  assert.equal(db._get(COLLECTIONS.members, "viewer-1").status, "active");
  assert.equal((await auth.getUser("viewer-1")).disabled, false);
  assert.deepEqual(
    auth.calls.filter((call) => call.uid === "viewer-1").map((call) => call.method),
    ["setCustomUserClaims", "updateUser"],
  );
});

test("Owner kích hoạt pending đồng bộ hồ sơ và Firebase Authentication", async () => {
  const owner = member("owner-1", "owner@dacvn.com.vn", "owner", "active");
  const pending = member("editor-1", "editor@dacvn.com.vn", "editor", "pending");
  const db = new FakeFirestore({
    [COLLECTIONS.members]: { "owner-1": owner, "editor-1": pending },
  });
  const auth = new FakeAuth({
    "owner-1": { email: owner.email, emailVerified: true },
    "editor-1": { email: pending.email, emailVerified: false, disabled: false },
  });
  const handler = workspaceHandler({
    db,
    auth,
    tokenProvider: () => decodedToken(),
    writeAudit: async () => undefined,
  });
  const response = new MockResponse();
  await handler(request({
    body: {
      action: "setMemberStatus",
      data: { uid: "editor-1", status: "active", reason: "Owner kích hoạt tài khoản" },
    },
  }), response);

  assert.equal(response.statusCode, 200);
  assert.equal(response.json().data.activated, true);
  const activatedMember = db._get(COLLECTIONS.members, "editor-1");
  assert.equal(activatedMember.status, "active");
  assert.equal(activatedMember.emailVerified, true);
  assert.ok(activatedMember.activatedAt);
  const activatedUser = await auth.getUser("editor-1");
  assert.equal(activatedUser.emailVerified, true);
  assert.equal(activatedUser.disabled, false);
  assert.equal(activatedUser.customClaims.dlegalStatus, "active");
  const updateCall = auth.calls.find((call) => call.method === "updateUser");
  assert.deepEqual(updateCall.patch, { disabled: false, emailVerified: true });
});

test("listWorkspaceMembers cho phép phiên manager cũ và chỉ trả trang giới hạn", async () => {
  const owner = member("owner-1", "owner@dacvn.com.vn", "owner", "active");
  const viewer = member("viewer-1", "viewer@dinco.com.vn", "viewer", "active");
  const db = new FakeFirestore({
    [COLLECTIONS.members]: { "owner-1": owner, "viewer-1": viewer },
  });
  const auth = new FakeAuth({
    "owner-1": { email: owner.email, emailVerified: true },
    "viewer-1": { email: viewer.email, emailVerified: true },
  });
  const handler = workspaceHandler({
    db,
    auth,
    tokenProvider: () => decodedToken({
      auth_time: Math.floor(Date.now() / 1000) - 3600,
    }),
    writeAudit: async () => undefined,
  });
  const response = new MockResponse();
  await handler(request({
    body: { action: "listWorkspaceMembers", data: { pageSize: 1 } },
  }), response);
  assert.equal(response.statusCode, 200);
  assert.equal(response.json().data.members.length, 1);
  assert.equal(response.json().data.nextCursor, "owner@dacvn.com.vn");
});

test("Owner/Admin quản lý avatar thành viên qua RPC, còn danh sách chỉ trả ảnh WebP an toàn", async () => {
  const owner = member("owner-1", "owner@dacvn.com.vn", "owner", "active");
  const editor = member("editor-1", "editor@dinco.com.vn", "editor", "active");
  const legacy = member("legacy-1", "legacy@dinco.com.vn", "editor", "active");
  const ownerAvatar = VALID_WEBP_AVATAR;
  const editorAvatar = VALID_WEBP_AVATAR;
  const db = new FakeFirestore({
    [COLLECTIONS.members]: { "owner-1": owner, "editor-1": editor, "legacy-1": legacy },
    dlegal_user_avatars: {
      "owner-1": { schemaVersion: 1, uid: "owner-1", imageData: ownerAvatar },
      "editor-1": { schemaVersion: 1, uid: "editor-1", imageData: "data:image/png;base64,QUJD" },
      "legacy-1": {
        schemaVersion: 1,
        uid: "legacy-1",
        imageData: `${VALID_WEBP_AVATAR.replace(/=+$/, "")}${"A".repeat(24_000)}`,
      },
    },
  });
  const auth = new FakeAuth({
    "owner-1": { email: owner.email, emailVerified: true },
    "editor-1": { email: editor.email, emailVerified: true },
    "legacy-1": { email: legacy.email, emailVerified: true },
  });
  const audits = [];
  const handler = workspaceHandler({
    db,
    auth,
    tokenProvider: () => decodedToken(),
    writeAudit: async (_db, actor, action, target) => audits.push({ actor, action, target }),
  });

  const listResponse = new MockResponse();
  await handler(request({ body: { action: "listWorkspaceMembers", data: {} } }), listResponse);
  assert.equal(listResponse.statusCode, 200);
  assert.equal(
    listResponse.json().data.members.find((item) => item.uid === "owner-1").avatarImageData,
    ownerAvatar,
  );
  assert.equal(listResponse.json().data.members.find((item) => item.uid === "owner-1").avatarPresent, true);
  assert.equal(
    Object.hasOwn(listResponse.json().data.members.find((item) => item.uid === "editor-1"), "avatarImageData"),
    false,
  );
  const legacyResult = listResponse.json().data.members.find((item) => item.uid === "legacy-1");
  assert.equal(legacyResult.avatarPresent, true);
  assert.equal(Object.hasOwn(legacyResult, "avatarImageData"), false);

  const saveResponse = new MockResponse();
  await handler(request({
    body: { action: "saveMemberAvatar", data: { uid: "editor-1", imageData: editorAvatar } },
  }), saveResponse);
  assert.equal(saveResponse.statusCode, 200);
  assert.deepEqual(saveResponse.json().data, { uid: "editor-1", avatarImageData: editorAvatar });
  assert.deepEqual(db._get("dlegal_user_avatars", "editor-1"), {
    schemaVersion: 1,
    uid: "editor-1",
    imageData: editorAvatar,
    updatedAt: db._get("dlegal_user_avatars", "editor-1").updatedAt,
  });
  assert.equal(typeof db._get("dlegal_user_avatars", "editor-1").updatedAt?.toMillis, "function");
  assert.equal(audits.at(-1).action, "workspace_member.avatar_update");

  const removeResponse = new MockResponse();
  await handler(request({ body: { action: "removeMemberAvatar", data: { uid: "editor-1" } } }), removeResponse);
  assert.equal(removeResponse.statusCode, 200);
  assert.deepEqual(removeResponse.json().data, { uid: "editor-1", removed: true });
  assert.equal(db._get("dlegal_user_avatars", "editor-1"), undefined);
  assert.equal(audits.at(-1).action, "workspace_member.avatar_remove");

  const invalidResponse = new MockResponse();
  await handler(request({
    body: { action: "saveMemberAvatar", data: { uid: "editor-1", imageData: "data:image/png;base64,QUJD" } },
  }), invalidResponse);
  assertErrorShape(invalidResponse, 400, "invalid-argument");

  const corruptWebpResponse = new MockResponse();
  await handler(request({
    body: { action: "saveMemberAvatar", data: { uid: "editor-1", imageData: "data:image/webp;base64,QUJDREVGR0hJSktMTU5PUFFSU1RVVldYWVo=" } },
  }), corruptWebpResponse);
  assertErrorShape(corruptWebpResponse, 400, "invalid-argument");

  const adminHandler = workspaceHandler({
    db,
    auth,
    tokenProvider: () => decodedToken({
      uid: "admin-1", sub: "admin-1", email: "admin@dacvn.com.vn",
    }),
    writeAudit: async () => undefined,
  });
  db._set(COLLECTIONS.members, "admin-1", member("admin-1", "admin@dacvn.com.vn", "admin", "active"));
  auth.users.set("admin-1", {
    uid: "admin-1", email: "admin@dacvn.com.vn", emailVerified: true,
    disabled: false, customClaims: {}, metadata: {}, multiFactor: { enrolledFactors: [] },
  });
  const deniedResponse = new MockResponse();
  await adminHandler(request({
    body: { action: "saveMemberAvatar", data: { uid: "owner-1", imageData: editorAvatar } },
  }), deniedResponse);
  assertErrorShape(deniedResponse, 403, "permission-denied");
});

test("listWorkspaceMembers trả Avatar an toàn cho mọi người dùng trong trang", async () => {
  const owner = member("owner-1", "owner@dacvn.com.vn", "owner", "active");
  const members = { "owner-1": owner };
  const avatars = {};
  const largeAvatar = `data:image/webp;base64,${VALID_WEBP_AVATAR.split(",", 2)[1].replace(/=+$/, "")}${"A".repeat(23_900)}`;
  for (let index = 1; index <= 30; index += 1) {
    const uid = `editor-${index}`;
    members[uid] = member(uid, `editor${index}@dinco.com.vn`, "editor", "active");
    avatars[uid] = { schemaVersion: 1, uid, imageData: largeAvatar };
  }
  const db = new FakeFirestore({ [COLLECTIONS.members]: members, dlegal_user_avatars: avatars });
  const auth = new FakeAuth(Object.fromEntries(Object.values(members).map((item) => [item.uid, {
    email: item.email,
    emailVerified: true,
  }])));
  const handler = workspaceHandler({
    db,
    auth,
    tokenProvider: () => decodedToken(),
    writeAudit: async () => undefined,
  });
  const response = new MockResponse();
  await handler(request({ body: { action: "listWorkspaceMembers", data: { pageSize: 100 } } }), response);
  assert.equal(response.statusCode, 200);
  const result = response.json().data.members;
  assert.equal(result.length, 31);
  assert.equal(result.filter((item) => item.avatarPresent).length, 30);
  assert.equal(result.filter((item) => item.avatarImageData).length, 30);
});

test("listAssignableMembers cho phép giao việc trước kích hoạt mà không lộ email", async () => {
  const owner = member("owner-1", "owner@dacvn.com.vn", "owner", "active", {
    displayName: "Chủ tài khoản",
  });
  const editor = member("editor-1", "editor@dinco.com.vn", "editor", "active", {
    displayName: "Nguyễn An",
  });
  const viewer = member("viewer-1", "viewer@dinco.com.vn", "viewer", "active", {
    displayName: "Người chỉ xem",
  });
  const suspended = member("editor-2", "suspended@dacvn.com.vn", "editor", "suspended", {
    displayName: "Đã tạm khóa",
  });
  const unverified = member("editor-3", "unverified@dacvn.com.vn", "editor", "active", {
    displayName: "Chưa xác minh",
    emailVerified: false,
  });
  const pending = member("editor-7", "pending@dacvn.com.vn", "editor", "pending", {
    displayName: "Chờ kích hoạt",
    emailVerified: false,
  });
  const legacySchema = member("editor-4", "legacy@dacvn.com.vn", "editor", "active", {
    displayName: "Hồ sơ cũ",
    schemaVersion: 0,
  });
  const mismatchedUid = member("different-uid", "mismatch@dacvn.com.vn", "editor", "active", {
    displayName: "Sai UID",
  });
  const paddedDisplayName = member("editor-6", "padded@dacvn.com.vn", "editor", "active", {
    displayName: " Tên có khoảng trắng ",
  });
  const db = new FakeFirestore({
    [COLLECTIONS.members]: {
      "owner-1": owner,
      "editor-1": editor,
      "viewer-1": viewer,
      "editor-2": suspended,
      "editor-3": unverified,
      "editor-4": legacySchema,
      "editor-5": mismatchedUid,
      "editor-6": paddedDisplayName,
      "editor-7": pending,
    },
    dlegal_user_avatars: {
      "editor-1": {
        schemaVersion: 1,
        uid: "editor-1",
        imageData: VALID_WEBP_AVATAR,
      },
    },
  });
  const auth = new FakeAuth({
    "owner-1": { email: owner.email, emailVerified: true },
  });
  const handler = workspaceHandler({
    db,
    auth,
    tokenProvider: () => decodedToken({
      auth_time: Math.floor(Date.now() / 1000) - 3600,
    }),
    writeAudit: async () => undefined,
  });
  const response = new MockResponse();
  await handler(request({
    body: { action: "listAssignableMembers", data: {} },
  }), response);
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json().data, {
    members: [
      { uid: "editor-7", displayName: "Chờ kích hoạt", role: "editor", activationPending: true },
      { uid: "owner-1", displayName: "Chủ tài khoản", role: "owner", activationPending: false },
      {
        uid: "editor-1",
        displayName: "Nguyễn An",
        role: "editor",
        activationPending: false,
        avatarImageData: VALID_WEBP_AVATAR,
      },
    ],
    nextCursor: null,
  });
  assert.equal(response.body.includes("@dacvn.com.vn"), false);
  assert.equal(response.body.includes("status"), false);
});

test("listAssignableMembers phân trang theo UID và không bỏ sót sau bản ghi không đủ điều kiện", async () => {
  const records = {
    "a-viewer": member("a-viewer", "viewer@dacvn.com.vn", "viewer", "active", {
      displayName: "Không thể giao",
    }),
    "b-editor": member("b-editor", "editor@dacvn.com.vn", "editor", "active", {
      displayName: "Bùi An",
    }),
    "c-owner": member("c-owner", "owner@dacvn.com.vn", "owner", "active", {
      displayName: "Chủ tài khoản",
    }),
  };
  const db = new FakeFirestore({ [COLLECTIONS.members]: records });
  const auth = new FakeAuth({
    "c-owner": { email: records["c-owner"].email, emailVerified: true },
  });
  const handler = workspaceHandler({
    db,
    auth,
    tokenProvider: () => decodedToken({ uid: "c-owner", email: records["c-owner"].email }),
    writeAudit: async () => undefined,
  });

  const first = new MockResponse();
  await handler(request({
    body: { action: "listAssignableMembers", data: { pageSize: 2 } },
    tokenUid: "c-owner",
  }), first);
  assert.equal(first.statusCode, 200);
  assert.deepEqual(first.json().data, {
    members: [{ uid: "b-editor", displayName: "Bùi An", role: "editor", activationPending: false }],
    nextCursor: "b-editor",
  });
  assert.equal(first.body.includes("@dacvn.com.vn"), false);

  const second = new MockResponse();
  await handler(request({
    body: {
      action: "listAssignableMembers",
      data: { pageSize: 2, cursor: first.json().data.nextCursor },
    },
    tokenUid: "c-owner",
  }), second);
  assert.equal(second.statusCode, 200);
  assert.deepEqual(second.json().data, {
    members: [{ uid: "c-owner", displayName: "Chủ tài khoản", role: "owner", activationPending: false }],
    nextCursor: null,
  });
});

test("saveOrganization và archiveOrganization truyền actor đã xác thực vào backend tin cậy", async () => {
  const editorRecord = member("editor-1", "editor@dacvn.com.vn", "editor", "active", {
    displayName: "Biên tập viên",
  });
  const ownerRecord = member("owner-1", "owner@dacvn.com.vn", "owner", "active", {
    displayName: "Chủ tài khoản",
  });
  const db = new FakeFirestore({
    [COLLECTIONS.members]: { "editor-1": editorRecord, "owner-1": ownerRecord },
  });
  const auth = new FakeAuth({
    "editor-1": { email: editorRecord.email, emailVerified: true },
    "owner-1": { email: ownerRecord.email, emailVerified: true },
  });
  let savedCall;
  const saveHandler = workspaceHandler({
    db,
    auth,
    tokenProvider: () => decodedToken({ uid: "editor-1", email: editorRecord.email }),
    saveOrganization: async (input) => {
      savedCall = input;
      return { operation: "create", organization: { id: "org_rpc", revision: 1 } };
    },
  });
  const saveResponse = new MockResponse();
  const saveInput = {
    id: "org_rpc",
    expectedRevision: 0,
    name: "Đơn vị RPC",
    type: "environment_irc_erc_consultant",
    province: "Đà Nẵng",
    address: "",
    capabilityProfile: "",
    attachments: [],
    contacts: [],
    notes: "",
  };
  await saveHandler(request({
    body: { action: "saveOrganization", data: saveInput },
  }), saveResponse);
  assert.equal(saveResponse.statusCode, 200);
  assert.equal(savedCall.actor.uid, "editor-1");
  assert.equal(savedCall.actor.role, "editor");
  assert.deepEqual(savedCall.input, saveInput);

  let archivedCall;
  const archiveHandler = workspaceHandler({
    db,
    auth,
    tokenProvider: () => decodedToken({ uid: "owner-1", email: ownerRecord.email }),
    archiveOrganization: async (input) => {
      archivedCall = input;
      return { operation: "archive", organization: { id: "org_rpc", revision: 2 } };
    },
  });
  const archiveResponse = new MockResponse();
  const archiveInput = {
    id: "org_rpc",
    archived: true,
    expectedRevision: 1,
    reason: "Không còn hợp tác.",
  };
  await archiveHandler(request({
    body: { action: "archiveOrganization", data: archiveInput },
  }), archiveResponse);
  assert.equal(archiveResponse.statusCode, 200);
  assert.equal(archivedCall.actor.uid, "owner-1");
  assert.equal(archivedCall.actor.role, "owner");
  assert.deepEqual(archivedCall.input, archiveInput);
});

test("checkInWorkItem truyền actor và descriptor sang backend, đồng thời ghi audit không lộ ID", async () => {
  const editorRecord = member("editor-1", "editor@dacvn.com.vn", "editor", "active", {
    displayName: "Biên tập viên",
  });
  const db = new FakeFirestore({
    [COLLECTIONS.members]: { "editor-1": editorRecord },
  });
  const auth = new FakeAuth({
    "editor-1": { email: editorRecord.email, emailVerified: true },
  });
  const input = {
    workItemId: "project-1__s2__submission",
    revisionId: "rev_rpc_1",
    mode: "quick_no_change",
    note: "",
    files: [],
    sharePointUrls: ["https://dacvn.sharepoint.com/sites/DLegal/Shared%20Documents/ho-so.pdf"],
    actualCompletionDate: "2026-06-15",
    expectedStateRevision: 2,
  };
  let backendCall;
  const audit = [];
  const handler = workspaceHandler({
    db,
    auth,
    bucket: { name: "bucket-test" },
    tokenProvider: () => decodedToken({ uid: "editor-1", email: editorRecord.email }),
    checkInWorkItem: async (call) => {
      backendCall = call;
      return {
        ok: true,
        workItemId: input.workItemId,
        revision: { id: input.revisionId, revisionNo: 1 },
        status: "awaiting_result",
        stateRevision: 3,
      };
    },
    writeAudit: async (...args) => audit.push(args),
  });
  const response = new MockResponse();
  await handler(request({
    body: { action: "checkInWorkItem", data: input },
    tokenUid: "editor-1",
  }), response);

  assert.equal(response.statusCode, 200);
  assert.equal(backendCall.actor.uid, "editor-1");
  assert.equal(backendCall.actor.role, "editor");
  assert.deepEqual(backendCall.input, input);
  assert.equal(backendCall.db, db);
  assert.equal(backendCall.bucket.name, "bucket-test");
  assert.equal(backendCall.now instanceof Timestamp, true);
  assert.equal(audit.length, 1);
  assert.equal(audit[0][2], "project_work_item.checkin");
  assert.equal(audit[0][4].revisionNo, 1);
  assert.equal(audit[0][4].status, "awaiting_result");
  assert.equal(JSON.stringify(audit[0][4]).includes(input.workItemId), false);
  assert.equal(JSON.stringify(audit[0][4]).includes(input.revisionId), false);
});

test("assignWorkItem lưu phân công dự án mới qua Auth RPC thay vì ghi trực tiếp từ trình duyệt", async () => {
  const ownerRecord = member("owner-1", "owner@dacvn.com.vn", "owner", "active", {
    displayName: "Chủ workspace",
  });
  const db = new FakeFirestore({
    [COLLECTIONS.members]: { "owner-1": ownerRecord },
  });
  const auth = new FakeAuth({
    "owner-1": { email: ownerRecord.email, emailVerified: true },
  });
  const input = {
    projectId: "D2608",
    stepId: 2,
    itemKey: "submission",
    title: "Tờ trình thẩm định quy hoạch",
    assigneeUids: ["editor-1", "editor-2"],
    expectedStateRevision: 0,
  };
  let backendCall;
  const audit = [];
  const handler = workspaceHandler({
    db,
    auth,
    tokenProvider: () => decodedToken({ uid: "owner-1", email: ownerRecord.email }),
    assignWorkItem: async (call) => {
      backendCall = call;
      return { ok: true, workItemId: "D2608__s2__submission", stateRevision: 1 };
    },
    writeAudit: async (...args) => audit.push(args),
  });
  const response = new MockResponse();
  await handler(request({
    body: { action: "assignWorkItem", data: input },
    tokenUid: "owner-1",
  }), response);

  assert.equal(response.statusCode, 200);
  assert.equal(backendCall.actor.uid, "owner-1");
  assert.equal(backendCall.actor.role, "owner");
  assert.deepEqual(backendCall.input, input);
  assert.equal(backendCall.db, db);
  assert.equal(backendCall.now instanceof Timestamp, true);
  assert.equal(audit.length, 1);
  assert.equal(audit[0][2], "project_work_item.assignment_save");
  assert.equal(JSON.stringify(audit[0][4]).includes(input.projectId), false);
});

test("assignWorkItems lưu phân công hàng loạt qua một Auth RPC", async () => {
  const ownerRecord = member("owner-1", "owner@dacvn.com.vn", "owner", "active", {
    displayName: "Chủ workspace",
  });
  const db = new FakeFirestore({
    [COLLECTIONS.members]: { "owner-1": ownerRecord },
  });
  const auth = new FakeAuth({
    "owner-1": { email: ownerRecord.email, emailVerified: true },
  });
  const input = {
    items: [{
      projectId: "D2608",
      stepId: 2,
      itemKey: "submission",
      title: "Tờ trình thẩm định quy hoạch",
      assigneeUids: ["editor-1"],
      expectedStateRevision: 0,
    }],
  };
  let backendCall;
  const audit = [];
  const handler = workspaceHandler({
    db,
    auth,
    tokenProvider: () => decodedToken({ uid: "owner-1", email: ownerRecord.email }),
    assignWorkItems: async call => {
      backendCall = call;
      return { ok: true, items: [{ workItemId: "D2608__s2__submission", stateRevision: 1 }] };
    },
    writeAudit: async (...args) => audit.push(args),
  });
  const response = new MockResponse();
  await handler(request({
    body: { action: "assignWorkItems", data: input },
    tokenUid: "owner-1",
  }), response);

  assert.equal(response.statusCode, 200);
  assert.equal(backendCall.actor.uid, "owner-1");
  assert.deepEqual(backendCall.inputs, input.items);
  assert.equal(backendCall.now instanceof Timestamp, true);
  assert.equal(audit.length, 1);
  assert.equal(audit[0][2], "project_work_item.assignment_batch_save");
  assert.equal(JSON.stringify(audit[0][4]).includes(input.items[0].projectId), false);
});

test("saveWorkItemSchedulePlan chỉ cho quản trị và giữ đúng contract canonical", async () => {
  const ownerRecord = member("owner-1", "owner@dacvn.com.vn", "owner", "active", {
    displayName: "Chủ workspace",
  });
  const editorRecord = member("editor-1", "editor@dacvn.com.vn", "editor", "active", {
    displayName: "Biên tập viên",
  });
  const db = new FakeFirestore({
    [COLLECTIONS.members]: { "owner-1": ownerRecord, "editor-1": editorRecord },
  });
  const auth = new FakeAuth({
    "owner-1": { email: ownerRecord.email, emailVerified: true },
    "editor-1": { email: editorRecord.email, emailVerified: true },
  });
  const input = {
    projectId: "project-1",
    expectedScheduleRevision: 0,
    reason: "Khởi tạo kế hoạch deadline.",
    projectStartDate: "2026-07-01",
    projectEndDate: "2026-08-31",
    stepId: 2,
    stepSchedule: {
      plannedStartDate: "2026-07-10",
      plannedDurationWorkingDays: 24,
      plannedDeadlineDate: "2026-08-12",
    },
    workItems: [{
      workItemId: "project-1__s2__submission",
      scheduleMode: "follow_procedure",
      plannedStartDate: "2026-07-10",
      plannedDurationWorkingDays: 24,
      plannedDeadlineDate: "2026-08-12",
    }],
  };
  let backendCall;
  const audit = [];
  const ownerHandler = workspaceHandler({
    db,
    auth,
    tokenProvider: () => decodedToken({ uid: "owner-1", email: ownerRecord.email }),
    saveWorkItemSchedulePlan: async call => {
      backendCall = call;
      return {
        ok: true,
        projectId: input.projectId,
        stepId: input.stepId,
        scheduleRevision: 1,
        version: 0,
        planId: "workitem_plan_1",
        updatedWorkItems: input.workItems,
        conflicts: [],
        canonicalSchedule: { scheduleRevision: 1 },
        plan: { id: "workitem_plan_1", version: 0 },
      };
    },
    writeAudit: async (...args) => audit.push(args),
  });
  const response = new MockResponse();
  await ownerHandler(request({
    body: { action: "saveWorkItemSchedulePlan", data: input },
  }), response);

  assert.equal(response.statusCode, 200);
  assert.equal(backendCall.actor.uid, "owner-1");
  assert.equal(backendCall.actor.role, "owner");
  assert.equal(backendCall.projectId, input.projectId);
  assert.deepEqual(backendCall.input, {
    expectedScheduleRevision: input.expectedScheduleRevision,
    reason: input.reason,
    stepId: input.stepId,
    stepSchedule: input.stepSchedule,
    workItems: input.workItems,
    projectStartDate: input.projectStartDate,
    projectEndDate: input.projectEndDate,
    acceptDeadlineConflicts: false,
  });
  assert.equal(backendCall.now instanceof Timestamp, true);
  assert.equal(response.json().data.version, 0);
  assert.equal(response.json().data.scheduleRevision, 1);
  assert.equal(audit.length, 1);
  assert.equal(audit[0][2], "project_work_item.schedule_save");
  assert.equal(audit[0][4].workItemCount, 1);
  assert.equal(JSON.stringify(audit[0][4]).includes(input.projectId), false);

  let editorBackendCalled = false;
  const editorHandler = workspaceHandler({
    db,
    auth,
    tokenProvider: () => decodedToken({ uid: "editor-1", email: editorRecord.email }),
    saveWorkItemSchedulePlan: async () => {
      editorBackendCalled = true;
    },
    writeAudit: async () => undefined,
  });
  const denied = new MockResponse();
  await editorHandler(request({
    body: { action: "saveWorkItemSchedulePlan", data: input },
  }), denied);
  assertErrorShape(denied, 403, "permission-denied");
  assert.equal(editorBackendCalled, false);
});

test("getWorkItemDownloadUrl không trả URL nếu audit bắt buộc ghi thất bại", async () => {
  const viewerRecord = member("viewer-1", "viewer@dacvn.com.vn", "viewer", "active");
  const db = new FakeFirestore({
    [COLLECTIONS.members]: { "viewer-1": viewerRecord },
  });
  const auth = new FakeAuth({
    "viewer-1": { email: viewerRecord.email, emailVerified: true },
  });
  let signedUrlCalls = 0;
  let auditCalls = 0;
  const handler = workspaceHandler({
    db,
    auth,
    bucket: {},
    tokenProvider: () => decodedToken({
      uid: "viewer-1",
      sub: "viewer-1",
      email: viewerRecord.email,
    }),
    createWorkItemDownloadUrl: async () => {
      signedUrlCalls += 1;
      return {
        url: "https://storage.example/secret-signed-url",
        fileName: "Tờ trình.pdf",
        expiresAt: "2026-07-22T10:02:00.000Z",
      };
    },
    writeAudit: async () => {
      auditCalls += 1;
      throw new Error("audit unavailable");
    },
  });
  const response = new MockResponse();
  await handler(request({
    body: {
      action: "getWorkItemDownloadUrl",
      data: {
        workItemId: "work-item-1",
        recordType: "revision",
        recordId: "revision-1",
        fileId: "file-1",
      },
    },
  }), response);

  assertErrorShape(response, 500, "internal");
  assert.equal(signedUrlCalls, 1);
  assert.equal(auditCalls, 1);
  assert.equal(response.body.includes("secret-signed-url"), false);
});

test("getOrganizationAttachmentUrl chỉ cấp signed URL cho thành viên đã xác thực", async () => {
  const viewerRecord = member("viewer-1", "viewer@dacvn.com.vn", "viewer", "active");
  const db = new FakeFirestore({
    [COLLECTIONS.members]: { "viewer-1": viewerRecord },
  });
  const auth = new FakeAuth({
    "viewer-1": { email: viewerRecord.email, emailVerified: true },
  });
  let backendInput;
  const audit = [];
  const handler = workspaceHandler({
    db,
    auth,
    bucket: {},
    tokenProvider: () => decodedToken({ uid: "viewer-1", email: viewerRecord.email }),
    createOrganizationAttachmentDownloadUrl: async (input) => {
      backendInput = input;
      return {
        url: "https://storage.example/profile-signed-url",
        fileName: "Ho so nang luc.pdf",
        expiresAt: "2026-07-25T05:02:00.000Z",
      };
    },
    writeAudit: async (...input) => audit.push(input),
  });
  const response = new MockResponse();
  const data = { organizationId: "org_rpc", fileId: "orgfile_profile" };
  await handler(request({ body: { action: "getOrganizationAttachmentUrl", data } }), response);
  assert.equal(response.statusCode, 200);
  assert.deepEqual(backendInput.input, data);
  assert.equal(response.json().data.url, "https://storage.example/profile-signed-url");
  assert.equal(audit.length, 1);
  assert.equal(audit[0][2], "organization_attachment.download_url_issue");
  assert.equal(JSON.stringify(audit[0][4]).includes(data.organizationId), false);
});

test("RPC xác nhận upload và cấp link ngắn hạn cho tài liệu dùng chung", async () => {
  assert.equal(rpc.ACTIONS.has("createSharedResourceUploadUrl"), true);
  assert.equal(rpc.ACTIONS.has("finalizeSharedResourceSignedUpload"), true);
  assert.equal(rpc.ACTIONS.has("finalizeSharedResourceUpload"), true);
  assert.equal(rpc.ACTIONS.has("getSharedResourceDownloadUrl"), true);
  assert.equal(rpc.ADMIN_ACTIONS.has("finalizeSharedResourceUpload"), false);
  assert.deepEqual(rpc.ACTION_DATA_FIELDS.getSharedResourceDownloadUrl, ["resourceId", "fileId"]);

  const calls = [];
  const audits = [];
  const execute = rpc.createActionExecutor({
    db: { marker: "db" },
    bucket: { marker: "bucket" },
    loadCaller: async () => ({
      uid: "editor-1",
      role: "editor",
      permissions: ["workspace.access", "library.upload"],
    }),
    finalizeSharedResourceUpload: async payload => {
      calls.push(payload);
      return { resource: { id: "shared_1", title: "Văn bản nội bộ" } };
    },
    createSharedResourceDownloadUrl: async payload => {
      calls.push(payload);
      return { url: "https://storage.example/shared-short-lived", expiresAt: "2026-08-03T10:02:00.000Z" };
    },
    writeAudit: async (...input) => audits.push(input),
  });
  const upload = {
    scope: "library",
    resourceId: "shared_1",
    fileId: "file_1",
    title: "Văn bản nội bộ",
    type: "Văn bản",
    source: "Nội bộ",
    stage: "",
    group: "",
    name: "van-ban.pdf",
    contentType: "application/pdf",
    size: 1024,
    generation: "1789000000000001",
    md5Hash: "MDEyMzQ1Njc4OWFiY2RlZg==",
  };
  const result = await execute("finalizeSharedResourceUpload", upload, { callableRequest: {} });
  assert.equal(result.resource.id, "shared_1");
  assert.equal(calls[0].actor.uid, "editor-1");
  assert.equal(audits[0][2], "shared_resource.upload_finalize");
  assert.equal(JSON.stringify(audits[0][4]).includes(upload.resourceId), false);

  const download = await execute(
    "getSharedResourceDownloadUrl",
    { resourceId: "shared_1", fileId: "file_1" },
    { callableRequest: {} },
  );
  assert.equal(download.url, "https://storage.example/shared-short-lived");
  assert.equal(calls[1].input.fileId, "file_1");
  assert.equal(audits[1][2], "shared_resource.download_url_issue");
});

test("Auth RPC ghi parent và snapshot danh bạ bằng module backend thật", async () => {
  const editorRecord = member("editor-1", "editor@dacvn.com.vn", "editor", "active");
  const ownerRecord = member("owner-1", "owner@dacvn.com.vn", "owner", "active");
  const db = new FakeFirestore({
    [COLLECTIONS.members]: { "editor-1": editorRecord, "owner-1": ownerRecord },
  });
  const auth = new FakeAuth({
    "editor-1": { email: editorRecord.email, emailVerified: true },
    "owner-1": { email: ownerRecord.email, emailVerified: true },
  });
  const saveHandler = workspaceHandler({
    db,
    auth,
    tokenProvider: () => decodedToken({ uid: "editor-1", email: editorRecord.email }),
  });
  const saveResponse = new MockResponse();
  await saveHandler(request({
    body: {
      action: "saveOrganization",
      data: {
        id: "org_backend_real",
        expectedRevision: 0,
        name: "Đơn vị backend thật",
        type: "environment_irc_erc_consultant",
        province: "Đà Nẵng",
        address: "",
        capabilityProfile: "Tư vấn pháp lý dự án.",
        attachments: [],
        contacts: [{
          id: "contact_1",
          name: "Nguyễn An",
          title: "Chuyên viên",
          phone: "",
          email: "nguyen.an@example.vn",
          isPrimary: true,
        }],
        notes: "",
      },
    },
  }), saveResponse);
  assert.equal(saveResponse.statusCode, 200);
  assert.equal(
    db._get("dlegal_organizations", "org_backend_real").revision,
    1,
  );
  assert.equal(
    db._get("dlegal_organizations/org_backend_real/snapshots", "r000001").operation,
    "create",
  );

  const archiveHandler = workspaceHandler({
    db,
    auth,
    tokenProvider: () => decodedToken({ uid: "owner-1", email: ownerRecord.email }),
  });
  const archiveResponse = new MockResponse();
  await archiveHandler(request({
    body: {
      action: "archiveOrganization",
      data: {
        id: "org_backend_real",
        archived: true,
        expectedRevision: 1,
        reason: "Lưu trữ theo yêu cầu quản trị.",
      },
    },
  }), archiveResponse);
  assert.equal(archiveResponse.statusCode, 200);
  assert.equal(db._get("dlegal_organizations", "org_backend_real").status, "archived");
  assert.equal(
    db._get("dlegal_organizations/org_backend_real/snapshots", "r000002").operation,
    "archive",
  );
});

test("authSettings đọc đúng alias FIREBASE_AUTH_CONTINUE_URL", () => {
  const keys = ["AUTH_CONTINUE_URL", "FIREBASE_AUTH_CONTINUE_URL", "DLEGAL_AUTH_CONTINUE_URL"];
  const previous = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  try {
    delete process.env.AUTH_CONTINUE_URL;
    delete process.env.DLEGAL_AUTH_CONTINUE_URL;
    process.env.FIREBASE_AUTH_CONTINUE_URL = "https://legal.dacvn.top/auth/action";
    assert.equal(
      rpc.authSettings().continueUrl,
      "https://legal.dacvn.top/auth/action",
    );
  } finally {
    for (const key of keys) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  }
});

test("Owner mới được tắt enforcement Password Policy và thao tác được audit", async () => {
  assert.equal(rpc.ACTIONS.has("disableFirebasePasswordPolicyEnforcement"), true);
  assert.equal(rpc.ADMIN_ACTIONS.has("disableFirebasePasswordPolicyEnforcement"), true);
  assert.deepEqual(rpc.ACTION_DATA_FIELDS.disableFirebasePasswordPolicyEnforcement, []);

  const calls = [];
  const audits = [];
  const app = { marker: "admin-app" };
  const execute = rpc.createActionExecutor({
    app,
    db: { marker: "db" },
    loadCaller: async () => ({ uid: "owner-1", role: "owner" }),
    disableFirebasePasswordPolicyEnforcement: async input => {
      calls.push(input);
      return { enforcementState: "OFF", forceUpgradeOnSignin: false, minLength: 8 };
    },
    writeAudit: async (...args) => audits.push(args),
  });

  const result = await execute(
    "disableFirebasePasswordPolicyEnforcement",
    {},
    { callableRequest: {}, token: { email_verified: true } },
  );
  assert.equal(result.enforcementState, "OFF");
  assert.deepEqual(calls, [{ app, projectId: "dlegal-7678-c7a28" }]);
  assert.equal(audits.length, 1);
  assert.equal(audits[0][2], "firebase_password_policy.enforcement_disabled");
  assert.deepEqual(audits[0][4], { enforcementState: "OFF" });

  let attempted = false;
  const editorExecute = rpc.createActionExecutor({
    db: { marker: "db" },
    loadCaller: async () => ({ uid: "editor-1", role: "editor" }),
    disableFirebasePasswordPolicyEnforcement: async () => {
      attempted = true;
      return { enforcementState: "OFF" };
    },
  });
  await assert.rejects(
    () => editorExecute(
      "disableFirebasePasswordPolicyEnforcement",
      {},
      { callableRequest: {}, token: { email_verified: true } },
    ),
    error => error instanceof DomainError && error.code === "permission-denied",
  );
  assert.equal(attempted, false);
});

test("Owner quản lý policy vai trò, giữ phiên đăng nhập và ghi audit", async () => {
  assert.equal(rpc.ACTIONS.has("listRolePolicies"), true);
  assert.equal(rpc.ACTIONS.has("updateRolePolicy"), true);
  assert.equal(rpc.ADMIN_ACTIONS.has("listRolePolicies"), true);
  assert.equal(rpc.ADMIN_ACTIONS.has("updateRolePolicy"), true);
  assert.deepEqual(rpc.ACTION_DATA_FIELDS.listRolePolicies, []);
  assert.deepEqual(
    rpc.ACTION_DATA_FIELDS.updateRolePolicy,
    ["role", "permissions", "expectedRevision", "reason"],
  );

  const audits = [];
  const updates = [];
  const db = {
    collection: () => ({
      where: () => ({
        get: async () => ({
          docs: [{ id: "editor-1" }, { id: "editor-2" }],
        }),
      }),
    }),
  };
  const execute = rpc.createActionExecutor({
    db,
    auth: {},
    loadCaller: async () => ({
      uid: "owner-1",
      role: "owner",
      permissions: ["role_policy.manage"],
    }),
    listRolePolicies: async ({ actor }) => ({
      catalog: [{ id: "workspace.access" }],
      policies: [{ role: actor.role }],
    }),
    updateRolePolicy: async input => {
      updates.push(input);
      return {
        role: input.role,
        permissions: input.permissions,
        revision: input.expectedRevision + 1,
      };
    },
    writeAudit: async (...args) => audits.push(args),
  });

  const listed = await execute(
    "listRolePolicies",
    {},
    { callableRequest: {}, token: { email_verified: true } },
  );
  assert.equal(listed.policies[0].role, "owner");

  const updated = await execute(
    "updateRolePolicy",
    {
      role: "editor",
      permissions: ["workspace.access", "project.create"],
      expectedRevision: 2,
      reason: "Cho phép Editor khởi tạo dự án.",
    },
    { callableRequest: {}, token: { email_verified: true } },
  );
  assert.equal(updates.length, 1);
  assert.equal(updates[0].role, "editor");
  assert.equal(updates[0].reason, "Cho phép Editor khởi tạo dự án.");
  assert.equal(updated.affectedMemberCount, 2);
  assert.equal(updated.sessionsRevoked, false);
  assert.equal(audits[0][2], "role_policy.update");
  assert.equal(audits[0][4].revision, 3);
});

test("RPC chỉ cho quyền phù hợp đọc và lưu mẫu tiến độ mặc định", async () => {
  assert.equal(rpc.ACTIONS.has("getDefaultScheduleTemplate"), true);
  assert.equal(rpc.ACTIONS.has("listDefaultScheduleTemplateRevisions"), true);
  assert.equal(rpc.ACTIONS.has("getDefaultScheduleTemplateRevision"), true);
  assert.equal(rpc.ACTIONS.has("activateDefaultScheduleTemplateRevision"), true);
  assert.equal(rpc.ACTIONS.has("deleteDefaultScheduleTemplateRevision"), true);
  assert.equal(rpc.ACTIONS.has("saveDefaultScheduleTemplate"), true);
  assert.equal(rpc.ACTIONS.has("renameDefaultScheduleTemplateRevision"), true);
  assert.equal(rpc.ADMIN_ACTIONS.has("saveDefaultScheduleTemplate"), true);
  assert.equal(rpc.ADMIN_ACTIONS.has("renameDefaultScheduleTemplateRevision"), true);
  assert.equal(rpc.ADMIN_ACTIONS.has("listDefaultScheduleTemplateRevisions"), true);
  assert.equal(rpc.ADMIN_ACTIONS.has("getDefaultScheduleTemplateRevision"), true);
  assert.equal(rpc.ADMIN_ACTIONS.has("activateDefaultScheduleTemplateRevision"), true);
  assert.equal(rpc.ADMIN_ACTIONS.has("deleteDefaultScheduleTemplateRevision"), true);
  assert.deepEqual(rpc.ACTION_DATA_FIELDS.getDefaultScheduleTemplate, []);
  assert.deepEqual(rpc.ACTION_DATA_FIELDS.listDefaultScheduleTemplateRevisions, []);
  assert.deepEqual(rpc.ACTION_DATA_FIELDS.getDefaultScheduleTemplateRevision, ["revision"]);
  assert.deepEqual(rpc.ACTION_DATA_FIELDS.activateDefaultScheduleTemplateRevision, ["revision", "expectedRevision"]);
  assert.deepEqual(rpc.ACTION_DATA_FIELDS.deleteDefaultScheduleTemplateRevision, ["revision"]);
  assert.deepEqual(
    rpc.ACTION_DATA_FIELDS.saveDefaultScheduleTemplate,
    ["template", "expectedRevision", "reason", "revisionName"],
  );
  assert.deepEqual(rpc.ACTION_DATA_FIELDS.renameDefaultScheduleTemplateRevision, ["revision", "revisionName"]);

  const calls = [];
  const audits = [];
  const execute = rpc.createActionExecutor({
    db: { marker: "db" },
    loadCaller: async (_db, _request, options) => ({
      uid: "admin-1",
      role: "admin",
      permissions: ["schedule.template.manage"],
      recentAuth: options.recentAuth,
    }),
    getDefaultScheduleTemplate: async input => {
      calls.push({ type: "get", input });
      return { id: "default", revision: 2 };
    },
    listDefaultScheduleTemplateRevisions: async input => {
      calls.push({ type: "list", input });
      return [{ revision: 2 }];
    },
    getDefaultScheduleTemplateRevision: async input => {
      calls.push({ type: "getRevision", input });
      return { id: "default", revision: input.revision };
    },
    activateDefaultScheduleTemplateRevision: async input => {
      calls.push({ type: "activateRevision", input });
      return { id: "default", revision: input.revision, stateRevision: input.expectedRevision };
    },
    saveDefaultScheduleTemplate: async input => {
      calls.push({ type: "save", input });
      return { id: "default", revision: 3 };
    },
    renameDefaultScheduleTemplateRevision: async input => {
      calls.push({ type: "renameRevision", input });
      return { revision: input.revision, revisionName: input.revisionName };
    },
    deleteDefaultScheduleTemplateRevision: async input => {
      calls.push({ type: "deleteRevision", input });
      return { revision: input.revision };
    },
    writeAudit: async (...args) => audits.push(args),
  });
  const identity = { callableRequest: {}, token: { email_verified: true } };
  const loaded = await execute("getDefaultScheduleTemplate", {}, identity);
  const revisions = await execute("listDefaultScheduleTemplateRevisions", {}, identity);
  const historical = await execute("getDefaultScheduleTemplateRevision", { revision: 1 }, identity);
  const activated = await execute("activateDefaultScheduleTemplateRevision", {
    revision: 1,
    expectedRevision: 3,
  }, identity);
  const saved = await execute("saveDefaultScheduleTemplate", {
    template: { id: "default" },
    expectedRevision: 2,
    reason: "Cập nhật thời lượng gợi ý của mẫu tiến độ.",
    revisionName: "IRC Milestone",
  }, identity);
  const renamed = await execute("renameDefaultScheduleTemplateRevision", {
    revision: 3,
    revisionName: "IRC hoàn thành",
  }, identity);
  const deleted = await execute("deleteDefaultScheduleTemplateRevision", { revision: 1 }, identity);

  assert.equal(loaded.revision, 2);
  assert.equal(revisions[0].revision, 2);
  assert.equal(historical.revision, 1);
  assert.equal(activated.revision, 1);
  assert.equal(saved.revision, 3);
  assert.equal(renamed.revisionName, "IRC hoàn thành");
  assert.equal(deleted.revision, 1);
  assert.equal(calls.find(call => call.type === "get").input.actor.recentAuth, false);
  assert.equal(calls.find(call => call.type === "getRevision").input.actor.recentAuth, false);
  assert.equal(calls.find(call => call.type === "activateRevision").input.actor.recentAuth, true);
  assert.equal(calls.find(call => call.type === "activateRevision").input.expectedRevision, 3);
  assert.equal(calls.find(call => call.type === "save").input.actor.recentAuth, true);
  assert.equal(calls.find(call => call.type === "save").input.expectedRevision, 2);
  assert.equal(calls.find(call => call.type === "save").input.revisionName, "IRC Milestone");
  assert.equal(calls.find(call => call.type === "renameRevision").input.actor.recentAuth, true);
  assert.equal(audits[0][2], "schedule_template.revision_activate");
  assert.equal(audits[0][4].revision, 1);
  assert.equal(audits[1][2], "schedule_template.default_update");
  assert.equal(audits[1][4].revision, 3);
});

test("RPC chấp nhận đề xuất tiến độ chuyển quyền, lý do và audit sang backend", async () => {
  assert.equal(rpc.ACTIONS.has("acceptProjectScheduleProposal"), true);
  assert.equal(rpc.ADMIN_ACTIONS.has("acceptProjectScheduleProposal"), false);
  assert.deepEqual(
    rpc.ACTION_DATA_FIELDS.acceptProjectScheduleProposal,
    ["projectId", "proposalId", "expectedRevision", "reason"],
  );
  const calls = [];
  const audits = [];
  const execute = rpc.createActionExecutor({
    db: { marker: "db" },
    loadCaller: async (_db, _request, options) => ({
      uid: "scheduler-1",
      role: "editor",
      permissions: ["schedule.manage"],
      recentAuth: options.recentAuth,
    }),
    acceptProjectScheduleProposal: async input => {
      calls.push(input);
      return { ok: true, revision: 12, plan: { id: "D2503_v2" }, project: { id: "D2503" } };
    },
    writeAudit: async (...args) => audits.push(args),
  });
  const result = await execute("acceptProjectScheduleProposal", {
    projectId: "D2503",
    proposalId: "forecast_12",
    expectedRevision: 11,
    reason: "Chấp nhận điều chỉnh theo dự báo tiến độ thực tế.",
  }, { callableRequest: {}, token: { email_verified: true } });

  assert.equal(result.revision, 12);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].actor.recentAuth, false);
  assert.equal(calls[0].expectedRevision, 11);
  assert.equal(calls[0].proposalId, "forecast_12");
  assert.equal(audits[0][2], "project.schedule_proposal_accept");
  assert.equal(audits[0][4].revision, 12);
});

test("RPC lưu Baseline/Revision chuyển đúng dữ liệu và ghi audit riêng", async () => {
  assert.equal(rpc.ACTIONS.has("saveProjectScheduleVersion"), true);
  assert.equal(rpc.ADMIN_ACTIONS.has("saveProjectScheduleVersion"), false);
  assert.deepEqual(
    rpc.ACTION_DATA_FIELDS.saveProjectScheduleVersion,
    ["projectId", "expectedRevision", "kind", "revisionName", "setAsBaseline", "directChangeCount"],
  );
  const calls = [];
  const audits = [];
  const execute = rpc.createActionExecutor({
    db: { marker: "db" },
    loadCaller: async (_db, _request, options) => ({
      uid: "scheduler-1", role: "editor", permissions: ["schedule.manage"], recentAuth: options.recentAuth,
    }),
    saveProjectScheduleVersion: async input => {
      calls.push(input);
      return {
        ok: true,
        revision: 13,
        plan: { id: "D2503_v1", kind: "revision", version: 1, affectedMilestoneCount: 4 },
        project: { id: "D2503" },
      };
    },
    writeAudit: async (...args) => audits.push(args),
  });
  const result = await execute("saveProjectScheduleVersion", {
    projectId: "D2503",
    expectedRevision: 12,
    kind: "revision",
    revisionName: "IRC Milestone",
    setAsBaseline: true,
    directChangeCount: 1,
  }, { callableRequest: {}, token: { email_verified: true } });

  assert.equal(result.plan.version, 1);
  assert.equal(calls[0].actor.recentAuth, false);
  assert.equal(calls[0].revisionName, "IRC Milestone");
  assert.equal(calls[0].setAsBaseline, true);
  assert.equal(audits[0][2], "project.schedule_revision_create");
  assert.equal(audits[0][4].affectedMilestoneCount, 4);
});

test("RPC cấp URL và xác nhận signed upload cho tài liệu dùng chung", async () => {
  const calls = [];
  const audits = [];
  const execute = rpc.createActionExecutor({
    db: { marker: "db" },
    bucket: { marker: "bucket" },
    loadCaller: async () => ({
      uid: "admin-1",
      role: "admin",
      permissions: ["workspace.access", "internal_data.upload"],
    }),
    createSharedResourceUploadUrl: async payload => {
      calls.push(payload);
      return { url: "https://storage.example/upload", expiresAt: "2026-08-03T10:10:00.000Z" };
    },
    finalizeSharedResourceSignedUpload: async payload => {
      calls.push(payload);
      return { resource: { id: "shared_signed" } };
    },
    writeAudit: async (...input) => audits.push(input),
  });
  const intent = {
    scope: "internal",
    resourceId: "shared_signed",
    fileId: "file_signed",
    name: "tri-thuc.xlsx",
    contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    size: 4096,
  };
  const signed = await execute("createSharedResourceUploadUrl", intent, { callableRequest: {} });
  assert.equal(signed.url, "https://storage.example/upload");
  assert.equal(calls[0].input.fileId, "file_signed");
  assert.equal(audits[0][2], "shared_resource.upload_url_issue");
  assert.equal(JSON.stringify(audits[0][4]).includes(intent.resourceId), false);

  const finalized = await execute("finalizeSharedResourceSignedUpload", {
    ...intent,
    title: "Tri thuc AI",
    type: "Tri thuc AI",
    source: "Governance",
    stage: "",
    group: "AI knowledge",
    documentNumber: "",
    field: "",
    basis: "",
    issueDate: "",
    effectiveDate: "",
    customDocuments: [],
  }, { callableRequest: {} });
  assert.equal(finalized.resource.id, "shared_signed");
  assert.equal(calls[1].actor.uid, "admin-1");
  assert.equal(audits[1][2], "shared_resource.upload_finalize");
});

test("RPC danh mục KCN/CCN giữ schema hẹp, xác thực gần đây và audit", async () => {
  assert.equal(rpc.ACTIONS.has("listIndustrialZones"), true);
  assert.equal(rpc.ACTIONS.has("saveIndustrialZone"), true);
  assert.equal(rpc.ACTIONS.has("setIndustrialZoneStatus"), true);
  assert.equal(rpc.ACTIONS.has("submitIndustrialZoneSuggestion"), true);
  assert.deepEqual(rpc.ACTION_DATA_FIELDS.listIndustrialZones, []);
  assert.deepEqual(
    rpc.ACTION_DATA_FIELDS.saveIndustrialZone,
    [
      "id", "expectedRevision", "name", "province", "kind", "status", "aliases",
      "sharepointUrl", "regulationUrl", "planningApprovalUrl", "planningMapUrl", "detailPlanningUrl", "investmentCertUrl",
      "customDocuments",
    ],
  );
  const calls = [];
  const audits = [];
  const execute = rpc.createActionExecutor({
    db: { marker: "db" },
    loadCaller: async (_db, _request, options) => ({
      uid: "admin-1",
      role: "admin",
      permissions: ["workspace.access", "master_data.manage", "project.update"],
      recentAuth: options.recentAuth,
    }),
    listIndustrialZones: async input => {
      calls.push({ action: "list", input });
      return { zones: [] };
    },
    saveIndustrialZone: async input => {
      calls.push({ action: "save", input });
      return { operation: "create", zone: { id: "iz_0123456789abcdef0123", status: "approved" } };
    },
    setIndustrialZoneStatus: async input => {
      calls.push({ action: "status", input });
      return { zone: { id: input.id, status: input.status } };
    },
    submitIndustrialZoneSuggestion: async input => {
      calls.push({ action: "suggestion", input });
      return { created: true, zone: { id: "iz_0123456789abcdef0123" } };
    },
    writeAudit: async (...args) => audits.push(args),
  });
  const identity = { callableRequest: {}, token: { email_verified: true } };
  await execute("listIndustrialZones", {}, identity);
  await execute("saveIndustrialZone", {
    expectedRevision: 0,
    name: "KCN VSIP Quảng Ngãi",
    province: "Tỉnh Quảng Ngãi",
    kind: "industrial_park",
    status: "approved",
    aliases: ["VSIP Quảng Ngãi"],
  }, identity);
  await execute("setIndustrialZoneStatus", {
    id: "iz_0123456789abcdef0123", expectedRevision: 1, status: "hidden",
  }, identity);
  await execute("submitIndustrialZoneSuggestion", {
    name: "CCN Mới", province: "Tỉnh Quảng Ngãi", kind: "industrial_cluster",
  }, identity);
  assert.equal(calls[0].input.actor.recentAuth, false);
  assert.equal(calls[1].input.actor.recentAuth, false);
  assert.equal(calls[2].input.actor.recentAuth, false);
  assert.equal(calls[3].input.actor.recentAuth, false);
  assert.deepEqual(audits.map(item => item[2]), [
    "industrial_zone.create",
    "industrial_zone.status_hidden",
    "industrial_zone.suggestion_create",
  ]);
});

async function main() {
  let passed = 0;
  for (const item of tests) {
    try {
      await item.fn();
      passed += 1;
      console.log(`✓ ${item.name}`);
    } catch (error) {
      console.error(`✗ ${item.name}`);
      throw error;
    }
  }
  console.log(`Auth RPC security tests passed: ${passed}/${tests.length}.`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
