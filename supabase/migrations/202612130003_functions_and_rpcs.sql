-- RescueBite Database Triggers, Atomic RPCs, and Realtime Configuration

-- 1. Handle new user registration cleanly (never allows self-elevation to admin)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  v_account_type TEXT;
  v_role TEXT;
  v_full_name TEXT;
  v_phone TEXT;
  v_city TEXT;
  v_business_name TEXT;
  v_business_slug TEXT;
BEGIN
  v_account_type := COALESCE(NEW.raw_user_meta_data->>'account_type', 'customer');
  v_role := CASE WHEN v_account_type = 'seller' THEN 'seller' ELSE 'customer' END;
  v_full_name := COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''), split_part(NEW.email, '@', 1));
  v_phone := COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'phone'), ''), '+923000000000');
  v_city := COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'city'), ''), 'Islamabad');

  INSERT INTO public.profiles (id, full_name, email, phone, city, address, role, status)
  VALUES (
    NEW.id,
    v_full_name,
    NEW.email,
    v_phone,
    v_city,
    NEW.raw_user_meta_data->>'address',
    v_role,
    'active'
  )
  ON CONFLICT (id) DO NOTHING;

  IF v_role = 'seller' THEN
    v_business_name := COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'business_name'), ''), v_full_name || ' Kitchen');
    v_business_slug := lower(regexp_replace(v_business_name, '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(replace(NEW.id::text, '-', ''), 1, 6);

    INSERT INTO public.businesses (
      owner_id, name, slug, category, email, phone, address, city, area, approval_status
    )
    VALUES (
      NEW.id,
      v_business_name,
      v_business_slug,
      COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'business_category'), ''), 'Restaurant'),
      NEW.email,
      v_phone,
      COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'business_address'), ''), 'Pakistan'),
      v_city,
      NEW.raw_user_meta_data->>'area',
      'pending'
    )
    ON CONFLICT (owner_id) DO NOTHING;

    -- Notify all active admins about new business registration
    INSERT INTO public.notifications (user_id, title, message, type, reference_type, reference_id)
    SELECT id,
           'New Business Application',
           v_business_name || ' submitted a partner application awaiting verification.',
           'approval',
           'business',
           (SELECT b.id FROM public.businesses b WHERE b.owner_id = NEW.id LIMIT 1)
    FROM public.profiles
    WHERE role = 'admin' AND status = 'active';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 2. Prevent privilege escalation on profiles
CREATE OR REPLACE FUNCTION public.prevent_privilege_escalation()
RETURNS TRIGGER AS $$
BEGIN
  IF (NEW.role IS DISTINCT FROM OLD.role OR NEW.status IS DISTINCT FROM OLD.status) THEN
    IF NOT public.is_admin() THEN
      RAISE EXCEPTION 'Unauthorized: Only active administrators may change user role or account status.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trg_prevent_privilege_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_privilege_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_privilege_escalation();

-- 3. Sync business rating on review change
CREATE OR REPLACE FUNCTION public.sync_business_rating()
RETURNS TRIGGER AS $$
DECLARE
  v_business_id UUID;
BEGIN
  v_business_id := COALESCE(NEW.business_id, OLD.business_id);
  UPDATE public.businesses
  SET
    average_rating = COALESCE((
      SELECT ROUND(AVG(rating)::numeric, 2)
      FROM public.reviews
      WHERE business_id = v_business_id AND is_visible = true
    ), 0.00),
    total_reviews = (
      SELECT COUNT(*)
      FROM public.reviews
      WHERE business_id = v_business_id AND is_visible = true
    )
  WHERE id = v_business_id;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trg_sync_business_rating ON public.reviews;
CREATE TRIGGER trg_sync_business_rating
  AFTER INSERT OR UPDATE OR DELETE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.sync_business_rating();

-- 4. Automatic expiry check & deactivation
CREATE OR REPLACE FUNCTION public.deactivate_expired_listings()
RETURNS JSONB AS $$
DECLARE
  v_listings_count INTEGER;
  v_deals_count INTEGER;
BEGIN
  UPDATE public.food_listings
  SET status = 'expired'
  WHERE status IN ('active', 'paused')
    AND expiry_date <= timezone('utc', now());
  GET DIAGNOSTICS v_listings_count = ROW_COUNT;

  UPDATE public.flash_deals
  SET is_active = false
  WHERE is_active = true
    AND ends_at <= timezone('utc', now());
  GET DIAGNOSTICS v_deals_count = ROW_COUNT;

  RETURN jsonb_build_object(
    'expired_listings', v_listings_count,
    'expired_flash_deals', v_deals_count
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 5. Public platform stats (strictly real database counts, zero invented numbers)
CREATE OR REPLACE FUNCTION public.get_public_platform_stats()
RETURNS JSONB AS $$
DECLARE
  v_meals_rescued BIGINT;
  v_partner_businesses BIGINT;
  v_happy_customers BIGINT;
  v_active_listings BIGINT;
  v_completed_orders BIGINT;
BEGIN
  PERFORM public.deactivate_expired_listings();

  SELECT COALESCE(SUM(oi.quantity), 0)
  INTO v_meals_rescued
  FROM public.order_items oi
  JOIN public.orders o ON o.id = oi.order_id
  WHERE o.order_status = 'completed';

  SELECT COUNT(*)
  INTO v_partner_businesses
  FROM public.businesses
  WHERE approval_status = 'approved' AND is_active = true;

  SELECT COUNT(*)
  INTO v_happy_customers
  FROM public.profiles
  WHERE role = 'customer' AND status = 'active';

  SELECT COUNT(*)
  INTO v_active_listings
  FROM public.food_listings fl
  JOIN public.businesses b ON b.id = fl.business_id
  WHERE fl.status = 'active'
    AND fl.quantity_available > 0
    AND fl.expiry_date > timezone('utc', now())
    AND b.approval_status = 'approved'
    AND b.is_active = true;

  SELECT COUNT(*)
  INTO v_completed_orders
  FROM public.orders
  WHERE order_status = 'completed';

  RETURN jsonb_build_object(
    'meals_rescued', v_meals_rescued,
    'partner_businesses', v_partner_businesses,
    'happy_customers', v_happy_customers,
    'active_listings', v_active_listings,
    'completed_orders', v_completed_orders,
    'food_waste_kg_estimate', ROUND((v_meals_rescued * 0.45)::numeric, 1)
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 6. Atomic Multi-Business Checkout RPC (prevents overselling & enforces payment gateway rules)
CREATE OR REPLACE FUNCTION public.place_orders_from_cart(
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_customer_email TEXT,
  p_payment_method TEXT,
  p_notes TEXT DEFAULT NULL,
  p_items JSONB DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_customer_id UUID := auth.uid();
  v_profile_status TEXT;
  v_service_fee_rate NUMERIC := 0.05;
  v_gateway_configured BOOLEAN := false;
  v_gateway_settings JSONB;
  v_biz RECORD;
  v_item RECORD;
  v_listing RECORD;
  v_flash RECORD;
  v_unit_price NUMERIC(10, 2);
  v_subtotal NUMERIC(10, 2);
  v_service_fee NUMERIC(10, 2);
  v_total NUMERIC(10, 2);
  v_order_id UUID;
  v_order_number TEXT;
  v_pickup_code TEXT;
  v_txn_id TEXT;
  v_payment_status TEXT;
  v_pickup_start TIMESTAMPTZ;
  v_pickup_end TIMESTAMPTZ;
  v_primary_img TEXT;
  v_created_orders JSONB := '[]'::jsonb;
  v_item_count INTEGER := 0;
  v_cart_id UUID;
BEGIN
  IF v_customer_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to place an order.';
  END IF;

  SELECT status INTO v_profile_status FROM public.profiles WHERE id = v_customer_id;
  IF v_profile_status = 'suspended' THEN
    RAISE EXCEPTION 'Your account is currently suspended.';
  END IF;

  IF p_payment_method NOT IN ('cash_on_pickup', 'jazzcash', 'easypaisa', 'online_payment') THEN
    RAISE EXCEPTION 'Invalid payment method.';
  END IF;

  -- Expire stale listings first
  PERFORM public.deactivate_expired_listings();

  -- Load service fee & gateway config flags from platform_settings
  SELECT COALESCE((value->>'rate')::numeric, 0.05) INTO v_service_fee_rate
  FROM public.platform_settings WHERE key = 'service_fee_rate';

  SELECT value INTO v_gateway_settings
  FROM public.platform_settings WHERE key = 'payment_gateways_status';

  IF p_payment_method = 'cash_on_pickup' THEN
    v_payment_status := 'pending';
  ELSE
    v_gateway_configured := COALESCE((v_gateway_settings->>p_payment_method)::boolean, false);
    IF v_gateway_configured THEN
      v_payment_status := 'pending';
    ELSE
      v_payment_status := 'pending_configuration';
    END IF;
  END IF;

  -- Ensure items exist (either passed in p_items or from DB cart)
  CREATE TEMP TABLE tmp_checkout_items (
    listing_id UUID,
    quantity INTEGER
  ) ON COMMIT DROP;

  IF p_items IS NOT NULL AND jsonb_array_length(p_items) > 0 THEN
    INSERT INTO tmp_checkout_items (listing_id, quantity)
    SELECT (elem->>'listing_id')::uuid, (elem->>'quantity')::integer
    FROM jsonb_array_elements(p_items) AS elem;
  ELSE
    SELECT id INTO v_cart_id FROM public.carts WHERE customer_id = v_customer_id;
    IF v_cart_id IS NOT NULL THEN
      INSERT INTO tmp_checkout_items (listing_id, quantity)
      SELECT listing_id, quantity FROM public.cart_items WHERE cart_id = v_cart_id;
    END IF;
  END IF;

  SELECT COUNT(*) INTO v_item_count FROM tmp_checkout_items;
  IF v_item_count = 0 THEN
    RAISE EXCEPTION 'Your cart is empty.';
  END IF;

  -- Lock all involved food_listings in deterministic order to prevent race conditions / overselling
  FOR v_biz IN
    SELECT DISTINCT fl.business_id, b.name AS business_name, b.owner_id AS seller_id, b.approval_status, b.is_active
    FROM tmp_checkout_items t
    JOIN public.food_listings fl ON fl.id = t.listing_id
    JOIN public.businesses b ON b.id = fl.business_id
    ORDER BY fl.business_id
  LOOP
    IF v_biz.approval_status <> 'approved' OR v_biz.is_active = false THEN
      RAISE EXCEPTION 'Business "%" is not currently active for orders.', v_biz.business_name;
    END IF;

    v_subtotal := 0;
    v_pickup_start := NULL;
    v_pickup_end := NULL;

    -- Pre-validate each item for this business with row lock
    FOR v_item IN
      SELECT t.listing_id, t.quantity
      FROM tmp_checkout_items t
      JOIN public.food_listings fl ON fl.id = t.listing_id
      WHERE fl.business_id = v_biz.business_id
      ORDER BY t.listing_id
    LOOP
      IF v_item.quantity <= 0 THEN
        RAISE EXCEPTION 'Invalid item quantity.';
      END IF;

      SELECT * INTO v_listing
      FROM public.food_listings
      WHERE id = v_item.listing_id
      FOR UPDATE;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'Food listing not found.';
      END IF;

      IF v_listing.status <> 'active' THEN
        RAISE EXCEPTION '"%" is no longer available (status: %).', v_listing.title, v_listing.status;
      END IF;

      IF v_listing.expiry_date <= timezone('utc', now()) THEN
        UPDATE public.food_listings SET status = 'expired' WHERE id = v_listing.id;
        RAISE EXCEPTION '"%" has expired and cannot be purchased.', v_listing.title;
      END IF;

      IF v_listing.quantity_available < v_item.quantity THEN
        RAISE EXCEPTION 'Insufficient inventory for "%". Only % left.', v_listing.title, v_listing.quantity_available;
      END IF;

      -- Check active flash deal
      SELECT * INTO v_flash
      FROM public.flash_deals
      WHERE listing_id = v_listing.id
        AND is_active = true
        AND starts_at <= timezone('utc', now())
        AND ends_at > timezone('utc', now())
      ORDER BY created_at DESC LIMIT 1;

      v_unit_price := COALESCE(v_flash.flash_price_pkr, v_listing.discounted_price_pkr);
      v_subtotal := v_subtotal + (v_unit_price * v_item.quantity);

      IF v_pickup_start IS NULL OR v_listing.pickup_start_time > v_pickup_start THEN
        v_pickup_start := v_listing.pickup_start_time;
      END IF;
      IF v_pickup_end IS NULL OR v_listing.pickup_end_time < v_pickup_end THEN
        v_pickup_end := v_listing.pickup_end_time;
      END IF;
    END LOOP;

    IF v_pickup_end <= v_pickup_start THEN
      SELECT MIN(fl.pickup_start_time), MAX(fl.pickup_end_time)
      INTO v_pickup_start, v_pickup_end
      FROM tmp_checkout_items t
      JOIN public.food_listings fl ON fl.id = t.listing_id
      WHERE fl.business_id = v_biz.business_id;
    END IF;

    v_service_fee := ROUND((v_subtotal * v_service_fee_rate)::numeric, 2);
    v_total := v_subtotal + v_service_fee;
    v_order_number := 'RB-' || to_char(timezone('Asia/Karachi', now()), 'YYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
    v_pickup_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
    v_txn_id := 'TXN-' || to_char(timezone('Asia/Karachi', now()), 'YYMMDDHH24MI') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

    INSERT INTO public.orders (
      order_number, customer_id, business_id,
      customer_name, customer_phone, customer_email,
      subtotal_pkr, service_fee_pkr, total_amount_pkr,
      payment_method, payment_status, order_status,
      pickup_date, pickup_start_time, pickup_end_time, notes
    ) VALUES (
      v_order_number, v_customer_id, v_biz.business_id,
      p_customer_name, p_customer_phone, p_customer_email,
      v_subtotal, v_service_fee, v_total,
      p_payment_method, v_payment_status, 'pending',
      (v_pickup_start AT TIME ZONE 'Asia/Karachi')::date, v_pickup_start, v_pickup_end, p_notes
    ) RETURNING id INTO v_order_id;

    -- Insert order items & decrement inventory
    FOR v_item IN
      SELECT t.listing_id, t.quantity
      FROM tmp_checkout_items t
      JOIN public.food_listings fl ON fl.id = t.listing_id
      WHERE fl.business_id = v_biz.business_id
    LOOP
      SELECT * INTO v_listing FROM public.food_listings WHERE id = v_item.listing_id;
      SELECT * INTO v_flash
      FROM public.flash_deals
      WHERE listing_id = v_listing.id AND is_active = true AND starts_at <= timezone('utc', now()) AND ends_at > timezone('utc', now())
      ORDER BY created_at DESC LIMIT 1;

      v_unit_price := COALESCE(v_flash.flash_price_pkr, v_listing.discounted_price_pkr);

      SELECT public_url INTO v_primary_img
      FROM public.food_images
      WHERE listing_id = v_listing.id
      ORDER BY is_primary DESC, display_order ASC
      LIMIT 1;

      INSERT INTO public.order_items (
        order_id, listing_id, title_snapshot, image_url_snapshot,
        unit_original_price_pkr, unit_discounted_price_pkr, quantity, line_total_pkr
      ) VALUES (
        v_order_id, v_listing.id, v_listing.title, v_primary_img,
        v_listing.original_price_pkr, v_unit_price, v_item.quantity, (v_unit_price * v_item.quantity)
      );

      UPDATE public.food_listings
      SET
        quantity_available = quantity_available - v_item.quantity,
        status = CASE WHEN (quantity_available - v_item.quantity) <= 0 THEN 'sold_out' ELSE status END
      WHERE id = v_listing.id;

      -- Low stock alert for seller when remaining <= 3
      IF (v_listing.quantity_available - v_item.quantity) <= 3 THEN
        INSERT INTO public.notifications (user_id, title, message, type, reference_type, reference_id)
        VALUES (
          v_biz.seller_id,
          'Low Stock Alert',
          '"' || v_listing.title || '" has only ' || GREATEST(0, v_listing.quantity_available - v_item.quantity) || ' unit(s) remaining.',
          'inventory',
          'food_listing',
          v_listing.id
        );
      END IF;
    END LOOP;

    -- Create pickup verification code record
    INSERT INTO public.order_pickups (order_id, pickup_code, status)
    VALUES (v_order_id, v_pickup_code, 'pending');

    -- Create payment record
    INSERT INTO public.payments (
      order_id, customer_id, business_id, transaction_id, payment_method, amount_pkr, status, gateway_response
    ) VALUES (
      v_order_id, v_customer_id, v_biz.business_id, v_txn_id, p_payment_method, v_total,
      CASE WHEN v_payment_status = 'pending_configuration' THEN 'pending_configuration' ELSE 'pending' END,
      jsonb_build_object(
        'mode', p_payment_method,
        'gateway_configured', CASE WHEN p_payment_method = 'cash_on_pickup' THEN true ELSE v_gateway_configured END
      )
    );

    -- Notify customer & seller
    INSERT INTO public.notifications (user_id, title, message, type, reference_type, reference_id)
    VALUES
      (v_customer_id, 'Order Placed (' || v_order_number || ')', 'Your rescue order with ' || v_biz.business_name || ' has been received. Pickup code: ' || v_pickup_code, 'order', 'order', v_order_id),
      (v_biz.seller_id, 'New Order Received (' || v_order_number || ')', p_customer_name || ' placed a rescue order worth Rs. ' || v_total || '.', 'order', 'order', v_order_id);

    v_created_orders := v_created_orders || jsonb_build_object(
      'order_id', v_order_id,
      'order_number', v_order_number,
      'business_id', v_biz.business_id,
      'business_name', v_biz.business_name,
      'total_amount_pkr', v_total,
      'pickup_code', v_pickup_code,
      'payment_status', v_payment_status,
      'transaction_id', v_txn_id
    );
  END LOOP;

  -- Clear database cart
  IF v_cart_id IS NOT NULL THEN
    DELETE FROM public.cart_items WHERE cart_id = v_cart_id;
  ELSE
    DELETE FROM public.cart_items
    WHERE cart_id IN (SELECT id FROM public.carts WHERE customer_id = v_customer_id);
  END IF;

  RETURN jsonb_build_object('orders', v_created_orders);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 7. Seller Order Status Transition + Pickup Verification RPC
CREATE OR REPLACE FUNCTION public.seller_update_order_status(
  p_order_id UUID,
  p_new_status TEXT,
  p_pickup_code TEXT DEFAULT NULL,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_order RECORD;
  v_pickup RECORD;
  v_item RECORD;
  v_valid BOOLEAN := false;
BEGIN
  SELECT o.*, b.owner_id AS seller_id, b.name AS business_name
  INTO v_order
  FROM public.orders o
  JOIN public.businesses b ON b.id = o.business_id
  WHERE o.id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found.';
  END IF;

  IF v_order.seller_id <> auth.uid() AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: You do not own this order.';
  END IF;

  -- Prevent duplicate completion or transitions out of terminal states
  IF v_order.order_status IN ('completed', 'cancelled', 'refunded') THEN
    RAISE EXCEPTION 'Order is already in terminal state: %.', v_order.order_status;
  END IF;

  -- Validate allowed state transitions
  v_valid := CASE
    WHEN v_order.order_status = 'pending' AND p_new_status IN ('confirmed', 'cancelled') THEN true
    WHEN v_order.order_status = 'confirmed' AND p_new_status IN ('preparing', 'ready_for_pickup', 'cancelled') THEN true
    WHEN v_order.order_status = 'preparing' AND p_new_status IN ('ready_for_pickup', 'cancelled') THEN true
    WHEN v_order.order_status = 'ready_for_pickup' AND p_new_status IN ('completed', 'cancelled') THEN true
    ELSE false
  END;

  IF NOT v_valid THEN
    RAISE EXCEPTION 'Invalid order status transition from "%" to "%".', v_order.order_status, p_new_status;
  END IF;

  IF p_new_status = 'completed' THEN
    SELECT * INTO v_pickup FROM public.order_pickups WHERE order_id = p_order_id FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Pickup verification record missing.';
    END IF;
    IF v_pickup.status = 'verified' THEN
      RAISE EXCEPTION 'Pickup code has already been verified.';
    END IF;
    IF upper(trim(COALESCE(p_pickup_code, ''))) <> upper(v_pickup.pickup_code) THEN
      RAISE EXCEPTION 'Invalid pickup verification code.';
    END IF;

    UPDATE public.order_pickups
    SET status = 'verified', verified_by = auth.uid(), verified_at = timezone('utc', now())
    WHERE id = v_pickup.id;

    -- For cash_on_pickup, collecting cash on verified pickup marks payment verified
    IF v_order.payment_method = 'cash_on_pickup' THEN
      UPDATE public.orders SET payment_status = 'paid' WHERE id = p_order_id;
      UPDATE public.payments
      SET status = 'verified', verified_at = timezone('utc', now())
      WHERE order_id = p_order_id;
    END IF;
  END IF;

  IF p_new_status = 'cancelled' THEN
    -- Restore inventory
    FOR v_item IN SELECT listing_id, quantity FROM public.order_items WHERE order_id = p_order_id LOOP
      UPDATE public.food_listings
      SET
        quantity_available = quantity_available + v_item.quantity,
        status = CASE WHEN status = 'sold_out' AND expiry_date > timezone('utc', now()) THEN 'active' ELSE status END
      WHERE id = v_item.listing_id;
    END LOOP;

    UPDATE public.order_pickups SET status = 'cancelled' WHERE order_id = p_order_id;
  END IF;

  UPDATE public.orders
  SET
    order_status = p_new_status,
    cancellation_reason = CASE WHEN p_new_status = 'cancelled' THEN COALESCE(p_reason, 'Rejected/cancelled by seller') ELSE cancellation_reason END,
    cancelled_by = CASE WHEN p_new_status = 'cancelled' THEN auth.uid() ELSE cancelled_by END
  WHERE id = p_order_id;

  INSERT INTO public.notifications (user_id, title, message, type, reference_type, reference_id)
  VALUES (
    v_order.customer_id,
    'Order ' || initcap(replace(p_new_status, '_', ' ')),
    'Order ' || v_order.order_number || ' from ' || v_order.business_name || ' is now ' || replace(p_new_status, '_', ' ') || '.',
    CASE WHEN p_new_status = 'completed' THEN 'pickup' ELSE 'order' END,
    'order',
    p_order_id
  );

  RETURN jsonb_build_object('order_id', p_order_id, 'order_status', p_new_status);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 8. Customer Order Cancellation RPC
CREATE OR REPLACE FUNCTION public.customer_cancel_order(
  p_order_id UUID,
  p_reason TEXT DEFAULT 'Cancelled by customer'
)
RETURNS JSONB AS $$
DECLARE
  v_order RECORD;
  v_item RECORD;
  v_payment RECORD;
BEGIN
  SELECT o.*, b.owner_id AS seller_id
  INTO v_order
  FROM public.orders o
  JOIN public.businesses b ON b.id = o.business_id
  WHERE o.id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found.';
  END IF;

  IF v_order.customer_id <> auth.uid() THEN
    RAISE EXCEPTION 'Unauthorized.';
  END IF;

  IF v_order.order_status NOT IN ('pending', 'confirmed') THEN
    RAISE EXCEPTION 'Orders in "%" status can no longer be cancelled directly. Please contact support.', v_order.order_status;
  END IF;

  FOR v_item IN SELECT listing_id, quantity FROM public.order_items WHERE order_id = p_order_id LOOP
    UPDATE public.food_listings
    SET
      quantity_available = quantity_available + v_item.quantity,
      status = CASE WHEN status = 'sold_out' AND expiry_date > timezone('utc', now()) THEN 'active' ELSE status END
    WHERE id = v_item.listing_id;
  END LOOP;

  UPDATE public.order_pickups SET status = 'cancelled' WHERE order_id = p_order_id;

  UPDATE public.orders
  SET order_status = 'cancelled', cancellation_reason = p_reason, cancelled_by = auth.uid()
  WHERE id = p_order_id;

  SELECT * INTO v_payment FROM public.payments WHERE order_id = p_order_id LIMIT 1;
  IF FOUND AND v_payment.status = 'verified' THEN
    INSERT INTO public.refunds (payment_id, order_id, requested_by, amount_pkr, reason, status)
    VALUES (v_payment.id, p_order_id, auth.uid(), v_payment.amount_pkr, p_reason, 'requested');
  END IF;

  INSERT INTO public.notifications (user_id, title, message, type, reference_type, reference_id)
  VALUES
    (v_order.seller_id, 'Order Cancelled (' || v_order.order_number || ')', 'Customer cancelled order ' || v_order.order_number || '. Inventory has been restored.', 'order', 'order', p_order_id),
    (auth.uid(), 'Order Cancelled (' || v_order.order_number || ')', 'Your order ' || v_order.order_number || ' has been cancelled.', 'order', 'order', p_order_id);

  RETURN jsonb_build_object('order_id', p_order_id, 'order_status', 'cancelled');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 9. Admin Business Approval RPC
CREATE OR REPLACE FUNCTION public.admin_review_business(
  p_business_id UUID,
  p_decision TEXT,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_biz RECORD;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: Admin access required.';
  END IF;

  IF p_decision NOT IN ('approved', 'rejected', 'info_requested') THEN
    RAISE EXCEPTION 'Invalid approval decision.';
  END IF;

  SELECT * INTO v_biz FROM public.businesses WHERE id = p_business_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Business not found.';
  END IF;

  UPDATE public.businesses
  SET approval_status = p_decision, approval_notes = p_notes
  WHERE id = p_business_id;

  INSERT INTO public.notifications (user_id, title, message, type, reference_type, reference_id)
  VALUES (
    v_biz.owner_id,
    'Business Application ' || initcap(replace(p_decision, '_', ' ')),
    CASE
      WHEN p_decision = 'approved' THEN 'Congratulations! "' || v_biz.name || '" has been approved and is now live on RescueBite.'
      WHEN p_decision = 'rejected' THEN 'Your application for "' || v_biz.name || '" was rejected. Reason: ' || COALESCE(p_notes, 'Please contact support.')
      ELSE 'Additional information requested for "' || v_biz.name || '": ' || COALESCE(p_notes, 'Please check your business profile.')
    END,
    'approval',
    'business',
    p_business_id
  );

  RETURN jsonb_build_object('business_id', p_business_id, 'approval_status', p_decision);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Enable Supabase Realtime on live tables
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.food_listings;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;
END $$;
