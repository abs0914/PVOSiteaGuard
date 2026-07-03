export default function SiteSelector({ sites, value, onChange, allowAll = true }) {
  return (
    <select
      className="input w-auto min-w-[180px]"
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
    >
      {allowAll && <option value="">All sites</option>}
      {sites.map((s) => (
        <option key={s.id} value={s.id}>
          {s.site_name}
        </option>
      ))}
    </select>
  );
}
