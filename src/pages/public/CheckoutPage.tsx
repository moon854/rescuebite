import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, CheckCircle2, CreditCard, Lock, MapPin, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { useAuth } from '@/contexts/AuthContext';
import { useCart } from '@/contexts/CartContext';
import { formatPKR, formatPKTTime, PAYMENT_METHOD_LABELS } from '@/lib/constants';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { checkoutSchema } from '@/lib/validation';
import { EmptyState } from '@/components/common/EmptyState';
import { PageTransition } from '@/components/common/MotionPrimitives';
import type { PaymentMethod } from '@/types/database';

type CheckoutForm = z.infer<typeof checkoutSchema>;

export function CheckoutPage() {
  const { user, profile } = useAuth();
  const {
    items,
    groupedByBusiness,
    subtotalPkr,
    serviceFeePkr,
    totalPkr,
    clearCart,
  } = useCart();
  const navigate = useNavigate();

  const [submitting, setSubmitting] = useState(false);
  const [gatewayStatus, setGatewayStatus] = useState<Record<string, boolean>>({
    cash_on_pickup: true,
    jazzcash: false,
    easypaisa: false,
    online_payment: false,
  });

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CheckoutForm>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      customer_name: profile?.full_name || '',
      customer_phone: profile?.phone || '',
      customer_email: profile?.email || user?.email || '',
      payment_method: 'cash_on_pickup',
      notes: '',
    },
  });

  useEffect(() => {
    if (profile) {
      setValue('customer_name', profile.full_name);
      setValue('customer_phone', profile.phone);
      setValue('customer_email', profile.email);
    }
  }, [profile, setValue]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    supabase
      .from('platform_settings')
      .select('value')
      .eq('key', 'payment_gateways_status')
      .maybeSingle()
      .then(({ data }) => {
        if (data?.value) {
          setGatewayStatus(data.value as Record<string, boolean>);
        }
      });
  }, []);

  const selectedMethod = watch('payment_method');

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <EmptyState
          icon={Lock}
          title="Sign in to complete your order"
          description="Please sign in or create a customer account so you can track your pickup verification codes and orders."
          actionLabel="Login to Continue"
          actionTo="/login?redirect=/checkout"
        />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <EmptyState
          title="Your cart is empty"
          description="Add surplus food items before checking out."
          actionLabel="Explore Food"
          actionTo="/explore"
        />
      </div>
    );
  }

  const onSubmit = async (values: CheckoutForm) => {
    if (!isSupabaseConfigured) {
      toast.error('Supabase database is not configured.');
      return;
    }

    setSubmitting(true);
    try {
      const payloadItems = items.map((entry) => ({
        listing_id: entry.listing.id,
        quantity: entry.quantity,
      }));

      const { data, error } = await supabase.rpc('place_orders_from_cart', {
        p_customer_name: values.customer_name,
        p_customer_phone: values.customer_phone,
        p_customer_email: values.customer_email,
        p_payment_method: values.payment_method,
        p_notes: values.notes || null,
        p_items: payloadItems,
      });

      if (error) {
        throw new Error(error.message);
      }

      const createdOrders =
        (data as {
          orders?: Array<{
            order_id: string;
            order_number: string;
            business_name: string;
            total_amount_pkr: number;
            pickup_code: string;
            payment_status: string;
            transaction_id: string;
          }>;
        })?.orders ?? [];

      // For online gateways, call server-side verify-payment Edge Function (never fakes success)
      if (values.payment_method !== 'cash_on_pickup') {
        for (const ord of createdOrders) {
          await supabase.functions
            .invoke('verify-payment', {
              body: {
                order_id: ord.order_id,
                payment_method: values.payment_method,
              },
            })
            .catch(() => undefined);
        }
      }

      await clearCart();
      toast.success('Order placed successfully!');
      navigate('/order-confirmation', { state: { orders: createdOrders } });
    } catch (err) {
      toast.error((err as Error).message || 'Checkout failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageTransition>
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-extrabold text-brand-dark">Checkout</h1>
            <p className="mt-1 text-sm text-brand-muted">
              Review your pickup details and select a payment method in PKR.
            </p>
          </div>
          <Link to="/cart" className="text-sm font-semibold text-brand-primary hover:underline">
            ← Back to Cart
          </Link>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-8 grid gap-8 lg:grid-cols-12">
          {/* Customer & Payment Details */}
          <div className="space-y-6 lg:col-span-7">
            <div className="rounded-2xl border border-brand-border bg-white p-6 shadow-card">
              <h2 className="text-lg font-extrabold text-brand-dark">Customer Details</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-sm font-semibold text-brand-dark">Full Name</label>
                  <input
                    {...register('customer_name')}
                    className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm focus:border-brand-primary focus:outline-none"
                  />
                  {errors.customer_name && (
                    <p className="mt-1 text-xs text-rose-600">{errors.customer_name.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-semibold text-brand-dark">
                    Phone Number (+92)
                  </label>
                  <input
                    {...register('customer_phone')}
                    placeholder="+923001234567"
                    className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm focus:border-brand-primary focus:outline-none"
                  />
                  {errors.customer_phone && (
                    <p className="mt-1 text-xs text-rose-600">{errors.customer_phone.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-semibold text-brand-dark">Email</label>
                  <input
                    {...register('customer_email')}
                    type="email"
                    className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm focus:border-brand-primary focus:outline-none"
                  />
                  {errors.customer_email && (
                    <p className="mt-1 text-xs text-rose-600">{errors.customer_email.message}</p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-sm font-semibold text-brand-dark">
                    Pickup Notes (Optional)
                  </label>
                  <textarea
                    {...register('notes')}
                    rows={2}
                    placeholder="Any pickup note for the kitchen..."
                    className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm focus:border-brand-primary focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Payment Options */}
            <div className="rounded-2xl border border-brand-border bg-white p-6 shadow-card">
              <div className="flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-brand-primary" />
                <h2 className="text-lg font-extrabold text-brand-dark">Payment Method</h2>
              </div>

              <div className="mt-4 space-y-3">
                {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((method) => {
                  const info = PAYMENT_METHOD_LABELS[method];
                  const configured =
                    method === 'cash_on_pickup' ? true : Boolean(gatewayStatus[method]);
                  return (
                    <label
                      key={method}
                      className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition ${
                        selectedMethod === method
                          ? 'border-brand-primary bg-brand-light/40'
                          : 'border-brand-border hover:bg-brand-cream'
                      }`}
                    >
                      <input
                        type="radio"
                        value={method}
                        {...register('payment_method')}
                        className="mt-1 text-brand-primary focus:ring-brand-primary"
                      />
                      <div className="flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-brand-dark">{info.label}</span>
                          {method !== 'cash_on_pickup' && !configured && (
                            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                              Pending Gateway Configuration
                            </span>
                          )}
                          {method === 'cash_on_pickup' && (
                            <span className="rounded-full bg-brand-light px-2.5 py-0.5 text-[11px] font-bold text-brand-primary">
                              Active
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-brand-muted">{info.description}</p>
                      </div>
                    </label>
                  );
                })}
              </div>

              {selectedMethod !== 'cash_on_pickup' && !gatewayStatus[selectedMethod] && (
                <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    Merchant API credentials for {PAYMENT_METHOD_LABELS[selectedMethod].label} are
                    currently pending server configuration. If you place this order, its payment
                    status will be recorded as <strong>Pending Configuration</strong> (never marked
                    paid without real gateway confirmation).
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Pickup & Totals Summary */}
          <div className="lg:col-span-5">
            <div className="sticky top-24 rounded-2xl border border-brand-border bg-white p-6 shadow-card">
              <h2 className="text-lg font-extrabold text-brand-dark">Pickup Summary</h2>

              <div className="mt-4 space-y-4">
                {groupedByBusiness.map((group) => (
                  <div
                    key={group.businessId}
                    className="rounded-xl border border-brand-border bg-brand-cream/60 p-3.5 text-xs"
                  >
                    <p className="font-bold text-brand-dark">{group.businessName}</p>
                    <p className="mt-0.5 flex items-center gap-1 text-brand-muted">
                      <MapPin className="h-3.5 w-3.5 text-brand-primary" />
                      {group.businessAddress}, {group.businessCity}
                    </p>
                    <ul className="mt-2 space-y-1 border-t border-brand-border pt-2">
                      {group.items.map(({ listing, quantity }) => (
                        <li key={listing.id} className="flex justify-between">
                          <span>
                            {quantity}× {listing.title} (
                            {formatPKTTime(listing.pickup_start_time)}–
                            {formatPKTTime(listing.pickup_end_time)})
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              <div className="mt-5 space-y-2 border-t border-brand-border pt-4 text-sm">
                <div className="flex justify-between text-brand-muted">
                  <span>Subtotal</span>
                  <span>{formatPKR(subtotalPkr)}</span>
                </div>
                <div className="flex justify-between text-brand-muted">
                  <span>Rescue Fee</span>
                  <span>{formatPKR(serviceFeePkr)}</span>
                </div>
                <div className="flex justify-between text-base font-extrabold text-brand-dark">
                  <span>Total Payable</span>
                  <span className="text-brand-primary">{formatPKR(totalPkr)}</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-primary px-6 py-4 text-sm font-bold text-white transition hover:bg-brand-secondary disabled:opacity-60"
              >
                <ShieldCheck className="h-4 w-4" />
                {submitting ? 'Confirming Order...' : 'Place Rescue Order'}
              </button>

              <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-brand-muted">
                <CheckCircle2 className="h-3.5 w-3.5 text-brand-secondary" />
                Atomic inventory check guarantees no overselling.
              </p>
            </div>
          </div>
        </form>
      </div>
    </PageTransition>
  );
}
