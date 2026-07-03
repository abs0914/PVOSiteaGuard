// Camera access resolution: admins see everything; other roles need an
// explicit user_camera_access row. Called on every stream/PTZ/detail request.
const db = require('../db');

const getAccessRow = db.prepare(`
  SELECT can_view, can_listen_audio, can_control_ptz
  FROM user_camera_access
  WHERE user_id = ? AND camera_id = ?
`);

const ADMIN_ACCESS = { can_view: 1, can_listen_audio: 1, can_control_ptz: 1 };

/** Returns { can_view, can_listen_audio, can_control_ptz } or null. */
function getCameraAccess(user, cameraId) {
  if (user.role === 'admin') return ADMIN_ACCESS;
  const row = getAccessRow.get(user.id, cameraId);
  if (!row || !row.can_view) return null;
  return row;
}

/** Express middleware: requires view access to req.params.id camera. */
function requireCameraView(req, res, next) {
  const access = getCameraAccess(req.user, Number(req.params.id));
  if (!access) return res.status(403).json({ error: 'No access to this camera' });
  req.cameraAccess = access;
  next();
}

module.exports = { getCameraAccess, requireCameraView };
