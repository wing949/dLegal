/*
 * Project schedule engine
 *
 * A dependency-aware, DOM-free scheduling core for the legal-project Gantt
 * view. Dates are stored and compared as ISO calendar dates (YYYY-MM-DD) so
 * browser timezone offsets cannot change a planned working day.
 */
(function scheduleEngineFactory(root, factory) {
    const api = factory();
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    if (root) root.ProjectScheduleEngine = api;
}(typeof window !== 'undefined' ? window : globalThis, function createScheduleEngine() {
    'use strict';

    const DAY_MS = 24 * 60 * 60 * 1000;
    const DEPENDENCY_TYPES = Object.freeze(['FS', 'SS', 'FF', 'SF']);
    const DEFAULT_WEEKEND_DAYS = Object.freeze([0, 6]);
    const DEFAULT_WORKDAY_SEARCH_LIMIT = 3660;

    // Lịch nghỉ thực tế được cập nhật theo từng năm. Các ngày cố định vẫn
    // được cung cấp khi một năm chưa có lịch công bố chi tiết trong ứng dụng.
    const VIETNAM_PUBLIC_HOLIDAYS_BY_YEAR = Object.freeze({
        2026: Object.freeze([
            { date: '2026-01-01', label: 'Tết Dương lịch' },
            { date: '2026-02-16', label: 'Tết Nguyên đán' },
            { date: '2026-02-17', label: 'Tết Nguyên đán' },
            { date: '2026-02-18', label: 'Tết Nguyên đán' },
            { date: '2026-02-19', label: 'Tết Nguyên đán' },
            { date: '2026-02-20', label: 'Tết Nguyên đán' },
            { date: '2026-04-27', label: 'Nghỉ bù Giỗ Tổ Hùng Vương' },
            { date: '2026-04-30', label: 'Ngày Giải phóng miền Nam' },
            { date: '2026-05-01', label: 'Ngày Quốc tế Lao động' },
            { date: '2026-08-31', label: 'Nghỉ Quốc khánh' },
            { date: '2026-09-01', label: 'Nghỉ Quốc khánh' },
            { date: '2026-09-02', label: 'Quốc khánh' }
        ])
    });

    class ScheduleError extends Error {
        constructor(message, code, details) {
            super(message);
            this.name = 'ScheduleError';
            this.code = code;
            this.details = details || null;
        }
    }

    function assert(condition, message, code, details) {
        if (!condition) throw new ScheduleError(message, code, details);
    }

    function clonePlain(value) {
        return value == null ? value : JSON.parse(JSON.stringify(value));
    }

    function deepFreeze(value) {
        if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
        Object.keys(value).forEach(key => deepFreeze(value[key]));
        return Object.freeze(value);
    }

    function parseDate(value) {
        if (value instanceof Date && !Number.isNaN(value.getTime())) {
            return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
        }
        if (typeof value !== 'string') return null;
        const input = value.trim();
        let match = input.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (match) {
            const year = Number(match[1]);
            const month = Number(match[2]);
            const day = Number(match[3]);
            const result = new Date(Date.UTC(year, month - 1, day));
            return result.getUTCFullYear() === year && result.getUTCMonth() === month - 1 && result.getUTCDate() === day
                ? result
                : null;
        }
        match = input.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
        if (match) {
            const day = Number(match[1]);
            const month = Number(match[2]);
            const year = Number(match[3]);
            const result = new Date(Date.UTC(year, month - 1, day));
            return result.getUTCFullYear() === year && result.getUTCMonth() === month - 1 && result.getUTCDate() === day
                ? result
                : null;
        }
        return null;
    }

    function requireDate(value, fieldName) {
        const result = parseDate(value);
        assert(result, `${fieldName || 'Ngày'} không hợp lệ.`, 'SCHEDULE_INVALID_DATE', { value, fieldName });
        return result;
    }

    function toISODate(value) {
        const date = requireDate(value, 'Ngày');
        return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
    }

    function formatVietnameseDate(value) {
        const date = requireDate(value, 'Ngày');
        return `${String(date.getUTCDate()).padStart(2, '0')}/${String(date.getUTCMonth() + 1).padStart(2, '0')}/${date.getUTCFullYear()}`;
    }

    function compareDates(left, right) {
        return requireDate(left, 'Ngày').getTime() - requireDate(right, 'Ngày').getTime();
    }

    function addCalendarDays(value, days) {
        const date = requireDate(value, 'Ngày');
        date.setUTCDate(date.getUTCDate() + Number(days || 0));
        return date;
    }

    function normalizeHoliday(value) {
        if (typeof value === 'string' || value instanceof Date) return { date: toISODate(value), label: '' };
        if (value && typeof value === 'object' && value.date) {
            return { date: toISODate(value.date), label: String(value.label || value.name || '') };
        }
        throw new ScheduleError('Ngày nghỉ lễ không hợp lệ.', 'SCHEDULE_INVALID_HOLIDAY', { value });
    }

    function normalizeWeekendDays(value) {
        const supplied = value === undefined || value === null ? DEFAULT_WEEKEND_DAYS : value;
        assert(Array.isArray(supplied), 'Ngày cuối tuần phải là một mảng các số từ 0 đến 6.', 'SCHEDULE_INVALID_WEEKEND_DAYS', { weekendDays: value });
        const normalized = supplied.map(day => Number(day));
        assert(normalized.every(day => Number.isInteger(day) && day >= 0 && day <= 6), 'Ngày cuối tuần phải là các số từ 0 đến 6.', 'SCHEDULE_INVALID_WEEKEND_DAYS', { weekendDays: value });
        const unique = [...new Set(normalized)].sort((left, right) => left - right);
        assert(unique.length === normalized.length, 'Không được khai báo trùng ngày cuối tuần.', 'SCHEDULE_INVALID_WEEKEND_DAYS', { weekendDays: value });
        assert(unique.length < 7, 'Lịch làm việc không còn ngày làm việc nào.', 'SCHEDULE_CALENDAR_NO_WORKING_DAYS', { weekendDays: unique });
        return unique;
    }

    function normalizeRecurringHoliday(value) {
        const raw = typeof value === 'string' ? { monthDay: value } : (value || {});
        const monthDay = String(raw.monthDay || raw.date || '').trim();
        assert(/^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/.test(monthDay), 'Ngày nghỉ lễ lặp lại phải có định dạng MM-DD.', 'SCHEDULE_INVALID_RECURRING_HOLIDAY', { value });
        return {
            monthDay,
            label: String(raw.label || raw.name || '')
        };
    }

    function normalizeWorkdaySearchLimit(value) {
        if (value === undefined || value === null || value === '') return DEFAULT_WORKDAY_SEARCH_LIMIT;
        const limit = Number(value);
        assert(Number.isInteger(limit) && limit >= 1, 'Giới hạn tìm ngày làm việc phải là số nguyên dương.', 'SCHEDULE_INVALID_WORKDAY_SEARCH_LIMIT', { maxSearchDays: value });
        return limit;
    }

    function normalizeVietnamHolidayYears(value) {
        const supplied = value === undefined || value === null || value === ''
            ? Object.keys(VIETNAM_PUBLIC_HOLIDAYS_BY_YEAR).map(Number)
            : (Array.isArray(value) ? value : [value]);
        const years = [...new Set(supplied.map(year => Number(year)))].sort((left, right) => left - right);
        assert(years.length > 0 && years.every(year => Number.isInteger(year) && year >= 1900 && year <= 2500), 'Năm lịch nghỉ lễ Việt Nam không hợp lệ.', 'SCHEDULE_INVALID_HOLIDAY_YEAR', { years: value });
        return years;
    }

    function getVietnamPublicHolidays(years) {
        return normalizeVietnamHolidayYears(years).flatMap(year => {
            const known = VIETNAM_PUBLIC_HOLIDAYS_BY_YEAR[year] || [];
            return known.map(item => ({ date: item.date, label: item.label }));
        });
    }

    function createCalendar(options) {
        const settings = options || {};
        const holidayMap = new Map();
        const recurringInput = settings.recurringHolidays === undefined ? [] : settings.recurringHolidays;
        const holidaysInput = settings.holidays === undefined ? [] : settings.holidays;
        assert(Array.isArray(recurringInput), 'Danh sách ngày nghỉ lễ lặp lại phải là mảng.', 'SCHEDULE_INVALID_RECURRING_HOLIDAYS', { recurringHolidays: recurringInput });
        assert(Array.isArray(holidaysInput), 'Danh sách ngày nghỉ lễ phải là mảng.', 'SCHEDULE_INVALID_HOLIDAYS', { holidays: holidaysInput });

        const includeVietnamHolidays = settings.includeVietnamHolidays === true || settings.vietnamHolidays === true;
        const vietnamYears = includeVietnamHolidays
            ? normalizeVietnamHolidayYears(settings.vietnamHolidayYears || settings.holidayYears)
            : [];
        const holidays = [
            ...(includeVietnamHolidays ? getVietnamPublicHolidays(vietnamYears) : []),
            ...holidaysInput
        ];
        holidays.forEach(item => {
            const normalized = normalizeHoliday(item);
            holidayMap.set(normalized.date, normalized.label);
        });

        const recurring = recurringInput.map(normalizeRecurringHoliday);
        const weekendDays = new Set(normalizeWeekendDays(settings.weekendDays));
        const maxSearchDays = normalizeWorkdaySearchLimit(settings.maxSearchDays);

        function getHoliday(date) {
            const iso = toISODate(date);
            if (holidayMap.has(iso)) return holidayMap.get(iso);
            const parsed = requireDate(iso, 'Ngày');
            const monthDay = String(parsed.getUTCMonth() + 1).padStart(2, '0') + '-' + String(parsed.getUTCDate()).padStart(2, '0');
            const match = recurring.find(item => item.monthDay === monthDay);
            return match ? match.label : null;
        }

        return Object.freeze({
            holidays: Object.freeze([...holidayMap.entries()].map(([date, label]) => Object.freeze({ date, label }))),
            recurringHolidays: Object.freeze(recurring.map(item => Object.freeze({ ...item }))),
            weekendDays: Object.freeze([...weekendDays]),
            maxSearchDays,
            vietnamHolidayYears: Object.freeze(vietnamYears),
            isHoliday(value) {
                return getHoliday(value) !== null;
            },
            holidayLabel(value) {
                return getHoliday(value) || '';
            },
            isWorkingDay(value) {
                const date = requireDate(value, 'Ngày');
                return !weekendDays.has(date.getUTCDay()) && getHoliday(date) === null;
            }
        });
    }

    function createVietnamCalendar(options) {
        const settings = { ...(options || {}), includeVietnamHolidays: true };
        return createCalendar(settings);
    }

    // Kept private only to retain the original implementation during migration.
    function createCalendarLegacy(options) {
        const settings = options || {};
        const holidayMap = new Map();
        const recurring = Array.isArray(settings.recurringHolidays) ? settings.recurringHolidays : [];
        const holidays = Array.isArray(settings.holidays) ? settings.holidays : [];
        holidays.forEach(item => {
            const normalized = normalizeHoliday(item);
            holidayMap.set(normalized.date, normalized.label);
        });

        const weekendDays = new Set(
            Array.isArray(settings.weekendDays) && settings.weekendDays.length
                ? settings.weekendDays.map(Number)
                : [0, 6]
        );

        function getHoliday(date) {
            const iso = toISODate(date);
            if (holidayMap.has(iso)) return holidayMap.get(iso);
            const parsed = requireDate(iso, 'Ngày');
            const monthDay = `${String(parsed.getUTCMonth() + 1).padStart(2, '0')}-${String(parsed.getUTCDate()).padStart(2, '0')}`;
            const match = recurring.find(item => {
                if (typeof item === 'string') return item === monthDay;
                return item && String(item.monthDay || '') === monthDay;
            });
            return match ? String(match.label || match.name || '') : null;
        }

        return Object.freeze({
            holidays: Object.freeze([...holidayMap.entries()].map(([date, label]) => ({ date, label }))),
            weekendDays: Object.freeze([...weekendDays]),
            isHoliday(value) {
                return getHoliday(value) !== null;
            },
            holidayLabel(value) {
                return getHoliday(value) || '';
            },
            isWorkingDay(value) {
                const date = requireDate(value, 'Ngày');
                return !weekendDays.has(date.getUTCDay()) && getHoliday(date) === null;
            }
        });
    }

    function isWorkingDay(value, calendar) {
        const activeCalendar = calendar || createCalendar();
        assert(
            activeCalendar && typeof activeCalendar.isWorkingDay === 'function',
            'Lịch làm việc không hợp lệ.',
            'SCHEDULE_INVALID_CALENDAR',
            { calendar: activeCalendar }
        );
        return Boolean(activeCalendar.isWorkingDay(value));
    }

    function getCalendarSearchLimit(calendar) {
        const limit = Number(calendar && calendar.maxSearchDays);
        return Number.isInteger(limit) && limit >= 1 ? limit : DEFAULT_WORKDAY_SEARCH_LIMIT;
    }

    function findWorkingDay(value, calendar, direction, includeCurrent) {
        const activeCalendar = calendar || createCalendar();
        const movement = direction === -1 ? -1 : 1;
        let date = requireDate(value, 'Ngày');
        if (!includeCurrent) date = addCalendarDays(date, movement);

        const maxSearchDays = getCalendarSearchLimit(activeCalendar);
        for (let attempts = 0; attempts <= maxSearchDays; attempts += 1) {
            if (isWorkingDay(date, activeCalendar)) return date;
            date = addCalendarDays(date, movement);
        }

        throw new ScheduleError(
            'Không tìm được ngày làm việc trong giới hạn an toàn của lịch.',
            'SCHEDULE_NO_WORKING_DAY',
            {
                date: toISODate(value),
                direction: movement === 1 ? 'next' : 'previous',
                maxSearchDays
            }
        );
    }

    function nextWorkingDay(value, calendar) {
        return findWorkingDay(value, calendar, 1, false);
    }

    function previousWorkingDay(value, calendar) {
        return findWorkingDay(value, calendar, -1, false);
    }

    function normalizeToWorkingDay(value, calendar, direction) {
        return findWorkingDay(value, calendar, direction === 'previous' ? -1 : 1, true);
    }

    /**
     * Calculates an inclusive workday finish: duration 1 finishes on start.
     */
    function addWorkingDays(value, workingDays, calendar) {
        const duration = Number(workingDays);
        assert(Number.isInteger(duration) && duration >= 1, 'Số ngày làm việc phải là số nguyên lớn hơn 0.', 'SCHEDULE_INVALID_DURATION', { workingDays });
        let date = normalizeToWorkingDay(value, calendar, 'next');
        let remaining = duration - 1;
        while (remaining > 0) {
            date = nextWorkingDay(date, calendar);
            remaining -= 1;
        }
        return date;
    }

    /**
     * Reverse counterpart of addWorkingDays. Duration 1 starts on finish.
     */
    function subtractWorkingDays(value, workingDays, calendar) {
        const duration = Number(workingDays);
        assert(Number.isInteger(duration) && duration >= 1, 'Số ngày làm việc phải là số nguyên lớn hơn 0.', 'SCHEDULE_INVALID_DURATION', { workingDays });
        let date = normalizeToWorkingDay(value, calendar, 'previous');
        let remaining = duration - 1;
        while (remaining > 0) {
            date = previousWorkingDay(date, calendar);
            remaining -= 1;
        }
        return date;
    }

    function countWorkingDays(startValue, finishValue, calendar) {
        const start = requireDate(startValue, 'Ngày bắt đầu');
        const finish = requireDate(finishValue, 'Ngày kết thúc');
        if (finish < start) return 0;
        let count = 0;
        for (let date = start; date <= finish; date = addCalendarDays(date, 1)) {
            if (isWorkingDay(date, calendar)) count += 1;
        }
        return count;
    }

    /** Number of workday moves from start to finish, zero when equal. */
    function workingDayOffset(startValue, finishValue, calendar) {
        const start = normalizeToWorkingDay(startValue, calendar, 'next');
        const finish = normalizeToWorkingDay(finishValue, calendar, 'next');
        if (finish.getTime() === start.getTime()) return 0;
        if (finish < start) return -workingDayOffset(finish, start, calendar);
        let count = 0;
        for (let date = start; date < finish; date = nextWorkingDay(date, calendar)) count += 1;
        return count;
    }

    function normalizeDependency(input, taskId) {
        const dependency = typeof input === 'string' ? { predecessorId: input } : (input || {});
        const predecessorId = String(
            dependency.predecessorId || dependency.predecessor || dependency.taskId || dependency.from || dependency.id || ''
        ).trim();
        const type = String(dependency.type || 'FS').toUpperCase();
        const lag = Number(dependency.lagWorkingDays ?? dependency.lag ?? 0);
        assert(predecessorId, `Thiếu công việc tiền nhiệm của ${taskId}.`, 'SCHEDULE_INVALID_DEPENDENCY', { dependency, taskId });
        assert(DEPENDENCY_TYPES.includes(type), `Loại phụ thuộc ${type} không được hỗ trợ.`, 'SCHEDULE_INVALID_DEPENDENCY_TYPE', { dependency, taskId });
        assert(Number.isInteger(lag) && lag >= 0, 'Độ trễ phải là số ngày làm việc nguyên không âm.', 'SCHEDULE_INVALID_LAG', { dependency, taskId });
        return { predecessorId, type, lagWorkingDays: lag };
    }

    function optionalISODate(value, fieldName) {
        return value === undefined || value === null || value === ''
            ? null
            : toISODate(value);
    }

    function optionalNonNegativeInteger(value, fieldName, code, details) {
        if (value === undefined || value === null || value === '') return null;
        const numberValue = Number(value);
        assert(
            Number.isInteger(numberValue) && numberValue >= 0,
            (fieldName || 'Giá trị') + ' phải là số nguyên không âm.',
            code || 'SCHEDULE_INVALID_VALUE',
            details
        );
        return numberValue;
    }

    function optionalPercentage(value, taskId) {
        if (value === undefined || value === null || value === '') return null;
        const percentage = Number(value);
        assert(
            Number.isFinite(percentage) && percentage >= 0 && percentage <= 100,
            'Phần trăm hoàn thành phải nằm trong khoảng từ 0 đến 100.',
            'SCHEDULE_INVALID_PERCENT_COMPLETE',
            { taskId, percentComplete: value }
        );
        return percentage;
    }

    function normalizeTask(input, calendar) {
        const task = input || {};
        const id = String(task.id || task.taskId || '').trim();
        assert(id, 'Mỗi công việc cần có id.', 'SCHEDULE_TASK_ID_REQUIRED', { task });
        const rawStart = task.start || task.startDate || task.plannedStart || '';
        const rawFinish = task.finish || task.finishDate || task.deadline || task.plannedFinish || '';
        const start = rawStart ? toISODate(rawStart) : '';
        const finish = rawFinish ? toISODate(rawFinish) : '';
        let duration = Number(task.durationWorkingDays ?? task.workingDays ?? task.duration ?? 0);
        if (!duration && start && finish) duration = countWorkingDays(start, finish, calendar);
        assert(Number.isInteger(duration) && duration >= 1, `Công việc ${id} cần số ngày làm việc hợp lệ.`, 'SCHEDULE_INVALID_DURATION', { taskId: id, duration });
        assert(start || finish, `Công việc ${id} cần ngày bắt đầu hoặc ngày kết thúc.`, 'SCHEDULE_DATE_REQUIRED', { taskId: id });
        const normalizedStart = start || toISODate(subtractWorkingDays(finish, duration, calendar));
        const normalizedFinish = finish || toISODate(addWorkingDays(normalizedStart, duration, calendar));
        const actualStart = optionalISODate(task.actualStart ?? task.actualStartDate, 'Ngày bắt đầu thực tế');
        const actualFinish = optionalISODate(
            task.actualFinish ?? task.actualFinishDate ?? task.actualEnd,
            'Ngày kết thúc thực tế'
        );
        assert(
            !actualStart || !actualFinish || compareDates(actualFinish, actualStart) >= 0,
            `Ngày kết thúc thực tế của ${id} phải sau ngày bắt đầu thực tế.`,
            'SCHEDULE_INVALID_ACTUAL_RANGE',
            { taskId: id, actualStart, actualFinish }
        );
        const suppliedRemainingWorkingDays = optionalNonNegativeInteger(
            task.remainingWorkingDays
                ?? task.remainingWorkDays
                ?? task.remainingDuration
                ?? task.remainingWork,
            'Số ngày làm việc còn lại',
            'SCHEDULE_INVALID_REMAINING_WORK',
            { taskId: id }
        );
        const suppliedPercentComplete = optionalPercentage(
            task.percentComplete ?? task.progressPercent ?? task.progress,
            id
        );
        const remainingWorkingDays = actualFinish
            ? 0
            : suppliedRemainingWorkingDays !== null
                ? suppliedRemainingWorkingDays
                : suppliedPercentComplete !== null
                    ? Math.max(0, Math.ceil(duration * (100 - suppliedPercentComplete) / 100))
                    : duration;
        const percentComplete = actualFinish
            ? 100
            : suppliedPercentComplete !== null
                ? suppliedPercentComplete
                : Math.max(0, Math.min(100, Math.round((duration - remainingWorkingDays) * 100 / duration)));
        return {
            id,
            name: String(task.name || task.title || id),
            durationWorkingDays: duration,
            requestedStart: normalizedStart,
            requestedFinish: normalizedFinish,
            actualStart,
            actualFinish,
            remainingWorkingDays,
            percentComplete,
            dependencies: (task.dependencies || task.dependsOn || []).map(item => normalizeDependency(item, id)),
            metadata: clonePlain(task.metadata || {}),
            original: clonePlain(task)
        };
    }

    function buildGraph(tasks) {
        const byId = new Map();
        tasks.forEach(task => {
            assert(!byId.has(task.id), `Trùng id công việc: ${task.id}.`, 'SCHEDULE_DUPLICATE_TASK_ID', { taskId: task.id });
            byId.set(task.id, task);
        });
        const successors = new Map(tasks.map(task => [task.id, []]));
        const indegree = new Map(tasks.map(task => [task.id, 0]));
        tasks.forEach(task => task.dependencies.forEach(dependency => {
            assert(byId.has(dependency.predecessorId), `Không tìm thấy công việc tiền nhiệm ${dependency.predecessorId}.`, 'SCHEDULE_UNKNOWN_PREDECESSOR', { taskId: task.id, dependency });
            assert(dependency.predecessorId !== task.id, `Công việc ${task.id} không thể phụ thuộc vào chính nó.`, 'SCHEDULE_SELF_DEPENDENCY', { taskId: task.id });
            successors.get(dependency.predecessorId).push({ successorId: task.id, dependency });
            indegree.set(task.id, indegree.get(task.id) + 1);
        }));
        return { byId, successors, indegree };
    }

    function canonicalCyclePath(path) {
        const nodes = path.slice(0, -1);
        let canonical = null;
        nodes.forEach((_, index) => {
            const candidate = nodes.slice(index).concat(nodes.slice(0, index));
            if (!canonical || candidate.join('\u0001') < canonical.join('\u0001')) canonical = candidate;
        });
        return canonical.concat(canonical[0]);
    }

    function findDependencyCycles(tasks, suppliedGraph) {
        const graph = suppliedGraph || buildGraph(tasks);
        const state = new Map();
        const stack = [];
        const stackIndex = new Map();
        const seen = new Set();
        const cycles = [];

        function visit(id) {
            state.set(id, 'visiting');
            stackIndex.set(id, stack.length);
            stack.push(id);

            (graph.successors.get(id) || []).forEach(link => {
                const successorId = link.successorId;
                if (state.get(successorId) === 'visiting') {
                    const path = canonicalCyclePath(
                        stack.slice(stackIndex.get(successorId)).concat(successorId)
                    );
                    const key = path.join('\u0001');
                    if (!seen.has(key)) {
                        seen.add(key);
                        cycles.push({
                            taskIds: path.slice(0, -1),
                            path
                        });
                    }
                    return;
                }
                if (!state.has(successorId)) visit(successorId);
            });

            stack.pop();
            stackIndex.delete(id);
            state.set(id, 'visited');
        }

        tasks.forEach(task => {
            if (!state.has(task.id)) visit(task.id);
        });

        return cycles;
    }

    function topologicalOrder(tasks) {
        const graph = buildGraph(tasks);
        const queue = tasks.filter(task => graph.indegree.get(task.id) === 0).map(task => task.id);
        const order = [];
        while (queue.length) {
            const id = queue.shift();
            order.push(id);
            graph.successors.get(id).forEach(link => {
                const next = graph.indegree.get(link.successorId) - 1;
                graph.indegree.set(link.successorId, next);
                if (next === 0) queue.push(link.successorId);
            });
        }
        if (order.length !== tasks.length) {
            const cycleTaskIds = tasks.filter(task => graph.indegree.get(task.id) > 0).map(task => task.id);
            const cycles = findDependencyCycles(tasks, graph);
            const firstCycle = cycles[0] || null;
            throw new ScheduleError(
                firstCycle
                    ? `Phát hiện vòng lặp phụ thuộc: ${firstCycle.path.join(' -> ')}.`
                    : 'Phát hiện vòng lặp phụ thuộc trong lịch biểu.',
                'SCHEDULE_DEPENDENCY_CYCLE',
                {
                    cycleTaskIds: firstCycle ? firstCycle.taskIds : cycleTaskIds,
                    cyclePath: firstCycle ? firstCycle.path : [],
                    cycles
                }
            );
        }
        return order;
    }

    function maxDate(values) {
        return values.reduce((latest, value) => !latest || value > latest ? value : latest, null);
    }

    function minDate(values) {
        return values.reduce((earliest, value) => !earliest || value < earliest ? value : earliest, null);
    }

    function applyForwardDependencyDates(successorDurationWorkingDays, predecessorStart, predecessorFinish, dependency, calendar) {
        const lag = dependency.lagWorkingDays;
        if (dependency.type === 'FS') {
            const firstPossible = nextWorkingDay(predecessorFinish, calendar);
            return addWorkingDays(firstPossible, lag + 1, calendar);
        }
        if (dependency.type === 'SS') {
            return addWorkingDays(predecessorStart, lag + 1, calendar);
        }
        const finishLimit = dependency.type === 'FF'
            ? addWorkingDays(predecessorFinish, lag + 1, calendar)
            : addWorkingDays(predecessorStart, lag + 1, calendar);
        return subtractWorkingDays(finishLimit, successorDurationWorkingDays, calendar);
    }

    function applyForwardDependency(successor, predecessor, dependency, calendar) {
        return applyForwardDependencyDates(
            successor.durationWorkingDays,
            predecessor.plannedStart,
            predecessor.plannedFinish,
            dependency,
            calendar
        );
    }

    function buildForecastSchedule(order, graph, scheduled, calendar, settings) {
        const options = settings || {};
        const rawAsOfDate = options.forecastAsOfDate ?? options.asOfDate ?? options.statusDate ?? null;
        const forecastAsOfDate = rawAsOfDate
            ? toISODate(normalizeToWorkingDay(rawAsOfDate, calendar, 'next'))
            : null;
        const forecast = new Map();

        order.forEach(id => {
            const task = graph.byId.get(id);
            const planned = scheduled.get(id);

            if (task.actualFinish) {
                const actualStart = task.actualStart || planned.plannedStart;
                const actualFinish = task.actualFinish;
                forecast.set(id, {
                    actualStart: task.actualStart,
                    actualFinish: actualFinish,
                    remainingWorkingDays: 0,
                    percentComplete: 100,
                    forecastStart: actualStart,
                    forecastFinish: actualFinish,
                    forecastDelayWorkingDays: workingDayOffset(planned.plannedFinish, actualFinish, calendar)
                });
                return;
            }

            const dependencyStarts = task.dependencies.map(dependency => {
                const predecessor = forecast.get(dependency.predecessorId);
                assert(
                    predecessor,
                    'Không tìm thấy dự báo của công việc tiền nhiệm.',
                    'SCHEDULE_FORECAST_PREDECESSOR_MISSING',
                    { taskId: id, dependency }
                );
                return applyForwardDependencyDates(
                    task.durationWorkingDays,
                    predecessor.forecastStart,
                    predecessor.forecastFinish,
                    dependency,
                    calendar
                );
            });
            const earliestCandidates = [
                requireDate(planned.plannedStart, 'Ngày bắt đầu kế hoạch'),
                ...dependencyStarts
            ];
            if (task.actualStart) {
                earliestCandidates.push(requireDate(task.actualStart, 'Ngày bắt đầu thực tế'));
            }
            if (forecastAsOfDate) {
                earliestCandidates.push(requireDate(forecastAsOfDate, 'Ngày chốt dự báo'));
            }

            const forecastStart = maxDate(earliestCandidates);
            const forecastFinish = task.remainingWorkingDays === 0
                ? forecastStart
                : addWorkingDays(forecastStart, task.remainingWorkingDays, calendar);
            forecast.set(id, {
                actualStart: task.actualStart,
                actualFinish: null,
                remainingWorkingDays: task.remainingWorkingDays,
                percentComplete: task.percentComplete,
                forecastStart: toISODate(forecastStart),
                forecastFinish: toISODate(forecastFinish),
                forecastDelayWorkingDays: workingDayOffset(planned.plannedFinish, forecastFinish, calendar)
            });
        });

        return { forecast, forecastAsOfDate };
    }

    function buildBlockStates(order, graph) {
        const blocks = new Map();

        order.forEach(id => {
            const task = graph.byId.get(id);
            const blockedBy = task.dependencies.reduce((items, dependency) => {
                const predecessor = graph.byId.get(dependency.predecessorId);
                if (!predecessor) return items;

                const blocksStart = dependency.type === 'FS'
                    ? !predecessor.actualFinish
                    : dependency.type === 'SS'
                        ? !predecessor.actualStart && !predecessor.actualFinish
                        : false;

                if (blocksStart) {
                    items.push({
                        taskId: predecessor.id,
                        dependencyType: dependency.type,
                        lagWorkingDays: dependency.lagWorkingDays,
                        requiredState: dependency.type === 'FS' ? 'actualFinish' : 'actualStart'
                    });
                }
                return items;
            }, []);

            const isBlocked = !task.actualStart && !task.actualFinish && blockedBy.length > 0;
            blocks.set(id, {
                isBlocked,
                blockedByTaskIds: blockedBy.map(item => item.taskId),
                blockedBy,
                blockReason: isBlocked
                    ? 'Chờ điều kiện phụ thuộc của công việc tiền nhiệm.'
                    : ''
            });
        });

        return blocks;
    }

    function scheduleProject(inputTasks, options) {
        const settings = options || {};
        const calendar = settings.calendar || createCalendar(settings.calendarOptions);
        const tasks = (inputTasks || []).map(task => normalizeTask(task, calendar));
        if (!tasks.length) {
            return Object.freeze({
                calendar,
                projectStart: null,
                projectFinish: null,
                projectDurationWorkingDays: 0,
                forecastAsOfDate: null,
                forecastProjectStart: null,
                forecastProjectFinish: null,
                forecastProjectDurationWorkingDays: 0,
                forecastDelayWorkingDays: 0,
                criticalPathTaskIds: Object.freeze([]),
                tasks: Object.freeze([]),
                taskById: Object.freeze({})
            });
        }
        const graph = buildGraph(tasks);
        const order = topologicalOrder(tasks);
        const scheduled = new Map();

        order.forEach(id => {
            const task = graph.byId.get(id);
            const predecessorStarts = task.dependencies.map(dependency => {
                const predecessor = scheduled.get(dependency.predecessorId);
                return applyForwardDependency(task, predecessor, dependency, calendar);
            });
            const requestedStart = requireDate(task.requestedStart, 'Ngày bắt đầu');
            const plannedStart = maxDate([requestedStart, ...predecessorStarts]);
            const plannedFinish = addWorkingDays(plannedStart, task.durationWorkingDays, calendar);
            scheduled.set(id, {
                id: task.id,
                name: task.name,
                durationWorkingDays: task.durationWorkingDays,
                requestedStart: task.requestedStart,
                requestedFinish: task.requestedFinish,
                plannedStart: toISODate(plannedStart),
                plannedFinish: toISODate(plannedFinish),
                dependencies: clonePlain(task.dependencies),
                metadata: clonePlain(task.metadata),
                original: task.original
            });
        });

        const projectStart = minDate([...scheduled.values()].map(task => requireDate(task.plannedStart, 'Ngày bắt đầu')));
        const projectFinish = maxDate([...scheduled.values()].map(task => requireDate(task.plannedFinish, 'Ngày kết thúc')));
        const latest = new Map();
        [...order].reverse().forEach(id => {
            const task = scheduled.get(id);
            let latestStart = subtractWorkingDays(projectFinish, task.durationWorkingDays, calendar);
            let latestFinish = new Date(projectFinish);
            (graph.successors.get(id) || []).forEach(link => {
                const successorLatest = latest.get(link.successorId);
                const type = link.dependency.type;
                const lag = link.dependency.lagWorkingDays;
                if (type === 'FS') {
                    const predecessorFinish = subtractWorkingDays(previousWorkingDay(successorLatest.latestStart, calendar), lag + 1, calendar);
                    if (predecessorFinish < latestFinish) {
                        latestFinish = predecessorFinish;
                        latestStart = subtractWorkingDays(latestFinish, task.durationWorkingDays, calendar);
                    }
                } else if (type === 'SS') {
                    const predecessorStart = subtractWorkingDays(successorLatest.latestStart, lag + 1, calendar);
                    if (predecessorStart < latestStart) {
                        latestStart = predecessorStart;
                        latestFinish = addWorkingDays(latestStart, task.durationWorkingDays, calendar);
                    }
                } else if (type === 'FF') {
                    const predecessorFinish = subtractWorkingDays(successorLatest.latestFinish, lag + 1, calendar);
                    if (predecessorFinish < latestFinish) {
                        latestFinish = predecessorFinish;
                        latestStart = subtractWorkingDays(latestFinish, task.durationWorkingDays, calendar);
                    }
                } else if (type === 'SF') {
                    const predecessorStart = subtractWorkingDays(successorLatest.latestFinish, lag + 1, calendar);
                    if (predecessorStart < latestStart) {
                        latestStart = predecessorStart;
                        latestFinish = addWorkingDays(latestStart, task.durationWorkingDays, calendar);
                    }
                }
            });
            latest.set(id, { latestStart, latestFinish });
        });

        const forecastResult = buildForecastSchedule(order, graph, scheduled, calendar, settings);
        const blockStates = buildBlockStates(order, graph);
        const taskList = order.map(id => {
            const task = scheduled.get(id);
            const bounds = latest.get(id);
            const forecast = forecastResult.forecast.get(id);
            const blockState = blockStates.get(id);
            const float = Math.max(0, workingDayOffset(task.plannedStart, bounds.latestStart, calendar));
            return Object.freeze({
                ...task,
                ...forecast,
                ...blockState,
                latestStart: toISODate(bounds.latestStart),
                latestFinish: toISODate(bounds.latestFinish),
                totalFloatWorkingDays: float,
                isCritical: float === 0
            });
        });

        const forecastProjectStart = minDate(taskList.map(task => requireDate(task.forecastStart, 'Ngày bắt đầu dự báo')));
        const forecastProjectFinish = maxDate(taskList.map(task => requireDate(task.forecastFinish, 'Ngày kết thúc dự báo')));
        const result = {
            calendar,
            projectStart: toISODate(projectStart),
            projectFinish: toISODate(projectFinish),
            projectDurationWorkingDays: countWorkingDays(projectStart, projectFinish, calendar),
            forecastAsOfDate: forecastResult.forecastAsOfDate,
            forecastProjectStart: toISODate(forecastProjectStart),
            forecastProjectFinish: toISODate(forecastProjectFinish),
            forecastProjectDurationWorkingDays: countWorkingDays(forecastProjectStart, forecastProjectFinish, calendar),
            forecastDelayWorkingDays: workingDayOffset(projectFinish, forecastProjectFinish, calendar),
            criticalPathTaskIds: taskList.filter(task => task.isCritical).map(task => task.id),
            tasks: taskList,
            taskById: Object.fromEntries(taskList.map(task => [task.id, task]))
        };
        return Object.freeze(result);
    }

    function createBaseline(scheduleOrTasks, metadata) {
        const schedule = Array.isArray(scheduleOrTasks)
            ? scheduleProject(scheduleOrTasks, metadata && metadata.scheduleOptions)
            : scheduleOrTasks;
        assert(schedule && Array.isArray(schedule.tasks), 'Baseline cần lịch biểu đã được lập.', 'SCHEDULE_BASELINE_INPUT_REQUIRED');
        const details = metadata || {};
        const capturedAt = details.capturedAt ? new Date(details.capturedAt).toISOString() : new Date().toISOString();
        const baseline = {
            id: String(details.id || `baseline-${capturedAt}`),
            name: String(details.name || 'Baseline'),
            reason: String(details.reason || ''),
            actor: String(details.actor || ''),
            capturedAt,
            projectStart: schedule.projectStart,
            projectFinish: schedule.projectFinish,
            tasks: schedule.tasks.map(task => ({
                id: task.id,
                name: task.name,
                plannedStart: task.plannedStart,
                plannedFinish: task.plannedFinish,
                durationWorkingDays: task.durationWorkingDays,
                dependencies: clonePlain(task.dependencies)
            }))
        };
        return deepFreeze(clonePlain(baseline));
    }

    function dependencySignature(dependency, taskId) {
        const normalized = normalizeDependency(dependency, taskId);
        return [normalized.predecessorId, normalized.type, normalized.lagWorkingDays].join('\u0001');
    }

    function diffDependencies(beforeDependencies, afterDependencies, taskId) {
        const before = new Map((beforeDependencies || []).map(dependency => {
            const normalized = normalizeDependency(dependency, taskId);
            return [dependencySignature(normalized, taskId), normalized];
        }));
        const after = new Map((afterDependencies || []).map(dependency => {
            const normalized = normalizeDependency(dependency, taskId);
            return [dependencySignature(normalized, taskId), normalized];
        }));
        const added = [...after.entries()]
            .filter(([signature]) => !before.has(signature))
            .map(([, dependency]) => clonePlain(dependency));
        const removed = [...before.entries()]
            .filter(([signature]) => !after.has(signature))
            .map(([, dependency]) => clonePlain(dependency));
        return {
            changed: added.length > 0 || removed.length > 0,
            added,
            removed
        };
    }

    function diffBaseline(baseline, scheduleOrTasks, options) {
        assert(baseline && Array.isArray(baseline.tasks), 'Baseline không hợp lệ.', 'SCHEDULE_BASELINE_INVALID');
        const schedule = Array.isArray(scheduleOrTasks)
            ? scheduleProject(scheduleOrTasks, options)
            : scheduleOrTasks;
        assert(schedule && Array.isArray(schedule.tasks), 'Lịch biểu không hợp lệ.', 'SCHEDULE_BASELINE_DIFF_INPUT_REQUIRED');
        const calendar = schedule.calendar || (options && options.calendar) || createCalendar();
        const baselineById = new Map(baseline.tasks.map(task => [task.id, task]));
        const scheduleById = new Map(schedule.tasks.map(task => [task.id, task]));
        const ids = [...new Set([...baselineById.keys(), ...scheduleById.keys()])].sort();
        const changes = ids.map(id => {
            const before = baselineById.get(id) || null;
            const after = scheduleById.get(id) || null;
            if (!before) {
                return {
                    id,
                    type: 'added',
                    before: null,
                    after: clonePlain(after),
                    changed: true,
                    dependenciesChanged: Boolean(after.dependencies && after.dependencies.length),
                    dependencyChanges: {
                        changed: Boolean(after.dependencies && after.dependencies.length),
                        added: clonePlain(after.dependencies || []),
                        removed: []
                    }
                };
            }
            if (!after) {
                return {
                    id,
                    type: 'removed',
                    before: clonePlain(before),
                    after: null,
                    changed: true,
                    dependenciesChanged: Boolean(before.dependencies && before.dependencies.length),
                    dependencyChanges: {
                        changed: Boolean(before.dependencies && before.dependencies.length),
                        added: [],
                        removed: clonePlain(before.dependencies || [])
                    }
                };
            }
            const startDeltaWorkingDays = workingDayOffset(before.plannedStart, after.plannedStart, calendar);
            const finishDeltaWorkingDays = workingDayOffset(before.plannedFinish, after.plannedFinish, calendar);
            const durationDeltaWorkingDays = Number(after.durationWorkingDays) - Number(before.durationWorkingDays);
            const dependencyChanges = diffDependencies(before.dependencies, after.dependencies, id);
            const changed = startDeltaWorkingDays !== 0
                || finishDeltaWorkingDays !== 0
                || durationDeltaWorkingDays !== 0
                || dependencyChanges.changed;
            return {
                id,
                type: changed ? 'changed' : 'unchanged',
                changed,
                before: clonePlain(before),
                after: clonePlain(after),
                startDeltaWorkingDays,
                finishDeltaWorkingDays,
                durationDeltaWorkingDays,
                dependenciesChanged: dependencyChanges.changed,
                dependencyChanges
            };
        });
        return Object.freeze({
            baselineId: baseline.id,
            comparedAt: options && options.comparedAt ? new Date(options.comparedAt).toISOString() : new Date().toISOString(),
            hasChanges: changes.some(change => change.changed),
            changes: deepFreeze(changes)
        });
    }

    function normalizeRescheduleOverrides(overrides) {
        if (overrides === undefined || overrides === null) return new Map();
        const entries = Array.isArray(overrides)
            ? overrides.map(item => [item && item.id, item])
            : Object.entries(overrides);
        const result = new Map();
        entries.forEach(([id, change]) => {
            const taskId = String(id || (change && change.id) || '').trim();
            assert(taskId, 'Mỗi điều chỉnh lịch cần id công việc.', 'SCHEDULE_RESCHEDULE_TASK_ID_REQUIRED', { change });
            assert(change && typeof change === 'object', 'Điều chỉnh lịch phải là đối tượng.', 'SCHEDULE_RESCHEDULE_INVALID_CHANGE', { taskId, change });
            result.set(taskId, change);
        });
        return result;
    }

    function scheduleTaskToInput(task) {
        const original = clonePlain(task.original || {});
        return {
            ...original,
            id: task.id,
            name: task.name,
            start: task.requestedStart,
            durationWorkingDays: task.durationWorkingDays,
            dependencies: clonePlain(task.dependencies || []),
            actualStart: task.actualStart || undefined,
            actualFinish: task.actualFinish || undefined,
            remainingWorkingDays: task.remainingWorkingDays,
            percentComplete: task.percentComplete
        };
    }

    function createRescheduleProposal(scheduleOrTasks, overrides, options) {
        const settings = options || {};
        const scheduleOptions = settings.scheduleOptions || settings;
        const sourceSchedule = Array.isArray(scheduleOrTasks)
            ? scheduleProject(scheduleOrTasks, scheduleOptions)
            : scheduleOrTasks;
        assert(sourceSchedule && Array.isArray(sourceSchedule.tasks), 'Cần lịch biểu nguồn để đề xuất điều chỉnh.', 'SCHEDULE_RESCHEDULE_SOURCE_REQUIRED');

        const patches = normalizeRescheduleOverrides(overrides);
        const proposalTasks = sourceSchedule.tasks.map(task => {
            const patch = patches.get(task.id);
            const input = scheduleTaskToInput(task);
            if (!patch) return input;

            const start = patch.start ?? patch.startDate ?? patch.requestedStart;
            const duration = patch.durationWorkingDays ?? patch.duration;
            if (start !== undefined) input.start = start;
            if (duration !== undefined) input.durationWorkingDays = duration;
            if (patch.dependencies !== undefined) input.dependencies = clonePlain(patch.dependencies);
            if (patch.actualStart !== undefined) input.actualStart = patch.actualStart;
            if (patch.actualFinish !== undefined) input.actualFinish = patch.actualFinish;
            if (patch.remainingWorkingDays !== undefined) input.remainingWorkingDays = patch.remainingWorkingDays;
            if (patch.percentComplete !== undefined) input.percentComplete = patch.percentComplete;
            return input;
        });

        const effectiveOptions = {
            ...scheduleOptions,
            calendar: scheduleOptions.calendar || sourceSchedule.calendar
        };
        const proposedSchedule = scheduleProject(proposalTasks, effectiveOptions);
        const createdAt = settings.createdAt
            ? new Date(settings.createdAt).toISOString()
            : new Date().toISOString();
        assert(!Number.isNaN(new Date(createdAt).getTime()), 'Thời điểm tạo đề xuất không hợp lệ.', 'SCHEDULE_RESCHEDULE_INVALID_CREATED_AT', { createdAt: settings.createdAt });
        const id = String(settings.id || `proposal-${createdAt}`).trim();
        const sourceBaseline = createBaseline(sourceSchedule, {
            id: `${id}:source`,
            name: 'Lịch nguồn trước điều chỉnh',
            capturedAt: createdAt
        });
        const difference = diffBaseline(sourceBaseline, proposedSchedule, {
            calendar: effectiveOptions.calendar,
            comparedAt: createdAt
        });

        return Object.freeze({
            id,
            createdAt,
            actor: String(settings.actor || ''),
            reason: String(settings.reason || ''),
            requiresConfirmation: true,
            confirmed: false,
            sourceSchedule: Object.freeze({
                projectStart: sourceSchedule.projectStart,
                projectFinish: sourceSchedule.projectFinish,
                projectDurationWorkingDays: sourceSchedule.projectDurationWorkingDays
            }),
            proposedSchedule,
            hasChanges: difference.hasChanges,
            changes: difference.changes
        });
    }

    function confirmRescheduleProposal(proposal, confirmation) {
        assert(proposal && proposal.requiresConfirmation && proposal.proposedSchedule, 'Đề xuất điều chỉnh lịch không hợp lệ.', 'SCHEDULE_RESCHEDULE_PROPOSAL_REQUIRED');
        const details = confirmation || {};
        assert(details.confirmed === true, 'Cần xác nhận rõ ràng trước khi áp dụng lịch điều chỉnh.', 'SCHEDULE_RESCHEDULE_CONFIRMATION_REQUIRED');
        const confirmedAt = details.confirmedAt
            ? new Date(details.confirmedAt).toISOString()
            : new Date().toISOString();
        assert(!Number.isNaN(new Date(confirmedAt).getTime()), 'Thời điểm xác nhận không hợp lệ.', 'SCHEDULE_RESCHEDULE_INVALID_CONFIRMED_AT', { confirmedAt: details.confirmedAt });

        return Object.freeze({
            ...proposal,
            requiresConfirmation: false,
            confirmed: true,
            confirmedAt,
            confirmedBy: String(details.confirmedBy || details.actor || ''),
            acceptedSchedule: proposal.proposedSchedule
        });
    }

    return Object.freeze({
        VERSION: '1.1.0',
        DEPENDENCY_TYPES,
        DEFAULT_WEEKEND_DAYS,
        DEFAULT_WORKDAY_SEARCH_LIMIT,
        VIETNAM_PUBLIC_HOLIDAYS_BY_YEAR,
        ScheduleError,
        createCalendar,
        createVietnamCalendar,
        getVietnamPublicHolidays,
        parseDate,
        toISODate,
        formatVietnameseDate,
        compareDates,
        addCalendarDays,
        isWorkingDay,
        nextWorkingDay,
        previousWorkingDay,
        addWorkingDays,
        subtractWorkingDays,
        countWorkingDays,
        workingDayOffset,
        normalizeDependency,
        findDependencyCycles,
        topologicalOrder,
        scheduleProject,
        createBaseline,
        diffBaseline,
        createRescheduleProposal,
        confirmRescheduleProposal
    });
}));
