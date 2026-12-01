import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { MEP, OBJECT_TYPES } from '../lib/endpoints.js';
import ModulePage, { StatCard } from '../components/ModulePage.jsx';
import DataView from '../components/DataView.jsx';
import { Icon, Spinner, ErrorBox } from '../components/ui.jsx';

const MAX = 2000;

/** Page through /core/v3/objects (200 at a time) up to MAX objects. */
export async function loadObjects(q = '', max = MAX) {
  const all = [];
  let count = null;
  for (let skip = 0; skip < max; skip += 200) {
    const r = await api(MEP.objects(skip, q));
    if (!r.ok) return { ok: false, error: r.error, objects: all };
    const list = Array.isArray(r.data?.objects) ? r.data.objects : [];
    if (typeof r.data?.count === 'number') count = r.data.count;
    all.push(...list);
    if (list.length < 200) break;
  }
  return { ok: true, objects: all, count };
}

export default function Inventory() {
  const navigate = useNavigate();
  const [type, setType] = useState('');
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(false);
  const [byType, setByType] = useState(null);

  const load = useCallback(async () => {
    setBusy(true);
    setState(await loadObjects(type ? `type=='${type}'` : ''));
    setBusy(false);
  }, [type]);
  useEffect(() => { load(); }, [load]);

  const counts = useMemo(() => {
    const c = {};
    for (const o of state?.objects || []) c[o.type] = (c[o.type] || 0) + 1;
    return Object.entries(c).sort((a, b) => b[1] - a[1]);
  }, [state]);

  useEffect(() => { if (!type && state?.ok) setByType(counts); }, [counts, type, state]);
  const label = (t) => OBJECT_TYPES.find(([v]) => v === t)?.[1] || t;

  return (
    <ModulePage icon="inventory_2" title="Inventory" subtitle="Every asset in the org">
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <StatCard label="All assets" value={state?.count ?? state?.objects?.length} icon="apps" onClick={() => setType('')} active={!type} />
          {(byType || []).slice(0, 7).map(([t, n]) => <StatCard key={t} label={label(t)} value={n} icon="category" onClick={() => setType(t)} active={type === t} />)}
        </div>
        {state && !state.ok && <ErrorBox>{state.error}</ErrorBox>}
        {busy && !state ? <div className="card flex justify-center p-10"><Spinner /></div> : (
          <DataView title={type ? label(type) : 'All assets'} subtitle={state?.objects?.length >= MAX ? `First ${MAX} shown — narrow by type` : undefined}
            rowsOverride={state?.objects || []} exportName={`inventory-${type || 'all'}`}
            toolbar={<>
              <select className="input !w-56" value={type} onChange={(e) => setType(e.target.value)}>
                {OBJECT_TYPES.map(([v, l]) => <option key={v} value={v}>{l}{v ? ` (${v})` : ''}</option>)}
              </select>
              <button className="btn-secondary" onClick={load} disabled={busy}>{busy ? <Spinner /> : <Icon name="refresh" />}</button>
            </>}
            columns={[
              { key: 'path', label: 'Path' }, { key: 'type', label: 'Type' }, { key: 'description', label: 'Description' },
              { key: 'updatedBy', label: 'Updated by' }, { key: 'updateTime', label: 'Updated' },
              { key: 'deps', label: '', render: (r) => <button className="text-xs font-medium text-brand-700 hover:underline dark:text-brand-300" onClick={(e) => { e.stopPropagation(); navigate(`/cdi-deps?id=${encodeURIComponent(r.id)}&name=${encodeURIComponent(r.path || '')}`); }}>Dependencies →</button> },
            ]} />
        )}
      </div>
    </ModulePage>
  );
}
