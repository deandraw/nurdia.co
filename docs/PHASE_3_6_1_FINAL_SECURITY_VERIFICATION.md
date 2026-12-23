# nurdia.co — Phase 3.6.1 Final Security Verification

**Date:** 2026-12-23  
**Audit Type:** Read-only code & configuration security audit (no code, migrations, `.env.local`, or live Supabase modified).  
**Files Inspected:**
- `src/lib/supabase/proxy.ts`
- `src/lib/store/AppStoreContext.tsx`
- `src/components/layout/Header.tsx`
- `docs/PHASE_3_6_1_AUTH_HARDENING_REPORT.md`
- `src/app/**/page.tsx` (all 12 App Router pages)

---

## Verification Results

| # | Security Check | Status | Evidence & Exact File References |
|---|---|---|---|
| 1 | Every Owner-only route is denied to operational users server-side | **PASS** *(static)* / **BLOCKED** *(live session)* | `src/lib/supabase/proxy.ts` (L13–20, L128–137): `OWNER_ONLY_PREFIXES` covers all 6 Owner routes (`/products`, `/customers`, `/locations`, `/transfers`, `/reports`, `/settings`) and redirects `profile?.role === "operational"` to `/dashboard`. Live authenticated session testing is **BLOCKED** until Auth users are provisioned. |
| 2 | Unknown or unlisted protected routes fail closed | **PASS** *(defense-in-depth)* | All 11 current protected pages under `src/app/` are listed in `PROTECTED_PREFIXES` (`src/lib/supabase/proxy.ts` L22–25). At the component layer, `canAccessRoute()` (`src/lib/auth/permissions.ts` L44–62) and `AppShell.tsx` (L50–77) fail closed (`return false` / `Akses Akun Tidak Tersedia`) for any unlisted route. *Note:* `proxy.ts` itself uses an explicit prefix list rather than treating every non-`/` path as protected. |
| 3 | Route prefix matching uses safe path boundaries | **PASS** | `src/lib/supabase/proxy.ts` (L27–31): `matchesPrefix` checks `pathname === prefix \|\| pathname.startsWith(\`${prefix}/\`)`, preventing false prefix matches (e.g. `/products-extra`). |
| 4 | Cookie preservation works for redirects, cookie updates, and cookie deletion | **PASS** *(static)* / **BLOCKED** *(live session)* | `src/lib/supabase/proxy.ts` (L33–41, L69–80): `setAll` writes cookies with `options` (preserving `maxAge`/`expires` for deletion) to `supabaseResponse`, and `redirectWithCookies` copies `sourceResponse.cookies.getAll()` onto every `NextResponse.redirect(...)`. Live token-refresh-on-redirect test is **BLOCKED** without live Auth sessions. |
| 5 | Missing Supabase configuration cannot allow protected access | **PASS** | `src/lib/supabase/proxy.ts` (L51–58): `!isSupabaseConfigured()` on any `protectedRoute` returns HTTP `503` JSON (`{ error: "Konfigurasi layanan autentikasi belum tersedia." }`) without exposing env values or secrets. |
| 6 | Operational users cannot override assigned location via client state or request params | **PASS** | `src/lib/store/AppStoreContext.tsx` (L113–124) locks `setLocationFilter` to `activeAccount.operationalLocation`; `src/components/layout/Header.tsx` (L59–76) renders a read-only `Badge` for operational users; `src/lib/supabase/proxy.ts` never reads location from URL/headers. |
| 7 | No authorization decision trusts client-provided role or location | **PASS** | `src/lib/supabase/proxy.ts` (L93–107), `src/lib/supabase/auth.ts` (L31–117), and `src/lib/store/AppStoreContext.tsx` (L141–181) resolve `role` and `primary_location_id` exclusively from `public.profiles` + `public.locations`. |
| 8 | Existing RLS and RPC protections remain intact | **PASS** | All 10 migrations in `supabase/migrations/` (`20261222000100` through `20261223000300`) remain unmodified and intact. |

---

## Remaining Limitations

1. **Live Authenticated Role & Refresh Tests (`BLOCKED`):** End-to-end runtime verification with real Owner (`Nabila`) and Operational (`Dindin Fam`) JWT sessions cannot be executed until the 10 migrations are applied and the two Auth users + `public.profiles` rows are provisioned in Supabase.
2. **Future Route Maintenance in `proxy.ts`:** If new protected routes are added under `src/app/` in future phases, they must be added to `OPERATIONAL_ALLOWED_PREFIXES` or `OWNER_ONLY_PREFIXES` in `src/lib/supabase/proxy.ts` (or `proxy.ts` can be switched to protect all non-public paths by default).
3. **Mock Business Data Layer:** Frontend business data (`products`, `inventory`, `orders`, `customers`, `stock_transfers`) still uses local mock state until Phase 3.7.
