# nurdia.co — Phase 3.5: Owner CRUD RPC Implementation Report

**Date:** 2026-12-23  
**Migration:** [`supabase/migrations/20261223000100_owner_crud_rpcs.sql`](../supabase/migrations/20261223000100_owner_crud_rpcs.sql)  
**Test Environment:** Isolated disposable PostgreSQL 18.3 cluster (`localhost:55432`, database `nurdia_test`).  
**Production Supabase Status:** **Never accessed or modified.** `.env.local` and all 7 prior migrations remain untouched.

---

## 1. Functions Created (19 Owner-Only RPCs)

| Domain | Function | Purpose |
|---|---|---|
| **Categories** | `rpc_create_category(p_name, p_description)` | Create unique category |
| | `rpc_update_category(p_category_id, p_name, p_description)` | Lock & update category |
| | `rpc_delete_category(p_category_id)` | Delete only if unreferenced by `products` |
| **Products** | `rpc_create_product(p_category_id, p_name, p_sku, p_variant_name, p_description, p_purchase_price, p_selling_price, p_image_path)` | Create product with uppercase SKU & non-negative prices |
| | `rpc_update_product(p_product_id, ...)` | Lock & update product details (historical `order_items` snapshots unaffected) |
| | `rpc_set_product_active(p_product_id, p_is_active)` | Deactivate or reactivate product without unsafe deletion |
| **Customers** | `rpc_create_customer(p_name, p_phone, p_address, p_notes)` | Create customer |
| | `rpc_update_customer(p_customer_id, p_name, p_phone, p_address, p_notes)` | Lock & update customer |
| | `rpc_delete_customer(p_customer_id)` | Delete only if unreferenced by `orders` |
| **Draft Orders** | `rpc_create_draft_order(p_customer_id, p_order_source, p_pickup_location_id, p_order_code, p_notes)` | Create `draft` order (no inventory reservation) |
| | `rpc_update_draft_order(p_order_id, p_customer_id, p_order_source, p_pickup_location_id, p_notes)` | Lock & update while `status = 'draft'` |
| | `rpc_upsert_draft_order_item(p_order_id, p_product_id, p_quantity)` | Upsert item & snapshot `name`, `sku`, `variant_name`, `selling_price` while `draft` |
| | `rpc_remove_draft_order_item(p_order_id, p_product_id)` | Remove item while `draft` |
| | `rpc_delete_draft_order(p_order_id)` | Delete `draft` order & its items safely |
| **Draft Transfers** | `rpc_create_draft_transfer(p_source_location_id, p_destination_location_id, p_transfer_code, p_notes)` | Create `draft` transfer (`source <> destination`, no inventory mutation) |
| | `rpc_update_draft_transfer(p_transfer_id, p_source_location_id, p_destination_location_id, p_notes)` | Lock & update while `status = 'draft'` |
| | `rpc_upsert_draft_transfer_item(p_transfer_id, p_product_id, p_quantity)` | Upsert item quantity (`> 0`) while `draft` |
| | `rpc_remove_draft_transfer_item(p_transfer_id, p_product_id)` | Remove item while `draft` |
| | `rpc_delete_draft_transfer(p_transfer_id)` | Delete `draft` transfer & its items safely |

---

## 2. Function Permissions & Validation Rules

- **Security:** Every RPC uses `SECURITY DEFINER`, `SET search_path = pg_catalog, public`, and `public._require_profile(ARRAY['owner']::public.user_role[])`.
- **Grants:** `EXECUTE` revoked from `PUBLIC` and `anon`, granted only to `authenticated`. No direct table `INSERT`/`UPDATE`/`DELETE` grants were added.
- **Validation:** Rejects blank names/SKUs, duplicate SKUs (case-insensitive), negative `purchase_price` or `selling_price`, `quantity <= 0`, `source = destination` transfers, deletion of referenced categories/customers, and any item/header edits after an order or transfer leaves `draft`.

---

## 3. Runtime Test Results (8/8 Migrations, 17/17 Tests `PASS`)

Executed against disposable PostgreSQL 18.3 (`test_phase_3_5.mjs`):
- **Categories:** Create, update, unreferenced delete **PASS**; referenced category delete blocked (`P0001`) **PASS**.
- **Products:** Create with uppercased SKU **PASS**; duplicate SKU rejected (`P0001`) **PASS**; negative purchase price rejected (`P0001`) **PASS**; deactivate/reactivate **PASS**.
- **Customers:** Create, update, unreferenced delete **PASS**; referenced customer delete blocked (`P0001`) **PASS**.
- **Draft Orders:** Draft order does not reserve inventory **PASS**; confirmed order items cannot be modified (`P0001`) **PASS**; historical `order_items` snapshot preserved after product price/name update **PASS**; draft delete succeeds & confirmed delete rejected **PASS**.
- **Draft Transfers:** Same source/destination rejected **PASS**; draft transfer does not modify inventory **PASS**; draft transfer delete succeeds **PASS**.
- **Authorization & Concurrency:** Operational (`P0001`) and Anon (`42501`) rejected on Owner CRUD RPCs **PASS**; parallel duplicate SKU `rpc_create_product` calls resulted in `1` win and `1` failure **PASS**.
- **Cleanup:** Disposable database `nurdia_test` dropped cleanly.

---

## 4. Known Limitations

- Frontend UI pages remain on mock data (integration deferred to later phase).
- Supabase Storage upload/signed URLs for `products.image_path` and Supabase Auth user provisioning remain for subsequent phases.
