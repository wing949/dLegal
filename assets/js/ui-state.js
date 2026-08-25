(function initializeDLegalUiState(root, factory) {
    const api = factory(root);
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    if (root) root.DLegalUiState = api;
})(typeof window !== 'undefined' ? window : globalThis, function createDLegalUiState(root) {
    'use strict';

    const MAIN_TABS = new Set(['tracker', 'roadmap', 'library', 'internal']);
    const MY_WORK_STATUSES = new Set([
        'open',
        'all',
        'not_started',
        'in_progress',
        'revision_required',
        'awaiting_result',
        'completed',
        'overdue'
    ]);
    const UI_STATE_KEYS = Object.freeze([
        'tab',
        'scope',
        'project',
        'step',
        'item',
        'drawerTab',
        'libField',
        'libType',
        'libQuery',
        'myStatus',
        'myProject',
        'myQuery'
    ]);

    function cleanValue(value, fallback = '') {
        const normalized = String(value || '').normalize('NFC').trim();
        return normalized || fallback;
    }

    function normalizeMainTab(value) {
        const normalized = cleanValue(value).toLowerCase();
        return MAIN_TABS.has(normalized) ? normalized : 'tracker';
    }

    function readUiState(search = '') {
        const params = new URLSearchParams(String(search || '').replace(/^\?/, ''));
        const legacyTab = params.get('autotab');
        const status = cleanValue(params.get('myStatus'), 'open');
        return {
            tab: normalizeMainTab(params.get('tab') || legacyTab),
            scope: ['completed', 'mine'].includes(params.get('scope')) ? params.get('scope') : 'portfolio',
            project: cleanValue(params.get('project')),
            step: cleanValue(params.get('step')),
            item: cleanValue(params.get('item')),
            drawerTab: cleanValue(params.get('drawerTab')),
            libField: cleanValue(params.get('libField'), 'all'),
            libType: cleanValue(params.get('libType'), 'all'),
            libQuery: cleanValue(params.get('libQuery')),
            myWorkStatus: MY_WORK_STATUSES.has(status) ? status : 'open',
            myWorkProject: cleanValue(params.get('myProject'), 'all'),
            myWorkQuery: cleanValue(params.get('myQuery'))
        };
    }

    function buildUiStateUrl(currentUrl, updates = {}) {
        const url = new URL(currentUrl, 'https://dlegal.local');
        const updateKeyMap = {
            tab: 'tab',
            scope: 'scope',
            project: 'project',
            step: 'step',
            item: 'item',
            drawerTab: 'drawerTab',
            libField: 'libField',
            libType: 'libType',
            libQuery: 'libQuery',
            myWorkStatus: 'myStatus',
            myWorkProject: 'myProject',
            myWorkQuery: 'myQuery'
        };
        const values = Object.fromEntries(
            Object.entries(updateKeyMap)
                .filter(([sourceKey]) => Object.prototype.hasOwnProperty.call(updates, sourceKey))
                .map(([sourceKey, targetKey]) => [targetKey, updates[sourceKey]])
        );

        url.searchParams.delete('autotab');

        // If explicitly switching tab away from tracker or scope to mine, or clearing project:
        if ((values.tab && values.tab !== 'tracker') || values.scope === 'mine' || values.project === '') {
            if (!Object.prototype.hasOwnProperty.call(values, 'project')) url.searchParams.delete('project');
            if (!Object.prototype.hasOwnProperty.call(values, 'step')) url.searchParams.delete('step');
            if (!Object.prototype.hasOwnProperty.call(values, 'item')) url.searchParams.delete('item');
            if (!Object.prototype.hasOwnProperty.call(values, 'drawerTab')) url.searchParams.delete('drawerTab');
        }

        // If clearing item:
        if (values.item === '') {
            url.searchParams.delete('item');
            url.searchParams.delete('drawerTab');
        }

        UI_STATE_KEYS.forEach(key => {
            if (!Object.prototype.hasOwnProperty.call(values, key)) return;
            const value = cleanValue(values[key]);
            const isDefault = !value
                || (key === 'tab' && value === 'tracker')
                || (key === 'scope' && value === 'portfolio')
                || ((key === 'libField' || key === 'libType' || key === 'myProject') && value === 'all')
                || (key === 'myStatus' && value === 'open');
            if (isDefault) url.searchParams.delete(key);
            else url.searchParams.set(key, value);
        });

        return `${url.pathname}${url.search}${url.hash}`;
    }

    function replaceUiState(updates = {}, browserWindow = root) {
        if (!browserWindow?.location || typeof browserWindow.history?.replaceState !== 'function') return '';
        const nextUrl = buildUiStateUrl(browserWindow.location.href, updates);
        browserWindow.history.replaceState(browserWindow.history.state, '', nextUrl);
        return nextUrl;
    }

    function pushUiState(updates = {}, browserWindow = root) {
        if (!browserWindow?.location || typeof browserWindow.history?.pushState !== 'function') return '';
        const nextUrl = buildUiStateUrl(browserWindow.location.href, updates);
        const currentUrl = `${browserWindow.location.pathname}${browserWindow.location.search}${browserWindow.location.hash}`;
        if (nextUrl !== currentUrl) browserWindow.history.pushState(browserWindow.history.state, '', nextUrl);
        return nextUrl;
    }

    function paginateItems(source, requestedPage = 1, requestedPageSize = 12) {
        const allItems = Array.isArray(source) ? source : [];
        const pageSize = Math.max(1, Math.floor(Number(requestedPageSize) || 12));
        const pageCount = Math.max(1, Math.ceil(allItems.length / pageSize));
        const page = Math.min(pageCount, Math.max(1, Math.floor(Number(requestedPage) || 1)));
        const offset = (page - 1) * pageSize;
        const items = allItems.slice(offset, offset + pageSize);
        return {
            items,
            page,
            pageSize,
            pageCount,
            total: allItems.length,
            start: allItems.length ? offset + 1 : 0,
            end: allItems.length ? offset + items.length : 0
        };
    }

    return Object.freeze({
        normalizeMainTab,
        readUiState,
        buildUiStateUrl,
        replaceUiState,
        pushUiState,
        paginateItems
    });
});
