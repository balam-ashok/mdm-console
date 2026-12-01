import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MEP, OBJECT_TYPES } from '../lib/endpoints.js';
import ModulePage from '../components/ModulePage.jsx';
import DataView from '../components/DataView.jsx';
import { Icon, Empty } from '../components/ui.jsx';

const refCols = [{ key: 'path', label: 'Path' }, { key: 'name', label: 'Name' }, { key: 'documentType', label: 'Type' }, { key: 'type', label: 'Kind' }, { key: 'id', label: 'ID' }];

export default function CdiDeps() {
  const [params, setParams] = useSearchParams();
  const id = params.get('id') || '';
  const name = params.get('name') || '';
  const [type, setType] = useState('TASKFLOW');
  const [pick, setPick] = useState('');
  const select = (r) => setParams({ id: r.id, name: r.path || r.name || '' });

  return (
    <ModulePage icon="device_hub" title="CDI Deps" subtitle="What an asset uses, and what uses it">
      <div className="grid gap-4 xl:grid-cols-[minmax(320px,420px)_1fr]">
        <div className="space-y-3">
          <form className="card flex gap-2 p-3" onSubmit={(e) => { e.preventDefault(); if (pick.trim()) setParams({ id: pick.trim(), name: '' }); }}>
            <input className="input font-mono text-xs" placeholder="Asset ID (or pick below)" value={pick} onChange={(e) => setPick(e.target.value)} />
            <button className="btn-primary shrink-0">Go</button>
          </form>
          <DataView title="Pick an asset" path={MEP.objects(0, type ? `type=='${type}'` : '')} extract={(d) => d?.objects || []}
            toolbar={<select className="input !w-44" value={type} onChange={(e) => setType(e.target.value)}>{OBJECT_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>}
            columns={[{ key: 'path', label: 'Path' }, { key: 'type', label: 'Type' }]} onRowClick={select} exportName="assets" />
        </div>
        <div className="space-y-3">
          {!id ? <div className="card"><Empty icon="device_hub" title="Pick an asset">Choose a taskflow, mapping or business entity to see its dependency chain.</Empty></div> : (
            <>
              <div className="card flex items-center gap-2 p-3">
                <Icon name="adjust" className="text-brand-600" /><span className="font-semibold">{name || 'Asset'}</span>
                <span className="font-mono text-xs text-slate-500">{id}</span>
              </div>
              <DataView title="Uses (depends on)" path={MEP.objectRefs(id, 'uses')} columns={refCols} onRowClick={select} exportName={`${id}-uses`} />
              <DataView title="Used by" path={MEP.objectRefs(id, 'usedBy')} columns={refCols} onRowClick={select} exportName={`${id}-usedby`} />
            </>
          )}
        </div>
      </div>
    </ModulePage>
  );
}
