import { upstreamUrl } from './hosts.js';

// Connection lives in memory only (module scope), never in storage.
let conn = null;
export const setConnection = (c) => { conn = c; };
export const getConnection = () => conn;

const fmtSize = (n) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(2)} MB`);

/**
 * Call an Informatica endpoint through the proxy.
 * Never throws for HTTP errors: returns {ok,status,data,text,...} so the UI can show the raw response.
 */
export async function api(path, { method = 'GET', body, headers = {}, signal, session, pod, region } = {}) {
  const c = conn || {};
  const p = pod || c.podHost;
  const r = region || c.region;
  const s = session !== undefined ? session : c.sessionId;
  const h = {
    Accept: 'application/json',
    'x-infa-target-pod': p,
    'x-infa-target-region': r,
    ...(s ? { 'x-infa-session': s } : {}),
    ...headers,
  };
  let payload = body;
  if (body !== undefined && typeof body !== 'string') {
    payload = JSON.stringify(body);
  }
  if (payload !== undefined && !h['Content-Type']) h['Content-Type'] = 'application/json';

  const started = performance.now();
  let res;
  try {
    res = await fetch(path, { method, headers: h, body: payload, signal });
  } catch (e) {
    if (e?.name === 'AbortError') throw e;
    return { ok: false, status: 0, statusText: 'Network error', error: String(e.message || e), data: null, text: '',
      latencyMs: Math.round(performance.now() - started), size: '0 B', url: upstreamUrl(path, p, r), method };
  }
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }
  const latencyMs = Math.round(performance.now() - started);
  const out = {
    ok: res.ok, status: res.status, statusText: res.statusText, data, text, latencyMs,
    size: fmtSize(new Blob([text]).size), url: upstreamUrl(path, p, r), method,
    contentType: res.headers.get('content-type') || '',
  };
  if (!res.ok) out.error = errorMessage(data, text, res);
  if (res.status === 401 && conn && onUnauthorized) onUnauthorized();
  return out;
}

let onUnauthorized = null;
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

export function errorMessage(data, text, res) {
  const d = data || {};
  const msg = d?.error?.message || d?.errorSummary || d?.message || d?.errorDetail?.details?.[0]?.message
    || (typeof d?.error === 'string' ? d.error : '') || (text && text.length < 300 ? text : '');
  return `HTTP ${res?.status ?? '?'}${msg ? ` — ${msg}` : ''}`;
}

/** Build a cURL command with the session redacted unless asked. */
export function toCurl({ method, url, body, includeSession = false }) {
  const s = includeSession ? conn?.sessionId : '<SESSION_ID>';
  const parts = [`curl -X ${method} '${url}'`, `  -H 'IDS-SESSION-ID: ${s}'`, `  -H 'Accept: application/json'`];
  if (body) {
    parts.push(`  -H 'Content-Type: application/json'`);
    parts.push(`  --data '${(typeof body === 'string' ? body : JSON.stringify(body)).replace(/'/g, "'\\''")}'`);
  }
  return parts.join(' \\\n');
}
