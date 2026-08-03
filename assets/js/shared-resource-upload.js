(function () {
    const SCOPE_CONFIG = Object.freeze({
        library: Object.freeze({
            permission: 'library.upload',
            triggerLabel: 'Thêm văn bản',
            modalTitle: 'Thêm văn bản vào Thư viện',
            submitLabel: 'Tải văn bản lên',
            defaultType: 'Văn bản'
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

    function getLibraryMetadataInputs() {
        return {
            documentNumber: document.getElementById('sharedResourceUploadDocumentNumber'),
            field: document.getElementById('sharedResourceUploadField'),
            basis: document.getElementById('sharedResourceUploadBasis'),
            issueDate: document.getElementById('sharedResourceUploadIssueDate'),
            effectiveDate: document.getElementById('sharedResourceUploadEffectiveDate')
        };
    }

    function setLibraryMetadataHint(message = '', tone = '') {
        const hint = document.getElementById('sharedResourceUploadMetadataHint');
        if (!hint) return;
        hint.textContent = String(message || 'Chọn tệp để tự điền thông tin; bạn có thể sửa trước khi lưu.');
        hint.classList.toggle('is-success', tone === 'success');
        hint.classList.toggle('is-warning', tone === 'warning');
    }

    function normalizeComparableText(value) {
        return String(value || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[Đđ]/g, 'D')
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, '');
    }

    function getCatalogDocumentByFile(file) {
        if (!file || typeof LEGAL_DOCS === 'undefined' || !Array.isArray(LEGAL_DOCS)) return null;
        const filenameKey = normalizeComparableText(file.name);
        return LEGAL_DOCS.find(document => {
            const identifier = normalizeComparableText(document?.id);
            return Boolean(identifier && filenameKey.includes(identifier));
        }) || null;
    }

    function inferDocumentNumberFromFileName(fileName) {
        const baseName = String(fileName || '').replace(/\.[A-Za-z0-9]{1,10}$/u, '');
        const match = baseName.match(/(\d{1,4})[\s_\-/]+((?:19|20)\d{2})[\s_\-/]+([Qq][Hh]\d{1,2}|[Nn][ĐđDd][-_]?[Cc][Pp]|[Tt][Tt][-_]?[A-Za-zĐđ0-9]+|[Nn][Qq][-_]?[A-Za-zĐđ0-9]+|[Qq][ĐđDd][-_]?[A-Za-z0-9]+)/u);
        if (!match) return '';
        return `${match[1]}/${match[2]}/${match[3].replace(/[_\s]+/g, '-').toUpperCase()}`;
    }

    function inferDocumentType(value) {
        const comparable = normalizeComparableText(value);
        if (comparable.includes('LUAT') || /QH\d{1,2}/.test(comparable)) return 'Luật';
        if (comparable.includes('NGHIDINH') || comparable.includes('NDCP')) return 'Nghị định';
        if (comparable.includes('THONGTU') || comparable.includes('TTBXD') || comparable.includes('TTBTNMT')) return 'Thông tư';
        if (comparable.includes('NGHIQUYET') || comparable.includes('NQ')) return 'Nghị quyết';
        if (comparable.includes('QUYETDINH') || comparable.includes('QD')) return 'Quyết định';
        return 'Văn bản';
    }

    function inferTitleFromFileName(file, documentNumber) {
        const baseName = String(file?.name || '').replace(/\.[A-Za-z0-9]{1,10}$/u, '');
        const normalizedNumber = String(documentNumber || '').replace(/[/.]/g, '[-_\\s/]*');
        const cleaned = normalizedNumber
            ? baseName.replace(new RegExp(normalizedNumber, 'iu'), '')
            : baseName;
        return cleaned.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim() ||
            (documentNumber ? `${inferDocumentType(`${baseName} ${documentNumber}`)} ${documentNumber}` : baseName);
    }

    function applyLibraryMetadata(metadata = {}) {
        const inputs = getLibraryMetadataInputs();
        const titleInput = document.getElementById('sharedResourceUploadTitleInput');
        const typeInput = document.getElementById('sharedResourceUploadType');
        if (inputs.documentNumber) inputs.documentNumber.value = String(metadata.documentNumber || '');
        if (inputs.field) inputs.field.value = String(metadata.field || '');
        if (inputs.basis) inputs.basis.value = String(metadata.basis || '');
        if (inputs.issueDate) inputs.issueDate.value = String(metadata.issueDate || '');
        if (inputs.effectiveDate) inputs.effectiveDate.value = String(metadata.effectiveDate || '');
        if (titleInput && metadata.title) titleInput.value = String(metadata.title);
        if (typeInput && metadata.type) typeInput.value = String(metadata.type);
    }

    function clearLibraryMetadata() {
        applyLibraryMetadata({});
        setLibraryMetadataHint();
        const autofill = document.getElementById('sharedResourceUploadAutofill');
        if (autofill) autofill.disabled = true;
    }

    function autofillLibraryMetadataFromFile() {
        if (state.activeScope !== 'library') return;
        const file = document.getElementById('sharedResourceUploadFile')?.files?.[0];
        const autofill = document.getElementById('sharedResourceUploadAutofill');
        if (autofill) autofill.disabled = !file;
        if (!file) {
            clearLibraryMetadata();
            return;
        }

        const catalogDocument = getCatalogDocumentByFile(file);
        if (catalogDocument) {
            applyLibraryMetadata({
                documentNumber: catalogDocument.id,
                title: catalogDocument.title,
                type: catalogDocument.type,
                field: catalogDocument.field,
                basis: catalogDocument.basis,
                issueDate: catalogDocument.issue_date,
                effectiveDate: catalogDocument.effective_date
            });
            setLibraryMetadataHint(`Đã đối chiếu Thư viện: ${catalogDocument.id}. Hãy kiểm tra trước khi lưu.`, 'success');
            return;
        }

        const documentNumber = inferDocumentNumberFromFileName(file.name);
        applyLibraryMetadata({
            documentNumber,
            title: inferTitleFromFileName(file, documentNumber),
            type: inferDocumentType(`${file.name} ${documentNumber}`)
        });
        setLibraryMetadataHint(
            documentNumber
                ? 'Đã điền số hiệu, loại và tên từ tên tệp. Hãy bổ sung các trường còn lại trước khi lưu.'
                : 'Chưa nhận ra số hiệu trong tên tệp. Hãy nhập thông tin văn bản trước khi lưu.',
            'warning'
        );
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
        const libraryOnly = document.querySelectorAll('[data-shared-upload-library]');
        const sourceField = document.querySelector('[data-shared-upload-note]');
        const commonGrid = document.querySelector('[data-shared-upload-common-grid]');
        const titleLabel = document.getElementById('sharedResourceUploadTitleLabel');
        const typeLabel = document.getElementById('sharedResourceUploadTypeLabel');
        const titleInput = document.getElementById('sharedResourceUploadTitleInput');
        if (title) title.textContent = config.modalTitle;
        if (submit) submit.innerHTML = `<i class="fa-solid fa-upload" aria-hidden="true"></i> ${config.submitLabel}`;
        if (type) type.value = config.defaultType;
        if (titleLabel) titleLabel.innerHTML = normalizedScope === 'library'
            ? 'Tên văn bản <b aria-hidden="true">*</b>'
            : 'Tên tài liệu <b aria-hidden="true">*</b>';
        if (typeLabel) typeLabel.textContent = normalizedScope === 'library' ? 'Loại văn bản' : 'Loại tài liệu';
        if (titleInput) titleInput.placeholder = normalizedScope === 'library'
            ? 'Ví dụ: Thông tư 43/2025/TT-BXD'
            : 'Ví dụ: Hướng dẫn chuẩn bị hồ sơ';
        internalOnly.forEach(element => {
            element.hidden = normalizedScope !== 'internal';
        });
        libraryOnly.forEach(element => {
            element.hidden = normalizedScope !== 'library';
        });
        if (sourceField) sourceField.hidden = normalizedScope === 'library';
        if (commonGrid) commonGrid.classList.toggle('is-library', normalizedScope === 'library');
    }

    function openUploadDialog(scope) {
        const normalizedScope = getScope(scope);
        if (!hasUploadPermission(normalizedScope)) return;
        const modal = document.getElementById('sharedResourceUploadModal');
        const form = document.getElementById('sharedResourceUploadForm');
        if (!modal || !form) return;
        form.reset();
        updateModalScope(normalizedScope);
        clearLibraryMetadata();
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
                documentNumber: document.getElementById('sharedResourceUploadDocumentNumber')?.value || '',
                field: document.getElementById('sharedResourceUploadField')?.value || '',
                basis: document.getElementById('sharedResourceUploadBasis')?.value || '',
                issueDate: document.getElementById('sharedResourceUploadIssueDate')?.value || '',
                effectiveDate: document.getElementById('sharedResourceUploadEffectiveDate')?.value || '',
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
        document.getElementById('sharedResourceUploadFile')?.addEventListener('change', autofillLibraryMetadataFromFile);
        document.getElementById('sharedResourceUploadAutofill')?.addEventListener('click', autofillLibraryMetadataFromFile);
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
