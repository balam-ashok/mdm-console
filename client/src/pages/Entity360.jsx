import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { EP, HISTORY_FEED_BODY } from '../lib/endpoints.js';
import { useEntity, loadSourceRecords } from '../lib/useEntity.js';
import { recordIds, recordLabel, fmtDate, findChangeListIds, groupBySystem } from '../lib/mdm.js';
import { flatten, fmtVal, download, toCsv } from '../lib/json.js';
import { useSession } from '../lib/session.jsx';
import ChangeListPanel from '../components/ChangeListPanel.jsx';
import { Icon, Spinner, ErrorBox, JsonView, Tabs, Kv, Empty, CopyButton, ResponsePanel } from '../components/ui.jsx';

export default function Entity360() {
  const { domain, id } = useParams();
  const [params] = useSearchParams();
  const by = params.get('by') === 'entityId' ? 'entityId' : 'businessId';
  const { domainLabel } = useSession();
  const navigate = useNavigate();
  const { res, record, loading, reload } = useEntity(domain, id, by);
  const [tab, setTab] = useState('fields');
  const [sources, setSources] = useState(null);

  const ids = record ? recordIds(record) : {};
  const businessId = ids.businessId || (by === 'businessId' ? id : null);
  const changeLists = useMemo(() => (record ? findChangeListIds(record) : []), [record]);

  // source records load once the master is known
  useEffect(() => {
    if (!businessId) return;
    let cancel = false;
    setSources(null);
    loadSourceRecords(domain, businessId).then((s) => !cancel && setSources(s));
    return () => { cancel = true; };
  }, [domain, businessId, res]);

  if (loading && !res) return <div className="flex justify-center py-20"><Spinner className="h-6 w-6 text-brand-600" /></div>;

  if (res && !res.ok) {
    return (
      <div className="space-y-3">
        <BackLink />
        <ErrorBox title={`Could not load ${domainLabel(domain)} ${id}`}>{res.error}</ErrorBox>
        <div className="card p-4"><ResponsePanel res={res} /></div>
      </div>
    );
  }

  const base = `/entity/${encodeURIComponent(domain)}/${encodeURIComponent(businessId || id)}`;
  const tabs = [
    { id: 'fields', label: 'Fields', icon: 'list_alt' },
    { id: 'sources', label: 'Source Records', icon: 'account_tree', count: sources?.members?.length },
    { id: 'history', label: 'History', icon: 'history' },
    { id: 'pending', label: 'Pending', icon: 'pending_actions', count: changeLists.length || undefined },
    { id: 'raw', label: 'Raw JSON', icon: 'data_object' },
  ];

  return (
    <div className="space-y-4">
      <BackLink />
      <div className="card p-4">
        <div className="flex flex-wrap items-start gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <span className="chip bg-brand-100 text-brand-800 dark:bg-brand-900/50 dark:text-brand-300">{domainLabel(domain)}</span>
              <span className={`chip ${ids.state === 'DELETED' ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>{ids.state || 'ACTIVE'}</span>
              {changeLists.length > 0 && <button onClick={() => setTab('pending')} className="chip bg-amber-100 text-amber-800">{changeLists.length} pending</button>}
            </div>
            <h1 className="mt-1 truncate text-xl font-semibold">{recordLabel(record) || businessId || id}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className="btn-secondary" onClick={reload} disabled={loading}>{loading ? <Spinner /> : <Icon name="refresh" />}Refresh</button>
            <button className="btn-secondary" onClick={() => download(`${domain}-${businessId || id}.json`, JSON.stringify({ master: record, sources: sources?.records ?? [] }, null, 2))}>
              <Icon name="download" />Export
            </button>
            {businessId && <button className="btn-secondary" onClick={() => navigate(`${base}/add-source`)}><Icon name="add_box" className="text-emerald-600" />Add Source Record</button>}
            {businessId && <button className="btn-primary" onClick={() => navigate(`${base}/edit`)}><Icon name="edit" />Edit Master Record</button>}
          </div>
        </div>
        <div className="mt-4 grid gap-3 border-t border-slate-100 pt-3 dark:border-slate-800 sm:grid-cols-3 lg:grid-cols-6">
          <Kv label="Business ID" mono>{businessId}</Kv>
          <Kv label="Entity ID" mono>{ids.entityId}</Kv>
          <Kv label="Created">{fmtDate(ids.created)}</Kv>
          <Kv label="Created by">{ids.createdBy}</Kv>
          <Kv label="Last update">{fmtDate(ids.lastUpdate)}</Kv>
          <Kv label="Updated by">{ids.updatedBy}</Kv>
        </div>
      </div>

      <Tabs tabs={tabs} value={tab} onChange={setTab} />

      {tab === 'fields' && <FieldsTab record={record} />}
      {tab === 'sources' && <SourcesTab sources={sources} domain={domain} base={base} />}
      {tab === 'history' && <HistoryTab domain={domain} entityId={ids.entityId} />}
      {tab === 'pending' && <PendingTab changeLists={changeLists} onChanged={reload} />}
      {tab === 'raw' && (
        <div className="card p-4">
          <div className="mb-2 flex items-center gap-2 text-xs text-slate-500">
            <span className="break-all font-mono">{res?.url}</span>
            <span className="ml-auto"><CopyButton text={JSON.stringify(record, null, 2)} /></span>
          </div>
          <JsonView value={record} maxHeight="40rem" />
        </div>
      )}
    </div>
  );
}

const BackLink = () => (
  <Link to="/entity" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800 dark:hover:text-slate-200">
    <Icon name="arrow_back" size={16} />Back to search
  </Link>
);

function FieldsTab({ record }) {
  const [q, setQ] = useState('');
  const [system, setSystem] = useState(false);
  const rows = useMemo(() => {
    const flat = flatten(record || {});
    return Object.entries(flat).filter(([k]) => system || !/(^|\.)_(meta|contentMeta|links)|\._cm\b|\.trust\./.test(k));
  }, [record, system]);
  const shown = rows.filter(([k, v]) => !q || k.toLowerCase().includes(q.toLowerCase()) || fmtVal(v).toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="card">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3 dark:border-slate-800">
        <input className="input !w-72" placeholder="Filter fields or values…" value={q} onChange={(e) => setQ(e.target.value)} />
        <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={system} onChange={(e) => setSystem(e.target.checked)} />Show system fields (_meta, _contentMeta, trust)</label>
        <span className="ml-auto text-xs text-slate-500">{shown.length} fields</span>
        <button className="btn-secondary text-xs" onClick={() => download('fields.csv', toCsv(shown.map(([field, value]) => ({ field, value }))), 'text/csv')}><Icon name="download" size={16} />CSV</button>
      </div>
      {shown.length === 0 ? <Empty title="No fields" /> : (
        <table className="w-full table-fixed">
          <thead><tr><th className="th w-2/5">Field</th><th className="th">Value</th></tr></thead>
          <tbody>
            {shown.map(([k, v]) => (
              <tr key={k} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td className="td break-all font-mono text-xs text-slate-600 dark:text-slate-400">{k}</td>
                <td className="td break-all">{fmtVal(v)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function SourcesTab({ sources }) {
  const [openKey, setOpenKey] = useState(null);
  if (!sources) return <div className="card flex justify-center p-8"><Spinner /></div>;
  if (!sources.ok) return <ErrorBox title="Could not load source records">{sources.error}</ErrorBox>;
  if (!sources.records.length) return <div className="card"><Empty icon="account_tree" title="No source records returned" /></div>;
  const groups = groupBySystem(sources.records);
  return (
    <div className="space-y-3">
      {Object.entries(groups).map(([system, list]) => (
        <div key={system} className="card overflow-hidden">
          <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2 dark:border-slate-800 dark:bg-slate-800/40">
            <Icon name="storage" className="text-brand-600" />
            <span className="font-mono text-sm font-medium">{system}</span>
            <span className="text-xs text-slate-500">{list.length} record{list.length === 1 ? '' : 's'}</span>
          </div>
          {list.map((s) => {
            const key = `${s.sourceSystem}::${s.sourcePKey}`;
            const isOpen = openKey === key;
            return (
              <div key={key} className="border-t border-slate-100 first:border-t-0 dark:border-slate-800">
                <button className="flex w-full items-center gap-3 px-4 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40" onClick={() => setOpenKey(isOpen ? null : key)}>
                  <Icon name={isOpen ? 'expand_more' : 'chevron_right'} className="text-slate-400" />
                  <span className="font-mono text-xs">{s.sourcePKey}</span>
                  <span className="truncate text-sm text-slate-600 dark:text-slate-400">{recordLabel(s.record)}</span>
                  <span className="ml-auto text-xs text-slate-400">{fmtDate(s.record?._meta?.lastUpdateDate)}</span>
                </button>
                {isOpen && <div className="px-4 pb-3"><JsonView value={s.record ?? s.raw} maxHeight="24rem" /></div>}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function HistoryTab({ domain, entityId }) {
  const [res, setRes] = useState(null);
  const [open, setOpen] = useState(null);
  useEffect(() => {
    if (!entityId) return;
    let cancel = false;
    api(EP.historyFeed(domain, entityId), { method: 'POST', body: { ...HISTORY_FEED_BODY, periodEnd: Date.now() } })
      .then((r) => !cancel && setRes(r));
    return () => { cancel = true; };
  }, [domain, entityId]);
  if (!entityId) return <Empty title="No internal entity ID on this record" />;
  if (!res) return <div className="card flex justify-center p-8"><Spinner /></div>;
  if (!res.ok) return <ErrorBox title="Could not load history">{res.error}</ErrorBox>;
  const d = res.data;
  const events = Array.isArray(d) ? d : d?.events || d?.items || d?.content || d?.feed || d?.history || [];
  if (!events.length) return <div className="card p-4"><Empty icon="history" title="No history events" /><ResponsePanel res={res} maxHeight="16rem" /></div>;
  return (
    <div className="card divide-y divide-slate-100 dark:divide-slate-800">
      {events.map((e, i) => {
        const when = e.date || e.eventDate || e.timestamp || e.lastUpdateDate || e._meta?.lastUpdateDate;
        const who = e.user || e.updatedBy || e.userName || e._meta?.updatedBy;
        const type = e.eventType || e.type || e.operation || e.changeType || 'EVENT';
        return (
          <div key={i}>
            <button className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40" onClick={() => setOpen(open === i ? null : i)}>
              <span className="h-2 w-2 shrink-0 rounded-full bg-brand-500" />
              <span className="chip bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">{String(type)}</span>
              <span className="text-sm">{who || '—'}</span>
              <span className="ml-auto text-xs text-slate-500">{fmtDate(when)}</span>
            </button>
            {open === i && <div className="px-4 pb-3"><JsonView value={e} maxHeight="20rem" /></div>}
          </div>
        );
      })}
    </div>
  );
}

function PendingTab({ changeLists, onChanged }) {
  const [manual, setManual] = useState('');
  const [extra, setExtra] = useState([]);
  const all = [...new Set([...changeLists, ...extra])];
  return (
    <div className="space-y-3">
      <form className="card flex flex-wrap items-end gap-2 p-3" onSubmit={(e) => { e.preventDefault(); if (manual.trim()) { setExtra((x) => [...x, manual.trim()]); setManual(''); } }}>
        <div className="min-w-0 flex-1">
          <label className="label">Open a change list by ID</label>
          <input className="input font-mono" value={manual} onChange={(e) => setManual(e.target.value)} placeholder="changeListId from the task or approval inbox" />
        </div>
        <button className="btn-secondary"><Icon name="open_in_new" />Open</button>
      </form>
      {all.length === 0 ? <div className="card"><Empty icon="task_alt" title="No pending change lists found on this record">If you have a change list ID from an approval task, open it above.</Empty></div>
        : all.map((cid) => <ChangeListPanel key={cid} changeListId={cid} onChanged={onChanged} />)}
    </div>
  );
}
