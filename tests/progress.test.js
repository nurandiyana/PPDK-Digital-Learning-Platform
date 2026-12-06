// Evidence for Maintainability: the progress route shares the student store with the students
// module and reads the same result store the Learning Activity and Sync modules write to,
// so the modules work together through repositories without calling each other. Needs Express.
const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const express = require('express');
const { createStudentsRouter } = require('../backend/src/modules/students/students');
const { createProgressRouter } = require('../backend/src/modules/progress/progress');
const { createMemoryStudentRepo } = require('../backend/src/repositories/memoryStudentRepo');
const { createMemoryResultRepo } = require('../backend/src/repositories/memoryResultRepo');

async function start() {
  const studentRepo = createMemoryStudentRepo();
  const resultRepo = createMemoryResultRepo();
  const app = express();
  app.use(express.json());
  app.use('/api/students', createStudentsRouter(studentRepo));
  app.use('/api/progress', createProgressRouter(studentRepo, resultRepo));
  const server = app.listen(0);
  await once(server, 'listening');
  const base = `http://localhost:${server.address().port}/api`;
  const call = async (method, path, body) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  };
  return { call, resultRepo, close: () => { server.closeAllConnections?.(); server.close(); } };
}

test('teacher sees progress built from the results saved for a student', async () => {
  const s = await start();
  const { body: student } = await s.call('POST', '/students', { name: 'Danial', assignedActivities: ['numeracy-counting', 'literacy-letters'] });
  // Results as the Learning Activity / Sync modules would save them.
  s.resultRepo.save({ id: 'r1', studentId: student.id, activityId: 'numeracy-counting', correct: true, attempts: 1, points: 10, timestamp: '2026-12-01T09:00:00Z' });
  s.resultRepo.save({ id: 'r2', studentId: 'someone-else', activityId: 'numeracy-counting', correct: true, attempts: 1, points: 99, timestamp: '2026-12-01T09:00:00Z' });

  const res = await s.call('GET', `/progress/${student.id}`);
  assert.equal(res.status, 200);
  assert.equal(res.body.name, 'Danial');
  assert.equal(res.body.totals.points, 10); // other students' results are not counted
  assert.deepEqual(res.body.assigned.notStarted, ['literacy-letters']);
  s.close();
});

test('progress for an unknown student gets 404', async () => {
  const s = await start();
  const res = await s.call('GET', '/progress/no-such-id');
  assert.equal(res.status, 404);
  assert.ok(res.body.error);
  s.close();
});
