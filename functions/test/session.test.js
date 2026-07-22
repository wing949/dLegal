"use strict";

const assert = require("node:assert/strict");
const {
  ensureDlegalClaims,
  hasMatchingDlegalClaims,
} = require("../src/session");

const expectedEditorClaims = {
  dlegalWorkspaceMember: true,
  dlegalRole: "editor",
  dlegalStatus: "active",
};

function member(status = "active") {
  return { uid: "editor-1", role: "editor", status };
}

function fakeAuth(customClaims = {}) {
  const calls = [];
  return {
    calls,
    async getUser(uid) {
      calls.push({ method: "getUser", uid });
      return { uid, customClaims: { ...customClaims } };
    },
    async setCustomUserClaims(uid, claims) {
      calls.push({ method: "setCustomUserClaims", uid, claims: { ...claims } });
    },
  };
}

async function run() {
  assert.equal(hasMatchingDlegalClaims(expectedEditorClaims, "editor", "active"), true);
  assert.equal(hasMatchingDlegalClaims({ ...expectedEditorClaims, dlegalRiskEditor: true }, "editor", "active"), false);

  const fastPathAuth = fakeAuth();
  assert.deepEqual(
    await ensureDlegalClaims(fastPathAuth, member(), expectedEditorClaims),
    { claimsUpdated: false, refreshTokenRequired: false },
  );
  assert.deepEqual(fastPathAuth.calls, []);

  const persistedClaimsAuth = fakeAuth({
    ...expectedEditorClaims,
    unrelatedClaim: "preserved",
  });
  assert.deepEqual(
    await ensureDlegalClaims(persistedClaimsAuth, member(), {}),
    { claimsUpdated: false, refreshTokenRequired: true },
  );
  assert.deepEqual(persistedClaimsAuth.calls.map((call) => call.method), ["getUser"]);

  const staleClaimsAuth = fakeAuth({
    dlegalWorkspaceMember: true,
    dlegalRole: "viewer",
    dlegalStatus: "active",
    dlegalRiskEditor: true,
    dlegalFutureFlag: "preserved",
    unrelatedClaim: "preserved",
  });
  assert.deepEqual(
    await ensureDlegalClaims(staleClaimsAuth, member(), {}),
    { claimsUpdated: true, refreshTokenRequired: true },
  );
  assert.deepEqual(staleClaimsAuth.calls.map((call) => call.method), [
    "getUser",
    "setCustomUserClaims",
  ]);
  assert.deepEqual(staleClaimsAuth.calls[1].claims, {
    ...expectedEditorClaims,
    dlegalFutureFlag: "preserved",
    unrelatedClaim: "preserved",
  });

  const pendingAuth = fakeAuth();
  assert.deepEqual(
    await ensureDlegalClaims(pendingAuth, member("pending"), {}),
    { claimsUpdated: false, refreshTokenRequired: false },
  );
  assert.deepEqual(pendingAuth.calls, []);

  console.log("Session claim synchronization checks passed.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
