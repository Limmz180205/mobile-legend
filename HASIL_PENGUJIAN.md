# Hasil verifikasi teknis — Assignment Modul 6

Pengujian dilakukan pada kode sumber final dengan Node.js 24, Expo SDK 58.1.5, React Native 0.88.2, expo-notifications 58.1.12.

| Pemeriksaan | Hasil aktual |
|---|---|
| Instalasi dependensi SDK 58 | Berhasil; package-lock.json konsisten |
| npm run typecheck (tsc --noEmit) | Lulus, 0 error |
| npm run lint (Expo ESLint) | Lulus, 0 error / 0 warning pada source |
| npm test | 14/14 pengujian lulus |
| npx expo-doctor | 20/20 checks passed, no issues detected |
| npx expo config --type public | Berhasil, plugin notifications dan Android package terdeteksi |
| npx expo export --platform android --no-bytecode --max-workers 2 | Berhasil membuat bundel JavaScript Android (bukan APK) |

## Cakupan tes otomatis
1. Handler foreground: banner, daftar, suara.
2. Channel Android dibuat sebelum meminta izin, trigger instan, payload terisi.
3. Dua jadwal lokal, pembatalan spesifik dan pembatalan semua.
4. Penolakan izin: tidak mengirim/menjadwalkan dan tidak meminta ulang apabila diblokir.
5. Registrasi token dengan projectId setelah izin.
6. Validasi judul, pesan serta delay.
7. Parsing tujuan seluruh layar yang sah.
8. Parsing ID pemain numerik/string/UUID dan tab.
9. Payload rusak/tidak dikenali menuju Beranda.
10. Validasi detik jadwal.
11. Validasi format token.
12. POST HTTP Expo Push Service dan pembacaan ticket ID.
13. Penanganan ticket error dan HTTP error.
14. Penanganan receipt pending/sukses/error.

Tes native menggunakan stub platform dan API Expo sehingga tidak menggantikan pengujian sistem Android/iOS nyata. Tes HTTP menggunakan respons tiruan. Kode berhasil dibundel tetapi belum dibangun sebagai APK atau dijalankan dengan HP fisik. Belum ada FCM service account dan EAS project ID milik kelompok pada project awal, sehingga pengiriman remote aktual belum dapat diuji. Jalankan checklist PANDUAN_DEMO_MODUL_6.md setelah konfigurasi akun/perangkat.

## Keputusan implementasi
- Tema dan data/akun Supabase yang sudah ada dipertahankan; tidak mengubah schema asli.
- Versi dependensi diselaraskan dengan hasil Expo Doctor pada SDK 58 yang sudah dipakai oleh project.
- Android package dan iOS bundle identifier sementara: com.mlbbstatshub.mobilelegends.
- Dua route kosong dihapus agar Expo Router tidak menganggapnya halaman tanpa default export.
- Tidak menggunakan token atau data pengiriman fiktif dalam aplikasi; ketika konfigurasi tidak ada, ditampilkan pesan yang sesuai.

## Patch Android
Konfigurasi channel minimal, fallback sistem jika native menolak, pemeriksaan izin tetap berjalan. Pengujian native HP masih diperlukan.
