"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const source = fs.readFileSync(path.join(root, "assets/js/admin-governance.js"), "utf8");
const catalog = fs.readFileSync(path.join(root, "assets/js/i18n-governance-catalog.js"), "utf8");
const styles = fs.readFileSync(path.join(root, "assets/css/auth-portal.css"), "utf8");
const fixture = fs.readFileSync(path.join(root, "scripts/fixtures/governance-ui.html"), "utf8");
const app = fs.readFileSync(path.join(root, "app.html"), "utf8");
const sharedResourceUpload = fs.readFileSync(path.join(root, "assets/js/shared-resource-upload.js"), "utf8");

assert.match(source, /do\s*\{[\s\S]*listWorkspaceMembers[\s\S]*\}\s*while\s*\(cursor/, "Governance must load every member page.");
assert.doesNotMatch(source, /recipients[.]multiple\s*=\s*true/, "Native multi-select must not return to Governance.");
assert.doesNotMatch(source, /governanceEscalationRecipient/, "Deadline alerts must not require manually selected recipients.");
assert.match(source, /governance[.]notifications[.]automaticRecipients/, "The alert screen must explain that assignees are notified automatically.");
assert.match(source, /allowedAiModels/, "The AI model picker must use the server allowlist.");
assert.match(source, /function captureDrafts\(\)/, "The single Governance workspace must preserve unsaved values from every visible group.");
assert.match(source, /dlegal:locale-change[\s\S]*captureDrafts/, "Changing locale must preserve unsaved Governance values.");
assert.doesNotMatch(source, /admin-governance-tab(?:bar|s)?\b|data-governance-view|activeView/, "Governance must not split its workspace into child tabs.");
assert.match(source, /admin-governance-section-list/, "Governance must render one compact configuration workspace with grouped content.");
assert.match(source, /const group = document[.]createElement\('section'\)/, "Every permitted Governance group must render as an always-visible section card.");
const governanceCardViews = [...source.matchAll(/\['([^']+)',\s*'fa-[^']+'/g)].map(([, view]) => view);
assert.deepEqual(governanceCardViews, ['roadmap', 'notifications', 'ai', 'projectAccess', 'audit', 'analytics'], "Advanced Administration must render only the six approved configuration areas.");
assert.doesNotMatch(source, /function renderTaxonomy|function saveTaxonomy|governanceTaxonomyDocumentTypes/, "Retired legal taxonomy controls must not remain in the Governance client.");
assert.doesNotMatch(source, /function renderOrganization|function saveDepartment|governanceDepartmentCode/, "Retired team structure controls must not remain in the Governance client.");
assert.doesNotMatch(catalog, /governance[.](taxonomy|organization)/, "Retired Governance labels must not remain in the translation catalog.");
assert.doesNotMatch(source, /HTMLDetailsElement|expandedSections|data-governance-section|document[.]addEventListener\('toggle'/, "Governance must not hide configuration behind disclosure controls.");
assert.match(source, /layoutColumns:\s*readGovernanceLayoutColumns\(\)/, "The workspace must retain the selected two- or three-column layout.");
assert.match(source, /set-governance-layout-2[\s\S]*set-governance-layout-3/, "The workspace must offer explicit two- and three-column layout actions.");
assert.match(source, /function effectiveGovernanceLayoutColumns\(\)[\s\S]*supportsGovernanceThreeColumns\(\)/, "The active layout control must reflect the columns actually available at the current viewport.");
assert.match(source, /classList[.]toggle\('is-active', effectiveColumns === columns\)/, "The active layout control must have a visible non-color-only state.");
assert.match(source, /window[.]matchMedia\?\.\('\(min-width: 1600px\)'\)\?\.addEventListener\?\.\('change'/, "Crossing the three-column breakpoint must refresh the active layout control.");
assert.match(source, /function runAction\(action, element\) \{[\s\S]*captureDrafts\(\);[\s\S]*if \(action === 'refresh-governance'\) return loadOverview\(\{ refreshMembers: true, preserveDrafts: true \}\)/, "Any Governance action, including refresh, must retain unsaved values.");
assert.match(source, /dlegal:governance-open[\s\S]*else \{ captureDrafts\(\); render\(\); \}/, "Returning to Governance must retain unsaved values.");
assert.match(source, /if \(action === 'load-audit'\)[\s\S]*if \(action === 'load-analytics'\)/, "Audit and analytics refresh actions must remain available in the unified workspace.");
assert.match(source, /state[.]pendingAction/, "Governance actions must reject duplicate submissions.");
assert.match(source, /window[.]confirm\(tr\('governance[.]roadmap[.]removeConfirm'/, "Destructive roadmap changes need confirmation.");
assert.match(source, /getSharedResourceDownloadUrl/, "Linked Governance resources must remain downloadable.");
assert.match(source, /className = 'sr-only';[\s\S]*type = 'file'/, "Native file inputs must be visually replaced.");
assert.match(source, /admin-governance-file-control/, "Governance file inputs must use the shared in-app file control surface.");
assert.match(source, /admin-governance-switch/, "Governance enabled settings must use an accessible switch control.");
assert.doesNotMatch(source, /governanceTaxonomyStatuses/, "Lifecycle status codes must not be editable as a legal taxonomy field.");
assert.doesNotMatch(source, /taxonomy:\s*\{[\s\S]{0,300}statuses:/, "The Admin draft must not retain an editable lifecycle status field.");
assert.match(source, /RAG_CONTENT_TYPES[\s\S]*ragUnsupported/, "AI knowledge uploads must enforce formats the chat service can read.");

assert.match(styles, /[.]admin-governance-card [.]admin-icon-button\s*\{[\s\S]*min-width:\s*44px;[\s\S]*height:\s*44px;/, "Mobile icon controls must be at least 44px.");
assert.match(styles, /[.]admin-governance-card [.]auth-button\s*\{[\s\S]*min-height:\s*44px;/, "Mobile text controls must be at least 44px.");
assert.doesNotMatch(styles, /[.]admin-governance-tab\b/, "Governance tab styles must be removed with the child tabs.");
assert.match(styles, /[.]admin-governance-section-headline\s*\{[\s\S]*grid-template-columns:\s*34px\s+minmax\(0,\s*1fr\)/, "Governance group icons must use the same 34px control scale as the rest of Admin.");
assert.match(styles, /@media\s*\(min-width:\s*1024px\)\s*\{[\s\S]*?[.]admin-governance-section-list\s*\{[\s\S]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/, "Desktop Governance content must stay visible in a two-column layout.");
assert.match(styles, /@media\s*\(min-width:\s*1600px\)\s*\{[\s\S]*?[.]admin-governance-section-list[.]is-columns-3\s*\{[\s\S]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/, "Very wide desktop workspaces must support an explicit three-column layout.");
assert.doesNotMatch(styles, /[.]admin-governance-section\[open\]|[.]admin-governance-section-summary/, "Governance cards must not depend on an open or closed state.");
assert.match(styles, /[.]admin-governance-section\s*\{[\s\S]*border-radius:\s*var\(--radius-card\);/, "Governance groups must use the shared card radius rather than a control radius.");
assert.match(styles, /@media\s*\(max-width:\s*620px\)\s*\{[\s\S]*?[.]admin-governance-table\s+[.]admin-governance-row-actions\s*\{[\s\S]*display:\s*grid;[\s\S]*grid-template-columns:\s*repeat\(auto-fit,\s*44px\);/, "Roadmap action icons must wrap instead of overlapping on narrow mobile screens.");
assert.match(styles, /[.]admin-governance-table\s*\{[\s\S]*table-layout:\s*fixed;/, "Roadmap columns need stable widths.");
assert.match(styles, /[.]admin-governance-file-control\s*\{[\s\S]*border:\s*1px dashed/, "Governance file pickers must use the app's dashed file-control treatment.");
assert.match(styles, /[.]admin-governance-switch input\s*\{[\s\S]*opacity:\s*0;/, "The switch must retain a real checkbox for keyboard and assistive technology access.");
assert.match(styles, /[.]admin-governance-switch input:checked \+ [.]admin-governance-switch-track/, "The switch must visibly represent its enabled state.");
assert.match(styles, /[.]admin-governance-root [.]auth-input,[\s\S]*font-size:\s*var\(--font-size-compact\);[\s\S]*line-height:\s*var\(--line-height-tight\);/, "Governance controls must use the compact app scale with a consistent control line height.");
assert.match(styles, /[.]admin-governance-root [.]auth-label\s*\{[^}]*font-size:\s*var\(--font-size-sm\);[^}]*line-height:\s*var\(--line-height-tight\);/, "Governance labels must use the shared label scale.");
assert.match(styles, /[.]admin-governance-sub-title\s*\{[^}]*font-size:\s*var\(--font-size-base\);/, "Governance subsection titles must use the shared base heading scale.");
assert.match(styles, /[.]admin-governance-rag-head\s*\{[^}]*margin:\s*0;[^}]*font-size:\s*var\(--font-size-sm\);/, "The internal knowledge heading must not carry an oversized inline margin.");
assert.match(styles, /[.]admin-governance-resource-list:empty\s*\{[^}]*display:\s*none;/, "An empty internal knowledge list must not reserve a blank divider row.");
assert.match(styles, /@media\s*\(min-width:\s*1024px\)\s*\{[\s\S]*?[.]admin-governance-template textarea[.]auth-textarea\s*\{[^}]*min-height:\s*115px;[^}]*height:\s*115px;/, "Desktop notification content fields must be tall enough to balance the two Governance columns.");
assert.match(styles, /[.]admin-governance-sub-block\s*>\s*[.]admin-governance-view\s*>\s*[.]admin-governance-list\s*\{[^}]*border-top:\s*none;/, "Project access must not add a second divider inside its grouped block.");
assert.match(styles, /[.]admin-governance-sub-block\s*>\s*[.]admin-governance-view\s*>\s*[.]admin-governance-rag\s*\{[^}]*border-top:\s*none;/, "AI knowledge must use the grouped divider instead of a nested divider.");

assert.match(app, /<datalist id="sharedResourceUploadTypeOptions">/, "The Library upload form needs legal type suggestions from Governance.");
assert.match(app, /<datalist id="sharedResourceUploadFieldOptions">/, "The Library upload form needs legal field suggestions from Governance.");
assert.match(sharedResourceUpload, /getLegalTaxonomy/, "The user app must load the Admin-maintained legal taxonomy.");

assert.match(fixture, /id="governanceAdminRoot"/, "The visual regression fixture must expose the real Governance root.");
assert.match(fixture, /getGovernanceOverview/, "The visual regression fixture must follow the production RPC contract.");

console.log("Governance UI contract checks passed.");
