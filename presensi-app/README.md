# Presensi Online — SMK Tutwuri Handayani

Aplikasi Presensi berdiri sebagai frontend dan project Google Apps Script terpisah, tetapi memakai sumber data Google Sheets sekolah yang sama dengan SIAKAD. Autentikasi dipusatkan di SIAKAD melalui tiket SSO satu kali pakai. Presensi tidak memiliki login username/PIN mandiri.

## Arsitektur login dan data

1. Pengguna login sekali di SIAKAD menggunakan akun sekolah.
2. Ketika memilih **Presensi Online**, SIAKAD meminta backend menerbitkan tiket SSO acak yang berlaku 90 detik dan hanya bisa ditukar satu kali.
3. SIAKAD membuka aplikasi Presensi pada tab baru dan menaruh tiket di URL fragment. Frontend Presensi langsung menghapus fragment dari address bar sebelum mengirim tiket ke backend.
4. Backend Presensi menghubungi backend SIAKAD dari server ke server menggunakan `PRESENSI_SSO_SERVICE_SECRET`. SIAKAD menghabiskan tiket, membaca kembali akun aktif dan role, lalu mengirim profil terbaru.
5. Backend Presensi membuat sesi Presensi bertanda tangan. Pada request berikutnya, sesi diperiksa kembali ke SIAKAD (dengan cache identitas singkat 60 detik).

SIAKAD adalah sumber kebenaran identitas. Master akun SIAKAD tetap pada tab `Users`; data siswa dicocokkan dengan `Siswa.nis` melalui username akun siswa, lalu kelas diambil dari `Kelas`. Tab `users` (huruf kecil) di sisi Presensi adalah proyeksi profil operasional yang tidak berisi password atau kredensial login; kolom `pin_hash` tetap ada untuk kompatibilitas skema, tetapi autentikasi ID/PIN lokal dinonaktifkan dan nilainya dikosongkan saat sinkronisasi SSO.

Pemetaan role saat ini:

| Role SIAKAD | Role Presensi |
|---|---|
| `ADMIN` | `admin` |
| `KEPALA_SEKOLAH` | `kepsek` |
| `STAF_TU`, `KEPALA_TU`, `BENDAHARA` | `tu` |
| `WAKA_KURIKULUM` | `kurikulum` |
| `GURU_MAPEL`, `KAPROG` | `mapel` |
| `WALI_KELAS` | `walikelas` |
| `GURU_BK` | `bk` |
| `WAKASEK_HUBIN`, `WAKA_KESISWAAN` | `pembimbing` |
| `SISWA` | `user` |

Guru Piket tidak dibuat sebagai akun/role baru. Role `piket` diberikan dinamis berdasarkan penugasan piket aktif yang dibaca dari SIAKAD pada saat tiket diterbitkan dan diperbarui saat introspeksi identitas. Akun Siswa dicocokkan melalui NIS, bukan dibuat ulang dengan password terpisah.

## 1. Struktur proyek

```text
presensi-tutwuri/
├── gas/
│   ├── Code.gs
│   └── appsscript.json
├── public/
│   ├── manifest.json
│   ├── sw.js
│   ├── icon-192.png
│   └── icon-512.png
├── src/
│   ├── App.jsx
│   ├── index.css
│   ├── main.jsx
│   └── presensi-api.js
├── .env.example
├── index.html
├── package.json
├── postcss.config.js
├── tailwind.config.js
├── vite.config.js
└── tests/
    └── spec-check.mjs
```

## 2. Google Sheets bersama

Gunakan Spreadsheet ID yang sama dengan SIAKAD. Sebelum `setupSheets()`, buat salinan cadangan. Tab yang dikelola Presensi adalah:

| Tab | Header kolom |
|---|---|
| `users` | `user_id`, `nama`, `role`, `kelas_unit`, `email`, `pin_hash`, `is_pkl`, `aktif`, `no_wa_ortu` |
| `presensi_YYYY_MM` | `id`, `tanggal`, `waktu_wib`, `user_id`, `tipe`, `status`, `mnt_telat`, `metode`, `kegiatan`, `dudi_id`, `jarak_m`, `foto_file_id`, `clock_skew_s` |
| `pengajuan` | `id`, `tanggal`, `waktu_wib`, `user_id`, `applicant_role`, `jenis`, `tgl_mulai`, `tgl_selesai`, `alasan`, `bukti_file_id`, `status_verifikasi`, `reviewer_id` |
| `jurnal_mapel` | `id`, `tanggal`, `waktu_wib`, `guru_id`, `kelas`, `mapel`, `kegiatan`, `materi`, `catatan_kelas`, `refleksi_guru`, `siswa_tidak_hadir`, `dokumentasi_file_ids` |
| `wa_log` | `timestamp_wib`, `user_id`, `tujuan`, `tipe`, `pesan`, `status` |
| `settings` | `key`, `value` |
| `audit_log` | `timestamp_wib`, `actor_id`, `aksi`, `detail` |
| `lokasi_dudi` | `dudi_id`, `nama`, `lat`, `lng`, `radius_m`, `aktif` |

`setupSheets()` tidak membuat akun contoh, PIN bawaan, atau data lokasi DU/DI palsu. Tab `users` diisi otomatis setelah tiket SSO pertama kali ditukar; jangan membuat username/password kedua dan jangan menjalankan `setUserPin()` untuk akun sekolah. Isi `lokasi_dudi` hanya dengan koordinat DU/DI yang sebenarnya.

Pada tab `users` dan `settings`, migrasi mempertahankan kolom lama. Tab presensi bulanan, `pengajuan`, `jurnal_mapel`, `wa_log`, `audit_log`, dan `lokasi_dudi` tetap dikelola backend Presensi. `LockService.getScriptLock()` bersifat per project Apps Script; jadikan backend Presensi satu-satunya penulis untuk tabel presensi dan pengajuan agar operasi ganda dapat diserialisasi.

Jika tab dengan nama sama sudah dipakai automasi SIAKAD dengan urutan kolom yang tidak kompatibel, hentikan setup dan audit struktur tersebut sebelum migrasi. Jangan jalankan setup pada spreadsheet produksi tanpa cadangan.

## 3. Konfigurasi Google Apps Script

Diperlukan dua project Apps Script: project SIAKAD yang sudah berjalan dan project Presensi yang baru. Keduanya boleh memakai Spreadsheet ID sekolah yang sama.

### A. Backend SIAKAD

Pada branch `feat/presensi-sso-separate-app`, `backend/Code.gs` memiliki endpoint berikut:

- `auth.presensi.sso.issue` — menerbitkan tiket setelah sesi SIAKAD divalidasi.
- `auth.presensi.sso.redeem` — menukar dan menghabiskan tiket satu kali; hanya menerima service secret dari backend Presensi.
- `auth.presensi.sso.introspect` — membaca identitas dan role terbaru; hanya menerima service secret dari backend Presensi.

Tambahkan Script Property berikut pada project Apps Script SIAKAD:

- `PRESENSI_SSO_SERVICE_SECRET` = rahasia acak minimal 32 karakter. Gunakan nilai yang sama di project Presensi. Simpan hanya pada Script Properties, jangan di source code, frontend, Git, atau chat.

Setelah Code.gs branch SSO masuk ke project Apps Script sekolah, deploy versi Web App baru. Salin URL `/exec` deployment SIAKAD untuk konfigurasi project Presensi.

### B. Backend Presensi

1. Buat project Apps Script baru, terpisah dari GAS SIAKAD.
2. Salin `gas/Code.gs` dan manifest `gas/appsscript.json`.
3. Tambahkan Script Properties berikut:

   - `SPREADSHEET_ID` = Spreadsheet ID bersama.
   - `SIAKAD_GAS_URL` = URL Web App SIAKAD yang berakhiran `/exec`.
   - `PRESENSI_SSO_SERVICE_SECRET` = rahasia yang sama persis dengan Script Property SIAKAD.
   - `DRIVE_FOLDER_ID` = folder Drive untuk foto selfie, bukti pengajuan, dan lampiran jurnal (opsional; jika kosong, file masuk ke Drive akun deployment).
   - `WA_API_URL` dan `WA_API_TOKEN` = konfigurasi provider WhatsApp bila layanan notifikasi akan digunakan.

4. Jalankan `setupSheets()` dari editor Apps Script dan setujui izin Spreadsheet, Drive, serta UrlFetch.
5. Deploy sebagai Web App: **Execute as: Me**, **Who has access: Anyone**. Endpoint publik menerima pertukaran tiket sekali pakai; seluruh aksi data lainnya memerlukan sesi Presensi bertanda tangan.
6. Simpan URL `/exec` deployment Presensi.

Jangan menaruh `PRESENSI_SSO_SERVICE_SECRET` dalam frontend. Endpoint SIAKAD redeem/introspect menolak request tanpa rahasia server-ke-server yang valid.

### Zona waktu

Project Presensi gunakan zona waktu `Asia/Jakarta`. Waktu resmi, nama tab bulanan, dan `clock_skew_s` dibentuk di backend dari jam server dengan `Utilities.formatDate(..., 'Asia/Jakarta', ...)`; jam perangkat hanya dipakai menghitung selisih.

### Notifikasi WhatsApp

Default `wa_aktif=false`. Pengaturan provider disimpan sebagai Script Properties. `sendWaNotif_()` mengirim JSON `{ "target": nomor, "message": pesan }` dan mencatat status ke `wa_log`. `no_wa_ortu` hanya alamat tujuan notifikasi, bukan akun login orang tua.

## 4. Menjalankan dan deploy frontend

Gunakan Node.js 20 atau lebih baru.

```bash
cp .env.example .env.local
```

Isi `.env.local`:

```env
VITE_GAS_URL="https://script.google.com/macros/s/DEPLOYMENT_PRESENSI/exec"
```

Jalankan lokal:

```bash
npm install
npm run dev
```

Untuk produksi:

```bash
npm run build
npm run preview
```

Deploy folder `dist/` ke Vercel sebagai project terpisah. Atur `VITE_GAS_URL` sebagai environment variable Production dan Preview, lalu build ulang. PWA, kamera, dan geolocation memerlukan HTTPS (localhost diizinkan untuk pengembangan).

### Pengaturan Vercel SIAKAD

Pada project Vercel yang saat ini melayani `siakadturiday.vercel.app`, tambahkan:

```env
VITE_PRESENSI_URL="https://URL-PRESENSI-ANDA"
```

Deploy ulang SIAKAD setelah environment variable tersebut ditambahkan. Menu **Presensi Online** akan membuka tab baru, meminta tiket dari backend SIAKAD, lalu meneruskan tiket sekali pakai ke aplikasi Presensi. Jika URL ini belum diisi, SIAKAD menampilkan notifikasi konfigurasi dan tidak membuka aplikasi.

## 5. Pengaturan awal aplikasi

Default `settings`:

| Kunci | Nilai awal |
|---|---|
| `jam_masuk` | `07:00` |
| `jam_pulang` | `15:15` |
| `kunci_pulang` | `true` |
| `qr_interval` | `15` detik |
| `wajib_selfie` | `true` |
| `wa_aktif` | `false` |
| `kegiatan_aktif` | `Reguler` |
| `pkl_aktif` | `false` |

`kegiatan_aktif` dan `pkl_aktif` hanya dapat diubah Admin di Pengaturan. Pengguna tidak memiliki dropdown Kegiatan pada halaman Presensi. Mode PKL ditolak server kecuali `pkl_aktif` aktif, kegiatan aktif `PKL`, role akun `user`, dan `kelas_unit` sesuai pola Kelas 12 (`XII` atau `12`).

## 6. Keamanan dan kontrol akses

- Tidak ada login ID/PIN lokal. Sesi hanya dapat dibuat dari tiket SSO yang diterbitkan backend SIAKAD dan ditukar satu kali oleh backend Presensi.
- Tiket berlaku 90 detik; hanya hash tiket yang disimpan pada CacheService SIAKAD. Setelah ditukar, tiket langsung dihapus.
- Setiap request Presensi melakukan pemeriksaan identitas terbaru ke SIAKAD dengan cache maksimal 60 detik. Perubahan akun/role dibaca ulang, akun nonaktif ditolak.
- `PRESENSI_SSO_SERVICE_SECRET` hanya digunakan antar-backend. Token sesi Presensi ditandatangani HMAC dan berlaku maksimal 12 jam.
- Role multi-peran dipertahankan. Role `piket` diberikan dinamis berdasarkan penugasan Guru Piket aktif yang dikelola SIAKAD.
- PIN lokal tidak dipakai untuk autentikasi. Kolom `pin_hash` dipertahankan karena termasuk kontrak skema yang diminta, tetapi kosong pada proyeksi akun SSO.
- Token QR memakai HMAC dan slot waktu tetap 15 detik; token dari slot masa depan atau token kedaluwarsa ditolak.
- `checkin`, bantuan presensi manual, dan `resolve_request` memakai `LockService.getScriptLock()` serta pemeriksaan kunci duplikat per pengguna/tanggal/tipe/kegiatan.
- Geofencing PKL dihitung di backend dengan Haversine. Foto selfie dan bukti pengajuan disimpan di Drive.
- Akses jurnal divalidasi server: Admin hanya melihat jurnal semua guru; `mapel`, `kurikulum`, `bk`, dan `walikelas` hanya melihat jurnal miliknya sendiri.
- Matriks persetujuan divalidasi pada backend, termasuk batas izin/sakit Wali Kelas dan izin/sakit/dinas luar Kurikulum.
- Aksi penting dicatat di `audit_log`; tidak ada fingerprint, biometrik, pengenalan wajah AI, RFID/NFC, penguncian perangkat, atau login orang tua.

## 7. Pemeriksaan awal

Di Apps Script, jalankan `selfTest()` untuk pemeriksaan helper Haversine, sanitasi, pengajuan, rekap, dan matriks persetujuan. Di komputer pengembangan, jalankan:

```bash
npm run test:spec
npm run build
```

`test:spec` memeriksa kontrak source dan fitur larangan tanpa menghubungi Google. Sebelum produksi, uji dengan akun sekolah non-produksi: login SIAKAD untuk setiap role, penukaran tiket sekali pakai, penolakan tiket kedua/kedaluwarsa, perubahan role dan akun nonaktif, QR Masuk/Pulang, anti-presensi ganda, seluruh matriks pengajuan, jurnal beserta lampiran, PKL Kelas 12, GPS di luar radius, selfie, mode offline, dan tampilan mobile/desktop.

## 8. Catatan deployment

Source code belum berarti aplikasi sudah aktif di Production. Integrasi baru aktif setelah kedua project Apps Script memiliki secret yang sama, SIAKAD Code.gs dideploy ulang, Presensi GAS dideploy, URL Presensi dipasang sebagai `VITE_PRESENSI_URL` pada Vercel SIAKAD, dan `VITE_GAS_URL` dipasang pada project Vercel Presensi.
