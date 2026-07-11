const corpus = require('../assets/js/data/ai-knowledge-index.json');

const STOP_WORDS = new Set([
    'la', 'là', 'co', 'có', 'cua', 'của', 'cho', 'toi', 'tôi', 'ban', 'bạn',
    've', 'về', 'cac', 'các', 'nhung', 'những', 'nao', 'nào', 'thi', 'thì',
    'sao', 'hay', 'hoac', 'hoặc', 'trong', 'du', 'dự', 'an', 'án', 'phap',
    'pháp', 'ly', 'lý', 'thong', 'thông', 'tin', 'gi', 'gì', 'nhu', 'như',
    'van', 'văn', 'ban', 'bản', 'khong', 'không', 'thu', 'thư', 'vien', 'viện',
    'trong', 'tai', 'tại', 'dang', 'đang', 'duoc', 'được', 'can', 'cần'
]);
const MAX_SOURCES = 12;
const MAX_CONTEXT_CHARS = 24000;

function normalizeSearchText(value) {
    return String(value || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/[^a-z0-9:/\.\-\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function tokenize(value) {
    return normalizeSearchText(value)
        .split(' ')
        .filter(token => token.length >= 2 && !STOP_WORDS.has(token));
}

function countMatches(text, token) {
    if (!text || !token) return 0;
    return text.split(token).length - 1;
}

function compactSearchText(value) {
    return normalizeSearchText(value).replace(/\s+/g, '');
}

function scoreChunk(chunk, query, tokens) {
    const heading = normalizeSearchText(chunk.heading);
    const documentId = normalizeSearchText(chunk.documentId);
    const documentTitle = normalizeSearchText(chunk.documentTitle);
    const content = normalizeSearchText(chunk.content);
    const compactContent = compactSearchText(chunk.content);
    let score = 0;

    if (documentId && query.includes(documentId)) score += 120;
    if (heading && query.includes(heading)) score += 80;
    if (documentTitle && query.includes(documentTitle)) score += 70;
    if (query.includes('qcvn') && documentId.startsWith('qcvn')) score += 180;
    if (query.includes('tcvn') && documentId.startsWith('tcvn')) score += 180;

    for (const token of tokens) {
        score += countMatches(documentId, token) * 28;
        score += countMatches(heading, token) * 16;
        score += countMatches(documentTitle, token) * 12;
        score += Math.min(countMatches(content, token), 6) * 3;
    }

    for (let index = 0; index < tokens.length - 1; index += 1) {
        const phrase = `${tokens[index]}${tokens[index + 1]}`;
        if (phrase.length >= 5 && compactContent.includes(phrase)) score += 30;
    }

    return score;
}

function countRelevantTokens(chunk, tokens) {
    const searchable = [
        chunk.documentId,
        chunk.documentTitle,
        chunk.heading,
        chunk.content
    ].map(normalizeSearchText).join(' ');
    return tokens.filter(token => searchable.includes(token)).length;
}

function getExplicitDocumentReference(query) {
    const match = query.match(/\b(?:qcvn|tcvn)\s*\d{1,3}[:\s/]?\d{4}(?:\s*[-/]?\s*[a-z]{2,6})?|\b\d{1,4}\/\d{4}\/[a-z0-9-]+/i);
    return match ? normalizeSearchText(match[0]) : '';
}

function toSource(chunk, index) {
    const label = [chunk.documentId, chunk.heading].filter(Boolean).join(' - ') || chunk.documentTitle || 'Nguồn trong thư viện';
    return {
        id: `S${index + 1}`,
        type: 'library',
        documentId: chunk.documentId || '',
        label,
        documentTitle: chunk.documentTitle || '',
        heading: chunk.heading || '',
        page: chunk.page || null,
        path: chunk.sourcePath || '',
        excerpt: String(chunk.content || '').slice(0, 260).trim()
    };
}

function findOcrSource(tokens) {
    const candidates = (corpus.sources || [])
        .filter(source => source.status === 'needs_ocr')
        .map(source => {
            const searchable = normalizeSearchText(`${source.documentId} ${source.title}`);
            const score = tokens.reduce((total, token) => total + (searchable.includes(token) ? 1 : 0), 0);
            return { source, score };
        })
        .filter(item => item.score > 0)
        .sort((a, b) => b.score - a.score || a.source.title.localeCompare(b.source.title));
    return candidates[0]?.source || null;
}

function retrieveKnowledge(question) {
    const normalizedQuestion = normalizeSearchText(question);
    const tokens = tokenize(question);
    if (!normalizedQuestion || !tokens.length) {
        return { context: '', sources: [], matched: false };
    }

    const explicitDocumentReference = getExplicitDocumentReference(normalizedQuestion);
    const candidates = explicitDocumentReference
        ? (corpus.chunks || []).filter(chunk => normalizeSearchText(chunk.documentId).includes(explicitDocumentReference))
        : (corpus.chunks || []);
    const ranked = candidates
        .map(chunk => ({
            chunk,
            score: scoreChunk(chunk, normalizedQuestion, tokens),
            matchedTokens: countRelevantTokens(chunk, tokens)
        }))
        .filter(item => item.score > 0 && item.matchedTokens > 0)
        .sort((a, b) => b.score - a.score || a.chunk.id.localeCompare(b.chunk.id))
        .slice(0, MAX_SOURCES);

    if (!ranked.length) {
        const ocrSource = findOcrSource(tokens);
        return {
            context: '',
            sources: [],
            matched: false,
            warning: ocrSource
                ? `Tài liệu \"${ocrSource.title}\" có trong thư viện nhưng đang cần OCR, nên chưa thể dùng làm căn cứ nội dung.`
                : ''
        };
    }

    const sources = ranked.map(({ chunk }, index) => toSource(chunk, index));
    const context = ranked.map(({ chunk }, index) => {
        const source = sources[index];
        return `[${source.id}] ${source.label}\n${chunk.content}`;
    }).join('\n\n').slice(0, MAX_CONTEXT_CHARS);

    return { context, sources, matched: true };
}

function getKnowledgeStats() {
    return corpus.stats || { sourceCount: 0, chunkCount: 0, indexedSources: 0, needsOcrSources: 0 };
}

module.exports = { retrieveKnowledge, getKnowledgeStats, normalizeSearchText };
