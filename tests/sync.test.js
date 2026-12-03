// Evidence for Reliability: results saved offline are stored once, retries never duplicate them.
const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const express = require('express');
const { createSyncRouter } = require('../backend/src/modules/sync/sync');

async function start() {
  const store = new Map();
  const app = express();
  app.use(express.json());
  app.use('/api/sync', createSyncRouter({ exists: (id) => store.has(id), save: (r) => store.set(r.id, r) }));
  const server = app.listen(0);
  await once(server, 'listening');
  const base = `http://localhost:${server.address().port}`;
  const post = async (body) => {
    const res = await fetch(`${base}/api/sync`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return { status: res.status, body: await res.json() };
  };
  return { store, post, close: () => { server.closeAllConnections?.(); server.close(); } };
}
const result = (id) => ({ id, studentId: 's1', activityId: 'counting', correct: true, attempts: 1, points: 15 });

test('a batch saved offline is stored when sent', async () => {
  const s = await start();
  const res = await s.post({ results: [result('a'), result('b'), result('c')] });
  assert.deepEqual(res.body.accepted, ['a', 'b', 'c']);
  assert.equal(s.store.size, 3);
  assert.equal(s.store.get('a').synced, true);
  s.close();
});

test('sending the same batch twice never creates duplicates', async () => {
  const s = await start();
  await s.post({ results: [result('a')] });
  const second = await s.post({ results: [result('a')] });
  assert.deepEqual(second.body.accepted, ['a']);
  assert.equal(s.store.size, 1);
  s.close();
});

test('an invalid result is rejected without blocking the valid ones', async () => {
  const s = await start();
  const res = await s.post({ results: [{ id: 'bad', points: 'lots' }, result('ok')] });
  assert.deepEqual(res.body.rejected, ['bad']);
  assert.deepEqual(res.body.accepted, ['ok']);
  assert.equal(s.store.size, 1);
  s.close();
});

test('a request without a results array gets 400', async () => {
  const s = await start();
  const res = await s.post({ wrong: true });
  assert.equal(res.status, 400);
  s.close();
});