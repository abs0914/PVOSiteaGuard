const SEVERITY_COLOR = {
  info: 'bg-sky-400',
  warning: 'bg-yellow-400',
  error: 'bg-red-400',
  critical: 'bg-red-500',
};

export default function EventTimeline({ events, emptyText = 'No events recorded.' }) {
  if (!events.length) {
    return <p className="py-8 text-center text-sm text-slate-500">{emptyText}</p>;
  }
  return (
    <ol className="relative ml-2 border-l border-ink-700">
      {events.map((e) => (
        <li key={e.id} className="relative mb-4 ml-5">
          <span
            className={`absolute -left-[27px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-ink-900 ${
              SEVERITY_COLOR[e.severity] || SEVERITY_COLOR.info
            }`}
          />
          <div className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-sm font-medium text-slate-200">
              {e.event_type.replaceAll('_', ' ')}
            </span>
            {e.camera_name && (
              <span className="text-xs text-brand-400">{e.camera_name}</span>
            )}
            <time className="ml-auto font-mono text-[11px] text-slate-500">
              {e.created_at}
            </time>
          </div>
          {e.event_message && (
            <p className="mt-0.5 text-xs text-slate-400">{e.event_message}</p>
          )}
        </li>
      ))}
    </ol>
  );
}
