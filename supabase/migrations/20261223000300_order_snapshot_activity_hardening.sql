-- ============================================================================
-- NURDIA.CO — PHASE 3.5.2: ORDER SNAPSHOT & ACTIVITY LOG HARDENING
-- Additive migration fixing:
--   1. rpc_upsert_draft_order_item: preserves existing snapshot fields
--      (product_name_snapshot, sku_snapshot, variant_snapshot, unit_price)
--      when updating quantity, and logs order_item_added /
--      order_item_quantity_updated (only when quantity changes).
--   2. rpc_remove_draft_order_item: captures item details before deletion and
--      logs order_item_removed.
--   3. rpc_upsert_draft_transfer_item: logs transfer_item_added /
--      transfer_item_quantity_updated (only when quantity changes).
--   4. rpc_remove_draft_transfer_item: captures item details before deletion
--      and logs transfer_item_removed.
--
-- IMPORTANT:
-- - Previous migrations (20261222000100 through 20261223000200) are preserved
--   intact.
-- - Do NOT apply to live Supabase without explicit review and approval.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. DRAFT ORDER ITEM UPSERT (PRESERVE SNAPSHOTS + ATOMIC ACTIVITY LOGGING)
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
  v_prev_qty INTEGER;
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
    v_prev_qty := v_item.quantity;

    IF v_prev_qty IS DISTINCT FROM p_quantity THEN
      -- Preserve existing snapshot fields; update ONLY quantity.
      UPDATE public.order_items
      SET quantity = p_quantity
      WHERE id = v_item.id
      RETURNING * INTO v_item;

      INSERT INTO public.activity_logs (
        actor_id, action, entity_type, entity_id, description, metadata
      ) VALUES (
        v_profile.id,
        'order_item_quantity_updated',
        'order',
        v_order.id,
        'Updated item quantity in draft order ' || v_order.order_code,
        jsonb_build_object(
          'order_id', v_order.id,
          'order_code', v_order.order_code,
          'product_id', v_item.product_id,
          'product_name', v_item.product_name_snapshot,
          'sku', v_item.sku_snapshot,
          'previous_quantity', v_prev_qty,
          'new_quantity', p_quantity,
          'unit_price', v_item.unit_price
        )
      );
    END IF;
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

    INSERT INTO public.activity_logs (
      actor_id, action, entity_type, entity_id, description, metadata
    ) VALUES (
      v_profile.id,
      'order_item_added',
      'order',
      v_order.id,
      'Added item to draft order ' || v_order.order_code,
      jsonb_build_object(
        'order_id', v_order.id,
        'order_code', v_order.order_code,
        'product_id', v_item.product_id,
        'product_name', v_item.product_name_snapshot,
        'sku', v_item.sku_snapshot,
        'previous_quantity', 0,
        'new_quantity', p_quantity,
        'unit_price', v_item.unit_price
      )
    );
  END IF;

  RETURN v_item;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. DRAFT ORDER ITEM REMOVAL (ATOMIC ACTIVITY LOGGING)
-- ----------------------------------------------------------------------------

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
  v_item public.order_items;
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

  SELECT * INTO v_item
  FROM public.order_items
  WHERE order_id = p_order_id
    AND product_id = p_product_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order item for product % not found in order %.', p_product_id, v_order.order_code;
  END IF;

  DELETE FROM public.order_items
  WHERE id = v_item.id;

  INSERT INTO public.activity_logs (
    actor_id, action, entity_type, entity_id, description, metadata
  ) VALUES (
    v_profile.id,
    'order_item_removed',
    'order',
    v_order.id,
    'Removed item from draft order ' || v_order.order_code,
    jsonb_build_object(
      'order_id', v_order.id,
      'order_code', v_order.order_code,
      'product_id', v_item.product_id,
      'product_name', v_item.product_name_snapshot,
      'sku', v_item.sku_snapshot,
      'previous_quantity', v_item.quantity,
      'new_quantity', 0,
      'unit_price', v_item.unit_price
    )
  );

  RETURN TRUE;
END;
$$;

-- ----------------------------------------------------------------------------
-- 3. DRAFT TRANSFER ITEM UPSERT (ATOMIC ACTIVITY LOGGING)
-- ----------------------------------------------------------------------------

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
  v_product public.products;
  v_item public.stock_transfer_items;
  v_prev_qty INTEGER;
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

  SELECT * INTO v_product
  FROM public.products
  WHERE id = p_product_id
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product % not found.', p_product_id;
  END IF;

  SELECT * INTO v_item
  FROM public.stock_transfer_items
  WHERE transfer_id = p_transfer_id
    AND product_id = p_product_id
  FOR UPDATE;

  IF FOUND THEN
    v_prev_qty := v_item.quantity;

    IF v_prev_qty IS DISTINCT FROM p_quantity THEN
      UPDATE public.stock_transfer_items
      SET quantity = p_quantity
      WHERE id = v_item.id
      RETURNING * INTO v_item;

      INSERT INTO public.activity_logs (
        actor_id, action, entity_type, entity_id, description, metadata
      ) VALUES (
        v_profile.id,
        'transfer_item_quantity_updated',
        'stock_transfer',
        v_transfer.id,
        'Updated item quantity in draft transfer ' || v_transfer.transfer_code,
        jsonb_build_object(
          'transfer_id', v_transfer.id,
          'transfer_code', v_transfer.transfer_code,
          'product_id', p_product_id,
          'product_name', v_product.name,
          'sku', v_product.sku,
          'source_location_id', v_transfer.source_location_id,
          'destination_location_id', v_transfer.destination_location_id,
          'previous_quantity', v_prev_qty,
          'new_quantity', p_quantity
        )
      );
    END IF;
  ELSE
    INSERT INTO public.stock_transfer_items (transfer_id, product_id, quantity)
    VALUES (p_transfer_id, p_product_id, p_quantity)
    RETURNING * INTO v_item;

    INSERT INTO public.activity_logs (
      actor_id, action, entity_type, entity_id, description, metadata
    ) VALUES (
      v_profile.id,
      'transfer_item_added',
      'stock_transfer',
      v_transfer.id,
      'Added item to draft transfer ' || v_transfer.transfer_code,
      jsonb_build_object(
        'transfer_id', v_transfer.id,
        'transfer_code', v_transfer.transfer_code,
        'product_id', p_product_id,
        'product_name', v_product.name,
        'sku', v_product.sku,
        'source_location_id', v_transfer.source_location_id,
        'destination_location_id', v_transfer.destination_location_id,
        'previous_quantity', 0,
        'new_quantity', p_quantity
      )
    );
  END IF;

  RETURN v_item;
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. DRAFT TRANSFER ITEM REMOVAL (ATOMIC ACTIVITY LOGGING)
-- ----------------------------------------------------------------------------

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
  v_item public.stock_transfer_items;
  v_product public.products;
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

  SELECT * INTO v_item
  FROM public.stock_transfer_items
  WHERE transfer_id = p_transfer_id
    AND product_id = p_product_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transfer item for product % not found in transfer %.', p_product_id, v_transfer.transfer_code;
  END IF;

  SELECT * INTO v_product
  FROM public.products
  WHERE id = p_product_id;

  DELETE FROM public.stock_transfer_items
  WHERE id = v_item.id;

  INSERT INTO public.activity_logs (
    actor_id, action, entity_type, entity_id, description, metadata
  ) VALUES (
    v_profile.id,
    'transfer_item_removed',
    'stock_transfer',
    v_transfer.id,
    'Removed item from draft transfer ' || v_transfer.transfer_code,
    jsonb_build_object(
      'transfer_id', v_transfer.id,
      'transfer_code', v_transfer.transfer_code,
      'product_id', p_product_id,
      'product_name', v_product.name,
      'sku', v_product.sku,
      'source_location_id', v_transfer.source_location_id,
      'destination_location_id', v_transfer.destination_location_id,
      'previous_quantity', v_item.quantity,
      'new_quantity', 0
    )
  );

  RETURN TRUE;
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. RE-ASSERT EXECUTE PERMISSIONS
-- ----------------------------------------------------------------------------

REVOKE ALL ON FUNCTION public.rpc_upsert_draft_order_item(UUID, UUID, INTEGER) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.rpc_remove_draft_order_item(UUID, UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.rpc_upsert_draft_transfer_item(UUID, UUID, INTEGER) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.rpc_remove_draft_transfer_item(UUID, UUID) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.rpc_upsert_draft_order_item(UUID, UUID, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_remove_draft_order_item(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_upsert_draft_transfer_item(UUID, UUID, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_remove_draft_transfer_item(UUID, UUID) TO authenticated;
