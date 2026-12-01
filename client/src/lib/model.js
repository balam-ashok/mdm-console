// Helpers to read business-entity metadata (shapes vary between IDMC releases, so be defensive).
import { isObj } from './json.js';

const CHILD_KEYS = ['fields', 'field', 'children', 'attributes', 'fieldGroups', 'groups'];

const pick = (o, ...keys) => { for (const k of keys) if (o?.[k] !== undefined) return o[k]; return undefined; };

/** Flatten nested field definitions into rows with a path. */
export function flattenFields(meta) {
  const root = meta?.$root || meta?.businessEntity || meta?.entity || meta;
  const out = [];
  const walk = (node, prefix, depth) => {
    for (const key of CHILD_KEYS) {
      const kids = node?.[key];
      if (!Array.isArray(kids)) continue;
      for (const f of kids) {
        if (!isObj(f)) continue;
        const name = pick(f, 'name', 'fieldName', 'id', 'guid') || '?';
        const path = prefix ? `${prefix}.${name}` : name;
        const children = CHILD_KEYS.some((k) => Array.isArray(f[k]) && f[k].length);
        out.push({
          path, name, depth,
          label: pick(f, 'label', 'displayName', 'title') || '',
          type: pick(f, 'dataType', 'type', 'fieldType') || (children ? 'group' : ''),
          group: children,
          allowMany: !!pick(f, 'allowMany', 'multiValued', 'isMultiple'),
          required: !!pick(f, 'required', 'mandatory', 'isMandatory', 'notNull'),
          system: !!pick(f, 'system', 'isSystem', 'systemField') || String(name).startsWith('_'),
          searchable: !!pick(f, 'searchable', 'search', 'isSearchable'),
          trust: !!pick(f, 'trustEnabled', 'trust', 'trusted', 'enableTrust'),
          enabled: pick(f, 'enabled', 'isEnabled') !== false && pick(f, 'disabled') !== true,
          length: pick(f, 'length', 'maxLength', 'size'),
          lookup: pick(f, 'lookup', 'referenceEntity', 'lookupEntity', 'codeList'),
          validation: pick(f, 'validation', 'validations', 'rules', 'validationRules'),
          dependsOn: pick(f, 'dependsOn', 'dependency', 'dependencies', 'parentField'),
          raw: f,
        });
        walk(f, path, depth + 1);
      }
    }
  };
  walk(root, '', 0);
  return out;
}

/** Collect any validation/rule definitions found anywhere in the metadata. */
export function collectRules(meta) {
  const out = [];
  const walk = (node, path) => {
    if (Array.isArray(node)) { node.forEach((n, i) => walk(n, `${path}[${i}]`)); return; }
    if (!isObj(node)) return;
    for (const [k, v] of Object.entries(node)) {
      if (/^(validation|validations|validationRules|rules|ruleSets|dependencies|dependency)$/i.test(k) && v && (Array.isArray(v) ? v.length : Object.keys(v).length)) {
        (Array.isArray(v) ? v : [v]).forEach((r) => out.push({ path: path || '(entity)', kind: k, rule: r }));
      } else walk(v, path ? `${path}.${k}` : k);
    }
  };
  walk(meta, '');
  return out;
}
