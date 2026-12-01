import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { EP } from '../lib/endpoints.js';
import { useEntity, loadSourceRecords } from '../lib/useEntity.js';
import { recordIds, recordLabel, groupBySystem } from '../lib/mdm.js';
import { stripSystem, parseJson, fmtVal, isObj } from '../lib/json.js';
import { useSession } from '../lib/session.jsx';
import RequestPreview from '../components/RequestPreview.jsx';
import { Icon, JsonEditor, PageHeader, Spinner, ErrorBox, Notice, Kv } from '../components/ui.jsx';

const Step = ({ n, title, children }) => (
  <div className="card p-4">
    <div className="mb-3 flex items-center gap-2">
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-700 text-xs font-semibold text-white">{n}</span>
      <h2 className="font-semibold">{title}</h2>
    </div>
    {children}
  </div>
);

export default function AddSourceRecord() {
  const { domain, id: businessId } = useParams();
  const { domainLabel } = useSession();
  const { res, record, loading } = useEntity(domain, businessId);
  const [sources, setSources] = useState(null);
  const [sourceSystem, setSourceSystem] = useState('');
  const [customSystem, setCustomSystem] = useState(false);
  const [pkey, setPkey] = useState('');
  const [picked, setPicked] = useState(new Set());
  const [text, setText] = useState('{}');
  const [touched, setTouched] = useState(false);
  const [keyCheck, setKeyCheck] = useState(null);
  const [checking, setChecking] = useState(false);
  const [preview, setPreview] = useState(false);
  const [result, setResult] = useState(null);
  const [refresh, setRefresh] = useState(0);

  const master = useMemo(() => (record ? stripSystem(record) : {}), [record]);
  const masterIds = record ? recordIds(record) : {};
  const fields = Object.keys(master);

  useEffect(() => {
    let cancel = false;
    loadSourceRecords(domain, businessId).then((s) => {
      if (cancel) return;
      setSources(s);
      const systems = Object.keys(groupBySystem(s.members || []));
      setSourceSystem((cur) => cur || systems.find((x) => x !== 'c360.default.system') || systems[0] || '');
    });
    return () => { cancel = true; };
  }, [domain, businessId, refresh]);

  // Compose JSON from picked fields until the user edits it by hand
  useEffect(() => {
    if (touched) return;
    const body = {};
    for (const f of fields) if (picked.has(f)) body[f] = master[f];
    setText(JSON.stringify(body, null, 2));
  }, [picked, master, touched]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setKeyCheck(null); }, [sourceSystem, pkey]);

  const groups = groupBySystem(sources?.members || []);
  const systems = Object.keys(groups);
  const existsOnMaster = !!(sourceSystem && pkey && groups[sourceSystem]?.some((m) => String(m.sourcePKey) === pkey.trim()));
  const operation = existsOnMaster ? 'UPDATE' : 'CREATE';

  const parsed = parseJson(text);
  const problems = [];
  const warnings = [];
  if (!sourceSystem.trim()) problems.push('Choose a source system.');
  if (!pkey.trim()) problems.push('Enter a source key (sourcePKey).');
  if (!parsed.ok) problems.push(`Payload is not valid JSON: ${parsed.error}`);
  else if (!isObj(parsed.value)) problems.push('Payload must be a JSON object.');
  else {
    if (!Object.keys(parsed.value).length) problems.push('Payload is empty. Select at least one field.');
    if (parsed.value._meta) warnings.push('Payload contains _meta. System fields are usually rejected; consider removing it.');
    if (parsed.value.businessId && parsed.value.businessId !== businessId) problems.push(`Payload businessId (${parsed.value.businessId}) does not match the target master (${businessId}).`);
  }
  if (keyCheck?.otherMaster) problems.push(`Source key ${sourceSystem}/${pkey} already belongs to a different master (${keyCheck.otherMaster}).`);
  if (keyCheck?.entityMismatch) problems.push(`Source key resolves to entity type ${keyCheck.entityMismatch}, not ${domain}.`);
  if (sourceSystem === 'c360.default.system') warnings.push('c360.default.system is normally reserved for user edits in the MDM UI.');

  async function checkKey() {
    setChecking(true);
    const r = await api(EP.entityBySource(domain, sourceSystem.trim(), pkey.trim()));
    const out = { status: r.status };
    if (r.ok && r.data) {
      const rec = r.data.$root || r.data;
      const ids = recordIds(rec);
      out.found = true;
      out.businessId = ids.businessId;
      if (ids.businessId && ids.businessId !== businessId) out.otherMaster = ids.businessId;
      if (ids.entityType && ids.entityType !== domain) out.entityMismatch = ids.entityType;
    } else if (r.status === 404) {
      out.found = false;
    } else {
      out.error = r.error;
    }
    setKeyCheck(out);
    setChecking(false);
  }

  const toggle = (f) => { setTouched(false); setPicked((s) => { const n = new Set(s); n.has(f) ? n.delete(f) : n.add(f); return n; }); };
  const back = `/entity/${encodeURIComponent(domain)}/${encodeURIComponent(businessId)}`;

  if (loading && !res) return <div className="flex justify-center py-20"><Spinner className="h-6 w-6" /></div>;
  if (res && !res.ok) return <ErrorBox title="Could not load the master record">{res.error}</ErrorBox>;

  const summary = (
    <div className="grid gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50 sm:grid-cols-3">
      <Kv label="Operation"><span className={`chip ${operation === 'CREATE' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>{operation}</span></Kv>
      <Kv label="Master">{recordLabel(record) || businessId}</Kv>
      <Kv label="Business ID" mono>{businessId}</Kv>
      <Kv label="Source system" mono>{sourceSystem}</Kv>
      <Kv label="Source key" mono>{pkey}</Kv>
      <Kv label="Fields">{parsed.ok && isObj(parsed.value) ? Object.keys(parsed.value).length : 0}</Kv>
    </div>
  );

  return (
    <div>
      <Link to={back} className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><Icon name="arrow_back" size={16} />Back to 360 view</Link>
      <PageHeader icon="add_box" title="Add Source Record"
        subtitle={`Attach a source contribution to ${recordLabel(record) || businessId} (${domainLabel(domain)} · ${businessId}).`} />

      {result?.ok && (
        <div className="mb-4"><Notice tone="ok">Source record {operation === 'CREATE' ? 'created' : 'updated'}. Source keys below were refreshed. <Link className="font-semibold underline" to={back}>Open 360 view</Link></Notice></div>
      )}

      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <Step n={1} title="Source system and key">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label">Source system</label>
                {customSystem || systems.length === 0 ? (
                  <input className="input font-mono" value={sourceSystem} onChange={(e) => setSourceSystem(e.target.value)} placeholder="e.g. SAP_ECC" />
                ) : (
                  <select className="input font-mono" value={sourceSystem} onChange={(e) => setSourceSystem(e.target.value)}>
                    {systems.map((s) => <option key={s}>{s}</option>)}
                  </select>
                )}
                {systems.length > 0 && (
                  <button className="mt-1 text-xs text-brand-700 dark:text-brand-300" onClick={() => setCustomSystem(!customSystem)}>
                    {customSystem ? 'Pick from existing systems' : 'Use a different source system'}
                  </button>
                )}
              </div>
              <div>
                <label className="label">Source key (sourcePKey)</label>
                <div className="flex gap-2">
                  <input className="input font-mono" value={pkey} onChange={(e) => setPkey(e.target.value)} />
                  <button className="btn-secondary shrink-0" onClick={checkKey} disabled={!sourceSystem || !pkey.trim() || checking} title="Look the key up in MDM">
                    {checking ? <Spinner /> : <Icon name="fact_check" />}Check
                  </button>
                </div>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
              Will run as:
              <span className={`chip ${operation === 'CREATE' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>{operation}</span>
              <span className="text-slate-500">{operation === 'CREATE' ? 'This key is not yet a source of this master.' : 'This key already contributes to this master; its values will be updated.'}</span>
            </div>
            {keyCheck && (
              <div className="mt-2">
                {keyCheck.error ? <ErrorBox title="Key check failed">{keyCheck.error}</ErrorBox>
                  : keyCheck.otherMaster || keyCheck.entityMismatch ? null
                  : keyCheck.found ? <Notice tone="ok">Key exists and belongs to this master.</Notice>
                  : <Notice tone="info">Key not found in MDM. A new source record will be created and linked to {businessId}.</Notice>}
              </div>
            )}
          </Step>

          <Step n={2} title="Pick fields from the master">
            {fields.length === 0 ? <div className="text-sm text-slate-500">The master has no editable fields.</div> : (
              <>
                <div className="mb-2 flex gap-2">
                  <button className="btn-secondary text-xs" onClick={() => { setTouched(false); setPicked(new Set(fields)); }}>Select all</button>
                  <button className="btn-secondary text-xs" onClick={() => { setTouched(false); setPicked(new Set()); }}>Clear</button>
                </div>
                <div className="grid max-h-72 gap-1 overflow-y-auto sm:grid-cols-2">
                  {fields.map((f) => (
                    <label key={f} className="flex items-start gap-2 rounded px-2 py-1 text-sm hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <input type="checkbox" className="mt-1" checked={picked.has(f)} onChange={() => toggle(f)} />
                      <span className="min-w-0"><span className="font-mono text-xs">{f}</span>
                        <span className="block truncate text-xs text-slate-500">{fmtVal(master[f]).slice(0, 80)}</span></span>
                    </label>
                  ))}
                </div>
              </>
            )}
          </Step>

          <Step n={3} title="Review and edit the source record JSON">
            <JsonEditor value={text} onChange={(v) => { setTouched(true); setText(v); }} rows={16} />
            {touched && <button className="text-xs text-brand-700 dark:text-brand-300" onClick={() => setTouched(false)}>Discard manual edits and rebuild from selected fields</button>}
          </Step>

          <div className="space-y-2">
            {problems.map((p) => <ErrorBox key={p} title="Fix before submitting">{p}</ErrorBox>)}
            {warnings.map((w) => <Notice key={w} tone="warn">{w}</Notice>)}
          </div>
          <div className="flex justify-end">
            <button className="btn-success" disabled={problems.length > 0} onClick={() => setPreview(true)}><Icon name="fact_check" />Review &amp; submit</button>
          </div>
        </div>

        <aside className="space-y-4">
          <div className="card p-4">
            <div className="mb-2 flex items-center gap-2 font-semibold"><Icon name="account_tree" className="text-brand-600" />Existing source keys</div>
            {!sources ? <Spinner /> : !sources.ok ? <ErrorBox>{sources.error}</ErrorBox> : systems.length === 0 ? (
              <div className="text-sm text-slate-500">No source records found for this master.</div>
            ) : (
              <div className="space-y-3">
                {systems.map((s) => (
                  <div key={s}>
                    <div className="mb-1 flex items-center justify-between font-mono text-xs font-semibold">{s}<span className="font-sans font-normal text-slate-400">{groups[s].length}</span></div>
                    <div className="flex flex-wrap gap-1">
                      {groups[s].map((m) => (
                        <button key={m.sourcePKey} onClick={() => { setSourceSystem(s); setCustomSystem(false); setPkey(String(m.sourcePKey)); }}
                          className={`rounded border px-1.5 py-0.5 font-mono text-[11px] ${s === sourceSystem && String(m.sourcePKey) === pkey ? 'border-brand-500 bg-brand-50 dark:bg-brand-900/40' : 'border-slate-200 hover:border-slate-400 dark:border-slate-700'}`}
                          title="Use this key (update)">{m.sourcePKey}</button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="card p-4 text-sm">
            <div className="mb-2 font-semibold">Target master</div>
            <div className="grid gap-2">
              <Kv label="Name">{recordLabel(record)}</Kv>
              <Kv label="Business ID" mono>{businessId}</Kv>
              <Kv label="Entity ID" mono>{masterIds.entityId}</Kv>
              <Kv label="Entity type" mono>{domain}</Kv>
            </div>
          </div>
        </aside>
      </div>

      <RequestPreview open={preview} onClose={() => setPreview(false)} title={`${operation === 'CREATE' ? 'Create' : 'Update'} source record`} icon="add_box" tone="success"
        description="Confirm the details below. The payload can still be edited before sending."
        summary={summary} method="POST" path={EP.addSourceRecord(domain, sourceSystem.trim(), pkey.trim(), businessId)} body={text}
        validate={(t) => {
          const p = parseJson(t);
          if (p.ok && p.value?.businessId && p.value.businessId !== businessId) return { error: `businessId in payload does not match ${businessId}.` };
          return null;
        }}
        executeLabel={operation === 'CREATE' ? 'Create source record' : 'Update source record'}
        onDone={(r) => { setResult(r); if (r.ok) setRefresh((x) => x + 1); }} />
    </div>
  );
}
