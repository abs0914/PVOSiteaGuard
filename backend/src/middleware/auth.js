const jwt = require('jsonwebtoken');
const config = require('../config');
const db = require('../db');

const getUser = db.prepare('SELECT id, name, email, role, status FROM users WHERE id = ?');

/** Requires a valid Bearer JWT; attaches req.user. */
function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Authentication required' });

  let payload;
  try {
    payload = jwt.verify(token, config.jwt.secret);
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }

  const user = getUser.get(payload.sub);
  if (!user || user.status !== 'active') {
    return res.status(401).json({ error: 'Account not found or disabled' });
  }
  req.user = user;
  next();
}

/** Requires req.user.role to be one of the given roles. Use after requireAuth. */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Authentication required' });
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    next();
  };
}

module.exports = { requireAuth, requireRole };
