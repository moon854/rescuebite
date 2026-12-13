import { useEffect, useState } from 'react';
import { MessageSquare, Star } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { formatPKTDate } from '@/lib/constants';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { EmptyState } from '@/components/common/EmptyState';
import { PageTransition } from '@/components/common/MotionPrimitives';
import type { Review } from '@/types/database';

export function SellerReviewsPage() {
  const { business } = useAuth();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!business?.id || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const { data } = await supabase
          .from('public_reviews_view')
          .select('*')
          .eq('business_id', business.id)
          .order('created_at', { ascending: false });
        setReviews((data as Review[]) ?? []);
      } finally {
        setLoading(false);
      }
    })();
  }, [business?.id]);

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-dark">Customer Reviews</h1>
          <p className="text-sm text-brand-muted">
            Genuine reviews from verified customers who picked up orders from your business.
          </p>
        </div>

        {loading ? (
          <div className="h-36 animate-pulse rounded-2xl bg-white" />
        ) : reviews.length === 0 ? (
          <EmptyState
            icon={MessageSquare}
            title="No reviews available."
            description="Reviews appear here once customers complete pickups and leave feedback."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {reviews.map((rev) => (
              <div
                key={rev.id}
                className="rounded-2xl border border-brand-border bg-white p-5 shadow-card"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-brand-dark">{rev.customer_name}</span>
                  <span className="text-xs text-brand-muted">{formatPKTDate(rev.created_at)}</span>
                </div>
                <div className="mt-2 flex items-center gap-1 text-amber-500">
                  {Array.from({ length: rev.rating }).map((_, i) => (
                    <Star key={i} className="h-4 w-4 fill-current" />
                  ))}
                </div>
                <p className="mt-2 text-sm text-brand-dark">"{rev.comment}"</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </PageTransition>
  );
}

export function SellerSettingsPage() {
  const { business, refreshProfile } = useAuth();
  const [isActive, setIsActive] = useState(business?.is_active ?? true);
  const [saving, setSaving] = useState(false);

  const toggleActive = async () => {
    if (!business?.id) return;
    setSaving(true);
    const next = !isActive;
    const { error } = await supabase
      .from('businesses')
      .update({ is_active: next })
      .eq('id', business.id);
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setIsActive(next);
    await refreshProfile();
    toast.success(next ? 'Storefront is now active.' : 'Storefront paused.');
  };

  return (
    <PageTransition>
      <div className="max-w-2xl space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-dark">Seller Settings</h1>
          <p className="text-sm text-brand-muted">Control storefront availability and status.</p>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-brand-border bg-white p-6 shadow-card">
          <div>
            <h2 className="font-bold text-brand-dark">Storefront Active Status</h2>
            <p className="text-xs text-brand-muted">
              Temporarily pause public visibility of your business and listings when closed.
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={toggleActive}
            className={`rounded-xl px-5 py-2.5 text-xs font-bold text-white ${
              isActive ? 'bg-brand-primary' : 'bg-amber-600'
            }`}
          >
            {isActive ? 'Active (Click to Pause)' : 'Paused (Click to Activate)'}
          </button>
        </div>
      </div>
    </PageTransition>
  );
}
