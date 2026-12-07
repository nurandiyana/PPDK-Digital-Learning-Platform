const express = require('express');
const { createAuthService } = require('./authService');
const { createSessionStore } = require('./sessionStore');

const COOKIE_NAME = 'ppdk_session';
const COOKIE_OPTIONS = 'Path=/; HttpOnly; SameSite=Lax';

function send(res, result) {
  if (!result.ok) return res.status(result.status).json({ error: result.error });
  return res.json(result.data);
}

function sessionToken(req) {
  const cookies = String(req.headers.cookie || '').split(';');
  const session = cookies.find((part) => part.trim().startsWith(`${COOKIE_NAME}=`));
  if (!session) return null;
  try {
    return decodeURIComponent(session.trim().slice(COOKIE_NAME.length + 1));
  } catch {
    return null;
  }
}

function createAuthRouter(userRepo, { sessions = createSessionStore(), ...options } = {}) {
  const service = createAuthService(userRepo, options);
  const router = express.Router();

  router.post('/login', (req, res) => {
    const result = service.login(req.body);
    if (!result.ok) return send(res, result);
    const token = sessions.create(result.data);
    res.setHeader('Set-Cookie', `${COOKIE_NAME}=${encodeURIComponent(token)}; ${COOKIE_OPTIONS}`);
    return send(res, result);
  });

  router.get('/me', (req, res) => {
    const sessionUser = sessions.get(sessionToken(req));
    const user = sessionUser && userRepo.get(sessionUser.id);
    if (!user || !user.active) return res.status(401).json({ error: 'authentication required' });
    const { passwordHash, ...safeUser } = user;
    return res.json(safeUser);
  });

  router.post('/logout', (req, res) => {
    sessions.delete(sessionToken(req));
    res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Max-Age=0; ${COOKIE_OPTIONS}`);
    return res.status(204).send();
  });

  return router;
}

module.exports = { createAuthRouter, COOKIE_NAME, sessionToken };
