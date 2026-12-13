import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Bell, LogOut, LucideIcon, Menu, ShoppingBag, X } from 'lucide-react';
import { toast } from 'sonner';
import { BrandLogo } from '@/components/common/BrandLogo';
import { useAuth } from '@/contexts/AuthContext';
import { useCart } from '@/contexts/CartContext';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export interface SidebarItem {
  label: string;
  to: string;
  icon: LucideIcon;
  end?: boolean;
}

interface DashboardLayoutProps {
  portalTitle: string;
  items: SidebarItem[];
  notificationsPath: string;
}

export function DashboardLayout({
  portalTitle,
  items,
  notificationsPath,
}: DashboardLayoutProps) {
  const { user, profile, signOut } = useAuth();
  const { totalItems } = useCart();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user?.id || !isSupabaseConfigured) return;

    const loadUnread = async () => {
      const { count } = await supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('is_read', false);
      setUnreadCount(count ?? 0);
    };

    loadUnread();

    const channel = supabase
      .channel(`notifications-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          loadUnread();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  const handleLogout = async () => {
    await signOut();
    toast.success('Signed out.');
    navigate('/');
  };

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white p-5">
      <div>
        <div className="mb-6 flex items-center justify-between">
          <BrandLogo size="sm" />
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-brand-muted lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-5 rounded-xl bg-brand-light/70 px-3.5 py-2.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-brand-primary">
            {portalTitle}
          </p>
          <p className="truncate text-sm font-bold text-brand-dark">
            {profile?.full_name || user?.email}
          </p>
        </div>

        <nav className="space-y-1">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                    isActive
                      ? 'bg-brand-primary text-white shadow-sm'
                      : 'text-brand-dark/80 hover:bg-brand-light/60 hover:text-brand-primary'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="mt-6 border-t border-brand-border pt-4">
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-rose-600 transition hover:bg-rose-50"
        >
          <LogOut className="h-4 w-4" />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-brand-cream">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-brand-border bg-white lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">{SidebarContent}</div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 bg-brand-dark/40 backdrop-blur-xs"
          />
          <div className="relative z-10 w-72 max-w-[85vw] bg-white shadow-elevated">
            {SidebarContent}
          </div>
        </div>
      )}

      {/* Main Panel */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-brand-border bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="rounded-xl border border-brand-border p-2 text-brand-dark lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link
              to="/explore"
              className="text-sm font-semibold text-brand-primary hover:underline"
            >
              Browse Marketplace
            </Link>
          </div>

          <div className="flex items-center gap-2.5">
            {profile?.role === 'customer' && (
              <Link
                to="/cart"
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-brand-border bg-brand-cream text-brand-dark hover:bg-brand-light"
              >
                <ShoppingBag className="h-4 w-4" />
                {totalItems > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brand-accent px-1 text-[10px] font-bold text-brand-dark">
                    {totalItems}
                  </span>
                )}
              </Link>
            )}

            <Link
              to={notificationsPath}
              aria-label="Notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-brand-border bg-brand-cream text-brand-dark hover:bg-brand-light"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
