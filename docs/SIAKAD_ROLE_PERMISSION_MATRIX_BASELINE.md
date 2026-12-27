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
| `stafftu.roomBookings` | ADMIN, STAF_TU, KEPALA_TU | ADMIN, STAF_TU | ADMIN, STAF_TU | ADMIN | Belum dipetakan | Belum terpetakan di endpoint khusus |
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
