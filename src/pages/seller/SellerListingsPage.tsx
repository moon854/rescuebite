import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit3, ImageOff, Pause, Play, PlusCircle, Trash2, Utensils } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { getListingPrimaryImage } from '@/lib/api';
import { formatPKR, formatPKTDateTime } from '@/lib/constants';
import { removeFileFromStorage } from '@/lib/storage';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { PageTransition } from '@/components/common/MotionPrimitives';
import type { FoodListing } from '@/types/database';

export function SellerListingsPage() {
  const { business } = useAuth();
  const [listings, setListings] = useState<FoodListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<FoodListing | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadListings = useCallback(async () => {
    if (!business?.id || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    try {
      await supabase.rpc('deactivate_expired_listings');
    } catch {
      // Ignore if offline or unconfigured
    }

    const { data } = await supabase
      .from('food_listings')
      .select('*, images:food_images(*), category:food_categories(*)')
      .eq('business_id', business.id)
      .order('created_at', { ascending: false });

    setListings((data as unknown as FoodListing[]) ?? []);
    setLoading(false);
  }, [business?.id]);

  useEffect(() => {
    loadListings();
  }, [loadListings]);

  const updateStatus = async (listing: FoodListing, nextStatus: FoodListing['status']) => {
    if (nextStatus === 'active' && new Date(listing.expiry_date) <= new Date()) {
      toast.error('Cannot activate an expired listing. Please edit its expiry date first.');
      return;
    }
    const { error } = await supabase
      .from('food_listings')
      .update({ status: nextStatus })
      .eq('id', listing.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`Listing marked as ${nextStatus.replace('_', ' ')}.`);
    await loadListings();
  };

  const updateQuantity = async (listing: FoodListing, delta: number) => {
    const nextQty = Math.max(0, listing.quantity_available + delta);
    const nextTotal = Math.max(listing.quantity_total, nextQty);
    const nextStatus =
      nextQty === 0
        ? 'sold_out'
        : listing.status === 'sold_out' && new Date(listing.expiry_date) > new Date()
          ? 'active'
          : listing.status;

    const { error } = await supabase
      .from('food_listings')
      .update({
        quantity_available: nextQty,
        quantity_total: nextTotal,
        status: nextStatus,
      })
      .eq('id', listing.id);

    if (error) {
      toast.error(error.message);
      return;
    }
    await loadListings();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      for (const img of deleteTarget.images ?? []) {
        await removeFileFromStorage('food-images', img.storage_path).catch(() => undefined);
      }
      const { error } = await supabase.from('food_listings').delete().eq('id', deleteTarget.id);
      if (error) throw error;
      toast.success('Listing deleted.');
      setDeleteTarget(null);
      await loadListings();
    } catch (err) {
      toast.error((err as Error).message || 'Cannot delete listing (may have existing orders).');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-brand-dark">My Food Listings</h1>
            <p className="text-sm text-brand-muted">
              Manage active surplus items, drafts, inventory quantities, and expiry dates.
            </p>
          </div>
          <Link
            to="/seller/add-food"
            className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-secondary"
          >
            <PlusCircle className="h-4 w-4" /> Add New Food
          </Link>
        </div>

        {loading ? (
          <div className="h-48 animate-pulse rounded-2xl bg-white" />
        ) : listings.length === 0 ? (
          <EmptyState
            icon={Utensils}
            title="No food listings created yet"
            description="Upload real photos of your surplus food, set discounted PKR prices, and start rescuing food."
            actionLabel="Add New Food"
            actionTo="/seller/add-food"
          />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-brand-border bg-white shadow-card">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b border-brand-border bg-brand-cream/70 text-xs uppercase text-brand-muted">
                <tr>
                  <th className="px-5 py-3.5">Food</th>
                  <th className="px-4 py-3.5">Prices (PKR)</th>
                  <th className="px-4 py-3.5">Quantity</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Expiry (PKT)</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {listings.map((item) => {
                  const img = getListingPrimaryImage(item);
                  return (
                    <tr key={item.id} className="hover:bg-brand-cream/30">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="h-12 w-14 shrink-0 overflow-hidden rounded-xl bg-brand-cream">
                            {img ? (
                              <img
                                src={img}
                                alt={item.title}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-brand-muted">
                                <ImageOff className="h-4 w-4" />
                              </div>
                            )}
                          </div>
                          <div>
                            <p className="font-bold text-brand-dark">{item.title}</p>
                            <p className="text-xs text-brand-muted">
                              {item.category?.name} •{' '}
                              {item.listing_type === 'surprise_box' ? 'Surprise Box' : 'Standard'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <span className="block text-xs text-brand-muted line-through">
                          {formatPKR(item.original_price_pkr)}
                        </span>
                        <span className="font-extrabold text-brand-primary">
                          {formatPKR(item.discounted_price_pkr)} (-{item.discount_percent}%)
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <div className="inline-flex items-center gap-2 rounded-lg border border-brand-border px-2 py-1">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item, -1)}
                            className="px-1 font-bold hover:text-brand-primary"
                          >
                            -
                          </button>
                          <span className="font-bold">{item.quantity_available}</span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item, 1)}
                            className="px-1 font-bold hover:text-brand-primary"
                          >
                            +
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-bold capitalize ${
                            item.status === 'active'
                              ? 'bg-brand-light text-brand-primary'
                              : item.status === 'expired' || item.status === 'sold_out'
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {item.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-xs text-brand-muted">
                        {formatPKTDateTime(item.expiry_date)}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            to={`/seller/listings/${item.id}/edit`}
                            title="Edit"
                            className="rounded-lg border border-brand-border p-1.5 text-brand-dark hover:bg-brand-cream"
                          >
                            <Edit3 className="h-4 w-4" />
                          </Link>
                          {item.status === 'active' ? (
                            <button
                              type="button"
                              title="Pause listing"
                              onClick={() => updateStatus(item, 'paused')}
                              className="rounded-lg border border-brand-border p-1.5 text-amber-600 hover:bg-amber-50"
                            >
                              <Pause className="h-4 w-4" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              title="Resume / Activate"
                              onClick={() => updateStatus(item, 'active')}
                              className="rounded-lg border border-brand-border p-1.5 text-brand-primary hover:bg-brand-light"
                            >
                              <Play className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => updateStatus(item, 'sold_out')}
                            className="rounded-lg border border-brand-border px-2 py-1 text-[11px] font-bold text-brand-muted hover:bg-brand-cream"
                          >
                            Sold Out
                          </button>
                          <button
                            type="button"
                            title="Delete"
                            onClick={() => setDeleteTarget(item)}
                            className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Food Listing?"
        description={`Delete "${deleteTarget?.title}" and its uploaded photographs?`}
        confirmLabel="Delete"
        variant="danger"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </PageTransition>
  );
}
