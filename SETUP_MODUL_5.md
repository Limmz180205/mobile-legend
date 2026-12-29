# MLBB Stats Hub — Modul 5

## Menjalankan project (Windows PowerShell / terminal VS Code)
1. Extract ZIP, buka folder yang berisi package.json. Gunakan Node yang didukung Expo SDK 57.
2. Salin `.env` dari project lama ke folder ini, atau jalankan `Copy-Item .env.example .env` lalu isi URL dan publishable/anon key dari project Supabase lama. Jangan pakai secret/service_role key.
3. `npm ci`
4. `npm run setup:device` (memasang 5 library dengan versi yang dipilih Expo CLI dan memperbarui package-lock.json).
5. Siapkan Supabase seperti di bawah.
6. `npx expo start --go --clear`; scan QR memakai Expo Go yang kompatibel dengan SDK 57. Jika LAN tidak dapat diakses, coba `npx expo start --go --tunnel`. Jika Expo Go pada HP tidak mendukung SDK 57, pakai development build yang kompatibel atau ikuti panduan upgrade SDK resmi Expo.
7. Setelah Expo membuat typed routes, jalankan `npx tsc --noEmit` di terminal lain.

## Supabase Dashboard
- Gunakan project yang sama dengan akun lama: https://supabase.com/dashboard. Buka Connect / Project Settings > API Keys dan ambil Project URL dan publishable key (atau legacy anon key). Isi EXPO_PUBLIC_SUPABASE_URL dan EXPO_PUBLIC_SUPABASE_ANON_KEY di `.env`.
- Storage > New bucket: nama `mlbb-files`, Public bucket OFF (private). Jika tersedia, batasi ukuran file 6 MB. Jangan restrict MIME jika ingin memilih dokumen beragam.
- SQL Editor > New query, salin seluruh `supabase_device_access.sql`, Run. Ini membuat tabel device_locations dan empat policy (insert/select lokasi dan insert/select storage). Jangan menjalankan skrip notes lama untuk Modul 5; skrip itu membuka RLS. Periksa juga apakah ada policy storage lama yang terlalu luas.
- Login ke aplikasi menggunakan akun yang terdaftar di Authentication. Upload file membuat prefix otomatis; tidak perlu membuat folder user secara manual.
- Di Storage > mlbb-files, lihat `<user_id>/camera/` dan `<user_id>/documents/`. Di Table Editor > device_locations, lihat data GPS. File Saya mengambil daftar file milik akun dan membuka signed URL (60 detik). Lokasi hanya disimpan setelah tombol Simpan ditekan.

## Pengujian demo
- Login, Home, pencarian, favorit, catatan, profil, logout tetap tersedia. Favorit lokal di memori dan direset ketika akun berubah. Catatan menggunakan schema lama; belum dimigrasi ke RLS per pengguna.
- Kamera: izinkan/ tolak, ganti depan/belakang berkali-kali, ambil foto, preview, ambil ulang, upload dan cek bucket. Kamera tidak aktif ketika screen kehilangan fokus.
- Dokumen: pilih file, cek name/size/mimeType/URI; cancel tidak mengubah pilihan lama; upload file <=6 MB; coba file >6 MB.
- GPS: ambil lokasi, tolak izin, cek latitude/longitude/accuracy, simpan dan cek tabel.
- Haptics: uji getaran pada HP fisik, juga feedback saat foto berhasil diambil.
- File Saya: refresh, buka file lewat signed URL. Buat akun B untuk memastikan tidak dapat membaca folder akun A. Coba upload saat internet putus; pesan error muncul, tombol bisa dicoba kembali.
- Jika `new row violates row-level security policy`, cek login dan policy, jangan nonaktifkan RLS. Jika `Bucket not found`, cek nama bucket dan project URL. Jika `module not found`, jalankan setup:device; restart Metro dengan --clear. Jika `email rate limit exceeded`, tunggu batas layanan atau pakai akun lama yang telah dikonfirmasi.

## Peta file dan fungsi
- `src/app/_layout.tsx`: Stack navigation dan route guard; `index.tsx`: statistik/filter/navigasi; `login.tsx`, `register.tsx`, `profile.tsx`: auth UI; `search.tsx`, `favorites.tsx`, `player/[id].tsx`: pencarian, favorit, detail; `notes.tsx`: catatan lama.
- `src/context/AuthContext.tsx`: getSession, subscription, signIn/signUp/signOut; `FavoritesContext.tsx`: state favorit dan toggle.
- `src/services/supabase.ts`: client dan adapter SecureStore (web menggunakan localStorage); `services/auth/supabaseClient.ts`: re-export client; `api.ts`, `playerService.ts`: pengambilan/normalisasi data API dengan fallback lokal; `favoriteService.ts`, `dialogService.ts`: utilitas; `src/utils/helpers.ts`: KDA, win rate, filter, grade; `src/data/players.ts`: data lokal.
- `src/app/device.tsx`: hub navigasi dan Haptics; `camera.tsx`: permission, ref, facing, capture, preview, upload; `document.tsx`: picker, cancel, metadata, upload; `location.tsx`: permission, GPS state, simpan; `files.tsx`: daftar dan signed URL.
- `src/services/deviceStorage.ts`: currentUserId (identitas dari Auth), uploadDeviceFile (ArrayBuffer, validasi ukuran, path unik, upload), listDeviceFiles (list folder user), signedFileUrl (link sementara), saveLocation (insert koordinat).
- `src/components/DeviceUI.tsx`: komponen UI reusable untuk halaman baru.
- `supabase_device_access.sql`: tabel lokasi dan RLS; `app.json`: konfigurasi native permission; `package.json`: setup:device.

## Batasan verifikasi
Source dipertahankan dan perubahan diperiksa secara statis. npm registry tidak dapat diakses dari lingkungan pembuat, sehingga instalasi, full TypeScript checking, pengujian Expo Go dan Supabase live belum dilakukan. `.env` sengaja tidak dibundel; salin konfigurasi lama. Versi dependency baru diselesaikan di komputer pengguna melalui Expo CLI. Data statistik API lama mengandung angka simulasi, bukan statistik pro player terverifikasi. SecureStore pada web menggunakan localStorage (tidak terenkripsi oleh aplikasi). Catatan legacy tetap kompatibel tetapi perlu migrasi RLS terpisah sebelum produksi.
