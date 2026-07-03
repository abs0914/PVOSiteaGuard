// RTSP stream validation using ffprobe (part of FFmpeg).
// Used by technicians (via the pairing app) and admins to confirm a stream
// works before/after registering a camera.
const { execFile } = require('child_process');

/**
 * Probe an RTSP URL with ffprobe. Resolves with stream metadata or a
 * structured failure — never rejects for camera-side problems.
 */
function probeRtsp(rtspUrl, timeoutMs = 12000) {
  return new Promise((resolve) => {
    if (!/^rtsps?:\/\//i.test(rtspUrl)) {
      return resolve({ ok: false, error: 'URL must start with rtsp:// or rtsps://' });
    }
    const args = [
      '-v', 'error',
      '-rtsp_transport', 'tcp',
      '-timeout', String(timeoutMs * 1000), // ffprobe expects microseconds
      '-print_format', 'json',
      '-show_streams',
      '-show_format',
      rtspUrl,
    ];
    execFile('ffprobe', args, { timeout: timeoutMs + 3000 }, (err, stdout, stderr) => {
      if (err) {
        const msg = err.code === 'ENOENT'
          ? 'ffprobe not installed on server'
          : (stderr || err.message || 'ffprobe failed').trim().split('\n').pop();
        return resolve({ ok: false, error: msg });
      }
      try {
        const data = JSON.parse(stdout);
        const video = (data.streams || []).find((s) => s.codec_type === 'video');
        const audio = (data.streams || []).find((s) => s.codec_type === 'audio');
        resolve({
          ok: Boolean(video),
          video: video
            ? { codec: video.codec_name, width: video.width, height: video.height }
            : null,
          audio: audio ? { codec: audio.codec_name } : null,
        });
      } catch {
        resolve({ ok: false, error: 'Could not parse ffprobe output' });
      }
    });
  });
}

module.exports = { probeRtsp };
