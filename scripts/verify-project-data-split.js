"use strict";

// Read-only dual-read verifier.  It never writes either schema.
const { applicationDefault, cert, getApps, initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { Firestore } = require("@google-cloud/firestore");
const { createFirebaseCliGoogleCredentials } = require("./firebase-cli-admin-credential");
const {
  readProjectIndex,
  projectIdentity,
  projectDocumentPath,
  projectSubcollectionPath,
  canonicalLifecycleStatus,
  splitProjectAggregate,
  legacyProjectRows,
  mergeProjectWorkItems,
  MIGRATION_BACKUP_COLLECTION,
} = require("../functions/src/project-data-split");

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
  const index = await readProjectIndex(db, { includeSource: true });
  const mismatches = [];
  const projects = index.projects || [];
  const inlineSourceProjects = Array.isArray(index.sourceProjects) ? index.sourceProjects : [];
  const backupSnapshot = inlineSourceProjects.length || index.sourceRevision === undefined
    ? null
    : await db.doc(`${MIGRATION_BACKUP_COLLECTION}/${Number(index.sourceRevision)}`).get();
  const sourceProjects = inlineSourceProjects.length
    ? inlineSourceProjects
    : (backupSnapshot?.exists && Array.isArray(backupSnapshot.data()?.state?.projects)
      ? backupSnapshot.data().state.projects : []);

  for (const entry of projects) {
    const projectId = String(entry.id || entry.code || "").trim();
    const detail = await db.doc(projectDocumentPath(projectId)).get();
    if (!detail.exists) {
      mismatches.push({ projectId, field: "project", legacy: "present", split: "missing" });
      continue;
    }
    const split = detail.data() || {};
    if (canonicalLifecycleStatus(entry) !== canonicalLifecycleStatus(split)) {
      mismatches.push({ projectId, field: "lifecycleStatus", legacy: canonicalLifecycleStatus(entry), split: canonicalLifecycleStatus(split) });
    }
    const sourceProject = sourceProjects.find(project => (
      String(project?.id ?? "").trim() === projectId
      || String(project?.code || "").trim() === String(entry.code || projectId).trim()
    )) || entry;
    const sourceSplit = splitProjectAggregate(sourceProject);
    const legacy = await legacyProjectRows(db, sourceProject);
    const expectedItems = mergeProjectWorkItems(sourceProject, legacy.workItems).items;
    const splitItems = await rows(db.collection(projectSubcollectionPath(projectId, "workItems")));
    if (expectedItems.length !== splitItems.length) mismatches.push({ projectId, field: "workItems.count", expected: expectedItems.length, split: splitItems.length });
    const splitSchedule = await db.doc(`${projectSubcollectionPath(projectId, "schedules")}/current`).get();
    const expectedSchedule = legacy.schedule || sourceSplit.schedule;
    if (expectedSchedule && splitSchedule.exists && Number(expectedSchedule.scheduleRevision || expectedSchedule.revision || 0) !== Number(splitSchedule.data()?.scheduleRevision || splitSchedule.data()?.revision || 0)) {
      mismatches.push({ projectId, field: "schedule.revision", expected: expectedSchedule.scheduleRevision || expectedSchedule.revision || 0, split: splitSchedule.data()?.scheduleRevision || splitSchedule.data()?.revision || 0 });
    }
  }
  return { schemaVersion: 2, sourceRevision: index.revision, projectCount: projects.length, mismatchCount: mismatches.length, mismatches };
}

if (require.main === module) verify().then(report => console.log(JSON.stringify(report, null, 2))).catch(error => { console.error(error); process.exitCode = 1; });
module.exports = { optionsFrom, verify };
