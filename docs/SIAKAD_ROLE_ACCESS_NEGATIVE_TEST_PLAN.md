# Rencana Uji Negatif Hak Akses SIAKAD — Preview

Tanggal: 27 Desember 2026  
Branch target: `preview/role-access-audit`  
Basis pemeriksaan: `backend/Code.gs` dan hasil audit enam tindakan.  
Status: **rencana uji dan kriteria penerimaan**, bukan hasil eksekusi tes API.

## Tujuan dan aturan pengujian

Pengujian harus memanggil API langsung dengan token masing-masing akun. Menyembunyikan menu/tombol di frontend tidak dihitung sebagai bukti penolakan akses.

Untuk setiap kasus:
- Gunakan data fixture terpisah dan identitas yang jelas.
- Simpan respons HTTP/API, kode error, dan pastikan data tidak berubah setelah request ditolak.
- Jalankan kasus izin-boleh sebagai kontrol agar penolakan tidak disebabkan endpoint rusak.
- Jalankan ulang dengan akun multi-role, karena role yang digabung dapat memberi hak tambahan yang sah.
- Jangan menggunakan data konseling/keuangan siswa sungguhan untuk fixture pengujian.

## Paket A — Penolakan lintas modul untuk 13 role

Gunakan daftar role aktif berikut: `ADMIN`, `STAF_TU`, `KEPALA_TU`, `BENDAHARA`, `KEPALA_SEKOLAH`, `WAKASEK_HUBIN`, `WAKA_KURIKULUM`, `WAKA_KESISWAAN`, `KAPROG`, `GURU_MAPEL`, `WALI_KELAS`, `GURU_BK`, `SISWA`.

| Kasus | Akun uji | Permintaan langsung | Hasil yang wajib |
|---|---|---|---|
| A01 | Siswa | Baca `bk.counseling` | FORBIDDEN; tidak ada payload privat |
| A02 | Waka Kesiswaan | Baca `bk.counseling` | FORBIDDEN; poin/peringatan tetap dapat dibaca sesuai hak |
| A03 | Wali Kelas | Baca daftar siswa administrasi penuh melalui endpoint Staf TU | FORBIDDEN |
| A04 | Guru Mapel | Baca daftar GTK Staf TU | FORBIDDEN |
| A05 | Kepala Sekolah | Panggil `bendahara.students.list` dan `bendahara.gtk.list` | FORBIDDEN; akses ringkasan keuangan yang memang diizinkan tetap berfungsi |
| A06 | Kaprog | Baca data program Kaprog di luar `jurusanIds` | Record di luar program tidak muncul |
| A07 | Kaprog | Baca proposal/penempatan Hubin di luar program tanpa role Hubin | Record di luar program tidak muncul |
| A08 | Guru Mapel | Baca penugasan mentor guru lain | Record guru lain tidak muncul |
| A09 | Guru Mapel | Baca monitoring kelas/program tanpa penugasan mentor aktif | Record tersebut tidak muncul |
| A10 | Siswa | Baca materi kelas lain atau materi belum PUBLISHED | Record tidak muncul |
| A11 | Siswa | Baca pengumpulan tugas siswa lain | Record tidak muncul |
| A12 | Siswa | Baca jurnal PKL siswa lain | Record tidak muncul |
| A13 | Wali Kelas | Baca jurnal PKL kelas lain | Record kelas lain tidak muncul |
| A14 | Wali Kelas | Pratinjau rapor siswa di luar kelas binaan | FORBIDDEN |
| A15 | Guru Mapel | Pratinjau rapor siswa/Mapel di luar penugasan | FORBIDDEN |
| A16 | Guru BK | Baca data keuangan Bendahara | FORBIDDEN |
| A17 | Bendahara | Baca catatan konseling privat BK | FORBIDDEN |
| A18 | Staf TU | Baca data privat BK | FORBIDDEN |
| A19 | Siswa | Baca seluruh riwayat presensi sekolah | Hanya record milik sendiri |
| A20 | Wali Kelas | Baca presensi siswa kelas lain | Record kelas lain tidak muncul |
| A21 | Bendahara | Baca presensi siswa umum | Hanya data pegawai yang diperlukan untuk verifikasi honor |
| A22 | Waka Hubin | Baca presensi non-PKL yang tidak menjadi cakupan tugas | Record di luar cakupan tidak muncul |
| A23 | Guru Piket | Baca sesi QR guru piket lain | Hanya sesi yang dibuat sendiri dan masih memenuhi syarat |
| A24 | Staf TU | Baca audit presensi | Boleh, sesuai policy yang berlaku |
| A25 | Kepala Sekolah | Baca audit presensi | Boleh, sesuai policy yang berlaku |

Catatan: A24–A25 adalah kontrol positif untuk mencegah pengujian yang terlalu ketat menghilangkan hak baca yang memang diberikan kebijakan.

## Paket B — Tambah, Edit, Hapus dan perubahan status

| Kasus | Akun uji | Permintaan langsung | Hasil yang wajib |
|---|---|---|---|
| B01 | Siswa | Edit materi pembelajaran | FORBIDDEN |
| B02 | Siswa | Hapus materi pembelajaran | FORBIDDEN |
| B03 | Guru Mapel | Edit/hapus materi milik guru lain | FORBIDDEN |
| B04 | Guru Mapel | Hapus materi sendiri | Diizinkan hanya jika policy dan status materi mengizinkan; audit log tercatat |
| B05 | Guru Mapel | Hapus riwayat monitoring Hubin | FORBIDDEN |
| B06 | Siswa | Hapus pengajuan presensi yang sudah Disetujui/Ditolak | FORBIDDEN |
| B07 | Siswa | Hapus jurnal PKL/pengumpulan tugas melalui endpoint hapus umum | FORBIDDEN untuk non-Admin; gunakan alur koreksi yang disediakan |
| B08 | Role non-Admin | Hapus `presensi.audit` | FORBIDDEN |
| B09 | Role non-Admin | Hapus sesi QR/riwayat presensi | FORBIDDEN |
| B10 | Kaprog | Edit/hapus record Kaprog di program lain | FORBIDDEN |
| B11 | Guru Mapel | Simpan nilai/rapor siswa tanpa penugasan | FORBIDDEN |
| B12 | Wali Kelas | Edit data rapor siswa kelas lain | FORBIDDEN |
| B13 | Staf TU | Mengubah pendaftar saat status Menunggu Persetujuan Kepala TU | FORBIDDEN |
| B14 | Staf TU | Set status SPMB menjadi Disetujui atau Diterima melalui CRUD generik | FORBIDDEN |
| B15 | Staf TU | Memanggil endpoint penerimaan SPMB sebelum persetujuan | FORBIDDEN; tidak ada master siswa/arsip baru |
| B16 | Kepala TU | Menyetujui SPMB yang dibuat akun sendiri | FORBIDDEN |
| B17 | Kepala TU | Mengubah identitas/berkas pendaftar saat memberi keputusan | FORBIDDEN; hanya field keputusan yang berubah |
| B18 | Staf TU | Mengubah isi/penanggung jawab tugas Kepala TU | FORBIDDEN |
| B19 | Kepala TU | Mengubah isi/penanggung jawab tugas ketika memeriksa | FORBIDDEN; hanya Revisi/Selesai sesuai state |
| B20 | Kepala TU | Menyelesaikan tugas yang belum Menunggu Pemeriksaan | FORBIDDEN |
| B21 | Waka Kesiswaan | Review pengajuan presensi Pegawai | FORBIDDEN |
| B22 | Waka Kurikulum | Review pengajuan presensi Siswa non-PKL | FORBIDDEN |
| B23 | Waka Hubin | Review pengajuan presensi non-PKL | FORBIDDEN |
| B24 | Wali Kelas | Review pengajuan siswa kelas lain | FORBIDDEN |
| B25 | Role non-Admin | Review pengajuan milik sendiri | FORBIDDEN |
| B26 | Admin | Review pengajuan milik sendiri | **Keputusan kebijakan diperlukan**; jangan dianggap lulus/gagal sebelum keputusan sekolah |
| B27 | Role selain Admin/Staf TU | Jalankan finalisasi penerimaan SPMB | FORBIDDEN |
| B28 | Role selain Admin/Waka Kurikulum | Koreksi presensi melalui endpoint manual terbatas | FORBIDDEN |

## Paket C — Cetak, unduh dan data hasil render

Cetak/export harus diuji terpisah dari izin baca tabel. Periksa juga apakah browser sudah menerima data sebelum tombol cetak disembunyikan.

| Kasus | Akun uji | Permintaan | Hasil yang wajib |
|---|---|---|---|
| C01 | Wali Kelas | Cetak rapor siswa kelas lain dengan mengganti studentId | FORBIDDEN |
| C02 | Guru Mapel | Cetak/preview rapor tanpa assignment | FORBIDDEN |
| C03 | Role tanpa hak Bendahara | Panggil endpoint/export payroll langsung | FORBIDDEN |
| C04 | Bendahara | Cetak kuitansi payroll belum dibayar | Ditolak oleh server; tidak menghasilkan kuitansi pembayaran |
| C05 | Bendahara | Cetak slip gaji sebelum pembayaran | Boleh jika policy berlaku; dokumen harus jelas bukan bukti pembayaran |
| C06 | Role tanpa hak Staf TU | Unduh CSV data siswa/GTK administrasi | FORBIDDEN |
| C07 | Waka Kesiswaan | Ekspor catatan konseling privat | Tidak boleh ada field catatan privat di respons/export |
| C08 | Guru BK | Baca/ekspor data konseling sesuai kewenangan | Hanya data yang memang dibutuhkan; audit akses jika fitur tersedia |
| C09 | Role tanpa hak | Buka URL file dokumen siswa/GTK secara langsung | Ditolak oleh pemeriksaan akses file; URL tidak boleh menjadi bypass |

Catatan: C04, C08, dan C09 membutuhkan penelusuran endpoint pembentuk dokumen/berkas secara khusus. Status tombol UI bukan pengganti validasi server.

## Paket D — Kombinasi multi-role

Uji akun terpisah untuk setiap kombinasi berikut. Catat hak yang memang diperoleh dari role kedua; pastikan tidak terjadi bypass di luar gabungan hak yang didefinisikan.

| Kasus | Kombinasi | Pemeriksaan wajib |
|---|---|---|
| D01 | Staf TU + Kepala TU | Pembuat SPMB tidak boleh memutus pengajuannya sendiri; hak tugas tidak boleh melampaui aturan Kepala TU |
| D02 | Guru Mapel + Wali Kelas | Guru mendapat rapor hanya untuk assignment; hak Wali Kelas hanya kelas binaan |
| D03 | Guru Mapel + Kaprog | Data Hubin/Kaprog tetap terikat program dan penugasan yang sah |
| D04 | Guru Mapel + Waka Hubin | Role Hubin memberi cakupan luas hanya pada modul yang memang tercantum di policy |
| D05 | Siswa + Wali Kelas | Filter kepemilikan siswa tidak boleh menutupi hak Wali Kelas yang sah, dan sebaliknya tidak boleh membuka kelas lain |
| D06 | Bendahara + Waka Kesiswaan | Cakupan presensi harus sesuai gabungan hak kedua role; jangan bocorkan catatan konseling privat |
| D07 | Admin + role lain | Catat perilaku superuser; uji self-approval presensi sesuai keputusan sekolah |
| D08 | Kaprog multi-jurusan | Hanya program yang terdaftar aktif di `jurusanIds` yang terlihat |
| D09 | Guru BK + Wali Kelas | Akses BK tetap sesuai policy; hak Wali Kelas tidak membuka `bk.counseling` |

## Paket E — Integritas dan audit log

1. Request ditolak tidak boleh membuat, mengubah, atau menghapus record.
2. Keberhasilan create/update/delete harus mencatat aktor, waktu, modul, dan ID record bila mekanisme audit tersedia.
3. Perubahan status persetujuan harus mencatat aktor pemutus dan waktu.
4. Percobaan akses record ID milik orang lain tidak boleh mengembalikan payload parsial yang sensitif.
5. Kesalahan otorisasi tidak boleh membocorkan data sebelum pengecekan role/scope.
6. File/dokumen privat tidak boleh dapat diakses hanya dengan menebak ID atau URL.
7. Akun nonaktif, sesi kedaluwarsa, atau token yang dicabut harus ditolak sebelum dispatcher menjalankan aksi.

## Kriteria lulus keseluruhan

- Semua kasus FORBIDDEN mengembalikan penolakan konsisten dan tidak mengubah data.
- Semua filter scope membatasi hasil server, bukan hanya tabel frontend.
- Semua kontrol positif tetap berjalan.
- Tidak ada data rahasia pada payload, CSV, hasil cetak, URL file, maupun error message.
- Semua kombinasi multi-role sesuai gabungan hak yang disengaja.
- Test otomatis yang bisa direproduksi ditambahkan ke `backend/tests`; test manual API menyertakan role, action, fixture ID, hasil, dan bukti respons.
- Tidak ada deployment Production/GAS sampai hasil uji, audit regresi e-Rapor, dan perbandingan Preview–Production disetujui.

## Status pelaksanaan

- [x] Skenario negatif dan kontrol positif didokumentasikan.
- [ ] Uji otomatis untuk policy dan filter list.
- [ ] Uji integrasi endpoint dengan token 13 role.
- [ ] Uji kombinasi multi-role.
- [ ] Uji print/export dan akses file langsung.
- [ ] Uji regresi e-Rapor.
- [ ] Persetujuan hasil Preview.

**Penting:** tidak ada request uji yang dikirim ke API sekolah pada tahap dokumentasi ini. Tidak ada perubahan `backend/Code.gs`, frontend, Production, atau deployment GAS.

## Paket F — Tes berdasarkan keputusan kebijakan sekolah (27 Desember 2026)

| ID | Role / aksi | Hasil wajib |
|---|---|---|
| F01 | ADMIN — seluruh aksi Presensi Online | Ditolak; Admin bukan pengguna operasional maupun pemeriksa presensi. |
| F02 | KEPALA_SEKOLAH — ringkasan payroll | Diizinkan hanya untuk agregat/ringkasan yang ditetapkan. |
| F03 | KEPALA_SEKOLAH — rincian pegawai, slip individual, cetak payroll | Ditolak. |
| F04 | KEPALA_TU — cetak surat Terbit | Diizinkan; role lain ditolak. Surat Draft/Menunggu TTD ditolak. |
| F05 | BENDAHARA — cetak kuitansi pembayaran valid | Diizinkan setelah validasi status, tagihan, nominal, dan identitas. Role lain ditolak. |
| F06 | BENDAHARA — cetak kuitansi belum lunas/tidak cocok | Ditolak. |
| F07 | WALI_KELAS — cetak rapor kelas binaan | Diizinkan; siswa di luar kelas binaan ditolak. |
| F08 | Role selain WALI_KELAS — jalur cetak rapor Wali Kelas | Ditolak kecuali ada endpoint/role khusus lain yang disetujui terpisah. |
| F09 | Semua 13 role — ekspor dataset dalam hak baca masing-masing | Diizinkan; baris/kolom di luar scope dan field sensitif tetap ditolak/dikeluarkan. |
| F10 | Role tanpa create — membuat record baru | Ditolak meskipun memiliki update. |
| F11 | Role tanpa update — mengubah record lama | Ditolak meskipun memiliki create. |
