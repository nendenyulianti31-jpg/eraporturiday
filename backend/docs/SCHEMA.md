# Skema database Google Sheets

Database e-Rapor memakai satu Google Spreadsheet dengan 14 sheet. Baris pertama setiap sheet adalah header. Nama dan urutan kolom di bawah harus sama persis dengan `SCHEMAS` pada `Code.gs`.

Konvensi tipe:

- `string`: teks biasa.
- `boolean`: nilai TRUE/FALSE di Google Sheets.
- `number`: angka tanpa pemisah ribuan.
- `date`: tanggal `YYYY-MM-DD`.
- `datetime`: waktu ISO-8601, misalnya `2026-12-10T08:00:00.000Z`.
- `JSON string`: string yang isinya JSON valid, dipakai untuk array atau nilai konfigurasi.
- Kolom bertanda `nullable` boleh kosong.

## Daftar sheet, kolom, tipe, dan primary key

### 1. Pengaturan

| Kolom | Tipe | Keterangan |
|---|---|---|
| `settingKey` | string | **PK**; nama pengaturan, misalnya `activeAcademicYear`, `activeSemester`, `schoolName`, `lock:2026/2027:GANJIL`. |
| `settingValue` | JSON string | Nilai pengaturan yang diserialisasi dengan `JSON.stringify`. |
| `settingType` | string | `STRING`, `JSON`, atau `BOOLEAN`. |
| `updatedAt` | datetime | Waktu perubahan terakhir. |
| `updatedBy` | string | User ID atau `SYSTEM`. |

Kunci konfigurasi sekolah: `academicYears` (daftar tahun ajaran), `activeAcademicYear`, `activeSemester`, `schoolName`, `schoolAddress`, `principalName`, `principalNip`, `schoolLogoUrl`. Kunci penguncian semester menggunakan pola `lock:{tahunAjaran}:{GANJIL|GENAP}`.

### 2. Users

| Kolom | Tipe | Keterangan |
|---|---|---|
| `userId` | string | **PK**, UUID. |
| `username` | string | Username login, unik dan disimpan huruf kecil. |
| `fullName` | string | Nama pengguna. |
| `roles` | JSON string | Array berisi satu atau beberapa dari `ADMIN`, `GURU_MAPEL`, `WALI_KELAS`. |
| `passwordSalt` | string | Salt acak dalam format hex. |
| `passwordHash` | string | Hasil PBKDF2-HMAC-SHA256; bukan password asli. |
| `passwordAlgorithm` | string | Parameter algoritma, iterasi, dan panjang kunci. |
| `isActive` | boolean | Status akun. |
| `mustChangePassword` | boolean | Penanda password sementara dari seed/reset. |
| `createdAt` | datetime | Waktu pembuatan. |
| `updatedAt` | datetime | Waktu perubahan terakhir. |

### 3. Jurusan

| Kolom | Tipe | Keterangan |
|---|---|---|
| `jurusanId` | string | **PK**, UUID. |
| `code` | string | Kode jurusan, unik; contoh `RPL`, `TKR`, `TPM`. |
| `name` | string | Nama lengkap jurusan. |
| `isActive` | boolean | Status jurusan. |
| `createdAt` | datetime | Waktu pembuatan. |
| `updatedAt` | datetime | Waktu perubahan terakhir. |

### 4. Kelas

| Kolom | Tipe | Keterangan |
|---|---|---|
| `classId` | string | **PK**, UUID. |
| `className` | string | Nama kelas, misalnya `X RPL 1`. |
| `jurusanId` | string | FK ke `Jurusan.jurusanId`. |
| `tingkat` | string | `X`, `XI`, atau `XII`. |
| `academicYear` | string | Tahun ajaran kelas, misalnya `2026/2027`. |
| `homeroomTeacherId` | string | FK ke `Users.userId` dengan role `WALI_KELAS`; nullable. |
| `isActive` | boolean | Status kelas. |
| `createdAt` | datetime | Waktu pembuatan. |
| `updatedAt` | datetime | Waktu perubahan terakhir. |

### 5. Siswa

| Kolom | Tipe | Keterangan |
|---|---|---|
| `studentId` | string | **PK**, UUID. |
| `nis` | string | NIS, unik. |
| `nisn` | string | NISN; nullable. |
| `fullName` | string | Nama lengkap siswa. |
| `gender` | string | `L` atau `P`. |
| `birthPlace` | string | Tempat lahir; nullable. |
| `birthDate` | date | Tanggal lahir; nullable. |
| `address` | string | Alamat; nullable. |
| `classId` | string | FK ke `Kelas.classId`. |
| `enrollmentYear` | string | Tahun masuk; nullable. |
| `isActive` | boolean | Status siswa. |
| `createdAt` | datetime | Waktu pembuatan. |
| `updatedAt` | datetime | Waktu perubahan terakhir. |

### 6. Mapel

| Kolom | Tipe | Keterangan |
|---|---|---|
| `subjectId` | string | **PK**, UUID. |
| `code` | string | Kode mapel, unik. |
| `subjectName` | string | Nama mata pelajaran. |
| `subjectGroup` | string | `UMUM`, `DASAR_PROGRAM_KEAHLIAN`, atau `KONSENTRASI_KEAHLIAN`. |
| `jurusanId` | string | FK ke `Jurusan.jurusanId`; nullable untuk mapel umum lintas jurusan. |
| `formativeWeight` | number | Kolom kompatibilitas data lama; tidak dipakai untuk menghitung nilai akhir saat ini. |
| `summativeWeight` | number | Kolom kompatibilitas data lama; tidak dipakai untuk menghitung nilai akhir saat ini. |
| `isActive` | boolean | Status mapel. |
| `createdAt` | datetime | Waktu pembuatan. |
| `updatedAt` | datetime | Waktu perubahan terakhir. |

### 7. Pengampu

| Kolom | Tipe | Keterangan |
|---|---|---|
| `assignmentId` | string | **PK**, UUID. |
| `teacherId` | string | FK ke `Users.userId` dengan role `GURU_MAPEL`. |
| `subjectId` | string | FK ke `Mapel.subjectId`. |
| `classId` | string | FK ke `Kelas.classId`. |
| `academicYear` | string | Tahun ajaran penugasan. |
| `semester` | string | `GANJIL` atau `GENAP`. |
| `createdAt` | datetime | Waktu penugasan. |
| `createdBy` | string | User ID admin pembuat penugasan. |

Kunci unik bisnis: `subjectId + classId + academicYear + semester`.

### 8. Nilai

| Kolom | Tipe | Keterangan |
|---|---|---|
| `gradeId` | string | **PK**, UUID. |
| `studentId` | string | FK ke `Siswa.studentId`. |
| `subjectId` | string | FK ke `Mapel.subjectId`. |
| `classId` | string | FK ke `Kelas.classId`. |
| `teacherId` | string | FK ke `Users.userId`, guru pemilik draft/finalisasi. |
| `academicYear` | string | Tahun ajaran nilai. |
| `semester` | string | `GANJIL` atau `GENAP`. |
| `formativeScores` | JSON string | Array nilai formatif 0–100. |
| `summativeScores` | JSON string | Array nilai sumatif 0–100. |
| `formativeAverage` | number | Rata-rata formatif; nullable selama belum diisi. |
| `summativeAverage` | number | Rata-rata sumatif; nullable selama belum diisi. |
| `finalScore` | number | Rata-rata Formatif, Sumatif, ASTS, dan ASAS dengan porsi sama 25%; nullable jika salah satu komponen belum ada. |
| `achievementDescription` | string | Deskripsi capaian otomatis atau manual. |
| `descriptionSource` | string | `AUTO` atau `MANUAL`. |
| `status` | string | `DRAFT` atau `FINAL`. |
| `finalizedAt` | datetime | Waktu finalisasi; nullable. |
| `finalizedBy` | string | User ID guru yang finalisasi; nullable. |
| `createdAt` | datetime | Waktu pembuatan. |
| `updatedAt` | datetime | Waktu perubahan terakhir. |
| `updatedBy` | string | User ID guru terakhir yang menyimpan draft. |

Kunci unik bisnis: `studentId + subjectId + classId + academicYear + semester`.

### 9. TemplateCP

| Kolom | Tipe | Keterangan |
|---|---|---|
| `templateId` | string | **PK**, UUID. |
| `subjectId` | string | FK ke `Mapel.subjectId`; nullable untuk template kelompok umum. |
| `subjectGroup` | string | Kelompok mapel atau `ALL` jika berlaku untuk semua kelompok. |
| `minScore` | number | Batas nilai minimum, inklusif. |
| `maxScore` | number | Batas nilai maksimum, inklusif. |
| `description` | string | Template; placeholder yang didukung: `{subjectName}` dan `{score}`. |
| `isActive` | boolean | Status template. |
| `createdAt` | datetime | Waktu pembuatan. |
| `updatedAt` | datetime | Waktu perubahan terakhir. |

Template spesifik mapel dipilih lebih dahulu; jika tidak ada, sistem mencari template kelompok atau `ALL`.

### 10. Absensi

| Kolom | Tipe | Keterangan |
|---|---|---|
| `attendanceId` | string | **PK**, UUID. |
| `studentId` | string | FK ke `Siswa.studentId`. |
| `classId` | string | FK ke `Kelas.classId`. |
| `academicYear` | string | Tahun ajaran. |
| `semester` | string | `GANJIL` atau `GENAP`. |
| `sakitDays` | number | Jumlah hari sakit, 0–366. |
| `izinDays` | number | Jumlah hari izin, 0–366. |
| `alphaDays` | number | Jumlah hari alpa, 0–366. |
| `updatedAt` | datetime | Waktu perubahan terakhir. |
| `updatedBy` | string | User ID wali kelas. |

Kunci unik bisnis: `studentId + academicYear + semester`.

### 11. Ekskul

| Kolom | Tipe | Keterangan |
|---|---|---|
| `extracurricularId` | string | **PK**, UUID. |
| `studentId` | string | FK ke `Siswa.studentId`. |
| `classId` | string | FK ke `Kelas.classId`. |
| `academicYear` | string | Tahun ajaran. |
| `semester` | string | `GANJIL` atau `GENAP`. |
| `activityName` | string | Nama kegiatan ekstrakurikuler. |
| `achievement` | string | Predikat atau pencapaian; nullable. |
| `description` | string | Keterangan; nullable. |
| `createdAt` | datetime | Waktu pembuatan. |
| `updatedAt` | datetime | Waktu perubahan terakhir. |
| `createdBy` | string | User ID wali kelas pembuat. |

### 12. P5

| Kolom | Tipe | Keterangan |
|---|---|---|
| `p5Id` | string | **PK**, UUID. |
| `studentId` | string | FK ke `Siswa.studentId`. |
| `classId` | string | FK ke `Kelas.classId`. |
| `academicYear` | string | Tahun ajaran. |
| `semester` | string | `GANJIL` atau `GENAP`. |
| `theme` | string | Tema projek. |
| `dimension` | string | Dimensi profil yang dinilai. |
| `achievementLevel` | string | Tingkat capaian. |
| `description` | string | Deskripsi capaian; nullable. |
| `createdAt` | datetime | Waktu pembuatan. |
| `updatedAt` | datetime | Waktu perubahan terakhir. |
| `createdBy` | string | User ID wali kelas pembuat. |

### 13. CatatanWali

| Kolom | Tipe | Keterangan |
|---|---|---|
| `noteId` | string | **PK**, UUID. |
| `studentId` | string | FK ke `Siswa.studentId`. |
| `classId` | string | FK ke `Kelas.classId`. |
| `academicYear` | string | Tahun ajaran. |
| `semester` | string | `GANJIL` atau `GENAP`. |
| `homeroomTeacherId` | string | FK ke `Users.userId` dengan role `WALI_KELAS`. |
| `note` | string | Catatan wali kelas. |
| `createdAt` | datetime | Waktu pembuatan. |
| `updatedAt` | datetime | Waktu perubahan terakhir. |

Kunci unik bisnis: `studentId + academicYear + semester`.

### 14. Log

| Kolom | Tipe | Keterangan |
|---|---|---|
| `logId` | string | **PK**, UUID. |
| `actorUserId` | string | User ID pelaku atau `SYSTEM`. |
| `action` | string | Nama tindakan. |
| `entity` | string | Nama sheet/entitas terkait. |
| `entityId` | string | ID data terkait; nullable. |
| `detailsJson` | JSON string | Detail audit tanpa password/token. |
| `createdAt` | datetime | Waktu kejadian. |

## Relasi penting

- `Kelas.jurusanId → Jurusan.jurusanId`.
- `Kelas.homeroomTeacherId → Users.userId`.
- `Siswa.classId → Kelas.classId`.
- `Mapel.jurusanId → Jurusan.jurusanId` (opsional).
- `Pengampu.teacherId → Users.userId`, `Pengampu.subjectId → Mapel.subjectId`, `Pengampu.classId → Kelas.classId`.
- `Nilai.studentId → Siswa.studentId`, `Nilai.subjectId → Mapel.subjectId`, `Nilai.classId → Kelas.classId`, `Nilai.teacherId → Users.userId`.
- `TemplateCP.subjectId → Mapel.subjectId` (opsional).
- `Absensi`, `Ekskul`, `P5`, dan `CatatanWali` mengacu pada siswa dan kelas.

Token sesi disimpan pada `CacheService` dengan kunci hash dari token, bukan pada sheet. Spreadsheet tetap menjadi satu-satunya database permanen.