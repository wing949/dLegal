'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const modulePath = path.join(root, 'assets', 'js', 'firebase-work-item-portfolio-subscription.js');
const source = fs.readFileSync(modulePath, 'utf8');
const listeners = new Map();
const sandbox = {
    window: {
        addEventListener(type, callback) {
            listeners.set(type, callback);
        },
        removeEventListener(type, callback) {
            if (listeners.get(type) === callback) listeners.delete(type);
        }
    }
};

vm.runInNewContext(source, sandbox, { filename: modulePath });
const subscribe = sandbox.window.DLegalPortfolioWorkItemSubscription?.subscribe;
assert.equal(typeof subscribe, 'function', 'Portfolio subscription module must expose subscribe().');

const snapshots = {
    D2503: [{ id: 'item-1', projectId: 'D2503' }],
    D2507: [{ id: 'item-2', projectId: 'D2507' }]
};
const subscriptions = [];
const unsubscriptions = [];
const emitted = [];

(async () => {
    const stop = await subscribe({
        projectIds: ['D2503', 'D2507'],
        onItems(items) {
            emitted.push(items.map(item => item.id).sort());
        },
        onError(error) {
            throw error;
        },
        async subscribeProjectWorkItems(projectId, onItems) {
            subscriptions.push(projectId);
            onItems(snapshots[projectId]);
            return () => unsubscriptions.push(projectId);
        }
    });

    assert.deepEqual(subscriptions.sort(), ['D2503', 'D2507'], 'Portfolio phải mở listener cho các dự án song song.');
    assert.equal(JSON.stringify(emitted.at(-1)), JSON.stringify(['item-1', 'item-2']), 'Snapshot phải gộp đủ đầu việc của toàn portfolio.');
    assert.equal(listeners.has('dlegal:projects-updated'), true, 'Phải theo dõi thay đổi danh sách dự án để reconcile.');

    listeners.get('dlegal:projects-updated')({ detail: { projectIds: ['D2503'] } });
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(unsubscriptions, ['D2507'], 'Dự án rời portfolio phải dừng listener tương ứng.');

    stop();
    assert.deepEqual(unsubscriptions.sort(), ['D2503', 'D2507'], 'Hủy subscription phải dừng toàn bộ listener còn lại.');
    console.log('Portfolio work-item subscription tests passed.');
})().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
