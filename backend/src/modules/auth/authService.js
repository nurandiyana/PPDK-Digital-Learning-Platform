const defaultHasher = require('../users/passwordHasher');

const fail = (status, error) => ({ ok: false, status, error });
const ok = (data) => ({ ok: true, data });

function publicUser(user) {
  const { passwordHash, ...safeUser } = user;
  return safeUser;
}

function createAuthService(userRepo, { hasher = defaultHasher } = {}) {
  return {
    login(input) {
      if (!input || typeof input !== 'object' || Array.isArray(input)) {
        return fail(400, 'username and password are required');
      }

      const username = typeof input.username === 'string' ? input.username.trim().toLowerCase() : '';
      const password = typeof input.password === 'string' ? input.password : '';
      if (!username || !password) return fail(400, 'username and password are required');
      const user = userRepo.findByUsername(username);

      if (!user || !user.active || !hasher.verifyPassword(password, user.passwordHash)) {
        return fail(401, 'invalid username or password');
      }

      return ok(publicUser(user));
    },
  };
}

module.exports = { createAuthService, publicUser };
