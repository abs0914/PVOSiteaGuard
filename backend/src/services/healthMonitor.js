// Periodic stream health checker.
// Polls the MediaMTX API for each registered camera path and records
// online/offline transitions into event_logs + cameras.stream_status.
const db = require('../db');
const config = require('../config');
const { getPathStatus } = require('./mediamtx');
const { logEvent } = require('../utils/events');

const listCameras = db.prepare(`
  SELECT id, camera_name, mediamtx_path, stream_status
  FROM cameras WHERE mediamtx_path IS NOT NULL
`);
const updateStatus = db.prepare('UPDATE cameras SET stream_status = ? WHERE id = ?');

let timer = null;

async function checkOnce() {
  const cameras = listCameras.all();
  for (const cam of cameras) {
    const status = await getPathStatus(cam.mediamtx_path);
    if (status === null) return; // MediaMTX unreachable — don't flap statuses

    // sourceOnDemand paths are idle (not "ready") when nobody is watching;
    // treat an existing idle path as online unless it previously errored.
    const newStatus = status.ready ? 'online' : status.exists ? 'offline' : 'unknown';

    if (newStatus !== cam.stream_status && newStatus !== 'unknown') {
      updateStatus.run(newStatus, cam.id);
      logEvent(
        cam.id,
        newStatus === 'online' ? 'stream_online' : 'stream_offline',
        `Camera "${cam.camera_name}" stream is ${newStatus}`,
        newStatus === 'online' ? 'info' : 'warning'
      );
    }
  }
}

function start() {
  const intervalMs = config.healthCheckIntervalSeconds * 1000;
  timer = setInterval(() => {
    checkOnce().catch((err) => console.error('health check error:', err.message));
  }, intervalMs);
  timer.unref();
  console.log(`Stream health monitor started (every ${config.healthCheckIntervalSeconds}s)`);
}

function stop() {
  if (timer) clearInterval(timer);
}

module.exports = { start, stop, checkOnce };
