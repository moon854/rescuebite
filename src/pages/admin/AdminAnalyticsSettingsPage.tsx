import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { EMPTY_STATS, fetchPublicPlatformStats } from '@/lib/api';
import { formatPKR, formatPKTDate } from '@/lib/constants';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { PageTransition } from '@/components/common/MotionPrimitives';
import type { Order, PublicPlatformStats } from '@/types/database';

export function AdminAnalyticsPage() {
  const [stats, setStats] = useState<PublicPlatformStats>(EMPTY_STATS);
  const [orders, setOrders] = useState<Order[]>([]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    Promise.all([
      fetchPublicPlatformStats(),
      supabase.from('orders').select('*').order('created_at', { ascending: true }),
    ]).then(([st, ordRes]) => {
      setStats(st);
      setOrders((ordRes.data as Order[]) ?? []);
    });
  }, []);

  const chartData = useMemo(() => {
    const map = new Map<string, { day: string; orders: number; sales: number }>();
    for (const o of orders) {
      const day = formatPKTDate(o.created_at);
      const curr = map.get(day) ?? { day, orders: 0, sales: 0 };
      curr.orders += 1;
      if (o.order_status === 'completed' && o.payment_status === 'paid') {
        curr.sales += Number(o.total_amount_pkr);
      }
      map.set(day, curr);
    }
    return Array.from(map.values()).slice(-14);
  }, [orders]);

  const totalSales = orders
    .filter((o) => o.order_status === 'completed' && o.payment_status === 'paid')
    .reduce((s, o) => s + Number(o.total_amount_pkr), 0);

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-dark">Platform Analytics &amp; Impact</h1>
          <p className="text-sm text-brand-muted">
            Real database metrics. Environmental waste reduction figures are clearly labeled
            estimates (~0.45 kg per rescued meal).
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Meals Rescued', value: stats.meals_rescued },
            { label: 'Est. Waste Reduced', value: `${stats.food_waste_kg_estimate} kg (est.)` },
            { label: 'Verified Platform Sales', value: formatPKR(totalSales) },
            { label: 'Approved Businesses', value: stats.partner_businesses },
          ].map((c) => (
            <div
              key={c.label}
              className="rounded-2xl border border-brand-border bg-white p-5 shadow-card"
            >
              <p className="text-xs font-bold text-brand-muted">{c.label}</p>
              <p className="mt-2 text-2xl font-extrabold text-brand-primary">{c.value}</p>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-brand-border bg-white p-6 shadow-card">
          <h2 className="text-base font-extrabold text-brand-dark">Daily Orders &amp; Verified Sales</h2>
          <div className="mt-4 h-72">
            {chartData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-brand-muted">
                No order analytics data yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EBE3" />
                  <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="sales" name="Verified Sales (PKR)" fill="#176B45" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </PageTransition>
  );
}

export function AdminSettingsPage() {
  const [feeRate, setFeeRate] = useState('0.05');
  const [gateways, setGateways] = useState({
    cash_on_pickup: true,
    jazzcash: false,
    easypaisa: false,
    online_payment: false,
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    supabase
      .from('platform_settings')
      .select('*')
      .then(({ data }) => {
        for (const row of data ?? []) {
          if (row.key === 'service_fee_rate') {
            setFeeRate(String((row.value as { rate?: number }).rate ?? 0.05));
          }
          if (row.key === 'payment_gateways_status') {
            setGateways(row.value as typeof gateways);
          }
        }
      });
  }, []);

  const saveSettings = async () => {
    setSaving(true);
    try {
      await Promise.all([
        supabase
          .from('platform_settings')
          .upsert({ key: 'service_fee_rate', value: { rate: Number(feeRate) } }),
        supabase
          .from('platform_settings')
          .upsert({ key: 'payment_gateways_status', value: gateways }),
      ]);
      toast.success('Platform settings saved.');
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageTransition>
      <div className="max-w-2xl space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-dark">Platform Settings</h1>
          <p className="text-sm text-brand-muted">
            Configure service fee rate and server-verified payment gateway flags.
          </p>
        </div>

        <div className="space-y-5 rounded-2xl border border-brand-border bg-white p-6 shadow-card">
          <div>
            <label className="block text-sm font-semibold text-brand-dark">
              Platform Rescue Fee Rate (e.g. 0.05 = 5%)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              max="0.3"
              value={feeRate}
              onChange={(e) => setFeeRate(e.target.value)}
              className="mt-1 w-40 rounded-xl border border-brand-border px-3.5 py-2 text-sm"
            />
          </div>

          <div className="space-y-2 border-t border-brand-border pt-4">
            <p className="text-sm font-semibold text-brand-dark">
              Payment Gateways Configuration Status
            </p>
            <p className="text-xs text-brand-muted">
              Only enable online gateways after setting corresponding merchant secrets in Supabase
              Edge Function environment variables.
            </p>
            {(['cash_on_pickup', 'jazzcash', 'easypaisa', 'online_payment'] as const).map((g) => (
              <label key={g} className="flex items-center gap-2 text-sm capitalize">
                <input
                  type="checkbox"
                  checked={gateways[g]}
                  onChange={(e) => setGateways((p) => ({ ...p, [g]: e.target.checked }))}
                />
                {g.replace(/_/g, ' ')}
              </label>
            ))}
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={saveSettings}
            className="rounded-xl bg-brand-primary px-6 py-2.5 text-sm font-bold text-white"
          >
            {saving ? 'Saving...' : 'Save Platform Settings'}
          </button>
        </div>
      </div>
    </PageTransition>
  );
}
