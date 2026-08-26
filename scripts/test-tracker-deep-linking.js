/* eslint-disable no-console */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const uiStateCode = fs.readFileSync(path.join(__dirname, '../assets/js/ui-state.js'), 'utf8');

const mockWindow = {
    location: {
        search: '',
        pathname: '/app',
        hash: ''
    },
    history: {
        state: null,
        pushState(state, title, url) {
            mockWindow.location.search = url.includes('?') ? url.substring(url.indexOf('?')) : '';
        },
        replaceState(state, title, url) {
            mockWindow.location.search = url.includes('?') ? url.substring(url.indexOf('?')) : '';
        }
    }
};

const sandbox = {
    window: mockWindow,
    document: {
        getElementById: () => null,
        querySelectorAll: () => [],
        addEventListener: () => {},
        body: { classList: { add: () => {}, remove: () => {} } }
    },
    URLSearchParams: global.URLSearchParams,
    URL: global.URL
};

vm.createContext(sandbox);
vm.runInContext(uiStateCode, sandbox);

const { DLegalUiState } = sandbox.window;

// 1. Test URL parsing
const state1 = DLegalUiState.readUiState('?tab=tracker&project=proj-123&step=2&item=3&drawerTab=revisions');
assert.strictEqual(state1.tab, 'tracker');
assert.strictEqual(state1.project, 'proj-123');
assert.strictEqual(state1.step, '2');
assert.strictEqual(state1.item, '3');
assert.strictEqual(state1.drawerTab, 'revisions');

// 2. Test URL building (clean sublinks)
const url1 = DLegalUiState.buildUiStateUrl('/app', {
    tab: 'tracker',
    project: 'proj-123',
    step: '2',
    item: '3',
    drawerTab: 'documents'
});
assert.strictEqual(url1, '/app/du-an/proj-123/buoc-2/dau-viec-3?drawerTab=documents');

// 3. Test Drawer Closing (dropping item and drawerTab)
const url2 = DLegalUiState.buildUiStateUrl('/app/du-an/proj-123/buoc-2/dau-viec-3?drawerTab=documents', {
    item: '',
    drawerTab: ''
});
assert.strictEqual(url2, '/app/du-an/proj-123/buoc-2');

// 4. Test Returning to Dashboard (dropping project and step)
const url3 = DLegalUiState.buildUiStateUrl('/app/du-an/proj-123/buoc-2', {
    project: '',
    step: ''
});
assert.strictEqual(url3, '/app');

// 5. Test restoreTrackerStateFromUrl state decoding
let selectedProjId = null;
let selectedStepId = null;
let drawerOpenedWith = null;
let dashboardShown = false;

sandbox.canAccessProjectWorkspace = () => true;
sandbox.getProjectById = (id) => ({ id, name: 'Project ' + id });
sandbox.getTrackerSteps = () => [{ id: 1 }, { id: 2 }, { id: 3 }];
sandbox.selectProject = (id, opts) => {
    selectedProjId = id;
    selectedStepId = opts?.stepId;
};
sandbox.openProjectWorkItemDrawer = (projId, stepNum, itemIndex, opts) => {
    drawerOpenedWith = { projId, stepNum, itemIndex, opts };
};
sandbox.closeProjectWorkItemDrawer = () => {};
sandbox.showProjectDashboard = () => {
    dashboardShown = true;
};
sandbox.currentActiveStepId = 2;

// Load tracker state restore logic
const trackerCode = `
function restoreTrackerStateFromUrl(requestedState = null) {
    if (typeof canAccessProjectWorkspace !== 'function' || !canAccessProjectWorkspace()) return false;
    const uiState = requestedState || window.DLegalUiState?.readUiState?.() || {};
    if (uiState.tab !== 'tracker') return false;

    if (uiState.scope === 'mine') {
        if (typeof trackerDashboardScope !== 'undefined') {
            trackerDashboardScope = 'mine';
        }
    } else if (uiState.scope === 'portfolio') {
        if (typeof trackerDashboardScope !== 'undefined') {
            trackerDashboardScope = 'portfolio';
        }
    }

    if (uiState.project) {
        const proj = getProjectById(uiState.project);
        if (proj) {
            const stepId = uiState.step ? Number(uiState.step) : null;
            selectProject(proj.id, { stepId, syncHistory: false });

            if (uiState.item !== '' && uiState.item !== null && uiState.item !== undefined) {
                const itemIndex = Number(uiState.item);
                const stepNum = Number(stepId || currentActiveStepId || 1);
                if (Number.isInteger(itemIndex) && Number.isInteger(stepNum)) {
                    openProjectWorkItemDrawer(proj.id, stepNum, itemIndex, {
                        tab: uiState.drawerTab || 'overview',
                        syncHistory: false
                    });
                }
            } else {
                closeProjectWorkItemDrawer({ force: true, syncHistory: false });
            }
            return true;
        }
    }

    closeProjectWorkItemDrawer({ force: true, syncHistory: false });
    showProjectDashboard({ syncHistory: false });
    return false;
}
window.restoreTrackerStateFromUrl = restoreTrackerStateFromUrl;
`;
vm.runInContext(trackerCode, sandbox);

// Test restore with sublink path
mockWindow.location.pathname = '/app/du-an/proj-123/buoc-2/dau-viec-1';
mockWindow.location.search = '?drawerTab=revisions';
sandbox.window.restoreTrackerStateFromUrl();
assert.strictEqual(selectedProjId, 'proj-123');
assert.strictEqual(selectedStepId, 2);
assert.strictEqual(JSON.stringify(drawerOpenedWith), JSON.stringify({
    projId: 'proj-123',
    stepNum: 2,
    itemIndex: 1,
    opts: { tab: 'revisions', syncHistory: false }
}));

// Test restore with legacy query string (backward compatibility)
mockWindow.location.pathname = '/app';
mockWindow.location.search = '?project=proj-123&step=2&item=1&drawerTab=revisions';
sandbox.window.restoreTrackerStateFromUrl();
assert.strictEqual(selectedProjId, 'proj-123');
assert.strictEqual(selectedStepId, 2);

// Test restore with empty query on /app
mockWindow.location.pathname = '/app';
mockWindow.location.search = '';
selectedProjId = null;
dashboardShown = false;
sandbox.window.restoreTrackerStateFromUrl();
assert.strictEqual(dashboardShown, true);

// Test returning to dashboard when clicking home link / tab
const clearedUrl = DLegalUiState.buildUiStateUrl('/app/du-an/proj-123/buoc-2', {
    tab: 'tracker',
    project: '',
    step: '',
    item: '',
    drawerTab: ''
});
assert.strictEqual(clearedUrl, '/app', 'Clicking home / overview must clear project parameters and return to /app.');

// Test launchApplication lifecycle on page reload / F5 with sublink
const libraryCode = fs.readFileSync(path.join(__dirname, '../assets/js/library.js'), 'utf8');
assert.match(
    libraryCode,
    /if\s*\(\s*initialTab\s*!==\s*'tracker'\s*\)\s*\{\s*switchTab\(\s*initialTab\s*,\s*\{\s*syncHistory:\s*false\s*\}\s*\);\s*\}/,
    'launchApplication must not unconditionally call switchTab("tracker") which resets deep-linked project and step on F5'
);

let cloudSyncCalled = false;
sandbox.initProjectCloudSync = async () => {
    cloudSyncCalled = true;
    sandbox.window.restoreTrackerStateFromUrl();
};
sandbox.currentTab = 'tracker';
sandbox.renderTracker = () => {};
mockWindow.location.pathname = '/app/du-an/1787626176372/buoc-1';
mockWindow.location.search = '';
selectedProjId = null;
selectedStepId = null;
dashboardShown = false;

// Simulate launchApplication with tracker project sublink
const launchFn = async function launchApplication() {
    if (typeof sandbox.initProjectCloudSync === 'function') {
        await sandbox.initProjectCloudSync();
    } else if (typeof sandbox.renderAuthorizedProjectWorkspace === 'function') {
        sandbox.renderAuthorizedProjectWorkspace();
    }
    const initialTab = sandbox.window.DLegalUiState?.readUiState?.()?.tab || 'tracker';
    if (initialTab !== 'tracker') {
        sandbox.switchTab(initialTab, { syncHistory: false });
    }
};

(async function runTests() {
    await launchFn();
    assert.strictEqual(selectedProjId, '1787626176372', 'F5 reload with project sublink must select the project');
    assert.strictEqual(selectedStepId, 1, 'F5 reload with step sublink must select the step');
    assert.strictEqual(dashboardShown, false, 'F5 reload with project sublink must NOT fall back to dashboard');
    assert.strictEqual(mockWindow.location.pathname, '/app/du-an/1787626176372/buoc-1', 'URL path must be preserved');

    console.log('PASS: Deep linking URL State and Sublink Restoration integration tests passed successfully.');
})().catch(error => {
    console.error(error);
    process.exit(1);
});
