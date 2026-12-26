import { useState } from 'react';
import { Save, Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authApi } from '../services/api';
import { formatDateTime } from '../utils/formatters';

export function SettingsPage() {
  const { user, updateUser } = useAuth();
  const { addToast } = useToast();

  const [name, setName] = useState(user?.name || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      addToast('Name must be at least 2 characters', 'error');
      return;
    }

    setSaving(true);
    try {
      const { user: updated } = await authApi.updateProfile({ name: name.trim() });
      updateUser(updated);
      addToast('Profile updated', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-100">Profile & Settings</h1>
        <p className="text-xs text-slate-400 mt-0.5">Manage your operator account and workspace details</p>
      </div>

      <form onSubmit={handleSave} className="rounded-xl border border-slate-800/80 bg-[#0b1120] p-6 space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">Full Name</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-slate-700/80 bg-[#070b14] px-3.5 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">Email Address</label>
          <input
            type="email"
            disabled
            value={user?.email || ''}
            className="w-full rounded-lg border border-slate-800 bg-slate-900/50 px-3.5 py-2 text-sm text-slate-500 cursor-not-allowed"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 text-xs text-slate-400">
          <div>
            <span className="text-slate-500">Role: </span>
            <span className="uppercase font-medium text-slate-300">{user?.role}</span>
          </div>
          <div>
            <span className="text-slate-500">Member since: </span>
            <span className="text-slate-300">{formatDateTime(user?.createdAt)}</span>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-800/80 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-slate-800/80 bg-[#0b1120] p-6">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
          <Shield className="h-4 w-4 text-blue-400" />
          Security & Data Isolation
        </div>
        <p className="mt-2 text-xs text-slate-400 leading-relaxed">
          All services, health checks, incidents, and notifications are strictly scoped to your authenticated user ID.
          Outbound health checks enforce SSRF protections blocking private IP ranges, cloud metadata endpoints, and unsafe redirects.
        </p>
      </div>
    </div>
  );
}
