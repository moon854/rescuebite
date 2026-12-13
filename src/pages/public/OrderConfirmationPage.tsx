import { Link, useLocation } from 'react-router-dom';
import { CheckCircle2, ClipboardCheck, ShieldAlert } from 'lucide-react';
import { formatPKR } from '@/lib/constants';
import { PageTransition } from '@/components/common/MotionPrimitives';

interface CreatedOrderSummary {
  order_id: string;
  order_number: string;
  business_name: string;
  total_amount_pkr: number;
  pickup_code: string;
  payment_status: string;
  transaction_id: string;
}

export function OrderConfirmationPage() {
  const location = useLocation();
  const orders = ((location.state as { orders?: CreatedOrderSummary[] } | null)?.orders ??
    []) as CreatedOrderSummary[];

  return (
    <PageTransition>
      <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
        <div className="rounded-3xl border border-brand-border bg-white p-8 text-center shadow-card sm:p-10">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-light text-brand-primary">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <h1 className="mt-4 text-3xl font-extrabold text-brand-dark">
            Thank You for Rescuing Food!
          </h1>
          <p className="mt-2 text-sm text-brand-muted">
            Your order has been created and the partner kitchen has been notified. Show your
            unique pickup verification code when collecting your food.
          </p>

          {orders.length > 0 && (
            <div className="mt-8 space-y-4 text-left">
              {orders.map((ord) => (
                <div
                  key={ord.order_id}
                  className="rounded-2xl border border-brand-border bg-brand-cream/60 p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-brand-muted">Order Number</p>
                      <p className="text-lg font-extrabold text-brand-dark">{ord.order_number}</p>
                    </div>
                    <div className="rounded-xl bg-brand-primary px-4 py-2 text-center text-white">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-100">
                        Pickup Code
                      </p>
                      <p className="text-lg font-extrabold tracking-widest">{ord.pickup_code}</p>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-2 border-t border-brand-border pt-3 text-xs sm:grid-cols-3">
                    <div>
                      <span className="text-brand-muted">Business:</span>{' '}
                      <strong className="text-brand-dark">{ord.business_name}</strong>
                    </div>
                    <div>
                      <span className="text-brand-muted">Total:</span>{' '}
                      <strong className="text-brand-primary">
                        {formatPKR(ord.total_amount_pkr)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-brand-muted">Payment:</span>{' '}
                      <strong className="capitalize text-brand-dark">
                        {ord.payment_status.replace(/_/g, ' ')}
                      </strong>
                    </div>
                  </div>

                  {ord.payment_status === 'pending_configuration' && (
                    <div className="mt-3 flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
                      <ShieldAlert className="h-4 w-4 shrink-0" />
                      <span>
                        Online payment gateway is awaiting server configuration. Payment is NOT
                        marked paid.
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              to="/customer/orders"
              className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-6 py-3 text-sm font-bold text-white hover:bg-brand-secondary"
            >
              <ClipboardCheck className="h-4 w-4" />
              View My Orders
            </Link>
            <Link
              to="/explore"
              className="rounded-xl border border-brand-border px-6 py-3 text-sm font-bold text-brand-dark hover:bg-brand-cream"
            >
              Explore More Food
            </Link>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
