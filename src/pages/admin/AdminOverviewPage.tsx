import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Banknote,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ShoppingBag,
  Users,
  Utensils,
} from 'lucide-react';
import { formatPKR } from '@/lib/constants';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { PageTransition } from '@/components/common/MotionPrimitives';

interface AdminStats {
  totalCustomers: number;
  totalBusinesses: number;
  pendingApprovals: number;
  activeListings: number;
  totalOrders: number;
  completedOrders: number;
  totalRevenue: number;
  mealsRescued: number;
}

export function AdminOverviewPage() {
  const [stats, setStats] = useState<AdminStats>({
    totalCustomers: 0,
    totalBusinesses: 0,
    pendingApprovals: 0,
    activeListings: 0,
    totalOrders: 0,
    completedOrders: 0,
    totalRevenue: 0,
    mealsRescued: 0,
  });

  useEffect(() => {
    if (!isSupabaseConfigured) return;

    Promise.all([
      supabase
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('role', 'customer'),
      supabase.from('businesses').select('id', { count: 'exact', head: true }),
      supabase
        .from('businesses')
        .select('id', { count: 'exact', head: true })
        .in('approval_status', ['pending', 'info_requested']),
      supabase
        .from('food_listings')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'active')
        .gt('expiry_date', new Date().toISOString()),
      supabase.from('orders').select('id, order_status, payment_status, total_amount_pkr'),
      supabase.rpc('get_public_platform_stats'),
    ]).then(([custRes, bizRes, pendRes, listRes, ordRes, pubRes]) => {
      const orders = (ordRes.data ?? []) as Array<{
        id: string;
        order_status: string;
        payment_status: string;
        total_amount_pkr: number;
      }>;
      const completed = orders.filter((o) => o.order_status === 'completed');
      const revenue = completed
        .filter((o) => o.payment_status === 'paid')
        .reduce((sum, o) => sum + Number(o.total_amount_pkr), 0);

      setStats({
        totalCustomers: custRes.count ?? 0,
        totalBusinesses: bizRes.count ?? 0,
        pendingApprovals: pendRes.count ?? 0,
        activeListings: listRes.count ?? 0,
        totalOrders: orders.length,
        completedOrders: completed.length,
        totalRevenue: revenue,
        mealsRescued: Number(
          (pubRes.data as { meals_rescued?: number } | null)?.meals_rescued ?? 0,
        ),
      });
    });
  }, []);

  const cards = [
    { label: 'Total Customers', value: stats.totalCustomers, icon: Users },
    { label: 'Total Businesses', value: stats.totalBusinesses, icon: Building2 },
    { label: 'Pending Approvals', value: stats.pendingApprovals, icon: Clock },
    { label: 'Active Food Listings', value: stats.activeListings, icon: Utensils },
    { label: 'Total Orders', value: stats.totalOrders, icon: ShoppingBag },
    { label: 'Completed Orders', value: stats.completedOrders, icon: CheckCircle2 },
    { label: 'Verified Revenue', value: formatPKR(stats.totalRevenue), icon: Banknote },
    { label: 'Meals Rescued', value: stats.mealsRescued, icon: ClipboardCheck },
  ];

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-brand-dark sm:text-3xl">
              Admin Control Center
            </h1>
            <p className="text-sm text-brand-muted">
              Platform-wide real-time metrics, approvals, moderation, and analytics.
            </p>
          </div>
          {stats.pendingApprovals > 0 && (
            <Link
              to="/admin/approvals"
              className="rounded-xl bg-brand-accent px-4 py-2 text-xs font-extrabold text-brand-dark shadow"
            >
              Review {stats.pendingApprovals} Pending Business(es) →
            </Link>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map((c) => {
            const Icon = c.icon;
            return (
              <div
                key={c.label}
                className="rb-card p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-brand-muted">{c.label}</span>
                  <Icon className="h-5 w-5 text-brand-primary" />
                </div>
                <p className="mt-2 text-2xl font-extrabold text-brand-dark">{c.value}</p>
              </div>
            );
          })}
        </div>
      </div>
    </PageTransition>
  );
}
