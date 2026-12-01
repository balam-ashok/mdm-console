import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useSession } from '../lib/session.jsx';
import { useSettings } from '../lib/settings.js';
import { MODULES, moduleFor } from '../lib/modules.js';
import { Icon, Modal } from './ui.jsx';
import QuickLookup from './QuickLookup.jsx';

function useTheme() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch { /* ignore */ }
  }, [dark]);
  return [dark, setDark];
}

function Brand() {
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2.5">
      <span className="flex h-8 w-8 items-center justify-center rounded-md border-2 border-brand-700 text-brand-700 dark:border-brand-400 dark:text-brand-400">
        <Icon name="terminal" size={18} />
      </span>
      <span className="leading-tight">
        <span className="block text-[15px] font-bold tracking-tight">DATAINFA <span className="text-brand-600 dark:text-brand-400">MDM CONSOLE</span></span>
        <span className="block font-mono text-[9px] uppercase tracking-[0.2em] text-slate-500">Technical view v1.0</span>
      </span>
    </Link>
  );
}

/** Horizontally scrolling module nav with arrow buttons. */
function ModuleNav() {
  const { hiddenModules } = useSettings();
  const ref = useRef(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  const update = () => {
    const el = ref.current;
    if (!el) return;
    setEdges({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
  };
  useEffect(() => {
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [hiddenModules]);
  const scroll = (d) => ref.current?.scrollBy({ left: d * 300, behavior: 'smooth' });
  const mods = MODULES.filter((m) => !hiddenModules.includes(m.id) || m.id === 'settings');

  return (
    <div className="relative flex min-w-0 flex-1 items-center">
      {edges.left && <button onClick={() => scroll(-1)} className="absolute left-0 z-10 bg-gradient-to-r from-white via-white px-1 dark:from-slate-900 dark:via-slate-900" aria-label="Scroll left"><Icon name="chevron_left" /></button>}
      <nav ref={ref} onScroll={update} className="no-scrollbar flex min-w-0 items-center gap-0.5 overflow-x-auto px-1">
        {mods.map((m) => (
          <NavLink key={m.id} to={m.path} end={m.path === '/'}
            className={({ isActive }) => `whitespace-nowrap rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors ${isActive
              ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-white'}`}>
            {m.label}
          </NavLink>
        ))}
      </nav>
      {edges.right && <button onClick={() => scroll(1)} className="absolute right-0 z-10 bg-gradient-to-l from-white via-white px-1 dark:from-slate-900 dark:via-slate-900" aria-label="Scroll right"><Icon name="chevron_right" /></button>}
    </div>
  );
}

const RoundBtn = ({ icon, title, onClick, dot }) => (
  <button onClick={onClick} title={title} className="relative flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">
    <Icon name={icon} />
    {dot && <span className={`absolute right-1.5 top-1.5 h-2 w-2 rounded-full ${dot}`} />}
  </button>
);

export default function Layout({ children }) {
  const { conn, logout, expired } = useSession();
  const [dark, setDark] = useTheme();
  const [about, setAbout] = useState(false);
  const [lookup, setLookup] = useState(false);
  const [notes, setNotes] = useState(false);
  const loc = useLocation();
  const navigate = useNavigate();
  const mod = moduleFor(loc.pathname);
  const sub = loc.pathname.startsWith('/entity/') ? decodeURIComponent(loc.pathname.split('/').slice(3).join(' / ')) : null;

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-16 shrink-0 items-center gap-3 border-b border-slate-200 bg-white px-4 dark:border-slate-800 dark:bg-slate-900">
        <Brand />
        <div className="mx-1 h-8 w-px bg-slate-200 dark:bg-slate-700" />
        <ModuleNav />
        <div className="flex shrink-0 items-center gap-1.5">
          <RoundBtn icon="info" title="About" onClick={() => setAbout(true)} />
          <RoundBtn icon={dark ? 'light_mode' : 'dark_mode'} title="Toggle theme" onClick={() => setDark(!dark)} />
          <div className="relative">
            <RoundBtn icon="notifications" title="Session" onClick={() => setNotes(!notes)} dot={expired ? 'bg-red-500' : undefined} />
            {notes && (
              <div className="card absolute right-0 top-11 z-40 w-72 p-3 text-sm shadow-lg">
                <div className="mb-2 font-semibold">Session</div>
                {expired ? <div className="text-red-600">Session expired (HTTP 401). Sign in again.</div>
                  : <div className="text-emerald-700 dark:text-emerald-400">Connected since {new Date(conn.connectedAt).toLocaleTimeString()}</div>}
                <div className="mt-2 font-mono text-[11px] text-slate-500">{conn.region} · {conn.podHost}</div>
              </div>
            )}
          </div>
          <button onClick={() => setLookup(true)} title="Open a record" className="flex h-9 w-9 items-center justify-center text-slate-600 hover:text-slate-900 dark:text-slate-300"><Icon name="search" /></button>
          <div className="mx-1 h-8 w-px bg-slate-200 dark:bg-slate-700" />
          <div className="hidden max-w-[11rem] text-right leading-tight lg:block">
            <div className="truncate font-mono text-[11px] text-brand-700 dark:text-brand-300">{conn.username || 'session user'}</div>
            <div className="truncate text-[10px] text-slate-500">{conn.orgName || conn.orgId}</div>
          </div>
          <button className="btn-secondary !px-2" title="Sign out" onClick={() => { logout(); navigate('/'); }}><Icon name="logout" /></button>
        </div>
      </header>

      <div className="flex h-10 shrink-0 items-center gap-1.5 border-b border-slate-200 bg-slate-50 px-6 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900/60">
        <Link to="/" className="flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200"><Icon name="home" size={16} />Home</Link>
        {mod.id !== 'home' && <>
          <Icon name="chevron_right" size={16} className="text-slate-300" />
          <Link to={mod.path} className="flex items-center gap-1 font-medium text-slate-700 hover:text-slate-900 dark:text-slate-300"><Icon name={mod.icon} size={16} className="text-brand-600" />{mod.label}</Link>
        </>}
        {sub && <><Icon name="chevron_right" size={16} className="text-slate-300" /><span className="truncate font-mono text-xs">{sub}</span></>}
      </div>

      {expired && (
        <div className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-6 py-2 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
          <Icon name="timer_off" />Your IDMC session appears to have expired (HTTP 401).
          <button className="ml-auto font-semibold underline" onClick={logout}>Sign in again</button>
        </div>
      )}

      <main className="min-w-0 flex-1 overflow-y-auto px-4 py-5 lg:px-6">{children}</main>

      <Modal open={lookup} onClose={() => setLookup(false)} title="Open a record" icon="search">
        <QuickLookup onDone={() => setLookup(false)} />
        <p className="mt-2 text-xs text-slate-500">Enter a business ID, or a 16+ character hex entity ID.</p>
      </Modal>
      <Modal open={about} onClose={() => setAbout(false)} title="DataInfa MDM Console" icon="info">
        <div className="space-y-2 text-sm">
          <p>A technical console for Informatica MDM SaaS (Business 360). Every write shows the exact request first; every response can be inspected raw.</p>
          <p>Your session is held in this tab's memory only. Requests go through a stateless proxy directly to <span className="font-mono">{conn.podHost}</span> ({conn.region}); nothing is stored or logged.</p>
          <p className="text-slate-500">Internal ui-x360 / ui-config endpoints are not public APIs and may change between IDMC releases.</p>
        </div>
      </Modal>
    </div>
  );
}
