const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db');
const config = require('../config');
const { requireAuth } = require('../middleware/auth');
const { loginLimiter } = require('../middleware/rateLimit');
const { audit } = require('../utils/audit');

const router = express.Router();

const getUserByEmail = db.prepare('SELECT * FROM users WHERE email = ?');

function publicUser(u) {
  return { id: u.id, name: u.name, email: u.email, role: u.role, status: u.status };
}

// POST /api/auth/login
router.post('/login', loginLimiter, async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const user = getUserByEmail.get(String(email).trim());
  const valid = user && (await bcrypt.compare(password, user.password_hash));
  if (!valid || user.status !== 'active') {
    audit({ action: 'auth.login_failed', detail: `email=${email}`, ip: req.ip });
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  const token = jwt.sign({ sub: user.id, role: user.role }, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn,
  });
  audit({ userId: user.id, action: 'auth.login', ip: req.ip });
  res.json({ token, user: publicUser(user) });
});

// POST /api/auth/logout — JWTs are stateless; this records the event so
// clients have a consistent endpoint to call when discarding the token.
router.post('/logout', requireAuth, (req, res) => {
  audit({ userId: req.user.id, action: 'auth.logout', ip: req.ip });
  res.json({ ok: true });
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

module.exports = router;
