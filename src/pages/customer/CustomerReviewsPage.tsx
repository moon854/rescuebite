import { useEffect, useState } from 'react';
import { MessageSquare, Star } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { formatPKTDate } from '@/lib/constants';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { EmptyState } from '@/components/common/EmptyState';
import { PageTransition } from '@/components/common/MotionPrimitives';

interface CustomerReviewItem {
  id: string;
  rating: number;
  comment: string;
  created_at: string;
  business?: { name: string } | null;
}

export function CustomerReviewsPage() {
  const { user } = useAuth();
  const [reviews, setReviews] = useState<CustomerReviewItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.id || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const { data } = await supabase
          .from('reviews')
          .select('id, rating, comment, created_at, business:businesses(name)')
          .eq('customer_id', user.id)
          .order('created_at', { ascending: false });
        setReviews((data as unknown as CustomerReviewItem[]) ?? []);
      } finally {
        setLoading(false);
      }
    })();
  }, [user?.id]);

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-dark">My Reviews</h1>
          <p className="text-sm text-brand-muted">
            Reviews you have submitted for completed rescue orders.
          </p>
        </div>

        {loading ? (
          <div className="h-36 animate-pulse rounded-2xl bg-white" />
        ) : reviews.length === 0 ? (
          <EmptyState
            icon={MessageSquare}
            title="No reviews available."
            description="After picking up a completed order, you can rate and review the business from My Orders."
            actionLabel="Go to My Orders"
            actionTo="/customer/orders"
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {reviews.map((rev) => (
              <div
                key={rev.id}
                className="rounded-2xl border border-brand-border bg-white p-5 shadow-card"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-brand-dark">{rev.business?.name}</span>
                  <span className="text-xs text-brand-muted">{formatPKTDate(rev.created_at)}</span>
                </div>
                <div className="mt-2 flex items-center gap-1 text-amber-500">
                  {Array.from({ length: rev.rating }).map((_, i) => (
                    <Star key={i} className="h-4 w-4 fill-current" />
                  ))}
                </div>
                <p className="mt-2 text-sm text-brand-dark/90">"{rev.comment}"</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </PageTransition>
  );
}
