-- ============================================================================
-- NURDIA.CO — PHASE 3.4: AUTHENTICATION & ROW LEVEL SECURITY (RLS)
-- Implements:
--   1. Non-recursive RLS helper functions (current_profile_role,
--      current_profile_location_id)
--   2. Least-privilege PostgreSQL grants (SELECT-only for authenticated,
--      no privileges for anon/PUBLIC)
--   3. Role- and location-scoped RLS policies across all 12 tables for:
--      - Nabila (owner)
--      - Dindin Fam (operational, scoped to primary_location_id)
--
-- IMPORTANT:
-- - Previous migrations (20261222000100 through 20261222000500) are preserved
--   intact.
-- - Do NOT apply to live Supabase without explicit review and approval.
-- - Direct INSERT/UPDATE/DELETE on business tables is intentionally NOT
--   granted to authenticated users; mutations must go through approved
--   SECURITY DEFINER RPC functions.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. RLS HELPER FUNCTIONS
--    SECURITY DEFINER with fixed search_path avoids recursive RLS evaluation
--    when policies on public.profiles or other tables check role/location.
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.current_profile_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT p.role
  FROM public.profiles p
  WHERE p.id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.current_profile_location_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT p.primary_location_id
  FROM public.profiles p
  WHERE p.id = auth.uid();
$$;

REVOKE ALL ON FUNCTION public.current_profile_role() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.current_profile_role() FROM anon;
GRANT EXECUTE ON FUNCTION public.current_profile_role() TO authenticated;

REVOKE ALL ON FUNCTION public.current_profile_location_id() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.current_profile_location_id() FROM anon;
GRANT EXECUTE ON FUNCTION public.current_profile_location_id() TO authenticated;

-- Re-assert that internal _require_profile() remains inaccessible directly
REVOKE ALL ON FUNCTION public._require_profile(public.user_role[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public._require_profile(public.user_role[]) FROM anon;
REVOKE ALL ON FUNCTION public._require_profile(public.user_role[]) FROM authenticated;

-- Re-assert that anon cannot execute any public RPCs
REVOKE ALL ON FUNCTION public.rpc_confirm_order(UUID) FROM anon;
REVOKE ALL ON FUNCTION public.rpc_mark_order_ready_for_pickup(UUID) FROM anon;
REVOKE ALL ON FUNCTION public.rpc_complete_order_pickup(UUID) FROM anon;
REVOKE ALL ON FUNCTION public.rpc_cancel_order(UUID, TEXT) FROM anon;
REVOKE ALL ON FUNCTION public.rpc_dispatch_transfer(UUID) FROM anon;
REVOKE ALL ON FUNCTION public.rpc_receive_transfer(UUID) FROM anon;
REVOKE ALL ON FUNCTION public.rpc_record_stock_in(UUID, UUID, INTEGER, TEXT, TEXT, UUID) FROM anon;
REVOKE ALL ON FUNCTION public.rpc_adjust_stock(UUID, UUID, INTEGER, TEXT) FROM anon;

-- ----------------------------------------------------------------------------
-- 2. LEAST-PRIVILEGE POSTGRESQL TABLE GRANTS
--    - Revoke all privileges from PUBLIC and anon.
--    - Grant SELECT only to authenticated on the 12 application tables.
--    - Direct INSERT/UPDATE/DELETE remain revoked so stock, order/transfer
--      statuses, profiles, and historical logs cannot bypass RPCs.
-- ----------------------------------------------------------------------------

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM authenticated;

GRANT SELECT ON
  public.profiles,
  public.locations,
  public.categories,
  public.products,
  public.customers,
  public.orders,
  public.order_items,
  public.inventory,
  public.stock_movements,
  public.stock_transfers,
  public.stock_transfer_items,
  public.activity_logs
TO authenticated;

-- ----------------------------------------------------------------------------
-- 3. ENSURE RLS IS ENABLED ON ALL 12 APPLICATION TABLES
-- ----------------------------------------------------------------------------

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_transfer_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 4. RLS POLICIES (READ ACCESS SCOPED BY ROLE & ASSIGNED LOCATION)
--    All policies target TO authenticated. No anon/public policies exist.
-- ----------------------------------------------------------------------------

-- A. profiles
DROP POLICY IF EXISTS profiles_select_owner ON public.profiles;
CREATE POLICY profiles_select_owner
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (public.current_profile_role() = 'owner');

DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
CREATE POLICY profiles_select_own
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (id = auth.uid());

-- B. locations (readable by owner and operational users)
DROP POLICY IF EXISTS locations_select_authenticated_roles ON public.locations;
CREATE POLICY locations_select_authenticated_roles
  ON public.locations
  FOR SELECT
  TO authenticated
  USING (public.current_profile_role() IN ('owner', 'operational'));

-- C. categories (readable by owner and operational users)
DROP POLICY IF EXISTS categories_select_authenticated_roles ON public.categories;
CREATE POLICY categories_select_authenticated_roles
  ON public.categories
  FOR SELECT
  TO authenticated
  USING (public.current_profile_role() IN ('owner', 'operational'));

-- D. products (readable by owner and operational users)
DROP POLICY IF EXISTS products_select_authenticated_roles ON public.products;
CREATE POLICY products_select_authenticated_roles
  ON public.products
  FOR SELECT
  TO authenticated
  USING (public.current_profile_role() IN ('owner', 'operational'));

-- E. orders
DROP POLICY IF EXISTS orders_select_owner ON public.orders;
CREATE POLICY orders_select_owner
  ON public.orders
  FOR SELECT
  TO authenticated
  USING (public.current_profile_role() = 'owner');

DROP POLICY IF EXISTS orders_select_operational ON public.orders;
CREATE POLICY orders_select_operational
  ON public.orders
  FOR SELECT
  TO authenticated
  USING (
    public.current_profile_role() = 'operational'
    AND public.current_profile_location_id() IS NOT NULL
    AND pickup_location_id = public.current_profile_location_id()
  );

-- F. order_items
DROP POLICY IF EXISTS order_items_select_owner ON public.order_items;
CREATE POLICY order_items_select_owner
  ON public.order_items
  FOR SELECT
  TO authenticated
  USING (public.current_profile_role() = 'owner');

DROP POLICY IF EXISTS order_items_select_operational ON public.order_items;
CREATE POLICY order_items_select_operational
  ON public.order_items
  FOR SELECT
  TO authenticated
  USING (
    public.current_profile_role() = 'operational'
    AND public.current_profile_location_id() IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.orders o
      WHERE o.id = order_items.order_id
        AND o.pickup_location_id = public.current_profile_location_id()
    )
  );

-- G. customers (operational users can only read customers with orders at their location)
DROP POLICY IF EXISTS customers_select_owner ON public.customers;
CREATE POLICY customers_select_owner
  ON public.customers
  FOR SELECT
  TO authenticated
  USING (public.current_profile_role() = 'owner');

DROP POLICY IF EXISTS customers_select_operational ON public.customers;
CREATE POLICY customers_select_operational
  ON public.customers
  FOR SELECT
  TO authenticated
  USING (
    public.current_profile_role() = 'operational'
    AND public.current_profile_location_id() IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.orders o
      WHERE o.customer_id = customers.id
        AND o.pickup_location_id = public.current_profile_location_id()
    )
  );

-- H. inventory
DROP POLICY IF EXISTS inventory_select_owner ON public.inventory;
CREATE POLICY inventory_select_owner
  ON public.inventory
  FOR SELECT
  TO authenticated
  USING (public.current_profile_role() = 'owner');

DROP POLICY IF EXISTS inventory_select_operational ON public.inventory;
CREATE POLICY inventory_select_operational
  ON public.inventory
  FOR SELECT
  TO authenticated
  USING (
    public.current_profile_role() = 'operational'
    AND public.current_profile_location_id() IS NOT NULL
    AND location_id = public.current_profile_location_id()
  );

-- I. stock_movements
DROP POLICY IF EXISTS stock_movements_select_owner ON public.stock_movements;
CREATE POLICY stock_movements_select_owner
  ON public.stock_movements
  FOR SELECT
  TO authenticated
  USING (public.current_profile_role() = 'owner');

DROP POLICY IF EXISTS stock_movements_select_operational ON public.stock_movements;
CREATE POLICY stock_movements_select_operational
  ON public.stock_movements
  FOR SELECT
  TO authenticated
  USING (
    public.current_profile_role() = 'operational'
    AND public.current_profile_location_id() IS NOT NULL
    AND location_id = public.current_profile_location_id()
  );

-- J. stock_transfers (operational users only see incoming transfers to their location)
DROP POLICY IF EXISTS stock_transfers_select_owner ON public.stock_transfers;
CREATE POLICY stock_transfers_select_owner
  ON public.stock_transfers
  FOR SELECT
  TO authenticated
  USING (public.current_profile_role() = 'owner');

DROP POLICY IF EXISTS stock_transfers_select_operational ON public.stock_transfers;
CREATE POLICY stock_transfers_select_operational
  ON public.stock_transfers
  FOR SELECT
  TO authenticated
  USING (
    public.current_profile_role() = 'operational'
    AND public.current_profile_location_id() IS NOT NULL
    AND destination_location_id = public.current_profile_location_id()
    AND status IN ('in_transit', 'received')
  );

-- K. stock_transfer_items
DROP POLICY IF EXISTS stock_transfer_items_select_owner ON public.stock_transfer_items;
CREATE POLICY stock_transfer_items_select_owner
  ON public.stock_transfer_items
  FOR SELECT
  TO authenticated
  USING (public.current_profile_role() = 'owner');

DROP POLICY IF EXISTS stock_transfer_items_select_operational ON public.stock_transfer_items;
CREATE POLICY stock_transfer_items_select_operational
  ON public.stock_transfer_items
  FOR SELECT
  TO authenticated
  USING (
    public.current_profile_role() = 'operational'
    AND public.current_profile_location_id() IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.stock_transfers st
      WHERE st.id = stock_transfer_items.transfer_id
        AND st.destination_location_id = public.current_profile_location_id()
        AND st.status IN ('in_transit', 'received')
    )
  );

-- L. activity_logs (operational users only see logs for their accessible location records)
DROP POLICY IF EXISTS activity_logs_select_owner ON public.activity_logs;
CREATE POLICY activity_logs_select_owner
  ON public.activity_logs
  FOR SELECT
  TO authenticated
  USING (public.current_profile_role() = 'owner');

DROP POLICY IF EXISTS activity_logs_select_operational ON public.activity_logs;
CREATE POLICY activity_logs_select_operational
  ON public.activity_logs
  FOR SELECT
  TO authenticated
  USING (
    public.current_profile_role() = 'operational'
    AND public.current_profile_location_id() IS NOT NULL
    AND (
      (
        entity_type = 'order'
        AND EXISTS (
          SELECT 1
          FROM public.orders o
          WHERE o.id = activity_logs.entity_id
            AND o.pickup_location_id = public.current_profile_location_id()
        )
      )
      OR (
        entity_type = 'stock_transfer'
        AND EXISTS (
          SELECT 1
          FROM public.stock_transfers st
          WHERE st.id = activity_logs.entity_id
            AND st.destination_location_id = public.current_profile_location_id()
            AND st.status IN ('in_transit', 'received')
        )
      )
      OR (
        entity_type = 'inventory'
        AND EXISTS (
          SELECT 1
          FROM public.inventory inv
          WHERE inv.id = activity_logs.entity_id
            AND inv.location_id = public.current_profile_location_id()
        )
      )
    )
  );
