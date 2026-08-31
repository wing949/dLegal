import { getApp, getApps, initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js';
import { deleteObject, getDownloadURL, getStorage, ref, uploadBytes } from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-storage.js';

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
    let downloadUrl = '';
    let lastError = null;
    for (let attempt = 0; attempt < 2 && !downloadUrl; attempt += 1) {
        try {
            downloadUrl = await getDownloadURL(snapshot.ref);
        } catch (err) {
            lastError = err;
        }
    }
    if (!downloadUrl) {
        try { await deleteObject(snapshot.ref); } catch (cleanupError) {
            console.warn('Không thể dọn tệp Storage sau khi thiếu download URL.', cleanupError);
        }
        throw lastError || new Error('Không thể lấy liên kết tải ảnh từ Storage.');
    }

    return {
        fullPath: snapshot.metadata.fullPath,
        name: snapshot.metadata.name,
        size: snapshot.metadata.size,
        contentType: snapshot.metadata.contentType,
        downloadUrl,
        dataUrl: '',
        url: downloadUrl
    };
}

export async function deleteModularStorageFile(storagePath) {
    if (!storagePath) return false;
    const app = getModularApp();
    const storage = getStorage(app);
    await deleteObject(ref(storage, storagePath));
    return true;
}

export async function getModularStorageDownloadURL(storagePath) {
    if (!storagePath) return '';
    try {
        const app = getModularApp();
        const storage = getStorage(app);
        const storageRef = ref(storage, storagePath);
        return await getDownloadURL(storageRef);
    } catch (err) {
        console.warn('Không thể lấy download URL.', err);
        return '';
    }
}

window.DLEGAL_STORAGE_CLIENT = Object.freeze({
    uploadFile: uploadModularStorageFile,
    getDownloadURL: getModularStorageDownloadURL,
    deleteFile: deleteModularStorageFile
});
