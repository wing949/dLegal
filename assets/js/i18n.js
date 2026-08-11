(function (root) {
    'use strict';

    const STORAGE_KEY = 'dlegal:locale';
    const LOCALES = Object.freeze(['vi', 'en', 'zh-CN']);
    const DEFAULT_LOCALE = 'vi';
    const CATALOG = Object.freeze({
        vi: Object.freeze({
            'app.title': 'Cổng thông tin pháp lý dự án đầu tư',
            'login.title': 'Đăng nhập - DLegal',
            'action.title': 'Xử lý tài khoản - DLegal',
            'admin.title': 'Quản trị hệ thống - DLegal',
            'language.label': 'Ngôn ngữ',
            'language.vi': 'Tiếng Việt',
            'language.en': 'English',
            'language.zh-CN': '简体中文',
            'brand.tagline': 'Quản lý pháp lý dự án đầu tư',
            'nav.dashboard': 'Tổng quan',
            'nav.workflow': 'Quy trình',
            'nav.library': 'Văn bản',
            'nav.internal': 'Dữ liệu',
            'nav.users': 'Người dùng',
            'nav.permissions': 'Quyền vai trò',
            'nav.scheduleTemplate': 'Mẫu tiến độ',
            'auth.login': 'Đăng nhập',
            'auth.email': 'Email công ty',
            'auth.password': 'Mật khẩu',
            'auth.forgotPassword': 'Quên mật khẩu?',
            'auth.newPassword': 'Mật khẩu mới',
            'auth.confirmPassword': 'Xác nhận mật khẩu',
            'auth.resetPassword': 'Đặt lại mật khẩu',
            'auth.sendInstructions': 'Gửi hướng dẫn',
            'auth.close': 'Đóng',
            'auth.showPassword': 'Hiện mật khẩu',
            'auth.hidePassword': 'Ẩn mật khẩu',
            'auth.emailPlaceholder': 'ten@dacvn.com.vn hoặc ten@dinco.com.vn',
            'auth.passwordPlaceholder': 'Nhập mật khẩu',
            'auth.requiredCredentials': 'Vui lòng nhập email và mật khẩu.',
            'auth.checkingAccess': 'Đang kiểm tra quyền...',
            'auth.signingIn': 'Đang đăng nhập...',
            'auth.sending': 'Đang gửi...',
            'auth.saving': 'Đang lưu...',
            'auth.resetInstructions': 'Nếu email hợp lệ và đã được cấp quyền, bạn sẽ nhận được hướng dẫn đặt lại mật khẩu.',
            'admin.system': 'Quản trị hệ thống',
            'admin.backToApp': 'Về ứng dụng',
            'admin.signOut': 'Đăng xuất',
            'admin.allRoles': 'Tất cả vai trò',
            'admin.role.moderator': 'Moderator',
            'role.owner': 'Chủ sở hữu',
            'role.admin': 'Quản trị viên',
            'role.moderator': 'Kiểm duyệt viên',
            'role.editor': 'Biên tập viên',
            'role.viewer': 'Chỉ xem',
            'permission.checkInAny.label': 'Check-in thay người phụ trách',
            'permission.checkInAny.description': 'Check-in, mở lại và cập nhật hồ sơ đầu việc được giao cho người khác.',
            'workflow.delegated.title': 'Check-in thay người phụ trách',
            'workflow.delegated.message': 'Người phụ trách vẫn được giữ nguyên; lịch sử sẽ ghi nhận chính xác bạn là người thực hiện.',
            'workflow.checkIn': 'Check-in',
            'workflow.checkInAny': 'Check-in thay',
            'workflow.confirmCheckIn': 'Xác nhận check-in {revision}',
            'workflow.confirmCheckInAny': 'Xác nhận check-in thay {revision}',
            'error.generic': 'Không thể hoàn tất yêu cầu. Vui lòng kiểm tra thông tin hoặc liên hệ quản trị viên.',
            'error.unavailable': 'Không thể kết nối máy chủ. Vui lòng kiểm tra mạng và thử lại.',
            'error.unauthenticated': 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
            'error.permissionDenied': 'Bạn không có quyền thực hiện thao tác này.',
            'error.deadline': 'Hệ thống xác thực phản hồi chậm. Vui lòng bấm thử lại.',
            'error.invalidCredential': 'Mật khẩu hiện tại không đúng. Vui lòng thử lại.',
            'common.cancel': 'Hủy',
            'common.save': 'Lưu',
            'common.refresh': 'Làm mới',
            'common.search': 'Tìm kiếm',
            'common.loading': 'Đang xử lý...',
        }),
        en: Object.freeze({
            'app.title': 'Investment Project Legal Portal',
            'login.title': 'Sign in - DLegal',
            'action.title': 'Account action - DLegal',
            'admin.title': 'System administration - DLegal',
            'language.label': 'Language',
            'language.vi': 'Tiếng Việt',
            'language.en': 'English',
            'language.zh-CN': '简体中文',
            'brand.tagline': 'Investment project legal management',
            'nav.dashboard': 'Overview',
            'nav.workflow': 'Workflow',
            'nav.library': 'Library',
            'nav.internal': 'Internal data',
            'nav.users': 'Users',
            'nav.permissions': 'Role permissions',
            'nav.scheduleTemplate': 'Schedule templates',
            'auth.login': 'Sign in',
            'auth.email': 'Company email',
            'auth.password': 'Password',
            'auth.forgotPassword': 'Forgot password?',
            'auth.newPassword': 'New password',
            'auth.confirmPassword': 'Confirm password',
            'auth.resetPassword': 'Reset password',
            'auth.sendInstructions': 'Send instructions',
            'auth.close': 'Close',
            'auth.showPassword': 'Show password',
            'auth.hidePassword': 'Hide password',
            'auth.emailPlaceholder': 'name@dacvn.com.vn or name@dinco.com.vn',
            'auth.passwordPlaceholder': 'Enter password',
            'auth.requiredCredentials': 'Enter your email and password.',
            'auth.checkingAccess': 'Checking access...',
            'auth.signingIn': 'Signing in...',
            'auth.sending': 'Sending...',
            'auth.saving': 'Saving...',
            'auth.resetInstructions': 'If the email is valid and has access, you will receive password reset instructions.',
            'admin.system': 'System administration',
            'admin.backToApp': 'Back to app',
            'admin.signOut': 'Sign out',
            'admin.allRoles': 'All roles',
            'admin.role.moderator': 'Moderator',
            'role.owner': 'Owner',
            'role.admin': 'Administrator',
            'role.moderator': 'Moderator',
            'role.editor': 'Editor',
            'role.viewer': 'Viewer',
            'permission.checkInAny.label': 'Check in for an assignee',
            'permission.checkInAny.description': 'Check in, reopen, and update work items assigned to someone else.',
            'workflow.delegated.title': 'Checking in for the assignee',
            'workflow.delegated.message': 'The assignee remains unchanged; the activity history records you as the actor.',
            'workflow.checkIn': 'Check in',
            'workflow.checkInAny': 'Check in for',
            'workflow.confirmCheckIn': 'Confirm check-in {revision}',
            'workflow.confirmCheckInAny': 'Confirm delegated check-in {revision}',
            'error.generic': 'Unable to complete the request. Check the information or contact an administrator.',
            'error.unavailable': 'Unable to reach the server. Check your connection and try again.',
            'error.unauthenticated': 'Your session has expired. Sign in again.',
            'error.permissionDenied': 'You do not have permission to perform this action.',
            'error.deadline': 'The authentication service is responding slowly. Please try again.',
            'error.invalidCredential': 'The current password is incorrect. Please try again.',
            'common.cancel': 'Cancel',
            'common.save': 'Save',
            'common.refresh': 'Refresh',
            'common.search': 'Search',
            'common.loading': 'Working...',
        }),
        'zh-CN': Object.freeze({
            'app.title': '投资项目法务门户',
            'login.title': '登录 - DLegal',
            'action.title': '账户操作 - DLegal',
            'admin.title': '系统管理 - DLegal',
            'language.label': '语言',
            'language.vi': 'Tiếng Việt',
            'language.en': 'English',
            'language.zh-CN': '简体中文',
            'brand.tagline': '投资项目法务管理',
            'nav.dashboard': '概览',
            'nav.workflow': '流程',
            'nav.library': '文档库',
            'nav.internal': '内部数据',
            'nav.users': '用户',
            'nav.permissions': '角色权限',
            'nav.scheduleTemplate': '进度模板',
            'auth.login': '登录',
            'auth.email': '公司邮箱',
            'auth.password': '密码',
            'auth.forgotPassword': '忘记密码？',
            'auth.newPassword': '新密码',
            'auth.confirmPassword': '确认密码',
            'auth.resetPassword': '重置密码',
            'auth.sendInstructions': '发送说明',
            'auth.close': '关闭',
            'auth.showPassword': '显示密码',
            'auth.hidePassword': '隐藏密码',
            'auth.emailPlaceholder': 'name@dacvn.com.vn 或 name@dinco.com.vn',
            'auth.passwordPlaceholder': '输入密码',
            'auth.requiredCredentials': '请输入邮箱和密码。',
            'auth.checkingAccess': '正在检查访问权限...',
            'auth.signingIn': '正在登录...',
            'auth.sending': '正在发送...',
            'auth.saving': '正在保存...',
            'auth.resetInstructions': '如果该邮箱有效且已获得访问权限，您将收到重置密码说明。',
            'admin.system': '系统管理',
            'admin.backToApp': '返回应用',
            'admin.signOut': '退出登录',
            'admin.allRoles': '所有角色',
            'admin.role.moderator': 'Moderator',
            'role.owner': '所有者',
            'role.admin': '管理员',
            'role.moderator': '审核员',
            'role.editor': '编辑者',
            'role.viewer': '只读',
            'permission.checkInAny.label': '代负责人签到',
            'permission.checkInAny.description': '为分配给其他人的工作项签到、重新打开和更新资料。',
            'workflow.delegated.title': '代负责人签到',
            'workflow.delegated.message': '负责人保持不变；活动记录会准确记录您为执行人。',
            'workflow.checkIn': '签到',
            'workflow.checkInAny': '代为签到',
            'workflow.confirmCheckIn': '确认签到 {revision}',
            'workflow.confirmCheckInAny': '确认代为签到 {revision}',
            'error.generic': '无法完成请求。请检查信息或联系管理员。',
            'error.unavailable': '无法连接服务器。请检查网络后重试。',
            'error.unauthenticated': '登录会话已过期，请重新登录。',
            'error.permissionDenied': '您没有执行此操作的权限。',
            'error.deadline': '认证服务响应较慢，请重试。',
            'error.invalidCredential': '当前密码不正确，请重试。',
            'common.cancel': '取消',
            'common.save': '保存',
            'common.refresh': '刷新',
            'common.search': '搜索',
            'common.loading': '处理中...',
        }),
    });

    let locale = readStoredLocale();
    let observer = null;

    function normalizeLocale(value) {
        const candidate = String(value || '').trim();
        return LOCALES.includes(candidate) ? candidate : DEFAULT_LOCALE;
    }

    function readStoredLocale() {
        try {
            return normalizeLocale(root.localStorage?.getItem(STORAGE_KEY));
        } catch (_error) {
            return DEFAULT_LOCALE;
        }
    }

    function interpolate(template, params) {
        return String(template).replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key) => (
            params && Object.hasOwn(params, key) ? String(params[key]) : `{${key}}`
        ));
    }

    function t(key, params = {}, fallback = '') {
        const normalizedKey = String(key || '').trim();
        const value = CATALOG[locale]?.[normalizedKey] ?? CATALOG.vi[normalizedKey] ?? fallback ?? normalizedKey;
        return interpolate(value, params);
    }

    function pageTitle() {
        const body = root.document?.body;
        if (body?.classList.contains('admin-page')) return t('admin.title');
        if (body?.classList.contains('auth-page')) {
            return root.location?.pathname?.includes('/auth/action') ? t('action.title') : t('login.title');
        }
        return t('app.title');
    }

    function translateElement(element) {
        if (!element || element.closest?.('[data-i18n-skip]')) return;
        const key = element.dataset?.i18n;
        if (key) element.textContent = t(key);
        ['title', 'aria-label', 'placeholder'].forEach(attribute => {
            const attributeKey = element.dataset?.[`i18n${attribute.replace(/(^|-)([a-z])/g, (_m, _dash, char) => char.toUpperCase())}`];
            if (attributeKey) element.setAttribute(attribute, t(attributeKey));
        });
    }

    function translateDocument(scope = root.document) {
        if (!scope?.querySelectorAll) return;
        if (scope.matches?.('[data-i18n]')) translateElement(scope);
        scope.querySelectorAll('[data-i18n], [data-i18n-title], [data-i18n-aria-label], [data-i18n-placeholder]')
            .forEach(translateElement);
        scope.querySelectorAll('[data-language-current]').forEach(element => {
            element.textContent = locale === 'zh-CN' ? '中' : locale.toUpperCase();
        });
        scope.querySelectorAll('[data-dlegal-locale]').forEach(button => {
            const selected = button.dataset.dlegalLocale === locale;
            button.setAttribute('aria-selected', String(selected));
            button.classList.toggle('is-selected', selected);
        });
    }

    function notifyLocaleChange() {
        if (!root.document?.dispatchEvent || typeof root.CustomEvent !== 'function') return;
        root.document.dispatchEvent(new root.CustomEvent('dlegal:locale-change', {
            detail: { locale },
        }));
    }

    function setLocale(value) {
        const nextLocale = normalizeLocale(value);
        locale = nextLocale;
        try {
            root.localStorage?.setItem(STORAGE_KEY, locale);
        } catch (_error) {
            // Locale vẫn hoạt động trong phiên hiện tại khi storage bị chặn.
        }
        if (root.document?.documentElement) root.document.documentElement.lang = locale;
        if (root.document) root.document.title = pageTitle();
        translateDocument();
        notifyLocaleChange();
        return locale;
    }

    function getLocale() {
        return locale;
    }

    function formatDate(value, options = {}) {
        const date = value instanceof Date ? value : new Date(value);
        if (Number.isNaN(date.getTime())) return '';
        return new Intl.DateTimeFormat(locale, options).format(date);
    }

    function formatNumber(value, options = {}) {
        return new Intl.NumberFormat(locale, options).format(Number(value || 0));
    }

    function bindLanguageSwitcher() {
        root.document?.querySelectorAll('[data-language-switcher]').forEach(switcher => {
            if (switcher.dataset.i18nBound === 'true') return;
            switcher.dataset.i18nBound = 'true';
            const trigger = switcher.querySelector('[data-language-trigger]');
            const menu = switcher.querySelector('[data-language-menu]');
            const close = () => {
                switcher.classList.remove('is-open');
                trigger?.setAttribute('aria-expanded', 'false');
            };
            trigger?.addEventListener('click', () => {
                const open = !switcher.classList.contains('is-open');
                switcher.classList.toggle('is-open', open);
                trigger.setAttribute('aria-expanded', String(open));
                if (open) menu?.querySelector('[aria-selected="true"]')?.focus();
            });
            switcher.querySelectorAll('[data-dlegal-locale]').forEach(button => {
                button.addEventListener('click', () => {
                    setLocale(button.dataset.dlegalLocale);
                    close();
                    trigger?.focus();
                });
            });
            switcher.addEventListener('keydown', event => {
                if (event.key === 'Escape') {
                    close();
                    trigger?.focus();
                }
            });
            root.document.addEventListener('click', event => {
                if (!switcher.contains(event.target)) close();
            });
        });
    }

    function start() {
        if (!root.document) return;
        setLocale(locale);
        bindLanguageSwitcher();
        if (observer || !root.MutationObserver) return;
        observer = new root.MutationObserver(records => {
            records.forEach(record => record.addedNodes.forEach(node => {
                if (node.nodeType === 1) {
                    translateDocument(node);
                    bindLanguageSwitcher();
                }
            }));
        });
        observer.observe(root.document.body, { childList: true, subtree: true });
    }

    root.DLegalI18n = Object.freeze({
        t,
        setLocale,
        getLocale,
        formatDate,
        formatNumber,
        translateDocument,
        __catalog: CATALOG,
    });

    if (root.document?.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', start, { once: true });
    else start();
}(window));
