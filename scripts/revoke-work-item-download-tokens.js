"use strict";

const crypto = require("node:crypto");
const { getStorage } = require("firebase-admin/storage");
const { Storage } = require("@google-cloud/storage");
const { getAdminApp } = require("../api/_firebase-auth");
const { createFirebaseCliGoogleCredentials } = require("./firebase-cli-admin-credential");
const { projectMarkerIdForProject } = require("../functions/src/deleted-projects");

const WORK_ITEM_PREFIX = "private/projects/";

function parseArguments(argv) {
  const options = {
    apply: false,
    confirmProject: "",
    confirmBucket: "",
    bucketName: String(process.env.FIREBASE_STORAGE_BUCKET || "").trim(),
    firebaseCliAuth: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--apply") options.apply = true;
    else if (argument === "--dry-run") options.apply = false;
    else if (argument === "--confirm-project") {
      options.confirmProject = String(argv[index += 1] || "").trim();
    } else if (argument === "--bucket") {
      options.bucketName = String(argv[index += 1] || "").trim();
    } else if (argument === "--confirm-bucket") {
      options.confirmBucket = String(argv[index += 1] || "").trim();
    } else if (argument === "--firebase-cli-auth") {
      options.firebaseCliAuth = true;
    } else {
      throw new Error(`Tham số không được hỗ trợ: ${argument}`);
    }
  }
  const projectId = String(process.env.FIREBASE_PROJECT_ID || "dlegal-7678-c7a28").trim();
  const inferredBucket = `${projectId}.firebasestorage.app`;
  const selectedBucket = options.bucketName || inferredBucket;
  if (options.apply && options.confirmProject !== projectId) {
    throw new Error(`Apply yêu cầu --confirm-project ${projectId}.`);
  }
  if (options.apply && options.confirmBucket !== selectedBucket) {
    throw new Error(`Apply yêu cầu --confirm-bucket ${selectedBucket}.`);
  }
  if (!/^[a-z0-9][a-z0-9._-]{2,220}$/i.test(selectedBucket)) {
    throw new Error("Tên Storage bucket không hợp lệ.");
  }
  return { ...options, projectId, bucketName: selectedBucket };
}

function parseWorkItemObject(name) {
  const parts = String(name || "").split("/");
  const valid = parts[0] === "private" && parts[1] === "projects" &&
    parts[3] === "work-items" && parts.length === 8 &&
    ["revision", "document"].includes(parts[5]) &&
    parts.every(Boolean);
  if (!valid) return null;
  return {
    projectId: parts[2],
    workItemId: parts[4],
    recordType: parts[5],
    recordId: parts[6],
    fileId: parts[7],
  };
}

function isWorkItemObject(name) {
  return Boolean(parseWorkItemObject(name));
}

function hasPersistentDownloadToken(metadata) {
  return Boolean(String(metadata?.metadata?.firebaseStorageDownloadTokens || "").trim());
}

function hasTrustedMetadata(metadata, parsed) {
  const custom = metadata?.metadata && typeof metadata.metadata === "object"
    ? metadata.metadata
    : {};
  return String(custom.projectId || "") === parsed.projectId &&
    String(custom.projectMarkerId || "") === projectMarkerIdForProject(parsed.projectId) &&
    String(custom.workItemId || "") === parsed.workItemId &&
    String(custom.recordType || "") === parsed.recordType &&
    String(custom.recordId || "") === parsed.recordId &&
    String(custom.fileId || "") === parsed.fileId &&
    Boolean(String(custom.uploaderUid || "").trim()) &&
    ["internal", "restricted"].includes(String(custom.classification || ""));
}

function safeObjectReference(name) {
  return crypto.createHash("sha256").update(String(name || ""), "utf8").digest("hex").slice(0, 16);
}

async function mapConcurrent(items, concurrency, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  async function run() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await worker(items[index]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, run));
  return results;
}

async function revokePersistentTokens(options, dependencies = {}) {
  const bucket = dependencies.bucket;
  if (!bucket) throw new Error("Thiếu Storage bucket.");
  const summary = {
    mode: options.apply ? "apply" : "dry-run",
    bucket: String(bucket.name || options.bucketName || ""),
    scanned: 0,
    workItemObjects: 0,
    tokenized: 0,
    revoked: 0,
    verifiedWithoutToken: 0,
    unsafeMetadata: 0,
    errors: 0,
    errorSamples: [],
  };
  let pageToken;
  if (String(bucket.name || "") !== options.bucketName) {
    throw new Error("Storage bucket thực tế không khớp bucket đã xác nhận.");
  }
  do {
    const [files, nextQuery] = await bucket.getFiles({
      autoPaginate: false,
      maxResults: 500,
      pageToken,
      prefix: WORK_ITEM_PREFIX,
    });
    const results = await mapConcurrent(files, 5, async (file) => {
      summary.scanned += 1;
      const parsed = parseWorkItemObject(file.name);
      if (!parsed) return;
      summary.workItemObjects += 1;
      try {
        const [metadata] = await file.getMetadata();
        if (!hasPersistentDownloadToken(metadata)) {
          summary.verifiedWithoutToken += 1;
          return;
        }
        summary.tokenized += 1;
        const generation = Number(metadata?.generation);
        const metageneration = Number(metadata?.metageneration);
        if (
          !hasTrustedMetadata(metadata, parsed) ||
          !Number.isSafeInteger(generation) || generation <= 0 ||
          !Number.isSafeInteger(metageneration) || metageneration <= 0
        ) {
          summary.unsafeMetadata += 1;
          return;
        }
        if (!options.apply) return;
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
        const [verifiedMetadata] = await file.getMetadata();
        if (
          hasPersistentDownloadToken(verifiedMetadata) ||
          String(verifiedMetadata?.metadata?.finalized || "") !== "true"
        ) {
          throw new Error("Token vẫn tồn tại sau cập nhật metadata.");
        }
        summary.revoked += 1;
      } catch (error) {
        summary.errors += 1;
        if (summary.errorSamples.length < 10) {
          summary.errorSamples.push({
            objectRef: safeObjectReference(file.name),
            message: String(error?.message || "Không thể cập nhật metadata.").slice(0, 300),
          });
        }
      }
    });
    void results;
    pageToken = nextQuery?.pageToken || undefined;
  } while (pageToken);

  if (options.apply && summary.errors > 0) {
    const error = new Error("Không thể thu hồi toàn bộ download token cũ.");
    error.summary = summary;
    throw error;
  }
  return summary;
}

function getScriptBucket(options) {
  if (options.firebaseCliAuth) {
    const storage = new Storage({
      projectId: options.projectId,
      credentials: createFirebaseCliGoogleCredentials(),
    });
    return storage.bucket(options.bucketName);
  }
  return getStorage(getAdminApp()).bucket(options.bucketName);
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  const bucket = getScriptBucket(options);
  const summary = await revokePersistentTokens(options, { bucket });
  console.log(JSON.stringify(summary, null, 2));
  if (!options.apply) {
    console.log("Dry-run hoàn tất. Chỉ dùng --apply sau khi đã kiểm tra số lượng token cũ.");
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error?.summary ? JSON.stringify(error.summary, null, 2) : error);
    process.exitCode = 1;
  });
}

module.exports = {
  WORK_ITEM_PREFIX,
  hasPersistentDownloadToken,
  hasTrustedMetadata,
  isWorkItemObject,
  parseWorkItemObject,
  parseArguments,
  revokePersistentTokens,
};
