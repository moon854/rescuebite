import { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { formatPKTDateTime } from '@/lib/constants';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { EmptyState } from '@/components/common/EmptyState';
import { PageTransition } from '@/components/common/MotionPrimitives';
import type { NotificationRecord } from '@/types/database';

export function NotificationsPage() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const loadNotifications = async () => {
    if (!user?.id || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50);
    setNotifications((data as NotificationRecord[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    loadNotifications();
  }, [user?.id]);

  const markAsRead = async (id: string) => {
    await supabase.from('notifications').update({ is_read: true }).eq('id', id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  };

  const markAllRead = async () => {
    if (!user?.id) return;
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', user.id)
      .eq('is_read', false);
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    toast.success('All notifications marked as read.');
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-brand-dark">Notifications</h1>
            <p className="text-sm text-brand-muted">
              Real-time updates on orders, pickups, payments, and alerts.
            </p>
          </div>
          {notifications.some((n) => !n.is_read) && (
            <button
              type="button"
              onClick={markAllRead}
              className="inline-flex items-center gap-2 rounded-xl border border-brand-border bg-white px-4 py-2 text-xs font-bold text-brand-primary hover:bg-brand-light"
            >
              <CheckCheck className="h-4 w-4" /> Mark All Read
            </button>
          )}
        </div>

        {loading ? (
          <div className="h-40 animate-pulse rounded-2xl bg-white" />
        ) : notifications.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="No notifications."
            description="Order confirmations, status updates, and platform alerts will appear here."
          />
        ) : (
          <div className="space-y-3">
            {notifications.map((item) => (
              <div
                key={item.id}
                onClick={() => !item.is_read && markAsRead(item.id)}
                className={`cursor-pointer rounded-2xl border p-4 transition ${
                  item.is_read
                    ? 'border-brand-border bg-white'
                    : 'border-brand-secondary bg-brand-light/40 shadow-sm'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      {!item.is_read && (
                        <span className="h-2 w-2 rounded-full bg-brand-primary" />
                      )}
                      <h3 className="text-sm font-bold text-brand-dark">{item.title}</h3>
                    </div>
                    <p className="mt-1 text-sm text-brand-muted">{item.message}</p>
                  </div>
                  <span className="shrink-0 text-[11px] text-brand-muted">
                    {formatPKTDateTime(item.created_at)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </PageTransition>
  );
}
