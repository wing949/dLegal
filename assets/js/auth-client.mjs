import { getApp, getApps, initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js';
import {
    applyActionCode,
    browserLocalPersistence,
    confirmPasswordReset,
    EmailAuthProvider,
    getAuth,
    getIdToken as getFirebaseIdToken,
    onAuthStateChanged,
    reauthenticateWithCredential,
    sendPasswordResetEmail,
    setPersistence,
    signInWithEmailAndPassword,
    signOut as firebaseSignOut,
    useDeviceLanguage,
    verifyPasswordResetCode
} from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js';
import {
    ReCaptchaEnterpriseProvider,
    getToken as getFirebaseAppCheckToken,
    initializeAppCheck
} from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-app-check.js';

const CLIENT_APP_NAME = 'dlegal-client';
const AUTH_RPC_ENDPOINT = '/api/auth-rpc';
const ALLOWED_DOMAINS = Object.freeze(['dacvn.com.vn', 'dinco.com.vn']);
const DEFAULT_AFTER_LOGIN = '/app';
const RECENT_BOOTSTRAP_KEY = 'dlegal:recent-bootstrap';
const RECENT_BOOTSTRAP_MAX_AGE_MS = 60 * 1000;
let app = null;
let auth = null;
let appCheck = null;
let persistenceReady = Promise.resolve();
let currentMember = null;

function initAppCheck(firebaseApp) {
    if (appCheck) return appCheck;
    const siteKey = String(window.DLEGAL_FIREBASE_CONFIG?.recaptchaEnterpriseSiteKey || '').trim();
    if (!siteKey) return null;
    try {
        appCheck = initializeAppCheck(firebaseApp, {
            provider: new ReCaptchaEnterpriseProvider(siteKey),
            isTokenAutoRefreshEnabled: true
        });
    } catch (error) {
        console.warn('Không thể khởi tạo Firebase App Check.', error);
        appCheck = null;
    }
    return appCheck;
}

function createAuthFacade() {
    return Object.freeze({
        verifyPasswordResetCode: code => verifyPasswordResetCode(auth, code),
        confirmPasswordReset: (code, password) => confirmPasswordReset(auth, code, password),
        applyActionCode: code => applyActionCode(auth, code)
    });
}

function init() {
    const config = window.DLEGAL_FIREBASE_CONFIG;
    if (!config?.apiKey || !config?.projectId) throw new Error('Thiếu cấu hình Firebase.');

    app = app || getApps().find(item => item.name === CLIENT_APP_NAME)
        || initializeApp(config, CLIENT_APP_NAME);
    auth = auth || getAuth(app);
    if (!auth.__dlegalPersistenceRequested) {
        auth.__dlegalPersistenceRequested = true;
        // Giữ phiên trên thiết bị cho đến khi người dùng đăng xuất hoặc xóa Cookies/site data.
        persistenceReady = setPersistence(auth, browserLocalPersistence).catch(error => {
            console.warn('Không thể bật lưu phiên đăng nhập lâu dài trên trình duyệt.', error);
        });
        useDeviceLanguage(auth);
    }
    initAppCheck(app);
    return { app, auth: createAuthFacade(), functions: null };
}

function normalizeEmail(value) {
    return String(value || '').trim().toLowerCase();
}

function getEmailDomain(value) {
    const email = normalizeEmail(value);
    const separator = email.lastIndexOf('@');
    return separator > 0 ? email.slice(separator + 1) : '';
}

function isCompanyEmail(value) {
    return ALLOWED_DOMAINS.includes(getEmailDomain(value));
}

function validatePassword(value) {
    const password = String(value || '');
    const checks = {
        length: password.length >= 8 && password.length <= 128,
        lowercase: /[a-z]/.test(password),
        uppercase: /[A-Z]/.test(password),
        number: /\d/.test(password),
        special: /[^A-Za-z0-9]/.test(password)
    };
    return { valid: Object.values(checks).every(Boolean), checks };
}

function safeContinuePath(value, fallback = DEFAULT_AFTER_LOGIN) {
    if (!value) return fallback;
    try {
        const parsed = new URL(String(value), window.location.origin);
        if (parsed.origin !== window.location.origin || !parsed.pathname.startsWith('/app')) return fallback;
        return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    } catch (_error) {
        return fallback;
    }
}

function defaultRpcCode(status) {
    if (status === 400) return 'invalid-argument';
    if (status === 401) return 'unauthenticated';
    if (status === 403) return 'permission-denied';
    if (status === 404) return 'not-found';
    if (status === 409) return 'already-exists';
    if (status === 412) return 'failed-precondition';
    if (status === 429) return 'resource-exhausted';
    if (status >= 500) return 'unavailable';
    return 'internal';
}

function normalizeRpcCode(value, status = 0) {
    const raw = String(value || defaultRpcCode(status)).trim().toLowerCase();
    const suffix = raw.includes('/') ? raw.slice(raw.lastIndexOf('/') + 1) : raw;
    const normalized = suffix.replace(/[_\s]+/g, '-').replace(/[^a-z0-9-]/g, '');
    return `api/${normalized || defaultRpcCode(status)}`;
}

function createRpcError(errorPayload, status = 0) {
    const source = errorPayload && typeof errorPayload === 'object' ? errorPayload : {};
    const message = String(source.message || '').trim() || 'Không thể hoàn tất yêu cầu.';
    const error = new Error(message);
    error.name = 'DLegalApiError';
    error.code = normalizeRpcCode(source.code, status);
    error.status = Number(status || source.status || 0);
    error.details = source.details && typeof source.details === 'object'
        ? source.details
        : source.details
            ? { message: String(source.details) }
            : { message };
    return error;
}

async function parseRpcResponse(response) {
    const contentType = String(response.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('application/json')) {
        const text = await response.text().catch(() => '');
        if (!response.ok) {
            throw createRpcError({ message: text.slice(0, 240) }, response.status);
        }
        throw createRpcError({ code: 'invalid-response', message: 'Máy chủ trả về dữ liệu không hợp lệ.' }, 502);
    }
    const body = await response.json().catch(() => null);
    if (!response.ok || body?.error) {
        const errorPayload = typeof body?.error === 'string'
            ? { code: body.error, message: body?.message, details: body?.details }
            : body?.error || body;
        throw createRpcError(errorPayload, response.status);
    }
    if (body && Object.hasOwn(body, 'data')) return body.data;
    return body;
}

async function call(name, payload = {}) {
    init();
    await persistenceReady;
    if (!auth.currentUser) {
        throw createRpcError({ code: 'unauthenticated', message: 'Phiên đăng nhập không còn hiệu lực.' }, 401);
    }

    const [idToken, appCheckToken] = await Promise.all([
        getFirebaseIdToken(auth.currentUser, false),
        getAppCheckToken(false)
    ]);
    const headers = {
        Accept: 'application/json',
        Authorization: `Bearer ${idToken}`,
        'Content-Type': 'application/json'
    };
    if (appCheckToken) headers['X-Firebase-AppCheck'] = appCheckToken;

    let response;
    try {
        response = await fetch(AUTH_RPC_ENDPOINT, {
            method: 'POST',
            credentials: 'same-origin',
            cache: 'no-store',
            headers,
            body: JSON.stringify({
                action: String(name || '').trim(),
                data: payload && typeof payload === 'object' ? payload : {}
            })
        });
    } catch (_error) {
        throw createRpcError({
            code: 'unavailable',
            message: 'Không thể kết nối máy chủ. Vui lòng kiểm tra mạng và thử lại.'
        }, 503);
    }
    return parseRpcResponse(response);
}

function subscribeAuthState(onUser, onError) {
    init();
    return onAuthStateChanged(auth, onUser, onError);
}

async function signIn(email, password) {
    init();
    await persistenceReady;
    currentMember = null;
    clearRecentBootstrap();
    const credential = await signInWithEmailAndPassword(auth, normalizeEmail(email), String(password || ''));
    return { credential };
}

async function sendPasswordReset(email) {
    init();
    await persistenceReady;
    return sendPasswordResetEmail(auth, normalizeEmail(email), {
        url: `${window.location.origin}/auth/action`,
        handleCodeInApp: false
    });
}

async function signOut() {
    init();
    currentMember = null;
    clearRecentBootstrap();
    await firebaseSignOut(auth);
}

function clearRecentBootstrap() {
    try {
        window.sessionStorage.removeItem(RECENT_BOOTSTRAP_KEY);
    } catch (_error) {
        // Trình duyệt có thể chặn sessionStorage; khi đó /app vẫn dùng nhánh kiểm tra đầy đủ.
    }
}

function markRecentBootstrap(uid) {
    const normalizedUid = String(uid || '').trim();
    if (!normalizedUid) return;
    try {
        window.sessionStorage.setItem(RECENT_BOOTSTRAP_KEY, JSON.stringify({
            uid: normalizedUid,
            verifiedAt: Date.now()
        }));
    } catch (_error) {
        // Không lưu dữ liệu thành viên hay token; marker này chỉ là tối ưu một lần chuyển trang.
    }
}

function consumeRecentBootstrap(uid) {
    const normalizedUid = String(uid || '').trim();
    if (!normalizedUid) return false;
    try {
        const raw = window.sessionStorage.getItem(RECENT_BOOTSTRAP_KEY);
        window.sessionStorage.removeItem(RECENT_BOOTSTRAP_KEY);
        if (!raw) return false;
        const marker = JSON.parse(raw);
        const age = Date.now() - Number(marker?.verifiedAt || 0);
        return marker?.uid === normalizedUid && age >= 0 && age <= RECENT_BOOTSTRAP_MAX_AGE_MS;
    } catch (_error) {
        clearRecentBootstrap();
        return false;
    }
}

function cacheMemberFromSession(session) {
    currentMember = session?.member || session?.profile || session?.user || null;
    return session;
}

async function bootstrapSession() {
    const session = await call('bootstrapSession', {});
    if (session?.refreshTokenRequired === true && auth.currentUser) {
        await getFirebaseIdToken(auth.currentUser, true);
    }
    markRecentBootstrap(auth.currentUser?.uid);
    return cacheMemberFromSession(session);
}

async function completeFirstActivation() {
    const result = await call('completeFirstActivation', {});
    if (auth.currentUser) await getFirebaseIdToken(auth.currentUser, true);
    return result;
}

function getCurrentUser() {
    init();
    return auth.currentUser;
}

function getCurrentMember() {
    return currentMember;
}

async function getIdToken(forceRefresh = false) {
    init();
    await persistenceReady;
    if (typeof auth?.authStateReady === 'function') {
        await auth.authStateReady();
    }
    if (!auth?.currentUser) return '';
    return getFirebaseIdToken(auth.currentUser, Boolean(forceRefresh));
}

async function reauthenticateWithPassword(password) {
    init();
    await persistenceReady;
    const currentUser = auth?.currentUser;
    const currentPassword = String(password || '');
    if (!currentUser?.email) {
        throw createRpcError({ code: 'unauthenticated', message: 'Phiên đăng nhập không còn hiệu lực.' }, 401);
    }
    if (!currentPassword || currentPassword.length > 128) {
        throw createRpcError({ code: 'auth/invalid-credential', message: 'Vui lòng nhập mật khẩu hiện tại.' }, 400);
    }

    const credential = EmailAuthProvider.credential(currentUser.email, currentPassword);
    await reauthenticateWithCredential(currentUser, credential);
    await getFirebaseIdToken(currentUser, true);
}

async function getAppCheckToken(forceRefresh = false) {
    init();
    if (!appCheck) return '';
    try {
        const result = await getFirebaseAppCheckToken(appCheck, Boolean(forceRefresh));
        return String(result?.token || '');
    } catch (error) {
        console.warn('Không thể lấy App Check token.', error);
        return '';
    }
}

function friendlyAuthError(error) {
    const code = String(error?.code || '');
    if (code === 'auth/too-many-requests' || code === 'api/resource-exhausted') {
        return 'Có quá nhiều lần thử. Vui lòng chờ ít phút rồi thử lại.';
    }
    if (code === 'auth/network-request-failed' || code === 'api/unavailable') {
        return 'Không thể kết nối máy chủ. Vui lòng kiểm tra mạng và thử lại.';
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
        return 'Mật khẩu hiện tại không đúng. Vui lòng thử lại.';
    }
    if (code === 'api/unauthenticated') return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
    if (code === 'api/permission-denied') return 'Bạn không có quyền thực hiện thao tác này.';
    return 'Không thể hoàn tất yêu cầu. Vui lòng kiểm tra thông tin hoặc liên hệ quản trị viên.';
}

const DLegalAuthClient = Object.freeze({
    ALLOWED_DOMAINS,
    AUTH_RPC_ENDPOINT,
    init,
    call,
    subscribeAuthState,
    normalizeEmail,
    getEmailDomain,
    isCompanyEmail,
    validatePassword,
    safeContinuePath,
    signIn,
    sendPasswordReset,
    signOut,
    bootstrapSession,
    completeFirstActivation,
    getCurrentUser,
    getCurrentMember,
    consumeRecentBootstrap,
    getIdToken,
    reauthenticateWithPassword,
    getAppCheckToken,
    friendlyAuthError
});

window.DLegalAuthClient = DLegalAuthClient;

export default DLegalAuthClient;
export { DLegalAuthClient };
