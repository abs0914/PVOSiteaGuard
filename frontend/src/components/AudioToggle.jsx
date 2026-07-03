export default function AudioToggle({ enabled, allowed, onToggle }) {
  if (!allowed) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-slate-500" title="Audio not permitted for your account">
        🔇 Audio unavailable
      </span>
    );
  }
  return (
    <button
      onClick={onToggle}
      className={`btn-secondary text-xs ${enabled ? 'ring-1 ring-brand-500 text-brand-400' : ''}`}
      aria-pressed={enabled}
    >
      {enabled ? '🔊 Audio on' : '🔇 Audio off'}
    </button>
  );
}
