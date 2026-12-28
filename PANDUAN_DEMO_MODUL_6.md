# Panduan Demo — MLBB Stats Hub / Modul 6

## Checklist demo langsung di HP

Checklist di bawah ini harus dicentang berdasarkan hasil pengujian nyata di HP kelompok, bukan berdasarkan simulasi unit test.

| No | Langkah | Hasil yang diharapkan | Bukti setelah dicoba |
|---|---|---|---|
| 1 | Login → Home → Notifikasi → Aktifkan notifikasi | Status Diizinkan, Android channel tersedia | Belum diuji di HP |
| 2 | Pilih Favorit → Kirim notifikasi lokal sekarang saat layar terbuka | Banner muncul, suara sesuai setelan OS; aktivitas foreground terisi | Belum diuji di HP |
| 3 | Pilih Review stats → 10 detik → Jadwalkan | Jadwal muncul di daftar; banner muncul setelah waktu target (OS dapat menunda) | Belum diuji di HP |
| 4 | Jadwalkan 2 pengingat 60/300 detik → Batalkan salah satu | Satu item hilang, satu item tetap ada | Belum diuji di HP |
| 5 | Batalkan semua | Daftar kosong, jadwal dibatalkan | Belum diuji di HP |
| 6 | Jadwalkan Backup → tekan Home HP → ketuk banner | Aplikasi terbuka pada Backup & Restore | Belum diuji di HP |
| 7 | Dari detail pemain pilih Ingatkan Review Pemain Ini → 30 detik → jadwalkan → tutup app normal → ketuk | Detail pemain yang sama terbuka saat cold-start APK | Belum diuji di HP |
| 8 | Tolak izin notifikasi, coba kirim | Aplikasi menampilkan pesan izin dan tombol Pengaturan, tidak crash | Belum diuji di HP |
| 9 | Development APK + FCM + EAS → daftar token → salin | ExpoPushToken / ExponentPushToken asli | Belum diuji di HP |
| 10 | Kirim dari Expo Push Tool atau npm run push:send saat foreground | Notifikasi remote muncul di HP | Belum diuji di HP |
| 11 | Kirim remote ke /favorites saat background, lalu ketuk | Layar Favorit terbuka | Belum diuji di HP |
| 12 | Kirim remote ke detail ID yang valid saat aplikasi ditutup normal, lalu ketuk | Aplikasi memulai dan menuju detail pemain | Belum diuji di HP |
| 13 | Kirim data JSON kosong/tidak dikenal | Ketuk → Beranda | Belum diuji di HP |
| 14 | Ketuk push saat belum login lalu login | Tujuan push dipertahankan setelah autentikasi | Belum diuji di HP |
| 15 | Coba fitur lama: search, favorite, tambah/edit/hapus, export/import backup, logout | Perilaku aplikasi sebelumnya tetap tersedia | Belum diuji di HP |

Untuk demo lokal, pilih delay 10 detik dan aktifkan izin alarm yang tepat waktu bila tersedia. Jika pada Expo Go alarm dibatasi, demonstrasikan notifikasi langsung terlebih dahulu atau gunakan development/preview APK. Untuk menguji pembatalan gunakan 60 atau 300 detik agar jadwal tidak keburu terkirim.

## Penjelasan alur kode

1. **Notification handler** di notificationService.ts dipasang ketika modul dimuat. Pada foreground handler mengembalikan shouldShowBanner, shouldShowList, shouldPlaySound true agar sistem dapat menampilkan notifikasi.
2. **Local:** setupChannel() membuat kanal Android; ensureNotificationPermission() memeriksa izin dan hanya meminta jika masih boleh. scheduleLocalNotification() membentuk content + data + trigger. Trigger channel/null untuk instan, TIME_INTERVAL untuk jadwal. OS menyimpan jadwal dan mengembalikan identifier unik.
3. **Cancel:** listScheduledNotifications() mengambil daftar yang masih terjadwal langsung dari OS, sehingga jadwal tetap terlihat setelah app dibuka ulang. cancelScheduledNotification(id) membatalkan satu ID dan cancelAllScheduledNotifications() membatalkan seluruh pengingat yang menunggu.
4. **Remote:** layanan Expo membutuhkan token perangkat. registerForPushNotificationsAsync() memvalidasi HP fisik, Expo Go Android, projectId, channel, izin, dan meminta token. Tombol Salin Token menggunakan expo-clipboard.
5. **Kirim dari server:** sendPushMessage() melakukan HTTP POST ke Expo, yang meneruskan ke FCM/APNs. Tiket adalah ID permintaan; receipt menunjukkan hasil komunikasi layanan push (bukan konfirmasi tampilan banner HP).
6. **Lifecycle:** NotificationProvider memasang addNotificationReceivedListener dan addNotificationResponseReceivedListener. Foreground hanya mencatat penerimaan; tap mengekstrak payload. Saat cold start, getLastNotificationResponseAsync mengambil respons peluncuran. Listener dihapus pada cleanup, dan respons yang sudah diproses dibersihkan.
7. **Routing:** parseDestination() mengizinkan layar tertentu dan memvalidasi playerId. _layout.tsx menunggu navigator dan AuthContext selesai, lalu mengarahkan via Expo Router. Jika session belum tersedia, login dahulu. Jika payload invalid, masuk ke Beranda.

## Pertanyaan asisten lab (contoh jawaban)

- **Lokal vs remote?** Lokal dijadwalkan oleh OS HP tanpa server. Remote dikirim dari server lewat Expo ke FCM/APNs dan memerlukan internet.
- **Mengapa channel dibuat dahulu?** Android membutuhkan channel untuk mengatur prioritas, suara, getaran, dan izin pemberitahuan pada versi baru.
- **Apa beda schedule ID dengan Expo push token?** ID jadwal dipakai mengelola sebuah pengingat lokal. Token push mengidentifikasi tujuan perangkat untuk pengiriman jarak jauh.
- **Apa beda getPermissionsAsync dan requestPermissionsAsync?** Yang pertama membaca status. Yang kedua meminta izin sistem bila perlu. Bila canAskAgain false, arahkan ke Pengaturan.
- **Kenapa tidak langsung navigasi saat notifikasi diterima?** Supaya pengguna tidak dipindahkan saat bekerja. Pindah layar dilakukan saat pengguna mengetuk.
- **Bagaimana cold start?** Ambil last notification response setelah root provider dimulai. Tunggu router siap dan session valid, lalu gunakan payload untuk menentukan tujuan.
- **Mengapa payload tidak boleh dipercaya langsung?** Push eksternal dapat berisi nilai tak dikenal; whitelist mencegah route tanpa izin dan URL arbitrer.
- **Kenapa push Android tidak bekerja di Expo Go?** Sejak SDK 53, Expo Go Android tidak mendukung push remote melalui expo-notifications; perlu native development build dengan FCM.
- **Apakah tiket push OK berarti banner sudah tampil?** Tidak. Itu hanya permintaan diterima Expo. Receipt dan pemeriksaan HP dibutuhkan.
- **Mengapa listener harus dihapus?** Agar komponen unmount tidak meninggalkan listener berulang atau menyebabkan navigasi dua kali.

## Latihan live coding

- Ganti preset judul/pesan di PRESETS, file src/app/push.tsx.
- Tambahkan pilihan delay 120 detik ke array pilihan delay.
- Tambahkan tujuan yang sudah merupakan route resmi: perbarui SimpleScreen, whitelist simpleScreens dan destinationLabel, lalu buat Preset.
- Ubah pola getar dan warna channel dalam setupChannel (setelan channel yang sudah dibuat dapat tetap diingat OS, lakukan tes memakai channel baru atau reset pengaturan channel).
- Jelaskan mengapa parseDestination mengembalikan Beranda saat payload tidak sah.

## Strategi pengujian

Jalankan npm run typecheck, npm run lint, npm test. Tes native-contract menggunakan stub Expo untuk memverifikasi pemanggilan fungsi tanpa mengirim notifikasi sungguhan. Tes transport HTTP memakai mock response, bukan kredensial Firebase atau HP asli. Lakukan checklist perangkat di atas untuk membuktikan fungsi end-to-end sebelum demo.
