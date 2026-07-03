// Single camera: full player, audio toggle, PTZ (if permitted), event feed.
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client';
import CameraPlayer from '../components/CameraPlayer';
import PTZControls from '../components/PTZControls';
import AudioToggle from '../components/AudioToggle';
import StatusBadge from '../components/StatusBadge';
import EventTimeline from '../components/EventTimeline';

export default function CameraView() {
  const { id } = useParams();
  const [camera, setCamera] = useState(null);
  const [events, setEvents] = useState([]);
  const [audioOn, setAudioOn] = useState(false);
  const [error, setError] = useState('');
  const playerBoxRef = useRef(null);

  useEffect(() => {
    api(`/api/cameras/${id}`)
      .then((data) => setCamera(data.camera))
      .catch((err) => setError(err.message));
    api(`/api/cameras/${id}/events?limit=30`)
      .then((data) => setEvents(data.events))
      .catch(() => {});
  }, [id]);

  function goFullscreen() {
    playerBoxRef.current?.requestFullscreen?.();
  }

  if (error) {
    return (
      <div className="py-16 text-center">
        <p className="text-sm text-red-400">{error}</p>
        <Link to="/grid" className="btn-secondary mt-4">← Back to grid</Link>
      </div>
    );
  }
  if (!camera) {
    return (
      <div className="flex justify-center py-16">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
      </div>
    );
  }

  const access = camera.access || {};
  const audioAllowed = Boolean(access.can_listen_audio && camera.audio_supported);
  const ptzAllowed = Boolean(access.can_control_ptz && camera.ptz_supported);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/grid" className="text-slate-500 hover:text-slate-300">←</Link>
          <div>
            <h1 className="text-xl font-bold text-white">{camera.camera_name}</h1>
            <p className="text-sm text-slate-500">
              {camera.camera_model || 'Unknown model'}
              {camera.site_name ? ` · ${camera.site_name}` : ''}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={camera.stream_status} />
          <AudioToggle
            enabled={audioOn}
            allowed={audioAllowed}
            onToggle={() => setAudioOn((v) => !v)}
          />
          <button onClick={goFullscreen} className="btn-secondary text-xs">⛶ Fullscreen</button>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <div ref={playerBoxRef} className="card overflow-hidden">
            <div className="aspect-video">
              <CameraPlayer
                cameraId={camera.id}
                active={camera.has_rtsp}
                muted={!audioOn}
                className="h-full w-full"
              />
            </div>
          </div>
        </div>

        <div className="space-y-4">
          {ptzAllowed && <PTZControls cameraId={camera.id} />}
          <div className="card p-4">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Camera events
            </h3>
            <div className="max-h-96 overflow-y-auto pr-1">
              <EventTimeline events={events} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
