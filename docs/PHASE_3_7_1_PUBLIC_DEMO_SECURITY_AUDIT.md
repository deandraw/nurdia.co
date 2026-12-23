# nurdia.co — Phase 3.7.1: Public & Demo Security Audit

**Tanggal:** 2026-12-23  
**Jenis Tugas:** Audit keamanan read-only (tanpa mengubah kode aplikasi, migrasi SQL, `.env.local`, atau Supabase produksi).  
**Bukti Pengujian:** Inspeksi kode statis + audit network Playwright (`audit_network.mjs` pada `next start -p 3020`) + verifikasi rute Phase 3.7 (`verify_phase_3_7.mjs`).

---

## 1. Ringkasan Audit per Area

| # | Area Audit | Status | Ringkasan |
|---|---|---|---|
| 1 | Demo Data Isolation (Halaman & Data `/demo/*`) | **NEEDS REVIEW** | File `/demo/*`, `DemoShell.tsx`, dan `src/lib/demo/data.ts` **bersih** dari `AppStoreContext`, Supabase, dan `mock/data.ts`. **Namun**, `src/app/layout.tsx` (RootLayout) masih membungkus seluruh rute termasuk `/demo/*` dengan `<AppStoreProvider>` sehingga `AppStoreContext` ikut ter-mount dan membundel `MOCK_PRODUCTS`/`MOCK_CUSTOMERS` + menginisialisasi `createClient()` di latar belakang. |
| 2 | Network & Backend Isolation | **PASS** *(runtime tanpa sesi)* / **NEEDS REVIEW** *(jika ada sesi)* | Pada `audit_network.mjs` (pengunjung tanpa sesi), `supabaseRequestsOnDemo` = `[]` (0 request ke `*.supabase.co` atau endpoint tulis). Namun, karena `AppStoreProvider` terpasang di `RootLayout`, jika pengunjung sebelumnya memiliki cookie sesi Supabase, `AppStoreProvider` akan memanggil `supabase.auth.getUser()` saat membuka `/demo`. |
| 3 | Read-Only Enforcement (`/demo/*`) | **PASS** | Seluruh 6 halaman `/demo/*` hanya menyediakan navigasi, search, filter, sorting, modal detail read-only, dan `ImageLightbox`. Terverifikasi 0 tombol/handler mutasi (`create`, `update`, `delete`, `adjust`, `confirm pickup`, `transfer`, atau RPC). |
| 4 | Private Route Protection (`proxy.ts`) | **PASS** *(unauthenticated & fail-closed)* / **BLOCKED** *(live session)* | Seluruh 11 rute privat + rute tak dikenal (`/unknown-private-route`) mengalihkan pengunjung tanpa sesi ke `/login`. `!isSupabaseConfigured()` mengembalikan HTTP `503`. Pengujian sesi `owner` vs `operational` live masih **BLOCKED** karena akun Auth belum di-provision. |
| 5 | API & Server Action Security | **PASS** | Tidak ada `src/app/api/**` route handlers maupun `"use server"` server actions di seluruh `src/`. Semua mutasi backend berada di PostgreSQL RPC (`SECURITY DEFINER` + `_require_profile`) dengan `anon` diblokir. |

---

## 2. Detail Temuan

### Temuan A — `RootLayout` Memasang `AppStoreProvider` Secara Global (`NEEDS REVIEW`)
- **File Terkait:** `src/app/layout.tsx` (baris 34), `src/lib/store/AppStoreContext.tsx` (baris 106–185).
- **Penjelasan Risiko:**
  - `src/app/layout.tsx` membungkus `{children}` dengan `<AppStoreProvider>` untuk semua rute, termasuk `/` dan `/demo/*`.
  - Akibatnya:
    1. Kode `AppStoreContext.tsx` dan `src/lib/mock/data.ts` (yang berisi `costPrice` serta data simulasi internal) ikut dimuat ke dalam chunk JavaScript yang dikirim ke browser saat membuka `/demo/*`.
    2. `AppStoreProvider` memanggil `createClient()` (`@/lib/supabase/client`) dan `supabase.auth.getUser()` di `useEffect` saat mounting pada rute publik `/demo/*`.
  - *Catatan:* Data produksi riil di Supabase **tidak** terekspos karena `AppStoreProvider` tidak melakukan query tabel bisnis Supabase dan RLS/RPC menolak akses tanpa autentikasi. Namun dari sisi isolasi arsitektur, `/demo/*` dan `/` sebaiknya tidak me-mount `AppStoreProvider`.
- **Rekomendasi Perbaikan:** Pindahkan `<AppStoreProvider>` ke route group privat (mis. `src/app/(internal)/layout.tsx`) atau muat secara kondisional hanya untuk rute internal (`/login`, `/dashboard`, `/products`, dll.) sehingga `/` dan `/demo/*` sama sekali tidak menginisialisasi `AppStoreContext` maupun Supabase client.

### Temuan B — Next.js Link Prefetch pada `DemoShell` (`PASS` / Catatan Minor)
- **File Terkait:** `src/components/demo/DemoShell.tsx` (baris 129–144).
- **Bukti Pengujian (`audit_network.mjs`):** Saat membuka `/demo`, browser melakukan `GET /login?_rsc=...` (dari `<Link href="/login">`) yang berstatus `200`, dan `GET /dashboard?_rsc=...` yang dialihkan ke `/login` oleh `proxy.ts`. Tidak ada request ke Supabase maupun endpoint mutasi.
- **Rekomendasi Opsional:** Tambahkan `prefetch={false}` pada `<Link href="/login">` di `DemoShell.tsx` agar kunjungan ke `/demo` tidak memicu prefetch RSC ke `/login`.

### Temuan C — Pengujian Sesi Live Owner & Operational (`BLOCKED`)
- **File Terkait:** `src/lib/supabase/proxy.ts`, `src/lib/supabase/auth.ts`.
- **Penjelasan:** Pengujian runtime untuk rute privat saat sudah login sebagai `owner` (Nabila) vs `operational` (Dindin Fam) masih `BLOCKED` karena migrasi belum diterapkan dan akun Supabase Auth belum dibuat.

---

## 3. Konfirmasi Eksplisit

1. **Apakah demo benar-benar terisolasi dari Supabase produksi?**  
   **Secara data & jaringan: Ya** — `audit_network.mjs` mencatat `0` request ke `*.supabase.co` pada seluruh halaman `/demo/*`, dan file `/demo/*` + `src/lib/demo/data.ts` tidak mengimpor Supabase atau `AppStoreContext`. **Secara bundel/provider:** `RootLayout` (`src/app/layout.tsx`) masih me-mount `<AppStoreProvider>` secara global (Temuan A — `NEEDS REVIEW` sebelum Phase 3.8).
2. **Apakah semua demo interaction bersifat read-only?**  
   **Ya (`PASS`)** — seluruh 6 halaman `/demo/*` hanya mendukung navigasi, search, filter, sorting, modal detail read-only, dan pembesaran gambar.
3. **Apakah API dan server actions terlindungi?**  
   **Ya (`PASS`)** — tidak ada `src/app/api/**` maupun `"use server"` actions di `src/`.
4. **Apakah seluruh private routes tetap dilindungi?**  
   **Ya (`PASS` untuk unauthenticated & fail-closed; `BLOCKED` untuk live session)** — `proxy.ts` mengalihkan seluruh rute privat & rute tak dikenal ke `/login` dan mengembalikan `503` jika env Supabase kosong.
5. **Apakah ada temuan yang harus diperbaiki sebelum Phase 3.8?**  
   **Ya (1 temuan arsitektur):** Memindahkan `<AppStoreProvider>` keluar dari `RootLayout` (`src/app/layout.tsx`) agar rute `/` dan `/demo/*` benar-benar terisolasi dari `AppStoreContext` dan inisialisasi Supabase client.

*(Audit selesai. Tidak ada kode yang diubah; menunggu persetujuan Anda sebelum perbaikan atau Phase 3.8.)*
