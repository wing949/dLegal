"use strict";

const assert = require("node:assert/strict");
const {
  hasPersistentDownloadToken,
  hasTrustedMetadata,
  isWorkItemObject,
  parseWorkItemObject,
  parseArguments,
  revokePersistentTokens,
} = require("./revoke-work-item-download-tokens");

function fakeFile(name, token = "", overrides = {}) {
  const parsed = parseWorkItemObject(name) || {};
  let metadata = {
    name,
    generation: "100",
    metageneration: "1",
    metadata: {
      projectId: parsed.projectId,
      projectMarkerId: parsed.projectId
        ? `active_${Buffer.from(parsed.projectId.normalize("NFC"), "utf8").toString("base64url")}`
        : undefined,
      workItemId: parsed.workItemId,
      recordType: parsed.recordType,
      recordId: parsed.recordId,
      fileId: parsed.fileId,
      uploaderUid: "editor-1",
      classification: "internal",
      firebaseStorageDownloadTokens: token || undefined,
      ...(overrides.customMetadata || {}),
    },
  };
  let setCalls = 0;
  return {
    name,
    get setCalls() {
      return setCalls;
    },
    async getMetadata() {
      return [structuredClone(metadata)];
    },
    async setMetadata(patch, preconditions) {
      setCalls += 1;
      assert.deepEqual(preconditions, {
        ifGenerationMatch: 100,
        ifMetagenerationMatch: 1,
      });
      if (overrides.race) {
        const error = new Error("precondition failed");
        error.code = 412;
        throw error;
      }
      const next = { ...(metadata.metadata || {}), ...(patch.metadata || {}) };
      for (const [key, value] of Object.entries(next)) {
        if (value === null || value === undefined) delete next[key];
      }
      metadata = { ...metadata, metadata: next };
      return [structuredClone(metadata)];
    },
  };
}

function fakeBucket(files, options = {}) {
  const pages = options.pages || [files];
  let page = 0;
  return {
    name: options.name || "dlegal-7678-c7a28.firebasestorage.app",
    async getFiles(request) {
      const current = pages[page] || [];
      page += 1;
      return [current, page < pages.length ? { pageToken: `page-${page}` } : null];
    },
  };
}

async function run() {
  const projectId = String(process.env.FIREBASE_PROJECT_ID || "dlegal-7678-c7a28");
  const bucketName = `${projectId}.firebasestorage.app`;
  assert.equal(parseArguments(["--dry-run"]).apply, false);
  assert.throws(() => parseArguments(["--apply"]), /--confirm-project/);
  assert.throws(
    () => parseArguments(["--apply", "--confirm-project", projectId]),
    /--confirm-bucket/,
  );
  assert.equal(parseArguments([
    "--apply", "--confirm-project", projectId, "--confirm-bucket", bucketName,
  ]).apply, true);
  assert.throws(() => parseArguments([
    "--apply", "--confirm-project", projectId,
    "--bucket", "other.example", "--confirm-bucket", bucketName,
  ]), /--confirm-bucket other\.example/);
  assert.equal(isWorkItemObject(
    "private/projects/project-1/work-items/work-1/revision/revision-1/file-1",
  ), true);
  assert.equal(isWorkItemObject("private/projects/project-1/rendering.png"), false);
  assert.equal(isWorkItemObject(
    "private/projects//work-items/work-1/revision/revision-1/file-1",
  ), false);
  assert.equal(hasPersistentDownloadToken({
    metadata: { firebaseStorageDownloadTokens: "legacy-token" },
  }), true);
  assert.equal(hasTrustedMetadata((await fakeFile(
    "private/projects/project-1/work-items/work-1/revision/revision-1/file-1",
  ).getMetadata())[0], {
    projectId: "project-1",
    workItemId: "work-1",
    recordType: "revision",
    recordId: "revision-1",
    fileId: "file-1",
  }), true);

  const tokenized = fakeFile(
    "private/projects/project-1/work-items/work-1/revision/revision-1/file-1",
    "legacy-token",
  );
  const clean = fakeFile(
    "private/projects/project-1/work-items/work-1/document/document-1/file-2",
  );
  const unrelated = fakeFile("private/projects/project-1/rendering.png", "rendering-token");

  const dryRun = await revokePersistentTokens(
    { apply: false, bucketName },
    { bucket: fakeBucket([], { pages: [[tokenized], [clean, unrelated]] }) },
  );
  assert.deepEqual({
    scanned: dryRun.scanned,
    workItemObjects: dryRun.workItemObjects,
    tokenized: dryRun.tokenized,
    revoked: dryRun.revoked,
  }, { scanned: 3, workItemObjects: 2, tokenized: 1, revoked: 0 });

  const apply = await revokePersistentTokens(
    { apply: true, bucketName },
    { bucket: fakeBucket([tokenized, clean, unrelated]) },
  );
  assert.equal(apply.revoked, 1);
  assert.equal(hasPersistentDownloadToken((await tokenized.getMetadata())[0]), false);

  const secondApply = await revokePersistentTokens(
    { apply: true, bucketName },
    { bucket: fakeBucket([tokenized]) },
  );
  assert.equal(secondApply.revoked, 0);
  assert.equal(secondApply.verifiedWithoutToken, 1);

  const unsafe = fakeFile(
    "private/projects/project-1/work-items/work-1/revision/revision-1/file-unsafe",
    "legacy-token",
    { customMetadata: { projectId: "project-khac" } },
  );
  const unsafeReport = await revokePersistentTokens(
    { apply: true, bucketName },
    { bucket: fakeBucket([unsafe]) },
  );
  assert.equal(unsafeReport.unsafeMetadata, 1);
  assert.equal(unsafeReport.revoked, 0);
  assert.equal(unsafe.setCalls, 0);

  const raced = fakeFile(
    "private/projects/project-1/work-items/work-1/revision/revision-1/file-race",
    "legacy-token",
    { race: true },
  );
  await assert.rejects(
    revokePersistentTokens(
      { apply: true, bucketName },
      { bucket: fakeBucket([raced]) },
    ),
    /Không thể thu hồi toàn bộ/,
  );
  await assert.rejects(
    revokePersistentTokens(
      { apply: false, bucketName },
      { bucket: fakeBucket([], { name: "other.example" }) },
    ),
    /không khớp bucket đã xác nhận/,
  );

  console.log("Work-item download token revocation checks passed.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
