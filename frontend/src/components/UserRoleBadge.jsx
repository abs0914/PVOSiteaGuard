const ROLE_STYLES = {
  admin: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  monitor: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  client: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  technician: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
};

export default function UserRoleBadge({ role }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${
        ROLE_STYLES[role] || ROLE_STYLES.client
      }`}
    >
      {role}
    </span>
  );
}
