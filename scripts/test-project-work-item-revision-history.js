const test = require('node:test');
const assert = require('node:assert/strict');

let revisionHistory;
try {
  revisionHistory = require('../assets/js/project-work-item-revision-history.js');
} catch (_error) {
  revisionHistory = {};
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

const revision = {
  actualCompletionDate: '2026-06-15',
  plannedDeadlineDate: '2026-06-16'
};

function getWorkingDayDelta(fromDate, toDate) {
  if (fromDate === '2026-06-16' && toDate === '2026-06-15') return -1;
  if (fromDate === '2026-06-16' && toDate === '2026-06-17') return 1;
  return 0;
}

test('revision history exposes actual completion timing', () => {
  assert.equal(typeof revisionHistory.getRevisionCompletionTiming, 'function');
  const timing = revisionHistory.getRevisionCompletionTiming(revision, { getWorkingDayDelta });
  assert.deepEqual(timing, {
    actualDate: '2026-06-15',
    deadlineDate: '2026-06-16',
    varianceDays: -1,
    status: 'early'
  });
});

test('revision history renders date and schedule status in Vietnamese date format', () => {
  assert.equal(typeof revisionHistory.renderRevisionCompletionTiming, 'function');
  const html = revisionHistory.renderRevisionCompletionTiming(revision, {
    getWorkingDayDelta,
    formatDate: value => value === '2026-06-15' ? '15/06/2026' : '16/06/2026',
    translate: (_key, fallback, params = {}) => fallback.replace('{days}', String(params.days ?? '')),
    escapeHtml
  });
  assert.match(html, /Ngày hoàn thành thực tế/);
  assert.match(html, /datetime="2026-06-15"/);
  assert.match(html, /15\/06\/2026/);
  assert.match(html, /Xong sớm 1 ngày/);
});

test('revision history distinguishes on-time and late completion', () => {
  const onTime = revisionHistory.getRevisionCompletionTiming({
    actualCompletionDate: '2026-06-16',
    plannedDeadlineDate: '2026-06-16'
  }, { getWorkingDayDelta });
  const late = revisionHistory.getRevisionCompletionTiming({
    actualCompletionDate: '2026-06-17',
    plannedDeadlineDate: '2026-06-16'
  }, { getWorkingDayDelta });
  assert.equal(onTime.status, 'on_time');
  assert.equal(onTime.varianceDays, 0);
  assert.equal(late.status, 'late');
  assert.equal(late.varianceDays, 1);
});

test('legacy revision history renders an explicit missing-date state', () => {
  const html = revisionHistory.renderRevisionCompletionTiming({
    plannedDeadlineDate: '2026-06-16'
  }, {
    formatDate: value => value === '2026-06-16' ? '16/06/2026' : value,
    escapeHtml
  });
  assert.match(html, /Ngày hoàn thành thực tế/);
  assert.match(html, /Chưa ghi nhận/);
  assert.match(html, /Deadline đối chiếu/);
  assert.match(html, /16\/06\/2026/);
  assert.match(html, /Chưa đủ dữ liệu đối chiếu/);
});
