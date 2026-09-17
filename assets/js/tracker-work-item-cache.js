(function exposeTrackerWorkItemCache(global) {
    'use strict';

    const CACHE_KEY = 'dlegal_portfolio_work_items_cache_v1';
    const CACHE_KEY_PROJECTS = 'dlegal_projects_cache_v1';
    const CACHE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 ngày

    function isStorageAvailable() {
        try {
            return typeof global.localStorage !== 'undefined' && global.localStorage !== null;
        } catch (_) {
            return false;
        }
    }

    /**
     * Nén và lưu Map<projectId, Map<workItemId, record>> vào localStorage.
     * Lưu trữ đầy đủ các trường phục vụ tính toán trạng thái, tiến độ và deadline.
     */
    function saveWorkItemsCache(groupedItems) {
        if (!isStorageAvailable() || !groupedItems) return false;
        try {
            const payload = {
                timestamp: Date.now(),
                version: 1,
                itemsByProject: {}
            };
            const entries = groupedItems instanceof Map
                ? groupedItems.entries()
                : Object.entries(groupedItems);

            for (const [projectId, itemMap] of entries) {
                if (!projectId) continue;
                const items = [];
                const records = itemMap instanceof Map
                    ? itemMap.values()
                    : (Array.isArray(itemMap) ? itemMap : Object.values(itemMap || {}));

                for (const record of records) {
                    if (!record || !record.id) continue;
                    items.push({
                        id: String(record.id),
                        projectId: String(record.projectId || projectId),
                        stepId: Number(record.stepId) || record.stepId,
                        itemKey: String(record.itemKey || ''),
                        title: String(record.title || ''),
                        status: String(record.status || ''),
                        actualCompletionDate: String(record.actualCompletionDate || ''),
                        assigneeUid: String(record.assigneeUid || ''),
                        assigneeName: String(record.assigneeName || ''),
                        assignees: record.assignees || {},
                        assigneeUids: Array.isArray(record.assigneeUids) ? record.assigneeUids : [],
                        assigneeNames: Array.isArray(record.assigneeNames) ? record.assigneeNames : [],
                        latestRevision: Number(record.latestRevision || 0),
                        latestRevisionId: String(record.latestRevisionId || ''),
                        latestResultDocumentId: String(record.latestResultDocumentId || ''),
                        latestResultRevisionId: String(record.latestResultRevisionId || ''),
                        latestResultSubject: String(record.latestResultSubject || ''),
                        stateRevision: Number(record.stateRevision || 0),
                        isLegacyFallback: false
                    });
                }
                payload.itemsByProject[String(projectId)] = items;
            }

            global.localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
            return true;
        } catch (error) {
            console.warn('Không thể lưu cache đầu việc portfolio.', error);
            return false;
        }
    }

    /**
     * Khôi phục danh sách đầu việc từ localStorage vào Map targetMap.
     * @param {Map} [targetMap] Map để nạp dữ liệu vào (nếu không truyền sẽ tạo Map mới)
     * @param {Array<string>} [validProjectIds] Lọc theo danh sách ID dự án hợp lệ
     * @returns {Map} Map đã nạp dữ liệu
     */
    function restoreWorkItemsCache(targetMap = null, validProjectIds = null) {
        const map = targetMap instanceof Map ? targetMap : new Map();
        if (!isStorageAvailable()) return map;

        try {
            const raw = global.localStorage.getItem(CACHE_KEY);
            if (!raw) return map;

            const data = JSON.parse(raw);
            if (!data || typeof data !== 'object' || !data.itemsByProject) {
                return map;
            }

            if (Date.now() - (Number(data.timestamp) || 0) > CACHE_MAX_AGE_MS) {
                global.localStorage.removeItem(CACHE_KEY);
                return map;
            }

            const allowedIds = Array.isArray(validProjectIds) && validProjectIds.length
                ? new Set(validProjectIds.map(String))
                : null;

            for (const [projectId, items] of Object.entries(data.itemsByProject)) {
                if (allowedIds && !allowedIds.has(String(projectId))) continue;
                if (!map.has(String(projectId))) {
                    map.set(String(projectId), new Map());
                }
                const projectMap = map.get(String(projectId));
                if (Array.isArray(items)) {
                    for (const record of items) {
                        if (record && record.id) {
                            projectMap.set(String(record.id), { ...record, id: String(record.id) });
                        }
                    }
                }
            }
            return map;
        } catch (error) {
            console.warn('Không thể đọc cache đầu việc portfolio.', error);
            return map;
        }
    }

    function saveProjectsCache(projectsList) {
        if (!isStorageAvailable() || !Array.isArray(projectsList)) return false;
        try {
            const payload = {
                timestamp: Date.now(),
                version: 1,
                projects: projectsList
            };
            global.localStorage.setItem(CACHE_KEY_PROJECTS, JSON.stringify(payload));
            return true;
        } catch (error) {
            console.warn('Không thể lưu cache danh sách dự án.', error);
            return false;
        }
    }

    function restoreProjectsCache() {
        if (!isStorageAvailable()) return [];
        try {
            const raw = global.localStorage.getItem(CACHE_KEY_PROJECTS);
            if (!raw) return [];

            const data = JSON.parse(raw);
            if (!data || typeof data !== 'object' || !Array.isArray(data.projects)) {
                return [];
            }

            if (Date.now() - (Number(data.timestamp) || 0) > CACHE_MAX_AGE_MS) {
                global.localStorage.removeItem(CACHE_KEY_PROJECTS);
                return [];
            }

            return data.projects;
        } catch (error) {
            console.warn('Không thể đọc cache danh sách dự án.', error);
            return [];
        }
    }

    function clearWorkItemsCache() {
        if (!isStorageAvailable()) return;
        try {
            global.localStorage.removeItem(CACHE_KEY);
            global.localStorage.removeItem(CACHE_KEY_PROJECTS);
        } catch (_) {}
    }

    global.DLegalWorkItemCache = Object.freeze({
        save: saveWorkItemsCache,
        restore: restoreWorkItemsCache,
        saveProjects: saveProjectsCache,
        restoreProjects: restoreProjectsCache,
        clear: clearWorkItemsCache,
        CACHE_KEY,
        CACHE_KEY_PROJECTS
    });
})(typeof window !== 'undefined' ? window : globalThis);
