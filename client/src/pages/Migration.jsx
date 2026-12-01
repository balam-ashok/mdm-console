import { useState } from 'react';
import { getConnection } from '../lib/api.js';
import { MEP } from '../lib/endpoints.js';
import ModulePage from '../components/ModulePage.jsx';
import DataView from '../components/DataView.jsx';
import RequestPreview from '../components/RequestPreview.jsx';
import { Icon, Notice, ErrorBox, Spinner } from '../components/ui.jsx';

const TABS = [
  { id: 'exports', label: 'Export Jobs', icon: 'archive' },
  { id: 'new', label: 'New Export', icon: 'add_box' },
];

/** Download a binary export package through the proxy. */
async function downloadPackage(id, setErr, setBusy) {
  const c = getConnection();
  setBusy(id);
  try {
    const r = await fetch(MEP.exportPackage(id), { headers: { 'x-infa-target-pod': c.podHost, 'x-infa-target-region': c.region, 'x-infa-session': c.sessionId, Accept: 'application/zip, */*' } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const blob = await r.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `export-${id}.zip`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  } catch (e) { setErr(`Package download failed: ${e.message}`); } finally { setBusy(null); }
}

function Exports() {
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(null);
  const [logId, setLogId] = useState(null);
  return (
    <div className="space-y-3">
      {err && <ErrorBox>{err}</ErrorBox>}
      <DataView title="Export jobs" path={MEP.exportJobs} exportName="exports"
        columns={[
          { key: 'name', label: 'Name' }, { key: 'status.state', label: 'State' }, { key: 'createTime', label: 'Created' },
          { key: 'createdBy', label: 'By' },
          { key: 'actions', label: '', render: (r) => (
            <span className="flex gap-2" onClick={(e) => e.stopPropagation()}>
              <button className="text-xs text-brand-700 hover:underline dark:text-brand-300" onClick={() => setLogId(r.id)}>Log</button>
              <button className="text-xs text-brand-700 hover:underline dark:text-brand-300" onClick={() => downloadPackage(r.id, setErr, setBusy)}>
                {busy === r.id ? <Spinner /> : 'Package'}
              </button>
            </span>) },
        ]} />
      {logId && <DataView title={`Export log · ${logId}`} path={MEP.exportLog(logId)} exportName={`export-log-${logId}`} />}
    </div>
  );
}

function NewExport() {
  const [ids, setIds] = useState('');
  const [name, setName] = useState(`mdm-export-${new Date().toISOString().slice(0, 10)}`);
  const [deps, setDeps] = useState(true);
  const [open, setOpen] = useState(false);
  const body = { name, objects: ids.split(/[\s,]+/).filter(Boolean).map((id) => ({ id, includeDependencies: deps })) };
  return (
    <div className="space-y-3">
      <Notice tone="info">Creates an IDMC export package (the same as Explore → Export). Get asset IDs from <b>Inventory</b>. Import the downloaded package into the target org.</Notice>
      <div className="card space-y-3 p-4">
        <div><label className="label">Export name</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div><label className="label">Asset IDs (one per line or comma separated)</label><textarea rows={6} className="input font-mono text-xs" value={ids} onChange={(e) => setIds(e.target.value)} /></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={deps} onChange={(e) => setDeps(e.target.checked)} />Include dependencies</label>
        <button className="btn-primary" disabled={!body.objects.length} onClick={() => setOpen(true)}><Icon name="archive" />Review export ({body.objects.length})</button>
      </div>
      <RequestPreview open={open} onClose={() => setOpen(false)} title="Create export package" icon="archive" method="POST" path={MEP.exportJobs} body={body} executeLabel="Start export" />
    </div>
  );
}

export default function Migration() {
  return (
    <ModulePage icon="sync_alt" title="Migration" subtitle="Move assets between orgs" tabs={TABS}>
      {(tab) => (tab === 'exports' ? <Exports /> : <NewExport />)}
    </ModulePage>
  );
}
