'use strict';

const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');

const OUTPUT_DIR = path.resolve(__dirname, '..', 'docs', 'guide-images');

if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

// Realistic sample projects for rich, authentic visuals
const MOCK_PROJECTS = [
    {
        id: 1,
        code: 'D2503',
        name: 'Nhà máy gia công, sản xuất sợi thun, vải thun và phụ liệu may mặc...',
        shortName: 'Sợi thun Freetex',
        investor: 'Công ty TNHH Sợi thun Freetex Việt Nam',
        province: 'Tỉnh Quảng Ngãi',
        industrialPark: 'KCN VSIP Quảng Ngãi',
        landAreaHa: 12.5,
        totalInvestmentBillionVnd: 450,
        group: 'nhom-b',
        constructionLevel: 'cap-ii',
        startDate: '2026-03-01',
        expectedStartDate: '2026-03-01',
        status: 'active',
        isArchived: false,
        workflowStepIds: [1, 2, 3, 4, 5, 6, 7, 8],
        stepProgress: { 1: 100, 2: 100, 3: 85, 4: 60, 5: 30, 6: 0, 7: 0, 8: 0 },
        startDates: {
            1: '2026-03-01', 2: '2026-03-25', 3: '2026-04-15', 4: '2026-05-10',
            5: '2026-06-05', 6: '2026-07-01', 7: '2026-07-20', 8: '2026-08-15'
        },
        stepDurations: { 1: 15, 2: 12, 3: 20, 4: 25, 5: 30, 6: 20, 7: 20, 8: 15 },
        stepDeadlines: {
            1: '2026-03-20', 2: '2026-04-10', 3: '2026-05-08', 4: '2026-06-12',
            5: '2026-07-15', 6: '2026-07-28', 7: '2026-08-15', 8: '2026-09-05'
        },
        stepAssignees: {
            1: ['Trần Văn Chương'], 2: ['Nguyễn Hồng Danh'], 3: ['Nguyễn Lê Linh Giang'],
            4: ['Nguyễn Sỹ Hiệp'], 5: ['Trần Văn Chương'], 6: ['Nguyễn Hồng Danh'],
            7: ['Nguyễn Lê Linh Giang'], 8: ['Nguyễn Sỹ Hiệp']
        },
        schedule: {
            tasks: [
                { id: 1, name: '1. Pháp lý CĐT & Đất đai', start: '2026-03-01', end: '2026-03-20', duration: 15, progress: 100, dependencies: [] },
                { id: 2, name: '2. Quy hoạch 1/500', start: '2026-03-25', end: '2026-04-10', duration: 12, progress: 100, dependencies: [{ id: 1, type: 'FS', lag: 3 }] },
                { id: 3, name: '3. Đấu nối hạ tầng', start: '2026-04-15', end: '2026-05-08', duration: 20, progress: 85, dependencies: [{ id: 2, type: 'SS', lag: 5 }] },
                { id: 4, name: '4. ĐTM & Môi trường', start: '2026-05-10', end: '2026-06-12', duration: 25, progress: 60, dependencies: [{ id: 2, type: 'FS', lag: 0 }] },
                { id: 5, name: '5. Thẩm định BCNCKT', start: '2026-06-05', end: '2026-07-15', duration: 30, progress: 30, dependencies: [{ id: 3, type: 'FS', lag: 0 }, { id: 4, type: 'FS', lag: 0 }] },
                { id: 6, name: '6. Thẩm duyệt PCCC', start: '2026-07-01', end: '2026-07-28', duration: 20, progress: 0, dependencies: [{ id: 5, type: 'SS', lag: 10 }] },
                { id: 7, name: '7. Thiết kế sau thiết kế cơ sở', start: '2026-07-20', end: '2026-08-15', duration: 20, progress: 0, dependencies: [{ id: 5, type: 'FS', lag: 2 }] },
                { id: 8, name: '8. Giấy phép xây dựng / Khởi công', start: '2026-08-15', end: '2026-09-05', duration: 15, progress: 0, dependencies: [{ id: 6, type: 'FS', lag: 0 }, { id: 7, type: 'FS', lag: 0 }] }
            ],
            planVersions: [
                {
                    revision: 0,
                    name: 'Kế hoạch gốc được phê duyệt ban đầu',
                    createdAt: '2026-03-01T08:00:00.000Z',
                    createdBy: 'Trần Văn Chương',
                    schedule: {
                        tasks: [
                            { id: 1, name: '1. Pháp lý CĐT & Đất đai', start: '2026-03-01', end: '2026-03-20', duration: 15 },
                            { id: 2, name: '2. Quy hoạch 1/500', start: '2026-03-25', end: '2026-04-10', duration: 12 },
                            { id: 3, name: '3. Đấu nối hạ tầng', start: '2026-04-15', end: '2026-05-08', duration: 20 },
                            { id: 4, name: '4. ĐTM & Môi trường', start: '2026-05-10', end: '2026-06-12', duration: 25 },
                            { id: 5, name: '5. Thẩm định BCNCKT', start: '2026-06-05', end: '2026-07-15', duration: 30 },
                            { id: 6, name: '6. Thẩm duyệt PCCC', start: '2026-07-01', end: '2026-07-28', duration: 20 },
                            { id: 7, name: '7. Thiết kế sau thiết kế cơ sở', start: '2026-07-20', end: '2026-08-15', duration: 20 },
                            { id: 8, name: '8. Giấy phép xây dựng / Khởi công', start: '2026-08-15', end: '2026-09-05', duration: 15 }
                        ]
                    }
                },
                {
                    revision: 1,
                    name: 'R1 - Cập nhật tiến độ thẩm định môi trường',
                    createdAt: '2026-05-20T10:30:00.000Z',
                    createdBy: 'Trần Văn Chương',
                    schedule: {
                        tasks: [
                            { id: 1, name: '1. Pháp lý CĐT & Đất đai', start: '2026-03-01', end: '2026-03-20', duration: 15 },
                            { id: 2, name: '2. Quy hoạch 1/500', start: '2026-03-25', end: '2026-04-10', duration: 12 },
                            { id: 3, name: '3. Đấu nối hạ tầng', start: '2026-04-15', end: '2026-05-08', duration: 20 },
                            { id: 4, name: '4. ĐTM & Môi trường', start: '2026-05-10', end: '2026-06-18', duration: 28 },
                            { id: 5, name: '5. Thẩm định BCNCKT', start: '2026-06-10', end: '2026-07-20', duration: 30 },
                            { id: 6, name: '6. Thẩm duyệt PCCC', start: '2026-07-05', end: '2026-08-02', duration: 20 },
                            { id: 7, name: '7. Thiết kế sau thiết kế cơ sở', start: '2026-07-25', end: '2026-08-20', duration: 20 },
                            { id: 8, name: '8. Giấy phép xây dựng / Khởi công', start: '2026-08-20', end: '2026-09-10', duration: 15 }
                        ]
                    }
                }
            ]
        }
    },
    {
        id: 2,
        code: 'D2507',
        name: 'Nhà máy linh kiện hàng không KP Vina - Giai đoạn 2',
        shortName: 'KP Vina GĐ 2',
        investor: 'Công ty TNHH KP Vina',
        province: 'Thành phố Đà Nẵng',
        industrialPark: 'Khu Công nghệ cao Đà Nẵng',
        landAreaHa: 6.0,
        totalInvestmentBillionVnd: 680,
        group: 'nhom-a',
        constructionLevel: 'cap-i',
        startDate: '2026-01-10',
        expectedStartDate: '2026-01-10',
        status: 'active',
        isArchived: false,
        workflowStepIds: [1, 2, 3, 4, 5, 6, 7, 8],
        stepProgress: { 1: 100, 2: 100, 3: 100, 4: 90, 5: 75, 6: 40, 7: 20, 8: 0 },
        startDates: {
            1: '2026-01-10', 2: '2026-02-01', 3: '2026-02-25', 4: '2026-03-20',
            5: '2026-04-18', 6: '2026-05-15', 7: '2026-06-01', 8: '2026-07-01'
        },
        stepDurations: { 1: 15, 2: 15, 3: 20, 4: 25, 5: 30, 6: 20, 7: 20, 8: 15 },
        stepDeadlines: {
            1: '2026-01-30', 2: '2026-02-20', 3: '2026-03-18', 4: '2026-04-15',
            5: '2026-05-25', 6: '2026-06-10', 7: '2026-06-25', 8: '2026-07-20'
        },
        stepAssignees: {
            1: ['Trần Văn Chương'], 2: ['Nguyễn Hồng Danh'], 3: ['Nguyễn Sỹ Hiệp'],
            4: ['Nguyễn Lê Linh Giang'], 5: ['Trần Văn Chương'], 6: ['Nguyễn Hồng Danh'],
            7: ['Nguyễn Sỹ Hiệp'], 8: ['Nguyễn Lê Linh Giang']
        }
    }
];

const MOCK_MEMBERS = [
    { uid: 'owner-1', displayName: 'Trần Văn Chương', email: 'chuong.tranvan@dacvn.com.vn', role: 'owner', status: 'active', department: 'Ban Tổng Giám đốc' },
    { uid: 'admin-1', displayName: 'Nguyễn Hồng Danh', email: 'danh.nguyenhong@dacvn.com.vn', role: 'admin', status: 'active', department: 'Ban Pháp lý Dự án' },
    { uid: 'moderator-1', displayName: 'Nguyễn Lê Linh Giang', email: 'giang.nguyenlelinh@dacvn.com.vn', role: 'moderator', status: 'active', department: 'Phòng Quản lý Thiết kế' },
    { uid: 'editor-1', displayName: 'Nguyễn Sỹ Hiệp', email: 'hiep.nguyensy@dacvn.com.vn', role: 'editor', status: 'active', department: 'Ban Quản lý Dự án' },
    { uid: 'viewer-1', displayName: 'Lê Hoàng Nam', email: 'nam.lehoang@dacvn.com.vn', role: 'viewer', status: 'active', department: 'Ban Kiểm soát' }
];

async function setupPageContext(page) {
    await page.addInitScript(({ projects, members }) => {
        window.localStorage.setItem('dlegal_language', 'vi');

        const mockUser = {
            uid: 'owner-1',
            email: 'chuong.tranvan@dacvn.com.vn',
            displayName: 'Trần Văn Chương',
            role: 'owner',
            status: 'active'
        };

        const accessProfile = {
            phase: 'ready',
            canRead: true,
            canEdit: true,
            canAdmin: true,
            canCreateProject: true,
            permissions: [
                'workspace.access', 'project.create', 'project.update', 'project.delete',
                'project.history.view', 'library.upload', 'library.delete', 'internal_data.upload',
                'organization.create', 'organization.update', 'organization.archive',
                'work_item.assign', 'work_item.check_in', 'work_item.check_in_any',
                'schedule.manage', 'schedule.template.manage', 'member.manage',
                'master_data.manage', 'roadmap.manage', 'notification.manage',
                'ai.governance.manage', 'organization.structure.manage',
                'project.access.manage', 'audit.view', 'analytics.view', 'role_policy.manage'
            ],
            projectAccess: [],
            policyRevision: 1,
            role: 'owner',
            user: mockUser,
            stale: false,
            error: ''
        };

        window.DLegalProfileAvatar = {
            loadOwnAvatar: async () => '',
            saveOwnAvatar: async () => '',
            removeOwnAvatar: async () => '',
            MAX_LISTED_IMAGE_DATA_CHARS: 24000
        };

        let _authClient = null;
        Object.defineProperty(window, 'DLegalAuthClient', {
            get() { return _authClient; },
            set(val) {
                _authClient = {
                    ...val,
                    init: () => ({ app: {}, db: {}, auth: {} }),
                    subscribeAuthState: (onUser) => {
                        onUser(mockUser);
                        return () => {};
                    },
                    bootstrapSession: async () => ({ member: mockUser }),
                    consumeRecentBootstrap: () => true,
                    isFatalSessionError: () => false,
                    call: async (action, data) => {
                        if (action === 'listIndustrialZones') {
                            return {
                                zones: [
                                    { id: 'iz-1', name: 'KCN VSIP Quảng Ngãi', province: 'Tỉnh Quảng Ngãi', status: 'approved', statutoryManagementFile: { name: 'Quy_dinh_VSIP_Quang_Ngai.pdf' }, planningMapFile: { name: 'Ban_do_1_2000_VSIP.pdf' } },
                                    { id: 'iz-2', name: 'Khu Công nghệ cao Đà Nẵng', province: 'Thành phố Đà Nẵng', status: 'approved', statutoryManagementFile: { name: 'Quy_dinh_KCNC_Da_Nang.pdf' }, planningMapFile: { name: 'Ban_do_KCNC_Da_Nang.pdf' } }
                                ]
                            };
                        }
                        if (action === 'listWorkspaceMembers' || action === 'listAssignableMembers') {
                            return { members, nextCursor: null };
                        }
                        if (action === 'getDefaultScheduleTemplate') {
                            return {
                                template: {
                                    revision: 1,
                                    revisionName: 'Mẫu chuẩn 8 bước luật định 2026',
                                    roadmapRevision: 1,
                                    tasks: [
                                        { id: 1, duration: 15, dependencies: [] },
                                        { id: 2, duration: 12, dependencies: [{ id: 1, type: 'FS', lag: 3 }] },
                                        { id: 3, duration: 20, dependencies: [{ id: 2, type: 'SS', lag: 5 }] },
                                        { id: 4, duration: 25, dependencies: [{ id: 2, type: 'FS', lag: 0 }] },
                                        { id: 5, duration: 30, dependencies: [{ id: 3, type: 'FS', lag: 0 }, { id: 4, type: 'FS', lag: 0 }] },
                                        { id: 6, duration: 20, dependencies: [{ id: 5, type: 'SS', lag: 10 }] },
                                        { id: 7, duration: 20, dependencies: [{ id: 5, type: 'FS', lag: 2 }] },
                                        { id: 8, duration: 15, dependencies: [{ id: 6, type: 'FS', lag: 0 }, { id: 7, type: 'FS', lag: 0 }] }
                                    ]
                                }
                            };
                        }
                        if (action === 'listRoadmapRevisions') {
                            return {
                                revisions: [
                                    { revision: 1, revisionName: 'Lộ trình chuẩn ĐTXD 2026 (Nghị định 207)', createdAt: '2026-01-15' },
                                    { revision: 0, revisionName: 'Lộ trình cơ sở', createdAt: '2025-10-01' }
                                ]
                            };
                        }
                        if (action === 'listRolePolicies') {
                            return {
                                policies: [
                                    { role: 'admin', revision: 1, permissions: accessProfile.permissions },
                                    { role: 'moderator', revision: 1, permissions: accessProfile.permissions.slice(0, 10) },
                                    { role: 'editor', revision: 1, permissions: accessProfile.permissions.slice(0, 7) },
                                    { role: 'viewer', revision: 1, permissions: ['workspace.access'] }
                                ]
                            };
                        }
                        return {};
                    }
                };
            },
            configurable: true
        });

        let _cloudStore = null;
        Object.defineProperty(window, 'dLegalCloudStore', {
            get() { return _cloudStore; },
            set(val) {
                _cloudStore = {
                    ...val,
                    init: () => true,
                    isEnabled: () => true,
                    getAccessProfile: async () => accessProfile,
                    subscribeAuthState: (onUser) => {
                        onUser(mockUser);
                        return () => {};
                    },
                    subscribeAccessPolicy: async () => () => {},
                    loadProjects: async () => ({ ok: true, projects, revision: 1 }),
                    subscribeProjects: async () => () => {},
                    saveProjects: async () => true,
                    subscribeWorkspaceNotifications: () => () => {},
                    listAssignableMembers: async () => members,
                    subscribeOrganizations: (cb) => {
                        cb([
                            { id: 'org-1', name: 'Ban Quản lý KKT Dung Quất và các KCN Quảng Ngãi', type: 'authority', province: 'Tỉnh Quảng Ngãi', contactName: 'Nguyễn Văn A', phone: '0901234567', email: 'bql@dungquat.gov.vn', status: 'active' },
                            { id: 'org-2', name: 'Ban Quản lý Khu công nghệ cao và các KCN Đà Nẵng', type: 'authority', province: 'Thành phố Đà Nẵng', contactName: 'Lê Văn B', phone: '0912345678', email: 'bql@danang.gov.vn', status: 'active' }
                        ]);
                        return () => {};
                    },
                    listIndustrialZones: async () => ({
                        zones: [
                            { id: 'iz-1', name: 'KCN VSIP Quảng Ngãi', province: 'Tỉnh Quảng Ngãi', status: 'approved', statutoryManagementFile: { name: 'Quy_dinh_VSIP_Quang_Ngai.pdf' }, planningMapFile: { name: 'Ban_do_1_2000_VSIP.pdf' } },
                            { id: 'iz-2', name: 'Khu Công nghệ cao Đà Nẵng', province: 'Thành phố Đà Nẵng', status: 'approved', statutoryManagementFile: { name: 'Quy_dinh_KCNC_Da_Nang.pdf' }, planningMapFile: { name: 'Ban_do_KCNC_Da_Nang.pdf' } }
                        ]
                    }),
                    subscribeProjectWorkItems: (id, cb) => {
                        if (id == 1 || id === 'D2503') {
                            cb([
                                { id: '1__1__0', projectId: 1, stepId: 1, itemIndex: 0, status: 'completed', progress: 100, completedAt: '2026-03-10', resultText: 'Quyết định chấp thuận chủ trương đầu tư số 128/QĐ-UBND', assignees: [{ uid: 'owner-1', displayName: 'Trần Văn Chương' }] },
                                { id: '1__1__1', projectId: 1, stepId: 1, itemIndex: 1, status: 'completed', progress: 100, completedAt: '2026-03-15', resultText: 'Giấy chứng nhận đăng ký doanh nghiệp số 0401234567', assignees: [{ uid: 'admin-1', displayName: 'Nguyễn Hồng Danh' }] },
                                { id: '1__1__2', projectId: 1, stepId: 1, itemIndex: 2, status: 'completed', progress: 100, completedAt: '2026-03-20', resultText: 'Hợp đồng thuê lại đất số 45/HĐTĐ-VSIP', assignees: [{ uid: 'moderator-1', displayName: 'Nguyễn Lê Linh Giang' }] }
                            ]);
                            return () => {};
                        }
                        cb([]);
                        return () => {};
                    },
                    signOut: async () => {}
                };
            },
            configurable: true
        });
    }, { projects: MOCK_PROJECTS, members: MOCK_MEMBERS });
}

async function dismissToasts(page) {
    try {
        await page.evaluate(() => {
            document.querySelectorAll('.app-toast, .toast, .portal-toast, [data-toast], .toast-container').forEach(el => el.remove());
        });
    } catch (_err) {}
}

async function run() {
    console.log('🚀 Starting screenshot capture engine (22-inch display @ 1920x1080)...');
    const browser = await chromium.launch();
    const context = await browser.newContext({
        viewport: { width: 1920, height: 1080 },
        deviceScaleFactor: 2
    });

    const page = await context.newPage();

    // 1. Login Page (Actual Login Page)
    console.log('📸 1. Login Page');
    await page.goto('http://localhost:4173/?reason=auth-required&continue=%2Fapp', { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUTPUT_DIR, 'admin-01-login-entry.png') });

    // Enable Mocking for all subsequent authenticated pages
    await setupPageContext(page);

    // 2. Admin Users Management
    console.log('📸 2. Admin Users Management');
    await page.goto('http://localhost:4173/app/admin/users', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(OUTPUT_DIR, 'admin-02-users-overview.png') });

    // 3. User Create Modal
    console.log('📸 3. User Create Modal');
    await page.evaluate(() => {
        const dialog = document.getElementById('createMemberDialog');
        if (dialog) {
            dialog.showModal();
            const email = document.getElementById('createMemberEmail');
            if (email) email.value = 'kien.phamvan@dacvn.com.vn';
            const name = document.getElementById('createMemberName');
            if (name) name.value = 'Phạm Văn Kiên';
            const pass = document.getElementById('createMemberPassword');
            if (pass) pass.value = 'Security@2026';
            const passConfirm = document.getElementById('createMemberPasswordConfirm');
            if (passConfirm) passConfirm.value = 'Security@2026';
        }
    });
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUTPUT_DIR, 'admin-03-user-create-modal.png') });
    await page.evaluate(() => { document.getElementById('createMemberDialog')?.close(); });

    // 4. User Edit & Avatar Modal
    console.log('📸 4. User Edit & Avatar Modal');
    await page.evaluate(() => {
        const dialog = document.getElementById('memberActionsDialog');
        if (dialog) {
            dialog.showModal();
            const sub = document.getElementById('memberActionsSubtitle');
            if (sub) sub.textContent = 'chuong.tranvan@dacvn.com.vn — Chủ sở hữu';
            const nameInput = document.getElementById('memberActionName');
            if (nameInput) nameInput.value = 'Trần Văn Chương';
        }
    });
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUTPUT_DIR, 'admin-04-user-avatar-edit.png') });
    await page.evaluate(() => { document.getElementById('memberActionsDialog')?.close(); });

    // 5. Role Policies Tab
    console.log('📸 5. Role Policies Tab');
    await page.evaluate(() => {
        const tab = document.getElementById('rolePermissionAdminTab') || document.querySelectorAll('.admin-section-tab')[1];
        if (tab) {
            tab.removeAttribute('hidden');
            tab.click();
        }
    });
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(OUTPUT_DIR, 'admin-05-role-policies.png') });

    // 6. Schedule Template Tab
    console.log('📸 6. Schedule Template Config & Gantt');
    await page.goto('http://localhost:4173/scripts/fixtures/schedule-template-alignment.html', { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(OUTPUT_DIR, 'admin-06-schedule-template-config.png') });

    // 7. Roadmap Template Catalog Tab
    console.log('📸 7. Roadmap Template Catalog Tab');
    await page.goto('http://localhost:4173/app/admin/users', { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    await page.evaluate(() => {
        const tab = document.getElementById('scheduleTemplateAdminTab') || document.querySelectorAll('.admin-section-tab')[2];
        if (tab) {
            tab.removeAttribute('hidden');
            tab.click();
        }
    });
    await page.waitForTimeout(600);
    await page.evaluate(() => {
        document.getElementById('roadmapTemplateSubtab')?.click();
    });
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUTPUT_DIR, 'admin-08-roadmap-template-catalog.png') });

    // 8. Governance UI Fixture
    console.log('📸 8. Governance UI / Cấu hình vận hành');
    await page.goto('http://localhost:4173/scripts/fixtures/governance-ui.html', { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(OUTPUT_DIR, 'admin-09-governance-alerts.png') });

    // 9. Regular User: Main Dashboard (Tổng quan dự án)
    console.log('📸 9. Main Dashboard');
    await page.goto('http://localhost:4173/app', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);
    await dismissToasts(page);
    await page.screenshot({ path: path.join(OUTPUT_DIR, 'user-01-dashboard-overview.png') });

    // 10. Dashboard Scope Tabs (Công việc của tôi)
    console.log('📸 10. Dashboard Scope Tabs / Công việc của tôi');
    await page.evaluate(() => {
        document.getElementById('trackerMyWorkScopeTab')?.click();
    });
    await page.waitForTimeout(600);
    await dismissToasts(page);
    await page.screenshot({ path: path.join(OUTPUT_DIR, 'user-02-dashboard-scope-tabs.png') });

    // Switch back to Portfolio
    await page.evaluate(() => {
        document.getElementById('trackerPortfolioScopeTab')?.click();
    });
    await page.waitForTimeout(500);

    // 11. Project Create Sidebar Form (Khởi tạo dự án)
    console.log('📸 11. Project Create Section');
    await page.evaluate(() => {
        const codeInput = document.getElementById('newProjCode');
        if (codeInput) codeInput.value = 'D2508';
        const nameInput = document.getElementById('newProjName');
        if (nameInput) nameInput.value = 'Dự án Nhà máy Sản xuất Cơ khí Chính xác Công nghệ cao';
        const investorInput = document.getElementById('newProjInvestor');
        if (investorInput) investorInput.value = 'Công ty Cổ phần Công nghệ Dinco';
        const parkInput = document.getElementById('newProjIndustrialPark');
        if (parkInput) parkInput.value = 'Khu Công nghệ cao Đà Nẵng';
        const areaInput = document.getElementById('newProjLandAreaHa');
        if (areaInput) areaInput.value = '8.5';
        const investInput = document.getElementById('newProjTotalInvestment');
        if (investInput) investInput.value = '520';
        const startInput = document.getElementById('newProjStartDate');
        if (startInput) startInput.value = '2026-06-01';
    });
    await page.waitForTimeout(600);
    await dismissToasts(page);
    await page.screenshot({ path: path.join(OUTPUT_DIR, 'user-03-project-create-modal.png') });

    // 12. Project Details View (Dự án 1)
    console.log('📸 12. Project Details View');
    await page.evaluate(() => {
        if (typeof window.selectProject === 'function') {
            window.selectProject(1);
        }
    });
    await page.waitForTimeout(1000);
    await dismissToasts(page);
    await page.screenshot({ path: path.join(OUTPUT_DIR, 'user-04-project-detail-header.png') });

    // 13. Project Plan History Tab (So sánh Kế hoạch gốc vs Revision)
    console.log('📸 13. Plan History Tab');
    await page.evaluate(() => {
        const tabBtn = document.querySelector('[data-project-detail-tab="plan"]') || document.querySelector('[data-project-tab="scheduleHistory"]');
        if (tabBtn) tabBtn.click();
    });
    await page.waitForTimeout(800);
    await dismissToasts(page);
    await page.screenshot({ path: path.join(OUTPUT_DIR, 'user-06-plan-history-baseline-revision.png') });

    // 14. Project Procedure Results Tab (Kết quả thủ tục)
    console.log('📸 14. Procedure Results Tab');
    await page.evaluate(() => {
        const tabBtn = document.querySelector('[data-project-detail-tab="results"]') || document.querySelector('[data-project-tab="procedureResults"]');
        if (tabBtn) tabBtn.click();
    });
    await page.waitForTimeout(800);
    await dismissToasts(page);
    await page.screenshot({ path: path.join(OUTPUT_DIR, 'user-07-procedure-results.png') });

    // 15. Work Items List & Accordion
    console.log('📸 15. Work Items List');
    await page.evaluate(() => {
        const tabBtn = document.querySelector('[data-project-tab="compliance"]') || document.getElementById('tabProjectCompliance');
        if (tabBtn) tabBtn.click();
        const stepHeader = document.querySelector('.compliance-item-header[data-step="3"]') || document.querySelector('.compliance-item-header');
        if (stepHeader) stepHeader.click();
    });
    await page.waitForTimeout(800);
    await dismissToasts(page);
    await page.screenshot({ path: path.join(OUTPUT_DIR, 'user-08-work-items-list.png') });

    // 16. Work Item Drawer (Drawer chi tiết đầu việc)
    console.log('📸 16. Work Item Drawer');
    await page.evaluate(() => {
        if (typeof window.openProjectWorkItemDrawer === 'function') {
            window.openProjectWorkItemDrawer(1, 1, 0, { tab: 'overview' });
        }
    });
    await page.waitForTimeout(800);
    await dismissToasts(page);
    await page.screenshot({ path: path.join(OUTPUT_DIR, 'user-09-work-item-drawer.png') });

    // 17. Work Item Check-in Tab / Drawer View
    console.log('📸 17. Work Item Check-in Tab');
    await page.evaluate(() => {
        const checkinTab = document.querySelector('.pwi-drawer-tab[data-tab="revisions"]');
        if (checkinTab) checkinTab.click();
    });
    await page.waitForTimeout(800);
    await dismissToasts(page);
    await page.screenshot({ path: path.join(OUTPUT_DIR, 'user-10-work-item-checkin-modal.png') });
    await page.evaluate(() => {
        const closeBtn = document.querySelector('.pwi-drawer-close');
        if (closeBtn) closeBtn.click();
    });

    // 18. Project Customization Dialog (Tùy chỉnh thủ tục)
    console.log('📸 18. Project Workflow Steps Customization Modal');
    await page.evaluate(() => {
        if (typeof window.openProjectWorkflowStepsModal === 'function') {
            window.openProjectWorkflowStepsModal();
        } else {
            const btn = document.getElementById('openProjectWorkflowStepsModalBtn');
            if (btn) btn.click();
        }
    });
    await page.waitForTimeout(600);
    await dismissToasts(page);
    await page.screenshot({ path: path.join(OUTPUT_DIR, 'user-11-project-workflow-customization.png') });
    await page.evaluate(() => {
        if (typeof window.closeProjectWorkflowStepsModal === 'function') {
            window.closeProjectWorkflowStepsModal();
        } else {
            const modal = document.getElementById('projectWorkflowStepsModal');
            if (modal) {
                modal.classList.remove('active');
                modal.setAttribute('hidden', '');
            }
        }
    });

    // 19. Legal Investment Roadmap Tree (Tab Quy trình đầu tư)
    console.log('📸 19. Investment Process Roadmap Tab');
    await page.evaluate(() => {
        if (typeof window.switchTab === 'function') {
            window.switchTab('roadmap');
        } else {
            document.querySelector('button[data-main-tab="roadmap"]')?.click();
        }
    });
    await page.waitForTimeout(1000);
    await dismissToasts(page);
    await page.screenshot({ path: path.join(OUTPUT_DIR, 'user-13-investment-roadmap-tree.png') });

    // 20. Interactive Flowchart (flowchart.html)
    console.log('📸 20. Flowchart Page');
    await page.goto('http://localhost:4173/flowchart.html', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(OUTPUT_DIR, 'user-14-flowchart-interactive.png') });

    // 21. Interactive Mindmap (mindmap.html)
    console.log('📸 21. Mindmap Page');
    await page.goto('http://localhost:4173/mindmap.html', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(OUTPUT_DIR, 'user-15-mindmap-interactive.png') });

    // 22. Legal Document Library (Tab Thư viện văn bản)
    console.log('📸 22. Legal Document Library Tab');
    await page.goto('http://localhost:4173/app', { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    await page.evaluate(() => {
        if (typeof window.switchTab === 'function') {
            window.switchTab('library');
        } else {
            document.querySelector('button[data-main-tab="library"]')?.click();
        }
    });
    await page.waitForTimeout(1000);
    await dismissToasts(page);
    await page.screenshot({ path: path.join(OUTPUT_DIR, 'user-16-legal-library.png') });

    // 23. DOCX In-Browser Viewer
    console.log('📸 23. DOCX Viewer Modal');
    await page.evaluate(() => {
        if (typeof window.openInternalTemplate === 'function') {
            window.openInternalTemplate(0);
        }
    });
    await page.waitForTimeout(800);
    await dismissToasts(page);
    await page.screenshot({ path: path.join(OUTPUT_DIR, 'user-17-docx-viewer-modal.png') });
    await page.evaluate(() => {
        const closeBtn = document.querySelector('#docViewerModal .doc-modal-close') || document.querySelector('#docViewerModal .close');
        if (closeBtn) closeBtn.click();
        const modal = document.getElementById('docViewerModal');
        if (modal) modal.style.display = 'none';
    });

    // 24. Internal Directory: Partners (Tab Dữ liệu nội bộ)
    console.log('📸 24. Internal Directory: Partners');
    await page.evaluate(() => {
        if (typeof window.switchTab === 'function') {
            window.switchTab('internal');
        } else {
            document.querySelector('button[data-main-tab="internal"]')?.click();
        }
        document.getElementById('internalDirectoryTab')?.click();
    });
    await page.waitForTimeout(1000);
    await dismissToasts(page);
    await page.screenshot({ path: path.join(OUTPUT_DIR, 'user-18-internal-partners.png') });

    // 25. Internal Directory: Industrial Zones (Tab Danh mục KCN/CCN)
    console.log('📸 25. Internal Directory: Industrial Zones');
    await page.evaluate(() => {
        document.getElementById('internalIndustrialZonesTab')?.click();
    });
    await page.waitForTimeout(1000);
    await dismissToasts(page);
    await page.screenshot({ path: path.join(OUTPUT_DIR, 'user-19-internal-industrial-zones.png') });

    // 26. AI Chatbot Assistant
    console.log('📸 26. AI Chatbot Assistant');
    await page.evaluate(() => {
        const botTrigger = document.getElementById('legalChatBubble') || document.getElementById('chatBotTrigger');
        if (botTrigger) botTrigger.click();
    });
    await page.waitForTimeout(800);
    await dismissToasts(page);
    await page.screenshot({ path: path.join(OUTPUT_DIR, 'user-20-ai-assistant-chatbot.png') });

    await browser.close();
    console.log('✨ All 26 screenshots captured successfully into docs/guide-images/!');
}

run().catch(err => {
    console.error('Capture error:', err);
    process.exit(1);
});
