import { useSearchParams } from 'react-router-dom';
import { useSession } from '../lib/session.jsx';
import { Icon } from './ui.jsx';

/**
 * Standard module frame: title on the left, section tabs on the right (kept in ?tab=).
 * children is a function (tabId) => node, or a node when there are no tabs.
 */
export default function ModulePage({ icon, title, subtitle, tabs, actions, children }) {
  const [params, setParams] = useSearchParams();
  const active = tabs?.find((t) => t.id === params.get('tab'))?.id || tabs?.[0]?.id;
  const setTab = (id) => setParams((p) => { const n = new URLSearchParams(p); n.set('tab', id); return n; }, { replace: true });

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
        <Icon name={icon} size={26} className="text-brand-700 dark:text-brand-400" />
        <h1 className="text-2xl font-semibold">{title}</h1>
        {subtitle && <span className="text-xs text-slate-500">· {subtitle}</span>}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {actions}
          {tabs && (
            <div className="flex flex-wrap gap-0.5 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
              {tabs.map((t) => (
                <button key={t.id} onClick={() => setTab(t.id)}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-medium ${active === t.id ? 'bg-white shadow-sm dark:bg-slate-900' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}>
                  {t.icon && <Icon name={t.icon} size={16} />}{t.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      {typeof children === 'function' ? children(active) : children}
    </div>
  );
}

export function DomainSelect({ value, onChange, className = '' }) {
  const { domains } = useSession();
  return (
    <select className={`input !w-56 ${className}`} value={value} onChange={(e) => onChange(e.target.value)} aria-label="Business entity">
      {domains.map((d) => <option key={d.id} value={d.id}>{d.label} ({d.id})</option>)}
    </select>
  );
}

export function StatCard({ label, value, tone = 'slate', icon, onClick, active }) {
  const tones = {
    slate: 'text-slate-700 dark:text-slate-200', green: 'text-emerald-600', red: 'text-red-600', amber: 'text-amber-600', blue: 'text-sky-600',
  };
  return (
    <button type="button" onClick={onClick} disabled={!onClick}
      className={`card flex min-w-[8rem] items-center gap-3 p-3 text-left ${onClick ? 'hover:border-brand-400' : 'cursor-default'} ${active ? 'ring-2 ring-brand-500/50' : ''}`}>
      {icon && <Icon name={icon} size={22} className={tones[tone]} />}
      <div>
        <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{label}</div>
        <div className={`text-xl font-semibold tabular-nums ${tones[tone]}`}>{value ?? '…'}</div>
      </div>
    </button>
  );
}
