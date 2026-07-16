const assert = require('assert');

const projectId = process.env.GCLOUD_PROJECT || 'dlegal-7678-c7a28';
const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const databasePath = `projects/${projectId}/databases/(default)`;
const documentPath = `${databasePath}/documents/dlegal/app_state`;
const documentUrl = `http://${emulatorHost}/v1/${documentPath}`;
const commitUrl = `http://${emulatorHost}/v1/${databasePath}/documents:commit`;

function base64Url(value) {
    return Buffer.from(JSON.stringify(value))
        .toString('base64')
        .replace(/=/g, '')
        .replace(/\+/g, '-')
        .replace(/\//g, '_');
}

function makeToken({ uid, email, emailVerified = true, provider = 'google.com', claims = {} }) {
    const now = Math.floor(Date.now() / 1000);
    const payload = {
        aud: projectId,
        auth_time: now,
        email,
        email_verified: emailVerified,
        exp: now + 3600,
        firebase: {
            identities: email ? { email: [email] } : {},
            sign_in_provider: provider
        },
        iat: now,
        iss: `https://securetoken.google.com/${projectId}`,
        sub: uid,
        user_id: uid,
        ...claims
    };
    return `${base64Url({ alg: 'none', kid: 'fakekid', typ: 'JWT' })}.${base64Url(payload)}.`;
}

function authHeaders(token) {
    return token ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' };
}

async function expectStatus(label, promise, expected) {
    const response = await promise;
    assert.equal(response.status, expected, `${label}: expected ${expected}, received ${response.status}: ${await response.text()}`);
}

function commitPayload(revision) {
    return {
        writes: [{
            update: {
                name: documentPath,
                fields: {
                    schemaVersion: { integerValue: '1' },
                    projects: {
                        arrayValue: {
                            values: [{ mapValue: { fields: { id: { integerValue: '1' } } } }]
                        }
                    },
                    revision: { integerValue: String(revision) }
                }
            },
            updateMask: { fieldPaths: ['schemaVersion', 'projects', 'revision'] },
            updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
            currentDocument: { exists: true }
        }]
    };
}

async function readWith(token) {
    return fetch(documentUrl, { headers: authHeaders(token) });
}

async function writeWith(token, revision) {
    return fetch(commitUrl, {
        method: 'POST',
        headers: authHeaders(token),
        body: JSON.stringify(commitPayload(revision))
    });
}

async function run() {
    await expectStatus('Seed emulator document', fetch(documentUrl, {
        method: 'PATCH',
        headers: authHeaders('owner'),
        body: JSON.stringify({
            fields: {
                schemaVersion: { integerValue: '1' },
                projects: { arrayValue: { values: [] } },
                updatedAt: { timestampValue: new Date().toISOString() }
            }
        })
    }), 200);

    const owner = makeToken({ uid: 'owner-google', email: 'wing949@gmail.com' });
    const ownerPassword = makeToken({ uid: 'owner-password', email: 'wing949@gmail.com', provider: 'password' });
    const ownerUnverified = makeToken({ uid: 'owner-unverified', email: 'wing949@gmail.com', emailVerified: false });
    const outsider = makeToken({ uid: 'outsider', email: 'other@example.com' });
    const anonymous = makeToken({ uid: 'anonymous', provider: 'anonymous' });
    const member = makeToken({ uid: 'member', email: 'member@example.com', claims: { dlegalWorkspaceMember: true } });
    const editor = makeToken({ uid: 'editor', email: 'editor@example.com', claims: { dlegalRiskEditor: true } });

    await expectStatus('Unauthenticated read denied', readWith(null), 403);
    await expectStatus('Anonymous read denied', readWith(anonymous), 403);
    await expectStatus('Outsider read denied', readWith(outsider), 403);
    await expectStatus('Owner email with password provider denied', readWith(ownerPassword), 403);
    await expectStatus('Unverified owner email denied', readWith(ownerUnverified), 403);
    await expectStatus('Verified Google owner read allowed', readWith(owner), 200);
    await expectStatus('Workspace member read allowed', readWith(member), 200);
    await expectStatus('Risk editor read allowed', readWith(editor), 200);

    await expectStatus('Workspace member write denied', writeWith(member, 1), 403);
    await expectStatus('Outsider write denied', writeWith(outsider, 1), 403);
    await expectStatus('Verified Google owner migrates legacy document to revision 1', writeWith(owner, 1), 200);
    await expectStatus('Stale editor revision denied', writeWith(editor, 1), 403);
    await expectStatus('Workspace member revision 2 denied', writeWith(member, 2), 403);
    await expectStatus('Risk editor sequential revision 2 allowed', writeWith(editor, 2), 200);
    await expectStatus('Duplicate revision 2 denied', writeWith(owner, 2), 403);
    await expectStatus('Skipped revision 4 denied', writeWith(owner, 4), 403);
    await expectStatus('Verified Google owner sequential revision 3 allowed', writeWith(owner, 3), 200);

    const finalDocument = await readWith(owner);
    const finalDocumentBody = await finalDocument.text();
    assert.equal(finalDocument.status, 200, `Read final revision: ${finalDocumentBody}`);
    const finalPayload = JSON.parse(finalDocumentBody);
    assert.equal(finalPayload.fields.revision.integerValue, '3');

    console.log('Firestore auth rules tests passed.');
}

run().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
