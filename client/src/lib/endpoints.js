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
