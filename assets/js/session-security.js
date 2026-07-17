(function () {
    'use strict';

    const IDLE_TIMEOUT_MS = 30 * 60 * 1000;
    const ABSOLUTE_TIMEOUT_MS = 8 * 60 * 60 * 1000;
    const ACTIVITY_WRITE_INTERVAL_MS = 15 * 1000;
    const SESSION_STARTED_KEY = 'dlegal_session_started_at';
    const SESSION_ACTIVITY_KEY = 'dlegal_session_last_activity';
    const SENSITIVE_CACHE_KEYS = ['dlegal_chat_messages'];
    let timeoutHandle = null;
    let lastActivityWrite = 0;
    let isEndingSession = false;

    function now() {
        return Date.now();
    }

    function readTimestamp(key) {
        const value = Number(sessionStorage.getItem(key));
        return Number.isFinite(value) && value > 0 ? value : 0;
    }

    function writeTimestamp(key, value) {
        sessionStorage.setItem(key, String(value));
    }

    function clearSensitiveCaches() {
        for (const key of SENSITIVE_CACHE_KEYS) {
            try {
                localStorage.removeItem(key);
            } catch (_error) {
                // Trình duyệt có thể chặn Storage trong chế độ riêng tư.
            }
        }
        sessionStorage.removeItem(SESSION_STARTED_KEY);
        sessionStorage.removeItem(SESSION_ACTIVITY_KEY);
    }

    function getExpiry() {
        const startedAt = readTimestamp(SESSION_STARTED_KEY);
        const lastActivityAt = readTimestamp(SESSION_ACTIVITY_KEY);
        if (!startedAt || !lastActivityAt) return 0;
        return Math.min(startedAt + ABSOLUTE_TIMEOUT_MS, lastActivityAt + IDLE_TIMEOUT_MS);
    }

    async function endSession(reason = 'session-expired') {
        if (isEndingSession) return;
        isEndingSession = true;
        window.clearTimeout(timeoutHandle);
        clearSensitiveCaches();
        try {
            await window.DLegalAuthClient?.signOut?.();
        } catch (_error) {
            // Vẫn điều hướng về landing nếu việc thu hồi phiên phía client lỗi.
        }
        const target = new URL('/', window.location.origin);
        target.searchParams.set('reason', reason);
        window.location.replace(target.href);
    }

    function scheduleExpiryCheck() {
        window.clearTimeout(timeoutHandle);
        const expiresAt = getExpiry();
        if (!expiresAt) return;
        const remaining = expiresAt - now();
        if (remaining <= 0) {
            endSession();
            return;
        }
        timeoutHandle = window.setTimeout(scheduleExpiryCheck, Math.min(remaining + 50, 60 * 1000));
    }

    function recordActivity() {
        const timestamp = now();
        if (timestamp - lastActivityWrite < ACTIVITY_WRITE_INTERVAL_MS) return;
        lastActivityWrite = timestamp;
        writeTimestamp(SESSION_ACTIVITY_KEY, timestamp);
        scheduleExpiryCheck();
    }

    function beginSession() {
        const timestamp = now();
        if (!readTimestamp(SESSION_STARTED_KEY)) writeTimestamp(SESSION_STARTED_KEY, timestamp);
        writeTimestamp(SESSION_ACTIVITY_KEY, timestamp);
        lastActivityWrite = timestamp;
        scheduleExpiryCheck();
    }

    function init() {
        const client = window.DLegalAuthClient;
        if (!client?.subscribeAuthState) return;
        client.subscribeAuthState(user => {
            if (user) beginSession();
            else clearSensitiveCaches();
        });

        ['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach(eventName => {
            window.addEventListener(eventName, recordActivity, { passive: true });
        });
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') scheduleExpiryCheck();
        });
    }

    window.DLegalSessionSecurity = Object.freeze({
        IDLE_TIMEOUT_MS,
        ABSOLUTE_TIMEOUT_MS,
        clearSensitiveCaches,
        endSession,
        getExpiry
    });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }
})();
