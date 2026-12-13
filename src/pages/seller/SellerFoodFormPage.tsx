import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { z } from 'zod';
import { useAuth } from '@/contexts/AuthContext';
import { fetchCategories } from '@/lib/api';
import { calculateDiscountPercent, COMMON_ALLERGENS } from '@/lib/constants';
import { supabase } from '@/lib/supabase';
import { foodListingSchema } from '@/lib/validation';
import { ImageUploader, type UploadedImageItem } from '@/components/common/ImageUploader';
import { PageTransition } from '@/components/common/MotionPrimitives';
import type { FoodCategory, FoodListing } from '@/types/database';

type FoodFormValues = z.infer<typeof foodListingSchema>;

function toLocalDateTimeInput(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 16);
}

export function SellerFoodFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const { user, business } = useAuth();

  const [categories, setCategories] = useState<FoodCategory[]>([]);
  const [images, setImages] = useState<UploadedImageItem[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const defaultPrep = toLocalDateTimeInput(new Date().toISOString());
  const defaultPickupStart = toLocalDateTimeInput(
    new Date(Date.now() + 1 * 3600 * 1000).toISOString(),
  );
  const defaultPickupEnd = toLocalDateTimeInput(
    new Date(Date.now() + 5 * 3600 * 1000).toISOString(),
  );
  const defaultExpiry = toLocalDateTimeInput(
    new Date(Date.now() + 8 * 3600 * 1000).toISOString(),
  );

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<FoodFormValues>({
    resolver: zodResolver(foodListingSchema),
    defaultValues: {
      listing_type: 'standard',
      allergens: [],
      status: 'active',
      preparation_date: defaultPrep,
      pickup_start_time: defaultPickupStart,
      pickup_end_time: defaultPickupEnd,
      expiry_date: defaultExpiry,
      quantity_total: 5,
    },
  });

  useEffect(() => {
    fetchCategories().then((cats) => {
      setCategories(cats);
      if (!isEditing && cats[0]) {
        setValue('category_id', cats[0].id);
      }
    });
  }, [isEditing, setValue]);

  useEffect(() => {
    if (!id) return;
    supabase
      .from('food_listings')
      .select('*, images:food_images(*), flash_deal:flash_deals(*), food_box:food_boxes(*)')
      .eq('id', id)
      .maybeSingle()
      .then(({ data }) => {
        if (!data) return;
        const item = data as unknown as FoodListing;
        const deal = Array.isArray(item.flash_deal) ? item.flash_deal[0] : item.flash_deal;
        const box = Array.isArray(item.food_box) ? item.food_box[0] : item.food_box;
        reset({
          title: item.title,
          category_id: item.category_id,
          listing_type: item.listing_type,
          description: item.description,
          original_price_pkr: item.original_price_pkr,
          discounted_price_pkr: item.discounted_price_pkr,
          quantity_total: item.quantity_total,
          ingredients: item.ingredients,
          allergens: item.allergens ?? [],
          storage_instructions: item.storage_instructions,
          preparation_date: toLocalDateTimeInput(item.preparation_date),
          expiry_date: toLocalDateTimeInput(item.expiry_date),
          pickup_start_time: toLocalDateTimeInput(item.pickup_start_time),
          pickup_end_time: toLocalDateTimeInput(item.pickup_end_time),
          pickup_instructions: item.pickup_instructions ?? '',
          status: item.status === 'draft' ? 'draft' : 'active',
          box_name: box?.box_name ?? '',
          contents_note: box?.contents_note ?? '',
          enable_flash_deal: Boolean(deal?.is_active),
          flash_deal_title: deal?.deal_title ?? '',
          flash_price_pkr: deal?.flash_price_pkr ?? undefined,
          flash_ends_at: deal?.ends_at ? toLocalDateTimeInput(deal.ends_at) : undefined,
        });

        setImages(
          [...(item.images ?? [])]
            .sort((a, b) => a.display_order - b.display_order)
            .map((img) => ({
              id: img.id,
              storage_path: img.storage_path,
              public_url: img.public_url,
              file_size: img.file_size,
              mime_type: img.mime_type,
              is_primary: img.is_primary,
            })),
        );
      });
  }, [id, reset]);

  const origPrice = Number(watch('original_price_pkr') || 0);
  const discPrice = Number(watch('discounted_price_pkr') || 0);
  const discountPct = calculateDiscountPercent(origPrice, discPrice);
  const listingType = watch('listing_type');
  const selectedAllergens = watch('allergens') ?? [];
  const enableFlash = watch('enable_flash_deal');

  const toggleAllergen = (allergen: string) => {
    const next = selectedAllergens.includes(allergen)
      ? selectedAllergens.filter((a) => a !== allergen)
      : [...selectedAllergens, allergen];
    setValue('allergens', next);
  };

  const onSubmit = async (values: FoodFormValues) => {
    if (!user?.id || !business?.id) {
      toast.error('Business profile is required before creating listings.');
      return;
    }

    if (values.status === 'active' && images.length === 0) {
      toast.error('Please upload at least one actual photograph of the food before publishing.');
      return;
    }

    setSubmitting(true);
    try {
      const slugBase = values.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      const slug = `${slugBase}-${Date.now().toString(36)}`;

      const payload = {
        business_id: business.id,
        category_id: values.category_id,
        title: values.title,
        slug,
        description: values.description,
        listing_type: values.listing_type,
        original_price_pkr: values.original_price_pkr,
        discounted_price_pkr: values.discounted_price_pkr,
        quantity_total: values.quantity_total,
        quantity_available: values.quantity_total,
        ingredients: values.ingredients,
        allergens: values.allergens,
        storage_instructions: values.storage_instructions,
        preparation_date: new Date(values.preparation_date).toISOString(),
        expiry_date: new Date(values.expiry_date).toISOString(),
        pickup_start_time: new Date(values.pickup_start_time).toISOString(),
        pickup_end_time: new Date(values.pickup_end_time).toISOString(),
        pickup_instructions: values.pickup_instructions || null,
        status: values.status,
      };

      let listingId = id;
      if (isEditing && id) {
        const { error } = await supabase.from('food_listings').update(payload).eq('id', id);
        if (error) throw error;
      } else {
        const { data, error } = await supabase
          .from('food_listings')
          .insert(payload)
          .select('id')
          .single();
        if (error) throw error;
        listingId = data.id;
      }

      if (!listingId) throw new Error('Listing ID missing.');

      // Sync food_images cleanly
      await supabase.from('food_images').delete().eq('listing_id', listingId);
      if (images.length > 0) {
        const { error: imgErr } = await supabase.from('food_images').insert(
          images.map((img, idx) => ({
            listing_id: listingId,
            storage_path: img.storage_path,
            public_url: img.public_url,
            is_primary: idx === 0,
            display_order: idx,
            file_size: img.file_size,
            mime_type: img.mime_type,
            uploaded_by: user.id,
          })),
        );
        if (imgErr) throw imgErr;
      }

      // Surprise Food Box metadata
      if (values.listing_type === 'surprise_box') {
        await supabase.from('food_boxes').upsert(
          {
            listing_id: listingId,
            business_id: business.id,
            box_name: values.box_name || values.title,
            contents_note:
              values.contents_note ||
              'Exact contents vary daily depending on fresh surplus availability.',
            estimated_value_pkr: values.original_price_pkr,
          },
          { onConflict: 'listing_id' },
        );
      }

      // Flash Deal metadata
      if (enableFlash && values.flash_price_pkr && values.flash_ends_at) {
        const flashPct = calculateDiscountPercent(
          values.original_price_pkr,
          values.flash_price_pkr,
        );
        await supabase.from('flash_deals').insert({
          listing_id: listingId,
          business_id: business.id,
          deal_title: values.flash_deal_title || `${values.title} Flash Deal`,
          flash_price_pkr: values.flash_price_pkr,
          discount_percent: Math.max(1, flashPct),
          ends_at: new Date(values.flash_ends_at).toISOString(),
          is_active: true,
        });
      }

      toast.success(isEditing ? 'Food listing updated!' : 'Food listing saved!');
      navigate('/seller/listings');
    } catch (err) {
      toast.error((err as Error).message || 'Could not save listing.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageTransition>
      <div className="max-w-4xl space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-brand-dark">
            {isEditing ? 'Edit Food Listing' : 'Add New Surplus Food'}
          </h1>
          <p className="text-sm text-brand-muted">
            Upload real food photographs and provide complete food safety details before publishing.
          </p>
        </div>

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="space-y-6 rounded-2xl border border-brand-border bg-white p-6 shadow-card sm:p-8"
        >
          {/* Real Image Uploader */}
          {user && (
            <ImageUploader
              bucket="food-images"
              userId={user.id}
              folder="listings"
              multiple
              maxFiles={6}
              label="Food Photographs (Manually Uploaded)"
              value={images}
              onChange={setImages}
            />
          )}

          {/* Basic Info */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-sm font-semibold text-brand-dark">Food Name</label>
              <input
                {...register('title')}
                placeholder="e.g. Fresh Assorted Croissant Box"
                className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm"
              />
              {errors.title && (
                <p className="mt-1 text-xs text-rose-600">{errors.title.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold text-brand-dark">Category</label>
              <select
                {...register('category_id')}
                className="mt-1 w-full rounded-xl border border-brand-border bg-white px-3.5 py-2.5 text-sm"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-brand-dark">Listing Type</label>
              <select
                {...register('listing_type')}
                className="mt-1 w-full rounded-xl border border-brand-border bg-white px-3.5 py-2.5 text-sm"
              >
                <option value="standard">Standard Surplus Item</option>
                <option value="surprise_box">Surprise Food Box</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-semibold text-brand-dark">Description</label>
              <textarea
                {...register('description')}
                rows={3}
                placeholder="Describe portion size, freshness, and what customers will receive..."
                className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm"
              />
              {errors.description && (
                <p className="mt-1 text-xs text-rose-600">{errors.description.message}</p>
              )}
            </div>
          </div>

          {listingType === 'surprise_box' && (
            <div className="space-y-3 rounded-2xl border border-brand-secondary/30 bg-brand-light/40 p-4">
              <p className="text-sm font-bold text-brand-primary">Surprise Food Box Details</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  {...register('box_name')}
                  placeholder="Box Name (optional)"
                  className="rounded-xl border border-brand-border bg-white px-3.5 py-2 text-sm"
                />
                <input
                  {...register('contents_note')}
                  placeholder="Exact contents may vary daily..."
                  className="rounded-xl border border-brand-border bg-white px-3.5 py-2 text-sm"
                />
              </div>
            </div>
          )}

          {/* Pricing & Quantity */}
          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <label className="block text-sm font-semibold text-brand-dark">
                Original Price (PKR)
              </label>
              <input
                type="number"
                step="1"
                {...register('original_price_pkr')}
                className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm"
              />
              {errors.original_price_pkr && (
                <p className="mt-1 text-xs text-rose-600">{errors.original_price_pkr.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold text-brand-dark">
                Discounted Price (PKR)
              </label>
              <input
                type="number"
                step="1"
                {...register('discounted_price_pkr')}
                className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm"
              />
              {errors.discounted_price_pkr && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.discounted_price_pkr.message}
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold text-brand-dark">Auto Discount</label>
              <div className="mt-1 rounded-xl border border-brand-border bg-brand-light px-3.5 py-2.5 text-sm font-extrabold text-brand-primary">
                {discountPct}% OFF
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-brand-dark">Quantity</label>
              <input
                type="number"
                min="1"
                {...register('quantity_total')}
                className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm"
              />
              {errors.quantity_total && (
                <p className="mt-1 text-xs text-rose-600">{errors.quantity_total.message}</p>
              )}
            </div>
          </div>

          {/* Food Safety */}
          <div className="space-y-4 border-t border-brand-border pt-5">
            <h2 className="text-base font-extrabold text-brand-dark">
              Required Food Safety Information
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-semibold text-brand-dark">Ingredients</label>
                <textarea
                  {...register('ingredients')}
                  rows={2}
                  placeholder="Wheat flour, butter, sugar, milk..."
                  className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2 text-sm"
                />
                {errors.ingredients && (
                  <p className="mt-1 text-xs text-rose-600">{errors.ingredients.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-semibold text-brand-dark">
                  Storage Instructions
                </label>
                <textarea
                  {...register('storage_instructions')}
                  rows={2}
                  placeholder="Keep refrigerated below 4°C and consume within 24 hours."
                  className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2 text-sm"
                />
                {errors.storage_instructions && (
                  <p className="mt-1 text-xs text-rose-600">
                    {errors.storage_instructions.message}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-brand-dark">
                Allergen Information
              </label>
              <div className="mt-2 flex flex-wrap gap-2">
                {COMMON_ALLERGENS.map((allergen) => {
                  const active = selectedAllergens.includes(allergen);
                  return (
                    <button
                      key={allergen}
                      type="button"
                      onClick={() => toggleAllergen(allergen)}
                      className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                        active
                          ? 'border-amber-400 bg-amber-100 text-amber-900'
                          : 'border-brand-border bg-brand-cream text-brand-muted'
                      }`}
                    >
                      {allergen}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block text-xs font-bold text-brand-dark">
                  Preparation Date
                </label>
                <input
                  type="datetime-local"
                  {...register('preparation_date')}
                  className="mt-1 w-full rounded-xl border border-brand-border px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-brand-dark">
                  Expiry / Best-Before
                </label>
                <input
                  type="datetime-local"
                  {...register('expiry_date')}
                  className="mt-1 w-full rounded-xl border border-brand-border px-3 py-2 text-xs"
                />
                {errors.expiry_date && (
                  <p className="mt-1 text-xs text-rose-600">{errors.expiry_date.message}</p>
                )}
              </div>
              <div>
                <label className="block text-xs font-bold text-brand-dark">
                  Pickup Start Time
                </label>
                <input
                  type="datetime-local"
                  {...register('pickup_start_time')}
                  className="mt-1 w-full rounded-xl border border-brand-border px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-brand-dark">
                  Pickup End Time
                </label>
                <input
                  type="datetime-local"
                  {...register('pickup_end_time')}
                  className="mt-1 w-full rounded-xl border border-brand-border px-3 py-2 text-xs"
                />
                {errors.pickup_end_time && (
                  <p className="mt-1 text-xs text-rose-600">{errors.pickup_end_time.message}</p>
                )}
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-brand-dark">
                Pickup Instructions
              </label>
              <input
                {...register('pickup_instructions')}
                placeholder="Ask at the main counter with your RescueBite pickup code."
                className="mt-1 w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          {/* Optional Flash Deal */}
          <div className="rounded-2xl border border-brand-border bg-brand-cream/60 p-4 space-y-3">
            <label className="inline-flex items-center gap-2 text-sm font-bold text-brand-dark">
              <input type="checkbox" {...register('enable_flash_deal')} />
              Launch Limited-Time Flash Deal on this item
            </label>
            {enableFlash && (
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  {...register('flash_deal_title')}
                  placeholder="Flash deal headline"
                  className="rounded-xl border border-brand-border bg-white px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  {...register('flash_price_pkr')}
                  placeholder="Flash Price (PKR)"
                  className="rounded-xl border border-brand-border bg-white px-3 py-2 text-sm"
                />
                <input
                  type="datetime-local"
                  {...register('flash_ends_at')}
                  className="rounded-xl border border-brand-border bg-white px-3 py-2 text-sm"
                />
              </div>
            )}
          </div>

          {/* Publish / Draft Actions */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-brand-border pt-5">
            <div className="flex items-center gap-3">
              <label className="text-sm font-semibold text-brand-dark">Save Status:</label>
              <select
                {...register('status')}
                className="rounded-xl border border-brand-border bg-white px-3 py-2 text-sm font-semibold"
              >
                <option value="active">Publish Immediately</option>
                <option value="draft">Save as Draft</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-brand-primary px-7 py-3 text-sm font-bold text-white hover:bg-brand-secondary disabled:opacity-60"
            >
              {submitting ? 'Saving...' : isEditing ? 'Update Listing' : 'Save Food Listing'}
            </button>
          </div>
        </form>
      </div>
    </PageTransition>
  );
}
