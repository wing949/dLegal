import {
    deleteDoc,
    doc,
    getDoc,
    getFirestore,
    serverTimestamp,
    setDoc
} from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js';

const AVATAR_COLLECTION = 'dlegal_user_avatars';
const MAX_SOURCE_BYTES = 5 * 1024 * 1024;
const MAX_IMAGE_DATA_CHARS = 90_000;
const MAX_LISTED_IMAGE_DATA_CHARS = 24_000;
const MAX_SOURCE_PIXELS = 40_000_000;
const OUTPUT_SIZES = Object.freeze([192, 160, 128]);
const OUTPUT_QUALITIES = Object.freeze([0.86, 0.74, 0.62]);
const ACCEPTED_SOURCE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const WEBP_DATA_URL_PATTERN = /^data:image\/webp;base64,[A-Za-z0-9+/]+={0,2}$/;

let firestore = null;

function getClient() {
    const client = window.DLegalAuthClient;
    if (!client) throw new Error('Dịch vụ tài khoản chưa sẵn sàng.');
    return client;
}

function getContext(expectedUid = '') {
    const client = getClient();
    const { app } = client.init();
    const user = client.getCurrentUser();
    if (!user?.uid) throw new Error('Phiên đăng nhập không còn hiệu lực.');
    if (expectedUid && user.uid !== expectedUid) {
        throw new Error('Tài khoản đã thay đổi. Vui lòng chọn lại ảnh đại diện.');
    }
    firestore = firestore || getFirestore(app);
    return { client, db: firestore, user };
}

function avatarRef(db, uid) {
    const normalizedUid = String(uid || '').trim();
    if (!normalizedUid || normalizedUid.length > 128 || normalizedUid.includes('/')) {
        throw new Error('Mã người dùng không hợp lệ.');
    }
    return doc(db, AVATAR_COLLECTION, normalizedUid);
}

function isValidImageData(value) {
    return typeof value === 'string' && value.length >= 30 &&
        value.length <= MAX_IMAGE_DATA_CHARS && WEBP_DATA_URL_PATTERN.test(value);
}

async function loadOwnAvatar(expectedUid = '') {
    const { db, user } = getContext(expectedUid);
    const snapshot = await getDoc(avatarRef(db, user.uid));
    if (!snapshot.exists()) return '';
    const imageData = snapshot.data()?.imageData;
    return isValidImageData(imageData) ? imageData : '';
}

async function saveOwnAvatar(imageData, expectedUid = '') {
    if (!isValidImageData(imageData)) {
        throw new Error('Ảnh đại diện chưa đúng định dạng hoặc vượt quá dung lượng cho phép.');
    }
    const { db, user } = getContext(expectedUid);
    await setDoc(avatarRef(db, user.uid), {
        schemaVersion: 1,
        uid: user.uid,
        imageData,
        updatedAt: serverTimestamp()
    }, { merge: false });
    return imageData;
}

async function removeOwnAvatar(expectedUid = '') {
    const { db, user } = getContext(expectedUid);
    await deleteDoc(avatarRef(db, user.uid));
}

async function decodeSource(file) {
    if (typeof createImageBitmap === 'function') {
        const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
        return {
            drawable: bitmap,
            width: bitmap.width,
            height: bitmap.height,
            dispose: () => bitmap.close()
        };
    }

    const objectUrl = URL.createObjectURL(file);
    try {
        const image = await new Promise((resolve, reject) => {
            const element = new Image();
            element.onload = () => resolve(element);
            element.onerror = () => reject(new Error('Không thể đọc nội dung ảnh.'));
            element.src = objectUrl;
        });
        return {
            drawable: image,
            width: image.naturalWidth,
            height: image.naturalHeight,
            dispose: () => URL.revokeObjectURL(objectUrl)
        };
    } catch (error) {
        URL.revokeObjectURL(objectUrl);
        throw error;
    }
}

function renderSquareWebp(source, size, quality) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Trình duyệt không hỗ trợ xử lý ảnh đại diện.');

    const cropSize = Math.min(source.width, source.height);
    const sourceX = Math.max(0, (source.width - cropSize) / 2);
    const sourceY = Math.max(0, (source.height - cropSize) / 2);
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, size, size);
    context.drawImage(
        source.drawable,
        sourceX,
        sourceY,
        cropSize,
        cropSize,
        0,
        0,
        size,
        size
    );
    return canvas.toDataURL('image/webp', quality);
}

async function prepareImage(file, { maxImageDataChars = MAX_IMAGE_DATA_CHARS } = {}) {
    const outputLimit = Math.min(MAX_IMAGE_DATA_CHARS, Number(maxImageDataChars));
    if (!Number.isInteger(outputLimit) || outputLimit < 30) {
        throw new Error('Dung lượng ảnh đầu ra không hợp lệ.');
    }
    if (!(file instanceof Blob) || !file.size) throw new Error('Vui lòng chọn một tệp ảnh.');
    if (!ACCEPTED_SOURCE_TYPES.has(String(file.type || '').toLowerCase())) {
        throw new Error('Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP.');
    }
    if (file.size > MAX_SOURCE_BYTES) throw new Error('Ảnh gốc không được vượt quá 5 MB.');

    const source = await decodeSource(file);
    try {
        if (!source.width || !source.height || source.width * source.height > MAX_SOURCE_PIXELS) {
            throw new Error('Kích thước ảnh không hợp lệ hoặc quá lớn.');
        }
        for (const size of OUTPUT_SIZES) {
            for (const quality of OUTPUT_QUALITIES) {
                const imageData = renderSquareWebp(source, size, quality);
                if (isValidImageData(imageData) && imageData.length <= outputLimit) return imageData;
            }
        }
        throw new Error('Không thể thu nhỏ ảnh xuống dung lượng an toàn.');
    } finally {
        source.dispose();
    }
}

const DLegalProfileAvatar = Object.freeze({
    MAX_IMAGE_DATA_CHARS,
    MAX_LISTED_IMAGE_DATA_CHARS,
    MAX_SOURCE_BYTES,
    isValidImageData,
    loadOwnAvatar,
    prepareImage,
    removeOwnAvatar,
    saveOwnAvatar
});

window.DLegalProfileAvatar = DLegalProfileAvatar;

export { DLegalProfileAvatar };
export default DLegalProfileAvatar;
