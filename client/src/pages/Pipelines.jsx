import ModulePage from '../components/ModulePage.jsx';
import DataView from '../components/DataView.jsx';
import { MEP } from '../lib/endpoints.js';

const TABS = [
  { id: 'di', label: 'DI Assets per Entity', icon: 'hub' },
  { id: 'mappings', label: 'Provider Mappings', icon: 'route' },
  { id: 'jobs', label: 'Job Definitions', icon: 'description' },
  { id: 'taskflows', label: 'Taskflow Status', icon: 'alt_route' },
];

export default function Pipelines() {
  return (
    <ModulePage icon="hub" title="Pipelines" subtitle="How data gets into and out of each business entity" tabs={TABS}>
      {(tab) => (tab === 'di' ? <DataView title="Data integration assets behind business entities" path={MEP.diAssets} exportName="di-assets" />
        : tab === 'mappings' ? <DataView title="Provider ↔ entity field mappings" path={MEP.mappings} exportName="mappings" />
        : tab === 'jobs' ? <DataView title="MDM job definitions (ingress / egress / match / merge)" path={MEP.jobDefinitions} exportName="job-definitions" />
        : <DataView title="Taskflow run status" path={MEP.taskflowStatus} exportName="taskflow-status" />)}
    </ModulePage>
  );
}
