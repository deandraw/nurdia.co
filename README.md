# nurdia.co — Reseller Management System

**nurdia.co** is an internal inventory, multi-location stock, and order pickup management system built as a portfolio project for a small family reseller business operating across **Bandung Kota** and **Majalaya**, Indonesia.

> **Note:** This is an internal family business application (not a public self-signup SaaS product). Public visitors can explore the read-only **Demo Mode** (`/demo`) using synthetic data without accessing production records.

## Main Features

- **Project Introduction (`/`)** — Public overview of the system, workflows, and architecture.
- **Public Read-Only Demo (`/demo/*`)** — Interactive read-only exploration of simulated products, multi-location inventory, orders, pickup queues, and reports (`DEMO MODE — READ ONLY`).
- **Internal Authentication (`/login`)** — Server-validated email/password login via Supabase Auth (`Owner` and `Operational` roles; no public registration).
- **Product Management** — Catalog with categories, SKUs, variants, images, and role-protected purchase pricing.
- **Multi-Location Inventory** — Separate physical, reserved, and available stock tracking for Bandung Kota and Majalaya.
- **Order & Pickup Management** — Multi-channel order recording (WhatsApp, Instagram, Facebook, Direct) and mobile-friendly customer pickup verification.
- **Stock Transfers & Audit History** — Inter-location transfer tracking and immutable stock movement logs.

## Technology Stack

- **Framework:** Next.js 16 (App Router)
- **Language:** TypeScript
- **Styling:** Tailwind CSS v4
- **Icons:** Lucide React
- **Validation:** Zod
- **Backend / Auth / Database:** Supabase (`@supabase/supabase-js`, `@supabase/ssr`) & PostgreSQL (RLS + atomic RPC migrations in `supabase/migrations/`)

## Public Demo Behavior

- Accessible at `/demo` without authentication.
- Uses strictly isolated synthetic data from `src/lib/demo/data.ts`.
- Never imports `AppStoreContext`, production mock data, or Supabase clients.
- All mutation actions (create, edit, delete, confirm, adjust, transfer) are disabled/excluded.

## Local Development Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure environment variables in `.env.local` (do not commit `.env.local`):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

   > The public homepage (`/`) and `/demo/*` can run without connecting to production Supabase. `/login` and private routes require valid Supabase configuration.

3. Run the development server:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

4. Run verification checks:
   ```bash
   npx next typegen
   npx tsc --noEmit
   npm run lint
   npm run build
   ```
