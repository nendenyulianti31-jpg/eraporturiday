# Matriks Hak Akses SIAKAD — Baseline Backend

Tanggal: 27 Desember 2026  
Branch: `preview/role-access-actions`  
Basis: `backend/Code.gs`, kebijakan `SIAKAD_MODULE_ACCESS` dan implementasi list/save/delete serta endpoint khusus.

## Cara membaca

- **Lihat** = daftar role pada `read`.
- **Tambah** dan **Edit** = baseline role pada `write` selama `create`/`update` belum ditetapkan khusus. Backend kini mendukung pemeriksaan terpisah: record baru memeriksa `create`, record yang sudah ada memeriksa `update`; bila policy granular belum ada, keduanya otomatis memakai `write` agar hak lama tidak berubah.
- **Hapus** = hasil efektif dari pemeriksaan `deleteSIAKADRecord_`, termasuk pengecualian/larangan arsip yang sudah tertulis. Backend kini mendukung policy `delete` terpisah; bila belum ditetapkan, otomatis memakai `write`. `ADMIN` adalah kode role backend Admin/Operator Dapodik.
- **Cetak** = belum ada izin cetak generik pada kebijakan modul. Jangan menganggap izin lihat otomatis berarti boleh mencetak/mengekspor.
- **Persetujuan** = hanya diisi jika alur keputusan khusus ditemukan secara eksplisit; bukan hak yang diwariskan dari `write`.
- Role yang tercantum dipisahkan koma. "Tidak diizinkan" berarti endpoint generik menolak aksi tersebut.

## Perubahan fondasi izin di branch Preview

- `getSIAKADModulePolicy_` kini mendukung aksi granular `create`, `update`, dan `delete`.
- Penyimpanan generik menentukan izin Tambah/Edit berdasarkan apakah ID record sudah ada di modul.
- Penghapusan memeriksa aksi `delete` sebelum aturan perlindungan arsip dan pengecualian khusus berjalan.
- Seluruh modul tetap memakai daftar `write` yang lama sampai daftar `create` / `update` / `delete` yang disetujui ditetapkan per modul. Dengan demikian perubahan fondasi ini tidak otomatis memperluas atau mempersempit hak role yang sedang aktif.
- Cetak/Ekspor tetap belum memiliki satu otorisasi backend generik. Karena beberapa ekspor dilakukan dari data yang sudah dimuat di browser, kontrol tombol saja tidak cukup; perlu pembatasan data pada endpoint pembacaan dan pemeriksaan dokumen sebelum dicetak.

## Matriks per modul

| Modul | Lihat | Tambah | Edit | Hapus efektif | Cetak | Persetujuan |
|---|---|---|---|---|---|---|
| `stafftu.gtkProfiles` | ADMIN, STAF_TU, KEPALA_TU | ADMIN, STAF_TU | ADMIN, STAF_TU | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `stafftu.mutations` | ADMIN, STAF_TU, KEPALA_TU | ADMIN, STAF_TU | ADMIN, STAF_TU | ADMIN, STAF_TU | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `stafftu.letters` | ADMIN, STAF_TU, KEPALA_TU | ADMIN, STAF_TU, KEPALA_TU | ADMIN, STAF_TU, KEPALA_TU | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `stafftu.applicants` | ADMIN, STAF_TU, KEPALA_TU, WAKA_KESISWAAN | ADMIN, STAF_TU, KEPALA_TU | ADMIN, STAF_TU, KEPALA_TU | ADMIN | Belum dipetakan | ADMIN; KEPALA_TU (keputusan SPMB) |
| `stafftu.documents` | ADMIN, STAF_TU, KEPALA_TU | ADMIN, STAF_TU | ADMIN, STAF_TU | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `stafftu.books` | ADMIN, STAF_TU, KEPALA_TU | ADMIN, STAF_TU | ADMIN, STAF_TU | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `stafftu.attendance` | ADMIN, STAF_TU, KEPALA_TU | ADMIN, STAF_TU | ADMIN, STAF_TU | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `stafftu.assets` | ADMIN, STAF_TU, KEPALA_TU | ADMIN, STAF_TU | ADMIN, STAF_TU | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `stafftu.roomBookings` | ADMIN, STAF_TU, KEPALA_TU | ADMIN, KEPALA_TU | ADMIN, KEPALA_TU | ADMIN | Belum dipetakan | Tidak ada persetujuan; Kepala TU mengatur jadwal, Staf TU hanya melihat/mengekspor |
| `stafftu.tasks` | ADMIN, STAF_TU, KEPALA_TU, KEPALA_SEKOLAH | ADMIN, STAF_TU, KEPALA_TU | ADMIN, STAF_TU, KEPALA_TU | ADMIN | Belum dipetakan | ADMIN; KEPALA_TU (pemeriksaan/keputusan) |
| `kepalatu.workspace` | ADMIN, KEPALA_TU | ADMIN, KEPALA_TU | ADMIN, KEPALA_TU | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `kepalatu.letterBranding` | ADMIN, KEPALA_TU | ADMIN, KEPALA_TU | ADMIN, KEPALA_TU | Tidak diizinkan | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `kepalasekolah.documents` | ADMIN, KEPALA_SEKOLAH | ADMIN, KEPALA_SEKOLAH | ADMIN, KEPALA_SEKOLAH | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `operator.dapodik.history` | ADMIN | ADMIN | ADMIN | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `bendahara.finance` | ADMIN, BENDAHARA, KEPALA_SEKOLAH | ADMIN, BENDAHARA | ADMIN, BENDAHARA | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `bendahara.payroll` | ADMIN, BENDAHARA, KEPALA_SEKOLAH | ADMIN, BENDAHARA | ADMIN, BENDAHARA | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `wakakur.agenda` | ADMIN, WAKA_KURIKULUM, KEPALA_SEKOLAH, BENDAHARA, STAF_TU, KEPALA_TU, WAKA_KESISWAAN, WAKASEK_HUBIN, KAPROG, GURU_MAPEL, WALI_KELAS, GURU_BK, SISWA | ADMIN, WAKA_KURIKULUM | ADMIN, WAKA_KURIKULUM | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `wakakur.attendanceRules` | ADMIN, WAKA_KURIKULUM | ADMIN, WAKA_KURIKULUM | ADMIN, WAKA_KURIKULUM | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `wakasis.discipline` | ADMIN, WAKA_KESISWAAN, KEPALA_SEKOLAH | ADMIN, WAKA_KESISWAAN | ADMIN, WAKA_KESISWAAN | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `wakasis.extracurricular` | ADMIN, WAKA_KESISWAAN | ADMIN, WAKA_KESISWAAN | ADMIN, WAKA_KESISWAAN | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `wakasis.applicants` | ADMIN, WAKA_KESISWAAN, STAF_TU | ADMIN, WAKA_KESISWAAN | ADMIN, WAKA_KESISWAAN | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `hubin.mentorAssignments` | ADMIN, WAKASEK_HUBIN, GURU_MAPEL | ADMIN, WAKASEK_HUBIN | ADMIN, WAKASEK_HUBIN | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `hubin.placements` | ADMIN, WAKASEK_HUBIN, KAPROG, GURU_MAPEL | ADMIN, WAKASEK_HUBIN, KAPROG | ADMIN, WAKASEK_HUBIN, KAPROG | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `hubin.alumni` | ADMIN, WAKASEK_HUBIN | ADMIN, WAKASEK_HUBIN | ADMIN, WAKASEK_HUBIN | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `hubin.partners` | ADMIN, WAKASEK_HUBIN | ADMIN, WAKASEK_HUBIN | ADMIN, WAKASEK_HUBIN | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `hubin.monitorings` | ADMIN, WAKASEK_HUBIN, GURU_MAPEL | ADMIN, WAKASEK_HUBIN, GURU_MAPEL | ADMIN, WAKASEK_HUBIN, GURU_MAPEL | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `hubin.jobs` | ADMIN, WAKASEK_HUBIN | ADMIN, WAKASEK_HUBIN | ADMIN, WAKASEK_HUBIN | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `hubin.jobFairs` | ADMIN, WAKASEK_HUBIN | ADMIN, WAKASEK_HUBIN | ADMIN, WAKASEK_HUBIN | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `hubin.agreements` | ADMIN, WAKASEK_HUBIN | ADMIN, WAKASEK_HUBIN | ADMIN, WAKASEK_HUBIN | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `hubin.pklAdmin` | ADMIN, WAKASEK_HUBIN | ADMIN, WAKASEK_HUBIN | ADMIN, WAKASEK_HUBIN | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `hubin.synchronizations` | ADMIN, WAKASEK_HUBIN | ADMIN, WAKASEK_HUBIN | ADMIN, WAKASEK_HUBIN | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `hubin.proposals` | ADMIN, WAKASEK_HUBIN, KAPROG | ADMIN, WAKASEK_HUBIN, KAPROG | ADMIN, WAKASEK_HUBIN, KAPROG | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `hubin.tefa` | ADMIN, WAKASEK_HUBIN | ADMIN, WAKASEK_HUBIN | ADMIN, WAKASEK_HUBIN | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `hubin.programs` | ADMIN, WAKASEK_HUBIN | ADMIN, WAKASEK_HUBIN | ADMIN, WAKASEK_HUBIN | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `kaprog.workshopAssets` | ADMIN, KAPROG | ADMIN, KAPROG | ADMIN, KAPROG | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `kaprog.procurements` | ADMIN, KAPROG, BENDAHARA, KEPALA_SEKOLAH | ADMIN, KAPROG, BENDAHARA | ADMIN, KAPROG, BENDAHARA | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `kaprog.sops` | ADMIN, KAPROG, KEPALA_SEKOLAH | ADMIN, KAPROG | ADMIN, KAPROG | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `kaprog.maintenance` | ADMIN, KAPROG, KEPALA_SEKOLAH | ADMIN, KAPROG | ADMIN, KAPROG | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `kaprog.orders` | ADMIN, KAPROG, WAKASEK_HUBIN, KEPALA_SEKOLAH | ADMIN, KAPROG | ADMIN, KAPROG | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `bk.guidance` | ADMIN, GURU_BK | ADMIN, GURU_BK | ADMIN, GURU_BK | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `bk.counseling` | ADMIN, GURU_BK | ADMIN, GURU_BK | ADMIN, GURU_BK | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `bk.points` | ADMIN, GURU_BK, WAKA_KESISWAAN | ADMIN, GURU_BK, WAKA_KESISWAAN | ADMIN, GURU_BK, WAKA_KESISWAAN | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `bk.warnings` | ADMIN, GURU_BK, WAKA_KESISWAAN | ADMIN, GURU_BK, WAKA_KESISWAAN | ADMIN, GURU_BK, WAKA_KESISWAAN | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `siswa.pklJournal` | ADMIN, SISWA, WALI_KELAS, WAKASEK_HUBIN | ADMIN, SISWA | ADMIN, SISWA | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `siswa.learningMaterials` | ADMIN, SISWA, GURU_MAPEL | ADMIN, GURU_MAPEL | ADMIN, GURU_MAPEL | ADMIN, GURU_MAPEL | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `siswa.learningSubmissions` | ADMIN, SISWA, GURU_MAPEL | ADMIN, SISWA | ADMIN, SISWA | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `presensi.config` | ADMIN, WAKA_KURIKULUM, KEPALA_SEKOLAH | ADMIN, WAKA_KURIKULUM | ADMIN, WAKA_KURIKULUM | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `presensi.sessions` | ADMIN, WAKA_KURIKULUM, GURU_MAPEL, WALI_KELAS, GURU_BK, KAPROG, WAKASEK_HUBIN, WAKA_KESISWAAN | ADMIN, WAKA_KURIKULUM, GURU_MAPEL, WALI_KELAS, GURU_BK, KAPROG, WAKASEK_HUBIN, WAKA_KESISWAAN | ADMIN, WAKA_KURIKULUM, GURU_MAPEL, WALI_KELAS, GURU_BK, KAPROG, WAKASEK_HUBIN, WAKA_KESISWAAN | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `presensi.piketAssignments` | ADMIN, WAKA_KURIKULUM, GURU_MAPEL, WALI_KELAS, GURU_BK, KAPROG, WAKASEK_HUBIN, WAKA_KESISWAAN | ADMIN, WAKA_KURIKULUM | ADMIN, WAKA_KURIKULUM | ADMIN, WAKA_KURIKULUM | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `presensi.pklSites` | ADMIN, SISWA, WAKA_KURIKULUM, WAKASEK_HUBIN, KAPROG | ADMIN, WAKA_KURIKULUM, WAKASEK_HUBIN | ADMIN, WAKA_KURIKULUM, WAKASEK_HUBIN | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `presensi.requests` | ADMIN, STAF_TU, KEPALA_TU, BENDAHARA, KEPALA_SEKOLAH, WAKA_KURIKULUM, WAKA_KESISWAAN, WAKASEK_HUBIN, KAPROG, GURU_MAPEL, WALI_KELAS, GURU_BK, SISWA | ADMIN, STAF_TU, KEPALA_TU, BENDAHARA, KEPALA_SEKOLAH, WAKA_KURIKULUM, WAKA_KESISWAAN, WAKASEK_HUBIN, KAPROG, GURU_MAPEL, WALI_KELAS, GURU_BK, SISWA | ADMIN, STAF_TU, KEPALA_TU, BENDAHARA, KEPALA_SEKOLAH, WAKA_KURIKULUM, WAKA_KESISWAAN, WAKASEK_HUBIN, KAPROG, GURU_MAPEL, WALI_KELAS, GURU_BK, SISWA | ADMIN | Belum dipetakan | ADMIN; WAKA_KESISWAAN (siswa non-PKL); WAKA_KURIKULUM (pegawai); WAKASEK_HUBIN (verifikasi PKL); WALI_KELAS (siswa kelas binaan) |
| `presensi.audit` | ADMIN, STAF_TU, KEPALA_TU, WAKA_KURIKULUM, WAKA_KESISWAAN, WAKASEK_HUBIN, KEPALA_SEKOLAH | ADMIN, WAKA_KURIKULUM | ADMIN, WAKA_KURIKULUM | Tidak diizinkan | Belum dipetakan | Belum terpetakan di endpoint khusus |
| `presensi.records` | ADMIN, SISWA, WAKA_KURIKULUM, KEPALA_TU, STAF_TU, BENDAHARA, WALI_KELAS, GURU_MAPEL, GURU_BK, KEPALA_SEKOLAH, WAKA_KESISWAAN, WAKASEK_HUBIN, KAPROG | ADMIN, WAKA_KURIKULUM, STAF_TU | ADMIN, WAKA_KURIKULUM, STAF_TU | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |

## Catatan interpretasi dan risiko

1. Daftar role pada Tambah/Edit masih baseline `write`, bukan dua ACL independen. Modul tertentu membatasi perubahan field, pemilik, atau transisi status lebih ketat.
2. Penghapusan pada banyak modul sengaja dibatasi ke Admin demi mempertahankan riwayat. Jangan memperluasnya hanya karena role memiliki hak tulis.
3. Untuk `siswa.learningMaterials`, Guru Mapel hanya dapat menghapus materi miliknya sendiri; cakupan penugasan tetap diperiksa.
4. Untuk `presensi.piketAssignments`, penghapusan mengikuti izin tulis yang tercatat (Admin/Waka Kurikulum). Untuk `presensi.audit`, hapus selalu ditolak.
5. Persetujuan presensi melakukan pemeriksaan konflik kepentingan: akun tidak boleh memutus pengajuannya sendiri. Wali Kelas dibatasi pada siswa kelas binaannya.
6. Hak cetak/export perlu audit komponen frontend dan endpoint yang menghasilkan file. Belum boleh diisi berdasarkan asumsi.
7. Akun multi-role memperoleh gabungan role, tetapi cakupan data dan pemeriksaan pemilik tetap berlaku. Untuk role Kaprog, pembatasan Program Keahlian tetap harus dipertahankan.

## Kesimpulan tahap ini

Matriks ini adalah **baseline efektif yang terbukti dari kode saat ini**, bukan rancangan final perubahan ACL. Sebelum mengubah backend, perlu:
- audit tombol/handler print dan export pada setiap halaman;
- audit seluruh alur persetujuan selain tiga endpoint yang telah teridentifikasi;
- putuskan kebijakan bisnis untuk izin Tambah/Edit yang akan dipisahkan;
- buat test allow/deny untuk 13 role, multi-role, pemilik data, wali kelas, dan cakupan jurusan Kaprog.

Tidak ada perubahan pada `backend/Code.gs` dalam commit dokumen ini. Production dan deployment GAS tidak disentuh.


## Inventaris cetak dan ekspor yang terdeteksi di frontend

Pemeriksaan komponen halaman pada branch kode `production/ui-copy-cleanup` menemukan aksi nyata berikut. Ini adalah inventaris kontrol UI, **bukan bukti bahwa semua hasil sudah dibatasi di server**.

| Halaman / role utama | Aksi terdeteksi | Catatan izin yang perlu diterapkan |
|---|---|---|
| Admin | Unduh template impor siswa Excel; impor Excel/CSV | Template dan impor adalah alat administrasi data, bukan cetak laporan umum. Haknya mengikuti kewenangan master siswa. |
| Staf TU | Ekspor CSV data siswa/guru, GTK, rekap presensi, buku, tugas Kepala TU, dokumen siswa; Cetak Bulanan presensi | Pisahkan ekspor per dataset. Jangan menyamakan ekspor dokumen siswa dengan ekspor rekap presensi. |
| Kepala TU | Ekspor CSV laporan administrasi; cetak surat melalui `window.print()` | Cetak surat harus mengikuti hak pengelolaan surat dan status surat, termasuk kebutuhan tanda tangan Kepala Sekolah. |
| Bendahara | Cetak slip gaji, dokumen penggajian, kuitansi; ekspor CSV gaji, verifikasi honor, honor pokja, tunggakan, kuitansi | Data penggajian dan transaksi keuangan bersifat terbatas; ekspor/cetak hanya role keuangan yang berwenang. Kuitansi mengikuti status transaksi. |
| Waka Kurikulum | Ekspor CSV jadwal KBM dan pembagian jam mengajar | Ekspor jadwal dan beban mengajar mengikuti kewenangan kurikulum. |
| Waka Kesiswaan | Ekspor CSV kedisiplinan, ekstrakurikuler, rekomendasi BK, PPDB/SPMB | Rekomendasi BK perlu batas data dan tujuan penggunaan; tidak otomatis membuka catatan konseling rahasia. |
| Waka Hubin | Ekspor CSV MoU/PKS, administrasi PKL, sinkronisasi, usulan mitra, TeFa, penempatan PKL, job fair, BKK/tracer | Dataset mengikuti kewenangan Hubin dan cakupan Program Keahlian jika relevan. |
| Guru BK | Ekspor CSV catatan pembinaan, poin, rekomendasi peringatan | Catatan konseling rahasia tidak boleh ikut diekspor dari halaman umum; perlu izin eksplisit terpisah jika kelak dibutuhkan. |
| Operator Dapodik | Ekspor CSV data modul Dapodik | Hak ekspor mengikuti dataset yang sedang diotorisasi, bukan hak universal seluruh data. |
| Wali Kelas | Cetak rapor melalui `ReportPrint` dan `window.print()` | Tetap dibatasi pada kelas binaan dan status kelengkapan/semester yang berlaku. |

### Catatan penting hasil inventaris

- Pada halaman yang diperiksa, ekspor umumnya dibuat langsung di browser dari data yang sudah dimuat. Menyembunyikan tombol saja tidak cukup: endpoint pembacaan data harus memastikan pengguna memang boleh menerima seluruh kolom/baris yang akan diekspor.
- Cetak slip gaji dan kuitansi membuat dokumen pada jendela popup. Otorisasi harus memeriksa akses record dan status dokumen sebelum data diberikan ke fungsi cetak.
- Cetak rapor perlu memeriksa cakupan kelas wali kelas, bukan sekadar role `WALI_KELAS`.
- `window.print()` pada Staf TU dan Kepala TU mencetak tampilan halaman saat itu; perlu memastikan CSS cetak tidak ikut mencetak panel navigasi atau data di luar filter aktif.
- Tidak ditemukan satu endpoint/permission `print` universal. Hak cetak harus diturunkan menjadi izin per jenis dokumen/dataset.

## Batas inventaris ini

Pemeriksaan ini mencakup halaman utama Admin, TU, Kepala TU, Bendahara, Kepala Sekolah, Waka Kurikulum, Waka Kesiswaan, Hubin, Guru, BK, Operator Dapodik, dan Wali Kelas. Belum merupakan audit lengkap seluruh komponen bersama, modal, portal siswa, dan endpoint GAS. Karena itu, jangan menyatakan audit cetak/ekspor final sampai semua jalur data dan file generation diuji.


## Audit alur persetujuan tambahan di backend

Pemeriksaan lanjutan pada `backend/Code.gs` branch `production/ui-copy-cleanup` menemukan alur yang lebih rinci daripada daftar endpoint review khusus. Berikut peta implementasi yang benar-benar terlihat di backend:

| Modul / proses | Alur yang ditemukan | Kontrol backend yang sudah ada | Catatan audit |
|---|---|---|---|
| `stafftu.applicants` (SPMB) | Staf TU menyiapkan dan mengajukan; Kepala TU memutuskan Disetujui / Ditolak / Perlu Dilengkapi; Staf TU/ADMIN menjalankan penerimaan final setelah status Disetujui | Perubahan keputusan Kepala TU dibatasi pada field keputusan; alasan wajib untuk Ditolak/Perlu Dilengkapi; perubahan isi pendaftar dibatasi saat menunggu/selesai diputuskan; status Diterima hanya melalui endpoint penerimaan yang membuat master siswa dan arsip dokumen secara bersamaan | Ini adalah dua kewenangan berbeda: keputusan administratif Kepala TU dan eksekusi penerimaan oleh Staf TU/ADMIN. Jangan digabung menjadi satu izin Persetujuan. |
| `stafftu.tasks` | Staf TU mengerjakan tugas dan mengirim Menunggu Pemeriksaan; Kepala TU memberi Revisi atau Selesai | Staf TU hanya dapat mengubah field progres/penyelesaian yang diizinkan dan mengikuti transisi status; Kepala TU hanya dapat mengubah status, tidak dapat mengubah isi atau penugasan; tugas baru dari Kepala TU dimulai sebagai Ditugaskan | Ini adalah alur pemeriksaan pekerjaan, bukan persetujuan umum semua data TU. |
| `presensi.requests` | Pemilik mengajukan; petugas terkait memberi Disetujui / Ditolak / Perlu Dilengkapi | Pemeriksa dibatasi berdasarkan jenis pemohon, tipe pengajuan, kelas wali, dan PKL; pemeriksa tidak boleh memutus pengajuan miliknya sendiri; pengajuan Disetujui/Ditolak tidak dapat diputus ulang | Sudah memiliki endpoint keputusan khusus. Catatan: status Perlu Dilengkapi masih dapat menjadi status antara. |
| `stafftu.roomBookings` | Kepala TU mengisi/mengatur tanggal, waktu, ruangan, penanggung jawab, kegiatan, dan keterangan. Staf TU hanya melihat/mengekspor. | Backend hanya mengizinkan Admin/Kepala TU menyimpan; sistem menetapkan status `Tercatat` dan memeriksa bentrok jadwal. Tidak ada tahap persetujuan. | Kebijakan pengguna: peminjaman ruangan adalah proses administrasi penjadwalan, bukan approval. Kepala TU mengisi tanggal, waktu, ruangan, penanggung jawab, kegiatan, dan keterangan; Staf TU hanya melihat/mengekspor. Backend menetapkan status `Tercatat`, mengabaikan status keputusan lama, dan tetap memblokir bentrok jadwal. |
| `wakasis.applicants` (PPDB/SPMB Kesiswaan) | Modul memiliki data pendaftar dan hak tulis Waka Kesiswaan | Akses modul mengikuti daftar read/write | Belum ditemukan transisi keputusan khusus yang terpisah dari penyimpanan record umum. Jangan menganggap tombol/status sebagai approval aman tanpa pemeriksaan tambahan. |

### Temuan penting: pemisahan keputusan dan perubahan record

- Endpoint `siakad.records.save` masih menjadi jalur simpan generik untuk banyak modul. Beberapa modul menerapkan penguncian field/status khusus di dalam fungsi penyimpanan, tetapi tidak semua modul memiliki endpoint persetujuan terpisah.
- Untuk SPMB Staf TU, keputusan Kepala TU dan proses membuat siswa baru telah dipisahkan. Validasi kelengkapan berkas, kelas X aktif, kecocokan jurusan, NIS unik, arsip dokumen, dan rollback ketika penyimpanan gagal juga terlihat di alur penerimaan.
- Untuk tugas Kepala TU, pemeriksaan status dilakukan melalui transisi yang diizinkan. Kepala TU tidak boleh mengubah isi tugas atau penanggung jawab.
- Untuk peminjaman ruangan dan pendaftar Waka Kesiswaan, label status saja belum cukup membuktikan kontrol persetujuan berbasis peran. Keduanya masuk daftar prioritas audit endpoint dan UI.

## Prioritas sebelum implementasi matriks final

1. Audit semua penggunaan `siakad.records.save` untuk modul dengan status keputusan, terutama `wakasis.applicants`. Untuk `stafftu.roomBookings`, audit difokuskan pada pencatatan jadwal dan validasi bentrok, bukan persetujuan.
2. Audit seluruh endpoint dan UI SPMB agar keputusan Kepala TU tidak tertukar dengan penerimaan final oleh Staf TU.
3. Buat izin Cetak/Ekspor per dataset, termasuk validasi data yang dikirim ke browser.
4. Setelah kebijakan sekolah disepakati, pecah izin Tambah dan Edit jika memang berbeda; jangan mengubah semantik saat ini tanpa daftar role yang disetujui.
5. Baru setelah itu ubah backend dan uji role yang berhak maupun yang ditolak. Perubahan peminjaman ruangan sudah diterapkan pada `backend/Code.gs`, `StaffTUPage.jsx`, dan `KepalaTUPage.jsx` di branch Preview ini. Modul-modul lain dalam matriks belum diubah; hak Tambah/Edit terpisah, Cetak/Ekspor, dan alur persetujuan lain tetap memerlukan pemetaan dan pengujian.


### Klarifikasi dari UI dan aturan penyimpanan

Pemeriksaan silang halaman frontend memperjelas dua modul yang sebelumnya masih perlu ditelusuri:

- **PPDB/pendaftar Waka Kesiswaan (`wakasis.applicants`) bukan antrean persetujuan Waka Kesiswaan.** Halaman hanya menyediakan aksi Perbarui dan secara eksplisit menyatakan verifikasi kelengkapan berkas dilakukan TU, sedangkan Waka Kesiswaan memantau tahapan seleksi dan hasil penerimaan. Maka jangan masukkan Waka Kesiswaan sebagai pejabat persetujuan final dari modul ini tanpa kebijakan baru.
- **Peminjaman ruangan (`stafftu.roomBookings`) adalah pencatatan dan pengelolaan jadwal, bukan proses persetujuan.** Implementasi lama masih mengenal status Menunggu Persetujuan / Disetujui / Ditolak melalui penyimpanan generik; status tersebut perlu diselaraskan dengan kebijakan baru agar tidak menimbulkan kesan ada pejabat yang harus menyetujui. Validasi bentrok jadwal tetap wajib dipertahankan.

**Kebijakan peminjaman ruangan sudah diterapkan pada branch ini:** tidak ada persetujuan. Kepala TU mengisi/mengatur jadwal, tanggal, waktu, dan keterangan; Staf TU hanya dapat melihat dan mengekspor. Backend mengubah status aktif menjadi `Tercatat` dan tetap memeriksa bentrok jadwal.


## Audit lanjutan jalur data cetak/ekspor dan endpoint pembacaan

Pemeriksaan ini menelusuri komponen UI yang membuat file/dokumen dan endpoint GAS yang menyediakan datanya. Temuan berikut bersifat audit kode; belum ada perubahan izin atau perilaku aplikasi.

### Temuan yang sudah dapat dibuktikan

| Area | Jalur data / cetak | Temuan backend | Risiko / tindak lanjut |
|---|---|---|---|
| Data siswa & GTK untuk TU | `api.staffTuStudents` → `stafftu.students.list`; `api.staffTuGtk` → `stafftu.gtk.list` | Kedua endpoint membatasi pemanggil ke ADMIN, STAF_TU, KEPALA_TU. | Staf TU dan Kepala TU sama-sama menerima dataset endpoint penuh; perlu audit fungsi `staffTuListStudents_` / `staffTuListGtk_` untuk memastikan kolom sensitif tidak ikut terkirim tanpa kebutuhan. |
| Data siswa Bendahara | `bendahara.students.list`; `bendahara.gtk.list` | Endpoint membatasi pemanggil ke ADMIN dan BENDAHARA. | Jalur ini terpisah dari modul cetak/ekspor. Pastikan field identitas yang dibutuhkan penggajian saja yang dikirim. |
| Data modul SIAKAD | `siakad.records.list` → `listSIAKADRecords_` | Selalu memeriksa policy `read`; menerapkan filter tambahan untuk Kaprog berdasarkan Program Keahlian, siswa berdasarkan kepemilikan/kelas pada modul tertentu, Guru Mapel berdasarkan penugasan, dan presensi berdasarkan cakupan role. | Ekspor CSV dari browser hanya seaman hasil list endpoint. Periksa tiap modul dan multi-role agar tidak ada cabang scope yang melebar. |
| Bendahara — slip gaji & tanda terima honor | `BendaharaPage.jsx` → `printPayrollDocument(payroll, kind)` membuka popup dan menulis dokumen dari record payroll yang sudah dimuat. | Data payroll berasal dari `bendahara.payroll`; policy read saat ini mencakup ADMIN, BENDAHARA, KEPALA_SEKOLAH, sedangkan write hanya ADMIN/BENDAHARA. Penghapusan non-Admin ditolak untuk menjaga riwayat. | Tombol cetak tidak memiliki pemeriksaan izin tersendiri. Kepala Sekolah dapat membaca record payroll lewat endpoint, meskipun UI cetak ada di halaman Bendahara. Perlu keputusan eksplisit apakah Kepala Sekolah boleh melihat seluruh rincian gaji atau hanya rekap. |
| Bendahara — CSV gaji | `exportCsv('gaji-bulanan-preview.csv', filteredPayrolls)` | File dibuat di browser dari `filteredPayrolls`. | Nama file masih mengandung kata `preview`; bukan berarti data dummy. Perlu pastikan tombol hanya tampil pada role Bendahara/Admin dan dataset tidak ikut terpapar role lain. |
| Bendahara — kuitansi | `printReceipt(receipt)` membangun dokumen popup dari data kuitansi; ekspor CSV juga dibuat di browser. | Kuitansi tersimpan pada `bendahara.finance`, yang policy read-nya juga perlu diperiksa terhadap kebutuhan Kepala Sekolah. | Cetak harus dibatasi pada kuitansi yang benar-benar sudah tercatat/terverifikasi sesuai status transaksi; jangan menganggap semua record otomatis layak dicetak. |
| Wali Kelas — rapor | `HomeroomPrintPage.jsx` memakai `ReportPrint` dan `window.print()`; data rapor diminta melalui `homeroom.report.get`. | Endpoint mewajibkan role WALI_KELAS dan memanggil `getStudentReport_(data, user)`. | Perlu verifikasi implementasi `getStudentReport_` menguji bahwa siswa berada pada kelas binaan sebelum data rapor dikembalikan. Pemeriksaan role saja belum cukup. |
| Guru BK — CSV | `GuruBKPage.jsx` mengekspor catatan pembinaan, poin, dan rekomendasi peringatan dari array browser. | Data dibaca dari modul `bk.guidance`, `bk.points`, `bk.warnings` melalui list generik. | Jangan mencampurkan `bk.counseling` atau isi konseling rahasia ke CSV umum. Saat ini inventaris tombol yang terlihat hanya untuk tiga dataset tersebut; perlu cek payload dan kolom sebelum memberi izin ekspor final. |
| Operator Dapodik — CSV | `OperatorDapodikPage.jsx` mengekspor `filteredRows` dari snapshot yang dimuat. | `operator.dapodik.snapshot` mewajibkan ADMIN. | Pembatasan endpoint sesuai untuk akses operator; tetap perlu audit struktur snapshot dan kolom sebelum memastikan ekspor tidak membawa field yang tidak diperlukan. |

### Gap yang masih terbuka (belum boleh dianggap selesai)

1. Audit isi fungsi `staffTuListStudents_`, `staffTuListGtk_`, `bendaharaListStudents_`, dan `bendaharaListGtk_` sampai level kolom/payload.
2. Verifikasi `getStudentReport_` melakukan validasi kelas binaan, semester/tahun ajaran, dan identitas siswa sebelum data rapor dikembalikan.
3. Telusuri endpoint dan field snapshot Dapodik, serta sumber data dan kolom CSV Guru BK.
4. Tetapkan apakah Kepala Sekolah berhak membaca rincian payroll dan transaksi kuitansi, atau hanya ringkasan. Jangan mengubah daftar role read sebelum keputusan ini diberikan.
5. Telusuri seluruh tombol ekspor pada halaman lain dan komponen bersama; inventaris awal bukan bukti cakupan penuh.
6. Buat pengujian allow/deny untuk endpoint list dan hasil payload per role, termasuk akun multi-role dan scope Kaprog/Wali Kelas/Guru Mapel.

### Status audit

- Jalur utama cetak/ekspor Bendahara, Wali Kelas, Guru BK, Operator Dapodik, serta endpoint list TU/Bendahara sudah ditautkan ke sumber data backend.
- Belum ada permission `print/export` generik yang aman untuk diterapkan hanya dengan menyembunyikan tombol.
- Belum ada perubahan kode aplikasi dalam lanjutan audit ini; hanya dokumen matriks yang diperbarui.
- Belum ada build, test runtime, deploy Preview, perubahan Production, atau redeploy GAS.
