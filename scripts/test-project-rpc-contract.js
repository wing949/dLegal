"use strict";

const assert = require("node:assert/strict");
const {
  ACTIONS,
  ACTION_DATA_FIELDS,
  createActionExecutor,
} = require("../api/auth-rpc").__test__;

const identity = {
  uid: "owner-1",
  token: { email_verified: true, auth_time: Math.floor(Date.now() / 1000) },
  callableRequest: { auth: { uid: "owner-1", token: { email: "owner@dacvn.com.vn" } } },
};

function dependencies(overrides = {}) {
  const calls = [];
  return {
    calls,
    executor: createActionExecutor({
      db: {},
      auth: {},
      bucket: { name: "bucket.example" },
      loadCaller: async (_db, _request, options) => {
        calls.push({ type: "loadCaller", options });
        return {
          uid: "owner-1",
          email: "owner@dacvn.com.vn",
          displayName: "Chủ tài khoản",
          role: "owner",
          status: "active",
        };
      },
      writeAudit: async (_db, _actor, action, _target, metadata) => {
        calls.push({ type: "audit", action, metadata });
      },
      saveProjects: async input => {
        calls.push({ type: "saveProjects", input });
        return { ok: true, revision: 8 };
      },
      deleteProjectWithHistory: async input => {
        calls.push({ type: "deleteProject", input });
        return { ok: true, projectId: "1", revision: 9 };
      },
      listDeletedProjects: async input => {
        calls.push({ type: "listDeleted", input });
        return { projects: [], nextCursor: null };
      },
      permanentlyDeleteProjects: async input => {
        calls.push({ type: "permanentDeleteProjects", input });
        return {
          ok: true,
          projectIds: input.projectIds,
          deletedProjects: input.projectIds.length,
          deletedDatabaseRoots: 5,
          deletedStorageFiles: 2,
        };
      },
      createWorkItemDownloadUrl: async input => {
        calls.push({ type: "sign", input });
        return {
          url: "https://storage.example/signed",
          fileName: "Tờ trình.pdf",
          expiresAt: "2026-07-22T10:02:00.000Z",
        };
      },
      finalizeWorkItemUpload: async input => {
        calls.push({ type: "finalizeUpload", input });
        return {
          ok: true,
          file: {
            id: input.input.fileId,
            recordId: input.input.recordId,
            storagePath: "private/projects/project-1/work-items/work-1/revision/rev-1/file-1",
          },
        };
      },
      saveWorkItemDocument: async input => {
        calls.push({ type: "saveDocument", input });
        return { ok: true, workItemId: "work-1", stateRevision: 3 };
      },
      saveWorkItemSchedulePlan: async input => {
        calls.push({ type: "saveWorkItemSchedulePlan", input });
        return {
          ok: true,
          projectId: "project-1",
          stepId: 2,
          scheduleRevision: 3,
          version: 2,
          planId: "plan-deadline-3",
          updatedWorkItems: [{ workItemId: "work-1" }],
          conflicts: [],
        };
      },
      ...overrides,
    }),
  };
}

async function run() {
  for (const action of [
    "saveProjects",
    "deleteProjectWithHistory",
    "listDeletedProjects",
    "permanentlyDeleteProjects",
    "finalizeWorkItemUpload",
    "getWorkItemDownloadUrl",
    "saveWorkItemDocument",
    "saveWorkItemSchedulePlan",
  ]) {
    assert.equal(ACTIONS.has(action), true, `Thiếu action ${action}`);
    assert.equal(Array.isArray(ACTION_DATA_FIELDS[action]), true, `Thiếu schema ${action}`);
  }

  const save = dependencies();
  assert.deepEqual(await save.executor("saveProjects", {
    projects: [{ id: 1, name: "Dự án" }],
    expectedRevision: 7,
  }, identity), { ok: true, revision: 8 });
  assert.equal(save.calls[0].type, "loadCaller");
  assert.deepEqual(save.calls[0].options, { recentAuth: false });
  assert.equal(save.calls[1].type, "saveProjects");
  assert.equal(save.calls[2].action, "project.aggregate_save");

  const deletion = dependencies();
  assert.deepEqual(await deletion.executor("deleteProjectWithHistory", {
    projectId: "1",
    expectedRevision: 8,
  }, identity), { ok: true, projectId: "1", revision: 9 });
  assert.deepEqual(
    deletion.calls[0].options,
    { recentAuth: false },
    "Xóa dự án dựa trên quyền project.delete, không buộc đăng nhập lại sau 10 phút",
  );
  assert.equal(deletion.calls[2].action, "project.delete");

  const history = dependencies();
  assert.deepEqual(await history.executor("listDeletedProjects", {
    pageSize: 25,
  }, identity), { projects: [], nextCursor: null });
  assert.deepEqual(history.calls[0].options, { recentAuth: false });

  const permanentDeletion = dependencies();
  const permanentlyDeleted = await permanentDeletion.executor("permanentlyDeleteProjects", {
    projectIds: ["1", "2"],
    confirmation: "XÓA VĨNH VIỄN",
  }, identity);
  assert.deepEqual(permanentlyDeleted.projectIds, ["1", "2"]);
  assert.deepEqual(
    permanentDeletion.calls[0].options,
    { manager: true, recentAuth: true },
    "Xóa vĩnh viễn phải yêu cầu Owner/Admin và phiên đăng nhập gần đây",
  );
  assert.equal(permanentDeletion.calls[1].type, "permanentDeleteProjects");
  assert.equal(permanentDeletion.calls[1].input.bucket.name, "bucket.example");
  assert.equal(permanentDeletion.calls[2].action, "project.permanent_delete");
  assert.equal(permanentDeletion.calls[2].metadata.projectCount, 2);

  const download = dependencies();
  const downloadInput = {
    workItemId: "work-1",
    recordType: "revision",
    recordId: "rev-1",
    fileId: "file-1",
  };
  const signed = await download.executor("getWorkItemDownloadUrl", downloadInput, identity);
  assert.equal(signed.url, "https://storage.example/signed");
  assert.equal(download.calls[0].type, "loadCaller", "Phải xác thực member active trước khi ký URL");
  assert.equal(download.calls[1].type, "sign");
  assert.equal(download.calls[1].input.actor.uid, "owner-1", "Lớp ký URL phải nhận actor đã xác thực.");
  assert.deepEqual(download.calls[1].input.input, downloadInput);
  assert.equal(download.calls[2].action, "project_file.download_url_issue");

  const upload = dependencies();
  const uploadInput = {
    ...downloadInput,
    name: "Tờ trình.pdf",
    contentType: "application/pdf",
    size: 1024,
    generation: "1789000000000001",
    md5Hash: "MDEyMzQ1Njc4OWFiY2RlZg==",
  };
  const finalized = await upload.executor("finalizeWorkItemUpload", uploadInput, identity);
  assert.equal(finalized.file.id, "file-1");
  assert.equal(upload.calls[0].type, "loadCaller");
  assert.equal(upload.calls[1].type, "finalizeUpload");
  assert.equal(upload.calls[1].input.bucket.name, "bucket.example");
  assert.equal(upload.calls[2].action, "project_file.upload_finalize");

  const document = dependencies();
  const documentResult = await document.executor("saveWorkItemDocument", {
    workItemId: "work-1",
    document: { id: "doc-1" },
    reopenForRevision: false,
    expectedStateRevision: 2,
  }, identity);
  assert.equal(documentResult.stateRevision, 3);
  assert.equal(document.calls[0].type, "loadCaller");
  assert.equal(document.calls[1].type, "saveDocument");
  assert.equal(document.calls[1].input.bucket.name, "bucket.example");
  assert.equal(document.calls[2].action, "project_work_item.document_save");

  const schedule = dependencies();
  const scheduleInput = {
    projectId: "project-1",
    expectedScheduleRevision: 2,
    reason: "Điều chỉnh deadline theo tiến độ thực tế.",
    stepId: 2,
    stepSchedule: {
      plannedStartDate: "2026-07-27",
      plannedDurationWorkingDays: 10,
      plannedDeadlineDate: "2026-08-07",
    },
    workItems: [{
      workItemId: "work-1",
      scheduleMode: "fixed",
      plannedStartDate: "2026-07-27",
      plannedDurationWorkingDays: 5,
      plannedDeadlineDate: "2026-07-31",
    }],
    acceptDeadlineConflicts: false,
  };
  const scheduleResult = await schedule.executor(
    "saveWorkItemSchedulePlan",
    scheduleInput,
    identity,
  );
  assert.equal(scheduleResult.scheduleRevision, 3);
  assert.deepEqual(schedule.calls[0].options, { recentAuth: false });
  assert.equal(schedule.calls[1].type, "saveWorkItemSchedulePlan");
  assert.equal(schedule.calls[1].input.projectId, "project-1");
  assert.deepEqual(schedule.calls[1].input.input, {
    expectedScheduleRevision: 2,
    reason: scheduleInput.reason,
    stepId: 2,
    stepSchedule: scheduleInput.stepSchedule,
    workItems: scheduleInput.workItems,
    acceptDeadlineConflicts: false,
  });
  assert.equal(schedule.calls[2].action, "project_work_item.schedule_save");
  assert.equal(schedule.calls[2].metadata.scheduleRevision, 3);

  let signedBeforeAuditFailure = false;
  const auditFailure = dependencies({
    createWorkItemDownloadUrl: async () => {
      signedBeforeAuditFailure = true;
      return {
        url: "https://storage.example/undelivered",
        expiresAt: "2026-07-22T10:02:00.000Z",
      };
    },
    writeAudit: async () => {
      throw new Error("audit unavailable");
    },
  });
  await assert.rejects(
    auditFailure.executor("getWorkItemDownloadUrl", downloadInput, identity),
    /audit unavailable/,
  );
  assert.equal(signedBeforeAuditFailure, true);

  let signerCalled = false;
  const suspended = dependencies({
    loadCaller: async () => {
      const error = new Error("Tài khoản đã bị khóa.");
      error.code = "permission-denied";
      throw error;
    },
    createWorkItemDownloadUrl: async () => {
      signerCalled = true;
      return {};
    },
  });
  await assert.rejects(
    suspended.executor("getWorkItemDownloadUrl", downloadInput, identity),
    /đã bị khóa/,
  );
  assert.equal(signerCalled, false, "Tài khoản bị khóa không được đi tới bước ký URL");

  console.log("Project RPC integration checks passed.");
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
