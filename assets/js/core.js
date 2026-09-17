// Datastores
        let projects = (typeof window !== 'undefined' && typeof window.DLegalWorkItemCache?.restoreProjects === 'function')
            ? (window.DLegalWorkItemCache.restoreProjects() || [])
            : [];

        // UI State
        const initialUiState = window.DLegalUiState?.readUiState?.() || {};
        const initialUiParams = new URLSearchParams(window.location.search);
        let currentTab = initialUiState.tab || 'tracker';
        let currentActiveProjectId = 1;
        let currentActiveStepId = null;
        let currentFilter = 'all';
        let currentProjFilter = 'all';
        let currentBottleneckFilter = 'all';
        let currentStageProjectId = null;
        let currentLibFieldFilter = initialUiState.libField || 'all';
        let currentLibTypeFilter = initialUiState.libType || 'all';
        let trackerOverviewMode = localStorage.getItem('tracker_overview_mode') || 'chart';
        let trackerDashboardScope = initialUiParams.has('scope')
            ? (['portfolio', 'completed', 'mine'].includes(initialUiState.scope) ? initialUiState.scope : 'portfolio')
            : (['portfolio', 'completed', 'mine'].includes(localStorage.getItem('tracker_dashboard_scope'))
                ? localStorage.getItem('tracker_dashboard_scope')
                : 'portfolio');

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
        let projectsCloudSavePromise = null;
        let lastProjectsCloudFingerprint = '';
        let isApplyingCloudProjects = false;
        let hasVerifiedCloudProjectState = false;
        let projectsCloudRevision = 0;
        let isCloudSaveInFlight = false;
        let inFlightProjectsFingerprint = '';
        let deferredProjectsSnapshot = null;
        let projectAuthUnsubscribe = null;
        let projectSubscriptionUnsubscribe = null;
        let projectPolicyUnsubscribe = null;
        let projectSessionGeneration = 0;
        let currentProjectAuthUser = null;
        let projectAccessState = {
            phase: 'checking-auth',
            canRead: false,
            canEdit: false,
            canAdmin: false,
            canCreateProject: false,
            permissions: [],
            projectAccess: [],
            policyRevision: 0,
            role: '',
            user: null,
            stale: false,
            error: ''
        };

        function normalizeProvinceName(province) {
            if (!province) return '';
            if (province.startsWith('Tỉnh ') || province.startsWith('Thành phố ')) return province;

            const prefixedProvince = `Tỉnh ${province}`;
            return VIETNAM_PROVINCES.includes(prefixedProvince) ? prefixedProvince : province;
        }

        const DEFAULT_PROJECT_WORKFLOW_STEP_IDS = Object.freeze([1, 2, 3, 4, 5, 6, 7, 8]);
        // Giữ mã 9 cho checklist thi công/nghiệm thu lịch sử.
        const CUSTOM_PROJECT_WORKFLOW_STEP_ID_MIN = 10;
        const CUSTOM_PROJECT_WORKFLOW_STEP_ID_MAX = 99;
        const MAX_CUSTOM_PROJECT_WORKFLOW_STEPS = 12;

        function normalizeCustomWorkflowSteps(value) {
            if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
            const normalized = {};
            Object.entries(value).slice(0, MAX_CUSTOM_PROJECT_WORKFLOW_STEPS).forEach(([rawStepId, rawStep]) => {
                const stepId = Number(rawStepId);
                const title = String(rawStep?.title || '').trim().normalize('NFC');
                if (
                    Number.isInteger(stepId) &&
                    stepId >= CUSTOM_PROJECT_WORKFLOW_STEP_ID_MIN &&
                    stepId <= CUSTOM_PROJECT_WORKFLOW_STEP_ID_MAX &&
                    title.length >= 3 &&
                    title.length <= 120 &&
                    !/[\u0000-\u001F\u007F]/.test(title)
                ) {
                    normalized[stepId] = { title };
                }
            });
            return normalized;
        }

        function normalizeProjectWorkflowStepIds(value, customWorkflowSteps = {}) {
            if (!Array.isArray(value)) return [...DEFAULT_PROJECT_WORKFLOW_STEP_IDS];
            const normalized = [...new Set(value
                .map(Number)
                .filter(stepId => Number.isInteger(stepId) && (
                    DEFAULT_PROJECT_WORKFLOW_STEP_IDS.includes(stepId) ||
                    Object.hasOwn(customWorkflowSteps, stepId)
                ))
            )].sort((left, right) => left - right);
            return normalized.length ? normalized : [...DEFAULT_PROJECT_WORKFLOW_STEP_IDS];
        }

        function normalizeProjectData(projectList) {
            if (!Array.isArray(projectList)) return [];

            return projectList
                .filter(project => project && typeof project === 'object' && !Array.isArray(project))
                .map(project => {
                    const id = Number(project.id);
                    if (!Number.isSafeInteger(id) || id <= 0) {
                        window.console?.error?.('[DLegal] Project bị bỏ qua do id không hợp lệ:', project.id);
                        return null;
                    }

                    const customWorkflowSteps = normalizeCustomWorkflowSteps(project.customWorkflowSteps);
                    return {
                        ...project,
                        id,
                        code: project.code || `DA-${String(id).padStart(4, '0')}`,
                        shortName: project.shortName || '',
                        province: normalizeProvinceName(project.province || DEFAULT_PROJECT_PROVINCES[id] || "Thành phố Hồ Chí Minh"),
                        constructionLevel: project.constructionLevel || "cap-ii",
                        workflowStepIds: normalizeProjectWorkflowStepIds(project.workflowStepIds, customWorkflowSteps),
                        ...(Object.keys(customWorkflowSteps).length || project.customWorkflowSteps !== undefined
                            ? { customWorkflowSteps }
                            : {}),
                        startDates: project.startDates || {},
                        deadlines: project.deadlines || {},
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

        function getProjectListStructureFingerprint(projectList = projects) {
            return JSON.stringify((Array.isArray(projectList) ? projectList : []).map(project => ({
                id: project?.id ?? null,
                lifecycleStatus: String(project?.lifecycleStatus || '').trim().toLowerCase(),
                archived: project?.archived === true
            })));
        }

        function getProjectFingerprintById(projectList, projectId) {
            const project = (Array.isArray(projectList) ? projectList : [])
                .find(candidate => String(candidate?.id) === String(projectId));
            return JSON.stringify(project || null);
        }

        function clearLegacyProjectCaches() {
            try {
                const keysToRemove = [];
                for (let index = 0; index < localStorage.length; index += 1) {
                    const key = localStorage.key(index);
                    if (key === PROJECTS_STORAGE_KEY || key?.startsWith(`${PROJECTS_STORAGE_KEY}:`)) {
                        keysToRemove.push(key);
                    }
                }
                keysToRemove.forEach(key => localStorage.removeItem(key));
            } catch(e) {
                console.warn('Không thể xóa bộ nhớ đệm dự án cũ.', e);
            }
        }

        function updateProjectAccessState(nextState) {
            projectAccessState = { ...projectAccessState, ...nextState };
            if (
                projectAccessState.canRead ||
                ['error', 'forbidden', 'signed-out'].includes(projectAccessState.phase)
            ) {
                document.documentElement.classList.remove('dlegal-auth-pending');
            }
            window.dLegalAuthUI?.setState(projectAccessState);
            window.dispatchEvent(new CustomEvent('dlegal:project-access', { detail: { ...projectAccessState } }));
        }

        function redirectToLogin(reason = 'auth-required') {
            const target = new URL('/', window.location.origin);
            target.searchParams.set('reason', reason);
            target.searchParams.set('continue', '/app');
            window.location.replace(target.href);
        }

        function canAccessProjectWorkspace() {
            return projectAccessState.phase === 'ready' && projectAccessState.canRead;
        }

        function canEditProjectWorkspace() {
            return canAccessProjectWorkspace() && projectAccessState.canEdit;
        }

        function hasDLegalPermission(permission) {
            return canAccessProjectWorkspace() && (
                projectAccessState.role === 'owner' ||
                projectAccessState.permissions?.includes(permission)
            );
        }

        function hasDLegalProjectPermission(permission, projectId) {
            if (!canAccessProjectWorkspace()) return false;
            if (hasDLegalPermission(permission)) return true;
            const normalizedProjectId = String(projectId || '').trim();
            if (!normalizedProjectId) return false;
            return Array.isArray(projectAccessState.projectAccess) && projectAccessState.projectAccess.some(grant => (
                String(grant?.projectId || '') === normalizedProjectId &&
                Array.isArray(grant?.permissions) &&
                grant.permissions.includes(permission)
            ));
        }

        function canCreateProjectWorkspace() {
            return hasDLegalPermission('project.create');
        }

        function canWriteProjectAggregate() {
            return canEditProjectWorkspace() || canCreateProjectWorkspace();
        }

        window.canAccessProjectWorkspace = canAccessProjectWorkspace;
        window.canEditProjectWorkspace = canEditProjectWorkspace;
        window.canCreateProjectWorkspace = canCreateProjectWorkspace;
        window.hasDLegalPermission = hasDLegalPermission;
        window.hasDLegalProjectPermission = hasDLegalProjectPermission;

        function updateProjectStorageNote(state) {
            return;
        }

        function restoreTrustedProjectEditAccess() {
            const permissions = Array.isArray(projectAccessState.permissions)
                ? projectAccessState.permissions
                : [];
            const hasProjectUpdateGrant = Array.isArray(projectAccessState.projectAccess) &&
                projectAccessState.projectAccess.some(grant => (
                    Array.isArray(grant?.permissions) && grant.permissions.includes('project.update')
                ));
            const isOwner = projectAccessState.role === 'owner';
            updateProjectAccessState({
                phase: 'ready',
                canRead: true,
                canEdit: isOwner || permissions.includes('project.update') || hasProjectUpdateGrant,
                canAdmin: isOwner || permissions.includes('member.manage') || permissions.includes('schedule.template.manage'),
                canCreateProject: isOwner || permissions.includes('project.create'),
                stale: false,
                error: ''
            });
        }

        function finalizeSuccessfulProjectWrite(saveResult, fingerprint) {
            projectsCloudRevision = Number.isInteger(saveResult?.revision)
                ? Math.max(projectsCloudRevision, saveResult.revision)
                : projectsCloudRevision;

            const deferred = deferredProjectsSnapshot;
            deferredProjectsSnapshot = null;
            if (deferred && deferred.revision >= projectsCloudRevision) {
                projectsCloudRevision = deferred.revision;
                const remoteFingerprint = getProjectsFingerprint(deferred.projects);
                if (remoteFingerprint !== fingerprint) {
                    applyProjectsSnapshot(deferred.projects);
                    renderAuthorizedProjectWorkspace();
                    restoreTrustedProjectEditAccess();
                    return;
                }
            }

            lastProjectsCloudFingerprint = fingerprint;
            restoreTrustedProjectEditAccess();
        }

        function getProjectSyncFailure(reason, message, error = null) {
            return {
                ok: false,
                reason,
                error: error || new Error(message)
            };
        }

        async function persistCloudProjectsNow(options = {}) {
            if (projectsCloudSavePromise) return projectsCloudSavePromise;
            if (isApplyingCloudProjects || isCloudSaveInFlight) {
                return getProjectSyncFailure(
                    'busy',
                    'Dữ liệu dự án đang được đồng bộ. Vui lòng chờ trong giây lát.'
                );
            }
            if (!hasVerifiedCloudProjectState || !window.dLegalCloudStore?.isEnabled()) {
                return getProjectSyncFailure(
                    'unavailable',
                    'Dịch vụ đồng bộ dự án chưa sẵn sàng.'
                );
            }
            if (!canWriteProjectAggregate()) {
                return getProjectSyncFailure(
                    'forbidden',
                    'Bạn không có quyền đồng bộ thay đổi dự án.'
                );
            }

            const fingerprint = getProjectsFingerprint();
            if (fingerprint === lastProjectsCloudFingerprint) {
                return { ok: true, revision: projectsCloudRevision, skipped: true };
            }

            deferredProjectsSnapshot = null;
            isCloudSaveInFlight = true;
            inFlightProjectsFingerprint = fingerprint;
            const projectSnapshot = JSON.parse(JSON.stringify(projects));
            const savePromise = (async () => {
                let saveResult;
                try {
                    saveResult = await window.dLegalCloudStore.saveProjects(
                        projectSnapshot,
                        projectsCloudRevision,
                        { archivedProjectIds: options.archivedProjectIds || [] }
                    );
                } catch (error) {
                    saveResult = getProjectSyncFailure(
                        'write-error',
                        'Không thể đồng bộ dữ liệu dự án.',
                        error
                    );
                } finally {
                    isCloudSaveInFlight = false;
                    inFlightProjectsFingerprint = '';
                }

                if (saveResult?.ok) {
                    finalizeSuccessfulProjectWrite(saveResult, fingerprint);
                    updateProjectStorageNote('cloud');
                    if (getProjectsFingerprint() !== lastProjectsCloudFingerprint) {
                        queueCloudProjectsSave();
                    }
                } else if (saveResult?.reason === 'conflict') {
                    updateProjectAccessState({
                        phase: 'ready',
                        canEdit: false,
                        stale: true,
                        error: 'Dữ liệu đã thay đổi trên thiết bị khác. Hãy tải lại trước khi tiếp tục chỉnh sửa.'
                    });
                } else if (saveResult?.reason === 'write-error') {
                    // Lỗi mạng/server tạm thời không làm mất quyền đã xác minh. Giữ bản
                    // local để thao tác chủ động tiếp theo có thể retry cùng payload.
                    restoreTrustedProjectEditAccess();
                    updateProjectStorageNote('local');
                } else {
                    updateProjectAccessState({
                        phase: 'ready',
                        canEdit: false,
                        stale: true,
                        error: 'Chưa thể đồng bộ thay đổi. Quyền chỉnh sửa tạm khóa để bảo vệ dữ liệu.'
                    });
                    updateProjectStorageNote('local');
                }
                return saveResult;
            })();
            projectsCloudSavePromise = savePromise;

            try {
                return await savePromise;
            } finally {
                if (projectsCloudSavePromise === savePromise) {
                    projectsCloudSavePromise = null;
                }
            }
        }

        function queueCloudProjectsSave() {
            if (
                isApplyingCloudProjects ||
                isCloudSaveInFlight ||
                !hasVerifiedCloudProjectState ||
                !canWriteProjectAggregate() ||
                !window.dLegalCloudStore?.isEnabled()
            ) return;

            window.clearTimeout(projectsCloudSaveTimer);
            projectsCloudSaveTimer = window.setTimeout(() => {
                projectsCloudSaveTimer = null;
                void persistCloudProjectsNow();
            }, 450);
        }

        async function waitForProjectCloudIdle(timeoutMs = 15000) {
            const deadline = Date.now() + timeoutMs;
            while (isCloudSaveInFlight && !projectsCloudSavePromise && Date.now() < deadline) {
                await new Promise(resolve => window.setTimeout(resolve, 40));
            }
            if (projectsCloudSavePromise) return projectsCloudSavePromise;
            if (isCloudSaveInFlight) {
                return getProjectSyncFailure(
                    'timeout',
                    'Đồng bộ dữ liệu dự án mất nhiều thời gian hơn dự kiến. Vui lòng thử lại.'
                );
            }
            return { ok: true, revision: projectsCloudRevision, skipped: true };
        }

        async function flushPendingProjectChanges(options = {}) {
            if (isApplyingCloudProjects) {
                return getProjectSyncFailure(
                    'busy',
                    'Dữ liệu dự án đang được cập nhật. Vui lòng thử lại.'
                );
            }
            if (!hasVerifiedCloudProjectState || !window.dLegalCloudStore?.isEnabled()) {
                return getProjectSyncFailure(
                    'unavailable',
                    'Dịch vụ đồng bộ dự án chưa sẵn sàng.'
                );
            }

            window.clearTimeout(projectsCloudSaveTimer);
            projectsCloudSaveTimer = null;
            const activeResult = await waitForProjectCloudIdle();
            if (!activeResult?.ok) return activeResult;

            for (let attempt = 0; attempt < 3; attempt += 1) {
                window.clearTimeout(projectsCloudSaveTimer);
                projectsCloudSaveTimer = null;
                if (getProjectsFingerprint() === lastProjectsCloudFingerprint) {
                    return { ok: true, revision: projectsCloudRevision };
                }
                const saveResult = await persistCloudProjectsNow(options);
                if (!saveResult?.ok) return saveResult;
            }

            if (getProjectsFingerprint() === lastProjectsCloudFingerprint) {
                return { ok: true, revision: projectsCloudRevision };
            }
            return getProjectSyncFailure(
                'busy',
                'Dữ liệu dự án tiếp tục thay đổi trong lúc đồng bộ. Vui lòng thử lại.'
            );
        }

        window.flushDLegalProjectChanges = flushPendingProjectChanges;

        window.getDLegalProjectsRevision = () => projectsCloudRevision;
        window.applyDLegalProjectAggregateMutation = mutation => {
            if (!mutation?.ok || !mutation?.project || !Number.isInteger(mutation.revision)) {
                return false;
            }
            const projectId = String(mutation.project.id || '');
            const index = projects.findIndex(project => String(project?.id || '') === projectId);
            if (index < 0) return false;
            window.clearTimeout(projectsCloudSaveTimer);
            projectsCloudSaveTimer = null;
            deferredProjectsSnapshot = null;
            const nextProjects = projects.map((project, projectIndex) => (
                projectIndex === index ? mutation.project : project
            ));
            projectsCloudRevision = mutation.revision;
            applyProjectsSnapshot(nextProjects);
            restoreTrustedProjectEditAccess();
            updateProjectStorageNote('cloud');
            return true;
        };

        async function saveProjectCommentState(projectId, stepId, itemIndex, comment, iterationId = null) {
            if (
                isApplyingCloudProjects ||
                isCloudSaveInFlight ||
                projectsCloudSaveTimer !== null ||
                !hasVerifiedCloudProjectState ||
                !canEditProjectWorkspace() ||
                !window.dLegalCloudStore?.isEnabled() ||
                typeof window.dLegalCloudStore?.saveProjectComment !== 'function'
            ) {
                return {
                    ok: false,
                    reason: 'busy',
                    error: new Error('Dữ liệu đang được đồng bộ. Vui lòng thử lại sau giây lát.')
                };
            }

            const fingerprint = getProjectsFingerprint();
            deferredProjectsSnapshot = null;
            isCloudSaveInFlight = true;
            inFlightProjectsFingerprint = fingerprint;
            let saveResult;
            try {
                saveResult = await window.dLegalCloudStore.saveProjectComment(
                    projectId,
                    stepId,
                    itemIndex,
                    comment,
                    iterationId
                );
            } catch (error) {
                saveResult = { ok: false, reason: 'write-error', error };
            } finally {
                isCloudSaveInFlight = false;
                inFlightProjectsFingerprint = '';
            }

            if (!saveResult?.ok) {
                deferredProjectsSnapshot = null;
                return saveResult;
            }
            finalizeSuccessfulProjectWrite(saveResult, fingerprint);
            updateProjectStorageNote('cloud');
            if (getProjectsFingerprint() !== lastProjectsCloudFingerprint) queueCloudProjectsSave();
            return saveResult;
        }

        function stopProjectSubscription() {
            if (typeof projectSubscriptionUnsubscribe === 'function') projectSubscriptionUnsubscribe();
            projectSubscriptionUnsubscribe = null;
            window.dLegalCloudStore?.stopProjectsSubscription?.();
        }

        function stopProjectPolicySubscription() {
            if (typeof projectPolicyUnsubscribe === 'function') projectPolicyUnsubscribe();
            projectPolicyUnsubscribe = null;
        }

        function applyProjectsSnapshot(projectList) {
            isApplyingCloudProjects = true;
            projects = normalizeProjectData(projectList);
            lastProjectsCloudFingerprint = getProjectsFingerprint();
            if (!projects.some(project => project.id === currentActiveProjectId)) {
                currentActiveProjectId = null;
            }
            isApplyingCloudProjects = false;
            if (typeof window.DLegalWorkItemCache?.saveProjects === 'function') {
                window.DLegalWorkItemCache.saveProjects(projects);
            }
            const activeProjectIds = projects
                .filter(project => !window.dLegalCloudStore?.isProjectArchivedRecord?.(project))
                .map(project => String(project?.id || '').trim())
                .filter(Boolean);
            window.dispatchEvent(new CustomEvent('dlegal:projects-updated', {
                detail: { projectIds: activeProjectIds }
            }));
        }

        function clearRenderedProjectWorkspace() {
            const detailView = document.getElementById('trackerProjectDetailView');
            if (detailView) {
                detailView.classList.remove('active');
                detailView.hidden = true;
                detailView.innerHTML = '';
            }
            ['globalSearchResults', 'notificationPanel'].forEach(id => {
                const element = document.getElementById(id);
                if (!element) return;
                element.hidden = true;
                element.innerHTML = '';
            });
            if (typeof renderTracker === 'function') renderTracker();
            if (currentTab !== 'tracker' && typeof switchTab === 'function') switchTab('tracker');
        }

        function renderAuthorizedProjectWorkspace() {
            if (currentTab !== 'tracker' || typeof renderTracker !== 'function') return;
            const uiState = window.DLegalUiState?.readUiState?.();
            if (uiState?.project && typeof restoreTrackerStateFromUrl === 'function') {
                restoreTrackerStateFromUrl(uiState);
                return;
            }
            const detailView = document.getElementById('trackerProjectDetailView');
            if (detailView?.classList.contains('active') && currentActiveProjectId) {
                selectProject(currentActiveProjectId);
            } else {
                showProjectDashboard({ syncHistory: false });
            }
        }
        window.renderAuthorizedProjectWorkspace = renderAuthorizedProjectWorkspace;

        function withProjectAuthDeadline(promise, timeoutMs = 12 * 1000) {
            let timeoutId;
            const deadline = new Promise((_resolve, reject) => {
                timeoutId = window.setTimeout(() => {
                    const error = new Error('Xác minh phiên đăng nhập phản hồi quá lâu.');
                    error.code = 'api/deadline-exceeded';
                    reject(error);
                }, timeoutMs);
            });
            return Promise.race([Promise.resolve(promise), deadline])
                .finally(() => window.clearTimeout(timeoutId));
        }

        async function getFreshProjectAccessProfile(user) {
            // bootstrapSession đã làm mới token khi claims thực sự thay đổi. Ở lần
            // tải thông thường, dùng lại token còn hạn; getAccessProfile sẽ tự
            // refresh đúng một lần nếu emailVerified và claims chưa đồng bộ.
            window.DLegalAuthClient?.consumeRecentBootstrap?.(user.uid);
            return withProjectAuthDeadline(
                window.dLegalCloudStore.getAccessProfile(user, false)
            );
        }

        async function applyProjectAuthUser(user) {
            const generation = ++projectSessionGeneration;
            currentProjectAuthUser = user || null;
            window.clearTimeout(projectsCloudSaveTimer);
            projectsCloudSaveTimer = null;
            projectsCloudSavePromise = null;
            stopProjectSubscription();
            stopProjectPolicySubscription();
            hasVerifiedCloudProjectState = false;
            projectsCloudRevision = 0;
            isCloudSaveInFlight = false;
            inFlightProjectsFingerprint = '';
            deferredProjectsSnapshot = null;
            lastProjectsCloudFingerprint = '';

            if (!user) {
                clearLegacyProjectCaches();
                projects = [];
                currentActiveProjectId = null;
                updateProjectAccessState({
                    phase: 'signed-out', canRead: false, canEdit: false,
                    canAdmin: false, canCreateProject: false, permissions: [], policyRevision: 0, role: '',
                    user: null, stale: false, error: ''
                });
                clearRenderedProjectWorkspace();
                redirectToLogin('auth-required');
                return false;
            }

            updateProjectAccessState({
                phase: 'loading', canRead: false, canEdit: false,
                user: { email: user.email || '', displayName: user.displayName || '' },
                stale: false, error: ''
            });

            let profile;
            try {
                profile = await getFreshProjectAccessProfile(user);
            } catch (error) {
                if (generation !== projectSessionGeneration) return false;
                updateProjectAccessState({
                    phase: 'error', canRead: false, canEdit: false,
                    error: error?.message || 'Không thể kiểm tra quyền tài khoản.'
                });
                if (window.DLegalAuthClient?.isFatalSessionError?.(error)) {
                    await window.dLegalCloudStore?.signOut?.().catch(() => {});
                    redirectToLogin('access-check-failed');
                }
                return false;
            }

            if (generation !== projectSessionGeneration) return false;
            if (!profile.canRead) {
                clearLegacyProjectCaches();
                projects = [];
                currentActiveProjectId = null;
                updateProjectAccessState({
                    phase: 'forbidden', canRead: false, canEdit: false,
                    canAdmin: false, canCreateProject: false,
                    permissions: [], policyRevision: 0, role: profile.role || '',
                    user: profile.user, stale: false,
                    error: profile.reason === 'mfa-required'
                        ? 'Tài khoản quản trị cần đăng nhập lại để tiếp tục.'
                        : 'Tài khoản này chưa được cấp quyền xem dữ liệu dự án.'
                });
                clearRenderedProjectWorkspace();
                await window.dLegalCloudStore?.signOut?.().catch(() => {});
                redirectToLogin(profile.reason === 'mfa-required' ? 'mfa-required' : 'access-denied');
                return false;
            }

            projectAccessState = {
                ...projectAccessState,
                canRead: true,
                canEdit: profile.canEdit,
                canAdmin: profile.canAdmin,
                canCreateProject: profile.permissions?.includes('project.create') || profile.role === 'owner',
                permissions: [...(profile.permissions || [])],
                projectAccess: [...(profile.projectAccess || [])],
                policyRevision: Number(profile.policyRevision || 0),
                role: profile.role,
                user: profile.user
            };
            const initialPolicyFingerprint = JSON.stringify([...(profile.permissions || [])].sort());
            const policyUnsubscribe = await window.dLegalCloudStore.subscribeAccessPolicy?.(
                profile.role,
                policy => {
                    if (generation !== projectSessionGeneration) return;
                    const nextFingerprint = JSON.stringify([...(policy?.permissions || [])].sort());
                    if (
                        Number(policy?.revision || 0) !== Number(profile.policyRevision || 0) ||
                        nextFingerprint !== initialPolicyFingerprint
                    ) {
                        window.location.reload();
                    }
                },
                error => console.warn('Không thể theo dõi thay đổi quyền vai trò.', error)
            ) || null;
            if (generation !== projectSessionGeneration) {
                if (typeof policyUnsubscribe === 'function') policyUnsubscribe();
                return false;
            }
            projectPolicyUnsubscribe = policyUnsubscribe;
            document.documentElement.classList.remove('dlegal-auth-pending');
            const remoteState = await window.dLegalCloudStore.loadProjects();
            if (generation !== projectSessionGeneration) return false;

            if (!remoteState?.ok) {
                projects = [];
                currentActiveProjectId = null;
                updateProjectAccessState({
                    phase: 'error', canRead: false, canEdit: false,
                    user: profile.user, stale: false,
                    error: window.dLegalCloudStore.getLastError() || 'Không thể tải dữ liệu dự án từ Firestore.'
                });
                clearRenderedProjectWorkspace();
                return false;
            }

            hasVerifiedCloudProjectState = true;
            projectsCloudRevision = Number.isInteger(remoteState.revision) ? remoteState.revision : 0;
            applyProjectsSnapshot(remoteState.projects);
            updateProjectAccessState({
                phase: 'ready', canRead: true, canEdit: profile.canEdit,
                canAdmin: profile.canAdmin, role: profile.role,
                canCreateProject: profile.permissions?.includes('project.create') || profile.role === 'owner',
                permissions: [...(profile.permissions || [])],
                projectAccess: [...(profile.projectAccess || [])],
                policyRevision: Number(profile.policyRevision || 0),
                user: profile.user, stale: false, error: ''
            });
            renderAuthorizedProjectWorkspace();

            const sessionUnsubscribe = await window.dLegalCloudStore.subscribeProjects((remoteProjectsSnapshot, metadata = {}) => {
                if (generation !== projectSessionGeneration) return;
                const normalizedProjects = normalizeProjectData(remoteProjectsSnapshot);
                const remoteFingerprint = getProjectsFingerprint(normalizedProjects);
                if (remoteFingerprint === lastProjectsCloudFingerprint) return;
                const previousProjects = projects;
                const previousListStructureFingerprint = getProjectListStructureFingerprint(previousProjects);
                const previousActiveProjectFingerprint = getProjectFingerprintById(
                    previousProjects,
                    currentActiveProjectId
                );
                const remoteRevision = Number.isInteger(metadata.revision) ? metadata.revision : 0;
                const localFingerprint = getProjectsFingerprint();
                const hasLocalChanges = localFingerprint !== lastProjectsCloudFingerprint;
                if (isCloudSaveInFlight) {
                    deferredProjectsSnapshot = {
                        projects: normalizedProjects,
                        revision: remoteRevision
                    };
                    if (remoteFingerprint === inFlightProjectsFingerprint) {
                        projectsCloudRevision = Math.max(projectsCloudRevision, remoteRevision);
                    }
                    return;
                }
                if (hasLocalChanges) {
                    if (remoteRevision > projectsCloudRevision) {
                        updateProjectAccessState({
                            phase: 'ready',
                            canEdit: false,
                            stale: true,
                            error: 'Có thay đổi mới từ thiết bị khác trong khi bạn đang chỉnh sửa. Hãy tải lại để tránh ghi đè dữ liệu.'
                        });
                    }
                    return;
                }
                projectsCloudRevision = remoteRevision;
                const projectListStructureChanged = previousListStructureFingerprint !==
                    getProjectListStructureFingerprint(normalizedProjects);
                const activeProjectChanged = previousActiveProjectFingerprint !==
                    getProjectFingerprintById(normalizedProjects, currentActiveProjectId);
                applyProjectsSnapshot(normalizedProjects);
                const detailView = document.getElementById('trackerProjectDetailView');
                const isProjectDetailOpen = detailView?.classList.contains('active') === true;
                if (!isProjectDetailOpen || projectListStructureChanged || activeProjectChanged) {
                    renderAuthorizedProjectWorkspace();
                } else if (typeof renderTrackerProjectsSubNav === 'function') {
                    renderTrackerProjectsSubNav();
                }
            }, error => {
                if (generation !== projectSessionGeneration) return;
                updateProjectAccessState({
                    phase: 'ready', canEdit: false, stale: true,
                    error: error?.message || 'Kết nối đồng bộ thời gian thực bị gián đoạn.'
                });
            });
            if (generation !== projectSessionGeneration) {
                if (typeof sessionUnsubscribe === 'function') sessionUnsubscribe();
                stopProjectPolicySubscription();
                return false;
            }
            projectSubscriptionUnsubscribe = sessionUnsubscribe;
            return true;
        }

        function initProjectCloudSync() {
            if (projectAuthUnsubscribe) return Promise.resolve(canAccessProjectWorkspace());
            if (!window.dLegalCloudStore?.isEnabled()) {
                updateProjectAccessState({
                    phase: 'error', canRead: false, canEdit: false,
                    error: 'Firebase chưa sẵn sàng.'
                });
                return Promise.resolve(false);
            }

            updateProjectAccessState({ phase: 'checking-auth', error: '' });
            return new Promise(resolve => {
                let isWaitingForInitialAuthState = true;
                const initialStateTimeoutId = window.setTimeout(() => {
                    if (!isWaitingForInitialAuthState) return;
                    isWaitingForInitialAuthState = false;
                    // Vô hiệu hóa mọi kết quả kiểm tra quyền còn đang chờ. Nếu không,
                    // một phản hồi về muộn có thể mở lại giao diện sau khi listener
                    // Auth đã bị hủy và không còn theo dõi đăng xuất/thu hồi phiên.
                    projectSessionGeneration += 1;
                    const unsubscribe = projectAuthUnsubscribe;
                    projectAuthUnsubscribe = null;
                    if (typeof unsubscribe === 'function') unsubscribe();
                    updateProjectAccessState({
                        phase: 'error', canRead: false, canEdit: false,
                        error: 'Khôi phục phiên đăng nhập phản hồi quá lâu. Vui lòng thử lại.'
                    });
                    resolve(false);
                }, 12 * 1000);
                projectAuthUnsubscribe = window.dLegalCloudStore.subscribeAuthState(user => {
                    const isInitialAuthState = isWaitingForInitialAuthState;
                    if (isInitialAuthState) {
                        isWaitingForInitialAuthState = false;
                        window.clearTimeout(initialStateTimeoutId);
                    }
                    applyProjectAuthUser(user).finally(() => {
                        if (isInitialAuthState) {
                            resolve(canAccessProjectWorkspace());
                        }
                    });
                }, error => {
                    updateProjectAccessState({
                        phase: 'error', canRead: false, canEdit: false,
                        error: error?.message || 'Không thể khôi phục phiên đăng nhập.'
                    });
                    if (isWaitingForInitialAuthState) {
                        isWaitingForInitialAuthState = false;
                        window.clearTimeout(initialStateTimeoutId);
                        resolve(false);
                    }
                });
            });
        }

        async function retryProjectCloudSync() {
            if (!projectAuthUnsubscribe) {
                return initProjectCloudSync();
            }
            if (!currentProjectAuthUser) {
                const unsubscribe = projectAuthUnsubscribe;
                projectAuthUnsubscribe = null;
                if (typeof unsubscribe === 'function') unsubscribe();
                return initProjectCloudSync();
            }
            return applyProjectAuthUser(currentProjectAuthUser);
        }

        window.dLegalProjectSync = {
            retry: retryProjectCloudSync,
            saveComment: saveProjectCommentState,
            getState: () => ({ ...projectAccessState })
        };

        clearLegacyProjectCaches();

        // Initialize Theme Settings
        let currentTheme = localStorage.getItem('theme') || 'light';
        document.documentElement.setAttribute('data-theme', currentTheme);
        updateThemeUI();

        document.getElementById('themeBtn')?.addEventListener('click', () => {
            currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
            document.documentElement.setAttribute('data-theme', currentTheme);
            localStorage.setItem('theme', currentTheme);
            updateThemeUI();
        });

        function updateThemeUI() {
            const themeIcon = document.getElementById('themeIcon');
            const themeText = document.getElementById('themeText');
            if (!themeIcon) return;
            if (currentTheme === 'dark') {
                themeIcon.className = 'fa-solid fa-sun';
                if (themeText) themeText.innerText = 'Chế độ Sáng';
            } else {
                themeIcon.className = 'fa-solid fa-moon';
                if (themeText) themeText.innerText = 'Chế độ Tối';
            }
        }

        // Tab Switching Handler
        function switchTab(tabId, options = {}) {
            currentTab = window.DLegalUiState?.normalizeMainTab?.(tabId) || 'tracker';
            tabId = currentTab;
            if (tabId !== 'tracker'
                && typeof window.confirmProjectScheduleDraftNavigation === 'function'
                && !window.confirmProjectScheduleDraftNavigation()) {
                return false;
            }
            const syncHistory = options.syncHistory !== false;
            if (syncHistory) window.DLegalUiState?.pushUiState?.({ tab: currentTab });

            document.querySelectorAll('[data-main-tab]').forEach(button => {
                button.classList.toggle('active', button.dataset.mainTab === tabId);
            });

            document.getElementById('tabTracker')?.classList.remove('active-content');
            document.getElementById('tabRoadmap')?.classList.remove('active-content');
            document.getElementById('tabLibrary')?.classList.remove('active-content');
            document.getElementById('tabInternal')?.classList.remove('active-content');

            if (tabId !== 'tracker') {
                if (typeof window.stopProjectWorkItemsSubscription === 'function') {
                    window.stopProjectWorkItemsSubscription();
                }
                if (typeof window.stopProjectWorkItemScheduleSubscription === 'function') {
                    window.stopProjectWorkItemScheduleSubscription();
                }
            }

            if (tabId === 'tracker') {
                document.getElementById('tabTracker').classList.add('active-content');
                showProjectDashboard(options);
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
            }

            if (typeof updateTrackerOverviewModeUI === 'function') {
                updateTrackerOverviewModeUI();
            }
        }

        window.switchTab = switchTab;
        window.addEventListener('popstate', () => {
            const nextState = window.DLegalUiState?.readUiState?.();
            if (nextState?.tab && nextState.tab !== currentTab) {
                if (switchTab(nextState.tab, { syncHistory: false }) === false) {
                    window.history.forward?.();
                    return;
                }
                if (nextState.tab === 'tracker' && typeof restoreTrackerStateFromUrl === 'function') {
                    restoreTrackerStateFromUrl(nextState);
                }
            } else if (currentTab === 'tracker' && typeof restoreTrackerStateFromUrl === 'function') {
                if (typeof window.confirmProjectScheduleDraftNavigation === 'function'
                    && !window.confirmProjectScheduleDraftNavigation()) {
                    window.history.forward?.();
                    return;
                }
                restoreTrackerStateFromUrl(nextState);
            }
        });
        document.addEventListener('dlegal:locale-change', () => {
            if (currentTab === 'tracker') {
                const detailView = document.getElementById('trackerProjectDetailView');
                if (detailView?.classList.contains('active') && currentActiveProjectId) {
                    selectProject(currentActiveProjectId, { stepId: currentActiveStepId, syncHistory: false });
                } else {
                    showProjectDashboard({ syncHistory: false });
                }
            } else if (currentTab === 'roadmap') {
                runSimulation();
                if (currentActiveStepId) selectStep(currentActiveStepId);
            } else if (currentTab === 'library') {
                renderLibrary();
            } else if (currentTab === 'internal') {
                renderInternalData();
            }
        });
        const autoTabParam = initialUiState.tab;
        if (autoTabParam && autoTabParam !== 'tracker') {
            window.addEventListener('load', () => {
                window.setTimeout(() => {
                    switchTab(autoTabParam, { syncHistory: false });
                    if (autoTabParam === 'internal' && typeof switchInternalDataView === 'function') {
                        switchInternalDataView('directory');
                    }
                }, 500);
            });
        }

        // Helper to calculate project warning/overdue status
        function saveProjectsState() {
            if (!canWriteProjectAggregate()) return;
            queueCloudProjectsSave();
        }
