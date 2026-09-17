(function attachProjectResultLinking(root) {
    'use strict';

    if (!root) return;

    function getSharePointUrls(revision) {
        const values = Array.isArray(revision?.sharePointUrls)
            ? revision.sharePointUrls
            : (revision?.sharePointUrl ? [revision.sharePointUrl] : []);
        return [...new Set(values.map(value => String(value || '').trim()).filter(Boolean))];
    }

    function hasArtifacts(revision) {
        return getSharePointUrls(revision).length > 0
            || (Array.isArray(revision?.files) && revision.files.length > 0);
    }

    function timestampValue(value) {
        if (value && typeof value.toDate === 'function') {
            const date = value.toDate();
            return date instanceof Date ? date.getTime() : 0;
        }
        const parsed = Date.parse(String(value || ''));
        return Number.isFinite(parsed) ? parsed : 0;
    }

    function pickLatestArtifactRevision(revisions) {
        return (Array.isArray(revisions) ? revisions : [])
            .filter(hasArtifacts)
            .sort((left, right) => (
                Number(right?.revisionNo || 0) - Number(left?.revisionNo || 0)
                || timestampValue(right?.createdAt || right?.checkedInAt) - timestampValue(left?.createdAt || left?.checkedInAt)
                || String(right?.id || '').localeCompare(String(left?.id || ''))
            ))[0] || null;
    }

    function getBaseWorkItemKey(itemKey) {
        return String(itemKey || '').trim().replace(/__(amendment_[1-9]\d*)$/, '');
    }

    function resolveProcedureFinalResultLabel({ stepId, itemKey, fallback = 'Kết quả' } = {}) {
        const policyKey = `${Number(stepId || 0)}:${getBaseWorkItemKey(itemKey)}`;
        const labels = {
            '2:submission': 'Văn bản chấp thuận',
            '3:infra_submission': 'Văn bản chấp thuận đấu nối hạ tầng kỹ thuật'
        };
        return labels[policyKey] || String(fallback || 'Kết quả').trim() || 'Kết quả';
    }

    function selectProcedureFinalResultEntries(entries, requiresFinalResult = false) {
        const normalizedEntries = (Array.isArray(entries) ? entries : []).filter(Boolean);
        if (!requiresFinalResult) return normalizedEntries;
        return normalizedEntries.filter(entry => entry?.isFinalResultWorkItem === true);
    }

    function buildCheckInResultDocument({ projectId, workItem, revision }) {
        if (!projectId || !workItem?.id || !revision?.id || !hasArtifacts(revision)) return null;
        const revisionNo = Number(revision.revisionNo || 0);
        const revisionLabel = Number.isInteger(revisionNo) && revisionNo > 0 ? `R${revisionNo}` : 'Check-in';
        return {
            id: `checkin-result-${String(workItem.id)}-${String(revision.id)}`,
            projectId: String(projectId),
            workItemId: String(workItem.id),
            purpose: 'final_result',
            direction: 'incoming',
            sourceType: 'checkin_revision',
            sourceRecordType: 'revision',
            sourceRecordId: String(revision.id),
            sourceRevisionId: String(revision.id),
            relatedRevisionId: String(revision.id),
            workItemTitle: String(workItem.title || workItem.name || '').trim(),
            revisionNo,
            number: revisionLabel,
            subject: String(revision.note || workItem.title || 'Kết quả check-in').trim(),
            sharePointUrls: getSharePointUrls(revision),
            files: Array.isArray(revision.files) ? revision.files : [],
            createdAt: revision.createdAt || revision.checkedInAt || ''
        };
    }

    function resolveEmbedResultLabel(documentItem, fallbackLabel = '', options = {}) {
        const fallback = String(fallbackLabel || '').trim();
        const purpose = String(documentItem?.purpose || '').trim();
        const sourceType = String(documentItem?.sourceType || '').trim();
        if (
            purpose === 'final_result' &&
            sourceType !== 'checkin_revision' &&
            options?.isFinalResultWorkItem === true
        ) return options.finalResultLabel || resolveProcedureFinalResultLabel(options);
        return fallback;
    }

    function resolvePortfolioHost(host) {
        if (host?.isConnected) return host;
        const documentRef = root.document;
        const currentHost = documentRef?.getElementById?.('projectResultPortfolioPanel');
        return currentHost?.isConnected ? currentHost : null;
    }

    root.DLegalProjectResultLinking = Object.freeze({
        getSharePointUrls,
        hasArtifacts,
        pickLatestArtifactRevision,
        getBaseWorkItemKey,
        resolveProcedureFinalResultLabel,
        selectProcedureFinalResultEntries,
        buildCheckInResultDocument,
        resolveEmbedResultLabel,
        resolvePortfolioHost
    });
})(typeof window !== 'undefined' ? window : globalThis);
