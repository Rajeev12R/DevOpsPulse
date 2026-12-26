import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Edit3,
  ExternalLink,
  LayoutGrid,
  List,
  Pause,
  Play,
  Plus,
  Search,
  Server,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { TableSkeleton } from '../components/Skeleton';
import { EmptyState, ErrorState } from '../components/StateViews';
import { ServiceStatusBadge } from '../components/StatusBadge';
import { useToast } from '../context/ToastContext';
import { servicesApi } from '../services/api';
import { formatLatency, formatRelativeTime } from '../utils/formatters';

export function ServicesPage() {
  const { addToast } = useToast();
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState('table');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchServices = useCallback(async () => {
    setError('');
    try {
      const { services: list } = await servicesApi.list({
        status: statusFilter,
        search: search.trim() || undefined,
      });
      setServices(list);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    fetchServices();
  }, [fetchServices]);

  const handleToggle = async (svc) => {
    try {
      const { service } = await servicesApi.toggle(svc._id);
      setServices((prev) => prev.map((item) => (item._id === svc._id ? service : item)));
      addToast(
        service.isEnabled ? `Resumed monitoring for ${service.name}` : `Paused monitoring for ${service.name}`,
        'success'
      );
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await servicesApi.remove(deleteTarget._id);
      setServices((prev) => prev.filter((item) => item._id !== deleteTarget._id));
      addToast(`Deleted ${deleteTarget.name}`, 'success');
      setDeleteTarget(null);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setDeleting(false);
    }
  };

  const hasActiveFilter = statusFilter !== 'ALL' || search.trim().length > 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs text-slate-400">
            Configure HTTP/HTTPS health-check endpoints, intervals, and failure thresholds.
          </p>
        </div>
        <Link
          to="/services/new"
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white shadow-sm shadow-blue-600/20 transition-colors hover:bg-blue-500 self-start sm:self-auto"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Service
        </Link>
      </div>

      {/* Filters & View Switcher */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search services by name or URL..."
            className="w-full rounded-lg border border-slate-800 bg-[#0b1120] pl-9 pr-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {['ALL', 'UP', 'DEGRADED', 'DOWN', 'PAUSED'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  statusFilter === st
                    ? 'border-blue-500/40 bg-blue-600/20 text-blue-300'
                    : 'border-slate-800 bg-[#0b1120] text-slate-400 hover:text-slate-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="flex rounded-lg border border-slate-800 bg-[#0b1120] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`rounded-md p-1.5 transition-colors ${
                viewMode === 'table' ? 'bg-slate-800 text-slate-100' : 'text-slate-500 hover:text-slate-300'
              }`}
              title="Table view"
            >
              <List className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`rounded-md p-1.5 transition-colors ${
                viewMode === 'cards' ? 'bg-slate-800 text-slate-100' : 'text-slate-500 hover:text-slate-300'
              }`}
              title="Card view"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={5} />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchServices} />
      ) : services.length === 0 ? (
        <EmptyState
          icon={Server}
          title={hasActiveFilter ? 'No matching services' : 'No services registered yet'}
          description={
            hasActiveFilter
              ? 'Try clearing your search query or selecting a different status filter.'
              : 'Register an HTTP or HTTPS endpoint to start automated health checks and incident detection.'
          }
          action={
            hasActiveFilter ? (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('ALL');
                  setSearch('');
                }}
                className="rounded-lg border border-slate-700 bg-slate-800/60 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                Clear Filters
              </button>
            ) : (
              <Link
                to="/services/new"
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-500"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Service
              </Link>
            )
          }
        />
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((svc) => (
            <div
              key={svc._id}
              className="rounded-xl border border-slate-800/80 bg-[#0b1120] p-5 flex flex-col justify-between transition-colors hover:border-slate-700/80"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <Link
                    to={`/services/${svc._id}`}
                    className="text-sm font-semibold text-slate-100 hover:text-blue-400 truncate"
                  >
                    {svc.name}
                  </Link>
                  <ServiceStatusBadge status={svc.status} />
                </div>
                <p className="mt-1.5 text-[11px] font-mono text-slate-500 truncate">
                  {svc.method} {svc.url}
                </p>

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg border border-slate-800/70 bg-[#060913] p-2.5 text-[11px]">
                  <div>
                    <span className="text-slate-500 block">Latency</span>
                    <span className="font-medium text-slate-200 tabular-nums">
                      {formatLatency(svc.lastResponseTimeMs)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Interval</span>
                    <span className="font-medium text-slate-200 tabular-nums">{svc.intervalSeconds}s</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Checked</span>
                    <span className="font-medium text-slate-200">{formatRelativeTime(svc.lastCheckedAt)}</span>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between pt-3 border-t border-slate-800/70">
                <Link
                  to={`/services/${svc._id}`}
                  className="text-xs font-medium text-blue-400 hover:text-blue-300"
                >
                  Inspect →
                </Link>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleToggle(svc)}
                    title={svc.isEnabled ? 'Pause monitoring' : 'Resume monitoring'}
                    className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                  >
                    {svc.isEnabled ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  </button>
                  <Link
                    to={`/services/${svc._id}/edit`}
                    title="Edit service"
                    className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(svc)}
                    title="Delete service"
                    className="rounded-lg border border-slate-800 p-1.5 text-rose-400/80 hover:bg-rose-950/50 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-800/80 bg-[#0b1120]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800/80 text-slate-400 bg-slate-900/40">
              <tr>
                <th className="px-4 py-3 font-medium">Service</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Interval</th>
                <th className="px-4 py-3 font-medium">Latency</th>
                <th className="px-4 py-3 font-medium">Last Check</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {services.map((svc) => (
                <tr key={svc._id} className="transition-colors hover:bg-slate-800/25">
                  <td className="px-4 py-3.5">
                    <Link to={`/services/${svc._id}`} className="font-medium text-slate-100 hover:text-blue-400">
                      {svc.name}
                    </Link>
                    <div className="text-[11px] text-slate-500 truncate max-w-xs mt-0.5 flex items-center gap-1.5 font-mono">
                      <span className="uppercase text-[10px] text-slate-400">{svc.method}</span>
                      <span>{svc.url}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <ServiceStatusBadge status={svc.status} />
                  </td>
                  <td className="px-4 py-3.5 text-slate-400 tabular-nums">{svc.intervalSeconds}s</td>
                  <td className="px-4 py-3.5 text-slate-300 tabular-nums">
                    {formatLatency(svc.lastResponseTimeMs)}
                  </td>
                  <td className="px-4 py-3.5 text-slate-400">{formatRelativeTime(svc.lastCheckedAt)}</td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleToggle(svc)}
                        title={svc.isEnabled ? 'Pause monitoring' : 'Resume monitoring'}
                        className="rounded-lg border border-slate-800 p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-200"
                      >
                        {svc.isEnabled ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                      </button>
                      <Link
                        to={`/services/${svc._id}/edit`}
                        title="Edit service"
                        className="rounded-lg border border-slate-800 p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-200"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </Link>
                      <Link
                        to={`/services/${svc._id}`}
                        title="View details"
                        className="rounded-lg border border-slate-800 p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-200"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(svc)}
                        title="Delete service"
                        className="rounded-lg border border-slate-800 p-1.5 text-rose-400/80 transition-colors hover:bg-rose-950/50 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Service"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? All associated check history and incidents for this service will be permanently removed.`}
        confirmLabel="Delete Service"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
