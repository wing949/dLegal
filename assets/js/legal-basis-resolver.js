(function initLegalBasisResolver(root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    if (root) Object.assign(root, api);
}(typeof globalThis !== 'undefined' ? globalThis : this, function createLegalBasisResolver() {
    'use strict';

    function normalizeLegalText(value) {
        return String(value || '')
            .normalize('NFC')
            .replace(/[‐‑‒–—−]/g, '-')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function normalizeLegalDocId(value) {
        return normalizeLegalText(value)
            .toUpperCase()
            .replace(/\bND-CP\b/g, 'NĐ-CP')
            .replace(/\s*\/\s*/g, '/')
            .replace(/\s+/g, '');
    }

    function escapeRegExp(value) {
        return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    function isLegalIdCharacter(value) {
        return /[0-9A-ZÀ-ỸĐ./-]/iu.test(String(value || ''));
    }

    function rangesOverlap(first, second) {
        return first.start < second.end && first.end > second.start;
    }

    function findKnownDocumentMentions(text, documents) {
        const candidates = [];
        const source = String(text || '');

        [...(Array.isArray(documents) ? documents : [])]
            .sort((a, b) => String(b?.id || '').length - String(a?.id || '').length)
            .forEach(doc => {
            const docId = String(doc?.id || '').trim();
            if (!docId) return;

            const pattern = new RegExp(
                docId
                    .split('/')
                    .map(part => escapeRegExp(part).replace(/NĐ/giu, '(?:NĐ|ND)'))
                    .join('\\s*\\/\\s*'),
                'giu'
            );
            let match;
            while ((match = pattern.exec(source)) !== null) {
                const start = match.index;
                const end = match.index + match[0].length;
                if (isLegalIdCharacter(source[start - 1]) || isLegalIdCharacter(source[end])) continue;
                candidates.push({
                    start,
                    end,
                    docId,
                    doc
                });
            }
        });

        const mentions = [];
        candidates
            .sort((a, b) => (b.end - b.start) - (a.end - a.start) || a.start - b.start)
            .forEach(candidate => {
                if (!mentions.some(mention => rangesOverlap(candidate, mention))) mentions.push(candidate);
            });

        return mentions.sort((a, b) => a.start - b.start || b.end - a.end);
    }

    function findFallbackDocumentMentions(text) {
        const source = String(text || '');
        const mentions = [];
        const pattern = /\b\d+(?:\.\d+)?\s*\/\s*\d{4}\s*\/\s*(?:QH\d+|NĐ-CP|ND-CP|NQ-CP|TT-[A-ZÀ-ỸĐ-]+)\b/giu;
        let match;

        while ((match = pattern.exec(source)) !== null) {
            mentions.push({
                start: match.index,
                end: match.index + match[0].length,
                docId: normalizeLegalText(match[0]).replace(/\s*\/\s*/g, '/').replace(/ND-CP/gi, 'NĐ-CP'),
                doc: null
            });
        }

        return mentions;
    }

    function findDocumentMentions(text, documents) {
        const knownMentions = findKnownDocumentMentions(text, documents);
        const fallbackMentions = findFallbackDocumentMentions(text)
            .filter(fallback => !knownMentions.some(known => (
                fallback.start < known.end && fallback.end > known.start
            )));

        return [...knownMentions, ...fallbackMentions]
            .sort((a, b) => a.start - b.start || b.end - a.end);
    }

    function parseLocatorPrefix(text, articleStart) {
        const prefixStart = Math.max(
            String(text || '').lastIndexOf(';', articleStart - 1),
            String(text || '').lastIndexOf('.', articleStart - 1),
            String(text || '').lastIndexOf(':', articleStart - 1),
            -1
        ) + 1;
        const prefix = String(text || '').slice(prefixStart, articleStart);
        const pointMatch = prefix.match(/điểm\s+([a-zđ])\s+(?:,?\s*)?(?=khoản|Điều|$)/iu);
        const clauseMatch = prefix.match(/khoản\s+([\d\s, và]+)\s*$/iu);

        return {
            point: pointMatch ? pointMatch[1].toLowerCase() : '',
            clauses: clauseMatch
                ? (clauseMatch[1].match(/\d+/g) || []).map(Number)
                : []
        };
    }

    function findArticleGroups(text) {
        const source = String(text || '');
        const groups = [];
        const rangePattern = /Điều\s+(\d+)(?![\p{L}\p{N}]|\s*\/)\s+(?:đến|tới)\s+(?:Điều\s+)?(\d+)(?![\p{L}\p{N}]|\s*\/)/giu;
        const occupiedRanges = [];
        let match;

        while ((match = rangePattern.exec(source)) !== null) {
            const first = Number(match[1]);
            const last = Number(match[2]);
            if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last) || last < first || last - first > 100) continue;

            const group = {
                start: match.index,
                end: match.index + match[0].length,
                raw: normalizeLegalText(match[0]),
                articleNumbers: Array.from({ length: last - first + 1 }, (_, index) => String(first + index)),
                ...parseLocatorPrefix(source, match.index)
            };
            occupiedRanges.push(group);
            groups.push(group);
        }

        const pattern = /Điều\s+\d+[a-z]?(?![\p{L}\p{N}]|\s*\/)(?:(?:\s*,\s*|\s+và\s+)(?:Điều\s+)?\d+[a-z]?(?![\p{L}\p{N}]|\s*\/))*/giu;

        while ((match = pattern.exec(source)) !== null) {
            const candidateRange = { start: match.index, end: match.index + match[0].length };
            if (occupiedRanges.some(range => rangesOverlap(candidateRange, range))) continue;
            const articleNumbers = (match[0].match(/\d+[a-z]?/giu) || [])
                .map(value => value.toLowerCase());
            if (!articleNumbers.length) continue;

            groups.push({
                start: match.index,
                end: match.index + match[0].length,
                raw: normalizeLegalText(match[0]),
                articleNumbers,
                ...parseLocatorPrefix(source, match.index)
            });
        }

        return groups.sort((a, b) => a.start - b.start || a.end - b.end);
    }

    function findClauseBounds(source, group) {
        const value = String(source || '');
        const separators = [';', '\n', '\r'];
        let start = 0;
        let end = value.length;

        separators.forEach(separator => {
            const previous = value.lastIndexOf(separator, group.start - 1);
            const next = value.indexOf(separator, group.end);
            if (previous >= 0) start = Math.max(start, previous + 1);
            if (next >= 0) end = Math.min(end, next);
        });

        return { start, end };
    }

    function chooseDocumentForArticle(group, documentMentions, source) {
        if (!documentMentions.length) return null;

        const clause = findClauseBounds(source, group);
        const inClause = documentMentions.filter(mention => (
            mention.start >= clause.start && mention.end <= clause.end
        ));
        const following = inClause
            .filter(mention => mention.start >= group.end)
            .sort((a, b) => a.start - b.start || b.end - a.end)[0];
        if (following) return following;

        const preceding = inClause
            .filter(mention => mention.end <= group.start)
            .sort((a, b) => b.end - a.end || a.start - b.start)[0];
        if (preceding) return preceding;

        const distinctDocuments = new Map();
        documentMentions.forEach(mention => {
            const key = normalizeLegalDocId(mention.docId);
            if (key && !distinctDocuments.has(key)) distinctDocuments.set(key, mention);
        });
        return distinctDocuments.size === 1 ? [...distinctDocuments.values()][0] : null;
    }

    function parseLegalBasisReferences(basis, documents) {
        const source = String(basis || '');
        const documentMentions = findDocumentMentions(source, documents);
        const articleGroups = findArticleGroups(source);
        const references = [];

        articleGroups.forEach(group => {
            const documentMention = chooseDocumentForArticle(group, documentMentions, source);
            group.articleNumbers.forEach(article => {
                references.push({
                    type: 'article',
                    article,
                    clauses: [...group.clauses],
                    point: group.point,
                    docId: documentMention?.docId || '',
                    doc: documentMention?.doc || null,
                    locatorText: group.raw,
                    sourceText: normalizeLegalText(source.slice(
                        Math.max(0, group.start - 40),
                        Math.min(source.length, (documentMention?.end || group.end) + 40)
                    )),
                    start: group.start,
                    end: group.end
                });
            });
        });

        return references.filter((reference, index, list) => {
            const key = `${normalizeLegalDocId(reference.docId)}::${reference.article}`;
            return list.findIndex(other => (
                `${normalizeLegalDocId(other.docId)}::${other.article}` === key
            )) === index;
        });
    }

    function createLegalProvisionKey(docId, article) {
        return `${normalizeLegalDocId(docId)}::article::${String(article || '').toLowerCase()}`;
    }

    function buildLegalProvisionIndex(provisions) {
        const index = new Map();
        (Array.isArray(provisions) ? provisions : []).forEach(provision => {
            if (!provision?.docId || !provision?.article) return;
            const key = createLegalProvisionKey(provision.docId, provision.article);
            const current = index.get(key);
            const currentScore = current
                ? (current.verifiedVerbatim ? 1000000 : 0) + String(current.content || '').length
                : -1;
            const candidateScore = (provision.verifiedVerbatim ? 1000000 : 0) + String(provision.content || '').length;
            if (candidateScore > currentScore) index.set(key, provision);
        });
        return index;
    }

    function resolveLegalBasisReferences(basis, documents, provisions) {
        const references = parseLegalBasisReferences(basis, documents);
        const provisionIndex = buildLegalProvisionIndex(provisions);
        return references.map(reference => ({
            ...reference,
            provision: provisionIndex.get(createLegalProvisionKey(reference.docId, reference.article)) || null
        }));
    }

    return {
        normalizeLegalText,
        normalizeLegalDocId,
        findDocumentMentions,
        findArticleGroups,
        parseLegalBasisReferences,
        createLegalProvisionKey,
        buildLegalProvisionIndex,
        resolveLegalBasisReferences
    };
}));
