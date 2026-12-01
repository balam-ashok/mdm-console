import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSession, defaultDomain } from '../lib/session.jsx';
import { Icon } from './ui.jsx';

/** Header box: jump straight to a record by business ID or entity ID. */
export default function QuickLookup() {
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
  };

  return (
    <form onSubmit={go} className="flex min-w-0 max-w-xl flex-1 items-center rounded-md border border-slate-300 bg-slate-50 focus-within:ring-2 focus-within:ring-brand-500/40 dark:border-slate-700 dark:bg-slate-800">
      <select value={domain} onChange={(e) => setDomain(e.target.value)} aria-label="Domain"
        className="max-w-[9rem] shrink-0 truncate border-r border-slate-300 bg-transparent py-1.5 pl-2 pr-6 text-xs font-medium focus:outline-none dark:border-slate-700">
        {domains.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
      </select>
      <Icon name="search" className="ml-2 text-slate-400" />
      <input value={value} onChange={(e) => setValue(e.target.value)} placeholder="Open record by business ID or entity ID…"
        className="min-w-0 flex-1 bg-transparent px-2 py-1.5 text-sm focus:outline-none" />
    </form>
  );
}
