import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Clock, ShieldCheck } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ErrorState, LoadingState } from '../components/StateViews';
import { IncidentStatusBadge, SeverityBadge } from '../components/StatusBadge';
import { useToast } from '../context/ToastContext';
import { incidentsApi } from '../services/api';
import { formatDateTime, formatDurationMs } from '../utils/formatters';

export function IncidentDetailsPage() {
  const { id } = useParams();
  const { addToast } = useToast();

  const [incident, setIncident] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [acting, setActing] = useState(false);
  const [confirmResolve, setConfirmResolve] = useState(false);

  const loadIncident = useCallback(async () => {
    setError('');
    try {
      const { incident: data } = await incidentsApi.get(id);
      setIncident(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadIncident();
  }, [loadIncident]);

  const handleAcknowledge = async () => {
    setActing(true);
    try {
      const { incident: updated } = await incidentsApi.acknowledge(id, note);
      setIncident(updated);
      setNote('');
      addToast('Incident acknowledged', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setActing(false);
    }
  };

  const handleResolve = async () => {
    setActing(true);
    try {
      const { incident: updated } = await incidentsApi.resolve(id, note);
      setIncident(updated);
      setNote('');
      setConfirmResolve(false);
      addToast('Incident marked as resolved', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setActing(false);
    }
  };

  if (loading && !incident) return <LoadingState label="Loading incident details..." />;
  if (error && !incident) return <ErrorState message={error} onRetry={loadIncident} />;

  const durationMs = incident.resolvedAt
    ? new Date(incident.resolvedAt).getTime() - new Date(incident.detectedAt).getTime()
    : null;

  const lifecycleSteps = [
    {
      label: 'Detected',
      time: formatDateTime(incident.detectedAt),
      done: true,
      active: incident.status === 'OPEN',
    },
    {
      label: 'Acknowledged',
      time: incident.acknowledgedAt ? formatDateTime(incident.acknowledgedAt) : 'Pending',
      done: Boolean(incident.acknowledgedAt) || incident.status === 'RESOLVED',
      active: incident.status === 'ACKNOWLEDGED',
    },
    {
      label: 'Resolved',
      time: incident.resolvedAt ? formatDateTime(incident.resolvedAt) : 'Pending',
      done: incident.status === 'RESOLVED',
      active: incident.status === 'RESOLVED',
    },
  ];

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <Link
          to="/incidents"
          className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 mb-3"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Incidents
        </Link>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-xs text-slate-400">{incident.incidentNumber}</span>
              <SeverityBadge severity={incident.severity} />
              <IncidentStatusBadge status={incident.status} />
            </div>
            <h2 className="text-xl font-semibold text-slate-100 mt-2">{incident.title}</h2>
            <p className="text-xs text-slate-400 mt-1">{incident.description}</p>
          </div>

          {incident.status !== 'RESOLVED' && (
            <div className="flex items-center gap-2 shrink-0">
              {incident.status === 'OPEN' && (
                <button
                  type="button"
                  disabled={acting}
                  onClick={handleAcknowledge}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-600/40 bg-amber-600/15 px-3.5 py-2 text-xs font-medium text-amber-300 transition-colors hover:bg-amber-600/25 disabled:opacity-50"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Acknowledge
                </button>
              )}
              <button
                type="button"
                disabled={acting}
                onClick={() => setConfirmResolve(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-emerald-500 disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Resolve
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Visual Lifecycle Stepper */}
      <div className="rounded-xl border border-slate-800/80 bg-[#0b1120] p-5">
        <p className="text-xs font-semibold text-slate-300 mb-4">Incident Lifecycle</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {lifecycleSteps.map((step, idx) => (
            <div
              key={step.label}
              className={`rounded-lg border p-3.5 ${
                step.done
                  ? 'border-blue-500/30 bg-blue-500/5'
                  : 'border-slate-800/80 bg-[#060913]'
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-[11px] text-slate-500">0{idx + 1}</span>
                <span
                  className={`h-2 w-2 rounded-full ${
                    step.done ? 'bg-emerald-400' : 'bg-slate-700'
                  }`}
                />
              </div>
              <p className="mt-1.5 text-xs font-semibold text-slate-100">{step.label}</p>
              <p className="mt-0.5 text-[11px] text-slate-400">{step.time}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Metadata Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <InfoCard label="Detected At" value={formatDateTime(incident.detectedAt)} />
        <InfoCard label="Acknowledged At" value={formatDateTime(incident.acknowledgedAt)} />
        <InfoCard label="Resolved At" value={formatDateTime(incident.resolvedAt)} />
        <InfoCard
          label="Resolution Duration"
          value={durationMs !== null ? formatDurationMs(durationMs) : 'Active'}
        />
      </div>

      <div className="rounded-xl border border-slate-800/80 bg-[#0b1120] p-5 space-y-3">
        <h3 className="text-sm font-semibold text-slate-100">Root Cause &amp; Service</h3>
        <p className="text-xs text-slate-300">
          <span className="text-slate-500">Root Cause: </span>
          {incident.rootCause || 'Not specified'}
        </p>
        {incident.service && (
          <p className="text-xs text-slate-300">
            <span className="text-slate-500">Affected Service: </span>
            <Link to={`/services/${incident.service._id}`} className="text-blue-400 hover:underline">
              {incident.service.name} ({incident.service.url})
            </Link>
          </p>
        )}
        {incident.resolutionNote && (
          <p className="text-xs text-emerald-300">
            <span className="text-slate-500">Resolution Note: </span>
            {incident.resolutionNote}
          </p>
        )}
      </div>

      {incident.status !== 'RESOLVED' && (
        <div className="rounded-xl border border-slate-800/80 bg-[#0b1120] p-5">
          <label className="block text-xs font-medium text-slate-300 mb-2">
            Operator Note (attached to Acknowledge / Resolve action)
          </label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Investigating upstream database timeout..."
            className="w-full rounded-lg border border-slate-700/80 bg-[#060913] px-3.5 py-2 text-xs text-slate-100 focus:border-blue-500 focus:outline-none"
          />
        </div>
      )}

      {/* Activity Timeline */}
      <div className="rounded-xl border border-slate-800/80 bg-[#0b1120] p-5">
        <h3 className="text-sm font-semibold text-slate-100 mb-4">Activity History</h3>
        <div className="space-y-4">
          {(incident.activityHistory || []).map((item, idx) => (
            <div key={idx} className="flex gap-3 text-xs">
              <div className="mt-0.5 rounded-full bg-slate-800 p-1.5 text-blue-400 h-fit">
                <Clock className="h-3 w-3" />
              </div>
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-200">{item.action}</span>
                  <span className="text-slate-500">by {item.actor}</span>
                  <span className="text-slate-500">· {formatDateTime(item.timestamp)}</span>
                </div>
                <p className="text-slate-400 mt-1">{item.message}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <ConfirmDialog
        open={confirmResolve}
        title="Resolve Incident"
        message="Mark this incident as RESOLVED? An entry will be recorded in the incident activity timeline."
        confirmLabel="Mark Resolved"
        variant="primary"
        loading={acting}
        onConfirm={handleResolve}
        onCancel={() => setConfirmResolve(false)}
      />
    </div>
  );
}

function InfoCard({ label, value }) {
  return (
    <div className="rounded-xl border border-slate-800/80 bg-[#0b1120] p-4">
      <p className="text-[11px] text-slate-500">{label}</p>
      <p className="mt-1 text-xs font-semibold text-slate-200">{value}</p>
    </div>
  );
}
