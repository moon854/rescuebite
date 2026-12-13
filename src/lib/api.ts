import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type {
  Business,
  FoodCategory,
  FoodListing,
  PublicPlatformStats,
  Review,
} from '@/types/database';

export const EMPTY_STATS: PublicPlatformStats = {
  meals_rescued: 0,
  partner_businesses: 0,
  happy_customers: 0,
  active_listings: 0,
  completed_orders: 0,
  food_waste_kg_estimate: 0,
};

export async function fetchPublicPlatformStats(): Promise<PublicPlatformStats> {
  if (!isSupabaseConfigured) return EMPTY_STATS;
  const { data, error } = await supabase.rpc('get_public_platform_stats');
  if (error || !data) return EMPTY_STATS;
  return data as PublicPlatformStats;
}

export async function fetchCategories(): Promise<FoodCategory[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('food_categories')
    .select('*')
    .eq('is_active', true)
    .order('display_order', { ascending: true });
  if (error || !data) return [];
  return data as FoodCategory[];
}

export async function fetchActiveFoodListings(limit?: number): Promise<FoodListing[]> {
  if (!isSupabaseConfigured) return [];

  const nowIso = new Date().toISOString();
  let query = supabase
    .from('food_listings')
    .select(
      `
      *,
      business:businesses!inner(*),
      category:food_categories(*),
      images:food_images(*),
      flash_deal:flash_deals(*),
      food_box:food_boxes(*)
    `,
    )
    .eq('status', 'active')
    .gt('quantity_available', 0)
    .gt('expiry_date', nowIso)
    .eq('business.approval_status', 'approved')
    .eq('business.is_active', true)
    .order('created_at', { ascending: false });

  if (limit) {
    query = query.limit(limit);
  }

  const { data, error } = await query;
  if (error || !data) return [];

  return (data as unknown as FoodListing[]).map((item) => ({
    ...item,
    images: [...(item.images ?? [])].sort((a, b) => a.display_order - b.display_order),
    flash_deal: Array.isArray(item.flash_deal)
      ? (item.flash_deal as unknown as FoodListing['flash_deal'][])[0] ?? null
      : item.flash_deal ?? null,
    food_box: Array.isArray(item.food_box)
      ? (item.food_box as unknown as FoodListing['food_box'][])[0] ?? null
      : item.food_box ?? null,
  }));
}

export async function fetchApprovedBusinesses(limit?: number): Promise<Business[]> {
  if (!isSupabaseConfigured) return [];
  let query = supabase
    .from('businesses')
    .select('*')
    .eq('approval_status', 'approved')
    .eq('is_active', true)
    .order('average_rating', { ascending: false });

  if (limit) query = query.limit(limit);
  const { data, error } = await query;
  if (error || !data) return [];
  return data as Business[];
}

export async function fetchPublicReviews(limit = 6): Promise<Review[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('public_reviews_view')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error || !data) return [];
  return data as Review[];
}

export function getListingPrimaryImage(listing: FoodListing): string | null {
  if (!listing.images || listing.images.length === 0) return null;
  const primary = listing.images.find((img) => img.is_primary);
  return primary?.public_url ?? listing.images[0]?.public_url ?? null;
}

export function getEffectivePrice(listing: FoodListing): {
  price: number;
  discountPercent: number;
  isFlash: boolean;
} {
  const deal = listing.flash_deal;
  const now = Date.now();
  if (
    deal &&
    deal.is_active &&
    new Date(deal.starts_at).getTime() <= now &&
    new Date(deal.ends_at).getTime() > now
  ) {
    return {
      price: Number(deal.flash_price_pkr),
      discountPercent: deal.discount_percent,
      isFlash: true,
    };
  }
  return {
    price: Number(listing.discounted_price_pkr),
    discountPercent: listing.discount_percent,
    isFlash: false,
  };
}
