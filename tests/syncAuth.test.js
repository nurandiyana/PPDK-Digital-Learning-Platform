const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { once } = require('node:events');
const { createSyncRouter } = require('../backend/src/modules/sync/sync');
const { authenticate } = require('../backend/src/middleware/auth');
const { createSessionStore } = require('../backend/src/modules/auth/sessionStore');

const result = (id, studentId) => ({ id, studentId, activityId: 'counting', correct: true, attempts: 1, points: 15 });

test('child sync rejects results belonging to another student', async (t) => {
  const sessions = createSessionStore();
  const token = sessions.create({ id: 'child-1', role: 'child', studentId: 's1', active: true });
  const store = new Map();
  const app = express();
  app.use(express.json());
  app.use('/api/sync', authenticate(sessions), createSyncRouter({
    exists: (id) => store.has(id), save: (value) => store.set(value.id, value),
  }, { studentRepo: { get: (id) => (id === 's1' || id === 's2' ? { id } : null) } }));
  const server = app.listen(0);
  await once(server, 'listening');
  t.after(() => { server.closeAllConnections?.(); server.close(); });

  const response = await fetch(`http://localhost:${server.address().port}/api/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: `ppdk_session=${token}` },
    body: JSON.stringify({ results: [result('owned', 's1'), result('forged', 's2')] }),
  });

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { accepted: ['owned'], rejected: ['forged'] });
  assert.equal(store.size, 1);
});
