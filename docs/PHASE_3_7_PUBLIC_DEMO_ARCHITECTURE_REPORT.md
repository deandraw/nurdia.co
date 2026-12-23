# nurdia.co — Phase 3.7: Public Access & Demo Mode Architecture Report

**Date:** 2026-12-23  
**Scope:** Separation of Public Portfolio (`/`), Read-Only Demo Mode (`/demo/*`), Internal Login (`/login`), and Private Production Routes (`/dashboard`, `/products`, etc.).  
**Production Supabase & Migrations Status:** **Never accessed or modified.** No migrations were altered or applied, no Auth users were created, and `.env.local` was not modified.

---

## 1. Architecture Overview

The application now enforces a three-tier boundary:
1. **Public Portfolio Entry (`/`):** Minimal Navy & Muted Green portfolio entry point identifying the application as *"Nurdia.co — Portfolio Project"* with navigation to `/demo` and `/login` (no public signup).
2. **Read-Only Demo Mode (`/demo/*`):** Dedicated layout (`DemoShell`) and strictly synthetic data (`src/lib/demo/data.ts`). Does **not** import `AppStoreContext`, Supabase clients, production RPCs, or `src/lib/mock/data.ts`.
3. **Private Production Application (`/login` → `/dashboard`, etc.):** Protected by `src/lib/supabase/proxy.ts` (server-side `getUser()`, `public.profiles` verification, Owner-only route enforcement, fail-closed unknown routes, and `503` on missing Supabase config).

---

## 2. Public and Private Route Map

| Category | Routes | Auth Required | Notes |
|---|---|---|---|
| **Public Portfolio** | `/` | No | Temporary portfolio entry point; never redirects unauthenticated visitors to `/dashboard` |
| **Public Login** | `/login` | No | Email/password Supabase Auth login; redirects to `/dashboard` only after valid `public.profiles` resolution |
| **Public Demo (Read-Only)** | `/demo`, `/demo/products`, `/demo/inventory`, `/demo/orders`, `/demo/pickups`, `/demo/reports` | No | Displays `"DEMO MODE — READ ONLY"` banner + simulation notice; zero mutation buttons or DB calls |
| **Operational Private** | `/dashboard`, `/orders`, `/pickups`, `/inventory`, `/stock-history` | Yes (`owner` or `operational`) | Unauthenticated → `/login`; missing profile → `/login?error=profile_missing` |
| **Owner-Only Private** | `/products`, `/customers`, `/locations`, `/transfers`, `/reports`, `/settings` | Yes (`owner` only) | `operational` users redirected to `/dashboard` server-side |
| **Unknown Non-Public** | Any other path (e.g. `/unknown-private-route`) | Yes (fail closed) | Unauthenticated → `/login`; authenticated → `/dashboard` |

---

## 3. Authentication Migration & Demo Data Isolation

- **Login Moved to `/login`:** `src/app/page.tsx` is now the public portfolio entry; the email/password login page was moved to `src/app/login/page.tsx`. `AppShell.tsx` and `Header.tsx` redirect unauthenticated/logged-out users to `/login`.
- **Demo Data Isolation (`src/lib/demo/data.ts`):** Uses fictional product SKUs (`DM-SKN-01`, etc.) and anonymized customer aliases (`Pelanggan Simulasi #1`, etc.). Contains **zero** `purchase_price`/`costPrice` fields, **zero** phone numbers/addresses/credentials, and **zero** write/RPC handlers.

---

## 4. Files Created & Modified

- **Created:**
  - [`src/lib/demo/data.ts`](../src/lib/demo/data.ts)
  - [`src/components/demo/DemoShell.tsx`](../src/components/demo/DemoShell.tsx)
  - [`src/app/login/page.tsx`](../src/app/login/page.tsx)
  - [`src/app/demo/page.tsx`](../src/app/demo/page.tsx)
  - [`src/app/demo/products/page.tsx`](../src/app/demo/products/page.tsx)
  - [`src/app/demo/inventory/page.tsx`](../src/app/demo/inventory/page.tsx)
  - [`src/app/demo/orders/page.tsx`](../src/app/demo/orders/page.tsx)
  - [`src/app/demo/pickups/page.tsx`](../src/app/demo/pickups/page.tsx)
  - [`src/app/demo/reports/page.tsx`](../src/app/demo/reports/page.tsx)
- **Modified:**
  - [`src/lib/supabase/proxy.ts`](../src/lib/supabase/proxy.ts)
  - [`src/app/page.tsx`](../src/app/page.tsx)
  - [`src/components/layout/AppShell.tsx`](../src/components/layout/AppShell.tsx)
  - [`src/components/layout/Header.tsx`](../src/components/layout/Header.tsx)

---

## 5. Verification & Test Results

| Check | Status | Details |
|---|---|---|
| `npx tsc --noEmit` | **PASS** | 0 errors |
| `npm run lint` | **PASS** | 0 errors |
| `npm run build` | **PASS** | Compiled all 22 static routes + `ƒ Proxy (Middleware)` |
| Public Routes (Playwright on `next start -p 3019`) | **PASS** | `/`, `/login`, `/demo`, `/demo/products`, `/demo/inventory`, `/demo/orders`, `/demo/pickups`, `/demo/reports` all returned `200`, stayed public, 0 console/page errors |
| Demo Read-Only & Isolation (Playwright) | **PASS** | Persistent `"DEMO MODE — READ ONLY"` + notice visible on all 6 demo pages; 0 mutation buttons; search & detail modal verified |
| Private Route Protection (Playwright) | **PASS** | All 11 private routes + `/unknown-private-route` redirected unauthenticated visitors to `/login` |
| Authenticated Owner / Operational Live Session Tests | **BLOCKED** | Auth users and live Supabase migrations are not provisioned yet |

---

## 6. Remaining Limitations & Confirmation

- Authenticated Owner vs. Operational runtime tests remain `BLOCKED` until Supabase migrations are applied and the two Auth users are provisioned.
- Full portfolio landing page design and Phase 3.8 frontend-to-Supabase data wiring remain for subsequent phases.
- **Production Supabase & Migrations Confirmation:** Confirmed **not modified**.
