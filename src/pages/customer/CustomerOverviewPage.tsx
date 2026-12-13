import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Leaf, PackageCheck, ShoppingBag, Wallet } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { fetchActiveFoodListings } from '@/lib/api';
import { formatPKR, formatPKTDate, ORDER_STATUS_LABELS } from '@/lib/constants';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { EmptyState } from '@/components/common/EmptyState';
import { FoodCard } from '@/components/common/FoodCard';
import { PageTransition } from '@/components/common/MotionPrimitives';
import type { FoodListing, Order } from '@/types/database';

export function CustomerOverviewPage() {
  const { user, profile } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [recommended, setRecommended] = useState<FoodListing[]>([]);
  const [favBizCount, setFavBizCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.id || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let active = true;
    Promise.all([
      supabase
        .from('orders')
        .select('*, business:businesses(name), items:order_items(*)')
        .eq('customer_id', user.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('favorites')
        .select('id', { count: 'exact', head: true })
        .eq('customer_id', user.id)
        .eq('favorite_type', 'business'),
      fetchActiveFoodListings(3),
    ])
      .then(([ordersRes, favRes, recRes]) => {
        if (!active) return;
        setOrders((ordersRes.data as unknown as Order[]) ?? []);
        setFavBizCount(favRes.count ?? 0);
        setRecommended(recRes);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user?.id]);

  const completedOrders = orders.filter((o) => o.order_status === 'completed');
  const mealsRescued = completedOrders.reduce(
    (sum, ord) => sum + (ord.items?.reduce((s, i) => s + i.quantity, 0) ?? 0),
    0,
  );
  const moneySaved = completedOrders.reduce(
    (sum, ord) =>
      sum +
      (ord.items?.reduce(
        (s, i) => s + (i.unit_original_price_pkr - i.unit_discounted_price_pkr) * i.quantity,
        0,
      ) ?? 0),
    0,
  );

  return (
    <PageTransition>
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-dark sm:text-3xl">
            Welcome, {profile?.full_name || 'Food Rescuer'}
          </h1>
          <p className="mt-1 text-sm text-brand-muted">
            Your real-time RescueBite food rescue impact and recent orders.
          </p>
        </div>

        {/* Statistics */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Total Orders', value: orders.length, icon: ShoppingBag },
            { label: 'Meals Rescued', value: mealsRescued, icon: PackageCheck },
            { label: 'Money Saved', value: formatPKR(moneySaved), icon: Wallet },
            { label: 'Favorite Businesses', value: favBizCount, icon: Heart },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="rb-card group flex items-center gap-4 p-5"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-light text-brand-primary transition-all duration-300 group-hover:scale-110 group-hover:bg-brand-primary group-hover:text-white">
                  <Icon className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-xs font-bold text-brand-muted">{stat.label}</p>
                  <p className="text-2xl font-extrabold text-brand-dark">{stat.value}</p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Recent Orders */}
        <div className="rounded-2xl border border-brand-border bg-white p-6 shadow-card">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-brand-dark">Recent Orders</h2>
            <Link
              to="/customer/orders"
              className="text-xs font-bold text-brand-primary hover:underline"
            >
              View All Orders →
            </Link>
          </div>

          <div className="mt-4">
            {loading ? (
              <div className="h-24 animate-pulse rounded-xl bg-brand-cream" />
            ) : orders.length === 0 ? (
              <EmptyState
                icon={Leaf}
                title="You haven't placed any orders yet."
                description="Browse discounted surplus meals and start rescuing fresh food today."
                actionLabel="Explore Food"
                actionTo="/explore"
              />
            ) : (
              <div className="divide-y divide-brand-border">
                {orders.slice(0, 5).map((ord) => {
                  const statusMeta = ORDER_STATUS_LABELS[ord.order_status];
                  return (
                    <div
                      key={ord.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-sm"
                    >
                      <div>
                        <p className="font-bold text-brand-dark">
                          {ord.order_number} • {ord.business?.name}
                        </p>
                        <p className="text-xs text-brand-muted">
                          {formatPKTDate(ord.pickup_date)} • {formatPKR(ord.total_amount_pkr)}
                        </p>
                      </div>
                      <span
                        className={`rounded-full border px-3 py-1 text-xs font-bold ${statusMeta.colorClass}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Recommended Food */}
        <div>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-brand-dark">Available Food Near You</h2>
            <Link to="/explore" className="text-xs font-bold text-brand-primary hover:underline">
              See More →
            </Link>
          </div>
          <div className="mt-4">
            {recommended.length === 0 ? (
              <EmptyState
                title="No active listings right now"
                description="Check back soon for fresh surplus deals."
              />
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {recommended.map((item) => (
                  <FoodCard key={item.id} listing={item} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
