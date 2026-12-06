// Evidence for Maintainability: the progress route shares the student store with the students
// module and reads the same result store the Learning Activity and Sync modules write to,
// so the modules work together through repositories without calling each other. Needs Express.

// Node's built-in test runner.
const test = require('node:test');
// Node's built-in assertions.
const assert = require('node:assert/strict');
// Lets the test wait until the server is ready.
const { once } = require('node:events');
// The web framework.
const express = require('express');
// The students routes (to add a student) and the progress routes (being tested).
const { createStudentsRouter } = require('../backend/src/modules/students/students');
const { createProgressRouter } = require('../backend/src/modules/progress/progress');
// In-memory stores used instead of a database.
const { createMemoryStudentRepo } = require('../backend/src/repositories/memoryStudentRepo');
const { createMemoryResultRepo } = require('../backend/src/repositories/memoryResultRepo');

// Starts a test server with the students and progress routes sharing the same stores.
// The server is closed after each test even if a check fails, so a failing test cannot hang the run.
async function start(t) {
  // One student store shared by both modules.
  const studentRepo = createMemoryStudentRepo();
  // One result store, as Learning Activity and Sync would fill it.
  const resultRepo = createMemoryResultRepo();
  // Make the app.
  const app = express();
  // Read JSON request bodies.
  app.use(express.json());
  // Mount the students routes.
  app.use('/api/students', createStudentsRouter(studentRepo));
  // Mount the progress routes.
  app.use('/api/progress', createProgressRouter(studentRepo, resultRepo));
  // Start on any free port.
  const server = app.listen(0);
  // Wait until it is ready.
  await once(server, 'listening');
  // Close the server when the test ends.
  t.after(() => { server.closeAllConnections?.(); server.close(); });
  // The address of the API.
  const base = `http://localhost:${server.address().port}/api`;
  // Sends a request and gives back the status and the JSON body.
  const call = async (method, path, body) => {
    // Send the request.
    const res = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    // Read the reply.
    return { status: res.status, body: await res.json() };
  };
  // Give the test the request helper and the result store.
  return { call, resultRepo };
}

test('teacher sees progress built from the results saved for a student', async (t) => {
  // Start the server.
  const s = await start(t);
  // Add a student with two assigned activities.
  const { body: student } = await s.call('POST', '/students', { name: 'Danial', assignedActivities: ['numeracy-counting', 'literacy-letters'] });
  // Save results as the Learning Activity / Sync modules would: one for Danial...
  s.resultRepo.save({ id: 'r1', studentId: student.id, activityId: 'numeracy-counting', correct: true, attempts: 1, points: 10, timestamp: '2026-12-01T09:00:00Z' });
  // ...and one for another student.
  s.resultRepo.save({ id: 'r2', studentId: 'someone-else', activityId: 'numeracy-counting', correct: true, attempts: 1, points: 99, timestamp: '2026-12-01T09:00:00Z' });

  // Ask for Danial's progress.
  const res = await s.call('GET', `/progress/${student.id}`);
  // It worked.
  assert.equal(res.status, 200);
  // It is Danial's.
  assert.equal(res.body.name, 'Danial');
  // Only Danial's points are counted, not the other student's.
  assert.equal(res.body.totals.points, 10);
  // The activity he has not played yet is listed.
  assert.deepEqual(res.body.assigned.notStarted, ['literacy-letters']);
});

test('progress for an unknown student gets 404', async (t) => {
  // Start the server.
  const s = await start(t);
  // A student that does not exist.
  const res = await s.call('GET', '/progress/no-such-id');
  // Not found, with an explanation.
  assert.equal(res.status, 404);
  assert.ok(res.body.error);
});
