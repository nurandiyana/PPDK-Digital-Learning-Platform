// Evidence for Maintainability: the student routes work with any repository that has
// list/get/save, so the database can be swapped without changing the routes. Needs Express.

// Node's built-in test runner.
const test = require('node:test');
// Node's built-in assertions (checks that fail the test if wrong).
const assert = require('node:assert/strict');
// Lets the test wait until the server is ready.
const { once } = require('node:events');
// The web framework.
const express = require('express');
// The code being tested.
const { createStudentsRouter } = require('../backend/src/modules/students/students');
// The default sensory settings, to compare against.
const { defaultSensory } = require('../backend/src/modules/students/studentsService');
// The in-memory student store used instead of a database.
const { createMemoryStudentRepo } = require('../backend/src/repositories/memoryStudentRepo');

// Starts a small test server with only the students routes.
// The server is closed after each test even if a check fails, so a failing test cannot hang the run.
async function start(t, config) {
  // Make the app.
  const app = express();
  // Read JSON request bodies.
  app.use(express.json());
  // Mount the students routes at /api/students with an empty store.
  app.use('/api/students', createStudentsRouter(createMemoryStudentRepo(), config));
  // Start on any free port.
  const server = app.listen(0);
  // Wait until it is ready.
  await once(server, 'listening');
  // Close the server when the test ends.
  t.after(() => { server.closeAllConnections?.(); server.close(); });
  // The address of the students routes.
  const base = `http://localhost:${server.address().port}/api/students`;
  // Sends a request and gives back the status and the JSON body.
  return async (method, path = '', body) => {
    // Send the request.
    const res = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    // Read the reply.
    return { status: res.status, body: await res.json() };
  };
}

test('teacher can add, list and edit a student', async (t) => {
  // Start the server.
  const call = await start(t);
  // Add a student: 201 = created.
  const added = await call('POST', '', { name: 'Danial', classGroup: 'Afternoon' });
  assert.equal(added.status, 201);
  // The list now has one student.
  const list = await call('GET');
  assert.equal(list.body.length, 1);
  // Change only the class group.
  const edited = await call('PUT', `/${added.body.id}`, { classGroup: 'Morning' });
  // The class group changed...
  assert.equal(edited.body.classGroup, 'Morning');
  // ...and the name stayed the same.
  assert.equal(edited.body.name, 'Danial');
});

test('teacher can assign activities and a difficulty level to a student', async (t) => {
  // Start the server.
  const call = await start(t);
  // Add a student.
  const { body: student } = await call('POST', '', { name: 'Aiman' });
  // New students start at the default level.
  assert.equal(student.difficultyLevel, 'easy');
  // Set a level and assign one activity.
  const updated = await call('PUT', `/${student.id}`, { difficultyLevel: 'hard', assignedActivities: ['literacy-letters'] });
  assert.equal(updated.status, 200);
  // Read the student back.
  const read = await call('GET', `/${student.id}`);
  // Both changes were saved.
  assert.equal(read.body.difficultyLevel, 'hard');
  assert.deepEqual(read.body.assignedActivities, ['literacy-letters']);
  // A level that does not exist is refused.
  const bad = await call('PUT', `/${student.id}`, { difficultyLevel: 'expert' });
  assert.equal(bad.status, 400);
});

test('teacher can update sensory settings and the child interface can read them', async (t) => {
  // Start the server.
  const call = await start(t);
  // Add a student.
  const { body: student } = await call('POST', '', { name: 'Mei Ling' });
  // Turn sound off and animations off.
  const updated = await call('PUT', `/${student.id}/sensory`, { soundOn: false, animations: 'none' });
  assert.equal(updated.status, 200);
  // Read the settings as the child interface would.
  const read = await call('GET', `/${student.id}/sensory`);
  // The two changes were saved.
  assert.equal(read.body.soundOn, false);
  assert.equal(read.body.animations, 'none');
  // Settings that were not sent keep their value.
  assert.equal(read.body.fontSize, defaultSensory().fontSize);
});

test('invalid input gets 400 and an unknown student gets 404', async (t) => {
  // Start the server.
  const call = await start(t);
  // No name: refused.
  const bad = await call('POST', '', { classGroup: 'Morning' });
  assert.equal(bad.status, 400);
  // The reply explains why.
  assert.ok(bad.body.error);
  // A student that does not exist: not found.
  const missing = await call('GET', '/no-such-id/sensory');
  assert.equal(missing.status, 404);
});
