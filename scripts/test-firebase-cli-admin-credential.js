"use strict";

const assert = require("node:assert/strict");
const path = require("node:path");
const {
  resolveFirebaseToolsRoot,
  tokenLifetimeSeconds,
} = require("./firebase-cli-admin-credential");

assert.equal(
  resolveFirebaseToolsRoot({ firebaseToolsRoot: path.join("C:", "tools", "firebase-tools") }),
  path.join("C:", "tools", "firebase-tools"),
);
assert.equal(tokenLifetimeSeconds({ expires_in: 3600 }), 3600);
assert.equal(tokenLifetimeSeconds({ expires_in: 1 }), 60);
assert.equal(tokenLifetimeSeconds({ expires_at: Date.now() + 10 * 60 * 1000 }) >= 590, true);
assert.equal(tokenLifetimeSeconds({}), 3000);

console.log("Firebase CLI credential adapter checks passed.");
