// Pairing workflow:
// 1. Admin creates a pairing token (rendered as a QR code in the dashboard).
// 2. Technician scans it in the mobile app and validates it.
// 3. Technician tests the RTSP/ONVIF endpoint, then registers the camera
//    against the token's site. Token is single-use.
const express = require('express');
const db = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { encrypt } = require('../utils/crypto');
const { randomToken } = require('../utils/crypto');
const { audit } = require('../utils/audit');
const { logEvent } = require('../utils/events');
const mediamtx = require('../services/mediamtx');
const { probeRtsp } = require('../services/streamTest');
const { testOnvifConnection } = require('../services/onvif');

const router = express.Router();
router.use(requireAuth);

const getToken = db.prepare('SELECT * FROM pairing_tokens WHERE token = ?');

function resolveToken(tokenValue) {
  const t = getToken.get(String(tokenValue || ''));
  if (!t) return { error: 'Invalid pairing token' };
  if (t.status === 'used') return { error: 'Pairing token already used' };
  if (t.status === 'revoked') return { error: 'Pairing token revoked' };
  if (new Date(t.expires_at + 'Z') < new Date()) {
    db.prepare("UPDATE pairing_tokens SET status = 'expired' WHERE id = ?").run(t.id);
    return { error: 'Pairing token expired' };
  }
  return { token: t };
}

// POST /api/pairing/create-token (admin)  body: { site_id, ttl_minutes? }
router.post('/create-token', requireRole('admin'), (req, res) => {
  const { site_id, ttl_minutes = 60 } = req.body || {};
  if (!site_id) return res.status(400).json({ error: 'site_id is required' });
  const site = db.prepare('SELECT * FROM sites WHERE id = ?').get(site_id);
  if (!site) return res.status(400).json({ error: 'Site does not exist' });

  const ttl = Math.min(Math.max(parseInt(ttl_minutes, 10) || 60, 5), 24 * 60);
  const token = randomToken(16);
  db.prepare(
    `INSERT INTO pairing_tokens (token, site_id, created_by, expires_at)
     VALUES (?, ?, ?, datetime('now', '+' || ? || ' minutes'))`
  ).run(token, site_id, req.user.id, ttl);

  audit({ userId: req.user.id, action: 'pairing.create_token', target: `site:${site_id}`, ip: req.ip });
  res.status(201).json({
    token,
    site_id,
    site_name: site.site_name,
    expires_in_minutes: ttl,
    // Payload the dashboard encodes into a QR code for the mobile app.
    qr_payload: JSON.stringify({ v: 1, app: 'pvo-siteguard', token }),
  });
});

// GET /api/pairing/tokens (admin) — list recent tokens for the dashboard
router.get('/tokens', requireRole('admin'), (req, res) => {
  const tokens = db
    .prepare(
      `SELECT pt.id, pt.token, pt.site_id, s.site_name, pt.expires_at, pt.used_at, pt.status
       FROM pairing_tokens pt JOIN sites s ON s.id = pt.site_id
       ORDER BY pt.id DESC LIMIT 50`
    )
    .all();
  res.json({ tokens });
});

// POST /api/pairing/validate-token (technician, admin)  body: { token }
router.post('/validate-token', requireRole('technician', 'admin'), (req, res) => {
  const result = resolveToken(req.body?.token);
  if (result.error) return res.status(400).json({ valid: false, error: result.error });
  const site = db.prepare('SELECT * FROM sites WHERE id = ?').get(result.token.site_id);
  res.json({
    valid: true,
    site: {
      id: site.id,
      site_name: site.site_name,
      address: site.address,
      contact_person: site.contact_person,
      contact_number: site.contact_number,
    },
    expires_at: result.token.expires_at,
  });
});

// POST /api/pairing/test-rtsp (technician, admin)  body: { rtsp_url }
// Lets the technician verify a stream from the VPS before registering.
router.post('/test-rtsp', requireRole('technician', 'admin'), async (req, res) => {
  const { rtsp_url } = req.body || {};
  if (!rtsp_url) return res.status(400).json({ error: 'rtsp_url is required' });
  const result = await probeRtsp(String(rtsp_url));
  audit({ userId: req.user.id, action: 'pairing.test_rtsp', detail: result.ok ? 'ok' : result.error, ip: req.ip });
  res.json(result);
});

// POST /api/pairing/test-onvif (technician, admin)
// body: { host, port, username, password }
router.post('/test-onvif', requireRole('technician', 'admin'), async (req, res) => {
  const { host, port = 80, username = '', password = '' } = req.body || {};
  if (!host) return res.status(400).json({ error: 'host is required' });
  try {
    const info = await testOnvifConnection({ host, port, username, password });
    res.json(info);
  } catch (err) {
    res.json({ ok: false, error: err.message });
  }
});

// POST /api/pairing/register-camera (technician, admin)
// body: { token, camera_name, camera_model, chipset, firmware_version,
//         rtsp_url, onvif_host, onvif_port, onvif_username, onvif_password,
//         ptz_supported, audio_supported, notes,
//         ownership_confirmed, authorization_confirmed }
router.post('/register-camera', requireRole('technician', 'admin'), async (req, res) => {
  const b = req.body || {};
  const result = resolveToken(b.token);
  if (result.error) return res.status(400).json({ error: result.error });

  // Hard requirement: technician must attest ownership + written authorization.
  if (!b.ownership_confirmed || !b.authorization_confirmed) {
    return res.status(400).json({
      error:
        'Camera ownership and written authorization must be confirmed before registration',
    });
  }
  if (!b.camera_name) return res.status(400).json({ error: 'camera_name is required' });
  if (!b.rtsp_url || !/^rtsps?:\/\//i.test(b.rtsp_url)) {
    return res.status(400).json({ error: 'A valid rtsp:// URL is required' });
  }

  const pairingToken = result.token;
  const info = db
    .prepare(
      `INSERT INTO cameras (
         site_id, camera_name, camera_model, chipset, firmware_version,
         rtsp_url_encrypted, onvif_host, onvif_port,
         onvif_username_encrypted, onvif_password_encrypted,
         ptz_supported, audio_supported
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      pairingToken.site_id, String(b.camera_name).trim(), b.camera_model || null,
      b.chipset || null, b.firmware_version || null, encrypt(b.rtsp_url),
      b.onvif_host || null, b.onvif_port || null,
      encrypt(b.onvif_username), encrypt(b.onvif_password),
      b.ptz_supported ? 1 : 0, b.audio_supported ? 1 : 0
    );

  const id = info.lastInsertRowid;
  const mediamtxPath = `cam_${id}`;
  db.prepare('UPDATE cameras SET mediamtx_path = ? WHERE id = ?').run(mediamtxPath, id);
  db.prepare(
    "UPDATE pairing_tokens SET status = 'used', used_at = datetime('now') WHERE id = ?"
  ).run(pairingToken.id);

  await mediamtx.upsertPath(mediamtxPath, b.rtsp_url);

  audit({
    userId: req.user.id, action: 'camera.register',
    target: `camera:${id}`,
    detail: `via pairing token, site=${pairingToken.site_id}${b.notes ? `, notes=${b.notes}` : ''}`,
    ip: req.ip,
  });
  logEvent(id, 'camera_registered', `Camera "${b.camera_name}" registered by technician`, 'info');

  res.status(201).json({
    ok: true,
    camera_id: id,
    mediamtx_path: mediamtxPath,
    site_id: pairingToken.site_id,
  });
});

module.exports = router;
