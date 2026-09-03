const fs = require('fs');
const path = require('path');
const https = require('https');
const os = require('os');

function getAccessToken() {
    const configPath = path.join(os.homedir(), '.config', 'configstore', 'firebase-tools.json');
    if (!fs.existsSync(configPath)) {
        throw new Error('Không tìm thấy tệp xác thực Firebase CLI (~/.config/configstore/firebase-tools.json). Hãy chạy `npx firebase login` trước.');
    }
    const data = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    const token = data.tokens?.access_token;
    if (!token) throw new Error('Phiên đăng nhập Firebase CLI đã hết hạn. Hãy chạy `npx firebase login` để đăng nhập lại.');
    return token;
}

function requestGcs(method, path, body, token) {
    return new Promise((resolve, reject) => {
        const req = https.request({
            hostname: 'storage.googleapis.com',
            port: 443,
            path: path,
            method: method,
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        }, (res) => {
            let data = '';
            res.on('data', chunk => { data += chunk; });
            res.on('end', () => {
                try {
                    const parsed = JSON.parse(data);
                    resolve({ status: res.statusCode, body: parsed });
                } catch (e) {
                    resolve({ status: res.statusCode, raw: data });
                }
            });
        });
        req.on('error', reject);
        if (body) req.write(JSON.stringify(body));
        req.end();
    });
}

async function main() {
    const token = getAccessToken();
    const projectId = 'dlegal-7678-c7a28';
    const projectNumber = '6864291925';

    console.log(`🔍 Đang quét các Storage Bucket của dự án Firebase: ${projectId}...`);
    const listRes1 = await requestGcs('GET', `/storage/v1/b?project=${projectId}`, null, token);
    const listRes2 = await requestGcs('GET', `/storage/v1/b?project=${projectNumber}`, null, token);

    const items = [...(listRes1.body?.items || []), ...(listRes2.body?.items || [])];
    const bucketNames = [...new Set(items.map(b => b.name))];

    if (bucketNames.length === 0) {
        console.error('\n⚠️ CHƯA KHỞI TẠO FIREBASE STORAGE!');
        console.error('Hãy truy cập: https://console.firebase.google.com/project/dlegal-7678-c7a28/storage');
        console.error('Sau đó bấm "Get Started" -> Chọn "Production mode" -> Bấm "Done".');
        console.error('Sau khi tạo xong, chạy lại `npm run setup:storage-cors` để bật CORS tự động.');
        process.exit(1);
    }

    console.log(`Found ${bucketNames.length} bucket(s):`, bucketNames);

    const corsRules = [
        {
            origin: [
                'https://legal.dacvn.top',
                'https://legal.dinco.app',
                'http://localhost:3000',
                'http://127.0.0.1:3000',
                'http://localhost:4173',
                'http://127.0.0.1:4173'
            ],
            method: ['GET', 'PUT', 'POST', 'DELETE', 'HEAD', 'OPTIONS'],
            responseHeader: ['Content-Type', 'x-goog-resumable', 'x-goog-meta-*', 'x-goog-if-generation-match', 'Authorization'],
            maxAgeSeconds: 3600
        }
    ];

    for (const bucketName of bucketNames) {
        console.log(`\n⚙️ Đang áp dụng quy tắc CORS cho Bucket: ${bucketName}...`);
        const patchRes = await requestGcs('PATCH', `/storage/v1/b/${bucketName}?fields=name,cors`, { cors: corsRules }, token);
        if (patchRes.status >= 200 && patchRes.status < 300) {
            console.log(`✅ THÀNH CÔNG! Đã bật CORS cho Bucket: ${bucketName}`);
        } else {
            console.error(`❌ Lỗi khi cập nhật CORS cho ${bucketName}:`, patchRes.body);
        }
    }
}

main().catch(err => {
    console.error('Lỗi khi cài đặt Storage CORS:', err.message || err);
    process.exit(1);
});
