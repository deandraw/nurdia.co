# nurdia.co — Phase 3.6: Supabase Authentication Integration Report

**Date:** 2026-12-23  
**Scope:** Real Supabase Auth (`@supabase/ssr`) session management, server-side `proxy.ts` route protection, database `public.profiles` role/location resolution, and email/password login UI in Bahasa Indonesia.  
**Production Supabase Status:** No migrations were applied to live Supabase, no Auth users were created, and `.env.local` was not modified.

---

## 1. Files Created or Modified

- **Created:** [`src/lib/supabase/auth.ts`](../src/lib/supabase/auth.ts) — `fetchResolvedProfile(supabase, userId)` queries `public.profiles` (`id, full_name, role, primary_location_id`) and resolves `operational` location from `public.locations`. Never assigns default Owner privileges; fails closed if profile is missing or invalid.
- **Modified:** [`src/lib/supabase/proxy.ts`](../src/lib/supabase/proxy.ts) — Validates session via `supabase.auth.getUser()`, redirects unauthenticated requests on protected routes (`/dashboard`, `/products`, `/inventory`, `/orders`, `/customers`, `/pickups`, `/locations`, `/transfers`, `/stock-history`, `/reports`, `/settings`) to `/`, verifies `public.profiles` validity (redirects missing-profile sessions to `/?error=profile_missing`), and redirects valid authenticated users on `/` to `/dashboard`.
- **Modified:** [`src/lib/store/AppStoreContext.tsx`](../src/lib/store/AppStoreContext.tsx) — Removed simulated `sessionStorage` account switching (`loginAs`). Synchronizes auth state via `supabase.auth.getUser()` and `onAuthStateChange()`, reads `role` and `primary_location_id` exclusively from `public.profiles`, and implements `logout()` via `supabase.auth.signOut()`.
- **Modified:** [`src/app/page.tsx`](../src/app/page.tsx) — Replaced simulated account cards with a real Supabase `signInWithPassword` email/password login form in the Navy & Muted Green minimal design, with loading/error states and missing-profile sign-out recovery. Public self-registration is absent.
- **Modified:** [`src/components/layout/AppShell.tsx`](../src/components/layout/AppShell.tsx) — Added missing/invalid profile guard (`Akses Akun Tidak Tersedia`) so users without a valid `public.profiles` row cannot access application pages even if authenticated in `auth.users`.
- **Modified:** [`src/components/layout/Header.tsx`](../src/components/layout/Header.tsx) — Awaits async `logout()` (`supabase.auth.signOut()`) on `"Ya, Keluar"`.

---

## 2. Account Provisioning Procedure (Admin Only)

Public self-registration is disabled. To provision **Nabila** (`owner`) and **Dindin Fam** (`operational`):

1. **Disable Public Signups:** In **Supabase Dashboard → Authentication → Providers → Email** (or **Sign In / Providers**), turn **off** *Allow new users to sign up* (or *Enable sign ups*).
2. **Apply Database Migrations (after review):** Apply migrations `20261222000100` through `20261223000300` in chronological order.
3. **Create the Two Auth Users:** In **Supabase Dashboard → Authentication → Users → Add user → Create new user**:
   - Create **Nabila**'s account (e.g. `nabila@nurdia.co`) with a strong password.
   - Create **Dindin Fam**'s account (e.g. `dindin@nurdia.co`) with a strong password.
4. **Insert Profile Rows (Trusted SQL Editor):**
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

## 3. Verification Results

| Check | Status | Details |
|---|---|---|
| `npx tsc --noEmit` | **PASS** | 0 TypeScript errors |
| `npm run lint` | **PASS** | 0 ESLint errors |
| `npm run build` | **PASS** | Compiled all 15 routes + `ƒ Proxy (Middleware)` |
| Unauthenticated redirect (`/` vs `/dashboard`, `/products`, `/pickups`) | **PASS** | Verified via `next start` HTTP check (`/` returns `200`, protected routes return `307` -> `/`) |
| Live Supabase Login / Refresh / Profile Tests (Tests 2–11) | **BLOCKED** | Live Supabase migrations & Auth user accounts have intentionally not been provisioned yet per Phase 3.6 rules (`Do not apply migrations to production`, `Do not create or modify production users without explicit approval`). |

---

## 4. Remaining Scope (Deferred to Phase 3.7+)

- Business data tables (`products`, `inventory`, `orders`, `customers`, `stock_transfers`, `stock_movements`, `activity_logs`) still use local mock state in `AppStoreContext.tsx` until frontend data integration in Phase 3.7.
- Live end-to-end login, session refresh, and missing-profile tests should be executed once the migrations are applied and the two Auth users + `profiles` rows are provisioned.
