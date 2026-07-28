const defaultCorpus = require('../assets/js/data/ai-knowledge-index.json');

const STOP_WORDS = new Set([
    'la', 'co', 'cua', 'cho', 'toi', 'ban', 've', 'cac', 'nhung', 'nao', 'thi',
    'sao', 'hay', 'hoac', 'trong', 'du', 'an', 'phap', 'ly', 'thong', 'tin',
    'gi', 'nhu', 'van', 'ban', 'khong', 'thu', 'vien', 'tai', 'dang', 'duoc', 'can',
    'mot', 'nhieu', 'voi', 'tu', 'den', 'do', 'nay', 'kia', 'va', 'ho', 'cung'
]);

// Chỉ gửi các đoạn thực sự liên quan cho mô hình. Nhiều đoạn gần nghĩa làm giảm
// chất lượng trích dẫn và kéo dài thời gian suy luận mà không tăng độ chính xác.
const MAX_SOURCES = 6;
const MAX_CONTEXT_CHARS = 12000;
const PASSAGE_REFERENCE_KEYS = ['articles', 'clauses'];
const LOW_SIGNAL_QUERY_TOKENS = new Set([
    'du', 'an', 'la', 'co', 'cua', 'cho', 'toi', 'ban', 've', 'cac', 'nhung',
    'nao', 'thi', 'sao', 'hay', 'hoac', 'trong', 'phap', 'ly', 'thong', 'tin',
    'gi', 'nhu', 'van', 'ban', 'khong', 'thu', 'vien', 'tai', 'dang', 'duoc',
    'can', 'mot', 'nhieu', 'voi', 'tu', 'den', 'do', 'nay', 'kia', 'va', 'ho',
    'lam', 'quy', 'hoach', 'thu', 'tuc', 'ap', 'dung',
    // Từ vận hành ứng dụng không được dùng một mình để suy ra căn cứ pháp lý.
    'bi', 'tre', 'qua', 'han', 'deadline', 'tien', 'do', 'cham', 'sap', 'phu',
    'trach', 'dau', 'viec', 'nhiem', 'vu', 'check', 'checkin', 'revision'
]);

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

function compactSearchText(value) {
    return normalizeSearchText(value).replace(/[\s.\-/:]/g, '');
}

function tokenize(value) {
    return normalizeSearchText(value)
        .split(' ')
        .filter(token => token.length >= 2 && !STOP_WORDS.has(token));
}

function getSpecificQueryTokens(tokens) {
    return unique((tokens || []).filter(token => !LOW_SIGNAL_QUERY_TOKENS.has(token)));
}

function extractMeasurementSignals(value) {
    const normalized = normalizeSearchText(value);
    return unique([...normalized.matchAll(/\b(\d+(?:[.,]\d+)?)\s*(ha|hecta|m2|km2|m3)\b/g)]
        .map(match => `${match[1].replace(',', '.')} ${match[2]}`));
}

function chunkMatchesMeasurement(chunk, signal) {
    const match = String(signal || '').match(/^(\d+(?:\.\d+)?)\s*(ha|hecta|m2|km2|m3)$/i);
    if (!match) return false;
    const numberPattern = match[1].replace('.', '[.,]');
    const unitPattern = match[2] === 'ha' ? '(?:ha|hecta)' : match[2];
    return new RegExp(`\\b${numberPattern}\\s*${unitPattern}\\b`, 'i').test(searchableChunkText(chunk));
}

function getQuerySignals(question, tokens) {
    const normalized = normalizeSearchText(question);
    return {
        specificTokens: getSpecificQueryTokens(tokens),
        measurements: extractMeasurementSignals(question),
        domainPhrases: [
            normalized.includes('quy hoach') ? 'quy hoach' : '',
            normalized.includes('phong chay chua chay') ? 'phong chay chua chay' : ''
        ].filter(Boolean),
        requiresQcvn: tokens.includes('qcvn') || tokens.includes('tcvn')
    };
}

function chunkMatchesQueryDomains(chunk, querySignals) {
    const searchable = searchableChunkText(chunk);
    if (querySignals.requiresQcvn && !/\b(?:qcvn|tcvn)\b/.test(searchable)) return false;
    return (querySignals.domainPhrases || []).every(phrase => searchable.includes(phrase));
}

function unique(values) {
    return [...new Set(values.filter(Boolean))];
}

function countMatches(text, token) {
    if (!text || !token) return 0;
    const escaped = String(token).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return [...String(text).matchAll(new RegExp(`(?:^|\\s)${escaped}(?=\\s|$)`, 'g'))].length;
}

function extractLegalReferences(value) {
    const original = String(value || '');
    const normalized = normalizeSearchText(original);
    const documentCodes = unique([
        ...original.matchAll(/\b(?:qcvn|tcvn)\s*\d{1,3}(?:\s*[:\-/]\s*\d{2,4})?(?:\s*[-/]\s*[a-z]{2,10})?\b/gi),
        ...original.matchAll(/\b\d{1,4}\s*\/\s*\d{4}\s*\/\s*[\p{L}0-9-]+\b/giu)
    ].map(match => normalizeSearchText(match[0])));
    const articles = unique([...normalized.matchAll(/\bdieu\s+(\d+[a-z]?)/g)].map(match => `dieu ${match[1]}`));
    const clauses = unique([...normalized.matchAll(/\bkhoan\s+(\d+[a-z]?)/g)].map(match => `khoan ${match[1]}`));
    const appendices = unique([...normalized.matchAll(/\bphu luc\s+([ivxlcdm]+|\d+[a-z]?)/g)].map(match => `phu luc ${match[1]}`));
    const templates = unique([...normalized.matchAll(/\bmau\s*(?:so\s*)?(\d+[a-z]?)/g)].map(match => `mau ${match[1]}`));
    const chapters = unique([...normalized.matchAll(/\bchuong\s+([ivxlcdm]+|\d+[a-z]?)/g)].map(match => `chuong ${match[1]}`));

    return {
        documentCodes,
        articles,
        clauses,
        appendices,
        templates,
        chapters,
        all: unique([...documentCodes, ...articles, ...clauses, ...appendices, ...templates, ...chapters])
    };
}

function extractClauseReferences(value) {
    const normalized = normalizeSearchText(value);
    if (!normalized) return [];

    const withoutArticleNumbers = normalized.replace(/\bdieu\s+\d+[a-z]?\.\s*/g, ' ');
    const explicitClauses = [...normalized.matchAll(/\bkhoan\s+(\d+[a-z]?)/g)]
        .map(match => `khoan ${match[1]}`);
    const numberedClauses = [...withoutArticleNumbers.matchAll(/(?:^|\s)(\d{1,3}[a-z]?)\.\s+(?=[a-z])/g)]
        .map(match => `khoan ${match[1]}`);

    return unique([...explicitClauses, ...numberedClauses]);
}

function getChunkClauseReferences(chunk) {
    const declared = Array.isArray(chunk?.clauseReferences) ? chunk.clauseReferences : [];
    return unique([
        ...declared.map(normalizeSearchText),
        normalizeSearchText(chunk?.clause),
        ...extractClauseReferences([chunk?.heading, chunk?.content].filter(Boolean).join('\n'))
    ].filter(reference => /^khoan\s+\d+[a-z]?$/.test(reference)));
}

function buildSourceMaps(corpus) {
    const byId = new Map();
    const byPath = new Map();
    for (const source of corpus.sources || []) {
        if (source?.id) byId.set(source.id, source);
        if (source?.path) byPath.set(source.path, source);
    }
    return { byId, byPath };
}

function hydrateChunk(chunk, sourceMaps) {
    const source = sourceMaps.byId.get(chunk.sourceId) || sourceMaps.byPath.get(chunk.sourcePath) || {};
    return {
        ...chunk,
        sourcePath: chunk.sourcePath || source.path || '',
        sourceFile: chunk.sourceFile || source.file || '',
        documentId: chunk.documentId || chunk.documentCode || source.documentId || source.documentCode || '',
        documentCode: chunk.documentCode || chunk.documentId || source.documentCode || source.documentId || '',
        documentTitle: chunk.documentTitle || source.title || '',
        sourceType: chunk.sourceType || chunk.type || source.type || '',
        checksum: chunk.checksum || source.checksum || '',
        ocrState: chunk.ocrState || source.ocrState || (source.status === 'needs_ocr' ? 'needs_ocr' : ''),
        sourceStatus: source.status || 'indexed',
        clauseReferences: getChunkClauseReferences(chunk),
        source
    };
}

function searchableChunkText(chunk) {
    return normalizeSearchText([
        chunk.documentId,
        chunk.documentCode,
        chunk.documentTitle,
        chunk.heading,
        chunk.article,
        chunk.clause,
        chunk.appendix,
        chunk.template,
        chunk.chapter,
        chunk.content
    ].filter(Boolean).join(' '));
}

function structuredChunkText(chunk) {
    return normalizeSearchText([
        chunk.heading,
        chunk.article,
        chunk.clause,
        chunk.appendix,
        chunk.template,
        chunk.chapter,
        chunk.content
    ].filter(Boolean).join(' '));
}

function referenceMatchesText(reference, text) {
    if (!reference || !text) return false;

    const normalizedReference = normalizeSearchText(reference);
    const compactReference = compactSearchText(reference);
    const compactText = compactSearchText(text);
    return text.includes(normalizedReference) || compactText.includes(compactReference);
}

function referenceMatchesChunk(reference, chunk, options = {}) {
    const text = options.structuredOnly ? structuredChunkText(chunk) : searchableChunkText(chunk);
    return referenceMatchesText(reference, text);
}

function getStructuredReferences(references) {
    return PASSAGE_REFERENCE_KEYS.flatMap(key => references[key] || []);
}

function hasDocumentCodeMatch(chunk, documentCodes) {
    if (!documentCodes.length) return false;
    const documentText = normalizeSearchText([
        chunk.documentId,
        chunk.documentCode,
        chunk.documentTitle
    ].filter(Boolean).join(' '));
    return documentCodes.some(reference => referenceMatchesText(reference, documentText));
}

function passageReferenceMatches(reference, chunk) {
    const normalizedReference = normalizeSearchText(reference);
    if (normalizedReference.startsWith('khoan ')) {
        return getChunkClauseReferences(chunk).includes(normalizedReference);
    }

    const field = normalizedReference.startsWith('dieu ') ? chunk.article : '';

    if (field) return referenceMatchesText(reference, normalizeSearchText(field));
    return referenceMatchesChunk(reference, chunk, { structuredOnly: true });
}

function scoreChunk(chunk, query, tokens, references) {
    const heading = normalizeSearchText(chunk.heading);
    const documentTitle = normalizeSearchText(chunk.documentTitle);
    const content = normalizeSearchText(chunk.content);
    const compactContent = compactSearchText(chunk.content);
    let score = 0;

    if (heading && query.includes(heading)) score += 80;
    if (documentTitle && query.includes(documentTitle)) score += 70;

    for (const reference of references.all) {
        const requiresPassageMatch = getStructuredReferences(references).includes(reference);
        const matchesReference = requiresPassageMatch
            ? passageReferenceMatches(reference, chunk)
            : referenceMatchesChunk(reference, chunk);
        if (!references.documentCodes.includes(reference) && matchesReference) {
            score += 180;
        }
    }

    for (const token of tokens) {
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
    const searchable = searchableChunkText(chunk);
    return tokens.filter(token => countMatches(searchable, token) > 0).length;
}

function hasRequiredStructure(chunk, references) {
    return getStructuredReferences(references).every(reference => (
        passageReferenceMatches(reference, chunk)
    ));
}

function describeOcrSource(source) {
    const title = source.title || source.documentId || 'Tài liệu PDF';
    return `Tài liệu "${title}" có trong thư viện nhưng đang cần OCR, nên chưa thể dùng làm căn cứ nội dung.`;
}

function findOcrSource(tokens, references, corpus) {
    const indexedSources = (corpus.sources || []).filter(source => (
        source.status === 'indexed' && source.ocrState !== 'needs_ocr'
    ));
    const hasIndexedAlternative = source => {
        const identities = unique([
            compactSearchText(source.documentId),
            compactSearchText(source.documentCode)
        ]);
        return indexedSources.some(indexed => identities.some(identity => identity && [
            compactSearchText(indexed.documentId),
            compactSearchText(indexed.documentCode)
        ].includes(identity)));
    };

    const candidates = (corpus.sources || [])
        .filter(source => (
            (source.status === 'needs_ocr' || source.ocrState === 'needs_ocr')
            && !hasIndexedAlternative(source)
        ))
        .map(source => {
            const searchable = normalizeSearchText(`${source.documentId || ''} ${source.documentCode || ''} ${source.title || ''}`);
            const referenceScore = references.documentCodes.reduce((total, reference) => (
                referenceMatchesChunk(reference, { ...source, content: '' }) ? total + 20 : total
            ), 0);
            const tokenScore = tokens.reduce((total, token) => total + (searchable.includes(token) ? 1 : 0), 0);
            return { source, score: referenceScore + tokenScore };
        })
        .filter(item => item.score > 0)
        .sort((a, b) => b.score - a.score || String(a.source.title || '').localeCompare(String(b.source.title || ''), 'vi'));
    return candidates[0]?.source || null;
}

function sourceStatusFor(ranked, references, tokens, querySignals = {}) {
    if (!ranked.length) return 'not_found';

    const selectedChunks = ranked.map(item => item.chunk);
    const referencedTerms = references.all;
    const passageReferences = getStructuredReferences(references);
    const allReferencesFound = referencedTerms.every(reference => selectedChunks.some(chunk => {
        if (references.documentCodes.includes(reference)) return hasDocumentCodeMatch(chunk, [reference]);
        if (passageReferences.includes(reference)) return passageReferenceMatches(reference, chunk);
        return referenceMatchesChunk(reference, chunk);
    }));
    const coverageTokens = querySignals.specificTokens?.length ? querySignals.specificTokens : tokens;
    const matchedTokenCount = Math.max(...ranked.map(item => (
        Number.isFinite(item.matchedSpecificTokens) ? item.matchedSpecificTokens : item.matchedTokens
    )), 0);
    const minimumCoverage = Math.max(1, Math.ceil(coverageTokens.length * 0.6));
    const measurementsFound = (querySignals.measurements || []).every(signal => (
        selectedChunks.some(chunk => chunkMatchesMeasurement(chunk, signal))
    ));

    if (allReferencesFound && measurementsFound && matchedTokenCount >= minimumCoverage) return 'grounded';
    if (!referencedTerms.length && measurementsFound && matchedTokenCount >= minimumCoverage) return 'grounded';
    return 'partial';
}

function excerptForChunk(chunk, references = {}) {
    const content = String(chunk.content || '').trim();
    const clauseReference = (references.clauses || []).find(reference => passageReferenceMatches(reference, chunk));
    const articleReference = (references.articles || []).find(reference => passageReferenceMatches(reference, chunk));
    const clauseNumber = clauseReference?.match(/^khoan\s+(\d+[a-z]?)$/)?.[1] || '';
    const articleNumber = articleReference?.match(/^dieu\s+(\d+[a-z]?)$/)?.[1] || '';
    const clausePattern = clauseNumber
        ? new RegExp(`(?:\\b(?:Khoản|Khoan)\\s+${clauseNumber}\\b|(?:^|\\s)${clauseNumber}\\.\\s+)`, 'i')
        : null;
    const articlePattern = articleNumber
        ? new RegExp(`(?:^|\\s)(?:Điều|Dieu)\\s+${articleNumber}\\b`, 'i')
        : null;
    const passageMarker = String(chunk.article || chunk.clause || chunk.heading || '').trim();
    const clauseIndex = clausePattern ? content.search(clausePattern) : -1;
    const articleIndex = articlePattern ? content.search(articlePattern) : -1;
    const markerIndex = articleIndex >= 0 && (clauseIndex < 0 || clauseIndex - articleIndex <= 160)
        ? articleIndex
        : clauseIndex >= 0
            ? clauseIndex
            : content.indexOf(passageMarker);
    const start = markerIndex >= 0 ? markerIndex : 0;
    return content.slice(start, start + 260).trim();
}

function displayLegalReference(reference) {
    return String(reference || '')
        .replace(/^dieu\s+/i, 'Điều ')
        .replace(/^khoan\s+/i, 'Khoản ');
}

function toSource(chunk, index, references = {}) {
    const label = [chunk.documentId || chunk.documentCode, chunk.heading].filter(Boolean).join(' - ')
        || chunk.documentTitle
        || 'Nguồn trong thư viện';
    const matchedArticle = (references.articles || []).find(reference => passageReferenceMatches(reference, chunk));
    const matchedClause = (references.clauses || []).find(reference => passageReferenceMatches(reference, chunk));
    const source = {
        id: `S${index + 1}`,
        citation: '[S' + (index + 1) + ']',
        type: 'library',
        scope: 'internal',
        sourceScope: 'internal',
        originLabel: 'Nguồn nội bộ',
        sourceStatus: chunk.sourceStatus || 'indexed',
        evidenceStatus: 'retrieved',
        retrieved: true,
        sourceId: chunk.sourceId || '',
        chunkId: chunk.id || '',
        documentId: chunk.documentId || '',
        documentCode: chunk.documentCode || chunk.documentId || '',
        label,
        documentTitle: chunk.documentTitle || '',
        heading: chunk.heading || '',
        article: displayLegalReference(matchedArticle) || chunk.article || '',
        clause: displayLegalReference(matchedClause) || chunk.clause || '',
        appendix: chunk.appendix || '',
        template: chunk.template || '',
        chapter: chunk.chapter || '',
        page: chunk.page || null,
        path: chunk.sourcePath || '',
        file: chunk.sourceFile || '',
        sourceType: chunk.sourceType || '',
        checksum: chunk.checksum || '',
        ocrState: chunk.ocrState || 'available',
        excerpt: excerptForChunk(chunk, references),
        link: chunk.sourcePath || ''
    };
    // Giữ phần chứng cứ đầy đủ ở backend để các câu hỏi pháp lý có điều kiện
    // rõ ràng có thể trả lời ngay. Thuộc tính này không được tuần tự hóa ra client.
    Object.defineProperty(source, 'rawEvidenceText', {
        value: String(chunk.content || ''),
        enumerable: false,
        configurable: false,
        writable: false
    });
    return source;
}

function createKnowledgeRetriever(corpus = defaultCorpus) {
    const safeCorpus = corpus && typeof corpus === 'object' ? corpus : { sources: [], chunks: [], stats: {} };
    const sourceMaps = buildSourceMaps(safeCorpus);
    const hydratedChunks = (safeCorpus.chunks || [])
        .map(chunk => hydrateChunk(chunk, sourceMaps))
        .filter(chunk => chunk.sourceStatus === 'indexed' && chunk.ocrState !== 'needs_ocr' && String(chunk.content || '').trim());

    function retrieveKnowledge(question) {
        const normalizedQuestion = normalizeSearchText(question);
        const tokens = tokenize(question);
        const references = extractLegalReferences(question);
        const querySignals = getQuerySignals(question, tokens);
        if (!normalizedQuestion || (!tokens.length && !references.all.length)) {
            return {
                context: '',
                sources: [],
                matched: false,
                sourceStatus: 'not_found',
                status: 'not_found',
                warning: 'Chưa tìm thấy câu hỏi đủ rõ để tra cứu trong thư viện nội bộ.'
            };
        }
        if (!querySignals.specificTokens.length && !references.all.length) {
            return {
                context: '',
                sources: [],
                matched: false,
                sourceStatus: 'not_found',
                status: 'not_found',
                warning: 'Câu hỏi chưa có dữ kiện trọng yếu để đối chiếu nguồn trong thư viện nội bộ.',
                retrieval: {
                    query: normalizedQuestion,
                    references,
                    querySignals,
                    selectedChunks: 0
                }
            };
        }

        const structuredReferences = getStructuredReferences(references);
        let candidates = hydratedChunks;
        if (references.documentCodes.length) {
            candidates = hydratedChunks.filter(chunk => hasDocumentCodeMatch(chunk, references.documentCodes));
        }
        if (structuredReferences.length) {
            candidates = candidates.filter(chunk => hasRequiredStructure(chunk, references));
        }

        const ranked = candidates
            .map(chunk => ({
                chunk,
                score: scoreChunk(chunk, normalizedQuestion, tokens, references),
                matchedTokens: countRelevantTokens(chunk, tokens),
                matchedSpecificTokens: countRelevantTokens(chunk, querySignals.specificTokens)
            }))
            .filter(item => {
                if (item.score <= 0) return false;
                if (structuredReferences.length) return hasRequiredStructure(item.chunk, references);
                if (querySignals.specificTokens.length && item.matchedSpecificTokens <= 0) return false;
                if (!chunkMatchesQueryDomains(item.chunk, querySignals)) return false;
                if (querySignals.measurements.length && !querySignals.measurements.every(signal => (
                    chunkMatchesMeasurement(item.chunk, signal)
                ))) return false;
                return item.matchedTokens > 0 || hasDocumentCodeMatch(item.chunk, references.documentCodes);
            })
            .sort((a, b) => b.score - a.score || String(a.chunk.id || '').localeCompare(String(b.chunk.id || '')))
            .slice(0, MAX_SOURCES);

        if (!ranked.length) {
            const ocrSource = findOcrSource(tokens, references, safeCorpus);
            const warning = ocrSource
                ? describeOcrSource(ocrSource)
                : 'Chưa tìm thấy căn cứ phù hợp trong thư viện nội bộ. Hãy kiểm tra văn bản gốc hoặc bật tra cứu web.';
            return {
                context: '',
                sources: [],
                matched: false,
                sourceStatus: 'not_found',
                status: 'not_found',
                warning,
                retrieval: {
                    query: normalizedQuestion,
                    references,
                    querySignals,
                    selectedChunks: 0
                }
            };
        }

        const status = sourceStatusFor(ranked, references, tokens, querySignals);
        const sources = ranked.map(({ chunk }, index) => toSource(chunk, index, references));
        const context = ranked.map(({ chunk }, index) => {
            const source = sources[index];
            return `[${source.id}] ${source.label}\n${chunk.content}`;
        }).join('\n\n').slice(0, MAX_CONTEXT_CHARS);

        return {
            context,
            sources,
            matched: true,
            sourceStatus: status,
            status,
            warning: status === 'partial'
                ? 'Chỉ tìm được một phần căn cứ trong thư viện nội bộ. Không suy đoán các Điều, Khoản hoặc Mẫu chưa có đoạn trích.'
                : '',
            retrieval: {
                query: normalizedQuestion,
                references,
                querySignals,
                selectedChunks: ranked.length,
                maxChunks: MAX_SOURCES
            }
        };
    }

    function getKnowledgeStats() {
        const stats = safeCorpus.stats || {};
        return {
            sourceCount: Number(stats.sourceCount || safeCorpus.sources?.length || 0),
            chunkCount: Number(stats.chunkCount || safeCorpus.chunks?.length || 0),
            indexedSources: Number(stats.indexedSources || 0),
            needsOcrSources: Number(stats.needsOcrSources || 0),
            legacyPdfExtractCount: Number(stats.legacyPdfExtractCount || 0)
        };
    }

    return { retrieveKnowledge, getKnowledgeStats };
}

const defaultRetriever = createKnowledgeRetriever(defaultCorpus);

module.exports = {
    retrieveKnowledge: defaultRetriever.retrieveKnowledge,
    getKnowledgeStats: defaultRetriever.getKnowledgeStats,
    createKnowledgeRetriever,
    extractLegalReferences,
    normalizeSearchText
};
