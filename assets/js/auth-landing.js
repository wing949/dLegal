(function () {
    'use strict';

    const client = window.DLegalAuthClient;
    const elements = {};
    let authUnsubscribe = null;
    let handlingAuthenticatedUser = false;
    let mfaEnrollmentStarted = false;

    function byId(id) {
        return document.getElementById(id);
    }

    function cacheElements() {
        [
            'loginForm', 'loginEmail', 'loginPassword', 'toggleLoginPassword', 'loginSubmit',
            'loginError', 'loginErrorMessage', 'forgotPasswordButton', 'forgotPasswordDialog',
            'forgotPasswordForm', 'forgotEmail', 'forgotPasswordFields', 'forgotPasswordSuccess',
            'forgotPasswordSubmit', 'mfaChallengeDialog', 'mfaChallengeForm', 'mfaChallengeCode',
            'mfaChallengeError', 'mfaChallengeSubmit', 'cancelMfaChallenge', 'cancelMfaChallengeFooter',
            'mfaEnrollmentDialog', 'mfaEnrollmentForm', 'mfaSecretKey', 'mfaEnrollmentCode',
            'mfaEnrollmentError', 'mfaEnrollmentSubmit', 'mfaEnrollmentSignOut', 'authToastRegion'
        ].forEach(id => { elements[id] = byId(id); });
    }

    function setButtonBusy(button, busy, busyLabel = 'Đang xử lý…') {
        if (!button) return;
        if (!button.dataset.defaultLabel) button.dataset.defaultLabel = button.textContent.trim();
        button.disabled = Boolean(busy);
        button.classList.toggle('auth-button-loading', Boolean(busy));
        button.innerHTML = busy
            ? `<span class="auth-spinner" aria-hidden="true"></span><span class="auth-button-label">${busyLabel}</span>`
            : `<span class="auth-button-label">${button.dataset.defaultLabel}</span>`;
    }

    function showLoginError(message) {
        elements.loginErrorMessage.textContent = String(message || '');
        elements.loginError.hidden = !message;
    }

    function showToast(message, type = 'info') {
        if (!elements.authToastRegion) return;
        const icons = { success: 'circle-check', error: 'circle-exclamation', info: 'circle-info' };
        const toast = document.createElement('div');
        toast.className = `auth-toast auth-toast-${type}`;
        toast.innerHTML = `<i class="fa-solid fa-${icons[type] || icons.info}" aria-hidden="true"></i><span></span>`;
        toast.querySelector('span').textContent = String(message || '');
        elements.authToastRegion.appendChild(toast);
        window.setTimeout(() => toast.remove(), 5200);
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

    function getContinuePath() {
        const params = new URLSearchParams(window.location.search);
        return client.safeContinuePath(params.get('continue'));
    }

    function getMember(session) {
        return session?.member || session?.profile || session?.user || null;
    }

    function needsMfaEnrollment(session) {
        const member = getMember(session) || {};
        const role = String(member.role || session?.role || '').toLowerCase();
        const isPrivileged = role === 'owner' || role === 'admin';
        const explicitlyRequired = session?.mfaEnrollmentRequired === true
            || session?.requiresMfaEnrollment === true
            || session?.mfa?.enrollmentRequired === true;
        const enrolled = session?.mfaEnrolled === true
            || session?.mfa?.enrolled === true
            || member.mfaEnrolled === true;
        return explicitlyRequired || (isPrivileged && !enrolled);
    }

    function isActivationRequired(session) {
        const member = getMember(session) || {};
        return session?.activationRequired === true
            || session?.requiresActivation === true
            || String(member.status || '').toLowerCase() === 'pending';
    }

    function isSessionAuthorized(session) {
        const member = getMember(session) || {};
        const status = String(member.status || session?.status || '').toLowerCase();
        if (session?.authorized === false || session?.allowed === false) return false;
        return !['suspended', 'disabled', 'revoked', 'blocked'].includes(status);
    }

    async function startMfaEnrollment() {
        if (mfaEnrollmentStarted) return;
        mfaEnrollmentStarted = true;
        elements.mfaEnrollmentError.hidden = true;
        elements.mfaSecretKey.textContent = 'Đang tạo…';
        openDialog(elements.mfaEnrollmentDialog);
        try {
            const setup = await client.beginTotpEnrollment();
            elements.mfaSecretKey.textContent = setup.secretKey || 'Không tạo được khóa thiết lập';
            elements.mfaEnrollmentCode.focus();
        } catch (error) {
            elements.mfaEnrollmentError.hidden = false;
            elements.mfaEnrollmentError.querySelector('span').textContent = client.friendlyAuthError(error);
        }
    }

    async function handleAuthenticatedUser() {
        if (handlingAuthenticatedUser) return;
        handlingAuthenticatedUser = true;
        showLoginError('');
        setButtonBusy(elements.loginSubmit, true, 'Đang kiểm tra quyền…');
        try {
            let session = await client.bootstrapSession();
            if (!isSessionAuthorized(session)) throw new Error('Workspace access denied.');

            if (isActivationRequired(session)) {
                await client.completeFirstActivation();
                session = await client.bootstrapSession();
            }

            if (needsMfaEnrollment(session)) {
                await startMfaEnrollment();
                return;
            }

            window.location.replace(getContinuePath());
        } catch (error) {
            await client.signOut().catch(() => {});
            showLoginError(client.friendlyAuthError(error));
        } finally {
            handlingAuthenticatedUser = false;
            setButtonBusy(elements.loginSubmit, false);
        }
    }

    async function handleLoginSubmit(event) {
        event.preventDefault();
        showLoginError('');
        const email = client.normalizeEmail(elements.loginEmail.value);
        const password = elements.loginPassword.value;
        if (!email || !password) {
            showLoginError('Vui lòng nhập email và mật khẩu.');
            return;
        }

        setButtonBusy(elements.loginSubmit, true, 'Đang đăng nhập…');
        try {
            const result = await client.signIn(email, password);
            if (result.mfaRequired) {
                elements.mfaChallengeCode.value = '';
                elements.mfaChallengeError.hidden = true;
                openDialog(elements.mfaChallengeDialog);
                window.setTimeout(() => elements.mfaChallengeCode.focus(), 50);
            } else {
                await handleAuthenticatedUser();
            }
        } catch (error) {
            showLoginError(client.friendlyAuthError(error));
        } finally {
            setButtonBusy(elements.loginSubmit, false);
        }
    }

    async function handleMfaChallengeSubmit(event) {
        event.preventDefault();
        const code = elements.mfaChallengeCode.value.replace(/\D/g, '');
        if (code.length !== 6) {
            elements.mfaChallengeError.hidden = false;
            return;
        }
        elements.mfaChallengeError.hidden = true;
        setButtonBusy(elements.mfaChallengeSubmit, true, 'Đang xác minh…');
        try {
            await client.completeTotpSignIn(code);
            closeDialog(elements.mfaChallengeDialog);
            await handleAuthenticatedUser();
        } catch (_error) {
            elements.mfaChallengeError.hidden = false;
            elements.mfaChallengeCode.select();
        } finally {
            setButtonBusy(elements.mfaChallengeSubmit, false);
        }
    }

    function cancelMfaChallenge() {
        client.clearPendingMfa();
        closeDialog(elements.mfaChallengeDialog);
        elements.loginPassword.value = '';
        elements.loginPassword.focus();
    }

    async function handleMfaEnrollmentSubmit(event) {
        event.preventDefault();
        const code = elements.mfaEnrollmentCode.value.replace(/\D/g, '');
        if (code.length !== 6) {
            elements.mfaEnrollmentError.hidden = false;
            return;
        }
        elements.mfaEnrollmentError.hidden = true;
        setButtonBusy(elements.mfaEnrollmentSubmit, true, 'Đang hoàn tất…');
        try {
            await client.completeTotpEnrollment(code);
            await client.bootstrapSession();
            await client.signOut();
            closeDialog(elements.mfaEnrollmentDialog);
            showToast('Đã bật xác minh hai bước. Vui lòng đăng nhập lại để xác nhận TOTP.', 'success');
            mfaEnrollmentStarted = false;
            elements.loginPassword.value = '';
            window.setTimeout(() => elements.loginEmail.focus(), 50);
        } catch (error) {
            elements.mfaEnrollmentError.hidden = false;
            elements.mfaEnrollmentError.querySelector('span').textContent = client.friendlyAuthError(error);
            elements.mfaEnrollmentCode.select();
        } finally {
            setButtonBusy(elements.mfaEnrollmentSubmit, false);
        }
    }

    async function handleForgotPasswordSubmit(event) {
        event.preventDefault();
        const email = client.normalizeEmail(elements.forgotEmail.value);
        if (!email || !elements.forgotEmail.checkValidity()) {
            elements.forgotEmail.reportValidity();
            return;
        }

        setButtonBusy(elements.forgotPasswordSubmit, true, 'Đang gửi…');
        try {
            if (client.isCompanyEmail(email)) {
                await client.sendPasswordReset(email).catch(() => {});
            }
        } finally {
            elements.forgotPasswordFields.hidden = true;
            elements.forgotPasswordSuccess.hidden = false;
            elements.forgotPasswordSubmit.hidden = true;
            setButtonBusy(elements.forgotPasswordSubmit, false);
        }
    }

    function resetForgotPasswordDialog() {
        elements.forgotEmail.value = elements.loginEmail.value;
        elements.forgotPasswordFields.hidden = false;
        elements.forgotPasswordSuccess.hidden = true;
        elements.forgotPasswordSubmit.hidden = false;
        openDialog(elements.forgotPasswordDialog);
        window.setTimeout(() => elements.forgotEmail.focus(), 50);
    }

    function bindEvents() {
        elements.loginForm.addEventListener('submit', handleLoginSubmit);
        elements.mfaChallengeForm.addEventListener('submit', handleMfaChallengeSubmit);
        elements.mfaEnrollmentForm.addEventListener('submit', handleMfaEnrollmentSubmit);
        elements.forgotPasswordForm.addEventListener('submit', handleForgotPasswordSubmit);
        elements.forgotPasswordButton.addEventListener('click', resetForgotPasswordDialog);
        elements.cancelMfaChallenge.addEventListener('click', cancelMfaChallenge);
        elements.cancelMfaChallengeFooter.addEventListener('click', cancelMfaChallenge);
        elements.mfaEnrollmentSignOut.addEventListener('click', async () => {
            client.cancelTotpEnrollment();
            await client.signOut().catch(() => {});
            window.location.reload();
        });

        elements.toggleLoginPassword.addEventListener('click', () => {
            const isPassword = elements.loginPassword.type === 'password';
            elements.loginPassword.type = isPassword ? 'text' : 'password';
            elements.toggleLoginPassword.setAttribute('aria-pressed', String(isPassword));
            elements.toggleLoginPassword.setAttribute('aria-label', isPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
            elements.toggleLoginPassword.querySelector('i').className = `fa-regular ${isPassword ? 'fa-eye-slash' : 'fa-eye'}`;
        });

        document.querySelectorAll('[data-close-dialog]').forEach(button => {
            button.addEventListener('click', () => closeDialog(byId(button.dataset.closeDialog)));
        });

        elements.mfaChallengeCode.addEventListener('input', event => {
            event.target.value = event.target.value.replace(/\D/g, '').slice(0, 6);
            elements.mfaChallengeError.hidden = true;
        });
        elements.mfaEnrollmentCode.addEventListener('input', event => {
            event.target.value = event.target.value.replace(/\D/g, '').slice(0, 6);
            elements.mfaEnrollmentError.hidden = true;
        });
    }

    function init() {
        cacheElements();
        bindEvents();
        try {
            client.init();
            authUnsubscribe = client.subscribeAuthState(
                user => {
                    if (user) handleAuthenticatedUser();
                },
                error => showLoginError(client.friendlyAuthError(error))
            );
        } catch (error) {
            showLoginError(client.friendlyAuthError(error));
        }
    }

    window.addEventListener('beforeunload', () => authUnsubscribe?.());
    document.addEventListener('DOMContentLoaded', init, { once: true });
})();
