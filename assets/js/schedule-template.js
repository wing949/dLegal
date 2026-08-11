(function (root, factory) {
    const api = factory(
        typeof module === 'object' && module.exports
            ? require('./schedule-engine')
            : root.ProjectScheduleEngine
    );
    if (typeof module === 'object' && module.exports) module.exports = api;
    root.DLegalScheduleTemplate = api;
}(typeof globalThis !== 'undefined' ? globalThis : window, function (Schedule) {
    'use strict';

    const TEMPLATE_ID = 'default';
    const STEP_IDS = Object.freeze(['1', '2', '3', '4', '5', '6', '7', '8']);
    // Mã 9 thuộc checklist thi công/nghiệm thu lịch sử; giữ riêng để thủ tục
    // cấu hình không bao giờ bị đọc nhầm thành checklist này.
    const CUSTOM_STEP_ID_MIN = 10;
    const CUSTOM_STEP_ID_MAX = 99;
    const MAX_CUSTOM_STEPS = 12;
    const MAX_WORKFLOW_STEPS = STEP_IDS.length + MAX_CUSTOM_STEPS;
    const DEPENDENCY_TYPES = Object.freeze(['FS', 'SS', 'FF', 'SF']);
    const DEFAULT_TASKS = Object.freeze({
        '1': Object.freeze({ durationWorkingDays: 45, dependencies: Object.freeze([]) }),
        '2': Object.freeze({ durationWorkingDays: 45, dependencies: Object.freeze([
            Object.freeze({ predecessorId: '1', type: 'FS', lagWorkingDays: 0 })
        ]) }),
        '3': Object.freeze({ durationWorkingDays: 30, dependencies: Object.freeze([
            Object.freeze({ predecessorId: '2', type: 'SS', lagWorkingDays: 0 })
        ]) }),
        '4': Object.freeze({ durationWorkingDays: 45, dependencies: Object.freeze([
            Object.freeze({ predecessorId: '2', type: 'SS', lagWorkingDays: 0 })
        ]) }),
        '5': Object.freeze({ durationWorkingDays: 35, dependencies: Object.freeze([
            Object.freeze({ predecessorId: '2', type: 'SS', lagWorkingDays: 15 })
        ]) }),
        '6': Object.freeze({ durationWorkingDays: 30, dependencies: Object.freeze([
            Object.freeze({ predecessorId: '5', type: 'FS', lagWorkingDays: 0 })
        ]) }),
        '7': Object.freeze({ durationWorkingDays: 20, dependencies: Object.freeze([
            Object.freeze({ predecessorId: '5', type: 'FS', lagWorkingDays: 0 })
        ]) }),
        '8': Object.freeze({ durationWorkingDays: 15, dependencies: Object.freeze([
            Object.freeze({ predecessorId: '6', type: 'FS', lagWorkingDays: 0 }),
            Object.freeze({ predecessorId: '7', type: 'FS', lagWorkingDays: 0 })
        ]) })
    });

    class ScheduleTemplateError extends Error {
        constructor(message, code, details) {
            super(message);
            this.name = 'ScheduleTemplateError';
            this.code = code;
            this.details = details || {};
        }
    }

    function fail(message, code, details) {
        throw new ScheduleTemplateError(message, code, details);
    }

    function clone(value) {
        return JSON.parse(JSON.stringify(value));
    }

    function normalizeCustomStepId(value) {
        const id = Number(value);
        if (!Number.isInteger(id) || id < CUSTOM_STEP_ID_MIN || id > CUSTOM_STEP_ID_MAX) {
            fail('Mã thủ tục bổ sung không hợp lệ.', 'SCHEDULE_TEMPLATE_INVALID_CUSTOM_STEP', { stepId: value });
        }
        return String(id);
    }

    function normalizeCustomStepTitle(value, stepId) {
        const title = String(value || '').trim().normalize('NFC');
        if (title.length < 3 || title.length > 120 || /[\u0000-\u001F\u007F]/.test(title)) {
            fail('Tên thủ tục bổ sung phải từ 3 đến 120 ký tự.', 'SCHEDULE_TEMPLATE_INVALID_CUSTOM_STEP', { stepId });
        }
        return title;
    }

    function normalizeCustomSteps(value) {
        if (value === undefined || value === null) return {};
        if (!value || typeof value !== 'object' || Array.isArray(value)) {
            fail('Danh sách thủ tục bổ sung không hợp lệ.', 'SCHEDULE_TEMPLATE_INVALID_CUSTOM_STEP');
        }
        const entries = Object.entries(value);
        if (entries.length > MAX_CUSTOM_STEPS) {
            fail(`Mẫu chỉ hỗ trợ tối đa ${MAX_CUSTOM_STEPS} thủ tục bổ sung.`, 'SCHEDULE_TEMPLATE_TOO_MANY_STEPS');
        }
        const customSteps = {};
        entries.forEach(([rawId, rawStep]) => {
            const id = normalizeCustomStepId(rawId);
            if (Object.hasOwn(customSteps, id)) {
                fail('Mã thủ tục bổ sung bị trùng.', 'SCHEDULE_TEMPLATE_INVALID_CUSTOM_STEP', { stepId: id });
            }
            customSteps[id] = {
                title: normalizeCustomStepTitle(rawStep?.title, id)
            };
        });
        return Object.fromEntries(Object.keys(customSteps)
            .sort((left, right) => Number(left) - Number(right))
            .map(id => [id, customSteps[id]]));
    }

    function normalizeStepIds(value, customSteps) {
        if (!Array.isArray(value)) fail('Danh sách thủ tục của mẫu không hợp lệ.', 'SCHEDULE_TEMPLATE_INVALID_STEPS');
        const seen = new Set();
        value.forEach(rawId => {
            const numericId = Number(rawId);
            const id = Number.isInteger(numericId) ? String(numericId) : String(rawId || '').trim();
            if (!STEP_IDS.includes(id) && !Object.hasOwn(customSteps, id)) {
                fail(
                    STEP_IDS.includes(id) ? 'Mẫu chứa thủ tục không được hỗ trợ.' : 'Mẫu chứa thủ tục bổ sung không có tên hợp lệ.',
                    STEP_IDS.includes(id) ? 'SCHEDULE_TEMPLATE_INVALID_STEP' : 'SCHEDULE_TEMPLATE_INVALID_CUSTOM_STEP',
                    { stepId: id }
                );
            }
            seen.add(id);
        });
        const normalized = [
            ...STEP_IDS.filter(id => seen.has(id)),
            ...Object.keys(customSteps).filter(id => seen.has(id))
        ];
        if (!normalized.length) fail('Mẫu cần ít nhất một thủ tục.', 'SCHEDULE_TEMPLATE_EMPTY');
        if (normalized.length > MAX_WORKFLOW_STEPS) {
            fail(`Mẫu chỉ hỗ trợ tối đa ${MAX_WORKFLOW_STEPS} thủ tục.`, 'SCHEDULE_TEMPLATE_TOO_MANY_STEPS');
        }
        return normalized;
    }

    function normalizeTask(task, stepId, enabledStepIds) {
        const raw = task && typeof task === 'object' && !Array.isArray(task) ? task : {};
        const durationWorkingDays = Number(raw.durationWorkingDays);
        if (!Number.isInteger(durationWorkingDays) || durationWorkingDays < 1 || durationWorkingDays > 365) {
            fail('Thời lượng mẫu phải từ 1 đến 365 ngày làm việc.', 'SCHEDULE_TEMPLATE_INVALID_DURATION', { stepId });
        }
        if (!Array.isArray(raw.dependencies)) {
            fail('Liên kết tiền nhiệm của mẫu không hợp lệ.', 'SCHEDULE_TEMPLATE_INVALID_DEPENDENCIES', { stepId });
        }
        const seen = new Set();
        const dependencies = raw.dependencies.map(input => {
            const predecessorId = String(input?.predecessorId || '').trim();
            const type = String(input?.type || 'FS').trim().toUpperCase();
            const lagWorkingDays = Number(input?.lagWorkingDays ?? 0);
            if (!enabledStepIds.includes(predecessorId) || predecessorId === stepId) {
                fail('Tiền nhiệm phải là một thủ tục đang bật khác với thủ tục hiện tại.', 'SCHEDULE_TEMPLATE_INVALID_PREDECESSOR', { stepId, predecessorId });
            }
            if (!DEPENDENCY_TYPES.includes(type)) {
                fail('Loại liên kết không hợp lệ.', 'SCHEDULE_TEMPLATE_INVALID_DEPENDENCY_TYPE', { stepId, type });
            }
            if (!Number.isInteger(lagWorkingDays) || lagWorkingDays < 0 || lagWorkingDays > 365) {
                fail('Độ trễ phải từ 0 đến 365 ngày làm việc.', 'SCHEDULE_TEMPLATE_INVALID_LAG', { stepId, lagWorkingDays });
            }
            const key = `${predecessorId}|${type}`;
            if (seen.has(key)) fail('Một tiền nhiệm không được lặp cùng loại liên kết.', 'SCHEDULE_TEMPLATE_DUPLICATE_DEPENDENCY', { stepId, predecessorId, type });
            seen.add(key);
            return { predecessorId, type, lagWorkingDays };
        });
        return { durationWorkingDays, dependencies };
    }

    function createDefaultScheduleTemplate() {
        return {
            schemaVersion: 1,
            id: TEMPLATE_ID,
            name: 'Mẫu tiến độ mặc định',
            revision: 0,
            workflowStepIds: [...STEP_IDS],
            anchorStepId: '2',
            customSteps: {},
            tasks: clone(DEFAULT_TASKS)
        };
    }

    function validateScheduleTemplate(input) {
        if (!Schedule?.scheduleProject || !Schedule?.createVietnamCalendar) {
            fail('Bộ máy lịch chưa sẵn sàng.', 'SCHEDULE_TEMPLATE_ENGINE_UNAVAILABLE');
        }
        const raw = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
        if (String(raw.id || TEMPLATE_ID) !== TEMPLATE_ID) {
            fail('Chỉ hỗ trợ mẫu tiến độ mặc định.', 'SCHEDULE_TEMPLATE_INVALID_ID');
        }
        const customSteps = normalizeCustomSteps(raw.customSteps);
        const workflowStepIds = normalizeStepIds(raw.workflowStepIds, customSteps);
        const anchorStepId = String(raw.anchorStepId || '').trim();
        if (!workflowStepIds.includes(anchorStepId)) {
            fail('Bước mốc neo phải đang được bật trong mẫu.', 'SCHEDULE_TEMPLATE_ANCHOR_DISABLED', { anchorStepId });
        }
        const rawTasks = raw.tasks && typeof raw.tasks === 'object' && !Array.isArray(raw.tasks) ? raw.tasks : {};
        const tasks = Object.fromEntries(workflowStepIds.map(stepId => [
            stepId,
            normalizeTask(rawTasks[stepId], stepId, workflowStepIds)
        ]));
        try {
            Schedule.scheduleProject(workflowStepIds.map(stepId => ({
                id: stepId,
                start: '2026-01-05',
                durationWorkingDays: tasks[stepId].durationWorkingDays,
                dependencies: tasks[stepId].dependencies
            })), { calendar: Schedule.createVietnamCalendar({ vietnamHolidayYears: [2026] }) });
        } catch (error) {
            if (error?.code === 'SCHEDULE_DEPENDENCY_CYCLE') throw error;
            fail(error?.message || 'Mẫu tiến độ không hợp lệ.', error?.code || 'SCHEDULE_TEMPLATE_INVALID', error?.details);
        }
        return {
            schemaVersion: 1,
            id: TEMPLATE_ID,
            name: String(raw.name || 'Mẫu tiến độ mặc định').trim().slice(0, 120) || 'Mẫu tiến độ mặc định',
            revision: Number.isInteger(raw.revision) && raw.revision >= 0 ? raw.revision : 0,
            workflowStepIds,
            anchorStepId,
            customSteps,
            tasks
        };
    }

    function backwardStartForDependency(successor, predecessorDuration, dependency, calendar) {
        if (dependency.type === 'FS') {
            // FS+0 starts on the next workday after its predecessor finishes.
            // subtractWorkingDays is inclusive, hence the additional day.
            const predecessorFinish = Schedule.subtractWorkingDays(successor.plannedStart, dependency.lagWorkingDays + 2, calendar);
            return Schedule.toISODate(Schedule.subtractWorkingDays(predecessorFinish, predecessorDuration, calendar));
        }
        if (dependency.type === 'SS') {
            return Schedule.toISODate(Schedule.subtractWorkingDays(successor.plannedStart, dependency.lagWorkingDays + 1, calendar));
        }
        if (dependency.type === 'FF') {
            const predecessorFinish = Schedule.subtractWorkingDays(successor.plannedFinish, dependency.lagWorkingDays + 1, calendar);
            return Schedule.toISODate(Schedule.subtractWorkingDays(predecessorFinish, predecessorDuration, calendar));
        }
        return Schedule.toISODate(Schedule.subtractWorkingDays(successor.plannedFinish, dependency.lagWorkingDays + 1, calendar));
    }

    function instantiateScheduleTemplate(input, anchorDate, options = {}) {
        const template = validateScheduleTemplate(input);
        const calendar = options.calendar || Schedule.createVietnamCalendar({
            vietnamHolidayYears: options.vietnamHolidayYears || [new Date().getFullYear(), new Date().getFullYear() + 1],
            holidays: options.holidays || []
        });
        // addWorkingDays with duration 1 is the public, inclusive way to
        // normalize a supplied anchor onto the next working day.
        const anchorStart = Schedule.toISODate(Schedule.addWorkingDays(anchorDate, 1, calendar));
        const dated = new Map();
        const anchorTask = template.tasks[template.anchorStepId];
        dated.set(template.anchorStepId, {
            plannedStart: anchorStart,
            plannedFinish: Schedule.toISODate(Schedule.addWorkingDays(anchorStart, anchorTask.durationWorkingDays, calendar))
        });
        let changed = true;
        while (changed) {
            changed = false;
            template.workflowStepIds.forEach(successorId => {
                const successor = dated.get(successorId);
                if (!successor) return;
                template.tasks[successorId].dependencies.forEach(dependency => {
                    const predecessorId = dependency.predecessorId;
                    const proposedStart = backwardStartForDependency(successor, template.tasks[predecessorId].durationWorkingDays, dependency, calendar);
                    const existing = dated.get(predecessorId);
                    if (!existing || proposedStart < existing.plannedStart) {
                        dated.set(predecessorId, {
                            plannedStart: proposedStart,
                            plannedFinish: Schedule.toISODate(Schedule.addWorkingDays(proposedStart, template.tasks[predecessorId].durationWorkingDays, calendar))
                        });
                        changed = true;
                    }
                });
            });
        }
        const scheduled = Schedule.scheduleProject(template.workflowStepIds.map(stepId => ({
            id: stepId,
            name: `Bước ${stepId}`,
            start: dated.get(stepId)?.plannedStart || anchorStart,
            durationWorkingDays: template.tasks[stepId].durationWorkingDays,
            dependencies: template.tasks[stepId].dependencies
        })), { calendar });
        return { ...scheduled, template, anchorDate: anchorStart };
    }

    function createProjectScheduleSnapshot(input, anchorDate, options = {}) {
        const scheduled = instantiateScheduleTemplate(input, anchorDate, options);
        const startDates = {};
        const deadlines = {};
        const stepDurations = {};
        const tasks = {};
        scheduled.tasks.forEach(task => {
            startDates[task.id] = task.plannedStart;
            deadlines[task.id] = task.plannedFinish;
            stepDurations[task.id] = task.durationWorkingDays;
            tasks[task.id] = {
                plannedStart: task.plannedStart,
                plannedFinish: task.plannedFinish,
                durationWorkingDays: task.durationWorkingDays,
                dependencies: clone(task.dependencies)
            };
        });
        return {
            workflowStepIds: [...scheduled.template.workflowStepIds],
            customWorkflowSteps: clone(scheduled.template.customSteps),
            startDates,
            deadlines,
            stepDurations,
            template: {
                id: TEMPLATE_ID,
                revision: scheduled.template.revision,
                name: scheduled.template.name,
                anchorStepId: scheduled.template.anchorStepId,
                anchorDate: scheduled.anchorDate,
                appliedAt: options.appliedAt || new Date().toISOString()
            },
            tasks
        };
    }

    return Object.freeze({
        DEPENDENCY_TYPES,
        CUSTOM_STEP_ID_MAX,
        CUSTOM_STEP_ID_MIN,
        MAX_CUSTOM_STEPS,
        STEP_IDS,
        TEMPLATE_ID,
        ScheduleTemplateError,
        createDefaultScheduleTemplate,
        createProjectScheduleSnapshot,
        instantiateScheduleTemplate,
        validateScheduleTemplate
    });
}));
