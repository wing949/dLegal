const assert = require('node:assert/strict');
const {
    authenticateWorkspaceRequest,
    getBearerToken,
    hasValidWorkspaceClaims,
    isAllowedCompanyEmail,
    normalizeEmail,
    validMemberRecord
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

async function run() {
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
        dlegalRole: 'owner',
        firebase: { sign_in_second_factor: 'totp' }
    };
    const ownerMember = {
        ...validMember,
        uid: 'editor-uid',
        email: 'owner@dinco.com.vn',
        normalizedEmail: 'owner@dinco.com.vn',
        role: 'owner',
        mfaRequired: true,
        mfaEnrolled: true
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

    await assert.rejects(
        () => authenticateWorkspaceRequest(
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
        ),
        error => error.statusCode === 403 && /TOTP/.test(error.message)
    );

    console.log('API Firebase auth and Firestore allowlist checks passed.');
}

run().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
