/**
 * Script trích xuất nội dung từ các file PDF pháp luật
 * Dùng pdfjs-dist (Mozilla) để đọc PDF
 * Tách theo cấu trúc Điều/Khoản/Phụ lục
 * Output: legal-basis-extracts-from-pdf.json
 */
const fs = require('fs');
const path = require('path');
const pdfjsLib = require('pdfjs-dist/legacy/build/pdf.mjs');

const PROJECT_ROOT = path.join(__dirname, '..');
const PDF_ROOT = path.join(PROJECT_ROOT, 'Tai_lieu_phap_ly_du_an');
const OUTPUT_FILE = path.join(PROJECT_ROOT, 'assets', 'js', 'data', 'legal-basis-extracts-from-pdf.json');

function extractDocIdFromFilename(filename) {
    const base = path.basename(filename, '.pdf');
    const cleaned = base.replace(/_\d+$/, '');
    const match = cleaned.match(/^(\d+)_(\d{4})_([\w-]+)/);
    if (match) {
        let type = match[3]
            .replace(/_.*$/, '')  // Remove extra suffixes like _Luat_Xay_dung
            .replace('ND-CP', 'NĐ-CP')
            .replace('NQ-CP', 'NQ-CP')
            .replace('TT-BXD', 'TT-BXD')
            .replace('TT-BTC', 'TT-BTC');
        return `${match[1]}/${match[2]}/${type}`;
    }
    const qcMatch = cleaned.match(/^(QCVN|TCVN)_(.+)/);
    if (qcMatch) {
        return `${qcMatch[1]} ${qcMatch[2].replace(/_/g, ' ')}`;
    }
    return cleaned.replace(/_/g, '/');
}

async function extractTextFromPDF(filePath) {
    const data = new Uint8Array(fs.readFileSync(filePath));
    const doc = await pdfjsLib.getDocument({ data, useSystemFonts: true }).promise;
    let fullText = '';
    for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const content = await page.getTextContent();
        const pageText = content.items
            .map(item => `${item.str || ''}${item.hasEOL ? '\n' : ''}`)
            .join('');
        fullText += pageText + '\n';
    }
    return fullText;
}

function splitByArticles(text, docId, sourceId = '') {
    const extracts = [];
    text = text
        .normalize('NFC')
        .replace(/\r\n/g, '\n')
        .replace(/\r/g, '\n')
        .replace(/\s*(?:\d{1,4}\s+)?CÔNG BÁO\/Số\s+[\d\s+]+\/Ngày\s+\d{1,2}-\d{1,2}-\d{4}/giu, '');

    // Chỉ nhận tiêu đề Điều ở đầu dòng để tránh Điều được trích dẫn trong nội dung.
    const articlePattern = /(?:^|\n)[ \t]*(Điều\s+\d+[a-z]?\s*[.:-]\s*[^\n]{3,160})/gimu;
    const matches = [...text.matchAll(articlePattern)];

    if (matches.length > 0) {
        for (let i = 0; i < matches.length; i++) {
            const startIdx = matches[i].index;
            const endIdx = i < matches.length - 1 ? matches[i + 1].index : text.length;
            const articleText = text.slice(startIdx, endIdx).trim();
            const titleMatch = articleText.match(/^(Điều\s+\d+[a-z]?\s*[.:-]\s*[^\n]{3,160})/iu);
            const title = titleMatch ? titleMatch[1].trim().replace(/\s+/g, ' ') : '';
            const content = articleText.trim();

            if (content.length > 60 && title) {
                extracts.push({
                    key: `${title} ${docId}`.trim(),
                    docId,
                    title: `${docId} - ${title}`,
                    content
                });
            }
        }
    }

    // Phụ lục
    const appPattern = /(PHỤ\s+LỤC\s+[IVXLCDM\d]+[^.\n]{0,80})/gi;
    const appMatches = [...text.matchAll(appPattern)];
    for (let i = 0; i < appMatches.length; i++) {
        const startIdx = appMatches[i].index;
        const endIdx = i < appMatches.length - 1 ? appMatches[i + 1].index : text.length;
        const appText = text.slice(startIdx, endIdx).trim();
        const appTitle = appMatches[i][1].trim().replace(/\s+/g, ' ');
        if (appText.length > 80) {
            extracts.push({
                key: `${appTitle} ${docId}`.trim(),
                docId,
                title: `${docId} - ${appTitle}`,
                content: appText.trim()
            });
        }
    }

    // Fallback: toàn văn trích nếu không tách được Điều
    if (extracts.length === 0 && text.trim().length > 100) {
        extracts.push({
            key: `Nội dung ${docId}${sourceId ? ` ${sourceId}` : ''}`,
            docId,
            title: `${docId} - Toàn văn (trích)`,
            content: text.trim()
        });
    }
    return extracts;
}

function findPDFs(dir) {
    const results = [];
    for (const item of fs.readdirSync(dir)) {
        const fullPath = path.join(dir, item);
        const stat = fs.statSync(fullPath);
        if (stat.isDirectory()) results.push(...findPDFs(fullPath));
        else if (item.toLowerCase().endsWith('.pdf')) results.push(fullPath);
    }
    return results;
}

async function main() {
    const pdfFiles = findPDFs(PDF_ROOT);
    console.log(`Tìm thấy ${pdfFiles.length} file PDF\n`);
    const allExtracts = [];
    let ok = 0, fail = 0;

    for (const pdfPath of pdfFiles) {
        const filename = path.basename(pdfPath);
        const docId = extractDocIdFromFilename(filename);
        try {
            const text = await extractTextFromPDF(pdfPath);
            if (text.trim().length < 50) {
                console.log(`⚠️ ${filename} — quá ngắn, bỏ qua`);
                continue;
            }
            const extracts = splitByArticles(text, docId, filename);
            allExtracts.push(...extracts);
            ok++;
            console.log(`✅ ${filename} → ${extracts.length} trích đoạn`);
        } catch (err) {
            fail++;
            console.error(`❌ ${filename} — ${err.message}`);
        }
    }

    // Loại trùng
    const map = new Map();
    for (const e of allExtracts) {
        const k = e.key.toLowerCase().replace(/\s+/g, ' ');
        if (!map.has(k)) map.set(k, e);
    }
    const unique = [...map.values()];
    fs.writeFileSync(OUTPUT_FILE, JSON.stringify(unique, null, 2), 'utf8');

    console.log('\n' + '═'.repeat(60));
    console.log(`📊 TỔNG KẾT:`);
    console.log(`   Thành công: ${ok}/${pdfFiles.length}`);
    console.log(`   Lỗi: ${fail}`);
    console.log(`   Tổng trích đoạn (unique): ${unique.length}`);
    console.log(`   Output: ${OUTPUT_FILE}`);
    console.log('═'.repeat(60));
}

main().catch(console.error);
