"use strict";

const crypto = require("node:crypto");
const { Timestamp } = require("firebase-admin/firestore");
const { COLLECTIONS } = require("./constants");
const { fail } = require("./errors");
const { PERMISSIONS, assertPermission, hasPermission, loadRolePolicy } = require("./permissions");
const { APP_STATE_PATH, normalizeProjectId } = require("./deleted-projects");
const { getWorkItemCatalogEntry } = require("./work-item-catalog");
const { isArchived: isArchivedProject } = require("./project-data-split");

const MAX_REVISION = 1_000_000;
const MAX_REVISION_NAME_LENGTH = 120;
const MAX_ROADMAP_NODES = 120;
const MAX_ROADMAP_ASSETS_PER_NODE = 50;
const MAX_ROADMAP_ASSETS = 500;
const MAX_ROADMAP_WORK_ITEMS_PER_NODE = 120;
const MAX_ROADMAP_WORK_ITEMS = 4_000;
const MAX_DEPARTMENTS = 200;
const MAX_PROJECT_ACCESS = 2_000;
const MAX_AUDIT_PAGE = 100;
const MAX_ANALYTICS_WORK_ITEMS = 4_000;
const WORK_ITEMS_COLLECTION = "dlegal_project_work_items";
const GOVERNANCE_SETTING_IDS = Object.freeze(["roadmap", "taxonomy", "notifications", "ai"]);
// Owner/Admin remain workspace-only roles. Project grants can only reuse the
// scoped policies that are safe to delegate for one project.
const PROJECT_ACCESS_ROLES = Object.freeze(["viewer", "editor", "moderator"]);
const PROJECT_SCOPED_PERMISSION_SET = new Set([
  PERMISSIONS.PROJECT_UPDATE,
  PERMISSIONS.WORK_ITEM_ASSIGN,
  PERMISSIONS.WORK_ITEM_CHECK_IN,
  PERMISSIONS.WORK_ITEM_CHECK_IN_ANY,
  PERMISSIONS.SCHEDULE_MANAGE,
]);
const AI_STYLES = Object.freeze(["professional", "concise", "detailed"]);
const TAXONOMY_STATUS_CODES = Object.freeze(["draft", "active", "archived"]);
const DEFAULT_AI_MODEL = "z-ai/glm-5.2";

function allowedAiModels() {
  const configured = String(process.env.NVIDIA_NIM_ALLOWED_MODELS || "")
    .split(",")
    .map(model => model.trim())
    .filter(Boolean);
  return [...new Set([DEFAULT_AI_MODEL, ...configured])].filter(model => (
    model.length <= 160 && /^[A-Za-z0-9._:/-]+$/.test(model)
  ));
}

function asObject(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail("invalid-argument", `${label} is invalid.`);
  }
  return value;
}

function text(value, label, maximum, { required = false, multiline = false } = {}) {
  if (value === undefined || value === null) {
    if (required) fail("invalid-argument", `${label} is required.`);
    return "";
  }
  if (typeof value !== "string") fail("invalid-argument", `${label} is invalid.`);
  const normalized = value.replace(/\r\n?/g, "\n").trim().normalize("NFC");
  if ((required && !normalized) || normalized.length > maximum || /\u0000|\u007F/.test(normalized) ||
      (!multiline && /[\u0000-\u001F\u007F]/.test(normalized))) {
    fail("invalid-argument", `${label} is invalid.`);
  }
  return normalized;
}

function revision(value) {
  if (!Number.isInteger(value) || value < 0 || value > MAX_REVISION) {
    fail("invalid-argument", "Revision is invalid.");
  }
  return value;
}

function revisionName(value) {
  return text(value, "Revision name", MAX_REVISION_NAME_LENGTH);
}

function id(value, label, maximum = 120) {
  const normalized = text(value, label, maximum, { required: true });
  if (!/^[A-Za-z0-9._~-]+$/.test(normalized)) fail("invalid-argument", `${label} is invalid.`);
  return normalized;
}

function iso(value) {
  if (!value) return null;
  if (typeof value.toDate === "function") return value.toDate().toISOString();
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function assertOneOfPermissions(actor, permissions, message) {
  if (!permissions.some(permission => hasPermission(actor, permission))) {
    fail("permission-denied", message);
  }
}

function settingsRef(db, name) {
  return db.collection(COLLECTIONS.governanceSettings).doc(name);
}

function safeSettingRevision(data) {
  return Number.isInteger(data?.revision) && data.revision >= 0 && data.revision <= MAX_REVISION
    ? data.revision
    : 0;
}

const CANONICAL_ROADMAP_STEP_TITLES = {
  cp1: "Giấy tờ pháp lý của Chủ đầu tư",
  cp2: "Quy hoạch tỷ lệ 1/500",
  cp3: "Đấu nối hạ tầng kỹ thuật",
  cp4: "Môi trường",
  cp5: "Thẩm định BCNCKT và phê duyệt dự án",
  cp6: "Thẩm định thiết kế sau phê duyệt dự án",
  cp7: "Thẩm định thiết kế hệ thống PCCC",
  cp8: "Giấy phép xây dựng/ Thông báo khởi công",
};

const LEGACY_ROADMAP_TITLE_ALIASES = {
  "Chuẩn bị đầu tư": "Giấy tờ pháp lý của Chủ đầu tư",
  "Giấy tờ pháp lý của Chủ đầu tư": "Giấy tờ pháp lý của Chủ đầu tư",
  "Quy hoạch làm căn cứ dự án": "Quy hoạch tỷ lệ 1/500",
  "Quy hoạch dự án 1/500": "Quy hoạch tỷ lệ 1/500",
  "Quy hoạch 1/500": "Quy hoạch tỷ lệ 1/500",
  "Quy hoạch tỷ lệ 1/500": "Quy hoạch tỷ lệ 1/500",
  "Đấu nối hạ tầng": "Đấu nối hạ tầng kỹ thuật",
  "Đấu nối hạ tầng kỹ thuật": "Đấu nối hạ tầng kỹ thuật",
  "Môi trường": "Môi trường",
  "Thẩm định BCNCKT và phê duyệt dự án": "Thẩm định BCNCKT và phê duyệt dự án",
  "Thiết kế sau phê duyệt dự án": "Thẩm định thiết kế sau phê duyệt dự án",
  "Thẩm định thiết kế sau phê duyệt dự án": "Thẩm định thiết kế sau phê duyệt dự án",
  "Thẩm định PCCC": "Thẩm định thiết kế hệ thống PCCC",
  "Thẩm định thiết kế về PCCC": "Thẩm định thiết kế hệ thống PCCC",
  "Thẩm định thiết kế hệ thống PCCC": "Thẩm định thiết kế hệ thống PCCC",
  "Giấy phép xây dựng": "Giấy phép xây dựng/ Thông báo khởi công",
  "Giấy phép xây dựng và Thông báo khởi công": "Giấy phép xây dựng/ Thông báo khởi công",
  "Giấy phép xây dựng/ Thông báo khởi công": "Giấy phép xây dựng/ Thông báo khởi công",
};

function canonicalRoadmapNodeTitle(node) {
  const rawTitle = String(node?.title || "").trim();
  if (LEGACY_ROADMAP_TITLE_ALIASES[rawTitle]) {
    return LEGACY_ROADMAP_TITLE_ALIASES[rawTitle];
  }
  const codeKey = String(node?.code || "").toLowerCase();
  const idKey = String(node?.id || "").toLowerCase();
  if (CANONICAL_ROADMAP_STEP_TITLES[codeKey]) {
    return CANONICAL_ROADMAP_STEP_TITLES[codeKey];
  }
  if (CANONICAL_ROADMAP_STEP_TITLES[idKey]) {
    return CANONICAL_ROADMAP_STEP_TITLES[idKey];
  }
  return rawTitle;
}

function canonicalWorkItemFlags(node, item) {
  const stepMatch = /^CP(\d+)$/i.exec(String(node?.code || "").trim());
  const catalogEntry = stepMatch
    ? getWorkItemCatalogEntry(Number(stepMatch[1]), item?.key || item?.id)
    : null;
  return {
    isAutoFromStep1: catalogEntry ? catalogEntry.isAutoFromStep1 : item?.isAutoFromStep1 === true,
    isAutoFromStep6: catalogEntry ? catalogEntry.isAutoFromStep6 : item?.isAutoFromStep6 === true,
    isConditionalPermit: catalogEntry ? catalogEntry.isConditionalPermit : item?.isConditionalPermit === true,
  };
}

function publicSettings(data, fallback) {
  const current = data && typeof data === "object" ? data : {};
  const merged = {
    ...fallback,
    ...(current.value && typeof current.value === "object" ? current.value : {}),
    revision: safeSettingRevision(current),
    updatedAt: iso(current.updatedAt),
    updatedBy: String(current.updatedBy || ""),
    revisionName: String(current.revisionName || ""),
  };
  if (Array.isArray(merged.nodes)) {
    merged.nodes = merged.nodes.map(node => ({
      ...node,
      title: canonicalRoadmapNodeTitle(node),
    }));
  }
  return merged;
}

function defaultRoadmap() {
  const titles = [
    "Giấy tờ pháp lý của Chủ đầu tư",
    "Quy hoạch tỷ lệ 1/500",
    "Đấu nối hạ tầng kỹ thuật",
    "Môi trường",
    "Thẩm định BCNCKT và phê duyệt dự án",
    "Thẩm định thiết kế sau phê duyệt dự án",
    "Thẩm định thiết kế hệ thống PCCC",
    "Giấy phép xây dựng/ Thông báo khởi công",
  ];
  return {
    nodes: titles.map((title, index) => ({
      id: `cp${index + 1}`,
      code: `CP${index + 1}`,
      parentId: "",
      title,
      description: "",
      legalBasis: "",
      order: index + 1,
      active: true,
    })),
  };
}

function publicProjectWorkflowTemplate(data) {
  const roadmap = publicSettings(data, defaultRoadmap());
  return {
    revision: roadmap.revision,
    updatedAt: roadmap.updatedAt,
    nodes: (Array.isArray(roadmap.nodes) ? roadmap.nodes : []).map(node => ({
      id: String(node.id || ""),
      code: String(node.code || ""),
      title: canonicalRoadmapNodeTitle(node),
      active: node.active !== false,
      workItems: (Array.isArray(node.workItems) ? node.workItems : []).map(item => ({
        id: String(item.id || ""),
        key: String(item.key || item.id || ""),
        title: String(item.title || ""),
        legalBasis: String(item.legalBasis || ""),
        completionRequirement: String(item.completionRequirement || ""),
        templateRef: String(item.templateRef || ""),
        assetIds: Array.isArray(item.assetIds) ? [...new Set(item.assetIds.map(String))] : [],
        ...canonicalWorkItemFlags(node, item),
        active: item.active !== false,
        order: Number.isInteger(item.order) ? item.order : 0,
      })),
    })),
  };
}

async function getDefaultProjectWorkflowTemplate({ db, actor }) {
  assertPermission(actor, PERMISSIONS.PROJECT_CREATE, "Bạn không có quyền tạo dự án.");
  const snapshot = await settingsRef(db, "roadmap").get();
  return publicProjectWorkflowTemplate(snapshot.exists ? snapshot.data() : null);
}

function defaultTaxonomy() {
  return { documentTypes: [], fields: [], statuses: [...TAXONOMY_STATUS_CODES] };
}

function defaultNotifications() {
  return {
    reminderDays: [7, 3, 1],
    escalationDays: 3,
    templates: [
      { key: "deadline_reminder", subject: "Nhắc deadline công việc", body: "Đầu việc {{workItem}} sẽ đến hạn vào {{deadline}}.", enabled: true },
      { key: "deadline_overdue", subject: "Đầu việc quá hạn", body: "Đầu việc {{workItem}} đã quá hạn {{daysOverdue}} ngày.", enabled: true },
    ],
  };
}

function defaultAi() {
  return { systemPrompt: "", style: "professional", model: DEFAULT_AI_MODEL, ragResources: [] };
}

function normalizeRoadmapNodes(value) {
  if (!Array.isArray(value) || value.length > MAX_ROADMAP_NODES) {
    fail("invalid-argument", "Roadmap nodes are invalid.");
  }
  const seenIds = new Set();
  const seenCodes = new Set();
  const nodes = value.map((raw, index) => {
    const item = asObject(raw, "Roadmap node");
    const nodeId = id(item.id || `roadmap_${index + 1}`, "Roadmap node id", 80);
    const code = text(item.code, "Roadmap code", 40, { required: true });
    if (!/^[A-Za-z0-9]+(?:[.-][A-Za-z0-9]+)*$/.test(code)) {
      fail("invalid-argument", "Roadmap code is invalid.");
    }
    if (seenIds.has(nodeId) || seenCodes.has(code.toLowerCase())) {
      fail("invalid-argument", "Roadmap nodes must have unique ids and codes.");
    }
    seenIds.add(nodeId);
    seenCodes.add(code.toLowerCase());
    const parentId = item.parentId ? id(item.parentId, "Roadmap parent id", 80) : "";
    const order = Number(item.order);
    if (!Number.isInteger(order) || order < 0 || order > 10_000) fail("invalid-argument", "Roadmap order is invalid.");
    const rawAssetIds = Array.isArray(item.assetIds) ? item.assetIds : [];
    if (rawAssetIds.length > MAX_ROADMAP_ASSETS_PER_NODE) fail("invalid-argument", "Roadmap node has too many template assets.");
    const rawWorkItems = Array.isArray(item.workItems) ? item.workItems : [];
    if (rawWorkItems.length > MAX_ROADMAP_WORK_ITEMS_PER_NODE) fail("invalid-argument", "Roadmap node has too many work items.");
    const workItemIds = new Set();
    const workItemKeys = new Set();
    const workItems = rawWorkItems.map((rawWorkItem, workItemIndex) => {
      const workItem = asObject(rawWorkItem, "Roadmap work item");
      const workItemId = id(workItem.id || `${nodeId}_item_${workItemIndex + 1}`, "Roadmap work item id", 120);
      const workItemKey = text(workItem.key || workItemId, "Roadmap work item key", 160, { required: true });
      if (workItemIds.has(workItemId)) fail("invalid-argument", "Roadmap work item ids must be unique.");
      if (workItemKeys.has(workItemKey.toLowerCase())) fail("invalid-argument", "Roadmap work item keys must be unique.");
      workItemIds.add(workItemId);
      workItemKeys.add(workItemKey.toLowerCase());
      const parentWorkItemId = workItem.parentId ? id(workItem.parentId, "Roadmap work item parent id", 120) : "";
      const itemOrder = Number(workItem.order);
      if (!Number.isInteger(itemOrder) || itemOrder < 0 || itemOrder > 100_000) fail("invalid-argument", "Roadmap work item order is invalid.");
      const context = String(workItem.context || "both").trim();
      if (!["both", "kcn", "non-kcn"].includes(context)) fail("invalid-argument", "Roadmap work item context is invalid.");
      const rawWorkItemAssetIds = Array.isArray(workItem.assetIds) ? workItem.assetIds : [];
      if (rawWorkItemAssetIds.length > MAX_ROADMAP_ASSETS_PER_NODE) fail("invalid-argument", "Roadmap work item has too many template assets.");
      return {
        id: workItemId,
        key: workItemKey,
        parentId: parentWorkItemId,
        title: text(workItem.title ?? workItem.text, "Roadmap work item title", 500, { required: true }),
        legalBasis: text(workItem.legalBasis ?? workItem.lawBasis, "Roadmap work item legal basis", 1_500, { multiline: true }),
        completionRequirement: text(workItem.completionRequirement, "Roadmap completion requirement", 120),
        templateRef: text(workItem.templateRef, "Roadmap template reference", 500),
        assetIds: [...new Set(rawWorkItemAssetIds.map(asset => id(asset, "Roadmap work item template asset", 360)))],
        ...canonicalWorkItemFlags({ code }, workItem),
        context,
        order: itemOrder,
        active: workItem.active !== false,
      };
    });
    workItems.forEach(workItem => {
      if (workItem.parentId && (!workItemIds.has(workItem.parentId) || workItem.parentId === workItem.id)) {
        fail("invalid-argument", "Roadmap work item parent is invalid.");
      }
      const ancestors = new Set([workItem.id]);
      let current = workItem;
      while (current.parentId) {
        if (ancestors.has(current.parentId)) fail("invalid-argument", "Roadmap work items cannot contain a cycle.");
        ancestors.add(current.parentId);
        current = workItems.find(candidate => candidate.id === current.parentId);
        if (!current) break;
      }
    });
    return {
      id: nodeId,
      code,
      parentId,
      title: text(item.title, "Roadmap title", 240, { required: true }),
      description: text(item.description, "Roadmap description", 1_500, { multiline: true }),
      legalBasis: text(item.legalBasis, "Roadmap legal basis", 500, { multiline: true }),
      assetIds: [...new Set(rawAssetIds.map(asset => id(asset, "Roadmap template asset", 360)))],
      workItems: workItems.sort((left, right) => left.order - right.order || left.id.localeCompare(right.id)),
      order,
      active: item.active !== false,
    };
  });
  const ids = new Set(nodes.map(node => node.id));
  if (nodes.reduce((total, node) => total + node.assetIds.length + node.workItems.reduce((sum, workItem) => sum + workItem.assetIds.length, 0), 0) > MAX_ROADMAP_ASSETS) {
    fail("invalid-argument", "Roadmap has too many template assets.");
  }
  if (nodes.reduce((total, node) => total + node.workItems.length, 0) > MAX_ROADMAP_WORK_ITEMS) {
    fail("invalid-argument", "Roadmap has too many work items.");
  }
  nodes.forEach(node => {
    if (node.parentId && (!ids.has(node.parentId) || node.parentId === node.id)) {
      fail("invalid-argument", "Roadmap parent is invalid.");
    }
    const ancestors = new Set([node.id]);
    let current = node;
    while (current.parentId) {
      if (ancestors.has(current.parentId)) fail("invalid-argument", "Roadmap cannot contain a cycle.");
      ancestors.add(current.parentId);
      current = nodes.find(candidate => candidate.id === current.parentId);
      if (!current) break;
    }
  });
  return nodes.sort((left, right) => left.order - right.order || left.code.localeCompare(right.code, "vi"));
}

function normalizeTaxonomy(value) {
  const input = asObject(value, "Taxonomy");
  const list = (raw, label, maximum) => {
    if (!Array.isArray(raw) || raw.length > maximum) fail("invalid-argument", `${label} is invalid.`);
    const result = [];
    const seen = new Set();
    raw.forEach(item => {
      const value = text(item, label, 100, { required: true });
      const key = value.toLocaleLowerCase("vi");
      if (!seen.has(key)) {
        seen.add(key);
        result.push(value);
      }
    });
    return result;
  };
  return {
    documentTypes: list(input.documentTypes || [], "Document types", 80),
    fields: list(input.fields || [], "Fields", 80),
    // Lifecycle values are system codes, not a user-managed legal taxonomy.
    statuses: [...TAXONOMY_STATUS_CODES],
  };
}

function normalizeNotifications(value) {
  const input = asObject(value, "Notification settings");
  if (!Array.isArray(input.reminderDays) || input.reminderDays.length > 10) {
    fail("invalid-argument", "Reminder days are invalid.");
  }
  const reminderDays = [...new Set(input.reminderDays.map(Number))]
    .filter(day => Number.isInteger(day) && day >= 0 && day <= 365)
    .sort((left, right) => right - left);
  if (reminderDays.length !== input.reminderDays.length) fail("invalid-argument", "Reminder days are invalid.");
  const escalationDays = Number(input.escalationDays);
  if (!Number.isInteger(escalationDays) || escalationDays < 1 || escalationDays > 365) {
    fail("invalid-argument", "Escalation days are invalid.");
  }
  if (!Array.isArray(input.templates) || input.templates.length > 20) {
    fail("invalid-argument", "Notification templates are invalid.");
  }
  const keys = new Set();
  const templates = input.templates.map(template => {
    const item = asObject(template, "Notification template");
    const key = id(item.key, "Notification key", 60);
    if (keys.has(key)) fail("invalid-argument", "Notification template keys must be unique.");
    keys.add(key);
    return {
      key,
      subject: text(item.subject, "Notification subject", 240, { required: true }),
      body: text(item.body, "Notification body", 4_000, { required: true, multiline: true }),
      enabled: item.enabled !== false,
    };
  });
  return { reminderDays, escalationDays, templates };
}

function normalizeAi(value) {
  const input = asObject(value, "AI settings");
  const style = String(input.style || "professional").trim();
  if (!AI_STYLES.includes(style)) fail("invalid-argument", "AI style is invalid.");
  const model = text(input.model, "AI model", 160);
  if (model && !/^[A-Za-z0-9._:/-]+$/.test(model)) fail("invalid-argument", "AI model is invalid.");
  if (model && !allowedAiModels().includes(model)) fail("invalid-argument", "AI model is not allowed by this environment.");
  if (!Array.isArray(input.ragResources) || input.ragResources.length > 200) {
    fail("invalid-argument", "AI knowledge resources are invalid.");
  }
  return {
    systemPrompt: text(input.systemPrompt, "AI system prompt", 8_000, { multiline: true }),
    style,
    model,
    ragResources: [...new Set(input.ragResources.map(resource => id(resource, "AI knowledge resource", 360)))],
  };
}

function permissionForSetting(scope) {
  const mapping = {
    taxonomy: PERMISSIONS.ROADMAP_MANAGE,
    notifications: PERMISSIONS.NOTIFICATION_MANAGE,
    ai: PERMISSIONS.AI_GOVERNANCE_MANAGE,
  };
  return mapping[scope] || null;
}

function normalizerForSetting(scope) {
  return { taxonomy: normalizeTaxonomy, notifications: normalizeNotifications, ai: normalizeAi }[scope] || null;
}

async function getGovernanceOverview({ db, actor }) {
  assertPermission(actor, PERMISSIONS.WORKSPACE_ACCESS, "Workspace access is required.");
  assertOneOfPermissions(actor, [
    PERMISSIONS.ROADMAP_MANAGE,
    PERMISSIONS.NOTIFICATION_MANAGE,
    PERMISSIONS.AI_GOVERNANCE_MANAGE,
    PERMISSIONS.ORG_STRUCTURE_MANAGE,
    PERMISSIONS.PROJECT_ACCESS_MANAGE,
    PERMISSIONS.AUDIT_VIEW,
    PERMISSIONS.ANALYTICS_VIEW,
  ], "Governance access is required.");
  const can = permission => hasPermission(actor, permission);
  const reads = await Promise.all([
    can(PERMISSIONS.ROADMAP_MANAGE) ? settingsRef(db, "roadmap").get() : null,
    can(PERMISSIONS.ROADMAP_MANAGE) ? settingsRef(db, "taxonomy").get() : null,
    can(PERMISSIONS.NOTIFICATION_MANAGE) ? settingsRef(db, "notifications").get() : null,
    can(PERMISSIONS.AI_GOVERNANCE_MANAGE) ? settingsRef(db, "ai").get() : null,
    can(PERMISSIONS.ORG_STRUCTURE_MANAGE) ? db.collection(COLLECTIONS.departments).limit(MAX_DEPARTMENTS).get() : null,
    can(PERMISSIONS.PROJECT_ACCESS_MANAGE) ? db.collection(COLLECTIONS.projectAccess).limit(MAX_PROJECT_ACCESS).get() : null,
  ]);
  const [roadmapSnapshot, taxonomySnapshot, notificationSnapshot, aiSnapshot, departmentsSnapshot, accessSnapshot] = reads;
  let projects = [];
  if (can(PERMISSIONS.PROJECT_ACCESS_MANAGE)) {
    const stateSnapshot = await db.doc(APP_STATE_PATH).get();
    projects = stateSnapshot.exists && Array.isArray(stateSnapshot.data()?.projects)
      ? stateSnapshot.data().projects.map(project => ({
        id: String(project?.id || ""),
        code: String(project?.code || ""),
        name: String(project?.name || ""),
      })).filter(project => project.id)
      : [];
  }
  const roadmap = roadmapSnapshot ? publicSettings(roadmapSnapshot.exists ? roadmapSnapshot.data() : null, defaultRoadmap()) : null;
  const taxonomy = taxonomySnapshot ? publicSettings(taxonomySnapshot.exists ? taxonomySnapshot.data() : null, defaultTaxonomy()) : null;
  const notifications = notificationSnapshot ? publicSettings(notificationSnapshot.exists ? notificationSnapshot.data() : null, defaultNotifications()) : null;
  const ai = aiSnapshot ? publicSettings(aiSnapshot.exists ? aiSnapshot.data() : null, defaultAi()) : null;
  const resourceIds = [...new Set([
    ...(roadmap?.nodes || []).flatMap(node => Array.isArray(node.assetIds) ? node.assetIds : []),
    ...(ai?.ragResources || []),
  ])];
  const resourceSnapshots = await Promise.all(resourceIds.map(resourceId => (
    db.collection(COLLECTIONS.sharedResources).doc(resourceId).get()
  )));
  const resources = resourceSnapshots.filter(snapshot => snapshot.exists).map(snapshot => {
    const data = snapshot.data() || {};
    const file = data.file && typeof data.file === "object" ? data.file : {};
    return {
      id: snapshot.id,
      title: String(data.title || file.name || snapshot.id),
      type: String(data.type || ""),
      stage: String(data.stage || ""),
      file: {
        id: String(file.id || ""),
        name: String(file.name || ""),
        contentType: String(file.contentType || ""),
        size: Number.isSafeInteger(file.size) ? file.size : 0,
      },
    };
  });
  return {
    capabilities: {
      roadmap: can(PERMISSIONS.ROADMAP_MANAGE),
      scheduleTemplate: can(PERMISSIONS.SCHEDULE_TEMPLATE_MANAGE),
      taxonomy: can(PERMISSIONS.ROADMAP_MANAGE),
      notifications: can(PERMISSIONS.NOTIFICATION_MANAGE),
      ai: can(PERMISSIONS.AI_GOVERNANCE_MANAGE),
      organization: can(PERMISSIONS.ORG_STRUCTURE_MANAGE),
      projectAccess: can(PERMISSIONS.PROJECT_ACCESS_MANAGE),
      audit: can(PERMISSIONS.AUDIT_VIEW),
      analytics: can(PERMISSIONS.ANALYTICS_VIEW),
    },
    roadmap,
    taxonomy,
    notifications,
    ai,
    allowedAiModels: allowedAiModels(),
    resources,
    departments: departmentsSnapshot ? departmentsSnapshot.docs.map(snapshot => publicDepartment(snapshot.id, snapshot.data()))
      .sort((left, right) => left.name.localeCompare(right.name, "vi")) : [],
    projectAccess: accessSnapshot ? accessSnapshot.docs.map(snapshot => publicProjectAccess(snapshot.id, snapshot.data()))
      .sort((left, right) => left.projectId.localeCompare(right.projectId, "vi") || left.uid.localeCompare(right.uid)) : [],
    projects,
  };
}

async function getLegalTaxonomy({ db, actor }) {
  assertPermission(actor, PERMISSIONS.WORKSPACE_ACCESS, "Workspace access is required.");
  const snapshot = await settingsRef(db, "taxonomy").get();
  const taxonomy = publicSettings(snapshot.exists ? snapshot.data() : null, defaultTaxonomy());
  return {
    revision: taxonomy.revision,
    documentTypes: Array.isArray(taxonomy.documentTypes) ? taxonomy.documentTypes : [],
    fields: Array.isArray(taxonomy.fields) ? taxonomy.fields : [],
  };
}

async function saveRoadmap({ db, actor, nodes, expectedRevision, reason, revisionName: requestedRevisionName = "", now = Timestamp.now() }) {
  assertPermission(actor, PERMISSIONS.ROADMAP_MANAGE, "Roadmap management permission is required.");
  const normalizedNodes = normalizeRoadmapNodes(nodes);
  const expected = revision(expectedRevision);
  const normalizedReason = text(reason, "Reason", 500, { required: true, multiline: true });
  const normalizedRevisionName = revisionName(requestedRevisionName);
  const ref = settingsRef(db, "roadmap");
  let saved;
  await db.runTransaction(async transaction => {
    const snapshot = await transaction.get(ref);
    const actual = snapshot.exists ? safeSettingRevision(snapshot.data()) : 0;
    if (actual !== expected) fail("failed-precondition", "Roadmap changed in another session.", { expectedRevision: expected, actualRevision: actual });
    saved = {
      schemaVersion: 1,
      value: { nodes: normalizedNodes },
      revision: actual + 1,
      reason: normalizedReason,
      revisionName: normalizedRevisionName,
      updatedAt: now,
      updatedBy: actor.uid,
    };
    transaction.set(ref, saved, { merge: false });
    transaction.create(ref.collection("revisions").doc(String(actual + 1)), saved);
  });
  return publicSettings(saved, defaultRoadmap());
}

function publicRoadmapRevisionSummary(data) {
  return {
    revision: safeSettingRevision(data),
    reason: String(data?.reason || ""),
    revisionName: String(data?.revisionName || ""),
    updatedAt: iso(data?.updatedAt),
    updatedBy: String(data?.updatedBy || ""),
  };
}

async function renameRoadmapRevision({ db, actor, revision: requestedRevision, revisionName: requestedRevisionName, now = Timestamp.now() }) {
  assertPermission(actor, PERMISSIONS.ROADMAP_MANAGE, "Roadmap management permission is required.");
  const requested = revision(requestedRevision);
  if (requested < 1) fail("invalid-argument", "Revision lộ trình phải lớn hơn 0.");
  const normalizedRevisionName = revisionName(requestedRevisionName);
  const currentRef = settingsRef(db, "roadmap");
  const targetRef = currentRef.collection("revisions").doc(String(requested));
  let renamed;
  await db.runTransaction(async transaction => {
    const [currentSnapshot, targetSnapshot] = await Promise.all([
      transaction.get(currentRef),
      transaction.get(targetRef),
    ]);
    if (!targetSnapshot.exists) fail("not-found", "Không tìm thấy revision lộ trình.");
    renamed = {
      ...targetSnapshot.data(),
      revisionName: normalizedRevisionName,
      renamedAt: now,
      renamedBy: actor.uid,
    };
    transaction.set(targetRef, renamed, { merge: false });
    if (safeSettingRevision(currentSnapshot.data()) === requested) {
      transaction.set(currentRef, { ...currentSnapshot.data(), revisionName: normalizedRevisionName }, { merge: false });
    }
  });
  return publicRoadmapRevisionSummary(renamed);
}

async function listRoadmapRevisions({ db, actor }) {
  assertOneOfPermissions(
    actor,
    [PERMISSIONS.ROADMAP_MANAGE, PERMISSIONS.SCHEDULE_TEMPLATE_MANAGE],
    "Bạn không có quyền xem lịch sử Mẫu lộ trình.",
  );
  const snapshot = await settingsRef(db, "roadmap").collection("revisions").get();
  return snapshot.docs
    .map(document => publicRoadmapRevisionSummary(document.data()))
    .filter(item => item.revision > 0)
    .sort((left, right) => right.revision - left.revision);
}

async function getRoadmapRevision({ db, actor, revision: requestedRevision }) {
  assertPermission(actor, PERMISSIONS.ROADMAP_MANAGE, "Roadmap management permission is required.");
  const requested = revision(requestedRevision);
  if (requested < 1) fail("invalid-argument", "Revision lộ trình phải lớn hơn 0.");
  const snapshot = await settingsRef(db, "roadmap").collection("revisions").doc(String(requested)).get();
  if (!snapshot.exists) fail("not-found", "Không tìm thấy revision lộ trình.");
  return publicSettings(snapshot.data(), defaultRoadmap());
}

async function deleteRoadmapRevision({ db, actor, revision: requestedRevision }) {
  assertPermission(actor, PERMISSIONS.ROADMAP_MANAGE, "Roadmap management permission is required.");
  const requested = revision(requestedRevision);
  if (requested < 1) fail("invalid-argument", "Revision lộ trình phải lớn hơn 0.");
  const ref = settingsRef(db, "roadmap");
  const revisionDocument = ref.collection("revisions").doc(String(requested));
  const scheduleTemplateDocument = db.collection(COLLECTIONS.scheduleTemplates).doc("default");
  const scheduleTemplateRevisions = scheduleTemplateDocument.collection("revisions");
  await db.runTransaction(async transaction => {
    const [currentSnapshot, revisionSnapshot, scheduleTemplateSnapshot, scheduleRevisionSnapshots] = await Promise.all([
      transaction.get(ref),
      transaction.get(revisionDocument),
      transaction.get(scheduleTemplateDocument),
      transaction.get(scheduleTemplateRevisions),
    ]);
    if (!revisionSnapshot.exists) fail("not-found", "Không tìm thấy revision lộ trình.");
    if (safeSettingRevision(currentSnapshot.data()) === requested) {
      fail("failed-precondition", "Không thể xóa revision lộ trình đang được áp dụng.");
    }
    const currentScheduleUsesRevision = scheduleTemplateSnapshot.exists &&
      scheduleTemplateSnapshot.data()?.roadmapRevision === requested;
    const historicalScheduleUsesRevision = scheduleRevisionSnapshots.docs.some(document =>
      document.data()?.roadmapRevision === requested,
    );
    if (currentScheduleUsesRevision || historicalScheduleUsesRevision) {
      fail("failed-precondition", "Không thể xóa revision lộ trình đang được Mẫu tiến độ sử dụng.");
    }
    transaction.delete(revisionDocument);
  });
  return { revision: requested };
}

async function saveGovernanceSetting({ db, actor, scope, value, expectedRevision, reason, now = Timestamp.now() }) {
  const normalizedScope = String(scope || "").trim();
  const permission = permissionForSetting(normalizedScope);
  const normalize = normalizerForSetting(normalizedScope);
  if (!permission || !normalize || !GOVERNANCE_SETTING_IDS.includes(normalizedScope)) {
    fail("invalid-argument", "Governance setting scope is invalid.");
  }
  assertPermission(actor, permission, "Governance management permission is required.");
  const normalizedValue = normalize(value);
  const expected = revision(expectedRevision);
  const normalizedReason = text(reason, "Reason", 500, { required: true, multiline: true });
  const ref = settingsRef(db, normalizedScope);
  let saved;
  await db.runTransaction(async transaction => {
    const snapshot = await transaction.get(ref);
    const actual = snapshot.exists ? safeSettingRevision(snapshot.data()) : 0;
    if (actual !== expected) fail("failed-precondition", "Governance setting changed in another session.", { expectedRevision: expected, actualRevision: actual });
    saved = {
      schemaVersion: 1,
      value: normalizedValue,
      revision: actual + 1,
      reason: normalizedReason,
      updatedAt: now,
      updatedBy: actor.uid,
    };
    transaction.set(ref, saved, { merge: false });
  });
  const fallback = normalizedScope === "taxonomy" ? defaultTaxonomy() : normalizedScope === "notifications" ? defaultNotifications() : defaultAi();
  return publicSettings(saved, fallback);
}

function publicDepartment(docId, data = {}) {
  return {
    id: String(data.id || docId || ""),
    code: String(data.code || ""),
    name: String(data.name || ""),
    parentId: String(data.parentId || ""),
    managerUid: String(data.managerUid || ""),
    deputyUid: String(data.deputyUid || ""),
    active: data.active !== false,
    revision: safeSettingRevision(data),
    updatedAt: iso(data.updatedAt),
    updatedBy: String(data.updatedBy || ""),
  };
}

function normalizeDepartment(value) {
  const input = asObject(value, "Department");
  const departmentId = input.id ? id(input.id, "Department id", 80) : `dept_${crypto.randomBytes(9).toString("hex")}`;
  const code = text(input.code, "Department code", 40, { required: true });
  if (!/^[A-Za-z0-9._-]+$/.test(code)) fail("invalid-argument", "Department code is invalid.");
  return {
    id: departmentId,
    code,
    name: text(input.name, "Department name", 160, { required: true }),
    parentId: input.parentId ? id(input.parentId, "Department parent", 80) : "",
    managerUid: input.managerUid ? id(input.managerUid, "Department manager", 128) : "",
    deputyUid: input.deputyUid ? id(input.deputyUid, "Department deputy", 128) : "",
    active: input.active !== false,
    expectedRevision: revision(input.expectedRevision),
  };
}

async function saveDepartment({ db, actor, input, now = Timestamp.now() }) {
  assertPermission(actor, PERMISSIONS.ORG_STRUCTURE_MANAGE, "Organization structure permission is required.");
  const normalized = normalizeDepartment(input);
  const ref = db.collection(COLLECTIONS.departments).doc(normalized.id);
  let saved;
  await db.runTransaction(async transaction => {
    const snapshot = await transaction.get(ref);
    const actual = snapshot.exists ? safeSettingRevision(snapshot.data()) : 0;
    if (actual !== normalized.expectedRevision) {
      fail("failed-precondition", "Department changed in another session.", { expectedRevision: normalized.expectedRevision, actualRevision: actual });
    }
    if (normalized.parentId) {
      const parentSnapshot = await transaction.get(db.collection(COLLECTIONS.departments).doc(normalized.parentId));
      if (!parentSnapshot.exists || normalized.parentId === normalized.id) fail("invalid-argument", "Department parent is invalid.");
      const seen = new Set([normalized.id]);
      let parent = parentSnapshot.data() || {};
      while (parent?.parentId) {
        const parentId = String(parent.parentId || "");
        if (!parentId || seen.has(parentId)) fail("invalid-argument", "Department hierarchy cannot contain a cycle.");
        seen.add(parentId);
        const ancestorSnapshot = await transaction.get(db.collection(COLLECTIONS.departments).doc(parentId));
        if (!ancestorSnapshot.exists) fail("invalid-argument", "Department parent is invalid.");
        parent = ancestorSnapshot.data() || {};
      }
    }
    if (normalized.managerUid && normalized.managerUid === normalized.deputyUid) {
      fail("invalid-argument", "Department manager and deputy must be different.");
    }
    for (const memberUid of [normalized.managerUid, normalized.deputyUid].filter(Boolean)) {
      const memberSnapshot = await transaction.get(db.collection(COLLECTIONS.members).doc(memberUid));
      if (!memberSnapshot.exists || memberSnapshot.data()?.status !== "active") {
        fail("invalid-argument", "Department leadership member is invalid.");
      }
    }
    saved = {
      schemaVersion: 1,
      id: normalized.id,
      code: normalized.code,
      name: normalized.name,
      parentId: normalized.parentId,
      managerUid: normalized.managerUid,
      deputyUid: normalized.deputyUid,
      active: normalized.active,
      revision: actual + 1,
      createdAt: snapshot.exists ? snapshot.data()?.createdAt || now : now,
      createdBy: snapshot.exists ? String(snapshot.data()?.createdBy || actor.uid) : actor.uid,
      updatedAt: now,
      updatedBy: actor.uid,
    };
    transaction.set(ref, saved, { merge: false });
  });
  return publicDepartment(normalized.id, saved);
}

function projectAccessId(projectId, uid) {
  const digest = crypto.createHash("sha256").update(`${projectId}\n${uid}`, "utf8").digest("hex").slice(0, 40);
  return `pa_${digest}`;
}

function publicProjectAccess(docId, data = {}) {
  return {
    id: String(data.id || docId || ""),
    projectId: String(data.projectId || ""),
    uid: String(data.uid || ""),
    role: PROJECT_ACCESS_ROLES.includes(data.role) ? data.role : "viewer",
    revision: safeSettingRevision(data),
    updatedAt: iso(data.updatedAt),
    updatedBy: String(data.updatedBy || ""),
  };
}

function normalizeProjectAccess(value) {
  const input = asObject(value, "Project access");
  const projectId = normalizeProjectId(input.projectId);
  const uid = id(input.uid, "Member id", 128);
  const role = String(input.role || "").trim();
  if (!PROJECT_ACCESS_ROLES.includes(role)) fail("invalid-argument", "Project access role is invalid.");
  return { projectId, uid, role, expectedRevision: revision(input.expectedRevision) };
}

async function assertExistingProject(transaction, db, projectId) {
  const stateSnapshot = await transaction.get(db.doc(APP_STATE_PATH));
  const projects = stateSnapshot.exists && Array.isArray(stateSnapshot.data()?.projects) ? stateSnapshot.data().projects : [];
  if (!projects.some(project => String(project?.id || "").trim() === projectId)) {
    fail("not-found", "Project does not exist.");
  }
}

async function saveProjectAccess({ db, actor, input, now = Timestamp.now() }) {
  assertPermission(actor, PERMISSIONS.PROJECT_ACCESS_MANAGE, "Project access management permission is required.");
  const normalized = normalizeProjectAccess(input);
  const docId = projectAccessId(normalized.projectId, normalized.uid);
  const ref = db.collection(COLLECTIONS.projectAccess).doc(docId);
  let saved;
  await db.runTransaction(async transaction => {
    const [snapshot, memberSnapshot] = await Promise.all([
      transaction.get(ref),
      transaction.get(db.collection(COLLECTIONS.members).doc(normalized.uid)),
    ]);
    await assertExistingProject(transaction, db, normalized.projectId);
    if (!memberSnapshot.exists || memberSnapshot.data()?.status !== "active") fail("invalid-argument", "Project member is invalid.");
    const actual = snapshot.exists ? safeSettingRevision(snapshot.data()) : 0;
    if (actual !== normalized.expectedRevision) {
      fail("failed-precondition", "Project access changed in another session.", { expectedRevision: normalized.expectedRevision, actualRevision: actual });
    }
    saved = {
      schemaVersion: 1,
      id: docId,
      projectId: normalized.projectId,
      uid: normalized.uid,
      role: normalized.role,
      revision: actual + 1,
      createdAt: snapshot.exists ? snapshot.data()?.createdAt || now : now,
      createdBy: snapshot.exists ? String(snapshot.data()?.createdBy || actor.uid) : actor.uid,
      updatedAt: now,
      updatedBy: actor.uid,
    };
    transaction.set(ref, saved, { merge: false });
  });
  return publicProjectAccess(docId, saved);
}

async function removeProjectAccess({ db, actor, projectId, uid, expectedRevision, now = Timestamp.now() }) {
  assertPermission(actor, PERMISSIONS.PROJECT_ACCESS_MANAGE, "Project access management permission is required.");
  const normalizedProjectId = normalizeProjectId(projectId);
  const normalizedUid = id(uid, "Member id", 128);
  const expected = revision(expectedRevision);
  const docId = projectAccessId(normalizedProjectId, normalizedUid);
  const ref = db.collection(COLLECTIONS.projectAccess).doc(docId);
  await db.runTransaction(async transaction => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists) fail("not-found", "Project access does not exist.");
    const actual = safeSettingRevision(snapshot.data());
    if (actual !== expected) fail("failed-precondition", "Project access changed in another session.", { expectedRevision: expected, actualRevision: actual });
    transaction.delete(ref);
  });
  return { id: docId, projectId: normalizedProjectId, uid: normalizedUid, removedAt: iso(now) };
}

async function hasProjectEditorAccess({ db, projectId, uid, transaction = null }) {
  return hasProjectRolePermission({
    db,
    projectId,
    uid,
    permission: PERMISSIONS.PROJECT_UPDATE,
    transaction,
  });
}

async function hasProjectRolePermission({ db, projectId, uid, permission, transaction = null }) {
  if (!PROJECT_SCOPED_PERMISSION_SET.has(permission)) return false;
  const ref = db.collection(COLLECTIONS.projectAccess).doc(projectAccessId(normalizeProjectId(projectId), id(uid, "Member id", 128)));
  const snapshot = transaction ? await transaction.get(ref) : await ref.get();
  if (!snapshot.exists) return false;
  const role = String(snapshot.data()?.role || "").trim();
  if (!PROJECT_ACCESS_ROLES.includes(role)) return false;
  const policy = await loadRolePolicy(db, role, { transaction });
  return hasPermission({ role, permissions: policy.permissions }, permission);
}

async function listMyProjectAccess({ db, actor }) {
  assertPermission(actor, PERMISSIONS.WORKSPACE_ACCESS, "Workspace access is required.");
  const snapshot = await db.collection(COLLECTIONS.projectAccess)
    .where("uid", "==", actor.uid)
    .limit(MAX_PROJECT_ACCESS)
    .get();
  return {
    grants: (await Promise.all(snapshot.docs.map(async document => {
      const grant = publicProjectAccess(document.id, document.data());
      const policy = await loadRolePolicy(db, grant.role);
      return {
        ...grant,
        permissions: policy.permissions.filter(permission => PROJECT_SCOPED_PERMISSION_SET.has(permission)),
      };
    }))).sort((left, right) => left.projectId.localeCompare(right.projectId, "vi")),
  };
}

function auditPublic(docId, data = {}) {
  return {
    id: docId,
    actorUid: String(data.actorUid || ""),
    actorEmail: String(data.actorEmail || ""),
    actorRole: String(data.actorRole || ""),
    action: String(data.action || ""),
    targetUid: data.targetUid ? String(data.targetUid) : "",
    requestIp: data.requestIp ? String(data.requestIp) : "",
    requestId: data.requestId ? String(data.requestId) : "",
    metadata: data.metadata && typeof data.metadata === "object" ? data.metadata : {},
    createdAt: iso(data.createdAt),
  };
}

async function listAuditEvents({ db, actor, pageSize = 50, cursor = "", action = "" }) {
  assertPermission(actor, PERMISSIONS.AUDIT_VIEW, "Audit view permission is required.");
  const limit = Number(pageSize);
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_AUDIT_PAGE) fail("invalid-argument", "Audit page size is invalid.");
  const actionFilter = text(action, "Audit action", 120);
  let query = db.collection(COLLECTIONS.audit).orderBy("createdAt", "desc").limit(limit + 1);
  if (cursor) {
    const cursorSnapshot = await db.collection(COLLECTIONS.audit).doc(id(cursor, "Audit cursor", 200)).get();
    if (cursorSnapshot.exists) query = query.startAfter(cursorSnapshot);
  }
  const snapshot = await query.get();
  const events = snapshot.docs
    .map(document => auditPublic(document.id, document.data()))
    .filter(event => !actionFilter || event.action.includes(actionFilter));
  const hasMore = events.length > limit;
  return { events: events.slice(0, limit), nextCursor: hasMore ? events[limit - 1]?.id || "" : "" };
}

function projectDeadline(project) {
  const values = Object.values(project?.deadlines || {}).map(value => new Date(value)).filter(date => !Number.isNaN(date.getTime()));
  return values.length ? new Date(Math.max(...values.map(date => date.getTime()))) : null;
}

function workItemDeadline(workItem) {
  const raw = String(workItem?.plannedDeadlineDate || workItem?.deadlineDate || workItem?.deadline || "").trim();
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date;
}

function isOpenWorkItem(workItem) {
  return !["checked_in", "completed", "not_applicable", "cancelled"].includes(String(workItem?.status || "").toLowerCase());
}

async function getExecutiveAnalytics({ db, actor, now = new Date() }) {
  assertPermission(actor, PERMISSIONS.ANALYTICS_VIEW, "Analytics view permission is required.");
  const stateSnapshot = await db.doc(APP_STATE_PATH).get();
  const projects = stateSnapshot.exists && Array.isArray(stateSnapshot.data()?.projects) ? stateSnapshot.data().projects : [];
  const workItemSnapshot = await db.collection(WORK_ITEMS_COLLECTION).limit(MAX_ANALYTICS_WORK_ITEMS).get();
  const activeProjects = projects.filter(project => !isArchivedProject(project));
  const activeProjectIds = new Set(activeProjects.map(project => String(project?.id || "").trim()).filter(Boolean));
  const projectMetrics = activeProjects.map(project => {
    const deadline = projectDeadline(project);
    const progress = Number(project?.progress || project?.completion || 0);
    const overdueDays = deadline && deadline.getTime() < now.getTime()
      ? Math.floor((now.getTime() - deadline.getTime()) / 86_400_000)
      : 0;
    return {
      projectId: String(project?.id || ""),
      code: String(project?.code || ""),
      name: String(project?.name || ""),
      deadline: deadline?.toISOString() || null,
      overdueDays,
      progress: Number.isFinite(progress) ? Math.max(0, Math.min(100, progress)) : 0,
      risk: overdueDays > 0 ? "overdue" : progress < 50 ? "watch" : "normal",
    };
  }).filter(item => item.projectId);
  const overdue = projectMetrics.filter(item => item.overdueDays > 0);
  const watch = projectMetrics.filter(item => item.risk === "watch");
  const bottlenecks = projectMetrics
    .filter(item => item.risk !== "normal")
    .sort((left, right) => right.overdueDays - left.overdueDays || left.progress - right.progress)
    .slice(0, 20);
  const procedureMap = new Map();
  workItemSnapshot.docs.forEach(document => {
    const item = { id: document.id, ...(document.data() || {}) };
    if (item.projectLifecycleStatus === "archived" || item.archived === true) return;
    if (item.projectId && !activeProjectIds.has(String(item.projectId))) return;
    const deadline = workItemDeadline(item);
    const stepId = Number(item.stepId);
    if (!isOpenWorkItem(item) || !deadline || deadline.getTime() >= now.getTime() || !Number.isInteger(stepId) || stepId < 1) return;
    const projectId = String(item.projectId || "");
    const key = `${projectId}:${stepId}`;
    const overdueDays = Math.max(1, Math.floor((now.getTime() - deadline.getTime()) / 86_400_000));
    const current = procedureMap.get(key) || { projectId, stepId, overdueItems: 0, maxOverdueDays: 0 };
    current.overdueItems += 1;
    current.maxOverdueDays = Math.max(current.maxOverdueDays, overdueDays);
    procedureMap.set(key, current);
  });
  const projectNames = new Map(activeProjects.map(project => [String(project?.id || ""), {
    code: String(project?.code || ""),
    name: String(project?.name || ""),
  }]));
  const procedureBottlenecks = [...procedureMap.values()]
    .map(item => ({ ...item, ...(projectNames.get(item.projectId) || {}) }))
    .sort((left, right) => right.maxOverdueDays - left.maxOverdueDays || right.overdueItems - left.overdueItems)
    .slice(0, 20);
  return {
    generatedAt: now.toISOString(),
    totals: {
      projects: activeProjects.length,
      overdueProjects: overdue.length,
      overdueWorkItems: procedureBottlenecks.reduce((total, item) => total + item.overdueItems, 0),
      watchProjects: watch.length,
    },
    bottlenecks,
    procedureBottlenecks,
  };
}

module.exports = {
  AI_STYLES,
  PROJECT_ACCESS_ROLES,
  allowedAiModels,
  deleteRoadmapRevision,
  getExecutiveAnalytics,
  getDefaultProjectWorkflowTemplate,
  getGovernanceOverview,
  getLegalTaxonomy,
  getRoadmapRevision,
  hasProjectEditorAccess,
  hasProjectRolePermission,
  listRoadmapRevisions,
  renameRoadmapRevision,
  listMyProjectAccess,
  listAuditEvents,
  projectAccessId,
  publicProjectWorkflowTemplate,
  removeProjectAccess,
  saveDepartment,
  saveGovernanceSetting,
  saveProjectAccess,
  saveRoadmap,
};
