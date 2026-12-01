import { Navigate, Route, Routes } from 'react-router-dom';
import { useSession } from './lib/session.jsx';
import Login from './pages/Login.jsx';
import Layout from './components/Layout.jsx';
import Home from './pages/Home.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Security from './pages/Security.jsx';
import Jobs from './pages/Jobs.jsx';
import DataModel from './pages/DataModel.jsx';
import Vader from './pages/Vader.jsx';
import Trust from './pages/Trust.jsx';
import Search from './pages/Search.jsx';
import Entity360 from './pages/Entity360.jsx';
import RecordEdit from './pages/RecordEdit.jsx';
import AddSourceRecord from './pages/AddSourceRecord.jsx';
import CdiDeps from './pages/CdiDeps.jsx';
import Migration from './pages/Migration.jsx';
import Inventory from './pages/Inventory.jsx';
import Pipelines from './pages/Pipelines.jsx';
import Monitor from './pages/Monitor.jsx';
import Cai from './pages/Cai.jsx';
import CaiConnectors from './pages/CaiConnectors.jsx';
import Admin from './pages/Admin.jsx';
import PendingData from './pages/PendingData.jsx';
import ApiExplorer from './pages/ApiExplorer.jsx';
import R360 from './pages/R360.jsx';
import Settings from './pages/Settings.jsx';

export default function App() {
  const { conn } = useSession();
  if (!conn) return <Login />;
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/security" element={<Security />} />
        <Route path="/jobs" element={<Jobs />} />
        <Route path="/datamodel" element={<DataModel />} />
        <Route path="/vader" element={<Vader />} />
        <Route path="/trust" element={<Trust />} />
        <Route path="/entity" element={<Search />} />
        <Route path="/entity/:domain/:id" element={<Entity360 />} />
        <Route path="/entity/:domain/:id/edit" element={<RecordEdit />} />
        <Route path="/entity/:domain/:id/add-source" element={<AddSourceRecord />} />
        <Route path="/cdi-deps" element={<CdiDeps />} />
        <Route path="/migration" element={<Migration />} />
        <Route path="/inventory" element={<Inventory />} />
        <Route path="/pipelines" element={<Pipelines />} />
        <Route path="/monitor" element={<Monitor />} />
        <Route path="/cai" element={<Cai />} />
        <Route path="/cai-connectors" element={<CaiConnectors />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/pending" element={<PendingData />} />
        <Route path="/api" element={<ApiExplorer />} />
        <Route path="/r360" element={<R360 />} />
        <Route path="/settings" element={<Settings />} />
        {/* old paths */}
        <Route path="/search" element={<Navigate to="/entity" replace />} />
        <Route path="/api-explorer" element={<Navigate to="/api" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
