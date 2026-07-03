// PTZ pad: press-and-hold sends the move command, release sends stop.
import { useState } from 'react';
import { api } from '../api/client';

const BTN = 'flex h-10 w-10 items-center justify-center rounded-lg bg-ink-800 border border-ink-600 text-slate-300 hover:bg-ink-700 active:bg-brand-600 select-none';

export default function PTZControls({ cameraId, disabled = false }) {
  const [error, setError] = useState('');

  async function send(action) {
    if (disabled) return;
    setError('');
    try {
      await api(`/api/cameras/${cameraId}/ptz`, { method: 'POST', body: { action } });
    } catch (err) {
      setError(err.message);
    }
  }

  const hold = (action) => ({
    onPointerDown: () => send(action),
    onPointerUp: () => send('stop'),
    onPointerLeave: () => send('stop'),
  });

  return (
    <div className={`card p-4 ${disabled ? 'opacity-50 pointer-events-none' : ''}`}>
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
        PTZ Control
      </h3>
      <div className="flex items-center gap-6">
        <div className="grid grid-cols-3 gap-1.5">
          <div />
          <button className={BTN} {...hold('up')} aria-label="Pan up">▲</button>
          <div />
          <button className={BTN} {...hold('left')} aria-label="Pan left">◀</button>
          <button className={BTN} onClick={() => send('home')} aria-label="Home" title="Home position">⌂</button>
          <button className={BTN} {...hold('right')} aria-label="Pan right">▶</button>
          <div />
          <button className={BTN} {...hold('down')} aria-label="Pan down">▼</button>
          <div />
        </div>
        <div className="flex flex-col gap-1.5">
          <button className={BTN} {...hold('zoom_in')} aria-label="Zoom in">+</button>
          <button className={BTN} {...hold('zoom_out')} aria-label="Zoom out">−</button>
        </div>
      </div>
      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
      <p className="mt-2 text-[11px] text-slate-500">Hold a direction to move, release to stop.</p>
    </div>
  );
}
