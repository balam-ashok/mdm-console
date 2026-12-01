import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { EP } from '../lib/endpoints.js';
import { searchBody, searchRecords, searchHits, recordIds, recordLabel, timeAgo, fmtDate } from '../lib/mdm.js';
import { useSession } from '../lib/session.jsx';
import { Icon, PageHeader, Spinner, Empty, ErrorBox } from '../components/ui.jsx';

const INTERVALS = [10, 20, 30, 60];
const OP_TONE = {
  INSERT: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300',
  UPDATE: 'bg-sky-100 text-sky-700 dark:bg-sky-900/50 dark:text-sky-300',
  DELETE: 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300',
};

function opFor(ids) {
  if (String(ids.state).toUpperCase() === 'DELETED') return 'DELETE';
  if (ids.created && ids.lastUpdate && Math.abs(new Date(ids.created) - new Date(ids.lastUpdate)) < 2000) return 'INSERT';
  return 'UPDATE';
}

const today = () => new Date().toISOString().slice(0, 10);

export default function Monitor() {
  const { domains, domainLabel } = useSession();
  const navigate = useNavigate();
  const [selected, setSelected] = useState(() => domains.slice(0, 4).map((d) => d.id));
  const [interval, setIntervalSec] = useState(20);
  const [running, setRunning] = useState(true);
  const [feed, setFeed] = useState([]);
  const [counts, setCounts] = useState({});
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [lastPoll, setLastPoll] = useState(null);
  const [userFilter, setUserFilter] = useState('');
  const [exclude, setExclude] = useState(() => {
    try { return localStorage.getItem('monitor.exclude') || ''; } catch { return ''; }
  });
  const [opFilter, setOpFilter] = useState('ALL');
  const seen = useRef(new Set());

  // keep selection valid once real domains load
  useEffect(() => {
    setSelected((s) => {
      const valid = s.filter((id) => domains.some((d) => d.id === id));
      return valid.length ? valid : domains.slice(0, 4).map((d) => d.id);
    });
  }, [domains]);

  useEffect(() => { try { localStorage.setItem('monitor.exclude', exclude); } catch { /* ignore */ } }, [exclude]);

  const poll = useCallback(async () => {
    if (!selected.length) return;
    setLoading(true);
    const results = await Promise.all(selected.map(async (domain) => {
      const r = await api(EP.search, { method: 'POST', body: searchBody(domain, { fromDate: today(), toDate: today(), recordsToReturn: 25 }) });
      return { domain, r };
    }));
    const newCounts = {};
    const newErrors = {};
    const incoming = [];
    const first = seen.current.size === 0;
    for (const { domain, r } of results) {
      if (!r.ok) { newErrors[domain] = r.error; continue; }
      newCounts[domain] = searchHits(r.data);
      for (const rec of searchRecords(r.data)) {
        const ids = recordIds(rec);
        const key = `${domain}|${ids.entityId || ids.businessId}|${ids.lastUpdate}`;
        if (seen.current.has(key)) continue;
        seen.current.add(key);
        incoming.push({ key, domain, ids, label: recordLabel(rec), op: opFor(ids), fresh: !first });
      }
    }
    setCounts(newCounts);
    setErrors(newErrors);
    if (incoming.length) {
      setFeed((f) => [...incoming, ...f.map((x) => ({ ...x, fresh: false }))]
        .sort((a, b) => new Date(b.ids.lastUpdate || 0) - new Date(a.ids.lastUpdate || 0))
        .slice(0, 300));
    }
    setLastPoll(new Date());
    setLoading(false);
  }, [selected]);

  // initial + interval polling
  const pollRef = useRef(poll);
  pollRef.current = poll;
  useEffect(() => {
    seen.current = new Set();
    setFeed([]);
    setLastPoll(null);
  }, [selected]);
  useEffect(() => {
    if (!running) return;
    pollRef.current();
    const t = setInterval(() => pollRef.current(), interval * 1000);
    return () => clearInterval(t);
  }, [running, interval, selected]);

  const excluded = useMemo(() => exclude.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean), [exclude]);
  const shown = feed.filter((f) =>
    (opFilter === 'ALL' || f.op === opFilter)
    && (!userFilter.trim() || String(f.ids.updatedBy || '').toLowerCase().includes(userFilter.trim().toLowerCase()))
    && !excluded.includes(String(f.ids.updatedBy || '').toLowerCase()));

  const toggle = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  return (
    <div>
      <PageHeader icon="monitor_heart" title="Live Entity Monitor"
        subtitle="Records changed today, refreshed automatically. Click a row to open its 360° view."
        actions={<>
          <select className="input !w-auto" value={interval} onChange={(e) => setIntervalSec(Number(e.target.value))} aria-label="Refresh interval">
            {INTERVALS.map((s) => <option key={s} value={s}>Every {s}s</option>)}
          </select>
          <button className="btn-secondary" onClick={() => setRunning(!running)}>
            <Icon name={running ? 'pause' : 'play_arrow'} />{running ? 'Pause' : 'Resume'}
          </button>
          <button className="btn-secondary" onClick={() => poll()} disabled={loading}>{loading ? <Spinner /> : <Icon name="refresh" />}Refresh</button>
        </>} />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {domains.slice(0, 8).map((d) => {
          const on = selected.includes(d.id);
          return (
            <button key={d.id} type="button" onClick={() => toggle(d.id)}
              className={`card flex items-center justify-between p-3 text-left transition ${on ? 'ring-2 ring-brand-500/50' : 'opacity-60 hover:opacity-100'}`}>
              <div className="min-w-0">
                <div className="truncate text-xs font-medium text-slate-500">{d.label}</div>
                <div className="text-2xl font-semibold tabular-nums">{on ? (counts[d.id] ?? '…') : '—'}</div>
                <div className="text-[11px] text-slate-400">{errors[d.id] ? <span className="text-red-500">error</span> : 'updated today'}</div>
              </div>
              <Icon name={on ? 'check_box' : 'check_box_outline_blank'} className={on ? 'text-brand-600' : 'text-slate-400'} />
            </button>
          );
        })}
      </div>

      {Object.entries(errors).map(([d, e]) => <div key={d} className="mb-2"><ErrorBox title={`${domainLabel(d)}: search failed`}>{e}</ErrorBox></div>)}

      <div className="card">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3 dark:border-slate-800">
          <div className="flex rounded-md bg-slate-100 p-0.5 text-xs dark:bg-slate-800">
            {['ALL', 'INSERT', 'UPDATE', 'DELETE'].map((o) => (
              <button key={o} onClick={() => setOpFilter(o)} className={`rounded px-2.5 py-1 font-medium ${opFilter === o ? 'bg-white shadow-sm dark:bg-slate-900' : 'text-slate-500'}`}>{o}</button>
            ))}
          </div>
          <input className="input !w-48" placeholder="Filter by user…" value={userFilter} onChange={(e) => setUserFilter(e.target.value)} />
          <input className="input !w-64" placeholder="Exclude users (comma separated)" value={exclude} onChange={(e) => setExclude(e.target.value)} title="e.g. batch or integration users" />
          <div className="ml-auto flex items-center gap-2 text-xs text-slate-500">
            {running && <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" /><span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" /></span>}
            {lastPoll ? `Last poll ${lastPoll.toLocaleTimeString()}` : 'Polling…'} · {shown.length} events
          </div>
        </div>
        {shown.length === 0 ? (
          loading && !lastPoll ? <div className="flex justify-center py-12"><Spinner /></div>
            : <Empty icon="stream" title="No changes yet today">Pick domains above. New inserts, updates and deletes appear here as they happen.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr><th className="th">Op</th><th className="th">Record</th><th className="th">Domain</th><th className="th">Business ID</th><th className="th">Updated by</th><th className="th">When</th></tr></thead>
              <tbody>
                {shown.map((f) => (
                  <tr key={f.key} onClick={() => navigate(`/entity/${encodeURIComponent(f.domain)}/${encodeURIComponent(f.ids.businessId || f.ids.entityId)}${f.ids.businessId ? '' : '?by=entityId'}`)}
                    className={`cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 ${f.fresh ? 'bg-amber-50/60 dark:bg-amber-900/10' : ''}`}>
                    <td className="td"><span className={`chip ${OP_TONE[f.op]}`}>{f.op}</span></td>
                    <td className="td max-w-xs truncate font-medium">{f.label || <span className="text-slate-400">(no name)</span>}</td>
                    <td className="td text-slate-500">{domainLabel(f.domain)}</td>
                    <td className="td font-mono text-xs">{f.ids.businessId || f.ids.entityId}</td>
                    <td className="td text-slate-500">{f.ids.updatedBy || '—'}</td>
                    <td className="td whitespace-nowrap text-slate-500" title={fmtDate(f.ids.lastUpdate)}>{timeAgo(f.ids.lastUpdate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
