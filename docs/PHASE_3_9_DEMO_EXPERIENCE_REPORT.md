# NURDIA.CO — PHASE 3.9: DEMO EXPERIENCE POLISH REPORT

**Tanggal:** 2026-12-23  
**Status:** PASS  
**Lingkup:** Penyempurnaan dataset sintetis terpusat dan pengalaman seluruh halaman `/demo/*` dalam mode hanya-baca (`DEMO MODE — READ ONLY`).

---

## 1. Fitur Demo yang Diaudit

Audit awal terhadap `src/lib/demo/data.ts`, `src/components/demo/DemoShell.tsx`, dan seluruh rute `/demo/*` menemukan:
- `DemoShell`, `/demo/inventory`, dan `/demo/pickups` sudah berfungsi baik dan bebas aksi mutasi.
- **Kesenjangan yang ditemukan:**
  1. `DEMO_CUSTOMERS` dan `DEMO_TRANSFERS` belum tersedia pada dataset terpusat (`src/lib/demo/data.ts`), dan jumlah `reserved` pada `DEMO_PRODUCTS` belum sepenuhnya sinkron dengan pesanan aktif.
  2. `/demo` (Dasbor Demo) belum menampilkan jumlah pelanggan, total pesanan, ringkasan pesanan per status, dan contoh transfer stok antar lokasi.
  3. `/demo/products` (modal detail) belum menampilkan rincian stok per lokasi (`Bandung Kota` & `Majalaya`).
  4. `/demo/orders` belum menyediakan opsi filter status `Menunggu` (`pending`) dan pencarian berdasarkan nama produk.
  5. `/demo/reports` belum menampilkan distribusi status pesanan, distribusi penjualan produk (berdasarkan harga jual), dan ringkasan transfer stok simulasi.

---

## 2. File yang Dibuat atau Diubah

- **Diubah:** `src/lib/demo/data.ts`
- **Diubah:** `src/app/demo/page.tsx`
- **Diubah:** `src/app/demo/products/page.tsx`
- **Diubah:** `src/app/demo/orders/page.tsx`
- **Diubah:** `src/app/demo/reports/page.tsx`
- **Dibuat (Laporan):** `docs/PHASE_3_9_DEMO_EXPERIENCE_REPORT.md`

---

## 3. Struktur & Konsistensi Dataset (`src/lib/demo/data.ts`)

Seluruh halaman `/demo/*` menggunakan satu sumber data sintetis:
- **`DEMO_CUSTOMERS` (5 entri fiktif):** Hanya nama simulasi dan preferensi lokasi (`bandung_kota` / `majalaya`), tanpa nomor telepon maupun alamat asli.
- **`DEMO_PRODUCTS` (6 produk):** Memiliki SKU, kategori, varian, harga jual, batas stok menipis, gambar `/products/*.svg`, dan stok per lokasi (`physical`, `reserved`). Tidak ada `purchase_price` / `costPrice`.
- **`DEMO_ORDERS` (5 pesanan):** `DEMO-ORD-101` s/d `DEMO-ORD-105` mereferensikan `customerId` valid pada `DEMO_CUSTOMERS` dan `productId` valid pada `DEMO_PRODUCTS`, mencakup status `pending`, `processing`, `ready_for_pickup`, dan `completed`.
- **Konsistensi reservasi stok:** Jumlah `reserved` pada `DEMO_PRODUCTS` di setiap lokasi sama persis dengan total kuantitas item pesanan aktif (`pending`, `processing`, `ready_for_pickup`) di lokasi tersebut:
  - `demo-prod-1` (`majalaya`): `2` (`DEMO-ORD-101`)
  - `demo-prod-2` (`bandung_kota`): `2` (`DEMO-ORD-105`)
  - `demo-prod-3` (`bandung_kota`): `1` (`DEMO-ORD-102`)
  - `demo-prod-4` (`majalaya`): `3` (`DEMO-ORD-103`)
- **`DEMO_TRANSFERS` (2 transfer):** `DEMO-TRF-01` (`bandung_kota → majalaya`, `in_transit`) dan `DEMO-TRF-02` (`majalaya → bandung_kota`, `received`).
- **`DEMO_MOVEMENTS` (4 riwayat):** Mencakup `order_reserved`, `transfer_out`, `order_picked_up`, dan `transfer_in`.

---

## 4. Peningkatan per Halaman Demo

- **Dasbor Demo (`/demo`):** Menampilkan 4 KPI konsisten (`Produk Aktif: 6`, `Pelanggan Simulasi: 5`, `Total Pesanan: 5`, `Stok Fisik`), ringkasan status pesanan (`Menunggu`, `Diproses`, `Siap Diambil`, `Selesai`), pesanan simulasi terbaru, aktivitas stok simulasi, dan contoh transfer stok antar lokasi.
- **Produk Demo (`/demo/products`):** Modal detail hanya-baca kini menampilkan rincian stok `Bandung Kota` dan `Majalaya` (`Fisik`, `Dipesan`, `Tersedia`) serta keterangan bahwa harga modal tidak ditampilkan.
- **Persediaan Demo (`/demo/inventory`):** Tetap menampilkan stok fisik, dipesan, tersedia, filter lokasi & kondisi tanpa kontrol penyesuaian stok.
- **Pesanan Demo (`/demo/orders`):** Menambahkan filter status `Menunggu` (`pending`) dan pencarian berdasarkan nama produk selain kode pesanan dan pelanggan simulasi.
- **Pengambilan Barang (`/demo/pickups`):** Tetap menampilkan antrean persiapan/pengambilan dalam mode hanya-baca tanpa tombol konfirmasi.
- **Laporan Demo (`/demo/reports`):** Menambahkan `Distribusi Status Pesanan (Simulasi)`, `Distribusi Penjualan Produk (Simulasi)` berbasis harga jual, dan `Ringkasan Transfer Stok (Simulasi)`.

---

## 5. Penegakan Read-Only & Isolasi Keamanan

- **Kontrol mutasi:** Pemeriksaan pada seluruh halaman `/demo/*` memastikan tidak ada tombol atau handler untuk tambah/edit/hapus produk, penyesuaian stok, buat/edit/konfirmasi/batal pesanan, konfirmasi pengambilan, maupun buat/kirim/terima transfer.
- **Isolasi dependency (`forbiddenImports: []`):** Tidak ada import `AppStoreContext`, `src/lib/mock/data.ts`, maupun `@/lib/supabase` di `src/app/page.tsx`, `src/components/public/**`, `src/app/demo/**`, `src/components/demo/**`, dan `src/lib/demo/**`.
- **Network isolation:** `0` request ke Supabase dari `/` dan seluruh `/demo/*`.

---

## 6. Hasil Pengujian Build, Lint & Browser (Playwright)

- `npx next typegen` — **PASS** (exit code 0)
- `npx tsc --noEmit` — **PASS** (exit code 0)
- `npm run lint` — **PASS** (exit code 0, 0 error, 0 warning)
- `npm run build` — **PASS** (exit code 0; 22 rute statis + `ƒ Proxy (Middleware)`)
- **Playwright (`next start -p 3109`):**
  - Seluruh 6 rute demo (`/demo`, `/demo/products`, `/demo/inventory`, `/demo/orders`, `/demo/pickups`, `/demo/reports`) mengembalikan HTTP `200`, menampilkan banner `DEMO MODE — READ ONLY` dan catatan demonstrasi, `0` gambar rusak (`brokenImages: 0`), dan `0` tombol mutasi terlarang.
  - Pencarian produk (`Serum`), detail modal produk dengan stok Bandung Kota & Majalaya, filter pesanan `pending`, serta detail modal pesanan berfungsi.
  - `/` (`200`), `/login` (`200`), dan redirect rute privat (`/dashboard` → `/login`) tetap berjalan.
  - Responsif desktop (`1440×900`), tablet (`768×1024`), dan mobile (`390×844`) pada `/demo` dan `/demo/pickups` memiliki `0` horizontal overflow.
  - Console errors: `[]` (0 error).

---

## 7. Batasan & Item yang Tidak Diubah

- `.env.local`, skema/migrasi SQL, data mock produksi (`src/lib/mock/data.ts`), autentikasi Supabase, dan rute privat tidak diubah.
- Data pada Demo Mode bersifat statis/sintetis di sisi klien untuk demonstrasi read-only; tidak ada pengujian tulis ke database.
