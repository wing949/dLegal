"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const landingSource = fs.readFileSync("assets/js/auth-landing.js", "utf8");
const authClientSource = fs.readFileSync("assets/js/auth-client.mjs", "utf8");
const coreSource = fs.readFileSync("assets/js/core.js", "utf8");

function sliceSource(source, startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start);
  assert.ok(start >= 0 && end > start, `Không tìm thấy khối ${startMarker}`);
  return source.slice(start, end);
}

const landingFlow = sliceSource(
  landingSource,
  "function isActivationRequired(session)",
  "async function handleLoginSubmit(event)",
);
const deadlineHelpers = sliceSource(
  authClientSource,
  "function withDeadline(promise",
  "async function parseRpcResponse(response)",
);
const fatalClassifier = sliceSource(
  authClientSource,
  "function isFatalSessionError(error)",
  "const DLegalAuthClient",
);
const rpcCaller = sliceSource(
  authClientSource,
  "async function call(name",
  "function subscribeAuthState(",
);
const appCheckTokenHelper = sliceSource(
  authClientSource,
  "async function getAppCheckToken(",
  "function friendlyAuthError(",
);
const freshProfileHelper = sliceSource(
  coreSource,
  "function withProjectAuthDeadline(promise",
  "async function applyProjectAuthUser(user)",
);
const projectSyncStartup = sliceSource(
  coreSource,
  "function initProjectCloudSync()",
  "window.dLegalProjectSync =",
);

function createLandingContext(options = {}) {
  const counts = { bootstrap: 0, activation: 0, signOut: 0 };
  const redirects = [];
  const errors = [];
  const client = {
    async bootstrapSession() {
      counts.bootstrap += 1;
      if (options.bootstrapError) throw options.bootstrapError;
      return options.bootstrapSession || {
        member: { uid: "member-1", status: "pending" },
        activationRequired: true,
      };
    },
    async completeFirstActivation() {
      counts.activation += 1;
      return options.activationSession || {
        member: { uid: "member-1", status: "active" },
        activationRequired: false,
      };
    },
    async signOut() {
      counts.signOut += 1;
    },
    isFatalSessionError(error) {
      return String(error?.code || "") === "api/unauthenticated";
    },
    friendlyAuthError(error) {
      return String(error?.message || "Lỗi xác thực");
    },
  };
  const context = {
    client,
    handlingAuthenticatedUser: false,
    elements: { loginSubmit: {} },
    showLoginError(message) {
      if (message) errors.push(message);
    },
    setButtonBusy() {},
    getContinuePath() {
      return "/app";
    },
    window: {
      location: {
        replace(path) {
          redirects.push(path);
        },
      },
    },
    Error,
    String,
  };
  vm.runInNewContext(landingFlow, context);
  return { context, counts, redirects, errors };
}

async function testFirstActivationUsesTwoRpcCalls() {
  const { context, counts, redirects, errors } = createLandingContext();
  await context.handleAuthenticatedUser();
  assert.deepEqual(counts, { bootstrap: 1, activation: 1, signOut: 0 });
  assert.deepEqual(redirects, ["/app"]);
  assert.deepEqual(errors, []);
}

async function testTransientFailureKeepsSession() {
  const unavailable = Object.assign(new Error("Mạng tạm thời gián đoạn"), {
    code: "api/unavailable",
  });
  const { context, counts, redirects, errors } = createLandingContext({
    bootstrapError: unavailable,
  });
  await context.handleAuthenticatedUser();
  assert.equal(counts.signOut, 0);
  assert.deepEqual(redirects, []);
  assert.deepEqual(errors, ["Mạng tạm thời gián đoạn"]);
}

async function testFatalFailureSignsOut() {
  const expired = Object.assign(new Error("Phiên đã hết hiệu lực"), {
    code: "api/unauthenticated",
  });
  const { context, counts, redirects } = createLandingContext({
    bootstrapError: expired,
  });
  await context.handleAuthenticatedUser();
  assert.equal(counts.signOut, 1);
  assert.deepEqual(redirects, []);
}

async function testCompatHandoffAlwaysRefreshesOnce() {
  const calls = [];
  const context = {
    Promise,
    Error,
    window: {
      setTimeout,
      clearTimeout,
      DLegalAuthClient: {
        consumeRecentBootstrap(uid) {
          calls.push(["marker", uid]);
          return true;
        },
      },
      dLegalCloudStore: {
        async getAccessProfile(user, forceRefresh) {
          calls.push(["profile", user.uid, forceRefresh]);
          return { canRead: true };
        },
      },
    },
  };
  vm.runInNewContext(freshProfileHelper, context);
  const profile = await context.getFreshProjectAccessProfile({ uid: "member-1" });
  assert.equal(profile.canRead, true);
  assert.deepEqual(calls, [
    ["marker", "member-1"],
    ["profile", "member-1", true],
  ]);
  await assert.rejects(
    context.withProjectAuthDeadline(new Promise(() => {}), 5),
    error => error.code === "api/deadline-exceeded",
  );
}

async function testDeadlinesAndFatalClassification() {
  let persistenceTimerCount = 0;
  const context = {
    setTimeout(callback, timeoutMs) {
      persistenceTimerCount += 1;
      return setTimeout(callback, timeoutMs);
    },
    clearTimeout,
    Promise,
    Error,
    String,
    console: { warn() {} },
    persistenceGate: null,
    persistenceReady: new Promise(() => {}),
    AUTH_PERSISTENCE_TIMEOUT_MS: 5,
    createRpcError(payload, status) {
      const error = new Error(payload.message);
      error.code = `api/${payload.code}`;
      error.status = status;
      return error;
    },
  };
  vm.runInNewContext(`${deadlineHelpers}\n${fatalClassifier}`, context);

  assert.equal(await context.withDeadline(Promise.resolve("ok"), 20), "ok");
  await assert.rejects(
    context.withDeadline(new Promise(() => {}), 5, "Quá thời gian"),
    error => error.code === "api/deadline-exceeded" && error.status === 504,
  );
  const timersBeforePersistence = persistenceTimerCount;
  const firstGate = context.waitForPersistence();
  const secondGate = context.waitForPersistence();
  assert.strictEqual(firstGate, secondGate);
  await Promise.all([firstGate, secondGate]);
  assert.equal(persistenceTimerCount - timersBeforePersistence, 1);
  assert.equal(context.isFatalSessionError({ code: "api/unauthenticated" }), true);
  assert.equal(context.isFatalSessionError({ code: "api/permission-denied" }), true);
  assert.equal(context.isFatalSessionError({ code: "auth/user-disabled" }), true);
  assert.equal(context.isFatalSessionError({ code: "api/unavailable" }), false);
  assert.equal(context.isFatalSessionError({ code: "api/deadline-exceeded" }), false);
  assert.equal(context.isFatalSessionError({ code: "api/app-check-invalid" }), false);
}

async function testOnlySessionRpcGetsAbortSignal() {
  const requests = [];
  const context = {
    AbortController,
    AUTH_RPC_ENDPOINT: "/api/auth-rpc",
    AUTH_RPC_TIMEOUT_MS: 20,
    AUTH_SESSION_ACTIONS: new Set(["bootstrapSession", "completeFirstActivation"]),
    AUTH_TOKEN_TIMEOUT_MS: 20,
    auth: { currentUser: { uid: "member-1" } },
    init() {},
    async waitForPersistence() {},
    async getUserIdToken() {
      return "id-token";
    },
    async getAppCheckToken() {
      return "app-check";
    },
    async withDeadline(promise) {
      return promise;
    },
    async fetch(_url, options) {
      requests.push(options);
      return { ok: true };
    },
    async parseRpcResponse() {
      return { ok: true };
    },
    createRpcError(payload, status) {
      const error = new Error(payload.message);
      error.code = `api/${payload.code}`;
      error.status = status;
      return error;
    },
    setTimeout,
    clearTimeout,
    Promise,
    Error,
    String,
    JSON,
  };
  vm.runInNewContext(rpcCaller, context);

  await context.call("bootstrapSession", {});
  await context.call("saveProject", {});

  assert.equal(requests.length, 2);
  assert.equal(requests[0].signal instanceof AbortSignal, true);
  assert.equal(Object.hasOwn(requests[1], "signal"), false);
}

async function testAppCheckFailureStopsRpcWithoutSigningOut() {
  const cause = new Error("App Check network unavailable");
  let tokenCalls = 0;
  const context = {
    appCheck: {},
    init() {},
    async getFirebaseAppCheckToken() {
      tokenCalls += 1;
      throw cause;
    },
    createRpcError(payload, status) {
      const error = new Error(payload.message);
      error.code = `api/${payload.code}`;
      error.status = status;
      return error;
    },
    console: { warn() {} },
    Boolean,
    String,
    Error,
  };
  vm.runInNewContext(appCheckTokenHelper, context);

  await assert.rejects(
    () => context.getAppCheckToken(false),
    error => (
      error.code === "api/unavailable" &&
      error.status === 503 &&
      error.cause === cause
    ),
  );
  assert.equal(tokenCalls, 1);

  context.appCheck = null;
  assert.equal(await context.getAppCheckToken(false), "");
  assert.equal(tokenCalls, 1);
}

async function testAuthCallbackTimeoutCanRetry() {
  const states = [];
  let subscribeCount = 0;
  let unsubscribeCount = 0;
  const context = {
    projectAuthUnsubscribe: null,
    currentProjectAuthUser: null,
    projectSessionGeneration: 0,
    updateProjectAccessState(state) {
      states.push(state);
    },
    canAccessProjectWorkspace() {
      return false;
    },
    async applyProjectAuthUser() {
      return false;
    },
    window: {
      setTimeout(callback) {
        return setTimeout(callback, 0);
      },
      clearTimeout,
      dLegalCloudStore: {
        isEnabled() {
          return true;
        },
        subscribeAuthState() {
          subscribeCount += 1;
          return () => {
            unsubscribeCount += 1;
          };
        },
      },
    },
    Promise,
    Error,
  };
  vm.runInNewContext(projectSyncStartup, context);

  assert.equal(await context.initProjectCloudSync(), false);
  assert.equal(states.at(-1).phase, "error");
  assert.equal(context.projectAuthUnsubscribe, null);
  assert.equal(subscribeCount, 1);
  assert.equal(unsubscribeCount, 1);

  assert.equal(await context.retryProjectCloudSync(), false);
  assert.equal(subscribeCount, 2);
  assert.equal(unsubscribeCount, 2);
}

async function testAuthProfileTimeoutRetryResubscribes() {
  const states = [];
  let subscribeCount = 0;
  let unsubscribeCount = 0;
  let applyCount = 0;
  let resolveLateProfile;
  const user = { uid: "member-1" };
  const context = {
    projectAuthUnsubscribe: null,
    currentProjectAuthUser: null,
    projectSessionGeneration: 0,
    updateProjectAccessState(state) {
      states.push(state);
    },
    canAccessProjectWorkspace() {
      return states.at(-1)?.phase === "ready";
    },
    applyProjectAuthUser(nextUser) {
      const generation = ++context.projectSessionGeneration;
      context.currentProjectAuthUser = nextUser;
      applyCount += 1;
      if (applyCount === 1) {
        return new Promise(resolve => {
          resolveLateProfile = () => {
            if (generation === context.projectSessionGeneration) {
              states.push({ phase: "ready" });
              resolve(true);
              return;
            }
            resolve(false);
          };
        });
      }
      states.push({ phase: "ready" });
      return Promise.resolve(true);
    },
    window: {
      setTimeout(callback) {
        return setTimeout(callback, 0);
      },
      clearTimeout,
      dLegalCloudStore: {
        isEnabled() {
          return true;
        },
        subscribeAuthState(onUser) {
          subscribeCount += 1;
          onUser(user);
          return () => {
            unsubscribeCount += 1;
          };
        },
      },
    },
    Promise,
    Error,
  };
  vm.runInNewContext(projectSyncStartup, context);

  assert.equal(await context.initProjectCloudSync(), false);
  assert.equal(context.currentProjectAuthUser.uid, user.uid);
  assert.equal(context.projectAuthUnsubscribe, null);
  assert.equal(subscribeCount, 1);
  assert.equal(unsubscribeCount, 1);
  assert.equal(context.projectSessionGeneration, 2);

  resolveLateProfile();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(states.some(state => state.phase === "ready"), false);

  assert.equal(await context.retryProjectCloudSync(), true);
  assert.equal(subscribeCount, 2);
  assert.equal(unsubscribeCount, 1);
  assert.equal(typeof context.projectAuthUnsubscribe, "function");
}

async function run() {
  await testFirstActivationUsesTwoRpcCalls();
  await testTransientFailureKeepsSession();
  await testFatalFailureSignsOut();
  await testCompatHandoffAlwaysRefreshesOnce();
  await testDeadlinesAndFatalClassification();
  await testOnlySessionRpcGetsAbortSignal();
  await testAppCheckFailureStopsRpcWithoutSigningOut();
  await testAuthCallbackTimeoutCanRetry();
  await testAuthProfileTimeoutRetryResubscribes();
  console.log("Auth login resilience runtime checks passed.");
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
