-- ============================================================================
-- NURDIA.CO — PHASE 3.3.1: RPC SECURITY & VALIDATION HARDENING
-- Additive migration hardening:
--   1. public._require_profile() — adds FOR SHARE row lock on caller profile
--      and explicitly revokes EXECUTE from PUBLIC, anon, and authenticated.
--   2. public.rpc_receive_transfer() — adds explicit IF NOT FOUND check after
--      destination inventory lookup/lock before updating stock or logging.
--
-- IMPORTANT:
-- - Previous migrations (20261222000100 through 20261222000400) are preserved
--   intact.
-- - Do NOT apply to live Supabase without explicit review and approval.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. PROFILE AUTHORIZATION LOCKING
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

  -- Lock caller profile row with FOR SHARE so role and primary_location_id
  -- cannot be concurrently modified during the authorized transaction.
  SELECT *
  INTO v_profile
  FROM public.profiles
  WHERE id = v_uid
  FOR SHARE;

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
REVOKE ALL ON FUNCTION public._require_profile(public.user_role[]) FROM anon;
REVOKE ALL ON FUNCTION public._require_profile(public.user_role[]) FROM authenticated;

-- ----------------------------------------------------------------------------
-- 2. TRANSFER RECEIPT DEFENSIVE VALIDATION
-- ----------------------------------------------------------------------------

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
  v_item_count INTEGER := 0;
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
    v_item_count := v_item_count + 1;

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

    IF NOT FOUND THEN
      RAISE EXCEPTION
        'Destination inventory record could not be retrieved or locked for product % at location %.',
        v_item.product_id,
        v_transfer.destination_location_id;
    END IF;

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

  IF v_item_count = 0 THEN
    RAISE EXCEPTION
      'Transfer % has no items and cannot be received.',
      v_transfer.transfer_code;
  END IF;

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
      'destination_location_id', v_transfer.destination_location_id,
      'item_count', v_item_count
    )
  );

  RETURN v_transfer;
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_receive_transfer(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.rpc_receive_transfer(UUID) TO authenticated;
