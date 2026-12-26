import { AlertCircle, Inbox, Loader2, RefreshCw } from 'lucide-react';

export function LoadingState({ label = 'Loading data...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-slate-400">
      <Loader2 className="h-6 w-6 animate-spin text-blue-400" />
      <p className="mt-3 text-xs font-medium">{label}</p>
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-[#0b1120]/70 px-6 py-12 text-center">
      <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-3 text-slate-400 shadow-inner">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="mt-4 text-sm font-semibold text-slate-200">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-md text-xs text-slate-400 leading-relaxed">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-rose-900/50 bg-rose-950/20 px-6 py-10 text-center">
      <div className="rounded-xl border border-rose-900/50 bg-rose-950/40 p-2.5 text-rose-400">
        <AlertCircle className="h-5 w-5" />
      </div>
      <p className="mt-3 text-sm font-medium text-rose-200">{message || 'Failed to load data'}</p>
      <p className="mt-1 text-xs text-rose-300/70">
        Check your network connection or verify the API server is running.
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-rose-800/80 bg-rose-900/40 px-4 py-1.5 text-xs font-medium text-rose-100 transition-colors hover:bg-rose-900/70"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Try again
        </button>
      )}
    </div>
  );
}
