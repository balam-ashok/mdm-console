// Informatica MDM SaaS / IDMC endpoints used by the console (proxy paths).
const enc = encodeURIComponent;

export const EP = {
  // identity
  login: '/auth/identity-service/api/v1/Login',
  orgs: '/auth/identity-service/api/v1/Orgs',

  // business entities (FRS documents = model)
  businessEntities:
    "/frs/api/v1/Documents?$count=true&$top=200&$skip=0&$orderby=lastUpdatedTime%20desc&$filter=(documentType%20eq%20%27MDM_BUSINESS_ENTITY%27)",

  // search
  search: '/api/ui-x360-app/api/services/search/api/v1/search',

  // public business entity API
  entityByBusinessId: (be, id) =>
    `/api/business-entity/public/api/v1/entity/${enc(be)}/${enc(id)}?_skipLookup=true&_showContentMeta=true&_states=ACTIVE,DELETED`,
  entityBySource: (be, ss, pkey) =>
    `/api/business-entity/public/api/v1/entity/${enc(be)}/${enc(ss)}/${enc(pkey)}?_showContentMeta=true`,
  entityPatch: (be, id, sourceSystem) =>
    `/api/business-entity/public/api/v1/entity/${enc(be)}/${enc(id)}?sourceSystem=${enc(sourceSystem)}`,
  // GET -> { content: [{ sourceSystem, sourcePKey, ... }] }
  entityMembers: (be, id) => `/api/business-entity/public/api/v1/entity-member/${enc(be)}/${enc(id)}?_showContentMeta=true`,
  sourceRecord: (be, ss, pkey) => `/api/business-entity/public/api/v1/entity-xref/${enc(be)}/${enc(ss)}/${enc(pkey)}`,
  addSourceRecord: (be, ss, pkey, businessId) =>
    `/api/business-entity/public/api/v1/entity/${enc(be)}?sourceSystem=${enc(ss)}&sourcePKey=${enc(pkey)}&_resolveCrosswalk=true&businessId=${enc(businessId)}`,

  // internal BES (by internal entity id)
  besEntity: (be, entityId) =>
    `/api/ui-x360-app/api/services/bes/api/v1/entity/${enc(be)}/${enc(entityId)}?_showContentMeta=true&_states=ACTIVE,DELETED`,
  historyFeed: (be, entityId) => `/api/ui-x360-app/api/services/bes/api/v3/history/${enc(be)}/feed/${enc(entityId)}`,
  changelist: (id) => `/api/ui-x360-app/api/services/bes/api/v1/changelist/${enc(id)}`,
  persistFinal: '/api/ui-x360-app/api/services/bes/api/v1/persist?_final=true',
  // POST body: [{sourceSystem, sourcePKey}] -> array of full source records
  sourceRecordsBulk: (be) => `/api/ui-x360-app/api/v1/data/ui/source-records/${enc(be)}?_showContentMeta=true`,

  // jobs
  jobInstancesFilter: '/api/ui-config-app/api/services/job/api/v2/jobInstance/filter',
  jobInstance: (id) => `/api/ui-config-app/api/services/job/api/v2/jobInstance/${enc(id)}`,
  jobSchedules: '/api/ui-config-app/api/services/job/api/v1/jobSchedule',
  cdiCurrent: '/saas/cdiinsights-service/api/v1/current/Orgs',

  // platform
  users: '/saas/public/core/v3/users',
  auditLog: '/saas/api/v2/auditlog',
};

// Fallback domains if the model can't be read
export const FALLBACK_DOMAINS = [
  { id: 'c360.organization', label: 'Organization' },
  { id: 'c360.person', label: 'Person' },
  { id: 'item', label: 'Item' },
  { id: 'x_vendor', label: 'Vendor' },
];

export const DEFAULT_SOURCE_SYSTEM = 'c360.default.system';

// Default body for the v3 history feed
export const HISTORY_FEED_BODY = {
  periodStart: 0,
  scope: {
    entity: { filter: { pendingChange: false } },
    relationships: { filter: { pendingChange: false } },
    hierarchies: { filter: { pendingChange: false } },
  },
  extras: { hierarchies: true, references: true },
  _size: 25,
};

// ---------------------------------------------------------------- module endpoints
const odata = (s) => s.replace(/ /g, '%20').replace(/'/g, '%27');

export const MEP = {
  // Security
  roles: '/api/ui-config-app/api/v1/integration/Role',
  roleBusinessEntity: (role) => `/api/ui-config-app/api/v1/integration/Role/${enc(role)}/businessEntity`,
  abacRules: '/api/ui-config-app/api/v1/abac/rules',
  users: (skip = 0, q = '') => `/saas/public/core/v3/users?limit=200&skip=${skip}${q ? `&q=userName==*${enc(q)}*` : ''}`,

  // Jobs / CDI
  cdiJobLog: (orgId, fromIso, toIso, top = 200, skip = 0) => {
    const statuses = ['COMPLETED', 'WARNING', 'FAILED', 'END', 'SUCCESS', 'STOPPED'].join(',');
    const types = ['MTT', 'DTT', 'DMASK', 'PCS', 'DRS', 'DSS', 'MTT_TEST', 'BATCH_MAPPING', 'MAPPING', 'command', 'MI_TASK', 'WORKFLOW', 'TASKFLOW'].join(',');
    const filter = `(endTime ge ${fromIso}) and (endTime le ${toIso})`;
    const list = `status in (${statuses}) and assetType in (${types})`;
    return `/saas/cdiinsights-service/api/v1/analytical/Orgs('${enc(orgId)}')/JobLogEntries?$filter=${enc(filter)}&listFilter=${enc(list)}&$count=true&failFast=true&$top=${top}&$skip=${skip}`;
  },
  cdiRunning: (orgId) =>
    `/saas/cdiinsights-service/api/v1/current/Orgs('${enc(orgId)}')/JobLogEntries?$filter=${enc("(status eq 'RUNNING')")}&$count=true&$top=50&$skip=0`,
  rejectionSummary: (jobInstanceId) =>
    `/api/exception-management/external/api/v1/error/report/summary?jobInstanceId=${enc(jobInstanceId)}&stepId=LOAD&reportType=blocking`,
  egress: '/api/opsinsights-service/api/v1/dashboards/egress',
  auditLog: (batchId = 0, batchSize = 200) => `/saas/api/v2/auditlog?batchId=${batchId}&batchSize=${batchSize}`,
  activityLog: (runId, taskId) => `/saas/api/v2/activity/activityLog?runId=${enc(runId)}&taskId=${enc(taskId)}`,
  jobDefinitions: '/api/ui-config-app/api/services/metadata/api/v2/objects/jobDefinition',

  // Data model
  beMetadata: (be) => `/api/ui-config-app/api/services/metadata/api/v2/objects/businessEntity/${enc(be)}?showDisabled=true&includeSystemFieldWithTags=searchEntity,master`,
  beMetadataList: '/api/ui-config-app/api/services/metadata/api/v2/objects/businessEntity',
  tenantModel: '/api/metadata/api/v2/objects/tenantModel/datamodel',
  currentModelVersion: '/api/ui-config-app/api/v2/currentModelVersion',
  uiPages: '/api/ui-x360-app/api/services/metadata/api/v2/objects/uiPage',
  uiApplications: '/api/ui-x360-app/api/services/metadata/api/v2/objects/uiApplication',

  // Vader
  vaderRules: (be) => `/api/ui-x360-app/api/services/search/api/v1/vader/rules/${enc(be)}`,
  scenarioGroups: '/api/ui-config-app/api/v2/scenarioGroup',
  enrichmentPlugin: (id) => `/api/enrichment-service/api/v2/vader/config/plugins/${enc(id)}`,
  persistPreview: '/api/ui-x360-app/api/services/bes/api/v1/persist/preview',

  // Trust / match
  providers: '/api/ui-config-app/api/v2/provider',
  provider: (id) => `/api/ui-config-app/api/v2/provider/${enc(id)}`,
  matchConfig: '/api/ui-config-app/api/services/match-ng-config/api/v1/config',

  // Pipelines
  diAssets: '/api/data-integration-metadata/api/v1/diAsset/c360/businessEntity',
  mappings: '/api/ui-config-app/api/v2/mapping',

  // Platform objects
  objects: (skip = 0, q = '') => `/saas/public/core/v3/objects?limit=200&skip=${skip}${q ? `&q=${enc(q)}` : ''}`,
  objectRefs: (id, refType = 'uses') => `/saas/public/core/v3/objects/${enc(id)}/references?refType=${refType}&limit=50&skip=0`,
  exportJobs: '/saas/public/core/v3/export',
  exportJob: (id) => `/saas/public/core/v3/export/${enc(id)}?expand=objects`,
  exportLog: (id) => `/saas/public/core/v3/export/${enc(id)}/log`,
  exportPackage: (id) => `/saas/public/core/v3/export/${enc(id)}/package`,
  frsDocuments: (type) => `/frs/api/v1/Documents?$count=true&$top=200&$skip=0&$orderby=lastUpdatedTime%20desc${type ? `&$filter=(documentType%20eq%20%27${enc(type)}%27)` : ''}`,

  // CAI
  caiProcesses: (start = 0, max = 50, mdmOnly = true) => {
    const p = new URLSearchParams({ hideSystem: 'true', hidePublicTenant: 'true', listStart: String(start), maxReturn: String(max) });
    if (mdmOnly) p.set('advancedQuery', "getProcessProperty('Group') != 'TF.User' and (startsWith(getProcessProperty('Name'), 'mdm') or startsWith(getProcessProperty('Title'), 'mdm'))");
    return `/cai/active-bpel/restadmin/processes?${p.toString()}`;
  },
  caiApiDashboard: '/cai/active-bpel/apidashboard/list',
  taskflowStatus: '/saas/active-bpel/services/tf/status',

  // Admin
  orgSchedules: (orgId, top = 100, skip = 0) => `/saas/scheduler-service/api/v2/Organizations('${enc(orgId)}')/Schedules?$count=true&$top=${top}&$skip=${skip}`,
  schedulerJobs: (orgId, top = 100, skip = 0) => `/saas/scheduler-service/api/v2/Jobs?$count=true&$top=${top}&$skip=${skip}&$filter=${odata(`orgId eq '${orgId}'`)}`,
  connections: (offset = 0, limit = 100, q = '') => `/saas/api/v3/connection/?${new URLSearchParams({ q, offset: String(offset), limit: String(limit), shouldPopulateACL: 'true', type: '', sortOrder: '', sortColumn: '', exactMatch: 'false', restrictListing: 'READ' })}`,
  connection: (id) => `/saas/api/v2/connection/${enc(id)}?verifyACL=true`,

  // R360
  rdmModelExport: '/api/rdm-service/external/v3/model/export',
  rdmDataExport: '/api/rdm-service/external/v4/export',
};

// Asset types for Inventory / CDI deps
export const OBJECT_TYPES = [
  ['', 'All types'], ['MDM_BUSINESS_ENTITY', 'Business entity'], ['MDM_REFERENCE_ENTITY', 'Reference entity'], ['MDM_HIERARCHY', 'Hierarchy'],
  ['MDM_RELATIONSHIP', 'Relationship'], ['MDM_JOB_DEFINITION', 'MDM job definition'], ['DTEMPLATE', 'Mapping'], ['MTT', 'Mapping task'],
  ['TASKFLOW', 'Taskflow'], ['WORKFLOW', 'Linear taskflow'], ['DSS', 'Sync task'], ['PROCESS', 'CAI process'],
  ['GUIDE', 'Guide'], ['AI_CONNECTION', 'App connection'], ['AI_SERVICE_CONNECTOR', 'Service connector'], ['Project', 'Project'], ['Folder', 'Folder'],
];
