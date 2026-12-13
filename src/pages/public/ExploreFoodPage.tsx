import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Compass,
  Filter,
  List,
  Map as MapIcon,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  fetchActiveFoodListings,
  fetchCategories,
  getEffectivePrice,
} from '@/lib/api';
import {
  getCityCoordinates,
  haversineDistanceKm,
  PAKISTAN_CITIES,
} from '@/lib/constants';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { CardGridSkeleton, EmptyState } from '@/components/common/EmptyState';
import { FoodCard } from '@/components/common/FoodCard';
import { FoodMap } from '@/components/common/FoodMap';
import { PageTransition } from '@/components/common/MotionPrimitives';
import type { FoodCategory, FoodListing } from '@/types/database';

type SortOption = 'newest' | 'lowest_price' | 'highest_discount' | 'nearest';

export function ExploreFoodPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();

  const [listings, setListings] = useState<FoodListing[]>([]);
  const [categories, setCategories] = useState<FoodCategory[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');

  // Filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || '');
  const [selectedCity, setSelectedCity] = useState('');
  const [selectedArea, setSelectedArea] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [minDiscount, setMinDiscount] = useState('');
  const [maxDistanceKm, setMaxDistanceKm] = useState('');
  const [pickupFilter, setPickupFilter] = useState<'all' | 'today' | 'next_3h'>('all');
  const [availableOnly, setAvailableOnly] = useState(true);
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  // Explicit opt-in location
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMsg(null);
    Promise.all([fetchActiveFoodListings(), fetchCategories()])
      .then(([fl, cats]) => {
        if (!active) return;
        setListings(fl);
        setCategories(cats);
      })
      .catch((err) => {
        if (active) setErrorMsg((err as Error).message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!user?.id || !isSupabaseConfigured) return;
    supabase
      .from('favorites')
      .select('listing_id')
      .eq('customer_id', user.id)
      .eq('favorite_type', 'listing')
      .then(({ data }) => {
        if (data) {
          setFavoriteIds(new Set(data.map((r) => r.listing_id).filter(Boolean) as string[]));
        }
      });
  }, [user?.id]);

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setSortBy('nearest');
        setLocating(false);
        toast.success('Current location applied for distance filtering.');
      },
      () => {
        setLocating(false);
        toast.error('Location permission declined. You can select a city manually.');
      },
    );
  };

  const handleToggleFavorite = async (listingId: string) => {
    if (!user) {
      toast.error('Please login to save favorite food items.');
      return;
    }
    const isFav = favoriteIds.has(listingId);
    if (isFav) {
      await supabase
        .from('favorites')
        .delete()
        .eq('customer_id', user.id)
        .eq('listing_id', listingId)
        .eq('favorite_type', 'listing');
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        next.delete(listingId);
        return next;
      });
      toast.info('Removed from favorites.');
    } else {
      await supabase.from('favorites').insert({
        customer_id: user.id,
        listing_id: listingId,
        favorite_type: 'listing',
      });
      setFavoriteIds((prev) => new Set(prev).add(listingId));
      toast.success('Saved to favorites!');
    }
  };

  const activeReferenceCoords = useMemo(() => {
    if (userCoords) return userCoords;
    if (selectedCity) return getCityCoordinates(selectedCity);
    return null;
  }, [userCoords, selectedCity]);

  const cityAreas = useMemo(() => {
    const city = PAKISTAN_CITIES.find((c) => c.name === selectedCity);
    return city?.areas ?? [];
  }, [selectedCity]);

  const filteredWithDistance = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const now = Date.now();

    const mapped = listings
      .map((item) => {
        const biz = item.business;
        const bizCoords =
          biz?.latitude && biz?.longitude
            ? { lat: Number(biz.latitude), lng: Number(biz.longitude) }
            : getCityCoordinates(biz?.city);
        const distanceKm = activeReferenceCoords
          ? haversineDistanceKm(
              activeReferenceCoords.lat,
              activeReferenceCoords.lng,
              bizCoords.lat,
              bizCoords.lng,
            )
          : null;
        return { listing: item, distanceKm };
      })
      .filter(({ listing, distanceKm }) => {
        const { price, discountPercent } = getEffectivePrice(listing);
        const biz = listing.business;

        if (availableOnly && listing.quantity_available <= 0) return false;

        if (q) {
          const hay = `${listing.title} ${biz?.name ?? ''} ${biz?.city ?? ''} ${biz?.area ?? ''} ${biz?.address ?? ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }

        if (selectedCategory && listing.category?.slug !== selectedCategory) return false;
        if (selectedCity && (biz?.city ?? '').toLowerCase() !== selectedCity.toLowerCase()) {
          return false;
        }
        if (
          selectedArea &&
          !(biz?.area ?? biz?.address ?? '').toLowerCase().includes(selectedArea.toLowerCase())
        ) {
          return false;
        }
        if (maxPrice && price > Number(maxPrice)) return false;
        if (minDiscount && discountPercent < Number(minDiscount)) return false;
        if (maxDistanceKm && distanceKm !== null && distanceKm > Number(maxDistanceKm)) {
          return false;
        }

        if (pickupFilter === 'next_3h') {
          const startMs = new Date(listing.pickup_start_time).getTime();
          if (startMs > now + 3 * 3600 * 1000) return false;
        } else if (pickupFilter === 'today') {
          const endOfToday = new Date();
          endOfToday.setHours(23, 59, 59, 999);
          if (new Date(listing.pickup_start_time).getTime() > endOfToday.getTime()) return false;
        }

        return true;
      });

    mapped.sort((a, b) => {
      if (sortBy === 'lowest_price') {
        return getEffectivePrice(a.listing).price - getEffectivePrice(b.listing).price;
      }
      if (sortBy === 'highest_discount') {
        return (
          getEffectivePrice(b.listing).discountPercent -
          getEffectivePrice(a.listing).discountPercent
        );
      }
      if (sortBy === 'nearest') {
        return (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999);
      }
      return (
        new Date(b.listing.created_at).getTime() - new Date(a.listing.created_at).getTime()
      );
    });

    return mapped;
  }, [
    listings,
    searchTerm,
    selectedCategory,
    selectedCity,
    selectedArea,
    maxPrice,
    minDiscount,
    maxDistanceKm,
    pickupFilter,
    availableOnly,
    sortBy,
    activeReferenceCoords,
  ]);

  const resetFilters = () => {
    setSearchTerm('');
    setSelectedCategory('');
    setSelectedCity('');
    setSelectedArea('');
    setMaxPrice('');
    setMinDiscount('');
    setMaxDistanceKm('');
    setPickupFilter('all');
    setAvailableOnly(true);
    setSortBy('newest');
    setUserCoords(null);
  };

  return (
    <PageTransition>
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-brand-dark sm:text-4xl">
              Explore Surplus Food
            </h1>
            <p className="mt-1 text-sm text-brand-muted">
              Real-time discounted listings from verified restaurants, bakeries, and grocers across
              Pakistan.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              disabled={locating}
              className="rb-btn-outline px-4 py-2 text-xs"
            >
              <Compass className="h-4 w-4 text-brand-primary" />
              {locating ? 'Locating...' : userCoords ? 'Location Active' : 'Use My Location'}
            </button>
            <div className="flex rounded-xl border border-brand-border bg-white p-1 shadow-sm">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  viewMode === 'list' ? 'bg-brand-primary text-white shadow-sm' : 'text-brand-muted hover:text-brand-dark'
                }`}
              >
                <List className="h-3.5 w-3.5" /> Grid
              </button>
              <button
                type="button"
                onClick={() => setViewMode('map')}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  viewMode === 'map' ? 'bg-brand-primary text-white shadow-sm' : 'text-brand-muted hover:text-brand-dark'
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" /> Map
              </button>
            </div>
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="rb-card mt-6 p-5 hover:translate-y-0">
          <div className="grid gap-3 md:grid-cols-12">
            <div className="relative md:col-span-5">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search food name, bakery, restaurant, or area..."
                className="w-full rounded-xl border border-brand-border py-2.5 pl-10 pr-4 text-sm focus:border-brand-primary focus:outline-none"
              />
            </div>

            <div className="md:col-span-3">
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                aria-label="Filter by category"
                className="w-full rounded-xl border border-brand-border bg-white px-3.5 py-2.5 text-sm focus:border-brand-primary focus:outline-none"
              >
                <option value="">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.slug}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={selectedCity}
                onChange={(e) => {
                  setSelectedCity(e.target.value);
                  setSelectedArea('');
                }}
                aria-label="Filter by city"
                className="w-full rounded-xl border border-brand-border bg-white px-3.5 py-2.5 text-sm focus:border-brand-primary focus:outline-none"
              >
                <option value="">All Cities</option>
                {PAKISTAN_CITIES.map((city) => (
                  <option key={city.name} value={city.name}>
                    {city.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Sort listings"
                className="w-full rounded-xl border border-brand-border bg-white px-3.5 py-2.5 text-sm font-semibold text-brand-dark focus:border-brand-primary focus:outline-none"
              >
                <option value="newest">Newest Listings</option>
                <option value="lowest_price">Lowest Price</option>
                <option value="highest_discount">Highest Discount</option>
                <option value="nearest">Nearest Location</option>
              </select>
            </div>
          </div>

          {/* Secondary filters */}
          <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-brand-border pt-4">
            <span className="inline-flex items-center gap-1 text-xs font-bold text-brand-muted">
              <SlidersHorizontal className="h-3.5 w-3.5" /> Filters:
            </span>

            {cityAreas.length > 0 && (
              <select
                value={selectedArea}
                onChange={(e) => setSelectedArea(e.target.value)}
                className="rounded-xl border border-brand-border bg-brand-cream px-3 py-1.5 text-xs font-medium"
              >
                <option value="">All Areas in {selectedCity}</option>
                {cityAreas.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>
            )}

            <input
              type="number"
              min="0"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="Max PKR (e.g. 500)"
              className="w-36 rounded-xl border border-brand-border bg-brand-cream px-3 py-1.5 text-xs"
            />

            <select
              value={minDiscount}
              onChange={(e) => setMinDiscount(e.target.value)}
              className="rounded-xl border border-brand-border bg-brand-cream px-3 py-1.5 text-xs font-medium"
            >
              <option value="">Any Discount</option>
              <option value="25">25%+ OFF</option>
              <option value="40">40%+ OFF</option>
              <option value="50">50%+ OFF</option>
              <option value="70">70%+ OFF</option>
            </select>

            <select
              value={pickupFilter}
              onChange={(e) => setPickupFilter(e.target.value as 'all' | 'today' | 'next_3h')}
              className="rounded-xl border border-brand-border bg-brand-cream px-3 py-1.5 text-xs font-medium"
            >
              <option value="all">Any Pickup Time</option>
              <option value="today">Pickup Today</option>
              <option value="next_3h">Next 3 Hours</option>
            </select>

            {activeReferenceCoords && (
              <select
                value={maxDistanceKm}
                onChange={(e) => setMaxDistanceKm(e.target.value)}
                className="rounded-xl border border-brand-border bg-brand-cream px-3 py-1.5 text-xs font-medium"
              >
                <option value="">Any Distance</option>
                <option value="3">Within 3 km</option>
                <option value="5">Within 5 km</option>
                <option value="10">Within 10 km</option>
                <option value="25">Within 25 km</option>
              </select>
            )}

            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-dark">
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => setAvailableOnly(e.target.checked)}
                className="rounded border-brand-border text-brand-primary focus:ring-brand-primary"
              />
              In Stock Only
            </label>

            <button
              type="button"
              onClick={resetFilters}
              className="ml-auto inline-flex items-center gap-1 text-xs font-bold text-brand-primary hover:underline"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
          </div>
        </div>

        {/* Results */}
        <div className="mt-8">
          {errorMsg && (
            <div className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
              {errorMsg}
            </div>
          )}

          {loading ? (
            <CardGridSkeleton count={6} />
          ) : filteredWithDistance.length === 0 ? (
            <EmptyState
              icon={Filter}
              title="No food available right now."
              description="Try clearing some filters or check back shortly as local partner businesses add fresh surplus items."
              actionLabel="Reset All Filters"
              onAction={resetFilters}
            />
          ) : viewMode === 'map' ? (
            <FoodMap
              listings={filteredWithDistance.map((x) => x.listing)}
              center={
                activeReferenceCoords
                  ? [activeReferenceCoords.lat, activeReferenceCoords.lng]
                  : undefined
              }
              heightClass="h-[520px]"
            />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredWithDistance.map(({ listing, distanceKm }) => (
                <FoodCard
                  key={listing.id}
                  listing={listing}
                  distanceKm={distanceKm}
                  isFavorite={favoriteIds.has(listing.id)}
                  onToggleFavorite={handleToggleFavorite}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </PageTransition>
  );
}
