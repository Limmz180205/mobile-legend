# MLBB Stats Hub — Assignment Modul 6: Push Notification

Proyek Expo Router / React Native milik kelompok, dilanjutkan dari Modul 1–5. Fitur Modul 6 terintegrasi pada tema statistik pemain: pengingat review stats, pemain favorit, detail pemain, dan backup. Bukan aplikasi codelab terpisah.

## 1. Cara menjalankan (Windows / PowerShell)

1. Ekstrak seluruh ZIP, buka folder hasil ekstrak melalui VS Code (**File → Open Folder**).
2. Buka terminal PowerShell di VS Code. Pastikan `dir package.json` menemukan file tersebut.
3. Gunakan Node.js 24 LTS (disarankan); periksa dengan `node -v`. Jalankan:

```powershell
npm ci
npm run typecheck
npm run lint
npm test
npx expo start --go --clear
```

4. Buka Expo Go versi yang mendukung SDK 58 dan scan QR dengan HP pada Wi-Fi yang sama. Login menggunakan akun Supabase Anda (atau daftar dan verifikasi email jika mode konfirmasi aktif).
5. Di halaman Home, pilih tombol **Notifikasi**. Tombol pusat notifikasi juga tersedia dari Profil, dan tombol **Ingatkan Review Pemain Ini** dari detail pemain.

> Jika `npm` melaporkan ENOENT package.json, Anda belum berada di folder project. Jangan menambahkan backslash di akhir perintah npm.
> Jika QR tidak dapat terhubung, periksa firewall, Wi-Fi, dan jalankan `npx expo start --go --tunnel` bila diperlukan.

### Yang sudah tersedia di Expo Go Android
Notifikasi sistem lokal instan dan terjadwal, penyimpanan jadwal di OS, pembatalan satu/semua, banner foreground, klik notifikasi yang membuka halaman terkait, asalkan izin OS diberikan. OS dapat menunda alarm tanpa izin alarm tepat waktu. Untuk pengujian cold start yang merepresentasikan aplikasi nyata dan push jarak jauh, gunakan APK development/preview.

**Push jarak jauh Android tidak tersedia di Expo Go sejak SDK 53. Proyek ini menggunakan SDK 58, jadi perlu development build atau APK preview dengan kredensial FCM V1.** Ini adalah keterbatasan Expo Go, bukan kesalahan kode assignment.

## 2. Setup push jarak jauh asli (sekali saja, Android)

Diperlukan akun Expo, akun Firebase Google, HP fisik, internet, dan izin notifikasi. Folder ini tidak berisi Project ID EAS fiktif, token fiktif atau kredensial Firebase pribadi.

### A. Hubungkan proyek Expo

```powershell
npx eas-cli@latest login
npx eas-cli@latest init
```

Pilih project yang benar atau buat project baru. Periksa `app.json` setelah selesai: `expo.extra.eas.projectId` harus berisi UUID sungguhan. Jika CLI meminta Git, gunakan repository GitHub kelompok atau `git init` (jangan commit rahasia).

### B. Siapkan Firebase Cloud Messaging

1. Buka https://console.firebase.google.com/ dan buat/pilih project.
2. Tambahkan aplikasi **Android** dengan package name sesuai `app.json`: **com.mlbbstatshub.mobilelegends**. Jika kelompok telah memiliki app ID sendiri, ubah app.json dan gunakan ID yang sama di Firebase.
3. Unduh **google-services.json** dari konfigurasi Android app. Simpan di folder yang sama dengan `package.json`.
4. Jalankan perintah berikut; script memverifikasi package name lalu menambahkan android.googleServicesFile ke app.json secara otomatis.

```powershell
npm run setup:firebase
```

5. Pada Firebase Console → Project settings → Service accounts, buat atau pilih kunci yang diizinkan untuk FCM HTTP v1. Simpan Admin SDK service-account JSON di folder PRIBADI di luar project. Pastikan Firebase Cloud Messaging API v1 aktif. Jangan commit atau kirimkan file kunci tersebut kepada orang lain.
6. Upload kredensial pengirim FCM V1 menggunakan:

```powershell
npx eas-cli@latest credentials --platform android
```

Pilih profil build, kemudian Google Service Account / FCM V1 / Push Notifications dan unggah kunci service account yang sesuai. Nama menu dapat berbeda menurut versi EAS CLI. **google-services.json adalah konfigurasi client, bukan service-account key.** EAS memerlukan client file pada waktu build, sementara kunci admin hanya diunggah ke EAS Credentials.

### C. Buat dan instal APK

```powershell
npx eas-cli@latest build --platform android --profile development
```

Setelah build selesai, unduh APK dari link EAS lalu instal di HP. Buka aplikasi build tersebut (bukan Expo Go).

```powershell
npx expo start --dev-client --clear
```

Hubungkan Metro ke APK development. Untuk demo cold start tanpa Metro, setelah Firebase siap Anda bisa membuat APK preview:

```powershell
npx eas-cli@latest build --platform android --profile preview
```

Build preview terbuka seperti aplikasi biasa tanpa server Metro. Pastikan HP memiliki internet untuk login awal Supabase dan push jarak jauh. Jangan force-stop aplikasi melalui Pengaturan saat pengujian; Android dapat menahan notifikasi untuk aplikasi yang dipaksa berhenti.

Untuk iOS, konfigurasi APNs melalui EAS dan akun Apple Developer diperlukan. Web tidak mendukung notifikasi native dalam proyek ini.

### D. Uji push jarak jauh (asli, bukan timer lokal)

1. Masuk ke app → **Notifikasi** → aktifkan izin.
2. Tekan **Daftarkan token push**. Token nyata muncul jika project berhasil didaftarkan ke Expo. Jika tidak berhasil, baca pesan kesalahannya.
3. Pilih tujuan, isi judul/pesan, lalu klik **Kirim push ke perangkat ini**. Aplikasi mengirim HTTP POST langsung ke Expo Push Service. Tiket dipakai untuk memeriksa receipt, bukan bukti akhir pesan tampil.
4. Untuk memperagakan push dari luar aplikasi (sesuai tugas), tekan **Salin token** lalu lakukan salah satu cara:
   - Buka https://expo.dev/notifications di laptop, masukkan token, judul dan body. Dalam Data JSON, masukkan salah satu payload pada bagian berikut dan channel ID `mlbb-reminders` bila tersedia. Klik Send.
   - Dari terminal laptop (Node.js 24):
   
```powershell
npm run push:send -- "ExponentPushToken[TOKEN_ANDA]" /favorites
npm run push:send -- "ExponentPushToken[TOKEN_ANDA]" "/player/[id]" ID_PEMAIN
npm run push:send -- --receipt ID_TIKET
```

Gunakan token asli dari HP, bukan teks contoh. Script berjalan di komputer/server secara independen dari aplikasi. Untuk proyek Expo yang mengaktifkan push access-token security, pengiriman harus melalui server yang diberi akses; jangan letakkan access token server dalam aplikasi.
5. Coba saat app terbuka, diminimalkan, dan ditutup secara normal. Ketuk banner untuk membuka tujuan. Ulangi dengan target berbeda.

## 3. Payload deep linking

| Data JSON | Tujuan |
|---|---|
| `{"screen":"/favorites"}` | Daftar pemain favorit |
| `{"screen":"/backup"}` | Backup & Restore |
| `{"screen":"/stats-form"}` | Form tambah statistik |
| `{"screen":"/player/[id]","playerId":"1","tab":"stats"}` | Detail pemain ID 1 (ganti dengan ID yang ada) |
| `{"screen":"/player/[id]","playerId":"1","tab":"profile"}` | Tab profil pemain |
| `{"screen":"/profile"}` | Profil pengguna |
| `{"screen":"/push"}` | Pusat notifikasi |
| `{"screen":"/search"}` | Pencarian |
| `{}` atau tujuan tidak dikenali | Beranda |

Gunakan ID pemain sebenarnya dari data aplikasimu, misalnya ketika tombol **Ingatkan Review Pemain Ini** ditekan. Route hanya diizinkan dari daftar layar yang sah. Layar dilindungi login: apabila belum login, tujuan disimpan sampai login selesai. Notifikasi yang hanya tiba tidak otomatis memindahkan pengguna.

## 4. Pemetaan kriteria tugas (Modul 6 halaman 26–27)

| Kriteria assignment | Implementasi |
|---|---|
| Pemberitahuan lokal & terjadwal (5%) | Kirim sekarang / timer 1–86400 detik; channel Android; getAllScheduledNotificationsAsync; cancel satu / semua |
| Pendaftaran token push (5%) | expo-device, izin, EAS projectId, getExpoPushTokenAsync, clipboard |
| Pengujian push jarak jauh (10%) | HTTP Expo Push Service, kirim dari aplikasi, pengirim CLI, Expo Push Tool, pemeriksaan receipt |
| Penerima & routing (15%) | Handler banner/daftar/suara; listener foreground, tap; cold-start; whitelist payload; auth guard; cleanup |
| Jawab pertanyaan (15%) | Pahami penjelasan dalam PANDUAN_DEMO_MODUL_6.md |
| Tantangan live coding (20%) | Pahami lokasi fungsi dan latihan di panduan demo |

Codelab 1–3 (30%) adalah komponen penilaian terpisah. ZIP ini mengerjakan **assignment aplikasi kelompok**, bukan menyalin proyek codelab.

## 5. Struktur perubahan

- `src/app/push.tsx`: Pusat notifikasi (pengaturan, formulir pengingat, jadwal, push token, aktivitas).
- `src/services/notificationService.ts`: channel, izin, token, jadwal & cancel.
- `src/services/pushTransport.ts`: HTTP POST ke Expo dan receipt.
- `src/utils/notificationPayload.ts`: whitelist routing dan input validation.
- `src/context/NotificationContext.tsx`: listener global, last received/tap, antrean cold start, cleanup.
- `src/app/_layout.tsx`: menunggu navigator dan status sesi sebelum routing, agar push cold start tidak bentrok dengan login.
- `src/app/index.tsx`, `profile.tsx`, `player/[id].tsx`: akses langsung ke pusat notifikasi.
- `src/app/login.tsx` dan `register.tsx`: redirect ditangani guard pusat supaya tujuan notifikasi tidak ditimpa.
- `app.json`, `eas.json`, `package.json`, `package-lock.json`: pengaturan build dan dependency.
- `scripts/send-push.mjs`, `scripts/setup-firebase.cjs`, `tests/`: pengirim server, setup Firebase dan tes.
- Dua file route kosong `Document.tsx` dan `Location.tsx` dihapus karena tidak mempunyai komponen. Document Picker tetap tersedia di Backup & Restore. Tidak ada handler asli yang dihapus. Kamera awal tetap ada.
- SQL Supabase dan sistem CRUD/backup dari Modul 1–5 dipertahankan. Jika database belum memiliki tabel statistik/backup, jalankan SQL yang sudah disediakan melalui Supabase SQL Editor (periksa kebijakan dan data Anda terlebih dahulu).

## 6. Troubleshooting

| Masalah | Solusi |
|---|---|
| Izin notifikasi ditolak | Tekan Pengaturan aplikasi → Notifications → Allow. Jika Android channel bisu, aktifkan suara/banner channel Pengingat MLBB Stats. |
| Jadwal 10 detik tidak tepat waktu | Aktifkan izin Alarm & pengingat jika tersedia, jangan force-stop, periksa optimasi baterai. Android dapat menunda jadwal. |
| Push Android di Expo Go | Gunakan development/preview APK. Lokal masih tersedia. |
| Project ID belum ada | EAS init dulu, lalu build ulang. Jangan membuat UUID palsu. |
| Default FirebaseApp / FCM credentials | Pastikan package name sesuai, google-services.json benar dan dirujuk app.json; upload service account FCM V1; build ulang. |
| DeviceNotRegistered | Daftarkan ulang token setelah instal ulang/upgrade build. |
| Tiket berhasil tapi push belum muncul | Periksa receipt, koneksi, izin OS/channel, dan FCM V1. Receipt OK hanya menandakan diterima oleh penyedia push, bukan bukti banner tampil. |
| Detail pemain tidak ditemukan | Payload ID harus ada di data aplikasi akun tersebut. |
| Supabase tidak dapat login | Periksa URL/key dan status project Supabase, akun/konfirmasi email serta internet. Original publishable key dipertahankan; tidak ada service-role key baru. |

## 7. Dokumentasi resmi

- Expo Notifications SDK 58: https://docs.expo.dev/versions/v58.0.0/sdk/notifications/
- Setup push: https://docs.expo.dev/push-notifications/push-notifications-setup/
- Firebase FCM V1: https://docs.expo.dev/push-notifications/fcm-credentials/
- Kirim pesan dan receipt: https://docs.expo.dev/push-notifications/sending-notifications/
- Lifecycle: https://docs.expo.dev/push-notifications/receiving-notifications/
