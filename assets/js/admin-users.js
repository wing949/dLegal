(function () {
    'use strict';

    const client = window.DLegalAuthClient;
    const t = (key, params = {}, fallback = '') => window.DLegalI18n?.t?.(key, params, fallback) || fallback || key;
    const staticText = source => window.DLegalI18n?.translateText?.(source) || source;
    const ROLE_LABELS = Object.freeze({ owner: 'Owner', admin: 'Admin', moderator: 'Moderator', editor: 'Editor', viewer: 'Viewer' });
    const roleLabel = role => window.DLegalI18n?.t?.(`role.${role}`, {}, ROLE_LABELS[role] || role) || ROLE_LABELS[role] || role;
    const ROLE_DESCRIPTIONS = Object.freeze({
        owner: 'Chủ sở hữu hệ thống, luôn có toàn bộ quyền và không thể chỉnh sửa.',
        admin: 'Quản trị vận hành, người dùng và các nghiệp vụ được Owner cấp.',
        moderator: 'Nhân viên pháp lý, có toàn bộ quyền Editor và quyền check-in thay người phụ trách.',
        editor: 'Thành viên trực tiếp cập nhật dự án, hồ sơ và đầu việc.',
        viewer: 'Vai trò đọc dữ liệu; có thể được cấp thêm từng quyền khi cần.'
    });
    const STATUS_LABELS = Object.freeze({ active: 'Hoạt động', pending: 'Chờ kích hoạt', suspended: 'Đã khóa' });
    const statusLabel = status => t(`admin.members.status.${status}`, {}, STATUS_LABELS[status] || status);
    const ROLE_ORDER = Object.freeze(['owner', 'admin', 'moderator', 'editor', 'viewer']);
    const MAX_CSV_ROWS = 500;
    const MAX_CSV_BYTES = 2 * 1024 * 1024;
    const MEMBER_LIST_PAGE_SIZE = 50;
    const elements = {};
    let members = [];
    let currentMember = null;
    let currentUser = null;
    let selectedMember = null;
    let pendingMemberAvatarImageData = '';
    let parsedCsvRows = [];
    let pendingConfirmAction = null;
    let authUnsubscribe = null;
    let rolePolicyCatalog = [];
    let rolePolicies = new Map();
    let selectedPolicyRole = 'admin';
    let draftPolicyPermissions = new Set();
    let rolePoliciesLoaded = false;
    let memberListRequestToken = 0;
    let authorizationToken = 0;
    let createMemberOperationToken = 0;
    let scheduleTemplate = null;
    let scheduleTemplateDraft = null;
    let scheduleTemplateLoaded = false;
    let scheduleTemplateMobileView = 'config';
    let scheduleTemplateRevisions = [];
    let scheduleTemplateRoadmapRevisions = [];
    let scheduleTemplateSaving = false;
    let scheduleTemplatePendingApplyRevision = null;
    let scheduleTemplatePendingDeleteRevision = null;
    const SCHEDULE_STEP_LABELS = Object.freeze({
        '1': 'Giấy tờ pháp lý của Chủ đầu tư',
        '2': 'Quy hoạch tỷ lệ 1/500',
        '3': 'Đấu nối hạ tầng kỹ thuật',
        '4': 'Môi trường',
        '5': 'Thẩm định BCNCKT và phê duyệt dự án',
        '6': 'Thẩm định thiết kế sau phê duyệt dự án',
        '7': 'Thẩm định thiết kế hệ thống PCCC',
        '8': 'Giấy phép xây dựng/ Thông báo khởi công'
    });
    // Mã 9 đã dành cho checklist thi công/nghiệm thu lịch sử.
    const CUSTOM_SCHEDULE_STEP_ID_MIN = 10;
    const CUSTOM_SCHEDULE_STEP_ID_MAX = 99;
    const MAX_CUSTOM_SCHEDULE_STEPS = 12;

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
            'createMemberRole', 'createMemberReauthenticatePanel', 'createMemberReauthenticatePassword',
            'createMemberError', 'createMemberSubmit', 'importMembersDialog', 'csvFileInput',
            'csvDropzone', 'csvFileSummary',
            'downloadCsvTemplate', 'csvImportError', 'csvPreview', 'csvPreviewBody', 'importMembersSubmit',
            'memberActionsDialog', 'memberActionsSubtitle', 'memberActionName', 'saveMemberName', 'memberActionRole',
            'saveMemberRole', 'memberAvatarPreview', 'memberAvatarPreviewImage', 'memberAvatarPreviewFallback',
            'memberAvatarFileInput', 'chooseMemberAvatar', 'memberAvatarFileSummary', 'saveMemberAvatar',
            'removeMemberAvatar', 'reauthenticateMemberAction', 'memberReauthenticatePanel', 'memberReauthenticatePassword',
            'confirmMemberReauthenticate', 'resendSetupAction', 'revokeSessionsAction', 'toggleMemberStatusAction',
            'toggleMemberStatusTitle', 'toggleMemberStatusDescription', 'memberActionError', 'confirmAdminActionDialog',
            'confirmAdminActionTitle', 'confirmAdminActionSubtitle', 'confirmAdminActionMessage',
            'confirmAdminActionReasonField', 'confirmAdminActionReason', 'confirmAdminActionError',
            'confirmAdminActionSubmit', 'authToastRegion', 'memberAdminTab', 'rolePermissionAdminTab',
            'memberAdminPanel', 'rolePermissionAdminPanel', 'refreshRolePoliciesButton',
            'scheduleTemplateAdminTab', 'scheduleTemplateAdminPanel', 'refreshScheduleTemplateButton',
            'scheduleTemplateLoadingState', 'scheduleTemplateErrorState', 'scheduleTemplateErrorMessage',
            'scheduleTemplateEditor', 'scheduleTemplateName', 'scheduleTemplateRevision', 'scheduleTemplateRoadmapRevisionSelect',
            'scheduleTemplateSubtab', 'roadmapTemplateSubtab', 'scheduleTemplateSubpanel', 'roadmapTemplateSubpanel', 'roadmapTemplateRoot',
            'scheduleTemplateRevisionSelect', 'applyScheduleTemplateRevisionButton', 'deleteScheduleTemplateRevisionButton',
            'scheduleTemplateAnchorField', 'scheduleTemplateAnchor', 'scheduleTemplateConfigTab', 'scheduleTemplateGanttTab',
            'scheduleTemplateConfigPanel', 'scheduleTemplateGanttPanel', 'scheduleTemplateGrid',
            'scheduleTemplateGantt', 'scheduleTemplateGanttLegend', 'scheduleTemplateReason', 'renameScheduleTemplateRevisionButton', 'saveScheduleTemplateButton',
            'scheduleTemplateSaveError', 'scheduleTemplateReauthenticatePanel', 'scheduleTemplateReauthenticateLabel',
            'scheduleTemplateReauthenticatePassword', 'confirmScheduleTemplateReauthenticate', 'scheduleTemplateReauthenticateSubmitLabel',
            'scheduleTemplateAddStepButton', 'scheduleTemplateAddStepDialog',
            'scheduleTemplateAddStepForm', 'scheduleTemplateNewStepTitle', 'scheduleTemplateNewStepDuration',
            'scheduleTemplateAddStepError', 'scheduleTemplateAddStepSubmit',
            'governanceAdminTab', 'governanceAdminPanel',
            'rolePolicyLoadingState', 'rolePolicyErrorState', 'rolePolicyErrorMessage', 'rolePolicyEditor',
            'rolePolicyRoleList', 'rolePolicySelectedEyebrow', 'rolePolicySelectedTitle',
            'rolePolicySelectedDescription', 'rolePolicyPermissionCount', 'rolePolicyGuardrail',
            'rolePolicyPermissionGroups', 'rolePolicyReason', 'saveRolePolicyButton',
            'rolePolicyReauthenticatePanel', 'rolePolicyReauthenticatePassword',
            'confirmRolePolicyReauthenticate', 'rolePolicySaveError'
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
            permissions: [...(Array.isArray(raw?.permissions) ? raw.permissions : [])],
            policyRevision: Number(raw?.policyRevision || 0),
            avatarImageData: normalizeMemberAvatarImage(raw?.avatarImageData),
            avatarPresent: raw?.avatarPresent === true || Boolean(normalizeMemberAvatarImage(raw?.avatarImageData)),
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

    function normalizeMemberAvatarImage(value) {
        const imageData = String(value || '').trim();
        return window.DLegalProfileAvatar?.isValidImageData?.(imageData) && imageData.length <= 24000
            ? imageData
            : '';
    }

    function createMemberAvatar(member) {
        const avatar = document.createElement('span');
        avatar.className = 'admin-member-avatar';
        const imageData = normalizeMemberAvatarImage(member?.avatarImageData);
        if (imageData) {
            const image = document.createElement('img');
            image.src = imageData;
            image.alt = '';
            image.width = 35;
            image.height = 35;
            image.addEventListener('error', () => {
                avatar.replaceChildren();
                avatar.textContent = initials(member?.displayName, member?.email);
            }, { once: true });
            avatar.appendChild(image);
        } else {
            avatar.textContent = initials(member?.displayName, member?.email);
        }
        return avatar;
    }

    function setMemberAvatarPreview(member, imageData = '') {
        const resolvedImageData = normalizeMemberAvatarImage(imageData || member?.avatarImageData);
        const fallback = initials(member?.displayName, member?.email);
        elements.memberAvatarPreviewFallback.textContent = fallback;
        elements.memberAvatarPreviewImage.hidden = !resolvedImageData;
        elements.memberAvatarPreviewFallback.hidden = Boolean(resolvedImageData);
        if (resolvedImageData) {
            elements.memberAvatarPreviewImage.src = resolvedImageData;
            elements.memberAvatarPreviewImage.onerror = () => {
                elements.memberAvatarPreviewImage.hidden = true;
                elements.memberAvatarPreviewImage.removeAttribute('src');
                elements.memberAvatarPreviewFallback.hidden = false;
            };
        } else {
            elements.memberAvatarPreviewImage.onerror = null;
            elements.memberAvatarPreviewImage.removeAttribute('src');
        }
    }

    function resetMemberAvatarEditor(member, manageable) {
        pendingMemberAvatarImageData = '';
        elements.memberAvatarFileInput.value = '';
        elements.memberAvatarFileInput.disabled = !manageable;
        elements.chooseMemberAvatar.disabled = !manageable;
        elements.saveMemberAvatar.disabled = true;
        elements.removeMemberAvatar.disabled = !manageable || member?.avatarPresent !== true;
        elements.memberAvatarFileSummary.textContent = !manageable
            ? 'Bạn không có quyền cập nhật ảnh của người dùng này.'
            : member?.avatarPresent && !normalizeMemberAvatarImage(member?.avatarImageData)
                ? 'Ảnh hiện có cần được thay bằng ảnh đã tối ưu để hiển thị trong danh sách.'
                : 'JPG, PNG hoặc WebP, tối đa 5 MB.';
        setMemberAvatarPreview(member);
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
        if (!date) return t('admin.members.lastSignIn.never', {}, 'Chưa đăng nhập');
        if (window.DLegalI18n?.formatDate) return window.DLegalI18n.formatDate(date, {
            day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
        });
        return new Intl.DateTimeFormat('vi-VN', {
            day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
        }).format(date);
    }

    function isOwner() {
        return currentMember?.role === 'owner';
    }

    function hasCurrentPermission(permission) {
        return isOwner() || currentMember?.permissions?.includes(permission);
    }

    function canManage(member) {
        if (!currentMember || !member) return false;
        if (isOwner()) return true;
        return hasCurrentPermission('member.manage') &&
            currentMember.role === 'admin' &&
            (member.role === 'moderator' || member.role === 'editor' || member.role === 'viewer');
    }

    function availableRoles() {
        return isOwner()
            ? ['owner', 'admin', 'moderator', 'editor', 'viewer']
            : ['moderator', 'editor', 'viewer'];
    }

    function setButtonBusy(button, busy, busyLabel = 'Đang xử lý…') {
        if (!button) return;
        if (button.classList.contains('admin-action-item')) {
            button.disabled = Boolean(busy);
            button.classList.toggle('is-busy', Boolean(busy));
            button.setAttribute('aria-busy', String(Boolean(busy)));
            return;
        }
        if (!button.dataset.defaultLabel) {
            button.dataset.defaultLabel = button.textContent.trim();
            button.dataset.defaultHtml = button.innerHTML;
        }
        button.disabled = Boolean(busy);
        button.innerHTML = busy
            ? `<span class="auth-spinner" aria-hidden="true"></span><span>${busyLabel}</span>`
            : button.dataset.defaultHtml;
    }

    function openDialog(dialog) {
        if (!dialog) return;
        if (typeof dialog.showModal === 'function' && !dialog.open) dialog.showModal();
        else dialog.setAttribute('open', '');
    }

    function closeDialog(dialog) {
        if (!dialog) return;
        if (typeof dialog.close === 'function' && dialog.open) {
            dialog.close();
        } else {
            dialog.removeAttribute('open');
            if (dialog === elements.createMemberDialog) invalidateCreateMemberOperation();
        }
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

    function importFailureMessage(item) {
        const label = item?.email || (item?.rowNumber ? `Dòng ${item.rowNumber}` : 'Dòng dữ liệu');
        const messages = {
            'already-exists': 'email đã tồn tại',
            'invalid-argument': 'dữ liệu không hợp lệ',
            'permission-denied': 'không có quyền tạo người dùng',
            'resource-exhausted': 'đã vượt giới hạn thao tác',
        };
        const reason = messages[String(item?.errorCode || '')]
            || String(item?.error || '').trim()
            || 'không thể tạo người dùng';
        return `${label}: ${reason}`;
    }

    function populateRoleSelect(select, selectedRole, disabled = false) {
        select.replaceChildren();
        availableRoles().forEach(role => {
            const option = document.createElement('option');
            option.value = role;
            option.textContent = roleLabel(role);
            option.selected = role === selectedRole;
            select.appendChild(option);
        });
        if (selectedRole && !availableRoles().includes(selectedRole)) {
            const option = document.createElement('option');
            option.value = selectedRole;
            option.textContent = roleLabel(selectedRole);
            option.selected = true;
            select.prepend(option);
        }
        select.disabled = Boolean(disabled);
    }

    function renderCurrentUser() {
        elements.currentUserName.textContent = currentMember.displayName || currentUser.displayName || currentMember.email;
        elements.currentUserRole.textContent = roleLabel(currentMember.role);
        elements.currentUserAvatarFallback.textContent = initials(currentMember.displayName, currentMember.email);
        elements.currentUserChip.hidden = false;
        elements.adminPrimaryActions.hidden = !hasCurrentPermission('member.manage');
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
        const avatar = createMemberAvatar(member);
        const identityCopy = document.createElement('span');
        identityCopy.className = 'admin-member-copy';
        const name = document.createElement('strong');
        name.textContent = member.displayName || t('admin.members.name.missing', {}, 'Chưa cập nhật tên');
        const email = document.createElement('span');
        email.textContent = member.email;
        identityCopy.append(name, email);
        identity.append(avatar, identityCopy);
        identityCell.appendChild(identity);

        const roleCell = document.createElement('td');
        const role = document.createElement('span');
        role.className = 'admin-role';
        role.textContent = roleLabel(member.role);
        roleCell.appendChild(role);

        const statusCell = document.createElement('td');
        const statusClasses = { active: 'admin-badge-success', pending: 'admin-badge-warning', suspended: 'admin-badge-danger' };
        statusCell.appendChild(createBadge(statusLabel(member.status), statusClasses[member.status]));

        const emailCell = document.createElement('td');
        emailCell.appendChild(createBadge(
            member.emailVerified
                ? t('admin.members.email.verified', {}, 'Đã xác minh')
                : t('admin.members.email.unverified', {}, 'Chưa xác minh'),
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
        actionsButton.title = t('admin.members.action.manage', {}, 'Quản lý người dùng');
        actionsButton.setAttribute('aria-label', t('admin.members.action.manageNamed', {
            name: member.displayName || member.email
        }, `Quản lý ${member.displayName || member.email}`));
        actionsButton.disabled = !canManage(member);
        actionsButton.innerHTML = '<i class="fa-solid fa-ellipsis-vertical" aria-hidden="true"></i>';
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
        elements.memberResultCount.textContent = t('admin.members.resultCount', { count: filtered.length }, `${filtered.length} người dùng`);
        elements.memberLoadingState.hidden = true;
        elements.memberErrorState.hidden = true;
        elements.memberEmptyState.hidden = filtered.length !== 0;
        elements.memberTablePanel.hidden = filtered.length === 0;
    }


    function switchAdminSection(section) {
        const showMembers = section === 'members' && hasCurrentPermission('member.manage');
        const showPermissions = section === 'permissions' && hasCurrentPermission('role_policy.manage');
        const showScheduleTemplate = section === 'schedule-template' && hasCurrentPermission('schedule.template.manage');
        const governancePermissions = [
            'roadmap.manage', 'notification.manage', 'ai.governance.manage', 'organization.structure.manage',
            'project.access.manage', 'audit.view', 'analytics.view'
        ];
        const showGovernance = section === 'governance' && governancePermissions.some(hasCurrentPermission);
        const activeSection = showPermissions ? 'permissions' : showScheduleTemplate ? 'schedule-template' : showGovernance ? 'governance' : 'members';
        const isMembers = activeSection === 'members';
        elements.memberAdminTab.classList.toggle('is-active', isMembers);
        elements.memberAdminTab.setAttribute('aria-selected', String(isMembers));
        elements.rolePermissionAdminTab.classList.toggle('is-active', activeSection === 'permissions');
        elements.rolePermissionAdminTab.setAttribute('aria-selected', String(activeSection === 'permissions'));
        elements.scheduleTemplateAdminTab.classList.toggle('is-active', activeSection === 'schedule-template');
        elements.scheduleTemplateAdminTab.setAttribute('aria-selected', String(activeSection === 'schedule-template'));
        elements.governanceAdminTab.classList.toggle('is-active', activeSection === 'governance');
        elements.governanceAdminTab.setAttribute('aria-selected', String(activeSection === 'governance'));
        elements.memberAdminPanel.hidden = !isMembers;
        elements.rolePermissionAdminPanel.hidden = activeSection !== 'permissions';
        elements.scheduleTemplateAdminPanel.hidden = activeSection !== 'schedule-template';
        elements.governanceAdminPanel.hidden = activeSection !== 'governance';
        elements.adminPrimaryActions.hidden = !isMembers || !hasCurrentPermission('member.manage');
        if (activeSection === 'permissions' && !rolePoliciesLoaded) void loadRolePolicies();
        if (activeSection === 'schedule-template' && !scheduleTemplateLoaded) void loadScheduleTemplate();
        if (activeSection === 'governance') document.dispatchEvent(new CustomEvent('dlegal:governance-open'));
    }

    function cloneScheduleTemplate(value) {
        return JSON.parse(JSON.stringify(value || {}));
    }

    function revisionDisplayLabel(revision, revisionName = '', current = false) {
        const number = Number(revision || 0);
        const customName = String(revisionName || '').trim();
        return `R${number}${customName ? ` - ${customName}` : ''}${current ? ' · ' + t('governance.revision.current', {}, 'Đang áp dụng') : ''}`;
    }

    function scheduleTemplateRevisionItem(revision) {
        const number = Number(revision || 0);
        return scheduleTemplateRevisions.find(item => Number(item.revision) === number)
            || (Number(scheduleTemplate?.revision || 0) === number ? scheduleTemplate : null);
    }

    function scheduleTemplateDisplayRevision(revision) {
        const internalRevision = Number(revision || 0);
        if (internalRevision < 1) return 0;
        const storedDisplayRevision = Number(scheduleTemplateRevisionItem(internalRevision)?.displayRevision);
        if (Number.isInteger(storedDisplayRevision) && storedDisplayRevision > 0) return storedDisplayRevision;
        const existingInternalRevisions = [...new Set(scheduleTemplateRevisions
            .map(item => Number(item?.revision || 0))
            .filter(itemRevision => Number.isInteger(itemRevision) && itemRevision > 0))]
            .sort((left, right) => left - right);
        const existingIndex = existingInternalRevisions.indexOf(internalRevision);
        if (existingIndex >= 0) return existingIndex + 1;
        return existingInternalRevisions.length + 1;
    }

    function scheduleTemplateStateRevision() {
        const stateRevision = Number(scheduleTemplate?.stateRevision ?? scheduleTemplate?.revision ?? 0);
        return Number.isInteger(stateRevision) && stateRevision >= 0 ? stateRevision : 0;
    }

    function scheduleTemplateLatestRevision() {
        const latestRevision = Number(scheduleTemplate?.latestRevision ?? scheduleTemplate?.revision ?? 0);
        return Number.isInteger(latestRevision) && latestRevision >= 0 ? latestRevision : 0;
    }

    function updateScheduleTemplateRevisionNameState() {
        const selected = Number(elements.scheduleTemplateRevisionSelect.value);
        const storedName = String(scheduleTemplateRevisionItem(selected)?.revisionName || '').trim();
        const enteredName = String(elements.scheduleTemplateReason.value || '').trim();
        elements.renameScheduleTemplateRevisionButton.disabled = scheduleTemplateSaving
            || selected < 1
            || storedName === enteredName;
    }

    function normalizeScheduleTemplateCustomSteps(value) {
        if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
        const customSteps = {};
        Object.entries(value).slice(0, MAX_CUSTOM_SCHEDULE_STEPS).forEach(([rawStepId, rawStep]) => {
            const stepId = Number(rawStepId);
            const title = String(rawStep?.title || '').trim().normalize('NFC');
            if (
                Number.isInteger(stepId) &&
                stepId >= CUSTOM_SCHEDULE_STEP_ID_MIN &&
                stepId <= CUSTOM_SCHEDULE_STEP_ID_MAX &&
                title.length >= 3 &&
                title.length <= 120 &&
                !/[\u0000-\u001F\u007F]/.test(title)
            ) {
                customSteps[String(stepId)] = { title };
            }
        });
        return Object.fromEntries(Object.keys(customSteps)
            .sort((left, right) => Number(left) - Number(right))
            .map(stepId => [stepId, customSteps[stepId]]));
    }

    function scheduleTemplateStepIds() {
        const customSteps = normalizeScheduleTemplateCustomSteps(scheduleTemplateDraft?.customSteps);
        return [
            ...Object.keys(SCHEDULE_STEP_LABELS),
            ...Object.keys(customSteps)
        ];
    }

    function scheduleTemplateStepTitle(stepId) {
        const id = String(stepId);
        const customTitle = normalizeScheduleTemplateCustomSteps(scheduleTemplateDraft?.customSteps)[id]?.title;
        if (customTitle) return customTitle;
        return staticText(SCHEDULE_STEP_LABELS[id] || t('admin.schedule.step', { step: id }, `Bước ${id}`));
    }

    function activeScheduleStepIds() {
        const allowedIds = new Set(scheduleTemplateStepIds());
        return Array.isArray(scheduleTemplateDraft?.workflowStepIds)
            ? [...new Set(scheduleTemplateDraft.workflowStepIds.map(String).filter(id => allowedIds.has(id)))]
            : [];
    }

    function wouldCreateScheduleTemplateDependencyCycle(stepId, predecessorId) {
        const targetId = String(stepId);
        const visited = new Set();
        const visit = candidateId => {
            const normalizedId = String(candidateId);
            if (normalizedId === targetId) return true;
            if (visited.has(normalizedId)) return false;
            visited.add(normalizedId);
            const dependencies = scheduleTemplateDraft?.tasks?.[normalizedId]?.dependencies || [];
            return dependencies.some(dependency => visit(dependency.predecessorId));
        };
        return visit(predecessorId);
    }

    function scheduleTemplateDependencyCandidates(stepId, dependencies) {
        const usedPredecessorIds = new Set((dependencies || []).map(item => String(item.predecessorId)));
        return activeScheduleStepIds().filter(id => (
            id !== String(stepId) &&
            !usedPredecessorIds.has(id) &&
            !wouldCreateScheduleTemplateDependencyCycle(stepId, id)
        ));
    }

    function scheduleTemplatePayload() {
        if (!scheduleTemplateDraft) return null;
        const enabled = activeScheduleStepIds();
        return {
            schemaVersion: 1,
            id: 'default',
            name: String(scheduleTemplateDraft.name || 'Mẫu tiến độ mặc định').trim(),
            revision: Number(scheduleTemplate?.revision || 0),
            roadmapRevision: Number(scheduleTemplateDraft.roadmapRevision ?? scheduleTemplateDraft.roadmapCurrentRevision ?? 0),
            workflowStepIds: enabled,
            anchorStepId: String(scheduleTemplateDraft.anchorStepId || ''),
            customSteps: normalizeScheduleTemplateCustomSteps(scheduleTemplateDraft.customSteps),
            tasks: Object.fromEntries(enabled.map(id => [id, {
                durationWorkingDays: Number(scheduleTemplateDraft.tasks?.[id]?.durationWorkingDays || 0),
                dependencies: (scheduleTemplateDraft.tasks?.[id]?.dependencies || []).map(item => ({
                    predecessorId: String(item.predecessorId || ''),
                    type: String(item.type || 'FS').toUpperCase(),
                    lagWorkingDays: Number(item.lagWorkingDays || 0)
                }))
            }]))
        };
    }

    function scheduleTemplateIsDirty() {
        const current = scheduleTemplate ? scheduleTemplatePayloadForCompare(scheduleTemplate) : null;
        const draft = scheduleTemplatePayload();
        return JSON.stringify(current) !== JSON.stringify(draft);
    }

    function scheduleTemplatePayloadForCompare(value) {
        const raw = value || {};
        const workflowStepIds = Array.isArray(raw.workflowStepIds) ? raw.workflowStepIds.map(String) : [];
        return {
            schemaVersion: 1,
            id: 'default',
            name: String(raw.name || 'Mẫu tiến độ mặc định').trim(),
            revision: Number(raw.revision || 0),
            roadmapRevision: Number(raw.roadmapRevision ?? raw.roadmapCurrentRevision ?? 0),
            workflowStepIds,
            anchorStepId: String(raw.anchorStepId || ''),
            customSteps: normalizeScheduleTemplateCustomSteps(raw.customSteps),
            tasks: Object.fromEntries(workflowStepIds.map(id => [id, {
                durationWorkingDays: Number(raw.tasks?.[id]?.durationWorkingDays || 0),
                dependencies: (raw.tasks?.[id]?.dependencies || []).map(item => ({
                    predecessorId: String(item.predecessorId || ''),
                    type: String(item.type || 'FS').toUpperCase(),
                    lagWorkingDays: Number(item.lagWorkingDays || 0)
                }))
            }]))
        };
    }

    function setScheduleTemplateError(message = '') {
        const text = String(message || '');
        elements.scheduleTemplateSaveError.querySelector('span').textContent = text;
        elements.scheduleTemplateSaveError.hidden = !text;
    }

    function setScheduleTemplateReauthenticationPanel(visible) {
        elements.scheduleTemplateReauthenticatePanel.hidden = !visible;
        const isApplyPending = Number.isInteger(scheduleTemplatePendingApplyRevision)
            && scheduleTemplatePendingApplyRevision > 0;
        const isDeletePending = Number.isInteger(scheduleTemplatePendingDeleteRevision)
            && scheduleTemplatePendingDeleteRevision > 0;
        elements.scheduleTemplateReauthenticateLabel.textContent = isApplyPending
            ? t('admin.schedule.reauthApplyLabel', {}, 'Xác thực lại để tiếp tục áp dụng mẫu')
            : isDeletePending
                ? t('admin.schedule.reauthDeleteLabel', {}, 'Xác thực lại để tiếp tục xóa mẫu')
                : t('admin.schedule.reauthLabel', {}, 'Xác thực lại để tiếp tục lưu mẫu');
        elements.scheduleTemplateReauthenticateSubmitLabel.textContent = isApplyPending
            ? t('admin.schedule.reauthApplySubmit', {}, 'Xác thực và áp dụng')
            : isDeletePending
                ? t('admin.schedule.reauthDeleteSubmit', {}, 'Xác thực và xóa')
                : t('admin.schedule.reauthSubmit', {}, 'Xác thực và lưu');
        if (!visible) elements.scheduleTemplateReauthenticatePassword.value = '';
        updateScheduleTemplateSaveState();
    }

    function setScheduleTemplateAddStepError(message = '') {
        const text = String(message || '');
        elements.scheduleTemplateAddStepError.querySelector('span').textContent = text;
        elements.scheduleTemplateAddStepError.hidden = !text;
    }

    function nextScheduleTemplateCustomStepId() {
        const existing = new Set(scheduleTemplateStepIds().map(Number));
        for (let stepId = CUSTOM_SCHEDULE_STEP_ID_MIN; stepId <= CUSTOM_SCHEDULE_STEP_ID_MAX; stepId += 1) {
            if (!existing.has(stepId)) return String(stepId);
        }
        return '';
    }

    function openScheduleTemplateAddStepDialog() {
        if (!scheduleTemplateDraft) return;
        const customCount = Object.keys(normalizeScheduleTemplateCustomSteps(scheduleTemplateDraft.customSteps)).length;
        if (customCount >= MAX_CUSTOM_SCHEDULE_STEPS || !nextScheduleTemplateCustomStepId()) {
            setScheduleTemplateError(t('admin.schedule.customLimit', { count: MAX_CUSTOM_SCHEDULE_STEPS }, `Mẫu chỉ hỗ trợ tối đa ${MAX_CUSTOM_SCHEDULE_STEPS} thủ tục bổ sung.`));
            return;
        }
        elements.scheduleTemplateAddStepForm.reset();
        elements.scheduleTemplateNewStepDuration.value = '15';
        setScheduleTemplateAddStepError('');
        openDialog(elements.scheduleTemplateAddStepDialog);
        elements.scheduleTemplateNewStepTitle.focus({ preventScroll: true });
    }

    function addScheduleTemplateCustomStep(event) {
        event?.preventDefault();
        if (!scheduleTemplateDraft) return;
        const title = String(elements.scheduleTemplateNewStepTitle.value || '').trim().normalize('NFC');
        const durationWorkingDays = Number(elements.scheduleTemplateNewStepDuration.value);
        if (title.length < 3 || title.length > 120 || /[\u0000-\u001F\u007F]/.test(title)) {
            setScheduleTemplateAddStepError(t('admin.schedule.titleLengthError', {}, 'Tên thủ tục phải từ 3 đến 120 ký tự.'));
            elements.scheduleTemplateNewStepTitle.focus();
            return;
        }
        if (!Number.isInteger(durationWorkingDays) || durationWorkingDays < 1 || durationWorkingDays > 365) {
            setScheduleTemplateAddStepError(t('admin.schedule.durationRangeError', {}, 'Thời lượng phải từ 1 đến 365 ngày làm việc.'));
            elements.scheduleTemplateNewStepDuration.focus();
            return;
        }
        const stepId = nextScheduleTemplateCustomStepId();
        if (!stepId) {
            setScheduleTemplateAddStepError(t('admin.schedule.customLimit', { count: MAX_CUSTOM_SCHEDULE_STEPS }, `Mẫu chỉ hỗ trợ tối đa ${MAX_CUSTOM_SCHEDULE_STEPS} thủ tục bổ sung.`));
            return;
        }
        scheduleTemplateDraft.customSteps = {
            ...normalizeScheduleTemplateCustomSteps(scheduleTemplateDraft.customSteps),
            [stepId]: { title }
        };
        scheduleTemplateDraft.workflowStepIds = [
            ...new Set([...activeScheduleStepIds(), stepId])
        ].sort((left, right) => Number(left) - Number(right));
        scheduleTemplateDraft.tasks = scheduleTemplateDraft.tasks || {};
        scheduleTemplateDraft.tasks[stepId] = {
            durationWorkingDays,
            dependencies: []
        };
        setScheduleTemplateError('');
        closeDialog(elements.scheduleTemplateAddStepDialog);
        renderScheduleTemplateEditor();
        elements.scheduleTemplateReason.focus({ preventScroll: true });
    }

    function updateScheduleTemplateSaveState() {
        const interactionLocked = scheduleTemplateSaving || !elements.scheduleTemplateReauthenticatePanel.hidden;
        const currentRevision = Number(scheduleTemplate?.revision || 0);
        const selectedRevision = Number(elements.scheduleTemplateRevisionSelect.value);
        elements.scheduleTemplateEditor.inert = interactionLocked;
        elements.scheduleTemplateEditor.setAttribute('aria-busy', String(interactionLocked));
        elements.scheduleTemplateReason.readOnly = interactionLocked;
        elements.renameScheduleTemplateRevisionButton.disabled = interactionLocked;
        elements.scheduleTemplateRevisionSelect.disabled = interactionLocked;
        elements.scheduleTemplateRoadmapRevisionSelect.disabled = interactionLocked;
        elements.scheduleTemplateAnchor.disabled = interactionLocked || !scheduleTemplateLoaded;
        elements.refreshScheduleTemplateButton.disabled = interactionLocked;
        elements.applyScheduleTemplateRevisionButton.disabled = interactionLocked
            || !selectedRevision
            || selectedRevision === currentRevision;
        elements.deleteScheduleTemplateRevisionButton.disabled = interactionLocked
            || !selectedRevision
            || selectedRevision === currentRevision
            || selectedRevision < 1;
        elements.saveScheduleTemplateButton.disabled = interactionLocked
            || !scheduleTemplateDraft
            || !scheduleTemplateIsDirty();
        if (!interactionLocked) updateScheduleTemplateRevisionNameState();
    }

    function renderScheduleTemplateAnchor() {
        const enabled = activeScheduleStepIds();
        elements.scheduleTemplateAnchor.replaceChildren(...enabled.map(id => {
            const option = document.createElement('option');
            option.value = id;
            option.textContent = `${t('admin.schedule.step', { step: id }, `Bước ${id}`)} · ${scheduleTemplateStepTitle(id)}`;
            option.selected = id === String(scheduleTemplateDraft.anchorStepId);
            return option;
        }));
    }

    function makeDependencyLine(stepId, dependency, index, canAddMore) {
        const line = document.createElement('div');
        line.className = 'admin-schedule-dependency-line';
        const currentDependencies = scheduleTemplateDraft.tasks?.[stepId]?.dependencies || [];
        const otherDependencies = currentDependencies.filter((_, dependencyIndex) => dependencyIndex !== index);
        const allowedPredecessors = new Set([
            ...scheduleTemplateDependencyCandidates(stepId, otherDependencies),
            String(dependency.predecessorId || '')
        ]);

        const predecessor = document.createElement('select');
        predecessor.setAttribute('aria-label', t('admin.schedule.predecessorAria', { step: stepId }, `Tiền nhiệm của Bước ${stepId}`));

        const emptyOpt = document.createElement('option');
        emptyOpt.value = '';
        emptyOpt.textContent = '-';
        predecessor.append(emptyOpt);

        activeScheduleStepIds().filter(id => allowedPredecessors.has(id)).forEach(id => {
            const option = document.createElement('option');
            option.value = id;
            option.textContent = `B${id}`;
            option.selected = id === String(dependency.predecessorId);
            predecessor.append(option);
        });

        const type = document.createElement('select');
        type.setAttribute('aria-label', t('admin.schedule.linkTypeAria', { step: stepId }, `Loại liên kết của Bước ${stepId}`));
        ['FS', 'SS', 'FF', 'SF'].forEach(value => {
            const option = document.createElement('option');
            option.value = value;
            option.textContent = value;
            option.selected = value === String(dependency.type || 'FS').toUpperCase();
            type.append(option);
        });

        const lag = document.createElement('input');
        lag.type = 'number';
        lag.min = '0';
        lag.max = '365';
        lag.value = String(Number(dependency.lagWorkingDays || 0));
        lag.setAttribute('aria-label', t('admin.schedule.lagAria', { step: stepId }, `Độ trễ ngày làm việc của Bước ${stepId}`));

        const update = () => {
            if (predecessor.value && wouldCreateScheduleTemplateDependencyCycle(stepId, predecessor.value)) {
                predecessor.value = String(dependency.predecessorId || '');
                setScheduleTemplateError(t('admin.schedule.cycleError', {}, 'Không thể thêm tiền nhiệm vì sẽ tạo vòng lặp phụ thuộc.'));
                return;
            }
            if (!predecessor.value) {
                scheduleTemplateDraft.tasks[stepId].dependencies.splice(index, 1);
            } else {
                scheduleTemplateDraft.tasks[stepId].dependencies[index] = {
                    predecessorId: predecessor.value,
                    type: type.value || 'FS',
                    lagWorkingDays: Number(lag.value)
                };
            }
            renderScheduleTemplateEditor();
        };

        predecessor.addEventListener('change', update);
        type.addEventListener('change', update);
        lag.addEventListener('change', update);

        if (index > 0 || !canAddMore) {
            const remove = document.createElement('button');
            remove.type = 'button';
            remove.className = 'admin-schedule-remove-dependency';
            remove.setAttribute('aria-label', t('admin.schedule.removePredecessorAria', { index: index + 1, step: stepId }, `Bỏ liên kết tiền nhiệm ${index + 1} của Bước ${stepId}`));
            remove.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
            remove.addEventListener('click', () => {
                scheduleTemplateDraft.tasks[stepId].dependencies.splice(index, 1);
                renderScheduleTemplateEditor();
            });
            line.append(predecessor, type, lag, remove);
        } else {
            const add = document.createElement('button');
            add.type = 'button';
            add.className = 'admin-schedule-add-dependency';
            add.setAttribute('aria-label', t('admin.schedule.addPredecessorAria', { step: stepId }, `Thêm tiền nhiệm cho Bước ${stepId}`));
            add.innerHTML = '<i class="fa-solid fa-plus" aria-hidden="true"></i>';
            const candidates = scheduleTemplateDependencyCandidates(stepId, currentDependencies);
            add.title = t('admin.schedule.addPredecessorTitle', {}, 'Thêm tiền nhiệm khi thủ tục cần chờ nhiều bước');
            add.addEventListener('click', () => {
                if (candidates.length) {
                    scheduleTemplateDraft.tasks[stepId].dependencies.push({ predecessorId: candidates[0], type: 'FS', lagWorkingDays: 0 });
                    renderScheduleTemplateEditor();
                }
            });
            line.append(predecessor, type, lag, add);
        }

        return line;
    }

    function renderScheduleTemplateGrid() {
        const head = document.createElement('div');
        head.className = 'admin-schedule-grid-head';
        [
            ['admin-schedule-col-check', ''],
            ['admin-schedule-col-title', t('admin.schedule.column.procedure', {}, 'Thủ tục')],
            ['admin-schedule-col-duration', t('admin.schedule.column.duration', {}, 'Thời lượng')],
            ['admin-schedule-col-predecessor', t('admin.schedule.column.predecessor', {}, 'Phụ thuộc')],
            ['admin-schedule-col-type', t('admin.schedule.column.linkType', {}, 'Loại liên kết')],
            ['admin-schedule-col-lag', t('admin.schedule.column.lag', {}, 'Trễ (ngày)')],
            ['admin-schedule-col-action', '']
        ].forEach(([colClass, label]) => {
            const cell = document.createElement('span');
            cell.className = colClass;
            cell.textContent = label;
            head.append(cell);
        });

        const rows = scheduleTemplateStepIds().map(stepId => {
            const enabled = activeScheduleStepIds().includes(stepId);
            const row = document.createElement('div');
            row.className = `admin-schedule-grid-row${enabled ? '' : ' is-disabled'}`;

            const toggle = document.createElement('label');
            toggle.className = 'admin-schedule-step-toggle';
            const input = document.createElement('input');
            input.type = 'checkbox';
            input.checked = enabled;
            input.setAttribute('aria-label', t('admin.schedule.enableAria', {
                action: t(enabled ? 'admin.schedule.action.disable' : 'admin.schedule.action.enable', {}, enabled ? 'Bỏ dùng' : 'Dùng'),
                step: stepId
            }, `${enabled ? 'Bỏ dùng' : 'Dùng'} Bước ${stepId}`));
            input.addEventListener('change', () => {
                if (!input.checked && activeScheduleStepIds().length === 1) {
                    input.checked = true;
                    setScheduleTemplateError(t('admin.schedule.minimumOne', {}, 'Mẫu cần tối thiểu một thủ tục.'));
                    return;
                }
                const ids = new Set(activeScheduleStepIds());
                if (input.checked) ids.add(stepId); else ids.delete(stepId);
                scheduleTemplateDraft.workflowStepIds = scheduleTemplateStepIds().filter(id => ids.has(id));
                scheduleTemplateDraft.tasks[stepId] = scheduleTemplateDraft.tasks[stepId] || {
                    durationWorkingDays: 1,
                    dependencies: []
                };
                Object.keys(scheduleTemplateDraft.tasks).forEach(id => {
                    scheduleTemplateDraft.tasks[id].dependencies = (scheduleTemplateDraft.tasks[id].dependencies || [])
                        .filter(dependency => ids.has(String(dependency.predecessorId)) && String(dependency.predecessorId) !== id);
                });
                if (!ids.has(String(scheduleTemplateDraft.anchorStepId))) {
                    scheduleTemplateDraft.anchorStepId = scheduleTemplateDraft.workflowStepIds[0];
                }
                setScheduleTemplateError('');
                renderScheduleTemplateEditor();
            });
            toggle.append(input);

            const title = document.createElement('div');
            title.className = 'admin-schedule-step-title';
            const badge = document.createElement('span');
            badge.className = 'admin-schedule-step-badge';
            badge.textContent = stepId;
            const textWrap = document.createElement('div');
            textWrap.className = 'admin-schedule-step-text-wrap';
            const strong = document.createElement('strong');
            strong.textContent = scheduleTemplateStepTitle(stepId);
            textWrap.append(strong);
            title.append(badge, textWrap);

            const controls = document.createElement('div');
            controls.className = 'admin-schedule-step-controls';

            const duration = document.createElement('label');
            duration.className = 'admin-schedule-duration';
            const durationInput = document.createElement('input');
            durationInput.type = 'number';
            durationInput.min = '1';
            durationInput.max = '365';
            durationInput.value = String(scheduleTemplateDraft.tasks?.[stepId]?.durationWorkingDays || 1);
            durationInput.disabled = !enabled;
            durationInput.setAttribute('aria-label', t('admin.schedule.durationAria', { step: stepId }, `Thời lượng Bước ${stepId}`));
            durationInput.addEventListener('change', () => {
                scheduleTemplateDraft.tasks[stepId].durationWorkingDays = Number(durationInput.value);
                renderScheduleTemplateEditor();
            });
            const unit = document.createElement('span');
            unit.textContent = t('admin.schedule.day', {}, 'ngày');
            duration.append(durationInput, unit);

            const dependencies = document.createElement('div');
            dependencies.className = 'admin-schedule-dependencies';
            dependencies.hidden = !enabled;

            const currentDependencies = scheduleTemplateDraft.tasks?.[stepId]?.dependencies || [];
            const scheduleRowHeight = 58 + Math.max(0, currentDependencies.length - 1) * 40;
            row.style.setProperty('--admin-schedule-row-height', `${scheduleRowHeight}px`);
            const candidates = scheduleTemplateDependencyCandidates(stepId, currentDependencies);

            if (currentDependencies.length === 0) {
                const emptyLine = document.createElement('div');
                emptyLine.className = 'admin-schedule-dependency-line is-empty';

                const predecessor = document.createElement('select');
                predecessor.setAttribute('aria-label', t('admin.schedule.predecessorAria', { step: stepId }, `Tiền nhiệm của Bước ${stepId}`));
                predecessor.disabled = true;
                const opt = document.createElement('option');
                opt.value = '';
                opt.textContent = '-';
                predecessor.append(opt);

                const type = document.createElement('select');
                type.setAttribute('aria-label', t('admin.schedule.linkTypeAria', { step: stepId }, `Loại liên kết của Bước ${stepId}`));
                type.disabled = true;
                const typeOpt = document.createElement('option');
                typeOpt.value = '';
                typeOpt.textContent = '-';
                type.append(typeOpt);

                const lag = document.createElement('input');
                lag.type = 'number';
                lag.value = '0';
                lag.disabled = true;
                lag.setAttribute('aria-label', t('admin.schedule.lagAria', { step: stepId }, `Độ trễ ngày làm việc của Bước ${stepId}`));

                const add = document.createElement('button');
                add.type = 'button';
                add.className = 'admin-schedule-add-dependency';
                add.setAttribute('aria-label', t('admin.schedule.addPredecessorAria', { step: stepId }, `Thêm tiền nhiệm cho Bước ${stepId}`));
                add.innerHTML = '<i class="fa-solid fa-plus" aria-hidden="true"></i>';
                if (enabled && candidates.length) {
                    add.title = t('admin.schedule.addPredecessorTitle', {}, 'Thêm tiền nhiệm khi thủ tục cần chờ nhiều bước');
                    add.addEventListener('click', () => {
                        scheduleTemplateDraft.tasks[stepId].dependencies.push({ predecessorId: candidates[0], type: 'FS', lagWorkingDays: 0 });
                        renderScheduleTemplateEditor();
                    });
                    emptyLine.append(predecessor, type, lag, add);
                } else {
                    emptyLine.append(predecessor, type, lag);
                }
                dependencies.append(emptyLine);
            } else {
                currentDependencies.forEach((dependency, index) => {
                    const line = makeDependencyLine(stepId, dependency, index, index === currentDependencies.length - 1 && candidates.length > 0);
                    dependencies.append(line);
                });
            }

            controls.append(duration, dependencies);
            row.append(toggle, title, controls);
            return row;
        });

        elements.scheduleTemplateGrid.replaceChildren(head, ...rows);
    }

    function formatSchedulePreviewDate(value) {
        const date = new Date(`${value}T00:00:00Z`);
        const locale = window.DLegalI18n?.getLocale?.() || 'vi';
        return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat(locale, {
            day: '2-digit', month: '2-digit'
        }).format(date);
    }

    function formatSchedulePreviewMonth(value) {
        const date = new Date(`${value}T00:00:00Z`);
        if (Number.isNaN(date.getTime())) return '—';
        const locale = window.DLegalI18n?.getLocale?.() || 'vi';
        const label = new Intl.DateTimeFormat(locale, { month: 'long' }).format(date);
        return `${label.charAt(0).toLocaleUpperCase(locale)}${label.slice(1)}`;
    }

    function buildSchedulePreviewTimeline(start, daySpan, calendar) {
        const workingDaysPerWeek = 5;
        const periodCount = Math.max(1, Math.ceil(daySpan / workingDaysPerWeek));
        const periods = Array.from({ length: periodCount }, (_value, index) => {
            const offset = Math.min(daySpan - 1, index * workingDaysPerWeek);
            const date = shiftPreviewWorkingDate(start, offset, calendar);
            return {
                date,
                label: `T${index + 1}`,
                monthKey: String(date).slice(0, 7),
                monthLabel: formatSchedulePreviewMonth(date)
            };
        });
        const months = periods.reduce((groups, period) => {
            const last = groups.at(-1);
            if (last?.key === period.monthKey) {
                last.span += 1;
            } else {
                groups.push({ key: period.monthKey, label: period.monthLabel, span: 1 });
            }
            return groups;
        }, []);
        return { periods, months, workingDaysPerWeek };
    }

    function previewCalendar() {
        const year = new Date().getFullYear();
        return window.ProjectScheduleEngine?.createVietnamCalendar({ vietnamHolidayYears: [year, year + 1] });
    }

    function previewAnchorDate() {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    }

    function shiftPreviewWorkingDate(value, delta, calendar) {
        if (delta === 0) return value;
        const engine = window.ProjectScheduleEngine;
        return engine.toISODate(delta > 0
            ? engine.addWorkingDays(value, delta + 1, calendar)
            : engine.subtractWorkingDays(value, Math.abs(delta) + 1, calendar));
    }

    function updateLagFromGantt(stepId, desiredStart, preview, calendar) {
        const engine = window.ProjectScheduleEngine;
        const task = preview.taskById[stepId];
        const dependencies = scheduleTemplateDraft.tasks[stepId].dependencies || [];
        if (!dependencies.length) {
            setScheduleTemplateError(t('admin.schedule.noPredecessorMove', {}, 'Bước không có tiền nhiệm không thể đổi mốc trong mẫu. Hãy đổi bước mốc neo khi tạo dự án.'));
            return;
        }
        const desiredFinish = engine.toISODate(engine.addWorkingDays(
            desiredStart,
            scheduleTemplateDraft.tasks[stepId].durationWorkingDays,
            calendar
        ));
        const lags = dependencies.map(dependency => {
            const predecessor = preview.taskById[String(dependency.predecessorId)];
            const type = String(dependency.type || 'FS').toUpperCase();
            const base = type === 'FS'
                ? engine.toISODate(engine.addWorkingDays(predecessor.plannedFinish, 2, calendar))
                : type === 'SS'
                    ? predecessor.plannedStart
                    : type === 'FF'
                        ? predecessor.plannedFinish
                        : predecessor.plannedStart;
            const target = type === 'FF' || type === 'SF' ? desiredFinish : desiredStart;
            return engine.workingDayOffset(base, target, calendar);
        });
        if (lags.some(lag => !Number.isInteger(lag) || lag < 0 || lag > 365)) {
            setScheduleTemplateError(t('admin.schedule.lagRangeError', {}, 'Không thể kéo sớm hơn điều kiện tiền nhiệm hoặc vượt quá 365 ngày trễ.'));
            return;
        }
        dependencies.forEach((dependency, index) => { dependency.lagWorkingDays = lags[index]; });
        setScheduleTemplateError('');
        renderScheduleTemplateEditor();
    }

    function bindGanttBar(bar, stepId, preview, calendar, daySpan) {
        bar.addEventListener('pointerdown', event => {
            if (event.button !== 0) return;
            const resize = event.target.closest('.admin-schedule-gantt-resize');
            const track = bar.parentElement;
            const rect = track.getBoundingClientRect();
            const startX = event.clientX;
            const originalDuration = Number(scheduleTemplateDraft.tasks[stepId].durationWorkingDays);
            const originalStart = preview.taskById[stepId].plannedStart;
            bar.setPointerCapture?.(event.pointerId);
            const move = moveEvent => {
                const delta = Math.round(((moveEvent.clientX - startX) / Math.max(1, rect.width)) * daySpan);
                if (resize) bar.style.width = `${Math.max(7, Number.parseFloat(bar.style.width) + (delta / Math.max(1, daySpan)) * 100)}%`;
                else bar.style.transform = `translateX(${(delta / Math.max(1, daySpan)) * rect.width}px)`;
            };
            const finish = upEvent => {
                const delta = Math.round(((upEvent.clientX - startX) / Math.max(1, rect.width)) * daySpan);
                bar.removeEventListener('pointermove', move);
                bar.removeEventListener('pointerup', finish);
                if (resize) {
                    const duration = Math.min(365, Math.max(1, originalDuration + delta));
                    if (duration !== originalDuration) scheduleTemplateDraft.tasks[stepId].durationWorkingDays = duration;
                    setScheduleTemplateError('');
                    renderScheduleTemplateEditor();
                    return;
                }
                if (delta) updateLagFromGantt(stepId, shiftPreviewWorkingDate(originalStart, delta, calendar), preview, calendar);
                else bar.style.transform = '';
            };
            bar.addEventListener('pointermove', move);
            bar.addEventListener('pointerup', finish, { once: true });
        });
    }

    function renderScheduleTemplateGanttLinks(tasks, rowsByTaskId, body, start, calendar, daySpan, engine) {
        const links = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        links.classList.add('admin-schedule-gantt-links');
        links.setAttribute('aria-hidden', 'true');
        const marker = document.createElementNS('http://www.w3.org/2000/svg', 'marker');
        marker.id = 'adminScheduleGanttArrow';
        marker.setAttribute('viewBox', '0 0 8 6');
        marker.setAttribute('refX', '7.5');
        marker.setAttribute('refY', '3');
        marker.setAttribute('markerWidth', '7.5');
        marker.setAttribute('markerHeight', '5.5');
        marker.setAttribute('orient', 'auto');
        const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        arrow.setAttribute('d', 'M 0 0 L 8 3 L 0 6 z');
        arrow.setAttribute('class', 'admin-schedule-gantt-arrow');
        marker.append(arrow);
        const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
        defs.append(marker);
        links.append(defs);
        const taskIndex = new Map(tasks.map((task, index) => [String(task.id), index]));
        const tracks = tasks.map(task => rowsByTaskId.get(String(task.id))?.querySelector('.admin-schedule-gantt-track'));
        const bodyRect = body.getBoundingClientRect();
        const trackMetrics = tracks.map(track => {
            const rect = track?.getBoundingClientRect?.();
            if (!rect) return null;
            return {
                left: rect.left - bodyRect.left + Number(body.scrollLeft || 0),
                top: rect.top - bodyRect.top + Number(body.scrollTop || 0),
                width: rect.width,
                height: rect.height
            };
        });
        const hasTrackGeometry = tracks.every(track => (
            track && Number(track.offsetWidth) > 0 && Number(track.offsetHeight) > 0
        )) && trackMetrics.every(metric => (
            metric && Number(metric.width) > 0 && Number(metric.height) > 0
        ));
        const overlayWidth = Math.max(1, Number(body.scrollWidth) || Number(body.clientWidth) || 0);
        const overlayHeight = Math.max(1, Number(body.scrollHeight) || Number(body.clientHeight) || 0);
        if (hasTrackGeometry) {
            links.setAttribute('viewBox', `0 0 ${overlayWidth} ${overlayHeight}`);
            links.setAttribute('preserveAspectRatio', 'none');
            links.style.width = `${overlayWidth}px`;
            links.style.height = `${overlayHeight}px`;
        } else {
            links.setAttribute('viewBox', `0 0 1000 ${Math.max(1, tasks.length) * 34}`);
            links.setAttribute('preserveAspectRatio', 'none');
        }
        const edge = (task, side) => {
            const taskIndexValue = taskIndex.get(String(task.id));
            const metric = trackMetrics[taskIndexValue];
            const trackWidth = hasTrackGeometry ? Number(metric.width) : 1000;
            const trackLeft = hasTrackGeometry ? Number(metric.left) : 0;
            const left = trackLeft + engine.workingDayOffset(start, task.plannedStart, calendar) / daySpan * trackWidth;
            const width = task.durationWorkingDays / daySpan * trackWidth;
            return side === 'finish' ? left + width : left;
        };
        tasks.forEach((task, successorIndex) => {
            (task.dependencies || []).forEach(dependency => {
                const predecessorIndex = taskIndex.get(String(dependency.predecessorId));
                if (predecessorIndex === undefined) return;
                const predecessor = tasks[predecessorIndex];
                const type = String(dependency.type || 'FS').toUpperCase();
                const isSourceFinish = ['FS', 'FF'].includes(type);
                const isTargetStart = ['FS', 'SS'].includes(type);
                const sourceX = edge(predecessor, isSourceFinish ? 'finish' : 'start');
                const targetX = edge(task, isTargetStart ? 'start' : 'finish');
                const isPredecessorAbove = predecessorIndex < successorIndex;
                const sourceY = hasTrackGeometry
                    ? Number(trackMetrics[predecessorIndex].top) + Number(trackMetrics[predecessorIndex].height) / 2
                    : predecessorIndex * 34 + 14;
                const targetY = hasTrackGeometry
                    ? Number(trackMetrics[successorIndex].top) + (Number(trackMetrics[successorIndex].height) + (isPredecessorAbove ? -24 : 24)) / 2
                    : successorIndex * 34 + (isPredecessorAbove ? 5 : 23);
                let d;
                if (isSourceFinish) {
                    if (sourceX <= targetX) {
                        d = `M ${sourceX} ${sourceY} H ${targetX} V ${targetY}`;
                    } else {
                        const exitX = sourceX + 12;
                        const midY = targetY - (isPredecessorAbove ? 6 : -6);
                        d = `M ${sourceX} ${sourceY} H ${exitX} V ${midY} H ${targetX} V ${targetY}`;
                    }
                } else {
                    d = `M ${sourceX} ${sourceY} H ${targetX} V ${targetY}`;
                }
                const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
                path.setAttribute('class', 'admin-schedule-gantt-link');
                path.setAttribute('marker-end', 'url(#adminScheduleGanttArrow)');
                path.setAttribute('d', d);
                links.append(path);
            });
        });
        return links;
    }

    function renderScheduleTemplateGantt() {
        const Template = window.DLegalScheduleTemplate;
        const engine = window.ProjectScheduleEngine;
        const calendar = previewCalendar();
        elements.scheduleTemplateGanttLegend.replaceChildren();
        if (!Template || !engine || !calendar) {
            elements.scheduleTemplateGantt.textContent = t('admin.schedule.engineUnavailable', {}, 'Bộ máy Gantt chưa sẵn sàng.');
            return;
        }
        try {
            const preview = Template.instantiateScheduleTemplate(scheduleTemplatePayload(), previewAnchorDate(), { calendar });
            const tasks = preview.tasks;
            const start = tasks.map(task => task.plannedStart).sort()[0];
            const finish = tasks.map(task => task.plannedFinish).sort().at(-1);
            const daySpan = Math.max(1, engine.workingDayOffset(start, finish, calendar) + 1);
            const timeline = buildSchedulePreviewTimeline(start, daySpan, calendar);
            const timelineDaySpan = timeline.periods.length * timeline.workingDaysPerWeek;
            elements.scheduleTemplateGantt.style.setProperty(
                '--admin-schedule-gantt-period-count',
                String(timeline.periods.length)
            );
            elements.scheduleTemplateGantt.style.setProperty(
                '--admin-schedule-gantt-timeline-min-width',
                `${timeline.periods.length * 56}px`
            );
            const axis = document.createElement('div');
            axis.className = 'admin-schedule-gantt-axis';
            const timelineAxis = document.createElement('div');
            timelineAxis.className = 'admin-schedule-gantt-timeline';
            const months = document.createElement('div');
            months.className = 'admin-schedule-gantt-months';
            months.append(...timeline.months.map(month => {
                const cell = document.createElement('span');
                cell.style.gridColumn = `span ${month.span}`;
                cell.textContent = month.label;
                return cell;
            }));
            const ticks = document.createElement('div');
            ticks.className = 'admin-schedule-gantt-ticks';
            timeline.periods.forEach(period => {
                const tick = document.createElement('span');
                tick.textContent = period.label;
                ticks.append(tick);
            });
            timelineAxis.append(months, ticks);
            axis.append(timelineAxis);
            const taskById = new Map(tasks.map(task => [String(task.id), task]));
            const rowsByTaskId = new Map();
            const rows = scheduleTemplateStepIds().map(stepId => {
                const task = taskById.get(stepId);
                const dependencies = task?.dependencies || scheduleTemplateDraft.tasks?.[stepId]?.dependencies || [];
                const row = document.createElement('div');
                row.className = `admin-schedule-gantt-row${task ? '' : ' is-disabled'}`;
                row.setAttribute('aria-label', t(
                    task ? 'admin.schedule.applicableStepAria' : 'admin.schedule.disabledStepAria',
                    { step: stepId, title: scheduleTemplateStepTitle(stepId) },
                    `${task ? 'Bước' : 'Bước không áp dụng'} ${stepId}: ${scheduleTemplateStepTitle(stepId)}`
                ));
                const dependencyCount = Array.isArray(dependencies) ? dependencies.length : 0;
                const scheduleRowHeight = 58 + Math.max(0, dependencyCount - 1) * 40;
                row.style.setProperty('--admin-schedule-row-height', `${scheduleRowHeight}px`);
                const track = document.createElement('div');
                track.className = `admin-schedule-gantt-track${task ? '' : ' is-disabled'}`;
                if (task) {
                    const left = Math.max(0, engine.workingDayOffset(start, task.plannedStart, calendar) / timelineDaySpan * 100);
                    const width = Math.max(1, task.durationWorkingDays / timelineDaySpan * 100);
                    const bar = document.createElement('div');
                    bar.className = 'admin-schedule-gantt-bar';
                    bar.style.left = `${left}%`;
                    bar.style.width = `${width}%`;
                    bar.dataset.anchor = String(task.id === String(scheduleTemplateDraft.anchorStepId));
                    bar.title = t('admin.schedule.barTitle', {
                        start: formatSchedulePreviewDate(task.plannedStart),
                        finish: formatSchedulePreviewDate(task.plannedFinish),
                        duration: task.durationWorkingDays
                    }, `${formatSchedulePreviewDate(task.plannedStart)} – ${formatSchedulePreviewDate(task.plannedFinish)} · ${task.durationWorkingDays} ngày làm việc`);
                    const barLabel = document.createElement('span');
                    barLabel.className = 'admin-schedule-gantt-bar-label';
                    barLabel.textContent = `${task.durationWorkingDays} ${t('admin.schedule.day', {}, 'ngày')}`;
                    const resize = document.createElement('button');
                    resize.type = 'button';
                    resize.className = 'admin-schedule-gantt-resize';
                    resize.setAttribute('aria-label', t('admin.schedule.resizeAria', { step: task.id }, `Đổi thời lượng Bước ${task.id}`));
                    bar.append(barLabel, resize);
                    bindGanttBar(bar, String(task.id), preview, calendar, timelineDaySpan);
                    track.append(bar);
                    rowsByTaskId.set(stepId, row);
                }
                row.append(track);
                return row;
            });
            [
                ['is-anchor', t('admin.schedule.legend.inProgress', {}, 'Đang thực hiện')],
                ['is-template', t('admin.schedule.legend.notStarted', {}, 'Chưa bắt đầu')]
            ].forEach(([tone, text]) => {
                const item = document.createElement('span');
                item.className = 'admin-schedule-gantt-legend-item';
                const mark = document.createElement('i');
                mark.className = tone;
                item.append(mark, document.createTextNode(text));
                elements.scheduleTemplateGanttLegend.append(item);
            });
            const dependencyLegendFS = document.createElement('span');
            dependencyLegendFS.className = 'admin-schedule-gantt-legend-dependencies';
            dependencyLegendFS.textContent = t('admin.schedule.legend.fs', {}, 'FS: Kết thúc – Bắt đầu');
            const dependencyLegendSS = document.createElement('span');
            dependencyLegendSS.className = 'admin-schedule-gantt-legend-dependencies';
            dependencyLegendSS.textContent = t('admin.schedule.legend.ss', {}, 'SS: Bắt đầu – Bắt đầu');
            elements.scheduleTemplateGanttLegend.append(dependencyLegendFS, dependencyLegendSS);
            elements.scheduleTemplateGantt.replaceChildren(axis, ...rows);
            const links = renderScheduleTemplateGanttLinks(
                tasks,
                rowsByTaskId,
                elements.scheduleTemplateGantt,
                start,
                calendar,
                timelineDaySpan,
                engine
            );
            elements.scheduleTemplateGantt.prepend(links);
        } catch (error) {
            elements.scheduleTemplateGantt.textContent = error?.message || t('admin.schedule.invalid', {}, 'Mẫu tiến độ không hợp lệ.');
        }
    }

    function effectiveScheduleTemplateRoadmapRevision() {
        const current = Number.isInteger(scheduleTemplate?.roadmapCurrentRevision)
            ? scheduleTemplate.roadmapCurrentRevision
            : 0;
        const linked = Number.isInteger(scheduleTemplateDraft?.roadmapRevision)
            && scheduleTemplateDraft.roadmapRevision > 0
            ? scheduleTemplateDraft.roadmapRevision
            : current;
        return { linked, current };
    }

    function renderScheduleTemplateRoadmapRevisions() {
        if (!elements.scheduleTemplateRoadmapRevisionSelect) return;
        const { linked, current } = effectiveScheduleTemplateRoadmapRevision();
        const revisions = new Map(scheduleTemplateRoadmapRevisions.map(item => [Number(item.revision), item]));
        if (!revisions.has(current)) revisions.set(current, { revision: current, reason: '' });
        if (!revisions.has(linked)) revisions.set(linked, { revision: linked, reason: '', unavailable: true });
        const ordered = [...revisions.values()].sort((left, right) => Number(right.revision) - Number(left.revision));
        elements.scheduleTemplateRoadmapRevisionSelect.replaceChildren(...ordered.map(item => {
            const revision = Number(item.revision);
            const option = document.createElement('option');
            option.value = String(revision);
            option.textContent = revision === current
                ? revisionDisplayLabel(revision, item.revisionName, true)
                : item.unavailable
                    ? `${revisionDisplayLabel(revision, item.revisionName)} · ${t('admin.schedule.unavailable', {}, 'Không còn trong lịch sử')}`
                    : revisionDisplayLabel(revision, item.revisionName);
            option.title = String(item.reason || '');
            return option;
        }));
        elements.scheduleTemplateRoadmapRevisionSelect.value = String(linked);
        elements.scheduleTemplateRoadmapRevisionSelect.classList.toggle('is-stale', linked !== current);
    }

    function renderScheduleTemplateEditor() {
        if (!scheduleTemplateDraft) return;
        elements.scheduleTemplateName.textContent = scheduleTemplateDraft.name || t('admin.schedule.defaultName', {}, 'Mẫu tiến độ mặc định');
        elements.scheduleTemplateRevision.textContent = revisionDisplayLabel(
            scheduleTemplateDisplayRevision(scheduleTemplate?.revision),
            scheduleTemplate?.revisionName
        );
        renderScheduleTemplateRevisions();
        renderScheduleTemplateRoadmapRevisions();
        renderScheduleTemplateAnchor();
        renderScheduleTemplateGrid();
        renderScheduleTemplateGantt();
        const showConfig = scheduleTemplateMobileView === 'config';
        elements.scheduleTemplateConfigTab.classList.toggle('is-active', showConfig);
        elements.scheduleTemplateConfigTab.setAttribute('aria-selected', String(showConfig));
        elements.scheduleTemplateGanttTab.classList.toggle('is-active', !showConfig);
        elements.scheduleTemplateGanttTab.setAttribute('aria-selected', String(!showConfig));
        elements.scheduleTemplateConfigPanel.hidden = window.matchMedia('(max-width: 900px)').matches && !showConfig;
        elements.scheduleTemplateGanttPanel.hidden = window.matchMedia('(max-width: 900px)').matches && showConfig;
        updateScheduleTemplateSaveState();
    }

    function renderScheduleTemplateRevisions() {
        if (!elements.scheduleTemplateRevisionSelect) return;
        const currentRevision = Number(scheduleTemplate?.revision || 0);
        const requestedRevision = Number(elements.scheduleTemplateRevisionSelect.value || currentRevision);
        const revisions = scheduleTemplateRevisions.length
            ? scheduleTemplateRevisions
            : [{ revision: currentRevision, revisionName: scheduleTemplate?.revisionName || '', reason: '' }];
        elements.scheduleTemplateRevisionSelect.replaceChildren(...revisions.map(item => {
            const option = document.createElement('option');
            option.value = String(item.revision);
            option.textContent = revisionDisplayLabel(
                scheduleTemplateDisplayRevision(item.revision),
                item.revisionName,
                Number(item.revision) === currentRevision
            );
            option.title = String(item.reason || '');
            return option;
        }));
        const selectedRevision = revisions.some(item => Number(item.revision) === requestedRevision)
            ? requestedRevision
            : currentRevision;
        elements.scheduleTemplateRevisionSelect.value = String(selectedRevision || revisions[0]?.revision || 0);
        const selected = Number(elements.scheduleTemplateRevisionSelect.value);
        elements.applyScheduleTemplateRevisionButton.disabled = !selected || selected === currentRevision;
        elements.deleteScheduleTemplateRevisionButton.disabled = !selected || selected === currentRevision || selected < 1;
    }

    async function loadScheduleTemplate() {
        if (!hasCurrentPermission('schedule.template.manage')) return;
        setScheduleTemplateError('');
        elements.scheduleTemplateReauthenticatePanel.hidden = true;
        elements.scheduleTemplateReauthenticatePassword.value = '';
        elements.saveScheduleTemplateButton.disabled = true;
        elements.scheduleTemplateLoadingState.hidden = false;
        elements.scheduleTemplateErrorState.hidden = true;
        elements.scheduleTemplateEditor.hidden = true;
        elements.scheduleTemplateAnchorField.hidden = true;
        elements.scheduleTemplateAnchor.disabled = true;
        setButtonBusy(elements.refreshScheduleTemplateButton, true, t('admin.schedule.loadingBusy', {}, 'Đang tải…'));
        try {
            const [result, revisions, roadmapRevisions] = await Promise.all([
                client.call('getDefaultScheduleTemplate', {}),
                client.call('listDefaultScheduleTemplateRevisions', {}).catch(() => []),
                client.call('listRoadmapRevisions', {}).catch(() => []),
            ]);
            scheduleTemplate = cloneScheduleTemplate(result);
            scheduleTemplateDraft = cloneScheduleTemplate(result);
            scheduleTemplateRevisions = Array.isArray(revisions) ? revisions : [];
            scheduleTemplateRoadmapRevisions = Array.isArray(roadmapRevisions) ? roadmapRevisions : [];
            scheduleTemplateLoaded = true;
            elements.scheduleTemplateRevisionSelect.value = String(result.revision || 0);
            elements.scheduleTemplateReason.value = String(result.revisionName || '');
            setScheduleTemplateReauthenticationPanel(false);
            elements.scheduleTemplateLoadingState.hidden = true;
            elements.scheduleTemplateEditor.hidden = false;
            elements.scheduleTemplateAnchorField.hidden = false;
            elements.scheduleTemplateAnchor.disabled = false;
            setScheduleTemplateError('');
            renderScheduleTemplateEditor();
        } catch (error) {
            scheduleTemplateLoaded = false;
            elements.scheduleTemplateLoadingState.hidden = true;
            elements.scheduleTemplateErrorMessage.textContent = apiErrorMessage(error);
            elements.scheduleTemplateErrorState.hidden = false;
        } finally {
            setButtonBusy(elements.refreshScheduleTemplateButton, false);
        }
    }

    async function saveScheduleTemplate() {
        if (scheduleTemplateSaving || !scheduleTemplateDraft || !scheduleTemplateIsDirty()) return false;
        const revisionName = elements.scheduleTemplateReason.value.trim();
        if (revisionName.length > 120) {
            setScheduleTemplateError(t('admin.schedule.revisionNameRangeError', {}, 'Tên Mẫu tiến độ không được vượt quá 120 ký tự.'));
            elements.scheduleTemplateReason.focus();
            return false;
        }
        const nextDisplayRevision = scheduleTemplateDisplayRevision(scheduleTemplateLatestRevision() + 1);
        const reason = `Tạo R${nextDisplayRevision}${revisionName ? ` - ${revisionName}` : ''}.`;
        setScheduleTemplateError('');
        scheduleTemplateSaving = true;
        updateScheduleTemplateSaveState();
        setButtonBusy(elements.saveScheduleTemplateButton, true, t('admin.schedule.savingBusy', {}, 'Đang lưu…'));
        try {
            const saved = await client.call('saveDefaultScheduleTemplate', {
                template: scheduleTemplatePayload(),
                expectedRevision: scheduleTemplateStateRevision(),
                reason,
                revisionName
            });
            scheduleTemplate = cloneScheduleTemplate(saved);
            scheduleTemplateDraft = cloneScheduleTemplate(saved);
            scheduleTemplateRevisions = await client.call('listDefaultScheduleTemplateRevisions', {}).catch(() => []);
            const savedDisplayRevision = scheduleTemplateDisplayRevision(saved.revision);
            elements.scheduleTemplateRevisionSelect.value = String(saved.revision || 0);
            elements.scheduleTemplateReason.value = String(saved.revisionName || '');
            setScheduleTemplateReauthenticationPanel(false);
            renderScheduleTemplateEditor();
            showToast(t('admin.schedule.savedToast', { revision: savedDisplayRevision }, `Đã lưu Mẫu tiến độ R${savedDisplayRevision}. Dự án đã có không bị thay đổi.`), 'success');
            return true;
        } catch (error) {
            if (requiresRecentAuthentication(error)) {
                setScheduleTemplateError(t(
                    'admin.schedule.reauthRequired',
                    {},
                    'Phiên xác thực quản trị đã hết hạn. Vui lòng nhập mật khẩu để tiếp tục lưu mẫu.'
                ));
                setScheduleTemplateReauthenticationPanel(true);
                elements.scheduleTemplateReauthenticatePassword.focus();
            } else {
                setScheduleTemplateError(apiErrorMessage(error));
            }
            return false;
        } finally {
            scheduleTemplateSaving = false;
            setButtonBusy(elements.saveScheduleTemplateButton, false);
            updateScheduleTemplateSaveState();
        }
    }

    async function reauthenticateAndSaveScheduleTemplate() {
        const password = elements.scheduleTemplateReauthenticatePassword.value;
        if (!password) {
            elements.scheduleTemplateReauthenticatePassword.reportValidity();
            elements.scheduleTemplateReauthenticatePassword.focus();
            return;
        }
        setButtonBusy(
            elements.confirmScheduleTemplateReauthenticate,
            true,
            t('admin.schedule.reauthBusy', {}, 'Đang xác thực…')
        );
        try {
            await client.reauthenticateWithPassword(password);
            setScheduleTemplateReauthenticationPanel(false);
            if (Number.isInteger(scheduleTemplatePendingApplyRevision) && scheduleTemplatePendingApplyRevision > 0) {
                const pendingRevision = scheduleTemplatePendingApplyRevision;
                await applyScheduleTemplateRevision({ revision: pendingRevision });
            } else if (Number.isInteger(scheduleTemplatePendingDeleteRevision) && scheduleTemplatePendingDeleteRevision > 0) {
                const pendingRevision = scheduleTemplatePendingDeleteRevision;
                await deleteScheduleTemplateRevision({ revision: pendingRevision, skipConfirmation: true });
            } else {
                await saveScheduleTemplate();
            }
        } catch (error) {
            setScheduleTemplateError(apiErrorMessage(error));
            elements.scheduleTemplateReauthenticatePassword.focus();
        } finally {
            setButtonBusy(elements.confirmScheduleTemplateReauthenticate, false);
        }
    }

    async function applyScheduleTemplateRevision(options = {}) {
        const requestedRevision = Number(options?.revision);
        const selected = Number.isInteger(requestedRevision) && requestedRevision > 0
            ? requestedRevision
            : Number(elements.scheduleTemplateRevisionSelect.value);
        const current = Number(scheduleTemplate?.revision || 0);
        if (scheduleTemplateSaving || !Number.isInteger(selected) || selected < 1 || selected === current) return false;
        setScheduleTemplateError('');
        scheduleTemplatePendingApplyRevision = null;
        scheduleTemplateSaving = true;
        updateScheduleTemplateSaveState();
        setButtonBusy(elements.applyScheduleTemplateRevisionButton, true, t('admin.schedule.applyingBusy', {}, 'Đang áp dụng…'));
        try {
            const applied = await client.call('activateDefaultScheduleTemplateRevision', {
                revision: selected,
                expectedRevision: scheduleTemplateStateRevision()
            });
            scheduleTemplate = cloneScheduleTemplate(applied);
            scheduleTemplateDraft = cloneScheduleTemplate(applied);
            scheduleTemplatePendingApplyRevision = null;
            scheduleTemplateRevisions = await client.call('listDefaultScheduleTemplateRevisions', {}).catch(() => []);
            elements.scheduleTemplateRevisionSelect.value = String(applied.revision || selected);
            elements.scheduleTemplateReason.value = String(applied.revisionName || '');
            setScheduleTemplateReauthenticationPanel(false);
            renderScheduleTemplateEditor();
            const displayRevision = scheduleTemplateDisplayRevision(applied.revision || selected);
            showToast(t('admin.schedule.appliedToast', { revision: displayRevision }, `Đã chuyển Mẫu Tiến độ đang áp dụng sang R${displayRevision}. Không tạo mẫu mới.`), 'success');
            return true;
        } catch (error) {
            if (requiresRecentAuthentication(error)) {
                scheduleTemplatePendingApplyRevision = selected;
                setScheduleTemplateError(t(
                    'admin.schedule.reauthApplyRequired',
                    {},
                    'Phiên xác thực quản trị đã hết hạn. Vui lòng nhập mật khẩu để tiếp tục áp dụng mẫu.'
                ));
                setScheduleTemplateReauthenticationPanel(true);
                elements.scheduleTemplateReauthenticatePassword.focus();
            } else {
                setScheduleTemplateError(apiErrorMessage(error));
            }
            return false;
        } finally {
            scheduleTemplateSaving = false;
            setButtonBusy(elements.applyScheduleTemplateRevisionButton, false);
            updateScheduleTemplateSaveState();
        }
    }

    async function renameScheduleTemplateRevision() {
        const selected = Number(elements.scheduleTemplateRevisionSelect.value);
        if (!Number.isInteger(selected) || selected < 1) return;
        const revisionName = elements.scheduleTemplateReason.value.trim();
        if (revisionName.length > 120) return;
        setButtonBusy(elements.renameScheduleTemplateRevisionButton, true, t('admin.schedule.savingBusy', {}, 'Đang lưu…'));
        try {
            await client.call('renameDefaultScheduleTemplateRevision', { revision: selected, revisionName });
            scheduleTemplateRevisions = await client.call('listDefaultScheduleTemplateRevisions', {}).catch(() => []);
            if (selected === Number(scheduleTemplate?.revision || 0)) {
                scheduleTemplate.revisionName = revisionName;
                scheduleTemplateDraft.revisionName = revisionName;
            }
            renderScheduleTemplateEditor();
            elements.scheduleTemplateRevisionSelect.value = String(selected);
            elements.scheduleTemplateReason.value = revisionName;
            const current = Number(scheduleTemplate?.revision || 0);
            elements.applyScheduleTemplateRevisionButton.disabled = selected === current;
            elements.deleteScheduleTemplateRevisionButton.disabled = selected === current;
            updateScheduleTemplateRevisionNameState();
            showToast(t('admin.schedule.revisionNameSaved', {}, 'Đã lưu tên Mẫu tiến độ.'), 'success');
        } catch (error) {
            setScheduleTemplateError(apiErrorMessage(error));
        } finally {
            setButtonBusy(elements.renameScheduleTemplateRevisionButton, false);
            updateScheduleTemplateRevisionNameState();
        }
    }

    async function deleteScheduleTemplateRevision(options = {}) {
        const requestedRevision = Number(options?.revision);
        const selected = Number.isInteger(requestedRevision) && requestedRevision > 0
            ? requestedRevision
            : Number(elements.scheduleTemplateRevisionSelect.value);
        const current = Number(scheduleTemplate?.revision || 0);
        if (!Number.isInteger(selected) || selected < 1 || selected === current) return;
        const displayRevision = scheduleTemplateDisplayRevision(selected);
        if (!options?.skipConfirmation && !window.confirm(t(
            'admin.schedule.deleteConfirm',
            { revision: displayRevision },
            `Xóa Mẫu Tiến độ R${displayRevision}? Dự án đã tạo không bị ảnh hưởng.`
        ))) return;
        setScheduleTemplateError('');
        try {
            await client.call('deleteDefaultScheduleTemplateRevision', { revision: selected });
            scheduleTemplatePendingDeleteRevision = null;
            scheduleTemplateRevisions = await client.call('listDefaultScheduleTemplateRevisions', {}).catch(() => []);
            renderScheduleTemplateEditor();
            elements.scheduleTemplateReason.value = String(scheduleTemplate?.revisionName || '');
            updateScheduleTemplateRevisionNameState();
            showToast(t(
                'admin.schedule.deletedToast',
                { revision: displayRevision },
                `Đã xóa Mẫu Tiến độ R${displayRevision}. Số Revision hiển thị đã được sắp xếp lại.`
            ), 'success');
            return true;
        } catch (error) {
            if (requiresRecentAuthentication(error)) {
                scheduleTemplatePendingDeleteRevision = selected;
                setScheduleTemplateError(t(
                    'admin.schedule.reauthDeleteRequired',
                    {},
                    'Phiên xác thực quản trị đã hết hạn. Vui lòng nhập mật khẩu để tiếp tục xóa mẫu.'
                ));
                setScheduleTemplateReauthenticationPanel(true);
                elements.scheduleTemplateReauthenticatePassword.focus();
            } else {
                setScheduleTemplateError(apiErrorMessage(error));
            }
            return false;
        }
    }

    function normalizeRolePolicy(raw) {
        const role = normalizeRole(raw?.role);
        return {
            role,
            permissions: [...new Set((Array.isArray(raw?.permissions) ? raw.permissions : [])
                .map(permission => String(permission || '').trim())
                .filter(Boolean))],
            revision: Number.isInteger(raw?.revision) ? raw.revision : 0,
            source: raw?.source === 'custom' ? 'custom' : 'default',
            locked: raw?.locked === true || role === 'owner',
            reason: String(raw?.reason || ''),
            updatedAt: normalizeDate(raw?.updatedAt),
            updatedBy: String(raw?.updatedBy || '')
        };
    }

    function selectedRolePolicy() {
        return rolePolicies.get(selectedPolicyRole) || null;
    }

    function rolePolicyIsDirty() {
        const policy = selectedRolePolicy();
        if (!policy || policy.locked) return false;
        const saved = [...policy.permissions].sort();
        const draft = [...draftPolicyPermissions].sort();
        return saved.length !== draft.length || saved.some((permission, index) => permission !== draft[index]);
    }

    function updateRolePolicySaveState() {
        const policy = selectedRolePolicy();
        const count = draftPolicyPermissions.size;
        elements.rolePolicyPermissionCount.textContent = `${count} quyền`;
        elements.saveRolePolicyButton.disabled = !policy || policy.locked || !rolePolicyIsDirty();
    }

    function selectRolePolicy(role) {
        const normalizedRole = normalizeRole(role);
        const policy = rolePolicies.get(normalizedRole);
        if (!policy) return;
        if (
            normalizedRole !== selectedPolicyRole &&
            rolePolicyIsDirty() &&
            !window.confirm('Bỏ các thay đổi quyền chưa lưu của vai trò hiện tại?')
        ) return;
        selectedPolicyRole = normalizedRole;
        draftPolicyPermissions = new Set(policy.permissions);
        elements.rolePolicyReason.value = '';
        elements.rolePolicySaveError.hidden = true;
        elements.rolePolicyReauthenticatePanel.hidden = true;
        renderRolePolicyEditor();
    }

    function renderRolePolicyRail() {
        const buttons = ROLE_ORDER.map(role => {
            const policy = rolePolicies.get(role);
            if (!policy) return null;
            const button = document.createElement('button');
            button.type = 'button';
            button.className = `admin-role-policy-button${role === selectedPolicyRole ? ' is-active' : ''}`;
            button.setAttribute('aria-pressed', String(role === selectedPolicyRole));
            const copy = document.createElement('span');
            const title = document.createElement('strong');
            title.textContent = roleLabel(role);
            const source = document.createElement('small');
            source.textContent = policy.locked
                ? 'Quyền hệ thống'
                : policy.source === 'custom' ? `Đã tùy chỉnh · v${policy.revision}` : 'Mặc định';
            copy.append(title, source);
            const count = document.createElement('span');
            count.textContent = String(policy.permissions.length);
            button.append(copy, count);
            button.addEventListener('click', () => selectRolePolicy(role));
            return button;
        }).filter(Boolean);
        elements.rolePolicyRoleList.replaceChildren(...buttons);
    }

    function renderRolePermissionOption(item, policy) {
        const label = document.createElement('label');
        label.className = 'admin-permission-option';
        const switchWrap = document.createElement('span');
        switchWrap.className = 'admin-permission-switch';
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.value = item.id;
        input.checked = draftPolicyPermissions.has(item.id);
        input.disabled = policy.locked || item.locked === true || item.ownerOnly === true;
        input.setAttribute('aria-label', item.label);
        const track = document.createElement('span');
        switchWrap.append(input, track);
        const copy = document.createElement('span');
        const title = document.createElement('strong');
        title.textContent = item.label;
        const description = document.createElement('small');
        description.textContent = item.description;
        copy.append(title, description);
        label.append(switchWrap, copy);
        input.addEventListener('change', () => {
            if (input.checked) draftPolicyPermissions.add(item.id);
            else draftPolicyPermissions.delete(item.id);
            updateRolePolicySaveState();
        });
        return label;
    }

    function renderRolePolicyEditor() {
        const policy = selectedRolePolicy();
        if (!policy) return;
        renderRolePolicyRail();
        elements.rolePolicySelectedEyebrow.textContent = policy.locked
            ? 'Vai trò hệ thống · Không thể sửa'
            : policy.source === 'custom' ? `Chính sách tùy chỉnh · Revision ${policy.revision}` : 'Chính sách mặc định';
        elements.rolePolicySelectedTitle.textContent = roleLabel(policy.role);
        elements.rolePolicySelectedDescription.textContent = ROLE_DESCRIPTIONS[policy.role] || '';
        elements.rolePolicyGuardrail.hidden = false;

        const groups = new Map();
        rolePolicyCatalog.forEach(item => {
            if (!groups.has(item.group)) {
                groups.set(item.group, { label: item.groupLabel, items: [] });
            }
            groups.get(item.group).items.push(item);
        });
        const groupElements = [...groups.values()].map(group => {
            const section = document.createElement('section');
            section.className = 'admin-permission-group';
            const heading = document.createElement('h4');
            heading.textContent = group.label;
            const options = document.createElement('div');
            options.className = 'admin-permission-options';
            options.replaceChildren(...group.items.map(item => renderRolePermissionOption(item, policy)));
            section.append(heading, options);
            return section;
        });
        elements.rolePolicyPermissionGroups.replaceChildren(...groupElements);
        updateRolePolicySaveState();
    }

    async function loadRolePolicies() {
        if (!hasCurrentPermission('role_policy.manage')) return;
        elements.rolePolicyLoadingState.hidden = false;
        elements.rolePolicyErrorState.hidden = true;
        elements.rolePolicyEditor.hidden = true;
        setButtonBusy(elements.refreshRolePoliciesButton, true, 'Đang tải…');
        try {
            const result = await client.call('listRolePolicies', {});
            rolePolicyCatalog = Array.isArray(result?.catalog) ? result.catalog : [];
            rolePolicies = new Map(
                (Array.isArray(result?.policies) ? result.policies : [])
                    .map(normalizeRolePolicy)
                    .map(policy => [policy.role, policy])
            );
            if (!rolePolicyCatalog.length || ROLE_ORDER.some(role => !rolePolicies.has(role))) {
                throw new Error('Dữ liệu chính sách quyền không đầy đủ.');
            }
            rolePoliciesLoaded = true;
            if (!rolePolicies.has(selectedPolicyRole)) selectedPolicyRole = 'admin';
            draftPolicyPermissions = new Set(rolePolicies.get(selectedPolicyRole).permissions);
            elements.rolePolicyReason.value = '';
            elements.rolePolicyLoadingState.hidden = true;
            elements.rolePolicyEditor.hidden = false;
            renderRolePolicyEditor();
        } catch (error) {
            rolePoliciesLoaded = false;
            elements.rolePolicyLoadingState.hidden = true;
            elements.rolePolicyErrorMessage.textContent = apiErrorMessage(error);
            elements.rolePolicyErrorState.hidden = false;
        } finally {
            setButtonBusy(elements.refreshRolePoliciesButton, false);
        }
    }

    function showRolePolicyError(message) {
        elements.rolePolicySaveError.querySelector('span').textContent = String(message || '');
        elements.rolePolicySaveError.hidden = false;
    }

    async function saveSelectedRolePolicy() {
        const policy = selectedRolePolicy();
        if (!policy || policy.locked || !rolePolicyIsDirty()) return;
        const reason = elements.rolePolicyReason.value.trim();
        if (reason.length < 5 || reason.length > 500) {
            showRolePolicyError('Vui lòng nhập lý do thay đổi từ 5 đến 500 ký tự.');
            elements.rolePolicyReason.focus();
            return;
        }
        elements.rolePolicySaveError.hidden = true;
        setButtonBusy(elements.saveRolePolicyButton, true, 'Đang lưu…');
        try {
            const result = await client.call('updateRolePolicy', {
                role: policy.role,
                permissions: [...draftPolicyPermissions],
                expectedRevision: policy.revision,
                reason
            });
            const updated = normalizeRolePolicy(result);
            rolePolicies.set(updated.role, updated);
            draftPolicyPermissions = new Set(updated.permissions);
            elements.rolePolicyReason.value = '';
            renderRolePolicyEditor();
            showToast(
                `Đã lưu quyền ${roleLabel(updated.role)}. Áp dụng cho ${Number(result?.affectedMemberCount || 0)} thành viên.`,
                'success'
            );
        } catch (error) {
            const message = apiErrorMessage(error);
            showRolePolicyError(message);
            if (
                String(error?.code || '') === 'api/failed-precondition' &&
                String(error?.message || error?.details?.message || '').toLocaleLowerCase('vi').includes('xác thực lại')
            ) {
                elements.rolePolicyReauthenticatePanel.hidden = false;
                elements.rolePolicyReauthenticatePassword.focus();
            }
        } finally {
            setButtonBusy(elements.saveRolePolicyButton, false);
            updateRolePolicySaveState();
        }
    }

    function showMemberLoadError(error) {
        elements.memberLoadingState.hidden = true;
        elements.memberTablePanel.hidden = true;
        elements.memberEmptyState.hidden = true;
        elements.memberErrorMessage.textContent = apiErrorMessage(error);
        elements.memberErrorState.hidden = false;
    }

    async function loadMembers() {
        const requestToken = ++memberListRequestToken;
        const expectedUid = String(currentUser?.uid || '');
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
                const result = await client.call('listWorkspaceMembers', { pageSize: MEMBER_LIST_PAGE_SIZE, cursor });
                rawMembers.push(...(Array.isArray(result?.members) ? result.members : []));
                cursor = result?.nextCursor || null;
                pageCount += 1;
            } while (cursor && pageCount < 20);
            if (requestToken !== memberListRequestToken || expectedUid !== String(currentUser?.uid || '')) return;
            members = rawMembers.map(normalizeMember).filter(member => member.uid && member.email)
                .sort((a, b) => a.displayName.localeCompare(b.displayName, 'vi'));
            renderMembers();
        } catch (error) {
            if (requestToken !== memberListRequestToken || expectedUid !== String(currentUser?.uid || '')) return;
            showMemberLoadError(error);
        } finally {
            if (requestToken === memberListRequestToken) setButtonBusy(elements.refreshMembersButton, false);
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
        const requestToken = ++authorizationToken;
        currentUser = user;
        try {
            const session = await client.bootstrapSession();
            if (requestToken !== authorizationToken || String(currentUser?.uid || '') !== String(user?.uid || '')) return;
            currentMember = memberFromSession(session);
            const canManageMembers = hasCurrentPermission('member.manage');
            const canManagePolicies = hasCurrentPermission('role_policy.manage');
            const canManageScheduleTemplate = hasCurrentPermission('schedule.template.manage');
            const canManageGovernance = [
                'roadmap.manage', 'notification.manage', 'ai.governance.manage', 'organization.structure.manage',
                'project.access.manage', 'audit.view', 'analytics.view'
            ].some(hasCurrentPermission);
            if ((!canManageMembers && !canManagePolicies && !canManageScheduleTemplate && !canManageGovernance) || currentMember.status !== 'active') {
                window.location.replace('/app');
                return;
            }
            renderCurrentUser();
            elements.rolePermissionAdminTab.hidden = !canManagePolicies;
            elements.memberAdminTab.hidden = !canManageMembers;
            elements.scheduleTemplateAdminTab.hidden = !canManageScheduleTemplate;
            elements.governanceAdminTab.hidden = !canManageGovernance;
            switchAdminSection(canManageMembers ? 'members' : canManageScheduleTemplate ? 'schedule-template' : canManageGovernance ? 'governance' : 'permissions');
            if (canManageMembers) await loadMembers();
        } catch (error) {
            if (requestToken === authorizationToken) showMemberLoadError(error);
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

        const reauthenticationRequired = !elements.createMemberReauthenticatePanel.hidden;
        const reauthenticationPassword = elements.createMemberReauthenticatePassword.value;
        if (reauthenticationRequired && !reauthenticationPassword) {
            elements.createMemberReauthenticatePassword.reportValidity();
            elements.createMemberReauthenticatePassword.focus();
            return;
        }

        const operationToken = ++createMemberOperationToken;
        setButtonBusy(elements.createMemberSubmit, true, 'Đang tạo…');
        try {
            if (reauthenticationRequired) {
                setButtonBusy(elements.createMemberSubmit, true, t('admin.members.create.reauthBusy', {}, 'Đang xác thực…'));
                try {
                    await client.reauthenticateWithPassword(reauthenticationPassword);
                } finally {
                    elements.createMemberReauthenticatePassword.value = '';
                }
                if (operationToken !== createMemberOperationToken) return;
                resetCreateMemberReauthentication();
                setButtonBusy(elements.createMemberSubmit, true, 'Đang tạo…');
            }
            const result = await client.call('createWorkspaceMember', payload);
            if (operationToken !== createMemberOperationToken) return;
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
            if (operationToken !== createMemberOperationToken) return;
            if (requiresRecentAuthentication(error)) {
                elements.createMemberError.querySelector('span').textContent = t(
                    'admin.members.create.reauthRequired',
                    {},
                    'Phiên xác thực quản trị đã hết hạn. Nhập mật khẩu hiện tại để xác thực và tiếp tục thêm người dùng.'
                );
                elements.createMemberReauthenticatePassword.disabled = false;
                elements.createMemberReauthenticatePanel.hidden = false;
                window.setTimeout(() => elements.createMemberReauthenticatePassword.focus(), 50);
            } else {
                elements.createMemberError.querySelector('span').textContent = apiErrorMessage(error);
            }
            elements.createMemberError.hidden = false;
        } finally {
            if (operationToken === createMemberOperationToken) {
                setButtonBusy(elements.createMemberSubmit, false);
            }
        }
    }

    function resetCreateMemberReauthentication() {
        elements.createMemberReauthenticatePassword.value = '';
        elements.createMemberReauthenticatePassword.disabled = true;
        elements.createMemberReauthenticatePanel.hidden = true;
    }

    function invalidateCreateMemberOperation() {
        createMemberOperationToken += 1;
        resetCreateMemberReauthentication();
        setButtonBusy(elements.createMemberSubmit, false);
    }

    function openCreateMemberDialog() {
        createMemberOperationToken += 1;
        elements.createMemberForm.reset();
        resetCreateMemberReauthentication();
        setButtonBusy(elements.createMemberSubmit, false);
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
            [item.line, item.displayName, item.email, roleLabel(item.role)].forEach(value => {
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
            if (failed > 0) {
                const failedItems = Array.isArray(result?.results)
                    ? result.results.filter(item => item?.status === 'failed')
                    : [];
                const details = failedItems.slice(0, 8).map(importFailureMessage).join(' · ');
                const remaining = Math.max(0, failedItems.length - 8);
                elements.csvImportError.querySelector('span').textContent = [
                    `Đã xử lý ${validRows.length} dòng; ${failed} dòng không thể tạo.`,
                    details,
                    remaining > 0 ? `Còn ${remaining} dòng lỗi khác.` : '',
                    'Bạn có thể sửa tệp rồi nhập lại.'
                ].filter(Boolean).join(' ');
                elements.csvImportError.hidden = false;
                elements.csvFileSummary.textContent = `${validRows.length} dòng đã xử lý · ${failed} dòng lỗi`;
                await loadMembers();
                return;
            }
            closeDialog(elements.importMembersDialog);
            showToast(
                `Đã thêm ${validRows.length} người dùng và gửi email thiết lập.`,
                'success'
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
        resetMemberAvatarEditor(member, manageable);
        elements.reauthenticateMemberAction.disabled = !manageable;
        setMemberReauthenticationPanel(false);
        elements.resendSetupAction.disabled = !manageable || member.status !== 'pending';
        elements.revokeSessionsAction.disabled = !manageable;
        const isPending = member.status === 'pending';
        const mayActivate = isPending && currentMember?.role === 'owner';
        elements.toggleMemberStatusAction.hidden = isPending && !mayActivate;
        elements.toggleMemberStatusAction.disabled =
            !manageable || member.uid === currentUser.uid || (isPending && !mayActivate);
        if (isPending) {
            elements.toggleMemberStatusTitle.textContent = 'Kích hoạt tài khoản';
            elements.toggleMemberStatusDescription.textContent = 'Cho phép người dùng đăng nhập và nhận phân công ngay.';
        } else if (member.status === 'suspended') {
            elements.toggleMemberStatusTitle.textContent = 'Mở khóa tài khoản';
            elements.toggleMemberStatusDescription.textContent = 'Cho phép người dùng đăng nhập lại workspace.';
        } else {
            elements.toggleMemberStatusTitle.textContent = 'Khóa tài khoản';
            elements.toggleMemberStatusDescription.textContent = 'Ngăn đăng nhập và thu hồi phiên hiện tại.';
        }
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

    async function prepareMemberAvatarSelection() {
        const file = elements.memberAvatarFileInput.files?.[0];
        if (!file || !selectedMember || !canManage(selectedMember)) return;
        const selectedUid = selectedMember.uid;
        elements.memberActionError.hidden = true;
        pendingMemberAvatarImageData = '';
        elements.saveMemberAvatar.disabled = true;
        setButtonBusy(elements.chooseMemberAvatar, true, 'Đang tối ưu…');
        try {
            const imageData = await window.DLegalProfileAvatar?.prepareImage?.(file, {
                maxImageDataChars: window.DLegalProfileAvatar?.MAX_LISTED_IMAGE_DATA_CHARS || 24000,
            });
            const normalizedImageData = normalizeMemberAvatarImage(imageData);
            if (!normalizedImageData) {
                throw new Error('Không thể tối ưu ảnh về dung lượng an toàn. Vui lòng chọn ảnh khác.');
            }
            if (!selectedMember || selectedMember.uid !== selectedUid) return;
            pendingMemberAvatarImageData = normalizedImageData;
            elements.memberAvatarFileSummary.textContent = `Đã chọn: ${String(file.name || 'ảnh đại diện').slice(0, 120)}`;
            setMemberAvatarPreview(selectedMember, normalizedImageData);
            elements.saveMemberAvatar.disabled = false;
        } catch (error) {
            elements.memberAvatarFileInput.value = '';
            setMemberAvatarPreview(selectedMember);
            elements.memberAvatarFileSummary.textContent = 'JPG, PNG hoặc WebP, tối đa 5 MB.';
            elements.memberActionError.querySelector('span').textContent = apiErrorMessage(error);
            elements.memberActionError.hidden = false;
        } finally {
            setButtonBusy(elements.chooseMemberAvatar, false);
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
        elements.chooseMemberAvatar.addEventListener('click', () => {
            elements.memberAvatarFileInput.click();
        });
        elements.memberAvatarFileInput.addEventListener('change', prepareMemberAvatarSelection);
        elements.saveMemberAvatar.addEventListener('click', () => {
            if (!pendingMemberAvatarImageData) return;
            runMemberAction(
                elements.saveMemberAvatar,
                () => client.call('saveMemberAvatar', {
                    uid: selectedMember.uid,
                    imageData: pendingMemberAvatarImageData,
                }),
                'Đã cập nhật ảnh đại diện.'
            );
        });
        elements.removeMemberAvatar.addEventListener('click', () => {
            const member = selectedMember;
            if (!member?.avatarPresent) return;
            askConfirmation({
                title: 'Bỏ ảnh đại diện',
                subtitle: member.email,
                message: 'Ảnh đại diện sẽ được bỏ và danh sách sẽ hiển thị chữ viết tắt thay thế.',
                label: 'Bỏ ảnh',
                requireReason: false,
                action: () => runMemberAction(
                    elements.removeMemberAvatar,
                    () => client.call('removeMemberAvatar', { uid: member.uid }),
                    'Đã bỏ ảnh đại diện.'
                )
            });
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
                message: `Vai trò sẽ đổi từ ${roleLabel(member.role)} sang ${roleLabel(role)}. Các phiên hiện tại sẽ bị thu hồi.`,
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
                'Đã gửi lại email kích hoạt.'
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
            const isFirstActivation = member.status === 'pending';
            const nextStatus = member.status === 'active' ? 'suspended' : 'active';
            askConfirmation({
                title: nextStatus === 'suspended'
                    ? 'Khóa tài khoản'
                    : isFirstActivation ? 'Kích hoạt tài khoản' : 'Mở khóa tài khoản',
                subtitle: member.email,
                message: nextStatus === 'suspended'
                    ? 'Người dùng sẽ không thể đăng nhập; các phiên hiện tại cũng sẽ bị thu hồi.'
                    : isFirstActivation
                        ? 'Người dùng sẽ được kích hoạt ngay và có thể nhận phân công theo vai trò hiện tại.'
                        : 'Người dùng sẽ được phép đăng nhập lại theo vai trò hiện tại.',
                label: nextStatus === 'suspended'
                    ? 'Khóa tài khoản'
                    : isFirstActivation ? 'Kích hoạt' : 'Mở khóa',
                requireReason: !isFirstActivation,
                action: reason => runMemberAction(
                    elements.toggleMemberStatusAction,
                    () => client.call('setMemberStatus', {
                        uid: member.uid,
                        status: nextStatus,
                        reason: isFirstActivation ? 'Owner kích hoạt tài khoản' : reason
                    }),
                    nextStatus === 'suspended'
                        ? 'Đã khóa tài khoản.'
                        : isFirstActivation ? 'Đã kích hoạt tài khoản.' : 'Đã mở khóa tài khoản.'
                )
            });
        });
    }

    function bindEvents() {
        elements.memberAdminTab.addEventListener('click', () => switchAdminSection('members'));
        elements.rolePermissionAdminTab.addEventListener('click', () => switchAdminSection('permissions'));
        elements.scheduleTemplateAdminTab.addEventListener('click', () => switchAdminSection('schedule-template'));
        elements.scheduleTemplateSubtab.addEventListener('click', () => {
            elements.scheduleTemplateSubtab.classList.add('is-active');
            elements.scheduleTemplateSubtab.setAttribute('aria-selected', 'true');
            elements.roadmapTemplateSubtab.classList.remove('is-active');
            elements.roadmapTemplateSubtab.setAttribute('aria-selected', 'false');
            elements.scheduleTemplateSubpanel.hidden = false;
            elements.roadmapTemplateSubpanel.hidden = true;
        });
        elements.roadmapTemplateSubtab.addEventListener('click', () => {
            elements.roadmapTemplateSubtab.classList.add('is-active');
            elements.roadmapTemplateSubtab.setAttribute('aria-selected', 'true');
            elements.scheduleTemplateSubtab.classList.remove('is-active');
            elements.scheduleTemplateSubtab.setAttribute('aria-selected', 'false');
            elements.scheduleTemplateSubpanel.hidden = true;
            elements.roadmapTemplateSubpanel.hidden = false;
            window.DLegalGovernance?.openRoadmapEditor(elements.roadmapTemplateRoot);
        });
        elements.governanceAdminTab.addEventListener('click', () => switchAdminSection('governance'));
        elements.refreshRolePoliciesButton.addEventListener('click', loadRolePolicies);
        elements.saveRolePolicyButton.addEventListener('click', saveSelectedRolePolicy);
        elements.refreshScheduleTemplateButton.addEventListener('click', loadScheduleTemplate);
        elements.saveScheduleTemplateButton.addEventListener('click', saveScheduleTemplate);
        elements.confirmScheduleTemplateReauthenticate.addEventListener('click', reauthenticateAndSaveScheduleTemplate);
        elements.applyScheduleTemplateRevisionButton.addEventListener('click', applyScheduleTemplateRevision);
        elements.deleteScheduleTemplateRevisionButton.addEventListener('click', deleteScheduleTemplateRevision);
        elements.renameScheduleTemplateRevisionButton.addEventListener('click', renameScheduleTemplateRevision);
        elements.scheduleTemplateReason.addEventListener('input', updateScheduleTemplateRevisionNameState);
        elements.scheduleTemplateRevisionSelect.addEventListener('change', () => {
            const selected = Number(elements.scheduleTemplateRevisionSelect.value);
            const current = Number(scheduleTemplate?.revision || 0);
            elements.applyScheduleTemplateRevisionButton.disabled = !selected || selected === current;
            elements.deleteScheduleTemplateRevisionButton.disabled = !selected || selected === current || selected < 1;
            elements.scheduleTemplateReason.value = String(scheduleTemplateRevisionItem(selected)?.revisionName || '');
            updateScheduleTemplateRevisionNameState();
        });
        elements.scheduleTemplateAddStepButton.addEventListener('click', openScheduleTemplateAddStepDialog);
        elements.scheduleTemplateAddStepForm.addEventListener('submit', addScheduleTemplateCustomStep);
        elements.scheduleTemplateAnchor.addEventListener('change', () => {
            if (!scheduleTemplateDraft) return;
            scheduleTemplateDraft.anchorStepId = elements.scheduleTemplateAnchor.value;
            setScheduleTemplateError('');
            renderScheduleTemplateEditor();
        });
        elements.scheduleTemplateRoadmapRevisionSelect.addEventListener('change', () => {
            if (!scheduleTemplateDraft) return;
            scheduleTemplateDraft.roadmapRevision = Number(elements.scheduleTemplateRoadmapRevisionSelect.value);
            setScheduleTemplateError('');
            renderScheduleTemplateEditor();
        });
        elements.scheduleTemplateConfigTab.addEventListener('click', () => {
            scheduleTemplateMobileView = 'config';
            renderScheduleTemplateEditor();
        });
        elements.scheduleTemplateGanttTab.addEventListener('click', () => {
            scheduleTemplateMobileView = 'gantt';
            renderScheduleTemplateEditor();
        });
        elements.confirmRolePolicyReauthenticate.addEventListener('click', async () => {
            const password = elements.rolePolicyReauthenticatePassword.value;
            if (!password) {
                elements.rolePolicyReauthenticatePassword.reportValidity();
                elements.rolePolicyReauthenticatePassword.focus();
                return;
            }
            elements.rolePolicySaveError.hidden = true;
            setButtonBusy(elements.confirmRolePolicyReauthenticate, true, 'Đang xác thực…');
            try {
                await client.reauthenticateWithPassword(password);
                elements.rolePolicyReauthenticatePassword.value = '';
                elements.rolePolicyReauthenticatePanel.hidden = true;
                showToast('Đã xác thực lại. Bạn có thể lưu thay đổi quyền.', 'success');
            } catch (error) {
                showRolePolicyError(apiErrorMessage(error));
                elements.rolePolicyReauthenticatePassword.focus();
            } finally {
                setButtonBusy(elements.confirmRolePolicyReauthenticate, false);
            }
        });
        elements.openCreateMemberDialog.addEventListener('click', openCreateMemberDialog);
        elements.openImportDialog.addEventListener('click', resetImportDialog);
        elements.createMemberForm.addEventListener('submit', createMember);
        elements.createMemberDialog.addEventListener('close', invalidateCreateMemberOperation);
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
        document.addEventListener('dlegal:locale-change', () => {
            if (currentMember) renderCurrentUser();
            renderMembers();
            if (rolePoliciesLoaded) renderRolePolicyEditor();
            if (scheduleTemplateLoaded) renderScheduleTemplateEditor();
        });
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
