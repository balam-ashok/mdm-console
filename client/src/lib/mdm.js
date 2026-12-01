// MDM-specific helpers: search bodies, record accessors, xref grouping.
import { isObj } from './json.js';

export const LAST_UPDATE = '_meta.lastUpdateDate';

/** Build a search body for /search/api/v1/search */
export function searchBody(entityType, opts = {}) {
  const filter = [];
  if (opts.fromDate || opts.toDate) {
    filter.push({
      comparator: 'BETWEEN',
      fieldName: LAST_UPDATE,
      range: {
        from: `${opts.fromDate || '2020-01-01'}T00:00:00Z`,
        to: `${opts.toDate || new Date().toISOString().slice(0, 10)}T23:59:59Z`,
      },
    });
  }
  if (opts.states !== null) {
    filter.push({ comparator: 'IN', fieldName: '_meta.states.base', fieldValue: opts.states || ['ACTIVE', 'DELETED'] });
  }
  if (opts.updatedBy?.trim()) {
    filter.push({ comparator: 'EQUALS', fieldName: '_meta.updatedBy', fieldValue: opts.updatedBy.trim() });
  }
  for (const f of opts.fieldFilters || []) {
    if (!f.fieldName?.trim()) continue;
    if (['EXISTS', 'NOT_EXISTS'].includes(f.comparator)) filter.push({ comparator: f.comparator, fieldName: f.fieldName.trim() });
    else if (f.value?.trim()) filter.push({ comparator: f.comparator, fieldName: f.fieldName.trim(), fieldValue: f.value.trim() });
  }
  return {
    entityType,
    search: opts.searchTerm?.trim() || '*',
    recordsToReturn: opts.recordsToReturn ?? 50,
    recordOffset: opts.recordOffset ?? 0,
    filters: { operator: 'AND', filter },
    sort: [{ fieldName: LAST_UPDATE, order: 'DESCENDING' }],
  };
}

export const searchRecords = (data) =>
  Array.isArray(data?.searchResult?.records) ? data.searchResult.records : [];
export const searchHits = (data) => data?.searchResult?.hits ?? null;

/** Pull common identifiers from a master/search record. */
export function recordIds(rec) {
  const m = rec?._meta || {};
  return {
    businessId: m.businessId ?? rec?.businessId ?? null,
    entityId: m.id ?? rec?.id ?? null,
    entityType: m.entityType ?? m.businessEntity ?? null,
    state: m.states?.base ?? m.state ?? null,
    updatedBy: m.updatedBy ?? null,
    lastUpdate: m.lastUpdateDate ?? null,
    created: m.createdDate ?? null,
    createdBy: m.createdBy ?? null,
  };
}

const NAME_KEYS = ['name', 'displayName', 'organizationName', 'orgName', 'fullName', 'firstName', 'itemName', 'title', 'vendorName', 'description'];

export function recordLabel(rec) {
  if (!isObj(rec)) return '';
  for (const k of NAME_KEYS) {
    if (typeof rec[k] === 'string' && rec[k].trim()) {
      if (k === 'firstName' && rec.lastName) return `${rec.firstName} ${rec.lastName}`;
      return rec[k];
    }
  }
  // first short top-level string
  for (const [k, v] of Object.entries(rec)) {
    if (!k.startsWith('_') && typeof v === 'string' && v.length < 80) return v;
  }
  return '';
}

/** Normalise xref / source record responses into [{sourceSystem, sourcePKey, raw}] */
export function normaliseXrefs(data) {
  const list = Array.isArray(data) ? data
    : Array.isArray(data?.content) ? data.content
    : Array.isArray(data?.xrefs) ? data.xrefs
    : Array.isArray(data?.item) ? data.item
    : Array.isArray(data?.records) ? data.records
    : Array.isArray(data?._xrefs) ? data._xrefs
    : Array.isArray(data?.value) ? data.value
    : [];
  return list.map((x) => ({
    sourceSystem: x.sourceSystem ?? x.id?.sourceSystem ?? x._meta?.sourceSystem ?? x.system ?? '(unknown)',
    sourcePKey: x.sourcePKey ?? x.id?.sourcePKey ?? x.sourcePrimaryKey ?? x._meta?.sourcePKey ?? x.pkey ?? x.sourceKey ?? '',
    lastUpdate: x.lastUpdateDate ?? x._meta?.lastUpdateDate ?? null,
    raw: x,
  }));
}

export function groupBySystem(xrefs) {
  const g = {};
  for (const x of xrefs) (g[x.sourceSystem] ||= []).push(x);
  return g;
}

/** Find change-list ids anywhere inside a record payload. */
export function findChangeListIds(value, found = new Set()) {
  if (Array.isArray(value)) value.forEach((v) => findChangeListIds(v, found));
  else if (isObj(value)) {
    for (const [k, v] of Object.entries(value)) {
      if (/^(changeListId|changelistId|pendingChangeListId)$/i.test(k) && typeof v === 'string' && v) found.add(v);
      else if (/^pendingChangeLists?$/i.test(k) && Array.isArray(v)) v.forEach((x) => typeof x === 'string' ? found.add(x) : findChangeListIds(x, found));
      else findChangeListIds(v, found);
    }
  }
  return [...found];
}

export const TERMINAL_CL_STATES = new Set(['APPROVED', 'REJECTED', 'CANCELLED', 'ABANDONED', 'COMPLETED']);

export function fmtDate(v) {
  if (!v) return '—';
  const d = typeof v === 'number' ? new Date(v) : new Date(String(v));
  return isNaN(d) ? String(v) : d.toLocaleString();
}

export function timeAgo(v) {
  const d = new Date(v);
  if (isNaN(d)) return '';
  const s = Math.round((Date.now() - d.getTime()) / 1000);
  if (s < 45) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
}
