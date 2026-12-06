// Evidence for Maintainability: report routes only handle HTTP (filters, JSON or CSV download)
// and reuse the shared student and result stores. Needs Express.

// Node's built-in test runner.
const test = require('node:test');
// Node's built-in assertions.
const assert = require('node:assert/strict');
// Lets the test wait until the server is ready.
const { once } = require('node:events');
// The web framework.
const express = require('express');
// The code being tested.
const { createReportRouter } = require('../backend/src/modules/report/report');
// In-memory stores used instead of a database.
const { createMemoryStudentRepo } = require('../backend/src/repositories/memoryStudentRepo');
const { createMemoryResultRepo } = require('../backend/src/repositories/memoryResultRepo');

// Starts a test server with the report routes, two students and one result.
// The server is closed after each test even if a check fails, so a failing test cannot hang the run.
async function start(t) {
  // Two students in different class groups.
  const studentRepo = createMemoryStudentRepo([
    { id: 's1', name: 'Aina', classGroup: 'Morning', difficultyLevel: 'easy', assignedActivities: ['numeracy-counting'] },
    { id: 's2', name: 'Danial', classGroup: 'Afternoon', difficultyLevel: 'easy', assignedActivities: [] },
  ]);
  // One result for Aina.
  const resultRepo = createMemoryResultRepo([
    { id: 'r1', studentId: 's1', activityId: 'numeracy-counting', correct: true, attempts: 1, points: 10, timestamp: '2026-12-01T01:00:00Z' },
  ]);
  // Make the app.
  const app = express();
  // Mount the report routes at /api/reports.
  app.use('/api/reports', createReportRouter(studentRepo, resultRepo));
  // Start on any free port.
  const server = app.listen(0);
  // Wait until it is ready.
  await once(server, 'listening');
  // The address of the report routes.
  const base = `http://localhost:${server.address().port}/api/reports`;
  // Sends a GET request and gives back the raw response.
  const get = (path) => fetch(base + path);
  // Close the server when the test ends.
  t.after(() => { server.closeAllConnections?.(); server.close(); });
  // Give the test the request helper.
  return { get };
}

test('teacher can view the class report filtered by class group', async (t) => {
  // Start the server.
  const s = await start(t);
  // Only the Morning class.
  const res = await s.get('?classGroup=Morning');
  // It worked.
  assert.equal(res.status, 200);
  // Read the JSON.
  const body = await res.json();
  // Only Aina is in the Morning class.
  assert.equal(body.students.length, 1);
  // Her 10 points are the class total.
  assert.equal(body.summary.points, 10);
});

test('teacher can download the class report as a CSV file', async (t) => {
  // Start the server.
  const s = await start(t);
  // Ask for CSV.
  const res = await s.get('?format=csv');
  // It worked.
  assert.equal(res.status, 200);
  // The reply is marked as CSV.
  assert.match(res.headers.get('content-type'), /text\/csv/);
  // The browser is told to download it with a dated file name (Express may leave out the quotes).
  assert.match(res.headers.get('content-disposition'), /attachment; filename="?class-report-\d{4}-\d{2}-\d{2}\.csv"?/);
  // Split the file into lines.
  const lines = (await res.text()).trim().split('\r\n');
  // A header line plus one line per student.
  assert.equal(lines.length, 3);
});

test('teacher can view and download an individual student report', async (t) => {
  // Start the server.
  const s = await start(t);
  // Aina's report from 1 December.
  const json = await (await s.get('/students/s1?from=2026-12-01')).json();
  // Her 10 points are included.
  assert.equal(json.totals.points, 10);
  // The same report as CSV.
  const csv = await s.get('/students/s1?format=csv');
  // It downloads as a student report file.
  assert.match(csv.headers.get('content-disposition'), /student-report-/);
});

test('bad requests get 400 and an unknown student gets 404', async (t) => {
  // Start the server.
  const s = await start(t);
  // A format that is not offered: refused.
  assert.equal((await s.get('?format=pdf')).status, 400);
  // A date that is not a date: refused.
  assert.equal((await s.get('?from=yesterday')).status, 400);
  // A student that does not exist: not found.
  assert.equal((await s.get('/students/nobody')).status, 404);
});
