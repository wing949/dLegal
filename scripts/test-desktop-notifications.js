const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('assets/js/desktop-notifications.js', 'utf8');

function createHarness(permission = 'granted') {
    const events = [];
    const notifications = [];
    const storage = new Map();
    class CustomEventMock {
        constructor(type, init = {}) {
            this.type = type;
            this.detail = init.detail;
        }
    }
    function FakeNotification(title, options) {
        this.title = title;
        this.options = options;
        this.data = options?.data || {};
        this.close = () => { this.closed = true; };
        notifications.push(this);
    }
    FakeNotification.permission = permission;
    FakeNotification.requestPermission = async () => {
        FakeNotification.permission = 'granted';
        return FakeNotification.permission;
    };
    const window = {
        Notification: FakeNotification,
        CustomEvent: CustomEventMock,
        localStorage: {
            getItem(key) { return storage.has(key) ? storage.get(key) : null; },
            setItem(key, value) { storage.set(key, String(value)); }
        },
        dispatchEvent(event) { events.push(event); },
        focus() {}
    };
    vm.runInNewContext(source, { window, Date, JSON, Object, console }, { filename: 'desktop-notifications.js' });
    return { api: window.DLegalDesktopNotifications, events, notifications, window };
}

async function run() {
    const harness = createHarness();
    assert.equal(harness.api.isSupported(), true);
    assert.equal(harness.api.getPermission(), 'granted');
    assert.equal(harness.api.notifyMany([{ id: 'n-1', projectId: 'p-1', title: 'Deadline', message: 'Đầu việc sắp đến hạn.' }]), 1);
    assert.equal(harness.api.notifyMany([{ id: 'n-1', projectId: 'p-1', title: 'Deadline', message: 'Đầu việc sắp đến hạn.' }]), 0, 'Không được lặp popup cùng một cảnh báo trong thời gian chống lặp.');
    assert.equal(harness.notifications[0].options.data.projectId, 'p-1');
    harness.notifications[0].onclick();
    assert.equal(harness.events.at(-1).type, 'dlegal:desktop-notification-click');
    assert.equal(harness.events.at(-1).detail.notificationId, 'n-1');

    const permissionHarness = createHarness('default');
    assert.equal(await permissionHarness.api.requestPermission(), 'granted');
    assert.equal(permissionHarness.events.at(-1).type, 'dlegal:desktop-notifications-changed');

    const unsupportedWindow = { localStorage: { getItem() { return null; }, setItem() {} } };
    vm.runInNewContext(source, { window: unsupportedWindow, Date, JSON, Object, console }, { filename: 'desktop-notifications-unsupported.js' });
    assert.equal(unsupportedWindow.DLegalDesktopNotifications.getPermission(), 'unsupported');
    assert.equal(unsupportedWindow.DLegalDesktopNotifications.notify({ id: 'n-2' }), false);
    console.log('Desktop notifications tests: PASS');
}

run().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
