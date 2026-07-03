// MediaMTX control-plane integration.
//
// Each camera is registered as a MediaMTX path (cam_<id>) whose source is the
// camera's RTSP URL. RTSP credentials live only in MediaMTX's runtime config
// (pushed over the localhost-only control API) and encrypted in our DB —
// they are never returned to any frontend.
//
// Playback URLs handed to clients point at Nginx-proxied WHEP/HLS endpoints
// and carry a short-lived stream token that MediaMTX validates against our
// /api/internal/stream-auth callback.
const config = require('../config');
const db = require('../db');
const { randomToken } = require('../utils/crypto');

const API = config.mediamtx.apiUrl;

async function apiCall(method, path, body) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok && res.status !== 404) {
    const text = await res.text().catch(() => '');
    throw new Error(`MediaMTX API ${method} ${path} -> ${res.status} ${text}`);
  }
  return res;
}

function pathConfig(rtspUrl) {
  return {
    source: rtspUrl,
    sourceOnDemand: true,
    sourceOnDemandStartTimeout: '10s',
    sourceOnDemandCloseAfter: '30s',
  };
}

/** Create or update the MediaMTX path for a camera. Non-fatal if MediaMTX is down. */
async function upsertPath(mediamtxPath, rtspUrl) {
  try {
    const res = await apiCall('POST', `/v3/config/paths/add/${mediamtxPath}`, pathConfig(rtspUrl));
    if (res.status === 404 || res.status === 400 || res.status === 500) {
      // Path may already exist — try patch instead.
      await apiCall('PATCH', `/v3/config/paths/patch/${mediamtxPath}`, pathConfig(rtspUrl));
    }
    return true;
  } catch (err) {
    console.error(`MediaMTX upsertPath(${mediamtxPath}) failed:`, err.message);
    return false;
  }
}

async function removePath(mediamtxPath) {
  try {
    await apiCall('DELETE', `/v3/config/paths/delete/${mediamtxPath}`);
    return true;
  } catch (err) {
    console.error(`MediaMTX removePath(${mediamtxPath}) failed:`, err.message);
    return false;
  }
}

/** Returns { ready: boolean } for a path, or null if MediaMTX is unreachable. */
async function getPathStatus(mediamtxPath) {
  try {
    const res = await apiCall('GET', `/v3/paths/get/${mediamtxPath}`);
    if (res.status === 404) return { ready: false, exists: false };
    const data = await res.json();
    return { ready: Boolean(data.ready), exists: true };
  } catch {
    return null;
  }
}

const insertStreamToken = db.prepare(`
  INSERT INTO stream_tokens (token, user_id, camera_id, mediamtx_path, expires_at)
  VALUES (?, ?, ?, ?, datetime('now', '+' || ? || ' seconds'))
`);
const deleteExpiredTokens = db.prepare(
  `DELETE FROM stream_tokens WHERE expires_at < datetime('now')`
);

/**
 * Issue a short-lived playback token and build WebRTC/HLS URLs for a camera.
 * The raw RTSP URL never leaves the server.
 */
function buildPlaybackUrls(user, camera) {
  deleteExpiredTokens.run();
  const token = randomToken(24);
  insertStreamToken.run(
    token, user.id, camera.id, camera.mediamtx_path, config.streamTokenTtlSeconds
  );

  const base = config.publicBaseUrl;
  const p = camera.mediamtx_path;
  return {
    protocol_preference: ['webrtc', 'hls'],
    webrtc_whep_url: `${base}${config.mediamtx.webrtcPublicPath}/${p}/whep?token=${token}`,
    hls_url: `${base}${config.mediamtx.hlsPublicPath}/${p}/index.m3u8?token=${token}`,
    token,
    expires_in_seconds: config.streamTokenTtlSeconds,
  };
}

const getStreamToken = db.prepare(`
  SELECT * FROM stream_tokens
  WHERE token = ? AND mediamtx_path = ? AND expires_at > datetime('now')
`);

/** Used by the MediaMTX external-auth callback. */
function validateStreamToken(token, mediamtxPath) {
  if (!token) return null;
  return getStreamToken.get(token, mediamtxPath) || null;
}

module.exports = {
  upsertPath,
  removePath,
  getPathStatus,
  buildPlaybackUrls,
  validateStreamToken,
};
