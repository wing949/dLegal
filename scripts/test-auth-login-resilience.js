"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const landingSource = fs.readFileSync("assets/js/auth-landing.js", "utf8");
const authClientSource = fs.readFileSync("assets/js/auth-client.mjs", "utf8");
const coreSource = fs.readFileSync("assets/js/core.js", "utf8");
const firebaseSyncSource = fs.readFileSync("assets/js/firebase-sync.js", "utf8");
const appSessionEntrySource = fs.readFileSync("assets/js/app-session-entry.mjs", "utf8");
const sharedResourceUploadSource = fs.readFileSync("assets/js/shared-resource-upload.js", "utf8");
const internalDataSource = fs.readFileSync("assets/js/internal-data.js", "utf8");
const trackerSource = fs.readFileSync("assets/js/tracker.js", "utf8");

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
const rpcErrorHelpers = sliceSource(
  authClientSource,
  "function uiText(key, fallback, params = {})",
  "function withDeadline(promise",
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
const authClientSubscription = sliceSource(
  authClientSource,
  "function subscribeAuthState(",
  "async function signIn(",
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
const compatAuthBridge = sliceSource(
  firebaseSyncSource,
  "function invalidateAccessProfileCache(",
  "async function ensureCloudAccess(",
);
const accessProfileLoader = sliceSource(
  firebaseSyncSource,
  "async function getAccessProfile(",
  "async function requireAccessPermission(",
);
const sharedResourceSubscriptionStartup = sliceSource(
  sharedResourceUploadSource,
  "function stopSubscriptions()",
  "function initialize()",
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

async function testCompatHandoffReusesVerifiedToken() {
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
  const profile = await context.getFreshProjectAccessProfile({
    uid: "member-1",
    emailVerified: true,
  });
  assert.equal(profile.canRead, true);
  assert.deepEqual(calls, [
    ["marker", "member-1"],
    ["profile", "member-1", false],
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

function testBusinessRpcErrorKeepsServerMessage() {
  const context = {
    window: {
      DLegalI18n: {
        t(key, _params, fallback) {
          return key === "error.generic"
            ? "Không thể hoàn tất yêu cầu. Vui lòng kiểm tra thông tin hoặc liên hệ quản trị viên."
            : fallback;
        },
      },
    },
    Object,
    Set,
    String,
    Error,
    Number,
  };
  vm.runInNewContext(rpcErrorHelpers, context);
  const error = context.createRpcError({
    code: "failed-precondition",
    message: "Vui lòng xác thực lại trước khi thực hiện thao tác quản trị.",
    details: null,
  }, 412);
  assert.equal(error.code, "api/failed-precondition");
  assert.equal(
    error.message,
    "Vui lòng xác thực lại trước khi thực hiện thao tác quản trị.",
    "Lỗi nghiệp vụ an toàn từ Auth RPC không được đổi thành thông báo chung chung.",
  );
  assert.equal(error.details.message, error.message);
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

async function testAuthEmissionClearsInitialTimeoutWhileProfileLoads() {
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

  const initialSync = context.initProjectCloudSync();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(context.currentProjectAuthUser.uid, user.uid);
  assert.equal(typeof context.projectAuthUnsubscribe, "function");
  assert.equal(subscribeCount, 1);
  assert.equal(unsubscribeCount, 0);
  assert.equal(context.projectSessionGeneration, 1);
  assert.equal(states.some(state => state.phase === "error"), false);

  resolveLateProfile();
  assert.equal(await initialSync, true);
  assert.equal(states.some(state => state.phase === "ready"), true);
  assert.equal(subscribeCount, 1);
  assert.equal(unsubscribeCount, 0);
  assert.equal(typeof context.projectAuthUnsubscribe, "function");
}

async function testModularAuthIsCanonicalAndSynchronizesCompat() {
  const deliveredUsers = [];
  const statuses = [];
  const errors = [];
  let modularCallback = null;
  let modularErrorCallback = null;
  let modularUnsubscribeCount = 0;
  let compatSubscribeCount = 0;
  let updateCurrentUserCount = 0;
  let modularSignOutCount = 0;
  let compatSignOutCount = 0;
  const compatAuth = {
    currentUser: null,
    async updateCurrentUser(user) {
      updateCurrentUserCount += 1;
      this.currentUser = {
        ...user,
        source: "compat",
      };
    },
    async signOut() {
      compatSignOutCount += 1;
      this.currentUser = null;
    },
    onAuthStateChanged() {
      compatSubscribeCount += 1;
      return () => {};
    },
  };
  const context = {
    auth: compatAuth,
    currentAccessProfile: { stale: true },
    lastErrorMessage: "",
    initStore() {
      return true;
    },
    publishStatus(...args) {
      statuses.push(args);
    },
    stopProjectsSubscription() {},
    window: {
      addEventListener() {},
      removeEventListener() {},
      setTimeout,
      clearTimeout,
      DLegalSessionSecurity: {
        clearSensitiveCaches() {},
      },
      DLegalAuthClient: {
        subscribeAuthState(onUser, onError) {
          modularCallback = onUser;
          modularErrorCallback = onError;
          return () => {
            modularUnsubscribeCount += 1;
          };
        },
        async signOut() {
          modularSignOutCount += 1;
        },
      },
    },
    Promise,
    Error,
    String,
  };
  vm.runInNewContext(compatAuthBridge, context);

  const unsubscribe = context.subscribeAuthState(
    user => deliveredUsers.push(user),
    error => errors.push(error),
  );
  assert.equal(typeof modularCallback, "function");
  assert.equal(typeof modularErrorCallback, "function");
  assert.equal(compatSubscribeCount, 0);

  modularCallback({
    uid: "member-1",
    email: "member@dacvn.com.vn",
    isAnonymous: false,
  });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(updateCurrentUserCount, 1);
  assert.equal(deliveredUsers.length, 1);
  assert.equal(deliveredUsers[0].uid, "member-1");
  assert.equal(deliveredUsers[0].source, "compat");
  assert.equal(statuses.at(-1)[0], "authenticated");
  assert.equal(errors.length, 0);

  await context.signOutUser();
  assert.equal(modularSignOutCount, 1);
  assert.equal(compatSignOutCount, 1);
  assert.equal(statuses.at(-1)[0], "signed-out");

  unsubscribe();
  assert.equal(modularUnsubscribeCount, 1);
}

async function testConcurrentAccessProfileRequestsShareOneFirebaseLoad() {
  const calls = {
    token: 0,
    member: 0,
    policy: 0,
    projectAccess: 0,
  };
  const tokenForceArguments = [];
  let simulateStaleEmailClaim = false;
  let memberGate = null;
  const user = {
    uid: "member-1",
    email: "member@dacvn.com.vn",
    displayName: "Member One",
    photoURL: "",
    isAnonymous: false,
    emailVerified: true,
    async getIdTokenResult(forceRefresh) {
      calls.token += 1;
      tokenForceArguments.push(Boolean(forceRefresh));
      await new Promise(resolve => setImmediate(resolve));
      return {
        claims: {
          email: "member@dacvn.com.vn",
          email_verified: simulateStaleEmailClaim ? Boolean(forceRefresh) : true,
        },
      };
    },
  };
  const context = {
    auth: { currentUser: user },
    currentAccessProfile: null,
    currentAccessProfilePromise: null,
    currentAccessProfilePromiseUid: "",
    currentAccessProfilePromiseForceRefresh: false,
    currentAccessProfileGeneration: 0,
    initStore() {
      return true;
    },
    emptyAccessProfile(reason, profileUser = null) {
      return {
        user: profileUser,
        member: null,
        role: "",
        status: "",
        canRead: false,
        canEdit: false,
        canAdmin: false,
        permissions: [],
        policyRevision: 0,
        reason,
      };
    },
    normalizeEmail(value) {
      return String(value || "").trim().toLowerCase();
    },
    isAllowedCompanyEmail() {
      return true;
    },
    isCanonicalWorkspaceMemberRecord() {
      return true;
    },
    async loadRolePermissions() {
      calls.policy += 1;
      return {
        permissions: ["workspace.access", "project.update"],
        revision: 2,
      };
    },
    hasAccessPermission(profile, permission) {
      return profile?.role === "owner" || profile?.permissions?.includes(permission);
    },
    hasProjectAccessPermission() {
      return false;
    },
    db: {
      collection() {
        return {
          doc() {
            return {
              async get() {
                calls.member += 1;
                await new Promise(resolve => setImmediate(resolve));
                if (memberGate) await memberGate.promise;
                return {
                  exists: true,
                  data() {
                    return {
                      role: "editor",
                      status: "active",
                      normalizedEmail: "member@dacvn.com.vn",
                      displayName: "Member One",
                      emailVerified: true,
                      mfaEnrolled: false,
                    };
                  },
                };
              },
            };
          },
        };
      },
    },
    window: {
      DLegalAuthClient: {
        async call(action) {
          assert.equal(action, "listMyProjectAccess");
          calls.projectAccess += 1;
          await new Promise(resolve => setImmediate(resolve));
          return {
            grants: [{ projectId: "project-1", permissions: ["work_item.check_in_any"] }],
          };
        },
      },
    },
    ACTIVE_ROLES: new Set(["owner", "admin", "moderator", "editor", "viewer"]),
    MEMBER_COLLECTION: "dlegal_workspace_members",
    ACCESS_PERMISSIONS: {
      WORKSPACE_ACCESS: "workspace.access",
      PROJECT_UPDATE: "project.update",
      MEMBER_MANAGE: "member.manage",
      SCHEDULE_TEMPLATE_MANAGE: "schedule.template.manage",
    },
    Promise,
    Error,
    String,
    Array,
    Number,
    Set,
  };
  vm.runInNewContext(accessProfileLoader, context);

  const [first, second, third] = await Promise.all([
    context.getAccessProfile(user),
    context.getAccessProfile(user),
    context.getAccessProfile(user),
  ]);

  assert.equal(first.canRead, true);
  assert.equal(first.canEdit, true);
  assert.deepEqual(first.projectAccess, [{
    projectId: "project-1",
    permissions: ["work_item.check_in_any"],
  }]);
  assert.equal(second.canRead, true);
  assert.equal(third.canRead, true);
  assert.deepEqual(calls, {
    token: 1,
    member: 1,
    policy: 1,
    projectAccess: 1,
  });

  context.invalidateAccessProfileCache();
  simulateStaleEmailClaim = true;
  const refreshed = await context.getAccessProfile(user);
  assert.equal(refreshed.canRead, true);
  assert.deepEqual(tokenForceArguments.slice(-2), [false, true]);

  simulateStaleEmailClaim = false;
  context.invalidateAccessProfileCache();
  let releaseMember;
  memberGate = {
    promise: new Promise(resolve => {
      releaseMember = resolve;
    }),
  };
  const lateProfile = context.getAccessProfile(user);
  await new Promise(resolve => setImmediate(resolve));
  await new Promise(resolve => setImmediate(resolve));
  context.auth.currentUser = null;
  context.invalidateAccessProfileCache();
  releaseMember();
  await lateProfile;
  assert.equal(context.currentAccessProfile, null);
}

async function testConcurrentSharedResourceStartupCreatesOneListenerPerScope() {
  let resolveProfile;
  let subscriptionCount = 0;
  const profilePromise = new Promise(resolve => {
    resolveProfile = resolve;
  });
  const cloud = {
    getAccessProfile() {
      return profilePromise;
    },
    async subscribeSharedResources() {
      subscriptionCount += 1;
      await new Promise(resolve => setImmediate(resolve));
      return () => {};
    },
  };
  const context = {
    state: {
      resources: { library: [], internal: [] },
      unsubscribers: { library: null, internal: null },
      subscriptionTokens: { library: null, internal: null },
      started: false,
      startPromise: null,
      startPromiseUid: "",
      subscriptionUid: "",
      subscriptionGeneration: 0,
    },
    SCOPE_CONFIG: { library: {}, internal: {} },
    getCloudStore() {
      return cloud;
    },
    refreshUploadTriggers() {},
    dispatchUpdate() {},
    console: { warn() {} },
    Promise,
    Object,
    Array,
  };
  vm.runInNewContext(sharedResourceSubscriptionStartup, context);

  const first = context.startSubscriptions();
  const second = context.startSubscriptions();
  resolveProfile({ canRead: true, user: { uid: "member-1" } });
  await Promise.all([first, second]);

  assert.equal(subscriptionCount, 2);
  assert.equal(context.state.started, true);
}

async function testSharedResourceSubscriptionsRecoverAndFollowAuthLifecycle() {
  let activeUid = "member-1";
  let internalAttempts = 0;
  let subscriptionCount = 0;
  let unsubscribeCount = 0;
  const cloud = {
    async getAccessProfile() {
      return { canRead: true, user: { uid: activeUid } };
    },
    async subscribeSharedResources(scope) {
      subscriptionCount += 1;
      if (scope === "internal" && internalAttempts++ === 0) {
        throw new Error("Temporary listener failure");
      }
      return () => {
        unsubscribeCount += 1;
      };
    },
  };
  const context = {
    state: {
      resources: { library: [{ id: "legacy-library" }], internal: [{ id: "legacy-internal" }] },
      unsubscribers: { library: null, internal: null },
      subscriptionTokens: { library: null, internal: null },
      started: false,
      startPromise: null,
      startPromiseUid: "",
      subscriptionUid: "",
      subscriptionGeneration: 0,
    },
    SCOPE_CONFIG: { library: {}, internal: {} },
    getCloudStore() {
      return cloud;
    },
    refreshUploadTriggers() {},
    dispatchUpdate() {},
    console: { warn() {} },
    Promise,
    Object,
    Array,
    String,
  };
  vm.runInNewContext(sharedResourceSubscriptionStartup, context);

  await context.startSubscriptions();
  assert.equal(subscriptionCount, 2);
  assert.equal(context.state.started, false);
  assert.equal(typeof context.state.unsubscribers.library, "function");
  assert.equal(context.state.unsubscribers.internal, null);

  await context.startSubscriptions({ canRead: true, user: { uid: "member-1" } });
  assert.equal(subscriptionCount, 3);
  assert.equal(context.state.started, true);

  activeUid = "member-2";
  await context.startSubscriptions({ canRead: true, user: { uid: "member-2" } });
  assert.equal(subscriptionCount, 5);
  assert.equal(unsubscribeCount, 2);
  assert.equal(context.state.subscriptionUid, "member-2");

  await context.startSubscriptions({ canRead: false, user: null });
  assert.equal(unsubscribeCount, 4);
  assert.equal(context.state.started, false);
  assert.equal(context.state.subscriptionUid, "");
  assert.equal(JSON.stringify(context.state.resources), JSON.stringify({ library: [], internal: [] }));
}

async function testLateSharedResourceStartupCannotClearNewUserListeners() {
  const pendingSubscriptions = [];
  let unsubscribeCount = 0;
  const cloud = {
    async subscribeSharedResources(scope) {
      return new Promise(resolve => {
        pendingSubscriptions.push({
          scope,
          resolve: () => resolve(() => {
            unsubscribeCount += 1;
          }),
        });
      });
    },
  };
  const context = {
    state: {
      resources: { library: [], internal: [] },
      unsubscribers: { library: null, internal: null },
      subscriptionTokens: { library: null, internal: null },
      started: false,
      startPromise: null,
      startPromiseUid: "",
      subscriptionUid: "",
      subscriptionGeneration: 0,
    },
    SCOPE_CONFIG: { library: {}, internal: {} },
    getCloudStore() {
      return cloud;
    },
    refreshUploadTriggers() {},
    dispatchUpdate() {},
    console: { warn() {} },
    Promise,
    Object,
    Array,
    String,
  };
  vm.runInNewContext(sharedResourceSubscriptionStartup, context);

  const userAStart = context.startSubscriptions({ canRead: true, user: { uid: "member-a" } });
  await Promise.resolve();
  assert.equal(pendingSubscriptions.length, 2);

  const userBStart = context.startSubscriptions({ canRead: true, user: { uid: "member-b" } });
  await Promise.resolve();
  assert.equal(pendingSubscriptions.length, 4);

  pendingSubscriptions.slice(2).forEach(subscription => subscription.resolve());
  await userBStart;
  assert.equal(context.state.started, true);
  assert.equal(typeof context.state.unsubscribers.library, "function");
  assert.equal(typeof context.state.unsubscribers.internal, "function");

  pendingSubscriptions.slice(0, 2).forEach(subscription => subscription.resolve());
  await userAStart;
  assert.equal(context.state.started, true);
  assert.equal(typeof context.state.unsubscribers.library, "function");
  assert.equal(typeof context.state.unsubscribers.internal, "function");

  context.stopSubscriptions();
  assert.equal(unsubscribeCount, 4);
}

async function testConfirmedModularSignOutPublishesOnlyNull() {
  const deliveredUsers = [];
  let modularCallback = null;
  let updateCurrentUserCount = 0;
  const context = {
    auth: {
      currentUser: null,
      async updateCurrentUser() {
        updateCurrentUserCount += 1;
      },
      async signOut() {},
      onAuthStateChanged() {
        throw new Error("Không được dùng listener compat khi modular đã sẵn sàng.");
      },
    },
    currentAccessProfile: null,
    lastErrorMessage: "",
    initStore() {
      return true;
    },
    publishStatus() {},
    stopProjectsSubscription() {},
    window: {
      addEventListener() {},
      removeEventListener() {},
      setTimeout,
      clearTimeout,
      DLegalAuthClient: {
        subscribeAuthState(onUser) {
          modularCallback = onUser;
          return () => {};
        },
      },
    },
    Promise,
    Error,
    String,
  };
  vm.runInNewContext(compatAuthBridge, context);

  context.subscribeAuthState(user => deliveredUsers.push(user));
  modularCallback(null);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(updateCurrentUserCount, 0);
  assert.deepEqual(deliveredUsers, [null]);
}

async function testAuthClientWaitsUntilPersistenceIsReady() {
  let resolvePersistence;
  let resolveAuthState;
  let observerCount = 0;
  let observerUnsubscribeCount = 0;
  const persistencePromise = new Promise(resolve => {
    resolvePersistence = resolve;
  });
  const authStatePromise = new Promise(resolve => {
    resolveAuthState = resolve;
  });
  const context = {
    auth: {
      authStateReady() {
        return authStatePromise;
      },
    },
    AUTH_TOKEN_TIMEOUT_MS: 50,
    init() {},
    waitForPersistence() {
      return persistencePromise;
    },
    withDeadline(promise) {
      return promise;
    },
    onAuthStateChanged() {
      observerCount += 1;
      return () => {
        observerUnsubscribeCount += 1;
      };
    },
    Promise,
  };
  vm.runInNewContext(authClientSubscription, context);

  const unsubscribe = context.subscribeAuthState(() => {}, () => {});
  assert.equal(observerCount, 0);
  resolvePersistence();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(observerCount, 0);
  resolveAuthState();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(observerCount, 1);
  unsubscribe();
  assert.equal(observerUnsubscribeCount, 1);
}

async function testLateModularClientNeverFallsBackToCompatNull() {
  const deliveredUsers = [];
  let readyCallback = null;
  let modularCallback = null;
  let compatSubscribeCount = 0;
  let timeoutCleared = false;
  const context = {
    AUTH_CLIENT_READY_TIMEOUT_MS: 5000,
    auth: {
      currentUser: null,
      async updateCurrentUser(user) {
        this.currentUser = { ...user, source: "compat" };
      },
      async signOut() {
        this.currentUser = null;
      },
      onAuthStateChanged() {
        compatSubscribeCount += 1;
        return () => {};
      },
    },
    currentAccessProfile: null,
    lastErrorMessage: "",
    initStore() {
      return true;
    },
    publishStatus() {},
    stopProjectsSubscription() {},
    window: {
      DLegalAuthClient: null,
      addEventListener(name, callback) {
        if (name === "dlegal:auth-client-ready") readyCallback = callback;
      },
      removeEventListener() {},
      setTimeout() {
        return 77;
      },
      clearTimeout(id) {
        if (id === 77) timeoutCleared = true;
      },
    },
    Promise,
    Error,
    String,
  };
  vm.runInNewContext(compatAuthBridge, context);

  context.subscribeAuthState(user => deliveredUsers.push(user));
  assert.equal(compatSubscribeCount, 0);
  assert.equal(typeof readyCallback, "function");

  context.window.DLegalAuthClient = {
    subscribeAuthState(onUser) {
      modularCallback = onUser;
      return () => {};
    },
  };
  readyCallback();
  assert.equal(timeoutCleared, true);
  modularCallback({ uid: "member-late", isAnonymous: false });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(compatSubscribeCount, 0);
  assert.equal(deliveredUsers.length, 1);
  assert.equal(deliveredUsers[0].uid, "member-late");
}

async function testQueuedUserThenSignOutEndsCompatSession() {
  const deliveredUsers = [];
  let modularCallback = null;
  let resolveUpdate;
  let compatSignOutCount = 0;
  const compatAuth = {
    currentUser: null,
    updateCurrentUser(user) {
      return new Promise(resolve => {
        resolveUpdate = () => {
          this.currentUser = { ...user, source: "compat" };
          resolve();
        };
      });
    },
    async signOut() {
      compatSignOutCount += 1;
      this.currentUser = null;
    },
  };
  const context = {
    auth: compatAuth,
    currentAccessProfile: null,
    lastErrorMessage: "",
    initStore() {
      return true;
    },
    publishStatus() {},
    stopProjectsSubscription() {},
    window: {
      addEventListener() {},
      removeEventListener() {},
      setTimeout,
      clearTimeout,
      DLegalAuthClient: {
        subscribeAuthState(onUser) {
          modularCallback = onUser;
          return () => {};
        },
      },
    },
    Promise,
    Error,
    String,
  };
  vm.runInNewContext(compatAuthBridge, context);

  const unsubscribe = context.subscribeAuthState(user => deliveredUsers.push(user));
  modularCallback({ uid: "member-race", isAnonymous: false });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(typeof resolveUpdate, "function");

  modularCallback(null);
  assert.deepEqual(deliveredUsers, [null]);
  unsubscribe();
  resolveUpdate();
  await new Promise(resolve => setImmediate(resolve));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(compatSignOutCount, 1);
  assert.equal(compatAuth.currentUser, null);
  assert.deepEqual(deliveredUsers, [null]);
}

async function testQueuedUserReplacementEndsWithLatestUser() {
  const deliveredUsers = [];
  const updateOrder = [];
  let modularCallback = null;
  let resolveFirstUpdate;
  const compatAuth = {
    currentUser: null,
    updateCurrentUser(user) {
      updateOrder.push(user.uid);
      if (user.uid === "member-a") {
        return new Promise(resolve => {
          resolveFirstUpdate = () => {
            this.currentUser = { ...user, source: "compat" };
            resolve();
          };
        });
      }
      this.currentUser = { ...user, source: "compat" };
      return Promise.resolve();
    },
    async signOut() {
      this.currentUser = null;
    },
  };
  const context = {
    auth: compatAuth,
    currentAccessProfile: null,
    lastErrorMessage: "",
    initStore() {
      return true;
    },
    publishStatus() {},
    stopProjectsSubscription() {},
    window: {
      addEventListener() {},
      removeEventListener() {},
      setTimeout,
      clearTimeout,
      DLegalAuthClient: {
        subscribeAuthState(onUser) {
          modularCallback = onUser;
          return () => {};
        },
      },
    },
    Promise,
    Error,
    String,
  };
  vm.runInNewContext(compatAuthBridge, context);

  context.subscribeAuthState(user => deliveredUsers.push(user));
  modularCallback({ uid: "member-a", isAnonymous: false });
  await new Promise(resolve => setImmediate(resolve));
  modularCallback({ uid: "member-b", isAnonymous: false });
  resolveFirstUpdate();
  await new Promise(resolve => setImmediate(resolve));
  await new Promise(resolve => setImmediate(resolve));

  assert.deepEqual(updateOrder, ["member-a", "member-b"]);
  assert.equal(compatAuth.currentUser.uid, "member-b");
  assert.deepEqual(deliveredUsers.map(user => user.uid), ["member-b"]);
}

function testAppSessionSignalsAuthClientReadiness() {
  assert.match(
    appSessionEntrySource,
    /dispatchEvent\(new CustomEvent\('dlegal:auth-client-ready'\)\)/,
  );
}

function testSynchronousPermissionRenderingDoesNotStartFirebaseRequest() {
  const syncAccessState = sliceSource(
    internalDataSource,
    "function syncInternalDirectoryAccessState(",
    "function updateInternalDirectoryPermissions(",
  );
  assert.doesNotMatch(syncAccessState, /dLegalCloudStore\?\.getAccessProfile/);
  assert.match(syncAccessState, /dLegalProjectSync\?\.getState/);
}

function testIndustrialZoneCatalogDoesNotLoadBeforeAccessIsReady() {
  const autocompleteSetup = sliceSource(
    trackerSource,
    "function setupIndustrialZoneAutocomplete(",
    "function setupProjectIndustrialZoneAutocomplete(",
  );
  assert.doesNotMatch(autocompleteSetup, /void loadIndustrialZoneCatalog\(\);\s*\}/);
  assert.match(autocompleteSetup, /addEventListener\('focus'/);
}

async function run() {
  await testFirstActivationUsesTwoRpcCalls();
  await testTransientFailureKeepsSession();
  await testFatalFailureSignsOut();
  await testCompatHandoffReusesVerifiedToken();
  await testDeadlinesAndFatalClassification();
  testBusinessRpcErrorKeepsServerMessage();
  await testOnlySessionRpcGetsAbortSignal();
  await testAppCheckFailureStopsRpcWithoutSigningOut();
  await testAuthCallbackTimeoutCanRetry();
  await testAuthEmissionClearsInitialTimeoutWhileProfileLoads();
  await testConcurrentAccessProfileRequestsShareOneFirebaseLoad();
  await testConcurrentSharedResourceStartupCreatesOneListenerPerScope();
  await testSharedResourceSubscriptionsRecoverAndFollowAuthLifecycle();
  await testLateSharedResourceStartupCannotClearNewUserListeners();
  await testModularAuthIsCanonicalAndSynchronizesCompat();
  await testConfirmedModularSignOutPublishesOnlyNull();
  await testAuthClientWaitsUntilPersistenceIsReady();
  await testLateModularClientNeverFallsBackToCompatNull();
  await testQueuedUserThenSignOutEndsCompatSession();
  await testQueuedUserReplacementEndsWithLatestUser();
  testAppSessionSignalsAuthClientReadiness();
  testSynchronousPermissionRenderingDoesNotStartFirebaseRequest();
  testIndustrialZoneCatalogDoesNotLoadBeforeAccessIsReady();
  console.log("Auth login resilience runtime checks passed.");
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
