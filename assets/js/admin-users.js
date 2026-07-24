(function () {
    'use strict';

    const client = window.DLegalAuthClient;
    const ROLE_LABELS = Object.freeze({ owner: 'Owner', admin: 'Admin', editor: 'Editor', viewer: 'Viewer' });
    const STATUS_LABELS = Object.freeze({ active: 'Hoạt động', pending: 'Chờ kích hoạt', suspended: 'Đã khóa' });
    const MAX_CSV_ROWS = 500;
    const MAX_CSV_BYTES = 2 * 1024 * 1024;
    const elements = {};
    let members = [];
    let currentMember = null;
    let currentUser = null;
    let selectedMember = null;
    let parsedCsvRows = [];
    let pendingConfirmAction = null;
    let authUnsubscribe = null;

    function byId(id) {
        return document.getElementById(id);
    }

    function cacheElements() {
        [
            'currentUserChip', 'currentUserAvatar', 'currentUserAvatarImage', 'currentUserAvatarFallback',
            'currentUserName', 'currentUserRole', 'adminSignOutButton',
            'adminPrimaryActions', 'totalMemberCount', 'activeMemberCount', 'pendingMemberCount',
            'memberSearch', 'memberRoleFilter', 'memberStatusFilter', 'refreshMembersButton', 'memberLoadingState',
            'memberErrorState', 'memberErrorMessage', 'memberErrorRetry', 'memberEmptyState', 'memberTablePanel',
            'memberTableBody', 'memberResultCount', 'openCreateMemberDialog', 'openImportDialog', 'createMemberDialog',
            'createMemberForm', 'createMemberName', 'createMemberEmail', 'createMemberPassword',
            'createMemberPasswordConfirm', 'toggleCreateMemberPassword', 'toggleCreateMemberPasswordConfirm',
            'createMemberRole', 'createMemberError', 'createMemberSubmit', 'importMembersDialog', 'csvFileInput',
            'csvDropzone', 'csvFileSummary',
            'downloadCsvTemplate', 'csvImportError', 'csvPreview', 'csvPreviewBody', 'importMembersSubmit',
            'memberActionsDialog', 'memberActionsSubtitle', 'memberActionName', 'saveMemberName', 'memberActionRole',
            'saveMemberRole', 'reauthenticateMemberAction', 'memberReauthenticatePanel', 'memberReauthenticatePassword',
            'confirmMemberReauthenticate', 'resendSetupAction', 'revokeSessionsAction', 'toggleMemberStatusAction',
            'toggleMemberStatusTitle', 'toggleMemberStatusDescription', 'memberActionError', 'confirmAdminActionDialog',
            'confirmAdminActionTitle', 'confirmAdminActionSubtitle', 'confirmAdminActionMessage',
            'confirmAdminActionReasonField', 'confirmAdminActionReason', 'confirmAdminActionError',
            'confirmAdminActionSubmit', 'authToastRegion'
        ].forEach(id => { elements[id] = byId(id); });
    }

    function normalizeRole(value) {
        const role = String(value || '').trim().toLowerCase();
        return Object.hasOwn(ROLE_LABELS, role) ? role : 'viewer';
    }

    function normalizeStatus(value) {
        const status = String(value || '').trim().toLowerCase();
        if (status === 'disabled' || status === 'blocked' || status === 'revoked') return 'suspended';
        return Object.hasOwn(STATUS_LABELS, status) ? status : 'pending';
    }

    function normalizeDate(value) {
        if (!value) return null;
        if (typeof value.toDate === 'function') return value.toDate();
        if (typeof value === 'object' && Number.isFinite(value._seconds)) return new Date(value._seconds * 1000);
        if (typeof value === 'object' && Number.isFinite(value.seconds)) return new Date(value.seconds * 1000);
        const date = new Date(value);
        return Number.isNaN(date.getTime()) ? null : date;
    }

    function normalizeMember(raw) {
        const authInfo = raw?.auth || raw?.authInfo || {};
        return {
            uid: String(raw?.uid || raw?.id || ''),
            displayName: String(raw?.displayName || raw?.name || authInfo.displayName || '').trim(),
            email: client.normalizeEmail(raw?.email || authInfo.email || ''),
            role: normalizeRole(raw?.role || raw?.workspaceRole),
            status: normalizeStatus(raw?.status || raw?.accessStatus),
            emailVerified: raw?.emailVerified === true || authInfo.emailVerified === true,
            lastSignInAt: normalizeDate(raw?.lastSignInAt || raw?.lastLoginAt || authInfo.lastSignInTime),
            createdAt: normalizeDate(raw?.createdAt || authInfo.creationTime)
        };
    }

    function initials(name, email) {
        const source = String(name || email?.split('@')[0] || 'U').trim();
        const parts = source.split(/\s+/).filter(Boolean);
        const selected = parts.length > 1 ? [parts[0], parts.at(-1)] : parts;
        return selected.map(part => part.charAt(0).toLocaleUpperCase('vi')).join('').slice(0, 2) || 'U';
    }

    function displayNameFromEmail(email) {
        const localPart = client.normalizeEmail(email).split('@')[0].split('+')[0];
        const words = localPart
            .replace(/[._-]+/g, ' ')
            .replace(/[^\p{L}\p{N}\s]/gu, ' ')
            .replace(/\s+/g, ' ')
            .trim();
        if (!words) return 'Người dùng';
        return words.split(' ').map(word =>
            `${word.charAt(0).toLocaleUpperCase('vi')}${word.slice(1).toLocaleLowerCase('vi')}`
        ).join(' ').slice(0, 120);
    }

    function formatDateTime(value) {
        const date = normalizeDate(value);
        if (!date) return 'Chưa đăng nhập';
        return new Intl.DateTimeFormat('vi-VN', {
            day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
        }).format(date);
    }

    function isOwner() {
        return currentMember?.role === 'owner';
    }

    function canManage(member) {
        if (!currentMember || !member) return false;
        if (isOwner()) return true;
        return currentMember.role === 'admin' && (member.role === 'editor' || member.role === 'viewer');
    }

    function availableRoles() {
        return isOwner() ? ['owner', 'admin', 'editor', 'viewer'] : ['editor', 'viewer'];
    }

    function setButtonBusy(button, busy, busyLabel = 'Đang xử lý…') {
        if (!button) return;
        if (button.classList.contains('admin-action-item')) {
            button.disabled = Boolean(busy);
            button.classList.toggle('is-busy', Boolean(busy));
            button.setAttribute('aria-busy', String(Boolean(busy)));
            return;
        }
        if (!button.dataset.defaultLabel) button.dataset.defaultLabel = button.textContent.trim();
        button.disabled = Boolean(busy);
        button.innerHTML = busy
            ? `<span class="auth-spinner" aria-hidden="true"></span><span>${busyLabel}</span>`
            : `<span>${button.dataset.defaultLabel}</span>`;
    }

    function openDialog(dialog) {
        if (!dialog) return;
        if (typeof dialog.showModal === 'function' && !dialog.open) dialog.showModal();
        else dialog.setAttribute('open', '');
    }

    function closeDialog(dialog) {
        if (!dialog) return;
        if (typeof dialog.close === 'function' && dialog.open) dialog.close();
        else dialog.removeAttribute('open');
    }

    function showToast(message, type = 'info') {
        const icons = { success: 'circle-check', error: 'circle-exclamation', info: 'circle-info' };
        const toast = document.createElement('div');
        toast.className = `auth-toast auth-toast-${type}`;
        const icon = document.createElement('i');
        icon.className = `fa-solid fa-${icons[type] || icons.info}`;
        icon.setAttribute('aria-hidden', 'true');
        const text = document.createElement('span');
        text.textContent = String(message || '');
        toast.append(icon, text);
        elements.authToastRegion.appendChild(toast);
        window.setTimeout(() => toast.remove(), 5500);
    }

    function apiErrorMessage(error) {
        const detailsMessage = error?.details?.message || error?.details?.reason || error?.message;
        const safeCodes = new Set([
            'api/invalid-argument', 'api/already-exists', 'api/failed-precondition',
            'api/permission-denied', 'api/resource-exhausted', 'api/not-found'
        ]);
        if (safeCodes.has(String(error?.code || '')) && detailsMessage) return String(detailsMessage).slice(0, 240);
        return client.friendlyAuthError(error);
    }

    function populateRoleSelect(select, selectedRole, disabled = false) {
        select.replaceChildren();
        availableRoles().forEach(role => {
            const option = document.createElement('option');
            option.value = role;
            option.textContent = ROLE_LABELS[role];
            option.selected = role === selectedRole;
            select.appendChild(option);
        });
        if (selectedRole && !availableRoles().includes(selectedRole)) {
            const option = document.createElement('option');
            option.value = selectedRole;
            option.textContent = ROLE_LABELS[selectedRole] || selectedRole;
            option.selected = true;
            select.prepend(option);
        }
        select.disabled = Boolean(disabled);
    }

    function renderCurrentUser() {
        elements.currentUserName.textContent = currentMember.displayName || currentUser.displayName || currentMember.email;
        elements.currentUserRole.textContent = ROLE_LABELS[currentMember.role] || currentMember.role;
        elements.currentUserAvatarFallback.textContent = initials(currentMember.displayName, currentMember.email);
        elements.currentUserChip.hidden = false;
        elements.adminPrimaryActions.hidden = false;
        populateRoleSelect(elements.createMemberRole, 'viewer');
        void loadCurrentUserAvatar();
    }

    async function loadCurrentUserAvatar() {
        const expectedUid = String(currentUser?.uid || '');
        elements.currentUserAvatarImage.hidden = true;
        elements.currentUserAvatarImage.removeAttribute('src');
        elements.currentUserAvatarFallback.hidden = false;
        try {
            const imageData = await window.DLegalProfileAvatar?.loadOwnAvatar?.(expectedUid);
            if (!imageData || expectedUid !== String(currentUser?.uid || '')) return;
            elements.currentUserAvatarImage.src = imageData;
            elements.currentUserAvatarImage.hidden = false;
            elements.currentUserAvatarFallback.hidden = true;
        } catch (error) {
            console.warn('Không thể tải ảnh đại diện trên trang quản trị.', error);
        }
    }

    function renderStats() {
        elements.totalMemberCount.textContent = String(members.length);
        elements.activeMemberCount.textContent = String(members.filter(item => item.status === 'active').length);
        elements.pendingMemberCount.textContent = String(members.filter(item => item.status === 'pending').length);
    }

    function getFilteredMembers() {
        const query = String(elements.memberSearch.value || '').trim().toLocaleLowerCase('vi');
        const role = elements.memberRoleFilter.value;
        const status = elements.memberStatusFilter.value;
        return members.filter(member => {
            const matchesQuery = !query || `${member.displayName} ${member.email}`.toLocaleLowerCase('vi').includes(query);
            return matchesQuery && (!role || member.role === role) && (!status || member.status === status);
        });
    }

    function createBadge(text, className) {
        const badge = document.createElement('span');
        badge.className = `admin-badge ${className || ''}`.trim();
        badge.textContent = text;
        return badge;
    }

    function renderMemberRow(member) {
        const row = document.createElement('tr');
        row.dataset.uid = member.uid;

        const identityCell = document.createElement('td');
        const identity = document.createElement('div');
        identity.className = 'admin-member';
        const avatar = document.createElement('span');
        avatar.className = 'admin-member-avatar';
        avatar.textContent = initials(member.displayName, member.email);
        const identityCopy = document.createElement('span');
        identityCopy.className = 'admin-member-copy';
        const name = document.createElement('strong');
        name.textContent = member.displayName || 'Chưa cập nhật tên';
        const email = document.createElement('span');
        email.textContent = member.email;
        identityCopy.append(name, email);
        identity.append(avatar, identityCopy);
        identityCell.appendChild(identity);

        const roleCell = document.createElement('td');
        const role = document.createElement('span');
        role.className = 'admin-role';
        role.textContent = ROLE_LABELS[member.role] || member.role;
        roleCell.appendChild(role);

        const statusCell = document.createElement('td');
        const statusClasses = { active: 'admin-badge-success', pending: 'admin-badge-warning', suspended: 'admin-badge-danger' };
        statusCell.appendChild(createBadge(STATUS_LABELS[member.status] || member.status, statusClasses[member.status]));

        const emailCell = document.createElement('td');
        emailCell.appendChild(createBadge(
            member.emailVerified ? 'Đã xác minh' : 'Chưa xác minh',
            member.emailVerified ? 'admin-badge-success' : 'admin-badge-warning'
        ));

        const lastSignInCell = document.createElement('td');
        const lastSignIn = document.createElement('span');
        lastSignIn.className = 'admin-muted';
        lastSignIn.textContent = formatDateTime(member.lastSignInAt);
        lastSignInCell.appendChild(lastSignIn);

        const actionsCell = document.createElement('td');
        const actions = document.createElement('div');
        actions.className = 'admin-row-actions';
        const actionsButton = document.createElement('button');
        actionsButton.className = 'admin-icon-button';
        actionsButton.type = 'button';
        actionsButton.title = 'Quản lý người dùng';
        actionsButton.setAttribute('aria-label', `Quản lý ${member.displayName || member.email}`);
        actionsButton.disabled = !canManage(member);
        actionsButton.innerHTML = '<i class="fa-solid fa-ellipsis" aria-hidden="true"></i>';
        actionsButton.addEventListener('click', () => openMemberActions(member));
        actions.appendChild(actionsButton);
        actionsCell.appendChild(actions);

        row.append(identityCell, roleCell, statusCell, emailCell, lastSignInCell, actionsCell);
        return row;
    }

    function renderMembers() {
        renderStats();
        const filtered = getFilteredMembers();
        elements.memberTableBody.replaceChildren(...filtered.map(renderMemberRow));
        elements.memberResultCount.textContent = `${filtered.length} người dùng`;
        elements.memberLoadingState.hidden = true;
        elements.memberErrorState.hidden = true;
        elements.memberEmptyState.hidden = filtered.length !== 0;
        elements.memberTablePanel.hidden = filtered.length === 0;
    }

    function showMemberLoadError(error) {
        elements.memberLoadingState.hidden = true;
        elements.memberTablePanel.hidden = true;
        elements.memberEmptyState.hidden = true;
        elements.memberErrorMessage.textContent = apiErrorMessage(error);
        elements.memberErrorState.hidden = false;
    }

    async function loadMembers() {
        elements.memberLoadingState.hidden = false;
        elements.memberErrorState.hidden = true;
        elements.memberEmptyState.hidden = true;
        elements.memberTablePanel.hidden = true;
        setButtonBusy(elements.refreshMembersButton, true, 'Đang tải…');
        try {
            const rawMembers = [];
            let cursor = null;
            let pageCount = 0;
            do {
                const result = await client.call('listWorkspaceMembers', { pageSize: 100, cursor });
                rawMembers.push(...(Array.isArray(result?.members) ? result.members : []));
                cursor = result?.nextCursor || null;
                pageCount += 1;
            } while (cursor && pageCount < 20);
            members = rawMembers.map(normalizeMember).filter(member => member.uid && member.email)
                .sort((a, b) => a.displayName.localeCompare(b.displayName, 'vi'));
            renderMembers();
        } catch (error) {
            showMemberLoadError(error);
        } finally {
            setButtonBusy(elements.refreshMembersButton, false);
        }
    }

    function memberFromSession(session) {
        return normalizeMember(session?.member || session?.profile || session?.user || {
            uid: currentUser?.uid,
            email: currentUser?.email,
            displayName: currentUser?.displayName,
            role: session?.role,
            status: session?.status || 'active'
        });
    }

    async function authorize(user) {
        currentUser = user;
        try {
            const session = await client.bootstrapSession();
            currentMember = memberFromSession(session);
            if (!['owner', 'admin'].includes(currentMember.role) || currentMember.status !== 'active') {
                window.location.replace('/app');
                return;
            }
            renderCurrentUser();
            await loadMembers();
        } catch (error) {
            showMemberLoadError(error);
        }
    }

    async function createMember(event) {
        event.preventDefault();
        elements.createMemberError.hidden = true;
        const password = elements.createMemberPassword.value;
        const passwordConfirm = elements.createMemberPasswordConfirm.value;
        const payload = {
            displayName: elements.createMemberName.value.trim(),
            email: client.normalizeEmail(elements.createMemberEmail.value),
            role: normalizeRole(elements.createMemberRole.value),
            password
        };
        if (payload.displayName.length > 120) {
            elements.createMemberName.reportValidity();
            return;
        }
        if (!client.isCompanyEmail(payload.email)) {
            elements.createMemberError.querySelector('span').textContent = 'Email phải thuộc @dacvn.com.vn hoặc @dinco.com.vn.';
            elements.createMemberError.hidden = false;
            return;
        }
        if (!availableRoles().includes(payload.role)) {
            elements.createMemberError.querySelector('span').textContent = 'Bạn không được phép cấp vai trò này.';
            elements.createMemberError.hidden = false;
            return;
        }
        if (!client.validatePassword(password).valid) {
            elements.createMemberError.querySelector('span').textContent = 'Mật khẩu khởi tạo chưa đáp ứng yêu cầu bảo mật.';
            elements.createMemberError.hidden = false;
            elements.createMemberPassword.focus();
            return;
        }
        if (password !== passwordConfirm) {
            elements.createMemberError.querySelector('span').textContent = 'Hai mật khẩu chưa trùng khớp.';
            elements.createMemberError.hidden = false;
            elements.createMemberPasswordConfirm.focus();
            return;
        }

        setButtonBusy(elements.createMemberSubmit, true, 'Đang tạo…');
        try {
            const result = await client.call('createWorkspaceMember', payload);
            closeDialog(elements.createMemberDialog);
            elements.createMemberForm.reset();
            populateRoleSelect(elements.createMemberRole, 'viewer');
            showToast(
                result?.initialPasswordSet === true
                    ? 'Đã thêm người dùng. Hãy chuyển mật khẩu khởi tạo qua kênh an toàn.'
                    : 'Đã cấp quyền cho người dùng. Hệ thống giữ nguyên mật khẩu hiện có.',
                'success'
            );
            await loadMembers();
        } catch (error) {
            elements.createMemberError.querySelector('span').textContent = apiErrorMessage(error);
            elements.createMemberError.hidden = false;
        } finally {
            setButtonBusy(elements.createMemberSubmit, false);
        }
    }

    function openCreateMemberDialog() {
        elements.createMemberForm.reset();
        setCreateMemberPasswordVisibility(false);
        elements.createMemberError.hidden = true;
        populateRoleSelect(elements.createMemberRole, 'viewer');
        openDialog(elements.createMemberDialog);
        window.setTimeout(() => elements.createMemberEmail.focus(), 50);
    }

    function setCreateMemberPasswordVisibility(visible) {
        [
            [elements.createMemberPassword, elements.toggleCreateMemberPassword],
            [elements.createMemberPasswordConfirm, elements.toggleCreateMemberPasswordConfirm]
        ].forEach(([input, button]) => {
            if (!input || !button) return;
            input.type = visible ? 'text' : 'password';
            button.setAttribute('aria-pressed', String(visible));
            button.setAttribute('aria-label', visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
            const icon = button.querySelector('i');
            if (icon) icon.className = `fa-regular ${visible ? 'fa-eye-slash' : 'fa-eye'}`;
        });
    }

    function normalizeHeader(value) {
        return String(value || '').trim().toLocaleLowerCase('vi')
            .normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[\s_-]+/g, '');
    }

    function parseCsv(text) {
        const rows = [];
        let row = [];
        let field = '';
        let quoted = false;
        const source = String(text || '').replace(/^\uFEFF/, '');
        for (let index = 0; index < source.length; index += 1) {
            const character = source[index];
            if (quoted) {
                if (character === '"' && source[index + 1] === '"') {
                    field += '"';
                    index += 1;
                } else if (character === '"') {
                    quoted = false;
                } else {
                    field += character;
                }
            } else if (character === '"') {
                quoted = true;
            } else if (character === ',') {
                row.push(field);
                field = '';
            } else if (character === '\n') {
                row.push(field.replace(/\r$/, ''));
                if (row.some(value => String(value).trim())) rows.push(row);
                row = [];
                field = '';
            } else {
                field += character;
            }
        }
        row.push(field.replace(/\r$/, ''));
        if (row.some(value => String(value).trim())) rows.push(row);
        if (quoted) throw new Error('Tệp CSV có dấu ngoặc kép chưa đóng.');
        return rows;
    }

    function csvRowsToMembers(rows) {
        if (rows.length < 2) throw new Error('Tệp CSV không có dữ liệu người dùng.');
        const header = rows[0].map(normalizeHeader);
        const findHeader = aliases => header.findIndex(value => aliases.includes(value));
        const emailIndex = findHeader(['email', 'emailcongty']);
        const nameIndex = findHeader(['displayname', 'name', 'hovaten', 'hoten']);
        const roleIndex = findHeader(['role', 'vaitro', 'quyen']);
        if (emailIndex < 0) {
            throw new Error('CSV phải có cột email. Cột displayName/name và role là tùy chọn.');
        }
        const dataRows = rows.slice(1);
        if (dataRows.length > MAX_CSV_ROWS) throw new Error(`Mỗi lần chỉ được nhập tối đa ${MAX_CSV_ROWS} người dùng.`);

        const seenEmails = new Set();
        return dataRows.map((row, index) => {
            const email = client.normalizeEmail(row[emailIndex]);
            const suppliedName = nameIndex >= 0 ? String(row[nameIndex] || '').trim() : '';
            const suppliedRole = roleIndex >= 0 ? String(row[roleIndex] || '').trim().toLowerCase() : '';
            const item = {
                line: index + 2,
                email,
                displayName: suppliedName || displayNameFromEmail(email),
                role: suppliedRole || 'viewer',
                errors: []
            };
            if (!item.displayName || item.displayName.length > 120) item.errors.push('Họ tên không hợp lệ');
            if (!client.isCompanyEmail(item.email)) item.errors.push('Email ngoài domain cho phép');
            if (!availableRoles().includes(item.role)) item.errors.push('Vai trò không được phép');
            if (seenEmails.has(item.email)) item.errors.push('Email trùng trong tệp');
            seenEmails.add(item.email);
            return item;
        });
    }

    function renderCsvPreview() {
        elements.csvPreviewBody.replaceChildren();
        parsedCsvRows.forEach(item => {
            const row = document.createElement('tr');
            [item.line, item.displayName, item.email, ROLE_LABELS[item.role] || item.role].forEach(value => {
                const cell = document.createElement('td');
                cell.textContent = String(value || '—');
                row.appendChild(cell);
            });
            const resultCell = document.createElement('td');
            if (item.errors.length) {
                const error = document.createElement('span');
                error.className = 'admin-csv-error';
                error.textContent = item.errors.join('; ');
                resultCell.appendChild(error);
            } else {
                resultCell.appendChild(createBadge('Hợp lệ', 'admin-badge-success'));
            }
            row.appendChild(resultCell);
            elements.csvPreviewBody.appendChild(row);
        });
        const validCount = parsedCsvRows.filter(item => item.errors.length === 0).length;
        const invalidCount = parsedCsvRows.length - validCount;
        elements.csvFileSummary.textContent = `${parsedCsvRows.length} dòng · ${validCount} hợp lệ · ${invalidCount} cần sửa`;
        elements.csvPreview.hidden = parsedCsvRows.length === 0;
        elements.importMembersSubmit.disabled = validCount === 0 || invalidCount > 0;
        elements.importMembersSubmit.textContent = invalidCount > 0
            ? 'Sửa dữ liệu trước khi nhập'
            : `Nhập ${validCount} người dùng`;
    }

    async function readCsvFile(file) {
        elements.csvImportError.hidden = true;
        parsedCsvRows = [];
        if (!file) return;
        if (file.size > MAX_CSV_BYTES) {
            elements.csvImportError.querySelector('span').textContent = 'Tệp CSV vượt quá dung lượng 2 MB.';
            elements.csvImportError.hidden = false;
            return;
        }
        try {
            const text = await file.text();
            parsedCsvRows = csvRowsToMembers(parseCsv(text));
            renderCsvPreview();
        } catch (error) {
            elements.csvPreview.hidden = true;
            elements.importMembersSubmit.disabled = true;
            elements.csvFileSummary.textContent = file.name;
            elements.csvImportError.querySelector('span').textContent = String(error.message || 'Không thể đọc tệp CSV.');
            elements.csvImportError.hidden = false;
        }
    }

    function resetImportDialog() {
        elements.csvFileInput.value = '';
        elements.csvFileSummary.textContent = 'Chưa chọn tệp.';
        elements.csvImportError.hidden = true;
        elements.csvPreview.hidden = true;
        elements.csvPreviewBody.replaceChildren();
        elements.importMembersSubmit.disabled = true;
        elements.importMembersSubmit.textContent = 'Nhập người dùng hợp lệ';
        parsedCsvRows = [];
        openDialog(elements.importMembersDialog);
    }

    function createRequestId() {
        return window.crypto?.randomUUID?.() || `import-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    }

    async function importMembers() {
        const validRows = parsedCsvRows.filter(item => item.errors.length === 0)
            .map(({ displayName, email, role }) => ({ displayName, email, role }));
        if (!validRows.length || validRows.length !== parsedCsvRows.length) return;
        setButtonBusy(elements.importMembersSubmit, true, 'Đang nhập…');
        elements.csvImportError.hidden = true;
        try {
            const requestId = createRequestId();
            const result = await client.call('importWorkspaceMembers', {
                rows: validRows,
                idempotencyKey: requestId
            });
            const failed = Number(result?.summary?.failed || result?.failedCount || result?.failed?.length || 0);
            closeDialog(elements.importMembersDialog);
            showToast(
                failed > 0
                    ? `Đã xử lý danh sách; ${failed} dòng không thể tạo. Xem báo cáo tác vụ để kiểm tra.`
                    : `Đã thêm ${validRows.length} người dùng và gửi email thiết lập.`,
                failed > 0 ? 'info' : 'success'
            );
            await loadMembers();
        } catch (error) {
            elements.csvImportError.querySelector('span').textContent = apiErrorMessage(error);
            elements.csvImportError.hidden = false;
        } finally {
            setButtonBusy(elements.importMembersSubmit, false);
        }
    }

    function downloadCsvTemplate() {
        const content = '\uFEFFemail\nnguyen.van.a@dacvn.com.vn\ntran.thi.b@dinco.com.vn\n';
        const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'dlegal-user-import-template.csv';
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    }

    function openMemberActions(member) {
        selectedMember = member;
        elements.memberActionsSubtitle.textContent = `${member.displayName || 'Chưa cập nhật tên'} · ${member.email}`;
        elements.memberActionName.value = member.displayName;
        const manageable = canManage(member);
        populateRoleSelect(elements.memberActionRole, member.role, !manageable);
        elements.memberActionName.disabled = !manageable;
        elements.saveMemberName.disabled = !manageable;
        elements.saveMemberRole.disabled = !manageable;
        elements.reauthenticateMemberAction.disabled = !manageable;
        setMemberReauthenticationPanel(false);
        elements.resendSetupAction.disabled = !manageable || member.status !== 'pending';
        elements.revokeSessionsAction.disabled = !manageable;
        elements.toggleMemberStatusAction.disabled = !manageable || member.uid === currentUser.uid;
        const willActivate = member.status === 'suspended';
        elements.toggleMemberStatusTitle.textContent = willActivate ? 'Mở khóa tài khoản' : 'Khóa tài khoản';
        elements.toggleMemberStatusDescription.textContent = willActivate
            ? 'Cho phép người dùng đăng nhập lại workspace.'
            : 'Ngăn đăng nhập và thu hồi phiên hiện tại.';
        elements.memberActionError.hidden = true;
        openDialog(elements.memberActionsDialog);
    }

    function setMemberReauthenticationPanel(visible) {
        elements.memberReauthenticatePanel.hidden = !visible;
        if (!visible) {
            elements.memberReauthenticatePassword.value = '';
            return;
        }
        window.setTimeout(() => elements.memberReauthenticatePassword.focus(), 50);
    }

    function requiresRecentAuthentication(error) {
        const code = String(error?.code || '').toLowerCase();
        const message = String(error?.details?.message || error?.message || '').toLocaleLowerCase('vi');
        return code === 'api/failed-precondition' && message.includes('xác thực lại');
    }

    async function runMemberAction(button, action, successMessage) {
        if (!selectedMember || !canManage(selectedMember)) return;
        elements.memberActionError.hidden = true;
        setButtonBusy(button, true);
        let updatedMember = null;
        try {
            await action();
            showToast(successMessage, 'success');
            await loadMembers();
            updatedMember = members.find(item => item.uid === selectedMember.uid) || selectedMember;
        } catch (error) {
            if (requiresRecentAuthentication(error)) {
                elements.memberActionError.querySelector('span').textContent =
                    'Phiên xác thực cho thao tác quản trị đã hết hạn. Vui lòng xác thực lại để tiếp tục.';
                setMemberReauthenticationPanel(true);
            } else {
                elements.memberActionError.querySelector('span').textContent = apiErrorMessage(error);
            }
            elements.memberActionError.hidden = false;
        } finally {
            setButtonBusy(button, false);
        }
        if (updatedMember) openMemberActions(updatedMember);
    }

    function askConfirmation({ title, subtitle, message, label = 'Xác nhận', action, requireReason = true }) {
        elements.confirmAdminActionTitle.textContent = title;
        elements.confirmAdminActionSubtitle.textContent = subtitle;
        elements.confirmAdminActionMessage.textContent = message;
        elements.confirmAdminActionReasonField.hidden = !requireReason;
        elements.confirmAdminActionReason.required = requireReason;
        elements.confirmAdminActionReason.value = '';
        elements.confirmAdminActionError.hidden = true;
        elements.confirmAdminActionSubmit.textContent = label;
        elements.confirmAdminActionSubmit.dataset.defaultLabel = label;
        pendingConfirmAction = { action, requireReason };
        openDialog(elements.confirmAdminActionDialog);
        if (requireReason) window.setTimeout(() => elements.confirmAdminActionReason.focus(), 50);
    }

    async function runConfirmedAction() {
        if (!pendingConfirmAction) return;
        const { action, requireReason } = pendingConfirmAction;
        const reason = elements.confirmAdminActionReason.value.trim();
        if (requireReason && (reason.length < 5 || reason.length > 500)) {
            elements.confirmAdminActionError.querySelector('span').textContent =
                'Vui lòng nhập lý do từ 5 đến 500 ký tự.';
            elements.confirmAdminActionError.hidden = false;
            elements.confirmAdminActionReason.focus();
            return;
        }
        setButtonBusy(elements.confirmAdminActionSubmit, true);
        try {
            await action(reason);
            pendingConfirmAction = null;
            closeDialog(elements.confirmAdminActionDialog);
        } finally {
            setButtonBusy(elements.confirmAdminActionSubmit, false);
        }
    }

    function bindMemberActions() {
        elements.reauthenticateMemberAction.addEventListener('click', () => {
            elements.memberActionError.hidden = true;
            setMemberReauthenticationPanel(true);
        });
        elements.confirmMemberReauthenticate.addEventListener('click', async () => {
            const password = elements.memberReauthenticatePassword.value;
            if (!password) {
                elements.memberReauthenticatePassword.reportValidity();
                elements.memberReauthenticatePassword.focus();
                return;
            }
            elements.memberActionError.hidden = true;
            setButtonBusy(elements.confirmMemberReauthenticate, true, 'Đang xác thực…');
            try {
                await client.reauthenticateWithPassword(password);
                setMemberReauthenticationPanel(false);
                showToast('Đã xác thực lại. Bạn có thể tiếp tục thao tác quản trị.', 'success');
            } catch (error) {
                elements.memberActionError.querySelector('span').textContent = apiErrorMessage(error);
                elements.memberActionError.hidden = false;
                elements.memberReauthenticatePassword.focus();
            } finally {
                setButtonBusy(elements.confirmMemberReauthenticate, false);
            }
        });
        elements.saveMemberName.addEventListener('click', () => {
            const displayName = elements.memberActionName.value.trim();
            if (!displayName || displayName.length > 120) {
                elements.memberActionName.reportValidity();
                return;
            }
            runMemberAction(
                elements.saveMemberName,
                () => client.call('updateMemberProfile', { uid: selectedMember.uid, displayName }),
                'Đã cập nhật tên người dùng.'
            );
        });
        elements.saveMemberRole.addEventListener('click', () => {
            const role = normalizeRole(elements.memberActionRole.value);
            if (!availableRoles().includes(role)) return;
            const member = selectedMember;
            askConfirmation({
                title: 'Thay đổi vai trò',
                subtitle: member.email,
                message: `Vai trò sẽ đổi từ ${ROLE_LABELS[member.role]} sang ${ROLE_LABELS[role]}. Các phiên hiện tại sẽ bị thu hồi.`,
                label: 'Lưu vai trò',
                action: reason => runMemberAction(
                    elements.saveMemberRole,
                    () => client.call('updateMemberRole', { uid: member.uid, role, reason }),
                    'Đã cập nhật vai trò người dùng.'
                )
            });
        });
        elements.resendSetupAction.addEventListener('click', () => {
            runMemberAction(
                elements.resendSetupAction,
                () => client.call('resendSetupEmail', { uid: selectedMember.uid }),
                'Đã gửi email đặt lại mật khẩu.'
            );
        });
        elements.revokeSessionsAction.addEventListener('click', () => {
            const member = selectedMember;
            askConfirmation({
                title: 'Thu hồi phiên đăng nhập',
                subtitle: member.email,
                message: 'Người dùng sẽ phải đăng nhập lại trên tất cả thiết bị. Dữ liệu dự án không bị thay đổi.',
                label: 'Thu hồi phiên',
                action: reason => runMemberAction(
                    elements.revokeSessionsAction,
                    () => client.call('revokeMemberSessions', { uid: member.uid, reason }),
                    'Đã thu hồi các phiên đăng nhập.'
                )
            });
        });
        elements.toggleMemberStatusAction.addEventListener('click', () => {
            const member = selectedMember;
            const nextStatus = member.status === 'suspended' ? 'active' : 'suspended';
            askConfirmation({
                title: nextStatus === 'suspended' ? 'Khóa tài khoản' : 'Mở khóa tài khoản',
                subtitle: member.email,
                message: nextStatus === 'suspended'
                    ? 'Người dùng sẽ không thể đăng nhập; các phiên hiện tại cũng sẽ bị thu hồi.'
                    : 'Người dùng sẽ được phép đăng nhập lại theo vai trò hiện tại.',
                label: nextStatus === 'suspended' ? 'Khóa tài khoản' : 'Mở khóa',
                action: reason => runMemberAction(
                    elements.toggleMemberStatusAction,
                    () => client.call('setMemberStatus', { uid: member.uid, status: nextStatus, reason }),
                    nextStatus === 'suspended' ? 'Đã khóa tài khoản.' : 'Đã mở khóa tài khoản.'
                )
            });
        });
    }

    function bindEvents() {
        elements.openCreateMemberDialog.addEventListener('click', openCreateMemberDialog);
        elements.openImportDialog.addEventListener('click', resetImportDialog);
        elements.createMemberForm.addEventListener('submit', createMember);
        [elements.toggleCreateMemberPassword, elements.toggleCreateMemberPasswordConfirm]
            .filter(Boolean)
            .forEach(button => button.addEventListener('click', () => {
                setCreateMemberPasswordVisibility(elements.createMemberPassword.type === 'password');
            }));
        elements.refreshMembersButton.addEventListener('click', loadMembers);
        elements.memberErrorRetry.addEventListener('click', loadMembers);
        elements.memberSearch.addEventListener('input', renderMembers);
        elements.memberRoleFilter.addEventListener('change', renderMembers);
        elements.memberStatusFilter.addEventListener('change', renderMembers);
        elements.csvFileInput.addEventListener('change', event => readCsvFile(event.target.files?.[0]));
        elements.importMembersSubmit.addEventListener('click', importMembers);
        elements.downloadCsvTemplate.addEventListener('click', downloadCsvTemplate);
        elements.confirmAdminActionSubmit.addEventListener('click', runConfirmedAction);
        elements.adminSignOutButton.addEventListener('click', async () => {
            await client.signOut().catch(() => {});
            window.location.replace('/');
        });

        elements.csvDropzone.addEventListener('dragover', event => {
            event.preventDefault();
            elements.csvDropzone.classList.add('is-dragging');
        });
        elements.csvDropzone.addEventListener('dragleave', () => elements.csvDropzone.classList.remove('is-dragging'));
        elements.csvDropzone.addEventListener('drop', event => {
            event.preventDefault();
            elements.csvDropzone.classList.remove('is-dragging');
            readCsvFile(event.dataTransfer?.files?.[0]);
        });

        document.querySelectorAll('[data-close-dialog]').forEach(button => {
            button.addEventListener('click', () => {
                const dialog = byId(button.dataset.closeDialog);
                if (dialog === elements.confirmAdminActionDialog) pendingConfirmAction = null;
                closeDialog(dialog);
            });
        });
        bindMemberActions();
    }

    function init() {
        cacheElements();
        bindEvents();
        try {
            client.init();
            authUnsubscribe = client.subscribeAuthState(
                user => {
                    if (!user) {
                        window.location.replace(`/?continue=${encodeURIComponent('/app/admin/users')}`);
                        return;
                    }
                    authorize(user);
                },
                error => showMemberLoadError(error)
            );
        } catch (error) {
            showMemberLoadError(error);
        }
    }

    window.addEventListener('beforeunload', () => authUnsubscribe?.());
    document.addEventListener('DOMContentLoaded', init, { once: true });
})();
