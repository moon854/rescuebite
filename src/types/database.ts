export type UserRole = 'customer' | 'seller' | 'admin';
export type AccountStatus = 'active' | 'suspended';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'info_requested';
export type ListingType = 'standard' | 'surprise_box';
export type ListingStatus = 'draft' | 'active' | 'paused' | 'sold_out' | 'expired' | 'removed';
export type PaymentMethod = 'cash_on_pickup' | 'jazzcash' | 'easypaisa' | 'online_payment';
export type PaymentStatus =
  | 'pending'
  | 'pending_configuration'
  | 'paid'
  | 'failed'
  | 'refunded'
  | 'partially_refunded';
export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'ready_for_pickup'
  | 'completed'
  | 'cancelled'
  | 'refunded';

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  avatar_url: string | null;
  avatar_path: string | null;
  address: string | null;
  city: string | null;
  area: string | null;
  role: UserRole;
  status: AccountStatus;
  created_at: string;
  updated_at: string;
}

export interface GalleryImageMeta {
  url: string;
  path: string;
}

export interface Business {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  category: string;
  description: string | null;
  email: string;
  phone: string;
  address: string;
  city: string;
  area: string | null;
  latitude: number | null;
  longitude: number | null;
  opening_hours: Record<string, string>;
  pickup_instructions: string | null;
  logo_url: string | null;
  logo_path: string | null;
  cover_url: string | null;
  cover_path: string | null;
  gallery_images: GalleryImageMeta[];
  approval_status: ApprovalStatus;
  approval_notes: string | null;
  is_active: boolean;
  average_rating: number;
  total_reviews: number;
  created_at: string;
  updated_at: string;
}

export interface BusinessDocument {
  id: string;
  business_id: string;
  document_type: 'business_license' | 'food_authority_cert' | 'cnic_copy' | 'tax_registration' | 'other';
  file_name: string;
  file_path: string;
  mime_type: string;
  file_size: number;
  status: 'pending' | 'verified' | 'rejected';
  reviewer_notes: string | null;
  uploaded_by: string;
  created_at: string;
}

export interface FoodCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon_name: string;
  display_order: number;
  is_active: boolean;
  created_at: string;
}

export interface FoodImage {
  id: string;
  listing_id: string;
  storage_path: string;
  public_url: string;
  is_primary: boolean;
  display_order: number;
  file_size: number;
  mime_type: string;
  uploaded_by: string;
  created_at: string;
}

export interface FlashDeal {
  id: string;
  listing_id: string;
  business_id: string;
  deal_title: string;
  flash_price_pkr: number;
  discount_percent: number;
  starts_at: string;
  ends_at: string;
  is_active: boolean;
  created_at: string;
}

export interface FoodBox {
  id: string;
  listing_id: string;
  business_id: string;
  box_name: string;
  contents_note: string;
  estimated_value_pkr: number;
  dietary_tags: string[];
  created_at: string;
}

export interface FoodListing {
  id: string;
  business_id: string;
  category_id: string;
  title: string;
  slug: string;
  description: string;
  listing_type: ListingType;
  original_price_pkr: number;
  discounted_price_pkr: number;
  discount_percent: number;
  quantity_total: number;
  quantity_available: number;
  ingredients: string;
  allergens: string[];
  storage_instructions: string;
  preparation_date: string;
  expiry_date: string;
  pickup_start_time: string;
  pickup_end_time: string;
  pickup_instructions: string | null;
  status: ListingStatus;
  is_safety_verified: boolean;
  created_at: string;
  updated_at: string;
  // Joined relations
  business?: Business;
  category?: FoodCategory;
  images?: FoodImage[];
  flash_deal?: FlashDeal | null;
  food_box?: FoodBox | null;
}

export interface OrderItem {
  id: string;
  order_id: string;
  listing_id: string;
  title_snapshot: string;
  image_url_snapshot: string | null;
  unit_original_price_pkr: number;
  unit_discounted_price_pkr: number;
  quantity: number;
  line_total_pkr: number;
  created_at: string;
}

export interface OrderPickup {
  id: string;
  order_id: string;
  pickup_code: string;
  status: 'pending' | 'verified' | 'expired' | 'cancelled';
  verified_by: string | null;
  verified_at: string | null;
  created_at: string;
}

export interface Order {
  id: string;
  order_number: string;
  customer_id: string;
  business_id: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  subtotal_pkr: number;
  service_fee_pkr: number;
  total_amount_pkr: number;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  order_status: OrderStatus;
  pickup_date: string;
  pickup_start_time: string;
  pickup_end_time: string;
  notes: string | null;
  cancellation_reason: string | null;
  cancelled_by: string | null;
  created_at: string;
  updated_at: string;
  business?: Business;
  items?: OrderItem[];
  pickup?: OrderPickup | null;
}

export interface PaymentRecord {
  id: string;
  order_id: string;
  customer_id: string;
  business_id: string;
  transaction_id: string;
  payment_method: PaymentMethod;
  amount_pkr: number;
  currency: string;
  status: 'pending' | 'pending_configuration' | 'verified' | 'failed' | 'refunded';
  gateway_response: Record<string, unknown>;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
  order?: Pick<Order, 'order_number' | 'customer_name' | 'order_status'>;
  business?: Pick<Business, 'name'>;
}

export interface RefundRecord {
  id: string;
  payment_id: string;
  order_id: string;
  requested_by: string;
  processed_by: string | null;
  amount_pkr: number;
  reason: string;
  status: 'requested' | 'approved' | 'rejected' | 'completed';
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Review {
  id: string;
  order_id: string;
  customer_id: string;
  business_id: string;
  listing_id: string | null;
  rating: number;
  comment: string;
  is_visible: boolean;
  created_at: string;
  customer_name?: string;
  customer_avatar_url?: string | null;
  business_name?: string;
  business_slug?: string;
}

export interface FavoriteRecord {
  id: string;
  customer_id: string;
  listing_id: string | null;
  business_id: string | null;
  favorite_type: 'listing' | 'business';
  created_at: string;
  listing?: FoodListing;
  business?: Business;
}

export interface NotificationRecord {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: 'order' | 'payment' | 'pickup' | 'review' | 'inventory' | 'approval' | 'complaint' | 'system' | 'info';
  reference_type: string | null;
  reference_id: string | null;
  is_read: boolean;
  created_at: string;
}

export interface ComplaintRecord {
  id: string;
  reporter_id: string;
  reported_user_id: string | null;
  business_id: string | null;
  listing_id: string | null;
  order_id: string | null;
  category: 'food_safety' | 'expired_food' | 'order_issue' | 'misleading_listing' | 'behavior' | 'other';
  subject: string;
  description: string;
  status: 'open' | 'investigating' | 'resolved' | 'dismissed';
  resolution_notes: string | null;
  resolved_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface PublicPlatformStats {
  meals_rescued: number;
  partner_businesses: number;
  happy_customers: number;
  active_listings: number;
  completed_orders: number;
  food_waste_kg_estimate: number;
}
