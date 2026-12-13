-- RescueBite Reference Categories & Platform Settings
-- IMPORTANT: Contains ONLY structural categories and configuration defaults.
-- Zero sample businesses, zero sample food listings, zero sample orders, zero sample users.

INSERT INTO public.food_categories (name, slug, description, icon_name, display_order)
VALUES
  ('Bakery', 'bakery', 'Fresh artisan breads, croissants, buns, and baked goods.', 'Croissant', 1),
  ('Meals', 'meals', 'Wholesome home-style and restaurant cooked meals.', 'Utensils', 2),
  ('Fast Food', 'fast-food', 'Burgers, wraps, sandwiches, and quick bites.', 'Sandwich', 3),
  ('Pizza', 'pizza', 'Wood-fired and oven-baked pizzas and slices.', 'Pizza', 4),
  ('Desserts', 'desserts', 'Cakes, pastries, mithai, and sweet treats.', 'CakeSlice', 5),
  ('Beverages', 'beverages', 'Fresh juices, specialty coffees, and drinks.', 'Coffee', 6),
  ('Grocery', 'grocery', 'Pantry staples, dairy, and packaged groceries.', 'ShoppingBag', 7),
  ('Fruits', 'fruits', 'Fresh seasonal fruits from local markets and grocers.', 'Apple', 8),
  ('Vegetables', 'vegetables', 'Farm-fresh surplus vegetables and greens.', 'Carrot', 9),
  ('Surprise Food Boxes', 'surprise-food-boxes', 'Curated mystery bags of fresh daily surplus at steep discounts.', 'Package', 10)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.platform_settings (key, value, description)
VALUES
  ('service_fee_rate', '{"rate": 0.05, "label": "5% Platform Rescue Fee"}'::jsonb, 'Service fee applied to food rescue orders.'),
  ('max_upload_size_mb', '{"food_images": 5, "business_media": 5, "business_documents": 10}'::jsonb, 'Maximum upload file sizes in megabytes.'),
  ('payment_gateways_status', '{"cash_on_pickup": true, "jazzcash": false, "easypaisa": false, "online_payment": false}'::jsonb, 'Gateway configuration status. Online gateways remain pending configuration until server credentials are provided.'),
  ('supported_cities', '["Islamabad", "Rawalpindi", "Lahore", "Karachi", "Faisalabad", "Multan", "Peshawar", "Gujranwala", "Sialkot", "Other"]'::jsonb, 'Supported cities in Pakistan.')
ON CONFLICT (key) DO NOTHING;
