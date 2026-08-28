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
    const MAX_SHARED_RESOURCE_UPLOAD_FILES = 10;

    const state = {
        resources: { library: [], internal: [] },
        unsubscribers: { library: null, internal: null },
        subscriptionTokens: { library: null, internal: null },
        started: false,
        startPromise: null,
        startPromiseUid: '',
        subscriptionUid: '',
        subscriptionGeneration: 0,
        busy: false,
        activeScope: 'library',
        taxonomyRequestId: 0,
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

    function replaceSuggestionOptions(elementId, values) {
        const list = document.getElementById(elementId);
        if (!list) return;
        const fragment = document.createDocumentFragment();
        [...new Set((Array.isArray(values) ? values : [])
            .map(value => String(value || '').trim())
            .filter(Boolean))]
            .forEach(value => {
                const option = document.createElement('option');
                option.value = value;
                fragment.append(option);
            });
        list.replaceChildren(fragment);
    }

    async function loadLegalTaxonomySuggestions() {
        const call = window.DLegalAuthClient?.call;
        if (typeof call !== 'function') return;
        const requestId = ++state.taxonomyRequestId;
        try {
            const taxonomy = await call('getLegalTaxonomy', {});
            if (requestId !== state.taxonomyRequestId) return;
            replaceSuggestionOptions('sharedResourceUploadTypeOptions', taxonomy?.documentTypes);
            replaceSuggestionOptions('sharedResourceUploadFieldOptions', taxonomy?.fields);
        } catch (error) {
            // Suggestions are optional; manual entry must remain available if this read fails.
            console.warn('Không thể tải gợi ý Danh mục pháp lý.', error);
        }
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

    function getSelectedFiles() {
        return Array.from(document.getElementById('sharedResourceUploadFile')?.files || [])
            .filter(file => file && typeof file.name === 'string');
    }

    function getLibraryMetadataFromFile(file) {
        const catalogDocument = getCatalogDocumentByFile(file);
        if (catalogDocument) {
            return {
                catalogDocument,
                metadata: {
                    documentNumber: catalogDocument.id,
                    title: catalogDocument.title,
                    type: catalogDocument.type,
                    field: catalogDocument.field,
                    basis: catalogDocument.basis,
                    issueDate: catalogDocument.issue_date,
                    effectiveDate: catalogDocument.effective_date
                }
            };
        }

        const documentNumber = inferDocumentNumberFromFileName(file?.name);
        return {
            catalogDocument: null,
            metadata: {
                documentNumber,
                title: inferTitleFromFileName(file, documentNumber),
                type: inferDocumentType(`${file?.name || ''} ${documentNumber}`)
            }
        };
    }

    function updateSelectedFilesUi(files = getSelectedFiles()) {
        const titleInput = document.getElementById('sharedResourceUploadTitleInput');
        const fileHint = document.getElementById('sharedResourceUploadFileHint');
        const total = files.length;
        if (titleInput) {
            titleInput.required = total <= 1;
            titleInput.placeholder = total > 1
                ? 'Dùng tên từng tệp khi tải nhiều tệp'
                : (state.activeScope === 'library'
                    ? 'Ví dụ: Thông tư 43/2025/TT-BXD'
                    : 'Ví dụ: Hướng dẫn chuẩn bị hồ sơ');
        }
        if (fileHint) {
            fileHint.textContent = total > 1
                ? `Đã chọn ${total} tệp. Mỗi tệp sẽ được tạo thành một tài liệu riêng; dùng tên tệp làm tên tài liệu.`
                : 'Có thể chọn nhiều tệp PDF, Word, Excel, ảnh hoặc TXT; tối đa 10 tệp, 50 MB mỗi tệp.';
        }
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
        const files = getSelectedFiles();
        updateSelectedFilesUi(files);
        if (state.activeScope !== 'library') return;
        const file = files[0];
        const autofill = document.getElementById('sharedResourceUploadAutofill');
        if (autofill) autofill.disabled = !file;
        if (!file) {
            clearLibraryMetadata();
            return;
        }

        const { catalogDocument, metadata } = getLibraryMetadataFromFile(file);
        applyLibraryMetadata(metadata);
        if (files.length > 1) {
            setLibraryMetadataHint(`Đã chọn ${files.length} tệp. Thông tin đang hiển thị là tệp đầu tiên; mỗi tệp sẽ tự điền và lưu riêng.`, 'success');
            return;
        }
        if (catalogDocument) {
            setLibraryMetadataHint(`Đã đối chiếu Thư viện: ${catalogDocument.id}. Hãy kiểm tra trước khi lưu.`, 'success');
            return;
        }
        setLibraryMetadataHint(
            metadata.documentNumber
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
        updateSelectedFilesUi();
        clearLibraryMetadata();
        setModalStatus('');
        modal.hidden = false;
        if (normalizedScope === 'library') void loadLegalTaxonomySuggestions();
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
        const files = Array.from(fileInput?.files || []);
        if (!files.length) {
            setModalStatus('Vui lòng chọn ít nhất một tệp để tải lên.', 'error');
            return;
        }
        if (files.length > MAX_SHARED_RESOURCE_UPLOAD_FILES) {
            setModalStatus(`Mỗi lần chỉ được tải tối đa ${MAX_SHARED_RESOURCE_UPLOAD_FILES} tệp.`, 'error');
            return;
        }
        const title = String(titleInput?.value || '').trim();
        if (files.length === 1 && !title) {
            setModalStatus('Vui lòng nhập tên tài liệu.', 'error');
            titleInput?.focus();
            return;
        }

        setBusy(true);
        const commonMetadata = {
            type: document.getElementById('sharedResourceUploadType')?.value || SCOPE_CONFIG[state.activeScope].defaultType,
            source: document.getElementById('sharedResourceUploadSource')?.value || '',
            stage: document.getElementById('sharedResourceUploadStage')?.value || '',
            group: document.getElementById('sharedResourceUploadGroup')?.value || '',
            documentNumber: document.getElementById('sharedResourceUploadDocumentNumber')?.value || '',
            field: document.getElementById('sharedResourceUploadField')?.value || '',
            basis: document.getElementById('sharedResourceUploadBasis')?.value || '',
            issueDate: document.getElementById('sharedResourceUploadIssueDate')?.value || '',
            effectiveDate: document.getElementById('sharedResourceUploadEffectiveDate')?.value || ''
        };
        const uploadedResources = [];
        try {
            for (const [index, file] of files.entries()) {
                setModalStatus(files.length === 1
                    ? 'Đang tải tệp và lưu thông tin…'
                    : `Đang tải tệp ${index + 1}/${files.length}…`);
                const fileMetadata = state.activeScope === 'library'
                    ? getLibraryMetadataFromFile(file).metadata
                    : {};
                const useIndividualMetadata = files.length > 1;
                const resource = await cloud.uploadSharedResource({
                    scope: state.activeScope,
                    title: useIndividualMetadata
                        ? (fileMetadata.title || inferTitleFromFileName(file, fileMetadata.documentNumber))
                        : title,
                    type: useIndividualMetadata
                        ? (fileMetadata.type || commonMetadata.type)
                        : commonMetadata.type,
                    source: commonMetadata.source,
                    stage: commonMetadata.stage,
                    group: commonMetadata.group,
                    documentNumber: useIndividualMetadata ? (fileMetadata.documentNumber || '') : commonMetadata.documentNumber,
                    field: useIndividualMetadata ? (fileMetadata.field || '') : commonMetadata.field,
                    basis: useIndividualMetadata ? (fileMetadata.basis || '') : commonMetadata.basis,
                    issueDate: useIndividualMetadata ? (fileMetadata.issueDate || '') : commonMetadata.issueDate,
                    effectiveDate: useIndividualMetadata ? (fileMetadata.effectiveDate || '') : commonMetadata.effectiveDate,
                    file
                });
                const records = state.resources[state.activeScope];
                state.resources[state.activeScope] = [resource, ...records.filter(item => item.id !== resource.id)];
                uploadedResources.push(resource);
                dispatchUpdate(state.activeScope);
            }
            setModalStatus(
                uploadedResources.length === 1
                    ? 'Đã tải tài liệu lên.'
                    : `Đã tải ${uploadedResources.length} tài liệu lên.`,
                'success'
            );
            window.setTimeout(closeUploadDialog, 450);
        } catch (error) {
            const completedPrefix = uploadedResources.length
                ? `Đã tải ${uploadedResources.length}/${files.length} tệp. `
                : '';
            setModalStatus(`${completedPrefix}${error?.message || 'Không thể tải tài liệu. Vui lòng thử lại.'}`, 'error');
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

    function stopSubscriptions() {
        state.subscriptionGeneration += 1;
        Object.keys(SCOPE_CONFIG).forEach(scope => {
            const unsubscribe = state.unsubscribers[scope];
            state.unsubscribers[scope] = null;
            state.subscriptionTokens[scope] = null;
            if (typeof unsubscribe === 'function') {
                try {
                    unsubscribe();
                } catch (error) {
                    console.warn('Không thể dừng theo dõi tài liệu dùng chung.', error);
                }
            }
            state.resources[scope] = [];
            dispatchUpdate(scope);
        });
        state.started = false;
        state.subscriptionUid = '';
    }

    async function startSubscriptions(profileHint = null) {
        const hintedUid = String(profileHint?.user?.uid || '');
        if (profileHint && !profileHint.canRead) {
            stopSubscriptions();
            refreshUploadTriggers();
            return;
        }
        if (state.started && hintedUid && state.subscriptionUid === hintedUid) return;
        if (state.startPromise && (!hintedUid || state.startPromiseUid === hintedUid)) {
            return state.startPromise;
        }
        if (hintedUid && (
            (state.subscriptionUid && state.subscriptionUid !== hintedUid) ||
            (state.startPromiseUid && state.startPromiseUid !== hintedUid)
        )) {
            stopSubscriptions();
        }
        const cloud = getCloudStore();
        if (!cloud?.subscribeSharedResources) return;
        const continuesCurrentSession = Boolean(state.subscriptionUid) && (
            !hintedUid || state.subscriptionUid === hintedUid
        );
        const requestGeneration = continuesCurrentSession
            ? state.subscriptionGeneration
            : state.subscriptionGeneration + 1;
        if (!continuesCurrentSession) state.subscriptionGeneration = requestGeneration;
        const request = (async () => {
            const profile = profileHint?.canRead ? profileHint : await cloud.getAccessProfile?.();
            const profileUid = String(profile?.user?.uid || '');
            if (!profile?.canRead || !profileUid || requestGeneration !== state.subscriptionGeneration) {
                if (!profile?.canRead) stopSubscriptions();
                refreshUploadTriggers();
                return;
            }
            if (state.subscriptionUid && state.subscriptionUid !== profileUid) stopSubscriptions();
            if (requestGeneration !== state.subscriptionGeneration) return;
            state.subscriptionUid = profileUid;
            await Promise.all(Object.keys(SCOPE_CONFIG).map(async scope => {
                if (typeof state.unsubscribers[scope] === 'function') return;
                let scopeFailed = false;
                const subscriptionToken = {};
                state.subscriptionTokens[scope] = subscriptionToken;
                try {
                    const unsubscribe = await cloud.subscribeSharedResources(scope, resources => {
                        if (
                            requestGeneration !== state.subscriptionGeneration ||
                            state.subscriptionUid !== profileUid ||
                            state.subscriptionTokens[scope] !== subscriptionToken
                        ) return;
                        state.resources[scope] = Array.isArray(resources) ? resources : [];
                        dispatchUpdate(scope);
                    }, () => {
                        scopeFailed = true;
                        if (
                            requestGeneration !== state.subscriptionGeneration ||
                            state.subscriptionUid !== profileUid ||
                            state.subscriptionTokens[scope] !== subscriptionToken
                        ) return;
                        state.unsubscribers[scope] = null;
                        state.subscriptionTokens[scope] = null;
                        state.started = false;
                        state.resources[scope] = [];
                        dispatchUpdate(scope);
                    });
                    if (
                        scopeFailed ||
                        requestGeneration !== state.subscriptionGeneration ||
                        state.subscriptionUid !== profileUid ||
                        state.subscriptionTokens[scope] !== subscriptionToken
                    ) {
                        if (typeof unsubscribe === 'function') unsubscribe();
                        return;
                    }
                    state.unsubscribers[scope] = typeof unsubscribe === 'function' ? unsubscribe : null;
                } catch (error) {
                    if (
                        requestGeneration === state.subscriptionGeneration &&
                        state.subscriptionUid === profileUid &&
                        state.subscriptionTokens[scope] === subscriptionToken
                    ) {
                        state.unsubscribers[scope] = null;
                        state.subscriptionTokens[scope] = null;
                    }
                    console.warn('Không thể tải tài liệu dùng chung.', error);
                }
            }));
            if (requestGeneration !== state.subscriptionGeneration) return;
            state.started = Object.keys(SCOPE_CONFIG).every(scope => (
                typeof state.unsubscribers[scope] === 'function'
            ));
            refreshUploadTriggers();
        })();
        state.startPromise = request;
        state.startPromiseUid = hintedUid;
        try {
            return await request;
        } finally {
            if (state.startPromise === request) {
                state.startPromise = null;
                state.startPromiseUid = '';
            }
        }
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
        window.addEventListener('dlegal:project-access', event => {
            startSubscriptions(event.detail || null).catch(() => {});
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
