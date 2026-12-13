import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet';
import L from 'leaflet';
import { Link } from 'react-router-dom';
import { getCityCoordinates, formatPKR } from '@/lib/constants';
import { getEffectivePrice } from '@/lib/api';
import type { Business, FoodListing } from '@/types/database';

// Fix default Leaflet marker icon paths in Vite builds
const customPinIcon = L.divIcon({
  className: 'rescuebite-map-pin',
  html: `<div style="width:28px;height:28px;border-radius:9999px;background:#176B45;border:3px solid #FFFFFF;box-shadow:0 4px 10px rgba(0,0,0,0.25);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:9999px;background:#FFB547;"></div></div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

interface FoodMapProps {
  listings?: FoodListing[];
  businesses?: Business[];
  center?: [number, number];
  zoom?: number;
  heightClass?: string;
}

export function FoodMap({
  listings = [],
  businesses = [],
  center = [33.6844, 73.0479],
  zoom = 11,
  heightClass = 'h-80',
}: FoodMapProps) {
  const markers: Array<{
    id: string;
    position: [number, number];
    title: string;
    subtitle: string;
    priceText?: string;
    href: string;
  }> = [];

  for (const listing of listings) {
    const biz = listing.business;
    if (!biz) continue;
    const coords =
      biz.latitude && biz.longitude
        ? { lat: Number(biz.latitude), lng: Number(biz.longitude) }
        : getCityCoordinates(biz.city);
    const { price } = getEffectivePrice(listing);
    markers.push({
      id: `listing-${listing.id}`,
      position: [coords.lat, coords.lng],
      title: listing.title,
      subtitle: `${biz.name} • ${biz.area ? `${biz.area}, ` : ''}${biz.city}`,
      priceText: formatPKR(price),
      href: `/food/${listing.id}`,
    });
  }

  for (const biz of businesses) {
    const coords =
      biz.latitude && biz.longitude
        ? { lat: Number(biz.latitude), lng: Number(biz.longitude) }
        : getCityCoordinates(biz.city);
    markers.push({
      id: `biz-${biz.id}`,
      position: [coords.lat, coords.lng],
      title: biz.name,
      subtitle: `${biz.address}, ${biz.city}`,
      href: `/businesses/${biz.slug}`,
    });
  }

  const mapCenter: [number, number] =
    markers.length > 0 ? markers[0].position : center;

  return (
    <div className={`w-full overflow-hidden rounded-2xl border border-brand-border shadow-card ${heightClass}`}>
      <MapContainer center={mapCenter} zoom={zoom} className="h-full w-full" scrollWheelZoom={false}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {markers.map((m) => (
          <Marker key={m.id} position={m.position} icon={customPinIcon}>
            <Popup>
              <div className="min-w-[160px] space-y-1 p-0.5">
                <p className="font-bold text-brand-dark">{m.title}</p>
                <p className="text-xs text-brand-muted">{m.subtitle}</p>
                {m.priceText && (
                  <p className="text-sm font-extrabold text-brand-primary">{m.priceText}</p>
                )}
                <Link
                  to={m.href}
                  className="mt-1 inline-block text-xs font-semibold text-brand-primary underline"
                >
                  View Details →
                </Link>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
