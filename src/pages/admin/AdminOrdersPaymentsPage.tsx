import { useEffect, useState } from 'react';
import { CreditCard, ShoppingBag } from 'lucide-react';
import { toast } from 'sonner';
import { formatPKR, formatPKTDateTime, ORDER_STATUS_LABELS } from '@/lib/constants';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { EmptyState } from '@/components/common/EmptyState';
import { PageTransition } from '@/components/common/MotionPrimitives';
import type { Order, PaymentRecord, RefundRecord } from '@/types/database';

export function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const { data } = await supabase
          .from('orders')
          .select('*, business:businesses(name)')
          .order('created_at', { ascending: false });
        setOrders((data as unknown as Order[]) ?? []);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-dark">Platform Orders</h1>
          <p className="text-sm text-brand-muted">All customer orders across RescueBite.</p>
        </div>

        {loading ? (
          <div className="h-44 animate-pulse rounded-2xl bg-white" />
        ) : orders.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title="No orders placed yet"
            description="Platform orders will appear here."
          />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-brand-border bg-white shadow-card">
            <table className="w-full min-w-[740px] text-left text-sm">
              <thead className="border-b border-brand-border bg-brand-cream/70 text-xs uppercase text-brand-muted">
                <tr>
                  <th className="px-5 py-3.5">Order ID</th>
                  <th className="px-4 py-3.5">Customer</th>
                  <th className="px-4 py-3.5">Seller</th>
                  <th className="px-4 py-3.5">Total</th>
                  <th className="px-4 py-3.5">Payment</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td className="px-5 py-3.5 font-bold text-brand-dark">{o.order_number}</td>
                    <td className="px-4 py-3.5 text-xs">
                      {o.customer_name}
                      <br />
                      <span className="text-brand-muted">{o.customer_phone}</span>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-semibold">{o.business?.name}</td>
                    <td className="px-4 py-3.5 font-bold text-brand-primary">
                      {formatPKR(o.total_amount_pkr)}
                    </td>
                    <td className="px-4 py-3.5 text-xs capitalize">
                      {o.payment_method.replace(/_/g, ' ')} ({o.payment_status.replace(/_/g, ' ')})
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${ORDER_STATUS_LABELS[o.order_status].colorClass}`}
                      >
                        {ORDER_STATUS_LABELS[o.order_status].label}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-brand-muted">
                      {formatPKTDateTime(o.created_at)}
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

export function AdminPaymentsPage() {
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [refunds, setRefunds] = useState<RefundRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    const [payRes, refRes] = await Promise.all([
      supabase
        .from('payments')
        .select('*, order:orders(order_number, customer_name, order_status), business:businesses(name)')
        .order('created_at', { ascending: false }),
      supabase.from('refunds').select('*').order('created_at', { ascending: false }),
    ]);
    setPayments((payRes.data as unknown as PaymentRecord[]) ?? []);
    setRefunds((refRes.data as RefundRecord[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const handleRefundDecision = async (
    refundId: string,
    decision: 'approved' | 'rejected' | 'completed',
  ) => {
    const { error } = await supabase.functions.invoke('process-refund', {
      body: { refund_id: refundId, decision },
    });
    if (error) {
      // Fallback direct admin update if Edge Function isn't deployed yet
      const { error: dbErr } = await supabase
        .from('refunds')
        .update({ status: decision })
        .eq('id', refundId);
      if (dbErr) {
        toast.error(dbErr.message);
        return;
      }
    }
    toast.success(`Refund marked ${decision}.`);
    await load();
  };

  const refundByOrder = new Map(refunds.map((r) => [r.order_id, r]));

  return (
    <PageTransition>
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-dark">Payments &amp; Refunds</h1>
          <p className="text-sm text-brand-muted">
            Monitor transaction IDs, payment gateway status, and refund requests.
          </p>
        </div>

        {loading ? (
          <div className="h-44 animate-pulse rounded-2xl bg-white" />
        ) : payments.length === 0 ? (
          <EmptyState
            icon={CreditCard}
            title="No payment transactions yet"
            description="Payment records appear when customers place orders."
          />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-brand-border bg-white shadow-card">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-brand-border bg-brand-cream/70 text-xs uppercase text-brand-muted">
                <tr>
                  <th className="px-5 py-3.5">Transaction ID</th>
                  <th className="px-4 py-3.5">Customer</th>
                  <th className="px-4 py-3.5">Seller</th>
                  <th className="px-4 py-3.5">Order ID</th>
                  <th className="px-4 py-3.5">Method</th>
                  <th className="px-4 py-3.5">Amount</th>
                  <th className="px-4 py-3.5">Payment Status</th>
                  <th className="px-5 py-3.5">Refund Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {payments.map((p) => {
                  const ref = refundByOrder.get(p.order_id);
                  return (
                    <tr key={p.id}>
                      <td className="px-5 py-3.5 font-mono text-xs">{p.transaction_id}</td>
                      <td className="px-4 py-3.5 text-xs">{p.order?.customer_name}</td>
                      <td className="px-4 py-3.5 text-xs font-semibold">{p.business?.name}</td>
                      <td className="px-4 py-3.5 text-xs font-bold">{p.order?.order_number}</td>
                      <td className="px-4 py-3.5 text-xs capitalize">
                        {p.payment_method.replace(/_/g, ' ')}
                      </td>
                      <td className="px-4 py-3.5 font-bold text-brand-primary">
                        {formatPKR(p.amount_pkr)}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-bold capitalize">
                        {p.status.replace(/_/g, ' ')}
                      </td>
                      <td className="px-5 py-3.5 text-xs">
                        {ref ? (
                          <div className="flex items-center gap-2">
                            <span className="font-bold capitalize">{ref.status}</span>
                            {ref.status === 'requested' && (
                              <button
                                type="button"
                                onClick={() => handleRefundDecision(ref.id, 'completed')}
                                className="rounded-lg bg-brand-primary px-2 py-1 text-[11px] font-bold text-white"
                              >
                                Complete Refund
                              </button>
                            )}
                          </div>
                        ) : (
                          'None'
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
