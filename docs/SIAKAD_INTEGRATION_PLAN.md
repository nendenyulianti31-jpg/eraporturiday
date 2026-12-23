# Rencana Integrasi Lintas-Role SIAKAD SMK Tutwuri Handayani

Status: rancangan teknis untuk branch preview `feature/presensi-digital-preview`  
Batas perubahan: tidak mengubah deployment produksi dan tidak menerapkan perubahan ke project Apps Script/GAS aktif.

## 1. Keputusan arsitektur

SIAKAD diperlakukan sebagai **satu sistem dengan satu sumber data permanen**, bukan kumpulan halaman yang menyimpan salinan data masing-masing.

- Google Apps Script (GAS) menjadi API dan lapisan otorisasi; Google Sheets tetap menjadi database permanen sesuai arsitektur e-Rapor yang sudah ada.
- Semua halaman role membaca dan menulis entitas bersama melalui API yang sama. `localStorage` hanya boleh dipakai untuk preferensi UI atau draft sementara, bukan sumber data operasional.
- Data master memakai ID stabil: `studentId`, `userId`, `classId`, `jurusanId`, `subjectId`, dan `assignmentId`. Nama siswa/kelas/guru tidak boleh menjadi kunci relasi.
- Perubahan lintas-role muncul saat role lain memuat ulang / menyegarkan data dari server; data tidak disalin manual antarhalaman.
- Setiap operasi tulis divalidasi di GAS berdasarkan role, kepemilikan kelas/penugasan, status akun, periode aktif, dan aturan bisnis.
- Perubahan penting dicatat ke audit log. Data rahasia BK, data keuangan, dan data pribadi hanya dikembalikan kepada role yang berwenang.
- Admin tetap satu role `ADMIN` (Admin Sistem / Super Admin / Operator Dapodik). Tidak ada role akun Operator Dapodik terpisah.

## 2. Kondisi implementasi yang ditemukan

Backend saat ini sudah mempunyai autentikasi, pemeriksaan role di server, CRUD master Admin, penugasan Guru, nilai, dan modul Wali Kelas. Database e-Rapor saat ini berisi 14 sheet inti: Pengaturan, Users, Jurusan, Kelas, Siswa, Mapel, Pengampu, Nilai, TemplateCP, Absensi, Ekskul, P5, CatatanWali, dan Log.

Sementara itu, beberapa halaman SIAKAD baru (mis. Bendahara, TU, Waka Kurikulum/Kesiswaan, Hubin/Kaprog, BK, dan beberapa halaman presensi) masih menggunakan data contoh, state komponen, atau penyimpanan browser lokal. Karena itu, halaman-halaman tersebut belum saling bertukar data operasional lintas akun/perangkat.

Penting: membuat menu atau menampilkan angka contoh bukan integrasi. Suatu fitur baru dianggap terintegrasi setelah baca/tulis menggunakan API bersama dan diuji dari dua role berbeda.

## 3. Alur data lintas-role

| Data / proses | Role sumber atau pengelola | Role yang memakai hasilnya |
|---|---|---|
| Identitas sekolah, tahun ajaran, semester, jurusan, kelas, siswa, akun dan penugasan | Admin; TU untuk pekerjaan administrasi sesuai kewenangan | Semua role sesuai hak akses |
| Tarik/pemetaan data Dapodik | Admin (Operator Dapodik) | Admin, TU, Waka Kurikulum; data master yang disetujui dipakai modul lain |
| Jadwal KBM, ruang/bengkel, pembagian jam dan kalender | Waka Kurikulum | Guru, Siswa, Wali Kelas, Kepala Sekolah, Kaprog sesuai lingkup |
| Materi, tugas, jurnal mengajar, nilai dan finalisasi | Guru Mapel/Produktif | Siswa (materi/tugas/nilai yang boleh dilihat), Wali Kelas, Waka Kurikulum, Kepala Sekolah (monitoring) |
| Presensi siswa dan pegawai | Siswa/Guru/Pegawai melakukan presensi; Waka Kurikulum mengatur QR/aturan; Guru Piket mengelola QR siswa | Wali Kelas, Waka Kesiswaan, Waka Kurikulum, Kepala Sekolah |
| Tarif, tagihan, pembayaran, verifikasi dan kuitansi | Bendahara | Siswa melihat tagihan/status/kuitansi miliknya; Kepala Sekolah melihat laporan agregat; Admin sesuai kewenangan |
| Mutasi siswa, surat, arsip, inventaris dan verifikasi PPDB/SPMB | TU | Admin, Waka terkait, Kaprog, Guru/Wali sesuai informasi yang diperlukan |
| Kedisiplinan dan ekstrakurikuler | Waka Kesiswaan | BK, Wali Kelas, Kepala Sekolah dengan tampilan sesuai kewenangan |
| Pembinaan dan konseling | BK | Catatan pembinaan terbatas dapat dikoordinasikan kepada pihak berwenang; isi konseling rahasia tidak dibuka ke role lain |
| Mitra, MoU/PKS, penempatan dan monitoring PKL, BKK, Job Fair, TeFa | Waka Hubin dan Kaprog sesuai lingkup | Guru pembimbing, Wali Kelas, Siswa, Waka/Kepala Sekolah melalui ringkasan berwenang |
| Bengkel/lab dan aset | Kaprog mengelola kebutuhan operasional; TU mengelola inventaris induk | Kaprog, TU, Kepala Sekolah |
| Persetujuan dokumen dan monitoring sekolah | Kepala Sekolah | TU dan role pengaju melihat status/hasil sesuai akses |

## 4. Kunci integrasi dan aturan data

1. **Siswa:** setiap modul memakai `studentId`; NIS menjadi identitas sekolah dan NISN sebagai atribut pencocokan Dapodik, bukan foreign key.
2. **Pegawai/guru:** memakai `userId` yang sama dengan akun pengguna. Profil PTK dan relasi penugasan menyimpan `userId`.
3. **Kelas:** semua modul yang berhubungan dengan kelas memakai `classId`; penempatan siswa harus konsisten dengan tahun ajaran.
4. **Akademik:** jadwal, penugasan, jurnal, materi, tugas, nilai, dan rapor merujuk ke `classId`, `subjectId`, `teacherId`, `academicYear`, dan `semester`.
5. **Keuangan:** tagihan dan pembayaran memakai `studentId` serta `billId`; perubahan status pembayaran harus atomik secara bisnis dan punya jejak audit.
6. **Presensi:** satu record per orang/peristiwa dengan tanggal, sesi, sumber QR/GPS/manual, status verifikasi, dan petugas; koreksi menyimpan alasan serta nilai sebelum/sesudah.
7. **PKL:** penempatan menghubungkan `studentId`, `classId`, `programId`, mitra, guru pembimbing, dan periode; jurnal/nilai PKL mengacu pada ID penempatan.
8. **Privasi:** data konseling BK, bukti pembayaran, dokumen identitas, dan dokumentasi siswa menggunakan pemeriksaan akses khusus. Role pimpinan hanya menerima agregat bila tidak perlu melihat detail pribadi.

## 5. Sheet baru yang direncanakan

Penambahan dilakukan secara aditif; sheet dan header 14 tabel e-Rapor yang sudah ada tidak diubah atau dihapus.

- Organisasi dan jadwal: `PTKProfile`, `JadwalKBM`, `RuangBengkel`, `KalenderAkademik`, `PembagianJam`.
- Pembelajaran: `JurnalGuru`, `Materi`, `Tugas`, `PengumpulanTugas`.
- Presensi: `PresensiSessions`, `PresensiEvents`, `PresensiRules`, `PiketAssignments`, `PresensiCorrections`.
- Keuangan: `Tarif`, `Tagihan`, `Pembayaran`, `Kuitansi`.
- Kesiswaan/BK: `PelanggaranPrestasi`, `PembinaanBK`, `KonselingBK`, `SuratPeringatan`, `KeanggotaanEkskul`.
- TU dan sekolah: `MutasiSiswa`, `SuratMasukKeluar`, `Inventaris`, `PPDBPendaftar`, `DokumenPersetujuan`.
- Hubin/PKL/TeFa: `MitraDUDI`, `MoUPKS`, `PenempatanPKL`, `JurnalPKL`, `NilaiPKL`, `GuruTamu`, `JobFair`, `TeFaProduksi`.
- Sistem: `Notifikasi`, `IntegrationEvents` (opsional setelah kebutuhan event terukur).

Nama dan kolom final setiap sheet harus diputuskan melalui kontrak skema sebelum endpoint ditulis. Daftar di atas adalah rancangan, bukan sheet yang sudah dibuat.

## 6. Kontrak API yang dibutuhkan

Semua operasi melewati router GAS `doPost` yang sudah ada. Tambahan endpoint dikelompokkan per domain, misalnya:

- `master.*`: data referensi lintas role, dengan read scope yang sesuai.
- `schedule.*`, `calendar.*`: jadwal, ruang, beban mengajar, dan agenda.
- `learning.*`: jurnal, materi, tugas, dan pengumpulan.
- `attendance.*`: sesi, event presensi, monitoring, persetujuan, dan koreksi.
- `finance.*`: tarif, tagihan, pembayaran, verifikasi, kuitansi, laporan.
- `studentAffairs.*` / `counseling.*`: disiplin, pembinaan, konseling dan akses rahasia terpisah.
- `pkl.*`, `hubin.*`, `tefa.*`: mitra, penempatan, jurnal, penilaian, kerja sama, produksi.
- `tu.*`, `approval.*`: mutasi, surat, inventaris, PPDB, persetujuan dokumen.
- `notification.*`: inbox notifikasi untuk penerima yang berwenang.

Nama endpoint di atas masih rancangan. Implementasi harus menambah pemeriksaan role dan kepemilikan di GAS; menyembunyikan menu frontend saja tidak cukup.

## 7. Urutan pengerjaan dan uji lintas-role

1. **Fondasi bersama:** finalisasi skema dan ID master, tambah helper validasi/otorisasi/audit di GAS, serta kontrak API. Jangan migrasi besar dan jangan ubah sheet lama.
2. **Data sekolah dan akademik:** Admin/TU → siswa/kelas/PTK → Waka Kurikulum → guru → siswa/Wali Kelas.
3. **Presensi:** aturan dan QR oleh Waka Kurikulum/Guru Piket → event presensi → monitoring Wali/Waka Kesiswaan/Kepala Sekolah.
4. **Keuangan:** Bendahara membuat tarif/tagihan → siswa melihat tagihan → pembayaran → Bendahara verifikasi → kuitansi → laporan Kepala Sekolah.
5. **Kesiswaan dan BK:** Waka Kesiswaan mencatat tindak lanjut → BK/Wali menerima informasi terbatas; data konseling tetap rahasia.
6. **Hubin/PKL/TeFa:** Hubin/Kaprog mengelola mitra dan penempatan → guru pembimbing mencatat jurnal → Wali menilai/mengambil hasil → siswa melihat status.
7. **TU, aset, persetujuan dan laporan pimpinan:** semua status mengalir ke pihak terkait dan audit log.

Uji penerimaan minimum untuk setiap alur:
- Perubahan dibuat oleh role A, kemudian dibaca role B pada akun/perangkat lain setelah memuat ulang data.
- Role tanpa kewenangan menerima penolakan dari GAS (bukan sekadar menu disembunyikan).
- Perubahan terekam dengan aktor, waktu, entitas, ID data, dan alasan bila relevan.
- Data yang sudah ada tetap terbaca; tidak ada duplikasi jika tombol diklik ulang.
- Kondisi gagal/offline ditampilkan jujur dan tidak mengklaim data berhasil tersimpan.

## 8. Batas rilis

- Semua pekerjaan berikutnya dilakukan pada branch preview dan deployment Preview Vercel.
- Tidak membuat deployment produksi, tidak mengganti alias production, dan tidak menjalankan deploy GAS dari percakapan ini.
- Data preview harus diberi label simulasi sampai API GAS yang berwenang benar-benar digunakan.
- Integrasi dianggap siap produksi hanya setelah skema, endpoint, pembatasan akses, uji dua role lintas perangkat, backup, dan persetujuan sekolah selesai.
