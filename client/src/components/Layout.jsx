import { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useSession } from '../lib/session.jsx';
import { Icon } from './ui.jsx';
import Logo from './Logo.jsx';
import QuickLookup from './QuickLookup.jsx';

const NAV = [
  { to: '/', icon: 'monitor_heart', label: 'Live Monitor', end: true },
  { to: '/search', icon: 'travel_explore', label: 'Entity Search' },
  { to: '/pending', icon: 'pending_actions', label: 'Pending Data' },
  { to: '/jobs', icon: 'schedule', label: 'Jobs' },
  { to: '/api-explorer', icon: 'api', label: 'API Explorer' },
];

function useTheme() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch { /* ignore */ }
  }, [dark]);
  return [dark, setDark];
}

export default function Layout({ children }) {
  const { conn, logout, expired } = useSession();
  const [dark, setDark] = useTheme();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  return (
    <div className="flex h-full">
      <aside className={`fixed inset-y-0 left-0 z-40 w-60 shrink-0 border-r border-slate-200 bg-white transition-transform dark:border-slate-800 dark:bg-slate-900 lg:static lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex h-14 items-center border-b border-slate-200 px-4 dark:border-slate-800"><Logo /></div>
        <nav className="space-y-0.5 p-3">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} onClick={() => setOpen(false)}
              className={({ isActive }) => `flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium ${isActive
                ? 'bg-brand-50 text-brand-800 dark:bg-brand-900/40 dark:text-brand-200'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'}`}>
              <Icon name={n.icon} />{n.label}
            </NavLink>
          ))}
        </nav>
        <div className="absolute inset-x-0 bottom-0 border-t border-slate-200 p-3 text-xs dark:border-slate-800">
          <div className="truncate font-medium">{conn.username || 'Session user'}</div>
          <div className="truncate text-slate-500">{conn.orgName || conn.orgId || 'IDMC org'}</div>
          <div className="mt-1 truncate font-mono text-[10px] text-slate-400">{conn.region} · {conn.podHost}</div>
        </div>
      </aside>
      {open && <div className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden" onClick={() => setOpen(false)} />}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b border-slate-200 bg-white px-4 dark:border-slate-800 dark:bg-slate-900">
          <button className="rounded p-1 lg:hidden" onClick={() => setOpen(true)} aria-label="Menu"><Icon name="menu" /></button>
          <QuickLookup />
          <div className="ml-auto flex items-center gap-1">
            <span className="hidden items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Connected · {conn.region}
            </span>
            <button className="rounded-md p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" onClick={() => setDark(!dark)} title="Toggle theme">
              <Icon name={dark ? 'light_mode' : 'dark_mode'} />
            </button>
            <button className="btn-secondary" onClick={() => { logout(); navigate('/'); }}><Icon name="logout" />Sign out</button>
          </div>
        </header>
        {expired && (
          <div className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
            <Icon name="timer_off" />Your IDMC session appears to have expired (HTTP 401).
            <button className="ml-auto font-semibold underline" onClick={logout}>Sign in again</button>
          </div>
        )}
        <main className="min-w-0 flex-1 overflow-y-auto p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
