(function exposeDashboardWorkItemHydration(global) {
    'use strict';

    /**
     * Chooses the work-item subscription required by the current tracker view.
     * The Dashboard must hydrate the portfolio; a project detail view only
     * needs the selected project, while the personal view keeps its assignee
     * filter. Rendering is triggered by tracker.js when the subscription emits.
     */
    function sync({
        isDetailActive = false,
        dashboardScope = 'portfolio',
        scopedActiveId = '',
        assigneeUid = '',
        ensure,
        stop
    } = {}) {
        const ensureSubscription = typeof ensure === 'function' ? ensure : null;
        const stopSubscription = typeof stop === 'function' ? stop : null;
        const projectId = String(scopedActiveId || '').trim();

        if (!projectId) {
            stopSubscription?.();
            return;
        }

        const isPortfolioView = !isDetailActive && ['portfolio', 'mine'].includes(dashboardScope);
        const projectIds = isPortfolioView && typeof global.getTrackedProjects === 'function'
            ? global.getTrackedProjects()
                .filter(project => {
                    const lifecycleStatus = String(project?.lifecycleStatus || '').trim().toLowerCase();
                    return lifecycleStatus !== 'archived' && project?.archived !== true;
                })
                .map(project => String(project?.id || '').trim())
                .filter(Boolean)
            : [];
        ensureSubscription?.(projectId, {
            scope: isPortfolioView ? 'portfolio' : 'project',
            assigneeUid: isPortfolioView && dashboardScope === 'mine'
                ? String(assigneeUid || '').trim()
                : '',
            ...(projectIds.length ? { projectIds } : {})
        });
    }

    global.DLegalDashboardWorkItemHydration = Object.freeze({ sync });
})(window);
