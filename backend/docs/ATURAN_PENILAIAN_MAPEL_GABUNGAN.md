# Aturan Penilaian dan Penggabungan Mata Pelajaran

Dokumen ini mencatat ketentuan implementasi penilaian yang berlaku pada backend e-Rapor.

## 1. Komponen Nilai

Setiap mata pelajaran dinilai melalui empat komponen:
- Formatif: rata-rata asesmen pada setiap TP dihitung terlebih dahulu, kemudian rata-rata dari seluruh nilai rata-rata TP.
- Sumatif: rata-rata seluruh nilai ulangan harian.
- ASTS: satu nilai untuk setiap siswa dan mata pelajaran sumber.
- ASAS: satu nilai untuk setiap siswa dan mata pelajaran sumber.

Nilai akhir dihitung dengan rumus:

`Nilai Akhir = (Formatif + Sumatif + ASTS + ASAS) / 4`

Setiap komponen memiliki porsi 25%. Perhitungan mempertahankan presisi penuh; pembulatan dua angka desimal hanya dilakukan ketika nilai disajikan.

Bobot lama pada sheet Pengaturan dan Mapel dipertahankan untuk kompatibilitas data historis, tetapi tidak lagi menjadi dasar perhitungan nilai akhir.

## 2. Kelompok Mata Pelajaran Kelas X

Penggabungan hanya berlaku bila tingkat kelas adalah `X`. Kelas XI dan XII tetap menampilkan nilai tiap mata pelajaran sumber secara terpisah.

| Cakupan | Nama mata pelajaran rapor | Mata pelajaran sumber |
| --- | --- | --- |
| Semua program kelas X | PIPAS | Kimia + Fisika |
| X RPL (kode jurusan RPL/PPLG) | Dasar-dasar Pemrograman Perangkat Lunak dan Gim | Pemrograman Dasar + Sistem Komputer |
| X TKR | Dasar-dasar Teknik Kendaraan Ringan | Teknik Dasar Otomotif + Gambar Teknik Otomotif + Pekerjaan Dasar Teknik Otomotif |
| X TPM | Dasar-dasar Teknik Mesin | PDTM + DPTM + GTM |

Identifikasi mata pelajaran sumber dilakukan dengan mencocokkan kode atau nama mata pelajaran pada master `Mapel`. Untuk mapel yang memiliki `jurusanId`, master milik jurusan kelas lebih diprioritaskan daripada master umum. Sumber yang tidak ditemukan atau ambigu akan menghasilkan error data agar rapor tidak diam-diam menampilkan hasil yang keliru.

## 3. Rumus Nilai Gabungan

Untuk tiap kelompok, sistem menghitung empat komponen gabungan secara terpisah:
- Formatif gabungan = rata-rata nilai formatif semua mata pelajaran sumber.
- Sumatif gabungan = rata-rata nilai sumatif semua mata pelajaran sumber.
- ASTS gabungan = rata-rata nilai ASTS semua mata pelajaran sumber.
- ASAS gabungan = rata-rata nilai ASAS semua mata pelajaran sumber.

Nilai akhir gabungan adalah rata-rata empat komponen gabungan tersebut. Nilai mentah asesmen dari mata pelajaran yang berbeda tidak digabung menjadi satu kumpulan nilai.

Contoh PIPAS:
- Kimia: Formatif 86, Sumatif 85, ASTS 80, ASAS 90.
- Fisika: Formatif 80, Sumatif 90, ASTS 85, ASAS 95.
- Komponen gabungan: Formatif 83, Sumatif 87,5, ASTS 82,5, ASAS 92,5.
- Nilai akhir: 86,375 (disajikan sebagai 86,38).

## 4. Status Kesiapan dan Deskripsi

Kelompok gabungan baru disajikan sebagai satu baris FINAL pada rapor jika seluruh mata pelajaran sumber untuk siswa, kelas, tahun ajaran, dan semester yang sama sudah berstatus FINAL serta keempat komponen setiap sumber terisi.

Jika ada satu sumber yang belum FINAL atau ada komponen kosong, baris gabungan tidak disajikan. Nilai sumber tetap disimpan dan tetap dikelola oleh guru masing-masing; tidak ada tindakan finalisasi kedua untuk nilai gabungan.

Deskripsi gabungan dibentuk otomatis dari deskripsi semua mata pelajaran sumber, disertai nama sumber. Kalimat identik dideduplikasi tanpa menghilangkan sumber yang menyampaikan deskripsi tersebut.

## 5. Kompatibilitas Data dan Rapor

Kolom lama `NilaiAsesmen.asatScore` tetap dipakai sebagai penyimpanan nilai ASTS agar data historis tidak perlu dipindahkan. Label dan keterangan aplikasi menyebutnya ASTS; properti API lama dapat tetap menggunakan nama `asatScore` selama masa kompatibilitas.

Penggabungan dilakukan pada objek data rapor, bukan dengan menghapus atau menggabungkan baris nilai sumber di Google Sheets. Komponen dan tata letak cetak rapor tidak diubah.


## 6. KKM dan Deskripsi Kompetensi Otomatis

KKM diatur oleh Administrator pada setiap data mata pelajaran sumber (rentang 0–100), karena batas ketuntasan dapat berbeda antar mata pelajaran. Nilai rata-rata formatif setiap TP dibandingkan dengan KKM mata pelajaran tersebut:
- Nilai TP sama dengan atau lebih besar dari KKM masuk ke **Menunjukkan Penguasaan**.
- Nilai TP di bawah KKM masuk ke **Perlu Bimbingan**.

Pada mata pelajaran gabungan, sistem menggabungkan kedua kategori secara terpisah dari seluruh mata pelajaran sumber, dengan menghindari kalimat TP yang identik. Guru tetap mengelola TP dan nilai formatif pada mata pelajarannya masing-masing. Jika KKM suatu mata pelajaran sumber belum diatur, rapor tidak dibuat sampai Administrator melengkapinya. Layout cetak rapor tetap menggunakan komponen yang sudah ada.
