# nurdia.co — Phase 3.5.2: Order Snapshot & Activity Log Hardening Report

**Date:** 2026-12-23  
**Migration:** [`supabase/migrations/20261223000300_order_snapshot_activity_hardening.sql`](../supabase/migrations/20261223000300_order_snapshot_activity_hardening.sql)  
**Test Environment:** Isolated disposable PostgreSQL 18.3 cluster (`localhost:55432`, database `nurdia_test`).  
**Production Supabase Status:** **Never accessed or modified.** `.env.local` and all 9 prior migrations remain untouched.

---

## 1. Functions Modified (4 Owner-Only RPCs)

| Function | Hardening Applied |
|---|---|
| `rpc_upsert_draft_order_item(p_order_id, p_product_id, p_quantity)` | On `INSERT`: captures `name`, `sku`, `variant_name`, `selling_price` and logs `order_item_added` (`previous_quantity: 0`). On `UPDATE`: updates **only** `quantity`, preserves all original snapshot columns, and logs `order_item_quantity_updated` **only** when `quantity` changes. |
| `rpc_remove_draft_order_item(p_order_id, p_product_id)` | Locks and captures item snapshot + quantity before `DELETE`, then logs `order_item_removed` (`new_quantity: 0`). |
| `rpc_upsert_draft_transfer_item(p_transfer_id, p_product_id, p_quantity)` | Logs `transfer_item_added` on insert and `transfer_item_quantity_updated` **only** when `quantity` changes. |
| `rpc_remove_draft_transfer_item(p_transfer_id, p_product_id)` | Locks and captures item + product details before `DELETE`, then logs `transfer_item_removed` (`new_quantity: 0`). |

All 4 functions preserve `SECURITY DEFINER`, `SET search_path = pg_catalog, public`, `_require_profile(ARRAY['owner']::public.user_role[])`, `REVOKE ALL ... FROM PUBLIC, anon`, and `GRANT EXECUTE ... TO authenticated`.

---

## 2. Runtime Test Results (10/10 Migrations, 6/6 Test Suites `PASS`)

Executed against disposable PostgreSQL 18.3 (`test_phase_3_5_2.mjs`):

| Test | Status | Observed Result |
|---|---|---|
| Existing draft order item preserves original snapshots (`Serum Old`, `OLD-01`, `30ml`, `50000.00`) when product updated (`Serum New`, `75000`) & quantity updated (`2 -> 4`) | **PASS** | `name=Serum Old, sku=OLD-01, price=50000.00` |
| New draft order item captures latest product values (`Cream`, `60000`) | **PASS** | Captured latest snapshot |
| Order item activity logs (`added`, `qty updated` once, `added`, `removed`) + unchanged qty (`4 -> 4`) skipped | **PASS** | `4` log entries with exact metadata |
| Transfer item activity logs (`added`, `qty updated` once, `removed`) + unchanged qty (`5 -> 5`) skipped | **PASS** | `3` log entries with exact metadata |
| Confirmed order item edit rejected & leaves zero orphaned activity logs | **PASS** | `logCountBefore === logCountAfter` |
| Operational (`P0001`) and Anon (`42501`) rejected on item RPCs | **PASS** | Rejected |

**Cleanup:** Disposable database `nurdia_test` dropped and temporary cluster stopped.

---

## 3. Limitations

- Frontend UI pages remain on mock data until frontend integration in a later phase.
- PostgREST HTTP-layer testing remains blocked locally until tested against a containerized Supabase instance.
