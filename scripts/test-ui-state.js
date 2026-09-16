const assert = require('node:assert/strict');
const fs = require('node:fs');

const {
    normalizeMainTab,
    readUiState,
    buildUiStateUrl,
    pushUiState,
    paginateItems
} = require('../assets/js/ui-state.js');

assert.equal(normalizeMainTab('library'), 'library');
assert.equal(normalizeMainTab('unknown'), 'tracker');

assert.deepEqual(
    readUiState('?tab=library&libField=X%C3%A2y%20d%E1%BB%B1ng&libType=Lu%E1%BA%ADt&libQuery=quy%20ho%E1%BA%A1ch'),
    {
        tab: 'library',
        scope: 'portfolio',
        project: '',
        step: '',
        item: '',
        drawerTab: '',
        libField: 'Xây dựng',
        libType: 'Luật',
        libQuery: 'quy hoạch',
        myWorkStatus: 'open',
        myWorkProject: 'all',
        myWorkQuery: ''
    }
);

assert.deepEqual(
    readUiState('?tab=tracker&scope=mine&myStatus=overdue&myProject=D2503&myQuery=ERC'),
    {
        tab: 'tracker',
        scope: 'mine',
        project: '',
        step: '',
        item: '',
        drawerTab: '',
        libField: 'all',
        libType: 'all',
        libQuery: '',
        myWorkStatus: 'overdue',
        myWorkProject: 'D2503',
        myWorkQuery: 'ERC'
    }
);

assert.equal(
    readUiState('?tab=tracker&scope=completed').scope,
    'completed',
    'Deep link query param cũ phải giữ phạm vi Dự án đã thực hiện.'
);
assert.equal(
    readUiState('/app/du-an-da-thuc-hien').scope,
    'completed',
    'Sublink path mới phải giữ phạm vi Dự án đã thực hiện.'
);
assert.equal(
    readUiState('/app/du-an-da-xoa').scope,
    'deleted',
    'Tab Dự án đã xóa phải có sublink riêng.'
);

assert.equal(
    buildUiStateUrl('https://legal.dacvn.top/app', { tab: 'tracker', scope: 'completed' }),
    '/app/du-an-da-thuc-hien',
    'URL phải lưu được tab Dự án đã thực hiện mà không làm thay đổi tab chính.'
);
assert.equal(
    buildUiStateUrl('https://legal.dacvn.top/app', { tab: 'tracker', scope: 'deleted' }),
    '/app/du-an-da-xoa',
    'URL phải lưu được tab Dự án đã xóa bằng sublink riêng.'
);

assert.deepEqual(
    readUiState('?tab=tracker&project=p_dn_01&step=4&item=2&drawerTab=revisions'),
    {
        tab: 'tracker',
        scope: 'portfolio',
        project: 'p_dn_01',
        step: '4',
        item: '2',
        drawerTab: 'revisions',
        libField: 'all',
        libType: 'all',
        libQuery: '',
        myWorkStatus: 'open',
        myWorkProject: 'all',
        myWorkQuery: ''
    }
);

assert.deepEqual(
    readUiState('/app/du-an/p_dn_01/buoc-4/dau-viec-2?drawerTab=revisions'),
    {
        tab: 'tracker',
        scope: 'portfolio',
        project: 'p_dn_01',
        step: '4',
        item: '2',
        drawerTab: 'revisions',
        libField: 'all',
        libType: 'all',
        libQuery: '',
        myWorkStatus: 'open',
        myWorkProject: 'all',
        myWorkQuery: ''
    }
);

assert.equal(
    buildUiStateUrl('https://legal.dacvn.top/app', { tab: 'tracker', project: 'p_dn_01', step: '4' }),
    '/app/du-an/p_dn_01/buoc-4'
);

assert.equal(
    buildUiStateUrl('https://legal.dacvn.top/app/du-an/p_dn_01/buoc-4', { item: '2', drawerTab: 'revisions' }),
    '/app/du-an/p_dn_01/buoc-4/dau-viec-2?drawerTab=revisions'
);

assert.equal(
    buildUiStateUrl('https://legal.dacvn.top/app/du-an/p_dn_01/buoc-4/dau-viec-2', { project: '' }),
    '/app'
);

const mineProjectUrl = buildUiStateUrl(
    'https://legal.dacvn.top/app/cong-viec-cua-toi',
    { tab: 'tracker', scope: 'mine', project: 'p_dn_01', step: '4', item: '2', drawerTab: 'revisions' }
);
assert.equal(
    mineProjectUrl,
    '/app/du-an/p_dn_01/buoc-4/dau-viec-2?scope=mine&drawerTab=revisions',
    'Chi tiết mở từ Công việc của tôi phải giữ scope mine trong URL.'
);
assert.deepEqual(
    readUiState(mineProjectUrl),
    {
        tab: 'tracker',
        scope: 'mine',
        project: 'p_dn_01',
        step: '4',
        item: '2',
        drawerTab: 'revisions',
        libField: 'all',
        libType: 'all',
        libQuery: '',
        myWorkStatus: 'open',
        myWorkProject: 'all',
        myWorkQuery: ''
    },
    'Reload/chia sẻ chi tiết dự án phải khôi phục đúng scope mine.'
);

const completedProjectUrl = buildUiStateUrl(
    'https://legal.dacvn.top/app/du-an-da-thuc-hien',
    { tab: 'tracker', scope: 'completed', project: 'p_dn_01', step: '4' }
);
assert.equal(
    completedProjectUrl,
    '/app/du-an/p_dn_01/buoc-4?scope=completed',
    'Chi tiết mở từ Dự án đã thực hiện phải giữ scope completed trong URL.'
);
assert.equal(
    readUiState(completedProjectUrl).scope,
    'completed',
    'Reload/chia sẻ chi tiết dự án đã thực hiện phải khôi phục đúng scope completed.'
);

const nextUrl = buildUiStateUrl(
    'https://legal.dacvn.top/app?reason=auth-required&continue=%2Fapp',
    { tab: 'library', libField: 'Môi trường', libType: 'all', libQuery: '' }
);

const previousLocation = global.location;
const previousHistory = global.history;
global.location = { href: 'https://legal.dacvn.top/app', pathname: '/app', search: '' };
global.history = {
    state: null,
    replaceState(_state, _title, url) {
        this.lastUrl = url;
    }
};
assert.equal(require('../assets/js/ui-state.js').replaceUiState({ tab: 'library' }), '/app/van-ban');
assert.equal(global.history.lastUrl, '/app/van-ban');
global.history.pushState = function pushState(_state, _title, url) {
    this.pushedUrl = url;
};
assert.equal(pushUiState({ tab: 'roadmap' }), '/app/quy-trinh');
assert.equal(global.history.pushedUrl, '/app/quy-trinh');
global.location = previousLocation;
global.history = previousHistory;
assert.equal(
    nextUrl,
    '/app/van-ban?reason=auth-required&continue=%2Fapp&libField=M%C3%B4i+tr%C6%B0%E1%BB%9Dng'
);
assert.equal(
    buildUiStateUrl(
        'https://legal.dacvn.top/app/van-ban?libField=M%C3%B4i+tr%C6%B0%E1%BB%9Dng&libQuery=QCVN',
        { tab: 'tracker' }
    ),
    '/app?libField=M%C3%B4i+tr%C6%B0%E1%BB%9Dng&libQuery=QCVN',
    'Cập nhật một trạng thái không được xóa bộ lọc khác khỏi URL.'
);

assert.deepEqual(paginateItems([1, 2, 3, 4, 5], 1, 2), {
    items: [1, 2],
    page: 1,
    pageSize: 2,
    pageCount: 3,
    total: 5,
    start: 1,
    end: 2
});
assert.deepEqual(paginateItems([1, 2, 3, 4, 5], 99, 2), {
    items: [5],
    page: 3,
    pageSize: 2,
    pageCount: 3,
    total: 5,
    start: 5,
    end: 5
});
assert.deepEqual(paginateItems([], 1, 12), {
    items: [],
    page: 1,
    pageSize: 12,
    pageCount: 1,
    total: 0,
    start: 0,
    end: 0
});

const appHtml = fs.readFileSync('app.html', 'utf8');
const librarySource = fs.readFileSync('assets/js/library.js', 'utf8');
const coreSource = fs.readFileSync('assets/js/core.js', 'utf8');
assert.match(coreSource, /addEventListener\('popstate'/, 'Back/Forward phải khôi phục tab từ URL.');
assert.match(coreSource, /switchTab\(nextState[.]tab, \{ syncHistory: false \}\)/, 'Khôi phục tab không được tạo thêm history entry.');
assert.match(appHtml, /assets\/js\/ui-state[.]js\?v=(?:202608(?:25-01|26-0[1-9])|202609(?:03-0[1-9]|04-01))/, 'UI State routing phải tăng phiên bản cache khi triển khai.');
assert.match(appHtml, /assets\/js\/core[.]js\?v=(?:202608(?:17-03|25-01|26-0[1-9]|28-0[12]|29-0[1-9]|31-0[1-9])|202609(?:03-0[1-9]|04-01))/, 'Core URL state phải tăng phiên bản cache khi triển khai.');
assert.match(appHtml, /assets\/js\/tracker[.]js\?v=(?:202608(?:26-0[89]|26-1[0-9]|27-0[1-9]|27-1[0-9]|28-0[12]|29-0[1-9]|29-[12][0-9]|31-0[1-9])|202609(?:03-0[1-9]|04-0[1-9]|05-0[1-9]|14-0[1-9]|16-(?:0[1-9]|1[0-2])))/, 'Tracker slug router phải tăng phiên bản cache khi triển khai.');
assert.match(appHtml, /assets\/js\/library[.]js\?v=(?:202608(?:19-(?:06|07|08)|25-01|26-0[1-9])|20260916-01)/, 'Library pagination/interaction phải tăng phiên bản cache khi triển khai.');
assert.match(appHtml, /assets\/js\/roadmap[.]js\?v=202608(?:17-01|19-02)/, 'Roadmap phải tăng phiên bản cache khi thay đổi markup sản xuất.');
assert.match(appHtml, /assets\/js\/i18n-app-catalog[.]js\?v=(?:202608(?:18-(?:06|07|08)|22-01|25-01|27-0[1-9])|20260904-0[12])/, 'Catalog ứng dụng phải tăng phiên bản cache khi bổ sung nhãn giao diện.');
assert.match(appHtml, /assets\/js\/desktop-notifications[.]js\?v=20260818-01/, 'Desktop notification runtime phải được tải trước tracker.');
assert.match(appHtml, /assets\/css\/20-library[.]css\?v=202608(?:19-(?:04|05|06)|26-0[1-9])/, 'Library style đã tách khỏi markup phải tăng phiên bản cache khi triển khai.');
for (const assetPath of [
    'assets/css/00-design-tokens.css',
    'assets/css/10-tracker.css',
    'assets/css/30-roadmap.css',
    'assets/css/40-print-forms.css',
    'assets/css/50-workflow-theme.css',
    'assets/css/60-mobile.css',
    'assets/css/70-chatbot.css',
    'assets/css/90-project-workflow.css',
    'assets/css/90-internal-directory.css',
    'assets/css/app-auth-gate.css'
]) {
    const escapedPath = assetPath.replace(/[.]/g, '[.]');
    const cachePattern = assetPath === 'assets/css/90-internal-directory.css'
        ? `${escapedPath}[?]v=202608(?:18-(?:14|25)|19-0[1234]|20-01|22-01|26-0[1-9])`
        : assetPath === 'assets/css/00-base.css'
            ? `${escapedPath}[?]v=202608(?:18-01|19-01)`
            : assetPath === 'assets/css/60-mobile.css'
                ? `${escapedPath}[?]v=(?:202608(?:18-(?:01|02|03)|25-0[1-7]|27-0[1-9]|29-01)|20260904-04)`
                : assetPath === 'assets/css/30-roadmap.css'
                    ? `${escapedPath}[?]v=202608(?:18-03|19-0[34])|${escapedPath}[?]v=20260817-(?:01|02|03|05)`
                : assetPath === 'assets/css/10-tracker.css'
                    ? `${escapedPath}[?]v=(?:202608(?:18-(?:06|07)|19-0[12]|22-01|25-0[1-7]|26-(?:0[1-9]|10)|27-0[1-9]|29-0[1-9]|29-1[0-9]|31-0[1-9])|20260903-01|20260904-0[2-5]|20260914-0[1-5]|20260916-0[6-8])|${escapedPath}[?]v=20260817-(?:01|02|03|05)`
                : assetPath === 'assets/css/90-project-workflow.css'
                    ? `${escapedPath}[?]v=(?:202608(?:17-(?:01|02|03|05)|19-0[123]|25-0[12]|26-0[1-9]|28-0[12]|29-0[1-9]|31-0[1-9])|20260903-01|20260905-01|20260916-0[1-6])`
                    : assetPath === 'assets/css/50-workflow-theme.css'
                        ? `${escapedPath}[?]v=(?:202608(?:17-(?:01|02|03|05)|19-01)|20260903-01)`
                        : `${escapedPath}[?]v=202608(?:17-(?:01|02|03|05)|19-01)`;
    assert.match(appHtml, new RegExp(cachePattern), `${assetPath}: phải tăng phiên bản cache cho đợt đồng bộ UI.`);
}
assert.match(appHtml, /assets\/js\/internal-data[.]js\?v=202608(?:18-(?:13|19)|19-0[1234]|22-0[12]|26-01|27-0[1-9]|28-01)/, 'internal-data.js phải tăng phiên bản cache khi thay đổi giao diện Dữ liệu nội bộ.');
assert.match(appHtml, /assets\/js\/tracker[.]js\?v=(?:202608(?:18-(?:01|02|03)|19-0[1-5]|22-0[13]|25-(?:0[1-9]|10|11|12|13|14)|26-(?:0[1-9]|1[0-9])|27-0[1-9]|27-1[0-9]|28-0[12]|29-0[1-9]|29-[12][0-9]|31-0[1-9])|202609(?:03-0[1-9]|04-0[1-9]|05-0[1-9]|14-0[1-9]|16-(?:0[1-9]|1[0-2])))|assets\/js\/tracker[.]js\?v=20260817-(?:03|04|05|09)/, 'Tracker URL/loading state phải tăng phiên bản cache khi triển khai.');
assert.match(appHtml, /assets\/js\/firebase-sync[.]js\?v=(?:202608(?:18-(?:07|08)|22-01|25-0[1-3]|26-(?:0[1-9]|1[0-9])|27-0[12]|28-01|28-02|29-01|31-0[1-9])|20260903-0[1-9]|20260916-0[2-3])/, 'Đồng bộ tài liệu dùng chung phải tải Firebase Sync mới.');
assert.match(appHtml, /assets\/js\/schedule-manager[.]js\?v=(?:20260829-0[1-9]|20260903-0[1-9]|20260916-01)/, 'Gantt so sánh phải tải đúng bản quản lý tiến độ mới.');
assert.match(appHtml, /assets\/js\/i18n-project-workflow-catalog[.]js\?v=(?:202608(?:25-(?:03|04)|26-01|27-0[1-9]|28-0[1-9]|29-0[1-9])|20260916-0[1-3])/, 'Nhãn Gantt so sánh phải tải đúng catalog đa ngôn ngữ mới.');
assert.match(appHtml, /assets\/js\/tracker[.]js\?v=(?:202608(?:25-(?:06|07|08)|25-(?:09|10|11|12|13|14)|26-(?:0[1-9]|1[0-9])|27-0[1-9]|27-1[0-9]|28-01|28-02|29-0[1-9]|29-[12][0-9]|31-0[1-9])|202609(?:03-0[1-9]|04-0[1-9]|05-0[1-9]|14-0[1-9]|16-(?:0[1-9]|1[0-2])))/, 'Tab so sánh kế hoạch phải tải đúng bản tracker mới.');
assert.match(librarySource, /library[.]pagination[.]summary/, 'Phân trang Thư viện phải dùng catalog i18n thay vì chuỗi tiếng Việt cố định.');
assert.doesNotMatch(librarySource.slice(0, librarySource.indexOf('function setLibraryPage')), />Trước<|>Sau</, 'Phân trang Thư viện không được giữ nhãn tiếng Việt cố định trong markup động.');
assert.match(appHtml, /id="libraryPagination"[^>]*data-i18n-aria-label="library[.]pagination[.]navAria"/, 'Điều hướng phân trang Thư viện phải có aria-label đa ngôn ngữ.');
assert.match(appHtml, /id="trackerDashboardScopeTabs"[^>]*onkeydown="handleTrackerScopeTabKeydown\(event\)"/, 'Ba tab dự án phải hỗ trợ điều hướng Arrow, Home và End bằng bàn phím.');
assert.match(coreSource + fs.readFileSync('assets/js/tracker.js', 'utf8'), /function handleTrackerScopeTabKeydown\(event\)/, 'Phải có bộ xử lý bàn phím chuẩn cho tab phạm vi dự án.');
assert.match(librarySource, /tr[.]addEventListener\('click', \(\) => openDocModal\(doc[.]stt\)\)/, 'Bấm vào hàng văn bản pháp lý phải mở popup thông tin.');
assert.match(librarySource, /tr[.]addEventListener\('keydown', event => \{[\s\S]*?event[.]key !== 'Enter'[\s\S]*?openDocModal\(doc[.]stt\)/, 'Hàng văn bản pháp lý phải mở popup bằng bàn phím.');
assert.match(librarySource, /<td><span class="library-field-text">\$\{escapeHtml\(doc[.]field\)\}<\/span><\/td>/, 'Cột Lĩnh vực phải hiển thị text thường.');
assert.doesNotMatch(librarySource, /library-field-badge/, 'Cột Lĩnh vực không được dùng badge có viền hoặc in hoa.');

console.log('UI state and pagination tests: PASS');
