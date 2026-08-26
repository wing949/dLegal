"use strict";

const { COLLECTIONS } = require("./constants");
const { fail } = require("./errors");
const { PERMISSIONS, assertPermission, hasPermission } = require("./permissions");
const { publicProjectWorkflowTemplate } = require("./governance");
const Template = require("../../assets/js/schedule-template");

const TEMPLATE_ID = Template.TEMPLATE_ID;
const MAX_REVISION = 1000000;
const MAX_REVISION_NAME_LENGTH = 120;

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

function normalizeRevisionName(value) {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") fail("invalid-argument", "Tên Revision mẫu tiến độ không hợp lệ.");
  const revisionName = value.trim().normalize("NFC");
  if (revisionName.length > MAX_REVISION_NAME_LENGTH || /[\u0000-\u001F\u007F]/.test(revisionName)) {
    fail("invalid-argument", `Tên Revision mẫu tiến độ không được vượt quá ${MAX_REVISION_NAME_LENGTH} ký tự.`);
  }
  return revisionName;
}

function roadmapRef(db) {
  return db.collection(COLLECTIONS.governanceSettings).doc("roadmap");
}

function roadmapRevisionRef(db, revision) {
  return roadmapRef(db).collection("revisions").doc(String(revision));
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

function activeRevision(data) {
  return data && Number.isInteger(data.activeRevision) && data.activeRevision >= 0 && data.activeRevision <= MAX_REVISION
    ? data.activeRevision
    : currentRevision(data);
}

function templateStateRevision(data) {
  return data && Number.isInteger(data.stateRevision) && data.stateRevision >= 0 && data.stateRevision <= MAX_REVISION
    ? data.stateRevision
    : currentRevision(data);
}

function effectiveRoadmapRevision(data, currentRoadmapRevision) {
  return Number.isInteger(data?.roadmapRevision) && data.roadmapRevision > 0
    ? data.roadmapRevision
    : currentRoadmapRevision;
}

function makeStoredTemplate(template, revision, stateRevision, actor, reason, revisionName, now, linkedRoadmapRevision) {
  return {
    ...asPlainTemplate({ ...template, revision }),
    revision,
    activeRevision: revision,
    stateRevision,
    roadmapRevision: roadmapRevision({ revision: linkedRoadmapRevision }),
    updatedAt: now,
    updatedBy: actor.uid,
    reason,
    revisionName,
  };
}

function publicTemplate(data, currentRoadmapRevision = null) {
  const template = asPlainTemplate(data);
  const linkedRoadmapRevision = effectiveRoadmapRevision(data, currentRoadmapRevision);
  return {
    ...template,
    revision: activeRevision(data),
    latestRevision: currentRevision(data),
    stateRevision: templateStateRevision(data),
    updatedAt: data?.updatedAt || null,
    updatedBy: String(data?.updatedBy || ""),
    reason: String(data?.reason || ""),
    revisionName: String(data?.revisionName || ""),
    roadmapRevision: Number.isInteger(linkedRoadmapRevision) ? linkedRoadmapRevision : null,
    roadmapCurrentRevision: Number.isInteger(currentRoadmapRevision) ? currentRoadmapRevision : null,
  };
}

function publicRevisionSummary(data) {
  return {
    revision: currentRevision(data),
    reason: String(data?.reason || ""),
    revisionName: String(data?.revisionName || ""),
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

async function publicTemplateWithRoadmap({ db, templateData, roadmapData }) {
  const currentRoadmapRevision = roadmapRevision(roadmapData);
  const linkedRoadmapRevision = effectiveRoadmapRevision(templateData, currentRoadmapRevision);
  let linkedRoadmapData = roadmapData;
  if (linkedRoadmapRevision !== currentRoadmapRevision) {
    const linkedRoadmapSnapshot = await roadmapRevisionRef(db, linkedRoadmapRevision).get();
    if (!linkedRoadmapSnapshot.exists) {
      fail("failed-precondition", "Revision Mẫu lộ trình của Mẫu tiến độ không còn tồn tại.", {
        roadmapRevision: linkedRoadmapRevision,
      });
    }
    linkedRoadmapData = linkedRoadmapSnapshot.data();
  }
  return {
    ...publicTemplate(templateData, currentRoadmapRevision),
    roadmapTemplate: publicProjectWorkflowTemplate(linkedRoadmapData),
  };
}

async function getDefaultScheduleTemplate({ db, actor }) {
  assertTemplateViewer(actor);
  const [snapshot, roadmapSnapshot] = await Promise.all([
    templateRef(db).get(),
    roadmapRef(db).get(),
  ]);
  return publicTemplateWithRoadmap({
    db,
    templateData: snapshot.exists ? snapshot.data() : Template.createDefaultScheduleTemplate(),
    roadmapData: roadmapSnapshot.exists ? roadmapSnapshot.data() : null,
  });
}

async function listDefaultScheduleTemplateRevisions({ db, actor }) {
  assertTemplateViewer(actor);
  const snapshots = await templateRef(db).collection("revisions").get();
  const revisions = snapshots.docs
    .map(snapshot => publicRevisionSummary(snapshot.data()))
    .filter(item => item.revision > 0)
    .sort((left, right) => left.revision - right.revision)
    .map((item, index) => ({ ...item, displayRevision: index + 1 }));
  return revisions.sort((left, right) => right.revision - left.revision);
}

async function getDefaultScheduleTemplateRevision({ db, actor, revision }) {
  assertTemplateViewer(actor);
  const normalizedRevision = normalizeExpectedRevision(revision);
  if (normalizedRevision < 1) fail("invalid-argument", "Revision mẫu tiến độ phải lớn hơn 0.");
  const [snapshot, roadmapSnapshot] = await Promise.all([
    revisionRef(db, normalizedRevision).get(),
    roadmapRef(db).get(),
  ]);
  if (!snapshot.exists) fail("not-found", "Không tìm thấy revision mẫu tiến độ.");
  return publicTemplateWithRoadmap({
    db,
    templateData: snapshot.data(),
    roadmapData: roadmapSnapshot.exists ? roadmapSnapshot.data() : null,
  });
}

async function activateDefaultScheduleTemplateRevision({ db, actor, revision, expectedRevision, now = new Date() }) {
  assertPermission(actor, PERMISSIONS.SCHEDULE_TEMPLATE_MANAGE, "Bạn không có quyền áp dụng revision mẫu tiến độ.");
  const normalizedRevision = normalizeExpectedRevision(revision);
  const expected = normalizeExpectedRevision(expectedRevision);
  if (normalizedRevision < 1) fail("invalid-argument", "Revision mẫu tiến độ phải lớn hơn 0.");
  const currentRef = templateRef(db);
  const targetRef = revisionRef(db, normalizedRevision);
  let activated;
  let roadmapData = null;
  await db.runTransaction(async transaction => {
    const [currentSnapshot, targetSnapshot, roadmapSnapshot] = await Promise.all([
      transaction.get(currentRef),
      transaction.get(targetRef),
      transaction.get(roadmapRef(db)),
    ]);
    if (!currentSnapshot.exists) fail("failed-precondition", "Mẫu tiến độ hiện hành chưa tồn tại.");
    if (!targetSnapshot.exists) fail("not-found", "Không tìm thấy revision mẫu tiến độ.");
    const currentData = currentSnapshot.data();
    const latestRevision = currentRevision(currentData);
    const actualStateRevision = templateStateRevision(currentData);
    if (actualStateRevision !== expected) {
      fail("failed-precondition", "Mẫu tiến độ đã được cập nhật ở phiên khác.", {
        expectedRevision: expected,
        actualRevision: actualStateRevision,
      });
    }
    if (normalizedRevision > latestRevision) {
      fail("failed-precondition", "Revision mẫu tiến độ không thuộc lịch sử hiện hành.");
    }
    const targetData = targetSnapshot.data();
    const targetTemplate = asPlainTemplate(targetData);
    const targetRevisionName = normalizeRevisionName(targetData?.revisionName);
    roadmapData = roadmapSnapshot.exists ? roadmapSnapshot.data() : null;
    const currentRoadmapRevision = roadmapRevision(roadmapData);
    const linkedRoadmapRevision = effectiveRoadmapRevision(targetData, currentRoadmapRevision);
    if (linkedRoadmapRevision !== currentRoadmapRevision) {
      const linkedRoadmapSnapshot = await transaction.get(roadmapRevisionRef(db, linkedRoadmapRevision));
      if (!linkedRoadmapSnapshot.exists) {
        fail("failed-precondition", "Revision Mẫu lộ trình của Mẫu tiến độ không còn tồn tại.", {
          roadmapRevision: linkedRoadmapRevision,
        });
      }
    }
    activated = {
      ...targetTemplate,
      revision: latestRevision,
      activeRevision: normalizedRevision,
      stateRevision: actualStateRevision + 1,
      roadmapRevision: linkedRoadmapRevision,
      reason: String(targetData?.reason || ""),
      revisionName: targetRevisionName,
      activatedAt: now,
      activatedBy: actor.uid,
      updatedAt: now,
      updatedBy: actor.uid,
    };
    transaction.set(currentRef, activated, { merge: false });
  });
  return publicTemplateWithRoadmap({ db, templateData: activated, roadmapData });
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
    if (activeRevision(currentSnapshot.data()) === normalizedRevision) {
      fail("failed-precondition", "Không thể xóa revision mẫu đang được áp dụng.");
    }
    transaction.delete(revisionDocument);
  });
  return { revision: normalizedRevision };
}

async function saveDefaultScheduleTemplate({ db, actor, template, expectedRevision, reason, revisionName = "", now = new Date() }) {
  assertPermission(actor, PERMISSIONS.SCHEDULE_TEMPLATE_MANAGE, "Bạn không có quyền cập nhật mẫu tiến độ.");
  const expected = normalizeExpectedRevision(expectedRevision);
  const normalizedReason = normalizeReason(reason);
  const normalizedRevisionName = normalizeRevisionName(revisionName);
  const requestedRoadmapRevision = Number.isInteger(template?.roadmapRevision)
    ? normalizeExpectedRevision(template.roadmapRevision)
    : null;
  const candidate = asPlainTemplate(template);
  let saved;
  let currentRoadmapRevision = 0;
  await db.runTransaction(async transaction => {
    const ref = templateRef(db);
    const [snapshot, roadmapSnapshot] = await Promise.all([
      transaction.get(ref),
      transaction.get(roadmapRef(db)),
    ]);
    const actualRevision = snapshot.exists ? currentRevision(snapshot.data()) : 0;
    const actualStateRevision = snapshot.exists ? templateStateRevision(snapshot.data()) : 0;
    currentRoadmapRevision = roadmapRevision(roadmapSnapshot.data());
    if (actualStateRevision !== expected) {
      fail("failed-precondition", "Mẫu tiến độ đã được cập nhật ở phiên khác.", {
        expectedRevision: expected,
        actualRevision: actualStateRevision,
      });
    }
    const linkedRoadmapRevision = requestedRoadmapRevision > 0
      ? requestedRoadmapRevision
      : currentRoadmapRevision;
    if (linkedRoadmapRevision !== currentRoadmapRevision) {
      const linkedRoadmapSnapshot = await transaction.get(roadmapRevisionRef(db, linkedRoadmapRevision));
      if (!linkedRoadmapSnapshot.exists) {
        fail("not-found", "Không tìm thấy revision Mẫu lộ trình đã chọn.", {
          roadmapRevision: linkedRoadmapRevision,
        });
      }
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
      actualStateRevision + 1,
      actor,
      normalizedReason,
      normalizedRevisionName,
      now,
      linkedRoadmapRevision,
    );
    transaction.set(ref, saved, { merge: false });
    // Snapshot revision is append-only. A damaged primary document must never
    // silently overwrite the existing audit history for the same revision.
    transaction.create(nextRevisionRef, saved);
  });
  return publicTemplate(saved, currentRoadmapRevision);
}

async function renameDefaultScheduleTemplateRevision({ db, actor, revision, revisionName, now = new Date() }) {
  assertPermission(actor, PERMISSIONS.SCHEDULE_TEMPLATE_MANAGE, "Bạn không có quyền đổi tên revision mẫu tiến độ.");
  const normalizedRevision = normalizeExpectedRevision(revision);
  if (normalizedRevision < 1) fail("invalid-argument", "Revision mẫu tiến độ phải lớn hơn 0.");
  const normalizedRevisionName = normalizeRevisionName(revisionName);
  const currentRef = templateRef(db);
  const targetRef = revisionRef(db, normalizedRevision);
  let renamed;
  await db.runTransaction(async transaction => {
    const [currentSnapshot, targetSnapshot] = await Promise.all([
      transaction.get(currentRef),
      transaction.get(targetRef),
    ]);
    if (!targetSnapshot.exists) fail("not-found", "Không tìm thấy revision mẫu tiến độ.");
    renamed = {
      ...targetSnapshot.data(),
      revisionName: normalizedRevisionName,
      renamedAt: now,
      renamedBy: actor.uid,
    };
    transaction.set(targetRef, renamed, { merge: false });
    if (activeRevision(currentSnapshot.data()) === normalizedRevision) {
      transaction.set(currentRef, { ...currentSnapshot.data(), revisionName: normalizedRevisionName }, { merge: false });
    }
  });
  return publicRevisionSummary(renamed);
}

module.exports = {
  TEMPLATE_ID,
  activateDefaultScheduleTemplateRevision,
  deleteDefaultScheduleTemplateRevision,
  getDefaultScheduleTemplate,
  getDefaultScheduleTemplateRevision,
  listDefaultScheduleTemplateRevisions,
  renameDefaultScheduleTemplateRevision,
  saveDefaultScheduleTemplate,
};
