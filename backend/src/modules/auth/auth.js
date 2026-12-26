// Login & access control (Member 1, Security quality attribute).
// Authentication: POST /api/auth/login checks username + password and gives back a token.
// Authorisation: requireLogin / requireRole middleware, mounted in front of each router.
//
// shortcut: tokens live in memory (like the user store) and die when the server restarts;
// upgrade to a real session store/database when the team picks one.

const crypto = require('node:crypto');
const express = require('express');
const { verifyPassword } = require('../users/passwordHasher');

// How long a login token stays valid (8 hours: one school day).
const TOKEN_TTL_MS = 8 * 60 * 60 * 1000;

// Sends back a user without the password hash (the hash never leaves the server).
function publicUser(user) {
  const { passwordHash, ...rest } = user;
  return rest;
}

// Creates the auth router + middleware for one user store.
// userRepo = { get(id), findByUsername(username) } (see repositories/memoryUserRepo.js)
function createAuth(userRepo) {
  // token -> { userId, expiresAt }
  const sessions = new Map();
  const router = express.Router();

  // Auth replies (login, /me) name the logged-in user: never let a browser or proxy
  // on a shared device store them and hand one account's identity to the next user.
  router.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

  // Reads the token from "Authorization: Bearer <token>", or ?token= for direct
  // downloads (e.g. the CSV report links, which a browser opens without headers).
  function tokenOf(req) {
    const header = req.get('Authorization') || '';
    if (header.startsWith('Bearer ')) return header.slice(7);
    return typeof req.query.token === 'string' ? req.query.token : '';
  }

  // The logged-in user for this request, or null (unknown/expired token, inactive account).
  function currentUser(req) {
    const token = tokenOf(req);
    const session = sessions.get(token);
    if (!session) return null;
    if (session.expiresAt < Date.now()) { sessions.delete(token); return null; }
    const user = userRepo.get(session.userId);
    return user && user.active ? user : null;
  }

  // Middleware: only logged-in users pass (401 otherwise). Sets req.user.
  function requireLogin(req, res, next) {
    const user = currentUser(req);
    if (!user) return res.status(401).json({ error: 'please log in first' });
    req.user = publicUser(user);
    return next();
  }

  // Middleware factory: only the given roles pass (403 for other logged-in users).
  function requireRole(...roles) {
    return (req, res, next) => {
      if (!req.user) return res.status(401).json({ error: 'please log in first' });
      if (!roles.includes(req.user.role)) return res.status(403).json({ error: 'you do not have permission to do that' });
      return next();
    };
  }

  // POST /api/auth/login { username, password } -> { token, user }
  router.post('/login', (req, res) => {
    const { username, password } = req.body || {};
    const user = typeof username === 'string' ? userRepo.findByUsername(username) : null;
    // One generic message for every failure, so it is not revealed which part was wrong.
    const ok = user && user.active && typeof password === 'string' && verifyPassword(password, user.passwordHash);
    if (!ok) return res.status(401).json({ error: 'invalid username or password' });
    const token = crypto.randomBytes(32).toString('base64url');
    sessions.set(token, { userId: user.id, expiresAt: Date.now() + TOKEN_TTL_MS });
    return res.json({ token, user: publicUser(user) });
  });

  // GET /api/auth/me -> the logged-in user.
  router.get('/me', requireLogin, (req, res) => res.json(req.user));

  // POST /api/auth/logout -> the token stops working straight away.
  router.post('/logout', requireLogin, (req, res) => {
    sessions.delete(tokenOf(req));
    res.json({ loggedOut: true });
  });

  return { router, requireLogin, requireRole };
}

module.exports = { createAuth };
