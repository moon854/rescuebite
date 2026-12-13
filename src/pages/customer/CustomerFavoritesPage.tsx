import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Store, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { EmptyState } from '@/components/common/EmptyState';
import { FoodCard } from '@/components/common/FoodCard';
import { PageTransition } from '@/components/common/MotionPrimitives';
import type { FavoriteRecord } from '@/types/database';

export function CustomerFavoritesPage() {
  const { user } = useAuth();
  const [favorites, setFavorites] = useState<FavoriteRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const loadFavorites = async () => {
    if (!user?.id || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    const { data } = await supabase
      .from('favorites')
      .select(
        `
        *,
        listing:food_listings(*, business:businesses(*), category:food_categories(*), images:food_images(*)),
        business:businesses(*)
      `,
      )
      .eq('customer_id', user.id)
      .order('created_at', { ascending: false });

    setFavorites((data as unknown as FavoriteRecord[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    loadFavorites();
  }, [user?.id]);

  const removeFavorite = async (id: string) => {
    await supabase.from('favorites').delete().eq('id', id);
    setFavorites((prev) => prev.filter((f) => f.id !== id));
    toast.info('Removed from favorites.');
  };

  const foodFavs = favorites.filter((f) => f.favorite_type === 'listing' && f.listing);
  const bizFavs = favorites.filter((f) => f.favorite_type === 'business' && f.business);

  return (
    <PageTransition>
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-dark">Saved Favorites</h1>
          <p className="text-sm text-brand-muted">
            Your saved food items and favorite local partner businesses.
          </p>
        </div>

        {loading ? (
          <div className="h-40 animate-pulse rounded-2xl bg-white" />
        ) : (
          <>
            <section className="space-y-4">
              <h2 className="text-lg font-extrabold text-brand-dark">Favorite Food Listings</h2>
              {foodFavs.length === 0 ? (
                <EmptyState
                  icon={Heart}
                  title="No favorite food listings yet."
                  description="Tap the heart icon on any food listing to save it here."
                  actionLabel="Explore Food"
                  actionTo="/explore"
                />
              ) : (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {foodFavs.map((f) => (
                    <FoodCard
                      key={f.id}
                      listing={f.listing!}
                      isFavorite
                      onToggleFavorite={() => removeFavorite(f.id)}
                    />
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-4">
              <h2 className="text-lg font-extrabold text-brand-dark">Favorite Businesses</h2>
              {bizFavs.length === 0 ? (
                <EmptyState
                  icon={Store}
                  title="No favorite businesses yet."
                  description="Follow your favorite bakeries and restaurants from their profile pages."
                />
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {bizFavs.map((f) => (
                    <div
                      key={f.id}
                      className="flex items-center justify-between rounded-2xl border border-brand-border bg-white p-4 shadow-card"
                    >
                      <Link
                        to={`/businesses/${f.business!.slug}`}
                        className="flex items-center gap-3 min-w-0"
                      >
                        {f.business!.logo_url ? (
                          <img
                            src={f.business!.logo_url}
                            alt={f.business!.name}
                            className="h-12 w-12 rounded-xl object-cover"
                          />
                        ) : (
                          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-light font-bold text-brand-primary">
                            {f.business!.name.charAt(0)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate font-bold text-brand-dark">
                            {f.business!.name}
                          </p>
                          <p className="text-xs text-brand-muted">{f.business!.city}</p>
                        </div>
                      </Link>
                      <button
                        type="button"
                        onClick={() => removeFavorite(f.id)}
                        className="rounded-lg p-2 text-rose-500 hover:bg-rose-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </PageTransition>
  );
}
