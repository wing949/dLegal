"use strict";

const { COLLECTIONS } = require("./constants");
const { fail } = require("./errors");
const { PERMISSIONS, assertPermission, hasPermission } = require("./permissions");
const Template = require("../../assets/js/schedule-template");

const TEMPLATE_ID = Template.TEMPLATE_ID;
const MAX_REVISION = 1000000;

function asPlainTemplate(value) {
  try {
    const template = Template.validateScheduleTemplate(value);
    return JSON.parse(JSON.stringify(template));
  } catch (error) {
    if (error?.name === "ScheduleTemplateError" || error?.code === "SCHEDULE_DEPENDENCY_CYCLE") {
      fail("invalid-argument", error.message || "Mẫu tiến độ không hợp lệ.", {
        templateCode: error.code || "SCHEDULE_TEMPLATE_INVALID",
        ...(error.details && typeof error.details === "object" ? error.details : {}),
      });
    }
    throw error;
  }
}

function normalizeExpectedRevision(value) {
  if (!Number.isInteger(value) || value < 0 || value > MAX_REVISION) {
    fail("invalid-argument", "Revision mẫu tiến độ không hợp lệ.");
  }
  return value;
}

function normalizeReason(value) {
  const reason = String(value || "").trim();
  if (reason.length < 5 || reason.length > 500) {
    fail("invalid-argument", "Lý do cập nhật mẫu tiến độ phải từ 5 đến 500 ký tự.");
  }
  return reason;
}

function templateRef(db) {
  return db.collection(COLLECTIONS.scheduleTemplates).doc(TEMPLATE_ID);
}

function revisionRef(db, revision) {
  return templateRef(db).collection("revisions").doc(String(revision));
}

function roadmapRef(db) {
  return db.collection(COLLECTIONS.governanceSettings).doc("roadmap");
}

function roadmapRevision(data) {
  return data && Number.isInteger(data.revision) && data.revision >= 0 && data.revision <= MAX_REVISION
    ? data.revision
    : 0;
}

function currentRevision(data) {
  return data && Number.isInteger(data.revision) && data.revision >= 0 && data.revision <= MAX_REVISION
    ? data.revision
    : 0;
}

function makeStoredTemplate(template, revision, actor, reason, now, linkedRoadmapRevision) {
  return {
    ...asPlainTemplate({ ...template, revision }),
    revision,
    roadmapRevision: roadmapRevision({ revision: linkedRoadmapRevision }),
    updatedAt: now,
    updatedBy: actor.uid,
    reason,
  };
}

function publicTemplate(data, currentRoadmapRevision = null) {
  const template = asPlainTemplate(data);
  const linkedRoadmapRevision = Number.isInteger(data?.roadmapRevision)
    ? data.roadmapRevision
    : currentRoadmapRevision;
  return {
    ...template,
    revision: currentRevision(data),
    updatedAt: data?.updatedAt || null,
    updatedBy: String(data?.updatedBy || ""),
    reason: String(data?.reason || ""),
    roadmapRevision: Number.isInteger(linkedRoadmapRevision) ? linkedRoadmapRevision : null,
    roadmapCurrentRevision: Number.isInteger(currentRoadmapRevision) ? currentRoadmapRevision : null,
  };
}

function publicRevisionSummary(data) {
  return {
    revision: currentRevision(data),
    reason: String(data?.reason || ""),
    updatedAt: data?.updatedAt || null,
    updatedBy: String(data?.updatedBy || ""),
    roadmapRevision: Number.isInteger(data?.roadmapRevision) ? data.roadmapRevision : null,
  };
}

function assertTemplateViewer(actor) {
  if (
    !hasPermission(actor, PERMISSIONS.PROJECT_CREATE) &&
    !hasPermission(actor, PERMISSIONS.SCHEDULE_MANAGE) &&
    !hasPermission(actor, PERMISSIONS.SCHEDULE_TEMPLATE_MANAGE)
  ) {
    fail("permission-denied", "Bạn không có quyền xem mẫu tiến độ.");
  }
}

async function getDefaultScheduleTemplate({ db, actor }) {
  assertTemplateViewer(actor);
  const [snapshot, roadmapSnapshot] = await Promise.all([
    templateRef(db).get(),
    roadmapRef(db).get(),
  ]);
  const currentRoadmapRevision = roadmapRevision(roadmapSnapshot.data());
  if (!snapshot.exists) return publicTemplate(Template.createDefaultScheduleTemplate(), currentRoadmapRevision);
  return publicTemplate(snapshot.data(), currentRoadmapRevision);
}

async function listDefaultScheduleTemplateRevisions({ db, actor }) {
  assertPermission(actor, PERMISSIONS.SCHEDULE_TEMPLATE_MANAGE, "Bạn không có quyền quản lý revision mẫu tiến độ.");
  const snapshots = await templateRef(db).collection("revisions").get();
  return snapshots.docs
    .map(snapshot => publicRevisionSummary(snapshot.data()))
    .filter(item => item.revision > 0)
    .sort((left, right) => right.revision - left.revision);
}

async function getDefaultScheduleTemplateRevision({ db, actor, revision }) {
  assertPermission(actor, PERMISSIONS.SCHEDULE_TEMPLATE_MANAGE, "Bạn không có quyền quản lý revision mẫu tiến độ.");
  const normalizedRevision = normalizeExpectedRevision(revision);
  if (normalizedRevision < 1) fail("invalid-argument", "Revision mẫu tiến độ phải lớn hơn 0.");
  const [snapshot, roadmapSnapshot] = await Promise.all([
    revisionRef(db, normalizedRevision).get(),
    roadmapRef(db).get(),
  ]);
  if (!snapshot.exists) fail("not-found", "Không tìm thấy revision mẫu tiến độ.");
  return publicTemplate(snapshot.data(), roadmapRevision(roadmapSnapshot.data()));
}

async function deleteDefaultScheduleTemplateRevision({ db, actor, revision }) {
  assertPermission(actor, PERMISSIONS.SCHEDULE_TEMPLATE_MANAGE, "Bạn không có quyền quản lý revision mẫu tiến độ.");
  const normalizedRevision = normalizeExpectedRevision(revision);
  if (normalizedRevision < 1) fail("invalid-argument", "Revision mẫu tiến độ phải lớn hơn 0.");
  const ref = templateRef(db);
  const revisionDocument = revisionRef(db, normalizedRevision);
  await db.runTransaction(async transaction => {
    const [currentSnapshot, revisionSnapshot] = await Promise.all([
      transaction.get(ref),
      transaction.get(revisionDocument),
    ]);
    if (!revisionSnapshot.exists) fail("not-found", "Không tìm thấy revision mẫu tiến độ.");
    if (currentRevision(currentSnapshot.data()) === normalizedRevision) {
      fail("failed-precondition", "Không thể xóa revision mẫu đang được áp dụng.");
    }
    transaction.delete(revisionDocument);
  });
  return { revision: normalizedRevision };
}

async function saveDefaultScheduleTemplate({ db, actor, template, expectedRevision, reason, now = new Date() }) {
  assertPermission(actor, PERMISSIONS.SCHEDULE_TEMPLATE_MANAGE, "Bạn không có quyền cập nhật mẫu tiến độ.");
  const expected = normalizeExpectedRevision(expectedRevision);
  const normalizedReason = normalizeReason(reason);
  const candidate = asPlainTemplate(template);
  let saved;
  await db.runTransaction(async transaction => {
    const ref = templateRef(db);
    const [snapshot, roadmapSnapshot] = await Promise.all([
      transaction.get(ref),
      transaction.get(roadmapRef(db)),
    ]);
    const actualRevision = snapshot.exists ? currentRevision(snapshot.data()) : 0;
    if (actualRevision !== expected) {
      fail("failed-precondition", "Mẫu tiến độ đã được cập nhật ở phiên khác.", {
        expectedRevision: expected,
        actualRevision,
      });
    }
    const nextRevisionRef = revisionRef(db, actualRevision + 1);
    const revisionSnapshot = await transaction.get(nextRevisionRef);
    if (revisionSnapshot.exists) {
      fail("already-exists", "Snapshot revision mẫu tiến độ đã tồn tại và không thể ghi đè.", {
        revision: actualRevision + 1,
      });
    }
    saved = makeStoredTemplate(
      candidate,
      actualRevision + 1,
      actor,
      normalizedReason,
      now,
      roadmapRevision(roadmapSnapshot.data()),
    );
    transaction.set(ref, saved, { merge: false });
    // Snapshot revision is append-only. A damaged primary document must never
    // silently overwrite the existing audit history for the same revision.
    transaction.create(nextRevisionRef, saved);
  });
  return publicTemplate(saved, saved.roadmapRevision);
}

module.exports = {
  TEMPLATE_ID,
  deleteDefaultScheduleTemplateRevision,
  getDefaultScheduleTemplate,
  getDefaultScheduleTemplateRevision,
  listDefaultScheduleTemplateRevisions,
  saveDefaultScheduleTemplate,
};
