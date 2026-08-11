const assert = require('assert');

const projectId = process.env.GCLOUD_PROJECT || 'dlegal-7678-c7a28';
const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const databasePath = `projects/${projectId}/databases/(default)`;
const documentsBase = `http://${emulatorHost}/v1/${databasePath}/documents`;
const commitUrl = `http://${emulatorHost}/v1/${databasePath}/documents:commit`;
const runQueryUrl = `http://${emulatorHost}/v1/${databasePath}/documents:runQuery`;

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
    assert.doesNotMatch(
        body,
        /maximum of 1000 expressions/i,
        `${label}: Firestore Rules cạn ngân sách biểu thức thay vì đánh giá đúng invariant`
    );
    assert.equal(response.status, expected, `${label}: expected ${expected}, received ${response.status}: ${body}`);
    return body ? JSON.parse(body) : null;
}

function documentUrl(path) {
    return `${documentsBase}/${path}`;
}

function timestampValue(value = new Date().toISOString()) {
    return { timestampValue: value };
}

function projectMarkerIdForProject(value) {
    return `active_${Buffer.from(String(value).normalize('NFC'), 'utf8').toString('base64url')}`;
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

function rolePolicyFields(role, permissions, revision = 1) {
    return {
        schemaVersion: { integerValue: '1' },
        role: { stringValue: role },
        permissions: {
            arrayValue: {
                values: permissions.map(permission => ({ stringValue: permission }))
            }
        },
        revision: { integerValue: String(revision) },
        updatedAt: timestampValue(),
        updatedBy: { stringValue: 'owner-uid' },
        reason: { stringValue: 'Kiểm thử policy quyền động' }
    };
}

async function seedDocument(path, fields) {
    return expectStatus(`Seed ${path}`, fetch(documentUrl(path), {
        method: 'PATCH',
        headers: headers('owner'),
        body: JSON.stringify({ fields })
    }), 200);
}

async function seedDocumentByCommit(path, fields) {
    return expectStatus(`Seed ${path} by commit`, fetch(commitUrl, {
        method: 'POST',
        headers: headers('owner'),
        body: JSON.stringify({ writes: [{
            update: { name: `${databasePath}/documents/${path}`, fields },
            currentDocument: { exists: false }
        }] })
    }), 200);
}

async function deleteSeedDocument(path) {
    return expectStatus(`Delete seed ${path}`, fetch(documentUrl(path), {
        method: 'DELETE',
        headers: headers('owner')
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

function querySchedulePlans(token, {
    collectionId = 'dlegal_schedule_plans',
    filters = []
} = {}) {
    const structuredQuery = {
        from: [{ collectionId }]
    };
    const normalizedFilters = filters.map(({ fieldPath, value }) => ({
        fieldFilter: {
            field: { fieldPath },
            op: 'EQUAL',
            value: encodeValue(value)
        }
    }));
    if (normalizedFilters.length === 1) {
        structuredQuery.where = normalizedFilters[0];
    } else if (normalizedFilters.length > 1) {
        structuredQuery.where = {
            compositeFilter: {
                op: 'AND',
                filters: normalizedFilters
            }
        };
    }
    return fetch(runQueryUrl, {
        method: 'POST',
        headers: headers(token),
        body: JSON.stringify({ structuredQuery })
    });
}

function schedulePlanCommit(uid, planId = 'project-1_v0', version = 0) {
    const plan = {
        id: planId,
        schemaVersion: 1,
        projectId: 'project-1',
        version,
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
                    version: { integerValue: String(version) },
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

function scheduleBaselineCommit(uid, baselineId = 'project-1_baseline-0') {
    const baseline = {
        id: baselineId,
        name: 'Kế hoạch gốc',
        reason: 'Khởi tạo baseline',
        actor: uid,
        capturedAt: new Date().toISOString(),
        projectStart: '2026-07-01',
        projectFinish: '2026-07-31',
        tasks: []
    };
    return { writes: [{
        update: {
            name: `${databasePath}/documents/dlegal_schedule_baselines/${baselineId}`,
            fields: {
                schemaVersion: { integerValue: '1' },
                projectId: { stringValue: 'project-1' },
                baseline: encodeValue(baseline),
                createdBy: { stringValue: uid }
            }
        },
        updateMask: {
            fieldPaths: ['schemaVersion', 'projectId', 'baseline', 'createdBy']
        },
        updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
        currentDocument: { exists: false }
    }] };
}

function workItemSchedulePlanCommit(uid) {
    const planId = 'workitem_project-1_r1_direct';
    const plan = {
        id: planId,
        schemaVersion: 2,
        scope: 'work_item_step',
        projectId: 'project-1',
        projectMarkerId: projectMarkerIdForProject('project-1'),
        version: 0,
        scheduleRevision: 1,
        name: 'Kế hoạch deadline ban đầu',
        reason: 'Client không được tự tạo snapshot này',
        createdAt: new Date().toISOString(),
        createdBy: uid,
        projectStart: '2026-07-01',
        projectFinish: '2026-07-31',
        projectDurationWorkingDays: 23,
        tasks: []
    };
    return { writes: [{
        update: {
            name: `${databasePath}/documents/dlegal_work_item_schedule_plans/${planId}`,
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
    }] };
}

function workItemSchedulePlanFields(targetProjectId, planId) {
    const projectMarkerId = projectMarkerIdForProject(targetProjectId);
    const plan = {
        id: planId,
        schemaVersion: 2,
        scope: 'work_item_step',
        projectId: targetProjectId,
        projectMarkerId,
        version: 0,
        scheduleRevision: 1,
        name: 'Kế hoạch deadline ban đầu',
        reason: 'Snapshot do backend tin cậy tạo',
        createdAt: new Date().toISOString(),
        createdBy: 'backend-rpc',
        projectStart: '2026-07-01',
        projectFinish: '2026-07-31',
        projectDurationWorkingDays: 23,
        tasks: []
    };
    return {
        schemaVersion: { integerValue: '1' },
        projectId: { stringValue: targetProjectId },
        version: { integerValue: '0' },
        plan: encodeValue(plan),
        createdAt: timestampValue(),
        createdBy: { stringValue: 'backend-rpc' }
    };
}

function canonicalScheduleFields(projectId) {
    const markerId = projectMarkerIdForProject(projectId);
    return {
        schemaVersion: { integerValue: '1' },
        id: { stringValue: markerId },
        projectId: { stringValue: projectId },
        projectMarkerId: { stringValue: markerId },
        scheduleRevision: { integerValue: '1' },
        activePlanId: { stringValue: 'workitem_plan_seed' },
        latestVersion: { integerValue: '0' },
        stepSchedules: encodeValue({}),
        workItemTargets: encodeValue({}),
        updatedAt: timestampValue(),
        updatedBy: { stringValue: 'backend-rpc' }
    };
}

function activeProjectFields(targetProjectId, sourceStateRevision = 1) {
    const markerId = projectMarkerIdForProject(targetProjectId);
    return {
        schemaVersion: { integerValue: '1' },
        id: { stringValue: markerId },
        projectId: { stringValue: targetProjectId },
        status: { stringValue: 'active' },
        activatedAt: timestampValue(),
        activatedBy: { stringValue: 'migration-v1' },
        sourceStateRevision: { integerValue: String(sourceStateRevision) }
    };
}

function firestoreWrite(path, data, { exists = false, serverTimestamps = [] } = {}) {
    const plainFields = Object.fromEntries(
        Object.entries(data).filter(([key]) => !serverTimestamps.includes(key))
            .map(([key, value]) => [key, encodeValue(value)])
    );
    const write = {
        update: { name: `${databasePath}/documents/${path}`, fields: plainFields },
        updateMask: { fieldPaths: Object.keys(plainFields) },
        currentDocument: { exists }
    };
    if (serverTimestamps.length) {
        write.updateTransforms = serverTimestamps.map(fieldPath => ({
            fieldPath,
            setToServerValue: 'REQUEST_TIME'
        }));
    }
    return write;
}

function workItemBase({
    actor = 'admin',
    assigneeUid = 'editor',
    assigneeName = assigneeUid ? `User ${assigneeUid}` : '',
    stateRevision = 1
} = {}) {
    return {
        schemaVersion: 1,
        id: 'project-1__s2__submission',
        projectId: 'project-1',
        projectMarkerId: projectMarkerIdForProject('project-1'),
        stepId: 2,
        itemKey: 'submission',
        title: 'Tờ trình quy hoạch 1/500',
        assigneeUid,
        assigneeName,
        assignees: assigneeUid ? { [assigneeUid]: assigneeName } : {},
        legacyAssigneeLabel: '',
        legacyComment: '',
        isAutoLinked: false,
        sourceWorkItemIds: [],
        status: 'not_started',
        latestRevision: 0,
        latestRevisionId: '',
        stateRevision,
        completedAt: null,
        completedBy: '',
        reopenedAt: null,
        reopenedBy: '',
        reopenReason: '',
        createdBy: actor,
        updatedBy: actor,
        lastEventId: 'evt_assign'
    };
}

function workItemFieldsForProject(targetProjectId, workItemId) {
    const now = timestampValue();
    const item = {
        ...workItemBase({
            actor: 'backend-rpc',
            assigneeUid: '',
            assigneeName: ''
        }),
        id: workItemId,
        projectId: targetProjectId,
        projectMarkerId: projectMarkerIdForProject(targetProjectId),
        lastEventId: 'evt_backend_seed',
        scheduleMode: 'fixed',
        plannedStartDate: '2026-07-10',
        plannedDurationWorkingDays: 5,
        plannedDeadlineDate: '2026-07-16',
        predecessorWorkItemId: '',
        lagWorkingDays: 0,
        scheduleRevision: 1,
        scheduleUpdatedBy: 'backend-rpc'
    };
    return {
        ...Object.fromEntries(Object.entries(item).map(([key, value]) => [key, encodeValue(value)])),
        createdAt: now,
        updatedAt: now,
        scheduleUpdatedAt: now
    };
}

async function seedWorkItemWithHistoricalAssigneeName() {
    const workItemId = 'project-1__s3__event_guard';
    const item = {
        ...workItemBase({ actor: 'backend-rpc', assigneeName: 'Tên cũ của User editor' }),
        id: workItemId,
        stepId: 3,
        itemKey: 'event_guard',
        title: 'Kiểm tra tính toàn vẹn audit event',
        lastEventId: 'evt_backend_seed'
    };
    const now = timestampValue();
    await seedDocument(`dlegal_project_work_items/${workItemId}`, {
        ...Object.fromEntries(Object.entries(item).map(([key, value]) => [key, encodeValue(value)])),
        createdAt: now,
        updatedAt: now
    });
}

function checkinSeededHistoricalAssigneeCommit(actor = 'editor') {
    const workItemId = 'project-1__s3__event_guard';
    const revisionId = 'rev_event_guard';
    const eventId = 'evt_event_guard';
    const assigneeName = 'Tên cũ của User editor';
    return { writes: [
        firestoreWrite(`dlegal_project_work_items/${workItemId}`, {
            status: 'completed',
            latestRevision: 1,
            latestRevisionId: revisionId,
            stateRevision: 2,
            completedBy: actor,
            updatedBy: actor,
            lastEventId: eventId
        }, { exists: true, serverTimestamps: ['completedAt', 'updatedAt'] }),
        firestoreWrite(`dlegal_project_work_items/${workItemId}/revisions/${revisionId}`, {
            schemaVersion: 1,
            id: revisionId,
            workItemId,
            projectId: 'project-1',
            revisionNo: 1,
            mode: 'standard',
            note: 'Giữ tên người phụ trách tại thời điểm phân công',
            files: [],
            createdBy: actor
        }, { serverTimestamps: ['createdAt'] }),
        firestoreWrite(`dlegal_project_work_items/${workItemId}/events/${eventId}`, {
            schemaVersion: 1,
            id: eventId,
            workItemId,
            projectId: 'project-1',
            type: 'checkin',
            actorUid: actor,
            actorName: `User ${actor}`,
            fromStatus: 'not_started',
            toStatus: 'completed',
            assigneeUid: 'editor',
            assigneeName,
            revisionId,
            revisionNo: 1,
            documentId: '',
            note: 'Giữ tên người phụ trách tại thời điểm phân công'
        }, { serverTimestamps: ['at'] })
    ] };
}

function eventData({
    id, actor, actorName = `User ${actor}`, type, fromStatus, toStatus,
    assigneeUid = 'editor', assigneeName = `User ${assigneeUid}`,
    revisionId = '', revisionNo = 0, documentId = '', note = ''
}) {
    return {
        schemaVersion: 1,
        id,
        workItemId: 'project-1__s2__submission',
        projectId: 'project-1',
        type,
        actorUid: actor,
        actorName,
        fromStatus,
        toStatus,
        assigneeUid,
        assigneeName,
        revisionId,
        revisionNo,
        documentId,
        note
    };
}

function createWorkItemCommit(
    actor = 'admin',
    actorName = `User ${actor}`,
    assigneeName = 'User editor'
) {
    const item = workItemBase({ actor, assigneeName });
    return { writes: [
        firestoreWrite(`dlegal_project_work_items/${item.id}`, item, {
            serverTimestamps: ['createdAt', 'updatedAt']
        }),
        firestoreWrite(`dlegal_project_work_items/${item.id}/events/evt_assign`, eventData({
            id: 'evt_assign', actor, actorName, assigneeName,
            type: 'assignment', fromStatus: '', toStatus: 'not_started'
        }), { serverTimestamps: ['at'] })
    ] };
}

function createPendingAssigneeWorkItemCommit(actor = 'admin') {
    const item = workItemBase({
        actor,
        assigneeUid: 'pending',
        assigneeName: 'User pending'
    });
    return { writes: [
        firestoreWrite(`dlegal_project_work_items/${item.id}`, item, {
            exists: false,
            serverTimestamps: ['createdAt', 'updatedAt']
        }),
        firestoreWrite(`dlegal_project_work_items/${item.id}/events/evt_assign`, eventData({
            id: 'evt_assign',
            actor,
            actorName: `User ${actor}`,
            assigneeUid: 'pending',
            assigneeName: 'User pending',
            type: 'assignment',
            fromStatus: '',
            toStatus: 'not_started'
        }), { exists: false, serverTimestamps: ['at'] })
    ] };
}

function reassignWorkItemCommit(
    actor,
    eventId,
    assigneeUid = 'editor-2',
    assigneeName = `User ${assigneeUid}`,
    extraFields = {}
) {
    const workItemId = 'project-1__s2__submission';
    return { writes: [
        firestoreWrite(`dlegal_project_work_items/${workItemId}`, {
            assigneeUid,
            assigneeName,
            assignees: assigneeUid ? { [assigneeUid]: assigneeName } : {},
            stateRevision: 2,
            updatedBy: actor,
            lastEventId: eventId,
            ...extraFields
        }, { exists: true, serverTimestamps: ['updatedAt'] }),
        firestoreWrite(`dlegal_project_work_items/${workItemId}/events/${eventId}`, eventData({
            id: eventId,
            actor,
            assigneeUid,
            assigneeName,
            type: 'assignment',
            fromStatus: 'not_started',
            toStatus: 'not_started'
        }), { serverTimestamps: ['at'] })
    ] };
}

async function seedWorkItemScheduleProjection() {
    const workItemId = 'project-1__s2__submission';
    const fields = {
        scheduleMode: { stringValue: 'follow_schedule' },
        plannedStartDate: { stringValue: '2026-07-10' },
        plannedDurationWorkingDays: { integerValue: '5' },
        plannedDeadlineDate: { stringValue: '2026-07-16' },
        predecessorWorkItemId: { stringValue: '' },
        lagWorkingDays: { integerValue: '0' },
        scheduleRevision: { integerValue: '1' },
        scheduleUpdatedAt: timestampValue(),
        scheduleUpdatedBy: { stringValue: 'backend-rpc' }
    };
    return expectStatus('Seed work-item schedule projection', fetch(commitUrl, {
        method: 'POST',
        headers: headers('owner'),
        body: JSON.stringify({ writes: [{
            update: {
                name: `${databasePath}/documents/dlegal_project_work_items/${workItemId}`,
                fields
            },
            updateMask: { fieldPaths: Object.keys(fields) },
            currentDocument: { exists: true }
        }] })
    }), 200);
}

function forgeWorkItemResultSummaryCommit(actor = 'admin') {
    const workItemId = 'project-1__s2__submission';
    const eventId = 'evt_forge_result_summary';
    return { writes: [
        firestoreWrite(`dlegal_project_work_items/${workItemId}`, {
            assigneeUid: 'editor',
            assigneeName: 'User editor',
            latestResultDocumentId: 'doc_forged',
            latestResultRevisionId: 'rev_forged',
            latestResultSubject: 'Kết quả giả mạo',
            stateRevision: 3,
            updatedBy: actor,
            lastEventId: eventId
        }, { exists: true, serverTimestamps: ['updatedAt'] }),
        firestoreWrite(`dlegal_project_work_items/${workItemId}/events/${eventId}`, eventData({
            id: eventId,
            actor,
            assigneeUid: 'editor',
            assigneeName: 'User editor',
            type: 'assignment',
            fromStatus: 'not_started',
            toStatus: 'not_started',
            note: 'Cố chèn bằng chứng kết quả từ client.'
        }), { serverTimestamps: ['at'] })
    ] };
}

function reassignReopenedWorkItemCommit(actor, eventId) {
    const workItemId = 'project-1__s2__submission';
    return { writes: [
        firestoreWrite(`dlegal_project_work_items/${workItemId}`, {
            assigneeUid: 'editor',
            assigneeName: 'User editor',
            stateRevision: 8,
            updatedBy: actor,
            lastEventId: eventId
        }, { exists: true, serverTimestamps: ['updatedAt'] }),
        firestoreWrite(`dlegal_project_work_items/${workItemId}/events/${eventId}`, eventData({
            id: eventId,
            actor,
            assigneeUid: 'editor',
            assigneeName: 'User editor',
            type: 'assignment',
            fromStatus: 'completed',
            toStatus: 'completed'
        }), { serverTimestamps: ['at'] })
    ] };
}

function startWorkItemCommit(actor = 'editor-2', eventId = 'evt_start', {
    fromStatus = 'not_started',
    stateRevision = 3,
    revisionNo = 1
} = {}) {
    const workItemId = 'project-1__s2__submission';
    return { writes: [
        firestoreWrite(`dlegal_project_work_items/${workItemId}`, {
            status: 'in_progress',
            stateRevision,
            updatedBy: actor,
            lastEventId: eventId
        }, { exists: true, serverTimestamps: ['updatedAt'] }),
        firestoreWrite(`dlegal_project_work_items/${workItemId}/events/${eventId}`, eventData({
            id: eventId,
            actor,
            type: 'start',
            fromStatus,
            toStatus: 'in_progress',
            assigneeUid: 'editor-2',
            assigneeName: 'User editor-2',
            revisionNo,
            note: fromStatus === 'revision_required' ? `Bắt đầu chỉnh sửa R${revisionNo}.` : `Bắt đầu thực hiện R${revisionNo}.`
        }), { serverTimestamps: ['at'] })
    ] };
}

function checkinWorkItemCommit(actor = 'editor-2', eventId = 'evt_checkin', fileCount = 1) {
    const workItemId = 'project-1__s2__submission';
    const revisionId = 'rev_first';
    const files = Array.from({ length: fileCount }, (_item, index) => {
        const fileId = `file_${index + 1}`;
        return {
            id: fileId,
            name: `Ho so ${index + 1}.pdf`,
            storagePath: `private/projects/project-1/work-items/${workItemId}/revision/${revisionId}/${fileId}`,
            contentType: 'application/pdf',
            size: 1024 + index,
            uploadedAt: '2026-07-22T07:00:00.000Z',
            uploaderUid: actor,
            generation: String(1000 + index),
            md5Hash: 'MDEyMzQ1Njc4OWFiY2RlZg=='
        };
    });
    return { writes: [
        firestoreWrite(`dlegal_project_work_items/${workItemId}`, {
            status: 'awaiting_result',
            latestRevision: 1,
            latestRevisionId: revisionId,
            stateRevision: 4,
            completedAt: null,
            completedBy: '',
            updatedBy: actor,
            lastEventId: eventId
        }, { exists: true, serverTimestamps: ['updatedAt'] }),
        firestoreWrite(`dlegal_project_work_items/${workItemId}/revisions/${revisionId}`, {
            schemaVersion: 1,
            id: revisionId,
            workItemId,
            projectId: 'project-1',
            revisionNo: 1,
            mode: 'standard',
            note: 'Hoàn thành lần 1',
            files,
            createdBy: actor
        }, { serverTimestamps: ['createdAt'] }),
        firestoreWrite(`dlegal_project_work_items/${workItemId}/events/${eventId}`, eventData({
            id: eventId,
            actor,
            type: 'checkin',
            fromStatus: 'in_progress',
            toStatus: 'awaiting_result',
            assigneeUid: 'editor-2',
            assigneeName: 'User editor-2',
            revisionId,
            revisionNo: 1,
            note: 'Hoàn thành lần 1'
        }), { serverTimestamps: ['at'] })
    ] };
}

function reopenNotStartedWorkItemCommit(actor = 'editor-2') {
    const workItemId = 'project-1__s2__submission';
    const eventId = 'evt_invalid_reopen_not_started';
    return { writes: [
        firestoreWrite(`dlegal_project_work_items/${workItemId}`, {
            status: 'revision_required',
            stateRevision: 3,
            completedAt: null,
            completedBy: '',
            reopenedBy: actor,
            reopenReason: 'Mở lại sai trạng thái',
            updatedBy: actor,
            lastEventId: eventId
        }, { exists: true, serverTimestamps: ['reopenedAt', 'updatedAt'] }),
        firestoreWrite(`dlegal_project_work_items/${workItemId}/events/${eventId}`, eventData({
            id: eventId,
            actor,
            type: 'reopen',
            fromStatus: 'not_started',
            toStatus: 'revision_required',
            assigneeUid: 'editor-2',
            assigneeName: 'User editor-2',
            note: 'Mở lại sai trạng thái'
        }), { serverTimestamps: ['at'] })
    ] };
}

function checkinCompletedWorkItemCommit(actor = 'editor-2') {
    const workItemId = 'project-1__s2__submission';
    const revisionId = 'rev_invalid_second';
    const eventId = 'evt_invalid_checkin_completed';
    return { writes: [
        firestoreWrite(`dlegal_project_work_items/${workItemId}`, {
            status: 'awaiting_result',
            latestRevision: 2,
            latestRevisionId: revisionId,
            stateRevision: 5,
            completedAt: null,
            completedBy: '',
            updatedBy: actor,
            lastEventId: eventId
        }, { exists: true, serverTimestamps: ['updatedAt'] }),
        firestoreWrite(`dlegal_project_work_items/${workItemId}/revisions/${revisionId}`, {
            schemaVersion: 1,
            id: revisionId,
            workItemId,
            projectId: 'project-1',
            revisionNo: 2,
            mode: 'standard',
            note: 'Check-in khi chưa mở lại',
            files: [],
            createdBy: actor
        }, { serverTimestamps: ['createdAt'] }),
        firestoreWrite(`dlegal_project_work_items/${workItemId}/events/${eventId}`, eventData({
            id: eventId,
            actor,
            type: 'checkin',
            fromStatus: 'awaiting_result',
            toStatus: 'awaiting_result',
            assigneeUid: 'editor-2',
            assigneeName: 'User editor-2',
            revisionId,
            revisionNo: 2,
            note: 'Check-in khi chưa mở lại'
        }), { serverTimestamps: ['at'] })
    ] };
}

function reopenWorkItemCommit(actor = 'admin') {
    const workItemId = 'project-1__s2__submission';
    return { writes: [
        firestoreWrite(`dlegal_project_work_items/${workItemId}`, {
            status: 'revision_required',
            stateRevision: 5,
            completedAt: null,
            completedBy: '',
            reopenedBy: actor,
            reopenReason: 'Cơ quan chuyên môn yêu cầu sửa',
            updatedBy: actor,
            lastEventId: 'evt_reopen'
        }, { exists: true, serverTimestamps: ['reopenedAt', 'updatedAt'] }),
        firestoreWrite(`dlegal_project_work_items/${workItemId}/events/evt_reopen`, eventData({
            id: 'evt_reopen',
            actor,
            type: 'reopen',
            fromStatus: 'awaiting_result',
            toStatus: 'revision_required',
            assigneeUid: 'editor-2',
            assigneeName: 'User editor-2',
            note: 'Cơ quan chuyên môn yêu cầu sửa'
        }), { serverTimestamps: ['at'] })
    ] };
}

function quickCheckinActiveRevisionCommit(actor = 'editor-2') {
    const workItemId = 'project-1__s2__submission';
    const revisionId = 'rev_invalid_quick_r2';
    const eventId = 'evt_invalid_quick_r2';
    const note = 'Check-in nhanh, không có nội dung hoặc tệp thay đổi.';
    return { writes: [
        firestoreWrite(`dlegal_project_work_items/${workItemId}`, {
            status: 'awaiting_result',
            latestRevision: 2,
            latestRevisionId: revisionId,
            stateRevision: 7,
            completedAt: null,
            completedBy: '',
            updatedBy: actor,
            lastEventId: eventId
        }, { exists: true, serverTimestamps: ['updatedAt'] }),
        firestoreWrite(`dlegal_project_work_items/${workItemId}/revisions/${revisionId}`, {
            schemaVersion: 1,
            id: revisionId,
            workItemId,
            projectId: 'project-1',
            revisionNo: 2,
            mode: 'quick_no_change',
            note,
            files: [],
            createdBy: actor
        }, { serverTimestamps: ['createdAt'] }),
        firestoreWrite(`dlegal_project_work_items/${workItemId}/events/${eventId}`, eventData({
            id: eventId,
            actor,
            type: 'checkin',
            fromStatus: 'in_progress',
            toStatus: 'awaiting_result',
            assigneeUid: 'editor-2',
            assigneeName: 'User editor-2',
            revisionId,
            revisionNo: 2,
            note
        }), { serverTimestamps: ['at'] })
    ] };
}

function completeSecondRevisionCommit(actor = 'editor-2') {
    const workItemId = 'project-1__s2__submission';
    const revisionId = 'rev_second';
    const eventId = 'evt_checkin_second';
    const note = 'Hoàn thành nội dung chỉnh sửa theo góp ý chuyên môn';
    return { writes: [
        firestoreWrite(`dlegal_project_work_items/${workItemId}`, {
            status: 'awaiting_result',
            latestRevision: 2,
            latestRevisionId: revisionId,
            stateRevision: 7,
            completedAt: null,
            completedBy: '',
            updatedBy: actor,
            lastEventId: eventId
        }, { exists: true, serverTimestamps: ['updatedAt'] }),
        firestoreWrite(`dlegal_project_work_items/${workItemId}/revisions/${revisionId}`, {
            schemaVersion: 1,
            id: revisionId,
            workItemId,
            projectId: 'project-1',
            revisionNo: 2,
            mode: 'standard',
            note,
            files: [],
            createdBy: actor
        }, { serverTimestamps: ['createdAt'] }),
        firestoreWrite(`dlegal_project_work_items/${workItemId}/events/${eventId}`, eventData({
            id: eventId,
            actor,
            type: 'checkin',
            fromStatus: 'in_progress',
            toStatus: 'awaiting_result',
            assigneeUid: 'editor-2',
            assigneeName: 'User editor-2',
            revisionId,
            revisionNo: 2,
            note
        }), { serverTimestamps: ['at'] })
    ] };
}

function createQuickWorkItemCommit(actor = 'admin', {
    workItemId = 'project-1__s3__quick_completion',
    itemKey = 'quick_completion',
    eventId = 'evt_assign_quick'
} = {}) {
    const item = {
        ...workItemBase({ actor }),
        id: workItemId,
        stepId: 3,
        itemKey,
        title: 'Đầu việc hoàn thành nhanh',
        lastEventId: eventId
    };
    return { writes: [
        firestoreWrite(`dlegal_project_work_items/${workItemId}`, item, {
            serverTimestamps: ['createdAt', 'updatedAt']
        }),
        firestoreWrite(`dlegal_project_work_items/${workItemId}/events/${eventId}`, {
            ...eventData({
                id: eventId,
                actor,
                type: 'assignment',
                fromStatus: '',
                toStatus: 'not_started'
            }),
            workItemId
        }, { serverTimestamps: ['at'] })
    ] };
}

function startQuickWorkItemCommit(actor = 'editor', {
    workItemId = 'project-1__s3__quick_completion',
    eventId = 'evt_start_quick_r1'
} = {}) {
    return { writes: [
        firestoreWrite(`dlegal_project_work_items/${workItemId}`, {
            status: 'in_progress',
            stateRevision: 2,
            updatedBy: actor,
            lastEventId: eventId
        }, { exists: true, serverTimestamps: ['updatedAt'] }),
        firestoreWrite(`dlegal_project_work_items/${workItemId}/events/${eventId}`, {
            ...eventData({
                id: eventId,
                actor,
                type: 'start',
                fromStatus: 'not_started',
                toStatus: 'in_progress',
                revisionNo: 1,
                note: 'Bắt đầu thực hiện R1.'
            }),
            workItemId
        }, { serverTimestamps: ['at'] })
    ] };
}

function quickCheckinFreshWorkItemCommit({
    actor = 'editor',
    workItemId = 'project-1__s3__quick_completion',
    eventId = 'evt_quick_checkin',
    revisionId = 'rev_quick_first',
    note = 'Check-in nhanh, không có nội dung hoặc tệp thay đổi.',
    eventNote = note
} = {}) {
    return { writes: [
        firestoreWrite(`dlegal_project_work_items/${workItemId}`, {
            status: 'completed',
            latestRevision: 1,
            latestRevisionId: revisionId,
            stateRevision: 3,
            completedBy: actor,
            updatedBy: actor,
            lastEventId: eventId
        }, { exists: true, serverTimestamps: ['completedAt', 'updatedAt'] }),
        firestoreWrite(`dlegal_project_work_items/${workItemId}/revisions/${revisionId}`, {
            schemaVersion: 1,
            id: revisionId,
            workItemId,
            projectId: 'project-1',
            revisionNo: 1,
            mode: 'quick_no_change',
            note,
            files: [],
            createdBy: actor
        }, { serverTimestamps: ['createdAt'] }),
        firestoreWrite(`dlegal_project_work_items/${workItemId}/events/${eventId}`, {
            ...eventData({
                id: eventId,
                actor,
                type: 'checkin',
                fromStatus: 'in_progress',
                toStatus: 'completed',
                revisionId,
                revisionNo: 1,
                note: eventNote
            }),
            workItemId
        }, { serverTimestamps: ['at'] })
    ] };
}

function createAssignmentLifecycleWorkItemCommit(actor = 'admin') {
    const workItemId = 'project-1__s3__assignment_lifecycle';
    const eventId = 'evt_assignment_lifecycle_create';
    const item = {
        ...workItemBase({ actor }),
        id: workItemId,
        stepId: 3,
        itemKey: 'assignment_lifecycle',
        title: 'Kiểm tra đổi và bỏ người phụ trách',
        lastEventId: eventId
    };
    return { writes: [
        firestoreWrite(`dlegal_project_work_items/${workItemId}`, item, {
            serverTimestamps: ['createdAt', 'updatedAt']
        }),
        firestoreWrite(`dlegal_project_work_items/${workItemId}/events/${eventId}`, {
            ...eventData({
                id: eventId,
                actor,
                type: 'assignment',
                fromStatus: '',
                toStatus: 'not_started'
            }),
            workItemId
        }, { serverTimestamps: ['at'] })
    ] };
}

function startAssignmentLifecycleWorkItemCommit(actor = 'editor') {
    const workItemId = 'project-1__s3__assignment_lifecycle';
    const eventId = 'evt_assignment_lifecycle_start';
    return { writes: [
        firestoreWrite(`dlegal_project_work_items/${workItemId}`, {
            status: 'in_progress',
            stateRevision: 2,
            updatedBy: actor,
            lastEventId: eventId
        }, { exists: true, serverTimestamps: ['updatedAt'] }),
        firestoreWrite(`dlegal_project_work_items/${workItemId}/events/${eventId}`, {
            ...eventData({
                id: eventId,
                actor,
                type: 'start',
                fromStatus: 'not_started',
                toStatus: 'in_progress',
                revisionNo: 1,
                note: 'Bắt đầu thực hiện R1.'
            }),
            workItemId
        }, { serverTimestamps: ['at'] })
    ] };
}

function updateAssignmentLifecycleWorkItemCommit({
    eventId,
    stateRevision,
    assigneeUid,
    assigneeName,
    previousAssigneeName
}) {
    const workItemId = 'project-1__s3__assignment_lifecycle';
    const note = assigneeUid
        ? `Chuyển từ ${previousAssigneeName} sang ${assigneeName}.`
        : `Bỏ phân công của ${previousAssigneeName}.`;
    return { writes: [
        firestoreWrite(`dlegal_project_work_items/${workItemId}`, {
            assigneeUid,
            assigneeName,
            assignees: assigneeUid ? { [assigneeUid]: assigneeName } : {},
            stateRevision,
            updatedBy: 'admin',
            lastEventId: eventId
        }, { exists: true, serverTimestamps: ['updatedAt'] }),
        firestoreWrite(`dlegal_project_work_items/${workItemId}/events/${eventId}`, {
            ...eventData({
                id: eventId,
                actor: 'admin',
                type: 'assignment',
                fromStatus: 'in_progress',
                toStatus: 'in_progress',
                assigneeUid,
                assigneeName,
                note
            }),
            workItemId
        }, { serverTimestamps: ['at'] })
    ] };
}

function saveDocumentCommit(actor = 'editor-2') {
    const workItemId = 'project-1__s2__submission';
    const documentId = 'doc_feedback';
    const fileId = 'file_feedback';
    const file = {
        id: fileId,
        name: 'gop-y.pdf',
        storagePath: `private/projects/project-1/work-items/${workItemId}/document/${documentId}/${fileId}`,
        contentType: 'application/pdf',
        size: 1024,
        uploadedAt: '2026-07-21T00:00:00.000Z',
        uploaderUid: actor
    };
    return { writes: [
        firestoreWrite(`dlegal_project_work_items/${workItemId}`, {
            stateRevision: 5,
            updatedBy: actor,
            lastEventId: 'evt_document'
        }, { exists: true, serverTimestamps: ['updatedAt'] }),
        firestoreWrite(`dlegal_project_work_items/${workItemId}/documents/${documentId}`, {
            schemaVersion: 1,
            id: documentId,
            workItemId,
            projectId: 'project-1',
            purpose: 'other',
            direction: 'incoming',
            number: '01/CV',
            issueDate: '2026-07-20',
            receivedDate: '2026-07-21',
            subject: 'Ý kiến góp ý quy hoạch',
            counterpartyOrganizationId: '',
            counterpartyName: 'Sở Xây dựng',
            repliesToDocumentId: '',
            relatedRevisionId: 'rev_first',
            note: '',
            files: [file],
            createdBy: actor
        }, { serverTimestamps: ['createdAt'] }),
        firestoreWrite(`dlegal_project_work_items/${workItemId}/events/evt_document`, eventData({
            id: 'evt_document',
            actor,
            type: 'document',
            fromStatus: 'revision_required',
            toStatus: 'revision_required',
            assigneeUid: 'editor-2',
            assigneeName: 'User editor-2',
            documentId,
            note: 'Ý kiến góp ý quy hoạch'
        }), { serverTimestamps: ['at'] })
    ] };
}

function orphanDocumentCommit(actor = 'editor-2') {
    const payload = saveDocumentCommit(actor);
    return { writes: [payload.writes[1]] };
}

function reopenRevisionRequiredWithDocumentCommit(actor = 'editor-2') {
    const workItemId = 'project-1__s2__submission';
    const documentId = 'doc_invalid_reopen_again';
    const fileId = 'file_invalid_reopen_again';
    const eventId = 'evt_invalid_document_reopen';
    const file = {
        id: fileId,
        name: 'yeu-cau-sua.pdf',
        storagePath: `private/projects/project-1/work-items/${workItemId}/document/${documentId}/${fileId}`,
        contentType: 'application/pdf',
        size: 1024,
        uploadedAt: '2026-07-21T00:00:00.000Z',
        uploaderUid: actor
    };
    return { writes: [
        firestoreWrite(`dlegal_project_work_items/${workItemId}`, {
            status: 'revision_required',
            stateRevision: 5,
            completedAt: null,
            completedBy: '',
            reopenedBy: actor,
            reopenReason: 'Thử mở lại lần nữa',
            updatedBy: actor,
            lastEventId: eventId
        }, { exists: true, serverTimestamps: ['reopenedAt', 'updatedAt'] }),
        firestoreWrite(`dlegal_project_work_items/${workItemId}/documents/${documentId}`, {
            schemaVersion: 1,
            id: documentId,
            workItemId,
            projectId: 'project-1',
            purpose: 'other',
            direction: 'incoming',
            number: '02/CV',
            issueDate: '2026-07-21',
            receivedDate: '2026-07-22',
            subject: 'Yêu cầu chỉnh sửa tiếp',
            counterpartyOrganizationId: '',
            counterpartyName: 'Sở Xây dựng',
            repliesToDocumentId: '',
            relatedRevisionId: 'rev_first',
            note: 'Thử mở lại lần nữa',
            files: [file],
            createdBy: actor
        }, { serverTimestamps: ['createdAt'] }),
        firestoreWrite(`dlegal_project_work_items/${workItemId}/events/${eventId}`, eventData({
            id: eventId,
            actor,
            type: 'document',
            fromStatus: 'revision_required',
            toStatus: 'revision_required',
            assigneeUid: 'editor-2',
            assigneeName: 'User editor-2',
            documentId,
            note: 'Thử mở lại lần nữa'
        }), { serverTimestamps: ['at'] })
    ] };
}

function createRegexMetaProjectWorkItemCommit(actor = 'admin') {
    const workItemId = 'A%2BB__s2__submission';
    const projectId = 'A+B';
    const item = {
        ...workItemBase({ actor }),
        id: workItemId,
        projectId,
        projectMarkerId: projectMarkerIdForProject(projectId),
        lastEventId: 'evt_assign_meta'
    };
    const event = {
        ...eventData({
            id: 'evt_assign_meta', actor, type: 'assignment', fromStatus: '', toStatus: 'not_started'
        }),
        workItemId,
        projectId
    };
    return { writes: [
        firestoreWrite(`dlegal_project_work_items/${workItemId}`, item, {
            serverTimestamps: ['createdAt', 'updatedAt']
        }),
        firestoreWrite(`dlegal_project_work_items/${workItemId}/events/evt_assign_meta`, event, {
            serverTimestamps: ['at']
        })
    ] };
}

function createStorageUnsafeProjectWorkItemCommit(actor = 'admin') {
    const workItemId = 'A%2FB__s2__submission';
    const projectId = 'A/B';
    const eventId = 'evt_assign_unsafe_project';
    return { writes: [
        firestoreWrite(`dlegal_project_work_items/${workItemId}`, {
            ...workItemBase({ actor }),
            id: workItemId,
            projectId,
            projectMarkerId: projectMarkerIdForProject(projectId),
            lastEventId: eventId
        }, { serverTimestamps: ['createdAt', 'updatedAt'] }),
        firestoreWrite(`dlegal_project_work_items/${workItemId}/events/${eventId}`, {
            ...eventData({
                id: eventId, actor, type: 'assignment', fromStatus: '', toStatus: 'not_started'
            }),
            workItemId,
            projectId
        }, { serverTimestamps: ['at'] })
    ] };
}

function regexMetaProjectWrongStoragePathCommit(actor = 'editor') {
    const workItemId = 'A%2BB__s2__submission';
    const projectId = 'A+B';
    const documentId = 'doc_meta_path';
    const fileId = 'file_meta_path';
    const eventId = 'evt_meta_path';
    const event = {
        ...eventData({
            id: eventId,
            actor,
            type: 'document',
            fromStatus: 'not_started',
            toStatus: 'not_started',
            documentId,
            note: 'Kiểm thử đường dẫn'
        }),
        workItemId,
        projectId
    };
    return { writes: [
        firestoreWrite(`dlegal_project_work_items/${workItemId}`, {
            stateRevision: 2,
            updatedBy: actor,
            lastEventId: eventId
        }, { exists: true, serverTimestamps: ['updatedAt'] }),
        firestoreWrite(`dlegal_project_work_items/${workItemId}/documents/${documentId}`, {
            schemaVersion: 1,
            id: documentId,
            workItemId,
            projectId,
            purpose: 'input',
            direction: 'none',
            number: '',
            issueDate: '',
            receivedDate: '',
            subject: 'Kiểm thử project ID có ký tự regex',
            counterpartyOrganizationId: '',
            counterpartyName: '',
            repliesToDocumentId: '',
            relatedRevisionId: '',
            note: '',
            files: [{
                id: fileId,
                name: 'input.pdf',
                storagePath: `private/projects/AB/work-items/${workItemId}/document/${documentId}/${fileId}`,
                contentType: 'application/pdf',
                size: 1024,
                uploadedAt: '2026-07-21T00:00:00.000Z',
                uploaderUid: actor
            }],
            createdBy: actor
        }, { serverTimestamps: ['createdAt'] }),
        firestoreWrite(`dlegal_project_work_items/${workItemId}/events/${eventId}`, event, {
            serverTimestamps: ['at']
        })
    ] };
}

function organizationCreateCommit(actor = 'editor', id = 'org_so_xay_dung') {
    const organization = {
        schemaVersion: 1,
        id,
        name: 'Sở Xây dựng',
        shortName: 'SXD',
        type: 'government',
        status: 'active',
        taxCode: '',
        province: 'Đà Nẵng',
        address: '',
        website: '',
        specialties: ['Quy hoạch'],
        projectIds: ['project-1'],
        contacts: [{
            id: 'contact_1', name: 'Nguyễn An', title: 'Chuyên viên',
            phone: '', email: '', isPrimary: true
        }],
        primaryContactId: 'contact_1',
        notes: '',
        revision: 1,
        snapshotId: 'r000001',
        archivedAt: null,
        archivedBy: '',
        archiveReason: '',
        createdBy: actor,
        updatedBy: actor
    };
    const snapshotData = { ...organization };
    delete snapshotData.archivedAt;
    return { writes: [
        firestoreWrite(`dlegal_organizations/${id}`, organization, {
            serverTimestamps: ['createdAt', 'updatedAt']
        }),
        firestoreWrite(`dlegal_organizations/${id}/snapshots/r000001`, {
            schemaVersion: 1,
            id: 'r000001',
            organizationId: id,
            revision: 1,
            operation: 'create',
            operationReason: '',
            snapshotBy: actor,
            data: snapshotData
        }, { serverTimestamps: ['snapshotAt'] })
    ] };
}

async function seedOrganizationDirectory(id = 'org_so_xay_dung') {
    const payload = organizationCreateCommit('backend-rpc', id);
    const now = timestampValue();
    const parentFields = {
        ...payload.writes[0].update.fields,
        createdAt: now,
        updatedAt: now
    };
    const snapshotFields = {
        ...payload.writes[1].update.fields,
        snapshotAt: now
    };
    await seedDocument(`dlegal_organizations/${id}`, parentFields);
    await seedDocument(`dlegal_organizations/${id}/snapshots/r000001`, snapshotFields);
    return parentFields;
}

function organizationWithInvalidPrimaryCommit() {
    const payload = organizationCreateCommit('editor', 'org_invalid_primary');
    const parentFields = payload.writes[0].update.fields;
    const snapshotFields = payload.writes[1].update.fields.data.mapValue.fields;
    parentFields.contacts.arrayValue.values[0].mapValue.fields.isPrimary = { booleanValue: false };
    parentFields.primaryContactId = { stringValue: '' };
    snapshotFields.contacts.arrayValue.values[0].mapValue.fields.isPrimary = { booleanValue: false };
    snapshotFields.primaryContactId = { stringValue: '' };
    return payload;
}

function organizationOverLimitCommit() {
    const payload = organizationCreateCommit('editor', 'org_over_limit');
    const projects = Array.from({ length: 21 }, (_item, index) => ({ stringValue: `project-${index + 1}` }));
    payload.writes[0].update.fields.projectIds = { arrayValue: { values: projects } };
    payload.writes[1].update.fields.data.mapValue.fields.projectIds = { arrayValue: { values: projects } };
    return payload;
}

function organizationTooManyContactsCommit() {
    const payload = organizationCreateCommit('editor', 'org_too_many_contacts');
    const contacts = Array.from({ length: 11 }, (_item, index) => encodeValue({
        id: `contact_${index + 1}`,
        name: `Người liên hệ ${index + 1}`,
        title: '',
        phone: '',
        email: '',
        isPrimary: index === 0
    }));
    payload.writes[0].update.fields.contacts = { arrayValue: { values: contacts } };
    payload.writes[1].update.fields.data.mapValue.fields.contacts = { arrayValue: { values: contacts } };
    return payload;
}

function organizationMutatedCommit(id, mutate) {
    const payload = organizationCreateCommit('editor', id);
    const parentFields = payload.writes[0].update.fields;
    const snapshotFields = payload.writes[1].update.fields.data.mapValue.fields;
    mutate(parentFields, snapshotFields);
    return payload;
}

function setOrganizationField(parentFields, snapshotFields, field, value) {
    parentFields[field] = encodeValue(value);
    snapshotFields[field] = encodeValue(value);
}

function setOrganizationContacts(parentFields, snapshotFields, contacts, primaryContactId) {
    setOrganizationField(parentFields, snapshotFields, 'contacts', contacts);
    setOrganizationField(parentFields, snapshotFields, 'primaryContactId', primaryContactId);
}

function organizationWithExtraFieldCommit() {
    return organizationMutatedCommit('org_extra_field', (parentFields, snapshotFields) => {
        parentFields.injectedRole = { stringValue: 'owner' };
        snapshotFields.injectedRole = { stringValue: 'owner' };
    });
}

function organizationWithSnapshotExtraFieldCommit() {
    return organizationMutatedCommit('org_snapshot_extra', (_parentFields, snapshotFields) => {
        snapshotFields.injectedRole = { stringValue: 'owner' };
    });
}

function organizationWithMismatchedSnapshotCommit() {
    return organizationMutatedCommit('org_snapshot_mismatch', (_parentFields, snapshotFields) => {
        snapshotFields.name = { stringValue: 'Tên snapshot không khớp' };
    });
}

function organizationWithExtraContactFieldCommit() {
    return organizationMutatedCommit('org_contact_extra', (parentFields, snapshotFields) => {
        parentFields.contacts.arrayValue.values[0].mapValue.fields.internalRole = { stringValue: 'owner' };
        snapshotFields.contacts.arrayValue.values[0].mapValue.fields.internalRole = { stringValue: 'owner' };
    });
}

function organizationWithMissingContactFieldCommit() {
    return organizationMutatedCommit('org_contact_missing_field', (parentFields, snapshotFields) => {
        delete parentFields.contacts.arrayValue.values[0].mapValue.fields.phone;
        delete snapshotFields.contacts.arrayValue.values[0].mapValue.fields.phone;
    });
}

function organizationWithOversizedProfileFieldCommit() {
    return organizationMutatedCommit('org_profile_oversized', (parentFields, snapshotFields) => {
        setOrganizationField(parentFields, snapshotFields, 'address', 'Đ'.repeat(501));
    });
}

function organizationWithInvalidListItemCommit(value, id) {
    return organizationMutatedCommit(id, (parentFields, snapshotFields) => {
        setOrganizationField(parentFields, snapshotFields, 'specialties', [value]);
    });
}

function organizationWithInvalidContactCommit(id, changes) {
    return organizationMutatedCommit(id, (parentFields, snapshotFields) => {
        const contact = {
            id: 'contact_1',
            name: 'Nguyễn An',
            title: 'Chuyên viên',
            phone: '0905123456',
            email: 'nguyen.an@example.com',
            isPrimary: true,
            ...changes
        };
        setOrganizationContacts(parentFields, snapshotFields, [contact], contact.id);
    });
}

function organizationWithDuplicateContactIdsCommit() {
    return organizationMutatedCommit('org_duplicate_contacts', (parentFields, snapshotFields) => {
        setOrganizationContacts(parentFields, snapshotFields, [
            {
                id: 'contact_primary', name: 'Liên hệ chính', title: '',
                phone: '', email: '', isPrimary: true
            },
            {
                id: 'contact_duplicate', name: 'Liên hệ phụ 1', title: '',
                phone: '', email: '', isPrimary: false
            },
            {
                id: 'contact_duplicate', name: 'Liên hệ phụ 2', title: '',
                phone: '', email: '', isPrimary: false
            }
        ], 'contact_primary');
    });
}

function organizationWithUnknownPrimaryCommit() {
    return organizationMutatedCommit('org_unknown_primary', (parentFields, snapshotFields) => {
        setOrganizationContacts(parentFields, snapshotFields, [
            {
                id: 'contact_1', name: 'Nguyễn An', title: '',
                phone: '', email: '', isPrimary: false
            }
        ], 'contact_missing');
    });
}

function organizationWithoutContactsCommit() {
    return organizationMutatedCommit('org_without_contacts', (parentFields, snapshotFields) => {
        setOrganizationContacts(parentFields, snapshotFields, [], '');
    });
}

function organizationAtValidationLimitsCommit(section) {
    return organizationMutatedCommit(`org_validation_limits_${section}`, (parentFields, snapshotFields) => {
        if (section === 'lists') {
            setOrganizationField(parentFields, snapshotFields, 'specialties', Array.from(
                { length: 20 },
                (_item, index) => `Chuyên môn ${index + 1}`
            ));
            setOrganizationField(parentFields, snapshotFields, 'projectIds', Array.from(
                { length: 20 },
                (_item, index) => `project-${index + 1}`
            ));
        }
        if (section === 'contacts') {
            const contacts = Array.from({ length: 10 }, (_item, index) => ({
                id: `contact_${index + 1}`,
                name: `Liên hệ ${index + 1}`,
                title: 'Chuyên viên',
                phone: `09050000${String(index).padStart(2, '0')}`,
                email: `contact${index + 1}@example.com`,
                isPrimary: index === 0
            }));
            setOrganizationContacts(parentFields, snapshotFields, contacts, 'contact_1');
        }
    });
}

function organizationArchiveCommit(existingFields, actor = 'admin') {
    const id = 'org_so_xay_dung';
    const updatedRawFields = {
        status: { stringValue: 'archived' },
        revision: { integerValue: '2' },
        snapshotId: { stringValue: 'r000002' },
        archivedBy: { stringValue: actor },
        archiveReason: { stringValue: 'Không còn sử dụng' },
        updatedBy: { stringValue: actor }
    };
    const snapshotDataFields = {
        ...existingFields,
        ...updatedRawFields
    };
    delete snapshotDataFields.createdAt;
    delete snapshotDataFields.updatedAt;
    delete snapshotDataFields.archivedAt;
    const snapshotFields = {
        schemaVersion: { integerValue: '1' },
        id: { stringValue: 'r000002' },
        organizationId: { stringValue: id },
        revision: { integerValue: '2' },
        operation: { stringValue: 'archive' },
        operationReason: { stringValue: 'Không còn sử dụng' },
        snapshotBy: { stringValue: actor },
        data: { mapValue: { fields: snapshotDataFields } }
    };
    const parentWrite = {
        update: {
            name: `${databasePath}/documents/dlegal_organizations/${id}`,
            fields: updatedRawFields
        },
        updateMask: { fieldPaths: Object.keys(updatedRawFields) },
        updateTransforms: [
            { fieldPath: 'archivedAt', setToServerValue: 'REQUEST_TIME' },
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }
        ],
        currentDocument: { exists: true }
    };
    const snapshotWrite = {
        update: {
            name: `${databasePath}/documents/dlegal_organizations/${id}/snapshots/r000002`,
            fields: snapshotFields
        },
        updateMask: { fieldPaths: Object.keys(snapshotFields) },
        updateTransforms: [
            { fieldPath: 'snapshotAt', setToServerValue: 'REQUEST_TIME' }
        ],
        currentDocument: { exists: false }
    };
    return { writes: [parentWrite, snapshotWrite] };
}

function organizationRestoreCommit(existingFields, actor = 'admin', operation = 'restore') {
    const id = 'org_so_xay_dung';
    const updatedRawFields = {
        status: { stringValue: 'active' },
        revision: { integerValue: '3' },
        snapshotId: { stringValue: 'r000003' },
        archivedAt: { nullValue: null },
        archivedBy: { stringValue: '' },
        archiveReason: { stringValue: '' },
        updatedBy: { stringValue: actor }
    };
    const snapshotDataFields = { ...existingFields, ...updatedRawFields };
    delete snapshotDataFields.createdAt;
    delete snapshotDataFields.updatedAt;
    delete snapshotDataFields.archivedAt;
    const operationReason = operation === 'restore' ? 'Khôi phục để tiếp tục sử dụng' : '';
    return { writes: [
        {
            update: {
                name: `${databasePath}/documents/dlegal_organizations/${id}`,
                fields: updatedRawFields
            },
            updateMask: { fieldPaths: Object.keys(updatedRawFields) },
            updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
            currentDocument: { exists: true }
        },
        {
            update: {
                name: `${databasePath}/documents/dlegal_organizations/${id}/snapshots/r000003`,
                fields: {
                    schemaVersion: { integerValue: '1' },
                    id: { stringValue: 'r000003' },
                    organizationId: { stringValue: id },
                    revision: { integerValue: '3' },
                    operation: { stringValue: operation },
                    operationReason: { stringValue: operationReason },
                    snapshotBy: { stringValue: actor },
                    data: { mapValue: { fields: snapshotDataFields } }
                }
            },
            updateMask: {
                fieldPaths: [
                    'schemaVersion', 'id', 'organizationId', 'revision', 'operation',
                    'operationReason', 'snapshotBy', 'data'
                ]
            },
            updateTransforms: [{ fieldPath: 'snapshotAt', setToServerValue: 'REQUEST_TIME' }],
            currentDocument: { exists: false }
        }
    ] };
}

async function run() {
    const members = [
        { uid: 'viewer', email: 'viewer@dacvn.com.vn', role: 'viewer' },
        { uid: 'editor', email: 'editor@dinco.com.vn', role: 'editor' },
        { uid: 'editor-2', email: 'editor-2@dacvn.com.vn', role: 'editor' },
        { uid: 'moderator', email: 'moderator@dacvn.com.vn', role: 'moderator' },
        { uid: 'admin', email: 'admin@dacvn.com.vn', role: 'admin' },
        { uid: 'owner-uid', email: 'owner@dinco.com.vn', role: 'owner' },
        { uid: 'pending', email: 'pending@dacvn.com.vn', role: 'viewer', status: 'pending' },
        { uid: 'suspended', email: 'suspended@dacvn.com.vn', role: 'editor', status: 'suspended' },
        { uid: 'outside', email: 'outside@example.com', role: 'viewer' }
    ];
    for (const member of members) {
        await seedDocument(`dlegal_workspace_members/${member.uid}`, memberFields(member));
    }
    await seedDocument('dlegal_workspace_members/malformed-admin', {
        ...memberFields({
            uid: 'malformed-admin',
            email: 'malformed-admin@dacvn.com.vn',
            role: 'admin'
        }),
        injectedRole: { stringValue: 'owner' }
    });
    await seedDocument('dlegal/app_state', {
        schemaVersion: { integerValue: '1' },
        projects: encodeValue([{ id: 1, name: 'Dự án kiểm thử' }]),
        revision: { integerValue: '1' },
        updatedAt: timestampValue()
    });
    await seedDocumentByCommit(
        `dlegal_active_projects/${projectMarkerIdForProject('project-1')}`,
        activeProjectFields('project-1')
    );
    await seedDocumentByCommit(
        `dlegal_active_projects/${projectMarkerIdForProject('A+B')}`,
        activeProjectFields('A+B')
    );
    await seedDocumentByCommit(
        `dlegal_active_projects/${projectMarkerIdForProject('empty-project')}`,
        activeProjectFields('empty-project')
    );
    await seedDocumentByCommit(
        `dlegal_project_schedules/${projectMarkerIdForProject('project-1')}`,
        canonicalScheduleFields('project-1')
    );
    await seedDocumentByCommit(
        `dlegal_project_schedules/${projectMarkerIdForProject('deleted-project')}`,
        canonicalScheduleFields('deleted-project')
    );
    await seedDocumentByCommit(
        'dlegal_work_item_schedule_plans/workitem_plan_active_seed',
        workItemSchedulePlanFields('project-1', 'workitem_plan_active_seed')
    );
    await seedDocumentByCommit(
        'dlegal_work_item_schedule_plans/workitem_plan_deleted_seed',
        workItemSchedulePlanFields('deleted-project', 'workitem_plan_deleted_seed')
    );
    await seedWorkItemWithHistoricalAssigneeName();
    await seedDocumentByCommit(
        'dlegal_project_work_items/project-1__s2__submission/documents/doc_result_portfolio_seed',
        {
            schemaVersion: { integerValue: '1' },
            id: { stringValue: 'doc_result_portfolio_seed' },
            workItemId: { stringValue: 'project-1__s2__submission' },
            projectId: { stringValue: 'project-1' },
            purpose: { stringValue: 'final_result' },
            direction: { stringValue: 'incoming' },
            subject: { stringValue: 'Kết quả phục vụ kiểm thử tổng hợp' },
            files: encodeValue([]),
            createdAt: timestampValue(),
            createdBy: { stringValue: 'backend-rpc' }
        }
    );
    const deletedWorkItemId = 'deleted-project__s2__submission';
    await seedDocumentByCommit(
        `dlegal_project_work_items/${deletedWorkItemId}`,
        workItemFieldsForProject('deleted-project', deletedWorkItemId)
    );
    await seedDocumentByCommit(
        `dlegal_project_work_items/${deletedWorkItemId}/revisions/rev_deleted_seed`,
        {
            schemaVersion: { integerValue: '1' },
            id: { stringValue: 'rev_deleted_seed' },
            workItemId: { stringValue: deletedWorkItemId },
            projectId: { stringValue: 'deleted-project' },
            revisionNo: { integerValue: '1' },
            mode: { stringValue: 'standard' },
            note: { stringValue: 'Dữ liệu lịch sử dự án đã xóa' },
            files: encodeValue([]),
            createdAt: timestampValue(),
            createdBy: { stringValue: 'backend-rpc' }
        }
    );
    await seedDocumentByCommit(
        `dlegal_project_work_items/${deletedWorkItemId}/documents/doc_deleted_result_seed`,
        {
            schemaVersion: { integerValue: '1' },
            id: { stringValue: 'doc_deleted_result_seed' },
            workItemId: { stringValue: deletedWorkItemId },
            projectId: { stringValue: 'deleted-project' },
            purpose: { stringValue: 'final_result' },
            direction: { stringValue: 'incoming' },
            subject: { stringValue: 'Kết quả dự án đã xóa' },
            files: encodeValue([]),
            createdAt: timestampValue(),
            createdBy: { stringValue: 'backend-rpc' }
        }
    );

    const viewer = makeToken({ uid: 'viewer', email: 'viewer@dacvn.com.vn' });
    const editor = makeToken({ uid: 'editor', email: 'editor@dinco.com.vn' });
    const editor2 = makeToken({ uid: 'editor-2', email: 'editor-2@dacvn.com.vn' });
    const moderator = makeToken({ uid: 'moderator', email: 'moderator@dacvn.com.vn' });
    const admin = makeToken({ uid: 'admin', email: 'admin@dacvn.com.vn' });
    const adminWithLegacyTotp = makeToken({
        uid: 'admin',
        email: 'admin@dacvn.com.vn',
        secondFactor: 'totp'
    });
    const adminWithRetiredRiskClaim = makeToken({
        uid: 'admin',
        email: 'admin@dacvn.com.vn',
        claims: { dlegalRiskEditor: true }
    });
    const owner = makeToken({ uid: 'owner-uid', email: 'owner@dinco.com.vn' });
    const pending = makeToken({ uid: 'pending', email: 'pending@dacvn.com.vn' });
    const suspended = makeToken({ uid: 'suspended', email: 'suspended@dacvn.com.vn' });
    const outside = makeToken({ uid: 'outside', email: 'outside@example.com' });
    const malformedAdmin = makeToken({
        uid: 'malformed-admin',
        email: 'malformed-admin@dacvn.com.vn'
    });
    const spoofed = makeToken({ uid: 'viewer', email: 'attacker@dacvn.com.vn' });

    await expectStatus('Unauthenticated app-state read denied', fetch(documentUrl('dlegal/app_state')), 403);
    await expectStatus('Viewer app-state read allowed', fetch(documentUrl('dlegal/app_state'), { headers: headers(viewer) }), 200);
    await expectStatus('Editor app-state read allowed', fetch(documentUrl('dlegal/app_state'), { headers: headers(editor) }), 200);
    await expectStatus('Moderator app-state read allowed', fetch(documentUrl('dlegal/app_state'), { headers: headers(moderator) }), 200);
    await expectStatus('Admin password-only app-state read allowed', fetch(documentUrl('dlegal/app_state'), { headers: headers(admin) }), 200);
    await expectStatus('Owner password-only app-state read allowed', fetch(documentUrl('dlegal/app_state'), { headers: headers(owner) }), 200);
    await expectStatus('Legacy TOTP token remains compatible', fetch(documentUrl('dlegal/app_state'), { headers: headers(adminWithLegacyTotp) }), 200);
    await expectStatus('Pending member app-state read denied', fetch(documentUrl('dlegal/app_state'), { headers: headers(pending) }), 403);
    await expectStatus('Suspended member app-state read denied', fetch(documentUrl('dlegal/app_state'), { headers: headers(suspended) }), 403);
    await expectStatus('Outside-domain member app-state read denied', fetch(documentUrl('dlegal/app_state'), { headers: headers(outside) }), 403);
    await expectStatus('Token/member email mismatch denied', fetch(documentUrl('dlegal/app_state'), { headers: headers(spoofed) }), 403);
    await expectStatus('Noncanonical member envelope cannot read project work items', fetch(
        documentUrl('dlegal_project_work_items'),
        { headers: headers(malformedAdmin) }
    ), 403);
    await expectStatus('Active-project marker is backend-only', fetch(
        documentUrl(`dlegal_active_projects/${encodeURIComponent(projectMarkerIdForProject('project-1'))}`),
        { headers: headers(owner) }
    ), 403);
    await expectStatus('Schedule template is backend-only even for Owner', fetch(
        documentUrl('dlegal_schedule_templates/default'),
        { headers: headers(owner) }
    ), 403);
    await expectStatus('Client cannot create schedule template revision directly', fetch(
        documentUrl('dlegal_schedule_templates/default/revisions/1'), {
            method: 'PATCH',
            headers: headers(admin),
            body: JSON.stringify({ fields: {
                revision: { integerValue: '1' },
                updatedBy: { stringValue: 'admin' }
            } })
        }
    ), 403);
    await expectStatus('Client cannot create shared-resource metadata directly', fetch(
        documentUrl('dlegal_shared_resources/client_forged_resource'),
        {
            method: 'PATCH',
            headers: headers(admin),
            body: JSON.stringify({ fields: {
                schemaVersion: { integerValue: '1' },
                scope: { stringValue: 'library' },
                title: { stringValue: 'Tài liệu giả mạo' }
            } })
        }
    ), 403);
    await expectStatus('Assigned editor can continue after the member display name changes', commitWith(
        editor,
        checkinSeededHistoricalAssigneeCommit('editor')
    ), 200);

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
    await expectStatus('Editor app-state write denied in favor of trusted RPC', commitWith(editor, appStateCommit(2)), 403);
    await expectStatus('Admin app-state write denied in favor of trusted RPC', commitWith(admin, appStateCommit(2)), 403);
    await expectStatus('Legacy TOTP app-state write denied in favor of trusted RPC', commitWith(adminWithLegacyTotp, appStateCommit(2)), 403);
    await expectStatus('Schema pollution denied', commitWith(editor, appStateCommit(5, [{ id: 1 }], {
        injectedRole: { stringValue: 'owner' }
    })), 403);
    await expectStatus('Skipped revision denied', commitWith(owner, appStateCommit(6)), 403);
    await expectStatus('Owner app-state write denied in favor of trusted RPC', commitWith(owner, appStateCommit(2)), 403);

    await expectStatus('Viewer schedule plan create denied', commitWith(viewer, schedulePlanCommit('viewer')), 403);
    await expectStatus('Editor schedule plan create denied', commitWith(editor, schedulePlanCommit('editor')), 403);
    await expectStatus('Admin legacy schedule baseline create allowed', commitWith(
        admin,
        scheduleBaselineCommit('admin')
    ), 200);
    await expectStatus('Admin schedule plan create allowed', commitWith(
        admin,
        schedulePlanCommit('admin', 'project-1_v0', 0)
    ), 200);
    await expectStatus('Owner schedule plan create allowed', commitWith(
        owner,
        schedulePlanCommit('owner-uid', 'project-1_v1', 1)
    ), 200);
    await seedDocument(
        'dlegal_role_policies/admin',
        rolePolicyFields('admin', ['workspace.access'])
    );
    await expectStatus('Custom Admin policy without schedule.manage is denied immediately', commitWith(
        admin,
        scheduleBaselineCommit('admin', 'project-1_dynamic-policy-denied')
    ), 403);
    await deleteSeedDocument('dlegal_role_policies/admin');
    await expectStatus('Removing custom Admin policy restores the safe default', commitWith(
        admin,
        scheduleBaselineCommit('admin', 'project-1_dynamic-policy-restored')
    ), 200);
    await expectStatus('Owner cannot directly create work-item schedule schema v2 snapshot', commitWith(
        owner,
        workItemSchedulePlanCommit('owner-uid')
    ), 403);
    await expectStatus('Viewer keeps legacy schema v1 schedule plan compatibility', fetch(documentUrl(
        'dlegal_schedule_plans/project-1_v0'
    ), { headers: headers(viewer) }), 200);
    await expectStatus('Legacy schema v1 schedule plan query remains compatible', querySchedulePlans(
        viewer,
        {
            filters: [{ fieldPath: 'projectId', value: 'project-1' }]
        }
    ), 200);
    await expectStatus('Viewer reads schema v2 schedule plan for active project', fetch(documentUrl(
        'dlegal_work_item_schedule_plans/workitem_plan_active_seed'
    ), { headers: headers(viewer) }), 200);
    await expectStatus('Deleted project schema v2 schedule plan is unreadable', fetch(documentUrl(
        'dlegal_work_item_schedule_plans/workitem_plan_deleted_seed'
    ), { headers: headers(viewer) }), 403);
    await expectStatus('Active project schema v2 schedule plan query is allowed', querySchedulePlans(
        viewer,
        {
            collectionId: 'dlegal_work_item_schedule_plans',
            filters: [
                { fieldPath: 'projectId', value: 'project-1' },
                { fieldPath: 'plan.schemaVersion', value: 2 },
                { fieldPath: 'plan.scope', value: 'work_item_step' },
                {
                    fieldPath: 'plan.projectMarkerId',
                    value: projectMarkerIdForProject('project-1')
                }
            ]
        }
    ), 200);
    await expectStatus('Deleted project schema v2 schedule plan query fails closed', querySchedulePlans(
        viewer,
        {
            collectionId: 'dlegal_work_item_schedule_plans',
            filters: [
                { fieldPath: 'projectId', value: 'deleted-project' },
                { fieldPath: 'plan.schemaVersion', value: 2 },
                { fieldPath: 'plan.scope', value: 'work_item_step' },
                {
                    fieldPath: 'plan.projectMarkerId',
                    value: projectMarkerIdForProject('deleted-project')
                }
            ]
        }
    ), 403);
    await expectStatus('Global schema v2 schedule plan query fails closed', querySchedulePlans(
        viewer,
        {
            collectionId: 'dlegal_work_item_schedule_plans',
            filters: [{ fieldPath: 'plan.schemaVersion', value: 2 }]
        }
    ), 403);
    await expectStatus('Unscoped schedule plan query cannot leak deleted schema v2 plans', querySchedulePlans(
        viewer,
        { collectionId: 'dlegal_work_item_schedule_plans' }
    ), 403);
    await expectStatus('Viewer reads active canonical project schedule', fetch(documentUrl(
        `dlegal_project_schedules/${encodeURIComponent(projectMarkerIdForProject('project-1'))}`
    ), { headers: headers(viewer) }), 200);
    await expectStatus('Active project without canonical schedule returns not found, not permission denied', fetch(
        documentUrl(`dlegal_project_schedules/${encodeURIComponent(projectMarkerIdForProject('empty-project'))}`),
        { headers: headers(viewer) }
    ), 404);
    await expectStatus('Deleted project canonical schedule is not readable without active marker', fetch(documentUrl(
        `dlegal_project_schedules/${encodeURIComponent(projectMarkerIdForProject('deleted-project'))}`
    ), { headers: headers(viewer) }), 403);
    await expectStatus('Owner cannot directly update canonical project schedule', fetch(documentUrl(
        `dlegal_project_schedules/${encodeURIComponent(projectMarkerIdForProject('project-1'))}`
    ), {
        method: 'PATCH',
        headers: headers(owner),
        body: JSON.stringify({ fields: { scheduleRevision: { integerValue: '999' } } })
    }), 403);

    await expectStatus('Editor cannot create and self-assign a work item', commitWith(editor, createWorkItemCommit('editor')), 403);
    await expectStatus('Noncanonical admin envelope cannot mutate project work items', commitWith(
        malformedAdmin,
        createWorkItemCommit('malformed-admin')
    ), 403);
    await expectStatus('Audit actor name cannot be spoofed', commitWith(
        admin,
        createWorkItemCommit('admin', 'Tên quản trị giả mạo')
    ), 403);
    await expectStatus('Assignment cannot spoof assignee display name', commitWith(
        admin,
        createWorkItemCommit('admin', 'User admin', 'Tên người phụ trách giả mạo')
    ), 403);
    await expectStatus('Admin can assign a pending member before first login', commitWith(
        admin,
        createPendingAssigneeWorkItemCommit('admin')
    ), 200);
    await seedWorkItemScheduleProjection();
    await expectStatus('Editor cannot reassign an existing work item', commitWith(
        editor,
        reassignWorkItemCommit('editor', 'evt_editor_reassign')
    ), 403);
    await expectStatus('Reassignment cannot spoof assignee display name', commitWith(
        admin,
        reassignWorkItemCommit('admin', 'evt_spoofed_assignee', 'editor-2', 'Tên người phụ trách giả mạo')
    ), 403);
    await expectStatus('Owner cannot change deadline projection through assignment transaction', commitWith(
        owner,
        reassignWorkItemCommit(
            'owner-uid',
            'evt_deadline_tamper',
            'editor-2',
            'User editor-2',
            { plannedDeadlineDate: '2026-12-31' }
        )
    ), 403);
    await expectStatus('Admin can reassign an existing work item from editor to editor-2 with audit event', commitWith(
        admin,
        reassignWorkItemCommit('admin', 'evt_admin_reassign')
    ), 200);
    await expectStatus('Client cannot forge backend-owned work-item result summary', commitWith(
        admin,
        forgeWorkItemResultSummaryCommit('admin')
    ), 403);
    await expectStatus('Not-started work item cannot be reopened', commitWith(
        editor2,
        reopenNotStartedWorkItemCommit('editor-2')
    ), 403);
    await expectStatus('Viewer reads project work item', fetch(documentUrl(
        'dlegal_project_work_items/project-1__s2__submission'
    ), { headers: headers(viewer) }), 200);
    await expectStatus('Viewer reads result document of an active work item', fetch(documentUrl(
        'dlegal_project_work_items/project-1__s2__submission/documents/doc_result_portfolio_seed'
    ), { headers: headers(viewer) }), 200);
    await expectStatus('Result document of deleted project remains unreadable', fetch(documentUrl(
        `dlegal_project_work_items/${deletedWorkItemId}/documents/doc_deleted_result_seed`
    ), { headers: headers(viewer) }), 403);
    await expectStatus('Unscoped work-item collection read is denied', fetch(documentUrl(
        'dlegal_project_work_items'
    ), { headers: headers(viewer) }), 403);
    await expectStatus('Viewer queries work items for one active project and marker', querySchedulePlans(
        viewer,
        {
            collectionId: 'dlegal_project_work_items',
            filters: [
                { fieldPath: 'projectId', value: 'project-1' },
                {
                    fieldPath: 'projectMarkerId',
                    value: projectMarkerIdForProject('project-1')
                }
            ]
        }
    ), 200);
    await expectStatus('Deleted-project work-item query is denied', querySchedulePlans(
        viewer,
        {
            collectionId: 'dlegal_project_work_items',
            filters: [
                { fieldPath: 'projectId', value: 'deleted-project' },
                {
                    fieldPath: 'projectMarkerId',
                    value: projectMarkerIdForProject('deleted-project')
                }
            ]
        }
    ), 403);
    await expectStatus('Deleted-project work-item document is unreadable', fetch(documentUrl(
        'dlegal_project_work_items/deleted-project__s2__submission'
    ), { headers: headers(viewer) }), 403);
    await expectStatus('Deleted-project work-item revision is unreadable', fetch(documentUrl(
        'dlegal_project_work_items/deleted-project__s2__submission/revisions/rev_deleted_seed'
    ), { headers: headers(viewer) }), 403);
    await expectStatus('Viewer cannot start an assigned work item', commitWith(
        viewer,
        startWorkItemCommit('viewer', 'evt_viewer_start')
    ), 403);
    await expectStatus('Unassigned editor cannot start another member work item', commitWith(
        editor,
        startWorkItemCommit('editor', 'evt_unassigned_start')
    ), 403);
    await expectStatus('Assigned editor starts R1 with immutable audit event', commitWith(
        editor2,
        startWorkItemCommit('editor-2', 'evt_start_r1')
    ), 200);
    await expectStatus('In-progress work item cannot be started twice', commitWith(
        editor2,
        startWorkItemCommit('editor-2', 'evt_duplicate_start', {
            fromStatus: 'in_progress', stateRevision: 4, revisionNo: 1
        })
    ), 403);
    await expectStatus('Viewer cannot check in assigned work item', commitWith(viewer, checkinWorkItemCommit('viewer', 'evt_viewer')), 403);
    await expectStatus('Unassigned editor cannot check in work item', commitWith(
        editor,
        checkinWorkItemCommit('editor', 'evt_unassigned_checkin')
    ), 403);
    await expectStatus('Revision rejects more than one attached file', commitWith(
        editor2,
        checkinWorkItemCommit('editor-2', 'evt_too_many_revision_files', 2)
    ), 403);
    await expectStatus('Assigned editor atomically checks in revision 1 and waits for result', commitWith(editor2, checkinWorkItemCommit('editor-2')), 200);
    const awaitingResultWorkItem = await expectStatus('Checked-in final-result item persists the awaiting-result invariant', fetch(
        documentUrl('dlegal_project_work_items/project-1__s2__submission'),
        { headers: headers(admin) }
    ), 200);
    assert.equal(awaitingResultWorkItem.fields.status.stringValue, 'awaiting_result');
    assert.equal(awaitingResultWorkItem.fields.completedAt.nullValue, null);
    assert.equal(awaitingResultWorkItem.fields.completedBy.stringValue, '');
    await expectStatus('Checked-in work item cannot be checked in again before reopen', commitWith(
        editor2,
        checkinCompletedWorkItemCommit('editor-2')
    ), 403);
    await expectStatus('Revision history is immutable', fetch(documentUrl(
        'dlegal_project_work_items/project-1__s2__submission/revisions/rev_first'
    ), {
        method: 'PATCH',
        headers: headers(admin),
        body: JSON.stringify({ fields: { note: { stringValue: 'Ghi đè trái phép' } } })
    }), 403);
    await expectStatus('Admin reopens checked-in work item with audit reason', commitWith(admin, reopenWorkItemCommit('admin')), 200);
    await expectStatus('Revision-required work item cannot be reopened again by a document', commitWith(
        editor2,
        reopenRevisionRequiredWithDocumentCommit('editor-2')
    ), 403);
    await expectStatus('Viewer cannot attach incoming correspondence', commitWith(viewer, saveDocumentCommit('viewer')), 403);
    await expectStatus('Unassigned editor cannot attach incoming correspondence', commitWith(
        editor,
        saveDocumentCommit('editor')
    ), 403);
    await expectStatus('Document requires atomic parent revision and audit event', commitWith(
        editor2,
        orphanDocumentCommit('editor-2')
    ), 403);
    await expectStatus('Assigned editor cannot bypass trusted document RPC', commitWith(editor2, saveDocumentCommit('editor-2')), 403);
    await expectStatus('Assigned editor starts R2 after revision request', commitWith(
        editor2,
        startWorkItemCommit('editor-2', 'evt_start_r2', {
            fromStatus: 'revision_required', stateRevision: 6, revisionNo: 2
        })
    ), 200);
    await expectStatus('Quick completion is denied for active R2 that still has a revision request', commitWith(
        editor2,
        quickCheckinActiveRevisionCommit('editor-2')
    ), 403);
    await expectStatus('Assigned editor checks in corrective R2 and waits for its result', commitWith(
        editor2,
        completeSecondRevisionCommit('editor-2')
    ), 200);
    await expectStatus('Corrective R2 remains immutable after check-in', fetch(documentUrl(
        'dlegal_project_work_items/project-1__s2__submission/revisions/rev_second'
    ), {
        method: 'PATCH',
        headers: headers(admin),
        body: JSON.stringify({ fields: { note: { stringValue: 'Ghi đè R2 trái phép' } } })
    }), 403);
    await expectStatus('Admin creates a dedicated work item for assignment lifecycle tests', commitWith(
        admin,
        createAssignmentLifecycleWorkItemCommit('admin')
    ), 200);
    await expectStatus('Assigned editor starts the dedicated work item before reassignment', commitWith(
        editor,
        startAssignmentLifecycleWorkItemCommit('editor')
    ), 200);
    await expectStatus('Admin reassigns an in-progress work item from editor to editor-2', commitWith(
        admin,
        updateAssignmentLifecycleWorkItemCommit({
            eventId: 'evt_assignment_lifecycle_transfer',
            stateRevision: 3,
            assigneeUid: 'editor-2',
            assigneeName: 'User editor-2',
            previousAssigneeName: 'User editor'
        })
    ), 200);
    await expectStatus('Admin unassigns the in-progress work item without losing its lifecycle', commitWith(
        admin,
        updateAssignmentLifecycleWorkItemCommit({
            eventId: 'evt_assignment_lifecycle_unassign',
            stateRevision: 4,
            assigneeUid: '',
            assigneeName: '',
            previousAssigneeName: 'User editor-2'
        })
    ), 200);
    const unassignedLifecycle = await expectStatus('Unassigned work item keeps in-progress state and revision counters', fetch(
        documentUrl('dlegal_project_work_items/project-1__s3__assignment_lifecycle'),
        { headers: headers(admin) }
    ), 200);
    assert.equal(unassignedLifecycle.fields.assigneeUid.stringValue, '');
    assert.equal(unassignedLifecycle.fields.assigneeName.stringValue, '');
    assert.equal(unassignedLifecycle.fields.status.stringValue, 'in_progress');
    assert.equal(unassignedLifecycle.fields.latestRevision.integerValue, '0');
    assert.equal(unassignedLifecycle.fields.stateRevision.integerValue, '4');
    await expectStatus('Admin creates a separate work item for the quick completion path', commitWith(
        admin,
        createQuickWorkItemCommit('admin')
    ), 200);
    await expectStatus('Assigned editor starts the quick-completion R1', commitWith(
        editor,
        startQuickWorkItemCommit('editor')
    ), 200);
    await expectStatus('Quick completion rejects any non-canonical audit note', commitWith(
        editor,
        quickCheckinFreshWorkItemCommit({
            eventId: 'evt_quick_wrong_note',
            revisionId: 'rev_quick_wrong_note',
            note: 'Hoàn thành nhanh nhưng sửa nội dung audit'
        })
    ), 403);
    await expectStatus('Quick completion rejects an audit event note that differs from the revision', commitWith(
        editor,
        quickCheckinFreshWorkItemCommit({
            eventId: 'evt_quick_mismatched_audit',
            revisionId: 'rev_quick_mismatched_audit',
            eventNote: 'Nội dung audit gây hiểu sai'
        })
    ), 403);
    await expectStatus('Assigned editor completes R1 quickly with an immutable revision and audit event', commitWith(
        editor,
        quickCheckinFreshWorkItemCommit()
    ), 200);
    const legacyQuickWorkItemId = 'project-1__s3__quick_completion_legacy';
    await expectStatus('Admin creates a second quick-check-in item for legacy rollout compatibility', commitWith(
        admin,
        createQuickWorkItemCommit('admin', {
            workItemId: legacyQuickWorkItemId,
            itemKey: 'quick_completion_legacy',
            eventId: 'evt_assign_quick_legacy'
        })
    ), 200);
    await expectStatus('Assigned editor starts the legacy quick-check-in item', commitWith(
        editor,
        startQuickWorkItemCommit('editor', {
            workItemId: legacyQuickWorkItemId,
            eventId: 'evt_start_quick_legacy'
        })
    ), 200);
    await expectStatus('Rules continue accepting the legacy quick-check-in wire note during rollout', commitWith(
        editor,
        quickCheckinFreshWorkItemCommit({
            workItemId: legacyQuickWorkItemId,
            eventId: 'evt_quick_legacy',
            revisionId: 'rev_quick_legacy',
            note: 'Hoàn thành nhanh, không có nội dung hoặc tệp thay đổi.'
        })
    ), 200);
    const legacyFinalResultWorkItemId = 'project-1__s3__infra_submission';
    await expectStatus('Admin creates a final-result item for old-client rollout compatibility', commitWith(
        admin,
        createQuickWorkItemCommit('admin', {
            workItemId: legacyFinalResultWorkItemId,
            itemKey: 'infra_submission',
            eventId: 'evt_assign_infra_legacy'
        })
    ), 200);
    await expectStatus('Assigned editor starts the old-client final-result item', commitWith(
        editor,
        startQuickWorkItemCommit('editor', {
            workItemId: legacyFinalResultWorkItemId,
            eventId: 'evt_start_infra_legacy'
        })
    ), 200);
    await expectStatus('Rules temporarily accept old-client completed transition for a result-required item', commitWith(
        editor,
        quickCheckinFreshWorkItemCommit({
            workItemId: legacyFinalResultWorkItemId,
            eventId: 'evt_quick_infra_legacy',
            revisionId: 'rev_quick_infra_legacy',
            note: 'Hoàn thành nhanh, không có nội dung hoặc tệp thay đổi.'
        })
    ), 200);
    await expectStatus('Work item cannot be deleted', fetch(documentUrl(
        'dlegal_project_work_items/project-1__s2__submission'
    ), { method: 'DELETE', headers: headers(admin) }), 403);
    await expectStatus('Admin creates work item for project ID containing regex metacharacter', commitWith(
        admin,
        createRegexMetaProjectWorkItemCommit('admin')
    ), 200);
    await expectStatus('Work item rejects project ID that cannot be used as a Storage path segment', commitWith(
        admin,
        createStorageUnsafeProjectWorkItemCommit('admin')
    ), 403);
    await expectStatus('Artifact path must exactly match project ID rather than regex semantics', commitWith(
        editor,
        regexMetaProjectWrongStoragePathCommit('editor')
    ), 403);
    await deleteSeedDocument(
        `dlegal_active_projects/${encodeURIComponent(projectMarkerIdForProject('project-1'))}`
    );
    await expectStatus('Deleted project rejects an otherwise valid work-item mutation', commitWith(
        admin,
        reassignReopenedWorkItemCommit('admin', 'evt_after_project_delete')
    ), 403);

    await expectStatus('Viewer cannot create organization directory record', commitWith(
        viewer,
        organizationCreateCommit('viewer')
    ), 403);
    await expectStatus('Editor cannot create organization because writes are RPC-only', commitWith(
        editor,
        organizationCreateCommit('editor')
    ), 403);
    await expectStatus('Admin cannot create organization directly from client', commitWith(
        admin,
        organizationCreateCommit('admin')
    ), 403);
    const seededOrganizationFields = await seedOrganizationDirectory();
    await expectStatus('Viewer reads organization directory seeded by backend', fetch(documentUrl(
        'dlegal_organizations/org_so_xay_dung'
    ), { headers: headers(viewer) }), 200);
    await expectStatus('Viewer reads immutable organization snapshot', fetch(documentUrl(
        'dlegal_organizations/org_so_xay_dung/snapshots/r000001'
    ), { headers: headers(viewer) }), 200);
    await expectStatus('Editor cannot update organization directly', fetch(documentUrl(
        'dlegal_organizations/org_so_xay_dung'
    ), {
        method: 'PATCH',
        headers: headers(editor),
        body: JSON.stringify({ fields: { notes: { stringValue: 'Ghi trực tiếp trái phép' } } })
    }), 403);
    await expectStatus('Admin cannot archive organization directly', commitWith(
        admin,
        organizationArchiveCommit(seededOrganizationFields, 'admin')
    ), 403);
    await expectStatus('Client cannot create a new organization snapshot', fetch(documentUrl(
        'dlegal_organizations/org_so_xay_dung/snapshots/r000002'
    ), {
        method: 'PATCH',
        headers: headers(admin),
        body: JSON.stringify({ fields: { id: { stringValue: 'r000002' } } })
    }), 403);
    await expectStatus('Organization snapshot is immutable', fetch(documentUrl(
        'dlegal_organizations/org_so_xay_dung/snapshots/r000001'
    ), {
        method: 'PATCH',
        headers: headers(admin),
        body: JSON.stringify({ fields: { notes: { stringValue: 'Ghi đè trái phép' } } })
    }), 403);
    await expectStatus('Client cannot delete organization directory record', fetch(documentUrl(
        'dlegal_organizations/org_so_xay_dung'
    ), {
        method: 'DELETE',
        headers: headers(owner)
    }), 403);

    await expectStatus('Provision jobs are backend-only', fetch(documentUrl('dlegal_user_provision_jobs/job-1'), { headers: headers(admin) }), 403);
    await expectStatus('RPC rate limits are backend-only', fetch(documentUrl('dlegal_auth_rpc_rate_limits/limit-1'), { headers: headers(owner) }), 403);
    await expectStatus('Access audit is backend-only', fetch(documentUrl('dlegal_access_audit/event-1'), { headers: headers(owner) }), 403);
    await expectStatus('Retired risk claim cannot read retired risk-register records', fetch(documentUrl(
        'dlegal_risks/retired-risk'
    ), { headers: headers(adminWithRetiredRiskClaim) }), 403);
    await expectStatus('Retired risk claim cannot write retired risk-register records', fetch(documentUrl(
        'dlegal_risks/retired-risk'
    ), {
        method: 'PATCH',
        headers: headers(adminWithRetiredRiskClaim),
        body: JSON.stringify({ fields: { title: { stringValue: 'Không còn sử dụng' } } })
    }), 403);
    await expectStatus('Retired risk claim cannot read retired risk snapshots', fetch(documentUrl(
        'dlegal_risks/retired-risk/snapshots/revision-1'
    ), { headers: headers(adminWithRetiredRiskClaim) }), 403);
    await expectStatus('Unknown collections default-deny', fetch(documentUrl('unexpected/doc-1'), { headers: headers(owner) }), 403);

    console.log('Firestore allowlist and RBAC rules tests passed.');
}

run().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
