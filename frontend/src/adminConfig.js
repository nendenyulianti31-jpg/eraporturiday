export const ADMIN_NAV = [
  { id: 'overview', label: 'Ringkasan', icon: 'LayoutDashboard' },
  { id: 'settings', label: 'Sekolah & Periode', icon: 'Settings2' },
  { id: 'users', label: 'Pengguna & Guru', icon: 'Users' },
  { id: 'switch', label: 'Tukar Akses', icon: 'KeyRound' },
  { id: 'Jurusan', label: 'Jurusan', icon: 'GraduationCap' },
  { id: 'Kelas', label: 'Kelas & Wali', icon: 'School' },
  { id: 'Siswa', label: 'Siswa', icon: 'ContactRound' },
  { id: 'Mapel', label: 'Mata Pelajaran', icon: 'BookOpen' },
  { id: 'Pengampu', label: 'Penugasan', icon: 'ClipboardList' },
  { id: 'elective', label: 'Mapel Pilihan', icon: 'Users' },
  { id: 'TemplateCP', label: 'Template Capaian', icon: 'FileText' },
  { id: 'lock', label: 'Kunci Semester', icon: 'Lock' }
];

export const ENTITY_CONFIG = {
  Jurusan: {
    title: 'Data jurusan', description: 'Kelola program keahlian yang tersedia di sekolah.', key: 'jurusanId',
    columns: ['code', 'name', 'isActive'],
    fields: [
      { name: 'code', label: 'Kode jurusan', required: true },
      { name: 'name', label: 'Nama jurusan', required: true },
      { name: 'isActive', label: 'Status aktif', type: 'checkbox', defaultValue: true }
    ]
  },
  Kelas: {
    title: 'Data kelas', description: 'Atur rombongan belajar, jurusan, dan wali kelas.', key: 'classId',
    columns: ['className', 'jurusanId', 'tingkat', 'academicYear', 'homeroomTeacherId', 'isActive'],
    fields: [
      { name: 'className', label: 'Nama kelas', required: true },
      { name: 'jurusanId', label: 'Jurusan', type: 'select', source: 'jurusanWithAll', required: true },
      { name: 'tingkat', label: 'Tingkat', type: 'select', options: [{ value: 'X', label: 'X' }, { value: 'XI', label: 'XI' }, { value: 'XII', label: 'XII' }], required: true },
      { name: 'academicYear', label: 'Tahun ajaran', type: 'select', required: true, source: 'academicYear' },
      { name: 'homeroomTeacherId', label: 'Wali kelas', type: 'select', source: 'homeroomTeachers', allowEmpty: true },
      { name: 'isActive', label: 'Status aktif', type: 'checkbox', defaultValue: true }
    ]
  },
  Siswa: {
    title: 'Data siswa', description: 'Kelola identitas dan penempatan siswa pada kelas.', key: 'studentId',
    columns: ['nis', 'fullName', 'gender', 'classId', 'enrollmentYear', 'isActive'],
    fields: [
      { name: 'nis', label: 'NIS', required: true },
      { name: 'nisn', label: 'NISN' },
      { name: 'fullName', label: 'Nama lengkap', required: true },
      { name: 'gender', label: 'Jenis kelamin', type: 'select', options: [{ value: 'L', label: 'Laki-laki' }, { value: 'P', label: 'Perempuan' }], required: true },
      { name: 'birthPlace', label: 'Tempat lahir' },
      { name: 'birthDate', label: 'Tanggal lahir', type: 'date' },
      { name: 'address', label: 'Alamat', type: 'textarea' },
      { name: 'classId', label: 'Kelas', type: 'select', source: 'classes', required: true },
      { name: 'enrollmentYear', label: 'Tahun masuk' },
      { name: 'isActive', label: 'Status aktif', type: 'checkbox', defaultValue: true }
    ]
  },
  Mapel: {
    title: 'Mata pelajaran', description: 'Kelompokkan mata pelajaran sesuai struktur kurikulum sekolah.', key: 'subjectId',
    columns: ['code', 'subjectName', 'kkm', 'subjectGroup', 'subjectType', 'jurusanId', 'isActive'],
    fields: [
      { name: 'code', label: 'Kode mapel', required: true },
      { name: 'subjectName', label: 'Nama mata pelajaran', required: true },
      { name: 'kkm', label: 'KKM / Batas ketuntasan', type: 'number', min: 0, max: 100, required: true },
      { name: 'subjectGroup', label: 'Kelompok mapel rapor', type: 'select', options: [{ value: 'UMUM', label: 'A. Umum' }, { value: 'KEJURUAN', label: 'B. Kejuruan' }, { value: 'PILIHAN', label: 'C. Mata Pelajaran Pilihan' }, { value: 'MUATAN_LOKAL', label: 'D. Muatan Lokal' }], required: true },
      { name: 'jurusanId', label: 'Jurusan (opsional)', type: 'select', source: 'jurusanWithAll', allowEmpty: true },
      { name: 'isActive', label: 'Status aktif', type: 'checkbox', defaultValue: true }
    ]
  },
  Pengampu: {
    title: 'Penugasan guru', description: 'Pasangkan guru mapel dengan kelas dan semester.', key: 'assignmentId',
    columns: ['teacherId', 'subjectId', 'classId', 'academicYear', 'semester'],
    fields: [
      { name: 'teacherId', label: 'Guru mata pelajaran', type: 'select', source: 'teachers', required: true },
      { name: 'classId', label: 'Kelas', type: 'select', source: 'classes', required: true },
      { name: 'academicYear', label: 'Tahun ajaran', type: 'select', source: 'academicYear', required: true },
      { name: 'semester', label: 'Semester', type: 'select', options: [{ value: 'GANJIL', label: 'Ganjil' }, { value: 'GENAP', label: 'Genap' }], required: true },
      { name: 'subjectId', label: 'Mata pelajaran', type: 'select', source: 'subjects', required: true, filterBy: 'classId', matchBy: 'jurusanId' }
    ]
  },
  TemplateCP: {
    title: 'Template capaian pembelajaran', description: 'Atur deskripsi otomatis berdasarkan rentang nilai.', key: 'templateId',
    columns: ['subjectId', 'subjectGroup', 'minScore', 'maxScore', 'description', 'isActive'],
    fields: [
      { name: 'subjectId', label: 'Mapel spesifik (opsional)', type: 'select', source: 'subjects', allowEmpty: true },
      { name: 'subjectGroup', label: 'Kelompok mapel', type: 'select', options: [{ value: 'ALL', label: 'Semua kelompok' }, { value: 'UMUM', label: 'Umum' }, { value: 'KEJURUAN', label: 'Kejuruan' }, { value: 'PILIHAN', label: 'Mata Pelajaran Pilihan' }, { value: 'MUATAN_LOKAL', label: 'Muatan Lokal' }, { value: 'DASAR_PROGRAM_KEAHLIAN', label: 'Dasar Program Keahlian (data lama)' }, { value: 'KONSENTRASI_KEAHLIAN', label: 'Konsentrasi Keahlian (data lama)' }] },
      { name: 'minScore', label: 'Nilai minimum', type: 'number', min: 0, max: 100, required: true },
      { name: 'maxScore', label: 'Nilai maksimum', type: 'number', min: 0, max: 100, required: true },
      { name: 'description', label: 'Deskripsi capaian', type: 'textarea', required: true },
      { name: 'isActive', label: 'Status aktif', type: 'checkbox', defaultValue: true }
    ]
  }
};

export const USER_FIELDS = [
  { name: 'username', label: 'Username', required: true },
  { name: 'fullName', label: 'Nama lengkap', required: true },
  { name: 'roles', label: 'Hak akses', type: 'multicheck', options: [
    { value: 'ADMIN', label: 'Admin' },
    { value: 'GURU_MAPEL', label: 'Guru mata pelajaran' },
    { value: 'WALI_KELAS', label: 'Wali kelas' }
  ], required: true },
  { name: 'isActive', label: 'Akun aktif', type: 'checkbox', defaultValue: true }
];
