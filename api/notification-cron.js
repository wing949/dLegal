"use strict";

const crypto = require("node:crypto");
const { getFirestore } = require("firebase-admin/firestore");
const { getAdminApp } = require("./_firebase-auth");
const { runDeadlineNotifications } = require("../functions/src/notifications");

function header(req, name) {
  const value = req?.headers?.[String(name).toLowerCase()];
  return Array.isArray(value) ? String(value[0] || "").trim() : String(value || "").trim();
}

function equal(left, right) {
  const a = Buffer.from(String(left || ""), "utf8");
  const b = Buffer.from(String(right || ""), "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function send(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}

async function sendWebhook(url, candidate) {
  if (!url) return;
  await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type: "dlegal.deadline_notification", notification: candidate }),
  });
}

function createHandler(overrides = {}) {
  const env = overrides.env || process.env;
  const run = overrides.runDeadlineNotifications || runDeadlineNotifications;
  return async function handler(req, res) {
    const secret = String(env.CRON_SECRET || "").trim();
    if (!secret) return send(res, 503, { error: { code: "notification-not-configured" } });
    if (!equal(header(req, "authorization"), `Bearer ${secret}`)) return send(res, 401, { error: { code: "unauthorized" } });
    if (!["GET", "POST"].includes(String(req?.method || "").toUpperCase())) {
      res.setHeader("Allow", "GET, POST");
      return send(res, 405, { error: { code: "method-not-allowed" } });
    }
    try {
      const db = overrides.db || getFirestore(getAdminApp());
      const webhookUrl = String(env.DLEGAL_NOTIFICATION_WEBHOOK_URL || "").trim();
      const result = await run({ db, onNotification: candidate => sendWebhook(webhookUrl, candidate) });
      return send(res, 200, { ok: true, ...result });
    } catch (error) {
      console.error("[notification-cron] failed", { code: String(error?.code || error?.name || "unknown").slice(0, 80) });
      return send(res, 500, { error: { code: "notification-failed" } });
    }
  };
}

const handler = createHandler();
module.exports = handler;
module.exports.config = { api: { bodyParser: false } };
module.exports.__test__ = { createHandler, equal };
