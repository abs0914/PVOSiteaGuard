const express = require('express');
const db = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

// GET /api/events — global event feed.
// Admin/monitor: all events for cameras they can see. Others: accessible cameras only.
router.get('/', (req, res) => {
  const limit = Math.min(parseInt(req.query.limit || '200', 10), 1000);
  let events;
  if (req.user.role === 'admin') {
    events = db
      .prepare(
        `SELECT e.*, c.camera_name FROM event_logs e
         LEFT JOIN cameras c ON c.id = e.camera_id
         ORDER BY e.id DESC LIMIT ?`
      )
      .all(limit);
  } else {
    events = db
      .prepare(
        `SELECT e.*, c.camera_name FROM event_logs e
         JOIN cameras c ON c.id = e.camera_id
         JOIN user_camera_access uca ON uca.camera_id = c.id
         WHERE uca.user_id = ? AND uca.can_view = 1
         ORDER BY e.id DESC LIMIT ?`
      )
      .all(req.user.id, limit);
  }
  res.json({ events });
});

// GET /api/events/audit (admin) — audit trail
router.get('/audit', requireRole('admin'), (req, res) => {
  const limit = Math.min(parseInt(req.query.limit || '200', 10), 1000);
  const logs = db
    .prepare(
      `SELECT a.*, u.name AS user_name, u.email AS user_email
       FROM audit_logs a LEFT JOIN users u ON u.id = a.user_id
       ORDER BY a.id DESC LIMIT ?`
    )
    .all(limit);
  res.json({ audit_logs: logs });
});

module.exports = router;
