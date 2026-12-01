import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { EP } from '../lib/endpoints.js';
import { TERMINAL_CL_STATES, fmtDate } from '../lib/mdm.js';
import { fmtVal } from '../lib/json.js';
import RequestPreview from './RequestPreview.jsx';
import { Icon, Spinner, ErrorBox, JsonView, Notice, Kv } from './ui.jsx';

export const CL_OPERATIONS = [
  { id: 'review', label: 'Review', icon: 'rate_review', tone: 'primary',
    description: 'Moves the change list from its starting state into review.' },
  { id: 'promote', label: 'Promote', icon: 'publish', tone: 'success',
    description: 'Applies the pending changes to the master record and closes the change list.' },
  { id: 'abandon', label: 'Abandon', icon: 'delete_forever', tone: 'danger', confirmWord: 'ABANDON',
    description: 'Discards the pending changes. The master record stays as it is and the approval task is closed. This cannot be undone.' },
];

export const changeListBody = (op, changeListId) => ({
  operations: [{ method: op, resource: 'changelist', payload: {} }],
  changeListId,
});

const OP_LABEL = { N: 'NEW', U: 'UPDATED', D: 'DELETED', R: 'REMOVED' };
const isInternal = (attr) => /\._(cm|meta)[.[]/.test(attr) || /\.trust\./.test(attr);

function attributesOf(cl) {
  const list = cl?.changedAttributes || cl?.attributes || cl?.changes || cl?.details?.attributes || [];
  return Array.isArray(list) ? list : [];
}
const statusOf = (cl) => cl?.status || cl?.state || cl?.changeListStatus || cl?.workflowStatus || null;

/**
 * Shows one change list and lets the user Review / Promote / Abandon it.
 * Each operation opens a request preview with an editable payload.
 */
export default function ChangeListPanel({ changeListId, onChanged }) {
  const [res, setRes] = useState(null);
  const [loading, setLoading] = useState(false);
  const [op, setOp] = useState(null);
  const [showInternal, setShowInternal] = useState(false);
  const [showRaw, setShowRaw] = useState(false);

  const load = useCallback(async () => {
    if (!changeListId) return;
    setLoading(true);
    setRes(await api(EP.changelist(changeListId)));
    setLoading(false);
  }, [changeListId]);

  useEffect(() => { load(); }, [load]);

  const cl = res?.ok ? res.data : null;
  const status = statusOf(cl);
  const open = !status || !TERMINAL_CL_STATES.has(String(status).toUpperCase());
  const attrs = attributesOf(cl);
  const visible = showInternal ? attrs : attrs.filter((a) => !isInternal(String(a?.attribute ?? '')));

  const validate = (text) => {
    try {
      const b = JSON.parse(text);
      if (!b || typeof b !== 'object' || Array.isArray(b)) return { error: 'The body must be a JSON object.' };
      if (b.changeListId !== changeListId) {
        return { warning: `changeListId in the body (${JSON.stringify(b.changeListId)}) is not this change list (${changeListId}).` };
      }
      if (!Array.isArray(b.operations) || !b.operations.length) return { error: 'operations[] is required.' };
    } catch { /* handled by editor */ }
    return null;
  };

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/40">
        <Icon name="pending_actions" className="text-amber-600" />
        <div className="min-w-0">
          <div className="text-xs text-slate-500">Change list</div>
          <div className="truncate font-mono text-sm">{changeListId}</div>
        </div>
        {status && (
          <span className={`chip ${open ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300' : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'}`}>{status}</span>
        )}
        <div className="ml-auto flex flex-wrap gap-2">
          {CL_OPERATIONS.map((o) => (
            <button key={o.id} onClick={() => setOp(o)} disabled={!cl || !open}
              className={o.tone === 'danger' ? 'btn-danger' : o.tone === 'success' ? 'btn-success' : 'btn-primary'}
              title={!open ? `Change list is ${status}` : o.description}>
              <Icon name={o.icon} />{o.label}
            </button>
          ))}
          <button className="btn-secondary" onClick={load} disabled={loading}>{loading ? <Spinner /> : <Icon name="refresh" />}</button>
        </div>
      </div>

      <div className="space-y-3 p-4">
        {res && !res.ok && <ErrorBox title="Could not load change list">{res.error}</ErrorBox>}
        {loading && !res && <Spinner />}
        {cl && (
          <>
            <div className="grid gap-3 sm:grid-cols-4">
              <Kv label="Created by">{cl.createdBy || cl.creator || '—'}</Kv>
              <Kv label="Created">{fmtDate(cl.createdDate || cl.createDate)}</Kv>
              <Kv label="Last update">{fmtDate(cl.lastUpdateDate || cl.updatedDate)}</Kv>
              <Kv label="Entity" mono>{cl.businessEntity || cl.entityType || cl.entityId || '—'}</Kv>
            </div>
            {!open && <Notice tone="info">This change list is {status}. No further operations are available.</Notice>}

            <div className="overflow-hidden rounded-md border border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-800/50">
                Changed attributes ({visible.length}{!showInternal && attrs.length > visible.length ? ` · ${attrs.length - visible.length} internal hidden` : ''})
                {attrs.length > visible.length || showInternal ? (
                  <button className="ml-auto normal-case text-brand-700 dark:text-brand-300" onClick={() => setShowInternal(!showInternal)}>
                    {showInternal ? 'Hide internal' : 'Show internal (_cm / trust / _meta)'}
                  </button>
                ) : null}
              </div>
              {visible.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs text-slate-500">No changed attributes in the response. Check the raw JSON below.</div>
              ) : (
                <table className="w-full table-fixed font-mono text-xs">
                  <thead><tr><th className="th w-[34%]">Attribute</th><th className="th w-24">Op</th><th className="th">Previous</th><th className="th">New</th></tr></thead>
                  <tbody>
                    {visible.map((a, i) => (
                      <tr key={i}>
                        <td className="td break-all !text-xs">{String(a.attribute ?? a.path ?? '').replace(/^\$\.payload\./, '')}</td>
                        <td className="td !text-xs">{OP_LABEL[a.operation] || a.operation || '—'}</td>
                        <td className="td break-all !text-xs text-red-700 dark:text-red-400">{fmtVal(a.previousValue ?? a.oldValue ?? a.before)}</td>
                        <td className="td break-all !text-xs text-emerald-700 dark:text-emerald-400">{fmtVal(a.newValue ?? a.value ?? a.after)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
            <button className="text-xs text-brand-700 dark:text-brand-300" onClick={() => setShowRaw(!showRaw)}>{showRaw ? 'Hide' : 'Show'} raw change list JSON</button>
            {showRaw && <JsonView value={cl} maxHeight="20rem" />}
          </>
        )}
      </div>

      {op && (
        <RequestPreview open={!!op} onClose={() => setOp(null)}
          title={`${op.label} change list`} icon={op.icon} tone={op.tone} description={op.description}
          method="POST" path={EP.persistFinal} body={changeListBody(op.id, changeListId)}
          confirmWord={op.confirmWord} executeLabel={op.label} validate={validate}
          onDone={(r) => { if (r.ok) { load(); onChanged?.(); } }} />
      )}
    </div>
  );
}
