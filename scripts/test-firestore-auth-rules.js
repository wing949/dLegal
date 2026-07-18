const assert = require('assert');

const projectId = process.env.GCLOUD_PROJECT || 'dlegal-7678-c7a28';
const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const databasePath = `projects/${projectId}/databases/(default)`;
const documentsBase = `http://${emulatorHost}/v1/${databasePath}/documents`;
const commitUrl = `http://${emulatorHost}/v1/${databasePath}/documents:commit`;

function base64Url(value) {
    return Buffer.from(JSON.stringify(value))
        .toString('base64')
        .replace(/=/g, '')
        .replace(/\+/g, '-')
        .replace(/\//g, '_');
}

function makeToken({ uid, email, emailVerified = true, secondFactor = '', claims = {} }) {
    const now = Math.floor(Date.now() / 1000);
    const firebaseClaim = {
        identities: email ? { email: [email] } : {},
        sign_in_provider: 'password'
    };
    if (secondFactor) firebaseClaim.sign_in_second_factor = secondFactor;
    const payload = {
        aud: projectId,
        auth_time: now,
        email,
        email_verified: emailVerified,
        exp: now + 3600,
        firebase: firebaseClaim,
        iat: now,
        iss: `https://securetoken.google.com/${projectId}`,
        sub: uid,
        user_id: uid,
        ...claims
    };
    return `${base64Url({ alg: 'none', kid: 'fakekid', typ: 'JWT' })}.${base64Url(payload)}.`;
}

function headers(token) {
    return token
        ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
        : { 'Content-Type': 'application/json' };
}

async function expectStatus(label, promise, expected) {
    const response = await promise;
    const body = await response.text();
    assert.equal(response.status, expected, `${label}: expected ${expected}, received ${response.status}: ${body}`);
    return body ? JSON.parse(body) : null;
}

function documentUrl(path) {
    return `${documentsBase}/${path}`;
}

function timestampValue(value = new Date().toISOString()) {
    return { timestampValue: value };
}

function memberFields({ uid, email, role, status = 'active', mfaEnrolled = false }) {
    const now = new Date().toISOString();
    const active = status === 'active';
    return {
        schemaVersion: { integerValue: '1' },
        uid: { stringValue: uid },
        email: { stringValue: email },
        normalizedEmail: { stringValue: email },
        displayName: { stringValue: `User ${uid}` },
        role: { stringValue: role },
        status: { stringValue: status },
        emailVerified: { booleanValue: true },
        mfaRequired: { booleanValue: false },
        mfaEnrolled: { booleanValue: mfaEnrolled },
        createdAt: timestampValue(now),
        createdBy: { stringValue: 'bootstrap-owner' },
        updatedAt: timestampValue(now),
        updatedBy: { stringValue: 'bootstrap-owner' },
        activatedAt: active ? timestampValue(now) : { nullValue: null },
        lastSignInAt: { nullValue: null }
    };
}

async function seedDocument(path, fields) {
    return expectStatus(`Seed ${path}`, fetch(documentUrl(path), {
        method: 'PATCH',
        headers: headers('owner'),
        body: JSON.stringify({ fields })
    }), 200);
}

function encodeValue(value) {
    if (value === null) return { nullValue: null };
    if (typeof value === 'string') return { stringValue: value };
    if (typeof value === 'boolean') return { booleanValue: value };
    if (Number.isInteger(value)) return { integerValue: String(value) };
    if (typeof value === 'number') return { doubleValue: value };
    if (Array.isArray(value)) return { arrayValue: { values: value.map(encodeValue) } };
    if (typeof value === 'object') {
        return {
            mapValue: {
                fields: Object.fromEntries(Object.entries(value).map(([key, item]) => [key, encodeValue(item)]))
            }
        };
    }
    throw new TypeError(`Unsupported Firestore value: ${typeof value}`);
}

function appStateCommit(revision, projects = [{ id: 1, name: 'Dự án kiểm thử' }], extraFields = {}) {
    const fields = {
        schemaVersion: { integerValue: '1' },
        projects: encodeValue(projects),
        revision: { integerValue: String(revision) },
        ...extraFields
    };
    return {
        writes: [{
            update: { name: `${databasePath}/documents/dlegal/app_state`, fields },
            updateMask: { fieldPaths: Object.keys(fields) },
            updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
            currentDocument: { exists: true }
        }]
    };
}

async function commitWith(token, payload) {
    return fetch(commitUrl, {
        method: 'POST',
        headers: headers(token),
        body: JSON.stringify(payload)
    });
}

function schedulePlanCommit(uid) {
    const planId = 'project-1_v0';
    const plan = {
        id: planId,
        schemaVersion: 1,
        projectId: 'project-1',
        version: 0,
        name: 'Kế hoạch ban đầu',
        reason: 'Khởi tạo kế hoạch',
        createdAt: new Date().toISOString(),
        createdBy: uid,
        projectStart: '2026-07-01',
        projectFinish: '2026-07-31',
        projectDurationWorkingDays: 23,
        tasks: [{
            id: '1',
            name: 'Chuẩn bị đầu tư',
            plannedStart: '2026-07-01',
            plannedFinish: '2026-07-31',
            durationWorkingDays: 23,
            assignee: 'Mr.Kim'
        }]
    };
    return {
        writes: [{
            update: {
                name: `${databasePath}/documents/dlegal_schedule_plans/${planId}`,
                fields: {
                    schemaVersion: { integerValue: '1' },
                    projectId: { stringValue: 'project-1' },
                    version: { integerValue: '0' },
                    plan: encodeValue(plan),
                    createdBy: { stringValue: uid }
                }
            },
            updateMask: {
                fieldPaths: ['schemaVersion', 'projectId', 'version', 'plan', 'createdBy']
            },
            updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
            currentDocument: { exists: false }
        }]
    };
}

function avatarCommit({
    pathUid,
    dataUid = pathUid,
    imageData = 'data:image/webp;base64,UklGRg==',
    exists = false,
    extraFields = {},
    useServerTimestamp = true
}) {
    const fields = {
        schemaVersion: { integerValue: '1' },
        uid: { stringValue: dataUid },
        imageData: { stringValue: imageData },
        ...extraFields
    };
    if (!useServerTimestamp) fields.updatedAt = timestampValue('2026-01-01T00:00:00.000Z');
    const write = {
        update: {
            name: `${databasePath}/documents/dlegal_user_avatars/${pathUid}`,
            fields
        },
        updateMask: { fieldPaths: Object.keys(fields) },
        currentDocument: { exists }
    };
    if (useServerTimestamp) {
        write.updateTransforms = [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }];
    }
    return { writes: [write] };
}

async function run() {
    const members = [
        { uid: 'viewer', email: 'viewer@dacvn.com.vn', role: 'viewer' },
        { uid: 'editor', email: 'editor@dinco.com.vn', role: 'editor' },
        { uid: 'admin', email: 'admin@dacvn.com.vn', role: 'admin' },
        { uid: 'owner-uid', email: 'owner@dinco.com.vn', role: 'owner' },
        { uid: 'pending', email: 'pending@dacvn.com.vn', role: 'viewer', status: 'pending' },
        { uid: 'suspended', email: 'suspended@dacvn.com.vn', role: 'editor', status: 'suspended' },
        { uid: 'outside', email: 'outside@example.com', role: 'viewer' }
    ];
    for (const member of members) {
        await seedDocument(`dlegal_workspace_members/${member.uid}`, memberFields(member));
    }
    await seedDocument('dlegal/app_state', {
        schemaVersion: { integerValue: '1' },
        projects: encodeValue([{ id: 1, name: 'Dự án kiểm thử' }]),
        revision: { integerValue: '1' },
        updatedAt: timestampValue()
    });

    const viewer = makeToken({ uid: 'viewer', email: 'viewer@dacvn.com.vn' });
    const editor = makeToken({ uid: 'editor', email: 'editor@dinco.com.vn' });
    const admin = makeToken({ uid: 'admin', email: 'admin@dacvn.com.vn' });
    const adminWithLegacyTotp = makeToken({
        uid: 'admin',
        email: 'admin@dacvn.com.vn',
        secondFactor: 'totp'
    });
    const owner = makeToken({ uid: 'owner-uid', email: 'owner@dinco.com.vn' });
    const pending = makeToken({ uid: 'pending', email: 'pending@dacvn.com.vn' });
    const suspended = makeToken({ uid: 'suspended', email: 'suspended@dacvn.com.vn' });
    const outside = makeToken({ uid: 'outside', email: 'outside@example.com' });
    const spoofed = makeToken({ uid: 'viewer', email: 'attacker@dacvn.com.vn' });

    await expectStatus('Unauthenticated app-state read denied', fetch(documentUrl('dlegal/app_state')), 403);
    await expectStatus('Viewer app-state read allowed', fetch(documentUrl('dlegal/app_state'), { headers: headers(viewer) }), 200);
    await expectStatus('Editor app-state read allowed', fetch(documentUrl('dlegal/app_state'), { headers: headers(editor) }), 200);
    await expectStatus('Admin password-only app-state read allowed', fetch(documentUrl('dlegal/app_state'), { headers: headers(admin) }), 200);
    await expectStatus('Owner password-only app-state read allowed', fetch(documentUrl('dlegal/app_state'), { headers: headers(owner) }), 200);
    await expectStatus('Legacy TOTP token remains compatible', fetch(documentUrl('dlegal/app_state'), { headers: headers(adminWithLegacyTotp) }), 200);
    await expectStatus('Pending member app-state read denied', fetch(documentUrl('dlegal/app_state'), { headers: headers(pending) }), 403);
    await expectStatus('Suspended member app-state read denied', fetch(documentUrl('dlegal/app_state'), { headers: headers(suspended) }), 403);
    await expectStatus('Outside-domain member app-state read denied', fetch(documentUrl('dlegal/app_state'), { headers: headers(outside) }), 403);
    await expectStatus('Token/member email mismatch denied', fetch(documentUrl('dlegal/app_state'), { headers: headers(spoofed) }), 403);

    await expectStatus('Member may get own profile', fetch(documentUrl('dlegal_workspace_members/viewer'), { headers: headers(viewer) }), 200);
    await expectStatus('Member cannot get another profile', fetch(documentUrl('dlegal_workspace_members/editor'), { headers: headers(viewer) }), 403);
    await expectStatus('Member collection list denied', fetch(documentUrl('dlegal_workspace_members'), { headers: headers(admin) }), 403);
    await expectStatus('Client member update denied', fetch(documentUrl('dlegal_workspace_members/viewer'), {
        method: 'PATCH',
        headers: headers(viewer),
        body: JSON.stringify({ fields: memberFields(members[0]) })
    }), 403);

    await expectStatus('Active member creates own valid avatar', commitWith(viewer, avatarCommit({
        pathUid: 'viewer'
    })), 200);
    await expectStatus('Unauthenticated avatar create denied', commitWith('', avatarCommit({
        pathUid: 'editor'
    })), 403);
    await expectStatus('Member gets own avatar', fetch(documentUrl('dlegal_user_avatars/viewer'), {
        headers: headers(viewer)
    }), 200);
    await expectStatus('Other member cannot get avatar', fetch(documentUrl('dlegal_user_avatars/viewer'), {
        headers: headers(editor)
    }), 403);
    await expectStatus('Manager cannot list avatar collection', fetch(documentUrl('dlegal_user_avatars'), {
        headers: headers(admin)
    }), 403);
    await expectStatus('Cross-user avatar create denied', commitWith(viewer, avatarCommit({
        pathUid: 'editor'
    })), 403);
    await expectStatus('Pending member avatar create denied', commitWith(pending, avatarCommit({
        pathUid: 'pending'
    })), 403);
    await expectStatus('Suspended member avatar create denied', commitWith(suspended, avatarCommit({
        pathUid: 'suspended'
    })), 403);
    await expectStatus('Mismatched token email avatar create denied', commitWith(spoofed, avatarCommit({
        pathUid: 'viewer',
        exists: true
    })), 403);
    await expectStatus('Avatar MIME spoof denied', commitWith(editor, avatarCommit({
        pathUid: 'editor',
        imageData: 'data:image/png;base64,UklGRg=='
    })), 403);
    await expectStatus('Malformed avatar base64 denied', commitWith(editor, avatarCommit({
        pathUid: 'editor',
        imageData: 'data:image/webp;base64,not-valid_*'
    })), 403);
    await expectStatus('Avatar schema pollution denied on create', commitWith(editor, avatarCommit({
        pathUid: 'editor',
        extraFields: { role: { stringValue: 'owner' } }
    })), 403);
    await expectStatus('Oversized avatar denied', commitWith(editor, avatarCommit({
        pathUid: 'editor',
        imageData: `data:image/webp;base64,${'A'.repeat(90000)}`
    })), 403);
    await expectStatus('Avatar UID hijack denied', commitWith(viewer, avatarCommit({
        pathUid: 'viewer',
        dataUid: 'editor',
        exists: true
    })), 403);
    await expectStatus('Avatar schema pollution denied on update', commitWith(viewer, avatarCommit({
        pathUid: 'viewer',
        exists: true,
        extraFields: { role: { stringValue: 'owner' } }
    })), 403);
    await expectStatus('Client-controlled avatar timestamp denied', commitWith(viewer, avatarCommit({
        pathUid: 'viewer',
        exists: true,
        useServerTimestamp: false
    })), 403);
    await expectStatus('Valid own avatar update allowed', commitWith(viewer, avatarCommit({
        pathUid: 'viewer',
        exists: true,
        imageData: 'data:image/webp;base64,UklGRlZQOA=='
    })), 200);
    await expectStatus('Other member cannot delete avatar', fetch(documentUrl('dlegal_user_avatars/viewer'), {
        method: 'DELETE',
        headers: headers(editor)
    }), 403);
    await expectStatus('Member deletes own avatar', fetch(documentUrl('dlegal_user_avatars/viewer'), {
        method: 'DELETE',
        headers: headers(viewer)
    }), 200);

    await expectStatus('Viewer app-state write denied', commitWith(viewer, appStateCommit(2)), 403);
    await expectStatus('Editor sequential revision allowed', commitWith(editor, appStateCommit(2)), 200);
    await expectStatus('Stale editor revision denied', commitWith(editor, appStateCommit(2)), 403);
    await expectStatus('Admin password-only sequential revision allowed', commitWith(admin, appStateCommit(3)), 200);
    await expectStatus('Legacy TOTP token sequential revision allowed', commitWith(adminWithLegacyTotp, appStateCommit(4)), 200);
    await expectStatus('Schema pollution denied', commitWith(editor, appStateCommit(5, [{ id: 1 }], {
        injectedRole: { stringValue: 'owner' }
    })), 403);
    await expectStatus('Skipped revision denied', commitWith(owner, appStateCommit(6)), 403);
    await expectStatus('Owner password-only sequential revision allowed', commitWith(owner, appStateCommit(5)), 200);

    await expectStatus('Viewer schedule plan create denied', commitWith(viewer, schedulePlanCommit('viewer')), 403);
    await expectStatus('Editor schedule plan create allowed', commitWith(editor, schedulePlanCommit('editor')), 200);

    await expectStatus('Provision jobs are backend-only', fetch(documentUrl('dlegal_user_provision_jobs/job-1'), { headers: headers(admin) }), 403);
    await expectStatus('RPC rate limits are backend-only', fetch(documentUrl('dlegal_auth_rpc_rate_limits/limit-1'), { headers: headers(owner) }), 403);
    await expectStatus('Access audit is backend-only', fetch(documentUrl('dlegal_access_audit/event-1'), { headers: headers(owner) }), 403);
    await expectStatus('Unknown collections default-deny', fetch(documentUrl('unexpected/doc-1'), { headers: headers(owner) }), 403);

    console.log('Firestore allowlist and RBAC rules tests passed.');
}

run().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
