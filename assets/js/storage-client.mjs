import { getApp, getApps, initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js';
import { getStorage, ref, uploadBytes } from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-storage.js';

const CLIENT_APP_NAME = 'dlegal-client';

function getModularApp() {
    const config = window.DLEGAL_FIREBASE_CONFIG;
    if (!config?.apiKey || !config?.projectId) throw new Error('Thiếu cấu hình Firebase.');
    return getApps().find(item => item.name === CLIENT_APP_NAME)
        || initializeApp(config, CLIENT_APP_NAME);
}

export async function uploadModularStorageFile({ storagePath, file, customMetadata = {} }) {
    const app = getModularApp();
    const auth = getAuth(app);
    const storage = getStorage(app);
    const storageRef = ref(storage, storagePath);

    const currentUser = auth.currentUser;
    if (!currentUser) {
        throw new Error('Bạn chưa xác thực phiên làm việc. Vui lòng đăng nhập lại.');
    }

    const metadata = {
        contentType: file.type,
        customMetadata: {
            ...customMetadata,
            uploaderUid: currentUser.uid
        }
    };

    const snapshot = await uploadBytes(storageRef, file, metadata);
    return {
        fullPath: snapshot.metadata.fullPath,
        name: snapshot.metadata.name,
        size: snapshot.metadata.size,
        contentType: snapshot.metadata.contentType
    };
}

window.DLEGAL_STORAGE_CLIENT = Object.freeze({
    uploadFile: uploadModularStorageFile
});
