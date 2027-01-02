export const ADMIN_NAV = [
  { id: 'overview', label: 'Ringkasan', icon: 'LayoutDashboard' },
  { id: 'settings', label: 'Sekolah & Periode', icon: 'Settings2' },
  { id: 'portal', label: 'Konten Portal', icon: 'Globe' },
  { id: 'users', label: 'Pengguna & Guru', icon: 'Users' },
  { id: 'studentAccounts', label: 'Akun Siswa (Preview)', icon: 'Users' },
  { id: 'switch', label: 'Tukar Akses', icon: 'KeyRound' },
  { id: 'Jurusan', label: 'Jurusan', icon: 'GraduationCap' },
  { id: 'Kelas', label: 'Kelas & Wali', icon: 'School' },
  { id: 'Siswa', label: 'Siswa', icon: 'ContactRound' },
  { id: 'Mapel', label: 'Mata Pelajaran', icon: 'BookOpen' },
  { id: 'Pengampu', label: 'Penugasan', icon: 'ClipboardList' },
  { id: 'elective', label: 'Mapel Pilihan', icon: 'Users' },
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
    columns: ['nis', 'fullName', 'gender', 'email', 'noWaOrtu', 'classId', 'enrollmentYear', 'isActive'],
    fields: [
      { name: 'nis', label: 'NIS', required: true },
      { name: 'nisn', label: 'NISN' },
      { name: 'fullName', label: 'Nama lengkap', required: true },
      { name: 'gender', label: 'Jenis kelamin', type: 'select', options: [{ value: 'L', label: 'Laki-laki' }, { value: 'P', label: 'Perempuan' }], required: true },
      { name: 'birthPlace', label: 'Tempat lahir' },
      { name: 'birthDate', label: 'Tanggal lahir', type: 'date' },
      { name: 'address', label: 'Alamat', type: 'textarea' },
      { name: 'email', label: 'Email', type: 'email' },
      { name: 'noWaOrtu', label: 'WhatsApp orang tua', type: 'tel', placeholder: '08xxxxxxxxxx atau +628xxxxxxxxxx' },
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
};

export const USER_ROLE_GROUPS = [
  {
    label: 'Manajemen & Administrasi Sekolah',
    description: 'Pengelolaan sistem, layanan tata usaha, dan administrasi keuangan.',
    roles: [
      { value: 'ADMIN', label: 'Super Admin / Operator Dapodik', description: 'Pengaturan sistem, akun, hak akses, data pokok sekolah, validasi, dan integrasi Dapodik.' },
      { value: 'KEPALA_TU', label: 'Kepala Tata Usaha (Kepala TU)', description: 'Mengawasi pekerjaan Staf TU, mengelola template persuratan, memberi disposisi, dan memeriksa pengajuan administrasi.' },
      { value: 'STAF_TU', label: 'Staf Tata Usaha (TU)', description: 'Mengelola data induk siswa, dokumen persyaratan, pembuatan NIS, data GTK, inventaris, presensi administratif, peminjaman ruangan, dan arsip.' },
      { value: 'BENDAHARA', label: 'Bendahara Sekolah', description: 'Tarif, tagihan, verifikasi pembayaran, kuitansi, dan laporan keuangan.' }
    ]
  },
  {
    label: 'Pimpinan & Akademik',
    description: 'Pengawasan sekolah, pengelolaan akademik, dan pengembangan peserta didik.',
    roles: [
      { value: 'KEPALA_SEKOLAH', label: 'Kepala Sekolah', description: 'Dashboard eksekutif dan persetujuan atau tanda tangan dokumen resmi.' },
      { value: 'WAKA_KURIKULUM', label: 'Waka Kurikulum', description: 'Jadwal KBM/bengkel, pembagian jam mengajar, dan progres e-Rapor.' },
      { value: 'WAKA_KESISWAAN', label: 'Waka Kesiswaan', description: 'Kedisiplinan, poin pelanggaran, ekstrakurikuler, PPDB, dan persetujuan rekomendasi pembinaan dari Guru BK.' },
      { value: 'WAKASEK_HUBIN', label: 'Wakasek Hubungan Industri', description: 'Mengelola MoU induk, administrasi PKL sekolah, sinkronisasi, Guru Tamu, BKK, dan Job Fair.' },
      { value: 'KAPROG', label: 'Kepala Program Keahlian (Kaprog)', description: 'Mengelola penempatan PKL jurusan, usulan mitra/PKS teknis, jurnal dan nilai PKL, Teaching Factory, serta program keahlian.' }
    ]
  },
  {
    label: 'Tenaga Pendidik',
    description: 'Pelaksanaan pembelajaran, pembinaan, dan pengelolaan perkembangan siswa.',
    roles: [
      { value: 'GURU_MAPEL', label: 'Guru Mapel / Guru Produktif', description: 'Presensi harian, jurnal mengajar, materi/tugas e-learning, dan nilai e-Rapor.' },
      { value: 'WALI_KELAS', label: 'Wali Kelas', description: 'Rekap absensi dan nilai PKL, catatan perkembangan, serta cetak e-Rapor.' },
      { value: 'GURU_BK', label: 'Guru BK', description: 'Poin pelanggaran/prestasi, surat peringatan, dan riwayat konseling rahasia.' }
    ]
  },
  {
    label: 'Peserta Didik',
    description: 'Akses peserta didik aktif sesuai identitas dan kelasnya.',
    roles: [
      { value: 'SISWA', label: 'Siswa Aktif', description: 'Jadwal, absensi, nilai, tagihan, dan jurnal harian PKL.' }
    ]
  }
];

export const USER_FIELDS = [
  { name: 'username', label: 'Username', required: true },
  { name: 'fullName', label: 'Nama lengkap', required: true },
  { name: 'gender', label: 'Jenis kelamin', type: 'select', allowEmpty: true, options: [
    { value: 'L', label: 'Laki-laki' },
    { value: 'P', label: 'Perempuan' }
  ] },
  { name: 'roles', label: 'Hak akses', type: 'multicheck', options: [
    { value: 'ADMIN', label: 'Super Admin / Operator Dapodik' },
    { value: 'STAF_TU', label: 'Staf TU' },
    { value: 'KEPALA_TU', label: 'Kepala TU' },
    { value: 'BENDAHARA', label: 'Bendahara' },
    { value: 'KEPALA_SEKOLAH', label: 'Kepala Sekolah' },
    { value: 'WAKA_KURIKULUM', label: 'Waka Kurikulum' },
    { value: 'WAKA_KESISWAAN', label: 'Waka Kesiswaan' },
    { value: 'WAKASEK_HUBIN', label: 'Wakasek Hubin' },
    { value: 'KAPROG', label: 'Kepala Program Keahlian (Kaprog)' },
    { value: 'GURU_MAPEL', label: 'Guru mata pelajaran / Produktif' },
    { value: 'WALI_KELAS', label: 'Wali kelas' },
    { value: 'GURU_BK', label: 'Guru BK' },
    { value: 'SISWA', label: 'Siswa' }
  ], required: true },
  { name: 'jurusanIds', label: 'Program Keahlian (khusus akun Kaprog)', type: 'multicheck', source: 'jurusan', visibleWhenRole: 'KAPROG' },
  { name: 'isActive', label: 'Akun aktif', type: 'checkbox', defaultValue: true }
];

export const USER_ROLE_LABELS = Object.fromEntries(
  (USER_FIELDS.find((field) => field.name === 'roles')?.options || []).map(({ value, label }) => [value, label])
);
