# DataInfa MDM Console

A technical admin console for **Informatica MDM SaaS (Business 360)** on IDMC. It covers common admin API operations
with guided screens, so you don't need Postman for them. Every write shows the exact request, with a payload you can edit, before it runs.

## Features (v0.1 — core)

| Area | What it does |
|---|---|
| **Login** | IDMC username/password (`identity-service` Login) or paste an existing IDS session ID (for SSO orgs). Works out the login, API, SaaS and CAI hosts from the pod host and MDM app URL. |
| **Live Monitor** | Polls records changed today per business entity: insert/update/delete feed, user filters and exclusions. Click a row to open its 360 view. |
| **Entity Search** | Search any business entity by term, date range, updated-by, state and custom field filters. Paging and JSON/CSV export. |
| **Entity 360** | Fields (flattened, with system fields hidden), source records grouped by system, history feed, pending change lists, raw JSON, export. |
| **Record Edit** | Edit master JSON → live field-by-field diff → PATCH (changed fields only) or PUT, through a request preview. |
| **Pending Data** | Open change lists by ID or from the record. **Review / Promote / Abandon** via `bes/api/v1/persist?_final=true`, with an editable payload, a changeListId mismatch check, and a typed confirmation for Abandon. |
| **Add Source Record** | Pick fields from the master, choose a source system and key (existing keys shown by system), auto **CREATE vs UPDATE** detection, a key lookup that catches keys belonging to another master or entity type, then a confirmation summary. |
| **Jobs** | MDM job instances (state counts, duration, raw JSON) and job schedules. |
| **API Explorer** | Presets for about 25 common endpoints. Paste any full Informatica URL. cURL copy (session redacted), request history and Postman collection export. |

## How it works

```
Browser (React)  ──same-origin──▶  Node proxy (Express)  ──HTTPS──▶  <region>-mdm.<pod>, <region>.<pod>, <region>-cai.<pod>, <pod>
                  /api /saas /cai /auth /frs        x-infa-target-pod / x-infa-target-region headers pick the host
```

* The browser can't call IDMC directly (CORS), so a **stateless** proxy forwards each call.
  It only accepts `*.informaticacloud.com` pods, forwards only a small header allowlist, drops cookies, and never stores or logs payloads or sessions.
* The session ID is kept **in memory in the browser tab only**. Reloading or signing out clears it.
* One `x-infa-session` header from the browser becomes `IDS-SESSION-ID`, `INFA-SESSION-ID` and `icSessionId`, so MDM, platform v3 and v2 APIs all work.
* Fonts and icons are bundled. The page loads nothing from third-party CDNs.

## Run locally

```bash
npm run install:all
npm run dev            # proxy on :8080, UI on http://localhost:5173
```

### Try it without an IDMC org

```bash
node scripts/mock-pod.js                                  # fake pod on :4010
npm run build && MOCK_UPSTREAM=http://localhost:4010 npm start
# open http://localhost:8080 and sign in with any username/password
```

## Deploy (Render)

`render.yaml` is included. Create a new **Blueprint** from this repo, or a Web Service with:

* Build: `npm install && npm run build`
* Start: `npm start`
* Health check: `/healthz`

Any Node 18+ host works the same way (Azure App Service, a VM, Docker).

## Project layout

```
server/            Express proxy + routing (unit tested: npm test)
client/src/pages   Monitor, Search, Entity360, RecordEdit, AddSourceRecord, PendingData, Jobs, ApiExplorer
client/src/lib     api client, host derivation, endpoints, MDM helpers, JSON diff
scripts/mock-pod.js  local fake pod for demos
```

## Roadmap (next phases)

Vader rule debugger and validate sandbox · Trust scores and trust matrix · Data model / page layout explorer ·
RBAC inspector (role → permission → field) · CDI job monitor and execution trace (B360 job → CAI → taskflow → CDI) ·
CAI process monitor · Reference 360 export · Audit and activity log.

## Notes

* Endpoint shapes for the internal `ui-x360-app` services (change lists, history feed, source records) are not public APIs and can change between IDMC releases.
  Responses are parsed defensively, and the raw JSON is always available.
* Write operations go to live data. Test against a sandbox org first.
