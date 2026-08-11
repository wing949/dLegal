(function () {
    'use strict';

    const client = window.DLegalAuthClient;
    const elements = {};
    let authUnsubscribe = null;
    let handlingAuthenticatedUser = false;
    let activeLoginError = null;

    const t = (key, fallback) => window.DLegalI18n?.t?.(key, {}, fallback) || fallback;

    function byId(id) {
        return document.getElementById(id);
    }

    function cacheElements() {
        [
            'loginForm', 'loginEmail', 'loginPassword', 'toggleLoginPassword', 'loginSubmit',
            'loginError', 'loginErrorMessage', 'forgotPasswordButton', 'forgotPasswordDialog',
            'forgotPasswordForm', 'forgotEmail', 'forgotPasswordFields', 'forgotPasswordSuccess',
            'forgotPasswordSubmit'
        ].forEach(id => { elements[id] = byId(id); });
    }

    function setButtonBusy(button, busy, busyLabel = 'Đang xử lý…') {
        if (!button) return;
        if (!button.dataset.defaultLabel) button.dataset.defaultLabel = button.textContent.trim();
        const defaultLabel = button.dataset.i18nLabel
            ? t(button.dataset.i18nLabel, button.dataset.defaultLabel)
            : button.dataset.defaultLabel;
        button.disabled = Boolean(busy);
        button.classList.toggle('auth-button-loading', Boolean(busy));
        button.innerHTML = busy
            ? `<span class="auth-spinner" aria-hidden="true"></span><span class="auth-button-label">${busyLabel}</span>`
            : `<span class="auth-button-label">${defaultLabel}</span>`;
    }

    function showLoginError(message, source = null) {
        activeLoginError = message ? source : null;
        elements.loginErrorMessage.textContent = String(message || '');
        elements.loginError.hidden = !message;
    }

    function refreshLoginErrorLocale() {
        if (!activeLoginError) return;
        if (activeLoginError.key) {
            showLoginError(t(activeLoginError.key, activeLoginError.fallback), activeLoginError);
            return;
        }
        if (activeLoginError.error) {
            showLoginError(client.friendlyAuthError(activeLoginError.error), activeLoginError);
        }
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

    function isActivationRequired(session) {
        const member = session?.member || session?.profile || session?.user || {};
        return session?.activationRequired === true
            || session?.requiresActivation === true
            || String(member.status || '').toLowerCase() === 'pending';
    }

    function isSessionAuthorized(session) {
        const member = session?.member || session?.profile || session?.user || {};
        const status = String(member.status || session?.status || '').toLowerCase();
        if (session?.authorized === false || session?.allowed === false) return false;
        return !['suspended', 'disabled', 'revoked', 'blocked'].includes(status);
    }

    async function handleAuthenticatedUser() {
        if (handlingAuthenticatedUser) return;
        handlingAuthenticatedUser = true;
        showLoginError('');
        setButtonBusy(elements.loginSubmit, true, 'Đang kiểm tra quyền…');
        try {
            let session = await client.bootstrapSession();
            if (!isSessionAuthorized(session)) {
                const error = new Error('Workspace access denied.');
                error.code = 'api/permission-denied';
                throw error;
            }

            if (isActivationRequired(session)) {
                session = await client.completeFirstActivation();
                if (!isSessionAuthorized(session)) {
                    const error = new Error('Workspace access denied after activation.');
                    error.code = 'api/permission-denied';
                    throw error;
                }
            }

            window.location.replace(getContinuePath());
        } catch (error) {
            if (client.isFatalSessionError(error)) {
                await client.signOut().catch(() => {});
            }
            showLoginError(client.friendlyAuthError(error), { error });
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
            showLoginError(
                t('auth.requiredCredentials', 'Vui lòng nhập email và mật khẩu.'),
                { key: 'auth.requiredCredentials', fallback: 'Vui lòng nhập email và mật khẩu.' },
            );
            return;
        }

        setButtonBusy(elements.loginSubmit, true, t('auth.signingIn', 'Đang đăng nhập…'));
        try {
            await client.signIn(email, password);
            await handleAuthenticatedUser();
        } catch (error) {
            showLoginError(client.friendlyAuthError(error), { error });
        } finally {
            setButtonBusy(elements.loginSubmit, false);
        }
    }

    async function handleForgotPasswordSubmit(event) {
        event.preventDefault();
        const email = client.normalizeEmail(elements.forgotEmail.value);
        if (!email || !elements.forgotEmail.checkValidity()) {
            elements.forgotEmail.reportValidity();
            return;
        }

        setButtonBusy(elements.forgotPasswordSubmit, true, t('auth.sending', 'Đang gửi…'));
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
        elements.forgotPasswordForm.addEventListener('submit', handleForgotPasswordSubmit);
        elements.forgotPasswordButton.addEventListener('click', resetForgotPasswordDialog);
        document.addEventListener('dlegal:locale-change', refreshLoginErrorLocale);

        elements.toggleLoginPassword.addEventListener('click', () => {
            const isPassword = elements.loginPassword.type === 'password';
            elements.loginPassword.type = isPassword ? 'text' : 'password';
            elements.toggleLoginPassword.setAttribute('aria-pressed', String(isPassword));
            elements.toggleLoginPassword.setAttribute('aria-label', isPassword
                ? t('auth.hidePassword', 'Ẩn mật khẩu')
                : t('auth.showPassword', 'Hiện mật khẩu'));
            elements.toggleLoginPassword.querySelector('i').className = `fa-regular ${isPassword ? 'fa-eye-slash' : 'fa-eye'}`;
        });

        document.querySelectorAll('[data-close-dialog]').forEach(button => {
            button.addEventListener('click', () => closeDialog(byId(button.dataset.closeDialog)));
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
                error => showLoginError(client.friendlyAuthError(error), { error })
            );
        } catch (error) {
            showLoginError(client.friendlyAuthError(error));
        }
    }

    window.addEventListener('beforeunload', () => authUnsubscribe?.());
    document.addEventListener('DOMContentLoaded', init, { once: true });
})();
