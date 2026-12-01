import express from 'express';
import compression from 'compression';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_POD,
  DEFAULT_REGION,
  normalizeHost,
  isValidPod,
  isValidRegion,
  resolveUpstream,
  buildUpstreamHeaders,
} from './routing.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 8080;
const TIMEOUT_MS = Number(process.env.UPSTREAM_TIMEOUT_MS) || 90_000;
// For local testing only: send every upstream call to <MOCK_UPSTREAM>/<host><path>
const MOCK_UPSTREAM = process.env.MOCK_UPSTREAM || '';

const app = express();
app.disable('x-powered-by');
app.use(compression());

// Basic security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
  next();
});

app.get('/healthz', (_req, res) => res.json({ ok: true }));

// ---------------------------------------------------------------- proxy
const raw = express.raw({ type: () => true, limit: '20mb' });

async function proxy(req, res) {
  const pod = normalizeHost(req.headers['x-infa-target-pod'] || DEFAULT_POD);
  const region = String(req.headers['x-infa-target-region'] || DEFAULT_REGION).trim().toLowerCase();

  if (!isValidPod(pod)) return res.status(400).json({ error: 'Invalid target pod. Must be *.informaticacloud.com' });
  if (!isValidRegion(region)) return res.status(400).json({ error: 'Invalid target region' });

  const target = resolveUpstream(req.originalUrl, pod, region);
  if (!target) return res.status(404).json({ error: 'Unknown proxy route' });

  const url = MOCK_UPSTREAM
    ? `${MOCK_UPSTREAM}/${target.host}${target.path}`
    : `https://${target.host}${target.path}`;

  const hasBody = !['GET', 'HEAD'].includes(req.method) && req.body && req.body.length;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  // Abort the upstream call if the browser goes away before we answer
  res.on('close', () => { if (!res.writableEnded) controller.abort(); });

  try {
    const upstream = await fetch(url, {
      method: req.method,
      headers: buildUpstreamHeaders(req.headers),
      body: hasBody ? req.body : undefined,
      redirect: 'manual',
      signal: controller.signal,
    });

    res.status(upstream.status);
    res.setHeader('x-upstream-host', target.host);
    for (const name of ['content-type', 'content-disposition', 'location']) {
      const v = upstream.headers.get(name);
      if (v) res.setHeader(name, v);
    }
    res.setHeader('Cache-Control', 'no-store');
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.end(buf);
  } catch (err) {
    const aborted = err?.name === 'AbortError';
    if (!res.headersSent) {
      res.status(aborted ? 504 : 502).json({
        error: aborted ? 'Upstream timed out' : 'Could not reach Informatica host',
        host: target.host,
        detail: aborted ? undefined : String(err?.cause?.code || err?.message || err),
      });
    }
  } finally {
    clearTimeout(timer);
  }
}

for (const prefix of ['/auth', '/api', '/saas', '/frs', '/cai']) {
  app.use(prefix, raw, proxy);
}

// ---------------------------------------------------------------- static client
const dist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(dist)) {
  // Hashed build assets can be cached forever; index.html never.
  app.use('/assets', express.static(path.join(dist, 'assets'), { immutable: true, maxAge: '365d' }));
  app.use(express.static(dist, { index: false, maxAge: 0 }));
  app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.listen(PORT, () => {
  console.log(`DataInfa MDM Console listening on :${PORT}${MOCK_UPSTREAM ? ` (mock upstream ${MOCK_UPSTREAM})` : ''}`);
});
