/* Lịch sử kế hoạch cấp dự án: mỗi lần lưu tạo một snapshot bất biến. */
(function (global) {
    'use strict';

    function escapeHtml(value) {
        return String(value || '').replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#039;', '"': '&quot;' }[char]));
    }

    function formatDate(value) {
        const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
        return match ? `${match[3]}/${match[2]}/${match[1]}` : (value ? String(value) : '—');
    }

    function formatDateTimeLocal(value) {
        if (!value) return '—';
        try {
            const date = new Date(value);
            if (!Number.isNaN(date.getTime())) {
                return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' }).format(date);
            }
        } catch (error) {
            // Fallback xử lý chuỗi ISO không hợp lệ ở dữ liệu cũ.
        }
        return formatDate(value);
    }

    function formatRange(start, finish) {
        return start || finish ? `${formatDate(start)} → ${formatDate(finish)}` : 'Chưa đặt';
    }

    function vietnamToday() {
        const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
        const value = Object.fromEntries(parts.map(part => [part.type, part.value]));
        return `${value.year}-${value.month}-${value.day}`;
    }

    function actor() {
        return global.dLegalCloudStore?.getCurrentUserId?.() || 'Người dùng nội bộ';
    }

    function canEditWorkspace() {
        return global.canEditProjectWorkspace?.() === true;
    }

    function requireEditAccess() {
        if (canEditWorkspace()) return true;
        global.dLegalAuthUI?.openModal?.();
        return false;
    }

    function planningView(project) {
        const draft = project.schedule?.draft || {};
        return {
            ...project,
            startDates: { ...(project.startDates || {}), ...(draft.startDates || {}) },
            deadlines: { ...(project.deadlines || {}), ...(draft.deadlines || {}) },
            stepDurations: { ...(project.stepDurations || {}), ...(draft.stepDurations || {}) },
            stepAssignees: { ...(project.stepAssignees || {}), ...(draft.stepAssignees || {}) }
        };
    }

    function workflowStepActual(project, stepId) {
        const stored = project.schedule?.actuals?.[String(stepId)] || {};
        const getStepActual = global.dLegalProjectWorkflowProjection?.getStepActual;
        if (typeof getStepActual !== 'function') return stored;
        const derived = getStepActual(project, stepId);
        if (!derived || derived.source !== 'work-items') return stored;
        if (!derived.isComplete) {
            return stored.actualFinish ? { ...stored, actualFinish: '', needsReview: true, isWorkflowDerived: true } : { needsReview: true, isWorkflowDerived: true };
        }
        const hasDerivedActual = Boolean(derived.actualFinish);
        return {
            ...stored,
            actualFinish: derived.actualFinish || stored.actualFinish || '',
            completedAt: derived.completedAt || stored.completedAt || '',
            needsReview: false,
            isWorkflowDerived: hasDerivedActual
        };
    }

    function toTasks(project, useDraft) {
        const source = useDraft ? planningView(project) : project;
        const steps = typeof global.getTrackerSteps === 'function' ? global.getTrackerSteps(project) : [];
        const activeStepIds = new Set(steps.map(step => String(step.id)));
        return steps.map((step, index) => {
            const id = String(step.id);
            const saved = project.schedule?.tasks?.[id] || {};
            // actuals là nguồn dữ liệu thực tế duy nhất. Không fallback về tasks
            // để thao tác "Xóa ngày" không bị ngày cũ tự xuất hiện trở lại.
            const actual = workflowStepActual(project, id);
            const isReopened = actual.needsReview === true;
            const start = source.startDates?.[id] || source.startDate;
            const finish = source.deadlines?.[id] || '';
            const savedDependencies = Array.isArray(saved.dependencies)
                ? saved.dependencies.filter(dep =>
                    String(dep.type || 'FS').toUpperCase() === 'FS' &&
                    activeStepIds.has(String(dep.predecessorId))
                )
                : [];
            return {
                id,
                name: step.title || `Bước ${id}`,
                start: start || finish,
                finish: finish || start,
                durationWorkingDays: Number(source.stepDurations?.[id]) || Number(saved.durationWorkingDays) || 1,
                actualStart: actual.actualStart || '',
                actualFinish: isReopened ? '' : (actual.actualFinish || ''),
                remainingWorkingDays: saved.remainingWorkingDays,
                dependencies: savedDependencies.length
                    ? savedDependencies
                    : (index ? [{ predecessorId: String(steps[index - 1].id), type: 'FS', lagWorkingDays: 0 }] : [])
            };
        }).filter(task => task.start || task.finish);
    }

    function calendarFor(project, Engine) {
        const year = new Date().getFullYear();
        return Engine.createVietnamCalendar({
            vietnamHolidayYears: project.schedule?.holidayYears || [year, year + 1],
            holidays: project.schedule?.calendarHolidays || []
        });
    }

    function calculate(project, Engine, useDraft) {
        return Engine.scheduleProject(toTasks(project, useDraft), { calendar: calendarFor(project, Engine), forecastAsOfDate: new Date() });
    }

    function cacheSchedule(project, schedule) {
        project.schedule = project.schedule || {};
        project.schedule.tasks = Object.fromEntries(schedule.tasks.map(task => [task.id, {
            plannedStart: task.plannedStart, plannedFinish: task.plannedFinish,
            durationWorkingDays: task.durationWorkingDays, dependencies: task.dependencies,
            actualStart: task.actualStart || '', actualFinish: task.actualFinish || '',
            remainingWorkingDays: task.remainingWorkingDays
        }]));
    }

    function hasDraft(project) {
        const draft = project.schedule?.draft || {};
        return ['startDates', 'deadlines', 'stepDurations', 'stepAssignees', 'workItemTargets']
            .some(field => Object.keys(draft[field] || {}).length > 0);
    }

    function legacyPlans(project) {
        const existing = Array.isArray(project.schedule?.planVersions) ? project.schedule.planVersions : [];
        if (existing.length) return existing.sort((a, b) => a.version - b.version);
        const oldBaselines = Array.isArray(project.schedule?.baselines) ? project.schedule.baselines : [];
        const plans = oldBaselines.slice(0, 1).map((baseline, index) => ({
            id: `${project.id}_v${index}`, schemaVersion: 1, projectId: String(project.id), version: index,
            name: 'Kế hoạch ban đầu', reason: baseline.reason || 'Chuyển đổi từ mốc kế hoạch cũ',
            createdAt: baseline.capturedAt || new Date().toISOString(), createdBy: baseline.actor || 'Hệ thống',
            projectFinish: baseline.projectFinish || '', projectDurationWorkingDays: baseline.projectDurationWorkingDays || 0,
            tasks: (baseline.tasks || []).map(task => ({ id: String(task.id), name: task.name, plannedStart: task.plannedStart, plannedFinish: task.plannedFinish, durationWorkingDays: task.durationWorkingDays, assignee: task.assignee || '' }))
        }));
        const accepted = (project.schedule?.proposals || []).filter(item => item?.confirmed && item?.acceptedSchedule);
        accepted.forEach((proposal, index) => plans.push(planFromSchedule(project, proposal.acceptedSchedule, index + 1, proposal.reason || 'Chuyển đổi từ đề xuất đã xác nhận', proposal.confirmedBy || 'Hệ thống')));
        if (plans.length) {
            project.schedule.planVersions = plans;
            project.schedule.legacyPlansMigratedAt = new Date().toISOString();
        }
        return plans;
    }

    function planFromSchedule(project, schedule, version, reason, createdBy) {
        const view = planningView(project);
        return {
            id: `${project.id}_v${version}`, schemaVersion: 1, projectId: String(project.id), version,
            name: version === 0 ? 'Kế hoạch ban đầu' : `Điều chỉnh lần ${version}`,
            reason, createdAt: new Date().toISOString(), createdBy,
            projectStart: schedule.projectStart || '', projectFinish: schedule.projectFinish || schedule.forecastProjectFinish || '',
            projectDurationWorkingDays: Number(schedule.projectDurationWorkingDays) || 0,
            tasks: schedule.tasks.map(task => ({ id: String(task.id), name: task.name, plannedStart: task.plannedStart, plannedFinish: task.plannedFinish, durationWorkingDays: task.durationWorkingDays, assignee: view.stepAssignees?.[task.id] || '' }))
        };
    }

    function applyDraft(project) {
        project.schedule = project.schedule || {};
        const draft = project.schedule?.draft || {};
        ['startDates', 'deadlines', 'stepDurations', 'stepAssignees'].forEach(field => {
            if (!Object.keys(draft[field] || {}).length) return;
            project[field] = { ...(project[field] || {}), ...draft[field] };
        });
        project.schedule.draft = { startDates: {}, deadlines: {}, stepDurations: {}, stepAssignees: {}, adjustingSteps: {} };
    }

    function completedFinish(project, tasks) {
        const actuals = tasks.map(task => workflowStepActual(project, task.id));
        if (!tasks.length || !actuals.every(actual => actual.actualFinish && !actual.needsReview)) return '';
        return actuals.map(actual => actual.actualFinish).sort().at(-1);
    }

    function workingDaysBetween(calendar, start, end, Engine) {
        if (!start || !end || !Engine?.workingDayOffset) return 0;
        return Engine.workingDayOffset(start, end, calendar);
    }

    function outcomeFor(plan, schedule, project) {
        const actual = completedFinish(project, schedule.tasks);
        const outcome = actual || schedule.forecastProjectFinish;
        const delta = workingDaysBetween(schedule.calendar, plan.projectFinish, outcome, global.ProjectScheduleEngine);
        const percent = Math.round((delta / Math.max(1, Number(plan.projectDurationWorkingDays) || 1)) * 100);
        return { actual, outcome, delta, percent };
    }

    function planCell(plan, taskId) {
        const task = plan?.tasks?.find(item => String(item.id) === String(taskId));
        return task ? formatRange(task.plannedStart, task.plannedFinish) : '—';
    }

    function commitPlan(project, Engine, reasonOverride) {
        if (!requireEditAccess()) return null;
        const currentPlans = legacyPlans(project);
        const version = currentPlans.length;
        let reason = version === 0 ? 'Khởi tạo kế hoạch' : String(reasonOverride || '').trim();
        if (version > 0 && !reason) {
            reason = global.prompt(`Lý do cho Điều chỉnh lần ${version}:`);
            if (!reason || !reason.trim()) return null;
        }
        let committed;
        try {
            // Tính thử từ bản nháp trước; chỉ gộp nháp khi lịch hợp lệ.
            committed = calculate(project, Engine, true);
        } catch (error) {
            global.alert(error.message || 'Không thể lưu kế hoạch.');
            return null;
        }
        applyDraft(project);
        cacheSchedule(project, committed);
        const plan = planFromSchedule(project, committed, version, reason.trim(), actor());
        project.schedule.planVersions = currentPlans.concat([plan]);
        global.saveProjectsState?.();
        global.selectProject?.(project.id);
        global.dLegalCloudStore?.saveSchedulePlan?.(String(project.id), plan).then(saved => {
            if (!saved) console.warn('Kế hoạch đã lưu cục bộ nhưng chưa đồng bộ được Firestore.');
        }).catch(() => {});
        return plan;
    }

    function render(project, host, Engine) {
        let schedule;
        try {
            schedule = calculate(project, Engine, true);
        } catch (error) {
            host.innerHTML = `<section class="project-schedule-panel"><h3>Lịch sử kế hoạch &amp; thực tế</h3><p class="schedule-error">${escapeHtml(error.message || 'Không thể tính lịch.')}</p></section>`;
            return;
        }
        const plans = legacyPlans(project);
        const latest = plans.at(-1);
        const draft = hasDraft(project);
        const editable = canEditWorkspace();
        const workflowManaged = typeof global.saveStepScheduleDraft === 'function';
        const hasWorkItemPlan = Number(project.schedule?.workItemScheduleRevision || 0) > 0;
        const allActual = completedFinish(project, schedule.tasks);
        const headerSummary = latest
            ? `Hạn theo ${latest.name}: <strong>${formatDate(latest.projectFinish)}</strong> · ${allActual ? `Thực tế hoàn thành: <strong>${formatDate(allActual)}</strong>` : `Dự báo tạm tính: <strong>${formatDate(schedule.forecastProjectFinish)}</strong>`}`
            : hasWorkItemPlan
                ? `Kế hoạch deadline đang được quản lý tại từng thủ tục · Dự báo tạm tính: <strong>${formatDate(schedule.forecastProjectFinish)}</strong>`
                : `Chưa có kế hoạch đã lưu · Dự báo tạm tính: <strong>${formatDate(schedule.forecastProjectFinish)}</strong>`;
        const versionHeaders = plans.map(plan => `<th title="${escapeHtml(plan.reason || 'Không nêu lý do điều chỉnh')}">${escapeHtml(plan.version === 0 ? 'KH gốc' : `ĐC ${plan.version}`)}<small>${escapeHtml(formatDateTimeLocal(plan.createdAt))}</small></th>`).join('');
        const rows = schedule.tasks.map(task => {
            const actual = workflowStepActual(project, task.id);
            const derivedStep = global.dLegalProjectWorkflowProjection?.getStepActual?.(project, task.id);
            const stepComplete = derivedStep?.isComplete === true || (project.completedSteps || []).includes(Number(task.id));
            const actualText = actual?.actualFinish
                ? `${formatDate(actual.actualFinish)}${actual.isWorkflowDerived ? '<small>Từ check-in đầu việc</small>' : actual.needsReview ? '<small>Cần rà soát</small>' : ''}`
                : (stepComplete ? 'Chưa ghi nhận' : 'Đang thực hiện');
            const canClearActual = editable && actual?.actualFinish && !actual.isWorkflowDerived && project.schedule?.actuals?.[task.id]?.actualFinish;
            return `<tr><th scope="row">${escapeHtml(task.name)}<small>${task.isBlocked ? 'Bị chặn' : `${task.durationWorkingDays} ngày làm việc`}</small></th>${plans.map(plan => `<td>${escapeHtml(planCell(plan, task.id))}</td>`).join('')}<td class="plan-actual-cell">${actualText}${canClearActual ? `<button type="button" class="plan-clear-actual" data-step-id="${escapeHtml(task.id)}">Xóa ngày</button>` : ''}</td></tr>`;
        }).join('');
        const comparisons = plans.length ? plans.map(plan => {
            const outcome = outcomeFor(plan, schedule, project);
            const state = outcome.delta > 0 ? 'late' : 'on-time';
            const text = outcome.delta > 0 ? `trễ ${outcome.delta} ngày (${outcome.percent}%)` : outcome.delta < 0 ? `sớm ${Math.abs(outcome.delta)} ngày (${Math.abs(outcome.percent)}%)` : 'đúng hạn (0%)';
            return `<span class="plan-variance ${state}"><b>${escapeHtml(plan.version === 0 ? 'KH gốc' : `ĐC ${plan.version}`)}:</b> ${text}</span>`;
        }).join('') : '<span class="plan-variance">Lưu kế hoạch ban đầu để bắt đầu so sánh.</span>';
        const historyContent = plans.length
            ? `<div class="plan-history-scroll"><table class="plan-history-table" style="--plan-version-count:${Math.max(1, plans.length)}"><thead><tr><th>Thủ tục</th>${versionHeaders}<th>Thực tế hoàn thành</th></tr></thead><tbody>${rows || '<tr><td colspan="3">Chưa có thủ tục để hiển thị.</td></tr>'}</tbody></table></div>`
            : `<div class="plan-empty-state"><i class="fa-regular fa-calendar-plus"></i><div><strong>${hasWorkItemPlan ? 'Kế hoạch deadline đã được chốt' : 'Chưa có kế hoạch được chốt'}</strong><p>${workflowManaged ? 'Dùng <b>Sửa kế hoạch</b> và <b>Lưu lịch</b> tại thủ tục đang mở để quản lý đồng thời lịch thủ tục và deadline từng đầu việc.' : 'Chốt lịch hiện tại thành <b>Kế hoạch ban đầu</b> để theo dõi các lần điều chỉnh và kết quả thực tế.'}</p></div></div>`;
        const summaryContent = plans.length ? `<div class="plan-summary"><div><span>Hạn mới nhất</span><strong>${formatDate(latest?.projectFinish)}</strong></div><div><span>Kết quả</span><strong>${formatDate(allActual || schedule.forecastProjectFinish)}${allActual ? '' : ' · Dự báo tạm tính'}</strong></div><div class="plan-variance-list"><span>So với kế hoạch</span>${comparisons}</div></div>` : '';

        host.innerHTML = `<section class="project-schedule-panel plan-history-panel">
            <div class="project-schedule-head"><div><h3>Lịch sử kế hoạch &amp; thực tế</h3><p>${headerSummary}</p></div><div class="project-schedule-tools"><span class="plan-draft-status ${draft ? 'is-dirty' : ''}">${draft ? 'Có thay đổi chưa lưu' : (plans.length ? `${plans.length} phiên bản kế hoạch` : hasWorkItemPlan ? 'Đã chốt deadline' : 'Chưa chốt kế hoạch')}</span>${workflowManaged ? '<span class="plan-draft-status">Lưu tại thủ tục phía trên</span>' : `<button type="button" class="action-btn-custom" data-plan-action="discard" ${editable && draft ? '' : 'disabled'}>Hủy thay đổi</button><button type="button" class="action-btn-custom primary" data-plan-action="save" ${editable && (draft || !plans.length) ? '' : 'disabled'}><i class="fa-solid fa-floppy-disk"></i> ${plans.length ? 'Lưu kế hoạch' : 'Lưu kế hoạch ban đầu'}</button>`}</div></div>
            ${summaryContent}
            ${historyContent}
        </section>`;

        host.querySelector('[data-plan-action="discard"]')?.addEventListener('click', () => {
            if (!requireEditAccess()) return;
            project.schedule = project.schedule || {};
            project.schedule.draft = { startDates: {}, deadlines: {}, stepDurations: {}, stepAssignees: {}, workItemTargets: {}, adjustingSteps: {} };
            global.selectProject?.(project.id);
        });
        host.querySelector('[data-plan-action="save"]')?.addEventListener('click', async () => {
            commitPlan(project, Engine);
        });
        host.querySelectorAll('.plan-clear-actual').forEach(button => button.addEventListener('click', () => {
            if (!requireEditAccess()) return;
            const stepId = button.dataset.stepId;
            if (!global.confirm('Xóa ngày thực tế của thủ tục này? Lịch sử kế hoạch không bị ảnh hưởng.')) return;
            delete project.schedule.actuals[stepId];
            global.saveProjectsState?.();
            global.selectProject?.(project.id);
        }));
    }

    function recordActualCompletion(project, stepId) {
        if (!canEditWorkspace()) return;
        project.schedule = project.schedule || {};
        project.schedule.actuals = project.schedule.actuals || {};
        const id = String(stepId);
        const existing = project.schedule.actuals[id];
        if (existing?.actualFinish) {
            if (existing.needsReview) {
                existing.needsReview = false;
                existing.reviewedAt = new Date().toISOString();
                existing.reviewedBy = actor();
            }
            return;
        }
        project.schedule.actuals[id] = { actualFinish: vietnamToday(), completedAt: new Date().toISOString(), completedBy: actor(), needsReview: false };
    }

    function markStepReopened(project, stepId) {
        if (!canEditWorkspace()) return;
        const actual = project.schedule?.actuals?.[String(stepId)];
        if (actual?.actualFinish) actual.needsReview = true;
    }

    function mount(project, host) {
        const Engine = global.ProjectScheduleEngine;
        if (!Engine || !host || !project) return;
        // Migration một lần: dữ liệu thực tế cũ từng nằm trong tasks.
        project.schedule = project.schedule || {};
        if (!project.schedule.actuals && canEditWorkspace()) {
            project.schedule.actuals = {};
            Object.entries(project.schedule.tasks || {}).forEach(([id, task]) => {
                if (!task?.actualFinish) return;
                project.schedule.actuals[id] = {
                    actualFinish: task.actualFinish,
                    actualStart: task.actualStart || '',
                    completedAt: new Date().toISOString(),
                    completedBy: 'Hệ thống (tự động chuyển đổi)',
                    needsReview: false
                };
            });
        }
        if (!project.schedule?.plansLoaded && global.dLegalCloudStore?.loadSchedulePlans) {
            project.schedule = project.schedule || {};
            project.schedule.plansLoaded = true;
            global.dLegalCloudStore.loadSchedulePlans(String(project.id)).then(cloudPlans => {
                if (!cloudPlans?.length) return;
                const localPlans = legacyPlans(project);
                const merged = [...new Map(localPlans.concat(cloudPlans).map(plan => [plan.id, plan])).values()].sort((a, b) => a.version - b.version);
                if (merged.length !== localPlans.length) {
                    project.schedule.planVersions = merged;
                    global.saveProjectsState?.();
                    render(project, host, Engine);
                }
            }).catch(() => {});
        }
        render(project, host, Engine);
    }

    function saveDraftAsPlan(project, reason) {
        const Engine = global.ProjectScheduleEngine;
        return Engine && project ? commitPlan(project, Engine, reason) : null;
    }

    global.ProjectScheduleManager = Object.freeze({ mount, recordActualCompletion, markStepReopened, saveDraftAsPlan });
}(window));
