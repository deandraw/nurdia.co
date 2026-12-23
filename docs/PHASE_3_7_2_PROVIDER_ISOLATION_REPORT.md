# NURDIA.CO — PHASE 3.7.2: GLOBAL PROVIDER ISOLATION HARDENING REPORT

**Tanggal:** 2026-12-23  
**Status:** PASS  
**Lingkup:** Pemisahan `AppStoreProvider` dari root layout ke route group internal `src/app/(internal)/layout.tsx`.

---

## 1. File yang Dibuat dan Diubah

### File Baru
- `src/app/(internal)/layout.tsx` — Membungkus `{children}` dengan `<AppStoreProvider>` khusus untuk seluruh rute internal.

### File Diubah
- `src/app/layout.tsx` — Menghapus `import { AppStoreProvider } from "@/lib/store/AppStoreContext";` dan pembungkus `<AppStoreProvider>`, sehingga root layout hanya memuat font, CSS global, dan `<ToastProvider>{children}</ToastProvider>` tanpa menginisialisasi `AppStoreProvider` maupun Supabase.

### Direktori Rute yang Dipindahkan ke `src/app/(internal)/`
Next.js App Router route group `(internal)` tidak mengubah URL. Seluruh 12 direktori rute internal dipindahkan dari `src/app/<route>` ke `src/app/(internal)/<route>`:
- `src/app/(internal)/login/page.tsx` (`/login`)
- `src/app/(internal)/dashboard/page.tsx` (`/dashboard`)
- `src/app/(internal)/products/page.tsx` (`/products`)
- `src/app/(internal)/inventory/page.tsx` (`/inventory`)
- `src/app/(internal)/orders/page.tsx` (`/orders`)
- `src/app/(internal)/customers/page.tsx` (`/customers`)
- `src/app/(internal)/pickups/page.tsx` (`/pickups`)
- `src/app/(internal)/locations/page.tsx` (`/locations`)
- `src/app/(internal)/transfers/page.tsx` (`/transfers`)
- `src/app/(internal)/stock-history/page.tsx` (`/stock-history`)
- `src/app/(internal)/reports/page.tsx` (`/reports`)
- `src/app/(internal)/settings/page.tsx` (`/settings`)

---

## 2. Struktur Layout Setelah Perubahan

```text
src/app/
├── layout.tsx                  # Global HTML/body, Geist fonts, globals.css, ToastProvider (TANPA AppStoreProvider / Supabase)
├── page.tsx                    # Public portfolio landing page (/)
├── demo/                       # Public Read-Only Demo Mode (/demo/*) — memakai DemoShell & src/lib/demo/data.ts
│   ├── page.tsx
│   ├── products/page.tsx
│   ├── inventory/page.tsx
│   ├── orders/page.tsx
│   ├── pickups/page.tsx
│   └── reports/page.tsx
└── (internal)/                 # Route group internal (URL tetap /login, /dashboard, dst.)
    ├── layout.tsx              # Memuat <AppStoreProvider>{children}</AppStoreProvider>
    ├── login/page.tsx
    ├── dashboard/page.tsx
    ├── products/page.tsx
    ├── inventory/page.tsx
    ├── orders/page.tsx
    ├── customers/page.tsx
    ├── pickups/page.tsx
    ├── locations/page.tsx
    ├── transfers/page.tsx
    ├── stock-history/page.tsx
    ├── reports/page.tsx
    └── settings/page.tsx
```

---

## 3. Bukti `AppStoreProvider` Hanya Berada di Internal Routes

### A. Import Graph pada Source Code (`src/`)
Hasil pencarian `AppStoreProvider` di seluruh `src/**/*.{ts,tsx}`:
- `src/app/(internal)/layout.tsx:1` — `import { AppStoreProvider } from "@/lib/store/AppStoreContext";`
- `src/app/(internal)/layout.tsx:8` — `return <AppStoreProvider>{children}</AppStoreProvider>;`
- `src/lib/store/AppStoreContext.tsx:104` — deklarasi `export function AppStoreProvider(...)`
- `src/lib/store/AppStoreContext.tsx:895` — pesan error `useAppStore must be used within AppStoreProvider`

Tidak ada file di `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/demo/**`, `src/components/demo/**`, atau `src/lib/demo/**` yang mengimpor `AppStoreProvider` atau `AppStoreContext`.

### B. Pemeriksaan Production Bundle & Rendered HTML (`.next/`)
Chunk client hasil build yang memuat `AppStoreProvider` adalah `static/chunks/3_caw-m0-hgys.js`. Pemeriksaan `<script src=...>` pada HTML hasil prerender `.next/server/app/`:

| File HTML Route | Mengandung `3_caw-m0-hgys.js` (`AppStoreProvider`) | Status |
|---|---|---|
| `.next/server/app/index.html` (`/`) | `False` | Terisolasi |
| `.next/server/app/demo.html` (`/demo`) | `False` | Terisolasi |
| `.next/server/app/demo/products.html` (`/demo/products`) | `False` | Terisolasi |
| `.next/server/app/demo/inventory.html` (`/demo/inventory`) | `False` | Terisolasi |
| `.next/server/app/demo/orders.html` (`/demo/orders`) | `False` | Terisolasi |
| `.next/server/app/demo/pickups.html` (`/demo/pickups`) | `False` | Terisolasi |
| `.next/server/app/demo/reports.html` (`/demo/reports`) | `False` | Terisolasi |
| `.next/server/app/login.html` (`/login`) | `True` | Internal route |

> **Catatan teknis:** Saat browser mengunjungi `/` atau `/demo/*`, Next.js `<Link href="/login">` dapat melakukan prefetch otomatis terhadap chunk `/login` di latar belakang, namun chunk `AppStoreProvider` tidak direferensikan oleh HTML publik/demo dan `AppStoreProvider` tidak pernah di-mount pada pohon komponen `/` maupun `/demo/*`.

---

## 4. Hasil Build & Static Checks

Seluruh pemeriksaan dijalankan pada direktori proyek setelah perubahan final:
- `npx next typegen` — **PASS** (exit code 0, `Types generated successfully`)
- `npx tsc --noEmit` — **PASS** (exit code 0)
- `npm run lint` (`eslint`) — **PASS** (exit code 0)
- `npm run build` (`next build`) — **PASS** (exit code 0; 22 rute statis + `ƒ Proxy (Middleware)` berhasil dikompilasi)

---

## 5. Hasil Playwright Regression Testing (`next start`)

Pengujian dijalankan terhadap production server lokal (`next start -p 3106`) menggunakan Chromium headless:

1. **`/` tetap HTTP 200:** **PASS** (`status: 200`).
2. **Seluruh `/demo/*` tetap HTTP 200:** **PASS** (`/demo`, `/demo/products`, `/demo/inventory`, `/demo/orders`, `/demo/pickups`, `/demo/reports` semuanya `status: 200`).
3. **Demo banner tetap muncul:** **PASS** (`"DEMO MODE — READ ONLY"` dan `"Data simulasi untuk keperluan demonstrasi. Tidak terhubung dengan operasional sebenarnya."` terdeteksi di seluruh halaman `/demo/*`).
4. **Search, filter, sorting, dan modal tetap berfungsi:** **PASS** (search `"Serum"` pada `/demo/products` menyaring ke 1 baris, filter kategori & urutkan harga berfungsi, modal detail terbuka saat klik `Lihat`, dan filter status pada `/demo/orders` menyaring ke 2 baris).
5. **`/login` tetap menampilkan form login:** **PASS** (`status: 200`, input `email`, input `password`, dan tombol `submit` tampil).
6. **Seluruh private routes tetap redirect ke `/login` untuk pengunjung tanpa autentikasi:** **PASS** (`/dashboard`, `/products`, `/inventory`, `/orders`, `/customers`, `/pickups`, `/locations`, `/transfers`, `/stock-history`, `/reports`, `/settings` semuanya diarahkan ke `/login`).
7. **Tidak ada console errors:** **PASS** (`consoleErrors: []`).
8. **Tidak ada request ke Supabase dari `/` dan `/demo/*`:** **PASS** (`supabaseRequestsOnPublicOrDemo: []`).
9. **`AppStoreProvider` hanya dimuat pada internal application routes:** **PASS** (hanya di-mount melalui `src/app/(internal)/layout.tsx` dan hanya direferensikan di HTML internal routes).

---

## 6. Konfirmasi Keamanan & Batasan

- `.env.local` tidak diubah.
- Supabase produksi tidak diakses maupun dimodifikasi.
- Tidak ada migration SQL, kebijakan RLS, fungsi RPC, atau `src/lib/supabase/proxy.ts` yang diubah.
- Tidak ada Auth user yang dibuat dan tidak ada `service_role` key yang ditambahkan.
- Data mock produksi (`src/lib/mock/data.ts`) dan data simulasi demo (`src/lib/demo/data.ts`) tidak diubah.
