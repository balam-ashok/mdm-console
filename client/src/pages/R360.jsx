import { useState } from 'react';
import { MEP } from '../lib/endpoints.js';
import ModulePage from '../components/ModulePage.jsx';
import DataView from '../components/DataView.jsx';
import RequestPreview from '../components/RequestPreview.jsx';
import { Icon, Notice } from '../components/ui.jsx';

const TABS = [
  { id: 'model', label: 'Model Export', icon: 'schema' },
  { id: 'data', label: 'Data Export', icon: 'list_alt' },
  { id: 'codelists', label: 'Code Lists', icon: 'format_list_bulleted' },
];

function DataExport() {
  const [open, setOpen] = useState(false);
  const [codelist, setCodelist] = useState('');
  const body = { codelists: codelist ? codelist.split(/[\s,]+/).filter(Boolean) : [], format: 'JSON' };
  return (
    <div className="space-y-3">
      <Notice tone="info">Exports Reference 360 code values. Enter code list IDs, or leave blank to export everything you can access. Adjust the payload if your R360 release expects a different shape.</Notice>
      <div className="card flex flex-wrap items-end gap-2 p-3">
        <div className="min-w-[20rem] flex-1"><label className="label">Code list IDs (optional)</label><input className="input font-mono text-xs" value={codelist} onChange={(e) => setCodelist(e.target.value)} /></div>
        <button className="btn-primary" onClick={() => setOpen(true)}><Icon name="download" />Review export request</button>
      </div>
      <RequestPreview open={open} onClose={() => setOpen(false)} title="R360 data export" icon="list_alt" method="POST" path={MEP.rdmDataExport} body={body} executeLabel="Export" />
    </div>
  );
}

export default function R360() {
  return (
    <ModulePage icon="library_books" title="R360" subtitle="Reference 360 (RDM)" tabs={TABS}>
      {(tab) => (tab === 'model' ? <DataView title="R360 model export" path={MEP.rdmModelExport} exportName="r360-model" />
        : tab === 'data' ? <DataExport />
        : <DataView title="Reference entities / code lists" path={MEP.frsDocuments('MDM_REFERENCE_ENTITY')} exportName="code-lists"
          columns={[{ key: 'name', label: 'Name' }, { key: 'documentState', label: 'State' }, { key: 'description', label: 'Description' }, { key: 'lastUpdatedBy', label: 'Updated by' }, { key: 'lastUpdatedTime', label: 'Updated' }]} />)}
    </ModulePage>
  );
}
