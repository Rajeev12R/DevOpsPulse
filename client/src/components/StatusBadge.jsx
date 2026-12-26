const SERVICE_STYLES = {
  UP: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
  DEGRADED: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
  DOWN: 'bg-rose-500/10 text-rose-400 border-rose-500/30',
  PAUSED: 'bg-slate-500/10 text-slate-400 border-slate-500/30',
};

const INCIDENT_STATUS_STYLES = {
  OPEN: 'bg-rose-500/10 text-rose-400 border-rose-500/30',
  ACKNOWLEDGED: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
  RESOLVED: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
};

const SEVERITY_STYLES = {
  CRITICAL: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
  HIGH: 'bg-orange-500/15 text-orange-300 border-orange-500/40',
  MEDIUM: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  LOW: 'bg-blue-500/15 text-blue-300 border-blue-500/40',
};

export function ServiceStatusBadge({ status }) {
  const style = SERVICE_STYLES[status] || SERVICE_STYLES.PAUSED;
  const isLive = status === 'UP' || status === 'DOWN';
  const dotColor =
    status === 'UP'
      ? 'bg-emerald-400'
      : status === 'DEGRADED'
        ? 'bg-amber-400'
        : status === 'DOWN'
          ? 'bg-rose-400'
          : 'bg-slate-400';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide transition-colors ${style}`}
    >
      <span className="relative flex h-1.5 w-1.5">
        {isLive && (
          <span
            className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ${dotColor}`}
          />
        )}
        <span className={`relative inline-flex h-1.5 w-1.5 rounded-full ${dotColor}`} />
      </span>
      {status}
    </span>
  );
}

export function IncidentStatusBadge({ status }) {
  const style = INCIDENT_STATUS_STYLES[status] || INCIDENT_STATUS_STYLES.OPEN;
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium tracking-wide ${style}`}
    >
      {status}
    </span>
  );
}

export function SeverityBadge({ severity }) {
  const style = SEVERITY_STYLES[severity] || SEVERITY_STYLES.MEDIUM;
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium tracking-wide ${style}`}
    >
      {severity}
    </span>
  );
}
