export default function Logo({ light = false, compact = false }) {
  return (
    <div className="flex items-center gap-2.5">
      <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="7" fill={light ? '#ffffff1a' : '#196662'} />
        <path d="M9 9h7a7 7 0 010 14H9z" fill="none" stroke="#fbbf24" strokeWidth="3" />
        <circle cx="16" cy="16" r="2.2" fill={light ? '#fff' : '#d5f4ef'} />
      </svg>
      {!compact && (
        <div className="leading-tight">
          <div className={`text-sm font-semibold tracking-tight ${light ? 'text-white' : 'text-slate-900 dark:text-white'}`}>DataInfa</div>
          <div className={`text-[10px] font-semibold uppercase tracking-[0.18em] ${light ? 'text-accent-400' : 'text-brand-600 dark:text-brand-400'}`}>MDM Console</div>
        </div>
      )}
    </div>
  );
}
