(function () {
    let currentState = {
        phase: 'checking-auth',
        canRead: false,
        canEdit: false,
        canAdmin: false,
        role: '',
        user: null,
        stale: false,
        error: ''
    };
    let avatarLoadedUid = '';
    let avatarLoadingUid = '';
    let avatarLoadSequence = 0;

    const byId = id => document.getElementById(id);
    const ROLE_LABELS = Object.freeze({
        owner: 'Owner',
        admin: 'Admin',
        moderator: 'Moderator',
        editor: 'Editor',
        viewer: 'Viewer'
    });
    const roleLabel = role => window.DLegalI18n?.t?.(`role.${role}`, {}, ROLE_LABELS[role] || role) || ROLE_LABELS[role] || role;

    function getAuthErrorMessage(error) {
        const code = String(error?.code || '');
        const messages = {
            'auth/popup-closed-by-user': 'Cửa sổ đăng nhập đã được đóng trước khi hoàn tất.',
            'auth/popup-blocked': 'Trình duyệt đang chặn cửa sổ đăng nhập. Hãy cho phép popup rồi thử lại.',
            'auth/unauthorized-domain': 'Tên miền này chưa được Firebase cho phép đăng nhập.',
            'auth/operation-not-allowed': 'Phương thức đăng nhập Google chưa được bật.',
            'auth/network-request-failed': 'Không thể kết nối tới dịch vụ đăng nhập. Hãy kiểm tra mạng.'
        };
        return messages[code] || error?.message || 'Không thể đăng nhập. Vui lòng thử lại.';
    }

    function setModalError(message = '') {
        const element = byId('authModalError');
        if (!element) return;
        element.textContent = message;
        element.hidden = !message;
    }

    function setPasswordChangeStatus(message = '', type = '') {
        const element = byId('authPasswordChangeStatus');
        if (!element) return;
        element.textContent = message;
        element.hidden = !message;
        element.classList.toggle('is-error', type === 'error');
        element.classList.toggle('is-success', type === 'success');
    }

    function initials(user) {
        const source = String(user?.displayName || user?.email?.split('@')[0] || 'U').trim();
        const parts = source.split(/\s+/).filter(Boolean);
        const selected = parts.length > 1 ? [parts[0], parts.at(-1)] : parts;
        return selected.map(part => part.charAt(0).toLocaleUpperCase('vi')).join('').slice(0, 2) || 'U';
    }

    function setAvatarStatus(message = '', type = '') {
        const status = byId('authAvatarStatus');
        if (!status) return;
        status.textContent = message;
        status.classList.toggle('is-error', type === 'error');
        status.classList.toggle('is-success', type === 'success');
    }

    function setAvatarVisual(imageData = '', user = currentState.user) {
        const hasImage = Boolean(imageData);
        ['headerAccountAvatarImage', 'authAccountAvatarImage'].forEach(id => {
            const image = byId(id);
            if (!image) return;
            if (hasImage) image.src = imageData;
            else image.removeAttribute('src');
            image.hidden = !hasImage;
        });
        ['headerAccountAvatarFallback', 'authAccountAvatarFallback'].forEach(id => {
            const fallback = byId(id);
            if (!fallback) return;
            fallback.textContent = user ? initials(user) : '';
            fallback.hidden = hasImage;
        });
        const removeButton = byId('authAvatarRemoveBtn');
        if (removeButton) removeButton.hidden = !hasImage;
    }

    function setAvatarBusy(isBusy) {
        const uploadButton = byId('authAvatarUploadBtn');
        const removeButton = byId('authAvatarRemoveBtn');
        const input = byId('authAvatarInput');
        if (uploadButton) {
            uploadButton.disabled = Boolean(isBusy);
            uploadButton.innerHTML = isBusy
                ? '<i class="fa-solid fa-spinner fa-spin"></i> Đang lưu'
                : '<i class="fa-solid fa-camera"></i> Chọn ảnh';
        }
        if (removeButton) removeButton.disabled = Boolean(isBusy);
        if (input) input.disabled = Boolean(isBusy);
    }

    async function loadAvatar(user) {
        const uid = String(user?.uid || '');
        if (!uid) {
            avatarLoadSequence += 1;
            avatarLoadedUid = '';
            avatarLoadingUid = '';
            setAvatarVisual('', user);
            setAvatarStatus('');
            return;
        }
        if (avatarLoadedUid === uid) {
            ['headerAccountAvatarFallback', 'authAccountAvatarFallback'].forEach(id => {
                const fallback = byId(id);
                if (fallback) fallback.textContent = initials(user);
            });
            return;
        }
        if (avatarLoadingUid === uid) return;
        const sequence = ++avatarLoadSequence;
        avatarLoadingUid = uid;
        setAvatarVisual('', user);
        setAvatarStatus('');
        try {
            const imageData = await window.DLegalProfileAvatar?.loadOwnAvatar?.(uid);
            if (sequence !== avatarLoadSequence || uid !== String(currentState.user?.uid || '')) return;
            setAvatarVisual(imageData || '', user);
            avatarLoadedUid = uid;
        } catch (error) {
            if (sequence !== avatarLoadSequence) return;
            avatarLoadedUid = '';
            console.warn('Không thể tải ảnh đại diện.', error);
            setAvatarStatus('Chưa thể tải ảnh đại diện. Bạn có thể thử chọn ảnh mới.', 'error');
        } finally {
            if (sequence === avatarLoadSequence) avatarLoadingUid = '';
        }
    }

    async function uploadAvatar(file) {
        if (!file || !currentState.user) return;
        const expectedUid = String(currentState.user.uid || '');
        setAvatarBusy(true);
        setAvatarStatus('Đang xử lý ảnh…');
        try {
            const imageData = await window.DLegalProfileAvatar.prepareImage(file);
            if (expectedUid !== String(currentState.user?.uid || '')) return;
            setAvatarStatus('Đang lưu ảnh đại diện…');
            await window.DLegalProfileAvatar.saveOwnAvatar(imageData, expectedUid);
            if (expectedUid !== String(currentState.user?.uid || '')) return;
            avatarLoadedUid = String(currentState.user.uid || '');
            setAvatarVisual(imageData, currentState.user);
            setAvatarStatus('Đã cập nhật ảnh đại diện.', 'success');
        } catch (error) {
            if (expectedUid !== String(currentState.user?.uid || '')) return;
            setAvatarStatus(error?.message || 'Không thể cập nhật ảnh đại diện.', 'error');
        } finally {
            const input = byId('authAvatarInput');
            if (input) input.value = '';
            setAvatarBusy(false);
        }
    }

    async function removeAvatar() {
        if (!currentState.user) return;
        const expectedUid = String(currentState.user.uid || '');
        setAvatarBusy(true);
        setAvatarStatus('Đang xóa ảnh đại diện…');
        try {
            await window.DLegalProfileAvatar.removeOwnAvatar(expectedUid);
            if (expectedUid !== String(currentState.user?.uid || '')) return;
            setAvatarVisual('', currentState.user);
            setAvatarStatus('Đã xóa ảnh đại diện.', 'success');
        } catch (error) {
            if (expectedUid !== String(currentState.user?.uid || '')) return;
            setAvatarStatus(error?.message || 'Không thể xóa ảnh đại diện.', 'error');
        } finally {
            setAvatarBusy(false);
        }
    }

    function setBusy(isBusy) {
        [byId('authSignInBtn'), byId('projectSignInBtn'), byId('projectRetryBtn')]
            .filter(Boolean)
            .forEach(button => {
                button.disabled = isBusy;
            });
        const signInButton = byId('authSignInBtn');
        if (signInButton) {
            signInButton.innerHTML = isBusy
                ? '<i class="fa-solid fa-spinner fa-spin"></i> Đang đăng nhập...'
                : '<i class="fa-brands fa-google"></i> Đăng nhập bằng Google';
        }
    }

    function openModal() {
        const modal = byId('authModal');
        if (!modal) return;
        setModalError('');
        modal.classList.add('is-open');
        modal.setAttribute('aria-hidden', 'false');
        if (currentState.phase === 'ready' && currentState.canRead) {
            void loadAvatar(currentState.user);
        }
        window.setTimeout(() => {
            const target = currentState.user ? byId('authSignOutBtn') : byId('authSignInBtn');
            target?.focus();
        }, 0);
    }

    function closeModal() {
        const modal = byId('authModal');
        if (!modal) return;
        modal.classList.remove('is-open');
        modal.setAttribute('aria-hidden', 'true');
        byId('headerAccountBtn')?.focus();
    }

    function signIn() {
        window.location.assign('/?continue=/app');
    }

    async function signOut() {
        const button = byId('authSignOutBtn');
        if (button) button.disabled = true;
        setModalError('');
        try {
            await window.dLegalCloudStore?.signOut();
            closeModal();
            window.location.replace('/');
        } catch (error) {
            setModalError(error?.message || 'Không thể đăng xuất. Vui lòng thử lại.');
        } finally {
            if (button) button.disabled = false;
        }
    }

    async function requestPasswordChange() {
        const button = byId('authChangePasswordBtn');
        const email = String(currentState.user?.email || '').trim();
        if (!email) return;
        if (button) button.disabled = true;
        setModalError('');
        setPasswordChangeStatus('Đang gửi email đổi mật khẩu…');
        try {
            await window.DLegalAuthClient?.sendPasswordReset(email);
            setPasswordChangeStatus('Đã gửi email đổi mật khẩu. Hãy mở email để thiết lập mật khẩu mới.', 'success');
        } catch (error) {
            setPasswordChangeStatus(error?.message || 'Chưa thể gửi email đổi mật khẩu. Vui lòng thử lại.', 'error');
        } finally {
            if (button) button.disabled = false;
        }
    }

    async function retry() {
        const button = byId('projectRetryBtn');
        if (button) button.disabled = true;
        try {
            await window.dLegalProjectSync?.retry();
        } finally {
            if (button) button.disabled = false;
        }
    }

    function getPhaseContent(state) {
        if (state.phase === 'signed-out') {
            return {
                icon: 'fa-solid fa-lock',
                title: 'Đăng nhập để xem dữ liệu dự án',
                message: 'Dùng email công ty đã được Owner hoặc Admin cấp quyền.',
                showSignIn: false,
                showRetry: false
            };
        }
        if (state.phase === 'forbidden') {
            return {
                icon: 'fa-solid fa-user-lock',
                title: 'Tài khoản chưa được cấp quyền',
                message: `${state.user?.email || 'Tài khoản hiện tại'} chưa có quyền truy cập workspace DLegal.`,
                showSignIn: false,
                showRetry: false
            };
        }
        if (state.phase === 'error') {
            return {
                icon: 'fa-solid fa-triangle-exclamation',
                title: 'Chưa thể tải dữ liệu dự án',
                message: state.error || 'Kết nối Firestore chưa thành công. Dữ liệu không bị thay đổi.',
                showSignIn: false,
                showRetry: true
            };
        }
        return {
            icon: 'fa-solid fa-spinner fa-spin',
            title: state.phase === 'loading' ? 'Đang tải dữ liệu dự án' : 'Đang kiểm tra phiên đăng nhập',
            message: state.phase === 'loading'
                ? 'Đang xác minh quyền và tải dữ liệu trực tiếp từ Firestore.'
                : 'Hệ thống đang kết nối an toàn tới dữ liệu dự án trên Firestore.',
            showSignIn: false,
            showRetry: false
        };
    }

    function setState(nextState) {
        currentState = { ...currentState, ...nextState };
        const isReady = currentState.phase === 'ready' && currentState.canRead;
        const gate = byId('projectAccessGate');
        const dashboard = byId('trackerDashboardView');
        const detailView = byId('trackerProjectDetailView');
        const createPanel = byId('trackerCreatePanel');
        const accountLabel = byId('headerAccountLabel');
        const accountButton = byId('headerAccountBtn');
        const accountCard = byId('authAccountCard');
        const signInButton = byId('authSignInBtn');
        const signOutButton = byId('authSignOutBtn');
        const changePasswordButton = byId('authChangePasswordBtn');
        const adminUsersLink = byId('authAdminUsersLink');
        const avatarEditor = byId('authAvatarEditor');
        document.body.classList.toggle('dlegal-workspace-readonly', isReady && !currentState.canEdit);

        if (gate) gate.hidden = isReady;
        if (dashboard) {
            const detailIsActive = detailView?.classList.contains('active');
            dashboard.hidden = !isReady || Boolean(detailIsActive);
        }
        if (detailView && !isReady) {
            detailView.hidden = true;
            detailView.classList.remove('active');
        } else if (detailView) {
            detailView.hidden = false;
        }
        if (createPanel) createPanel.hidden = !isReady || !currentState.canEdit || Boolean(detailView?.classList.contains('active'));

        const userLabel = currentState.user?.displayName || currentState.user?.email || '';
        if (accountLabel) {
            accountLabel.textContent = currentState.user
                ? userLabel
                : (currentState.phase === 'checking-auth' ? 'Đang kiểm tra' : 'Đăng nhập');
        }
        if (accountButton) {
            accountButton.classList.toggle('is-authenticated', Boolean(currentState.user));
            accountButton.title = currentState.user
                ? `${currentState.user.email || userLabel} · Tài khoản và đồng bộ`
                : 'Đăng nhập để đồng bộ dữ liệu dự án';
        }
        if (avatarEditor) avatarEditor.hidden = !isReady;
        if (isReady) {
            void loadAvatar(currentState.user);
        } else {
            avatarLoadSequence += 1;
            avatarLoadedUid = '';
            avatarLoadingUid = '';
            setAvatarVisual('', currentState.user);
            setAvatarStatus('');
        }

        if (accountCard) accountCard.hidden = !currentState.user;
        if (currentState.user) {
            const name = byId('authAccountName');
            const email = byId('authAccountEmail');
            const role = byId('authRoleBadge');
            if (name) name.textContent = currentState.user.displayName || 'Tài khoản DLegal';
            if (email) email.textContent = currentState.user.email || '';
            if (role) role.textContent = roleLabel(currentState.role || 'viewer');
        }
        if (signInButton) signInButton.hidden = Boolean(currentState.user);
        if (signOutButton) signOutButton.hidden = !currentState.user;
        if (changePasswordButton) changePasswordButton.hidden = !currentState.user;
        if (!currentState.user) setPasswordChangeStatus('');
        if (adminUsersLink) adminUsersLink.hidden = !isReady || !currentState.canAdmin;

        const modalStatus = byId('authModalStatus');
        if (modalStatus) {
            modalStatus.textContent = isReady
                ? (currentState.stale
                    ? 'Đang hiển thị bản lưu gần nhất; kết nối Firestore tạm thời bị gián đoạn.'
                    : 'Đã xác thực và đồng bộ dữ liệu dự án với Firestore.')
                : (currentState.error || 'Dữ liệu dự án chỉ được tải sau khi tài khoản được xác thực.');
            modalStatus.classList.toggle('is-warning', Boolean(currentState.stale || currentState.error));
        }

        if (!isReady) {
            const content = getPhaseContent(currentState);
            const icon = byId('projectAccessIcon');
            if (icon) icon.innerHTML = `<i class="${content.icon}"></i>`;
            const title = byId('projectAccessTitle');
            const message = byId('projectAccessMessage');
            const gateSignIn = byId('projectSignInBtn');
            const gateRetry = byId('projectRetryBtn');
            if (title) title.textContent = content.title;
            if (message) message.textContent = content.message;
            if (gateSignIn) gateSignIn.hidden = !content.showSignIn;
            if (gateRetry) gateRetry.hidden = !content.showRetry;
        }
    }

    function init() {
        byId('headerAccountBtn')?.addEventListener('click', openModal);
        byId('authModalCloseBtn')?.addEventListener('click', closeModal);
        byId('authSignInBtn')?.addEventListener('click', signIn);
        byId('projectSignInBtn')?.addEventListener('click', signIn);
        byId('authSignOutBtn')?.addEventListener('click', signOut);
        byId('authChangePasswordBtn')?.addEventListener('click', requestPasswordChange);
        byId('projectRetryBtn')?.addEventListener('click', retry);
        byId('authAvatarUploadBtn')?.addEventListener('click', () => byId('authAvatarInput')?.click());
        byId('authAvatarInput')?.addEventListener('change', event => uploadAvatar(event.target.files?.[0]));
        byId('authAvatarRemoveBtn')?.addEventListener('click', removeAvatar);
        byId('authModal')?.addEventListener('click', event => {
            if (event.target === event.currentTarget) closeModal();
        });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape' && byId('authModal')?.classList.contains('is-open')) closeModal();
        });
        document.addEventListener('dlegal:locale-change', () => setState({ ...currentState }));
        setState(currentState);
    }

    window.dLegalAuthUI = { setState, openModal, closeModal, signIn };
    init();
})();
