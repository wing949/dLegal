(function exposeLinkedDeadlineResolver(global) {
    const runtime = typeof globalThis !== 'undefined' ? globalThis : global;

    function getProcedureScheduleTarget(project, stepId, includeDraft = true) {
        const getPlanningView = runtime.getPlanningView || global.getPlanningView;
        const parseDateInput = runtime.parseDateInput || global.parseDateInput;
        const countProjectWorkingDaysInclusive = runtime.countProjectWorkingDaysInclusive
            || global.countProjectWorkingDaysInclusive;
        const planningProject = includeDraft && typeof getPlanningView === 'function'
            ? getPlanningView(project)
            : project;
        const normalizedStepId = Number(stepId);
        const plannedStartDate = String(planningProject?.startDates?.[normalizedStepId] || '');
        const plannedDeadlineDate = String(planningProject?.deadlines?.[normalizedStepId] || '');
        const parseDate = typeof parseDateInput === 'function'
            ? parseDateInput
            : () => null;
        const countWorkingDays = typeof countProjectWorkingDaysInclusive === 'function'
            ? countProjectWorkingDaysInclusive
            : () => 0;
        const plannedDurationWorkingDays = Number(planningProject?.stepDurations?.[normalizedStepId])
            || countWorkingDays(project, parseDate(plannedStartDate), parseDate(plannedDeadlineDate));
        return {
            // The schedule RPC accepts the canonical wire value below. Keep
            // linked rows in procedure-inherited mode without introducing a
            // client-only alias that the backend rejects during save.
            mode: 'follow_procedure',
            plannedStartDate,
            plannedDurationWorkingDays: Math.max(0, Number(plannedDurationWorkingDays) || 0),
            plannedDeadlineDate,
            predecessorWorkItemId: '',
            lagWorkingDays: 0,
            isInherited: true
        };
    }

    global.DLegalLinkedDeadline = Object.freeze({ getProcedureScheduleTarget });
})(window);
