/**
 * Tạo kho toàn văn các Điều đang được trích dẫn trong Quy trình Đầu tư.
 *
 * Nguồn đầu vào là các tệp văn bản đã gắn trong LEGAL_DOCS/LOCAL_DOC_FILES.
 * Kho provision không cắt độ dài; việc chia chunk cho RAG là một pipeline riêng.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const mammoth = require('mammoth');
const pdfjsLib = require('pdfjs-dist/legacy/build/pdf.mjs');
const {
    normalizeLegalDocId,
    parseLegalBasisReferences,
    createLegalProvisionKey
} = require('../assets/js/legal-basis-resolver.js');

const PROJECT_ROOT = path.join(__dirname, '..');
const ROADMAP_PATH = path.join(PROJECT_ROOT, 'assets', 'js', 'data', 'roadmap-steps.js');
const LEGAL_DOCS_PATH = path.join(PROJECT_ROOT, 'assets', 'js', 'data', 'legal-docs.js');
const OUTPUT_PATH = path.join(PROJECT_ROOT, 'assets', 'js', 'data', 'legal-provisions.js');
const REVIEW_MANIFEST_PATH = path.join(
    PROJECT_ROOT,
    'assets',
    'js',
    'data',
    'legal-provision-review-manifest.json'
);

// Một số văn bản sửa đổi đặt ngay nội dung sửa đổi trên cùng dòng với tiêu đề
// khi trích từ PDF. Chỉ chuẩn hóa trường title; content nguyên văn không bị cắt.
const PROVISION_TITLE_OVERRIDES = new Map([
    ['34/2026/NĐ-CP::article::5', 'Điều 5. Sửa đổi, bổ sung Điều 8 như sau:'],
    ['34/2026/NĐ-CP::article::6', 'Điều 6. Sửa đổi, bổ sung điểm c khoản 1 và khoản 2 Điều 9 như sau:'],
    ['34/2026/NĐ-CP::article::7', 'Điều 7. Sửa đổi, bổ sung điểm a khoản 3 và điểm c khoản 6 Điều 10 như sau:'],
    ['34/2026/NĐ-CP::article::9', 'Điều 9. Sửa đổi, bổ sung khoản 1 Điều 14 như sau:'],
    ['34/2026/NĐ-CP::article::10', 'Điều 10. Sửa đổi, bổ sung khoản 1 Điều 15 như sau:'],
    ['24/2026/TT-BXD::article::22', 'Điều 22. Sửa đổi điểm b khoản 4 Điều 2']
]);

function readJavascriptData(filePath, exportExpression) {
    const source = fs.readFileSync(filePath, 'utf8');
    const context = {};
    vm.createContext(context);
    vm.runInContext(`${source}\n;globalThis.__EXPORTED_DATA__ = ${exportExpression};`, context, {
        filename: filePath
    });
    return context.__EXPORTED_DATA__;
}

function readLegalReviewManifest(filePath = REVIEW_MANIFEST_PATH) {
    if (!fs.existsSync(filePath)) {
        return { schemaVersion: 1, documents: {} };
    }

    const manifest = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
        throw new Error(`Manifest rà soát không hợp lệ: ${path.relative(PROJECT_ROOT, filePath)}`);
    }
    return manifest;
}

function collectLawBases(value, results = []) {
    if (Array.isArray(value)) {
        value.forEach(item => collectLawBases(item, results));
        return results;
    }
    if (!value || typeof value !== 'object') return results;

    if (typeof value.law_basis === 'string' && value.law_basis.trim()) {
        results.push(value.law_basis.trim());
    }
    Object.values(value).forEach(item => collectLawBases(item, results));
    return results;
}

function cleanPageText(value) {
    const lines = String(value || '')
        .normalize('NFC')
        .replace(/\u00a0/g, ' ')
        .replace(/\r/g, '')
        .replace(/\s*(?:\d{1,4}\s+)?CÔNG BÁO\/Số\s+[\d\s+]+\/Ngày\s+\d{1,2}-\d{1,2}-\d{4}/giu, '')
        .split('\n');

    return lines
        .map(line => line.replace(/[ \t]+/g, ' ').trim())
        .filter(line => {
            if (!line) return true;
            if (/^(?:\d+\s+)?CÔNG BÁO\/Số\b/i.test(line)) return false;
            if (/^CÔNG BÁO\/Số.*Ngày\b/i.test(line)) return false;
            if (/^\d{1,4}$/.test(line)) return false;
            return true;
        })
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

function concatenatePdfItems(items) {
    let text = '';
    (Array.isArray(items) ? items : []).forEach(item => {
        text += String(item?.str || '');
        if (item?.hasEOL) text += '\n';
    });
    return cleanPageText(text);
}

function geometricPdfItems(items) {
    let text = '';
    let previous = null;

    (Array.isArray(items) ? items : []).forEach(item => {
        const value = String(item?.str || '');
        const transform = Array.isArray(item?.transform) ? item.transform : [];
        const x = Number(transform[4] || 0);
        const y = Number(transform[5] || 0);
        const fontSize = Math.max(Math.abs(Number(transform[0] || 0)), Math.abs(Number(transform[3] || 0)), Number(item?.height || 0), 1);

        if (previous && text && !text.endsWith('\n')) {
            const sameLine = Math.abs(y - previous.y) <= Math.max(fontSize, previous.fontSize) * 0.45;
            if (!sameLine) {
                text += '\n';
            } else {
                const gap = x - previous.endX;
                const needsSpace = gap > Math.max(1.25, Math.min(fontSize, previous.fontSize) * 0.16)
                    && !/\s$/.test(text)
                    && !/^[,.;:!?%)\]}]/.test(value);
                if (needsSpace) text += ' ';
            }
        }

        text += value;
        if (item?.hasEOL) text += '\n';
        previous = {
            y,
            fontSize,
            endX: x + Number(item?.width || 0)
        };
    });

    return cleanPageText(text);
}

function countArticleHeadings(text) {
    return (String(text || '').match(/(?:^|\n)\s*Điều\s+\d+[a-z]?\s*[.:-]/gimu) || []).length;
}

async function extractPdfPages(filePath, sourcePath, fileIndex) {
    const data = new Uint8Array(fs.readFileSync(filePath));
    const document = await pdfjsLib.getDocument({ data, useSystemFonts: true }).promise;
    const pages = [];

    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
        const page = await document.getPage(pageNumber);
        const content = await page.getTextContent();
        const directText = concatenatePdfItems(content.items);
        const geometricText = geometricPdfItems(content.items);
        const text = countArticleHeadings(geometricText) > countArticleHeadings(directText)
            ? geometricText
            : directText;

        pages.push({
            text,
            pageNumber,
            sourcePath,
            fileIndex
        });
    }

    return pages;
}

async function extractDocxPages(filePath, sourcePath, fileIndex) {
    const result = await mammoth.extractRawText({ path: filePath });
    return [{
        text: cleanPageText(result.value),
        pageNumber: null,
        sourcePath,
        fileIndex
    }];
}

function combinePages(pages) {
    let text = '';
    const ranges = [];

    pages.forEach(page => {
        if (text && !text.endsWith('\n')) text += '\n';
        const start = text.length;
        text += String(page.text || '').trim();
        const end = text.length;
        text += '\n';
        ranges.push({ ...page, start, end });
    });

    return { text, ranges };
}

function normalizeProvisionContent(value) {
    const lines = String(value || '')
        .normalize('NFC')
        .replace(/\u00a0/g, ' ')
        .replace(/\r/g, '')
        .split('\n')
        .map(line => line.replace(/[ \t]+/g, ' ').trim())
        .filter(Boolean);
    const paragraphs = [];

    lines.forEach(line => {
        const startsLegalBlock = /^Điều\s+\d+[a-z]?\s*[.:-]/iu.test(line)
            || /^\d+\.\s+/u.test(line)
            || /^[a-zđ]\)\s+/iu.test(line);
        if (!paragraphs.length || startsLegalBlock) {
            paragraphs.push(line);
        } else {
            paragraphs[paragraphs.length - 1] += ` ${line}`;
        }
    });

    return paragraphs.join('\n').trim();
}

function extractProvisionTitle(docId, article, content, markerHeading = '') {
    const key = createLegalProvisionKey(docId, article);
    const override = PROVISION_TITLE_OVERRIDES.get(key);
    if (override) return override;

    return String(content || '').split('\n')[0].trim()
        || String(markerHeading || '').trim();
}

function hashProvisionContent(content) {
    return crypto.createHash('sha256').update(String(content || ''), 'utf8').digest('hex');
}

function validateMachineReadableCandidate(candidate) {
    if (!candidate || typeof candidate !== 'object') return false;
    const article = String(candidate.article || '').toLowerCase();
    const content = String(candidate.content || '');
    const title = String(candidate.title || '');
    const expectedKey = createLegalProvisionKey(candidate.docId, article);
    if (!/^\d+[a-z]?$/iu.test(article)) return false;
    const headingPattern = new RegExp(`^Điều\\s+${article}\\s*[.:-]`, 'iu');

    return Boolean(
        article
        && candidate.key === expectedKey
        && candidate.sourcePath
        && content.length >= 40
        && headingPattern.test(content)
        && headingPattern.test(title)
        && !/[\u0000\uFFFD]/u.test(content)
        && candidate.checksum === hashProvisionContent(content)
    );
}

function createDocumentAggregateChecksum(docId, provisions) {
    const normalizedDocId = normalizeLegalDocId(docId);
    const rows = (Array.isArray(provisions) ? provisions : [])
        .filter(item => normalizeLegalDocId(item?.docId) === normalizedDocId)
        .slice()
        .sort((a, b) => articleSortValue(a.article) - articleSortValue(b.article))
        .map(item => `${String(item.article).toLowerCase()}:${String(item.checksum || '')}`);
    const payload = [normalizedDocId, ...rows].join('\n');
    return crypto.createHash('sha256').update(payload, 'utf8').digest('hex');
}

function normalizeArticleList(values) {
    return [...new Set((Array.isArray(values) ? values : []).map(value => String(value).toLowerCase()))]
        .sort((a, b) => articleSortValue(a) - articleSortValue(b));
}

function articleListsMatch(left, right) {
    const normalizedLeft = normalizeArticleList(left);
    const normalizedRight = normalizeArticleList(right);
    return normalizedLeft.length === normalizedRight.length
        && normalizedLeft.every((article, index) => article === normalizedRight[index]);
}

function applyLegalReviewManifest(provisions, manifest) {
    const source = Array.isArray(provisions) ? provisions : [];
    const documentApprovals = manifest?.documents && typeof manifest.documents === 'object'
        ? manifest.documents
        : {};
    const byDocument = new Map();

    source.forEach(provision => {
        const docId = normalizeLegalDocId(provision.docId);
        if (!byDocument.has(docId)) byDocument.set(docId, []);
        byDocument.get(docId).push(provision);
    });

    const approvalByDocument = new Map();
    byDocument.forEach((documentProvisions, docId) => {
        const approval = documentApprovals[docId];
        const actualArticles = documentProvisions.map(item => item.article);
        const aggregateChecksum = createDocumentAggregateChecksum(docId, documentProvisions);
        const approvalMatched = Boolean(
            approval
            && approval.status === 'approved'
            && approval.aggregateChecksum === aggregateChecksum
            && articleListsMatch(approval.articles, actualArticles)
        );
        approvalByDocument.set(docId, { approval, approvalMatched, aggregateChecksum });
    });

    return source.map(provision => {
        const docId = normalizeLegalDocId(provision.docId);
        const documentReview = approvalByDocument.get(docId) || {};
        const machineReadable = Boolean(provision.machineReadable);
        const extractionCandidateValid = validateMachineReadableCandidate(provision);
        const extractionValidated = Boolean(
            machineReadable
            && extractionCandidateValid
            && documentReview.approvalMatched
            && documentReview.approval?.extractionValidated === true
        );
        const legalReviewed = Boolean(
            extractionValidated
            && documentReview.approval?.legalReviewed === true
        );

        return {
            ...provision,
            machineReadable,
            extractionCandidateValid,
            extractionValidated,
            legalReviewed,
            verifiedVerbatim: legalReviewed,
            reviewBasis: documentReview.approvalMatched
                ? String(documentReview.approval?.reviewBasis || '')
                : '',
            reviewedBy: documentReview.approvalMatched
                ? String(documentReview.approval?.reviewedBy || manifest?.reviewedBy || '')
                : '',
            reviewedAt: documentReview.approvalMatched
                ? String(documentReview.approval?.reviewedAt || manifest?.reviewedAt || '')
                : '',
            documentAggregateChecksum: documentReview.aggregateChecksum || '',
            approvalAggregateMatched: Boolean(documentReview.approvalMatched)
        };
    });
}

function findRangeForOffset(ranges, offset) {
    return ranges.find(range => offset >= range.start && offset <= range.end)
        || ranges.find(range => offset < range.start)
        || ranges[ranges.length - 1]
        || null;
}

function isUppercaseLegalHeading(value) {
    const text = String(value || '').trim();
    const letters = text.match(/\p{L}/gu) || [];
    return letters.length > 0 && text === text.toLocaleUpperCase('vi-VN');
}

function isStructuralHeadingLine(value) {
    const line = String(value || '').replace(/[ \t]+/g, ' ').trim();
    if (!line || line.length > 180) return false;

    if (/^PHỤ LỤC(?:\s+(?:[IVXLCDM]+|\d+[A-Z]?))?(?![\p{L}\p{N}])/u.test(line)) {
        return isUppercaseLegalHeading(line);
    }
    if (/^PHẦN\s+(?:THỨ\s+)?(?:[IVXLCDM]+|\d+|NHẤT|HAI|BA|TƯ|NĂM|SÁU|BẢY|TÁM|CHÍN|MƯỜI)(?![\p{L}\p{N}])/u.test(line)) {
        return isUppercaseLegalHeading(line);
    }

    const match = line.match(/^(Chương|Mục|Phần|Tiểu mục)\s+([IVXLCDM]+|\d+[A-Z]?)(?![\p{L}\p{N}])(?:\s*[.:-]\s*|\s+)?(.*)$/u);
    if (!match) return false;
    const trailingTitle = String(match[3] || '').trim();
    return !trailingTitle || isUppercaseLegalHeading(trailingTitle);
}

function collectStructuralBoundaries(text) {
    const boundaries = [];
    const source = String(text || '');
    let lineStart = 0;

    while (lineStart <= source.length) {
        const newlineIndex = source.indexOf('\n', lineStart);
        const lineEnd = newlineIndex >= 0 ? newlineIndex : source.length;
        const line = source.slice(lineStart, lineEnd);
        if (isStructuralHeadingLine(line)) {
            const leadingWhitespace = line.match(/^[ \t]*/u)?.[0].length || 0;
            boundaries.push(lineStart + leadingWhitespace);
        }
        if (newlineIndex < 0) break;
        lineStart = newlineIndex + 1;
    }

    return boundaries;
}

function extractArticleCandidates(pages, docId) {
    const { text, ranges } = combinePages(pages);
    const markerPattern = /(?:^|\n)[ \t]*(Điều\s+(\d+[a-z]?)\s*[.:-][^\n]*)/gimu;
    const markers = [];
    const structuralBoundaries = collectStructuralBoundaries(text);
    let match;

    while ((match = markerPattern.exec(text)) !== null) {
        const headingOffset = match.index + match[0].indexOf(match[1]);
        markers.push({
            start: headingOffset,
            article: match[2].toLowerCase(),
            heading: match[1].trim()
        });
    }

    return markers.map((marker, index) => {
        const nextArticleStart = markers[index + 1]?.start || text.length;
        const nextStructuralStart = structuralBoundaries.find(offset => (
            offset > marker.start && offset < nextArticleStart
        ));
        const end = nextStructuralStart || nextArticleStart;
        const content = normalizeProvisionContent(text.slice(marker.start, end));
        const sourceStart = findRangeForOffset(ranges, marker.start);
        const sourceEnd = findRangeForOffset(ranges, Math.max(marker.start, end - 1));
        const title = extractProvisionTitle(docId, marker.article, content, marker.heading);
        const candidate = {
            key: createLegalProvisionKey(docId, marker.article),
            docId,
            locatorType: 'article',
            article: marker.article,
            title,
            content,
            sourcePath: sourceStart?.sourcePath || '',
            sourceEndPath: sourceEnd?.sourcePath || sourceStart?.sourcePath || '',
            sourceFileIndex: Number.isInteger(sourceStart?.fileIndex) ? sourceStart.fileIndex : null,
            pageStart: sourceStart?.pageNumber || null,
            pageEnd: sourceEnd?.pageNumber || sourceStart?.pageNumber || null,
            machineReadable: true,
            extractionCandidateValid: false,
            extractionValidated: false,
            legalReviewed: false,
            verifiedVerbatim: false,
            checksum: hashProvisionContent(content),
            schemaVersion: 2
        };
        candidate.extractionCandidateValid = validateMachineReadableCandidate(candidate);
        return candidate;
    }).filter(candidate => candidate.content.length >= 40);
}

function selectBestCandidate(candidates, article) {
    const matches = candidates.filter(candidate => candidate.article === String(article).toLowerCase());
    return matches.sort((a, b) => b.content.length - a.content.length)[0] || null;
}

async function extractDocumentProvisions(doc, files, requestedArticles) {
    const pdfPages = [];
    const docxPages = [];

    for (let fileIndex = 0; fileIndex < files.length; fileIndex += 1) {
        const file = files[fileIndex];
        // Vẫn giữ tệp trong thư viện để người dùng xem bản gốc, nhưng bỏ qua
        // lớp chữ PDF bị tách/kém ổn định khi đã có DOCX sạch để trích xuất.
        if (file?.extract === false) continue;
        const sourcePath = String(file?.path || '').replace(/\\/g, '/');
        const absolutePath = path.join(PROJECT_ROOT, ...sourcePath.split('/'));
        if (!sourcePath || !fs.existsSync(absolutePath)) continue;

        const extension = path.extname(sourcePath).toLowerCase();
        if (extension === '.pdf') {
            pdfPages.push(...await extractPdfPages(absolutePath, sourcePath, fileIndex));
        } else if (extension === '.docx') {
            docxPages.push(...await extractDocxPages(absolutePath, sourcePath, fileIndex));
        }
    }

    const pdfCandidates = extractArticleCandidates(pdfPages, doc.id);
    const docxCandidates = extractArticleCandidates(docxPages, doc.id);
    return requestedArticles.map(article => (
        selectBestCandidate(pdfCandidates, article)
        || selectBestCandidate(docxCandidates, article)
    )).filter(Boolean);
}

function uniqueRequestedReferences(lawBases, documents) {
    const requested = new Map();
    lawBases.forEach(basis => {
        parseLegalBasisReferences(basis, documents).forEach(reference => {
            if (!reference.docId || !reference.article) return;
            const key = createLegalProvisionKey(reference.docId, reference.article);
            if (!requested.has(key)) requested.set(key, reference);
        });
    });
    return [...requested.values()];
}

function articleSortValue(value) {
    const match = String(value || '').match(/^(\d+)([a-z]?)$/i);
    if (!match) return Number.MAX_SAFE_INTEGER;
    return Number(match[1]) * 100 + (match[2] ? match[2].toLowerCase().charCodeAt(0) - 96 : 0);
}

function assertPublishableCoverage(missing, allowPartial, outputPath = OUTPUT_PATH) {
    const missingItems = Array.isArray(missing) ? missing : [];
    if (!missingItems.length || allowPartial) return;
    throw new Error(
        `Không ghi đè ${path.relative(PROJECT_ROOT, outputPath)} vì còn thiếu ${missingItems.length} Điều. `
        + 'Chỉ dùng --allow-partial khi chủ động tạo kho tạm từ các nguồn đã trích xuất được.'
    );
}

async function main() {
    const allowPartial = process.argv.includes('--allow-partial');
    const steps = readJavascriptData(ROADMAP_PATH, 'STEPS_DATA');
    const { documents, filesByDocument } = readJavascriptData(
        LEGAL_DOCS_PATH,
        '{ documents: LEGAL_DOCS, filesByDocument: LOCAL_DOC_FILES }'
    );
    const lawBases = [...new Set(collectLawBases(steps))];
    const requested = uniqueRequestedReferences(lawBases, documents);
    const documentById = new Map(documents.map(doc => [normalizeLegalDocId(doc.id), doc]));
    const reviewManifest = readLegalReviewManifest();
    const requestedByDoc = new Map();

    requested.forEach(reference => {
        const normalizedDocId = normalizeLegalDocId(reference.docId);
        if (!requestedByDoc.has(normalizedDocId)) requestedByDoc.set(normalizedDocId, new Set());
        requestedByDoc.get(normalizedDocId).add(reference.article);
    });

    const provisions = [];
    const missing = [];
    for (const [normalizedDocId, articles] of requestedByDoc.entries()) {
        const doc = documentById.get(normalizedDocId);
        if (!doc) {
            [...articles].forEach(article => missing.push(`${normalizedDocId}::article::${article} (thiếu metadata)`));
            continue;
        }

        const files = filesByDocument[String(doc.stt)] || [];
        process.stdout.write(`Đang trích ${doc.id}: ${[...articles].join(', ')} ... `);
        const extracted = await extractDocumentProvisions(doc, files, [...articles]);
        const extractedArticles = new Set(extracted.map(item => item.article));
        [...articles].forEach(article => {
            if (!extractedArticles.has(String(article).toLowerCase())) {
                missing.push(createLegalProvisionKey(doc.id, article));
            }
        });
        provisions.push(...extracted);
        console.log(`${extracted.length}/${articles.size}`);
    }

    provisions.sort((a, b) => (
        normalizeLegalDocId(a.docId).localeCompare(normalizeLegalDocId(b.docId), 'vi')
        || articleSortValue(a.article) - articleSortValue(b.article)
    ));
    const reviewedProvisions = applyLegalReviewManifest(provisions, reviewManifest);
    const extractionValidatedCount = reviewedProvisions.filter(item => item.extractionValidated).length;
    const legalReviewedCount = reviewedProvisions.filter(item => item.legalReviewed).length;

    console.log('\nKẾT QUẢ');
    console.log(`- Căn cứ Điều duy nhất yêu cầu: ${requested.length}`);
    console.log(`- Nguồn máy đọc được: ${reviewedProvisions.length}`);
    console.log(`- Trích xuất khớp manifest: ${extractionValidatedCount}`);
    console.log(`- Đã rà soát pháp lý: ${legalReviewedCount}`);
    console.log(`- Còn thiếu: ${missing.length}`);
    if (missing.length) missing.forEach(item => console.log(`  • ${item}`));

    assertPublishableCoverage(missing, allowPartial);

    const coverageNote = missing.length
        ? `// Kho tạm có kiểm soát: ${reviewedProvisions.length}/${requested.length} Điều; ${missing.length} Điều nguồn ảnh quét/chưa trích xuất được.\n`
        : '';
    const output = `// Tệp sinh tự động bởi scripts/build-legal-provisions.js. Không chỉnh tay.\n${coverageNote}const LEGAL_PROVISIONS = ${JSON.stringify(reviewedProvisions, null, 2)};\n`;
    fs.writeFileSync(OUTPUT_PATH, output, 'utf8');
    console.log(`- Output: ${path.relative(PROJECT_ROOT, OUTPUT_PATH)}`);
}

if (require.main === module) {
    main().catch(error => {
        console.error(error);
        process.exitCode = 1;
    });
}

module.exports = {
    cleanPageText,
    concatenatePdfItems,
    geometricPdfItems,
    normalizeProvisionContent,
    isStructuralHeadingLine,
    collectStructuralBoundaries,
    extractArticleCandidates,
    extractDocumentProvisions,
    extractProvisionTitle,
    hashProvisionContent,
    validateMachineReadableCandidate,
    createDocumentAggregateChecksum,
    applyLegalReviewManifest,
    readLegalReviewManifest,
    uniqueRequestedReferences,
    assertPublishableCoverage
};
