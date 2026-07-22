(function () {
    const STATE_DOC_PATH = 'dlegal/app_state';
    const MEMBER_COLLECTION = 'dlegal_workspace_members';
    const WORK_ITEM_COLLECTION = 'dlegal_project_work_items';
    const ORGANIZATION_COLLECTION = 'dlegal_organizations';
    const DOCUMENT_PURPOSES = new Set(['input', 'final_result', 'other']);
    const DOCUMENT_DIRECTIONS = new Set(['none', 'incoming', 'outgoing']);
    const ORGANIZATION_TYPES = new Set([
        'partner', 'subcontractor', 'government', 'consultant', 'supplier', 'other'
    ]);
    const MAX_WORK_ITEM_FILE_BYTES = 50 * 1024 * 1024;
    const CLOUD_TIMEOUT_MS = 15000;
    const CLIENT_APP_NAME = 'dlegal-client';
    const ALLOWED_DOMAINS = new Set(['dacvn.com.vn', 'dinco.com.vn']);
    const ACTIVE_ROLES = new Set(['owner', 'admin', 'editor', 'viewer']);
    let app = null;
    let db = null;
    let auth = null;
    let currentAccessProfile = null;
    let projectsUnsubscribe = null;
    let accessMode = 'unknown';
    let syncStatus = 'idle';
    let lastErrorMessage = '';

    function getFirebase() {
        return window.firebase || null;
    }

    function publishStatus(status, mode = accessMode, error = '') {
        syncStatus = status;
        accessMode = mode;
        lastErrorMessage = error?.message || String(error || '');
        window.dispatchEvent(new CustomEvent('dlegal:cloud-status', {
            detail: { status: syncStatus, accessMode, error: lastErrorMessage }
        }));
    }

    function initStore() {
        const firebase = getFirebase();
        if (!firebase?.apps || !firebase.firestore || !firebase.auth) {
            publishStatus('unavailable', 'unavailable', 'Firebase chưa sẵn sàng.');
            return false;
        }

        const config = window.DLEGAL_FIREBASE_CONFIG;
        if (!config?.apiKey || !config?.projectId) {
            publishStatus('configuration-error', 'unavailable', 'Thiếu cấu hình Firebase hợp lệ.');
            return false;
        }

        try {
            app = app || firebase.apps.find(item => item.name === CLIENT_APP_NAME)
                || firebase.initializeApp(config, CLIENT_APP_NAME);
            db = db || app.firestore();
            auth = auth || app.auth();
            auth.useDeviceLanguage();
            if (syncStatus === 'idle') publishStatus('checking-auth', 'checking');
            return true;
        } catch (error) {
            publishStatus('initialization-error', 'unavailable', error);
            console.warn('Không thể khởi tạo Firebase cho DLegal.', error);
            return false;
        }
    }

    function normalizeEmail(value) {
        return String(value || '').trim().toLowerCase();
    }

    function isAllowedCompanyEmail(value) {
        const parts = normalizeEmail(value).split('@');
        return parts.length === 2 && Boolean(parts[0]) && ALLOWED_DOMAINS.has(parts[1]);
    }

    function emptyAccessProfile(reason, user = null) {
        return {
            user,
            member: null,
            role: '',
            status: '',
            canRead: false,
            canEdit: false,
            canAdmin: false,
            mfaRequired: false,
            mfaVerified: false,
            reason
        };
    }

    async function getAccessProfile(user = auth?.currentUser, forceRefresh = false) {
        if (!initStore()) return emptyAccessProfile('unavailable');
        if (!user || user.isAnonymous === true) {
            currentAccessProfile = null;
            return emptyAccessProfile('signed-out');
        }
        if (!forceRefresh && currentAccessProfile?.user?.uid === String(user.uid || '')) {
            return currentAccessProfile;
        }

        const tokenResult = await user.getIdTokenResult(forceRefresh);
        const claims = tokenResult?.claims || {};
        const uid = String(user.uid || '');
        const email = normalizeEmail(claims.email || user.email);
        const userInfo = {
            uid,
            email,
            displayName: String(user.displayName || ''),
            photoURL: String(user.photoURL || '')
        };
        if (!uid || !isAllowedCompanyEmail(email) || claims.email_verified !== true) {
            currentAccessProfile = emptyAccessProfile('invalid-email', userInfo);
            return currentAccessProfile;
        }

        const snapshot = await db.collection(MEMBER_COLLECTION).doc(uid).get();
        if (!snapshot.exists) {
            currentAccessProfile = emptyAccessProfile('not-allowlisted', userInfo);
            return currentAccessProfile;
        }

        const member = snapshot.data() || {};
        const role = String(member.role || '').toLowerCase();
        const status = String(member.status || '').toLowerCase();
        const memberEmail = normalizeEmail(member.normalizedEmail || member.email);
        const mfaRequired = false;
        const mfaVerified = claims.firebase?.sign_in_second_factor === 'totp';
        const identityMatches = member.uid === uid
            && memberEmail === email
            && member.emailVerified === true
            && isAllowedCompanyEmail(memberEmail);
        const active = status === 'active' && ACTIVE_ROLES.has(role) && identityMatches;
        const canRead = active;
        const canEdit = canRead && ['owner', 'admin', 'editor'].includes(role);
        const canAdmin = canRead && ['owner', 'admin'].includes(role);

        currentAccessProfile = {
            user: {
                ...userInfo,
                displayName: String(member.displayName || userInfo.displayName)
            },
            member: {
                uid,
                email: memberEmail,
                displayName: String(member.displayName || ''),
                role,
                status,
                mfaRequired,
                mfaEnrolled: member.mfaEnrolled === true
            },
            role,
            status,
            canRead,
            canEdit,
            canAdmin,
            mfaRequired,
            mfaVerified,
            reason: canRead ? 'authorized' : 'forbidden'
        };
        return currentAccessProfile;
    }

    function subscribeAuthState(onUser, onError) {
        if (!initStore()) {
            if (typeof onError === 'function') onError(new Error(lastErrorMessage || 'Firebase chưa sẵn sàng.'));
            return () => {};
        }
        return auth.onAuthStateChanged(
            user => {
                currentAccessProfile = null;
                publishStatus(user && user.isAnonymous !== true ? 'authenticated' : 'signed-out', user ? 'auth' : 'signed-out');
                if (typeof onUser === 'function') onUser(user?.isAnonymous === true ? null : user);
            },
            error => {
                publishStatus('auth-error', 'unavailable', error);
                if (typeof onError === 'function') onError(error);
            }
        );
    }

    async function signOutUser() {
        if (!initStore()) return;
        stopProjectsSubscription();
        currentAccessProfile = null;
        window.DLegalSessionSecurity?.clearSensitiveCaches?.();
        await auth.signOut();
        publishStatus('signed-out', 'signed-out');
    }

    async function ensureCloudAccess(requiredAccess = 'read') {
        if (!initStore()) return null;
        const profile = await getAccessProfile(auth.currentUser);
        const allowed = requiredAccess === 'write' ? profile.canEdit : profile.canRead;
        if (!allowed) {
            const signedOut = profile.reason === 'signed-out';
            publishStatus(signedOut ? 'auth-required' : 'forbidden', signedOut ? 'signed-out' : 'forbidden',
                signedOut
                    ? 'Cần đăng nhập để đồng bộ dữ liệu dự án.'
                    : 'Tài khoản chưa được cấp quyền truy cập workspace.');
            return null;
        }
        publishStatus('ready', profile.role || (requiredAccess === 'write' ? 'editor' : 'member'));
        return profile;
    }

    function getCurrentUserId() {
        if (!initStore() || auth.currentUser?.isAnonymous === true) return '';
        return String(auth.currentUser?.uid || '');
    }

    function cloneProjects(projects) {
        return JSON.parse(JSON.stringify(projects || []));
    }

    function withTimeout(promise, fallbackValue = null) {
        return Promise.race([
            promise,
            new Promise(resolve => window.setTimeout(() => resolve(fallbackValue), CLOUD_TIMEOUT_MS))
        ]);
    }

    async function loadProjects() {
        const profile = await ensureCloudAccess('read');
        if (!profile) {
            return { ok: false, exists: false, projects: [], reason: auth?.currentUser ? 'forbidden' : 'signed-out' };
        }

        try {
            const snapshot = await withTimeout(db.doc(STATE_DOC_PATH).get(), undefined);
            if (snapshot === undefined) {
                publishStatus('read-timeout', 'member', 'Hết thời gian chờ khi đọc dữ liệu dự án từ Firestore.');
                return { ok: false, exists: false, projects: [], reason: 'timeout' };
            }
            if (!snapshot.exists) {
                publishStatus('ready', profile.canEdit ? 'editor' : 'member');
                return { ok: true, exists: false, projects: [] };
            }

            const data = snapshot.data() || {};
            if (!Array.isArray(data.projects)) {
                publishStatus('invalid-data', 'member', 'Dữ liệu dự án trên Firestore không đúng định dạng mong đợi.');
                return { ok: false, exists: true, projects: [], reason: 'invalid-data' };
            }

            publishStatus('ready', profile.canEdit ? 'editor' : 'member');
            return {
                ok: true,
                exists: true,
                projects: cloneProjects(data.projects),
                revision: Number.isInteger(data.revision) ? data.revision : 0,
                metadata: data
            };
        } catch (error) {
            publishStatus('read-error', 'member', error);
            console.warn('Không thể tải dữ liệu dự án từ Firestore.', error);
            return { ok: false, exists: false, projects: [], reason: 'read-error', error };
        }
    }

    async function saveProjects(projects, expectedRevision = null) {
        const profile = await ensureCloudAccess('write');
        if (!profile) return { ok: false, reason: 'forbidden' };

        const firebase = getFirebase();
        const documentRef = db.doc(STATE_DOC_PATH);
        const projectSnapshot = cloneProjects(projects);

        try {
            const revision = await db.runTransaction(async transaction => {
                const snapshot = await transaction.get(documentRef);
                const serverRevision = snapshot.exists && Number.isInteger(snapshot.data()?.revision)
                    ? snapshot.data().revision
                    : 0;
                if (Number.isInteger(expectedRevision) && serverRevision !== expectedRevision) {
                    const conflict = new Error('Dữ liệu dự án đã được cập nhật trên thiết bị khác.');
                    conflict.code = 'dlegal/project-conflict';
                    throw conflict;
                }

                const nextRevision = serverRevision + 1;
                transaction.set(documentRef, {
                    schemaVersion: 1,
                    projects: projectSnapshot,
                    revision: nextRevision,
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                }, { merge: false });
                return nextRevision;
            });
            publishStatus('ready', 'editor');
            return { ok: true, revision };
        } catch (error) {
            if (error?.code === 'dlegal/project-conflict') {
                publishStatus('write-conflict', 'editor', error);
                return { ok: false, reason: 'conflict', error };
            }
            publishStatus('write-error', 'editor', error);
            console.warn('Không thể lưu dữ liệu dự án lên Firestore.', error);
            return { ok: false, reason: 'write-error', error };
        }
    }

    function boundedText(value, maxLength, { required = false } = {}) {
        const normalized = String(value || '').trim();
        if ((required && !normalized) || normalized.length > maxLength) {
            throw new Error(required
                ? `Thông tin bắt buộc không hợp lệ (tối đa ${maxLength} ký tự).`
                : `Thông tin không được vượt quá ${maxLength} ký tự.`);
        }
        return normalized;
    }

    function pathSegment(value, label = 'Mã định danh') {
        const normalized = boundedText(value, 360, { required: true });
        if (!/^[A-Za-z0-9._%~-]+$/.test(normalized)) {
            throw new Error(`${label} chứa ký tự không hợp lệ.`);
        }
        return normalized;
    }

    function storageProjectPathSegment(value) {
        const normalized = boundedText(value, 120, { required: true });
        if (/[\/\u0000-\u001F\u007F]/.test(normalized)) {
            throw new Error('Mã dự án chứa ký tự không hợp lệ cho đường dẫn tệp.');
        }
        return normalized;
    }

    function encodePathIdentity(value) {
        return encodeURIComponent(value).replace(/[!'()*]/g, char => (
            `%${char.charCodeAt(0).toString(16).toUpperCase()}`
        ));
    }

    function makeWorkItemId(projectId, stepId, itemKey) {
        const normalizedProjectId = boundedText(projectId, 120, { required: true });
        const normalizedStepId = Number(stepId);
        const normalizedItemKey = boundedText(itemKey, 120, { required: true });
        if (!Number.isInteger(normalizedStepId) || normalizedStepId < 1 || normalizedStepId > 1000) {
            throw new Error('Mã thủ tục không hợp lệ.');
        }
        return pathSegment(
            `${encodePathIdentity(normalizedProjectId)}__s${normalizedStepId}__${encodePathIdentity(normalizedItemKey)}`,
            'Mã đầu việc'
        );
    }

    function makeRecordId(prefix) {
        const safePrefix = String(prefix || 'record').replace(/[^a-z0-9_-]/gi, '').slice(0, 20) || 'record';
        const randomPart = window.crypto?.randomUUID?.().replace(/-/g, '')
            || `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 14)}`;
        return pathSegment(`${safePrefix}_${randomPart}`, 'Mã hồ sơ');
    }

    function workItemReference(workItemId) {
        return db.collection(WORK_ITEM_COLLECTION).doc(pathSegment(workItemId, 'Mã đầu việc'));
    }

    function assertExpectedRevision(expectedRevision, actualRevision, label = 'Đầu việc') {
        if (Number.isInteger(expectedRevision) && expectedRevision !== actualRevision) {
            const error = new Error(`${label} đã được cập nhật trên thiết bị khác.`);
            error.code = 'conflict';
            throw error;
        }
    }

    function normalizeFileDescriptors(files, { maximum = 10 } = {}) {
        if (!Array.isArray(files) || files.length > maximum) {
            throw new Error(`Mỗi lần cập nhật tối đa ${maximum} tệp.`);
        }
        return files.map(file => ({
            id: pathSegment(file?.id, 'Mã tệp'),
            name: boundedText(file?.name, 240, { required: true }),
            storagePath: boundedText(file?.storagePath, 900, { required: true }),
            contentType: boundedText(file?.contentType, 160, { required: true }),
            size: Number(file?.size),
            uploadedAt: boundedText(file?.uploadedAt, 40, { required: true }),
            uploaderUid: boundedText(file?.uploaderUid, 128, { required: true })
        })).map(file => {
            if (!Number.isInteger(file.size) || file.size < 1 || file.size > MAX_WORK_ITEM_FILE_BYTES) {
                throw new Error('Kích thước tệp đính kèm không hợp lệ.');
            }
            return file;
        });
    }

    function buildWorkItemEvent({
        id, workItem, type, actorUid, actorName, fromStatus = '', toStatus = '', assigneeUid = '',
        assigneeName = '', revisionId = '', revisionNo = 0, documentId = '', note = ''
    }) {
        const firebase = getFirebase();
        return {
            schemaVersion: 1,
            id,
            workItemId: workItem.id,
            projectId: workItem.projectId,
            type,
            actorUid,
            actorName: boundedText(actorName, 120, { required: true }),
            at: firebase.firestore.FieldValue.serverTimestamp(),
            fromStatus,
            toStatus,
            assigneeUid,
            assigneeName,
            revisionId,
            revisionNo,
            documentId,
            note: boundedText(note, 2000)
        };
    }

    function snapshotRows(snapshot) {
        return snapshot.docs.map(doc => ({ id: doc.id, ...(doc.data() || {}) }));
    }

    async function subscribeProjectWorkItems(projectId, onItems, onError) {
        const profile = await ensureCloudAccess('read');
        const normalizedProjectId = boundedText(projectId, 120, { required: true });
        if (!profile) return () => {};
        return db.collection(WORK_ITEM_COLLECTION)
            .where('projectId', '==', normalizedProjectId)
            .onSnapshot(snapshot => {
                const items = snapshotRows(snapshot).sort((left, right) =>
                    Number(left.stepId || 0) - Number(right.stepId || 0)
                    || String(left.itemKey || '').localeCompare(String(right.itemKey || ''), 'vi'));
                if (typeof onItems === 'function') onItems(items);
            }, error => {
                console.warn('Không thể đồng bộ đầu việc dự án.', error);
                if (typeof onError === 'function') onError(error);
            });
    }

    async function subscribeAllProjectWorkItems(onItems, onError) {
        const profile = await ensureCloudAccess('read');
        if (!profile) return () => {};
        return db.collection(WORK_ITEM_COLLECTION)
            .onSnapshot(snapshot => {
                const items = snapshotRows(snapshot).sort((left, right) =>
                    String(left.projectId || '').localeCompare(String(right.projectId || ''), 'vi')
                    || Number(left.stepId || 0) - Number(right.stepId || 0)
                    || String(left.itemKey || '').localeCompare(String(right.itemKey || ''), 'vi'));
                if (typeof onItems === 'function') onItems(items);
            }, error => {
                console.warn('Không thể đồng bộ toàn bộ đầu việc dự án.', error);
                if (typeof onError === 'function') onError(error);
            });
    }

    async function assignWorkItem(input = {}) {
        const profile = await ensureCloudAccess('write');
        if (!profile?.canAdmin) throw new Error('Chỉ Owner/Admin được giao đầu việc.');
        const firebase = getFirebase();
        const projectId = boundedText(input.projectId, 120, { required: true });
        const stepId = Number(input.stepId);
        const itemKey = boundedText(input.itemKey, 120, { required: true });
        const title = boundedText(input.title, 500, { required: true });
        const assigneeUid = boundedText(input.assigneeUid, 128);
        const assigneeName = boundedText(input.assigneeName, 120);
        const legacyAssigneeLabel = boundedText(input.legacyAssigneeLabel, 120);
        if (!Number.isInteger(stepId) || stepId < 1 || stepId > 1000) {
            throw new Error('Mã thủ tục không hợp lệ.');
        }
        if (Boolean(assigneeUid) !== Boolean(assigneeName)) {
            throw new Error('Người phụ trách phải có đủ UID và tên hiển thị.');
        }
        const workItemId = makeWorkItemId(projectId, stepId, itemKey);
        const ref = workItemReference(workItemId);
        const eventId = makeRecordId('evt');
        let nextStateRevision = 1;

        await db.runTransaction(async transaction => {
            const snapshot = await transaction.get(ref);
            const now = firebase.firestore.FieldValue.serverTimestamp();
            if (!snapshot.exists) {
                assertExpectedRevision(input.expectedStateRevision, 0);
                const workItem = {
                    schemaVersion: 1,
                    id: workItemId,
                    projectId,
                    stepId,
                    itemKey,
                    title,
                    assigneeUid,
                    assigneeName,
                    legacyAssigneeLabel,
                    legacyComment: boundedText(input.legacyComment, 2000),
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
                    createdAt: now,
                    createdBy: profile.user.uid,
                    updatedAt: now,
                    updatedBy: profile.user.uid,
                    lastEventId: eventId
                };
                transaction.set(ref, workItem, { merge: false });
                transaction.set(ref.collection('events').doc(eventId), buildWorkItemEvent({
                    id: eventId,
                    workItem,
                    type: 'assignment',
                    actorUid: profile.user.uid,
                    actorName: profile.member?.displayName || profile.user.displayName,
                    toStatus: workItem.status,
                    assigneeUid,
                    assigneeName,
                    note: legacyAssigneeLabel
                }), { merge: false });
                return;
            }

            const current = { id: snapshot.id, ...(snapshot.data() || {}) };
            assertExpectedRevision(input.expectedStateRevision, current.stateRevision);
            if (current.projectId !== projectId || Number(current.stepId) !== stepId || current.itemKey !== itemKey) {
                throw new Error('Định danh đầu việc không khớp dữ liệu hiện tại.');
            }
            nextStateRevision = Number(current.stateRevision || 0) + 1;
            const updated = {
                ...current,
                assigneeUid,
                assigneeName,
                legacyAssigneeLabel,
                legacyComment: current.legacyComment || '',
                stateRevision: nextStateRevision,
                updatedAt: now,
                updatedBy: profile.user.uid,
                lastEventId: eventId
            };
            transaction.set(ref, updated, { merge: false });
            transaction.set(ref.collection('events').doc(eventId), buildWorkItemEvent({
                id: eventId,
                workItem: { ...updated, id: workItemId },
                type: 'assignment',
                actorUid: profile.user.uid,
                actorName: profile.member?.displayName || profile.user.displayName,
                fromStatus: current.status,
                toStatus: current.status,
                assigneeUid,
                assigneeName,
                note: legacyAssigneeLabel
            }), { merge: false });
        });
        return { ok: true, workItemId, stateRevision: nextStateRevision };
    }

    function preferredContentType(file) {
        const extension = String(file?.name || '').split('.').pop().toLowerCase();
        const fallbackTypes = {
            dwg: 'application/octet-stream',
            dxf: 'application/octet-stream',
            zip: 'application/zip'
        };
        return String(file?.type || fallbackTypes[extension] || '').trim().toLowerCase();
    }

    function isAllowedWorkItemFile(file, contentType) {
        const extension = String(file?.name || '').split('.').pop().toLowerCase();
        const typesByExtension = {
            pdf: ['application/pdf'],
            doc: ['application/msword'],
            docx: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
            xls: ['application/vnd.ms-excel'],
            xlsx: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
            png: ['image/png'],
            jpg: ['image/jpeg'],
            jpeg: ['image/jpeg'],
            txt: ['text/plain'],
            zip: ['application/zip', 'application/x-zip-compressed'],
            dwg: ['application/octet-stream', 'application/acad', 'application/x-acad', 'application/autocad', 'application/dwg', 'image/vnd.dwg'],
            dxf: ['application/octet-stream', 'application/dxf', 'image/vnd.dxf']
        };
        return Boolean(typesByExtension[extension]?.includes(contentType));
    }

    async function uploadWorkItemFile(input = {}) {
        const profile = await ensureCloudAccess('write');
        if (!profile || !getFirebase()?.storage) throw new Error('Firebase Storage chưa sẵn sàng.');
        const projectId = storageProjectPathSegment(input.projectId);
        const workItemId = pathSegment(input.workItemId, 'Mã đầu việc');
        const recordType = String(input.recordType || '');
        const recordId = input.recordId
            ? pathSegment(input.recordId, 'Mã hồ sơ')
            : makeRecordId(recordType === 'revision' ? 'rev' : 'doc');
        const file = input.file;
        const contentType = preferredContentType(file);
        if (!file || !Number.isInteger(file.size) || file.size < 1 || file.size > MAX_WORK_ITEM_FILE_BYTES) {
            throw new Error('Tệp phải có dung lượng từ 1 byte đến 50 MB.');
        }
        if (!['revision', 'document'].includes(recordType) || !isAllowedWorkItemFile(file, contentType)) {
            throw new Error('Định dạng tệp không được hỗ trợ.');
        }
        const originalName = boundedText(file.name, 240, { required: true });
        const safeName = originalName.normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-zA-Z0-9._-]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 160) || 'tep-dinh-kem';
        const fileId = makeRecordId('file');
        const storagePath = `private/projects/${projectId}/work-items/${workItemId}/${recordType}/${recordId}/${fileId}`;
        await app.storage().ref(storagePath).put(file, {
            contentType,
            customMetadata: {
                projectId,
                workItemId,
                recordType,
                recordId,
                fileId,
                originalName,
                uploaderUid: profile.user.uid,
                classification: 'internal'
            }
        });
        return {
            id: fileId,
            recordId,
            name: originalName || safeName,
            storagePath,
            contentType,
            size: file.size,
            uploadedAt: new Date().toISOString(),
            uploaderUid: profile.user.uid
        };
    }

    async function discardWorkItemDraftFiles(files = []) {
        const profile = await ensureCloudAccess('write');
        if (!profile || !getFirebase()?.storage) throw new Error('Firebase Storage chưa sẵn sàng.');
        if (!Array.isArray(files) || files.length > 10) {
            throw new Error('Mỗi lần chỉ có thể dọn tối đa 10 tệp nháp.');
        }
        const paths = [...new Set(files.map(file => boundedText(file?.storagePath, 900, { required: true })))]
            .map(storagePath => {
                const segments = storagePath.split('/');
                const valid = segments.length === 8 && segments[0] === 'private' &&
                    segments[1] === 'projects' && segments[3] === 'work-items' &&
                    ['revision', 'document'].includes(segments[5]) &&
                    segments.every(segment => segment.length > 0);
                if (!valid) throw new Error('Đường dẫn tệp nháp đầu việc không hợp lệ.');
                return storagePath;
            });
        const results = await Promise.allSettled(paths.map(storagePath =>
            app.storage().ref(storagePath).delete()));
        const report = {
            ok: true,
            deletedPaths: [],
            missingPaths: [],
            rejected: []
        };
        results.forEach((result, index) => {
            const storagePath = paths[index];
            if (result.status === 'fulfilled') {
                report.deletedPaths.push(storagePath);
                return;
            }
            const code = String(result.reason?.code || 'storage/unknown');
            if (code === 'storage/object-not-found') {
                report.missingPaths.push(storagePath);
                return;
            }
            report.ok = false;
            report.rejected.push({
                storagePath,
                code,
                message: String(result.reason?.message || 'Không thể dọn tệp nháp.')
            });
        });
        return report;
    }

    async function checkInWorkItem(input = {}) {
        const profile = await ensureCloudAccess('write');
        if (!profile) throw new Error('Bạn không có quyền check-in đầu việc.');
        const firebase = getFirebase();
        const ref = workItemReference(input.workItemId);
        const revisionId = input.revisionId
            ? pathSegment(input.revisionId, 'Mã revision')
            : makeRecordId('rev');
        const eventId = makeRecordId('evt');
        const note = boundedText(input.note, 2000, { required: true });
        const files = normalizeFileDescriptors(input.files || []);
        let savedRevision;
        let nextStateRevision;

        await db.runTransaction(async transaction => {
            const snapshot = await transaction.get(ref);
            if (!snapshot.exists) throw new Error('Không tìm thấy đầu việc.');
            const current = { id: snapshot.id, ...(snapshot.data() || {}) };
            assertExpectedRevision(input.expectedStateRevision, current.stateRevision);
            if (!['not_started', 'in_progress', 'revision_required'].includes(current.status)) {
                throw new Error('Đầu việc đã hoàn thành; cần mở lại trước khi check-in revision mới.');
            }
            const revisionNo = Number(current.latestRevision || 0) + 1;
            nextStateRevision = Number(current.stateRevision || 0) + 1;
            const now = firebase.firestore.FieldValue.serverTimestamp();
            savedRevision = {
                schemaVersion: 1,
                id: revisionId,
                workItemId: current.id,
                projectId: current.projectId,
                revisionNo,
                note,
                files,
                createdAt: now,
                createdBy: profile.user.uid
            };
            transaction.set(ref.collection('revisions').doc(revisionId), savedRevision, { merge: false });
            transaction.update(ref, {
                status: 'completed',
                latestRevision: revisionNo,
                latestRevisionId: revisionId,
                stateRevision: nextStateRevision,
                completedAt: now,
                completedBy: profile.user.uid,
                reopenedAt: current.reopenedAt || null,
                reopenedBy: current.reopenedBy || '',
                reopenReason: current.reopenReason || '',
                updatedAt: now,
                updatedBy: profile.user.uid,
                lastEventId: eventId
            });
            transaction.set(ref.collection('events').doc(eventId), buildWorkItemEvent({
                id: eventId,
                workItem: current,
                type: 'checkin',
                actorUid: profile.user.uid,
                actorName: profile.member?.displayName || profile.user.displayName,
                fromStatus: current.status,
                toStatus: 'completed',
                assigneeUid: current.assigneeUid,
                assigneeName: current.assigneeName,
                revisionId,
                revisionNo,
                note
            }), { merge: false });
        });
        return {
            ok: true,
            workItemId: ref.id,
            revision: { ...savedRevision, createdAt: new Date().toISOString() },
            stateRevision: nextStateRevision
        };
    }

    async function reopenWorkItem(input = {}) {
        const profile = await ensureCloudAccess('write');
        if (!profile) throw new Error('Bạn không có quyền mở lại đầu việc.');
        const firebase = getFirebase();
        const ref = workItemReference(input.workItemId);
        const eventId = makeRecordId('evt');
        const reason = boundedText(input.reason, 2000, { required: true });
        const sourceDocumentId = boundedText(input.sourceDocumentId, 360);
        let nextStateRevision;
        await db.runTransaction(async transaction => {
            const snapshot = await transaction.get(ref);
            if (!snapshot.exists) throw new Error('Không tìm thấy đầu việc.');
            const current = { id: snapshot.id, ...(snapshot.data() || {}) };
            assertExpectedRevision(input.expectedStateRevision, current.stateRevision);
            if (current.status !== 'completed') {
                throw new Error('Chỉ đầu việc đã hoàn thành mới có thể được mở lại.');
            }
            nextStateRevision = Number(current.stateRevision || 0) + 1;
            const now = firebase.firestore.FieldValue.serverTimestamp();
            transaction.update(ref, {
                status: 'revision_required',
                stateRevision: nextStateRevision,
                completedAt: null,
                completedBy: '',
                reopenedAt: now,
                reopenedBy: profile.user.uid,
                reopenReason: reason,
                updatedAt: now,
                updatedBy: profile.user.uid,
                lastEventId: eventId
            });
            transaction.set(ref.collection('events').doc(eventId), buildWorkItemEvent({
                id: eventId,
                workItem: current,
                type: 'reopen',
                actorUid: profile.user.uid,
                actorName: profile.member?.displayName || profile.user.displayName,
                fromStatus: current.status,
                toStatus: 'revision_required',
                assigneeUid: current.assigneeUid,
                assigneeName: current.assigneeName,
                documentId: sourceDocumentId,
                note: reason
            }), { merge: false });
        });
        return { ok: true, workItemId: ref.id, stateRevision: nextStateRevision };
    }

    function normalizeWorkItemDocument(input, actorUid, workItem, documentId) {
        const document = input && typeof input === 'object' ? input : {};
        const purpose = String(document.purpose || 'other');
        const direction = String(document.direction || 'none');
        if (!DOCUMENT_PURPOSES.has(purpose) || !DOCUMENT_DIRECTIONS.has(direction)) {
            throw new Error('Loại hồ sơ hoặc hướng văn bản không hợp lệ.');
        }
        const files = normalizeFileDescriptors(document.files || []);
        if (!files.length) throw new Error('Văn bản hoặc hồ sơ phải có ít nhất một tệp.');
        return {
            schemaVersion: 1,
            id: documentId,
            workItemId: workItem.id,
            projectId: workItem.projectId,
            purpose,
            direction,
            number: boundedText(document.number, 120),
            issueDate: boundedText(document.issueDate, 10),
            receivedDate: boundedText(document.receivedDate, 10),
            subject: boundedText(document.subject, 500, { required: true }),
            counterpartyOrganizationId: boundedText(document.counterpartyOrganizationId, 360),
            counterpartyName: boundedText(document.counterpartyName, 300),
            repliesToDocumentId: boundedText(document.repliesToDocumentId, 360),
            relatedRevisionId: boundedText(document.relatedRevisionId, 360),
            note: boundedText(document.note, 2000),
            files,
            createdAt: getFirebase().firestore.FieldValue.serverTimestamp(),
            createdBy: actorUid
        };
    }

    async function saveWorkItemDocument(input = {}) {
        const profile = await ensureCloudAccess('write');
        if (!profile) throw new Error('Bạn không có quyền cập nhật hồ sơ đầu việc.');
        const firebase = getFirebase();
        const ref = workItemReference(input.workItemId);
        const documentId = input.document?.id
            ? pathSegment(input.document.id, 'Mã văn bản')
            : makeRecordId('doc');
        const eventId = makeRecordId('evt');
        const reopenForRevision = input.reopenForRevision === true;
        let savedDocument;
        let nextStateRevision;
        await db.runTransaction(async transaction => {
            const snapshot = await transaction.get(ref);
            if (!snapshot.exists) throw new Error('Không tìm thấy đầu việc.');
            const current = { id: snapshot.id, ...(snapshot.data() || {}) };
            assertExpectedRevision(input.expectedStateRevision, current.stateRevision);
            if (reopenForRevision && current.status !== 'completed') {
                throw new Error('Chỉ có thể mở lại đầu việc đã hoàn thành từ văn bản đến.');
            }
            savedDocument = normalizeWorkItemDocument(input.document, profile.user.uid, current, documentId);
            nextStateRevision = Number(current.stateRevision || 0) + 1;
            const now = firebase.firestore.FieldValue.serverTimestamp();
            transaction.set(ref.collection('documents').doc(documentId), savedDocument, { merge: false });
            const update = {
                stateRevision: nextStateRevision,
                updatedAt: now,
                updatedBy: profile.user.uid,
                lastEventId: eventId
            };
            if (reopenForRevision) {
                update.status = 'revision_required';
                update.completedAt = null;
                update.completedBy = '';
                update.reopenedAt = now;
                update.reopenedBy = profile.user.uid;
                update.reopenReason = savedDocument.note || savedDocument.subject;
            }
            transaction.update(ref, update);
            transaction.set(ref.collection('events').doc(eventId), buildWorkItemEvent({
                id: eventId,
                workItem: current,
                type: 'document',
                actorUid: profile.user.uid,
                actorName: profile.member?.displayName || profile.user.displayName,
                fromStatus: current.status,
                toStatus: reopenForRevision ? 'revision_required' : current.status,
                assigneeUid: current.assigneeUid,
                assigneeName: current.assigneeName,
                documentId,
                note: savedDocument.note || savedDocument.subject
            }), { merge: false });
        });
        return {
            ok: true,
            workItemId: ref.id,
            document: { ...savedDocument, createdAt: new Date().toISOString() },
            stateRevision: nextStateRevision
        };
    }

    async function loadWorkItemHistory(workItemId) {
        if (!await ensureCloudAccess('read')) {
            return { workItem: null, revisions: [], documents: [], events: [] };
        }
        const ref = workItemReference(workItemId);
        const [workItem, revisions, documents, events] = await Promise.all([
            ref.get(),
            ref.collection('revisions').orderBy('createdAt', 'desc').get(),
            ref.collection('documents').orderBy('createdAt', 'desc').get(),
            ref.collection('events').orderBy('at', 'desc').get()
        ]);
        return {
            workItem: workItem.exists ? { id: workItem.id, ...(workItem.data() || {}) } : null,
            revisions: snapshotRows(revisions),
            documents: snapshotRows(documents),
            events: snapshotRows(events)
        };
    }

    async function getWorkItemFileUrl(storagePath) {
        if (!await ensureCloudAccess('read') || !getFirebase()?.storage) return '';
        const normalizedPath = boundedText(storagePath, 900, { required: true });
        if (!normalizedPath.startsWith('private/projects/') || !normalizedPath.includes('/work-items/')) {
            throw new Error('Đường dẫn tệp đầu việc không hợp lệ.');
        }
        return app.storage().ref(normalizedPath).getDownloadURL();
    }

    async function listAssignableMembers() {
        const profile = await ensureCloudAccess('read');
        if (!profile?.canAdmin) throw new Error('Chỉ Owner/Admin được xem danh sách giao việc.');
        if (!window.DLegalAuthClient?.call) throw new Error('Dịch vụ quản trị người dùng chưa sẵn sàng.');
        const result = await window.DLegalAuthClient.call('listAssignableMembers', {});
        return Array.isArray(result?.members) ? result.members : [];
    }

    function normalizeStringList(values, maximum, itemLength) {
        if (!Array.isArray(values) || values.length > maximum) {
            throw new Error(`Danh sách chỉ được có tối đa ${maximum} mục.`);
        }
        return [...new Set(values.map(value => boundedText(value, itemLength)).filter(Boolean))];
    }

    function normalizeOrganizationContacts(values) {
        if (!Array.isArray(values) || values.length > 10) {
            throw new Error('Mỗi tổ chức có tối đa 10 người liên hệ.');
        }
        let primaryCount = 0;
        const contacts = values.map(contact => {
            const normalized = {
                id: contact?.id ? pathSegment(contact.id, 'Mã liên hệ') : makeRecordId('contact'),
                name: boundedText(contact?.name, 120, { required: true }),
                title: boundedText(contact?.title, 120),
                phone: boundedText(contact?.phone, 40),
                email: boundedText(contact?.email, 254).toLowerCase(),
                isPrimary: contact?.isPrimary === true
            };
            if (normalized.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(normalized.email)) {
                throw new Error('Email người liên hệ không hợp lệ.');
            }
            if (normalized.isPrimary) primaryCount += 1;
            return normalized;
        });
        if (contacts.length > 0 && primaryCount !== 1) {
            throw new Error('Tổ chức phải có đúng một người liên hệ chính.');
        }
        if (new Set(contacts.map(contact => contact.id)).size !== contacts.length) {
            throw new Error('Mã người liên hệ không được trùng nhau.');
        }
        return contacts;
    }

    function normalizeOrganizationInput(input, id, actorUid, current = null) {
        const type = String(input.type || 'other');
        if (!ORGANIZATION_TYPES.has(type)) throw new Error('Loại tổ chức không hợp lệ.');
        const firebase = getFirebase();
        const now = firebase.firestore.FieldValue.serverTimestamp();
        const contacts = normalizeOrganizationContacts(input.contacts || []);
        return {
            schemaVersion: 1,
            id,
            name: boundedText(input.name, 300, { required: true }),
            shortName: boundedText(input.shortName, 120),
            type,
            status: current?.status || 'active',
            taxCode: boundedText(input.taxCode, 40),
            province: boundedText(input.province, 120),
            address: boundedText(input.address, 500),
            website: boundedText(input.website, 500),
            specialties: normalizeStringList(input.specialties || [], 20, 120),
            projectIds: normalizeStringList(input.projectIds || [], 20, 120),
            contacts,
            primaryContactId: contacts.find(contact => contact.isPrimary)?.id || '',
            notes: boundedText(input.notes, 4000),
            revision: Number(current?.revision || 0) + 1,
            snapshotId: `r${String(Number(current?.revision || 0) + 1).padStart(6, '0')}`,
            archivedAt: current?.archivedAt || null,
            archivedBy: current?.archivedBy || '',
            archiveReason: current?.archiveReason || '',
            createdAt: current?.createdAt || now,
            createdBy: current?.createdBy || actorUid,
            updatedAt: now,
            updatedBy: actorUid
        };
    }

    function organizationSnapshot(organization, operation, actorUid, operationReason = '') {
        const {
            createdAt: _createdAt,
            updatedAt: _updatedAt,
            archivedAt: _archivedAt,
            ...snapshotData
        } = organization;
        return {
            schemaVersion: 1,
            id: organization.snapshotId,
            organizationId: organization.id,
            revision: organization.revision,
            operation,
            operationReason: boundedText(operationReason, 1000),
            snapshotAt: getFirebase().firestore.FieldValue.serverTimestamp(),
            snapshotBy: actorUid,
            data: snapshotData
        };
    }

    async function subscribeOrganizations(onItems, onError) {
        if (!await ensureCloudAccess('read')) return () => {};
        return db.collection(ORGANIZATION_COLLECTION).onSnapshot(snapshot => {
            const organizations = snapshotRows(snapshot)
                .map(item => ({ ...item, archived: item.status === 'archived', stateRevision: item.revision }))
                .sort((left, right) => String(left.name || '').localeCompare(String(right.name || ''), 'vi'));
            if (typeof onItems === 'function') onItems(organizations);
        }, error => {
            console.warn('Không thể đồng bộ danh bạ tổ chức.', error);
            if (typeof onError === 'function') onError(error);
        });
    }

    async function saveOrganization(input = {}) {
        const profile = await ensureCloudAccess('write');
        if (!profile) throw new Error('Bạn không có quyền cập nhật danh bạ.');
        const organizationId = input.id
            ? pathSegment(input.id, 'Mã tổ chức')
            : makeRecordId('org');
        const ref = db.collection(ORGANIZATION_COLLECTION).doc(organizationId);
        let saved;
        await db.runTransaction(async transaction => {
            const snapshot = await transaction.get(ref);
            const current = snapshot.exists ? { id: snapshot.id, ...(snapshot.data() || {}) } : null;
            assertExpectedRevision(input.expectedRevision, current?.revision || 0, 'Tổ chức');
            if (current?.status === 'archived') {
                throw new Error('Hãy khôi phục tổ chức trước khi chỉnh sửa.');
            }
            saved = normalizeOrganizationInput(input, organizationId, profile.user.uid, current);
            transaction.set(ref, saved, { merge: false });
            transaction.set(
                ref.collection('snapshots').doc(saved.snapshotId),
                organizationSnapshot(saved, current ? 'update' : 'create', profile.user.uid),
                { merge: false }
            );
        });
        return { ...saved, archived: false, stateRevision: saved.revision };
    }

    async function archiveOrganization(idOrInput, archived = true, expectedRevision = null, reason = '') {
        const input = idOrInput && typeof idOrInput === 'object'
            ? idOrInput
            : { id: idOrInput, archived, expectedRevision, reason };
        const profile = await ensureCloudAccess('write');
        if (!profile?.canAdmin) throw new Error('Chỉ Owner/Admin được lưu trữ hoặc khôi phục tổ chức.');
        const organizationId = pathSegment(input.id, 'Mã tổ chức');
        const shouldArchive = input.archived !== false;
        const archiveReason = boundedText(input.reason, 1000);
        if (!archiveReason) {
            throw new Error(shouldArchive
                ? 'Cần nhập lý do lưu trữ tổ chức.'
                : 'Cần nhập lý do khôi phục tổ chức.');
        }
        const ref = db.collection(ORGANIZATION_COLLECTION).doc(organizationId);
        let saved;
        await db.runTransaction(async transaction => {
            const snapshot = await transaction.get(ref);
            if (!snapshot.exists) throw new Error('Không tìm thấy tổ chức.');
            const current = { id: snapshot.id, ...(snapshot.data() || {}) };
            assertExpectedRevision(input.expectedRevision, current.revision, 'Tổ chức');
            const nextRevision = Number(current.revision || 0) + 1;
            const now = getFirebase().firestore.FieldValue.serverTimestamp();
            saved = {
                ...current,
                status: shouldArchive ? 'archived' : 'active',
                revision: nextRevision,
                snapshotId: `r${String(nextRevision).padStart(6, '0')}`,
                archivedAt: shouldArchive ? now : null,
                archivedBy: shouldArchive ? profile.user.uid : '',
                archiveReason: shouldArchive ? archiveReason : '',
                updatedAt: now,
                updatedBy: profile.user.uid
            };
            delete saved.archived;
            delete saved.stateRevision;
            transaction.set(ref, saved, { merge: false });
            transaction.set(
                ref.collection('snapshots').doc(saved.snapshotId),
                organizationSnapshot(
                    saved,
                    shouldArchive ? 'archive' : 'restore',
                    profile.user.uid,
                    archiveReason
                ),
                { merge: false }
            );
        });
        return { ...saved, archived: shouldArchive, stateRevision: saved.revision };
    }

    async function uploadProjectRendering(projectId, file) {
        const profile = await ensureCloudAccess('write');
        const normalizedProjectId = String(projectId || '').trim();
        if (!profile || !normalizedProjectId || !file) {
            throw new Error('Không đủ thông tin để tải ảnh phối cảnh.');
        }
        if (!['image/png', 'image/jpeg'].includes(file.type) || file.size <= 0 || file.size > 10 * 1024 * 1024) {
            throw new Error('Ảnh phối cảnh phải là PNG/JPEG và không vượt quá 10 MB.');
        }
        if (!getFirebase()?.storage) {
            throw new Error('Firebase Storage chưa sẵn sàng.');
        }

        const safeName = String(file.name || 'phoi-canh')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-zA-Z0-9._-]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 160) || 'phoi-canh';
        const fileId = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}-${safeName}`;
        const storagePath = `private/projects/${normalizedProjectId}/${fileId}`;
        const ref = app.storage().ref(storagePath);
        await ref.put(file, {
            contentType: file.type,
            customMetadata: {
                projectId: normalizedProjectId,
                originalName: String(file.name || safeName).slice(0, 240),
                uploaderUid: auth.currentUser?.uid || '',
                classification: 'internal'
            }
        });
        return {
            name: String(file.name || safeName).slice(0, 240),
            storagePath,
            contentType: file.type,
            uploadedAt: new Date().toISOString()
        };
    }

    async function getProjectRenderingUrl(storagePath) {
        if (!await ensureCloudAccess('read') || !storagePath || !getFirebase()?.storage) return '';
        try {
            return await app.storage().ref(String(storagePath)).getDownloadURL();
        } catch (error) {
            console.warn('Không thể tải ảnh phối cảnh dự án.', error);
            return '';
        }
    }

    async function saveScheduleBaseline(projectId, baseline) {
        if (!await ensureCloudAccess('write') || !projectId || !baseline?.id) return false;
        const firebase = getFirebase();
        try {
            await db.collection('dlegal_schedule_baselines').doc(String(baseline.id)).set({
                schemaVersion: 1,
                projectId: String(projectId),
                baseline: JSON.parse(JSON.stringify(baseline)),
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                createdBy: auth.currentUser?.uid || ''
            }, { merge: false });
            return true;
        } catch (error) {
            console.warn('Không thể lưu baseline lịch lên Firestore.', error);
            return false;
        }
    }

    async function loadScheduleBaselines(projectId) {
        if (!await ensureCloudAccess('read') || !projectId) return [];
        try {
            const snapshot = await withTimeout(
                db.collection('dlegal_schedule_baselines').where('projectId', '==', String(projectId)).get(),
                null
            );
            return snapshot ? snapshot.docs.map(doc => doc.data()?.baseline).filter(Boolean) : [];
        } catch (error) {
            console.warn('Không thể tải baseline lịch từ Firestore.', error);
            return [];
        }
    }

    async function saveSchedulePlan(projectId, plan) {
        if (!await ensureCloudAccess('write') || !projectId || !plan?.id || !Number.isInteger(plan.version)) return false;
        const firebase = getFirebase();
        try {
            await db.collection('dlegal_schedule_plans').doc(String(plan.id)).set({
                schemaVersion: 1,
                projectId: String(projectId),
                version: plan.version,
                plan: JSON.parse(JSON.stringify(plan)),
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                createdBy: auth.currentUser?.uid || ''
            }, { merge: false });
            return true;
        } catch (error) {
            console.warn('Không thể lưu phiên bản kế hoạch lên Firestore.', error);
            return false;
        }
    }

    async function loadSchedulePlans(projectId) {
        if (!await ensureCloudAccess('read') || !projectId) return [];
        try {
            const snapshot = await withTimeout(
                db.collection('dlegal_schedule_plans').where('projectId', '==', String(projectId)).get(),
                null
            );
            return snapshot
                ? snapshot.docs.map(doc => doc.data()?.plan).filter(Boolean).sort((a, b) => a.version - b.version)
                : [];
        } catch (error) {
            console.warn('Không thể tải phiên bản kế hoạch từ Firestore.', error);
            return [];
        }
    }

    function redactQualityQuestion(value) {
        return String(value || '').replace(/(?:api[_ -]?key|token|password)\s*[:=]\s*\S+/gi, '[REDACTED]').slice(0, 2000);
    }

    async function writeBotQualityLog(entry) {
        if (!await ensureCloudAccess('read')) return false;
        const firebase = getFirebase();
        const data = entry && typeof entry === 'object' ? entry : {};
        try {
            await db.collection('dlegal_bot_quality_logs').add({
                schemaVersion: 1,
                question: redactQualityQuestion(data.question),
                projectId: String(data.projectId || '').slice(0, 120),
                sourceIds: Array.isArray(data.sourceIds) ? data.sourceIds.map(String).slice(0, 12) : [],
                evidenceStatus: data.evidenceStatus === 'sufficient' ? 'sufficient' : 'insufficient',
                userFeedback: String(data.userFeedback || '').slice(0, 1000),
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                expiresAt: firebase.firestore.Timestamp.fromMillis(Date.now() + 180 * 24 * 60 * 60 * 1000)
            });
            return true;
        } catch (error) {
            console.warn('Không thể ghi nhật ký chất lượng BOT.', error);
            return false;
        }
    }

    function stopProjectsSubscription() {
        if (typeof projectsUnsubscribe === 'function') projectsUnsubscribe();
        projectsUnsubscribe = null;
    }

    async function subscribeProjects(onProjects, onError) {
        const profile = await ensureCloudAccess('read');
        if (!profile) return () => {};
        stopProjectsSubscription();

        projectsUnsubscribe = db.doc(STATE_DOC_PATH).onSnapshot(snapshot => {
            if (!snapshot.exists) {
                if (typeof onProjects === 'function') onProjects([], { exists: false });
                return;
            }
            const data = snapshot.data() || {};
            if (Array.isArray(data.projects)) {
                publishStatus('ready', profile.canEdit ? 'editor' : 'member');
                if (typeof onProjects === 'function') onProjects(cloneProjects(data.projects), data);
                return;
            }
            const error = new Error('Dữ liệu dự án trên Firestore không đúng định dạng mong đợi.');
            publishStatus('invalid-data', 'member', error);
            if (typeof onError === 'function') onError(error);
        }, error => {
            publishStatus('subscription-error', 'member', error);
            console.warn('Không thể đồng bộ dữ liệu dự án từ Firestore.', error);
            if (typeof onError === 'function') onError(error);
        });

        return projectsUnsubscribe;
    }

    window.dLegalCloudStore = {
        isEnabled: initStore,
        getAccessMode: () => accessMode,
        getSyncStatus: () => syncStatus,
        getLastError: () => lastErrorMessage,
        getAccessProfile,
        subscribeAuthState,
        signOut: signOutUser,
        loadProjects,
        saveProjects,
        uploadProjectRendering,
        getProjectRenderingUrl,
        saveScheduleBaseline,
        loadScheduleBaselines,
        saveSchedulePlan,
        loadSchedulePlans,
        writeBotQualityLog,
        makeWorkItemId,
        subscribeProjectWorkItems,
        subscribeAllProjectWorkItems,
        assignWorkItem,
        uploadWorkItemFile,
        discardWorkItemDraftFiles,
        checkInWorkItem,
        reopenWorkItem,
        saveWorkItemDocument,
        loadWorkItemHistory,
        getWorkItemFileUrl,
        listAssignableMembers,
        subscribeOrganizations,
        saveOrganization,
        archiveOrganization,
        getCurrentUserId,
        subscribeProjects,
        stopProjectsSubscription
    };
})();
