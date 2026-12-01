import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSession, defaultDomain } from '../lib/session.jsx';
import { Icon } from './ui.jsx';

/** Jump straight to a record by business ID or entity ID. */
export default function QuickLookup({ onDone }) {
  const { domains } = useSession();
  const [domain, setDomain] = useState(defaultDomain(domains));
  const [value, setValue] = useState('');
  const navigate = useNavigate();

  const go = (e) => {
    e.preventDefault();
    const v = value.trim();
    if (!v) return;
    const byEntityId = /^[0-9a-f]{16,}$/i.test(v);
    navigate(`/entity/${encodeURIComponent(domain)}/${encodeURIComponent(v)}${byEntityId ? '?by=entityId' : ''}`);
    setValue('');
    onDone?.();
  };

  return (
    <form onSubmit={go} className="flex items-center rounded-md border border-slate-300 bg-white focus-within:ring-2 focus-within:ring-brand-500/40 dark:border-slate-700 dark:bg-slate-900">
      <select value={domain} onChange={(e) => setDomain(e.target.value)} aria-label="Domain"
        className="max-w-[10rem] shrink-0 truncate border-r border-slate-300 bg-transparent py-2 pl-2 pr-6 text-sm font-medium focus:outline-none dark:border-slate-700">
        {domains.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
      </select>
      <Icon name="search" className="ml-2 text-slate-400" />
      <input autoFocus value={value} onChange={(e) => setValue(e.target.value)} placeholder="Business ID or entity ID…"
        className="min-w-0 flex-1 bg-transparent px-2 py-2 text-sm focus:outline-none" />
      <button className="btn-primary m-1">Open</button>
    </form>
  );
}
