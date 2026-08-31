"use strict";

// Read-only dual-read verifier.  It never writes either schema.
const { applicationDefault, cert, getApps, initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { Firestore } = require("@google-cloud/firestore");
const { createFirebaseCliGoogleCredentials } = require("./firebase-cli-admin-credential");
const { readProjectIndex, projectIdentity, projectDocumentPath, projectSubcollectionPath, canonicalLifecycleStatus } = require("../functions/src/project-data-split");

function optionsFrom(argv) {
  const options = { projectId: process.env.FIREBASE_PROJECT_ID || "dlegal-7678-c7a28", firebaseCliAuth: false };
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === "--project-id") options.projectId = String(argv[++index] || "").trim();
    else if (argv[index] === "--firebase-cli-auth") options.firebaseCliAuth = true;
    else throw new Error(`Tham số không được hỗ trợ: ${argv[index]}`);
  }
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

async function rows(ref) {
  const snapshot = await ref.get();
  return snapshot.docs || [];
}

async function verify(options = optionsFrom(process.argv.slice(2))) {
  const db = dbFor(options);
  const index = await readProjectIndex(db);
  const mismatches = [];
  const projects = index.projects || [];
  for (const entry of projects) {
    const projectId = String(entry.code || entry.id || "").trim();
    const detail = await db.doc(projectDocumentPath(projectId)).get();
    if (!detail.exists) {
      mismatches.push({ projectId, field: "project", legacy: "present", split: "missing" });
      continue;
    }
    const split = detail.data() || {};
    if (canonicalLifecycleStatus(entry) !== canonicalLifecycleStatus(split)) {
      mismatches.push({ projectId, field: "lifecycleStatus", legacy: canonicalLifecycleStatus(entry), split: canonicalLifecycleStatus(split) });
    }
    const legacyItems = await rows(db.collection("dlegal_project_work_items").where("projectId", "==", projectId));
    const splitItems = await rows(db.collection(projectSubcollectionPath(projectId, "workItems")));
    if (legacyItems.length !== splitItems.length) mismatches.push({ projectId, field: "workItems.count", legacy: legacyItems.length, split: splitItems.length });
    const legacySchedule = await db.collection("dlegal_project_schedules").doc(`active_${Buffer.from(projectId, "utf8").toString("base64url")}`).get();
    const splitSchedule = await db.doc(`${projectSubcollectionPath(projectId, "schedules")}/current`).get();
    if (legacySchedule.exists && splitSchedule.exists && Number(legacySchedule.data()?.scheduleRevision || legacySchedule.data()?.revision || 0) !== Number(splitSchedule.data()?.scheduleRevision || splitSchedule.data()?.revision || 0)) {
      mismatches.push({ projectId, field: "schedule.revision", legacy: legacySchedule.data()?.scheduleRevision || legacySchedule.data()?.revision || 0, split: splitSchedule.data()?.scheduleRevision || splitSchedule.data()?.revision || 0 });
    }
  }
  return { schemaVersion: 2, sourceRevision: index.revision, projectCount: projects.length, mismatchCount: mismatches.length, mismatches };
}

if (require.main === module) verify().then(report => console.log(JSON.stringify(report, null, 2))).catch(error => { console.error(error); process.exitCode = 1; });
module.exports = { optionsFrom, verify };
