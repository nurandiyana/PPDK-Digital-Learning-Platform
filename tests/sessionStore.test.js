const test = require('node:test');
const assert = require('node:assert/strict');
const { createSessionStore } = require('../backend/src/modules/auth/sessionStore');

test('session store creates, reads and deletes a session', () => {
  const sessions = createSessionStore();
  const user = { id: 'u1', role: 'teacher' };
  const token = sessions.create(user);

  assert.equal(typeof token, 'string');
  assert.deepEqual(sessions.get(token), user);
  assert.equal(sessions.delete(token), true);
  assert.equal(sessions.get(token), null);
});

test('session store rejects unknown tokens', () => {
  const sessions = createSessionStore();

  assert.equal(sessions.get('not-a-session'), null);
  assert.equal(sessions.delete('not-a-session'), false);
});
