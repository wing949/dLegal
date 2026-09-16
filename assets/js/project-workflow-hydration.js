/* global window */

// Hydrate the split project detail before the workflow is rendered.  The
// project index intentionally omits work-item state, so rendering it as if it
// were current makes completed steps briefly appear overdue.  This small
// façade owns the in-flight request and exposes only lifecycle state; tracker
// remains responsible for applying the merged project and refreshing its UI.
(function registerProjectWorkflowHydration(global) {
    const states = new Map();

    function normalizeId(projectId) {
        return String(projectId || '').trim();
    }

    function fingerprint(project) {
        try {
            return JSON.stringify(project || null);
        } catch (_error) {
            return '';
        }
    }

    function getState(projectId) {
        const state = states.get(normalizeId(projectId));
        return state ? { ...state, promise: undefined } : { status: 'idle', fingerprint: '' };
    }

    function clear(projectId = '') {
        const normalizedId = normalizeId(projectId);
        if (normalizedId) states.delete(normalizedId);
        else states.clear();
    }

    function isEnabled() {
        const store = global.dLegalCloudStore;
        return typeof store?.isProjectDataSplitEnabled === 'function'
            && store.isProjectDataSplitEnabled() === true
            && typeof store.loadProjectDetails === 'function';
    }

    function ensure(projectId, options = {}) {
        const normalizedId = normalizeId(projectId);
        if (!normalizedId || !isEnabled()) {
            return Promise.resolve({ status: 'disabled', projectId: normalizedId });
        }

        const getProject = typeof options.getProject === 'function' ? options.getProject : () => null;
        const currentProject = getProject(normalizedId);
        const currentFingerprint = fingerprint(currentProject);
        const previous = states.get(normalizedId);
        if (previous?.status === 'loading' && previous.fingerprint === currentFingerprint) {
            return previous.promise;
        }
        if (previous?.status === 'ready' && previous.fingerprint === currentFingerprint) {
            return Promise.resolve({ ...previous, promise: undefined });
        }

        const token = Symbol(normalizedId);
        const state = {
            status: 'loading',
            projectId: normalizedId,
            fingerprint: currentFingerprint,
            token,
            promise: null,
        };
        state.promise = (async () => {
            try {
                const detail = await global.dLegalCloudStore.loadProjectDetails(normalizedId, currentProject);
                const latestProject = getProject(normalizedId);
                if (states.get(normalizedId)?.token !== token) return getState(normalizedId);
                if (detail && typeof detail === 'object' && latestProject && fingerprint(latestProject) === currentFingerprint) {
                    const merged = { ...latestProject, ...detail, id: latestProject.id };
                    if (fingerprint(merged) !== fingerprint(latestProject) && typeof options.replaceProject === 'function') {
                        options.replaceProject(normalizedId, merged);
                    }
                }
                states.set(normalizedId, {
                    status: 'ready',
                    projectId: normalizedId,
                    fingerprint: fingerprint(getProject(normalizedId)),
                    loadedAt: Date.now(),
                });
                options.onSettled?.(normalizedId, { status: 'ready' });
                return getState(normalizedId);
            } catch (error) {
                if (states.get(normalizedId)?.token !== token) return getState(normalizedId);
                states.set(normalizedId, {
                    status: 'error',
                    projectId: normalizedId,
                    fingerprint: currentFingerprint,
                    error: error?.message || 'Không thể tải chi tiết dự án.',
                });
                options.onSettled?.(normalizedId, { status: 'error', error });
                return getState(normalizedId);
            }
        })();
        states.set(normalizedId, state);
        return state.promise;
    }

    global.DLegalProjectWorkflowHydration = Object.freeze({
        ensure,
        getState,
        isEnabled,
        clear,
    });
}(window));
