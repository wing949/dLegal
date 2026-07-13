(function () {
    const STATE_DOC_PATH = 'dlegal/app_state';
    const CLOUD_TIMEOUT_MS = 15000;
    let db = null;
    let unsubscribe = null;
    let accessMode = 'unknown';
    let lastErrorMessage = '';

    function getFirebase() {
        return window.firebase || null;
    }

    function initStore() {
        const firebase = getFirebase();
        if (!firebase || !firebase.apps || !firebase.firestore || !firebase.auth) {
            return false;
        }

        if (!firebase.apps.length && window.DLEGAL_FIREBASE_CONFIG) {
            firebase.initializeApp(window.DLEGAL_FIREBASE_CONFIG);
        }

        if (!firebase.apps.length) return false;

        if (!db) {
            db = firebase.firestore();
        }
        return true;
    }

    function setLastError(error) {
        lastErrorMessage = error?.message || String(error || '');
    }

    async function ensureCloudAccess() {
        const firebase = getFirebase();
        if (!initStore()) return false;

        const auth = firebase.auth();
        if (auth.currentUser) {
            accessMode = 'auth';
            return true;
        }

        try {
            await auth.signInAnonymously();
            accessMode = 'auth';
            return true;
        } catch (error) {
            accessMode = 'local';
            setLastError(error);
            console.warn('Firebase Auth chưa sẵn sàng; chỉ dùng dữ liệu cục bộ.', error);
            return false;
        }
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
                setLastError('Hết thời gian chờ khi đọc dữ liệu dự án từ Firestore.');
                console.warn(lastErrorMessage);
                return { ok: false, exists: false, projects: [], reason: 'timeout' };
            }

            if (!snapshot.exists) {
                lastErrorMessage = '';
                return { ok: true, exists: false, projects: [] };
            }

            const data = snapshot.data() || {};
            if (!Array.isArray(data.projects)) {
                setLastError('Dữ liệu dự án trên Firestore không đúng định dạng mong đợi.');
                console.warn(lastErrorMessage);
                return { ok: false, exists: true, projects: [], reason: 'invalid-data' };
            }

            lastErrorMessage = '';
            return { ok: true, exists: true, projects: cloneProjects(data.projects) };
        } catch (error) {
            setLastError(error);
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
            return await withTimeout(
                db.doc(STATE_DOC_PATH).set(payload, { merge: true }).then(() => true),
                false
            );
        } catch (error) {
            setLastError(error);
            console.warn('Không thể lưu dữ liệu dự án lên Firestore.', error);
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
                onProjects(cloneProjects(data.projects), data);
            }
        }, error => {
            setLastError(error);
            console.warn('Không thể đồng bộ dữ liệu dự án từ Firestore.', error);
            if (typeof onError === 'function') onError(error);
        });

        return unsubscribe;
    }

    window.dLegalCloudStore = {
        isEnabled: initStore,
        getAccessMode: () => accessMode,
        getLastError: () => lastErrorMessage,
        loadProjects,
        saveProjects,
        subscribeProjects
    };
})();
