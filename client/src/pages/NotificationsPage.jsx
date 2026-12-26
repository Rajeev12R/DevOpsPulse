import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Bell, CheckCheck, CheckCircle2, ShieldAlert } from 'lucide-react';
import { TableSkeleton } from '../components/Skeleton';
import { EmptyState, ErrorState } from '../components/StateViews';
import { useToast } from '../context/ToastContext';
import { notificationsApi } from '../services/api';
import { formatDateTime, formatRelativeTime } from '../utils/formatters';

function getNotificationIcon(type) {
  if (type === 'INCIDENT_CREATED') return { Icon: ShieldAlert, color: 'text-rose-400 bg-rose-500/10 border-rose-500/20' };
  if (type === 'SERVICE_DEGRADED') return { Icon: AlertTriangle, color: 'text-amber-400 bg-amber-500/10 border-amber-500/20' };
  if (type === 'INCIDENT_RESOLVED' || type === 'SERVICE_RECOVERED') {
    return { Icon: CheckCircle2, color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20' };
  }
  return { Icon: Bell, color: 'text-blue-400 bg-blue-500/10 border-blue-500/20' };
}

export function NotificationsPage() {
  const { addToast } = useToast();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadNotifications = useCallback(async () => {
    setError('');
    try {
      const res = await notificationsApi.list({ unreadOnly: unreadOnly ? 'true' : undefined, limit: 50 });
      setNotifications(res.data.notifications);
      setUnreadCount(res.data.unreadCount);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [unreadOnly]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleMarkRead = async (id) => {
    try {
      await notificationsApi.markRead(id);
      setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationsApi.markAllRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      addToast('All notifications marked as read', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs text-slate-400">
            {unreadCount} unread alert{unreadCount === 1 ? '' : 's'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setUnreadOnly((v) => !v)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
              unreadOnly
                ? 'border-blue-500/40 bg-blue-600/20 text-blue-300'
                : 'border-slate-800 bg-[#0b1120] text-slate-400 hover:text-slate-200'
            }`}
          >
            Unread only
          </button>
          <button
            type="button"
            disabled={unreadCount === 0}
            onClick={handleMarkAllRead}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0b1120] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 disabled:opacity-40"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Mark all read
          </button>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadNotifications} />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={unreadOnly ? 'No unread notifications' : 'No notifications yet'}
          description="Alerts for incident creation, acknowledgement, resolution, and service recovery appear here."
          action={
            unreadOnly && (
              <button
                type="button"
                onClick={() => setUnreadOnly(false)}
                className="rounded-lg border border-slate-700 bg-slate-800/60 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                Show All Notifications
              </button>
            )
          }
        />
      ) : (
        <div className="divide-y divide-slate-800/70 rounded-xl border border-slate-800/80 bg-[#0b1120]">
          {notifications.map((n) => {
            const { Icon, color } = getNotificationIcon(n.type);
            return (
              <div
                key={n._id}
                className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-5 py-4 transition-colors ${
                  n.isRead ? 'opacity-70' : 'bg-blue-950/10'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className={`rounded-lg border p-2 shrink-0 ${color}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {!n.isRead && <span className="h-2 w-2 rounded-full bg-blue-400 shrink-0" />}
                      <p className="text-xs font-semibold text-slate-100">{n.title}</p>
                      <span
                        className="text-[11px] text-slate-500"
                        title={formatDateTime(n.createdAt)}
                      >
                        {formatRelativeTime(n.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">{n.message}</p>
                    {n.incident?._id && (
                      <Link
                        to={`/incidents/${n.incident._id}`}
                        className="inline-block mt-1.5 text-[11px] font-medium text-blue-400 hover:underline"
                      >
                        View incident {n.incident.incidentNumber} →
                      </Link>
                    )}
                  </div>
                </div>

                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => handleMarkRead(n._id)}
                    className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 shrink-0 self-start sm:self-auto"
                  >
                    Mark read
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
