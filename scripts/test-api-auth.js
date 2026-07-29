const assert = require('node:assert/strict');
const {
    authenticateWorkspaceRequest,
    getBearerToken,
    hasValidWorkspaceClaims,
    isInvalidIdTokenError,
    isInvalidAppCheckTokenError,
    isAllowedCompanyEmail,
    normalizeEmail,
    validMemberRecord,
    verifyAppCheck
} = require('../api/_firebase-auth');

assert.equal(normalizeEmail('  USER@DACVN.COM.VN '), 'user@dacvn.com.vn');
assert.equal(isAllowedCompanyEmail('user@dacvn.com.vn'), true);
assert.equal(isAllowedCompanyEmail('user@dinco.com.vn'), true);
assert.equal(isAllowedCompanyEmail('user@sub.dacvn.com.vn'), false);
assert.equal(isAllowedCompanyEmail('user@gmail.com'), false);

const validClaims = {
    email: 'editor@dacvn.com.vn',
    email_verified: true,
    dlegalWorkspaceMember: true,
    dlegalRole: 'editor',
    dlegalStatus: 'active'
};

assert.equal(hasValidWorkspaceClaims(validClaims), true);
assert.equal(hasValidWorkspaceClaims({ ...validClaims, email_verified: false }), false);
assert.equal(hasValidWorkspaceClaims({ ...validClaims, dlegalStatus: 'suspended' }), false);
assert.equal(hasValidWorkspaceClaims({ ...validClaims, dlegalRole: 'unknown' }), false);
assert.equal(hasValidWorkspaceClaims({ ...validClaims, email: 'editor@gmail.com' }), false);

const validMember = {
    uid: 'editor-uid',
    email: 'editor@dacvn.com.vn',
    normalizedEmail: 'editor@dacvn.com.vn',
    emailVerified: true,
    mfaRequired: false,
    mfaEnrolled: false,
    role: 'editor',
    status: 'active'
};
const validToken = { ...validClaims, uid: 'editor-uid', sub: 'editor-uid' };
assert.equal(validMemberRecord('editor-uid', validToken, validMember), true);
assert.equal(validMemberRecord('editor-uid', validToken, { ...validMember, status: 'suspended' }), false);
assert.equal(validMemberRecord('editor-uid', validToken, { ...validMember, role: 'owner' }), false);
assert.equal(validMemberRecord('editor-uid', { ...validToken, email: 'other@dacvn.com.vn' }, validMember), false);

assert.equal(getBearerToken({ headers: { authorization: 'Bearer token-value' } }), 'token-value');
assert.equal(getBearerToken({ headers: {} }), '');

async function assertAppCheckError({
    cause,
    expectedStatus,
    expectedMessage
}) {
    await assert.rejects(
        () => verifyAppCheck(
            { headers: { 'x-firebase-appcheck': 'app-check-token' } },
            {
                verifyToken: async token => {
                    assert.equal(token, 'app-check-token');
                    throw cause;
                }
            }
        ),
        error => {
            assert.equal(error.statusCode, expectedStatus);
            assert.equal(error.message, expectedMessage);
            assert.equal(error.cause, cause);
            return true;
        }
    );
}

async function run() {
    const previousAppCheckEnforcement = process.env.FIREBASE_APP_CHECK_ENFORCE;
    process.env.FIREBASE_APP_CHECK_ENFORCE = 'true';
    try {
        const invalidTokenError = new Error('Token signature is invalid.');
        invalidTokenError.code = 'app-check/invalid-argument';
        assert.equal(isInvalidAppCheckTokenError(invalidTokenError), true);
        await assertAppCheckError({
            cause: invalidTokenError,
            expectedStatus: 401,
            expectedMessage: 'App Check token không hợp lệ.'
        });

        const transientError = new Error('App Check backend unavailable.');
        transientError.code = 'app-check/internal-error';
        assert.equal(isInvalidAppCheckTokenError(transientError), false);
        await assertAppCheckError({
            cause: transientError,
            expectedStatus: 503,
            expectedMessage: 'Dịch vụ App Check tạm thời chưa phản hồi.'
        });

        // Firebase Admin hiện gom lỗi tải JWKS vào app-check/invalid-argument.
        // Kiểm tra thông điệp giúp không đăng xuất người dùng khi mạng/JWKS lỗi.
        const keyFetchError = new Error(
            'Error fetching Json Web Keys: getaddrinfo EAI_AGAIN firebaseappcheck.googleapis.com'
        );
        keyFetchError.code = 'app-check/invalid-argument';
        assert.equal(isInvalidAppCheckTokenError(keyFetchError), false);
        await assertAppCheckError({
            cause: keyFetchError,
            expectedStatus: 503,
            expectedMessage: 'Dịch vụ App Check tạm thời chưa phản hồi.'
        });
    } finally {
        if (previousAppCheckEnforcement === undefined) {
            delete process.env.FIREBASE_APP_CHECK_ENFORCE;
        } else {
            process.env.FIREBASE_APP_CHECK_ENFORCE = previousAppCheckEnforcement;
        }
    }

    const invalidIdTokenCause = new Error('Expired Firebase ID token.');
    invalidIdTokenCause.code = 'auth/id-token-expired';
    assert.equal(isInvalidIdTokenError(invalidIdTokenCause), true);
    await assert.rejects(
        () => authenticateWorkspaceRequest(
            { headers: { authorization: 'Bearer expired-token' } },
            { auth: { verifyIdToken: async () => { throw invalidIdTokenCause; } }, db: {} }
        ),
        error => {
            assert.equal(error.statusCode, 401);
            assert.equal(error.code, 'auth/invalid-id-token');
            assert.equal(error.cause, invalidIdTokenCause);
            return true;
        }
    );

    const authIamCause = new Error('Firebase Auth service account lacks permission.');
    authIamCause.code = 'auth/insufficient-permission';
    authIamCause.statusCode = 403;
    assert.equal(isInvalidIdTokenError(authIamCause), false);
    await assert.rejects(
        () => authenticateWorkspaceRequest(
            { headers: { authorization: 'Bearer valid-looking-token' } },
            { auth: { verifyIdToken: async () => { throw authIamCause; } }, db: {} }
        ),
        error => {
            assert.equal(error.statusCode, 503);
            assert.equal(error.code, 'auth/unavailable');
            assert.equal(error.cause, authIamCause);
            return true;
        }
    );

    let revokedCheck = false;
    const result = await authenticateWorkspaceRequest(
        { headers: { authorization: 'Bearer token-value' } },
        {
            auth: {
                async verifyIdToken(token, checkRevoked) {
                    assert.equal(token, 'token-value');
                    revokedCheck = checkRevoked;
                    return validToken;
                }
            },
            db: {
                collection(name) {
                    assert.equal(name, 'dlegal_workspace_members');
                    return {
                        doc(uid) {
                            assert.equal(uid, 'editor-uid');
                            return {
                                async get() {
                                    return { exists: true, data: () => validMember };
                                }
                            };
                        }
                    };
                }
            },
            verifyAppCheck: async () => ({ verified: true })
        }
    );
    assert.equal(revokedCheck, true);
    assert.equal(result.uid, 'editor-uid');
    assert.equal(result.role, 'editor');
    assert.equal(result.member.normalizedEmail, 'editor@dacvn.com.vn');

    const ownerToken = {
        ...validToken,
        email: 'owner@dinco.com.vn',
        dlegalRole: 'owner'
    };
    const ownerMember = {
        ...validMember,
        uid: 'editor-uid',
        email: 'owner@dinco.com.vn',
        normalizedEmail: 'owner@dinco.com.vn',
        role: 'owner',
        mfaRequired: false,
        mfaEnrolled: false
    };
    const owner = await authenticateWorkspaceRequest(
        { headers: { authorization: 'Bearer owner-token' } },
        {
            auth: { verifyIdToken: async () => ownerToken },
            db: {
                collection: () => ({
                    doc: () => ({ get: async () => ({ exists: true, data: () => ownerMember }) })
                })
            },
            verifyAppCheck: async () => ({ verified: true })
        }
    );
    assert.equal(owner.role, 'owner');

    const ownerWithoutTotp = await authenticateWorkspaceRequest(
        { headers: { authorization: 'Bearer owner-token' } },
        {
            auth: { verifyIdToken: async () => ({ ...ownerToken, firebase: {} }) },
            db: {
                collection: () => ({
                    doc: () => ({ get: async () => ({ exists: true, data: () => ownerMember }) })
                })
            },
            verifyAppCheck: async () => ({ verified: true })
        }
    );
    assert.equal(ownerWithoutTotp.role, 'owner');

    console.log('API Firebase auth and Firestore allowlist checks passed.');
}

run().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
