import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Clock, ImageOff, Minus, Plus, ShoppingBag, Store, Trash2 } from 'lucide-react';
import { getEffectivePrice, getListingPrimaryImage } from '@/lib/api';
import { formatPKR, formatPKTTime } from '@/lib/constants';
import { useCart } from '@/contexts/CartContext';
import { EmptyState } from '@/components/common/EmptyState';
import { PageTransition } from '@/components/common/MotionPrimitives';

export function CartPage() {
  const navigate = useNavigate();
  const {
    items,
    groupedByBusiness,
    subtotalPkr,
    serviceFeePkr,
    totalPkr,
    serviceFeeRate,
    updateQuantity,
    removeItem,
    refreshCartInventory,
  } = useCart();

  useEffect(() => {
    refreshCartInventory();
  }, [refreshCartInventory]);

  return (
    <PageTransition>
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-extrabold text-brand-dark">Your Rescue Cart</h1>
        <p className="mt-1 text-sm text-brand-muted">
          Items from multiple partner businesses are grouped automatically into separate pickup
          orders.
        </p>

        {items.length === 0 ? (
          <div className="mt-8">
            <EmptyState
              icon={ShoppingBag}
              title="Your rescue cart is empty"
              description="Discover discounted surplus meals, bakery boxes, and fresh groceries near you."
              actionLabel="Explore Surplus Food"
              actionTo="/explore"
            />
          </div>
        ) : (
          <div className="mt-8 grid gap-8 lg:grid-cols-12">
            {/* Grouped Cart Items */}
            <div className="space-y-6 lg:col-span-8">
              {groupedByBusiness.map((group) => (
                <div
                  key={group.businessId}
                  className="overflow-hidden rounded-2xl border border-brand-border bg-white shadow-card"
                >
                  <div className="flex items-center justify-between border-b border-brand-border bg-brand-light/50 px-5 py-3.5">
                    <div className="flex items-center gap-2">
                      <Store className="h-4 w-4 text-brand-primary" />
                      <span className="font-bold text-brand-dark">{group.businessName}</span>
                    </div>
                    <span className="text-xs font-semibold text-brand-muted">
                      {group.businessCity}
                    </span>
                  </div>

                  <div className="divide-y divide-brand-border">
                    {group.items.map(({ listing, quantity }) => {
                      const img = getListingPrimaryImage(listing);
                      const { price } = getEffectivePrice(listing);
                      return (
                        <div key={listing.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
                          <div className="h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-brand-cream">
                            {img ? (
                              <img
                                src={img}
                                alt={listing.title}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-brand-muted">
                                <ImageOff className="h-5 w-5" />
                              </div>
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <Link
                              to={`/food/${listing.id}`}
                              className="font-bold text-brand-dark hover:text-brand-primary"
                            >
                              {listing.title}
                            </Link>
                            <p className="mt-1 flex items-center gap-1.5 text-xs text-brand-muted">
                              <Clock className="h-3.5 w-3.5 text-brand-secondary" />
                              Pickup: {formatPKTTime(listing.pickup_start_time)} –{' '}
                              {formatPKTTime(listing.pickup_end_time)}
                            </p>
                            <p className="mt-1 text-xs font-semibold text-brand-primary">
                              {formatPKR(price)} each • {listing.quantity_available} available
                            </p>
                          </div>

                          <div className="flex items-center justify-between gap-4 sm:justify-end">
                            <div className="inline-flex items-center rounded-xl border border-brand-border bg-brand-cream">
                              <button
                                type="button"
                                onClick={() => updateQuantity(listing.id, quantity - 1)}
                                className="p-2 text-brand-dark hover:text-brand-primary"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="w-8 text-center text-sm font-bold">{quantity}</span>
                              <button
                                type="button"
                                onClick={() => updateQuantity(listing.id, quantity + 1)}
                                className="p-2 text-brand-dark hover:text-brand-primary"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            <div className="text-right">
                              <p className="font-extrabold text-brand-dark">
                                {formatPKR(price * quantity)}
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() => removeItem(listing.id)}
                              aria-label="Remove item"
                              className="rounded-lg p-2 text-rose-500 hover:bg-rose-50"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Summary */}
            <div className="lg:col-span-4">
              <div className="sticky top-24 rounded-2xl border border-brand-border bg-white p-6 shadow-card">
                <h2 className="text-lg font-extrabold text-brand-dark">Order Summary</h2>
                <div className="mt-4 space-y-3 text-sm">
                  <div className="flex justify-between text-brand-muted">
                    <span>Subtotal</span>
                    <span className="font-semibold text-brand-dark">{formatPKR(subtotalPkr)}</span>
                  </div>
                  <div className="flex justify-between text-brand-muted">
                    <span>Platform Rescue Fee ({Math.round(serviceFeeRate * 100)}%)</span>
                    <span className="font-semibold text-brand-dark">
                      {formatPKR(serviceFeePkr)}
                    </span>
                  </div>
                  <div className="border-t border-brand-border pt-3 flex justify-between text-base font-extrabold text-brand-dark">
                    <span>Total (PKR)</span>
                    <span className="text-brand-primary">{formatPKR(totalPkr)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => navigate('/checkout')}
                  className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-primary px-5 py-3.5 text-sm font-bold text-white transition hover:bg-brand-secondary"
                >
                  Proceed to Checkout
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
