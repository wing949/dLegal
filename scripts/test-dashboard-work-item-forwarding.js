'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const trackerPath = path.join(root, 'assets', 'js', 'tracker.js');
const trackerSource = fs.readFileSync(trackerPath, 'utf8');
const functionStart = trackerSource.indexOf('async function ensureProjectWorkItemsSubscription');
const functionEnd = trackerSource.indexOf('\nfunction refreshProjectWorkflowView', functionStart);
assert.ok(functionStart >= 0 && functionEnd > functionStart, 'Không tìm thấy hàm điều phối subscription Dashboard.');

const calls = [];
const state = {
    activeProjectId: '',
    subscriptionProjectId: '',
    subscriptionToken: 0,
    unsubscribe: null,
    subscriptionPending: false,
    subscriptionMode: '',
    projectStatus: new Map(),
    itemsByProject: new Map()
};
const sandbox = {
    window: {
        dLegalCloudStore: {
            subscribeAllProjectWorkItems: async (...args) => {
                calls.push(args);
                return () => {};
            },
            subscribeProjectWorkItems: async () => () => {}
        }
    },
    projects: [
        { id: 'D2503', lifecycleStatus: 'active' },
        { id: 'D2507', lifecycleStatus: 'active' }
    ],
    projectWorkflowState: state,
    isProjectArchived: () => false,
    ensureProjectWorkItemScheduleHydrated: () => Promise.resolve(),
    stopProjectWorkItemsSubscription: () => {
        state.subscriptionToken += 1;
        state.subscriptionProjectId = '';
        state.unsubscribe = null;
        state.subscriptionPending = false;
    },
    stopProjectWorkItemScheduleSubscription: () => {},
    refreshProjectWorkflowView: () => {}
};

const context = vm.createContext(sandbox);
vm.runInContext(trackerSource.slice(functionStart, functionEnd), context, { filename: trackerPath });

(async () => {
    await vm.runInContext(
        'ensureProjectWorkItemsSubscription("D2503", { scope: "portfolio" })',
        context
    );

    assert.equal(calls.length, 1, 'Dashboard phải mở một subscription portfolio.');
    assert.equal(JSON.stringify(calls[0][2]), JSON.stringify({
        assigneeUid: '',
        projectIds: ['D2503', 'D2507']
    }), 'Subscription portfolio phải nhận danh sách projectIds đã có sẵn để mở listener trực tiếp.');
    console.log('Dashboard work-item forwarding tests passed.');
})().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
