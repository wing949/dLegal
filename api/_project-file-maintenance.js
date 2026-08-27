"use strict";

const crypto = require("node:crypto");
const { FieldPath, Timestamp } = require("firebase-admin/firestore");
const {
  projectMarkerIdForProject,
  tombstoneIdForProject,
} = require("../functions/src/deleted-projects");

const WORK_ITEM_COLLECTION = "dlegal_project_work_items";
const ACCEPTANCE_RESULT_COLLECTION = "dlegal_project_acceptance_results";
const FINDING_COLLECTION = "dlegal_file_integrity_findings";
const STATE_COLLECTION = "dlegal_maintenance_state";
const STATE_DOCUMENT = "project_file_integrity";
const AUDIT_COLLECTION = "dlegal_access_audit";
const DELETED_PROJECTS_COLLECTION = "dlegal_deleted_projects";
const PERMANENT_DELETION_RECEIPTS_COLLECTION = "dlegal_project_deletion_receipts";
const STORAGE_PREFIX = "private/projects/";
const RECORD_GROUPS = Object.freeze(["revisions", "documents"]);
const ORPHAN_MIN_AGE_MS = 72 * 60 * 60 * 1000;
const FINDING_TTL_MS = 90 * 24 * 60 * 60 * 1000;
const AUDIT_TTL_MS = 365 * 24 * 60 * 60 * 1000;
const DEFAULT_BATCH_SIZE = 50;
const MAX_BATCH_SIZE = 200;
const DEFAULT_CONCURRENCY = 4;
const MAX_CONCURRENCY = 10;

function boundedInteger(value, fallback, minimum, maximum) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) return fallback;
  return Math.max(minimum, Math.min(maximum, parsed));
}

function asMillis(value) {
  if (value && typeof value.toMillis === "function") return value.toMillis();
  const parsed = Date.parse(String(value || ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizedErrorCode(error) {
  const value = String(error?.code || error?.name || "unknown");
  return /^[A-Za-z0-9_./-]{1,100}$/.test(value) ? value : "unknown";
}

function isNotFoundError(error) {
  const code = normalizedErrorCode(error).toLowerCase();
  return code === "404" || code === "enoent" || code.includes("not-found") || code.includes("not_found");
}

async function mapLimit(values, limit, worker) {
  const items = Array.from(values || []);
  if (!items.length) return [];
  const results = new Array(items.length);
  let nextIndex = 0;
  async function consume() {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      results[index] = await worker(items[index], index);
    }
  }
  const workerCount = Math.min(boundedInteger(limit, DEFAULT_CONCURRENCY, 1, MAX_CONCURRENCY), items.length);
  await Promise.all(Array.from({ length: workerCount }, consume));
  return results;
}

function recordTypeForGroup(group) {
  return group === "revisions" ? "revision" : "document";
}

function nextRecordGroup(group) {
  return group === "revisions" ? "documents" : "revisions";
}

function parseWorkItemStoragePath(storagePath) {
  const normalized = String(storagePath || "");
  const segments = normalized.split("/");
  if (
    segments.length !== 8 ||
    segments[0] !== "private" ||
    segments[1] !== "projects" ||
    segments[3] !== "work-items" ||
    !["revision", "document"].includes(segments[5]) ||
    segments.some((segment) => !segment)
  ) {
    return null;
  }
  const [, , projectId, , workItemId, recordType, recordId, fileId] = segments;
  if ([projectId, workItemId, recordId, fileId].some((value) => value.length > 360)) return null;
  return {
    storagePath: normalized,
    projectId,
    workItemId,
    recordType,
    recordGroup: recordType === "revision" ? "revisions" : "documents",
    recordId,
    fileId,
  };
}

function parseAcceptanceResultStoragePath(storagePath) {
  const normalized = String(storagePath || "");
  const segments = normalized.split("/");
  if (
    segments.length !== 6 ||
    segments[0] !== "private" ||
    segments[1] !== "projects" ||
    segments[3] !== "acceptance-results" ||
    segments.some(segment => !segment)
  ) return null;
  const [, , projectId, , itemId, fileId] = segments;
  if ([projectId, itemId, fileId].some(value => value.length > 360)) return null;
  return {
    storagePath: normalized,
    projectId,
    itemId,
    fileId,
    recordType: "acceptance-result",
  };
}

function expectedStoragePath(record, recordType, recordId, fileId) {
  return [
    "private",
    "projects",
    String(record?.projectId || ""),
    "work-items",
    String(record?.workItemId || ""),
    recordType,
    String(recordId || ""),
    String(fileId || ""),
  ].join("/");
}

function findingId(kind, storagePath, recordPath = "") {
  return crypto
    .createHash("sha256")
    .update(`${kind}\u001f${storagePath}\u001f${recordPath}`, "utf8")
    .digest("hex")
    .slice(0, 48);
}

function createFinding({
  kind,
  direction,
  storagePath = "",
  recordPath = "",
  projectId = "",
  workItemId = "",
  recordType = "",
  recordId = "",
  fileId = "",
  status = "open",
  details = {},
}) {
  return {
    id: findingId(kind, storagePath, recordPath),
    kind,
    direction,
    storagePath: String(storagePath).slice(0, 1024),
    recordPath: String(recordPath).slice(0, 1024),
    projectId: String(projectId).slice(0, 120),
    workItemId: String(workItemId).slice(0, 360),
    recordType: String(recordType).slice(0, 20),
    recordId: String(recordId).slice(0, 360),
    fileId: String(fileId).slice(0, 360),
    status,
    details,
  };
}

async function writeFinding(db, finding, nowMs) {
  const ref = db.collection(FINDING_COLLECTION).doc(finding.id);
  const projectId = String(finding?.projectId || "").trim().normalize("NFC");
  let deletionId = "";
  try {
    if (projectId) deletionId = tombstoneIdForProject(projectId);
  } catch (_error) {
    deletionId = "";
  }
  const buildValue = existing => ({
    schemaVersion: 1,
    ...finding,
    firstDetectedAt: existing.exists && existing.data()?.firstDetectedAt
      ? existing.data().firstDetectedAt
      : Timestamp.fromMillis(nowMs),
    lastDetectedAt: Timestamp.fromMillis(nowMs),
    expiresAt: Timestamp.fromMillis(nowMs + FINDING_TTL_MS),
  });
  if (!deletionId || typeof db?.runTransaction !== "function") {
    const existing = await ref.get();
    await ref.set(buildValue(existing), { merge: false });
    return true;
  }
  const tombstoneRef = db.collection(DELETED_PROJECTS_COLLECTION).doc(deletionId);
  const receiptRef = db.collection(PERMANENT_DELETION_RECEIPTS_COLLECTION).doc(deletionId);
  return db.runTransaction(async transaction => {
    const [existing, tombstone, receipt] = await Promise.all([
      transaction.get(ref),
      transaction.get(tombstoneRef),
      transaction.get(receiptRef),
    ]);
    if (tombstone.exists || receipt.exists) return false;
    transaction.set(ref, buildValue(existing), { merge: false });
    return true;
  });
}

function descriptorMetadataMismatches(descriptor, metadata, context) {
  const custom = metadata?.metadata && typeof metadata.metadata === "object"
    ? metadata.metadata
    : {};
  const expected = {
    projectId: context.projectId,
    projectMarkerId: projectMarkerIdForProject(context.projectId),
    workItemId: context.workItemId,
    recordType: context.recordType,
    recordId: context.recordId,
    fileId: String(descriptor?.id || ""),
    originalName: String(descriptor?.name || ""),
    uploaderUid: String(descriptor?.uploaderUid || ""),
  };
  const mismatches = [];
  if (Number(metadata?.size) !== Number(descriptor?.size)) mismatches.push("size");
  if (String(metadata?.contentType || "") !== String(descriptor?.contentType || "")) mismatches.push("contentType");
  for (const [key, value] of Object.entries(expected)) {
    if (String(custom[key] || "") !== String(value || "")) mismatches.push(`metadata.${key}`);
  }
  if (!["internal", "restricted"].includes(String(custom.classification || ""))) {
    mismatches.push("metadata.classification");
  }
  if (String(custom.finalized || "") !== "true") mismatches.push("metadata.finalized");
  if (String(custom.firebaseStorageDownloadTokens || "").trim()) {
    mismatches.push("metadata.firebaseStorageDownloadTokens");
  }
  if (descriptor?.generation && String(metadata?.generation || "") !== String(descriptor.generation)) {
    mismatches.push("generation");
  }
  if (descriptor?.md5Hash && String(metadata?.md5Hash || "") !== String(descriptor.md5Hash)) {
    mismatches.push("md5Hash");
  }
  return mismatches;
}

async function inspectDescriptor({ bucket, snapshot, recordType, descriptor, apply = false }) {
  const record = snapshot.data() || {};
  const recordPath = String(snapshot.ref?.path || "");
  const recordId = String(snapshot.id || record.id || "");
  const fileId = String(descriptor?.id || "");
  const storagePath = String(descriptor?.storagePath || "");
  const context = {
    projectId: String(record.projectId || ""),
    workItemId: String(record.workItemId || ""),
    recordType,
    recordId,
  };
  const expectedPath = expectedStoragePath(record, recordType, recordId, fileId);
  const findingBase = {
    direction: "firestore_to_storage",
    storagePath: storagePath || expectedPath,
    recordPath,
    ...context,
    fileId,
  };
  if (!fileId || storagePath !== expectedPath) {
    return {
      healthy: false,
      finding: createFinding({
        ...findingBase,
        kind: "descriptor_path_mismatch",
        details: { expectedPath },
      }),
    };
  }

  try {
    const file = bucket.file(storagePath);
    let [metadata] = await file.getMetadata();
    let mismatches = descriptorMetadataMismatches(descriptor, metadata, context);
    const tokenMismatch = mismatches.includes("metadata.firebaseStorageDownloadTokens");
    const onlyFinalizationMismatches = mismatches.every(field => (
      field === "metadata.finalized" || field === "metadata.firebaseStorageDownloadTokens"
    ));
    if (apply && tokenMismatch && onlyFinalizationMismatches) {
      const generation = Number(metadata?.generation);
      const metageneration = Number(metadata?.metageneration);
      if (
        Number.isSafeInteger(generation) && generation > 0 &&
        Number.isSafeInteger(metageneration) && metageneration > 0
      ) {
        await file.setMetadata({
          metadata: {
            ...(metadata.metadata || {}),
            firebaseStorageDownloadTokens: null,
            finalized: "true",
          },
        }, {
          ifGenerationMatch: generation,
          ifMetagenerationMatch: metageneration,
        });
        [metadata] = await file.getMetadata();
        mismatches = descriptorMetadataMismatches(descriptor, metadata, context);
        if (!mismatches.length) {
          return {
            healthy: true,
            remediated: true,
            finding: createFinding({
              ...findingBase,
              kind: "persistent_download_token_revoked",
              status: "resolved",
            }),
          };
        }
      }
    }
    if (mismatches.length) {
      return {
        healthy: false,
        finding: createFinding({
          ...findingBase,
          kind: "descriptor_metadata_mismatch",
          details: { fields: mismatches.slice(0, 20) },
        }),
      };
    }
    return { healthy: true, finding: null };
  } catch (error) {
    return {
      healthy: false,
      finding: createFinding({
        ...findingBase,
        kind: isNotFoundError(error) ? "descriptor_object_missing" : "storage_metadata_error",
        details: isNotFoundError(error) ? {} : { errorCode: normalizedErrorCode(error) },
      }),
    };
  }
}

async function scanFirestoreDescriptors({ db, bucket, state, batchSize, concurrency, nowMs, apply = false }) {
  const group = RECORD_GROUPS.includes(state?.firestoreGroup) ? state.firestoreGroup : RECORD_GROUPS[0];
  const cursorPath = String(state?.firestoreCursorPath || "");
  let query = db.collectionGroup(group).orderBy(FieldPath.documentId());
  if (cursorPath) query = query.startAfter(db.doc(cursorPath));
  const snapshot = await query.limit(batchSize).get();
  const documents = Array.from(snapshot.docs || []);
  const jobs = [];
  const earlyFindings = [];
  const recordType = recordTypeForGroup(group);

  for (const documentSnapshot of documents) {
    const data = documentSnapshot.data() || {};
    if (!Array.isArray(data.files)) {
      earlyFindings.push(createFinding({
        kind: "record_files_invalid",
        direction: "firestore_to_storage",
        recordPath: String(documentSnapshot.ref?.path || ""),
        projectId: data.projectId,
        workItemId: data.workItemId,
        recordType,
        recordId: documentSnapshot.id,
      }));
      continue;
    }
    for (const descriptor of data.files.slice(0, 20)) {
      jobs.push({ snapshot: documentSnapshot, recordType, descriptor });
    }
  }

  const inspections = await mapLimit(jobs, concurrency, (job) => inspectDescriptor({ bucket, apply, ...job }));
  const findings = [
    ...earlyFindings,
    ...inspections.map((result) => result.finding).filter(Boolean),
  ];
  await mapLimit(findings, concurrency, (finding) => writeFinding(db, finding, nowMs));

  const hasFullBatch = documents.length === batchSize;
  return {
    recordsScanned: documents.length,
    descriptorsChecked: jobs.length,
    healthy: inspections.filter((result) => result.healthy).length,
    remediated: inspections.filter((result) => result.remediated).length,
    findings: findings.length,
    errors: inspections.filter((result) => result.finding?.kind === "storage_metadata_error").length,
    nextGroup: hasFullBatch ? group : nextRecordGroup(group),
    nextCursorPath: hasFullBatch && documents.length
      ? String(documents[documents.length - 1].ref?.path || "")
      : "",
  };
}

function metadataMatchesStoragePath(metadata, parsed) {
  const custom = metadata?.metadata && typeof metadata.metadata === "object" ? metadata.metadata : {};
  let expectedMarkerId = "";
  try {
    expectedMarkerId = projectMarkerIdForProject(parsed.projectId);
  } catch (_error) {
    return false;
  }
  return (
    String(custom.projectId || "") === parsed.projectId &&
    String(custom.projectMarkerId || "") === expectedMarkerId &&
    String(custom.workItemId || "") === parsed.workItemId &&
    String(custom.recordType || "") === parsed.recordType &&
    String(custom.recordId || "") === parsed.recordId &&
    String(custom.fileId || "") === parsed.fileId &&
    Boolean(String(custom.uploaderUid || "")) &&
    ["internal", "restricted"].includes(String(custom.classification || ""))
  );
}

function metadataMatchesAcceptanceResultPath(metadata, parsed) {
  const custom = metadata?.metadata && typeof metadata.metadata === "object" ? metadata.metadata : {};
  let expectedMarkerId = "";
  try {
    expectedMarkerId = projectMarkerIdForProject(parsed.projectId);
  } catch (_error) {
    return false;
  }
  return (
    String(custom.projectid || custom.projectId || "") === parsed.projectId &&
    String(custom.projectmarkerid || custom.projectMarkerId || "") === expectedMarkerId &&
    String(custom.acceptanceitemid || custom.acceptanceItemId || "") === parsed.itemId &&
    String(custom.fileid || custom.fileId || "") === parsed.fileId &&
    Boolean(String(custom.uploaderuid || custom.uploaderUid || "")) &&
    String(custom.classification || "") === "internal"
  );
}

function recordContainsStoragePath(record, storagePath, fileId) {
  return Array.isArray(record?.files) && record.files.some((descriptor) => (
    String(descriptor?.id || "") === fileId &&
    String(descriptor?.storagePath || "") === storagePath
  ));
}

async function inspectStorageObject({ db, file, nowMs, apply }) {
  const storagePath = String(file?.name || "");
  const parsed = parseWorkItemStoragePath(storagePath) || parseAcceptanceResultStoragePath(storagePath);
  if (!parsed) return { ignored: true, referenced: false, young: false, finding: null, deleted: false, error: false };

  let metadata;
  try {
    [metadata] = await file.getMetadata();
  } catch (error) {
    if (isNotFoundError(error)) {
      return { ignored: true, referenced: false, young: false, finding: null, deleted: false, error: false };
    }
    return {
      ignored: false,
      referenced: false,
      young: false,
      deleted: false,
      error: true,
      finding: createFinding({
        ...parsed,
        kind: "storage_metadata_error",
        direction: "storage_to_firestore",
        details: { errorCode: normalizedErrorCode(error) },
      }),
    };
  }

  const isAcceptanceResult = parsed.recordType === "acceptance-result";
  const logicalAcceptanceItemId = parsed.itemId?.endsWith("-original")
    ? `${parsed.itemId.slice(0, -9)}-initial`
    : parsed.itemId;
  const recordPath = isAcceptanceResult
    ? `${ACCEPTANCE_RESULT_COLLECTION}/${encodeURIComponent(parsed.projectId)}__${logicalAcceptanceItemId}`
    : `${WORK_ITEM_COLLECTION}/${parsed.workItemId}/${parsed.recordGroup}/${parsed.recordId}`;
  const legacyRecordPath = isAcceptanceResult && parsed.itemId?.endsWith("-original")
    ? `${ACCEPTANCE_RESULT_COLLECTION}/${encodeURIComponent(parsed.projectId)}__${parsed.itemId}`
    : "";
  let recordSnapshots;
  try {
    recordSnapshots = [];
    recordSnapshots.push(await db.doc(recordPath).get());
    if (legacyRecordPath && legacyRecordPath !== recordPath) recordSnapshots.push(await db.doc(legacyRecordPath).get());
  } catch (error) {
    return {
      ignored: false,
      referenced: false,
      young: false,
      deleted: false,
      error: true,
      finding: createFinding({
        ...parsed,
        recordPath,
        kind: "firestore_record_check_error",
        direction: "storage_to_firestore",
        details: { errorCode: normalizedErrorCode(error) },
      }),
    };
  }

  if (
    recordSnapshots.some(snapshot => snapshot.exists && recordContainsStoragePath(snapshot.data(), storagePath, parsed.fileId))
  ) {
    return { ignored: false, referenced: true, young: false, finding: null, deleted: false, error: false };
  }
  if (recordSnapshots.some(snapshot => snapshot.exists && !Array.isArray(snapshot.data()?.files))) {
    return {
      ignored: false,
      referenced: false,
      young: false,
      deleted: false,
      error: true,
      finding: createFinding({
        ...parsed,
        recordPath,
        kind: "record_files_invalid",
        direction: "storage_to_firestore",
      }),
    };
  }

  const createdAtMs = asMillis(metadata?.timeCreated);
  const isOldEnough = createdAtMs > 0 && nowMs - createdAtMs >= ORPHAN_MIN_AGE_MS;
  if (!isOldEnough) {
    return { ignored: false, referenced: false, young: true, finding: null, deleted: false, error: false };
  }

  const safeMetadata = isAcceptanceResult
    ? metadataMatchesAcceptanceResultPath(metadata, parsed)
    : metadataMatchesStoragePath(metadata, parsed);
  const generation = Number(metadata?.generation);
  const hasSafeGeneration = Number.isSafeInteger(generation) && generation > 0;
  let deleted = false;
  let deleteErrorCode = "";
  if (apply && safeMetadata && hasSafeGeneration) {
    try {
      await file.delete({ ifGenerationMatch: generation });
      deleted = true;
    } catch (error) {
      deleteErrorCode = normalizedErrorCode(error);
    }
  }

  const kind = !safeMetadata
    ? "orphan_metadata_unsafe"
    : apply && !hasSafeGeneration
      ? "orphan_generation_unsafe"
      : deleteErrorCode
        ? "orphan_delete_failed"
        : "orphan_storage_object";
  const finding = createFinding({
    ...parsed,
    recordPath,
    kind,
    direction: "storage_to_firestore",
    status: deleted ? "deleted" : "open",
    details: {
      ageHours: Math.floor((nowMs - createdAtMs) / (60 * 60 * 1000)),
      eligibleForDeletion: safeMetadata && hasSafeGeneration,
      applied: apply,
      ...(deleteErrorCode ? { errorCode: deleteErrorCode } : {}),
    },
  });
  return {
    ignored: false,
    referenced: false,
    young: false,
    finding,
    deleted,
    error: Boolean(deleteErrorCode),
  };
}

async function scanStorageObjects({ db, bucket, state, batchSize, concurrency, nowMs, apply }) {
  const pageToken = String(state?.storagePageToken || "");
  const options = {
    prefix: STORAGE_PREFIX,
    maxResults: batchSize,
    autoPaginate: false,
    ...(pageToken ? { pageToken } : {}),
  };
  const response = await bucket.getFiles(options);
  const files = Array.from(response?.[0] || []);
  const nextQuery = response?.[1] || {};
  const apiResponse = response?.[2] || {};
  const nextPageToken = String(nextQuery.pageToken || apiResponse.nextPageToken || "");
  const inspections = await mapLimit(files, concurrency, (file) => inspectStorageObject({
    db,
    file,
    nowMs,
    apply,
  }));
  const findings = inspections.map((result) => result.finding).filter(Boolean);
  await mapLimit(findings, concurrency, (finding) => writeFinding(db, finding, nowMs));
  return {
    objectsScanned: files.length,
    referenced: inspections.filter((result) => result.referenced).length,
    youngDrafts: inspections.filter((result) => result.young).length,
    ignored: inspections.filter((result) => result.ignored).length,
    findings: findings.length,
    deleted: inspections.filter((result) => result.deleted).length,
    errors: inspections.filter((result) => result.error).length,
    nextPageToken,
  };
}

async function writeRunAudit(db, { nowMs, apply, outcome, firestore, storage, errorCode = "" }) {
  await db.collection(AUDIT_COLLECTION).add({
    schemaVersion: 1,
    actorUid: "system:vercel-cron",
    actorEmail: null,
    actorRole: "system",
    action: "project_files.maintenance",
    targetUid: null,
    targetEmail: null,
    metadata: {
      mode: apply ? "apply" : "report-only",
      outcome,
      firestoreRecords: Number(firestore?.recordsScanned || 0),
      descriptorsChecked: Number(firestore?.descriptorsChecked || 0),
      tokensRevoked: Number(firestore?.remediated || 0),
      storageObjects: Number(storage?.objectsScanned || 0),
      findings: Number(firestore?.findings || 0) + Number(storage?.findings || 0),
      deletedObjects: Number(storage?.deleted || 0),
      errors: Number(firestore?.errors || 0) + Number(storage?.errors || 0),
      ...(errorCode ? { errorCode } : {}),
    },
    createdAt: Timestamp.fromMillis(nowMs),
    expiresAt: Timestamp.fromMillis(nowMs + AUDIT_TTL_MS),
  });
}

function publicSummary({ apply, firestore, storage, durationMs }) {
  return {
    ok: true,
    mode: apply ? "apply" : "report-only",
    firestore: {
      recordsScanned: firestore.recordsScanned,
      descriptorsChecked: firestore.descriptorsChecked,
      healthy: firestore.healthy,
      tokensRevoked: firestore.remediated,
      findings: firestore.findings,
      errors: firestore.errors,
    },
    storage: {
      objectsScanned: storage.objectsScanned,
      referenced: storage.referenced,
      youngDrafts: storage.youngDrafts,
      ignored: storage.ignored,
      findings: storage.findings,
      deleted: storage.deleted,
      errors: storage.errors,
    },
    durationMs,
  };
}

async function runProjectFileMaintenance(options = {}) {
  const db = options.db;
  const bucket = options.bucket;
  if (!db || !bucket) throw new TypeError("Maintenance requires Firestore and Storage dependencies.");
  const startedAt = Date.now();
  const nowMs = Number.isFinite(options.nowMs) ? options.nowMs : startedAt;
  const apply = options.apply === true;
  const batchSize = boundedInteger(options.batchSize, DEFAULT_BATCH_SIZE, 1, MAX_BATCH_SIZE);
  const concurrency = boundedInteger(options.concurrency, DEFAULT_CONCURRENCY, 1, MAX_CONCURRENCY);
  const stateRef = db.collection(STATE_COLLECTION).doc(STATE_DOCUMENT);
  const stateSnapshot = await stateRef.get();
  const state = stateSnapshot.exists ? stateSnapshot.data() || {} : {};
  let firestore = null;
  let storage = null;

  try {
    firestore = await scanFirestoreDescriptors({
      db,
      bucket,
      state,
      batchSize,
      concurrency,
      nowMs,
      apply,
    });
    storage = await scanStorageObjects({
      db,
      bucket,
      state,
      batchSize,
      concurrency,
      nowMs,
      apply,
    });
    await stateRef.set({
      schemaVersion: 1,
      firestoreGroup: firestore.nextGroup,
      firestoreCursorPath: firestore.nextCursorPath,
      storagePageToken: storage.nextPageToken,
      lastRunAt: Timestamp.fromMillis(nowMs),
      lastMode: apply ? "apply" : "report-only",
      lastCounts: {
        firestoreRecords: firestore.recordsScanned,
        descriptorsChecked: firestore.descriptorsChecked,
        tokensRevoked: firestore.remediated,
        storageObjects: storage.objectsScanned,
        findings: firestore.findings + storage.findings,
        deletedObjects: storage.deleted,
        errors: firestore.errors + storage.errors,
      },
    }, { merge: true });
    await writeRunAudit(db, { nowMs, apply, outcome: "success", firestore, storage });
    return publicSummary({
      apply,
      firestore,
      storage,
      durationMs: Math.max(0, Date.now() - startedAt),
    });
  } catch (error) {
    await writeRunAudit(db, {
      nowMs,
      apply,
      outcome: "failed",
      firestore,
      storage,
      errorCode: normalizedErrorCode(error),
    }).catch(() => {});
    throw error;
  }
}

module.exports = {
  runProjectFileMaintenance,
  __test__: {
    AUDIT_COLLECTION,
    DEFAULT_BATCH_SIZE,
    DEFAULT_CONCURRENCY,
    FINDING_COLLECTION,
    MAX_BATCH_SIZE,
    MAX_CONCURRENCY,
    ORPHAN_MIN_AGE_MS,
    STATE_COLLECTION,
    STATE_DOCUMENT,
    descriptorMetadataMismatches,
    inspectDescriptor,
    inspectStorageObject,
    mapLimit,
    metadataMatchesStoragePath,
    parseAcceptanceResultStoragePath,
    parseWorkItemStoragePath,
    publicSummary,
    recordContainsStoragePath,
    scanFirestoreDescriptors,
    scanStorageObjects,
    writeFinding,
  },
};
