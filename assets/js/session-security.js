(function () {
    'use strict';

    // Phiên Firebase được lưu lâu dài trên thiết bị. Không tự logout theo thời gian.
    // Người dùng chỉ mất phiên khi chủ động đăng xuất, xóa Cookies/site data hoặc bị quản trị viên thu hồi phiên.
    const LEGACY_SESSION_KEYS = ['dlegal_session_started_at', 'dlegal_session_last_activity'];
    const SENSITIVE_CACHE_KEYS = ['dlegal_chat_messages'];
    let isEndingSession = false;

    function clearSensitiveCaches() {
        for (const key of SENSITIVE_CACHE_KEYS) {
            try {
                localStorage.removeItem(key);
            } catch (_error) {
                // Trình duyệt có thể chặn Storage trong chế độ riêng tư.
            }
        }
        for (const key of LEGACY_SESSION_KEYS) {
            try {
                sessionStorage.removeItem(key);
            } catch (_error) {
                // Trình duyệt có thể chặn Storage trong chế độ riêng tư.
            }
        }
    }

    function getExpiry() {
        return 0;
    }

    async function endSession(reason = 'manual-sign-out') {
        if (isEndingSession) return;
        isEndingSession = true;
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

    function init() {
        const client = window.DLegalAuthClient;
        if (!client?.subscribeAuthState) return;
        client.subscribeAuthState(user => {
            if (!user) clearSensitiveCaches();
        });
    }

    window.DLegalSessionSecurity = Object.freeze({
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
