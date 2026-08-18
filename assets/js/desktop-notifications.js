(function (root) {
    'use strict';

    const SHOWN_KEY = 'dlegal:desktop-notifications:shown';
    const SHOWN_TTL_MS = 24 * 60 * 60 * 1000;
    const MAX_SHOWN = 120;

    function isSupported() {
        return typeof root.Notification === 'function';
    }

    function getPermission() {
        if (!isSupported()) return 'unsupported';
        return String(root.Notification.permission || 'default');
    }

    function readShown() {
        try {
            const value = JSON.parse(root.localStorage?.getItem(SHOWN_KEY) || '{}');
            return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
        } catch (_error) {
            return {};
        }
    }

    function writeShown(value) {
        try {
            root.localStorage?.setItem(SHOWN_KEY, JSON.stringify(value));
        } catch (_error) {
            // Private browsing can deny localStorage; notifications still work for this tab.
        }
    }

    function hasBeenShown(id) {
        const key = String(id || '').trim();
        if (!key) return false;
        const now = Date.now();
        const shown = readShown();
        const active = Object.fromEntries(
            Object.entries(shown).filter(([, timestamp]) => Number(timestamp) > now - SHOWN_TTL_MS)
        );
        if (Object.keys(active).length !== Object.keys(shown).length) writeShown(active);
        return Number(active[key]) > now - SHOWN_TTL_MS;
    }

    function markShown(id) {
        const key = String(id || '').trim();
        if (!key) return;
        const shown = readShown();
        shown[key] = Date.now();
        const entries = Object.entries(shown)
            .sort((left, right) => Number(right[1]) - Number(left[1]))
            .slice(0, MAX_SHOWN);
        writeShown(Object.fromEntries(entries));
    }

    async function requestPermission() {
        if (!isSupported()) return 'unsupported';
        const permission = await root.Notification.requestPermission();
        root.dispatchEvent?.(new root.CustomEvent('dlegal:desktop-notifications-changed', {
            detail: { permission }
        }));
        return String(permission || getPermission());
    }

    function notify(item = {}) {
        if (getPermission() !== 'granted') return false;
        const id = String(item.id || '').trim();
        if (!id || hasBeenShown(id)) return false;
        const title = String(item.systemTitle || item.title || 'DLegal').trim() || 'DLegal';
        const body = String(item.message || '').trim();
        try {
            const notification = new root.Notification(title, {
                body,
                icon: '/assets/images/dlegal-favicon.png?v=20260725-01',
                tag: `dlegal-deadline-${id}`,
                renotify: true,
                data: {
                    notificationId: id,
                    projectId: String(item.projectId || item.project?.id || '')
                }
            });
            markShown(id);
            notification.onclick = () => {
                root.focus?.();
                root.dispatchEvent?.(new root.CustomEvent('dlegal:desktop-notification-click', {
                    detail: notification.data || {}
                }));
                notification.close?.();
            };
            return true;
        } catch (_error) {
            return false;
        }
    }

    function notifyMany(items) {
        return (Array.isArray(items) ? items : []).reduce((count, item) => count + (notify(item) ? 1 : 0), 0);
    }

    root.DLegalDesktopNotifications = Object.freeze({
        isSupported,
        getPermission,
        requestPermission,
        notify,
        notifyMany
    });
}(window));
