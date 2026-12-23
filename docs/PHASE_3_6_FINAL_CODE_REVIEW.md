# nurdia.co — Phase 3.6 Final Code Review (Supabase Authentication)

**Tanggal:** 2026-12-23  
**Cakupan Review:** `src/lib/supabase/auth.ts`, `src/lib/supabase/proxy.ts`, `src/proxy.ts`, `src/lib/store/AppStoreContext.tsx`, `src/app/page.tsx`, `src/components/layout/AppShell.tsx`, `src/components/layout/Header.tsx`, `docs/PHASE_3_6_SUPABASE_AUTH_REPORT.md`.  
**Catatan:** Review dilakukan secara statis/langsung terhadap kode sumber tanpa mengubah kode, tanpa menjalankan migrasi, dan tanpa mengakses Supabase live.

---

## 1. Temuan yang Aman

1. **Validasi Session Server-Side Menggunakan `getUser()`:**  
   `src/lib/supabase/proxy.ts` (baris 53) memanggil `await supabase.auth.getUser()` untuk memvalidasi token ke server Supabase Auth (bukan `getSession()` yang hanya membaca cookie lokal).
2. **Role & Lokasi Berasal Sepenuhnya dari Database (`public.profiles` & `public.locations`):**  
   `src/lib/supabase/auth.ts` (`fetchResolvedProfile`, baris 31–117) membaca `role` dan `primary_location_id` langsung dari `public.profiles`, memetakan lokasi dari `public.locations`, tidak pernah memberikan hak `owner` secara default, serta menolak role selain `owner`/`operational` atau akun `operational` tanpa `primary_location_id`.
3. **Pencegahan Akses Tanpa Autentikasi & Tanpa Profil Valid:**  
   - `src/lib/supabase/proxy.ts` (baris 60–65) mengarahkan pengguna tanpa session dari rute terproteksi ke `/`.
   - `src/lib/supabase/proxy.ts` (baris 83–88) mengarahkan pengguna terautentikasi yang tidak memiliki profil valid ke `/?error=profile_missing`.
   - `src/components/layout/AppShell.tsx` (baris 50–77) menerapkan guard fail-closed (`Akses Akun Tidak Tersedia`) jika `profileError` ada atau `activeAccountId`/`activeAccount` kosong.
4. **Tidak Ada Manipulasi Role di Browser & Tidak Ada Kebocoran Rahasia:**  
   - `src/lib/store/AppStoreContext.tsx` telah menghapus mekanisme `sessionStorage` prototype dan hanya menyinkronkan akun melalui `supabase.auth.getUser()` + `onAuthStateChange()`.
   - Tidak ada `service_role` key, password hardcoded, maupun pendaftaran mandiri publik (`signUp`) di seluruh file yang diperiksa.
5. **Logout Aman:**  
   `logout()` di `AppStoreContext.tsx` (baris 195–202) memanggil `await supabase.auth.signOut()` dan membersihkan seluruh state akun/lokasi.

---

## 2. Temuan yang Berisiko

1. **Cookie Refresh Terlewat Saat `NextResponse.redirect()` di `src/lib/supabase/proxy.ts` (Sedang):**  
   Pada `src/lib/supabase/proxy.ts` (baris 60–97), ketika `updateSession` mengembalikan `NextResponse.redirect(loginUrl)` atau `NextResponse.redirect(dashUrl)`, cookie yang mungkin baru diperbarui oleh `supabase.auth.getUser()` berada di `supabaseResponse.cookies` dan tidak disalin ke objek `NextResponse.redirect(...)` yang baru.
2. **Rute Khusus Owner Belum Diblokir di Layer Proxy Server (`src/lib/supabase/proxy.ts`) (Sedang):**  
   `updateSession` hanya memeriksa `hasValidProfile`, sehingga user `operational` yang mengakses langsung `/products`, `/customers`, `/locations`, `/transfers`, `/reports`, atau `/settings` tetap menerima respons HTTP `200` untuk shell halaman sebelum ditahan oleh `canAccessRoute()` di client (`src/components/layout/AppShell.tsx` baris 80). Keamanan data tetap terlindungi oleh RLS & RPC di database, namun enforcement rute di server proxy belum membedakan `owner` vs `operational`.
3. **Fail-Open pada Proxy Jika Env Vars Kosong (`src/lib/supabase/proxy.ts`, baris 30–32) (Rendah):**  
   Jika `!isSupabaseConfigured()`, `updateSession` langsung mengembalikan `NextResponse.next()`. Pada deployment yang salah konfigurasi, rute terproteksi tidak langsung diredirect oleh proxy (meski `createClient()` di browser akan melempar error).

---

## 3. Bug atau Kekurangan

1. **Redirect Tidak Perlu Saat Login dengan Profil Bermasalah (`src/app/page.tsx`, baris 59–60):**  
   Setelah `signInWithPassword` berhasil, `handleSubmit` langsung memanggil `await refreshAuth(); router.replace("/dashboard");`. Jika user belum punya baris `public.profiles`, `router.replace("/dashboard")` tetap menavigasi ke `/dashboard` lalu dipantulkan kembali ke `/?error=profile_missing` oleh `proxy.ts`.
2. **Teks Modal Konfirmasi Keluar Masih Merujuk Simulasi Akun (`src/components/layout/Header.tsx`, baris 119):**  
   Pesan konfirmasi masih berbunyi: *"Anda harus memilih akun kembali untuk melanjutkan."* Padahal halaman `/` sekarang adalah form email/kata sandi.
3. **Dropdown Filter Lokasi di Header Masih Dapat Diubah oleh Akun Operasional (`src/components/layout/Header.tsx`, baris 61–73):**  
   Untuk akun `operational`, dropdown lokasi global di header masih menampilkan opsi `Semua Lokasi` dan `Bandung Kota` (hanya memengaruhi state mock lokal saat ini; pada Phase 3.7 data riil tetap dibatasi RLS ke `primary_location_id`).

---

## 4. File dan Bagian Kode yang Perlu Diperbaiki

1. `src/lib/supabase/proxy.ts` (baris 60–97): Penyalinan cookie dari `supabaseResponse` ke `NextResponse.redirect(...)` serta penambahan pengecekan rute khusus `owner` pada `profile.role === "operational"`.
2. `src/app/page.tsx` (baris 59–60): Penghapusan `router.replace("/dashboard")` langsung setelah `refreshAuth()` (biarkan `useEffect` pada baris 31–35 mengarahkan hanya jika `activeAccountId` valid).
3. `src/components/layout/Header.tsx` (baris 61–73 & baris 119): Pembaruan teks modal konfirmasi keluar dan penyesuaian tampilan pemilih lokasi untuk akun `operational`.

---

## 5. Rekomendasi Perbaikan

1. **Salin Cookie pada Redirect & Blokir Rute Owner di `proxy.ts`:**
   - Buat helper kecil `redirectWithCookies(targetUrl, supabaseResponse)` agar seluruh `supabaseResponse.cookies.getAll()` disalin ke response redirect.
   - Jika `profile?.role === "operational"` dan `pathname` termasuk rute khusus `owner` (`/products`, `/customers`, `/locations`, `/transfers`, `/reports`, `/settings`), redirect langsung di server ke `/dashboard`.
2. **Perbaiki Alur Redirect di `src/app/page.tsx`:**
   - Hapus `router.replace("/dashboard")` di `handleSubmit`; cukup `await refreshAuth()` sehingga `useEffect` hanya mengarahkan ke `/dashboard` apabila `activeAccountId` terisi valid, dan pesan `profileError` langsung tampil di `/` jika profil hilang.
3. **Perbarui Teks Logout di `src/components/layout/Header.tsx`:**
   - Ubah menjadi: `"Apakah Anda yakin ingin keluar dari nurdia.co? Anda harus masuk kembali untuk melanjutkan."`

---

## 6. Kesimpulan

**PASS WITH FIXES**

Fondasi keamanan autentikasi Supabase (`getUser()`, validasi `public.profiles` dari database, zero `service_role` exposure, serta fail-closed guard untuk akun tanpa profil) sudah tepat dan aman. Tiga perbaikan di atas (`proxy.ts` redirect cookie + server-side owner route check, `page.tsx` login redirect, dan teks modal `Header.tsx`) disarankan sebelum pengujian live dengan akun Supabase asli pada fase berikutnya.
