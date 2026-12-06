// Evidence for Maintainability: reports reuse the Progress Tracker's calculation instead of
// repeating it, the CSV layout is one column list per report, and everything is tested
// without Express or a database.

// Node's built-in test runner.
const test = require('node:test');
// Node's built-in assertions.
const assert = require('node:assert/strict');
// The code being tested.
const { createReportService, parseFilters } = require('../backend/src/modules/report/reportService');
const { classReportCsv, studentReportCsv, cell } = require('../backend/src/modules/report/reportCsv');
// The progress calculation, to check that reports match it.
const { summarizeProgress } = require('../backend/src/modules/progress/progressService');
// In-memory stores used instead of a database.
const { createMemoryStudentRepo } = require('../backend/src/repositories/memoryStudentRepo');
const { createMemoryResultRepo } = require('../backend/src/repositories/memoryResultRepo');
// The dashboard settings.
const dashboardConfig = require('../backend/src/config/dashboardConfig');

// Three students: two in the Morning class, one in the Afternoon class.
const students = [
  { id: 's1', name: 'Mei Ling', classGroup: 'Morning', difficultyLevel: 'easy', assignedActivities: ['numeracy-counting'] },
  { id: 's2', name: 'Aina', classGroup: 'Morning', difficultyLevel: 'medium', assignedActivities: ['numeracy-counting', 'literacy-letters'] },
  { id: 's3', name: 'Danial', classGroup: 'Afternoon', difficultyLevel: 'easy', assignedActivities: [] },
];
// Four results on different days (01:00 UTC = 09:00 in Malaysia).
const results = [
  { id: 'r1', studentId: 's1', activityId: 'numeracy-counting', correct: true, attempts: 1, points: 10, timestamp: '2026-12-01T01:00:00Z' },
  { id: 'r2', studentId: 's2', activityId: 'numeracy-counting', correct: false, attempts: 3, points: 0, timestamp: '2026-12-02T01:00:00Z' },
  { id: 'r3', studentId: 's2', activityId: 'numeracy-counting', correct: true, attempts: 1, points: 10, timestamp: '2026-12-03T01:00:00Z' },
  { id: 'r4', studentId: 's3', activityId: 'literacy-letters', correct: true, attempts: 1, points: 15, timestamp: '2026-12-10T01:00:00Z' },
];
// Makes a report service with the students and results above.
const service = () => createReportService(createMemoryStudentRepo(students), createMemoryResultRepo(results));

test('class report has one row per student, sorted by name, with class totals', () => {
  // The report for everyone.
  const { data } = service().classReport({});
  // Rows are sorted by name.
  assert.deepEqual(data.students.map((r) => r.name), ['Aina', 'Danial', 'Mei Ling']);
  // Class totals: 3 students, all active, 4 results, 3 correct (75%), 35 points.
  assert.deepEqual(data.summary, { students: 3, activeStudents: 3, results: 4, correct: 3, accuracy: 0.75, points: 35 });
  // Aina's row.
  const aina = data.students[0];
  // She got 1 of 2 right.
  assert.equal(aina.accuracy, 0.5);
  // She has not started one of her assigned activities.
  assert.equal(aina.assignedNotStarted, 1);
});

test('class report numbers match the Progress Tracker for each student', () => {
  // The class report.
  const { data } = service().classReport({});
  // Aina's progress, calculated directly.
  const aina = students[1];
  const progress = summarizeProgress(aina, results.filter((r) => r.studentId === aina.id));
  // The report shows the same points and accuracy.
  assert.equal(data.students[0].points, progress.totals.points);
  assert.equal(data.students[0].accuracy, progress.totals.accuracy);
});

test('class report can be limited to one class group and a date range', () => {
  // Only the Morning class.
  const morning = service().classReport({ classGroup: 'Morning' }).data;
  assert.deepEqual(morning.students.map((r) => r.name), ['Aina', 'Mei Ling']);

  // Only 1-2 December.
  const firstWeek = service().classReport({ from: '2026-12-01', to: '2026-12-02' }).data;
  // Only r1 and r2 are in that range.
  assert.equal(firstWeek.summary.results, 2);
  // Two students played in that range.
  assert.equal(firstWeek.summary.activeStudents, 2);
  // Danial is still listed, with no activity.
  assert.equal(firstWeek.students.find((r) => r.name === 'Danial').results, 0);
});

test('plain dates are whole days in Malaysian time', () => {
  // 2026-12-04T23:30 Malaysia time = 2026-12-04T15:30Z, so it belongs to 4 December, not the 5th.
  const late = [{ id: 'x', studentId: 's1', activityId: 'a', correct: true, attempts: 1, points: 1, timestamp: '2026-12-04T15:30:00Z' }];
  // A service with only that result.
  const svc = createReportService(createMemoryStudentRepo(students), createMemoryResultRepo(late));
  // It counts on 4 December...
  assert.equal(svc.classReport({ from: '2026-12-04', to: '2026-12-04' }).data.summary.results, 1);
  // ...and not from 5 December.
  assert.equal(svc.classReport({ from: '2026-12-05' }).data.summary.results, 0);
  // 2026-12-05T07:00 Malaysia time = 2026-12-04T23:00Z, which belongs to the 5th.
  const early = [{ ...late[0], timestamp: '2026-12-04T23:00:00Z' }];
  // A service with only that result.
  const svc2 = createReportService(createMemoryStudentRepo(students), createMemoryResultRepo(early));
  // It counts on 5 December.
  assert.equal(svc2.classReport({ from: '2026-12-05', to: '2026-12-05' }).data.summary.results, 1);
});

test('bad filters are rejected', () => {
  // Not a date.
  assert.ok(parseFilters({ from: 'yesterday' }).error);
  // Start after end.
  assert.ok(parseFilters({ from: '2026-12-10', to: '2026-12-01' }).error);
  // The same filter given twice (?classGroup=a&classGroup=b).
  assert.ok(parseFilters({ classGroup: ['a', 'b'] }).error);
  // The service refuses bad filters with 400.
  assert.equal(service().classReport({ to: 'not-a-date' }).status, 400);
});

test('student report is the progress summary for the chosen dates', () => {
  // Aina's report from 3 December.
  const res = service().studentReport('s2', { from: '2026-12-03' });
  // It is a student report.
  assert.equal(res.data.type, 'student');
  // Only r3 is from 3 December on.
  assert.equal(res.data.totals.results, 1);
  // And it was correct, so 100%.
  assert.equal(res.data.totals.accuracy, 1);
  // A student that does not exist: not found.
  assert.equal(service().studentReport('nobody', {}).status, 404);
});

test('CSV export has a header row and one line per student or activity', () => {
  // The class report as CSV lines.
  const csv = classReportCsv(service().classReport({}).data).trim().split('\r\n');
  // A header plus 3 students.
  assert.equal(csv.length, 4);
  // The header starts with the expected columns.
  assert.match(csv[0], /^Student,Class group,Difficulty,/);
  // Aina's line: medium, 2 played, 1 correct, 50%, 10 points...
  assert.match(csv[1], /^Aina,Morning,medium,2,1,50,10,/);

  // Aina's student report as CSV lines.
  const studentCsv = studentReportCsv(service().studentReport('s2', {}).data).trim().split('\r\n');
  // A header plus her 2 assigned activities.
  assert.equal(studentCsv.length, 3);
  // Letters is assigned but never played.
  assert.match(studentCsv[2], /^literacy-letters,yes,0,/);
});

test('CSV cells are escaped and cannot become spreadsheet formulas', () => {
  // A comma: wrapped in quotes.
  assert.equal(cell('Tan, Mei Ling'), '"Tan, Mei Ling"');
  // Quotes inside: doubled and wrapped.
  assert.equal(cell('say "hi"'), '"say ""hi"""');
  // A formula: made into plain text with a ' in front (and wrapped because of the quotes).
  assert.equal(cell('=HYPERLINK("http://x")'), `"'=HYPERLINK(""http://x"")"`);
  // Text starting with - also gets a '.
  assert.equal(cell('-1'), "'-1");
  // But a real negative number stays a number.
  assert.equal(cell(-1), '-1');
  // Missing values become an empty cell.
  assert.equal(cell(null), '');
});

test('changing the time zone only needs a change in the config', () => {
  // A config set to UTC (no offset).
  const utc = { ...dashboardConfig, reports: { utcOffsetMinutes: 0 } };
  // With UTC, 1 December starts at midnight UTC.
  assert.equal(parseFilters({ from: '2026-12-01' }, utc).filters.from, Date.parse('2026-12-01T00:00:00Z'));
  // With the normal Malaysian config, it starts 8 hours earlier in UTC.
  assert.equal(parseFilters({ from: '2026-12-01' }).filters.from, Date.parse('2026-11-30T16:00:00Z'));
});
