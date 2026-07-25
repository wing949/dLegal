"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  createOrganizationAttachmentDownloadUrl,
  expectedOrganizationStoragePath,
  finalizeOrganizationAttachment,
} = require("../src/organization-files");

const organizationId = "org_tu_van";
const fileId = "orgfile_profile";
const storagePath = expectedOrganizationStoragePath(organizationId, fileId);
const descriptor = {
  id: fileId,
  name: "Ho so nang luc.pdf",
  storagePath,
  contentType: "application/pdf",
  size: 1024,
  uploadedAt: "2026-07-25T04:00:00.000Z",
  uploaderUid: "editor-1",
  generation: "1789000000000001",
  md5Hash: "MDEyMzQ1Njc4OWFiY2RlZg==",
};

function makeBucket({ finalized = false } = {}) {
  const state = {
    name: storagePath,
    contentType: descriptor.contentType,
    size: String(descriptor.size),
    generation: descriptor.generation,
    metageneration: "3",
    md5Hash: descriptor.md5Hash,
    timeCreated: descriptor.uploadedAt,
    metadata: {
      organizationId,
      fileId,
      originalName: descriptor.name,
      uploaderUid: descriptor.uploaderUid,
      classification: "restricted",
      ...(finalized ? { finalized: "true" } : {}),
    },
  };
  const calls = { setMetadata: [] };
  return {
    state,
    calls,
    file(path) {
      assert.equal(path, storagePath);
      return {
        async exists() { return [true]; },
        async getMetadata() { return [{ ...state, metadata: { ...state.metadata } }]; },
        async setMetadata(payload) {
          calls.setMetadata.push(payload);
          state.metadata = { ...state.metadata, ...(payload.metadata || {}) };
        },
        async getSignedUrl() { return ["https://signed.example.test/profile.pdf"]; },
      };
    },
  };
}

test("hồ sơ năng lực chỉ chốt tệp cùng tổ chức và gỡ download token dài hạn", async () => {
  const bucket = makeBucket();
  const file = await finalizeOrganizationAttachment({
    bucket,
    organizationId,
    descriptor,
    actorUid: "editor-1",
  });
  assert.equal(file.storagePath, storagePath);
  assert.equal(bucket.calls.setMetadata.length, 1);
  assert.equal(bucket.state.metadata.finalized, "true");
  assert.equal(bucket.state.metadata.firebaseStorageDownloadTokens, null);
});

test("signed URL chỉ cấp cho attachment đã chốt trong organization", async () => {
  const bucket = makeBucket({ finalized: true });
  const db = {
    collection(name) {
      assert.equal(name, "dlegal_organizations");
      return {
        doc(id) {
          assert.equal(id, organizationId);
          return {
            async get() {
              return {
                exists: true,
                data: () => ({ id: organizationId, attachments: [descriptor] }),
              };
            },
          };
        },
      };
    },
  };
  const result = await createOrganizationAttachmentDownloadUrl({
    db,
    bucket,
    input: { organizationId, fileId },
    nowMs: Date.parse("2026-07-25T04:01:00.000Z"),
  });
  assert.equal(result.url, "https://signed.example.test/profile.pdf");
  assert.equal(result.fileName, descriptor.name);
  assert.equal(result.expiresAt, "2026-07-25T04:03:00.000Z");
});

test("khóa đường dẫn attachment giả mạo", async () => {
  await assert.rejects(
    finalizeOrganizationAttachment({
      bucket: makeBucket(),
      organizationId,
      descriptor: { ...descriptor, storagePath: "private/organizations/org_khac/profile/orgfile_profile" },
      actorUid: "editor-1",
    }),
    (error) => error.code === "failed-precondition",
  );
});
