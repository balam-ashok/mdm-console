import { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api.js';
import { MEP } from '../lib/endpoints.js';
import { download } from '../lib/json.js';
import { useSession } from '../lib/session.jsx';
import ModulePage from '../components/ModulePage.jsx';
import DataView, { extractRows } from '../components/DataView.jsx';
import { Icon, Spinner, ErrorBox, Empty } from '../components/ui.jsx';

const TABS = [
  { id: 'schedules', label: 'Schedules', icon: 'schedule' },
  { id: 'taskflows', label: 'Taskflow Schedules', icon: 'alt_route' },
  { id: 'connections', label: 'Connections', icon: 'cable' },
  { id: 'export', label: 'Data Model Export', icon: 'archive' },
];

const DAY = 86400000;
const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

/** Project a schedule's run times inside [from, to]. Approximate: uses interval/frequency/start time. */
export function projectRuns(s, from, to) {
  const out = [];
  const interval = String(s.interval || s.scheduleType || '').toLowerCase();
  const freq = Number(s.frequency || 1) || 1;
  const start = s.startTime ? new Date(s.startTime) : null;
  if (s.nextRunTime) out.push(new Date(s.nextRunTime).getTime());
  if (!start || isNaN(start)) return out.filter((t) => t >= from && t <= to);
  const enabledDay = (d) => {
    const flags = WEEKDAYS.map((w) => s[w] ?? s[`${w}day`]);
    return flags.every((f) => f === undefined) || !!flags[d.getDay()];
  };
  const tod = (d, ref) => { const x = new Date(d); x.setHours(ref.getHours(), ref.getMinutes(), 0, 0); return x.getTime(); };
  const step = interval.startsWith('minut') ? freq * 60000 : interval.startsWith('hour') ? freq * 3600000 : null;
  if (step) {
    let t = Math.max(start.getTime(), from - ((from - start.getTime()) % step));
    for (; t <= to && out.length < 400; t += step) if (t >= from && enabledDay(new Date(t))) out.push(t);
  } else if (/daily|week|month/.test(interval)) {
    for (let d = new Date(from - DAY); d.getTime() <= to + DAY; d = new Date(d.getTime() + DAY)) {
      if (interval.startsWith('month') && d.getDate() !== start.getDate()) continue;
      if (!enabledDay(d)) continue;
      const t = tod(d, start);
      if (t >= from && t <= to) out.push(t);
    }
  } else if (start.getTime() >= from && start.getTime() <= to) out.push(start.getTime());
  return [...new Set(out)].sort((a, b) => a - b);
}

function Timeline({ schedules, tz }) {
  const now = Date.now();
  const from = now - 12 * 3600000;
  const to = now + 12 * 3600000;
  const pct = (t) => ((t - from) / (to - from)) * 100;
  const ticks = Array.from({ length: 9 }, (_, i) => from + (i * (to - from)) / 8);
  const fmt = (t) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', timeZone: tz });
  return (
    <div className="card p-4">
      <div className="mb-2 grid grid-cols-[260px_1fr] gap-4 text-[10px] text-slate-500">
        <span>Schedule (projected runs, −12h … +12h, {tz})</span>
        <div className="relative h-4">{ticks.map((t) => <span key={t} className="absolute -translate-x-1/2" style={{ left: `${pct(t)}%` }}>{fmt(t)}</span>)}</div>
      </div>
      <div className="space-y-2">
        {schedules.map((s) => {
          const runs = projectRuns(s, from, to);
          const prev = runs.filter((t) => t <= now).pop();
          const next = runs.find((t) => t > now);
          const off = String(s.status || '').toLowerCase() !== 'enabled' && s.status !== undefined;
          return (
            <div key={s.id || s.name} className={`grid grid-cols-[260px_1fr] items-center gap-4 ${off ? 'opacity-50' : ''}`}>
              <div className="min-w-0">
                <div className="truncate font-mono text-xs font-semibold">{s.name}</div>
                <div className="truncate text-[10px] text-slate-500">{s.interval || '—'}{s.frequency ? ` · every ${s.frequency}` : ''} · {s.status || ''} {next ? `· next ${fmt(next)}` : ''}</div>
              </div>
              <div className="relative h-10 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-900/50">
                {ticks.map((t) => <div key={t} className="absolute inset-y-0 w-px bg-slate-200 dark:bg-slate-700" style={{ left: `${pct(t)}%` }} />)}
                <div className="absolute inset-y-0 w-0.5 bg-rose-500/80" style={{ left: '50%' }} title="now" />
                {prev && next && <div className="absolute inset-y-3 rounded bg-brand-200/60 dark:bg-brand-800/40" style={{ left: `${pct(prev)}%`, width: `${pct(next) - pct(prev)}%` }} />}
                {runs.map((t) => (
                  <div key={t} title={new Date(t).toLocaleString([], { timeZone: tz })}
                    className={`absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white dark:border-slate-900 ${t <= now ? 'bg-slate-400' : 'bg-brand-600'}`}
                    style={{ left: `${pct(t)}%` }} />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Schedules() {
  const { conn } = useSession();
  const [res, setRes] = useState(null);
  const [view, setView] = useState('timeline');
  const [q, setQ] = useState('');
  const [tz, setTz] = useState(Intl.DateTimeFormat().resolvedOptions().timeZone);
  const load = () => { setRes(null); api(MEP.orgSchedules(conn.orgId, 200)).then(setRes); };
  useEffect(load, [conn.orgId]); // eslint-disable-line react-hooks/exhaustive-deps
  const all = res?.ok ? (res.data?.value || res.data?.schedules || extractRows(res.data)) : [];
  const shown = all.filter((s) => !q || JSON.stringify(s).toLowerCase().includes(q.toLowerCase()));
  const zones = useMemo(() => { try { return Intl.supportedValuesOf('timeZone'); } catch { return [tz, 'UTC']; } }, [tz]);

  if (!conn.orgId) return <ErrorBox>This session has no org ID, so org schedules can't be listed.</ErrorBox>;
  return (
    <div className="space-y-3">
      <div className="card flex flex-wrap items-center gap-2 p-3">
        <Icon name="schedule" className="text-brand-600" /><span className="font-semibold">Org Schedules</span>
        <span className="text-xs text-slate-500">{shown.length} of {res?.data?.['@odata.count'] ?? all.length} loaded</span>
        <div className="flex overflow-hidden rounded-md border border-slate-300 text-sm dark:border-slate-700">
          {[['timeline', 'view_timeline', 'Timeline'], ['table', 'table_rows', 'Table']].map(([id, icon, label]) => (
            <button key={id} onClick={() => setView(id)} className={`flex items-center gap-1 px-3 py-1.5 ${view === id ? 'bg-brand-700 text-white' : 'bg-white dark:bg-slate-900'}`}><Icon name={icon} size={16} />{label}</button>
          ))}
        </div>
        <input className="input !w-64" placeholder="Search — name, status, timezone…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input !w-48" value={tz} onChange={(e) => setTz(e.target.value)}>{zones.map((z) => <option key={z}>{z}</option>)}</select>
        <button className="btn-secondary" onClick={load}><Icon name="refresh" />Refresh</button>
        <button className="btn-secondary text-xs" disabled={!all.length} onClick={() => download('org-schedules.json', JSON.stringify(all, null, 2))}><Icon name="download" size={16} />JSON</button>
      </div>
      {!res ? <div className="card flex justify-center p-10"><Spinner /></div> : !res.ok ? <ErrorBox>{res.error}</ErrorBox>
        : shown.length === 0 ? <div className="card"><Empty icon="schedule" title="No schedules" /></div>
        : view === 'timeline' ? <Timeline schedules={shown} tz={tz} />
        : <DataView title="Schedules" rowsOverride={shown} exportName="org-schedules"
          columns={[{ key: 'name', label: 'Name' }, { key: 'status', label: 'Status' }, { key: 'interval', label: 'Interval' }, { key: 'frequency', label: 'Every' },
            { key: 'startTime', label: 'Start' }, { key: 'endTime', label: 'End' }, { key: 'timezone', label: 'Time zone' }, { key: 'updatedBy', label: 'Updated by' }]} />}
    </div>
  );
}

export default function Admin() {
  const { conn } = useSession();
  return (
    <ModulePage icon="manage_accounts" title="Administration" subtitle="Org monitoring" tabs={TABS}>
      {(tab) => (tab === 'schedules' ? <Schedules />
        : tab === 'taskflows' ? <DataView title="Taskflow / job schedules" path={MEP.schedulerJobs(conn.orgId, 200)} exportName="taskflow-schedules"
          columns={[{ key: 'name', label: 'Name' }, { key: 'externalId', label: 'Asset' }, { key: 'scheduleName', label: 'Schedule' }, { key: 'status', label: 'Status' }, { key: 'nextRunTime', label: 'Next run' }, { key: 'lastRunTime', label: 'Last run' }]} />
        : tab === 'connections' ? <DataView title="Connections" path={MEP.connections()} exportName="connections" />
        : (
          <div className="space-y-3">
            <DataView title="Current model version" path={MEP.currentModelVersion} exportName="model-version" />
            <DataView title="Tenant data model (export)" path={MEP.tenantModel} exportName="tenant-model" />
          </div>
        ))}
    </ModulePage>
  );
}
