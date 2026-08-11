"use strict";

const { COLLECTIONS } = require("../functions/src/constants");
const { PERMISSIONS, isCanonicalPolicy } = require("../functions/src/permissions");

const MIGRATION_REASON = "Bổ sung quyền check-in thay cho Admin khi phát hành Moderator.";
const DEFAULT_ACTOR_UID = "migration-moderator-check-in-any-v1";

function runtimeModule(name) {
  try {
    return require(name);
  } catch (error) {
    if (error?.code !== "MODULE_NOT_FOUND") throw error;
    return require(`../functions/node_modules/${name}`);
  }
}

function firebaseRuntime() {
  return {
    app: runtimeModule("firebase-admin/app"),
    firestore: runtimeModule("firebase-admin/firestore"),
    Firestore: runtimeModule("@google-cloud/firestore").Firestore,
    createFirebaseCliGoogleCredentials: require("./firebase-cli-admin-credential")
      .createFirebaseCliGoogleCredentials,
  };
}

function argumentsFrom(argv) {
  const options = {
    apply: false,
    projectId: "",
    actorUid: DEFAULT_ACTOR_UID,
    firebaseCliAuth: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--apply") options.apply = true;
    else if (argument === "--dry-run") options.apply = false;
    else if (argument === "--project-id") options.projectId = String(argv[index += 1] || "").trim();
    else if (argument === "--actor-uid") options.actorUid = String(argv[index += 1] || "").trim();
    else if (argument === "--firebase-cli-auth") options.firebaseCliAuth = true;
    else throw new Error(`Tham số không được hỗ trợ: ${argument}`);
  }
  if (!/^[A-Za-z0-9._:@~-]{1,128}$/.test(options.actorUid)) {
    throw new Error("--actor-uid không hợp lệ.");
  }
  return options;
}

function readServiceAccount(rawValue = process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
  const raw = String(rawValue || "").trim();
  if (!raw) return null;
  let value;
  try {
    value = JSON.parse(raw);
  } catch (_error) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON không phải JSON hợp lệ.");
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON phải là một JSON object.");
  }
  return value;
}

function initializeAdmin(projectId) {
  const { applicationDefault, cert, getApps, initializeApp } = firebaseRuntime().app;
  if (getApps().length) return getApps()[0];
  const serviceAccount = readServiceAccount();
  const options = {};
  if (projectId) options.projectId = projectId;
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    if (!options.projectId && typeof serviceAccount?.project_id === "string") {
      options.projectId = serviceAccount.project_id;
    }
    options.credential = serviceAccount ? cert(serviceAccount) : applicationDefault();
  }
  return initializeApp(options);
}

function migrationPlan(data) {
  if (!data) return { state: "missing", update: null };
  if (!isCanonicalPolicy(data, "admin")) return { state: "invalid-policy", update: null };
  if (!data.permissions.includes(PERMISSIONS.WORK_ITEM_CHECK_IN)) {
    return { state: "without-check-in", update: null };
  }
  if (data.permissions.includes(PERMISSIONS.WORK_ITEM_CHECK_IN_ANY)) {
    return { state: "already-migrated", update: null };
  }
  return {
    state: "candidate",
    update: {
      ...data,
      permissions: [...data.permissions, PERMISSIONS.WORK_ITEM_CHECK_IN_ANY],
      revision: data.revision + 1,
    },
  };
}

function migrationUpdate(data, { actorUid, now }) {
  const plan = migrationPlan(data);
  if (!plan.update) return plan;
  return {
    ...plan,
    update: {
      ...plan.update,
      updatedAt: now,
      updatedBy: actorUid,
      reason: MIGRATION_REASON,
    },
  };
}

function databaseFor(options) {
  const runtime = firebaseRuntime();
  if (options.firebaseCliAuth) {
    return new runtime.Firestore({
      projectId: options.projectId,
      credentials: runtime.createFirebaseCliGoogleCredentials(),
      preferRest: true,
    });
  }
  return runtime.firestore.getFirestore(initializeAdmin(options.projectId));
}

async function migrate(options, dependencies = {}) {
  const db = dependencies.db || databaseFor(options);
  const now = dependencies.now || firebaseRuntime().firestore.Timestamp.now();
  const ref = db.collection(COLLECTIONS.rolePolicies).doc("admin");
  const snapshot = await ref.get();
  const plan = migrationPlan(snapshot.exists ? snapshot.data() : null);
  const summary = {
    mode: options.apply ? "apply" : "dry-run",
    state: plan.state,
    updated: false,
    revision: plan.update?.revision || (snapshot.exists ? Number(snapshot.data()?.revision || 0) : 0),
  };
  if (!options.apply || plan.state !== "candidate") return summary;

  let committedPlan = null;
  await db.runTransaction(async transaction => {
    const current = await transaction.get(ref);
    const currentPlan = migrationUpdate(
      current.exists ? current.data() : null,
      { actorUid: options.actorUid, now },
    );
    if (currentPlan.state !== "candidate") {
      throw new Error(`Policy Admin đã thay đổi trong lúc migration: ${currentPlan.state}.`);
    }
    transaction.set(ref, currentPlan.update, { merge: false });
    committedPlan = currentPlan;
  });
  summary.updated = true;
  summary.revision = committedPlan.update.revision;
  return summary;
}

async function main() {
  const options = argumentsFrom(process.argv.slice(2));
  const summary = await migrate(options);
  console.log(JSON.stringify(summary, null, 2));
  if (!options.apply) {
    console.log("Dry-run hoàn tất. Dùng --apply để ghi policy Admin sau khi kiểm tra báo cáo.");
  }
}

if (require.main === module) {
  main().catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = {
  DEFAULT_ACTOR_UID,
  MIGRATION_REASON,
  argumentsFrom,
  migrationPlan,
  migrationUpdate,
  migrate,
  readServiceAccount,
};
