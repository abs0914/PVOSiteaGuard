const db = require('../db');

const insertAudit = db.prepare(`
  INSERT INTO audit_logs (user_id, action, target, detail, ip_address)
  VALUES (?, ?, ?, ?, ?)
`);

/**
 * Record an audit event. Never throws — audit failures must not break requests.
 * @param {object} opts
 * @param {number|null} opts.userId
 * @param {string} opts.action  e.g. 'auth.login', 'camera.view', 'camera.ptz'
 * @param {string} [opts.target] e.g. 'camera:12'
 * @param {string} [opts.detail]
 * @param {string} [opts.ip]
 */
function audit({ userId = null, action, target = null, detail = null, ip = null }) {
  try {
    insertAudit.run(userId, action, target, detail, ip);
  } catch (err) {
    console.error('audit log failed:', err.message);
  }
}

module.exports = { audit };
