"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const source = fs.readFileSync(path.join(root, "assets/js/admin-governance.js"), "utf8");
const styles = fs.readFileSync(path.join(root, "assets/css/auth-portal.css"), "utf8");
const fixture = fs.readFileSync(path.join(root, "scripts/fixtures/governance-ui.html"), "utf8");
const app = fs.readFileSync(path.join(root, "app.html"), "utf8");
const sharedResourceUpload = fs.readFileSync(path.join(root, "assets/js/shared-resource-upload.js"), "utf8");

assert.match(source, /do\s*\{[\s\S]*listWorkspaceMembers[\s\S]*\}\s*while\s*\(cursor/, "Governance must load every member page.");
assert.doesNotMatch(source, /recipients[.]multiple\s*=\s*true/, "Native multi-select must not return to Governance.");
assert.doesNotMatch(source, /governanceEscalationRecipient/, "Deadline alerts must not require manually selected recipients.");
assert.match(source, /governance[.]notifications[.]automaticRecipients/, "The alert screen must explain that assignees are notified automatically.");
assert.match(source, /allowedAiModels/, "The AI model picker must use the server allowlist.");
assert.match(source, /captureCurrentView\(\);\s*state[.]activeView/, "Changing tabs must preserve unsaved form values.");
assert.match(source, /dlegal:locale-change[\s\S]*captureCurrentView/, "Changing locale must preserve unsaved form values.");
assert.match(source, /state[.]pendingAction/, "Governance actions must reject duplicate submissions.");
assert.match(source, /window[.]confirm\(tr\('governance[.]roadmap[.]removeConfirm'/, "Destructive roadmap changes need confirmation.");
assert.match(source, /getSharedResourceDownloadUrl/, "Linked Governance resources must remain downloadable.");
assert.match(source, /className = 'sr-only';[\s\S]*type = 'file'/, "Native file inputs must be visually replaced.");
assert.match(source, /admin-governance-file-control/, "Governance file inputs must use the shared in-app file control surface.");
assert.match(source, /admin-governance-switch/, "Governance enabled settings must use an accessible switch control.");
assert.doesNotMatch(source, /governanceTaxonomyStatuses/, "Lifecycle status codes must not be editable as a legal taxonomy field.");
assert.doesNotMatch(source, /taxonomy:\s*\{[\s\S]{0,300}statuses:/, "The Admin draft must not retain an editable lifecycle status field.");
assert.match(source, /Danh mục này xuất hiện dưới dạng gợi ý khi người dùng thêm văn bản trong Thư viện\./, "Legal taxonomy must explain where users receive the updated values.");
assert.match(source, /RAG_CONTENT_TYPES[\s\S]*ragUnsupported/, "AI knowledge uploads must enforce formats the chat service can read.");

assert.match(styles, /[.]admin-governance-card [.]admin-icon-button\s*\{[\s\S]*min-width:\s*44px;[\s\S]*height:\s*44px;/, "Mobile icon controls must be at least 44px.");
assert.match(styles, /[.]admin-governance-card [.]auth-button\s*\{[\s\S]*min-height:\s*44px;/, "Mobile text controls must be at least 44px.");
assert.match(styles, /[.]admin-governance-tab\s*\{[\s\S]*min-height:\s*44px;/, "Mobile Governance tabs must be at least 44px.");
assert.match(styles, /[.]admin-governance-table\s*\{[\s\S]*table-layout:\s*fixed;/, "Roadmap columns need stable widths.");
assert.match(styles, /[.]admin-governance-file-control\s*\{[\s\S]*border:\s*1px dashed/, "Governance file pickers must use the app's dashed file-control treatment.");
assert.match(styles, /[.]admin-governance-switch input\s*\{[\s\S]*opacity:\s*0;/, "The switch must retain a real checkbox for keyboard and assistive technology access.");
assert.match(styles, /[.]admin-governance-switch input:checked \+ [.]admin-governance-switch-track/, "The switch must visibly represent its enabled state.");

assert.match(app, /<datalist id="sharedResourceUploadTypeOptions">/, "The Library upload form needs legal type suggestions from Governance.");
assert.match(app, /<datalist id="sharedResourceUploadFieldOptions">/, "The Library upload form needs legal field suggestions from Governance.");
assert.match(sharedResourceUpload, /getLegalTaxonomy/, "The user app must load the Admin-maintained legal taxonomy.");

assert.match(fixture, /id="governanceAdminRoot"/, "The visual regression fixture must expose the real Governance root.");
assert.match(fixture, /getGovernanceOverview/, "The visual regression fixture must follow the production RPC contract.");

console.log("Governance UI contract checks passed.");
