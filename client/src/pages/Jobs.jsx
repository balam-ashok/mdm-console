import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api.js';
import { EP } from '../lib/endpoints.js';
import { fmtDate } from '../lib/mdm.js';
import { download, toCsv } from '../lib/json.js';
import { Icon, PageHeader, Spinner, ErrorBox, Empty, JsonView, Tabs } from '../components/ui.jsx';

const STATE_TONE = {
  COMPLETED: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300',
  SUCCESS: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300',
  RUNNING: 'bg-sky-100 text-sky-700 dark:bg-sky-900/50 dark:text-sky-300',
  QUEUED: 'bg-slate-200 text-slate-700',
  FAILED: 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300',
  ERROR: 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300',
  WARNING: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300',
  COMPLETED_WITH_ERRORS: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300',
  SUSPENDED: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300',
  CANCELLED: 'bg-slate-200 text-slate-600',
};
const RANGES = [{ id: 1, label: 'Last 24 hours' }, { id: 3, label: 'Last 3 days' }, { id: 7, label: 'Last 7 days' }, { id: 30, label: 'Last 30 days' }];

const jobName = (j) => j.jobScheduleName || j.name || j._meta?.name || j.jobName || j.jobDefinitionName || j.id || '(unnamed)';
const jobState = (j) => String(j._meta?.state || j.state || j.status || 'UNKNOWN').toUpperCase();
const started = (j) => j._meta?.startedAt || j.startedAt || j.startTime;
const completed = (j) => j._meta?.completedAt || j.completedAt || j.endTime;

function duration(a, b) {
  if (!a) return '—';
  const ms = (b ? new Date(b) : new Date()) - new Date(a);
  if (isNaN(ms) || ms < 0) return '—';
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
}

export default function Jobs() {
  const [tab, setTab] = useState('instances');
  return (
    <div>
      <PageHeader icon="schedule" title="Jobs" subtitle="MDM job instances and schedules for this org." />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'instances', label: 'Job Instances', icon: 'play_circle' }, { id: 'schedules', label: 'Job Schedules', icon: 'event_repeat' }]} />
      <div className="mt-4">{tab === 'instances' ? <Instances /> : <Schedules />}</div>
    </div>
  );
}

function Instances() {
  const [days, setDays] = useState(1);
  const [stateFilter, setStateFilter] = useState('ALL');
  const [q, setQ] = useState('');
  const [res, setRes] = useState(null);
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(null);
  const PER_PAGE = 100;

  const load = useCallback(async (pageNum = 0, append = false) => {
    setBusy(true);
    const from = Date.now() - days * 86400000;
    const body = { _page: { pageNum, recordsPerPage: PER_PAGE }, _filter: { _and: [{ '_meta.startedAt': { _gte: from } }] } };
    const r = await api(EP.jobInstancesFilter, { method: 'POST', body });
    setRes(r);
    if (r.ok) {
      const list = r.data?.jobInstances || r.data?.hits || r.data?.results || r.data?.item || (Array.isArray(r.data) ? r.data : []);
      setRows((x) => (append ? [...x, ...list] : list));
      setPage(pageNum);
    }
    setBusy(false);
  }, [days]);

  useEffect(() => { load(0); }, [load]);

  const counts = useMemo(() => rows.reduce((acc, j) => { const s = jobState(j); acc[s] = (acc[s] || 0) + 1; return acc; }, {}), [rows]);
  const shown = rows.filter((j) => (stateFilter === 'ALL' || jobState(j) === stateFilter) && (!q || jobName(j).toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => new Date(started(b) || 0) - new Date(started(a) || 0));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <button onClick={() => setStateFilter('ALL')} className={`card px-3 py-2 text-left ${stateFilter === 'ALL' ? 'ring-2 ring-brand-500/50' : ''}`}>
          <div className="text-xs text-slate-500">All</div><div className="text-lg font-semibold">{rows.length}</div>
        </button>
        {Object.entries(counts).sort().map(([s, n]) => (
          <button key={s} onClick={() => setStateFilter(s)} className={`card px-3 py-2 text-left ${stateFilter === s ? 'ring-2 ring-brand-500/50' : ''}`}>
            <div><span className={`chip ${STATE_TONE[s] || 'bg-slate-100 text-slate-600'}`}>{s}</span></div><div className="text-lg font-semibold">{n}</div>
          </button>
        ))}
      </div>

      <div className="card">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3 dark:border-slate-800">
          <select className="input !w-44" value={days} onChange={(e) => setDays(Number(e.target.value))}>{RANGES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select>
          <input className="input !w-64" placeholder="Filter by job name…" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="btn-secondary" onClick={() => load(0)} disabled={busy}>{busy ? <Spinner /> : <Icon name="refresh" />}Refresh</button>
          <button className="btn-secondary ml-auto text-xs" disabled={!shown.length} onClick={() => download('job-instances.csv', toCsv(shown), 'text/csv')}><Icon name="download" size={16} />CSV</button>
        </div>
        {res && !res.ok && <div className="p-3"><ErrorBox>{res.error}</ErrorBox></div>}
        {busy && !rows.length ? <div className="flex justify-center p-10"><Spinner /></div>
          : shown.length === 0 ? <Empty icon="event_busy" title="No job instances in this window" />
          : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead><tr><th className="th">Job</th><th className="th">State</th><th className="th">Started</th><th className="th">Completed</th><th className="th">Duration</th><th className="th">Run by</th></tr></thead>
                <tbody>
                  {shown.map((j, i) => {
                    const key = j.id || j._meta?.id || i;
                    const s = jobState(j);
                    return [
                      <tr key={key} className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40" onClick={() => setOpen(open === key ? null : key)}>
                        <td className="td"><div className="font-medium">{jobName(j)}</div><div className="text-xs text-slate-500">{j.jobDefinitionName || j.jobType || ''}</div></td>
                        <td className="td"><span className={`chip ${STATE_TONE[s] || 'bg-slate-100 text-slate-600'}`}>{s}</span></td>
                        <td className="td whitespace-nowrap text-sm text-slate-500">{fmtDate(started(j))}</td>
                        <td className="td whitespace-nowrap text-sm text-slate-500">{fmtDate(completed(j))}</td>
                        <td className="td font-mono text-xs">{duration(started(j), completed(j))}</td>
                        <td className="td text-sm text-slate-500">{j._meta?.createdBy || j.createdBy || j.startedBy || '—'}</td>
                      </tr>,
                      open === key && <tr key={`${key}-x`}><td colSpan={6} className="bg-slate-50 p-3 dark:bg-slate-900/50"><JsonView value={j} maxHeight="22rem" /></td></tr>,
                    ];
                  })}
                </tbody>
              </table>
            </div>
          )}
        {rows.length >= (page + 1) * PER_PAGE && (
          <div className="border-t border-slate-200 p-3 text-center dark:border-slate-800">
            <button className="btn-secondary" onClick={() => load(page + 1, true)} disabled={busy}>Load more</button>
          </div>
        )}
      </div>
    </div>
  );
}

function Schedules() {
  const [res, setRes] = useState(null);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);
  const load = useCallback(async () => { setRes(null); setRes(await api(EP.jobSchedules)); }, []);
  useEffect(() => { load(); }, [load]);
  if (!res) return <div className="card flex justify-center p-10"><Spinner /></div>;
  if (!res.ok) return <ErrorBox>{res.error}</ErrorBox>;
  const list = res.data?.jobSchedules || res.data?.item || res.data?.results || (Array.isArray(res.data) ? res.data : []);
  const shown = list.filter((s) => !q || jobName(s).toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="card">
      <div className="flex items-center gap-2 border-b border-slate-200 p-3 dark:border-slate-800">
        <input className="input !w-64" placeholder="Filter schedules…" value={q} onChange={(e) => setQ(e.target.value)} />
        <span className="text-xs text-slate-500">{shown.length} schedules</span>
        <button className="btn-secondary ml-auto" onClick={load}><Icon name="refresh" />Refresh</button>
      </div>
      {shown.length === 0 ? <Empty icon="event_repeat" title="No job schedules" /> : (
        <table className="w-full">
          <thead><tr><th className="th">Schedule</th><th className="th">Job definition</th><th className="th">Frequency</th><th className="th">Status</th><th className="th">Next run</th></tr></thead>
          <tbody>
            {shown.map((s, i) => {
              const key = s.id || i;
              const enabled = s.enabled ?? (s.status ? String(s.status).toUpperCase() === 'ENABLED' : !!s.active);
              return [
                <tr key={key} className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40" onClick={() => setOpen(open === key ? null : key)}>
                  <td className="td font-medium">{jobName(s)}</td>
                  <td className="td text-sm text-slate-500">{s.jobDefinitionName || s.jobDefinition?.name || '—'}</td>
                  <td className="td font-mono text-xs">{s.cronExpression || s.frequency || s.schedule?.frequency || s.interval || '—'}</td>
                  <td className="td"><span className={`chip ${enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>{enabled ? 'ENABLED' : s.status || 'DISABLED'}</span></td>
                  <td className="td text-sm text-slate-500">{fmtDate(s.nextRunTime || s.nextRun)}</td>
                </tr>,
                open === key && <tr key={`${key}-x`}><td colSpan={5} className="bg-slate-50 p-3 dark:bg-slate-900/50"><JsonView value={s} maxHeight="20rem" /></td></tr>,
              ];
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
