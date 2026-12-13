import type { OrderStatus, PaymentMethod } from '@/types/database';

export const BRAND_COLORS = {
  primary: '#176B45',
  secondary: '#35A86B',
  light: '#E8F5EC',
  accent: '#FFB547',
  cream: '#F8FAF5',
  white: '#FFFFFF',
  dark: '#18352A',
  muted: '#758579',
  border: '#E5EBE3',
} as const;

export interface PakistaniCityConfig {
  name: string;
  lat: number;
  lng: number;
  areas: string[];
}

export const PAKISTAN_CITIES: PakistaniCityConfig[] = [
  {
    name: 'Islamabad',
    lat: 33.6844,
    lng: 73.0479,
    areas: ['F-6 Markaz', 'F-7 Markaz', 'F-10 Markaz', 'F-11 Markaz', 'G-9 Markaz', 'I-8 Markaz', 'Blue Area', 'DHA Islamabad', 'Bahria Town'],
  },
  {
    name: 'Rawalpindi',
    lat: 33.5651,
    lng: 73.0169,
    areas: ['Saddar', 'Bahria Town Phase 7', 'Chaklala Scheme III', 'Satellite Town', 'Commercial Market', 'Peshawar Road'],
  },
  {
    name: 'Lahore',
    lat: 31.5204,
    lng: 74.3587,
    areas: ['Gulberg III', 'DHA Phase 5', 'DHA Phase 6', 'Model Town', 'Johar Town', 'Bahria Town Lahore', 'Cavalry Ground', 'Mall Road'],
  },
  {
    name: 'Karachi',
    lat: 24.8607,
    lng: 67.0011,
    areas: ['Clifton', 'DHA Phase 6', 'Gulshan-e-Iqbal', 'PECHS', 'Bahadurabad', 'North Nazimabad', 'Saddar'],
  },
  {
    name: 'Faisalabad',
    lat: 31.4504,
    lng: 73.135,
    areas: ['D Ground', 'Peoples Colony', 'Kohinoor City', 'Sargodha Road', 'Madina Town'],
  },
  {
    name: 'Multan',
    lat: 30.1575,
    lng: 71.5249,
    areas: ['Cantt', 'Gulgasht Colony', 'Model Town', 'Bosan Road', 'Shah Rukn-e-Alam'],
  },
  {
    name: 'Peshawar',
    lat: 34.0151,
    lng: 71.5249,
    areas: ['University Town', 'Hayatabad', 'Saddar', 'Tehkal', 'GT Road'],
  },
  {
    name: 'Gujranwala',
    lat: 32.1877,
    lng: 74.1945,
    areas: ['Satellite Town', 'Model Town', 'DC Road', 'Citi Housing'],
  },
  {
    name: 'Sialkot',
    lat: 32.4945,
    lng: 74.5229,
    areas: ['Cantt', 'Paris Road', 'Model Town', 'Kashmir Road'],
  },
  {
    name: 'Other',
    lat: 30.3753,
    lng: 69.3451,
    areas: ['City Center'],
  },
];

export const BUSINESS_CATEGORIES = [
  'Restaurant',
  'Bakery',
  'Cafe',
  'Grocery Store',
  'Hotel & Catering',
  'Dessert & Mithai Shop',
  'Supermarket',
  'Organic & Produce Market',
] as const;

export const COMMON_ALLERGENS = [
  'Gluten / Wheat',
  'Dairy / Milk',
  'Eggs',
  'Peanuts',
  'Tree Nuts',
  'Soy',
  'Sesame',
  'Fish',
  'Shellfish',
] as const;

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, { label: string; description: string }> = {
  cash_on_pickup: {
    label: 'Cash on Pickup',
    description: 'Pay in PKR directly at the partner counter when collecting your rescue order.',
  },
  jazzcash: {
    label: 'JazzCash',
    description: 'Mobile wallet payment verified via server-side gateway configuration.',
  },
  easypaisa: {
    label: 'Easypaisa',
    description: 'Mobile account payment verified via server-side gateway configuration.',
  },
  online_payment: {
    label: 'Online Card / Bank Payment',
    description: 'Secure online payment gateway verified server-side.',
  },
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, { label: string; colorClass: string }> = {
  pending: { label: 'Pending', colorClass: 'bg-amber-100 text-amber-800 border-amber-200' },
  confirmed: { label: 'Confirmed', colorClass: 'bg-blue-100 text-blue-800 border-blue-200' },
  preparing: { label: 'Preparing', colorClass: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
  ready_for_pickup: { label: 'Ready for Pickup', colorClass: 'bg-brand-light text-brand-primary border-brand-secondary/30' },
  completed: { label: 'Completed', colorClass: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  cancelled: { label: 'Cancelled', colorClass: 'bg-rose-100 text-rose-800 border-rose-200' },
  refunded: { label: 'Refunded', colorClass: 'bg-slate-100 text-slate-700 border-slate-200' },
};

export const VALID_SELLER_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['preparing', 'ready_for_pickup', 'cancelled'],
  preparing: ['ready_for_pickup', 'cancelled'],
  ready_for_pickup: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
  refunded: [],
};

export function formatPKR(amount: number | string | null | undefined): string {
  const num = Number(amount ?? 0);
  if (Number.isNaN(num)) return 'Rs. 0';
  return `Rs. ${num.toLocaleString('en-PK', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatPKTDateTime(iso: string | Date): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  return new Intl.DateTimeFormat('en-PK', {
    timeZone: 'Asia/Karachi',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function formatPKTTime(iso: string | Date): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  return new Intl.DateTimeFormat('en-PK', {
    timeZone: 'Asia/Karachi',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function formatPKTDate(iso: string | Date): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  return new Intl.DateTimeFormat('en-PK', {
    timeZone: 'Asia/Karachi',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function calculateDiscountPercent(originalPrice: number, discountedPrice: number): number {
  if (originalPrice <= 0 || discountedPrice >= originalPrice) return 0;
  return Math.round(((originalPrice - discountedPrice) / originalPrice) * 100);
}

export function haversineDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function getCityCoordinates(cityName?: string | null): { lat: number; lng: number } {
  const found = PAKISTAN_CITIES.find((c) => c.name.toLowerCase() === (cityName ?? '').toLowerCase());
  return found ? { lat: found.lat, lng: found.lng } : { lat: 33.6844, lng: 73.0479 };
}
