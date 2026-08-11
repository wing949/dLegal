(function () {
    'use strict';

    const state = {
        loaded: false,
        loading: false,
        overview: null,
        members: [],
        activeView: 'roadmap'
    };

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
        return finalized.resource?.id || input.resourceId;
    }

    function root() {
        return byId('governanceAdminRoot');
    }

    function allowed(view) {
        const capabilities = state.overview?.capabilities || {};
        return Boolean(capabilities[view]);
    }

    function selectedView() {
        const candidates = ['roadmap', 'taxonomy', 'notifications', 'ai', 'organization', 'projectAccess', 'audit', 'analytics'];
        return candidates.includes(state.activeView) && allowed(state.activeView)
            ? state.activeView
            : candidates.find(allowed) || 'roadmap';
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

    function label(text, control) {
        const element = document.createElement('label');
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
            const result = await client().call('listWorkspaceMembers', { pageSize: 100 });
            state.members = Array.isArray(result?.members) ? result.members.filter(member => member.status === 'active') : [];
        } catch (_error) {
            state.members = [];
        }
        return state.members;
    }

    async function loadOverview({ refreshMembers = false } = {}) {
        if (state.loading || !client()?.call) return;
        state.loading = true;
        render();
        try {
            const [overview] = await Promise.all([
                client().call('getGovernanceOverview', {}),
                refreshMembers || !state.members.length ? loadMembers() : Promise.resolve(),
            ]);
            state.overview = overview;
            state.loaded = true;
            state.activeView = selectedView();
        } catch (error) {
            state.loaded = false;
            setStatus(apiError(error), 'error');
        } finally {
            state.loading = false;
            render();
        }
    }

    function appendReasonAndSave(container, action, saveAction) {
        const saveBar = document.createElement('div');
        saveBar.className = 'admin-governance-savebar';
        const reason = input('', { maxlength: 500, placeholder: tr('governance.reason.placeholder', 'Lý do cập nhật (tối thiểu 5 ký tự)') });
        reason.dataset.governanceReason = action;
        saveBar.append(label(tr('governance.reason', 'Lý do cập nhật'), reason), button(saveAction, action, 'floppy-disk'));
        container.append(saveBar);
    }

    function sectionHeader(title, description, actions = []) {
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

    function renderRoadmap() {
        const overview = state.overview;
        const panel = document.createElement('section');
        panel.className = 'admin-governance-view';
        const nodes = Array.isArray(overview.roadmap?.nodes) ? overview.roadmap.nodes : [];
        panel.append(sectionHeader(
            tr('governance.roadmap.title', 'Lộ trình và biểu mẫu pháp lý'),
            tr('governance.roadmap.description', 'Quản lý cây cấp độ, checkpoint và tệp mẫu dùng cho từng checkpoint.'),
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
            tr('governance.roadmap.basis', 'Căn cứ / ghi chú'),
            tr('governance.roadmap.assets', 'Biểu mẫu'),
            '',
        ].forEach(labelText => {
            const cell = document.createElement('th');
            cell.textContent = labelText;
            headerRow.append(cell);
        });
        header.append(headerRow);
        const body = document.createElement('tbody');
        nodes.forEach((node, index) => body.append(renderRoadmapRow(node, index, nodes)));
        table.append(header, body);
        tableWrap.append(table);
        panel.append(tableWrap);
        const upload = document.createElement('div');
        upload.className = 'admin-governance-uploadbar';
        const stage = select(nodes.map(node => ({ value: node.id, label: `${node.code} - ${node.title}` })), nodes[0]?.id || '');
        stage.id = 'governanceTemplateStage';
        const files = document.createElement('input');
        files.id = 'governanceTemplateFiles';
        files.type = 'file';
        files.multiple = true;
        files.accept = '.pdf,.doc,.docx,.xls,.xlsx';
        upload.append(label(tr('governance.template.stage', 'Checkpoint áp dụng'), stage), label(tr('governance.template.files', 'Tệp biểu mẫu'), files), button(tr('governance.template.upload', 'Tải biểu mẫu'), 'upload-template-assets', 'upload', true));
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
        const data = state.overview.taxonomy || {};
        panel.append(sectionHeader(
            tr('governance.taxonomy.title', 'Danh mục pháp lý'),
            tr('governance.taxonomy.description', 'Chuẩn hóa loại văn bản, lĩnh vực và trạng thái dùng trong kho tài liệu.')
        ));
        const grid = formGrid();
        const documentTypes = input((data.documentTypes || []).join('\n'), { textarea: true, rows: 5, maxlength: 4000, placeholder: tr('governance.taxonomy.documentTypesPlaceholder', 'Mỗi dòng một loại văn bản') });
        documentTypes.id = 'governanceTaxonomyDocumentTypes';
        const fields = input((data.fields || []).join('\n'), { textarea: true, rows: 5, maxlength: 4000, placeholder: tr('governance.taxonomy.fieldsPlaceholder', 'Mỗi dòng một lĩnh vực') });
        fields.id = 'governanceTaxonomyFields';
        const statuses = input((data.statuses || []).join(', '), { maxlength: 500, placeholder: 'draft, active, archived' });
        statuses.id = 'governanceTaxonomyStatuses';
        grid.append(
            label(tr('governance.taxonomy.documentTypes', 'Loại văn bản'), documentTypes),
            label(tr('governance.taxonomy.fields', 'Lĩnh vực pháp lý'), fields),
            label(tr('governance.taxonomy.statuses', 'Trạng thái'), statuses),
        );
        panel.append(grid);
        appendReasonAndSave(panel, 'save-taxonomy', tr('governance.saveTaxonomy', 'Lưu danh mục'));
        return panel;
    }

    function renderRoadmapRow(node, index, allNodes) {
        const row = document.createElement('tr');
        row.dataset.roadmapId = node.id;
        const code = input(node.code, { maxlength: 40 });
        code.dataset.roadmapField = 'code';
        const parent = select([
            { value: '', label: tr('governance.roadmap.root', 'Nhánh gốc') },
            ...allNodes.filter(item => item.id !== node.id).map(item => ({ value: item.id, label: `${item.code} - ${item.title}` })),
        ], node.parentId || '');
        parent.dataset.roadmapField = 'parentId';
        const title = input(node.title, { maxlength: 240 });
        title.dataset.roadmapField = 'title';
        const basis = input(node.legalBasis || node.description || '', { textarea: true, rows: 2, maxlength: 500 });
        basis.dataset.roadmapField = 'legalBasis';
        const assets = document.createElement('div');
        assets.className = 'admin-governance-assets';
        const ids = Array.isArray(node.assetIds) ? node.assetIds : [];
        assets.textContent = ids.length
            ? tr('governance.template.count', '{count} tệp', { count: ids.length })
            : tr('governance.template.none', 'Chưa có tệp');
        const remove = button(tr('governance.remove', 'Xóa'), 'remove-roadmap-node', 'trash-can', true);
        remove.dataset.roadmapIndex = String(index);
        [
            [code, tr('governance.roadmap.code', 'Mã')],
            [parent, tr('governance.roadmap.parent', 'Nhánh cha')],
            [title, tr('governance.roadmap.name', 'Tên lộ trình')],
            [basis, tr('governance.roadmap.basis', 'Căn cứ / ghi chú')],
            [assets, tr('governance.roadmap.assets', 'Biểu mẫu')],
            [remove, tr('governance.roadmap.actions', 'Thao tác')],
        ]
            .forEach(([content, labelText]) => {
                const cell = document.createElement('td');
                cell.dataset.label = labelText;
                cell.append(content);
                row.append(cell);
            });
        return row;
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
        const data = state.overview.notifications || {};
        panel.append(sectionHeader(
            tr('governance.notifications.title', 'Cảnh báo deadline'),
            tr('governance.notifications.description', 'Thiết lập các mốc nhắc và quy tắc escalation cho đầu việc quá hạn.')
        ));
        const grid = formGrid();
        const reminders = input(commaList(data.reminderDays), { maxlength: 80, placeholder: '7, 3, 1' });
        reminders.id = 'governanceReminderDays';
        const escalation = input(data.escalationDays ?? 3, { type: 'number' });
        escalation.id = 'governanceEscalationDays';
        grid.append(label(tr('governance.notifications.reminders', 'Nhắc trước hạn (ngày)'), reminders), label(tr('governance.notifications.escalation', 'Escalation sau quá hạn (ngày)'), escalation));
        const recipients = select(state.members.map(member => ({
            value: member.uid,
            label: `${member.displayName || member.email} (${member.email})`,
        })), '');
        recipients.id = 'governanceEscalationRecipients';
        recipients.multiple = true;
        recipients.size = Math.min(5, Math.max(3, state.members.length));
        new Set(data.escalationRecipientUids || []).forEach(uid => {
            const option = [...recipients.options].find(item => item.value === uid);
            if (option) option.selected = true;
        });
        grid.append(label(tr('governance.notifications.recipients', 'Người nhận escalation'), recipients));
        panel.append(grid);
        const templates = document.createElement('div');
        templates.className = 'admin-governance-template-list';
        (Array.isArray(data.templates) ? data.templates : []).forEach(template => {
            const item = document.createElement('article');
            item.className = 'admin-governance-template';
            item.dataset.notificationKey = template.key;
            const heading = document.createElement('strong');
            heading.textContent = template.key;
            const subject = input(template.subject, { maxlength: 240 });
            subject.dataset.notificationField = 'subject';
            const body = input(template.body, { textarea: true, rows: 3, maxlength: 4000 });
            body.dataset.notificationField = 'body';
            const enabled = document.createElement('input');
            enabled.type = 'checkbox';
            enabled.checked = template.enabled !== false;
            enabled.dataset.notificationField = 'enabled';
            const enabledLabel = document.createElement('label');
            enabledLabel.className = 'admin-governance-toggle';
            enabledLabel.append(enabled, document.createTextNode(tr('governance.enabled', 'Đang bật')));
            item.append(heading, label(tr('governance.notifications.subject', 'Tiêu đề'), subject), label(tr('governance.notifications.message', 'Nội dung'), body), enabledLabel);
            templates.append(item);
        });
        panel.append(templates);
        appendReasonAndSave(panel, 'save-notifications', tr('governance.saveNotifications', 'Lưu cảnh báo'));
        return panel;
    }

    function renderAi() {
        const panel = document.createElement('section');
        panel.className = 'admin-governance-view';
        const data = state.overview.ai || {};
        panel.append(sectionHeader(
            tr('governance.ai.title', 'Cấu hình AI và tri thức nội bộ'),
            tr('governance.ai.description', 'Chọn model đã được môi trường cho phép, phong cách trả lời và tài liệu được dùng làm ngữ cảnh.')
        ));
        const grid = formGrid();
        const style = select([
            { value: 'professional', label: tr('governance.ai.style.professional', 'Chuyên nghiệp') },
            { value: 'concise', label: tr('governance.ai.style.concise', 'Ngắn gọn') },
            { value: 'detailed', label: tr('governance.ai.style.detailed', 'Chi tiết') },
        ], data.style || 'professional');
        style.id = 'governanceAiStyle';
        const model = input(data.model || '', { maxlength: 160, placeholder: 'z-ai/glm-5.2' });
        model.id = 'governanceAiModel';
        const prompt = input(data.systemPrompt || '', { textarea: true, rows: 6, maxlength: 8000, placeholder: tr('governance.ai.promptPlaceholder', 'Chỉ dẫn bổ sung cho trợ lý AI') });
        prompt.id = 'governanceAiPrompt';
        grid.append(label(tr('governance.ai.style', 'Phong cách trả lời'), style), label(tr('governance.ai.model', 'Model đã cho phép'), model), label(tr('governance.ai.prompt', 'System prompt bổ sung'), prompt));
        panel.append(grid);
        const rag = document.createElement('div');
        rag.className = 'admin-governance-rag';
        const heading = document.createElement('h3');
        heading.textContent = tr('governance.ai.knowledge', 'Nguồn RAG nội bộ');
        const selected = document.createElement('div');
        selected.id = 'governanceRagResources';
        selected.className = 'admin-governance-resource-list';
        const resources = Array.isArray(data.ragResources) ? data.ragResources : [];
        selected.textContent = resources.length ? resources.join(', ') : tr('governance.ai.noKnowledge', 'Chưa chọn tài liệu tri thức');
        const files = document.createElement('input');
        files.id = 'governanceRagFiles';
        files.type = 'file';
        files.multiple = true;
        files.accept = '.txt,.docx,.xlsx';
        rag.append(heading, selected, label(tr('governance.ai.files', 'Tài liệu tri thức'), files), button(tr('governance.ai.upload', 'Tải và thêm nguồn'), 'upload-rag-assets', 'upload', true));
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
        const code = input(editing?.code || '', { maxlength: 40, placeholder: 'LEGAL' }); code.id = 'governanceDepartmentCode';
        const name = input(editing?.name || '', { maxlength: 160, placeholder: tr('governance.organization.namePlaceholder', 'Phòng Pháp chế') }); name.id = 'governanceDepartmentName';
        const parent = select([{ value: '', label: tr('governance.organization.noParent', 'Không có đơn vị cha') }, ...departments.filter(department => department.id !== editing?.id).map(department => ({ value: department.id, label: department.name }))], editing?.parentId || ''); parent.id = 'governanceDepartmentParent';
        const manager = select(memberOptions(), editing?.managerUid || ''); manager.id = 'governanceDepartmentManager';
        const deputy = select(memberOptions(), editing?.deputyUid || ''); deputy.id = 'governanceDepartmentDeputy';
        form.append(label(tr('governance.organization.code', 'Mã đơn vị'), code), label(tr('governance.organization.name', 'Tên đơn vị'), name), label(tr('governance.organization.parent', 'Đơn vị cha'), parent), label(tr('governance.organization.manager', 'Trưởng phòng'), manager), label(tr('governance.organization.deputy', 'Phó phòng'), deputy));
        panel.append(form, button(editing ? tr('governance.organization.update', 'Lưu phòng ban') : tr('governance.organization.add', 'Thêm phòng ban'), 'save-department', editing ? 'floppy-disk' : 'plus'));
        const list = document.createElement('div');
        list.className = 'admin-governance-list';
        departments.forEach(department => {
            const row = document.createElement('article');
            row.className = 'admin-governance-list-row';
            const copy = document.createElement('div');
            const title = document.createElement('strong'); title.textContent = `${department.code} - ${department.name}`;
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
        const form = formGrid();
        const project = select([{ value: '', label: tr('governance.access.chooseProject', 'Chọn dự án') }, ...projects.map(item => ({ value: item.id, label: [item.code, item.name].filter(Boolean).join(' - ') || item.id }))]); project.id = 'governanceAccessProject';
        const user = select(memberOptions()); user.id = 'governanceAccessMember';
        const role = select([{ value: 'viewer', label: 'Viewer' }, { value: 'editor', label: 'Editor' }], 'viewer'); role.id = 'governanceAccessRole';
        form.append(label(tr('governance.access.project', 'Dự án'), project), label(tr('governance.access.member', 'Thành viên'), user), label(tr('governance.access.role', 'Quyền dự án'), role));
        panel.append(form, button(tr('governance.access.save', 'Cấp quyền'), 'save-project-access', 'user-plus'));
        const list = document.createElement('div');
        list.className = 'admin-governance-list';
        (Array.isArray(state.overview.projectAccess) ? state.overview.projectAccess : []).forEach(grant => {
            const row = document.createElement('article'); row.className = 'admin-governance-list-row';
            const copy = document.createElement('div');
            const member = state.members.find(item => item.uid === grant.uid);
            const title = document.createElement('strong'); title.textContent = `${grant.projectId} - ${member?.displayName || grant.uid}`;
            const meta = document.createElement('span'); meta.textContent = grant.role === 'editor' ? 'Editor' : 'Viewer';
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
            tr('governance.audit.title', 'Nhật ký audit'),
            tr('governance.audit.description', 'Lịch sử thao tác ghi nhận actor, thời điểm, IP và mã request khi có sẵn.'),
            [button(tr('governance.audit.load', 'Tải nhật ký'), 'load-audit', 'rotate', true)]
        ));
        const target = document.createElement('div'); target.id = 'governanceAuditList'; target.className = 'admin-governance-audit-list';
        const events = Array.isArray(state.auditEvents) ? state.auditEvents : [];
        target.textContent = events.length ? '' : tr('governance.audit.empty', 'Chưa tải nhật ký trong phiên này.');
        events.forEach(event => {
            const row = document.createElement('article'); row.className = 'admin-governance-audit-row';
            const title = document.createElement('strong'); title.textContent = event.action;
            const meta = document.createElement('span'); meta.textContent = [event.actorEmail || event.actorUid, event.requestIp, event.createdAt ? new Date(event.createdAt).toLocaleString(window.DLegalI18n?.getLocale?.() || 'vi-VN') : ''].filter(Boolean).join(' · ');
            row.append(title, meta); target.append(row);
        });
        panel.append(target); return panel;
    }

    function renderAnalytics() {
        const panel = document.createElement('section'); panel.className = 'admin-governance-view';
        panel.append(sectionHeader(
            tr('governance.analytics.title', 'Phân tích điểm nghẽn'),
            tr('governance.analytics.description', 'Tổng hợp dự án quá hạn và các dự án cần theo dõi từ deadline, tiến độ hiện có.'),
            [button(tr('governance.analytics.load', 'Cập nhật phân tích'), 'load-analytics', 'chart-line', true)]
        ));
        const report = state.analytics;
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
            const loading = document.createElement('section'); loading.className = 'admin-card admin-governance-loading'; loading.textContent = tr('governance.loading', 'Đang tải cấu hình quản trị…'); target.append(loading); return;
        }
        if (!state.overview) {
            const empty = document.createElement('section'); empty.className = 'admin-card admin-governance-loading'; empty.textContent = tr('governance.unavailable', 'Không thể tải khu vực quản trị.'); target.append(empty); return;
        }
        const shell = document.createElement('section'); shell.className = 'admin-card admin-governance-card';
        const nav = document.createElement('nav'); nav.className = 'admin-governance-tabs'; nav.setAttribute('aria-label', tr('governance.label', 'Quản trị nâng cao'));
        const tabs = [
            ['roadmap', 'fa-diagram-project', tr('governance.tab.roadmap', 'Lộ trình')],
            ['taxonomy', 'fa-tags', tr('governance.tab.taxonomy', 'Danh mục')],
            ['notifications', 'fa-bell', tr('governance.tab.notifications', 'Cảnh báo')],
            ['ai', 'fa-wand-magic-sparkles', tr('governance.tab.ai', 'AI')],
            ['organization', 'fa-sitemap', tr('governance.tab.organization', 'Đội ngũ')],
            ['projectAccess', 'fa-user-shield', tr('governance.tab.access', 'Truy cập')],
            ['audit', 'fa-clipboard-list', tr('governance.tab.audit', 'Audit')],
            ['analytics', 'fa-chart-line', tr('governance.tab.analytics', 'Phân tích')],
        ];
        tabs.filter(([view]) => allowed(view)).forEach(([view, icon, labelText]) => {
            const item = document.createElement('button'); item.type = 'button'; item.className = 'admin-governance-tab'; item.dataset.governanceView = view;
            item.classList.toggle('is-active', selectedView() === view); item.setAttribute('aria-current', selectedView() === view ? 'page' : 'false');
            const glyph = document.createElement('i'); glyph.className = `fa-solid ${icon}`; glyph.setAttribute('aria-hidden', 'true'); item.append(glyph, document.createTextNode(` ${labelText}`)); nav.append(item);
        });
        const controls = document.createElement('div'); controls.className = 'admin-governance-controls'; controls.append(button(tr('governance.refresh', 'Làm mới'), 'refresh-governance', 'rotate', true));
        const status = document.createElement('p'); status.dataset.governanceStatus = ''; status.className = 'admin-governance-status'; status.hidden = true;
        const active = selectedView(); state.activeView = active;
        const renderers = { roadmap: renderRoadmap, taxonomy: renderTaxonomy, notifications: renderNotifications, ai: renderAi, organization: renderOrganization, projectAccess: renderProjectAccess, audit: renderAudit, analytics: renderAnalytics };
        shell.append(nav, controls, status, renderers[active]?.() || renderRoadmap()); target.append(shell);
    }

    function collectRoadmapNodes() {
        return Array.from(root().querySelectorAll('[data-roadmap-id]')).map((row, index) => {
            const current = (state.overview.roadmap.nodes || []).find(node => node.id === row.dataset.roadmapId) || {};
            const read = name => row.querySelector(`[data-roadmap-field="${name}"]`)?.value || '';
            return {
                ...current,
                id: current.id || `roadmap_${Date.now()}_${index}`,
                code: read('code'), parentId: read('parentId'), title: read('title'), legalBasis: read('legalBasis'),
                order: index + 1, active: true,
            };
        });
    }

    function reasonFor(action) {
        return root().querySelector(`[data-governance-reason="${action}"]`)?.value.trim() || '';
    }

    async function saveRoadmap() {
        const reason = reasonFor('save-roadmap');
        if (reason.length < 5) return setStatus(tr('governance.reason.required', 'Vui lòng nhập lý do cập nhật từ 5 ký tự.'), 'error');
        const result = await client().call('saveRoadmap', { nodes: collectRoadmapNodes(), expectedRevision: state.overview.roadmap.revision || 0, reason });
        state.overview.roadmap = result; showToast(tr('governance.saved', 'Đã lưu thay đổi.')); render();
    }

    async function saveTaxonomy() {
        const reason = reasonFor('save-taxonomy');
        if (reason.length < 5) return setStatus(tr('governance.reason.required', 'Vui lòng nhập lý do cập nhật tối thiểu 5 ký tự.'), 'error');
        const value = {
            documentTypes: parseTaxonomyList(byId('governanceTaxonomyDocumentTypes')?.value),
            fields: parseTaxonomyList(byId('governanceTaxonomyFields')?.value),
            statuses: parseTaxonomyList(byId('governanceTaxonomyStatuses')?.value),
        };
        state.overview.taxonomy = await client().call('saveGovernanceSetting', {
            scope: 'taxonomy', value, expectedRevision: state.overview.taxonomy.revision || 0, reason,
        });
        showToast(tr('governance.saved', 'Đã lưu thay đổi.')); render();
    }

    async function saveNotifications() {
        const reason = reasonFor('save-notifications');
        if (reason.length < 5) return setStatus(tr('governance.reason.required', 'Vui lòng nhập lý do cập nhật từ 5 ký tự.'), 'error');
        const templates = Array.from(root().querySelectorAll('[data-notification-key]')).map(item => ({
            key: item.dataset.notificationKey,
            subject: item.querySelector('[data-notification-field="subject"]').value,
            body: item.querySelector('[data-notification-field="body"]').value,
            enabled: item.querySelector('[data-notification-field="enabled"]').checked,
        }));
        const escalationRecipientUids = [...(byId('governanceEscalationRecipients')?.selectedOptions || [])]
            .map(option => option.value)
            .filter(Boolean);
        const value = {
            reminderDays: parseCommaList(byId('governanceReminderDays')?.value).map(Number),
            escalationDays: Number(byId('governanceEscalationDays')?.value),
            escalationRecipientUids,
            templates,
        };
        state.overview.notifications = await client().call('saveGovernanceSetting', { scope: 'notifications', value, expectedRevision: state.overview.notifications.revision || 0, reason });
        showToast(tr('governance.saved', 'Đã lưu thay đổi.')); render();
    }

    async function saveAi() {
        const reason = reasonFor('save-ai');
        if (reason.length < 5) return setStatus(tr('governance.reason.required', 'Vui lòng nhập lý do cập nhật từ 5 ký tự.'), 'error');
        const value = {
            style: byId('governanceAiStyle')?.value || 'professional',
            model: byId('governanceAiModel')?.value || '',
            systemPrompt: byId('governanceAiPrompt')?.value || '',
            ragResources: state.overview.ai.ragResources || [],
        };
        state.overview.ai = await client().call('saveGovernanceSetting', { scope: 'ai', value, expectedRevision: state.overview.ai.revision || 0, reason });
        showToast(tr('governance.saved', 'Đã lưu thay đổi.')); render();
    }

    async function uploadAssets(kind) {
        const isTemplate = kind === 'template';
        const fileInput = byId(isTemplate ? 'governanceTemplateFiles' : 'governanceRagFiles');
        const files = Array.from(fileInput?.files || []);
        if (!files.length) throw new Error(tr('governance.upload.select', 'Vui lòng chọn ít nhất một tệp.'));
        const uploaded = [];
        for (const file of files) {
            const result = await uploadGovernanceResource({
                title: file.name.replace(/\.[^.]+$/, '') || file.name,
                type: isTemplate ? 'Biểu mẫu checkpoint' : 'Tri thức AI',
                source: isTemplate ? 'Governance' : 'AI Governance',
                stage: isTemplate ? (state.overview.roadmap.nodes || []).find(node => node.id === byId('governanceTemplateStage')?.value)?.code || '' : '',
                group: isTemplate ? 'ADCP template asset' : 'AI knowledge', file,
            });
            uploaded.push(result);
        }
        if (isTemplate) {
            const selected = byId('governanceTemplateStage')?.value;
            const node = state.overview.roadmap.nodes.find(item => item.id === selected);
            if (node) node.assetIds = [...new Set([...(node.assetIds || []), ...uploaded])];
            await client().call('saveRoadmap', { nodes: state.overview.roadmap.nodes, expectedRevision: state.overview.roadmap.revision || 0, reason: 'Upload or replace checkpoint template asset' });
            await loadOverview();
        } else {
            state.overview.ai.ragResources = [...new Set([...(state.overview.ai.ragResources || []), ...uploaded])];
            render();
        }
        showToast(tr('governance.upload.success', 'Đã tải tài liệu.'));
    }

    async function saveDepartment() {
        const code = byId('governanceDepartmentCode')?.value.trim(); const name = byId('governanceDepartmentName')?.value.trim();
        if (!code || !name) return setStatus(tr('governance.organization.required', 'Vui lòng nhập mã và tên đơn vị.'), 'error');
        const editing = state.editingDepartment || null;
        await client().call('saveDepartment', { department: { id: editing?.id || '', code, name, parentId: byId('governanceDepartmentParent')?.value || '', managerUid: byId('governanceDepartmentManager')?.value || '', deputyUid: byId('governanceDepartmentDeputy')?.value || '', active: editing?.active !== false, expectedRevision: editing?.revision || 0 } });
        state.editingDepartment = null;
        await loadOverview(); showToast(tr('governance.saved', 'Đã lưu thay đổi.'));
    }

    async function saveProjectAccess() {
        const projectId = byId('governanceAccessProject')?.value || ''; const uid = byId('governanceAccessMember')?.value || '';
        if (!projectId || !uid) return setStatus(tr('governance.access.required', 'Vui lòng chọn dự án và thành viên.'), 'error');
        const prior = (state.overview.projectAccess || []).find(item => item.projectId === projectId && item.uid === uid);
        await client().call('saveProjectAccess', { projectId, uid, role: byId('governanceAccessRole')?.value || 'viewer', expectedRevision: prior?.revision || 0 });
        await loadOverview(); showToast(tr('governance.saved', 'Đã lưu thay đổi.'));
    }

    async function runAction(action, element) {
        try {
            setStatus('');
            if (action === 'refresh-governance') return loadOverview({ refreshMembers: true });
            if (action === 'add-roadmap-node') {
                state.overview.roadmap.nodes.push({ id: `roadmap_${Date.now()}`, code: `N${state.overview.roadmap.nodes.length + 1}`, parentId: '', title: tr('governance.roadmap.newNode', 'Nhánh mới'), legalBasis: '', assetIds: [], order: state.overview.roadmap.nodes.length + 1, active: true }); render(); return;
            }
            if (action === 'remove-roadmap-node') {
                const row = element.closest('[data-roadmap-id]'); state.overview.roadmap.nodes = state.overview.roadmap.nodes.filter(node => node.id !== row?.dataset.roadmapId).map((node, index) => ({ ...node, parentId: node.parentId === row?.dataset.roadmapId ? '' : node.parentId, order: index + 1 })); render(); return;
            }
            if (action === 'save-roadmap') return saveRoadmap();
            if (action === 'save-taxonomy') return saveTaxonomy();
            if (action === 'save-notifications') return saveNotifications();
            if (action === 'save-ai') return saveAi();
            if (action === 'upload-template-assets') return uploadAssets('template');
            if (action === 'upload-rag-assets') return uploadAssets('rag');
            if (action === 'save-department') return saveDepartment();
            if (action === 'edit-department') {
                state.editingDepartment = (state.overview.departments || []).find(item => item.id === element.dataset.departmentId) || null;
                render();
                return;
            }
            if (action === 'save-project-access') return saveProjectAccess();
            if (action === 'remove-project-access') {
                await client().call('removeProjectAccess', { projectId: element.dataset.projectId, uid: element.dataset.memberUid, expectedRevision: Number(element.dataset.revision || 0) }); await loadOverview(); showToast(tr('governance.saved', 'Đã lưu thay đổi.')); return;
            }
            if (action === 'load-audit') { state.auditEvents = (await client().call('listAuditEvents', { pageSize: 50 })).events || []; render(); return; }
            if (action === 'load-analytics') { state.analytics = await client().call('getExecutiveAnalytics', {}); render(); }
        } catch (error) { setStatus(apiError(error), 'error'); }
    }

    function bind() {
        document.addEventListener('click', event => {
            const view = event.target.closest('[data-governance-view]');
            if (view) { state.activeView = view.dataset.governanceView; render(); return; }
            const action = event.target.closest('[data-governance-action]');
            if (action) void runAction(action.dataset.governanceAction, action);
        });
        document.addEventListener('dlegal:governance-open', () => {
            if (!state.loaded && !state.loading) void loadOverview({ refreshMembers: true });
            else render();
        });
        document.addEventListener('dlegal:locale-change', () => { if (state.loaded) render(); });
    }

    bind();
})();
