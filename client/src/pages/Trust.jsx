import { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api.js';
import { MEP } from '../lib/endpoints.js';
import { flattenFields } from '../lib/model.js';
import { fmtVal, isObj } from '../lib/json.js';
import { useSession, defaultDomain } from '../lib/session.jsx';
import ModulePage, { DomainSelect, StatCard } from '../components/ModulePage.jsx';
import DataView, { extractRows } from '../components/DataView.jsx';
import { Icon, Spinner, ErrorBox, Empty, JsonView } from '../components/ui.jsx';

const TABS = [
  { id: 'sources', label: 'Source Systems', icon: 'storage' },
  { id: 'config', label: 'Trust Config', icon: 'tune' },
  { id: 'matrix', label: 'Trust Matrix', icon: 'grid_on' },
  { id: 'match', label: 'Match Model', icon: 'join_inner' },
];

/** Pull per-source trust settings out of a field definition, whatever the key names are. */
function trustOf(field) {
  const t = field.raw?.trust || field.raw?.trustSettings || field.raw?.trustConfig || field.raw?.sourceTrust;
  if (!t) return null;
  const list = Array.isArray(t) ? t : Array.isArray(t.sources) ? t.sources : Array.isArray(t.sourceSystems) ? t.sourceSystems : null;
  if (list) {
    const m = {};
    for (const s of list) {
      const name = s.sourceSystem || s.source || s.name || s.id;
      if (name) m[name] = s.trustScore ?? s.maxTrust ?? s.score ?? s.trust ?? s.rank ?? true;
    }
    return m;
  }
  return isObj(t) ? t : { value: t };
}

function TrustConfig({ matrix }) {
  const { domains } = useSession();
  const [be, setBe] = useState(defaultDomain(domains));
  const [res, setRes] = useState(null);
  useEffect(() => { setRes(null); api(MEP.beMetadata(be)).then(setRes); }, [be]);
  const fields = useMemo(() => (res?.ok ? flattenFields(res.data) : []), [res]);
  const trusted = fields.filter((f) => f.trust || trustOf(f));
  const sources = useMemo(() => [...new Set(trusted.flatMap((f) => Object.keys(trustOf(f) || {})))], [trusted]);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2"><DomainSelect value={be} onChange={setBe} /></div>
      {!res ? <div className="card flex justify-center p-10"><Spinner /></div> : !res.ok ? <ErrorBox>{res.error}</ErrorBox> : (
        <>
          <div className="flex flex-wrap gap-2">
            <StatCard label="Fields" value={fields.filter((f) => !f.group).length} icon="list" />
            <StatCard label="Trust-enabled" value={trusted.length} icon="verified" tone="green" />
            <StatCard label="Sources in trust" value={sources.length} icon="storage" tone="blue" />
          </div>
          {trusted.length === 0 ? <div className="card"><Empty icon="verified" title="No trust-enabled fields found in this entity's metadata" /></div>
            : matrix ? (
              <div className="card overflow-auto">
                <table className="w-full text-xs">
                  <thead><tr><th className="th">Field</th>{sources.map((s) => <th key={s} className="th text-center font-mono">{s}</th>)}</tr></thead>
                  <tbody>
                    {trusted.map((f) => {
                      const t = trustOf(f) || {};
                      return (
                        <tr key={f.path}>
                          <td className="td font-mono !text-xs">{f.path}</td>
                          {sources.map((s) => {
                            const v = t[s];
                            const n = typeof v === 'number' ? v : null;
                            return (
                              <td key={s} className="td text-center" style={n != null ? { background: `rgba(37,158,147,${Math.min(1, n / 100) * 0.6})` } : undefined}>
                                {v === undefined ? <span className="text-slate-300">·</span> : fmtVal(v)}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <DataView title="Trust-enabled fields" rowsOverride={trusted.map((f) => ({ field: f.path, label: f.label, type: fmtVal(f.type), trust: fmtVal(trustOf(f) ?? f.trust), raw: f.raw }))}
                columns={[{ key: 'field', label: 'Field' }, { key: 'label', label: 'Label' }, { key: 'type', label: 'Type' }, { key: 'trust', label: 'Trust settings' }]}
                renderExpanded={(r) => <JsonView value={r.raw} maxHeight="20rem" />} exportName={`${be}-trust`} />
            )}
        </>
      )}
    </div>
  );
}

function Sources() {
  const [sel, setSel] = useState(null);
  const [detail, setDetail] = useState(null);
  useEffect(() => { if (!sel) return; setDetail(null); api(MEP.provider(sel)).then(setDetail); }, [sel]);
  return (
    <div className="space-y-3">
      <DataView title="Source systems / providers" path={MEP.providers} exportName="providers"
        extract={(d) => extractRows(d)}
        onRowClick={(r) => setSel(r.name || r.id || r.guid)} />
      {sel && (
        <div className="card">
          <div className="border-b border-slate-200 px-3 py-2 font-semibold dark:border-slate-800">Provider · <span className="font-mono">{sel}</span></div>
          <div className="p-3">{!detail ? <Spinner /> : detail.ok ? <JsonView value={detail.data} maxHeight="30rem" /> : <ErrorBox>{detail.error}</ErrorBox>}</div>
        </div>
      )}
    </div>
  );
}

export default function Trust() {
  return (
    <ModulePage icon="verified" title="Trust Scores" subtitle="Per-field source contribution and match" tabs={TABS}>
      {(tab) => (tab === 'sources' ? <Sources /> : tab === 'config' ? <TrustConfig /> : tab === 'matrix' ? <TrustConfig matrix />
        : <DataView title="Match model configuration" path={MEP.matchConfig} exportName="match-config" />)}
    </ModulePage>
  );
}
