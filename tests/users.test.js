// Evidence for Maintainability: the user routes only handle HTTP and work with any user store
// that has list/get/findByUsername/save. Needs Express.

// Node's built-in test runner.
const test = require('node:test');
// Node's built-in assertions.
const assert = require('node:assert/strict');
// Lets the test wait until the server is ready.
const { once } = require('node:events');
// The web framework.
const express = require('express');
// The code being tested.
const { createUsersRouter } = require('../backend/src/modules/users/users');
// In-memory stores used instead of a database.
const { createMemoryUserRepo } = require('../backend/src/repositories/memoryUserRepo');
const { createMemoryStudentRepo } = require('../backend/src/repositories/memoryStudentRepo');

// Starts a small test server with only the users routes.
// The server is closed after each test even if a check fails, so a failing test cannot hang the run.
async function start(t) {
  // One student, so child accounts can be linked.
  const studentRepo = createMemoryStudentRepo([{ id: 's1', name: 'Aina' }]);
  // Make the app.
  const app = express();
  // Read JSON request bodies.
  app.use(express.json());
  // Mount the users routes at /api/users.
  app.use('/api/users', createUsersRouter(createMemoryUserRepo(), undefined, { studentRepo }));
  // Start on any free port.
  const server = app.listen(0);
  // Wait until it is ready.
  await once(server, 'listening');
  // Close the server when the test ends.
  t.after(() => { server.closeAllConnections?.(); server.close(); });
  // The address of the users routes.
  const base = `http://localhost:${server.address().port}/api/users`;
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

test('admin can add, list, read and update accounts', async (t) => {
  // Start the server.
  const call = await start(t);
  // Add a teacher: 201 = created.
  const added = await call('POST', '', { name: 'Cikgu Siti', username: 'siti', password: 'secret-pass', role: 'teacher' });
  assert.equal(added.status, 201);
  // The password hash is never sent back.
  assert.equal(added.body.passwordHash, undefined);
  // Add a child linked to student s1.
  const child = await call('POST', '', { name: 'Aina', username: 'aina', password: 'secret-pass', role: 'child', studentId: 's1' });
  assert.equal(child.status, 201);
  // List only teachers.
  const teachers = await call('GET', '?role=teacher');
  assert.deepEqual(teachers.body.map((u) => u.username), ['siti']);
  // Read one account.
  const one = await call('GET', `/${added.body.id}`);
  assert.equal(one.body.name, 'Cikgu Siti');
  // Deactivate it.
  const updated = await call('PUT', `/${added.body.id}`, { active: false });
  assert.equal(updated.body.active, false);
});

test('bad input gets 400, a taken username 409 and an unknown id 404', async (t) => {
  // Start the server.
  const call = await start(t);
  // Missing fields: 400.
  assert.equal((await call('POST', '', { name: 'X' })).status, 400);
  // Add one account.
  await call('POST', '', { name: 'Cikgu Siti', username: 'siti', password: 'secret-pass', role: 'teacher' });
  // Same username again: 409.
  assert.equal((await call('POST', '', { name: 'Other', username: 'siti', password: 'secret-pass', role: 'teacher' })).status, 409);
  // Unknown id: 404.
  assert.equal((await call('GET', '/nobody')).status, 404);
});
