// Technician setup dashboard: pairing token status, RTSP/ONVIF test tools,
// and the safe V380 preparation checklist mirror of the mobile app.
import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';

const CHECKLIST = [
  'Confirm the camera is owned by the client or PhilVirtualOffice, with written authorization on file',
  'Confirm the camera is reset and physically accessible',
  'Confirm V380 app access is available for this device',
  'Attempt official RTSP/ONVIF activation first (app settings / vendor documentation)',
  'If open firmware (e.g. OpenIPC) is required, verify exact chipset compatibility BEFORE flashing',
  'Verify the RTSP stream plays in VLC or FFmpeg on the local network',
  'Verify the stream is reachable from the VPS (or via the site network tunnel)',
  'Register the stream in PVO SiteGuard using the mobile pairing app',
];

export default function TechnicianDashboard() {
  const { user } = useAuth();
  const [tokens, setTokens] = useState([]);
  const [rtspUrl, setRtspUrl] = useState('');
  const [rtspResult, setRtspResult] = useState(null);
  const [onvif, setOnvif] = useState({ host: '', port: 80, username: '', password: '' });
  const [onvifResult, setOnvifResult] = useState(null);
  const [busy, setBusy] = useState('');

  useEffect(() => {
    if (user.role === 'admin') {
      api('/api/pairing/tokens').then((d) => setTokens(d.tokens)).catch(() => {});
    }
  }, [user.role]);

  async function testRtsp(e) {
    e.preventDefault();
    setBusy('rtsp');
    setRtspResult(null);
    try {
      setRtspResult(await api('/api/pairing/test-rtsp', { method: 'POST', body: { rtsp_url: rtspUrl } }));
    } catch (err) {
      setRtspResult({ ok: false, error: err.message });
    } finally {
      setBusy('');
    }
  }

  async function testOnvif(e) {
    e.preventDefault();
    setBusy('onvif');
    setOnvifResult(null);
    try {
      setOnvifResult(await api('/api/pairing/test-onvif', { method: 'POST', body: onvif }));
    } catch (err) {
      setOnvifResult({ ok: false, error: err.message });
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Technician Setup Dashboard</h1>
        <p className="text-sm text-slate-500">
          Camera preparation tools and workflow for field technicians.
        </p>
      </div>

      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
        <strong>Authorization required.</strong> Only modify, enable RTSP on, or re-flash cameras
        owned by the client or PhilVirtualOffice with written authorization. Never bypass another
        owner's credentials or cloud account. Firmware flashing can permanently brick a camera and
        voids its warranty — confirm chipset compatibility first.
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-400">
            Camera preparation checklist
          </h2>
          <ol className="space-y-2.5">
            {CHECKLIST.map((item, i) => (
              <li key={i} className="flex gap-3 text-sm text-slate-300">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-600/20 text-xs font-semibold text-brand-400">
                  {i + 1}
                </span>
                {item}
              </li>
            ))}
          </ol>
        </div>

        <div className="space-y-6">
          <form onSubmit={testRtsp} className="card space-y-3 p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
              RTSP stream test (from server)
            </h2>
            <input className="input font-mono text-xs" required placeholder="rtsp://user:pass@host:554/stream"
              value={rtspUrl} onChange={(e) => setRtspUrl(e.target.value)} />
            <button className="btn-primary w-full" disabled={busy === 'rtsp'}>
              {busy === 'rtsp' ? 'Probing stream…' : 'Test RTSP'}
            </button>
            {rtspResult && (
              <div className={`rounded-lg border p-3 text-sm ${
                rtspResult.ok
                  ? 'border-green-500/30 bg-green-500/10 text-green-300'
                  : 'border-red-500/30 bg-red-500/10 text-red-300'
              }`}>
                {rtspResult.ok ? (
                  <>
                    ✓ Stream OK — {rtspResult.video.width}×{rtspResult.video.height} {rtspResult.video.codec}
                    {rtspResult.audio ? ` + audio (${rtspResult.audio.codec})` : ' · no audio'}
                  </>
                ) : (
                  <>✗ {rtspResult.error}</>
                )}
              </div>
            )}
          </form>

          <form onSubmit={testOnvif} className="card space-y-3 p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
              ONVIF connection test
            </h2>
            <div className="grid grid-cols-3 gap-2">
              <input className="input col-span-2" required placeholder="Host / IP"
                value={onvif.host} onChange={(e) => setOnvif({ ...onvif, host: e.target.value })} />
              <input className="input" type="number" placeholder="Port"
                value={onvif.port} onChange={(e) => setOnvif({ ...onvif, port: Number(e.target.value) })} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input className="input" placeholder="Username" autoComplete="off"
                value={onvif.username} onChange={(e) => setOnvif({ ...onvif, username: e.target.value })} />
              <input className="input" type="password" placeholder="Password" autoComplete="new-password"
                value={onvif.password} onChange={(e) => setOnvif({ ...onvif, password: e.target.value })} />
            </div>
            <button className="btn-primary w-full" disabled={busy === 'onvif'}>
              {busy === 'onvif' ? 'Connecting…' : 'Test ONVIF'}
            </button>
            {onvifResult && (
              <div className={`rounded-lg border p-3 text-sm ${
                onvifResult.ok
                  ? 'border-green-500/30 bg-green-500/10 text-green-300'
                  : 'border-red-500/30 bg-red-500/10 text-red-300'
              }`}>
                {onvifResult.ok
                  ? `✓ ${onvifResult.manufacturer || 'Device'} ${onvifResult.model || ''} — fw ${onvifResult.firmware_version || 'unknown'}`
                  : `✗ ${onvifResult.error}`}
              </div>
            )}
          </form>
        </div>
      </div>

      {user.role === 'admin' && (
        <div className="card overflow-x-auto">
          <h2 className="px-5 pt-5 text-sm font-semibold uppercase tracking-wider text-slate-400">
            Recent pairing tokens
          </h2>
          <table className="mt-2 w-full">
            <thead className="border-b border-ink-700">
              <tr>
                <th className="th">Site</th>
                <th className="th">Token</th>
                <th className="th">Expires</th>
                <th className="th">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-800">
              {tokens.map((t) => (
                <tr key={t.id}>
                  <td className="td text-slate-300">{t.site_name}</td>
                  <td className="td font-mono text-xs text-slate-500">{t.token.slice(0, 12)}…</td>
                  <td className="td font-mono text-xs text-slate-500">{t.expires_at}</td>
                  <td className="td"><StatusBadge status={t.status} /></td>
                </tr>
              ))}
              {!tokens.length && (
                <tr><td colSpan={4} className="td py-8 text-center text-slate-500">
                  No pairing tokens yet — generate one from Sites Management.
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
