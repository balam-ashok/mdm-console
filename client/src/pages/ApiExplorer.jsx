import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, getConnection, toCurl } from '../lib/api.js';
import { upstreamUrl, toProxyPath } from '../lib/hosts.js';
import { searchBody } from '../lib/mdm.js';
import { HISTORY_FEED_BODY } from '../lib/endpoints.js';
import { download } from '../lib/json.js';
import { Icon, JsonEditor, MethodChip, PageHeader, ResponsePanel, Spinner, CopyButton, ErrorBox } from '../components/ui.jsx';

const BE = '{businessEntity}';
const PRESETS = [
  { group: 'Entity & Search', items: [
    { name: 'Search entities', method: 'POST', path: '/api/ui-x360-app/api/services/search/api/v1/search', body: searchBody('c360.organization', { recordsToReturn: 10 }) },
    { name: 'Entity by business ID', method: 'GET', path: `/api/business-entity/public/api/v1/entity/${BE}/{businessId}?_showContentMeta=true` },
    { name: 'Entity by source key', method: 'GET', path: `/api/business-entity/public/api/v1/entity/${BE}/{sourceSystem}/{sourcePKey}` },
    { name: 'Entity members (source keys)', method: 'GET', path: `/api/business-entity/public/api/v1/entity-member/${BE}/{businessId}?_showContentMeta=true` },
    { name: 'Source record (xref)', method: 'GET', path: `/api/business-entity/public/api/v1/entity-xref/${BE}/{sourceSystem}/{sourcePKey}` },
    { name: 'BES entity by internal ID', method: 'GET', path: `/api/ui-x360-app/api/services/bes/api/v1/entity/${BE}/{entityId}?_showContentMeta=true` },
    { name: 'History feed', method: 'POST', path: `/api/ui-x360-app/api/services/bes/api/v3/history/${BE}/feed/{entityId}`, body: { ...HISTORY_FEED_BODY, periodEnd: 0 } },
    { name: 'Change list details', method: 'GET', path: '/api/ui-x360-app/api/services/bes/api/v1/changelist/{changeListId}' },
  ] },
  { group: 'Jobs & CDI', items: [
    { name: 'Job instances (filter)', method: 'POST', path: '/api/ui-config-app/api/services/job/api/v2/jobInstance/filter', body: { _page: { pageNum: 0, recordsPerPage: 25 }, _filter: { _and: [] } } },
    { name: 'Job schedules', method: 'GET', path: '/api/ui-config-app/api/services/job/api/v1/jobSchedule' },
    { name: 'CDI current org status', method: 'GET', path: '/saas/cdiinsights-service/api/v1/current/Orgs' },
    { name: 'Exception report summary', method: 'GET', path: '/api/exception-management/external/api/v1/error/report/summary' },
  ] },
  { group: 'Metadata & Model', items: [
    { name: 'Business entities (FRS)', method: 'GET', path: "/frs/api/v1/Documents?$count=true&$top=200&$filter=(documentType%20eq%20%27MDM_BUSINESS_ENTITY%27)" },
    { name: 'Business entity metadata', method: 'GET', path: '/api/ui-config-app/api/services/metadata/api/v2/objects/businessEntity' },
    { name: 'Tenant data model', method: 'GET', path: '/api/metadata/api/v2/objects/tenantModel/datamodel' },
    { name: 'Match config', method: 'GET', path: '/api/ui-config-app/api/services/match-ng-config/api/v1/config' },
    { name: 'Scenario groups', method: 'GET', path: '/api/ui-config-app/api/v2/scenarioGroup' },
  ] },
  { group: 'Security & Audit', items: [
    { name: 'Platform users', method: 'GET', path: '/saas/public/core/v3/users?limit=50' },
    { name: 'ABAC / RBAC rules', method: 'GET', path: '/api/ui-config-app/api/v1/abac/rules' },
    { name: 'Role ↔ business entity', method: 'GET', path: '/api/ui-config-app/api/v1/integration/Role' },
    { name: 'Audit log', method: 'GET', path: '/saas/api/v2/auditlog?rowLimit=50' },
    { name: 'Current org', method: 'GET', path: '/auth/identity-service/api/v1/Orgs' },
  ] },
  { group: 'CAI', items: [
    { name: 'CAI processes', method: 'GET', path: '/cai/active-bpel/restadmin/processes' },
    { name: 'API dashboard list', method: 'GET', path: '/cai/active-bpel/apidashboard/list' },
  ] },
];

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

export default function ApiExplorer() {
  const [params] = useSearchParams();
  const [method, setMethod] = useState(params.get('method') || 'GET');
  const [path, setPath] = useState(params.get('path') || '/auth/identity-service/api/v1/Orgs');
  const [body, setBody] = useState(() => { const b = params.get('body'); try { return b ? JSON.stringify(JSON.parse(b), null, 2) : ''; } catch { return b || ''; } });
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState([]);
  const [filter, setFilter] = useState('');
  const [err, setErr] = useState('');

  const c = getConnection() || {};
  const url = upstreamUrl(path, c.podHost, c.region);
  const placeholders = useMemo(() => [...new Set(path.match(/\{[A-Za-z]+\}/g) || [])], [path]);

  const pick = (p) => {
    setMethod(p.method);
    setPath(p.path);
    setBody(typeof p.body === 'string' ? p.body : p.body ? JSON.stringify(p.body, null, 2) : '');
    setRes(null);
    setErr('');
  };

  const onPathChange = (v) => {
    setErr('');
    if (/^https?:\/\//i.test(v.trim())) {
      const p = toProxyPath(v, c.podHost, c.region);
      if (p) { setPath(p); return; }
      setErr('That URL is not on your connected pod. Paste a URL for this org, or a /api, /saas, /cai, /auth or /frs path.');
    }
    setPath(v);
  };

  async function send(e) {
    e?.preventDefault();
    if (!/^\/(api|saas|cai|auth|frs)\//.test(path)) { setErr('Path must start with /api/, /saas/, /cai/, /auth/ or /frs/'); return; }
    if (placeholders.length) { setErr(`Replace the placeholders first: ${placeholders.join(', ')}`); return; }
    setBusy(true);
    setErr('');
    const r = await api(path, { method, body: method !== 'GET' && body.trim() ? body : undefined });
    setRes(r);
    setHistory((h) => [{ method, path, body, status: r.status, ms: r.latencyMs, at: new Date() }, ...h].slice(0, 30));
    setBusy(false);
  }

  function exportPostman() {
    const items = history.map((h) => {
      const full = upstreamUrl(h.path, c.podHost, c.region);
      return {
        name: `${h.method} ${h.path.split('?')[0].split('/').slice(-2).join('/')}`,
        request: {
          method: h.method,
          header: [{ key: 'IDS-SESSION-ID', value: '{{sessionId}}' }, { key: 'Content-Type', value: 'application/json' }],
          url: full,
          ...(h.body?.trim() && h.method !== 'GET' ? { body: { mode: 'raw', raw: h.body } } : {}),
        },
      };
    });
    download('datainfa-mdm-console.postman_collection.json', JSON.stringify({
      info: { name: 'DataInfa MDM Console', schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json' },
      variable: [{ key: 'sessionId', value: '' }],
      item: items,
    }, null, 2));
  }

  const f = filter.toLowerCase();

  return (
    <div>
      <PageHeader icon="api" title="API Explorer" subtitle="Call any IDMC / MDM endpoint with your current session. Paste a full Informatica URL or pick a preset." />
      <div className="grid gap-4 xl:grid-cols-[300px_1fr]">
        <aside className="card max-h-[calc(100vh-12rem)] overflow-y-auto">
          <div className="sticky top-0 border-b border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900">
            <input className="input" placeholder="Filter presets…" value={filter} onChange={(e) => setFilter(e.target.value)} />
          </div>
          {PRESETS.map((g) => {
            const items = g.items.filter((i) => !f || i.name.toLowerCase().includes(f) || i.path.toLowerCase().includes(f));
            if (!items.length) return null;
            return (
              <div key={g.group} className="p-2">
                <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">{g.group}</div>
                {items.map((p) => (
                  <button key={p.name} onClick={() => pick(p)} className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800">
                    <MethodChip method={p.method} /><span className="truncate">{p.name}</span>
                  </button>
                ))}
              </div>
            );
          })}
          {history.length > 0 && (
            <div className="border-t border-slate-200 p-2 dark:border-slate-800">
              <div className="flex items-center px-2 pb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                History<button className="ml-auto normal-case text-brand-700 dark:text-brand-300" onClick={exportPostman}>Export Postman</button>
              </div>
              {history.map((h, i) => (
                <button key={i} onClick={() => pick({ method: h.method, path: h.path, body: h.body || '' })}
                  className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs hover:bg-slate-100 dark:hover:bg-slate-800">
                  <MethodChip method={h.method} /><span className="flex-1 truncate font-mono">{h.path}</span>
                  <span className={h.status >= 200 && h.status < 300 ? 'text-emerald-600' : 'text-red-600'}>{h.status}</span>
                </button>
              ))}
            </div>
          )}
        </aside>

        <div className="space-y-4">
          <form className="card space-y-3 p-4" onSubmit={send}>
            <div className="flex gap-2">
              <select className="input !w-28 font-mono" value={method} onChange={(e) => setMethod(e.target.value)}>{METHODS.map((m) => <option key={m}>{m}</option>)}</select>
              <input className="input font-mono text-xs" value={path} onChange={(e) => onPathChange(e.target.value)} spellCheck={false} />
              <button className="btn-primary shrink-0" disabled={busy}>{busy ? <Spinner /> : <Icon name="send" />}Send</button>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="break-all font-mono text-slate-500">→ {url}</span>
              <span className="ml-auto"><CopyButton text={() => toCurl({ method, url, body: method !== 'GET' && body.trim() ? body : undefined })} label="Copy cURL" /></span>
            </div>
            {placeholders.length > 0 && <div className="text-xs text-amber-700 dark:text-amber-400">Fill in: {placeholders.map((p) => <code key={p} className="mr-1 rounded bg-amber-100 px-1 dark:bg-amber-900/40">{p}</code>)}</div>}
            {err && <ErrorBox title="Check the request">{err}</ErrorBox>}
            {method !== 'GET' && (
              <div>
                <div className="label">Body</div>
                <JsonEditor value={body} onChange={setBody} rows={12} />
              </div>
            )}
          </form>
          {res && <div className="card p-4"><div className="label">Response</div><ResponsePanel res={res} maxHeight="36rem" /></div>}
        </div>
      </div>
    </div>
  );
}
