/* Lịch sử kế hoạch cấp dự án: mỗi lần lưu tạo một snapshot bất biến. */
(function (global) {
    'use strict';

    function escapeHtml(value) {
        return String(value || '').replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#039;', '"': '&quot;' }[char]));
    }

    function uiText(key, fallback, params = {}) {
        return global.DLegalI18n?.t?.(key, params, fallback) || fallback;
    }

    function formatDate(value) {
        const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
        return match ? `${match[3]}/${match[2]}/${match[1]}` : (value ? String(value) : '—');
    }

    function formatRange(start, finish) {
        return start || finish ? `${formatDate(start)} → ${formatDate(finish)}` : uiText('schedule.notScheduled', 'Chưa đặt');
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

    function canManageSchedule() {
        return global.canManageProjectSchedule?.() === true;
    }

    function requireScheduleManageAccess() {
        if (canManageSchedule()) return true;
        global.alert('Bạn không có quyền sửa hoặc chấp nhận kế hoạch tiến độ.');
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
            const hasSavedDependencies = Array.isArray(saved.dependencies);
            const savedDependencies = hasSavedDependencies
                ? saved.dependencies.filter(dep =>
                    ['FS', 'SS', 'FF', 'SF'].includes(String(dep.type || 'FS').toUpperCase()) &&
                    activeStepIds.has(String(dep.predecessorId))
                ).map(dep => ({
                    predecessorId: String(dep.predecessorId),
                    type: String(dep.type || 'FS').toUpperCase(),
                    lagWorkingDays: Math.max(0, Number(dep.lagWorkingDays) || 0)
                }))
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
                dependencies: hasSavedDependencies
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
        const isGeneratedTemplateFrame = plan => Number(plan?.version) === 0
            && String(plan?.createdBy || '') === 'Hệ thống'
            && /^Áp dụng\s/u.test(String(plan?.reason || ''));
        const hasGeneratedTemplateFrame = existing.some(isGeneratedTemplateFrame);
        const explicitPlans = existing.filter(plan => !isGeneratedTemplateFrame(plan));
        const hasExplicitBaseline = explicitPlans.some(plan => (
            plan.kind === 'baseline' || (Number(plan.schemaVersion) >= 2 && Number(plan.version) === 0)
        ));
        if (explicitPlans.length && (!hasGeneratedTemplateFrame || hasExplicitBaseline)) {
            return explicitPlans.sort((a, b) => a.version - b.version);
        }
        const oldBaselines = Array.isArray(project.schedule?.baselines) ? project.schedule.baselines : [];
        const plans = oldBaselines.slice(0, 1).map((baseline, index) => ({
            id: `${project.id}_v${index}`, schemaVersion: 1, projectId: String(project.id), version: index,
            name: 'Kế hoạch ban đầu', reason: baseline.reason || 'Chuyển đổi từ mốc kế hoạch cũ',
            createdAt: baseline.capturedAt || new Date().toISOString(), createdBy: baseline.actor || 'Hệ thống',
            projectFinish: baseline.projectFinish || '', projectDurationWorkingDays: baseline.projectDurationWorkingDays || 0,
            tasks: (baseline.tasks || []).map(task => ({ id: String(task.id), name: task.name, plannedStart: task.plannedStart, plannedFinish: task.plannedFinish, durationWorkingDays: task.durationWorkingDays, assignee: task.assignee || '' }))
        }));
        if (plans.length) {
            project.schedule.planVersions = plans;
            project.schedule.legacyPlansMigratedAt = new Date().toISOString();
        }
        return plans;
    }

    function planDisplayName(plan) {
        const name = String(plan?.name || '');
        if (plan?.kind === 'baseline' || name === 'Kế hoạch gốc' || name === 'Kế hoạch ban đầu') {
            return uiText('projectWorkflow.plan.versionOriginal', name);
        }
        const amendment = name.match(/^Điều chỉnh lần\s+(\d+)$/u);
        return amendment
            ? uiText('projectWorkflow.plan.versionAmendment', name, { version: amendment[1] })
            : name;
    }

    const DAY_MS = 24 * 60 * 60 * 1000;

    function isoDayTimestamp(value) {
        const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (!match) return null;
        const year = Number(match[1]);
        const month = Number(match[2]) - 1;
        const day = Number(match[3]);
        const timestamp = Date.UTC(year, month, day);
        const parsed = new Date(timestamp);
        return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month && parsed.getUTCDate() === day
            ? timestamp
            : null;
    }

    function projectScheduleComparisonPlans(project, plans) {
        const configuredBaselinePlanId = String(project?.schedule?.baselinePlanId || '');
        const baseline = plans.find(plan => String(plan?.id || '') === configuredBaselinePlanId)
            || plans.find(plan => plan?.kind === 'baseline' || Number(plan?.version) === 0)
            || null;
        const baselineVersion = Number(baseline?.version) || 0;
        const latestRevision = plans.reduce((latest, plan) => {
            if (!plan || plan === baseline || Number(plan.version) <= baselineVersion) return latest;
            return !latest || Number(plan.version) > Number(latest.version) ? plan : latest;
        }, null);
        return { baseline, latestRevision };
    }

    function projectScheduleComparisonRange(plans) {
        const timestamps = plans.flatMap(plan => (plan?.tasks || []).flatMap(task => [
            isoDayTimestamp(task?.plannedStart),
            isoDayTimestamp(task?.plannedFinish)
        ])).filter(Number.isFinite);
        if (!timestamps.length) return null;
        const first = Math.min(...timestamps) - DAY_MS;
        const last = Math.max(...timestamps) + DAY_MS;
        const dayCount = Math.max(1, Math.round((last - first) / DAY_MS) + 1);
        return { first, last, dayCount };
    }

    function projectScheduleComparisonMonthSegments(range) {
        if (!range) return [];
        const firstDate = new Date(range.first);
        let cursor = Date.UTC(firstDate.getUTCFullYear(), firstDate.getUTCMonth(), 1);
        const segments = [];
        while (cursor <= range.last) {
            const date = new Date(cursor);
            const nextMonth = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1);
            const segmentStart = Math.max(cursor, range.first);
            const segmentEnd = Math.min(nextMonth - DAY_MS, range.last);
            const left = ((segmentStart - range.first) / DAY_MS / range.dayCount) * 100;
            const width = ((segmentEnd - segmentStart) / DAY_MS + 1) / range.dayCount * 100;
            segments.push({
                label: `${date.getUTCMonth() + 1}/${date.getUTCFullYear()}`,
                left,
                width
            });
            cursor = nextMonth;
        }
        return segments;
    }

    function projectScheduleComparisonBar(task, plan, range, variant) {
        const version = Math.max(0, Number(plan?.version) || 0);
        const planName = planDisplayName(plan);
        const rowLabel = variant === 'baseline'
            ? uiText('projectWorkflow.plan.comparisonBaseline', 'Kế hoạch gốc')
            : planName;
        if (!task || !range) {
            return `<div class="plan-comparison-row plan-comparison-row--${variant}" data-plan-version="${version}">
                <span class="plan-comparison-row-label">${escapeHtml(rowLabel)}</span>
                <div class="plan-comparison-track"><span class="plan-comparison-missing">${escapeHtml(uiText('schedule.notScheduled', 'Chưa đặt'))}</span></div>
                <span class="plan-comparison-dates">—</span>
            </div>`;
        }
        const start = isoDayTimestamp(task.plannedStart);
        const finish = isoDayTimestamp(task.plannedFinish);
        if (!Number.isFinite(start) || !Number.isFinite(finish)) {
            return projectScheduleComparisonBar(null, plan, range, variant);
        }
        const left = Math.max(0, ((start - range.first) / DAY_MS / range.dayCount) * 100);
        const rawWidth = ((finish - start) / DAY_MS + 1) / range.dayCount * 100;
        const width = Math.min(100 - left, Math.max(1.2, rawWidth));
        const duration = Math.max(1, Number(task.durationWorkingDays) || 1);
        const dateRange = formatRange(task.plannedStart, task.plannedFinish);
        const taskName = task.name || uiText('projectWorkflow.plan.stepFallback', `Bước ${task.id || ''}`, { id: task.id || '' });
        const title = `${rowLabel} · ${taskName} · ${dateRange}`;
        return `<div class="plan-comparison-row plan-comparison-row--${variant}" data-plan-version="${version}">
            <span class="plan-comparison-row-label" title="${escapeHtml(planName)}">${escapeHtml(rowLabel)}</span>
            <div class="plan-comparison-track" style="--plan-comparison-divisions:${Math.min(31, range.dayCount)}">
                <span class="plan-comparison-bar" style="--plan-bar-left:${left.toFixed(4)}%;--plan-bar-width:${width.toFixed(4)}%" title="${escapeHtml(title)}" aria-label="${escapeHtml(title)}">
                    <span>${escapeHtml(uiText('projectWorkflow.plan.workingDays', `${duration} ngày làm việc`, { count: duration }))}</span>
                </span>
            </div>
            <span class="plan-comparison-dates">${escapeHtml(dateRange)}</span>
        </div>`;
    }

    function renderProjectScheduleComparisonGantt(project, baseline, latestRevision) {
        if (!baseline) return '';
        const visiblePlans = latestRevision ? [baseline, latestRevision] : [baseline];
        const range = projectScheduleComparisonRange(visiblePlans);
        const baselineTasks = new Map((baseline.tasks || []).map(task => [String(task.id), task]));
        const revisionTasks = new Map((latestRevision?.tasks || []).map(task => [String(task.id), task]));
        const taskIds = [...new Set([...baselineTasks.keys(), ...revisionTasks.keys()])];
        const monthSegments = projectScheduleComparisonMonthSegments(range).map(segment => `
            <span style="--plan-month-left:${segment.left.toFixed(4)}%;--plan-month-width:${segment.width.toFixed(4)}%">${escapeHtml(segment.label)}</span>
        `).join('');
        const tasks = taskIds.map((taskId, index) => {
            const baselineTask = baselineTasks.get(taskId);
            const revisionTask = revisionTasks.get(taskId);
            const displayTask = revisionTask || baselineTask || {};
            const taskName = displayTask.name || uiText('projectWorkflow.plan.stepFallback', `Bước ${taskId}`, { id: taskId });
            const changed = Boolean(latestRevision) && (
                !baselineTask || !revisionTask
                || baselineTask.plannedStart !== revisionTask.plannedStart
                || baselineTask.plannedFinish !== revisionTask.plannedFinish
                || Number(baselineTask.durationWorkingDays) !== Number(revisionTask.durationWorkingDays)
            );
            const actual = workflowStepActual(project, taskId);
            const actualText = actual?.actualFinish
                ? `${uiText('projectWorkflow.plan.actualCompletion', 'Thực tế hoàn thành')}: ${formatDate(actual.actualFinish)}`
                : uiText('projectWorkflow.plan.actualInProgress', 'Đang thực hiện');
            const canClearActual = canEditWorkspace() && actual?.actualFinish && !actual.isWorkflowDerived && project.schedule?.actuals?.[taskId]?.actualFinish;
            const changeBadge = latestRevision
                ? `<span class="plan-comparison-change ${changed ? 'is-changed' : ''}"><i class="fa-solid ${changed ? 'fa-arrow-right-arrow-left' : 'fa-check'}" aria-hidden="true"></i>${escapeHtml(changed ? uiText('projectWorkflow.plan.changed', 'Có thay đổi') : uiText('projectWorkflow.plan.unchanged', 'Không thay đổi'))}</span>`
                : '';
            return `<div class="plan-comparison-task">
                <div class="plan-comparison-task-name"><span>${index + 1}</span><div><strong>${escapeHtml(taskName)}</strong><small>${escapeHtml(actualText)}</small>${canClearActual ? `<button type="button" class="plan-clear-actual" data-step-id="${escapeHtml(taskId)}">${escapeHtml(uiText('projectWorkflow.plan.clearActual', 'Xóa ngày'))}</button>` : ''}${changeBadge}</div></div>
                <div class="plan-comparison-task-lanes">
                    ${projectScheduleComparisonBar(baselineTask, baseline, range, 'baseline')}
                    ${latestRevision ? projectScheduleComparisonBar(revisionTask, latestRevision, range, 'revision') : ''}
                </div>
            </div>`;
        }).join('');
        const latestName = latestRevision ? planDisplayName(latestRevision) : '';
        return `<div class="plan-comparison-gantt-scroll" tabindex="0" role="region" aria-label="${escapeHtml(uiText('projectWorkflow.plan.ganttComparison', 'Gantt so sánh Kế hoạch gốc và Revision mới nhất'))}">
            <div class="plan-comparison-gantt">
                <div class="plan-comparison-legend">
                    <span><i class="plan-comparison-legend-bar is-baseline" aria-hidden="true"></i>${escapeHtml(uiText('projectWorkflow.plan.comparisonBaseline', 'Kế hoạch gốc'))}</span>
                    ${latestRevision ? `<span><i class="plan-comparison-legend-bar is-revision" aria-hidden="true"></i>${escapeHtml(latestName)}</span>` : `<span>${escapeHtml(uiText('projectWorkflow.plan.noRevision', 'Chưa có kế hoạch điều chỉnh'))}</span>`}
                </div>
                <div class="plan-comparison-axis"><span>${escapeHtml(uiText('projectWorkflow.plan.procedure', 'Thủ tục'))}</span><span>${escapeHtml(uiText('projectWorkflow.plan.planLine', 'Kế hoạch'))}</span><div>${monthSegments}</div><span>${escapeHtml(uiText('projectWorkflow.plan.period', 'Thời gian'))}</span></div>
                ${tasks || `<div class="plan-empty-state">${escapeHtml(uiText('projectWorkflow.plan.noProcedure', 'Chưa có thủ tục để hiển thị.'))}</div>`}
            </div>
        </div>`;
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

    function serialiseScheduleForProposal(schedule, useForecast = false) {
        const tasks = (schedule.tasks || []).map(task => ({
            id: String(task.id),
            name: task.name || `Bước ${task.id}`,
            plannedStart: useForecast ? task.forecastStart : task.plannedStart,
            plannedFinish: useForecast ? task.forecastFinish : task.plannedFinish,
            durationWorkingDays: useForecast
                ? Math.max(1, Number(task.remainingWorkingDays) || Number(task.durationWorkingDays) || 1)
                : Number(task.durationWorkingDays) || 1,
            dependencies: (task.dependencies || []).map(dependency => ({ ...dependency }))
        }));
        return {
            projectStart: useForecast ? schedule.forecastProjectStart : schedule.projectStart,
            projectFinish: useForecast ? schedule.forecastProjectFinish : schedule.projectFinish,
            projectDurationWorkingDays: useForecast
                ? Number(schedule.forecastProjectDurationWorkingDays) || 0
                : Number(schedule.projectDurationWorkingDays) || 0,
            tasks
        };
    }

    function proposalChanges(latestPlan, proposalSchedule) {
        const baseline = new Map((latestPlan?.tasks || []).map(task => [String(task.id), task]));
        return proposalSchedule.tasks.reduce((changes, task) => {
            const previous = baseline.get(String(task.id));
            if (!previous || previous.plannedStart !== task.plannedStart || previous.plannedFinish !== task.plannedFinish) {
                changes.push({
                    stepId: String(task.id),
                    name: task.name || `Bước ${task.id}`,
                    before: formatRange(previous?.plannedStart, previous?.plannedFinish),
                    after: formatRange(task.plannedStart, task.plannedFinish)
                });
            }
            return changes;
        }, []);
    }

    function pendingProposal(project) {
        const proposals = Array.isArray(project.schedule?.proposals) ? project.schedule.proposals : [];
        return proposals.filter(item => item?.status === 'draft').at(-1) || null;
    }

    function templateSnapshot(template, anchorDate) {
        return {
            id: String(template.id || 'default'),
            revision: Number(template.revision) || 0,
            name: String(template.name || 'Mẫu tiến độ mặc định'),
            anchorStepId: String(template.anchorStepId || ''),
            anchorDate,
            createdAt: new Date().toISOString()
        };
    }

    async function createTemplateProposal(project, Engine) {
        if (!requireScheduleManageAccess()) return;
        const Template = global.DLegalScheduleTemplate;
        const loadTemplate = global.dLegalCloudStore?.getDefaultScheduleTemplate;
        if (!Template?.instantiateScheduleTemplate || typeof loadTemplate !== 'function') {
            global.alert('Mẫu tiến độ chưa sẵn sàng. Vui lòng tải lại trang và thử lại.');
            return;
        }
        const anchorDate = String(global.prompt('Ngày bắt đầu dự kiến của Bước mốc neo (YYYY-MM-DD):', vietnamToday()) || '').trim();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(anchorDate)) {
            if (anchorDate) global.alert('Vui lòng nhập ngày theo định dạng YYYY-MM-DD.');
            return;
        }
        try {
            const template = await loadTemplate();
            const scheduled = Template.instantiateScheduleTemplate(template, anchorDate, { calendar: calendarFor(project, Engine) });
            const proposedSchedule = serialiseScheduleForProposal(scheduled);
            const latest = legacyPlans(project).at(-1);
            const proposal = {
                id: `template_${Date.now()}`,
                type: 'template',
                status: 'draft',
                createdAt: new Date().toISOString(),
                createdBy: actor(),
                reason: 'Tạo đề xuất từ mẫu tiến độ mặc định.',
                template: templateSnapshot(template, scheduled.anchorDate),
                workflowStepIds: (template.workflowStepIds || []).map(String),
                proposedSchedule,
                changes: proposalChanges(latest, proposedSchedule)
            };
            project.schedule = project.schedule || {};
            project.schedule.proposals = (project.schedule.proposals || []).filter(item => item?.status !== 'draft').concat([proposal]);
            global.saveProjectsState?.();
            global.selectProject?.(project.id);
        } catch (error) {
            global.alert(error?.message || 'Không thể tạo đề xuất từ mẫu tiến độ.');
        }
    }

    function createForecastAdjustmentProposal(project, latestPlan, schedule) {
        if (!requireScheduleManageAccess()) return;
        const proposedSchedule = serialiseScheduleForProposal(schedule, true);
        const changes = proposalChanges(latestPlan, proposedSchedule);
        if (!changes.length) return;
        project.schedule = project.schedule || {};
        project.schedule.proposals = (project.schedule.proposals || []).filter(item => item?.status !== 'draft').concat([{
            id: `forecast_${Date.now()}`,
            type: 'forecast_adjustment',
            status: 'draft',
            createdAt: new Date().toISOString(),
            createdBy: actor(),
            reason: 'Đề xuất điều chỉnh theo dự báo thực tế.',
            proposedSchedule,
            changes
        }]);
        global.saveProjectsState?.();
        global.selectProject?.(project.id);
    }

    async function acceptProposal(project, proposalId) {
        if (!requireScheduleManageAccess()) return;
        const proposal = (project.schedule?.proposals || []).find(item => String(item?.id) === String(proposalId) && item?.status === 'draft');
        if (!proposal?.proposedSchedule?.tasks?.length) return;
        const versionIntent = await global.showProjectScheduleVersionDialog?.(project, {
            directChangeCount: Math.max(1, Number(proposal.changes?.length) || 0),
            affectedMilestoneCount: Math.max(1, Number(proposal.changes?.length) || proposal.proposedSchedule.tasks.length)
        });
        if (!versionIntent) return;
        const reason = versionIntent.kind === 'baseline'
            ? 'Xác nhận Kế hoạch gốc'
            : `Lưu R${versionIntent.version}${versionIntent.revisionName ? ` - ${versionIntent.revisionName}` : ''}`;
        const flush = await global.flushDLegalProjectChanges?.();
        if (!flush?.ok) {
            global.alert(flush?.error?.message || 'Không thể đồng bộ đề xuất trước khi chấp nhận. Vui lòng thử lại.');
            return;
        }
        const expectedRevision = global.getDLegalProjectsRevision?.();
        const accept = global.dLegalCloudStore?.acceptProjectScheduleProposal;
        if (!Number.isInteger(expectedRevision) || typeof accept !== 'function') {
            global.alert('Dịch vụ xác nhận đề xuất tiến độ chưa sẵn sàng. Vui lòng tải lại trang.');
            return;
        }
        const result = await accept({
            projectId: project.id,
            proposalId,
            expectedRevision,
            reason
        });
        if (!result?.ok || !global.applyDLegalProjectAggregateMutation?.(result)) {
            global.alert(result?.error?.message || 'Không thể chấp nhận đề xuất tiến độ. Vui lòng tải lại dữ liệu và thử lại.');
            return;
        }
        const versionRevision = global.getDLegalProjectsRevision?.();
        const saveVersion = global.dLegalCloudStore?.saveProjectScheduleVersion;
        if (!Number.isInteger(versionRevision) || typeof saveVersion !== 'function') {
            global.alert('Lịch đã được áp dụng nhưng chưa thể lưu Kế hoạch gốc/Revision. Vui lòng thử lưu lại.');
            return;
        }
        const versionResult = await saveVersion({
            projectId: project.id,
            expectedRevision: versionRevision,
            kind: versionIntent.kind,
            revisionName: versionIntent.revisionName,
            directChangeCount: Math.max(1, Number(proposal.changes?.length) || 0)
        });
        if (!versionResult?.ok || !global.applyDLegalProjectAggregateMutation?.(versionResult)) {
            global.alert(versionResult?.error?.message || 'Không thể lưu Kế hoạch gốc/Revision.');
            return;
        }
        global.selectProject?.(project.id);
    }

    function discardProposal(project, proposalId) {
        if (!requireScheduleManageAccess()) return;
        project.schedule = project.schedule || {};
        project.schedule.proposals = (project.schedule.proposals || []).filter(item => String(item?.id) !== String(proposalId));
        global.saveProjectsState?.();
        global.selectProject?.(project.id);
    }

    function renderProposalCard(proposal, editable) {
        const changes = (proposal?.changes || []).slice(0, 4).map(change => `
            <li><strong>${escapeHtml(change.name || uiText('projectWorkflow.procedureStep', `Thủ tục ${change.stepId}`, { step: change.stepId }))}</strong><span>${escapeHtml(change.before)} → ${escapeHtml(change.after)}</span></li>
        `).join('');
        const extraCount = Math.max(0, (proposal?.changes || []).length - 4);
        const title = proposal?.type === 'forecast_adjustment'
            ? uiText('projectWorkflow.plan.forecastProposal', 'Đề xuất điều chỉnh theo thực tế')
            : uiText('projectWorkflow.plan.templateProposal', 'Đề xuất từ mẫu tiến độ');
        const actions = editable
            ? `<div class="plan-proposal-actions"><button type="button" class="action-btn-custom" data-plan-action="discard-proposal" data-proposal-id="${escapeHtml(proposal.id)}">${escapeHtml(uiText('projectWorkflow.plan.dismissProposal', 'Bỏ qua'))}</button><button type="button" class="action-btn-custom primary" data-plan-action="accept-proposal" data-proposal-id="${escapeHtml(proposal.id)}">${escapeHtml(uiText('projectWorkflow.plan.reviewAccept', 'Xem và chấp nhận'))}</button></div>`
            : `<p class="plan-proposal-readonly">${escapeHtml(uiText('projectWorkflow.plan.proposalReadOnly', 'Chỉ người có quyền quản lý lịch mới có thể chấp nhận hoặc bỏ qua đề xuất này.'))}</p>`;
        return `<section class="plan-proposal-card" aria-label="${escapeHtml(title)}">
            <div><strong>${escapeHtml(title)}</strong><p>${escapeHtml(proposal?.reason || uiText('projectWorkflow.plan.proposalConfirmation', 'Bạn cần xem và xác nhận trước khi tạo phiên bản kế hoạch mới.'))}</p></div>
            ${changes ? `<ul class="plan-proposal-changes">${changes}${extraCount ? `<li><span>${escapeHtml(uiText('projectWorkflow.plan.moreSteps', `… và ${extraCount} bước khác`, { count: extraCount }))}</span></li>` : ''}</ul>` : ''}
            ${actions}
        </section>`;
    }

    function renderTemplateSuggestionCard(editable) {
        const actions = editable
            ? `<div class="plan-proposal-actions"><button type="button" class="action-btn-custom primary" data-plan-action="template-proposal"><i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i> ${escapeHtml(uiText('projectWorkflow.plan.useTemplate', 'Dùng mẫu làm gợi ý'))}</button><button type="button" class="action-btn-custom" data-plan-action="manual-plan">${escapeHtml(uiText('projectWorkflow.plan.manual', 'Tự lập kế hoạch'))}</button></div>`
            : `<p class="plan-proposal-readonly">${escapeHtml(uiText('projectWorkflow.plan.suggestionReadOnly', 'Bạn có thể xem lịch; cần quyền quản lý lịch để tạo đề xuất hoặc tự lập kế hoạch.'))}</p>`;
        return `<section class="plan-proposal-card plan-proposal-card--suggestion">
            <div><strong>${escapeHtml(uiText('projectWorkflow.plan.noPlan', 'Chưa có kế hoạch'))}</strong><p>${escapeHtml(uiText('projectWorkflow.plan.noPlanDescription', 'Dùng mẫu để tạo một đề xuất có thể xem trước, hoặc tự lập lịch trong phần Lịch. Không lựa chọn nào tự ghi đè dữ liệu hiện có.'))}</p></div>
            ${actions}
        </section>`;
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

    function commitPlan(project, Engine, reasonOverride) {
        if (!requireScheduleManageAccess()) return null;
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
            host.innerHTML = `<section class="project-schedule-panel"><h3>${escapeHtml(uiText('projectWorkflow.plan.title', 'So sánh kế hoạch gốc và điều chỉnh'))}</h3><p class="schedule-error">${escapeHtml(error.message || 'Không thể tính lịch.')}</p></section>`;
            return;
        }
        const plans = legacyPlans(project);
        const { baseline, latestRevision } = projectScheduleComparisonPlans(project, plans);
        const latest = latestRevision || baseline;
        const draft = hasDraft(project);
        const editable = canManageSchedule();
        const workflowManaged = typeof global.saveStepScheduleDraft === 'function';
        const hasWorkItemPlan = Number(project.schedule?.workItemScheduleRevision || 0) > 0;
        const allActual = completedFinish(project, schedule.tasks);
        const headerSummary = latest
            ? `${escapeHtml(uiText('projectWorkflow.plan.deadlineFor', 'Hạn theo'))} ${escapeHtml(planDisplayName(latest))}: <strong>${formatDate(latest.projectFinish)}</strong> · ${escapeHtml(allActual ? uiText('projectWorkflow.plan.actualCompletion', 'Thực tế hoàn thành') : uiText('projectWorkflow.plan.forecast', 'Dự báo tạm tính'))}: <strong>${formatDate(allActual || schedule.forecastProjectFinish)}</strong>`
            : hasWorkItemPlan
                ? uiText('projectWorkflow.plan.deadlinesManaged', `Kế hoạch deadline đang được quản lý tại từng thủ tục · Dự báo tạm tính: ${formatDate(schedule.forecastProjectFinish)}`, { date: formatDate(schedule.forecastProjectFinish) })
                : uiText('projectWorkflow.plan.notSavedForecast', `Chưa có kế hoạch đã lưu · Dự báo tạm tính: ${formatDate(schedule.forecastProjectFinish)}`, { date: formatDate(schedule.forecastProjectFinish) });
        const comparisonDelta = baseline && latestRevision
            ? workingDaysBetween(schedule.calendar, baseline.projectFinish, latestRevision.projectFinish, global.ProjectScheduleEngine)
            : 0;
        const comparisonPercent = baseline && latestRevision
            ? Math.round((comparisonDelta / Math.max(1, Number(baseline.projectDurationWorkingDays) || 1)) * 100)
            : 0;
        const comparisonText = !baseline
            ? uiText('projectWorkflow.plan.comparisonStart', 'Lưu Kế hoạch gốc để bắt đầu so sánh.')
            : !latestRevision
                ? uiText('projectWorkflow.plan.noRevision', 'Chưa có kế hoạch điều chỉnh')
                : comparisonDelta > 0
                    ? uiText('projectWorkflow.plan.lateVariance', `trễ ${comparisonDelta} ngày (${comparisonPercent}%)`, { days: comparisonDelta, percent: comparisonPercent })
                    : comparisonDelta < 0
                        ? uiText('projectWorkflow.plan.earlyVariance', `sớm ${Math.abs(comparisonDelta)} ngày (${Math.abs(comparisonPercent)}%)`, { days: Math.abs(comparisonDelta), percent: Math.abs(comparisonPercent) })
                        : uiText('projectWorkflow.plan.onTimeVariance', 'đúng hạn (0%)');
        const comparisonState = comparisonDelta > 0 ? 'late' : 'on-time';
        const comparisons = `<span class="plan-variance ${comparisonState}">${latestRevision ? `<b>${escapeHtml(planDisplayName(latestRevision))}:</b> ` : ''}${escapeHtml(comparisonText)}</span>`;
        const draftProposal = pendingProposal(project);
        const latestOutcome = latest ? outcomeFor(latest, schedule, project) : null;
        const startupSuggestion = !plans.length && !hasWorkItemPlan && project.schedule?.planningChoice !== 'manual' && !draftProposal
            ? renderTemplateSuggestionCard(editable)
            : '';
        const proposalContent = draftProposal
            ? renderProposalCard(draftProposal, editable)
            : latestOutcome?.delta > 0
                ? `<section class="plan-proposal-card plan-proposal-card--late"><div><strong>${escapeHtml(uiText('projectWorkflow.plan.forecastProposal', 'Đề xuất điều chỉnh theo thực tế'))}</strong><p>${escapeHtml(uiText('projectWorkflow.plan.forecastAdjustment', `Dự báo hiện tại trễ ${latestOutcome.delta} ngày làm việc so với ${latest.name}.`, { days: latestOutcome.delta, name: planDisplayName(latest) }))} ${escapeHtml(uiText('projectWorkflow.plan.forecastAdjustmentDescription', 'Hệ thống chưa thay đổi lịch; hãy tạo đề xuất để xem các bước cần điều chỉnh.'))}</p></div>${editable ? `<div class="plan-proposal-actions"><button type="button" class="action-btn-custom primary" data-plan-action="forecast-proposal">${escapeHtml(uiText('projectWorkflow.plan.createForecastProposal', 'Tạo đề xuất điều chỉnh'))}</button></div>` : `<p class="plan-proposal-readonly">${escapeHtml(uiText('projectWorkflow.plan.scheduleManageRequired', 'Cần quyền quản lý lịch để tạo đề xuất điều chỉnh.'))}</p>`}</section>`
                : '';
        const historyContent = baseline
            ? renderProjectScheduleComparisonGantt(project, baseline, latestRevision)
            : `<div class="plan-empty-state"><i class="fa-regular fa-calendar-plus"></i><div><strong>${escapeHtml(hasWorkItemPlan ? uiText('projectWorkflow.plan.deadlineConfirmed', 'Kế hoạch deadline đã được chốt') : uiText('projectWorkflow.plan.notConfirmed', 'Chưa có kế hoạch được chốt'))}</strong><p>${escapeHtml(workflowManaged ? uiText('projectWorkflow.plan.managedHint', 'Dùng Sửa kế hoạch và Lưu lịch tại thủ tục đang mở để quản lý đồng thời lịch thủ tục và deadline từng đầu việc.') : uiText('projectWorkflow.plan.commitCurrent', 'Chốt lịch hiện tại thành Kế hoạch ban đầu để theo dõi các lần điều chỉnh và kết quả thực tế.'))}</p></div></div>`;
        const summaryContent = baseline ? `<div class="plan-summary ${latestRevision ? '' : 'plan-summary--baseline-only'}"><div><span>${escapeHtml(uiText('projectWorkflow.plan.baselineDeadline', 'Hạn Kế hoạch gốc'))}</span><strong>${formatDate(baseline.projectFinish)}</strong></div>${latestRevision ? `<div><span>${escapeHtml(uiText('projectWorkflow.plan.latestRevisionDeadline', 'Hạn Revision mới nhất'))}</span><strong>${formatDate(latestRevision.projectFinish)}</strong></div><div class="plan-variance-list"><span>${escapeHtml(uiText('projectWorkflow.plan.compareWithBaseline', 'So với Kế hoạch gốc'))}</span>${comparisons}</div>` : ''}</div>` : '';
        const planTools = workflowManaged
            ? `<span class="plan-draft-status">${escapeHtml(uiText('projectWorkflow.plan.toolsStoredAbove', 'Lưu tại thủ tục phía trên'))}</span>`
            : editable
                ? `<button type="button" class="action-btn-custom" data-plan-action="discard" ${draft ? '' : 'disabled'}>${escapeHtml(uiText('projectWorkflow.plan.cancelChanges', 'Hủy thay đổi'))}</button><button type="button" class="action-btn-custom primary" data-plan-action="save" ${draft || !plans.length ? '' : 'disabled'}><i class="fa-solid fa-floppy-disk"></i> ${escapeHtml(plans.length ? uiText('projectWorkflow.plan.save', 'Lưu kế hoạch') : uiText('projectWorkflow.plan.saveInitial', 'Lưu kế hoạch ban đầu'))}</button>`
                : '';

        host.innerHTML = `<section class="project-schedule-panel plan-history-panel">
            <div class="project-schedule-head"><div><h3>${escapeHtml(uiText('projectWorkflow.plan.title', 'So sánh kế hoạch gốc và điều chỉnh'))}</h3><p>${headerSummary}</p></div><div class="project-schedule-tools"><span class="plan-draft-status ${draft ? 'is-dirty' : ''}">${escapeHtml(draft ? uiText('projectWorkflow.plan.unsavedChanges', 'Có thay đổi chưa lưu') : (latestRevision ? uiText('projectWorkflow.plan.comparisonStatus', `Kế hoạch gốc + ${planDisplayName(latestRevision)}`, { name: planDisplayName(latestRevision) }) : baseline ? uiText('projectWorkflow.plan.baselineOnlyStatus', 'Chỉ có Kế hoạch gốc') : hasWorkItemPlan ? uiText('projectWorkflow.plan.deadlineConfirmed', 'Đã chốt deadline') : uiText('projectWorkflow.plan.noPlanStatus', 'Chưa chốt kế hoạch')))}</span>${planTools}</div></div>
            ${summaryContent}
            ${startupSuggestion}
            ${proposalContent}
            ${historyContent}
        </section>`;

        host.querySelector('[data-plan-action="discard"]')?.addEventListener('click', () => {
            if (!requireScheduleManageAccess()) return;
            project.schedule = project.schedule || {};
            project.schedule.draft = { startDates: {}, deadlines: {}, stepDurations: {}, stepAssignees: {}, workItemTargets: {}, adjustingSteps: {} };
            global.selectProject?.(project.id);
        });
        host.querySelector('[data-plan-action="save"]')?.addEventListener('click', async () => {
            commitPlan(project, Engine);
        });
        host.querySelector('[data-plan-action="template-proposal"]')?.addEventListener('click', () => {
            void createTemplateProposal(project, Engine);
        });
        host.querySelector('[data-plan-action="manual-plan"]')?.addEventListener('click', () => {
            if (!requireScheduleManageAccess()) return;
            project.schedule = project.schedule || {};
            project.schedule.planningChoice = 'manual';
            global.saveProjectsState?.();
            global.selectProject?.(project.id);
        });
        host.querySelector('[data-plan-action="forecast-proposal"]')?.addEventListener('click', () => {
            if (latest) createForecastAdjustmentProposal(project, latest, schedule);
        });
        host.querySelector('[data-plan-action="accept-proposal"]')?.addEventListener('click', event => {
            void acceptProposal(project, event.currentTarget.dataset.proposalId);
        });
        host.querySelector('[data-plan-action="discard-proposal"]')?.addEventListener('click', event => {
            discardProposal(project, event.currentTarget.dataset.proposalId);
        });
        host.querySelectorAll('.plan-clear-actual').forEach(button => button.addEventListener('click', () => {
            if (!requireEditAccess()) return;
            const stepId = button.dataset.stepId;
            if (!global.confirm(uiText('projectWorkflow.plan.clearActualConfirm', 'Xóa ngày thực tế của thủ tục này? Lịch sử kế hoạch không bị ảnh hưởng.'))) return;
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
