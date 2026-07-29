"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync("assets/js/auth-client.mjs", "utf8");

function sliceSource(startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start);
  assert.ok(start >= 0 && end > start, `Không tìm thấy khối ${startMarker}`);
  return source.slice(start, end);
}

class MemoryStorage {
  constructor() {
    this.values = new Map();
  }

  getItem(key) {
    return this.values.has(key) ? this.values.get(key) : null;
  }

  setItem(key, value) {
    this.values.set(key, String(value));
  }

  removeItem(key) {
    this.values.delete(key);
  }
}

const constants = sliceSource(
  "const RECENT_BOOTSTRAP_KEY",
  "let app = null;",
);
const markerFunctions = sliceSource(
  "function clearRecentBootstrap()",
  "function cacheMemberFromSession(session)",
);
const bootstrapFunction = sliceSource(
  "async function bootstrapSession()",
  "async function completeFirstActivation()",
);
const activationFunction = sliceSource(
  "async function completeFirstActivation()",
  "function getCurrentUser()",
);

function createContext() {
  const storage = new MemoryStorage();
  const tokenRefreshes = [];
  const context = {
    window: { sessionStorage: storage },
    Date,
    JSON,
    String,
    auth: { currentUser: { uid: "member-1" } },
    rpcSession: { member: { uid: "member-1" }, refreshTokenRequired: false },
    rpcErrorOnce: null,
    tokenRefreshes,
    async call() {
      if (context.rpcErrorOnce) {
        const error = context.rpcErrorOnce;
        context.rpcErrorOnce = null;
        throw error;
      }
      return context.rpcSession;
    },
    async getUserIdToken(user, forceRefresh) {
      tokenRefreshes.push({ uid: user.uid, forceRefresh });
      return "token";
    },
    cacheMemberFromSession(session) {
      return session;
    },
  };
  vm.runInNewContext(
    `${constants}\n${markerFunctions}\n${bootstrapFunction}\n${activationFunction}`,
    context,
  );
  return { context, storage, tokenRefreshes };
}

async function run() {
  const { context, storage, tokenRefreshes } = createContext();

  context.markRecentBootstrap("member-1");
  const marker = JSON.parse(storage.getItem("dlegal:recent-bootstrap"));
  assert.deepEqual(Object.keys(marker).sort(), ["uid", "verifiedAt"]);
  assert.equal(marker.uid, "member-1");
  assert.equal(context.consumeRecentBootstrap("member-1"), true);
  assert.equal(context.consumeRecentBootstrap("member-1"), false);

  storage.setItem("dlegal:recent-bootstrap", JSON.stringify({
    uid: "member-2",
    verifiedAt: Date.now(),
  }));
  assert.equal(context.consumeRecentBootstrap("member-1"), false);
  assert.equal(storage.getItem("dlegal:recent-bootstrap"), null);

  storage.setItem("dlegal:recent-bootstrap", JSON.stringify({
    uid: "member-1",
    verifiedAt: Date.now() - 60_001,
  }));
  assert.equal(context.consumeRecentBootstrap("member-1"), false);

  storage.setItem("dlegal:recent-bootstrap", "{invalid-json");
  assert.equal(context.consumeRecentBootstrap("member-1"), false);
  assert.equal(storage.getItem("dlegal:recent-bootstrap"), null);

  await context.bootstrapSession();
  assert.deepEqual(tokenRefreshes, []);
  assert.equal(context.consumeRecentBootstrap("member-1"), true);

  context.rpcSession = {
    member: { uid: "member-1" },
    refreshTokenRequired: true,
  };
  await context.bootstrapSession();
  assert.deepEqual(tokenRefreshes, [{ uid: "member-1", forceRefresh: true }]);
  assert.equal(context.consumeRecentBootstrap("member-1"), true);

  tokenRefreshes.length = 0;
  context.rpcErrorOnce = Object.assign(new Error("Token bàn giao chưa đồng bộ"), {
    code: "api/permission-denied",
  });
  context.rpcSession = {
    member: { uid: "member-1", status: "active" },
    refreshTokenRequired: false,
  };
  await context.bootstrapSession();
  assert.deepEqual(tokenRefreshes, [{ uid: "member-1", forceRefresh: true }]);
  assert.equal(context.consumeRecentBootstrap("member-1"), true);

  tokenRefreshes.length = 0;
  context.rpcSession = {
    member: { uid: "member-1", status: "active" },
    activationRequired: false,
    refreshTokenRequired: true,
  };
  const activatedSession = await context.completeFirstActivation();
  assert.equal(activatedSession.member.status, "active");
  assert.deepEqual(tokenRefreshes, [{ uid: "member-1", forceRefresh: true }]);
  assert.equal(context.consumeRecentBootstrap("member-1"), true);

  console.log("Auth session marker runtime checks passed.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
