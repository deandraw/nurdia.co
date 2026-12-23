-- ============================================================================
-- NURDIA.CO — PHASE 3.5: OWNER CRUD RPC IMPLEMENTATION
-- Implements Owner-only SECURITY DEFINER RPC functions for:
--   - Categories (create, update, safe delete)
--   - Products (create, update, deactivate/reactivate)
--   - Customers (create, update, safe delete)
--   - Draft Orders & Order Items (create, update, upsert item, remove item, delete draft)
--   - Draft Stock Transfers & Transfer Items (create, update, upsert item, remove item, delete draft)
--
-- IMPORTANT:
-- - Previous migrations (20261222000100 through 20261222000700) are preserved intact.
-- - Do NOT apply to live Supabase without explicit review and approval.
-- - Direct authenticated INSERT/UPDATE/DELETE grants remain revoked on all tables.
-- - Draft order and draft transfer RPCs NEVER modify physical or reserved inventory.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. CATEGORIES (OWNER ONLY)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.rpc_create_category(
  p_name TEXT,
  p_description TEXT DEFAULT NULL
)
RETURNS public.categories
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_profile public.profiles;
  v_clean_name TEXT;
  v_clean_desc TEXT;
  v_category public.categories;
BEGIN
  v_profile := public._require_profile(ARRAY['owner']::public.user_role[]);
  v_clean_name := btrim(COALESCE(p_name, ''));
  v_clean_desc := NULLIF(btrim(COALESCE(p_description, '')), '');

  IF v_clean_name = '' THEN
    RAISE EXCEPTION 'Category name is required.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.categories c WHERE lower(c.name) = lower(v_clean_name)
  ) THEN
    RAISE EXCEPTION 'Category "%" already exists.', v_clean_name;
  END IF;

  INSERT INTO public.categories (name, description)
  VALUES (v_clean_name, v_clean_desc)
  RETURNING * INTO v_category;

  INSERT INTO public.activity_logs (
    actor_id, action, entity_type, entity_id, description, metadata
  ) VALUES (
    v_profile.id,
    'category_created',
    'category',
    v_category.id,
    'Created category ' || v_category.name,
    jsonb_build_object('name', v_category.name)
  );

  RETURN v_category;
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_update_category(
  p_category_id UUID,
  p_name TEXT,
  p_description TEXT DEFAULT NULL
)
RETURNS public.categories
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_profile public.profiles;
  v_clean_name TEXT;
  v_clean_desc TEXT;
  v_category public.categories;
BEGIN
  v_profile := public._require_profile(ARRAY['owner']::public.user_role[]);
  v_clean_name := btrim(COALESCE(p_name, ''));
  v_clean_desc := NULLIF(btrim(COALESCE(p_description, '')), '');

  IF v_clean_name = '' THEN
    RAISE EXCEPTION 'Category name is required.';
  END IF;

  SELECT * INTO v_category
  FROM public.categories
  WHERE id = p_category_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Category % not found.', p_category_id;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.categories c
    WHERE c.id <> p_category_id
      AND lower(c.name) = lower(v_clean_name)
  ) THEN
    RAISE EXCEPTION 'Category "%" already exists.', v_clean_name;
  END IF;

  UPDATE public.categories
  SET name = v_clean_name,
      description = v_clean_desc
  WHERE id = p_category_id
  RETURNING * INTO v_category;

  INSERT INTO public.activity_logs (
    actor_id, action, entity_type, entity_id, description, metadata
  ) VALUES (
    v_profile.id,
    'category_updated',
    'category',
    v_category.id,
    'Updated category ' || v_category.name,
    jsonb_build_object('name', v_category.name)
  );

  RETURN v_category;
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_delete_category(
  p_category_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_profile public.profiles;
  v_category public.categories;
BEGIN
  v_profile := public._require_profile(ARRAY['owner']::public.user_role[]);

  SELECT * INTO v_category
  FROM public.categories
  WHERE id = p_category_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Category % not found.', p_category_id;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.products p WHERE p.category_id = p_category_id
  ) THEN
    RAISE EXCEPTION
      'Cannot delete category "%" because products still reference it.',
      v_category.name;
  END IF;

  DELETE FROM public.categories WHERE id = p_category_id;

  INSERT INTO public.activity_logs (
    actor_id, action, entity_type, entity_id, description, metadata
  ) VALUES (
    v_profile.id,
    'category_deleted',
    'category',
    p_category_id,
    'Deleted category ' || v_category.name,
    jsonb_build_object('name', v_category.name)
  );

  RETURN TRUE;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. PRODUCTS (OWNER ONLY)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.rpc_create_product(
  p_category_id UUID,
  p_name TEXT,
  p_sku TEXT,
  p_variant_name TEXT DEFAULT NULL,
  p_description TEXT DEFAULT NULL,
  p_purchase_price NUMERIC DEFAULT NULL,
  p_selling_price NUMERIC DEFAULT 0,
  p_image_path TEXT DEFAULT NULL
)
RETURNS public.products
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_profile public.profiles;
  v_clean_name TEXT;
  v_clean_sku TEXT;
  v_clean_variant TEXT;
  v_clean_desc TEXT;
  v_clean_img TEXT;
  v_product public.products;
BEGIN
  v_profile := public._require_profile(ARRAY['owner']::public.user_role[]);

  v_clean_name := btrim(COALESCE(p_name, ''));
  v_clean_sku := upper(btrim(COALESCE(p_sku, '')));
  v_clean_variant := NULLIF(btrim(COALESCE(p_variant_name, '')), '');
  v_clean_desc := NULLIF(btrim(COALESCE(p_description, '')), '');
  v_clean_img := NULLIF(btrim(COALESCE(p_image_path, '')), '');

  IF v_clean_name = '' THEN
    RAISE EXCEPTION 'Product name is required.';
  END IF;

  IF v_clean_sku = '' THEN
    RAISE EXCEPTION 'Product SKU is required.';
  END IF;

  IF p_selling_price IS NULL OR p_selling_price < 0 THEN
    RAISE EXCEPTION 'Selling price must be non-negative.';
  END IF;

  IF p_purchase_price IS NOT NULL AND p_purchase_price < 0 THEN
    RAISE EXCEPTION 'Purchase price cannot be negative.';
  END IF;

  PERFORM 1 FROM public.categories WHERE id = p_category_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Category % not found.', p_category_id;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.products p WHERE upper(p.sku) = v_clean_sku
  ) THEN
    RAISE EXCEPTION 'Product SKU "%" already exists.', v_clean_sku;
  END IF;

  INSERT INTO public.products (
    category_id,
    name,
    sku,
    variant_name,
    description,
    purchase_price,
    selling_price,
    image_path,
    is_active
  )
  VALUES (
    p_category_id,
    v_clean_name,
    v_clean_sku,
    v_clean_variant,
    v_clean_desc,
    p_purchase_price,
    p_selling_price,
    v_clean_img,
    TRUE
  )
  RETURNING * INTO v_product;

  INSERT INTO public.activity_logs (
    actor_id, action, entity_type, entity_id, description, metadata
  ) VALUES (
    v_profile.id,
    'product_created',
    'product',
    v_product.id,
    'Created product ' || v_product.name || ' (' || v_product.sku || ')',
    jsonb_build_object('sku', v_product.sku, 'name', v_product.name)
  );

  RETURN v_product;
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_update_product(
  p_product_id UUID,
  p_category_id UUID,
  p_name TEXT,
  p_sku TEXT,
  p_variant_name TEXT DEFAULT NULL,
  p_description TEXT DEFAULT NULL,
  p_purchase_price NUMERIC DEFAULT NULL,
  p_selling_price NUMERIC DEFAULT 0,
  p_image_path TEXT DEFAULT NULL
)
RETURNS public.products
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_profile public.profiles;
  v_clean_name TEXT;
  v_clean_sku TEXT;
  v_clean_variant TEXT;
  v_clean_desc TEXT;
  v_clean_img TEXT;
  v_product public.products;
BEGIN
  v_profile := public._require_profile(ARRAY['owner']::public.user_role[]);

  v_clean_name := btrim(COALESCE(p_name, ''));
  v_clean_sku := upper(btrim(COALESCE(p_sku, '')));
  v_clean_variant := NULLIF(btrim(COALESCE(p_variant_name, '')), '');
  v_clean_desc := NULLIF(btrim(COALESCE(p_description, '')), '');
  v_clean_img := NULLIF(btrim(COALESCE(p_image_path, '')), '');

  IF v_clean_name = '' THEN
    RAISE EXCEPTION 'Product name is required.';
  END IF;

  IF v_clean_sku = '' THEN
    RAISE EXCEPTION 'Product SKU is required.';
  END IF;

  IF p_selling_price IS NULL OR p_selling_price < 0 THEN
    RAISE EXCEPTION 'Selling price must be non-negative.';
  END IF;

  IF p_purchase_price IS NOT NULL AND p_purchase_price < 0 THEN
    RAISE EXCEPTION 'Purchase price cannot be negative.';
  END IF;

  PERFORM 1 FROM public.categories WHERE id = p_category_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Category % not found.', p_category_id;
  END IF;

  SELECT * INTO v_product
  FROM public.products
  WHERE id = p_product_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product % not found.', p_product_id;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.products p
    WHERE p.id <> p_product_id
      AND upper(p.sku) = v_clean_sku
  ) THEN
    RAISE EXCEPTION 'Product SKU "%" already exists.', v_clean_sku;
  END IF;

  UPDATE public.products
  SET category_id = p_category_id,
      name = v_clean_name,
      sku = v_clean_sku,
      variant_name = v_clean_variant,
      description = v_clean_desc,
      purchase_price = p_purchase_price,
      selling_price = p_selling_price,
      image_path = v_clean_img
  WHERE id = p_product_id
  RETURNING * INTO v_product;

  INSERT INTO public.activity_logs (
    actor_id, action, entity_type, entity_id, description, metadata
  ) VALUES (
    v_profile.id,
    'product_updated',
    'product',
    v_product.id,
    'Updated product ' || v_product.name || ' (' || v_product.sku || ')',
    jsonb_build_object('sku', v_product.sku, 'name', v_product.name)
  );

  RETURN v_product;
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_set_product_active(
  p_product_id UUID,
  p_is_active BOOLEAN
)
RETURNS public.products
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_profile public.profiles;
  v_product public.products;
BEGIN
  v_profile := public._require_profile(ARRAY['owner']::public.user_role[]);

  IF p_is_active IS NULL THEN
    RAISE EXCEPTION 'is_active flag is required.';
  END IF;

  SELECT * INTO v_product
  FROM public.products
  WHERE id = p_product_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product % not found.', p_product_id;
  END IF;

  UPDATE public.products
  SET is_active = p_is_active
  WHERE id = p_product_id
  RETURNING * INTO v_product;

  INSERT INTO public.activity_logs (
    actor_id, action, entity_type, entity_id, description, metadata
  ) VALUES (
    v_profile.id,
    CASE WHEN p_is_active THEN 'product_reactivated' ELSE 'product_deactivated' END,
    'product',
    v_product.id,
    CASE WHEN p_is_active THEN 'Reactivated ' ELSE 'Deactivated ' END || v_product.sku,
    jsonb_build_object('sku', v_product.sku, 'is_active', p_is_active)
  );

  RETURN v_product;
END;
$$;

-- ----------------------------------------------------------------------------
-- 3. CUSTOMERS (OWNER ONLY)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.rpc_create_customer(
  p_name TEXT,
  p_phone TEXT DEFAULT NULL,
  p_address TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS public.customers
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_profile public.profiles;
  v_clean_name TEXT;
  v_clean_phone TEXT;
  v_clean_addr TEXT;
  v_clean_notes TEXT;
  v_customer public.customers;
BEGIN
  v_profile := public._require_profile(ARRAY['owner']::public.user_role[]);

  v_clean_name := btrim(COALESCE(p_name, ''));
  v_clean_phone := NULLIF(btrim(COALESCE(p_phone, '')), '');
  v_clean_addr := NULLIF(btrim(COALESCE(p_address, '')), '');
  v_clean_notes := NULLIF(btrim(COALESCE(p_notes, '')), '');

  IF v_clean_name = '' THEN
    RAISE EXCEPTION 'Customer name is required.';
  END IF;

  INSERT INTO public.customers (name, phone, address, notes)
  VALUES (v_clean_name, v_clean_phone, v_clean_addr, v_clean_notes)
  RETURNING * INTO v_customer;

  INSERT INTO public.activity_logs (
    actor_id, action, entity_type, entity_id, description, metadata
  ) VALUES (
    v_profile.id,
    'customer_created',
    'customer',
    v_customer.id,
    'Created customer ' || v_customer.name,
    jsonb_build_object('name', v_customer.name)
  );

  RETURN v_customer;
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_update_customer(
  p_customer_id UUID,
  p_name TEXT,
  p_phone TEXT DEFAULT NULL,
  p_address TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS public.customers
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_profile public.profiles;
  v_clean_name TEXT;
  v_clean_phone TEXT;
  v_clean_addr TEXT;
  v_clean_notes TEXT;
  v_customer public.customers;
BEGIN
  v_profile := public._require_profile(ARRAY['owner']::public.user_role[]);

  v_clean_name := btrim(COALESCE(p_name, ''));
  v_clean_phone := NULLIF(btrim(COALESCE(p_phone, '')), '');
  v_clean_addr := NULLIF(btrim(COALESCE(p_address, '')), '');
  v_clean_notes := NULLIF(btrim(COALESCE(p_notes, '')), '');

  IF v_clean_name = '' THEN
    RAISE EXCEPTION 'Customer name is required.';
  END IF;

  SELECT * INTO v_customer
  FROM public.customers
  WHERE id = p_customer_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Customer % not found.', p_customer_id;
  END IF;

  UPDATE public.customers
  SET name = v_clean_name,
      phone = v_clean_phone,
      address = v_clean_addr,
      notes = v_clean_notes
  WHERE id = p_customer_id
  RETURNING * INTO v_customer;

  INSERT INTO public.activity_logs (
    actor_id, action, entity_type, entity_id, description, metadata
  ) VALUES (
    v_profile.id,
    'customer_updated',
    'customer',
    v_customer.id,
    'Updated customer ' || v_customer.name,
    jsonb_build_object('name', v_customer.name)
  );

  RETURN v_customer;
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_delete_customer(
  p_customer_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_profile public.profiles;
  v_customer public.customers;
BEGIN
  v_profile := public._require_profile(ARRAY['owner']::public.user_role[]);

  SELECT * INTO v_customer
  FROM public.customers
  WHERE id = p_customer_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Customer % not found.', p_customer_id;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.orders o WHERE o.customer_id = p_customer_id
  ) THEN
    RAISE EXCEPTION
      'Cannot delete customer "%" because orders still reference this customer.',
      v_customer.name;
  END IF;

  DELETE FROM public.customers WHERE id = p_customer_id;

  INSERT INTO public.activity_logs (
    actor_id, action, entity_type, entity_id, description, metadata
  ) VALUES (
    v_profile.id,
    'customer_deleted',
    'customer',
    p_customer_id,
    'Deleted customer ' || v_customer.name,
    jsonb_build_object('name', v_customer.name)
  );

  RETURN TRUE;
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. DRAFT ORDERS & ORDER ITEMS (OWNER ONLY; NO INVENTORY MUTATIONS)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.rpc_create_draft_order(
  p_customer_id UUID,
  p_order_source public.order_source,
  p_pickup_location_id UUID,
  p_order_code TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_profile public.profiles;
  v_code TEXT;
  v_notes TEXT;
  v_order public.orders;
BEGIN
  v_profile := public._require_profile(ARRAY['owner']::public.user_role[]);

  PERFORM 1 FROM public.customers WHERE id = p_customer_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Customer % not found.', p_customer_id;
  END IF;

  PERFORM 1 FROM public.locations WHERE id = p_pickup_location_id AND is_active = TRUE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Active pickup location % not found.', p_pickup_location_id;
  END IF;

  v_code := upper(btrim(COALESCE(p_order_code, '')));
  IF v_code = '' THEN
    v_code := 'NRD-' || to_char(NOW(), 'YYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::TEXT, '-', ''), 1, 6));
  END IF;

  IF EXISTS (SELECT 1 FROM public.orders o WHERE o.order_code = v_code) THEN
    RAISE EXCEPTION 'Order code "%" already exists.', v_code;
  END IF;

  v_notes := NULLIF(btrim(COALESCE(p_notes, '')), '');

  INSERT INTO public.orders (
    order_code,
    customer_id,
    order_source,
    status,
    pickup_location_id,
    notes,
    created_by
  )
  VALUES (
    v_code,
    p_customer_id,
    p_order_source,
    'draft',
    p_pickup_location_id,
    v_notes,
    v_profile.id
  )
  RETURNING * INTO v_order;

  INSERT INTO public.activity_logs (
    actor_id, action, entity_type, entity_id, description, metadata
  ) VALUES (
    v_profile.id,
    'order_draft_created',
    'order',
    v_order.id,
    'Created draft order ' || v_order.order_code,
    jsonb_build_object('order_code', v_order.order_code, 'pickup_location_id', v_order.pickup_location_id)
  );

  RETURN v_order;
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_update_draft_order(
  p_order_id UUID,
  p_customer_id UUID,
  p_order_source public.order_source,
  p_pickup_location_id UUID,
  p_notes TEXT DEFAULT NULL
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_profile public.profiles;
  v_order public.orders;
  v_notes TEXT;
BEGIN
  v_profile := public._require_profile(ARRAY['owner']::public.user_role[]);

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order % not found.', p_order_id;
  END IF;

  IF v_order.status <> 'draft' THEN
    RAISE EXCEPTION
      'Order % cannot be edited because its status is "%" (must be "draft").',
      v_order.order_code,
      v_order.status;
  END IF;

  PERFORM 1 FROM public.customers WHERE id = p_customer_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Customer % not found.', p_customer_id;
  END IF;

  PERFORM 1 FROM public.locations WHERE id = p_pickup_location_id AND is_active = TRUE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Active pickup location % not found.', p_pickup_location_id;
  END IF;

  v_notes := NULLIF(btrim(COALESCE(p_notes, '')), '');

  UPDATE public.orders
  SET customer_id = p_customer_id,
      order_source = p_order_source,
      pickup_location_id = p_pickup_location_id,
      notes = v_notes
  WHERE id = p_order_id
  RETURNING * INTO v_order;

  INSERT INTO public.activity_logs (
    actor_id, action, entity_type, entity_id, description, metadata
  ) VALUES (
    v_profile.id,
    'order_draft_updated',
    'order',
    v_order.id,
    'Updated draft order ' || v_order.order_code,
    jsonb_build_object('order_code', v_order.order_code)
  );

  RETURN v_order;
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_upsert_draft_order_item(
  p_order_id UUID,
  p_product_id UUID,
  p_quantity INTEGER
)
RETURNS public.order_items
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_profile public.profiles;
  v_order public.orders;
  v_product public.products;
  v_item public.order_items;
BEGIN
  v_profile := public._require_profile(ARRAY['owner']::public.user_role[]);

  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'Order item quantity must be greater than zero.';
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order % not found.', p_order_id;
  END IF;

  IF v_order.status <> 'draft' THEN
    RAISE EXCEPTION
      'Cannot modify items for order % because status is "%" (must be "draft").',
      v_order.order_code,
      v_order.status;
  END IF;

  SELECT * INTO v_product
  FROM public.products
  WHERE id = p_product_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product % not found.', p_product_id;
  END IF;

  SELECT * INTO v_item
  FROM public.order_items
  WHERE order_id = p_order_id
    AND product_id = p_product_id
  FOR UPDATE;

  IF FOUND THEN
    UPDATE public.order_items
    SET quantity = p_quantity,
        product_name_snapshot = v_product.name,
        sku_snapshot = v_product.sku,
        variant_snapshot = v_product.variant_name,
        unit_price = v_product.selling_price
    WHERE id = v_item.id
    RETURNING * INTO v_item;
  ELSE
    INSERT INTO public.order_items (
      order_id,
      product_id,
      product_name_snapshot,
      sku_snapshot,
      variant_snapshot,
      quantity,
      unit_price
    )
    VALUES (
      p_order_id,
      p_product_id,
      v_product.name,
      v_product.sku,
      v_product.variant_name,
      p_quantity,
      v_product.selling_price
    )
    RETURNING * INTO v_item;
  END IF;

  RETURN v_item;
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_remove_draft_order_item(
  p_order_id UUID,
  p_product_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_profile public.profiles;
  v_order public.orders;
BEGIN
  v_profile := public._require_profile(ARRAY['owner']::public.user_role[]);

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order % not found.', p_order_id;
  END IF;

  IF v_order.status <> 'draft' THEN
    RAISE EXCEPTION
      'Cannot remove items from order % because status is "%" (must be "draft").',
      v_order.order_code,
      v_order.status;
  END IF;

  DELETE FROM public.order_items
  WHERE order_id = p_order_id
    AND product_id = p_product_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order item for product % not found in order %.', p_product_id, v_order.order_code;
  END IF;

  RETURN TRUE;
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_delete_draft_order(
  p_order_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_profile public.profiles;
  v_order public.orders;
BEGIN
  v_profile := public._require_profile(ARRAY['owner']::public.user_role[]);

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order % not found.', p_order_id;
  END IF;

  IF v_order.status <> 'draft' THEN
    RAISE EXCEPTION
      'Only draft orders can be deleted. Order % has status "%".',
      v_order.order_code,
      v_order.status;
  END IF;

  DELETE FROM public.order_items WHERE order_id = p_order_id;
  DELETE FROM public.orders WHERE id = p_order_id;

  INSERT INTO public.activity_logs (
    actor_id, action, entity_type, entity_id, description, metadata
  ) VALUES (
    v_profile.id,
    'order_draft_deleted',
    'order',
    p_order_id,
    'Deleted draft order ' || v_order.order_code,
    jsonb_build_object('order_code', v_order.order_code)
  );

  RETURN TRUE;
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. DRAFT STOCK TRANSFERS & TRANSFER ITEMS (OWNER ONLY; NO INVENTORY MUTATIONS)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.rpc_create_draft_transfer(
  p_source_location_id UUID,
  p_destination_location_id UUID,
  p_transfer_code TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS public.stock_transfers
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_profile public.profiles;
  v_code TEXT;
  v_notes TEXT;
  v_transfer public.stock_transfers;
BEGIN
  v_profile := public._require_profile(ARRAY['owner']::public.user_role[]);

  IF p_source_location_id = p_destination_location_id THEN
    RAISE EXCEPTION 'Source and destination locations must be different.';
  END IF;

  PERFORM 1 FROM public.locations WHERE id = p_source_location_id AND is_active = TRUE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Active source location % not found.', p_source_location_id;
  END IF;

  PERFORM 1 FROM public.locations WHERE id = p_destination_location_id AND is_active = TRUE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Active destination location % not found.', p_destination_location_id;
  END IF;

  v_code := upper(btrim(COALESCE(p_transfer_code, '')));
  IF v_code = '' THEN
    v_code := 'TRF-' || to_char(NOW(), 'YYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::TEXT, '-', ''), 1, 6));
  END IF;

  IF EXISTS (SELECT 1 FROM public.stock_transfers st WHERE st.transfer_code = v_code) THEN
    RAISE EXCEPTION 'Transfer code "%" already exists.', v_code;
  END IF;

  v_notes := NULLIF(btrim(COALESCE(p_notes, '')), '');

  INSERT INTO public.stock_transfers (
    transfer_code,
    source_location_id,
    destination_location_id,
    status,
    notes,
    created_by
  )
  VALUES (
    v_code,
    p_source_location_id,
    p_destination_location_id,
    'draft',
    v_notes,
    v_profile.id
  )
  RETURNING * INTO v_transfer;

  INSERT INTO public.activity_logs (
    actor_id, action, entity_type, entity_id, description, metadata
  ) VALUES (
    v_profile.id,
    'transfer_draft_created',
    'stock_transfer',
    v_transfer.id,
    'Created draft transfer ' || v_transfer.transfer_code,
    jsonb_build_object(
      'transfer_code', v_transfer.transfer_code,
      'source_location_id', v_transfer.source_location_id,
      'destination_location_id', v_transfer.destination_location_id
    )
  );

  RETURN v_transfer;
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_update_draft_transfer(
  p_transfer_id UUID,
  p_source_location_id UUID,
  p_destination_location_id UUID,
  p_notes TEXT DEFAULT NULL
)
RETURNS public.stock_transfers
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_profile public.profiles;
  v_transfer public.stock_transfers;
  v_notes TEXT;
BEGIN
  v_profile := public._require_profile(ARRAY['owner']::public.user_role[]);

  IF p_source_location_id = p_destination_location_id THEN
    RAISE EXCEPTION 'Source and destination locations must be different.';
  END IF;

  SELECT * INTO v_transfer
  FROM public.stock_transfers
  WHERE id = p_transfer_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transfer % not found.', p_transfer_id;
  END IF;

  IF v_transfer.status <> 'draft' THEN
    RAISE EXCEPTION
      'Transfer % cannot be edited because status is "%" (must be "draft").',
      v_transfer.transfer_code,
      v_transfer.status;
  END IF;

  PERFORM 1 FROM public.locations WHERE id = p_source_location_id AND is_active = TRUE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Active source location % not found.', p_source_location_id;
  END IF;

  PERFORM 1 FROM public.locations WHERE id = p_destination_location_id AND is_active = TRUE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Active destination location % not found.', p_destination_location_id;
  END IF;

  v_notes := NULLIF(btrim(COALESCE(p_notes, '')), '');

  UPDATE public.stock_transfers
  SET source_location_id = p_source_location_id,
      destination_location_id = p_destination_location_id,
      notes = v_notes
  WHERE id = p_transfer_id
  RETURNING * INTO v_transfer;

  INSERT INTO public.activity_logs (
    actor_id, action, entity_type, entity_id, description, metadata
  ) VALUES (
    v_profile.id,
    'transfer_draft_updated',
    'stock_transfer',
    v_transfer.id,
    'Updated draft transfer ' || v_transfer.transfer_code,
    jsonb_build_object('transfer_code', v_transfer.transfer_code)
  );

  RETURN v_transfer;
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_upsert_draft_transfer_item(
  p_transfer_id UUID,
  p_product_id UUID,
  p_quantity INTEGER
)
RETURNS public.stock_transfer_items
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_profile public.profiles;
  v_transfer public.stock_transfers;
  v_item public.stock_transfer_items;
BEGIN
  v_profile := public._require_profile(ARRAY['owner']::public.user_role[]);

  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'Transfer item quantity must be greater than zero.';
  END IF;

  SELECT * INTO v_transfer
  FROM public.stock_transfers
  WHERE id = p_transfer_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transfer % not found.', p_transfer_id;
  END IF;

  IF v_transfer.status <> 'draft' THEN
    RAISE EXCEPTION
      'Cannot modify items for transfer % because status is "%" (must be "draft").',
      v_transfer.transfer_code,
      v_transfer.status;
  END IF;

  PERFORM 1 FROM public.products WHERE id = p_product_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product % not found.', p_product_id;
  END IF;

  INSERT INTO public.stock_transfer_items (transfer_id, product_id, quantity)
  VALUES (p_transfer_id, p_product_id, p_quantity)
  ON CONFLICT (transfer_id, product_id)
  DO UPDATE SET quantity = EXCLUDED.quantity
  RETURNING * INTO v_item;

  RETURN v_item;
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_remove_draft_transfer_item(
  p_transfer_id UUID,
  p_product_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_profile public.profiles;
  v_transfer public.stock_transfers;
BEGIN
  v_profile := public._require_profile(ARRAY['owner']::public.user_role[]);

  SELECT * INTO v_transfer
  FROM public.stock_transfers
  WHERE id = p_transfer_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transfer % not found.', p_transfer_id;
  END IF;

  IF v_transfer.status <> 'draft' THEN
    RAISE EXCEPTION
      'Cannot remove items from transfer % because status is "%" (must be "draft").',
      v_transfer.transfer_code,
      v_transfer.status;
  END IF;

  DELETE FROM public.stock_transfer_items
  WHERE transfer_id = p_transfer_id
    AND product_id = p_product_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transfer item for product % not found in transfer %.', p_product_id, v_transfer.transfer_code;
  END IF;

  RETURN TRUE;
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_delete_draft_transfer(
  p_transfer_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_profile public.profiles;
  v_transfer public.stock_transfers;
BEGIN
  v_profile := public._require_profile(ARRAY['owner']::public.user_role[]);

  SELECT * INTO v_transfer
  FROM public.stock_transfers
  WHERE id = p_transfer_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transfer % not found.', p_transfer_id;
  END IF;

  IF v_transfer.status <> 'draft' THEN
    RAISE EXCEPTION
      'Only draft transfers can be deleted. Transfer % has status "%".',
      v_transfer.transfer_code,
      v_transfer.status;
  END IF;

  DELETE FROM public.stock_transfer_items WHERE transfer_id = p_transfer_id;
  DELETE FROM public.stock_transfers WHERE id = p_transfer_id;

  INSERT INTO public.activity_logs (
    actor_id, action, entity_type, entity_id, description, metadata
  ) VALUES (
    v_profile.id,
    'transfer_draft_deleted',
    'stock_transfer',
    p_transfer_id,
    'Deleted draft transfer ' || v_transfer.transfer_code,
    jsonb_build_object('transfer_code', v_transfer.transfer_code)
  );

  RETURN TRUE;
END;
$$;

-- ----------------------------------------------------------------------------
-- 6. EXECUTE PERMISSIONS (REVOKE FROM PUBLIC & anon, GRANT TO authenticated)
-- ----------------------------------------------------------------------------

REVOKE ALL ON FUNCTION public.rpc_create_category(TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.rpc_update_category(UUID, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.rpc_delete_category(UUID) FROM PUBLIC, anon;

REVOKE ALL ON FUNCTION public.rpc_create_product(UUID, TEXT, TEXT, TEXT, TEXT, NUMERIC, NUMERIC, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.rpc_update_product(UUID, UUID, TEXT, TEXT, TEXT, TEXT, NUMERIC, NUMERIC, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.rpc_set_product_active(UUID, BOOLEAN) FROM PUBLIC, anon;

REVOKE ALL ON FUNCTION public.rpc_create_customer(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.rpc_update_customer(UUID, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.rpc_delete_customer(UUID) FROM PUBLIC, anon;

REVOKE ALL ON FUNCTION public.rpc_create_draft_order(UUID, public.order_source, UUID, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.rpc_update_draft_order(UUID, UUID, public.order_source, UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.rpc_upsert_draft_order_item(UUID, UUID, INTEGER) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.rpc_remove_draft_order_item(UUID, UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.rpc_delete_draft_order(UUID) FROM PUBLIC, anon;

REVOKE ALL ON FUNCTION public.rpc_create_draft_transfer(UUID, UUID, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.rpc_update_draft_transfer(UUID, UUID, UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.rpc_upsert_draft_transfer_item(UUID, UUID, INTEGER) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.rpc_remove_draft_transfer_item(UUID, UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.rpc_delete_draft_transfer(UUID) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.rpc_create_category(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_update_category(UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_delete_category(UUID) TO authenticated;

GRANT EXECUTE ON FUNCTION public.rpc_create_product(UUID, TEXT, TEXT, TEXT, TEXT, NUMERIC, NUMERIC, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_update_product(UUID, UUID, TEXT, TEXT, TEXT, TEXT, NUMERIC, NUMERIC, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_set_product_active(UUID, BOOLEAN) TO authenticated;

GRANT EXECUTE ON FUNCTION public.rpc_create_customer(TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_update_customer(UUID, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_delete_customer(UUID) TO authenticated;

GRANT EXECUTE ON FUNCTION public.rpc_create_draft_order(UUID, public.order_source, UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_update_draft_order(UUID, UUID, public.order_source, UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_upsert_draft_order_item(UUID, UUID, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_remove_draft_order_item(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_delete_draft_order(UUID) TO authenticated;

GRANT EXECUTE ON FUNCTION public.rpc_create_draft_transfer(UUID, UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_update_draft_transfer(UUID, UUID, UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_upsert_draft_transfer_item(UUID, UUID, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_remove_draft_transfer_item(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_delete_draft_transfer(UUID) TO authenticated;
