const assert = require('assert');

const projectId = process.env.GCLOUD_PROJECT || 'dlegal-7678-c7a28';
const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const storageHost = process.env.FIREBASE_STORAGE_EMULATOR_HOST || '127.0.0.1:9199';
const bucket = `${projectId}.appspot.com`;
const databasePath = `projects/${projectId}/databases/(default)`;
const documentsBase = `http://${firestoreHost}/v1/${databasePath}/documents`;
const commitUrl = `http://${firestoreHost}/v1/${databasePath}/documents:commit`;
const storageBase = `http://${storageHost}/v0/b/${bucket}/o`;

function base64Url(value) {
    return Buffer.from(JSON.stringify(value))
        .toString('base64')
        .replace(/=/g, '')
        .replace(/\+/g, '-')
        .replace(/\//g, '_');
}

function makeToken({ uid, email, role = 'editor', secondFactor = '' }) {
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
        user_id: uid,
        dlegalWorkspaceMember: true,
        dlegalRole: role,
        dlegalStatus: 'active'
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

function projectMarkerIdForProject(value) {
    return `active_${Buffer.from(String(value).normalize('NFC'), 'utf8').toString('base64url')}`;
}

function memberFields({ uid, email, role, status = 'active', mfaEnrolled = false }) {
    const now = new Date().toISOString();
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

async function seedRolePolicy(role, permissions) {
    const fields = {
        schemaVersion: { integerValue: '1' },
        role: { stringValue: role },
        permissions: {
            arrayValue: {
                values: permissions.map(permission => ({ stringValue: permission }))
            }
        },
        revision: { integerValue: '1' },
        updatedAt: timestampValue(),
        updatedBy: { stringValue: 'owner-uid' },
        reason: { stringValue: 'Kiểm thử Storage policy quyền động' }
    };
    return expectStatus(`Seed role policy ${role}`, fetch(
        `${documentsBase}/dlegal_role_policies/${role}`,
        {
            method: 'PATCH',
            headers: authHeaders('owner', { 'Content-Type': 'application/json' }),
            body: JSON.stringify({ fields })
        }
    ), 200);
}

async function deleteRolePolicy(role) {
    return expectStatus(`Delete role policy ${role}`, fetch(
        `${documentsBase}/dlegal_role_policies/${role}`,
        {
            method: 'DELETE',
            headers: authHeaders('owner')
        }
    ), 200);
}

async function seedActiveProject(targetProjectId) {
    const now = new Date().toISOString();
    const markerDocumentId = projectMarkerIdForProject(targetProjectId);
    return expectStatus(`Seed active project ${targetProjectId}`, fetch(
        commitUrl,
        {
            method: 'POST',
            headers: authHeaders('owner', { 'Content-Type': 'application/json' }),
            body: JSON.stringify({ writes: [{ update: {
                name: `${databasePath}/documents/dlegal_active_projects/${markerDocumentId}`,
                fields: {
                    schemaVersion: { integerValue: '1' },
                    id: { stringValue: markerDocumentId },
                    projectId: { stringValue: targetProjectId },
                    status: { stringValue: 'active' },
                    activatedAt: timestampValue(now),
                    activatedBy: { stringValue: 'migration-v1' },
                    sourceStateRevision: { integerValue: '1' }
                }
            }, currentDocument: { exists: false } }] })
        }
    ), 200);
}

async function deleteActiveProjectMarker(targetProjectId) {
    const markerDocumentId = projectMarkerIdForProject(targetProjectId);
    return expectStatus(`Delete active project marker ${targetProjectId}`, fetch(
        `${documentsBase}/dlegal_active_projects/${encodeURIComponent(markerDocumentId)}`,
        { method: 'DELETE', headers: authHeaders('owner') }
    ), 200);
}

async function seedWorkItem({ id, projectId: targetProjectId, assigneeUid }) {
    return expectStatus(`Seed work item ${id}`, fetch(`${documentsBase}/dlegal_project_work_items/${id}`, {
        method: 'PATCH',
        headers: authHeaders('owner', { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ fields: {
            id: { stringValue: id },
            projectId: { stringValue: targetProjectId },
            projectMarkerId: { stringValue: projectMarkerIdForProject(targetProjectId) },
            assigneeUid: { stringValue: assigneeUid }
        } })
    }), 200);
}

async function seedWorkItemRecord({ workItemId, recordType, recordId }) {
    const collection = recordType === 'revision' ? 'revisions' : 'documents';
    return expectStatus(`Seed finalized ${recordType} ${recordId}`, fetch(
        `${documentsBase}/dlegal_project_work_items/${workItemId}/${collection}/${recordId}`,
        {
            method: 'PATCH',
            headers: authHeaders('owner', { 'Content-Type': 'application/json' }),
            body: JSON.stringify({ fields: {
                id: { stringValue: recordId },
                workItemId: { stringValue: workItemId }
            } })
        }
    ), 200);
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
    // The Storage Emulator decodes literal percent signs in object names twice.
    // Preserve RFC3986-encoded work-item IDs (for example "%E1...") while
    // keeping the REST path compatible with ordinary object names.
    const encodedName = encodeURIComponent(name).replace(/%25/g, '%2525');
    return `${storageBase}/${encodedName}${altMedia ? '?alt=media' : ''}`;
}

async function run() {
    await seedMember({ uid: 'viewer', email: 'viewer@dacvn.com.vn', role: 'viewer' });
    await seedMember({ uid: 'editor', email: 'editor@dinco.com.vn', role: 'editor' });
    await seedMember({ uid: 'moderator', email: 'moderator@dacvn.com.vn', role: 'moderator' });
    await seedMember({ uid: 'admin', email: 'admin@dacvn.com.vn', role: 'admin' });
    await seedMember({ uid: 'editor-2', email: 'editor2@dinco.com.vn', role: 'editor' });
    await seedMember({ uid: 'demoted-viewer', email: 'demoted-viewer@dacvn.com.vn', role: 'viewer' });
    await seedMember({
        uid: 'suspended-admin',
        email: 'suspended-admin@dacvn.com.vn',
        role: 'admin',
        status: 'suspended'
    });
    const workItemId = 'project-1__s2__submission';
    await seedActiveProject('project-1');
    await seedWorkItem({ id: workItemId, projectId: 'project-1', assigneeUid: 'editor' });
    const unicodeProjectId = 'Dự án KCN 1';
    const unicodeWorkItemId = 'D%E1%BB%B1%20%C3%A1n%20KCN%201__s2__submission';
    await seedActiveProject(unicodeProjectId);
    await seedWorkItem({ id: unicodeWorkItemId, projectId: unicodeProjectId, assigneeUid: 'editor' });

    const viewer = makeToken({ uid: 'viewer', email: 'viewer@dacvn.com.vn', role: 'viewer' });
    const editor = makeToken({ uid: 'editor', email: 'editor@dinco.com.vn', role: 'editor' });
    const moderator = makeToken({ uid: 'moderator', email: 'moderator@dacvn.com.vn', role: 'moderator' });
    const admin = makeToken({ uid: 'admin', email: 'admin@dacvn.com.vn', role: 'admin' });
    const editor2 = makeToken({ uid: 'editor-2', email: 'editor2@dinco.com.vn', role: 'editor' });
    const demotedViewerWithStaleAdminClaims = makeToken({
        uid: 'demoted-viewer',
        email: 'demoted-viewer@dacvn.com.vn',
        role: 'admin'
    });
    const suspendedAdminWithStaleClaims = makeToken({
        uid: 'suspended-admin',
        email: 'suspended-admin@dacvn.com.vn',
        role: 'admin'
    });
    const adminWithLegacyTotp = makeToken({
        uid: 'admin',
        email: 'admin@dacvn.com.vn',
        role: 'admin',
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
    await expectStatus('Suspended member document overrides stale active token claims', multipartUpload({
        name: 'private/legal/suspended-stale-claims.pdf',
        contentType: 'application/pdf',
        metadata: {
            ...internalMetadata,
            originalName: 'suspended-stale-claims.pdf',
            uploaderUid: 'suspended-admin'
        },
        token: suspendedAdminWithStaleClaims
    }), 403);
    await expectStatus('Viewer cannot upload internal legal asset', multipartUpload({
        name: privateName,
        contentType: 'application/pdf',
        metadata: { ...internalMetadata, uploaderUid: 'viewer' },
        token: viewer
    }), 403);
    await expectStatus('Current member role blocks upload despite stale elevated token role', multipartUpload({
        name: 'private/legal/demoted-stale-admin.pdf',
        contentType: 'application/pdf',
        metadata: {
            ...internalMetadata,
            originalName: 'demoted-stale-admin.pdf',
            uploaderUid: 'demoted-viewer'
        },
        token: demotedViewerWithStaleAdminClaims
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
    await expectStatus('Suspended member document blocks delete despite stale active admin claims', fetch(objectUrl(privateName), {
        method: 'DELETE',
        headers: authHeaders(suspendedAdminWithStaleClaims)
    }), 403);
    await expectStatus('Editor cannot delete private object', fetch(objectUrl(privateName), {
        method: 'DELETE',
        headers: authHeaders(editor)
    }), 403);
    await expectStatus('Current member role overrides stale elevated token role', fetch(objectUrl(privateName), {
        method: 'DELETE',
        headers: authHeaders(demotedViewerWithStaleAdminClaims)
    }), 403);
    await expectStatus('Admin password-only deletes private object', fetch(objectUrl(privateName), {
        method: 'DELETE',
        headers: authHeaders(admin)
    }), 204);
    await seedRolePolicy('editor', ['workspace.access']);
    await expectStatus('Removing library.upload from Editor blocks a new upload immediately', multipartUpload({
        name: 'private/legal/dynamic-policy-denied.pdf',
        contentType: 'application/pdf',
        metadata: {
            ...internalMetadata,
            originalName: 'dynamic-policy-denied.pdf'
        },
        token: editor
    }), 403);
    await deleteRolePolicy('editor');

    const librarySharedPath = 'private/shared/library/shared_library_test/file_library_test';
    const librarySharedMetadata = {
        scope: 'library',
        resourceId: 'shared_library_test',
        fileId: 'file_library_test',
        originalName: 'van-ban-thu-vien.pdf',
        uploaderUid: 'editor',
        classification: 'internal'
    };
    await expectStatus('Viewer cannot upload a shared library resource', multipartUpload({
        name: librarySharedPath,
        contentType: 'application/pdf',
        metadata: { ...librarySharedMetadata, uploaderUid: 'viewer' },
        token: viewer
    }), 403);
    await expectStatus('Editor uploads a shared library draft', multipartUpload({
        name: librarySharedPath,
        contentType: 'application/pdf',
        metadata: librarySharedMetadata,
        token: editor
    }), 200);
    await expectStatus('Shared resource cannot be read directly from Storage', fetch(objectUrl(librarySharedPath, true), {
        headers: authHeaders(viewer)
    }), 403);
    await expectStatus('Uploader can discard an unfinalized shared library draft', fetch(objectUrl(librarySharedPath), {
        method: 'DELETE',
        headers: authHeaders(editor)
    }), 204);

    const internalSharedPath = 'private/shared/internal/shared_internal_test/file_internal_test';
    const internalSharedMetadata = {
        scope: 'internal',
        resourceId: 'shared_internal_test',
        fileId: 'file_internal_test',
        originalName: 'bieu-mau-noi-bo.pdf',
        uploaderUid: 'admin',
        classification: 'internal'
    };
    await expectStatus('Editor without internal-data permission cannot upload shared internal data', multipartUpload({
        name: internalSharedPath,
        contentType: 'application/pdf',
        metadata: { ...internalSharedMetadata, uploaderUid: 'editor' },
        token: editor
    }), 403);
    await expectStatus('Admin uploads a shared internal-data draft', multipartUpload({
        name: internalSharedPath,
        contentType: 'application/pdf',
        metadata: internalSharedMetadata,
        token: admin
    }), 200);
    await expectStatus('Admin can discard an unfinalized shared internal-data draft', fetch(objectUrl(internalSharedPath), {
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

    const organizationProfilePath = 'private/organizations/org_tu_van/profile/orgfile_profile';
    const organizationProfileMetadata = {
        organizationId: 'org_tu_van',
        fileId: 'orgfile_profile',
        originalName: 'ho-so-nang-luc.pdf',
        uploaderUid: 'editor',
        classification: 'restricted'
    };
    await expectStatus('Viewer cannot upload organization profile', multipartUpload({
        name: organizationProfilePath,
        contentType: 'application/pdf',
        metadata: { ...organizationProfileMetadata, uploaderUid: 'viewer' },
        token: viewer
    }), 403);
    await expectStatus('Organization profile metadata must match path', multipartUpload({
        name: organizationProfilePath,
        contentType: 'application/pdf',
        metadata: { ...organizationProfileMetadata, fileId: 'orgfile_khac' },
        token: editor
    }), 403);
    await expectStatus('Editor uploads organization profile draft', multipartUpload({
        name: organizationProfilePath,
        contentType: 'application/pdf',
        metadata: organizationProfileMetadata,
        token: editor
    }), 200);
    await expectStatus('Client cannot directly read organization profile', fetch(objectUrl(organizationProfilePath, true), {
        headers: authHeaders(editor)
    }), 403);
    await expectStatus('Another editor cannot discard organization profile draft', fetch(objectUrl(organizationProfilePath), {
        method: 'DELETE',
        headers: authHeaders(editor2)
    }), 403);
    await expectStatus('Uploader can discard uncommitted organization profile draft', fetch(objectUrl(organizationProfilePath), {
        method: 'DELETE',
        headers: authHeaders(editor)
    }), 204);

    await expectStatus('Project metadata must reference an active marker', multipartUpload({
        name: 'private/projects/project-1/evidence.pdf',
        contentType: 'application/pdf',
        metadata: {
            projectId: 'project-2',
            projectMarkerId: projectMarkerIdForProject('project-2'),
            originalName: 'evidence.pdf',
            uploaderUid: 'editor',
            classification: 'restricted'
        },
        token: editor
    }), 403);

    const projectCodeFolder = 'D2503_FRT2';
    const projectUploadMetadata = {
        projectId: 'project-1',
        projectMarkerId: projectMarkerIdForProject('project-1'),
        originalName: 'logo.png',
        uploaderUid: 'editor',
        classification: 'internal'
    };
    await expectStatus('Code_ShortName project folder accepts metadata with the real active project ID', multipartUpload({
        name: `private/projects/${projectCodeFolder}/identity/logo_D2503_FRT2_123.png`,
        contentType: 'image/png',
        metadata: projectUploadMetadata,
        token: editor,
        content: 'png-test'
    }), 200);
    await expectStatus('Project identity rejects an executable name disguised as PNG', multipartUpload({
        name: `private/projects/${projectCodeFolder}/identity/malware-spoofed.exe`,
        contentType: 'image/png',
        metadata: {
            ...projectUploadMetadata,
            originalName: 'malware-spoofed.exe'
        },
        token: editor,
        content: 'MZ-test'
    }), 403);
    await expectStatus('Project rendering rejects an image above the 10 MiB limit', multipartUpload({
        name: `private/projects/${projectCodeFolder}/renderings/oversized.png`,
        contentType: 'image/png',
        metadata: {
            ...projectUploadMetadata,
            originalName: 'oversized.png'
        },
        token: editor,
        content: 'x'.repeat((10 * 1024 * 1024) + 1)
    }), 403);
    await expectStatus('Project rendering accepts a valid JPEG within the image limit', multipartUpload({
        name: `private/projects/${projectCodeFolder}/renderings/rendering_D2503_FRT2_123.jpg`,
        contentType: 'image/jpeg',
        metadata: {
            ...projectUploadMetadata,
            originalName: 'rendering.jpg'
        },
        token: editor,
        content: 'jpeg-test'
    }), 200);
    await expectStatus('Legacy project image route rejects a PDF MIME with executable names', multipartUpload({
        name: `private/projects/${projectCodeFolder}/malware-spoofed.exe`,
        contentType: 'application/pdf',
        metadata: {
            ...projectUploadMetadata,
            originalName: 'malware-spoofed.exe'
        },
        token: editor,
        content: 'MZ-test'
    }), 403);
    await expectStatus('Generic project upload rejects a forged uploader', multipartUpload({
        name: `private/projects/${projectCodeFolder}/forged-uploader.pdf`,
        contentType: 'application/pdf',
        metadata: {
            ...projectUploadMetadata,
            originalName: 'forged-uploader.pdf',
            uploaderUid: 'editor-2'
        },
        token: editor
    }), 403);
    await expectStatus('Project identity upload rejects a public classification', multipartUpload({
        name: `private/projects/${projectCodeFolder}/identity/public-logo.png`,
        contentType: 'image/png',
        metadata: {
            ...projectUploadMetadata,
            originalName: 'public-logo.png',
            classification: 'public'
        },
        token: editor,
        content: 'png-test'
    }), 403);
    await expectStatus('Project rendering rejects an executable content type', multipartUpload({
        name: `private/projects/${projectCodeFolder}/renderings/malware.exe`,
        contentType: 'application/octet-stream',
        metadata: {
            ...projectUploadMetadata,
            originalName: 'malware.exe'
        },
        token: editor,
        content: 'MZ-test'
    }), 403);
    await expectStatus('Project document rejects a PDF MIME with executable names', multipartUpload({
        name: `private/projects/${projectCodeFolder}/documents/s2/malware-spoofed.exe`,
        contentType: 'application/pdf',
        metadata: {
            ...projectUploadMetadata,
            originalName: 'malware-spoofed.exe'
        },
        token: editor,
        content: 'MZ-test'
    }), 403);
    await expectStatus('Project document accepts a valid PDF envelope', multipartUpload({
        name: `private/projects/${projectCodeFolder}/documents/s2/evidence.pdf`,
        contentType: 'application/pdf',
        metadata: {
            ...projectUploadMetadata,
            originalName: 'evidence.pdf'
        },
        token: editor
    }), 200);
    await expectStatus('Project document rejects an empty file', multipartUpload({
        name: `private/projects/${projectCodeFolder}/documents/s2/empty.pdf`,
        contentType: 'application/pdf',
        metadata: {
            ...projectUploadMetadata,
            originalName: 'empty.pdf'
        },
        token: editor,
        content: ''
    }), 403);
    await expectStatus('Project document rejects a file above the 50 MiB limit', multipartUpload({
        name: `private/projects/${projectCodeFolder}/documents/s2/oversized.pdf`,
        contentType: 'application/pdf',
        metadata: {
            ...projectUploadMetadata,
            originalName: 'oversized.pdf'
        },
        token: editor,
        content: 'x'.repeat((50 * 1024 * 1024) + 1)
    }), 403);

    const revisionPath = `private/projects/project-1/work-items/${workItemId}/revision/rev_finalized/file_first`;
    const revisionMetadata = {
        projectId: 'project-1',
        projectMarkerId: projectMarkerIdForProject('project-1'),
        workItemId,
        recordType: 'revision',
        recordId: 'rev_finalized',
        fileId: 'file_first',
        originalName: 'to-trinh.pdf',
        uploaderUid: 'editor',
        classification: 'internal'
    };
    await expectStatus('Viewer cannot upload work-item file', multipartUpload({
        name: revisionPath,
        contentType: 'application/pdf',
        metadata: { ...revisionMetadata, uploaderUid: 'viewer' },
        token: viewer
    }), 403);
    await expectStatus('Unassigned editor cannot upload work-item file', multipartUpload({
        name: revisionPath,
        contentType: 'application/pdf',
        metadata: { ...revisionMetadata, uploaderUid: 'editor-2' },
        token: editor2
    }), 403);
    const moderatorRevisionPath = `private/projects/project-1/work-items/${workItemId}/revision/rev_moderator/file_moderator`;
    await expectStatus('Moderator uploads a work-item file for another assignee', multipartUpload({
        name: moderatorRevisionPath,
        contentType: 'application/pdf',
        metadata: {
            ...revisionMetadata,
            recordId: 'rev_moderator',
            fileId: 'file_moderator',
            originalName: 'moderator-checkin.pdf',
            uploaderUid: 'moderator'
        },
        token: moderator
    }), 200);
    await seedRolePolicy('moderator', ['workspace.access', 'work_item.check_in']);
    await expectStatus('Moderator without check_in_any cannot upload another assignee work-item file', multipartUpload({
        name: `private/projects/project-1/work-items/${workItemId}/revision/rev_moderator_denied/file_moderator_denied`,
        contentType: 'application/pdf',
        metadata: {
            ...revisionMetadata,
            recordId: 'rev_moderator_denied',
            fileId: 'file_moderator_denied',
            originalName: 'moderator-denied.pdf',
            uploaderUid: 'moderator'
        },
        token: moderator
    }), 403);
    await deleteRolePolicy('moderator');
    await expectStatus('Assigned editor uploads immutable work-item file', multipartUpload({
        name: revisionPath,
        contentType: 'application/pdf',
        metadata: revisionMetadata,
        token: editor
    }), 200);
    await expectStatus('Work-item file cannot be overwritten', multipartUpload({
        name: revisionPath,
        contentType: 'application/pdf',
        metadata: revisionMetadata,
        token: editor,
        content: '%PDF-1.7\nreplacement'
    }), 403);
    await seedWorkItemRecord({ workItemId, recordType: 'revision', recordId: 'rev_finalized' });
    await expectStatus('Uploader cannot delete finalized work-item file', fetch(objectUrl(revisionPath), {
        method: 'DELETE',
        headers: authHeaders(editor)
    }), 403);
    await expectStatus('Admin cannot delete finalized work-item file', fetch(objectUrl(revisionPath), {
        method: 'DELETE',
        headers: authHeaders(admin)
    }), 403);
    const lateFinalizedPath = `private/projects/project-1/work-items/${workItemId}/revision/rev_finalized/file_late`;
    await expectStatus('Cannot upload another file after a work-item revision is finalized', multipartUpload({
        name: lateFinalizedPath,
        contentType: 'application/pdf',
        metadata: {
            ...revisionMetadata,
            fileId: 'file_late',
            originalName: 'bo-sung-sau-khi-chot.pdf'
        },
        token: editor
    }), 403);

    const draftPath = `private/projects/project-1/work-items/${workItemId}/revision/rev_draft/file_draft`;
    await expectStatus('Assigned editor uploads work-item draft', multipartUpload({
        name: draftPath,
        contentType: 'application/pdf',
        metadata: {
            ...revisionMetadata,
            recordId: 'rev_draft',
            fileId: 'file_draft'
        },
        token: editor
    }), 200);
    await expectStatus('Another editor cannot discard draft', fetch(objectUrl(draftPath), {
        method: 'DELETE',
        headers: authHeaders(editor2)
    }), 403);
    await expectStatus('Uploader can discard uncommitted draft', fetch(objectUrl(draftPath), {
        method: 'DELETE',
        headers: authHeaders(editor)
    }), 204);

    const adminDraftPath = `private/projects/project-1/work-items/${workItemId}/document/doc_draft/file_admin_cleanup`;
    await expectStatus('Assigned editor uploads document draft', multipartUpload({
        name: adminDraftPath,
        contentType: 'application/pdf',
        metadata: {
            ...revisionMetadata,
            recordType: 'document',
            recordId: 'doc_draft',
            fileId: 'file_admin_cleanup'
        },
        token: editor
    }), 200);
    await expectStatus('Admin can discard uncommitted draft', fetch(objectUrl(adminDraftPath), {
        method: 'DELETE',
        headers: authHeaders(admin)
    }), 204);

    const unicodeDraftPath = `private/projects/${unicodeProjectId}/work-items/${unicodeWorkItemId}/revision/rev_unicode/file_unicode`;
    const unicodeUpload = JSON.parse(await expectStatus('Assigned editor uploads draft for Unicode project ID', multipartUpload({
        name: unicodeDraftPath,
        contentType: 'application/pdf',
        metadata: {
            projectId: unicodeProjectId,
            projectMarkerId: projectMarkerIdForProject(unicodeProjectId),
            workItemId: unicodeWorkItemId,
            recordType: 'revision',
            recordId: 'rev_unicode',
            fileId: 'file_unicode',
            originalName: 'to-trinh.pdf',
            uploaderUid: 'editor',
            classification: 'internal'
        },
        token: editor
    }), 200));
    assert.equal(unicodeUpload.name, unicodeDraftPath);
    await expectStatus(
        'Client cannot read work-item artifact metadata directly',
        fetch(objectUrl(unicodeUpload.name), { headers: authHeaders(editor) }),
        403
    );
    assert.equal(unicodeUpload.metadata.projectId, unicodeProjectId);
    assert.equal(unicodeUpload.metadata.workItemId, unicodeWorkItemId);
    await expectStatus('Uploader discards Unicode project draft', fetch(objectUrl(unicodeUpload.name), {
        method: 'DELETE',
        headers: authHeaders(editor)
    }), 204);

    const cadPath = `private/projects/project-1/work-items/${workItemId}/document/doc_cad/file_cad`;
    await expectStatus('Assigned editor uploads DWG as octet-stream', multipartUpload({
        name: cadPath,
        contentType: 'application/octet-stream',
        metadata: {
            projectId: 'project-1',
            projectMarkerId: projectMarkerIdForProject('project-1'),
            workItemId,
            recordType: 'document',
            recordId: 'doc_cad',
            fileId: 'file_cad',
            originalName: 'mat-bang.dwg',
            uploaderUid: 'editor',
            classification: 'restricted'
        },
        token: editor,
        content: 'AC1027'
    }), 200);
    await seedWorkItemRecord({ workItemId, recordType: 'document', recordId: 'doc_cad' });
    await expectStatus('Uploader cannot delete finalized document file', fetch(objectUrl(cadPath), {
        method: 'DELETE',
        headers: authHeaders(editor)
    }), 403);
    await expectStatus('Octet-stream executable extension is denied', multipartUpload({
        name: `private/projects/project-1/work-items/${workItemId}/document/doc_exe/file_exe`,
        contentType: 'application/octet-stream',
        metadata: {
            projectId: 'project-1',
            projectMarkerId: projectMarkerIdForProject('project-1'),
            workItemId,
            recordType: 'document',
            recordId: 'doc_exe',
            fileId: 'file_exe',
            originalName: 'malware.exe',
            uploaderUid: 'editor',
            classification: 'restricted'
        },
        token: editor,
        content: 'MZ'
    }), 403);
    await expectStatus('Work-item metadata must match every path segment', multipartUpload({
        name: `private/projects/project-1/work-items/${workItemId}/document/doc_wrong/file_wrong`,
        contentType: 'application/pdf',
        metadata: {
            ...revisionMetadata,
            recordType: 'document',
            recordId: 'doc_other',
            fileId: 'file_wrong'
        },
        token: editor
    }), 403);

    const finalizedPath = `private/projects/project-1/work-items/${workItemId}/revision/rev_server_finalized/file_server_finalized`;
    await expectStatus('Admin SDK seeds server-finalized work-item file', multipartUpload({
        name: finalizedPath,
        contentType: 'application/pdf',
        metadata: {
            ...revisionMetadata,
            recordId: 'rev_server_finalized',
            fileId: 'file_server_finalized',
            finalized: 'true'
        },
        token: 'owner'
    }), 200);
    await expectStatus('Client cannot delete a server-finalized artifact', fetch(objectUrl(finalizedPath), {
        method: 'DELETE',
        headers: authHeaders(editor)
    }), 403);

    const deletedProjectDraftPath = `private/projects/project-1/work-items/${workItemId}/revision/rev_deleted_project/file_deleted_project`;
    await expectStatus('Assigned editor uploads draft before project deletion', multipartUpload({
        name: deletedProjectDraftPath,
        contentType: 'application/pdf',
        metadata: {
            ...revisionMetadata,
            recordId: 'rev_deleted_project',
            fileId: 'file_deleted_project'
        },
        token: editor
    }), 200);
    await deleteActiveProjectMarker('project-1');
    await expectStatus('Deleted project rejects new work-item upload', multipartUpload({
        name: `private/projects/project-1/work-items/${workItemId}/revision/rev_after_delete/file_after_delete`,
        contentType: 'application/pdf',
        metadata: {
            ...revisionMetadata,
            recordId: 'rev_after_delete',
            fileId: 'file_after_delete'
        },
        token: editor
    }), 403);
    await expectStatus('Deleted project rejects client draft mutation', fetch(objectUrl(deletedProjectDraftPath), {
        method: 'DELETE',
        headers: authHeaders(editor)
    }), 403);
    await expectStatus('Deleted project rejects generic project upload', multipartUpload({
        name: 'private/projects/project-1/after-delete.pdf',
        contentType: 'application/pdf',
        metadata: {
            projectId: 'project-1',
            projectMarkerId: projectMarkerIdForProject('project-1'),
            originalName: 'after-delete.pdf',
            uploaderUid: 'editor',
            classification: 'internal'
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
