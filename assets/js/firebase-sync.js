(function () {
    const STATE_DOC_PATH = 'dlegal/app_state';
    const CLOUD_TIMEOUT_MS = 15000;
    const CLIENT_APP_NAME = 'dlegal-client';
    let app = null;
    let db = null;
    let auth = null;
    let unsubscribe = null;
    let accessMode = 'unknown';
    let syncStatus = 'idle';
    let lastErrorMessage = '';

    function getFirebase() {
        return window.firebase || null;
    }

    function initStore() {
        const firebase = getFirebase();
        if (!firebase || !firebase.apps || !firebase.firestore || !firebase.auth) {
            setCloudError('unavailable', 'Firebase chưa sẵn sàng; chỉ dùng dữ liệu cục bộ.');
            return false;
        }

        const config = window.DLEGAL_FIREBASE_CONFIG;
        if (!config?.apiKey || !config?.projectId) {
            setCloudError('configuration-error', 'Thiếu cấu hình Firebase hợp lệ.');
            return false;
        }

        try {
            // Use an app owned by DLegal instead of an ambient default app.
            // This prevents a stale or third-party Firebase initializer from
            // redirecting project reads to another Firebase project.
            app = app || firebase.apps.find(item => item.name === CLIENT_APP_NAME)
                || firebase.initializeApp(config, CLIENT_APP_NAME);
            db = db || app.firestore();
            auth = auth || app.auth();
            syncStatus = 'ready';
            return true;
        } catch (error) {
            setCloudError('initialization-error', error);
            console.warn('Không thể khởi tạo Firebase cho DLegal.', error);
            return false;
        }
    }

    function setLastError(error) {
        lastErrorMessage = error?.message || String(error || '');
    }

    function setCloudError(status, error) {
        accessMode = 'local';
        syncStatus = status;
        setLastError(error);
        window.dispatchEvent(new CustomEvent('dlegal:cloud-status', {
            detail: { status: syncStatus, accessMode, error: lastErrorMessage }
        }));
    }

    async function ensureCloudAccess() {
        if (!initStore()) return false;

        if (auth.currentUser && auth.currentUser.isAnonymous !== true) {
            accessMode = 'auth';
            syncStatus = 'ready';
            return true;
        }

        // Không dùng anonymous auth làm ranh giới quyền cho dữ liệu dự án.
        // Khi chưa có phiên đăng nhập do ứng dụng/SSO cấp, webapp chỉ dùng
        // dữ liệu cục bộ và không đọc/ghi workspace trên Firestore.
        setCloudError('auth-required', 'Cần đăng nhập tài khoản được cấp quyền để đồng bộ Firestore.');
        return false;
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
        if (!await ensureCloudAccess()) {
            return { ok: false, exists: false, projects: [], reason: 'auth' };
        }

        try {
            const snapshot = await withTimeout(db.doc(STATE_DOC_PATH).get(), undefined);
            if (snapshot === undefined) {
                setCloudError('read-timeout', 'Hết thời gian chờ khi đọc dữ liệu dự án từ Firestore.');
                console.warn(lastErrorMessage);
                return { ok: false, exists: false, projects: [], reason: 'timeout' };
            }

            if (!snapshot.exists) {
                lastErrorMessage = '';
                syncStatus = 'ready';
                return { ok: true, exists: false, projects: [] };
            }

            const data = snapshot.data() || {};
            if (!Array.isArray(data.projects)) {
                setCloudError('invalid-data', 'Dữ liệu dự án trên Firestore không đúng định dạng mong đợi.');
                console.warn(lastErrorMessage);
                return { ok: false, exists: true, projects: [], reason: 'invalid-data' };
            }

            if (data.projects.length === 0) {
                setCloudError('empty-projects', 'Firestore trả về danh sách dự án rỗng; đã giữ nguyên dữ liệu cục bộ.');
                console.warn(lastErrorMessage);
                return { ok: false, exists: true, projects: [], reason: 'empty-projects' };
            }

            lastErrorMessage = '';
            syncStatus = 'ready';
            return { ok: true, exists: true, projects: cloneProjects(data.projects) };
        } catch (error) {
            setCloudError('read-error', error);
            console.warn('Không thể tải dữ liệu dự án từ Firestore.', error);
            return { ok: false, exists: false, projects: [], reason: 'read-error' };
        }
    }

    async function saveProjects(projects) {
        if (!await ensureCloudAccess()) return false;

        const firebase = getFirebase();
        const payload = {
            schemaVersion: 1,
            projects: cloneProjects(projects),
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        };

        try {
            const saved = await withTimeout(
                db.doc(STATE_DOC_PATH).set(payload, { merge: true }).then(() => true),
                false
            );
            if (!saved) {
                setCloudError('write-timeout', 'Hết thời gian chờ khi lưu dữ liệu dự án lên Firestore.');
            } else {
                lastErrorMessage = '';
                syncStatus = 'ready';
            }
            return saved;
        } catch (error) {
            setCloudError('write-error', error);
            console.warn('Không thể lưu dữ liệu dự án lên Firestore.', error);
            return false;
        }
    }

    async function saveScheduleBaseline(projectId, baseline) {
        if (!await ensureCloudAccess() || !projectId || !baseline?.id) return false;
        const firebase = getFirebase();
        const payload = {
            schemaVersion: 1,
            projectId: String(projectId),
            baseline: JSON.parse(JSON.stringify(baseline)),
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            createdBy: auth.currentUser?.uid || ''
        };
        try {
            await db.collection('dlegal_schedule_baselines').doc(String(baseline.id)).set(payload, { merge: false });
            return true;
        } catch (error) {
            console.warn('Không thể lưu baseline lịch lên Firestore.', error);
            return false;
        }
    }

    async function loadScheduleBaselines(projectId) {
        if (!await ensureCloudAccess() || !projectId) return [];
        try {
            const snapshot = await withTimeout(
                db.collection('dlegal_schedule_baselines').where('projectId', '==', String(projectId)).get(),
                null
            );
            if (!snapshot) {
                console.warn('Hết thời gian chờ khi tải baseline lịch từ Firestore.');
                return [];
            }
            return snapshot.docs.map(doc => doc.data()?.baseline).filter(Boolean);
        } catch (error) {
            console.warn('Không thể tải baseline lịch từ Firestore.', error);
            return [];
        }
    }

    async function saveSchedulePlan(projectId, plan) {
        if (!await ensureCloudAccess() || !projectId || !plan?.id || !Number.isInteger(plan.version)) return false;
        const firebase = getFirebase();
        const payload = {
            schemaVersion: 1,
            projectId: String(projectId),
            version: plan.version,
            plan: JSON.parse(JSON.stringify(plan)),
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            createdBy: auth.currentUser?.uid || ''
        };
        try {
            await db.collection('dlegal_schedule_plans').doc(String(plan.id)).set(payload, { merge: false });
            return true;
        } catch (error) {
            console.warn('Không thể lưu phiên bản kế hoạch lên Firestore.', error);
            return false;
        }
    }

    async function loadSchedulePlans(projectId) {
        if (!await ensureCloudAccess() || !projectId) return [];
        try {
            const snapshot = await withTimeout(db.collection('dlegal_schedule_plans').where('projectId', '==', String(projectId)).get(), null);
            return snapshot ? snapshot.docs.map(doc => doc.data()?.plan).filter(Boolean).sort((a, b) => a.version - b.version) : [];
        } catch (error) {
            console.warn('Không thể tải phiên bản kế hoạch từ Firestore.', error);
            return [];
        }
    }

    function redactQualityQuestion(value) {
        return String(value || '').replace(/(?:api[_ -]?key|token|password)\s*[:=]\s*\S+/gi, '[REDACTED]').slice(0, 2000);
    }

    async function writeBotQualityLog(entry) {
        if (!await ensureCloudAccess()) return false;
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

    function subscribeProjects(onProjects, onError) {
        if (!initStore()) return () => {};
        if (unsubscribe) unsubscribe();

        unsubscribe = db.doc(STATE_DOC_PATH).onSnapshot(snapshot => {
            if (!snapshot.exists) return;
            const data = snapshot.data() || {};
            if (Array.isArray(data.projects)) {
                if (data.projects.length === 0) {
                    const error = new Error('Firestore trả về danh sách dự án rỗng; đã giữ nguyên dữ liệu cục bộ.');
                    setCloudError('empty-projects', error);
                    console.warn(lastErrorMessage);
                    if (typeof onError === 'function') onError(error);
                    return;
                }
                lastErrorMessage = '';
                syncStatus = 'ready';
                onProjects(cloneProjects(data.projects), data);
            } else {
                const error = new Error('Dữ liệu dự án trên Firestore không đúng định dạng mong đợi.');
                setCloudError('invalid-data', error);
                console.warn(lastErrorMessage);
                if (typeof onError === 'function') onError(error);
            }
        }, error => {
            setCloudError('subscription-error', error);
            console.warn('Không thể đồng bộ dữ liệu dự án từ Firestore.', error);
            if (typeof onError === 'function') onError(error);
        });

        return unsubscribe;
    }

    window.dLegalCloudStore = {
        isEnabled: initStore,
        getAccessMode: () => accessMode,
        getSyncStatus: () => syncStatus,
        getLastError: () => lastErrorMessage,
        loadProjects,
        saveProjects,
        saveScheduleBaseline,
        loadScheduleBaselines,
        saveSchedulePlan,
        loadSchedulePlans,
        writeBotQualityLog,
        getCurrentUserId,
        subscribeProjects
    };
})();
