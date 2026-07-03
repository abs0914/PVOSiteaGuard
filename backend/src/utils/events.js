const db = require('../db');

const insertEvent = db.prepare(`
  INSERT INTO event_logs (camera_id, event_type, event_message, severity)
  VALUES (?, ?, ?, ?)
`);

function logEvent(cameraId, eventType, message, severity = 'info') {
  try {
    insertEvent.run(cameraId, eventType, message, severity);
  } catch (err) {
    console.error('event log failed:', err.message);
  }
}

module.exports = { logEvent };
