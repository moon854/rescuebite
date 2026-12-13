import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { FoodListing } from '@/types/database';

export interface CartItemEntry {
  listing: FoodListing;
  quantity: number;
}

export interface BusinessCartGroup {
  businessId: string;
  businessName: string;
  businessAddress: string;
  businessCity: string;
  items: CartItemEntry[];
  subtotalPkr: number;
}

interface CartContextValue {
  items: CartItemEntry[];
  groupedByBusiness: BusinessCartGroup[];
  totalItems: number;
  subtotalPkr: number;
  serviceFeeRate: number;
  serviceFeePkr: number;
  totalPkr: number;
  loading: boolean;
  addItem: (listing: FoodListing, quantity?: number) => Promise<boolean>;
  updateQuantity: (listingId: string, quantity: number) => Promise<void>;
  removeItem: (listingId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  refreshCartInventory: () => Promise<void>;
}

const LOCAL_CART_KEY = 'rescuebite_cart_v1';
const CartContext = createContext<CartContextValue | undefined>(undefined);

function getEffectiveUnitPrice(listing: FoodListing): number {
  const deal = listing.flash_deal;
  if (
    deal &&
    deal.is_active &&
    new Date(deal.starts_at).getTime() <= Date.now() &&
    new Date(deal.ends_at).getTime() > Date.now()
  ) {
    return Number(deal.flash_price_pkr);
  }
  return Number(listing.discounted_price_pkr);
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [items, setItems] = useState<CartItemEntry[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_CART_KEY);
      return raw ? (JSON.parse(raw) as CartItemEntry[]) : [];
    } catch {
      return [];
    }
  });
  const [serviceFeeRate, setServiceFeeRate] = useState(0.05);
  const [loading, setLoading] = useState(false);

  // Persist local copy
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_CART_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  }, [items]);

  // Fetch service fee rate from platform_settings
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    supabase
      .from('platform_settings')
      .select('value')
      .eq('key', 'service_fee_rate')
      .maybeSingle()
      .then(({ data }) => {
        const rate = Number((data?.value as { rate?: number } | undefined)?.rate);
        if (!Number.isNaN(rate) && rate >= 0 && rate <= 0.5) {
          setServiceFeeRate(rate);
        }
      });
  }, []);

  const syncFromDatabaseCart = useCallback(async (userId: string) => {
    if (!isSupabaseConfigured) return;
    setLoading(true);
    try {
      const { data: cartRow } = await supabase
        .from('carts')
        .select('id')
        .eq('customer_id', userId)
        .maybeSingle();

      if (!cartRow?.id) {
        setLoading(false);
        return;
      }

      const { data: dbItems } = await supabase
        .from('cart_items')
        .select(
          `
          quantity,
          listing:food_listings(
            *,
            business:businesses(*),
            category:food_categories(*),
            images:food_images(*),
            flash_deal:flash_deals(*),
            food_box:food_boxes(*)
          )
        `,
        )
        .eq('cart_id', cartRow.id);

      if (dbItems && dbItems.length > 0) {
        const valid: CartItemEntry[] = [];
        for (const row of dbItems as unknown as Array<{ quantity: number; listing: FoodListing | null }>) {
          if (row.listing && row.listing.status === 'active' && row.listing.quantity_available > 0) {
            valid.push({
              listing: row.listing,
              quantity: Math.min(row.quantity, row.listing.quantity_available),
            });
          }
        }
        setItems(valid);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.id && isSupabaseConfigured) {
      syncFromDatabaseCart(user.id);
    }
  }, [user?.id, syncFromDatabaseCart]);

  const persistItemToDb = useCallback(
    async (listing: FoodListing, quantity: number) => {
      if (!user?.id || !isSupabaseConfigured) return;

      let { data: cartRow } = await supabase
        .from('carts')
        .select('id')
        .eq('customer_id', user.id)
        .maybeSingle();

      if (!cartRow) {
        const { data: created } = await supabase
          .from('carts')
          .insert({ customer_id: user.id })
          .select('id')
          .single();
        cartRow = created;
      }

      if (!cartRow?.id) return;

      if (quantity <= 0) {
        await supabase
          .from('cart_items')
          .delete()
          .eq('cart_id', cartRow.id)
          .eq('listing_id', listing.id);
      } else {
        await supabase.from('cart_items').upsert(
          {
            cart_id: cartRow.id,
            listing_id: listing.id,
            business_id: listing.business_id,
            quantity,
          },
          { onConflict: 'cart_id,listing_id' },
        );
      }
    },
    [user?.id],
  );

  const addItem = useCallback(
    async (listing: FoodListing, quantity = 1): Promise<boolean> => {
      if (listing.status !== 'active' || new Date(listing.expiry_date).getTime() <= Date.now()) {
        toast.error('This food listing is expired or no longer active.');
        return false;
      }
      if (listing.quantity_available <= 0) {
        toast.error('This item is currently sold out.');
        return false;
      }

      const existing = items.find((i) => i.listing.id === listing.id);
      const nextQty = (existing?.quantity ?? 0) + quantity;
      if (nextQty > listing.quantity_available) {
        toast.error(`Only ${listing.quantity_available} unit(s) available for ${listing.title}.`);
        return false;
      }

      setItems((prev) => {
        if (existing) {
          return prev.map((i) => (i.listing.id === listing.id ? { listing, quantity: nextQty } : i));
        }
        return [...prev, { listing, quantity: nextQty }];
      });

      await persistItemToDb(listing, nextQty);
      toast.success(`Added ${listing.title} to your rescue cart.`);
      return true;
    },
    [items, persistItemToDb],
  );

  const updateQuantity = useCallback(
    async (listingId: string, quantity: number) => {
      const target = items.find((i) => i.listing.id === listingId);
      if (!target) return;

      if (quantity <= 0) {
        setItems((prev) => prev.filter((i) => i.listing.id !== listingId));
        await persistItemToDb(target.listing, 0);
        return;
      }

      if (quantity > target.listing.quantity_available) {
        toast.error(`Maximum available quantity is ${target.listing.quantity_available}.`);
        return;
      }

      setItems((prev) =>
        prev.map((i) => (i.listing.id === listingId ? { ...i, quantity } : i)),
      );
      await persistItemToDb(target.listing, quantity);
    },
    [items, persistItemToDb],
  );

  const removeItem = useCallback(
    async (listingId: string) => {
      const target = items.find((i) => i.listing.id === listingId);
      setItems((prev) => prev.filter((i) => i.listing.id !== listingId));
      if (target) {
        await persistItemToDb(target.listing, 0);
      }
      toast.info('Item removed from cart.');
    },
    [items, persistItemToDb],
  );

  const clearCart = useCallback(async () => {
    setItems([]);
    localStorage.removeItem(LOCAL_CART_KEY);
    if (user?.id && isSupabaseConfigured) {
      const { data: cartRow } = await supabase
        .from('carts')
        .select('id')
        .eq('customer_id', user.id)
        .maybeSingle();
      if (cartRow?.id) {
        await supabase.from('cart_items').delete().eq('cart_id', cartRow.id);
      }
    }
  }, [user?.id]);

  const refreshCartInventory = useCallback(async () => {
    if (!isSupabaseConfigured || items.length === 0) return;
    const ids = items.map((i) => i.listing.id);
    const { data } = await supabase
      .from('food_listings')
      .select('*, business:businesses(*), images:food_images(*), flash_deal:flash_deals(*)')
      .in('id', ids);
    if (!data) return;

    const map = new Map((data as FoodListing[]).map((l) => [l.id, l]));
    setItems((prev) =>
      prev
        .map((entry) => {
          const fresh = map.get(entry.listing.id);
          if (!fresh || fresh.status !== 'active' || fresh.quantity_available <= 0) return null;
          return {
            listing: fresh,
            quantity: Math.min(entry.quantity, fresh.quantity_available),
          };
        })
        .filter((x): x is CartItemEntry => x !== null),
    );
  }, [items]);

  const groupedByBusiness = useMemo<BusinessCartGroup[]>(() => {
    const groups = new Map<string, BusinessCartGroup>();
    for (const entry of items) {
      const bizId = entry.listing.business_id;
      const existing = groups.get(bizId);
      const lineTotal = getEffectiveUnitPrice(entry.listing) * entry.quantity;
      if (existing) {
        existing.items.push(entry);
        existing.subtotalPkr += lineTotal;
      } else {
        groups.set(bizId, {
          businessId: bizId,
          businessName: entry.listing.business?.name ?? 'Partner Business',
          businessAddress: entry.listing.business?.address ?? '',
          businessCity: entry.listing.business?.city ?? '',
          items: [entry],
          subtotalPkr: lineTotal,
        });
      }
    }
    return Array.from(groups.values());
  }, [items]);

  const totalItems = useMemo(() => items.reduce((acc, i) => acc + i.quantity, 0), [items]);
  const subtotalPkr = useMemo(
    () => groupedByBusiness.reduce((acc, g) => acc + g.subtotalPkr, 0),
    [groupedByBusiness],
  );
  const serviceFeePkr = useMemo(
    () => Math.round(subtotalPkr * serviceFeeRate * 100) / 100,
    [subtotalPkr, serviceFeeRate],
  );
  const totalPkr = useMemo(
    () => Math.round((subtotalPkr + serviceFeePkr) * 100) / 100,
    [subtotalPkr, serviceFeePkr],
  );

  return (
    <CartContext.Provider
      value={{
        items,
        groupedByBusiness,
        totalItems,
        subtotalPkr,
        serviceFeeRate,
        serviceFeePkr,
        totalPkr,
        loading,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        refreshCartInventory,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
