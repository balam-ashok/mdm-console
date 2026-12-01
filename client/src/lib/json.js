// JSON utilities: flatten, diff, minimal patch, downloads.

export const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Flatten nested JSON into { "a.b[0].c": value } */
export function flatten(value, prefix = '', out = {}) {
  if (Array.isArray(value)) {
    if (value.length === 0 && prefix) out[prefix] = [];
    value.forEach((v, i) => flatten(v, `${prefix}[${i}]`, out));
  } else if (isObj(value)) {
    const keys = Object.keys(value);
    if (keys.length === 0 && prefix) out[prefix] = {};
    for (const k of keys) flatten(value[k], prefix ? `${prefix}.${k}` : k, out);
  } else if (prefix) {
    out[prefix] = value;
  }
  return out;
}

/** Field-by-field diff between two objects. */
export function diff(before, after) {
  const a = flatten(before || {});
  const b = flatten(after || {});
  const rows = [];
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const inA = k in a;
    const inB = k in b;
    if (inA && !inB) rows.push({ path: k, op: 'REMOVED', before: a[k], after: undefined });
    else if (!inA && inB) rows.push({ path: k, op: 'ADDED', before: undefined, after: b[k] });
    else if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) rows.push({ path: k, op: 'CHANGED', before: a[k], after: b[k] });
  }
  return rows.sort((x, y) => x.path.localeCompare(y.path));
}

/** Build a minimal PATCH body: top-level keys whose value changed (whole value sent). */
export function minimalPatch(before, after) {
  const out = {};
  const keys = new Set([...Object.keys(before || {}), ...Object.keys(after || {})]);
  for (const k of keys) {
    if (JSON.stringify(before?.[k]) !== JSON.stringify(after?.[k])) out[k] = after?.[k] ?? null;
  }
  return out;
}

/** Remove system/bookkeeping fields before editing or re-submitting. */
export function stripSystem(record) {
  if (!isObj(record)) return record;
  const out = {};
  for (const [k, v] of Object.entries(record)) {
    if (k.startsWith('_')) continue; // _meta, _contentMeta, _links ...
    out[k] = cleanDeep(v);
  }
  return out;
}

function cleanDeep(v) {
  if (Array.isArray(v)) return v.map(cleanDeep);
  if (isObj(v)) {
    const o = {};
    for (const [k, x] of Object.entries(v)) {
      if (k === '_meta' || k === '_contentMeta' || k === '_links') continue;
      o[k] = cleanDeep(x);
    }
    return o;
  }
  return v;
}

export const pretty = (v) => {
  if (typeof v === 'string') {
    try { return JSON.stringify(JSON.parse(v), null, 2); } catch { return v; }
  }
  return JSON.stringify(v, null, 2);
};

export const fmtVal = (v) => {
  if (v === undefined) return '';
  if (v === null) return 'null';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
};

export function parseJson(text) {
  try {
    const v = JSON.parse(text);
    return { ok: true, value: v };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

// ------------------------------------------------------------- downloads
export function download(filename, content, type = 'application/json') {
  const blob = new Blob([content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function toCsv(rows) {
  if (!rows.length) return '';
  const flat = rows.map((r) => flatten(r));
  const cols = [...new Set(flat.flatMap((r) => Object.keys(r)))];
  const esc = (v) => {
    const s = v === undefined || v === null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(','), ...flat.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n');
}

export const copy = async (text) => {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
};
