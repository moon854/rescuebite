import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Clock, Heart, ImageOff, MapPin, Package, Store, Zap } from 'lucide-react';
import { getEffectivePrice, getListingPrimaryImage } from '@/lib/api';
import { formatPKR, formatPKTTime } from '@/lib/constants';
import { CountdownTimer } from '@/components/common/CountdownTimer';
import type { FoodListing } from '@/types/database';

interface FoodCardProps {
  listing: FoodListing;
  isFavorite?: boolean;
  onToggleFavorite?: (listingId: string) => void;
  distanceKm?: number | null;
}

export function FoodCard({
  listing,
  isFavorite = false,
  onToggleFavorite,
  distanceKm,
}: FoodCardProps) {
  const imageUrl = getListingPrimaryImage(listing);
  const { price, discountPercent, isFlash } = getEffectivePrice(listing);
  const isExpired = new Date(listing.expiry_date).getTime() <= Date.now();
  const isSoldOut = listing.quantity_available <= 0 || listing.status === 'sold_out';
  const isAvailable = listing.status === 'active' && !isExpired && !isSoldOut;

  return (
    <motion.article
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.08 }}
      whileHover={{ y: -6 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className="rb-card group flex flex-col overflow-hidden rounded-3xl"
    >
      <div className="relative h-48 w-full overflow-hidden bg-brand-light/40">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={listing.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-brand-light to-brand-cream text-brand-muted">
            <ImageOff className="h-8 w-8 text-brand-secondary/60" />
            <span className="mt-1.5 text-xs font-medium">No photo uploaded</span>
          </div>
        )}

        {/* Discount badge */}
        <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-brand-accent px-2.5 py-1 text-xs font-extrabold text-brand-dark shadow-sm">
            -{discountPercent}% OFF
          </span>
          {isFlash && (
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2.5 py-1 text-xs font-bold text-white shadow-sm">
              <Zap className="h-3 w-3 fill-current" /> Flash Deal
            </span>
          )}
          {listing.listing_type === 'surprise_box' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-brand-primary px-2.5 py-1 text-xs font-bold text-white shadow-sm">
              <Package className="h-3 w-3" /> Surprise Box
            </span>
          )}
        </div>

        {/* Favorite button */}
        {onToggleFavorite && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              onToggleFavorite(listing.id);
            }}
            aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
            className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-brand-dark shadow-sm backdrop-blur transition-all duration-200 hover:scale-110 hover:bg-white active:scale-95"
          >
            <Heart
              className={`h-4 w-4 ${isFavorite ? 'fill-rose-500 text-rose-500' : 'text-brand-muted'}`}
            />
          </button>
        )}

        {/* Availability pill */}
        <div className="absolute bottom-3 left-3">
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold shadow-sm ${
              isAvailable
                ? 'bg-white/95 text-brand-primary'
                : 'bg-rose-600/95 text-white'
            }`}
          >
            {isAvailable
              ? `${listing.quantity_available} left`
              : isExpired
                ? 'Expired'
                : 'Sold Out'}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2 text-xs text-brand-muted">
          <span className="inline-flex items-center gap-1 font-semibold text-brand-primary truncate">
            <Store className="h-3.5 w-3.5 shrink-0" />
            {listing.business?.name ?? 'Local Partner'}
          </span>
          {listing.category && (
            <span className="shrink-0 rounded-full bg-brand-light px-2.5 py-0.5 text-[11px] font-semibold text-brand-primary">
              {listing.category.name}
            </span>
          )}
        </div>

        <h3 className="mt-2 line-clamp-1 text-lg font-bold text-brand-dark transition-colors group-hover:text-brand-primary">
          {listing.title}
        </h3>

        <div className="mt-2 space-y-1.5 text-xs text-brand-muted">
          <div className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-brand-secondary shrink-0" />
            <span>
              Pickup: {formatPKTTime(listing.pickup_start_time)} –{' '}
              {formatPKTTime(listing.pickup_end_time)}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-brand-secondary shrink-0" />
            <span className="truncate">
              {listing.business?.area ? `${listing.business.area}, ` : ''}
              {listing.business?.city ?? 'Pakistan'}
              {typeof distanceKm === 'number' ? ` (${distanceKm} km)` : ''}
            </span>
          </div>
        </div>

        {isFlash && listing.flash_deal && (
          <div className="mt-2.5 rounded-lg bg-rose-50 px-2.5 py-1">
            <CountdownTimer
              targetIso={listing.flash_deal.ends_at}
              prefix="Flash ends in"
              className="text-rose-700"
            />
          </div>
        )}

        <div className="mt-auto flex items-end justify-between border-t border-brand-border pt-4 mt-4">
          <div>
            <span className="block text-xs text-brand-muted line-through">
              {formatPKR(listing.original_price_pkr)}
            </span>
            <span className="text-xl font-extrabold text-brand-primary">
              {formatPKR(price)}
            </span>
          </div>

          <Link to={`/food/${listing.id}`} className="rb-btn-primary px-4 py-2 text-xs">
            View Details
          </Link>
        </div>
      </div>
    </motion.article>
  );
}
