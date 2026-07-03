const express = require('express');
const db = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { audit } = require('../utils/audit');

const router = express.Router();
router.use(requireAuth);

const getSite = db.prepare('SELECT * FROM sites WHERE id = ?');

// GET /api/sites — admins see all; clients see their own sites;
// monitors/technicians see sites containing cameras they can access.
router.get('/', (req, res) => {
  let sites;
  if (req.user.role === 'admin') {
    sites = db.prepare('SELECT * FROM sites ORDER BY site_name').all();
  } else if (req.user.role === 'client') {
    sites = db.prepare('SELECT * FROM sites WHERE client_id = ? ORDER BY site_name').all(req.user.id);
  } else {
    sites = db
      .prepare(
        `SELECT DISTINCT s.* FROM sites s
         JOIN cameras c ON c.site_id = s.id
         JOIN user_camera_access uca ON uca.camera_id = c.id
         WHERE uca.user_id = ? AND uca.can_view = 1
         ORDER BY s.site_name`
      )
      .all(req.user.id);
  }
  res.json({ sites });
});

// POST /api/sites (admin)
router.post('/', requireRole('admin'), (req, res) => {
  const { client_id = null, site_name, address, contact_person, contact_number } = req.body || {};
  if (!site_name) return res.status(400).json({ error: 'site_name is required' });
  const info = db
    .prepare(
      `INSERT INTO sites (client_id, site_name, address, contact_person, contact_number)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(client_id, String(site_name).trim(), address || null, contact_person || null, contact_number || null);
  audit({ userId: req.user.id, action: 'site.create', target: `site:${info.lastInsertRowid}`, ip: req.ip });
  res.status(201).json({ site: getSite.get(info.lastInsertRowid) });
});

// PUT /api/sites/:id (admin)
router.put('/:id', requireRole('admin'), (req, res) => {
  const site = getSite.get(req.params.id);
  if (!site) return res.status(404).json({ error: 'Site not found' });

  const allowed = ['client_id', 'site_name', 'address', 'contact_person', 'contact_number', 'status'];
  const fields = [];
  const values = [];
  for (const key of allowed) {
    if (key in (req.body || {})) {
      if (key === 'status' && !['active', 'inactive'].includes(req.body.status)) {
        return res.status(400).json({ error: 'Invalid status' });
      }
      fields.push(`${key} = ?`);
      values.push(req.body[key]);
    }
  }
  if (!fields.length) return res.status(400).json({ error: 'No fields to update' });

  db.prepare(`UPDATE sites SET ${fields.join(', ')} WHERE id = ?`).run(...values, site.id);
  audit({ userId: req.user.id, action: 'site.update', target: `site:${site.id}`, ip: req.ip });
  res.json({ site: getSite.get(site.id) });
});

// DELETE /api/sites/:id (admin)
router.delete('/:id', requireRole('admin'), (req, res) => {
  const site = getSite.get(req.params.id);
  if (!site) return res.status(404).json({ error: 'Site not found' });
  db.prepare('DELETE FROM sites WHERE id = ?').run(site.id);
  audit({ userId: req.user.id, action: 'site.delete', target: `site:${site.id}`, ip: req.ip });
  res.json({ ok: true });
});

module.exports = router;
