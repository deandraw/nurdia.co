# nurdia.co — Phase 3.4.2: PostgreSQL Runtime Security Test Report

**Date:** 2026-12-23  
**Environment Used:** Isolated, disposable local PostgreSQL 18.3 cluster (`localhost:55432`, database `nurdia_test`) with Supabase `auth` harness (`auth.users`, `auth.uid()`, `anon`, and `authenticated` roles).  
**Production Supabase Status:** **Never accessed or modified.** `.env.local` was not touched.

---

## 1. Environment & Tooling Status

| Component | Status | Notes |
|---|---|---|
| Local PostgreSQL 18.3 (`initdb` disposable cluster) | **Available & Used** | Started on `localhost:55432` for isolated runtime testing and stopped after cleanup. |
| Supabase CLI (`supabase`) | **Not Installed** | Not present in `PATH`. |
| Docker (`docker`) | **Not Installed** | Not present in `PATH`. |
| PostgREST / GoTrue HTTP Layer | **BLOCKED** | Cannot run local PostgREST/GoTrue containers without Docker + Supabase CLI. SQL-level privilege, RLS, view, RPC, and concurrency tests were executed directly against PostgreSQL 18.3. |

---

## 2. Migration Application Results (7/7 PASS)

All seven migrations applied sequentially (`ON_ERROR_STOP=1`) with zero errors:

| Migration | Status |
|---|---|
| `20261222000100_initial_schema.sql` | **PASS** |
| `20261222000200_database_foundation_revision.sql` | **PASS** |
| `20261222000300_database_integrity_hardening.sql` | **PASS** |
| `20261222000400_atomic_database_operations.sql` | **PASS** |
| `20261222000500_rpc_security_validation_hardening.sql` | **PASS** |
| `20261222000600_authentication_rls.sql` | **PASS** |
| `20261222000700_data_exposure_hardening.sql` | **PASS** |

---

## 3. Owner Authorization Test Results (`SET LOCAL ROLE authenticated`, `sub = TEST_OWNER`)

| Test | Status | Observed Result |
|---|---|---|
| Read all locations | **PASS** | `count=2` (`Bandung Kota`, `Majalaya`) |
| `rpc_list_products()` returns `purchase_price` & `selling_price` | **PASS** | Returned 2 products with both prices |
| Read inventory across both locations | **PASS** | `count=4` |
| Read orders across both locations | **PASS** | `count=5` |
| Read all customers | **PASS** | `count=2` |
| Read all transfers | **PASS** | `count=2` |

---

## 4. Operational Authorization Test Results (`SET LOCAL ROLE authenticated`, `sub = TEST_OPERATIONAL` @ Majalaya)

| Test | Status | Observed Result |
|---|---|---|
| Read own profile only | **PASS** | `1` row (`id = OP_ID`) |
| Read `operational_products` | **PASS** | `2` rows |
| Read Majalaya inventory only (no Bandung Kota) | **PASS** | `rows=2` (all Majalaya) |
| Read Majalaya orders only (no Bandung Kota) | **PASS** | `rows=4` (all Majalaya) |
| Read only customers with Majalaya orders | **PASS** | `1` row (`TEST Cust Majalaya`) |
| Cannot see outgoing `Majalaya -> Bandung` or `draft` transfers | **PASS** | `rows=0` |
| Direct `UPDATE` on `public.inventory` rejected | **PASS** | `SQLSTATE=42501` |
| Self-escalation `UPDATE` on `public.profiles` rejected | **PASS** | `SQLSTATE=42501` |

---

## 5. Anonymous & Profile-less Access Test Results

| Test | Status | Observed Result |
|---|---|---|
| `anon` `SELECT` on `public.orders` rejected | **PASS** | `SQLSTATE=42501` |
| `anon` `SELECT` on `public.operational_products` rejected | **PASS** | `SQLSTATE=42501` |
| `anon` `EXECUTE` on `public.rpc_list_products()` rejected | **PASS** | `SQLSTATE=42501` |
| Profile-less `authenticated` user reading `operational_products` | **PASS** | `rows=0` |
| Profile-less `authenticated` user calling `rpc_confirm_order` | **PASS** | `SQLSTATE=P0001` |

---

## 6. Product Price Exposure Test Results

| Test | Status | Observed Result |
|---|---|---|
| Owner `rpc_list_products()` exposes `purchase_price` | **PASS** | `purchase_price` & `selling_price` returned |
| `operational_products` excludes `purchase_price` & includes `selling_price` | **PASS** | Columns: `id, category_id, name, sku, variant_name, description, selling_price, image_path, is_active, created_at, updated_at` |
| Operational direct `SELECT purchase_price FROM public.products` rejected | **PASS** | `SQLSTATE=42501` |
| Operational `rpc_list_products()` rejected | **PASS** | `SQLSTATE=P0001` |
| Nested PostgREST relationship embed via HTTP (`order_items?select=*,products(*)`) | **BLOCKED** | PostgREST container unavailable without Docker/Supabase CLI (underlying `SELECT` privilege on `public.products` is verified revoked: `SQLSTATE=42501`) |

---

## 7. RPC Authorization Test Results

| Test | Status | Observed Result |
|---|---|---|
| Operational rejected by `rpc_confirm_order` | **PASS** | `SQLSTATE=P0001` |
| Operational rejected by `rpc_cancel_order` | **PASS** | `SQLSTATE=P0001` |
| Operational rejected by `rpc_dispatch_transfer` | **PASS** | `SQLSTATE=P0001` |
| Operational rejected by `rpc_record_stock_in` | **PASS** | `SQLSTATE=P0001` |
| Operational rejected by `rpc_adjust_stock` | **PASS** | `SQLSTATE=P0001` |
| Operational rejected on Bandung `rpc_mark_order_ready_for_pickup` | **PASS** | `SQLSTATE=P0001` |
| Operational rejected on Bandung `rpc_receive_transfer` | **PASS** | `SQLSTATE=P0001` |

---

## 8. Order & Inventory Integrity Results

| Test | Status | Observed Result |
|---|---|---|
| Order confirmation reserves stock | **PASS** | `physical=9, reserved=2` |
| Direct `confirmed -> completed` pickup shortcut rejected | **PASS** | `SQLSTATE=P0001` |
| Complete pickup deducts physical & reserved stock | **PASS** | `physical=7, reserved=0` |
| Duplicate pickup rejected | **PASS** | `SQLSTATE=P0001` |
| Order cancellation releases reservation | **PASS** | `physical=7, reserved=0` |
| Dispatch deducts source without increasing destination | **PASS** | `src=8, dst=7` |
| Receive increases destination stock once | **PASS** | `dst=9` |
| Duplicate transfer receipt rejected | **PASS** | `SQLSTATE=P0001` |
| Negative stock adjustment rejected | **PASS** | `SQLSTATE=P0001` |
| Historical immutability blocks `UPDATE`, `DELETE`, `TRUNCATE` | **PASS** | `SQLSTATE=P0001` on all three |

---

## 9. Concurrency Test Results (`pg.Pool` + `Promise.allSettled`)

| Test | Status | Observed Result |
|---|---|---|
| Two simultaneous `rpc_confirm_order` calls competing for 5 available units (4 each) | **PASS** | `wins=1, fails=1`, `reserved=4 <= 5` |
| Two simultaneous `rpc_complete_order_pickup` calls for the same order | **PASS** | `wins=1, fails=1`, `physical=1, reserved=0` |
| Two simultaneous `rpc_receive_transfer` calls for the same `in_transit` transfer | **PASS** | `wins=1, fails=1` |

---

## 10. Cleanup & Known Limitations

- **Cleanup:** **PASS** — dropped disposable database `nurdia_test` and stopped the temporary PostgreSQL 18 cluster cleanly.
- **Known Limitations:**
  - HTTP-layer PostgREST embed queries and GoTrue JWT minting could not be executed locally because **Supabase CLI** and **Docker** are not installed on this machine (`BLOCKED`).
  - Owner CRUD RPCs for `products`, `categories`, `customers`, `draft` `orders`, and `draft` `stock_transfers` remain to be added in Phase 3.5+ before frontend write integration.
- **Production Supabase Confirmation:** Confirmed **never accessed or modified**.
