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
        pendingFiles: { rag: [], roadmapWorkItems: {} },
        pendingAction: '',
        status: null,
        expandedRoadmapId: '',
        roadmapRevisions: [],
        selectedRoadmapRevision: 0,
        roadmapOnlyTarget: null,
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

    function formatAuditDateTime(value) {
        if (!value) return '';
        const date = typeof value?.toDate === 'function' ? value.toDate() : new Date(value);
        if (Number.isNaN(date.getTime())) return '';
        const options = {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        };
        return window.DLegalI18n?.formatDate?.(date, options)
            || new Intl.DateTimeFormat('vi-VN', options).format(date);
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

    const CANONICAL_ROADMAP_STEP_TITLES = {
        cp1: 'Giấy tờ pháp lý của Chủ đầu tư',
        cp2: 'Quy hoạch tỷ lệ 1/500',
        cp3: 'Đấu nối hạ tầng kỹ thuật',
        cp4: 'Môi trường',
        cp5: 'Thẩm định BCNCKT và phê duyệt dự án',
        cp6: 'Thẩm định thiết kế sau phê duyệt dự án',
        cp7: 'Thẩm định thiết kế hệ thống PCCC',
        cp8: 'Giấy phép xây dựng/ Thông báo khởi công',
    };

    const LEGACY_ROADMAP_TITLE_ALIASES = {
        'Chuẩn bị đầu tư': 'Giấy tờ pháp lý của Chủ đầu tư',
        'Giấy tờ pháp lý của Chủ đầu tư': 'Giấy tờ pháp lý của Chủ đầu tư',
        'Quy hoạch làm căn cứ dự án': 'Quy hoạch tỷ lệ 1/500',
        'Quy hoạch dự án 1/500': 'Quy hoạch tỷ lệ 1/500',
        'Quy hoạch 1/500': 'Quy hoạch tỷ lệ 1/500',
        'Quy hoạch tỷ lệ 1/500': 'Quy hoạch tỷ lệ 1/500',
        'Đấu nối hạ tầng': 'Đấu nối hạ tầng kỹ thuật',
        'Đấu nối hạ tầng kỹ thuật': 'Đấu nối hạ tầng kỹ thuật',
        'Môi trường': 'Môi trường',
        'Thẩm định BCNCKT và phê duyệt dự án': 'Thẩm định BCNCKT và phê duyệt dự án',
        'Thiết kế sau phê duyệt dự án': 'Thẩm định thiết kế sau phê duyệt dự án',
        'Thẩm định thiết kế sau phê duyệt dự án': 'Thẩm định thiết kế sau phê duyệt dự án',
        'Thẩm định PCCC': 'Thẩm định thiết kế hệ thống PCCC',
        'Thẩm định thiết kế về PCCC': 'Thẩm định thiết kế hệ thống PCCC',
        'Thẩm định thiết kế hệ thống PCCC': 'Thẩm định thiết kế hệ thống PCCC',
        'Giấy phép xây dựng': 'Giấy phép xây dựng/ Thông báo khởi công',
        'Giấy phép xây dựng và Thông báo khởi công': 'Giấy phép xây dựng/ Thông báo khởi công',
        'Giấy phép xây dựng/ Thông báo khởi công': 'Giấy phép xây dựng/ Thông báo khởi công',
    };

    function canonicalRoadmapNodeTitle(node) {
        const rawTitle = String(node?.title || '').trim();
        if (LEGACY_ROADMAP_TITLE_ALIASES[rawTitle]) {
            return LEGACY_ROADMAP_TITLE_ALIASES[rawTitle];
        }
        const codeKey = String(node?.code || '').toLowerCase();
        const idKey = String(node?.id || '').toLowerCase();
        if (CANONICAL_ROADMAP_STEP_TITLES[codeKey]) {
            return CANONICAL_ROADMAP_STEP_TITLES[codeKey];
        }
        if (CANONICAL_ROADMAP_STEP_TITLES[idKey]) {
            return CANONICAL_ROADMAP_STEP_TITLES[idKey];
        }
        return rawTitle;
    }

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
        return state.roadmapOnlyTarget || byId('governanceAdminRoot');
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

    function dangerButton(label, action, icon = '') {
        const element = document.createElement('button');
        element.type = 'button';
        element.className = 'auth-button auth-button-danger auth-button-small';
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

    function revisionDisplayLabel(revision, revisionName = '', current = false) {
        const number = Number(revision || 0);
        const customName = String(revisionName || '').trim();
        return `R${number}${customName ? ` - ${customName}` : ''}${current ? ` · ${tr('governance.revision.current', 'Đang áp dụng')}` : ''}`;
    }

    function roadmapRevisionItem(revision) {
        const number = Number(revision || 0);
        return state.roadmapRevisions.find(item => Number(item.revision) === number)
            || (Number(state.overview?.roadmap?.revision || 0) === number ? state.overview.roadmap : null);
    }

    function selectedRoadmapRevisionName() {
        return String(roadmapRevisionItem(state.selectedRoadmapRevision)?.revisionName || '');
    }

    function roadmapRevisionNameCanBeSaved(enteredName) {
        const selectedRevision = Number(state.selectedRoadmapRevision || 0);
        const storedName = selectedRoadmapRevisionName().trim();
        return selectedRevision >= 1 && storedName !== String(enteredName || '').trim();
    }

    function roadmapNodesFingerprint(nodes) {
        const canonicalNodes = (Array.isArray(nodes) ? nodes : []).map((node, nodeIndex) => ({
            id: String(node?.id || ''),
            code: String(node?.code || '').trim(),
            parentId: String(node?.parentId || ''),
            title: String(node?.title || '').trim(),
            description: String(node?.description || '').trim(),
            legalBasis: String(node?.legalBasis || '').trim(),
            assetIds: [...new Set((Array.isArray(node?.assetIds) ? node.assetIds : []).map(String))],
            workItems: roadmapWorkItemsForNode(node).map((item, itemIndex) => ({
                id: String(item?.id || ''),
                key: String(item?.key || '').trim(),
                parentId: String(item?.parentId || ''),
                title: String(item?.title || item?.text || '').trim(),
                legalBasis: String(item?.legalBasis || item?.lawBasis || '').trim(),
                completionRequirement: String(item?.completionRequirement || '').trim(),
                templateRef: String(item?.templateRef || '').trim(),
                assetIds: [...new Set((Array.isArray(item?.assetIds) ? item.assetIds : []).map(String))],
                context: String(item?.context || 'both').trim(),
                order: Number.isInteger(Number(item?.order)) ? Number(item.order) : itemIndex + 1,
                active: item?.active !== false,
            })),
            order: Number.isInteger(Number(node?.order)) ? Number(node.order) : nodeIndex + 1,
            active: node?.active !== false,
        }));
        return JSON.stringify(canonicalNodes);
    }

    function roadmapRevisionReason(revisionName) {
        const nextRevision = Number(state.overview?.roadmap?.revision || 0) + 1;
        return `Tạo R${nextRevision}${revisionName ? ` - ${revisionName}` : ''}.`;
    }

    function initializeDrafts() {
        const overview = state.overview || {};
        const rawRoadmap = clone(overview.roadmap || { nodes: [] });
        if (Array.isArray(rawRoadmap.nodes)) {
            rawRoadmap.nodes.forEach(node => {
                node.title = canonicalRoadmapNodeTitle(node);
            });
        }
        state.drafts = {
            roadmap: rawRoadmap,
            notifications: clone(overview.notifications || {}),
            ai: clone(overview.ai || {}),
            access: { projectId: '', uid: '', role: 'viewer' },
        };
    }

    async function loadOverview({ refreshMembers = false, preserveDrafts = false } = {}) {
        if (state.loading || !client()?.call) return;
        const drafts = preserveDrafts ? clone(state.drafts) : null;
        state.loading = true;
        state.status = null;
        render();
        try {
            const [overview, roadmapRevisions] = await Promise.all([
                client().call('getGovernanceOverview', {}),
                client().call('listRoadmapRevisions', {}).catch(() => []),
                refreshMembers || !state.members.length ? loadMembers() : Promise.resolve(),
            ]);
            state.overview = overview;
            state.roadmapRevisions = Array.isArray(roadmapRevisions) ? roadmapRevisions : [];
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
        saveBar.append(label(tr('governance.reason', 'Lý do cập nhật'), reason), button(saveAction, action, 'floppy-disk', false));
        container.append(saveBar);
    }

    function sectionHeader(title, description, actions = []) {
        if (renderingGroupedSection) {
            if (!actions.length) {
                return document.createDocumentFragment();
            }
            const header = document.createElement('header');
            header.className = 'admin-governance-section-head is-controls-only';
            const controls = document.createElement('div');
            controls.className = 'admin-toolbar-actions';
            controls.append(...actions);
            header.append(controls);
            return header;
        }
        const header = document.createElement('header');
        header.className = 'admin-governance-section-head';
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
        const triggerText = document.createTextNode(tr('governance.file.choose', 'Chọn tệp'));
        triggerButton.append(triggerText);
        const summary = document.createElement('span');
        summary.className = 'admin-governance-file-summary';
        summary.setAttribute('aria-live', 'polite');
        const pending = state.pendingFiles[kind] || [];
        summary.textContent = pending.length
            ? tr('governance.file.selected', 'Đã chọn {count} tệp', { count: pending.length })
            : tr('governance.file.none', 'Chưa chọn tệp');
        summary.title = summary.textContent;
        const hint = document.createElement('span');
        hint.className = 'admin-governance-file-hint';
        hint.textContent = kind === 'template' ? '(PDF/DOCX/XLSX, max 50MB)' : '(TXT/DOCX/XLSX, max 50MB)';
        trigger.append(triggerButton, summary, hint);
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
        panel.className = 'admin-governance-view admin-roadmap-view';
        panel.setAttribute('aria-label', tr('governance.roadmap.title', 'Lộ trình và biểu mẫu pháp lý'));
        const nodes = Array.isArray(state.drafts.roadmap?.nodes) ? state.drafts.roadmap.nodes : [];
        const selectedNode = nodes.find(node => node.id === state.expandedRoadmapId) || nodes[0] || null;
        state.expandedRoadmapId = selectedNode?.id || '';
        const revisionField = document.createElement('label');
        revisionField.className = 'auth-field admin-schedule-revision-field admin-roadmap-revision-field';
        const revisionLabel = document.createElement('span');
        revisionLabel.className = 'auth-label';
        revisionLabel.textContent = tr('governance.revision.label', 'Revision lộ trình');
        const revisionSelect = document.createElement('select');
        revisionSelect.className = 'auth-select';
        revisionSelect.setAttribute('aria-label', tr('governance.revision.label', 'Revision lộ trình'));
        revisionSelect.dataset.roadmapRevisionSelect = 'true';
        const revisions = state.roadmapRevisions.length
            ? state.roadmapRevisions
            : [{ revision: Number(state.overview?.roadmap?.revision || 0), revisionName: state.overview?.roadmap?.revisionName || '', reason: tr('governance.revision.current', 'Đang áp dụng') }];
        revisions.forEach(item => {
            const option = document.createElement('option');
            option.value = String(item.revision);
            option.textContent = revisionDisplayLabel(item.revision, item.revisionName, item.revision === Number(state.overview?.roadmap?.revision || 0));
            option.title = item.reason || '';
            revisionSelect.append(option);
        });
        const currentRoadmapRevision = Number(state.overview?.roadmap?.revision || 0);
        const requestedRoadmapRevision = Number(state.selectedRoadmapRevision || currentRoadmapRevision);
        const selectedRoadmapRevision = revisions.some(item => Number(item.revision) === requestedRoadmapRevision)
            ? requestedRoadmapRevision
            : currentRoadmapRevision;
        state.selectedRoadmapRevision = selectedRoadmapRevision;
        revisionSelect.value = String(selectedRoadmapRevision || revisions[0]?.revision || 0);
        revisionField.append(revisionLabel, revisionSelect);

        const applyRevision = button(tr('governance.revision.apply', 'Áp dụng'), 'apply-roadmap-revision', 'rotate', true);
        applyRevision.setAttribute('aria-label', tr('governance.revision.apply', 'Áp dụng revision'));
        applyRevision.title = tr('governance.revision.apply', 'Áp dụng revision');
        applyRevision.dataset.revision = revisionSelect.value;
        const deleteRevision = button('', 'delete-roadmap-revision', 'trash-can', true);
        deleteRevision.setAttribute('aria-label', tr('governance.revision.delete', 'Xóa revision'));
        deleteRevision.title = tr('governance.revision.delete', 'Xóa revision');
        deleteRevision.dataset.revision = revisionSelect.value;
        deleteRevision.disabled = Number(revisionSelect.value) === Number(state.overview?.roadmap?.revision || 0) || Number(revisionSelect.value) < 1;
        let reasonInput = null;
        let saveRevisionNameButton = null;
        const updateRevisionNameButtonState = () => {
            if (!saveRevisionNameButton) return;
            saveRevisionNameButton.disabled = !roadmapRevisionNameCanBeSaved(reasonInput?.value);
        };
        revisionSelect.addEventListener('change', () => {
            state.selectedRoadmapRevision = Number(revisionSelect.value);
            applyRevision.dataset.revision = revisionSelect.value;
            deleteRevision.dataset.revision = revisionSelect.value;
            deleteRevision.disabled = Number(revisionSelect.value) === Number(state.overview?.roadmap?.revision || 0) || Number(revisionSelect.value) < 1;
            const selectedName = String(roadmapRevisionItem(revisionSelect.value)?.revisionName || '');
            if (reasonInput) reasonInput.value = selectedName;
            state.reasons['save-roadmap'] = selectedName;
            if (saveRevisionNameButton) {
                saveRevisionNameButton.dataset.revision = revisionSelect.value;
                updateRevisionNameButtonState();
            }
        });

        const revisionBar = document.createElement('div');
        revisionBar.className = 'admin-governance-revision-bar admin-roadmap-revision-bar';
        revisionBar.append(revisionField, applyRevision, deleteRevision);

        const addRoadmapButton = button(tr('governance.roadmap.add', 'Thêm thủ tục'), 'add-roadmap-node', 'plus', true);
        addRoadmapButton.setAttribute('aria-label', tr('governance.roadmap.add', 'Thêm thủ tục'));
        addRoadmapButton.title = tr('governance.roadmap.add', 'Thêm thủ tục');
        if (!renderingGroupedSection) {
            const roadmapHeader = document.createElement('header');
            roadmapHeader.className = 'admin-permission-header admin-schedule-template-header admin-roadmap-header';
            const roadmapHeaderCopy = document.createElement('div');
            roadmapHeaderCopy.className = 'admin-schedule-template-copy admin-roadmap-header-copy';

            const eyebrow = document.createElement('span');
            eyebrow.className = 'admin-eyebrow';
            eyebrow.id = 'roadmapTemplateName';
            eyebrow.textContent = tr('governance.roadmap.defaultName', 'Mẫu lộ trình mặc định');

            const revision = document.createElement('span');
            revision.className = 'admin-schedule-template-revision';
            revision.id = 'roadmapTemplateRevision';
            const currentRev = Number(state.overview?.roadmap?.revision || 0);
            revision.textContent = revisionDisplayLabel(currentRev, state.overview?.roadmap?.revisionName);

            const roadmapTitle = document.createElement('h2');
            roadmapTitle.textContent = tr('governance.roadmap.heading', 'Lộ trình tham khảo cho dự án mới');

            const roadmapDescription = document.createElement('p');
            roadmapDescription.textContent = tr('governance.roadmap.description', 'Quản lý thủ tục, toàn bộ đầu việc và biểu mẫu áp dụng cho Tổng quan dự án.');

            roadmapHeaderCopy.append(eyebrow, revision, roadmapTitle, roadmapDescription);
            const toolbar = document.createElement('div');
            toolbar.className = 'admin-schedule-template-actions admin-roadmap-toolbar';
            toolbar.setAttribute('role', 'toolbar');
            toolbar.setAttribute('aria-label', tr('governance.roadmap.title', 'Lộ trình và biểu mẫu pháp lý'));

            const reasonField = document.createElement('div');
            reasonField.className = 'auth-field admin-policy-reason admin-schedule-reason-field admin-roadmap-reason-field';
            const reasonLabel = document.createElement('label');
            reasonLabel.className = 'auth-label';
            reasonLabel.htmlFor = 'roadmapRevisionName';
            reasonLabel.textContent = tr('governance.revision.name', 'Tên Revision');
            reasonInput = input(
                state.reasons['save-roadmap'] ?? selectedRoadmapRevisionName(),
                {
                placeholder: tr('governance.revision.namePlaceholder', 'Ví dụ: Mẫu lộ trình 1'),
                maxlength: 120
            });
            reasonInput.id = 'roadmapRevisionName';
            reasonInput.dataset.governanceReason = 'save-roadmap';
            reasonInput.addEventListener('input', () => {
                state.reasons['save-roadmap'] = reasonInput.value;
                updateRevisionNameButtonState();
            });
            saveRevisionNameButton = button('', 'rename-roadmap-revision', 'check', true);
            saveRevisionNameButton.className = 'auth-button auth-button-secondary admin-revision-name-save';
            saveRevisionNameButton.dataset.revision = revisionSelect.value;
            saveRevisionNameButton.setAttribute('aria-label', tr('governance.revision.saveName', 'Lưu tên Revision'));
            saveRevisionNameButton.title = tr('governance.revision.saveName', 'Lưu tên Revision');
            updateRevisionNameButtonState();
            const revisionNameRow = document.createElement('div');
            revisionNameRow.className = 'auth-field-row admin-revision-name-row';
            revisionNameRow.append(reasonInput, saveRevisionNameButton);
            reasonField.append(reasonLabel, revisionNameRow);

            const saveRoadmapButton = button(tr('governance.saveRoadmap', 'Lưu lộ trình'), 'save-roadmap', 'floppy-disk', false);
            saveRoadmapButton.className = 'auth-button auth-button-primary admin-roadmap-save-btn';

            toolbar.append(revisionField, applyRevision, deleteRevision, addRoadmapButton, reasonField, saveRoadmapButton);
            roadmapHeader.append(roadmapHeaderCopy, toolbar);
            panel.append(roadmapHeader);
        }
        const splitLayout = document.createElement('div');
        splitLayout.className = 'admin-roadmap-split-layout';

        const stepTabs = document.createElement('aside');
        stepTabs.className = 'admin-roadmap-step-tabs';
        stepTabs.setAttribute('aria-label', tr('governance.roadmap.stepTabs', 'Các thủ tục'));
        const stepTabsHeading = document.createElement('div');
        stepTabsHeading.className = 'admin-roadmap-step-tabs-heading';
        stepTabsHeading.textContent = tr('governance.roadmap.stepTabs', 'Các thủ tục');
        stepTabs.append(stepTabsHeading);
        nodes.forEach((node, index) => {
            const row = document.createElement('div');
            row.className = 'admin-roadmap-step-tab-row';
            row.dataset.roadmapId = node.id;
            row.classList.toggle('is-active', node.id === selectedNode?.id);

            const tab = document.createElement('button');
            tab.type = 'button';
            tab.className = 'admin-roadmap-step-tab';
            tab.dataset.governanceAction = 'select-roadmap-node';
            tab.dataset.roadmapId = node.id;
            tab.setAttribute('aria-selected', String(node.id === selectedNode?.id));
            tab.classList.toggle('is-active', node.id === selectedNode?.id);
            const number = document.createElement('span');
            number.className = 'admin-roadmap-step-tab-number';
            number.textContent = String(index + 1);
            const copy = document.createElement('span');
            copy.className = 'admin-roadmap-step-tab-copy';
            
            const isEditing = state.editingRoadmapNodeId === node.id;
            if (isEditing) {
                const editWrap = document.createElement('div');
                editWrap.className = 'admin-roadmap-step-tab-title-edit-wrap';
                const editField = input(canonicalRoadmapNodeTitle(node) || '', { maxlength: 240, placeholder: tr('governance.roadmap.name', 'Tên thủ tục') });
                editField.dataset.roadmapTabTitle = 'true';
                editField.dataset.roadmapNodeId = node.id;
                editField.className = 'auth-input admin-roadmap-step-tab-title-input';
                editField.setAttribute('aria-label', tr('governance.roadmap.editTitle', 'Sửa tên thủ tục'));
                editField.addEventListener('click', e => e.stopPropagation());
                editField.addEventListener('keydown', e => {
                    if (e.key === 'Enter') {
                        e.preventDefault();
                        const commitBtn = row.querySelector('[data-governance-action="commit-roadmap-node-title"]');
                        if (commitBtn) commitBtn.click();
                    } else if (e.key === 'Escape') {
                        e.preventDefault();
                        const cancelBtn = row.querySelector('[data-governance-action="cancel-roadmap-node-title"]');
                        if (cancelBtn) cancelBtn.click();
                    }
                });
                const saveTitle = iconButton(tr('governance.save', 'Lưu'), 'commit-roadmap-node-title', 'check');
                saveTitle.dataset.roadmapId = node.id;
                const cancelTitle = iconButton(tr('governance.cancel', 'Hủy'), 'cancel-roadmap-node-title', 'xmark');
                cancelTitle.dataset.roadmapId = node.id;
                editWrap.append(editField, saveTitle, cancelTitle);
                copy.append(editWrap);
            } else {
                const title = document.createElement('strong');
                title.textContent = canonicalRoadmapNodeTitle(node) || tr('governance.roadmap.untitled', 'Chưa đặt tên thủ tục');
                copy.append(title);
            }
            tab.append(number, copy);

            const actions = document.createElement('div');
            actions.className = 'admin-roadmap-step-tab-actions';
            const summary = document.createElement('small');
            summary.className = 'admin-roadmap-step-tab-work-count';
            summary.textContent = tr('governance.roadmap.workItemCount', '{count} đầu việc', { count: roadmapWorkItemsForNode(node).length });

            const edit = iconButton(tr('governance.roadmap.editTitle', 'Sửa tên thủ tục'), 'edit-roadmap-node-title', 'pen');
            edit.dataset.roadmapId = node.id;
            const up = iconButton(tr('governance.roadmap.moveUp', 'Đưa lên'), 'move-roadmap-up', 'arrow-up');
            up.dataset.roadmapId = node.id;
            up.disabled = index === 0;
            const down = iconButton(tr('governance.roadmap.moveDown', 'Đưa xuống'), 'move-roadmap-down', 'arrow-down');
            down.dataset.roadmapId = node.id;
            down.disabled = index === nodes.length - 1;
            const remove = iconButton(tr('governance.remove', 'Xóa'), 'remove-roadmap-node', 'trash-can');
            remove.dataset.roadmapId = node.id;

            const addWorkItemLabel = tr('governance.roadmap.addWorkItem', 'Thêm đầu việc');
            const addWorkItem = button(addWorkItemLabel, 'add-roadmap-work-item', 'plus', true);
            addWorkItem.classList.add('admin-roadmap-step-tab-add');
            addWorkItem.dataset.roadmapNodeId = node.id;

            actions.append(summary, edit, up, down, remove);
            actions.append(addWorkItem);

            row.append(tab, actions);
            stepTabs.append(row);
        });

        const detailPanel = document.createElement('section');
        detailPanel.className = 'admin-roadmap-step-panel';
        detailPanel.setAttribute('aria-label', canonicalRoadmapNodeTitle(selectedNode) || tr('governance.roadmap.stepContent', 'Nội dung thủ tục'));
        const tableWrap = document.createElement('div');
        tableWrap.className = 'admin-table-wrap admin-governance-table-wrap admin-roadmap-work-items-table-wrap';
        const table = document.createElement('table');
        table.className = 'admin-table admin-roadmap-work-items-table admin-governance-table admin-roadmap-work-items';
        const header = document.createElement('thead');
        const headerRow = document.createElement('tr');
        [
            tr('governance.roadmap.workItemOrder', 'STT'),
            tr('governance.roadmap.workItemTitle', 'Tên đầu việc'),
            tr('governance.roadmap.workItemFiles', 'Biểu mẫu / Tệp'),
            tr('governance.roadmap.actions', 'Thao tác'),
        ].forEach(labelText => {
            const cell = document.createElement('th');
            cell.scope = 'col';
            cell.textContent = labelText;
            headerRow.append(cell);
        });
        header.append(headerRow);
        const body = document.createElement('tbody');
        if (selectedNode) {
            appendRoadmapWorkItemRows(body, selectedNode);
        }
        table.append(header, body);
        tableWrap.append(table);
        detailPanel.append(tableWrap);
        splitLayout.append(stepTabs, detailPanel);
        panel.append(splitLayout);

        splitLayout.addEventListener('click', event => {
            const addBtn = event.target.closest('[data-governance-action="add-roadmap-work-item"]');
            if (addBtn) {
                event.stopPropagation();
                captureDrafts();
                const nodeId = addBtn.dataset.roadmapNodeId || state.expandedRoadmapId;
                state.expandedRoadmapId = nodeId;
                const targetNode = (state.drafts.roadmap?.nodes || []).find(n => n.id === nodeId);
                if (targetNode) {
                    if (!Array.isArray(targetNode.workItems)) {
                        targetNode.workItems = roadmapWorkItemsForNode(targetNode);
                    }
                    targetNode.workItems.push({
                        id: `${nodeId}_item_${Date.now()}`,
                        key: `custom_${Date.now()}`,
                        parentId: '',
                        title: '',
                        legalBasis: '',
                        context: 'both',
                        order: targetNode.workItems.length + 1,
                        active: true,
                        assetIds: [],
                    });
                    render();
                }
                return;
            }

            const removeBtn = event.target.closest('[data-governance-action="remove-roadmap-work-item"]');
            if (removeBtn) {
                event.stopPropagation();
                captureDrafts();
                const itemId = removeBtn.dataset.roadmapWorkItemId;
                const nodeId = removeBtn.dataset.roadmapNodeId || state.expandedRoadmapId;
                const targetNode = (state.drafts.roadmap?.nodes || []).find(n => n.id === nodeId);
                if (targetNode) {
                    if (!Array.isArray(targetNode.workItems)) {
                        targetNode.workItems = roadmapWorkItemsForNode(targetNode);
                    }
                    targetNode.workItems = targetNode.workItems.filter(item => item.id !== itemId);
                    render();
                }
                return;
            }

            const tabBtn = event.target.closest('[data-governance-action="select-roadmap-node"]');
            if (tabBtn) {
                const nodeId = tabBtn.dataset.roadmapId;
                if (nodeId && nodeId !== state.expandedRoadmapId) {
                    captureDrafts();
                    state.expandedRoadmapId = nodeId;
                    render();
                }
            }
        });

        if (renderingGroupedSection) {
            appendReasonAndSave(panel, 'save-roadmap', tr('governance.saveRoadmap', 'Lưu lộ trình'));
            panel.querySelector('.admin-governance-savebar')?.classList.add('admin-roadmap-savebar');
        }
        return panel;
    }

    function appendRoadmapWorkItemRows(body, node) {
        const workItems = roadmapWorkItemsForNode(node);
        if (workItems.length === 0) {
            const row = document.createElement('tr');
            const cell = document.createElement('td');
            cell.colSpan = 4;
            cell.className = 'admin-roadmap-item-empty';
            cell.textContent = tr('governance.roadmap.noWorkItems', 'Chưa có đầu việc nào.');
            row.append(cell);
            body.append(row);
            return;
        }
        workItems.forEach((item, index) => {
            const row = document.createElement('tr');
            row.dataset.roadmapId = node.id;
            row.dataset.roadmapWorkItem = 'true';
            row.dataset.roadmapWorkItemId = item.id;
            row.dataset.roadmapWorkItemKey = item.key || '';
            row.dataset.roadmapWorkItemLegalBasis = item.legalBasis || '';
            row.dataset.roadmapWorkItemContext = item.context || 'both';
            row.dataset.roadmapWorkItemAssetIds = JSON.stringify(Array.isArray(item.assetIds) ? item.assetIds : []);
            row.className = 'admin-roadmap-work-item';
            const cells = createWorkItemCells(node, item, index);
            cells.forEach(cell => row.append(cell));
            body.append(row);
        });
    }

    function roadmapNodeStepNumber(node) {
        const match = /^CP(\d+)$/i.exec(String(node?.code || '').trim());
        return match ? Number(match[1]) : 0;
    }

    function defaultRoadmapWorkItems(node) {
        const stepNumber = roadmapNodeStepNumber(node);
        const source = window.DLEGAL_PROJECT_WORKFLOW_STEPS?.[stepNumber];
        if (!Array.isArray(source)) return [];
        return source.map((item, index) => ({
            id: `${node.id}_${item.key || `item_${index + 1}`}`,
            key: String(item.key || `item_${index + 1}`).trim(),
            parentId: '',
            title: String(item.text || '').trim(),
            legalBasis: String(item.legalRef || '').trim(),
            context: 'both',
            order: index + 1,
            active: true,
            completionRequirement: String(item.completionRequirement || '').trim(),
            templateRef: String(item.templateRef || '').trim(),
        }));
    }

    // Existing roadmap settings can contain the pre-2026 labels.  Normalize
    // only known legacy titles by stable key; intentionally customized Owner
    // titles remain untouched.
    function canonicalizeStoredRoadmapWorkItem(node, item) {
        const stepNumber = roadmapNodeStepNumber(node);
        const key = String(item?.key || '').trim();
        const source = window.DLEGAL_PROJECT_WORKFLOW_STEPS?.[stepNumber];
        const canonical = Array.isArray(source) ? source.find(entry => String(entry?.key || '') === key) : null;
        if (!canonical) return item;
        const currentTitle = String(item?.title || '').trim();
        const legacyTitles = new Set([
            'IRC (Chấp thuận chủ trương đầu tư)',
            'Hợp đồng thuê đất',
            'Hồ sơ pháp lý CĐT (IRC, ERC, Hợp đồng thuê đất)',
            'Bản vẽ thiết kế cơ sở',
            'Thuyết minh Thiết kế cơ sở',
            'Thuyết minh thiết kế đã được thẩm tra',
            'Giấy tờ đất đai / chủ trương đầu tư',
            'Hồ sơ thiết kế thi công thể hiện chi tiết PCCC',
            'Hồ sơ thiết kế kỹ thuật hoặc thiết kế bản vẽ thi công thể hiện các nội dung về PCCC',
            'Cơ sở dữ liệu GIS',
            'Thông báo khởi công gửi cơ quan thẩm quyền',
        ]);
        if (!currentTitle || legacyTitles.has(currentTitle)) {
            return { ...item, title: String(canonical.text || '').trim() };
        }
        return item;
    }

    function roadmapWorkItemsForNode(node) {
        const stored = Array.isArray(node?.workItems) ? node.workItems : [];
        return stored.length && stored.every(item => String(item?.key || '').trim())
            ? stored.map(item => canonicalizeStoredRoadmapWorkItem(node, item))
            : defaultRoadmapWorkItems(node);
    }

    function roadmapWorkItemOwnerId(nodeId, itemId) {
        return `${nodeId}::${itemId}`;
    }

    function roadmapWorkItemPending(nodeId, itemId) {
        return state.pendingFiles.roadmapWorkItems[roadmapWorkItemOwnerId(nodeId, itemId)] || null;
    }

    function createWorkItemCells(node, item, itemIndex) {
        const order = document.createElement('span');
        order.className = 'admin-roadmap-work-item-order';
        order.textContent = String(item.order || itemIndex + 1);

        const title = document.createElement('textarea');
        title.className = 'auth-input auth-textarea admin-roadmap-work-item-title';
        title.dataset.roadmapWorkItemField = 'title';
        title.value = item.title || '';
        title.rows = 2;
        title.maxLength = 500;
        title.placeholder = tr('governance.roadmap.workItemTitle', 'Tên đầu việc');

        const fileCell = document.createElement('div');
        fileCell.className = 'admin-roadmap-work-item-files';
        const existing = Array.isArray(item.assetIds) ? item.assetIds : [];
        const pending = roadmapWorkItemPending(node.id, item.id);
        if (pending?.files?.length) {
            const isReplacement = pending.mode === 'replace';
            const pendingLabel = document.createElement('span');
            pendingLabel.className = 'admin-roadmap-work-item-file-state is-pending';
            pendingLabel.textContent = isReplacement
                ? tr('governance.roadmap.workItemFileReplacement', 'Tệp thay thế: {count} (chưa áp dụng)', { count: pending.files.length })
                : tr('governance.roadmap.workItemFileNew', 'Tệp mới: {count} (chưa áp dụng)', { count: pending.files.length });
            const apply = button(
                tr(
                    isReplacement ? 'governance.roadmap.workItemFileApplyReplacement' : 'governance.roadmap.workItemFileApply',
                    isReplacement ? 'Áp dụng' : 'Áp dụng'
                ),
                'upload-roadmap-work-item-files',
                'upload',
                false
            );
            apply.dataset.roadmapWorkItemId = item.id;
            apply.dataset.roadmapNodeId = node.id;
            apply.dataset.roadmapFileMode = pending.mode;
            const clear = button(tr('governance.roadmap.workItemFileClear', 'Bỏ tệp'), 'clear-roadmap-work-item-files', 'xmark', true);
            clear.dataset.roadmapWorkItemId = item.id;
            clear.dataset.roadmapNodeId = node.id;
            fileCell.append(pendingLabel, apply, clear);
        } else {
            if (existing.length) {
                const currentLabel = document.createElement('span');
                currentLabel.className = 'admin-roadmap-work-item-file-state';
                currentLabel.textContent = tr('governance.roadmap.workItemFileApplied', 'Đang áp dụng: {count} tệp', { count: existing.length });
                fileCell.append(currentLabel, resourceList(existing, 'template', roadmapWorkItemOwnerId(node.id, item.id)));
            } else {
                const emptyLabel = document.createElement('span');
                emptyLabel.className = 'admin-roadmap-work-item-file-state is-empty';
                emptyLabel.textContent = tr('governance.roadmap.workItemFileNone', 'Chưa có biểu mẫu');
                fileCell.append(emptyLabel);
            }
            const addFile = button(tr('governance.roadmap.workItemFileAdd', 'Thêm tệp'), 'pick-roadmap-work-item-file', 'plus', true);
            addFile.dataset.roadmapWorkItemId = item.id;
            addFile.dataset.roadmapNodeId = node.id;
            addFile.dataset.roadmapFileMode = 'add';
            const replaceFile = button(tr('governance.roadmap.workItemFileReplace', 'Thay tệp'), 'pick-roadmap-work-item-file', 'rotate', true);
            replaceFile.dataset.roadmapWorkItemId = item.id;
            replaceFile.dataset.roadmapNodeId = node.id;
            replaceFile.dataset.roadmapFileMode = 'replace';
            fileCell.append(addFile, replaceFile);
        }

        const actionsCell = document.createElement('div');
        actionsCell.className = 'admin-roadmap-work-item-actions-cell';

        const active = document.createElement('input');
        active.type = 'checkbox';
        active.className = 'admin-governance-switch-input';
        active.checked = item.active !== false;
        active.dataset.roadmapWorkItemField = 'active';
        active.setAttribute('aria-label', tr('governance.roadmap.workItemActive', 'Đầu việc đang áp dụng'));
        const activeLabel = document.createElement('label');
        activeLabel.className = 'admin-governance-toggle admin-governance-switch admin-roadmap-work-item-switch';
        activeLabel.setAttribute('role', 'switch');
        const activeTrack = document.createElement('span');
        activeTrack.className = 'admin-governance-switch-track';
        activeLabel.append(active, activeTrack);

        const remove = iconButton(tr('governance.remove', 'Xóa'), 'remove-roadmap-work-item', 'trash-can');
        remove.dataset.roadmapWorkItemId = item.id;
        remove.dataset.roadmapNodeId = node.id;

        actionsCell.append(activeLabel, remove);

        return [
            { content: order, label: tr('governance.roadmap.workItemOrder', 'STT đầu việc'), className: 'admin-roadmap-work-item-order-cell' },
            { content: title, label: tr('governance.roadmap.workItemTitle', 'Tên đầu việc'), className: 'admin-roadmap-work-item-title-cell' },
            { content: fileCell, label: tr('governance.roadmap.workItemFiles', 'Biểu mẫu / Tệp'), className: 'admin-roadmap-work-item-files-cell' },
            { content: actionsCell, label: tr('governance.roadmap.actions', 'Thao tác'), className: 'admin-roadmap-work-item-actions-td' },
        ].map(def => {
            const td = document.createElement('td');
            td.className = def.className;
            td.dataset.label = def.label;
            td.append(def.content);
            return td;
        });
    }

    function commaList(value) {
        return Array.isArray(value) ? value.join(', ') : '';
    }

    function parseCommaList(value) {
        return [...new Set(String(value || '').split(',').map(item => item.trim()).filter(Boolean))];
    }

    function infoTooltip(text) {
        const icon = document.createElement('i');
        icon.className = 'fa-solid fa-circle-info admin-governance-info-tooltip';
        icon.title = text;
        icon.setAttribute('aria-label', text);
        return icon;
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

        const templatesHeader = document.createElement('div');
        templatesHeader.className = 'admin-governance-templates-head';
        templatesHeader.style.cssText = 'margin-top: 6px; margin-bottom: 4px; font-size: 11.5px; font-weight: 700; color: var(--auth-ink);';
        templatesHeader.textContent = tr('governance.notifications.customizeTemplates', 'Mẫu nội dung thông báo');
        panel.append(templatesHeader);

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
            const body = input(template.body, { textarea: true, rows: 2, maxlength: 4000 });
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
        const grid = document.createElement('div');
        grid.className = 'admin-governance-form-grid-3';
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
        const prompt = input(data.systemPrompt || '', { maxlength: 1000, placeholder: tr('governance.ai.promptPlaceholder', 'Chỉ dẫn bổ sung cho trợ lý AI') });
        prompt.id = 'governanceAiPrompt';
        grid.append(
            label(tr('governance.ai.style', 'Phong cách trả lời'), style),
            label(tr('governance.ai.model', 'Mô hình AI'), model),
            label(tr('governance.ai.prompt', 'Chỉ dẫn hệ thống bổ sung'), prompt),
        );
        panel.append(grid);
        const rag = document.createElement('section');
        rag.className = 'admin-governance-rag';
        const heading = document.createElement('div');
        heading.className = 'admin-governance-rag-head';
        heading.style.cssText = 'font-weight: 700; color: var(--auth-ink);';
        heading.textContent = tr('governance.ai.knowledge', 'Tài liệu tri thức nội bộ');
        const resources = Array.isArray(data.ragResources) ? data.ragResources : [];
        rag.append(heading, resourceList(resources, 'rag'));
        panel.append(rag);

        const combinedBar = document.createElement('div');
        combinedBar.className = 'admin-governance-savebar admin-governance-combined-bar';
        combinedBar.style.cssText = 'display: flex; align-items: center; gap: 8px; margin-top: 4px;';

        const picker = filePicker('governanceRagFiles', '.txt,.docx,.xlsx', 'rag');
        picker.style.cssText = 'flex: 1.2; min-width: 0; margin: 0;';

        const reason = input('', { maxlength: 500, placeholder: tr('governance.reasonPlaceholder', 'Lý do cập nhật (tối thiểu 5 ký tự)') });
        reason.dataset.governanceReason = 'save-ai';
        reason.style.cssText = 'flex: 1; min-width: 0; height: 32px;';

        const saveBtn = button(tr('governance.saveAi', 'Lưu cấu hình AI'), 'save-ai', 'floppy-disk');

        combinedBar.append(picker, reason, saveBtn);
        panel.append(combinedBar);
        return panel;
    }

    function memberOptions() {
        return [{ value: '', label: tr('governance.member.none', 'Chưa chọn') }, ...state.members.map(member => ({
            value: member.uid,
            label: `${member.displayName || member.email} (${member.email})`,
        }))];
    }

    function renderProjectAccess() {
        const panel = document.createElement('section');
        panel.className = 'admin-governance-view';
        panel.append(sectionHeader(
            tr('governance.access.title', 'Truy cập theo dự án'),
            tr('governance.access.description', 'Gán vai trò trong đúng dự án; quyền workspace hiện hữu luôn được giữ nguyên. Chủ sở hữu và Quản trị viên chỉ được cấp ở workspace.')
        ));
        const projects = Array.isArray(state.overview.projects) ? state.overview.projects : [];
        const draft = state.drafts.access || {};
        const form = formGrid();
        const project = select([{ value: '', label: tr('governance.access.chooseProject', 'Chọn dự án') }, ...projects.map(item => ({ value: item.id, label: [item.code, item.name].filter(Boolean).join(' - ') || item.id }))], draft.projectId || ''); project.id = 'governanceAccessProject';
        const user = select(memberOptions(), draft.uid || ''); user.id = 'governanceAccessMember';
        const role = select([
            { value: 'viewer', label: tr('governance.access.projectViewer', 'Theo dõi') },
            { value: 'editor', label: tr('governance.access.projectEditor', 'Chuyên viên') },
            { value: 'moderator', label: tr('governance.access.projectModerator', 'Điều phối') },
        ], draft.role || 'editor'); role.id = 'governanceAccessRole';
        form.className = 'admin-governance-access-grid';
        form.append(label(tr('governance.access.project', 'Dự án'), project), label(tr('governance.access.member', 'Thành viên'), user), label(tr('governance.access.role', 'Quyền vai trò'), role), button(tr('governance.access.save', 'Cấp quyền'), 'save-project-access', 'user-plus', true));
        panel.append(form);
        const list = document.createElement('div');
        list.className = 'admin-governance-list';
        if (!(state.overview.projectAccess || []).length) list.append(emptyState(tr('governance.access.empty', 'Chưa có quyền riêng theo dự án.'), 'user-shield'));
        (Array.isArray(state.overview.projectAccess) ? state.overview.projectAccess : []).forEach(grant => {
            const row = document.createElement('article'); row.className = 'admin-governance-list-row';
            const copy = document.createElement('div');
            const member = state.members.find(item => item.uid === grant.uid);
            const projectData = projects.find(item => item.id === grant.projectId);
            const title = document.createElement('strong'); title.textContent = `${[projectData?.code, projectData?.name].filter(Boolean).join(' - ') || grant.projectId} · ${member?.displayName || grant.uid}`;
            const roleLabels = {
                moderator: tr('governance.access.projectModerator', 'Điều phối'),
                editor: tr('governance.access.projectEditor', 'Chuyên viên'),
                viewer: tr('governance.access.projectViewer', 'Theo dõi'),
            };
            const meta = document.createElement('span'); meta.textContent = roleLabels[grant.role] || roleLabels.viewer;
            copy.append(title, meta);
            const remove = dangerButton(tr('governance.remove', 'Xóa'), 'remove-project-access', 'trash-can');
            remove.dataset.projectId = grant.projectId; remove.dataset.memberUid = grant.uid; remove.dataset.revision = String(grant.revision || 0);
            row.append(copy, remove); list.append(row);
        });
        panel.append(list);
        return panel;
    }

    function renderAudit() {
        const panel = document.createElement('section'); panel.className = 'admin-governance-view';
        if (!renderingGroupedSection) {
            panel.append(sectionHeader(
                tr('governance.audit.title', 'Nhật ký hệ thống'),
                tr('governance.audit.description', 'Lịch sử thao tác ghi nhận người thực hiện, thời điểm và thông tin truy vết.'),
                [button(state.auditEvents ? tr('governance.refresh', 'Làm mới') : tr('governance.audit.load', 'Tải nhật ký'), 'load-audit', 'rotate', true)]
            ));
        }
        const target = document.createElement('div'); target.id = 'governanceAuditList'; target.className = 'admin-governance-audit-list';
        const events = Array.isArray(state.auditEvents) ? state.auditEvents : [];
        if (!state.auditEvents) target.append(emptyState(tr('governance.audit.idle', 'Chọn Tải nhật ký để xem các thao tác gần đây.'), 'clock-rotate-left'));
        else if (!events.length) target.append(emptyState(tr('governance.audit.empty', 'Chưa có dữ liệu nhật ký.'), 'clock-rotate-left'));
        events.forEach(event => {
            const row = document.createElement('article'); row.className = 'admin-governance-audit-row';
            const copy = document.createElement('div');
            const title = document.createElement('strong'); title.textContent = event.action;
            const meta = document.createElement('span'); meta.textContent = [event.actorEmail || event.actorUid, formatAuditDateTime(event.createdAt)].filter(Boolean).join(' · ');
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
        if (state.roadmapOnlyTarget && state.overview && !state.loading) {
            target.append(renderRoadmap());
            return;
        }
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
        const title = document.createElement('h1'); title.textContent = tr('governance.workspace.title', 'Cấu hình vận hành');
        const description = document.createElement('p'); description.textContent = tr('governance.workspace.description', 'Tất cả cấu hình quản trị được hiển thị trong một lưới phẳng đồng bộ và chuyên nghiệp.');
        copy.append(title, description);
        const controls = document.createElement('div'); controls.className = 'admin-governance-workspace-actions';
        const saveAllBtn = button(tr('governance.saveAll', 'Lưu tất cả'), 'save-all', 'floppy-disk');
        saveAllBtn.classList.remove('auth-button-secondary');
        saveAllBtn.classList.add('auth-button-primary');
        controls.append(saveAllBtn);
        header.append(copy, controls);
        const status = document.createElement('p'); status.dataset.governanceStatus = ''; status.className = 'admin-governance-status'; status.hidden = true;
        if (state.status?.message) {
            status.textContent = state.status.message;
            status.dataset.variant = state.status.variant;
            status.hidden = false;
        }
        const groups = document.createElement('div'); groups.className = 'admin-governance-section-list is-columns-2';

        // 1. LEFT CARD: PROJECT ACCESS + AI KNOWLEDGE
        if (allowed('projectAccess') || allowed('ai')) {
            const group = document.createElement('section');
            group.className = 'admin-governance-section';
            group.dataset.governanceCard = 'leftAccessAi';

            const leftBody = document.createElement('div');
            leftBody.className = 'admin-governance-merged-view';

            if (allowed('projectAccess')) {
                const subBlock3 = document.createElement('div'); subBlock3.className = 'admin-governance-sub-block admin-governance-sub-block-project-access';
                const subHead3 = document.createElement('div'); subHead3.className = 'admin-governance-sub-head';
                const icon3 = document.createElement('i'); icon3.className = 'fa-solid fa-user-shield';
                const textWrap3 = document.createElement('div');
                const t3 = document.createElement('div'); t3.className = 'admin-governance-sub-title'; t3.textContent = tr('governance.access.title', 'Truy cập theo dự án');
                const d3 = document.createElement('div'); d3.className = 'admin-governance-sub-desc'; d3.textContent = tr('governance.access.description', 'Gán vai trò trong đúng dự án; quyền workspace hiện hữu luôn được giữ nguyên. Chủ sở hữu và Quản trị viên chỉ được cấp ở workspace.');
                textWrap3.append(t3, d3); subHead3.append(icon3, textWrap3);
                renderingGroupedSection = true;
                let content3; try { content3 = renderProjectAccess(); } finally { renderingGroupedSection = false; }
                subBlock3.append(subHead3, content3); leftBody.append(subBlock3);
            }

            if (allowed('ai')) {
                const subBlock4 = document.createElement('div'); subBlock4.className = 'admin-governance-sub-block admin-governance-sub-block-ai';
                const subHead4 = document.createElement('div'); subHead4.className = 'admin-governance-sub-head';
                const icon4 = document.createElement('i'); icon4.className = 'fa-solid fa-wand-magic-sparkles';
                const textWrap4 = document.createElement('div');
                const t4 = document.createElement('div'); t4.className = 'admin-governance-sub-title'; t4.textContent = tr('governance.ai.title', 'Cấu hình AI và tri thức nội bộ');
                const d4 = document.createElement('div'); d4.className = 'admin-governance-sub-desc'; d4.textContent = tr('governance.ai.description', 'Chọn mô hình, phong cách trả lời và tài liệu ngữ cảnh.');
                textWrap4.append(t4, d4); subHead4.append(icon4, textWrap4);
                renderingGroupedSection = true;
                let content4; try { content4 = renderAi(); } finally { renderingGroupedSection = false; }
                subBlock4.append(subHead4, content4); leftBody.append(subBlock4);
            }

            group.append(leftBody);
            groups.append(group);
        }

        // 2. RIGHT CARD: DEADLINE NOTIFICATIONS
        if (allowed('notifications')) {
            const group = document.createElement('section');
            group.className = 'admin-governance-section';
            group.dataset.governanceCard = 'rightNotifications';

            const mergedBody = document.createElement('div');
            mergedBody.className = 'admin-governance-merged-view';

            if (allowed('notifications')) {
                const subBlock1 = document.createElement('div'); subBlock1.className = 'admin-governance-sub-block';
                const subHead1 = document.createElement('div'); subHead1.className = 'admin-governance-sub-head';
                const icon1 = document.createElement('i'); icon1.className = 'fa-solid fa-bell';
                const textWrap1 = document.createElement('div');
                const t1 = document.createElement('div'); t1.className = 'admin-governance-sub-title';
                t1.append(
                    document.createTextNode(tr('governance.notifications.title', 'Cảnh báo thời hạn') + ' '),
                    infoTooltip(tr(
                        'governance.notifications.automaticRecipients',
                        'Người phụ trách của đầu việc sẽ tự nhận cảnh báo trước hạn và quá hạn. Đầu việc chưa phân công sẽ không gửi cảnh báo.'
                    ))
                );
                const d1 = document.createElement('div'); d1.className = 'admin-governance-sub-desc'; d1.textContent = tr('governance.notifications.description', 'Thiết lập mốc nhắc việc và cảnh báo cho người phụ trách.');
                textWrap1.append(t1, d1); subHead1.append(icon1, textWrap1);
                renderingGroupedSection = true;
                let content1; try { content1 = renderNotifications(); } finally { renderingGroupedSection = false; }
                subBlock1.append(subHead1, content1); mergedBody.append(subBlock1);
            }

            group.append(mergedBody);
            groups.append(group);
        }

        // 3. BOTTOM CARD: AUDIT LOG (FULL WIDTH 2 COLUMNS)
        if (allowed('audit')) {
            const group = document.createElement('section');
            group.className = 'admin-governance-section admin-governance-field-wide';
            group.dataset.governanceCard = 'audit';

            const headline = document.createElement('header'); headline.className = 'admin-governance-section-headline';
            const glyph = document.createElement('i'); glyph.className = 'fa-solid fa-clipboard-list'; glyph.setAttribute('aria-hidden', 'true');
            const sectionCopy = document.createElement('div'); sectionCopy.className = 'admin-governance-section-copy';
            const sectionTitle = document.createElement('strong'); sectionTitle.textContent = tr('governance.audit.title', 'Nhật ký hệ thống');
            const sectionDescription = document.createElement('span'); sectionDescription.textContent = tr('governance.audit.description', 'Theo dõi thao tác và thông tin truy vết toàn hệ thống.');
            sectionCopy.append(sectionTitle, sectionDescription);
            const refreshAuditBtn = button(state.auditEvents ? tr('governance.refresh', 'Làm mới') : tr('governance.audit.load', 'Tải nhật ký'), 'load-audit', 'rotate', true);
            headline.append(glyph, sectionCopy, refreshAuditBtn);

            renderingGroupedSection = true;
            let content; try { content = renderAudit(); } finally { renderingGroupedSection = false; }
            group.append(headline, content);
            groups.append(group);
        }

        shell.append(header, status, groups); target.append(shell);
    }

    function collectRoadmapNodes() {
        const renderedRoadmapNodes = Array.from(root().querySelectorAll('.admin-roadmap-step-tab-row'));
        if (renderedRoadmapNodes.length) {
            const currentSelectedNodeId = state.expandedRoadmapId;
            const tableItemRows = Array.from(root().querySelectorAll('tr[data-roadmap-work-item="true"]'));
            const selectedNode = (state.drafts.roadmap?.nodes || []).find(node => node.id === currentSelectedNodeId);
            const originalWorkItems = roadmapWorkItemsForNode(selectedNode);
            const selectedNodeWorkItems = tableItemRows.map((item, itemIndex) => {
                const itemId = item.dataset.roadmapWorkItemId || `${currentSelectedNodeId}_item_${itemIndex + 1}`;
                const originalItem = originalWorkItems.find(candidate => candidate.id === itemId) || {};
                return {
                    id: itemId,
                    key: item.dataset.roadmapWorkItemKey || originalItem.key || `custom_${itemIndex + 1}`,
                    parentId: originalItem.parentId || '',
                    title: item.querySelector('[data-roadmap-work-item-field="title"]')?.value || '',
                    legalBasis: item.querySelector('[data-roadmap-work-item-field="legalBasis"]')?.value || item.dataset.roadmapWorkItemLegalBasis || '',
                    completionRequirement: originalItem.completionRequirement || '',
                    templateRef: originalItem.templateRef || '',
                    context: item.dataset.roadmapWorkItemContext || item.querySelector('[data-roadmap-work-item-field="context"]')?.value || 'both',
                    assetIds: (() => { try { return JSON.parse(item.dataset.roadmapWorkItemAssetIds || '[]'); } catch (_) { return []; } })(),
                    order: itemIndex + 1,
                    active: item.querySelector('[data-roadmap-work-item-field="active"]')?.checked !== false,
                };
            });

            return (state.drafts.roadmap?.nodes || []).map((node, index) => {
                const tabRow = root().querySelector(`.admin-roadmap-step-tab-row[data-roadmap-id="${node.id}"]`);
                const editField = tabRow?.querySelector('[data-roadmap-tab-title="true"]');
                const title = editField ? editField.value : node.title;
                const workItems = node.id === currentSelectedNodeId
                    ? selectedNodeWorkItems
                    : roadmapWorkItemsForNode(node).map((item, itemIndex) => ({ ...item, order: itemIndex + 1 }));

                return {
                    ...node,
                    id: node.id || `roadmap_${Date.now()}_${index}`,
                    code: node.code || '',
                    parentId: node.parentId || '',
                    title: title || '',
                    description: node.description ?? '',
                    legalBasis: node.legalBasis ?? '',
                    workItems,
                    order: index + 1,
                    active: node.active !== false,
                };
            });
        }
        return (state.drafts.roadmap?.nodes || []).map((node, index) => ({
            ...node,
            order: index + 1,
        }));
    }

    function captureDrafts() {
        const target = root();
        if (!target || !state.overview) return;
        target.querySelectorAll('[data-governance-reason]').forEach(element => {
            const action = element.dataset.governanceReason;
            if (action === 'save-roadmap') {
                const selectedName = String(roadmapRevisionItem(state.selectedRoadmapRevision)?.revisionName || '').trim();
                const enteredName = String(element.value || '').trim();
                if (enteredName === selectedName) delete state.reasons[action];
                else state.reasons[action] = element.value;
                return;
            }
            state.reasons[action] = element.value;
        });
        if (target.querySelector('.admin-roadmap-step-tab-row') || target.querySelector('[data-roadmap-work-item="true"]')) {
            state.drafts.roadmap.nodes = collectRoadmapNodes();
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
        const revisionName = reasonFor('save-roadmap');
        if (revisionName.length > 120) return setStatus(tr('governance.revision.nameInvalid', 'Tên Revision không được vượt quá 120 ký tự.'), 'error');
        captureDrafts();
        const result = await client().call('saveRoadmap', {
            nodes: collectRoadmapNodes(),
            expectedRevision: state.overview.roadmap.revision || 0,
            reason: roadmapRevisionReason(revisionName),
            revisionName,
        });
        state.overview.roadmap = result; state.drafts.roadmap = clone(result); delete state.reasons['save-roadmap'];
        state.selectedRoadmapRevision = Number(result.revision || 0);
        state.roadmapRevisions = await client().call('listRoadmapRevisions', {});
        showToast(tr('governance.saved', 'Đã lưu thay đổi.')); render();
    }

    async function applyRoadmapRevision(revisionNumber) {
        const revisionValue = Number(revisionNumber);
        if (!Number.isInteger(revisionValue) || revisionValue < 1) return;
        const historical = await client().call('getRoadmapRevision', { revision: revisionValue });
        const reason = `Áp dụng lại revision lộ trình ${revisionValue}.`;
        const result = await client().call('saveRoadmap', {
            nodes: historical.nodes,
            expectedRevision: Number(state.overview.roadmap.revision || 0),
            reason,
            revisionName: String(historical.revisionName || ''),
        });
        state.overview.roadmap = result;
        state.drafts.roadmap = clone(result);
        state.selectedRoadmapRevision = Number(result.revision || 0);
        state.roadmapRevisions = await client().call('listRoadmapRevisions', {});
        showToast(tr('governance.revision.applied', 'Đã áp dụng revision mới cho cấu hình hiện hành.'));
        render();
    }

    async function renameRoadmapRevision(revisionNumber) {
        const revisionValue = Number(revisionNumber);
        if (!Number.isInteger(revisionValue) || revisionValue < 1) return;
        const revisionName = reasonFor('save-roadmap');
        if (revisionName.length > 120) return setStatus(tr('governance.revision.nameInvalid', 'Tên Revision không được vượt quá 120 ký tự.'), 'error');
        await client().call('renameRoadmapRevision', { revision: revisionValue, revisionName });
        state.roadmapRevisions = await client().call('listRoadmapRevisions', {});
        if (revisionValue === Number(state.overview?.roadmap?.revision || 0)) {
            state.overview.roadmap.revisionName = revisionName;
            state.drafts.roadmap.revisionName = revisionName;
        }
        state.reasons['save-roadmap'] = revisionName;
        state.selectedRoadmapRevision = revisionValue;
        showToast(tr('governance.revision.nameSaved', 'Đã lưu tên Revision.'));
        render();
    }

    async function deleteRoadmapRevision(revisionNumber) {
        const revisionValue = Number(revisionNumber);
        if (!Number.isInteger(revisionValue) || revisionValue < 1) return;
        if (!window.confirm(tr('governance.revision.deleteConfirm', 'Xóa revision cũ này? Dữ liệu dự án đã tạo không bị ảnh hưởng.'))) return;
        await client().call('deleteRoadmapRevision', { revision: revisionValue });
        state.roadmapRevisions = await client().call('listRoadmapRevisions', {});
        state.selectedRoadmapRevision = Number(state.overview?.roadmap?.revision || 0);
        delete state.reasons['save-roadmap'];
        showToast(tr('governance.revision.deleted', 'Đã xóa revision cũ.'));
        render();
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

    async function saveAll() {
        captureDrafts();
        let savedCount = 0;
        const roadmapNodesChanged = roadmapNodesFingerprint(state.drafts.roadmap?.nodes)
            !== roadmapNodesFingerprint(state.overview?.roadmap?.nodes);
        const roadmapNameChanged = Object.prototype.hasOwnProperty.call(state.reasons, 'save-roadmap');
        if (roadmapNodesChanged) {
            const revisionName = String(state.reasons['save-roadmap'] ?? state.overview?.roadmap?.revisionName ?? '').trim();
            await client().call('saveRoadmap', {
                nodes: collectRoadmapNodes(), expectedRevision: state.overview.roadmap.revision || 0,
                reason: roadmapRevisionReason(revisionName), revisionName,
            });
            delete state.reasons['save-roadmap'];
            savedCount++;
        } else if (roadmapNameChanged) {
            const selectedRevision = Number(state.selectedRoadmapRevision || state.overview?.roadmap?.revision || 0);
            const revisionName = String(state.reasons['save-roadmap'] || '').trim();
            if (selectedRevision > 0) {
                await client().call('renameRoadmapRevision', { revision: selectedRevision, revisionName });
                if (selectedRevision === Number(state.overview?.roadmap?.revision || 0)) {
                    state.overview.roadmap.revisionName = revisionName;
                    state.drafts.roadmap.revisionName = revisionName;
                }
                savedCount++;
            }
            delete state.reasons['save-roadmap'];
        }
        if (state.reasons['save-notifications'] && state.reasons['save-notifications'].length >= 5) {
            const value = { reminderDays: state.drafts.notifications.reminderDays, escalationDays: state.drafts.notifications.escalationDays, templates: state.drafts.notifications.templates };
            await client().call('saveGovernanceSetting', { scope: 'notifications', value, expectedRevision: state.overview.notifications.revision || 0, reason: state.reasons['save-notifications'] });
            state.reasons['save-notifications'] = '';
            savedCount++;
        }
        if (state.reasons['save-ai'] && state.reasons['save-ai'].length >= 5) {
            const value = { style: state.drafts.ai.style || 'professional', model: state.drafts.ai.model || '', systemPrompt: state.drafts.ai.systemPrompt || '', ragResources: state.drafts.ai.ragResources || [] };
            await client().call('saveGovernanceSetting', { scope: 'ai', value, expectedRevision: state.overview.ai.revision || 0, reason: state.reasons['save-ai'] });
            state.reasons['save-ai'] = '';
            savedCount++;
        }
        await loadOverview({ preserveDrafts: true });
        showToast(savedCount > 0 ? tr('governance.saveAllSuccess', 'Đã lưu toàn bộ cấu hình!') : tr('governance.saveAllNotice', 'Vui lòng nhập lý do cập nhật cho phần cần lưu.'));
    }

    async function uploadAssets(kind) {
        const reasonAction = 'save-ai';
        const reason = reasonFor(reasonAction);
        if (reason.length < 5) return setStatus(tr('governance.upload.reason', 'Nhập lý do cập nhật trước khi tải và áp dụng tệp.'), 'error');
        captureDrafts();
        const files = Array.from(state.pendingFiles[kind] || []);
        if (!files.length) throw new Error(tr('governance.upload.select', 'Vui lòng chọn ít nhất một tệp.'));
        const uploaded = [];
        for (const file of files) {
            if (!Number.isSafeInteger(file.size) || file.size < 1 || file.size > 50 * 1024 * 1024) throw new Error(tr('governance.upload.size', 'Mỗi tệp phải có dung lượng từ 1 B đến 50 MB.'));
            if (!RAG_CONTENT_TYPES.has(contentTypeForFile(file))) throw new Error(tr('governance.upload.ragUnsupported', 'Nguồn AI chỉ hỗ trợ TXT, DOCX và XLSX.'));
            const result = await uploadGovernanceResource({
                title: file.name.replace(/\.[^.]+$/, '') || file.name,
                type: 'Tri thức AI',
                source: 'AI Governance',
                stage: '',
                group: 'AI knowledge', file,
            });
            uploaded.push(result);
        }
        state.overview.resources = [...(state.overview.resources || []), ...uploaded];
        state.drafts.ai.ragResources = [...new Set([...(state.drafts.ai.ragResources || []), ...uploaded.map(item => item.id)])];
        const value = { style: state.drafts.ai.style || 'professional', model: state.drafts.ai.model || '', systemPrompt: state.drafts.ai.systemPrompt || '', ragResources: state.drafts.ai.ragResources };
        state.overview.ai = await client().call('saveGovernanceSetting', { scope: 'ai', value, expectedRevision: state.overview.ai.revision || 0, reason });
        state.drafts.ai = clone(state.overview.ai);
        state.pendingFiles[kind] = []; state.reasons[reasonAction] = '';
        showToast(tr('governance.upload.success', 'Đã tải và áp dụng tài liệu.')); render();
    }

    async function uploadRoadmapWorkItemFiles(nodeId, workItemId, mode) {
        const revisionName = reasonFor('save-roadmap');
        captureDrafts();
        const ownerId = roadmapWorkItemOwnerId(nodeId, workItemId);
        const pending = state.pendingFiles.roadmapWorkItems[ownerId];
        const files = Array.from(pending?.files || []);
        if (!files.length) throw new Error(tr('governance.upload.select', 'Vui lòng chọn ít nhất một tệp.'));
        const node = state.drafts.roadmap.nodes.find(item => item.id === nodeId);
        const workItem = node?.workItems?.find(item => item.id === workItemId);
        if (!node || !workItem) throw new Error(tr('governance.roadmap.workItemMissing', 'Không tìm thấy đầu việc cần cập nhật.'));
        const uploaded = [];
        for (const file of files) {
            if (!Number.isSafeInteger(file.size) || file.size < 1 || file.size > 50 * 1024 * 1024) throw new Error(tr('governance.upload.size', 'Mỗi tệp phải có dung lượng từ 1 B đến 50 MB.'));
            uploaded.push(await uploadGovernanceResource({
                file,
                title: file.name.replace(/\.[^.]+$/, '') || file.name,
                type: 'Biểu mẫu đầu việc',
                source: 'Governance',
                stage: `${node.code}:${workItem.key}`,
                group: 'ADCP work-item template asset',
            }));
        }
        state.overview.resources = [...(state.overview.resources || []), ...uploaded];
        const uploadedIds = uploaded.map(item => item.id);
        workItem.assetIds = mode === 'replace'
            ? uploadedIds
            : [...new Set([...(workItem.assetIds || []), ...uploadedIds])];
        state.overview.roadmap = await client().call('saveRoadmap', {
            nodes: state.drafts.roadmap.nodes,
            expectedRevision: state.overview.roadmap.revision || 0,
            reason: roadmapRevisionReason(revisionName),
            revisionName,
        });
        state.drafts.roadmap = clone(state.overview.roadmap);
        delete state.pendingFiles.roadmapWorkItems[ownerId];
        delete state.reasons['save-roadmap'];
        showToast(tr('governance.upload.success', 'Đã tải và áp dụng tài liệu.'));
        render();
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
            if (action === 'edit-roadmap-node-title') {
                captureDrafts();
                const nodeId = element.dataset.roadmapId || element.closest('[data-roadmap-id]')?.dataset.roadmapId;
                state.editingRoadmapNodeId = nodeId;
                render();
                setTimeout(() => {
                    const inputEl = root().querySelector(`input[data-roadmap-tab-title="true"][data-roadmap-node-id="${nodeId}"]`);
                    if (inputEl) {
                        inputEl.focus();
                        inputEl.select();
                    }
                }, 50);
                return;
            }
            if (action === 'commit-roadmap-node-title') {
                const nodeId = element.dataset.roadmapId || element.closest('[data-roadmap-id]')?.dataset.roadmapId;
                const inputEl = root().querySelector(`input[data-roadmap-tab-title="true"][data-roadmap-node-id="${nodeId}"]`);
                const targetNode = (state.drafts.roadmap?.nodes || []).find(n => n.id === nodeId);
                if (targetNode && inputEl) {
                    const newTitle = inputEl.value.trim();
                    if (newTitle) {
                        targetNode.title = newTitle;
                    }
                }
                state.editingRoadmapNodeId = null;
                render();
                return;
            }
            if (action === 'cancel-roadmap-node-title') {
                state.editingRoadmapNodeId = null;
                render();
                return;
            }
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
            if (action === 'clear-rag-files') { captureDrafts(); state.pendingFiles.rag = []; render(); return; }
            if (action === 'unlink-resource') {
                captureDrafts();
                const resourceId = element.dataset.resourceId;
                if (element.dataset.resourceKind === 'rag') state.drafts.ai.ragResources = (state.drafts.ai.ragResources || []).filter(id => id !== resourceId);
                else {
                    const ownerId = String(element.dataset.ownerId || '');
                    const [nodeId, workItemId] = ownerId.split('::');
                    const node = state.drafts.roadmap.nodes.find(item => item.id === nodeId);
                    const workItem = node?.workItems?.find(item => item.id === workItemId);
                    if (workItem) workItem.assetIds = (workItem.assetIds || []).filter(id => id !== resourceId);
                    else if (node) node.assetIds = (node.assetIds || []).filter(id => id !== resourceId);
                }
                render(); return;
            }
            if (action === 'pick-roadmap-work-item-file') {
                const nodeId = element.dataset.roadmapNodeId || '';
                const workItemId = element.dataset.roadmapWorkItemId || '';
                const ownerId = roadmapWorkItemOwnerId(nodeId, workItemId);
                const mode = element.dataset.roadmapFileMode === 'replace' ? 'replace' : 'add';
                const picker = document.createElement('input');
                picker.type = 'file';
                picker.multiple = true;
                picker.accept = '.pdf,.doc,.docx,.xls,.xlsx';
                picker.className = 'sr-only';
                picker.addEventListener('change', () => {
                    const selectedFiles = Array.from(picker.files || []);
                    picker.remove();
                    if (!selectedFiles.length) return;
                    state.pendingFiles.roadmapWorkItems[ownerId] = { mode, files: selectedFiles };
                    render();
                }, { once: true });
                document.body.append(picker);
                picker.click();
                return;
            }
            if (action === 'clear-roadmap-work-item-files') {
                const ownerId = roadmapWorkItemOwnerId(element.dataset.roadmapNodeId || '', element.dataset.roadmapWorkItemId || '');
                delete state.pendingFiles.roadmapWorkItems[ownerId];
                render(); return;
            }
            if (action === 'download-resource') {
                const result = await client().call('getSharedResourceDownloadUrl', { resourceId: element.dataset.resourceId, fileId: element.dataset.fileId });
                const link = document.createElement('a'); link.href = result.url; link.download = result.fileName || ''; link.rel = 'noopener'; document.body.append(link); link.click(); link.remove(); return;
            }
            if (action === 'save-all') return saveAll();
            if (action === 'save-roadmap') return saveRoadmap();
            if (action === 'apply-roadmap-revision') return applyRoadmapRevision(element.dataset.revision);
            if (action === 'delete-roadmap-revision') return deleteRoadmapRevision(element.dataset.revision);
            if (action === 'rename-roadmap-revision') return renameRoadmapRevision(element.dataset.revision);
            if (action === 'save-notifications') return saveNotifications();
            if (action === 'save-ai') return saveAi();
            if (action === 'upload-roadmap-work-item-files') return uploadRoadmapWorkItemFiles(element.dataset.roadmapNodeId || '', element.dataset.roadmapWorkItemId || '', element.dataset.roadmapFileMode || 'add');
            if (action === 'upload-rag-assets') return uploadAssets('rag');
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
            state.roadmapOnlyTarget = null;
            if (!state.loaded && !state.loading) void loadOverview({ refreshMembers: true });
            else { captureDrafts(); render(); }
        });
        document.addEventListener('dlegal:locale-change', () => { if (state.loaded) { captureDrafts(); render(); } });
    }

    bind();

    window.DLegalGovernance = Object.freeze({
        openRoadmapEditor(target) {
            state.roadmapOnlyTarget = target || null;
            if (!state.loaded && !state.loading) void loadOverview({ refreshMembers: true });
            else { captureDrafts(); render(); }
        },
    });
})();
