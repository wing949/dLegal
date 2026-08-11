const { cert, getApps, initializeApp } = require('firebase-admin/app');
const { getAppCheck } = require('firebase-admin/app-check');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore } = require('firebase-admin/firestore');

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'dlegal-7678-c7a28';
const ALLOWED_EMAIL_DOMAINS = new Set(['dacvn.com.vn', 'dinco.com.vn']);
const ACTIVE_ROLES = new Set(['owner', 'admin', 'moderator', 'editor', 'viewer']);

function readServiceAccount() {
    const raw = String(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
    if (!raw) return null;

    try {
        const value = JSON.parse(raw);
        if (!value || typeof value !== 'object' || Array.isArray(value)) {
            throw new TypeError('Service account phải là một JSON object.');
        }
        return value;
    } catch (_error) {
        throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON không phải JSON hợp lệ.');
    }
}

function getAdminApp() {
    const existing = getApps().find(app => app.name === 'dlegal-vercel-api');
    if (existing) return existing;

    const serviceAccount = readServiceAccount();
    return initializeApp({
        projectId: PROJECT_ID,
        ...(serviceAccount ? { credential: cert(serviceAccount) } : {})
    }, 'dlegal-vercel-api');
}

function getHeader(req, name) {
    const value = req?.headers?.[String(name).toLowerCase()];
    return Array.isArray(value) ? value[0] : String(value || '').trim();
}

function getBearerToken(req) {
    const authorization = getHeader(req, 'authorization');
    const match = authorization.match(/^Bearer\s+(.+)$/i);
    return match ? match[1].trim() : '';
}

function normalizeEmail(value) {
    return String(value || '').trim().toLowerCase();
}

function isAllowedCompanyEmail(value) {
    const email = normalizeEmail(value);
    const parts = email.split('@');
    return parts.length === 2 && Boolean(parts[0]) && ALLOWED_EMAIL_DOMAINS.has(parts[1]);
}

function hasValidWorkspaceClaims(decodedToken) {
    const role = String(decodedToken?.dlegalRole || '');
    const status = String(decodedToken?.dlegalStatus || '');
    return decodedToken?.dlegalWorkspaceMember === true
        && status === 'active'
        && ACTIVE_ROLES.has(role)
        && decodedToken?.email_verified === true
        && isAllowedCompanyEmail(decodedToken?.email);
}

function isInvalidIdTokenError(error) {
    const code = String(error?.code || error?.errorInfo?.code || '').trim().toLowerCase();
    return new Set([
        'auth/argument-error',
        'auth/id-token-expired',
        'auth/id-token-revoked',
        'auth/invalid-id-token',
        'auth/user-disabled',
        'auth/user-not-found'
    ]).has(code);
}

function isAppCheckKeyFetchError(error) {
    const message = String(error?.message || '').trim().toLowerCase();
    return [
        'error fetching json web keys',
        'error fetching public keys',
        'failed to fetch',
        'fetch failed',
        'network',
        'socket',
        'timed out',
        'timeout',
        'econn',
        'enotfound',
        'eai_again'
    ].some(fragment => message.includes(fragment));
}

function isInvalidAppCheckTokenError(error) {
    const code = String(error?.code || error?.errorInfo?.code || '').trim().toLowerCase();
    if (isAppCheckKeyFetchError(error)) return false;
    return new Set([
        'app-check/app-check-token-expired',
        'app-check/invalid-argument',
        'app-check/invalid-token'
    ]).has(code);
}

async function verifyAppCheck(req, overrides = {}) {
    const token = getHeader(req, 'x-firebase-appcheck');
    const enforce = String(process.env.FIREBASE_APP_CHECK_ENFORCE || '').toLowerCase() === 'true';

    if (!token) {
        if (enforce) {
            const error = new Error('Thiếu App Check token.');
            error.code = 'app-check/missing-token';
            error.statusCode = 401;
            throw error;
        }
        return { enforced: false, verified: false };
    }

    try {
        const verifyToken = overrides.verifyToken ||
            (value => getAppCheck(getAdminApp()).verifyToken(value));
        const result = await verifyToken(token);
        return { enforced: enforce, verified: true, appId: String(result?.appId || '') };
    } catch (cause) {
        if (enforce) {
            const invalidToken = isInvalidAppCheckTokenError(cause);
            const error = new Error(invalidToken
                ? 'App Check token không hợp lệ.'
                : 'Dịch vụ App Check tạm thời chưa phản hồi.');
            error.code = invalidToken
                ? 'app-check/invalid-token'
                : 'app-check/unavailable';
            error.statusCode = invalidToken ? 401 : 503;
            error.cause = cause;
            throw error;
        }
        return { enforced: false, verified: false };
    }
}

function workspaceAccessError(message, statusCode = 403) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

function validMemberRecord(uid, decodedToken, data) {
    const email = normalizeEmail(decodedToken?.email);
    const role = String(data?.role || '');
    const status = String(data?.status || '');
    return Boolean(uid)
        && data
        && data.uid === uid
        && isAllowedCompanyEmail(email)
        && data.normalizedEmail === email
        && data.email === email
        && data.emailVerified === true
        && decodedToken?.email_verified === true
        && ACTIVE_ROLES.has(role)
        && status === 'active'
        && decodedToken?.dlegalWorkspaceMember === true
        && decodedToken?.dlegalRole === role
        && decodedToken?.dlegalStatus === status;
}

async function authenticateWorkspaceRequest(req, overrides = {}) {
    const idToken = getBearerToken(req);
    if (!idToken) {
        throw workspaceAccessError('Phiên đăng nhập không hợp lệ.', 401);
    }

    const adminApp = overrides.app || getAdminApp();
    const adminAuth = overrides.auth || getAuth(adminApp);
    const adminDb = overrides.db || getFirestore(adminApp);
    let decodedToken;
    try {
        decodedToken = await adminAuth.verifyIdToken(idToken, true);
    } catch (cause) {
        const invalidToken = isInvalidIdTokenError(cause);
        const error = workspaceAccessError(
            invalidToken
                ? 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.'
                : 'Dịch vụ xác thực tạm thời chưa phản hồi.',
            invalidToken ? 401 : 503
        );
        error.code = invalidToken ? 'auth/invalid-id-token' : 'auth/unavailable';
        error.cause = cause;
        throw error;
    }

    if (!hasValidWorkspaceClaims(decodedToken)) {
        throw workspaceAccessError('Tài khoản chưa được cấp quyền truy cập DLegal.');
    }

    const uid = String(decodedToken.uid || decodedToken.sub || '');
    let memberSnapshot;
    try {
        memberSnapshot = await adminDb.collection('dlegal_workspace_members').doc(uid).get();
    } catch (cause) {
        const error = workspaceAccessError('Không thể kiểm tra quyền truy cập lúc này.', 503);
        error.cause = cause;
        throw error;
    }
    if (!memberSnapshot.exists || !validMemberRecord(uid, decodedToken, memberSnapshot.data())) {
        throw workspaceAccessError('Tài khoản chưa được cấp quyền truy cập DLegal.');
    }

    const member = memberSnapshot.data();

    const appCheck = await (overrides.verifyAppCheck || verifyAppCheck)(req);
    return {
        uid,
        email: normalizeEmail(decodedToken.email),
        role: String(member.role || ''),
        member,
        decodedToken,
        appCheck
    };
}

module.exports = {
    authenticateWorkspaceRequest,
    getAdminApp,
    getBearerToken,
    hasValidWorkspaceClaims,
    isInvalidIdTokenError,
    isInvalidAppCheckTokenError,
    isAllowedCompanyEmail,
    normalizeEmail,
    readServiceAccount,
    validMemberRecord,
    verifyAppCheck
};
