-- ============================================================================
-- NURDIA.CO — PHASE 3.3: ATOMIC DATABASE OPERATIONS (POSTGRESQL RPC)
-- Implements transactional, row-locked RPC functions for:
--   - Order lifecycle (confirm, ready_for_pickup, complete_pickup, cancel)
--   - Stock transfers (dispatch, receive)
--   - Inventory adjustments (stock_in, adjust_stock)
--
-- IMPORTANT:
-- - Previous migrations (20261222000100, 20261222000200, 20261222000300)
--   are preserved intact.
-- - Do NOT apply to live Supabase without explicit review and approval.
-- - All functions require an authenticated Supabase user with a matching
--   record in public.profiles (role: 'owner' or 'operational'). Until
--   authentication and profile provisioning are completed, calls will fail
--   closed with an authorization error.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. INTERNAL AUTHORIZATION HELPER
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public._require_profile(
  p_allowed_roles public.user_role[]
)
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_uid UUID;
  v_profile public.profiles;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required: no active user session.';
  END IF;

  SELECT *
  INTO v_profile
  FROM public.profiles
  WHERE id = v_uid;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Access denied: user profile not found for %.', v_uid;
  END IF;

  IF NOT (v_profile.role = ANY(p_allowed_roles)) THEN
    RAISE EXCEPTION
      'Access denied: role "%" is not authorized for this operation.',
      v_profile.role;
  END IF;

  RETURN v_profile;
END;
$$;

REVOKE ALL ON FUNCTION public._require_profile(public.user_role[]) FROM PUBLIC;

-- ----------------------------------------------------------------------------
-- 2. ORDER OPERATIONS
-- ----------------------------------------------------------------------------

-- 2A. Confirm Order (owner only)
CREATE OR REPLACE FUNCTION public.rpc_confirm_order(
  p_order_id UUID
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_profile public.profiles;
  v_order public.orders;
  v_item RECORD;
  v_inv public.inventory;
  v_item_count INTEGER := 0;
  v_available INTEGER;
BEGIN
  v_profile := public._require_profile(ARRAY['owner']::public.user_role[]);

  SELECT *
  INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order % not found.', p_order_id;
  END IF;

  IF v_order.status <> 'draft' THEN
    RAISE EXCEPTION
      'Order % cannot be confirmed from status "%" (must be "draft").',
      v_order.order_code,
      v_order.status;
  END IF;

  -- Lock inventory rows in deterministic product_id order to avoid deadlocks
  FOR v_item IN
    SELECT oi.product_id, oi.quantity, oi.product_name_snapshot
    FROM public.order_items oi
    WHERE oi.order_id = p_order_id
    ORDER BY oi.product_id
  LOOP
    v_item_count := v_item_count + 1;

    SELECT *
    INTO v_inv
    FROM public.inventory
    WHERE product_id = v_item.product_id
      AND location_id = v_order.pickup_location_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION
        'No inventory record found for product "%" at selected pickup location.',
        v_item.product_name_snapshot;
    END IF;

    v_available := v_inv.physical_quantity - v_inv.reserved_quantity;
    IF v_available < v_item.quantity THEN
      RAISE EXCEPTION
        'Insufficient available stock for "%" (available: %, requested: %).',
        v_item.product_name_snapshot,
        v_available,
        v_item.quantity;
    END IF;

    UPDATE public.inventory
    SET reserved_quantity = reserved_quantity + v_item.quantity
    WHERE id = v_inv.id;

    INSERT INTO public.stock_movements (
      product_id,
      location_id,
      movement_type,
      quantity,
      reference_type,
      reference_id,
      reason,
      performed_by
    )
    VALUES (
      v_item.product_id,
      v_order.pickup_location_id,
      'reservation',
      v_item.quantity,
      'order',
      v_order.id,
      'Order confirmed: ' || v_order.order_code,
      v_profile.id
    );
  END LOOP;

  IF v_item_count = 0 THEN
    RAISE EXCEPTION
      'Order % has no items and cannot be confirmed.',
      v_order.order_code;
  END IF;

  UPDATE public.orders
  SET status = 'confirmed'
  WHERE id = v_order.id
  RETURNING * INTO v_order;

  INSERT INTO public.activity_logs (
    actor_id,
    action,
    entity_type,
    entity_id,
    description,
    metadata
  )
  VALUES (
    v_profile.id,
    'order_confirmed',
    'order',
    v_order.id,
    'Confirmed order ' || v_order.order_code,
    jsonb_build_object(
      'order_code', v_order.order_code,
      'pickup_location_id', v_order.pickup_location_id,
      'item_count', v_item_count
    )
  );

  RETURN v_order;
END;
$$;

-- 2B. Mark Ready for Pickup (owner or operational at pickup location)
CREATE OR REPLACE FUNCTION public.rpc_mark_order_ready_for_pickup(
  p_order_id UUID
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_profile public.profiles;
  v_order public.orders;
BEGIN
  v_profile := public._require_profile(
    ARRAY['owner', 'operational']::public.user_role[]
  );

  SELECT *
  INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order % not found.', p_order_id;
  END IF;

  IF v_profile.role = 'operational' THEN
    IF v_profile.primary_location_id IS NULL
       OR v_profile.primary_location_id <> v_order.pickup_location_id THEN
      RAISE EXCEPTION
        'Operational user is not assigned to pickup location for order %.',
        v_order.order_code;
    END IF;
  END IF;

  IF v_order.status <> 'confirmed' THEN
    RAISE EXCEPTION
      'Order % cannot be marked ready_for_pickup from status "%" (must be "confirmed").',
      v_order.order_code,
      v_order.status;
  END IF;

  UPDATE public.orders
  SET status = 'ready_for_pickup'
  WHERE id = v_order.id
  RETURNING * INTO v_order;

  INSERT INTO public.activity_logs (
    actor_id,
    action,
    entity_type,
    entity_id,
    description,
    metadata
  )
  VALUES (
    v_profile.id,
    'order_ready_for_pickup',
    'order',
    v_order.id,
    'Marked order ' || v_order.order_code || ' ready for pickup',
    jsonb_build_object('order_code', v_order.order_code)
  );

  RETURN v_order;
END;
$$;

-- 2C. Complete Pickup (owner or operational at pickup location)
CREATE OR REPLACE FUNCTION public.rpc_complete_order_pickup(
  p_order_id UUID
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_profile public.profiles;
  v_order public.orders;
  v_item RECORD;
  v_inv public.inventory;
BEGIN
  v_profile := public._require_profile(
    ARRAY['owner', 'operational']::public.user_role[]
  );

  SELECT *
  INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order % not found.', p_order_id;
  END IF;

  IF v_profile.role = 'operational' THEN
    IF v_profile.primary_location_id IS NULL
       OR v_profile.primary_location_id <> v_order.pickup_location_id THEN
      RAISE EXCEPTION
        'Operational user is not assigned to pickup location for order %.',
        v_order.order_code;
    END IF;
  END IF;

  IF v_order.status <> 'ready_for_pickup' THEN
    RAISE EXCEPTION
      'Order % cannot be completed from status "%" (must be "ready_for_pickup").',
      v_order.order_code,
      v_order.status;
  END IF;

  FOR v_item IN
    SELECT oi.product_id, oi.quantity, oi.product_name_snapshot
    FROM public.order_items oi
    WHERE oi.order_id = p_order_id
    ORDER BY oi.product_id
  LOOP
    SELECT *
    INTO v_inv
    FROM public.inventory
    WHERE product_id = v_item.product_id
      AND location_id = v_order.pickup_location_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION
        'Inventory record missing for product "%" at pickup location.',
        v_item.product_name_snapshot;
    END IF;

    IF v_inv.reserved_quantity < v_item.quantity OR v_inv.physical_quantity < v_item.quantity THEN
      RAISE EXCEPTION
        'Stock integrity error for "%": physical (%), reserved (%), required (%).',
        v_item.product_name_snapshot,
        v_inv.physical_quantity,
        v_inv.reserved_quantity,
        v_item.quantity;
    END IF;

    UPDATE public.inventory
    SET physical_quantity = physical_quantity - v_item.quantity,
        reserved_quantity = reserved_quantity - v_item.quantity
    WHERE id = v_inv.id;

    INSERT INTO public.stock_movements (
      product_id,
      location_id,
      movement_type,
      quantity,
      reference_type,
      reference_id,
      reason,
      performed_by
    )
    VALUES (
      v_item.product_id,
      v_order.pickup_location_id,
      'stock_out',
      -v_item.quantity,
      'order',
      v_order.id,
      'Order pickup completed: ' || v_order.order_code,
      v_profile.id
    );
  END LOOP;

  UPDATE public.orders
  SET status = 'completed'
  WHERE id = v_order.id
  RETURNING * INTO v_order;

  INSERT INTO public.activity_logs (
    actor_id,
    action,
    entity_type,
    entity_id,
    description,
    metadata
  )
  VALUES (
    v_profile.id,
    'order_completed',
    'order',
    v_order.id,
    'Completed pickup for order ' || v_order.order_code,
    jsonb_build_object('order_code', v_order.order_code)
  );

  RETURN v_order;
END;
$$;

-- 2D. Cancel Order (owner only; releases reservations if confirmed/ready_for_pickup)
CREATE OR REPLACE FUNCTION public.rpc_cancel_order(
  p_order_id UUID,
  p_reason TEXT DEFAULT NULL
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_profile public.profiles;
  v_order public.orders;
  v_item RECORD;
  v_inv public.inventory;
  v_clean_reason TEXT;
BEGIN
  v_profile := public._require_profile(ARRAY['owner']::public.user_role[]);
  v_clean_reason := NULLIF(btrim(COALESCE(p_reason, '')), '');

  SELECT *
  INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order % not found.', p_order_id;
  END IF;

  IF v_order.status IN ('completed', 'cancelled') THEN
    RAISE EXCEPTION
      'Order % is already "%" and cannot be cancelled.',
      v_order.order_code,
      v_order.status;
  END IF;

  IF v_order.status IN ('confirmed', 'ready_for_pickup') THEN
    FOR v_item IN
      SELECT oi.product_id, oi.quantity, oi.product_name_snapshot
      FROM public.order_items oi
      WHERE oi.order_id = p_order_id
      ORDER BY oi.product_id
    LOOP
      SELECT *
      INTO v_inv
      FROM public.inventory
      WHERE product_id = v_item.product_id
        AND location_id = v_order.pickup_location_id
      FOR UPDATE;

      IF NOT FOUND OR v_inv.reserved_quantity < v_item.quantity THEN
        RAISE EXCEPTION
          'Cannot release reservation for "%": reserved stock mismatch.',
          v_item.product_name_snapshot;
      END IF;

      UPDATE public.inventory
      SET reserved_quantity = reserved_quantity - v_item.quantity
      WHERE id = v_inv.id;

      INSERT INTO public.stock_movements (
        product_id,
        location_id,
        movement_type,
        quantity,
        reference_type,
        reference_id,
        reason,
        performed_by
      )
      VALUES (
        v_item.product_id,
        v_order.pickup_location_id,
        'release',
        -v_item.quantity,
        'order',
        v_order.id,
        COALESCE(v_clean_reason, 'Order cancelled: ' || v_order.order_code),
        v_profile.id
      );
    END LOOP;
  END IF;

  UPDATE public.orders
  SET status = 'cancelled'
  WHERE id = v_order.id
  RETURNING * INTO v_order;

  INSERT INTO public.activity_logs (
    actor_id,
    action,
    entity_type,
    entity_id,
    description,
    metadata
  )
  VALUES (
    v_profile.id,
    'order_cancelled',
    'order',
    v_order.id,
    'Cancelled order ' || v_order.order_code,
    jsonb_build_object(
      'order_code', v_order.order_code,
      'reason', v_clean_reason
    )
  );

  RETURN v_order;
END;
$$;

-- ----------------------------------------------------------------------------
-- 3. STOCK TRANSFER OPERATIONS
-- ----------------------------------------------------------------------------

-- 3A. Dispatch Transfer (owner only)
CREATE OR REPLACE FUNCTION public.rpc_dispatch_transfer(
  p_transfer_id UUID
)
RETURNS public.stock_transfers
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_profile public.profiles;
  v_transfer public.stock_transfers;
  v_item RECORD;
  v_inv public.inventory;
  v_item_count INTEGER := 0;
  v_available INTEGER;
BEGIN
  v_profile := public._require_profile(ARRAY['owner']::public.user_role[]);

  SELECT *
  INTO v_transfer
  FROM public.stock_transfers
  WHERE id = p_transfer_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transfer % not found.', p_transfer_id;
  END IF;

  IF v_transfer.status <> 'draft' THEN
    RAISE EXCEPTION
      'Transfer % cannot be dispatched from status "%" (must be "draft").',
      v_transfer.transfer_code,
      v_transfer.status;
  END IF;

  FOR v_item IN
    SELECT sti.product_id, sti.quantity, p.name AS product_name
    FROM public.stock_transfer_items sti
    JOIN public.products p ON p.id = sti.product_id
    WHERE sti.transfer_id = p_transfer_id
    ORDER BY sti.product_id
  LOOP
    v_item_count := v_item_count + 1;

    SELECT *
    INTO v_inv
    FROM public.inventory
    WHERE product_id = v_item.product_id
      AND location_id = v_transfer.source_location_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION
        'No source inventory record for "%" at source location.',
        v_item.product_name;
    END IF;

    v_available := v_inv.physical_quantity - v_inv.reserved_quantity;
    IF v_available < v_item.quantity THEN
      RAISE EXCEPTION
        'Insufficient available stock for "%" at source (available: %, requested: %).',
        v_item.product_name,
        v_available,
        v_item.quantity;
    END IF;

    UPDATE public.inventory
    SET physical_quantity = physical_quantity - v_item.quantity
    WHERE id = v_inv.id;

    INSERT INTO public.stock_movements (
      product_id,
      location_id,
      movement_type,
      quantity,
      reference_type,
      reference_id,
      reason,
      performed_by
    )
    VALUES (
      v_item.product_id,
      v_transfer.source_location_id,
      'transfer_dispatch',
      -v_item.quantity,
      'stock_transfer',
      v_transfer.id,
      'Dispatched transfer ' || v_transfer.transfer_code,
      v_profile.id
    );
  END LOOP;

  IF v_item_count = 0 THEN
    RAISE EXCEPTION
      'Transfer % has no items and cannot be dispatched.',
      v_transfer.transfer_code;
  END IF;

  UPDATE public.stock_transfers
  SET status = 'in_transit',
      dispatched_at = NOW()
  WHERE id = v_transfer.id
  RETURNING * INTO v_transfer;

  INSERT INTO public.activity_logs (
    actor_id,
    action,
    entity_type,
    entity_id,
    description,
    metadata
  )
  VALUES (
    v_profile.id,
    'transfer_dispatched',
    'stock_transfer',
    v_transfer.id,
    'Dispatched transfer ' || v_transfer.transfer_code,
    jsonb_build_object(
      'transfer_code', v_transfer.transfer_code,
      'source_location_id', v_transfer.source_location_id,
      'destination_location_id', v_transfer.destination_location_id,
      'item_count', v_item_count
    )
  );

  RETURN v_transfer;
END;
$$;

-- 3B. Receive Transfer (owner or operational assigned to destination_location_id)
CREATE OR REPLACE FUNCTION public.rpc_receive_transfer(
  p_transfer_id UUID
)
RETURNS public.stock_transfers
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_profile public.profiles;
  v_transfer public.stock_transfers;
  v_item RECORD;
  v_inv public.inventory;
BEGIN
  v_profile := public._require_profile(
    ARRAY['owner', 'operational']::public.user_role[]
  );

  SELECT *
  INTO v_transfer
  FROM public.stock_transfers
  WHERE id = p_transfer_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transfer % not found.', p_transfer_id;
  END IF;

  IF v_profile.role = 'operational' THEN
    IF v_profile.primary_location_id IS NULL
       OR v_profile.primary_location_id <> v_transfer.destination_location_id THEN
      RAISE EXCEPTION
        'Operational user is not assigned to destination location for transfer %.',
        v_transfer.transfer_code;
    END IF;
  END IF;

  IF v_transfer.status <> 'in_transit' THEN
    RAISE EXCEPTION
      'Transfer % cannot be received from status "%" (must be "in_transit").',
      v_transfer.transfer_code,
      v_transfer.status;
  END IF;

  FOR v_item IN
    SELECT sti.product_id, sti.quantity
    FROM public.stock_transfer_items sti
    WHERE sti.transfer_id = p_transfer_id
    ORDER BY sti.product_id
  LOOP
    INSERT INTO public.inventory (
      product_id,
      location_id,
      physical_quantity,
      reserved_quantity
    )
    VALUES (
      v_item.product_id,
      v_transfer.destination_location_id,
      0,
      0
    )
    ON CONFLICT (product_id, location_id) DO NOTHING;

    SELECT *
    INTO v_inv
    FROM public.inventory
    WHERE product_id = v_item.product_id
      AND location_id = v_transfer.destination_location_id
    FOR UPDATE;

    UPDATE public.inventory
    SET physical_quantity = physical_quantity + v_item.quantity
    WHERE id = v_inv.id;

    INSERT INTO public.stock_movements (
      product_id,
      location_id,
      movement_type,
      quantity,
      reference_type,
      reference_id,
      reason,
      performed_by
    )
    VALUES (
      v_item.product_id,
      v_transfer.destination_location_id,
      'transfer_receipt',
      v_item.quantity,
      'stock_transfer',
      v_transfer.id,
      'Received transfer ' || v_transfer.transfer_code,
      v_profile.id
    );
  END LOOP;

  UPDATE public.stock_transfers
  SET status = 'received',
      received_by = v_profile.id,
      received_at = NOW()
  WHERE id = v_transfer.id
  RETURNING * INTO v_transfer;

  INSERT INTO public.activity_logs (
    actor_id,
    action,
    entity_type,
    entity_id,
    description,
    metadata
  )
  VALUES (
    v_profile.id,
    'transfer_received',
    'stock_transfer',
    v_transfer.id,
    'Received transfer ' || v_transfer.transfer_code,
    jsonb_build_object(
      'transfer_code', v_transfer.transfer_code,
      'destination_location_id', v_transfer.destination_location_id
    )
  );

  RETURN v_transfer;
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. STOCK OPERATIONS (OWNER ONLY)
-- ----------------------------------------------------------------------------

-- 4A. Record Incoming Stock
CREATE OR REPLACE FUNCTION public.rpc_record_stock_in(
  p_product_id UUID,
  p_location_id UUID,
  p_quantity INTEGER,
  p_reason TEXT,
  p_reference_type TEXT DEFAULT NULL,
  p_reference_id UUID DEFAULT NULL
)
RETURNS public.inventory
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_profile public.profiles;
  v_inv public.inventory;
  v_clean_reason TEXT;
  v_clean_ref_type TEXT;
BEGIN
  v_profile := public._require_profile(ARRAY['owner']::public.user_role[]);

  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'Incoming stock quantity must be greater than zero.';
  END IF;

  v_clean_reason := btrim(COALESCE(p_reason, ''));
  IF v_clean_reason = '' THEN
    RAISE EXCEPTION 'Reason is required for incoming stock.';
  END IF;

  v_clean_ref_type := NULLIF(btrim(COALESCE(p_reference_type, '')), '');

  PERFORM 1 FROM public.products WHERE id = p_product_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product % not found.', p_product_id;
  END IF;

  PERFORM 1 FROM public.locations WHERE id = p_location_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Location % not found.', p_location_id;
  END IF;

  INSERT INTO public.inventory (
    product_id,
    location_id,
    physical_quantity,
    reserved_quantity
  )
  VALUES (p_product_id, p_location_id, 0, 0)
  ON CONFLICT (product_id, location_id) DO NOTHING;

  SELECT *
  INTO v_inv
  FROM public.inventory
  WHERE product_id = p_product_id
    AND location_id = p_location_id
  FOR UPDATE;

  UPDATE public.inventory
  SET physical_quantity = physical_quantity + p_quantity
  WHERE id = v_inv.id
  RETURNING * INTO v_inv;

  INSERT INTO public.stock_movements (
    product_id,
    location_id,
    movement_type,
    quantity,
    reference_type,
    reference_id,
    reason,
    performed_by
  )
  VALUES (
    p_product_id,
    p_location_id,
    'stock_in',
    p_quantity,
    v_clean_ref_type,
    p_reference_id,
    v_clean_reason,
    v_profile.id
  );

  INSERT INTO public.activity_logs (
    actor_id,
    action,
    entity_type,
    entity_id,
    description,
    metadata
  )
  VALUES (
    v_profile.id,
    'stock_in',
    'inventory',
    v_inv.id,
    'Recorded incoming stock (+' || p_quantity || ')',
    jsonb_build_object(
      'product_id', p_product_id,
      'location_id', p_location_id,
      'quantity', p_quantity,
      'reason', v_clean_reason
    )
  );

  RETURN v_inv;
END;
$$;

-- 4B. Audited Stock Adjustment
CREATE OR REPLACE FUNCTION public.rpc_adjust_stock(
  p_product_id UUID,
  p_location_id UUID,
  p_quantity_delta INTEGER,
  p_reason TEXT
)
RETURNS public.inventory
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_profile public.profiles;
  v_inv public.inventory;
  v_clean_reason TEXT;
  v_next_physical INTEGER;
BEGIN
  v_profile := public._require_profile(ARRAY['owner']::public.user_role[]);

  IF p_quantity_delta IS NULL OR p_quantity_delta = 0 THEN
    RAISE EXCEPTION 'Adjustment delta must be non-zero.';
  END IF;

  v_clean_reason := btrim(COALESCE(p_reason, ''));
  IF v_clean_reason = '' THEN
    RAISE EXCEPTION 'Reason is required for stock adjustments.';
  END IF;

  PERFORM 1 FROM public.products WHERE id = p_product_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product % not found.', p_product_id;
  END IF;

  PERFORM 1 FROM public.locations WHERE id = p_location_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Location % not found.', p_location_id;
  END IF;

  INSERT INTO public.inventory (
    product_id,
    location_id,
    physical_quantity,
    reserved_quantity
  )
  VALUES (p_product_id, p_location_id, 0, 0)
  ON CONFLICT (product_id, location_id) DO NOTHING;

  SELECT *
  INTO v_inv
  FROM public.inventory
  WHERE product_id = p_product_id
    AND location_id = p_location_id
  FOR UPDATE;

  v_next_physical := v_inv.physical_quantity + p_quantity_delta;
  IF v_next_physical < 0 THEN
    RAISE EXCEPTION
      'Adjustment would result in negative physical stock (%).',
      v_next_physical;
  END IF;

  IF v_next_physical < v_inv.reserved_quantity THEN
    RAISE EXCEPTION
      'Physical stock (%) cannot be less than reserved stock (%).',
      v_next_physical,
      v_inv.reserved_quantity;
  END IF;

  UPDATE public.inventory
  SET physical_quantity = v_next_physical
  WHERE id = v_inv.id
  RETURNING * INTO v_inv;

  INSERT INTO public.stock_movements (
    product_id,
    location_id,
    movement_type,
    quantity,
    reference_type,
    reference_id,
    reason,
    performed_by
  )
  VALUES (
    p_product_id,
    p_location_id,
    'adjustment',
    p_quantity_delta,
    'inventory',
    v_inv.id,
    v_clean_reason,
    v_profile.id
  );

  INSERT INTO public.activity_logs (
    actor_id,
    action,
    entity_type,
    entity_id,
    description,
    metadata
  )
  VALUES (
    v_profile.id,
    'stock_adjustment',
    'inventory',
    v_inv.id,
    'Adjusted stock by ' || p_quantity_delta,
    jsonb_build_object(
      'product_id', p_product_id,
      'location_id', p_location_id,
      'quantity_delta', p_quantity_delta,
      'new_physical_quantity', v_next_physical,
      'reason', v_clean_reason
    )
  );

  RETURN v_inv;
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. EXECUTE PERMISSIONS (REVOKE FROM PUBLIC, GRANT TO AUTHENTICATED ONLY)
-- ----------------------------------------------------------------------------

REVOKE ALL ON FUNCTION public.rpc_confirm_order(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.rpc_mark_order_ready_for_pickup(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.rpc_complete_order_pickup(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.rpc_cancel_order(UUID, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.rpc_dispatch_transfer(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.rpc_receive_transfer(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.rpc_record_stock_in(UUID, UUID, INTEGER, TEXT, TEXT, UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.rpc_adjust_stock(UUID, UUID, INTEGER, TEXT) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.rpc_confirm_order(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_mark_order_ready_for_pickup(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_complete_order_pickup(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_cancel_order(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_dispatch_transfer(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_receive_transfer(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_record_stock_in(UUID, UUID, INTEGER, TEXT, TEXT, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_adjust_stock(UUID, UUID, INTEGER, TEXT) TO authenticated;
