import { useCallback, useEffect, useState } from 'react';
import { Ban, Trash2, Utensils } from 'lucide-react';
import { toast } from 'sonner';
import { formatPKR, formatPKTDateTime } from '@/lib/constants';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { EmptyState } from '@/components/common/EmptyState';
import { PageTransition } from '@/components/common/MotionPrimitives';
import type { FoodListing } from '@/types/database';

export function AdminListingsPage() {
  const [listings, setListings] = useState<FoodListing[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    const { data } = await supabase
      .from('food_listings')
      .select('*, business:businesses(name, city), category:food_categories(name)')
      .order('created_at', { ascending: false });
    setListings((data as unknown as FoodListing[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const setStatus = async (id: string, status: FoodListing['status']) => {
    const { error } = await supabase.from('food_listings').update({ status }).eq('id', id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`Listing marked ${status}.`);
    await load();
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-dark">Food Listing Moderation</h1>
          <p className="text-sm text-brand-muted">
            Inspect all marketplace listings, deactivate unsafe items, or remove policy violations.
          </p>
        </div>

        {loading ? (
          <div className="h-44 animate-pulse rounded-2xl bg-white" />
        ) : listings.length === 0 ? (
          <EmptyState
            icon={Utensils}
            title="No food listings on the platform yet"
            description="Seller listings will appear here for oversight."
          />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-brand-border bg-white shadow-card">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-brand-border bg-brand-cream/70 text-xs uppercase text-brand-muted">
                <tr>
                  <th className="px-5 py-3.5">Listing</th>
                  <th className="px-4 py-3.5">Business</th>
                  <th className="px-4 py-3.5">Price</th>
                  <th className="px-4 py-3.5">Qty</th>
                  <th className="px-4 py-3.5">Expiry</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {listings.map((item) => (
                  <tr key={item.id}>
                    <td className="px-5 py-3.5 font-bold text-brand-dark">{item.title}</td>
                    <td className="px-4 py-3.5 text-xs text-brand-muted">
                      {item.business?.name} ({item.business?.city})
                    </td>
                    <td className="px-4 py-3.5 font-bold text-brand-primary">
                      {formatPKR(item.discounted_price_pkr)}
                    </td>
                    <td className="px-4 py-3.5">{item.quantity_available}</td>
                    <td className="px-4 py-3.5 text-xs text-brand-muted">
                      {formatPKTDateTime(item.expiry_date)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="rounded-full bg-brand-light px-2.5 py-0.5 text-xs font-bold capitalize text-brand-primary">
                        {item.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => setStatus(item.id, 'paused')}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-200 px-2.5 py-1 text-xs font-bold text-amber-700 hover:bg-amber-50"
                      >
                        <Ban className="h-3.5 w-3.5" /> Deactivate
                      </button>
                      <button
                        type="button"
                        onClick={() => setStatus(item.id, 'removed')}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-bold text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
