const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { once } = require('node:events');
const { createAuthRouter } = require('../backend/src/modules/auth/auth');
const { createSessionStore } = require('../backend/src/modules/auth/sessionStore');
const { authenticate, authorize } = require('../backend/src/middleware/auth');
const { hashPassword } = require('../backend/src/modules/users/passwordHasher');
const { createMemoryUserRepo } = require('../backend/src/repositories/memoryUserRepo');

async function start(t) {
  const userRepo = createMemoryUserRepo([
    { id: 'admin', name: 'Admin', username: 'admin', passwordHash: hashPassword('admin-pass'), role: 'admin', active: true },
    { id: 'teacher', name: 'Teacher', username: 'teacher', passwordHash: hashPassword('teacher-pass'), role: 'teacher', active: true },
  ]);
  const sessions = createSessionStore();
  const app = express();
  app.use(express.json());
  app.use('/api/auth', createAuthRouter(userRepo, { sessions }));
  app.get('/protected', authenticate(sessions), authorize('admin'), (req, res) => res.json({ username: req.user.username }));
  const server = app.listen(0);
  await once(server, 'listening');
  t.after(() => { server.closeAllConnections?.(); server.close(); });
  const base = `http://localhost:${server.address().port}`;
  const request = async (path, options = {}) => {
    const response = await fetch(base + path, options);
    return { status: response.status, body: await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0] };
  };
  return { request, login: async (username, password) => (await request('/api/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password }),
  })).cookie };
}

test('missing session gets 401', async (t) => {
  const { request } = await start(t);
  const response = await request('/protected');
  assert.equal(response.status, 401);
  assert.deepEqual(response.body, { error: 'authentication required' });
});

test('authenticated user with wrong role gets 403', async (t) => {
  const { request, login } = await start(t);
  const cookie = await login('teacher', 'teacher-pass');
  const response = await request('/protected', { headers: { Cookie: cookie } });
  assert.equal(response.status, 403);
  assert.deepEqual(response.body, { error: 'forbidden' });
});

test('authenticated admin can pass role check', async (t) => {
  const { request, login } = await start(t);
  const cookie = await login('admin', 'admin-pass');
  const response = await request('/protected', { headers: { Cookie: cookie } });
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { username: 'admin' });
});
