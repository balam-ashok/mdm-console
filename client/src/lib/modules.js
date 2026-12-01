// Every top-level module in the console. Used by the nav, Home and Settings.
export const MODULES = [
  { id: 'home', path: '/', label: 'Home', icon: 'home', desc: 'Start page: module overview and CDI health for the last 7 days.' },
  { id: 'dashboard', path: '/dashboard', label: 'Dashboard', icon: 'dashboard', desc: "Today's updated records across all domains, filtered by user and date." },
  { id: 'security', path: '/security', label: 'Security', icon: 'admin_panel_settings', desc: 'Roles, role → business entity permissions, RBAC rules and platform users.' },
  { id: 'jobs', path: '/jobs', label: 'Jobs', icon: 'schedule', desc: 'MDM job instances and schedules, CDI runs, rejections, egress and audit log.' },
  { id: 'datamodel', path: '/datamodel', label: 'Data Model', icon: 'schema', desc: 'Business entity fields, field groups, validation and the tenant model.' },
  { id: 'vader', path: '/vader', label: 'Vader', icon: 'rule', desc: 'Validation and enrichment rules by business entity, scenario groups and plugins.' },
  { id: 'trust', path: '/trust', label: 'Trust Scores', icon: 'verified', desc: 'Source systems, field trust configuration and the match model.' },
  { id: 'entity', path: '/entity', label: 'Entity', icon: 'travel_explore', desc: 'Search master records and open the 360° view, edit and source records.' },
  { id: 'cdideps', path: '/cdi-deps', label: 'CDI Deps', icon: 'device_hub', desc: 'What an IDMC asset uses and what uses it.' },
  { id: 'migration', path: '/migration', label: 'Migration', icon: 'sync_alt', desc: 'Export packages of IDMC assets and track export jobs.' },
  { id: 'inventory', path: '/inventory', label: 'Inventory', icon: 'inventory_2', desc: 'All assets in the org by type: business entities, mappings, taskflows…' },
  { id: 'pipelines', path: '/pipelines', label: 'Pipelines', icon: 'hub', desc: 'Data integration assets behind each business entity, provider mappings and job definitions.' },
  { id: 'monitor', path: '/monitor', label: 'Monitor', icon: 'monitor_heart', desc: 'Live feed of inserts, updates and deletes.' },
  { id: 'cai', path: '/cai', label: 'CAI', icon: 'account_tree', desc: 'CAI process instances for MDM workflows and the API dashboard.' },
  { id: 'connectors', path: '/cai-connectors', label: 'CAI Connectors', icon: 'cable', desc: 'Connections and app connectors used by integrations.' },
  { id: 'admin', path: '/admin', label: 'Admin', icon: 'manage_accounts', desc: 'Org schedules (timeline), taskflow schedules, connections and model export.' },
  { id: 'pending', path: '/pending', label: 'Pending', icon: 'pending_actions', desc: 'Review, promote or abandon pending change lists.' },
  { id: 'api', path: '/api', label: 'API', icon: 'api', desc: 'Call any IDMC endpoint with your session.' },
  { id: 'r360', path: '/r360', label: 'R360', icon: 'library_books', desc: 'Reference 360: export model and code-list data.' },
  { id: 'settings', path: '/settings', label: 'Settings', icon: 'settings', desc: 'Preferences, default domain, polling and visible modules.' },
];

export const moduleFor = (pathname) =>
  MODULES.filter((m) => m.path !== '/').find((m) => pathname === m.path || pathname.startsWith(`${m.path}/`))
  || (pathname.startsWith('/entity') ? MODULES.find((m) => m.id === 'entity') : MODULES[0]);
