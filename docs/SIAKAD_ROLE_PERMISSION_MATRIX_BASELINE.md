# Matriks Hak Akses SIAKAD — Baseline Backend

Tanggal: 27 Desember 2026  
Branch: `preview/role-access-audit`  
Basis: `backend/Code.gs`, kebijakan `SIAKAD_MODULE_ACCESS` dan implementasi list/save/delete serta endpoint khusus.

## Cara membaca

- **Lihat** = daftar role pada `read`.
- **Tambah** dan **Edit** = baseline role pada `write`; backend saat ini belum menyimpan dua izin terpisah, meskipun fungsi simpan membedakan record baru dan record yang sudah ada.
- **Hapus** = hasil efektif dari pemeriksaan `deleteSIAKADRecord_`, termasuk pengecualian/larangan arsip yang sudah tertulis. `ADMIN` adalah kode role backend Admin/Operator Dapodik.
- **Cetak** = belum ada izin cetak generik pada kebijakan modul. Jangan menganggap izin lihat otomatis berarti boleh mencetak/mengekspor.
- **Persetujuan** = hanya diisi jika alur keputusan khusus ditemukan secara eksplisit; bukan hak yang diwariskan dari `write`.
- Role yang tercantum dipisahkan koma. "Tidak diizinkan" berarti endpoint generik menolak aksi tersebut.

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
| `stafftu.roomBookings` | ADMIN, STAF_TU, KEPALA_TU | ADMIN, STAF_TU, KEPALA_TU | ADMIN, STAF_TU, KEPALA_TU | ADMIN | Belum dipetakan | Tidak ada persetujuan; Kepala TU dan Staf TU mengelola pencatatan/jadwal sesuai kewenangan |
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
| `stafftu.roomBookings` | Peminjaman dicatat dan jadwalnya dikelola oleh TU; Kepala TU mengisi/mengatur tanggal, waktu, dan keterangan kebutuhan. Staf TU juga dapat mencatat serta mengelola data sesuai kewenangan. | Sistem memeriksa bentrok jadwal. Tidak ada tahap persetujuan atau keputusan Disetujui/Ditolak. | Kebijakan pengguna: peminjaman ruangan adalah proses administrasi penjadwalan, bukan approval. Hapus status Menunggu Persetujuan, Disetujui, dan Ditolak dari alur aktif; gunakan status pencatatan/penjadwalan yang tidak menyiratkan persetujuan jika status memang diperlukan. |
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
5. Baru setelah itu ubah backend dan uji role yang berhak maupun yang ditolak. Audit ini belum mengubah `Code.gs`.


### Klarifikasi dari UI dan aturan penyimpanan

Pemeriksaan silang halaman frontend memperjelas dua modul yang sebelumnya masih perlu ditelusuri:

- **PPDB/pendaftar Waka Kesiswaan (`wakasis.applicants`) bukan antrean persetujuan Waka Kesiswaan.** Halaman hanya menyediakan aksi Perbarui dan secara eksplisit menyatakan verifikasi kelengkapan berkas dilakukan TU, sedangkan Waka Kesiswaan memantau tahapan seleksi dan hasil penerimaan. Maka jangan masukkan Waka Kesiswaan sebagai pejabat persetujuan final dari modul ini tanpa kebijakan baru.
- **Peminjaman ruangan (`stafftu.roomBookings`) adalah pencatatan dan pengelolaan jadwal, bukan proses persetujuan.** Implementasi lama masih mengenal status Menunggu Persetujuan / Disetujui / Ditolak melalui penyimpanan generik; status tersebut perlu diselaraskan dengan kebijakan baru agar tidak menimbulkan kesan ada pejabat yang harus menyetujui. Validasi bentrok jadwal tetap wajib dipertahankan.

**Kebijakan peminjaman ruangan sudah ditetapkan pengguna:** tidak ada persetujuan. Kepala TU mengisi/mengatur jadwal, tanggal, waktu, dan keterangan; Staf TU dapat membantu pencatatan serta pengelolaan sesuai kewenangan. Sistem tetap memeriksa bentrok jadwal. Status yang bermakna Menunggu Persetujuan, Disetujui, atau Ditolak tidak boleh dipakai sebagai alur keputusan aktif.

## Matriks sementara Cetak dan Ekspor per role

Matriks berikut mengubah inventaris UI menjadi batas kewenangan awal. Isinya hanya aksi yang sudah terdeteksi pada halaman role; bukan izin universal dan belum menggantikan validasi backend. Kata **terbatas** berarti hanya dataset yang disebutkan, dengan filter/cakupan data yang berlaku.

| Role | Cetak | Ekspor / unduh |
|---|---|---|
| Admin / Operator Dapodik | Tidak ada cetak umum yang teridentifikasi | Admin: template impor siswa. Operator Dapodik: CSV dataset Dapodik yang sedang diotorisasi. |
| Staf TU | Cetak rekap presensi bulanan | CSV siswa/guru, GTK, rekap presensi, buku, tugas Kepala TU, dan dokumen siswa sesuai hak akses masing-masing modul. |
| Kepala TU | Cetak surat dari halaman surat | CSV laporan administrasi yang memang tersedia pada halaman Kepala TU. |
| Bendahara | Slip gaji, dokumen penggajian, kuitansi; hanya record yang boleh diakses dan status dokumennya valid | CSV gaji, verifikasi honor, honor pokja, tunggakan, dan kuitansi. Data keuangan tidak boleh ikut ekspor role lain hanya karena dapat melihat ringkasan. |
| Kepala Sekolah | Tidak ada aksi cetak/ekspor umum yang teridentifikasi pada inventaris halaman | Tidak ada ekspor umum yang teridentifikasi. |
| Waka Kurikulum | Tidak ada cetak umum yang teridentifikasi | CSV jadwal KBM dan pembagian jam mengajar. |
| Waka Kesiswaan | Tidak ada cetak umum yang teridentifikasi | CSV kedisiplinan, ekstrakurikuler, rekomendasi BK yang memang disediakan, dan PPDB/SPMB. Catatan konseling rahasia tidak termasuk. |
| Waka Hubin | Tidak ada cetak umum yang teridentifikasi | CSV MoU/PKS, administrasi PKL, sinkronisasi, usulan mitra, TeFa, penempatan PKL, job fair, BKK/tracer. Terapkan cakupan Program Keahlian jika dataset terkait jurusan. |
| Kaprog | Tidak ada aksi cetak/ekspor umum yang teridentifikasi | Tidak ada ekspor umum yang teridentifikasi pada inventaris ini. Jangan mewarisi ekspor Hubin hanya karena Kaprog dapat melihat sebagian data penempatan/usulan. |
| Guru Mapel | Tidak ada aksi cetak/ekspor umum yang teridentifikasi | Tidak ada ekspor umum yang teridentifikasi. Materi dan penugasan tetap mengikuti kelas/mapel yang diampu. |
| Wali Kelas | Cetak rapor siswa pada kelas binaan, sesuai status semester/kelengkapan yang berlaku | Tidak ada ekspor umum yang teridentifikasi. |
| Guru BK | Tidak ada cetak umum yang teridentifikasi | CSV catatan pembinaan, poin, dan rekomendasi peringatan sesuai cakupan kewenangan. Catatan konseling rahasia tidak ikut ekspor umum. |
| Siswa | Tidak ada aksi cetak/ekspor umum yang teridentifikasi | Tidak ada ekspor umum yang teridentifikasi. |

### Aturan pengaman yang wajib menyertai matriks sementara

1. **Cetak dan ekspor adalah izin berbeda.** Hak mencetak surat tidak otomatis memberi hak ekspor CSV; hak cetak rapor tidak memberi akses ekspor seluruh siswa.
2. **Otorisasi dilakukan sebelum data dikirim ke browser atau popup cetak.** Menyembunyikan tombol tidak cukup. Endpoint baca harus membatasi baris dan kolom yang diterima; fungsi pembuat dokumen harus memeriksa ulang akses record dan statusnya.
3. **Filter yang sedang tampil bukan batas keamanan.** Server harus membatasi dataset berdasarkan role, kepemilikan, kelas binaan, penugasan, dan `jurusanIds` Kaprog. Jangan mengandalkan filter UI atau parameter URL.
4. **Data sensitif dikecualikan secara eksplisit.** Ekspor rekomendasi BK tidak mencakup catatan konseling rahasia. Ekspor Bendahara tidak tersedia untuk role lain. Rapor Wali Kelas hanya untuk kelas binaannya.
5. **Unduh template impor bukan ekspor data.** Template Excel siswa pada Admin dicatat sebagai alat impor; jangan dihitung sebagai hak ekspor master siswa.
6. **Belum ada izin cetak/ekspor generik di `SIAKAD_MODULE_ACCESS`.** Sebelum mengubah backend, setiap handler perlu dikaitkan ke dataset/aksi spesifik dan pengujian akses negatif.

**Status:** matriks Cetak/Ekspor ini bersifat sementara dan berbasis inventaris komponen UI yang tercatat di audit. Aksi yang tidak teridentifikasi ditulis “tidak ada yang teridentifikasi”, bukan berarti telah dibuktikan tidak ada di seluruh aplikasi. Belum ada perubahan backend atau deployment.
