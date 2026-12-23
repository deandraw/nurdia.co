# NURDIA.CO — PHASE 3.12: PRODUCTION DEPLOYMENT PREPARATION REPORT

**Tanggal:** 2026-12-23  
**Status Keseluruhan:** **PASS (Siap Tahap Persiapan)** — Deployment aktual, migrasi produksi, dan provisi akun Auth belum dijalankan sesuai batasan fase.

---

## 1. Hosting Compatibility Assessment (Vercel)

| Aspek | Konfigurasi / Hasil Observasi | Status |
|---|---|---|
| Framework & Versi | `next@16.5.3` (App Router, Turbopack, `react@19.3.1`) | **PASS** |
| Proxy / Middleware | `src/proxy.ts` (`export async function proxy`) dikenali build sebagai `ƒ Proxy (Middleware)` | **PASS** |
| Build Command & Output | `npm run build` (`next build`) → `.next/` (22 halaman statis `○` + `ƒ Proxy`) | **PASS** |
| Node.js Runtime | Lokal: `v24.13.1`; pastikan Vercel Project Settings memilih Node.js `22.x` atau `24.x` (LTS/Current yang didukung) | **PASS** |
| Static & Dynamic Routes | Seluruh 22 rute terkompilasi sebagai static prerender (`○`), dengan proteksi sesi/role di `ƒ Proxy (Middleware)` | **PASS** |
| Image Optimization | Seluruh aset gambar saat ini lokal di `public/products/*.svg` (tidak memerlukan `images.remotePatterns`; jika nanti memakai Supabase Storage URL, `remotePatterns` perlu ditambahkan di `next.config.ts`) | **PASS** |
| Supabase SSR | `@supabase/ssr@^0.12.7` & `@supabase/supabase-js@^2.121.0` menggunakan `createServerClient` di `src/lib/supabase/proxy.ts` dan `server.ts` | **PASS** |
| `next.config.ts` Flags | `cacheComponents: true`, `partialPrefetching: true`, `turbopack` rule untuk `*.css` (`@tailwindcss/turbopack`) | **PASS** |

---

## 2. Environment Variable Inventory

Berdasarkan pemindaian seluruh `src/**` (`src/lib/supabase/env.ts`), hanya terdapat **2** environment variable yang direferensikan aplikasi:

| Nama Variabel | Tujuan | Sifat | Lokasi Konfigurasi Vercel | Waktu Dibutuhkan |
|---|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL proyek Supabase untuk browser & server SSR client | Publik (`NEXT_PUBLIC_*`) | Project Settings → Environment Variables (`Production` & `Preview`) | Build time (inlined ke client bundle) & Runtime |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable/anon key Supabase (aman di browser dengan RLS aktif) | Publik (`NEXT_PUBLIC_*`) | Project Settings → Environment Variables (`Production` & `Preview`) | Build time (inlined ke client bundle) & Runtime |

- **Tidak ada** `SUPABASE_SERVICE_ROLE_KEY`, secret key, atau database password di frontend maupun `.env.local`.
- `.env.local` tetap tidak diubah dan terlindungi oleh pola `.env*` di `.gitignore`.

---

## 3. Domain & Route Architecture

- `/` — Public Project Introduction Page (`Nurdia.co — Reseller Management System`).
- `/demo/*` — Public Read-Only Demo Mode (`/demo`, `/demo/products`, `/demo/inventory`, `/demo/orders`, `/demo/pickups`, `/demo/reports`).
- `/login` — Internal email/password login (tanpa pendaftaran publik).
- Rute privat (`/dashboard`, `/products`, `/inventory`, `/orders`, `/customers`, `/pickups`, `/locations`, `/transfers`, `/stock-history`, `/reports`, `/settings`) — dilindungi server-side proxy + Supabase Auth + RLS.

### Persyaratan Custom Domain
- Opsi domain: subdomain portofolio (mis. `nurdia.domain-anda.com`) atau domain terpisah (mis. `nurdia.co` / `app.nurdia.co`).
- Konfigurasi yang dibutuhkan saat menghubungkan domain di Vercel:
  1. Tambahkan domain di Vercel Project → **Settings → Domains**.
  2. Tambahkan DNS record (`A` record ke `76.76.21.21` untuk apex domain atau `CNAME` ke `cname.vercel-dns.com` untuk subdomain).
  3. Tunggu provisi sertifikat TLS/HTTPS otomatis oleh Vercel.
  4. Perbarui **Supabase Auth → URL Configuration** (`Site URL` dan `Redirect URLs`) agar cocok dengan domain produksi final.

---

## 4. Supabase Migration Readiness

Urutan eksekusi 10 file migrasi di `supabase/migrations/` (harus dijalankan berurutan secara kronologis):
1. `20261222000100_initial_schema.sql` — 12 tabel inti, enum, indeks, constraint dasar.
2. `20261222000200_database_foundation_revision.sql` — konvensi `stock_movements`, proteksi riwayat, aturan lifecycle awal.
3. `20261222000300_database_integrity_hardening.sql` — penguncian `order_items`, pembatasan cancel transfer, immutability `TRUNCATE`.
4. `20261222000400_atomic_database_operations.sql` — 8 RPC atomik untuk order, transfer, dan stok.
5. `20261222000500_rpc_security_validation_hardening.sql` — `FOR SHARE` di `_require_profile()`, validasi defensif `rpc_receive_transfer()`.
6. `20261222000600_authentication_rls.sql` — `current_profile_role()`, `current_profile_location_id()`, kebijakan RLS 12 tabel, revoke/grant hak akses.
7. `20261222000700_data_exposure_hardening.sql` — view `public.operational_products` (tanpa `purchase_price`), pencabutan `SELECT` langsung `products` dari `authenticated`, `rpc_list_products()`.
8. `20261223000100_owner_crud_rpcs.sql` — Owner CRUD RPC untuk produk, kategori, pelanggan, draft order, dan draft transfer.
9. `20261223000200_owner_crud_integrity_hardening.sql` — tolak produk nonaktif pada draft order, unique index case-insensitive pada nama kategori.
10. `20261223000300_order_snapshot_activity_hardening.sql` — preservasi snapshot harga/SKU `order_items` saat update qty & logging aktivitas draft item.

### Pra-Pemeriksaan, Backup & Verifikasi Pasca-Migrasi
- **Pre-deployment checks:** Pastikan proyek Supabase produksi dalam kondisi sehat, tidak ada migrasi manual bertabrakan di `supabase_migrations.schema_migrations`, dan seed lokasi `Bandung Kota` serta `Majalaya` disiapkan.
- **Backup:** Ambil manual snapshot/backup database Supabase sebelum menerapkan migrasi (atau gunakan proyek Supabase baru/bersih).
- **Post-migration verification:** Verifikasi 12 tabel aktif RLS, `SELECT` pada `public.products` ditolak untuk role `authenticated`, `public.operational_products` tidak memiliki kolom `purchase_price`, dan seluruh fungsi RPC memiliki `search_path = pg_catalog, public`.

---

## 5. Authentication Provisioning Plan

Model `public.profiles` mendukung tepat dua akun yang direncanakan:
1. **Nabila (Owner):** `role = 'owner'`, `primary_location_id = NULL` (akses penuh Bandung Kota & Majalaya).
2. **Dindin Fam (Operational):** `role = 'operational'`, `primary_location_id = <uuid_lokasi_majalaya>` (satu akun bersama untuk 4 anggota keluarga di Majalaya; akses terbatas sesuai lokasi Majalaya dan tanpa `purchase_price`).

### Prosedur Provisi Manual Aman (Tanpa Self-Signup)
1. Di **Supabase Dashboard → Authentication → Providers → Email**, pastikan **Allow new users to sign up** dimatikan (nonaktifkan public signup).
2. Buat dua user Auth secara manual melalui **Authentication → Users → Add User** dengan email internal dan password kuat yang disimpan di password manager (jangan simpan di repo/kode).
3. Catat `UUID` masing-masing user dari `auth.users` dan ID lokasi `Majalaya` dari `public.locations`.
4. Sisipkan baris profil di `public.profiles` melalui Supabase SQL Editor (sebagai admin proyek) untuk Nabila (`owner`) dan Dindin Fam (`operational`, `primary_location_id` = Majalaya).

---

## 6. Production Security Configuration

- **HTTPS:** Wajib aktif (otomatis oleh Vercel); cookie sesi Supabase Auth memakai atribut `Secure` dan `HttpOnly` di produksi.
- **Supabase Auth URL Configuration:**
  - `Site URL`: `https://<production-domain>`
  - `Redirect URLs`: `https://<production-domain>/**` (dan preview URL jika diuji di staging terpisah).
- **Pemisahan Lingkungan:** Gunakan proyek Supabase terpisah untuk staging/preview dan produksi agar data uji tidak mencemari operasional nyata.
- **Error Handling & Logging:** Jangan mencetak token, cookie, atau environment secret pada server logs; `proxy.ts` gagal-tertutup (`503`) bila konfigurasi Supabase belum tersedia.
- **Demo Isolation:** `/` dan `/demo/*` tetap tanpa `AppStoreProvider` dan tanpa koneksi ke Supabase.

---

## 7. Deployment Checklist

1. **Git Readiness:** Branch lokal saat ini `master`; belum ada `git remote` terhubung (`git remote -v` kosong). Hubungkan repository ke GitHub/GitLab/Bitbucket privat sebelum impor ke Vercel.
2. **Production Branch:** Tetapkan `main` (atau `master`) sebagai Production Branch di Vercel.
3. **Vercel Project Setup:** Impor repo, pastikan Root Directory mengarah ke root `nurdia-co`, Framework Preset `Next.js`, Node.js `22.x`/`24.x`.
4. **Environment Variables:** Isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` di Vercel.
5. **Preview Deployment:** Deploy preview terlebih dahulu dan verifikasi `/`, `/demo/*`, `/login`, serta redirect rute privat.
6. **Supabase Migration & Auth Provisioning:** Terapkan 10 migrasi berurutan lalu provisi akun Nabila & Dindin Fam secara manual.
7. **Production Deployment & Domain:** Deploy ke Production, hubungkan custom domain + DNS, lalu perbarui Supabase `Site URL` & `Redirect URLs`.
8. **Post-Deployment Verification:** Uji `/`, `/demo/*` (0 request Supabase), `/login` dengan kedua akun nyata (`owner` & `operational`), serta verifikasi `operational` tidak dapat mengakses `/products` maupun `purchase_price`.

---

## 8. Rollback & Recovery Plan

- **Rollback Aplikasi (Vercel):** Gunakan fitur **Vercel Dashboard → Deployments → Promote to Production** pada deployment sebelumnya yang stabil (rollback instan tanpa rebuild).
- **Rollback Database (Supabase):** Jangan gunakan migrasi destruktif pada database produksi yang sudah berisi transaksi nyata; lakukan pemulihan dari **Supabase point-in-time / pre-migration backup** atau buat migrasi korektif aditif yang telah diuji di lingkungan terpisah.

---

## 9. Build & Static Validation Results

Dijalankan pada direktori proyek sebelum laporan ini dibuat:
- `npx next typegen` — **PASS** (exit code 0)
- `npx tsc --noEmit` — **PASS** (exit code 0)
- `npm run lint` (`eslint`) — **PASS** (exit code 0, 0 error, 0 warning)
- `npm run build` (`next build`) — **PASS** (exit code 0; 22 rute statis + `ƒ Proxy (Middleware)`, 0 deployment warnings)

---

## 10. Remaining Blockers & Risks

- **BLOCKED (Prasyarat Deployment):**
  1. `git remote` belum dikonfigurasi pada repositori lokal (`git remote -v` kosong).
  2. 10 migrasi SQL belum diterapkan ke proyek Supabase produksi.
  3. Akun Auth `Nabila` (`owner`) dan `Dindin Fam` (`operational`) belum diprovisikan.
  4. Domain produksi dan pengaturan `Site URL` / `Redirect URLs` di Supabase Auth belum ditentukan.
- **NOT TESTED:** Pengujian end-to-end pada deployment Vercel aktual dan sesi login nyata di lingkungan produksi.
