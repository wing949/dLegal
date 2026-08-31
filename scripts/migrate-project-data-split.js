"use strict";

// Idempotent schema-v2 migration.  It is intentionally dry-run by default;
// --apply is an explicit operator action and must never be used against
// Production before dual-write verification has passed.
const { applicationDefault, cert, getApps, initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { Firestore } = require("@google-cloud/firestore");
const { createFirebaseCliGoogleCredentials } = require("./firebase-cli-admin-credential");
const { migrateAppState } = require("../functions/src/project-data-split");

function optionsFrom(argv) {
  const options = { apply: false, projectId: process.env.FIREBASE_PROJECT_ID || "dlegal-7678-c7a28", firebaseCliAuth: false };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--apply") options.apply = true;
    else if (argument === "--dry-run") options.apply = false;
    else if (argument === "--project-id") options.projectId = String(argv[++index] || "").trim();
    else if (argument === "--firebase-cli-auth") options.firebaseCliAuth = true;
    else throw new Error(`Tham số không được hỗ trợ: ${argument}`);
  }
  return options;
}

function serviceAccount() {
  const raw = String(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "").trim();
  if (!raw) return null;
  try { return JSON.parse(raw); } catch (_error) { throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON không hợp lệ."); }
}

function adminDb(projectId) {
  if (process.env.FIRESTORE_EMULATOR_HOST) return getFirestore();
  if (getApps().length) return getFirestore(getApps()[0]);
  const account = serviceAccount();
  const app = initializeApp({ projectId, credential: account ? cert(account) : applicationDefault() });
  return getFirestore(app);
}

async function run(argv = process.argv.slice(2)) {
  const options = optionsFrom(argv);
  const db = options.firebaseCliAuth
    ? new Firestore({ projectId: options.projectId, credentials: createFirebaseCliGoogleCredentials(), preferRest: true })
    : adminDb(options.projectId);
  const report = await migrateAppState({ db, dryRun: !options.apply });
  console.log(JSON.stringify(report, null, 2));
  if (!options.apply) console.log("DRY-RUN: không ghi Firestore. Dùng --apply chỉ sau khi đã duyệt báo cáo.");
  return report;
}

if (require.main === module) run().catch(error => { console.error(error); process.exitCode = 1; });

module.exports = { optionsFrom, run };
