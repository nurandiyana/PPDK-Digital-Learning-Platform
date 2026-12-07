const { sessionToken } = require('../modules/auth/auth');

function authenticate(sessions, userRepo) {
  return (req, res, next) => {
    const sessionUser = sessions.get(sessionToken(req));
    const user = userRepo && sessionUser ? userRepo.get(sessionUser.id) : sessionUser;
    if (!user || !user.active) return res.status(401).json({ error: 'authentication required' });
    const { passwordHash, ...safeUser } = user;
    req.user = safeUser;
    return next();
  };
}

function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) return res.status(403).json({ error: 'forbidden' });
    return next();
  };
}

module.exports = { authenticate, authorize };
