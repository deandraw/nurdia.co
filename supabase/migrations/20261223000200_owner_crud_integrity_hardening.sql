-- ============================================================================
-- NURDIA.CO — PHASE 3.5.1: OWNER CRUD INTEGRITY HARDENING
-- Additive migration hardening:
--   1. Case-insensitive unique index on public.categories (lower(btrim(name)))
--      with a non-destructive pre-check for existing duplicates, plus
--      unique_violation handling in rpc_create_category & rpc_update_category.
--   2. Reject inactive products in rpc_upsert_draft_order_item (with FOR SHARE
--      row lock on public.products) while leaving confirmed orders & draft
--      stock transfers unaffected.
--
-- IMPORTANT:
-- - Previous migrations (20261222000100 through 20261223000100) are preserved
--   intact.
-- - Do NOT apply to live Supabase without explicit review and approval.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. CATEGORY CASE-INSENSITIVE UNIQUENESS (PRE-CHECK + UNIQUE INDEX)
-- ----------------------------------------------------------------------------

DO $$
DECLARE
  v_dups TEXT;
BEGIN
  SELECT string_agg(dup_name, ', ')
  INTO v_dups
  FROM (
    SELECT lower(btrim(name)) AS dup_name
    FROM public.categories
    GROUP BY lower(btrim(name))
    HAVING COUNT(*) > 1
  ) t;

  IF v_dups IS NOT NULL THEN
    RAISE EXCEPTION
      'Cannot create case-insensitive unique index on categories. Existing duplicates found: %',
      v_dups;
  END IF;
END
$$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_categories_name_lower
  ON public.categories (lower(btrim(name)));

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

  BEGIN
    INSERT INTO public.categories (name, description)
    VALUES (v_clean_name, v_clean_desc)
    RETURNING * INTO v_category;
  EXCEPTION
    WHEN unique_violation THEN
      RAISE EXCEPTION 'Category "%" already exists.', v_clean_name;
  END;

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

  BEGIN
    UPDATE public.categories
    SET name = v_clean_name,
        description = v_clean_desc
    WHERE id = p_category_id
    RETURNING * INTO v_category;
  EXCEPTION
    WHEN unique_violation THEN
      RAISE EXCEPTION 'Category "%" already exists.', v_clean_name;
  END;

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

-- ----------------------------------------------------------------------------
-- 2. PREVENT INACTIVE PRODUCTS IN DRAFT ORDERS
--    Note: Draft transfers (rpc_upsert_draft_transfer_item) intentionally
--    continue to allow inactive products so existing physical stock can still
--    be moved between Bandung Kota and Majalaya.
-- ----------------------------------------------------------------------------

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

  -- Lock product row FOR SHARE so concurrent deactivation cannot race.
  SELECT * INTO v_product
  FROM public.products
  WHERE id = p_product_id
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product % not found.', p_product_id;
  END IF;

  IF NOT v_product.is_active THEN
    RAISE EXCEPTION
      'Inactive product "%" (%) cannot be added to a draft order.',
      v_product.name,
      v_product.sku;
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

-- ----------------------------------------------------------------------------
-- 3. RE-ASSERT EXECUTE PERMISSIONS
-- ----------------------------------------------------------------------------

REVOKE ALL ON FUNCTION public.rpc_create_category(TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.rpc_update_category(UUID, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.rpc_upsert_draft_order_item(UUID, UUID, INTEGER) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.rpc_create_category(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_update_category(UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_upsert_draft_order_item(UUID, UUID, INTEGER) TO authenticated;
