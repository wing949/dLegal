"use strict";

(function exposeProjectCreationModes(root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    if (root) root.DLegalProjectCreationModes = Object.freeze(api);
})(typeof globalThis !== 'undefined' ? globalThis : this, function createProjectCreationModes() {
    function createCompletedProjectSetup(requirements = {}) {
        const workflowStepIds = [...new Set((requirements.workflowStepIds || [])
            .map(Number)
            .filter(stepId => Number.isInteger(stepId) && stepId > 0))]
            .sort((left, right) => left - right);
        if (!workflowStepIds.length) {
            throw new Error('Không xác định được các thủ tục của dự án đã thực hiện.');
        }

        // A completed project is an archive of real-world records. Keep an
        // explicit empty snapshot for each applicable step so the runtime does
        // not fall back to the bundled catalog and silently create 54 tasks.
        const workflowWorkItems = Object.fromEntries(
            workflowStepIds.map(stepId => [String(stepId), []])
        );

        return {
            workflowStepIds,
            customWorkflowSteps: {},
            workflowWorkItems,
            roadmapRevision: 0,
            startDates: {},
            deadlines: {},
            stepDurations: {},
            schedule: {
                planVersions: [],
                proposals: []
            }
        };
    }

    return { createCompletedProjectSetup };
});
