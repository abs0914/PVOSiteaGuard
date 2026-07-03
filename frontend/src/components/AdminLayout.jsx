// App shell: dark sidebar with role-filtered navigation + top bar.
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import UserRoleBadge from './UserRoleBadge';

const NAV = [
  { to: '/', label: 'Dashboard', icon: '▦', roles: ['admin', 'monitor', 'client', 'technician'] },
  { to: '/grid', label: 'Camera Grid', icon: '◫', roles: ['admin', 'monitor', 'client'] },
  { to: '/sites', label: 'Sites', icon: '⚑', roles: ['admin'] },
  { to: '/cameras', label: 'Cameras', icon: '⌖', roles: ['admin'] },
  { to: '/users', label: 'Users', icon: '👥', roles: ['admin'] },
  { to: '/events', label: 'Event Logs', icon: '≡', roles: ['admin', 'monitor'] },
  { to: '/technician', label: 'Technician Setup', icon: '🛠', roles: ['admin', 'technician'] },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  const links = NAV.filter((n) => n.roles.includes(user.role));

  return (
    <div className="flex min-h-screen">
      <aside className="fixed inset-y-0 left-0 flex w-60 flex-col border-r border-ink-700 bg-ink-900">
        <div className="flex items-center gap-2.5 border-b border-ink-700 px-5 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 font-bold text-white">
            SG
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-white">PVO SiteGuard</h1>
            <p className="text-[10px] uppercase tracking-widest text-slate-500">
              PhilVirtualOffice
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto p-3">
          {links.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                  isActive
                    ? 'bg-brand-600/15 text-brand-400 font-medium'
                    : 'text-slate-400 hover:bg-ink-800 hover:text-slate-200'
                }`
              }
            >
              <span className="w-4 text-center">{n.icon}</span>
              {n.label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-ink-700 p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-200">{user.name}</p>
              <p className="truncate text-xs text-slate-500">{user.email}</p>
            </div>
            <UserRoleBadge role={user.role} />
          </div>
          <button onClick={handleLogout} className="btn-secondary w-full text-xs">
            Sign out
          </button>
        </div>
      </aside>

      <main className="ml-60 flex-1 p-6">
        <Outlet />
      </main>
    </div>
  );
}
