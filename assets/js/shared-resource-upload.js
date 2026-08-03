(function () {
    const SCOPE_CONFIG = Object.freeze({
        library: Object.freeze({
            permission: 'library.upload',
            triggerLabel: 'Thêm văn bản',
            modalTitle: 'Thêm văn bản vào Thư viện',
            submitLabel: 'Tải văn bản lên',
            defaultType: 'Tài liệu nội bộ'
        }),
        internal: Object.freeze({
            permission: 'internal_data.upload',
            triggerLabel: 'Thêm biểu mẫu',
            modalTitle: 'Thêm tài liệu nội bộ',
            submitLabel: 'Tải tài liệu lên',
            defaultType: 'Biểu mẫu nội bộ'
        })
    });

    const state = {
        resources: { library: [], internal: [] },
        unsubscribers: { library: null, internal: null },
        started: false,
        busy: false,
        activeScope: 'library'
    };

    function getScope(value) {
        const scope = String(value || '').trim().toLowerCase();
        return Object.prototype.hasOwnProperty.call(SCOPE_CONFIG, scope) ? scope : 'library';
    }

    function getCloudStore() {
        return window.dLegalCloudStore || null;
    }

    function hasUploadPermission(scope) {
        const config = SCOPE_CONFIG[getScope(scope)];
        return Boolean(getCloudStore()?.hasPermission?.(config.permission));
    }

    function dispatchUpdate(scope) {
        window.dispatchEvent(new CustomEvent('dlegal:shared-resources-updated', {
            detail: {
                scope: scope || '',
                library: getResources('library'),
                internal: getResources('internal')
            }
        }));
    }

    function getResources(scope) {
        return (state.resources[getScope(scope)] || []).map(resource => ({
            ...resource,
            file: { ...(resource.file || {}) }
        }));
    }

    function setModalStatus(message = '', tone = '') {
        const status = document.getElementById('sharedResourceUploadStatus');
        if (!status) return;
        status.textContent = String(message || '');
        status.classList.toggle('is-error', tone === 'error');
        status.classList.toggle('is-success', tone === 'success');
    }

    function refreshUploadTriggers() {
        document.querySelectorAll('[data-shared-upload-trigger]').forEach(button => {
            const scope = getScope(button.dataset.sharedUploadScope);
            button.hidden = !hasUploadPermission(scope);
        });
    }

    function updateModalScope(scope) {
        const normalizedScope = getScope(scope);
        const config = SCOPE_CONFIG[normalizedScope];
        state.activeScope = normalizedScope;
        const title = document.getElementById('sharedResourceUploadTitle');
        const submit = document.getElementById('sharedResourceUploadSubmit');
        const type = document.getElementById('sharedResourceUploadType');
        const internalOnly = document.querySelectorAll('[data-shared-upload-internal]');
        if (title) title.textContent = config.modalTitle;
        if (submit) submit.innerHTML = `<i class="fa-solid fa-upload" aria-hidden="true"></i> ${config.submitLabel}`;
        if (type) type.value = config.defaultType;
        internalOnly.forEach(element => {
            element.hidden = normalizedScope !== 'internal';
        });
    }

    function openUploadDialog(scope) {
        const normalizedScope = getScope(scope);
        if (!hasUploadPermission(normalizedScope)) return;
        const modal = document.getElementById('sharedResourceUploadModal');
        const form = document.getElementById('sharedResourceUploadForm');
        if (!modal || !form) return;
        form.reset();
        updateModalScope(normalizedScope);
        setModalStatus('');
        modal.hidden = false;
        requestAnimationFrame(() => document.getElementById('sharedResourceUploadTitleInput')?.focus());
    }

    function closeUploadDialog() {
        if (state.busy) return;
        const modal = document.getElementById('sharedResourceUploadModal');
        if (modal) modal.hidden = true;
    }

    function setBusy(nextBusy) {
        state.busy = Boolean(nextBusy);
        const form = document.getElementById('sharedResourceUploadForm');
        const submit = document.getElementById('sharedResourceUploadSubmit');
        const closeButtons = document.querySelectorAll('[data-shared-upload-close]');
        if (form) form.setAttribute('aria-busy', String(state.busy));
        if (submit) submit.disabled = state.busy;
        closeButtons.forEach(button => { button.disabled = state.busy; });
    }

    async function submitUpload(event) {
        event.preventDefault();
        if (state.busy) return;
        const cloud = getCloudStore();
        const fileInput = document.getElementById('sharedResourceUploadFile');
        const titleInput = document.getElementById('sharedResourceUploadTitleInput');
        if (!cloud?.uploadSharedResource) {
            setModalStatus('Dịch vụ tải tài liệu chưa sẵn sàng. Vui lòng thử lại.', 'error');
            return;
        }
        const file = fileInput?.files?.[0];
        if (!file) {
            setModalStatus('Vui lòng chọn một tệp để tải lên.', 'error');
            return;
        }
        const title = String(titleInput?.value || '').trim();
        if (!title) {
            setModalStatus('Vui lòng nhập tên tài liệu.', 'error');
            titleInput?.focus();
            return;
        }

        setBusy(true);
        setModalStatus('Đang tải tệp và lưu thông tin…');
        try {
            const resource = await cloud.uploadSharedResource({
                scope: state.activeScope,
                title,
                type: document.getElementById('sharedResourceUploadType')?.value || SCOPE_CONFIG[state.activeScope].defaultType,
                source: document.getElementById('sharedResourceUploadSource')?.value || '',
                stage: document.getElementById('sharedResourceUploadStage')?.value || '',
                group: document.getElementById('sharedResourceUploadGroup')?.value || '',
                file
            });
            const records = state.resources[state.activeScope];
            state.resources[state.activeScope] = [resource, ...records.filter(item => item.id !== resource.id)];
            dispatchUpdate(state.activeScope);
            setModalStatus('Đã tải tài liệu lên.', 'success');
            window.setTimeout(closeUploadDialog, 450);
        } catch (error) {
            setModalStatus(error?.message || 'Không thể tải tài liệu. Vui lòng thử lại.', 'error');
        } finally {
            setBusy(false);
        }
    }

    async function openResource(scope, resourceId) {
        const resource = state.resources[getScope(scope)].find(item => item.id === String(resourceId || ''));
        if (!resource) return;
        const downloadWindow = window.open('', '_blank');
        try {
            const url = await getCloudStore()?.getSharedResourceFileUrl?.(resource);
            if (!url) throw new Error('Không thể mở tệp tài liệu.');
            if (downloadWindow) downloadWindow.location.replace(url);
            else window.location.assign(url);
        } catch (error) {
            if (downloadWindow) downloadWindow.close();
            window.alert(error?.message || 'Không thể mở tệp tài liệu.');
        }
    }

    async function startSubscriptions() {
        const cloud = getCloudStore();
        if (!cloud?.subscribeSharedResources) return;
        const profile = await cloud.getAccessProfile?.();
        if (!profile?.canRead) {
            refreshUploadTriggers();
            return;
        }
        await Promise.all(Object.keys(SCOPE_CONFIG).map(async scope => {
            if (typeof state.unsubscribers[scope] === 'function') return;
            try {
                const unsubscribe = await cloud.subscribeSharedResources(scope, resources => {
                    state.resources[scope] = Array.isArray(resources) ? resources : [];
                    dispatchUpdate(scope);
                }, () => {
                    state.resources[scope] = [];
                    dispatchUpdate(scope);
                });
                state.unsubscribers[scope] = typeof unsubscribe === 'function' ? unsubscribe : null;
            } catch (error) {
                console.warn('Không thể tải tài liệu dùng chung.', error);
            }
        }));
        state.started = true;
        refreshUploadTriggers();
    }

    function initialize() {
        document.addEventListener('click', event => {
            const trigger = event.target.closest('[data-shared-upload-trigger]');
            if (trigger) {
                openUploadDialog(trigger.dataset.sharedUploadScope);
                return;
            }
            if (event.target.closest('[data-shared-upload-close]')) closeUploadDialog();
        });
        document.getElementById('sharedResourceUploadForm')?.addEventListener('submit', submitUpload);
        document.getElementById('sharedResourceUploadModal')?.addEventListener('click', event => {
            if (event.target.id === 'sharedResourceUploadModal') closeUploadDialog();
        });
        window.addEventListener('dlegal:project-access', () => {
            startSubscriptions().catch(() => {});
            refreshUploadTriggers();
        });
        startSubscriptions().catch(() => {});
        refreshUploadTriggers();
    }

    window.dLegalSharedResources = Object.freeze({
        get: getResources,
        canUpload: hasUploadPermission,
        open: openResource,
        refresh: refreshUploadTriggers,
        start: startSubscriptions
    });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initialize, { once: true });
    } else {
        initialize();
    }
})();
