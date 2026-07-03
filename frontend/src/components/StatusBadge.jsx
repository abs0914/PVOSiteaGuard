const STYLES = {
  online: 'bg-green-500/15 text-green-400 border-green-500/30',
  offline: 'bg-red-500/15 text-red-400 border-red-500/30',
  error: 'bg-red-500/15 text-red-400 border-red-500/30',
  unknown: 'bg-yellow-500/15 text-yellow-400 border-yellow-500/30',
  active: 'bg-green-500/15 text-green-400 border-green-500/30',
  inactive: 'bg-slate-500/15 text-slate-400 border-slate-500/30',
  disabled: 'bg-slate-500/15 text-slate-400 border-slate-500/30',
  used: 'bg-slate-500/15 text-slate-400 border-slate-500/30',
  expired: 'bg-yellow-500/15 text-yellow-400 border-yellow-500/30',
  revoked: 'bg-red-500/15 text-red-400 border-red-500/30',
};

const DOT = {
  online: 'bg-green-400 animate-pulse',
  offline: 'bg-red-400',
  error: 'bg-red-400',
  unknown: 'bg-yellow-400',
};

export default function StatusBadge({ status }) {
  const style = STYLES[status] || STYLES.unknown;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${style}`}
    >
      {DOT[status] && <span className={`h-1.5 w-1.5 rounded-full ${DOT[status]}`} />}
      {status}
    </span>
  );
}
