// Evidence for Maintainability: reports reuse the Progress Tracker's calculation instead of
// repeating it, the CSV layout is one column list per report, and everything is tested
// without Express or a database.
const test = require('node:test');
const assert = require('node:assert/strict');
const { createReportService, parseFilters } = require('../backend/src/modules/report/reportService');
const { classReportCsv, studentReportCsv, cell } = require('../backend/src/modules/report/reportCsv');
const { summarizeProgress } = require('../backend/src/modules/progress/progressService');
const { createMemoryStudentRepo } = require('../backend/src/repositories/memoryStudentRepo');
const { createMemoryResultRepo } = require('../backend/src/repositories/memoryResultRepo');
const dashboardConfig = require('../backend/src/config/dashboardConfig');

const students = [
  { id: 's1', name: 'Mei Ling', classGroup: 'Morning', difficultyLevel: 'easy', assignedActivities: ['numeracy-counting'] },
  { id: 's2', name: 'Aina', classGroup: 'Morning', difficultyLevel: 'medium', assignedActivities: ['numeracy-counting', 'literacy-letters'] },
  { id: 's3', name: 'Danial', classGroup: 'Afternoon', difficultyLevel: 'easy', assignedActivities: [] },
];
const results = [
  { id: 'r1', studentId: 's1', activityId: 'numeracy-counting', correct: true, attempts: 1, points: 10, timestamp: '2026-12-01T01:00:00Z' },
  { id: 'r2', studentId: 's2', activityId: 'numeracy-counting', correct: false, attempts: 3, points: 0, timestamp: '2026-12-02T01:00:00Z' },
  { id: 'r3', studentId: 's2', activityId: 'numeracy-counting', correct: true, attempts: 1, points: 10, timestamp: '2026-12-03T01:00:00Z' },
  { id: 'r4', studentId: 's3', activityId: 'literacy-letters', correct: true, attempts: 1, points: 15, timestamp: '2026-12-10T01:00:00Z' },
];
const service = () => createReportService(createMemoryStudentRepo(students), createMemoryResultRepo(results));

test('class report has one row per student, sorted by name, with class totals', () => {
  const { data } = service().classReport({});
  assert.deepEqual(data.students.map((r) => r.name), ['Aina', 'Danial', 'Mei Ling']);
  assert.deepEqual(data.summary, { students: 3, activeStudents: 3, results: 4, correct: 3, accuracy: 0.75, points: 35 });
  const aina = data.students[0];
  assert.equal(aina.accuracy, 0.5);
  assert.equal(aina.assignedNotStarted, 1);
});

test('class report numbers match the Progress Tracker for each student', () => {
  const { data } = service().classReport({});
  const aina = students[1];
  const progress = summarizeProgress(aina, results.filter((r) => r.studentId === aina.id));
  assert.equal(data.students[0].points, progress.totals.points);
  assert.equal(data.students[0].accuracy, progress.totals.accuracy);
});

test('class report can be limited to one class group and a date range', () => {
  const morning = service().classReport({ classGroup: 'Morning' }).data;
  assert.deepEqual(morning.students.map((r) => r.name), ['Aina', 'Mei Ling']);

  const firstWeek = service().classReport({ from: '2026-12-01', to: '2026-12-02' }).data;
  assert.equal(firstWeek.summary.results, 2); // r1 and r2 only
  assert.equal(firstWeek.summary.activeStudents, 2);
  assert.equal(firstWeek.students.find((r) => r.name === 'Danial').results, 0); // still listed, with no activity
});

test('plain dates are whole days in Malaysian time', () => {
  // 2026-12-04T23:30 Malaysia time = 2026-12-04T15:30Z, so it belongs to 4 December, not the 5th.
  const late = [{ id: 'x', studentId: 's1', activityId: 'a', correct: true, attempts: 1, points: 1, timestamp: '2026-12-04T15:30:00Z' }];
  const svc = createReportService(createMemoryStudentRepo(students), createMemoryResultRepo(late));
  assert.equal(svc.classReport({ from: '2026-12-04', to: '2026-12-04' }).data.summary.results, 1);
  assert.equal(svc.classReport({ from: '2026-12-05' }).data.summary.results, 0);
  // 2026-12-05T07:00 Malaysia time = 2026-12-04T23:00Z, which belongs to the 5th.
  const early = [{ ...late[0], timestamp: '2026-12-04T23:00:00Z' }];
  const svc2 = createReportService(createMemoryStudentRepo(students), createMemoryResultRepo(early));
  assert.equal(svc2.classReport({ from: '2026-12-05', to: '2026-12-05' }).data.summary.results, 1);
});

test('bad filters are rejected', () => {
  assert.ok(parseFilters({ from: 'yesterday' }).error);
  assert.ok(parseFilters({ from: '2026-12-10', to: '2026-12-01' }).error);
  assert.ok(parseFilters({ classGroup: ['a', 'b'] }).error); // ?classGroup=a&classGroup=b
  assert.equal(service().classReport({ to: 'not-a-date' }).status, 400);
});

test('student report is the progress summary for the chosen dates', () => {
  const res = service().studentReport('s2', { from: '2026-12-03' });
  assert.equal(res.data.type, 'student');
  assert.equal(res.data.totals.results, 1);
  assert.equal(res.data.totals.accuracy, 1);
  assert.equal(service().studentReport('nobody', {}).status, 404);
});

test('CSV export has a header row and one line per student or activity', () => {
  const csv = classReportCsv(service().classReport({}).data).trim().split('\r\n');
  assert.equal(csv.length, 4);
  assert.match(csv[0], /^Student,Class group,Difficulty,/);
  assert.match(csv[1], /^Aina,Morning,medium,2,1,50,10,/);

  const studentCsv = studentReportCsv(service().studentReport('s2', {}).data).trim().split('\r\n');
  assert.equal(studentCsv.length, 3); // header + 2 assigned activities
  assert.match(studentCsv[2], /^literacy-letters,yes,0,/);
});

test('CSV cells are escaped and cannot become spreadsheet formulas', () => {
  assert.equal(cell('Tan, Mei Ling'), '"Tan, Mei Ling"');
  assert.equal(cell('say "hi"'), '"say ""hi"""');
  assert.equal(cell('=HYPERLINK("http://x")'), `"'=HYPERLINK(""http://x"")"`);
  assert.equal(cell('-1'), "'-1"); // text, not a number
  assert.equal(cell(-1), '-1');
  assert.equal(cell(null), '');
});

test('changing the time zone only needs a change in the config', () => {
  const utc = { ...dashboardConfig, reports: { utcOffsetMinutes: 0 } };
  assert.equal(parseFilters({ from: '2026-12-01' }, utc).filters.from, Date.parse('2026-12-01T00:00:00Z'));
  assert.equal(parseFilters({ from: '2026-12-01' }).filters.from, Date.parse('2026-11-30T16:00:00Z'));
});
