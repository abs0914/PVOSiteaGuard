// Admin: user CRUD + per-user camera access grants.
import { useEffect, useState } from 'react';
import { api } from '../api/client';
import UserRoleBadge from '../components/UserRoleBadge';
import StatusBadge from '../components/StatusBadge';

const EMPTY = { name: '', email: '', password: '', role: 'monitor', status: 'active' };

export default function Users() {
  const [users, setUsers] = useState([]);
  const [cameras, setCameras] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [accessUser, setAccessUser] = useState(null); // user whose access is being edited
  const [accessRows, setAccessRows] = useState([]);
  const [error, setError] = useState('');

  function load() {
    api('/api/users').then((d) => setUsers(d.users)).catch((e) => setError(e.message));
    api('/api/cameras').then((d) => setCameras(d.cameras)).catch(() => {});
  }
  useEffect(load, []);

  async function submit(e) {
    e.preventDefault();
    setError('');
    const body = { ...form };
    if (editingId && !body.password) delete body.password;
    try {
      if (editingId) await api(`/api/users/${editingId}`, { method: 'PUT', body });
      else await api('/api/users', { method: 'POST', body });
      setForm(EMPTY);
      setEditingId(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function remove(u) {
    if (!confirm(`Delete user "${u.name}"?`)) return;
    try {
      await api(`/api/users/${u.id}`, { method: 'DELETE' });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function openAccess(u) {
    setAccessUser(u);
    const d = await api(`/api/users/${u.id}/camera-access`).catch(() => ({ access: [] }));
    setAccessRows(d.access);
  }

  function accessFor(cameraId) {
    return accessRows.find((r) => r.camera_id === cameraId);
  }

  async function setAccess(cameraId, field, value) {
    const current = accessFor(cameraId) || {
      camera_id: cameraId, can_view: 0, can_listen_audio: 0, can_control_ptz: 0,
    };
    const updated = { ...current, [field]: value ? 1 : 0 };
    if (!updated.can_view) {
      await api(`/api/users/${accessUser.id}/camera-access/${cameraId}`, { method: 'DELETE' });
    } else {
      await api(`/api/users/${accessUser.id}/camera-access`, { method: 'PUT', body: updated });
    }
    openAccess(accessUser);
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-white">User Management</h1>
      {error && <p className="text-sm text-red-400">{error}</p>}

      <div className="grid gap-6 lg:grid-cols-3">
        <form onSubmit={submit} className="card space-y-3 self-start p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
            {editingId ? 'Edit user' : 'Add user'}
          </h2>
          <div>
            <label className="label">Name *</label>
            <input className="input" required value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="label">Email *</label>
            <input className="input" type="email" required value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div>
            <label className="label">
              Password {editingId ? '(blank = keep current)' : '*'}
            </label>
            <input className="input" type="password" minLength={8} required={!editingId}
              autoComplete="new-password" value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>
          <div>
            <label className="label">Role</label>
            <select className="input" value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="admin">Admin — full access</option>
              <option value="monitor">Monitor — assigned cameras + events</option>
              <option value="client">Client — assigned cameras only</option>
              <option value="technician">Technician — pairing app setup</option>
            </select>
          </div>
          <div>
            <label className="label">Status</label>
            <select className="input" value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="active">Active</option>
              <option value="disabled">Disabled</option>
            </select>
          </div>
          <div className="flex gap-2 pt-1">
            <button type="submit" className="btn-primary flex-1">
              {editingId ? 'Save changes' : 'Create user'}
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
                <th className="th">User</th>
                <th className="th">Role</th>
                <th className="th">Status</th>
                <th className="th text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-800">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-ink-850">
                  <td className="td">
                    <p className="font-medium text-slate-200">{u.name}</p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </td>
                  <td className="td"><UserRoleBadge role={u.role} /></td>
                  <td className="td"><StatusBadge status={u.status} /></td>
                  <td className="td text-right">
                    <div className="flex justify-end gap-2">
                      {u.role !== 'admin' && (
                        <button className="btn-secondary text-xs" onClick={() => openAccess(u)}>
                          Camera access
                        </button>
                      )}
                      <button className="btn-secondary text-xs" onClick={() => {
                        setEditingId(u.id);
                        setForm({ name: u.name, email: u.email, password: '', role: u.role, status: u.status });
                      }}>
                        Edit
                      </button>
                      <button className="btn-danger text-xs" onClick={() => remove(u)}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {accessUser && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4"
          onClick={() => setAccessUser(null)}>
          <div className="card my-8 w-full max-w-2xl p-6" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-bold text-white">Camera access — {accessUser.name}</h2>
            <p className="mb-4 text-xs text-slate-500">
              Grant per-camera permissions. Unchecking "view" removes the assignment.
            </p>
            <table className="w-full">
              <thead className="border-b border-ink-700">
                <tr>
                  <th className="th">Camera</th>
                  <th className="th text-center">View</th>
                  <th className="th text-center">Audio</th>
                  <th className="th text-center">PTZ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-800">
                {cameras.map((c) => {
                  const a = accessFor(c.id);
                  return (
                    <tr key={c.id}>
                      <td className="td">
                        <span className="text-slate-200">{c.camera_name}</span>
                        <span className="block text-xs text-slate-500">{c.site_name}</span>
                      </td>
                      {['can_view', 'can_listen_audio', 'can_control_ptz'].map((field) => (
                        <td key={field} className="td text-center">
                          <input type="checkbox" className="h-4 w-4 accent-brand-500"
                            checked={Boolean(a?.[field])}
                            disabled={field !== 'can_view' && !a?.can_view}
                            onChange={(e) => setAccess(c.id, field, e.target.checked)} />
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <button className="btn-primary mt-5 w-full" onClick={() => setAccessUser(null)}>Done</button>
          </div>
        </div>
      )}
    </div>
  );
}
