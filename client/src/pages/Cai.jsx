import { useState } from 'react';
import { MEP } from '../lib/endpoints.js';
import ModulePage from '../components/ModulePage.jsx';
import DataView from '../components/DataView.jsx';
import { Icon } from '../components/ui.jsx';

const TABS = [
  { id: 'processes', label: 'Process Instances', icon: 'account_tree' },
  { id: 'apis', label: 'API Dashboard', icon: 'api' },
];

function Processes() {
  const [mdmOnly, setMdmOnly] = useState(true);
  const [start, setStart] = useState(0);
  const PAGE = 100;
  return (
    <DataView title="CAI process instances" subtitle={mdmOnly ? 'MDM workflows only (p_StandardWorkflow, validation, sync-to-master…)' : 'All processes'}
      path={MEP.caiProcesses(start, PAGE, mdmOnly)} extract={(d) => d?.process || []} exportName="cai-processes"
      toolbar={<>
        <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={mdmOnly} onChange={(e) => { setStart(0); setMdmOnly(e.target.checked); }} />MDM only</label>
        <button className="btn-secondary" disabled={start === 0} onClick={() => setStart((s) => Math.max(0, s - PAGE))}><Icon name="chevron_left" /></button>
        <span className="text-xs text-slate-500">{start + 1}–{start + PAGE}</span>
        <button className="btn-secondary" onClick={() => setStart((s) => s + PAGE)}><Icon name="chevron_right" /></button>
      </>}
      columns={[
        { key: 'processId', label: 'PID' }, { key: 'title', label: 'Title' }, { key: 'name', label: 'Process' },
        { key: 'state', label: 'State' }, { key: 'started', label: 'Started' }, { key: 'ended', label: 'Ended' },
        { key: 'tenantContext', label: 'Tenant' },
      ]} />
  );
}

export default function Cai() {
  return (
    <ModulePage icon="account_tree" title="CAI" subtitle="Workflow & process monitor" tabs={TABS}>
      {(tab) => (tab === 'processes' ? <Processes /> : <DataView title="Published APIs" path={MEP.caiApiDashboard} exportName="cai-apis" />)}
    </ModulePage>
  );
}
