import { useEffect, useState } from 'react';
import { copy, pretty } from '../lib/json.js';

export const Icon = ({ name, className = '', size }) => (
  <span className={`icon ${className}`} style={size ? { fontSize: size } : undefined} aria-hidden="true">{name}</span>
);

export const Spinner = ({ className = '' }) => (
  <span className={`inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent ${className}`} />
);

export function ErrorBox({ children, title = 'Request failed' }) {
  if (!children) return null;
  return (
    <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
      <div className="flex items-start gap-2">
        <Icon name="error" className="mt-0.5" />
        <div className="min-w-0"><div className="font-semibold">{title}</div><div className="break-words font-mono text-xs">{children}</div></div>
      </div>
    </div>
  );
}

export function Notice({ tone = 'info', children, icon }) {
  const tones = {
    info: 'border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-200',
    warn: 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200',
    ok: 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200',
  };
  const icons = { info: 'info', warn: 'warning', ok: 'check_circle' };
  return (
    <div className={`flex items-start gap-2 rounded-md border px-3 py-2 text-sm ${tones[tone]}`}>
      <Icon name={icon || icons[tone]} className="mt-0.5" /><div className="min-w-0">{children}</div>
    </div>
  );
}

export const Empty = ({ icon = 'inbox', title, children }) => (
  <div className="flex flex-col items-center justify-center py-12 text-center text-slate-500">
    <Icon name={icon} size={36} className="mb-2 text-slate-300 dark:text-slate-600" />
    <div className="font-medium text-slate-700 dark:text-slate-300">{title}</div>
    {children && <div className="mt-1 max-w-md text-sm">{children}</div>}
  </div>
);

export function CopyButton({ text, label = 'Copy', className = '' }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className={`btn-secondary !px-2 !py-1 text-xs ${className}`}
      onClick={async () => { if (await copy(typeof text === 'function' ? text() : text)) { setDone(true); setTimeout(() => setDone(false), 1200); } }}>
      <Icon name={done ? 'check' : 'content_copy'} size={14} />{done ? 'Copied' : label}
    </button>
  );
}

/** Lightweight JSON highlighter (no dependencies). */
export function JsonView({ value, className = '', maxHeight = '32rem' }) {
  const text = typeof value === 'string' ? pretty(value) : JSON.stringify(value ?? null, null, 2);
  const html = escapeHtml(text).replace(
    /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)/g,
    (m) => {
      let cls = 'text-amber-300';
      if (/^"/.test(m)) cls = /:$/.test(m) ? 'text-sky-300' : 'text-emerald-300';
      else if (/true|false/.test(m)) cls = 'text-violet-300';
      else if (/null/.test(m)) cls = 'text-slate-400';
      return `<span class="${cls}">${m}</span>`;
    },
  );
  return (
    <pre className={`overflow-auto rounded-md bg-slate-950 p-3 font-mono text-xs leading-relaxed text-slate-200 ${className}`}
      style={{ maxHeight }} dangerouslySetInnerHTML={{ __html: html }} />
  );
}

const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** JSON textarea with live validation. */
export function JsonEditor({ value, onChange, rows = 14, className = '' }) {
  let err = null;
  if (value?.trim()) { try { JSON.parse(value); } catch (e) { err = e.message; } }
  return (
    <div className={className}>
      <textarea spellCheck={false} rows={rows} value={value} onChange={(e) => onChange(e.target.value)}
        className={`w-full rounded-md border bg-slate-950 p-3 font-mono text-xs leading-relaxed text-slate-100 focus:outline-none focus:ring-2 ${err ? 'border-red-500 focus:ring-red-500/40' : 'border-slate-700 focus:ring-brand-500/40'}`} />
      <div className={`mt-1 text-xs ${err ? 'text-red-600' : 'text-emerald-600'}`}>
        {err ? `Invalid JSON: ${err}` : value?.trim() ? 'Valid JSON' : ''}
      </div>
    </div>
  );
}

export function Modal({ open, onClose, title, icon, children, footer, wide = false }) {
  useEffect(() => {
    if (!open) return;
    const h = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4 pt-12 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={`card w-full shadow-xl ${wide ? 'max-w-5xl' : 'max-w-2xl'}`}>
        <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          {icon && <Icon name={icon} className="text-brand-600" />}
          <h2 className="flex-1 font-semibold">{title}</h2>
          <button className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        <div className="max-h-[75vh] overflow-y-auto p-4">{children}</div>
        {footer && <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-4 py-3 dark:border-slate-800">{footer}</div>}
      </div>
    </div>
  );
}

const METHOD_TONE = {
  GET: 'bg-sky-100 text-sky-700 dark:bg-sky-900/50 dark:text-sky-300',
  POST: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300',
  PUT: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300',
  PATCH: 'bg-violet-100 text-violet-700 dark:bg-violet-900/50 dark:text-violet-300',
  DELETE: 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300',
};
export const MethodChip = ({ method }) => <span className={`chip font-mono ${METHOD_TONE[method] || METHOD_TONE.GET}`}>{method}</span>;

export function StatusChip({ status }) {
  const tone = !status ? 'bg-slate-200 text-slate-700' : status < 300 ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300'
    : status < 500 ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300' : 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300';
  return <span className={`chip font-mono ${tone}`}>{status || 'ERR'}</span>;
}

/** Shows the result of an api() call. */
export function ResponsePanel({ res, maxHeight }) {
  if (!res) return null;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <StatusChip status={res.status} />
        <span className="text-slate-500">{res.statusText}</span>
        <span className="text-slate-400">·</span><span className="font-mono text-slate-500">{res.latencyMs} ms</span>
        <span className="text-slate-400">·</span><span className="font-mono text-slate-500">{res.size}</span>
        <span className="ml-auto"><CopyButton text={res.text || ''} label="Copy body" /></span>
      </div>
      {res.error && !res.data && <ErrorBox>{res.error}</ErrorBox>}
      {res.data !== null ? <JsonView value={res.data} maxHeight={maxHeight} />
        : res.text ? <pre className="max-h-96 overflow-auto rounded-md bg-slate-950 p-3 font-mono text-xs text-slate-200">{res.text.slice(0, 20000)}</pre>
        : <div className="text-xs text-slate-500">(empty body)</div>}
    </div>
  );
}

export const Kv = ({ label, children, mono }) => (
  <div className="min-w-0">
    <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{label}</div>
    <div className={`truncate text-sm ${mono ? 'font-mono text-xs' : ''}`} title={typeof children === 'string' ? children : undefined}>{children ?? '—'}</div>
  </div>
);

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="flex gap-1 overflow-x-auto border-b border-slate-200 dark:border-slate-800">
      {tabs.map((t) => (
        <button key={t.id} type="button" onClick={() => onChange(t.id)} className={`tab whitespace-nowrap ${value === t.id ? 'tab-active' : ''}`}>
          {t.icon && <Icon name={t.icon} size={16} className="mr-1" />}{t.label}
          {t.count != null && <span className="ml-1.5 rounded bg-slate-100 px-1.5 text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export const PageHeader = ({ icon, title, subtitle, actions }) => (
  <div className="mb-5 flex flex-wrap items-start gap-3">
    <div className="flex min-w-0 flex-1 items-start gap-3">
      {icon && <div className="rounded-lg bg-brand-100 p-2 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300"><Icon name={icon} size={22} /></div>}
      <div className="min-w-0">
        <h1 className="text-xl font-semibold">{title}</h1>
        {subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}
      </div>
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);
