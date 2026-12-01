import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import { EP } from './endpoints.js';

/** Load a master record by business ID (default) or internal entity ID. */
export function useEntity(domain, id, by = 'businessId') {
  const [res, setRes] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);

  const reload = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    if (!domain || !id) return;
    let cancelled = false;
    setLoading(true);
    const path = by === 'entityId' ? EP.besEntity(domain, id) : EP.entityByBusinessId(domain, id);
    api(path).then((r) => {
      if (!cancelled) { setRes(r); setLoading(false); }
    });
    return () => { cancelled = true; };
  }, [domain, id, by, tick]);

  const record = res?.ok ? (res.data?.$root || res.data) : null;
  return { res, record, loading, reload };
}

/** Source records contributing to a master: members list + bulk fetch of full records. */
export async function loadSourceRecords(domain, businessId) {
  const m = await api(EP.entityMembers(domain, businessId));
  if (!m.ok) return { ok: false, error: m.error, members: [], records: [], res: m };
  const members = (m.data?.content || m.data?.item || (Array.isArray(m.data) ? m.data : [])).map((x) => ({
    sourceSystem: x.sourceSystem ?? x.id?.sourceSystem ?? x._meta?.sourceSystem ?? '(unknown)',
    sourcePKey: x.sourcePKey ?? x.id?.sourcePKey ?? x._meta?.sourcePKey ?? '',
    raw: x,
  }));
  if (!members.length) return { ok: true, members, records: [], res: m };
  const b = await api(EP.sourceRecordsBulk(domain), {
    method: 'POST',
    body: members.map(({ sourceSystem, sourcePKey }) => ({ sourceSystem, sourcePKey })),
  });
  const list = b.ok && Array.isArray(b.data) ? b.data : [];
  const byKey = new Map();
  list.forEach((rec, i) => {
    const meta = rec?.$root?._meta ?? rec?._meta ?? {};
    const ss = meta.id?.sourceSystem ?? meta.sourceSystem ?? members[i]?.sourceSystem;
    const pk = meta.id?.sourcePKey ?? meta.sourcePKey ?? members[i]?.sourcePKey;
    byKey.set(`${ss}::${pk}`, rec?.$root ?? rec);
  });
  return {
    ok: true,
    members,
    records: members.map((mm) => ({ ...mm, record: byKey.get(`${mm.sourceSystem}::${mm.sourcePKey}`) ?? null })),
    res: m,
  };
}
