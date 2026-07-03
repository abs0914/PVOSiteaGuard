// Event logs + (admin) audit trail.
import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import EventTimeline from '../components/EventTimeline';

export default function Events() {
  const { user } = useAuth();
  const [tab, setTab] = useState('events');
  const [events, setEvents] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/api/events?limit=300').then((d) => setEvents(d.events)).catch((e) => setError(e.message));
    if (user.role === 'admin') {
      api('/api/events/audit?limit=300').then((d) => setAuditLogs(d.audit_logs)).catch(() => {});
    }
  }, [user.role]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-white">Event Logs</h1>
        {user.role === 'admin' && (
          <div className="flex rounded-lg border border-ink-600 bg-ink-900 p-0.5">
            {['events', 'audit'].map((t) => (
              <button key={t} onClick={() => setTab(t)}
                className={`rounded-md px-4 py-1.5 text-sm capitalize transition-colors ${
                  tab === t ? 'bg-brand-600 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}>
                {t === 'events' ? 'Camera events' : 'Audit trail'}
              </button>
            ))}
          </div>
        )}
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}

      {tab === 'events' ? (
        <div className="card p-6">
          <EventTimeline events={events} />
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-ink-700">
              <tr>
                <th className="th">Time</th>
                <th className="th">User</th>
                <th className="th">Action</th>
                <th className="th">Target</th>
                <th className="th">Detail</th>
                <th className="th">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-800">
              {auditLogs.map((a) => (
                <tr key={a.id} className="hover:bg-ink-850">
                  <td className="td whitespace-nowrap font-mono text-xs text-slate-500">{a.created_at}</td>
                  <td className="td text-slate-300">{a.user_name || '—'}</td>
                  <td className="td font-mono text-xs text-brand-400">{a.action}</td>
                  <td className="td font-mono text-xs text-slate-400">{a.target || '—'}</td>
                  <td className="td text-xs text-slate-400">{a.detail || '—'}</td>
                  <td className="td font-mono text-xs text-slate-500">{a.ip_address || '—'}</td>
                </tr>
              ))}
              {!auditLogs.length && (
                <tr><td colSpan={6} className="td py-10 text-center text-slate-500">No audit entries.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
