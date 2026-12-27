# Audit Dasar Hak Akses SIAKAD — 13 Role

Tanggal audit: 27 Desember 2026  
Basis kode: `production/ui-copy-cleanup` @ `5c983436eb2a88242ac22267b4aad67f65fe5c65`  
Sumber kebijakan: `backend/Code.gs`, konstanta `SIAKAD_MODULE_ACCESS`.

## Daftar role aktif

1. `ADMIN`
2. `STAF_TU`
3. `KEPALA_TU`
4. `BENDAHARA`
5. `KEPALA_SEKOLAH`
6. `WAKASEK_HUBIN`
7. `WAKA_KURIKULUM`
8. `WAKA_KESISWAAN`
9. `KAPROG`
10. `GURU_MAPEL`
11. `WALI_KELAS`
12. `GURU_BK`
13. `SISWA`

## Matriks kebijakan server saat ini

Kolom **Baca** berasal dari daftar `read`; kolom **Tulis** berasal dari daftar `write` pada backend. Tulis berarti lolos pemeriksaan izin dasar untuk operasi simpan/perbarui; itu **bukan** izin otomatis untuk menghapus atau menyetujui.

| Modul | Baca | Tulis |
|---|---|---|
| `stafftu.gtkProfiles` |  `ADMIN`, `STAF_TU`, `KEPALA_TU` |  `ADMIN`, `STAF_TU` |
| `stafftu.mutations` |  `ADMIN`, `STAF_TU`, `KEPALA_TU` |  `ADMIN`, `STAF_TU` |
| `stafftu.letters` |  `ADMIN`, `STAF_TU`, `KEPALA_TU` |  `ADMIN`, `STAF_TU`, `KEPALA_TU` |
| `stafftu.applicants` |  `ADMIN`, `STAF_TU`, `KEPALA_TU`, `WAKA_KESISWAAN` |  `ADMIN`, `STAF_TU`, `KEPALA_TU` |
| `stafftu.documents` |  `ADMIN`, `STAF_TU`, `KEPALA_TU` |  `ADMIN`, `STAF_TU` |
| `stafftu.books` |  `ADMIN`, `STAF_TU`, `KEPALA_TU` |  `ADMIN`, `STAF_TU` |
| `stafftu.attendance` |  `ADMIN`, `STAF_TU`, `KEPALA_TU` |  `ADMIN`, `STAF_TU` |
| `stafftu.assets` |  `ADMIN`, `STAF_TU`, `KEPALA_TU` |  `ADMIN`, `STAF_TU` |
| `stafftu.roomBookings` |  `ADMIN`, `STAF_TU`, `KEPALA_TU` |  `ADMIN`, `STAF_TU` |
| `stafftu.tasks` |  `ADMIN`, `STAF_TU`, `KEPALA_TU`, `KEPALA_SEKOLAH` |  `ADMIN`, `STAF_TU`, `KEPALA_TU` |
| `kepalatu.workspace` |  `ADMIN`, `KEPALA_TU` |  `ADMIN`, `KEPALA_TU` |
| `kepalatu.letterBranding` |  `ADMIN`, `KEPALA_TU` |  `ADMIN`, `KEPALA_TU` |
| `kepalasekolah.documents` |  `ADMIN`, `KEPALA_SEKOLAH` |  `ADMIN`, `KEPALA_SEKOLAH` |
| `operator.dapodik.history` |  `ADMIN` |  `ADMIN` |
| `bendahara.finance` |  `ADMIN`, `BENDAHARA`, `KEPALA_SEKOLAH` |  `ADMIN`, `BENDAHARA` |
| `bendahara.payroll` |  `ADMIN`, `BENDAHARA`, `KEPALA_SEKOLAH` |  `ADMIN`, `BENDAHARA` |
| `wakakur.agenda` |  `ADMIN`, `WAKA_KURIKULUM`, `KEPALA_SEKOLAH`, `BENDAHARA`, `STAF_TU`, `KEPALA_TU`, `WAKA_KESISWAAN`, `WAKASEK_HUBIN`, `KAPROG`, `GURU_MAPEL`, `WALI_KELAS`, `GURU_BK`, `SISWA` |  `ADMIN`, `WAKA_KURIKULUM` |
| `wakakur.attendanceRules` |  `ADMIN`, `WAKA_KURIKULUM` |  `ADMIN`, `WAKA_KURIKULUM` |
| `wakasis.discipline` |  `ADMIN`, `WAKA_KESISWAAN`, `KEPALA_SEKOLAH` |  `ADMIN`, `WAKA_KESISWAAN` |
| `wakasis.extracurricular` |  `ADMIN`, `WAKA_KESISWAAN` |  `ADMIN`, `WAKA_KESISWAAN` |
| `wakasis.applicants` |  `ADMIN`, `WAKA_KESISWAAN`, `STAF_TU` |  `ADMIN`, `WAKA_KESISWAAN` |
| `hubin.mentorAssignments` |  `ADMIN`, `WAKASEK_HUBIN`, `GURU_MAPEL` |  `ADMIN`, `WAKASEK_HUBIN` |
| `hubin.placements` |  `ADMIN`, `WAKASEK_HUBIN`, `KAPROG`, `GURU_MAPEL` |  `ADMIN`, `WAKASEK_HUBIN`, `KAPROG` |
| `hubin.alumni` |  `ADMIN`, `WAKASEK_HUBIN` |  `ADMIN`, `WAKASEK_HUBIN` |
| `hubin.partners` |  `ADMIN`, `WAKASEK_HUBIN` |  `ADMIN`, `WAKASEK_HUBIN` |
| `hubin.monitorings` |  `ADMIN`, `WAKASEK_HUBIN`, `GURU_MAPEL` |  `ADMIN`, `WAKASEK_HUBIN`, `GURU_MAPEL` |
| `hubin.jobs` |  `ADMIN`, `WAKASEK_HUBIN` |  `ADMIN`, `WAKASEK_HUBIN` |
| `hubin.jobFairs` |  `ADMIN`, `WAKASEK_HUBIN` |  `ADMIN`, `WAKASEK_HUBIN` |
| `hubin.agreements` |  `ADMIN`, `WAKASEK_HUBIN` |  `ADMIN`, `WAKASEK_HUBIN` |
| `hubin.pklAdmin` |  `ADMIN`, `WAKASEK_HUBIN` |  `ADMIN`, `WAKASEK_HUBIN` |
| `hubin.synchronizations` |  `ADMIN`, `WAKASEK_HUBIN` |  `ADMIN`, `WAKASEK_HUBIN` |
| `hubin.proposals` |  `ADMIN`, `WAKASEK_HUBIN`, `KAPROG` |  `ADMIN`, `WAKASEK_HUBIN`, `KAPROG` |
| `hubin.tefa` |  `ADMIN`, `WAKASEK_HUBIN` |  `ADMIN`, `WAKASEK_HUBIN` |
| `hubin.programs` |  `ADMIN`, `WAKASEK_HUBIN` |  `ADMIN`, `WAKASEK_HUBIN` |
| `kaprog.workshopAssets` |  `ADMIN`, `KAPROG` |  `ADMIN`, `KAPROG` |
| `kaprog.procurements` |  `ADMIN`, `KAPROG`, `BENDAHARA`, `KEPALA_SEKOLAH` |  `ADMIN`, `KAPROG`, `BENDAHARA` |
| `kaprog.sops` |  `ADMIN`, `KAPROG`, `KEPALA_SEKOLAH` |  `ADMIN`, `KAPROG` |
| `kaprog.maintenance` |  `ADMIN`, `KAPROG`, `KEPALA_SEKOLAH` |  `ADMIN`, `KAPROG` |
| `kaprog.orders` |  `ADMIN`, `KAPROG`, `WAKASEK_HUBIN`, `KEPALA_SEKOLAH` |  `ADMIN`, `KAPROG` |
| `bk.guidance` |  `ADMIN`, `GURU_BK` |  `ADMIN`, `GURU_BK` |
| `bk.counseling` |  `ADMIN`, `GURU_BK` |  `ADMIN`, `GURU_BK` |
| `bk.points` |  `ADMIN`, `GURU_BK`, `WAKA_KESISWAAN` |  `ADMIN`, `GURU_BK`, `WAKA_KESISWAAN` |
| `bk.warnings` |  `ADMIN`, `GURU_BK`, `WAKA_KESISWAAN` |  `ADMIN`, `GURU_BK`, `WAKA_KESISWAAN` |
| `siswa.pklJournal` |  `ADMIN`, `SISWA`, `WALI_KELAS`, `WAKASEK_HUBIN` |  `ADMIN`, `SISWA` |
| `siswa.learningMaterials` |  `ADMIN`, `SISWA`, `GURU_MAPEL` |  `ADMIN`, `GURU_MAPEL` |
| `siswa.learningSubmissions` |  `ADMIN`, `SISWA`, `GURU_MAPEL` |  `ADMIN`, `SISWA` |
| `presensi.config` |  `ADMIN`, `WAKA_KURIKULUM`, `KEPALA_SEKOLAH` |  `ADMIN`, `WAKA_KURIKULUM` |
| `presensi.sessions` |  `ADMIN`, `WAKA_KURIKULUM`, `GURU_MAPEL`, `WALI_KELAS`, `GURU_BK`, `KAPROG`, `WAKASEK_HUBIN`, `WAKA_KESISWAAN` |  `ADMIN`, `WAKA_KURIKULUM`, `GURU_MAPEL`, `WALI_KELAS`, `GURU_BK`, `KAPROG`, `WAKASEK_HUBIN`, `WAKA_KESISWAAN` |
| `presensi.piketAssignments` |  `ADMIN`, `WAKA_KURIKULUM`, `GURU_MAPEL`, `WALI_KELAS`, `GURU_BK`, `KAPROG`, `WAKASEK_HUBIN`, `WAKA_KESISWAAN` |  `ADMIN`, `WAKA_KURIKULUM` |
| `presensi.pklSites` |  `ADMIN`, `SISWA`, `WAKA_KURIKULUM`, `WAKASEK_HUBIN`, `KAPROG` |  `ADMIN`, `WAKA_KURIKULUM`, `WAKASEK_HUBIN` |
| `presensi.requests` |  `ADMIN`, `STAF_TU`, `KEPALA_TU`, `BENDAHARA`, `KEPALA_SEKOLAH`, `WAKA_KURIKULUM`, `WAKA_KESISWAAN`, `WAKASEK_HUBIN`, `KAPROG`, `GURU_MAPEL`, `WALI_KELAS`, `GURU_BK`, `SISWA` |  `ADMIN`, `STAF_TU`, `KEPALA_TU`, `BENDAHARA`, `KEPALA_SEKOLAH`, `WAKA_KURIKULUM`, `WAKA_KESISWAAN`, `WAKASEK_HUBIN`, `KAPROG`, `GURU_MAPEL`, `WALI_KELAS`, `GURU_BK`, `SISWA` |
| `presensi.audit` |  `ADMIN`, `STAF_TU`, `KEPALA_TU`, `WAKA_KURIKULUM`, `WAKA_KESISWAAN`, `WAKASEK_HUBIN`, `KEPALA_SEKOLAH` |  `ADMIN`, `WAKA_KURIKULUM` |
| `presensi.records` |  `ADMIN`, `SISWA`, `WAKA_KURIKULUM`, `KEPALA_TU`, `STAF_TU`, `BENDAHARA`, `WALI_KELAS`, `GURU_MAPEL`, `GURU_BK`, `KEPALA_SEKOLAH`, `WAKA_KESISWAAN`, `WAKASEK_HUBIN`, `KAPROG` |  `ADMIN`, `WAKA_KURIKULUM`, `STAF_TU` |

## Temuan penting untuk matriks enam tindakan

Permintaan matriks operasional sekolah memerlukan enam tindakan: **Lihat, Tambah, Edit, Hapus, Cetak, Persetujuan**. Implementasi backend saat ini masih memakai dua tingkat umum, `read` dan `write`, sehingga belum dapat dianggap sebagai matriks enam tindakan yang selesai.

1. **Lihat** — tercermin pada `read` dan diperiksa oleh `getSIAKADModulePolicy_`.
2. **Tambah/Edit** — keduanya saat ini berbagi izin `write` pada `saveSIAKADRecord_`; pembedaan berdasarkan apakah ID sudah ada belum dinyatakan sebagai izin terpisah.
3. **Hapus** — tidak boleh disimpulkan dari `write`. `deleteSIAKADRecord_` mempunyai larangan tambahan untuk riwayat/audit, data induk TU, sesi QR, permintaan presensi yang sudah diputuskan, serta sejumlah modul lain. Ada juga batas kepemilikan data dan cakupan Program Keahlian Kaprog.
4. **Cetak** — bukan aksi generik dalam `SIAKAD_MODULE_ACCESS`; perlu inventaris endpoint/fitur cetak per modul sebelum memberi izin.
5. **Persetujuan** — tidak diwakili sebagai aksi generik; harus dipetakan dari alur keputusan spesifik (contohnya verifikasi pengajuan presensi dan proses keuangan) agar tidak memberi hak persetujuan hanya karena role bisa menulis data.
6. **Cakupan data** — pemeriksaan role saja tidak cukup. Backend juga menerapkan filter pemilik akun untuk data siswa/pegawai, kelas/penugasan guru, dan Program Keahlian Kaprog.

## Pengaman yang sudah terlihat di backend

- `siakad.records.list/save/delete` diarahkan ke helper kebijakan server; klien tidak menjadi satu-satunya pengaman.
- Penghapusan sejumlah data dilarang untuk role non-Admin agar riwayat tetap utuh.
- Kaprog dibatasi pada `jurusanIds` yang ditetapkan Admin, kecuali role lain yang memang memiliki kewenangan eksplisit pada modul terkait.
- Data presensi dan pengajuan memiliki pemeriksaan kepemilikan serta alur koreksi khusus.

## Pekerjaan lanjutan sebelum menerapkan enam izin

- Inventarisasi seluruh endpoint aksi spesifik (terutama persetujuan, cetak/export, dan tindakan status).
- Turunkan matriks enam tindakan per modul dan role dari kebutuhan kerja sekolah, bukan menebak dari izin `write`.
- Pisahkan helper backend menjadi pemeriksaan tindakan eksplisit; pertahankan pemeriksaan kepemilikan/cakupan data dan aturan penghapusan riwayat.
- Sinkronkan visibilitas tombol/menu frontend dengan izin server, tanpa menganggap UI sebagai otorisasi.
- Tambahkan pengujian positif dan negatif untuk setiap role multi-role dan batas cakupan Kaprog/siswa/guru.
- Audit regresi e-Rapor sebelum Preview disetujui.

**Status:** dokumen audit baseline. Ini belum mengubah perilaku aplikasi, belum mengklaim matriks enam tindakan selesai, dan belum menyentuh Production.


## Audit aksi khusus yang sudah teridentifikasi

Pemeriksaan lanjutan pada router API dan fungsi backend menunjukkan bahwa beberapa aksi penting sudah memiliki endpoint/alur tersendiri. Ini harus dipertahankan saat matriks enam tindakan diterapkan.

| Aksi / alur | Endpoint atau fungsi | Aturan yang ditemukan |
|---|---|---|
| Daftar data modul | `siakad.records.list` → `listSIAKADRecords_` | Memeriksa izin `read`, lalu menerapkan cakupan data siswa, guru, wali kelas, Hubin, dan Kaprog. |
| Simpan data modul | `siakad.records.save` → `saveSIAKADRecord_` | Memeriksa `write`; membedakan create/update berdasarkan keberadaan record. Sejumlah modul memiliki aturan field dan transisi status khusus. |
| Hapus data modul | `siakad.records.delete` → `deleteSIAKADRecord_` | Memeriksa `write` lalu menerapkan larangan hapus untuk banyak modul demi menjaga arsip. Pada beberapa modul, penghapusan hanya untuk Admin. |
| Review pengajuan presensi | `presensi.request.review` → `reviewPresensiRequest_` | Admin; Waka Kesiswaan untuk pengajuan siswa non-PKL; Waka Kurikulum untuk pengajuan pegawai; Waka Hubin untuk verifikasi PKL; Wali Kelas untuk siswa pada kelas binaannya. Pemeriksa tidak boleh memutus pengajuan miliknya sendiri. |
| Koreksi presensi | Simpan `presensi.records` + jejak `presensi.audit` | Admin atau Waka Kurikulum dengan batas field koreksi; Waka Kurikulum tidak dapat membuat riwayat presensi baru melalui CRUD generik. Jejak audit tidak dapat diedit/dihapus. |
| Sesi QR | Simpan/tutup sesi `presensi.sessions` | Sesi QR non-Admin tidak dapat dihapus langsung; riwayat harus dipertahankan dan sesi ditutup melalui status. |
| Pengelolaan jadwal | `schedule.save` / `schedule.delete` | Admin dan Waka Kurikulum. Ini endpoint tersendiri, bukan CRUD `DataSIAKAD`. |
| Tugas Kepala TU | `stafftu.tasks` melalui simpan record | Kepala TU membuat tugas dan memutus pemeriksaan; Staf TU hanya memperbarui progres sesuai transisi yang ditentukan. |
| SPMB | `stafftu.applicants` melalui simpan record | Staf TU menyiapkan/mengajukan; keputusan Disetujui/Ditolak hanya Kepala TU. Status Diterima harus melalui proses penerimaan agar master siswa dibuat konsisten. |

## Status enam tindakan berdasarkan bukti kode

| Tindakan | Status audit | Catatan |
|---|---|---|
| Lihat | **Ada** | Sudah dipisah melalui `read` dan filter cakupan data. |
| Tambah | **Sebagian** | Memakai `write`; create terdeteksi saat record belum ada, tetapi daftar role create belum berdiri sendiri. |
| Edit | **Sebagian** | Memakai `write`; update terdeteksi saat record sudah ada. Aturan field/transisi berbeda per modul. |
| Hapus | **Ada, dengan guard khusus** | Tidak setara dengan izin tulis. Banyak modul menjaga arsip; pengecualian perlu diuji satu per satu. |
| Cetak | **Belum terpetakan** | Belum ditemukan izin cetak generik di kebijakan modul. Perlu inventaris tombol/handler print dan export di frontend per modul sebelum memberi hak. |
| Persetujuan | **Ada pada alur tertentu** | Review presensi, tugas Kepala TU, dan SPMB memiliki aturan berbeda. Tidak boleh digeneralisasi sebagai hak tulis. |

## Keputusan implementasi aman

Jangan mengganti `read/write` menjadi enam izin secara massal sebelum seluruh pemanggil dan alur khusus dipetakan. Perubahan massal berisiko memutus modul yang saat ini memakai endpoint generik untuk transisi status atau koreksi terbatas.

Urutan implementasi yang disarankan:
1. Petakan seluruh tombol/handler cetak dan export di frontend, lalu putuskan role yang memang perlu.
2. Buat daftar eksplisit endpoint persetujuan per modul dan role pemutusnya.
3. Pisahkan izin `create` dan `update` di backend dengan mempertahankan semua validasi field, kepemilikan, dan cakupan data yang sekarang.
4. Pertahankan `delete` sebagai izin terpisah dan jangan pernah menyimpulkan dari `write`.
5. Buat test matriks allow/deny untuk semua 13 role, termasuk akun multi-role.
6. Uji di Preview dan lakukan regresi e-Rapor sebelum persetujuan Production.

**Catatan:** audit ini membaca kode pada branch Preview hasil salinan commit dasar. Tidak ada perubahan pada `backend/Code.gs`; tidak ada perubahan Production atau deployment GAS.

## Verifikasi lanjutan: operasi simpan dan hapus pada backend

Pemeriksaan langsung terhadap `saveSIAKADRecord_`, `deleteSIAKADRecord_`, dan `getSIAKADModulePolicy_` pada branch Preview mengonfirmasi:

1. **Tambah dan Edit belum menjadi izin terpisah.** `saveSIAKADRecord_` memeriksa `write` sebelum masuk ke proses simpan. Setelah record dicari, backend menentukan operasi aktual: record yang sudah ada diperbarui (`UPDATE`), sedangkan record baru ditambahkan (`CREATE`). Pembedaan ini dipakai untuk pencatatan log, bukan untuk memeriksa daftar role yang berbeda.
2. **Hapus juga belum memiliki daftar izin mandiri.** `deleteSIAKADRecord_` memeriksa `write` sebagai gerbang awal, lalu menjalankan larangan berdasarkan modul, role, status, kepemilikan, dan cakupan Program Keahlian. Dengan demikian, hasil efektif penghapusan tidak sama dengan hak tulis dan tidak boleh ditampilkan sebagai turunan sederhana dari tombol Edit.
3. **Pembatasan pemilik dan status sudah menjadi bagian dari aturan penting.** Contohnya, siswa hanya dapat menghapus pengajuan presensi miliknya yang belum diputus; siswa hanya dapat menghapus jurnal/pengumpulan miliknya; Guru Mapel hanya dapat menghapus materi miliknya; riwayat presensi, sesi QR, audit, arsip administrasi, dan banyak modul historis memiliki larangan penghapusan.
4. **Cakupan Kaprog harus tetap diterapkan untuk operasi yang diizinkan.** Untuk modul Kaprog dan beberapa modul Hubin, backend memeriksa Program Keahlian dari `jurusanIds`, dengan pengecualian hanya jika akun multi-role memiliki role lain yang memang diizinkan pada modul/aksi tersebut.

### Keputusan teknis untuk tahap implementasi

- Jangan mengubah `write` menjadi `create`/`update` dengan daftar role hasil tebakan. Daftar izin terpisah harus berasal dari matriks kebijakan sekolah yang disetujui.
- Saat izin terpisah diterapkan, operasi harus ditentukan dari keberadaan record **di dalam lock**, lalu diperiksa dengan izin `create` atau `update` sebelum perubahan sheet dilakukan. Ini mencegah pemeriksaan berdasarkan ID dari browser menjadi sumber otorisasi.
- Hak `delete` harus diperiksa secara eksplisit dan tetap mempertahankan semua guard kepemilikan, status, audit, serta Program Keahlian.
- Persetujuan tetap menggunakan endpoint/alur keputusan spesifik; tidak boleh dibuka melalui izin `update` generik.
- Belum ada perubahan pada `backend/Code.gs` dalam verifikasi ini. Belum ada perubahan perilaku aplikasi, database dummy, atau deployment GAS.


## Inventaris cetak dan ekspor frontend — pemeriksaan statis

Pemeriksaan dilakukan pada halaman frontend di branch `preview/role-access-audit`. Daftar di bawah adalah **fitur yang ditemukan pada source**, bukan pernyataan bahwa seluruh fitur telah diuji dengan akun role nyata.

### Fitur ekspor CSV

| Halaman / kelompok modul | Operasi yang ditemukan | Catatan keamanan yang perlu dipastikan |
|---|---|---|
| Admin | Unduh template impor siswa XLSX; unggah CSV/XLS/XLSX | Template bukan ekspor data siswa. Endpoint impor harus tetap memeriksa role Admin dan validasi kelas/kolom di backend. |
| Pemantauan Presensi | Ekspor rekap presensi CSV | Data harus sudah dibatasi menurut cakupan role sebelum dikirim ke browser; filter periode di UI bukan kontrol akses. |
| Bendahara | Ekspor payroll, verifikasi honor, slip gaji preview, tunggakan, kuitansi preview; cetak slip dan kuitansi | Pastikan data payroll hanya sesuai kewenangan; kuitansi wajib memvalidasi pembayaran di server, bukan hanya status/tombol UI. Beberapa nama file/aksi eksplisit bertanda preview. |
| Bengkel/Lab | Ekspor inventaris, usulan pengadaan, POS/K3LH, perawatan, dan unit produksi | Data harus mengikuti izin modul Kaprog/role yang mengakses halaman. |
| Guru BK | Ekspor catatan pembinaan, poin, dan rekomendasi peringatan | **Risiko sensitif:** pastikan kolom catatan konseling rahasia tidak pernah masuk ke koleksi ekspor atau respons API untuk role yang tidak berhak. |
| Kepala TU | Ekspor laporan administrasi; cetak surat | Cetak surat di UI hanya ditampilkan untuk status Terbit pada jalur yang diperiksa. Karena render/cetak berlangsung di browser, status dan hak akses harus tetap diverifikasi saat data surat diambil. |
| Operator Dapodik | Ekspor CSV dataset aktif | Periksa otorisasi backend dan pembatasan kolom; jangan menganggap filter tabel sebagai pembatas data. |
| Staf TU | Ekspor data siswa/guru/GTK, rekap presensi, buku, tugas Kepala TU, dan dokumen siswa; cetak bulanan presensi | Hak ekspor perlu mengikuti hak baca modul terkait. Data identitas lengkap harus dibatasi sesuai fungsi administrasi. |
| Waka Hubin | Ekspor MoU/PKS, administrasi PKL, sinkronisasi, usulan mitra, TeFa, penempatan PKL, job fair, BKK/tracer | Terapkan cakupan Program Keahlian/penugasan pada hasil yang relevan; ekspor tidak boleh memperluas cakupan dibanding tampilan baca. |
| Waka Kesiswaan | Ekspor kedisiplinan, ekstrakurikuler, rekomendasi BK, dan PPDB/SPMB | Rekomendasi BK boleh sesuai kewenangan; catatan konseling pribadi tetap dikecualikan. |
| Waka Kurikulum | Ekspor jadwal KBM dan pembagian jam mengajar | Data ekspor harus sesuai izin jadwal dan penugasan; tidak boleh mengubah hak tulis menjadi hak ekspor otomatis. |

### Fitur cetak / dokumen

| Halaman | Operasi | Catatan |
|---|---|---|
| Wali Kelas | Menyiapkan rapor kelas; pratinjau dan cetak; unduh DOCX | Jalur cetak rapor memakai data yang disiapkan untuk kelas. Backend harus tetap memastikan wali kelas hanya mengambil siswa kelas binaannya dan guru hanya data penugasan yang sah. |
| Kepala TU | Cetak surat | UI memeriksa status Terbit pada jalur cetak yang ditemukan. Perlu pengujian akses langsung untuk surat Draft/menunggu tanda tangan. |
| Staf TU | Cetak rekap presensi bulanan | Rekap harus dibatasi ke data administrasi yang boleh dilihat role tersebut. |
| Bendahara | Cetak slip gaji dan kuitansi | Slip gaji dapat dicetak dari data payroll; kuitansi harus menolak transaksi yang belum lunas/tervalidasi. |
| Komponen ReportPrint | Cetak rapor dan unduh DOCX | Tombol unduh DOCX dinonaktifkan jika nilai guru belum final; pemeriksaan finalisasi juga harus terjadi di backend saat payload rapor dibuat. |

### Sifat implementasi yang terlihat

- Banyak ekspor CSV dibuat di browser menggunakan `Blob`, `URL.createObjectURL`, dan `anchor.download`. Dengan demikian, fungsi ekspor itu sendiri bukan endpoint otorisasi; keamanan utamanya bergantung pada data yang sebelumnya diberikan backend kepada halaman.
- Beberapa halaman menamai file sebagai `*-preview.csv` atau menampilkan notifikasi bahwa file dibuat dari data preview. Itu tidak boleh dihitung sebagai fitur produksi yang telah selesai.
- Cetak surat dan slip/kuitansi membangun dokumen di browser. Karena itu, kontrol UI saja tidak cukup: endpoint pembaca data harus memeriksa role, status dokumen/transaksi, dan cakupan record sebelum payload dikirim.
- `frontend/src/pages/TeacherPage.jsx` memiliki template impor nilai XLSX; ini adalah impor, bukan hak ekspor nilai.
- `frontend/src/pages/AdminPage.jsx` memiliki template impor siswa XLSX; ini juga bukan ekspor data siswa.

### Pemeriksaan backend yang menyertai inventaris

Pada `backend/Code.gs`, daftar data SIAKAD melalui `listSIAKADRecords_` (sekitar baris 3839 pada snapshot yang diperiksa). Kebijakan `bendahara.finance` dan `bendahara.payroll` memberikan hak baca kepada Admin, Bendahara, dan Kepala Sekolah, sedangkan hak tulis hanya Admin dan Bendahara. Endpoint khusus `bendaharaListStudents_` dan `bendaharaListGtk_` (sekitar baris 2547 dan 2567) merupakan jalur daftar identitas terbatas. Ini menunjukkan bahwa akses ringkasan keuangan dan akses daftar identitas tidak boleh disamakan.

Fungsi `getTeacherStudentReport_` (sekitar baris 8379) memanggil pemeriksaan penugasan guru sebelum membangun data rapor. Jalur laporan Wali Kelas dan pratinjau Guru juga memiliki pemeriksaan kelas/penugasan yang telah dicatat pada bagian audit sebelumnya.

### Risiko yang tetap terbuka dan tes negatif yang diperlukan

1. **BK:** uji ekspor poin/rekomendasi oleh Waka Kesiswaan dan pastikan catatan konseling rahasia tidak ikut terbawa; uji akses langsung endpoint daftar dengan role yang tidak berhak.
2. **Kuitansi:** panggil jalur data/cetak untuk transaksi belum lunas dan pastikan server menolak, sekalipun browser memanggil fungsi cetak secara langsung.
3. **Surat:** panggil jalur baca/cetak untuk Draft dan Menunggu TTD; pastikan data surat tidak diberikan untuk dicetak sebelum Terbit.
4. **Payroll:** uji akun Kepala Sekolah hanya mendapat ringkasan sesuai kebijakan dan tidak mendapat identitas/detail payroll yang seharusnya terbatas; uji akun non-Bendahara.
5. **Rapor:** uji Guru Mapel di luar penugasannya dan Wali Kelas di luar kelas binaannya, termasuk pemanggilan endpoint langsung.
6. **CSV lintas modul:** uji akun multi-role agar gabungan role tidak membuka data sensitif yang tidak relevan dengan tugas aktifnya.

**Batas audit:** ini pemeriksaan source statis. Belum dilakukan pemanggilan endpoint dengan token akun nyata, belum dilakukan uji cetak/unduh pada browser sebagai setiap role, dan belum dibuktikan seluruh hasil ekspor telah dibatasi server untuk setiap kombinasi role. Jangan menandai izin Cetak/Ekspor sebagai final sebelum pengujian tersebut selesai.

**Perubahan pada tahap ini:** hanya dokumentasi audit di Preview. `backend/Code.gs`, frontend, Production, dan deployment GAS tidak diubah.


## Hasil penelusuran backend untuk risiko cetak/ekspor

Pemeriksaan lanjutan membandingkan handler UI dengan router dan fungsi pembaca data pada `backend/Code.gs`.

### Temuan terkonfirmasi dari source

| Area | Bukti kode | Hasil audit |
|---|---|---|
| BK — catatan konseling rahasia | `GuruBKPage.jsx` menampilkan menu konseling rahasia, tetapi tombol ekspor yang ditemukan hanya berada pada catatan pembinaan, poin, dan rekomendasi peringatan. Kebijakan backend `bk.counseling` membatasi baca ke Admin/Guru BK. | **Tidak ditemukan tombol ekspor/cetak untuk konseling rahasia** pada halaman yang diperiksa. Ini mengurangi risiko ekspor tidak sengaja dari UI, tetapi tetap perlu uji API dan respons data. |
| BK — ekspor poin/rekomendasi | `GuruBKPage.jsx` mengekspor `filteredPoints`, `filteredWarnings`, dan `filteredGuidance`; kebijakan baca `bk.points`/`bk.warnings` juga mengizinkan Waka Kesiswaan. | Ekspor mengikuti data yang sudah diterima frontend. Pastikan payload modul poin/peringatan tidak menyertakan field catatan konseling pribadi. |
| Kuitansi Bendahara | `BendaharaPage.jsx` membangun dokumen kuitansi langsung di browser dari objek `receipt`; tidak ada aksi API khusus untuk mencetak kuitansi pada router yang diperiksa. | Tidak ada validasi ulang pembayaran pada saat cetak di handler browser. Status kuitansi yang tersedia kemungkinan berasal dari alur penerbitan setelah verifikasi, tetapi itu bukan pengganti pemeriksaan server saat dokumen diminta. Perlu endpoint cetak/ambil kuitansi khusus yang memverifikasi pembayaran terverifikasi dan nominal/tagihan konsisten. |
| Slip gaji/honor | `printPayrollDocument` membangun slip/tanda terima di browser. Kebijakan `bendahara.payroll` memberi baca kepada Admin, Bendahara, dan Kepala Sekolah; tulis hanya Admin/Bendahara. | Hak baca modul belum otomatis sama dengan hak cetak seluruh rincian payroll. Perlu keputusan apakah Kepala Sekolah boleh mencetak detail payroll atau hanya melihat ringkasan; data payroll harus tetap dibatasi oleh server. |
| Surat Kepala TU | `KepalaTUPage.jsx` menampilkan tombol cetak hanya ketika status `Terbit`, lalu menyimpan objek surat ke state browser dan memanggil `window.print()`. | Status Terbit adalah guard UI, bukan endpoint cetak terpisah. Pemeriksaan yang ditemukan belum membuktikan server menolak pengambilan payload surat Draft/Menunggu TTD untuk tujuan cetak. Perlu aksi server khusus yang memvalidasi status Terbit dan role peminta. |
| Rapor Wali Kelas | Router `homeroom.report.get` memanggil `getStudentReport_`; fungsi itu memanggil `requireHomeroomStudent_` sebelum membangun rapor. | Pembatasan kelas diperiksa server pada setiap permintaan rapor. Cetak tetap dilakukan browser setelah data rapor berhasil diterima. |
| Rapor Guru Mapel | Router `teacher.report.preview` memanggil `getTeacherStudentReport_`; fungsi memanggil `requireTeacherAssignment_` dengan kelas, mapel, semester, dan siswa. | Penugasan guru diperiksa server sebelum data rapor diberikan. |
| Data daftar Bendahara | Router membatasi `bendahara.students.list` dan `bendahara.gtk.list` untuk Admin/Bendahara; fungsi khusus mengembalikan field identitas yang dibutuhkan. | Jalur identitas Bendahara terpisah dari daftar administrasi penuh Staf TU. Pertahankan pembatasan field ini. |

### Perbedaan penting: baca data vs hak cetak

Pada implementasi yang diperiksa, cetak surat, slip payroll, kuitansi, dan rapor dilakukan dari data yang sudah berada di browser. Tidak ada aksi generik `print` yang dapat menjadi titik validasi server saat pengguna menekan tombol cetak. Akibatnya, status tombol di UI bukan jaminan bahwa pemanggilan langsung atau penggunaan data yang telah dimuat akan ditolak server.

Ini bukan bukti bahwa semua role dapat mencetak semua dokumen: data tetap dibatasi oleh izin baca saat dimuat. Namun, **hak cetak belum bisa dinyatakan terpisah dan terjamin di backend**. Matriks enam tindakan harus menambahkan pemeriksaan server untuk dokumen yang status/jenisnya membatasi pencetakan.

### Rekomendasi teknis sebelum implementasi izin Cetak

1. Tambahkan aksi backend khusus untuk mengambil payload cetak surat; tolak selain status Terbit dan batasi role yang disetujui.
2. Tambahkan aksi backend khusus untuk kuitansi; validasi pembayaran Terverifikasi, relasi tagihan, nominal, dan identitas siswa sebelum mengembalikan data cetak.
3. Tetapkan kebijakan cetak payroll untuk Kepala Sekolah; jangan menyimpulkan hak cetak dari hak baca.
4. Pertahankan pemeriksaan kelas/penugasan pada endpoint rapor dan tambahkan tes negatif pemanggilan langsung.
5. Untuk BK, pertahankan larangan ekspor konseling rahasia dan uji bahwa field rahasia tidak ikut pada respons `bk.points`/`bk.warnings`.

### Batas bukti

Temuan di atas berasal dari pembacaan source Preview. Belum ada request API dengan token role nyata, simulasi manipulasi state browser, atau uji cetak dokumen melalui browser. Karena itu statusnya **audit statis**, bukan bukti penetrasi/runtime. Belum ada perubahan pada `backend/Code.gs`, frontend, Production, atau deployment GAS.

## Keputusan kebijakan sekolah untuk matriks enam tindakan (27 Desember 2026)

Sekolah menyetujui kebijakan berikut sebagai target implementasi:

- Admin tidak menggunakan Presensi Online dan tidak menjadi pemeriksa pengajuan presensi.
- Kepala Sekolah hanya boleh melihat ringkasan payroll, tanpa rincian individual atau cetak slip.
- Cetak surat hanya Kepala TU; cetak kuitansi hanya Bendahara; cetak rapor oleh Wali Kelas untuk kelas binaannya.
- Ekspor data tersedia bagi semua role, tetapi hanya pada dataset dan field yang sudah boleh mereka lihat sesuai scope server. Ekspor tidak membuka data rahasia atau data role lain.
- Tambah dan Edit wajib menjadi izin terpisah (create dan update), bukan satu hak write.

### Status implementasi lanjutan di Preview — 27 Desember 2026

Pekerjaan lanjutan telah diterapkan pada branch `preview/role-access-audit`; bagian matriks di atas adalah snapshot audit awal, sedangkan keputusan dan status terbaru ada di bagian ini.

- **Admin dan Presensi:** role `ADMIN` sudah dikeluarkan dari daftar baca/tulis seluruh modul `presensi.*`. Penolakan tambahan di dispatcher dan helper kebijakan tetap menjadi lapisan pertahanan. Admin tidak dapat membuka modul, mengirim presensi, mengelola sesi, atau memeriksa pengajuan.
- **Payroll Kepala Sekolah:** `KEPALA_SEKOLAH` dikeluarkan dari baca `bendahara.payroll`. Dashboard Kepala Sekolah hanya menerima agregat periode berjalan (jumlah record, pembayaran selesai, total bersih), tanpa data pegawai atau rincian komponen. Bendahara tetap memiliki akses payroll lengkap.
- **Surat:** aksi `kepalatu.letter.print` memeriksa role Kepala TU, keberadaan record, jenis surat, dan status `Terbit` sebelum mengirim payload cetak.
- **Kuitansi:** aksi `bendahara.receipt.print` memeriksa role Bendahara, kuitansi, pembayaran berstatus `Terverifikasi`, relasi tagihan, identitas siswa, dan nominal sebelum mengirim payload cetak.
- **Rapor:** endpoint data rapor resmi tetap mensyaratkan role Wali Kelas dan `requireHomeroomStudent_` membatasi siswa pada kelas binaan. Pratinjau mapel Guru Mapel tetap tersedia, tetapi kontrol Unduh Word dan Cetak/Simpan PDF disembunyikan untuk mode pratinjau guru.
- **Ekspor:** CSV di halaman modul dibuat di browser dari koleksi yang sudah dimuat melalui endpoint yang memeriksa role dan cakupan data. Tidak ditemukan endpoint ekspor universal yang mengambil data lintas modul. Karena itu ekspor tidak boleh mengambil data dari sumber lain atau mengabaikan filter server; daftar/kolom ekspor mengikuti dataset yang sudah tersedia pada halaman. Ekspor BK hanya tersedia untuk daftar pembinaan/poin/peringatan; catatan konseling rahasia tidak dimasukkan ke ekspor.
- **Tambah/Edit:** `saveSIAKADRecord_` menentukan izin `create` atau `update` berdasarkan keberadaan ID. Bila kebijakan modul belum memiliki daftar khusus `create`/`update`, daftar lama `write` menjadi fallback agar kewenangan existing tidak berubah. Operasi hapus dan persetujuan tetap memakai pemeriksaan khusus masing-masing.

### Hasil verifikasi

CI terbaru pada branch Preview menjalankan pemeriksaan sintaks Code.gs, tes assignment QR, tes kebijakan role (termasuk payroll, penolakan Admin Presensi, surat/kuitansi, dan pembatasan ekspor rapor Guru Mapel), pemeriksaan fungsi ganda, build frontend, serta npm audit.

Batas bukti tetap berlaku: ini audit source + tes otomatis, bukan uji penetrasi dengan token akun sekolah pada runtime GAS. Tidak ada perubahan Production dan belum ada deployment GAS. `Code.gs` Preview perlu disalin/deploy ulang ke Web App GAS hanya setelah persetujuan eksplisit pengguna.
