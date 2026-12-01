import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { EP, DEFAULT_SOURCE_SYSTEM } from '../lib/endpoints.js';
import { useEntity } from '../lib/useEntity.js';
import { recordLabel } from '../lib/mdm.js';
import { diff, minimalPatch, stripSystem, parseJson } from '../lib/json.js';
import { useSession } from '../lib/session.jsx';
import RequestPreview from '../components/RequestPreview.jsx';
import DiffTable from '../components/DiffTable.jsx';
import { Icon, JsonEditor, PageHeader, Spinner, ErrorBox, Notice } from '../components/ui.jsx';

export default function RecordEdit() {
  const { domain, id } = useParams();
  const { domainLabel } = useSession();
  const { res, record, loading, reload } = useEntity(domain, id);
  const original = useMemo(() => (record ? stripSystem(record) : null), [record]);
  const [text, setText] = useState('');
  const [mode, setMode] = useState('PATCH');
  const [sourceSystem, setSourceSystem] = useState(DEFAULT_SOURCE_SYSTEM);
  const [preview, setPreview] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (original) setText(JSON.stringify(original, null, 2));
  }, [original]);

  const parsed = parseJson(text);
  const edited = parsed.ok ? parsed.value : null;
  const rows = useMemo(() => (edited && original ? diff(original, edited) : []), [original, edited]);
  const body = edited && original ? (mode === 'PATCH' ? minimalPatch(original, edited) : edited) : null;
  const back = `/entity/${encodeURIComponent(domain)}/${encodeURIComponent(id)}`;

  if (loading && !res) return <div className="flex justify-center py-20"><Spinner className="h-6 w-6" /></div>;
  if (res && !res.ok) return <ErrorBox title="Could not load record">{res.error}</ErrorBox>;

  return (
    <div>
      <Link to={back} className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><Icon name="arrow_back" size={16} />Back to 360 view</Link>
      <PageHeader icon="edit_note" title={`Edit ${recordLabel(record) || id}`}
        subtitle={`${domainLabel(domain)} · business ID ${id}. Change the JSON on the left; the diff and payload update as you type.`}
        actions={<>
          <button className="btn-secondary" onClick={() => original && setText(JSON.stringify(original, null, 2))}><Icon name="restart_alt" />Reset</button>
          <button className="btn-primary" disabled={!parsed.ok || rows.length === 0} onClick={() => setPreview(true)}><Icon name="preview" />Review request ({rows.length})</button>
        </>} />

      {done && (
        <div className="mb-4">
          <Notice tone="ok">Update sent. The record was re-fetched below. If your org uses approval workflows, the change may sit in a pending change list until it is promoted. <Link className="font-semibold underline" to={back}>Open 360 view</Link></Notice>
        </div>
      )}

      <div className="mb-4 card flex flex-wrap items-end gap-4 p-3">
        <div>
          <label className="label">Method</label>
          <div className="flex rounded-md bg-slate-100 p-0.5 text-sm dark:bg-slate-800">
            {['PATCH', 'PUT'].map((m) => (
              <button key={m} onClick={() => setMode(m)} className={`rounded px-3 py-1 font-medium ${mode === m ? 'bg-white shadow-sm dark:bg-slate-900' : 'text-slate-500'}`}>{m}</button>
            ))}
          </div>
        </div>
        <div className="min-w-[16rem] flex-1">
          <label className="label">Source system for the update</label>
          <input className="input font-mono" value={sourceSystem} onChange={(e) => setSourceSystem(e.target.value)} />
        </div>
        <p className="max-w-md text-xs text-slate-500">
          {mode === 'PATCH' ? 'PATCH sends only the top-level fields you changed (whole field groups for nested changes).' : 'PUT sends the full record body shown on the left.'}
        </p>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <div className="card p-3">
          <div className="label">Record JSON (system fields removed)</div>
          <JsonEditor value={text} onChange={setText} rows={30} />
        </div>
        <div className="space-y-4">
          <div className="card p-3">
            <div className="label">Field-by-field diff</div>
            <DiffTable rows={rows} />
          </div>
          <div className="card p-3">
            <div className="label">{mode} payload</div>
            <pre className="max-h-80 overflow-auto rounded-md bg-slate-950 p-3 font-mono text-xs text-slate-200">{body ? JSON.stringify(body, null, 2) : '—'}</pre>
          </div>
        </div>
      </div>

      <RequestPreview open={preview} onClose={() => setPreview(false)} title={`${mode} master record`} icon="edit"
        description="Check the URL and payload. You can still edit the payload before sending."
        summary={<DiffTable rows={rows} />}
        method={mode} path={EP.entityPatch(domain, id, sourceSystem)} body={body}
        onDone={(r) => { if (r.ok) { setDone(true); reload(); } }} />
    </div>
  );
}
