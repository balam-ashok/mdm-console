import { MEP } from '../lib/endpoints.js';
import ModulePage from '../components/ModulePage.jsx';
import DataView from '../components/DataView.jsx';

const TABS = [
  { id: 'connections', label: 'Connections', icon: 'cable' },
  { id: 'app', label: 'App Connections', icon: 'apps' },
  { id: 'service', label: 'Service Connectors', icon: 'settings_input_component' },
];

export default function CaiConnectors() {
  return (
    <ModulePage icon="cable" title="CAI Connectors" subtitle="Connections used by integrations" tabs={TABS}>
      {(tab) => (tab === 'connections'
        ? <DataView title="Connections" path={MEP.connections()} exportName="connections"
          columns={[{ key: 'name', label: 'Name' }, { key: 'type', label: 'Type' }, { key: 'runtimeEnvironmentId', label: 'Runtime' }, { key: 'description', label: 'Description' }, { key: 'updatedBy', label: 'Updated by' }, { key: 'updateTime', label: 'Updated' }]} />
        : tab === 'app' ? <DataView title="CAI app connections" path={MEP.frsDocuments('AI_CONNECTION')} exportName="app-connections"
          columns={[{ key: 'name', label: 'Name' }, { key: 'documentState', label: 'State' }, { key: 'description', label: 'Description' }, { key: 'lastUpdatedBy', label: 'Updated by' }, { key: 'lastUpdatedTime', label: 'Updated' }]} />
        : <DataView title="Service connectors" path={MEP.frsDocuments('AI_SERVICE_CONNECTOR')} exportName="service-connectors"
          columns={[{ key: 'name', label: 'Name' }, { key: 'documentState', label: 'State' }, { key: 'description', label: 'Description' }, { key: 'lastUpdatedBy', label: 'Updated by' }, { key: 'lastUpdatedTime', label: 'Updated' }]} />)}
    </ModulePage>
  );
}
