const assert = require('assert');

const projectId = process.env.GCLOUD_PROJECT || 'dlegal-7678-c7a28';
const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const storageHost = process.env.FIREBASE_STORAGE_EMULATOR_HOST || '127.0.0.1:9199';
const bucket = `${projectId}.appspot.com`;
const databasePath = `projects/${projectId}/databases/(default)`;
const documentsBase = `http://${firestoreHost}/v1/${databasePath}/documents`;
const storageBase = `http://${storageHost}/v0/b/${bucket}/o`;

function base64Url(value) {
    return Buffer.from(JSON.stringify(value))
        .toString('base64')
        .replace(/=/g, '')
        .replace(/\+/g, '-')
        .replace(/\//g, '_');
}

function makeToken({ uid, email, secondFactor = '' }) {
    const now = Math.floor(Date.now() / 1000);
    const firebaseClaim = {
        identities: { email: [email] },
        sign_in_provider: 'password'
    };
    if (secondFactor) firebaseClaim.sign_in_second_factor = secondFactor;
    const payload = {
        aud: projectId,
        auth_time: now,
        email,
        email_verified: true,
        exp: now + 3600,
        firebase: firebaseClaim,
        iat: now,
        iss: `https://securetoken.google.com/${projectId}`,
        sub: uid,
        user_id: uid
    };
    return `${base64Url({ alg: 'none', kid: 'fakekid', typ: 'JWT' })}.${base64Url(payload)}.`;
}

function authHeaders(token, extra = {}) {
    return token ? { Authorization: `Bearer ${token}`, ...extra } : extra;
}

async function expectStatus(label, promise, expected) {
    const response = await promise;
    const body = await response.text();
    assert.equal(response.status, expected, `${label}: expected ${expected}, received ${response.status}: ${body}`);
    return body;
}

function timestampValue(value = new Date().toISOString()) {
    return { timestampValue: value };
}

function memberFields({ uid, email, role, mfaEnrolled = false }) {
    const now = new Date().toISOString();
    return {
        schemaVersion: { integerValue: '1' },
        uid: { stringValue: uid },
        email: { stringValue: email },
        normalizedEmail: { stringValue: email },
        displayName: { stringValue: `User ${uid}` },
        role: { stringValue: role },
        status: { stringValue: 'active' },
        emailVerified: { booleanValue: true },
        mfaRequired: { booleanValue: false },
        mfaEnrolled: { booleanValue: mfaEnrolled },
        createdAt: timestampValue(now),
        createdBy: { stringValue: 'bootstrap-owner' },
        updatedAt: timestampValue(now),
        updatedBy: { stringValue: 'bootstrap-owner' },
        activatedAt: timestampValue(now),
        lastSignInAt: { nullValue: null }
    };
}

async function seedMember(member) {
    return expectStatus(`Seed member ${member.uid}`, fetch(`${documentsBase}/dlegal_workspace_members/${member.uid}`, {
        method: 'PATCH',
        headers: authHeaders('owner', { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ fields: memberFields(member) })
    }), 200);
}

function multipartUpload({ name, contentType, metadata, token, content = '%PDF-1.7\nDLegal test' }) {
    const boundary = `dlegal-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const descriptor = JSON.stringify({ name, contentType, metadata });
    const body = Buffer.from([
        `--${boundary}\r\n`,
        'Content-Type: application/json; charset=UTF-8\r\n\r\n',
        descriptor,
        `\r\n--${boundary}\r\n`,
        `Content-Type: ${contentType}\r\n\r\n`,
        content,
        `\r\n--${boundary}--\r\n`
    ].join(''), 'utf8');
    return fetch(`${storageBase}?name=${encodeURIComponent(name)}`, {
        method: 'POST',
        headers: authHeaders(token, {
            'Content-Type': `multipart/related; boundary=${boundary}`,
            'x-goog-upload-protocol': 'multipart',
            'Content-Length': String(body.length)
        }),
        body
    });
}

function objectUrl(name, altMedia = false) {
    return `${storageBase}/${encodeURIComponent(name)}${altMedia ? '?alt=media' : ''}`;
}

async function run() {
    await seedMember({ uid: 'viewer', email: 'viewer@dacvn.com.vn', role: 'viewer' });
    await seedMember({ uid: 'editor', email: 'editor@dinco.com.vn', role: 'editor' });
    await seedMember({ uid: 'admin', email: 'admin@dacvn.com.vn', role: 'admin' });

    const viewer = makeToken({ uid: 'viewer', email: 'viewer@dacvn.com.vn' });
    const editor = makeToken({ uid: 'editor', email: 'editor@dinco.com.vn' });
    const admin = makeToken({ uid: 'admin', email: 'admin@dacvn.com.vn' });
    const adminWithLegacyTotp = makeToken({
        uid: 'admin',
        email: 'admin@dacvn.com.vn',
        secondFactor: 'totp'
    });

    const publicName = 'public/legal/luat-dat-dai-test.pdf';
    await expectStatus('Admin SDK seed public legal asset', multipartUpload({
        name: publicName,
        contentType: 'application/pdf',
        metadata: {},
        token: 'owner'
    }), 200);
    await expectStatus('Public legal asset is anonymously readable', fetch(objectUrl(publicName, true)), 200);
    await expectStatus('Public legal asset rejects client upload', multipartUpload({
        name: 'public/legal/client-write.pdf',
        contentType: 'application/pdf',
        metadata: {},
        token: editor
    }), 403);

    const privateName = 'private/legal/internal-test.pdf';
    const internalMetadata = {
        originalName: 'internal-test.pdf',
        uploaderUid: 'editor',
        classification: 'internal',
        sourceDocumentCode: 'VB-TEST-01'
    };
    await expectStatus('Viewer cannot upload internal legal asset', multipartUpload({
        name: privateName,
        contentType: 'application/pdf',
        metadata: { ...internalMetadata, uploaderUid: 'viewer' },
        token: viewer
    }), 403);
    await expectStatus('Editor uploads valid immutable internal asset', multipartUpload({
        name: privateName,
        contentType: 'application/pdf',
        metadata: internalMetadata,
        token: editor
    }), 200);
    await expectStatus('Unauthenticated private read denied', fetch(objectUrl(privateName, true)), 403);
    await expectStatus('Active viewer private read allowed', fetch(objectUrl(privateName, true), { headers: authHeaders(viewer) }), 200);
    await expectStatus('Admin password-only private read allowed', fetch(objectUrl(privateName, true), { headers: authHeaders(admin) }), 200);
    await expectStatus('Legacy TOTP token private read allowed', fetch(objectUrl(privateName, true), { headers: authHeaders(adminWithLegacyTotp) }), 200);
    await expectStatus('Existing private object cannot be overwritten', multipartUpload({
        name: privateName,
        contentType: 'application/pdf',
        metadata: internalMetadata,
        token: editor,
        content: '%PDF-1.7\nreplacement'
    }), 403);
    await expectStatus('Editor cannot delete private object', fetch(objectUrl(privateName), {
        method: 'DELETE',
        headers: authHeaders(editor)
    }), 403);
    await expectStatus('Admin password-only deletes private object', fetch(objectUrl(privateName), {
        method: 'DELETE',
        headers: authHeaders(admin)
    }), 204);

    await expectStatus('Executable content type denied', multipartUpload({
        name: 'private/legal/malware.exe',
        contentType: 'application/octet-stream',
        metadata: {
            originalName: 'malware.exe',
            uploaderUid: 'editor',
            classification: 'restricted',
            sourceDocumentCode: ''
        },
        token: editor,
        content: 'MZ'
    }), 403);
    await expectStatus('Project metadata must match path', multipartUpload({
        name: 'private/projects/project-1/evidence.pdf',
        contentType: 'application/pdf',
        metadata: {
            projectId: 'project-2',
            originalName: 'evidence.pdf',
            uploaderUid: 'editor',
            classification: 'restricted'
        },
        token: editor
    }), 403);
    await expectStatus('Default path is denied', multipartUpload({
        name: 'unscoped/file.pdf',
        contentType: 'application/pdf',
        metadata: {},
        token: editor
    }), 403);

    console.log('Firebase Storage allowlist and RBAC rules tests passed.');
}

run().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
