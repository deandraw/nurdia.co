-- ============================================================================
-- NURDIA.CO — PHASE 3.4.1: DATA EXPOSURE & PERMISSION HARDENING
-- Protects sensitive purchase_price (modal) from operational accounts and
-- enforces strict column/view/RPC separation:
--   1. Creates public.operational_products view (excludes purchase_price).
--   2. Revokes direct SELECT on public.products from authenticated, anon, PUBLIC.
--   3. Grants SELECT on public.operational_products to authenticated only.
--   4. Creates Owner-only RPC public.rpc_list_products() returning full
--      public.products records (including purchase_price) for Owner only.
--
-- IMPORTANT:
-- - Previous migrations (20261222000100 through 20261222000600) are preserved
--   intact.
-- - Do NOT apply to live Supabase without explicit review and approval.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. OPERATIONAL-SAFE PRODUCT VIEW (EXCLUDES purchase_price)
--    Security behavior:
--    - Runs with view-owner privileges (default security_invoker = false) so
--      authenticated users can read safe columns without needing direct SELECT
--      privilege on public.products.
--    - Explicitly enforces public.current_profile_role() IN ('owner', 'operational')
--      inside the view WHERE clause so unauthenticated or profile-less callers
--      receive zero rows.
--    - NEVER includes purchase_price.
-- ----------------------------------------------------------------------------

CREATE OR REPLACE VIEW public.operational_products AS
SELECT
  p.id,
  p.category_id,
  p.name,
  p.sku,
  p.variant_name,
  p.description,
  p.selling_price,
  p.image_path,
  p.is_active,
  p.created_at,
  p.updated_at
FROM public.products p
WHERE public.current_profile_role() IN ('owner', 'operational');

-- ----------------------------------------------------------------------------
-- 2. RESTRICT DIRECT ACCESS TO public.products & GRANT SAFE VIEW ACCESS
--    Revoking direct SELECT on public.products from authenticated blocks both
--    direct queries and nested PostgREST embeds (e.g. order_items->products)
--    that could otherwise expose purchase_price.
--    Existing RLS policy on public.products is retained for defense-in-depth.
-- ----------------------------------------------------------------------------

REVOKE ALL ON TABLE public.products FROM PUBLIC;
REVOKE ALL ON TABLE public.products FROM anon;
REVOKE SELECT ON TABLE public.products FROM authenticated;

REVOKE ALL ON TABLE public.operational_products FROM PUBLIC;
REVOKE ALL ON TABLE public.operational_products FROM anon;
GRANT SELECT ON TABLE public.operational_products TO authenticated;

-- ----------------------------------------------------------------------------
-- 3. OWNER-ONLY FULL PRODUCT LIST RPC (INCLUDES purchase_price)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.rpc_list_products()
RETURNS SETOF public.products
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  PERFORM public._require_profile(ARRAY['owner']::public.user_role[]);

  RETURN QUERY
  SELECT p.*
  FROM public.products p
  ORDER BY p.name ASC, p.sku ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_list_products() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.rpc_list_products() FROM anon;
GRANT EXECUTE ON FUNCTION public.rpc_list_products() TO authenticated;
