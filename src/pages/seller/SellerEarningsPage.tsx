import { useEffect, useState } from 'react';
import { Banknote } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { formatPKR, formatPKTDateTime } from '@/lib/constants';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { EmptyState } from '@/components/common/EmptyState';
import { PageTransition } from '@/components/common/MotionPrimitives';
import type { PaymentRecord } from '@/types/database';

export function SellerEarningsPage() {
  const { business } = useAuth();
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [completedOrdersCount, setCompletedOrdersCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!business?.id || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    Promise.all([
      supabase
        .from('payments')
        .select('*, order:orders(order_number, customer_name, order_status)')
        .eq('business_id', business.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('orders')
        .select('id', { count: 'exact', head: true })
        .eq('business_id', business.id)
        .eq('order_status', 'completed'),
    ])
      .then(([payRes, ordCountRes]) => {
        setPayments((payRes.data as unknown as PaymentRecord[]) ?? []);
        setCompletedOrdersCount(ordCountRes.count ?? 0);
      })
      .finally(() => setLoading(false));
  }, [business?.id]);

  // Only count verified completed transactions in revenue
  const verifiedPayments = payments.filter(
    (p) => p.status === 'verified' && p.order?.order_status === 'completed',
  );

  const now = Date.now();
  const sevenDaysAgo = now - 7 * 86400 * 1000;
  const thirtyDaysAgo = now - 30 * 86400 * 1000;

  const totalRevenue = verifiedPayments.reduce((s, p) => s + Number(p.amount_pkr), 0);
  const weeklySales = verifiedPayments
    .filter((p) => new Date(p.verified_at || p.created_at).getTime() >= sevenDaysAgo)
    .reduce((s, p) => s + Number(p.amount_pkr), 0);
  const monthlySales = verifiedPayments
    .filter((p) => new Date(p.verified_at || p.created_at).getTime() >= thirtyDaysAgo)
    .reduce((s, p) => s + Number(p.amount_pkr), 0);

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-dark">Sales &amp; Earnings</h1>
          <p className="text-sm text-brand-muted">
            Only verified, completed pickup transactions are counted in actual revenue figures.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Total Verified Revenue', value: formatPKR(totalRevenue) },
            { label: 'Completed Orders', value: completedOrdersCount },
            { label: 'Monthly Sales (30d)', value: formatPKR(monthlySales) },
            { label: 'Weekly Sales (7d)', value: formatPKR(weeklySales) },
          ].map((card) => (
            <div
              key={card.label}
              className="rounded-2xl border border-brand-border bg-white p-5 shadow-card"
            >
              <p className="text-xs font-bold text-brand-muted">{card.label}</p>
              <p className="mt-2 text-2xl font-extrabold text-brand-primary">{card.value}</p>
            </div>
          ))}
        </div>

        {loading ? (
          <div className="h-44 animate-pulse rounded-2xl bg-white" />
        ) : payments.length === 0 ? (
          <EmptyState
            icon={Banknote}
            title="No transaction history yet"
            description="Completed and pending payment records will appear here."
          />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-brand-border bg-white shadow-card">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-brand-border bg-brand-cream/70 text-xs uppercase text-brand-muted">
                <tr>
                  <th className="px-5 py-3.5">Transaction ID</th>
                  <th className="px-4 py-3.5">Order</th>
                  <th className="px-4 py-3.5">Method</th>
                  <th className="px-4 py-3.5">Amount</th>
                  <th className="px-4 py-3.5">Payment Status</th>
                  <th className="px-5 py-3.5">Date (PKT)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold">
                      {p.transaction_id}
                    </td>
                    <td className="px-4 py-3.5 font-bold">{p.order?.order_number}</td>
                    <td className="px-4 py-3.5 capitalize">
                      {p.payment_method.replace(/_/g, ' ')}
                    </td>
                    <td className="px-4 py-3.5 font-bold text-brand-primary">
                      {formatPKR(p.amount_pkr)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold capitalize ${
                          p.status === 'verified'
                            ? 'bg-emerald-100 text-emerald-800'
                            : p.status === 'failed'
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {p.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-brand-muted">
                      {formatPKTDateTime(p.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
