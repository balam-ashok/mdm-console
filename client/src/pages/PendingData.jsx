import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSession, defaultDomain } from '../lib/session.jsx';
import ChangeListPanel from '../components/ChangeListPanel.jsx';
import { Icon, PageHeader, Empty } from '../components/ui.jsx';

export default function PendingData() {
  const { domains } = useSession();
  const navigate = useNavigate();
  const [clInput, setClInput] = useState('');
  const [open, setOpen] = useState([]);
  const [domain, setDomain] = useState(defaultDomain(domains));
  const [bid, setBid] = useState('');

  const add = (e) => {
    e.preventDefault();
    const ids = clInput.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean);
    if (ids.length) setOpen((x) => [...new Set([...ids, ...x])]);
    setClInput('');
  };

  return (
    <div>
      <PageHeader icon="pending_actions" title="Pending Data"
        subtitle="Review, promote or abandon pending change lists. Each operation shows the exact request first." />

      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        <form className="card p-4" onSubmit={add}>
          <label className="label">Change list ID(s)</label>
          <div className="flex gap-2">
            <input className="input font-mono" value={clInput} onChange={(e) => setClInput(e.target.value)} placeholder="Paste one or more IDs, comma separated" />
            <button className="btn-primary shrink-0"><Icon name="open_in_new" />Open</button>
          </div>
          <p className="mt-2 text-xs text-slate-500">You can find the ID on the approval task in the MDM inbox or in the record's pending changes.</p>
        </form>
        <form className="card p-4" onSubmit={(e) => { e.preventDefault(); if (bid.trim()) navigate(`/entity/${encodeURIComponent(domain)}/${encodeURIComponent(bid.trim())}`); }}>
          <label className="label">Or start from the master record</label>
          <div className="flex gap-2">
            <select className="input !w-44" value={domain} onChange={(e) => setDomain(e.target.value)}>
              {domains.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
            </select>
            <input className="input font-mono" value={bid} onChange={(e) => setBid(e.target.value)} placeholder="Business ID" />
            <button className="btn-secondary shrink-0"><Icon name="arrow_forward" /></button>
          </div>
          <p className="mt-2 text-xs text-slate-500">The 360 view's Pending tab lists change lists found on the record.</p>
        </form>
      </div>

      {open.length === 0 ? (
        <div className="card"><Empty icon="task_alt" title="No change list open">Open a change list by ID to see its changed attributes and act on it.</Empty></div>
      ) : (
        <div className="space-y-4">
          {open.map((id) => (
            <div key={id} className="relative">
              <button className="absolute -right-2 -top-2 z-10 rounded-full bg-white p-0.5 shadow dark:bg-slate-800" onClick={() => setOpen((x) => x.filter((y) => y !== id))} title="Close">
                <Icon name="close" size={16} />
              </button>
              <ChangeListPanel changeListId={id} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
