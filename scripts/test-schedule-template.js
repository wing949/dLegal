const assert = require('assert');
const Schedule = require('../assets/js/schedule-engine');
const Template = require('../assets/js/schedule-template');

function byId(schedule, id) {
    return schedule.tasks.find(task => task.id === String(id));
}

function dependencyTemplate(type, lagWorkingDays) {
    return {
        schemaVersion: 1,
        id: 'default',
        name: 'Kiểm thử liên kết',
        workflowStepIds: ['1', '2'],
        anchorStepId: '1',
        tasks: {
            '1': { durationWorkingDays: 2, dependencies: [] },
            '2': {
                durationWorkingDays: 2,
                dependencies: [{ predecessorId: '1', type, lagWorkingDays }]
            }
        }
    };
}

function run() {
    const calendar = Schedule.createCalendar({
        holidays: [{ date: '2026-04-27', label: 'Nghỉ bù' }]
    });
    const template = Template.createDefaultScheduleTemplate();

    assert.equal(template.id, 'default');
    assert.equal(template.anchorStepId, '2');
    assert.deepEqual(template.workflowStepIds, ['1', '2', '3', '4', '5', '6', '7', '8']);
    assert.deepEqual(template.tasks['8'].dependencies, [
        { predecessorId: '6', type: 'FS', lagWorkingDays: 0 },
        { predecessorId: '7', type: 'FS', lagWorkingDays: 0 }
    ]);

    const scheduled = Template.instantiateScheduleTemplate(template, '2026-06-29', { calendar });
    assert.equal(byId(scheduled, '2').plannedStart, '2026-06-29');
    assert.equal(byId(scheduled, '1').plannedFinish, '2026-06-26');
    assert.equal(byId(scheduled, '1').plannedStart, '2026-04-24');
    assert.equal(byId(scheduled, '3').plannedStart, '2026-06-29');
    assert.equal(byId(scheduled, '4').plannedStart, '2026-06-29');
    assert.equal(byId(scheduled, '5').plannedStart, '2026-07-20');
    assert.equal(byId(scheduled, '5').plannedFinish, '2026-09-04');
    assert.equal(byId(scheduled, '6').plannedStart, '2026-09-07');
    assert.equal(byId(scheduled, '7').plannedStart, '2026-09-07');
    assert.equal(byId(scheduled, '8').plannedStart, '2026-10-19');

    const snapshot = Template.createProjectScheduleSnapshot(template, '2026-06-29', { calendar });
    snapshot.workflowStepIds.pop();
    assert.equal(template.workflowStepIds.length, 8, 'Dự án không được sửa mẫu dùng chung.');

    const customProcedureTemplate = Template.createDefaultScheduleTemplate();
    customProcedureTemplate.workflowStepIds.push('10');
    customProcedureTemplate.customSteps = {
        '10': { title: 'Thỏa thuận cấp điện cho dự án' }
    };
    customProcedureTemplate.tasks['10'] = {
        durationWorkingDays: 12,
        dependencies: [{ predecessorId: '2', type: 'FS', lagWorkingDays: 0 }]
    };
    const validatedCustomProcedureTemplate = Template.validateScheduleTemplate(customProcedureTemplate);
    assert.deepEqual(
        validatedCustomProcedureTemplate.workflowStepIds,
        ['1', '2', '3', '4', '5', '6', '7', '8', '10'],
        'Mẫu phải giữ bước thủ tục bổ sung cùng 8 bước chuẩn.'
    );
    assert.equal(
        validatedCustomProcedureTemplate.customSteps['10'].title,
        'Thỏa thuận cấp điện cho dự án',
        'Mẫu phải giữ tên thủ tục do Admin thêm.'
    );
    const customProcedureSnapshot = Template.createProjectScheduleSnapshot(
        customProcedureTemplate,
        '2026-06-29',
        { calendar }
    );
    assert.equal(
        customProcedureSnapshot.customWorkflowSteps['10'].title,
        'Thỏa thuận cấp điện cho dự án',
        'Bản sao lịch dự án phải mang theo định nghĩa thủ tục bổ sung.'
    );
    assert.throws(
        () => Template.validateScheduleTemplate({
            ...customProcedureTemplate,
            customSteps: {},
        }),
        error => error.code === 'SCHEDULE_TEMPLATE_INVALID_CUSTOM_STEP',
        'Không được chấp nhận mã thủ tục bổ sung không có tên hợp lệ.'
    );
    assert.throws(
        () => Template.validateScheduleTemplate({
            ...customProcedureTemplate,
            customSteps: { '9': { title: 'Không được đụng thủ tục thi công cũ' } },
            workflowStepIds: [...template.workflowStepIds, '9'],
            tasks: {
                ...template.tasks,
                '9': { durationWorkingDays: 12, dependencies: [] }
            }
        }),
        error => error.code === 'SCHEDULE_TEMPLATE_INVALID_CUSTOM_STEP',
        'Mã 9 đã dành cho checklist thi công cũ, không được dùng cho thủ tục bổ sung.'
    );

    const disabledAnchor = Template.createDefaultScheduleTemplate();
    disabledAnchor.workflowStepIds = ['1', '3'];
    assert.throws(
        () => Template.validateScheduleTemplate(disabledAnchor),
        error => error.code === 'SCHEDULE_TEMPLATE_ANCHOR_DISABLED'
    );
    const cycle = Template.createDefaultScheduleTemplate();
    cycle.tasks['2'].dependencies = [{ predecessorId: '8', type: 'FS', lagWorkingDays: 0 }];
    assert.throws(
        () => Template.validateScheduleTemplate(cycle),
        error => error.code === 'SCHEDULE_DEPENDENCY_CYCLE'
    );

    ['FS', 'SS', 'FF', 'SF'].forEach(type => {
        [0, 365].forEach(lagWorkingDays => {
            const dependencySchedule = Template.instantiateScheduleTemplate(
                dependencyTemplate(type, lagWorkingDays),
                '2026-01-05',
                { calendar }
            );
            const predecessor = byId(dependencySchedule, '1');
            const successor = byId(dependencySchedule, '2');
            const sourceDate = type === 'SS' || type === 'SF'
                ? predecessor.plannedStart
                : predecessor.plannedFinish;
            const targetDate = type === 'FS' || type === 'SS'
                ? successor.plannedStart
                : successor.plannedFinish;
            const actualLag = Schedule.workingDayOffset(sourceDate, targetDate, calendar);
            const minimumLag = type === 'FS' ? lagWorkingDays + 1 : lagWorkingDays;
            assert.ok(
                actualLag >= minimumLag,
                `${type}+${lagWorkingDays} phải giữ đúng điều kiện phụ thuộc khi mô phỏng Gantt.`
            );
        });
    });
    [-1, 366].forEach(lagWorkingDays => {
        const invalidLag = Template.createDefaultScheduleTemplate();
        invalidLag.tasks['5'].dependencies[0].lagWorkingDays = lagWorkingDays;
        assert.throws(
            () => Template.validateScheduleTemplate(invalidLag),
            error => error.code === 'SCHEDULE_TEMPLATE_INVALID_LAG'
        );
    });

    console.log('Schedule template tests passed: anchor, all dependency types, lag boundaries, snapshot and validation.');
}

run();
