// Evidence for Maintainability: report routes only handle HTTP (filters, JSON or CSV download)
// and reuse the shared student and result stores. Needs Express.
const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const express = require('express');
const { createReportRouter } = require('../backend/src/modules/report/report');
const { createMemoryStudentRepo } = require('../backend/src/repositories/memoryStudentRepo');
const { createMemoryResultRepo } = require('../backend/src/repositories/memoryResultRepo');

// The server is closed after each test even if an assertion fails, so a failing test cannot hang the run.
async function start(t) {
  const studentRepo = createMemoryStudentRepo([
    { id: 's1', name: 'Aina', classGroup: 'Morning', difficultyLevel: 'easy', assignedActivities: ['numeracy-counting'] },
    { id: 's2', name: 'Danial', classGroup: 'Afternoon', difficultyLevel: 'easy', assignedActivities: [] },
  ]);
  const resultRepo = createMemoryResultRepo([
    { id: 'r1', studentId: 's1', activityId: 'numeracy-counting', correct: true, attempts: 1, points: 10, timestamp: '2026-12-01T01:00:00Z' },
  ]);
  const app = express();
  app.use('/api/reports', createReportRouter(studentRepo, resultRepo));
  const server = app.listen(0);
  await once(server, 'listening');
  const base = `http://localhost:${server.address().port}/api/reports`;
  const get = (path) => fetch(base + path);
  t.after(() => { server.closeAllConnections?.(); server.close(); });
  return { get };
}

test('teacher can view the class report filtered by class group', async (t) => {
  const s = await start(t);
  const res = await s.get('?classGroup=Morning');
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.students.length, 1);
  assert.equal(body.summary.points, 10);
});

test('teacher can download the class report as a CSV file', async (t) => {
  const s = await start(t);
  const res = await s.get('?format=csv');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/csv/);
  assert.match(res.headers.get('content-disposition'), /attachment; filename="?class-report-\d{4}-\d{2}-\d{2}\.csv"?/);
  const lines = (await res.text()).trim().split('\r\n');
  assert.equal(lines.length, 3); // header + 2 students
});

test('teacher can view and download an individual student report', async (t) => {
  const s = await start(t);
  const json = await (await s.get('/students/s1?from=2026-12-01')).json();
  assert.equal(json.totals.points, 10);
  const csv = await s.get('/students/s1?format=csv');
  assert.match(csv.headers.get('content-disposition'), /student-report-/);
});

test('bad requests get 400 and an unknown student gets 404', async (t) => {
  const s = await start(t);
  assert.equal((await s.get('?format=pdf')).status, 400);
  assert.equal((await s.get('?from=yesterday')).status, 400);
  assert.equal((await s.get('/students/nobody')).status, 404);
});
