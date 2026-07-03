const express = require('express');
const db = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { getCameraAccess, requireCameraView } = require('../middleware/access');
const { ptzLimiter } = require('../middleware/rateLimit');
const { encrypt, decrypt } = require('../utils/crypto');
const { audit } = require('../utils/audit');
const { logEvent } = require('../utils/events');
const mediamtx = require('../services/mediamtx');
const { sendPtzCommand, PTZ_ACTIONS } = require('../services/onvif');
const { probeRtsp } = require('../services/streamTest');

const router = express.Router();
router.use(requireAuth);

const getCamera = db.prepare('SELECT * FROM cameras WHERE id = ?');

// Strip encrypted credential columns before sending a camera to any client.
function publicCamera(cam, access = null) {
  const {
    rtsp_url_encrypted, onvif_username_encrypted, onvif_password_encrypted,
    ...safe
  } = cam;
  safe.has_rtsp = Boolean(rtsp_url_encrypted);
  safe.has_onvif = Boolean(cam.onvif_host);
  if (access) safe.access = access;
  return safe;
}

// GET /api/cameras — admin: all; others: cameras with can_view access
router.get('/', (req, res) => {
  let rows;
  if (req.user.role === 'admin') {
    rows = db
      .prepare(
        `SELECT c.*, s.site_name FROM cameras c
         JOIN sites s ON s.id = c.site_id ORDER BY s.site_name, c.camera_name`
      )
      .all()
      .map((c) => publicCamera(c, { can_view: 1, can_listen_audio: 1, can_control_ptz: 1 }));
  } else {
    rows = db
      .prepare(
        `SELECT c.*, s.site_name,
                uca.can_view, uca.can_listen_audio, uca.can_control_ptz
         FROM cameras c
         JOIN sites s ON s.id = c.site_id
         JOIN user_camera_access uca ON uca.camera_id = c.id
         WHERE uca.user_id = ? AND uca.can_view = 1
         ORDER BY s.site_name, c.camera_name`
      )
      .all(req.user.id)
      .map((c) => {
        const { can_view, can_listen_audio, can_control_ptz, ...cam } = c;
        return publicCamera(cam, { can_view, can_listen_audio, can_control_ptz });
      });
  }
  res.json({ cameras: rows });
});

// GET /api/cameras/:id
router.get('/:id', requireCameraView, (req, res) => {
  const cam = getCamera.get(req.params.id);
  if (!cam) return res.status(404).json({ error: 'Camera not found' });
  res.json({ camera: publicCamera(cam, req.cameraAccess) });
});

// POST /api/cameras (admin) — technicians register via /api/pairing instead
router.post('/', requireRole('admin'), async (req, res) => {
  const {
    site_id, camera_name, camera_model, chipset, firmware_version,
    rtsp_url, onvif_host, onvif_port, onvif_username, onvif_password,
    ptz_supported = 0, audio_supported = 0, recording_enabled = 0,
  } = req.body || {};

  if (!site_id || !camera_name) {
    return res.status(400).json({ error: 'site_id and camera_name are required' });
  }
  if (!db.prepare('SELECT id FROM sites WHERE id = ?').get(site_id)) {
    return res.status(400).json({ error: 'Site does not exist' });
  }
  if (rtsp_url && !/^rtsps?:\/\//i.test(rtsp_url)) {
    return res.status(400).json({ error: 'rtsp_url must start with rtsp:// or rtsps://' });
  }

  const info = db
    .prepare(
      `INSERT INTO cameras (
         site_id, camera_name, camera_model, chipset, firmware_version,
         rtsp_url_encrypted, onvif_host, onvif_port,
         onvif_username_encrypted, onvif_password_encrypted,
         ptz_supported, audio_supported, recording_enabled
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      site_id, String(camera_name).trim(), camera_model || null, chipset || null,
      firmware_version || null, encrypt(rtsp_url), onvif_host || null,
      onvif_port || null, encrypt(onvif_username), encrypt(onvif_password),
      ptz_supported ? 1 : 0, audio_supported ? 1 : 0, recording_enabled ? 1 : 0
    );

  const id = info.lastInsertRowid;
  const mediamtxPath = `cam_${id}`;
  db.prepare('UPDATE cameras SET mediamtx_path = ? WHERE id = ?').run(mediamtxPath, id);
  if (rtsp_url) await mediamtx.upsertPath(mediamtxPath, rtsp_url);

  audit({ userId: req.user.id, action: 'camera.create', target: `camera:${id}`, ip: req.ip });
  logEvent(id, 'camera_registered', `Camera "${camera_name}" registered`, 'info');
  res.status(201).json({ camera: publicCamera(getCamera.get(id)) });
});

// PUT /api/cameras/:id (admin)
router.put('/:id', requireRole('admin'), async (req, res) => {
  const cam = getCamera.get(req.params.id);
  if (!cam) return res.status(404).json({ error: 'Camera not found' });

  const b = req.body || {};
  if (b.rtsp_url && !/^rtsps?:\/\//i.test(b.rtsp_url)) {
    return res.status(400).json({ error: 'rtsp_url must start with rtsp:// or rtsps://' });
  }

  const plainFields = [
    'site_id', 'camera_name', 'camera_model', 'chipset', 'firmware_version',
    'onvif_host', 'onvif_port',
  ];
  const boolFields = ['ptz_supported', 'audio_supported', 'recording_enabled'];
  const fields = [];
  const values = [];
  for (const key of plainFields) {
    if (key in b) { fields.push(`${key} = ?`); values.push(b[key]); }
  }
  for (const key of boolFields) {
    if (key in b) { fields.push(`${key} = ?`); values.push(b[key] ? 1 : 0); }
  }
  if ('rtsp_url' in b) { fields.push('rtsp_url_encrypted = ?'); values.push(encrypt(b.rtsp_url)); }
  if ('onvif_username' in b) { fields.push('onvif_username_encrypted = ?'); values.push(encrypt(b.onvif_username)); }
  if ('onvif_password' in b) { fields.push('onvif_password_encrypted = ?'); values.push(encrypt(b.onvif_password)); }
  if (!fields.length) return res.status(400).json({ error: 'No fields to update' });

  db.prepare(`UPDATE cameras SET ${fields.join(', ')} WHERE id = ?`).run(...values, cam.id);

  if ('rtsp_url' in b && b.rtsp_url) {
    await mediamtx.upsertPath(cam.mediamtx_path, b.rtsp_url);
  }

  audit({ userId: req.user.id, action: 'camera.update', target: `camera:${cam.id}`, ip: req.ip });
  res.json({ camera: publicCamera(getCamera.get(cam.id)) });
});

// DELETE /api/cameras/:id (admin)
router.delete('/:id', requireRole('admin'), async (req, res) => {
  const cam = getCamera.get(req.params.id);
  if (!cam) return res.status(404).json({ error: 'Camera not found' });
  if (cam.mediamtx_path) await mediamtx.removePath(cam.mediamtx_path);
  db.prepare('DELETE FROM cameras WHERE id = ?').run(cam.id);
  audit({ userId: req.user.id, action: 'camera.delete', target: `camera:${cam.id}`, ip: req.ip });
  res.json({ ok: true });
});

// GET /api/cameras/:id/stream — returns authorized playback URLs only.
// Raw RTSP URLs / credentials are never included.
router.get('/:id/stream', requireCameraView, (req, res) => {
  const cam = getCamera.get(req.params.id);
  if (!cam) return res.status(404).json({ error: 'Camera not found' });
  if (!cam.mediamtx_path || !cam.rtsp_url_encrypted) {
    return res.status(409).json({ error: 'Camera has no stream configured' });
  }
  const urls = mediamtx.buildPlaybackUrls(req.user, cam);
  audit({ userId: req.user.id, action: 'camera.view', target: `camera:${cam.id}`, ip: req.ip });
  res.json({
    camera_id: cam.id,
    stream_status: cam.stream_status,
    audio_allowed: Boolean(req.cameraAccess.can_listen_audio && cam.audio_supported),
    ...urls,
  });
});

// POST /api/cameras/:id/test-stream (admin, technician)
router.post('/:id/test-stream', requireRole('admin', 'technician'), async (req, res) => {
  const cam = getCamera.get(req.params.id);
  if (!cam) return res.status(404).json({ error: 'Camera not found' });
  if (!cam.rtsp_url_encrypted) {
    return res.status(409).json({ error: 'Camera has no RTSP URL configured' });
  }
  const result = await probeRtsp(decrypt(cam.rtsp_url_encrypted));
  const newStatus = result.ok ? 'online' : 'error';
  db.prepare('UPDATE cameras SET stream_status = ? WHERE id = ?').run(newStatus, cam.id);
  logEvent(
    cam.id, 'stream_test',
    result.ok ? 'Stream test passed' : `Stream test failed: ${result.error}`,
    result.ok ? 'info' : 'warning'
  );
  audit({ userId: req.user.id, action: 'camera.test_stream', target: `camera:${cam.id}`, ip: req.ip });
  res.json({ camera_id: cam.id, ...result });
});

// POST /api/cameras/:id/ptz  body: { action }
router.post('/:id/ptz', ptzLimiter, requireCameraView, async (req, res) => {
  const cam = getCamera.get(req.params.id);
  if (!cam) return res.status(404).json({ error: 'Camera not found' });
  if (!req.cameraAccess.can_control_ptz) {
    return res.status(403).json({ error: 'PTZ control not allowed for this user' });
  }
  if (!cam.ptz_supported || !cam.onvif_host) {
    return res.status(409).json({ error: 'Camera does not support PTZ' });
  }

  const { action } = req.body || {};
  if (!PTZ_ACTIONS.includes(action)) {
    return res.status(400).json({ error: `action must be one of: ${PTZ_ACTIONS.join(', ')}` });
  }

  try {
    await sendPtzCommand(
      {
        host: cam.onvif_host,
        port: cam.onvif_port,
        username: decrypt(cam.onvif_username_encrypted) || '',
        password: decrypt(cam.onvif_password_encrypted) || '',
      },
      action
    );
    audit({
      userId: req.user.id, action: 'camera.ptz',
      target: `camera:${cam.id}`, detail: action, ip: req.ip,
    });
    res.json({ ok: true, action });
  } catch (err) {
    logEvent(cam.id, 'ptz_error', err.message, 'warning');
    res.status(502).json({ error: `PTZ command failed: ${err.message}` });
  }
});

// GET /api/cameras/:id/events
router.get('/:id/events', requireCameraView, (req, res) => {
  const limit = Math.min(parseInt(req.query.limit || '100', 10), 500);
  const events = db
    .prepare('SELECT * FROM event_logs WHERE camera_id = ? ORDER BY id DESC LIMIT ?')
    .all(req.params.id, limit);
  res.json({ events });
});

module.exports = router;
