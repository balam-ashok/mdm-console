import { Navigate, Route, Routes } from 'react-router-dom';
import { useSession } from './lib/session.jsx';
import Login from './pages/Login.jsx';
import Layout from './components/Layout.jsx';
import Monitor from './pages/Monitor.jsx';
import Search from './pages/Search.jsx';
import Entity360 from './pages/Entity360.jsx';
import RecordEdit from './pages/RecordEdit.jsx';
import AddSourceRecord from './pages/AddSourceRecord.jsx';
import PendingData from './pages/PendingData.jsx';
import Jobs from './pages/Jobs.jsx';
import ApiExplorer from './pages/ApiExplorer.jsx';

export default function App() {
  const { conn } = useSession();
  if (!conn) return <Login />;
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Monitor />} />
        <Route path="/search" element={<Search />} />
        <Route path="/entity/:domain/:id" element={<Entity360 />} />
        <Route path="/entity/:domain/:id/edit" element={<RecordEdit />} />
        <Route path="/entity/:domain/:id/add-source" element={<AddSourceRecord />} />
        <Route path="/pending" element={<PendingData />} />
        <Route path="/jobs" element={<Jobs />} />
        <Route path="/api-explorer" element={<ApiExplorer />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
