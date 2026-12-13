-- RescueBite Row Level Security (RLS) & Storage Buckets
-- Enforces strict role-based access control across all 22 tables and 5 storage buckets.

-- Helper functions for RLS (SECURITY DEFINER to avoid infinite recursion on profiles)
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin' AND status = 'active'
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.owns_business(target_business_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.businesses
    WHERE id = target_business_id AND owner_id = auth.uid()
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

-- Enable RLS on all 22 tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_pickups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flash_deals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_boxes ENABLE ROW LEVEL SECURITY;

-- 1. profiles
CREATE POLICY "Users can read own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin());

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id OR public.is_admin())
  WITH CHECK (auth.uid() = id OR public.is_admin());

CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id AND role IN ('customer', 'seller'));

-- Safe public view for reviewer display names (never exposes email/phone/address)
CREATE OR REPLACE VIEW public.public_reviews_view AS
SELECT
  r.id,
  r.order_id,
  r.customer_id,
  r.business_id,
  r.listing_id,
  r.rating,
  r.comment,
  r.is_visible,
  r.created_at,
  p.full_name AS customer_name,
  p.avatar_url AS customer_avatar_url,
  b.name AS business_name,
  b.slug AS business_slug
FROM public.reviews r
JOIN public.profiles p ON p.id = r.customer_id
JOIN public.businesses b ON b.id = r.business_id
WHERE r.is_visible = true AND b.approval_status = 'approved';

-- 2. businesses
CREATE POLICY "Public can view approved active businesses"
  ON public.businesses FOR SELECT
  USING (
    (approval_status = 'approved' AND is_active = true)
    OR owner_id = auth.uid()
    OR public.is_admin()
  );

CREATE POLICY "Sellers can create their own business"
  ON public.businesses FOR INSERT
  WITH CHECK (owner_id = auth.uid() AND approval_status = 'pending');

CREATE POLICY "Owners and admins can update business"
  ON public.businesses FOR UPDATE
  USING (owner_id = auth.uid() OR public.is_admin())
  WITH CHECK (owner_id = auth.uid() OR public.is_admin());

-- 3. business_documents (strictly private: owner & admin only)
CREATE POLICY "Owner and admin can view business documents"
  ON public.business_documents FOR SELECT
  USING (public.owns_business(business_id) OR public.is_admin());

CREATE POLICY "Owner can upload business documents"
  ON public.business_documents FOR INSERT
  WITH CHECK (public.owns_business(business_id) AND uploaded_by = auth.uid());

CREATE POLICY "Owner and admin can update business documents"
  ON public.business_documents FOR UPDATE
  USING (public.owns_business(business_id) OR public.is_admin());

CREATE POLICY "Owner can delete pending business documents"
  ON public.business_documents FOR DELETE
  USING (public.owns_business(business_id) OR public.is_admin());

-- 4. food_categories
CREATE POLICY "Anyone can view active categories"
  ON public.food_categories FOR SELECT
  USING (is_active = true OR public.is_admin());

CREATE POLICY "Admins can manage categories"
  ON public.food_categories FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 5. food_listings
CREATE POLICY "Public can view active non-expired listings of approved businesses"
  ON public.food_listings FOR SELECT
  USING (
    (
      status = 'active'
      AND expiry_date > timezone('utc', now())
      AND EXISTS (
        SELECT 1 FROM public.businesses b
        WHERE b.id = business_id AND b.approval_status = 'approved' AND b.is_active = true
      )
    )
    OR public.owns_business(business_id)
    OR public.is_admin()
  );

CREATE POLICY "Sellers can insert listings for own business"
  ON public.food_listings FOR INSERT
  WITH CHECK (public.owns_business(business_id));

CREATE POLICY "Sellers and admins can update listings"
  ON public.food_listings FOR UPDATE
  USING (public.owns_business(business_id) OR public.is_admin())
  WITH CHECK (public.owns_business(business_id) OR public.is_admin());

CREATE POLICY "Sellers and admins can delete listings"
  ON public.food_listings FOR DELETE
  USING (public.owns_business(business_id) OR public.is_admin());

-- 6. food_images
CREATE POLICY "Anyone can view food images for visible listings"
  ON public.food_images FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.food_listings fl
      WHERE fl.id = listing_id
    )
  );

CREATE POLICY "Sellers can manage images for own listings"
  ON public.food_images FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.food_listings fl
      WHERE fl.id = listing_id AND (public.owns_business(fl.business_id) OR public.is_admin())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.food_listings fl
      WHERE fl.id = listing_id AND (public.owns_business(fl.business_id) OR public.is_admin())
    )
  );

-- 7. carts
CREATE POLICY "Customers manage own cart"
  ON public.carts FOR ALL
  USING (customer_id = auth.uid())
  WITH CHECK (customer_id = auth.uid());

-- 8. cart_items
CREATE POLICY "Customers manage own cart items"
  ON public.cart_items FOR ALL
  USING (
    EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.customer_id = auth.uid())
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.customer_id = auth.uid())
  );

-- 9. orders
CREATE POLICY "Customers, sellers, and admins view relevant orders"
  ON public.orders FOR SELECT
  USING (
    customer_id = auth.uid()
    OR public.owns_business(business_id)
    OR public.is_admin()
  );

CREATE POLICY "Customers can create own orders"
  ON public.orders FOR INSERT
  WITH CHECK (customer_id = auth.uid());

CREATE POLICY "Relevant parties can update orders"
  ON public.orders FOR UPDATE
  USING (
    customer_id = auth.uid()
    OR public.owns_business(business_id)
    OR public.is_admin()
  );

-- 10. order_items
CREATE POLICY "Order items follow order access"
  ON public.order_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND (o.customer_id = auth.uid() OR public.owns_business(o.business_id) OR public.is_admin())
    )
  );

-- 11. order_pickups
CREATE POLICY "Pickups follow order access"
  ON public.order_pickups FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND (o.customer_id = auth.uid() OR public.owns_business(o.business_id) OR public.is_admin())
    )
  );

-- 12. payments
CREATE POLICY "Payments visible to customer, seller, and admin"
  ON public.payments FOR SELECT
  USING (
    customer_id = auth.uid()
    OR public.owns_business(business_id)
    OR public.is_admin()
  );

CREATE POLICY "Admins can update payments"
  ON public.payments FOR UPDATE
  USING (public.is_admin());

-- 13. refunds
CREATE POLICY "Refunds visible to requester, seller, and admin"
  ON public.refunds FOR SELECT
  USING (
    requested_by = auth.uid()
    OR public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND public.owns_business(o.business_id)
    )
  );

CREATE POLICY "Customers can request refunds on own orders"
  ON public.refunds FOR INSERT
  WITH CHECK (requested_by = auth.uid());

CREATE POLICY "Admins can process refunds"
  ON public.refunds FOR UPDATE
  USING (public.is_admin());

-- 14. reviews
CREATE POLICY "Public can view visible reviews"
  ON public.reviews FOR SELECT
  USING (is_visible = true OR customer_id = auth.uid() OR public.owns_business(business_id) OR public.is_admin());

CREATE POLICY "Customers can review completed orders"
  ON public.reviews FOR INSERT
  WITH CHECK (
    customer_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND o.customer_id = auth.uid() AND o.order_status = 'completed'
    )
  );

CREATE POLICY "Customers and admins can update reviews"
  ON public.reviews FOR UPDATE
  USING (customer_id = auth.uid() OR public.is_admin());

-- 15. favorites
CREATE POLICY "Users manage own favorites"
  ON public.favorites FOR ALL
  USING (customer_id = auth.uid())
  WITH CHECK (customer_id = auth.uid());

-- 16. notifications
CREATE POLICY "Users view and update own notifications"
  ON public.notifications FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "Users mark own notifications read"
  ON public.notifications FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- 17. complaints
CREATE POLICY "Reporters and admins view complaints"
  ON public.complaints FOR SELECT
  USING (reporter_id = auth.uid() OR public.is_admin());

CREATE POLICY "Authenticated users can submit complaints"
  ON public.complaints FOR INSERT
  WITH CHECK (reporter_id = auth.uid());

CREATE POLICY "Admins can manage complaints"
  ON public.complaints FOR UPDATE
  USING (public.is_admin());

-- 18. contact_messages
CREATE POLICY "Anyone can send contact message"
  ON public.contact_messages FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Admins can view and update contact messages"
  ON public.contact_messages FOR ALL
  USING (public.is_admin());

-- 19. newsletter_subscribers
CREATE POLICY "Anyone can subscribe to newsletter"
  ON public.newsletter_subscribers FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Admins can view newsletter subscribers"
  ON public.newsletter_subscribers FOR SELECT
  USING (public.is_admin());

-- 20. platform_settings
CREATE POLICY "Public can read safe platform settings"
  ON public.platform_settings FOR SELECT
  USING (true);

CREATE POLICY "Admins manage platform settings"
  ON public.platform_settings FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 21. flash_deals
CREATE POLICY "Public can view active flash deals"
  ON public.flash_deals FOR SELECT
  USING (
    (is_active = true AND ends_at > timezone('utc', now()))
    OR public.owns_business(business_id)
    OR public.is_admin()
  );

CREATE POLICY "Sellers manage own flash deals"
  ON public.flash_deals FOR ALL
  USING (public.owns_business(business_id) OR public.is_admin())
  WITH CHECK (public.owns_business(business_id) OR public.is_admin());

-- 22. food_boxes
CREATE POLICY "Public can view food box metadata"
  ON public.food_boxes FOR SELECT
  USING (true);

CREATE POLICY "Sellers manage own food box metadata"
  ON public.food_boxes FOR ALL
  USING (public.owns_business(business_id) OR public.is_admin())
  WITH CHECK (public.owns_business(business_id) OR public.is_admin());

-- ============================================================
-- SUPABASE STORAGE BUCKETS & POLICIES
-- ============================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('food-images', 'food-images', true, 5242880, ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/webp']),
  ('business-logos', 'business-logos', true, 5242880, ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/webp']),
  ('business-covers', 'business-covers', true, 5242880, ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/webp']),
  ('profile-images', 'profile-images', true, 5242880, ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/webp']),
  ('business-documents', 'business-documents', false, 10485760, ARRAY['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

-- Public read for public image buckets
CREATE POLICY "Public read for public media buckets"
  ON storage.objects FOR SELECT
  USING (bucket_id IN ('food-images', 'business-logos', 'business-covers', 'profile-images'));

-- Owner upload/update/delete for public media buckets (path starts with auth.uid())
CREATE POLICY "Authenticated users upload own media"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id IN ('food-images', 'business-logos', 'business-covers', 'profile-images', 'business-documents')
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Users update own media"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING ((storage.foldername(name))[1] = auth.uid()::text OR public.is_admin());

CREATE POLICY "Users delete own media"
  ON storage.objects FOR DELETE
  TO authenticated
  USING ((storage.foldername(name))[1] = auth.uid()::text OR public.is_admin());

-- Private read for business-documents (only uploader or admin)
CREATE POLICY "Only owner and admin read business documents"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'business-documents'
    AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_admin())
  );
