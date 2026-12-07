const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { once } = require('node:events');
const { createAuthRouter } = require('../backend/src/modules/auth/auth');
const { hashPassword } = require('../backend/src/modules/users/passwordHasher');
const { createMemoryUserRepo } = require('../backend/src/repositories/memoryUserRepo');

async function start(t) {
  const userRepo = createMemoryUserRepo([{
    id: 'u1', name: 'Cikgu Siti', username: 'siti', passwordHash: hashPassword('secret-pass'),
    role: 'teacher', studentId: null, active: true,
  }]);
  const app = express();
  app.use(express.json());
  app.use('/api/auth', createAuthRouter(userRepo));
  const server = app.listen(0);
  await once(server, 'listening');
  t.after(() => { server.closeAllConnections?.(); server.close(); });
  const base = `http://localhost:${server.address().port}/api/auth`;
  return async (path, options = {}) => {
    const response = await fetch(base + path, options);
    return { status: response.status, headers: response.headers, body: response.status === 204 ? null : await response.json() };
  };
}

const json = (body) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

test('POST /api/auth/login returns the safe user and a session cookie', async (t) => {
  const call = await start(t);
  const response = await call('/login', json({ username: 'siti', password: 'secret-pass' }));

  assert.equal(response.status, 200);
  assert.equal(response.body.username, 'siti');
  assert.equal(response.body.passwordHash, undefined);
  assert.match(response.headers.get('set-cookie'), /ppdk_session=.*HttpOnly/);
});

test('GET /api/auth/me returns 401 without a session', async (t) => {
  const call = await start(t);
  const response = await call('/me');

  assert.deepEqual(response.body, { error: 'authentication required' });
  assert.equal(response.status, 401);
});

test('GET /api/auth/me returns the logged-in user with the session cookie', async (t) => {
  const call = await start(t);
  const login = await call('/login', json({ username: 'siti', password: 'secret-pass' }));
  const response = await call('/me', { headers: { Cookie: login.headers.get('set-cookie').split(';')[0] } });

  assert.equal(response.status, 200);
  assert.equal(response.body.username, 'siti');
});

test('POST /api/auth/logout clears the session cookie', async (t) => {
  const call = await start(t);
  const login = await call('/login', json({ username: 'siti', password: 'secret-pass' }));
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const logout = await call('/logout', { method: 'POST', headers: { Cookie: cookie } });
  const after = await call('/me', { headers: { Cookie: cookie } });

  assert.equal(logout.status, 204);
  assert.match(logout.headers.get('set-cookie'), /Max-Age=0/);
  assert.equal(after.status, 401);
});

test('POST /api/auth/login returns 401 for invalid credentials', async (t) => {
  const call = await start(t);
  const response = await call('/login', json({ username: 'siti', password: 'wrong-pass' }));

  assert.deepEqual(response, {
    status: 401,
    headers: response.headers,
    body: { error: 'invalid username or password' },
  });
});

test('POST /api/auth/login returns 400 when credentials are missing', async (t) => {
  const call = await start(t);
  const response = await call('/login', json({}));

  assert.deepEqual(response.body, { error: 'username and password are required' });
  assert.equal(response.status, 400);
});
