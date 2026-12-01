import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { EP } from '../lib/endpoints.js';
import { searchBody, searchRecords, searchHits, recordIds, recordLabel, fmtDate } from '../lib/mdm.js';
import { download, toCsv } from '../lib/json.js';
import { useSession } from '../lib/session.jsx';
import { useSettings, setSettings } from '../lib/settings.js';
import ModulePage from '../components/ModulePage.jsx';
import { CdiBanner } from './Home.jsx';
import { Icon, Spinner, Empty, ErrorBox } from '../components/ui.jsx';

const today = () => new Date().toISOString().slice(0, 10);

export default function Dashboard() {
  const { domains, domainLabel } = useSession();
  const { excludeUsers } = useSettings();
  const navigate = useNavigate();
  const [from, setFrom] = useState(today());
  const [to, setTo] = useState(today());
  const [user, setUser] = useState('');
  const [data, setData] = useState({});
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState(null);

  const load = useCallback(async () => {
    setBusy(true);
    const out = {};
    await Promise.all(domains.map(async (d) => {
      const r = await api(EP.search, { method: 'POST', body: searchBody(d.id, { fromDate: from, toDate: to, updatedBy: user, recordsToReturn: 200 }) });
      out[d.id] = r.ok ? { hits: searchHits(r.data), records: searchRecords(r.data) } : { error: r.error, records: [] };
    }));
    setData(out);
    setBusy(false);
  }, [domains, from, to, user]);

  useEffect(() => { load(); }, [load]);

  const excluded = useMemo(() => excludeUsers.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean), [excludeUsers]);
  const withData = domains.filter((d) => data[d.id]);
  const active = tab || withData.find((d) => data[d.id]?.records?.length)?.id || domains[0]?.id;
  const rows = (data[active]?.records || []).filter((r) => !excluded.includes(String(recordIds(r).updatedBy || '').toLowerCase()));
  const total = Object.values(data).reduce((n, d) => n + (d.hits || 0), 0);

  return (
    <ModulePage icon="dashboard" title="Dashboard" subtitle="Records updated in the selected window, grouped by domain">
      <div className="space-y-4">
        <CdiBanner />
        <div className="card flex flex-wrap items-end gap-3 p-3">
          <div><label className="label">From</label><input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
          <div><label className="label">To</label><input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} /></div>
          <div><label className="label">Updated by</label><input className="input !w-48" value={user} onChange={(e) => setUser(e.target.value)} placeholder="any user" /></div>
          <div className="min-w-[16rem] flex-1">
            <label className="label">Exclude users (saved)</label>
            <input className="input" value={excludeUsers} onChange={(e) => setSettings({ excludeUsers: e.target.value })} placeholder="batch / integration users, comma separated" />
          </div>
          <button className="btn-primary" onClick={load} disabled={busy}>{busy ? <Spinner /> : <Icon name="refresh" />}Load</button>
          <span className="text-sm text-slate-500">{total} records across {domains.length} domains</span>
        </div>

        <div className="flex flex-wrap gap-1 border-b border-slate-200 dark:border-slate-800">
          {domains.map((d) => (
            <button key={d.id} onClick={() => setTab(d.id)} className={`tab ${active === d.id ? 'tab-active' : ''}`}>
              {d.label}<span className="ml-1.5 rounded bg-slate-100 px-1.5 text-[10px] dark:bg-slate-800">{data[d.id]?.error ? '!' : data[d.id]?.hits ?? (busy ? '…' : 0)}</span>
            </button>
          ))}
        </div>

        {data[active]?.error && <ErrorBox>{data[active].error}</ErrorBox>}
        <div className="card">
          <div className="flex items-center gap-2 border-b border-slate-200 p-3 text-sm dark:border-slate-800">
            <span className="font-medium">{domainLabel(active)}</span><span className="text-slate-500">{rows.length} shown</span>
            <button className="btn-secondary ml-auto text-xs" disabled={!rows.length} onClick={() => download(`${active}-${from}.csv`, toCsv(rows), 'text/csv')}><Icon name="download" size={16} />CSV</button>
          </div>
          {busy && !rows.length ? <div className="flex justify-center p-10"><Spinner /></div> : rows.length === 0 ? <Empty icon="today" title="No records in this window" /> : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead><tr><th className="th">Record</th><th className="th">Business ID</th><th className="th">State</th><th className="th">Updated by</th><th className="th">Last update</th><th className="th">Created</th></tr></thead>
                <tbody>
                  {rows.map((r, i) => {
                    const ids = recordIds(r);
                    return (
                      <tr key={ids.entityId || i} className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
                        onClick={() => navigate(`/entity/${encodeURIComponent(active)}/${encodeURIComponent(ids.businessId || ids.entityId)}${ids.businessId ? '' : '?by=entityId'}`)}>
                        <td className="td max-w-sm truncate font-medium">{recordLabel(r) || '—'}</td>
                        <td className="td font-mono text-xs">{ids.businessId || ids.entityId}</td>
                        <td className="td"><span className={`chip ${ids.state === 'DELETED' ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>{ids.state || 'ACTIVE'}</span></td>
                        <td className="td text-slate-500">{ids.updatedBy || '—'}</td>
                        <td className="td whitespace-nowrap text-slate-500">{fmtDate(ids.lastUpdate)}</td>
                        <td className="td whitespace-nowrap text-slate-500">{fmtDate(ids.created)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </ModulePage>
  );
}
