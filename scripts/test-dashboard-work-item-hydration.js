'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const helperPath = path.join(root, 'assets', 'js', 'tracker-dashboard-work-item-hydration.js');
const source = fs.readFileSync(helperPath, 'utf8');
const sandbox = {
    window: {
        getTrackedProjects: () => [
            { id: 'D2503', lifecycleStatus: 'active' },
            { id: 'D2507', lifecycleStatus: 'active' },
            { id: 'D2401', lifecycleStatus: 'archived' }
        ]
    }
};

vm.runInNewContext(source, sandbox, { filename: helperPath });

const sync = sandbox.window.DLegalDashboardWorkItemHydration?.sync;
assert.equal(typeof sync, 'function', 'Dashboard hydration helper must expose sync().');

function capture(options) {
    const calls = { ensure: [], stop: 0 };
    sync({
        ...options,
        ensure: (...args) => calls.ensure.push(args),
        stop: () => { calls.stop += 1; }
    });
    return calls;
}

const portfolio = capture({
    isDetailActive: false,
    dashboardScope: 'portfolio',
    scopedActiveId: 'D2503'
});
assert.equal(JSON.stringify(portfolio.ensure), JSON.stringify([['D2503', {
    scope: 'portfolio', assigneeUid: '', projectIds: ['D2503', 'D2507']
}]]));
assert.equal(portfolio.stop, 0, 'Portfolio Dashboard must not stop work-item synchronization.');

const mine = capture({
    isDetailActive: false,
    dashboardScope: 'mine',
    scopedActiveId: 'D2503',
    assigneeUid: 'user-1'
});
assert.equal(JSON.stringify(mine.ensure), JSON.stringify([['D2503', {
    scope: 'portfolio', assigneeUid: 'user-1', projectIds: ['D2503', 'D2507']
}]]));
assert.equal(mine.stop, 0);

const detail = capture({
    isDetailActive: true,
    dashboardScope: 'portfolio',
    scopedActiveId: 'D2503',
    assigneeUid: 'user-1'
});
assert.equal(JSON.stringify(detail.ensure), JSON.stringify([['D2503', {
    scope: 'project', assigneeUid: ''
}]]));
assert.equal(detail.stop, 0);

const empty = capture({
    isDetailActive: false,
    dashboardScope: 'portfolio',
    scopedActiveId: ''
});
assert.equal(JSON.stringify(empty.ensure), JSON.stringify([]));
assert.equal(empty.stop, 1, 'No active project must stop an obsolete subscription.');

console.log('Dashboard work-item hydration tests passed.');
