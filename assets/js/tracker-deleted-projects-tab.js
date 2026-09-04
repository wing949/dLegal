(function () {
    'use strict';

    const BUTTON_ID = 'trackerDeletedProjectsScopeButton';
    const DASHBOARD_ID = 'trackerDashboardView';
    const WORKSPACE_ID = 'trackerDeletedWorkspace';
    const WORKSPACE_TABLE_BODY_ID = 'trackerDeletedProjectsWorkspaceTableBody';
    const WORKSPACE_STATE_ID = 'trackerDeletedWorkspaceState';
    const WORKSPACE_SELECT_ALL_ID = 'trackerDeletedProjectsSelectAll';
    const WORKSPACE_COUNT_ID = 'trackerDeletedProjectsCount';
    const WORKSPACE_LOAD_MORE_ID = 'trackerDeletedProjectsLoadMore';
    const WORKSPACE_DELETE_ID = 'trackerDeletedProjectsPermanentDelete';
    const WORKSPACE_FOOTER_ID = 'trackerDeletedProjectsWorkspaceFooter';
    const SCOPE_IDS = ['trackerPortfolioScopeTab', 'trackerCompletedScopeTab', 'trackerMyWorkScopeTab', BUTTON_ID];

    const deletedScopeState = {
        active: false,
        hasLoaded: false,
        rendering: false,
        syncingTabs: false,
        scopeObserver: null,
        scopeSyncFrame: null,
        stateObserver: null
    };

    function getAccessState() {
        return window.dLegalProjectSync?.getState?.() || {};
    }

    function canViewDeletedProjects(access = getAccessState()) {
        const role = String(access?.role || '').trim().toLowerCase();
        if (access?.canRead !== true || access?.canAdmin !== true || !['owner', 'admin'].includes(role)) {
            return false;
        }
        if (Array.isArray(access?.permissions)) {
            return access.permissions.includes('project.delete');
        }
        if (typeof window.hasDLegalProjectPermission === 'function') {
            return window.hasDLegalProjectPermission('project.delete');
        }
        return false;
    }

    function trackerDeletedText(key, fallback, params = {}) {
        return window.DLegalI18n?.t?.(key, params, fallback) || fallback;
    }

    function escapeMarkup(value) {
        if (typeof window.escapeHtml === 'function') return window.escapeHtml(String(value ?? ''));
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    function inlineValue(value) {
        return typeof window.getInlineJavaScriptLiteral === 'function'
            ? window.getInlineJavaScriptLiteral(value)
            : JSON.stringify(String(value ?? ''));
    }

    function getDeletedProjectsState() {
        try {
            return typeof deletedProjectsViewState === 'object' && deletedProjectsViewState
                ? deletedProjectsViewState
                : null;
        } catch (_error) {
            return null;
        }
    }

    function formatDeletedValue(value, fallback = 'Chưa cập nhật') {
        const text = String(value ?? '').trim();
        return text || fallback;
    }

    function formatDeletedTimestamp(value) {
        if (typeof window.formatDeletedProjectTimestamp === 'function') {
            return window.formatDeletedProjectTimestamp(value);
        }
        const date = value ? new Date(value) : null;
        if (!date || Number.isNaN(date.getTime())) return 'Không rõ thời điểm';
        return new Intl.DateTimeFormat('vi-VN', {
            day: '2-digit', month: '2-digit', year: 'numeric',
            hour: '2-digit', minute: '2-digit'
        }).format(date);
    }

    function getConstructionLevelLabel(level) {
        const labels = {
            'cap-i': 'Cấp I',
            'cap-ii': 'Cấp II',
            'cap-iii': 'Cấp III',
            'cap-iv': 'Cấp IV',
            'cap-v': 'Cấp V'
        };
        return labels[String(level || '').toLowerCase()] || level || '';
    }

    function getConstructionGroupLabel(project) {
        const value = String(project?.scale || project?.constructionGroup || '').trim();
        const labels = {
            'nhom-a': 'Dự án Nhóm A',
            'nhom-b': 'Dự án Nhóm B',
            'nhom-c': 'Dự án Nhóm C'
        };
        return labels[value.toLowerCase()] || value;
    }

    function getProjectField(project, field, fallback = '') {
        const aliases = {
            address: ['address', 'projectAddress'],
            scaleDescription: ['scaleDescription', 'scaleText']
        };
        const keys = aliases[field] || [field];
        for (const key of keys) {
            const value = String(project?.[key] ?? '').trim();
            if (value) return value;
        }
        return fallback;
    }

    function renderDeletedProjectRow(project, index) {
        const state = getDeletedProjectsState();
        const projectId = String(project?.projectId || project?.id || '');
        if (!projectId) return '';
        const projectCode = formatDeletedValue(project?.code, `DA-${projectId}`);
        const shortName = formatDeletedValue(project?.shortName);
        const projectName = formatDeletedValue(project?.name, 'Dự án không có tên');
        const investor = formatDeletedValue(project?.investor);
        const address = formatDeletedValue(getProjectField(project, 'address'));
        const scaleDescription = formatDeletedValue(getProjectField(project, 'scaleDescription'));
        const constructionGroup = formatDeletedValue(getConstructionGroupLabel(project));
        const constructionLevel = formatDeletedValue(getConstructionLevelLabel(project?.constructionLevel));
        const deletedAt = formatDeletedValue(formatDeletedTimestamp(project?.deletedAt), 'Không rõ thời điểm');
        const checked = Boolean(state?.selectedIds?.has?.(projectId));
        const selectLabel = trackerDeletedText(
            'tracker.deletedWorkspace.selectProject',
            `Chọn dự án ${projectName}`,
            { name: projectName }
        );
        return `
            <tr data-project-id="${escapeMarkup(projectId)}">
                <td data-label="${escapeMarkup(trackerDeletedText('tracker.deletedWorkspace.selectHeader', 'Chọn'))}" class="tracker-deleted-project-select-cell">
                    <label class="deleted-project-selector" title="${escapeMarkup(selectLabel)}">
                        <input type="checkbox" ${checked ? 'checked' : ''}
                            aria-label="${escapeMarkup(selectLabel)}"
                            onchange="toggleDeletedProjectsWorkspaceItem(${inlineValue(projectId)}, this.checked)">
                    </label>
                </td>
                <td data-label="${escapeMarkup(trackerDeletedText('tracker.deletedWorkspace.indexHeader', 'STT'))}" class="tracker-deleted-project-index-cell">${index + 1}</td>
                <td data-label="${escapeMarkup(trackerDeletedText('tracker.deletedWorkspace.codeLabel', 'Mã dự án'))}" class="tracker-deleted-project-code-cell"><strong title="${escapeMarkup(projectCode)}">${escapeMarkup(projectCode)}</strong></td>
                <td data-label="${escapeMarkup(trackerDeletedText('tracker.deletedWorkspace.shortNameLabel', 'Tên viết tắt'))}"><span title="${escapeMarkup(shortName)}">${escapeMarkup(shortName)}</span></td>
                <td data-label="${escapeMarkup(trackerDeletedText('tracker.deletedWorkspace.nameLabel', 'Tên dự án'))}"><strong title="${escapeMarkup(projectName)}">${escapeMarkup(projectName)}</strong></td>
                <td data-label="${escapeMarkup(trackerDeletedText('tracker.deletedWorkspace.investorLabel', 'Chủ đầu tư'))}"><span title="${escapeMarkup(investor)}">${escapeMarkup(investor)}</span></td>
                <td data-label="${escapeMarkup(trackerDeletedText('tracker.deletedWorkspace.addressLabel', 'Địa chỉ dự án'))}"><span title="${escapeMarkup(address)}">${escapeMarkup(address)}</span></td>
                <td data-label="${escapeMarkup(trackerDeletedText('tracker.deletedWorkspace.scaleDescriptionLabel', 'Quy mô'))}"><span title="${escapeMarkup(scaleDescription)}">${escapeMarkup(scaleDescription)}</span></td>
                <td data-label="${escapeMarkup(trackerDeletedText('tracker.deletedWorkspace.groupLabel', 'Nhóm dự án'))}"><span title="${escapeMarkup(constructionGroup)}">${escapeMarkup(constructionGroup)}</span></td>
                <td data-label="${escapeMarkup(trackerDeletedText('tracker.deletedWorkspace.levelLabel', 'Cấp công trình'))}"><span title="${escapeMarkup(constructionLevel)}">${escapeMarkup(constructionLevel)}</span></td>
                <td data-label="${escapeMarkup(trackerDeletedText('tracker.deletedWorkspace.deletedAtLabel', 'Đã xóa'))}"><time datetime="${escapeMarkup(project?.deletedAt || '')}" title="${escapeMarkup(deletedAt)}">${escapeMarkup(deletedAt)}</time></td>
            </tr>
        `;
    }

    function renderDeletedProjectsEmptyRow() {
        const emptyText = trackerDeletedText(
            'tracker.deletedWorkspace.empty',
            'Chưa có dự án nào trong danh sách đã xóa.'
        );
        return `
            <tr class="tracker-deleted-projects-empty-row">
                <td colspan="11">
                    <div class="tracker-deleted-projects-empty-state">
                        <i class="fa-regular fa-folder-open" aria-hidden="true"></i>
                        <span>${escapeMarkup(emptyText)}</span>
                    </div>
                </td>
            </tr>
        `;
    }

    function renderDeletedProjectsWorkspace() {
        const workspace = document.getElementById(WORKSPACE_ID);
        const tableBody = document.getElementById(WORKSPACE_TABLE_BODY_ID);
        const stateElement = document.getElementById(WORKSPACE_STATE_ID);
        const selectAll = document.getElementById(WORKSPACE_SELECT_ALL_ID);
        const countElement = document.getElementById(WORKSPACE_COUNT_ID);
        const loadMore = document.getElementById(WORKSPACE_LOAD_MORE_ID);
        const permanentDelete = document.getElementById(WORKSPACE_DELETE_ID);
        const footer = document.getElementById(WORKSPACE_FOOTER_ID);
        const state = getDeletedProjectsState();
        if (!workspace || !tableBody || !stateElement || !state) return;
        if (deletedScopeState.rendering) return;
        deletedScopeState.rendering = true;
        try {
            const projects = Array.isArray(state.projects) ? state.projects : [];
            const visibleProjects = projects;
            stateElement.classList.toggle('is-error', Boolean(state.error));
            const statusText = state.error || (
                state.loading && !projects.length
                    ? trackerDeletedText('tracker.deletedWorkspace.loading', 'Đang tải danh sách dự án đã xóa…')
                    : ''
            );
            stateElement.textContent = statusText;
            stateElement.hidden = !statusText;
            tableBody.innerHTML = visibleProjects.length
                ? visibleProjects.map((project, index) => renderDeletedProjectRow(project, index)).join('')
                : (statusText ? '' : renderDeletedProjectsEmptyRow());
            const loadedIds = projects.map(project => String(project?.projectId || project?.id || '')).filter(Boolean);
            const selectedCount = loadedIds.filter(projectId => state.selectedIds?.has?.(projectId)).length;
            const countText = selectedCount
                ? trackerDeletedText('tracker.deletedWorkspace.countSelected', `${projects.length} dự án đã tải · ${selectedCount} đã chọn`, { count: projects.length, selected: selectedCount })
                : trackerDeletedText('tracker.deletedWorkspace.count', `${projects.length} dự án đã tải`, { count: projects.length });
            if (countElement) countElement.textContent = countText;
            if (selectAll) {
                selectAll.disabled = !loadedIds.length || state.deleting;
                selectAll.checked = Boolean(loadedIds.length) && selectedCount === loadedIds.length;
                selectAll.indeterminate = selectedCount > 0 && selectedCount < loadedIds.length;
            }
            if (loadMore) {
                loadMore.hidden = !state.nextCursor;
                loadMore.disabled = Boolean(state.loading || state.deleting);
                loadMore.setAttribute('aria-busy', state.loading ? 'true' : 'false');
            }
            if (footer) footer.hidden = !state.nextCursor;
            if (permanentDelete) {
                permanentDelete.hidden = !canViewDeletedProjects();
                permanentDelete.disabled = selectedCount < 1 || Boolean(state.deleting);
            }
            window.DLegalI18n?.translateDocument?.(workspace);
        } finally {
            deletedScopeState.rendering = false;
        }
    }

    function syncScopeTabs() {
        if (deletedScopeState.syncingTabs) return;
        deletedScopeState.syncingTabs = true;
        try {
            SCOPE_IDS.forEach(id => {
                const tab = document.getElementById(id);
                if (!tab || !tab.classList) return;
                if (id === BUTTON_ID) {
                    const selected = deletedScopeState.active;
                    if (tab.classList.contains('is-active') !== selected) tab.classList.toggle('is-active', selected);
                    if (tab.getAttribute('aria-selected') !== String(selected)) tab.setAttribute('aria-selected', String(selected));
                    if (tab.tabIndex !== (selected ? 0 : -1)) tab.tabIndex = selected ? 0 : -1;
                } else if (deletedScopeState.active) {
                    if (tab.classList.contains('is-active')) tab.classList.remove('is-active');
                    if (tab.getAttribute('aria-selected') !== 'false') tab.setAttribute('aria-selected', 'false');
                    if (tab.tabIndex !== -1) tab.tabIndex = -1;
                }
            });
        } finally {
            deletedScopeState.syncingTabs = false;
        }
    }

    function bindScopeObserver() {
        if (deletedScopeState.scopeObserver || !window.MutationObserver) return;
        const tabs = document.getElementById('trackerDashboardScopeTabs');
        if (!tabs) return;
        deletedScopeState.scopeObserver = new MutationObserver(() => {
            if (!deletedScopeState.active || deletedScopeState.syncingTabs || deletedScopeState.scopeSyncFrame) return;
            const schedule = window.requestAnimationFrame || (callback => window.setTimeout(callback, 0));
            deletedScopeState.scopeSyncFrame = schedule(() => {
                deletedScopeState.scopeSyncFrame = null;
                if (deletedScopeState.active) syncScopeTabs();
            });
        });
        deletedScopeState.scopeObserver.observe(tabs, {
            subtree: true,
            attributes: true,
            attributeFilter: ['class', 'aria-selected', 'tabindex']
        });
    }

    function syncDeletedWorkspaceVisibility() {
        const dashboard = document.getElementById(DASHBOARD_ID);
        const workspace = document.getElementById(WORKSPACE_ID);
        if (dashboard) dashboard.classList.toggle('deleted-mode', deletedScopeState.active);
        if (workspace) workspace.hidden = !deletedScopeState.active;
        const modal = document.getElementById('deletedProjectsModal');
        if (deletedScopeState.active && modal && !modal.hidden) {
            if (typeof window.closeDeletedProjectsModal === 'function') window.closeDeletedProjectsModal();
            else modal.hidden = true;
        }
        syncScopeTabs();
        if (deletedScopeState.active) renderDeletedProjectsWorkspace();
    }

    function resetDeletedProjectsState() {
        const state = getDeletedProjectsState();
        if (!state) return false;
        state.requestToken += 1;
        state.projects = [];
        state.selectedIds?.clear?.();
        state.nextCursor = null;
        state.loading = false;
        state.deleting = false;
        state.error = '';
        return true;
    }

    function ensureDeletedProjectsLoaded() {
        const state = getDeletedProjectsState();
        if (!state || deletedScopeState.hasLoaded || state.loading) {
            renderDeletedProjectsWorkspace();
            return;
        }
        deletedScopeState.hasLoaded = true;
        resetDeletedProjectsState();
        renderDeletedProjectsWorkspace();
        if (typeof window.loadDeletedProjectsPage !== 'function') {
            state.error = trackerDeletedText('tracker.deletedWorkspace.unavailable', 'Chức năng tra cứu dự án đã xóa chưa sẵn sàng.');
            renderDeletedProjectsWorkspace();
            return;
        }
        void Promise.resolve(window.loadDeletedProjectsPage()).then(
            () => renderDeletedProjectsWorkspace(),
            () => renderDeletedProjectsWorkspace()
        );
    }

    function toggleDeletedProjectsWorkspaceItem(projectId, checked) {
        if (typeof window.toggleDeletedProjectSelection === 'function') {
            window.toggleDeletedProjectSelection(projectId, checked);
        }
        renderDeletedProjectsWorkspace();
    }

    function toggleDeletedProjectsWorkspaceSelection(checked) {
        if (typeof window.toggleAllDeletedProjects === 'function') {
            window.toggleAllDeletedProjects(checked);
        }
        renderDeletedProjectsWorkspace();
    }

    function openDeletedProjectsScope() {
        if (!canViewDeletedProjects()) return false;
        deletedScopeState.active = true;
        if (typeof window.setTrackerDashboardScope === 'function') {
            window.setTrackerDashboardScope('completed');
        }
        window.DLegalUiState?.replaceUiState?.({ scope: 'deleted', tab: 'tracker' });
        syncDeletedWorkspaceVisibility();
        ensureDeletedProjectsLoaded();
        return true;
    }

    function leaveDeletedProjectsScope() {
        if (!deletedScopeState.active) return;
        deletedScopeState.active = false;
        syncDeletedWorkspaceVisibility();
    }

    function bindExistingScopeTabs() {
        ['trackerPortfolioScopeTab', 'trackerCompletedScopeTab', 'trackerMyWorkScopeTab'].forEach(id => {
            document.getElementById(id)?.addEventListener('click', leaveDeletedProjectsScope);
        });
    }

    function bindStateObserver() {
        if (deletedScopeState.stateObserver || !window.MutationObserver) return;
        const stateElement = document.getElementById('deletedProjectsState');
        const listElement = document.getElementById('deletedProjectsList');
        if (!stateElement || !listElement) return;
        deletedScopeState.stateObserver = new MutationObserver(() => {
            if (deletedScopeState.active) renderDeletedProjectsWorkspace();
        });
        [stateElement, listElement].forEach(element => deletedScopeState.stateObserver.observe(element, {
            childList: true,
            characterData: true,
            subtree: true,
            attributes: true
        }));
    }

    function syncDeletedProjectsScope(access = getAccessState()) {
        const button = document.getElementById(BUTTON_ID);
        const canView = canViewDeletedProjects(access);
        const requestedState = window.DLegalUiState?.readUiState?.() || {};
        if (button) button.hidden = !canView;
        // The former portfolio button remains a DOM-compatible fallback but
        // cannot present a second entry point once the dedicated tab is ready.
        const legacyButton = document.getElementById('trackerDeletedProjectsButton');
        if (legacyButton) legacyButton.hidden = true;
        if (!canView) {
            deletedScopeState.active = false;
            syncDeletedWorkspaceVisibility();
            if (
                requestedState.scope === 'deleted'
                && ['ready', 'forbidden', 'signed-out', 'error'].includes(String(access?.phase || ''))
            ) {
                window.DLegalUiState?.replaceUiState?.({ scope: 'portfolio', tab: 'tracker' });
            }
            return;
        }
        bindStateObserver();
        if (requestedState.scope === 'deleted' && !deletedScopeState.active) {
            openDeletedProjectsScope();
            return;
        }
        if (deletedScopeState.active) {
            syncDeletedWorkspaceVisibility();
            ensureDeletedProjectsLoaded();
        }
    }

    window.canViewDeletedProjects = canViewDeletedProjects;
    window.openDeletedProjectsScope = openDeletedProjectsScope;
    window.toggleDeletedProjectsWorkspaceItem = toggleDeletedProjectsWorkspaceItem;
    window.toggleDeletedProjectsWorkspaceSelection = toggleDeletedProjectsWorkspaceSelection;
    window.addEventListener('dlegal:project-access', event => {
        syncDeletedProjectsScope(event?.detail || {});
    });
    window.addEventListener('dlegal:locale-change', () => {
        if (deletedScopeState.active) renderDeletedProjectsWorkspace();
    });
    bindExistingScopeTabs();
    bindScopeObserver();
    bindStateObserver();
    syncDeletedProjectsScope();
})();
