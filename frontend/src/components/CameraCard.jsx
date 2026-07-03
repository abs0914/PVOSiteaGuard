// Grid tile for one camera. Feeds lazy-load: video only connects once the
// card is near the viewport AND within the simultaneous-stream budget.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import CameraPlayer from './CameraPlayer';
import StatusBadge from './StatusBadge';

export default function CameraCard({ camera, streamAllowed = true, onVisible }) {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
        if (entry.isIntersecting) onVisible?.(camera.id);
      },
      { rootMargin: '100px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [camera.id, onVisible]);

  const active = inView && streamAllowed && camera.has_rtsp;

  return (
    <div ref={ref} className="card overflow-hidden hover:border-brand-600/50 transition-colors">
      <Link to={`/cameras/${camera.id}/view`} className="block">
        <div className="aspect-video">
          {camera.has_rtsp ? (
            <CameraPlayer cameraId={camera.id} active={active} className="h-full w-full" />
          ) : (
            <div className="flex h-full items-center justify-center bg-ink-950 text-sm text-slate-500">
              No stream configured
            </div>
          )}
        </div>
      </Link>
      <div className="flex items-center justify-between px-3 py-2.5">
        <div className="min-w-0">
          <Link
            to={`/cameras/${camera.id}/view`}
            className="block truncate text-sm font-medium text-slate-200 hover:text-brand-400"
          >
            {camera.camera_name}
          </Link>
          <p className="truncate text-xs text-slate-500">{camera.site_name}</p>
        </div>
        <StatusBadge status={camera.stream_status} />
      </div>
    </div>
  );
}
