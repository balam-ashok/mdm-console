// A tiny fake Informatica pod for local demos and UI testing.
// Run:  node scripts/mock-pod.js            (listens on :4010)
//       MOCK_UPSTREAM=http://localhost:4010 npm start
// Login with any username and password.
import http from 'node:http';

const PORT = Number(process.env.MOCK_PORT) || 4010;
const now = Date.now();
const iso = (msAgo) => new Date(now - msAgo).toISOString();

const orgs = [
  { name: 'Acme Manufacturing', status: 'ACTIVE', industry: 'Manufacturing', website: 'acme.example', addresses: [{ city: 'Pune', country: 'IN' }] },
  { name: 'Rich Craft Pvt Ltd', status: 'PENDING', industry: 'Other', website: 'richcraft.example', addresses: [{ city: 'Bengaluru', country: 'IN' }] },
  { name: 'Nordic Mobility AB', status: 'ACTIVE', industry: 'Automotive', website: 'nordic.example', addresses: [{ city: 'Gothenburg', country: 'SE' }] },
].map((o, i) => ({
  ...o,
  _meta: {
    businessId: `ORG-10${i}`, id: `0a1b2c3d4e5f60${i}`, entityType: 'c360.organization',
    states: { base: 'ACTIVE' }, createdDate: iso(86400000 * (i + 2)), createdBy: 'admin',
    lastUpdateDate: iso(60000 * (i * 7 + 1)), updatedBy: i === 1 ? 'steward.priya' : 'cdi_batch',
    ...(i === 1 ? { pendingChangeListId: 'CL-7781' } : {}),
  },
}));

const members = {
  'ORG-100': [{ sourceSystem: 'SAP_ECC', sourcePKey: 'SAP-0042' }, { sourceSystem: 'SFDC', sourcePKey: '001ABC' }],
  'ORG-101': [{ sourceSystem: 'SFDC', sourcePKey: '001RCX' }, { sourceSystem: 'c360.default.system', sourcePKey: 'UI-1' }],
  'ORG-102': [{ sourceSystem: 'SAP_ECC', sourcePKey: 'SAP-0099' }],
};

const changelist = {
  changeListId: 'CL-7781', status: 'PENDING', createdBy: 'steward.priya', createdDate: iso(3600000),
  businessEntity: 'c360.organization',
  changedAttributes: [
    { attribute: '$.payload.status', operation: 'U', previousValue: 'PENDING', newValue: 'ACTIVE' },
    { attribute: '$.payload.industry', operation: 'U', previousValue: 'Other', newValue: 'Manufacturing' },
    { attribute: '$.payload._meta.trust.status', operation: 'U', previousValue: 1, newValue: 2 },
  ],
};

const send = (res, status, body) => {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(body === undefined ? '' : JSON.stringify(body));
};

http.createServer((req, res) => {
  let raw = '';
  req.on('data', (c) => { raw += c; });
  req.on('end', () => {
    const [, host, ...rest] = req.url.split('/');
    const path = '/' + rest.join('/');
    const p = path.split('?')[0];
    const body = raw ? JSON.parse(raw) : null;
    console.log(req.method, host, path, req.headers['ids-session-id'] ? '(session)' : '');

    if (p === '/identity-service/api/v1/Login') {
      return send(res, 200, { sessionId: 'mockSession1234567890', name: body.username, currentOrgId: 'org1', currentOrgName: 'DataInfa Demo Org' });
    }
    if (!req.headers['ids-session-id']) return send(res, 401, { error: { message: 'Session required' } });
    if (p === '/identity-service/api/v1/Orgs') return send(res, 200, [{ orgId: 'org1', orgName: 'DataInfa Demo Org', isCurrent: true }]);
    if (p === '/frs/api/v1/Documents') {
      return send(res, 200, { value: ['c360.organization', 'c360.person', 'item', 'x_vendor'].map((g) => ({ name: g.replace('c360.', '').replace('x_', '').replace(/^./, (c) => c.toUpperCase()), customAttributes: { stringAttrs: [{ name: 'guid', value: g }] } })) });
    }
    if (p.endsWith('/search/api/v1/search')) {
      const list = body.entityType === 'c360.organization' ? orgs : [];
      const term = (body.search || '*').toLowerCase();
      const hits = list.filter((o) => term === '*' || JSON.stringify(o).toLowerCase().includes(term));
      return send(res, 200, { searchResult: { hits: hits.length, records: hits.slice(0, body.recordsToReturn || 50) } });
    }
    let m = p.match(/^\/business-entity\/public\/api\/v1\/entity\/([^/]+)\/([^/]+)$/);
    if (m && req.method === 'GET') {
      const o = orgs.find((x) => x._meta.businessId === decodeURIComponent(m[2]));
      return o ? send(res, 200, o) : send(res, 404, { error: { message: 'Entity not found' } });
    }
    if (m && ['PATCH', 'PUT'].includes(req.method)) {
      const o = orgs.find((x) => x._meta.businessId === decodeURIComponent(m[2]));
      if (!o) return send(res, 404, { error: { message: 'Entity not found' } });
      Object.assign(o, body);
      o._meta.lastUpdateDate = new Date().toISOString();
      o._meta.updatedBy = 'console.user';
      return send(res, 200, { approvalRequired: false, businessId: o._meta.businessId });
    }
    m = p.match(/^\/business-entity\/public\/api\/v1\/entity\/([^/]+)\/([^/]+)\/([^/]+)$/);
    if (m) {
      for (const [bid, list] of Object.entries(members)) {
        if (list.some((x) => x.sourceSystem === decodeURIComponent(m[2]) && x.sourcePKey === decodeURIComponent(m[3]))) {
          return send(res, 200, orgs.find((o) => o._meta.businessId === bid));
        }
      }
      return send(res, 404, { error: { message: 'Not found' } });
    }
    m = p.match(/^\/business-entity\/public\/api\/v1\/entity\/([^/]+)$/);
    if (m && req.method === 'POST') {
      const q = new URL('http://x' + path).searchParams;
      const bid = q.get('businessId');
      (members[bid] ||= []);
      if (!members[bid].some((x) => x.sourceSystem === q.get('sourceSystem') && x.sourcePKey === q.get('sourcePKey'))) {
        members[bid].push({ sourceSystem: q.get('sourceSystem'), sourcePKey: q.get('sourcePKey') });
      }
      return send(res, 200, { businessId: bid, sourceSystem: q.get('sourceSystem'), sourcePKey: q.get('sourcePKey') });
    }
    m = p.match(/^\/business-entity\/public\/api\/v1\/entity-member\/([^/]+)\/([^/]+)$/);
    if (m) return send(res, 200, { content: members[decodeURIComponent(m[2])] || [] });
    if (p.startsWith('/ui-x360-app/api/v1/data/ui/source-records/')) {
      return send(res, 200, (body || []).map((k) => ({ name: `${k.sourceSystem} copy`, _meta: { id: k, lastUpdateDate: iso(7200000) } })));
    }
    if (p.includes('/bes/api/v3/history/')) {
      return send(res, 200, { events: [
        { eventType: 'UPDATE', user: 'steward.priya', date: iso(3600000), changes: [{ field: 'industry' }] },
        { eventType: 'MERGE', user: 'cdi_batch', date: iso(86400000) },
        { eventType: 'CREATE', user: 'admin', date: iso(172800000) },
      ] });
    }
    if (p.startsWith('/ui-x360-app/api/services/bes/api/v1/changelist/')) {
      return p.endsWith('CL-7781') ? send(res, 200, changelist) : send(res, 404, { error: { message: 'Change list not found' } });
    }
    if (p === '/ui-x360-app/api/services/bes/api/v1/persist') {
      const op = body?.operations?.[0]?.method;
      changelist.status = op === 'review' ? 'IN_REVIEW' : op === 'promote' ? 'APPROVED' : 'ABANDONED';
      return send(res, 200, { changeListId: body.changeListId, status: changelist.status });
    }
    if (p.endsWith('/jobInstance/filter')) {
      const states = ['COMPLETED', 'COMPLETED', 'FAILED', 'RUNNING', 'COMPLETED_WITH_ERRORS'];
      return send(res, 200, { jobInstances: states.map((s, i) => ({
        id: `JI-${i}`, jobScheduleName: ['Org_Load_SAP', 'Org_Match_Merge', 'Vendor_Publish', 'Item_Enrich', 'Person_Load_SFDC'][i],
        jobDefinitionName: ['Load', 'Match & Merge', 'Publish', 'Enrichment', 'Load'][i],
        _meta: { state: s, startedAt: iso(3600000 * (i + 1)), completedAt: s === 'RUNNING' ? null : iso(3600000 * (i + 1) - 420000), createdBy: 'scheduler' },
      })) });
    }
    if (p.endsWith('/jobSchedule')) {
      return send(res, 200, [{ id: 'S1', name: 'Nightly Org Load', jobDefinitionName: 'Load', cronExpression: '0 2 * * *', enabled: true }]);
    }
    return send(res, 404, { error: { message: `Mock has no route for ${req.method} ${p}` } });
  });
}).listen(PORT, () => console.log(`Mock pod on :${PORT}`));
