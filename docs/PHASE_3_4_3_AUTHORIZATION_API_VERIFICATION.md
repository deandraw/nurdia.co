# nurdia.co — Phase 3.4.3: Authorization & API Verification

**Date:** 2026-12-23  
**Test Environment:** Isolated disposable PostgreSQL 18.3 cluster (`localhost:55432`, database `nurdia_test`) with Supabase `auth` harness (`auth.users`, `auth.uid()`, `anon`, `authenticated`).  
**Production Supabase Status:** **Never accessed or modified.** `.env.local` and all 7 migration files remain untouched.

---

## 1. Test Identities & Locations

- **Locations:** `Bandung Kota`, `Majalaya` (seeded by `20261222000100_initial_schema.sql`).
- **Test Owner (`owner`):** UUID `11111111-1111-4111-8111-111111111111`, `primary_location_id = NULL`.
- **Test Operational (`operational`):** UUID `22222222-2222-4222-8222-222222222222`, `primary_location_id = Majalaya`.

---

## 2. Commands & Scripts Used (Local Scratch)

- `node run_pg_tests.mjs` (Phase 3.4.2 full runtime suite)
- `node verify_phase_3_4_3.mjs` (Phase 3.4.3 `pg_catalog` privilege inspection, cross-location `rpc_complete_order_pickup`, and `pg_backend_pid()` concurrency proof)
- `Get-Command postgrest`, `Get-Command docker`, `Get-Command supabase` (checked local HTTP PostgREST availability)

---

## 3. All 8 Public RPC + `rpc_list_products` Authorization Matrix

| RPC Function | Owner (`Nabila`) | Operational (`Majalaya`) on Majalaya | Operational (`Majalaya`) on Bandung | Unauthenticated / `anon` | Classification |
|---|---|---|---|---|---|
| `rpc_confirm_order` | Allowed (`draft -> confirmed`) | Rejected (`P0001`) | Rejected (`P0001`) | Rejected (`42501` / `P0001`) | **PASS** |
| `rpc_mark_order_ready_for_pickup` | Allowed | Allowed (`confirmed -> ready_for_pickup`) | Rejected (`P0001`) | Rejected (`42501` / `P0001`) | **PASS** |
| `rpc_complete_order_pickup` | Allowed | Allowed (`ready_for_pickup -> completed`); duplicate rejected (`P0001`) | Rejected (`P0001`: *"Operational user is not assigned to pickup location for order ORD-BD-READY."*) | Rejected (`42501` / `P0001`) | **PASS** |
| `rpc_cancel_order` | Allowed | Rejected (`P0001`) | Rejected (`P0001`) | Rejected (`42501` / `P0001`) | **PASS** |
| `rpc_dispatch_transfer` | Allowed | Rejected (`P0001`) | Rejected (`P0001`) | Rejected (`42501` / `P0001`) | **PASS** |
| `rpc_receive_transfer` | Allowed | Allowed (dest = Majalaya); duplicate rejected (`P0001`) | Rejected (`P0001`) | Rejected (`42501` / `P0001`) | **PASS** |
| `rpc_record_stock_in` | Allowed | Rejected (`P0001`) | Rejected (`P0001`) | Rejected (`42501` / `P0001`) | **PASS** |
| `rpc_adjust_stock` | Allowed | Rejected (`P0001`) | Rejected (`P0001`) | Rejected (`42501` / `P0001`) | **PASS** |
| `rpc_list_products` | Allowed (returns `purchase_price`) | Rejected (`P0001`) | Rejected (`P0001`) | Rejected (`42501` / `P0001`) | **PASS** |

---

## 4. Database Privilege Verification (`pg_class` & `pg_proc`)

### Table & View Privileges (`has_table_privilege`)
- **`anon`:** `false` for `SELECT`, `INSERT`, `UPDATE`, `DELETE` on all 12 tables and `public.operational_products`. (**PASS**)
- **`authenticated` on `public.products`:** `SELECT = false`, `INSERT = false`, `UPDATE = false`, `DELETE = false` — `purchase_price` is completely protected from direct table queries and nested joins. (**PASS**)
- **`authenticated` on `public.operational_products`:** `SELECT = true`, `INSERT/UPDATE/DELETE = false` — exposes only safe columns (`selling_price` included, `purchase_price` excluded). (**PASS**)
- **`authenticated` on remaining 11 tables:** `SELECT = true` (scoped by RLS policies), `INSERT = false`, `UPDATE = false`, `DELETE = false`. (**PASS**)

### Function Security & `EXECUTE` Privileges (`pg_proc`)
- `_require_profile(user_role[])`: `SECURITY DEFINER`, `search_path=pg_catalog, public`, `PUBLIC = false`, `anon = false`, `authenticated = false`. (**PASS**)
- `current_profile_role()`, `current_profile_location_id()`: `SECURITY DEFINER`, `search_path=pg_catalog, public`, `PUBLIC = false`, `anon = false`, `authenticated = true`. (**PASS**)
- All 8 public RPCs + `rpc_list_products()`: `SECURITY DEFINER`, `search_path=pg_catalog, public`, `PUBLIC = false`, `anon = false`, `authenticated = true`. (**PASS**)
- **Broader-than-intended privileges found:** None.

---

## 5. PostgREST HTTP API Verification Status

- **Status:** **BLOCKED** (local `postgrest`, `docker`, and `supabase` CLI binaries are not installed on this machine; per project rules, no untrusted binary was downloaded and production Supabase was not accessed).
- **PostgreSQL-layer verification:** **PASS** — `authenticated` has no `SELECT` privilege on `public.products` (`SQLSTATE=42501`), which is the exact PostgreSQL privilege boundary PostgREST relies on when resolving `order_items?select=*,products(*)`.

### Reproducible PostgREST API Test Cases (For Isolated Local/Test Supabase Environment)

Replace `$URL`, `$ANON_KEY`, `$OWNER_JWT`, `$OP_JWT`, `$NO_PROFILE_JWT`:

```bash
# 1. Operational SELECT on operational_products (Expect 200, NO purchase_price key)
curl -s "$URL/rest/v1/operational_products?select=*" \
  -H "apikey: $ANON_KEY" -H "Authorization: Bearer $OP_JWT"

# 2. Operational direct access to products (Expect 401/403 permission denied for table products)
curl -i "$URL/rest/v1/products?select=*" \
  -H "apikey: $ANON_KEY" -H "Authorization: Bearer $OP_JWT"

# 3. Operational nested relationship embed (Expect 401/403 permission denied for table products)
curl -i "$URL/rest/v1/order_items?select=*,products(*)" \
  -H "apikey: $ANON_KEY" -H "Authorization: Bearer $OP_JWT"

# 4. Owner product retrieval through rpc_list_products (Expect 200, includes purchase_price)
curl -s -X POST "$URL/rest/v1/rpc/rpc_list_products" \
  -H "apikey: $ANON_KEY" -H "Authorization: Bearer $OWNER_JWT" -H "Content-Type: application/json"

# 5. Anonymous API access (Expect 401/403)
curl -i "$URL/rest/v1/operational_products?select=*" -H "apikey: $ANON_KEY"

# 6. Profile-less authenticated access (Expect 200 with [] on view; 400/P0001 on RPCs)
curl -s "$URL/rest/v1/operational_products?select=*" \
  -H "apikey: $ANON_KEY" -H "Authorization: Bearer $NO_PROFILE_JWT"
```

---

## 6. Concurrency Test Review

- **Connection Isolation:** `run_pg_tests.mjs` and `verify_phase_3_4_3.mjs` use `pg.Pool` (`max: 10`), calling `pool.connect()` per concurrent branch. Verified via `SELECT pg_backend_pid()` that parallel `Promise.all` calls execute on distinct PostgreSQL backend processes (`pid1 = 17708`, `pid2 = 6088`). (**PASS**)
- **Overlapping Transactions & Final State:**
  - Competing `rpc_confirm_order` calls for 5 available units (4 each): `1` succeeded, `1` failed, final `inventory.reserved_quantity = 4 <= 5`. (**PASS**)
  - Simultaneous `rpc_complete_order_pickup` calls on the same order: `1` succeeded, `1` failed, `physical_quantity = 1, reserved_quantity = 0` (no double deduction). (**PASS**)
  - Simultaneous `rpc_receive_transfer` calls on the same `in_transit` transfer: `1` succeeded, `1` failed (no duplicate receipt). (**PASS**)

---

## 7. Remaining Security Limitations

- PostgREST HTTP-layer response formatting and GoTrue JWT claim minting remain `BLOCKED` locally until tested against a containerized Supabase CLI (`supabase start`) or a dedicated non-production test Supabase project.
- Owner CRUD RPCs for `products`, `categories`, `customers`, `draft` `orders`, and `draft` `stock_transfers` are not yet implemented (deferred to Phase 3.5+).
