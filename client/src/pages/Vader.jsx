import { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api.js';
import { MEP } from '../lib/endpoints.js';
import { fmtVal, download } from '../lib/json.js';
import { useSession, defaultDomain } from '../lib/session.jsx';
import ModulePage, { DomainSelect, StatCard } from '../components/ModulePage.jsx';
import DataView from '../components/DataView.jsx';
import RequestPreview from '../components/RequestPreview.jsx';
import { Icon, Spinner, ErrorBox, Empty, JsonView, Notice } from '../components/ui.jsx';

const TABS = [
  { id: 'rules', label: 'Rules', icon: 'rule' },
  { id: 'scenarios', label: 'Scenario Groups', icon: 'account_tree' },
  { id: 'plugins', label: 'Enrichment Plugins', icon: 'extension' },
  { id: 'sandbox', label: 'Validate Sandbox', icon: 'science' },
];

const ruleName = (r) => r?.name || r?.ruleName || r?.id || r?.guid || '(unnamed)';
const ruleGroup = (r) => r?.group || r?.ruleGroup || r?.scenarioGroup || r?.scenario || r?.category || 'Ungrouped';
const ruleType = (r) => r?.type || r?.ruleType || r?.kind || '';
const ruleOrder = (r) => r?.order ?? r?.sequence ?? r?.executionOrder ?? r?.priority ?? null;

/** Rules grouped like the execution tree: group → rules in order. */
function RuleTree({ rules, title, icon, tone }) {
  const [open, setOpen] = useState(null);
  const [q, setQ] = useState('');
  const groups = useMemo(() => {
    const g = {};
    for (const r of rules) {
      if (q && !JSON.stringify(r).toLowerCase().includes(q.toLowerCase())) continue;
      (g[ruleGroup(r)] ||= []).push(r);
    }
    for (const k of Object.keys(g)) g[k].sort((a, b) => (ruleOrder(a) ?? 1e9) - (ruleOrder(b) ?? 1e9));
    return g;
  }, [rules, q]);

  return (
    <div className="card">
      <div className="flex items-center gap-2 border-b border-slate-200 p-3 dark:border-slate-800">
        <Icon name={icon} className={tone} /><span className="font-semibold">{title}</span>
        <span className="text-xs text-slate-500">{rules.length} rules · {Object.keys(groups).length} groups</span>
        <input className="input ml-auto !w-56" placeholder="Filter rules…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {rules.length === 0 ? <Empty icon="rule" title="No rules" /> : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {Object.entries(groups).map(([g, list]) => (
            <div key={g} className="p-3">
              <div className="mb-1.5 flex items-center gap-2 font-mono text-xs font-semibold text-slate-600 dark:text-slate-300">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />Group: {g}<span className="font-sans font-normal text-slate-400">{list.length}</span>
              </div>
              {list.map((r, i) => {
                const key = `${g}-${ruleName(r)}-${i}`;
                return (
                  <div key={key} className="ml-3">
                    <button onClick={() => setOpen(open === key ? null : key)} className="flex w-full items-center gap-2 rounded px-2 py-1 text-left font-mono text-xs hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <span className="text-slate-300">└</span>
                      {ruleOrder(r) != null && <span className="w-6 text-right text-slate-400">{ruleOrder(r)}</span>}
                      <span className="font-medium text-slate-800 dark:text-slate-100">{ruleName(r)}</span>
                      {ruleType(r) && <span className="chip bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">{fmtVal(ruleType(r))}</span>}
                      {r.enabled === false && <span className="chip bg-red-100 text-red-700">disabled</span>}
                      <span className="ml-auto truncate font-sans text-slate-400">{r.description || r.message || ''}</span>
                    </button>
                    {open === key && <div className="ml-6 mt-1"><JsonView value={r} maxHeight="22rem" /></div>}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Rules() {
  const { domains } = useSession();
  const [be, setBe] = useState(defaultDomain(domains));
  const [res, setRes] = useState(null);
  useEffect(() => { setRes(null); api(MEP.vaderRules(be)).then(setRes); }, [be]);
  const d = res?.ok ? res.data || {} : {};
  const validation = Array.isArray(d['mdm-business-entity']) ? d['mdm-business-entity'] : Array.isArray(d) ? d : [];
  const enrichment = Array.isArray(d['mdm-enrichment']) ? d['mdm-enrichment'] : [];
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <DomainSelect value={be} onChange={setBe} />
        {res?.ok && <button className="btn-secondary text-xs" onClick={() => download(`vader-${be}.json`, JSON.stringify(res.data, null, 2))}><Icon name="download" size={16} />Rules JSON</button>}
        {res && <span className="font-mono text-[11px] text-slate-400">{res.status} · {res.latencyMs} ms</span>}
      </div>
      {!res ? <div className="card flex justify-center p-10"><Spinner /></div> : !res.ok ? <ErrorBox title="Could not load Vader rules">{res.error}</ErrorBox> : (
        <>
          <div className="flex flex-wrap gap-2">
            <StatCard label="Validation rules" value={validation.length} icon="rule" tone="blue" />
            <StatCard label="Enrichment rules" value={enrichment.length} icon="auto_fix_high" tone="green" />
          </div>
          <div className="grid gap-4 xl:grid-cols-2">
            <RuleTree rules={validation} title="Validation (mdm-business-entity)" icon="rule" tone="text-sky-600" />
            <RuleTree rules={enrichment} title="Enrichment (mdm-enrichment)" icon="auto_fix_high" tone="text-emerald-600" />
          </div>
        </>
      )}
    </div>
  );
}

function Plugins() {
  const [id, setId] = useState('');
  const [body, setBody] = useState('{}');
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  async function run(e) {
    e.preventDefault();
    setBusy(true);
    setRes(await api(MEP.enrichmentPlugin(id.trim()), { method: 'POST', body: body || '{}' }));
    setBusy(false);
  }
  return (
    <div className="space-y-3">
      <Notice tone="info">Enter an enrichment rule / plugin ID from the Rules tab to read its plugin configuration.</Notice>
      <form onSubmit={run} className="card flex flex-wrap items-end gap-2 p-3">
        <div><label className="label">Plugin / rule ID</label><input className="input !w-80 font-mono" value={id} onChange={(e) => setId(e.target.value)} /></div>
        <div className="min-w-[16rem] flex-1"><label className="label">Request body</label><input className="input font-mono text-xs" value={body} onChange={(e) => setBody(e.target.value)} /></div>
        <button className="btn-primary" disabled={!id.trim() || busy}>{busy ? <Spinner /> : <Icon name="extension" />}Load config</button>
      </form>
      {res && (res.ok ? <JsonView value={res.data} maxHeight="36rem" /> : <ErrorBox>{res.error}</ErrorBox>)}
    </div>
  );
}

function Sandbox() {
  const { domains } = useSession();
  const [be, setBe] = useState(defaultDomain(domains));
  const [open, setOpen] = useState(false);
  const template = {
    operations: [{ method: 'create', resource: 'entity', businessEntity: be, payload: { name: 'Sandbox test record' } }],
  };
  return (
    <div className="space-y-3">
      <Notice tone="info">
        Send a record to the persist <b>preview</b> endpoint to see which validation and enrichment rules fire, without saving anything.
        Edit the payload to match your entity's fields. The payload format follows the MDM UI's internal API, so adjust it if your release expects a different shape.
      </Notice>
      <div className="card flex flex-wrap items-center gap-2 p-3">
        <DomainSelect value={be} onChange={setBe} />
        <button className="btn-primary" onClick={() => setOpen(true)}><Icon name="science" />Open sandbox request</button>
      </div>
      <RequestPreview open={open} onClose={() => setOpen(false)} title="Validate sandbox (preview, no save)" icon="science"
        method="POST" path={MEP.persistPreview} body={template} executeLabel="Run preview" />
    </div>
  );
}

export default function Vader() {
  return (
    <ModulePage icon="rule" title="Vader" subtitle="Validation & enrichment debugger" tabs={TABS}>
      {(tab) => (tab === 'rules' ? <Rules /> : tab === 'scenarios'
        ? <DataView title="Scenario groups" path={MEP.scenarioGroups} exportName="scenario-groups" />
        : tab === 'plugins' ? <Plugins /> : <Sandbox />)}
    </ModulePage>
  );
}
