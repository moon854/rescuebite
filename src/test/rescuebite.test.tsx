import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import * as api from '@/lib/api';
import {
  calculateDiscountPercent,
  formatPKR,
  haversineDistanceKm,
  VALID_SELLER_ORDER_TRANSITIONS,
} from '@/lib/constants';
import { validateUploadFile } from '@/lib/storage';
import {
  businessRegisterSchema,
  customerRegisterSchema,
  foodListingSchema,
} from '@/lib/validation';
import { FoodCard } from '@/components/common/FoodCard';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { HomePage } from '@/pages/public/HomePage';
import { ExploreFoodPage } from '@/pages/public/ExploreFoodPage';
import { AuthProvider } from '@/contexts/AuthContext';
import { CartProvider, useCart } from '@/contexts/CartContext';
import type { FoodListing } from '@/types/database';

// Mock IntersectionObserver for Framer Motion viewport animations in JSDOM
class MockIntersectionObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);

function makeTestListing(overrides: Partial<FoodListing> = {}): FoodListing {
  return {
    id: 'listing-1',
    business_id: 'biz-1',
    category_id: 'cat-1',
    title: 'Evening Bakery Bag',
    slug: 'evening-bakery-bag',
    description: 'Assorted surplus bread.',
    listing_type: 'standard',
    original_price_pkr: 1000,
    discounted_price_pkr: 450,
    discount_percent: 55,
    quantity_total: 5,
    quantity_available: 3,
    ingredients: 'Wheat, butter',
    allergens: [],
    storage_instructions: 'Consume same day',
    preparation_date: new Date().toISOString(),
    expiry_date: new Date(Date.now() + 86400000).toISOString(),
    pickup_start_time: new Date(Date.now() + 3600000).toISOString(),
    pickup_end_time: new Date(Date.now() + 7200000).toISOString(),
    pickup_instructions: null,
    status: 'active',
    is_safety_verified: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    images: [],
    business: {
      id: 'biz-1',
      owner_id: 'owner-1',
      name: 'Real Test Bakery',
      slug: 'real-test-bakery',
      category: 'Bakery',
      description: null,
      email: 'bakery@test.pk',
      phone: '+923001234567',
      address: 'F-6 Markaz',
      city: 'Islamabad',
      area: 'F-6',
      latitude: null,
      longitude: null,
      opening_hours: {},
      pickup_instructions: null,
      logo_url: null,
      logo_path: null,
      cover_url: null,
      cover_path: null,
      gallery_images: [],
      approval_status: 'approved',
      approval_notes: null,
      is_active: true,
      average_rating: 0,
      total_reviews: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    ...overrides,
  };
}

describe('RescueBite Core Utilities & Pakistan Configuration', () => {
  it('formats PKR currency accurately', () => {
    expect(formatPKR(450)).toBe('Rs. 450');
    expect(formatPKR(1250.5)).toBe('Rs. 1,250.50');
  });

  it('calculates discount percentage accurately', () => {
    expect(calculateDiscountPercent(1000, 400)).toBe(60);
    expect(calculateDiscountPercent(500, 500)).toBe(0);
    expect(calculateDiscountPercent(500, 700)).toBe(0);
  });

  it('computes Haversine distance between Islamabad and Rawalpindi', () => {
    const km = haversineDistanceKm(33.6844, 73.0479, 33.5651, 73.0169);
    expect(km).toBeGreaterThan(10);
    expect(km).toBeLessThan(20);
  });

  it('enforces valid seller order status transitions', () => {
    expect(VALID_SELLER_ORDER_TRANSITIONS.pending).toEqual(['confirmed', 'cancelled']);
    expect(VALID_SELLER_ORDER_TRANSITIONS.ready_for_pickup).toContain('completed');
    expect(VALID_SELLER_ORDER_TRANSITIONS.completed).toEqual([]);
  });
});

describe('Validation & Food Safety Rules', () => {
  it('accepts valid Pakistani phone numbers and rejects invalid ones', () => {
    const ok = customerRegisterSchema.safeParse({
      full_name: 'Ali Raza',
      email: 'ali@example.com',
      phone: '+923001234567',
      city: 'Lahore',
      password: 'Password123',
      confirm_password: 'Password123',
    });
    expect(ok.success).toBe(true);

    const bad = customerRegisterSchema.safeParse({
      full_name: 'Ali Raza',
      email: 'ali@example.com',
      phone: '12345',
      city: 'Lahore',
      password: 'Password123',
      confirm_password: 'Password123',
    });
    expect(bad.success).toBe(false);
  });

  it('validates business registration fields without allowing admin role selection', () => {
    const res = businessRegisterSchema.safeParse({
      owner_name: 'Sara Malik',
      business_name: 'Oven Fresh Bakery',
      business_email: 'bakery@example.com',
      phone: '03001234567',
      business_category: 'Bakery',
      city: 'Islamabad',
      business_address: 'Shop 4, F-7 Markaz',
      password: 'Password123',
      confirm_password: 'Password123',
    });
    expect(res.success).toBe(true);
  });

  it('rejects food listing where discounted price >= original price or pickup exceeds expiry', () => {
    const now = Date.now();
    const invalidPrice = foodListingSchema.safeParse({
      title: 'Surplus Bread Box',
      category_id: '11111111-1111-1111-1111-111111111111',
      listing_type: 'standard',
      description: 'Freshly baked surplus bread loaves from today.',
      original_price_pkr: 400,
      discounted_price_pkr: 450,
      quantity_total: 3,
      ingredients: 'Flour, yeast, salt',
      allergens: ['Gluten / Wheat'],
      storage_instructions: 'Store in cool dry place',
      preparation_date: new Date(now).toISOString(),
      pickup_start_time: new Date(now + 3600000).toISOString(),
      pickup_end_time: new Date(now + 7200000).toISOString(),
      expiry_date: new Date(now + 10800000).toISOString(),
      status: 'active',
    });
    expect(invalidPrice.success).toBe(false);
  });
});

describe('Image Upload Validation (No Fake Fallbacks)', () => {
  it('rejects unsupported file formats and oversized images', () => {
    const badMime = new File(['hello'], 'virus.exe', { type: 'application/x-msdownload' });
    expect(validateUploadFile(badMime, 'image')).toContain('Unsupported image format');

    const bigBuffer = new Uint8Array(6 * 1024 * 1024);
    const oversized = new File([bigBuffer], 'huge.jpg', { type: 'image/jpeg' });
    expect(validateUploadFile(oversized, 'image')).toContain('exceeds maximum allowed size');

    const validImg = new File(['valid-image-bytes'], 'croissant.webp', { type: 'image/webp' });
    expect(validateUploadFile(validImg, 'image')).toBeNull();
  });
});

describe('Cart Multi-Business Grouping, Inventory & Expiry Safety', () => {
  function CartHarness() {
    const { items, groupedByBusiness, subtotalPkr, serviceFeePkr, totalPkr, addItem } = useCart();

    const activeBiz1 = makeTestListing({
      id: 'l-1',
      business_id: 'b-1',
      discounted_price_pkr: 400,
      quantity_available: 2,
      business: { ...makeTestListing().business!, id: 'b-1', name: 'Bakery One' },
    });
    const activeBiz2 = makeTestListing({
      id: 'l-2',
      business_id: 'b-2',
      discounted_price_pkr: 600,
      quantity_available: 4,
      business: { ...makeTestListing().business!, id: 'b-2', name: 'Cafe Two' },
    });
    const expiredItem = makeTestListing({
      id: 'l-exp',
      expiry_date: new Date(Date.now() - 3600000).toISOString(),
    });

    return (
      <div>
        <button type="button" onClick={() => addItem(activeBiz1, 2)}>
          Add Biz 1
        </button>
        <button type="button" onClick={() => addItem(activeBiz1, 5)}>
          Add Over Stock
        </button>
        <button type="button" onClick={() => addItem(activeBiz2, 1)}>
          Add Biz 2
        </button>
        <button type="button" onClick={() => addItem(expiredItem, 1)}>
          Add Expired
        </button>
        <div data-testid="items-count">{items.length}</div>
        <div data-testid="groups-count">{groupedByBusiness.length}</div>
        <div data-testid="subtotal">{subtotalPkr}</div>
        <div data-testid="fee">{serviceFeePkr}</div>
        <div data-testid="total">{totalPkr}</div>
      </div>
    );
  }

  it('groups multi-business items, blocks expired items, and blocks overselling', async () => {
    localStorage.clear();
    render(
      <AuthProvider>
        <CartProvider>
          <CartHarness />
        </CartProvider>
      </AuthProvider>,
    );

    // Expired item is rejected
    fireEvent.click(screen.getByText('Add Expired'));
    expect(screen.getByTestId('items-count')).toHaveTextContent('0');

    // Over-stock item is rejected
    fireEvent.click(screen.getByText('Add Over Stock'));
    expect(screen.getByTestId('items-count')).toHaveTextContent('0');

    // Valid items from two distinct businesses are grouped separately
    fireEvent.click(screen.getByText('Add Biz 1'));
    fireEvent.click(screen.getByText('Add Biz 2'));

    expect(await screen.findByTestId('items-count')).toHaveTextContent('2');
    expect(screen.getByTestId('groups-count')).toHaveTextContent('2');
    expect(screen.getByTestId('subtotal')).toHaveTextContent('1400');
    expect(screen.getByTestId('fee')).toHaveTextContent('70');
    expect(screen.getByTestId('total')).toHaveTextContent('1470');
  });
});

describe('Route Protection & Empty States', () => {
  it('redirects unauthenticated users away from protected admin/seller routes to /login', async () => {
    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<div>Login Screen</div>} />
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <div>Secret Admin Panel</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Login Screen')).toBeInTheDocument();
    expect(screen.queryByText('Secret Admin Panel')).not.toBeInTheDocument();
  });

  it('renders neutral empty image state when a listing has no uploaded image', () => {
    const listing = makeTestListing();
    render(
      <MemoryRouter>
        <FoodCard listing={listing} />
      </MemoryRouter>,
    );

    expect(screen.getByText('No photo uploaded')).toBeInTheDocument();
    expect(screen.getByText('Evening Bakery Bag')).toBeInTheDocument();
    expect(screen.getByText('-55% OFF')).toBeInTheDocument();
    expect(screen.getByText('Rs. 450')).toBeInTheDocument();
  });

  it('renders HomePage and ExploreFoodPage with clean empty states when database is empty', async () => {
    vi.spyOn(api, 'fetchPublicPlatformStats').mockResolvedValue(api.EMPTY_STATS);
    vi.spyOn(api, 'fetchActiveFoodListings').mockResolvedValue([]);
    vi.spyOn(api, 'fetchCategories').mockResolvedValue([]);
    vi.spyOn(api, 'fetchApprovedBusinesses').mockResolvedValue([]);
    vi.spyOn(api, 'fetchPublicReviews').mockResolvedValue([]);

    render(
      <MemoryRouter>
        <AuthProvider>
          <CartProvider>
            <HomePage />
            <ExploreFoodPage />
          </CartProvider>
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByText(/Good Food Deserves a/i)).toBeInTheDocument();
    expect(
      await screen.findByText('No food listings available yet. Check back soon!'),
    ).toBeInTheDocument();
    expect(await screen.findByText('No food available right now.')).toBeInTheDocument();
  });
});
