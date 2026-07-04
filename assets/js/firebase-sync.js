(function () {
    const STATE_DOC_PATH = 'dlegal/app_state';
    const CLOUD_TIMEOUT_MS = 6500;
    let db = null;
    let unsubscribe = null;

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

    async function ensureSignedIn() {
        const firebase = getFirebase();
        if (!initStore()) return false;

        const auth = firebase.auth();
        if (auth.currentUser) return true;

        try {
            await auth.signInAnonymously();
            return true;
        } catch (error) {
            console.warn('Không thể đăng nhập ẩn danh để đồng bộ Firestore.', error);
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
        if (!await ensureSignedIn()) return null;

        return withTimeout(
            db.doc(STATE_DOC_PATH).get().then(snapshot => {
                if (!snapshot.exists) return null;
                const data = snapshot.data() || {};
                return Array.isArray(data.projects) ? cloneProjects(data.projects) : null;
            }),
            null
        );
    }

    async function saveProjects(projects) {
        if (!await ensureSignedIn()) return false;

        const firebase = getFirebase();
        const payload = {
            schemaVersion: 1,
            projects: cloneProjects(projects),
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        };

        return withTimeout(
            db.doc(STATE_DOC_PATH).set(payload, { merge: true }).then(() => true),
            false
        );
    }

    function subscribeProjects(onProjects, onError) {
        const firebase = getFirebase();
        if (!initStore() || !firebase.auth().currentUser) return () => {};
        if (unsubscribe) unsubscribe();

        unsubscribe = db.doc(STATE_DOC_PATH).onSnapshot(snapshot => {
            if (!snapshot.exists) return;
            const data = snapshot.data() || {};
            if (Array.isArray(data.projects)) {
                onProjects(cloneProjects(data.projects), data);
            }
        }, error => {
            console.warn('Không thể đồng bộ dữ liệu dự án từ Firestore.', error);
            if (typeof onError === 'function') onError(error);
        });

        return unsubscribe;
    }

    window.dLegalCloudStore = {
        isEnabled: initStore,
        loadProjects,
        saveProjects,
        subscribeProjects
    };
})();
