import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Edit3, Pause, Play, Trash2 } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ErrorState, LoadingState } from '../components/StateViews';
import { IncidentStatusBadge, ServiceStatusBadge, SeverityBadge } from '../components/StatusBadge';
import { useToast } from '../context/ToastContext';
import { analyticsApi, incidentsApi, servicesApi } from '../services/api';
import {
  formatDateTime,
  formatDurationMs,
  formatLatency,
  formatRelativeTime,
  formatUptime,
} from '../utils/formatters';

export function ServiceDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [period, setPeriod] = useState('24h');
  const [service, setService] = useState(null);
  const [activeIncident, setActiveIncident] = useState(null);
  const [relatedIncidents, setRelatedIncidents] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [checksData, setChecksData] = useState({ checks: [], meta: { page: 1, totalPages: 1 } });
  const [page, setPage] = useState(1);
  const [outcomeFilter, setOutcomeFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadAll = useCallback(async () => {
    setError('');
    try {
      const [svcRes, analyticsRes, checksRes, incRes] = await Promise.all([
        servicesApi.get(id),
        analyticsApi.service(id, period),
        servicesApi.checks(id, {
          page,
          limit: 15,
          outcome: outcomeFilter || undefined,
        }),
        incidentsApi.list({ serviceId: id, limit: 5 }),
      ]);
      setService(svcRes.service);
      setActiveIncident(svcRes.activeIncident);
      setAnalytics(analyticsRes);
      setChecksData({ checks: checksRes.data.checks, meta: checksRes.meta });
      setRelatedIncidents(incRes.data?.incidents || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id, period, page, outcomeFilter]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleToggle = async () => {
    try {
      const { service: updated } = await servicesApi.toggle(id);
      setService(updated);
      addToast(updated.isEnabled ? 'Monitoring resumed' : 'Monitoring paused', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await servicesApi.remove(id);
      addToast('Service deleted', 'success');
      navigate('/services', { replace: true });
    } catch (err) {
      addToast(err.message, 'error');
      setDeleting(false);
    }
  };

  if (loading && !service) return <LoadingState label="Loading service telemetry..." />;
  if (error && !service) return <ErrorState message={error} onRetry={loadAll} />;

  const m = analytics?.metrics || {};

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/services"
          className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 mb-3"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Services
        </Link>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-xl font-semibold text-slate-100">{service.name}</h2>
              <ServiceStatusBadge status={service.status} />
            </div>
            <p className="text-xs font-mono text-slate-400 mt-1.5 break-all">
              <span className="uppercase text-blue-400 mr-1.5">{service.method}</span>
              {service.url}
            </p>
            {service.description && (
              <p className="text-xs text-slate-500 mt-1">{service.description}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border border-slate-800 bg-[#0b1120] p-0.5">
              {['24h', '7d', '30d'].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriod(p)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                    period === p ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleToggle}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0b1120] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800"
            >
              {service.isEnabled ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {service.isEnabled ? 'Pause' : 'Resume'}
            </button>
            <Link
              to={`/services/${id}/edit`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0b1120] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Edit
            </Link>
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-900/60 bg-rose-950/30 px-3 py-1.5 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-950/60"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </button>
          </div>
        </div>
      </div>

      {/* Monitoring Config Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 rounded-xl border border-slate-800/80 bg-[#0b1120] p-4 text-xs">
        <div>
          <span className="text-[11px] text-slate-500 block">Interval</span>
          <span className="font-medium text-slate-200 tabular-nums">{service.intervalSeconds}s</span>
        </div>
        <div>
          <span className="text-[11px] text-slate-500 block">Timeout</span>
          <span className="font-medium text-slate-200 tabular-nums">{service.timeoutMs}ms</span>
        </div>
        <div>
          <span className="text-[11px] text-slate-500 block">Expected Status</span>
          <span className="font-medium text-slate-200 tabular-nums">HTTP {service.expectedStatus}</span>
        </div>
        <div>
          <span className="text-[11px] text-slate-500 block">Failure Threshold</span>
          <span className="font-medium text-slate-200 tabular-nums">{service.failureThreshold} checks</span>
        </div>
        <div>
          <span className="text-[11px] text-slate-500 block">Recovery Threshold</span>
          <span className="font-medium text-slate-200 tabular-nums">{service.recoveryThreshold} checks</span>
        </div>
        <div>
          <span className="text-[11px] text-slate-500 block">Degraded Latency</span>
          <span className="font-medium text-slate-200 tabular-nums">{service.degradedLatencyMs}ms</span>
        </div>
      </div>

      {activeIncident && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-rose-800/60 bg-rose-950/25 px-4 py-3 text-xs">
          <div>
            <span className="font-semibold text-rose-300">Active Incident: {activeIncident.incidentNumber}</span>
            <p className="text-rose-200/80 mt-0.5">{activeIncident.rootCause || activeIncident.title}</p>
          </div>
          <Link
            to={`/incidents/${activeIncident._id}`}
            className="rounded-lg bg-rose-600 px-3.5 py-1.5 font-medium text-white hover:bg-rose-500 self-start sm:self-auto"
          >
            Manage Incident
          </Link>
        </div>
      )}

      {/* Metrics grid */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatBox label={`Uptime (${period})`} value={formatUptime(m.checkBasedUptimePercent)} />
        <StatBox label="Avg / P95 Latency" value={`${formatLatency(m.avgResponseTimeMs)} / ${formatLatency(m.p95ResponseTimeMs)}`} />
        <StatBox label="Min / Max Latency" value={`${formatLatency(m.minResponseTimeMs)} / ${formatLatency(m.maxResponseTimeMs)}`} />
        <StatBox label="Checks (Pass / Fail)" value={`${m.successfulChecks ?? 0} / ${m.failedChecks ?? 0}`} />
        <StatBox label="Consecutive Failures" value={m.consecutiveFailureCount ?? 0} />
        <StatBox label="Downtime" value={formatDurationMs(m.totalDowntimeMs)} />
        <StatBox label="MTTR" value={formatDurationMs(m.mttrMs)} />
        <StatBox label="Last Successful Check" value={formatDateTime(m.lastSuccessfulCheckAt)} />
      </div>

      {/* Latency chart */}
      {analytics?.timeSeries?.length > 0 && (
        <div className="rounded-xl border border-slate-800/80 bg-[#0b1120] p-5">
          <h3 className="text-sm font-semibold text-slate-100 mb-4">Response Time Trend ({period})</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics.timeSeries}>
                <defs>
                  <linearGradient id="svcLatencyGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="bucket" stroke="#64748b" fontSize={11} tickFormatter={(v) => v.slice(-5)} />
                <YAxis stroke="#64748b" fontSize={11} unit="ms" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#060913',
                    borderColor: '#1e293b',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="avgResponseTimeMs"
                  name="Avg Latency (ms)"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  fill="url(#svcLatencyGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Related Incidents */}
      <div className="rounded-xl border border-slate-800/80 bg-[#0b1120] p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-slate-100">Related Incidents</h3>
          <Link to="/incidents" className="text-xs font-medium text-blue-400 hover:text-blue-300">
            All incidents
          </Link>
        </div>
        {relatedIncidents.length === 0 ? (
          <p className="text-xs text-slate-500 py-4 text-center">No incidents recorded for this service.</p>
        ) : (
          <div className="divide-y divide-slate-800/70">
            {relatedIncidents.map((inc) => (
              <Link
                key={inc._id}
                to={`/incidents/${inc._id}`}
                className="flex items-center justify-between py-2.5 text-xs hover:bg-slate-800/25 -mx-2 px-2 rounded-lg"
              >
                <div className="min-w-0 pr-3">
                  <span className="font-mono text-slate-400 mr-2">{inc.incidentNumber}</span>
                  <span className="text-slate-200 font-medium">{inc.title}</span>
                  <p className="text-[11px] text-slate-500 mt-0.5">{formatRelativeTime(inc.detectedAt)}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <SeverityBadge severity={inc.severity} />
                  <IncidentStatusBadge status={inc.status} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Paginated Check History */}
      <div className="rounded-xl border border-slate-800/80 bg-[#0b1120] overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-800/80 px-5 py-4">
          <h3 className="text-sm font-semibold text-slate-100">Health Check History</h3>
          <select
            value={outcomeFilter}
            onChange={(e) => {
              setOutcomeFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-800 bg-[#060913] px-3 py-1.5 text-xs text-slate-300 focus:outline-none"
          >
            <option value="">All Outcomes</option>
            <option value="success">Success</option>
            <option value="failure">Failure</option>
            <option value="timeout">Timeout</option>
          </select>
        </div>

        {checksData.checks.length === 0 ? (
          <p className="p-6 text-center text-xs text-slate-500">No check records found for this filter.</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800/80 bg-slate-900/40 text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Timestamp</th>
                    <th className="px-4 py-3 font-medium">Outcome</th>
                    <th className="px-4 py-3 font-medium">Status Code</th>
                    <th className="px-4 py-3 font-medium">Response Time</th>
                    <th className="px-4 py-3 font-medium">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {checksData.checks.map((chk) => (
                    <tr key={chk._id} className="hover:bg-slate-800/20">
                      <td className="px-4 py-3 text-slate-300">{formatDateTime(chk.checkedAt)}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                            chk.outcome === 'success'
                              ? 'bg-emerald-500/10 text-emerald-400'
                              : chk.outcome === 'timeout'
                                ? 'bg-amber-500/10 text-amber-400'
                                : 'bg-rose-500/10 text-rose-400'
                          }`}
                        >
                          {chk.outcome}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-300 tabular-nums">{chk.statusCode ?? '—'}</td>
                      <td className="px-4 py-3 text-slate-300 tabular-nums">{chk.responseTimeMs} ms</td>
                      <td className="px-4 py-3 text-slate-400 truncate max-w-xs">
                        {chk.errorMessage || 'Passed configured health criteria'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between border-t border-slate-800/80 px-5 py-3 text-xs text-slate-400">
              <span>
                Page {checksData.meta?.page || 1} of {checksData.meta?.totalPages || 1}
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
                  disabled={page >= (checksData.meta?.totalPages || 1)}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded border border-slate-800 px-3 py-1 hover:bg-slate-800 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete Service"
        message={`Delete "${service.name}" and all of its telemetry? This action cannot be undone.`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}

function StatBox({ label, value }) {
  return (
    <div className="rounded-xl border border-slate-800/80 bg-[#0b1120] p-4">
      <p className="text-[11px] text-slate-500">{label}</p>
      <p className="mt-1.5 text-sm font-semibold text-slate-100 tabular-nums">{value}</p>
    </div>
  );
}
