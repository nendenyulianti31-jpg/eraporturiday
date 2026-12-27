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

## Audit lanjutan: jalur data Cetak/Ekspor dan otorisasi server

Pemeriksaan dilakukan pada backend/Code.gs serta halaman frontend di branch Preview. Temuan berikut membedakan kontrol yang sudah terbukti dari ketidaksesuaian yang perlu diputuskan sebelum perbaikan kode.

### Jalur data yang sudah terverifikasi

| Fitur / halaman | Jalur data / endpoint | Pemeriksaan server yang ditemukan | Catatan |
|---|---|---|---|
| Cetak rapor Wali Kelas | homeroom.report.get → getStudentReport_ → requireHomeroomStudent_ | Wali Kelas wajib memiliki kelas dan siswa yang diminta harus berada pada kelas binaannya | Cakupan record diperiksa ulang di server sebelum data rapor dibentuk. |
| Pratinjau rapor Guru Mapel | teacher.report.preview → getTeacherStudentReport_ → requireTeacherAssignment_ | Memeriksa penugasan guru, siswa aktif, kelas aktif, serta keanggotaan kelas/kelompok mapel pilihan | Pembatasan dilakukan di backend; bukan hanya filter UI. |
| Ekspor/cetak data modul SIAKAD | siakad.records.list → listSIAKADRecords_ | getSIAKADModulePolicy_(..., 'read') memeriksa hak baca; fungsi juga menerapkan scope khusus Kaprog, Guru Mapel, Siswa, presensi, dan penugasan tertentu | CSV pada halaman role dibuat di browser dari data yang sudah dimuat. Keamanan bergantung pada endpoint baca dan filter server tersebut. |
| Ekspor Dapodik | operator.dapodik.snapshot → getOperatorDapodikSnapshot_ | Dispatcher mewajibkan role ADMIN sebelum membuat snapshot | Kode backend saat ini tidak memiliki role ID OPERATOR_DAPODIK terpisah. Halaman Operator Dapodik beroperasi dengan otorisasi ADMIN. |
| Data siswa/GTK Bendahara | bendahara.students.list dan bendahara.gtk.list | Dispatcher hanya mengizinkan ADMIN dan BENDAHARA | Ada ketidaksesuaian dengan matriks bendahara.finance / bendahara.payroll yang juga mencantumkan KEPALA_SEKOLAH sebagai pembaca. Perlu dipastikan apakah Kepala Sekolah memang harus melihat daftar siswa/GTK pada halaman Bendahara, atau hanya ringkasan/rekap keuangan. Jangan longgarkan endpoint sebelum keputusan ini jelas. |
| Ekspor data Staf TU | stafftu.students.list, stafftu.gtk.list, dan daftar modul siakad.records.list | Endpoint siswa/GTK membatasi role ke Admin, Staf TU, dan Kepala TU; daftar record mengikuti kebijakan baca modul | staffTuListStudents_ mengembalikan profil siswa yang cukup lengkap. Ekspor harus tetap berada pada konteks tugas administrasi TU; jangan gunakan endpoint ini sebagai sumber ekspor lintas role. |
| Cetak surat Kepala TU | Data surat dibaca dari modul kepalatu.workspace / stafftu.letters dan dicetak dari halaman | Hak baca modul diperiksa melalui endpoint daftar record; atribut kop surat memakai endpoint unggah khusus dengan role Admin/Kepala TU | Audit lanjutan masih perlu memastikan field sensitif yang dibawa ke halaman surat dan apakah dokumen final punya pemeriksaan status/tanda tangan sebelum dicetak. |
| Slip gaji/kuitansi Bendahara | Data payroll/receipt dimuat di halaman Bendahara; dokumen dicetak melalui popup browser | Akses halaman dan data dasarnya bergantung pada endpoint Bendahara dan record finance/payroll | Fungsi cetak di browser bukan lapisan otorisasi. Validasi status pembayaran dan kelayakan dokumen perlu dipastikan pada sumber record sebelum tombol cetak diaktifkan. |

### Temuan dan risiko yang harus ditindaklanjuti

1. **Pemetaan Operator Dapodik perlu diluruskan.** APP.ROLES hanya memuat ADMIN, bukan OPERATOR_DAPODIK. operator.dapodik.snapshot juga hanya menerima ADMIN. Jika Operator Dapodik memang akun terpisah secara kebijakan sekolah, diperlukan keputusan eksplisit apakah ia menjadi role baru atau tetap akun Admin yang menggunakan halaman Operator. Audit ini tidak mengubah model role.
2. **Hak baca Kepala Sekolah pada modul Bendahara belum konsisten di semua endpoint.** Matriks SIAKAD_MODULE_ACCESS memberi KEPALA_SEKOLAH hak baca bendahara.finance dan bendahara.payroll, tetapi endpoint daftar siswa dan GTK khusus Bendahara menolak role tersebut. Tentukan kebutuhan data minimum Kepala Sekolah sebelum memperbaiki izin; jangan memberinya seluruh daftar pegawai/siswa secara otomatis.
3. **Ekspor CSV umumnya berjalan di browser.** Ini dapat diterima hanya jika data yang dikirim oleh endpoint sudah dibatasi sesuai role, scope, dan kebutuhan kolom. Tombol ekspor, filter tabel, dan array yang sedang tampil bukan kontrol keamanan.
4. **Cetak rapor memiliki pemeriksaan kepemilikan server yang jelas.** Rute Wali Kelas dan Guru Mapel memvalidasi kelas binaan atau penugasan sebelum membentuk payload laporan.
5. **Cetak payroll, kuitansi, dan surat tetap memerlukan audit status per record.** Fungsi window.open, window.print, atau pembuatan dokumen lokal tidak dapat menggantikan pemeriksaan status, pemilik, dan hak akses pada saat data diambil.
6. **Ekspor Guru BK perlu dipisahkan per jenis data.** UI menyediakan ekspor pembinaan, poin, dan rekomendasi peringatan; catatan konseling ditandai rahasia dan tidak boleh masuk ekspor umum. Perlu uji negatif untuk memastikan bk.counseling tidak dapat diminta melalui role lain atau disisipkan ke dataset ekspor.

### Status tahap ini

- Audit kode dilakukan pada branch Preview; belum ada perubahan pada backend/Code.gs.
- Belum ada perubahan perilaku aplikasi, belum ada deployment Vercel/GAS, dan Production tidak disentuh.
- Ketidaksesuaian hak baca Bendahara/Kepala Sekolah dan pemetaan Operator Dapodik dicatat sebagai keputusan kebijakan, bukan diperbaiki dengan asumsi.

## Audit status dokumen: payroll, tanda terima, surat, dan konseling BK

Pemeriksaan lanjutan mencocokkan kondisi tombol frontend dengan jalur penyimpanan dan pembacaan server. Ini adalah audit statis kode pada Preview, bukan uji runtime dengan akun tiap role.

### Temuan terverifikasi

| Dokumen / data | Kondisi UI saat ini | Pemeriksaan backend yang ditemukan | Kesimpulan audit |
|---|---|---|---|
| Slip gaji / honor | Tombol cetak tersedia pada daftar penggajian dan menu Slip Gaji tanpa syarat status pembayaran. | Data berasal dari bendahara.payroll yang dilindungi kebijakan read; tidak ditemukan endpoint cetak khusus atau pemeriksaan status pada saat dokumen dibentuk. | Slip adalah rincian penggajian, bukan bukti pembayaran. Cetak sebelum dibayar mungkin memang dibutuhkan, tetapi label dan isi dokumen harus jelas agar tidak disalahartikan sebagai bukti pembayaran. |
| Tanda terima honor | Tombol UI dinonaktifkan sebelum status Sudah Dibayar. Tombol penandatanganan muncul setelah pembayaran dan sebelum receiptStatus menjadi Sudah Ditandatangani. | printPayrollDocument() menerima objek payroll dari browser dan tidak memvalidasi ulang status. Penyimpanan payroll memakai siakad.records.save generik; tidak ditemukan endpoint tanda tangan khusus untuk receiptStatus. | Kondisi UI sudah memberi batas alur, tetapi bukan batas keamanan server. Status tanda tangan juga merupakan klaim administratif yang saat ini dicatat melalui simpan record biasa. |
| Surat Kepala TU | Tombol Pratinjau & Cetak hanya ditampilkan ketika status surat Terbit. Tombol penerbitan/konfirmasi TTD mengubah status pada UI melalui penyimpanan record. | Data surat yang dibentuk pada halaman berasal dari kepalatu.workspace. Kebijakan read/write membatasi modul ke ADMIN dan KEPALA_TU, tetapi jalur cetak adalah browser dan tidak ditemukan pemeriksaan status Terbit khusus di endpoint pembuat dokumen. | Status Terbit saat ini menjadi pagar UI. Server belum terbukti menegakkan larangan mengambil/mencetak surat Draft atau Menunggu TTD melalui pemanggilan langsung. Perlu pemeriksaan status dan bukti tanda tangan sebelum dokumen resmi diambil/dicetak. |
| Riwayat konseling rahasia BK | Tidak ada tombol ekspor atau cetak pada menu konseling. Menu menampilkan data layanan dan tindak lanjut; kolom privateNote dibuka melalui form edit. | bk.counseling read/write mengizinkan ADMIN dan GURU_BK; akses melalui siakad.records.list/save mengikuti kebijakan modul generik. | Tidak ada ekspor/cetak konseling yang teridentifikasi di UI, tetapi ADMIN juga dapat membaca dan mengubah record. Perlu keputusan apakah ADMIN merupakan akses darurat/superuser yang sah atau kerahasiaan harus dibatasi ketat hanya kepada Guru BK. |

### Batasan penting dan tindakan yang direkomendasikan

1. **Slip gaji tidak sama dengan tanda terima pembayaran.** Jangan melarang seluruh slip sebelum dibayar tanpa keputusan bisnis; lebih tepat pastikan slip selalu menyebut status pembayaran yang benar dan tidak menggunakan frasa yang menyatakan uang telah diterima.
2. **Tanda terima harus divalidasi di server.** Jika sekolah mempertahankan status Sudah Ditandatangani, perubahan status sebaiknya lewat aksi khusus yang memeriksa pembayaran Sudah Dibayar, role Bendahara/Admin yang diizinkan, serta menyimpan waktu dan pelaku. Record tidak boleh mengubah status tanda tangan hanya dengan update payload umum.
3. **Surat resmi harus memiliki pemeriksaan server.** Untuk dokumen yang memerlukan tanda tangan Kepala Sekolah, status Terbit harus mensyaratkan tanda tangan/konfirmasi yang sah. Endpoint pembaca/pembentuk dokumen harus menolak status Draft dan Menunggu TTD. Tombol UI saja tidak cukup.
4. **Rahasia BK harus punya keputusan eksplisit tentang Admin.** Hak Admin pada data rahasia dapat dipertahankan sebagai akses superuser terbatas/audit, atau dicabut dari bk.counseling; jangan menganggap kalimat “khusus Guru BK” sudah benar-benar berarti hanya Guru BK selama policy masih memberi ADMIN hak baca/tulis. Jika akses Admin dipertahankan, sebaiknya ada audit log dan alasan akses.
5. **Uji negatif wajib**: akun tanpa hak tidak dapat membaca record melalui API langsung; role berhak tidak dapat memaksa cetak surat yang belum terbit; record payroll yang belum dibayar tidak dapat menghasilkan tanda terima; dan status tanda tangan tidak dapat diubah tanpa pemeriksaan pembayaran.

### Status implementasi

- Temuan ditambahkan ke dokumen audit pada branch Preview.
- Tidak ada perubahan pada frontend atau backend/Code.gs; tidak ada perubahan pada Production.
- Belum ada deployment Vercel maupun GAS.
- Temuan ini belum menjadi izin baru atau perubahan perilaku sampai aturan sekolah dipastikan dan seluruh jalur API diuji.

## Audit enam jenis izin: hasil pencocokan policy dan endpoint backend

Pemeriksaan ini membaca policy modul, dispatcher API, endpoint generik baca/simpan/hapus, serta endpoint persetujuan khusus pada backend/Code.gs di Preview.

### Temuan inti

| Izin | Implementasi backend yang ditemukan | Penilaian |
|---|---|---|
| Lihat | siakad.records.list memanggil getSIAKADModulePolicy_(moduleKey, user, 'read'), lalu menerapkan scope tambahan untuk Kaprog, Guru Mapel, Siswa, presensi, dan penugasan tertentu. | Sudah memiliki pemeriksaan role dan scope server pada jalur generik yang diperiksa. Tetap perlu uji negatif per modul dan akun multi-role. |
| Tambah | siakad.records.save memeriksa policy write. Di dalam lock, ID record dicari; jika belum ada, record baru dibuat. | Belum ada izin create terpisah dari write. |
| Edit | siakad.records.save memakai policy write yang sama dengan Tambah. Jika ID sudah ada, record diperbarui setelah validasi khusus modul. | Belum ada izin update terpisah dari write. Sejumlah modul memiliki aturan status/field/ownership tambahan; jangan menyamakan seluruh write dengan edit bebas. |
| Hapus | siakad.records.delete juga menggunakan policy write, lalu menerapkan larangan hapus arsip, data keuangan, presensi, BK, dan modul yang harus mempertahankan histori; ada pembatasan scope Kaprog dan kepemilikan siswa/guru. | Tidak ada izin delete umum yang berdiri sendiri; banyak modul secara efektif tidak dapat dihapus oleh role non-Admin. Pengujian harus mencakup aturan per modul. |
| Cetak | Mayoritas cetak dan ekspor dilakukan di browser dari data yang telah dimuat. Tidak ditemukan izin cetak umum terpisah dalam SIAKAD_MODULE_ACCESS. | Cetak belum menjadi kapabilitas backend generik. Setiap dokumen resmi perlu aturan data/status pada endpoint pembacanya; tombol UI bukan otorisasi. |
| Persetujuan | Tidak memakai permission generik. Presensi menggunakan reviewPresensiRequest_; SPMB memakai aturan status khusus di saveSIAKADRecord_ dan acceptStaffTuApplicant_; tugas Kepala TU menggunakan transisi status khusus. | Sudah ada jalur khusus pada beberapa alur, tetapi belum ada satu permission approval generik. Persetujuan harus tetap dibatasi per jenis objek, role, status awal, larangan menyetujui pengajuan sendiri, dan catatan keputusan. |

### Risiko dan batas implementasi

1. **Create/Edit belum dipisah.** Role yang memiliki write pada modul pada prinsipnya bisa melewati pemeriksaan policy generik untuk membuat atau memperbarui. Validasi spesifik di dalam save melindungi beberapa modul, tetapi bukan pengganti pemeriksaan create/update yang konsisten untuk semua modul. Rencana perbaikan perlu menentukan create dan update berdasarkan keberadaan record di dalam lock, bukan dari klaim frontend.
2. **Delete mengikuti write, bukan delete.** Ini membuat policy role/module belum menyatakan hak Hapus secara eksplisit. Larangan hapus yang tersebar pada fungsi delete adalah pengaman tambahan yang penting, namun sulit diaudit sebagai matriks izin mandiri.
3. **Persetujuan tidak boleh lewat CRUD umum.** Presensi sudah memakai endpoint review tersendiri dan memblokir self-approval. SPMB memiliki pembatasan Kepala TU untuk hanya memutus pengajuan yang masuk antrean, larangan memutus pengajuan sendiri, pembatasan field keputusan, dan catatan wajib untuk Ditolak/Perlu Dilengkapi. Proses penerimaan akhir memakai endpoint khusus agar master siswa dan arsip dokumen dibuat bersama.
4. **Akun multi-role memerlukan pengujian gabungan.** getSIAKADModulePolicy_ mengizinkan akses jika salah satu role pada akun cocok dengan policy. Filter lanjutan punya pengecualian khusus agar role SISWA tidak otomatis memperluas akses ke modul milik siswa, tetapi kombinasi role lain tetap perlu diuji satu per satu.
5. **Cetak dan ekspor masih bergantung pada read scope.** Untuk dokumen sensitif, izin baca modul belum tentu cukup sebagai izin cetak. Harus ditentukan apakah dokumen boleh dicetak, status minimum, kolom yang boleh ditampilkan, dan apakah data harus diambil ulang dari server saat cetak.
6. **Persetujuan bukan status generik.** Tidak boleh menambahkan status Menunggu Persetujuan/Disetujui/Ditolak pada modul yang hanya membutuhkan pencatatan atau penjadwalan. Status transisi harus sesuai alur masing-masing modul.

### Urutan perbaikan yang disarankan

- Tahap 1: pisahkan policy create, update, dan delete dari write generik setelah baseline hak setiap role disepakati.
- Tahap 2: pertahankan seluruh validasi ownership, scope, status, dan proteksi histori yang sudah ada; tambahkan pemeriksaan aksi baru tanpa menghapus aturan lama.
- Tahap 3: buat endpoint khusus untuk dokumen resmi dan tindakan persetujuan yang saat ini hanya bergantung pada status UI/CRUD umum.
- Tahap 4: uji role tunggal, multi-role, pemanggilan API langsung, record lintas kelas/program, record milik sendiri, status tidak sah, dan penghapusan data histori.

### Status audit

- Tidak ada perubahan kode aplikasi atau backend/Code.gs dalam tahap ini.
- Hasil pencocokan policy dan endpoint dicatat pada branch Preview.
- Tidak ada perubahan Production dan tidak ada deployment.
- Audit ini statis; belum dapat menyatakan semua skenario runtime telah lulus tanpa pengujian dengan akun dan data uji tiap role.

## Pemetaan rinci Tambah, Edit, dan Hapus efektif per kelompok modul

Audit ini menelusuri urutan eksekusi `saveSIAKADRecord_` dan `deleteSIAKADRecord_`, bukan hanya daftar role pada policy. Policy generik memakai `write` untuk simpan dan hapus; maka tabel Tambah/Edit di atas tetap berarti role yang memiliki write, bukan ACL terpisah.

### Hak Tambah dan Edit saat ini

Untuk seluruh modul dalam tabel matriks, daftar role Tambah dan Edit **sama persis dengan daftar `write`**. Tidak ditemukan field ACL `create`, `update`, atau `delete` terpisah pada `SIAKAD_MODULE_ACCESS`.

Perbedaan operasi baru diketahui setelah record ID dibentuk dan pencarian record dilakukan di dalam `withWriteLock_`:
- ID yang belum ditemukan menghasilkan operasi CREATE/append.
- ID yang sudah ditemukan menghasilkan operasi UPDATE/writeRecord.
- Keduanya sudah dicatat berbeda pada audit log, tetapi pemeriksaan izin sebelumnya sama-sama `write`.

Dengan demikian, role yang tercantum di kolom Tambah dan Edit pada matriks modul saat ini berhak mencoba kedua operasi tersebut, kecuali ada validasi khusus modul di dalam fungsi simpan. Validasi khusus itu membatasi isi/identitas/status, bukan menggantikan ACL create/update universal.

### Hapus efektif: pengelompokan hasil pemeriksaan

| Kategori | Modul | Hapus efektif saat ini |
|---|---|---|
| Hanya Admin | `stafftu.gtkProfiles`, `stafftu.applicants`, `stafftu.documents`, `stafftu.attendance`, `stafftu.assets`, `stafftu.roomBookings`, `stafftu.books`, `stafftu.letters`, `stafftu.tasks` | ADMIN |
| Hanya Admin | `bendahara.finance`, `bendahara.payroll`, `kepalatu.workspace`, `kepalasekolah.documents`, `wakakur.agenda`, `wakakur.attendanceRules`, `wakasis.discipline`, `wakasis.extracurricular`, `wakasis.applicants` | ADMIN |
| Hanya Admin | Semua modul `hubin.*`, semua modul `kaprog.*`, semua modul `bk.*` | ADMIN |
| Hanya Admin | `presensi.records`, `presensi.sessions`, `presensi.config`, `presensi.pklSites`, `presensi.requests` | ADMIN |
| Tidak dapat dihapus | `presensi.audit` | Semua role ditolak, termasuk ADMIN |
| Admin atau role yang memiliki write | `stafftu.mutations` | ADMIN, STAF_TU |
| Admin atau role yang memiliki write, dengan batas kepemilikan | `siswa.learningMaterials` | ADMIN; GURU_MAPEL hanya untuk materi miliknya sendiri |
| Mengikuti policy write | Modul lain yang tidak masuk daftar proteksi histori di atas | Perlu pemeriksaan per modul dan scope record; tidak otomatis berarti bebas hapus |

Catatan: kelompok "mengikuti policy write" harus dibaca bersama pengecekan scope Program Keahlian Kaprog dan pengecualian modul khusus. Daftar ini bukan izin baru; ini rangkuman perilaku fungsi hapus yang saat ini terpasang.

### Temuan urutan validasi yang perlu diperhatikan

1. `deleteSIAKADRecord_` memeriksa policy `write`, lalu menjalankan larangan permanen berdasarkan modul sebelum mengambil record di dalam lock.
2. `presensi.requests`, `siswa.pklJournal`, dan `siswa.learningSubmissions` masuk `preserveHistoryModules`. Karena itu, role non-Admin ditolak sebelum kode yang tampak mengizinkan pemilik menghapus pengajuan/catatan sendiri dijalankan. Efektifnya: hanya ADMIN yang dapat menghapus record tersebut melalui endpoint generik.
3. `siswa.learningMaterials` tidak masuk daftar proteksi permanen. Guru Mapel dapat menghapus hanya jika record dimiliki akun guru tersebut; scope penugasan dan Program Keahlian tetap harus dipertahankan.
4. `hubin.monitorings` secara eksplisit menolak Guru Mapel menghapus riwayat monitoring, walaupun role Guru Mapel memiliki write untuk memperbarui monitoring.
5. `presensi.audit` ditolak sebelum pencarian record, sehingga tidak dapat dihapus melalui endpoint ini oleh role mana pun.
6. `presensi.records` dan `presensi.sessions` hanya dapat dihapus Admin. Petugas harus menggunakan alur koreksi atau penutupan sesi agar riwayat tetap tersimpan.
7. Penghapusan modul `kaprog.*`, `hubin.placements`, dan `hubin.proposals` memeriksa `jurusanIds` Kaprog bila tidak ada role lain yang secara eksplisit memberikan akses lebih luas.

### Validasi tambahan saat simpan

- `presensi.requests`: pemilik hanya boleh membuat/memperbarui pengajuan miliknya; status keputusan dan metadata pemeriksa tidak dapat diubah oleh pemilik. Keputusan dilakukan melalui endpoint review khusus.
- `stafftu.tasks`: Staf TU tidak dapat membuat tugas baru; hanya memperbarui progres dan catatan pada tugas yang telah diberikan. Kepala TU dapat membuat tugas berstatus Ditugaskan dan saat memeriksa hanya dapat mengubah status, bukan isi atau penanggung jawab.
- `stafftu.applicants`: status Diterima tidak dapat ditetapkan melalui CRUD generik; harus melalui endpoint penerimaan final.
- `siswa.learningMaterials`: Guru Mapel hanya dapat mengelola materi/tugas pada penugasan dan kelasnya sendiri.
- `siswa.learningSubmissions`: Siswa hanya dapat mengirim untuk tugas yang dipublikasikan dan ditujukan ke kelasnya; identitas siswa ditentukan server.
- `siswa.pklJournal`: identitas siswa ditentukan dari akun terautentikasi untuk role Siswa.
- Modul `kaprog.*` dan modul Hubin tertentu memeriksa Program Keahlian dari data akun Kaprog.

### Rekomendasi kebijakan sebelum perubahan ACL

Jangan mengubah hak hapus pemilik pada `presensi.requests`, `siswa.pklJournal`, atau `siswa.learningSubmissions` hanya dengan memindahkan pemeriksaan kode. Perlu keputusan apakah sekolah memang menghendaki histori tersebut tidak dapat dihapus oleh pengguna, atau menghendaki mekanisme pembatalan/arsip oleh pemilik. Default aman saat ini adalah mempertahankan proteksi histori.

Pemisahan create/update/delete nantinya harus:
- menentukan keberadaan record di dalam lock;
- memeriksa ACL aksi yang sesuai pada server;
- mempertahankan validasi field, owner, scope jurusan/kelas/penugasan, status, dan proteksi histori;
- menjaga log CREATE/UPDATE/DELETE;
- menyediakan uji allow/deny langsung terhadap endpoint untuk seluruh 13 role dan akun multi-role.

### Status pemetaan

Temuan ini merupakan audit statis backend Preview. Belum ada perubahan `Code.gs`, belum ada perubahan UI, dan belum dilakukan deployment. Hasil ini belum menggantikan pengujian runtime dengan akun tiap role.

## Audit mendalam hak Persetujuan dan transisi status

Audit statis dispatcher API dan fungsi backend di Preview menemukan alur berikut.

### 1. Pengajuan presensi

Endpoint `presensi.request.review` hanya dapat dipanggil melalui dispatcher oleh ADMIN, WAKA_KURIKULUM, WAKA_KESISWAAN, WAKASEK_HUBIN, atau WALI_KELAS. Fungsi review memeriksa lagi jenis pengajuan dan cakupan:
- WAKA_KESISWAAN: pengajuan Siswa non-PKL.
- WAKA_KURIKULUM: pengajuan Pegawai.
- WAKASEK_HUBIN: pengajuan Verifikasi PKL.
- WALI_KELAS: pengajuan Siswa di kelas yang menjadi tanggung jawabnya.
- ADMIN: bypass cakupan jenis/kelas tersebut.

Non-Admin tidak boleh memverifikasi pengajuan miliknya sendiri; pemeriksaan memakai username, pencipta record, dan identitas person. Status Disetujui/Ditolak tidak dapat diputuskan ulang. Status Perlu Dilengkapi masih dapat diproses kembali. Setiap keputusan mencatat pemeriksa/waktu dan menulis audit presensi.

**Catatan risiko:** Admin dikecualikan dari larangan self-approval. Ini adalah pengecualian superuser yang ada di kode; perlu diputuskan apakah memang dikehendaki atau larangan menyetujui pengajuan sendiri harus berlaku mutlak termasuk Admin. Pengujian runtime tetap diperlukan untuk kombinasi multi-role.

### 2. Penerimaan SPMB

- `stafftu.applicants` dapat dibaca Admin, Staf TU, Kepala TU, dan Waka Kesiswaan; write policy generik untuk Admin, Staf TU, dan Kepala TU.
- Staf TU menyiapkan data dan mengirim status ke antrean Kepala TU. Saat status Menunggu Persetujuan Kepala TU, Staf TU tidak dapat mengubah data pendaftar.
- Kepala TU dapat memutus pengajuan akun lain yang berada pada status Menunggu Persetujuan Kepala TU atau Siap Diajukan. Kepala TU tidak boleh memutus pengajuan yang dibuat oleh akun sendiri, termasuk akun multi-role Staf TU + Kepala TU.
- Keputusan Kepala TU terbatas pada status, catatan keputusan, waktu, dan nama pemutus. Identitas/berkas pendaftar tidak boleh ikut diubah. Catatan wajib untuk Ditolak dan Perlu Dilengkapi.
- Status Diterima dilarang melalui CRUD generik.
- Endpoint `stafftu.applicants.accept` dibatasi dispatcher untuk Admin dan Staf TU. Endpoint hanya melanjutkan jika status pendaftar sudah Disetujui, dokumen lengkap, kelas aktif tingkat X, dan jurusan kelas cocok. Proses membuat master Siswa, arsip dokumen, dan memperbarui pendaftar sebagai satu rangkaian dengan rollback bila terjadi kegagalan.

**Catatan kebijakan:** pembuat keputusan adalah Kepala TU; eksekusi penerimaan final adalah Admin/Staf TU. Pisahkan dua tindakan ini pada matriks Persetujuan dan Tambah master siswa, jangan memberi Staf TU hak menyetujui keputusan SPMB.

### 3. Tugas Kepala TU

- Staf TU tidak dapat membuat tugas baru. Hanya dapat memperbarui tugas yang sudah ditugaskan, mengubah progres/catatan pada field yang diizinkan, dan mengikuti transisi Ditugaskan → Berjalan → Menunggu Pemeriksaan; dari Revisi dapat dikirim kembali ke Menunggu Pemeriksaan.
- Kepala TU dapat membuat tugas baru dengan status awal Ditugaskan.
- Kepala TU tidak dapat mengubah isi/penanggung jawab tugas ketika memeriksa tugas yang sudah ada. Dari Menunggu Pemeriksaan hanya dapat memilih Revisi atau Selesai; dari Ditugaskan/Berjalan/Revisi dapat membatalkan.
- Endpoint generik simpan menerapkan pembatasan field dan transisi ini di backend. Ini merupakan pemeriksaan status khusus, bukan permission approval generik.

### 4. Modul lain dan batas audit

Pada pemeriksaan dispatcher dan fungsi generik yang ditelusuri, belum ditemukan satu endpoint persetujuan generik untuk seluruh modul. Modul seperti agenda, peminjaman ruangan, dan pencatatan administrasi tidak boleh dianggap memerlukan persetujuan hanya karena memiliki status. Alur persetujuan harus dibuktikan per modul dan tidak boleh menambah status Menunggu Persetujuan/Disetujui/Ditolak jika kebutuhan prosesnya hanya pencatatan atau penjadwalan.

### Matriks ringkas Persetujuan efektif yang teridentifikasi

| Alur | Pengaju/penyiap | Pemutus | Pelaksana akhir |
|---|---|---|---|
| Presensi Siswa non-PKL | Pemilik pengajuan | Waka Kesiswaan; Wali Kelas untuk siswa di kelasnya; Admin bypass | Perubahan status oleh endpoint review |
| Presensi Pegawai | Pemilik pengajuan | Waka Kurikulum; Admin bypass | Perubahan status oleh endpoint review |
| Verifikasi PKL | Siswa | Waka Hubin; Admin bypass | Perubahan status oleh endpoint review |
| SPMB | Staf TU | Kepala TU (bukan pengaju yang sama) | Admin/Staf TU membuat master siswa setelah Disetujui |
| Tugas Kepala TU | Kepala TU menugaskan; Staf TU melaporkan progres | Kepala TU memeriksa dan memilih Revisi/Selesai | Status tugas berubah melalui CRUD dengan validasi backend |

### Rekomendasi uji negatif sebelum perubahan kode

1. Coba panggil endpoint review presensi dengan role yang tidak berwenang untuk tipe pengajuan/kelas tersebut.
2. Coba non-Admin menyetujui pengajuan presensi miliknya sendiri; pastikan ditolak. Uji juga apakah Admin self-approval memang harus dibolehkan sesuai keputusan kebijakan.
3. Coba Wali Kelas memutus pengajuan siswa kelas lain dan Waka Hubin memutus pengajuan non-PKL.
4. Coba Kepala TU memutus SPMB yang dibuat akun sendiri atau mengubah identitas/berkas saat memberi keputusan.
5. Coba Staf TU mengubah pendaftar yang sedang menunggu keputusan, menyetel status Disetujui/Diterima melalui CRUD generik, atau memanggil endpoint penerimaan sebelum persetujuan.
6. Coba Staf TU mengubah isi/penanggung jawab tugas Kepala TU; coba Kepala TU mengubah isi tugas ketika memutus pemeriksaan.
7. Uji akun multi-role, terutama Staf TU + Kepala TU, Guru + Wali Kelas, dan Admin dengan role lain.

### Batas kesimpulan

Ini audit statis kode Preview, bukan bukti uji runtime dengan token/akun tiap role. Tidak ada perubahan `Code.gs`, UI, atau Production pada tahap ini. Belum ada deployment.

## Audit lanjutan hak Lihat dan pembatasan data sensitif

Penelusuran statis terhadap `getSIAKADModulePolicy_`, `listSIAKADRecords_`, dan endpoint daftar khusus menghasilkan temuan berikut.

### 1. Data BK dan kerahasiaan konseling

- `bk.counseling` dan `bk.guidance` hanya dapat dibaca Admin dan Guru BK menurut policy backend.
- `bk.points` dan `bk.warnings` dapat dibaca Admin, Guru BK, dan Waka Kesiswaan.
- `bk.counseling` tidak memiliki jalur export/print yang teridentifikasi pada audit UI sebelumnya; tetapi hak baca API tetap memberi akses ke seluruh payload modul, termasuk field catatan privat yang dikirim oleh API.
- Penghapusan riwayat BK diblokir untuk non-Admin.

**Risiko/kebijakan yang perlu diputuskan:** Admin masih dapat membaca dan mengubah catatan konseling. Bila Admin adalah superuser teknis, pertimbangkan agar akses darurat dicatat dengan audit log/alasan, bukan akses rutin. Waka Kesiswaan tidak diberi akses ke catatan konseling privat melalui policy saat ini. Pertahankan pemisahan ini.

### 2. Keuangan dan data GTK

- `bendahara.students.list` hanya mengembalikan NIS, nama, kelas, ID siswa, dan status aktif; tidak mengembalikan alamat, tanggal lahir, NISN, atau data keluarga.
- `bendahara.gtk.list` hanya mengembalikan identitas kerja minimum: nama, ID, NIK/NIP/NUPTK, role, dan status.
- Kedua endpoint khusus tersebut membatasi dispatcher ke Admin dan Bendahara. Ini lebih sempit daripada hak baca ringkasan modul keuangan yang juga mengizinkan Kepala Sekolah.
- Policy `bendahara.finance` dan `bendahara.payroll` memberi Kepala Sekolah hak baca modul, tetapi endpoint daftar siswa/GTK tetap menolak Kepala Sekolah. Jangan menyamakan hak melihat ringkasan keuangan dengan hak melihat daftar identitas lengkap.
- `stafftu.students.list` dan `stafftu.gtk.list` memberi data lebih lengkap kepada Admin/Staf TU/Kepala TU. Akses ini perlu tetap dibatasi sesuai kebutuhan administrasi sekolah dan tidak dijadikan endpoint umum untuk role lain.

### 3. Siswa, guru, kelas, dan cakupan penugasan

- `siswa.pklJournal`: siswa dibatasi ke catatan sendiri; Wali Kelas dibatasi ke kelas binaannya; Waka Hubin memiliki cakupan modul Hubin yang lebih luas sesuai policy.
- `siswa.learningMaterials`: siswa hanya melihat materi berstatus PUBLISHED untuk kelasnya; Guru Mapel melihat materi miliknya sendiri.
- `siswa.learningSubmissions`: siswa melihat pengumpulan miliknya; Guru Mapel dibatasi pada pengumpulan yang terhubung dengan penugasannya/identitas guru.
- `hubin.mentorAssignments`: Guru Mapel dibatasi pada penugasan mentor miliknya.
- `hubin.monitorings`: guru pembimbing dibatasi pada kelas/program yang memiliki penugasan mentor aktif.
- `hubin.placements` dan `hubin.proposals`: Kaprog dibatasi pada Program Keahlian yang terpasang di akun; role Hubin yang memang memiliki hak luas dapat menjadi override sesuai policy.
- Pratinjau rapor Guru Mapel memanggil `requireTeacherAssignment_` dan memvalidasi siswa benar-benar anggota kelas/kelompok penugasan, bukan hanya mengandalkan filter UI.
- Rapor Wali Kelas menggunakan pemeriksaan kelas binaan di endpoint khusus yang telah diaudit pada tahap sebelumnya.

### 4. Presensi dan data lintas role

`presensi.records` dan `presensi.requests` memang dapat dibaca banyak role, tetapi daftar API menerapkan cakupan tambahan:
- Siswa dibatasi ke identitas sendiri.
- Wali Kelas dibatasi ke siswa kelas binaannya.
- Waka Kesiswaan mendapat cakupan pengajuan siswa dan catatan presensi siswa sesuai aturan modul.
- Waka Hubin dibatasi ke data PKL yang relevan.
- Bendahara dapat melihat presensi pegawai yang diperlukan untuk verifikasi honor, bukan seluruh catatan siswa.
- Kepala TU/Bendahara yang tidak memiliki role pengelola presensi lain dibatasi ke data milik sendiri atau cakupan khusus yang dijelaskan pada filter backend.

`presensi.audit` dapat dibaca Admin, Staf TU, Kepala TU, Waka Kurikulum, Waka Kesiswaan, Waka Hubin, dan Kepala Sekolah. Data audit tidak dapat dihapus melalui API. Akses baca audit ini bersifat luas dan perlu dianggap sebagai akses data operasional sensitif.

### 5. Risiko dan pemeriksaan lanjutan

- Policy modul mengotorisasi akses awal, lalu `listSIAKADRecords_` menambahkan filter berdasarkan role, kelas, kepemilikan, dan penugasan. Pengujian harus menguji hasil API langsung, bukan hanya tampilan tabel.
- Akun multi-role dapat memperoleh cakupan gabungan dari role yang dimilikinya. Ini perilaku yang disengaja pada beberapa modul, tetapi wajib diuji agar kombinasi role tidak memperluas akses ke data privat tanpa sengaja.
- Perlu uji khusus akun SISWA + WALI_KELAS, GURU_MAPEL + KAPROG, GURU_MAPEL + WAKASEK_HUBIN, serta role Bendahara + role pengelola presensi.
- Perlu uji akses record tunggal dan endpoint khusus, bukan hanya `siakad.records.list`, terutama endpoint rapor, daftar GTK/siswa, dan modul BK.
- Audit ini statis; belum dilakukan pengujian API memakai token akun nyata untuk setiap role. Jangan menyatakan seluruh isolasi data sudah terbukti aman sebelum uji negatif tersebut dijalankan.

### Ringkasan keputusan yang direkomendasikan

1. Pertahankan catatan konseling privat hanya untuk Guru BK; akses Admin diperlakukan sebagai superuser terbatas dan sebaiknya diaudit.
2. Pertahankan daftar identitas minimum untuk Bendahara; Kepala Sekolah cukup melihat ringkasan keuangan kecuali ada kebutuhan operasional yang disetujui.
3. Pertahankan pembatasan siswa, Guru Mapel, Wali Kelas, Kaprog, dan guru pembimbing berdasarkan kepemilikan/kelas/penugasan.
4. Pertahankan akses presensi berdasarkan fungsi kerja dan cakupan data; jangan memberikan seluruh riwayat presensi ke semua role yang dapat membuka menu.
5. Jadikan uji negatif per role dan kombinasi multi-role sebagai gerbang sebelum perubahan kode atau deployment.

Tidak ada perubahan `Code.gs`, UI, maupun Production dalam audit ini. Perubahan hanya dokumentasi pada branch Preview.


## Matriks eksplisit per role × modul (13 role)
Bagian ini mengurai baseline per modul menjadi pasangan role-modul agar setiap role dapat ditinjau sendiri. Ini **bukan ACL enam tindakan final**: Tambah/Edit masih memakai baseline `write`; Cetak belum memiliki pemeriksaan server generik. Role yang tidak muncul pada suatu modul tidak memiliki izin CRUD generik pada baseline modul tersebut. Pemeriksaan kepemilikan, kelas, penugasan, status, dan Program Keahlian tetap berlaku.
**Kode:** `Ya*` = role tercantum pada baseline backend; `Tidak` = tidak tercantum/ditolak oleh baseline generik; `Khusus` = hanya alur khusus, bukan CRUD; `Belum dipetakan` = bukti belum cukup. Tanda `*` pada Tambah/Edit berarti belum ada ACL terpisah.

### ADMIN
| Modul | Lihat | Tambah | Edit | Hapus | Cetak | Persetujuan |
|---|---|---|---|---|---|---|
| `stafftu.gtkProfiles` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `stafftu.mutations` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `stafftu.letters` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `stafftu.applicants` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Khusus (alur tertera di baseline) |
| `stafftu.documents` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `stafftu.books` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `stafftu.attendance` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `stafftu.assets` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `stafftu.roomBookings` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Tidak ada endpoint persetujuan khusus terpetakan |
| `stafftu.tasks` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Khusus (alur tertera di baseline) |
| `kepalatu.workspace` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `kepalatu.letterBranding` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `kepalasekolah.documents` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `operator.dapodik.history` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `bendahara.finance` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `bendahara.payroll` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `wakakur.agenda` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `wakakur.attendanceRules` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `wakasis.discipline` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `wakasis.extracurricular` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `wakasis.applicants` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `hubin.mentorAssignments` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `hubin.placements` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `hubin.alumni` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `hubin.partners` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `hubin.monitorings` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `hubin.jobs` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `hubin.jobFairs` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `hubin.agreements` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `hubin.pklAdmin` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `hubin.synchronizations` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `hubin.proposals` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `hubin.tefa` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `hubin.programs` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `kaprog.workshopAssets` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `kaprog.procurements` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `kaprog.sops` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `kaprog.maintenance` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `kaprog.orders` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `bk.guidance` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `bk.counseling` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `bk.points` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `bk.warnings` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `siswa.pklJournal` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `siswa.learningMaterials` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `siswa.learningSubmissions` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `presensi.config` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `presensi.sessions` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `presensi.piketAssignments` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `presensi.pklSites` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `presensi.requests` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Khusus (alur tertera di baseline) |
| `presensi.audit` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.records` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |

### STAF_TU
| Modul | Lihat | Tambah | Edit | Hapus | Cetak | Persetujuan |
|---|---|---|---|---|---|---|
| `stafftu.gtkProfiles` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `stafftu.mutations` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `stafftu.letters` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `stafftu.applicants` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Tidak ada endpoint persetujuan khusus terpetakan |
| `stafftu.documents` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `stafftu.books` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `stafftu.attendance` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `stafftu.assets` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `stafftu.roomBookings` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Tidak ada endpoint persetujuan khusus terpetakan |
| `stafftu.tasks` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Tidak ada endpoint persetujuan khusus terpetakan |
| `wakakur.agenda` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `wakasis.applicants` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.requests` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Tidak ada endpoint persetujuan khusus terpetakan |
| `presensi.audit` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.records` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |

### KEPALA_TU
| Modul | Lihat | Tambah | Edit | Hapus | Cetak | Persetujuan |
|---|---|---|---|---|---|---|
| `stafftu.gtkProfiles` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `stafftu.mutations` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `stafftu.letters` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `stafftu.applicants` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Khusus (alur tertera di baseline) |
| `stafftu.documents` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `stafftu.books` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `stafftu.attendance` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `stafftu.assets` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `stafftu.roomBookings` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Tidak ada endpoint persetujuan khusus terpetakan |
| `stafftu.tasks` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Khusus (alur tertera di baseline) |
| `kepalatu.workspace` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `kepalatu.letterBranding` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `wakakur.agenda` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.requests` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Tidak ada endpoint persetujuan khusus terpetakan |
| `presensi.audit` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.records` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |

### KEPALA_SEKOLAH
| Modul | Lihat | Tambah | Edit | Hapus | Cetak | Persetujuan |
|---|---|---|---|---|---|---|
| `stafftu.tasks` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Tidak ada endpoint persetujuan khusus terpetakan |
| `kepalasekolah.documents` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `bendahara.finance` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `bendahara.payroll` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `wakakur.agenda` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `wakasis.discipline` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `kaprog.procurements` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `kaprog.sops` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `kaprog.maintenance` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `kaprog.orders` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.config` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.requests` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Tidak ada endpoint persetujuan khusus terpetakan |
| `presensi.audit` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.records` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |

### BENDAHARA
| Modul | Lihat | Tambah | Edit | Hapus | Cetak | Persetujuan |
|---|---|---|---|---|---|---|
| `bendahara.finance` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `bendahara.payroll` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `wakakur.agenda` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `kaprog.procurements` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.requests` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Tidak ada endpoint persetujuan khusus terpetakan |
| `presensi.records` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |

### WAKA_KURIKULUM
| Modul | Lihat | Tambah | Edit | Hapus | Cetak | Persetujuan |
|---|---|---|---|---|---|---|
| `wakakur.agenda` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `wakakur.attendanceRules` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.config` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.sessions` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.piketAssignments` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `presensi.pklSites` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.requests` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Khusus (alur tertera di baseline) |
| `presensi.audit` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.records` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |

### WAKA_KESISWAAN
| Modul | Lihat | Tambah | Edit | Hapus | Cetak | Persetujuan |
|---|---|---|---|---|---|---|
| `stafftu.applicants` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Tidak ada endpoint persetujuan khusus terpetakan |
| `wakakur.agenda` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `wakasis.discipline` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `wakasis.extracurricular` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `wakasis.applicants` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `bk.points` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `bk.warnings` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.sessions` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.piketAssignments` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.requests` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Khusus (alur tertera di baseline) |
| `presensi.audit` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.records` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |

### WAKASEK_HUBIN
| Modul | Lihat | Tambah | Edit | Hapus | Cetak | Persetujuan |
|---|---|---|---|---|---|---|
| `wakakur.agenda` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `hubin.mentorAssignments` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `hubin.placements` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `hubin.alumni` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `hubin.partners` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `hubin.monitorings` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `hubin.jobs` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `hubin.jobFairs` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `hubin.agreements` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `hubin.pklAdmin` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `hubin.synchronizations` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `hubin.proposals` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `hubin.tefa` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `hubin.programs` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `kaprog.orders` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `siswa.pklJournal` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.sessions` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.piketAssignments` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.pklSites` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.requests` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Khusus (alur tertera di baseline) |
| `presensi.audit` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.records` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |

### KAPROG
| Modul | Lihat | Tambah | Edit | Hapus | Cetak | Persetujuan |
|---|---|---|---|---|---|---|
| `wakakur.agenda` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `hubin.placements` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `hubin.proposals` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `kaprog.workshopAssets` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `kaprog.procurements` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `kaprog.sops` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `kaprog.maintenance` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `kaprog.orders` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.sessions` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.piketAssignments` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.pklSites` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.requests` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Tidak ada endpoint persetujuan khusus terpetakan |
| `presensi.records` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |

### GURU_MAPEL
| Modul | Lihat | Tambah | Edit | Hapus | Cetak | Persetujuan |
|---|---|---|---|---|---|---|
| `wakakur.agenda` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `hubin.mentorAssignments` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `hubin.placements` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `hubin.monitorings` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `siswa.learningMaterials` | Ya | Ya* | Ya* | Ya | Belum dipetakan | Belum dipetakan |
| `siswa.learningSubmissions` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.sessions` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.piketAssignments` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.requests` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Tidak ada endpoint persetujuan khusus terpetakan |
| `presensi.records` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |

### WALI_KELAS
| Modul | Lihat | Tambah | Edit | Hapus | Cetak | Persetujuan |
|---|---|---|---|---|---|---|
| `wakakur.agenda` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `siswa.pklJournal` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.sessions` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.piketAssignments` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.requests` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Khusus (alur tertera di baseline) |
| `presensi.records` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |

### GURU_BK
| Modul | Lihat | Tambah | Edit | Hapus | Cetak | Persetujuan |
|---|---|---|---|---|---|---|
| `wakakur.agenda` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `bk.guidance` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `bk.counseling` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `bk.points` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `bk.warnings` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.sessions` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.piketAssignments` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.requests` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Tidak ada endpoint persetujuan khusus terpetakan |
| `presensi.records` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |

### SISWA
| Modul | Lihat | Tambah | Edit | Hapus | Cetak | Persetujuan |
|---|---|---|---|---|---|---|
| `wakakur.agenda` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `siswa.pklJournal` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `siswa.learningMaterials` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `siswa.learningSubmissions` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.pklSites` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |
| `presensi.requests` | Ya | Ya* | Ya* | Tidak | Belum dipetakan | Khusus (alur tertera di baseline) |
| `presensi.records` | Ya | Tidak | Tidak | Tidak | Belum dipetakan | Belum dipetakan |

### Keputusan kebijakan yang sudah disetujui

Keputusan sekolah per 27 Desember 2026 sudah dicatat pada bagian **Keputusan kebijakan sekolah — disetujui 27 Desember 2026** di akhir dokumen. Dengan demikian, pertanyaan kebijakan terkait Admin-Presensi, payroll Kepala Sekolah, tiga jenis cetak, ekspor semua role, serta pemisahan Tambah/Edit tidak lagi berstatus menunggu keputusan. Yang masih terbuka adalah pekerjaan teknis untuk menerapkannya dan menguji seluruh endpoint.


**Catatan status:** pasangan role-modul di atas dibentuk dari baseline `SIAKAD_MODULE_ACCESS` dan pemeriksaan delete/approval yang sudah didokumentasikan. Belum ada uji API dengan token akun nyata. Jangan terapkan perubahan permission backend sebelum keputusan bisnis di atas disetujui dan tes negatif ditambahkan.

## Keputusan kebijakan sekolah — disetujui 27 Desember 2026

Bagian ini adalah **target kebijakan yang disetujui**, dan harus dibedakan dari baseline kode saat ini pada tabel sebelumnya. Kode belum otomatis berubah hanya karena keputusan ini dicatat.

| Area | Keputusan final sekolah | Konsekuensi implementasi |
|---|---|---|
| Presensi Online — Admin | Admin tidak menggunakan modul Presensi Online dan tidak menjadi pemeriksa pengajuan presensi. | Cabut akses operasional Admin pada modul/aksi presensi, termasuk jalur review. Hak Admin di luar modul presensi tidak berubah. |
| Payroll — Kepala Sekolah | Kepala Sekolah hanya boleh melihat ringkasan payroll. Tidak boleh melihat rincian/slip individual atau mencetak slip. | Pisahkan endpoint/payload ringkasan dari rincian payroll; tolak akses detail dan cetak untuk Kepala Sekolah. |
| Cetak surat | Hanya Kepala TU. | Endpoint payload cetak surat wajib memeriksa role Kepala TU dan status surat Terbit. |
| Cetak kuitansi | Hanya Bendahara. | Endpoint cetak kuitansi wajib memeriksa role Bendahara, pembayaran terverifikasi/lunas, relasi tagihan, nominal, dan identitas siswa. |
| Cetak rapor | Wali Kelas, hanya siswa dalam kelas binaannya. | Pertahankan pemeriksaan kelas wali; role lain tidak mendapat hak cetak rapor melalui kebijakan ini. |
| Ekspor data | Semua role boleh mengekspor data yang memang dapat mereka lihat/akses. | Ekspor mengikuti filter server, batas kelas/penugasan/Program Keahlian, dan pembatasan field sensitif. Tidak ada ekspor lintas-role atau bypass hak baca. |
| Tambah dan Edit | Harus menjadi dua izin terpisah. | Gunakan create untuk record baru dan update untuk record lama; daftar role ditetapkan per modul dari kewenangan kerja sekolah. |

### Status terhadap implementasi saat ini

- **Belum diterapkan:** Admin masih tercantum pada beberapa kebijakan dan jalur review Presensi; perlu dicabut konsisten di backend, bukan hanya menyembunyikan menu.
- **Belum diterapkan:** Kepala Sekolah masih tercantum pada hak baca bendahara.payroll; payload harus dipisah agar hanya ringkasan yang dikembalikan.
- **Belum diterapkan sebagai izin server khusus:** cetak surat dan kuitansi masih mengandalkan data di browser; perlu endpoint validasi server. Cetak rapor Wali Kelas sudah memiliki pemeriksaan kelas binaan.
- **Belum diterapkan sebagai izin universal terpisah:** ekspor umumnya berupa CSV browser dari data yang dimuat. Kebijakan yang disetujui adalah semua role dapat mengekspor hanya dataset yang lolos hak baca dan pembatasan scope.
- **Belum diterapkan:** create dan update belum menjadi permission terpisah; simpan generik masih menggunakan write.

### Daftar tes wajib

1. Admin ditolak saat membaca, mengubah, mengoreksi, atau mereview data Presensi Online.
2. Kepala Sekolah berhasil membaca ringkasan payroll, tetapi ditolak untuk rincian pegawai, slip individual, dan cetak slip.
3. Role selain Kepala TU ditolak pada endpoint cetak surat; Kepala TU ditolak untuk surat yang belum Terbit.
4. Role selain Bendahara ditolak pada endpoint cetak kuitansi; Bendahara ditolak jika pembayaran belum terverifikasi/lunas atau nominal/tagihan tidak cocok.
5. Wali Kelas dapat mengambil rapor siswa kelas binaan; ditolak untuk siswa di luar kelas binaannya.
6. Semua 13 role dapat mengekspor dataset yang boleh mereka baca; ekspor tetap menolak baris/kolom di luar scope dan data rahasia BK/payroll.
7. Uji create/update terpisah: role yang hanya memiliki create tidak boleh mengubah record lama, dan role yang hanya memiliki update tidak boleh membuat record baru.

**Penting:** keputusan ini menjadi acuan implementasi. Belum ada perubahan backend, frontend, Production, atau deployment GAS pada commit dokumentasi ini.


## Koreksi otoritatif setelah implementasi Preview — 27 Desember 2026

Bagian matriks Presensi di atas merupakan snapshot awal sebelum keputusan Admin dikeluarkan dari Presensi Online diterapkan. Untuk membaca hak akses **saat ini**, bagian ini mengesampingkan setiap baris lama yang masih mencantumkan `ADMIN`.

| Modul | Lihat | Tambah/Edit | Hapus | Catatan |
|---|---|---|---|---|
| `presensi.config` | WAKA_KURIKULUM, KEPALA_SEKOLAH | WAKA_KURIKULUM | Ditolak | ADMIN ditolak secara eksplisit sebelum dispatcher dan tidak ada pada policy. |
| `presensi.sessions` | WAKA_KURIKULUM, GURU_MAPEL, WALI_KELAS, GURU_BK, KAPROG, WAKASEK_HUBIN, WAKA_KESISWAAN | Role yang tercantum pada policy untuk sesi | Ditolak untuk role non-Admin; Admin ditolak di dispatcher | Sesi non-Admin mengikuti pemeriksaan pemilik dan alur penutupan. |
| `presensi.piketAssignments` | WAKA_KURIKULUM, GURU_MAPEL, WALI_KELAS, GURU_BK, KAPROG, WAKASEK_HUBIN, WAKA_KESISWAAN | WAKA_KURIKULUM | WAKA_KURIKULUM sesuai guard hapus | Admin ditolak. |
| `presensi.pklSites` | SISWA, WAKA_KURIKULUM, WAKASEK_HUBIN, KAPROG | WAKA_KURIKULUM, WAKASEK_HUBIN | Ditolak untuk role non-Admin; Admin ditolak di dispatcher | Scope program tetap berlaku. |
| `presensi.requests` | Role operasional yang tercantum pada policy, tanpa ADMIN | Pemilik membuat/memperbarui pengajuan; keputusan melalui endpoint review khusus | Ditolak untuk pengajuan yang sudah diputus dan sesuai guard penghapusan | Admin tidak dapat mengajukan, membaca, mengubah, atau memeriksa. Reviewer tetap dibatasi jenis pengajuan, kelas, dan konflik kepentingan. |
| `presensi.audit` | STAF_TU, KEPALA_TU, WAKA_KURIKULUM, WAKA_KESISWAAN, WAKASEK_HUBIN, KEPALA_SEKOLAH | WAKA_KURIKULUM untuk koreksi sesuai endpoint | Selalu ditolak | Admin tidak dapat membaca atau mengubah. |
| `presensi.records` | Role operasional pada policy, tanpa ADMIN | WAKA_KURIKULUM, STAF_TU sesuai policy dan guard koreksi | Ditolak | Admin tidak dapat membaca atau mengubah. |

**Guard menyeluruh:** `dispatchAuthenticated_` menolak setiap aksi dengan prefix `presensi.` jika akun memiliki role `ADMIN`, termasuk akun multi-role Admin + role lain. Endpoint review juga memiliki guard Admin tersendiri. Karena itu, daftar role di policy modul tidak dapat digunakan untuk memberikan pengecualian kepada akun Admin.

**Status bukti:** koreksi ini diverifikasi terhadap `backend/Code.gs` Preview dan tes otomatis pada CI run [52065829008](https://github.com/nendenyulianti31-jpg/eraporturiday/actions/runs/52065829008). Ini bukan pengganti uji integrasi dengan token akun nyata di runtime GAS.
