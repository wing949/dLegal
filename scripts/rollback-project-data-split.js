"use strict";

// Restore the exact app_state snapshot captured by migrate-project-data-split.
// v2 documents are intentionally not deleted; leaving them in place makes a
// subsequent migration retry idempotent and does not alter the legacy reader.
const { applicationDefault, cert, getApps, initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { Firestore } = require("@google-cloud/firestore");
const { createFirebaseCliGoogleCredentials } = require("./firebase-cli-admin-credential");
const { APP_STATE_PATH, MIGRATION_BACKUP_COLLECTION } = require("../functions/src/project-data-split");

function optionsFrom(argv) {
  const options = { apply: false, revision: null, projectId: process.env.FIREBASE_PROJECT_ID || "dlegal-7678-c7a28", firebaseCliAuth: false };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--apply") options.apply = true;
    else if (argument === "--dry-run") options.apply = false;
    else if (argument === "--source-revision") options.revision = Number(argv[++index]);
    else if (argument === "--project-id") options.projectId = String(argv[++index] || "").trim();
    else if (argument === "--firebase-cli-auth") options.firebaseCliAuth = true;
    else throw new Error(`Tham số không được hỗ trợ: ${argument}`);
  }
  if (!Number.isSafeInteger(options.revision) || options.revision < 0) throw new Error("Cần --source-revision hợp lệ.");
  return options;
}

function dbFor(options) {
  if (options.firebaseCliAuth) return new Firestore({ projectId: options.projectId, credentials: createFirebaseCliGoogleCredentials(), preferRest: true });
  if (process.env.FIRESTORE_EMULATOR_HOST) return getFirestore();
  if (getApps().length) return getFirestore(getApps()[0]);
  const raw = String(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "").trim();
  const account = raw ? JSON.parse(raw) : null;
  return getFirestore(initializeApp({ projectId: options.projectId, credential: account ? cert(account) : applicationDefault() }));
}

async function run(argv = process.argv.slice(2)) {
  const options = optionsFrom(argv);
  const db = dbFor(options);
  const backup = await db.doc(`${MIGRATION_BACKUP_COLLECTION}/${options.revision}`).get();
  if (!backup.exists || !backup.data()?.state) throw new Error("Không tìm thấy snapshot rollback cho source revision.");
  const state = backup.data().state;
  const report = { dryRun: !options.apply, sourceRevision: options.revision, projectCount: Array.isArray(state.projects) ? state.projects.length : 0 };
  if (options.apply) {
    await db.doc(APP_STATE_PATH).set(state, { merge: false });
    report.restored = true;
  } else {
    console.log("DRY-RUN: không ghi Firestore. Dùng --apply sau khi đã kiểm tra snapshot.");
  }
  console.log(JSON.stringify(report, null, 2));
  return report;
}

if (require.main === module) run().catch(error => { console.error(error); process.exitCode = 1; });
module.exports = { optionsFrom, run };
