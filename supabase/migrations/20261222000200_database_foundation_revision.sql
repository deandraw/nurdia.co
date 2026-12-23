-- ============================================================================
-- NURDIA.CO — PHASE 3.2 REVISION: DATABASE FOUNDATION REVIEW
-- Additive migration refining constraints, immutability, and state integrity
-- on top of 20261222000100_initial_schema.sql.
--
-- IMPORTANT:
-- - Original migration 20261222000100_initial_schema.sql is preserved intact.
-- - Do NOT apply to live Supabase without explicit review and approval.
-- - Row Level Security remains enabled with zero permissive policies until
--   Phase 3.3 (Authentication & Role-Based RLS).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. STOCK MOVEMENT QUANTITY SIGN CONVENTIONS
--    - stock_in          : positive (> 0)
--    - stock_out         : negative (< 0)
--    - reservation       : positive (> 0)
--    - release           : negative (< 0)
--    - adjustment        : positive or negative (<> 0)
--    - transfer_dispatch : negative (< 0)
--    - transfer_receipt  : positive (> 0)
-- ----------------------------------------------------------------------------

ALTER TABLE public.stock_movements
  DROP CONSTRAINT IF EXISTS chk_stock_movements_quantity_sign;

ALTER TABLE public.stock_movements
  ADD CONSTRAINT chk_stock_movements_quantity_sign CHECK (
    (movement_type = 'stock_in' AND quantity > 0)
    OR (movement_type = 'stock_out' AND quantity < 0)
    OR (movement_type = 'reservation' AND quantity > 0)
    OR (movement_type = 'release' AND quantity < 0)
    OR (movement_type = 'adjustment' AND quantity <> 0)
    OR (movement_type = 'transfer_dispatch' AND quantity < 0)
    OR (movement_type = 'transfer_receipt' AND quantity > 0)
  );

ALTER TABLE public.stock_movements
  DROP CONSTRAINT IF EXISTS chk_stock_movements_reference_type_nonempty;

ALTER TABLE public.stock_movements
  ADD CONSTRAINT chk_stock_movements_reference_type_nonempty CHECK (
    reference_type IS NULL OR btrim(reference_type) <> ''
  );

-- ----------------------------------------------------------------------------
-- 2. IMMUTABILITY PROTECTION FOR HISTORICAL LOGS
--    Prevent UPDATE and DELETE on stock_movements and activity_logs.
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.prevent_history_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION
    'Historical records in %.% are immutable and cannot be %d.',
    TG_TABLE_SCHEMA,
    TG_TABLE_NAME,
    lower(TG_OP);
END;
$$;

DROP TRIGGER IF EXISTS trg_stock_movements_immutable ON public.stock_movements;
CREATE TRIGGER trg_stock_movements_immutable
  BEFORE UPDATE OR DELETE ON public.stock_movements
  FOR EACH ROW EXECUTE FUNCTION public.prevent_history_mutation();

DROP TRIGGER IF EXISTS trg_activity_logs_immutable ON public.activity_logs;
CREATE TRIGGER trg_activity_logs_immutable
  BEFORE UPDATE OR DELETE ON public.activity_logs
  FOR EACH ROW EXECUTE FUNCTION public.prevent_history_mutation();

-- ----------------------------------------------------------------------------
-- 3. ORDER & ORDER_ITEMS STATUS INTEGRITY
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.enforce_order_status_transition()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;

  IF OLD.status IN ('completed', 'cancelled') THEN
    RAISE EXCEPTION
      'Order % is in terminal status "%" and cannot transition to "%".',
      OLD.order_code,
      OLD.status,
      NEW.status;
  END IF;

  IF OLD.status = 'draft' AND NEW.status NOT IN ('confirmed', 'cancelled') THEN
    RAISE EXCEPTION
      'Invalid order status transition from "%" to "%".',
      OLD.status,
      NEW.status;
  END IF;

  IF OLD.status = 'confirmed' AND NEW.status NOT IN ('ready_for_pickup', 'completed', 'cancelled') THEN
    RAISE EXCEPTION
      'Invalid order status transition from "%" to "%".',
      OLD.status,
      NEW.status;
  END IF;

  IF OLD.status = 'ready_for_pickup' AND NEW.status NOT IN ('completed', 'cancelled') THEN
    RAISE EXCEPTION
      'Invalid order status transition from "%" to "%".',
      OLD.status,
      NEW.status;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_orders_status_transition ON public.orders;
CREATE TRIGGER trg_orders_status_transition
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.enforce_order_status_transition();

-- Lock order_items once the parent order leaves 'draft' status so reserved
-- quantities and financial totals remain consistent.
CREATE OR REPLACE FUNCTION public.lock_order_items_after_confirm()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_status public.order_status;
  v_order_id UUID;
BEGIN
  v_order_id := COALESCE(NEW.order_id, OLD.order_id);

  SELECT status INTO v_status
  FROM public.orders
  WHERE id = v_order_id;

  IF v_status IS DISTINCT FROM 'draft' THEN
    RAISE EXCEPTION
      'Order items cannot be modified once order status is "%" (must be "draft").',
      v_status;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_order_items_lock_after_confirm ON public.order_items;
CREATE TRIGGER trg_order_items_lock_after_confirm
  BEFORE INSERT OR UPDATE OR DELETE ON public.order_items
  FOR EACH ROW EXECUTE FUNCTION public.lock_order_items_after_confirm();

-- ----------------------------------------------------------------------------
-- 4. STOCK TRANSFER INTEGRITY & ITEM LOCK AFTER DISPATCH
-- ----------------------------------------------------------------------------

ALTER TABLE public.stock_transfers
  DROP CONSTRAINT IF EXISTS chk_transfer_timestamps_and_receiver;

ALTER TABLE public.stock_transfers
  ADD CONSTRAINT chk_transfer_timestamps_and_receiver CHECK (
    (status NOT IN ('in_transit', 'received') OR dispatched_at IS NOT NULL)
    AND (status <> 'received' OR (received_at IS NOT NULL AND received_by IS NOT NULL))
    AND (dispatched_at IS NULL OR received_at IS NULL OR received_at >= dispatched_at)
  );

CREATE OR REPLACE FUNCTION public.enforce_transfer_status_transition()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.status <> 'draft' AND (
    NEW.source_location_id IS DISTINCT FROM OLD.source_location_id
    OR NEW.destination_location_id IS DISTINCT FROM OLD.destination_location_id
  ) THEN
    RAISE EXCEPTION
      'Transfer % locations cannot be changed after leaving draft status.',
      OLD.transfer_code;
  END IF;

  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;

  IF OLD.status IN ('received', 'cancelled') THEN
    RAISE EXCEPTION
      'Transfer % is in terminal status "%" and cannot transition to "%".',
      OLD.transfer_code,
      OLD.status,
      NEW.status;
  END IF;

  IF OLD.status = 'draft' AND NEW.status NOT IN ('in_transit', 'cancelled') THEN
    RAISE EXCEPTION
      'Invalid transfer status transition from "%" to "%".',
      OLD.status,
      NEW.status;
  END IF;

  IF OLD.status = 'in_transit' AND NEW.status NOT IN ('received', 'cancelled') THEN
    RAISE EXCEPTION
      'Invalid transfer status transition from "%" to "%".',
      OLD.status,
      NEW.status;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_stock_transfers_status_transition ON public.stock_transfers;
CREATE TRIGGER trg_stock_transfers_status_transition
  BEFORE UPDATE ON public.stock_transfers
  FOR EACH ROW EXECUTE FUNCTION public.enforce_transfer_status_transition();

-- Ensure transfer items cannot be added, edited, or deleted after dispatch
-- (i.e., once parent transfer leaves 'draft' status).
CREATE OR REPLACE FUNCTION public.lock_transfer_items_after_dispatch()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_status public.transfer_status;
  v_transfer_id UUID;
BEGIN
  v_transfer_id := COALESCE(NEW.transfer_id, OLD.transfer_id);

  SELECT status INTO v_status
  FROM public.stock_transfers
  WHERE id = v_transfer_id;

  IF v_status IS DISTINCT FROM 'draft' THEN
    RAISE EXCEPTION
      'Transfer items cannot be modified when transfer status is "%" (must be "draft").',
      v_status;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.transfer_id IS DISTINCT FROM OLD.transfer_id THEN
    SELECT status INTO v_status
    FROM public.stock_transfers
    WHERE id = NEW.transfer_id;

    IF v_status IS DISTINCT FROM 'draft' THEN
      RAISE EXCEPTION
        'Cannot move transfer item to transfer with status "%".',
        v_status;
    END IF;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_stock_transfer_items_lock ON public.stock_transfer_items;
CREATE TRIGGER trg_stock_transfer_items_lock
  BEFORE INSERT OR UPDATE OR DELETE ON public.stock_transfer_items
  FOR EACH ROW EXECUTE FUNCTION public.lock_transfer_items_after_dispatch();

-- ----------------------------------------------------------------------------
-- 5. NON-EMPTY TEXT & REPORTING INDEXES
-- ----------------------------------------------------------------------------

ALTER TABLE public.locations
  DROP CONSTRAINT IF EXISTS chk_locations_name_nonempty;
ALTER TABLE public.locations
  ADD CONSTRAINT chk_locations_name_nonempty CHECK (btrim(name) <> '');

ALTER TABLE public.categories
  DROP CONSTRAINT IF EXISTS chk_categories_name_nonempty;
ALTER TABLE public.categories
  ADD CONSTRAINT chk_categories_name_nonempty CHECK (btrim(name) <> '');

ALTER TABLE public.products
  DROP CONSTRAINT IF EXISTS chk_products_sku_name_nonempty;
ALTER TABLE public.products
  ADD CONSTRAINT chk_products_sku_name_nonempty CHECK (btrim(sku) <> '' AND btrim(name) <> '');

ALTER TABLE public.customers
  DROP CONSTRAINT IF EXISTS chk_customers_name_nonempty;
ALTER TABLE public.customers
  ADD CONSTRAINT chk_customers_name_nonempty CHECK (btrim(name) <> '');

ALTER TABLE public.orders
  DROP CONSTRAINT IF EXISTS chk_orders_code_nonempty;
ALTER TABLE public.orders
  ADD CONSTRAINT chk_orders_code_nonempty CHECK (btrim(order_code) <> '');

ALTER TABLE public.stock_transfers
  DROP CONSTRAINT IF EXISTS chk_transfers_code_nonempty;
ALTER TABLE public.stock_transfers
  ADD CONSTRAINT chk_transfers_code_nonempty CHECK (btrim(transfer_code) <> '');

ALTER TABLE public.activity_logs
  DROP CONSTRAINT IF EXISTS chk_activity_logs_nonempty;
ALTER TABLE public.activity_logs
  ADD CONSTRAINT chk_activity_logs_nonempty CHECK (
    btrim(action) <> '' AND btrim(entity_type) <> '' AND btrim(description) <> ''
  );

CREATE INDEX IF NOT EXISTS idx_orders_order_source ON public.orders(order_source);
