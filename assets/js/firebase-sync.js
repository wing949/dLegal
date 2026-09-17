(function () {
    const STATE_DOC_PATH = 'dlegal/app_state';
    const PROJECT_DATA_COLLECTION = 'dlegal_projects';
    const MEMBER_COLLECTION = 'dlegal_workspace_members';
    const WORK_ITEM_COLLECTION = 'dlegal_project_work_items';
    const PROJECT_SCHEDULE_COLLECTION = 'dlegal_project_schedules';
    const ORGANIZATION_COLLECTION = 'dlegal_organizations';
    const SHARED_RESOURCE_COLLECTION = 'dlegal_shared_resources';
    const ROLE_POLICY_COLLECTION = 'dlegal_role_policies';
    const ACCESS_PERMISSIONS = Object.freeze({
        WORKSPACE_ACCESS: 'workspace.access',
        PROJECT_CREATE: 'project.create',
        PROJECT_UPDATE: 'project.update',
        PROJECT_DELETE: 'project.delete',
        PROJECT_HISTORY_VIEW: 'project.history.view',
        LIBRARY_UPLOAD: 'library.upload',
        LIBRARY_DELETE: 'library.delete',
        INTERNAL_DATA_UPLOAD: 'internal_data.upload',
        ORGANIZATION_CREATE: 'organization.create',
        ORGANIZATION_UPDATE: 'organization.update',
        ORGANIZATION_ARCHIVE: 'organization.archive',
        WORK_ITEM_ASSIGN: 'work_item.assign',
        WORK_ITEM_CHECK_IN: 'work_item.check_in',
        WORK_ITEM_CHECK_IN_ANY: 'work_item.check_in_any',
        SCHEDULE_MANAGE: 'schedule.manage',
        SCHEDULE_TEMPLATE_MANAGE: 'schedule.template.manage',
        MEMBER_MANAGE: 'member.manage',
        MASTER_DATA_MANAGE: 'master_data.manage',
        ROADMAP_MANAGE: 'roadmap.manage',
        NOTIFICATION_MANAGE: 'notification.manage',
        AI_GOVERNANCE_MANAGE: 'ai.governance.manage',
        ORG_STRUCTURE_MANAGE: 'organization.structure.manage',
        PROJECT_ACCESS_MANAGE: 'project.access.manage',
        AUDIT_VIEW: 'audit.view',
        ANALYTICS_VIEW: 'analytics.view',
        ROLE_POLICY_MANAGE: 'role_policy.manage'
    });
    const ALL_PERMISSION_IDS = Object.freeze(Object.values(ACCESS_PERMISSIONS));
    const DEFAULT_ROLE_PERMISSIONS = Object.freeze({
        owner: ALL_PERMISSION_IDS,
        admin: ALL_PERMISSION_IDS.filter(permission => permission !== ACCESS_PERMISSIONS.ROLE_POLICY_MANAGE),
        editor: [
            ACCESS_PERMISSIONS.WORKSPACE_ACCESS,
            ACCESS_PERMISSIONS.PROJECT_CREATE,
            ACCESS_PERMISSIONS.PROJECT_UPDATE,
            ACCESS_PERMISSIONS.LIBRARY_UPLOAD,
            ACCESS_PERMISSIONS.ORGANIZATION_CREATE,
            ACCESS_PERMISSIONS.ORGANIZATION_UPDATE,
            ACCESS_PERMISSIONS.WORK_ITEM_CHECK_IN
        ],
        moderator: [
            ACCESS_PERMISSIONS.WORKSPACE_ACCESS,
            ACCESS_PERMISSIONS.PROJECT_CREATE,
            ACCESS_PERMISSIONS.PROJECT_UPDATE,
            ACCESS_PERMISSIONS.LIBRARY_UPLOAD,
            ACCESS_PERMISSIONS.ORGANIZATION_CREATE,
            ACCESS_PERMISSIONS.ORGANIZATION_UPDATE,
            ACCESS_PERMISSIONS.WORK_ITEM_CHECK_IN,
            ACCESS_PERMISSIONS.WORK_ITEM_CHECK_IN_ANY
        ],
        viewer: [ACCESS_PERMISSIONS.WORKSPACE_ACCESS]
    });
    const MAX_WORK_ITEM_FILE_BYTES = 50 * 1024 * 1024;
    const MAX_ORGANIZATION_ATTACHMENT_FILES = 10;
    const SHARED_RESOURCE_SCOPES = Object.freeze(['library', 'internal']);
    // Giữ nguyên giá trị wire cũ trong giai đoạn rollout; UI diễn giải thành
    // “Check-in nhanh” để client cũ và Rules cũ/mới đều tương thích.
    const QUICK_CHECK_IN_NOTE = 'Hoàn thành nhanh, không có nội dung hoặc tệp thay đổi.';
    const CLOUD_TIMEOUT_MS = 15000;
    const AUTH_CLIENT_READY_TIMEOUT_MS = 5000;
    const CLIENT_APP_NAME = 'dlegal-client';
    const ALLOWED_DOMAINS = new Set(['dacvn.com.vn', 'dinco.com.vn']);
    const ACTIVE_ROLES = new Set(['owner', 'admin', 'moderator', 'editor', 'viewer']);

    // Schema v2 rollout is opt-in.  Keeping the flag server/deployment scoped
    // lets us dual-read a small cohort without changing the existing UI flow.
    function isProjectDataSplitEnabled() {
        const value = String(window.DLEGAL_PROJECT_DATA_SPLIT || '').trim().toLowerCase();
        return ['1', 'true', 'enabled', 'v2', 'dual-read', 'dual-write'].includes(value);
    }

    function isProjectArchivedRecord(project) {
        const lifecycleStatus = String(project?.lifecycleStatus || '').trim().toLowerCase();
        if (lifecycleStatus === 'archived') return true;
        if (lifecycleStatus === 'active') return false;
        return project?.archived === true;
    }
    const MEMBER_RECORD_KEYS = Object.freeze([
        'schemaVersion', 'uid', 'email', 'normalizedEmail', 'displayName',
        'role', 'status', 'emailVerified', 'mfaRequired', 'mfaEnrolled',
        'createdAt', 'createdBy', 'updatedAt', 'updatedBy', 'activatedAt',
        'lastSignInAt'
    ]);
    let app = null;
    let db = null;
    let auth = null;
    let currentAccessProfile = null;
    let currentAccessProfilePromise = null;
    let currentAccessProfilePromiseUid = '';
    let currentAccessProfilePromiseForceRefresh = false;
    let currentAccessProfileGeneration = 0;
    let projectsUnsubscribe = null;
    let accessMode = 'unknown';
    let syncStatus = 'idle';
    let lastErrorMessage = '';
    const projectResultCache = new Map();
    const projectResultInflight = new Map();
    const projectMediaUrlCache = new Map();
    const projectMediaUrlInflight = new Map();
    const projectMediaErrors = new Map();
    let projectMediaCacheGeneration = 0;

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

    function isTimestampLike(value) {
        return Boolean(value && typeof value.toDate === 'function');
    }

    function isCanonicalWorkspaceMemberRecord(data, uid) {
        if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
        const keys = Object.keys(data);
        if (keys.length !== MEMBER_RECORD_KEYS.length || MEMBER_RECORD_KEYS.some(key => !keys.includes(key))) {
            return false;
        }
        const email = normalizeEmail(data.email);
        return data.schemaVersion === 1 && data.uid === uid && uid.length >= 1 && uid.length <= 128 &&
            data.email === email && data.normalizedEmail === email && isAllowedCompanyEmail(email) &&
            typeof data.displayName === 'string' && data.displayName.length >= 1 &&
            data.displayName.length <= 120 && data.displayName.trim() === data.displayName &&
            ACTIVE_ROLES.has(data.role) && ['pending', 'active', 'suspended'].includes(data.status) &&
            typeof data.emailVerified === 'boolean' && typeof data.mfaRequired === 'boolean' &&
            typeof data.mfaEnrolled === 'boolean' && isTimestampLike(data.createdAt) &&
            isTimestampLike(data.updatedAt) && typeof data.createdBy === 'string' &&
            data.createdBy.length >= 1 && data.createdBy.length <= 128 &&
            typeof data.updatedBy === 'string' && data.updatedBy.length >= 1 &&
            data.updatedBy.length <= 128 && (data.activatedAt === null || isTimestampLike(data.activatedAt)) &&
            (data.lastSignInAt === null || isTimestampLike(data.lastSignInAt));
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
            permissions: [],
            policyRevision: 0,
            mfaRequired: false,
            mfaVerified: false,
            reason
        };
    }

    function normalizePermissions(value) {
        const allowed = new Set(ALL_PERMISSION_IDS);
        return [...new Set((Array.isArray(value) ? value : [])
            .map(permission => String(permission || '').trim())
            .filter(permission => allowed.has(permission)))];
    }

    function defaultPermissionsForRole(role) {
        return [...(DEFAULT_ROLE_PERMISSIONS[role] || [])];
    }

    async function loadRolePermissions(role) {
        if (role === 'owner') {
            return { permissions: defaultPermissionsForRole('owner'), revision: 0 };
        }
        try {
            const snapshot = await db.collection(ROLE_POLICY_COLLECTION).doc(role).get();
            if (!snapshot.exists) {
                return { permissions: defaultPermissionsForRole(role), revision: 0 };
            }
            const data = snapshot.data() || {};
            const permissions = normalizePermissions(data.permissions);
            if (
                data.schemaVersion !== 1 || data.role !== role ||
                !permissions.includes(ACCESS_PERMISSIONS.WORKSPACE_ACCESS)
            ) {
                throw new Error('Chính sách quyền không đúng định dạng.');
            }
            return {
                permissions,
                revision: Number.isInteger(data.revision) ? data.revision : 0
            };
        } catch (error) {
            console.warn(`Không thể tải chính sách quyền của vai trò ${role}; dùng cấu hình mặc định.`, error);
            return { permissions: defaultPermissionsForRole(role), revision: 0 };
        }
    }

    async function subscribeAccessPolicy(role, onPolicy, onError) {
        if (!initStore()) {
            if (typeof onError === 'function') onError(new Error(lastErrorMessage || 'Firebase chưa sẵn sàng.'));
            return () => {};
        }
        const normalizedRole = String(role || '').trim().toLowerCase();
        if (!ACTIVE_ROLES.has(normalizedRole) || normalizedRole === 'owner') {
            return () => {};
        }
        return db.collection(ROLE_POLICY_COLLECTION).doc(normalizedRole).onSnapshot(snapshot => {
            try {
                if (!snapshot.exists) {
                    onPolicy?.({
                        role: normalizedRole,
                        permissions: defaultPermissionsForRole(normalizedRole),
                        revision: 0
                    });
                    return;
                }
                const data = snapshot.data() || {};
                const permissions = normalizePermissions(data.permissions);
                if (
                    data.schemaVersion !== 1 ||
                    data.role !== normalizedRole ||
                    !permissions.includes(ACCESS_PERMISSIONS.WORKSPACE_ACCESS)
                ) {
                    throw new Error('Chính sách quyền không đúng định dạng.');
                }
                onPolicy?.({
                    role: normalizedRole,
                    permissions,
                    revision: Number.isInteger(data.revision) ? data.revision : 0
                });
            } catch (error) {
                if (typeof onError === 'function') onError(error);
            }
        }, error => {
            if (typeof onError === 'function') onError(error);
        });
    }

    function hasAccessPermission(profile, permission) {
        return profile?.role === 'owner' ||
            (Array.isArray(profile?.permissions) && profile.permissions.includes(permission));
    }

    function hasProjectAccessPermission(grant, permission) {
        if (Array.isArray(grant?.permissions)) return grant.permissions.includes(permission);
        // Giữ tương thích với grant cũ trong lúc client/backend được triển khai lệch phiên bản.
        return grant?.role === 'editor' && permission === ACCESS_PERMISSIONS.PROJECT_UPDATE;
    }

    async function getAccessProfile(user = auth?.currentUser, forceRefresh = false) {
        if (!initStore()) return emptyAccessProfile('unavailable');
        if (!user || user.isAnonymous === true) {
            invalidateAccessProfileCache();
            return emptyAccessProfile('signed-out');
        }
        const uid = String(user.uid || '');
        if (!forceRefresh && currentAccessProfile?.user?.uid === uid) {
            return currentAccessProfile;
        }
        if (currentAccessProfilePromise && currentAccessProfilePromiseUid === uid) {
            if (!forceRefresh || currentAccessProfilePromiseForceRefresh) {
                return currentAccessProfilePromise;
            }
            await currentAccessProfilePromise.catch(() => {});
            return getAccessProfile(user, true);
        }

        const requestGeneration = currentAccessProfileGeneration;
        const request = (async () => {
            let tokenResult = await user.getIdTokenResult(forceRefresh);
            let claims = tokenResult?.claims || {};
            // Chỉ làm mới token khi hồ sơ Auth đã xác minh email nhưng claims cũ
            // chưa phản ánh trạng thái đó. Reload thông thường dùng token còn hạn.
            if (!forceRefresh && user.emailVerified === true && claims.email_verified !== true) {
                tokenResult = await user.getIdTokenResult(true);
                claims = tokenResult?.claims || {};
            }
            const email = normalizeEmail(claims.email || user.email);
            const userInfo = {
                uid,
                email,
                displayName: String(user.displayName || ''),
                photoURL: String(user.photoURL || '')
            };
            if (!uid || !isAllowedCompanyEmail(email) || claims.email_verified !== true) {
                return emptyAccessProfile('invalid-email', userInfo);
            }

            const snapshot = await db.collection(MEMBER_COLLECTION).doc(uid).get();
            if (!snapshot.exists) {
                return emptyAccessProfile('not-allowlisted', userInfo);
            }

            const member = snapshot.data() || {};
            const role = String(member.role || '').toLowerCase();
            const status = String(member.status || '').toLowerCase();
            const memberEmail = normalizeEmail(member.normalizedEmail);
            const memberDisplayName = String(member.displayName || '');
            const mfaRequired = false;
            const mfaVerified = claims.firebase?.sign_in_second_factor === 'totp';
            const identityMatches = isCanonicalWorkspaceMemberRecord(member, uid)
                && memberEmail === email
                && member.emailVerified === true;
            const active = status === 'active' && ACTIVE_ROLES.has(role) && identityMatches;
            const policy = active
                ? await loadRolePermissions(role)
                : { permissions: [], revision: 0 };
            const permissions = policy.permissions;
            const canRead = active && permissions.includes(ACCESS_PERMISSIONS.WORKSPACE_ACCESS);
            const profileForChecks = { role, permissions };
            const hasGlobalProjectUpdate = hasAccessPermission(
                profileForChecks,
                ACCESS_PERMISSIONS.PROJECT_UPDATE
            );
            let projectAccess = [];
            if (canRead && role !== 'owner' && typeof window.DLegalAuthClient?.call === 'function') {
                try {
                    const result = await window.DLegalAuthClient.call('listMyProjectAccess', {});
                    projectAccess = Array.isArray(result?.grants) ? result.grants : [];
                } catch (error) {
                    console.warn('Không thể tải quyền theo dự án; giữ nguyên quyền workspace.', error);
                }
            }
            const canEdit = canRead && (
                hasGlobalProjectUpdate ||
                projectAccess.some(grant => hasProjectAccessPermission(grant, ACCESS_PERMISSIONS.PROJECT_UPDATE))
            );
            const canAdmin = canRead && (
                hasAccessPermission(profileForChecks, ACCESS_PERMISSIONS.MEMBER_MANAGE) ||
                hasAccessPermission(profileForChecks, ACCESS_PERMISSIONS.SCHEDULE_TEMPLATE_MANAGE)
            );

            return {
                user: {
                    ...userInfo,
                    displayName: String(memberDisplayName || userInfo.displayName)
                },
                member: {
                    uid,
                    email: memberEmail,
                    displayName: memberDisplayName,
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
                permissions,
                projectAccess,
                policyRevision: policy.revision,
                mfaRequired,
                mfaVerified,
                reason: canRead ? 'authorized' : 'forbidden'
            };
        })();

        currentAccessProfilePromise = request;
        currentAccessProfilePromiseUid = uid;
        currentAccessProfilePromiseForceRefresh = Boolean(forceRefresh);
        try {
            const profile = await request;
            if (
                requestGeneration === currentAccessProfileGeneration &&
                String(auth?.currentUser?.uid || '') === uid
            ) {
                currentAccessProfile = profile;
            }
            return profile;
        } finally {
            if (currentAccessProfilePromise === request) {
                currentAccessProfilePromise = null;
                currentAccessProfilePromiseUid = '';
                currentAccessProfilePromiseForceRefresh = false;
            }
        }
    }

    function invalidateAccessProfileCache() {
        currentAccessProfile = null;
        if (typeof currentAccessProfileGeneration === 'number') currentAccessProfileGeneration += 1;
        if (typeof currentAccessProfilePromise !== 'undefined') currentAccessProfilePromise = null;
        if (typeof currentAccessProfilePromiseUid !== 'undefined') currentAccessProfilePromiseUid = '';
        if (typeof currentAccessProfilePromiseForceRefresh !== 'undefined') {
            currentAccessProfilePromiseForceRefresh = false;
        }
    }

    function invalidateProjectMediaUrlCache() {
        if (typeof projectMediaCacheGeneration === 'number') projectMediaCacheGeneration += 1;
        if (typeof projectMediaUrlCache !== 'undefined' && projectMediaUrlCache?.clear) projectMediaUrlCache.clear();
        if (typeof projectMediaUrlInflight !== 'undefined' && projectMediaUrlInflight?.clear) projectMediaUrlInflight.clear();
        if (typeof projectMediaErrors !== 'undefined' && projectMediaErrors?.clear) projectMediaErrors.clear();
    }

    async function requireAccessPermission(permission, message) {
        const profile = await ensureCloudAccess('read');
        if (!profile || !hasAccessPermission(profile, permission)) {
            throw new Error(message || 'Bạn không có quyền thực hiện thao tác này.');
        }
        return profile;
    }

    function publishAuthUser(user, onUser) {
        const normalizedUser = user?.isAnonymous === true ? null : (user || null);
        invalidateAccessProfileCache();
        invalidateProjectMediaUrlCache();
        publishStatus(
            normalizedUser ? 'authenticated' : 'signed-out',
            normalizedUser ? 'auth' : 'signed-out'
        );
        if (typeof onUser === 'function') onUser(normalizedUser);
    }

    async function synchronizeCompatAuthUser(user) {
        if (!user || user.isAnonymous === true) {
            await auth.signOut();
            return null;
        }

        // Trang đăng nhập dùng Firebase modular còn Firestore hiện tại dùng compat.
        // Sao chép user đã được modular khôi phục sang Auth compat trước khi đọc
        // Firestore để tránh callback null tạm thời đẩy /app về trang đăng nhập.
        if (typeof auth.updateCurrentUser !== 'function') {
            throw new Error('Firebase Auth chưa hỗ trợ đồng bộ phiên đăng nhập.');
        }
        await auth.updateCurrentUser(user);
        return auth.currentUser;
    }

    function subscribeAuthState(onUser, onError) {
        if (!initStore()) {
            if (typeof onError === 'function') onError(new Error(lastErrorMessage || 'Firebase chưa sẵn sàng.'));
            return () => {};
        }

        let active = true;
        let generation = 0;
        let authUnsubscribe = null;
        let readinessTimeoutId = null;
        let bridgeQueue = Promise.resolve();
        const handleError = error => {
            if (!active) return;
            publishStatus('auth-error', 'unavailable', error);
            if (typeof onError === 'function') onError(error);
        };
        const enqueueAuthUser = user => {
            const currentGeneration = ++generation;
            const isSignedOut = !user || user.isAnonymous === true;
            // Khóa dữ liệu và thao tác ngay khi Auth modular xác nhận đăng xuất.
            // Việc sign-out Auth compat vẫn chạy tuần tự trong hàng đợi bên dưới.
            if (isSignedOut) publishAuthUser(null, onUser);
            bridgeQueue = bridgeQueue
                .catch(() => {})
                .then(async () => {
                    const compatUser = await synchronizeCompatAuthUser(user);
                    if (!active || currentGeneration !== generation) return;
                    if (!isSignedOut) publishAuthUser(compatUser, onUser);
                })
                .catch(error => {
                    if (!active || currentGeneration !== generation) return;
                    handleError(error);
                });
        };
        const startModularSubscription = () => {
            if (!active || authUnsubscribe) return;
            const modularAuthClient = window.DLegalAuthClient;
            if (typeof modularAuthClient?.subscribeAuthState !== 'function') {
                handleError(new Error('Dịch vụ xác thực chưa sẵn sàng. Vui lòng thử lại.'));
                return;
            }
            if (readinessTimeoutId !== null) {
                window.clearTimeout(readinessTimeoutId);
                readinessTimeoutId = null;
            }
            window.removeEventListener('dlegal:auth-client-ready', startModularSubscription);
            try {
                authUnsubscribe = modularAuthClient.subscribeAuthState(
                    enqueueAuthUser,
                    handleError
                );
            } catch (error) {
                handleError(error);
            }
        };

        if (typeof window.DLegalAuthClient?.subscribeAuthState === 'function') {
            startModularSubscription();
        } else {
            window.addEventListener('dlegal:auth-client-ready', startModularSubscription, { once: true });
            readinessTimeoutId = window.setTimeout(() => {
                readinessTimeoutId = null;
                window.removeEventListener('dlegal:auth-client-ready', startModularSubscription);
                handleError(new Error('Khôi phục phiên đăng nhập phản hồi quá lâu. Vui lòng thử lại.'));
            }, AUTH_CLIENT_READY_TIMEOUT_MS);
        }

        return () => {
            active = false;
            generation += 1;
            if (readinessTimeoutId !== null) window.clearTimeout(readinessTimeoutId);
            window.removeEventListener('dlegal:auth-client-ready', startModularSubscription);
            if (typeof authUnsubscribe === 'function') authUnsubscribe();
        };
    }

    async function signOutUser() {
        if (!initStore()) return;
        stopProjectsSubscription();
        invalidateAccessProfileCache();
        invalidateProjectMediaUrlCache();
        window.DLegalSessionSecurity?.clearSensitiveCaches?.();
        if (typeof window.DLegalAuthClient?.signOut === 'function') {
            await window.DLegalAuthClient.signOut();
        }
        if (auth.currentUser) await auth.signOut();
        publishStatus('signed-out', 'signed-out');
    }

    async function ensureCloudAccess(requiredAccess = 'read', forceRefresh = false) {
        if (!initStore()) return null;
        const profile = await getAccessProfile(auth.currentUser, forceRefresh);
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

    async function refreshAccessProfile() {
        if (!initStore()) return emptyAccessProfile('unavailable');
        invalidateAccessProfileCache();
        const profile = await getAccessProfile(auth.currentUser, true);
        // A Storage permission error can outlive the access profile that caused
        // it.  Once a fresh, readable profile is confirmed, allow only those
        // paths to be retried; retain not-found/network diagnostics unchanged.
        if (profile?.canRead) {
            for (const [storagePath, error] of projectMediaErrors.entries()) {
                if (error?.errorKind === 'permission') projectMediaErrors.delete(storagePath);
            }
        }
        return profile;
    }

    function getCurrentUserId() {
        if (!initStore() || auth.currentUser?.isAnonymous === true) return '';
        return String(auth.currentUser?.uid || '');
    }

    function cloneProjects(projects) {
        return JSON.parse(JSON.stringify(projects || []));
    }

    function normalizeProjectMediaStoragePath(storagePath) {
        return String(storagePath || '').trim();
    }

    function classifyProjectMediaError(error) {
        const code = String(error?.code || '').trim().toLowerCase();
        if (code.includes('unauthorized') || code.includes('permission-denied')) return 'permission';
        if (code === 'storage/object-not-found' || code.includes('not-found')) return 'not-found';
        return 'network';
    }

    function getProjectMediaError(storagePath) {
        const key = normalizeProjectMediaStoragePath(storagePath);
        const error = projectMediaErrors.get(key);
        return error ? { ...error } : null;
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
            if (isProjectDataSplitEnabled() && window.DLegalAuthClient?.call) {
                const splitResult = await withTimeout(
                    window.DLegalAuthClient.call('loadProjectIndex', {}),
                    undefined
                );
                if (splitResult !== undefined && Array.isArray(splitResult?.projects)) {
                    publishStatus('ready', profile.canEdit ? 'editor' : 'member');
                    return {
                        ok: true,
                        exists: splitResult.exists !== false,
                        projects: cloneProjects(splitResult.projects),
                        revision: Number.isInteger(splitResult.revision) ? splitResult.revision : 0,
                        metadata: splitResult,
                    };
                }
            }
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

    async function loadProjectDetails(projectId, fallbackProject = null) {
        if (!await ensureCloudAccess('read')) return null;
        const normalizedProjectId = String(projectId || '').trim();
        if (!normalizedProjectId) return null;
        if (isProjectDataSplitEnabled() && window.DLegalAuthClient?.call) {
            try {
                const result = await window.DLegalAuthClient.call('loadProjectDetails', {
                    projectId: normalizedProjectId
                });
                return result?.exists
                    ? result.project
                    : (fallbackProject ? cloneProjects([fallbackProject])[0] : null);
            } catch (error) {
                console.warn('Không thể tải chi tiết dự án schema v2, dùng dữ liệu tương thích.', error);
            }
        }
        return fallbackProject ? cloneProjects([fallbackProject])[0] : null;
    }

    async function saveProjectDetails(projectId, payload, expectedRevision = 0) {
        if (!await ensureCloudAccess('read')) return { ok: false, reason: 'forbidden' };
        if (!window.DLegalAuthClient?.call) return { ok: false, reason: 'unavailable' };
        try {
            return await window.DLegalAuthClient.call('saveProjectDetails', {
                projectId: String(projectId || '').trim(),
                payload: cloneProjects([payload || {}])[0],
                expectedRevision,
            });
        } catch (error) {
            publishStatus('write-rejected', 'editor', error);
            return { ok: false, reason: 'write-rejected', error };
        }
    }

    async function callProjectDataAction(action, data = {}) {
        if (!await ensureCloudAccess('read')) return { ok: false, reason: 'forbidden' };
        if (!window.DLegalAuthClient?.call) return { ok: false, reason: 'unavailable' };
        try {
            return await window.DLegalAuthClient.call(action, data);
        } catch (error) {
            console.warn(`Không thể thực hiện ${action} trên dữ liệu dự án schema v2.`, error);
            return { ok: false, reason: 'error', error };
        }
    }

    const saveProjectWorkItem = (projectId, workItemId, payload, expectedRevision = 0) => (
        callProjectDataAction('saveProjectWorkItem', { projectId, workItemId, payload, expectedRevision })
    );
    const saveProjectSchedule = (projectId, payload, expectedScheduleRevision = 0) => (
        callProjectDataAction('saveProjectSchedule', { projectId, payload, expectedScheduleRevision })
    );
    const saveProjectResult = (projectId, resultId, payload) => (
        callProjectDataAction('saveProjectResult', { projectId, resultId, payload })
    );
    const loadProjectHistory = projectId => (
        callProjectDataAction('loadProjectHistory', { projectId })
    );

    async function saveProjects(projects, expectedRevision = null, options = {}) {
        try {
            const profile = await ensureCloudAccess('read');
            if (!profile?.canRead || !profile?.canEdit) return { ok: false, reason: 'forbidden' };
            if (!window.DLegalAuthClient?.call) {
                return { ok: false, reason: 'unavailable', error: new Error('Dịch vụ lưu dự án chưa sẵn sàng.') };
            }
            const result = await window.DLegalAuthClient.call('saveProjects', {
                projects: cloneProjects(projects),
                expectedRevision,
                archivedProjectIds: Array.isArray(options.archivedProjectIds)
                    ? options.archivedProjectIds.map(value => String(value || '')).filter(Boolean)
                    : []
            });
            publishStatus('ready', 'editor');
            return result;
        } catch (error) {
            const errorCode = String(error?.code || '').trim().toLowerCase();
            if (['failed-precondition', 'already-exists', 'api/failed-precondition', 'api/already-exists'].includes(errorCode)) {
                publishStatus('write-conflict', 'editor', error);
                return { ok: false, reason: 'conflict', error };
            }
            const retryable = [
                'unavailable',
                'deadline-exceeded',
                'auth/network-request-failed',
                'api/unavailable',
                'api/deadline-exceeded'
            ].includes(errorCode);
            publishStatus(retryable ? 'write-error' : 'write-rejected', 'editor', error);
            console.warn('Không thể lưu dữ liệu dự án lên Firestore.', error);
            return { ok: false, reason: retryable ? 'write-error' : 'write-rejected', error };
        }
    }

    const _scheduleTemplateCache = {
        template: null,
        templateTime: 0,
        templatePromise: null,
        revisions: null,
        revisionsTime: 0,
        revisionsPromise: null,
        revisionMap: new Map()
    };

    function invalidateScheduleTemplateCache() {
        _scheduleTemplateCache.template = null;
        _scheduleTemplateCache.templateTime = 0;
        _scheduleTemplateCache.templatePromise = null;
        _scheduleTemplateCache.revisions = null;
        _scheduleTemplateCache.revisionsTime = 0;
        _scheduleTemplateCache.revisionsPromise = null;
        _scheduleTemplateCache.revisionMap.clear();
    }

    async function getDefaultScheduleTemplate(options = {}) {
        const force = options?.force === true;
        const now = Date.now();
        if (!force && _scheduleTemplateCache.template && (now - _scheduleTemplateCache.templateTime < 300000)) {
            return _scheduleTemplateCache.template;
        }
        if (!force && _scheduleTemplateCache.templatePromise) {
            return _scheduleTemplateCache.templatePromise;
        }
        const profile = await ensureCloudAccess('read');
        if (!profile || (
            !hasAccessPermission(profile, ACCESS_PERMISSIONS.PROJECT_CREATE) &&
            !hasAccessPermission(profile, ACCESS_PERMISSIONS.SCHEDULE_MANAGE) &&
            !hasAccessPermission(profile, ACCESS_PERMISSIONS.SCHEDULE_TEMPLATE_MANAGE)
        )) {
            throw new Error('Bạn không có quyền xem mẫu tiến độ.');
        }
        if (!window.DLegalAuthClient?.call) {
            throw new Error('Dịch vụ tải mẫu tiến độ chưa sẵn sàng.');
        }
        const promise = window.DLegalAuthClient.call('getDefaultScheduleTemplate', {})
            .then(result => {
                _scheduleTemplateCache.template = result;
                _scheduleTemplateCache.templateTime = Date.now();
                _scheduleTemplateCache.templatePromise = null;
                return result;
            })
            .catch(error => {
                _scheduleTemplateCache.templatePromise = null;
                throw error;
            });
        _scheduleTemplateCache.templatePromise = promise;
        return promise;
    }

    async function listDefaultScheduleTemplateRevisions(options = {}) {
        const force = options?.force === true;
        const now = Date.now();
        if (!force && _scheduleTemplateCache.revisions && (now - _scheduleTemplateCache.revisionsTime < 300000)) {
            return _scheduleTemplateCache.revisions;
        }
        if (!force && _scheduleTemplateCache.revisionsPromise) {
            return _scheduleTemplateCache.revisionsPromise;
        }
        const profile = await ensureCloudAccess('read');
        if (!profile || (
            !hasAccessPermission(profile, ACCESS_PERMISSIONS.PROJECT_CREATE) &&
            !hasAccessPermission(profile, ACCESS_PERMISSIONS.SCHEDULE_MANAGE) &&
            !hasAccessPermission(profile, ACCESS_PERMISSIONS.SCHEDULE_TEMPLATE_MANAGE)
        )) {
            throw new Error('Bạn không có quyền xem Revision mẫu tiến độ.');
        }
        if (!window.DLegalAuthClient?.call) {
            throw new Error('Dịch vụ tải Revision mẫu tiến độ chưa sẵn sàng.');
        }
        const promise = window.DLegalAuthClient.call('listDefaultScheduleTemplateRevisions', {})
            .then(result => {
                _scheduleTemplateCache.revisions = result;
                _scheduleTemplateCache.revisionsTime = Date.now();
                _scheduleTemplateCache.revisionsPromise = null;
                return result;
            })
            .catch(error => {
                _scheduleTemplateCache.revisionsPromise = null;
                throw error;
            });
        _scheduleTemplateCache.revisionsPromise = promise;
        return promise;
    }

    async function getDefaultScheduleTemplateRevision(revision, options = {}) {
        const revNum = Number(revision);
        const force = options?.force === true;
        if (!force && _scheduleTemplateCache.revisionMap.has(revNum)) {
            return _scheduleTemplateCache.revisionMap.get(revNum);
        }
        const profile = await ensureCloudAccess('read');
        if (!profile || (
            !hasAccessPermission(profile, ACCESS_PERMISSIONS.PROJECT_CREATE) &&
            !hasAccessPermission(profile, ACCESS_PERMISSIONS.SCHEDULE_MANAGE) &&
            !hasAccessPermission(profile, ACCESS_PERMISSIONS.SCHEDULE_TEMPLATE_MANAGE)
        )) {
            throw new Error('Bạn không có quyền xem Revision mẫu tiến độ.');
        }
        if (!window.DLegalAuthClient?.call) {
            throw new Error('Dịch vụ tải Revision mẫu tiến độ chưa sẵn sàng.');
        }
        const result = await window.DLegalAuthClient.call('getDefaultScheduleTemplateRevision', { revision: revNum });
        _scheduleTemplateCache.revisionMap.set(revNum, result);
        return result;
    }

    async function getDefaultProjectWorkflowTemplate() {
        const profile = await ensureCloudAccess('read');
        if (!profile || !hasAccessPermission(profile, ACCESS_PERMISSIONS.PROJECT_CREATE)) {
            throw new Error('Bạn không có quyền xem mẫu lộ trình dự án.');
        }
        if (!window.DLegalAuthClient?.call) {
            throw new Error('Dịch vụ tải mẫu lộ trình chưa sẵn sàng.');
        }
        return window.DLegalAuthClient.call('getDefaultProjectWorkflowTemplate', {});
    }

    async function listIndustrialZones() {
        const profile = await ensureCloudAccess('read');
        if (!profile) throw new Error('Bạn không có quyền xem danh mục KCN/CCN.');
        if (!window.DLegalAuthClient?.call) {
            throw new Error('Dịch vụ danh mục KCN/CCN chưa sẵn sàng.');
        }
        return window.DLegalAuthClient.call('listIndustrialZones', {});
    }

    async function saveIndustrialZone(input = {}) {
        await requireAccessPermission(
            ACCESS_PERMISSIONS.MASTER_DATA_MANAGE,
            'Bạn không có quyền quản lý danh mục KCN/CCN.'
        );
        if (!window.DLegalAuthClient?.call) {
            throw new Error('Dịch vụ danh mục KCN/CCN chưa sẵn sàng.');
        }
        return window.DLegalAuthClient.call('saveIndustrialZone', input);
    }

    async function setIndustrialZoneStatus(input = {}) {
        await requireAccessPermission(
            ACCESS_PERMISSIONS.MASTER_DATA_MANAGE,
            'Bạn không có quyền cập nhật trạng thái KCN/CCN.'
        );
        if (!window.DLegalAuthClient?.call) {
            throw new Error('Dịch vụ danh mục KCN/CCN chưa sẵn sàng.');
        }
        return window.DLegalAuthClient.call('setIndustrialZoneStatus', input);
    }

    async function submitIndustrialZoneSuggestion(input = {}) {
        const profile = await ensureCloudAccess('read');
        if (!profile || (
            !hasAccessPermission(profile, ACCESS_PERMISSIONS.PROJECT_CREATE) &&
            !hasAccessPermission(profile, ACCESS_PERMISSIONS.PROJECT_UPDATE)
        )) {
            throw new Error('Bạn không có quyền đề xuất KCN/CCN từ dự án.');
        }
        if (!window.DLegalAuthClient?.call) {
            throw new Error('Dịch vụ danh mục KCN/CCN chưa sẵn sàng.');
        }
        return window.DLegalAuthClient.call('submitIndustrialZoneSuggestion', input);
    }

    async function saveDefaultScheduleTemplate(input = {}) {
        await requireAccessPermission(
            ACCESS_PERMISSIONS.SCHEDULE_TEMPLATE_MANAGE,
            'Bạn không có quyền cập nhật mẫu tiến độ.'
        );
        if (!window.DLegalAuthClient?.call) {
            throw new Error('Dịch vụ lưu mẫu tiến độ chưa sẵn sàng.');
        }
        const result = await window.DLegalAuthClient.call('saveDefaultScheduleTemplate', {
            template: input.template,
            expectedRevision: input.expectedRevision,
            reason: String(input.reason || '').trim()
        });
        invalidateScheduleTemplateCache();
        return result;
    }

    async function acceptProjectScheduleProposal(input = {}) {
        try {
            await requireAccessPermission(
                ACCESS_PERMISSIONS.SCHEDULE_MANAGE,
                'Bạn không có quyền chấp nhận đề xuất kế hoạch tiến độ.'
            );
            if (!window.DLegalAuthClient?.call) {
                throw new Error('Dịch vụ xác nhận đề xuất tiến độ chưa sẵn sàng.');
            }
            const result = await window.DLegalAuthClient.call('acceptProjectScheduleProposal', {
                projectId: input.projectId,
                proposalId: input.proposalId,
                expectedRevision: input.expectedRevision,
                reason: String(input.reason || '').trim()
            });
            publishStatus('ready', 'editor');
            return result;
        } catch (error) {
            publishStatus('write-error', 'editor', error);
            return { ok: false, reason: 'write-error', error };
        }
    }

    async function saveProjectScheduleVersion(input = {}) {
        try {
            await requireAccessPermission(
                ACCESS_PERMISSIONS.SCHEDULE_MANAGE,
                'Bạn không có quyền lưu Kế hoạch gốc hoặc Revision tiến độ.'
            );
            if (!window.DLegalAuthClient?.call) {
                throw new Error('Dịch vụ lưu phiên bản tiến độ chưa sẵn sàng.');
            }
            const result = await window.DLegalAuthClient.call('saveProjectScheduleVersion', {
                projectId: input.projectId,
                expectedRevision: input.expectedRevision,
                kind: input.kind,
                revisionName: String(input.revisionName || '').trim(),
                setAsBaseline: input.setAsBaseline === true,
                directChangeCount: Number(input.directChangeCount) || 0
            });
            publishStatus('ready', 'editor');
            return result;
        } catch (error) {
            publishStatus('write-error', 'editor', error);
            return { ok: false, reason: 'write-error', error };
        }
    }

    async function saveProjectComment(projectId, stepId, itemIndex, comment, iterationId = null) {
        const profile = await ensureCloudAccess('write');
        if (!profile) return { ok: false, reason: 'forbidden' };
        if (!window.DLegalAuthClient?.call) {
            return { ok: false, reason: 'unavailable', error: new Error('Dịch vụ lưu Comment chưa sẵn sàng.') };
        }
        try {
            const payload = {
                projectId,
                stepId,
                itemIndex,
                comment: comment === null ? null : {
                    text: String(comment?.text || '').trim(),
                    done: comment?.done === true
                }
            };
            if (iterationId) payload.iterationId = String(iterationId);
            const result = await window.DLegalAuthClient.call('saveProjectComment', payload);
            publishStatus('ready', 'editor');
            return result;
        } catch (error) {
            publishStatus('write-error', 'editor', error);
            console.warn('Không thể lưu Comment đầu việc.', error);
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

    function normalizeDateOnly(value, label = 'Ngày hoàn thành thực tế') {
        const normalized = boundedText(value, 10);
        if (!normalized) return '';
        if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
            throw new Error(`${label} không hợp lệ.`);
        }
        const [year, month, day] = normalized.split('-').map(Number);
        const date = new Date(Date.UTC(year, month - 1, day));
        if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
            throw new Error(`${label} không hợp lệ.`);
        }
        return normalized;
    }

    function normalizeAssigneeSelection(input = {}) {
        const rawUids = Array.isArray(input.assigneeUids)
            ? input.assigneeUids
            : [input.assigneeUid];
        const rawNames = Array.isArray(input.assigneeNames)
            ? input.assigneeNames
            : [input.assigneeName];
        if (rawUids.length !== rawNames.length || rawUids.length > 20) {
            throw new Error('Danh sách người phụ trách không hợp lệ.');
        }
        const pairs = [];
        rawUids.forEach((value, index) => {
            const uid = boundedText(value, 128);
            const name = boundedText(rawNames[index], 120);
            if (Boolean(uid) !== Boolean(name)) {
                throw new Error('Người phụ trách phải có đủ UID và tên hiển thị.');
            }
            if (uid && !pairs.some(pair => pair.uid === uid)) pairs.push({ uid, name });
        });
        return {
            assigneeUid: pairs[0]?.uid || '',
            assigneeName: pairs[0]?.name || '',
            assignees: Object.fromEntries(pairs.map(pair => [pair.uid, pair.name])),
            assigneeUids: pairs.map(pair => pair.uid),
            assigneeNames: pairs.map(pair => pair.name)
        };
    }

    function pathSegment(value, label = 'Mã định danh') {
        const normalized = boundedText(value, 360, { required: true });
        if (!/^[A-Za-z0-9._%~-]+$/.test(normalized)) {
            throw new Error(`${label} chứa ký tự không hợp lệ.`);
        }
        return normalized;
    }

    function storageProjectPathSegment(value) {
        const normalized = boundedText(value, 120, { required: true }).normalize('NFC');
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

    function projectMarkerIdForProject(value) {
        const projectId = storageProjectPathSegment(value).normalize('NFC');
        const utf8Bytes = new TextEncoder().encode(projectId);
        const base64Url = btoa(String.fromCharCode(...utf8Bytes))
            .replace(/\+/g, '-')
            .replace(/\//g, '_')
            .replace(/=+$/g, '');
        const markerId = `active_${base64Url}`;
        if (markerId.length > 500 || !/^active_[A-Za-z0-9_-]+$/.test(markerId)) {
            throw new Error('Marker hoạt động của dự án không hợp lệ.');
        }
        return markerId;
    }

    async function ensureActiveProjectMarker(projectId) {
        if (!window.DLegalAuthClient?.call) {
            throw new Error('Dịch vụ phân công chưa sẵn sàng.');
        }
        return window.DLegalAuthClient.call('ensureActiveProjectMarker', { projectId });
    }

    function makeWorkItemId(projectId, stepId, itemKey) {
        const normalizedProjectId = storageProjectPathSegment(projectId);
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

        const STANDARDIZED_FILE_ACRONYMS = Object.freeze([
        [/\bbao\s*cao\s*danh\s*gia\s*tac\s*dong\s*moi\s*truong\b/gi, 'DTM'],
        [/\bdanh\s*gia\s*tac\s*dong\s*moi\s*truong\b/gi, 'DTM'],
        [/\btac\s*dong\s*moi\s*truong\b/gi, 'DTM'],
        [/\bbao\s*cao\s*nghien\s*cuu\s*tien\s*kha\s*thi\b/gi, 'BCNCTKT'],
        [/\bnghien\s*cuu\s*tien\s*kha\s*thi\b/gi, 'NCTKT'],
        [/\bbao\s*cao\s*nghien\s*cuu\s*kha\s*thi\b/gi, 'BCNCKT'],
        [/\bnghien\s*cuu\s*kha\s*thi\b/gi, 'NCKT'],
        [/\bchap\s*thuan\s*chu\s*truong\s*dau\s*tu\b/gi, 'CTCTDT'],
        [/\bchu\s*truong\s*dau\s*tu\b/gi, 'CTDT'],
        [/\bgiay\s*chung\s*nhan\s*dang\s*ky\s*dau\s*tu\b/gi, 'GCN_DKDT'],
        [/\bdang\s*ky\s*dau\s*tu\b/gi, 'DKDT'],
        [/\bgiay\s*phep\s*xay\s*dung\b/gi, 'GPXD'],
        [/\bphong\s*chay\s*(?:va\s*)?chua\s*chay\b/gi, 'PCCC'],
        [/\bbao\s*ve\s*moi\s*truong\b/gi, 'BVMT'],
        [/\bthiet\s*ke\s*ban\s*ve\s*thi\s*cong\b/gi, 'TKBVTC'],
        [/\bban\s*ve\s*thi\s*cong\b/gi, 'BVTC'],
        [/\bthiet\s*ke\s*co\s*so\b/gi, 'TKCS'],
        [/\bthiet\s*ke\s*ky\s*thuat\b/gi, 'TKKT'],
        [/\bquy\s*hoach\s*tong\s*mat\s*bang\b/gi, 'QH_TMB'],
        [/\btong\s*mat\s*bang\b/gi, 'TMB'],
        [/\bquy\s*hoach\s*chi\s*tiet\b/gi, 'QHCT'],
        [/\bquy\s*hoach\s*phan\s*khu\b/gi, 'QHPK'],
        [/\bquy\s*hoach\s*chung\b/gi, 'QHC'],
        [/\bquy\s*hoach\b/gi, 'QH'],
        [/\btham\s*dinh\s*thiet\s*ke\b/gi, 'TD_TK'],
        [/\btham\s*dinh\s*bao\s*cao\b/gi, 'TD_BC'],
        [/\btham\s*dinh\b/gi, 'TD'],
        [/\btham\s*duyet\b/gi, 'TD'],
        [/\bnghiem\s*thu\b/gi, 'NT'],
        [/\bgiai\s*doan\s*(\d+)\b/gi, (_, g1) => 'GD' + g1],
        [/\bnghi\s*dinh\b/gi, 'ND'],
        [/\bthong\s*tu\b/gi, 'TT'],
        [/\bquyet\s*dinh\b/gi, 'QD'],
        [/\bnghi\s*quyet\b/gi, 'NQ'],
        [/\bluat\b/gi, 'L'],
        [/\bban\s*ve\b/gi, 'BV'],
        [/\bto\s*trinh\b/gi, 'To_trinh'],
        [/\bhien\s*trang\b/gi, 'Hien_trang'],
        [/\bkhao\s*sat\b/gi, 'Khao_sat']
    ]);

    let _lastFileTimestamp = '';
    let _fileTimestampCounter = 0;

    function formatCompactTimestamp(date = new Date()) {
        const d = date instanceof Date ? date : new Date(date);
        const yy = String(d.getFullYear()).slice(-2);
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        const HH = String(d.getHours()).padStart(2, '0');
        const MM = String(d.getMinutes()).padStart(2, '0');
        const SS = String(d.getSeconds()).padStart(2, '0');
        const base = `${yy}${mm}${dd}_${HH}${MM}${SS}`;
        if (base === _lastFileTimestamp) {
            _fileTimestampCounter += 1;
            return `${base}_${String(_fileTimestampCounter).padStart(2, '0')}`;
        }
        _lastFileTimestamp = base;
        _fileTimestampCounter = 0;
        return base;
    }

    function sanitizeToAbbreviatedSlug(text, maxLength = 60) {
        if (!text) return '';
        let s = String(text)
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/đ/g, 'd').replace(/Đ/g, 'D');

        for (const [regex, replacement] of STANDARDIZED_FILE_ACRONYMS) {
            s = typeof replacement === 'function' ? s.replace(regex, replacement) : s.replace(regex, replacement);
        }

        return s
            .replace(/[^a-zA-Z0-9_]+/g, '_')
            .replace(/_+/g, '_')
            .replace(/^_+|_+$/g, '')
            .slice(0, maxLength);
    }

    function normalizeStepKey(step) {
        if (!step) return '';
        const num = String(step).replace(/[^0-9]/g, '');
        return num ? `b${num}` : sanitizeToAbbreviatedSlug(step, 10);
    }

    function normalizeIterationKey(iterationId) {
        if (!iterationId || iterationId === 'initial' || iterationId === 'original') return 'goc';
        const match = String(iterationId).match(/^amendment_([1-9][0-9]*)$/);
        if (match) return `dc${match[1]}`;
        return sanitizeToAbbreviatedSlug(iterationId, 12) || 'goc';
    }

    function resolveProjectIdentifiers(projectId) {
        let code = '';
        let shortName = '';
        if (typeof window !== 'undefined') {
            if (typeof window.getProjectById === 'function') {
                const found = window.getProjectById(projectId);
                if (found) {
                    code = String(found.code || '').trim();
                    shortName = String(found.shortName || '').trim();
                }
            } else if (typeof projects !== 'undefined' && Array.isArray(projects)) {
                const found = projects.find(p => String(p?.id) === String(projectId) || String(p?.code) === String(projectId));
                if (found) {
                    code = String(found.code || '').trim();
                    shortName = String(found.shortName || '').trim();
                }
            }
        }
        return {
            code: code || String(projectId || ''),
            shortName
        };
    }

    function buildStandardizedFileId(options = {}) {
        const {
            prefix = 'doc',
            projectCode = '',
            shortName = '',
            stepId = '',
            iterationId = '',
            name = '',
            ext = '',
            date = new Date()
        } = options;

        const parts = [sanitizeToAbbreviatedSlug(prefix, 10) || 'doc'];

        const code = sanitizeToAbbreviatedSlug(projectCode, 20);
        const short = sanitizeToAbbreviatedSlug(shortName, 20);
        if (code) parts.push(code);
        if (short && short.toLowerCase() !== code.toLowerCase()) parts.push(short);

        const step = normalizeStepKey(stepId);
        if (step) parts.push(step);

        if (iterationId) {
            parts.push(normalizeIterationKey(iterationId));
        }

        let cleanName = String(name || '').trim();
        const extIndex = cleanName.lastIndexOf('.');
        let fileExt = String(ext || '').trim().replace(/^\./, '').toLowerCase();
        if (extIndex > 0) {
            if (!fileExt) {
                fileExt = cleanName.slice(extIndex + 1).trim().replace(/^\./, '').toLowerCase();
            }
            cleanName = cleanName.slice(0, extIndex);
        }
        const nameSlug = sanitizeToAbbreviatedSlug(cleanName, 40);
        if (nameSlug) parts.push(nameSlug);

        parts.push(formatCompactTimestamp(date));

        const finalName = parts.filter(Boolean).join('_');
        return fileExt ? `${finalName}.${fileExt}` : finalName;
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

    function projectWorkItemReference(projectId, workItemId) {
        const itemId = pathSegment(workItemId, 'Mã đầu việc');
        if (isProjectDataSplitEnabled()) {
            const projectKey = boundedText(projectId, 120, { required: true });
            return db.collection(`${PROJECT_DATA_COLLECTION}/${projectKey}/workItems`).doc(itemId);
        }
        return workItemReference(itemId);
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
        return files.map(file => {
            const generation = boundedText(file?.generation, 40);
            const md5Hash = boundedText(file?.md5Hash, 100);
            return {
                id: pathSegment(file?.id, 'Mã tệp'),
                name: boundedText(file?.name, 240, { required: true }),
                storagePath: boundedText(file?.storagePath, 900, { required: true }),
                contentType: boundedText(file?.contentType, 160, { required: true }),
                size: Number(file?.size),
                uploadedAt: boundedText(file?.uploadedAt, 40, { required: true }),
                uploaderUid: boundedText(file?.uploaderUid, 128, { required: true }),
                ...(generation ? { generation } : {}),
                ...(md5Hash ? { md5Hash } : {})
            };
        }).map(file => {
            if (!Number.isInteger(file.size) || file.size < 1 || file.size > MAX_WORK_ITEM_FILE_BYTES) {
                throw new Error('Kích thước tệp đính kèm không hợp lệ.');
            }
            return file;
        });
    }

    function normalizeWorkItemSharePointUrls(values) {
        if (!Array.isArray(values) || values.length > 10) {
            throw new Error('Mỗi revision chỉ được đính kèm tối đa 10 Link SharePoint.');
        }
        return [...new Set(values.map(value => {
            const raw = boundedText(value, 2048, { required: true });
            let parsed;
            try {
                parsed = new URL(raw);
            } catch {
                throw new Error('Link SharePoint không hợp lệ.');
            }
            const hostname = parsed.hostname.toLowerCase().replace(/\.$/, '');
            if (
                parsed.protocol !== 'https:' || parsed.username || parsed.password ||
                (parsed.port && parsed.port !== '443') ||
                !hostname.endsWith('.sharepoint.com') || hostname === 'sharepoint.com'
            ) {
                throw new Error('Chỉ chấp nhận link HTTPS thuộc SharePoint.');
            }
            return parsed.href;
        }))];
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

    function activeProjectWorkItemsQuery(projectId) {
        const normalizedProjectId = boundedText(projectId, 120, { required: true });
        const projectMarkerId = projectMarkerIdForProject(normalizedProjectId);
        return db.collection(WORK_ITEM_COLLECTION)
            .where('projectId', '==', normalizedProjectId)
            .where('projectMarkerId', '==', projectMarkerId);
    }

    function projectWorkItemsQuery(projectId) {
        const normalizedProjectId = boundedText(projectId, 120, { required: true });
        if (isProjectDataSplitEnabled()) {
            return db.collection(`${PROJECT_DATA_COLLECTION}/${normalizedProjectId}/workItems`);
        }
        return activeProjectWorkItemsQuery(normalizedProjectId);
    }

    async function subscribeProjectWorkItems(projectId, onItems, onError) {
        const profile = await ensureCloudAccess('read');
        const normalizedProjectId = boundedText(projectId, 120, { required: true });
        if (!profile) return () => {};
        return projectWorkItemsQuery(normalizedProjectId)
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

    async function subscribeAllProjectWorkItems(onItems, onError, options = {}) {
        const requestedProjectIds = options && typeof options === 'object' && Array.isArray(options.projectIds)
            ? options.projectIds
            : [];
        if (requestedProjectIds.length && typeof window.DLegalPortfolioWorkItemSubscription?.subscribe === 'function') {
            return window.DLegalPortfolioWorkItemSubscription.subscribe({
                projectIds: requestedProjectIds,
                assigneeUid: options.assigneeUid,
                onItems,
                onError,
                subscribeProjectWorkItems
            });
        }
        const profile = await ensureCloudAccess('read');
        if (!profile) return () => {};
        const { assigneeUid = '' } = options && typeof options === 'object' ? options : {};
        const normalizedAssigneeUid = String(assigneeUid || '').trim();

        if (isProjectDataSplitEnabled() && typeof db.collectionGroup === 'function') {
            const handleSnapshot = snapshot => {
                const items = snapshotRows(snapshot).sort((left, right) =>
                    String(left.projectId || '').localeCompare(String(right.projectId || ''), 'vi')
                    || Number(left.stepId || 0) - Number(right.stepId || 0)
                    || String(left.itemKey || '').localeCompare(String(right.itemKey || ''), 'vi'));
                if (typeof onItems === 'function') onItems(items);
            };

            let fallbackUnsubscribe = null;
            const startFallback = () => {
                try {
                    const fallbackQuery = db.collectionGroup('workItems')
                        .where('projectLifecycleStatus', '==', 'active');
                    return fallbackQuery.onSnapshot(handleSnapshot, error => {
                        console.warn('Không thể đồng bộ đầu việc schema v2 (fallback).', error);
                        if (typeof onError === 'function') onError(error);
                    });
                } catch (fallbackError) {
                    console.warn('Không thể khởi tạo theo dõi đầu việc schema v2 fallback.', fallbackError);
                    if (typeof onError === 'function') onError(fallbackError);
                    return () => {};
                }
            };

            if (normalizedAssigneeUid) {
                try {
                    const filteredQuery = db.collectionGroup('workItems')
                        .where('projectLifecycleStatus', '==', 'active')
                        .where('assigneeUid', '==', normalizedAssigneeUid);
                    let hasFallenBack = false;
                    const unsubscribe = filteredQuery.onSnapshot(handleSnapshot, error => {
                        if (!hasFallenBack && (error?.code === 'failed-precondition' || String(error?.message || '').includes('index'))) {
                            hasFallenBack = true;
                            console.warn('Truy vấn đầu việc theo assigneeUid cần index collectionGroup; tự động chuyển về fallback.', error);
                            fallbackUnsubscribe = startFallback();
                            return;
                        }
                        console.warn('Không thể đồng bộ đầu việc theo assigneeUid.', error);
                        if (typeof onError === 'function') onError(error);
                    });
                    return () => {
                        try {
                            if (typeof unsubscribe === 'function') unsubscribe();
                        } catch {}
                        try {
                            if (typeof fallbackUnsubscribe === 'function') fallbackUnsubscribe();
                        } catch {}
                    };
                } catch (filterError) {
                    console.warn('Không thể khởi tạo query theo assigneeUid; fallback sang query active.', filterError);
                    return startFallback();
                }
            }

            return startFallback();
        }
        let closed = false;
        let stateUnsubscribe = null;
        const projectUnsubscribes = new Map();
        const itemsByProject = new Map();

        const emitItems = () => {
            if (closed || typeof onItems !== 'function') return;
            const items = [...itemsByProject.values()].flat().sort((left, right) =>
                String(left.projectId || '').localeCompare(String(right.projectId || ''), 'vi')
                || Number(left.stepId || 0) - Number(right.stepId || 0)
                || String(left.itemKey || '').localeCompare(String(right.itemKey || ''), 'vi'));
            onItems(items);
        };
        const stopProject = projectId => {
            const unsubscribe = projectUnsubscribes.get(projectId);
            if (typeof unsubscribe === 'function') {
                try {
                    unsubscribe();
                } catch (error) {
                    console.warn('Không thể dừng theo dõi đầu việc dự án.', error);
                }
            }
            projectUnsubscribes.delete(projectId);
            itemsByProject.delete(projectId);
        };
        const subscribeProject = projectId => {
            try {
                const unsubscribe = activeProjectWorkItemsQuery(projectId).onSnapshot(snapshot => {
                    if (closed) return;
                    itemsByProject.set(projectId, snapshotRows(snapshot));
                    emitItems();
                }, error => {
                    if (closed) return;
                    stopProject(projectId);
                    emitItems();
                    console.warn(`Không thể đồng bộ đầu việc dự án ${projectId}.`, error);
                });
                projectUnsubscribes.set(projectId, unsubscribe);
            } catch (error) {
                console.warn(`Không thể khởi tạo theo dõi đầu việc dự án ${projectId}.`, error);
                if (typeof onError === 'function') onError(error);
            }
        };
        const reconcileProjects = snapshot => {
            if (closed) return;
            const activeProjects = (Array.isArray(snapshot.data()?.projects) ? snapshot.data().projects : [])
                .filter(project => project && !isProjectArchivedRecord(project));
            const projectIds = new Set(
                activeProjects
                    .map(project => String(project?.id || '').normalize('NFC').trim())
                    .filter(Boolean)
            );
            [...projectUnsubscribes.keys()]
                .filter(projectId => !projectIds.has(projectId))
                .forEach(stopProject);
            projectIds.forEach(projectId => {
                if (!projectUnsubscribes.has(projectId)) subscribeProject(projectId);
            });
            emitItems();
        };

        stateUnsubscribe = db.doc(STATE_DOC_PATH).onSnapshot(reconcileProjects, error => {
            if (closed) return;
            console.warn('Không thể đọc danh sách dự án để đồng bộ đầu việc.', error);
            if (typeof onError === 'function') onError(error);
        });
        return () => {
            closed = true;
            if (typeof stateUnsubscribe === 'function') stateUnsubscribe();
            [...projectUnsubscribes.keys()].forEach(stopProject);
        };
    }

    async function assignWorkItem(input = {}) {
        const projectId = storageProjectPathSegment(input.projectId);
        const stepId = Number(input.stepId);
        const itemKey = boundedText(input.itemKey, 120, { required: true });
        const title = boundedText(input.title, 500, { required: true });
        if (!Number.isInteger(stepId) || stepId < 1 || stepId > 1000) {
            throw new Error('Mã thủ tục không hợp lệ.');
        }
        const selection = normalizeAssigneeSelection(input);
        if (!window.DLegalAuthClient?.call) {
            throw new Error('Dịch vụ phân công chưa sẵn sàng.');
        }
        return window.DLegalAuthClient.call('assignWorkItem', {
            projectId,
            stepId,
            itemKey,
            title,
            assigneeUids: selection.assigneeUids,
            expectedStateRevision: Number.isInteger(input.expectedStateRevision)
                ? input.expectedStateRevision
                : 0,
            legacyAssigneeLabel: boundedText(input.legacyAssigneeLabel, 120),
            legacyComment: boundedText(input.legacyComment, 2000)
        });
    }

    async function assignWorkItems(inputs = []) {
        if (!Array.isArray(inputs) || inputs.length < 1 || inputs.length > 80) {
            throw new Error('Danh sách đầu việc phân công không hợp lệ.');
        }
        if (!window.DLegalAuthClient?.call) {
            throw new Error('Dịch vụ phân công chưa sẵn sàng.');
        }
        const items = inputs.map(input => {
            const projectId = storageProjectPathSegment(input.projectId);
            const stepId = Number(input.stepId);
            const itemKey = boundedText(input.itemKey, 120, { required: true });
            const title = boundedText(input.title, 500, { required: true });
            if (!Number.isInteger(stepId) || stepId < 1 || stepId > 1000) {
                throw new Error('Mã thủ tục không hợp lệ.');
            }
            const selection = normalizeAssigneeSelection(input);
            return {
                projectId,
                stepId,
                itemKey,
                title,
                assigneeUids: selection.assigneeUids,
                expectedStateRevision: Number.isInteger(input.expectedStateRevision)
                    ? input.expectedStateRevision
                    : 0,
                legacyAssigneeLabel: boundedText(input.legacyAssigneeLabel, 120),
                legacyComment: boundedText(input.legacyComment, 2000)
            };
        });
        return window.DLegalAuthClient.call('assignWorkItems', { items });
    }

    async function startWorkItem(input = {}) {
        await requireAccessPermission(
            ACCESS_PERMISSIONS.WORK_ITEM_CHECK_IN,
            'Bạn không có quyền bắt đầu đầu việc.'
        );
        if (!window.DLegalAuthClient?.call) throw new Error('Dịch vụ bắt đầu đầu việc chưa sẵn sàng.');
        return window.DLegalAuthClient.call('startWorkItem', {
            workItemId: pathSegment(input.workItemId, 'Mã đầu việc'),
            expectedStateRevision: Number(input.expectedStateRevision)
        });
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
        const profile = await requireAccessPermission(
            ACCESS_PERMISSIONS.WORK_ITEM_CHECK_IN,
            'Bạn không có quyền tải tệp đầu việc.'
        );
        if (!profile || !getFirebase()?.storage) throw new Error('Firebase Storage chưa sẵn sàng.');
        const projectId = storageProjectPathSegment(input.projectId);
        const projectMarkerId = projectMarkerIdForProject(projectId);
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
        const projInfo = resolveProjectIdentifiers(projectId);
        let stepId = '';
        const stepMatch = String(workItemId).match(/__s([0-9]+)__/);
        if (stepMatch) stepId = stepMatch[1];
        const fileExt = String(file.name).includes('.') ? file.name.split('.').pop() : '';
        const prefix = recordType === 'revision' ? 'chk' : 'doc';
        const fileId = buildStandardizedFileId({
            prefix,
            projectCode: projInfo.code,
            shortName: projInfo.shortName,
            stepId,
            name: file.name,
            ext: fileExt
        });
        const storagePath = `private/projects/${projectId}/work-items/${workItemId}/${recordType}/${recordId}/${fileId}`;
        const storageRef = app.storage().ref(storagePath);
        const uploadSnapshot = await storageRef.put(file, {
            contentType,
            customMetadata: {
                projectId,
                projectMarkerId,
                workItemId,
                recordType,
                recordId,
                fileId,
                originalName,
                uploaderUid: profile.user.uid,
                classification: 'internal'
            }
        });
        const generation = String(uploadSnapshot?.metadata?.generation || '').trim();
        const md5Hash = String(uploadSnapshot?.metadata?.md5Hash || '').trim();
        if (!generation || !md5Hash) {
            await storageRef.delete().catch(() => {});
            throw new Error('Không thể xác nhận an toàn tệp vừa tải lên.');
        }
        return {
            id: fileId,
            recordId,
            name: originalName,
            storagePath,
            contentType,
            size: file.size,
            uploadedAt: String(uploadSnapshot?.metadata?.timeCreated || new Date().toISOString()),
            uploaderUid: profile.user.uid,
            generation,
            md5Hash
        };
    }

    async function discardWorkItemDraftFiles(files = []) {
        const profile = await requireAccessPermission(
            ACCESS_PERMISSIONS.WORK_ITEM_CHECK_IN,
            'Bạn không có quyền dọn tệp nháp đầu việc.'
        );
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

    function normalizeSharedResourceScope(value) {
        const scope = String(value || '').trim().toLowerCase();
        if (!SHARED_RESOURCE_SCOPES.includes(scope)) {
            throw new Error('Khu vực lưu tài liệu không hợp lệ.');
        }
        return scope;
    }

    function sharedResourceUploadPermission(scope) {
        return scope === 'library'
            ? ACCESS_PERMISSIONS.LIBRARY_UPLOAD
            : ACCESS_PERMISSIONS.INTERNAL_DATA_UPLOAD;
    }

    function normalizeSharedResourceRecord(id, value = {}) {
        const file = value.file && typeof value.file === 'object' ? value.file : {};
        const revision = Number(value.revision);
        return {
            id: String(id || ''),
            scope: String(value.scope || ''),
            title: String(value.title || ''),
            type: String(value.type || ''),
            source: String(value.source || ''),
            stage: String(value.stage || ''),
            group: String(value.group || ''),
            documentNumber: String(value.documentNumber || ''),
            field: String(value.field || ''),
            basis: String(value.basis || ''),
            issueDate: String(value.issueDate || ''),
            effectiveDate: String(value.effectiveDate || ''),
            revision: Number.isSafeInteger(revision) && revision > 0 ? revision : 0,
            createdAt: value.createdAt || null,
            createdBy: String(value.createdBy || ''),
            file: {
                id: String(file.id || ''),
                name: String(file.name || ''),
                storagePath: String(file.storagePath || ''),
                contentType: String(file.contentType || ''),
                size: Number(file.size || 0) || 0,
                uploadedAt: String(file.uploadedAt || ''),
                uploaderUid: String(file.uploaderUid || ''),
                generation: String(file.generation || ''),
                md5Hash: String(file.md5Hash || '')
            }
        };
    }

    async function uploadSharedResource(input = {}) {
        const scope = normalizeSharedResourceScope(input.scope);
        const profile = await requireAccessPermission(
            sharedResourceUploadPermission(scope),
            'Bạn không có quyền tải tài liệu vào khu vực này.'
        );
        if (!profile) throw new Error('Bạn không có quyền tải tài liệu vào khu vực này.');
        if (!window.DLegalAuthClient?.call || typeof window.fetch !== 'function') {
            throw new Error('Dịch vụ tải tệp chưa sẵn sàng. Vui lòng thử lại.');
        }

        const file = input.file;
        const contentType = preferredContentType(file);
        if (!file || !Number.isInteger(file.size) || file.size < 1 || file.size > MAX_WORK_ITEM_FILE_BYTES) {
            throw new Error('Tệp phải có dung lượng từ 1 byte đến 50 MB.');
        }
        if (!isAllowedWorkItemFile(file, contentType)) {
            throw new Error('Định dạng tệp không được hỗ trợ.');
        }

        const title = boundedText(input.title, 240, { required: true });
        const type = boundedText(input.type || (scope === 'library' ? 'Tài liệu nội bộ' : 'Biểu mẫu nội bộ'), 80, { required: true });
        const source = boundedText(input.source, 240);
        const stage = boundedText(input.stage, 160);
        const group = boundedText(input.group, 120);
        const documentNumber = boundedText(input.documentNumber, 80);
        const field = boundedText(input.field, 120);
        const basis = boundedText(input.basis, 480);
        const issueDate = boundedText(input.issueDate, 32);
        const effectiveDate = boundedText(input.effectiveDate, 32);
        const resourceId = makeRecordId('shared');
        const originalName = boundedText(file.name, 240, { required: true });
        const prefix = scope === 'library' ? 'vb' : 'bm';
        const fileExt = String(file.name).includes('.') ? file.name.split('.').pop() : '';
        const fileId = buildStandardizedFileId({
            prefix,
            name: documentNumber ? `${documentNumber}_${title}` : (title || file.name),
            ext: fileExt
        });
        const upload = await window.DLegalAuthClient.call('createSharedResourceUploadUrl', {
            scope,
            resourceId,
            fileId,
            name: originalName,
            contentType,
            size: file.size
        });
        if (!upload?.url || !upload?.headers || typeof upload.headers !== 'object') {
            throw new Error('Không thể chuẩn bị tải tệp an toàn. Vui lòng thử lại.');
        }
        const response = await window.fetch(upload.url, {
            method: 'PUT',
            headers: upload.headers,
            body: file
        });
        if (!response?.ok) {
            throw new Error('Không thể tải tệp lên. Vui lòng thử lại.');
        }
        const result = await window.DLegalAuthClient.call('finalizeSharedResourceSignedUpload', {
            scope,
            resourceId,
            fileId,
            title,
            type,
            source,
            stage,
            group,
            documentNumber,
            field,
            basis,
            issueDate,
            effectiveDate,
            name: originalName,
            contentType,
            size: file.size
        });
        return normalizeSharedResourceRecord(resourceId, result?.resource || {});
    }

    async function subscribeSharedResources(scopeValue, onResources, onError) {
        const scope = normalizeSharedResourceScope(scopeValue);
        const profile = await ensureCloudAccess('read');
        if (!profile) return () => {};
        return db.collection(SHARED_RESOURCE_COLLECTION).where('scope', '==', scope).onSnapshot(snapshot => {
            const resources = snapshot.docs
                .map(document => normalizeSharedResourceRecord(document.id, document.data() || {}))
                .filter(resource => resource.id && resource.file.id && resource.file.storagePath)
                .sort((left, right) => String(right.file.uploadedAt || '').localeCompare(String(left.file.uploadedAt || '')));
            if (typeof onResources === 'function') onResources(resources);
        }, error => {
            console.warn('Không thể đồng bộ tài liệu dùng chung.', error);
            if (typeof onError === 'function') onError(error);
        });
    }

    async function subscribeWorkspaceNotifications(onNotifications, onError) {
        const profile = await ensureCloudAccess('read');
        const uid = String(profile?.user?.uid || '').trim();
        if (!profile || !uid) return () => {};
        return db.collection('dlegal_notifications')
            .where('recipientUid', '==', uid)
            .orderBy('createdAt', 'desc')
            .limit(100)
            .onSnapshot(snapshot => {
                const notifications = snapshot.docs.map(document => {
                    const data = document.data() || {};
                    return {
                        id: document.id,
                        projectId: String(data.projectId || ''),
                        workItemId: String(data.workItemId || ''),
                        status: String(data.status || 'warning'),
                        title: String(data.title || ''),
                        message: String(data.message || ''),
                        deadline: String(data.deadline || ''),
                        daysRemaining: Number(data.daysRemaining || 0),
                        createdAt: data.createdAt || null
                    };
                });
                if (typeof onNotifications === 'function') onNotifications(notifications);
            }, error => {
                console.warn('Không thể theo dõi thông báo deadline.', error);
                if (typeof onError === 'function') onError(error);
            });
    }

    async function getSharedResourceFileUrl(resource = {}) {
        normalizeSharedResourceScope(resource.scope);
        const profile = await ensureCloudAccess('read');
        if (!profile || !window.DLegalAuthClient?.call) {
            throw new Error('Dịch vụ mở tệp chưa sẵn sàng. Vui lòng thử lại.');
        }
        const result = await window.DLegalAuthClient.call('getSharedResourceDownloadUrl', {
            resourceId: pathSegment(resource.id, 'Mã tài liệu'),
            fileId: pathSegment(resource.file?.id, 'Mã tệp')
        });
        if (!result?.url) throw new Error('Không thể tạo liên kết mở tệp.');
        return result.url;
    }

    async function uploadOrganizationAttachment(input = {}) {
        const profile = await ensureCloudAccess('read');
        if (
            !profile ||
            (!hasAccessPermission(profile, ACCESS_PERMISSIONS.ORGANIZATION_CREATE) &&
                !hasAccessPermission(profile, ACCESS_PERMISSIONS.ORGANIZATION_UPDATE))
        ) {
            throw new Error('Bạn không có quyền tải hồ sơ năng lực của tổ chức.');
        }
        if (!profile || !getFirebase()?.storage) throw new Error('Firebase Storage chưa sẵn sàng.');
        const organizationId = pathSegment(input.organizationId, 'Mã tổ chức');
        const file = input.file;
        const contentType = preferredContentType(file);
        if (!file || !Number.isInteger(file.size) || file.size < 1 || file.size > MAX_WORK_ITEM_FILE_BYTES) {
            throw new Error('Tệp phải có dung lượng từ 1 byte đến 50 MB.');
        }
        if (!isAllowedWorkItemFile(file, contentType)) {
            throw new Error('Định dạng tệp hồ sơ năng lực không được hỗ trợ.');
        }
        const originalName = boundedText(file.name, 240, { required: true });
        const fileExt = String(file.name).includes('.') ? file.name.split('.').pop() : '';
        const fileId = buildStandardizedFileId({
            prefix: 'hsnl',
            projectCode: organizationId,
            name: file.name,
            ext: fileExt
        });
        const storagePath = `private/organizations/${organizationId}/profile/${fileId}`;
        const storageRef = app.storage().ref(storagePath);
        const uploadSnapshot = await storageRef.put(file, {
            contentType,
            customMetadata: {
                organizationId,
                fileId,
                originalName,
                uploaderUid: profile.user.uid,
                classification: 'restricted'
            }
        });
        const generation = String(uploadSnapshot?.metadata?.generation || '').trim();
        const md5Hash = String(uploadSnapshot?.metadata?.md5Hash || '').trim();
        if (!generation || !md5Hash) {
            await storageRef.delete().catch(() => {});
            throw new Error('Không thể xác nhận an toàn tệp vừa tải lên.');
        }
        return {
            id: fileId,
            name: originalName,
            storagePath,
            contentType,
            size: file.size,
            uploadedAt: String(uploadSnapshot?.metadata?.timeCreated || new Date().toISOString()),
            uploaderUid: profile.user.uid,
            generation,
            md5Hash
        };
    }

    async function discardOrganizationAttachmentDraftFiles(files = []) {
        const profile = await ensureCloudAccess('read');
        if (
            !profile ||
            (!hasAccessPermission(profile, ACCESS_PERMISSIONS.ORGANIZATION_CREATE) &&
                !hasAccessPermission(profile, ACCESS_PERMISSIONS.ORGANIZATION_UPDATE))
        ) {
            throw new Error('Bạn không có quyền dọn tệp nháp hồ sơ năng lực.');
        }
        if (!profile || !getFirebase()?.storage) throw new Error('Firebase Storage chưa sẵn sàng.');
        if (!Array.isArray(files) || files.length > MAX_ORGANIZATION_ATTACHMENT_FILES) {
            throw new Error(`Mỗi lần chỉ có thể dọn tối đa ${MAX_ORGANIZATION_ATTACHMENT_FILES} tệp nháp.`);
        }
        const paths = [...new Set(files.map(file => boundedText(file?.storagePath, 900, { required: true })))]
            .map(storagePath => {
                const segments = storagePath.split('/');
                const valid = segments.length === 5 && segments[0] === 'private' &&
                    segments[1] === 'organizations' && segments[3] === 'profile' &&
                    segments.every(segment => segment.length > 0);
                if (!valid) throw new Error('Đường dẫn tệp nháp hồ sơ năng lực không hợp lệ.');
                return storagePath;
            });
        const results = await Promise.allSettled(paths.map(storagePath => app.storage().ref(storagePath).delete()));
        const failed = results.find(result => (
            result.status === 'rejected' && String(result.reason?.code || '') !== 'storage/object-not-found'
        ));
        if (failed) throw failed.reason;
        return { ok: true, deletedPaths: paths };
    }

    async function checkInWorkItem(input = {}) {
        await requireAccessPermission(
            ACCESS_PERMISSIONS.WORK_ITEM_CHECK_IN,
            'Bạn không có quyền check-in đầu việc.'
        );
        if (!window.DLegalAuthClient?.call) throw new Error('Dịch vụ check-in chưa sẵn sàng.');
        const workItemId = pathSegment(input.workItemId, 'Mã đầu việc');
        const revisionId = input.revisionId
            ? pathSegment(input.revisionId, 'Mã revision')
            : makeRecordId('rev');
        const mode = String(input.mode || 'standard');
        if (!['standard', 'quick_no_change'].includes(mode)) {
            throw new Error('Chế độ check-in không hợp lệ.');
        }
        const files = normalizeFileDescriptors(input.files || [], { maximum: 10 });
        if (files.reduce((total, file) => total + file.size, 0) > 100 * 1024 * 1024) {
            throw new Error('Tổng dung lượng tệp của mỗi revision không được vượt quá 100 MB.');
        }
        const sharePointUrls = normalizeWorkItemSharePointUrls(input.sharePointUrls || []);
        if (mode === 'quick_no_change' && (files.length || sharePointUrls.length)) {
            throw new Error('Check-in nhanh không được kèm tệp hoặc Link SharePoint thay đổi.');
        }
        const note = mode === 'quick_no_change'
            ? QUICK_CHECK_IN_NOTE
            : boundedText(input.note, 2000, { required: true });
        const actualCompletionDate = normalizeDateOnly(input.actualCompletionDate);
        if (!Number.isInteger(input.expectedStateRevision) || input.expectedStateRevision < 1) {
            throw new Error('Revision trạng thái đầu việc không hợp lệ.');
        }
        return window.DLegalAuthClient.call('checkInWorkItem', {
            workItemId,
            revisionId,
            mode,
            note,
            files,
            sharePointUrls,
            actualCompletionDate,
            expectedStateRevision: input.expectedStateRevision
        });
    }

    async function reopenWorkItem(input = {}) {
        await requireAccessPermission(
            ACCESS_PERMISSIONS.WORK_ITEM_CHECK_IN,
            'Bạn không có quyền mở lại đầu việc.'
        );
        const reason = boundedText(input.reason, 2000, { required: true });
        const sourceDocumentId = boundedText(input.sourceDocumentId, 360);
        if (!window.DLegalAuthClient?.call) throw new Error('Dịch vụ mở lại đầu việc chưa sẵn sàng.');
        return window.DLegalAuthClient.call('reopenWorkItem', {
            workItemId: pathSegment(input.workItemId, 'Mã đầu việc'),
            expectedStateRevision: Number(input.expectedStateRevision),
            reason,
            ...(sourceDocumentId ? { sourceDocumentId } : {})
        });
    }

    async function saveWorkItemDocument(input = {}) {
        await requireAccessPermission(
            ACCESS_PERMISSIONS.WORK_ITEM_CHECK_IN,
            'Bạn không có quyền cập nhật hồ sơ đầu việc.'
        );
        if (!window.DLegalAuthClient?.call) throw new Error('Dịch vụ lưu văn bản chưa sẵn sàng.');
        const document = input.document && typeof input.document === 'object'
            ? { ...input.document, files: normalizeFileDescriptors(input.document.files || []) }
            : input.document;
        return window.DLegalAuthClient.call('saveWorkItemDocument', { ...input, document });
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

    async function loadProjectResultDocuments(projectId) {
        if (!await ensureCloudAccess('read')) return [];
        const normalizedProjectId = storageProjectPathSegment(projectId);
        const existing = projectResultInflight.get(normalizedProjectId);
        if (existing) return existing;
        const request = (async () => {
        try {
            const workItems = snapshotRows(await projectWorkItemsQuery(normalizedProjectId).get());
            const sourceSignature = workItems.map(item => [
                String(item?.id || ''),
                String(item?.stateRevision || item?.revision || item?.updatedAt || item?.status || ''),
                String(item?.latestRevisionId || ''),
                String(item?.latestResultDocumentId || ''),
            ]).sort((left, right) => left[0].localeCompare(right[0])).map(item => item.join(':')).join('|');
            const cached = projectResultCache.get(normalizedProjectId);
            if (cached?.sourceSignature === sourceSignature) return cloneProjects(cached.documents);
            const documentSets = await Promise.all(workItems.map(async workItem => {
                const workItemId = pathSegment(workItem?.id, 'Mã đầu việc');
                const workItemRef = projectWorkItemReference(normalizedProjectId, workItemId);
                const documentSnapshot = await workItemRef.collection('documents').get();
                const finalDocuments = snapshotRows(documentSnapshot).filter(documentItem => (
                    documentItem?.projectId === normalizedProjectId &&
                    documentItem?.workItemId === workItemId &&
                    documentItem?.purpose === 'final_result'
                ));
                if (finalDocuments.length || String(workItem?.status || '') !== 'completed') return finalDocuments;

                const revisionSnapshot = await workItemRef.collection('revisions').get();
                const revisions = snapshotRows(revisionSnapshot).filter(revisionItem => (
                    revisionItem?.projectId === normalizedProjectId &&
                    revisionItem?.workItemId === workItemId
                ));
                const revision = window.DLegalProjectResultLinking?.pickLatestArtifactRevision?.(revisions);
                const fallback = window.DLegalProjectResultLinking?.buildCheckInResultDocument?.({
                    projectId: normalizedProjectId,
                    workItem,
                    revision
                });
                return fallback ? [fallback] : [];
            }));
            const documents = documentSets.flat();
            projectResultCache.set(normalizedProjectId, { sourceSignature, documents: cloneProjects(documents) });
            return documents;
        } catch (error) {
            console.warn(`Không thể đọc trực tiếp work item documents của dự án ${normalizedProjectId}.`, error);
            return [];
        }
        })();
        projectResultInflight.set(normalizedProjectId, request);
        try {
            return await request;
        } finally {
            if (projectResultInflight.get(normalizedProjectId) === request) projectResultInflight.delete(normalizedProjectId);
        }
    }

    async function loadProjectWorkItemActivityEvents(projectId) {
        if (!await ensureCloudAccess('read')) return [];
        const normalizedProjectId = storageProjectPathSegment(projectId);
        try {
            const workItems = snapshotRows(await projectWorkItemsQuery(normalizedProjectId).get());
            const eventSets = await Promise.all(workItems.map(async workItem => {
                const workItemId = pathSegment(workItem?.id, 'Mã đầu việc');
                const snapshot = await projectWorkItemReference(normalizedProjectId, workItemId).collection('events').orderBy('at', 'desc').get();
                return snapshotRows(snapshot).map(event => ({
                    ...event,
                    projectId: normalizedProjectId,
                    workItemId,
                    workItemTitle: String(workItem?.title || ''),
                    stepId: Number(workItem?.stepId || 0),
                    itemKey: String(workItem?.itemKey || '')
                }));
            }));
            const eventTime = event => {
                const value = event?.at || event?.createdAt || event?.timestamp || event?.updatedAt || event?.checkedInAt;
                if (value && typeof value.toDate === 'function') return value.toDate().getTime();
                if (Number.isFinite(Number(value?.seconds))) return Number(value.seconds) * 1000;
                const parsed = Date.parse(String(value || ''));
                return Number.isFinite(parsed) ? parsed : 0;
            };
            return eventSets.flat().sort((left, right) => (
                eventTime(right) - eventTime(left)
                || String(right?.id || '').localeCompare(String(left?.id || ''), 'vi')
            ));
        } catch (error) {
            console.warn(`Không thể đọc trực tiếp activity events của dự án ${normalizedProjectId}.`, error);
            return [];
        }
    }

    async function loadProjectAcceptanceResults(projectId) {
        if (!await ensureCloudAccess('read')) return [];
        if (!window.DLegalAuthClient?.call) throw new Error('Dịch vụ tải kết quả nghiệm thu chưa sẵn sàng.');
        const result = await window.DLegalAuthClient.call('listProjectAcceptanceResults', {
            projectId: storageProjectPathSegment(projectId)
        });
        return Array.isArray(result?.results) ? result.results : [];
    }

    async function uploadProjectAcceptanceResultFile(input = {}) {
        const profile = await ensureCloudAccess('read');
        if (!profile || !window.DLegalAuthClient?.call) throw new Error('Dịch vụ tải kết quả nghiệm thu chưa sẵn sàng.');
        const projectId = storageProjectPathSegment(input.projectId);
        const itemId = pathSegment(input.itemId, 'Mã hạng mục nghiệm thu');
        const file = input.file;
        const contentType = preferredContentType(file);
        if (!file || !Number.isInteger(file.size) || file.size < 1 || file.size > MAX_WORK_ITEM_FILE_BYTES) {
            throw new Error('Tệp phải có dung lượng từ 1 byte đến 50 MB.');
        }
        if (!isAllowedWorkItemFile(file, contentType)) throw new Error('Định dạng tệp không được hỗ trợ.');
        const projInfo = resolveProjectIdentifiers(projectId);
        let stepId = '';
        let iterationId = '';
        const iterMatch = String(itemId).match(/^procedure-([1-9][0-9]*)-(initial|original|amendment_[1-9][0-9]*)$/);
        if (iterMatch) {
            stepId = iterMatch[1];
            iterationId = iterMatch[2];
        } else if (itemId === 'acceptance-completion') {
            stepId = '8';
            iterationId = 'goc';
        } else if (itemId === 'acceptance-fire-safety') {
            stepId = '5';
            iterationId = 'goc';
        } else if (itemId === 'acceptance-environment-trial') {
            stepId = '6';
            iterationId = 'goc';
        }

        const fileExt = String(file.name).includes('.') ? file.name.split('.').pop() : '';
        const fileId = buildStandardizedFileId({
            prefix: 'kq',
            projectCode: projInfo.code,
            shortName: projInfo.shortName,
            stepId,
            iterationId,
            name: file.name,
            ext: fileExt
        });
        const name = boundedText(file.name, 240, { required: true });
        const intent = { projectId, itemId, fileId, name, contentType, size: file.size };
        const upload = await window.DLegalAuthClient.call('createProjectAcceptanceResultUploadUrl', intent);
        if (!upload?.url || !upload?.headers || typeof fetch !== 'function') throw new Error('Không thể tạo liên kết tải tệp an toàn.');
        const response = await fetch(upload.url, {
            method: 'PUT',
            headers: upload.headers,
            body: file
        });
        if (!response.ok) throw new Error('Không thể tải tệp kết quả lên máy chủ.');
        const finalized = await window.DLegalAuthClient.call('finalizeProjectAcceptanceResultUpload', intent);
        if (!finalized?.file) throw new Error('Không thể xác nhận tệp kết quả vừa tải lên.');
        return finalized.file;
    }

    async function saveProjectAcceptanceResult(input = {}) {
        if (!await ensureCloudAccess('read')) throw new Error('Bạn không có quyền cập nhật kết quả nghiệm thu.');
        if (!window.DLegalAuthClient?.call) throw new Error('Dịch vụ lưu kết quả nghiệm thu chưa sẵn sàng.');
        const sharePointUrls = Array.isArray(input.sharePointUrls)
            ? input.sharePointUrls.map(u => boundedText(u, 1200)).filter(Boolean)
            : [];
        const sharePointUrl = boundedText(input.sharePointUrl || sharePointUrls[0] || '', 1200);
        return window.DLegalAuthClient.call('saveProjectAcceptanceResult', {
            projectId: storageProjectPathSegment(input.projectId),
            itemId: pathSegment(input.itemId, 'Mã hạng mục nghiệm thu'),
            expectedStateRevision: Number(input.expectedStateRevision || 0),
            number: boundedText(input.number, 120),
            subject: boundedText(input.subject, 240, { required: true }),
            sharePointUrl,
            sharePointUrls,
            files: normalizeFileDescriptors(input.files || [], { maximum: 10 })
        });
    }

    async function addProjectAcceptanceResultIteration(input = {}) {
        if (!await ensureCloudAccess('read')) throw new Error('Bạn không có quyền thêm đợt điều chỉnh.');
        if (!window.DLegalAuthClient?.call) throw new Error('Dịch vụ thêm đợt điều chỉnh chưa sẵn sàng.');
        const stepId = Number(input.stepId);
        if (!Number.isInteger(stepId) || stepId < 1 || stepId > 999999) {
            throw new Error('Mã thủ tục không hợp lệ.');
        }
        return window.DLegalAuthClient.call('addProjectAcceptanceResultIteration', {
            projectId: storageProjectPathSegment(input.projectId),
            stepId
        });
    }

    async function removeProjectAcceptanceResultIteration(input = {}) {
        if (!await ensureCloudAccess('read')) throw new Error('Bạn không có quyền xóa đợt điều chỉnh.');
        if (!window.DLegalAuthClient?.call) throw new Error('Dịch vụ xóa đợt điều chỉnh chưa sẵn sàng.');
        const stepId = Number(input.stepId);
        const iterationId = String(input.iterationId || '').trim();
        if (!Number.isInteger(stepId) || stepId < 1 || stepId > 999999 || !/^amendment_[1-9]\d{0,5}$/.test(iterationId)) {
            throw new Error('Đợt điều chỉnh không hợp lệ.');
        }
        return window.DLegalAuthClient.call('removeProjectAcceptanceResultIteration', {
            projectId: storageProjectPathSegment(input.projectId),
            stepId,
            iterationId
        });
    }

    async function getProjectAcceptanceResultFileUrl(input = {}) {
        if (!await ensureCloudAccess('read')) return '';
        if (!window.DLegalAuthClient?.call) throw new Error('Dịch vụ tải tệp chưa sẵn sàng.');
        const result = await window.DLegalAuthClient.call('getProjectAcceptanceResultDownloadUrl', {
            projectId: storageProjectPathSegment(input.projectId),
            itemId: pathSegment(input.itemId, 'Mã hạng mục nghiệm thu'),
            fileId: pathSegment(input.fileId, 'Mã tệp')
        });
        return String(result?.url || '');
    }

    async function getWorkItemFileUrl(input = {}) {
        if (!await ensureCloudAccess('read')) return '';
        if (!window.DLegalAuthClient?.call) throw new Error('Dịch vụ tải tệp chưa sẵn sàng.');
        const result = await window.DLegalAuthClient.call('getWorkItemDownloadUrl', input);
        return String(result?.url || '');
    }

    async function deleteProjectWithHistory(input = {}) {
        await requireAccessPermission(
            ACCESS_PERMISSIONS.PROJECT_DELETE,
            'Bạn không có quyền xóa dự án.'
        );
        if (!window.DLegalAuthClient?.call) throw new Error('Dịch vụ xóa dự án chưa sẵn sàng.');
        return window.DLegalAuthClient.call('deleteProjectWithHistory', input);
    }

    async function archiveProject(input = {}) {
        await requireAccessPermission(
            ACCESS_PERMISSIONS.PROJECT_DELETE,
            'Bạn không có quyền lưu trữ hoặc khôi phục dự án.'
        );
        if (!window.DLegalAuthClient?.call) throw new Error('Dịch vụ lưu trữ dự án chưa sẵn sàng.');
        return window.DLegalAuthClient.call('archiveProject', input);
    }

    async function listDeletedProjects(input = {}) {
        await requireAccessPermission(
            ACCESS_PERMISSIONS.PROJECT_HISTORY_VIEW,
            'Bạn không có quyền xem lịch sử dự án đã xóa.'
        );
        if (!window.DLegalAuthClient?.call) throw new Error('Dịch vụ lịch sử dự án chưa sẵn sàng.');
        return window.DLegalAuthClient.call('listDeletedProjects', input);
    }

    async function permanentlyDeleteProjects(input = {}) {
        const profile = await requireAccessPermission(
            ACCESS_PERMISSIONS.PROJECT_DELETE,
            'Bạn không có quyền xóa vĩnh viễn dự án.'
        );
        if (!['owner', 'admin'].includes(String(profile?.role || ''))) {
            throw new Error('Chỉ Owner/Admin được xóa vĩnh viễn dự án.');
        }
        if (!window.DLegalAuthClient?.call) {
            throw new Error('Dịch vụ xóa vĩnh viễn dự án chưa sẵn sàng.');
        }
        return window.DLegalAuthClient.call('permanentlyDeleteProjects', input);
    }

    function safeAssignableAvatarImage(value) {
        const imageData = String(value || '').trim();
        return imageData.length <= 24000
            && /^data:image\/webp;base64,[A-Za-z0-9+/]+={0,2}$/.test(imageData)
            ? imageData
            : '';
    }

    async function listAssignableMembers() {
        await requireAccessPermission(
            ACCESS_PERMISSIONS.WORK_ITEM_ASSIGN,
            'Bạn không có quyền xem danh sách giao việc.'
        );
        if (!window.DLegalAuthClient?.call) throw new Error('Dịch vụ quản trị người dùng chưa sẵn sàng.');
        const membersByUid = new Map();
        const seenCursors = new Set();
        let cursor = '';
        for (let page = 0; page < 1000; page += 1) {
            const result = await window.DLegalAuthClient.call('listAssignableMembers', {
                pageSize: 100,
                ...(cursor ? { cursor } : {})
            });
            if (!Array.isArray(result?.members)) {
                throw new Error('Dịch vụ phân công trả về dữ liệu không hợp lệ.');
            }
            result.members.forEach(member => {
                const uid = String(member?.uid || '').trim();
                const displayName = String(member?.displayName || '').trim();
                const role = String(member?.role || '');
                if (uid && displayName && ACTIVE_ROLES.has(role)) {
                    const avatarImageData = safeAssignableAvatarImage(member?.avatarImageData);
                    membersByUid.set(uid, {
                        uid,
                        displayName,
                        role,
                        activationPending: member?.activationPending === true,
                        ...(avatarImageData ? { avatarImageData } : {})
                    });
                }
            });
            const nextCursor = String(result?.nextCursor || '').trim();
            if (!nextCursor) break;
            if (nextCursor === cursor || seenCursors.has(nextCursor)) {
                throw new Error('Dịch vụ phân công trả về con trỏ lặp.');
            }
            seenCursors.add(nextCursor);
            cursor = nextCursor;
            if (page === 999) throw new Error('Danh sách phân công vượt quá giới hạn an toàn.');
        }
        return [...membersByUid.values()].sort((left, right) => (
            left.displayName.localeCompare(right.displayName, 'vi') || left.uid.localeCompare(right.uid)
        ));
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
        const permission = Number(input?.expectedRevision || 0) > 0
            ? ACCESS_PERMISSIONS.ORGANIZATION_UPDATE
            : ACCESS_PERMISSIONS.ORGANIZATION_CREATE;
        await requireAccessPermission(
            permission,
            permission === ACCESS_PERMISSIONS.ORGANIZATION_CREATE
                ? 'Bạn không có quyền thêm tổ chức/đối tác.'
                : 'Bạn không có quyền cập nhật tổ chức/đối tác.'
        );
        if (!window.DLegalAuthClient?.call) throw new Error('Dịch vụ danh bạ chưa sẵn sàng.');
        const result = await window.DLegalAuthClient.call('saveOrganization', input);
        return result?.organization || result;
    }

    async function getOrganizationAttachmentUrl(input = {}) {
        const profile = await ensureCloudAccess('read');
        if (!profile) throw new Error('Bạn không có quyền xem hồ sơ năng lực.');
        if (!window.DLegalAuthClient?.call) throw new Error('Dịch vụ tệp đính kèm chưa sẵn sàng.');
        return window.DLegalAuthClient.call('getOrganizationAttachmentUrl', input);
    }

    async function archiveOrganization(idOrInput, archived = true, expectedRevision = null, reason = '') {
        const input = idOrInput && typeof idOrInput === 'object'
            ? idOrInput
            : { id: idOrInput, archived, expectedRevision, reason };
        await requireAccessPermission(
            ACCESS_PERMISSIONS.ORGANIZATION_ARCHIVE,
            'Bạn không có quyền lưu trữ hoặc khôi phục tổ chức.'
        );
        if (!window.DLegalAuthClient?.call) throw new Error('Dịch vụ danh bạ chưa sẵn sàng.');
        const result = await window.DLegalAuthClient.call('archiveOrganization', input);
        return result?.organization || result;
    }

    async function uploadProjectImage(projectId, file, options = {}) {
        const label = String(options.label || 'Ảnh dự án');
        const defaultName = String(options.defaultName || 'anh-du-an');
        const storagePrefix = String(options.storagePrefix || 'image-');
        const profile = await ensureCloudAccess('read');
        if (
            !profile ||
            (!hasAccessPermission(profile, ACCESS_PERMISSIONS.PROJECT_CREATE) &&
                !hasAccessPermission(profile, ACCESS_PERMISSIONS.PROJECT_UPDATE))
        ) {
            throw new Error(`Bạn không có quyền tải ${label.toLowerCase()}.`);
        }
        const normalizedProjectId = storageProjectPathSegment(projectId).normalize('NFC');
        if (!profile || !normalizedProjectId || !file) {
            throw new Error(`Không đủ thông tin để tải ${label.toLowerCase()}.`);
        }
        if (!['image/png', 'image/jpeg'].includes(file.type) || file.size <= 0 || file.size > 10 * 1024 * 1024) {
            throw new Error(`${label} phải là PNG/JPEG và không vượt quá 10 MB.`);
        }
        if (!getFirebase()?.storage) {
            throw new Error('Firebase Storage chưa sẵn sàng.');
        }

        await ensureActiveProjectMarker(normalizedProjectId);

        const extMatch = String(file.name || '').match(/\.([a-zA-Z0-9]+)$/);
        const ext = extMatch ? extMatch[1].toLowerCase() : (file.type === 'image/png' ? 'png' : 'jpg');

        const timestamp = Date.now();
        const shortSuffix = Math.random().toString(36).slice(2, 6);
        let targetFileName = '';
        let projectCode = String(options.projectCode || '').trim();
        let shortName = String(options.shortName || '').trim();
        if (!projectCode || !shortName) {
            const list = Array.isArray(window.projects)
                ? window.projects
                : (typeof window.getTrackedProjects === 'function'
                    ? window.getTrackedProjects()
                    : (typeof projects !== 'undefined' && Array.isArray(projects) ? projects : []));
            const found = list.find(p => String(p.id) === String(projectId));
            if (found) {
                projectCode = projectCode || String(found.code || '').trim();
                shortName = shortName || String(found.shortName || '').trim();
            }
        }

        const cleanCode = projectCode.replace(/[^a-zA-Z0-9_-]+/g, '');
        const cleanShort = shortName.replace(/[^a-zA-Z0-9_-]+/g, '');

        let projectFolder = '';
        if (cleanCode && cleanShort) {
            projectFolder = `${cleanCode}_${cleanShort}`;
        } else if (cleanCode || cleanShort) {
            projectFolder = cleanCode || cleanShort;
        } else {
            projectFolder = normalizedProjectId;
        }

        if (!targetFileName) {
            const prefix = options.isLogo ? 'logo' : (options.isRendering ? 'render' : 'doc');
            targetFileName = buildStandardizedFileId({
                prefix,
                projectCode: cleanCode || projectFolder,
                shortName: cleanShort,
                stepId: options.stepId || '',
                name: (options.isLogo || options.isRendering) ? '' : file.name,
                ext
            });
        }

        const subfolder = options.isLogo ? 'identity' : options.isRendering ? 'renderings' : 'documents';
        const storagePath = `private/projects/${projectFolder}/${subfolder}/${targetFileName}`;
        const projectMarkerId = projectMarkerIdForProject(normalizedProjectId);
        let uploadResult = null;
        if (window.DLEGAL_STORAGE_CLIENT?.uploadFile) {
            uploadResult = await window.DLEGAL_STORAGE_CLIENT.uploadFile({
                storagePath,
                file,
                customMetadata: {
                    projectId: normalizedProjectId,
                    projectMarkerId,
                    originalName: String(file.name || targetFileName).slice(0, 240),
                    uploaderUid: String(profile?.user?.uid || profile?.uid || auth?.currentUser?.uid || '').trim(),
                    classification: 'internal'
                }
            });
        } else {
            const ref = app.storage().ref(storagePath);
            const uploadSnapshot = await ref.put(file, {
                contentType: file.type,
                customMetadata: {
                    projectId: normalizedProjectId,
                    projectMarkerId,
                    originalName: String(file.name || targetFileName).slice(0, 240),
                    uploaderUid: String(profile?.user?.uid || profile?.uid || auth?.currentUser?.uid || '').trim(),
                    classification: 'internal'
                }
            });
            const uploadedRef = uploadSnapshot?.ref || ref;
            let downloadUrl = '';
            let lastError = null;
            for (let attempt = 0; attempt < 2 && !downloadUrl; attempt += 1) {
                try {
                    downloadUrl = await uploadedRef.getDownloadURL();
                } catch (error) {
                    lastError = error;
                }
            }
            if (!downloadUrl) {
                try { await uploadedRef.delete(); } catch (cleanupError) {
                    console.warn('Không thể dọn tệp Storage compat sau khi thiếu download URL.', cleanupError);
                }
                throw lastError || new Error('Không thể lấy liên kết tải ảnh từ Storage.');
            }
            uploadResult = { downloadUrl };
        }

        const downloadUrl = uploadResult?.downloadUrl || '';
        if (!downloadUrl) {
            try {
                await window.DLEGAL_STORAGE_CLIENT?.deleteFile?.(storagePath);
            } catch (cleanupError) {
                console.warn('Không thể dọn tệp Storage sau khi thiếu download URL.', cleanupError);
            }
            throw new Error(`Không thể lấy liên kết tải ${label.toLowerCase()} từ Storage.`);
        }

        return {
            name: String(file.name || targetFileName).slice(0, 240),
            storagePath,
            contentType: file.type,
            uploadedAt: new Date().toISOString(),
            url: downloadUrl,
            src: downloadUrl,
            dataUrl: '',
            downloadUrl: downloadUrl
        };
    }

    function resolveProjectStorageIdentity(projectOrId) {
        let code = '';
        let shortName = '';
        let projId = projectOrId;
        if (projectOrId && typeof projectOrId === 'object') {
            projId = projectOrId.id;
            code = projectOrId.code || '';
            shortName = projectOrId.shortName || '';
        }
        if (!code || !shortName) {
            const list = Array.isArray(window.projects)
                ? window.projects
                : (typeof window.getTrackedProjects === 'function'
                    ? window.getTrackedProjects()
                    : (typeof projects !== 'undefined' && Array.isArray(projects) ? projects : []));
            const found = list.find(p => String(p.id) === String(projId));
            if (found) {
                code = code || found.code || '';
                shortName = shortName || found.shortName || '';
            }
        }
        return { projId, code, shortName };
    }

    async function uploadProjectRendering(projectOrId, file) {
        const { projId, code, shortName } = resolveProjectStorageIdentity(projectOrId);
        return uploadProjectImage(projId, file, {
            label: 'Ảnh phối cảnh',
            defaultName: 'phoi-canh',
            storagePrefix: 'rendering_',
            projectCode: code,
            shortName: shortName,
            isRendering: true
        });
    }

    async function uploadProjectLogo(projectOrId, file) {
        const { projId, code, shortName } = resolveProjectStorageIdentity(projectOrId);
        return uploadProjectImage(projId, file, {
            label: 'Logo dự án',
            defaultName: 'logo-du-an',
            storagePrefix: 'logo_',
            projectCode: code,
            shortName: shortName,
            isLogo: true
        });
    }

    async function getProjectRenderingUrl(storagePath) {
        const key = normalizeProjectMediaStoragePath(storagePath);
        if (!key) return '';
        if (projectMediaUrlCache.has(key)) return projectMediaUrlCache.get(key);
        if (!await ensureCloudAccess('read') || !getFirebase()?.storage) return '';
        if (projectMediaUrlCache.has(key)) return projectMediaUrlCache.get(key);
        const inflight = projectMediaUrlInflight.get(key);
        if (inflight) return inflight;

        const requestGeneration = projectMediaCacheGeneration;
        let request;
        request = (async () => {
            try {
                const url = await app.storage().ref(key).getDownloadURL();
                if (requestGeneration === projectMediaCacheGeneration && url) {
                    projectMediaUrlCache.set(key, url);
                    projectMediaErrors.delete(key);
                }
                return url || '';
            } catch (error) {
                const errorKind = classifyProjectMediaError(error);
                if (requestGeneration === projectMediaCacheGeneration) {
                    projectMediaErrors.set(key, {
                        errorKind,
                        code: String(error?.code || '').trim(),
                        message: String(error?.message || 'Không thể tải ảnh từ Storage.')
                    });
                }
                console.warn('Không thể tải ảnh phối cảnh dự án.', {
                    storagePath: key,
                    errorKind,
                    error
                });
                return '';
            } finally {
                if (projectMediaUrlInflight.get(key) === request) projectMediaUrlInflight.delete(key);
            }
        })();
        projectMediaUrlInflight.set(key, request);
        return request;
    }

    async function saveScheduleBaseline(projectId, baseline) {
        const profile = await ensureCloudAccess('read');
        if (!hasAccessPermission(profile, ACCESS_PERMISSIONS.SCHEDULE_MANAGE) || !projectId || !baseline?.id) {
            return false;
        }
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
        const profile = await ensureCloudAccess('read');
        if (
            !hasAccessPermission(profile, ACCESS_PERMISSIONS.SCHEDULE_MANAGE) ||
            !projectId || !plan?.id || !Number.isInteger(plan.version)
        ) return false;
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
                ? snapshot.docs.map(doc => doc.data()?.plan)
                    .filter(plan => plan && plan.scope !== 'work_item_step')
                    .sort((a, b) => a.version - b.version)
                : [];
        } catch (error) {
            console.warn('Không thể tải phiên bản kế hoạch từ Firestore.', error);
            return [];
        }
    }

    async function saveWorkItemSchedulePlan(projectId, input = {}) {
        await requireAccessPermission(
            ACCESS_PERMISSIONS.SCHEDULE_MANAGE,
            'Bạn không có quyền thay đổi deadline đầu việc.'
        );
        if (!window.DLegalAuthClient?.call) {
            throw new Error('Dịch vụ lưu kế hoạch deadline chưa sẵn sàng.');
        }
        const normalizedProjectId = storageProjectPathSegment(projectId);
        return window.DLegalAuthClient.call('saveWorkItemSchedulePlan', {
            projectId: normalizedProjectId,
            expectedScheduleRevision: input.expectedScheduleRevision,
            reason: boundedText(input.reason, 500, { required: true }),
            stepId: input.stepId,
            stepSchedule: input.stepSchedule,
            workItems: input.workItems,
            ...(input.projectStartDate && input.projectEndDate ? {
                projectStartDate: input.projectStartDate,
                projectEndDate: input.projectEndDate
            } : {}),
            ...(input.acceptDeadlineConflicts === true ? { acceptDeadlineConflicts: true } : {})
        });
    }

    async function loadProjectWorkItemSchedule(projectId) {
        if (!await ensureCloudAccess('read')) return null;
        const normalizedProjectId = storageProjectPathSegment(projectId);
        const projectMarkerId = projectMarkerIdForProject(normalizedProjectId);
        try {
            const snapshot = await withTimeout(
                db.collection(PROJECT_SCHEDULE_COLLECTION).doc(projectMarkerId).get(),
                undefined
            );
            if (snapshot === undefined) throw new Error('Hết thời gian chờ tải lịch deadline.');
            if (!snapshot.exists) return null;
            const schedule = snapshot.data() || {};
            if (
                schedule.id !== projectMarkerId || schedule.projectMarkerId !== projectMarkerId ||
                schedule.projectId !== normalizedProjectId
            ) {
                throw new Error('Lịch deadline không khớp dự án.');
            }
            return { ...schedule };
        } catch (error) {
            console.warn('Không thể tải lịch deadline đầu việc.', error);
            throw error;
        }
    }

    async function subscribeProjectWorkItemSchedule(projectId, onSchedule, onError) {
        if (!await ensureCloudAccess('read')) return () => {};
        const normalizedProjectId = storageProjectPathSegment(projectId);
        const projectMarkerId = projectMarkerIdForProject(normalizedProjectId);
        return db.collection(PROJECT_SCHEDULE_COLLECTION).doc(projectMarkerId).onSnapshot(snapshot => {
            if (!snapshot.exists) {
                if (typeof onSchedule === 'function') onSchedule(null);
                return;
            }
            const schedule = snapshot.data() || {};
            if (
                schedule.id !== projectMarkerId || schedule.projectMarkerId !== projectMarkerId ||
                schedule.projectId !== normalizedProjectId
            ) {
                const error = new Error('Lịch deadline không khớp dự án.');
                if (typeof onError === 'function') onError(error);
                return;
            }
            if (typeof onSchedule === 'function') onSchedule({ ...schedule });
        }, error => {
            console.warn('Không thể theo dõi lịch deadline đầu việc.', error);
            if (typeof onError === 'function') onError(error);
        });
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
        permissions: ACCESS_PERMISSIONS,
        hasPermission: permission => hasAccessPermission(currentAccessProfile, permission),
        isEnabled: initStore,
        getAccessMode: () => accessMode,
        getSyncStatus: () => syncStatus,
        getLastError: () => lastErrorMessage,
        getAccessProfile,
        subscribeAccessPolicy,
        subscribeAuthState,
        signOut: signOutUser,
        loadProjects,
        loadProjectDetails,
        saveProjectDetails,
        saveProjectWorkItem,
        saveProjectSchedule,
        saveProjectResult,
        loadProjectHistory,
        saveProjects,
        listIndustrialZones,
        saveIndustrialZone,
        setIndustrialZoneStatus,
        submitIndustrialZoneSuggestion,
        invalidateScheduleTemplateCache,
        getDefaultScheduleTemplate,
        listDefaultScheduleTemplateRevisions,
        getDefaultScheduleTemplateRevision,
        getDefaultProjectWorkflowTemplate,
        saveDefaultScheduleTemplate,
        acceptProjectScheduleProposal,
        saveProjectScheduleVersion,
        saveProjectComment,
        deleteProjectWithHistory,
        archiveProject,
        listDeletedProjects,
        permanentlyDeleteProjects,
        uploadProjectRendering,
        uploadProjectLogo,
        getProjectRenderingUrl,
        getProjectMediaError,
        saveScheduleBaseline,
        loadScheduleBaselines,
        saveSchedulePlan,
        loadSchedulePlans,
        saveWorkItemSchedulePlan,
        loadProjectWorkItemSchedule,
        subscribeProjectWorkItemSchedule,
        writeBotQualityLog,
        makeWorkItemId,
        subscribeProjectWorkItems,
        subscribeAllProjectWorkItems,
        assignWorkItem,
        assignWorkItems,
        uploadWorkItemFile,
        discardWorkItemDraftFiles,
        uploadSharedResource,
        subscribeSharedResources,
        subscribeWorkspaceNotifications,
        getSharedResourceFileUrl,
        uploadOrganizationAttachment,
        discardOrganizationAttachmentDraftFiles,
        startWorkItem,
        checkInWorkItem,
        reopenWorkItem,
        saveWorkItemDocument,
        loadWorkItemHistory,
        loadProjectResultDocuments,
        loadProjectWorkItemActivityEvents,
        loadProjectAcceptanceResults,
        uploadProjectAcceptanceResultFile,
        saveProjectAcceptanceResult,
        addProjectAcceptanceResultIteration,
        removeProjectAcceptanceResultIteration,
        getProjectAcceptanceResultFileUrl,
        getWorkItemFileUrl,
        listAssignableMembers,
        subscribeOrganizations,
        saveOrganization,
        archiveOrganization,
        getOrganizationAttachmentUrl,
        getCurrentUserId,
        isProjectDataSplitEnabled,
        isProjectArchivedRecord,
        refreshAccessProfile,
        subscribeProjects,
        stopProjectsSubscription,
        buildStandardizedFileId,
        sanitizeToAbbreviatedSlug,
        formatCompactTimestamp
    };
})();
