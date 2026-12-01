import { useEffect, useRef, useState } from 'react';
import { api, getConnection, toCurl } from '../lib/api.js';
import { upstreamUrl } from '../lib/hosts.js';
import { Icon, JsonEditor, MethodChip, Modal, ResponsePanel, Spinner, CopyButton, Notice, ErrorBox } from './ui.jsx';

/**
 * "Preview → edit → execute" dialog used by every write operation.
 * Nothing is sent until the user presses Execute.
 */
export default function RequestPreview({
  open, onClose, title, icon = 'send', description,
  method, path, body, editable = true,
  confirmWord, tone = 'primary', executeLabel = 'Execute',
  validate, summary, onDone,
}) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState(null);
  const [typed, setTyped] = useState('');
  const [editPath, setEditPath] = useState(path);

  // Reset only when the dialog opens, so parent re-renders don't wipe the response
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open && !wasOpen.current) {
      setText(body === undefined || body === null ? '' : typeof body === 'string' ? body : JSON.stringify(body, null, 2));
      setRes(null); setTyped(''); setEditPath(path);
    }
    wasOpen.current = open;
  }, [open, body, path]);

  const c = getConnection() || {};
  const url = upstreamUrl(editPath || '', c.podHost, c.region);
  let parseErr = null;
  if (text.trim()) { try { JSON.parse(text); } catch (e) { parseErr = e.message; } }
  const check = validate && !parseErr ? validate(text) : null;
  const blocked = !!parseErr || !!check?.error || (confirmWord && typed !== confirmWord) || busy;

  async function run() {
    setBusy(true);
    setRes(null);
    try {
      const r = await api(editPath, { method, body: text.trim() ? text.trim() : undefined });
      setRes(r);
      onDone?.(r, text);
    } finally {
      setBusy(false);
    }
  }

  const btnClass = tone === 'danger' ? 'btn-danger' : tone === 'success' ? 'btn-success' : 'btn-primary';

  return (
    <Modal open={open} onClose={busy ? undefined : onClose} title={title} icon={icon} wide
      footer={<>
        <button className="btn-secondary" onClick={onClose} disabled={busy}>{res ? 'Close' : 'Cancel'}</button>
        {!res?.ok && (
          <button className={btnClass} onClick={run} disabled={blocked}>
            {busy ? <Spinner /> : <Icon name="play_arrow" />}{res ? 'Retry' : executeLabel}
          </button>
        )}
      </>}>
      <div className="space-y-4">
        {description && <p className="text-sm text-slate-600 dark:text-slate-400">{description}</p>}
        {summary}

        <div>
          <div className="label">Request</div>
          <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 dark:border-slate-700 dark:bg-slate-800/50">
            <MethodChip method={method} />
            <input className="min-w-0 flex-1 bg-transparent font-mono text-xs focus:outline-none" value={editPath}
              onChange={(e) => setEditPath(e.target.value)} spellCheck={false} aria-label="Request path" />
            <CopyButton text={() => toCurl({ method, url, body: text.trim() || undefined })} label="cURL" />
          </div>
          <div className="mt-1 break-all font-mono text-[11px] text-slate-500">→ {url}</div>
        </div>

        {(editable || text) && method !== 'GET' && (
          <div>
            <div className="label">Payload {editable ? '(editable)' : ''}</div>
            {editable ? <JsonEditor value={text} onChange={setText} rows={Math.min(22, Math.max(6, text.split('\n').length + 1))} />
              : <pre className="rounded-md bg-slate-950 p-3 font-mono text-xs text-slate-200">{text}</pre>}
          </div>
        )}

        {check?.error && <ErrorBox title="Cannot send">{check.error}</ErrorBox>}
        {check?.warning && <Notice tone="warn">{check.warning}</Notice>}

        {confirmWord && !res && (
          <div>
            <label className="label">Type <span className="font-mono text-red-600">{confirmWord}</span> to confirm</label>
            <input className="input max-w-xs font-mono" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
          </div>
        )}

        {res && (
          <div>
            <div className="label">Response</div>
            {res.ok ? <Notice tone="ok">Request succeeded.</Notice> : null}
            <div className="mt-2"><ResponsePanel res={res} maxHeight="20rem" /></div>
          </div>
        )}
      </div>
    </Modal>
  );
}
