"use strict";

const REGION = "asia-southeast1";

const COLLECTIONS = Object.freeze({
  members: "dlegal_workspace_members",
  rolePolicies: "dlegal_role_policies",
  scheduleTemplates: "dlegal_schedule_templates",
  industrialZones: "dlegal_industrial_zones",
  governanceSettings: "dlegal_governance_settings",
  departments: "dlegal_departments",
  projectAccess: "dlegal_project_access",
  notifications: "dlegal_notifications",
  sharedResources: "dlegal_shared_resources",
  provisionJobs: "dlegal_user_provision_jobs",
  audit: "dlegal_access_audit",
});

const ALLOWED_DOMAINS = Object.freeze([
  "dacvn.com.vn",
  "dinco.com.vn",
]);

const ROLES = Object.freeze(["owner", "admin", "moderator", "editor", "viewer"]);
const MEMBER_STATUSES = Object.freeze(["pending", "active", "suspended"]);
const MANAGER_ROLES = Object.freeze(["owner", "admin"]);
const EDITOR_ROLES = Object.freeze(["owner", "admin", "moderator", "editor"]);
const ADMIN_ASSIGNABLE_ROLES = Object.freeze(["moderator", "editor", "viewer"]);

const TTL_DAYS = Object.freeze({
  provisionJob: 30,
  audit: 365,
});

const LIMITS = Object.freeze({
  displayName: 120,
  email: 254,
  reasonMin: 5,
  reasonMax: 500,
  importRows: 500,
  listPage: 100,
  idempotencyKey: 128,
});

module.exports = {
  REGION,
  COLLECTIONS,
  ALLOWED_DOMAINS,
  ROLES,
  MEMBER_STATUSES,
  MANAGER_ROLES,
  EDITOR_ROLES,
  ADMIN_ASSIGNABLE_ROLES,
  TTL_DAYS,
  LIMITS,
};
