"use strict";

const crypto = require("node:crypto");
const { Timestamp } = require("firebase-admin/firestore");
const { COLLECTIONS } = require("./constants");
const { fail } = require("./errors");
const { PERMISSIONS, assertPermission, hasPermission } = require("./permissions");
const { APP_STATE_PATH } = require("./deleted-projects");

const INDUSTRIAL_ZONE_KINDS = Object.freeze(["industrial_park", "industrial_cluster"]);
const INDUSTRIAL_ZONE_STATUSES = Object.freeze(["approved", "pending", "hidden"]);
const MAX_ZONES = 1200;
const MAX_REVISION = 1_000_000;
const SAVE_FIELDS = Object.freeze([
  "id", "expectedRevision", "name", "province", "kind", "status", "aliases",
  "sharepointUrl", "regulationUrl", "planningApprovalUrl", "planningMapUrl", "detailPlanningUrl", "investmentCertUrl",
  "customDocuments",
]);
const SUGGESTION_FIELDS = Object.freeze(["name", "province", "kind"]);

function objectInput(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail("invalid-argument", `${label} không hợp lệ.`);
  }
  return value;
}

function rejectUnknownFields(value, allowedFields, label) {
  const unsupported = Object.keys(value).filter(key => !allowedFields.includes(key));
  if (unsupported.length) {
    fail("invalid-argument", `${label} chứa trường không được hỗ trợ.`, {
      fields: unsupported.slice(0, 10),
    });
  }
}

function normalizeText(value, label, maximum, { required = false } = {}) {
  if (value === undefined || value === null || value === "") {
    if (required) fail("invalid-argument", `${label} là thông tin bắt buộc.`);
    return "";
  }
  if (typeof value !== "string") fail("invalid-argument", `${label} không hợp lệ.`);
  const normalized = value.replace(/\r\n?/g, "\n").trim().normalize("NFC");
  if (
    (required && !normalized) ||
    normalized.length > maximum ||
    /[\u0000-\u001F\u007F]/.test(normalized)
  ) {
    fail("invalid-argument", `${label} không hợp lệ hoặc vượt quá ${maximum} ký tự.`);
  }
  return normalized;
}

function normalizeCustomDocuments(value) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) fail("invalid-argument", "Danh sách hồ sơ bổ sung không hợp lệ.");
  if (value.length > 20) fail("invalid-argument", "Chỉ được thêm tối đa 20 hồ sơ bổ sung.");
  return value.map((doc, index) => {
    if (!doc || typeof doc !== "object" || Array.isArray(doc)) {
      fail("invalid-argument", `Hồ sơ thứ ${index + 1} không hợp lệ.`);
    }
    const id = normalizeText(doc.id, `Mã hồ sơ thứ ${index + 1}`, 80) || `doc_${index + 1}`;
    const title = normalizeText(doc.title, `Tên hồ sơ thứ ${index + 1}`, 240, { required: true });
    const sharepointUrl = normalizeText(doc.sharepointUrl, `Link SharePoint hồ sơ thứ ${index + 1}`, 2000);
    return { id, title, sharepointUrl: sharepointUrl || "" };
  });
}

function normalizeSearchKey(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLocaleLowerCase("vi")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function normalizeKind(value, name = "") {
  const kind = String(value || "").trim();
  if (!kind) return /^\s*ccn\b/i.test(name) ? "industrial_cluster" : "industrial_park";
  if (!INDUSTRIAL_ZONE_KINDS.includes(kind)) {
    fail("invalid-argument", "Loại KCN/CCN không hợp lệ.");
  }
  return kind;
}

function normalizeStatus(value) {
  const status = String(value || "approved").trim();
  if (!INDUSTRIAL_ZONE_STATUSES.includes(status)) {
    fail("invalid-argument", "Trạng thái danh mục không hợp lệ.");
  }
  return status;
}

function normalizeAliases(value, name) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > 20) {
    fail("invalid-argument", "Tên gọi khác chỉ được có tối đa 20 mục.");
  }
  const nameKey = normalizeSearchKey(name);
  const seen = new Set([nameKey]);
  return value.reduce((result, rawAlias) => {
    const alias = normalizeText(rawAlias, "Tên gọi khác", 180, { required: true });
    const key = normalizeSearchKey(alias);
    if (key && !seen.has(key)) {
      seen.add(key);
      result.push(alias);
    }
    return result;
  }, []);
}

function zoneIdFor(name, province, kind) {
  const digest = crypto.createHash("sha256")
    .update(`${kind}|${normalizeSearchKey(province)}|${normalizeSearchKey(name)}`, "utf8")
    .digest("hex")
    .slice(0, 20);
  return `iz_${digest}`;
}

function normalizeExpectedRevision(value) {
  if (!Number.isInteger(value) || value < 0 || value > MAX_REVISION) {
    fail("invalid-argument", "Revision danh mục không hợp lệ.");
  }
  return value;
}

function normalizeZoneSaveInput(value) {
  const input = objectInput(value, "Thông tin KCN/CCN");
  rejectUnknownFields(input, SAVE_FIELDS, "Thông tin KCN/CCN");
  const name = normalizeText(input.name, "Tên KCN/CCN", 240, { required: true });
  const province = normalizeText(input.province, "Tỉnh/thành", 120, { required: true });
  const kind = normalizeKind(input.kind, name);
  const id = input.id === undefined || input.id === null || input.id === ""
    ? zoneIdFor(name, province, kind)
    : normalizeText(input.id, "Mã KCN/CCN", 80, { required: true });
  if (!/^iz_[a-f0-9]{20}$/.test(id)) fail("invalid-argument", "Mã KCN/CCN không hợp lệ.");
  return {
    id,
    expectedRevision: normalizeExpectedRevision(input.expectedRevision),
    name,
    province,
    kind,
    status: normalizeStatus(input.status),
    aliases: normalizeAliases(input.aliases, name),
    sharepointUrl: normalizeText(input.sharepointUrl, "Liên kết SharePoint", 2000),
    regulationUrl: normalizeText(input.regulationUrl, "Liên kết Quy định quản lý", 2000),
    planningApprovalUrl: normalizeText(input.planningApprovalUrl, "Liên kết Phê duyệt QH 1/2000", 2000),
    planningMapUrl: normalizeText(input.planningMapUrl, "Liên kết Bản đồ QH 1/2000", 2000),
    detailPlanningUrl: normalizeText(input.detailPlanningUrl, "Liên kết Quy hoạch chi tiết 1/500", 2000),
    investmentCertUrl: normalizeText(input.investmentCertUrl, "Liên kết Chủ trương / GCN đầu tư", 2000),
    customDocuments: normalizeCustomDocuments(input.customDocuments),
  };
}

function normalizeSuggestionInput(value) {
  const input = objectInput(value, "Đề xuất KCN/CCN");
  rejectUnknownFields(input, SUGGESTION_FIELDS, "Đề xuất KCN/CCN");
  const name = normalizeText(input.name, "Tên KCN/CCN", 240, { required: true });
  const province = normalizeText(input.province, "Tỉnh/thành", 120, { required: true });
  const kind = normalizeKind(input.kind, name);
  return { id: zoneIdFor(name, province, kind), name, province, kind };
}

function dateToIso(value) {
  if (!value) return null;
  if (typeof value.toDate === "function") return value.toDate().toISOString();
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function assertCurrentZone(value, id) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
    value.schemaVersion !== 1 || value.id !== id ||
    !Number.isInteger(value.revision) || value.revision < 1 || value.revision > MAX_REVISION ||
    !INDUSTRIAL_ZONE_KINDS.includes(value.kind) || !INDUSTRIAL_ZONE_STATUSES.includes(value.status) ||
    typeof value.name !== "string" || !value.name || typeof value.province !== "string" || !value.province
  ) {
    fail("failed-precondition", "Dữ liệu KCN/CCN hiện tại không hợp lệ; cần quản trị viên kiểm tra.");
  }
  return value;
}

function publicZone(zone, projectCount = 0) {
  return {
    id: zone.id,
    name: zone.name,
    province: zone.province,
    kind: zone.kind,
    status: zone.status,
    aliases: Array.isArray(zone.aliases) ? [...zone.aliases] : [],
    sharepointUrl: typeof zone.sharepointUrl === "string" ? zone.sharepointUrl : "",
    regulationUrl: typeof zone.regulationUrl === "string" ? zone.regulationUrl : "",
    planningApprovalUrl: typeof zone.planningApprovalUrl === "string" ? zone.planningApprovalUrl : "",
    planningMapUrl: typeof zone.planningMapUrl === "string" ? zone.planningMapUrl : "",
    detailPlanningUrl: typeof zone.detailPlanningUrl === "string" ? zone.detailPlanningUrl : "",
    investmentCertUrl: typeof zone.investmentCertUrl === "string" ? zone.investmentCertUrl : "",
    customDocuments: Array.isArray(zone.customDocuments) ? zone.customDocuments.map(doc => ({
      id: String(doc.id || ""),
      title: String(doc.title || ""),
      sharepointUrl: typeof doc.sharepointUrl === "string" ? doc.sharepointUrl : "",
    })) : [],
    revision: zone.revision,
    source: zone.source,
    projectCount,
    createdAt: dateToIso(zone.createdAt),
    updatedAt: dateToIso(zone.updatedAt),
    approvedAt: dateToIso(zone.approvedAt),
  };
}

function matchesZone(project, zone, priorZone = null) {
  if (String(project?.industrialZoneId || "") === zone.id) return true;
  if (project?.industrialZoneId) return false;
  const projectName = normalizeSearchKey(project?.industrialPark);
  const currentNames = [zone.name, ...(zone.aliases || [])];
  if (priorZone) currentNames.push(priorZone.name, ...(priorZone.aliases || []));
  if (!projectName || !currentNames.some(name => normalizeSearchKey(name) === projectName)) return false;
  const projectProvince = normalizeSearchKey(project?.province);
  return !projectProvince || projectProvince === normalizeSearchKey(zone.province);
}

function synchronizeLinkedProjects({ transaction, stateSnapshot, zone, priorZone, now }) {
  if (zone.status !== "approved") return { projectCount: 0, projectsRevision: null };
  if (!stateSnapshot.exists) return { projectCount: 0, projectsRevision: null };
  const state = stateSnapshot.data() || {};
  if (!Array.isArray(state.projects) || !Number.isInteger(state.revision) || state.revision < 0) {
    fail("failed-precondition", "Dữ liệu dự án hiện tại không hợp lệ; không thể đồng bộ danh mục.");
  }
  let changed = false;
  let projectCount = 0;
  const projects = state.projects.map(project => {
    if (!matchesZone(project, zone, priorZone)) return project;
    projectCount += 1;
    const next = { ...project };
    if (next.industrialZoneId !== zone.id || next.industrialPark !== zone.name) changed = true;
    next.industrialZoneId = zone.id;
    next.industrialPark = zone.name;
    return next;
  });
  if (!changed) return { projectCount, projectsRevision: null };
  const revision = state.revision + 1;
  transaction.set(stateSnapshot.ref, {
    ...state,
    projects,
    revision,
    updatedAt: now,
  }, { merge: false });
  return { projectCount, projectsRevision: revision };
}

function assertMasterDataAccess(actor) {
  assertPermission(actor, PERMISSIONS.MASTER_DATA_MANAGE, "Bạn không có quyền quản lý danh mục KCN/CCN.");
}

async function listIndustrialZones({ db, actor, includePending = false }) {
  assertPermission(actor, PERMISSIONS.WORKSPACE_ACCESS, "Bạn không có quyền xem danh mục KCN/CCN.");
  const canManage = hasPermission(actor, PERMISSIONS.MASTER_DATA_MANAGE);
  const snapshot = await db.collection(COLLECTIONS.industrialZones).orderBy("name").limit(MAX_ZONES).get();
  const stateSnapshot = await db.doc(APP_STATE_PATH).get();
  const counts = new Map();
  const projects = stateSnapshot.exists && Array.isArray(stateSnapshot.data()?.projects)
    ? stateSnapshot.data().projects
    : [];
  projects.forEach(project => {
    const id = String(project?.industrialZoneId || "");
    if (id) counts.set(id, (counts.get(id) || 0) + 1);
  });
  const zones = snapshot.docs
    .map(doc => ({ id: doc.id, ...doc.data() }))
    .filter(zone => canManage ? true : zone.status === "approved")
    .filter(zone => canManage || includePending !== true)
    .map(zone => {
      const linkedProjects = (counts.get(zone.id) || 0) + projects.filter(project => (
        !project?.industrialZoneId && matchesZone(project, zone)
      )).length;
      return publicZone(zone, linkedProjects);
    });
  return { zones, canManage, limit: MAX_ZONES };
}

async function saveIndustrialZone({ db, actor, input, now = Timestamp.now() }) {
  assertMasterDataAccess(actor);
  const normalized = normalizeZoneSaveInput(input);
  const ref = db.collection(COLLECTIONS.industrialZones).doc(normalized.id);
  let saved;
  let operation;
  let sync = { projectCount: 0, projectsRevision: null };
  await db.runTransaction(async transaction => {
    const stateRef = db.doc(APP_STATE_PATH);
    const [snapshot, stateSnapshot] = await Promise.all([
      transaction.get(ref),
      transaction.get(stateRef),
    ]);
    const current = snapshot.exists ? assertCurrentZone(snapshot.data(), normalized.id) : null;
    const revision = current ? current.revision : 0;
    if (revision !== normalized.expectedRevision) {
      fail("failed-precondition", "Danh mục KCN/CCN đã thay đổi ở phiên làm việc khác.", {
        expectedRevision: normalized.expectedRevision,
        actualRevision: revision,
      });
    }
    if (revision >= MAX_REVISION) fail("failed-precondition", "Danh mục KCN/CCN đã đạt giới hạn revision.");
    operation = current ? "update" : "create";
    const approved = normalized.status === "approved";
    saved = {
      schemaVersion: 1,
      id: normalized.id,
      name: normalized.name,
      searchName: normalizeSearchKey(normalized.name),
      province: normalized.province,
      provinceKey: normalizeSearchKey(normalized.province),
      kind: normalized.kind,
      status: normalized.status,
      aliases: normalized.aliases,
      aliasKeys: normalized.aliases.map(normalizeSearchKey),
      sharepointUrl: normalized.sharepointUrl || "",
      regulationUrl: normalized.regulationUrl || "",
      planningApprovalUrl: normalized.planningApprovalUrl || "",
      planningMapUrl: normalized.planningMapUrl || "",
      detailPlanningUrl: normalized.detailPlanningUrl || "",
      investmentCertUrl: normalized.investmentCertUrl || "",
      customDocuments: normalized.customDocuments || [],
      source: current?.source || "admin",
      revision: revision + 1,
      createdAt: current?.createdAt || now,
      createdBy: current?.createdBy || actor.uid,
      updatedAt: now,
      updatedBy: actor.uid,
      approvedAt: approved ? (current?.approvedAt || now) : null,
      approvedBy: approved ? (current?.approvedBy || actor.uid) : "",
    };
    if (current && current.name !== saved.name) {
      saved.aliases = normalizeAliases([...saved.aliases, current.name, ...(current.aliases || [])], saved.name);
      saved.aliasKeys = saved.aliases.map(normalizeSearchKey);
    }
    if (current) transaction.set(ref, saved, { merge: false });
    else transaction.create(ref, saved);
    sync = synchronizeLinkedProjects({
      transaction,
      stateSnapshot,
      zone: saved,
      priorZone: current,
      now,
    });
  });
  return { operation, zone: publicZone(saved, sync.projectCount), projectsRevision: sync.projectsRevision };
}

async function setIndustrialZoneStatus({ db, actor, id, expectedRevision, status, now = Timestamp.now() }) {
  assertMasterDataAccess(actor);
  const normalizedId = normalizeText(id, "Mã KCN/CCN", 80, { required: true });
  const normalizedStatus = normalizeStatus(status);
  const normalizedRevision = normalizeExpectedRevision(expectedRevision);
  const ref = db.collection(COLLECTIONS.industrialZones).doc(normalizedId);
  let saved;
  let sync = { projectCount: 0, projectsRevision: null };
  await db.runTransaction(async transaction => {
    const stateRef = db.doc(APP_STATE_PATH);
    const [snapshot, stateSnapshot] = await Promise.all([
      transaction.get(ref),
      transaction.get(stateRef),
    ]);
    if (!snapshot.exists) fail("not-found", "Không tìm thấy KCN/CCN.");
    const current = assertCurrentZone(snapshot.data(), normalizedId);
    if (current.revision !== normalizedRevision) {
      fail("failed-precondition", "Danh mục KCN/CCN đã thay đổi ở phiên làm việc khác.", {
        expectedRevision: normalizedRevision,
        actualRevision: current.revision,
      });
    }
    saved = {
      ...current,
      status: normalizedStatus,
      revision: current.revision + 1,
      updatedAt: now,
      updatedBy: actor.uid,
      approvedAt: normalizedStatus === "approved" ? (current.approvedAt || now) : current.approvedAt || null,
      approvedBy: normalizedStatus === "approved" ? (current.approvedBy || actor.uid) : current.approvedBy || "",
    };
    transaction.set(ref, saved, { merge: false });
    sync = synchronizeLinkedProjects({ transaction, stateSnapshot, zone: saved, priorZone: current, now });
  });
  return { zone: publicZone(saved, sync.projectCount), projectsRevision: sync.projectsRevision };
}

async function submitIndustrialZoneSuggestion({ db, actor, input, now = Timestamp.now() }) {
  if (!hasPermission(actor, PERMISSIONS.PROJECT_CREATE) && !hasPermission(actor, PERMISSIONS.PROJECT_UPDATE)) {
    fail("permission-denied", "Bạn không có quyền đề xuất KCN/CCN từ dự án.");
  }
  const suggestion = normalizeSuggestionInput(input);
  const ref = db.collection(COLLECTIONS.industrialZones).doc(suggestion.id);
  let zone;
  let created = false;
  await db.runTransaction(async transaction => {
    const snapshot = await transaction.get(ref);
    if (snapshot.exists) {
      zone = assertCurrentZone(snapshot.data(), suggestion.id);
      return;
    }
    zone = {
      schemaVersion: 1,
      ...suggestion,
      searchName: normalizeSearchKey(suggestion.name),
      provinceKey: normalizeSearchKey(suggestion.province),
      status: "pending",
      aliases: [],
      aliasKeys: [],
      source: "project-suggestion",
      revision: 1,
      createdAt: now,
      createdBy: actor.uid,
      updatedAt: now,
      updatedBy: actor.uid,
      approvedAt: null,
      approvedBy: "",
    };
    transaction.create(ref, zone);
    created = true;
  });
  return { created, zone: publicZone(zone) };
}

module.exports = {
  INDUSTRIAL_ZONE_KINDS,
  INDUSTRIAL_ZONE_STATUSES,
  SAVE_FIELDS,
  SUGGESTION_FIELDS,
  listIndustrialZones,
  normalizeSearchKey,
  normalizeSuggestionInput,
  normalizeZoneSaveInput,
  saveIndustrialZone,
  setIndustrialZoneStatus,
  submitIndustrialZoneSuggestion,
  zoneIdFor,
};
