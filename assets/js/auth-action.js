(function () {
    'use strict';

    const client = window.DLegalAuthClient;
    const elements = {};
    let auth = null;
    let actionMode = '';
    let actionCode = '';

    const t = (key, fallback) => window.DLegalI18n?.t?.(key, {}, fallback) || fallback;

    function byId(id) {
        return document.getElementById(id);
    }

    function cacheElements() {
        [
            'authActionLoading', 'authActionInvalid', 'authActionInvalidMessage', 'resetPasswordPanel',
            'resetPasswordForm', 'resetPasswordEmail', 'newPassword', 'confirmPassword',
            'toggleNewPassword', 'resetPasswordError', 'resetPasswordSubmit', 'authActionSuccess',
            'authActionSuccessTitle', 'authActionSuccessMessage', 'authActionContinue'
        ].forEach(id => { elements[id] = byId(id); });
    }

    function showOnly(panel) {
        [
            elements.authActionLoading,
            elements.authActionInvalid,
            elements.resetPasswordPanel,
            elements.authActionSuccess
        ].forEach(item => { item.hidden = item !== panel; });
    }

    function showInvalid(message) {
        if (message) elements.authActionInvalidMessage.textContent = message;
        showOnly(elements.authActionInvalid);
    }

    function showSuccess(title, message) {
        elements.authActionSuccessTitle.textContent = title;
        elements.authActionSuccessMessage.textContent = message;
        showOnly(elements.authActionSuccess);
    }

    function setButtonBusy(button, busy) {
        if (!button.dataset.defaultLabel) button.dataset.defaultLabel = button.textContent.trim();
        button.disabled = Boolean(busy);
        button.innerHTML = busy
            ? `<span class="auth-spinner" aria-hidden="true"></span><span class="auth-button-label">${t('auth.saving', 'Đang lưu…')}</span>`
            : `<span class="auth-button-label">${button.dataset.defaultLabel}</span>`;
    }

    function getParams() {
        const params = new URLSearchParams(window.location.search);
        return {
            mode: String(params.get('mode') || ''),
            code: String(params.get('oobCode') || ''),
            continueUrl: String(params.get('continueUrl') || '')
        };
    }

    function updatePasswordRules() {
        const validation = client.validatePassword(elements.newPassword.value);
        const matches = Boolean(elements.newPassword.value)
            && elements.newPassword.value === elements.confirmPassword.value;
        document.querySelectorAll('[data-password-rule]').forEach(item => {
            const rule = item.dataset.passwordRule;
            item.classList.toggle('is-valid', rule === 'match' ? matches : Boolean(validation.checks[rule]));
        });
        elements.resetPasswordSubmit.disabled = !(validation.valid && matches);
        elements.resetPasswordError.hidden = true;
    }

    async function initializeResetPassword() {
        try {
            const email = await auth.verifyPasswordResetCode(actionCode);
            elements.resetPasswordEmail.textContent = String(email || 'email của bạn');
            showOnly(elements.resetPasswordPanel);
            elements.newPassword.focus();
        } catch (_error) {
            showInvalid('Liên kết đặt lại mật khẩu đã hết hạn hoặc đã được sử dụng. Vui lòng yêu cầu gửi lại email mới.');
        }
    }

    async function handleResetPassword(event) {
        event.preventDefault();
        const validation = client.validatePassword(elements.newPassword.value);
        const matches = elements.newPassword.value === elements.confirmPassword.value;
        if (!validation.valid || !matches) {
            elements.resetPasswordError.hidden = false;
            elements.resetPasswordError.querySelector('span').textContent = 'Mật khẩu chưa đáp ứng đầy đủ yêu cầu.';
            return;
        }

        setButtonBusy(elements.resetPasswordSubmit, true);
        try {
            await auth.confirmPasswordReset(actionCode, elements.newPassword.value);
            showSuccess('Đã lưu mật khẩu mới', 'Bạn có thể sử dụng mật khẩu vừa tạo để đăng nhập DLegal.');
        } catch (error) {
            elements.resetPasswordError.hidden = false;
            elements.resetPasswordError.querySelector('span').textContent = client.friendlyAuthError(error);
        } finally {
            setButtonBusy(elements.resetPasswordSubmit, false);
            updatePasswordRules();
        }
    }

    async function applyGenericAction() {
        try {
            await auth.applyActionCode(actionCode);
            if (actionMode === 'verifyEmail') {
                showSuccess('Email đã được xác minh', 'Email công ty của bạn đã được xác minh thành công.');
                return;
            }
            if (actionMode === 'recoverEmail') {
                showSuccess('Email đã được khôi phục', 'Địa chỉ email đăng nhập trước đó đã được khôi phục.');
                return;
            }
            showSuccess('Yêu cầu đã hoàn tất', 'Thay đổi tài khoản của bạn đã được ghi nhận.');
        } catch (_error) {
            showInvalid('Liên kết đã hết hạn, không hợp lệ hoặc đã được sử dụng. Vui lòng yêu cầu một liên kết mới.');
        }
    }

    function bindEvents() {
        elements.resetPasswordForm.addEventListener('submit', handleResetPassword);
        elements.newPassword.addEventListener('input', updatePasswordRules);
        elements.confirmPassword.addEventListener('input', updatePasswordRules);
        elements.toggleNewPassword.addEventListener('click', () => {
            const isPassword = elements.newPassword.type === 'password';
            elements.newPassword.type = isPassword ? 'text' : 'password';
            elements.confirmPassword.type = isPassword ? 'text' : 'password';
            elements.toggleNewPassword.setAttribute('aria-pressed', String(isPassword));
            elements.toggleNewPassword.setAttribute('aria-label', isPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
            elements.toggleNewPassword.querySelector('i').className = `fa-regular ${isPassword ? 'fa-eye-slash' : 'fa-eye'}`;
        });
    }

    async function init() {
        cacheElements();
        bindEvents();
        try {
            auth = client.init().auth;
        } catch (_error) {
            showInvalid('Hệ thống xác thực chưa sẵn sàng. Vui lòng thử lại sau.');
            return;
        }

        const params = getParams();
        actionMode = params.mode;
        actionCode = params.code;
        if (!actionCode) {
            showInvalid('Liên kết thiếu mã xác thực. Vui lòng mở lại liên kết đầy đủ từ email.');
            return;
        }

        if (actionMode === 'resetPassword') {
            await initializeResetPassword();
            return;
        }
        if (actionMode === 'verifyEmail' || actionMode === 'recoverEmail') {
            await applyGenericAction();
            return;
        }
        showInvalid('Loại liên kết này không được DLegal hỗ trợ.');
    }

    document.addEventListener('DOMContentLoaded', init, { once: true });
})();
