import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Clock, Heart, Mail, MapPin, Phone, Star, Store } from 'lucide-react';
import { toast } from 'sonner';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { EmptyState } from '@/components/common/EmptyState';
import { FoodCard } from '@/components/common/FoodCard';
import { FoodMap } from '@/components/common/FoodMap';
import { PageTransition } from '@/components/common/MotionPrimitives';
import type { Business, FoodListing, Review } from '@/types/database';

export function BusinessProfilePage() {
  const { slug } = useParams<{ slug: string }>();
  const { user } = useAuth();

  const [business, setBusiness] = useState<Business | null>(null);
  const [listings, setListings] = useState<FoodListing[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [isFavorite, setIsFavorite] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!slug || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);

    (async () => {
      try {
        const { data: biz } = await supabase
          .from('businesses')
          .select('*')
          .eq('slug', slug)
          .eq('approval_status', 'approved')
          .eq('is_active', true)
          .maybeSingle();

        if (!active) return;
        if (!biz) {
          setBusiness(null);
          return;
        }
        const typedBiz = biz as Business;
        setBusiness(typedBiz);

        const [{ data: flData }, { data: revData }] = await Promise.all([
          supabase
            .from('food_listings')
            .select(
              '*, business:businesses(*), category:food_categories(*), images:food_images(*), flash_deal:flash_deals(*)',
            )
            .eq('business_id', typedBiz.id)
            .eq('status', 'active')
            .gt('quantity_available', 0)
            .gt('expiry_date', new Date().toISOString())
            .order('created_at', { ascending: false }),
          supabase
            .from('public_reviews_view')
            .select('*')
            .eq('business_id', typedBiz.id)
            .order('created_at', { ascending: false }),
        ]);

        if (active && flData) setListings(flData as unknown as FoodListing[]);
        if (active && revData) setReviews(revData as Review[]);

        if (user?.id) {
          const { data: fav } = await supabase
            .from('favorites')
            .select('id')
            .eq('customer_id', user.id)
            .eq('business_id', typedBiz.id)
            .eq('favorite_type', 'business')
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
  }, [slug, user?.id]);

  const toggleFavoriteBusiness = async () => {
    if (!user || !business) {
      toast.error('Please login to save favorite businesses.');
      return;
    }
    if (isFavorite) {
      await supabase
        .from('favorites')
        .delete()
        .eq('customer_id', user.id)
        .eq('business_id', business.id)
        .eq('favorite_type', 'business');
      setIsFavorite(false);
      toast.info('Removed from favorite businesses.');
    } else {
      await supabase.from('favorites').insert({
        customer_id: user.id,
        business_id: business.id,
        favorite_type: 'business',
      });
      setIsFavorite(true);
      toast.success('Business saved to favorites!');
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="h-80 animate-pulse rounded-3xl bg-white" />
      </div>
    );
  }

  if (!business) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <EmptyState
          icon={Store}
          title="Business profile unavailable"
          description="This business may still be awaiting administrator approval or is currently inactive."
          actionLabel="Explore Food"
          actionTo="/explore"
        />
      </div>
    );
  }

  return (
    <PageTransition>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Cover + Header Card */}
        <div className="overflow-hidden rounded-3xl border border-brand-border bg-white shadow-card">
          <div className="h-56 w-full bg-gradient-to-r from-brand-primary to-brand-secondary">
            {business.cover_url ? (
              <img
                src={business.cover_url}
                alt={`${business.name} cover`}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-sm font-semibold text-white/75">
                {business.name}
              </div>
            )}
          </div>

          <div className="p-6 sm:p-8">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex items-end gap-4">
                {business.logo_url ? (
                  <img
                    src={business.logo_url}
                    alt={`${business.name} logo`}
                    className="-mt-14 h-24 w-24 rounded-2xl border-4 border-white bg-white object-cover shadow-md"
                  />
                ) : (
                  <div className="-mt-14 flex h-24 w-24 items-center justify-center rounded-2xl border-4 border-white bg-brand-light text-3xl font-extrabold text-brand-primary shadow-md">
                    {business.name.charAt(0).toUpperCase()}
                  </div>
                )}
                <div>
                  <span className="rounded-full bg-brand-light px-3 py-0.5 text-xs font-bold text-brand-primary">
                    {business.category}
                  </span>
                  <h1 className="mt-1 text-2xl font-extrabold text-brand-dark sm:text-3xl">
                    {business.name}
                  </h1>
                  <div className="mt-1 flex items-center gap-2 text-sm text-brand-muted">
                    <span className="inline-flex items-center gap-1 font-bold text-amber-600">
                      <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                      {Number(business.average_rating).toFixed(1)}
                    </span>
                    <span>({business.total_reviews} reviews)</span>
                    <span>•</span>
                    <span>{business.city}</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={toggleFavoriteBusiness}
                className="inline-flex items-center gap-2 self-start rounded-xl border border-brand-border px-4 py-2.5 text-sm font-bold text-brand-dark hover:bg-brand-cream"
              >
                <Heart
                  className={`h-4 w-4 ${isFavorite ? 'fill-rose-500 text-rose-500' : ''}`}
                />
                {isFavorite ? 'Following Business' : 'Save Business'}
              </button>
            </div>

            {business.description && (
              <p className="mt-5 max-w-3xl text-sm leading-relaxed text-brand-dark/90">
                {business.description}
              </p>
            )}

            <div className="mt-6 grid gap-4 border-t border-brand-border pt-6 text-sm sm:grid-cols-3">
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 text-brand-primary shrink-0" />
                <div>
                  <p className="text-xs font-bold text-brand-muted">Address</p>
                  <p className="font-medium text-brand-dark">
                    {business.address}
                    {business.area ? `, ${business.area}` : ''}, {business.city}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 text-brand-primary shrink-0" />
                <div>
                  <p className="text-xs font-bold text-brand-muted">Contact</p>
                  <p className="font-medium text-brand-dark">{business.phone}</p>
                  <p className="flex items-center gap-1 text-xs text-brand-muted">
                    <Mail className="h-3 w-3" /> {business.email}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 text-brand-primary shrink-0" />
                <div>
                  <p className="text-xs font-bold text-brand-muted">Opening Hours</p>
                  <p className="font-medium text-brand-dark">
                    {business.opening_hours?.default || 'See active listing pickup times'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Available Food Listings */}
        <section className="mt-10">
          <h2 className="text-2xl font-extrabold text-brand-dark">Available Food Listings</h2>
          <div className="mt-5">
            {listings.length === 0 ? (
              <EmptyState
                title="No active surplus listings right now"
                description="Save this business to check back when they publish fresh surplus deals."
              />
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {listings.map((item) => (
                  <FoodCard key={item.id} listing={item} />
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Map & Customer Reviews */}
        <div className="mt-12 grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 className="mb-4 text-xl font-extrabold text-brand-dark">Location Map</h2>
            <FoodMap businesses={[business]} heightClass="h-72" zoom={13} />
          </div>
          <div className="lg:col-span-7">
            <h2 className="mb-4 text-xl font-extrabold text-brand-dark">Customer Reviews</h2>
            {reviews.length === 0 ? (
              <EmptyState
                title="No reviews available."
                description="Verified customers can leave a review after picking up an order from this business."
              />
            ) : (
              <div className="space-y-4">
                {reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-2xl border border-brand-border bg-white p-5 shadow-card"
                  >
                    <div className="flex items-center gap-1 text-amber-500">
                      {Array.from({ length: rev.rating }).map((_, idx) => (
                        <Star key={idx} className="h-4 w-4 fill-current" />
                      ))}
                    </div>
                    <p className="mt-2 text-sm text-brand-dark">"{rev.comment}"</p>
                    <p className="mt-2 text-xs font-semibold text-brand-muted">
                      — {rev.customer_name}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
