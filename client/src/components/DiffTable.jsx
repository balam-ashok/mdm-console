import { fmtVal } from '../lib/json.js';

const TONE = {
  ADDED: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300',
  REMOVED: 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300',
  CHANGED: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300',
};

export default function DiffTable({ rows }) {
  if (!rows.length) return <div className="rounded-md border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500 dark:border-slate-700">No changes yet.</div>;
  return (
    <div className="overflow-hidden rounded-md border border-slate-200 dark:border-slate-800">
      <table className="w-full table-fixed text-xs">
        <thead><tr><th className="th w-[34%]">Field</th><th className="th w-24">Change</th><th className="th">Before</th><th className="th">After</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.path}>
              <td className="td break-all font-mono !text-xs">{r.path}</td>
              <td className="td"><span className={`chip ${TONE[r.op]}`}>{r.op}</span></td>
              <td className="td break-all font-mono !text-xs text-red-700 line-through decoration-red-300 dark:text-red-400">{fmtVal(r.before)}</td>
              <td className="td break-all font-mono !text-xs text-emerald-700 dark:text-emerald-400">{fmtVal(r.after)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
