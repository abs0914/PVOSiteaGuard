// Admin: site CRUD + pairing-token generation (rendered as QR for the
// technician mobile app).
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { api } from '../api/client';
import StatusBadge from '../components/StatusBadge';

const EMPTY = { site_name: '', address: '', contact_person: '', contact_number: '', client_id: '' };

export default function Sites() {
  const [sites, setSites] = useState([]);
  const [clients, setClients] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [qr, setQr] = useState(null); // { siteName, dataUrl, expires }

  function load() {
    api('/api/sites').then((d) => setSites(d.sites)).catch((e) => setError(e.message));
    api('/api/users')
      .then((d) => setClients(d.users.filter((u) => u.role === 'client')))
      .catch(() => {});
  }
  useEffect(load, []);

  async function submit(e) {
    e.preventDefault();
    setError('');
    const body = { ...form, client_id: form.client_id ? Number(form.client_id) : null };
    try {
      if (editingId) await api(`/api/sites/${editingId}`, { method: 'PUT', body });
      else await api('/api/sites', { method: 'POST', body });
      setForm(EMPTY);
      setEditingId(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function remove(site) {
    if (!confirm(`Delete site "${site.site_name}" and all its cameras?`)) return;
    try {
      await api(`/api/sites/${site.id}`, { method: 'DELETE' });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function makePairingToken(site) {
    setError('');
    try {
      const data = await api('/api/pairing/create-token', {
        method: 'POST',
        body: { site_id: site.id, ttl_minutes: 60 },
      });
      const dataUrl = await QRCode.toDataURL(data.qr_payload, { width: 280, margin: 2 });
      setQr({ siteName: site.site_name, dataUrl, expires: data.expires_in_minutes, token: data.token });
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-white">Sites Management</h1>
      {error && <p className="text-sm text-red-400">{error}</p>}

      <div className="grid gap-6 lg:grid-cols-3">
        <form onSubmit={submit} className="card space-y-3 self-start p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
            {editingId ? 'Edit site' : 'Add site'}
          </h2>
          <div>
            <label className="label">Site name *</label>
            <input className="input" required value={form.site_name}
              onChange={(e) => setForm({ ...form, site_name: e.target.value })} />
          </div>
          <div>
            <label className="label">Address</label>
            <input className="input" value={form.address || ''}
              onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          <div>
            <label className="label">Contact person</label>
            <input className="input" value={form.contact_person || ''}
              onChange={(e) => setForm({ ...form, contact_person: e.target.value })} />
          </div>
          <div>
            <label className="label">Contact number</label>
            <input className="input" value={form.contact_number || ''}
              onChange={(e) => setForm({ ...form, contact_number: e.target.value })} />
          </div>
          <div>
            <label className="label">Client account</label>
            <select className="input" value={form.client_id || ''}
              onChange={(e) => setForm({ ...form, client_id: e.target.value })}>
              <option value="">— none —</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>{c.name} ({c.email})</option>
              ))}
            </select>
          </div>
          <div className="flex gap-2 pt-1">
            <button type="submit" className="btn-primary flex-1">
              {editingId ? 'Save changes' : 'Create site'}
            </button>
            {editingId && (
              <button type="button" className="btn-secondary"
                onClick={() => { setEditingId(null); setForm(EMPTY); }}>
                Cancel
              </button>
            )}
          </div>
        </form>

        <div className="card overflow-x-auto lg:col-span-2">
          <table className="w-full">
            <thead className="border-b border-ink-700">
              <tr>
                <th className="th">Site</th>
                <th className="th">Contact</th>
                <th className="th">Status</th>
                <th className="th text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-800">
              {sites.map((s) => (
                <tr key={s.id} className="hover:bg-ink-850">
                  <td className="td">
                    <p className="font-medium text-slate-200">{s.site_name}</p>
                    <p className="text-xs text-slate-500">{s.address}</p>
                  </td>
                  <td className="td text-slate-400">
                    {s.contact_person}
                    {s.contact_number && (
                      <span className="block text-xs text-slate-500">{s.contact_number}</span>
                    )}
                  </td>
                  <td className="td"><StatusBadge status={s.status} /></td>
                  <td className="td text-right">
                    <div className="flex justify-end gap-2">
                      <button className="btn-secondary text-xs" onClick={() => makePairingToken(s)}>
                        Pairing QR
                      </button>
                      <button className="btn-secondary text-xs"
                        onClick={() => { setEditingId(s.id); setForm(s); }}>
                        Edit
                      </button>
                      <button className="btn-danger text-xs" onClick={() => remove(s)}>
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!sites.length && (
                <tr><td colSpan={4} className="td py-10 text-center text-slate-500">No sites yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {qr && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setQr(null)}>
          <div className="card max-w-sm p-6 text-center" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-white">Pairing QR — {qr.siteName}</h3>
            <p className="mt-1 text-xs text-slate-500">
              Scan with the PVO SiteGuard Pairing App. Expires in {qr.expires} minutes. Single use.
            </p>
            <img src={qr.dataUrl} alt="Pairing QR code" className="mx-auto my-4 rounded-lg bg-white p-2" />
            <p className="break-all font-mono text-[10px] text-slate-600">{qr.token}</p>
            <button className="btn-primary mt-4 w-full" onClick={() => setQr(null)}>Done</button>
          </div>
        </div>
      )}
    </div>
  );
}
