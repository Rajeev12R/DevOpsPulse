import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import { LoadingState } from '../components/StateViews';
import { useToast } from '../context/ToastContext';
import { servicesApi } from '../services/api';

const INITIAL_FORM = {
  name: '',
  description: '',
  url: '',
  method: 'GET',
  expectedStatus: 200,
  expectedBodySubstring: '',
  degradedLatencyMs: 2000,
  intervalSeconds: 30,
  timeoutMs: 5000,
  failureThreshold: 3,
  recoveryThreshold: 2,
  isEnabled: true,
};

export function ServiceFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [form, setForm] = useState(INITIAL_FORM);
  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isEdit) return;
    servicesApi
      .get(id)
      .then(({ service }) => {
        setForm({
          name: service.name || '',
          description: service.description || '',
          url: service.url || '',
          method: service.method || 'GET',
          expectedStatus: service.expectedStatus ?? 200,
          expectedBodySubstring: service.expectedBodySubstring || '',
          degradedLatencyMs: service.degradedLatencyMs ?? 2000,
          intervalSeconds: service.intervalSeconds ?? 30,
          timeoutMs: service.timeoutMs ?? 5000,
          failureThreshold: service.failureThreshold ?? 3,
          recoveryThreshold: service.recoveryThreshold ?? 2,
          isEnabled: service.isEnabled ?? true,
        });
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id, isEdit]);

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.name.trim().length < 2) {
      setError('Service name must be at least 2 characters.');
      return;
    }

    try {
      const parsed = new URL(form.url.trim());
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        setError('URL must start with http:// or https://');
        return;
      }
    } catch {
      setError('Please enter a valid HTTP or HTTPS URL.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        ...form,
        name: form.name.trim(),
        description: form.description.trim(),
        url: form.url.trim(),
        expectedStatus: Number(form.expectedStatus),
        degradedLatencyMs: Number(form.degradedLatencyMs),
        intervalSeconds: Number(form.intervalSeconds),
        timeoutMs: Number(form.timeoutMs),
        failureThreshold: Number(form.failureThreshold),
        recoveryThreshold: Number(form.recoveryThreshold),
      };

      if (isEdit) {
        await servicesApi.update(id, payload);
        addToast('Service updated successfully', 'success');
        navigate(`/services/${id}`);
      } else {
        const { service } = await servicesApi.create(payload);
        addToast('Service registered successfully', 'success');
        navigate(`/services/${service._id}`);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState label="Loading service configuration..." />;

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <Link
          to={isEdit ? `/services/${id}` : '/services'}
          className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 mb-3"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </Link>
        <h1 className="text-xl font-semibold text-slate-100">
          {isEdit ? 'Edit Service Configuration' : 'Register New Service'}
        </h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Configure health-check endpoint, thresholds, and SSRF-validated target URL
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-800/70 bg-rose-950/40 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5 rounded-xl border border-slate-800/80 bg-[#0b1120] p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Service Name *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => handleChange('name', e.target.value)}
              placeholder="e.g. Payment Gateway API"
              className="w-full rounded-lg border border-slate-700/80 bg-[#070b14] px-3.5 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Health-Check URL *</label>
            <input
              type="url"
              required
              value={form.url}
              onChange={(e) => handleChange('url', e.target.value)}
              placeholder="https://api.example.com/health"
              className="w-full rounded-lg border border-slate-700/80 bg-[#070b14] px-3.5 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Private IPs, cloud metadata endpoints, and unsafe redirects are blocked automatically.
            </p>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => handleChange('description', e.target.value)}
              placeholder="Optional description of service ownership or purpose"
              className="w-full rounded-lg border border-slate-700/80 bg-[#070b14] px-3.5 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">HTTP Method</label>
            <select
              value={form.method}
              onChange={(e) => handleChange('method', e.target.value)}
              className="w-full rounded-lg border border-slate-700/80 bg-[#070b14] px-3.5 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
            >
              <option value="GET">GET</option>
              <option value="HEAD">HEAD</option>
              <option value="POST">POST</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Expected HTTP Status</label>
            <input
              type="number"
              min={100}
              max={599}
              value={form.expectedStatus}
              onChange={(e) => handleChange('expectedStatus', e.target.value)}
              className="w-full rounded-lg border border-slate-700/80 bg-[#070b14] px-3.5 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Expected Body Substring (optional)
            </label>
            <input
              type="text"
              value={form.expectedBodySubstring}
              onChange={(e) => handleChange('expectedBodySubstring', e.target.value)}
              placeholder='e.g. "status":"ok"'
              className="w-full rounded-lg border border-slate-700/80 bg-[#070b14] px-3.5 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Monitoring Interval (sec)
            </label>
            <input
              type="number"
              min={10}
              max={3600}
              value={form.intervalSeconds}
              onChange={(e) => handleChange('intervalSeconds', e.target.value)}
              className="w-full rounded-lg border border-slate-700/80 bg-[#070b14] px-3.5 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Timeout (ms)</label>
            <input
              type="number"
              min={500}
              max={30000}
              value={form.timeoutMs}
              onChange={(e) => handleChange('timeoutMs', e.target.value)}
              className="w-full rounded-lg border border-slate-700/80 bg-[#070b14] px-3.5 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Failure Threshold</label>
            <input
              type="number"
              min={1}
              max={20}
              value={form.failureThreshold}
              onChange={(e) => handleChange('failureThreshold', e.target.value)}
              className="w-full rounded-lg border border-slate-700/80 bg-[#070b14] px-3.5 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Recovery Threshold</label>
            <input
              type="number"
              min={1}
              max={20}
              value={form.recoveryThreshold}
              onChange={(e) => handleChange('recoveryThreshold', e.target.value)}
              className="w-full rounded-lg border border-slate-700/80 bg-[#070b14] px-3.5 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Degraded Latency Threshold (ms)
            </label>
            <input
              type="number"
              min={100}
              max={60000}
              value={form.degradedLatencyMs}
              onChange={(e) => handleChange('degradedLatencyMs', e.target.value)}
              className="w-full rounded-lg border border-slate-700/80 bg-[#070b14] px-3.5 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center pt-5">
            <label className="inline-flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isEnabled}
                onChange={(e) => handleChange('isEnabled', e.target.checked)}
                className="h-4 w-4 rounded border-slate-700 bg-[#070b14] text-blue-600"
              />
              <span className="text-xs font-medium text-slate-300">Enable monitoring immediately</span>
            </label>
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-slate-800/80">
          <Link
            to={isEdit ? `/services/${id}` : '/services'}
            className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Register Service'}
          </button>
        </div>
      </form>
    </div>
  );
}
