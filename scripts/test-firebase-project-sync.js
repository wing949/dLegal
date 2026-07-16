const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const syncSource = fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'firebase-sync.js'), 'utf8');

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

function createStore({ user = null, projects = [{ id: 1 }], exists = true, revision = 0 } = {}) {
    let readCount = 0;
    let writeCount = 0;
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
        collection: () => ({
            doc: () => ({ set: async () => {} }),
            where: () => ({ get: async () => ({ docs: [] }) }),
            add: async () => {}
        })
    };
    const app = { name: 'dlegal-client', auth: () => auth, firestore: () => db };
    function authFactory() { return auth; }
    authFactory.GoogleAuthProvider = function GoogleAuthProvider() {
        this.setCustomParameters = () => {};
    };
    function firestoreFactory() { return db; }
    firestoreFactory.FieldValue = { serverTimestamp: () => ({}) };
    firestoreFactory.Timestamp = { fromMillis: value => value };
    const firebase = {
        apps: [],
        auth: authFactory,
        firestore: firestoreFactory,
        initializeApp() {
            this.apps.push(app);
            return app;
        }
    };
    const window = {
        firebase,
        DLEGAL_FIREBASE_CONFIG: { apiKey: 'test', projectId: 'test' },
        DLEGAL_AUTH_CONFIG: { bootstrapOwnerEmail: 'wing949@gmail.com' },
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
        setTimeout: window.setTimeout,
        clearTimeout
    });
    vm.runInContext(syncSource, context, { filename: 'firebase-sync.js' });
    return {
        store: window.dLegalCloudStore,
        auth,
        getReadCount: () => readCount,
        getWriteCount: () => writeCount,
        getDocumentState: () => JSON.parse(JSON.stringify(documentState))
    };
}

async function run() {
    const signedOut = createStore();
    const signedOutLoad = await signedOut.store.loadProjects();
    assert.equal(signedOutLoad.ok, false);
    assert.equal(signedOutLoad.reason, 'signed-out');
    assert.equal(signedOut.getReadCount(), 0, 'Không được đọc Firestore khi chưa đăng nhập');

    const ownerUser = makeUser({ email: 'wing949@gmail.com' });
    const owner = createStore({
        user: ownerUser,
        projects: Array.from({ length: 11 }, (_, index) => ({ id: index + 1 })),
        revision: 4
    });
    const ownerProfile = await owner.store.getAccessProfile(ownerUser, true);
    assert.equal(ownerProfile.isBootstrapOwner, true);
    assert.equal(ownerProfile.canRead, true);
    assert.equal(ownerProfile.canEdit, true);
    const ownerLoad = await owner.store.loadProjects();
    assert.equal(ownerLoad.ok, true);
    assert.equal(ownerLoad.projects.length, 11);
    assert.equal(ownerLoad.revision, 4);

    const wrongProvider = makeUser({ email: 'wing949@gmail.com', provider: 'password' });
    const wrongProviderStore = createStore({ user: wrongProvider });
    const wrongProviderProfile = await wrongProviderStore.store.getAccessProfile(wrongProvider, true);
    assert.equal(wrongProviderProfile.canRead, false, 'Cùng email nhưng sai provider phải bị từ chối');

    const outsiderUser = makeUser({ email: 'other@example.com' });
    const outsider = createStore({ user: outsiderUser });
    const outsiderLoad = await outsider.store.loadProjects();
    assert.equal(outsiderLoad.ok, false);
    assert.equal(outsiderLoad.reason, 'forbidden');
    assert.equal(outsider.getReadCount(), 0, 'Tài khoản ngoài workspace không được đọc document');

    const memberUser = makeUser({ email: 'member@example.com', claims: { dlegalWorkspaceMember: true } });
    const member = createStore({ user: memberUser });
    assert.equal((await member.store.getAccessProfile(memberUser)).canRead, true);
    const memberSave = await member.store.saveProjects([{ id: 1 }], 0);
    assert.equal(memberSave.ok, false, 'Thành viên chỉ đọc không được ghi');
    assert.equal(memberSave.reason, 'forbidden');
    assert.equal(member.getWriteCount(), 0);

    const editorUser = makeUser({ email: 'editor@example.com', claims: { dlegalRiskEditor: true } });
    const editor = createStore({ user: editorUser, revision: 2 });
    const editorSave = await editor.store.saveProjects([{ id: 1 }, { id: 2 }], 2);
    assert.equal(editorSave.ok, true);
    assert.equal(editorSave.revision, 3);
    assert.equal(editor.getWriteCount(), 1);
    assert.equal(editor.getDocumentState().revision, 3);
    assert.equal(editor.getDocumentState().projects.length, 2);

    const conflict = createStore({ user: editorUser, revision: 5 });
    const conflictSave = await conflict.store.saveProjects([{ id: 1 }], 4);
    assert.equal(conflictSave.ok, false, 'Revision cũ phải bị từ chối');
    assert.equal(conflictSave.reason, 'conflict');
    assert.equal(conflict.getWriteCount(), 0, 'Xung đột không được ghi đè document');

    const empty = createStore({ user: ownerUser, projects: [] });
    const emptyLoad = await empty.store.loadProjects();
    assert.equal(emptyLoad.ok, true, 'Danh sách rỗng hợp lệ chỉ sau một lần đọc Firestore thành công');
    assert.deepEqual(emptyLoad.projects, []);

    const coreSource = fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'core.js'), 'utf8');
    assert(!coreSource.includes("localStorage.getItem(PROJECTS_STORAGE_KEY)"), 'Không được nạp cache chung cũ trên máy mới');
    assert(!coreSource.includes('localStorage.setItem(PROJECTS_STORAGE_KEY'), 'Không được lưu dữ liệu dự án dùng chung vào localStorage');
    assert(coreSource.includes('clearLegacyProjectCaches()'), 'Phải xóa cache dự án cũ khi khởi tạo và đổi phiên');
    assert(coreSource.includes('!canEditProjectWorkspace()'), 'Ghi Firestore phải bị chặn ở client khi không có quyền sửa');

    console.log('Firebase project sync tests passed.');
}

run().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
