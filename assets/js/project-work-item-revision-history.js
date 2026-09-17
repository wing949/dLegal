(function exposeProjectWorkItemRevisionHistory(root) {
    function normalizeDateKey(value) {
        const source = String(value || '').trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(source)) {
            const [year, month, day] = source.split('-').map(Number);
            const date = new Date(Date.UTC(year, month - 1, day));
            if (
                date.getUTCFullYear() === year
                && date.getUTCMonth() === month - 1
                && date.getUTCDate() === day
            ) return source;
            return '';
        }
        let date = null;
        try {
            if (value && typeof value.toDate === 'function') date = value.toDate();
            else if (value instanceof Date) date = value;
            else if (source) date = new Date(source);
        } catch (_error) {
            date = null;
        }
        return date && !Number.isNaN(date.getTime())
            ? date.toISOString().slice(0, 10)
            : '';
    }

    function getRevisionCompletionTiming(revision, options = {}) {
        const actualDate = normalizeDateKey(revision?.actualCompletionDate);
        if (!actualDate) return null;
        const deadlineDate = normalizeDateKey(revision?.plannedDeadlineDate)
            || normalizeDateKey(options.deadlineDate);
        let varianceDays = null;
        if (deadlineDate && typeof options.getWorkingDayDelta === 'function') {
            const calculated = Number(options.getWorkingDayDelta(deadlineDate, actualDate));
            if (Number.isFinite(calculated)) varianceDays = Math.trunc(calculated);
        }
        return {
            actualDate,
            deadlineDate,
            varianceDays,
            status: varianceDays === null
                ? 'unknown'
                : varianceDays > 0
                    ? 'late'
                    : varianceDays < 0
                        ? 'early'
                        : 'on_time'
        };
    }

    function renderRevisionCompletionTiming(revision, options = {}) {
        const timing = getRevisionCompletionTiming(revision, options);
        const formatDate = typeof options.formatDate === 'function'
            ? options.formatDate
            : value => value;
        const translate = typeof options.translate === 'function'
            ? options.translate
            : (_key, fallback) => fallback;
        const escapeHtml = typeof options.escapeHtml === 'function'
            ? options.escapeHtml
            : value => String(value ?? '');
        const actualLabel = translate(
            'projectWorkflow.checkin.actualCompletionDate',
            'Ngày hoàn thành thực tế'
        );
        const deadlineDate = normalizeDateKey(revision?.plannedDeadlineDate)
            || normalizeDateKey(options.deadlineDate);
        if (!timing) {
            const missingActualLabel = translate(
                'projectWorkflow.checkin.actualCompletionDateMissing',
                'Chưa ghi nhận'
            );
            const missingStatusLabel = translate(
                'schedule.completionTimingUnavailable',
                'Chưa đủ dữ liệu đối chiếu'
            );
            const deadlineLabel = translate('schedule.deadlineReference', 'Deadline đối chiếu');
            return `<div class="pwi-revision-timing pwi-revision-timing--muted" aria-label="${escapeHtml(actualLabel)}">
                <span class="pwi-revision-timing-date"><strong>${escapeHtml(actualLabel)}</strong><span>${escapeHtml(missingActualLabel)}</span></span>
                ${deadlineDate ? `<span class="pwi-revision-timing-deadline"><span>${escapeHtml(deadlineLabel)}</span><time datetime="${escapeHtml(deadlineDate)}">${escapeHtml(formatDate(deadlineDate))}</time></span>` : ''}
                <span class="pwi-status-badge pwi-status-badge--muted">${escapeHtml(missingStatusLabel)}</span>
            </div>`;
        }
        const statusLabel = timing.status === 'late'
            ? translate('schedule.finishedLate', `Xong trễ ${timing.varianceDays} ngày`, { days: timing.varianceDays })
            : timing.status === 'early'
                ? translate('schedule.finishedEarly', `Xong sớm ${Math.abs(timing.varianceDays)} ngày`, { days: Math.abs(timing.varianceDays) })
                : timing.status === 'on_time'
                    ? translate('schedule.finishedOnTime', 'Xong đúng hạn')
                    : translate('schedule.completionWithoutDeadline', 'Chưa có deadline để đối chiếu');
        const statusTone = timing.status === 'late'
            ? 'danger'
            : timing.status === 'unknown'
                ? 'muted'
                : 'success';
        const deadlineLabel = translate('schedule.deadlineReference', 'Deadline đối chiếu');
        return `<div class="pwi-revision-timing pwi-revision-timing--${statusTone}" aria-label="${escapeHtml(actualLabel)}">
            <span class="pwi-revision-timing-date"><strong>${escapeHtml(actualLabel)}</strong><time datetime="${escapeHtml(timing.actualDate)}">${escapeHtml(formatDate(timing.actualDate))}</time></span>
            ${timing.deadlineDate ? `<span class="pwi-revision-timing-deadline"><span>${escapeHtml(deadlineLabel)}</span><time datetime="${escapeHtml(timing.deadlineDate)}">${escapeHtml(formatDate(timing.deadlineDate))}</time></span>` : ''}
            <span class="pwi-status-badge pwi-status-badge--${statusTone}">${escapeHtml(statusLabel)}</span>
        </div>`;
    }

    const api = Object.freeze({
        normalizeDateKey,
        getRevisionCompletionTiming,
        renderRevisionCompletionTiming
    });
    root.DLegalProjectWorkItemRevisionHistory = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
