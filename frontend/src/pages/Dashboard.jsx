import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';
import EventTimeline from '../components/EventTimeline';

function StatTile({ label, value, accent = 'text-white' }) {
  return (
    <div className="card p-5">
      <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{label}</p>
      <p className={`mt-1 text-3xl font-bold tabular-nums ${accent}`}>{value}</p>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [cameras, setCameras] = useState([]);
  const [sites, setSites] = useState([]);
  const [events, setEvents] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      api('/api/cameras'),
      api('/api/sites'),
      api('/api/events?limit=15').catch(() => ({ events: [] })),
    ])
      .then(([c, s, e]) => {
        setCameras(c.cameras);
        setSites(s.sites);
        setEvents(e.events);
      })
      .catch((err) => setError(err.message));
  }, []);

  const online = cameras.filter((c) => c.stream_status === 'online').length;
  const offline = cameras.filter((c) => ['offline', 'error'].includes(c.stream_status)).length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white">Security Operations Dashboard</h1>
          <p className="text-sm text-slate-500">Welcome back, {user.name}</p>
        </div>
        <Link to="/grid" className="btn-primary">Open camera grid →</Link>
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Total cameras" value={cameras.length} />
        <StatTile label="Online" value={online} accent="text-green-400" />
        <StatTile label="Offline / error" value={offline} accent={offline ? 'text-red-400' : 'text-white'} />
        <StatTile label="Sites" value={sites.length} accent="text-brand-400" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-400">
            Camera status
          </h2>
          <ul className="divide-y divide-ink-800">
            {cameras.slice(0, 8).map((c) => (
              <li key={c.id} className="flex items-center justify-between py-2.5">
                <Link
                  to={`/cameras/${c.id}/view`}
                  className="min-w-0 truncate text-sm text-slate-200 hover:text-brand-400"
                >
                  {c.camera_name}
                  <span className="ml-2 text-xs text-slate-500">{c.site_name}</span>
                </Link>
                <StatusBadge status={c.stream_status} />
              </li>
            ))}
            {!cameras.length && (
              <li className="py-6 text-center text-sm text-slate-500">
                No cameras assigned to your account yet.
              </li>
            )}
          </ul>
        </div>

        <div className="card p-5">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-400">
            Recent events
          </h2>
          <EventTimeline events={events} />
        </div>
      </div>
    </div>
  );
}
