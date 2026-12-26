import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Plus,
  RefreshCw,
  Server,
  ShieldAlert,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DashboardSkeleton } from '../components/Skeleton';
import { EmptyState, ErrorState } from '../components/StateViews';
import { IncidentStatusBadge, SeverityBadge } from '../components/StatusBadge';
import { analyticsApi } from '../services/api';
import {
  formatDurationMs,
  formatLatency,
  formatRelativeTime,
  formatUptime,
} from '../utils/formatters';

const PERIODS = [
  { key: '24h', label: '24h' },
  { key: '7d', label: '7d' },
  { key: '30d', label: '30d' },
];

export function DashboardPage() {
  const [period, setPeriod] = useState('24h');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setError('');
    try {
      const res = await analyticsApi.dashboard(period);
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    loadDashboard();
    const timer = setInterval(loadDashboard, 15000);
    return () => clearInterval(timer);
  }, [loadDashboard]);

  if (loading && !data) {
    return <DashboardSkeleton />;
  }

  if (error && !data) {
    return <ErrorState message={error} onRetry={loadDashboard} />;
  }

  const { serviceCounts, metrics, workerHeartbeat, timeSeries, recentIncidents, recentChecks } = data;
  const totalServices = serviceCounts.total || 0;

  const distribution = [
    { label: 'Operational', count: serviceCounts.up, color: 'bg-emerald-500', text: 'text-emerald-400' },
    { label: 'Degraded', count: serviceCounts.degraded, color: 'bg-amber-500', text: 'text-amber-400' },
    { label: 'Down', count: serviceCounts.down, color: 'bg-rose-500', text: 'text-rose-400' },
    { label: 'Paused', count: serviceCounts.paused, color: 'bg-slate-600', text: 'text-slate-400' },
  ];

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5 rounded-lg border border-slate-800/80 bg-[#0b1120] px-3 py-1.5 text-xs w-fit">
          <span
            className={`h-2 w-2 rounded-full ${
              workerHeartbeat?.isAlive ? 'bg-emerald-400' : 'bg-rose-400'
            }`}
          />
          <span className="text-slate-400">Monitoring Worker:</span>
          <span className={workerHeartbeat?.isAlive ? 'text-emerald-300 font-medium' : 'text-rose-300 font-medium'}>
            {workerHeartbeat?.isAlive ? 'Active' : workerHeartbeat?.status || 'Offline'}
          </span>
          {workerHeartbeat?.lastBeatAt && (
            <span className="text-slate-500">({formatRelativeTime(workerHeartbeat.lastBeatAt)})</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex rounded-lg border border-slate-800 bg-[#0b1120] p-0.5">
            {PERIODS.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => {
                  setPeriod(p.key);
                  setLoading(true);
                }}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                  period === p.key
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={loadDashboard}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0b1120] px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-slate-700 hover:text-white"
            title="Refresh dashboard"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* Top 5 Service & Incident KPIs */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <KpiCard
          title="Total Services"
          value={serviceCounts.total}
          sub={`${serviceCounts.paused} paused`}
          icon={Server}
          accent="blue"
        />
        <KpiCard
          title="Operational"
          value={serviceCounts.up}
          sub={totalServices > 0 ? `${Math.round((serviceCounts.up / totalServices) * 100)}% of fleet` : 'No services'}
          icon={CheckCircle2}
          accent="emerald"
        />
        <KpiCard
          title="Degraded"
          value={serviceCounts.degraded}
          sub="Elevated latency or warnings"
          icon={AlertTriangle}
          accent="amber"
        />
        <KpiCard
          title="Down"
          value={serviceCounts.down}
          sub="Failing health thresholds"
          icon={XCircle}
          accent="rose"
        />
        <KpiCard
          title="Active Incidents"
          value={metrics.activeIncidents}
          sub={`${metrics.resolvedIncidents} resolved (${period})`}
          icon={ShieldAlert}
          accent={metrics.activeIncidents > 0 ? 'rose' : 'emerald'}
        />
      </div>

      {/* Reliability & Latency Metrics Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <MiniStat
          label={`Check-Based Uptime (${period})`}
          value={formatUptime(metrics.checkBasedUptimePercent)}
          sub={`${metrics.successfulChecks} / ${metrics.totalChecks} checks`}
          icon={Activity}
        />
        <MiniStat
          label={`Avg / P95 Latency`}
          value={`${formatLatency(metrics.avgResponseTimeMs)} / ${formatLatency(metrics.p95ResponseTimeMs)}`}
          sub={`Max: ${formatLatency(metrics.maxResponseTimeMs)}`}
          icon={Zap}
        />
        <MiniStat label="MTTR" value={formatDurationMs(metrics.mttrMs)} sub="Mean time to resolve" icon={Clock} />
        <MiniStat label="MTTA" value={formatDurationMs(metrics.mttaMs)} sub="Mean time to acknowledge" icon={Clock} />
        <MiniStat
          label={`Downtime (${period})`}
          value={formatDurationMs(metrics.totalDowntimeMs)}
          sub={metrics.lastCheckedAt ? `Last check ${formatRelativeTime(metrics.lastCheckedAt)}` : 'No checks yet'}
          icon={AlertTriangle}
        />
      </div>

      {/* Charts + Service Health Distribution */}
      {timeSeries.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="No monitoring telemetry yet"
          description="Register an HTTP/HTTPS service and run the monitoring worker to populate uptime trends and response-time charts."
          action={
            <Link
              to="/services/new"
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-500"
            >
              <Plus className="h-3.5 w-3.5" />
              Register First Service
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-800/80 bg-[#0b1120] p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">Uptime Trend (%)</h2>
                <p className="text-[11px] text-slate-500">Check-based availability over {period} (UTC)</p>
              </div>
              <span className="text-xs font-semibold text-blue-400 tabular-nums">
                {formatUptime(metrics.checkBasedUptimePercent)}
              </span>
            </div>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={timeSeries}>
                  <defs>
                    <linearGradient id="uptimeGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="bucket" stroke="#64748b" fontSize={11} tickFormatter={(v) => v.slice(-5)} />
                  <YAxis domain={[0, 100]} stroke="#64748b" fontSize={11} unit="%" />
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
                    dataKey="uptimePercent"
                    name="Uptime %"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    fill="url(#uptimeGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800/80 bg-[#0b1120] p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">Response Time Trend (ms)</h2>
                <p className="text-[11px] text-slate-500">Average latency per UTC bucket over {period}</p>
              </div>
              <span className="text-xs font-semibold text-violet-400 tabular-nums">
                P95: {formatLatency(metrics.p95ResponseTimeMs)}
              </span>
            </div>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={timeSeries}>
                  <defs>
                    <linearGradient id="latencyGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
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
                    stroke="#8b5cf6"
                    strokeWidth={2}
                    fill="url(#latencyGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Service Health Distribution */}
      <div className="rounded-xl border border-slate-800/80 bg-[#0b1120] p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">Service Health Distribution</h2>
            <p className="text-[11px] text-slate-500">Current operational breakdown across {totalServices} registered service(s)</p>
          </div>
          <Link to="/services" className="text-xs font-medium text-blue-400 hover:text-blue-300">
            Manage services →
          </Link>
        </div>

        {totalServices === 0 ? (
          <p className="text-xs text-slate-500">No services registered yet.</p>
        ) : (
          <>
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-800/80">
              {distribution.map((item) =>
                item.count > 0 ? (
                  <div
                    key={item.label}
                    className={`${item.color} transition-all`}
                    style={{ width: `${(item.count / totalServices) * 100}%` }}
                    title={`${item.label}: ${item.count}`}
                  />
                ) : null
              )}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {distribution.map((item) => (
                <div key={item.label} className="flex items-center justify-between rounded-lg border border-slate-800/70 bg-[#060913] px-3 py-2 text-xs">
                  <span className="flex items-center gap-2 text-slate-400">
                    <span className={`h-2 w-2 rounded-full ${item.color}`} />
                    {item.label}
                  </span>
                  <span className={`font-semibold tabular-nums ${item.text}`}>{item.count}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Recent Incidents & Recent Monitoring Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800/80 bg-[#0b1120] p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-100">Recent Incidents</h2>
            <Link to="/incidents" className="text-xs font-medium text-blue-400 hover:text-blue-300">
              View all
            </Link>
          </div>
          {recentIncidents.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">No incidents recorded.</p>
          ) : (
            <div className="divide-y divide-slate-800/70">
              {recentIncidents.map((inc) => (
                <Link
                  key={inc._id}
                  to={`/incidents/${inc._id}`}
                  className="flex items-center justify-between py-3 transition-colors hover:bg-slate-800/25 -mx-2 px-2 rounded-lg"
                >
                  <div className="min-w-0 pr-3">
                    <p className="truncate text-xs font-medium text-slate-200">{inc.title}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5 font-mono">
                      {inc.incidentNumber} · {formatRelativeTime(inc.detectedAt)}
                    </p>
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

        <div className="rounded-xl border border-slate-800/80 bg-[#0b1120] p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-100">Recent Monitoring Activity</h2>
            <Link to="/services" className="text-xs font-medium text-blue-400 hover:text-blue-300">
              All services
            </Link>
          </div>
          {recentChecks.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">No health checks executed yet.</p>
          ) : (
            <div className="divide-y divide-slate-800/70">
              {recentChecks.map((chk) => (
                <div key={chk._id} className="flex items-center justify-between py-2.5 text-xs">
                  <div className="min-w-0 pr-3">
                    <p className="truncate font-medium text-slate-200">
                      {chk.service?.name || 'Service'}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {formatRelativeTime(chk.checkedAt)} · HTTP {chk.statusCode ?? 'ERR'}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-slate-400 tabular-nums">{chk.responseTimeMs} ms</span>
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
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function KpiCard({ title, value, sub, icon: Icon, accent }) {
  const accentStyles = {
    blue: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
    emerald: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    amber: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    rose: 'text-rose-400 bg-rose-500/10 border-rose-500/20',
    violet: 'text-violet-400 bg-violet-500/10 border-violet-500/20',
  };

  return (
    <div className="rounded-xl border border-slate-800/80 bg-[#0b1120] p-4 transition-colors hover:border-slate-700/80">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-400">{title}</span>
        <div className={`rounded-lg border p-1.5 ${accentStyles[accent]}`}>
          <Icon className="h-3.5 w-3.5" />
        </div>
      </div>
      <p className="mt-2.5 text-2xl font-semibold tracking-tight text-slate-100 tabular-nums">{value}</p>
      <p className="mt-1 text-[11px] text-slate-500 truncate">{sub}</p>
    </div>
  );
}

function MiniStat({ label, value, sub, icon: Icon }) {
  return (
    <div className="rounded-xl border border-slate-800/80 bg-[#0b1120] px-4 py-3.5">
      <div className="flex items-center justify-between">
        <p className="text-[11px] text-slate-500 truncate">{label}</p>
        <Icon className="h-3.5 w-3.5 text-slate-600 shrink-0" />
      </div>
      <p className="text-sm font-semibold text-slate-100 mt-1 tabular-nums">{value}</p>
      {sub && <p className="text-[11px] text-slate-500 mt-0.5 truncate">{sub}</p>}
    </div>
  );
}
