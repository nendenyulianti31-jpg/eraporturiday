# e-Rapor SMK Tutwuri Handayani

Frontend React 18 + Vite + Tailwind CSS + React Router untuk backend Google Apps Script dan Google Sheets. Antarmuka, validasi formulir, dan komentar kode menggunakan Bahasa Indonesia.

## Isi aplikasi

- **Admin:** ringkasan kelengkapan nilai, identitas sekolah, tahun ajaran dan semester, pengguna/guru, jurusan, kelas, wali kelas, siswa, impor CSV, mata pelajaran, bobot penilaian, penugasan, template capaian pembelajaran, serta kunci semester.
- **Guru Mata Pelajaran:** daftar penugasan yang dikirim backend, daftar siswa per kelas-mapel, nilai formatif dan sumatif (beberapa nilai dipisahkan koma atau baris baru), simulasi nilai akhir berbobot, deskripsi CP otomatis atau manual, simpan draft, dan finalisasi.
- **Wali Kelas:** daftar kelas yang ditugaskan, kelengkapan nilai, data siswa, ketidakhadiran, ekstrakurikuler, P5, catatan wali kelas, pratinjau rapor, cetak per siswa, dan cetak seluruh kelas.
- **Rapor:** ukuran A4, identitas sekolah dan siswa, nilai akhir per kelompok mapel, deskripsi capaian, P5, ekstrakurikuler, ketidakhadiran, catatan wali kelas, dan tanda tangan wali kelas, orang tua/wali, serta kepala sekolah. Pada rapor hanya nilai berstatus `FINAL` yang ditampilkan.

## Struktur utama

```text
.
├── index.html
├── package.json
├── vite.config.js
├── tailwind.config.js
├── postcss.config.js
├── vercel.json
├── .env.example
├── public/
│   └── _redirects
├── src/
│   ├── main.jsx
│   ├── App.jsx
│   ├── api.js
│   ├── AuthContext.jsx
│   ├── adminConfig.js
│   ├── utils.js
│   ├── index.css
│   ├── print.css
│   ├── components/
│   │   ├── AppShell.jsx
│   │   ├── Modal.jsx
│   │   └── ReportPrint.jsx
│   └── pages/
│       ├── LoginPage.jsx
│       ├── AdminPage.jsx
│       ├── TeacherPage.jsx
│       └── HomeroomPage.jsx
└── docs/
    └── DEPLOYMENT.md
```

## 1. Siapkan backend

1. Pasang backend dari paket `erapor-stage1-updated.zip` pada Google Apps Script.
2. Jalankan `setupApp()` dan `seedDummyData()` pada spreadsheet uji. Seed hanya berisi akun dan siswa dummy.
3. Deploy sebagai Web App Apps Script. Salin URL Web App yang berakhiran `/exec`.
4. Jangan masukkan ID Spreadsheet, token, password akun, atau URL deployment ke source code yang dikomit. URL API konfigurasi frontend disimpan sebagai environment variable `VITE_API_URL`.

Detail sheet, kolom, autentikasi, dan deployment backend tersedia pada dokumentasi Tahap 1.

## 2. Jalankan frontend lokal

Gunakan Node.js 20 atau lebih baru.

```bash
npm install
```

Salin `.env.example` menjadi `.env.local`, lalu isi URL Web App milik sekolah:

```env
VITE_API_URL=https://script.google.com/macros/s/URL_DEPLOYMENT_MILIK_SEKOLAH/exec
```

Jalankan server pengembangan:

```bash
npm run dev
```

Buka `http://localhost:5173`.

## 3. Build dan preview lokal

```bash
npm run build
npm run preview
```

Vite menghasilkan berkas statis pada folder `dist/`. `VITE_API_URL` dibaca pada saat build dan akan masuk ke konfigurasi bundle browser. URL API bukan password, tetapi gunakan URL deployment sekolah yang benar dan jangan pernah memasukkan token atau kredensial ke environment variable frontend.

## 4. Deploy ke Vercel

1. Push isi folder frontend ke repository GitHub yang sudah dapat diakses oleh akun Vercel.
2. Pada Vercel pilih **Add New → Project**, lalu impor repository tersebut.
3. Gunakan Framework Preset `Vite`, Build Command `npm run build`, dan Output Directory `dist`.
4. Pada Project Settings → Environment Variables, tambahkan `VITE_API_URL` untuk Production, Preview, dan Development sesuai endpoint Apps Script yang digunakan.
5. Deploy. File `vercel.json` sudah menyediakan rewrite SPA agar rute React Router dapat dibuka langsung.

Setiap perubahan pada variable `VITE_API_URL` memerlukan redeploy karena Vite menyisipkan nilainya saat proses build.

## 5. Deploy ke Netlify

1. Impor repository pada Netlify.
2. Atur Build Command `npm run build` dan Publish Directory `dist`.
3. Tambahkan environment variable `VITE_API_URL` pada Site configuration → Environment variables.
4. Deploy site. File `public/_redirects` akan disalin Vite ke `dist/_redirects` dan menyediakan fallback SPA untuk React Router.

## 6. Deploy ke GitHub Pages

GitHub Pages dapat dipakai untuk hosting statis. Untuk deployment ini gunakan `HashRouter` supaya rute tidak membutuhkan rewrite server.

1. Atur environment build:

```env
VITE_API_URL=https://script.google.com/macros/s/URL_DEPLOYMENT_MILIK_SEKOLAH/exec
VITE_ROUTER_MODE=hash
VITE_BASE_PATH=/nama-repository/
```

`VITE_BASE_PATH` harus cocok dengan path repository GitHub Pages. Untuk situs organisasi pada root domain, gunakan `/`.

2. Jalankan `npm run build` sehingga folder `dist/` dibuat.
3. Publikasikan isi `dist/` sebagai artifact Pages menggunakan GitHub Actions atau proses deployment Pages yang dipilih pada repository.
4. Buka alamat GitHub Pages. Rute aplikasi memakai pola `/#/login`, `/#/admin`, `/#/teacher`, dan `/#/homeroom`.

Jangan menggunakan `VITE_ROUTER_MODE=hash` untuk build Netlify/Vercel kecuali memang menghendaki rute dengan tanda `#`.

## 7. Pengujian fungsi

1. Masuk menggunakan akun dummy yang dihasilkan `seedDummyData()`. Ganti password awal ketika diminta.
2. Masuk sebagai `GURU_MAPEL`, buka penugasan, pilih siswa, isi nilai formatif dan sumatif, simpan draft, lalu lakukan finalisasi. Pastikan semester dibuka oleh Admin.
3. Masuk sebagai `WALI_KELAS`, pilih kelas dan siswa, simpan ketidakhadiran, ekskul, P5, dan catatan. Buka tab Rapor, periksa data identitas dan kelompok mata pelajaran, lalu gunakan Cetak / Simpan PDF. Uji juga tombol pratinjau satu kelas.
4. Kunci semester melalui akun Admin. Pastikan Guru tidak dapat menyimpan atau memfinalisasi nilai. Pemeriksaan akses tetap dilakukan di Apps Script, meskipun tombol frontend juga dinonaktifkan.

## Kontrak API frontend

Semua request menggunakan `POST` dengan `Content-Type: text/plain;charset=utf-8`, body JSON, serta respons seragam `{ ok, data, error }`.

| Area | Aksi backend |
|---|---|
| Autentikasi | `auth.login`, `auth.me`, `auth.logout`, `auth.changePassword` |
| Admin | `settings.get`, `admin.settings.update`, `admin.users.*`, `admin.crud.*`, `admin.students.importCsv`, `admin.semester.setLock`, `admin.grade.completeness` |
| Guru | `teacher.assignments`, `teacher.grade.list`, `teacher.grade.save`, `teacher.grade.finalize` |
| Wali kelas | `homeroom.classes`, `homeroom.students`, `homeroom.completeness`, `homeroom.attendance.save`, `homeroom.extracurricular.save`, `homeroom.p5.save`, `homeroom.note.save`, `homeroom.report.get` |

## Catatan operasional

- Google Sheets adalah penyimpanan permanen tunggal. Token sesi berada di `CacheService` Apps Script, bukan di sheet.
- Akses role, penugasan guru, dan kepemilikan kelas diverifikasi ulang oleh backend pada setiap permintaan.
- Jika sesi kedaluwarsa atau dihapus oleh CacheService, pengguna perlu login kembali.
- Nilai final bersifat terkunci. Koreksi data final memerlukan prosedur administratif yang aman pada backend; aplikasi frontend tidak menyediakan tombol untuk mengubah nilai final.
- Cetak/PDF menggunakan dialog cetak browser. Pilih ukuran kertas A4 dan aktifkan background graphics bila ingin mempertahankan warna header tabel.
- Aplikasi belum terhubung ke server produksi sekolah sampai `VITE_API_URL` dan deployment Apps Script milik sekolah dikonfigurasi.