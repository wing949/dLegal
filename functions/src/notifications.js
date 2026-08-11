"use strict";

const crypto = require("node:crypto");
const { Timestamp } = require("firebase-admin/firestore");
const { COLLECTIONS } = require("./constants");

const WORK_ITEMS_COLLECTION = "dlegal_project_work_items";
const MAX_WORK_ITEMS = 4_000;
const WRITE_CONCURRENCY = 24;
const DEFAULT_SETTINGS = Object.freeze({
  reminderDays: [7, 3, 1],
  escalationDays: 3,
  escalationRecipientUids: [],
  templates: [
    { key: "deadline_reminder", subject: "Nhắc deadline công việc", body: "Đầu việc {{workItem}} sẽ đến hạn vào {{deadline}}.", enabled: true },
    { key: "deadline_overdue", subject: "Đầu việc quá hạn", body: "Đầu việc {{workItem}} đã quá hạn {{daysOverdue}} ngày.", enabled: true },
  ],
});

function utcDay(value) {
  const match = String(value || "").trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return Number.isNaN(date.getTime()) ? null : date;
}

function dayKey(date) {
  return date.toISOString().slice(0, 10);
}

function daysBetween(start, end) {
  return Math.round((end.getTime() - start.getTime()) / 86_400_000);
}

function normalizeSettings(value) {
  const source = value && typeof value === "object" ? value : {};
  const reminderDays = Array.isArray(source.reminderDays)
    ? [...new Set(source.reminderDays.map(Number).filter(day => Number.isInteger(day) && day >= 0 && day <= 365))]
    : [...DEFAULT_SETTINGS.reminderDays];
  const escalationDays = Number.isInteger(source.escalationDays) && source.escalationDays > 0
    ? source.escalationDays
    : DEFAULT_SETTINGS.escalationDays;
  const escalationRecipientUids = Array.isArray(source.escalationRecipientUids)
    ? [...new Set(source.escalationRecipientUids
      .map(uid => String(uid || "").trim())
      .filter(uid => /^[A-Za-z0-9_-]{1,128}$/.test(uid)))]
    : [...DEFAULT_SETTINGS.escalationRecipientUids];
  const templates = Array.isArray(source.templates) ? source.templates : DEFAULT_SETTINGS.templates;
  return { reminderDays, escalationDays, escalationRecipientUids, templates };
}

function templateFor(settings, key) {
  const configured = settings.templates.find(item => item?.key === key);
  if (configured) return configured.enabled === false ? null : configured;
  return DEFAULT_SETTINGS.templates.find(item => item.key === key) || null;
}

function interpolate(template, params) {
  return String(template || "").replace(/{{\s*([A-Za-z][A-Za-z0-9_]*)\s*}}/g, (_match, key) => (
    String(params[key] ?? "")
  ));
}

function recipientsFor(workItem) {
  if (workItem?.assignees && typeof workItem.assignees === "object" && !Array.isArray(workItem.assignees)) {
    return Object.keys(workItem.assignees).filter(uid => /^[A-Za-z0-9_-]{1,128}$/.test(uid));
  }
  const uid = String(workItem?.assigneeUid || "").trim();
  return /^[A-Za-z0-9_-]{1,128}$/.test(uid) ? [uid] : [];
}

function workItemDeadline(workItem) {
  return utcDay(workItem?.plannedDeadlineDate || workItem?.deadlineDate || workItem?.deadline || "");
}

function isOpen(workItem) {
  return !["checked_in", "completed", "not_applicable", "cancelled"].includes(String(workItem?.status || "").toLowerCase());
}

function notificationKind(workItem, today, settings) {
  if (!isOpen(workItem)) return "";
  const deadline = workItemDeadline(workItem);
  if (!deadline) return "";
  const remainingDays = daysBetween(today, deadline);
  if (remainingDays >= 0 && settings.reminderDays.includes(remainingDays)) return "deadline_reminder";
  if (remainingDays < 0 && Math.abs(remainingDays) >= settings.escalationDays &&
      Math.abs(remainingDays) % settings.escalationDays === 0) return "deadline_overdue";
  return "";
}

function notificationId({ kind, workItemId, recipientUid, deadline, offset }) {
  const digest = crypto.createHash("sha256")
    .update(`${kind}\n${workItemId}\n${recipientUid}\n${deadline}\n${offset}`, "utf8")
    .digest("hex")
    .slice(0, 40);
  return `notification_${digest}`;
}

function buildCandidate(workItem, recipientUid, today, settings) {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(String(recipientUid || ""))) return null;
  const deadline = workItemDeadline(workItem);
  if (!deadline) return null;
  const remainingDays = daysBetween(today, deadline);
  const kind = notificationKind(workItem, today, settings);
  if (!kind) return null;
  const template = templateFor(settings, kind);
  if (!template?.subject || !template?.body) return null;
  const params = {
    workItem: String(workItem.title || workItem.itemKey || "Đầu việc"),
    deadline: dayKey(deadline),
    daysRemaining: Math.max(0, remainingDays),
    daysOverdue: Math.max(0, -remainingDays),
    projectId: String(workItem.projectId || ""),
  };
  return {
    id: notificationId({ kind, workItemId: workItem.id, recipientUid, deadline: params.deadline, offset: remainingDays }),
    schemaVersion: 1,
    recipientUid,
    projectId: params.projectId,
    workItemId: String(workItem.id || ""),
    kind,
    status: remainingDays < 0 ? "overdue" : "warning",
    title: interpolate(template.subject, params).slice(0, 240),
    message: interpolate(template.body, params).slice(0, 4_000),
    deadline: params.deadline,
    daysRemaining: remainingDays,
    read: false,
    createdAt: Timestamp.fromDate(today),
    expiresAt: Timestamp.fromMillis(today.getTime() + 90 * 86_400_000),
  };
}

async function loadNotificationSettings(db) {
  const snapshot = await db.collection(COLLECTIONS.governanceSettings).doc("notifications").get();
  return normalizeSettings(snapshot.exists ? snapshot.data()?.value : null);
}

async function runDeadlineNotifications({ db, now = new Date(), onNotification = null }) {
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const settings = await loadNotificationSettings(db);
  const snapshot = await db.collection(WORK_ITEMS_COLLECTION).limit(MAX_WORK_ITEMS).get();
  const candidates = snapshot.docs.flatMap(document => {
    const workItem = { id: document.id, ...(document.data() || {}) };
    const kind = notificationKind(workItem, today, settings);
    const recipients = new Set(recipientsFor(workItem));
    if (kind === "deadline_overdue") settings.escalationRecipientUids.forEach(uid => recipients.add(uid));
    return [...recipients].map(recipientUid => buildCandidate(workItem, recipientUid, today, settings)).filter(Boolean);
  });
  let created = 0;
  let skipped = 0;
  let cursor = 0;
  const createCandidate = async candidate => {
    const ref = db.collection(COLLECTIONS.notifications).doc(candidate.id);
    try {
      await ref.create(candidate);
      created += 1;
      if (typeof onNotification === "function") await onNotification(candidate);
    } catch (error) {
      const code = String(error?.code || "").toLowerCase();
      if (code === "6" || code === "already-exists") {
        skipped += 1;
        return;
      }
      throw error;
    }
  };
  const workers = Array.from({ length: Math.min(WRITE_CONCURRENCY, candidates.length) }, async () => {
    while (cursor < candidates.length) {
      const candidate = candidates[cursor];
      cursor += 1;
      await createCandidate(candidate);
    }
  });
  await Promise.all(workers);
  return { day: dayKey(today), workItemsScanned: snapshot.size, candidates: candidates.length, created, skipped };
}

module.exports = {
  buildCandidate,
  notificationKind,
  normalizeSettings,
  runDeadlineNotifications,
};
