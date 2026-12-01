import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setConnection, setUnauthorizedHandler } from './api.js';
import { EP, FALLBACK_DOMAINS } from './endpoints.js';
import { getSettings } from './settings.js';

const Ctx = createContext(null);
export const useSession = () => useContext(Ctx);

/** Preferred starting domain: Organization if the tenant has it, else the first one. */
export const defaultDomain = (domains) => {
  const pref = getSettings().defaultDomain;
  return (domains.find((d) => d.id === pref) || domains.find((d) => d.id === 'c360.organization') || domains[0] || { id: 'c360.organization' }).id;
};

function pickOrg(data) {
  const list = Array.isArray(data) ? data : data?.orgs || data?.entries || data?.value || null;
  const o = list ? list.find((x) => x?.isCurrent || x?.current || x?.currentOrg) || list[0] || {} : data || {};
  return { orgId: o.orgId || o.id || '', orgName: o.orgName || o.name || '' };
}

export function SessionProvider({ children }) {
  const [conn, setConn] = useState(null);
  const [expired, setExpired] = useState(false);
  const [domains, setDomains] = useState(FALLBACK_DOMAINS);
  const [domainsLoaded, setDomainsLoaded] = useState(false);

  const apply = useCallback((c) => {
    setConnection(c);
    setConn(c);
    setExpired(false);
  }, []);

  const login = useCallback(async ({ podHost, region, username, password }) => {
    const r = await api(EP.login, {
      method: 'POST', pod: podHost, region, session: null,
      body: { username: username.trim(), password },
    });
    if (!r.ok) throw new Error(`Login failed: ${r.error || r.status}`);
    const d = r.data || {};
    if (!d.sessionId) throw new Error('Login returned no sessionId');
    apply({
      podHost, region, sessionId: d.sessionId,
      username: d.name || username.trim(),
      orgId: d.currentOrgId || d.orgId || '',
      orgName: d.currentOrgName || d.orgName || '',
      connectedAt: new Date().toISOString(),
    });
  }, [apply]);

  const loginWithSession = useCallback(async ({ podHost, region, sessionId }) => {
    const sid = sessionId.trim();
    if (!sid) throw new Error('Session ID is empty');
    const r = await api(EP.orgs, { pod: podHost, region, session: sid });
    if (!r.ok) throw new Error(`Session check failed: ${r.error || r.status}`);
    const org = pickOrg(r.data);
    apply({ podHost, region, sessionId: sid, username: null, ...org, connectedAt: new Date().toISOString() });
  }, [apply]);

  const logout = useCallback(() => {
    setConnection(null);
    setConn(null);
    setDomains(FALLBACK_DOMAINS);
    setDomainsLoaded(false);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => setExpired(true));
  }, []);

  // Load business entities from the tenant model
  useEffect(() => {
    if (!conn) return;
    let cancelled = false;
    api(EP.businessEntities).then((r) => {
      if (cancelled || !r.ok) return;
      const list = (Array.isArray(r.data?.value) ? r.data.value : []).map((doc) => {
        const guid = doc.customAttributes?.stringAttrs?.find((a) => a.name === 'guid')?.value;
        const id = guid || doc.name || doc.id;
        return id ? { id, label: doc.name || id } : null;
      }).filter(Boolean);
      if (list.length) setDomains(list.sort((a, b) => a.label.localeCompare(b.label)));
    }).finally(() => !cancelled && setDomainsLoaded(true));
    return () => { cancelled = true; };
  }, [conn]);

  const value = useMemo(() => ({
    conn, expired, domains, domainsLoaded, login, loginWithSession, logout,
    domainLabel: (id) => domains.find((d) => d.id === id)?.label || id,
  }), [conn, expired, domains, domainsLoaded, login, loginWithSession, logout]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
