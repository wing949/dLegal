// Datastores
        let projects = [];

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
        let internalRiskRegisterMountState = null;
        let isManagerView = true; // Góc nhìn quản lý mặc định ẩn cột căn cứ pháp lý, hiển thị icon i cạnh đầu việc
        let trackerOverviewMode = localStorage.getItem('tracker_overview_mode') || 'chart';

        function getLocalToday() {
            const now = new Date();
            return new Date(now.getFullYear(), now.getMonth(), now.getDate());
        }

        function parseDateInput(value) {
            if (!value) return null;
            if (value instanceof Date) {
                return Number.isNaN(value.getTime()) ? null : new Date(value.getFullYear(), value.getMonth(), value.getDate());
            }
            const slashParts = String(value).split('/').map(Number);
            if (slashParts.length === 3 && slashParts.every(Number.isFinite)) {
                const [day, month, year] = slashParts;
                const date = new Date(year, month - 1, day);
                if (date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day) {
                    return date;
                }
                return null;
            }
            const parts = String(value).split('-').map(Number);
            if (parts.length === 3 && parts.every(Number.isFinite)) {
                const [year, month, day] = parts;
                const date = new Date(year, month - 1, day);
                if (date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day) {
                    return date;
                }
                return null;
            }
            const parsed = new Date(value);
            return Number.isNaN(parsed.getTime()) ? null : new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
        }

        const VIETNAM_PROVINCES = [
            "Thành phố Hà Nội",
            "Thành phố Huế",
            "Thành phố Hải Phòng",
            "Thành phố Đà Nẵng",
            "Thành phố Hồ Chí Minh",
            "Thành phố Cần Thơ",
            "Tỉnh Lai Châu",
            "Tỉnh Điện Biên",
            "Tỉnh Sơn La",
            "Tỉnh Lạng Sơn",
            "Tỉnh Quảng Ninh",
            "Tỉnh Thanh Hóa",
            "Tỉnh Nghệ An",
            "Tỉnh Hà Tĩnh",
            "Tỉnh Cao Bằng",
            "Tỉnh Tuyên Quang",
            "Tỉnh Lào Cai",
            "Tỉnh Thái Nguyên",
            "Tỉnh Phú Thọ",
            "Tỉnh Bắc Ninh",
            "Tỉnh Hưng Yên",
            "Tỉnh Ninh Bình",
            "Tỉnh Quảng Trị",
            "Tỉnh Quảng Ngãi",
            "Tỉnh Gia Lai",
            "Tỉnh Khánh Hòa",
            "Tỉnh Lâm Đồng",
            "Tỉnh Đắk Lắk",
            "Tỉnh Đồng Nai",
            "Tỉnh Tây Ninh",
            "Tỉnh Vĩnh Long",
            "Tỉnh Đồng Tháp",
            "Tỉnh Cà Mau",
            "Tỉnh An Giang"
        ];

        const DEFAULT_PROJECT_PROVINCES = {
            1: "Thành phố Hồ Chí Minh",
            2: "Tỉnh Tây Ninh",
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
        let hasVerifiedCloudProjectState = false;

        function normalizeProvinceName(province) {
            if (!province) return '';
            if (province.startsWith('Tỉnh ') || province.startsWith('Thành phố ')) return province;

            const prefixedProvince = `Tỉnh ${province}`;
            return VIETNAM_PROVINCES.includes(prefixedProvince) ? prefixedProvince : province;
        }

        function normalizeProjectData(projectList) {
            if (!Array.isArray(projectList)) return [];

            return projectList
                .filter(project => project && typeof project === 'object' && !Array.isArray(project))
                .map(project => {
                    const id = Number(project.id);
                    if (!Number.isSafeInteger(id) || id <= 0) return null;

                    return {
                        ...project,
                        id,
                        code: project.code || `DA-${String(id).padStart(4, '0')}`,
                        province: normalizeProvinceName(project.province || DEFAULT_PROJECT_PROVINCES[id] || "Thành phố Hồ Chí Minh"),
                        constructionLevel: project.constructionLevel || "cap-ii",
                        stepAssignees: project.stepAssignees || {},
                        stepDurations: project.stepDurations || {},
                        itemComments: project.itemComments || {}
                    };
                })
                .filter(Boolean);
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
            return;
        }

        function queueCloudProjectsSave() {
            if (isApplyingCloudProjects || !hasVerifiedCloudProjectState || !window.dLegalCloudStore?.isEnabled()) return;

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

            const remoteState = await window.dLegalCloudStore.loadProjects();
            let cloudReady = false;
            if (!remoteState?.ok) {
                // Never replace shared data after a failed, unauthorized, or timed-out read.
                persistProjectsToLocal();
                updateProjectStorageNote('local');
                return false;
            }

            hasVerifiedCloudProjectState = true;
            if (remoteState.exists) {
                isApplyingCloudProjects = true;
                projects = normalizeProjectData(remoteState.projects);
                persistProjectsToLocal();
                lastProjectsCloudFingerprint = getProjectsFingerprint();
                if (!projects.some(project => project.id === currentActiveProjectId)) {
                    currentActiveProjectId = projects[0]?.id || null;
                }
                isApplyingCloudProjects = false;
                cloudReady = true;
            } else {
                // A missing document is the only safe case where local data may seed Firestore.
                if (projects.length) {
                    cloudReady = await window.dLegalCloudStore.saveProjects(projects);
                    if (cloudReady) {
                        lastProjectsCloudFingerprint = getProjectsFingerprint();
                    }
                } else {
                    cloudReady = true;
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
            if (savedProjects) {
                const parsedProjects = JSON.parse(savedProjects);
                if (Array.isArray(parsedProjects)) projects = parsedProjects;
            }
        } catch(e) {
            console.error("Could not load localStorage state", e);
        }

        projects = normalizeProjectData(projects);
        if (!projects.some(project => project.id === currentActiveProjectId)) {
            currentActiveProjectId = projects[0]?.id || null;
        }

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

        function getInternalRiskRegisterHost() {
            const internalTab = document.getElementById('tabInternal');
            if (!internalTab || typeof internalTab.querySelector !== 'function') return null;

            return internalTab.querySelector(
                '#internalRiskRegister, #internalRiskRegisterHost, #projectRiskRegister, #projectRiskRegisterHost, #projectRiskRegisterMount, [data-project-risk-register-host], [data-project-risk-register]'
            );
        }

        function getInternalRiskRegisterProjectsFingerprint(projectList) {
            try {
                return JSON.stringify(projectList);
            } catch (error) {
                return null;
            }
        }

        function mountInternalRiskRegister() {
            const riskRegister = window.ProjectRiskRegister;
            if (!riskRegister || typeof riskRegister.mountInternalData !== 'function') return false;

            const host = getInternalRiskRegisterHost();
            if (!host) return false;

            const currentProjects = Array.isArray(projects) ? projects : [];
            const projectsFingerprint = getInternalRiskRegisterProjectsFingerprint(currentProjects);
            const previousMount = internalRiskRegisterMountState;
            const hasSameProjects = projectsFingerprint === null
                ? previousMount?.projects === currentProjects
                : previousMount?.projectsFingerprint === projectsFingerprint;

            if (
                previousMount &&
                previousMount.host === host &&
                previousMount.riskRegister === riskRegister &&
                hasSameProjects
            ) {
                return true;
            }

            try {
                const controller = riskRegister.mountInternalData(host, {
                    projects: currentProjects,
                    actor: 'Người dùng nội bộ'
                });
                internalRiskRegisterMountState = {
                    host,
                    riskRegister,
                    projects: currentProjects,
                    projectsFingerprint,
                    controller
                };
                window.projectRiskRegisterController = controller;
                return true;
            } catch (error) {
                console.warn('Không thể khởi tạo sổ đăng ký rủi ro dự án.', error);
                return false;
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
            document.getElementById('tabInternal')?.classList.remove('active-content');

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
            } else if (tabId === 'internal') {
                document.getElementById('tabInternal').classList.add('active-content');
                renderInternalData();
                mountInternalRiskRegister();
            }

            if (typeof updateTrackerOverviewModeUI === 'function') {
                updateTrackerOverviewModeUI();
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

            const today = getLocalToday();
            const deadline = parseDateInput(deadlineStr);
            if (!deadline) return 'on-track';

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
