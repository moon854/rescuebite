import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ClipboardCheck, KeyRound, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import {
  formatPKR,
  formatPKTDateTime,
  ORDER_STATUS_LABELS,
  VALID_SELLER_ORDER_TRANSITIONS,
} from '@/lib/constants';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { EmptyState } from '@/components/common/EmptyState';
import { PageTransition } from '@/components/common/MotionPrimitives';
import type { Order, OrderStatus } from '@/types/database';

export function SellerOrdersPage() {
  const { business } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>('all');

  // Pickup code verification modal
  const [verifyTarget, setVerifyTarget] = useState<Order | null>(null);
  const [pickupCodeInput, setPickupCodeInput] = useState('');
  const [processingId, setProcessingId] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    if (!business?.id || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    const { data } = await supabase
      .from('orders')
      .select('*, items:order_items(*), pickup:order_pickups(id, order_id, status, verified_at)')
      .eq('business_id', business.id)
      .order('created_at', { ascending: false });

    const normalized = ((data as unknown as Order[]) ?? []).map((o) => ({
      ...o,
      pickup: Array.isArray(o.pickup) ? o.pickup[0] ?? null : o.pickup ?? null,
    }));
    setOrders(normalized);
    setLoading(false);
  }, [business?.id]);

  useEffect(() => {
    loadOrders();
    if (!business?.id || !isSupabaseConfigured) return;

    const channel = supabase
      .channel(`seller-orders-${business.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders', filter: `business_id=eq.${business.id}` },
        () => loadOrders(),
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [business?.id, loadOrders]);

  const handleTransition = async (
    order: Order,
    nextStatus: OrderStatus,
    pickupCode?: string,
  ) => {
    setProcessingId(order.id);
    try {
      const { error } = await supabase.rpc('seller_update_order_status', {
        p_order_id: order.id,
        p_new_status: nextStatus,
        p_pickup_code: pickupCode ?? null,
        p_reason: nextStatus === 'cancelled' ? 'Rejected by seller' : null,
      });
      if (error) throw error;
      toast.success(`Order ${order.order_number} updated to ${nextStatus.replace(/_/g, ' ')}.`);
      setVerifyTarget(null);
      setPickupCodeInput('');
      await loadOrders();
    } catch (err) {
      toast.error((err as Error).message || 'Could not update order.');
    } finally {
      setProcessingId(null);
    }
  };

  const filtered =
    filterStatus === 'all' ? orders : orders.filter((o) => o.order_status === filterStatus);

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-brand-dark">Manage Orders</h1>
            <p className="text-sm text-brand-muted">
              Accept incoming rescue orders, update preparation stages, and verify pickup codes.
            </p>
          </div>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="rounded-xl border border-brand-border bg-white px-4 py-2 text-sm font-semibold"
          >
            <option value="all">All Orders</option>
            <option value="pending">Pending</option>
            <option value="confirmed">Confirmed</option>
            <option value="preparing">Preparing</option>
            <option value="ready_for_pickup">Ready for Pickup</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        {loading ? (
          <div className="h-48 animate-pulse rounded-2xl bg-white" />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={ClipboardCheck}
            title="No orders found"
            description="Customer orders for your food listings will appear here in real time."
          />
        ) : (
          <div className="space-y-4">
            {filtered.map((ord) => {
              const allowedNext = VALID_SELLER_ORDER_TRANSITIONS[ord.order_status] ?? [];
              const meta = ORDER_STATUS_LABELS[ord.order_status];

              return (
                <div
                  key={ord.id}
                  className="rounded-2xl border border-brand-border bg-white p-5 shadow-card"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <span className="text-base font-extrabold text-brand-dark">
                          {ord.order_number}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${meta.colorClass}`}
                        >
                          {meta.label}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-brand-muted">
                        Customer: <strong className="text-brand-dark">{ord.customer_name}</strong>{' '}
                        ({ord.customer_phone}) • Placed {formatPKTDateTime(ord.created_at)}
                      </p>
                      <div className="mt-2 space-y-1 text-sm">
                        {ord.items?.map((item) => (
                          <p key={item.id} className="text-brand-dark">
                            {item.quantity}× {item.title_snapshot} —{' '}
                            <strong>{formatPKR(item.line_total_pkr)}</strong>
                          </p>
                        ))}
                      </div>
                      <p className="mt-2 text-xs font-bold text-brand-primary">
                        Order Total: {formatPKR(ord.total_amount_pkr)} • Payment:{' '}
                        {ord.payment_method.replace(/_/g, ' ')} (
                        {ord.payment_status.replace(/_/g, ' ')})
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {allowedNext.includes('confirmed') && (
                        <button
                          type="button"
                          disabled={processingId === ord.id}
                          onClick={() => handleTransition(ord, 'confirmed')}
                          className="rounded-xl bg-brand-primary px-4 py-2 text-xs font-bold text-white hover:bg-brand-secondary"
                        >
                          Accept Order
                        </button>
                      )}
                      {allowedNext.includes('preparing') && (
                        <button
                          type="button"
                          disabled={processingId === ord.id}
                          onClick={() => handleTransition(ord, 'preparing')}
                          className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                        >
                          Mark Preparing
                        </button>
                      )}
                      {allowedNext.includes('ready_for_pickup') && (
                        <button
                          type="button"
                          disabled={processingId === ord.id}
                          onClick={() => handleTransition(ord, 'ready_for_pickup')}
                          className="rounded-xl bg-brand-secondary px-4 py-2 text-xs font-bold text-white hover:bg-brand-primary"
                        >
                          Ready for Pickup
                        </button>
                      )}
                      {allowedNext.includes('completed') && (
                        <button
                          type="button"
                          disabled={processingId === ord.id}
                          onClick={() => {
                            setVerifyTarget(ord);
                            setPickupCodeInput('');
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                        >
                          <KeyRound className="h-3.5 w-3.5" /> Verify Pickup Code
                        </button>
                      )}
                      {allowedNext.includes('cancelled') && (
                        <button
                          type="button"
                          disabled={processingId === ord.id}
                          onClick={() => handleTransition(ord, 'cancelled')}
                          className="rounded-xl border border-rose-200 px-4 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50"
                        >
                          Reject / Cancel
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Pickup Code Verification Modal */}
      {verifyTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-dark/45 p-4">
          <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-elevated">
            <button
              type="button"
              onClick={() => setVerifyTarget(null)}
              className="absolute right-4 top-4 rounded-lg p-1 text-brand-muted"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-brand-primary">
              <CheckCircle2 className="h-5 w-5" />
              <h2 className="text-lg font-extrabold text-brand-dark">Verify Customer Pickup</h2>
            </div>
            <p className="mt-1 text-xs text-brand-muted">
              Enter the 6-character pickup code shown by{' '}
              <strong>{verifyTarget.customer_name}</strong> for order{' '}
              <strong>{verifyTarget.order_number}</strong>.
            </p>
            <input
              type="text"
              value={pickupCodeInput}
              onChange={(e) => setPickupCodeInput(e.target.value.toUpperCase())}
              placeholder="e.g. A1B2C3"
              maxLength={8}
              className="mt-4 w-full rounded-xl border border-brand-border px-4 py-3 text-center text-lg font-extrabold tracking-widest uppercase focus:border-brand-primary focus:outline-none"
            />
            <button
              type="button"
              disabled={!pickupCodeInput.trim() || processingId === verifyTarget.id}
              onClick={() => handleTransition(verifyTarget, 'completed', pickupCodeInput.trim())}
              className="mt-4 w-full rounded-xl bg-brand-primary py-3 text-sm font-bold text-white hover:bg-brand-secondary disabled:opacity-60"
            >
              {processingId === verifyTarget.id ? 'Verifying...' : 'Confirm & Complete Order'}
            </button>
          </div>
        </div>
      )}
    </PageTransition>
  );
}
