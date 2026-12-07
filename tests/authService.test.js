const test = require('node:test');
const assert = require('node:assert/strict');
const { createAuthService } = require('../backend/src/modules/auth/authService');
const { hashPassword } = require('../backend/src/modules/users/passwordHasher');
const { createMemoryUserRepo } = require('../backend/src/repositories/memoryUserRepo');

test('login returns a safe active user for the correct credentials', () => {
  const userRepo = createMemoryUserRepo([{
    id: 'u1', name: 'Cikgu Siti', username: 'siti', passwordHash: hashPassword('secret-pass'),
    role: 'teacher', studentId: null, active: true,
  }]);

  const result = createAuthService(userRepo).login({ username: 'SITI', password: 'secret-pass' });

  assert.equal(result.ok, true);
  assert.equal(result.data.username, 'siti');
  assert.equal(result.data.role, 'teacher');
  assert.equal(result.data.passwordHash, undefined);
});

test('login rejects wrong credentials with one generic error', () => {
  const userRepo = createMemoryUserRepo([{
    id: 'u1', name: 'Cikgu Siti', username: 'siti', passwordHash: hashPassword('secret-pass'),
    role: 'teacher', studentId: null, active: true,
  }]);
  const service = createAuthService(userRepo);

  assert.deepEqual(service.login({ username: 'siti', password: 'wrong-pass' }), {
    ok: false, status: 401, error: 'invalid username or password',
  });
  assert.deepEqual(service.login({ username: 'nobody', password: 'wrong-pass' }), {
    ok: false, status: 401, error: 'invalid username or password',
  });
});

test('login rejects inactive accounts', () => {
  const userRepo = createMemoryUserRepo([{
    id: 'u1', name: 'Cikgu Ahmad', username: 'ahmad', passwordHash: hashPassword('secret-pass'),
    role: 'teacher', studentId: null, active: false,
  }]);

  assert.equal(createAuthService(userRepo).login({ username: 'ahmad', password: 'secret-pass' }).status, 401);
});
