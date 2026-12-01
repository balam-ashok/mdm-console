import { useMemo, useState } from 'react';
import { useSession } from '../lib/session.jsx';
import { DEFAULT_POD, DEFAULT_REGION, cleanHost, deriveHosts, detectRegion, isInfaHost } from '../lib/hosts.js';
import { Icon, Spinner, ErrorBox } from '../components/ui.jsx';
import Logo from '../components/Logo.jsx';

const FEATURES = [
  { icon: 'travel_explore', title: 'Entity search & 360 view', text: 'Find any master record across domains and open its fields, source records, history and raw JSON in one place.' },
  { icon: 'pending_actions', title: 'Pending change lists', text: 'Review, promote or abandon a stuck change list from the master record, with the exact request shown first.' },
  { icon: 'add_box', title: 'Add source record', text: 'Attach a new source contribution to an existing master with CREATE/UPDATE detection and mismatch checks.' },
  { icon: 'difference', title: 'Edit with diff preview', text: 'Change a master record and see the field-by-field diff and PATCH payload before anything is sent.' },
  { icon: 'monitor_heart', title: 'Live monitor & jobs', text: 'Watch records change in near real time and check MDM job instances and schedules.' },
  { icon: 'api', title: 'API explorer', text: 'Call any IDMC endpoint with your session. Copy as cURL, inspect status, latency and payload.' },
];

export default function Login() {
  const { login, loginWithSession } = useSession();
  const [mode, setMode] = useState('login');
  const [pod, setPod] = useState(DEFAULT_POD);
  const [appHost, setAppHost] = useState(`${DEFAULT_REGION}-mdm.${DEFAULT_POD}`);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [sessionId, setSessionId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const podHost = cleanHost(pod) || DEFAULT_POD;
  const region = detectRegion(podHost, appHost);
  const hosts = useMemo(() => (region ? deriveHosts(podHost, region) : null), [podHost, region]);
  const podOk = isInfaHost(podHost);
  const canSubmit = podOk && region && !busy && (mode === 'login' ? username.trim() && password : sessionId.trim());

  async function submit(e) {
    e.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setError('');
    try {
      if (mode === 'login') await login({ podHost, region, username, password });
      else await loginWithSession({ podHost, region, sessionId });
    } catch (err) {
      setError(err.message || String(err));
    } finally {
      setBusy(false);
      setPassword('');
    }
  }

  return (
    <div className="min-h-full bg-gradient-to-br from-brand-950 via-brand-900 to-slate-900">
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-10 lg:grid-cols-[1fr_420px] lg:py-16">
        <section className="text-brand-50">
          <Logo light />
          <div className="mt-10 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-accent-400">
            <Icon name="bolt" size={14} /> Informatica MDM SaaS · Business 360
          </div>
          <h1 className="mt-4 text-4xl font-semibold leading-tight text-white lg:text-5xl">
            Admin work on MDM, <span className="text-accent-400">without Postman.</span>
          </h1>
          <p className="mt-4 max-w-2xl text-base text-brand-100/80">
            A technical console for engineers, data stewards and admins. Common Business 360 API operations become
            guided screens: you always see the request before it runs, and the raw response after.
          </p>
          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            {FEATURES.map((f) => (
              <div key={f.title} className="rounded-lg border border-white/10 bg-white/5 p-4">
                <div className="flex items-center gap-2 font-medium text-white"><Icon name={f.icon} className="text-accent-400" />{f.title}</div>
                <p className="mt-1.5 text-sm text-brand-100/70">{f.text}</p>
              </div>
            ))}
          </div>
          <div className="mt-6 flex max-w-2xl items-start gap-2 rounded-lg border border-white/10 bg-white/5 p-3 text-sm text-brand-100/80">
            <Icon name="shield" className="mt-0.5 text-emerald-400" />
            <span>
              Your session ID is held in this browser tab's memory only and is cleared when you sign out or reload.
              Requests pass through this app's stateless proxy straight to your own IDMC pod; nothing is stored or logged.
            </span>
          </div>
        </section>

        <section className="card self-start p-6 shadow-2xl">
          <div className="mb-5 flex items-center gap-2">
            <Icon name="terminal" className="text-brand-600" />
            <div>
              <div className="font-semibold">Connect to your IDMC org</div>
              <div className="text-xs text-slate-500">Uses your normal IDMC credentials</div>
            </div>
          </div>

          <div className="mb-4 grid grid-cols-2 rounded-md bg-slate-100 p-1 text-sm dark:bg-slate-800">
            {[['login', 'Username & password'], ['session', 'Session ID']].map(([id, label]) => (
              <button key={id} type="button" onClick={() => { setMode(id); setError(''); }}
                className={`rounded px-2 py-1.5 font-medium ${mode === id ? 'bg-white shadow-sm dark:bg-slate-900' : 'text-slate-500'}`}>{label}</button>
            ))}
          </div>

          <form onSubmit={submit} className="space-y-3">
            <div>
              <label className="label" htmlFor="pod">Login / base pod host</label>
              <input id="pod" className="input font-mono" value={pod} onChange={(e) => setPod(e.target.value)} placeholder="dm-us.informaticacloud.com" />
              {!podOk && <div className="mt-1 text-xs text-red-600">Must be a *.informaticacloud.com host</div>}
            </div>
            <div>
              <label className="label" htmlFor="app">MDM application host <span className="normal-case text-slate-400">(from your MDM browser URL)</span></label>
              <input id="app" className="input font-mono" value={appHost} onChange={(e) => setAppHost(e.target.value)} placeholder="usw1-mdm.dm1-us.informaticacloud.com" />
              <div className={`mt-1 text-xs ${region ? 'text-emerald-600' : 'text-red-600'}`}>
                {region ? <>✓ Region detected: <span className="font-mono">{region}</span></> : 'Could not detect the region from this host'}
              </div>
            </div>

            {hosts && (
              <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-700 dark:bg-slate-800/50">
                <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Derived endpoints</div>
                <dl className="grid grid-cols-[48px_1fr] gap-x-2 gap-y-0.5 font-mono text-[11px]">
                  <dt className="text-slate-500">Login</dt><dd className="truncate">{hosts.loginHost}</dd>
                  <dt className="text-slate-500">API</dt><dd className="truncate">{hosts.apiHost}</dd>
                  <dt className="text-slate-500">SaaS</dt><dd className="truncate">{hosts.saasHost}</dd>
                  <dt className="text-slate-500">CAI</dt><dd className="truncate">{hosts.caiHost}</dd>
                </dl>
              </div>
            )}

            {mode === 'login' ? (
              <>
                <div>
                  <label className="label" htmlFor="user">Username</label>
                  <input id="user" className="input" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} />
                </div>
                <div>
                  <label className="label" htmlFor="pw">Password</label>
                  <input id="pw" type="password" className="input" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
                </div>
              </>
            ) : (
              <div>
                <label className="label" htmlFor="sid">IDS session ID</label>
                <textarea id="sid" rows={3} className="input font-mono text-xs" value={sessionId} onChange={(e) => setSessionId(e.target.value)}
                  placeholder="Paste the IDS-SESSION-ID from an active IDMC browser session" />
                <div className="mt-1 text-xs text-slate-500">Useful for SAML/SSO orgs where password login is disabled.</div>
              </div>
            )}

            <ErrorBox title="Could not connect">{error}</ErrorBox>

            <button type="submit" className="btn-primary w-full justify-center py-2" disabled={!canSubmit}>
              {busy ? <Spinner /> : <Icon name="login" />} {mode === 'login' ? 'Sign in' : 'Connect with session'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
