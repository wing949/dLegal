"use strict";

const assert = require("node:assert/strict");
const {
  disableFirebasePasswordPolicyEnforcement,
  summarizePolicy,
} = require("../src/firebase-password-policy");

async function run() {
  const requests = [];
  const result = await disableFirebasePasswordPolicyEnforcement({
    app: {
      options: {
        credential: {
          getAccessToken: async () => ({ access_token: "test-access-token" }),
        },
      },
    },
    projectId: "dlegal-7678-c7a28",
    fetchImpl: async (url, options) => {
      requests.push({ url, options });
      return {
        ok: true,
        status: 200,
        json: async () => ({
          passwordPolicyConfig: {
            enforcementState: "OFF",
            forceUpgradeOnSignin: false,
            constraints: { minLength: 8 },
          },
        }),
      };
    },
  });

  assert.deepEqual(result, {
    enforcementState: "OFF",
    forceUpgradeOnSignin: false,
    minLength: 8,
  });
  assert.equal(requests.length, 1);
  assert.equal(
    requests[0].url,
    "https://identitytoolkit.googleapis.com/admin/v2/projects/dlegal-7678-c7a28/config?updateMask=passwordPolicyConfig.passwordPolicyEnforcementState",
  );
  assert.equal(requests[0].options.method, "PATCH");
  assert.equal(requests[0].options.headers["X-Goog-User-Project"], "dlegal-7678-c7a28");
  assert.deepEqual(JSON.parse(requests[0].options.body), {
    passwordPolicyConfig: { passwordPolicyEnforcementState: "OFF" },
  });

  await assert.rejects(
    () => disableFirebasePasswordPolicyEnforcement({
      app: {
        options: {
          credential: { getAccessToken: async () => ({ access_token: "test-access-token" }) },
        },
      },
      projectId: "dlegal-7678-c7a28",
      fetchImpl: async () => ({
        ok: false,
        status: 403,
        json: async () => ({ error: { status: "PERMISSION_DENIED" } }),
      }),
    }),
    error => error.runtimeStage === "firebase-password-policy-update" &&
      error.upstreamHttpStatus === 403 && error.upstreamReason === "PERMISSION_DENIED",
  );

  assert.deepEqual(summarizePolicy({}), {
    enforcementState: "UNSPECIFIED",
    forceUpgradeOnSignin: false,
    minLength: null,
  });
  console.log("Firebase Password Policy checks passed.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
