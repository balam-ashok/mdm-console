import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { EP } from '../lib/endpoints.js';
import { searchBody, searchRecords, searchHits, recordIds, recordLabel, fmtDate } from '../lib/mdm.js';
import { download, toCsv } from '../lib/json.js';
import { useSession, defaultDomain } from '../lib/session.jsx';
import { Icon, PageHeader, Spinner, Empty, ErrorBox, JsonView } from '../components/ui.jsx';

const COMPARATORS = ['EQUALS', 'NOT_EQUALS', 'CONTAINS', 'STARTS_WITH', 'IN', 'EXISTS', 'NOT_EXISTS'];
const PAGE_SIZES = [25, 50, 100, 200];

export default function Search() {
  const { domains, domainLabel } = useSession();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [domain, setDomain] = useState(params.get('domain') || defaultDomain(domains));
  const [term, setTerm] = useState(params.get('q') || '');
  const [fromDate, setFrom] = useState('');
  const [toDate, setTo] = useState('');
  const [updatedBy, setUpdatedBy] = useState('');
  const [states, setStates] = useState(['ACTIVE', 'DELETED']);
  const [filters, setFilters] = useState([]);
  const [size, setSize] = useState(50);
  const [offset, setOffset] = useState(0);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState(null);
  const [showReq, setShowReq] = useState(false);
  const [lastBody, setLastBody] = useState(null);

  async function run(newOffset = 0) {
    const body = searchBody(domain, {
      searchTerm: term, fromDate, toDate, updatedBy, states: states.length ? states : null,
      fieldFilters: filters, recordsToReturn: size, recordOffset: newOffset,
    });
    setLastBody(body);
    setBusy(true);
    setOffset(newOffset);
    const r = await api(EP.search, { method: 'POST', body });
    setRes(r);
    setBusy(false);
  }

  const records = res?.ok ? searchRecords(res.data) : [];
  const hits = res?.ok ? searchHits(res.data) : null;
  const open = (rec) => {
    const ids = recordIds(rec);
    navigate(`/entity/${encodeURIComponent(domain)}/${encodeURIComponent(ids.businessId || ids.entityId)}${ids.businessId ? '' : '?by=entityId'}`);
  };
  const toggleState = (s) => setStates((x) => (x.includes(s) ? x.filter((y) => y !== s) : [...x, s]));

  return (
    <div>
      <PageHeader icon="travel_explore" title="Entity Search" subtitle="Search master records in any business entity with date, user and field filters." />

      <form className="card mb-4 space-y-3 p-4" onSubmit={(e) => { e.preventDefault(); run(0); }}>
        <div className="grid gap-3 md:grid-cols-[220px_1fr_auto]">
          <div>
            <label className="label">Business entity</label>
            <select className="input" value={domain} onChange={(e) => setDomain(e.target.value)}>
              {domains.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Search term</label>
            <input className="input" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Name, ID, any indexed value… (blank = all)" />
          </div>
          <div className="flex items-end">
            <button className="btn-primary" disabled={busy}>{busy ? <Spinner /> : <Icon name="search" />}Search</button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div><label className="label">Updated from</label><input type="date" className="input" value={fromDate} onChange={(e) => setFrom(e.target.value)} /></div>
          <div><label className="label">Updated to</label><input type="date" className="input" value={toDate} onChange={(e) => setTo(e.target.value)} /></div>
          <div><label className="label">Updated by</label><input className="input" value={updatedBy} onChange={(e) => setUpdatedBy(e.target.value)} placeholder="username" /></div>
          <div>
            <label className="label">State</label>
            <div className="flex h-[34px] items-center gap-3 text-sm">
              {['ACTIVE', 'DELETED'].map((s) => (
                <label key={s} className="flex items-center gap-1"><input type="checkbox" checked={states.includes(s)} onChange={() => toggleState(s)} />{s}</label>
              ))}
            </div>
          </div>
          <div><label className="label">Page size</label>
            <select className="input" value={size} onChange={(e) => setSize(Number(e.target.value))}>{PAGE_SIZES.map((n) => <option key={n}>{n}</option>)}</select>
          </div>
        </div>

        {filters.map((f, i) => (
          <div key={i} className="grid gap-2 sm:grid-cols-[1fr_160px_1fr_auto]">
            <input className="input font-mono text-xs" placeholder="field path e.g. status" value={f.fieldName}
              onChange={(e) => setFilters((x) => x.map((y, j) => (j === i ? { ...y, fieldName: e.target.value } : y)))} />
            <select className="input" value={f.comparator} onChange={(e) => setFilters((x) => x.map((y, j) => (j === i ? { ...y, comparator: e.target.value } : y)))}>
              {COMPARATORS.map((c) => <option key={c}>{c}</option>)}
            </select>
            <input className="input" placeholder="value" value={f.value} disabled={['EXISTS', 'NOT_EXISTS'].includes(f.comparator)}
              onChange={(e) => setFilters((x) => x.map((y, j) => (j === i ? { ...y, value: e.target.value } : y)))} />
            <button type="button" className="btn-secondary" onClick={() => setFilters((x) => x.filter((_, j) => j !== i))}><Icon name="delete" /></button>
          </div>
        ))}
        <div className="flex gap-2">
          <button type="button" className="btn-secondary text-xs" onClick={() => setFilters((x) => [...x, { fieldName: '', comparator: 'EQUALS', value: '' }])}>
            <Icon name="filter_alt" size={16} />Add field filter
          </button>
          {lastBody && <button type="button" className="btn-secondary text-xs" onClick={() => setShowReq(!showReq)}><Icon name="data_object" size={16} />{showReq ? 'Hide' : 'Show'} request body</button>}
        </div>
        {showReq && lastBody && <JsonView value={lastBody} maxHeight="16rem" />}
      </form>

      {res && !res.ok && <div className="mb-4"><ErrorBox>{res.error}</ErrorBox></div>}

      {res?.ok && (
        <div className="card">
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3 text-sm dark:border-slate-800">
            <span className="font-medium">{hits ?? records.length} hits</span>
            <span className="text-slate-500">in {domainLabel(domain)} · {res.latencyMs} ms</span>
            <div className="ml-auto flex gap-2">
              <button className="btn-secondary text-xs" disabled={!records.length} onClick={() => download(`${domain}-search.json`, JSON.stringify(records, null, 2))}><Icon name="download" size={16} />JSON</button>
              <button className="btn-secondary text-xs" disabled={!records.length} onClick={() => download(`${domain}-search.csv`, toCsv(records), 'text/csv')}><Icon name="download" size={16} />CSV</button>
            </div>
          </div>
          {records.length === 0 ? <Empty icon="search_off" title="No records matched" /> : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead><tr><th className="th">Record</th><th className="th">Business ID</th><th className="th">State</th><th className="th">Updated by</th><th className="th">Last update</th></tr></thead>
                <tbody>
                  {records.map((rec, i) => {
                    const ids = recordIds(rec);
                    return (
                      <tr key={ids.entityId || i} className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50" onClick={() => open(rec)}>
                        <td className="td max-w-sm truncate font-medium">{recordLabel(rec) || <span className="text-slate-400">(no name)</span>}</td>
                        <td className="td font-mono text-xs">{ids.businessId || ids.entityId}</td>
                        <td className="td"><span className={`chip ${ids.state === 'DELETED' ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>{ids.state || '—'}</span></td>
                        <td className="td text-slate-500">{ids.updatedBy || '—'}</td>
                        <td className="td whitespace-nowrap text-slate-500">{fmtDate(ids.lastUpdate)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {hits > size && (
            <div className="flex items-center justify-between border-t border-slate-200 p-3 text-sm dark:border-slate-800">
              <span className="text-slate-500">{offset + 1}–{Math.min(offset + size, hits)} of {hits}</span>
              <div className="flex gap-2">
                <button className="btn-secondary" disabled={offset === 0 || busy} onClick={() => run(Math.max(0, offset - size))}><Icon name="chevron_left" />Prev</button>
                <button className="btn-secondary" disabled={offset + size >= hits || busy} onClick={() => run(offset + size)}>Next<Icon name="chevron_right" /></button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
