"use strict";

const assert = require("node:assert/strict");
const {
  DEFAULT_ACTOR_UID,
  MIGRATION_REASON,
  argumentsFrom,
  migrationPlan,
  migrate,
} = require("./migrate-admin-check-in-any-policy");
const { DEFAULT_ROLE_PERMISSIONS, PERMISSIONS } = require("../functions/src/permissions");

class FakeDb {
  constructor(value) {
    this.value = value;
  }

  collection() {
    return { doc: () => ({ get: async () => this.snapshot() }) };
  }

  snapshot() {
    return {
      exists: Boolean(this.value),
      data: () => this.value,
    };
  }

  async runTransaction(callback) {
    await callback({
      get: async () => this.snapshot(),
      set: (_ref, value) => { this.value = value; },
    });
  }
}

async function run() {
  assert.deepEqual(argumentsFrom([]), {
    apply: false,
    projectId: "",
    actorUid: DEFAULT_ACTOR_UID,
    firebaseCliAuth: false,
  });
  assert.equal(argumentsFrom(["--apply"]).apply, true);
  assert.equal(argumentsFrom(["--dry-run", "--firebase-cli-auth"]).firebaseCliAuth, true);

  const customAdmin = {
    schemaVersion: 1,
    role: "admin",
    permissions: DEFAULT_ROLE_PERMISSIONS.admin.filter(item => item !== PERMISSIONS.WORK_ITEM_CHECK_IN_ANY),
    revision: 6,
    updatedAt: { previous: true },
    updatedBy: "owner-1",
    reason: "Chính sách vận hành riêng.",
  };
  assert.equal(migrationPlan(customAdmin).state, "candidate");
  assert.equal(migrationPlan({ ...customAdmin, permissions: [PERMISSIONS.WORKSPACE_ACCESS] }).state, "without-check-in");
  assert.equal(migrationPlan({ ...customAdmin, permissions: [...customAdmin.permissions, PERMISSIONS.WORK_ITEM_CHECK_IN_ANY] }).state, "already-migrated");

  const db = new FakeDb(customAdmin);
  const dryRun = await migrate({ apply: false, actorUid: DEFAULT_ACTOR_UID }, { db, now: { now: true } });
  assert.equal(dryRun.state, "candidate");
  assert.equal(dryRun.updated, false);
  assert.equal(db.value.revision, 6, "Dry-run không được ghi policy.");

  const applied = await migrate({ apply: true, actorUid: DEFAULT_ACTOR_UID }, { db, now: { now: true } });
  assert.equal(applied.updated, true);
  assert.equal(db.value.revision, 7);
  assert.ok(db.value.permissions.includes(PERMISSIONS.WORK_ITEM_CHECK_IN_ANY));
  assert.equal(db.value.updatedBy, DEFAULT_ACTOR_UID);
  assert.equal(db.value.reason, MIGRATION_REASON);

  const repeated = await migrate({ apply: true, actorUid: DEFAULT_ACTOR_UID }, { db, now: { now: true } });
  assert.equal(repeated.state, "already-migrated");
  assert.equal(repeated.updated, false, "Migration phải idempotent.");
  console.log("Admin check-in-any policy migration tests passed.");
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
