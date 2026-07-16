const fs = require('fs');
const path = require('path');

const PROJECT_ROOT = path.join(__dirname, '..');
const ORIGINAL_JS_FILE = path.join(PROJECT_ROOT, 'assets', 'js', 'data', 'legal-basis-extracts.js');
const PDF_JSON_FILE = path.join(PROJECT_ROOT, 'assets', 'js', 'data', 'legal-basis-extracts-from-pdf.json');

function main() {
    // 1. Read existing js file content
    let originalExtracts = [];
    if (fs.existsSync(ORIGINAL_JS_FILE)) {
        const content = fs.readFileSync(ORIGINAL_JS_FILE, 'utf8');
        // Extract array from "const LEGAL_BASIS_EXTRACTS = [...];"
        const jsonMatch = content.match(/const\s+LEGAL_BASIS_EXTRACTS\s*=\s*([\s\S]*?);/);
        if (jsonMatch) {
            try {
                originalExtracts = JSON.parse(jsonMatch[1]);
                console.log(`Đọc thành công ${originalExtracts.length} trích đoạn cũ.`);
            } catch (err) {
                console.error('Lỗi parse JSON từ file js cũ:', err.message);
            }
        }
    }

    // 2. Read PDF extracted JSON
    let pdfExtracts = [];
    if (fs.existsSync(PDF_JSON_FILE)) {
        try {
            pdfExtracts = JSON.parse(fs.readFileSync(PDF_JSON_FILE, 'utf8'));
            console.log(`Đọc thành công ${pdfExtracts.length} trích đoạn mới từ PDF.`);
        } catch (err) {
            console.error('Lỗi parse JSON mới từ PDF:', err.message);
        }
    }

    // 3. Merge them based on unique key
    const uniqueMap = new Map();

    // Add original extracts first
    for (const item of originalExtracts) {
        if (item && item.key) {
            const normalizedKey = item.key.toLowerCase().replace(/\s+/g, ' ').trim();
            uniqueMap.set(normalizedKey, item);
        }
    }

    // Bản trích xuất mới thay thế entry cũ cùng khóa để loại bỏ bản bị cắt/hỏng spacing.
    let addedCount = 0;
    let replacedCount = 0;
    for (const item of pdfExtracts) {
        if (item && item.key) {
            const normalizedKey = item.key.toLowerCase().replace(/\s+/g, ' ').trim();
            if (uniqueMap.has(normalizedKey)) replacedCount++;
            else addedCount++;
            uniqueMap.set(normalizedKey, item);
        }
    }

    const mergedList = [...uniqueMap.values()];
    console.log(`Tổng số trích đoạn sau khi merge: ${mergedList.length} (thêm ${addedCount}, thay thế ${replacedCount}).`);

    // 4. Save back to legal-basis-extracts.js
    const outputContent = `const LEGAL_BASIS_EXTRACTS = ${JSON.stringify(mergedList, null, 4)};\n`;
    fs.writeFileSync(ORIGINAL_JS_FILE, outputContent, 'utf8');
    console.log(`Đã lưu kết quả thành công vào ${ORIGINAL_JS_FILE}`);
}

main();
