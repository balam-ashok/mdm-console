import { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api.js';
import { MEP } from '../lib/endpoints.js';
import { flattenFields, collectRules } from '../lib/model.js';
import { download, toCsv, fmtVal } from '../lib/json.js';
import { useSession, defaultDomain } from '../lib/session.jsx';
import ModulePage, { DomainSelect, StatCard } from '../components/ModulePage.jsx';
import DataView from '../components/DataView.jsx';
import { Icon, Spinner, ErrorBox, Empty, JsonView } from '../components/ui.jsx';

const TABS = [
  { id: 'fields', label: 'Fields', icon: 'account_tree' },
  { id: 'validation', label: 'Validation & Dependencies', icon: 'rule' },
  { id: 'entities', label: 'Business Entities', icon: 'category' },
  { id: 'layouts', label: 'Page Layouts', icon: 'view_quilt' },
  { id: 'tenant', label: 'Tenant Model', icon: 'archive' },
];

const FILTERS = [
  ['all', 'All'], ['groups', 'Field groups'], ['required', 'Mandatory'], ['system', 'System'], ['searchable', 'Searchable'],
  ['trust', 'Trust enabled'], ['lookup', 'Lookups'], ['disabled', 'Disabled'],
];

function useMeta(be) {
  const [res, setRes] = useState(null);
  useEffect(() => { if (!be) return; setRes(null); api(MEP.beMetadata(be)).then(setRes); }, [be]);
  return res;
}

const Flag = ({ on }) => (on ? <Icon name="check" size={16} className="text-emerald-600" /> : <span className="text-slate-300">·</span>);

function Fields({ meta, be }) {
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);
  const fields = useMemo(() => flattenFields(meta), [meta]);
  const count = (k) => fields.filter((f) => (k === 'groups' ? f.group : k === 'disabled' ? !f.enabled : k === 'lookup' ? !!f.lookup : f[k])).length;
  const shown = fields.filter((f) => (filter === 'all' || (filter === 'groups' ? f.group : filter === 'disabled' ? !f.enabled : filter === 'lookup' ? !!f.lookup : f[filter]))
    && (!q || `${f.path} ${f.label}`.toLowerCase().includes(q.toLowerCase())));

  if (!fields.length) return <div className="card p-3"><div className="mb-2 text-xs text-slate-500">No field definitions recognised in the metadata. Raw response:</div><JsonView value={meta} maxHeight="36rem" /></div>;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <StatCard label="Fields" value={fields.filter((f) => !f.group).length} icon="list" />
        <StatCard label="Field groups" value={count('groups')} icon="folder" />
        <StatCard label="Mandatory" value={count('required')} icon="priority_high" tone="amber" />
        <StatCard label="Trust enabled" value={count('trust')} icon="verified" tone="green" />
        <StatCard label="Lookups" value={count('lookup')} icon="list_alt" tone="blue" />
      </div>
      <div className="card">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3 dark:border-slate-800">
          <div className="flex flex-wrap gap-0.5 rounded-md bg-slate-100 p-0.5 text-xs dark:bg-slate-800">
            {FILTERS.map(([id, label]) => (
              <button key={id} onClick={() => setFilter(id)} className={`rounded px-2 py-1 font-medium ${filter === id ? 'bg-white shadow-sm dark:bg-slate-900' : 'text-slate-500'}`}>
                {label}{id !== 'all' && <span className="ml-1 text-slate-400">{count(id)}</span>}
              </button>
            ))}
          </div>
          <input className="input !w-56" placeholder="Filter fields…" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="btn-secondary ml-auto text-xs" onClick={() => download(`${be}-fields.csv`, toCsv(shown.map(({ raw, validation, dependsOn, ...r }) => ({ ...r, lookup: fmtVal(r.lookup) }))), 'text/csv')}>
            <Icon name="download" size={16} />CSV
          </button>
        </div>
        <div className="max-h-[65vh] overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 z-10"><tr>
              <th className="th">Field</th><th className="th">Label</th><th className="th">Type</th>
              {['Many', 'Req', 'Sys', 'Search', 'Trust'].map((h) => <th key={h} className="th text-center">{h}</th>)}
              <th className="th">Lookup</th>
            </tr></thead>
            <tbody>
              {shown.map((f) => [
                <tr key={f.path} onClick={() => setOpen(open === f.path ? null : f.path)}
                  className={`cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 ${!f.enabled ? 'opacity-50' : ''}`}>
                  <td className="td font-mono text-xs" style={{ paddingLeft: 12 + f.depth * 16 }}>
                    <Icon name={f.group ? 'folder' : 'subdirectory_arrow_right'} size={14} className={`mr-1 ${f.group ? 'text-amber-500' : 'text-slate-300'}`} />{f.name}
                  </td>
                  <td className="td">{f.label}</td>
                  <td className="td font-mono text-xs text-slate-500">{fmtVal(f.type)}</td>
                  <td className="td text-center"><Flag on={f.allowMany} /></td>
                  <td className="td text-center"><Flag on={f.required} /></td>
                  <td className="td text-center"><Flag on={f.system} /></td>
                  <td className="td text-center"><Flag on={f.searchable} /></td>
                  <td className="td text-center"><Flag on={f.trust} /></td>
                  <td className="td max-w-[12rem] truncate font-mono text-xs">{f.lookup ? fmtVal(f.lookup) : ''}</td>
                </tr>,
                open === f.path && <tr key={`${f.path}-x`}><td colSpan={9} className="bg-slate-50 p-3 dark:bg-slate-900/60"><JsonView value={f.raw} maxHeight="20rem" /></td></tr>,
              ])}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function Validation({ meta }) {
  const rules = useMemo(() => collectRules(meta), [meta]);
  if (!rules.length) return <div className="card"><Empty icon="rule" title="No validation or dependency definitions in this entity's metadata">Rule logic for Vader lives in the Vader module.</Empty></div>;
  return <DataView title="Validation & dependency definitions" rowsOverride={rules.map((r) => ({ path: r.path, kind: r.kind, name: r.rule?.name || r.rule?.id || '', summary: fmtVal(r.rule).slice(0, 160), rule: r.rule }))}
    columns={[{ key: 'path', label: 'Where' }, { key: 'kind', label: 'Kind' }, { key: 'name', label: 'Name' }, { key: 'summary', label: 'Definition' }]} exportName="validation" />;
}

export default function DataModel() {
  const { domains } = useSession();
  const [be, setBe] = useState(defaultDomain(domains));
  const meta = useMeta(be);
  const needsBe = (tab) => ['fields', 'validation'].includes(tab);

  return (
    <ModulePage icon="schema" title="Data Model" subtitle="Entity metadata explorer" tabs={TABS}>
      {(tab) => (
        <div className="space-y-3">
          {needsBe(tab) && (
            <div className="flex flex-wrap items-center gap-2">
              <DomainSelect value={be} onChange={setBe} />
              {meta?.ok && <button className="btn-secondary text-xs" onClick={() => download(`${be}-metadata.json`, JSON.stringify(meta.data, null, 2))}><Icon name="download" size={16} />Metadata JSON</button>}
              {meta && <span className="font-mono text-[11px] text-slate-400">{meta.status} · {meta.latencyMs} ms</span>}
            </div>
          )}
          {needsBe(tab) && (!meta ? <div className="card flex justify-center p-10"><Spinner /></div>
            : !meta.ok ? <ErrorBox title="Could not load metadata">{meta.error}</ErrorBox>
            : tab === 'fields' ? <Fields meta={meta.data} be={be} /> : <Validation meta={meta.data} />)}
          {tab === 'entities' && <DataView title="Business entity models" path={MEP.beMetadataList} exportName="business-entities" />}
          {tab === 'layouts' && (
            <div className="grid gap-4 xl:grid-cols-2">
              <DataView title="UI pages (layouts)" path={MEP.uiPages} exportName="ui-pages" />
              <DataView title="UI applications" path={MEP.uiApplications} exportName="ui-apps" />
            </div>
          )}
          {tab === 'tenant' && (
            <div className="space-y-3">
              <DataView title="Current model version" path={MEP.currentModelVersion} exportName="model-version" />
              <DataView title="Tenant data model" path={MEP.tenantModel} exportName="tenant-model" />
            </div>
          )}
        </div>
      )}
    </ModulePage>
  );
}
