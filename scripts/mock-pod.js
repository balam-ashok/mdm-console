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
    if (p === '/frs/api/v1/Documents' && path.includes('AI_')) return send(res, 200, { value: [{ name: 'Salesforce_App_Conn', documentState: 'PUBLISHED', lastUpdatedBy: 'avvi', lastUpdatedTime: iso(86400000) }] });
    if (p === '/frs/api/v1/Documents' && path.includes('REFERENCE')) return send(res, 200, { value: [{ name: 'Country', documentState: 'PUBLISHED' }] });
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
    // ---- module routes
    if (p === '/ui-config-app/api/v1/integration/Role') return send(res, 200, [{ name: 'Data Steward' }, { name: 'MDM Admin' }, { name: 'Read Only' }]);
    if (p.startsWith('/ui-config-app/api/v1/integration/Role/')) {
      const ro = p.includes('Read') ;
      return send(res, 200, { 'c360.organization': { READ: true, CREATE: !ro, UPDATE: !ro, DELETE: false, fields: { name: { READ: true, UPDATE: !ro }, status: { READ: true, UPDATE: !ro }, taxId: { READ: !ro, UPDATE: false } } }, item: { READ: true, CREATE: false, UPDATE: false, DELETE: false } });
    }
    if (p === '/ui-config-app/api/v1/abac/rules') return send(res, 200, [{ name: 'IN_only_orgs', role: 'Data Steward', businessEntity: 'c360.organization', condition: "addresses.country == 'IN'", enabled: true }]);
    if (p === '/saas/public/core/v3/users') {
      return send(res, 200, [{ id: 'u1', userName: 'avvi@datainfa.com', firstName: 'Avvi', email: 'avvi@datainfa.com', state: 'ENABLED', roles: [{ roleName: 'MDM Admin' }, { roleName: 'Data Steward' }], lastLoginTime: iso(600000) },
        { id: 'u2', userName: 'steward.priya', firstName: 'Priya', state: 'ENABLED', roles: [{ roleName: 'Data Steward' }], lastLoginTime: iso(86400000) }]);
    }
    if (p.includes('/JobLogEntries')) {
      if (path.includes('RUNNING')) return send(res, 200, { '@odata.count': 1, value: [{ assetName: 'tf_Org_Load', assetType: 'TASKFLOW', status: 'RUNNING', startTime: iso(300000) }] });
      return send(res, 200, { '@odata.count': 4, value: [
        { assetName: 'm_SAP_to_Org', assetType: 'MTT', status: 'SUCCESS', startTime: iso(7200000), endTime: iso(6900000), successTargetRows: 1200, failedTargetRows: 0, location: 'MDM/Ingress' },
        { assetName: 'm_SFDC_to_Person', assetType: 'MTT', status: 'FAILED', startTime: iso(5000000), endTime: iso(4900000), successTargetRows: 0, failedTargetRows: 37, location: 'MDM/Ingress', errorMessage: 'Connection timed out' },
        { assetName: 'tf_Vendor_Publish', assetType: 'TASKFLOW', status: 'WARNING', startTime: iso(3600000), endTime: iso(3000000), location: 'MDM/Egress' },
        { assetName: 'm_Item_Enrich', assetType: 'MTT', status: 'COMPLETED', startTime: iso(1800000), endTime: iso(1500000), successTargetRows: 640, location: 'MDM/Enrich' }] });
    }
    if (p.endsWith('/objects/jobDefinition')) return send(res, 200, [{ name: 'Org_Load_SAP', jobType: 'INGRESS', businessEntity: 'c360.organization' }, { name: 'Org_Match_Merge', jobType: 'MATCH_MERGE' }]);
    if (p.startsWith('/ui-config-app/api/services/metadata/api/v2/objects/businessEntity/')) {
      return send(res, 200, { name: 'c360.organization', label: 'Organization', fields: [
        { name: 'name', label: 'Name', dataType: 'string', required: true, searchable: true, trustEnabled: true, trust: [{ sourceSystem: 'SAP_ECC', trustScore: 90 }, { sourceSystem: 'SFDC', trustScore: 70 }] },
        { name: 'status', label: 'Status', dataType: 'string', lookup: 'OrgStatus', validation: [{ name: 'statusRequired', expression: 'status != null' }] },
        { name: 'industry', label: 'Industry', dataType: 'string', trustEnabled: true, trust: [{ sourceSystem: 'SFDC', trustScore: 85 }] },
        { name: 'addresses', label: 'Addresses', allowMany: true, fields: [{ name: 'city', label: 'City', dataType: 'string' }, { name: 'country', label: 'Country', dataType: 'string', lookup: 'Country' }] },
        { name: '_meta', label: 'Meta', system: true, fields: [{ name: 'businessId', dataType: 'string', system: true }] }] });
    }
    if (p === '/ui-config-app/api/services/metadata/api/v2/objects/businessEntity') return send(res, 200, [{ name: 'c360.organization', label: 'Organization', version: 12 }, { name: 'item', label: 'Item', version: 4 }]);
    if (p.includes('/vader/rules/')) {
      return send(res, 200, { 'mdm-business-entity': [
        { name: 'validatePhone', group: 'contact-quality', type: 'VALIDATION', order: 2 }, { name: 'validateEmail', group: 'contact-quality', type: 'VALIDATION', order: 1 },
        { name: 'standardizeAddress', group: 'address-cleanse', type: 'VALIDATION', order: 1 }],
        'mdm-enrichment': [{ id: 'enrichEmail', name: 'enrichEmail', group: 'contact-quality', type: 'ENRICHMENT', order: 1 }] });
    }
    if (p === '/ui-config-app/api/v2/scenarioGroup') return send(res, 200, [{ name: 'contact-quality', scenarios: ['create', 'update'] }, { name: 'address-cleanse', scenarios: ['create'] }]);
    if (p.startsWith('/ui-config-app/api/v2/provider')) return send(res, 200, p.endsWith('provider') ? [{ name: 'SAP_ECC', id: 'SAP_ECC', type: 'SOURCE' }, { name: 'SFDC', id: 'SFDC', type: 'SOURCE' }] : { name: p.split('/').pop(), trustDecay: 'LINEAR' });
    if (p.endsWith('/match-ng-config/api/v1/config')) return send(res, 200, [{ name: 'Org_Fuzzy', businessEntity: 'c360.organization', type: 'FUZZY', threshold: 0.85 }]);
    if (p.endsWith('/diAsset/c360/businessEntity')) return send(res, 200, [{ name: 'm_SAP_to_Org', assetType: 'MAPPING', businessEntity: 'c360.organization' }]);
    if (p === '/ui-config-app/api/v2/mapping') return send(res, 200, [{ name: 'SAP_ECC→Organization', provider: 'SAP_ECC', businessEntity: 'c360.organization' }]);
    if (p === '/saas/public/core/v3/objects') return send(res, 200, { count: 4, objects: [
      { id: 'obj1', path: 'MDM/Ingress/tf_Org_Load', type: 'TASKFLOW', updatedBy: 'avvi', updateTime: iso(86400000) },
      { id: 'obj2', path: 'MDM/Ingress/m_SAP_to_Org', type: 'MTT', updatedBy: 'avvi', updateTime: iso(172800000) },
      { id: 'obj3', path: 'MDM/Model/c360.organization', type: 'MDM_BUSINESS_ENTITY', updatedBy: 'admin', updateTime: iso(400000000) },
      { id: 'obj4', path: 'Default/SAP_Conn', type: 'Connection' }] });
    if (p.includes('/references')) return send(res, 200, { references: [{ id: 'obj2', path: 'MDM/Ingress/m_SAP_to_Org', documentType: 'MTT' }] });
    if (p === '/saas/public/core/v3/export') return send(res, 200, [{ id: 'exp1', name: 'mdm-export-2026-11-30', status: { state: 'SUCCESSFUL' }, createTime: iso(86400000), createdBy: 'avvi' }]);
    if (p === '/active-bpel/restadmin/processes') return send(res, 200, { process: [{ processId: 81231, title: 'mdm Standard Workflow', name: 'p_StandardWorkflow', state: 'RUNNING', started: iso(600000), tenantContext: 'org1' }, { processId: 81200, title: 'mdm Sync To Master', name: 'p_SyncToMaster', state: 'COMPLETED', started: iso(3600000), ended: iso(3500000) }] });
    if (p === '/active-bpel/apidashboard/list') return send(res, 200, [{ name: 'mdmPersist', url: '/active-bpel/services/REST/mdmPersist' }]);
    if (p.includes('/Schedules')) return send(res, 200, { '@odata.count': 3, value: [
      { id: 's1', name: 'Hourly_Org_Load', status: 'enabled', interval: 'Hourly', frequency: 2, startTime: iso(30 * 86400000), timezone: 'Asia/Calcutta' },
      { id: 's2', name: 'Nightly_Match', status: 'enabled', interval: 'Daily', startTime: new Date(new Date().setHours(2, 0, 0, 0)).toISOString(), timezone: 'Asia/Calcutta' },
      { id: 's3', name: 'Every_15_Min_Publish', status: 'enabled', interval: 'Minutely', frequency: 15, startTime: iso(86400000) }] });
    if (p === '/scheduler-service/api/v2/Jobs') return send(res, 200, { value: [{ name: 'tf_Org_Load', externalId: 'obj1', scheduleName: 'Hourly_Org_Load', status: 'ENABLED' }] });
    if (p === '/saas/api/v3/connection/') return send(res, 200, [{ name: 'SAP_Conn', type: 'SAP Table', runtimeEnvironmentId: 'SA-Bangalore' }, { name: 'SFDC_Conn', type: 'Salesforce' }]);
    if (p === '/saas/api/v2/auditlog') return send(res, 200, [{ entryTime: iso(60000), username: 'avvi', category: 'MDM', event: 'UPDATE', objectName: 'ORG-101' }]);
    if (p.endsWith('/tenantModel/datamodel') || p.endsWith('/currentModelVersion')) return send(res, 200, { version: 12, publishedBy: 'admin', publishedAt: iso(400000000) });
    if (p.includes('/rdm-service/')) return send(res, 200, { codelists: [{ name: 'Country', values: 249 }] });
    if (p.includes('/uiPage') || p.includes('/uiApplication')) return send(res, 200, [{ name: 'Organization 360', type: 'RECORD_PAGE' }]);
    return send(res, 404, { error: { message: `Mock has no route for ${req.method} ${p}` } });
  });
}).listen(PORT, () => console.log(`Mock pod on :${PORT}`));
