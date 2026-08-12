(function (root) {
    'use strict';

    const SUPPORTED_LOCALES = new Set(['vi', 'en', 'zh-CN']);
    const TRANSLATION_ENDPOINT = '/api/content-translation';
    const REQUEST_BATCH_SIZE = 30;
    const MAX_TEXT_LENGTH = 2400;
    const MAX_REQUEST_CONTENT_CHARS = 22000;
    const translationCache = new Map();
    const textRecords = new Set();
    const attributeRecords = new Set();
    const UPSTREAM_FAILURE_BACKOFF_MS = 10 * 60 * 1000;
    let scanTimer = null;
    let mutationObserver = null;
    const retryBackoffUntil = new Map();

    function currentLocale() {
        const locale = root.DLegalI18n?.getLocale?.() || 'vi';
        return SUPPORTED_LOCALES.has(locale) ? locale : 'vi';
    }

    function now() {
        const clock = root.Date?.now;
        return typeof clock === 'function' ? clock.call(root.Date) : Date.now();
    }

    function isWithinRetryBackoff(locale) {
        return (retryBackoffUntil.get(locale) || 0) > now();
    }

    function deferAfterUpstreamFailure(locale) {
        retryBackoffUntil.set(locale, now() + UPSTREAM_FAILURE_BACKOFF_MS);
    }

    function normalizeText(value) {
        return String(value || '').replace(/\s+/g, ' ').trim();
    }

    function splitOuterWhitespace(value) {
        const source = String(value || '');
        const leading = source.match(/^\s*/)?.[0] || '';
        const trailing = source.match(/\s*$/)?.[0] || '';
        return {
            leading,
            content: source.slice(leading.length, source.length - trailing.length),
            trailing,
        };
    }

    function preserveOuterWhitespace(source, translation) {
        const spacing = splitOuterWhitespace(source);
        return `${spacing.leading}${translation}${spacing.trailing}`;
    }

    function splitTextForTranslation(value) {
        const source = normalizeText(value);
        if (!source) return [];
        if (source.length <= MAX_TEXT_LENGTH) return [source];
        const chunks = [];
        let current = '';
        source.split(' ').forEach(word => {
            if (!current) {
                current = word;
                return;
            }
            const candidate = `${current} ${word}`;
            if (candidate.length <= MAX_TEXT_LENGTH) {
                current = candidate;
                return;
            }
            chunks.push(current);
            current = word;
        });
        if (current) chunks.push(current);
        return chunks;
    }

    function isIdentifier(value) {
        const text = normalizeText(value);
        if (!text) return true;
        if (/^(?:https?:\/\/|www\.)/i.test(text) || /@/.test(text)) return true;
        if (/^[\d\s.,:/\\-]+$/.test(text)) return true;
        if (/^[A-Z0-9][A-Z0-9._\-/]{2,}$/i.test(text) && !/[À-ỹ]/.test(text)) return true;
        return false;
    }

    function isEligibleText(value) {
        const text = normalizeText(value);
        return text.length >= 2
            && /\p{L}/u.test(text)
            && !isIdentifier(text)
            && !root.DLegalI18n?.isManagedInterfaceText?.(text);
    }

    function cacheKey(locale, text) {
        return `${locale}\u0000${text}`;
    }

    function shouldSkip(element) {
        return !element || element.closest?.(
            '[data-i18n-skip], [data-content-translation-skip], [data-i18n], [data-i18n-label], [data-i18n-title], [data-i18n-aria-label], [data-i18n-placeholder], script, style, template, textarea, pre, code, [contenteditable="true"]'
        );
    }

    function getOverflowMode(element) {
        const tagName = String(element?.tagName || '').toUpperCase();
        return /^(?:A|BUTTON|OPTION)$/.test(tagName) ? 'compact' : 'wrap';
    }

    function annotateTranslatedText(record, translation) {
        const element = record?.node?.parentElement;
        if (!element?.classList) return;
        const mode = getOverflowMode(element);
        element.classList.add('dlegal-translated-content', `dlegal-translated-content--${mode}`);
        if (mode !== 'compact' || element.getAttribute('title')) return;
        element.setAttribute('title', translation);
        element.dataset.contentTranslationGeneratedTitle = 'true';
        record.generatedTitle = translation;
    }

    async function requestTranslations(locale, contents) {
        const auth = root.DLegalAuthClient;
        if (!auth?.getIdToken || typeof root.fetch !== 'function') return new Map();
        const token = await auth.getIdToken(false);
        if (!token) return new Map();
        const appCheckToken = await auth.getAppCheckToken?.(false);
        const response = await root.fetch(TRANSLATION_ENDPOINT, {
            method: 'POST',
            credentials: 'same-origin',
            cache: 'no-store',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
                ...(appCheckToken ? { 'X-Firebase-AppCheck': appCheckToken } : {}),
            },
            body: JSON.stringify({ targetLocale: locale, contents }),
        });
        const payload = await response.json().catch(() => null);
        if (!response.ok || !Array.isArray(payload?.translations) || payload.translations.length !== contents.length) {
            const error = new Error('Translation response is invalid.');
            error.status = response.status || 0;
            throw error;
        }
        return new Map(contents.map((content, index) => [content, String(payload.translations[index] || content).trim() || content]));
    }

    function createRequestBatches(contents) {
        const batches = [];
        let batch = [];
        let totalCharacters = 0;
        contents.forEach(content => {
            const wouldExceedCount = batch.length >= REQUEST_BATCH_SIZE;
            const wouldExceedCharacters = batch.length > 0 && totalCharacters + content.length > MAX_REQUEST_CONTENT_CHARS;
            if (wouldExceedCount || wouldExceedCharacters) {
                batches.push(batch);
                batch = [];
                totalCharacters = 0;
            }
            batch.push(content);
            totalCharacters += content.length;
        });
        if (batch.length) batches.push(batch);
        return batches;
    }

    async function translateTexts(values, locale = currentLocale()) {
        const targetLocale = SUPPORTED_LOCALES.has(locale) ? locale : 'vi';
        const unique = [...new Set((Array.isArray(values) ? values : []).map(normalizeText).filter(Boolean))];
        const result = new Map();
        if (targetLocale === 'vi') {
            unique.forEach(value => result.set(value, value));
            return result;
        }
        const plans = [];
        const missingChunks = new Set();
        unique.forEach(value => {
            if (!isEligibleText(value)) {
                result.set(value, value);
                return;
            }
            const cachedTranslation = translationCache.get(cacheKey(targetLocale, value));
            if (cachedTranslation) {
                result.set(value, cachedTranslation);
                return;
            }
            const chunks = splitTextForTranslation(value);
            plans.push({ value, chunks });
            chunks.forEach(chunk => {
                if (!translationCache.get(cacheKey(targetLocale, chunk))) missingChunks.add(chunk);
            });
        });
        if (!isWithinRetryBackoff(targetLocale)) {
            for (const batch of createRequestBatches([...missingChunks])) {
                try {
                    const translated = await requestTranslations(targetLocale, batch);
                    translated.forEach((translation, source) => {
                        translationCache.set(cacheKey(targetLocale, source), translation);
                    });
                } catch (_error) {
                    // Giữ nguyên nội dung nguồn và chỉ thử lại sau một khoảng chờ.
                    // Điều này tránh bắn lặp request 503 chậm cho mỗi thay đổi DOM.
                    deferAfterUpstreamFailure(targetLocale);
                    break;
                }
            }
        }
        plans.forEach(({ value, chunks }) => {
            const complete = chunks.every(chunk => translationCache.has(cacheKey(targetLocale, chunk)));
            const translation = chunks.map(chunk => translationCache.get(cacheKey(targetLocale, chunk)) || chunk).join(' ');
            if (complete) translationCache.set(cacheKey(targetLocale, value), translation);
            result.set(value, translation);
        });
        return result;
    }

    function restoreOriginals() {
        textRecords.forEach(record => {
            if (record.node?.isConnected) record.node.nodeValue = record.source;
            if (record.generatedTitle && record.node?.parentElement?.getAttribute('title') === record.generatedTitle) {
                record.node.parentElement.removeAttribute('title');
                delete record.node.parentElement.dataset.contentTranslationGeneratedTitle;
                delete record.generatedTitle;
            }
        });
        attributeRecords.forEach(record => {
            if (record.element?.isConnected) record.element.setAttribute(record.attribute, record.source);
        });
    }

    function visibleTextNodes(scope) {
        if (!scope || !root.document?.createTreeWalker) return [];
        const nodes = [];
        const walker = root.document.createTreeWalker(scope, root.NodeFilter?.SHOW_TEXT || 4);
        let node = walker.nextNode();
        while (node) {
            const parent = node.parentElement;
            if (!shouldSkip(parent) && isEligibleText(node.nodeValue)) nodes.push(node);
            node = walker.nextNode();
        }
        return nodes;
    }

    function collectRecords(scope = root.document?.body) {
        const text = visibleTextNodes(scope).map(node => {
            let record = [...textRecords].find(item => item.node === node);
            if (!record) {
                const spacing = splitOuterWhitespace(node.nodeValue);
                record = { node, source: node.nodeValue, content: normalizeText(spacing.content) };
                textRecords.add(record);
            }
            return record;
        });
        const attributes = [];
        const selectors = '[title], [aria-label], [placeholder]';
        const elements = [];
        if (scope?.nodeType === 1 && scope.matches?.(selectors)) elements.push(scope);
        scope?.querySelectorAll?.(selectors).forEach(element => elements.push(element));
        elements.forEach(element => {
            if (shouldSkip(element) || element.dataset?.i18n || element.dataset?.i18nTitle || element.dataset?.i18nAriaLabel || element.dataset?.i18nPlaceholder) return;
            ['title', 'aria-label', 'placeholder'].forEach(attribute => {
                const value = element.getAttribute(attribute);
                if (!isEligibleText(value)) return;
                let record = [...attributeRecords].find(item => item.element === element && item.attribute === attribute);
                if (!record) {
                    const spacing = splitOuterWhitespace(value);
                    record = { element, attribute, source: value, content: normalizeText(spacing.content) };
                    attributeRecords.add(record);
                }
                attributes.push(record);
            });
        });
        return { text, attributes };
    }

    async function translateScope(scope = root.document?.body) {
        const locale = currentLocale();
        if (locale === 'vi') {
            restoreOriginals();
            return;
        }
        const records = collectRecords(scope);
        const sources = [...new Set([
            ...records.text.map(record => record.content),
            ...records.attributes.map(record => record.content),
        ].filter(isEligibleText))];
        if (!sources.length) return;
        const translations = await translateTexts(sources, locale);
        records.text.forEach(record => {
            if (record.node?.isConnected) {
                const translation = translations.get(record.content) || record.content;
                record.node.nodeValue = preserveOuterWhitespace(record.source, translation);
                annotateTranslatedText(record, translation);
            }
        });
        records.attributes.forEach(record => {
            if (record.element?.isConnected) {
                const translation = translations.get(record.content) || record.content;
                record.element.setAttribute(record.attribute, preserveOuterWhitespace(record.source, translation));
            }
        });
    }

    function scheduleTranslation(scope = root.document?.body) {
        if (!root.document?.body) return;
        if (scanTimer) root.clearTimeout(scanTimer);
        scanTimer = root.setTimeout(() => {
            scanTimer = null;
            translateScope(scope).catch(() => {});
        }, 80);
    }

    function start() {
        if (!root.document?.body) return;
        scheduleTranslation();
        root.document.addEventListener('dlegal:locale-change', () => {
            restoreOriginals();
            scheduleTranslation();
        });
        root.addEventListener?.('dlegal:auth-client-ready', () => scheduleTranslation());
        root.addEventListener?.('dlegal:project-access', () => scheduleTranslation());
        if (!root.MutationObserver || mutationObserver) return;
        mutationObserver = new root.MutationObserver(records => {
            records.forEach(record => {
                record.addedNodes?.forEach(node => {
                    if (node.nodeType === 1) scheduleTranslation(node);
                    if (node.nodeType === 3) scheduleTranslation(node.parentElement);
                });
            });
        });
        mutationObserver.observe(root.document.body, { childList: true, subtree: true });
    }

    root.DLegalContentTranslation = Object.freeze({
        isEligibleText,
        getOverflowMode,
        preserveOuterWhitespace,
        refresh: scheduleTranslation,
        splitTextForTranslation,
        translateTexts,
    });

    if (root.document?.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', start, { once: true });
    else start();
}(window));
