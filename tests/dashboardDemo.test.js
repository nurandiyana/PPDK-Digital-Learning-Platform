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
  // Log in as the seeded teacher so protected dashboard routes are tested as a real user.
  const login = await fetch(base + '/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'siti', password: passwords.siti }),
  });
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const adminLogin = await fetch(base + '/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: passwords.admin }),
  });
  const adminCookie = adminLogin.headers.get('set-cookie').split(';')[0];
  // Sends a request and gives back the raw response.
  const call = (path, options = {}) => fetch(base + path, {
    ...options,
    headers: { Cookie: cookie, ...(options.headers || {}) },
  });
  const adminCall = (path, options = {}) => fetch(base + path, {
    ...options,
    headers: { Cookie: adminCookie, ...(options.headers || {}) },
  });
  // Give the test helpers and passwords back.
  return { base, call, adminCall, passwords };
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
  const { call, adminCall } = await start(t);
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
  const users = await (await adminCall('/api/users')).json();
  assert.equal(users.length, 4);
  assert.ok(users.every((u) => u.passwordHash === undefined));
  // Only two content items are published.
  const published = await (await adminCall('/api/content?status=published')).json();
  assert.equal(published.length, 2);
});

test('protected routes reject anonymous and wrong-role requests', async (t) => {
  const { base, call, adminCall } = await start(t);
  const anonymous = await fetch(base + '/api/users');
  assert.equal(anonymous.status, 401);
  const teacherUsers = await call('/api/users');
  assert.equal(teacherUsers.status, 403);
  const teacherContent = await call('/api/content');
  assert.equal(teacherContent.status, 403);
  assert.equal((await adminCall('/api/content?status=published')).status, 200);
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
  // The home page opens the login page before dashboard access.
  assert.match(await (await call('/')).text(), /PPDK Learn - Login/);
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
