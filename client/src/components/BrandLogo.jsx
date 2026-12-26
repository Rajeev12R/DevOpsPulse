export function BrandLogo({ compact = false, subtitle = 'Reliability Ops' }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500/20 to-violet-500/15 border border-blue-500/35 shadow-sm shadow-blue-500/10">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="h-4.5 w-4.5 text-blue-400"
          aria-hidden="true"
        >
          <path
            d="M3 12h4l2.5-6 4 12 2.5-6H21"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {!compact && (
        <div className="leading-tight">
          <span className="block text-sm font-semibold tracking-tight text-slate-100">
            DevOps<span className="text-blue-400">Pulse</span>
          </span>
          {subtitle && (
            <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-500">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
