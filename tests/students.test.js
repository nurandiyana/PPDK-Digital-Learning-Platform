// Evidence for Maintainability: the student routes work with any repository that has
// list/get/save, so the database can be swapped without changing the routes. Needs Express.
const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const express = require('express');
const { createStudentsRouter } = require('../backend/src/modules/students/students');
const { defaultSensory } = require('../backend/src/modules/students/studentsService');
const { createMemoryStudentRepo } = require('../backend/src/repositories/memoryStudentRepo');

async function start(config) {
  const app = express();
  app.use(express.json());
  app.use('/api/students', createStudentsRouter(createMemoryStudentRepo(), config));
  const server = app.listen(0);
  await once(server, 'listening');
  const base = `http://localhost:${server.address().port}/api/students`;
  const call = async (method, path = '', body) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  };
  return { call, close: () => { server.closeAllConnections?.(); server.close(); } };
}

test('teacher can add, list and edit a student', async () => {
  const s = await start();
  const added = await s.call('POST', '', { name: 'Danial', classGroup: 'Afternoon' });
  assert.equal(added.status, 201);
  const list = await s.call('GET');
  assert.equal(list.body.length, 1);
  const edited = await s.call('PUT', `/${added.body.id}`, { classGroup: 'Morning' });
  assert.equal(edited.body.classGroup, 'Morning');
  assert.equal(edited.body.name, 'Danial');
  s.close();
});

test('teacher can assign activities and a difficulty level to a student', async () => {
  const s = await start();
  const { body: student } = await s.call('POST', '', { name: 'Aiman' });
  assert.equal(student.difficultyLevel, 'easy');
  const updated = await s.call('PUT', `/${student.id}`, { difficultyLevel: 'hard', assignedActivities: ['literacy-letters'] });
  assert.equal(updated.status, 200);
  const read = await s.call('GET', `/${student.id}`);
  assert.equal(read.body.difficultyLevel, 'hard');
  assert.deepEqual(read.body.assignedActivities, ['literacy-letters']);
  const bad = await s.call('PUT', `/${student.id}`, { difficultyLevel: 'expert' });
  assert.equal(bad.status, 400);
  s.close();
});

test('teacher can update sensory settings and the child interface can read them', async () => {
  const s = await start();
  const { body: student } = await s.call('POST', '', { name: 'Mei Ling' });
  const updated = await s.call('PUT', `/${student.id}/sensory`, { soundOn: false, animations: 'none' });
  assert.equal(updated.status, 200);
  const read = await s.call('GET', `/${student.id}/sensory`);
  assert.equal(read.body.soundOn, false);
  assert.equal(read.body.animations, 'none');
  assert.equal(read.body.fontSize, defaultSensory().fontSize); // untouched settings keep their value
  s.close();
});

test('invalid input gets 400 and an unknown student gets 404', async () => {
  const s = await start();
  const bad = await s.call('POST', '', { classGroup: 'Morning' });
  assert.equal(bad.status, 400);
  assert.ok(bad.body.error);
  const missing = await s.call('GET', '/no-such-id/sensory');
  assert.equal(missing.status, 404);
  s.close();
});