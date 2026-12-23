import { useEffect, useMemo, useState } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';
import { normalizePklMentorUsername, readPklMentorAssignments, writePklMentorAssignments } from '../utils/pklMentorAccess.js';
import Modal from '../components/Modal.jsx';
import {
  Activity, Award, BriefcaseBusiness, Building2, CalendarDays, CheckCircle2,
  ChevronDown, ChevronUp, ClipboardCheck, ClipboardList, Download, GraduationCap,
  Handshake, MapPin, Plus, Search, Users
} from 'lucide-react';

const MODULES = [
  { id: 'kerjasama', title: 'Kerja Sama Induk (MoU / PKS)', group: 'Hubungan Industri · Sekolah', icon: Handshake },
  { id: 'administrasi-pkl', title: 'Pedoman & Kalender PKL', group: 'Hubungan Industri · Sekolah', icon: CalendarDays },
  { id: 'sinkronisasi', title: 'Sinkronisasi Kurikulum & Guru Tamu', group: 'Hubungan Industri · Sekolah', icon: Users },
  { id: 'mitra', title: 'Direktori Mitra DUDI', group: 'Hubungan Industri · Sekolah', icon: Building2 },
  { id: 'bkk', title: 'BKK & Tracer Study Sekolah', group: 'Hubungan Industri · Sekolah', icon: Activity },
  { id: 'jobfair', title: 'Job Fair & Rekrutmen Bersama', group: 'Hubungan Industri · Sekolah', icon: Users },
  { id: 'pembimbing-hubin', title: 'Penugasan Guru Pembimbing PKL', group: 'Hubungan Industri · Sekolah', icon: ClipboardCheck },
  { id: 'tefa', title: 'Monitoring Operasional TeFa & Unit Produksi', group: 'Hubungan Industri · Sekolah', icon: BriefcaseBusiness },
  { id: 'program', title: 'Monitoring Program Keahlian', group: 'Hubungan Industri · Sekolah', icon: GraduationCap },
  { id: 'usulan-mitra', title: 'Usulan Mitra & PKS Jurusan', group: 'Program Keahlian · Kaprog', icon: Handshake },
  { id: 'pkl', title: 'Penempatan PKL Jurusan', group: 'Program Keahlian · Kaprog', icon: BriefcaseBusiness },
  { id: 'monitoring-guru', title: 'Monitoring Jurnal & Nilai PKL', group: 'Tugas Pembimbing PKL', icon: ClipboardList },
  { id: 'pembimbing-industri', title: 'Pembimbing Industri', group: 'Tugas Pembimbing PKL', icon: ClipboardCheck }
];

const INITIAL_PLACEMENTS = [
  { id: 'PKL-026-001', student: 'Muhammad Rizky', nis: '2401001', className: 'XII-RPL.1', program: 'RPL', company: 'PT Digital Solusi Nusantara', schoolMentor: 'Asep Hidayat', industryMentor: 'Rina Amelia', startDate: '2026-07-20', endDate: '2026-12-20', status: 'Selesai' },
  { id: 'PKL-026-002', student: 'Nadia Putri', nis: '2401008', className: 'XII-TKR.1', program: 'TKR', company: 'PT Sinar Otomotif', schoolMentor: 'Dedi Kurniawan', industryMentor: 'Agus Setiawan', startDate: '2026-07-20', endDate: '2026-12-20', status: 'Selesai' },
  { id: 'PKL-026-003', student: 'Fajar Ramadhan', nis: '2402012', className: 'XII-TPM.1', program: 'TPM', company: 'CV Mekanika Presisi', schoolMentor: 'Budi Santoso', industryMentor: 'Hendra Wijaya', startDate: '2026-08-03', endDate: '2026-12-30', status: 'Berjalan' },
  { id: 'PKL-026-004', student: 'Aulia Rahma', nis: '2401022', className: 'XII-RPL.1', program: 'RPL', company: 'PT Aplikasi Mandiri', schoolMentor: 'Asep Hidayat', industryMentor: 'Dewi Kartika', startDate: '2026-08-03', endDate: '2026-12-30', status: 'Perlu Penempatan Ulang' },
  { id: 'PKL-026-005', student: 'Bagas Pratama', nis: '2402018', className: 'XII-TKR.1', program: 'TKR', company: 'Bengkel Prima Motor', schoolMentor: 'Dedi Kurniawan', industryMentor: 'Yusuf Maulana', startDate: '2026-08-03', endDate: '2026-12-30', status: 'Berjalan' }
];

const INITIAL_PARTNERS = [
  { id: 'DUDI-001', name: 'PT Digital Solusi Nusantara', sector: 'Teknologi Informasi', contactPerson: 'Rina Amelia', phone: '0812-3000-1001', address: 'Cimahi', programs: 'PKL, Kunjungan Industri', mouUntil: '2027-06-30', status: 'Aktif' },
  { id: 'DUDI-002', name: 'PT Sinar Otomotif', sector: 'Otomotif', contactPerson: 'Agus Setiawan', phone: '0812-3000-1002', address: 'Bandung', programs: 'PKL, Guru Tamu', mouUntil: '2027-03-31', status: 'Aktif' },
  { id: 'DUDI-003', name: 'CV Mekanika Presisi', sector: 'Manufaktur', contactPerson: 'Hendra Wijaya', phone: '0812-3000-1003', address: 'Kabupaten Bandung Barat', programs: 'PKL, Rekrutmen', mouUntil: '2026-12-31', status: 'Perlu Perpanjangan' },
  { id: 'DUDI-004', name: 'PT Aplikasi Mandiri', sector: 'Teknologi Informasi', contactPerson: 'Dewi Kartika', phone: '0812-3000-1004', address: 'Bandung', programs: 'PKL', mouUntil: '2027-08-31', status: 'Aktif' },
  { id: 'DUDI-005', name: 'Bengkel Prima Motor', sector: 'Otomotif', contactPerson: 'Yusuf Maulana', phone: '0812-3000-1005', address: 'Cimahi', programs: 'PKL, Uji Kompetensi', mouUntil: '2026-11-30', status: 'Perlu Perpanjangan' }
];

const INITIAL_MONITORING = [
  { id: 'MON-001', date: '2026-12-18', student: 'Muhammad Rizky', nis: '2401001', program: 'RPL', className: 'XII-RPL.1', company: 'PT Digital Solusi Nusantara', logbook: 'Tervalidasi', schoolVisit: 'Sudah Dikunjungi', technicalCompetency: 'Pengembangan aplikasi web dan pengujian fitur', finalScore: 88, note: 'Progres pekerjaan sesuai rencana.' },
  { id: 'MON-002', date: '2026-12-18', student: 'Nadia Putri', nis: '2401008', program: 'TKR', className: 'XII-TKR.1', company: 'PT Sinar Otomotif', logbook: 'Menunggu Validasi', schoolVisit: 'Sudah Dikunjungi', technicalCompetency: 'Servis berkala dan pemeriksaan sistem injeksi', finalScore: 84, note: 'Menunggu konfirmasi jurnal mingguan.' },
  { id: 'MON-003', date: '2026-12-17', student: 'Fajar Ramadhan', nis: '2402012', program: 'TPM', className: 'XII-TPM.1', company: 'CV Mekanika Presisi', logbook: 'Tervalidasi', schoolVisit: 'Jadwal Kunjungan', technicalCompetency: 'Pengoperasian mesin CNC dan pengukuran', finalScore: 86, note: 'Kunjungan pembimbing dijadwalkan pekan berikutnya.' },
  { id: 'MON-004', date: '2026-12-16', student: 'Aulia Rahma', nis: '2401022', program: 'RPL', className: 'XII-RPL.1', company: 'PT Aplikasi Mandiri', logbook: 'Belum Diisi', schoolVisit: 'Perlu Tindak Lanjut', technicalCompetency: 'Analisis kebutuhan dan basis data', finalScore: 0, note: 'Perlu koordinasi dengan mitra terkait pembimbingan.' },
  { id: 'MON-005', date: '2026-12-15', student: 'Bagas Pratama', nis: '2402018', program: 'TKR', className: 'XII-TKR.1', company: 'Bengkel Prima Motor', logbook: 'Tervalidasi', schoolVisit: 'Sudah Dikunjungi', technicalCompetency: 'Perawatan mesin dan kelistrikan kendaraan', finalScore: 90, note: 'Keterampilan kerja berkembang dengan baik.' }
];

const INITIAL_JOBS = [
  { id: 'BKK-001', title: 'Junior Web Developer', company: 'PT Digital Solusi Nusantara', program: 'RPL', type: 'Full-time', deadline: '2027-01-15', vacancies: 3, status: 'Aktif' },
  { id: 'BKK-002', title: 'Teknisi Kendaraan Ringan', company: 'PT Sinar Otomotif', program: 'TKR', type: 'Full-time', deadline: '2027-01-20', vacancies: 4, status: 'Aktif' },
  { id: 'BKK-003', title: 'Operator Produksi CNC', company: 'CV Mekanika Presisi', program: 'TPM', type: 'Kontrak', deadline: '2027-01-10', vacancies: 2, status: 'Aktif' }
];

const INITIAL_JOB_FAIRS = [
  { id: 'JF-001', event: 'Rekrutmen Bersama Lulusan SMK', date: '2027-02-10', venue: 'Aula sekolah', companies: 8, vacancies: 32, participants: 56, status: 'Persiapan' },
  { id: 'JF-002', event: 'Campus & Career Day', date: '2026-11-12', venue: 'Lapangan sekolah', companies: 6, vacancies: 18, participants: 74, status: 'Selesai' }
];

const INITIAL_ALUMNI = [
  { id: 'TR-001', name: 'Dian Saputra', graduationYear: '2025', program: 'RPL', status: 'Bekerja', company: 'PT Aplikasi Mandiri', followUp: 'Terhubung' },
  { id: 'TR-002', name: 'Siti Aminah', graduationYear: '2025', program: 'TKR', status: 'Wirausaha', company: 'Usaha mandiri', followUp: 'Terhubung' },
  { id: 'TR-003', name: 'Rangga Pratama', graduationYear: '2024', program: 'TPM', status: 'Melanjutkan Kuliah', company: 'Politeknik Negeri Bandung', followUp: 'Terhubung' },
  { id: 'TR-004', name: 'Nabila Putri', graduationYear: '2024', program: 'RPL', status: 'Belum Terlacak', company: '—', followUp: 'Perlu Dihubungi' }
];


const INITIAL_AGREEMENTS = [
  { id: 'MOUS-001', partner: 'PT Digital Solusi Nusantara', documentType: 'MoU Induk Sekolah', reference: '421.5/001/SMK-TH/2026', signedDate: '2026-07-15', expires: '2027-07-14', archive: 'Tersimpan', status: 'Aktif' },
  { id: 'MOUS-002', partner: 'PT Sinar Otomotif', documentType: 'MoU Induk Sekolah', reference: '421.5/002/SMK-TH/2026', signedDate: '2026-08-01', expires: '2027-07-31', archive: 'Tersimpan', status: 'Aktif' },
  { id: 'MOUS-003', partner: 'CV Mekanika Presisi', documentType: 'PKS Sekolah', reference: '421.5/014/SMK-TH/2025', signedDate: '2025-11-01', expires: '2026-12-31', archive: 'Perlu Diperiksa', status: 'Perlu Perpanjangan' }
];

const INITIAL_PKL_ADMIN = [
  { id: 'ADM-PKL-001', year: '2026/2027', program: 'Semua Program', guideline: 'Pedoman PKL SMK Tutwuri Handayani 2026/2027', startDate: '2026-07-20', endDate: '2026-12-30', letter: 'SK/PKL/2026/001', status: 'Berlaku' },
  { id: 'ADM-PKL-002', year: '2026/2027', program: 'Semua Program', guideline: 'Jadwal monitoring dan evaluasi PKL', startDate: '2026-08-03', endDate: '2026-12-18', letter: 'Surat pengantar terdaftar', status: 'Berjalan' }
];

const INITIAL_SYNCHRONIZATION = [
  { id: 'SINK-001', date: '2026-08-12', program: 'RPL', activity: 'Sinkronisasi Kurikulum', topic: 'Kebutuhan kompetensi pengembangan aplikasi dan cloud', industrySpeaker: 'PT Digital Solusi Nusantara', type: 'Sinkronisasi', budget: 'Diusulkan', report: 'Tersimpan', status: 'Selesai' },
  { id: 'SINK-002', date: '2026-09-10', program: 'TKR', activity: 'Guru Tamu', topic: 'Teknologi kendaraan injeksi dan diagnosis elektronik', industrySpeaker: 'PT Sinar Otomotif', type: 'Guru Tamu', budget: 'Disetujui', report: 'Tersimpan', status: 'Selesai' },
  { id: 'SINK-003', date: '2027-01-20', program: 'TPM', activity: 'Magang Guru', topic: 'Proses manufaktur dan CNC presisi', industrySpeaker: 'CV Mekanika Presisi', type: 'Magang Guru', budget: 'Menunggu', report: 'Belum Dibuat', status: 'Persiapan' }
];

const INITIAL_PROPOSALS = [
  { id: 'PROP-001', program: 'RPL', company: 'PT Aplikasi Mandiri', sector: 'Teknologi Informasi', competency: 'Pengembangan aplikasi web dan basis data', proposedBy: 'Kaprog RPL', pksDraft: 'Draf Disiapkan', status: 'Menunggu Persetujuan Hubin' },
  { id: 'PROP-002', program: 'TKR', company: 'Bengkel Prima Motor', sector: 'Otomotif', competency: 'Servis kendaraan ringan dan diagnosis', proposedBy: 'Kaprog TKR', pksDraft: 'Belum Dibuat', status: 'Usulan Baru' },
  { id: 'PROP-003', program: 'TPM', company: 'CV Mekanika Presisi', sector: 'Manufaktur', competency: 'Pemesinan CNC dan pengukuran presisi', proposedBy: 'Kaprog TPM', pksDraft: 'Dalam Revisi', status: 'Revisi Teknis' }
];

const INITIAL_TEFA = [
  { id: 'TEFA-001', program: 'RPL', unit: 'Software House Sekolah', product: 'Aplikasi inventaris dan surat digital', schedule: 'Senin–Rabu · 13.00–15.00', students: 8, quality: 'Pemeriksaan', status: 'Berjalan' },
  { id: 'TEFA-002', program: 'TKR', unit: 'Bengkel Teaching Factory', product: 'Servis berkala kendaraan ringan', schedule: 'Selasa–Kamis · 13.00–15.00', students: 10, quality: 'Layak', status: 'Berjalan' },
  { id: 'TEFA-003', program: 'TPM', unit: 'Unit Produksi Pemesinan', product: 'Komponen dudukan dan poros presisi', schedule: 'Rabu–Jumat · 13.00–15.00', students: 7, quality: 'Perlu Perbaikan', status: 'Perlu Tindak Lanjut' }
];

const INITIAL_PROGRAMS = [
  { id: 'PROG-001', program: 'Rekayasa Perangkat Lunak', code: 'RPL', head: 'Asep Hidayat', students: 108, certification: '24 / 30', ukk: 'Dalam Persiapan', teachingFactory: 'Pengembangan aplikasi sekolah', status: 'Aktif' },
  { id: 'PROG-002', program: 'Teknik Kendaraan Ringan', code: 'TKR', head: 'Dedi Kurniawan', students: 126, certification: '18 / 28', ukk: 'Dalam Persiapan', teachingFactory: 'Servis kendaraan ringan', status: 'Aktif' },
  { id: 'PROG-003', program: 'Teknik Pemesinan', code: 'TPM', head: 'Budi Santoso', students: 96, certification: '16 / 24', ukk: 'Perlu Tindak Lanjut', teachingFactory: 'Pembuatan komponen presisi', status: 'Aktif' }
];

const PLACEMENT_FIELDS = [
  { name: 'student', label: 'Nama siswa', required: true },
  { name: 'nis', label: 'NIS', required: true },
  { name: 'className', label: 'Kelas', required: true },
  { name: 'program', label: 'Program keahlian', type: 'select', required: true, options: ['RPL', 'TKR', 'TPM'].map((value) => ({ value, label: value })) },
  { name: 'company', label: 'Mitra / tempat PKL', required: true },
  { name: 'schoolMentor', label: 'Usulan pembimbing produktif (sekolah)', required: true },
  { name: 'industryMentor', label: 'Pembimbing industri' },
  { name: 'startDate', label: 'Tanggal mulai', type: 'date', required: true },
  { name: 'endDate', label: 'Tanggal selesai', type: 'date', required: true },
  { name: 'status', label: 'Status penempatan', type: 'select', required: true, options: ['Menunggu Penempatan', 'Berjalan', 'Selesai', 'Perlu Penempatan Ulang'].map((value) => ({ value, label: value })) }
];

const PARTNER_FIELDS = [
  { name: 'name', label: 'Nama perusahaan / mitra', required: true },
  { name: 'sector', label: 'Bidang industri', required: true },
  { name: 'contactPerson', label: 'Narahubung', required: true },
  { name: 'phone', label: 'Nomor kontak', required: true },
  { name: 'address', label: 'Alamat', required: true },
  { name: 'programs', label: 'Bentuk kerja sama', required: true },
  { name: 'mouUntil', label: 'Masa berlaku kerja sama sampai', type: 'date', required: true },
  { name: 'status', label: 'Status mitra', type: 'select', required: true, options: ['Aktif', 'Perlu Perpanjangan', 'Tidak Aktif'].map((value) => ({ value, label: value })) }
];

const MONITORING_FIELDS = [
  { name: 'date', label: 'Tanggal monitoring', type: 'date', required: true },
  { name: 'student', label: 'Nama siswa', required: true },
  { name: 'className', label: 'Kelas', required: true },
  { name: 'program', label: 'Program keahlian', type: 'select', required: true, options: ['RPL', 'TKR', 'TPM'].map((value) => ({ value, label: value })) },
  { name: 'company', label: 'Tempat PKL', required: true },
  { name: 'logbook', label: 'Status jurnal / logbook', type: 'select', required: true, options: ['Belum Diisi', 'Menunggu Validasi', 'Tervalidasi'].map((value) => ({ value, label: value })) },
  { name: 'schoolVisit', label: 'Status kunjungan sekolah', type: 'select', required: true, options: ['Belum Dijadwalkan', 'Jadwal Kunjungan', 'Sudah Dikunjungi', 'Perlu Tindak Lanjut'].map((value) => ({ value, label: value })) },
  { name: 'technicalCompetency', label: 'Kompetensi teknis yang dipantau', type: 'textarea', required: true },
  { name: 'finalScore', label: 'Rekap nilai akhir PKL (0–100)', type: 'number', min: 0, max: 100 },
  { name: 'note', label: 'Catatan monitoring', type: 'textarea' }
];

const JOB_FIELDS = [
  { name: 'title', label: 'Posisi lowongan', required: true },
  { name: 'company', label: 'Perusahaan', required: true },
  { name: 'program', label: 'Program keahlian', type: 'select', required: true, options: ['RPL', 'TKR', 'TPM', 'Semua Program'].map((value) => ({ value, label: value })) },
  { name: 'type', label: 'Jenis pekerjaan', type: 'select', required: true, options: ['Full-time', 'Kontrak', 'Magang'].map((value) => ({ value, label: value })) },
  { name: 'deadline', label: 'Batas lamaran', type: 'date', required: true },
  { name: 'vacancies', label: 'Jumlah kebutuhan', type: 'number', min: 1, max: 500, required: true },
  { name: 'status', label: 'Status lowongan', type: 'select', required: true, options: ['Aktif', 'Ditutup'].map((value) => ({ value, label: value })) }
];

const JOB_FAIR_FIELDS = [
  { name: 'event', label: 'Nama Job Fair / rekrutmen', required: true },
  { name: 'date', label: 'Tanggal kegiatan', type: 'date', required: true },
  { name: 'venue', label: 'Tempat kegiatan', required: true },
  { name: 'companies', label: 'Jumlah perusahaan / HRD', type: 'number', min: 0, max: 500, required: true },
  { name: 'vacancies', label: 'Jumlah posisi / kebutuhan', type: 'number', min: 0, max: 5000, required: true },
  { name: 'participants', label: 'Target / jumlah peserta', type: 'number', min: 0, max: 5000, required: true },
  { name: 'status', label: 'Status kegiatan', type: 'select', required: true, options: ['Persiapan', 'Berjalan', 'Selesai', 'Ditunda'].map((value) => ({ value, label: value })) }
];

const ALUMNI_FIELDS = [
  { name: 'status', label: 'Status setelah lulus', type: 'select', required: true, options: ['Bekerja', 'Wirausaha', 'Melanjutkan Kuliah', 'Belum Terlacak'].map((value) => ({ value, label: value })) },
  { name: 'company', label: 'Tempat kerja / perguruan tinggi', required: true },
  { name: 'followUp', label: 'Status penelusuran', type: 'select', required: true, options: ['Terhubung', 'Perlu Dihubungi'].map((value) => ({ value, label: value })) }
];


const AGREEMENT_FIELDS = [
  { name: 'partner', label: 'Perusahaan / instansi', required: true },
  { name: 'documentType', label: 'Jenis dokumen', type: 'select', required: true, options: ['MoU Induk Sekolah', 'PKS Sekolah', 'Addendum'].map((value) => ({ value, label: value })) },
  { name: 'reference', label: 'Nomor dokumen sekolah', required: true },
  { name: 'signedDate', label: 'Tanggal penandatanganan', type: 'date', required: true },
  { name: 'expires', label: 'Berlaku sampai', type: 'date', required: true },
  { name: 'archive', label: 'Status arsip', type: 'select', required: true, options: ['Tersimpan', 'Perlu Diperiksa'].map((value) => ({ value, label: value })) },
  { name: 'status', label: 'Status kerja sama', type: 'select', required: true, options: ['Aktif', 'Perlu Perpanjangan', 'Tidak Aktif'].map((value) => ({ value, label: value })) }
];

const PKL_ADMIN_FIELDS = [
  { name: 'year', label: 'Tahun ajaran', required: true },
  { name: 'program', label: 'Cakupan program', type: 'select', required: true, options: ['Semua Program', 'RPL', 'TKR', 'TPM'].map((value) => ({ value, label: value })) },
  { name: 'guideline', label: 'Pedoman / agenda PKL', required: true },
  { name: 'startDate', label: 'Tanggal mulai', type: 'date', required: true },
  { name: 'endDate', label: 'Tanggal selesai', type: 'date', required: true },
  { name: 'letter', label: 'Referensi pengajuan surat pengantar ke Kepala TU', required: true },
  { name: 'status', label: 'Status', type: 'select', required: true, options: ['Berlaku', 'Berjalan', 'Selesai', 'Perlu Revisi'].map((value) => ({ value, label: value })) }
];

const SYNC_FIELDS = [
  { name: 'date', label: 'Tanggal kegiatan', type: 'date', required: true },
  { name: 'program', label: 'Program keahlian', type: 'select', required: true, options: ['Semua Program', 'RPL', 'TKR', 'TPM'].map((value) => ({ value, label: value })) },
  { name: 'activity', label: 'Nama kegiatan', required: true },
  { name: 'type', label: 'Jenis kegiatan', type: 'select', required: true, options: ['Sinkronisasi', 'Guru Tamu', 'Magang Guru'].map((value) => ({ value, label: value })) },
  { name: 'topic', label: 'Topik / kompetensi yang dibahas', type: 'textarea', required: true },
  { name: 'industrySpeaker', label: 'Narasumber / mitra industri', required: true },
  { name: 'budget', label: 'Status anggaran', type: 'select', required: true, options: ['Diusulkan', 'Menunggu', 'Disetujui', 'Tidak Disetujui'].map((value) => ({ value, label: value })) },
  { name: 'report', label: 'Laporan kegiatan', type: 'select', required: true, options: ['Belum Dibuat', 'Tersimpan'].map((value) => ({ value, label: value })) },
  { name: 'status', label: 'Status kegiatan', type: 'select', required: true, options: ['Persiapan', 'Berjalan', 'Selesai', 'Ditunda'].map((value) => ({ value, label: value })) }
];

const PROPOSAL_FIELDS = [
  { name: 'program', label: 'Program keahlian', type: 'select', required: true, options: ['RPL', 'TKR', 'TPM'].map((value) => ({ value, label: value })) },
  { name: 'company', label: 'DUDI yang diusulkan', required: true },
  { name: 'sector', label: 'Bidang industri', required: true },
  { name: 'competency', label: 'Kesesuaian kompetensi jurusan', type: 'textarea', required: true },
  { name: 'proposedBy', label: 'Pengusul', required: true },
  { name: 'pksDraft', label: 'Status draf PKS teknis', type: 'select', required: true, options: ['Belum Dibuat', 'Draf Disiapkan', 'Dalam Revisi', 'Siap Ditinjau Hubin'].map((value) => ({ value, label: value })) },
  { name: 'status', label: 'Status usulan', type: 'select', required: true, options: ['Usulan Baru', 'Menunggu Persetujuan Hubin', 'Revisi Teknis', 'Disetujui', 'Ditolak'].map((value) => ({ value, label: value })) }
];

const TEFA_FIELDS = [
  { name: 'program', label: 'Program keahlian', type: 'select', required: true, options: ['RPL', 'TKR', 'TPM'].map((value) => ({ value, label: value })) },
  { name: 'unit', label: 'Unit teaching factory', required: true },
  { name: 'product', label: 'Produk / jasa', required: true },
  { name: 'schedule', label: 'Jadwal operasional siswa', required: true },
  { name: 'students', label: 'Jumlah siswa terlibat', type: 'number', min: 0, max: 200, required: true },
  { name: 'quality', label: 'Kontrol kualitas', type: 'select', required: true, options: ['Belum Diperiksa', 'Pemeriksaan', 'Layak', 'Perlu Perbaikan'].map((value) => ({ value, label: value })) },
  { name: 'status', label: 'Status produksi', type: 'select', required: true, options: ['Persiapan', 'Berjalan', 'Selesai', 'Perlu Tindak Lanjut'].map((value) => ({ value, label: value })) }
];


const MENTOR_ASSIGNMENT_FIELDS = [
  { name: 'teacherName', label: 'Nama guru pembimbing', required: true },
  { name: 'username', label: 'Username akun e-Rapor', required: true },
  { name: 'program', label: 'Program keahlian', type: 'select', required: true, options: ['RPL', 'TKR', 'TPM'].map((value) => ({ value, label: value })) },
  { name: 'className', label: 'Kelas yang dibimbing', required: true },
  { name: 'status', label: 'Status penugasan', type: 'select', required: true, options: ['Aktif', 'Dicabut'].map((value) => ({ value, label: value })) }
];

const PROGRAM_FIELDS = [
  { name: 'head', label: 'Kepala program keahlian', required: true },
  { name: 'students', label: 'Jumlah siswa', type: 'number', min: 0, max: 2000, required: true },
  { name: 'certification', label: 'Progres sertifikasi (contoh: 24 / 30)', required: true },
  { name: 'ukk', label: 'Status UKK', type: 'select', required: true, options: ['Belum Dimulai', 'Dalam Persiapan', 'Berjalan', 'Selesai', 'Perlu Tindak Lanjut'].map((value) => ({ value, label: value })) },
  { name: 'teachingFactory', label: 'Program teaching factory / unggulan', required: true },
  { name: 'status', label: 'Status program', type: 'select', required: true, options: ['Aktif', 'Perlu Evaluasi', 'Tidak Aktif'].map((value) => ({ value, label: value })) }
];

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value + 'T00:00:00');
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}

function Status({ value }) {
  const tone = ['Aktif', 'Selesai', 'Tervalidasi', 'Bekerja', 'Wirausaha', 'Melanjutkan Kuliah', 'Terhubung', 'Berlaku', 'Disetujui', 'Layak', 'Tersimpan'].includes(value)
    ? 'bg-emerald-50 text-emerald-700'
    : ['Menunggu Validasi', 'Perlu Perpanjangan', 'Jadwal Kunjungan', 'Perlu Tindak Lanjut', 'Belum Terlacak', 'Dalam Persiapan', 'Menunggu Persetujuan Hubin', 'Revisi Teknis', 'Menunggu', 'Diusulkan', 'Pemeriksaan', 'Belum Dibuat', 'Perlu Diperiksa'].includes(value)
      ? 'bg-amber-50 text-amber-800'
      : ['Tidak Aktif', 'Ditutup', 'Perlu Penempatan Ulang'].includes(value)
        ? 'bg-rose-50 text-rose-700'
        : 'bg-blue-50 text-blue-700';
  return <span className={'inline-flex max-w-full rounded-full px-2.5 py-1 text-[10px] font-semibold ' + tone}>{value || '—'}</span>;
}

function SortButton({ label, column, sort, onSort }) {
  const active = sort.key === column;
  const Icon = active ? (sort.direction === 'asc' ? ChevronUp : ChevronDown) : null;
  return <button type="button" onClick={() => onSort(column)} className="inline-flex items-center gap-1 whitespace-nowrap text-left hover:text-brand-700">{label}{Icon && <Icon size={13}/>}</button>;
}

function DataTable({ children, minWidth = '760px', label }) {
  return <div className="overflow-x-auto border-y border-line" role="region" aria-label={label} tabIndex={0}><table className="w-full text-left text-xs" style={{ minWidth }}>{children}</table></div>;
}

function TableEmpty({ colSpan, children = 'Tidak ada data yang sesuai.' }) {
  return <tr><td colSpan={colSpan} className="px-4 py-10 text-center text-xs text-muted">{children}</td></tr>;
}

export default function WakaHumastriPage() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const pathModule = location.pathname === '/waka-humastri/mitra' ? 'mitra' : '';
  const activeModule = pathModule || searchParams.get('module') || '';
  const selected = useMemo(() => MODULES.find((item) => item.id === activeModule), [activeModule]);
  const rawRoles = Array.isArray(user?.roles) ? user.roles : [];
  const roles = rawRoles.map((role) => role === 'WAKA_HUMASTRI_KAPROG' ? 'KAPROG' : role);
  const isHubin = roles.includes('WAKASEK_HUBIN');
  const isKaprog = roles.includes('KAPROG');
  const isAdmin = roles.includes('ADMIN');
  const assignedProgramCodes = Array.isArray(user?.jurusanCodes)
    ? user.jurusanCodes.map((code) => String(code || '').trim().toUpperCase()).filter(Boolean)
    : [];
  const allowedKaprogPrograms = isAdmin ? ['RPL', 'TKR', 'TPM'] : assignedProgramCodes;
  const scopeKaprogRows = (rows) => isAdmin || !isKaprog
    ? rows
    : rows.filter((item) => allowedKaprogPrograms.includes(String(item.program || '').trim().toUpperCase()));
  const scopeKaprogFields = (fields, kind) => isKaprog && !isAdmin && ['proposal', 'placement'].includes(kind)
    ? fields.map((field) => field.name === 'program'
      ? { ...field, options: allowedKaprogPrograms.map((code) => ({ value: code, label: code })) }
      : field)
    : fields;
  const currentUsername = normalizePklMentorUsername(user?.username);
  const [mentorAssignments, setMentorAssignments] = useState(() => readPklMentorAssignments());
  useEffect(() => {
    const refreshAssignments = () => setMentorAssignments(readPklMentorAssignments());
    window.addEventListener('storage', refreshAssignments);
    window.addEventListener('erapor:pkl-mentor-assignments', refreshAssignments);
    return () => {
      window.removeEventListener('storage', refreshAssignments);
      window.removeEventListener('erapor:pkl-mentor-assignments', refreshAssignments);
    };
  }, []);
  const currentMentorAssignments = mentorAssignments.filter((item) =>
    normalizePklMentorUsername(item.username) === currentUsername && item.status === 'Aktif'
  );
  const isAssignedMentor = roles.includes('GURU_MAPEL') && currentMentorAssignments.length > 0;
  const assignedClassNames = currentMentorAssignments.map((item) => item.className);
  const canAccessModule = isAdmin ||
    (selected?.group === 'Hubungan Industri · Sekolah' && isHubin) ||
    (selected?.group === 'Program Keahlian · Kaprog' && isKaprog && allowedKaprogPrograms.length > 0) ||
    (selected?.group === 'Tugas Pembimbing PKL' && isAssignedMentor);
  const [placements, setPlacements] = useState(INITIAL_PLACEMENTS);
  const [partners, setPartners] = useState(INITIAL_PARTNERS);
  const [monitorings, setMonitorings] = useState(INITIAL_MONITORING);
  const [jobs, setJobs] = useState(INITIAL_JOBS);
  const [jobFairs, setJobFairs] = useState(INITIAL_JOB_FAIRS);
  const [alumni, setAlumni] = useState(INITIAL_ALUMNI);
  const [programs, setPrograms] = useState(INITIAL_PROGRAMS);
  const [agreements, setAgreements] = useState(INITIAL_AGREEMENTS);
  const [pklAdmin, setPklAdmin] = useState(INITIAL_PKL_ADMIN);
  const [synchronizations, setSynchronizations] = useState(INITIAL_SYNCHRONIZATION);
  const [proposals, setProposals] = useState(INITIAL_PROPOSALS);
  const [tefa, setTefa] = useState(INITIAL_TEFA);
  const [bkkTab, setBkkTab] = useState('lowongan');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua Status');
  const [sort, setSort] = useState({ key: 'startDate', direction: 'desc' });
  const [modal, setModal] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [notice, setNotice] = useState('');

  const activePlacements = placements.filter((item) => item.status === 'Berjalan').length;
  const placementFollowUp = placements.filter((item) => ['Menunggu Penempatan', 'Perlu Penempatan Ulang'].includes(item.status)).length;
  const activePartners = partners.filter((item) => item.status === 'Aktif').length;
  const partnerRenewal = partners.filter((item) => item.status === 'Perlu Perpanjangan').length;
  const activeJobs = jobs.filter((item) => item.status === 'Aktif').length;
  const tracedAlumni = alumni.filter((item) => item.followUp === 'Terhubung').length;

  function notify(message) {
    setNotice(message);
    window.setTimeout(() => setNotice(''), 2800);
  }

  function openModule(id) {
    if (id === 'mitra') {
      navigate('/waka-humastri/mitra');
    } else {
      const next = new URLSearchParams(searchParams);
      if (id) next.set('module', id);
      else next.delete('module');
      setSearchParams(next);
    }
    setQuery('');
    setStatusFilter('Semua Status');
    setNotice('');
  }

  function sortRows(rows, options) {
    const result = [...rows];
    result.sort((a, b) => {
      const left = a[options.key] ?? '';
      const right = b[options.key] ?? '';
      const compared = typeof left === 'number' && typeof right === 'number'
        ? left - right
        : String(left).localeCompare(String(right), 'id', { numeric: true, sensitivity: 'base' });
      return options.direction === 'asc' ? compared : -compared;
    });
    return result;
  }

  function filterRows(rows, searchable, options = {}) {
    return sortRows(rows.filter((item) => searchable(item) && (statusFilter === 'Semua Status' || (options.status ? options.status(item) : item.status) === statusFilter)), sort);
  }

  const filteredPlacements = useMemo(() => filterRows(scopeKaprogRows(placements), (item) => [item.id, item.student, item.nis, item.className, item.program, item.company, item.schoolMentor].join(' ').toLowerCase().includes(query.toLowerCase())), [placements, query, statusFilter, sort, allowedKaprogPrograms, isKaprog, isAdmin]);
  const filteredPartners = useMemo(() => filterRows(partners, (item) => [item.id, item.name, item.sector, item.contactPerson, item.address, item.programs].join(' ').toLowerCase().includes(query.toLowerCase())), [partners, query, statusFilter, sort]);
  const filteredMonitorings = useMemo(() => filterRows(monitorings, (item) => [item.id, item.student, item.program, item.className, item.company, item.logbook, item.schoolVisit, item.note].join(' ').toLowerCase().includes(query.toLowerCase()), { status: (item) => item.logbook }), [monitorings, query, statusFilter, sort]);
  const filteredMentorAssignments = useMemo(() => filterRows(mentorAssignments, (item) => [item.teacherName, item.username, item.program, item.className].join(' ').toLowerCase().includes(query.toLowerCase())), [mentorAssignments, query, statusFilter, sort]);
  const teacherMonitoringRows = useMemo(() => isAdmin ? filteredMonitorings : filteredMonitorings.filter((item) => assignedClassNames.includes(item.className)), [filteredMonitorings, assignedClassNames, isAdmin]);
  const teacherPlacementRows = useMemo(() => isAdmin ? filteredPlacements : filteredPlacements.filter((item) => assignedClassNames.includes(item.className)), [filteredPlacements, assignedClassNames, isAdmin]);
  const filteredJobs = useMemo(() => filterRows(jobs, (item) => [item.title, item.company, item.program, item.type].join(' ').toLowerCase().includes(query.toLowerCase())), [jobs, query, statusFilter, sort]);
  const filteredJobFairs = useMemo(() => filterRows(jobFairs, (item) => [item.event, item.venue].join(' ').toLowerCase().includes(query.toLowerCase())), [jobFairs, query, statusFilter, sort]);
  const filteredAlumni = useMemo(() => filterRows(alumni, (item) => [item.id, item.name, item.program, item.graduationYear, item.company, item.status, item.followUp].join(' ').toLowerCase().includes(query.toLowerCase()), { status: (item) => item.status }), [alumni, query, statusFilter, sort]);
  const filteredPrograms = useMemo(() => filterRows(programs, (item) => [item.program, item.code, item.head, item.teachingFactory, item.ukk].join(' ').toLowerCase().includes(query.toLowerCase())), [programs, query, statusFilter, sort]);
  const filteredAgreements = useMemo(() => filterRows(agreements, (item) => [item.partner, item.documentType, item.reference, item.archive].join(' ').toLowerCase().includes(query.toLowerCase())), [agreements, query, statusFilter, sort]);
  const filteredPklAdmin = useMemo(() => filterRows(pklAdmin, (item) => [item.year, item.program, item.guideline, item.letter].join(' ').toLowerCase().includes(query.toLowerCase())), [pklAdmin, query, statusFilter, sort]);
  const filteredSynchronizations = useMemo(() => filterRows(synchronizations, (item) => [item.program, item.activity, item.type, item.topic, item.industrySpeaker].join(' ').toLowerCase().includes(query.toLowerCase())), [synchronizations, query, statusFilter, sort]);
  const filteredProposals = useMemo(() => filterRows(scopeKaprogRows(proposals), (item) => [item.program, item.company, item.sector, item.competency, item.proposedBy, item.pksDraft].join(' ').toLowerCase().includes(query.toLowerCase())), [proposals, query, statusFilter, sort, allowedKaprogPrograms, isKaprog, isAdmin]);
  const filteredTefa = useMemo(() => filterRows(tefa, (item) => [item.program, item.unit, item.product, item.schedule, item.quality].join(' ').toLowerCase().includes(query.toLowerCase())), [tefa, query, statusFilter, sort]);

  function toggleSort(key) {
    setSort((current) => ({ key, direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc' }));
  }

  function openCreate(kind) {
    setEditingId(null);
    const today = new Date().toISOString().slice(0, 10);
    const configs = {
      agreement: { title: 'Tambah dokumen kerja sama induk', fields: AGREEMENT_FIELDS, record: { partner: '', documentType: 'MoU Induk Sekolah', reference: '', signedDate: today, expires: '', archive: 'Tersimpan', status: 'Aktif' } },
      pklAdmin: { title: 'Tambah pedoman / agenda PKL sekolah', fields: PKL_ADMIN_FIELDS, record: { year: '2026/2027', program: 'Semua Program', guideline: '', startDate: today, endDate: '', letter: '', status: 'Berlaku' } },
      synchronization: { title: 'Tambah sinkronisasi / kegiatan industri', fields: SYNC_FIELDS, record: { date: today, program: 'Semua Program', activity: '', type: 'Sinkronisasi', topic: '', industrySpeaker: '', budget: 'Diusulkan', report: 'Belum Dibuat', status: 'Persiapan' } },
      proposal: { title: 'Usulkan mitra DUDI untuk jurusan', fields: PROPOSAL_FIELDS, record: { program: allowedKaprogPrograms[0] || 'RPL', company: '', sector: '', competency: '', proposedBy: '', pksDraft: 'Belum Dibuat', status: 'Usulan Baru' } },
      tefa: { title: 'Tambah kegiatan Teaching Factory', fields: TEFA_FIELDS, record: { program: 'RPL', unit: '', product: '', schedule: '', students: 0, quality: 'Belum Diperiksa', status: 'Persiapan' } },
      placement: { title: 'Tambah penempatan PKL jurusan', fields: PLACEMENT_FIELDS, record: { student: '', nis: '', className: '', program: allowedKaprogPrograms[0] || 'RPL', company: '', schoolMentor: '', industryMentor: '', startDate: today, endDate: '', status: 'Menunggu Penempatan' } },
      partner: { title: 'Tambah mitra DUDI', fields: PARTNER_FIELDS, record: { name: '', sector: '', contactPerson: '', phone: '', address: '', programs: 'PKL', mouUntil: '', status: 'Aktif' } },
      monitoring: { title: 'Tambah monitoring PKL', fields: MONITORING_FIELDS, record: { date: today, student: '', className: '', program: 'RPL', company: '', logbook: 'Belum Diisi', schoolVisit: 'Belum Dijadwalkan', technicalCompetency: '', finalScore: 0, note: '' } },
      job: { title: 'Tambah lowongan BKK', fields: JOB_FIELDS, record: { title: '', company: '', program: 'Semua Program', type: 'Full-time', deadline: today, vacancies: 1, status: 'Aktif' } },
      jobfair: { title: 'Tambah Job Fair / Rekrutmen Bersama', fields: JOB_FAIR_FIELDS, record: { event: '', date: today, venue: '', companies: 0, vacancies: 0, participants: 0, status: 'Persiapan' } },
      mentorAssignment: { title: 'Tunjuk Guru Pembimbing PKL', fields: MENTOR_ASSIGNMENT_FIELDS, record: { teacherName: '', username: '', program: 'RPL', className: '', status: 'Aktif' } }
    };
    const config = configs[kind];
    if (config) setModal({
      kind,
      ...config,
      fields: scopeKaprogFields(config.fields, kind),
      record: config.record ? { ...config.record, ...(isKaprog && !isAdmin && ['proposal', 'placement'].includes(kind) ? { program: allowedKaprogPrograms[0] || '' } : {}) } : undefined
    });
  }

  function openEdit(kind, record) {
    setEditingId(record.id);
    const configs = {
      agreement: { title: 'Edit dokumen kerja sama induk', fields: AGREEMENT_FIELDS },
      pklAdmin: { title: 'Edit pedoman / agenda PKL sekolah', fields: PKL_ADMIN_FIELDS },
      synchronization: { title: 'Edit sinkronisasi / kegiatan industri', fields: SYNC_FIELDS },
      proposal: { title: 'Edit usulan mitra / PKS jurusan', fields: PROPOSAL_FIELDS },
      tefa: { title: 'Edit kegiatan Teaching Factory', fields: TEFA_FIELDS },
      placement: { title: 'Edit penempatan PKL jurusan', fields: PLACEMENT_FIELDS },
      partner: { title: 'Edit mitra DUDI', fields: PARTNER_FIELDS },
      monitoring: { title: 'Edit monitoring PKL', fields: MONITORING_FIELDS },
      job: { title: 'Edit lowongan BKK', fields: JOB_FIELDS },
      jobfair: { title: 'Edit Job Fair / Rekrutmen Bersama', fields: JOB_FAIR_FIELDS },
      alumni: { title: 'Perbarui tracer study alumni', fields: ALUMNI_FIELDS },
      program: { title: 'Edit program keahlian', fields: PROGRAM_FIELDS },
      mentorAssignment: { title: 'Ubah penugasan guru pembimbing PKL', fields: MENTOR_ASSIGNMENT_FIELDS }
    };
    const config = configs[kind];
    setModal({ kind, ...config, fields: scopeKaprogFields(config.fields, kind), record: { ...record } });
  }

  async function saveModal(values) {
    const clean = { ...values };
    if (modal.kind === 'mentorAssignment') {
      if (!clean.teacherName?.trim() || !clean.username?.trim() || !clean.program || !clean.className?.trim()) {
        throw new Error('Lengkapi nama guru, username e-Rapor, program keahlian, dan kelas penugasan.');
      }
      const username = normalizePklMentorUsername(clean.username);
      const duplicate = mentorAssignments.some((item) =>
        item.id !== editingId && item.status === 'Aktif' &&
        normalizePklMentorUsername(item.username) === username &&
        item.className.trim().toLowerCase() === clean.className.trim().toLowerCase()
      );
      if (duplicate) throw new Error('Guru tersebut sudah ditugaskan pada kelas ini.');
      const record = {
        ...clean,
        id: editingId || 'GPM-' + String(Date.now()).slice(-6),
        teacherName: clean.teacherName.trim(),
        username,
        className: clean.className.trim(),
        assignedAt: editingId ? (mentorAssignments.find((item) => item.id === editingId)?.assignedAt || new Date().toISOString().slice(0, 10)) : new Date().toISOString().slice(0, 10)
      };
      const nextAssignments = editingId
        ? mentorAssignments.map((item) => item.id === editingId ? record : item)
        : [record, ...mentorAssignments];
      setMentorAssignments(nextAssignments);
      writePklMentorAssignments(nextAssignments);
      notify('Penugasan guru pembimbing diperbarui. Menu PKL akan tersedia pada akun guru sesuai username dan kelas yang ditunjuk.');
      setModal(null);
      setEditingId(null);
      return;
    }
    if (modal.kind === 'agreement') {
      if (!clean.partner?.trim() || !clean.reference?.trim() || !clean.signedDate || !clean.expires) throw new Error('Lengkapi mitra, nomor dokumen, dan masa berlaku kerja sama.');
      clean.partner = clean.partner.trim();
      clean.reference = clean.reference.trim();
    } else if (modal.kind === 'pklAdmin') {
      if (!clean.year?.trim() || !clean.guideline?.trim() || !clean.letter?.trim() || !clean.startDate || !clean.endDate) throw new Error('Lengkapi tahun ajaran, pedoman, referensi pengajuan surat, dan rentang tanggal PKL.');
      if (clean.endDate < clean.startDate) throw new Error('Tanggal akhir tidak boleh mendahului tanggal mulai.');
    } else if (modal.kind === 'synchronization') {
      if (!clean.activity?.trim() || !clean.topic?.trim() || !clean.industrySpeaker?.trim() || !clean.date) throw new Error('Lengkapi nama kegiatan, topik, narasumber, dan tanggal.');
    } else if (modal.kind === 'proposal') {
      if (!clean.program || (isKaprog && !isAdmin && !allowedKaprogPrograms.includes(clean.program))) throw new Error('Program keahlian tidak termasuk cakupan akun Kaprog ini.');
      if (!clean.company?.trim() || !clean.sector?.trim() || !clean.competency?.trim() || !clean.proposedBy?.trim()) throw new Error('Lengkapi mitra, bidang, kesesuaian kompetensi, dan pengusul.');
    } else if (modal.kind === 'tefa') {
      if (!clean.unit?.trim() || !clean.product?.trim() || !clean.schedule?.trim()) throw new Error('Lengkapi unit, produk/jasa, dan jadwal operasional.');
      clean.students = Number(clean.students || 0);
    } else if (modal.kind === 'placement') {
      if (!clean.program || (isKaprog && !isAdmin && !allowedKaprogPrograms.includes(clean.program))) throw new Error('Program keahlian tidak termasuk cakupan akun Kaprog ini.');
      if (!clean.student?.trim() || !clean.nis?.trim() || !clean.className?.trim() || !clean.company?.trim() || !clean.schoolMentor?.trim()) throw new Error('Lengkapi identitas siswa, mitra PKL, dan pembimbing sekolah.');
      if (clean.endDate && clean.startDate && clean.endDate < clean.startDate) throw new Error('Tanggal selesai tidak boleh lebih awal dari tanggal mulai.');
      clean.student = clean.student.trim();
      clean.company = clean.company.trim();
      clean.nis = clean.nis.trim();
    } else if (modal.kind === 'partner') {
      if (!clean.name?.trim() || !clean.sector?.trim() || !clean.contactPerson?.trim() || !clean.phone?.trim() || !clean.address?.trim()) throw new Error('Lengkapi nama mitra, bidang, narahubung, kontak, dan alamat.');
      clean.name = clean.name.trim();
      clean.contactPerson = clean.contactPerson.trim();
    } else if (modal.kind === 'monitoring') {
      if (!clean.student?.trim() || !clean.company?.trim() || !clean.date || !clean.technicalCompetency?.trim()) throw new Error('Lengkapi siswa, tempat PKL, tanggal, dan kompetensi teknis yang dipantau.');
      if (clean.finalScore !== '' && clean.finalScore != null && (Number(clean.finalScore) < 0 || Number(clean.finalScore) > 100)) throw new Error('Nilai akhir PKL harus berada pada rentang 0 sampai 100.');
      clean.student = clean.student.trim();
      clean.company = clean.company.trim();
      clean.finalScore = Number(clean.finalScore || 0);
    } else if (modal.kind === 'job') {
      if (!clean.title?.trim() || !clean.company?.trim() || !clean.deadline || Number(clean.vacancies) < 1) throw new Error('Lengkapi posisi, perusahaan, batas lamaran, dan kebutuhan tenaga kerja.');
      clean.vacancies = Number(clean.vacancies);
    } else if (modal.kind === 'jobfair') {
      if (!clean.event?.trim() || !clean.venue?.trim() || !clean.date) throw new Error('Lengkapi nama kegiatan, tempat, dan tanggal Job Fair.');
      clean.companies = Number(clean.companies || 0);
      clean.vacancies = Number(clean.vacancies || 0);
      clean.participants = Number(clean.participants || 0);
    } else if (modal.kind === 'alumni') {
      if (!clean.company?.trim()) throw new Error('Tempat kerja atau perguruan tinggi wajib diisi.');
    } else if (modal.kind === 'program') {
      if (!clean.head?.trim() || !clean.teachingFactory?.trim() || !clean.certification?.trim()) throw new Error('Lengkapi kepala program, progres sertifikasi, dan program teaching factory.');
      clean.students = Number(clean.students || 0);
    }

    const setters = {
      agreement: setAgreements,
      pklAdmin: setPklAdmin,
      synchronization: setSynchronizations,
      proposal: setProposals,
      tefa: setTefa,
      placement: setPlacements,
      partner: setPartners,
      monitoring: setMonitorings,
      job: setJobs,
      jobfair: setJobFairs,
      alumni: setAlumni,
      program: setPrograms
    };
    const setter = setters[modal.kind];
    if (editingId) {
      setter((current) => current.map((item) => item.id === editingId ? { ...item, ...clean } : item));
      notify('Data diperbarui pada simulasi preview.');
    } else {
      setter((current) => [{ ...clean, id: 'SIM-' + String(Date.now()).slice(-5) }, ...current]);
      notify('Data ditambahkan pada simulasi preview.');
    }
    setModal(null);
    setEditingId(null);
  }

  function exportCsv(filename, rows) {
    if (!rows.length) { notify('Tidak ada data untuk diekspor.'); return; }
    const columns = Object.keys(rows[0]);
    const quote = (value) => '"' + String(value ?? '').replace(/"/g, '""') + '"';
    const csv = [columns.join(','), ...rows.map((row) => columns.map((key) => quote(row[key])).join(','))].join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
    notify('CSV dibuat dari data simulasi preview.');
  }

  function tableTools(placeholder, statusOptions = []) {
    return (
      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="relative min-w-0 flex-1"><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={placeholder} className="field-control min-h-10 w-full pl-9 text-xs"/></label>
        {statusOptions.length > 0 && <select aria-label="Filter status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="field-control min-h-10 sm:w-56"><option>Semua Status</option>{statusOptions.map((value) => <option key={value}>{value}</option>)}</select>}
      </div>
    );
  }

  const summaryItems = [
    ['Penempatan PKL jurusan', placements.length, activePlacements + ' sedang PKL', BriefcaseBusiness, 'blue'],
    ['MoU / PKS induk aktif', agreements.filter((item) => item.status === 'Aktif').length, agreements.filter((item) => item.status === 'Perlu Perpanjangan').length + ' perlu perpanjangan', Handshake, 'green'],
    ['Agenda sinkronisasi / Guru Tamu', synchronizations.filter((item) => item.status !== 'Selesai').length, 'Kegiatan belum selesai', CalendarDays, 'amber'],
    ['Kegiatan TeFa berjalan', tefa.filter((item) => item.status === 'Berjalan').length, tefa.length + ' unit / produksi contoh', Building2, 'violet']
  ];


  function renderDashboard() {
    return (
      <div className="space-y-5">
        <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {summaryItems.map(([label, value, hint, Icon, tone]) => {
            const toneMap = { blue: 'text-blue-700 bg-blue-50', green: 'text-emerald-700 bg-emerald-50', amber: 'text-amber-800 bg-amber-50', violet: 'text-violet-700 bg-violet-50' };
            return <div key={label} className="rounded-2xl border border-line bg-white p-4"><div className="flex items-start justify-between gap-2"><span className="text-xs text-muted">{label}</span><span className={'rounded-xl p-2 ' + toneMap[tone]}><Icon size={17}/></span></div><div className="mt-2 text-2xl font-bold tabular-nums text-ink">{value}</div><p className="mt-1 text-[10px] text-muted">{hint}</p></div>;
          })}
        </section>
        <section className="rounded-2xl border border-line bg-white">
          <div className="border-b border-line px-4 py-3"><h2 className="text-sm font-bold text-ink">Penempatan PKL jurusan yang perlu diperhatikan</h2></div>
          <DataTable label="Penempatan PKL yang perlu diperhatikan" minWidth="830px">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">Siswa</th><th className="px-3 py-3">Program</th><th className="px-3 py-3">Mitra</th><th className="px-3 py-3">Pembimbing</th><th className="px-3 py-3">Status</th></tr></thead>
            <tbody className="divide-y divide-line">
              {placements.filter((item) => ['Menunggu Penempatan', 'Perlu Penempatan Ulang'].includes(item.status)).map((item) => <tr key={item.id} className="hover:bg-slate-50/70"><td className="px-3 py-3 font-semibold text-ink">{item.student}<span className="block text-[10px] font-normal text-muted">{item.className}</span></td><td className="px-3 py-3">{item.program}</td><td className="px-3 py-3">{item.company}</td><td className="px-3 py-3">{item.schoolMentor}</td><td className="px-3 py-3"><Status value={item.status}/></td></tr>)}
              {placementFollowUp === 0 && <TableEmpty colSpan={5}>Tidak ada penempatan yang perlu ditindaklanjuti.</TableEmpty>}
            </tbody>
          </DataTable>
        </section>
        <section className="rounded-2xl border border-line bg-white">
          <div className="border-b border-line px-4 py-3"><h2 className="text-sm font-bold text-ink">Dokumen MoU / PKS induk yang perlu diperpanjang</h2></div>
          <DataTable label="Masa berlaku kerja sama mitra" minWidth="760px">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">Perusahaan / Instansi</th><th className="px-3 py-3">Jenis Dokumen</th><th className="px-3 py-3">Berlaku Sampai</th><th className="px-3 py-3">Status</th></tr></thead>
            <tbody className="divide-y divide-line">
              {agreements.filter((item) => item.status === 'Perlu Perpanjangan').map((item) => <tr key={item.id} className="hover:bg-slate-50/70"><td className="px-3 py-3 font-semibold text-ink">{item.partner}</td><td className="px-3 py-3">{item.documentType}</td><td className="px-3 py-3">{formatDate(item.expires)}</td><td className="px-3 py-3"><Status value={item.status}/></td></tr>)}
              {agreements.filter((item) => item.status === 'Perlu Perpanjangan').length === 0 && <TableEmpty colSpan={4}>Semua dokumen kerja sama induk masih aktif.</TableEmpty>}
            </tbody>
          </DataTable>
        </section>
      </div>
    );
  }


  function renderAgreements() {
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="text-base font-bold text-ink">Dokumen kerja sama tingkat sekolah</h2><p className="mt-1 text-xs text-muted">Hubin mengelola MoU induk, nomor dokumen resmi, dan arsip seluruh mitra sekolah.</p></div>
          <div className="flex gap-2"><button type="button" onClick={() => exportCsv('mou-pks-induk-preview.csv', filteredAgreements)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button><button type="button" onClick={() => openCreate('agreement')} className="button-primary min-h-10 gap-2"><Plus size={15}/>Tambah Dokumen</button></div>
        </div>
        {tableTools('Cari mitra, nomor dokumen, atau jenis kerja sama...', ['Aktif', 'Perlu Perpanjangan', 'Tidak Aktif'])}
        <DataTable label="Tabel MoU dan PKS induk sekolah" minWidth="1100px">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">No.</th><th className="px-3 py-3">Perusahaan / Instansi</th><th className="px-3 py-3">Jenis Dokumen</th><th className="px-3 py-3">Nomor Dokumen Sekolah</th><th className="px-3 py-3">Tanggal Tanda Tangan</th><th className="px-3 py-3">Berlaku Sampai</th><th className="px-3 py-3">Arsip</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Aksi</th></tr></thead>
          <tbody className="divide-y divide-line">{filteredAgreements.map((item,index)=><tr key={item.id} className="hover:bg-slate-50/70"><td className="px-3 py-3 text-muted">{index+1}</td><td className="px-3 py-3 font-semibold text-ink">{item.partner}</td><td className="px-3 py-3">{item.documentType}</td><td className="px-3 py-3">{item.reference}</td><td className="px-3 py-3 whitespace-nowrap">{formatDate(item.signedDate)}</td><td className="px-3 py-3 whitespace-nowrap">{formatDate(item.expires)}</td><td className="px-3 py-3"><Status value={item.archive}/></td><td className="px-3 py-3"><Status value={item.status}/></td><td className="px-3 py-3"><button type="button" onClick={()=>openEdit('agreement',item)} className="font-semibold text-brand-700 hover:underline">Edit</button></td></tr>)}{!filteredAgreements.length&&<TableEmpty colSpan={9}>Dokumen kerja sama tidak ditemukan.</TableEmpty>}</tbody>
        </DataTable>
      </div>
    );
  }

  function renderPklAdmin() {
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="text-base font-bold text-ink">Pedoman dan kalender PKL sekolah</h2><p className="mt-1 text-xs text-muted">Hubin mengatur pedoman umum dan kalender PKL seluruh jurusan serta menyiapkan data pengajuan surat pengantar untuk diproses Kepala TU.</p></div>
          <div className="flex gap-2"><button type="button" onClick={()=>exportCsv('administrasi-pkl-sekolah-preview.csv',filteredPklAdmin)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button><button type="button" onClick={()=>openCreate('pklAdmin')} className="button-primary min-h-10 gap-2"><Plus size={15}/>Tambah Agenda</button></div>
        </div>
        {tableTools('Cari tahun ajaran, pedoman, referensi pengajuan, atau program...',['Berlaku','Berjalan','Selesai','Perlu Revisi'])}
        <DataTable label="Tabel pedoman dan kalender PKL sekolah" minWidth="1060px">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">No.</th><th className="px-3 py-3">Tahun Ajaran</th><th className="px-3 py-3">Cakupan</th><th className="px-3 py-3">Pedoman / Agenda</th><th className="px-3 py-3">Mulai</th><th className="px-3 py-3">Selesai</th><th className="px-3 py-3">Pengajuan ke Kepala TU</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Aksi</th></tr></thead>
          <tbody className="divide-y divide-line">{filteredPklAdmin.map((item,index)=><tr key={item.id} className="hover:bg-slate-50/70"><td className="px-3 py-3 text-muted">{index+1}</td><td className="px-3 py-3">{item.year}</td><td className="px-3 py-3">{item.program}</td><td className="px-3 py-3 font-semibold text-ink">{item.guideline}</td><td className="px-3 py-3 whitespace-nowrap">{formatDate(item.startDate)}</td><td className="px-3 py-3 whitespace-nowrap">{formatDate(item.endDate)}</td><td className="px-3 py-3">{item.letter}</td><td className="px-3 py-3"><Status value={item.status}/></td><td className="px-3 py-3"><button type="button" onClick={()=>openEdit('pklAdmin',item)} className="font-semibold text-brand-700 hover:underline">Edit</button></td></tr>)}{!filteredPklAdmin.length&&<TableEmpty colSpan={9}>Agenda PKL tidak ditemukan.</TableEmpty>}</tbody>
        </DataTable>
      </div>
    );
  }

  function renderSynchronizations() {
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="text-base font-bold text-ink">Sinkronisasi dan program peningkatan kompetensi</h2><p className="mt-1 text-xs text-muted">Hubin mengoordinasikan jadwal/anggaran sekolah; Kaprog menyiapkan materi CP/ATP dan kebutuhan teknis jurusan.</p></div>
          <div className="flex gap-2"><button type="button" onClick={()=>exportCsv('sinkronisasi-guru-tamu-preview.csv',filteredSynchronizations)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button><button type="button" onClick={()=>openCreate('synchronization')} className="button-primary min-h-10 gap-2"><Plus size={15}/>Tambah Kegiatan</button></div>
        </div>
        {tableTools('Cari kegiatan, program, topik, atau narasumber...',['Persiapan','Berjalan','Selesai','Ditunda'])}
        <DataTable label="Tabel sinkronisasi kurikulum dan guru tamu" minWidth="1260px">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">No.</th><th className="px-3 py-3">Tanggal</th><th className="px-3 py-3">Program</th><th className="px-3 py-3">Jenis Kegiatan</th><th className="px-3 py-3">Topik / Kompetensi</th><th className="px-3 py-3">Narasumber / DUDI</th><th className="px-3 py-3">Anggaran</th><th className="px-3 py-3">Laporan</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Aksi</th></tr></thead>
          <tbody className="divide-y divide-line">{filteredSynchronizations.map((item,index)=><tr key={item.id} className="align-top hover:bg-slate-50/70"><td className="px-3 py-3 text-muted">{index+1}</td><td className="px-3 py-3 whitespace-nowrap">{formatDate(item.date)}</td><td className="px-3 py-3">{item.program}</td><td className="px-3 py-3">{item.type}</td><td className="px-3 py-3 max-w-[240px] whitespace-normal">{item.topic}</td><td className="px-3 py-3">{item.industrySpeaker}</td><td className="px-3 py-3"><Status value={item.budget}/></td><td className="px-3 py-3"><Status value={item.report}/></td><td className="px-3 py-3"><Status value={item.status}/></td><td className="px-3 py-3"><button type="button" onClick={()=>openEdit('synchronization',item)} className="font-semibold text-brand-700 hover:underline">Edit</button></td></tr>)}{!filteredSynchronizations.length&&<TableEmpty colSpan={10}>Kegiatan tidak ditemukan.</TableEmpty>}</tbody>
        </DataTable>
      </div>
    );
  }

  function renderProposals() {
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="text-base font-bold text-ink">Usulan calon mitra dan draf PKS teknis jurusan</h2><p className="mt-1 text-xs text-muted">Kaprog mengusulkan DUDI yang sesuai kompetensi dan menyiapkan draf teknis; legalitas MoU induk tetap dikelola Hubin.</p></div>
          <div className="flex gap-2"><button type="button" onClick={()=>exportCsv('usulan-mitra-jurusan-preview.csv',filteredProposals)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button><button type="button" onClick={()=>openCreate('proposal')} className="button-primary min-h-10 gap-2"><Plus size={15}/>Usulkan Mitra</button></div>
        </div>
        {tableTools('Cari jurusan, perusahaan, bidang, atau kompetensi...', ['Usulan Baru','Menunggu Persetujuan Hubin','Revisi Teknis','Disetujui','Ditolak'])}
        <DataTable label="Tabel usulan mitra jurusan" minWidth="1160px">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">No.</th><th className="px-3 py-3">Jurusan</th><th className="px-3 py-3">Calon DUDI</th><th className="px-3 py-3">Bidang</th><th className="px-3 py-3">Kesesuaian Kompetensi</th><th className="px-3 py-3">Pengusul</th><th className="px-3 py-3">Draf PKS Teknis</th><th className="px-3 py-3">Status Usulan</th><th className="px-3 py-3">Aksi</th></tr></thead>
          <tbody className="divide-y divide-line">{filteredProposals.map((item,index)=><tr key={item.id} className="align-top hover:bg-slate-50/70"><td className="px-3 py-3 text-muted">{index+1}</td><td className="px-3 py-3 font-semibold text-ink">{item.program}</td><td className="px-3 py-3">{item.company}</td><td className="px-3 py-3">{item.sector}</td><td className="max-w-[240px] whitespace-normal px-3 py-3">{item.competency}</td><td className="px-3 py-3">{item.proposedBy}</td><td className="px-3 py-3"><Status value={item.pksDraft}/></td><td className="px-3 py-3"><Status value={item.status}/></td><td className="px-3 py-3"><button type="button" onClick={()=>openEdit('proposal',item)} className="font-semibold text-brand-700 hover:underline">Edit</button></td></tr>)}{!filteredProposals.length&&<TableEmpty colSpan={9}>Usulan mitra tidak ditemukan.</TableEmpty>}</tbody>
        </DataTable>
      </div>
    );
  }

  function renderTefa() {
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="text-base font-bold text-ink">Operasional Teaching Factory dan Unit Produksi</h2><p className="mt-1 text-xs text-muted">Hubin memantau dan mengoordinasikan pelaksanaan Teaching Factory serta Unit Produksi lintas program keahlian; operasional teknis harian tetap dicatat oleh jurusan.</p></div>
          <div className="flex gap-2"><button type="button" onClick={()=>exportCsv('teaching-factory-preview.csv',filteredTefa)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button><button type="button" onClick={()=>openCreate('tefa')} className="button-primary min-h-10 gap-2"><Plus size={15}/>Tambah Produksi</button></div>
        </div>
        {tableTools('Cari unit, produk/jasa, atau program...', ['Persiapan','Berjalan','Selesai','Perlu Tindak Lanjut'])}
        <DataTable label="Tabel Teaching Factory" minWidth="1120px">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">No.</th><th className="px-3 py-3">Jurusan</th><th className="px-3 py-3">Unit TeFa</th><th className="px-3 py-3">Produk / Jasa</th><th className="px-3 py-3">Jadwal Siswa</th><th className="px-3 py-3">Siswa Terlibat</th><th className="px-3 py-3">Kontrol Kualitas</th><th className="px-3 py-3">Status Produksi</th><th className="px-3 py-3">Aksi</th></tr></thead>
          <tbody className="divide-y divide-line">{filteredTefa.map((item,index)=><tr key={item.id} className="align-top hover:bg-slate-50/70"><td className="px-3 py-3 text-muted">{index+1}</td><td className="px-3 py-3 font-semibold text-ink">{item.program}</td><td className="px-3 py-3">{item.unit}</td><td className="px-3 py-3">{item.product}</td><td className="px-3 py-3 whitespace-nowrap">{item.schedule}</td><td className="px-3 py-3 text-center tabular-nums">{item.students}</td><td className="px-3 py-3"><Status value={item.quality}/></td><td className="px-3 py-3"><Status value={item.status}/></td><td className="px-3 py-3"><button type="button" onClick={()=>openEdit('tefa',item)} className="font-semibold text-brand-700 hover:underline">Edit</button></td></tr>)}{!filteredTefa.length&&<TableEmpty colSpan={9}>Data produksi tidak ditemukan.</TableEmpty>}</tbody>
        </DataTable>
      </div>
    );
  }


  function revokeMentorAssignment(id) {
    const nextAssignments = mentorAssignments.map((item) => item.id === id ? { ...item, status: 'Dicabut' } : item);
    setMentorAssignments(nextAssignments);
    writePklMentorAssignments(nextAssignments);
    notify('Akses tugas pembimbing PKL sudah dicabut pada simulasi preview.');
  }

  function renderMentorAssignments() {
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-ink">Penugasan Guru Pembimbing PKL</h2>
            <p className="mt-1 text-xs text-muted">Hubin menunjuk guru berdasarkan username akun e-Rapor dan kelas yang dibimbing. Hanya akun yang aktif dalam daftar ini yang memperoleh menu Monitoring Jurnal & Nilai PKL serta Pembimbing Industri.</p>
          </div>
          <button type="button" onClick={() => openCreate('mentorAssignment')} className="button-primary min-h-10 gap-2"><Plus size={15}/>Tunjuk Guru</button>
        </div>
        <div className="rounded-xl border border-blue-100 bg-blue-50/60 px-3 py-2 text-xs leading-5 text-blue-900">
          Mode preview: penugasan tersimpan sementara pada browser ini. Username harus sama persis dengan username login guru. Integrasi penyimpanan lintas perangkat akan dilakukan pada backend setelah rancangan disetujui.
        </div>
        {tableTools('Cari nama guru, username, jurusan, atau kelas...', ['Aktif', 'Dicabut'])}
        <DataTable label="Tabel penugasan guru pembimbing PKL" minWidth="930px">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            <tr><th className="px-3 py-3">No.</th><th className="px-3 py-3">Nama Guru</th><th className="px-3 py-3">Username Akun</th><th className="px-3 py-3">Program</th><th className="px-3 py-3">Kelas Bimbingan</th><th className="px-3 py-3">Tanggal Penugasan</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Aksi</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filteredMentorAssignments.map((item,index)=>(
              <tr key={item.id} className="hover:bg-slate-50/70">
                <td className="px-3 py-3 text-muted">{index+1}</td>
                <td className="px-3 py-3 font-semibold text-ink">{item.teacherName}</td>
                <td className="px-3 py-3">{item.username}</td>
                <td className="px-3 py-3">{item.program}</td>
                <td className="px-3 py-3">{item.className}</td>
                <td className="px-3 py-3 whitespace-nowrap">{formatDate(item.assignedAt)}</td>
                <td className="px-3 py-3"><Status value={item.status}/></td>
                <td className="px-3 py-3 whitespace-nowrap">
                  <button type="button" onClick={() => openEdit('mentorAssignment',item)} className="font-semibold text-brand-700 hover:underline">Edit</button>
                  {item.status === 'Aktif' && <button type="button" onClick={() => revokeMentorAssignment(item.id)} className="ml-3 font-semibold text-rose-700 hover:underline">Cabut</button>}
                </td>
              </tr>
            ))}
            {!filteredMentorAssignments.length && <TableEmpty colSpan={8}>Belum ada guru yang ditunjuk.</TableEmpty>}
          </tbody>
        </DataTable>
      </div>
    );
  }

  function renderIndustryMentor() {
    return (
      <div className="space-y-4">
        <div>
          <h2 className="text-base font-bold text-ink">Pembimbing Industri</h2>
          <p className="mt-1 text-xs text-muted">Daftar siswa dan mitra yang berada pada kelas penugasan Anda. Hubin mengatur penunjukan guru; Kaprog tidak otomatis memperoleh akses ke menu ini.</p>
        </div>
        <div className="rounded-xl border border-line bg-white px-4 py-3 text-xs text-muted">
          Kelas dalam penugasan: <strong className="text-ink">{isAdmin ? 'Semua kelas (pratinjau Admin)' : assignedClassNames.join(', ') || 'Belum ada penugasan'}</strong>
        </div>
        <DataTable label="Tabel siswa bimbingan industri" minWidth="1020px">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            <tr><th className="px-3 py-3">No.</th><th className="px-3 py-3">Peserta Didik</th><th className="px-3 py-3">NIS / Kelas</th><th className="px-3 py-3">Program</th><th className="px-3 py-3">Mitra DUDI</th><th className="px-3 py-3">Pembimbing Industri</th><th className="px-3 py-3">Periode PKL</th><th className="px-3 py-3">Status</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {teacherPlacementRows.map((item,index)=>(
              <tr key={item.id} className="hover:bg-slate-50/70">
                <td className="px-3 py-3 text-muted">{index+1}</td>
                <td className="px-3 py-3 font-semibold text-ink">{item.student}</td>
                <td className="px-3 py-3">{item.nis}<span className="block text-[10px] text-muted">{item.className}</span></td>
                <td className="px-3 py-3">{item.program}</td>
                <td className="px-3 py-3">{item.company}</td>
                <td className="px-3 py-3">{item.industryMentor || 'Belum ditetapkan'}</td>
                <td className="px-3 py-3 whitespace-nowrap">{formatDate(item.startDate)} – {formatDate(item.endDate)}</td>
                <td className="px-3 py-3"><Status value={item.status}/></td>
              </tr>
            ))}
            {!teacherPlacementRows.length && <TableEmpty colSpan={8}>Tidak ada siswa pada kelas penugasan Anda.</TableEmpty>}
          </tbody>
        </DataTable>
      </div>
    );
  }

  function renderPlacements() {
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="text-base font-bold text-ink">Penempatan PKL per Program Keahlian</h2><p className="mt-1 text-xs text-muted">Kaprog memetakan siswa ke mitra yang sesuai kompetensi dan mengusulkan pembimbing produktif. Hubin menyiapkan data pengajuan; surat pengantar resmi diterbitkan oleh Kepala TU.</p></div>
          <div className="flex flex-wrap gap-2"><button type="button" onClick={() => exportCsv('penempatan-pkl-preview.csv', filteredPlacements)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button><button type="button" onClick={() => openCreate('placement')} className="button-primary min-h-10 gap-2"><Plus size={15}/>Tambah Penempatan</button></div>
        </div>
        {tableTools('Cari nama siswa, NIS, kelas, atau mitra...', ['Menunggu Penempatan', 'Berjalan', 'Selesai', 'Perlu Penempatan Ulang'])}
        <DataTable label="Tabel penempatan PKL" minWidth="1260px">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">No.</th><th className="px-3 py-3"><SortButton label="Peserta Didik" column="student" sort={sort} onSort={toggleSort}/></th><th className="px-3 py-3">NIS / Kelas</th><th className="px-3 py-3">Program</th><th className="px-3 py-3">Mitra DUDI</th><th className="px-3 py-3">Usulan Pembimbing Produktif</th><th className="px-3 py-3">Periode PKL</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Aksi</th></tr></thead>
          <tbody className="divide-y divide-line">
            {filteredPlacements.map((item, index) => <tr key={item.id} className="align-top hover:bg-slate-50/70"><td className="px-3 py-3 tabular-nums text-muted">{index+1}</td><td className="px-3 py-3 font-semibold text-ink">{item.student}</td><td className="px-3 py-3">{item.nis}<span className="block text-[10px] text-muted">{item.className}</span></td><td className="px-3 py-3">{item.program}</td><td className="px-3 py-3">{item.company}</td><td className="px-3 py-3">{item.schoolMentor}</td><td className="whitespace-nowrap px-3 py-3">{formatDate(item.startDate)} – {formatDate(item.endDate)}</td><td className="px-3 py-3"><Status value={item.status}/></td><td className="px-3 py-3"><button type="button" onClick={() => openEdit('placement',item)} className="font-semibold text-brand-700 hover:underline">Edit</button></td></tr>)}
            {!filteredPlacements.length && <TableEmpty colSpan={9}>Data penempatan PKL tidak ditemukan.</TableEmpty>}
          </tbody>
        </DataTable>
      </div>
    );
  }

  function renderPartners() {
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-base font-bold text-ink">Direktori Mitra Dunia Usaha dan Dunia Industri</h2><p className="mt-1 text-xs text-muted">Referensi mitra sekolah; usulan kemitraan khusus jurusan dicatat pada menu Usulan Mitra & PKS Jurusan.</p></div><div className="flex gap-2"><button type="button" onClick={() => exportCsv('mitra-dudi-preview.csv',filteredPartners)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button><button type="button" onClick={() => openCreate('partner')} className="button-primary min-h-10 gap-2"><Plus size={15}/>Tambah Mitra</button></div></div>
        {tableTools('Cari nama mitra, bidang, atau narahubung...', ['Aktif', 'Perlu Perpanjangan', 'Tidak Aktif'])}
        <DataTable label="Tabel mitra DUDI" minWidth="1160px">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">No.</th><th className="px-3 py-3"><SortButton label="Nama Mitra" column="name" sort={sort} onSort={toggleSort}/></th><th className="px-3 py-3">Bidang Industri</th><th className="px-3 py-3">Narahubung</th><th className="px-3 py-3">Kontak</th><th className="px-3 py-3">Bentuk Kerja Sama</th><th className="px-3 py-3">MoU Berlaku Sampai</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Aksi</th></tr></thead>
          <tbody className="divide-y divide-line">
            {filteredPartners.map((item,index)=><tr key={item.id} className="hover:bg-slate-50/70"><td className="px-3 py-3 text-muted">{index+1}</td><td className="px-3 py-3 font-semibold text-ink">{item.name}<span className="block text-[10px] font-normal text-muted">{item.address}</span></td><td className="px-3 py-3">{item.sector}</td><td className="px-3 py-3">{item.contactPerson}</td><td className="whitespace-nowrap px-3 py-3">{item.phone}</td><td className="px-3 py-3">{item.programs}</td><td className="whitespace-nowrap px-3 py-3">{formatDate(item.mouUntil)}</td><td className="px-3 py-3"><Status value={item.status}/></td><td className="px-3 py-3"><button type="button" onClick={()=>openEdit('partner',item)} className="font-semibold text-brand-700 hover:underline">Edit</button></td></tr>)}
            {!filteredPartners.length && <TableEmpty colSpan={9}>Mitra tidak ditemukan.</TableEmpty>}
          </tbody>
        </DataTable>
      </div>
    );
  }

  function renderMonitoring() {
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-base font-bold text-ink">Monitoring Jurnal & Nilai PKL</h2><p className="mt-1 text-xs text-muted">Menu ini hanya tersedia bagi guru yang ditunjuk Hubin. Daftar data dibatasi pada kelas sesuai penugasan.</p></div><div className="flex gap-2"><button type="button" onClick={()=>exportCsv('monitoring-pkl-preview.csv',filteredMonitorings)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button><button type="button" onClick={()=>openCreate('monitoring')} className="button-primary min-h-10 gap-2"><Plus size={15}/>Tambah Monitoring</button></div></div>
        {tableTools('Cari nama siswa, kelas, mitra, atau catatan...', ['Belum Diisi', 'Menunggu Validasi', 'Tervalidasi'])}
        <DataTable label="Tabel monitoring jurnal teknis dan nilai akhir PKL" minWidth="1440px">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">No.</th><th className="px-3 py-3"><SortButton label="Tanggal" column="date" sort={sort} onSort={toggleSort}/></th><th className="px-3 py-3">Peserta Didik</th><th className="px-3 py-3">Kelas</th><th className="px-3 py-3">Program</th><th className="px-3 py-3">Mitra</th><th className="px-3 py-3">Jurnal / Logbook</th><th className="px-3 py-3">Kunjungan Sekolah</th><th className="px-3 py-3">Kompetensi Teknis</th><th className="px-3 py-3">Nilai Akhir PKL</th><th className="px-3 py-3">Catatan</th><th className="px-3 py-3">Aksi</th></tr></thead>
          <tbody className="divide-y divide-line">
            {teacherMonitoringRows.map((item,index)=><tr key={item.id} className="align-top hover:bg-slate-50/70"><td className="px-3 py-3 text-muted">{index+1}</td><td className="whitespace-nowrap px-3 py-3">{formatDate(item.date)}</td><td className="px-3 py-3 font-semibold text-ink">{item.student}</td><td className="px-3 py-3">{item.className}</td><td className="px-3 py-3">{item.program}</td><td className="px-3 py-3">{item.company}</td><td className="px-3 py-3"><Status value={item.logbook}/></td><td className="px-3 py-3"><Status value={item.schoolVisit}/></td><td className="max-w-[220px] whitespace-normal px-3 py-3">{item.technicalCompetency}</td><td className="px-3 py-3 text-center tabular-nums font-semibold">{item.finalScore || '—'}</td><td className="max-w-[220px] whitespace-normal px-3 py-3">{item.note}</td><td className="px-3 py-3"><button type="button" onClick={()=>openEdit('monitoring',item)} className="font-semibold text-brand-700 hover:underline">Edit</button></td></tr>)}
            {!teacherMonitoringRows.length && <TableEmpty colSpan={12}>Tidak ada data PKL pada kelas penugasan Anda.</TableEmpty>}
          </tbody>
        </DataTable>
      </div>
    );
  }


  function renderJobFairs() {
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="text-base font-bold text-ink">Job Fair & Rekrutmen Bersama Tingkat Sekolah</h2><p className="mt-1 text-xs text-muted">Hubin mengoordinasikan perusahaan/HRD, kebutuhan rekrutmen massal, peserta, dan rekap penempatan lulusan lintas jurusan.</p></div>
          <div className="flex gap-2"><button type="button" onClick={()=>exportCsv('job-fair-rekrutmen-sekolah-preview.csv',filteredJobFairs)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button><button type="button" onClick={()=>openCreate('jobfair')} className="button-primary min-h-10 gap-2"><Plus size={15}/>Tambah Kegiatan</button></div>
        </div>
        {tableTools('Cari nama Job Fair atau tempat kegiatan...',['Persiapan','Berjalan','Selesai','Ditunda'])}
        <DataTable label="Tabel Job Fair dan rekrutmen sekolah" minWidth="1080px">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">No.</th><th className="px-3 py-3">Nama Kegiatan</th><th className="px-3 py-3">Tanggal</th><th className="px-3 py-3">Tempat</th><th className="px-3 py-3">Perusahaan / HRD</th><th className="px-3 py-3">Posisi Dibuka</th><th className="px-3 py-3">Peserta</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Aksi</th></tr></thead>
          <tbody className="divide-y divide-line">{filteredJobFairs.map((item,index)=><tr key={item.id} className="hover:bg-slate-50/70"><td className="px-3 py-3 text-muted">{index+1}</td><td className="px-3 py-3 font-semibold text-ink">{item.event}</td><td className="px-3 py-3 whitespace-nowrap">{formatDate(item.date)}</td><td className="px-3 py-3">{item.venue}</td><td className="px-3 py-3 text-center">{item.companies}</td><td className="px-3 py-3 text-center">{item.vacancies}</td><td className="px-3 py-3 text-center">{item.participants}</td><td className="px-3 py-3"><Status value={item.status}/></td><td className="px-3 py-3"><button type="button" onClick={()=>openEdit('jobfair',item)} className="font-semibold text-brand-700 hover:underline">Edit</button></td></tr>)}{!filteredJobFairs.length&&<TableEmpty colSpan={9}>Data Job Fair tidak ditemukan.</TableEmpty>}</tbody>
        </DataTable>
      </div>
    );
  }

  function renderBkk() {
    const isJobs = bkkTab === 'lowongan';
    const rows = isJobs ? filteredJobs : filteredAlumni;
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-lg border border-line bg-slate-50 p-1"><button type="button" onClick={()=>{setBkkTab('lowongan');setQuery('');setStatusFilter('Semua Status');}} className={'rounded-md px-3 py-2 text-xs font-semibold '+(isJobs?'bg-white text-brand-700 shadow-sm':'text-muted')}>Lowongan Kerja</button><button type="button" onClick={()=>{setBkkTab('tracer');setQuery('');setStatusFilter('Semua Status');}} className={'rounded-md px-3 py-2 text-xs font-semibold '+(!isJobs?'bg-white text-brand-700 shadow-sm':'text-muted')}>Tracer Study Alumni</button></div>
          <button type="button" onClick={()=>exportCsv(isJobs?'lowongan-bkk-preview.csv':'tracer-study-preview.csv',rows)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button>
        </div>
        {isJobs ? (
          <>
            <div className="flex justify-end"><button type="button" onClick={()=>openCreate('job')} className="button-primary min-h-10 gap-2"><Plus size={15}/>Tambah Lowongan</button></div>
            {tableTools('Cari posisi, perusahaan, atau program...', ['Aktif', 'Ditutup'])}
            <DataTable label="Tabel lowongan BKK" minWidth="960px">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">No.</th><th className="px-3 py-3"><SortButton label="Posisi" column="title" sort={sort} onSort={toggleSort}/></th><th className="px-3 py-3">Perusahaan</th><th className="px-3 py-3">Program</th><th className="px-3 py-3">Jenis</th><th className="px-3 py-3">Batas Lamaran</th><th className="px-3 py-3">Kebutuhan</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Aksi</th></tr></thead>
              <tbody className="divide-y divide-line">{filteredJobs.map((item,index)=><tr key={item.id} className="hover:bg-slate-50/70"><td className="px-3 py-3 text-muted">{index+1}</td><td className="px-3 py-3 font-semibold text-ink">{item.title}</td><td className="px-3 py-3">{item.company}</td><td className="px-3 py-3">{item.program}</td><td className="px-3 py-3">{item.type}</td><td className="px-3 py-3">{formatDate(item.deadline)}</td><td className="px-3 py-3 text-center">{item.vacancies}</td><td className="px-3 py-3"><Status value={item.status}/></td><td className="px-3 py-3"><button type="button" onClick={()=>openEdit('job',item)} className="font-semibold text-brand-700 hover:underline">Edit</button></td></tr>)}{!filteredJobs.length&&<TableEmpty colSpan={9}>Lowongan tidak ditemukan.</TableEmpty>}</tbody>
            </DataTable>
          </>
        ) : (
          <>
            {tableTools('Cari nama alumni, jurusan, atau perusahaan...', ['Bekerja', 'Wirausaha', 'Melanjutkan Kuliah', 'Belum Terlacak'])}
            <DataTable label="Tabel tracer study alumni" minWidth="930px">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">No.</th><th className="px-3 py-3"><SortButton label="Nama Alumni" column="name" sort={sort} onSort={toggleSort}/></th><th className="px-3 py-3">Tahun Lulus</th><th className="px-3 py-3">Program</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Tempat Kerja / Studi</th><th className="px-3 py-3">Penelusuran</th><th className="px-3 py-3">Aksi</th></tr></thead>
              <tbody className="divide-y divide-line">{filteredAlumni.map((item,index)=><tr key={item.id} className="hover:bg-slate-50/70"><td className="px-3 py-3 text-muted">{index+1}</td><td className="px-3 py-3 font-semibold text-ink">{item.name}</td><td className="px-3 py-3">{item.graduationYear}</td><td className="px-3 py-3">{item.program}</td><td className="px-3 py-3"><Status value={item.status}/></td><td className="px-3 py-3">{item.company}</td><td className="px-3 py-3"><Status value={item.followUp}/></td><td className="px-3 py-3"><button type="button" onClick={()=>openEdit('alumni',item)} className="font-semibold text-brand-700 hover:underline">Perbarui</button></td></tr>)}{!filteredAlumni.length&&<TableEmpty colSpan={8}>Data alumni tidak ditemukan.</TableEmpty>}</tbody>
            </DataTable>
          </>
        )}
      </div>
    );
  }

  function renderPrograms() {
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-base font-bold text-ink">Monitoring Program Keahlian</h2><p className="mt-1 text-xs text-muted">Hubin memantau perkembangan program keahlian dari sisi kemitraan industri, keselarasan kebutuhan DUDI, dan tindak lanjut tingkat sekolah.</p></div><button type="button" onClick={()=>exportCsv('monitoring-program-keahlian-preview.csv',filteredPrograms)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button></div>
        {tableTools('Cari program, kepala program, atau program unggulan...',['Aktif','Perlu Evaluasi','Tidak Aktif'])}
        <DataTable label="Tabel monitoring program keahlian" minWidth="1120px">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">No.</th><th className="px-3 py-3"><SortButton label="Program Keahlian" column="program" sort={sort} onSort={toggleSort}/></th><th className="px-3 py-3">Kode</th><th className="px-3 py-3">Kepala Program</th><th className="px-3 py-3">Jumlah Siswa</th><th className="px-3 py-3">Sertifikasi</th><th className="px-3 py-3">UKK</th><th className="px-3 py-3">Teaching Factory / Unggulan</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Aksi</th></tr></thead>
          <tbody className="divide-y divide-line">{filteredPrograms.map((item,index)=><tr key={item.id} className="align-top hover:bg-slate-50/70"><td className="px-3 py-3 text-muted">{index+1}</td><td className="px-3 py-3 font-semibold text-ink">{item.program}</td><td className="px-3 py-3">{item.code}</td><td className="px-3 py-3">{item.head}</td><td className="px-3 py-3 text-center tabular-nums">{item.students}</td><td className="px-3 py-3">{item.certification}</td><td className="px-3 py-3"><Status value={item.ukk}/></td><td className="max-w-[240px] whitespace-normal px-3 py-3">{item.teachingFactory}</td><td className="px-3 py-3"><Status value={item.status}/></td><td className="px-3 py-3"><button type="button" onClick={()=>openEdit('program',item)} className="font-semibold text-brand-700 hover:underline">Edit</button></td></tr>)}{!filteredPrograms.length&&<TableEmpty colSpan={10}>Program keahlian tidak ditemukan.</TableEmpty>}</tbody>
        </DataTable>
        <p className="text-[10px] text-muted">Angka peserta didik, sertifikasi, UKK, dan program unggulan adalah data contoh untuk preview. Kewenangan pembaruan data induk siswa dan aset tetap mengikuti role masing-masing.</p>
      </div>
    );
  }

  if (!selected) return <Navigate to="/dashboard" replace/>;
  if (isKaprog && !isAdmin && !allowedKaprogPrograms.length && selected.group === 'Program Keahlian · Kaprog') {
    return <div className="mx-auto w-full max-w-3xl rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900"><h2 className="font-bold">Program Keahlian belum ditetapkan</h2><p className="mt-1 leading-6">Hubungi Admin untuk menetapkan cakupan jurusan pada akun Kaprog ini. Menu dan data jurusan akan tersedia setelah penetapan disimpan.</p></div>;
  }
  if (!canAccessModule) return <Navigate to="/dashboard" replace/>;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold tracking-tight text-ink">{selected.title}</h1>
      </header>
      {notice && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 size={16}/>{notice}</div>}
      {activeModule === 'kerjasama' && renderAgreements()}
      {activeModule === 'administrasi-pkl' && renderPklAdmin()}
      {activeModule === 'sinkronisasi' && renderSynchronizations()}
      {activeModule === 'bkk' && renderBkk()}
      {activeModule === 'jobfair' && renderJobFairs()}
      {activeModule === 'pembimbing-hubin' && renderMentorAssignments()}
      {activeModule === 'monitoring-guru' && renderMonitoring()}
      {activeModule === 'pembimbing-industri' && renderIndustryMentor()}
      {activeModule === 'usulan-mitra' && renderProposals()}
      {activeModule === 'pkl' && renderPlacements()}
      {activeModule === 'mitra' && renderPartners()}
      {activeModule === 'tefa' && renderTefa()}
      {activeModule === 'program' && renderPrograms()}
      <div className="border-t border-line pt-3 text-[10px] leading-5 text-muted">Mode preview: data mitra, siswa, PKL, alumni, dan program keahlian pada halaman ini masih berupa simulasi browser dan belum tersimpan ke Google Sheets.</div>
      {modal && <Modal key={modal.kind + ':' + (editingId || 'new')} title={modal.title} description="Data contoh untuk simulasi preview." fields={modal.fields} record={modal.record} onClose={() => { setModal(null); setEditingId(null); }} onSubmit={saveModal} submitLabel="Simpan simulasi"/>}
    </div>
  );
}
