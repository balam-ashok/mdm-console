# DataInfa MDM Console

A technical admin console for **Informatica MDM SaaS (Business 360)** on IDMC. It covers common admin API operations
with guided screens, so you don't need Postman for them. Every write shows the exact request, with a payload you can edit, before it runs.

## Modules (v0.2)

Top navigation, in the same order as the app:

| Module | What it shows |
|---|---|
| **Home** | Org header, quick record lookup, CDI health for the last 7 days (success / failed / warning / suspended / running), module tiles |
| **Dashboard** | Records updated in a date window, in domain tabs, with an updated-by filter and saved exclude-users list |
| **Security** | Roles & RBAC (role × field permission grid), **Access Inspector** (user → roles → permissions), RBAC/ABAC rules, platform users |
| **Jobs** | MDM job instances and schedules, **CDI Monitor** (JobLogEntries by window, status cards, running now), rejections by job instance, egress insights, job definitions, audit log |
| **Data Model** | Business-entity field tree (groups, mandatory, system, searchable, trust, lookups), validation & dependencies, entity models, page layouts, tenant model |
| **Vader** | Validation and enrichment rules per entity as an execution tree (group → ordered rules), scenario groups, enrichment plugin config, validate sandbox (persist preview) |
| **Trust Scores** | Source systems/providers, trust-enabled fields, **trust matrix** (field × source heat map), match model |
| **Entity** | Search → 360 view (fields, source records, history, pending, raw), record edit with diff, Add Source Record |
| **CDI Deps** | Pick any asset and see what it uses and what uses it, then click through the chain |
| **Migration** | Export jobs (log, package download) and create a new export package |
| **Inventory** | Every asset in the org with counts by type, and a link to its dependencies |
| **Pipelines** | DI assets behind each business entity, provider mappings, job definitions, taskflow status |
| **Monitor** | Live insert/update/delete feed |
| **CAI** | CAI process instances (MDM workflows only, or all) and the API dashboard |
| **CAI Connectors** | Connections, CAI app connections, service connectors |
| **Admin** | Org schedules (**timeline** with projected runs or a table, time-zone switch), taskflow schedules, connections, data model export |
| **Pending** | Review / Promote / Abandon change lists |
| **API** | API explorer with presets, cURL and Postman export. Every table's **API** button opens its request here |
| **R360** | Reference 360 model export, data export and code lists |
| **Settings** | Default entity, poll interval, exclude users and which modules show in the top bar |

Every table supports search, sorting, expanding a row to its raw JSON, and CSV/JSON export.
Write operations always go through a request preview with an editable payload.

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

## Notes

* Endpoint shapes for the internal `ui-x360-app` services (change lists, history feed, source records) are not public APIs and can change between IDMC releases.
  Responses are parsed defensively, and the raw JSON is always available.
* Write operations go to live data. Test against a sandbox org first.
