-- ============================================================================
-- NURDIA.CO — PHASE 3.2.1: DATABASE INTEGRITY HARDENING
-- Additive migration hardening transfer cancellation, order lifecycle,
-- parent-row locking on order/transfer items, and historical immutability.
--
-- IMPORTANT:
-- - Previous migrations (20261222000100 & 20261222000200) are preserved intact.
-- - Do NOT apply to live Supabase without explicit review and approval.
-- - Note on PostgreSQL triggers: database owners and superusers can bypass
--   ordinary trigger protections (e.g., via DISABLE TRIGGER or direct DDL).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. HISTORICAL IMMUTABILITY (FIX %d PLACEHOLDER + ADD TRUNCATE PROTECTION)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.prevent_history_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION
    'Historical records in %.% are immutable and cannot be modified via %.',
    TG_TABLE_SCHEMA,
    TG_TABLE_NAME,
    TG_OP;
END;
$$;

-- Row-level UPDATE/DELETE protection (re-verified)
DROP TRIGGER IF EXISTS trg_stock_movements_immutable ON public.stock_movements;
CREATE TRIGGER trg_stock_movements_immutable
  BEFORE UPDATE OR DELETE ON public.stock_movements
  FOR EACH ROW EXECUTE FUNCTION public.prevent_history_mutation();

DROP TRIGGER IF EXISTS trg_activity_logs_immutable ON public.activity_logs;
CREATE TRIGGER trg_activity_logs_immutable
  BEFORE UPDATE OR DELETE ON public.activity_logs
  FOR EACH ROW EXECUTE FUNCTION public.prevent_history_mutation();

-- Statement-level TRUNCATE protection
DROP TRIGGER IF EXISTS trg_stock_movements_no_truncate ON public.stock_movements;
CREATE TRIGGER trg_stock_movements_no_truncate
  BEFORE TRUNCATE ON public.stock_movements
  FOR EACH STATEMENT EXECUTE FUNCTION public.prevent_history_mutation();

DROP TRIGGER IF EXISTS trg_activity_logs_no_truncate ON public.activity_logs;
CREATE TRIGGER trg_activity_logs_no_truncate
  BEFORE TRUNCATE ON public.activity_logs
  FOR EACH STATEMENT EXECUTE FUNCTION public.prevent_history_mutation();

-- ----------------------------------------------------------------------------
-- 2. STRICT ORDER LIFECYCLE (draft -> confirmed -> ready_for_pickup -> completed)
--    Disallows confirmed -> completed directly.
--    Stock mutations will be handled via atomic RPC functions in a later phase.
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

  IF OLD.status = 'confirmed' AND NEW.status NOT IN ('ready_for_pickup', 'cancelled') THEN
    RAISE EXCEPTION
      'Invalid order status transition from "%" to "%". Order must become "ready_for_pickup" first.',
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

-- ----------------------------------------------------------------------------
-- 3. ORDER ITEM CONCURRENCY SAFETY (PARENT-ROW FOR SHARE LOCKING)
--    Prevents race conditions between concurrent order confirmation and
--    INSERT/UPDATE/DELETE on order_items. When order_id changes on UPDATE,
--    parent rows are locked in deterministic UUID order to avoid deadlocks.
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.lock_order_items_after_confirm()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_status public.order_status;
  v_rec RECORD;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.order_id IS DISTINCT FROM OLD.order_id THEN
    FOR v_rec IN
      SELECT id, status
      FROM public.orders
      WHERE id IN (OLD.order_id, NEW.order_id)
      ORDER BY id
      FOR SHARE
    LOOP
      IF v_rec.status IS DISTINCT FROM 'draft' THEN
        RAISE EXCEPTION
          'Order items cannot be moved or modified when order % has status "%" (must be "draft").',
          v_rec.id,
          v_rec.status;
      END IF;
    END LOOP;

    RETURN NEW;
  END IF;

  SELECT status INTO v_status
  FROM public.orders
  WHERE id = COALESCE(NEW.order_id, OLD.order_id)
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Parent order not found for order item operation.';
  END IF;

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
-- 4. TRANSFER CANCELLATION SAFETY & PARENT-ROW LOCKING ON TRANSFER ITEMS
--    - Disallows in_transit -> cancelled (only draft -> cancelled is allowed).
--    - In-transit reversal requires a dedicated atomic RPC function in a
--      later phase so source stock is safely restored.
-- ----------------------------------------------------------------------------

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

  IF OLD.status = 'in_transit' AND NEW.status <> 'received' THEN
    RAISE EXCEPTION
      'Invalid transfer status transition from "%" to "%". In-transit transfers cannot be cancelled directly without an atomic stock-reversal RPC.',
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

CREATE OR REPLACE FUNCTION public.lock_transfer_items_after_dispatch()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_status public.transfer_status;
  v_rec RECORD;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.transfer_id IS DISTINCT FROM OLD.transfer_id THEN
    FOR v_rec IN
      SELECT id, status
      FROM public.stock_transfers
      WHERE id IN (OLD.transfer_id, NEW.transfer_id)
      ORDER BY id
      FOR SHARE
    LOOP
      IF v_rec.status IS DISTINCT FROM 'draft' THEN
        RAISE EXCEPTION
          'Transfer items cannot be moved or modified when transfer % has status "%" (must be "draft").',
          v_rec.id,
          v_rec.status;
      END IF;
    END LOOP;

    RETURN NEW;
  END IF;

  SELECT status INTO v_status
  FROM public.stock_transfers
  WHERE id = COALESCE(NEW.transfer_id, OLD.transfer_id)
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Parent transfer not found for transfer item operation.';
  END IF;

  IF v_status IS DISTINCT FROM 'draft' THEN
    RAISE EXCEPTION
      'Transfer items cannot be modified when transfer status is "%" (must be "draft").',
      v_status;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_stock_transfer_items_lock ON public.stock_transfer_items;
CREATE TRIGGER trg_stock_transfer_items_lock
  BEFORE INSERT OR UPDATE OR DELETE ON public.stock_transfer_items
  FOR EACH ROW EXECUTE FUNCTION public.lock_transfer_items_after_dispatch();
