# NURDIA.CO — PHASE 3.10: FINAL FUNCTIONAL & RESPONSIVE QA REPORT

**Tanggal:** 2026-12-23  
**Status Keseluruhan:** PASS (dengan item autentikasi berakun terprovisi berstatus `NOT TESTED` sesuai batasan fase)  
**Lingkup:** Quality assurance menyeluruh terhadap rute publik, Demo Mode, batas rute privat, konsistensi data demo, aksesibilitas, dan responsivitas pada 4 ukuran layar.

---

## 1. Halaman dan Komponen yang Diuji

### Rute Publik (`PASS`)
- `/` (`src/app/page.tsx`, `src/components/public/PublicNavbar.tsx`)
- `/login` (`src/app/(internal)/login/page.tsx`)

### Rute Demo Read-Only (`PASS`)
- `/demo` (`src/app/demo/page.tsx`, `src/components/demo/DemoShell.tsx`)
- `/demo/products` (`src/app/demo/products/page.tsx`)
- `/demo/inventory` (`src/app/demo/inventory/page.tsx`)
- `/demo/orders` (`src/app/demo/orders/page.tsx`)
- `/demo/pickups` (`src/app/demo/pickups/page.tsx`)
- `/demo/reports` (`src/app/demo/reports/page.tsx`)

### Batas Rute Privat (Pengunjung Tanpa Autentikasi) (`PASS`)
- `/dashboard`, `/products`, `/inventory`, `/orders`, `/customers`, `/pickups`, `/locations`, `/transfers`, `/stock-history`, `/reports`, `/settings`, serta rute tidak dikenal `/unknown-protected-route`.
- **Catatan:** Akses terautentikasi Owner (`nabila`) dan Operational (`dindin_fam`) pada rute privat berstatus **NOT TESTED** pada fase ini karena akun Supabase Auth produksi belum dibuat.

---

## 2. Hasil Pengujian Fungsional

| Pengujian | Status | Hasil Observasi |
|---|---|---|
| Navigasi `/` & tautan jangkar (`#overview`, `#features`, `#about`) | **PASS** | Seluruh tautan mengarah ke bagian yang tepat; `Explore Demo` → `/demo`; `Internal Login` → `/login`. |
| Navigasi browser Back / Forward (`/ → /demo → /demo/products`) | **PASS** | `goBack()` kembali ke `/demo`, `goForward()` kembali ke `/demo/products`. |
| Menu drawer mobile `/` & `/demo` | **PASS** | Tombol `Buka menu demo` membuka drawer dan `Tutup menu demo` menutupnya (`360×800`). |
| Pencarian, filter, sorting, & modal detail (`/demo/products`, `/demo/orders`, `/demo/inventory`, `/demo/pickups`) | **PASS** | Pencarian (`Serum`), filter lokasi/status/kondisi, sorting harga, dan modal detail produk & pesanan berfungsi. |
| Penutupan modal dengan tombol `Escape` | **PASS** | Modal detail tertutup di seluruh 4 ukuran viewport saat `Escape` ditekan. |
| Proteksi rute privat untuk pengunjung anonim | **PASS** | Seluruh 11 rute privat + `/unknown-protected-route` diarahkan ke `/login`. |
| Sesi terautentikasi Owner & Operational di rute privat | **NOT TESTED** | Belum ada akun Auth yang diprovisikan pada proyek ini. |

---

## 3. Hasil Pengujian Responsif per Viewport

Diuji pada seluruh 8 rute publik & demo (`/`, `/login`, `/demo`, `/demo/products`, `/demo/inventory`, `/demo/orders`, `/demo/pickups`, `/demo/reports`) menggunakan Playwright terhadap `next start -p 3110`:

| Viewport | HTTP 200 | Horizontal Overflow | Broken Images | Modal Fit Viewport | Status |
|---|---|---|---|---|---|
| Desktop (`1440 × 900`) | 8/8 | `false` (0 rute) | `0` | `true` | **PASS** |
| Tablet (`768 × 1024`) | 8/8 | `false` (0 rute) | `0` | `true` | **PASS** |
| Mobile (`390 × 844`) | 8/8 | `false` (0 rute) | `0` | `true` | **PASS** |
| Small Mobile (`360 × 800`) | 8/8 | `false` (0 rute) | `0` | `true` | **PASS** |

---

## 4. Temuan Aksesibilitas & Kegunaan

| Pemeriksaan | Hasil | Status |
|---|---|---|
| Heading semantik (`h1` per halaman) | `h1Count === 1` pada seluruh 8 rute publik & demo di semua viewport | **PASS** |
| Label aksesibel pada tombol ikon-only (`aria-label` / `title`) | `unlabeledIconButtons === 0` pada seluruh 8 rute | **PASS** |
| Atribut `alt` pada gambar (`<img>`) | `imagesWithoutAlt === 0` pada seluruh 8 rute | **PASS** |
| Penutupan modal via keyboard (`Escape`) | Berfungsi di seluruh 4 ukuran viewport | **PASS** |

---

## 5. Konsistensi Data Demo (`src/lib/demo/data.ts`)

- **Referensi valid (`PASS`):** Seluruh `DEMO_ORDERS` mereferensikan `customerId` valid pada `DEMO_CUSTOMERS` (5 entri) dan `productId` valid pada `DEMO_PRODUCTS` (6 entri); `DEMO_TRANSFERS` menggunakan lokasi `bandung_kota` dan `majalaya` yang valid.
- **Konsistensi stok (`PASS`):** Untuk setiap produk dan lokasi, `available = physical - reserved` dan `reserved` sama persis dengan total kuantitas item pesanan aktif (`pending`, `processing`, `ready_for_pickup`).
- **Catatan status `pending` vs lifecycle PostgreSQL:** Pada tipe UI (`src/lib/types/index.ts`) dan Demo Mode, status `pending` ("Menunggu") dan `processing` ("Diproses") digunakan sebagai status aktif sebelum `ready_for_pickup` (dengan stok sudah direservasi). Pada skema database PostgreSQL (`20261222000300`), lifecycle pesanan menggunakan `draft → confirmed → ready_for_pickup → completed | cancelled` (di mana `draft` tidak mereservasi stok). Perbedaan terminologi UI prototype ini didokumentasikan agar pemetaan ke `confirmed` dilakukan eksplisit saat integrasi backend.

---

## 6. Regresi Keamanan

- **Banner & notice read-only (`PASS`):** Seluruh halaman `/demo/*` menampilkan `"DEMO MODE — READ ONLY"` dan `"Data simulasi untuk keperluan demonstrasi. Tidak terhubung dengan operasional sebenarnya."`.
- **Tanpa kontrol mutasi & tanpa harga modal (`PASS`):** Tidak ada tombol tambah, edit, hapus, sesuaikan stok, konfirmasi pesanan/pengambilan, atau transfer pada `/demo/*`, dan tidak ada `purchase_price` / `costPrice`.
- **Isolasi `AppStoreProvider` (`PASS`):** Chunk `3_caw-m0-hgys.js` tidak dimuat pada `.next/server/app/index.html` (`false`) maupun `.next/server/app/demo.html` (`false`), dan hanya dimuat pada rute internal (`.next/server/app/login.html`: `true`).
- **Network & Console (`PASS`):** `consoleErrors: []`, `failedRequests: []`, `supabaseRequests: []` pada seluruh rute publik dan demo.

---

## 7. Masalah yang Ditemukan dan Perbaikan yang Diterapkan

- **Temuan:** Pada pengujian awal Playwright (`task-944`), 2 gambar pratinjau `/products/serum.svg` dan `/products/perfume.svg` di `/` terdeteksi belum selesai dimuat (`brokenImages: 2`) pada viewport tablet/mobile/small_mobile karena perilaku default `loading="lazy"` `next/image` untuk elemen di bawah lipatan layar.
- **Perbaikan:** Menambahkan `loading="eager"` pada kedua komponen `<Image>` di `src/app/page.tsx` dan memverifikasi ulang bahwa `brokenImages === 0` di seluruh 4 ukuran viewport.

---

## 8. Batasan yang Masih Tersisa

- Pengujian end-to-end dengan akun login nyata (`Owner` / Nabila dan `Operational` / Dindin Fam) pada rute privat berstatus **NOT TESTED** karena akun Supabase Auth produksi belum dibuat.
- `.env.local`, migrasi SQL, dan Supabase produksi tetap tidak tersentuh.

---

## 9. Hasil Akhir Build, Lint & Playwright

- `npx next typegen` — **PASS** (exit code 0)
- `npx tsc --noEmit` — **PASS** (exit code 0)
- `npm run lint` — **PASS** (exit code 0, 0 error, 0 warning)
- `npm run build` — **PASS** (exit code 0; 22 rute statis + `ƒ Proxy (Middleware)`)
- Playwright (`next start -p 3110`) — **PASS** (seluruh pengecekan di atas lulus tanpa error).
