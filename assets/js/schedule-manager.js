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
        const date = parseLocalDate(value);
        if (!date) return value ? String(value) : '—';
        return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`;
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

    function canManageSchedule(projectId = '') {
        return global.canManageProjectSchedule?.(projectId) === true;
    }

    function requireScheduleManageAccess(projectId = '') {
        if (canManageSchedule(projectId)) return true;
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

    function parseLocalDate(value) {
        if (!value) return null;
        if (value instanceof Date && !isNaN(value.getTime())) return new Date(value.getFullYear(), value.getMonth(), value.getDate());
        const raw = String(value).trim();
        const isoMatch = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
        const displayMatch = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
        const match = isoMatch
            ? { year: Number(isoMatch[1]), month: Number(isoMatch[2]), day: Number(isoMatch[3]) }
            : displayMatch
                ? { year: Number(displayMatch[3]), month: Number(displayMatch[2]), day: Number(displayMatch[1]) }
                : null;
        if (!match) return null;
        const date = new Date(match.year, match.month - 1, match.day);
        return date.getFullYear() === match.year
            && date.getMonth() === match.month - 1
            && date.getDate() === match.day
            ? date
            : null;
    }

    function toIsoDateKey(value) {
        const date = parseLocalDate(value);
        if (!date) return '';
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    }

    function diffDays(d1, d2) {
        const utc1 = Date.UTC(d1.getFullYear(), d1.getMonth(), d1.getDate());
        const utc2 = Date.UTC(d2.getFullYear(), d2.getMonth(), d2.getDate());
        return Math.round((utc2 - utc1) / 86400000);
    }

    function addDays(date, days) {
        const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
        result.setDate(result.getDate() + days);
        return result;
    }

    function clampPercent(val) {
        return Math.max(0, Math.min(100, val));
    }

    function startOfWeek(date) {
        const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
        start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
        return start;
    }

    function endOfWeek(date) {
        return addDays(startOfWeek(date), 6);
    }

    function getMonthLabel(date) {
        return `Tháng ${date.getMonth() + 1}/${date.getFullYear()}`;
    }

    function getDayLabel(date) {
        const dayNames = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
        return dayNames[date.getDay()];
    }

    function formatGanttDate(date) {
        if (!date) return '—';
        if (typeof date === 'string') return formatDate(date);
        const day = String(date.getDate()).padStart(2, '0');
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const year = date.getFullYear();
        return `${day}/${month}/${year}`;
    }

    function buildVietnamHolidayMap(years) {
        const map = new Map();
        years.forEach(year => {
            map.set(`${year}-01-01`, 'Tết Dương lịch');
            map.set(`${year}-04-30`, 'Ngày Giải phóng miền Nam');
            map.set(`${year}-05-01`, 'Ngày Quốc tế Lao động');
            map.set(`${year}-09-02`, 'Quốc khánh');
            map.set(`${year}-09-03`, 'Nghỉ Quốc khánh');
        });
        const lunar = {
            2026: [['2026-02-16','Nghỉ Tết'],['2026-02-17','Tết Nguyên đán'],['2026-02-18','Nghỉ Tết'],['2026-02-19','Nghỉ Tết'],['2026-02-20','Nghỉ Tết'],['2026-04-26','Giỗ Tổ Hùng Vương']],
            2027: [['2027-02-05','Nghỉ Tết'],['2027-02-06','Tết Nguyên đán'],['2027-02-07','Nghỉ Tết'],['2027-02-08','Nghỉ Tết'],['2027-02-09','Nghỉ Tết'],['2027-04-16','Giỗ Tổ Hùng Vương']]
        };
        years.forEach(y => (lunar[y] || []).forEach(([d, n]) => map.set(d, n)));
        return map;
    }

    function resolveStepTitle(project, taskId, rawName) {
        if (rawName && !/^Bước\s+\d+$/i.test(String(rawName).trim())) {
            return String(rawName).trim();
        }
        if (rawName === '') {
            return uiText('projectWorkflow.plan.stepFallback', `Bước ${taskId}`, { id: taskId });
        }
        const steps = typeof global.getTrackerSteps === 'function' ? global.getTrackerSteps(project) : [];
        const matched = steps.find(s => String(s.id) === String(taskId));
        if (matched) {
            const title = typeof global.getTrackerStepTitle === 'function'
                ? global.getTrackerStepTitle(matched)
                : (matched.title || matched.name);
            if (title && !/^Bước\s+\d+$/i.test(String(title).trim())) return String(title).trim();
        }
        const catalog = global.dLegalProjectWorkflowCatalog;
        if (catalog?.steps) {
            const stepDef = catalog.steps.find(s => String(s.id) === String(taskId));
            if (stepDef?.title) return stepDef.title;
        }
        return rawName || uiText('projectWorkflow.plan.stepFallback', `Bước ${taskId}`, { id: taskId });
    }

    let scheduleGanttScale = 'day';
    try {
        const savedScale = localStorage.getItem('schedule_comparison_gantt_scale');
        if (['day', 'week', 'month'].includes(savedScale)) scheduleGanttScale = savedScale;
    } catch (_) {}

    function initScheduleGanttPan(wrap) {
        if (!wrap) return;
        let isPanning = false;
        let startX = 0;
        let startScrollLeft = 0;

        const stopPan = () => {
            if (!isPanning) return;
            isPanning = false;
            wrap.classList.remove('is-panning');
        };

        wrap.onpointerdown = event => {
            if (event.button !== 0 || event.target.closest('button, input, select, a, .plan-clear-actual')) return;
            isPanning = true;
            startX = event.clientX;
            startScrollLeft = wrap.scrollLeft;
            wrap.classList.add('is-panning');
            wrap.setPointerCapture?.(event.pointerId);
        };

        wrap.onpointermove = event => {
            if (!isPanning) return;
            event.preventDefault();
            wrap.scrollLeft = startScrollLeft - (event.clientX - startX);
        };

        wrap.onpointerup = stopPan;
        wrap.onpointercancel = stopPan;
        wrap.onlostpointercapture = stopPan;

        wrap.onwheel = event => {
            if (Math.abs(event.deltaX) > 0) return;
            if (event.shiftKey || Math.abs(event.deltaY) > 0) {
                wrap.scrollLeft += event.deltaY;
            }
        };
    }

    const selectedComparisonRevisionByProject = new Map();

    function renderProjectScheduleComparisonGantt(project, baseline, latestRevision, metaSummaryHtml = '') {
        if (!baseline) return '';
        const plans = getConfirmedProjectSchedulePlans(project);
        const revisions = plans.filter(plan => plan.kind === 'revision' || Number(plan.version) > 0);
        const selectedRevKey = selectedComparisonRevisionByProject.get(String(project.id));
        const activeRevision = (selectedRevKey
            ? revisions.find(r => String(r.id || r.version) === String(selectedRevKey))
            : null) || latestRevision || revisions.at(-1) || null;

        const baselineTasks = new Map((baseline.tasks || []).map(task => [String(task.id), task]));
        const revisionTasks = new Map((activeRevision?.tasks || []).map(task => [String(task.id), task]));
        const taskIds = [...new Set([...baselineTasks.keys(), ...revisionTasks.keys()])];
        if (!taskIds.length) {
            return `<div class="plan-empty-state">${escapeHtml(uiText('projectWorkflow.plan.noProcedure', 'Chưa có thủ tục để hiển thị.'))}</div>`;
        }

        const allDates = [];
        taskIds.forEach(id => {
            const b = baselineTasks.get(id);
            const r = revisionTasks.get(id);
            if (b?.plannedStart) allDates.push(parseLocalDate(b.plannedStart));
            if (b?.plannedFinish) allDates.push(parseLocalDate(b.plannedFinish));
            if (r?.plannedStart) allDates.push(parseLocalDate(r.plannedStart));
            if (r?.plannedFinish) allDates.push(parseLocalDate(r.plannedFinish));
        });
        const validDates = allDates.filter(Boolean);
        const today = parseLocalDate(vietnamToday()) || new Date();
        const fallbackMin = addDays(today, -7);
        const ganttMin = validDates.length ? new Date(Math.min(...validDates.map(d => d.getTime()))) : fallbackMin;
        const ganttMax = validDates.length ? new Date(Math.max(...validDates.map(d => d.getTime()))) : addDays(fallbackMin, 120);

        const scale = ['day', 'week', 'month'].includes(scheduleGanttScale) ? scheduleGanttScale : 'day';
        const startOfMonth = d => new Date(d.getFullYear(), d.getMonth(), 1);
        const endOfMonth = d => new Date(d.getFullYear(), d.getMonth() + 1, 0);

        let ganttRangeStart, ganttRangeEnd, ganttCellWidth;
        if (scale === 'month') {
            ganttRangeStart = startOfMonth(ganttMin);
            ganttRangeEnd = endOfMonth(ganttMax);
            ganttCellWidth = 144;
        } else if (scale === 'week') {
            ganttRangeStart = startOfWeek(ganttMin);
            ganttRangeEnd = endOfWeek(ganttMax);
            ganttCellWidth = 92;
        } else {
            ganttRangeStart = startOfWeek(ganttMin);
            ganttRangeEnd = endOfWeek(ganttMax);
            ganttCellWidth = 28;
        }

        const ganttTimelineDaySpan = Math.max(1, diffDays(ganttRangeStart, addDays(ganttRangeEnd, 1)));
        const holidayYears = [ganttRangeStart.getFullYear(), ganttRangeEnd.getFullYear(), ganttRangeEnd.getFullYear() + 1];
        const holidayMap = buildVietnamHolidayMap(holidayYears);
        const isWeekend = d => d.getDay() === 0 || d.getDay() === 6;
        const toDateKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        const getHolidayName = d => holidayMap.get(toDateKey(d)) || '';

        const getIsoWeek = date => {
            const value = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
            const day = value.getUTCDay() || 7;
            value.setUTCDate(value.getUTCDate() + 4 - day);
            const yearStart = new Date(Date.UTC(value.getUTCFullYear(), 0, 1));
            return Math.ceil((((value - yearStart) / 86400000) + 1) / 7);
        };

        const ganttPeriods = [];
        if (scale === 'month') {
            for (let cursor = new Date(ganttRangeStart); cursor <= ganttRangeEnd; cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1)) {
                const isCurrentMonth = cursor.getFullYear() === today.getFullYear() && cursor.getMonth() === today.getMonth();
                ganttPeriods.push({
                    start: cursor,
                    end: endOfMonth(cursor),
                    label: `Tháng ${cursor.getMonth() + 1}`,
                    detail: String(cursor.getFullYear()),
                    className: isCurrentMonth ? 'today' : '',
                    holiday: ''
                });
            }
        } else if (scale === 'week') {
            for (let cursor = new Date(ganttRangeStart); cursor <= ganttRangeEnd; cursor = addDays(cursor, 7)) {
                const weekEnd = addDays(cursor, 6);
                const isCurrentWeek = today >= cursor && today <= weekEnd;
                ganttPeriods.push({
                    start: cursor,
                    end: weekEnd,
                    label: `Tuần ${getIsoWeek(cursor)}`,
                    detail: `${String(cursor.getDate()).padStart(2, '0')}/${String(cursor.getMonth() + 1).padStart(2, '0')}`,
                    className: isCurrentWeek ? 'today' : '',
                    holiday: ''
                });
            }
        } else {
            for (let cursor = new Date(ganttRangeStart); cursor <= ganttRangeEnd; cursor = addDays(cursor, 1)) {
                const holiday = getHolidayName(cursor);
                const weekend = isWeekend(cursor);
                const isTodayDate = diffDays(cursor, today) === 0;
                const periodClasses = [];
                if (weekend) periodClasses.push('weekend');
                if (holiday) periodClasses.push('holiday');
                if (isTodayDate) periodClasses.push('today');

                ganttPeriods.push({
                    start: cursor,
                    end: cursor,
                    label: getDayLabel(cursor),
                    detail: String(cursor.getDate()),
                    className: periodClasses.join(' '),
                    holiday: holiday || ''
                });
            }
        }

        const ganttDayCount = ganttPeriods.length;
        const ganttTodayVisible = today >= ganttRangeStart && today <= ganttRangeEnd;
        const ganttDatePercent = date => {
            if (!(date instanceof Date) || Number.isNaN(date.getTime())) return 0;
            if (date <= ganttRangeStart) return 0;
            const rangeEndExclusive = addDays(ganttRangeEnd, 1);
            if (date >= rangeEndExclusive) return 100;
            // Treat each period as a half-open interval [start, end + 1 day).
            // This keeps a day-scale "today" marker centered in the current day
            // instead of falling into the following column at noon.
            const periodIndex = ganttPeriods.findIndex(period => date < addDays(period.end, 1));
            if (periodIndex < 0) return 100;
            const period = ganttPeriods[periodIndex];
            const periodSpan = Math.max(1, diffDays(period.start, addDays(period.end, 1)));
            const offset = Math.max(0, Math.min(periodSpan, (date.getTime() - period.start.getTime()) / DAY_MS));
            return clampPercent(((periodIndex + (offset / periodSpan)) / ganttPeriods.length) * 100);
        };
        const ganttBarCoordinates = (start, finish) => {
            if (!(start instanceof Date) || !(finish instanceof Date) || finish < start) {
                return { left: 0, width: 0, visible: false };
            }
            const clippedStart = start < ganttRangeStart ? ganttRangeStart : start;
            const clippedFinish = finish > ganttRangeEnd ? ganttRangeEnd : finish;
            if (clippedFinish < clippedStart) return { left: 0, width: 0, visible: false };
            const left = ganttDatePercent(clippedStart);
            const end = ganttDatePercent(addDays(clippedFinish, 1));
            return {
                left,
                width: Math.max(1.5, Math.min(100 - left, end - left)),
                visible: true,
            };
        };
        const ganttTodayOffset = ganttDatePercent(new Date(today.getTime() + (DAY_MS / 2)));

        const ganttMonthGroups = scale === 'month'
            ? ganttPeriods.reduce((groups, period) => {
                const key = String(period.start.getFullYear());
                const lastGroup = groups[groups.length - 1];
                if (lastGroup && lastGroup.key === key) {
                    lastGroup.span += 1;
                } else {
                    groups.push({ key, label: `Năm ${period.start.getFullYear()}`, span: 1, start: period.start });
                }
                return groups;
            }, [])
            : ganttPeriods.reduce((groups, period) => {
                const key = `${period.start.getFullYear()}-${period.start.getMonth()}`;
                const lastGroup = groups[groups.length - 1];
                if (lastGroup && lastGroup.key === key) {
                    lastGroup.span += 1;
                } else {
                    groups.push({ key, label: getMonthLabel(period.start), span: 1, start: period.start });
                }
                return groups;
            }, []).map(group => {
                if (scale === 'day' && group.span < 4) {
                    group.label = `T${group.start.getMonth() + 1}`;
                } else if (scale === 'day' && group.span < 7) {
                    group.label = `Th. ${group.start.getMonth() + 1}/${group.start.getFullYear()}`;
                }
                return group;
            });

        const rowsData = taskIds.map((taskId, index) => {
            const baselineTask = baselineTasks.get(taskId);
            const revisionTask = revisionTasks.get(taskId);
            const displayTask = revisionTask || baselineTask || {};
            const taskName = resolveStepTitle(project, taskId, displayTask.name);
            const changed = Boolean(activeRevision) && (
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
            const changeBadge = activeRevision
                ? `<span class="plan-comparison-change ${changed ? 'is-changed' : ''}"><i class="fa-solid ${changed ? 'fa-arrow-right-arrow-left' : 'fa-check'}" aria-hidden="true"></i>${escapeHtml(changed ? uiText('projectWorkflow.plan.changed', 'Có thay đổi') : uiText('projectWorkflow.plan.unchanged', 'Không đổi'))}</span>`
                : '';

            // Baseline coordinates
            let bLeft = 0, bWidth = 0, bDays = 0, bStart = null, bFinish = null, bVisible = false;
            if (baselineTask?.plannedStart && baselineTask?.plannedFinish) {
                bStart = parseLocalDate(baselineTask.plannedStart);
                bFinish = parseLocalDate(baselineTask.plannedFinish);
                if (bStart && bFinish) {
                    const coordinates = ganttBarCoordinates(bStart, bFinish);
                    bLeft = coordinates.left;
                    bWidth = coordinates.width;
                    bVisible = coordinates.visible;
                    bDays = Math.max(1, Number(baselineTask.durationWorkingDays) || diffDays(bStart, bFinish) + 1);
                }
            }

            // Revision coordinates
            let rLeft = 0, rWidth = 0, rDays = 0, rStart = null, rFinish = null, rVisible = false;
            if (revisionTask?.plannedStart && revisionTask?.plannedFinish) {
                rStart = parseLocalDate(revisionTask.plannedStart);
                rFinish = parseLocalDate(revisionTask.plannedFinish);
                if (rStart && rFinish) {
                    const coordinates = ganttBarCoordinates(rStart, rFinish);
                    rLeft = coordinates.left;
                    rWidth = coordinates.width;
                    rVisible = coordinates.visible;
                    rDays = Math.max(1, Number(revisionTask.durationWorkingDays) || diffDays(rStart, rFinish) + 1);
                }
            }

            return {
                taskId, index, taskName, changed, actual, actualText, canClearActual, changeBadge,
                baselineTask, bStart, bFinish, bLeft, bWidth, bDays, bVisible,
                revisionTask, rStart, rFinish, rLeft, rWidth, rDays, rVisible
            };
        });

        const activeRevisionName = activeRevision ? planDisplayName(activeRevision) : uiText('projectWorkflow.plan.noRevision', 'Chưa có kế hoạch điều chỉnh');
        const taskCount = rowsData.length;
        return `<div class="plan-comparison-gantt-container">
            <div class="tracker-chart-gantt-topbar plan-comparison-gantt-topbar">
                ${metaSummaryHtml ? `<div class="plan-comparison-meta-summary">${metaSummaryHtml}</div>` : ''}
                <div class="plan-comparison-controls">
                    <div class="plan-comparison-scale-group" role="group" aria-label="${escapeHtml(uiText('projectWorkflow.plan.timeScale', 'Thang đo'))}">
                        <span class="plan-comparison-scale-label"><i class="fa-solid fa-calendar-days" aria-hidden="true"></i> ${escapeHtml(uiText('projectWorkflow.plan.timeScaleLabel', 'Thang đo:'))}</span>
                        <div class="plan-gantt-scale-pills">
                            <button type="button" class="plan-gantt-scale-pill ${scale === 'day' ? 'is-active' : ''}" data-schedule-scale="day">${escapeHtml(uiText('projectWorkflow.plan.scaleDay', 'Ngày'))}</button>
                            <button type="button" class="plan-gantt-scale-pill ${scale === 'week' ? 'is-active' : ''}" data-schedule-scale="week">${escapeHtml(uiText('projectWorkflow.plan.scaleWeek', 'Tuần'))}</button>
                            <button type="button" class="plan-gantt-scale-pill ${scale === 'month' ? 'is-active' : ''}" data-schedule-scale="month">${escapeHtml(uiText('projectWorkflow.plan.scaleMonth', 'Tháng'))}</button>
                        </div>
                    </div>
                    <div class="tracker-chart-gantt-legend">
                        <span><i class="plan-comparison-legend-bar is-baseline" aria-hidden="true"></i> ${escapeHtml(uiText('projectWorkflow.plan.comparisonBaseline', 'Kế hoạch gốc'))}</span>
                        <span><i class="plan-comparison-legend-bar is-revision" aria-hidden="true"></i> ${escapeHtml(activeRevisionName)}</span>
                    </div>
                </div>
            </div>
            <div class="tracker-chart-gantt-wrap plan-comparison-gantt-wrap" tabindex="0" role="region" aria-label="${escapeHtml(uiText('projectWorkflow.plan.ganttComparison', 'Gantt so sánh Kế hoạch gốc và Điều chỉnh'))}">
                <div class="tracker-chart-gantt-table plan-comparison-gantt-table gantt-scale-${scale}" style="--gantt-day-count:${ganttDayCount};--gantt-day-min:${ganttCellWidth}px;--gantt-time-width:${ganttDayCount * ganttCellWidth}px;--gantt-today-offset:${ganttTodayOffset}%;--gantt-task-count:${taskCount};">
                    <div class="tracker-chart-gantt-head project">${escapeHtml(uiText('projectWorkflow.plan.stt', 'STT'))}</div>
                    <div class="tracker-chart-gantt-head tasks">${escapeHtml(uiText('projectWorkflow.plan.procedure', 'Thủ tục'))}</div>
                    <div class="tracker-chart-gantt-head duration">${escapeHtml(uiText('projectWorkflow.plan.workingDaysShort', 'Số ngày'))}</div>
                    <div class="tracker-chart-gantt-head start">${escapeHtml(uiText('projectWorkflow.plan.start', 'Bắt đầu'))}</div>
                    <div class="tracker-chart-gantt-head finish">${escapeHtml(uiText('projectWorkflow.plan.finish', 'Kết thúc'))}</div>
                <div class="tracker-chart-gantt-head timeline">
                    <div class="tracker-chart-gantt-months">
                        ${ganttMonthGroups.map(group => `<span style="grid-column: span ${group.span};">${escapeHtml(group.label)}</span>`).join('')}
                    </div>
                    <div class="tracker-chart-gantt-days">
                        ${ganttPeriods.map(period => `
                            <span class="${period.className}" title="${escapeHtml(period.holiday || `${formatGanttDate(period.start)} - ${formatGanttDate(period.end)}`)}">
                                <b>${escapeHtml(period.label)}</b>
                                <em>${escapeHtml(period.detail)}</em>
                            </span>
                        `).join('')}
                    </div>
                </div>

                <div class="tracker-chart-gantt-project plan-comparison-col">
                    ${rowsData.map(r => `
                        <div class="plan-comparison-dual-cell plan-comparison-dual-cell--stt">
                            <span>${r.index + 1}</span>
                        </div>
                    `).join('')}
                </div>

                <div class="tracker-chart-gantt-tasks plan-comparison-col">
                    ${rowsData.map(r => `
                        <div class="plan-comparison-dual-cell plan-comparison-dual-cell--task">
                            <strong title="${escapeHtml(r.taskName)}">${escapeHtml(r.taskName)}</strong>
                            <div class="plan-comparison-task-sub">
                                <small>${escapeHtml(r.actualText)}</small>
                                ${r.canClearActual ? `<button type="button" class="plan-clear-actual" data-step-id="${escapeHtml(r.taskId)}">${escapeHtml(uiText('projectWorkflow.plan.clearActual', 'Xóa ngày'))}</button>` : ''}
                                ${r.changeBadge}
                            </div>
                        </div>
                    `).join('')}
                </div>

                <div class="tracker-chart-gantt-meta duration plan-comparison-col">
                    ${rowsData.map(r => `
                        <div class="plan-comparison-dual-cell plan-comparison-dual-cell--meta">
                            <span class="plan-meta-lane is-baseline" title="KH gốc">${r.bDays ? `${r.bDays} ngày` : '—'}</span>
                            <span class="plan-meta-lane is-revision" title="${escapeHtml(activeRevisionName)}">${activeRevision ? (r.rDays ? `${r.rDays} ngày` : '—') : '—'}</span>
                        </div>
                    `).join('')}
                </div>

                <div class="tracker-chart-gantt-meta start plan-comparison-col">
                    ${rowsData.map(r => `
                        <div class="plan-comparison-dual-cell plan-comparison-dual-cell--meta">
                            <span class="plan-meta-lane is-baseline" title="KH gốc: Bắt đầu">${formatGanttDate(r.bStart)}</span>
                            <span class="plan-meta-lane is-revision" title="${escapeHtml(activeRevisionName)}: Bắt đầu">${activeRevision ? formatGanttDate(r.rStart) : '—'}</span>
                        </div>
                    `).join('')}
                </div>

                <div class="tracker-chart-gantt-meta finish plan-comparison-col">
                    ${rowsData.map(r => `
                        <div class="plan-comparison-dual-cell plan-comparison-dual-cell--meta">
                            <span class="plan-meta-lane is-baseline" title="KH gốc: Kết thúc">${formatGanttDate(r.bFinish)}</span>
                            <span class="plan-meta-lane is-revision" title="${escapeHtml(activeRevisionName)}: Kết thúc">${activeRevision ? formatGanttDate(r.rFinish) : '—'}</span>
                        </div>
                    `).join('')}
                </div>

                <div class="tracker-chart-gantt-bars plan-comparison-bars-col">
                    <div class="tracker-chart-gantt-calendar-bg">
                        ${ganttPeriods.map(period => `<span class="${period.className}" title="${escapeHtml(period.holiday || '')}"></span>`).join('')}
                    </div>
                    ${ganttTodayVisible ? '<div class="tracker-chart-gantt-today-line" aria-hidden="true"></div>' : ''}
                    ${rowsData.map(r => {
                        const baselineTitle = r.bStart ? `KH gốc · ${r.taskName} · ${r.bDays} ngày (${formatGanttDate(r.bStart)} → ${formatGanttDate(r.bFinish)})` : 'KH gốc: Chưa đặt';
                        const revisionTitle = activeRevision ? (r.rStart ? `${activeRevisionName} · ${r.taskName} · ${r.rDays} ngày (${formatGanttDate(r.rStart)} → ${formatGanttDate(r.rFinish)})` : `${activeRevisionName}: Chưa đặt`) : 'Chưa có kế hoạch điều chỉnh';
                        return `
                            <div class="plan-comparison-dual-bar-row">
                                <div class="plan-comparison-bar-lane is-baseline">
                                    ${r.bStart && r.bVisible ? `
                                        <div class="tracker-chart-gantt-bar is-baseline" data-plan-version="${baseline.version}" style="--left:${r.bLeft.toFixed(4)}%;--width:${r.bWidth.toFixed(4)}%;--fill:100%;" title="${escapeHtml(baselineTitle)}" aria-label="${escapeHtml(baselineTitle)}">
                                            <i aria-hidden="true"></i>
                                            <span>${escapeHtml(uiText('projectWorkflow.plan.versionOriginal', 'KH gốc'))} (${escapeHtml(uiText('projectWorkflow.plan.workingDays', `${r.bDays} ngày làm việc`, { count: r.bDays }))})</span>
                                        </div>
                                    ` : '<span class="plan-comparison-missing">—</span>'}
                                </div>
                                <div class="plan-comparison-bar-lane is-revision">
                                    ${activeRevision ? (r.rStart && r.rVisible ? `
                                        <div class="tracker-chart-gantt-bar is-revision ${r.changed ? 'is-changed' : ''}" data-plan-version="${activeRevision.version}" style="--left:${r.rLeft.toFixed(4)}%;--width:${r.rWidth.toFixed(4)}%;--fill:100%;" title="${escapeHtml(revisionTitle)}" aria-label="${escapeHtml(revisionTitle)}">
                                            <i aria-hidden="true"></i>
                                            <span>${escapeHtml(activeRevisionName)} (${escapeHtml(uiText('projectWorkflow.plan.workingDays', `${r.rDays} ngày làm việc`, { count: r.rDays }))})</span>
                                        </div>
                                    ` : '<span class="plan-comparison-missing">—</span>') : `
                                        <span class="plan-comparison-empty-lane">${escapeHtml(uiText('projectWorkflow.plan.noRevision', 'Chưa có kế hoạch điều chỉnh'))}</span>
                                    `}
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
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
        if (!requireScheduleManageAccess(project.id)) return;
        const Template = global.DLegalScheduleTemplate;
        const loadTemplate = global.dLegalCloudStore?.getDefaultScheduleTemplate;
        if (!Template?.instantiateScheduleTemplate || typeof loadTemplate !== 'function') {
            global.alert('Mẫu tiến độ chưa sẵn sàng. Vui lòng tải lại trang và thử lại.');
            return;
        }
        const anchorInput = String(global.prompt('Ngày bắt đầu dự kiến của Bước mốc neo (dd/MM/yyyy):', formatDate(vietnamToday())) || '').trim();
        const anchorDate = toIsoDateKey(anchorInput);
        if (!anchorDate) {
            if (anchorInput) global.alert('Vui lòng nhập ngày theo định dạng dd/MM/yyyy.');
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
        if (!requireScheduleManageAccess(project.id)) return;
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
        if (!requireScheduleManageAccess(project.id)) return;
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
            setAsBaseline: versionIntent.setAsBaseline === true,
            directChangeCount: Math.max(1, Number(proposal.changes?.length) || 0)
        });
        if (!versionResult?.ok || !global.applyDLegalProjectAggregateMutation?.(versionResult)) {
            global.alert(versionResult?.error?.message || 'Không thể lưu Kế hoạch gốc/Revision.');
            return;
        }
        global.selectProject?.(project.id);
    }

    function discardProposal(project, proposalId) {
        if (!requireScheduleManageAccess(project.id)) return;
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
        if (!requireScheduleManageAccess(project.id)) return null;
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
        const editable = canManageSchedule(project.id);
        const workflowManaged = typeof global.saveStepScheduleDraft === 'function';
        const hasWorkItemPlan = Number(project.schedule?.workItemScheduleRevision || 0) > 0;
        const allActual = completedFinish(project, schedule.tasks);
        const statusLabel = draft
            ? uiText('projectWorkflow.plan.unsavedChanges', 'Có thay đổi chưa lưu')
            : (latestRevision
                ? uiText('projectWorkflow.plan.comparisonStatus', `Kế hoạch gốc + ${planDisplayName(latestRevision)}`, { name: planDisplayName(latestRevision) })
                : (baseline
                    ? uiText('projectWorkflow.plan.baselineOnlyStatus', 'Chỉ có Kế hoạch gốc')
                    : (hasWorkItemPlan
                        ? uiText('projectWorkflow.plan.deadlineConfirmed', 'Đã chốt deadline')
                        : uiText('projectWorkflow.plan.notSavedForecast', `Chưa có kế hoạch · Dự báo tạm tính: ${formatDate(schedule.forecastProjectFinish)}`, { date: formatDate(schedule.forecastProjectFinish) }))));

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
        const draftProposal = pendingProposal(project);
        const latestOutcome = latest ? outcomeFor(latest, schedule, project) : null;
        const startupSuggestion = '';
        const proposalContent = draftProposal
            ? renderProposalCard(draftProposal, editable)
            : latestOutcome?.delta > 0
                ? `<div class="plan-proposal-compact-strip">
                    <div class="plan-proposal-strip-text">
                        <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>
                        <strong>${escapeHtml(uiText('projectWorkflow.plan.forecastProposal', 'Đề xuất điều chỉnh theo thực tế:'))}</strong>
                        <span>${escapeHtml(uiText('projectWorkflow.plan.forecastAdjustment', `Dự báo hiện tại trễ ${latestOutcome.delta} ngày làm việc so với ${planDisplayName(latest)}.`, { days: latestOutcome.delta, name: planDisplayName(latest) }))} ${escapeHtml(uiText('projectWorkflow.plan.forecastAdjustmentDescription', 'Hệ thống chưa thay đổi lịch; hãy tạo đề xuất để xem các bước cần điều chỉnh.'))}</span>
                    </div>
                    ${editable ? `<div class="plan-proposal-actions"><button type="button" class="action-btn-custom primary btn-sm plan-proposal-btn" data-plan-action="forecast-proposal"><i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i> ${escapeHtml(uiText('projectWorkflow.plan.createForecastProposal', 'Tạo đề xuất điều chỉnh'))}</button></div>` : `<p class="plan-proposal-readonly">${escapeHtml(uiText('projectWorkflow.plan.scheduleManageRequired', 'Cần quyền quản lý lịch để tạo đề xuất.'))}</p>`}
                </div>`
                : '';

        const planTools = workflowManaged
            ? `<span class="plan-draft-status">${escapeHtml(uiText('projectWorkflow.plan.toolsStoredAbove', 'Lưu tại thủ tục phía trên'))}</span>`
            : editable
                ? `<button type="button" class="action-btn-custom" data-plan-action="discard" ${draft ? '' : 'disabled'}>${escapeHtml(uiText('projectWorkflow.plan.cancelChanges', 'Hủy thay đổi'))}</button><button type="button" class="action-btn-custom primary" data-plan-action="save" ${draft || !plans.length ? '' : 'disabled'}><i class="fa-solid fa-floppy-disk"></i> ${escapeHtml(plans.length ? uiText('projectWorkflow.plan.save', 'Lưu kế hoạch') : uiText('projectWorkflow.plan.saveInitial', 'Lưu kế hoạch ban đầu'))}</button>`
                : '';

        const metaSegments = [];
        if (statusLabel) {
            metaSegments.push(`<span class="plan-comparison-meta-item">${escapeHtml(statusLabel)}</span>`);
        }
        if (baseline?.projectFinish) {
            metaSegments.push(`<span class="plan-comparison-meta-item">${escapeHtml(uiText('projectWorkflow.plan.baselineDeadline', 'Hạn Kế hoạch gốc'))}: <strong>${formatDate(baseline.projectFinish)}</strong></span>`);
        }
        if (latestRevision?.projectFinish) {
            metaSegments.push(`<span class="plan-comparison-meta-item">${escapeHtml(planDisplayName(latestRevision))}: <strong>${formatDate(latestRevision.projectFinish)}</strong></span>`);
            if (comparisonText) {
                metaSegments.push(`<span class="plan-comparison-meta-item ${comparisonState}">${escapeHtml(uiText('projectWorkflow.plan.compareWithBaseline', 'Độ lệch'))}: <strong>${escapeHtml(comparisonText)}</strong></span>`);
            }
        }
        const forecastDate = allActual || schedule.forecastProjectFinish;
        if (forecastDate) {
            const forecastLabel = allActual
                ? uiText('projectWorkflow.plan.actualCompletion', 'Thực tế')
                : uiText('projectWorkflow.plan.forecast', 'Dự báo tạm tính');
            metaSegments.push(`<span class="plan-comparison-meta-item">${escapeHtml(forecastLabel)}: <strong>${formatDate(forecastDate)}</strong></span>`);
        }
        if (workflowManaged) {
            metaSegments.push(`<span class="plan-comparison-meta-item plan-comparison-meta-hint">${escapeHtml(uiText('projectWorkflow.plan.toolsStoredAbove', 'Lưu tại thủ tục phía trên'))}</span>`);
        } else if (planTools) {
            metaSegments.push(`<span class="plan-comparison-meta-item plan-comparison-meta-tools">${planTools}</span>`);
        }
        const metaSummaryHtml = metaSegments.join('<span class="plan-comparison-meta-sep" aria-hidden="true">|</span>');

        const historyContent = baseline
            ? renderProjectScheduleComparisonGantt(project, baseline, latestRevision, metaSummaryHtml)
            : `<div class="plan-empty-state"><i class="fa-regular fa-calendar-plus"></i><div><strong>${escapeHtml(hasWorkItemPlan ? uiText('projectWorkflow.plan.deadlineConfirmed', 'Kế hoạch deadline đã được chốt') : uiText('projectWorkflow.plan.notConfirmed', 'Chưa có kế hoạch được chốt'))}</strong><p>${escapeHtml(statusLabel)}</p><p>${escapeHtml(workflowManaged ? uiText('projectWorkflow.plan.managedHint', 'Dùng Sửa kế hoạch và Lưu lịch tại thủ tục đang mở để quản lý đồng thời lịch thủ tục và deadline từng đầu việc.') : uiText('projectWorkflow.plan.commitCurrent', 'Chốt lịch hiện tại thành Kế hoạch ban đầu để theo dõi các lần điều chỉnh và kết quả thực tế.'))}</p></div></div>`;

        host.innerHTML = `<details class="project-schedule-panel plan-history-panel" open>
            <summary class="project-schedule-summary">
                <div class="project-schedule-compact-header">
                    <div class="project-schedule-topline">
                        <div class="project-schedule-title-area">
                            <h3>${escapeHtml(uiText('projectWorkflow.plan.title', 'So sánh kế hoạch gốc và điều chỉnh'))}</h3>
                        </div>
                        <i class="fa-solid fa-chevron-down project-result-portfolio-toggle project-schedule-toggle" aria-hidden="true"></i>
                    </div>
                    ${startupSuggestion}
                    ${proposalContent}
                </div>
            </summary>
            <div class="project-schedule-content">
                ${historyContent}
            </div>
        </details>`;

        host.querySelectorAll('.project-schedule-tools, .plan-proposal-actions, .plan-kpi-chip-group').forEach(el => {
            el.addEventListener('click', event => event.stopPropagation());
        });

        host.querySelector('[data-plan-action="discard"]')?.addEventListener('click', () => {
            if (!requireScheduleManageAccess(project.id)) return;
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
            if (!requireScheduleManageAccess(project.id)) return;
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

        host.querySelectorAll('[data-schedule-scale]').forEach(button => {
            button.addEventListener('click', (e) => {
                e.preventDefault();
                const scale = button.dataset.scheduleScale;
                if (['day', 'week', 'month'].includes(scale)) {
                    scheduleGanttScale = scale;
                    try { localStorage.setItem('schedule_comparison_gantt_scale', scale); } catch (_) {}
                    render(project, host, Engine);
                }
            });
        });

        const revSelect = host.querySelector('.plan-comparison-revision-select');
        if (revSelect) {
            revSelect.addEventListener('change', (e) => {
                e.stopPropagation();
                selectedComparisonRevisionByProject.set(String(project.id), revSelect.value);
                render(project, host, Engine);
            });
        }

        const comparisonGanttWrap = host.querySelector('.plan-comparison-gantt-wrap');
        if (comparisonGanttWrap) {
            initScheduleGanttPan(comparisonGanttWrap);
        }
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
