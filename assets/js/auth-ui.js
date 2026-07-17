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

    const byId = id => document.getElementById(id);
    const ROLE_LABELS = Object.freeze({
        owner: 'Owner',
        admin: 'Admin',
        editor: 'Editor',
        viewer: 'Viewer'
    });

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
                showRetry: Boolean(state.user)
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
        const adminUsersLink = byId('authAdminUsersLink');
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
        if (createPanel) createPanel.hidden = !isReady || !currentState.canEdit;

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

        if (accountCard) accountCard.hidden = !currentState.user;
        if (currentState.user) {
            const name = byId('authAccountName');
            const email = byId('authAccountEmail');
            const role = byId('authRoleBadge');
            if (name) name.textContent = currentState.user.displayName || 'Tài khoản DLegal';
            if (email) email.textContent = currentState.user.email || '';
            if (role) role.textContent = ROLE_LABELS[currentState.role] || 'Chưa cấp quyền';
        }
        if (signInButton) signInButton.hidden = Boolean(currentState.user);
        if (signOutButton) signOutButton.hidden = !currentState.user;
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
        byId('projectRetryBtn')?.addEventListener('click', retry);
        byId('authModal')?.addEventListener('click', event => {
            if (event.target === event.currentTarget) closeModal();
        });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape' && byId('authModal')?.classList.contains('is-open')) closeModal();
        });
        setState(currentState);
    }

    window.dLegalAuthUI = { setState, openModal, closeModal, signIn };
    init();
})();
