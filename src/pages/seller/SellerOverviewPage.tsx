import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  ClipboardList,
  Package,
  PlusCircle,
  ShoppingBag,
  Utensils,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '@/contexts/AuthContext';
import { formatPKR, formatPKTDate, ORDER_STATUS_LABELS } from '@/lib/constants';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { EmptyState } from '@/components/common/EmptyState';
import { PageTransition } from '@/components/common/MotionPrimitives';
import type { FoodListing, Order } from '@/types/database';

export function SellerOverviewPage() {
  const { business } = useAuth();
  const [listings, setListings] = useState<FoodListing[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!business?.id || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let active = true;
    Promise.all([
      supabase
        .from('food_listings')
        .select('*')
        .eq('business_id', business.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('orders')
        .select('*, items:order_items(*)')
        .eq('business_id', business.id)
        .order('created_at', { ascending: false }),
    ])
      .then(([flRes, ordRes]) => {
        if (!active) return;
        setListings((flRes.data as FoodListing[]) ?? []);
        setOrders((ordRes.data as unknown as Order[]) ?? []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [business?.id]);

  const activeListingsCount = listings.filter(
    (l) => l.status === 'active' && l.quantity_available > 0 && new Date(l.expiry_date) > new Date(),
  ).length;
  const completedOrders = orders.filter((o) => o.order_status === 'completed');
  const verifiedRevenue = completedOrders
    .filter((o) => o.payment_status === 'paid')
    .reduce((sum, o) => sum + Number(o.total_amount_pkr), 0);
  const itemsRescued = completedOrders.reduce(
    (sum, o) => sum + (o.items?.reduce((s, i) => s + i.quantity, 0) ?? 0),
    0,
  );
  const lowStock = listings.filter(
    (l) => l.status === 'active' && l.quantity_available > 0 && l.quantity_available <= 3,
  );

  // Aggregate daily chart data from real orders
  const chartData = useMemo(() => {
    const map = new Map<string, { day: string; revenue: number; orders: number }>();
    for (const ord of orders) {
      const day = formatPKTDate(ord.created_at);
      const prev = map.get(day) ?? { day, revenue: 0, orders: 0 };
      prev.orders += 1;
      if (ord.order_status === 'completed' && ord.payment_status === 'paid') {
        prev.revenue += Number(ord.total_amount_pkr);
      }
      map.set(day, prev);
    }
    return Array.from(map.values()).slice(-10);
  }, [orders]);

  // Top selling food items from completed orders
  const topSelling = useMemo(() => {
    const counts = new Map<string, { title: string; qty: number; revenue: number }>();
    for (const ord of completedOrders) {
      for (const item of ord.items ?? []) {
        const prev = counts.get(item.listing_id) ?? {
          title: item.title_snapshot,
          qty: 0,
          revenue: 0,
        };
        prev.qty += item.quantity;
        prev.revenue += Number(item.line_total_pkr);
        counts.set(item.listing_id, prev);
      }
    }
    return Array.from(counts.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);
  }, [completedOrders]);

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-brand-dark sm:text-3xl">
              {business?.name || 'Seller Dashboard'}
            </h1>
            <p className="text-sm text-brand-muted">
              Real-time food rescue performance, sales, and inventory alerts.
            </p>
          </div>
          <Link
            to="/seller/add-food"
            className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-secondary"
          >
            <PlusCircle className="h-4 w-4" /> Add New Food
          </Link>
        </div>

        {/* Business Approval Status Banner */}
        {business && business.approval_status !== 'approved' && (
          <div
            className={`rounded-2xl border p-4 text-sm ${
              business.approval_status === 'rejected'
                ? 'border-rose-200 bg-rose-50 text-rose-800'
                : 'border-amber-200 bg-amber-50 text-amber-900'
            }`}
          >
            <p className="font-bold">
              Business Approval Status:{' '}
              <span className="uppercase">{business.approval_status.replace(/_/g, ' ')}</span>
            </p>
            <p className="mt-1 text-xs">
              {business.approval_notes ||
                'Your business profile is under administrator review. Complete your Business Profile and upload verification documents to speed up approval. Listings appear publicly once approved.'}
            </p>
            <Link
              to="/seller/business-profile"
              className="mt-2 inline-block text-xs font-bold underline"
            >
              Complete Business Profile &amp; Upload Documents →
            </Link>
          </div>
        )}

        {/* Stats Grid */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {[
            { label: 'Total Listings', value: listings.length, icon: Utensils },
            { label: 'Active Listings', value: activeListingsCount, icon: Package },
            { label: 'Total Orders', value: orders.length, icon: ShoppingBag },
            { label: 'Completed Orders', value: completedOrders.length, icon: CheckCircle2 },
            { label: 'Verified Revenue', value: formatPKR(verifiedRevenue), icon: Banknote },
            { label: 'Items Rescued', value: itemsRescued, icon: ClipboardList },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="rb-card p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-brand-muted">{stat.label}</span>
                  <Icon className="h-4 w-4 text-brand-primary" />
                </div>
                <p className="mt-2 text-xl font-extrabold text-brand-dark">{stat.value}</p>
              </div>
            );
          })}
        </div>

        {/* Charts */}
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-brand-border bg-white p-6 shadow-card">
            <h2 className="text-base font-extrabold text-brand-dark">Sales Revenue (PKR)</h2>
            <div className="mt-4 h-64">
              {chartData.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-brand-muted">
                  No completed sales data yet.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5EBE3" />
                    <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="revenue"
                      stroke="#176B45"
                      strokeWidth={3}
                      dot={{ r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-brand-border bg-white p-6 shadow-card">
            <h2 className="text-base font-extrabold text-brand-dark">Order Volume</h2>
            <div className="mt-4 h-64">
              {chartData.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-brand-muted">
                  No orders recorded yet.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5EBE3" />
                    <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="orders" fill="#35A86B" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>

        {/* Recent Orders, Top Selling, Low Stock */}
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="rounded-2xl border border-brand-border bg-white p-5 shadow-card">
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold text-brand-dark">Recent Orders</h2>
              <Link to="/seller/orders" className="text-xs font-bold text-brand-primary">
                Manage →
              </Link>
            </div>
            <div className="mt-4 space-y-3">
              {loading ? (
                <div className="h-24 animate-pulse rounded-xl bg-brand-cream" />
              ) : orders.length === 0 ? (
                <p className="text-xs text-brand-muted">No orders yet.</p>
              ) : (
                orders.slice(0, 5).map((o) => (
                  <div
                    key={o.id}
                    className="flex items-center justify-between border-b border-brand-border pb-2 text-xs last:border-0"
                  >
                    <div>
                      <p className="font-bold text-brand-dark">{o.order_number}</p>
                      <p className="text-brand-muted">{o.customer_name}</p>
                    </div>
                    <span
                      className={`rounded-full border px-2 py-0.5 font-bold ${ORDER_STATUS_LABELS[o.order_status].colorClass}`}
                    >
                      {ORDER_STATUS_LABELS[o.order_status].label}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-brand-border bg-white p-5 shadow-card">
            <h2 className="font-extrabold text-brand-dark">Top Selling Food</h2>
            <div className="mt-4 space-y-3">
              {topSelling.length === 0 ? (
                <p className="text-xs text-brand-muted">
                  Completed orders will populate your top sellers.
                </p>
              ) : (
                topSelling.map((item) => (
                  <div
                    key={item.title}
                    className="flex items-center justify-between border-b border-brand-border pb-2 text-xs last:border-0"
                  >
                    <span className="font-semibold text-brand-dark truncate">{item.title}</span>
                    <span className="font-bold text-brand-primary">
                      {item.qty} sold ({formatPKR(item.revenue)})
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-brand-border bg-white p-5 shadow-card">
            <h2 className="flex items-center gap-1.5 font-extrabold text-brand-dark">
              <AlertTriangle className="h-4 w-4 text-amber-500" /> Low Stock Alerts
            </h2>
            <div className="mt-4 space-y-3">
              {lowStock.length === 0 ? (
                <EmptyState
                  title="No low stock alerts"
                  description="Active listings with 3 or fewer units left appear here."
                />
              ) : (
                lowStock.map((l) => (
                  <div
                    key={l.id}
                    className="flex items-center justify-between rounded-xl bg-amber-50 px-3 py-2 text-xs"
                  >
                    <span className="font-bold text-amber-900 truncate">{l.title}</span>
                    <span className="font-extrabold text-amber-700">
                      {l.quantity_available} left
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
