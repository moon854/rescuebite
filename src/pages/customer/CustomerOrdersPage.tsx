import { useCallback, useEffect, useState } from 'react';
import { ImageOff, ShoppingBag, Star, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { formatPKR, formatPKTDate, formatPKTTime, ORDER_STATUS_LABELS } from '@/lib/constants';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { PageTransition } from '@/components/common/MotionPrimitives';
import type { Order } from '@/types/database';

export function CustomerOrdersPage() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null);
  const [cancelling, setCancelling] = useState(false);

  // Review state
  const [reviewOrder, setReviewOrder] = useState<Order | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadOrders = useCallback(async () => {
    if (!user?.id || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    const { data } = await supabase
      .from('orders')
      .select('*, business:businesses(*), items:order_items(*), pickup:order_pickups(*)')
      .eq('customer_id', user.id)
      .order('created_at', { ascending: false });

    const normalized = ((data as unknown as Order[]) ?? []).map((o) => ({
      ...o,
      pickup: Array.isArray(o.pickup) ? o.pickup[0] ?? null : o.pickup ?? null,
    }));
    setOrders(normalized);
    setLoading(false);
  }, [user?.id]);

  useEffect(() => {
    loadOrders();
    if (!user?.id || !isSupabaseConfigured) return;

    const channel = supabase
      .channel(`customer-orders-${user.id}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'orders', filter: `customer_id=eq.${user.id}` },
        () => loadOrders(),
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, loadOrders]);

  const handleCancelOrder = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      const { error } = await supabase.rpc('customer_cancel_order', {
        p_order_id: cancelTarget.id,
        p_reason: 'Cancelled by customer',
      });
      if (error) throw error;
      toast.success('Order cancelled and inventory restored.');
      setCancelTarget(null);
      await loadOrders();
    } catch (err) {
      toast.error((err as Error).message || 'Could not cancel order.');
    } finally {
      setCancelling(false);
    }
  };

  const handleSubmitReview = async () => {
    if (!user?.id || !reviewOrder) return;
    if (comment.trim().length < 5) {
      toast.error('Please write at least 5 characters for your review.');
      return;
    }
    setSubmittingReview(true);
    try {
      const { error } = await supabase.from('reviews').insert({
        order_id: reviewOrder.id,
        customer_id: user.id,
        business_id: reviewOrder.business_id,
        listing_id: reviewOrder.items?.[0]?.listing_id ?? null,
        rating,
        comment: comment.trim(),
      });
      if (error) {
        if (error.code === '23505') {
          toast.info('You have already reviewed this order.');
        } else {
          throw error;
        }
      } else {
        toast.success('Thank you! Your genuine review is now live.');
      }
      setReviewOrder(null);
      setComment('');
      setRating(5);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-dark">My Orders</h1>
          <p className="text-sm text-brand-muted">
            Track live order status, view pickup verification codes, or manage cancellations.
          </p>
        </div>

        {loading ? (
          <div className="h-48 animate-pulse rounded-2xl bg-white" />
        ) : orders.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title="You haven't placed any orders yet."
            description="When you order surplus food from a partner business, your orders and pickup codes will appear here."
            actionLabel="Explore Food"
            actionTo="/explore"
          />
        ) : (
          <div className="space-y-4">
            {orders.map((ord) => {
              const firstItem = ord.items?.[0];
              const totalQty = ord.items?.reduce((acc, i) => acc + i.quantity, 0) ?? 0;
              const statusMeta = ORDER_STATUS_LABELS[ord.order_status];
              const canCancel = ['pending', 'confirmed'].includes(ord.order_status);

              return (
                <div
                  key={ord.id}
                  className="rounded-2xl border border-brand-border bg-white p-5 shadow-card"
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-4">
                      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-brand-cream">
                        {firstItem?.image_url_snapshot ? (
                          <img
                            src={firstItem.image_url_snapshot}
                            alt={firstItem.title_snapshot}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-brand-muted">
                            <ImageOff className="h-5 w-5" />
                          </div>
                        )}
                      </div>

                      <div>
                        <p className="text-xs font-bold text-brand-muted">{ord.order_number}</p>
                        <h3 className="font-bold text-brand-dark">
                          {firstItem?.title_snapshot ?? 'Rescue Order'}
                          {(ord.items?.length ?? 0) > 1 ? ` + ${(ord.items?.length ?? 1) - 1} more` : ''}
                        </h3>
                        <p className="text-xs text-brand-muted">
                          {ord.business?.name} • Qty: {totalQty} •{' '}
                          <strong className="text-brand-primary">
                            {formatPKR(ord.total_amount_pkr)}
                          </strong>
                        </p>
                        <p className="mt-0.5 text-xs text-brand-muted">
                          Pickup: {formatPKTDate(ord.pickup_date)} (
                          {formatPKTTime(ord.pickup_start_time)} –{' '}
                          {formatPKTTime(ord.pickup_end_time)})
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      {ord.pickup?.pickup_code && ord.order_status !== 'cancelled' && (
                        <div className="rounded-xl bg-brand-light px-3 py-1.5 text-center">
                          <span className="block text-[10px] font-bold uppercase text-brand-primary">
                            Pickup Code
                          </span>
                          <span className="text-sm font-extrabold tracking-wider text-brand-dark">
                            {ord.pickup.pickup_code}
                          </span>
                        </div>
                      )}

                      <span
                        className={`rounded-full border px-3 py-1 text-xs font-bold ${statusMeta.colorClass}`}
                      >
                        {statusMeta.label}
                      </span>

                      <button
                        type="button"
                        onClick={() => setSelectedOrder(ord)}
                        className="rounded-xl border border-brand-border px-3 py-1.5 text-xs font-bold text-brand-dark hover:bg-brand-cream"
                      >
                        Details
                      </button>

                      {canCancel && (
                        <button
                          type="button"
                          onClick={() => setCancelTarget(ord)}
                          className="rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50"
                        >
                          Cancel
                        </button>
                      )}

                      {ord.order_status === 'completed' && (
                        <button
                          type="button"
                          onClick={() => setReviewOrder(ord)}
                          className="inline-flex items-center gap-1 rounded-xl bg-brand-accent px-3 py-1.5 text-xs font-bold text-brand-dark"
                        >
                          <Star className="h-3.5 w-3.5" /> Review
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

      {/* Order Details Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-dark/45 p-4">
          <div className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-elevated">
            <button
              type="button"
              onClick={() => setSelectedOrder(null)}
              className="absolute right-4 top-4 rounded-lg p-1 text-brand-muted hover:bg-brand-cream"
            >
              <X className="h-5 w-5" />
            </button>
            <h2 className="text-lg font-extrabold text-brand-dark">
              Order {selectedOrder.order_number}
            </h2>
            <p className="text-xs text-brand-muted">
              {selectedOrder.business?.name} • {selectedOrder.business?.address}
            </p>
            <div className="mt-4 divide-y divide-brand-border text-sm">
              {selectedOrder.items?.map((it) => (
                <div key={it.id} className="flex justify-between py-2">
                  <span>
                    {it.quantity}× {it.title_snapshot}
                  </span>
                  <span className="font-bold">{formatPKR(it.line_total_pkr)}</span>
                </div>
              ))}
            </div>
            <div className="mt-3 space-y-1 border-t border-brand-border pt-3 text-xs">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatPKR(selectedOrder.subtotal_pkr)}</span>
              </div>
              <div className="flex justify-between">
                <span>Service Fee</span>
                <span>{formatPKR(selectedOrder.service_fee_pkr)}</span>
              </div>
              <div className="flex justify-between text-sm font-extrabold text-brand-primary">
                <span>Total</span>
                <span>{formatPKR(selectedOrder.total_amount_pkr)}</span>
              </div>
              <p className="pt-2 text-brand-muted">
                Payment: {selectedOrder.payment_method.replace(/_/g, ' ')} (
                {selectedOrder.payment_status.replace(/_/g, ' ')})
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Review Modal */}
      {reviewOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-dark/45 p-4">
          <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-elevated">
            <button
              type="button"
              onClick={() => setReviewOrder(null)}
              className="absolute right-4 top-4 rounded-lg p-1 text-brand-muted"
            >
              <X className="h-5 w-5" />
            </button>
            <h2 className="text-lg font-extrabold text-brand-dark">
              Review {reviewOrder.business?.name}
            </h2>
            <div className="mt-4 flex gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className="p-1"
                >
                  <Star
                    className={`h-7 w-7 ${
                      star <= rating ? 'fill-amber-400 text-amber-400' : 'text-brand-border'
                    }`}
                  />
                </button>
              ))}
            </div>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={4}
              placeholder="Share your experience with food quality and pickup..."
              className="mt-4 w-full rounded-xl border border-brand-border p-3 text-sm focus:border-brand-primary focus:outline-none"
            />
            <button
              type="button"
              disabled={submittingReview}
              onClick={handleSubmitReview}
              className="mt-4 w-full rounded-xl bg-brand-primary py-2.5 text-sm font-bold text-white"
            >
              {submittingReview ? 'Submitting...' : 'Submit Review'}
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel Rescue Order?"
        description={`Are you sure you want to cancel order ${cancelTarget?.order_number}? Reserved items will be returned to the seller's inventory.`}
        confirmLabel="Yes, Cancel Order"
        variant="danger"
        loading={cancelling}
        onConfirm={handleCancelOrder}
        onCancel={() => setCancelTarget(null)}
      />
    </PageTransition>
  );
}
