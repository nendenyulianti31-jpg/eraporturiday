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
