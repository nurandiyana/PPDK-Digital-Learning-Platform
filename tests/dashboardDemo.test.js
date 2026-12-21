// Checks that the dashboard demo server puts all five modules and the web pages together
// correctly, using the sample data. Evidence for Maintainability: the modules are joined
// only through shared stores and the settings route, so each one could be replaced on its own.

// Node's built-in test runner.
const test = require('node:test');
// Node's built-in assertions.
const assert = require('node:assert/strict');
// Lets the test wait until the server is ready.
const { once } = require('node:events');
// The code being tested.
const { createDemoApp } = require('../backend/src/dev/dashboardDemo');
// The sample data, so the test can choose "now".
const { createDashboardSeed } = require('../database/seed/dashboardSeed');
// The settings route helper and the config, to compare against.
const { publicSettings } = require('../backend/src/modules/settings/settings');
const dashboardConfig = require('../backend/src/config/dashboardConfig');

// Starts the demo app on a free port. The server is closed after each test.
async function start(t) {
  // Build the app with sample data dated around 6 December 2026.
  const { app, passwords } = createDemoApp(createDashboardSeed(Date.parse('2026-12-06T04:00:00Z')));
  // Start on any free port.
  const server = app.listen(0);
  // Wait until it is ready.
  await once(server, 'listening');
  // Close the server when the test ends.
  t.after(() => { server.closeAllConnections?.(); server.close(); });
  // The server's address.
  const base = `http://localhost:${server.address().port}`;
  // Log in as the admin (Member 1's auth): these tests check the modules, not the login.
  const loginRes = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: passwords.admin }),
  });
  const { token } = await loginRes.json();
  // Sends a request (with the admin token unless the caller sets its own) and gives back the raw response.
  const call = (path, options = {}) => fetch(base + path, {
    ...options,
    headers: { Authorization: `Bearer ${token}`, ...(options.headers || {}) },
  });
  // Give the test the request helper and the passwords.
  return { call, passwords };
}

test('the settings route sends the config the pages build their forms from', async (t) => {
  // Start the server.
  const { call } = await start(t);
  // Ask for the settings.
  const settings = await (await call('/api/settings')).json();
  // They match the config.
  assert.deepEqual(settings, JSON.parse(JSON.stringify(publicSettings(dashboardConfig))));
  // The difficulty levels the teacher's dropdown will show are the ones in the config.
  assert.deepEqual(settings.difficultyLevels, dashboardConfig.difficultyLevels);
});

test('all five modules work together on the sample data', async (t) => {
  // Start the server.
  const { call } = await start(t);
  // Four sample students.
  assert.equal((await (await call('/api/students')).json()).length, 4);
  // Aina's progress comes from the shared result store: 10 + 10 + 10 + 5 points.
  const progress = await (await call('/api/progress/stu-aina')).json();
  assert.equal(progress.totals.points, 35);
  // The class report covers every student.
  const report = await (await call('/api/reports')).json();
  assert.equal(report.summary.students, 4);
  // Arjun has not played yet.
  assert.equal(report.students.find((r) => r.name === 'Arjun').results, 0);
  // The accounts never include password hashes.
  const users = await (await call('/api/users')).json();
  assert.equal(users.length, 4);
  assert.ok(users.every((u) => u.passwordHash === undefined));
  // Only two content items are published.
  const published = await (await call('/api/content?status=published')).json();
  assert.equal(published.length, 2);
});

test('sample accounts get random passwords that are not in the code', async (t) => {
  // Start the server.
  const { passwords } = await start(t);
  // Every sample account has a password for this run.
  assert.deepEqual(Object.keys(passwords).sort(), ['admin', 'ahmad', 'aina', 'siti']);
  // Two runs give different passwords.
  const again = createDemoApp().passwords;
  assert.notEqual(passwords.admin, again.admin);
});

test('the teacher and admin pages and their scripts are served', async (t) => {
  // Start the server.
  const { call } = await start(t);
  // The teacher page loads and uses teacher.js.
  const teacher = await call('/src/interfaces/teacher/');
  assert.equal(teacher.status, 200);
  assert.match(await teacher.text(), /teacher\.js/);
  // The admin page loads and uses admin.js.
  const admin = await call('/src/interfaces/admin/');
  assert.equal(admin.status, 200);
  assert.match(await admin.text(), /admin\.js/);
  // The shared script is served as JavaScript, so the browser will run it as a module.
  const ui = await call('/src/shared/ui.js');
  assert.match(ui.headers.get('content-type'), /javascript/);
  // The home page links to both dashboards.
  assert.match(await (await call('/')).text(), /interfaces\/admin/);
});

test('unknown API addresses and broken JSON get a JSON error', async (t) => {
  // Start the server.
  const { call } = await start(t);
  // An API address that does not exist: 404 with a JSON error.
  const missing = await call('/api/nothing-here');
  assert.equal(missing.status, 404);
  assert.ok((await missing.json()).error);
  // A request body that is not valid JSON: 400 with a JSON error.
  const broken = await call('/api/students', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{ not json' });
  assert.equal(broken.status, 400);
  assert.ok((await broken.json()).error);
});

test('My profile: a teacher changes their own name and password; children cannot use it', async (t) => {
  // Start the server.
  const { call, passwords } = await start(t);
  // Logs in and gives back that user's token.
  const login = async (username, password) => (await (await call('/api/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password }),
  })).json()).token;
  // Sends JSON with a given user's token.
  const as = (token, method, path, body) => call(path, {
    method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body),
  });
  // Log in as the teacher Siti.
  const siti = await login('siti', passwords.siti);
  // She sees her own account.
  assert.equal((await (await as(siti, 'GET', '/api/profile')).json()).username, 'siti');
  // She changes her name and avatar.
  const saved = await as(siti, 'PUT', '/api/profile', { name: 'Cikgu Siti Aminah', avatar: { icon: 'cat', colour: 'mint' } });
  assert.equal(saved.status, 200);
  // The login check (/api/auth/me) now shows the new name and avatar.
  const me = await (await as(siti, 'GET', '/api/auth/me')).json();
  assert.equal(me.name, 'Cikgu Siti Aminah');
  assert.deepEqual(me.avatar, { icon: 'cat', colour: 'mint' });
  // She cannot make herself an admin here.
  assert.equal((await as(siti, 'PUT', '/api/profile', { role: 'admin' })).status, 400);
  // She changes her password with the current one.
  assert.equal((await as(siti, 'PUT', '/api/profile/password', { currentPassword: passwords.siti, newPassword: 'siti-new-pass-1' })).status, 200);
  // The old password no longer logs in, and the new one does.
  assert.equal(await login('siti', passwords.siti), undefined);
  assert.ok(await login('siti', 'siti-new-pass-1'));
  // A child account cannot use the staff profile page.
  const aina = await login('aina', passwords.aina);
  assert.equal((await as(aina, 'GET', '/api/profile')).status, 403);
  // Without logging in, it is refused.
  assert.equal((await call('/api/profile', { headers: { Authorization: 'Bearer nope' } })).status, 401);
});
