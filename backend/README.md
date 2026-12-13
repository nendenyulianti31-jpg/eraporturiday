# e-Rapor SMK Tutwuri Handayani — Tahap 1

Backend Google Apps Script dengan Google Sheets sebagai satu-satunya database permanen.

## Isi tahap

- `Code.gs`: API router, autentikasi PBKDF2 bersalt, sesi CacheService, otorisasi role dan penugasan, CRUD admin, impor siswa batch, penguncian semester, kalkulasi nilai, deskripsi CP, fungsi wali kelas, dan seed data dummy.
- `appsscript.json`: konfigurasi runtime V8, zona waktu, serta Web App.
- `docs/SCHEMA.md`: nama kolom persis, tipe data, primary key, relasi, dan kunci unik bisnis untuk 14 sheet.

## Persiapan Google Sheets dan Apps Script

1. Buat satu Google Spreadsheet kosong khusus e-Rapor. Gunakan spreadsheet tersebut sebagai database aplikasi.
2. Dari spreadsheet, buka **Ekstensi → Apps Script**. Buat atau ganti file `Code.gs` dengan isi file pada paket ini.
3. Buka **Project Settings → Show `appsscript.json` manifest file**. Ganti manifest dengan file `appsscript.json` pada paket ini.
4. Pada **Project Settings → Script Properties**, tambahkan `SPREADSHEET_ID` dengan ID spreadsheet. ID ini hanya disimpan di Script Properties, tidak ditulis ke source code. Jika proyek terikat langsung pada spreadsheet dan properti belum diisi, `setupApp()` akan mengambil ID dari spreadsheet aktif dan menyimpannya otomatis.
5. Simpan project. Pada dropdown fungsi, pilih `setupApp`, lalu klik **Run** dan setujui izin akses Spreadsheet. Fungsi ini membuat 14 sheet dan header-nya. Jika sheet sudah ada dengan header berbeda, setup berhenti dan tidak menimpa data.

## Seed akun dan data dummy

1. Pastikan sheet `Users` masih kosong.
2. Jalankan fungsi `seedDummyData` satu kali dari editor Apps Script.
3. Fungsi membuat 3 akun (admin, guru mapel, wali kelas), jurusan RPL/TKR/TPM, kelas contoh, 5 siswa dummy, mapel contoh, satu penugasan guru, dan template capaian pembelajaran.
4. Password acak ditampilkan dalam dialog spreadsheet saat fungsi dijalankan. Simpan password itu dengan aman. Password tidak ditulis ke sheet; hanya salt dan hash PBKDF2 yang disimpan. Akun seed ditandai `mustChangePassword: true` dan pengguna dapat mengganti password lewat endpoint `auth.changePassword`.
5. Seed tidak dapat dijalankan ulang ketika `Users` sudah memiliki data. Untuk mengulang pengujian, gunakan spreadsheet dummy baru. Jangan menjalankan seed pada data sekolah produksi.

## Membuat Admin pertama melalui seed (disarankan untuk spreadsheet baru)

Jika sheet `Users` masih kosong dan hanya ingin membuat Admin tanpa data dummy siswa/kelas/mapel:

1. Pastikan `Code.gs` sudah menggunakan versi terbaru dari repository.
2. Di editor Apps Script, pilih fungsi `seedAdminOnly`, lalu klik **Run**.
3. Fungsi membuat akun `admin` dengan password acak kuat dan menampilkan password satu kali melalui dialog spreadsheet atau **Execution log**.
4. Simpan password tersebut. Google Sheets hanya menyimpan salt dan hash.
5. Deploy versi Web App terbaru melalui **Deploy → Manage deployments → Edit → New version → Deploy**.
6. Login ke website dengan username `admin` dan password yang ditampilkan saat seed.

Fungsi ini hanya membuat satu akun Admin; tidak menambahkan data siswa, kelas, jurusan, mapel, atau guru dummy. Fungsi hanya berjalan jika sheet `Users` benar-benar kosong. Jangan menjalankan seed ulang pada sheet yang sudah memiliki akun.

## Memulihkan login Admin dengan password pilihan sendiri

Gunakan fungsi `setAdminPasswordFromProperties()` jika belum mengetahui password Admin. Fungsi ini hanya membuat atau memperbarui satu akun pada sheet `Users`, tanpa menambah data dummy lain.

1. Buka **Apps Script → Project Settings → Script Properties**.
2. Tambahkan `ADMIN_RECOVERY_USERNAME` = `admin` (atau username lain pilihan sendiri).
3. Tambahkan `ADMIN_RECOVERY_PASSWORD` = password yang Ibu pilih sendiri, minimal 10 karakter dan maksimal 128 karakter.
4. Simpan, lalu jalankan fungsi `setAdminPasswordFromProperties` dari editor Apps Script.
5. Jika eksekusi berhasil, username dan password pilihan tadi dapat langsung dipakai untuk login. Script Properties password akan dihapus setelah proses berhasil.
6. Deploy versi Web App terbaru melalui **Deploy → Manage deployments → Edit → New version → Deploy**.

Fungsi ini meng-hash password sebelum disimpan. Bila username sudah ada, password akun tersebut diatur ulang dan role-nya menjadi `ADMIN`; akun lain tidak diubah. Bila belum ada, satu akun Admin baru dibuat. Jangan gunakan password yang sama dengan akun lain.

## Seed akun saja (hanya sheet Users)

Jika ingin membuat akun uji tanpa mengisi data dummy siswa/kelas/mapel, gunakan fungsi `seedUsersOnly()` di editor Apps Script.

1. Pastikan sheet `Users` benar-benar kosong. Fungsi menolak berjalan jika sudah ada satu atau lebih akun.
2. Pilih fungsi `seedUsersOnly` pada dropdown editor Apps Script, lalu klik **Run**.
3. Fungsi membuat tiga akun: `admin`, `guru.rpl`, dan `wali.rpl`.
4. Password acak ditampilkan satu kali melalui dialog Spreadsheet atau hasil eksekusi. Catat/simpan password tersebut segera.
5. Hanya sheet `Users` yang menerima baris data akun. Fungsi ini tidak menambahkan data jurusan, kelas, siswa, mapel, atau pengampu.
6. Setiap password langsung dibuat menjadi salt + hash PBKDF2 sebelum disimpan; password asli tidak ditulis ke Google Sheets.

Fungsi menjalankan `setupApp()` terlebih dahulu untuk memastikan struktur/header sheet tersedia. Jika sheet belum ada, setup dapat membuat sheet dan header 14 tabel, tetapi **seed akun hanya mengisi sheet Users**. Untuk spreadsheet yang sudah berisi data sekolah, jangan mengosongkan sheet Users tanpa memastikan dampaknya.

## Membuat Admin pertama tanpa data dummy

Gunakan langkah ini bila sheet `Users` belum memiliki Admin aktif. Cara ini hanya membuat satu akun Admin dan **tidak** menambahkan siswa, kelas, atau data contoh.

1. Buka **Apps Script → Project Settings → Script Properties**.
2. Tambahkan properti berikut:
   - `INITIAL_ADMIN_USERNAME` = username pilihan (contoh: `admin.sekolah`; huruf kecil, angka, titik, garis bawah, atau tanda hubung).
   - `INITIAL_ADMIN_NAME` = nama administrator (opsional).
   - `INITIAL_ADMIN_PASSWORD` = password pilihan, minimal 10 karakter.
3. Simpan Script Properties.
4. Kembali ke editor Apps Script. Pilih fungsi `createInitialAdminFromProperties`, lalu klik **Run** dan setujui izin bila diminta.
5. Pastikan eksekusi berhasil. Fungsi menghapus ketiga Script Properties tersebut setelah akun berhasil dibuat; password tidak dikembalikan, tidak dicatat ke log, dan hanya hash/salt yang disimpan di sheet `Users`.
6. Deploy versi Web App terbaru melalui **Deploy → Manage deployments → Edit → New version → Deploy**.

Fungsi ini menolak membuat akun bila sudah ada Admin aktif atau username sudah dipakai. Akun baru diberi role `ADMIN` dan ditandai wajib mengganti password setelah login pertama. Simpan password yang dipilih dengan aman sebelum menjalankan fungsi.

**Jangan jalankan `seedDummyData()` pada spreadsheet sekolah yang berisi/akan berisi data resmi**, karena fungsi tersebut juga menambahkan akun, siswa, kelas, dan data contoh.

## Login cepat dan aman pada Google Apps Script

Login menggunakan pola challenge-response. Browser menghitung PBKDF2-HMAC-SHA256 melalui Web Crypto sesuai salt dan jumlah iterasi akun (default 120.000); password tidak dikirim ke Apps Script. Browser membuat SCRAM-style proof yang terikat pada nonce acak sekali pakai. GAS hanya menjalankan HMAC dan SHA-256 singkat untuk memverifikasi bukti, lalu menerbitkan sesi melalui CacheService.

Akun baru menyimpan StoredKey, bukan salted-password yang dapat dipakai ulang. Akun lama dengan format PBKDF2 tetap dapat login; setelah login challenge pertama berhasil, backend mengubah verifier-nya menjadi StoredKey tanpa mengganti password pengguna. Kolom `passwordSalt`, `passwordHash`, dan `passwordAlgorithm` tetap digunakan. Lima bukti login salah mengunci akun selama 15 menit. Endpoint `auth.login` lama masih tersedia sementara untuk kompatibilitas frontend terdahulu, tetapi frontend baru menggunakan `auth.challenge` dan `auth.loginProof`.

## Tetap masuk untuk Admin dan pengguna sekolah

Form login menyediakan pilihan **Tetap masuk di perangkat ini**.

- Jika dicentang, token sesi disimpan di `localStorage` agar tetap tersedia setelah tab/browser ditutup dan dibuka kembali pada perangkat yang sama.
- Jika tidak dicentang, token disimpan di `sessionStorage` dan mengikuti sesi browser.
- Apps Script memperpanjang sesi secara bergulir setiap kali token berhasil diautentikasi.
- Batas sesi tetap 6 jam tanpa aktivitas. Jika tidak ada permintaan API selama 6 jam, CacheService menghapus sesi dan pengguna harus login kembali.
- Tombol Keluar menghapus token dari kedua penyimpanan dan membatalkan token di backend.
- Gunakan opsi tetap masuk hanya pada komputer pribadi, jangan pada komputer laboratorium atau perangkat bersama.

Tidak ada password master atau kode universal seperti `adminselaluada`. Admin yang login memakai akun ber-role `ADMIN` dapat melihat, membuat, mengubah, menonaktifkan, dan mereset akun melalui menu Pengguna & Guru. Password akun lain tidak dapat dibaca karena hanya hash dan salt yang disimpan.

## Tukar Akses Admin dengan PIN

Fitur ini memungkinkan Admin berpindah sementara ke akun Guru Mapel atau Wali Kelas. Password guru tidak dibuka atau digunakan.

### Konfigurasi PIN pertama kali

1. Buka **Apps Script → Project Settings → Script Properties**.
2. Tambahkan property `ADMIN_SWITCH_PIN_SETUP` dengan PIN numerik pilihan Admin, panjang 8-12 digit.
3. Simpan property tersebut.
4. Kembali ke editor Apps Script, pilih fungsi `configureAdminSwitchPinFromProperties`, lalu klik **Run**.
5. Fungsi membuat salt dan hash PBKDF2-HMAC-SHA256 khusus PIN dengan 10.000 iterasi, menyimpan hash/salt/iterasi di Script Properties, lalu menghapus nilai plaintext `ADMIN_SWITCH_PIN_SETUP`. Password akun memakai PBKDF2-HMAC-SHA256 default 120.000 iterasi. Proses PBKDF2 saat login dilakukan browser melalui Web Crypto; Apps Script tidak menghitung PBKDF2.
6. Untuk mengganti PIN di kemudian hari, isi property `ADMIN_SWITCH_PIN_SETUP` dengan PIN baru lalu jalankan fungsi yang sama.
7. Deploy versi Web App terbaru melalui **Deploy → Manage deployments → Edit → New version → Deploy**.

Jangan menaruh PIN pada kode frontend, Google Sheets, source code repository, atau membagikannya melalui chat. Batasi akses editor Apps Script hanya untuk pengelola tepercaya.

### Alur dan batas keamanan

- Admin membuka menu **Pengguna → Tukar Akses**, memilih akun aktif Guru Mapel/Wali Kelas, lalu memasukkan PIN.
- Apps Script memverifikasi PIN di server menggunakan PBKDF2-HMAC-SHA256 10.000 iterasi + salt. Password akun memakai PBKDF2 default 120.000 iterasi di browser. Lima percobaan salah mengunci percobaan PIN selama 15 menit untuk Admin tersebut. Log `[SWITCH_PIN_TIMING]` mencatat durasi verifikasi tanpa mencatat PIN.
- Akun tujuan tidak boleh ber-role ADMIN dan tidak boleh masih wajib mengganti password awal.
- Sesi tukar akses berlaku maksimal 1 jam dan hanya mendapat hak sesuai role akun tujuan. Otorisasi penugasan/kelas tetap dijalankan oleh endpoint backend.
- Banner **Kembali ke Admin** mengakhiri sesi tukar akses dan membuat sesi Admin baru.
- Jika sesi tukar akses berakhir atau hilang, frontend mencoba memulihkan token Admin asal yang disimpan lokal.
- Setiap aktivitas selama Tukar Akses ditulis di Log atas ID Admin asal, dengan akun yang sedang digunakan dicatat pada detail log.
- Perubahan password sendiri diblokir selama Tukar Akses. Untuk mengubah password, kembali ke sesi Admin atau login langsung dengan akun pemilik.

Endpoint tambahan:
- `admin.switchAccess.start` — Admin terautentikasi + PIN; membuat sesi sementara untuk akun tujuan.
- `auth.switchAccess.end` — hanya sesi Tukar Akses yang valid; mengembalikan sesi Admin asal.

## Deploy Web App Apps Script

1. Di Apps Script, pilih **Deploy → New deployment**.
2. Pilih jenis **Web app**. Atur **Execute as: Me** dan **Who has access: Anyone** (opsi label dapat berbeda menurut kebijakan akun Google Workspace). Akses anonim diperlukan agar browser frontend dapat memanggil endpoint login; setiap operasi selain login tetap memerlukan token dan pemeriksaan role di server.
3. Deploy, setujui izin, lalu salin URL Web App. Simpan URL tersebut sebagai `VITE_API_URL` di environment frontend pada Tahap 2. Jangan menaruh URL deployment atau ID spreadsheet di source code.

Untuk perubahan kode setelah deploy, buat versi deployment baru melalui **Deploy → Manage deployments → Edit → New version**.

## Kontrak API

Semua permintaan berupa `POST` dengan header `Content-Type: text/plain;charset=utf-8` dan body JSON. Semua respons memiliki bentuk seragam:

```json
{
  "ok": true,
  "data": {},
  "error": null
}
```

Contoh permintaan login:

```javascript
const response = await fetch(import.meta.env.VITE_API_URL, {
  method: 'POST',
  headers: { 'Content-Type': 'text/plain;charset=utf-8' },
  body: JSON.stringify({
    action: 'auth.login',
    data: { username: 'admin', password: 'PASSWORD_DARI_SEED' }
  })
});
const result = await response.json();
if (!result.ok) throw new Error(result.error.message);
const { token, user } = result.data;
```

Untuk endpoint selain login, sertakan token pada tingkat teratas body:

```javascript
{
  "action": "settings.get",
  "token": "TOKEN_HASIL_LOGIN",
  "data": {}
}
```

### Daftar aksi API

| Aksi | Hak akses | Fungsi |
|---|---|---|
| `auth.challenge` | Publik | Meminta salt, iterasi, dan nonce login sekali pakai. |
| `auth.loginProof` | Publik | Memverifikasi SCRAM-style proof dan membuat sesi. |
| `auth.login` | Publik (fallback lama) | Login langsung untuk kompatibilitas frontend terdahulu. |
| `auth.me` | Sesi valid | Membaca profil pengguna aktif. |
| `auth.logout` | Sesi valid | Menghapus token sesi dari cache. |
| `auth.changePassword` | Sesi valid | Mengganti password akun sendiri. |
| `settings.get` | Semua role terautentikasi | Membaca pengaturan sekolah dan semester aktif. |
| `admin.settings.update` | Admin | Mengubah data sekolah, daftar tahun ajaran, tahun ajaran aktif, dan semester aktif. |
| `admin.users.list/create/update/resetPassword` | Admin | Mengelola akun, beberapa role per akun, dan reset password. Password reset dikembalikan satu kali ke pemanggil admin. |
| `admin.crud.list/create/update/delete` | Admin | CRUD untuk `Jurusan`, `Kelas`, `Siswa`, `Mapel`, `Pengampu`, dan `TemplateCP`. Isi `data.entity` dengan nama sheet. |
| `admin.students.importCsv` | Admin | Impor batch hingga 1.000 objek siswa yang telah diparse frontend dari CSV. Isi `data.rows`. |
| `admin.semester.setLock` | Admin | Mengunci atau membuka input nilai per tahun ajaran dan semester. |
| `admin.grade.completeness` | Admin | Memantau jumlah final, draft, dan nilai yang belum diisi per kelas. |
| `teacher.assignments` | Guru mapel | Mengambil penugasan milik guru pada periode yang diminta/aktif. |
| `teacher.grade.list` | Guru mapel dengan penugasan sesuai | Membaca daftar siswa dan nilai untuk kelas-mapel yang ditugaskan. |
| `teacher.grade.save` | Guru mapel dengan penugasan sesuai | Menyimpan draft, menghitung rata-rata dan nilai akhir, serta membuat deskripsi CP otomatis atau manual. |
| `teacher.grade.finalize` | Guru pemilik draft dan penugasan aktif | Memfinalisasi nilai. Nilai final tidak dapat diedit lagi. |
| `homeroom.classes` | Wali kelas | Membaca hanya kelas yang ditetapkan kepada wali. |
| `homeroom.students` | Wali kelas untuk kelasnya | Membaca siswa pada kelas yang ditetapkan. |
| `homeroom.completeness` | Wali kelas | Memantau kelengkapan nilai kelas yang ditetapkan. |
| `homeroom.attendance.save` | Wali kelas untuk siswa di kelasnya | Menyimpan sakit, izin, dan alpa. |
| `homeroom.extracurricular.save` | Wali kelas untuk siswa di kelasnya | Menambah atau mengubah kegiatan ekstrakurikuler. |
| `homeroom.p5.save` | Wali kelas untuk siswa di kelasnya | Menambah atau mengubah data P5. |
| `homeroom.note.save` | Wali kelas untuk siswa di kelasnya | Menyimpan catatan wali kelas. |
| `homeroom.report.get` | Wali kelas untuk siswa di kelasnya | Mengambil data rapor, hanya nilai yang sudah FINAL. |

### Contoh payload nilai

Simpan draft (rata-rata formatif 80 dan sumatif 90; bobot seed 40:60 menghasilkan nilai akhir 86):

```json
{
  "action": "teacher.grade.save",
  "token": "TOKEN_GURU",
  "data": {
    "classId": "ID_KELAS",
    "subjectId": "ID_MAPEL",
    "studentId": "ID_SISWA",
    "academicYear": "2026/2027",
    "semester": "GANJIL",
    "formativeScores": [80],
    "summativeScores": [90],
    "descriptionSource": "AUTO"
  }
}
```

Finalisasi memakai `action: "teacher.grade.finalize"` dan `data: { "gradeId": "ID_NILAI" }`.

## Kontrol keamanan

- Aksi publik adalah `auth.challenge`, `auth.loginProof`, dan `auth.login` (fallback kompatibilitas). Aksi lain melewati autentikasi token terlebih dahulu.
- Server membaca ulang akun aktif dan role dari sheet pada setiap request; role tidak dipercaya dari payload frontend.
- Pemeriksaan role Admin/Guru/Wali serta kepemilikan kelas/penugasan guru dijalankan di Apps Script.
- Password memakai PBKDF2-HMAC-SHA256 dengan salt acak per akun. Kolom password berisi hash, salt, dan metadata algoritma, bukan plaintext.
- Token sesi acak disimpan di `CacheService` menggunakan hash token sebagai kunci. Masa berlaku nominal 6 jam; CacheService dapat menghapus entri lebih awal, sehingga pengguna mungkin perlu login kembali.
- `LockService` melindungi operasi tulis; operasi batch menggunakan `getValues()`/`setValues()` alih-alih membaca atau menulis satu sel dalam loop.
- Data referensi yang jarang berubah di-cache selama 5 menit dan cache dibersihkan setelah perubahan master.
- `Log` menyimpan audit tindakan tanpa menyimpan password atau token.

## Batasan Tahap 1

- Tahap ini menyediakan backend dan kontrak API. Belum ada UI React, flow cetak A4, atau konfigurasi proyek Vercel. Frontend dibuat pada Tahap 2 dan 3.
- CSV diparse di frontend menjadi array objek, lalu dikirim ke endpoint impor batch. Server tidak menerima file CSV mentah.
- Logo sekolah disimpan sebagai URL/teks pada pengaturan; file logo belum diunggah atau diproses oleh backend.
- Data seed seluruhnya fiktif dan harus dipakai di spreadsheet uji, bukan data siswa nyata.

Gunakan langkah ini bila sheet `Users` belum memiliki Admin aktif. Cara ini hanya membuat satu akun Admin dan **tidak** menambahkan siswa, kelas, atau data contoh.

1. Buka **Apps Script → Project Settings → Script Properties**.
2. Tambahkan properti berikut:
   - `INITIAL_ADMIN_USERNAME` = username pilihan (contoh: `admin.sekolah`; huruf kecil, angka, titik, garis bawah, atau tanda hubung).
   - `INITIAL_ADMIN_NAME` = nama administrator (opsional).
   - `INITIAL_ADMIN_PASSWORD` = password pilihan, minimal 10 karakter.
3. Simpan Script Properties.
4. Kembali ke editor Apps Script. Pilih fungsi `createInitialAdminFromProperties`, lalu klik **Run** dan setujui izin bila diminta.
5. Pastikan eksekusi berhasil. Fungsi menghapus ketiga Script Properties tersebut setelah akun berhasil dibuat; password tidak dikembalikan, tidak dicatat ke log, dan hanya hash/salt yang disimpan di sheet `Users`.
6. Deploy versi Web App terbaru melalui **Deploy → Manage deployments → Edit → New version → Deploy**.

Fungsi ini menolak membuat akun bila sudah ada Admin aktif atau username sudah dipakai. Akun baru diberi role `ADMIN` dan ditandai wajib mengganti password setelah login pertama. Simpan password yang dipilih dengan aman sebelum menjalankan fungsi.

**Jangan jalankan `seedDummyData()` pada spreadsheet sekolah yang berisi/akan berisi data resmi**, karena fungsi tersebut juga menambahkan akun, siswa, kelas, dan data contoh.

## Deploy Web App Apps Script

1. Di Apps Script, pilih **Deploy → New deployment**.
2. Pilih jenis **Web app**. Atur **Execute as: Me** dan **Who has access: Anyone** (opsi label dapat berbeda menurut kebijakan akun Google Workspace). Akses anonim diperlukan agar browser frontend dapat memanggil endpoint login; setiap operasi selain login tetap memerlukan token dan pemeriksaan role di server.
3. Deploy, setujui izin, lalu salin URL Web App. Simpan URL tersebut sebagai `VITE_API_URL` di environment frontend pada Tahap 2. Jangan menaruh URL deployment atau ID spreadsheet di source code.

Untuk perubahan kode setelah deploy, buat versi deployment baru melalui **Deploy → Manage deployments → Edit → New version**.

## Kontrak API

Semua permintaan berupa `POST` dengan header `Content-Type: text/plain;charset=utf-8` dan body JSON. Semua respons memiliki bentuk seragam:

```json
{
  "ok": true,
  "data": {},
  "error": null
}
```

Contoh permintaan login:

```javascript
const response = await fetch(import.meta.env.VITE_API_URL, {
  method: 'POST',
  headers: { 'Content-Type': 'text/plain;charset=utf-8' },
  body: JSON.stringify({
    action: 'auth.login',
    data: { username: 'admin', password: 'PASSWORD_DARI_SEED' }
  })
});
const result = await response.json();
if (!result.ok) throw new Error(result.error.message);
const { token, user } = result.data;
```

Untuk endpoint selain login, sertakan token pada tingkat teratas body:

```javascript
{
  "action": "settings.get",
  "token": "TOKEN_HASIL_LOGIN",
  "data": {}
}
```

### Daftar aksi API

| Aksi | Hak akses | Fungsi |
|---|---|---|
| `auth.challenge` | Publik | Meminta salt, iterasi, dan nonce login sekali pakai. |
| `auth.loginProof` | Publik | Memverifikasi client proof dan membuat sesi. |
| `auth.login` | Publik (fallback lama) | Login langsung untuk kompatibilitas frontend lama. |
| `auth.me` | Sesi valid | Membaca profil pengguna aktif. |
| `auth.logout` | Sesi valid | Menghapus token sesi dari cache. |
| `auth.changePassword` | Sesi valid | Mengganti password akun sendiri. |
| `settings.get` | Semua role terautentikasi | Membaca pengaturan sekolah dan semester aktif. |
| `admin.settings.update` | Admin | Mengubah data sekolah, daftar tahun ajaran, tahun ajaran aktif, dan semester aktif. |
| `admin.users.list/create/update/resetPassword` | Admin | Mengelola akun, beberapa role per akun, dan reset password. Password reset dikembalikan satu kali ke pemanggil admin. |
| `admin.crud.list/create/update/delete` | Admin | CRUD untuk `Jurusan`, `Kelas`, `Siswa`, `Mapel`, `Pengampu`, dan `TemplateCP`. Isi `data.entity` dengan nama sheet. |
| `admin.students.importCsv` | Admin | Impor batch hingga 1.000 objek siswa yang telah diparse frontend dari CSV. Isi `data.rows`. |
| `admin.semester.setLock` | Admin | Mengunci atau membuka input nilai per tahun ajaran dan semester. |
| `admin.grade.completeness` | Admin | Memantau jumlah final, draft, dan nilai yang belum diisi per kelas. |
| `teacher.assignments` | Guru mapel | Mengambil penugasan milik guru pada periode yang diminta/aktif. |
| `teacher.grade.list` | Guru mapel dengan penugasan sesuai | Membaca daftar siswa dan nilai untuk kelas-mapel yang ditugaskan. |
| `teacher.grade.save` | Guru mapel dengan penugasan sesuai | Menyimpan draft, menghitung rata-rata dan nilai akhir, serta membuat deskripsi CP otomatis atau manual. |
| `teacher.grade.finalize` | Guru pemilik draft dan penugasan aktif | Memfinalisasi nilai. Nilai final tidak dapat diedit lagi. |
| `homeroom.classes` | Wali kelas | Membaca hanya kelas yang ditetapkan kepada wali. |
| `homeroom.students` | Wali kelas untuk kelasnya | Membaca siswa pada kelas yang ditetapkan. |
| `homeroom.completeness` | Wali kelas | Memantau kelengkapan nilai kelas yang ditetapkan. |
| `homeroom.attendance.save` | Wali kelas untuk siswa di kelasnya | Menyimpan sakit, izin, dan alpa. |
| `homeroom.extracurricular.save` | Wali kelas untuk siswa di kelasnya | Menambah atau mengubah kegiatan ekstrakurikuler. |
| `homeroom.p5.save` | Wali kelas untuk siswa di kelasnya | Menambah atau mengubah data P5. |
| `homeroom.note.save` | Wali kelas untuk siswa di kelasnya | Menyimpan catatan wali kelas. |
| `homeroom.report.get` | Wali kelas untuk siswa di kelasnya | Mengambil data rapor, hanya nilai yang sudah FINAL. |

### Contoh payload nilai

Simpan draft (rata-rata formatif 80 dan sumatif 90; bobot seed 40:60 menghasilkan nilai akhir 86):

```json
{
  "action": "teacher.grade.save",
  "token": "TOKEN_GURU",
  "data": {
    "classId": "ID_KELAS",
    "subjectId": "ID_MAPEL",
    "studentId": "ID_SISWA",
    "academicYear": "2026/2027",
    "semester": "GANJIL",
    "formativeScores": [80],
    "summativeScores": [90],
    "descriptionSource": "AUTO"
  }
}
```

Finalisasi memakai `action: "teacher.grade.finalize"` dan `data: { "gradeId": "ID_NILAI" }`.

## Kontrol keamanan

- Aksi publik adalah `auth.challenge`, `auth.loginProof`, dan `auth.login` (fallback kompatibilitas frontend lama). Aksi lain melewati autentikasi token terlebih dahulu.
- Server membaca ulang akun aktif dan role dari sheet pada setiap request; role tidak dipercaya dari payload frontend.
- Pemeriksaan role Admin/Guru/Wali serta kepemilikan kelas/penugasan guru dijalankan di Apps Script.
- Password memakai PBKDF2-HMAC-SHA256 dengan salt acak per akun. Kolom password berisi hash, salt, dan metadata algoritma, bukan plaintext.
- Token sesi acak disimpan di `CacheService` menggunakan hash token sebagai kunci. Masa berlaku nominal 6 jam; CacheService dapat menghapus entri lebih awal, sehingga pengguna mungkin perlu login kembali.
- `LockService` melindungi operasi tulis; operasi batch menggunakan `getValues()`/`setValues()` alih-alih membaca atau menulis satu sel dalam loop.
- Data referensi yang jarang berubah di-cache selama 5 menit dan cache dibersihkan setelah perubahan master.
- `Log` menyimpan audit tindakan tanpa menyimpan password atau token.

## Batasan Tahap 1

- Tahap ini menyediakan backend dan kontrak API. Belum ada UI React, flow cetak A4, atau konfigurasi proyek Vercel. Frontend dibuat pada Tahap 2 dan 3.
- CSV diparse di frontend menjadi array objek, lalu dikirim ke endpoint impor batch. Server tidak menerima file CSV mentah.
- Logo sekolah disimpan sebagai URL/teks pada pengaturan; file logo belum diunggah atau diproses oleh backend.
- Data seed seluruhnya fiktif dan harus dipakai di spreadsheet uji, bukan data siswa nyata.

Jika ingin membuat akun uji tanpa mengisi data dummy siswa/kelas/mapel, gunakan fungsi `seedUsersOnly()` di editor Apps Script.

1. Pastikan sheet `Users` benar-benar kosong. Fungsi menolak berjalan jika sudah ada satu atau lebih akun.
2. Pilih fungsi `seedUsersOnly` pada dropdown editor Apps Script, lalu klik **Run**.
3. Fungsi membuat tiga akun: `admin`, `guru.rpl`, dan `wali.rpl`.
4. Password acak ditampilkan satu kali melalui dialog Spreadsheet atau hasil eksekusi. Catat/simpan password tersebut segera.
5. Hanya sheet `Users` yang menerima baris data akun. Fungsi ini tidak menambahkan data jurusan, kelas, siswa, mapel, atau pengampu.
6. Setiap password langsung dibuat menjadi salt + hash PBKDF2 sebelum disimpan; password asli tidak ditulis ke Google Sheets.

Fungsi menjalankan `setupApp()` terlebih dahulu untuk memastikan struktur/header sheet tersedia. Jika sheet belum ada, setup dapat membuat sheet dan header 14 tabel, tetapi **seed akun hanya mengisi sheet Users**. Untuk spreadsheet yang sudah berisi data sekolah, jangan mengosongkan sheet Users tanpa memastikan dampaknya.

## Membuat Admin pertama tanpa data dummy

Gunakan langkah ini bila sheet `Users` belum memiliki Admin aktif. Cara ini hanya membuat satu akun Admin dan **tidak** menambahkan siswa, kelas, atau data contoh.

1. Buka **Apps Script → Project Settings → Script Properties**.
2. Tambahkan properti berikut:
   - `INITIAL_ADMIN_USERNAME` = username pilihan (contoh: `admin.sekolah`; huruf kecil, angka, titik, garis bawah, atau tanda hubung).
   - `INITIAL_ADMIN_NAME` = nama administrator (opsional).
   - `INITIAL_ADMIN_PASSWORD` = password pilihan, minimal 10 karakter.
3. Simpan Script Properties.
4. Kembali ke editor Apps Script. Pilih fungsi `createInitialAdminFromProperties`, lalu klik **Run** dan setujui izin bila diminta.
5. Pastikan eksekusi berhasil. Fungsi menghapus ketiga Script Properties tersebut setelah akun berhasil dibuat; password tidak dikembalikan, tidak dicatat ke log, dan hanya hash/salt yang disimpan di sheet `Users`.
6. Deploy versi Web App terbaru melalui **Deploy → Manage deployments → Edit → New version → Deploy**.

Fungsi ini menolak membuat akun bila sudah ada Admin aktif atau username sudah dipakai. Akun baru diberi role `ADMIN` dan ditandai wajib mengganti password setelah login pertama. Simpan password yang dipilih dengan aman sebelum menjalankan fungsi.

**Jangan jalankan `seedDummyData()` pada spreadsheet sekolah yang berisi/akan berisi data resmi**, karena fungsi tersebut juga menambahkan akun, siswa, kelas, dan data contoh.

## Deploy Web App Apps Script

1. Di Apps Script, pilih **Deploy → New deployment**.
2. Pilih jenis **Web app**. Atur **Execute as: Me** dan **Who has access: Anyone** (opsi label dapat berbeda menurut kebijakan akun Google Workspace). Akses anonim diperlukan agar browser frontend dapat memanggil endpoint login; setiap operasi selain login tetap memerlukan token dan pemeriksaan role di server.
3. Deploy, setujui izin, lalu salin URL Web App. Simpan URL tersebut sebagai `VITE_API_URL` di environment frontend pada Tahap 2. Jangan menaruh URL deployment atau ID spreadsheet di source code.

Untuk perubahan kode setelah deploy, buat versi deployment baru melalui **Deploy → Manage deployments → Edit → New version**.

## Kontrak API

Semua permintaan berupa `POST` dengan header `Content-Type: text/plain;charset=utf-8` dan body JSON. Semua respons memiliki bentuk seragam:

```json
{
  "ok": true,
  "data": {},
  "error": null
}
```

Contoh permintaan login:

```javascript
const response = await fetch(import.meta.env.VITE_API_URL, {
  method: 'POST',
  headers: { 'Content-Type': 'text/plain;charset=utf-8' },
  body: JSON.stringify({
    action: 'auth.login',
    data: { username: 'admin', password: 'PASSWORD_DARI_SEED' }
  })
});
const result = await response.json();
if (!result.ok) throw new Error(result.error.message);
const { token, user } = result.data;
```

Untuk endpoint selain login, sertakan token pada tingkat teratas body:

```javascript
{
  "action": "settings.get",
  "token": "TOKEN_HASIL_LOGIN",
  "data": {}
}
```

### Daftar aksi API

| Aksi | Hak akses | Fungsi |
|---|---|---|
| `auth.challenge` | Publik | Meminta salt, iterasi, dan nonce login sekali pakai. |
| `auth.loginProof` | Publik | Memverifikasi client proof dan membuat sesi. |
| `auth.login` | Publik (fallback lama) | Login langsung untuk kompatibilitas frontend lama. |
| `auth.me` | Sesi valid | Membaca profil pengguna aktif. |
| `auth.logout` | Sesi valid | Menghapus token sesi dari cache. |
| `auth.changePassword` | Sesi valid | Mengganti password akun sendiri. |
| `settings.get` | Semua role terautentikasi | Membaca pengaturan sekolah dan semester aktif. |
| `admin.settings.update` | Admin | Mengubah data sekolah, daftar tahun ajaran, tahun ajaran aktif, dan semester aktif. |
| `admin.users.list/create/update/resetPassword` | Admin | Mengelola akun, beberapa role per akun, dan reset password. Password reset dikembalikan satu kali ke pemanggil admin. |
| `admin.crud.list/create/update/delete` | Admin | CRUD untuk `Jurusan`, `Kelas`, `Siswa`, `Mapel`, `Pengampu`, dan `TemplateCP`. Isi `data.entity` dengan nama sheet. |
| `admin.students.importCsv` | Admin | Impor batch hingga 1.000 objek siswa yang telah diparse frontend dari CSV. Isi `data.rows`. |
| `admin.semester.setLock` | Admin | Mengunci atau membuka input nilai per tahun ajaran dan semester. |
| `admin.grade.completeness` | Admin | Memantau jumlah final, draft, dan nilai yang belum diisi per kelas. |
| `teacher.assignments` | Guru mapel | Mengambil penugasan milik guru pada periode yang diminta/aktif. |
| `teacher.grade.list` | Guru mapel dengan penugasan sesuai | Membaca daftar siswa dan nilai untuk kelas-mapel yang ditugaskan. |
| `teacher.grade.save` | Guru mapel dengan penugasan sesuai | Menyimpan draft, menghitung rata-rata dan nilai akhir, serta membuat deskripsi CP otomatis atau manual. |
| `teacher.grade.finalize` | Guru pemilik draft dan penugasan aktif | Memfinalisasi nilai. Nilai final tidak dapat diedit lagi. |
| `homeroom.classes` | Wali kelas | Membaca hanya kelas yang ditetapkan kepada wali. |
| `homeroom.students` | Wali kelas untuk kelasnya | Membaca siswa pada kelas yang ditetapkan. |
| `homeroom.completeness` | Wali kelas | Memantau kelengkapan nilai kelas yang ditetapkan. |
| `homeroom.attendance.save` | Wali kelas untuk siswa di kelasnya | Menyimpan sakit, izin, dan alpa. |
| `homeroom.extracurricular.save` | Wali kelas untuk siswa di kelasnya | Menambah atau mengubah kegiatan ekstrakurikuler. |
| `homeroom.p5.save` | Wali kelas untuk siswa di kelasnya | Menambah atau mengubah data P5. |
| `homeroom.note.save` | Wali kelas untuk siswa di kelasnya | Menyimpan catatan wali kelas. |
| `homeroom.report.get` | Wali kelas untuk siswa di kelasnya | Mengambil data rapor, hanya nilai yang sudah FINAL. |

### Contoh payload nilai

Simpan draft (rata-rata formatif 80 dan sumatif 90; bobot seed 40:60 menghasilkan nilai akhir 86):

```json
{
  "action": "teacher.grade.save",
  "token": "TOKEN_GURU",
  "data": {
    "classId": "ID_KELAS",
    "subjectId": "ID_MAPEL",
    "studentId": "ID_SISWA",
    "academicYear": "2026/2027",
    "semester": "GANJIL",
    "formativeScores": [80],
    "summativeScores": [90],
    "descriptionSource": "AUTO"
  }
}
```

Finalisasi memakai `action: "teacher.grade.finalize"` dan `data: { "gradeId": "ID_NILAI" }`.

## Kontrol keamanan

- Aksi publik adalah `auth.challenge`, `auth.loginProof`, dan `auth.login` (fallback kompatibilitas frontend lama). Aksi lain melewati autentikasi token terlebih dahulu.
- Server membaca ulang akun aktif dan role dari sheet pada setiap request; role tidak dipercaya dari payload frontend.
- Pemeriksaan role Admin/Guru/Wali serta kepemilikan kelas/penugasan guru dijalankan di Apps Script.
- Password memakai PBKDF2-HMAC-SHA256 dengan salt acak per akun. Kolom password berisi hash, salt, dan metadata algoritma, bukan plaintext.
- Token sesi acak disimpan di `CacheService` menggunakan hash token sebagai kunci. Masa berlaku nominal 6 jam; CacheService dapat menghapus entri lebih awal, sehingga pengguna mungkin perlu login kembali.
- `LockService` melindungi operasi tulis; operasi batch menggunakan `getValues()`/`setValues()` alih-alih membaca atau menulis satu sel dalam loop.
- Data referensi yang jarang berubah di-cache selama 5 menit dan cache dibersihkan setelah perubahan master.
- `Log` menyimpan audit tindakan tanpa menyimpan password atau token.

## Batasan Tahap 1

- Tahap ini menyediakan backend dan kontrak API. Belum ada UI React, flow cetak A4, atau konfigurasi proyek Vercel. Frontend dibuat pada Tahap 2 dan 3.
- CSV diparse di frontend menjadi array objek, lalu dikirim ke endpoint impor batch. Server tidak menerima file CSV mentah.
- Logo sekolah disimpan sebagai URL/teks pada pengaturan; file logo belum diunggah atau diproses oleh backend.
- Data seed seluruhnya fiktif dan harus dipakai di spreadsheet uji, bukan data siswa nyata.

Gunakan langkah ini bila sheet `Users` belum memiliki Admin aktif. Cara ini hanya membuat satu akun Admin dan **tidak** menambahkan siswa, kelas, atau data contoh.

1. Buka **Apps Script → Project Settings → Script Properties**.
2. Tambahkan properti berikut:
   - `INITIAL_ADMIN_USERNAME` = username pilihan (contoh: `admin.sekolah`; huruf kecil, angka, titik, garis bawah, atau tanda hubung).
   - `INITIAL_ADMIN_NAME` = nama administrator (opsional).
   - `INITIAL_ADMIN_PASSWORD` = password pilihan, minimal 10 karakter.
3. Simpan Script Properties.
4. Kembali ke editor Apps Script. Pilih fungsi `createInitialAdminFromProperties`, lalu klik **Run** dan setujui izin bila diminta.
5. Pastikan eksekusi berhasil. Fungsi menghapus ketiga Script Properties tersebut setelah akun berhasil dibuat; password tidak dikembalikan, tidak dicatat ke log, dan hanya hash/salt yang disimpan di sheet `Users`.
6. Deploy versi Web App terbaru melalui **Deploy → Manage deployments → Edit → New version → Deploy**.

Fungsi ini menolak membuat akun bila sudah ada Admin aktif atau username sudah dipakai. Akun baru diberi role `ADMIN` dan ditandai wajib mengganti password setelah login pertama. Simpan password yang dipilih dengan aman sebelum menjalankan fungsi.

**Jangan jalankan `seedDummyData()` pada spreadsheet sekolah yang berisi/akan berisi data resmi**, karena fungsi tersebut juga menambahkan akun, siswa, kelas, dan data contoh.

## Deploy Web App Apps Script

1. Di Apps Script, pilih **Deploy → New deployment**.
2. Pilih jenis **Web app**. Atur **Execute as: Me** dan **Who has access: Anyone** (opsi label dapat berbeda menurut kebijakan akun Google Workspace). Akses anonim diperlukan agar browser frontend dapat memanggil endpoint login; setiap operasi selain login tetap memerlukan token dan pemeriksaan role di server.
3. Deploy, setujui izin, lalu salin URL Web App. Simpan URL tersebut sebagai `VITE_API_URL` di environment frontend pada Tahap 2. Jangan menaruh URL deployment atau ID spreadsheet di source code.

Untuk perubahan kode setelah deploy, buat versi deployment baru melalui **Deploy → Manage deployments → Edit → New version**.

## Kontrak API

Semua permintaan berupa `POST` dengan header `Content-Type: text/plain;charset=utf-8` dan body JSON. Semua respons memiliki bentuk seragam:

```json
{
  "ok": true,
  "data": {},
  "error": null
}
```

Contoh permintaan login:

```javascript
const response = await fetch(import.meta.env.VITE_API_URL, {
  method: 'POST',
  headers: { 'Content-Type': 'text/plain;charset=utf-8' },
  body: JSON.stringify({
    action: 'auth.login',
    data: { username: 'admin', password: 'PASSWORD_DARI_SEED' }
  })
});
const result = await response.json();
if (!result.ok) throw new Error(result.error.message);
const { token, user } = result.data;
```

Untuk endpoint selain login, sertakan token pada tingkat teratas body:

```javascript
{
  "action": "settings.get",
  "token": "TOKEN_HASIL_LOGIN",
  "data": {}
}
```

### Daftar aksi API

| Aksi | Hak akses | Fungsi |
|---|---|---|
| `auth.challenge` | Publik | Meminta salt, iterasi, dan nonce login sekali pakai. |
| `auth.loginProof` | Publik | Memverifikasi client proof dan membuat sesi. |
| `auth.login` | Publik (fallback lama) | Login langsung untuk kompatibilitas frontend lama. |
| `auth.me` | Sesi valid | Membaca profil pengguna aktif. |
| `auth.logout` | Sesi valid | Menghapus token sesi dari cache. |
| `auth.changePassword` | Sesi valid | Mengganti password akun sendiri. |
| `settings.get` | Semua role terautentikasi | Membaca pengaturan sekolah dan semester aktif. |
| `admin.settings.update` | Admin | Mengubah data sekolah, daftar tahun ajaran, tahun ajaran aktif, dan semester aktif. |
| `admin.users.list/create/update/resetPassword` | Admin | Mengelola akun, beberapa role per akun, dan reset password. Password reset dikembalikan satu kali ke pemanggil admin. |
| `admin.crud.list/create/update/delete` | Admin | CRUD untuk `Jurusan`, `Kelas`, `Siswa`, `Mapel`, `Pengampu`, dan `TemplateCP`. Isi `data.entity` dengan nama sheet. |
| `admin.students.importCsv` | Admin | Impor batch hingga 1.000 objek siswa yang telah diparse frontend dari CSV. Isi `data.rows`. |
| `admin.semester.setLock` | Admin | Mengunci atau membuka input nilai per tahun ajaran dan semester. |
| `admin.grade.completeness` | Admin | Memantau jumlah final, draft, dan nilai yang belum diisi per kelas. |
| `teacher.assignments` | Guru mapel | Mengambil penugasan milik guru pada periode yang diminta/aktif. |
| `teacher.grade.list` | Guru mapel dengan penugasan sesuai | Membaca daftar siswa dan nilai untuk kelas-mapel yang ditugaskan. |
| `teacher.grade.save` | Guru mapel dengan penugasan sesuai | Menyimpan draft, menghitung rata-rata dan nilai akhir, serta membuat deskripsi CP otomatis atau manual. |
| `teacher.grade.finalize` | Guru pemilik draft dan penugasan aktif | Memfinalisasi nilai. Nilai final tidak dapat diedit lagi. |
| `homeroom.classes` | Wali kelas | Membaca hanya kelas yang ditetapkan kepada wali. |
| `homeroom.students` | Wali kelas untuk kelasnya | Membaca siswa pada kelas yang ditetapkan. |
| `homeroom.completeness` | Wali kelas | Memantau kelengkapan nilai kelas yang ditetapkan. |
| `homeroom.attendance.save` | Wali kelas untuk siswa di kelasnya | Menyimpan sakit, izin, dan alpa. |
| `homeroom.extracurricular.save` | Wali kelas untuk siswa di kelasnya | Menambah atau mengubah kegiatan ekstrakurikuler. |
| `homeroom.p5.save` | Wali kelas untuk siswa di kelasnya | Menambah atau mengubah data P5. |
| `homeroom.note.save` | Wali kelas untuk siswa di kelasnya | Menyimpan catatan wali kelas. |
| `homeroom.report.get` | Wali kelas untuk siswa di kelasnya | Mengambil data rapor, hanya nilai yang sudah FINAL. |

### Contoh payload nilai

Simpan draft (rata-rata formatif 80 dan sumatif 90; bobot seed 40:60 menghasilkan nilai akhir 86):

```json
{
  "action": "teacher.grade.save",
  "token": "TOKEN_GURU",
  "data": {
    "classId": "ID_KELAS",
    "subjectId": "ID_MAPEL",
    "studentId": "ID_SISWA",
    "academicYear": "2026/2027",
    "semester": "GANJIL",
    "formativeScores": [80],
    "summativeScores": [90],
    "descriptionSource": "AUTO"
  }
}
```

Finalisasi memakai `action: "teacher.grade.finalize"` dan `data: { "gradeId": "ID_NILAI" }`.

## Kontrol keamanan

- Aksi publik adalah `auth.challenge`, `auth.loginProof`, dan `auth.login` (fallback kompatibilitas frontend lama). Aksi lain melewati autentikasi token terlebih dahulu.
- Server membaca ulang akun aktif dan role dari sheet pada setiap request; role tidak dipercaya dari payload frontend.
- Pemeriksaan role Admin/Guru/Wali serta kepemilikan kelas/penugasan guru dijalankan di Apps Script.
- Password memakai PBKDF2-HMAC-SHA256 dengan salt acak per akun. Kolom password berisi hash, salt, dan metadata algoritma, bukan plaintext.
- Token sesi acak disimpan di `CacheService` menggunakan hash token sebagai kunci. Masa berlaku nominal 6 jam; CacheService dapat menghapus entri lebih awal, sehingga pengguna mungkin perlu login kembali.
- `LockService` melindungi operasi tulis; operasi batch menggunakan `getValues()`/`setValues()` alih-alih membaca atau menulis satu sel dalam loop.
- Data referensi yang jarang berubah di-cache selama 5 menit dan cache dibersihkan setelah perubahan master.
- `Log` menyimpan audit tindakan tanpa menyimpan password atau token.

## Batasan Tahap 1

- Tahap ini menyediakan backend dan kontrak API. Belum ada UI React, flow cetak A4, atau konfigurasi proyek Vercel. Frontend dibuat pada Tahap 2 dan 3.
- CSV diparse di frontend menjadi array objek, lalu dikirim ke endpoint impor batch. Server tidak menerima file CSV mentah.
- Logo sekolah disimpan sebagai URL/teks pada pengaturan; file logo belum diunggah atau diproses oleh backend.
- Data seed seluruhnya fiktif dan harus dipakai di spreadsheet uji, bukan data siswa nyata.

## Gambar sisi kanan halaman login

Fitur ini menyimpan gambar login sebagai file di Google Drive; sheet `Pengaturan` hanya menyimpan ID dan URL file.

Setelah memperbarui `Code.gs` di project Apps Script:

1. Pilih fungsi `authorizeLoginImageDriveAccess_` pada editor Apps Script, lalu klik **Run**.
2. Selesaikan persetujuan akses Google Drive menggunakan akun pemilik deployment.
3. Buka **Deploy → Manage deployments → Edit**, pilih **New version**, lalu deploy ulang Web App dengan akses yang sama seperti deployment sebelumnya.

Admin dapat mengunggah, mengganti, dan menghapus gambar dari menu **Admin → Sekolah & Periode → Gambar sisi kanan halaman login**. File gambar dibagikan dengan akses **Anyone with the link (Viewer)** agar halaman login publik dapat menampilkannya. Ukuran sumber maksimal 8 MB; gambar dioptimalkan di browser sebelum dikirim ke Apps Script.
