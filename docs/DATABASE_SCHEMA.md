# nurdia.co — Database Schema Documentation (Phase 3.2 + Revision)

This document describes the PostgreSQL database schema prepared for **nurdia.co**, an internal family reseller inventory and order management system operating across **Bandung Kota** and **Majalaya**.

> **Status:** Migration files prepared at:
> 1. [`supabase/migrations/20261222000100_initial_schema.sql`](../supabase/migrations/20261222000100_initial_schema.sql)
> 2. [`supabase/migrations/20261222000200_database_foundation_revision.sql`](../supabase/migrations/20261222000200_database_foundation_revision.sql)
> 3. [`supabase/migrations/20261222000300_database_integrity_hardening.sql`](../supabase/migrations/20261222000300_database_integrity_hardening.sql)
> 4. [`supabase/migrations/20261222000400_atomic_database_operations.sql`](../supabase/migrations/20261222000400_atomic_database_operations.sql)
> 5. [`supabase/migrations/20261222000500_rpc_security_validation_hardening.sql`](../supabase/migrations/20261222000500_rpc_security_validation_hardening.sql)
> 6. [`supabase/migrations/20261222000600_authentication_rls.sql`](../supabase/migrations/20261222000600_authentication_rls.sql)
> 7. [`supabase/migrations/20261222000700_data_exposure_hardening.sql`](../supabase/migrations/20261222000700_data_exposure_hardening.sql)
> 8. [`supabase/migrations/20261223000100_owner_crud_rpcs.sql`](../supabase/migrations/20261223000100_owner_crud_rpcs.sql)
> 9. [`supabase/migrations/20261223000200_owner_crud_integrity_hardening.sql`](../supabase/migrations/20261223000200_owner_crud_integrity_hardening.sql)
> 10. [`supabase/migrations/20261223000300_order_snapshot_activity_hardening.sql`](../supabase/migrations/20261223000300_order_snapshot_activity_hardening.sql)
>
> Migrations have **not** been applied to the live Supabase project yet.

---

## 1. Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    locations ||--o{ profiles : "primary_location"
    categories ||--o{ products : "categorizes"
    products ||--o{ inventory : "stocked_at"
    locations ||--o{ inventory : "holds"
    customers ||--o{ orders : "places"
    locations ||--o{ orders : "pickup_at"
    profiles ||--o{ orders : "created_by"
    orders ||--o{ order_items : "contains"
    products ||--o{ order_items : "referenced_by"
    products ||--o{ stock_movements : "tracks"
    locations ||--o{ stock_movements : "occurs_at"
    profiles ||--o{ stock_movements : "performed_by"
    locations ||--o{ stock_transfers : "source"
    locations ||--o{ stock_transfers : "destination"
    profiles ||--o{ stock_transfers : "created_by"
    profiles ||--o{ stock_transfers : "received_by"
    stock_transfers ||--o{ stock_transfer_items : "includes"
    products ||--o{ stock_transfer_items : "transferred"
    profiles ||--o{ activity_logs : "actor"
```

---

## 2. Tables & Key Columns

| Table | Purpose | Key Columns & Constraints |
|---|---|---|
| `locations` | Physical inventory hubs (`Bandung Kota`, `Majalaya`). | `id` (PK), `name` (UNIQUE, non-empty), `address`, `description`, `is_active` |
| `profiles` | Application user profiles linked to `auth.users`. | `id` (PK, FK `auth.users`), `full_name`, `role` (`owner` \| `operational`), `primary_location_id` (FK `locations`, nullable) |
| `categories` | Product categories (`Kosmetik`, `Skincare`, etc.). | `id` (PK), `name` (UNIQUE + case-insensitive `uq_categories_name_lower` on `lower(btrim(name))`, non-empty), `description` |
| `products` | Product catalog & variants (each variant can have its own SKU). | `id` (PK), `category_id` (FK), `name`, `sku` (UNIQUE, non-empty), `variant_name`, `purchase_price` (`NUMERIC(14,2)`), `selling_price` (`NUMERIC(14,2)`), `image_path`, `is_active` |
| `customers` | Customer directory. | `id` (PK), `name` (non-empty), `phone`, `address`, `notes` |
| `orders` | Customer orders from WhatsApp, Instagram, Facebook, Direct, Other. | `id` (PK), `order_code` (UNIQUE, non-empty), `customer_id` (FK), `order_source`, `status` (`draft`, `confirmed`, `ready_for_pickup`, `completed`, `cancelled`), `pickup_location_id` (FK), `created_by` (FK `profiles`) |
| `order_items` | Line items with immutable price/name snapshots. Locked once parent order leaves `draft`. | `id` (PK), `order_id` (FK), `product_id` (FK), `product_name_snapshot`, `sku_snapshot`, `variant_snapshot`, `quantity > 0`, `unit_price >= 0`, `subtotal` (`GENERATED ALWAYS`) |
| `inventory` | Current stock per product & location. | `id` (PK), `product_id` (FK), `location_id` (FK), `physical_quantity >= 0`, `reserved_quantity >= 0`, `UNIQUE (product_id, location_id)`, `reserved_quantity <= physical_quantity` |
| `stock_movements` | Immutable, append-only audit log of all stock changes. Protected against `UPDATE`/`DELETE`. | `id` (PK), `product_id` (FK), `location_id` (FK), `movement_type`, `quantity` (sign-constrained), `reference_type`, `reference_id`, `reason`, `performed_by` (FK `profiles`), `created_at` |
| `stock_transfers` | Inter-location transfers (`Bandung Kota` <-> `Majalaya`). | `id` (PK), `transfer_code` (UNIQUE, non-empty), `source_location_id` (FK), `destination_location_id` (FK), `status` (`draft`, `in_transit`, `received`, `cancelled`), `created_by`, `received_by`, `dispatched_at`, `received_at`, `source <> destination` |
| `stock_transfer_items` | Products and quantities inside a transfer. Locked once parent transfer leaves `draft`. | `id` (PK), `transfer_id` (FK), `product_id` (FK), `quantity > 0`, `UNIQUE (transfer_id, product_id)` |
| `activity_logs` | Immutable, append-only application activity trail. Protected against `UPDATE`/`DELETE`. | `id` (PK), `actor_id` (FK `profiles`), `action`, `entity_type`, `entity_id`, `description`, `metadata` (`JSONB`), `created_at` |

---

## 3. Relationships & Deletion Integrity

- `profiles.id` references `auth.users(id) ON DELETE CASCADE`.
- `profiles.primary_location_id` references `locations(id) ON DELETE SET NULL`.
- All transactional and historical foreign keys (`orders`, `order_items`, `inventory`, `stock_movements`, `stock_transfers`, `stock_transfer_items`, `activity_logs`, `products`) use `ON DELETE RESTRICT` so financial records, completed orders, and stock movement histories cannot be silently cascade-deleted.
- `stock_movements` and `activity_logs` are protected by `BEFORE UPDATE OR DELETE` (`trg_*_immutable`) and `BEFORE TRUNCATE` (`trg_*_no_truncate`) triggers calling `public.prevent_history_mutation()`, raising an exception on any mutation attempt. Note: PostgreSQL database owners and superusers can still bypass ordinary trigger protections.

---

## 4. Stock Calculation & Movement Quantity Conventions

1. **Per-location isolation:** Every `inventory` row is uniquely keyed by `(product_id, location_id)`. Bandung Kota and Majalaya stock are never merged in storage.
2. **Available Stock Formula:**
   $$\text{available\_quantity} = \text{physical\_quantity} - \text{reserved\_quantity}$$
3. **Database Guards on `inventory`:**
   - `physical_quantity >= 0`
   - `reserved_quantity >= 0`
   - `reserved_quantity <= physical_quantity`
4. **Stock Movement Quantity Sign Conventions (`chk_stock_movements_quantity_sign`):**

| `movement_type` | Expected `quantity` Sign | Meaning |
|---|---|---|
| `stock_in` | Positive (`> 0`) | Physical stock added at location |
| `stock_out` | Negative (`< 0`) | Physical stock removed (e.g., completed pickup) |
| `reservation` | Positive (`> 0`) | Units reserved for a confirmed order |
| `release` | Negative (`< 0`) | Reserved units released (e.g., cancelled order) |
| `adjustment` | Non-zero (`<> 0`) | Manual physical count correction (+ or -) |
| `transfer_dispatch` | Negative (`< 0`) | Physical stock deducted at source on dispatch |
| `transfer_receipt` | Positive (`> 0`) | Physical stock added at destination on receipt |

5. **Financial Precision:** All monetary columns (`purchase_price`, `selling_price`, `unit_price`, `subtotal`) use `NUMERIC(14, 2)` — never floating-point types.

---

## 5. Order & Transfer Lifecycles (DB-Enforced)

### Order Lifecycle (`trg_orders_status_transition` & `trg_order_items_lock_after_confirm`)
- Valid transitions (strictly sequential, no `confirmed → completed` shortcut):
  - `draft` → `confirmed` or `cancelled`
  - `confirmed` → `ready_for_pickup` or `cancelled`
  - `ready_for_pickup` → `completed` or `cancelled`
  - `completed` and `cancelled` are **terminal** (no further transitions allowed).
- `order_items` cannot be inserted, updated, or deleted once the parent order leaves `draft` status. `lock_order_items_after_confirm()` acquires a `FOR SHARE` lock on the parent `orders` row (and locks in deterministic `ORDER BY id` order if `order_id` changes on `UPDATE`) to prevent race conditions with concurrent order confirmation.

### Stock Transfer Lifecycle (`trg_stock_transfers_status_transition` & `trg_stock_transfer_items_lock`)
- Valid transitions:
  - `draft` → `in_transit` or `cancelled`
  - `in_transit` → `received` only (`in_transit → cancelled` is disallowed; cancelling an in-transit transfer requires a dedicated atomic stock-reversal RPC function in a later phase).
  - `received` and `cancelled` are **terminal** (no further transitions allowed).
- `source_location_id` and `destination_location_id` cannot be changed once the transfer leaves `draft`.
- `stock_transfer_items` cannot be inserted, updated, or deleted once the parent transfer leaves `draft` (using `FOR SHARE` parent-row locking).
- Timestamp & receiver constraints (`chk_transfer_timestamps_and_receiver`):
  - `in_transit` and `received` require `dispatched_at IS NOT NULL`.
  - `received` requires both `received_at IS NOT NULL` and `received_by IS NOT NULL`, with `received_at >= dispatched_at`.

---

## 6. Atomic PostgreSQL RPC Functions (Phase 3.3 & 3.3.1)

All multi-table state transitions are implemented in [`20261222000400_atomic_database_operations.sql`](../supabase/migrations/20261222000400_atomic_database_operations.sql) and hardened in [`20261222000500_rpc_security_validation_hardening.sql`](../supabase/migrations/20261222000500_rpc_security_validation_hardening.sql) using `SECURITY DEFINER`, `SET search_path = pg_catalog, public`, `auth.uid()` + `public.profiles` `FOR SHARE` row-locked role verification (`_require_profile`, ungranted to `PUBLIC`/`anon`/`authenticated`), and deterministic `SELECT ... FOR UPDATE` row locking.

| Function & Arguments | Allowed Role(s) | Stock Effect (Before → After) | Idempotency & Error Safeguards |
|---|---|---|---|
| `rpc_confirm_order(p_order_id UUID)` | `owner` | `reserved_quantity += qty` at `pickup_location_id`; logs `reservation` (`+qty`) | Locks `orders` & `inventory` (`ORDER BY product_id`). Rejects non-`draft`, empty orders, or insufficient available stock. |
| `rpc_mark_order_ready_for_pickup(p_order_id UUID)` | `owner`, `operational` (assigned location) | No stock change | Locks `orders`. Requires `status = 'confirmed'`. |
| `rpc_complete_order_pickup(p_order_id UUID)` | `owner`, `operational` (assigned location) | `physical_quantity -= qty`, `reserved_quantity -= qty`; logs `stock_out` (`-qty`) | Locks `orders` & `inventory` (`ORDER BY product_id`). Requires `status = 'ready_for_pickup'`. |
| `rpc_cancel_order(p_order_id UUID, p_reason TEXT)` | `owner` | If `confirmed`/`ready_for_pickup`: `reserved_quantity -= qty`, logs `release` (`-qty`). If `draft`: no stock change. | Rejects `completed` or `cancelled` orders to prevent duplicate reservation releases. |
| `rpc_dispatch_transfer(p_transfer_id UUID)` | `owner` | Source `physical_quantity -= qty`; logs `transfer_dispatch` (`-qty`). Destination unchanged. | Locks `stock_transfers` & source `inventory` (`ORDER BY product_id`). Requires `status = 'draft'` and non-empty items. |
| `rpc_receive_transfer(p_transfer_id UUID)` | `owner`, `operational` (destination location) | Destination `physical_quantity += qty`; logs `transfer_receipt` (`+qty`) | Locks `stock_transfers` & destination `inventory` (`ORDER BY product_id`). Requires `status = 'in_transit'`; prevents duplicate receipts. |
| `rpc_record_stock_in(p_product_id UUID, p_location_id UUID, p_quantity INT, p_reason TEXT, p_reference_type TEXT, p_reference_id UUID)` | `owner` | `physical_quantity += p_quantity`; logs `stock_in` (`+p_quantity`) | Validates `p_quantity > 0`, non-empty reason, valid product & location. |
| `rpc_adjust_stock(p_product_id UUID, p_location_id UUID, p_quantity_delta INT, p_reason TEXT)` | `owner` | `physical_quantity += p_quantity_delta`; logs `adjustment` (`p_quantity_delta`) | Validates non-zero delta, non-empty reason, and `physical_quantity >= reserved_quantity >= 0`. |

### Unresolved Security Dependencies
- **Pending Auth & Profile Provisioning:** Every RPC calls `_require_profile()`, which requires an active `auth.uid()` and a matching row in `public.profiles`. Until Supabase Authentication and profile records for **Nabila** (`owner`) and **Dindin Fam** (`operational`) are provisioned, all RPC calls fail closed.
- **RLS Policies:** Direct table `SELECT` / `INSERT` / `UPDATE` policies for authenticated roles remain disabled (default deny) until the RLS policy phase.

---

## 7. Authentication, Grants & Row Level Security (Phase 3.4)

Implemented in [`20261222000600_authentication_rls.sql`](../supabase/migrations/20261222000600_authentication_rls.sql).

### Helper Functions
- `public.current_profile_role()`: `STABLE SECURITY DEFINER` (`SET search_path = pg_catalog, public`), returns the caller's `public.user_role` from `public.profiles` where `id = auth.uid()`.
- `public.current_profile_location_id()`: `STABLE SECURITY DEFINER` (`SET search_path = pg_catalog, public`), returns the caller's `primary_location_id` from `public.profiles`.
- Both helpers have `EXECUTE` revoked from `PUBLIC` and `anon`, and granted only to `authenticated`. Using `SECURITY DEFINER` avoids infinite recursion when `profiles` policies evaluate role.
- `public._require_profile(public.user_role[])` remains revoked from `PUBLIC`, `anon`, and `authenticated`.

### PostgreSQL Table & Sequence Grants
- All privileges on all tables and sequences in `public` are revoked from `PUBLIC` and `anon`.
- `authenticated` is granted `SELECT` only across the 12 application tables.
- Direct `INSERT`, `UPDATE`, and `DELETE` are intentionally withheld from `authenticated` (even for `owner`) so stock, order/transfer state transitions, profiles, and historical logs cannot bypass `SECURITY DEFINER` RPCs.
- **Owner Write RPCs Implemented (Phase 3.5):** See [`20261223000100_owner_crud_rpcs.sql`](../supabase/migrations/20261223000100_owner_crud_rpcs.sql) and [`PHASE_3_5_OWNER_CRUD_RPC_REPORT.md`](./PHASE_3_5_OWNER_CRUD_RPC_REPORT.md) for the 19 Owner-only CRUD RPCs covering `categories`, `products`, `customers`, `draft` `orders`/`order_items`, and `draft` `stock_transfers`/`stock_transfer_items`.

### RLS Policies Summary (All `FOR SELECT TO authenticated`)

| Table | `owner` (Nabila) | `operational` (Dindin Fam) |
|---|---|---|
| `profiles` | Read all profiles | Read own profile (`id = auth.uid()`) |
| `locations`, `categories` | Read all | Read all |
| `products` (base table) | No direct `SELECT` (use `rpc_list_products()`) | No direct `SELECT` (`purchase_price` protected) |
| `operational_products` (view) | Read safe columns | Read safe columns (`id`, `category_id`, `name`, `sku`, `variant_name`, `description`, `selling_price`, `image_path`, `is_active`, `created_at`, `updated_at`) — excludes `purchase_price` |
| `orders` | Read all | Read orders where `pickup_location_id = current_profile_location_id()` |
| `order_items` | Read all | Read items belonging to accessible orders at assigned location |
| `customers` | Read all | Read customers who have orders at assigned location |
| `inventory` | Read all | Read inventory where `location_id = current_profile_location_id()` |
| `stock_movements` | Read all | Read movements where `location_id = current_profile_location_id()` |
| `stock_transfers` | Read all | Read incoming transfers (`in_transit`, `received`) addressed to `destination_location_id = current_profile_location_id()` |
| `stock_transfer_items` | Read all | Read items belonging to accessible incoming transfers |
| `activity_logs` | Read all | Read logs linked to accessible `order`, `stock_transfer`, or `inventory` records at assigned location |

### Auth Account & Profile Provisioning Procedure (Admin Only)
Public self-registration is disabled. When ready to provision the two accounts:
1. In **Supabase Dashboard → Authentication → Providers → Email**, disable public signups (or invite-only).
2. Create the two Auth users via **Supabase Dashboard → Authentication → Users** (or Admin API):
   - **Nabila** (Owner)
   - **Dindin Fam** (Operational)
3. Insert their `public.profiles` records via trusted SQL Editor / Admin script using their `auth.users.id`:
   ```sql
   INSERT INTO public.profiles (id, full_name, role, primary_location_id)
   VALUES
     ('<nabila-auth-user-uuid>', 'Nabila', 'owner', NULL),
     (
       '<dindin-auth-user-uuid>',
       'Dindin Fam',
       'operational',
       (SELECT id FROM public.locations WHERE name = 'Majalaya')
     );
   ```

---

## 8. Purchase-Price Protection & Safe Product Read Access (Phase 3.4.1)

Implemented in [`20261222000700_data_exposure_hardening.sql`](../supabase/migrations/20261222000700_data_exposure_hardening.sql).

- **Why:** Both Nabila (`owner`) and Dindin Fam (`operational`) share the PostgreSQL `authenticated` role, so table-level `SELECT` on `public.products` would allow `operational` users to read `purchase_price` directly or via PostgREST nested relationships.
- **Direct Table Restriction:** `SELECT` on `public.products` is revoked from `PUBLIC`, `anon`, and `authenticated`. The existing RLS policy `products_select_authenticated_roles` is retained for defense-in-depth.
- **Safe View (`public.operational_products`):**
  - Exposes only: `id`, `category_id`, `name`, `sku`, `variant_name`, `description`, `selling_price`, `image_path`, `is_active`, `created_at`, `updated_at`.
  - **Excludes `purchase_price`.**
  - Uses default view-owner privileges (`security_invoker = false`) so `authenticated` users can read safe columns without direct `SELECT` on `public.products`, while filtering `WHERE public.current_profile_role() IN ('owner', 'operational')` inside the view.
- **Owner Full Access (`public.rpc_list_products()`):**
  - `STABLE SECURITY DEFINER` (`SET search_path = pg_catalog, public`), calls `_require_profile(ARRAY['owner']::public.user_role[])`, and returns `SETOF public.products` (including `purchase_price`).
  - `EXECUTE` is revoked from `PUBLIC` and `anon`, granted only to `authenticated`.
- **Order Item Pricing:** `order_items.unit_price` and `order_items.subtotal` represent historical selling-price snapshots, not purchase cost, and remain readable to `operational` users for their assigned location's orders.

---

## 9. Migration Instructions (After Review)

Do **not** apply migrations until you have reviewed all ten SQL files. Apply them in chronological order:
1. `supabase/migrations/20261222000100_initial_schema.sql`
2. `supabase/migrations/20261222000200_database_foundation_revision.sql`
3. `supabase/migrations/20261222000300_database_integrity_hardening.sql`
4. `supabase/migrations/20261222000400_atomic_database_operations.sql`
5. `supabase/migrations/20261222000500_rpc_security_validation_hardening.sql`
6. `supabase/migrations/20261222000600_authentication_rls.sql`
7. `supabase/migrations/20261222000700_data_exposure_hardening.sql`
8. `supabase/migrations/20261223000100_owner_crud_rpcs.sql`
9. `supabase/migrations/20261223000200_owner_crud_integrity_hardening.sql`
10. `supabase/migrations/20261223000300_order_snapshot_activity_hardening.sql`

### Option A: Supabase CLI
```bash
supabase link --project-ref <your-project-ref>
supabase db push
```

### Option B: Supabase Dashboard SQL Editor
1. Open your Supabase project → **SQL Editor**.
2. Run `20261222000100_initial_schema.sql` first, then run `20261222000200_database_foundation_revision.sql`.
3. Verify all 12 tables, triggers, constraints, RLS flags, and the 2 seeded locations (`Bandung Kota` and `Majalaya`).
