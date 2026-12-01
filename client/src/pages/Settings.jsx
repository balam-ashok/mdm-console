import { useSession } from '../lib/session.jsx';
import { useSettings, setSettings, resetSettings } from '../lib/settings.js';
import { MODULES } from '../lib/modules.js';
import ModulePage from '../components/ModulePage.jsx';
import { Icon, Kv } from '../components/ui.jsx';

export default function Settings() {
  const s = useSettings();
  const { conn, domains } = useSession();
  const toggle = (id) => setSettings({ hiddenModules: s.hiddenModules.includes(id) ? s.hiddenModules.filter((x) => x !== id) : [...s.hiddenModules, id] });

  return (
    <ModulePage icon="settings" title="Settings" subtitle="Saved in this browser only"
      actions={<button className="btn-secondary" onClick={resetSettings}><Icon name="restart_alt" />Reset to defaults</button>}>
      <div className="grid gap-4 xl:grid-cols-2">
        <div className="card space-y-4 p-4">
          <h2 className="font-semibold">Preferences</h2>
          <div>
            <label className="label">Default business entity</label>
            <select className="input" value={s.defaultDomain} onChange={(e) => setSettings({ defaultDomain: e.target.value })}>
              {domains.map((d) => <option key={d.id} value={d.id}>{d.label} ({d.id})</option>)}
            </select>
          </div>
          <div>
            <label className="label">Live monitor refresh (seconds)</label>
            <select className="input" value={s.pollInterval} onChange={(e) => setSettings({ pollInterval: Number(e.target.value) })}>
              {[10, 20, 30, 60, 120].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Exclude users from Dashboard &amp; Monitor</label>
            <input className="input" value={s.excludeUsers} onChange={(e) => setSettings({ excludeUsers: e.target.value })} placeholder="batch users, comma separated" />
          </div>
        </div>

        <div className="card space-y-3 p-4">
          <h2 className="font-semibold">Connection</h2>
          <div className="grid grid-cols-2 gap-3">
            <Kv label="User">{conn.username || '(session ID login)'}</Kv>
            <Kv label="Org">{conn.orgName || '—'}</Kv>
            <Kv label="Org ID" mono>{conn.orgId}</Kv>
            <Kv label="Region" mono>{conn.region}</Kv>
            <Kv label="Pod" mono>{conn.podHost}</Kv>
            <Kv label="Connected">{new Date(conn.connectedAt).toLocaleString()}</Kv>
          </div>
          <p className="text-xs text-slate-500">The session ID is never written to storage. Settings on this page are UI preferences only.</p>
        </div>

        <div className="card p-4 xl:col-span-2">
          <h2 className="mb-3 font-semibold">Modules in the top bar</h2>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {MODULES.filter((m) => !['home', 'settings'].includes(m.id)).map((m) => (
              <label key={m.id} className="flex items-center gap-2 rounded-md border border-slate-200 px-3 py-2 text-sm dark:border-slate-700">
                <input type="checkbox" checked={!s.hiddenModules.includes(m.id)} onChange={() => toggle(m.id)} />
                <Icon name={m.icon} size={16} className="text-brand-600" />{m.label}
              </label>
            ))}
          </div>
        </div>
      </div>
    </ModulePage>
  );
}
