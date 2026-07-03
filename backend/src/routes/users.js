const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { audit } = require('../utils/audit');

const router = express.Router();
router.use(requireAuth, requireRole('admin'));

const ROLES = ['admin', 'monitor', 'client', 'technician'];
const STATUSES = ['active', 'disabled'];

const listUsers = db.prepare(
  'SELECT id, name, email, role, status, created_at, updated_at FROM users ORDER BY id'
);
const getUserById = db.prepare(
  'SELECT id, name, email, role, status, created_at, updated_at FROM users WHERE id = ?'
);

// GET /api/users
router.get('/', (req, res) => {
  res.json({ users: listUsers.all() });
});

// POST /api/users
router.post('/', async (req, res) => {
  const { name, email, password, role, status = 'active' } = req.body || {};
  if (!name || !email || !password || !role) {
    return res.status(400).json({ error: 'name, email, password and role are required' });
  }
  if (!ROLES.includes(role)) return res.status(400).json({ error: 'Invalid role' });
  if (!STATUSES.includes(status)) return res.status(400).json({ error: 'Invalid status' });
  if (String(password).length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters' });
  }

  const hash = await bcrypt.hash(String(password), 12);
  try {
    const info = db
      .prepare('INSERT INTO users (name, email, password_hash, role, status) VALUES (?, ?, ?, ?, ?)')
      .run(String(name).trim(), String(email).trim(), hash, role, status);
    audit({
      userId: req.user.id, action: 'user.create',
      target: `user:${info.lastInsertRowid}`, detail: `role=${role}`, ip: req.ip,
    });
    res.status(201).json({ user: getUserById.get(info.lastInsertRowid) });
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      return res.status(409).json({ error: 'Email already registered' });
    }
    throw err;
  }
});

// PUT /api/users/:id
router.put('/:id', async (req, res) => {
  const user = getUserById.get(req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });

  const { name, email, password, role, status } = req.body || {};
  if (role && !ROLES.includes(role)) return res.status(400).json({ error: 'Invalid role' });
  if (status && !STATUSES.includes(status)) return res.status(400).json({ error: 'Invalid status' });

  // Prevent locking yourself out by demoting/disabling the last active admin.
  if (user.role === 'admin' && ((role && role !== 'admin') || status === 'disabled')) {
    const admins = db
      .prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND status = 'active'")
      .get().n;
    if (admins <= 1) {
      return res.status(400).json({ error: 'Cannot demote or disable the last active admin' });
    }
  }

  const fields = [];
  const values = [];
  if (name) { fields.push('name = ?'); values.push(String(name).trim()); }
  if (email) { fields.push('email = ?'); values.push(String(email).trim()); }
  if (role) { fields.push('role = ?'); values.push(role); }
  if (status) { fields.push('status = ?'); values.push(status); }
  if (password) {
    if (String(password).length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }
    fields.push('password_hash = ?');
    values.push(await bcrypt.hash(String(password), 12));
  }
  if (!fields.length) return res.status(400).json({ error: 'No fields to update' });

  fields.push("updated_at = datetime('now')");
  try {
    db.prepare(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`).run(...values, user.id);
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      return res.status(409).json({ error: 'Email already registered' });
    }
    throw err;
  }
  audit({ userId: req.user.id, action: 'user.update', target: `user:${user.id}`, ip: req.ip });
  res.json({ user: getUserById.get(user.id) });
});

// DELETE /api/users/:id
router.delete('/:id', (req, res) => {
  const user = getUserById.get(req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  if (user.id === req.user.id) {
    return res.status(400).json({ error: 'You cannot delete your own account' });
  }
  db.prepare('DELETE FROM users WHERE id = ?').run(user.id);
  audit({ userId: req.user.id, action: 'user.delete', target: `user:${user.id}`, ip: req.ip });
  res.json({ ok: true });
});

// ── Camera access assignments (admin) ────────────────────────────────
// GET /api/users/:id/camera-access
router.get('/:id/camera-access', (req, res) => {
  const rows = db
    .prepare(
      `SELECT uca.*, c.camera_name, c.site_id
       FROM user_camera_access uca JOIN cameras c ON c.id = uca.camera_id
       WHERE uca.user_id = ?`
    )
    .all(req.params.id);
  res.json({ access: rows });
});

// PUT /api/users/:id/camera-access  body: { camera_id, can_view, can_listen_audio, can_control_ptz }
router.put('/:id/camera-access', (req, res) => {
  const { camera_id, can_view = 1, can_listen_audio = 0, can_control_ptz = 0 } = req.body || {};
  if (!camera_id) return res.status(400).json({ error: 'camera_id is required' });
  db.prepare(
    `INSERT INTO user_camera_access (user_id, camera_id, can_view, can_listen_audio, can_control_ptz)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user_id, camera_id) DO UPDATE SET
       can_view = excluded.can_view,
       can_listen_audio = excluded.can_listen_audio,
       can_control_ptz = excluded.can_control_ptz`
  ).run(req.params.id, camera_id, can_view ? 1 : 0, can_listen_audio ? 1 : 0, can_control_ptz ? 1 : 0);
  audit({
    userId: req.user.id, action: 'user.camera_access',
    target: `user:${req.params.id}`, detail: `camera=${camera_id}`, ip: req.ip,
  });
  res.json({ ok: true });
});

// DELETE /api/users/:id/camera-access/:cameraId
router.delete('/:id/camera-access/:cameraId', (req, res) => {
  db.prepare('DELETE FROM user_camera_access WHERE user_id = ? AND camera_id = ?')
    .run(req.params.id, req.params.cameraId);
  res.json({ ok: true });
});

module.exports = router;
