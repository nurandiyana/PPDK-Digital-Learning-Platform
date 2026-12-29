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

// The sample data's "now": around 6 December 2026.
const SEED_NOW = Date.parse('2026-12-06T04:00:00Z');

// Starts the demo app on a free port. The server is closed after each test.
async function start(t) {
  // Build the app with sample data dated around 6 December 2026.
  const { app, passwords } = createDemoApp(createDashboardSeed(SEED_NOW));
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
  // Aina's progress comes from the shared result store: the sum of her sample results' points
  // (worked out from the seed, so changing Member 3's reward rules does not break this test).
  const ainaPoints = createDashboardSeed(SEED_NOW).results.filter((r) => r.studentId === 'stu-aina').reduce((sum, r) => sum + r.points, 0);
  const progress = await (await call('/api/progress/stu-aina')).json();
  assert.equal(progress.totals.points, ainaPoints);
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

test('one platform: teacher settings reach the child, and every result reaches the teacher dashboard', async (t) => {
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
  // The teacher sets Aina to "medium" and turns her sound off.
  const siti = await login('siti', passwords.siti);
  assert.equal((await as(siti, 'PUT', '/api/students/stu-aina', { difficultyLevel: 'medium' })).status, 200);
  assert.equal((await as(siti, 'PUT', '/api/students/stu-aina/sensory', { soundOn: false })).status, 200);
  // Aina logs in; her page reads her settings in the child interface's own format (Member 2).
  const aina = await login('aina', passwords.aina);
  const me = await (await as(aina, 'GET', '/api/me')).json();
  // "medium" is level 2 in Member 3's activity levels.
  assert.equal(me.level, 2);
  // Sound off, and her "large" text becomes the child page's 24px.
  assert.equal(me.sensory.sound, false);
  assert.equal(me.sensory.textSize, dashboardConfig.childInterface.textSize.large);
  // A teacher cannot use the child's address.
  assert.equal((await as(siti, 'GET', '/api/me')).status, 403);
  // Points before she plays.
  const before = (await (await as(siti, 'GET', '/api/progress/stu-aina')).json()).totals.points;
  // She finishes a round in Member 3's activity page (no token, as Member 3's page sends none).
  const round = await call('/api/learning/results', {
    method: 'POST', headers: { Authorization: `Bearer ${aina}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ clientResultId: 'test-round-1', studentId: 'stu-aina', activityId: 'numeracy-counting', category: 'numeracy',
      level: 2, totalQuestions: 5, solved: 5, firstTryCorrect: 5, attempts: 5 }),
  });
  assert.equal(round.status, 201);
  // The points Member 3's reward rules gave her.
  const { result } = await round.json();
  // A result from a tablet that was offline arrives through Member 5's sync.
  const sync = await as(siti, 'POST', '/api/sync', { results: [{ id: 'test-sync-1', studentId: 'stu-aina', activityId: 'literacy-letter-match',
    correct: true, attempts: 1, points: 10, timestamp: new Date(SEED_NOW).toISOString() }] });
  assert.deepEqual((await sync.json()).accepted, ['test-sync-1']);
  // The teacher's Progress page now includes both, straight away (one shared result store).
  const after = (await (await as(siti, 'GET', '/api/progress/stu-aina')).json()).totals.points;
  assert.equal(after, before + result.points + 10);
  // The round's reward (Member 3's badge) shows on the progress page too.
  const rewards = (await (await as(siti, 'GET', '/api/progress/stu-aina')).json()).rewards;
  assert.ok(rewards['perfect-star'] >= 1);
});
test('results are protected: login needed, and a child can only use their own', async (t) => {
  const { call, passwords } = await start(t);
  const { token } = await (await call('/api/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'aina', password: passwords.aina }),
  })).json();
  const send = (auth, studentId, path = '/api/learning/results') => call(path, {
    method: 'POST', headers: { Authorization: auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ clientResultId: `guard-${studentId}`, studentId, activityId: 'numeracy-counting', category: 'numeracy',
      level: 1, totalQuestions: 5, solved: 5, firstTryCorrect: 5, attempts: 5 }),
  });
  const aina = `Bearer ${token}`;
  assert.equal((await send('', 'stu-aina')).status, 401);
  assert.equal((await send(aina, 'stu-mei')).status, 403);
  assert.equal((await send(aina, 'stu-aina')).status, 201);
  assert.equal((await send(aina, 'stu-aina', '/API/Learning/Results/')).status, 200); // same rules for other spellings
  assert.equal((await send(aina, 'stu-mei', '/API/Learning/Results/')).status, 403);
  const read = (id) => call(`/api/learning/results/${id}`, { headers: { Authorization: aina } });
  assert.equal((await read('stu-aina')).status, 200);
  assert.equal((await read('stu-mei')).status, 403);
  assert.equal((await send(aina, 'stu-aina', '/api/sync')).status, 403);
});