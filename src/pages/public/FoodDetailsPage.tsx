import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Clock,
  Flag,
  Heart,
  ImageOff,
  MapPin,
  Minus,
  Package,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import { getEffectivePrice } from '@/lib/api';
import { formatPKR, formatPKTDateTime, formatPKTTime } from '@/lib/constants';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { useCart } from '@/contexts/CartContext';
import { CountdownTimer } from '@/components/common/CountdownTimer';
import { EmptyState } from '@/components/common/EmptyState';
import { FoodMap } from '@/components/common/FoodMap';
import { PageTransition } from '@/components/common/MotionPrimitives';
import { ReportListingModal } from '@/components/common/ReportListingModal';
import type { FoodListing, Review } from '@/types/database';

export function FoodDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addItem } = useCart();

  const [listing, setListing] = useState<FoodListing | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [isFavorite, setIsFavorite] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);

    (async () => {
      try {
        const { data } = await supabase
          .from('food_listings')
          .select(
            `
            *,
            business:businesses(*),
            category:food_categories(*),
            images:food_images(*),
            flash_deal:flash_deals(*),
            food_box:food_boxes(*)
          `,
          )
          .eq('id', id)
          .maybeSingle();

        if (!active) return;
        if (!data) {
          setListing(null);
          return;
        }
        const normalized: FoodListing = {
          ...(data as unknown as FoodListing),
          images: [...((data as unknown as FoodListing).images ?? [])].sort(
            (a, b) => a.display_order - b.display_order,
          ),
          flash_deal: Array.isArray((data as unknown as FoodListing).flash_deal)
            ? ((data as unknown as FoodListing).flash_deal as unknown as FoodListing['flash_deal'][])[0] ??
              null
            : (data as unknown as FoodListing).flash_deal ?? null,
          food_box: Array.isArray((data as unknown as FoodListing).food_box)
            ? ((data as unknown as FoodListing).food_box as unknown as FoodListing['food_box'][])[0] ??
              null
            : (data as unknown as FoodListing).food_box ?? null,
        };
        setListing(normalized);

        if (normalized.business_id) {
          const { data: revData } = await supabase
            .from('public_reviews_view')
            .select('*')
            .eq('business_id', normalized.business_id)
            .order('created_at', { ascending: false })
            .limit(4);
          if (active && revData) setReviews(revData as Review[]);
        }

        if (user?.id) {
          const { data: fav } = await supabase
            .from('favorites')
            .select('id')
            .eq('customer_id', user.id)
            .eq('listing_id', id)
            .eq('favorite_type', 'listing')
            .maybeSingle();
          if (active) setIsFavorite(Boolean(fav));
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [id, user?.id]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="h-96 animate-pulse rounded-3xl bg-white" />
      </div>
    );
  }

  if (!listing) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <EmptyState
          title="Food listing not found"
          description="This surplus food listing may have expired, been removed, or does not exist."
          actionLabel="Back to Explore Food"
          actionTo="/explore"
        />
      </div>
    );
  }

  const images = listing.images ?? [];
  const activeImage = images[selectedImageIdx]?.public_url ?? null;
  const { price, discountPercent, isFlash } = getEffectivePrice(listing);
  const isExpired = new Date(listing.expiry_date).getTime() <= Date.now();
  const canPurchase =
    listing.status === 'active' &&
    !isExpired &&
    listing.quantity_available > 0 &&
    listing.business?.approval_status === 'approved' &&
    listing.business?.is_active !== false;

  const handleToggleFavorite = async () => {
    if (!user) {
      toast.error('Please login to save favorites.');
      return;
    }
    if (isFavorite) {
      await supabase
        .from('favorites')
        .delete()
        .eq('customer_id', user.id)
        .eq('listing_id', listing.id)
        .eq('favorite_type', 'listing');
      setIsFavorite(false);
      toast.info('Removed from favorites.');
    } else {
      await supabase.from('favorites').insert({
        customer_id: user.id,
        listing_id: listing.id,
        favorite_type: 'listing',
      });
      setIsFavorite(true);
      toast.success('Added to favorites!');
    }
  };

  const handleAddToCart = async () => {
    if (!canPurchase) return;
    await addItem(listing, quantity);
  };

  const handleBuyNow = async () => {
    if (!canPurchase) return;
    const ok = await addItem(listing, quantity);
    if (ok) navigate('/checkout');
  };

  return (
    <PageTransition>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Link
          to="/explore"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Explore Food
        </Link>

        <div className="mt-6 grid gap-8 lg:grid-cols-12">
          {/* Image Gallery */}
          <div className="lg:col-span-6 space-y-3">
            <div className="relative overflow-hidden rounded-3xl border border-brand-border bg-white shadow-card">
              {activeImage ? (
                <img
                  src={activeImage}
                  alt={listing.title}
                  className="h-[380px] w-full object-cover"
                />
              ) : (
                <div className="flex h-[380px] flex-col items-center justify-center bg-brand-light/40 text-brand-muted">
                  <ImageOff className="h-12 w-12 text-brand-secondary/60" />
                  <p className="mt-2 text-sm font-medium">No photographs uploaded by seller</p>
                </div>
              )}

              <div className="absolute left-4 top-4 flex flex-wrap gap-2">
                <span className="rounded-full bg-brand-accent px-3 py-1 text-xs font-extrabold text-brand-dark shadow">
                  -{discountPercent}% OFF
                </span>
                {isFlash && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-3 py-1 text-xs font-bold text-white shadow">
                    <Zap className="h-3.5 w-3.5 fill-current" /> Flash Deal
                  </span>
                )}
                {listing.listing_type === 'surprise_box' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-brand-primary px-3 py-1 text-xs font-bold text-white shadow">
                    <Package className="h-3.5 w-3.5" /> Surprise Food Box
                  </span>
                )}
              </div>
            </div>

            {images.length > 1 && (
              <div className="flex gap-3 overflow-x-auto pb-1">
                {images.map((img, idx) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setSelectedImageIdx(idx)}
                    className={`h-20 w-24 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                      selectedImageIdx === idx
                        ? 'border-brand-primary'
                        : 'border-brand-border opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={img.public_url}
                      alt={`${listing.title} thumbnail ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product Details & Actions */}
          <div className="lg:col-span-6 space-y-5">
            <div className="rounded-3xl border border-brand-border bg-white p-6 shadow-card sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-brand-light px-3 py-1 text-xs font-bold text-brand-primary">
                  {listing.category?.name ?? 'Surplus Food'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleFavorite}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-brand-border px-3 py-1.5 text-xs font-bold text-brand-dark hover:bg-brand-cream"
                  >
                    <Heart
                      className={`h-4 w-4 ${isFavorite ? 'fill-rose-500 text-rose-500' : ''}`}
                    />
                    {isFavorite ? 'Saved' : 'Save'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setReportOpen(true)}
                    className="inline-flex items-center gap-1 rounded-xl border border-brand-border px-3 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50"
                  >
                    <Flag className="h-3.5 w-3.5" /> Report
                  </button>
                </div>
              </div>

              <h1 className="mt-3 text-2xl font-extrabold text-brand-dark sm:text-3xl">
                {listing.title}
              </h1>

              {listing.business && (
                <Link
                  to={`/businesses/${listing.business.slug}`}
                  className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-brand-primary hover:underline"
                >
                  <Store className="h-4 w-4" />
                  <span>{listing.business.name}</span>
                  <span className="inline-flex items-center gap-1 text-amber-600">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    {Number(listing.business.average_rating).toFixed(1)} (
                    {listing.business.total_reviews})
                  </span>
                </Link>
              )}

              <div className="mt-5 flex flex-wrap items-baseline gap-3">
                <span className="text-3xl font-extrabold text-brand-primary">
                  {formatPKR(price)}
                </span>
                <span className="text-base text-brand-muted line-through">
                  {formatPKR(listing.original_price_pkr)}
                </span>
                <span className="rounded-lg bg-brand-light px-2.5 py-1 text-xs font-bold text-brand-primary">
                  Save {formatPKR(listing.original_price_pkr - price)}
                </span>
              </div>

              {isFlash && listing.flash_deal && (
                <div className="mt-3 rounded-xl bg-rose-50 px-4 py-2.5">
                  <CountdownTimer
                    targetIso={listing.flash_deal.ends_at}
                    prefix="Flash Deal ends in"
                    className="text-rose-700"
                  />
                </div>
              )}

              <p className="mt-4 text-sm leading-relaxed text-brand-dark/90">
                {listing.description}
              </p>

              {listing.listing_type === 'surprise_box' && (
                <div className="mt-4 rounded-2xl border border-brand-secondary/30 bg-brand-light/50 p-4 text-xs text-brand-dark">
                  <p className="font-bold text-brand-primary">Surprise Food Box Notice</p>
                  <p className="mt-1">
                    {listing.food_box?.contents_note ||
                      'Exact items inside a Surprise Food Box vary based on fresh daily surplus, while matching the promised value and allergen disclosures.'}
                  </p>
                </div>
              )}

              {/* Pickup & Availability Box */}
              <div className="mt-5 grid gap-3 rounded-2xl border border-brand-border bg-brand-cream/70 p-4 text-sm sm:grid-cols-2">
                <div>
                  <p className="flex items-center gap-1.5 text-xs font-bold text-brand-muted">
                    <Clock className="h-3.5 w-3.5 text-brand-primary" /> Pickup Window (PKT)
                  </p>
                  <p className="mt-1 font-semibold text-brand-dark">
                    {formatPKTTime(listing.pickup_start_time)} –{' '}
                    {formatPKTTime(listing.pickup_end_time)}
                  </p>
                  <p className="text-xs text-brand-muted">
                    {formatPKTDateTime(listing.pickup_start_time).split(',')[0]}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold text-brand-muted">Remaining Quantity</p>
                  <p className="mt-1 text-base font-extrabold text-brand-primary">
                    {listing.quantity_available} of {listing.quantity_total} left
                  </p>
                  <p className="text-xs text-brand-muted">
                    Status: <span className="capitalize font-semibold">{listing.status}</span>
                  </p>
                </div>
              </div>

              {listing.pickup_instructions && (
                <p className="mt-3 text-xs text-brand-muted">
                  <strong className="text-brand-dark">Pickup Instructions:</strong>{' '}
                  {listing.pickup_instructions}
                </p>
              )}

              {/* Purchase Controls */}
              {!canPurchase ? (
                <div className="mt-6 flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-700">
                  <AlertTriangle className="h-5 w-5 shrink-0" />
                  <span>
                    {isExpired
                      ? 'This listing has expired and can no longer be purchased.'
                      : 'This item is currently unavailable or sold out.'}
                  </span>
                </div>
              ) : (
                <div className="mt-6 space-y-4">
                  <div className="flex items-center gap-4">
                    <span className="text-sm font-bold text-brand-dark">Quantity</span>
                    <div className="inline-flex items-center rounded-xl border border-brand-border bg-brand-cream">
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        aria-label="Decrease quantity"
                        className="p-2.5 text-brand-dark hover:text-brand-primary"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="w-10 text-center text-sm font-extrabold">{quantity}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setQuantity((q) => Math.min(listing.quantity_available, q + 1))
                        }
                        aria-label="Increase quantity"
                        className="p-2.5 text-brand-dark hover:text-brand-primary"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={handleAddToCart}
                      className="inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-brand-primary bg-white px-5 py-3.5 text-sm font-bold text-brand-primary transition hover:bg-brand-light"
                    >
                      <ShoppingBag className="h-4 w-4" />
                      Add to Cart
                    </button>
                    <button
                      type="button"
                      onClick={handleBuyNow}
                      className="inline-flex items-center justify-center gap-2 rounded-2xl bg-brand-primary px-5 py-3.5 text-sm font-bold text-white shadow-card transition hover:bg-brand-secondary"
                    >
                      Buy Now • {formatPKR(price * quantity)}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Food Safety & Ingredients + Map */}
        <div className="mt-10 grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-6 rounded-3xl border border-brand-border bg-white p-6 shadow-card">
            <div className="flex items-center gap-2 text-brand-primary">
              <ShieldCheck className="h-5 w-5" />
              <h2 className="text-lg font-extrabold text-brand-dark">
                Food Safety &amp; Ingredients
              </h2>
            </div>

            <div className="mt-4 space-y-4 text-sm">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-brand-muted">
                  Ingredients
                </p>
                <p className="mt-1 text-brand-dark">{listing.ingredients}</p>
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-brand-muted">
                  Allergen Information
                </p>
                {listing.allergens && listing.allergens.length > 0 ? (
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {listing.allergens.map((a) => (
                      <span
                        key={a}
                        className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800"
                      >
                        {a}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="mt-1 text-brand-muted">No major allergens specified by seller.</p>
                )}
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-brand-muted">
                  Storage Instructions
                </p>
                <p className="mt-1 text-brand-dark">{listing.storage_instructions}</p>
              </div>

              <div className="grid gap-3 border-t border-brand-border pt-4 sm:grid-cols-2">
                <div className="flex items-start gap-2">
                  <Calendar className="mt-0.5 h-4 w-4 text-brand-secondary" />
                  <div>
                    <p className="text-xs font-bold text-brand-muted">Preparation Date</p>
                    <p className="font-semibold text-brand-dark">
                      {formatPKTDateTime(listing.preparation_date)}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Calendar className="mt-0.5 h-4 w-4 text-rose-500" />
                  <div>
                    <p className="text-xs font-bold text-brand-muted">Best Before / Expiry</p>
                    <p className="font-semibold text-brand-dark">
                      {formatPKTDateTime(listing.expiry_date)}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-4">
            <div className="rounded-3xl border border-brand-border bg-white p-6 shadow-card">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-lg font-extrabold text-brand-dark">
                  <MapPin className="h-5 w-5 text-brand-primary" /> Pickup Location
                </h2>
                {listing.business && (
                  <Link
                    to={`/businesses/${listing.business.slug}`}
                    className="text-xs font-bold text-brand-primary hover:underline"
                  >
                    View Business Profile →
                  </Link>
                )}
              </div>
              <p className="mt-1 text-sm text-brand-muted">
                {listing.business?.address}
                {listing.business?.area ? `, ${listing.business.area}` : ''},{' '}
                {listing.business?.city}
              </p>
              <div className="mt-4">
                <FoodMap listings={[listing]} heightClass="h-64" zoom={13} />
              </div>
            </div>
          </div>
        </div>

        {/* Business Reviews */}
        {reviews.length > 0 && (
          <div className="mt-10 rounded-3xl border border-brand-border bg-white p-6 shadow-card">
            <h2 className="text-lg font-extrabold text-brand-dark">Recent Business Reviews</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {reviews.map((r) => (
                <div
                  key={r.id}
                  className="rounded-2xl border border-brand-border bg-brand-cream/50 p-4"
                >
                  <div className="flex items-center gap-1 text-amber-500">
                    {Array.from({ length: r.rating }).map((_, i) => (
                      <Star key={i} className="h-3.5 w-3.5 fill-current" />
                    ))}
                  </div>
                  <p className="mt-2 text-sm text-brand-dark">"{r.comment}"</p>
                  <p className="mt-2 text-xs font-semibold text-brand-muted">
                    — {r.customer_name}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <ReportListingModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        businessId={listing.business_id}
        listingId={listing.id}
        targetTitle={listing.title}
      />
    </PageTransition>
  );
}
