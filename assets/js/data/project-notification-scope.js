"use strict";

(function exposeProjectNotificationScope(root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    if (root) root.DLegalProjectNotificationScope = Object.freeze(api);
})(typeof globalThis !== 'undefined' ? globalThis : this, function createProjectNotificationScope() {
    function isArchivedProjectRecord(project) {
        const lifecycleStatus = String(project?.lifecycleStatus || '').trim().toLowerCase();
        if (lifecycleStatus === 'archived') return true;
        if (lifecycleStatus === 'active') return false;
        return project?.archived === true;
    }

    function filterActiveProjectNotifications(notifications, projects, isArchived = isArchivedProjectRecord) {
        const projectById = new Map();
        (Array.isArray(projects) ? projects : [])
            .filter(project => project && String(project.id || '').trim())
            .forEach(project => {
                [project.id, project.code].forEach(alias => {
                    const key = String(alias || '').trim();
                    if (key) projectById.set(key, project);
                });
            });
        return (Array.isArray(notifications) ? notifications : []).filter(notification => {
            const projectId = String(notification?.projectId || '').trim();
            const project = projectById.get(projectId);
            return !project || !isArchived(project);
        });
    }

    return { filterActiveProjectNotifications, isArchivedProjectRecord };
});
