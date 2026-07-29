const path = require('node:path');
const {
    LEGAL_DOCS,
    LOCAL_DOC_FILES
} = require('../assets/js/data/legal-docs');

const DOCUMENT_DELIVERY_PATTERN = /(?:^|[^\p{L}\p{N}])(?:gửi|gởi|gui|goi|tải|tai|download|mở|mo|lấy|lay|đưa\s+(?:tôi|mình)|dua\s+(?:toi|minh)|cho\s+(?:tôi|mình)|cho\s+(?:toi|minh)|xin\s+file|cần\s+file|can\s+file|đường\s+dẫn|duong\s+dan|link)(?=$|[^\p{L}\p{N}])/iu;
const DOCUMENT_KIND_PATTERN = /\b(?:luat|nghi dinh|thong tu|nghi quyet|quyet dinh|qcvn|tcvn|quy chuan|tieu chuan)\b/i;
const TEMPLATE_SPECIFIC_PATTERN = /\b(?:mau|bieu mau|to trinh|phu luc)\b/i;
const FULL_DOCUMENT_PATTERN = /\b(?:toan van|van ban|ban pdf|ban docx|file goc)\b/i;
const ADVICE_REQUEST_PATTERN = /\b(?:cho toi biet|cho minh biet|giai thich|quy dinh gi|noi dung gi|la gi|tu van|phan tich)\b/i;
const APPLICATION_CONTEXT_PATTERN = /\b(?:dau viec|check in|checkin|nguoi phu trach|deadline|tien do|revision|cua du an|trong du an|du an\s+d?\d{4}|ho so\s+(?:du an|dau viec|da check in))\b/i;
const SEARCH_STOP_WORDS = new Set([
    'gui', 'goi', 'tai', 'download', 'mo', 'lay', 'dua', 'cho', 'toi', 'minh', 'xin', 'can',
    'file', 'duong', 'dan', 'link', 'so', 'van', 'ban', 'toan', 'goc', 'ban'
]);
const SAFE_FILE_EXTENSIONS = new Set(['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.csv', '.md']);

function normalizeSearchText(value) {
    return String(value || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function normalizeDocumentCode(value) {
    return normalizeSearchText(value).replace(/\s+/g, '');
}

function looksLikeDocumentCode(value) {
    const compact = normalizeDocumentCode(value);
    return (
        /(?:qcvn|tcvn)\d{1,5}\d{4}[a-z0-9]{2,12}/i.test(compact)
        || /\d{1,4}\d{4}(?:qh\d{1,2}|ndcp|nqcp|tt[a-z0-9]{2,12}|qd[a-z0-9]{2,12})/i.test(compact)
    );
}

function containsExactDocumentCode(normalizedQuestion, documentId) {
    const codeTokens = normalizeSearchText(documentId).split(' ').filter(Boolean);
    if (!codeTokens.length) return false;
    const codePattern = codeTokens.join('\\s*');
    return new RegExp(`(?:^|[^a-z0-9])${codePattern}(?=$|[^a-z0-9])`, 'i')
        .test(normalizedQuestion);
}

function normalizeDocument(doc) {
    if (!doc || typeof doc !== 'object') return null;
    const stt = Number(doc.stt);
    const id = String(doc.id || '').trim();
    const title = String(doc.title || '').trim();
    if (!Number.isInteger(stt) || stt <= 0 || !id || !title) return null;
    return Object.freeze({
        stt,
        id,
        type: String(doc.type || '').trim(),
        title,
        field: String(doc.field || '').trim(),
        issueDate: String(doc.issue_date || '').trim(),
        effectiveDate: String(doc.effective_date || '').trim(),
        status: String(doc.status || '').trim(),
        summary: String(doc.summary || '').trim()
    });
}

function normalizeDocumentFile(file) {
    if (!file || typeof file !== 'object') return null;
    const label = String(file.label || '').trim();
    const rawPath = String(file.path || '').trim().replace(/\\/g, '/');
    if (!label || !rawPath.startsWith('Tai_lieu_phap_ly_du_an/')) return null;
    if (/%[0-9a-f]{2}/i.test(rawPath)) return null;
    if (rawPath.includes('\0') || rawPath.split('/').some(segment => segment === '..' || segment === '.')) return null;
    if (!SAFE_FILE_EXTENSIONS.has(path.posix.extname(rawPath).toLowerCase())) return null;
    return Object.freeze({ label, path: rawPath });
}

const TRUSTED_LEGAL_DOCUMENTS = Object.freeze(Array.from(
    (Array.isArray(LEGAL_DOCS) ? LEGAL_DOCS : [])
        .map(normalizeDocument)
        .filter(Boolean)
        .reduce((documentsByCode, document) => {
            const documentCode = normalizeDocumentCode(document.id);
            if (!documentsByCode.has(documentCode)) {
                documentsByCode.set(documentCode, document);
            }
            return documentsByCode;
        }, new Map())
        .values()
));

function getDocumentFiles(document) {
    const files = LOCAL_DOC_FILES && typeof LOCAL_DOC_FILES === 'object'
        ? LOCAL_DOC_FILES[String(document?.stt)] || []
        : [];
    return Array.from(
        files
            .map(normalizeDocumentFile)
            .filter(Boolean)
            .reduce((filesByPath, file) => {
                if (!filesByPath.has(file.path)) filesByPath.set(file.path, file);
                return filesByPath;
            }, new Map())
            .values()
    );
}

function getPreferredDocumentFile(document) {
    const files = getDocumentFiles(document);
    return files.find(file => path.posix.extname(file.path).toLowerCase() === '.pdf') || files[0] || null;
}

function tokenizeDocumentQuery(normalizedQuestion) {
    return normalizedQuestion
        .split(' ')
        .map(token => token.trim())
        .filter(token => token.length >= 2 && !SEARCH_STOP_WORDS.has(token));
}

function scoreDocument(document, tokens) {
    const normalizedId = normalizeSearchText(document.id);
    const normalizedTitle = normalizeSearchText(`${document.type} ${document.title} ${document.field}`);
    return tokens.reduce((score, token) => {
        if (normalizedId.split(' ').includes(token)) return score + 5;
        if (normalizedTitle.split(' ').includes(token)) return score + 2;
        if (normalizedTitle.includes(token)) return score + 1;
        return score;
    }, 0);
}

function findLegalDocumentRequest(question) {
    const rawQuestion = String(question || '').toLowerCase().normalize('NFC');
    const normalizedQuestion = normalizeSearchText(question);
    if (
        !normalizedQuestion
        || !DOCUMENT_DELIVERY_PATTERN.test(rawQuestion)
        || ADVICE_REQUEST_PATTERN.test(normalizedQuestion)
    ) {
        return { requested: false, matches: [], explicitCode: false };
    }
    if (
        TEMPLATE_SPECIFIC_PATTERN.test(normalizedQuestion)
        && !FULL_DOCUMENT_PATTERN.test(normalizedQuestion)
    ) {
        return { requested: false, matches: [], explicitCode: false };
    }

    const exactMatches = TRUSTED_LEGAL_DOCUMENTS.filter(document => (
        containsExactDocumentCode(normalizedQuestion, document.id)
    ));
    if (exactMatches.length) {
        return {
            requested: true,
            matches: exactMatches.slice(0, 3),
            explicitCode: true
        };
    }

    const explicitCode = looksLikeDocumentCode(normalizedQuestion);
    if (explicitCode) {
        return { requested: true, matches: [], explicitCode: true };
    }
    if (APPLICATION_CONTEXT_PATTERN.test(normalizedQuestion)) {
        return { requested: false, matches: [], explicitCode: false };
    }
    if (!DOCUMENT_KIND_PATTERN.test(normalizedQuestion)) {
        return { requested: false, matches: [], explicitCode: false };
    }

    const tokens = tokenizeDocumentQuery(normalizedQuestion);
    if (tokens.length < 2) {
        return { requested: true, matches: [], explicitCode: false };
    }
    const ranked = TRUSTED_LEGAL_DOCUMENTS
        .map((document, index) => ({
            document,
            index,
            score: scoreDocument(document, tokens)
        }))
        .filter(entry => entry.score >= 4)
        .sort((left, right) => right.score - left.score || left.index - right.index);
    const bestScore = ranked[0]?.score || 0;
    return {
        requested: true,
        matches: ranked
            .filter(entry => entry.score >= Math.max(4, bestScore - 2))
            .slice(0, 3)
            .map(entry => entry.document),
        explicitCode: false
    };
}

function createLegalDocumentAnswer(request) {
    const matches = Array.isArray(request?.matches) ? request.matches : [];
    if (!matches.length) {
        return [
            'Tôi chưa tìm thấy đúng văn bản này trong Thư viện văn bản.',
            'Bạn vui lòng kiểm tra lại số hiệu hoặc tên văn bản. Tôi sẽ không gửi một biểu mẫu khác thay thế khi chưa xác định được đúng tài liệu.'
        ].join('\n\n');
    }

    const heading = matches.length === 1
        ? 'Tôi đã tìm thấy đúng văn bản trong Thư viện văn bản:'
        : 'Tôi đã tìm thấy các văn bản phù hợp trong Thư viện văn bản:';
    const items = matches.map((document, index) => {
        const files = getDocumentFiles(document);
        const fileLines = files.length
            ? files.map(file => `- Tải tệp: [${file.label}](/${file.path})`)
            : ['- Tệp đính kèm: Thư viện hiện chưa có tệp để tải.'];
        return [
            `${index + 1}. **${document.id} — ${document.title}**`,
            document.status ? `- Trạng thái: ${document.status}` : '',
            document.issueDate ? `- Ngày ban hành: ${document.issueDate}` : '',
            document.effectiveDate ? `- Ngày hiệu lực: ${document.effectiveDate}` : '',
            ...fileLines
        ].filter(Boolean).join('\n');
    });
    return [heading, ...items].join('\n\n');
}

module.exports = {
    findLegalDocumentRequest,
    createLegalDocumentAnswer,
    getDocumentFiles,
    getPreferredDocumentFile,
    __test__: {
        normalizeSearchText,
        normalizeDocumentCode,
        looksLikeDocumentCode,
        containsExactDocumentCode,
        normalizeDocumentFile,
        TRUSTED_LEGAL_DOCUMENTS
    }
};
