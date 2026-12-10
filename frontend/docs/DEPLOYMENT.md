# Panduan deployment frontend

## Environment yang diperlukan

| Variable | Wajib | Contoh / keterangan |
|---|---|---|
| `VITE_API_URL` | Ya | URL Web App Google Apps Script yang berakhiran `/exec` |
| `VITE_ROUTER_MODE` | Tidak | `browser` (default) untuk Vercel/Netlify; `hash` untuk GitHub Pages |
| `VITE_BASE_PATH` | Tidak | `/` (default) atau `/nama-repository/` untuk project site GitHub Pages |

Jangan menggunakan environment variable frontend untuk password, token sesi, ID spreadsheet rahasia, atau private key. Semua nilai `VITE_*` dapat dibaca browser.

## Build lokal

```bash
npm install
npm run build
npm run preview
```

Folder output: `dist/`.

## Vercel

- Framework: Vite
- Install: `npm install`
- Build: `npm run build`
- Output: `dist`
- Environment: `VITE_API_URL`
- SPA rewrite: sudah diatur pada `vercel.json`.

## Netlify

- Build: `npm run build`
- Publish: `dist`
- Environment: `VITE_API_URL`
- SPA rewrite: sudah diatur pada `public/_redirects`.

## GitHub Pages

- Atur `VITE_ROUTER_MODE=hash` dan `VITE_BASE_PATH` sesuai URL Pages.
- Jalankan build dengan environment tersebut.
- Publikasikan isi `dist/` sebagai Pages artifact menggunakan GitHub Actions atau deployment branch Pages.
- Gunakan URL route dengan pola `/#/login` karena HashRouter menyimpan rute dalam fragment URL.

## Pemeriksaan setelah deploy

1. Buka rute login dan pastikan bundle dimuat tanpa 404.
2. Login dengan akun dummy, lalu periksa nama dan role yang tampil.
3. Uji satu tindakan baca dan satu tindakan tulis sesuai role.
4. Uji cetak rapor dengan ukuran A4.
5. Pastikan URL Apps Script yang ditanam di build mengarah ke deployment yang sesuai. Perubahan environment membutuhkan build/deploy baru.