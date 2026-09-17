(function exposePortfolioWorkItemSubscription(global) {
    'use strict';

    function normalizeProjectIds(projectIds) {
        if (!Array.isArray(projectIds)) return [];
        return [...new Set(projectIds
            .map(projectId => String(projectId || '').normalize('NFC').trim())
            .filter(Boolean))];
    }

    /**
     * Opens project work-item listeners immediately from the already-loaded
     * project index. The legacy implementation waits for a second state-doc
     * snapshot before fanning out, which makes a fresh Dashboard look empty.
     * The project-list event keeps the fan-out current when projects change.
     */
    async function subscribe({
        projectIds = [],
        onItems,
        onError,
        subscribeProjectWorkItems
    } = {}) {
        if (typeof subscribeProjectWorkItems !== 'function') return () => {};

        let closed = false;
        let reconcileQueue = Promise.resolve();
        const activeIds = new Set();
        const pendingIds = new Set();
        const subscriptions = new Map();
        const itemsByProject = new Map();
        if (typeof global.DLegalWorkItemCache?.restore === 'function') {
            try {
                const cachedMap = global.DLegalWorkItemCache.restore();
                if (cachedMap instanceof Map) {
                    for (const [pid, pMap] of cachedMap.entries()) {
                        if (pMap instanceof Map && pMap.size > 0) {
                            itemsByProject.set(pid, Array.from(pMap.values()));
                        }
                    }
                }
            } catch (_) {}
        }

        const emit = () => {
            if (closed || typeof onItems !== 'function') return;
            onItems([...itemsByProject.values()]
                .flatMap(items => Array.isArray(items) ? items : []));
        };

        const subscribeOne = async projectId => {
            pendingIds.add(projectId);
            try {
                const unsubscribe = await subscribeProjectWorkItems(
                    projectId,
                    items => {
                        if (closed || !activeIds.has(projectId)) return;
                        itemsByProject.set(projectId, Array.isArray(items) ? items : []);
                        emit();
                    },
                    error => {
                        if (closed || !activeIds.has(projectId)) return;
                        onError?.(error);
                    }
                );
                if (closed || !activeIds.has(projectId)) {
                    unsubscribe?.();
                } else {
                    subscriptions.set(projectId, typeof unsubscribe === 'function' ? unsubscribe : null);
                }
            } catch (error) {
                if (!closed && activeIds.has(projectId)) onError?.(error);
            } finally {
                pendingIds.delete(projectId);
            }
        };

        const reconcileNow = async nextProjectIds => {
            const nextIds = new Set(normalizeProjectIds(nextProjectIds));
            activeIds.forEach(projectId => {
                if (nextIds.has(projectId)) return;
                activeIds.delete(projectId);
                itemsByProject.delete(projectId);
                const unsubscribe = subscriptions.get(projectId);
                subscriptions.delete(projectId);
                unsubscribe?.();
            });
            const additions = [];
            nextIds.forEach(projectId => {
                activeIds.add(projectId);
                if (!subscriptions.has(projectId) && !pendingIds.has(projectId)) {
                    additions.push(subscribeOne(projectId));
                }
            });
            await Promise.all(additions);
            if (itemsByProject.size > 0 || nextIds.size === 0) {
                emit();
            }
        };

        const reconcile = nextProjectIds => {
            reconcileQueue = reconcileQueue
                .catch(() => {})
                .then(() => reconcileNow(nextProjectIds));
            return reconcileQueue;
        };

        const onProjectsUpdated = event => {
            const nextIds = event?.detail?.projectIds;
            if (Array.isArray(nextIds)) void reconcile(nextIds);
        };
        global.addEventListener?.('dlegal:projects-updated', onProjectsUpdated);

        await reconcile(projectIds);
        return () => {
            if (closed) return;
            closed = true;
            global.removeEventListener?.('dlegal:projects-updated', onProjectsUpdated);
            activeIds.clear();
            itemsByProject.clear();
            subscriptions.forEach(unsubscribe => unsubscribe?.());
            subscriptions.clear();
        };
    }

    global.DLegalPortfolioWorkItemSubscription = Object.freeze({ subscribe });
})(window);
