// Live wall. Streams are lazy-loaded per card and capped at MAX_ACTIVE
// simultaneous connections to protect bandwidth.
import { useEffect, useMemo, useState, useCallback } from 'react';
import { api } from '../api/client';
import CameraCard from '../components/CameraCard';
import SiteSelector from '../components/SiteSelector';

const MAX_ACTIVE = 6;

export default function CameraGrid() {
  const [cameras, setCameras] = useState([]);
  const [sites, setSites] = useState([]);
  const [siteFilter, setSiteFilter] = useState(null);
  const [visibleIds, setVisibleIds] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api('/api/cameras'), api('/api/sites')])
      .then(([c, s]) => {
        setCameras(c.cameras);
        setSites(s.sites);
      })
      .catch((err) => setError(err.message));
  }, []);

  const filtered = useMemo(
    () => (siteFilter ? cameras.filter((c) => c.site_id === siteFilter) : cameras),
    [cameras, siteFilter]
  );

  // Track most-recently-visible cameras; only the first MAX_ACTIVE stream.
  const onVisible = useCallback((id) => {
    setVisibleIds((prev) => [id, ...prev.filter((x) => x !== id)]);
  }, []);
  const activeSet = useMemo(() => new Set(visibleIds.slice(0, MAX_ACTIVE)), [visibleIds]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Camera Grid</h1>
          <p className="text-sm text-slate-500">
            {filtered.length} cameras · max {MAX_ACTIVE} live streams at once
          </p>
        </div>
        <SiteSelector sites={sites} value={siteFilter} onChange={setSiteFilter} />
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {filtered.map((cam) => (
          <CameraCard
            key={cam.id}
            camera={cam}
            streamAllowed={activeSet.has(cam.id)}
            onVisible={onVisible}
          />
        ))}
      </div>

      {!filtered.length && !error && (
        <p className="py-16 text-center text-sm text-slate-500">
          No cameras available for this selection.
        </p>
      )}
    </div>
  );
}
