import { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api.js';
import { MEP } from '../lib/endpoints.js';
import { flatten } from '../lib/json.js';
import ModulePage from '../components/ModulePage.jsx';
import DataView, { extractRows } from '../components/DataView.jsx';
import { Icon, Spinner, ErrorBox, Empty, JsonView } from '../components/ui.jsx';

const TABS = [
  { id: 'roles', label: 'Roles & RBAC', icon: 'shield' },
  { id: 'inspector', label: 'Access Inspector', icon: 'person_search' },
  { id: 'rules', label: 'RBAC Rules', icon: 'gavel' },
  { id: 'users', label: 'Users', icon: 'group' },
];

const roleName = (r) => (typeof r === 'string' ? r : r?.name || r?.roleName || r?.id || r?.roleId || '');

/** Turn a permissions JSON into a grid: rows = object path, columns = privilege, value = granted? */
export function permissionGrid(perm) {
  const flat = flatten(perm || {});
  const rows = new Map();
  const cols = new Set();
  for (const [path, v] of Object.entries(flat)) {
    const parts = path.split('.');
    const last = parts.pop();
    if (typeof v === 'boolean') {
      const key = parts.join('.') || '(root)';
      if (!rows.has(key)) rows.set(key, {});
      rows.get(key)[last] = v;
      cols.add(last);
    } else if (typeof v === 'string' && /^(READ|CREATE|UPDATE|DELETE|MERGE|UNMERGE|SEARCH|EXPORT|VIEW|EDIT|ALL)$/i.test(v)) {
      const key = parts.join('.').replace(/\[\d+\]$/, '') || '(root)';
      if (!rows.has(key)) rows.set(key, {});
      rows.get(key)[v.toUpperCase()] = true;
      cols.add(v.toUpperCase());
    }
  }
  return { rows: [...rows.entries()], cols: [...cols] };
}

function Grid({ perm, filter = '' }) {
  const { rows, cols } = useMemo(() => permissionGrid(perm), [perm]);
  const shown = rows.filter(([k]) => !filter || k.toLowerCase().includes(filter.toLowerCase()));
  const granted = shown.reduce((n, [, r]) => n + Object.values(r).filter(Boolean).length, 0);
  const total = shown.length * cols.length;
  if (!rows.length) return <div className="p-3"><div className="mb-2 text-xs text-slate-500">No privilege flags recognised; raw permissions:</div><JsonView value={perm} maxHeight="28rem" /></div>;
  return (
    <div>
      <div className="px-3 py-2 text-xs text-slate-500">{granted} of {total} granted</div>
      <div className="max-h-[32rem] overflow-auto">
        <table className="w-full text-xs">
          <thead className="sticky top-0"><tr><th className="th">Object / field</th>{cols.map((c) => <th key={c} className="th text-center">{c}</th>)}</tr></thead>
          <tbody>
            {shown.map(([k, r]) => (
              <tr key={k} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td className="td break-all font-mono !text-xs">{k}</td>
                {cols.map((c) => (
                  <td key={c} className="td text-center">
                    {r[c] === undefined ? <span className="text-slate-300">·</span>
                      : r[c] ? <Icon name="check_circle" size={16} className="text-emerald-600" /> : <Icon name="cancel" size={16} className="text-red-400" />}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Roles() {
  const [list, setList] = useState(null);
  const [sel, setSel] = useState(null);
  const [perm, setPerm] = useState(null);
  const [q, setQ] = useState('');
  const [f, setF] = useState('');
  useEffect(() => { api(MEP.roles).then(setList); }, []);
  useEffect(() => {
    if (!sel) return;
    setPerm(null);
    api(MEP.roleBusinessEntity(sel)).then(setPerm);
  }, [sel]);
  const roles = list?.ok ? extractRows(list.data).map(roleName).filter(Boolean)
    .concat(Array.isArray(list.data) && typeof list.data[0] === 'string' ? list.data : []) : [];
  const uniq = [...new Set(roles)].filter((r) => r.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
      <div className="card max-h-[70vh] overflow-y-auto">
        <div className="sticky top-0 border-b border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900">
          <input className="input" placeholder={`Filter ${uniq.length} roles…`} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {!list ? <div className="p-4"><Spinner /></div> : !list.ok ? <div className="p-2"><ErrorBox>{list.error}</ErrorBox></div>
          : uniq.length === 0 ? <Empty title="No roles" /> : uniq.map((r) => (
            <button key={r} onClick={() => setSel(r)} className={`block w-full truncate px-3 py-2 text-left text-sm ${sel === r ? 'bg-brand-50 font-medium text-brand-800 dark:bg-brand-900/40 dark:text-brand-200' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'}`}>
              <Icon name="badge" size={16} className="mr-1.5 text-slate-400" />{r}
            </button>
          ))}
      </div>
      <div className="card min-w-0">
        {!sel ? <Empty icon="shield" title="Pick a role">See which business entities and fields it can read, create, update or delete.</Empty> : (
          <>
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3 dark:border-slate-800">
              <span className="font-semibold">{sel}</span><span className="text-xs text-slate-500">Role × field permissions</span>
              <input className="input ml-auto !w-64" placeholder="Filter objects / fields…" value={f} onChange={(e) => setF(e.target.value)} />
            </div>
            {!perm ? <div className="p-6"><Spinner /></div> : !perm.ok ? <div className="p-3"><ErrorBox>{perm.error}</ErrorBox></div> : <Grid perm={perm.data} filter={f} />}
          </>
        )}
      </div>
    </div>
  );
}

/** Why can this user see/edit this field? user → roles → role permissions. */
function Inspector() {
  const [user, setUser] = useState('');
  const [entity, setEntity] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  async function run(e) {
    e.preventDefault();
    if (!user.trim()) return;
    setBusy(true);
    setResult(null);
    const u = await api(`/saas/public/core/v3/users?q=userName==${encodeURIComponent(user.trim())}`);
    if (!u.ok) { setResult({ error: u.error }); setBusy(false); return; }
    const found = extractRows(u.data)[0] || (Array.isArray(u.data) ? u.data[0] : null);
    if (!found) { setResult({ error: `No user named ${user}` }); setBusy(false); return; }
    const roles = (found.roles || []).map((r) => r.roleName || r.name || r).filter(Boolean);
    const perms = await Promise.all(roles.map(async (r) => ({ role: r, res: await api(MEP.roleBusinessEntity(r)) })));
    setResult({ user: found, roles, perms });
    setBusy(false);
  }

  return (
    <div className="space-y-4">
      <form onSubmit={run} className="card flex flex-wrap items-end gap-3 p-3">
        <div><label className="label">User name</label><input className="input !w-72" value={user} onChange={(e) => setUser(e.target.value)} placeholder="user@company.com" /></div>
        <div><label className="label">Filter object / field (optional)</label><input className="input !w-64" value={entity} onChange={(e) => setEntity(e.target.value)} placeholder="e.g. c360.organization or email" /></div>
        <button className="btn-primary" disabled={busy}>{busy ? <Spinner /> : <Icon name="person_search" />}Inspect</button>
        <p className="text-xs text-slate-500">Walks user → roles → role permissions, so you can see which role grants each privilege.</p>
      </form>
      {result?.error && <ErrorBox>{result.error}</ErrorBox>}
      {result?.user && (
        <>
          <div className="card flex flex-wrap items-center gap-3 p-3 text-sm">
            <Icon name="person" className="text-brand-600" />
            <span className="font-semibold">{result.user.userName}</span>
            <span className="text-slate-500">{[result.user.firstName, result.user.lastName].filter(Boolean).join(' ')}</span>
            <span className="ml-auto flex flex-wrap gap-1">{result.roles.map((r) => <span key={r} className="chip bg-brand-50 text-brand-800 dark:bg-brand-900/40 dark:text-brand-200">{r}</span>)}</span>
          </div>
          {result.perms.length === 0 && <Empty title="This user has no roles" />}
          {result.perms.map(({ role, res }) => (
            <div key={role} className="card">
              <div className="border-b border-slate-200 px-3 py-2 font-semibold dark:border-slate-800"><Icon name="badge" size={16} className="mr-1 text-slate-400" />{role}</div>
              {res.ok ? <Grid perm={res.data} filter={entity} /> : <div className="p-3"><ErrorBox>{res.error}</ErrorBox></div>}
            </div>
          ))}
        </>
      )}
    </div>
  );
}

function Users() {
  const [q, setQ] = useState('');
  const [applied, setApplied] = useState('');
  return (
    <DataView title="Platform users" path={MEP.users(0, applied)} exportName="users"
      toolbar={<form onSubmit={(e) => { e.preventDefault(); setApplied(q.trim()); }} className="flex gap-1">
        <input className="input !w-56" placeholder="Server search: user name" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn-secondary">Find</button>
      </form>}
      columns={[
        { key: 'userName', label: 'User name' },
        { key: 'firstName', label: 'First' },
        { key: 'lastName', label: 'Last' },
        { key: 'email', label: 'Email' },
        { key: 'state', label: 'State' },
        { key: 'roles', label: 'Roles', render: (r) => (r.roles || []).map((x) => x.roleName || x.name || x).join(', ') || '—' },
        { key: 'lastLoginTime', label: 'Last login' },
      ]} />
  );
}

export default function Security() {
  return (
    <ModulePage icon="admin_panel_settings" title="Security" subtitle="Roles, permissions and users" tabs={TABS}>
      {(tab) => (tab === 'roles' ? <Roles /> : tab === 'inspector' ? <Inspector />
        : tab === 'rules' ? <DataView title="RBAC / ABAC rules" path={MEP.abacRules} exportName="abac-rules" />
        : <Users />)}
    </ModulePage>
  );
}
