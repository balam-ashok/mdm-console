// Host derivation shared by the login form and request previews.
export const DEFAULT_POD = 'dm1-us.informaticacloud.com';
export const DEFAULT_REGION = 'usw1';

export const cleanHost = (v) =>
  String(v || '').trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '').replace(/\s/g, '').toLowerCase();

export const isInfaHost = (h) => /^([a-z0-9-]+\.)+informaticacloud\.com$/i.test(h);

/**
 * Work out pod + region from what the user typed.
 * podInput:  e.g. dm1-us.informaticacloud.com
 * appInput:  the host from their MDM browser URL, e.g. usw1-mdm.dm1-us.informaticacloud.com
 */
export function detectRegion(podInput, appInput) {
  const pod = cleanHost(podInput) || DEFAULT_POD;
  const app = cleanHost(appInput);
  if (!app) return null;
  for (const suffix of [`-mdm.${pod}`, `-cai.${pod}`, `.${pod}`]) {
    if (app.endsWith(suffix)) {
      const r = app.slice(0, app.length - suffix.length);
      if (/^[a-z0-9-]+$/.test(r)) return r;
    }
  }
  // App host on a different pod than typed: take first label, strip -mdm/-cai
  const first = app.split('.')[0].replace(/-(mdm|cai)$/, '');
  return /^[a-z0-9-]{2,16}$/.test(first) ? first : null;
}

export function deriveHosts(pod, region) {
  return {
    loginHost: pod,
    apiHost: `${region}-mdm.${pod}`,
    saasHost: `${region}.${pod}`,
    caiHost: `${region}-cai.${pod}`,
  };
}

const SAAS_ROOT = /^\/saas\/(cdiinsights-service|active-bpel|jls-di|activevos|scheduler-service)\//;

/** The real Informatica URL a same-origin proxy path resolves to (for display/cURL). */
export function upstreamUrl(path, pod, region) {
  const h = deriveHosts(pod, region);
  if (path.startsWith('/auth/')) return `https://${h.loginHost}${path.slice(5)}`;
  if (path.startsWith('/api/')) return `https://${h.apiHost}${path.slice(4)}`;
  if (path.startsWith('/cai/')) return `https://${h.caiHost}${path.slice(4)}`;
  if (path.startsWith('/frs/')) return `https://${h.saasHost}${path}`;
  if (path.startsWith('/saas/')) return `https://${h.saasHost}${SAAS_ROOT.test(path) ? path.slice(5) : path}`;
  return path;
}

/** Turn a full Informatica URL (pasted by a user) back into a proxy path. */
export function toProxyPath(input, pod, region) {
  const s = String(input || '').trim();
  if (s.startsWith('/')) return s;
  let u;
  try { u = new URL(s); } catch { return null; }
  const h = deriveHosts(pod, region);
  const p = u.pathname + u.search;
  if (u.host === h.apiHost) return `/api${p}`;
  if (u.host === h.caiHost) return `/cai${p}`;
  if (u.host === h.loginHost) return `/auth${p}`;
  if (u.host === h.saasHost) {
    if (p.startsWith('/saas/') || p.startsWith('/frs/')) return p;
    return `/saas${p}`;
  }
  return null;
}
