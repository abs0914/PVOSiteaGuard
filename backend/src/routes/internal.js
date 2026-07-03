// Internal callbacks — reachable only from localhost (MediaMTX runs on the
// same host). MediaMTX is configured with:
//   authMethod: http
//   authHTTPAddress: http://127.0.0.1:4000/api/internal/stream-auth
// It POSTs the connection details for every read attempt; we approve only
// requests carrying a valid, unexpired stream token for that exact path.
const express = require('express');
const config = require('../config');
const { validateStreamToken } = require('../services/mediamtx');

const router = express.Router();

// POST /api/internal/stream-auth
router.post('/stream-auth', (req, res) => {
  const b = req.body || {};

  // Publishers: only MediaMTX's own RTSP source connections (no external
  // publish is allowed). Those arrive with action other than 'read'.
  if (b.action && b.action !== 'read' && b.action !== 'playback') {
    // Internal source pulls originate from MediaMTX itself with no credentials.
    if (b.ip === '127.0.0.1' || b.ip === '::1' || !b.ip) return res.status(200).json({});
    return res.status(401).json({ error: 'publishing not allowed' });
  }

  // Token arrives as ?token=... on the WHEP/HLS URL. MediaMTX passes the
  // query string through in `query`.
  const query = new URLSearchParams(b.query || '');
  const token = query.get('token') || b.password || null;
  const path = b.path || '';

  if (validateStreamToken(token, path)) return res.status(200).json({});

  // Also allow a shared-secret user for server-side tooling (e.g. ffprobe
  // health checks executed by the backend itself).
  if (b.user === 'siteguard-internal' && b.password === config.mediamtx.authSharedSecret) {
    return res.status(200).json({});
  }

  return res.status(401).json({ error: 'invalid stream token' });
});

module.exports = router;
