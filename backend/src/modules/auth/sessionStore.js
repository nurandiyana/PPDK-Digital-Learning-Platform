const crypto = require('node:crypto');

const SESSION_TTL_MS = 8 * 60 * 60 * 1000;

function createSessionStore({ ttlMs = SESSION_TTL_MS } = {}) {
  const sessions = new Map();

  function create(user) {
    const token = crypto.randomBytes(32).toString('base64url');
    sessions.set(token, { user, expiresAt: Date.now() + ttlMs });
    return token;
  }

  function get(token) {
    const session = sessions.get(token);
    if (!session) return null;
    if (session.expiresAt <= Date.now()) {
      sessions.delete(token);
      return null;
    }
    return session.user;
  }

  function remove(token) {
    return sessions.delete(token);
  }

  return { create, get, delete: remove };
}

module.exports = { createSessionStore };
