const assert = require('node:assert/strict');
const fs = require('node:fs');

const governanceUi = fs.readFileSync('assets/js/admin-governance.js', 'utf8');
const governanceCatalog = fs.readFileSync('assets/js/i18n-governance-catalog.js', 'utf8');
const core = fs.readFileSync('assets/js/core.js', 'utf8');
const tracker = fs.readFileSync('assets/js/tracker.js', 'utf8');

for (const role of ['viewer', 'editor', 'moderator']) {
  assert.match(governanceUi, new RegExp(`value: '${role}'`), `Thiếu vai trò dự án ${role}.`);
}
assert.doesNotMatch(governanceUi.slice(
  governanceUi.indexOf("function renderProjectAccess"),
  governanceUi.indexOf("function renderProjectAccess") + 2600,
), /value: 'owner'|value: 'admin'/, 'Owner/Admin không được cấp dưới dạng vai trò dự án.');
assert.match(governanceCatalog, /Chủ sở hữu và Quản trị viên chỉ được cấp ở workspace/, 'UI phải giải thích ranh giới quyền workspace.');
assert.match(core, /function hasDLegalProjectPermission\(permission, projectId\)/, 'Client phải kiểm tra quyền theo đúng projectId.');
assert.match(core, /grant[.]permissions[.]includes\(permission\)/, 'Client phải dùng danh sách quyền scoped từ backend.');
assert.match(tracker, /canManageProjectSchedule\(project[.]id\)/, 'Lịch phải kiểm tra quyền theo dự án.');
assert.match(tracker, /hasProjectWorkflowPermission\('work_item[.]check_in_any', record[?][.]projectId\)/, 'Check-in thay người phụ trách phải kiểm tra quyền theo dự án.');

console.log('Project access role UI contracts: PASS');
