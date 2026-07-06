(function () {
    const STATE_DOC_PATH = 'dlegal/app_state';
    const CLOUD_TIMEOUT_MS = 6500;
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
            accessMode = 'public';
            setLastError(error);
            console.warn('Firebase Auth chưa sẵn sàng; chuyển sang đồng bộ Firestore công khai có giới hạn rules.', error);
            return true;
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
        if (!await ensureCloudAccess()) return null;

        try {
            return await withTimeout(db.doc(STATE_DOC_PATH).get().then(snapshot => {
                if (!snapshot.exists) return null;
                const data = snapshot.data() || {};
                return Array.isArray(data.projects) ? cloneProjects(data.projects) : null;
            }), null);
        } catch (error) {
            setLastError(error);
            console.warn('Không thể tải dữ liệu dự án từ Firestore.', error);
            return null;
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
