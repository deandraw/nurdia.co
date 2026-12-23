# nurdia.co — Phase 3.6.1: Authentication & Access Control Hardening Report

**Date:** 2026-12-23  
**Scope:** Remediation of all security, proxy, cookie, and UX findings from `docs/PHASE_3_6_FINAL_CODE_REVIEW.md`.  
**Production Supabase Status:** **Never accessed or modified.** No migrations were applied, no Auth users were created, and `.env.local` was not modified.

---

## 1. Files Modified

- [`src/lib/supabase/proxy.ts`](../src/lib/supabase/proxy.ts)
- [`src/lib/store/AppStoreContext.tsx`](../src/lib/store/AppStoreContext.tsx)
- [`src/components/layout/Header.tsx`](../src/components/layout/Header.tsx)
- [`src/app/page.tsx`](../src/app/page.tsx)

---

## 2. Security Issues Fixed

1. **Cookie Refresh Preservation (`src/lib/supabase/proxy.ts`):**  
   Added `redirectWithCookies(targetUrl, sourceResponse)` to copy all cookies from `supabaseResponse.cookies.getAll()` onto every `NextResponse.redirect(...)` response, ensuring refreshed Supabase session tokens are never dropped during redirects.
2. **Server-Side Role-Based Route Protection (`src/lib/supabase/proxy.ts`):**  
   Added explicit `OPERATIONAL_ALLOWED_PREFIXES` and `OWNER_ONLY_PREFIXES` maps. When an authenticated `operational` user requests any Owner-only route, the server proxy redirects them to `/dashboard` before the page renders (backed by `AppShell` `canAccessRoute()` and PostgreSQL RLS/RPCs).
3. **Fail-Closed Supabase Configuration (`src/lib/supabase/proxy.ts`):**  
   When `!isSupabaseConfigured()`, requests to protected routes return HTTP `503` (`{ error: "Konfigurasi layanan autentikasi belum tersedia." }`) instead of passing through with `NextResponse.next()`. No env var values or secrets are exposed.
4. **Login Redirect Correction (`src/app/page.tsx`):**  
   Removed the unconditional `router.replace("/dashboard")` inside `handleSubmit`. Navigation to `/dashboard` now occurs via `useEffect` only after `authReady && activeAccountId` is confirmed from a valid `public.profiles` row, preventing missing-profile users from bouncing into `/dashboard`.
5. **Operational Location Restriction (`src/lib/store/AppStoreContext.tsx` & `src/components/layout/Header.tsx`):**  
   `setLocationFilter` in `AppStoreContext` enforces `activeAccount.operationalLocation` whenever an operational account is active, and `Header.tsx` displays a read-only location badge instead of an interactive location switcher for operational accounts.
6. **Logout Confirmation Wording (`src/components/layout/Header.tsx`):**  
   Updated the confirmation message to: `"Apakah Anda yakin ingin keluar dari nurdia.co? Anda harus masuk kembali untuk melanjutkan."`

---

## 3. Route Access Matrix

| Route | Unauthenticated | Missing / Invalid Profile | `operational` (`Dindin Fam`) | `owner` (`Nabila`) |
|---|---|---|---|---|
| `/` | Allowed (`200`) | Allowed (`200`, shows error + Sign Out) | Redirects to `/dashboard` (`307`) | Redirects to `/dashboard` (`307`) |
| `/dashboard`, `/orders`, `/pickups`, `/inventory`, `/stock-history` | Redirects to `/` (`307`) | Redirects to `/?error=profile_missing` (`307`) | Allowed (`200`, scoped to `primary_location_id`) | Allowed (`200`) |
| `/products`, `/customers`, `/locations`, `/transfers`, `/reports`, `/settings` | Redirects to `/` (`307`) | Redirects to `/?error=profile_missing` (`307`) | Redirects to `/dashboard` (`307`) | Allowed (`200`) |

---

## 4. Verification Results

| Check | Status | Details |
|---|---|---|
| `npx tsc --noEmit` | **PASS** | 0 errors |
| `npm run lint` | **PASS** | 0 errors |
| `npm run build` | **PASS** | All 15 routes + `ƒ Proxy (Middleware)` compiled |
| Unauthenticated HTTP check (`next start -p 3018`) | **PASS** | `/` returned `200`; all 11 protected routes returned `307 -> /` with no redirect loops |
| Live Supabase Login / Refresh / Role Redirect Tests | **BLOCKED** | Live Supabase migrations and the two Auth users (`Nabila`, `Dindin Fam`) have not been provisioned yet per project safety rules |

---

## 5. Remaining Limitations & Confirmation

- Live end-to-end verification of Owner vs. Operational sessions, token refresh across redirects, and missing-profile handling awaits applying the migrations and provisioning the two Auth accounts in Supabase.
- **Production Supabase Confirmation:** Confirmed **never accessed or modified**.
