(function attachProjectWorkItemCheckInUi(global) {
    'use strict';

    const REOPEN_REASON_TEMPLATE_KEYS = Object.freeze([
        ['projectWorkflow.checkin.noteTemplateCompleted', 'Đã hoàn thiện nội dung theo yêu cầu.'],
        ['projectWorkflow.checkin.noteTemplateSupplemented', 'Đã bổ sung hồ sơ, tài liệu còn thiếu.'],
        ['projectWorkflow.checkin.noteTemplateFeedback', 'Đã cập nhật theo ý kiến phản hồi.'],
        ['projectWorkflow.checkin.noteTemplateSubmitted', 'Đã gửi hồ sơ và đang chờ kết quả.']
    ]);

    function getReopenReasonTemplates(translate) {
        const text = typeof translate === 'function' ? translate : (_key, fallback) => fallback;
        return REOPEN_REASON_TEMPLATE_KEYS.map(([key, fallback]) => String(text(key, fallback) || fallback).trim());
    }

    function finalizeCheckInSuccess({ target, state, closeDrawer, refreshView } = {}) {
        if (!target?.project?.id || !state?.drawer) return false;
        state.drawer.draftDirty = false;
        if (typeof closeDrawer === 'function') closeDrawer({ force: true });
        if (typeof refreshView === 'function') refreshView(String(target.project.id));
        return true;
    }

    global.DLegalProjectWorkItemCheckInUi = Object.freeze({
        getReopenReasonTemplates,
        finalizeCheckInSuccess
    });
})(window);
