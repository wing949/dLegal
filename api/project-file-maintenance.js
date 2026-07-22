"use strict";

const crypto = require("node:crypto");
const { getFirestore } = require("firebase-admin/firestore");
const { getStorage } = require("firebase-admin/storage");
const { getAdminApp } = require("./_firebase-auth");
const { runProjectFileMaintenance } = require("./_project-file-maintenance");

function getHeader(req, name) {
  const value = req?.headers?.[String(name).toLowerCase()];
  return Array.isArray(value) ? String(value[0] || "").trim() : String(value || "").trim();
}

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.end(JSON.stringify(payload));
}

function safeEqual(left, right) {
  const leftBuffer = Buffer.from(String(left || ""), "utf8");
  const rightBuffer = Buffer.from(String(right || ""), "utf8");
  return leftBuffer.length === rightBuffer.length && crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

function hasValidCronAuthorization(req, secret) {
  const expectedSecret = String(secret || "").trim();
  if (!expectedSecret) return false;
  return safeEqual(getHeader(req, "authorization"), `Bearer ${expectedSecret}`);
}

function envFlag(value) {
  return String(value || "").trim().toLowerCase() === "true";
}

function envInteger(value, fallback) {
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : fallback;
}

function runtimeErrorDiagnostic(error) {
  const name = String(error?.name || "Error");
  const rawCode = String(error?.code || "unknown");
  return {
    name: /^[A-Za-z0-9_.-]{1,80}$/.test(name) ? name : "Error",
    code: /^[A-Za-z0-9_./-]{1,100}$/.test(rawCode) ? rawCode : "unknown",
  };
}

function createRuntime(env) {
  const app = getAdminApp();
  const projectId = String(env.FIREBASE_PROJECT_ID || "dlegal-7678-c7a28").trim();
  const bucketName = String(
    env.FIREBASE_STORAGE_BUCKET || `${projectId}.firebasestorage.app`,
  ).trim();
  return {
    db: getFirestore(app),
    bucket: getStorage(app).bucket(bucketName),
  };
}

function createProjectFileMaintenanceHandler(overrides = {}) {
  const env = overrides.env || process.env;
  const logger = overrides.logger || console;
  const runMaintenance = overrides.runMaintenance || runProjectFileMaintenance;
  const runtimeFactory = overrides.createRuntime || (() => createRuntime(env));

  return async function projectFileMaintenanceHandler(req, res) {
    res.setHeader("Cache-Control", "no-store, max-age=0");
    if (!String(env.CRON_SECRET || "").trim()) {
      return sendJson(res, 503, {
        error: { code: "maintenance-not-configured", message: "Tác vụ bảo trì chưa được cấu hình." },
      });
    }
    if (!hasValidCronAuthorization(req, env.CRON_SECRET)) {
      return sendJson(res, 401, {
        error: { code: "unauthorized", message: "Không có quyền chạy tác vụ bảo trì." },
      });
    }
    if (!['GET', 'POST'].includes(String(req?.method || "").toUpperCase())) {
      res.setHeader("Allow", "GET, POST");
      return sendJson(res, 405, {
        error: { code: "method-not-allowed", message: "Chỉ hỗ trợ GET hoặc POST." },
      });
    }

    if (!envFlag(env.DLEGAL_MAINTENANCE_ENABLED)) {
      return sendJson(res, 200, {
        ok: true,
        mode: "disabled",
        reason: "maintenance-disabled",
      });
    }

    try {
      const runtime = await runtimeFactory();
      const result = await runMaintenance({
        ...runtime,
        apply: envFlag(env.DLEGAL_MAINTENANCE_APPLY),
        batchSize: envInteger(env.DLEGAL_MAINTENANCE_BATCH_SIZE, 50),
        concurrency: envInteger(env.DLEGAL_MAINTENANCE_CONCURRENCY, 4),
      });
      logger.info?.("[project-file-maintenance] completed", {
        mode: result.mode,
        firestoreRecords: result.firestore.recordsScanned,
        descriptorsChecked: result.firestore.descriptorsChecked,
        storageObjects: result.storage.objectsScanned,
        findings: result.firestore.findings + result.storage.findings,
        deletedObjects: result.storage.deleted,
        errors: result.firestore.errors + result.storage.errors,
        durationMs: result.durationMs,
      });
      return sendJson(res, 200, result);
    } catch (error) {
      logger.error?.("[project-file-maintenance] failed", runtimeErrorDiagnostic(error));
      return sendJson(res, 500, {
        error: { code: "maintenance-failed", message: "Không thể hoàn tất tác vụ bảo trì." },
      });
    }
  };
}

const handler = createProjectFileMaintenanceHandler();

module.exports = handler;
module.exports.config = {
  api: {
    bodyParser: false,
  },
};
module.exports.__test__ = {
  createProjectFileMaintenanceHandler,
  envFlag,
  envInteger,
  hasValidCronAuthorization,
  runtimeErrorDiagnostic,
  safeEqual,
};
