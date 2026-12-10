# Audit Kesenjangan PRD E-Rapor SMK Tutwuri Handayani

Tanggal audit: 10 Desember 2026  
Acuan: PRD E-Rapor SMK Tutwuri Handayani versi 1.0 (draf), Desember 2026.  
Cakupan pemeriksaan: source branch `main` pada repository sekolah.

## Prinsip pengerjaan

Pertahankan aplikasi yang sudah berjalan. Jangan mengganti arsitektur Google Apps Script + Google Sheets, tidak perlu membangun ulang halaman yang sudah ada, dan jangan memigrasikan seluruh frontend hanya untuk mengganti bahasa atau library. Tambahkan kolom, sheet, endpoint, atau komponen baru hanya saat dibutuhkan oleh fitur PRD yang belum tersedia. Perubahan skema harus kompatibel dengan data sekolah yang sudah ada.

## 1. Sudah tersedia di source saat ini

| Area PRD | Implementasi yang ditemukan |
|---|---|
| Arsitektur | Frontend React 18 + Vite + Tailwind; backend Google Apps Script Web App; Google Sheets sebagai database. |
| Login dan sesi | Login username/password, PBKDF2-HMAC-SHA256 dengan salt, token sesi CacheService, perubahan password, dan status akun aktif. |
| Hak akses | Role ADMIN, GURU_MAPEL, WALI_KELAS; pemeriksaan role dan penugasan dilakukan di Apps Script. Satu akun dapat menyimpan beberapa role. |
| Operasi data | LockService untuk proses tulis, baca/tulis sheet secara batch, cache data referensi dan akun, serta log aktivitas. |
| Admin | CRUD pengguna, jurusan, kelas, siswa, mapel, penugasan, template CP; pengaturan sekolah/tahun ajaran/semester; reset password dan status aktif akun. |
| Impor siswa | Unggah CSV hingga 1.000 baris per permintaan, validasi server, pengecekan NIS duplikat, dan penulisan batch. |
| Dashboard admin | Statistik jumlah siswa, kelas, guru, mapel, serta progres nilai final per kelas. |
| Guru | Daftar penugasan, daftar siswa, input nilai per siswa, simpan draft, finalisasi, deskripsi manual atau template otomatis, dan pembatasan kelas/mapel di backend. |
| Wali kelas | Daftar kelas binaan, daftar siswa, ringkasan kelengkapan nilai, input rekap sakit/izin/alpa, ekstrakurikuler, P5, dan catatan wali. |
| Cetak | Pratinjau rapor satu siswa dan persiapan cetak satu kelas; CSS ukuran A4 dan tombol Cetak/Simpan PDF melalui dialog cetak browser. |

## 2. Sudah ada, tetapi belum memenuhi seluruh PRD

| Fitur | Kondisi sekarang | Yang masih kurang |
|---|---|---|
| Dashboard progres | Progres final/draft/kosong per kelas tersedia. | Belum ada daftar guru/mapel yang belum menyelesaikan pengisian. |
| Impor Excel/CSV | CSV dapat diunggah dan dikirim ke backend. | Belum ada tempel langsung dari Excel, pratinjau sebelum simpan, dan laporan kesalahan per baris. Proses backend saat ini menggagalkan seluruh batch pada kesalahan validasi pertama. |
| Input nilai guru | Nilai diisi melalui form satu siswa per satu siswa. | Belum ada grid seperti spreadsheet, navigasi Tab/Enter/panah, tempel satu kolom, simpan lokal otomatis, dan pengiriman satu kelas secara batch. |
| Deskripsi capaian | Ada template berdasarkan rentang nilai dan pilihan edit manual. | Belum menggunakan tujuan pembelajaran yang tercapai dan perlu ditingkatkan. Belum ada sheet/master tujuan pembelajaran. |
| Rekap wali kelas | Jumlah nilai final, draft, dan kosong per kelas tersedia. | Belum ada rekap semua mata pelajaran dengan penanda nilai kosong atau nilai di bawah KKTP untuk tiap siswa. |
| Kokurikuler | Ada tabel P5 dan form tema/dimensi/tingkat capaian. | Belum menjadi modul kokurikuler dengan 8 dimensi profil lulusan sebagaimana PRD. P5 yang ada tidak otomatis menggantikan kebutuhan ini. |
| Penguncian | Admin dapat mengunci atau membuka input nilai pada satu semester. | Belum ada status penguncian rapor per kelas/siswa dengan kewenangan wali kelas mengunci dan admin membuka kembali. |
| PDF/rapor | Browser dapat mencetak pratinjau ke kertas A4 atau menyimpan sebagai PDF; cetak kelas tersedia. | Belum memakai `@react-pdf/renderer`; isi rapor juga belum memuat PKL, kokurikuler sesuai PRD, dan keputusan kenaikan kelas. Format cetak resmi e-Rapor SMK terbaru belum diverifikasi. |
| Tampilan responsif | Ada breakpoint dan layout mobile pada beberapa halaman. | Kriteria penerimaan lebar 360 px belum dibuktikan lewat uji layar menyeluruh. Navigasi HP saat ini memakai drawer, bukan navigasi bawah seperti PRD. |
| Animasi | Ada transisi CSS dasar. | Belum ada Motion, pola animasi 120–250 ms yang konsisten, atau pemeriksaan `prefers-reduced-motion`. |

## 3. Belum tersedia dan perlu dikerjakan

| Prioritas | Kebutuhan PRD yang belum ada |
|---|---|
| P0 | Perhitungan nilai sesuai PRD: rata-rata sumatif lingkup materi 60% + SAS 40%; nilai formatif tetap dicatat sebagai umpan balik dan tidak masuk nilai akhir. |
| P0 | KKTP per mata pelajaran dengan nilai awal 75; nilai kosong tidak dianggap nol; penutupan rapor harus menolak nilai yang belum lengkap. |
| P0 | Form input SAS dan penyimpanan nilainya, disertai perubahan rumus di frontend dan Apps Script. |
| P0 | Simpan draf nilai lokal agar input tidak hilang saat koneksi terputus, lalu kirim batch satu kelas saat guru siap. |
| P1 | Data tujuan pembelajaran untuk mendukung deskripsi kompetensi yang tercapai dan yang perlu ditingkatkan. |
| P1 | Modul PKL: mitra, lokasi, durasi, nilai, dan keterangan. |
| P1 | Modul kokurikuler sesuai 8 dimensi profil lulusan dan tampilan datanya pada rapor. |
| P1 | Keputusan kenaikan kelas pada semester genap dan penyajian keputusan pada rapor. |
| P1 | Penguncian rapor sesuai kewenangan: wali kelas mengunci, admin dapat membuka kembali; sistem memvalidasi kelengkapan sebelum penguncian. |
| P1 | Rekap nilai per mata pelajaran untuk kelas binaan, termasuk tanda nilai kosong dan nilai di bawah KKTP. |
| P2 | Daftar guru/mapel yang belum lengkap di dashboard admin. |
| P2 | Naik kelas massal di akhir tahun ajaran. |
| P2 | Pratinjau impor dan daftar baris gagal sebelum data dimasukkan. |
| P2 | Deteksi perubahan data menggunakan `updatedAt`/versi sebelum menimpa perubahan pengguna lain. |
| P2 | Pencadangan Google Spreadsheet otomatis setiap hari. |
| P3 | Penyesuaian akhir format cetak berdasarkan panduan resmi e-Rapor SMK yang berlaku dan persetujuan sekolah. |
| P3 | Uji penerimaan pada lebar 360 px, uji banyak guru menyimpan bersamaan, dan pengujian semua alur gagal/koneksi putus. |

## 4. Catatan penting tentang rumus nilai

Kode saat ini menghitung nilai akhir dari rata-rata formatif dan rata-rata sumatif dengan bobot `formativeWeight` dan `summativeWeight` pada sheet Mapel. PRD menetapkan rumus yang berbeda: rata-rata sumatif lingkup materi dan SAS, sedangkan formatif hanya umpan balik. Ini harus diperbaiki bersama-sama di Apps Script, form guru, konfigurasi bobot admin, dan penyajian rapor. Nilai FINAL lama tidak boleh diubah diam-diam; perlu aturan migrasi dan penanganan data lama.

## 5. Batas perubahan agar tidak merombak aplikasi

- Pertahankan React + Vite + Tailwind dan backend Google Apps Script.
- Tetap gunakan Google Sheets sebagai satu-satunya database permanen.
- Pertahankan endpoint, halaman, menu, dan data master yang sudah berfungsi.
- Tambahkan modul baru untuk PKL, kokurikuler, keputusan kenaikan, tujuan pembelajaran, dan penguncian rapor tanpa menghapus data Absensi/Ekskul/P5/CatatanWali yang sudah ada.
- Tambahkan migrasi skema yang aman untuk sheet yang sudah berisi data; jangan mengganti header/urutan kolom lama secara manual.
- Tidak melakukan migrasi besar ke TypeScript, TanStack, Zod, Motion, atau `@react-pdf/renderer` sebagai langkah pertama. Pertimbangkan per komponen hanya jika benar-benar diperlukan untuk memenuhi kebutuhan.

## 6. Urutan pengerjaan yang disarankan

1. Koreksi model dan rumus penilaian, tambahkan SAS dan KKTP dengan migrasi aman.
2. Bangun tabel input nilai guru, navigasi keyboard/tempel Excel, draf lokal, dan simpan batch.
3. Lengkapi rekap wali kelas, PKL, kokurikuler, keputusan kenaikan, serta kunci rapor.
4. Lengkapi dashboard guru belum selesai, pratinjau impor, dan naik kelas massal.
5. Tambahkan deteksi konflik edit dan pencadangan harian.
6. Verifikasi format rapor resmi dan lakukan uji penerimaan pada laptop/HP serta beban banyak guru.

Pekerjaan harus dilakukan per tahap dan diuji sebelum melanjutkan ke tahap berikutnya.
