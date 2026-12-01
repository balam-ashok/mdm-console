import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { MEP } from '../lib/endpoints.js';
import { MODULES } from '../lib/modules.js';
import { useSession } from '../lib/session.jsx';
import { useSettings } from '../lib/settings.js';
import { extractRows } from '../components/DataView.jsx';
import QuickLookup from '../components/QuickLookup.jsx';
import { Icon, Spinner } from '../components/ui.jsx';

const iso = (d) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');

/** SUCCESS / FAILED / WARNING / RUNNING counts for the last 7 days of CDI runs. */
export function CdiBanner() {
  const { conn } = useSession();
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    if (!conn.orgId) { setState({ loading: false, error: 'No org ID on this session' }); return; }
    let cancel = false;
    const to = new Date(); const from = new Date(Date.now() - 7 * 86400000);
    Promise.all([api(MEP.cdiJobLog(conn.orgId, iso(from), iso(to), 500)), api(MEP.cdiRunning(conn.orgId))]).then(([a, b]) => {
      if (cancel) return;
      if (!a.ok) { setState({ loading: false, error: a.error }); return; }
      const counts = {};
      for (const r of extractRows(a.data)) {
        const s = String(r.status || r.state || 'UNKNOWN').toUpperCase();
        const k = /FAIL|STOPPED/.test(s) ? 'FAILED' : /WARN/.test(s) ? 'WARNING' : /SUSPEND/.test(s) ? 'SUSPENDED' : 'SUCCESS';
        counts[k] = (counts[k] || 0) + 1;
      }
      counts.RUNNING = b.ok ? (b.data?.['@odata.count'] ?? extractRows(b.data).length) : 0;
      setState({ loading: false, counts, total: a.data?.['@odata.count'] });
    });
    return () => { cancel = true; };
  }, [conn.orgId]);

  const pill = (k, tone, icon) => (
    <Link key={k} to={`/jobs?tab=cdi&status=${k}`} className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium ${tone}`}>
      <Icon name={icon} size={16} />{k} <span className="tabular-nums">{state.counts?.[k] ?? 0}</span>
    </Link>
  );
  return (
    <div className="card flex flex-wrap items-center gap-2 p-3">
      <Icon name="monitor_heart" className="text-brand-600" />
      <span className="mr-2 text-sm font-semibold">CDI · last 7 days</span>
      {state.loading ? <Spinner /> : state.error ? <span className="text-xs text-slate-500">Unavailable: {state.error}</span> : <>
        {pill('SUCCESS', 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300', 'check_circle')}
        {pill('FAILED', 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300', 'error')}
        {pill('WARNING', 'bg-amber-50 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300', 'warning')}
        {pill('SUSPENDED', 'bg-orange-50 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300', 'pause_circle')}
        {pill('RUNNING', 'bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300', 'sync')}
      </>}
    </div>
  );
}

export default function Home() {
  const { conn } = useSession();
  const { hiddenModules } = useSettings();
  const mods = MODULES.filter((m) => m.id !== 'home' && !hiddenModules.includes(m.id));
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="space-y-5">
      <div className="rounded-xl bg-gradient-to-br from-brand-900 to-brand-700 p-6 text-white">
        <div className="text-sm text-brand-100/80">{greet}{conn.username ? `, ${conn.username.split('@')[0]}` : ''}</div>
        <h1 className="mt-1 text-2xl font-semibold">{conn.orgName || 'Your IDMC org'}</h1>
        <div className="mt-1 font-mono text-xs text-brand-100/70">{conn.orgId} · {conn.region} · {conn.podHost}</div>
        <div className="mt-4 max-w-2xl rounded-lg bg-white/95 p-1 text-slate-800"><QuickLookup /></div>
      </div>

      <CdiBanner />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {mods.map((m) => (
          <Link key={m.id} to={m.path} className="card group p-4 transition hover:border-brand-400 hover:shadow-sm">
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-brand-50 p-1.5 text-brand-700 group-hover:bg-brand-100 dark:bg-brand-900/40 dark:text-brand-300"><Icon name={m.icon} /></span>
              <span className="font-semibold">{m.label}</span>
              <Icon name="arrow_forward" size={16} className="ml-auto text-slate-300 group-hover:text-brand-600" />
            </div>
            <p className="mt-2 text-sm text-slate-500">{m.desc}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
