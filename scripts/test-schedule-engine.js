const assert = require('assert');
const Schedule = require('../assets/js/schedule-engine');

function iso(value) {
    return Schedule.toISODate(value);
}

function throwsCode(fn, code) {
    let thrown = null;
    try {
        fn();
    } catch (error) {
        thrown = error;
    }
    assert(thrown, `Expected an error with code ${code}.`);
    assert.strictEqual(thrown.code, code, `Expected ${code}, received ${thrown.code}.`);
}

function run() {
    assert.strictEqual(globalThis.ProjectScheduleEngine, Schedule, 'Browser-compatible global export must also be available.');

    const calendar = Schedule.createCalendar({
        // Các ngày nghỉ được dùng trong bộ fixture lịch Việt Nam năm 2026.
        holidays: [
            { date: '2026-04-27', label: 'Nghỉ bù Giỗ Tổ Hùng Vương' },
            { date: '2026-07-03', label: 'Ngày nghỉ thử nghiệm' },
            { date: '2026-08-31', label: 'Nghỉ Quốc khánh' },
            { date: '2026-09-01', label: 'Nghỉ Quốc khánh' },
            { date: '2026-09-02', label: 'Quốc khánh' }
        ]
    });

    // A ten-working-day duration starts on Monday 29/06. Friday 03/07 and the
    // weekend are excluded, so the tenth working day is Monday 13/07.
    const tenWorkdayFinish = Schedule.addWorkingDays('2026-06-29', 10, calendar);
    assert.strictEqual(iso(tenWorkdayFinish), '2026-07-13');
    assert.strictEqual(Schedule.countWorkingDays('2026-06-29', '2026-07-13', calendar), 10);
    assert.strictEqual(Schedule.formatVietnameseDate('2026-07-13'), '13/07/2026');

    // Thứ Sáu là ngày làm việc thứ nhất, nên thêm hai ngày làm việc kết thúc
    // vào thứ Hai kế tiếp sau cuối tuần.
    assert.strictEqual(iso(Schedule.addWorkingDays('2026-06-26', 2, calendar)), '2026-06-29');

    // Ngày bắt đầu rơi vào cuối tuần được chuẩn hóa về ngày làm việc kế tiếp.
    assert.strictEqual(iso(Schedule.addWorkingDays('2026-06-27', 2, calendar)), '2026-06-30');

    // 27/04/2026 là ngày nghỉ bù. Vì vậy 24/04 + 2 ngày làm việc phải là 28/04.
    assert.strictEqual(iso(Schedule.addWorkingDays('2026-04-24', 2, calendar)), '2026-04-28');
    assert.strictEqual(Schedule.countWorkingDays('2026-04-24', '2026-04-28', calendar), 2);

    // Khối nghỉ Quốc khánh 2026 gồm 31/08, 01/09 và 02/09; cuối tuần ngay
    // trước đó cũng không phải ngày làm việc. Thứ Sáu 28/08 + 2 kết thúc 03/09.
    assert.strictEqual(iso(Schedule.addWorkingDays('2026-08-28', 2, calendar)), '2026-09-03');
    assert.strictEqual(Schedule.countWorkingDays('2026-08-28', '2026-09-03', calendar), 2);

    // Ngày trống, null và ngày không tồn tại phải bị từ chối rõ ràng.
    throwsCode(() => Schedule.addWorkingDays('', 1, calendar), 'SCHEDULE_INVALID_DATE');
    throwsCode(() => Schedule.addWorkingDays(null, 1, calendar), 'SCHEDULE_INVALID_DATE');
    throwsCode(() => Schedule.countWorkingDays('2026-06-26', '2026-02-30', calendar), 'SCHEDULE_INVALID_DATE');
    throwsCode(() => Schedule.scheduleProject([
        { id: 'blank-start', durationWorkingDays: 2 }
    ], { calendar }), 'SCHEDULE_DATE_REQUIRED');
    throwsCode(() => Schedule.scheduleProject([
        { id: 'invalid-start', start: 'not-a-date', durationWorkingDays: 2 }
    ], { calendar }), 'SCHEDULE_INVALID_DATE');

    throwsCode(() => Schedule.scheduleProject([
        { id: 'A', name: 'A', start: '2026-06-29', durationWorkingDays: 2, dependencies: [{ predecessorId: 'B', type: 'FS' }] },
        { id: 'B', name: 'B', start: '2026-06-29', durationWorkingDays: 2, dependencies: [{ predecessorId: 'A', type: 'FS' }] }
    ], { calendar }), 'SCHEDULE_DEPENDENCY_CYCLE');

    throwsCode(() => Schedule.normalizeDependency({ predecessorId: 'A', type: 'SS', lagWorkingDays: -1 }, 'B'), 'SCHEDULE_INVALID_LAG');
    assert.strictEqual(Schedule.scheduleProject([], { calendar }).projectDurationWorkingDays, 0);

    const baseTasks = [
        { id: 'A', name: 'Giấy tờ pháp lý', start: '2026-06-29', durationWorkingDays: 3 },
        { id: 'B', name: 'Quy hoạch', start: '2026-06-29', durationWorkingDays: 2, dependencies: [{ predecessorId: 'A', type: 'FS' }] },
        { id: 'C', name: 'Hồ sơ song song', start: '2026-06-29', durationWorkingDays: 1 }
    ];
    const initial = Schedule.scheduleProject(baseTasks, { calendar });
    assert.strictEqual(initial.taskById.A.plannedFinish, '2026-07-01');
    assert.strictEqual(initial.taskById.B.plannedStart, '2026-07-02');
    assert.strictEqual(initial.taskById.C.totalFloatWorkingDays > 0, true, 'Independent task should have float.');
    assert.strictEqual(initial.taskById.A.isCritical, true);
    assert.strictEqual(initial.taskById.B.isCritical, true);

    const shiftedTasks = baseTasks.map(task => task.id === 'A'
        ? { ...task, start: '2026-07-01' }
        : task
    );
    const shifted = Schedule.scheduleProject(shiftedTasks, { calendar });
    assert.strictEqual(shifted.taskById.A.plannedFinish, '2026-07-06');
    assert.strictEqual(shifted.taskById.B.plannedStart, '2026-07-07');

    // Every dependency mode validates and computes an output date.
    const dependencyModes = Schedule.scheduleProject([
        { id: 'P', start: '2026-06-29', durationWorkingDays: 2 },
        { id: 'SS', start: '2026-06-29', durationWorkingDays: 1, dependencies: [{ predecessorId: 'P', type: 'SS', lagWorkingDays: 1 }] },
        { id: 'FF', start: '2026-06-29', durationWorkingDays: 1, dependencies: [{ predecessorId: 'P', type: 'FF' }] },
        { id: 'SF', start: '2026-06-29', durationWorkingDays: 1, dependencies: [{ predecessorId: 'P', type: 'SF' }] }
    ], { calendar });
    assert.strictEqual(dependencyModes.taskById.SS.plannedStart, '2026-06-30');
    assert.strictEqual(dependencyModes.taskById.FF.plannedFinish, '2026-06-30');
    assert.strictEqual(dependencyModes.taskById.SF.plannedFinish, '2026-06-29');

    const baseline = Schedule.createBaseline(initial, {
        id: 'baseline-demo',
        name: 'Kế hoạch phê duyệt',
        actor: 'Mr.Kim',
        reason: 'Chốt kế hoạch gốc',
        capturedAt: '2026-06-29T08:00:00.000Z'
    });
    assert(Object.isFrozen(baseline), 'Baseline must be immutable.');
    assert(Object.isFrozen(baseline.tasks), 'Baseline task list must be immutable.');
    const diff = Schedule.diffBaseline(baseline, shifted, { calendar, comparedAt: '2026-07-01T08:00:00.000Z' });
    const changeA = diff.changes.find(change => change.id === 'A');
    assert.strictEqual(diff.hasChanges, true);
    assert.strictEqual(changeA.startDeltaWorkingDays, 2);
    assert.strictEqual(changeA.finishDeltaWorkingDays, 2);
    assert.strictEqual(diff.comparedAt, '2026-07-01T08:00:00.000Z');
    assert.strictEqual(baseline.tasks.find(task => task.id === 'A').plannedStart, '2026-06-29');

    console.log('Schedule engine tests passed: calendar, dependencies, critical path and baseline diff.');
}

run();
