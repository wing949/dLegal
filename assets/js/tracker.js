function renderTracker() {
            const tableBody = document.getElementById('projectsTableBody');
            tableBody.innerHTML = '';

            let countAll = 0, countOnTrack = 0, countWarning = 0, countOverdue = 0;

            projects.forEach(proj => {
                const status = calculateProjectStatus(proj);
                countAll++;
                if (status === 'on-track') countOnTrack++;
                else if (status === 'warning') countWarning++;
                else if (status === 'overdue') countOverdue++;

                // Apply quick project filters
                if (currentProjFilter !== 'all' && currentProjFilter !== status) {
                    return;
                }

                const tr = document.createElement('tr');
                tr.className = proj.id === currentActiveProjectId ? 'active-row' : '';
                tr.onclick = () => selectProject(proj.id);

                const statusLabel = status === 'overdue' ? 'Trễ hẹn' : status === 'warning' ? 'Cảnh báo' : 'Đúng hạn';
                const statusColor = status === 'overdue' ? 'red' : status === 'warning' ? 'yellow' : 'green';

                const locText = proj.location === 'kcn' ? 'Trong KCN' : 'Ngoài KCN';
                const scaleText = proj.scale === 'nhom-a' ? 'Nhóm A' : proj.scale === 'nhom-b' ? 'Nhóm B' : 'Nhóm C';

                const progressPercent = Math.round((proj.completedSteps.length / 9) * 100);

                const activeStepTitle = STEPS_DATA.find(s => s.id === proj.activeStep)?.title || `Bước ${proj.activeStep}`;
                const deadlineText = proj.deadlines[proj.activeStep] || 'Chưa đặt';

                tr.innerHTML = `
                    <td><strong>${proj.name}</strong></td>
                    <td>${locText}</td>
                    <td>${scaleText}</td>
                    <td class="text-truncate-2" title="${activeStepTitle}">Bước ${proj.activeStep}: ${activeStepTitle}</td>
                    <td>${deadlineText}</td>
                    <td>
                        <div style="display:flex; align-items:center; gap:8px;">
                            <span style="font-size: var(--font-size-sm); font-weight:600; min-width:28px;">${progressPercent}%</span>
                            <div class="progress-bar-container" style="flex:1; height:6px;">
                                <div class="progress-bar-fill" style="width:${progressPercent}%;"></div>
                            </div>
                        </div>
                    </td>
                    <td><span class="status-badge ${statusColor}">${statusLabel}</span></td>
                `;

                tableBody.appendChild(tr);
            });

            // Update stats cards values
            document.getElementById('statTotal').innerText = countAll;
            document.getElementById('statOnTrack').innerText = countOnTrack;
            document.getElementById('statWarning').innerText = countWarning;
            document.getElementById('statOverdue').innerText = countOverdue;

            // Cập nhật trạng thái active khi render lại tracker
            const activeCardId = currentProjFilter === 'all' ? 'statTotal' :
                                 currentProjFilter === 'on-track' ? 'statOnTrack' :
                                 currentProjFilter === 'warning' ? 'statWarning' : 'statOverdue';

            // Đảm bảo xóa class cũ trước khi gán
            document.querySelectorAll('.stat-card').forEach(card => card.classList.remove('active-filter'));
            document.getElementById(activeCardId)?.closest('.stat-card')?.classList.add('active-filter');

            renderProjectHealthCards();
            renderPriorityActionCenter();
        }

        function getStatusLabel(status) {
            if (status === 'overdue') return 'Rủi ro cao';
            if (status === 'warning') return 'Cần theo dõi';
            return 'Ổn định';
        }

        function getStatusBadgeClass(status) {
            if (status === 'overdue') return 'red';
            if (status === 'warning') return 'yellow';
            return 'green';
        }

        function getDaysToDeadline(project) {
            const deadlineStr = project.deadlines?.[project.activeStep];
            if (!deadlineStr) return null;
            const today = new Date('2026-07-01');
            const deadline = new Date(deadlineStr);
            return Math.ceil((deadline.getTime() - today.getTime()) / (1000 * 3600 * 24));
        }

        function renderProjectHealthCards() {
            const grid = document.getElementById('projectHealthGrid');
            if (!grid) return;

            const filteredProjects = projects.filter(p => currentProjFilter === 'all' || calculateProjectStatus(p) === currentProjFilter);
            grid.innerHTML = filteredProjects.map(proj => {
                const status = calculateProjectStatus(proj);
                const progress = Math.round((proj.completedSteps.length / 9) * 100);
                const days = getDaysToDeadline(proj);
                const schedule = days == null ? 'Chưa đặt' : days < 0 ? `${Math.abs(days)} ngày trễ` : days === 0 ? 'Hôm nay' : `${days} ngày`;
                const risk = status === 'overdue' ? 'Cao' : status === 'warning' ? 'Trung bình' : 'Thấp';
                const badge = getStatusLabel(status);
                return `
                    <article class="project-health-card ${status}" onclick="selectProject(${proj.id})">
                        <div class="project-health-head">
                            <div>
                                <div class="project-health-title">${escapeHtml(proj.name)}</div>
                                <div class="project-health-id">Mã: DA-${String(proj.id).padStart(4, '0')}</div>
                            </div>
                            <span class="status-badge ${getStatusBadgeClass(status)}">${badge}</span>
                        </div>
                        <div class="project-health-metrics">
                            <div class="project-health-metric"><span>Tiến độ</span><strong>${progress}%</strong></div>
                            <div class="project-health-metric"><span>Hạn bước</span><strong>${schedule}</strong></div>
                            <div class="project-health-metric"><span>Rủi ro</span><strong>${risk}</strong></div>
                        </div>
                    </article>
                `;
            }).join('');
        }

        function renderPriorityActionCenter() {
            const body = document.getElementById('priorityActionBody');
            if (!body) return;

            const rows = projects
                .map(proj => {
                    const status = calculateProjectStatus(proj);
                    const activeStep = STEPS_DATA.find(s => s.id === proj.activeStep);
                    const context = {
                        location: proj.location,
                        scale: proj.scale,
                        wastewater: proj.wastewater || (proj.location === 'kcn' ? 'kcn-system' : 'direct'),
                        air: proj.air || 'small'
                    };
                    const firstTask = activeStep ? collectVisibleLegalTasks(activeStep, context)[0] : null;
                    const days = getDaysToDeadline(proj);
                    return { proj, status, activeStep, firstTask, days };
                })
                .filter(row => row.status !== 'on-track' || row.days <= 14)
                .sort((a, b) => (a.days ?? 999) - (b.days ?? 999))
                .slice(0, 6);

            document.getElementById('prioritySummary').innerText = `${rows.length} đầu việc cần chú ý`;

            // Cập nhật header của table động theo góc nhìn
            const tableEl = document.querySelector('.priority-table');
            if (tableEl) {
                const thead = tableEl.querySelector('thead');
                if (thead) {
                    thead.innerHTML = `
                        <tr>
                            <th style="width: 120px;">Tình trạng</th>
                            <th style="width: 300px;">Dự án</th>
                            <th>Việc cần xử lý</th>
                            <th style="width: 120px;">Hạn xử lý</th>
                            ${isManagerView ? '' : '<th style="width: 320px;">Căn cứ pháp lý</th>'}
                        </tr>
                    `;
                }
            }

            body.innerHTML = rows.map(row => {
                const urgency = row.status === 'overdue' ? 'Khẩn cấp' : row.status === 'warning' ? 'Cảnh báo' : 'Thông tin';
                const sla = row.days == null ? 'Chưa đặt' : row.days < 0 ? `${Math.abs(row.days)} ngày trễ` : `${row.days} ngày`;
                const basis = row.firstTask?.basis || '';
                const taskText = row.activeStep ? `${row.activeStep.title}: ${row.firstTask?.task || 'Rà soát hồ sơ bước hiện tại'}` : 'Rà soát hồ sơ';
                return `
                    <tr onclick="selectProject(${row.proj.id})">
                        <td><span class="status-badge ${getStatusBadgeClass(row.status)}">${urgency}</span></td>
                        <td><strong>${escapeHtml(row.proj.name)}</strong></td>
                        <td>${renderTaskCell(taskText, basis)}</td>
                        <td><strong style="color: ${row.days < 0 ? 'var(--accent-red)' : 'var(--text-primary)'}">${escapeHtml(sla)}</strong></td>
                        ${isManagerView ? '' : `<td>${renderBasisCell(basis)}</td>`}
                    </tr>
                `;
            }).join('');
        }

        function filterProjects(filterType) {
            currentProjFilter = filterType;

            // Cập nhật trạng thái active cho các thẻ stat-card ở panel chính
            const cards = document.querySelectorAll('.stat-card');
            cards.forEach(card => card.classList.remove('active-filter'));

            if (filterType === 'all') {
                document.getElementById('statTotal')?.closest('.stat-card')?.classList.add('active-filter');
            } else if (filterType === 'on-track') {
                document.getElementById('statOnTrack')?.closest('.stat-card')?.classList.add('active-filter');
            } else if (filterType === 'warning') {
                document.getElementById('statWarning')?.closest('.stat-card')?.classList.add('active-filter');
            } else if (filterType === 'overdue') {
                document.getElementById('statOverdue')?.closest('.stat-card')?.classList.add('active-filter');
            }

            renderTracker();
        }

        function renderTaskCell(task, basis, isBold = false) {
            const text = isBold ? `<strong>${escapeHtml(task)}</strong>` : escapeHtml(task);
            if (!basis) return text;
            const doc = findDocForBasis(basis);
            const modalAction = doc ? `onclick="event.stopPropagation(); openDocModal(${doc.stt});"` : '';
            const iconHtml = `<span class="basis-info-badge" ${modalAction} title="Căn cứ pháp lý: ${escapeHtml(basis)}"><i class="fa-solid fa-circle-info" style="font-size: var(--font-size-sm);"></i></span>`;
            return `${text}${isManagerView ? iconHtml : ''}`;
        }

        function toggleViewMode() {
            isManagerView = !isManagerView;

            // Update button UI
            const btnIcon = document.getElementById('viewModeIcon');
            const btnText = document.getElementById('viewModeText');
            if (btnIcon && btnText) {
                if (isManagerView) {
                    btnIcon.className = 'fa-solid fa-user-tie';
                    btnText.innerText = 'Góc nhìn: Quản lý';
                } else {
                    btnIcon.className = 'fa-solid fa-gavel';
                    btnText.innerText = 'Góc nhìn: Chi tiết';
                }
            }

            // Re-render
            renderTracker();
            renderPriorityActionCenter();
            renderRoadmapWorkMatrix();
            if (currentActiveProjectId) {
                selectProject(currentActiveProjectId);
            }
            if (currentActiveStepId) {
                selectStep(currentActiveStepId);
            }
        }

        function escapeHtml(value) {
            return String(value ?? '')
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#039;');
        }

        function escapeJsString(value) {
            return String(value ?? '')
                .replace(/\\/g, '\\\\')
                .replace(/'/g, "\\'")
                .replace(/\r/g, '\\r')
                .replace(/\n/g, '\\n');
        }

        function getSimulationContext() {
            return {
                location: document.getElementById('simLocation')?.value || 'all',
                scale: document.getElementById('simScale')?.value || 'nhom-b',
                wastewater: document.getElementById('simWastewater')?.value || 'all',
                air: document.getElementById('simAir')?.value || 'small'
            };
        }

        function shouldShowLegalItem(text, stepId, context) {
            const lower = String(text || '').toLowerCase();
            if (context.location === 'kcn' && lower.includes('ngoài kcn')) return false;
            if (context.location === 'non-kcn' && lower.includes('trong kcn')) return false;
            if (stepId === 2 && context.location === 'kcn') {
                if (lower.includes('lập quy hoạch chi tiết') || lower.includes('nhiệm vụ quy hoạch')) return false;
            }
            if (stepId === 9 && context.location === 'kcn' && context.wastewater === 'kcn-system') {
                if (lower.includes('ngoài kcn') || lower.includes('quan trắc nước thải định kỳ')) return false;
            }
            return true;
        }

        function collectVisibleLegalTasks(step, context = getSimulationContext()) {
            const rows = [];
            if (!step || !step.items) return rows;
            let mainIndex = 0;

            step.items.forEach((item, itemIdx) => {
                if (!shouldShowLegalItem(item.text, step.id, context)) return;
                mainIndex += 1;
                const itemId = `step-${step.id}-item-${itemIdx}`;
                const visibleChildren = (item.children || [])
                    .filter(child => shouldShowLegalItem(child.text, step.id, context));

                rows.push({
                    id: itemId,
                    parentId: '',
                    stepId: step.id,
                    stepTitle: step.title,
                    level: 1,
                    mainIndex,
                    task: item.text,
                    basis: item.law_basis || '',
                    hasChildren: visibleChildren.length > 0
                });

                visibleChildren.forEach((child, childIdx) => {
                    const childId = `${itemId}-child-${childIdx}`;
                    const visibleGrandChildren = (child.children || [])
                        .filter(grandChild => shouldShowLegalItem(grandChild.text, step.id, context));

                    rows.push({
                        id: childId,
                        parentId: itemId,
                        stepId: step.id,
                        stepTitle: step.title,
                        level: 2,
                        mainIndex: '',
                        task: child.text,
                        basis: child.law_basis || item.law_basis || '',
                        hasChildren: false,
                        subItems: visibleGrandChildren.map(grandChild => ({
                            task: grandChild.text,
                            basis: grandChild.law_basis || child.law_basis || item.law_basis || ''
                        }))
                    });
                });
            });
            return rows;
        }

        function findDocForBasis(basis) {
            const basisText = String(basis || '').toLowerCase();
            if (!basisText) return null;
            return LEGAL_DOCS.find(doc => {
                const fullId = doc.id.toLowerCase();
                const prefix = doc.id.split('/')[0].toLowerCase();
                return basisText.includes(fullId) || basisText.includes(prefix);
            }) || null;
        }

        function renderBasisCell(basis) {
            if (!basis) return '<span style="color:var(--text-muted)">Chưa gắn căn cứ riêng</span>';
            return `
                <span class="law-basis-cell">${escapeHtml(basis)}</span>
                <button type="button" class="basis-popup-btn" onclick="event.stopPropagation(); openBasisPopup('${encodeURIComponent(basis)}')" title="Xem đầy đủ căn cứ pháp lý">
                    <i class="fa-solid fa-circle-info"></i>
                </button>
            `;
        }

        function renderRoadmapWorkMatrixLegacy() {
            const holder = document.getElementById('roadmapWorkMatrix');
            if (!holder) return;

            const context = getSimulationContext();
            let totalTasks = 0;
            const groupColspan = isManagerView ? 1 : 2;

            const tableBodyParts = STEPS_DATA.map(step => {
                const stepRows = collectVisibleLegalTasks(step, context);
                if (stepRows.length === 0) return '';

                totalTasks += stepRows.length;

                const groupHeader = `
                    <tr class="matrix-group-row" onclick="selectStep(${step.id})">
                        <td colspan="${groupColspan}">
                            <div style="display: flex; align-items: center; justify-content: space-between;">
                                <span>
                                    <i class="fa-solid fa-folder-open" style="margin-right: 8px; color: var(--accent-blue);"></i>
                                    Giai đoạn 0${step.id}: ${escapeHtml(step.title)}
                                </span>
                                <span class="matrix-step-chip" style="font-size: var(--font-size-xs); padding: 2px 8px;">
                                    ${stepRows.length} đầu việc
                                </span>
                            </div>
                        </td>
                    </tr>
                `;

                const rowsHtml = stepRows.map(row => {
                    let indentClass = 'matrix-task-level-1';
                    let icon = '';
                    if (row.level === 2) {
                        indentClass = 'matrix-task-level-2';
                        icon = '<i class="fa-solid fa-chevron-right" style="font-size: var(--font-size-xs); color: var(--accent-blue); margin-right: 8px; opacity: 0.8;"></i>';
                    } else if (row.level === 3) {
                        indentClass = 'matrix-task-level-3';
                        icon = '<i class="fa-solid fa-circle" style="font-size: 0.4rem; color: var(--text-muted); margin-right: 8px; vertical-align: middle; opacity: 0.6;"></i>';
                    }

                    return `
                        <tr class="matrix-data-row" onclick="selectStep(${row.stepId})">
                            <td class="${indentClass}">${icon}${renderTaskCell(row.task, row.basis)}</td>
                            ${isManagerView ? '' : `<td>${renderBasisCell(row.basis)}</td>`}
                        </tr>
                    `;
                }).join('');

                return groupHeader + rowsHtml;
            }).join('');

            holder.innerHTML = `
                <section class="legal-work-matrix">
                    <div class="legal-work-matrix-header">
                        <div>
                            <h4>Ma trận đầu việc và căn cứ pháp lý</h4>
                            <span>Tóm tắt danh mục ${totalTasks} đầu việc quy trình đầu tư công nghiệp</span>
                        </div>
                    </div>
                    <div class="legal-matrix-scroll">
                        <table class="legal-matrix-table">
                            <thead>
                                <tr>
                                    <th>Đầu việc pháp lý</th>
                                    ${isManagerView ? '' : '<th style="width: 320px;">Căn cứ pháp lý</th>'}
                                </tr>
                            </thead>
                            <tbody>
                                ${tableBodyParts || `<tr><td colspan="${groupColspan}" style="text-align:center; padding: 20px; color: var(--text-secondary);">Không có dữ liệu phù hợp với bộ lọc hiện tại.</td></tr>`}
                            </tbody>
                        </table>
                    </div>
                </section>
            `;
        }

        function renderRoadmapWorkMatrix() {
            const holder = document.getElementById('roadmapWorkMatrix');
            if (!holder) return;

            const context = getSimulationContext();
            let totalTasks = 0;

            const stepNodes = STEPS_DATA.map(step => {
                const stepRows = collectVisibleLegalTasks(step, context);
                if (stepRows.length === 0) return '';

                totalTasks += stepRows.length;

                const branchRows = stepRows
                    .filter(row => row.level <= 2)
                    .slice(0, 4);

                const branchHtml = branchRows.map(row => {
                    const basis = row.basis ? escapeHtml(row.basis) : 'Chưa gắn căn cứ riêng';
                    return `
                        <div class="mindmap-task">
                            <strong>${escapeHtml(row.task)}</strong>
                            <span><i class="fa-solid fa-scale-balanced"></i> ${basis}</span>
                        </div>
                    `;
                }).join('');

                const moreCount = stepRows.length - branchRows.length;

                return `
                    <article class="mindmap-step" onclick="selectStep(${step.id})" role="button" tabindex="0" onkeydown="if(event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectStep(${step.id}); }">
                        <div class="mindmap-step-head">
                            <span class="mindmap-step-index">${step.id}</span>
                            <div>
                                <div class="mindmap-step-title">${escapeHtml(step.title)}</div>
                                <div class="mindmap-step-count">${stepRows.length} đầu việc áp dụng</div>
                            </div>
                        </div>
                        <div class="mindmap-task-list">
                            ${branchHtml || '<div class="mindmap-task"><strong>Không có đầu việc phù hợp bộ lọc</strong></div>'}
                            ${moreCount > 0 ? `<div class="mindmap-more">+ ${moreCount} đầu việc khác, bấm để xem chi tiết</div>` : ''}
                        </div>
                    </article>
                `;
            }).join('');

            holder.innerHTML = `
                <section class="legal-work-matrix">
                    <div class="legal-work-matrix-header">
                        <div>
                            <h4>Mindmap đầu việc và căn cứ pháp lý</h4>
                            <span>Bản đồ hóa ${totalTasks} đầu việc theo giai đoạn. Bấm vào một nhánh để xem đầy đủ đầu việc và căn cứ áp dụng.</span>
                        </div>
                    </div>
                    <div class="roadmap-mindmap-scroll">
                        <div class="roadmap-mindmap">
                            <div class="mindmap-root">
                                <h5>Quy trình đầu tư xây dựng</h5>
                                <span>Luồng pháp lý chung: từ chuẩn bị đầu tư đến thi công, nghiệm thu và vận hành.</span>
                            </div>
                            <div class="mindmap-branches">
                                ${stepNodes || '<div class="mindmap-step"><div class="mindmap-step-title">Không có dữ liệu phù hợp với bộ lọc hiện tại.</div></div>'}
                            </div>
                        </div>
                    </div>
                </section>
            `;
        }

        function renderProjectLegalMatrix(project, status) {
            const context = {
                location: project.location,
                scale: project.scale,
                wastewater: project.wastewater || (project.location === 'kcn' ? 'kcn-system' : 'direct'),
                air: project.air || 'small'
            };

            const groupColspan = isManagerView ? 2 : 3;

            const tableBodyParts = STEPS_DATA.map(step => {
                const stepRows = collectVisibleLegalTasks(step, context);
                if (stepRows.length === 0) return '';

                const groupHeader = `
                    <tr class="matrix-group-row" onclick="selectStep(${step.id})">
                        <td colspan="${groupColspan}">
                            <div style="display: flex; align-items: center; justify-content: space-between;">
                                <span>
                                    <i class="fa-solid fa-folder-open" style="margin-right: 8px; color: var(--accent-blue);"></i>
                                    Giai đoạn 0${step.id}: ${escapeHtml(step.title)}
                                </span>
                                <span class="matrix-step-chip" style="font-size: var(--font-size-xs); padding: 2px 8px;">
                                    ${stepRows.length} đầu việc
                                </span>
                            </div>
                        </td>
                    </tr>
                `;

                const rowsHtml = stepRows.map(row => {
                    let state = 'waiting';
                    let label = 'Chưa tới';
                    if (project.completedSteps.includes(row.stepId) || row.stepId < project.activeStep) {
                        state = 'done';
                        label = 'Đã xong';
                    } else if (row.stepId === project.activeStep) {
                        state = 'current';
                        label = status === 'overdue' ? 'Đang trễ' : status === 'warning' ? 'Sắp hạn' : 'Đang xử lý';
                    }

                    let indentClass = 'matrix-task-level-1';
                    let icon = '';
                    if (row.level === 2) {
                        indentClass = 'matrix-task-level-2';
                        icon = '<i class="fa-solid fa-chevron-right" style="font-size: var(--font-size-xs); color: var(--accent-blue); margin-right: 8px; opacity: 0.8;"></i>';
                    } else if (row.level === 3) {
                        indentClass = 'matrix-task-level-3';
                        icon = '<i class="fa-solid fa-circle" style="font-size: 0.4rem; color: var(--text-muted); margin-right: 8px; vertical-align: middle; opacity: 0.6;"></i>';
                    }

                    return `
                        <tr class="matrix-data-row" onclick="selectStep(${row.stepId})">
                            <td class="${indentClass}">${icon}${renderTaskCell(row.task, row.basis)}</td>
                            <td><span class="matrix-status-chip ${state}">${label}</span></td>
                            ${isManagerView ? '' : `<td>${renderBasisCell(row.basis)}</td>`}
                        </tr>
                    `;
                }).join('');

                return groupHeader + rowsHtml;
            }).join('');

            return `
                <section class="legal-work-matrix">
                    <div class="legal-work-matrix-header">
                        <div>
                            <h4>Ma trận pháp lý của dự án</h4>
                            <span>Theo dõi chi tiết trạng thái và căn cứ pháp lý theo từng đầu việc cụ thể</span>
                        </div>
                    </div>
                    <div class="legal-matrix-scroll">
                        <table class="legal-matrix-table">
                            <thead>
                                <tr>
                                    <th>Đầu việc pháp lý</th>
                                    <th style="width: 110px;">Trạng thái</th>
                                    ${isManagerView ? '' : '<th style="width: 320px;">Căn cứ pháp lý</th>'}
                                </tr>
                            </thead>
                            <tbody>
                                ${tableBodyParts || `<tr><td colspan="${groupColspan}" style="text-align:center; padding: 20px; color: var(--text-secondary);">Không có dữ liệu đầu việc cho dự án.</td></tr>`}
                            </tbody>
                        </table>
                    </div>
                </section>
            `;
        }

        function renderFlowBoard(options = {}) {
            const {
                project = null,
                activeStepId = null,
                status = 'on-track',
                title = 'Sơ đồ khối quy trình pháp lý',
                compact = false
            } = options;

            const currentStep = activeStepId || project?.activeStep || currentActiveStepId || 1;
            const completed = new Set(project?.completedSteps || []);
            const isProjectProgress = Boolean(project);

            const nodes = STEPS_DATA.map(step => {
                let nodeState = isProjectProgress ? 'pending' : 'overview';
                let meta = isProjectProgress ? 'Chưa tới bước' : 'Bước quy trình';
                const stepIcons = ['seedling', 'map-location-dot', 'plug-circle-bolt', 'leaf', 'file-circle-check', 'drafting-compass', 'fire-extinguisher', 'helmet-safety', 'industry'];
                const stepIcon = stepIcons[step.id - 1] || 'route';

                if (isProjectProgress) {
                    if (completed.has(step.id) || step.id < currentStep) {
                        nodeState = 'done';
                        meta = 'Đã hoàn thành';
                    } else if (step.id === currentStep) {
                        nodeState = status === 'overdue' ? 'overdue' : status === 'warning' ? 'warning' : 'current';
                        meta = status === 'overdue' ? 'Đang trễ hạn' : status === 'warning' ? 'Sắp đến hạn' : 'Đang thực hiện';
                    }
                } else {
                    nodeState = activeStepId && step.id === currentStep ? 'viewing' : 'overview';
                    meta = activeStepId && step.id === currentStep ? 'Đang xem' : 'Bước quy trình';
                }

                const roadmapClickAttrs = isProjectProgress
                    ? ''
                    : `onclick="selectStep(${step.id})" role="button" tabindex="0" onkeydown="if(event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectStep(${step.id}); }"`;

                return `
                    <div class="flow-node ${nodeState}" data-step-id="${step.id}" title="${step.title}" ${roadmapClickAttrs}>
                        <div class="flow-node-header">
                            <span class="flow-node-badge">${step.id}</span>
                            <span class="flow-node-icon"><i class="fa-solid fa-${stepIcon}"></i></span>
                        </div>
                        <div class="flow-node-title">${step.title}</div>
                        <div class="flow-node-meta">${meta}</div>
                    </div>
                `;
            }).join('');

            return `
                <section class="flow-board ${compact ? 'compact' : ''}">
                    <div class="flow-board-title">
                        <h4>${title}</h4>
                        ${isProjectProgress ? `
                            <div class="flow-legend">
                                <span><i class="legend-dot done"></i> Xong</span>
                                <span><i class="legend-dot current"></i> Đang xử lý</span>
                                <span><i class="legend-dot warning"></i> Cảnh báo</span>
                                <span><i class="legend-dot overdue"></i> Trễ</span>
                            </div>
                        ` : `
                            <div class="flow-legend">
                                <span>Bấm vào từng khối để xem đầu việc và căn cứ pháp lý; sơ đồ này không thể hiện tiến độ dự án</span>
                            </div>
                        `}
                    </div>
                    <div class="flow-strip">${nodes}</div>
                </section>
            `;
        }

        function showProjectDashboard() {
            document.getElementById('trackerDashboardView')?.classList.remove('hidden');
            const detailView = document.getElementById('trackerProjectDetailView');
            if (detailView) {
                detailView.classList.remove('active');
                detailView.innerHTML = '';
            }
            renderTracker();
        }

        function getStepProgressForProject(project, stepId) {
            if (project.completedSteps.includes(stepId) || stepId < project.activeStep) return 100;
            if (stepId > project.activeStep) return 0;
            const context = {
                location: project.location,
                scale: project.scale,
                wastewater: project.wastewater || (project.location === 'kcn' ? 'kcn-system' : 'direct'),
                air: project.air || 'small'
            };
            const tasks = collectVisibleLegalTasks(STEPS_DATA.find(s => s.id === stepId), context);
            return tasks.length <= 1 ? 35 : 65;
        }

        function getStepPendingDocs(step, project) {
            const context = {
                location: project.location,
                scale: project.scale,
                wastewater: project.wastewater || (project.location === 'kcn' ? 'kcn-system' : 'direct'),
                air: project.air || 'small'
            };
            return collectVisibleLegalTasks(step, context).slice(0, 2);
        }

        function renderComplianceRoadmap(project, status) {
            return STEPS_DATA.map(step => {
                const isDone = project.completedSteps.includes(step.id) || step.id < project.activeStep;
                const isActive = step.id === project.activeStep && !isDone;
                const isOverdue = isActive && status === 'overdue';
                const progress = getStepProgressForProject(project, step.id);
                const deadline = project.deadlines?.[step.id] || '';
                const pendingDocs = isActive ? getStepPendingDocs(step, project) : [];
                const badgeClass = isDone ? 'green' : isOverdue ? 'red' : isActive ? 'yellow' : '';
                const badgeText = isDone ? 'Hoàn thành' : isOverdue ? 'Quá hạn' : isActive ? 'Đang xử lý' : 'Chờ thực hiện';
                const iconClass = isDone ? 'done' : isActive ? 'active' : '';
                const cardClass = isDone ? 'done' : isOverdue ? 'overdue' : isActive ? 'active' : '';
                const icon = isDone ? '<i class="fa-solid fa-check"></i>' : String(step.id).padStart(2, '0');

                return `
                    <article class="compliance-step-card ${cardClass}">
                        <div class="compliance-step-top">
                            <div class="compliance-step-icon ${iconClass}">${icon}</div>
                            <div>
                                <div class="compliance-step-title">${step.id}. ${escapeHtml(step.title)}</div>
                                <div class="compliance-step-subtitle">${escapeHtml(step.items[0]?.text || 'Rà soát hồ sơ pháp lý tương ứng')}</div>
                            </div>
                            <div>
                                <span class="status-badge ${badgeClass}">${badgeText}</span>
                                ${isActive ? `<div class="compliance-step-progress">${progress}%</div>` : ''}
                            </div>
                        </div>
                        ${isActive ? `
                            <div class="progress-bar-container" style="height:6px; margin-top:12px;">
                                <div class="progress-bar-fill" style="width:${progress}%;"></div>
                            </div>
                        ` : ''}
                        <div class="compliance-meta-grid">
                            <div class="compliance-meta-item"><span>Trạng thái hồ sơ</span><strong>${isDone ? 'Đã hoàn tất' : isActive ? 'Đang rà soát' : 'Chưa tới'}</strong></div>
                            <div class="compliance-meta-item"><span>${isDone ? 'Ngày nộp' : 'Cập nhật gần nhất'}</span><strong>${escapeHtml(deadline || 'Chưa đặt')}</strong></div>
                            <div class="compliance-meta-item"><span>Phụ trách</span><strong>${isDone ? 'Pháp chế' : isActive ? 'Pháp lý dự án' : 'Chưa phân công'}</strong></div>
                            <div class="compliance-meta-item"><span>Căn cứ</span><strong>${escapeHtml(getStepPendingDocs(step, project)[0]?.basis || 'Theo ma trận')}</strong></div>
                        </div>
                        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-top:12px;">
                            <input type="date" class="tracker-date-input" value="${escapeHtml(deadline)}" onchange="event.stopPropagation(); updateStepDeadline(${project.id}, ${step.id}, this.value);">
                            <button class="law-open-btn" onclick="event.stopPropagation(); toggleProjectStep(${project.id}, ${step.id});">
                                <i class="fa-solid ${isDone ? 'fa-rotate-left' : 'fa-check'}"></i> ${isDone ? 'Mở lại bước' : 'Đánh dấu xong'}
                            </button>
                        </div>
                        ${pendingDocs.length ? `
                            <div class="pending-docs-panel">
                                <div class="pending-docs-head">
                                    <span>Hồ sơ còn thiếu (${pendingDocs.length})</span>
                                    <button class="law-open-btn" onclick="event.stopPropagation(); switchTab('library');">Tra văn bản</button>
                                </div>
                                <div class="pending-docs-list">
                                    ${pendingDocs.map(item => `<div>${escapeHtml(item.task)}<br><span style="color:var(--text-muted)">${escapeHtml(item.basis)}</span></div>`).join('')}
                                </div>
                            </div>
                        ` : ''}
                    </article>
                `;
            }).join('');
        }

        function selectProject(projId) {
            currentActiveProjectId = projId;
            const proj = projects.find(p => p.id === projId);
            if (!proj) return;

            const dashboard = document.getElementById('trackerDashboardView');
            const detailView = document.getElementById('trackerProjectDetailView');
            dashboard?.classList.add('hidden');
            detailView?.classList.add('active');

            const status = calculateProjectStatus(proj);
            const statusLabel = status === 'overdue' ? 'Trễ hạn' : status === 'warning' ? 'Cảnh báo' : 'Đúng hạn';
            const progress = Math.round((proj.completedSteps.length / 9) * 100);
            const activeStepTitle = STEPS_DATA.find(s => s.id === proj.activeStep)?.title || '';

            detailView.innerHTML = `
                <div class="tracker-back-row">
                    <button class="action-btn-custom" onclick="showProjectDashboard()">
                        <i class="fa-solid fa-arrow-left"></i> Quay lại tổng quan
                    </button>
                    <button class="action-btn-custom" onclick="deleteProject(${proj.id})" style="border-color:#ffb4ae; color:var(--accent-red);">
                        <i class="fa-solid fa-trash"></i> Xóa dự án
                    </button>
                </div>
                <section class="module-hero">
                    <div>
                        <span class="module-kicker">Lộ trình tuân thủ pháp lý</span>
                        <h2>${escapeHtml(proj.name)}</h2>
                        <p>${proj.location === 'kcn' ? 'Trong KCN / CCN' : 'Ngoài KCN / CCN'} · ${escapeHtml(activeStepTitle)} · Hoàn thành ${progress}%</p>
                    </div>
                    <div class="module-actions">
                        <span class="status-badge ${getStatusBadgeClass(status)}">${statusLabel}</span>
                    </div>
                </section>
                ${renderFlowBoard({ project: proj, status, title: 'Sơ đồ trạng thái dự án', compact: true })}
                <div class="project-current-card">
                    <h4>Bước đang xử lý: ${proj.activeStep}. ${escapeHtml(activeStepTitle)}</h4>
                    <p>Hạn hiện tại: <strong>${escapeHtml(proj.deadlines[proj.activeStep] || 'Chưa đặt hạn')}</strong>. Tiến độ dự án bám theo các giai đoạn và đầu việc pháp lý trong tab Quy trình đầu tư.</p>
                </div>
                <section class="legal-work-matrix">
                    <div class="legal-work-matrix-header">
                        <div>
                            <h4>Lộ trình tuân thủ pháp lý</h4>
                            <span>Hoàn thành / Đang xử lý / Chờ thực hiện theo từng thủ tục pháp lý</span>
                        </div>
                    </div>
                    <div class="compliance-roadmap">
                        ${renderComplianceRoadmap(proj, status)}
                    </div>
                </section>
                ${renderProjectLegalMatrix(proj, status)}
            `;
        }

        // Toggle state of a project step
        function toggleProjectStep(projId, stepId) {
            const proj = projects.find(p => p.id === projId);
            if (!proj) return;

            const idx = proj.completedSteps.indexOf(stepId);
            if (idx !== -1) {
                proj.completedSteps.splice(idx, 1);
            } else {
                proj.completedSteps.push(stepId);
            }

            // Recalculate active step: first uncompleted step
            let firstUncompleted = 1;
            for (let i = 1; i <= 9; i++) {
                if (!proj.completedSteps.includes(i)) {
                    firstUncompleted = i;
                    break;
                }
                if (i === 9) firstUncompleted = 9; // If all completed, set to 9
            }
            proj.activeStep = firstUncompleted;

            saveProjectsState();
            renderTracker();
            selectProject(projId);
        }

        // Update deadline date of step
        function updateStepDeadline(projId, stepId, dateVal) {
            const proj = projects.find(p => p.id === projId);
            if (!proj) return;

            proj.deadlines[stepId] = dateVal;
            saveProjectsState();
            renderTracker();
            selectProject(projId);
        }

        // Create new project
        function createNewProject() {
            const name = document.getElementById('newProjName').value.trim();
            const location = document.getElementById('newProjLoc').value;
            const scale = document.getElementById('newProjScale').value;

            if (!name) {
                alert("Vui lòng nhập tên dự án!");
                return;
            }

            const newId = projects.length > 0 ? Math.max(...projects.map(p => p.id)) + 1 : 1;

            // Thiết lập hạn xử lý mặc định: mỗi bước tăng 20 ngày tính từ hôm nay
            const today = new Date('2026-07-01');
            const deadlines = {};
            for (let i = 1; i <= 9; i++) {
                const date = new Date(today);
                date.setDate(today.getDate() + (i * 20));
                deadlines[i] = date.toISOString().split('T')[0];
            }

            const newProj = {
                id: newId,
                name: name,
                location: location,
                scale: scale,
                activeStep: 1,
                startDate: today.toISOString().split('T')[0],
                wastewater: location === 'kcn' ? 'kcn-system' : 'direct',
                air: 'small',
                completedSteps: [],
                deadlines: deadlines
            };

            projects.push(newProj);
            saveProjectsState();

            // Reset input
            document.getElementById('newProjName').value = '';

            renderTracker();
            selectProject(newId);
        }

            // Xóa dự án
        function deleteProject(projId) {
            if (!confirm("Bạn có chắc chắn muốn xóa dự án này?")) return;

            projects = projects.filter(p => p.id !== projId);
            saveProjectsState();

            // Select another project
            currentActiveProjectId = projects.length > 0 ? projects[0].id : null;

            renderTracker();
            if (currentActiveProjectId) {
                showProjectDashboard();
            } else {
                showProjectDashboard();
            }
        }

        // -------------------------------------------------------------
