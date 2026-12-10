# e-Rapor SMK Tutwuri Handayani

Aplikasi e-Rapor untuk SMK Tutwuri Handayani, Cimahi. Frontend React 18 + Vite + Tailwind CSS, backend Google Apps Script Web App, dan Google Sheets sebagai satu-satunya database permanen.

## Struktur repository

- `backend/` — Google Apps Script, manifest, skema 14 sheet, dan panduan setup.
- `frontend/` — seluruh source React sebagai file individual, konfigurasi Vite/Tailwind, halaman Admin/Guru/Wali Kelas, dan cetak rapor A4.
- `frontend/docs/DEPLOYMENT.md` — panduan deploy ke Vercel, Netlify, dan GitHub Pages.

## Mulai cepat

### Backend
1. Ikuti `backend/README.md`.
2. Buat Google Spreadsheet khusus e-Rapor.
3. Atur Script Properties Apps Script, jalankan `setupApp()`, lalu `seedDummyData()` hanya pada spreadsheet uji.
4. Deploy Apps Script sebagai Web App.

### Frontend
1. Buka folder `frontend/`.
2. Salin `.env.example` menjadi `.env.local`.
3. Isi `VITE_API_URL` dengan URL Web App Apps Script milik sekolah.
4. Jalankan `npm install` dan `npm run dev`.

Panduan lengkap ada pada README masing-masing folder.

## Keamanan
- Jangan commit ID Spreadsheet, URL deployment privat, password, token sesi, atau file environment.
- Password disimpan sebagai hash bersalt; token sesi ada pada CacheService.
- Otorisasi role, penugasan guru, dan kepemilikan kelas diperiksa pada backend.
- Data seed sepenuhnya dummy. Jangan gunakan seed pada spreadsheet produksi.

## Fitur
- Admin: pengaturan sekolah/periode, data master, akun, penugasan, Template CP, kunci semester, dan monitoring nilai.
- Guru: input nilai formatif/sumatif, deskripsi capaian, draft, dan finalisasi.
- Wali Kelas: absensi, ekskul, P5, catatan, pratinjau, dan cetak rapor A4.

## Catatan
Source code ini belum berarti aplikasi sudah terhubung ke spreadsheet sekolah atau siap digunakan untuk rapor resmi. Lakukan uji penerimaan sekolah dan verifikasi aturan penilaian sebelum produksi.
