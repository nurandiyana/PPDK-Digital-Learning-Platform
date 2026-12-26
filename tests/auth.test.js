// Evidence for Security (Member 1): login checks the password, each role can only
// reach its own routes, and a logged-out token stops working. Uses the demo app,
// whose sample accounts (one admin, two teachers, one child) get random passwords.

// Node's built-in test runner and assertions.
const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
// The code being tested.
const { createDemoApp } = require('../backend/src/dev/dashboardDemo');

// Starts the demo app on a free port with a request helper (token optional).
async function start(t) {
  const { app, passwords } = createDemoApp();
  const server = app.listen(0);
  await once(server, 'listening');
  t.after(() => { server.closeAllConnections?.(); server.close(); });
  const base = `http://localhost:${server.address().port}`;
  const call = (path, { token, method = 'GET', body } = {}) => fetch(base + path, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const login = async (username, password) => {
    const res = await call('/api/auth/login', { method: 'POST', body: { username, password } });
    return { status: res.status, body: await res.json() };
  };
  return { call, login, passwords };
}

test('correct login works for every role and never sends the password hash', async (t) => {
  const { login, passwords } = await start(t);
  for (const [username, role] of [['admin', 'admin'], ['siti', 'teacher'], ['aina', 'child']]) {
    const { status, body } = await login(username, passwords[username]);
    assert.equal(status, 200, username);
    assert.equal(body.user.role, role);
    assert.ok(body.token.length > 20);
    assert.equal(body.user.passwordHash, undefined);
  }
});

test('wrong password, unknown user and inactive account all get the same 401', async (t) => {
  const { login, passwords } = await start(t);
  const wrong = await login('admin', 'not-the-password');
  const unknown = await login('nobody', passwords.admin);
  const inactive = await login('ahmad', passwords.ahmad); // ahmad is deactivated in the seed
  for (const result of [wrong, unknown, inactive]) assert.equal(result.status, 401);
  // The message does not reveal whether the username or the password was wrong.
  assert.equal(wrong.body.error, unknown.body.error);
  assert.equal(wrong.body.error, inactive.body.error);
});

test('no token gets 401, the wrong role gets 403, the right role gets through', async (t) => {
  const { call, login, passwords } = await start(t);
  const admin = (await login('admin', passwords.admin)).body.token;
  const teacher = (await login('siti', passwords.siti)).body.token;
  const child = (await login('aina', passwords.aina)).body.token;

  // No token at all: 401.
  assert.equal((await call('/api/users')).status, 401);
  assert.equal((await call('/api/students')).status, 401);
  // Child and teacher may not use the admin-only user routes: 403.
  assert.equal((await call('/api/users', { token: child })).status, 403);
  assert.equal((await call('/api/users', { token: teacher })).status, 403);
  // Child may not use the staff-only dashboard routes either.
  assert.equal((await call('/api/students', { token: child })).status, 403);
  assert.equal((await call('/api/reports', { token: child })).status, 403);
  // Teacher may not change content; admin may.
  assert.equal((await call('/api/content', { token: teacher, method: 'POST', body: { title: 'X', type: 'image', category: 'numeracy', url: '/x.png' } })).status, 403);
  assert.equal((await call('/api/content', { token: admin, method: 'POST', body: { title: 'X', type: 'image', category: 'numeracy', url: '/x.png' } })).status, 201);
  // Any logged-in user may read published content (the child interface needs it).
  assert.equal((await call('/api/content?status=published', { token: child })).status, 200);
  // The right roles get through.
  assert.equal((await call('/api/users', { token: admin })).status, 200);
  assert.equal((await call('/api/students', { token: teacher })).status, 200);
});

test('me returns the logged-in user, and logout kills the token', async (t) => {
  const { call, login, passwords } = await start(t);
  const { token, user } = (await login('siti', passwords.siti)).body;
  const me = await (await call('/api/auth/me', { token })).json();
  assert.equal(me.username, user.username);
  assert.equal(me.passwordHash, undefined);
  // Logout, then the same token is rejected everywhere.
  assert.equal((await call('/api/auth/logout', { token, method: 'POST' })).status, 200);
  assert.equal((await call('/api/auth/me', { token })).status, 401);
  assert.equal((await call('/api/students', { token })).status, 401);
});

test('me returns the right user for every account, even with tokens interleaved', async (t) => {
  const { call, login, passwords } = await start(t);
  const tokens = {};
  const expected = { admin: ['Puan Rohani', 'admin'], siti: ['Cikgu Siti', 'teacher'], aina: ['Aina', 'child'] };
  // Log in as each account in turn (like switching users on a shared tablet) and ask /me each time.
  for (const username of ['admin', 'siti', 'aina']) {
    const { body } = await login(username, passwords[username]);
    tokens[username] = body.token;
    const me = await (await call('/api/auth/me', { token: body.token })).json();
    assert.equal(me.username, username);
    assert.equal(me.name, expected[username][0]);
    assert.equal(me.role, expected[username][1]);
  }
  // Afterwards, every earlier token must still name its own account — never the latest one (e.g. aina's token must not answer "Puan Rohani").
  for (const username of ['aina', 'admin', 'siti']) {
    const me = await (await call('/api/auth/me', { token: tokens[username] })).json();
    assert.equal(me.username, username);
    assert.equal(me.name, expected[username][0]);
  }
});

test('switching accounts and logging out only affects that account token', async (t) => {
  const { call, login, passwords } = await start(t);
  const admin = (await login('admin', passwords.admin)).body.token;
  const aina = (await login('aina', passwords.aina)).body.token;
  // Log the admin out: her token dies, Aina's keeps naming Aina.
  assert.equal((await call('/api/auth/logout', { token: admin, method: 'POST' })).status, 200);
  assert.equal((await call('/api/auth/me', { token: admin })).status, 401);
  const me = await (await call('/api/auth/me', { token: aina })).json();
  assert.equal(me.username, 'aina');
  assert.equal(me.role, 'child');
});

test('auth answers are never stored by a browser or proxy cache', async (t) => {
  const { call, passwords } = await start(t);
  const loginRes = await call('/api/auth/login', { method: 'POST', body: { username: 'aina', password: passwords.aina } });
  assert.equal(loginRes.headers.get('cache-control'), 'no-store');
  const { token } = await loginRes.json();
  const meRes = await call('/api/auth/me', { token });
  assert.equal(meRes.headers.get('cache-control'), 'no-store');
});

test('the login page is served', async (t) => {
  const { call } = await start(t);
  const page = await call('/src/interfaces/login/');
  assert.equal(page.status, 200);
  assert.match(await page.text(), /login\.js/);
});
