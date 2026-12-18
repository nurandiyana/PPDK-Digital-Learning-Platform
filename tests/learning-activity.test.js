'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { createLearningActivityRouter } = require('../backend/src/modules/learning-activity/learning-activity');
const { InMemoryResultRepo } = require('../backend/src/repositories/activity-result-repo');
const { ACTIVITIES_DIR } = require('./activities-helpers');

async function start(options = {}) {
  const repo = new InMemoryResultRepo();
  const recorded = [];
  const app = express();
  app.use('/api/learning', createLearningActivityRouter(repo, {
    activitiesDir: ACTIVITIES_DIR, onResultRecorded: async (r) => { recorded.push(r); }, ...options
  }));
  const server = await new Promise((resolve) => { const s = app.listen(0, () => resolve(s)); });
  const base = `http://127.0.0.1:${server.address().port}/api/learning`;
  return { repo, recorded, base, close: () => new Promise((r) => server.close(r)) };
}

const goodResult = () => ({
  clientResultId: 'abc-12345678', studentId: 's1', activityId: 'numeracy-counting', category: 'numeracy',
  level: 1, totalQuestions: 5, solved: 5, firstTryCorrect: 4, attempts: 6, durationMs: 21000,
  startedAt: '2026-12-09T01:00:00.000Z', finishedAt: '2026-12-09T01:00:21.000Z'
});
const post = (base, body) => fetch(`${base}/results`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

test('manifest lists activity scripts but not core files', async () => {
  const s = await start();
  const { scripts } = await (await fetch(`${s.base}/activities/manifest`)).json();
  assert.ok(scripts.includes('/src/activities/numeracy/counting.js'));
  assert.ok(scripts.every((x) => !x.includes('/core/')));
  await s.close();
});

test('a valid result is stored, points are recomputed by the server, and the progress hook runs', async () => {
  const s = await start();
  const res = await post(s.base, { ...goodResult(), points: 99999 }); // cheating attempt
  assert.equal(res.status, 201);
  const { result } = await res.json();
  assert.equal(result.points, 4 * 10 + 1 * 5 + 10);
  assert.deepEqual(result.badges, ['never-give-up']);
  assert.equal(s.repo.results.length, 1);
  assert.equal(s.recorded.length, 1);
  await s.close();
});

test('sending the same result twice (e.g. offline sync retry) stores it once', async () => {
  const s = await start();
  assert.equal((await post(s.base, goodResult())).status, 201);
  const again = await post(s.base, goodResult());
  assert.equal(again.status, 200);
  assert.equal((await again.json()).duplicate, true);
  assert.equal(s.repo.results.length, 1);
  assert.equal(s.recorded.length, 1);
  await s.close();
});

test('invalid results are rejected with 400 and not stored', async () => {
  const s = await start();
  for (const bad of [
    { ...goodResult(), solved: 9 },
    { ...goodResult(), category: 'cooking' },
    { ...goodResult(), studentId: '' },
    { ...goodResult(), firstTryCorrect: 7 },
    { ...goodResult(), attempts: 2 }
  ]) assert.equal((await post(s.base, bad)).status, 400);
  assert.equal(s.repo.results.length, 0);
  await s.close();
});

test('results can be listed per student', async () => {
  const s = await start();
  await post(s.base, goodResult());
  await post(s.base, { ...goodResult(), clientResultId: 'other-1234567', studentId: 's2' });
  const { results } = await (await fetch(`${s.base}/results/s1`)).json();
  assert.equal(results.length, 1);
  await s.close();
});

test('the guard from the security module can block every route', async () => {
  const s = await start({ guard: (req, res) => res.status(401).json({ error: 'login required' }) });
  assert.equal((await post(s.base, goodResult())).status, 401);
  assert.equal((await fetch(`${s.base}/activities/manifest`)).status, 401);
  assert.equal(s.repo.results.length, 0);
  await s.close();
});

test('a failing progress hook does not lose the stored result', async () => {
  const s = await start({ onResultRecorded: async () => { throw new Error('progress down'); } });
  const res = await post(s.base, goodResult());
  assert.equal(res.status, 201);
  assert.equal(s.repo.results.length, 1);
  await s.close();
});
