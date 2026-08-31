const assert = require('node:assert/strict');
const fs = require('node:fs');

function read(file) {
    return fs.readFileSync(file, 'utf8');
}

const landing = read('index.html');
const application = read('app.html');
const admin = read('admin-users.html');
const action = read('auth-action.html');
const authClient = read('assets/js/auth-client.mjs');
const profileAvatar = read('assets/js/profile-avatar.mjs');
const authLanding = read('assets/js/auth-landing.js');
const authActionEntry = read('assets/js/auth-action-entry.mjs');
const adminUsersEntry = read('assets/js/admin-users-entry.mjs');
const core = read('assets/js/core.js');
const adminClient = read('assets/js/admin-users.js');
const authCss = read('assets/css/auth-portal.css');
const authUi = read('assets/js/auth-ui.js');
const chatbot = read('assets/js/chatbot.js');
const i18n = read('assets/js/i18n.js');
const library = read('assets/js/library.js');
const firebaseConfig = read('assets/js/firebase-config.js');
const firebaseJson = JSON.parse(read('firebase.json'));
const vercel = JSON.parse(read('vercel.json'));

assert.match(landing, /auth-landing-entry[.]mjs/);
assert.match(landing, /[.]\/assets\/css\/auth-portal[.]css/);
assert.match(landing, /id="localFileWarning"/);
assert.match(landing, /auth-local-guard[.]js/);
assert.match(landing, /id="loginTitle"/);
assert.doesNotMatch(landing, /auth-intro|loginIntroTitle/);
assert.equal(fs.existsSync('scripts/dev-server.js'), true);
assert.match(action, /auth-action-entry[.]mjs/);
assert.match(admin, /admin-users-entry[.]mjs/);
assert.match(admin, /assets\/js\/firebase-config[.]js/, 'Trang quản trị phải nạp cấu hình Firebase trước auth-client modular.');
for (const html of [landing, application, action, admin]) {
    assert.match(html, /data-language-switcher/, 'Các bề mặt chính phải có bộ chọn ngôn ngữ.');
    assert.match(html, /assets\/js\/i18n[.]js/, 'Các bề mặt chính phải nạp DLegalI18n.');
}
assert.match(i18n, /DLegalI18n/);
assert.match(i18n, /['"]zh-CN['"]/);
assert.match(admin, /id="toggleMemberStatusAction"/);
assert.match(admin, /Gửi lại email kích hoạt/, 'Nút resendSetupEmail phải mô tả đúng email kích hoạt, không gọi nhầm là đặt lại mật khẩu.');
assert.doesNotMatch(admin, /Gửi email đặt lại mật khẩu/, 'Không được hiển thị nhãn đặt lại mật khẩu cho luồng chỉ gửi email kích hoạt.');
assert.match(adminClient, /Kích hoạt tài khoản/);
assert.match(adminClient, /member[.]status === 'active' [?] 'suspended' : 'active'/);
for (const html of [landing, action, admin]) {
    assert.doesNotMatch(html, /firebase-auth-compat/);
    assert.doesNotMatch(html, /firebase-(?:app|firestore|storage)-compat/);
    assert.doesNotMatch(html, /auth-client[.]js/);
}

assert.match(application, /<html[^>]+dlegal-auth-pending/);
assert.match(application, /app-session-entry[.]mjs/);
assert.match(application, /id="authAdminUsersLink"/);
assert.match(application, /id="authAdminUsersLink"[\s\S]*?Quản trị hệ thống/);
assert.match(read('assets/css/00-base.css'), /\.auth-avatar-editor\s*\{[\s\S]*?gap:\s*6px\s+10px;[\s\S]*?padding:\s*8px\s+10px;/);
assert.match(read('assets/css/00-base.css'), /\.auth-avatar-button\s*\{[\s\S]*?min-height:\s*32px;[\s\S]*?padding:\s*0\s+9px;/);
assert.match(read('assets/css/00-base.css'), /\.auth-avatar-status\s*\{[\s\S]*?min-height:\s*0;/);
assert.match(admin, /id="scheduleTemplateRoadmapRevisionSelect"/, 'Mẫu lộ trình phải là dropdown có thể chọn cạnh Mẫu Tiến độ.');
assert.doesNotMatch(admin, /id="scheduleTemplateRoadmapRevision"/, 'Không giữ nhãn nguồn lộ trình tĩnh sau khi đã có dropdown.');
assert.match(authCss, /\.admin-schedule-roadmap-field\s*\{[\s\S]*?min-width:/, 'Dropdown nguồn lộ trình phải có vùng hiển thị đủ rõ trên desktop.');
assert.match(read('assets/js/admin-governance.js'), /admin-governance-sub-block-project-access/);
assert.match(read('assets/css/auth-portal.css'), /\.admin-governance-sub-block-project-access[\s\S]*?border-bottom:\s*none;/);
assert.match(read('assets/css/auth-portal.css'), /\.admin-governance-sub-block-project-access\s*\+\s*\.admin-governance-sub-block-ai[\s\S]*?border-top:\s*1px\s+solid/);
assert.match(read('assets/css/auth-portal.css'), /\.admin-governance-sub-block-project-access\s*>\s*\.admin-governance-view\s*>\s*\.admin-governance-list[\s\S]*?max-height:\s*clamp\(144px,\s*22vh,\s*190px\);[\s\S]*?overflow-y:\s*auto;/);
assert.match(application, /id="authChangePasswordBtn"/);
assert.match(application, /id="authPasswordChangeStatus"/);
assert.match(application, /id="headerAccountAvatarImage"/);
assert.match(application, /id="authAccountAvatarImage"/);
assert.match(application, /id="authAvatarInput"/);
assert.match(application, /id="authAvatarUploadBtn"/);
assert.match(application, /id="authAvatarRemoveBtn"/);
assert.match(read('assets/js/app-session-entry.mjs'), /profile-avatar[.]mjs/);
assert.match(adminUsersEntry, /profile-avatar[.]mjs/);
assert.match(authActionEntry, /auth-client[.]mjs[?]v=20260831-02/);
assert.match(adminUsersEntry, /auth-client[.]mjs[?]v=20260831-02/);
assert.match(adminUsersEntry, /admin-users[.]js[?]v=20260827-01/);

assert.match(authClient, /browserLocalPersistence/);
assert.doesNotMatch(authClient, /browserSessionPersistence/);
assert.doesNotMatch(authClient, /TotpMultiFactorGenerator/);
assert.doesNotMatch(authClient, /auth\/multi-factor-auth-required/);
assert.doesNotMatch(authClient, /getMultiFactorResolver/);
assert.doesNotMatch(authClient, /completeTotpSignIn/);
assert.doesNotMatch(authClient, /beginTotpEnrollment/);
assert.doesNotMatch(authClient, /completeTotpEnrollment/);
assert.doesNotMatch(authClient, /firebase-functions/);
assert.doesNotMatch(authClient, /\b(?:getFunctions|httpsCallable)\b/);
assert.match(authClient, /AUTH_RPC_ENDPOINT\s*=\s*['"]\/api\/auth-rpc['"]/);
assert.match(authClient, /AUTH_PERSISTENCE_TIMEOUT_MS\s*=\s*5\s*\*\s*1000/);
assert.match(authClient, /AUTH_TOKEN_TIMEOUT_MS\s*=\s*8\s*\*\s*1000/);
assert.match(authClient, /AUTH_RPC_TIMEOUT_MS\s*=\s*12\s*\*\s*1000/);
assert.match(authClient, /AUTH_SESSION_ACTIONS\s*=\s*new Set\(\[['"]bootstrapSession['"],\s*['"]completeFirstActivation['"]\]\)/);
assert.match(authClient, /session[?][.]featureFlags[?][.]projectDataSplit\s*===\s*true/);
assert.match(authClient, /AUTH_SESSION_ACTIONS[.]has\(action\)\s*[?]\s*new AbortController\(\)\s*:\s*null/);
assert.match(authClient, /if \(controller\) requestOptions[.]signal = controller[.]signal/);
assert.match(authClient, /if \(timeoutId !== null\) globalThis[.]clearTimeout\(timeoutId\)/);
assert.match(authClient, /persistenceGate\s*=\s*\(async \(\) =>/);
assert.match(authClient, /Promise[.]all\(\[\s*getUserIdToken\(auth[.]currentUser,\s*false\)/);
assert.match(authClient, /session[?][.]refreshTokenRequired\s*===\s*true/);
assert.match(authClient, /getUserIdToken\(auth[.]currentUser,\s*true\)/);
assert.match(authClient, /RECENT_BOOTSTRAP_MAX_AGE_MS\s*=\s*60\s*\*\s*1000/);
assert.match(authClient, /sessionStorage[.]setItem\(RECENT_BOOTSTRAP_KEY/);
assert.match(authClient, /sessionStorage[.]removeItem\(RECENT_BOOTSTRAP_KEY/);
assert.match(core, /consumeRecentBootstrap[?][.]\(user[.]uid\)/);
assert.match(core, /getAccessProfile\(user,\s*false\)/);
assert.doesNotMatch(core, /forceProfileRefresh\s*=\s*!window[.]DLegalAuthClient/);
assert.match(core, /isFatalSessionError[?][.]\(error\)/);
assert.match(core, /withProjectAuthDeadline\(/);
assert.match(core, /initialStateTimeoutId\s*=\s*window[.]setTimeout/);
assert.match(core, /projectAuthUnsubscribe\s*=\s*null;\s*if \(typeof unsubscribe === ['"]function['"]\) unsubscribe\(\)/);
assert.match(authUi, /showRetry:\s*true/);
assert.match(core, /subscribeAccessPolicy[?][.]\(/);
assert.match(core, /window[.]location[.]reload\(\)/);
assert.match(authClient, /Authorization:\s*`Bearer \$\{idToken\}`/);
assert.match(authClient, /headers\[['"]X-Firebase-AppCheck['"]\]\s*=\s*appCheckToken/);
assert.match(authClient, /credentials:\s*['"]same-origin['"]/);
assert.match(authClient, /const action\s*=\s*String\(name/);
assert.match(authClient, /body:\s*JSON[.]stringify\(\{\s*action,/);
assert.match(authClient, /data:\s*payload/);
assert.match(firebaseConfig, /dacvn[.]com[.]vn/);
assert.match(firebaseConfig, /dinco[.]com[.]vn/);
assert.doesNotMatch(firebaseConfig, /bootstrapOwnerEmail/);
assert.doesNotMatch(landing, /id="mfaChallengeDialog"/);
assert.doesNotMatch(landing, /id="mfaEnrollmentDialog"/);
assert.doesNotMatch(authLanding, /Mfa|mfa/);
assert.match(authLanding, /session\s*=\s*await client[.]completeFirstActivation\(\)/);
assert.doesNotMatch(
    authLanding,
    /await client[.]completeFirstActivation\(\);\s*session\s*=\s*await client[.]bootstrapSession\(\)/,
);
assert.match(authLanding, /client[.]isFatalSessionError\(error\)/);
assert.match(library, /DOMContentLoaded/);
assert.doesNotMatch(library, /window[.]addEventListener\(['"]load['"],\s*async/);

assert.match(profileAvatar, /AVATAR_COLLECTION\s*=\s*['"]dlegal_user_avatars['"]/);
assert.match(profileAvatar, /MAX_IMAGE_DATA_CHARS\s*=\s*90_000/);
assert.match(profileAvatar, /MAX_LISTED_IMAGE_DATA_CHARS\s*=\s*24_000/);
assert.match(profileAvatar, /MAX_SOURCE_BYTES\s*=\s*5\s*\*\s*1024\s*\*\s*1024/);
assert.match(profileAvatar, /serverTimestamp\(\)/);
assert.match(profileAvatar, /data:image\\?\/webp;base64/);
assert.match(profileAvatar, /getContext\(expectedUid/);
assert.match(profileAvatar, /user[.]uid\s*!==\s*expectedUid/);
assert.doesNotMatch(profileAvatar, /dlegal\/app_state/);
assert.match(authUi, /saveOwnAvatar\(imageData,\s*expectedUid\)/);
assert.match(authUi, /removeOwnAvatar\(expectedUid\)/);
assert.match(authUi, /avatarLoadingUid\s*===\s*uid/);
assert.match(authUi, /avatarLoadedUid\s*=\s*uid/);
assert.match(authUi, /avatarEditor[.]hidden\s*=\s*!isReady/);
assert.match(adminClient, /loadOwnAvatar[?][.]\(expectedUid\)/);

assert.match(admin, /id="confirmAdminActionReason"/);
assert.match(admin, /assets\/vendor\/fontawesome\/css\/all[.]min[.]css/);
assert.match(admin, /id="currentUserAvatarImage"/);
assert.match(admin, /id="memberAvatarPreviewImage"/, 'Popup quản lý người dùng phải có vùng xem trước Avatar.');
assert.match(admin, /id="memberAvatarFileInput"/, 'Admin phải có thể chọn ảnh đại diện cho người dùng được quản lý.');
assert.match(admin, /id="saveMemberAvatar"/, 'Popup phải có thao tác lưu Avatar đã chọn.');
assert.match(admin, /id="removeMemberAvatar"/, 'Popup phải có thao tác bỏ Avatar hiện có.');
assert.match(adminClient, /client[.]call\('saveMemberAvatar'/, 'Avatar thành viên phải lưu qua RPC quản trị, không ghi trực tiếp từ trình duyệt.');
assert.match(adminClient, /client[.]call\('removeMemberAvatar'/, 'Xóa Avatar thành viên phải đi qua RPC quản trị.');
assert.match(adminClient, /avatarImageData/, 'Danh sách người dùng phải dùng Avatar trả về an toàn từ máy chủ.');
assert.match(adminClient, /avatarPresent/, 'Avatar cũ vượt giới hạn xem trước vẫn phải cho phép Admin thay hoặc bỏ.');
assert.match(adminClient, /maxImageDataChars:\s*window[.]DLegalProfileAvatar[?][.]MAX_LISTED_IMAGE_DATA_CHARS/, 'Ảnh do Admin chọn phải được tối ưu theo dung lượng hiển thị trong danh sách.');
assert.match(adminClient, /image[.]addEventListener\('error'/, 'Ảnh Avatar lỗi phải tự trở về chữ viết tắt.');
assert.match(authCss, /\.admin-member-avatar > img\s*\{[^}]*object-fit:\s*cover\s*;/, 'Ảnh Avatar trong danh sách phải được cắt vừa khung tròn.');
assert.match(admin, /Chỉ bắt buộc cột email/);
assert.doesNotMatch(admin, /id="createMemberName"[^>]+required/);
assert.match(admin, /id="createMemberPassword"/);
assert.match(admin, /id="createMemberPasswordConfirm"/);
assert.match(admin, /id="createMemberReauthenticatePanel"/, 'Thêm người dùng phải có vùng nhập mật khẩu hiện tại khi phiên quản trị hết hạn.');
assert.match(admin, /id="createMemberReauthenticatePassword"[^>]+autocomplete="current-password"/, 'Ô xác thực lại khi thêm người dùng phải dùng mật khẩu hiện tại.');
assert.match(admin, /id="createMemberReauthenticatePassword"[^>]+disabled/, 'Ô xác thực lại đang ẩn phải bị vô hiệu hóa để không chặn lần gửi form đầu tiên.');
assert.match(admin, /for="createMemberReauthenticatePassword"[^>]+data-i18n="admin\.members\.create\.reauthLabel"/, 'Nhãn xác thực lại khi thêm người dùng phải hỗ trợ đa ngôn ngữ.');
assert.match(admin, /Không gửi mật khẩu qua email/);
assert.match(admin, /id="rolePermissionAdminTab"/);
assert.match(admin, /class="admin-workspace-layout"/, 'Trang quản trị phải có bố cục menu trái và vùng nội dung riêng');
assert.match(admin, /class="[^"]*\badmin-side-nav\b/, 'Các tab quản trị phải hiển thị trong menu ép cạnh trái trên desktop');
assert.doesNotMatch(admin, /class="admin-heading-row"/, 'Trang quản trị không được giữ vùng tiêu đề trang dư thừa phía trên nội dung.');
assert.match(
    admin,
    /class="admin-toolbar-actions"[\s\S]*?id="adminPrimaryActions"/,
    'Thao tác nhập và thêm người dùng phải vẫn nằm trong thanh công cụ của tab Người dùng sau khi bỏ tiêu đề trang.'
);
assert.match(
    admin,
    /class="admin-schedule-template-actions"[\s\S]*?id="scheduleTemplateRoadmapRevisionSelect"[\s\S]*?id="scheduleTemplateRevisionSelect"[\s\S]*?id="applyScheduleTemplateRevisionButton"[\s\S]*?id="scheduleTemplateReason"[\s\S]*?id="saveScheduleTemplateButton"[\s\S]*?id="scheduleTemplateAnchorField"[\s\S]*?id="refreshScheduleTemplateButton"/,
    'Mẫu lộ trình phải đứng trước Mẫu Tiến độ; Áp dụng, tên mẫu, Lưu Mẫu, bước mốc neo và Làm mới phải cùng nằm trong hàng thao tác.'
);
assert.match(admin, /data-i18n="admin\.schedule\.roadmapSource">Mẫu lộ trình<\/span>/, 'Nhãn nguồn phải hiển thị là Mẫu lộ trình.');
assert.match(admin, /data-i18n="schedule\.revision\.label">Mẫu Tiến độ<\/span>/, 'Dropdown mẫu phải hiển thị nhãn Mẫu Tiến độ.');
assert.match(admin, /data-i18n="admin\.schedule\.revisionName">Tên Mẫu tiến độ<\/label>/, 'Ô tên phải hiển thị nhãn Tên Mẫu tiến độ.');
assert.match(admin, /id="scheduleTemplateReauthenticatePanel"/, 'Mẫu tiến độ phải có vùng xác thực lại khi phiên quản trị quá hạn.');
assert.match(admin, /id="scheduleTemplateReauthenticatePassword"/, 'Vùng xác thực lại mẫu tiến độ phải nhận mật khẩu hiện tại.');
assert.match(admin, /id="confirmScheduleTemplateReauthenticate"/, 'Vùng xác thực lại phải có nút xác thực và tiếp tục lưu.');
assert.match(admin, /data-i18n="admin\.schedule\.reauthLabel"/, 'Nhãn xác thực lại phải hỗ trợ đa ngôn ngữ.');
assert.match(admin, /data-i18n-placeholder="admin\.schedule\.reauthPasswordPlaceholder"/, 'Placeholder mật khẩu xác thực lại phải hỗ trợ đa ngôn ngữ.');
assert.match(admin, /data-i18n="admin\.schedule\.reauthSubmit"/, 'Nút xác thực và lưu phải hỗ trợ đa ngôn ngữ.');
assert.match(read('assets/js/i18n-admin-catalog.js'), /admin\.schedule\.reauthRequired/, 'Thông báo phiên xác thực quá hạn phải có catalog VI\/EN\/中文.');
assert.match(read('assets/js/i18n-admin-catalog.js'), /admin\.members\.create\.reauthRequired/, 'Thông báo xác thực lại khi thêm người dùng phải có catalog VI\/EN\/中文.');
assert.match(
    admin,
    /id="scheduleTemplateSaveError"[\s\S]*?id="scheduleTemplateEditor"/,
    'Lỗi lưu mẫu phải nằm trước vùng Gantt để luôn nhìn thấy trên màn hình thấp.'
);
assert.match(
    adminClient,
    /requiresRecentAuthentication\(error\)[\s\S]*?setScheduleTemplateReauthenticationPanel\(true\)/,
    'Lỗi phiên quản trị quá hạn phải mở vùng xác thực lại ngay tại Mẫu tiến độ.'
);
assert.match(
    adminClient,
    /reauthenticateWithPassword\(password\)[\s\S]*?saveScheduleTemplate\(\)/,
    'Sau khi xác thực lại thành công, hệ thống phải tự tiếp tục lưu bản nháp mẫu tiến độ.'
);
assert.match(
    adminClient,
    /const interactionLocked = scheduleTemplateSaving \|\| !elements\.scheduleTemplateReauthenticatePanel\.hidden;[\s\S]*?scheduleTemplateEditor\.inert = interactionLocked;[\s\S]*?refreshScheduleTemplateButton\.disabled = interactionLocked;/,
    'Trong lúc lưu hoặc chờ xác thực lại phải khóa editor và Làm mới để không làm mất bản nháp.'
);
assert.match(
    admin,
    /class="admin-schedule-grid-card-head"[\s\S]*?id="scheduleTemplateAddStepButton"/,
    'Nút thêm thủ tục phải nằm trên tiêu đề Danh sách thủ tục.'
);
assert.match(
    admin,
    /class="admin-schedule-gantt-head"[\s\S]*?id="scheduleTemplateGanttLegend"/,
    'Chú giải Gantt phải nằm trong thanh tiêu đề biểu đồ.'
);
assert.doesNotMatch(
    admin,
    /class="admin-permission-savebar admin-schedule-savebar"/,
    'Không giữ lại thanh lưu mẫu riêng phía dưới phần Gantt.'
);
assert.doesNotMatch(
    admin,
    /id="refreshScheduleTemplateButton"[^>]*\bauth-button-small\b/,
    'Nút Làm mới của mẫu tiến độ phải dùng chiều cao chuẩn để bằng ô Bước mốc neo.'
);
assert.match(admin, /id="scheduleTemplateAnchorField" hidden/, 'Mốc neo phải ẩn trong khi mẫu tiến độ đang tải để không nhận thao tác vào dữ liệu cũ.');
assert.match(admin, /id="scheduleTemplateRevisionSelect"/, 'Mẫu tiến độ phải có dropdown chọn revision.');
assert.match(admin, /id="scheduleTemplateRoadmapRevisionSelect"/, 'Mẫu tiến độ phải cho chọn revision Mẫu lộ trình đang làm nguồn.');
assert.match(admin, /id="applyScheduleTemplateRevisionButton"/, 'Mẫu tiến độ phải có thao tác áp dụng revision cũ.');
assert.match(
    admin,
    /id="applyScheduleTemplateRevisionButton"[^>]*data-i18n="governance\.revision\.apply">Áp dụng<\/button>/,
    'Nút áp dụng revision phải dùng nhãn ngắn Áp dụng.'
);
assert.match(
    admin,
    /id="saveScheduleTemplateButton"[\s\S]*?data-i18n="governance\.schedule\.save">Lưu Mẫu<\/span>/,
    'Nút lưu mẫu tiến độ phải dùng nhãn ngắn Lưu Mẫu.'
);
assert.doesNotMatch(admin, /Áp dụng revision<\/button>/, 'Không được giữ nhãn dài Áp dụng revision trong nút mẫu tiến độ.');
assert.doesNotMatch(admin, /Lưu mẫu tiến độ<\/span>/, 'Không được giữ nhãn dài Lưu mẫu tiến độ trong nút mẫu tiến độ.');
assert.match(admin, /id="deleteScheduleTemplateRevisionButton"/, 'Mẫu tiến độ phải có thao tác xóa revision cũ.');
assert.match(admin, /id="roadmapTemplateSubtab"/, 'Mẫu tiến độ phải có tab con Mẫu lộ trình.');
assert.doesNotMatch(admin, /class="admin-schedule-template-head"/, 'Không được giữ lại hàng tiêu đề mẫu tiến độ cũ, vốn làm phần đầu trang quá cao.');
assert.match(
    authCss,
    /@media\s*\(min-width:\s*901px\)\s*\{[\s\S]*?\.admin-main\s*\{[^}]*display:\s*grid\s*;[^}]*grid-template-columns:\s*248px\s+minmax\(0,\s*1fr\)\s*;[^}]*width:\s*100%\s*;/,
    'Desktop phải mở rộng menu trái đủ để nhãn Mẫu tiến độ / Lộ trình nằm trên một hàng.'
);
assert.match(authCss, /\.admin-side-nav \.admin-section-tab\s*\{[\s\S]*white-space:\s*nowrap;/, 'Nhãn menu quản trị không được tự xuống dòng khi sidebar đã đủ rộng.');
assert.match(authCss, /\.admin-workspace-layout\s*\{\s*display:\s*contents\s*;\s*\}/, 'Desktop phải đưa menu và vùng nội dung vào cùng lưới quản trị.');
assert.match(authCss, /\.admin-side-nav-shell\s*\{[^}]*grid-column:\s*1\s*;[^}]*grid-row:\s*1\s*;[^}]*align-self:\s*stretch\s*;/, 'Menu quản trị phải cố định ở cột trái đầy chiều cao vùng quản trị.');
assert.match(
    authCss,
    /@media\s*\(min-width:\s*901px\)\s*\{[\s\S]*?\.admin-main\s*\{[^}]*min-height:\s*calc\(100dvh\s*-\s*68px\)\s*;[^}]*box-sizing:\s*border-box\s*;/,
    'Menu quản trị desktop phải kéo hết chiều cao viewport dưới header.'
);
assert.match(authCss, /\.admin-workspace-content\s*\{[^}]*grid-column:\s*2\s*;[^}]*grid-row:\s*1\s*;[^}]*padding:\s*22px\s+24px\s*48px\s*;/, 'Nội dung quản trị phải chiếm toàn bộ không gian còn lại bên phải.');
assert.match(authCss, /\.admin-section-tabs\.admin-side-nav\s*\{[^}]*position:\s*sticky\s*;[^}]*top:\s*calc\(68px\s*\+\s*18px\)\s*;/, 'Menu sticky phải nằm dưới header quản trị khi cuộn trang.');
assert.match(
    authCss,
    /@media\s*\(min-width:\s*901px\)\s*\{[\s\S]*?\.admin-toolbar\s*\{[^}]*flex-wrap:\s*wrap\s*;/,
    'Toolbar Người dùng phải tự xuống hàng theo kích thước thực tế thay vì để một khoảng desktop bị tràn ngang.'
);
assert.match(
    authCss,
    /@media\s*\(min-width:\s*901px\)\s*\{[\s\S]*?\.admin-schedule-template-actions \.auth-input,[\s\S]*?\.admin-schedule-template-actions \.auth-button\s*\{[^}]*height:\s*var\(--control-height-md\);[^}]*min-height:\s*var\(--control-height-md\);/,
    'Control desktop của Mẫu tiến độ phải dùng chiều cao chuẩn 38px.'
);
assert.match(
    authCss,
    /@media\s*\(min-width:\s*901px\)\s*\{[\s\S]*?\.admin-toolbar-group\s*\{[^}]*flex:\s*1\s+1\s+676px\s*;/,
    'Nhóm lọc phải có cơ sở kích thước đủ cho ô tìm kiếm và hai bộ lọc trước khi vùng thao tác xuống hàng.'
);
assert.match(
    authCss,
    /@media\s*\(min-width:\s*901px\)\s*and\s*\(max-width:\s*1200px\)\s*\{[\s\S]*?\.admin-toolbar-group\s*\{[^}]*flex-wrap:\s*wrap\s*;/,
    'Desktop rất hẹp phải cho bộ lọc xuống hàng thay vì ép tràn ngang.'
);
assert.match(
    authCss,
    /@media\s*\(min-width:\s*901px\)\s*and\s*\(max-width:\s*1685px\)\s*\{[\s\S]*?\.admin-schedule-template-layout\s*\{\s*grid-template-columns:\s*1fr\s*;\s*\}/,
    'Laptop hẹp phải xếp dọc cấu hình và Gantt để tỷ lệ 4/6 không làm tràn ngang trang.'
);
assert.match(
    authCss,
    /\.admin-schedule-template-layout\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*4fr\)\s+minmax\(0,\s*6fr\)\s*;/,
    'Mẫu tiến độ trên desktop rộng phải ưu tiên đủ chiều ngang cho Danh sách thủ tục và vẫn giữ Gantt ở bên phải.'
);
assert.match(
    authCss,
    /\.admin-schedule-template-card\s+#scheduleTemplateEditor\s*\{[^}]*padding:\s*16px\s+20px\s+20px\s*;/,
    'Phần biên tập mẫu tiến độ phải có khoảng đệm riêng để không có điều khiển nào dính mép thẻ.'
);
assert.match(
    authCss,
    /\.admin-schedule-gantt-bar\s*\{[^}]*background:\s*color-mix\(in\s+srgb,\s*var\(--auth-blue\)\s+30%,\s*transparent\)\s*;/,
    'Gantt mẫu tiến độ phải dùng nền thanh xanh nhạt giống Gantt tổng quan.'
);
assert.match(
    authCss,
    /@media\s*\(min-width:\s*901px\)\s*\{[\s\S]*?\.admin-schedule-gantt-body\s*\{\s*padding:\s*0\s*;\s*\}/,
    'Gantt desktop phải dùng lưới liền mạch như Gantt tổng quan, không chừa đệm làm tách hàng và trục thời gian.'
);
assert.match(
    authCss,
    /@media\s*\(min-width:\s*901px\)\s*\{[\s\S]*?\.admin-schedule-gantt-row\s*\{[^}]*border-bottom:\s*1px\s+solid/,
    'Các hàng Gantt desktop phải liền nhau bằng đường kẻ như bảng tiến độ tổng quan.'
);
assert.match(authCss, /\.admin-schedule-template-revision\s*\{[^}]*font-size:\s*var\(--font-size-xs\)\s*;/, 'Revision của mẫu phải giữ cỡ chữ mobile hiện có.');
assert.match(
    authCss,
    /\.admin-schedule-revision-field\s*\{[^}]*display:\s*flex;[^}]*flex-direction:\s*column;[^}]*align-items:\s*stretch;/,
    'Nhãn Mẫu Tiến độ phải nằm phía trên ô chọn mẫu.'
);
assert.match(
    authCss,
    /\.admin-schedule-template-actions \.admin-schedule-reason-field\s*\{[^}]*flex-direction:\s*column;[^}]*align-items:\s*stretch;/,
    'Nhãn Tên Mẫu tiến độ phải nằm phía trên ô nhập tên.'
);
assert.match(admin, /id="renameScheduleTemplateRevisionButton"[^>]*aria-label="Lưu tên Mẫu tiến độ"/, 'Tên Mẫu tiến độ phải có nút lưu riêng và nhãn truy cập rõ ràng.');
assert.match(adminClient, /admin-schedule-step-controls/, 'Mỗi thủ tục phải có vùng điều khiển riêng để tách hàng tiêu đề khỏi hàng ngày và liên kết.');
assert.match(admin, /id="scheduleTemplateAddStepButton"/, 'Nút thêm thủ tục phải có định danh để nhận thao tác.' );
assert.doesNotMatch(admin, /id="scheduleTemplateAddStepButton"[^>]*\bdisabled\b/, 'Nút thêm thủ tục không được bị khóa khi Admin có quyền quản lý mẫu.');
assert.match(admin, /id="scheduleTemplateAddStepDialog"/, 'Admin phải có biểu mẫu nhập tên và thời lượng cho thủ tục bổ sung.');
assert.match(adminClient, /function addScheduleTemplateCustomStep\(/, 'Client phải thêm thủ tục vào bản nháp thay vì chỉ đổi giao diện.');
assert.match(
    adminClient,
    /option\.textContent\s*=\s*`B\$\{id\}`/,
    'Tiền nhiệm phải hiển thị rõ mã B6/B7 thay vì chỉ hiện số hoặc bị hiểu nhầm là trùng lặp.'
);
assert.match(
    adminClient,
    /function scheduleTemplateDependencyCandidates\(stepId, dependencies\)[\s\S]*?!wouldCreateScheduleTemplateDependencyCycle\(stepId, id\)/,
    'Nút thêm tiền nhiệm chỉ được hiện với các bước không tạo vòng lặp phụ thuộc.'
);
assert.match(
    adminClient,
    /if \(enabled && candidates\.length\) \{[\s\S]*?emptyLine\.append\(predecessor, type, lag, add\);\s*\} else \{\s*emptyLine\.append\(predecessor, type, lag\);/,
    'Không hiển thị dấu cộng bị vô hiệu hóa khi bước không còn tiền nhiệm hợp lệ để thêm.'
);
assert.match(
    adminClient,
    /--admin-schedule-row-height/,
    'Danh sách thủ tục và Gantt phải nhận cùng chiều cao theo số lượng tiền nhiệm của từng bước.'
);
assert.match(
    adminClient,
    /const taskById = new Map\(tasks\.map\(task => \[String\(task\.id\), task\]\)\);[\s\S]*?scheduleTemplateStepIds\(\)\.map\(stepId =>/,
    'Gantt phải dựng cả hàng trống cho thủ tục đang tắt, kể cả thủ tục bổ sung, để các hàng còn lại luôn thẳng với Danh sách thủ tục.'
);
assert.match(
    authCss,
    /\.admin-schedule-grid-head\s*\{[^}]*height:\s*42px\s*;[^}]*min-height:\s*42px\s*;/,
    'Phần đầu Danh sách thủ tục phải bù đúng chiều cao để hàng đầu tiên thẳng với Gantt.'
);
assert.match(
    authCss,
    /@media\s*\(min-width:\s*901px\)\s*\{[\s\S]*?\.admin-schedule-gantt-row\s*\{[^}]*(?:^|\n)\s*height:\s*var\(--admin-schedule-row-height,\s*58px\)\s*;/m,
    'Đường viền Gantt desktop phải nằm trong chiều cao hàng để không lệch dần so với Danh sách thủ tục.'
);
assert.match(
    authCss,
    /\.admin-schedule-dependency-line \+ \.admin-schedule-dependency-line > :first-child\s*\{[^}]*grid-column:\s*4\s*;/,
    'Tiền nhiệm thứ hai phải bắt đầu tại cột Phụ thuộc thay vì rơi về đầu hàng mới.'
);
assert.match(
    authCss,
    /\.admin-schedule-grid-head,\s*\.admin-schedule-grid-row\s*\{[^}]*grid-template-columns:/,
    'Cấu hình thủ tục phải xếp tên thủ tục và toàn bộ điều khiển trên cùng một hàng duy nhất.'
);
assert.match(
    authCss,
    /\.admin-schedule-template-actions\s*\{[^}]*align-items:\s*flex-end\s*;/,
    'Các control Revision, Lý do, Lưu mẫu và Làm mới phải căn cùng đáy.'
);
assert.match(adminClient, /admin-schedule-gantt-months/, 'Gantt xem trước phải có trục tháng.');
assert.match(adminClient, /admin-schedule-gantt-bar-label/, 'Thanh Gantt phải hiển thị thời lượng ngay trên biểu đồ.');
assert.match(adminClient, /admin-schedule-gantt-legend/, 'Gantt xem trước phải có chú giải cho thanh và mũi tên phụ thuộc.');
assert.match(adminClient, /scheduleTemplateGanttLegend[.]replaceChildren\(\)/, 'Chú giải Gantt phải được dựng lại trong thanh tiêu đề khi dữ liệu thay đổi.');
assert.match(
    adminClient,
    /--admin-schedule-gantt-timeline-min-width/,
    'Gantt phải đặt một chiều rộng timeline dùng chung cho trục ngày và các thanh tiến độ.'
);
assert.match(
    authCss,
    /minmax\(var\(--admin-schedule-gantt-timeline-min-width,\s*352px\),\s*1fr\)/,
    'Trục và hàng Gantt phải cùng dùng chiều rộng tối thiểu để mobile cuộn mà không lệch ngày với thanh.'
);
assert.match(authCss, /\.admin-schedule-gantt-timeline\s*\{[^}]*grid-template-rows:\s*18px\s+30px\s*;/, 'Trục Gantt phải hiển thị riêng hàng tháng và hàng mốc ngày.');
assert.match(adminClient, /admin-schedule-gantt-links/, 'Gantt mẫu tiến độ phải render lớp đường liên kết giữa các bước');
assert.doesNotMatch(adminClient, /label\.className\s*=\s*['"]admin-schedule-gantt-label/, 'Gantt không lặp lại cột tên thủ tục trong timeline.');
assert.match(adminClient, /track[?][.]getBoundingClientRect[?][.]/, 'Đường liên kết Gantt phải lấy tọa độ hàng thực tế để không bị lệch');
assert.match(adminClient, /const bodyRect = body[.]getBoundingClientRect\(\)/, 'Đường liên kết phải quy đổi vị trí thanh theo đúng vùng Gantt thay vì offset lồng nhau');
assert.match(adminClient, /const workingDaysPerWeek\s*=\s*5\s*;/, 'Trục Gantt phải chia theo tuần làm việc gồm năm ngày.');
assert.match(adminClient, /label:\s*`T\$\{index \+ 1\}`/, 'Mốc thời gian Gantt phải viết tắt rõ từng tuần thành T1, T2….');
assert.match(adminClient, /const timelineDaySpan\s*=\s*timeline[.]periods[.]length\s*\*\s*timeline[.]workingDaysPerWeek\s*;/, 'Thanh Gantt phải dùng đúng độ dài đã làm tròn theo tuần để bám vạch lưới.');
assert.match(
    authCss,
    /\.admin-schedule-gantt-track\s*\{[^}]*background-size:\s*calc\(100% \/ var\(--admin-schedule-gantt-period-count, 8\)\) 100%\s*;/,
    'Nền Gantt phải kẻ một đường phân định cho từng tuần.'
);
assert.match(
    authCss,
    /@media\s*\(min-width:\s*901px\)\s*\{[\s\S]*?\.admin-schedule-template-copy p\s*\{[^}]*display:\s*none\s*;/,
    'Header Mẫu tiến độ desktop phải ẩn dòng mô tả phụ để tránh khoảng trống dọc không cần thiết.'
);
assert.match(
    authCss,
    /@media\s*\(min-width:\s*901px\)\s*\{[\s\S]*?\.admin-schedule-gantt-axis,[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)\s*;[^}]*min-width:\s*0\s*;/,
    'Gantt desktop phải ép timeline vừa section, không tạo thanh cuộn ngang.'
);
assert.match(
    authCss,
    /@media\s*\(min-width:\s*901px\)\s*\{[\s\S]*?\.admin-schedule-gantt-months,[\s\S]*?grid-template-columns:\s*repeat\(var\(--admin-schedule-gantt-period-count,\s*8\),\s*minmax\(0,\s*1fr\)\)\s*;/,
    'Các cột tuần Gantt desktop phải tự co vừa timeline.'
);
assert.match(adminClient, /scheduleTemplateAnchorField[.]hidden\s*=\s*true/, 'Tải lại mẫu phải khóa mốc neo cho tới khi có draft mới.');
assert.match(adminClient, /scheduleTemplateAnchorField[.]hidden\s*=\s*false/, 'Mốc neo chỉ được hiện lại sau khi tải thành công draft mới.');
assert.match(adminClient, /client[.]call\(['"]listRoadmapRevisions['"]/, 'Mẫu tiến độ phải tải danh sách revision Mẫu lộ trình cho dropdown nguồn.');
assert.match(adminClient, /function revisionDisplayLabel\(revision, revisionName/, 'Mẫu tiến độ phải hiển thị Revision theo dạng Rn - tên tùy chỉnh.');
assert.match(adminClient, /client[.]call\('renameDefaultScheduleTemplateRevision', \{ revision: selected, revisionName \}\)/, 'Tên Revision đã có phải được đổi hoặc xóa mà không sinh revision mới.');
assert.match(adminClient, /client[.]call\('activateDefaultScheduleTemplateRevision'/, 'Áp dụng Mẫu Tiến độ phải chuyển revision hiện hành qua Auth RPC.');
assert.match(adminClient, /scheduleTemplate\s*=\s*cloneScheduleTemplate\(applied\)/, 'Áp dụng thành công phải cập nhật trạng thái hiện hành bằng dữ liệu backend trả về.');
assert.match(adminClient, /scheduleTemplateDraft\s*=\s*cloneScheduleTemplate\(applied\)/, 'Bản nháp phải đồng bộ với revision vừa được áp dụng.');
assert.match(adminClient, /scheduleTemplateRoadmapRevisionSelect[.]replaceChildren/, 'Dropdown nguồn lộ trình phải được dựng từ danh sách revision thật.');
assert.match(adminClient, /scheduleTemplateDraft[.]roadmapRevision\s*=\s*Number\(elements[.]scheduleTemplateRoadmapRevisionSelect[.]value\)/, 'Đổi nguồn lộ trình phải cập nhật draft trước khi lưu.');
assert.match(adminClient, /roadmapRevision:\s*Number\(scheduleTemplateDraft[.]roadmapRevision/, 'Payload lưu mẫu phải gửi revision nguồn đã chọn.');
assert.match(
    adminClient,
    /function effectiveScheduleTemplateRoadmapRevision\(\)[\s\S]*roadmapCurrentRevision[\s\S]*roadmapRevision/,
    'Mẫu tiến độ phải tự dùng revision Mẫu lộ trình mặc định hiện hành khi dữ liệu cũ chưa lưu liên kết.'
);
assert.match(authCss, /[.]admin-schedule-gantt-links\s*\{[^}]*z-index:\s*3;/s, 'Đường liên kết Gantt phải nằm trên nền thanh để luôn quan sát được');
assert.match(admin, /id="rolePolicyPermissionGroups"/);
assert.match(admin, /id="rolePolicyReason"/);
assert.match(admin, /id="saveRolePolicyButton"/);
assert.match(adminClient, /reason\s*}\)/);
assert.match(adminClient, /client[.]call\(['"]listRolePolicies['"]/);
assert.match(adminClient, /client[.]call\(['"]updateRolePolicy['"]/);
assert.match(adminClient, /role_policy[.]manage/);
assert.match(adminClient, /expectedRevision:\s*policy[.]revision/);
assert.match(adminClient, /validatePassword\(password\)/);
assert.match(adminClient, /passwordConfirm/);
assert.doesNotMatch(adminClient, /functions\//);
assert.match(adminClient, /api\/permission-denied/);
assert.match(adminClient, /MEMBER_LIST_PAGE_SIZE\s*=\s*50/);
assert.match(adminClient, /pageSize:\s*MEMBER_LIST_PAGE_SIZE/);
assert.match(adminClient, /rows:\s*validRows/);
assert.match(adminClient, /function displayNameFromEmail/);
assert.match(adminClient, /suppliedName \|\| displayNameFromEmail\(email\)/);
assert.match(adminClient, /suppliedRole \|\| 'viewer'/);
assert.match(adminClient, /CSV phải có cột email/);
assert.doesNotMatch(adminClient, /setupMfa|requiresMfaEnrollment/);
assert.doesNotMatch(admin, /mfaMemberCount|resetMfaAction|>MFA</);
assert.match(chatbot, /Authorization.*Bearer/);
assert.match(chatbot, /X-Firebase-AppCheck/);
assert.match(chatbot, /response[.]status\s*===\s*401/);
assert.match(chatbot, /requestChatCompletion\(requestPayload,\s*true,\s*requestState[.]controller[.]signal\)/);
assert.match(chatbot, /activeChatRequest[.]controller[.]abort\(\)/);
assert.match(chatbot, /chatHistoryOwnerUid\s*!==\s*requestOwnerUid/);
assert.match(chatbot, /error[?][.]name\s*===\s*['"]AbortError['"]/);
assert.match(chatbot, /TRUSTED_SOURCE_STATUSES/);
assert.match(chatbot, /normalizeSourceStatus\(message[.]sourceStatus\)/);
assert.match(chatbot, /sourceStatus:\s*normalizeSourceStatus\(data[.]sourceStatus\)/);
assert.match(chatbot, /historyProof:\s*normalizeHistoryProof\(message[.]historyProof\)/);
assert.match(chatbot, /historyProof:\s*normalizeHistoryProof\(data[.]historyProof\)/);
assert.match(authUi, /sendPasswordReset\(email\)/);
assert.match(authClient, /await waitForPersistence\(\);\s*if \(typeof auth[?][.]authStateReady/);
assert.match(authCss, /@media\s*\(max-width:\s*620px\)\s*\{[\s\S]*?[.]admin-governance-access-grid,[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\);/, 'Quyền theo dự án phải xếp một cột trên mobile.');
assert.match(authCss, /@media\s*\(max-width:\s*620px\)\s*\{[\s\S]*?[.]admin-governance-template-list\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\);/, 'Các mẫu thông báo phải xếp một cột trên mobile.');
assert.match(authCss, /@media\s*\(max-width:\s*620px\)\s*\{[\s\S]*?[.]admin-schedule-step-controls\s*\{[\s\S]*?display:\s*grid;[\s\S]*?grid-template-columns:\s*74px\s+minmax\(0,\s*1fr\);/, 'Điều khiển mẫu tiến độ phải có vùng phụ thuộc riêng trên mobile.');
assert.match(authCss, /@media\s*\(max-width:\s*620px\)\s*\{[\s\S]*?[.]admin-schedule-dependency-line\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)\s+52px\s+52px\s+44px;/, 'Các ô phụ thuộc mẫu tiến độ không được rơi vào cột checkbox trên mobile.');
assert.match(authCss, /@media\s*\(max-width:\s*620px\)\s*\{[\s\S]*?[.]admin-schedule-template-actions\s*\{[\s\S]*?display:\s*grid;[\s\S]*?grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);[\s\S]*?flex:\s*0\s+0\s+auto;/, 'Header Mẫu tiến độ phải thu gọn các thao tác thành hai cột trên mobile.');
assert.match(authCss, /@media\s*\(max-width:\s*620px\)\s*\{[\s\S]*?[.]admin-schedule-template-header\s*\{[\s\S]*?height:\s*auto;[\s\S]*?min-height:\s*0;/, 'Header Mẫu tiến độ mobile không được giữ khoảng trống dọc cố định.');
assert.match(authCss, /@media\s*\(max-width:\s*620px\)\s*\{[\s\S]*?[.]admin-topbar\s+[.]admin-user-copy\s*\{[\s\S]*?display:\s*none;/, 'Header quản trị phải thu gọn thông tin người dùng trên mobile.');
assert.match(authCss, /@media\s*\(max-width:\s*620px\)\s*\{[\s\S]*?[.]admin-stats\s*\{[\s\S]*?grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\);/, 'Ba thẻ thống kê quản trị phải nằm cùng một hàng trên mobile.');
assert.match(authCss, /@media\s*\(max-width:\s*620px\)\s*\{[\s\S]*?[.]admin-toolbar-group,[\s\S]*?[.]admin-toolbar-actions\s*\{[\s\S]*?grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\);/, 'Bộ lọc và nhóm thao tác quản trị phải chia thành hai hàng ba cột trên mobile.');

assert.equal(firebaseJson.auth.providers.emailPassword, true);
assert.equal(Object.hasOwn(firebaseJson.auth.providers, 'googleSignIn'), false);
assert.equal(firebaseJson.firestore.rules, 'firestore.rules');
assert.equal(firebaseJson.storage.rules, 'storage.rules');
assert.equal(Object.hasOwn(firebaseJson, 'functions'), false);
assert.deepEqual(vercel.regions, ['sin1']);

const rewrites = new Map(vercel.rewrites.map(item => [item.source, item.destination]));
assert.equal(rewrites.get('/app/(.*)'), '/app');
assert.equal(rewrites.get('/app/admin/users'), '/admin-users');
assert.equal(rewrites.get('/auth/action'), '/auth-action');

console.log('Auth landing, routing and admin UI contract checks passed.');
