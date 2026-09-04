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

    function readUiState(searchOrUrl = '', browserLocation = (typeof window !== 'undefined' ? window.location : null)) {
        let pathname = '';
        let search = '';

        const raw = String(
            searchOrUrl !== '' && searchOrUrl !== null && searchOrUrl !== undefined
                ? searchOrUrl
                : (browserLocation ? `${browserLocation.pathname || ''}${browserLocation.search || ''}` : '')
        ).trim();

        if (raw) {
            if (raw.startsWith('http://') || raw.startsWith('https://')) {
                try {
                    const parsed = new URL(raw);
                    pathname = parsed.pathname;
                    search = parsed.search;
                } catch {
                    pathname = '';
                    search = raw;
                }
            } else if (raw.startsWith('/')) {
                const queryIndex = raw.indexOf('?');
                if (queryIndex >= 0) {
                    pathname = raw.slice(0, queryIndex);
                    search = raw.slice(queryIndex);
                } else {
                    pathname = raw;
                    search = '';
                }
            } else if (raw.startsWith('?')) {
                search = raw;
                pathname = browserLocation?.pathname || '/app';
            } else {
                if (raw.includes('=') && !raw.includes('/')) {
                    search = `?${raw}`;
                    pathname = browserLocation?.pathname || '/app';
                } else {
                    pathname = raw;
                }
            }
        } else if (browserLocation) {
            pathname = browserLocation.pathname || '/app';
            search = browserLocation.search || '';
        }

        const params = new URLSearchParams(search.replace(/^\?/, ''));
        const legacyTab = params.get('autotab');
        const status = cleanValue(params.get('myStatus'), 'open');

        let tab = 'tracker';
        let scope = 'portfolio';
        let project = '';
        let step = '';
        let item = '';

        // Decode path-based routing (e.g. /app/du-an/D2503_FRT2/buoc-1/dau-viec-2)
        const cleanPath = pathname.replace(/\/+$/, '') || '/app';
        const projectMatch = cleanPath.match(/^\/app\/du-an\/([^/]+)(?:\/(?:buoc|thu-tuc)-([0-9]+))?(?:\/(?:dau-viec|item)-([0-9]+))?$/i);
        if (projectMatch) {
            tab = 'tracker';
            scope = 'portfolio';
            project = cleanValue(decodeURIComponent(projectMatch[1]));
            step = cleanValue(projectMatch[2]);
            item = cleanValue(projectMatch[3]);
        } else if (/^\/app\/(?:du-an-da-thuc-hien|completed)$/i.test(cleanPath)) {
            tab = 'tracker';
            scope = 'completed';
        } else if (/^\/app\/(?:cong-viec-cua-toi|my-work|mine)$/i.test(cleanPath)) {
            tab = 'tracker';
            scope = 'mine';
        } else if (/^\/app\/(?:du-an-da-xoa|deleted-projects|deleted)$/i.test(cleanPath)) {
            tab = 'tracker';
            scope = 'deleted';
        } else if (/^\/app\/(?:quy-trinh|roadmap)$/i.test(cleanPath)) {
            tab = 'roadmap';
        } else if (/^\/app\/(?:van-ban|library)$/i.test(cleanPath)) {
            tab = 'library';
        } else if (/^\/app\/(?:du-lieu(?:-noi-bo)?|internal)$/i.test(cleanPath)) {
            tab = 'internal';
        }

        // Allow query params to override or provide fallbacks (backward compatibility)
        if (params.has('tab') || legacyTab) {
            tab = normalizeMainTab(params.get('tab') || legacyTab);
        }
        if (['completed', 'mine', 'portfolio', 'deleted'].includes(params.get('scope'))) {
            scope = params.get('scope');
        }
        if (params.has('project')) project = cleanValue(params.get('project'));
        if (params.has('step')) step = cleanValue(params.get('step'));
        if (params.has('item')) item = cleanValue(params.get('item'));

        return {
            tab,
            scope,
            project,
            step,
            item,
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
        const currentState = readUiState(`${url.pathname}${url.search}`);
        const nextState = { ...currentState };

        const hasUpdate = (key) => Object.prototype.hasOwnProperty.call(updates, key);

        if (hasUpdate('tab')) nextState.tab = normalizeMainTab(updates.tab);
        if (hasUpdate('scope')) nextState.scope = ['completed', 'mine', 'portfolio', 'deleted'].includes(updates.scope) ? updates.scope : 'portfolio';
        if (hasUpdate('project')) nextState.project = cleanValue(updates.project);
        if (hasUpdate('step')) nextState.step = cleanValue(updates.step);
        if (hasUpdate('item')) nextState.item = cleanValue(updates.item);
        if (hasUpdate('drawerTab')) nextState.drawerTab = cleanValue(updates.drawerTab);
        if (hasUpdate('libField')) nextState.libField = cleanValue(updates.libField, 'all');
        if (hasUpdate('libType')) nextState.libType = cleanValue(updates.libType, 'all');
        if (hasUpdate('libQuery')) nextState.libQuery = cleanValue(updates.libQuery);
        if (hasUpdate('myWorkStatus')) {
            const status = cleanValue(updates.myWorkStatus);
            nextState.myWorkStatus = MY_WORK_STATUSES.has(status) ? status : 'open';
        }
        if (hasUpdate('myWorkProject')) nextState.myWorkProject = cleanValue(updates.myWorkProject, 'all');
        if (hasUpdate('myWorkQuery')) nextState.myWorkQuery = cleanValue(updates.myWorkQuery);

        // Reset project/step when switching tab away from tracker, switching to a
        // dashboard scope without an explicit project, or explicitly clearing it.
        // A detail link opened from "Công việc của tôi" updates scope and project
        // together; that project must remain in the URL for reload/share.
        const switchingToMineDashboard = hasUpdate('scope')
            && updates.scope === 'mine'
            && !hasUpdate('project');
        if ((hasUpdate('tab') && updates.tab !== 'tracker') || switchingToMineDashboard || updates.project === '') {
            nextState.project = '';
            nextState.step = '';
            nextState.item = '';
            nextState.drawerTab = '';
        }

        // Reset drawerTab when item is cleared
        if (updates.item === '') {
            nextState.item = '';
            nextState.drawerTab = '';
        }

        // Build clean path
        let nextPath = '/app';
        if (nextState.project) {
            nextPath = `/app/du-an/${encodeURIComponent(cleanValue(nextState.project))}`;
            if (nextState.step) {
                nextPath += `/buoc-${encodeURIComponent(cleanValue(nextState.step))}`;
                if (nextState.item) {
                    nextPath += `/dau-viec-${encodeURIComponent(cleanValue(nextState.item))}`;
                }
            }
        } else if (nextState.scope === 'completed') {
            nextPath = '/app/du-an-da-thuc-hien';
        } else if (nextState.scope === 'mine') {
            nextPath = '/app/cong-viec-cua-toi';
        } else if (nextState.scope === 'deleted') {
            nextPath = '/app/du-an-da-xoa';
        } else if (nextState.tab === 'roadmap') {
            nextPath = '/app/quy-trinh';
        } else if (nextState.tab === 'library') {
            nextPath = '/app/van-ban';
        } else if (nextState.tab === 'internal') {
            nextPath = '/app/du-lieu';
        }

        // Preserve external non-state query parameters
        const queryParams = new URLSearchParams();
        for (const [key, val] of url.searchParams.entries()) {
            if (!UI_STATE_KEYS.includes(key) && !['autotab', 'myStatus', 'myProject', 'myQuery', 'project', 'step', 'item', 'drawerTab', 'scope', 'tab'].includes(key)) {
                queryParams.set(key, val);
            }
        }

        if (nextState.project && nextState.scope !== 'portfolio') {
            queryParams.set('scope', nextState.scope);
        }
        if (nextState.drawerTab) queryParams.set('drawerTab', nextState.drawerTab);
        if (nextState.libField && nextState.libField !== 'all') queryParams.set('libField', nextState.libField);
        if (nextState.libType && nextState.libType !== 'all') queryParams.set('libType', nextState.libType);
        if (nextState.libQuery) queryParams.set('libQuery', nextState.libQuery);
        if (nextState.myWorkStatus && nextState.myWorkStatus !== 'open') queryParams.set('myStatus', nextState.myWorkStatus);
        if (nextState.myWorkProject && nextState.myWorkProject !== 'all') queryParams.set('myProject', nextState.myWorkProject);
        if (nextState.myWorkQuery) queryParams.set('myQuery', nextState.myWorkQuery);

        const queryString = queryParams.toString();
        return `${nextPath}${queryString ? `?${queryString}` : ''}${url.hash}`;
    }

    function replaceUiState(updates = {}, browserWindow = root) {
        if (!browserWindow?.location || typeof browserWindow.history?.replaceState !== 'function') return '';
        const currentUrl = `${browserWindow.location.pathname}${browserWindow.location.search}${browserWindow.location.hash}`;
        const nextUrl = buildUiStateUrl(browserWindow.location.href, updates);
        if (nextUrl !== currentUrl) {
            browserWindow.history.replaceState(browserWindow.history.state, '', nextUrl);
        }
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
