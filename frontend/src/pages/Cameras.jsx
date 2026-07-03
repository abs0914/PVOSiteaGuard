// Admin: camera CRUD, stream testing, per-camera settings.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import StatusBadge from '../components/StatusBadge';

const EMPTY = {
  site_id: '', camera_name: '', camera_model: '', chipset: '', firmware_version: '',
  rtsp_url: '', onvif_host: '', onvif_port: '', onvif_username: '', onvif_password: '',
  ptz_supported: false, audio_supported: false, recording_enabled: false,
};

export default function Cameras() {
  const [cameras, setCameras] = useState([]);
  const [sites, setSites] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');
  const [testResult, setTestResult] = useState({}); // cameraId -> result

  function load() {
    api('/api/cameras').then((d) => setCameras(d.cameras)).catch((e) => setError(e.message));
    api('/api/sites').then((d) => setSites(d.sites)).catch(() => {});
  }
  useEffect(load, []);

  function startEdit(cam) {
    setEditingId(cam.id);
    setForm({
      ...EMPTY,
      site_id: cam.site_id,
      camera_name: cam.camera_name,
      camera_model: cam.camera_model || '',
      chipset: cam.chipset || '',
      firmware_version: cam.firmware_version || '',
      onvif_host: cam.onvif_host || '',
      onvif_port: cam.onvif_port || '',
      ptz_supported: Boolean(cam.ptz_supported),
      audio_supported: Boolean(cam.audio_supported),
      recording_enabled: Boolean(cam.recording_enabled),
      // credentials intentionally blank — leave empty to keep existing values
      rtsp_url: '', onvif_username: '', onvif_password: '',
    });
    setShowForm(true);
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    const body = { ...form, site_id: Number(form.site_id), onvif_port: form.onvif_port ? Number(form.onvif_port) : null };
    // On edit, don't overwrite credentials with blanks.
    if (editingId) {
      for (const k of ['rtsp_url', 'onvif_username', 'onvif_password']) {
        if (!body[k]) delete body[k];
      }
    }
    try {
      if (editingId) await api(`/api/cameras/${editingId}`, { method: 'PUT', body });
      else await api('/api/cameras', { method: 'POST', body });
      setForm(EMPTY);
      setEditingId(null);
      setShowForm(false);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function remove(cam) {
    if (!confirm(`Delete camera "${cam.camera_name}"?`)) return;
    try {
      await api(`/api/cameras/${cam.id}`, { method: 'DELETE' });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function testStream(cam) {
    setTestResult((p) => ({ ...p, [cam.id]: { pending: true } }));
    try {
      const r = await api(`/api/cameras/${cam.id}/test-stream`, { method: 'POST' });
      setTestResult((p) => ({ ...p, [cam.id]: r }));
      load();
    } catch (err) {
      setTestResult((p) => ({ ...p, [cam.id]: { ok: false, error: err.message } }));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-white">Camera Management</h1>
        <button className="btn-primary" onClick={() => { setForm(EMPTY); setEditingId(null); setShowForm(true); }}>
          + Add camera
        </button>
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}

      <div className="card overflow-x-auto">
        <table className="w-full">
          <thead className="border-b border-ink-700">
            <tr>
              <th className="th">Camera</th>
              <th className="th">Model / chipset</th>
              <th className="th">Stream</th>
              <th className="th">Capabilities</th>
              <th className="th text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-800">
            {cameras.map((c) => (
              <tr key={c.id} className="hover:bg-ink-850">
                <td className="td">
                  <Link to={`/cameras/${c.id}/view`} className="font-medium text-slate-200 hover:text-brand-400">
                    {c.camera_name}
                  </Link>
                  <p className="text-xs text-slate-500">{c.site_name} · {c.mediamtx_path}</p>
                </td>
                <td className="td text-slate-400">
                  {c.camera_model || '—'}
                  <span className="block text-xs text-slate-500">
                    {c.chipset || ''} {c.firmware_version ? `· fw ${c.firmware_version}` : ''}
                  </span>
                </td>
                <td className="td">
                  <StatusBadge status={c.stream_status} />
                  {testResult[c.id] && !testResult[c.id].pending && (
                    <p className={`mt-1 text-xs ${testResult[c.id].ok ? 'text-green-400' : 'text-red-400'}`}>
                      {testResult[c.id].ok
                        ? `OK ${testResult[c.id].video ? `${testResult[c.id].video.width}x${testResult[c.id].video.height} ${testResult[c.id].video.codec}` : ''}`
                        : testResult[c.id].error}
                    </p>
                  )}
                </td>
                <td className="td text-xs text-slate-400">
                  {[
                    c.ptz_supported && 'PTZ',
                    c.audio_supported && 'Audio',
                    c.recording_enabled && 'REC',
                    c.has_onvif && 'ONVIF',
                  ].filter(Boolean).join(' · ') || '—'}
                </td>
                <td className="td text-right">
                  <div className="flex justify-end gap-2">
                    <button className="btn-secondary text-xs" disabled={testResult[c.id]?.pending}
                      onClick={() => testStream(c)}>
                      {testResult[c.id]?.pending ? 'Testing…' : 'Test'}
                    </button>
                    <button className="btn-secondary text-xs" onClick={() => startEdit(c)}>Edit</button>
                    <button className="btn-danger text-xs" onClick={() => remove(c)}>Delete</button>
                  </div>
                </td>
              </tr>
            ))}
            {!cameras.length && (
              <tr><td colSpan={5} className="td py-10 text-center text-slate-500">No cameras registered.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4"
          onClick={() => setShowForm(false)}>
          <form onSubmit={submit} className="card my-8 w-full max-w-2xl space-y-4 p-6"
            onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-bold text-white">{editingId ? 'Edit camera' : 'Add camera'}</h2>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label">Site *</label>
                <select className="input" required value={form.site_id}
                  onChange={(e) => setForm({ ...form, site_id: e.target.value })}>
                  <option value="">Select site…</option>
                  {sites.map((s) => <option key={s.id} value={s.id}>{s.site_name}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Camera name *</label>
                <input className="input" required value={form.camera_name}
                  onChange={(e) => setForm({ ...form, camera_name: e.target.value })} />
              </div>
              <div>
                <label className="label">Model</label>
                <input className="input" placeholder="e.g. V380 Pro" value={form.camera_model}
                  onChange={(e) => setForm({ ...form, camera_model: e.target.value })} />
              </div>
              <div>
                <label className="label">Chipset</label>
                <input className="input" placeholder="e.g. Ingenic T31" value={form.chipset}
                  onChange={(e) => setForm({ ...form, chipset: e.target.value })} />
              </div>
              <div>
                <label className="label">Firmware version</label>
                <input className="input" value={form.firmware_version}
                  onChange={(e) => setForm({ ...form, firmware_version: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <label className="label">
                  RTSP URL {editingId ? '(leave blank to keep current)' : '*'}
                </label>
                <input className="input font-mono text-xs" required={!editingId}
                  placeholder="rtsp://user:pass@host:554/stream" value={form.rtsp_url}
                  onChange={(e) => setForm({ ...form, rtsp_url: e.target.value })} />
                <p className="mt-1 text-[11px] text-slate-500">
                  Stored encrypted. Never shown to viewers — they receive proxied WebRTC/HLS URLs only.
                </p>
              </div>
              <div>
                <label className="label">ONVIF host</label>
                <input className="input" value={form.onvif_host}
                  onChange={(e) => setForm({ ...form, onvif_host: e.target.value })} />
              </div>
              <div>
                <label className="label">ONVIF port</label>
                <input className="input" type="number" placeholder="80" value={form.onvif_port}
                  onChange={(e) => setForm({ ...form, onvif_port: e.target.value })} />
              </div>
              <div>
                <label className="label">ONVIF username {editingId && '(blank = keep)'}</label>
                <input className="input" autoComplete="off" value={form.onvif_username}
                  onChange={(e) => setForm({ ...form, onvif_username: e.target.value })} />
              </div>
              <div>
                <label className="label">ONVIF password {editingId && '(blank = keep)'}</label>
                <input className="input" type="password" autoComplete="new-password" value={form.onvif_password}
                  onChange={(e) => setForm({ ...form, onvif_password: e.target.value })} />
              </div>
            </div>

            <div className="flex flex-wrap gap-5 pt-1">
              {[
                ['ptz_supported', 'PTZ supported'],
                ['audio_supported', 'Audio supported'],
                ['recording_enabled', 'Recording enabled'],
              ].map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 text-sm text-slate-300">
                  <input type="checkbox" className="h-4 w-4 accent-brand-500" checked={form[key]}
                    onChange={(e) => setForm({ ...form, [key]: e.target.checked })} />
                  {label}
                </label>
              ))}
            </div>

            <div className="flex gap-2 pt-2">
              <button type="submit" className="btn-primary flex-1">
                {editingId ? 'Save changes' : 'Register camera'}
              </button>
              <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
