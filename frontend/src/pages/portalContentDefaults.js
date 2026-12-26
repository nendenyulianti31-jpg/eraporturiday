export const DEFAULT_PORTAL_CONTENT = {
  published: true,
  login: {
    title: 'Selamat Datang!',
    description: 'Masuk ke Sistem Informasi Akademik Terpadu SMK Tutwuri Handayani.',
    helpText: 'Belum memiliki akun? Hubungi Admin sekolah.'
  },
  hero: {
    badge: 'Terakreditasi A • Tahun Ajaran 2026/2027',
    description: 'Kelola data akademik, presensi, e-Rapor Kurikulum Merdeka, dan administrasi PKL dalam satu portal terintegrasi.'
  },
  contact: {
    officeHours: 'Senin–Jumat, 07.00–15.00 WIB',
    email: 'admin@smktutwuri-cimahi.sch.id',
    phone: '',
    address: 'Jl. Sangkuriang No. 23, Cipageran, Cimahi Utara',
    fullAddress: 'Jl. Sangkuriang No. 23, Cipageran, Kec. Cimahi Utara, Kota Cimahi, Jawa Barat 40511'
  },
  countdown: {
    title: 'Awal Masuk Semester Genap',
    dateTime: '2027-01-04T07:00',
    displayDate: 'Senin, 4 Januari 2027 • 07.00 WIB'
  },
  ppdb: {
    title: 'PPDB / SPMB Tahun Ajaran 2027/2028',
    description: 'Konsentrasi Keahlian RPL, TKR, dan TP — SMK Tutwuri Handayani Cimahi.',
    wave1: 'Gelombang 1 (Inden) · Feb – Apr 2027',
    wave2: 'Gelombang 2 (Reguler) · Mei – Jul 2027',
    requirements: 'Dokumen awal: fotokopi KK, Akta Kelahiran, dan nilai rapor SMP/MTs semester 1–5.',
    note: 'Informasi jadwal dan persyaratan final dapat dikonfirmasi kepada panitia PPDB sekolah.'
  },
  announcements: [
    {
      id: 'announcement-grade-deadline',
      badge: 'PENTING',
      title: 'Batas Input Nilai Rapor Semester Ganjil',
      date: 'Maksimal 28 Desember 2026 · Pukul 23.59 WIB',
      shortDate: '28 Des',
      body: 'Seluruh Guru Mata Pelajaran dan Wali Kelas wajib menyelesaikan pengisian nilai Kurikulum Merdeka, deskripsi capaian kompetensi, serta validasi presensi pada aplikasi e-Rapor sebelum batas waktu finalisasi.'
    },
    {
      id: 'announcement-report',
      badge: 'AKADEMIK',
      title: 'Jadwal Pembagian Rapor Semester Ganjil',
      date: 'Rabu, 30 Desember 2026 · Pukul 08.00 WIB',
      shortDate: '30 Des',
      body: 'Pembagian rapor dilakukan oleh Wali Kelas kepada siswa sesuai jadwal dan arahan sekolah. Silakan mengikuti informasi lanjutan dari Wali Kelas masing-masing.'
    },
    {
      id: 'announcement-pkl',
      badge: 'PKL',
      title: 'Persiapan & Pembekalan PKL Kelas XI',
      date: 'Senin, 4 Januari 2027 · Aula Utama',
      shortDate: '04 Jan',
      body: 'Siswa kelas XI konsentrasi keahlian RPL, TKR, dan TP mengikuti pengarahan persiapan Praktik Kerja Lapangan sesuai jadwal yang ditetapkan sekolah.'
    }
  ],
  agenda: [
    { id: 'agenda-deadline', date: '28 Des 2026', title: 'Batas Input Nilai e-Rapor', tag: 'e-Rapor' },
    { id: 'agenda-report', date: '30 Des 2026', title: 'Pembagian Rapor Semester Ganjil', tag: 'Akademik' },
    { id: 'agenda-new-semester', date: '04 Jan 2027', title: 'Masuk Semester Genap', tag: 'Kalender' }
  ],
  programs: [
    {
      id: 'program-rpl',
      code: 'RPL',
      name: 'Rekayasa Perangkat Lunak',
      years: '3 Tahun',
      summary: 'Pemrograman web & mobile, basis data, dan rekayasa aplikasi industri.',
      detail: 'Membekali siswa dengan kemampuan analisis kebutuhan sistem, perancangan UI/UX, pemrograman web dan mobile, pengelolaan basis data, hingga pengujian perangkat lunak berstandar industri.',
      skillsText: 'Pemrograman Web Frontend & Backend\nPengembangan Aplikasi Mobile\nBasis Data Relasional & Integrasi API\nVersion Control dan Deployment',
      careers: 'Web Developer, Mobile App Developer, Software Tester (QA), IT Support Specialist, Database Administrator.'
    },
    {
      id: 'program-tkr',
      code: 'TKR',
      name: 'Teknik Kendaraan Ringan',
      years: '3 Tahun',
      summary: 'Perawatan mesin, sistem kelistrikan otomotif, chasis, dan diagnostik kendaraan.',
      detail: 'Fokus pada pemeliharaan, perbaikan, dan diagnostik kendaraan ringan roda empat yang mencakup mesin, sistem pemindah tenaga, chasis, serta kelistrikan otomotif modern.',
      skillsText: 'Perawatan dan Overhaul Mesin Kendaraan\nSistem Kelistrikan Bodi & Engine Management\nPemeliharaan Chasis, Rem & Suspensi\nDiagnostik Scanner EFI dan Servis Berkala',
      careers: 'Teknisi Otomotif, Service Advisor, Foreman/Mekanik Industri, Quality Control Otomotif.'
    },
    {
      id: 'program-tp',
      code: 'TP',
      name: 'Teknik Pemesinan',
      years: '3 Tahun',
      summary: 'Pembubutan, frais, pengoperasian mesin CNC, dan gambar teknik manufaktur.',
      detail: 'Melatih ketelitian dan penguasaan proses manufaktur logam presisi mulai dari pembacaan gambar teknik, pengoperasian mesin bubut/frais, hingga pemrograman dan operasi mesin CNC.',
      skillsText: 'Gambar Teknik Manufaktur & CAD\nPekerjaan Mesin Bubut dan Frais Presisi\nPemrograman dan Pengoperasian Mesin CNC\nPengukuran Presisi dan Kontrol Kualitas',
      careers: 'Operator/Programmer CNC, Teknisi Bubut & Frais, Quality Inspector Manufaktur, Drafter Teknik.'
    }
  ],
  services: [
    { id: 'service-students', title: 'Siswa', description: 'Jadwal pelajaran, rekap presensi, nilai e-Rapor, dan informasi administrasi PKL.' },
    { id: 'service-teachers', title: 'Guru & Staf', description: 'Input nilai Kurikulum Merdeka, jurnal mengajar, presensi, serta administrasi sekolah.' },
    { id: 'service-management', title: 'Pengelola Sekolah', description: 'Pengelolaan data akademik, administrasi TU, keuangan, kurikulum, dan layanan sekolah sesuai hak akses.' }
  ],
  downloads: [
    { id: 'download-calendar', title: 'Kalender Akademik 2026/2027 PDF', description: 'Dokumen kalender akademik sekolah.', url: '' },
    { id: 'download-guide', title: 'Panduan Pengguna SIAKAD PDF', description: 'Panduan akses dan penggunaan portal.', url: '' },
    { id: 'download-rules', title: 'Tata Tertib & Formulir Izin PDF', description: 'Dokumen layanan sekolah.', url: '' }
  ],
  faqs: [
    { id: 'faq-reset', question: 'Bagaimana cara reset password yang lupa?', answer: 'Gunakan tautan Lupa kata sandi pada kartu login untuk melihat petunjuk bantuan. Permintaan reset akun ditangani oleh Operator IT/TU setelah identitas pengguna diverifikasi.' },
    { id: 'faq-login', question: 'Bagaimana panduan singkat login pertama kali?', answer: 'Masukkan NIP untuk Guru/Staf atau NISN untuk Siswa pada kolom akun. Akun sekolah yang menggunakan email dapat memasukkan alamat email terdaftar. Gunakan kata sandi yang diberikan oleh Admin sekolah.' },
    { id: 'faq-locked', question: 'Siapa yang dapat dihubungi jika akun terkunci?', answer: 'Hubungi Unit Tata Usaha dan Operator IT pada jam layanan Senin–Jumat, pukul 07.00–15.00 WIB melalui email resmi sekolah.' }
  ],
  footerTagline: 'Terakreditasi A • Kelola data akademik, presensi, e-Rapor Kurikulum Merdeka, dan administrasi PKL.'
};

export function mergePortalContent(saved) {
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return DEFAULT_PORTAL_CONTENT;
  const merged = { ...DEFAULT_PORTAL_CONTENT, ...saved };
  ['hero', 'contact', 'countdown', 'ppdb', 'login'].forEach((key) => {
    merged[key] = { ...DEFAULT_PORTAL_CONTENT[key], ...(saved[key] || {}) };
  });
  ['announcements', 'agenda', 'programs', 'services', 'downloads', 'faqs'].forEach((key) => {
    if (!Array.isArray(saved[key])) merged[key] = DEFAULT_PORTAL_CONTENT[key];
  });
  return merged;
}
