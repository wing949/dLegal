// Datastores
        // Seed project database
        let projects = [
            {
                id: 1,
                code: "DA-0001",
                name: "Dự án Nhà máy Linh kiện Điện tử Alpha",
                province: "Thành phố Hồ Chí Minh",
                location: "kcn",
                scale: "nhom-b",
                constructionLevel: "cap-ii",
                activeStep: 4,
                startDate: "2026-05-10",
                wastewater: "kcn-system",
                air: "small",
                completedSteps: [1, 2, 3],
                deadlines: {
                    1: "2026-05-20",
                    2: "2026-06-05",
                    3: "2026-06-25",
                    4: "2026-07-20",
                    5: "2026-08-15",
                    6: "2026-09-10",
                    7: "2026-09-30",
                    8: "2026-10-15",
                    9: "2026-12-01"
                }
            },
            {
                id: 2,
                code: "DA-0002",
                name: "Dự án Nhà máy Cơ khí Chế tạo Beta",
                province: "Tây Ninh",
                location: "non-kcn",
                scale: "nhom-a",
                constructionLevel: "cap-i",
                activeStep: 2,
                startDate: "2026-04-01",
                wastewater: "direct",
                air: "large",
                completedSteps: [1],
                deadlines: {
                    1: "2026-04-15",
                    2: "2026-05-15", // Already overdue!
                    3: "2026-06-15",
                    4: "2026-07-15",
                    5: "2026-08-15",
                    6: "2026-09-15",
                    7: "2026-10-15",
                    8: "2026-11-15",
                    9: "2027-01-15"
                }
            },
            {
                id: 3,
                code: "DA-0003",
                name: "Dự án Tổ hợp Kho bãi và Logistics Gamma",
                province: "Thành phố Hồ Chí Minh",
                location: "non-kcn",
                scale: "nhom-c",
                constructionLevel: "cap-iii",
                activeStep: 7,
                startDate: "2026-05-01",
                wastewater: "direct",
                air: "small",
                completedSteps: [1, 2, 3, 4, 5, 6],
                deadlines: {
                    1: "2026-05-10",
                    2: "2026-05-25",
                    3: "2026-06-10",
                    4: "2026-06-25",
                    5: "2026-07-10",
                    6: "2026-07-20",
                    7: "2026-07-05", // Approaching deadline!
                    8: "2026-07-25",
                    9: "2026-08-30"
                }
            }
        ];

        // UI State
        let currentTab = 'tracker';
        let currentActiveProjectId = 1;
        let currentActiveStepId = null;
        let currentFilter = 'all';
        let currentProjFilter = 'all';
        let currentBottleneckFilter = 'all';
        let currentStageProjectId = null;
        let currentLibFieldFilter = 'all';
        let currentLibTypeFilter = 'all';
        let isManagerView = true; // Góc nhìn quản lý mặc định ẩn cột căn cứ pháp lý, hiển thị icon i cạnh đầu việc

        const VIETNAM_PROVINCES = [
            "Thành phố Hà Nội",
            "Thành phố Huế",
            "Thành phố Hải Phòng",
            "Thành phố Đà Nẵng",
            "Thành phố Hồ Chí Minh",
            "Thành phố Cần Thơ",
            "Lai Châu",
            "Điện Biên",
            "Sơn La",
            "Lạng Sơn",
            "Quảng Ninh",
            "Thanh Hóa",
            "Nghệ An",
            "Hà Tĩnh",
            "Cao Bằng",
            "Tuyên Quang",
            "Lào Cai",
            "Thái Nguyên",
            "Phú Thọ",
            "Bắc Ninh",
            "Hưng Yên",
            "Ninh Bình",
            "Quảng Trị",
            "Quảng Ngãi",
            "Gia Lai",
            "Khánh Hòa",
            "Lâm Đồng",
            "Đắk Lắk",
            "Đồng Nai",
            "Tây Ninh",
            "Vĩnh Long",
            "Đồng Tháp",
            "Cà Mau",
            "An Giang"
        ];

        const DEFAULT_PROJECT_PROVINCES = {
            1: "Thành phố Hồ Chí Minh",
            2: "Tây Ninh",
            3: "Thành phố Hồ Chí Minh"
        };

        const LIBRARY_FIELD_ICON_MAP = {
            'Đầu tư/doanh nghiệp': 'fa-briefcase',
            'Xây dựng - Đô thị': 'fa-city',
            'Vật liệu xây dựng': 'fa-cubes',
            'Hoạt động xây dựng': 'fa-person-digging',
            'Chất lượng - thi công': 'fa-building-circle-check',
            'Năng lực - dữ liệu': 'fa-database',
            'Đất đai - quy hoạch': 'fa-map-location-dot',
            'Thanh quyết toán': 'fa-scale-balanced',
            'Quản lý chi phí': 'fa-file-invoice-dollar',
            'Hợp đồng xây dựng': 'fa-file-signature',
            'Môi trường': 'fa-leaf',
            'Cải cách thủ tục': 'fa-gears',
            'Phòng cháy chữa cháy': 'fa-fire-extinguisher'
        };

        const PROJECTS_STORAGE_KEY = 'company_projects';
        let projectsCloudSaveTimer = null;
        let lastProjectsCloudFingerprint = '';
        let isApplyingCloudProjects = false;

        function normalizeProjectData(projectList) {
            return (projectList || []).map(project => ({
                ...project,
                code: project.code || `DA-${String(project.id).padStart(4, '0')}`,
                province: project.province || DEFAULT_PROJECT_PROVINCES[project.id] || "Thành phố Hồ Chí Minh",
                constructionLevel: project.constructionLevel || "cap-ii",
                stepAssignees: project.stepAssignees || {},
                itemComments: project.itemComments || {}
            }));
        }

        function getProjectsFingerprint(projectList = projects) {
            return JSON.stringify(projectList || []);
        }

        function persistProjectsToLocal() {
            try {
                localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(projects));
            } catch(e) {
                console.error("Could not save projects state", e);
            }
        }

        function updateProjectStorageNote(state) {
            const note = document.querySelector('.tracker-storage-note');
            if (!note) return;

            if (state === 'cloud') {
                const accessMode = window.dLegalCloudStore?.getAccessMode?.();
                const modeNote = accessMode === 'public'
                    ? ' Chế độ chia sẻ công khai tạm thời; nên bật Anonymous Auth để siết quyền.'
                    : '';
                note.innerHTML = `<i class="fa-solid fa-cloud-check"></i> Dữ liệu dự án đang đồng bộ Firestore, dùng chung được trên nhiều máy.${modeNote}`;
                note.classList.add('cloud-ready');
                note.classList.remove('cloud-warning');
                return;
            }

            if (state === 'syncing') {
                note.innerHTML = '<i class="fa-solid fa-cloud-arrow-up"></i> Đang kết nối kho dữ liệu dùng chung...';
                note.classList.remove('cloud-ready');
                note.classList.remove('cloud-warning');
                return;
            }

            const detail = window.dLegalCloudStore?.getLastError?.();
            note.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> Chưa kết nối Firestore; dữ liệu dự án đang lưu tạm trên trình duyệt này.${detail ? ` (${detail})` : ''}`;
            note.classList.remove('cloud-ready');
            note.classList.add('cloud-warning');
        }

        function queueCloudProjectsSave() {
            if (isApplyingCloudProjects || !window.dLegalCloudStore?.isEnabled()) return;

            window.clearTimeout(projectsCloudSaveTimer);
            projectsCloudSaveTimer = window.setTimeout(async () => {
                const fingerprint = getProjectsFingerprint();
                if (fingerprint === lastProjectsCloudFingerprint) return;

                const saved = await window.dLegalCloudStore.saveProjects(projects);
                if (saved) {
                    lastProjectsCloudFingerprint = fingerprint;
                    updateProjectStorageNote('cloud');
                } else {
                    updateProjectStorageNote('local');
                }
            }, 450);
        }

        async function initProjectCloudSync() {
            if (!window.dLegalCloudStore?.isEnabled()) {
                updateProjectStorageNote('local');
                return false;
            }

            updateProjectStorageNote('syncing');

            const remoteProjects = await window.dLegalCloudStore.loadProjects();
            let cloudReady = false;
            if (Array.isArray(remoteProjects) && remoteProjects.length) {
                isApplyingCloudProjects = true;
                projects = normalizeProjectData(remoteProjects);
                persistProjectsToLocal();
                lastProjectsCloudFingerprint = getProjectsFingerprint();
                if (!projects.some(project => project.id === currentActiveProjectId)) {
                    currentActiveProjectId = projects[0]?.id || null;
                }
                isApplyingCloudProjects = false;
                cloudReady = true;
            } else {
                persistProjectsToLocal();
                cloudReady = await window.dLegalCloudStore.saveProjects(projects);
                if (cloudReady) {
                    lastProjectsCloudFingerprint = getProjectsFingerprint();
                }
            }

            if (cloudReady) window.dLegalCloudStore.subscribeProjects(remoteProjectsSnapshot => {
                const normalizedProjects = normalizeProjectData(remoteProjectsSnapshot);
                const remoteFingerprint = getProjectsFingerprint(normalizedProjects);
                if (remoteFingerprint === lastProjectsCloudFingerprint) return;

                isApplyingCloudProjects = true;
                projects = normalizedProjects;
                persistProjectsToLocal();
                lastProjectsCloudFingerprint = remoteFingerprint;
                if (!projects.some(project => project.id === currentActiveProjectId)) {
                    currentActiveProjectId = projects[0]?.id || null;
                }
                isApplyingCloudProjects = false;

                if (currentTab === 'tracker') {
                    renderTracker();
                    if (document.getElementById('trackerProjectDetailView')?.classList.contains('active') && currentActiveProjectId) {
                        selectProject(currentActiveProjectId);
                    }
                }
            }, () => updateProjectStorageNote('local'));

            updateProjectStorageNote(cloudReady ? 'cloud' : 'local');
            return cloudReady;
        }

        // Tải trạng thái tiến độ và dự án từ localStorage nếu có
        try {
            const savedProjects = localStorage.getItem(PROJECTS_STORAGE_KEY);
            if (savedProjects) projects = JSON.parse(savedProjects);
        } catch(e) {
            console.error("Could not load localStorage state", e);
        }

        projects = normalizeProjectData(projects);

        // Initialize Theme Settings
        let currentTheme = localStorage.getItem('theme') || 'light';
        document.documentElement.setAttribute('data-theme', currentTheme);
        updateThemeUI();

        document.getElementById('themeBtn').addEventListener('click', () => {
            currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
            document.documentElement.setAttribute('data-theme', currentTheme);
            localStorage.setItem('theme', currentTheme);
            updateThemeUI();
        });

        function updateThemeUI() {
            const themeIcon = document.getElementById('themeIcon');
            const themeText = document.getElementById('themeText');
            if (currentTheme === 'dark') {
                themeIcon.className = 'fa-solid fa-sun';
                if (themeText) themeText.innerText = 'Chế độ Sáng';
            } else {
                themeIcon.className = 'fa-solid fa-moon';
                if (themeText) themeText.innerText = 'Chế độ Tối';
            }
        }

        // Tab Switching Handler
        function switchTab(tabId) {
            currentTab = tabId;

            document.querySelectorAll('[data-main-tab]').forEach(button => {
                button.classList.toggle('active', button.dataset.mainTab === tabId);
            });

            document.getElementById('tabTracker')?.classList.remove('active-content');
            document.getElementById('tabRoadmap')?.classList.remove('active-content');
            document.getElementById('tabLibrary')?.classList.remove('active-content');

            if (tabId === 'tracker') {
                document.getElementById('tabTracker').classList.add('active-content');
                showProjectDashboard();
            } else if (tabId === 'roadmap') {
                document.getElementById('tabRoadmap').classList.add('active-content');
                runSimulation();
                if (currentActiveStepId) selectStep(currentActiveStepId);
            } else if (tabId === 'library') {
                document.getElementById('tabLibrary').classList.add('active-content');
                renderLibrary();
            }
        }

        // Helper to calculate project warning/overdue status
        function calculateProjectStatus(project) {
            const activeStep = project.activeStep;
            if (project.completedSteps.length === 9) {
                return 'on-track'; // Fully completed
            }

            const deadlineStr = project.deadlines[activeStep];
            if (!deadlineStr) return 'on-track';

            const today = new Date('2026-07-03'); // Ngày mốc dùng cho mô phỏng giao diện năm 2026
            const deadline = new Date(deadlineStr);

            const timeDiff = deadline.getTime() - today.getTime();
            const daysDiff = Math.ceil(timeDiff / (1000 * 3600 * 24));

            if (daysDiff < 0) {
                return 'overdue';
            } else if (daysDiff <= 7) {
                return 'warning';
            } else {
                return 'on-track';
            }
        }

        function saveProjectsState() {
            persistProjectsToLocal();
            queueCloudProjectsSave();
        }
