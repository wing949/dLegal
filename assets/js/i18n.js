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
            'notFound.title': 'Không tìm thấy trang — DLegal',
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
            'nav.scheduleTemplateRoadmap': 'Tiến độ / Lộ trình',
            'nav.industrialZones': 'Danh mục KCN/CCN',
            'auth.login': 'Đăng nhập',
            'auth.loginPageAria': 'DLegal - Trang đăng nhập',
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
            'auth.resetPasswordIntro': 'Hướng dẫn sẽ được gửi đến hộp thư Outlook của bạn.',
            'auth.backToLogin': 'Về trang đăng nhập',
            'notFound.code': 'Lỗi 404',
            'notFound.heading': 'Không tìm thấy trang',
            'notFound.description': 'Địa chỉ này không tồn tại hoặc đã được thay đổi. Bạn có thể quay về trang đăng nhập để tiếp tục.',
            'notFound.back': 'Về trang đăng nhập',
            'notFound.brandAria': 'Về trang đăng nhập DLegal',
            'auth.actionCheckingLink': 'Đang kiểm tra liên kết',
            'auth.wait': 'Vui lòng chờ trong giây lát.',
            'auth.linkInvalid': 'Liên kết không còn hiệu lực',
            'auth.linkInvalidMessage': 'Liên kết có thể đã hết hạn hoặc đã được sử dụng. Vui lòng yêu cầu gửi lại email mới.',
            'auth.setPassword': 'Thiết lập mật khẩu DLegal',
            'auth.setPasswordPrefix': 'Tạo mật khẩu mới cho ',
            'auth.setPasswordSuffix': '. Mật khẩu này độc lập với mật khẩu Microsoft 365.',
            'auth.passwordRequirements': 'Yêu cầu mật khẩu',
            'auth.passwordRuleLength': 'Từ 8 đến 128 ký tự',
            'auth.passwordRuleLowercase': 'Có chữ thường',
            'auth.passwordRuleUppercase': 'Có chữ hoa',
            'auth.passwordRuleNumber': 'Có chữ số',
            'auth.passwordRuleSpecial': 'Có ký tự đặc biệt',
            'auth.passwordRuleMatch': 'Hai mật khẩu trùng nhau',
            'auth.saveNewPassword': 'Lưu mật khẩu mới',
            'auth.passwordInvalid': 'Mật khẩu chưa đáp ứng đầy đủ yêu cầu.',
            'auth.passwordResetExpired': 'Liên kết đặt lại mật khẩu đã hết hạn hoặc đã được sử dụng. Vui lòng yêu cầu gửi lại email mới.',
            'auth.newPasswordSaved': 'Đã lưu mật khẩu mới',
            'auth.newPasswordSavedDescription': 'Bạn có thể sử dụng mật khẩu vừa tạo để đăng nhập DLegal.',
            'auth.emailVerified': 'Email đã được xác minh',
            'auth.emailVerifiedDescription': 'Email công ty của bạn đã được xác minh thành công.',
            'auth.emailRecovered': 'Email đã được khôi phục',
            'auth.emailRecoveredDescription': 'Địa chỉ email đăng nhập trước đó đã được khôi phục.',
            'auth.actionCompleted': 'Yêu cầu đã hoàn tất',
            'auth.actionCompletedDescription': 'Thay đổi tài khoản của bạn đã được ghi nhận.',
            'auth.actionInvalid': 'Liên kết đã hết hạn, không hợp lệ hoặc đã được sử dụng. Vui lòng yêu cầu một liên kết mới.',
            'auth.authUnavailable': 'Hệ thống xác thực chưa sẵn sàng. Vui lòng thử lại sau.',
            'auth.actionCodeMissing': 'Liên kết thiếu mã xác thực. Vui lòng mở lại liên kết đầy đủ từ email.',
            'auth.actionUnsupported': 'Loại liên kết này không được DLegal hỗ trợ.',
            'auth.accountEmailFallback': 'email của bạn',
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
            'workflow.delegated.title': 'Check-in thay:',
            'workflow.delegated.message': 'Người phụ trách vẫn được giữ nguyên; lịch sử sẽ ghi nhận chính xác bạn là người thực hiện.',
            'workflow.checkIn': 'Check-in',
            'workflow.checkInAny': 'Check-in thay',
            'workflow.confirmCheckIn': 'Xác nhận check-in {revision}',
            'workflow.confirmCheckInAny': 'Xác nhận check-in thay {revision}',
            'myWork.step': 'Bước {step}',
            'myWork.title': 'Công việc của {name}',
            'myWork.participation': 'Tham gia {projects} dự án · {procedures} bước thủ tục',
            'myWork.projectCount': '{count} dự án',
            'myWork.itemCount': '{visible}/{total} đầu việc',
            'myWork.daysRemaining': 'Còn {days} ngày',
            'schedule.notApplicable': 'Không áp dụng',
            'schedule.notScheduled': 'Chưa đặt',
            'schedule.finishedLate': 'Xong trễ {days} ngày',
            'schedule.finishedEarly': 'Xong sớm {days} ngày',
            'schedule.finishedOnTime': 'Xong đúng hạn',
            'schedule.late': 'Trễ {days} ngày',
            'schedule.pastDue': 'Đã quá hạn',
            'schedule.dueToday': 'Đến hạn hôm nay',
            'schedule.daysRemaining': 'Còn {days} ngày',
            'schedule.dueSoon': 'Sắp hạn · Còn {days} ngày',
            'schedule.fromSourceWorkItem': 'Theo đầu việc nguồn',
            'schedule.withinProcedureWindow': 'Trong khung thủ tục',
            'schedule.outsideProcedureWindow': 'Ngoài khung thủ tục',
            'dashboard.itemCount': '{count} mục',
            'dashboard.overdueProjects': '{count} dự án đang trễ hạn',
            'dashboard.unassignedProjects': '{count} dự án chưa rõ phụ trách',
            'dashboard.lowProgressProjects': '{count} dự án tiến độ dưới 25%',
            'dashboard.unstartedProjects': '{count} dự án chưa khởi động hồ sơ',
            'dashboard.procedureProgress': '{done}/{total} hồ sơ · {status}',
            'dashboard.bottleneckSummary': '{count} điểm nghẽn cần xử lý',
            'dashboard.assignedWorkItems': '{assigned}/{total} đầu việc đã giao',
            'dashboard.notApplicableProject': 'Không áp dụng cho dự án',
            'dashboard.status.notStarted': 'Chưa chạy',
            'dashboard.status.completed': 'Hoàn thành',
            'dashboard.status.overdue': 'Quá hạn',
            'dashboard.status.dueSoon': 'Sắp đến hạn',
            'dashboard.status.inProgress': 'Đang thực hiện',
            'dashboard.status.started': 'Đã khởi động',
            'dashboard.compactStep.1': 'Giấy tờ pháp lý<br>Chủ đầu tư',
            'dashboard.compactStep.2': 'Quy hoạch<br>1/500',
            'dashboard.compactStep.3': 'Đấu nối<br>hạ tầng',
            'dashboard.compactStep.4': 'Môi trường',
            'dashboard.compactStep.5': 'Thẩm định<br>BCNCKT',
            'dashboard.compactStep.6': 'Thiết kế<br>sau phê duyệt',
            'dashboard.compactStep.7': 'Thẩm định<br>PCCC',
            'dashboard.compactStep.8': 'GPXD &<br>TB khởi công',
            'dashboard.compactStep.9': 'Thi công<br>nghiệm thu',
            'revision.planned': '{revision} dự kiến',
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
            'notFound.title': 'Page not found — DLegal',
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
            'nav.scheduleTemplateRoadmap': 'Schedule / Roadmap',
            'nav.industrialZones': 'Industrial parks',
            'auth.login': 'Sign in',
            'auth.loginPageAria': 'DLegal - Sign in page',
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
            'auth.resetPasswordIntro': 'Instructions will be sent to your Outlook mailbox.',
            'auth.backToLogin': 'Back to sign in',
            'notFound.code': 'Error 404',
            'notFound.heading': 'Page not found',
            'notFound.description': 'This address does not exist or has changed. Return to the sign-in page to continue.',
            'notFound.back': 'Back to sign in',
            'notFound.brandAria': 'Back to the DLegal sign-in page',
            'auth.actionCheckingLink': 'Checking the link',
            'auth.wait': 'Please wait a moment.',
            'auth.linkInvalid': 'Link is no longer valid',
            'auth.linkInvalidMessage': 'The link may have expired or already been used. Please request a new email.',
            'auth.setPassword': 'Set your DLegal password',
            'auth.setPasswordPrefix': 'Create a new password for ',
            'auth.setPasswordSuffix': '. This password is separate from your Microsoft 365 password.',
            'auth.passwordRequirements': 'Password requirements',
            'auth.passwordRuleLength': '8 to 128 characters',
            'auth.passwordRuleLowercase': 'Includes a lowercase letter',
            'auth.passwordRuleUppercase': 'Includes an uppercase letter',
            'auth.passwordRuleNumber': 'Includes a number',
            'auth.passwordRuleSpecial': 'Includes a special character',
            'auth.passwordRuleMatch': 'Both passwords match',
            'auth.saveNewPassword': 'Save new password',
            'auth.passwordInvalid': 'The password does not meet all requirements.',
            'auth.passwordResetExpired': 'The password reset link has expired or already been used. Please request a new email.',
            'auth.newPasswordSaved': 'New password saved',
            'auth.newPasswordSavedDescription': 'You can now sign in to DLegal with the password you just created.',
            'auth.emailVerified': 'Email verified',
            'auth.emailVerifiedDescription': 'Your company email has been verified successfully.',
            'auth.emailRecovered': 'Email recovered',
            'auth.emailRecoveredDescription': 'Your previous sign-in email address has been restored.',
            'auth.actionCompleted': 'Request completed',
            'auth.actionCompletedDescription': 'Your account change has been recorded.',
            'auth.actionInvalid': 'The link has expired, is invalid, or has already been used. Please request a new link.',
            'auth.authUnavailable': 'The authentication service is not ready. Please try again later.',
            'auth.actionCodeMissing': 'The link is missing its verification code. Open the complete link from the email again.',
            'auth.actionUnsupported': 'This link type is not supported by DLegal.',
            'auth.accountEmailFallback': 'your email',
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
            'workflow.delegated.title': 'Delegated check-in:',
            'workflow.delegated.message': 'The assignee remains unchanged; the activity history records you as the actor.',
            'workflow.checkIn': 'Check-in',
            'workflow.checkInAny': 'Check-in',
            'workflow.confirmCheckIn': 'Confirm check-in {revision}',
            'workflow.confirmCheckInAny': 'Confirm delegated check-in {revision}',
            'myWork.step': 'Step {step}',
            'myWork.title': "{name}'s work",
            'myWork.participation': 'Involved in {projects} project(s) · {procedures} procedures',
            'myWork.projectCount': '{count} project(s)',
            'myWork.itemCount': '{visible}/{total} work items',
            'myWork.daysRemaining': '{days} days remaining',
            'schedule.notApplicable': 'Not applicable',
            'schedule.notScheduled': 'Not scheduled',
            'schedule.finishedLate': 'Finished {days} days late',
            'schedule.finishedEarly': 'Finished {days} days early',
            'schedule.finishedOnTime': 'Finished on time',
            'schedule.late': '{days} days late',
            'schedule.pastDue': 'Past due',
            'schedule.dueToday': 'Due today',
            'schedule.daysRemaining': '{days} days remaining',
            'schedule.dueSoon': 'Due soon · {days} days remaining',
            'schedule.fromSourceWorkItem': 'From source work item',
            'schedule.withinProcedureWindow': 'Within procedure window',
            'schedule.outsideProcedureWindow': 'Outside procedure window',
            'dashboard.itemCount': '{count} items',
            'dashboard.overdueProjects': 'Overdue projects: {count}',
            'dashboard.unassignedProjects': 'Projects without a clear assignee: {count}',
            'dashboard.lowProgressProjects': 'Projects below 25% progress: {count}',
            'dashboard.unstartedProjects': 'Projects with records not started: {count}',
            'dashboard.procedureProgress': '{done}/{total} records · {status}',
            'dashboard.bottleneckSummary': '{count} bottlenecks need attention',
            'dashboard.assignedWorkItems': '{assigned}/{total} work items assigned',
            'dashboard.notApplicableProject': 'Not applicable to this project',
            'dashboard.status.notStarted': 'Not started',
            'dashboard.status.completed': 'Completed',
            'dashboard.status.overdue': 'Overdue',
            'dashboard.status.dueSoon': 'Due soon',
            'dashboard.status.inProgress': 'In progress',
            'dashboard.status.started': 'Started',
            'dashboard.compactStep.1': 'Investor legal<br>documents',
            'dashboard.compactStep.2': 'Project planning<br>1/500',
            'dashboard.compactStep.3': 'Infrastructure<br>connection',
            'dashboard.compactStep.4': 'Environment',
            'dashboard.compactStep.5': 'Feasibility<br>review',
            'dashboard.compactStep.6': 'Post-approval<br>design',
            'dashboard.compactStep.7': 'Fire safety<br>review',
            'dashboard.compactStep.8': 'Construction<br>permit',
            'dashboard.compactStep.9': 'Construction &<br>acceptance',
            'revision.planned': '{revision} planned',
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
            'notFound.title': '未找到页面 — DLegal',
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
            'nav.scheduleTemplateRoadmap': '进度 / 路线图',
            'nav.industrialZones': '工业园区目录',
            'auth.login': '登录',
            'auth.loginPageAria': 'DLegal - 登录页面',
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
            'auth.resetPasswordIntro': '说明将发送到您的 Outlook 邮箱。',
            'auth.backToLogin': '返回登录',
            'notFound.code': '错误 404',
            'notFound.heading': '未找到页面',
            'notFound.description': '该地址不存在或已变更。请返回登录页面继续操作。',
            'notFound.back': '返回登录',
            'notFound.brandAria': '返回 DLegal 登录页面',
            'auth.actionCheckingLink': '正在检查链接',
            'auth.wait': '请稍候。',
            'auth.linkInvalid': '链接已失效',
            'auth.linkInvalidMessage': '链接可能已过期或已被使用。请申请发送新的邮件。',
            'auth.setPassword': '设置 DLegal 密码',
            'auth.setPasswordPrefix': '为 ',
            'auth.setPasswordSuffix': ' 创建新密码。此密码与您的 Microsoft 365 密码相互独立。',
            'auth.passwordRequirements': '密码要求',
            'auth.passwordRuleLength': '8 到 128 个字符',
            'auth.passwordRuleLowercase': '包含小写字母',
            'auth.passwordRuleUppercase': '包含大写字母',
            'auth.passwordRuleNumber': '包含数字',
            'auth.passwordRuleSpecial': '包含特殊字符',
            'auth.passwordRuleMatch': '两次输入的密码一致',
            'auth.saveNewPassword': '保存新密码',
            'auth.passwordInvalid': '密码尚未满足所有要求。',
            'auth.passwordResetExpired': '密码重置链接已过期或已被使用。请申请发送新的邮件。',
            'auth.newPasswordSaved': '新密码已保存',
            'auth.newPasswordSavedDescription': '现在可以使用刚创建的密码登录 DLegal。',
            'auth.emailVerified': '邮箱已验证',
            'auth.emailVerifiedDescription': '您的公司邮箱已验证成功。',
            'auth.emailRecovered': '邮箱已恢复',
            'auth.emailRecoveredDescription': '您之前的登录邮箱地址已恢复。',
            'auth.actionCompleted': '请求已完成',
            'auth.actionCompletedDescription': '您的账户变更已记录。',
            'auth.actionInvalid': '链接已过期、无效或已被使用。请申请新的链接。',
            'auth.authUnavailable': '认证服务尚未就绪，请稍后重试。',
            'auth.actionCodeMissing': '链接缺少验证代码。请重新打开邮件中的完整链接。',
            'auth.actionUnsupported': 'DLegal 不支持此类链接。',
            'auth.accountEmailFallback': '您的邮箱',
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
            'workflow.delegated.title': '代签到:',
            'workflow.delegated.message': '负责人保持不变；活动记录会准确记录您为执行人。',
            'workflow.checkIn': '签到',
            'workflow.checkInAny': '代为签到',
            'workflow.confirmCheckIn': '确认签到 {revision}',
            'workflow.confirmCheckInAny': '确认代为签到 {revision}',
            'myWork.step': '步骤 {step}',
            'myWork.title': '{name} 的工作',
            'myWork.participation': '参与 {projects} 个项目 · {procedures} 个流程',
            'myWork.projectCount': '{count} 个项目',
            'myWork.itemCount': '{visible}/{total} 个工作项',
            'myWork.daysRemaining': '剩余 {days} 天',
            'schedule.notApplicable': '不适用',
            'schedule.notScheduled': '未排期',
            'schedule.finishedLate': '晚完成 {days} 天',
            'schedule.finishedEarly': '提前完成 {days} 天',
            'schedule.finishedOnTime': '按时完成',
            'schedule.late': '逾期 {days} 天',
            'schedule.pastDue': '已逾期',
            'schedule.dueToday': '今日到期',
            'schedule.daysRemaining': '剩余 {days} 天',
            'schedule.dueSoon': '即将到期 · 剩余 {days} 天',
            'schedule.fromSourceWorkItem': '来自源工作项',
            'schedule.withinProcedureWindow': '在流程期限内',
            'schedule.outsideProcedureWindow': '超出流程期限',
            'dashboard.itemCount': '{count} 项',
            'dashboard.overdueProjects': '{count} 个逾期项目',
            'dashboard.unassignedProjects': '{count} 个项目尚未明确负责人',
            'dashboard.lowProgressProjects': '{count} 个项目进度低于 25%',
            'dashboard.unstartedProjects': '{count} 个项目资料尚未启动',
            'dashboard.procedureProgress': '{done}/{total} 份资料 · {status}',
            'dashboard.bottleneckSummary': '{count} 个瓶颈待处理',
            'dashboard.assignedWorkItems': '已分配 {assigned}/{total} 个工作项',
            'dashboard.notApplicableProject': '不适用于该项目',
            'dashboard.status.notStarted': '未开始',
            'dashboard.status.completed': '已完成',
            'dashboard.status.overdue': '逾期',
            'dashboard.status.dueSoon': '即将到期',
            'dashboard.status.inProgress': '进行中',
            'dashboard.status.started': '已启动',
            'dashboard.compactStep.1': '投资方<br>法律文件',
            'dashboard.compactStep.2': '1/500<br>项目规划',
            'dashboard.compactStep.3': '基础设施<br>接入',
            'dashboard.compactStep.4': '环境',
            'dashboard.compactStep.5': '可研<br>审查',
            'dashboard.compactStep.6': '批准后<br>设计',
            'dashboard.compactStep.7': '消防<br>审查',
            'dashboard.compactStep.8': '施工<br>许可',
            'dashboard.compactStep.9': '施工与<br>验收',
            'revision.planned': '{revision} 预计',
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
    const extensionCatalog = Object.fromEntries(LOCALES.map(value => [value, Object.create(null)]));
    const legacyTextCatalog = new Map();
    const managedInterfaceTexts = new Set();
    const textNodeBaselines = new WeakMap();
    const attributeBaselines = new WeakMap();
    const LEGACY_TRANSLATABLE_ATTRIBUTES = Object.freeze(['title', 'aria-label', 'placeholder', 'alt']);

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

    function getTranslation(targetLocale, key, fallback = '') {
        const normalizedKey = String(key || '').trim();
        return CATALOG[targetLocale]?.[normalizedKey]
            ?? extensionCatalog[targetLocale]?.[normalizedKey]
            ?? CATALOG.vi[normalizedKey]
            ?? extensionCatalog.vi[normalizedKey]
            ?? fallback
            ?? normalizedKey;
    }

    function tForLocale(targetLocale, key, params = {}, fallback = '') {
        const value = getTranslation(normalizeLocale(targetLocale), key, fallback);
        return interpolate(value, params);
    }

    function t(key, params = {}, fallback = '') {
        return tForLocale(locale, key, params, fallback);
    }

    function registerCatalog(namespace, catalog) {
        const catalogName = String(namespace || '').trim();
        if (!catalogName || !catalog || typeof catalog !== 'object') {
            throw new TypeError('DLegalI18n.registerCatalog requires a named locale catalog.');
        }
        const referenceKeys = Object.keys(catalog.vi || {}).sort();
        LOCALES.forEach(targetLocale => {
            const keys = Object.keys(catalog[targetLocale] || {}).sort();
            if (keys.length !== referenceKeys.length || keys.some((key, index) => key !== referenceKeys[index])) {
                throw new Error(`DLegalI18n catalog ${catalogName} must contain the same keys for every locale.`);
            }
        });
        referenceKeys.forEach(key => {
            if (CATALOG.vi[key] !== undefined || extensionCatalog.vi[key] !== undefined) {
                throw new Error(`DLegalI18n catalog key already registered: ${key}`);
            }
            LOCALES.forEach(targetLocale => {
                extensionCatalog[targetLocale][key] = String(catalog[targetLocale][key]);
            });
        });
        translateDocument();
        return catalogName;
    }

    function registerTextCatalog(namespace, entries) {
        const catalogName = String(namespace || '').trim();
        if (!catalogName || !entries || typeof entries !== 'object') {
            throw new TypeError('DLegalI18n.registerTextCatalog requires named Vietnamese UI text entries.');
        }
        Object.entries(entries).forEach(([source, translations]) => {
            if (!translations || typeof translations !== 'object') {
                throw new TypeError(`DLegalI18n text entry ${source} must define every locale.`);
            }
            const normalizedSource = String(source);
            const record = {};
            LOCALES.forEach(targetLocale => {
                if (typeof translations[targetLocale] !== 'string') {
                    throw new TypeError(`DLegalI18n text entry ${source} is missing ${targetLocale}.`);
                }
                record[targetLocale] = translations[targetLocale];
            });
            if (record.vi !== normalizedSource) {
                throw new Error(`DLegalI18n text entry ${source} must preserve its Vietnamese source exactly.`);
            }
            const existing = legacyTextCatalog.get(normalizedSource);
            if (existing && JSON.stringify(existing) !== JSON.stringify(record)) {
                throw new Error(`DLegalI18n text entry already registered: ${source}`);
            }
            legacyTextCatalog.set(normalizedSource, Object.freeze(record));
            LOCALES.forEach(targetLocale => managedInterfaceTexts.add(record[targetLocale]));
        });
        translateDocument();
        return catalogName;
    }

    function pageTitle() {
        const body = root.document?.body;
        if (body?.classList.contains('auth-not-found-page')) return t('notFound.title');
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
        const labelKey = element.dataset?.i18nLabel;
        if (labelKey) {
            const label = element.querySelector?.('[data-i18n-label-content], .auth-button-label');
            (label || element).textContent = t(labelKey);
        }
        ['title', 'aria-label', 'placeholder'].forEach(attribute => {
            const attributeKey = element.dataset?.[`i18n${attribute.replace(/(^|-)([a-z])/g, (_m, _dash, char) => char.toUpperCase())}`];
            if (attributeKey) element.setAttribute(attribute, t(attributeKey));
        });
    }

    function splitWhitespace(value) {
        const source = String(value || '');
        const leading = source.match(/^\s*/)?.[0] || '';
        const trailing = source.match(/\s*$/)?.[0] || '';
        return {
            leading,
            content: source.slice(leading.length, source.length - trailing.length),
            trailing,
        };
    }

    function normalizeLegacyText(value) {
        return String(value || '').replace(/\s+/g, ' ').trim();
    }

    function findLegacyTextTranslation(value, targetLocale = locale) {
        const { leading, content, trailing } = splitWhitespace(value);
        const translation = legacyTextCatalog.get(normalizeLegacyText(content));
        if (!translation) return null;
        const normLocale = normalizeLocale(targetLocale);
        return `${leading}${translation[normLocale] || translation.vi}${trailing}`;
    }

    function isManagedInterfaceText(value) {
        const { content } = splitWhitespace(value);
        const normalized = normalizeLegacyText(content);
        return Boolean(normalized) && managedInterfaceTexts.has(normalized);
    }

    function getOverflowMode(element) {
        const tagName = String(element?.tagName || '').toUpperCase();
        return /^(?:A|BUTTON|OPTION)$/.test(tagName) ? 'compact' : 'wrap';
    }

    function annotateLocalizedText(element, translation) {
        const target = element?.closest?.('a, button, option') || element;
        if (!target?.classList) return;
        const mode = getOverflowMode(target);
        const generatedTitle = target.dataset?.i18nGeneratedTitle === 'true';
        if (locale === 'vi') {
            target.classList.remove('dlegal-localized-text', 'dlegal-localized-text--compact', 'dlegal-localized-text--wrap');
            if (generatedTitle) {
                target.removeAttribute('title');
                delete target.dataset.i18nGeneratedTitle;
            }
            return;
        }
        target.classList.add('dlegal-localized-text', `dlegal-localized-text--${mode}`);
        if (mode !== 'compact' || target.getAttribute('title')) return;
        target.setAttribute('title', normalizeLegacyText(translation));
        target.dataset.i18nGeneratedTitle = 'true';
    }

    function shouldSkipLegacyElement(element) {
        return !element
            || element.closest?.('[data-i18n-skip], [data-i18n], script, style, template, textarea, pre, code, [contenteditable="true"]');
    }

    function translateLegacyTextNode(node) {
        if (!node || node.nodeType !== 3 || shouldSkipLegacyElement(node.parentElement)) return;
        const baseline = textNodeBaselines.get(node) ?? node.nodeValue;
        if (!textNodeBaselines.has(node)) textNodeBaselines.set(node, baseline);
        const translated = findLegacyTextTranslation(baseline);
        if (translated !== null) {
            annotateLocalizedText(node.parentElement, translated);
            if (node.nodeValue !== translated) node.nodeValue = translated;
        }
    }

    function translateLegacyAttribute(element, attribute) {
        if (!element || shouldSkipLegacyElement(element) || element.dataset?.[`i18n${attribute.replace(/(^|-)([a-z])/g, (_match, _dash, char) => char.toUpperCase())}`]) return;
        const current = element.getAttribute(attribute);
        if (current === null) return;
        let baselines = attributeBaselines.get(element);
        if (!baselines) {
            baselines = Object.create(null);
            attributeBaselines.set(element, baselines);
        }
        const baseline = baselines[attribute] ?? current;
        if (baselines[attribute] === undefined) baselines[attribute] = baseline;
        const translated = findLegacyTextTranslation(baseline);
        if (translated !== null && current !== translated) element.setAttribute(attribute, translated);
    }

    function translateLegacyInterface(scope) {
        if (!scope || !root.document?.createTreeWalker) return;
        const textWalker = root.document.createTreeWalker(scope, root.NodeFilter?.SHOW_TEXT || 4);
        let node = textWalker.nextNode();
        while (node) {
            translateLegacyTextNode(node);
            node = textWalker.nextNode();
        }
        const attributeSelector = '[title], [aria-label], [placeholder], [alt]';
        if (scope.nodeType === 1 && scope.matches?.(attributeSelector)) {
            LEGACY_TRANSLATABLE_ATTRIBUTES.forEach(attribute => translateLegacyAttribute(scope, attribute));
        }
        scope.querySelectorAll?.(attributeSelector).forEach(element => {
            LEGACY_TRANSLATABLE_ATTRIBUTES.forEach(attribute => translateLegacyAttribute(element, attribute));
        });
    }

    const FLAG_SVGS = {
        vi: '<svg class="dlegal-flag-icon" viewBox="0 0 30 20" width="20" height="14" aria-hidden="true"><rect width="30" height="20" fill="#da251d" rx="2"/><polygon points="15,4 16.5,8.8 21.5,8.8 17.5,11.8 19,16.6 15,13.6 11,16.6 12.5,11.8 8.5,8.8 13.5,8.8" fill="#ffff00"/></svg>',
        en: '<svg class="dlegal-flag-icon" viewBox="0 0 60 40" width="20" height="14" aria-hidden="true"><clipPath id="dlegal-flag-uk"><rect width="60" height="40" rx="3"/></clipPath><g clip-path="url(#dlegal-flag-uk)"><rect width="60" height="40" fill="#012169"/><path d="M0,0 L60,40 M60,0 L0,40" stroke="#fff" stroke-width="8"/><path d="M0,0 L60,40" stroke="#C8102E" stroke-width="4"/><path d="M60,0 L0,40" stroke="#C8102E" stroke-width="4"/><path d="M30,0 v40 M0,20 h60" stroke="#fff" stroke-width="12"/><path d="M30,0 v40 M0,20 h60" stroke="#C8102E" stroke-width="7"/></g></svg>',
        'zh-CN': '<svg class="dlegal-flag-icon" viewBox="0 0 30 20" width="20" height="14" aria-hidden="true"><rect width="30" height="20" fill="#de2910" rx="2"/><polygon points="5,2.5 5.9,5.2 8.8,5.2 6.4,6.9 7.3,9.6 5,7.9 2.7,9.6 3.6,6.9 1.2,5.2 4.1,5.2" fill="#ffde00"/><polygon points="10,1.5 10.3,2.4 11.2,2.4 10.5,3 10.8,3.8 10,3.3 9.2,3.8 9.5,3 8.8,2.4 9.7,2.4" fill="#ffde00"/><polygon points="12,3.5 12.3,4.4 13.2,4.4 12.5,5 12.8,5.8 12,5.3 11.2,5.8 11.5,5 10.8,4.4 11.7,4.4" fill="#ffde00"/><polygon points="12,6.5 12.3,7.4 13.2,7.4 12.5,8 12.8,8.8 12,8.3 11.2,8.8 11.5,8 10.8,7.4 11.7,7.4" fill="#ffde00"/><polygon points="10,8.5 10.3,9.4 11.2,9.4 10.5,10 10.8,10.8 10,10.3 9.2,10.8 9.5,10 8.8,9.4 9.7,9.4" fill="#ffde00"/></svg>',
    };

    function translateDocument(scope = root.document) {
        if (!scope?.querySelectorAll) return;
        if (scope.matches?.('[data-i18n]')) translateElement(scope);
        scope.querySelectorAll('[data-i18n], [data-i18n-label], [data-i18n-title], [data-i18n-aria-label], [data-i18n-placeholder]')
            .forEach(translateElement);
        scope.querySelectorAll('[data-language-current]').forEach(element => {
            element.textContent = locale === 'zh-CN' ? 'ZH' : locale.toUpperCase();
        });
        const currentFlagHtml = FLAG_SVGS[locale] || FLAG_SVGS.vi;
        scope.querySelectorAll('.dlegal-language-trigger').forEach(trigger => {
            const flagEl = trigger.querySelector('.dlegal-flag-icon, .dlegal-flag-wrap');
            if (flagEl) {
                flagEl.outerHTML = currentFlagHtml;
            } else {
                const iconFa = trigger.querySelector('.fa-language');
                if (iconFa) {
                    iconFa.outerHTML = currentFlagHtml;
                }
            }
        });
        scope.querySelectorAll('[data-dlegal-locale]').forEach(button => {
            const btnLocale = button.dataset.dlegalLocale;
            const selected = btnLocale === locale;
            button.setAttribute('aria-selected', String(selected));
            button.classList.toggle('is-selected', selected);
            if (!button.querySelector('.dlegal-flag-icon')) {
                const flag = FLAG_SVGS[btnLocale];
                if (flag) {
                    button.insertAdjacentHTML('afterbegin', flag + ' ');
                }
            }
        });
        translateLegacyInterface(scope);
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
        const formatOptions = Object.keys(options || {}).length
            ? options
            : { day: '2-digit', month: '2-digit', year: 'numeric' };
        const hasNumericCalendarDate = ['day', 'year'].some(key => Object.prototype.hasOwnProperty.call(formatOptions, key))
            || ['numeric', '2-digit'].includes(formatOptions.month);
        return new Intl.DateTimeFormat(hasNumericCalendarDate ? 'vi-VN' : locale, formatOptions).format(date);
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
            records.forEach(record => {
                if (record.type === 'attributes' && LEGACY_TRANSLATABLE_ATTRIBUTES.includes(record.attributeName)) {
                    translateLegacyAttribute(record.target, record.attributeName);
                    return;
                }
                record.addedNodes.forEach(node => {
                    if (node.nodeType === 1) {
                        translateDocument(node);
                        bindLanguageSwitcher();
                    }
                    if (node.nodeType === 3) translateLegacyTextNode(node);
                });
            });
        });
        observer.observe(root.document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: LEGACY_TRANSLATABLE_ATTRIBUTES,
        });
    }

    root.DLegalI18n = Object.freeze({
        t,
        tForLocale,
        setLocale,
        getLocale,
        formatDate,
        formatNumber,
        registerCatalog,
        registerTextCatalog,
        isManagedInterfaceText,
        getOverflowMode,
        translateText: findLegacyTextTranslation,
        translateTextForLocale: (value, targetLocale) => findLegacyTextTranslation(value, targetLocale),
        translateAttribute: translateLegacyAttribute,
        translateDocument,
        __catalog: CATALOG,
        __extensions: extensionCatalog,
    });

    if (root.document?.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', start, { once: true });
    else start();
}(window));
