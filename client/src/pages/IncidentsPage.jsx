import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Search } from 'lucide-react';
import { TableSkeleton } from '../components/Skeleton';
import { EmptyState, ErrorState } from '../components/StateViews';
import { IncidentStatusBadge, SeverityBadge } from '../components/StatusBadge';
import { incidentsApi } from '../services/api';
import { formatDateTime, formatDurationMs } from '../utils/formatters';

export function IncidentsPage() {
  const [incidents, setIncidents] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1 });
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadIncidents = useCallback(async () => {
    setError('');
    try {
      const res = await incidentsApi.list({
        status: statusFilter,
        severity: severityFilter,
        page,
        limit: 20,
      });
      setIncidents(res.data.incidents);
      setMeta(res.meta);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, severityFilter, page]);

  useEffect(() => {
    loadIncidents();
  }, [loadIncidents]);

  const query = search.trim().toLowerCase();
  const filteredIncidents = query
    ? incidents.filter(
        (inc) =>
          inc.title?.toLowerCase().includes(query) ||
          inc.incidentNumber?.toLowerCase().includes(query) ||
          inc.service?.name?.toLowerCase().includes(query)
      )
    : incidents;

  const hasActiveFilter = statusFilter !== 'ALL' || severityFilter !== 'ALL' || query.length > 0;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-slate-400">
          Track automated outage detections, acknowledge active alerts, and inspect resolution history.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by ID, title, or service..."
            className="w-full rounded-lg border border-slate-800 bg-[#0b1120] pl-9 pr-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {['ALL', 'OPEN', 'ACKNOWLEDGED', 'RESOLVED'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setStatusFilter(st);
                  setPage(1);
                }}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  statusFilter === st
                    ? 'border-blue-500/40 bg-blue-600/20 text-blue-300'
                    : 'border-slate-800 bg-[#0b1120] text-slate-400 hover:text-slate-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <select
            value={severityFilter}
            onChange={(e) => {
              setSeverityFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-800 bg-[#0b1120] px-3 py-1.5 text-xs text-slate-300 focus:outline-none"
          >
            <option value="ALL">All Severities</option>
            <option value="CRITICAL">CRITICAL</option>
            <option value="HIGH">HIGH</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="LOW">LOW</option>
          </select>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={5} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadIncidents} />
      ) : filteredIncidents.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title={hasActiveFilter ? 'No matching incidents' : 'No incidents detected'}
          description={
            hasActiveFilter
              ? 'Try clearing your search or adjusting the status and severity filters.'
              : 'Incidents are automatically created when a monitored service crosses its configured failure threshold.'
          }
          action={
            hasActiveFilter && (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('ALL');
                  setSeverityFilter('ALL');
                  setSearch('');
                }}
                className="rounded-lg border border-slate-700 bg-slate-800/60 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                Clear Filters
              </button>
            )
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-800/80 bg-[#0b1120]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800/80 bg-slate-900/40 text-slate-400">
              <tr>
                <th className="px-4 py-3 font-medium">Incident</th>
                <th className="px-4 py-3 font-medium">Service</th>
                <th className="px-4 py-3 font-medium">Severity</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Detected</th>
                <th className="px-4 py-3 font-medium">Duration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredIncidents.map((inc) => {
                const endTs = inc.resolvedAt ? new Date(inc.resolvedAt).getTime() : new Date(inc.updatedAt || inc.detectedAt).getTime();
                const durationMs = Math.max(0, endTs - new Date(inc.detectedAt).getTime());
                return (
                  <tr key={inc._id} className="transition-colors hover:bg-slate-800/25">
                    <td className="px-4 py-3.5">
                      <Link to={`/incidents/${inc._id}`} className="font-medium text-slate-100 hover:text-blue-400">
                        <span className="font-mono text-slate-400 mr-1.5">{inc.incidentNumber}</span>
                        {inc.title}
                      </Link>
                      {inc.rootCause && (
                        <p className="text-[11px] text-slate-500 truncate max-w-md mt-0.5">{inc.rootCause}</p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-slate-300">
                      {inc.service ? (
                        <Link to={`/services/${inc.service._id}`} className="hover:text-blue-400">
                          {inc.service.name}
                        </Link>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <SeverityBadge severity={inc.severity} />
                    </td>
                    <td className="px-4 py-3.5">
                      <IncidentStatusBadge status={inc.status} />
                    </td>
                    <td className="px-4 py-3.5 text-slate-400">{formatDateTime(inc.detectedAt)}</td>
                    <td className="px-4 py-3.5 text-slate-300 tabular-nums">
                      {inc.status === 'RESOLVED' ? formatDurationMs(durationMs) : 'Ongoing'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="flex items-center justify-between border-t border-slate-800/80 px-5 py-3 text-xs text-slate-400">
            <span>
              Page {meta.page} of {meta.totalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded border border-slate-800 px-3 py-1 hover:bg-slate-800 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= meta.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded border border-slate-800 px-3 py-1 hover:bg-slate-800 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
