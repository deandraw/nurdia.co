# NURDIA.CO — PHASE 3.11: PUBLIC SECURITY AUDIT REPORT

**Tanggal:** 2026-12-23  
**Penilaian Akhir Keamanan:** **PASS** (siap untuk tahap deployment dengan catatan provisi akun Auth & migrasi produksi belum diterapkan)  
**Lingkup:** Audit keamanan menyeluruh sebelum deployment publik tanpa mengubah skema database, `.env.local`, maupun Supabase produksi.

---

## 1. Audit Scope

- **Routing & Proxy:** `src/proxy.ts`, `src/lib/supabase/proxy.ts`, `src/app/layout.tsx`, `src/app/(internal)/layout.tsx`.
- **API & Server-Side Exposure:** Seluruh pohon `src/**` (API routes, Server Actions, Server Components).
- **Client Bundle & Environment:** `.env.local` (nama variabel saja), `.gitignore`, dan output build `.next/static/chunks/**` serta `.next/server/app/*.html`.
- **Demo Isolation & Read-Only:** `src/lib/demo/data.ts`, `src/components/demo/DemoShell.tsx`, `src/app/demo/**`, `src/app/page.tsx`, `src/components/public/PublicNavbar.tsx`.
- **Database & Authorization:** 10 file migrasi pada `supabase/migrations/` dan laporan verifikasi fase 3.4–3.6.1.

---

## 2. Route & Middleware Findings (`PASS`)

Audit terhadap `src/proxy.ts` dan `src/lib/supabase/proxy.ts`:
- **Klasifikasi publik (`PASS`):** `/` (exact match) dan `/login`, `/demo` (via `matchesPrefix` dengan batas `pathname === prefix || pathname.startsWith(prefix + "/")`).
- **Ambiguous prefixes & encoded paths (`PASS`):**
  - `/demo-fake` → `307` ke `/login`
  - `/login-extra` → `307` ke `/login`
  - `/%64ashboard` → `307` ke `/login`
  - `/products/123` → `307` ke `/login`
  - `/dashboard/` dan `/products/` → dinormalisasi Next.js (`308`) lalu ditolak proxy (`307` ke `/login`).
  - `/unknown-protected-route` → `307` ke `/login` (fail closed).
- **Validasi session & profil (`PASS`):** Menggunakan `supabase.auth.getUser()` di sisi server; profil diverifikasi dari `public.profiles` (`role === "owner"` atau `role === "operational"` dengan `primary_location_id` non-null). Pengguna tanpa profil valid diarahkan ke `/login?error=profile_missing`.
- **Owner-only enforcement (`PASS`):** Pengguna `operational` yang mengakses `OWNER_ONLY_PREFIXES` (`/products`, `/customers`, `/locations`, `/transfers`, `/reports`, `/settings`) diarahkan ke `/dashboard` di sisi server.
- **Preservasi cookie (`PASS`):** `redirectWithCookies()` menyalin seluruh cookie dari `supabaseResponse` ke `NextResponse.redirect(targetUrl)`.
- **Fail-closed config (`PASS`):** Jika `!isSupabaseConfigured()`, rute non-publik mengembalikan HTTP `503` JSON error.

---

## 3. API & Server-Side Exposure Findings (`PASS`)

- **`src/app/api/**`:** Tidak ada route handler API (`0` file).
- **Server Actions (`"use server"`):** Tidak ada Server Action (`0` kecocokan di seluruh `src/**/*.{ts,tsx}`).
- **Server Components:** Halaman publik `/` (`src/app/page.tsx`) adalah Server Component statis yang hanya merender markup presentasional dan `<PublicNavbar />`, tanpa memanggil Supabase maupun membaca data produksi.

---

## 4. Client Bundle & Environment Findings (`PASS`)

- **Variabel `.env.local`:** Hanya berisi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Tidak ada `service_role` key maupun password database.
- **`.gitignore`:** Memuat pola `.env*`.
- **Pemindaian secret di `src/**`:** `0` kecocokan untuk `service_role`, `SUPABASE_SERVICE`, `postgres://`, `postgresql://`, maupun `eyJhbGci`.
- **Pemindaian `.next/static/chunks/*.js`:**
  - `0` kecocokan untuk `service_role`, `SUPABASE_SERVICE_ROLE`, maupun `postgresql://`.
  - `costPrice` hanya muncul pada 4 chunk internal (`0ll_cbwh2bwec.js`, `1llngool10kzy.js`, `1qqsfw3tnpcz5.js`, `3_caw-m0-hgys.js`). Pemeriksaan terhadap `.next/server/app/index.html` dan seluruh 6 file `.next/server/app/demo*.html` mengonfirmasi `costPrice chunks: 0` dan `AppStoreProvider chunk (3_caw-m0-hgys.js): False`.

---

## 5. Demo Isolation Findings (`PASS`)

- Seluruh `/demo/*`, `DemoShell`, `src/lib/demo/data.ts`, `src/app/page.tsx`, dan `PublicNavbar` memiliki `0` import terhadap `AppStoreContext`, `src/lib/mock/data.ts`, maupun `src/lib/supabase/*`.
- Dataset demo hanya berisi data fiktif (tanpa `purchase_price`/`costPrice`, tanpa nomor telepon/alamat/kredensial nyata).
- Kunjungan dengan query parameter manipulasi (`/?role=owner&override=true` dan `/demo?role=owner&location=all&mutate=1`) tetap menampilkan `DEMO MODE — READ ONLY`, `0` console error, dan `0` request ke Supabase.

---

## 6. Database & Authorization Review (`PASS` — Static & Local Runtime Evidence)

Peninjauan terhadap 10 migrasi (`20261222000100` s/d `20261223000300`) dan laporan fase 3.4.2–3.6.1:
- **RLS & Privileges:** RLS aktif pada seluruh 12 tabel; akses langsung `SELECT` pada `public.products` dicabut dari `authenticated` dan digantikan oleh view aman `public.operational_products` (tanpa `purchase_price`) serta `rpc_list_products()` khusus `owner`.
- **SECURITY DEFINER & `search_path`:** Seluruh fungsi RPC menggunakan `SECURITY DEFINER` dengan `SET search_path = pg_catalog, public`, memanggil `_require_profile(...)` dengan `FOR SHARE`, dan `EXECUTE` dicabut dari `PUBLIC` dan `anon`.
- **Immutability & Snapshots:** Trigger mencegah `UPDATE`/`DELETE`/`TRUNCATE` pada `stock_movements` dan `activity_logs`, serta mempertahankan snapshot harga historis pada `order_items`.
- **Catatan:** Migrasi belum diterapkan ke Supabase produksi (sesuai aturan proyek).

---

## 7. Security Regression Test Results

| Pengujian | Status | Hasil |
|---|---|---|
| Akses publik `/` dan `/demo/*` (`200`) | **PASS** | HTTP `200`, banner read-only tampil |
| Akses `/login` tanpa autentikasi | **PASS** | HTTP `200` |
| Akses tanpa autentikasi ke seluruh 11 rute privat + rute tak dikenal | **PASS** | Seluruhnya `307` ke `/login` |
| Bypass prefix/encoding (`/demo-fake`, `/login-extra`, `/%64ashboard`, `/products/123`) | **PASS** | Seluruhnya `307` ke `/login` |
| Manipulasi query parameter pada `/` dan `/demo` | **PASS** | Tetap read-only, `0` request Supabase, `0` console error |
| Akses rute Owner-only dengan akun Operational nyata di browser | **BLOCKED** | Akun Supabase Auth produksi (`nabila` / `dindin_fam`) belum dibuat dan migrasi belum diterapkan ke live Supabase |
| Pengujian cookie preservation dengan sesi Supabase Auth nyata di browser | **NOT TESTED** | Bergantung pada akun Auth terprovisi (terverifikasi secara kode pada `redirectWithCookies()`) |

---

## 8. Findings by Severity

- **CRITICAL:** Tidak ada (`0`).
- **HIGH:** Tidak ada (`0`).
- **MEDIUM:** Tidak ada (`0`).
- **LOW:** Tidak ada (`0`).
- **INFORMATIONAL:**
  1. `next/link` pada `/` dan `/demo/*` melakukan prefetch otomatis terhadap chunk `/login` di latar belakang saat browser idle, namun chunk `AppStoreProvider` tidak direferensikan di HTML publik/demo dan tidak pernah di-mount pada rute publik/demo.
  2. Pengujian end-to-end dengan sesi login `owner` dan `operational` nyata belum dapat dijalankan sebelum tahap provisi Auth & migrasi produksi.

---

## 9. Fixes Applied

Tidak ada perbaikan kode keamanan yang diperlukan pada fase ini karena tidak ditemukan kerentanan `CRITICAL`, `HIGH`, `MEDIUM`, maupun `LOW`.

---

## 10. Remaining Limitations & BLOCKED Tests

- **BLOCKED:** Pengujian runtime browser terhadap pembatasan rute Owner-only menggunakan sesi `operational` nyata (`dindin_fam`) dan verifikasi PostgREST langsung pada proyek Supabase produksi belum dapat dijalankan karena belum ada akun Auth terprovisi dan migrasi belum diterapkan ke live Supabase.

---

## 11. Final Security Assessment

**PASS.** Tidak ada temuan `CRITICAL` atau `HIGH` yang tersisa. Rute publik (`/`, `/demo/*`) terisolasi penuh dari `AppStoreProvider`, data produksi, dan Supabase; rute privat gagal-tertutup (*fail closed*) ke `/login`; tidak ada kredensial atau `service_role` key pada source code maupun client bundle; serta `next typegen`, `tsc --noEmit`, `eslint`, dan `next build` lulus tanpa error.
