import { useEffect, useState } from 'react';
import { Package } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { EmptyState } from '@/components/common/EmptyState';
import { PageTransition } from '@/components/common/MotionPrimitives';
import type { FoodListing } from '@/types/database';

export function SellerInventoryPage() {
  const { business } = useAuth();
  const [items, setItems] = useState<FoodListing[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!business?.id || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    const { data } = await supabase
      .from('food_listings')
      .select('*')
      .eq('business_id', business.id)
      .order('quantity_available', { ascending: true });
    setItems((data as FoodListing[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [business?.id]);

  const setQty = async (listing: FoodListing, nextQty: number) => {
    const safeQty = Math.max(0, nextQty);
    const { error } = await supabase
      .from('food_listings')
      .update({
        quantity_available: safeQty,
        quantity_total: Math.max(listing.quantity_total, safeQty),
        status:
          safeQty === 0
            ? 'sold_out'
            : listing.status === 'sold_out' && new Date(listing.expiry_date) > new Date()
              ? 'active'
              : listing.status,
      })
      .eq('id', listing.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success('Inventory updated.');
    await load();
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-dark">Real-Time Inventory</h1>
          <p className="text-sm text-brand-muted">
            Monitor available quantities and prevent overselling.
          </p>
        </div>

        {loading ? (
          <div className="h-40 animate-pulse rounded-2xl bg-white" />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No inventory items yet"
            description="Create a food listing to start tracking stock."
            actionLabel="Add New Food"
            actionTo="/seller/add-food"
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-brand-border bg-white p-5 shadow-card"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-bold text-brand-dark">{item.title}</h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      item.quantity_available <= 0
                        ? 'bg-rose-100 text-rose-700'
                        : item.quantity_available <= 3
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-brand-light text-brand-primary'
                    }`}
                  >
                    {item.quantity_available} / {item.quantity_total}
                  </span>
                </div>
                <p className="mt-1 text-xs capitalize text-brand-muted">
                  Status: {item.status.replace('_', ' ')}
                </p>
                <div className="mt-4 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQty(item, item.quantity_available - 1)}
                    className="rounded-lg border border-brand-border px-3 py-1 text-sm font-bold"
                  >
                    -1
                  </button>
                  <button
                    type="button"
                    onClick={() => setQty(item, item.quantity_available + 1)}
                    className="rounded-lg border border-brand-border px-3 py-1 text-sm font-bold"
                  >
                    +1
                  </button>
                  <button
                    type="button"
                    onClick={() => setQty(item, item.quantity_available + 5)}
                    className="rounded-lg bg-brand-light px-3 py-1 text-xs font-bold text-brand-primary"
                  >
                    +5 Restock
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </PageTransition>
  );
}
