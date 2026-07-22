"use strict";

const assert = require("node:assert/strict");
const { configureTtl, fieldUrl, parseArguments } = require("./configure-firestore-ttl");

const options = parseArguments(["--dry-run", "--firebase-cli-auth"]);
assert.match(fieldUrl(options), /collectionGroups\/dlegal_file_integrity_findings\/fields\/expiresAt$/);
assert.throws(() => parseArguments(["--apply"]), /--confirm-project/);

function response(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async json() { return body; },
  };
}

(async () => {
  const dryRun = await configureTtl(options, {
    getAccessToken: async () => "short-lived-token",
    fetch: async () => response(404, {}),
  });
  assert.equal(dryRun.previousState, "DISABLED");
  assert.equal(dryRun.requested, false);

  const requests = [];
  const apply = await configureTtl(parseArguments([
    "--apply", "--confirm-project", "dlegal-7678-c7a28", "--firebase-cli-auth",
  ]), {
    getAccessToken: async () => "short-lived-token",
    fetch: async (url, init = {}) => {
      requests.push({ url, init });
      return requests.length === 1
        ? response(404, {})
        : response(200, { name: "operations/ttl-test" });
    },
  });
  assert.equal(apply.requested, true);
  assert.equal(requests[1].init.method, "PATCH");
  assert.equal(JSON.parse(requests[1].init.body).ttlConfig instanceof Object, true);

  const active = await configureTtl(options, {
    getAccessToken: async () => "short-lived-token",
    fetch: async () => response(200, { ttlConfig: { state: "ACTIVE" } }),
  });
  assert.equal(active.previousState, "ACTIVE");

  console.log("Firestore TTL configuration checks passed.");
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
