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

function createStore({ user = null, member = null, projects = [{ id: 1 }], exists = true, revision = 0 } = {}) {
    let readCount = 0;
    let writeCount = 0;
    const storageWrites = [];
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
        collection: collectionName => ({
            doc: uid => ({
                set: async () => {},
                async get() {
                    if (collectionName !== 'dlegal_workspace_members' || !member || member.uid !== uid) {
                        return { exists: false, data: () => undefined };
                    }
                    return { exists: true, data: () => ({ ...member }) };
                }
            }),
            where: () => ({ get: async () => ({ docs: [] }) }),
            add: async () => {}
        })
    };
    const storage = {
        ref(storagePath) {
            return {
                async put(file, metadata) {
                    storageWrites.push({ storagePath, file, metadata });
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
        getStorageWrites: () => storageWrites.slice(),
        getDocumentState: () => JSON.parse(JSON.stringify(documentState))
    };
}

function workspaceMember(user, role = 'viewer', status = 'active') {
    return {
        uid: user.uid,
        email: user.email,
        normalizedEmail: user.email,
        displayName: user.displayName || 'Thành viên',
        role,
        status,
        emailVerified: true,
        mfaEnrolled: false
    };
}

async function run() {
    const signedOut = createStore();
    const signedOutLoad = await signedOut.store.loadProjects();
    assert.equal(signedOutLoad.ok, false);
    assert.equal(signedOutLoad.reason, 'signed-out');
    assert.equal(signedOut.getReadCount(), 0, 'Không được đọc Firestore khi chưa đăng nhập');
    for (const method of [
        'makeWorkItemId', 'subscribeProjectWorkItems', 'subscribeAllProjectWorkItems',
        'assignWorkItem', 'uploadWorkItemFile', 'discardWorkItemDraftFiles',
        'checkInWorkItem', 'reopenWorkItem', 'saveWorkItemDocument', 'loadWorkItemHistory',
        'getWorkItemFileUrl', 'listAssignableMembers', 'subscribeOrganizations',
        'saveOrganization', 'archiveOrganization'
    ]) {
        assert.equal(typeof signedOut.store[method], 'function', `Thiếu cloud-store contract ${method}`);
    }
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

    const ownerUser = makeUser({ email: 'owner@dacvn.com.vn', provider: 'password' });
    const owner = createStore({
        user: ownerUser,
        member: workspaceMember(ownerUser, 'owner'),
        projects: Array.from({ length: 11 }, (_, index) => ({ id: index + 1 })),
        revision: 4
    });
    const ownerProfile = await owner.store.getAccessProfile(ownerUser, true);
    assert.equal(ownerProfile.canRead, true);
    assert.equal(ownerProfile.canEdit, true);
    assert.equal(ownerProfile.canAdmin, true);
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

    const conflict = createStore({ user: editorUser, member: editorMember, revision: 5 });
    const conflictSave = await conflict.store.saveProjects([{ id: 1 }], 4);
    assert.equal(conflictSave.ok, false, 'Revision cũ phải bị từ chối');
    assert.equal(conflictSave.reason, 'conflict');
    assert.equal(conflict.getWriteCount(), 0, 'Xung đột không được ghi đè document');

    const empty = createStore({ user: ownerUser, member: workspaceMember(ownerUser, 'owner'), projects: [] });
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
