(function bootstrapProjectCreateFastPath(global) {
    'use strict';

    const pendingIds = new Set();
    const operations = new Map();

    function normalizeProjectId(projectId) {
        return String(projectId ?? '').trim();
    }

    function safeRender(render) {
        if (typeof render !== 'function') return;
        try {
            render();
        } catch (error) {
            // Rendering errors must not turn a completed persistence operation into a
            // false rollback. The caller still receives the original result.
            console.warn('Không thể cập nhật giao diện sau khi tạo dự án.', error);
        }
    }

    function mark(name) {
        try {
            global.performance?.mark?.(name);
        } catch (_) {
            // Performance instrumentation is optional and must never affect creation.
        }
    }

    function toPersistenceError(result) {
        if (result?.error instanceof Error) return result.error;
        const message = String(
            result?.error?.message
            || result?.message
            || 'Không thể đồng bộ dự án mới.'
        );
        const error = new Error(message);
        if (result && typeof result === 'object') error.syncResult = result;
        return error;
    }

    function removeOptimisticProject(project, projects) {
        if (!Array.isArray(projects)) return false;
        const index = projects.findIndex(candidate => candidate === project);
        if (index < 0) return false;
        projects.splice(index, 1);
        return true;
    }

    function begin({
        project,
        projects,
        render,
        persist,
        onCommitted,
        onFailed
    } = {}) {
        const projectId = normalizeProjectId(project?.id);
        if (!projectId) throw new Error('Dự án mới phải có mã định danh trước khi hiển thị.');
        if (!Array.isArray(projects)) throw new Error('Danh sách dự án chưa sẵn sàng.');
        if (typeof persist !== 'function') throw new Error('Thiếu tác vụ đồng bộ dự án mới.');
        if (pendingIds.has(projectId)) {
            return operations.get(projectId);
        }

        pendingIds.add(projectId);
        const operation = {
            id: projectId,
            promise: null
        };
        operations.set(projectId, operation);

        // This is deliberately synchronous: the user must see the project before
        // any network work begins.
        mark('dlegal-project-create-click');
        safeRender(render);
        mark('dlegal-project-create-visible');

        operation.promise = Promise.resolve()
            .then(() => persist())
            .then(result => {
                if (!result || result.ok !== true) throw toPersistenceError(result);
                pendingIds.delete(projectId);
                operations.delete(projectId);
                try {
                    if (typeof onCommitted === 'function') onCommitted(result, project);
                } catch (error) {
                    console.warn('Không thể hoàn tất cập nhật giao diện sau khi tạo dự án.', error);
                }
                safeRender(render);
                return result;
            })
            .catch(error => {
                pendingIds.delete(projectId);
                operations.delete(projectId);
                removeOptimisticProject(project, projects);
                try {
                    if (typeof onFailed === 'function') onFailed(error, project);
                } catch (callbackError) {
                    console.warn('Không thể hiển thị lỗi tạo dự án.', callbackError);
                }
                safeRender(render);
                return { ok: false, error };
            });

        return operation;
    }

    function isPending(projectId) {
        return pendingIds.has(normalizeProjectId(projectId));
    }

    function resetForm(documentRef = global.document) {
        if (!documentRef?.getElementById) return;
        const clearIds = [
            'newProjCode',
            'newProjShortName',
            'newProjName',
            'newProjInvestor',
            'newProjAddress',
            'newProjIndustrialPark',
            'newProjScaleDescription',
            'newProjLogo',
            'newProjRenderings',
            'newProjProvince'
        ];
        clearIds.forEach(id => {
            const element = documentRef.getElementById(id);
            if (element) element.value = '';
        });
        const industrialPark = documentRef.getElementById('newProjIndustrialPark');
        if (industrialPark?.dataset) {
            delete industrialPark.dataset.industrialZoneId;
            delete industrialPark.dataset.industrialZoneName;
        }
        const constructionLevel = documentRef.getElementById('newProjConstructionLevel');
        if (constructionLevel) constructionLevel.value = 'cap-ii';
    }

    global.DLegalProjectCreateFastPath = Object.freeze({
        begin,
        isPending,
        resetForm
    });
}(typeof window !== 'undefined' ? window : globalThis));
