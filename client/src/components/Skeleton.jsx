export function SkeletonBlock({ className = '' }) {
  return (
    <div
      className={`animate-pulse rounded-lg bg-slate-800/60 ${className}`}
      aria-hidden="true"
    />
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="rounded-xl border border-slate-800/80 bg-[#0b1120] p-4 space-y-3">
            <SkeletonBlock className="h-3 w-24" />
            <SkeletonBlock className="h-7 w-16" />
            <SkeletonBlock className="h-2.5 w-32" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800/80 bg-[#0b1120] p-5 space-y-4">
          <SkeletonBlock className="h-4 w-44" />
          <SkeletonBlock className="h-56 w-full" />
        </div>
        <div className="rounded-xl border border-slate-800/80 bg-[#0b1120] p-5 space-y-4">
          <SkeletonBlock className="h-4 w-44" />
          <SkeletonBlock className="h-56 w-full" />
        </div>
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 5 }) {
  return (
    <div className="rounded-xl border border-slate-800/80 bg-[#0b1120] overflow-hidden">
      <div className="border-b border-slate-800/80 bg-slate-900/40 px-4 py-3 flex gap-6">
        <SkeletonBlock className="h-3 w-28" />
        <SkeletonBlock className="h-3 w-20" />
        <SkeletonBlock className="h-3 w-20" />
        <SkeletonBlock className="h-3 w-24 ml-auto" />
      </div>
      <div className="divide-y divide-slate-800/60">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="px-4 py-4 flex items-center justify-between gap-4">
            <div className="space-y-2 flex-1">
              <SkeletonBlock className="h-3.5 w-44" />
              <SkeletonBlock className="h-2.5 w-64" />
            </div>
            <SkeletonBlock className="h-5 w-16 rounded-full" />
            <SkeletonBlock className="h-3 w-16" />
            <SkeletonBlock className="h-7 w-24" />
          </div>
        ))}
      </div>
    </div>
  );
}
