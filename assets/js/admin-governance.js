(function () {
    'use strict';

    const GOVERNANCE_LAYOUT_STORAGE_KEY = 'dlegal-governance-layout-columns';

    function readGovernanceLayoutColumns() {
        try {
            return window.localStorage?.getItem(GOVERNANCE_LAYOUT_STORAGE_KEY) === '3' ? '3' : '2';
        } catch (_) {
            return '2';
        }
    }

    function saveGovernanceLayoutColumns(columns) {
        try {
            window.localStorage?.setItem(GOVERNANCE_LAYOUT_STORAGE_KEY, columns);
        } catch (_) {
            // Layout preference is optional and must not block Governance.
        }
    }

    function supportsGovernanceThreeColumns() {
        return Boolean(window.matchMedia?.('(min-width: 1600px)').matches);
    }

    function effectiveGovernanceLayoutColumns() {
        return state.layoutColumns === '3' && supportsGovernanceThreeColumns() ? '3' : '2';
    }

    const state = {
        loaded: false,
        loading: false,
        overview: null,
        members: [],
        layoutColumns: readGovernanceLayoutColumns(),
        drafts: {},
        reasons: {},
        pendingFiles: { template: [], rag: [] },
        pendingAction: '',
        status: null,
        expandedRoadmapId: '',
        templateStageId: '',
        editingDepartment: null,
        auditEvents: null,
        auditNextCursor: '',
        analytics: null,
    };
    let renderingGroupedSection = false;

    function byId(id) {
        return document.getElementById(id);
    }

    function tr(key, fallback, params = {}) {
        return window.DLegalI18n?.t?.(key, params, fallback) || fallback;
    }

    function apiError(error) {
        return String(error?.message || tr('governance.error.generic', 'Không thể hoàn tất thao tác. Vui lòng thử lại.'));
    }

    function client() {
        return window.DLegalAuthClient || null;
    }

    const UPLOAD_CONTENT_TYPES = new Set([
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'image/png',
        'image/jpeg',
        'text/plain',
    ]);

    const CONTENT_TYPE_BY_EXTENSION = {
        doc: 'application/msword',
        docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        jpeg: 'image/jpeg',
        jpg: 'image/jpeg',
        pdf: 'application/pdf',
        png: 'image/png',
        txt: 'text/plain',
        xls: 'application/vnd.ms-excel',
        xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    };
    const RAG_CONTENT_TYPES = new Set([
        'text/plain',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ]);

    function uploadId(prefix) {
        const token = window.crypto?.randomUUID?.()
            || Array.from(window.crypto?.getRandomValues?.(new Uint32Array(4)) || [])
                .map(value => value.toString(16)).join('')
            || `${Date.now()}${Math.random().toString(16).slice(2)}`;
        return `${prefix}_${token.replace(/[^A-Za-z0-9._%~-]/g, '')}`;
    }

    function contentTypeForFile(file) {
        const supplied = String(file?.type || '').toLowerCase();
        if (UPLOAD_CONTENT_TYPES.has(supplied)) return supplied;
        const extension = String(file?.name || '').split('.').pop().toLowerCase();
        const inferred = CONTENT_TYPE_BY_EXTENSION[extension];
        if (inferred) return inferred;
        throw new Error(tr('governance.upload.unsupported', 'Định dạng tệp chưa được hỗ trợ.'));
    }

    async function uploadGovernanceResource({ file, title, type, source, stage, group }) {
        if (!client()?.call || typeof window.fetch !== 'function') {
            throw new Error(tr('governance.upload.unavailable', 'Dịch vụ tải tệp chưa sẵn sàng.'));
        }
        const input = {
            scope: 'internal',
            resourceId: uploadId('shared'),
            fileId: uploadId('file'),
            name: String(file.name || '').normalize('NFC'),
            contentType: contentTypeForFile(file),
            size: Number(file.size),
        };
        const upload = await client().call('createSharedResourceUploadUrl', input);
        const response = await window.fetch(upload.url, {
            method: 'PUT',
            headers: upload.headers,
            body: file,
        });
        if (!response.ok) {
            throw new Error(tr('governance.upload.failed', 'Không thể tải tệp lên. Vui lòng thử lại.'));
        }
        const finalized = await client().call('finalizeSharedResourceSignedUpload', {
            ...input,
            title,
            type,
            source,
            stage,
            group,
            documentNumber: '',
            field: '',
            basis: '',
            issueDate: '',
            effectiveDate: '',
        });
        return finalized.resource || { id: input.resourceId, title, type, stage, file: { id: input.fileId, name: input.name, contentType: input.contentType, size: input.size } };
    }

    function root() {
        return byId('governanceAdminRoot');
    }

    function allowed(view) {
        const capabilities = state.overview?.capabilities || {};
        return Boolean(capabilities[view]);
    }

    function button(label, action, icon = '', secondary = false) {
        const element = document.createElement('button');
        element.type = 'button';
        element.className = `auth-button ${secondary ? 'auth-button-secondary' : 'auth-button-primary'} auth-button-small`;
        element.dataset.governanceAction = action;
        if (icon) {
            const glyph = document.createElement('i');
            glyph.className = `fa-solid fa-${icon}`;
            glyph.setAttribute('aria-hidden', 'true');
            element.append(glyph, document.createTextNode(' '));
        }
        element.append(document.createTextNode(label));
        return element;
    }

    function iconButton(label, action, icon) {
        const element = document.createElement('button');
        element.type = 'button';
        element.className = 'auth-button auth-button-secondary auth-button-small admin-icon-button';
        element.dataset.governanceAction = action;
        element.title = label;
        element.setAttribute('aria-label', label);
        const glyph = document.createElement('i');
        glyph.className = `fa-solid fa-${icon}`;
        glyph.setAttribute('aria-hidden', 'true');
        element.append(glyph);
        return element;
    }

    function layoutButton(columns) {
        const isThreeColumns = columns === '3';
        const label = tr(
            isThreeColumns ? 'governance.workspace.columnsThree' : 'governance.workspace.columnsTwo',
            isThreeColumns ? '3 cột' : '2 cột'
        );
        const element = button(label, `set-governance-layout-${columns}`, isThreeColumns ? 'table-cells-large' : 'table-columns', true);
        const effectiveColumns = effectiveGovernanceLayoutColumns();
        element.classList.add('admin-governance-layout-button');
        element.classList.toggle('is-active', effectiveColumns === columns);
        element.dataset.layoutColumns = columns;
        element.setAttribute('aria-pressed', String(effectiveColumns === columns));
        return element;
    }

    function label(text, control) {
        const element = document.createElement('label');
        element.className = 'auth-field';
        const caption = document.createElement('span');
        caption.className = 'auth-label';
        caption.textContent = text;
        element.append(caption, control);
        return element;
    }

    function field(text, control) {
        const element = document.createElement('div');
        element.className = 'auth-field';
        const caption = document.createElement('span');
        caption.className = 'auth-label';
        caption.textContent = text;
        element.append(caption, control);
        return element;
    }

    function input(value = '', options = {}) {
        const element = document.createElement(options.textarea ? 'textarea' : 'input');
        element.className = `auth-input${options.textarea ? ' auth-textarea' : ''}`;
        if (!options.textarea) element.type = options.type || 'text';
        if (options.rows) element.rows = options.rows;
        if (options.maxlength) element.maxLength = options.maxlength;
        if (options.placeholder) element.placeholder = options.placeholder;
        if (options.min !== undefined) element.min = String(options.min);
        if (options.max !== undefined) element.max = String(options.max);
        if (options.inputmode) element.inputMode = options.inputmode;
        element.value = String(value ?? '');
        return element;
    }

    function select(options, value = '') {
        const element = document.createElement('select');
        element.className = 'auth-select';
        options.forEach(option => {
            const item = document.createElement('option');
            item.value = String(option.value);
            item.textContent = option.label;
            item.selected = String(option.value) === String(value);
            element.append(item);
        });
        return element;
    }

    function formGrid() {
        const element = document.createElement('div');
        element.className = 'admin-governance-form-grid';
        return element;
    }

    function setStatus(message = '', variant = 'info') {
        state.status = message ? { message, variant } : null;
        const status = root()?.querySelector('[data-governance-status]');
        if (!status) return;
        status.textContent = message;
        status.dataset.variant = variant;
        status.hidden = !message;
    }

    function showToast(message, kind = 'success') {
        const toast = byId('authToastRegion');
        if (!toast) return;
        const item = document.createElement('div');
        item.className = `auth-toast is-${kind}`;
        item.textContent = message;
        toast.append(item);
        window.setTimeout(() => item.remove(), 4000);
    }

    async function loadMembers() {
        if (!client()?.call) return [];
        try {
            const members = [];
            let cursor = '';
            let pages = 0;
            do {
                const result = await client().call('listWorkspaceMembers', { pageSize: 100, ...(cursor ? { cursor } : {}) });
                members.push(...(Array.isArray(result?.members) ? result.members : []));
                cursor = String(result?.nextCursor || '');
                pages += 1;
            } while (cursor && pages < 10);
            state.members = members.filter(member => member.status === 'active');
            state.memberLoadError = '';
        } catch (error) {
            state.members = [];
            state.memberLoadError = apiError(error);
        }
        return state.members;
    }

    function clone(value) {
        return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
    }

    function initializeDrafts() {
        const overview = state.overview || {};
        state.drafts = {
            roadmap: clone(overview.roadmap || { nodes: [] }),
            taxonomy: {
                documentTypes: (overview.taxonomy?.documentTypes || []).join('\n'),
                fields: (overview.taxonomy?.fields || []).join('\n'),
            },
            notifications: clone(overview.notifications || {}),
            ai: clone(overview.ai || {}),
            organization: { code: '', name: '', parentId: '', managerUid: '', deputyUid: '', active: true },
            access: { projectId: '', uid: '', role: 'viewer' },
        };
        state.templateStageId = overview.roadmap?.nodes?.some(node => node.id === state.templateStageId)
            ? state.templateStageId
            : overview.roadmap?.nodes?.[0]?.id || '';
    }

    async function loadOverview({ refreshMembers = false, preserveDrafts = false } = {}) {
        if (state.loading || !client()?.call) return;
        const drafts = preserveDrafts ? clone(state.drafts) : null;
        state.loading = true;
        state.status = null;
        render();
        try {
            const [overview] = await Promise.all([
                client().call('getGovernanceOverview', {}),
                refreshMembers || !state.members.length ? loadMembers() : Promise.resolve(),
            ]);
            state.overview = overview;
            initializeDrafts();
            if (drafts) state.drafts = { ...state.drafts, ...drafts };
            state.loaded = true;
        } catch (error) {
            state.loaded = false;
            state.overview = null;
            state.status = { message: apiError(error), variant: 'error' };
        } finally {
            state.loading = false;
            render();
        }
    }

    function appendReasonAndSave(container, action, saveAction) {
        const saveBar = document.createElement('div');
        saveBar.className = 'admin-governance-savebar';
        const reason = input(state.reasons[action] || '', { maxlength: 500, placeholder: tr('governance.reason.placeholder', 'Lý do cập nhật (tối thiểu 5 ký tự)') });
        reason.dataset.governanceReason = action;
        saveBar.append(label(tr('governance.reason', 'Lý do cập nhật'), reason), button(saveAction, action, 'floppy-disk'));
        container.append(saveBar);
    }

    function sectionHeader(title, description, actions = []) {
        const header = document.createElement('header');
        header.className = 'admin-governance-section-head';
        if (renderingGroupedSection) {
            if (!actions.length) {
                header.hidden = true;
                return header;
            }
            header.classList.add('is-controls-only');
            const controls = document.createElement('div');
            controls.className = 'admin-toolbar-actions';
            controls.append(...actions);
            header.append(controls);
            return header;
        }
        const copy = document.createElement('div');
        const heading = document.createElement('h2');
        heading.textContent = title;
        const note = document.createElement('p');
        note.textContent = description;
        copy.append(heading, note);
        const controls = document.createElement('div');
        controls.className = 'admin-toolbar-actions';
        controls.append(...actions);
        header.append(copy, controls);
        return header;
    }

    function emptyState(message, icon = 'inbox') {
        const element = document.createElement('div');
        element.className = 'admin-governance-empty';
        const glyph = document.createElement('i');
        glyph.className = `fa-solid fa-${icon}`;
        glyph.setAttribute('aria-hidden', 'true');
        const copy = document.createElement('span');
        copy.textContent = message;
        element.append(glyph, copy);
        return element;
    }

    function fileSize(value) {
        const bytes = Number(value || 0);
        if (!Number.isFinite(bytes) || bytes <= 0) return '';
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    }

    function filePicker(id, accept, kind) {
        const wrapper = document.createElement('div');
        wrapper.className = 'admin-governance-file-picker';
        const fileInput = document.createElement('input');
        fileInput.id = id;
        fileInput.className = 'sr-only';
        fileInput.type = 'file';
        fileInput.multiple = true;
        fileInput.accept = accept;
        fileInput.dataset.governanceFileKind = kind;
        const trigger = document.createElement('label');
        trigger.className = 'admin-governance-file-control';
        trigger.htmlFor = id;
        const triggerButton = document.createElement('span');
        triggerButton.className = 'admin-governance-file-trigger';
        const glyph = document.createElement('i');
        glyph.className = 'fa-solid fa-paperclip';
        glyph.setAttribute('aria-hidden', 'true');
        const triggerText = document.createTextNode(` ${tr('governance.file.choose', 'Chọn tệp')}`);
        triggerButton.append(glyph, triggerText);
        const summary = document.createElement('span');
        summary.className = 'admin-governance-file-summary';
        summary.setAttribute('aria-live', 'polite');
        const pending = state.pendingFiles[kind] || [];
        summary.textContent = pending.length
            ? tr('governance.file.selected', 'Đã chọn {count} tệp', { count: pending.length })
            : tr('governance.file.none', 'Chưa chọn tệp');
        summary.title = summary.textContent;
        trigger.append(triggerButton, summary);
        wrapper.append(fileInput, trigger);
        if (pending.length) {
            const clear = iconButton(tr('governance.file.clear', 'Bỏ tệp đã chọn'), `clear-${kind}-files`, 'xmark');
            wrapper.append(clear);
        }
        return wrapper;
    }

    function resourceById(resourceId) {
        return (state.overview?.resources || []).find(resource => resource.id === resourceId) || null;
    }

    function resourceList(resourceIds, kind, ownerId = '') {
        const list = document.createElement('div');
        list.className = 'admin-governance-resource-list';
        const ids = Array.isArray(resourceIds) ? resourceIds : [];
        if (!ids.length) {
            list.append(emptyState(tr('governance.template.none', 'Chưa có tệp'), 'file-circle-plus'));
            return list;
        }
        ids.forEach(resourceId => {
            const resource = resourceById(resourceId);
            const row = document.createElement('div');
            row.className = 'admin-governance-resource-row';
            const icon = document.createElement('i');
            icon.className = 'fa-regular fa-file-lines';
            icon.setAttribute('aria-hidden', 'true');
            const copy = document.createElement('div');
            const name = document.createElement('strong');
            name.textContent = resource?.file?.name || resource?.title || resourceId;
            const meta = document.createElement('span');
            meta.textContent = [resource?.type, fileSize(resource?.file?.size)].filter(Boolean).join(' · ');
            copy.append(name, meta);
            const actions = document.createElement('div');
            actions.className = 'admin-governance-row-actions';
            if (resource?.file?.id) {
                const download = iconButton(tr('governance.file.download', 'Tải tệp'), 'download-resource', 'download');
                download.dataset.resourceId = resource.id;
                download.dataset.fileId = resource.file.id;
                actions.append(download);
            }
            const unlink = iconButton(tr('governance.file.unlink', 'Bỏ khỏi cấu hình'), 'unlink-resource', 'link-slash');
            unlink.dataset.resourceId = resourceId;
            unlink.dataset.resourceKind = kind;
            unlink.dataset.ownerId = ownerId;
            actions.append(unlink);
            row.append(icon, copy, actions);
            list.append(row);
        });
        return list;
    }

    function renderRoadmap() {
        const panel = document.createElement('section');
        panel.className = 'admin-governance-view';
        const nodes = Array.isArray(state.drafts.roadmap?.nodes) ? state.drafts.roadmap.nodes : [];
        panel.append(sectionHeader(
            tr('governance.roadmap.title', 'Lộ trình và biểu mẫu pháp lý'),
            tr('governance.roadmap.description', 'Quản lý cây cấp độ, mốc pháp lý và biểu mẫu theo từng thủ tục.'),
            [button(tr('governance.roadmap.add', 'Thêm nhánh'), 'add-roadmap-node', 'plus', true)]
        ));
        const tableWrap = document.createElement('div');
        tableWrap.className = 'admin-table-wrap admin-governance-table-wrap';
        const table = document.createElement('table');
        table.className = 'admin-table admin-governance-table';
        const header = document.createElement('thead');
        const headerRow = document.createElement('tr');
        [
            tr('governance.roadmap.code', 'Mã'),
            tr('governance.roadmap.parent', 'Nhánh cha'),
            tr('governance.roadmap.name', 'Tên lộ trình'),
            tr('governance.roadmap.assets', 'Biểu mẫu'),
            '',
        ].forEach(labelText => {
            const cell = document.createElement('th');
            cell.textContent = labelText;
            headerRow.append(cell);
        });
        header.append(headerRow);
        const body = document.createElement('tbody');
        nodes.forEach((node, index) => appendRoadmapRow(body, node, index, nodes));
        table.append(header, body);
        tableWrap.append(table);
        panel.append(tableWrap);
        const upload = document.createElement('div');
        upload.className = 'admin-governance-uploadbar';
        const stage = select(nodes.map(node => ({ value: node.id, label: `${node.code} - ${node.title}` })), state.templateStageId || nodes[0]?.id || '');
        stage.id = 'governanceTemplateStage';
        const picker = filePicker('governanceTemplateFiles', '.pdf,.doc,.docx,.xls,.xlsx', 'template');
        upload.append(
            label(tr('governance.template.stage', 'Mốc áp dụng'), stage),
            field(tr('governance.template.files', 'Tệp biểu mẫu'), picker),
            button(tr('governance.template.upload', 'Tải và áp dụng'), 'upload-template-assets', 'upload', true),
        );
        panel.append(upload);
        appendReasonAndSave(panel, 'save-roadmap', tr('governance.saveRoadmap', 'Lưu lộ trình'));
        return panel;
    }

    function parseTaxonomyList(value) {
        return [...new Set(String(value || '').split(/[\n,]/).map(item => item.trim()).filter(Boolean))];
    }

    function renderTaxonomy() {
        const panel = document.createElement('section');
        panel.className = 'admin-governance-view';
        const data = state.drafts.taxonomy || {};
        panel.append(sectionHeader(
            tr('governance.taxonomy.title', 'Danh mục pháp lý'),
            tr('governance.taxonomy.description', 'Chuẩn hóa loại văn bản và lĩnh vực để gợi ý khi người dùng thêm văn bản trong Thư viện.')
        ));
        const grid = formGrid();
        const documentTypes = input(data.documentTypes || '', { textarea: true, rows: 5, maxlength: 4000, placeholder: tr('governance.taxonomy.documentTypesPlaceholder', 'Mỗi dòng một loại văn bản') });
        documentTypes.id = 'governanceTaxonomyDocumentTypes';
        const fields = input(data.fields || '', { textarea: true, rows: 5, maxlength: 4000, placeholder: tr('governance.taxonomy.fieldsPlaceholder', 'Mỗi dòng một lĩnh vực') });
        fields.id = 'governanceTaxonomyFields';
        grid.append(
            label(tr('governance.taxonomy.documentTypes', 'Loại văn bản'), documentTypes),
            label(tr('governance.taxonomy.fields', 'Lĩnh vực pháp lý'), fields),
        );
        const userAppHint = document.createElement('p');
        userAppHint.className = 'admin-governance-taxonomy-hint';
        userAppHint.textContent = tr(
            'governance.taxonomy.userAppHint',
            'Danh mục này xuất hiện dưới dạng gợi ý khi người dùng thêm văn bản trong Thư viện.'
        );
        const lifecycle = document.createElement('p');
        lifecycle.className = 'admin-governance-taxonomy-system-status';
        lifecycle.textContent = tr(
            'governance.taxonomy.systemStatus',
            'Trạng thái văn bản do hệ thống quản lý: Bản nháp, Đang áp dụng và Lưu trữ.'
        );
        panel.append(grid, userAppHint, lifecycle);
        appendReasonAndSave(panel, 'save-taxonomy', tr('governance.saveTaxonomy', 'Lưu danh mục'));
        return panel;
    }

    function appendRoadmapRow(body, node, index, allNodes) {
        const row = document.createElement('tr');
        row.dataset.roadmapId = node.id;
        row.dataset.roadmapRow = 'main';
        const code = input(node.code, { maxlength: 40 });
        code.dataset.roadmapField = 'code';
        const parent = select([
            { value: '', label: tr('governance.roadmap.root', 'Nhánh gốc') },
            ...allNodes.filter(item => item.id !== node.id).map(item => ({ value: item.id, label: `${item.code} - ${item.title}` })),
        ], node.parentId || '');
        parent.dataset.roadmapField = 'parentId';
        const title = input(node.title, { maxlength: 240 });
        title.dataset.roadmapField = 'title';
        const assets = document.createElement('div');
        assets.className = 'admin-governance-assets';
        const ids = Array.isArray(node.assetIds) ? node.assetIds : [];
        assets.textContent = ids.length
            ? tr('governance.template.count', '{count} tệp', { count: ids.length })
            : tr('governance.template.none', 'Chưa có tệp');
        const actions = document.createElement('div');
        actions.className = 'admin-governance-row-actions';
        const up = iconButton(tr('governance.roadmap.moveUp', 'Đưa lên'), 'move-roadmap-up', 'arrow-up');
        const down = iconButton(tr('governance.roadmap.moveDown', 'Đưa xuống'), 'move-roadmap-down', 'arrow-down');
        const details = iconButton(tr('governance.roadmap.details', 'Mô tả và căn cứ'), 'toggle-roadmap-details', state.expandedRoadmapId === node.id ? 'chevron-up' : 'pen');
        const remove = iconButton(tr('governance.remove', 'Xóa'), 'remove-roadmap-node', 'trash-can');
        up.disabled = index === 0;
        down.disabled = index === allNodes.length - 1;
        actions.append(up, down, details, remove);
        [
            [code, tr('governance.roadmap.code', 'Mã')],
            [parent, tr('governance.roadmap.parent', 'Nhánh cha')],
            [title, tr('governance.roadmap.name', 'Tên lộ trình')],
            [assets, tr('governance.roadmap.assets', 'Biểu mẫu')],
            [actions, tr('governance.roadmap.actions', 'Thao tác')],
        ]
            .forEach(([content, labelText]) => {
                const cell = document.createElement('td');
                cell.dataset.label = labelText;
                cell.append(content);
                row.append(cell);
            });
        body.append(row);
        if (state.expandedRoadmapId !== node.id) return;
        const detailRow = document.createElement('tr');
        detailRow.className = 'admin-governance-roadmap-detail-row';
        detailRow.dataset.roadmapDetailId = node.id;
        const detailCell = document.createElement('td');
        detailCell.colSpan = 5;
        const detailGrid = document.createElement('div');
        detailGrid.className = 'admin-governance-roadmap-detail';
        const description = input(node.description || '', { textarea: true, rows: 2, maxlength: 1500, placeholder: tr('governance.roadmap.descriptionPlaceholder', 'Mô tả nội dung và kết quả cần đạt') });
        description.dataset.roadmapField = 'description';
        const basis = input(node.legalBasis || '', { textarea: true, rows: 2, maxlength: 500, placeholder: tr('governance.roadmap.basisPlaceholder', 'Luật, nghị định hoặc hướng dẫn áp dụng') });
        basis.dataset.roadmapField = 'legalBasis';
        const active = document.createElement('input');
        active.type = 'checkbox';
        active.className = 'admin-governance-switch-input';
        active.checked = node.active !== false;
        active.dataset.roadmapField = 'active';
        const activeLabel = document.createElement('label');
        activeLabel.className = 'admin-governance-toggle admin-governance-switch';
        active.setAttribute('role', 'switch');
        const activeTrack = document.createElement('span');
        activeTrack.className = 'admin-governance-switch-track';
        activeTrack.setAttribute('aria-hidden', 'true');
        activeLabel.append(active, activeTrack, document.createTextNode(tr('governance.roadmap.active', 'Đang áp dụng')));
        const files = document.createElement('div');
        files.className = 'admin-governance-roadmap-files';
        const filesTitle = document.createElement('span');
        filesTitle.className = 'auth-label';
        filesTitle.textContent = tr('governance.roadmap.assets', 'Biểu mẫu');
        files.append(filesTitle, resourceList(ids, 'template', node.id));
        detailGrid.append(
            label(tr('governance.roadmap.nodeDescription', 'Mô tả'), description),
            label(tr('governance.roadmap.basis', 'Căn cứ pháp lý'), basis),
            activeLabel,
            files,
        );
        detailCell.append(detailGrid);
        detailRow.append(detailCell);
        body.append(detailRow);
    }

    function commaList(value) {
        return Array.isArray(value) ? value.join(', ') : '';
    }

    function parseCommaList(value) {
        return [...new Set(String(value || '').split(',').map(item => item.trim()).filter(Boolean))];
    }

    function renderNotifications() {
        const panel = document.createElement('section');
        panel.className = 'admin-governance-view';
        const data = state.drafts.notifications || {};
        panel.append(sectionHeader(
            tr('governance.notifications.title', 'Cảnh báo thời hạn'),
            tr('governance.notifications.description', 'Thiết lập mốc nhắc việc. Hệ thống tự gửi cảnh báo cho người phụ trách của từng đầu việc.')
        ));
        const grid = formGrid();
        const reminders = input(commaList(data.reminderDays), { maxlength: 80, placeholder: '7, 3, 1' });
        reminders.id = 'governanceReminderDays';
        reminders.inputMode = 'numeric';
        const escalation = input(data.escalationDays ?? 3, { type: 'number', min: 1, max: 365 });
        escalation.id = 'governanceEscalationDays';
        grid.append(
            label(tr('governance.notifications.reminders', 'Nhắc trước hạn (ngày)'), reminders),
            label(tr('governance.notifications.escalation', 'Lặp cảnh báo quá hạn sau mỗi (ngày)'), escalation),
        );
        panel.append(grid);
        const automaticRecipients = document.createElement('p');
        automaticRecipients.className = 'admin-governance-notification-hint';
        automaticRecipients.textContent = tr(
            'governance.notifications.automaticRecipients',
            'Người phụ trách của đầu việc sẽ tự nhận cảnh báo trước hạn và quá hạn. Đầu việc chưa phân công sẽ không gửi cảnh báo.'
        );
        panel.append(automaticRecipients);
        const templates = document.createElement('div');
        templates.className = 'admin-governance-template-list';
        (Array.isArray(data.templates) ? data.templates : []).forEach(template => {
            const item = document.createElement('article');
            item.className = 'admin-governance-template';
            item.dataset.notificationKey = template.key;
            const header = document.createElement('header');
            const heading = document.createElement('div');
            const title = document.createElement('strong');
            title.textContent = template.key === 'deadline_overdue'
                ? tr('governance.notifications.template.overdue', 'Đầu việc quá hạn')
                : template.key === 'deadline_reminder'
                    ? tr('governance.notifications.template.reminder', 'Nhắc đầu việc sắp đến hạn')
                    : template.key;
            heading.append(title);
            const subject = input(template.subject, { maxlength: 240 });
            subject.dataset.notificationField = 'subject';
            const body = input(template.body, { textarea: true, rows: 3, maxlength: 4000 });
            body.dataset.notificationField = 'body';
            const enabled = document.createElement('input');
            enabled.type = 'checkbox';
            enabled.className = 'admin-governance-switch-input';
            enabled.checked = template.enabled !== false;
            enabled.dataset.notificationField = 'enabled';
            const enabledLabel = document.createElement('label');
            enabledLabel.className = 'admin-governance-toggle admin-governance-switch';
            enabled.setAttribute('role', 'switch');
            const enabledTrack = document.createElement('span');
            enabledTrack.className = 'admin-governance-switch-track';
            enabledTrack.setAttribute('aria-hidden', 'true');
            enabledLabel.append(enabled, enabledTrack, document.createTextNode(tr('governance.enabled', 'Đang bật')));
            header.append(heading, enabledLabel);
            const fields = document.createElement('div');
            fields.className = 'admin-governance-template-fields';
            fields.append(
                label(tr('governance.notifications.subject', 'Tiêu đề'), subject),
                label(tr('governance.notifications.message', 'Nội dung'), body),
            );
            item.append(header, fields);
            templates.append(item);
        });
        panel.append(templates);
        appendReasonAndSave(panel, 'save-notifications', tr('governance.saveNotifications', 'Lưu cảnh báo'));
        return panel;
    }

    function renderAi() {
        const panel = document.createElement('section');
        panel.className = 'admin-governance-view';
        const data = state.drafts.ai || {};
        panel.append(sectionHeader(
            tr('governance.ai.title', 'Cấu hình AI và tri thức nội bộ'),
            tr('governance.ai.description', 'Chọn mô hình được hệ thống cho phép, phong cách trả lời và tài liệu nội bộ làm ngữ cảnh.')
        ));
        const grid = formGrid();
        const style = select([
            { value: 'professional', label: tr('governance.ai.style.professional', 'Chuyên nghiệp') },
            { value: 'concise', label: tr('governance.ai.style.concise', 'Ngắn gọn') },
            { value: 'detailed', label: tr('governance.ai.style.detailed', 'Chi tiết') },
        ], data.style || 'professional');
        style.id = 'governanceAiStyle';
        const allowedModels = Array.isArray(state.overview.allowedAiModels) ? state.overview.allowedAiModels : [];
        const modelOptions = allowedModels.map(item => ({ value: item, label: item }));
        if (data.model && !allowedModels.includes(data.model)) {
            modelOptions.unshift({ value: data.model, label: `${data.model} (${tr('governance.ai.modelUnsupported', 'không còn được hỗ trợ')})` });
        }
        const model = select(modelOptions, data.model || allowedModels[0] || '');
        model.id = 'governanceAiModel';
        const prompt = input(data.systemPrompt || '', { textarea: true, rows: 6, maxlength: 8000, placeholder: tr('governance.ai.promptPlaceholder', 'Chỉ dẫn bổ sung cho trợ lý AI') });
        prompt.id = 'governanceAiPrompt';
        const promptField = label(tr('governance.ai.prompt', 'Chỉ dẫn hệ thống bổ sung'), prompt);
        promptField.classList.add('admin-governance-field-wide');
        grid.append(
            label(tr('governance.ai.style', 'Phong cách trả lời'), style),
            label(tr('governance.ai.model', 'Mô hình AI'), model),
            promptField,
        );
        panel.append(grid);
        const rag = document.createElement('section');
        rag.className = 'admin-governance-rag';
        const heading = document.createElement('header');
        const title = document.createElement('h3');
        title.textContent = tr('governance.ai.knowledge', 'Tài liệu tri thức nội bộ');
        heading.append(title);
        const resources = Array.isArray(data.ragResources) ? data.ragResources : [];
        const uploader = document.createElement('div');
        uploader.className = 'admin-governance-resource-upload';
        uploader.append(
            filePicker('governanceRagFiles', '.txt,.docx,.xlsx', 'rag'),
            button(tr('governance.ai.upload', 'Tải và áp dụng'), 'upload-rag-assets', 'upload', true),
        );
        rag.append(heading, resourceList(resources, 'rag'), uploader);
        panel.append(rag);
        appendReasonAndSave(panel, 'save-ai', tr('governance.saveAi', 'Lưu cấu hình AI'));
        return panel;
    }

    function memberOptions() {
        return [{ value: '', label: tr('governance.member.none', 'Chưa chọn') }, ...state.members.map(member => ({
            value: member.uid,
            label: `${member.displayName || member.email} (${member.email})`,
        }))];
    }

    function renderOrganization() {
        const panel = document.createElement('section');
        panel.className = 'admin-governance-view';
        panel.append(sectionHeader(
            tr('governance.organization.title', 'Cơ cấu đội ngũ'),
            tr('governance.organization.description', 'Thiết lập phòng ban, cấp quản lý và trạng thái hoạt động của đơn vị.')
        ));
        const departments = Array.isArray(state.overview.departments) ? state.overview.departments : [];
        const form = formGrid();
        const editing = state.editingDepartment || null;
        const draft = state.drafts.organization || {};
        const code = input(draft.code || '', { maxlength: 40, placeholder: 'LEGAL' }); code.id = 'governanceDepartmentCode';
        const name = input(draft.name || '', { maxlength: 160, placeholder: tr('governance.organization.namePlaceholder', 'Phòng Pháp chế') }); name.id = 'governanceDepartmentName';
        const parent = select([{ value: '', label: tr('governance.organization.noParent', 'Không có đơn vị cha') }, ...departments.filter(department => department.id !== editing?.id).map(department => ({ value: department.id, label: department.name }))], draft.parentId || ''); parent.id = 'governanceDepartmentParent';
        const manager = select(memberOptions(), draft.managerUid || ''); manager.id = 'governanceDepartmentManager';
        const deputy = select(memberOptions(), draft.deputyUid || ''); deputy.id = 'governanceDepartmentDeputy';
        const active = document.createElement('input'); active.type = 'checkbox'; active.className = 'admin-governance-switch-input'; active.id = 'governanceDepartmentActive'; active.checked = draft.active !== false; active.setAttribute('role', 'switch');
        const activeTrack = document.createElement('span'); activeTrack.className = 'admin-governance-switch-track'; activeTrack.setAttribute('aria-hidden', 'true');
        const activeLabel = document.createElement('label'); activeLabel.className = 'admin-governance-toggle admin-governance-switch'; activeLabel.append(active, activeTrack, document.createTextNode(tr('governance.organization.active', 'Đang hoạt động')));
        form.append(label(tr('governance.organization.code', 'Mã đơn vị'), code), label(tr('governance.organization.name', 'Tên đơn vị'), name), label(tr('governance.organization.parent', 'Đơn vị cha'), parent), label(tr('governance.organization.manager', 'Trưởng phòng'), manager), label(tr('governance.organization.deputy', 'Phó phòng'), deputy), activeLabel);
        const formActions = document.createElement('div'); formActions.className = 'admin-governance-form-actions';
        formActions.append(button(editing ? tr('governance.organization.update', 'Lưu phòng ban') : tr('governance.organization.add', 'Thêm phòng ban'), 'save-department', editing ? 'floppy-disk' : 'plus'));
        if (editing) formActions.append(button(tr('governance.cancel', 'Hủy'), 'cancel-department-edit', 'xmark', true));
        panel.append(form, formActions);
        const list = document.createElement('div');
        list.className = 'admin-governance-list';
        if (!departments.length) list.append(emptyState(tr('governance.organization.empty', 'Chưa có phòng ban.'), 'sitemap'));
        departments.forEach(department => {
            const row = document.createElement('article');
            row.className = 'admin-governance-list-row';
            const copy = document.createElement('div');
            const title = document.createElement('strong'); title.textContent = `${department.code} - ${department.name}`;
            if (department.active === false) title.classList.add('is-muted');
            const meta = document.createElement('span');
            const managerName = state.members.find(member => member.uid === department.managerUid)?.displayName || department.managerUid || tr('governance.member.none', 'Chưa chọn');
            const deputyName = state.members.find(member => member.uid === department.deputyUid)?.displayName || department.deputyUid || tr('governance.member.none', 'Chưa chọn');
            meta.textContent = `${tr('governance.organization.manager', 'Trưởng phòng')}: ${managerName} · ${tr('governance.organization.deputy', 'Phó phòng')}: ${deputyName}`;
            copy.append(title, meta);
            const edit = button(tr('governance.edit', 'Chỉnh sửa'), 'edit-department', 'pen', true); edit.dataset.departmentId = department.id;
            row.append(copy, edit);
            list.append(row);
        });
        panel.append(list);
        return panel;
    }

    function renderProjectAccess() {
        const panel = document.createElement('section');
        panel.className = 'admin-governance-view';
        panel.append(sectionHeader(
            tr('governance.access.title', 'Truy cập theo dự án'),
            tr('governance.access.description', 'Cấp quyền Viewer hoặc Editor bổ sung cho một dự án cụ thể. Quyền workspace hiện hữu vẫn được giữ nguyên.')
        ));
        const projects = Array.isArray(state.overview.projects) ? state.overview.projects : [];
        const draft = state.drafts.access || {};
        const form = formGrid();
        const project = select([{ value: '', label: tr('governance.access.chooseProject', 'Chọn dự án') }, ...projects.map(item => ({ value: item.id, label: [item.code, item.name].filter(Boolean).join(' - ') || item.id }))], draft.projectId || ''); project.id = 'governanceAccessProject';
        const user = select(memberOptions(), draft.uid || ''); user.id = 'governanceAccessMember';
        const role = select([{ value: 'viewer', label: tr('governance.access.viewer', 'Chỉ xem') }, { value: 'editor', label: tr('governance.access.editor', 'Chỉnh sửa') }], draft.role || 'viewer'); role.id = 'governanceAccessRole';
        form.append(label(tr('governance.access.project', 'Dự án'), project), label(tr('governance.access.member', 'Thành viên'), user), label(tr('governance.access.role', 'Quyền dự án'), role));
        panel.append(form, button(tr('governance.access.save', 'Cấp quyền'), 'save-project-access', 'user-plus'));
        const list = document.createElement('div');
        list.className = 'admin-governance-list';
        if (!(state.overview.projectAccess || []).length) list.append(emptyState(tr('governance.access.empty', 'Chưa có quyền riêng theo dự án.'), 'user-shield'));
        (Array.isArray(state.overview.projectAccess) ? state.overview.projectAccess : []).forEach(grant => {
            const row = document.createElement('article'); row.className = 'admin-governance-list-row';
            const copy = document.createElement('div');
            const member = state.members.find(item => item.uid === grant.uid);
            const projectData = projects.find(item => item.id === grant.projectId);
            const title = document.createElement('strong'); title.textContent = `${[projectData?.code, projectData?.name].filter(Boolean).join(' - ') || grant.projectId} · ${member?.displayName || grant.uid}`;
            const meta = document.createElement('span'); meta.textContent = grant.role === 'editor' ? tr('governance.access.editor', 'Chỉnh sửa') : tr('governance.access.viewer', 'Chỉ xem');
            copy.append(title, meta);
            const remove = button(tr('governance.remove', 'Xóa'), 'remove-project-access', 'trash-can', true);
            remove.dataset.projectId = grant.projectId; remove.dataset.memberUid = grant.uid; remove.dataset.revision = String(grant.revision || 0);
            row.append(copy, remove); list.append(row);
        });
        panel.append(list);
        return panel;
    }

    function renderAudit() {
        const panel = document.createElement('section'); panel.className = 'admin-governance-view';
        panel.append(sectionHeader(
            tr('governance.audit.title', 'Nhật ký hệ thống'),
            tr('governance.audit.description', 'Lịch sử thao tác ghi nhận người thực hiện, thời điểm và thông tin truy vết.'),
            [button(state.auditEvents ? tr('governance.refresh', 'Làm mới') : tr('governance.audit.load', 'Tải nhật ký'), 'load-audit', 'rotate', true)]
        ));
        const target = document.createElement('div'); target.id = 'governanceAuditList'; target.className = 'admin-governance-audit-list';
        const events = Array.isArray(state.auditEvents) ? state.auditEvents : [];
        if (!state.auditEvents) target.append(emptyState(tr('governance.audit.idle', 'Chọn Tải nhật ký để xem các thao tác gần đây.'), 'clock-rotate-left'));
        else if (!events.length) target.append(emptyState(tr('governance.audit.empty', 'Chưa có dữ liệu nhật ký.'), 'clock-rotate-left'));
        events.forEach(event => {
            const row = document.createElement('article'); row.className = 'admin-governance-audit-row';
            const copy = document.createElement('div');
            const title = document.createElement('strong'); title.textContent = event.action;
            const meta = document.createElement('span'); meta.textContent = [event.actorEmail || event.actorUid, event.createdAt ? new Date(event.createdAt).toLocaleString(window.DLegalI18n?.getLocale?.() || 'vi-VN') : ''].filter(Boolean).join(' · ');
            const trace = document.createElement('code'); trace.textContent = [event.requestIp, event.requestId].filter(Boolean).join(' · ');
            copy.append(title, meta); if (trace.textContent) copy.append(trace); row.append(copy); target.append(row);
        });
        panel.append(target);
        if (state.auditNextCursor) panel.append(button(tr('governance.audit.more', 'Tải thêm'), 'load-more-audit', 'chevron-down', true));
        return panel;
    }

    function renderAnalytics() {
        const panel = document.createElement('section'); panel.className = 'admin-governance-view';
        panel.append(sectionHeader(
            tr('governance.analytics.title', 'Phân tích điểm nghẽn'),
            tr('governance.analytics.description', 'Tổng hợp dự án quá hạn và các dự án cần theo dõi từ deadline, tiến độ hiện có.'),
            [button(tr('governance.analytics.load', 'Cập nhật phân tích'), 'load-analytics', 'chart-line', true)]
        ));
        const report = state.analytics;
        if (!report) {
            panel.append(emptyState(tr('governance.analytics.idle', 'Chọn Cập nhật phân tích để tổng hợp dữ liệu mới nhất.'), 'chart-column'));
            return panel;
        }
        const totals = document.createElement('div'); totals.className = 'admin-governance-metrics';
        const values = report?.totals || { projects: 0, overdueProjects: 0, overdueWorkItems: 0, watchProjects: 0 };
        [
            [tr('governance.analytics.projects', 'Dự án'), values.projects],
            [tr('governance.analytics.overdue', 'Quá hạn'), values.overdueProjects],
            [tr('governance.analytics.overdueWorkItems', 'Đầu việc quá hạn'), values.overdueWorkItems],
            [tr('governance.analytics.watch', 'Cần theo dõi'), values.watchProjects],
        ].forEach(([labelText, value]) => {
            const metric = document.createElement('div'); const labelNode = document.createElement('span'); const number = document.createElement('strong');
            labelNode.textContent = labelText; number.textContent = String(value); metric.append(labelNode, number); totals.append(metric);
        });
        panel.append(totals);
        const list = document.createElement('div'); list.className = 'admin-governance-list';
        if (!(report.bottlenecks || []).length) list.append(emptyState(tr('governance.analytics.projectEmpty', 'Không có dự án quá hạn hoặc cần theo dõi.'), 'circle-check'));
        (Array.isArray(report?.bottlenecks) ? report.bottlenecks : []).forEach(item => {
            const row = document.createElement('article'); row.className = 'admin-governance-list-row';
            const copy = document.createElement('div'); const title = document.createElement('strong'); const meta = document.createElement('span');
            title.textContent = [item.code, item.name].filter(Boolean).join(' - ') || item.projectId;
            meta.textContent = item.overdueDays > 0 ? `${item.overdueDays} ${tr('governance.analytics.daysLate', 'ngày quá hạn')}` : `${item.progress}%`;
            copy.append(title, meta); row.append(copy); list.append(row);
        });
        panel.append(list);
        const procedureHeading = document.createElement('h3');
        procedureHeading.className = 'admin-governance-subheading';
        procedureHeading.textContent = tr('governance.analytics.procedureBottlenecks', 'Thủ tục đang nghẽn');
        const procedures = document.createElement('div');
        procedures.className = 'admin-governance-list';
        const procedureBottlenecks = Array.isArray(report?.procedureBottlenecks) ? report.procedureBottlenecks : [];
        procedures.textContent = procedureBottlenecks.length ? '' : tr('governance.analytics.procedureEmpty', 'Chưa có đầu việc quá hạn.');
        procedureBottlenecks.forEach(item => {
            const row = document.createElement('article'); row.className = 'admin-governance-list-row';
            const copy = document.createElement('div'); const title = document.createElement('strong'); const meta = document.createElement('span');
            title.textContent = `${[item.code, item.name].filter(Boolean).join(' - ') || item.projectId} · CP${item.stepId}`;
            meta.textContent = `${item.overdueItems} ${tr('governance.analytics.overdueItems', 'đầu việc quá hạn')} · ${item.maxOverdueDays} ${tr('governance.analytics.daysLate', 'ngày quá hạn')}`;
            copy.append(title, meta); row.append(copy); procedures.append(row);
        });
        panel.append(procedureHeading, procedures);
        return panel;
    }

    function render() {
        const target = root(); if (!target) return;
        target.replaceChildren();
        if (state.loading) {
            const loading = document.createElement('section'); loading.className = 'admin-card admin-governance-loading';
            const glyph = document.createElement('i'); glyph.className = 'fa-solid fa-circle-notch fa-spin'; glyph.setAttribute('aria-hidden', 'true');
            const copy = document.createElement('span'); copy.textContent = tr('governance.loading', 'Đang tải cấu hình quản trị…');
            loading.append(glyph, copy); target.append(loading); return;
        }
        if (!state.overview) {
            const empty = document.createElement('section'); empty.className = 'admin-card admin-governance-loading is-error';
            const glyph = document.createElement('i'); glyph.className = 'fa-solid fa-triangle-exclamation'; glyph.setAttribute('aria-hidden', 'true');
            const title = document.createElement('strong'); title.textContent = tr('governance.unavailable', 'Không thể tải khu vực quản trị.');
            const message = document.createElement('span'); message.textContent = state.status?.message || tr('governance.error.generic', 'Không thể hoàn tất thao tác. Vui lòng thử lại.');
            empty.append(glyph, title, message, button(tr('governance.retry', 'Thử lại'), 'refresh-governance', 'rotate'));
            target.append(empty); return;
        }
        const shell = document.createElement('section'); shell.className = 'admin-card admin-governance-card';
        const header = document.createElement('header'); header.className = 'admin-governance-workspace-head';
        const copy = document.createElement('div'); copy.className = 'admin-governance-workspace-copy';
        const eyebrow = document.createElement('span'); eyebrow.textContent = tr('governance.label', 'Quản trị nâng cao');
        const title = document.createElement('h1'); title.textContent = tr('governance.workspace.title', 'Cấu hình vận hành');
        const description = document.createElement('p'); description.textContent = tr('governance.workspace.description', 'Tất cả cấu hình quản trị được hiển thị trong một lưới cố định để theo dõi và chỉnh sửa liền mạch.');
        copy.append(eyebrow, title, description);
        const controls = document.createElement('div'); controls.className = 'admin-governance-workspace-actions';
        const layoutControls = document.createElement('div'); layoutControls.className = 'admin-governance-layout-toggle'; layoutControls.setAttribute('role', 'group'); layoutControls.setAttribute('aria-label', tr('governance.workspace.layout', 'Bố cục hiển thị'));
        layoutControls.append(layoutButton('2'), layoutButton('3'));
        controls.append(layoutControls, iconButton(tr('governance.refresh', 'Làm mới'), 'refresh-governance', 'rotate'));
        header.append(copy, controls);
        const status = document.createElement('p'); status.dataset.governanceStatus = ''; status.className = 'admin-governance-status'; status.hidden = true;
        if (state.status?.message) {
            status.textContent = state.status.message;
            status.dataset.variant = state.status.variant;
            status.hidden = false;
        }
        const groups = document.createElement('div'); groups.className = `admin-governance-section-list is-columns-${state.layoutColumns}`;
        const sections = [
            ['roadmap', 'fa-diagram-project', tr('governance.roadmap.title', 'Lộ trình và biểu mẫu pháp lý'), tr('governance.roadmap.description', 'Quản lý cây cấp độ, mốc pháp lý và biểu mẫu theo từng thủ tục.'), renderRoadmap],
            ['taxonomy', 'fa-tags', tr('governance.taxonomy.title', 'Danh mục pháp lý'), tr('governance.taxonomy.description', 'Chuẩn hóa loại văn bản và lĩnh vực để gợi ý khi người dùng thêm văn bản trong Thư viện.'), renderTaxonomy],
            ['notifications', 'fa-bell', tr('governance.notifications.title', 'Cảnh báo thời hạn'), tr('governance.notifications.description', 'Thiết lập mốc nhắc việc và cảnh báo cho người phụ trách.'), renderNotifications],
            ['ai', 'fa-wand-magic-sparkles', tr('governance.ai.title', 'Cấu hình AI và tri thức nội bộ'), tr('governance.ai.description', 'Chọn mô hình, phong cách trả lời và tài liệu ngữ cảnh.'), renderAi],
            ['organization', 'fa-sitemap', tr('governance.organization.title', 'Cơ cấu đội ngũ'), tr('governance.organization.description', 'Thiết lập phòng ban, cấp quản lý và trạng thái hoạt động.'), renderOrganization],
            ['projectAccess', 'fa-user-shield', tr('governance.access.title', 'Truy cập theo dự án'), tr('governance.access.description', 'Cấp quyền riêng cho từng dự án khi cần.'), renderProjectAccess],
            ['audit', 'fa-clipboard-list', tr('governance.audit.title', 'Nhật ký hệ thống'), tr('governance.audit.description', 'Theo dõi thao tác và thông tin truy vết.'), renderAudit],
            ['analytics', 'fa-chart-line', tr('governance.analytics.title', 'Phân tích điểm nghẽn'), tr('governance.analytics.description', 'Tổng hợp dự án và đầu việc cần theo dõi.'), renderAnalytics],
        ];
        sections.filter(([view]) => allowed(view)).forEach(([view, icon, heading, note, renderer]) => {
            const group = document.createElement('section'); group.className = 'admin-governance-section'; group.dataset.governanceCard = view;
            const headline = document.createElement('header'); headline.className = 'admin-governance-section-headline';
            const glyph = document.createElement('i'); glyph.className = `fa-solid ${icon}`; glyph.setAttribute('aria-hidden', 'true');
            const sectionCopy = document.createElement('div'); sectionCopy.className = 'admin-governance-section-copy';
            const sectionTitle = document.createElement('strong'); sectionTitle.textContent = heading;
            const sectionDescription = document.createElement('span'); sectionDescription.textContent = note;
            sectionCopy.append(sectionTitle, sectionDescription); headline.append(glyph, sectionCopy);
            renderingGroupedSection = true;
            let content;
            try { content = renderer(); } finally { renderingGroupedSection = false; }
            group.append(headline, content); groups.append(group);
        });
        shell.append(header, status, groups); target.append(shell);
    }

    function collectRoadmapNodes() {
        return Array.from(root().querySelectorAll('[data-roadmap-row="main"]')).map((row, index) => {
            const current = (state.drafts.roadmap?.nodes || []).find(node => node.id === row.dataset.roadmapId) || {};
            const read = name => row.querySelector(`[data-roadmap-field="${name}"]`)?.value || '';
            const detail = row.nextElementSibling?.dataset.roadmapDetailId === row.dataset.roadmapId ? row.nextElementSibling : null;
            const detailValue = name => detail?.querySelector(`[data-roadmap-field="${name}"]`)?.value;
            const active = detail?.querySelector('[data-roadmap-field="active"]');
            return {
                ...current,
                id: current.id || `roadmap_${Date.now()}_${index}`,
                code: read('code'), parentId: read('parentId'), title: read('title'),
                description: detailValue('description') ?? current.description ?? '',
                legalBasis: detailValue('legalBasis') ?? current.legalBasis ?? '',
                order: index + 1, active: active ? active.checked : current.active !== false,
            };
        });
    }

    function captureDrafts() {
        const target = root();
        if (!target || !state.overview) return;
        target.querySelectorAll('[data-governance-reason]').forEach(element => {
            state.reasons[element.dataset.governanceReason] = element.value;
        });
        if (target.querySelector('[data-roadmap-row="main"]')) {
            state.drafts.roadmap.nodes = collectRoadmapNodes();
            state.templateStageId = byId('governanceTemplateStage')?.value || state.templateStageId;
        }
        if (byId('governanceTaxonomyDocumentTypes')) {
            state.drafts.taxonomy = {
                documentTypes: byId('governanceTaxonomyDocumentTypes')?.value || '',
                fields: byId('governanceTaxonomyFields')?.value || '',
            };
        }
        if (byId('governanceReminderDays')) {
            state.drafts.notifications = {
                ...state.drafts.notifications,
                reminderDays: parseCommaList(byId('governanceReminderDays')?.value).map(Number),
                escalationDays: Number(byId('governanceEscalationDays')?.value),
                templates: Array.from(target.querySelectorAll('[data-notification-key]')).map(item => ({
                    key: item.dataset.notificationKey,
                    subject: item.querySelector('[data-notification-field="subject"]').value,
                    body: item.querySelector('[data-notification-field="body"]').value,
                    enabled: item.querySelector('[data-notification-field="enabled"]').checked,
                })),
            };
        }
        if (byId('governanceAiStyle')) {
            state.drafts.ai = {
                ...state.drafts.ai,
                style: byId('governanceAiStyle')?.value || 'professional',
                model: byId('governanceAiModel')?.value || '',
                systemPrompt: byId('governanceAiPrompt')?.value || '',
            };
        }
        if (byId('governanceDepartmentCode')) {
            state.drafts.organization = {
                code: byId('governanceDepartmentCode')?.value || '',
                name: byId('governanceDepartmentName')?.value || '',
                parentId: byId('governanceDepartmentParent')?.value || '',
                managerUid: byId('governanceDepartmentManager')?.value || '',
                deputyUid: byId('governanceDepartmentDeputy')?.value || '',
                active: byId('governanceDepartmentActive')?.checked !== false,
            };
        }
        if (byId('governanceAccessProject')) {
            state.drafts.access = {
                projectId: byId('governanceAccessProject')?.value || '',
                uid: byId('governanceAccessMember')?.value || '',
                role: byId('governanceAccessRole')?.value || 'viewer',
            };
        }
    }

    function reasonFor(action) {
        return root().querySelector(`[data-governance-reason="${action}"]`)?.value.trim() || String(state.reasons[action] || '').trim();
    }

    async function saveRoadmap() {
        const reason = reasonFor('save-roadmap');
        if (reason.length < 5) return setStatus(tr('governance.reason.required', 'Vui lòng nhập lý do cập nhật từ 5 ký tự.'), 'error');
        captureDrafts();
        const result = await client().call('saveRoadmap', { nodes: collectRoadmapNodes(), expectedRevision: state.overview.roadmap.revision || 0, reason });
        state.overview.roadmap = result; state.drafts.roadmap = clone(result); state.reasons['save-roadmap'] = ''; showToast(tr('governance.saved', 'Đã lưu thay đổi.')); render();
    }

    async function saveTaxonomy() {
        const reason = reasonFor('save-taxonomy');
        if (reason.length < 5) return setStatus(tr('governance.reason.required', 'Vui lòng nhập lý do cập nhật tối thiểu 5 ký tự.'), 'error');
        captureDrafts();
        const value = {
            documentTypes: parseTaxonomyList(state.drafts.taxonomy.documentTypes),
            fields: parseTaxonomyList(state.drafts.taxonomy.fields),
        };
        state.overview.taxonomy = await client().call('saveGovernanceSetting', {
            scope: 'taxonomy', value, expectedRevision: state.overview.taxonomy.revision || 0, reason,
        });
        state.drafts.taxonomy = { documentTypes: value.documentTypes.join('\n'), fields: value.fields.join('\n') };
        state.reasons['save-taxonomy'] = ''; showToast(tr('governance.saved', 'Đã lưu thay đổi.')); render();
    }

    async function saveNotifications() {
        const reason = reasonFor('save-notifications');
        if (reason.length < 5) return setStatus(tr('governance.reason.required', 'Vui lòng nhập lý do cập nhật từ 5 ký tự.'), 'error');
        captureDrafts();
        const value = {
            reminderDays: state.drafts.notifications.reminderDays,
            escalationDays: state.drafts.notifications.escalationDays,
            templates: state.drafts.notifications.templates,
        };
        state.overview.notifications = await client().call('saveGovernanceSetting', { scope: 'notifications', value, expectedRevision: state.overview.notifications.revision || 0, reason });
        state.drafts.notifications = clone(state.overview.notifications); state.reasons['save-notifications'] = ''; showToast(tr('governance.saved', 'Đã lưu thay đổi.')); render();
    }

    async function saveAi() {
        const reason = reasonFor('save-ai');
        if (reason.length < 5) return setStatus(tr('governance.reason.required', 'Vui lòng nhập lý do cập nhật từ 5 ký tự.'), 'error');
        captureDrafts();
        const value = {
            style: state.drafts.ai.style || 'professional',
            model: state.drafts.ai.model || '',
            systemPrompt: state.drafts.ai.systemPrompt || '',
            ragResources: state.drafts.ai.ragResources || [],
        };
        state.overview.ai = await client().call('saveGovernanceSetting', { scope: 'ai', value, expectedRevision: state.overview.ai.revision || 0, reason });
        state.drafts.ai = clone(state.overview.ai); state.reasons['save-ai'] = ''; showToast(tr('governance.saved', 'Đã lưu thay đổi.')); render();
    }

    async function uploadAssets(kind) {
        const isTemplate = kind === 'template';
        const reasonAction = isTemplate ? 'save-roadmap' : 'save-ai';
        const reason = reasonFor(reasonAction);
        if (reason.length < 5) return setStatus(tr('governance.upload.reason', 'Nhập lý do cập nhật trước khi tải và áp dụng tệp.'), 'error');
        captureDrafts();
        const files = Array.from(state.pendingFiles[kind] || []);
        if (!files.length) throw new Error(tr('governance.upload.select', 'Vui lòng chọn ít nhất một tệp.'));
        const uploaded = [];
        for (const file of files) {
            if (!Number.isSafeInteger(file.size) || file.size < 1 || file.size > 50 * 1024 * 1024) throw new Error(tr('governance.upload.size', 'Mỗi tệp phải có dung lượng từ 1 B đến 50 MB.'));
            if (!isTemplate && !RAG_CONTENT_TYPES.has(contentTypeForFile(file))) throw new Error(tr('governance.upload.ragUnsupported', 'Nguồn AI chỉ hỗ trợ TXT, DOCX và XLSX.'));
            const result = await uploadGovernanceResource({
                title: file.name.replace(/\.[^.]+$/, '') || file.name,
                type: isTemplate ? 'Biểu mẫu checkpoint' : 'Tri thức AI',
                source: isTemplate ? 'Governance' : 'AI Governance',
                stage: isTemplate ? (state.drafts.roadmap.nodes || []).find(node => node.id === state.templateStageId)?.code || '' : '',
                group: isTemplate ? 'ADCP template asset' : 'AI knowledge', file,
            });
            uploaded.push(result);
        }
        state.overview.resources = [...(state.overview.resources || []), ...uploaded];
        if (isTemplate) {
            const selected = state.templateStageId || byId('governanceTemplateStage')?.value;
            const node = state.drafts.roadmap.nodes.find(item => item.id === selected);
            if (node) node.assetIds = [...new Set([...(node.assetIds || []), ...uploaded.map(item => item.id)])];
            state.overview.roadmap = await client().call('saveRoadmap', { nodes: state.drafts.roadmap.nodes, expectedRevision: state.overview.roadmap.revision || 0, reason });
            state.drafts.roadmap = clone(state.overview.roadmap);
        } else {
            state.drafts.ai.ragResources = [...new Set([...(state.drafts.ai.ragResources || []), ...uploaded.map(item => item.id)])];
            const value = { style: state.drafts.ai.style || 'professional', model: state.drafts.ai.model || '', systemPrompt: state.drafts.ai.systemPrompt || '', ragResources: state.drafts.ai.ragResources };
            state.overview.ai = await client().call('saveGovernanceSetting', { scope: 'ai', value, expectedRevision: state.overview.ai.revision || 0, reason });
            state.drafts.ai = clone(state.overview.ai);
        }
        state.pendingFiles[kind] = []; state.reasons[reasonAction] = '';
        showToast(tr('governance.upload.success', 'Đã tải và áp dụng tài liệu.')); render();
    }

    async function saveDepartment() {
        captureDrafts();
        const code = state.drafts.organization.code.trim(); const name = state.drafts.organization.name.trim();
        if (!code || !name) return setStatus(tr('governance.organization.required', 'Vui lòng nhập mã và tên đơn vị.'), 'error');
        const editing = state.editingDepartment || null;
        await client().call('saveDepartment', { department: { id: editing?.id || '', code, name, parentId: state.drafts.organization.parentId || '', managerUid: state.drafts.organization.managerUid || '', deputyUid: state.drafts.organization.deputyUid || '', active: state.drafts.organization.active !== false, expectedRevision: editing?.revision || 0 } });
        state.editingDepartment = null;
        state.drafts.organization = { code: '', name: '', parentId: '', managerUid: '', deputyUid: '', active: true };
        await loadOverview({ preserveDrafts: true }); showToast(tr('governance.saved', 'Đã lưu thay đổi.'));
    }

    async function saveProjectAccess() {
        captureDrafts();
        const projectId = state.drafts.access.projectId || ''; const uid = state.drafts.access.uid || '';
        if (!projectId || !uid) return setStatus(tr('governance.access.required', 'Vui lòng chọn dự án và thành viên.'), 'error');
        const prior = (state.overview.projectAccess || []).find(item => item.projectId === projectId && item.uid === uid);
        await client().call('saveProjectAccess', { projectId, uid, role: state.drafts.access.role || 'viewer', expectedRevision: prior?.revision || 0 });
        state.drafts.access = { projectId: '', uid: '', role: 'viewer' };
        await loadOverview({ preserveDrafts: true }); showToast(tr('governance.saved', 'Đã lưu thay đổi.'));
    }

    async function runAction(action, element) {
        if (state.pendingAction) return;
        captureDrafts();
        state.pendingAction = action;
        element.disabled = true;
        element.setAttribute('aria-busy', 'true');
        try {
            setStatus('');
            if (action === 'set-governance-layout-2' || action === 'set-governance-layout-3') {
                state.layoutColumns = action.endsWith('-3') ? '3' : '2';
                saveGovernanceLayoutColumns(state.layoutColumns);
                render();
                return;
            }
            if (action === 'refresh-governance') return loadOverview({ refreshMembers: true, preserveDrafts: true });
            if (action === 'add-roadmap-node') {
                captureDrafts();
                state.drafts.roadmap.nodes.push({ id: `roadmap_${Date.now()}`, code: `N${state.drafts.roadmap.nodes.length + 1}`, parentId: '', title: tr('governance.roadmap.newNode', 'Nhánh mới'), description: '', legalBasis: '', assetIds: [], order: state.drafts.roadmap.nodes.length + 1, active: true }); render(); return;
            }
            if (action === 'move-roadmap-up' || action === 'move-roadmap-down') {
                captureDrafts();
                const row = element.closest('[data-roadmap-id]');
                const index = state.drafts.roadmap.nodes.findIndex(node => node.id === row?.dataset.roadmapId);
                const target = action === 'move-roadmap-up' ? index - 1 : index + 1;
                if (index >= 0 && target >= 0 && target < state.drafts.roadmap.nodes.length) {
                    [state.drafts.roadmap.nodes[index], state.drafts.roadmap.nodes[target]] = [state.drafts.roadmap.nodes[target], state.drafts.roadmap.nodes[index]];
                    state.drafts.roadmap.nodes.forEach((node, nodeIndex) => { node.order = nodeIndex + 1; });
                }
                render(); return;
            }
            if (action === 'toggle-roadmap-details') {
                captureDrafts();
                const nodeId = element.closest('[data-roadmap-id]')?.dataset.roadmapId || '';
                state.expandedRoadmapId = state.expandedRoadmapId === nodeId ? '' : nodeId;
                render(); return;
            }
            if (action === 'remove-roadmap-node') {
                if (!window.confirm(tr('governance.roadmap.removeConfirm', 'Xóa nhánh này khỏi lộ trình?'))) return;
                captureDrafts();
                const row = element.closest('[data-roadmap-id]'); state.drafts.roadmap.nodes = state.drafts.roadmap.nodes.filter(node => node.id !== row?.dataset.roadmapId).map((node, index) => ({ ...node, parentId: node.parentId === row?.dataset.roadmapId ? '' : node.parentId, order: index + 1 })); render(); return;
            }
            if (action === 'clear-template-files' || action === 'clear-rag-files') { captureDrafts(); state.pendingFiles[action.includes('template') ? 'template' : 'rag'] = []; render(); return; }
            if (action === 'unlink-resource') {
                captureDrafts();
                const resourceId = element.dataset.resourceId;
                if (element.dataset.resourceKind === 'rag') state.drafts.ai.ragResources = (state.drafts.ai.ragResources || []).filter(id => id !== resourceId);
                else {
                    const node = state.drafts.roadmap.nodes.find(item => item.id === element.dataset.ownerId);
                    if (node) node.assetIds = (node.assetIds || []).filter(id => id !== resourceId);
                }
                render(); return;
            }
            if (action === 'download-resource') {
                const result = await client().call('getSharedResourceDownloadUrl', { resourceId: element.dataset.resourceId, fileId: element.dataset.fileId });
                const link = document.createElement('a'); link.href = result.url; link.download = result.fileName || ''; link.rel = 'noopener'; document.body.append(link); link.click(); link.remove(); return;
            }
            if (action === 'save-roadmap') return saveRoadmap();
            if (action === 'save-taxonomy') return saveTaxonomy();
            if (action === 'save-notifications') return saveNotifications();
            if (action === 'save-ai') return saveAi();
            if (action === 'upload-template-assets') return uploadAssets('template');
            if (action === 'upload-rag-assets') return uploadAssets('rag');
            if (action === 'save-department') return saveDepartment();
            if (action === 'edit-department') {
                captureDrafts();
                state.editingDepartment = (state.overview.departments || []).find(item => item.id === element.dataset.departmentId) || null;
                state.drafts.organization = clone(state.editingDepartment || { code: '', name: '', parentId: '', managerUid: '', deputyUid: '', active: true });
                render();
                return;
            }
            if (action === 'cancel-department-edit') {
                captureDrafts();
                state.editingDepartment = null;
                state.drafts.organization = { code: '', name: '', parentId: '', managerUid: '', deputyUid: '', active: true };
                render(); return;
            }
            if (action === 'save-project-access') return saveProjectAccess();
            if (action === 'remove-project-access') {
                if (!window.confirm(tr('governance.access.removeConfirm', 'Thu hồi quyền riêng theo dự án này?'))) return;
                captureDrafts();
                await client().call('removeProjectAccess', { projectId: element.dataset.projectId, uid: element.dataset.memberUid, expectedRevision: Number(element.dataset.revision || 0) }); await loadOverview({ preserveDrafts: true }); showToast(tr('governance.saved', 'Đã lưu thay đổi.')); return;
            }
            if (action === 'load-audit') { const result = await client().call('listAuditEvents', { pageSize: 50 }); state.auditEvents = result.events || []; state.auditNextCursor = result.nextCursor || ''; render(); return; }
            if (action === 'load-more-audit') { const result = await client().call('listAuditEvents', { pageSize: 50, cursor: state.auditNextCursor }); state.auditEvents = [...(state.auditEvents || []), ...(result.events || [])]; state.auditNextCursor = result.nextCursor || ''; render(); return; }
            if (action === 'load-analytics') { state.analytics = await client().call('getExecutiveAnalytics', {}); render(); }
        } catch (error) { setStatus(apiError(error), 'error'); }
        finally {
            state.pendingAction = '';
            if (element.isConnected) { element.disabled = false; element.removeAttribute('aria-busy'); }
        }
    }

    function bind() {
        window.matchMedia?.('(min-width: 1600px)')?.addEventListener?.('change', () => {
            if (!state.loaded || state.loading) return;
            captureDrafts();
            render();
        });
        document.addEventListener('click', event => {
            const action = event.target.closest('[data-governance-action]');
            if (action) void runAction(action.dataset.governanceAction, action);
        });
        document.addEventListener('change', event => {
            const fileInput = event.target.closest('[data-governance-file-kind]');
            if (!fileInput) return;
            captureDrafts();
            const kind = fileInput.dataset.governanceFileKind;
            state.pendingFiles[kind] = Array.from(fileInput.files || []);
            render();
        });
        document.addEventListener('dlegal:governance-open', () => {
            if (!state.loaded && !state.loading) void loadOverview({ refreshMembers: true });
            else { captureDrafts(); render(); }
        });
        document.addEventListener('dlegal:locale-change', () => { if (state.loaded) { captureDrafts(); render(); } });
    }

    bind();
})();
