const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const syncSource = fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'firebase-sync.js'), 'utf8');
const resultLinkingSource = fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'project-result-linking.js'), 'utf8');

function markerId(projectId) {
    return `active_${Buffer.from(String(projectId).normalize('NFC'), 'utf8').toString('base64url')}`;
}

function makeUser({ email, provider = 'google.com', verified = true, claims = {} }) {
    return {
        uid: `uid-${email || 'anonymous'}`,
        email,
        displayName: email?.split('@')[0] || '',
        photoURL: '',
        isAnonymous: false,
        async getIdTokenResult() {
            return {
                claims: {
                    email,
                    email_verified: verified,
                    firebase: { sign_in_provider: provider },
                    ...claims
                }
            };
        }
    };
}

function createStore({
    user = null,
    member = null,
    projects = [{ id: 1 }],
    exists = true,
    revision = 0,
    rpcHandler = null,
    fetchHandler = null,
    projectSchedule = null,
    resultWorkItems = [],
    resultDocuments = [],
    resultRevisions = [],
    activityEvents = [],
    storageUrlHandler = null,
    projectDataSplit = ''
} = {}) {
    let readCount = 0;
    let writeCount = 0;
    const storageWrites = [];
    let storageUrlReads = 0;
    const rpcCalls = [];
    const fetchCalls = [];
    const workItemDocumentReads = [];
    const workItemEventReads = [];
    const listeners = [];
    let documentState = {
        schemaVersion: 1,
        projects: JSON.parse(JSON.stringify(projects)),
        revision
    };
    const auth = {
        currentUser: user,
        useDeviceLanguage() {},
        onAuthStateChanged(next) {
            Promise.resolve().then(() => next(this.currentUser));
            return () => {};
        },
        async signOut() {
            this.currentUser = null;
        }
    };
    const doc = {
        async get() {
            readCount += 1;
            return {
                exists,
                data: () => JSON.parse(JSON.stringify(documentState))
            };
        },
        async set() {
            writeCount += 1;
        },
        onSnapshot(next) {
            listeners.push(next);
            return () => {};
        }
    };
    const toSnapshot = rows => ({
        docs: rows.map(row => ({
            id: row.id,
            data: () => JSON.parse(JSON.stringify(row))
        }))
    });
    const createQuery = rows => {
        const filters = [];
        return {
            where(field, operator, value) {
                filters.push({ field, operator, value });
                return this;
            },
            async get() {
                return toSnapshot(rows.filter(row => filters.every(filter => (
                    filter.operator === '==' && row?.[filter.field] === filter.value
                ))));
            }
        };
    };
    const db = {
        doc: () => doc,
        async runTransaction(callback) {
            let pendingWrite = null;
            const result = await callback({
                async get() {
                    readCount += 1;
                    return {
                        exists,
                        data: () => JSON.parse(JSON.stringify(documentState))
                    };
                },
                set(reference, value) {
                    pendingWrite = JSON.parse(JSON.stringify(value));
                }
            });
            if (pendingWrite) {
                writeCount += 1;
                documentState = pendingWrite;
            }
            return result;
        },
        collection: collectionName => ({
            doc: uid => ({
                set: async () => {},
                async get() {
                    if (
                        collectionName === 'dlegal_project_schedules' && projectSchedule &&
                        projectSchedule.id === uid
                    ) {
                        return {
                            exists: true,
                            data: () => JSON.parse(JSON.stringify(projectSchedule))
                        };
                    }
                    if (collectionName !== 'dlegal_workspace_members' || !member || member.uid !== uid) {
                        return { exists: false, data: () => undefined };
                    }
                    return { exists: true, data: () => ({ ...member }) };
                },
                onSnapshot(next) {
                    if (
                        collectionName === 'dlegal_project_schedules' && projectSchedule &&
                        projectSchedule.id === uid
                    ) {
                        next({
                            exists: true,
                            data: () => JSON.parse(JSON.stringify(projectSchedule))
                        });
                    } else {
                        next({ exists: false, data: () => undefined });
                    }
                    return () => {};
                },
                collection(childCollectionName) {
                    const get = async () => {
                        if (childCollectionName === 'documents') {
                            workItemDocumentReads.push({ workItemId: uid, childCollectionName });
                            return toSnapshot(resultDocuments.filter(documentItem => (
                                collectionName === 'dlegal_project_work_items' &&
                                documentItem.workItemId === uid
                            )));
                        }
                        if (childCollectionName === 'revisions') {
                            return toSnapshot(resultRevisions.filter(revision => (
                                collectionName === 'dlegal_project_work_items' &&
                                revision.workItemId === uid
                            )));
                        }
                        if (childCollectionName === 'events') {
                            workItemEventReads.push({ workItemId: uid, childCollectionName });
                            return toSnapshot(activityEvents.filter(event => (
                                collectionName === 'dlegal_project_work_items' &&
                                event.workItemId === uid
                            )));
                        }
                        return toSnapshot([]);
                    };
                    return { get, orderBy: () => ({ get }) };
                }
            }),
            where() {
                return createQuery(collectionName === 'dlegal_project_work_items' ? resultWorkItems : []);
            },
            add: async () => {}
        })
    };
    const storage = {
        ref(storagePath) {
            return {
                async put(file, metadata) {
                    storageWrites.push({ storagePath, file, metadata });
                    return {
                        metadata: {
                            generation: '1789000000000001',
                            md5Hash: 'MDEyMzQ1Njc4OWFiY2RlZg=='
                        }
                    };
                },
                async getDownloadURL() {
                    storageUrlReads += 1;
                    if (typeof storageUrlHandler === 'function') {
                        return storageUrlHandler(storagePath, storageUrlReads);
                    }
                    return `https://storage.example.test/${encodeURIComponent(storagePath)}?token=test`;
                },
                async delete() {
                    return undefined;
                }
            };
        }
    };
    const app = { name: 'dlegal-client', auth: () => auth, firestore: () => db, storage: () => storage };
    function authFactory() { return auth; }
    authFactory.GoogleAuthProvider = function GoogleAuthProvider() {
        this.setCustomParameters = () => {};
    };
    function firestoreFactory() { return db; }
    firestoreFactory.FieldValue = { serverTimestamp: () => ({}) };
    firestoreFactory.Timestamp = { fromMillis: value => value };
    function storageFactory() { return storage; }
    const firebase = {
        apps: [],
        auth: authFactory,
        firestore: firestoreFactory,
        storage: storageFactory,
        initializeApp() {
            this.apps.push(app);
            return app;
        }
    };
    const configuredRpcHandler = rpcHandler || (async (action, data) => {
        if (action === 'saveProjectComment') {
            const project = documentState.projects.find(item => String(item.id) === String(data.projectId));
            if (!project) throw new Error('Dự án không tồn tại.');
            project.itemComments = project.itemComments || {};
            const stepKey = data.iterationId
                ? `${data.stepId}__${data.iterationId}`
                : String(data.stepId);
            const itemKey = String(data.itemIndex);
            project.itemComments[stepKey] = project.itemComments[stepKey] || {};
            if (data.comment === null) {
                delete project.itemComments[stepKey][itemKey];
                if (Object.keys(project.itemComments[stepKey]).length === 0) {
                    delete project.itemComments[stepKey];
                }
            } else {
                project.itemComments[stepKey][itemKey] = JSON.parse(JSON.stringify(data.comment));
            }
            documentState.revision += 1;
            writeCount += 1;
            return { ok: true, revision: documentState.revision, comment: data.comment };
        }
        if (action !== 'saveProjects') throw new Error(`Unexpected RPC action: ${action}`);
        if (data.expectedRevision !== documentState.revision) {
            const error = new Error('Dữ liệu dự án đã thay đổi trên thiết bị khác.');
            error.code = 'failed-precondition';
            throw error;
        }
        documentState = {
            schemaVersion: 1,
            projects: JSON.parse(JSON.stringify(data.projects)),
            revision: documentState.revision + 1
        };
        writeCount += 1;
        return { ok: true, revision: documentState.revision };
    });
    const effectiveRpcHandler = async (action, data) => {
        if (action === 'listMyProjectAccess') return { grants: [] };
        return configuredRpcHandler(action, data);
    };
    const effectiveFetchHandler = async (url, options = {}) => {
        fetchCalls.push({ url, options });
        if (!fetchHandler) throw new Error(`Unexpected fetch request: ${url}`);
        return fetchHandler(url, options);
    };
    const window = {
        firebase,
        DLEGAL_PROJECT_DATA_SPLIT: projectDataSplit,
        DLEGAL_FIREBASE_CONFIG: { apiKey: 'test', projectId: 'test' },
        DLEGAL_AUTH_CONFIG: { bootstrapOwnerEmail: 'wing949@gmail.com' },
        DLegalAuthClient: {
            async call(action, data) {
                rpcCalls.push({ action, data });
                return effectiveRpcHandler(action, data);
            }
        },
        fetch: effectiveFetchHandler,
        dispatchEvent() {},
        setTimeout(callback, delay) {
            const timer = setTimeout(callback, delay);
            timer.unref?.();
            return timer;
        },
        clearTimeout
    };
    const context = vm.createContext({
        window,
        console,
        CustomEvent: function CustomEvent(type, options) { this.type = type; this.detail = options?.detail; },
        FileReader: class FileReader {
            readAsDataURL(file) {
                this.result = `data:${file.type};base64,dGVzdA==`;
                this.onload?.();
            }
        },
        TextEncoder,
        btoa: value => Buffer.from(String(value), 'binary').toString('base64'),
        fetch: effectiveFetchHandler,
        setTimeout: window.setTimeout,
        clearTimeout
    });
    vm.runInContext(resultLinkingSource, context, { filename: 'project-result-linking.js' });
    vm.runInContext(syncSource, context, { filename: 'firebase-sync.js' });
    return {
        store: window.dLegalCloudStore,
        auth,
        getReadCount: () => readCount,
        getWriteCount: () => writeCount,
        getStorageWrites: () => storageWrites.slice(),
        getStorageUrlReadCount: () => storageUrlReads,
        getRpcCalls: () => rpcCalls.map(call => ({ ...call })),
        getFetchCalls: () => fetchCalls.map(call => ({ ...call })),
        getWorkItemDocumentReads: () => workItemDocumentReads.map(read => ({ ...read })),
        getWorkItemEventReads: () => workItemEventReads.map(read => ({ ...read })),
        getDocumentState: () => JSON.parse(JSON.stringify(documentState))
    };
}

function createWorkItemTransitionStore(initialWorkItem) {
    const user = makeUser({ email: 'editor@dacvn.com.vn', provider: 'password' });
    const member = workspaceMember(user, 'editor');
    const docs = new Map([[`dlegal_project_work_items/${initialWorkItem.id}`, JSON.parse(JSON.stringify(initialWorkItem))]]);
    let recordSequence = 0;
    const rpcCalls = [];

    function clone(value) {
        return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
    }

    function makeSnapshot(reference) {
        const value = docs.get(reference.path);
        return {
            id: reference.id,
            exists: value !== undefined,
            data: () => clone(value)
        };
    }

    function makeReference(referencePath) {
        const normalizedPath = String(referencePath).replace(/^\/+|\/+$/g, '');
        return {
            path: normalizedPath,
            id: normalizedPath.split('/').pop(),
            collection(name) {
                return {
                    doc(id) {
                        return makeReference(`${normalizedPath}/${name}/${id}`);
                    },
                    orderBy() {
                        return { get: async () => ({ docs: [] }) };
                    }
                };
            },
            async get() {
                return makeSnapshot(this);
            },
            onSnapshot() {
                return () => {};
            }
        };
    }

    const db = {
        collection(name) {
            return {
                doc(id) {
                    if (name === 'dlegal_workspace_members' && id === member.uid) {
                        const reference = makeReference(`${name}/${id}`);
                        reference.get = async () => ({
                            id,
                            exists: true,
                            data: () => ({ ...member })
                        });
                        return reference;
                    }
                    return makeReference(`${name}/${id}`);
                },
                where() {
                    return { get: async () => ({ docs: [] }) };
                }
            };
        },
        async runTransaction(callback) {
            const pending = [];
            const transaction = {
                async get(reference) {
                    return makeSnapshot(reference);
                },
                set(reference, value) {
                    pending.push({ type: 'set', reference, value: clone(value) });
                },
                update(reference, patch) {
                    pending.push({ type: 'update', reference, value: clone(patch) });
                }
            };
            const result = await callback(transaction);
            pending.forEach(write => {
                if (write.type === 'set') {
                    docs.set(write.reference.path, write.value);
                    return;
                }
                const current = docs.get(write.reference.path);
                if (current === undefined) throw new Error(`Missing document: ${write.reference.path}`);
                docs.set(write.reference.path, { ...current, ...write.value });
            });
            return result;
        }
    };
    const auth = {
        currentUser: user,
        useDeviceLanguage() {},
        onAuthStateChanged(next) {
            Promise.resolve().then(() => next(this.currentUser));
            return () => {};
        },
        async signOut() {
            this.currentUser = null;
        }
    };
    const storage = { ref() { return {}; } };
    const app = { name: 'dlegal-client', auth: () => auth, firestore: () => db, storage: () => storage };
    function authFactory() { return auth; }
    authFactory.GoogleAuthProvider = function GoogleAuthProvider() {
        this.setCustomParameters = () => {};
    };
    function firestoreFactory() { return db; }
    firestoreFactory.FieldValue = { serverTimestamp: () => 'SERVER_TIME' };
    firestoreFactory.Timestamp = { fromMillis: value => value };
    function storageFactory() { return storage; }
    const firebase = {
        apps: [],
        auth: authFactory,
        firestore: firestoreFactory,
        storage: storageFactory,
        initializeApp() {
            this.apps.push(app);
            return app;
        }
    };
    const window = {
        firebase,
        crypto: {
            randomUUID() {
                recordSequence += 1;
                return `00000000-0000-4000-8000-${String(recordSequence).padStart(12, '0')}`;
            }
        },
        DLEGAL_FIREBASE_CONFIG: { apiKey: 'test', projectId: 'test' },
        DLEGAL_AUTH_CONFIG: { bootstrapOwnerEmail: 'wing949@gmail.com' },
        DLegalAuthClient: {
            async call(action, data) {
                rpcCalls.push({ action, data: clone(data) });
                if (action === 'listMyProjectAccess') return { grants: [] };
                const documentPath = `dlegal_project_work_items/${data.workItemId}`;
                const current = docs.get(documentPath);
                if (!current) throw new Error('Không tìm thấy đầu việc.');
                if (data.expectedStateRevision !== current.stateRevision) {
                    const error = new Error('Đầu việc đã thay đổi trên thiết bị khác.');
                    error.code = 'failed-precondition';
                    throw error;
                }
                if (action === 'startWorkItem') {
                    if (!current.assigneeUid || !['not_started', 'revision_required'].includes(current.status)) {
                        throw new Error('Không thể bắt đầu đầu việc.');
                    }
                    const stateRevision = Number(current.stateRevision || 0) + 1;
                    const revisionNo = Number(current.latestRevision || 0) + 1;
                    docs.set(documentPath, { ...current, status: 'in_progress', stateRevision, updatedAt: 'SERVER_TIME', updatedBy: user.uid });
                    docs.set(`${documentPath}/events/evt_start_rpc`, { type: 'start', revisionNo, toStatus: 'in_progress' });
                    return { ok: true, workItemId: current.id, revisionNo, stateRevision };
                }
                if (action === 'reopenWorkItem') {
                    if (!['awaiting_result', 'completed'].includes(current.status)) throw new Error('Không thể mở lại đầu việc.');
                    const stateRevision = Number(current.stateRevision || 0) + 1;
                    docs.set(documentPath, {
                        ...current, status: 'revision_required', stateRevision, actualCompletionDate: '', completedAt: null, completedBy: '',
                        reopenReason: data.reason, updatedAt: 'SERVER_TIME', updatedBy: user.uid
                    });
                    docs.set(`${documentPath}/events/evt_reopen_rpc`, { type: 'reopen', toStatus: 'revision_required' });
                    return { ok: true, workItemId: current.id, stateRevision };
                }
                if (action !== 'checkInWorkItem') throw new Error(`Unexpected RPC action: ${action}`);
                if (!current.assigneeUid) throw new Error('Đầu việc chưa có người phụ trách.');
                if (!['not_started', 'in_progress', 'revision_required'].includes(current.status)) {
                    throw new Error('Đầu việc đã check-in; cần mở lại trước khi tạo revision mới.');
                }
                if (data.mode === 'quick_no_change'
                    && (!['not_started', 'in_progress'].includes(current.status) || String(current.reopenReason || '').trim())) {
                    throw new Error('Revision phát sinh từ yêu cầu chỉnh sửa phải được check-in đầy đủ.');
                }
                const revisionNo = Number(current.latestRevision || 0) + 1;
                const stateRevision = Number(current.stateRevision || 0) + 1;
                const status = (Number(current.stepId) === 2 && current.itemKey === 'submission')
                    || (Number(current.stepId) === 3 && current.itemKey === 'infra_submission')
                    ? 'awaiting_result'
                    : 'completed';
                const eventId = `evt_rpc_${String(++recordSequence).padStart(4, '0')}`;
                const revision = {
                    schemaVersion: 1,
                    id: data.revisionId,
                    workItemId: current.id,
                    projectId: current.projectId,
                    revisionNo,
                    mode: data.mode,
                    note: data.mode === 'quick_no_change'
                        ? 'Hoàn thành nhanh, không có nội dung hoặc tệp thay đổi.'
                        : data.note,
                    files: clone(data.files || []),
                    actualCompletionDate: data.actualCompletionDate || '',
                    createdAt: 'SERVER_TIME',
                    createdBy: user.uid
                };
                docs.set(`${documentPath}/revisions/${data.revisionId}`, revision);
                docs.set(documentPath, {
                    ...current,
                    status,
                    latestRevision: revisionNo,
                    latestRevisionId: data.revisionId,
                    stateRevision,
                    actualCompletionDate: data.actualCompletionDate || '',
                    completedAt: status === 'completed' ? 'SERVER_TIME' : null,
                    completedBy: status === 'completed' ? user.uid : '',
                    updatedAt: 'SERVER_TIME',
                    updatedBy: user.uid,
                    lastEventId: eventId
                });
                docs.set(`${documentPath}/events/${eventId}`, {
                    type: 'checkin',
                    revisionId: data.revisionId,
                    revisionNo,
                    note: revision.note,
                    toStatus: status
                });
                return {
                    ok: true,
                    workItemId: current.id,
                    revision: { ...revision, createdAt: '2026-07-22T00:00:00.000Z' },
                    actualCompletionDate: data.actualCompletionDate || '',
                    status,
                    stateRevision
                };
            }
        },
        dispatchEvent() {},
        setTimeout(callback, delay) {
            const timer = setTimeout(callback, delay);
            timer.unref?.();
            return timer;
        },
        clearTimeout
    };
    const context = vm.createContext({
        window,
        console,
        CustomEvent: function CustomEvent(type, options) { this.type = type; this.detail = options?.detail; },
        TextEncoder,
        btoa: value => Buffer.from(String(value), 'binary').toString('base64'),
        setTimeout: window.setTimeout,
        clearTimeout
    });
    vm.runInContext(syncSource, context, { filename: 'firebase-sync.js' });
    return {
        store: window.dLegalCloudStore,
        getDocument(relativePath = '') {
            const basePath = `dlegal_project_work_items/${initialWorkItem.id}`;
            return clone(docs.get(relativePath ? `${basePath}/${relativePath}` : basePath));
        },
        listDocuments(relativeCollection) {
            const prefix = `dlegal_project_work_items/${initialWorkItem.id}/${relativeCollection}/`;
            return [...docs.entries()]
                .filter(([documentPath]) => documentPath.startsWith(prefix))
                .map(([, value]) => clone(value));
        },
        getRpcCalls: () => rpcCalls.map(call => clone(call))
    };
}

function workspaceMember(user, role = 'viewer', status = 'active') {
    const timestamp = { toDate: () => new Date('2026-07-22T00:00:00.000Z') };
    return {
        schemaVersion: 1,
        uid: user.uid,
        email: user.email,
        normalizedEmail: user.email,
        displayName: user.displayName || 'Thành viên',
        role,
        status,
        emailVerified: true,
        mfaRequired: false,
        mfaEnrolled: false,
        createdAt: timestamp,
        createdBy: 'system-test',
        updatedAt: timestamp,
        updatedBy: 'system-test',
        activatedAt: timestamp,
        lastSignInAt: timestamp
    };
}

async function run() {
    const signedOut = createStore();
    const signedOutLoad = await signedOut.store.loadProjects();
    assert.equal(signedOutLoad.ok, false);
    assert.equal(signedOutLoad.reason, 'signed-out');
    assert.equal(signedOut.getReadCount(), 0, 'Không được đọc Firestore khi chưa đăng nhập');
    const splitUser = makeUser({ email: 'split-owner@dacvn.com.vn', provider: 'password' });
    const splitClient = createStore({
        user: splitUser,
        member: workspaceMember(splitUser, 'owner'),
        projectDataSplit: 'true',
        rpcHandler: async (action, data) => {
            if (action === 'loadProjectIndex') {
                return {
                    ok: true,
                    exists: true,
                    schemaVersion: 2,
                    revision: 11,
                    projects: [{ id: 1, code: 'D0001', name: 'Chỉ mục nhẹ' }]
                };
            }
            if (action === 'loadProjectDetails') {
                assert.equal(data.projectId, '1');
                return { ok: true, exists: false, project: null };
            }
            throw new Error(`Unexpected schema-v2 RPC action: ${action}`);
        }
    });
    const splitIndex = await splitClient.store.loadProjects();
    assert.equal(splitIndex.ok, true);
    assert.equal(splitIndex.metadata.schemaVersion, 2);
    assert.equal(splitIndex.projects[0].name, 'Chỉ mục nhẹ');
    const splitFallback = await splitClient.store.loadProjectDetails(1, { id: 1, name: 'Legacy detail' });
    assert.equal(splitFallback.name, 'Legacy detail', 'Detail chưa backfill phải fallback aggregate legacy');
    assert.equal(splitClient.store.isProjectDataSplitEnabled(), true);
    for (const method of [
        'makeWorkItemId', 'subscribeProjectWorkItems', 'subscribeAllProjectWorkItems',
        'assignWorkItem', 'assignWorkItems', 'uploadWorkItemFile', 'discardWorkItemDraftFiles',
        'startWorkItem', 'checkInWorkItem', 'reopenWorkItem', 'saveWorkItemDocument', 'loadWorkItemHistory',
        'loadProjectResultDocuments', 'loadProjectWorkItemActivityEvents',
        'getWorkItemFileUrl', 'listAssignableMembers', 'subscribeOrganizations',
        'saveOrganization', 'archiveOrganization', 'deleteProjectWithHistory',
        'listDeletedProjects', 'permanentlyDeleteProjects', 'saveWorkItemSchedulePlan',
        'loadProjectWorkItemSchedule', 'subscribeProjectWorkItemSchedule',
        'getDefaultScheduleTemplate', 'saveDefaultScheduleTemplate', 'acceptProjectScheduleProposal'
    ]) {
        assert.equal(typeof signedOut.store[method], 'function', `Thiếu cloud-store contract ${method}`);
    }
    assert.equal(syncSource.includes("DLegalAuthClient.call('startWorkItem'"), true, 'Bắt đầu phải đi qua backend RPC tin cậy');
    assert.equal(syncSource.includes("DLegalAuthClient.call('reopenWorkItem'"), true, 'Mở lại phải đi qua backend RPC tin cậy');
    assert.equal(syncSource.includes("DLegalAuthClient.call('checkInWorkItem'"), true, 'Check-in phải đi qua backend RPC tin cậy');
    assert.equal(syncSource.includes("DLegalAuthClient.call('saveWorkItemSchedulePlan'"), true, 'Deadline phải ghi qua backend RPC tin cậy');
    assert.equal(
        syncSource.includes(".where('projectMarkerId', '==', projectMarkerId)"),
        true,
        'Listener đầu việc phải khóa cả active-project marker'
    );
    assert.equal(
        syncSource.includes('db.doc(STATE_DOC_PATH).onSnapshot(reconcileProjects'),
        true,
        'Listener portfolio phải fan-out theo danh sách dự án đang hoạt động'
    );
    assert.match(
        syncSource,
        /DLegalPortfolioWorkItemSubscription\?\.subscribe[\s\S]*projectIds: requestedProjectIds/,
        'Portfolio phải dùng danh sách dự án đã tải để mở listener ngay, không chờ đọc lại state doc.'
    );
    assert.match(
        syncSource,
        /activeProjects\s*=\s*\(Array\.isArray\(snapshot\.data\(\)\?\.projects\)/,
        'Listener portfolio chỉ được đăng ký listener cho các dự án đang hoạt động'
    );
    assert.doesNotMatch(
        syncSource,
        /db\.collection\(WORK_ITEM_COLLECTION\)\s*\.onSnapshot\(/,
        'Không được query toàn bộ work-item collection vì có thể gồm dự án đã xóa'
    );
    assert.equal(syncSource.includes("transaction.set(ref.collection('revisions')"), false, 'Client không được tự ghi revision từ descriptor chưa xác minh');
    assert.equal(syncSource.includes("quick_no_change"), true, 'Cloud Store thiếu mode check-in nhanh');
    assert.equal(
        syncSource.includes('Hoàn thành nhanh, không có nội dung hoặc tệp thay đổi.'),
        true,
        'Cloud Store phải giữ giá trị wire cũ để rollout không làm gián đoạn check-in'
    );
    assert.equal(
        signedOut.store.makeWorkItemId('project 1', 2, 'submission'),
        'project%201__s2__submission',
        'Work-item ID phải ổn định theo project + step + item key'
    );
    assert.equal(
        /[!'()*]/.test(signedOut.store.makeWorkItemId('Nhà máy (A)!', 2, 'tờ trình (mới)')),
        false,
        'Work-item ID phải RFC3986-encode mọi ký tự ngoài allowlist'
    );

    const sharedResourceUser = makeUser({ email: 'shared-resource-admin@dacvn.com.vn', provider: 'password' });
    const sharedResourceClient = createStore({
        user: sharedResourceUser,
        member: workspaceMember(sharedResourceUser, 'admin'),
        rpcHandler: async (action, data) => {
            if (action === 'createSharedResourceUploadUrl') {
                assert.equal(data.scope, 'internal');
                assert.equal(data.group, undefined);
                return {
                    url: 'https://storage.example/upload-short-lived',
                    headers: { 'Content-Type': data.contentType, 'x-goog-if-generation-match': '0' }
                };
            }
            if (action === 'finalizeSharedResourceSignedUpload') {
                return {
                    resource: {
                        id: data.resourceId,
                        scope: data.scope,
                        title: data.title,
                        type: data.type,
                        source: data.source,
                        stage: data.stage,
                        group: data.group,
                        revision: 4,
                        file: {
                            id: data.fileId,
                            name: data.name,
                            storagePath: `private/shared/${data.scope}/${data.resourceId}/${data.fileId}`,
                            contentType: data.contentType,
                            size: data.size,
                            uploadedAt: '2026-08-18T12:00:00.000Z',
                            uploaderUid: sharedResourceUser.uid,
                            generation: '1789000000000001',
                            md5Hash: 'MDEyMzQ1Njc4OWFiY2RlZg=='
                        }
                    }
                };
            }
            throw new Error(`Unexpected shared-resource RPC action: ${action}`);
        },
        fetchHandler: async (url, options) => {
            assert.equal(url, 'https://storage.example/upload-short-lived');
            assert.equal(options.method, 'PUT');
            assert.equal(options.headers['Content-Type'], 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
            return { ok: true, status: 200 };
        }
    });
    const sharedResource = await sharedResourceClient.store.uploadSharedResource({
        scope: 'internal',
        title: 'Cẩm nang pháp lý Chủ đầu tư',
        type: 'Workbook cẩm nang pháp lý',
        source: 'DLegal',
        stage: 'Pháp lý Chủ đầu tư',
        group: 'statutory-guide-en',
        file: {
            name: 'statutory-guide-revision-4.xlsx',
            size: 2048,
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        }
    });
    assert.equal(sharedResource.revision, 4, 'Revision do backend cấp phải được giữ lại ở client');
    assert.deepEqual(
        sharedResourceClient.getRpcCalls()
            .map(call => call.action)
            .filter(action => action.includes('SharedResource')),
        ['createSharedResourceUploadUrl', 'finalizeSharedResourceSignedUpload'],
        'Tải workbook phải dùng URL có chữ ký và xác nhận ở backend'
    );
    assert.equal(sharedResourceClient.getFetchCalls().length, 1);
    assert.equal(sharedResourceClient.getStorageWrites().length, 0, 'Client không được ghi trực tiếp Firebase Storage');

    const templateAdminUser = makeUser({ email: 'template-admin@dacvn.com.vn', provider: 'password' });
    const templateClient = createStore({
        user: templateAdminUser,
        member: workspaceMember(templateAdminUser, 'admin'),
        rpcHandler: async (action, data) => {
            if (action === 'listMyProjectAccess') {
                assert.deepEqual(data, {});
                return { grants: [] };
            }
            if (action === 'getDefaultScheduleTemplate') {
                assert.deepEqual(data, {});
                return { id: 'default', revision: 4, workflowStepIds: ['1', '2'], anchorStepId: '2', tasks: {} };
            }
            if (action === 'saveDefaultScheduleTemplate') {
                return { ...data.template, revision: 5 };
            }
            if (action === 'acceptProjectScheduleProposal') {
                return { ok: true, revision: 6, project: { id: 'D2503' }, plan: { id: 'D2503_v1' } };
            }
            throw new Error(`Unexpected template RPC action: ${action}`);
        }
    });
    const loadedTemplate = await templateClient.store.getDefaultScheduleTemplate();
    assert.equal(loadedTemplate.revision, 4, 'Người tạo dự án phải tải mẫu qua RPC tin cậy');
    const savedTemplate = await templateClient.store.saveDefaultScheduleTemplate({
        template: { id: 'default', workflowStepIds: ['1', '2'], anchorStepId: '2', tasks: {} },
        expectedRevision: 4,
        reason: 'Điều chỉnh quan hệ mẫu để kiểm thử.'
    });
    assert.equal(savedTemplate.revision, 5, 'Admin phải lưu mẫu qua RPC tin cậy');
    const acceptedProposal = await templateClient.store.acceptProjectScheduleProposal({
        projectId: 'D2503',
        proposalId: 'forecast_1',
        expectedRevision: 5,
        reason: 'Chấp nhận đề xuất điều chỉnh theo dự báo thực tế.'
    });
    assert.equal(acceptedProposal.revision, 6, 'Chấp nhận đề xuất phải dùng RPC tin cậy');
    assert.deepEqual(templateClient.getRpcCalls().map(call => call.action), [
        'listMyProjectAccess',
        'getDefaultScheduleTemplate',
        'saveDefaultScheduleTemplate',
        'acceptProjectScheduleProposal'
    ]);

    const templateEditorUser = makeUser({ email: 'template-editor@dacvn.com.vn', provider: 'password' });
    const templateEditor = createStore({
        user: templateEditorUser,
        member: workspaceMember(templateEditorUser, 'editor'),
        rpcHandler: async action => {
            if (action === 'listMyProjectAccess') return { grants: [] };
            throw new Error('Editor không được gọi RPC lưu mẫu.');
        }
    });
    await assert.rejects(
        templateEditor.store.saveDefaultScheduleTemplate({ expectedRevision: 0, reason: 'Không có quyền.' }),
        /không có quyền cập nhật mẫu tiến độ/i,
        'Editor không có quyền không được gọi RPC lưu mẫu'
    );
    assert.equal(
        templateEditor.getRpcCalls().filter(call => call.action !== 'listMyProjectAccess').length,
        0,
    );

    const resultsReaderUser = makeUser({ email: 'results-reader@dacvn.com.vn', provider: 'password' });
    const resultsReader = createStore({
        user: resultsReaderUser,
        member: workspaceMember(resultsReaderUser, 'viewer'),
        resultWorkItems: [{
            id: 'project-1__s2__submission',
            projectId: 'project-1',
            projectMarkerId: markerId('project-1')
        }, {
            id: 'project-2__s2__submission',
            projectId: 'project-2',
            projectMarkerId: markerId('project-2')
        }],
        resultDocuments: [{
            id: 'result-current',
            projectId: 'project-1',
            workItemId: 'project-1__s2__submission',
            purpose: 'final_result',
            subject: 'Quyết định phê duyệt',
            files: []
        }, {
            id: 'input-same-project',
            projectId: 'project-1',
            workItemId: 'project-1__s2__submission',
            purpose: 'input',
            subject: 'Hồ sơ đầu vào',
            files: []
        }, {
            id: 'result-other-project',
            projectId: 'project-2',
            workItemId: 'project-2__s2__submission',
            purpose: 'final_result',
            subject: 'Kết quả dự án khác',
            files: []
        }]
    });
    const projectResults = await resultsReader.store.loadProjectResultDocuments('project-1');
    assert.deepEqual(
        projectResults.map(documentItem => documentItem.id),
        ['result-current'],
        'Tổng hợp kết quả chỉ được trả về hồ sơ Kết quả của đúng dự án'
    );
    assert.deepEqual(resultsReader.getWorkItemDocumentReads(), [{
        workItemId: 'project-1__s2__submission',
        childCollectionName: 'documents'
    }], 'Tổng hợp kết quả chỉ được đọc subcollection của work-item thuộc đúng dự án đang hoạt động');
    const projectResultsCached = await resultsReader.store.loadProjectResultDocuments('project-1');
    assert.deepEqual(projectResultsCached.map(documentItem => documentItem.id), ['result-current']);
    assert.deepEqual(resultsReader.getWorkItemDocumentReads(), [{
        workItemId: 'project-1__s2__submission',
        childCollectionName: 'documents'
    }], 'Kết quả dự án phải dùng cache khi source signature không đổi');

    const checkInResultReader = createStore({
        user: resultsReaderUser,
        member: workspaceMember(resultsReaderUser, 'viewer'),
        resultWorkItems: [{
            id: 'project-1__s1__irc',
            projectId: 'project-1',
            projectMarkerId: markerId('project-1'),
            status: 'completed',
            latestRevisionId: 'rev-2',
            stateRevision: 2,
            title: 'IRC'
        }],
        resultRevisions: [{
            id: 'rev-2',
            workItemId: 'project-1__s1__irc',
            projectId: 'project-1',
            revisionNo: 2,
            note: 'Đã cập nhật hồ sơ IRC',
            sharePointUrls: ['https://dacvn.sharepoint.com/sites/DLegal/irc.pdf'],
            files: [],
            createdAt: '2026-09-16T02:00:00.000Z'
        }]
    });
    const checkInResults = await checkInResultReader.store.loadProjectResultDocuments('project-1');
    assert.equal(checkInResults.length, 1, 'Đầu việc đã hoàn thành phải được tổng hợp từ revision Check-in khi chưa có hồ sơ final_result');
    assert.equal(checkInResults[0].sourceType, 'checkin_revision');
    assert.equal(checkInResults[0].sourceRecordType, 'revision');
    assert.equal(checkInResults[0].sourceRecordId, 'rev-2');
    assert.deepEqual(checkInResults[0].sharePointUrls, ['https://dacvn.sharepoint.com/sites/DLegal/irc.pdf']);

    const activityReader = createStore({
        user: makeUser({ email: 'owner@dacvn.com.vn' }),
        member: workspaceMember(makeUser({ email: 'owner@dacvn.com.vn' }), 'owner'),
        resultWorkItems: [{
            id: 'project-1__s2__submission',
            projectId: 'project-1',
            projectMarkerId: markerId('project-1'),
            stepId: 2,
            itemKey: 'submission',
            title: 'Hồ sơ quy hoạch 1/500'
        }, {
            id: 'project-2__s2__submission',
            projectId: 'project-2',
            projectMarkerId: markerId('project-2'),
            stepId: 2,
            itemKey: 'submission',
            title: 'Kết quả dự án khác'
        }],
        activityEvents: [{
            id: 'event-old',
            workItemId: 'project-1__s2__submission',
            type: 'assigned',
            at: '2026-08-20T08:00:00.000Z'
        }, {
            id: 'event-current',
            workItemId: 'project-1__s2__submission',
            type: 'checked_in',
            at: '2026-08-22T08:00:00.000Z'
        }, {
            id: 'event-other-project',
            workItemId: 'project-2__s2__submission',
            type: 'checked_in',
            at: '2026-08-23T08:00:00.000Z'
        }]
    });
    const projectActivity = await activityReader.store.loadProjectWorkItemActivityEvents('project-1');
    assert.deepEqual(
        projectActivity.map(event => event.id),
        ['event-current', 'event-old'],
        'Nhật ký dự án chỉ trả event của các đầu việc thuộc đúng dự án và phải sắp xếp mới nhất trước'
    );
    assert.deepEqual(
        projectActivity.map(event => [event.projectId, event.workItemId, event.workItemTitle, event.stepId]),
        [
            ['project-1', 'project-1__s2__submission', 'Hồ sơ quy hoạch 1/500', 2],
            ['project-1', 'project-1__s2__submission', 'Hồ sơ quy hoạch 1/500', 2]
        ],
        'Nhật ký phải gắn dữ liệu đầu việc nguồn để client hiển thị được ngữ cảnh thao tác'
    );
    assert.deepEqual(activityReader.getWorkItemEventReads(), [{
        workItemId: 'project-1__s2__submission',
        childCollectionName: 'events'
    }], 'Nhật ký chỉ được đọc event subcollection của đầu việc thuộc đúng dự án đang hoạt động');

    const initialWorkItem = {
        schemaVersion: 1,
        id: 'work-cycle-1',
        projectId: 'project-1',
        stepId: 2,
        itemKey: 'submission',
        title: 'Tờ trình quy hoạch 1/500',
        assigneeUid: 'uid-editor@dacvn.com.vn',
        assigneeName: 'editor',
        legacyAssigneeLabel: '',
        legacyComment: '',
        isAutoLinked: false,
        sourceWorkItemIds: [],
        status: 'not_started',
        latestRevision: 0,
        latestRevisionId: '',
        stateRevision: 1,
        completedAt: null,
        completedBy: '',
        reopenedAt: null,
        reopenedBy: '',
        reopenReason: '',
        createdAt: 'SERVER_TIME',
        createdBy: 'admin-1',
        updatedAt: 'SERVER_TIME',
        updatedBy: 'admin-1',
        lastEventId: 'evt-assignment'
    };
    const transitionStore = createWorkItemTransitionStore(initialWorkItem);
    const started = await transitionStore.store.startWorkItem({
        workItemId: 'work-cycle-1',
        expectedStateRevision: 1
    });
    assert.equal(started.stateRevision, 2);
    assert.deepEqual(
        {
            status: transitionStore.getDocument().status,
            latestRevision: transitionStore.getDocument().latestRevision,
            latestRevisionId: transitionStore.getDocument().latestRevisionId,
            stateRevision: transitionStore.getDocument().stateRevision
        },
        { status: 'in_progress', latestRevision: 0, latestRevisionId: '', stateRevision: 2 },
        'Bắt đầu R1 chỉ được đổi trạng thái, không được tạo revision hoàn thành giả'
    );
    const startEvents = transitionStore.listDocuments('events');
    assert.equal(startEvents.length, 1);
    assert.equal(startEvents[0].type, 'start');
    assert.equal(startEvents[0].revisionNo, 1, 'Audit bắt đầu phải ghi đúng revision đang thực hiện');

    const quickResult = await transitionStore.store.checkInWorkItem({
        workItemId: 'work-cycle-1',
        expectedStateRevision: 2,
        mode: 'quick_no_change',
        note: 'Không được phép thay thế ghi chú chuẩn'
    });
    const checkedInWorkItem = transitionStore.getDocument();
    assert.equal(quickResult.status, 'awaiting_result');
    assert.equal(checkedInWorkItem.status, 'awaiting_result');
    assert.equal(checkedInWorkItem.latestRevision, 1);
    assert.equal(checkedInWorkItem.latestRevisionId, quickResult.revision.id);
    assert.equal(checkedInWorkItem.stateRevision, 3);
    assert.equal(checkedInWorkItem.completedAt, null);
    assert.equal(checkedInWorkItem.completedBy, '');
    const quickRevision = transitionStore.getDocument(`revisions/${quickResult.revision.id}`);
    assert.equal(quickRevision.mode, 'quick_no_change');
    assert.equal(quickRevision.note, 'Hoàn thành nhanh, không có nội dung hoặc tệp thay đổi.');
    assert.deepEqual(quickRevision.files, [], 'Check-in nhanh không được đính kèm tệp ngầm');
    const quickEvent = transitionStore.listDocuments('events').find(event => event.type === 'checkin');
    assert.equal(quickEvent.revisionNo, 1);
    assert.equal(quickEvent.note, 'Hoàn thành nhanh, không có nội dung hoặc tệp thay đổi.');

    const reopenedAwaitingResult = await transitionStore.store.reopenWorkItem({
        workItemId: 'work-cycle-1',
        expectedStateRevision: 3,
        reason: 'Cơ quan chuyên môn yêu cầu chỉnh sửa.'
    });
    assert.equal(reopenedAwaitingResult.stateRevision, 4);
    assert.equal(transitionStore.getDocument().status, 'revision_required', 'Đầu việc chờ kết quả vẫn phải mở lại được');

    const plannedQuickStore = createWorkItemTransitionStore({
        ...initialWorkItem,
        id: 'work-quick-planned'
    });
    const plannedQuickResult = await plannedQuickStore.store.checkInWorkItem({
        workItemId: 'work-quick-planned',
        expectedStateRevision: 1,
        mode: 'quick_no_change'
    });
    assert.equal(plannedQuickResult.revision.revisionNo, 1, 'R1 chưa bắt đầu phải được check-in nhanh trực tiếp');
    assert.equal(plannedQuickResult.status, 'awaiting_result');
    assert.equal(plannedQuickStore.getDocument().status, 'awaiting_result');

    const regularQuickStore = createWorkItemTransitionStore({
        ...initialWorkItem,
        id: 'work-quick-regular',
        stepId: 3,
        itemKey: 'quick_completion'
    });
    const regularQuickResult = await regularQuickStore.store.checkInWorkItem({
        workItemId: 'work-quick-regular',
        expectedStateRevision: 1,
        mode: 'quick_no_change',
        actualCompletionDate: '2026-06-15'
    });
    assert.equal(regularQuickResult.status, 'completed');
    assert.equal(regularQuickStore.getDocument().status, 'completed', 'Đầu việc có dòng kết quả riêng hoàn thành ngay sau check-in');
    const regularQuickRpc = regularQuickStore.getRpcCalls().find(call => call.action === 'checkInWorkItem');
    assert.equal(
        regularQuickRpc?.data?.actualCompletionDate,
        '2026-06-15',
        'Cloud adapter phải truyền ngày hoàn thành thực tế tới Auth RPC'
    );

    const excessiveRevisionFilesStore = createWorkItemTransitionStore({
        ...initialWorkItem,
        id: 'work-too-many-revision-files'
    });
    await assert.rejects(
        excessiveRevisionFilesStore.store.checkInWorkItem({
            workItemId: 'work-too-many-revision-files',
            expectedStateRevision: 1,
            mode: 'standard',
            note: 'Không được tạo revision với quá nhiều tệp.',
            files: Array.from({ length: 11 }, () => ({}))
        }),
        /tối đa 10 tệp/,
        'Client phải chặn revision có nhiều hơn mười tệp trước khi gọi RPC'
    );
    assert.equal(
        excessiveRevisionFilesStore.listDocuments('revisions').length,
        0,
        'Revision vượt giới hạn tệp không được tạo dữ liệu rác'
    );

    for (const blocked of [
        {
            id: 'work-quick-required',
            status: 'revision_required',
            latestRevision: 1,
            latestRevisionId: 'rev-1',
            reopenReason: 'Cần sửa theo ý kiến chuyên môn.'
        },
        {
            id: 'work-quick-rework-active',
            status: 'in_progress',
            latestRevision: 1,
            latestRevisionId: 'rev-1',
            reopenReason: 'Cần sửa theo ý kiến chuyên môn.'
        }
    ]) {
        const blockedStore = createWorkItemTransitionStore({
            ...initialWorkItem,
            ...blocked,
            stateRevision: 5
        });
        await assert.rejects(
            blockedStore.store.checkInWorkItem({
                workItemId: blocked.id,
                expectedStateRevision: 5,
                mode: 'quick_no_change'
            }),
            undefined,
            `${blocked.status} có yêu cầu sửa không được check-in nhanh`
        );
        assert.equal(blockedStore.getDocument().status, blocked.status, 'Quick bị chặn không được mutation parent');
        assert.equal(blockedStore.listDocuments('revisions').length, 0, 'Quick bị chặn không được tạo revision rác');
    }

    const ownerUser = makeUser({ email: 'owner@dacvn.com.vn', provider: 'password' });
    const owner = createStore({
        user: ownerUser,
        member: workspaceMember(ownerUser, 'owner'),
        projects: Array.from({ length: 11 }, (_, index) => ({ id: index + 1 })),
        revision: 4,
        rpcHandler: async (action, data) => {
            if (action === 'listAssignableMembers') {
                return data.cursor
                    ? {
                        members: [{ uid: 'admin-1', displayName: 'An Bình', role: 'admin' }],
                        nextCursor: null
                    }
                    : {
                        members: [{ uid: 'editor-1', displayName: 'Trần Dũng', role: 'editor' }],
                        nextCursor: 'cursor-page-2'
                    };
            }
            if (action === 'saveOrganization') {
                return { organization: { id: 'org-rpc', revision: 1, name: data.name } };
            }
            if (action === 'archiveOrganization') {
                return { organization: { id: data.id, revision: 2, archived: data.archived } };
            }
            if (action === 'getWorkItemDownloadUrl') {
                return { url: 'https://storage.example/signed', expiresAt: '2026-07-22T10:02:00.000Z' };
            }
            if (action === 'listDeletedProjects') {
                return { projects: [], nextCursor: null };
            }
            if (action === 'permanentlyDeleteProjects') {
                return { ok: true, projectIds: data.projectIds, deletedProjects: data.projectIds.length };
            }
            if (action === 'saveWorkItemDocument') {
                return { ok: true, workItemId: data.workItemId, stateRevision: 2 };
            }
            if (action === 'ensureActiveProjectMarker') {
                return { ok: true, projectId: data.projectId };
            }
            if (action === 'addProjectAcceptanceResultIteration') {
                return {
                    ok: true,
                    project: { id: data.projectId, step_1_iterations: ['initial', 'amendment_1'] },
                    iterationId: 'amendment_1',
                    revision: 5
                };
            }
            if (action === 'removeProjectAcceptanceResultIteration') {
                return {
                    ok: true,
                    project: { id: data.projectId, step_1_iterations: ['initial'] },
                    iterationId: data.iterationId,
                    revision: 6
                };
            }
            throw new Error(`Unexpected RPC action: ${action}`);
        }
    });
    const ownerProfile = await owner.store.getAccessProfile(ownerUser, true);
    assert.equal(ownerProfile.canRead, true);
    assert.equal(ownerProfile.canEdit, true);
    assert.equal(ownerProfile.canAdmin, true);

    let mediaUrlCalls = 0;
    const mediaStore = createStore({
        user: ownerUser,
        member: workspaceMember(ownerUser, 'owner'),
        storageUrlHandler: async storagePath => {
            mediaUrlCalls += 1;
            await new Promise(resolve => setTimeout(resolve, 15));
            return `https://storage.example.test/${encodeURIComponent(storagePath)}?token=${mediaUrlCalls}`;
        }
    });
    const mediaPath = 'private/projects/D2503_FRT2/identity/logo_D2503_FRT2.jpg';
    const [mediaUrlA, mediaUrlB] = await Promise.all([
        mediaStore.store.getProjectRenderingUrl(mediaPath),
        mediaStore.store.getProjectRenderingUrl(mediaPath)
    ]);
    assert.equal(mediaUrlA, mediaUrlB, 'Hai yêu cầu URL cùng path phải nhận cùng kết quả');
    assert.equal(mediaStore.getStorageUrlReadCount(), 1, 'URL Storage đang chạy phải được dedupe');
    await mediaStore.store.signOut();
    mediaStore.auth.currentUser = ownerUser;
    await mediaStore.store.getProjectRenderingUrl(mediaPath);
    assert.equal(mediaStore.getStorageUrlReadCount(), 2, 'Sign-out phải xóa cache URL Storage');
    assert.equal(mediaUrlCalls, 2, 'Cache URL phải được làm mới sau khi phiên đăng nhập thay đổi');

    const missingMediaStore = createStore({
        user: ownerUser,
        member: workspaceMember(ownerUser, 'owner'),
        storageUrlHandler: async () => {
            const error = new Error('not found');
            error.code = 'storage/object-not-found';
            throw error;
        }
    });
    assert.equal(await missingMediaStore.store.getProjectRenderingUrl(mediaPath), '');
    assert.equal(
        missingMediaStore.store.getProjectMediaError(mediaPath)?.errorKind,
        'not-found',
        'Lỗi Storage object-not-found phải được phân loại là not-found'
    );

    const permissionMediaStore = createStore({
        user: ownerUser,
        member: workspaceMember(ownerUser, 'owner'),
        storageUrlHandler: async () => {
            const error = new Error('permission denied');
            error.code = 'storage/unauthorized';
            throw error;
        }
    });
    assert.equal(await permissionMediaStore.store.getProjectRenderingUrl(mediaPath), '');
    assert.equal(permissionMediaStore.store.getProjectMediaError(mediaPath)?.errorKind, 'permission');
    await permissionMediaStore.store.refreshAccessProfile();
    assert.equal(permissionMediaStore.store.getProjectMediaError(mediaPath), null,
        'Xác thực lại thành công phải xóa lỗi media do quyền cũ để giao diện có thể thử lại.');

    let retryAttempt = 0;
    const retryMediaStore = createStore({
        user: ownerUser,
        member: workspaceMember(ownerUser, 'owner'),
        storageUrlHandler: async storagePath => {
            retryAttempt += 1;
            if (retryAttempt === 1) {
                const error = new Error('temporary network error');
                error.code = 'storage/retry-limit-exceeded';
                throw error;
            }
            return `https://storage.example.test/${encodeURIComponent(storagePath)}?token=retry`;
        }
    });
    assert.equal(await retryMediaStore.store.getProjectRenderingUrl(mediaPath), '');
    assert.match(
        await retryMediaStore.store.getProjectRenderingUrl(mediaPath),
        /^https:\/\/storage\.example\.test\//,
        'Lỗi URL Storage không được cache để lần render sau có thể thử lại'
    );
    assert.equal(retryMediaStore.getStorageUrlReadCount(), 2, 'Lần thử lại phải tạo request Storage mới');

    assert.equal(
        owner.store.isProjectArchivedRecord({ lifecycleStatus: 'active', archived: true }),
        false,
        'lifecycleStatus active phải được ưu tiên hơn marker archived legacy'
    );
    assert.equal(
        owner.store.isProjectArchivedRecord({ lifecycleStatus: 'archived', archived: false }),
        true,
        'lifecycleStatus archived phải được ưu tiên hơn marker active legacy'
    );
    assert.equal(
        owner.store.isProjectArchivedRecord({ archived: true }),
        true,
        'Dữ liệu legacy chỉ có archived=true phải được nhận diện là lưu trữ'
    );

    const assignable = await owner.store.listAssignableMembers();
    assert.deepEqual(JSON.parse(JSON.stringify(assignable)), [
        { uid: 'admin-1', displayName: 'An Bình', role: 'admin', activationPending: false },
        { uid: 'editor-1', displayName: 'Trần Dũng', role: 'editor', activationPending: false }
    ], 'Cloud Store phải lặp qua mọi trang và sắp xếp toàn bộ danh sách phân công');
    const savedOrganization = await owner.store.saveOrganization({
        id: '',
        expectedRevision: 0,
        name: 'Đơn vị RPC',
        type: 'environment_irc_erc_consultant',
        contacts: []
    });
    assert.equal(savedOrganization.id, 'org-rpc');
    const archivedOrganization = await owner.store.archiveOrganization(
        'org-rpc', true, 1, 'Không còn hợp tác.'
    );
    assert.equal(archivedOrganization.archived, true);
    assert.equal(await owner.store.getWorkItemFileUrl({
        workItemId: 'work-1', recordType: 'revision', recordId: 'rev-1', fileId: 'file-1'
    }), 'https://storage.example/signed');
    assert.deepEqual(await owner.store.listDeletedProjects({ pageSize: 25 }), {
        projects: [], nextCursor: null
    });
    assert.deepEqual(await owner.store.permanentlyDeleteProjects({
        projectIds: ['deleted-1', 'deleted-2'], confirmation: 'XÓA VĨNH VIỄN'
    }), {
        ok: true, projectIds: ['deleted-1', 'deleted-2'], deletedProjects: 2
    });
    assert.equal((await owner.store.saveWorkItemDocument({
        workItemId: 'work-1', document: { id: 'doc-1' }, expectedStateRevision: 1
    })).stateRevision, 2);
    const addedAcceptanceIteration = await owner.store.addProjectAcceptanceResultIteration({
        projectId: 'D2503', stepId: 1
    });
    assert.equal(addedAcceptanceIteration.iterationId, 'amendment_1');
    assert.deepEqual(addedAcceptanceIteration.project.step_1_iterations, ['initial', 'amendment_1']);
    const removedAcceptanceIteration = await owner.store.removeProjectAcceptanceResultIteration({
        projectId: 'D2503', stepId: 1, iterationId: 'amendment_1'
    });
    assert.equal(removedAcceptanceIteration.iterationId, 'amendment_1');
    assert.deepEqual(removedAcceptanceIteration.project.step_1_iterations, ['initial']);
    assert.deepEqual(owner.getRpcCalls().map(call => call.action), [
        'listAssignableMembers',
        'listAssignableMembers',
        'saveOrganization',
        'archiveOrganization',
        'getWorkItemDownloadUrl',
        'listDeletedProjects',
        'permanentlyDeleteProjects',
        'saveWorkItemDocument',
        'addProjectAcceptanceResultIteration',
        'removeProjectAcceptanceResultIteration'
    ]);
    assert.equal(owner.getWriteCount(), 0, 'Ghi danh bạ không được dùng Firestore client transaction');
    const unicodeProjectId = 'Dự án KCN 1';
    const unicodeWorkItemId = owner.store.makeWorkItemId(unicodeProjectId, 2, 'submission');
    const uploaded = await owner.store.uploadWorkItemFile({
        projectId: unicodeProjectId,
        workItemId: unicodeWorkItemId,
        recordType: 'revision',
        file: { name: 'to-trinh.pdf', size: 128, type: 'application/pdf' }
    });
    assert.equal(owner.getStorageWrites().length, 1);
    assert.equal(
        owner.getStorageWrites()[0].storagePath.startsWith(`private/projects/${unicodeProjectId}/work-items/${unicodeWorkItemId}/revision/`),
        true,
        'Đường dẫn upload phải hỗ trợ mã dự án Unicode/khoảng trắng nhưng vẫn giữ đúng metadata Rules'
    );
    assert.equal(uploaded.storagePath, owner.getStorageWrites()[0].storagePath);
    assert.equal(
        owner.getStorageWrites()[0].metadata.customMetadata.projectMarkerId,
        markerId(unicodeProjectId),
        'Upload phải bind marker ASCII xác định của dự án'
    );
    assert.equal(uploaded.generation, '1789000000000001');
    assert.equal(uploaded.md5Hash, 'MDEyMzQ1Njc4OWFiY2RlZg==');
    assert.equal(owner.getRpcCalls().some(call => call.action === 'finalizeWorkItemUpload'), false, 'Client mới phải để backend nghiệp vụ finalize trong cùng luồng commit');
    const projectIdentity = {
        id: unicodeProjectId,
        code: 'D2503',
        shortName: 'FRT2'
    };
    const uploadedRendering = await owner.store.uploadProjectRendering(projectIdentity, {
        name: 'phoi-canh.jpg', size: 1024, type: 'image/jpeg'
    });
    assert.match(
        owner.getStorageWrites()[1].storagePath,
        /^private\/projects\/D2503_FRT2\/renderings\/render_D2503_FRT2_\d{6}_\d{6}(_\d{2})?\.jpg$/,
        'Ảnh phối cảnh phải dùng thư mục và tên tệp Code_ShortName'
    );
    assert.equal(uploadedRendering.storagePath, owner.getStorageWrites()[1].storagePath);
    assert.equal(
        owner.getStorageWrites()[1].metadata.customMetadata.projectMarkerId,
        markerId(unicodeProjectId),
        'Ảnh phối cảnh phải bind cùng marker ASCII của dự án'
    );
    const uploadedLogo = await owner.store.uploadProjectLogo(projectIdentity, {
        name: 'logo-du-an.png', size: 1024, type: 'image/png'
    });
    assert.equal(owner.getStorageWrites().length, 3, 'Logo phải được tải thành một tệp riêng của dự án');
    assert.match(
        owner.getStorageWrites()[2].storagePath,
        /^private\/projects\/D2503_FRT2\/identity\/logo_D2503_FRT2_\d{6}_\d{6}(_\d{2})?\.png$/,
        'Logo phải dùng thư mục Code_ShortName và nằm trong identity/'
    );
    assert.equal(uploadedLogo.storagePath, owner.getStorageWrites()[2].storagePath);
    assert.equal(
        uploadedLogo.url,
        `https://storage.example.test/${encodeURIComponent(uploadedLogo.storagePath)}?token=test`,
        'Logo phải lưu URL tải ổn định từ cả nhánh Storage compat'
    );
    assert.equal(uploadedLogo.dataUrl, '', 'Đã có download URL thì không được đọc và nhúng preview base64 vào descriptor');
    assert.equal(
        owner.getStorageWrites()[2].metadata.customMetadata.projectMarkerId,
        markerId(unicodeProjectId),
        'Logo phải bind cùng marker ASCII của dự án'
    );
    await owner.store.uploadProjectRendering(unicodeProjectId, {
        name: 'phối cảnh tổng thể.jpg', size: 1024, type: 'image/jpeg'
    });
    assert.match(
        owner.getStorageWrites()[3].storagePath,
        /^private\/projects\/Dự án KCN 1\/renderings\/render_Du_an_KCN_1_\d{6}_\d{6}(_\d{2})?\.jpg$/,
        'Thiếu Code/ShortName phải rơi về projectId và tên tệp an toàn cho ảnh phối cảnh'
    );
    await owner.store.uploadProjectLogo(unicodeProjectId, {
        name: 'lô gô dự án.png', size: 1024, type: 'image/png'
    });
    assert.match(
        owner.getStorageWrites()[4].storagePath,
        /^private\/projects\/Dự án KCN 1\/identity\/logo_Du_an_KCN_1_\d{6}_\d{6}(_\d{2})?\.png$/,
        'Thiếu Code/ShortName phải rơi về projectId và tên tệp an toàn cho logo'
    );
    await assert.rejects(
        owner.store.uploadWorkItemFile({
            projectId: 'du-an/khong-hop-le',
            workItemId: unicodeWorkItemId,
            recordType: 'revision',
            file: { name: 'to-trinh.pdf', size: 128, type: 'application/pdf' }
        }),
        /đường dẫn tệp/
    );
    const ownerLoad = await owner.store.loadProjects();
    assert.equal(ownerLoad.ok, true);
    assert.equal(ownerLoad.projects.length, 11);
    assert.equal(ownerLoad.revision, 4);

    const scheduleProjectId = 'project-1';
    const scheduleMarkerId = markerId(scheduleProjectId);
    const canonicalSchedule = {
        schemaVersion: 1,
        id: scheduleMarkerId,
        projectId: scheduleProjectId,
        projectMarkerId: scheduleMarkerId,
        scheduleRevision: 1,
        activePlanId: 'workitem_plan_1',
        stepSchedules: {},
        workItemTargets: {}
    };
    const scheduleRpcCalls = [];
    const scheduleOwner = createStore({
        user: ownerUser,
        member: workspaceMember(ownerUser, 'owner'),
        projectSchedule: canonicalSchedule,
        rpcHandler: async (action, data) => {
            scheduleRpcCalls.push({ action, data });
            if (action !== 'saveWorkItemSchedulePlan') throw new Error(`Unexpected action: ${action}`);
            return {
                ok: true,
                scheduleRevision: 1,
                version: 0,
                canonicalSchedule,
                plan: { id: 'workitem_plan_1', version: 0 }
            };
        }
    });
    const scheduleInput = {
        expectedScheduleRevision: 0,
        reason: 'Khởi tạo kế hoạch deadline.',
        stepId: 2,
        stepSchedule: {
            plannedStartDate: '2026-07-10',
            plannedDurationWorkingDays: 24,
            plannedDeadlineDate: '2026-08-12'
        },
        workItems: [{
            workItemId: 'project-1__s2__submission',
            scheduleMode: 'follow_procedure',
            plannedStartDate: '2026-07-10',
            plannedDurationWorkingDays: 24,
            plannedDeadlineDate: '2026-08-12'
        }]
    };
    const scheduleSaved = await scheduleOwner.store.saveWorkItemSchedulePlan(
        scheduleProjectId,
        scheduleInput
    );
    assert.equal(scheduleSaved.version, 0);
    assert.equal(scheduleSaved.scheduleRevision, 1);
    assert.equal(scheduleRpcCalls.length, 1);
    assert.equal(scheduleRpcCalls[0].action, 'saveWorkItemSchedulePlan');
    assert.equal(scheduleRpcCalls[0].data.projectId, scheduleProjectId);
    assert.deepEqual(scheduleRpcCalls[0].data.workItems, scheduleInput.workItems);
    assert.deepEqual(
        await scheduleOwner.store.loadProjectWorkItemSchedule(scheduleProjectId),
        canonicalSchedule
    );
    let subscribedSchedule;
    const unsubscribeSchedule = await scheduleOwner.store.subscribeProjectWorkItemSchedule(
        scheduleProjectId,
        value => { subscribedSchedule = value; }
    );
    assert.equal(typeof unsubscribeSchedule, 'function');
    assert.deepEqual(subscribedSchedule, canonicalSchedule);

    const unverified = makeUser({ email: 'user@dacvn.com.vn', provider: 'password', verified: false });
    const unverifiedStore = createStore({
        user: unverified,
        member: workspaceMember(unverified, 'editor')
    });
    const unverifiedProfile = await unverifiedStore.store.getAccessProfile(unverified, true);
    assert.equal(unverifiedProfile.canRead, false, 'Email chưa xác minh phải bị từ chối');

    const outsiderUser = makeUser({ email: 'other@example.com' });
    const outsider = createStore({ user: outsiderUser });
    const outsiderLoad = await outsider.store.loadProjects();
    assert.equal(outsiderLoad.ok, false);
    assert.equal(outsiderLoad.reason, 'forbidden');
    assert.equal(outsider.getReadCount(), 0, 'Tài khoản ngoài workspace không được đọc document');

    const memberUser = makeUser({ email: 'member@dinco.com.vn', provider: 'password' });
    const member = createStore({ user: memberUser, member: workspaceMember(memberUser, 'viewer') });
    assert.equal((await member.store.getAccessProfile(memberUser)).canRead, true);
    const memberSave = await member.store.saveProjects([{ id: 1 }], 0);
    assert.equal(memberSave.ok, false, 'Thành viên chỉ đọc không được ghi');
    assert.equal(memberSave.reason, 'forbidden');
    assert.equal(member.getWriteCount(), 0);

    const editorUser = makeUser({ email: 'editor@dacvn.com.vn', provider: 'password' });
    const editorMember = workspaceMember(editorUser, 'editor');
    const editor = createStore({ user: editorUser, member: editorMember, revision: 2 });
    const editorSave = await editor.store.saveProjects([{ id: 1 }, { id: 2 }], 2);
    assert.equal(editorSave.ok, true);
    assert.equal(editorSave.revision, 3);
    assert.equal(editor.getWriteCount(), 1);
    assert.equal(editor.getDocumentState().revision, 3);
    assert.equal(editor.getDocumentState().projects.length, 2);
    const commentSave = await editor.store.saveProjectComment(
        1,
        2,
        0,
        { text: 'Cần cập nhật hồ sơ', done: false }
    );
    assert.equal(commentSave.ok, true);
    assert.equal(commentSave.revision, 4);
    assert.deepEqual(
        editor.getDocumentState().projects[0].itemComments["2"]["0"],
        { text: 'Cần cập nhật hồ sơ', done: false }
    );
    assert.deepEqual(editor.getRpcCalls().at(-1), {
        action: 'saveProjectComment',
        data: {
            projectId: 1,
            stepId: 2,
            itemIndex: 0,
            comment: { text: 'Cần cập nhật hồ sơ', done: false }
        }
    });
    const amendmentCommentSave = await editor.store.saveProjectComment(
        1,
        2,
        0,
        { text: 'Comment riêng lần điều chỉnh', done: true },
        'amendment_1'
    );
    assert.equal(amendmentCommentSave.ok, true);
    assert.equal(amendmentCommentSave.revision, 5);
    assert.deepEqual(
        editor.getDocumentState().projects[0].itemComments['2__amendment_1']['0'],
        { text: 'Comment riêng lần điều chỉnh', done: true },
        'Client phải chuyển iterationId để Comment lần điều chỉnh không ghi đè bản gốc'
    );
    assert.deepEqual(editor.getRpcCalls().at(-1), {
        action: 'saveProjectComment',
        data: {
            projectId: 1,
            stepId: 2,
            itemIndex: 0,
            comment: { text: 'Comment riêng lần điều chỉnh', done: true },
            iterationId: 'amendment_1'
        }
    });

    const conflict = createStore({ user: editorUser, member: editorMember, revision: 5 });
    const conflictSave = await conflict.store.saveProjects([{ id: 1 }], 4);
    assert.equal(conflictSave.ok, false, 'Revision cũ phải bị từ chối');
    assert.equal(conflictSave.reason, 'conflict');
    assert.equal(conflict.getWriteCount(), 0, 'Xung đột không được ghi đè document');

    const denied = createStore({
        user: editorUser,
        member: editorMember,
        rpcHandler: async action => {
            if (action === 'listMyProjectAccess') return { grants: [] };
            const error = new Error('Quyền đã bị thu hồi.');
            error.code = 'api/permission-denied';
            throw error;
        }
    });
    const deniedSave = await denied.store.saveProjects([{ id: 1 }], 0);
    assert.equal(deniedSave.reason, 'write-rejected', 'Lỗi quyền không được coi là lỗi mạng có thể retry.');

    const unavailable = createStore({
        user: editorUser,
        member: editorMember,
        rpcHandler: async action => {
            if (action === 'listMyProjectAccess') return { grants: [] };
            const error = new Error('Mạng tạm thời gián đoạn.');
            error.code = 'api/unavailable';
            throw error;
        }
    });
    const unavailableSave = await unavailable.store.saveProjects([{ id: 1 }], 0);
    assert.equal(unavailableSave.reason, 'write-error', 'Chỉ lỗi mạng thực sự mới được phép retry.');

    const revokedUser = makeUser({ email: 'revoked@dacvn.com.vn', provider: 'password' });
    revokedUser.getIdTokenResult = async () => {
        const error = new Error('Phiên đăng nhập đã bị thu hồi.');
        error.code = 'api/unauthenticated';
        throw error;
    };
    const revoked = createStore({
        user: revokedUser,
        member: workspaceMember(revokedUser, 'editor')
    });
    const revokedSave = await revoked.store.saveProjects([{ id: 1 }], 0);
    assert.equal(revokedSave.reason, 'write-rejected', 'Lỗi xác thực ở preflight phải fail closed.');

    const empty = createStore({ user: ownerUser, member: workspaceMember(ownerUser, 'owner'), projects: [] });
    const emptyLoad = await empty.store.loadProjects();
    assert.equal(emptyLoad.ok, true, 'Danh sách rỗng hợp lệ chỉ sau một lần đọc Firestore thành công');
    assert.deepEqual(emptyLoad.projects, []);

    const coreSource = fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'core.js'), 'utf8');
    assert(!coreSource.includes("localStorage.getItem(PROJECTS_STORAGE_KEY)"), 'Không được nạp cache chung cũ trên máy mới');
    assert(!coreSource.includes('localStorage.setItem(PROJECTS_STORAGE_KEY'), 'Không được lưu dữ liệu dự án dùng chung vào localStorage');
    assert(coreSource.includes('clearLegacyProjectCaches()'), 'Phải xóa cache dự án cũ khi khởi tạo và đổi phiên');
    assert(coreSource.includes('!canEditProjectWorkspace()'), 'Ghi Firestore phải bị chặn ở client khi không có quyền sửa');
    assert(coreSource.includes('saveProjectCommentState'), 'Core phải điều phối cập nhật Comment riêng');
    assert(
        coreSource.includes('async function saveProjectCommentState(projectId, stepId, itemIndex, comment, iterationId = null)'),
        'Core phải nhận iterationId khi điều phối Comment'
    );
    assert.match(
        coreSource,
        /saveProjectComment\(\s*projectId,\s*stepId,\s*itemIndex,\s*comment,\s*iterationId\s*\)/,
        'Core phải chuyển iterationId xuống Firebase sync thay vì làm mất ở lớp trung gian'
    );
    assert(coreSource.includes('if (isCloudSaveInFlight) {'), 'Snapshot của chính thao tác đang lưu phải được nhận diện');
    assert(coreSource.includes('deferredProjectsSnapshot'), 'Snapshot đến trong lúc lưu phải được trì hoãn thay vì khóa giao diện');

        // ==========================================
    // Standardized File Naming & Acronym Tests
    // ==========================================
    const testStore = createStore({ user: ownerUser, member: workspaceMember(ownerUser, 'owner') }).store;
    assert.equal(typeof testStore.buildStandardizedFileId, 'function', 'Phải export buildStandardizedFileId');
    assert.equal(typeof testStore.sanitizeToAbbreviatedSlug, 'function', 'Phải export sanitizeToAbbreviatedSlug');
    assert.equal(typeof testStore.formatCompactTimestamp, 'function', 'Phải export formatCompactTimestamp');

    const sampleDate = new Date(2026, 7, 26, 15, 45, 30); // 2026-08-26 15:45:30
    assert.match(testStore.formatCompactTimestamp(sampleDate), /^260826_154530(_\d{2})?$/, 'Định dạng timestamp phải là YYMMDD_HHmmss');

    // Test acronym replacement
    assert.equal(testStore.sanitizeToAbbreviatedSlug('Tổng mặt bằng 1/500'), 'TMB_1_500');
    assert.equal(testStore.sanitizeToAbbreviatedSlug('Quy hoạch tổng mặt bằng'), 'QH_TMB');
    assert.equal(testStore.sanitizeToAbbreviatedSlug('Giấy phép xây dựng - Giai đoạn 1'), 'GPXD_GD1');
    assert.equal(testStore.sanitizeToAbbreviatedSlug('Báo cáo nghiên cứu khả thi dự án'), 'BCNCKT_du_an');
    assert.equal(testStore.sanitizeToAbbreviatedSlug('Báo cáo đánh giá tác động môi trường'), 'DTM');
    assert.equal(testStore.sanitizeToAbbreviatedSlug('Thẩm duyệt phòng cháy và chữa cháy'), 'TD_PCCC');
    assert.equal(testStore.sanitizeToAbbreviatedSlug('Bản vẽ thiết kế cơ sở'), 'BV_TKCS');
    assert.equal(testStore.sanitizeToAbbreviatedSlug('Nghị định 15/2021/NĐ-CP'), 'ND_15_2021_ND_CP');

    // Test buildStandardizedFileId full file names (100% underscores, no hyphens)
    const logoFile = testStore.buildStandardizedFileId({
        prefix: 'logo',
        projectCode: 'D2503',
        shortName: 'FRT2',
        ext: 'png',
        date: sampleDate
    });
    assert.match(logoFile, /^logo_D2503_FRT2_260826_154530(_\d{2})?\.png$/);
    assert(!logoFile.includes('-'), 'Tên tệp không được chứa dấu gạch ngang');

    const renderFile = testStore.buildStandardizedFileId({
        prefix: 'render',
        projectCode: 'D2503',
        shortName: 'FRT2',
        ext: 'jpg',
        date: sampleDate
    });
    assert.match(renderFile, /^render_D2503_FRT2_260826_154530(_\d{2})?\.jpg$/);

    const gpxdInitial = testStore.buildStandardizedFileId({
        prefix: 'kq',
        projectCode: 'D2503',
        shortName: 'FRT2',
        stepId: '1',
        iterationId: 'initial',
        name: 'Giấy phép xây dựng Giai đoạn 1',
        ext: 'pdf',
        date: sampleDate
    });
    assert.match(gpxdInitial, /^kq_D2503_FRT2_b1_goc_GPXD_GD1_260826_154530(_\d{2})?\.pdf$/);

    const gpxdAmendment = testStore.buildStandardizedFileId({
        prefix: 'kq',
        projectCode: 'D2503',
        shortName: 'FRT2',
        stepId: '1',
        iterationId: 'amendment_1',
        name: 'Giấy phép xây dựng',
        ext: 'pdf',
        date: sampleDate
    });
    assert.match(gpxdAmendment, /^kq_D2503_FRT2_b1_dc1_GPXD_260826_154530(_\d{2})?\.pdf$/);

    const checkInFile = testStore.buildStandardizedFileId({
        prefix: 'chk',
        projectCode: 'D2503',
        shortName: 'FRT2',
        stepId: '1',
        name: 'Báo cáo nghiên cứu khả thi',
        ext: 'pdf',
        date: sampleDate
    });
    assert.match(checkInFile, /^chk_D2503_FRT2_b1_BCNCKT_260826_154530(_\d{2})?\.pdf$/);

    const docFile = testStore.buildStandardizedFileId({
        prefix: 'doc',
        projectCode: 'D2503',
        shortName: 'FRT2',
        stepId: '2',
        name: 'Bản vẽ quy hoạch tổng mặt bằng 1/500',
        ext: 'dwg',
        date: sampleDate
    });
    assert.match(docFile, /^doc_D2503_FRT2_b2_BV_QH_TMB_1_500_260826_154530(_\d{2})?\.dwg$/);

    const vbFile = testStore.buildStandardizedFileId({
        prefix: 'vb',
        name: '15/2021/NĐ-CP Nghị định quản lý xây dựng',
        ext: 'pdf',
        date: sampleDate
    });
    assert.match(vbFile, /^vb_15_2021_ND_CP_ND_quan_ly_xay_dung_260826_154530(_\d{2})?\.pdf$/);

    const bmFile = testStore.buildStandardizedFileId({
        prefix: 'bm',
        name: 'Mẫu 01 Tờ trình thẩm định thiết kế cơ sở',
        ext: 'docx',
        date: sampleDate
    });
    assert.match(bmFile, /^bm_Mau_01_To_trinh_TD_TKCS_260826_154530(_\d{2})?\.docx$/);

    const hsnlFile = testStore.buildStandardizedFileId({
        prefix: 'hsnl',
        projectCode: 'DINCO',
        name: 'Dinco EC Company Profile',
        ext: 'pdf',
        date: sampleDate
    });
    assert.match(hsnlFile, /^hsnl_DINCO_Dinco_EC_Company_Profile_260826_154530(_\d{2})?\.pdf$/);

    console.log('Firebase project sync tests passed.');
}

run().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
