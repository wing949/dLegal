import { getApp, getApps, initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js';
import {
    TotpMultiFactorGenerator,
    applyActionCode,
    browserSessionPersistence,
    confirmPasswordReset,
    getAuth,
    getIdToken as getFirebaseIdToken,
    getMultiFactorResolver,
    multiFactor,
    onAuthStateChanged,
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
let app = null;
let auth = null;
let appCheck = null;
let persistenceReady = Promise.resolve();
let pendingMfaResolver = null;
let pendingTotpSecret = null;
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
        persistenceReady = setPersistence(auth, browserSessionPersistence).catch(error => {
            console.warn('Không thể bật lưu phiên đăng nhập trên trình duyệt.', error);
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
        length: password.length >= 12 && password.length <= 128,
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

    const idToken = await getFirebaseIdToken(auth.currentUser, true);
    const appCheckToken = await getAppCheckToken(false);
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
    pendingMfaResolver = null;
    currentMember = null;
    try {
        const credential = await signInWithEmailAndPassword(auth, normalizeEmail(email), String(password || ''));
        return { credential, mfaRequired: false };
    } catch (error) {
        if (error?.code !== 'auth/multi-factor-auth-required') throw error;
        pendingMfaResolver = getMultiFactorResolver(auth, error);
        return {
            mfaRequired: true,
            factors: Array.from(pendingMfaResolver.hints || []).map((hint, index) => ({
                index,
                factorId: String(hint.factorId || ''),
                displayName: String(hint.displayName || 'Ứng dụng xác thực'),
                supported: String(hint.factorId || '').toLowerCase() === 'totp'
            }))
        };
    }
}

async function completeTotpSignIn(code, factorIndex = 0) {
    if (!pendingMfaResolver) throw new Error('Phiên xác minh đã hết hạn.');
    const hint = pendingMfaResolver.hints?.[factorIndex];
    if (!hint || String(hint.factorId || '').toLowerCase() !== 'totp') {
        throw new Error('Phương thức xác minh không được hỗ trợ.');
    }
    const assertion = TotpMultiFactorGenerator.assertionForSignIn(hint.uid, String(code || '').trim());
    const credential = await pendingMfaResolver.resolveSignIn(assertion);
    pendingMfaResolver = null;
    return credential;
}

function clearPendingMfa() {
    pendingMfaResolver = null;
}

async function beginTotpEnrollment() {
    init();
    await persistenceReady;
    if (!auth.currentUser) throw new Error('Cần đăng nhập để thiết lập xác minh hai bước.');
    const session = await multiFactor(auth.currentUser).getSession();
    pendingTotpSecret = await TotpMultiFactorGenerator.generateSecret(session);
    return {
        secretKey: String(pendingTotpSecret.secretKey || ''),
        qrCodeUrl: pendingTotpSecret.generateQrCodeUrl(String(auth.currentUser.email || 'user'), 'DLegal')
    };
}

async function completeTotpEnrollment(code, displayName = 'DLegal Authenticator') {
    init();
    if (!auth.currentUser || !pendingTotpSecret) throw new Error('Phiên thiết lập đã hết hạn.');
    const assertion = TotpMultiFactorGenerator.assertionForEnrollment(pendingTotpSecret, String(code || '').trim());
    await multiFactor(auth.currentUser).enroll(assertion, String(displayName || 'DLegal Authenticator').slice(0, 50));
    pendingTotpSecret = null;
    await getFirebaseIdToken(auth.currentUser, true);
}

function cancelTotpEnrollment() {
    pendingTotpSecret = null;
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
    pendingMfaResolver = null;
    pendingTotpSecret = null;
    currentMember = null;
    await firebaseSignOut(auth);
}

function cacheMemberFromSession(session) {
    currentMember = session?.member || session?.profile || session?.user || null;
    return session;
}

async function bootstrapSession() {
    return cacheMemberFromSession(await call('bootstrapSession', {}));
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
    if (!auth.currentUser) return '';
    return getFirebaseIdToken(auth.currentUser, Boolean(forceRefresh));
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
    completeTotpSignIn,
    clearPendingMfa,
    beginTotpEnrollment,
    completeTotpEnrollment,
    cancelTotpEnrollment,
    sendPasswordReset,
    signOut,
    bootstrapSession,
    completeFirstActivation,
    getCurrentUser,
    getCurrentMember,
    getIdToken,
    getAppCheckToken,
    friendlyAuthError
});

window.DLegalAuthClient = DLegalAuthClient;

export default DLegalAuthClient;
export { DLegalAuthClient };
