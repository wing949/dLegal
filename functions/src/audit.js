"use strict";

const { Timestamp } = require("firebase-admin/firestore");
const { COLLECTIONS, TTL_DAYS } = require("./constants");

function ttlFromNow(days) {
  return Timestamp.fromMillis(Date.now() + days * 24 * 60 * 60 * 1000);
}

function cleanMetadata(metadata) {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return {};
  const cleaned = {};
  for (const [key, value] of Object.entries(metadata).slice(0, 20)) {
    if (!/^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(key)) continue;
    if (typeof value === "boolean" || typeof value === "number" || value === null) {
      cleaned[key] = value;
    } else if (typeof value === "string") {
      cleaned[key] = value.slice(0, 500);
    }
  }
  return cleaned;
}

function auditPayload(actor, action, target, metadata = {}) {
  const requestIp = String(actor?.requestIp || "").trim().slice(0, 80);
  const requestId = String(actor?.requestId || "").trim().slice(0, 80);
  return {
    actorUid: actor.uid,
    actorEmail: actor.email,
    actorRole: actor.role,
    action,
    targetUid: target?.uid || null,
    targetEmail: target?.email || null,
    requestIp: requestIp || null,
    requestId: requestId || null,
    metadata: cleanMetadata(metadata),
    createdAt: Timestamp.now(),
    expiresAt: ttlFromNow(TTL_DAYS.audit),
    schemaVersion: 1,
  };
}

async function writeAudit(db, actor, action, target, metadata) {
  await db.collection(COLLECTIONS.audit).add(auditPayload(actor, action, target, metadata));
}

module.exports = { ttlFromNow, cleanMetadata, auditPayload, writeAudit };
