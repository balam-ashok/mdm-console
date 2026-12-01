import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { download, toCsv, isObj, fmtVal } from '../lib/json.js';
import { fmtDate } from '../lib/mdm.js';
import { Icon, Spinner, ErrorBox, Empty, JsonView } from './ui.jsx';

/** Find the most likely array of rows inside an API response. */
export function extractRows(data) {
  if (Array.isArray(data)) return data;
  if (!isObj(data)) return [];
  const keys = ['value', 'items', 'item', 'content', 'results', 'records', 'objects', 'data', 'entries', 'rules', 'roles',
    'users', 'process', 'processes', 'schedules', 'jobInstances', 'hits', 'list', 'connections', 'providers', 'mappings'];
  for (const k of keys) if (Array.isArray(data[k])) return data[k];
  if (isObj(data.searchResult) && Array.isArray(data.searchResult.records)) return data.searchResult.records;
  // first array-valued property
  for (const v of Object.values(data)) if (Array.isArray(v) && v.length && isObj(v[0])) return v;
  return [];
}

const PREFERRED = ['name', 'displayName', 'label', 'title', 'id', 'userName', 'type', 'documentType', 'status', 'state',
  'enabled', 'path', 'description', 'firstName', 'lastName', 'email', 'createdBy', 'updatedBy', 'lastUpdatedBy',
  'createTime', 'createdTime', 'updateTime', 'lastUpdatedTime', 'lastUpdateDate', 'started', 'startTime', 'endTime'];

/** Pick up to n scalar columns from the rows. */
export function autoColumns(rows, n = 8) {
  const counts = new Map();
  for (const r of rows.slice(0, 50)) {
    if (!isObj(r)) continue;
    for (const [k, v] of Object.entries(r)) {
      if (v === null || typeof v !== 'object') counts.set(k, (counts.get(k) || 0) + 1);
    }
  }
  const keys = [...counts.keys()];
  keys.sort((a, b) => {
    const pa = PREFERRED.indexOf(a); const pb = PREFERRED.indexOf(b);
    if (pa !== -1 || pb !== -1) return (pa === -1 ? 999 : pa) - (pb === -1 ? 999 : pb);
    return (counts.get(b) || 0) - (counts.get(a) || 0);
  });
  return keys.slice(0, n).map((k) => ({ key: k, label: k }));
}

const get = (row, key) => key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), row);
const DATE_KEY = /(time|date|At|started|ended)$/i;

export function Cell({ value, k }) {
  if (value === undefined || value === null || value === '') return <span className="text-slate-400">—</span>;
  if (typeof value === 'boolean') {
    return <span className={`chip ${value ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>{String(value)}</span>;
  }
  if (DATE_KEY.test(k) && (typeof value === 'number' || /^\d{4}-\d{2}-\d{2}T/.test(String(value)))) {
    return <span className="whitespace-nowrap text-slate-500">{fmtDate(value)}</span>;
  }
  if (/^(status|state)$/i.test(k)) {
    const s = String(value).toUpperCase();
    const tone = /FAIL|ERROR|REJECT/.test(s) ? 'bg-red-100 text-red-700' : /WARN|SUSPEND|PENDING/.test(s) ? 'bg-amber-100 text-amber-800'
      : /RUN|PROGRESS|QUEUED/.test(s) ? 'bg-sky-100 text-sky-700' : /SUCCESS|COMPLETE|ACTIVE|ENABLED|VALID/.test(s) ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600';
    return <span className={`chip ${tone}`}>{s}</span>;
  }
  const s = fmtVal(value);
  return <span title={s.length > 60 ? s : undefined}>{s.length > 120 ? `${s.slice(0, 120)}…` : s}</span>;
}

/**
 * Generic table for any endpoint: fetches, finds the rows, shows a searchable/sortable table
 * with expandable raw JSON, CSV/JSON export, and the request URL.
 */
export default function DataView({
  path, method = 'GET', body, extract = extractRows, columns, title, subtitle, rowKey,
  onRowClick, toolbar, emptyText = 'Nothing returned', deps = [], rowsOverride, autoLoad = true, exportName = 'export',
  renderExpanded,
}) {
  const navigate = useNavigate();
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState(null);
  const [open, setOpen] = useState(null);
  const [limit, setLimit] = useState(200);

  const load = useCallback(async () => {
    if (!path) return;
    setBusy(true);
    setOpen(null);
    setRes(await api(path, { method, body }));
    setBusy(false);
  }, [path, method, JSON.stringify(body)]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (autoLoad) load(); }, [load, autoLoad, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps

  const rows = useMemo(() => rowsOverride ?? (res?.ok ? extract(res.data) || [] : []), [res, extract, rowsOverride]);
  const cols = useMemo(() => columns || autoColumns(rows), [columns, rows]);

  const filtered = useMemo(() => {
    let out = rows;
    if (q.trim()) {
      const n = q.toLowerCase();
      out = out.filter((r) => JSON.stringify(r).toLowerCase().includes(n));
    }
    if (sort) {
      out = [...out].sort((a, b) => {
        const x = get(a, sort.key); const y = get(b, sort.key);
        const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''));
        return sort.dir === 'asc' ? c : -c;
      });
    }
    return out;
  }, [rows, q, sort]);

  const toggleSort = (key) => setSort((s) => (s?.key === key ? (s.dir === 'asc' ? { key, dir: 'desc' } : null) : { key, dir: 'asc' }));

  return (
    <div className="card">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3 dark:border-slate-800">
        {title && (
          <div className="mr-2 min-w-0">
            <div className="font-semibold">{title} <span className="text-xs font-normal text-slate-500">{rows.length ? `${filtered.length} of ${rows.length}` : ''}</span></div>
            {subtitle && <div className="text-xs text-slate-500">{subtitle}</div>}
          </div>
        )}
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
          <input className="input !w-60 pl-8" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {toolbar}
        <div className="ml-auto flex items-center gap-1.5">
          {res && <span className="hidden font-mono text-[11px] text-slate-400 xl:inline">{res.status} · {res.latencyMs} ms</span>}
          {path && <button className="btn-secondary" onClick={load} disabled={busy} title="Refresh">{busy ? <Spinner /> : <Icon name="refresh" />}</button>}
          <button className="btn-secondary text-xs" disabled={!filtered.length} onClick={() => download(`${exportName}.csv`, toCsv(filtered), 'text/csv')}><Icon name="download" size={16} />CSV</button>
          <button className="btn-secondary text-xs" disabled={!res?.data && !rowsOverride} onClick={() => download(`${exportName}.json`, JSON.stringify(rowsOverride ?? res?.data, null, 2))}><Icon name="data_object" size={16} />JSON</button>
          {path && (
            <button className="btn-secondary text-xs" title="Open in API Explorer"
              onClick={() => navigate(`/api?method=${method}&path=${encodeURIComponent(path)}${body ? `&body=${encodeURIComponent(JSON.stringify(body))}` : ''}`)}>
              <Icon name="api" size={16} />API
            </button>
          )}
        </div>
      </div>

      {res && !res.ok && <div className="p-3"><ErrorBox>{res.error}</ErrorBox></div>}
      {busy && !rows.length ? <div className="flex justify-center p-10"><Spinner /></div>
        : !rows.length ? (
          res?.ok && res.data && !Array.isArray(res.data) && !extract(res.data)?.length
            ? <div className="p-3"><div className="mb-2 text-xs text-slate-500">The response isn't a list. Raw JSON:</div><JsonView value={res.data} maxHeight="32rem" /></div>
            : <Empty icon="inbox" title={emptyText} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  {cols.map((c) => (
                    <th key={c.key} className="th cursor-pointer select-none whitespace-nowrap" onClick={() => toggleSort(c.key)}>
                      {c.label}{sort?.key === c.key && <Icon name={sort.dir === 'asc' ? 'arrow_upward' : 'arrow_downward'} size={12} className="ml-0.5" />}
                    </th>
                  ))}
                  <th className="th w-8" />
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, limit).map((r, i) => {
                  const key = (rowKey ? rowKey(r) : r?.id ?? r?.name) ?? i;
                  const isOpen = open === key;
                  return [
                    <tr key={`${key}-${i}`} className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
                      onClick={() => (onRowClick ? onRowClick(r) : setOpen(isOpen ? null : key))}>
                      {cols.map((c) => <td key={c.key} className="td max-w-xs truncate text-sm">{c.render ? c.render(r) : <Cell value={get(r, c.key)} k={c.key} />}</td>)}
                      <td className="td">
                        <button className="rounded p-0.5 text-slate-400 hover:text-slate-700" onClick={(e) => { e.stopPropagation(); setOpen(isOpen ? null : key); }} title="Show JSON">
                          <Icon name={isOpen ? 'expand_less' : 'data_object'} size={16} />
                        </button>
                      </td>
                    </tr>,
                    isOpen && (
                      <tr key={`${key}-${i}-x`}>
                        <td colSpan={cols.length + 1} className="bg-slate-50 p-3 dark:bg-slate-900/60">
                          {renderExpanded ? renderExpanded(r) : <JsonView value={r} maxHeight="24rem" />}
                        </td>
                      </tr>
                    ),
                  ];
                })}
              </tbody>
            </table>
            {filtered.length > limit && (
              <div className="border-t border-slate-200 p-3 text-center dark:border-slate-800">
                <button className="btn-secondary" onClick={() => setLimit((l) => l + 200)}>Show more ({filtered.length - limit} remaining)</button>
              </div>
            )}
          </div>
        )}
    </div>
  );
}
