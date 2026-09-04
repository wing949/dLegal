const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const trackerSource = fs.readFileSync(path.join(root, 'assets/js/tracker.js'), 'utf8');
const appSource = fs.readFileSync(path.join(root, 'app.html'), 'utf8');

const { createCompletedProjectSetup } = require('../assets/js/data/project-creation-modes.js');

const setup = createCompletedProjectSetup({ workflowStepIds: [1, 2, 5, 8] });
assert.deepEqual(setup.workflowStepIds, [1, 2, 5, 8]);
assert.deepEqual(setup.workflowWorkItems, {
    1: [],
    2: [],
    5: [],
    8: []
}, 'Dự án đã thực hiện phải giữ snapshot đầu việc rỗng, không sinh catalog 54 đầu việc.');
assert.deepEqual(setup.startDates, {});
assert.deepEqual(setup.deadlines, {});
assert.deepEqual(setup.stepDurations, {});
assert.deepEqual(setup.schedule, { planVersions: [], proposals: [] });

const createStart = trackerSource.indexOf('async function createNewProject()');
const createEnd = trackerSource.indexOf('// Xóa dự án', createStart);
assert.ok(createStart >= 0 && createEnd > createStart, 'Không tìm thấy luồng tạo dự án.');
const createBody = trackerSource.slice(createStart, createEnd);
const scheduleStart = createBody.indexOf('let scheduleSetup;');
const newProjectStart = createBody.indexOf('const newProj = {');
const scheduleBlock = createBody.slice(scheduleStart, newProjectStart);
assert.match(scheduleBlock, /if \(isCreatingCompletedProject\)/, 'Luồng dự án đã thực hiện phải có nhánh khởi tạo riêng.');
assert.match(scheduleBlock, /createCompletedProjectSetup/, 'Luồng dự án đã thực hiện phải dùng setup rỗng, không dùng mẫu tiến độ.');
assert.match(scheduleBlock, /else \{[\s\S]*ensureProjectCreationScheduleTemplate\(\)/, 'Luồng dự án đang thực hiện vẫn phải dùng Mẫu tiến độ.');

const completedDrawerStart = trackerSource.indexOf('function openCompletedProjectCreateDrawer()');
const renderTrackerStart = trackerSource.indexOf('function renderTracker()');
assert.ok(completedDrawerStart >= 0 && renderTrackerStart > completedDrawerStart, 'Không tìm thấy luồng drawer dự án đã thực hiện.');
const completedDrawerBody = trackerSource.slice(completedDrawerStart, renderTrackerStart);
assert.equal(completedDrawerBody.includes('ensureProjectCreationScheduleTemplate()'), false, 'Mở drawer đã thực hiện không được tải ngầm Mẫu tiến độ.');

assert.match(appSource, /assets\/js\/data\/project-creation-modes\.js\?v=\d{8}-\d{2}/, 'Module chế độ tạo dự án phải được tải trước Tracker với cache-buster.');

console.log('Completed project creation mode tests passed.');
