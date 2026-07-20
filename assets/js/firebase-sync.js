(function () {
    const STATE_DOC_PATH = 'dlegal/app_state';
    const MEMBER_COLLECTION = 'dlegal_workspace_members';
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
        getCurrentUserId,
        subscribeProjects,
        stopProjectsSubscription
    };
})();
