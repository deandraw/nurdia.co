# nurdia.co — Phase 3.5.1: Owner CRUD Integrity Hardening Report

**Date:** 2026-12-23  
**Migration:** [`supabase/migrations/20261223000200_owner_crud_integrity_hardening.sql`](../supabase/migrations/20261223000200_owner_crud_integrity_hardening.sql)  
**Test Environment:** Isolated disposable PostgreSQL 18.3 cluster (`localhost:55432`, database `nurdia_test`).  
**Production Supabase Status:** **Never accessed or modified.** `.env.local` and all 8 prior migrations remain untouched.

---

## 1. Audit Findings

1. **Inactive Products in Draft Orders:** `rpc_upsert_draft_order_item` in `20261223000100_owner_crud_rpcs.sql` did not check `products.is_active`, allowing deactivated products to be added to new or existing draft orders.
2. **Category Uniqueness Under Concurrency:** `public.categories.name` had a case-sensitive `UNIQUE` constraint; `rpc_create_category` and `rpc_update_category` relied on `IF EXISTS` checks with `lower(name)`, which could race under concurrent transactions.
3. **Draft Transfers & Inactive Products (Design Decision):** Inactive products intentionally remain transferable in `rpc_upsert_draft_transfer_item` so existing physical stock at Bandung Kota or Majalaya can still be rebalanced between hubs after catalog deactivation.
4. **Already Guaranteed by Existing Constraints:** `products.sku` (`UNIQUE` + uppercased in RPC), `orders.order_code` (`UNIQUE`), `stock_transfers.transfer_code` (`UNIQUE`), historical `order_items` snapshots, draft-only editing triggers, and zero inventory mutation during draft operations were already enforced.

---

## 2. Changes Made in `20261223000200_owner_crud_integrity_hardening.sql`

- **Non-Destructive Duplicate Pre-Check + Case-Insensitive Unique Index:**
  - Checks `public.categories` for existing `lower(btrim(name))` duplicates before creating the index (raises an exception without deleting/merging data if duplicates exist).
  - Creates `CREATE UNIQUE INDEX IF NOT EXISTS uq_categories_name_lower ON public.categories (lower(btrim(name)));`.
- **Hardened `rpc_create_category` & `rpc_update_category`:**
  - Catches `unique_violation` and raises `'Category "%" already exists.'`.
  - Preserves exact signatures, `SECURITY DEFINER`, `SET search_path = pg_catalog, public`, `_require_profile(ARRAY['owner']::public.user_role[])`, and grants.
- **Hardened `rpc_upsert_draft_order_item`:**
  - Locks the `public.products` row `FOR SHARE` to prevent concurrent deactivation races.
  - Rejects inactive products (`IF NOT v_product.is_active`) with `'Inactive product "%" (%) cannot be added to a draft order.'`.
  - Leaves already-confirmed orders and historical snapshots unaffected.

---

## 3. Runtime Test Results (9/9 Migrations, 8/8 Tests `PASS`)

Executed via `test_phase_3_5_1.mjs` using separate `pg.Pool` connections:

| Test | Status | Observed Result |
|---|---|---|
| Case-insensitive duplicate category rejected (`Skincare` vs `SKINCARE`) | **PASS** | `Category "SKINCARE" already exists.` |
| Concurrent duplicate category creation (`Parfum` vs `parfum`) | **PASS** | `wins=1, fails=1` |
| Concurrent category updates to same name (`SharedCat` vs `sharedcat`) | **PASS** | `wins=1, fails=1` |
| Active product accepted in draft order | **PASS** | `quantity=2` |
| Inactive product rejected in draft order | **PASS** | `Inactive product "Inactive Prod" (INA-01) cannot be added to a draft order.` |
| Confirmed order remains processable after product deactivation | **PASS** | Completed pickup (`status = 'completed'`) |
| Duplicate `order_code` and `transfer_code` rejected | **PASS** | Both rejected |
| Operational & Anon rejected on Owner CRUD RPCs | **PASS** | `op=P0001, anon=42501` |

**Cleanup:** Disposable database `nurdia_test` dropped and temporary PostgreSQL cluster stopped.

---

## 4. Remaining Limitations

- Frontend UI pages remain on mock data until frontend integration in a later phase.
- Supabase Storage upload/signed URLs for `products.image_path` and Supabase Auth user provisioning remain for subsequent phases.
