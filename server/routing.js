// Pure routing helpers for the stateless IDMC proxy.
// The browser calls same-origin paths (/auth, /api, /saas, /frs, /cai) and tells
// us which pod/region to talk to via headers. We map the path to the right
// Informatica host. Nothing is stored.

export const DEFAULT_POD = 'dm1-us.informaticacloud.com';
export const DEFAULT_REGION = 'usw1';

const POD_RE = /^([a-z0-9-]+\.)+informaticacloud\.com$/i;
const REGION_RE = /^[a-z0-9-]{2,16}$/i;

// /saas/<service>/... paths that live at the root of the SaaS host (prefix stripped)
const SAAS_ROOT_SERVICES = /^\/saas\/(cdiinsights-service|active-bpel|jls-di|activevos|scheduler-service)\//;

export function normalizeHost(value) {
  return String(value || '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .toLowerCase();
}

export function isValidPod(pod) {
  return POD_RE.test(pod);
}

export function isValidRegion(region) {
  return REGION_RE.test(region);
}

/** Build the four hosts for a pod + region. */
export function deriveHosts(pod, region) {
  return {
    loginHost: pod,
    apiHost: `${region}-mdm.${pod}`,
    saasHost: `${region}.${pod}`,
    caiHost: `${region}-cai.${pod}`,
  };
}

/**
 * Resolve a same-origin proxy path to an upstream URL.
 * @param {string} originalUrl e.g. "/api/ui-x360-app/...?x=1"
 * @returns {{host:string, path:string} | null}
 */
export function resolveUpstream(originalUrl, pod, region) {
  const h = deriveHosts(pod, region);
  const url = originalUrl;
  if (url.startsWith('/auth/')) return { host: h.loginHost, path: url.slice('/auth'.length) };
  if (url.startsWith('/api/')) return { host: h.apiHost, path: url.slice('/api'.length) };
  if (url.startsWith('/cai/')) return { host: h.caiHost, path: url.slice('/cai'.length) };
  if (url.startsWith('/frs/')) return { host: h.saasHost, path: url };
  if (url.startsWith('/saas/')) {
    return SAAS_ROOT_SERVICES.test(url)
      ? { host: h.saasHost, path: url.slice('/saas'.length) }
      : { host: h.saasHost, path: url };
  }
  return null;
}

// Headers we forward from the browser. Everything else (cookies, origin, etc.) is dropped.
const FORWARD_HEADERS = ['content-type', 'accept', 'x-infa-mdm-ui-component', 'x-http-method-override'];

/** Build upstream request headers. The single session header fans out to the
 *  three names different IDMC services expect. */
export function buildUpstreamHeaders(incoming) {
  const out = {};
  for (const name of FORWARD_HEADERS) {
    if (incoming[name]) out[name] = incoming[name];
  }
  const session = incoming['x-infa-session'];
  if (session && /^[A-Za-z0-9._\-]{8,512}$/.test(session)) {
    out['IDS-SESSION-ID'] = session;
    out['INFA-SESSION-ID'] = session;
    out['icSessionId'] = session;
  }
  if (!out.accept) out.accept = 'application/json, text/plain, */*';
  return out;
}
