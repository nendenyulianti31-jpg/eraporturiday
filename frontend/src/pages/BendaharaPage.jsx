import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle, BarChart3, CalendarDays, Check, CheckCircle2, ChevronRight, Settings2,
  CreditCard, Download, Eye, FileText, Pencil, Plus, Power, Printer,
  Receipt, Search, ShieldCheck, Users, Wallet, XCircle
} from 'lucide-react';
import Modal from '../components/Modal.jsx';
import { readAttendancePreviewStore } from '../utils/attendancePreviewStore.js';
import { readGtkDirectoryPreview } from '../utils/gtkPreviewStore.js';
import { getAcademicCalendarEvents } from '../components/academicCalendarData.js';

const STORAGE_KEY = 'siakad.bendahara.preview.v2';
const PAYROLL_STORAGE_KEY = 'siakad.bendahara.payroll.preview.v1';

const INITIAL_HONOR_COMPONENTS = [
  { id: 'HON-001', name: 'Honor Tetap Bulanan', category: 'Honor Bulanan', type: 'Pendapatan', unit: 'per bulan', defaultAmount: 0, description: 'Honor rutin bulanan sesuai kesepakatan kerja atau keputusan sekolah.', status: 'Aktif' },
  { id: 'HON-002', name: 'Honor Jam Mengajar Teori', category: 'Pembelajaran', type: 'Pendapatan', unit: 'per jam', defaultAmount: 0, description: 'Pembayaran beban tatap muka mata pelajaran teori di kelas.', status: 'Aktif' },
  { id: 'HON-003', name: 'Honor Jam Mengajar Produktif', category: 'Pembelajaran', type: 'Pendapatan', unit: 'per jam', defaultAmount: 0, description: 'Pembayaran jam pembelajaran produktif atau praktik kejuruan.', status: 'Aktif' },
  { id: 'HON-004', name: 'Honor Jam Tambahan / Kelebihan Mengajar', category: 'Pembelajaran', type: 'Pendapatan', unit: 'per jam', defaultAmount: 0, description: 'Jam mengajar tambahan di luar beban yang telah ditetapkan.', status: 'Aktif' },
  { id: 'HON-005', name: 'Honor Wali Kelas', category: 'Tugas Tambahan', type: 'Pendapatan', unit: 'per bulan', defaultAmount: 0, description: 'Tugas pendampingan, administrasi, dan pembinaan satu rombongan belajar.', status: 'Aktif' },
  { id: 'HON-006', name: 'Honor Guru Piket', category: 'Tugas Tambahan', type: 'Pendapatan', unit: 'per hari', defaultAmount: 0, description: 'Pelaksanaan tugas piket, pemantauan ketertiban, dan layanan harian sekolah.', status: 'Aktif' },
  { id: 'HON-007', name: 'Honor Pembina Ekstrakurikuler', category: 'Tugas Tambahan', type: 'Pendapatan', unit: 'per kegiatan', defaultAmount: 0, description: 'Pembinaan dan pendampingan kegiatan ekstrakurikuler.', status: 'Aktif' },
  { id: 'HON-008', name: 'Honor Pembina OSIS / MPK', category: 'Tugas Tambahan', type: 'Pendapatan', unit: 'per bulan', defaultAmount: 0, description: 'Pembinaan organisasi dan kegiatan kesiswaan.', status: 'Aktif' },
  { id: 'HON-009', name: 'Honor Koordinator Kurikulum', category: 'Tugas Tambahan', type: 'Pendapatan', unit: 'per bulan', defaultAmount: 0, description: 'Tugas koordinasi administrasi dan pelaksanaan kurikulum.', status: 'Aktif' },
  { id: 'HON-010', name: 'Honor Koordinator Kesiswaan', category: 'Tugas Tambahan', type: 'Pendapatan', unit: 'per bulan', defaultAmount: 0, description: 'Tugas koordinasi program pembinaan dan kegiatan kesiswaan.', status: 'Aktif' },
  { id: 'HON-011', name: 'Honor Koordinator Hubin / PKL', category: 'Tugas Tambahan', type: 'Pendapatan', unit: 'per bulan', defaultAmount: 0, description: 'Koordinasi hubungan industri, kemitraan, dan administrasi PKL.', status: 'Aktif' },
  { id: 'HON-012', name: 'Honor Kepala Program Keahlian', category: 'Tugas Tambahan', type: 'Pendapatan', unit: 'per bulan', defaultAmount: 0, description: 'Tugas pengelolaan program keahlian, perangkat praktik, dan koordinasi jurusan.', status: 'Aktif' },
  { id: 'HON-013', name: 'Honor Kepala Bengkel / Laboratorium', category: 'Tugas Tambahan', type: 'Pendapatan', unit: 'per bulan', defaultAmount: 0, description: 'Pengelolaan ruang praktik, alat, keselamatan, dan jadwal penggunaan.', status: 'Aktif' },
  { id: 'HON-014', name: 'Honor Laboran / Teknisi', category: 'Tugas Tambahan', type: 'Pendapatan', unit: 'per bulan', defaultAmount: 0, description: 'Penyiapan, pemeliharaan, dan dukungan teknis laboratorium atau bengkel.', status: 'Aktif' },
  { id: 'HON-015', name: 'Honor Pengelola Perpustakaan', category: 'Tugas Tambahan', type: 'Pendapatan', unit: 'per bulan', defaultAmount: 0, description: 'Pengelolaan layanan, koleksi, dan administrasi perpustakaan.', status: 'Aktif' },
  { id: 'HON-016', name: 'Honor Operator Dapodik / Data Sekolah', category: 'Tugas Tambahan', type: 'Pendapatan', unit: 'per bulan', defaultAmount: 0, description: 'Pemutakhiran, validasi, dan sinkronisasi data pokok pendidikan.', status: 'Aktif' },
  { id: 'HON-017', name: 'Honor Operator ANBK / Asesmen', category: 'Asesmen & Ujian', type: 'Pendapatan', unit: 'per kegiatan', defaultAmount: 0, description: 'Persiapan perangkat, data peserta, dan administrasi asesmen.', status: 'Aktif' },
  { id: 'HON-018', name: 'Honor Proktor / Teknisi Ujian', category: 'Asesmen & Ujian', type: 'Pendapatan', unit: 'per kegiatan', defaultAmount: 0, description: 'Dukungan teknis pelaksanaan ujian atau asesmen berbasis komputer.', status: 'Aktif' },
  { id: 'HON-019', name: 'Honor Pengawas Ujian', category: 'Asesmen & Ujian', type: 'Pendapatan', unit: 'per sesi', defaultAmount: 0, description: 'Pengawasan peserta selama sesi ujian atau asesmen.', status: 'Aktif' },
  { id: 'HON-020', name: 'Honor Penyusun Soal', category: 'Asesmen & Ujian', type: 'Pendapatan', unit: 'per paket', defaultAmount: 0, description: 'Penyusunan kisi-kisi, naskah soal, dan perangkat penilaian.', status: 'Aktif' },
  { id: 'HON-021', name: 'Honor Koreksi / Pengolahan Nilai', category: 'Asesmen & Ujian', type: 'Pendapatan', unit: 'per paket', defaultAmount: 0, description: 'Pemeriksaan hasil ujian, analisis, dan pengolahan nilai.', status: 'Aktif' },
  { id: 'HON-022', name: 'Honor Panitia PPDB / SPMB', category: 'Kepanitiaan & Kegiatan', type: 'Pendapatan', unit: 'per kegiatan', defaultAmount: 0, description: 'Tugas kepanitiaan penerimaan murid baru.', status: 'Aktif' },
  { id: 'HON-023', name: 'Honor Panitia MPLS', category: 'Kepanitiaan & Kegiatan', type: 'Pendapatan', unit: 'per kegiatan', defaultAmount: 0, description: 'Persiapan dan pelaksanaan masa pengenalan lingkungan sekolah.', status: 'Aktif' },
  { id: 'HON-024', name: 'Honor Panitia UKK', category: 'Kepanitiaan & Kegiatan', type: 'Pendapatan', unit: 'per kegiatan', defaultAmount: 0, description: 'Pelaksanaan uji kompetensi keahlian dan koordinasi penguji.', status: 'Aktif' },
  { id: 'HON-025', name: 'Honor Penguji UKK Eksternal / Internal', category: 'Kepanitiaan & Kegiatan', type: 'Pendapatan', unit: 'per peserta / sesi', defaultAmount: 0, description: 'Jasa pengujian kompetensi keahlian sesuai penugasan.', status: 'Aktif' },
  { id: 'HON-026', name: 'Honor Pembimbing PKL', category: 'PKL & Industri', type: 'Pendapatan', unit: 'per siswa / kunjungan', defaultAmount: 0, description: 'Pembimbingan, monitoring, dan evaluasi peserta didik selama PKL.', status: 'Aktif' },
  { id: 'HON-027', name: 'Honor Panitia Kegiatan Sekolah', category: 'Kepanitiaan & Kegiatan', type: 'Pendapatan', unit: 'per kegiatan', defaultAmount: 0, description: 'Tugas kepanitiaan acara sekolah, lomba, peringatan, atau kegiatan khusus.', status: 'Aktif' },
  { id: 'HON-028', name: 'Honor Rapat / Tugas Khusus', category: 'Kepanitiaan & Kegiatan', type: 'Pendapatan', unit: 'per kegiatan', defaultAmount: 0, description: 'Honor kegiatan rapat atau tugas khusus yang ditetapkan sekolah.', status: 'Aktif' },
  { id: 'HON-029', name: 'Tunjangan Transport', category: 'Tunjangan', type: 'Pendapatan', unit: 'per hari / kegiatan', defaultAmount: 0, description: 'Penggantian transport sesuai kebijakan dan bukti penugasan sekolah.', status: 'Aktif' },
  { id: 'HON-030', name: 'Tunjangan Komunikasi', category: 'Tunjangan', type: 'Pendapatan', unit: 'per bulan', defaultAmount: 0, description: 'Dukungan biaya komunikasi untuk pelaksanaan tugas tertentu.', status: 'Aktif' },
  { id: 'HON-031', name: 'Honor Wakil Kepala Sekolah', category: 'Tugas Tambahan', type: 'Pendapatan', unit: 'per bulan', defaultAmount: 0, description: 'Honor atas penugasan wakil kepala sekolah sesuai bidang dan surat keputusan.', status: 'Aktif' },
  { id: 'HON-032', name: 'Honor Guru BK / Konseling', category: 'Pembelajaran', type: 'Pendapatan', unit: 'per bulan', defaultAmount: 0, description: 'Honor pelaksanaan layanan bimbingan, konseling, dan administrasi BK.', status: 'Aktif' },
  { id: 'HON-033', name: 'Honor Pengelola Teaching Factory / Unit Produksi', category: 'Tugas Tambahan', type: 'Pendapatan', unit: 'per kegiatan', defaultAmount: 0, description: 'Honor pengelolaan produksi, layanan, pesanan, dan administrasi Teaching Factory.', status: 'Aktif' },
  { id: 'HON-034', name: 'Honor Pengelola BKK / Job Fair', category: 'Kepanitiaan & Kegiatan', type: 'Pendapatan', unit: 'per kegiatan', defaultAmount: 0, description: 'Honor layanan Bursa Kerja Khusus, pendataan lulusan, dan pelaksanaan Job Fair.', status: 'Aktif' },
  { id: 'HON-035', name: 'Honor Pembina LKS / Lomba Prestasi', category: 'Kepanitiaan & Kegiatan', type: 'Pendapatan', unit: 'per kegiatan', defaultAmount: 0, description: 'Pembimbingan peserta didik untuk lomba kompetensi atau kegiatan prestasi.', status: 'Aktif' },
  { id: 'HON-036', name: 'Honor Pengelola UKS', category: 'Tugas Tambahan', type: 'Pendapatan', unit: 'per bulan', defaultAmount: 0, description: 'Pengelolaan layanan kesehatan sekolah dan administrasi UKS.', status: 'Aktif' },
  { id: 'HON-037', name: 'Honor Pembimbing Kunjungan Industri', category: 'PKL & Industri', type: 'Pendapatan', unit: 'per kegiatan', defaultAmount: 0, description: 'Pendampingan peserta didik selama kegiatan kunjungan industri.', status: 'Aktif' },
  { id: 'HON-038', name: 'Honor Pengelola E-Rapor / Aplikasi Sekolah', category: 'Tugas Tambahan', type: 'Pendapatan', unit: 'per bulan', defaultAmount: 0, description: 'Pengelolaan teknis aplikasi sekolah, akun, dan dukungan pengguna.', status: 'Aktif' },
  { id: 'HON-039', name: 'Tunjangan Makan / Harian', category: 'Tunjangan', type: 'Pendapatan', unit: 'per hari', defaultAmount: 0, description: 'Tunjangan konsumsi atau harian sesuai kebijakan sekolah dan kehadiran.', status: 'Aktif' },
  { id: 'HON-040', name: 'Honor Petugas Kebersihan / Keamanan', category: 'Tugas Tambahan', type: 'Pendapatan', unit: 'per bulan', defaultAmount: 0, description: 'Honor petugas layanan kebersihan atau keamanan sekolah sesuai penugasan.', status: 'Aktif' },
  { id: 'POT-001', name: 'Potongan PPh 21', category: 'Potongan', type: 'Potongan', unit: 'per periode', defaultAmount: 0, description: 'Potongan pajak penghasilan yang diisi berdasarkan perhitungan atau arahan petugas pajak.', status: 'Aktif' },
  { id: 'POT-002', name: 'Potongan BPJS Kesehatan', category: 'Potongan', type: 'Potongan', unit: 'per periode', defaultAmount: 0, description: 'Potongan iuran peserta sesuai kepesertaan dan ketentuan yang berlaku.', status: 'Aktif' },
  { id: 'POT-003', name: 'Potongan BPJS Ketenagakerjaan', category: 'Potongan', type: 'Potongan', unit: 'per periode', defaultAmount: 0, description: 'Potongan iuran pekerja sesuai kepesertaan dan ketentuan yang berlaku.', status: 'Aktif' },
  { id: 'POT-004', name: 'Potongan Kasbon / Pinjaman', category: 'Potongan', type: 'Potongan', unit: 'per periode', defaultAmount: 0, description: 'Angsuran kasbon atau pinjaman berdasarkan persetujuan tertulis.', status: 'Aktif' },
  { id: 'POT-005', name: 'Potongan Ketidakhadiran', category: 'Potongan', type: 'Potongan', unit: 'per hari', defaultAmount: 0, description: 'Potongan sesuai aturan kehadiran dan kebijakan tertulis sekolah.', status: 'Aktif' },
  { id: 'POT-006', name: 'Potongan Lainnya', category: 'Potongan', type: 'Potongan', unit: 'per periode', defaultAmount: 0, description: 'Potongan lain yang memiliki dasar dan persetujuan yang jelas.', status: 'Aktif' }
];


const DEFAULT_HONOR_RATES = [
  { id: 'mengajar', name: 'Honor Mengajar', group: 'Gaji Bulanan', unit: 'JP', rate: 0, kind: 'income', formula: 'Jumlah JP × tarif per JP' },
  { id: 'kehadiran', name: 'Honor Kehadiran', group: 'Gaji Bulanan', unit: 'hari hadir', rate: 0, kind: 'income', formula: 'Hari hadir yang disetujui × tarif per hari' },
  { id: 'wali-kelas', name: 'Honor Wali Kelas', group: 'Tugas Tambahan', unit: 'per bulan', rate: 0, kind: 'role', formula: 'Diberikan sesuai penugasan wali kelas' },
  { id: 'kepala-sekolah', name: 'Honor Kepala Sekolah', group: 'Jabatan', unit: 'per bulan', rate: 0, kind: 'role', formula: 'Diberikan sesuai penugasan' },
  { id: 'wakasek-kurikulum', name: 'Honor Wakasek Kurikulum', group: 'Jabatan', unit: 'per bulan', rate: 0, kind: 'role', formula: 'Diberikan sesuai penugasan' },
  { id: 'wakasek-kesiswaan', name: 'Honor Wakasek Kesiswaan', group: 'Jabatan', unit: 'per bulan', rate: 0, kind: 'role', formula: 'Diberikan sesuai penugasan' },
  { id: 'wakasek-hubin', name: 'Honor Wakasek Hubin', group: 'Jabatan', unit: 'per bulan', rate: 0, kind: 'role', formula: 'Diberikan sesuai penugasan' },
  { id: 'kaprog', name: 'Honor Kaprog', group: 'Tugas Tambahan', unit: 'per bulan', rate: 0, kind: 'role', formula: 'Diberikan sesuai program keahlian' },
  { id: 'bendahara', name: 'Honor Tendik · Bendahara', group: 'Tenaga Kependidikan', unit: 'per bulan', rate: 0, kind: 'role', formula: 'Diberikan sesuai penugasan' },
  { id: 'kepala-tu', name: 'Honor Tendik · Kepala TU', group: 'Tenaga Kependidikan', unit: 'per bulan', rate: 0, kind: 'role', formula: 'Diberikan sesuai penugasan' },
  { id: 'operator', name: 'Honor Tendik · Operator', group: 'Tenaga Kependidikan', unit: 'per bulan', rate: 0, kind: 'role', formula: 'Diberikan sesuai penugasan' },
  { id: 'staf-tu', name: 'Honor Tendik · Staf TU', group: 'Tenaga Kependidikan', unit: 'per bulan', rate: 0, kind: 'role', formula: 'Diberikan sesuai penugasan' },
  { id: 'pembiasaan', name: 'Honor Pembiasaan', group: 'Kegiatan Rutin', unit: 'per bulan', rate: 0, kind: 'role', formula: 'Diberikan sesuai penugasan' },
  { id: 'ekskul', name: 'Honor Ekstrakurikuler', group: 'Kegiatan Rutin', unit: 'per bulan', rate: 0, kind: 'role', formula: 'Diberikan sesuai pembinaan ekstrakurikuler' },
  { id: 'kebersihan', name: 'Honor Petugas Kebersihan', group: 'Petugas Sekolah', unit: 'per bulan', rate: 0, kind: 'role', formula: 'Diberikan sesuai penugasan' },
  { id: 'angkut-sampah', name: 'Honor Petugas Pengangkut Sampah', group: 'Petugas Sekolah', unit: 'per bulan', rate: 0, kind: 'role', formula: 'Diberikan sesuai penugasan' },
  { id: 'kerukunan', name: 'Potongan Kerukunan', group: 'Potongan', unit: 'per bulan', rate: 5000, kind: 'deduction', formula: 'Potongan tetap setiap bulan' },
  { id: 'arisan', name: 'Potongan Arisan', group: 'Potongan', unit: 'per bulan', rate: 200000, kind: 'optional-deduction', formula: 'Hanya untuk pegawai yang mengikuti arisan' },
  { id: 'jajan', name: 'Potongan Jajan', group: 'Potongan', unit: 'per bulan', rate: 0, kind: 'optional-deduction', formula: 'Opsional, hanya jika ada potongan' },
  { id: 'pokja-asts-asas', name: 'Pokja Panitia Ulangan ASTS / ASAS', group: 'Pokja', unit: 'per orang / event', rate: 0, kind: 'pokja', formula: 'Dibayarkan hanya ketika ada kegiatan' },
  { id: 'pokja-anbk-tka', name: 'Pokja ANBK / TKA', group: 'Pokja', unit: 'per orang / event', rate: 0, kind: 'pokja', formula: 'Dibayarkan hanya ketika ada kegiatan' },
  { id: 'pokja-pembimbing-pkl', name: 'Pokja Pembimbing PKL', group: 'Pokja', unit: 'per orang / event', rate: 0, kind: 'pokja', formula: 'Dibayarkan hanya ketika ada kegiatan' },
  { id: 'pokja-penjemputan-pkl', name: 'Pokja Penjemputan PKL', group: 'Pokja', unit: 'per orang / event', rate: 0, kind: 'pokja', formula: 'Dibayarkan hanya ketika ada kegiatan' },
  { id: 'pokja-sidang-pkl', name: 'Pokja Sidang PKL', group: 'Pokja', unit: 'per orang / event', rate: 0, kind: 'pokja', formula: 'Dibayarkan hanya ketika ada kegiatan' },
  { id: 'pokja-ukk', name: 'Pokja UKK', group: 'Pokja', unit: 'per orang / event', rate: 0, kind: 'pokja', formula: 'Dibayarkan hanya ketika ada kegiatan' },
  { id: 'pokja-spmb', name: 'Pokja SPMB / PPDB', group: 'Pokja', unit: 'per orang / event', rate: 0, kind: 'pokja', formula: 'Dibayarkan hanya ketika ada kegiatan' },
  { id: 'pokja-mpls', name: 'Pokja MPLS', group: 'Pokja', unit: 'per orang / event', rate: 0, kind: 'pokja', formula: 'Dibayarkan hanya ketika ada kegiatan' },
  { id: 'pokja-lainnya', name: 'Pokja Kegiatan Sekolah Lainnya', group: 'Pokja', unit: 'per orang / event', rate: 0, kind: 'pokja', formula: 'Nama kegiatan dapat ditulis saat membuat penugasan' }
];

const TEACHING_SCHEDULE_STORAGE_KEY = 'siakad.waka-kurikulum.schedule.preview.v1';

function readTeachingSchedulePreview() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(TEACHING_SCHEDULE_STORAGE_KEY) || 'null');
    return {
      schedules: Array.isArray(saved?.schedules) ? saved.schedules : [],
      teacherLoads: Array.isArray(saved?.teacherLoads) ? saved.teacherLoads : []
    };
  } catch {
    return { schedules: [], teacherLoads: [] };
  }
}

function normalizePersonName(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/^(dra?\.?|dr\.?|h\.?|hj\.?|ir\.?|ust\.?|ustadz\.?|ustadzah\.? )\s*/i, '')
    .replace(/,?\s*(s\.?pd\.?|s\.?kom\.?|s\.?t\.?|m\.?pd\.?|m\.?kom\.?|a\.?md\.?)\.?$/i, '')
    .replace(/[^a-z0-9]/g, '');
}

function samePersonName(left, right) {
  const a = normalizePersonName(left);
  const b = normalizePersonName(right);
  return Boolean(a && b && (a === b || a.includes(b) || b.includes(a)));
}

function weekdayName(dateValue) {
  const day = new Date(String(dateValue || '') + 'T00:00:00').getDay();
  return ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][day];
}

function readPayrollPreview() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(PAYROLL_STORAGE_KEY) || 'null');
    const savedRates = Array.isArray(saved?.rates) ? saved.rates : [];
    const rates = DEFAULT_HONOR_RATES.map((item) => {
      const previous = savedRates.find((rate) => rate.id === item.id);
      return previous ? { ...item, ...previous } : { ...item };
    });
    return {
      components: Array.isArray(saved?.components) ? saved.components : INITIAL_HONOR_COMPONENTS,
      payrolls: Array.isArray(saved?.payrolls) ? saved.payrolls : [],
      rates,
      pokjaPayments: Array.isArray(saved?.pokjaPayments) ? saved.pokjaPayments : [],
      attendanceDecisions: saved?.attendanceDecisions && typeof saved.attendanceDecisions === 'object' ? saved.attendanceDecisions : {}
    };
  } catch { /* use default payroll preview data */ }
  return {
    components: INITIAL_HONOR_COMPONENTS,
    payrolls: [],
    rates: DEFAULT_HONOR_RATES,
    pokjaPayments: [],
    attendanceDecisions: {}
  };
}

const MODULES = [
  { id: 'tarif', title: 'Tarif Pembayaran', subtitle: 'Atur jenis dan nominal biaya sekolah', icon: Wallet },
  { id: 'tagihan', title: 'Tagihan Siswa', subtitle: 'Buat tagihan per siswa atau per kelas', icon: FileText },
  { id: 'tunggakan', title: 'Tunggakan', subtitle: 'Pantau tagihan yang melewati jatuh tempo', icon: AlertTriangle },
  { id: 'verifikasi', title: 'Verifikasi Pembayaran', subtitle: 'Catat dan periksa pembayaran masuk', icon: ShieldCheck },
  { id: 'kuitansi', title: 'Kuitansi', subtitle: 'Riwayat bukti penerimaan pembayaran', icon: Receipt },
  { id: 'laporan', title: 'Laporan Keuangan', subtitle: 'Rekap penerimaan dan saldo tagihan', icon: BarChart3 },
  { id: 'komponen-honor', title: 'Pengaturan Tarif Honor', subtitle: 'Isi tarif satu kali untuk perhitungan otomatis', icon: Settings2 },
  { id: 'verifikasi-kehadiran', title: 'Verifikasi Honor Kehadiran', subtitle: 'Cocokkan presensi dan jadwal mengajar', icon: ShieldCheck },
  { id: 'penggajian', title: 'Gaji Bulanan', subtitle: 'Hitung honor dan potongan secara otomatis', icon: Wallet },
  { id: 'pokja', title: 'Honor Pokja', subtitle: 'Catat honor ketika ada event sekolah', icon: Users },
  { id: 'slip-gaji', title: 'Slip Gaji', subtitle: 'Lihat dan cetak rincian gaji bulanan', icon: FileText },
  { id: 'tanda-terima', title: 'Tanda Terima Honor', subtitle: 'Cetak dokumen pengambilan dan tanda tangan', icon: CheckCircle2 },
  { id: 'laporan-penggajian', title: 'Laporan Penggajian', subtitle: 'Rekap beban honor dan pembayaran pegawai', icon: BarChart3 }
];

const STUDENT_DIRECTORY = [
  { student: 'Aditya Pratama', nis: '2601001', className: 'X-RPL.1' },
  { student: 'Aulia Rahma', nis: '2601002', className: 'X-RPL.1' },
  { student: 'Bagas Saputra', nis: '2502015', className: 'XI-TKR.1' },
  { student: 'Citra Lestari', nis: '2403011', className: 'XII-TPM.1' },
  { student: 'Dimas Firmansyah', nis: '2502022', className: 'XI-RPL.1' }
];

const INITIAL_TARIFFS = [
  { id: 'TRF-001', name: 'SPP Bulanan', category: 'SPP', amount: 350000, period: 'Bulanan', status: 'Aktif' },
  { id: 'TRF-002', name: 'Praktik Bengkel', category: 'Praktik', amount: 150000, period: 'Per Semester', status: 'Aktif' },
  { id: 'TRF-003', name: 'Daftar Ulang', category: 'Administrasi', amount: 500000, period: 'Tahunan', status: 'Aktif' },
  { id: 'TRF-004', name: 'Kegiatan Sekolah', category: 'Kegiatan', amount: 100000, period: 'Per Kegiatan', status: 'Nonaktif' }
];

const INITIAL_BILLS = [
  { id: 'TAG-2026-1041', student: 'Aditya Pratama', nis: '2601001', className: 'X-RPL.1', item: 'SPP Bulanan', period: 'Desember 2026', amount: 350000, paidAmount: 0, dueDate: '2026-12-10' },
  { id: 'TAG-2026-1042', student: 'Aulia Rahma', nis: '2601002', className: 'X-RPL.1', item: 'SPP Bulanan', period: 'Desember 2026', amount: 350000, paidAmount: 350000, dueDate: '2026-12-10' },
  { id: 'TAG-2026-1043', student: 'Bagas Saputra', nis: '2502015', className: 'XI-TKR.1', item: 'Praktik Bengkel', period: 'Semester Ganjil 2026/2027', amount: 150000, paidAmount: 0, dueDate: '2026-12-22' },
  { id: 'TAG-2026-1044', student: 'Citra Lestari', nis: '2403011', className: 'XII-TPM.1', item: 'SPP Bulanan', period: 'Desember 2026', amount: 350000, paidAmount: 0, dueDate: '2026-12-10' },
  { id: 'TAG-2026-1045', student: 'Dimas Firmansyah', nis: '2502022', className: 'XI-RPL.1', item: 'SPP Bulanan', period: 'Desember 2026', amount: 350000, paidAmount: 350000, dueDate: '2026-12-10' }
];

const INITIAL_PAYMENTS = [
  { id: 'BYR-2026-031', billId: 'TAG-2026-1043', student: 'Bagas Saputra', className: 'XI-TKR.1', item: 'Praktik Bengkel', amount: 150000, date: '2026-12-20', method: 'Transfer bank', reference: 'TRF-SIM-2031', proofName: 'bukti-transfer-simulasi.jpg', status: 'Menunggu Verifikasi' },
  { id: 'BYR-2026-030', billId: 'TAG-2026-1045', student: 'Dimas Firmansyah', className: 'XI-RPL.1', item: 'SPP Bulanan', amount: 350000, date: '2026-12-19', method: 'Tunai', reference: 'TUNAI-SIM-2030', status: 'Terverifikasi' },
  { id: 'BYR-2026-029', billId: 'TAG-2026-1042', student: 'Aulia Rahma', className: 'X-RPL.1', item: 'SPP Bulanan', amount: 350000, date: '2026-12-18', method: 'Transfer bank', reference: 'TRF-SIM-2029', proofName: 'bukti-transfer-simulasi.jpg', status: 'Terverifikasi' }
];

const INITIAL_RECEIPTS = [
  { id: 'KWT-2026-030', paymentId: 'BYR-2026-030', billId: 'TAG-2026-1045', student: 'Dimas Firmansyah', nis: '2502022', className: 'XI-RPL.1', item: 'SPP Bulanan', amount: 350000, date: '2026-12-19', method: 'Tunai' },
  { id: 'KWT-2026-029', paymentId: 'BYR-2026-029', billId: 'TAG-2026-1042', student: 'Aulia Rahma', nis: '2601002', className: 'X-RPL.1', item: 'SPP Bulanan', amount: 350000, date: '2026-12-18', method: 'Transfer bank' }
];

const TARIFF_FIELDS = [
  { name: 'name', label: 'Nama pembayaran', required: true },
  { name: 'category', label: 'Kategori', type: 'select', required: true, options: [
    { value: 'SPP', label: 'SPP' }, { value: 'Praktik', label: 'Praktik' },
    { value: 'Administrasi', label: 'Administrasi' }, { value: 'Kegiatan', label: 'Kegiatan' },
    { value: 'Lainnya', label: 'Lainnya' }
  ] },
  { name: 'amount', label: 'Nominal (Rp)', type: 'currency', min: 1, required: true },
  { name: 'period', label: 'Periode', type: 'select', required: true, options: [
    { value: 'Bulanan', label: 'Bulanan' }, { value: 'Per Semester', label: 'Per Semester' },
    { value: 'Tahunan', label: 'Tahunan' }, { value: 'Per Kegiatan', label: 'Per Kegiatan' }
  ] },
  { name: 'status', label: 'Status', type: 'select', options: [
    { value: 'Aktif', label: 'Aktif' }, { value: 'Nonaktif', label: 'Nonaktif' }
  ] }
];

function todayISO() {
  const date = new Date();
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

function currentMonth() {
  return todayISO().slice(0, 7);
}

function dateAfterDays(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

function readFinancePreview() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved && typeof saved === 'object') {
      return {
        tariffs: Array.isArray(saved.tariffs) ? saved.tariffs : INITIAL_TARIFFS,
        bills: Array.isArray(saved.bills) ? saved.bills : INITIAL_BILLS,
        payments: Array.isArray(saved.payments) ? saved.payments : INITIAL_PAYMENTS,
        receipts: Array.isArray(saved.receipts) ? saved.receipts : INITIAL_RECEIPTS
      };
    }
  } catch { /* use preview seed when storage is unavailable */ }
  return { tariffs: INITIAL_TARIFFS, bills: INITIAL_BILLS, payments: INITIAL_PAYMENTS, receipts: INITIAL_RECEIPTS };
}

function digitValue(value) {
  return String(value ?? '').replace(/[^0-9]/g, '');
}

function formatThousands(value) {
  const digits = digitValue(value);
  return digits ? new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(Number(digits)) : '';
}

function money(value) {
  const formatted = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(Number(value || 0));
  return 'Rp ' + formatted + ',-';
}

function dateLabel(value) {
  if (!value) return '—';
  const date = new Date(value + 'T00:00:00');
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}

function remainingAmount(bill) {
  return Math.max(0, Number(bill.amount || 0) - Number(bill.paidAmount || 0));
}

function billStatus(bill, payments) {
  const remaining = remainingAmount(bill);
  if (remaining <= 0) return 'Lunas';
  if (payments.some((payment) => payment.billId === bill.id && payment.status === 'Menunggu Verifikasi')) return 'Menunggu Verifikasi';
  if (bill.dueDate && bill.dueDate < todayISO()) return Number(bill.paidAmount || 0) > 0 ? 'Sebagian Dibayar · Terlambat' : 'Terlambat';
  return Number(bill.paidAmount || 0) > 0 ? 'Sebagian Dibayar' : 'Belum Dibayar';
}

const TONES = {
  'Aktif': 'bg-emerald-50 text-emerald-700',
  'Lunas': 'bg-emerald-50 text-emerald-700',
  'Terverifikasi': 'bg-emerald-50 text-emerald-700',
  'Belum Dibayar': 'bg-amber-50 text-amber-700',
  'Sebagian Dibayar': 'bg-blue-50 text-blue-700',
  'Sebagian Dibayar · Terlambat': 'bg-rose-50 text-rose-700',
  'Terlambat': 'bg-rose-50 text-rose-700',
  'Menunggu Verifikasi': 'bg-amber-50 text-amber-700',
  'Nonaktif': 'bg-slate-100 text-slate-600',
  'Ditolak': 'bg-rose-50 text-rose-700'
};

function Status({ value }) {
  return <span className={'inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ' + (TONES[value] || 'bg-slate-100 text-slate-600')}>{value || '—'}</span>;
}

function StatCard({ label, value, helper, icon: Icon, tone = 'blue' }) {
  const tones = { blue: 'bg-blue-50 text-blue-700', amber: 'bg-amber-50 text-amber-700', emerald: 'bg-emerald-50 text-emerald-700', violet: 'bg-violet-50 text-violet-700' };
  return (
    <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3"><p className="text-xs font-medium text-muted">{label}</p><span className={'rounded-xl p-2 ' + tones[tone]}><Icon size={17}/></span></div>
      <p className="mt-3 text-xl font-bold tracking-tight text-ink tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-muted">{helper}</p>
    </div>
  );
}

function Empty({ children = 'Tidak ada data yang sesuai.' }) {
  return <div className="px-5 py-12 text-center text-sm text-muted">{children}</div>;
}

function Table({ children }) {
  return <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm">{children}</table></div>;
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
}

export default function BendaharaPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeModule = searchParams.get('module') || '';
  const selected = useMemo(() => MODULES.find((item) => item.id === activeModule), [activeModule]);
  const [initialFinance] = useState(readFinancePreview);
  const [tariffs, setTariffs] = useState(() => initialFinance.tariffs);
  const [bills, setBills] = useState(() => initialFinance.bills);
  const [payments, setPayments] = useState(() => initialFinance.payments);
  const [receipts, setReceipts] = useState(() => initialFinance.receipts);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua');
  const [modal, setModal] = useState(null);
  const [detail, setDetail] = useState(null);
  const [notice, setNotice] = useState('');
  const [reportMonth, setReportMonth] = useState(currentMonth);
  const [payrollSeed] = useState(readPayrollPreview);
  const [honorComponents, setHonorComponents] = useState(() => payrollSeed.components);
  const [honorRates, setHonorRates] = useState(() => payrollSeed.rates);
  const [payrolls, setPayrolls] = useState(() => payrollSeed.payrolls);
  const [pokjaPayments, setPokjaPayments] = useState(() => payrollSeed.pokjaPayments);
  const [attendanceDecisions, setAttendanceDecisions] = useState(() => payrollSeed.attendanceDecisions);
  const [attendancePreview, setAttendancePreview] = useState(readAttendancePreviewStore);
  const [teachingPreview, setTeachingPreview] = useState(readTeachingSchedulePreview);
  const [calendarEvents, setCalendarEvents] = useState(() => getAcademicCalendarEvents());
  const [gtkEmployees, setGtkEmployees] = useState(() => readGtkDirectoryPreview());
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [employeeDropdownOpen, setEmployeeDropdownOpen] = useState(false);
  const [payrollComposerOpen, setPayrollComposerOpen] = useState(false);
  const [payrollForm, setPayrollForm] = useState({ employeeId: '', employeeName: '', identity: '', identityType: '', position: '', period: currentMonth(), notes: '', jp: '0', allowances: [], arisan: false, jajan: '0' });
  const [pokjaComposerOpen, setPokjaComposerOpen] = useState(false);
  const [pokjaForm, setPokjaForm] = useState({ typeId: 'pokja-asts-asas', eventName: '', date: todayISO(), employeeName: '', duty: '', quantity: '1', rate: '0' });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ tariffs, bills, payments, receipts }));
    } catch {
      setNotice('Penyimpanan browser penuh atau tidak tersedia. Perubahan hanya bertahan selama halaman terbuka.');
    }
  }, [tariffs, bills, payments, receipts]);

  useEffect(() => {
    try {
      window.localStorage.setItem(PAYROLL_STORAGE_KEY, JSON.stringify({
        components: honorComponents, rates: honorRates, payrolls, pokjaPayments, attendanceDecisions
      }));
    } catch {
      setNotice('Penyimpanan penggajian browser penuh. Perubahan hanya bertahan selama halaman terbuka.');
    }
  }, [honorComponents, honorRates, payrolls, pokjaPayments, attendanceDecisions]);

  useEffect(() => {
    const refreshPreviewSources = () => {
      setAttendancePreview(readAttendancePreviewStore());
      setTeachingPreview(readTeachingSchedulePreview());
      setGtkEmployees(readGtkDirectoryPreview());
      setCalendarEvents(getAcademicCalendarEvents());
    };
    window.addEventListener('erapor:attendance-preview-updated', refreshPreviewSources);
    window.addEventListener('siakad:teaching-schedule-updated', refreshPreviewSources);
    window.addEventListener('siakad:gtk-directory-updated', refreshPreviewSources);
    window.addEventListener('academic-calendar-updated', refreshPreviewSources);
    window.addEventListener('storage', refreshPreviewSources);
    return () => {
      window.removeEventListener('erapor:attendance-preview-updated', refreshPreviewSources);
      window.removeEventListener('siakad:teaching-schedule-updated', refreshPreviewSources);
      window.removeEventListener('siakad:gtk-directory-updated', refreshPreviewSources);
      window.removeEventListener('academic-calendar-updated', refreshPreviewSources);
      window.removeEventListener('storage', refreshPreviewSources);
    };
  }, []);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(''), 3200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const holidayEvents = useMemo(() => calendarEvents.filter((item) => {
    const label = String((item.category || '') + ' ' + (item.title || '')).toLowerCase();
    return !item.tentative && /libur|cuti|hari raya|hari besar keagamaan/.test(label);
  }), [calendarEvents]);

  const attendanceReviewRows = useMemo(() => {
    const unique = new Map();
    (attendancePreview.events || []).forEach((event) => {
      if (!['GURU', 'DINAS'].includes(String(event.target || '').toUpperCase())) return;
      if (!['MASUK', 'HARIAN'].includes(String(event.action || '').toUpperCase())) return;
      const employeeName = event.fullName || event.personName || event.username || '';
      if (!employeeName || !event.date) return;
      const eventDate = String(event.date).slice(0, 10);
      const weekday = new Date(eventDate + 'T00:00:00').getDay();
      const isWeekday = weekday >= 1 && weekday <= 5;
      const isSchoolHoliday = holidayEvents.some((holiday) =>
        String(holiday.startDate || '') <= eventDate && String(holiday.endDate || '') >= eventDate
      );
      if (!isWeekday || isSchoolHoliday) return;
      const key = eventDate + '|' + normalizePersonName(employeeName);
      const prior = unique.get(key);
      if (prior && String(prior.at || '') >= String(event.at || '')) return;
      const day = weekdayName(event.date);
      const scheduled = teachingPreview.schedules.filter((item) =>
        String(item.day || '').toLowerCase() === day.toLowerCase() && samePersonName(item.teacher, employeeName)
      );
      const status = String(event.status || '').toUpperCase();
      const present = ['HADIR', 'TERLAMBAT'].includes(status);
      const decisionRecord = attendanceDecisions[key] || attendanceDecisions[String(event.date) + '|' + normalizePersonName(event.fullName || event.personName || event.username || '')];
      const decision = !present ? 'TIDAK_LAYAK'
        : decisionRecord?.decision || (scheduled.length ? 'LAYAK' : 'MENUNGGU');
      unique.set(key, {
        key, date: event.date, employeeName, status, present,
        channel: event.channel || 'Presensi Online',
        at: event.at || event.timestamp || '',
        scheduleCount: scheduled.length,
        scheduleSummary: scheduled.map((item) => item.className + ' · ' + item.subject + ' · ' + item.start + '–' + item.end).join('; '),
        decision, note: decisionRecord?.note || '', reviewedBy: decisionRecord?.reviewedBy || ''
      });
    });
    return [...unique.values()].sort((a, b) => String(b.date).localeCompare(String(a.date)) || a.employeeName.localeCompare(b.employeeName));
  }, [attendancePreview, teachingPreview, attendanceDecisions, holidayEvents]);

  const pendingPayments = payments.filter((item) => item.status === 'Menunggu Verifikasi');
  const unpaidBills = bills.filter((item) => remainingAmount(item) > 0);
  const overdueBills = bills.filter((item) => remainingAmount(item) > 0 && item.dueDate && item.dueDate < todayISO());
  const verifiedIncome = receipts.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const pendingAmount = pendingPayments.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const unpaidAmount = unpaidBills.reduce((sum, item) => sum + remainingAmount(item), 0);
  const overdueAmount = overdueBills.reduce((sum, item) => sum + remainingAmount(item), 0);

  function openModule(id) {
    const next = new URLSearchParams(searchParams);
    if (id) next.set('module', id);
    else next.delete('module');
    setSearchParams(next);
    setSearch('');
    setStatusFilter('Semua');
    setModal(null);
    setDetail(null);
  }

  function notify(message) {
    setNotice(message);
  }

  function openTariffComposer(tariff = null) {
    setModal({
      kind: tariff ? 'tariffEdit' : 'tariff',
      title: tariff ? 'Ubah tarif pembayaran' : 'Tambah tarif pembayaran',
      fields: TARIFF_FIELDS,
      record: tariff ? { ...tariff, amount: String(tariff.amount) } : { status: 'Aktif', amount: '350000' }
    });
  }

  function createBill() {
    const activeTariffs = tariffs.filter((item) => item.status === 'Aktif');
    if (!activeTariffs.length) { notify('Aktifkan minimal satu tarif sebelum membuat tagihan.'); return; }
    const month = new Date();
    const periodLabel = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(month);
    const dueDate = dateAfterDays(7);
    setModal({
      kind: 'bill',
      title: 'Buat tagihan siswa',
      fields: [
        { name: 'student', label: 'Nama siswa', type: 'select', required: true, options: STUDENT_DIRECTORY.map((item) => ({ value: item.student, label: item.student + ' · ' + item.nis + ' · ' + item.className })) },
        { name: 'item', label: 'Jenis tagihan', type: 'select', required: true, options: activeTariffs.map((item) => ({ value: item.name, label: item.name + ' · ' + money(item.amount) })) },
        { name: 'period', label: 'Periode tagihan', required: true },
        { name: 'amount', label: 'Nominal (Rp)', type: 'currency', min: 1, required: true },
        { name: 'dueDate', label: 'Jatuh tempo', type: 'date', required: true }
      ],
      record: { student: STUDENT_DIRECTORY[0].student, item: activeTariffs[0].name, period: periodLabel, amount: String(activeTariffs[0].amount), dueDate }
    });
  }

  function createBulkBill() {
    const activeTariffs = tariffs.filter((item) => item.status === 'Aktif');
    if (!activeTariffs.length) { notify('Aktifkan minimal satu tarif sebelum membuat tagihan.'); return; }
    const classes = [...new Set(STUDENT_DIRECTORY.map((item) => item.className))];
    const dueDate = dateAfterDays(7);
    setModal({
      kind: 'bulkBill',
      title: 'Buat tagihan per kelas',
      fields: [
        { name: 'className', label: 'Rombongan belajar', type: 'select', required: true, options: classes.map((value) => ({ value, label: value })) },
        { name: 'item', label: 'Jenis tagihan', type: 'select', required: true, options: activeTariffs.map((item) => ({ value: item.name, label: item.name + ' · ' + money(item.amount) })) },
        { name: 'period', label: 'Periode tagihan', required: true },
        { name: 'amount', label: 'Nominal per siswa (Rp)', type: 'currency', min: 1, required: true },
        { name: 'dueDate', label: 'Jatuh tempo', type: 'date', required: true }
      ],
      record: { className: classes[0] || '', item: activeTariffs[0].name, period: '', amount: String(activeTariffs[0].amount), dueDate }
    });
  }

  function createPayment(bill = null) {
    const eligibleBills = bills.filter((item) => remainingAmount(item) > 0 && !payments.some((payment) => payment.billId === item.id && payment.status === 'Menunggu Verifikasi'));
    if (!eligibleBills.length) { notify('Tidak ada tagihan dengan sisa pembayaran.'); return; }
    const options = eligibleBills.map((item) => ({
      value: item.id,
      label: item.student + ' · ' + item.item + ' · Sisa ' + money(remainingAmount(item))
    }));
    const selectedBill = bill || eligibleBills[0];
    setModal({
      kind: 'payment',
      title: 'Catat pembayaran masuk',
      fields: [
        { name: 'billId', label: 'Tagihan siswa', type: 'select', required: true, options },
        { name: 'date', label: 'Tanggal pembayaran', type: 'date', required: true },
        { name: 'amount', label: 'Nominal diterima (Rp)', type: 'currency', min: 1, required: true },
        { name: 'method', label: 'Metode pembayaran', type: 'select', required: true, options: [
          { value: 'Tunai', label: 'Tunai' }, { value: 'Transfer bank', label: 'Transfer bank' },
          { value: 'Transfer QRIS', label: 'Transfer QRIS' }, { value: 'Lainnya', label: 'Lainnya' }
        ] },
        { name: 'reference', label: 'Nomor referensi / catatan', required: true },
        { name: 'proof', label: 'Bukti pembayaran (opsional)', type: 'file', accept: 'image/*,application/pdf' }
      ],
      record: { billId: selectedBill.id, date: todayISO(), amount: String(remainingAmount(selectedBill)), method: 'Tunai', reference: '' }
    });
  }

  function openHonorComponentEditor(component = null) {
    setModal({
      kind: component ? 'honorComponentEdit' : 'honorComponent',
      title: component ? 'Ubah komponen honor' : 'Tambah komponen honor',
      fields: [
        { name: 'name', label: 'Nama komponen honor', required: true },
        { name: 'category', label: 'Kelompok', required: true, type: 'select', options: ['Honor Bulanan','Pembelajaran','Tugas Tambahan','Asesmen & Ujian','Kepanitiaan & Kegiatan','PKL & Industri','Tunjangan','Potongan','Lainnya'].map((value) => ({ value, label: value })) },
        { name: 'type', label: 'Jenis perhitungan', required: true, type: 'select', options: [{ value: 'Pendapatan', label: 'Pendapatan / tambahan' }, { value: 'Potongan', label: 'Potongan' }] },
        { name: 'unit', label: 'Satuan', required: true, type: 'select', options: ['per bulan','per jam','per hari','per sesi','per kegiatan','per paket','per peserta','per lembar','per periode','sekali bayar'].map((value) => ({ value, label: value })) },
        { name: 'defaultAmount', label: 'Tarif awal (Rp)', type: 'number', min: 0, required: true },
        { name: 'description', label: 'Keterangan / dasar pemberian', type: 'textarea', required: true },
        { name: 'status', label: 'Status', type: 'select', options: [{ value: 'Aktif', label: 'Aktif' }, { value: 'Nonaktif', label: 'Nonaktif' }] }
      ],
      record: component ? { ...component, defaultAmount: String(component.defaultAmount || 0) } : { category: 'Tugas Tambahan', type: 'Pendapatan', unit: 'per kegiatan', defaultAmount: '0', status: 'Aktif' }
    });
  }

  const activeGtkEmployees = useMemo(() => gtkEmployees
    .filter((item) => item && item.fullName && item.status !== 'Nonaktif')
    .sort((a, b) => String(a.fullName).localeCompare(String(b.fullName), 'id')), [gtkEmployees]);

  const matchingGtkEmployees = useMemo(() => {
    const query = employeeSearch.trim().toLowerCase();
    if (!query) return activeGtkEmployees.slice(0, 8);
    return activeGtkEmployees.filter((item) => [
      item.fullName, item.nuptk, item.nip, item.nik, item.role
    ].join(' ').toLowerCase().includes(query)).slice(0, 10);
  }, [activeGtkEmployees, employeeSearch]);

  function getTeacherLoad(name) {
    return teachingPreview.teacherLoads.find((item) => samePersonName(item.teacher, name)) || null;
  }

  function selectPayrollEmployee(employee) {
    const identityType = employee.nuptk ? 'NUPTK' : employee.nip ? 'NIP' : employee.nik ? 'NIK' : 'NUPTK / NIP / NIK';
    const identity = employee.nuptk || employee.nip || employee.nik || '';
    const load = getTeacherLoad(employee.fullName);
    setPayrollForm((current) => ({
      ...current,
      employeeId: employee.id || '',
      employeeName: employee.fullName,
      identity,
      identityType,
      position: employee.role || 'Pegawai',
      jp: load ? String(load.jp || 0) : '0'
    }));
    setEmployeeSearch(employee.fullName);
    setEmployeeDropdownOpen(false);
  }

  function updateEmployeeSearch(value) {
    setEmployeeSearch(value);
    setEmployeeDropdownOpen(true);
    setPayrollForm((current) => ({
      ...current,
      employeeId: '',
      employeeName: '',
      identity: '',
      identityType: '',
      position: '',
      jp: '0'
    }));
  }



  function getEmployeeAttendanceSummary(name, period) {
    const rows = attendanceReviewRows.filter((item) => samePersonName(item.employeeName, name) && String(item.date).startsWith(period));
    return {
      presentDays: rows.filter((item) => item.decision === 'LAYAK').length,
      pendingDays: rows.filter((item) => item.decision === 'MENUNGGU').length,
      rejectedDays: rows.filter((item) => item.decision === 'TIDAK_LAYAK').length
    };
  }

  function startPayrollComposer() {
    setPayrollForm({ employeeId: '', employeeName: '', identity: '', identityType: '', position: '', period: currentMonth(), notes: '', jp: '0', allowances: [], arisan: false, jajan: String(honorRates.find((item) => item.id === 'jajan')?.rate || 0) });
    setEmployeeSearch('');
    setEmployeeDropdownOpen(false);
    setPayrollComposerOpen(true);
  }

  function buildPayrollDraftLines(form = payrollForm) {
    const lines = [];
    const addLine = (rateId, quantity, descriptionOverride = '') => {
      const tariff = honorRates.find((item) => item.id === rateId);
      if (!tariff || Number(quantity || 0) <= 0) return;
      const amount = Number(quantity || 0) * Number(tariff.rate || 0);
      lines.push({
        componentId: tariff.id, name: tariff.name,
        category: tariff.group, type: tariff.kind === 'deduction' || tariff.kind === 'optional-deduction' ? 'Potongan' : 'Pendapatan',
        unit: tariff.unit, description: descriptionOverride || tariff.formula,
        quantity: Number(quantity || 0), rate: Number(tariff.rate || 0), amount
      });
    };
    addLine('mengajar', Number(form.jp || 0), 'Beban JP berdasarkan pembagian jam mengajar Waka Kurikulum.');
    const attendance = getEmployeeAttendanceSummary(form.employeeName, form.period);
    addLine('kehadiran', attendance.presentDays, 'Jumlah hari presensi hadir yang sudah memenuhi verifikasi Bendahara.');
    (form.allowances || []).forEach((id) => addLine(id, 1));
    addLine('kerukunan', 1);
    if (form.arisan) addLine('arisan', 1);
    addLine('jajan', Number(form.jajan || 0) > 0 ? 1 : 0, 'Potongan jajan opsional sesuai kesepakatan pegawai.');
    const jajanRate = honorRates.find((item) => item.id === 'jajan');
    if (jajanRate && Number(form.jajan || 0) > 0) {
      const line = lines.find((item) => item.componentId === 'jajan');
      if (line) {
        line.rate = Number(form.jajan);
        line.amount = Number(form.jajan);
        line.quantity = 1;
      }
    }
    return lines;
  }

  const payrollDraftLines = buildPayrollDraftLines();
  const payrollEarningsPreview = payrollDraftLines.filter((line) => line.type === 'Pendapatan')
    .reduce((sum, line) => sum + Number(line.amount || 0), 0);
  const payrollDeductionsPreview = payrollDraftLines.filter((line) => line.type === 'Potongan')
    .reduce((sum, line) => sum + Number(line.amount || 0), 0);
  const payrollNetPreview = payrollEarningsPreview - payrollDeductionsPreview;

  function savePayroll() {
    const employeeName = payrollForm.employeeName.trim();
    if (!employeeName) { notify('Nama pegawai wajib diisi.'); return; }
    if (!payrollForm.period) { notify('Periode penggajian wajib dipilih.'); return; }
    const lines = buildPayrollDraftLines(payrollForm);
    if (!lines.some((line) => line.type === 'Pendapatan' && line.amount > 0)) { notify('Isi tarif honor di Pengaturan Tarif Honor terlebih dahulu.'); return; }
    const earnings = lines.filter((line) => line.type === 'Pendapatan').reduce((sum, line) => sum + line.amount, 0);
    const deductions = lines.filter((line) => line.type === 'Potongan').reduce((sum, line) => sum + line.amount, 0);
    if (deductions > earnings) { notify('Total potongan tidak boleh melebihi total pendapatan.'); return; }
    const duplicate = payrolls.some((item) => item.employeeName.toLowerCase() === employeeName.toLowerCase() && item.period === payrollForm.period);
    if (duplicate) { notify('Penggajian pegawai tersebut untuk periode ini sudah dibuat.'); return; }
    setPayrolls((current) => [{
      id: 'PGJ-' + payrollForm.period.replace('-', '') + '-' + String(Date.now()).slice(-6),
      employeeName, employeeId: payrollForm.employeeId, identity: payrollForm.identity.trim(), identityType: payrollForm.identityType, position: payrollForm.position.trim(),
      period: payrollForm.period, notes: payrollForm.notes.trim(), lines,
      earnings, deductions, net: earnings - deductions, status: 'Menunggu Pembayaran',
      paymentDate: '', paymentMethod: '', receiptStatus: 'Belum Ditandatangani', createdAt: todayISO(),
      teachingJp: Number(payrollForm.jp || 0), attendanceDays: getEmployeeAttendanceSummary(employeeName, payrollForm.period).presentDays
    }, ...current]);
    setPayrollComposerOpen(false);
    notify('Gaji bulanan berhasil dihitung dari tarif dan data presensi yang tersedia.');
  }

  function decideAttendance(row, decision) {
    const label = decision === 'LAYAK' ? 'Layak Dibayar' : 'Tidak Layak';
    const note = window.prompt('Catatan verifikasi ' + row.employeeName + ' · ' + dateLabel(row.date) + ' (opsional):', '');
    if (note === null) return;
    setAttendanceDecisions((current) => ({
      ...current,
      [row.key]: { decision, note: note.trim(), reviewedBy: 'Bendahara', reviewedAt: new Date().toISOString() }
    }));
    notify('Status honor kehadiran diperbarui: ' + label + '.');
  }

  function startPokjaComposer() {
    const first = honorRates.find((item) => item.kind === 'pokja');
    setPokjaForm({ typeId: first?.id || 'pokja-lainnya', eventName: '', date: todayISO(), employeeName: '', duty: '', quantity: '1', rate: String(first?.rate || 0) });
    setPokjaComposerOpen(true);
  }

  function savePokjaPayment() {
    const tariff = honorRates.find((item) => item.id === pokjaForm.typeId && item.kind === 'pokja');
    if (!tariff || !pokjaForm.employeeName.trim()) { notify('Pilih jenis Pokja dan isi nama pegawai.'); return; }
    const rate = Number(pokjaForm.rate || tariff.rate || 0);
    const quantity = Number(pokjaForm.quantity || 1);
    if (rate <= 0 || quantity <= 0) { notify('Tarif dan volume penugasan Pokja harus lebih dari nol.'); return; }
    setPokjaPayments((current) => [{
      id: 'PKJ-' + String(Date.now()).slice(-7), typeId: tariff.id, typeName: tariff.name,
      eventName: pokjaForm.eventName.trim() || tariff.name, date: pokjaForm.date,
      employeeName: pokjaForm.employeeName.trim(), duty: pokjaForm.duty.trim(),
      quantity, rate, amount: quantity * rate, status: 'Menunggu Pembayaran', paymentDate: ''
    }, ...current]);
    setPokjaComposerOpen(false);
    notify('Penugasan Pokja dicatat. Honor hanya muncul untuk event ini.');
  }

  function markPokjaPaid(item) {
    setPokjaPayments((current) => current.map((row) => row.id === item.id
      ? { ...row, status: 'Sudah Dibayar', paymentDate: todayISO() } : row));
    notify('Pembayaran honor Pokja ditandai selesai.');
  }

  function markPayrollPaid(payroll) {
    if (payroll.status === 'Sudah Dibayar') { notify('Penggajian ini sudah ditandai dibayar.'); return; }
    const method = window.prompt('Metode pembayaran (Tunai / Transfer bank):', 'Transfer bank');
    if (method === null) return;
    const date = window.prompt('Tanggal pembayaran (YYYY-MM-DD):', todayISO());
    if (date === null) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { notify('Format tanggal harus YYYY-MM-DD.'); return; }
    setPayrolls((current) => current.map((item) => item.id === payroll.id
      ? { ...item, status: 'Sudah Dibayar', paymentDate: date, paymentMethod: method.trim() || 'Tunai' }
      : item));
    notify('Status penggajian ditandai sudah dibayar.');
  }

  function markReceiptSigned(payroll) {
    if (payroll.status !== 'Sudah Dibayar') { notify('Tanda terima baru dapat disahkan setelah pembayaran dilakukan.'); return; }
    if (!window.confirm('Pastikan lembar tanda terima fisik sudah ditandatangani penerima dan dikembalikan. Tandai sudah diterima?')) return;
    setPayrolls((current) => current.map((item) => item.id === payroll.id
      ? { ...item, receiptStatus: 'Sudah Ditandatangani', receiptSignedAt: todayISO() }
      : item));
    notify('Status tanda terima diperbarui.');
  }

  function printPayrollDocument(payroll, kind = 'slip') {
    const popup = window.open('', '_blank', 'width=850,height=920');
    if (!popup) { notify('Izinkan pop-up browser untuk mencetak dokumen.'); return; }
    const periodLabel = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(new Date(payroll.period + '-01T00:00:00'));
    const isReceipt = kind === 'receipt';
    const earnings = payroll.lines.filter((line) => line.type === 'Pendapatan');
    const deductions = payroll.lines.filter((line) => line.type === 'Potongan');
    const lineRows = (lines) => lines.map((line, index) =>
      '<tr><td>' + (index + 1) + '</td><td><strong>' + escapeHtml(line.name) + '</strong><small>' + escapeHtml(line.description || '') + (line.note ? '<br><em>' + escapeHtml(line.note) + '</em>' : '') + '</small></td><td class="num">' + escapeHtml(line.quantity) + ' ' + escapeHtml(line.unit) + '</td><td class="num">' + escapeHtml(money(line.rate)) + '</td><td class="num">' + escapeHtml(money(line.amount)) + '</td></tr>'
    ).join('');
    const totals = '<tr class="total"><td colspan="4">Total Pendapatan</td><td class="num">' + escapeHtml(money(payroll.earnings)) + '</td></tr><tr class="total"><td colspan="4">Total Potongan</td><td class="num">' + escapeHtml(money(payroll.deductions)) + '</td></tr><tr class="net"><td colspan="4">PENERIMAAN BERSIH</td><td class="num">' + escapeHtml(money(payroll.net)) + '</td></tr>';
    const title = isReceipt ? 'TANDA TERIMA PENGAMBILAN HONORARIUM' : 'SLIP GAJI / HONORARIUM';
    const intro = isReceipt
      ? 'Saya yang bertanda tangan di bawah ini menyatakan telah menerima honorarium sesuai rincian berikut dari SMK Tutwuri Handayani.'
      : 'Dokumen rincian pembayaran gaji dan honorarium pegawai untuk periode yang tercantum.';
    const signArea = isReceipt
      ? '<div class="sign-grid"><div>Yang menerima,<br><br><br><br><strong>' + escapeHtml(payroll.employeeName) + '</strong><br>Nama dan tanda tangan</div><div>Petugas Bendahara,<br><br><br><br><strong>( __________________ )</strong></div><div>Mengetahui,<br>Kepala Sekolah<br><br><br><strong>( __________________ )</strong></div></div>'
      : '<div class="sign-grid two"><div>Penerima,<br><br><br><br><strong>' + escapeHtml(payroll.employeeName) + '</strong></div><div>Bendahara Sekolah,<br><br><br><br><strong>( __________________ )</strong></div></div>';
    popup.document.write('<!doctype html><html><head><meta charset="utf-8"><title>' + escapeHtml(title + ' - ' + payroll.employeeName) + '</title><style>@page{size:A4 portrait;margin:18mm 20mm}body{font-family:"Times New Roman",serif;color:#111;font-size:12pt;line-height:1.45}.document{width:100%}.kop{text-align:center;border-bottom:3px double #111;padding-bottom:12px;margin-bottom:22px}.school{font-size:16pt;font-weight:bold;letter-spacing:.4px}.sub{font-size:10pt}.title{text-align:center;font-size:14pt;font-weight:bold;text-decoration:underline;margin:18px 0 4px}.number{text-align:center;font-size:10pt;margin-bottom:18px}.meta{width:100%;margin:12px 0 18px}.meta td{padding:3px 8px 3px 0;vertical-align:top}.intro{margin:14px 0;text-align:justify}.group{font-size:11pt;font-weight:bold;margin:14px 0 4px}table{width:100%;border-collapse:collapse;font-size:10.5pt}th,td{border:1px solid #555;padding:7px 6px;vertical-align:top}th{background:#f1f1f1;text-align:center}.num{text-align:right;white-space:nowrap}.total td{font-weight:bold}.net td{font-size:12pt;font-weight:bold;border-top:2px solid #111}.sign-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin-top:48px;text-align:center;font-size:10.5pt;line-height:1.35}.sign-grid.two{grid-template-columns:repeat(2,1fr)}.note{margin-top:22px;font-size:9pt;color:#444}.footer{margin-top:26px;border-top:1px solid #999;padding-top:8px;font-size:9pt;color:#555}@media print{body{print-color-adjust:exact;-webkit-print-color-adjust:exact}}</style></head><body><main class="document"><header class="kop"><div class="school">SMK TUTWURI HANDAYANI</div><div class="sub">DOKUMEN ADMINISTRASI PENGGAJIAN DAN HONORARIUM</div></header><div class="title">' + title + '</div><div class="number">Nomor dokumen: ' + escapeHtml(payroll.id) + '</div><table class="meta"><tr><td width="22%">Nama pegawai</td><td>: <strong>' + escapeHtml(payroll.employeeName) + '</strong></td><td width="18%">Periode</td><td>: ' + escapeHtml(periodLabel) + '</td></tr><tr><td>NIP / Identitas</td><td>: ' + escapeHtml(payroll.identity || '—') + '</td><td>Jabatan / Tugas</td><td>: ' + escapeHtml(payroll.position || '—') + '</td></tr></table><p class="intro">' + intro + '</p><div class="group">A. RINCIAN PENDAPATAN / HONOR</div><table><thead><tr><th width="5%">No</th><th>Uraian komponen dan keterangan</th><th width="17%">Volume</th><th width="18%">Tarif</th><th width="20%">Jumlah</th></tr></thead><tbody>' + lineRows(earnings) + '</tbody></table><div class="group">B. RINCIAN POTONGAN</div><table><thead><tr><th width="5%">No</th><th>Uraian komponen dan keterangan</th><th width="17%">Volume</th><th width="18%">Tarif</th><th width="20%">Jumlah</th></tr></thead><tbody>' + lineRows(deductions) + totals + '</tbody></table><p class="intro">' + (isReceipt ? 'Dengan ini saya menyatakan jumlah tersebut telah saya terima sesuai metode pembayaran yang dicatat oleh Bendahara.' : 'Catatan: ' + escapeHtml(payroll.notes || '—')) + '</p><p class="intro">Tanggal pembayaran: ' + escapeHtml(payroll.paymentDate ? dateLabel(payroll.paymentDate) : 'Belum dibayarkan') + ' &nbsp; | &nbsp; Metode: ' + escapeHtml(payroll.paymentMethod || '—') + '</p>' + signArea + '<div class="footer">Dokumen preview SIAKAD · Simpan salinan untuk arsip Bendahara dan pegawai. Dokumen ini bukan bukti transfer bank.</div></main><script>window.onload=function(){window.print();};</script></body></html>');
    popup.document.close();
  }

  async function saveModal(values) {
    if (!modal) return;
    if (modal.kind === 'honorComponent' || modal.kind === 'honorComponentEdit') {
      const name = String(values.name || '').trim();
      const duplicate = honorComponents.some((item) => item.name.toLowerCase() === name.toLowerCase() && item.id !== modal.record?.id);
      if (duplicate) { notify('Nama komponen honor sudah ada.'); return; }
      const next = { ...values, name, defaultAmount: Number(values.defaultAmount || 0) };
      if (modal.kind === 'honorComponent') {
        setHonorComponents((current) => [{ ...next, id: 'HON-' + String(Date.now()).slice(-6) }, ...current]);
        notify('Komponen honor ditambahkan.');
      } else {
        setHonorComponents((current) => current.map((item) => item.id === modal.record.id ? { ...item, ...next } : item));
        notify('Komponen honor diperbarui.');
      }
    }

    if (modal.kind === 'tariff' || modal.kind === 'tariffEdit') {
      const name = String(values.name || '').trim();
      const duplicate = tariffs.some((item) => item.name.toLowerCase() === name.toLowerCase() && item.id !== modal.record?.id);
      if (duplicate) { notify('Nama tarif sudah digunakan.'); return; }
      const next = { ...values, name, amount: Number(values.amount || 0) };
      if (modal.kind === 'tariff') {
        setTariffs((current) => [{ ...next, id: 'TRF-' + String(Date.now()).slice(-6) }, ...current]);
        notify('Tarif pembayaran berhasil ditambahkan ke preview.');
      } else {
        setTariffs((current) => current.map((item) => item.id === modal.record.id ? { ...item, ...next } : item));
        notify('Tarif pembayaran diperbarui.');
      }
    }

    if (modal.kind === 'bill') {
      const student = STUDENT_DIRECTORY.find((item) => item.student === values.student);
      if (!student) { notify('Data siswa contoh tidak ditemukan.'); return; }
      const duplicate = bills.some((item) => item.student === student.student && item.item === values.item && item.period.toLowerCase() === String(values.period).toLowerCase());
      if (duplicate) { notify('Tagihan untuk siswa, jenis, dan periode tersebut sudah ada.'); return; }
      setBills((current) => [{
        id: 'TAG-' + String(values.dueDate || todayISO()).slice(0, 4) + '-' + String(Date.now()).slice(-6),
        student: student.student, nis: student.nis, className: student.className, item: values.item,
        period: values.period, amount: Number(values.amount), paidAmount: 0, dueDate: values.dueDate
      }, ...current]);
      notify('Tagihan siswa berhasil dibuat.');
    }

    if (modal.kind === 'bulkBill') {
      const classStudents = STUDENT_DIRECTORY.filter((item) => item.className === values.className);
      const newBills = classStudents.filter((student) => !bills.some((bill) =>
        bill.student === student.student && bill.item === values.item && String(bill.period).toLowerCase() === String(values.period).toLowerCase()
      )).map((student) => ({
        id: 'TAG-' + String(values.dueDate || todayISO()).slice(0, 4) + '-' + String(Date.now()).slice(-6) + '-' + student.nis,
        student: student.student, nis: student.nis, className: student.className,
        item: values.item, period: values.period, amount: Number(values.amount), paidAmount: 0, dueDate: values.dueDate
      }));
      if (!newBills.length) { notify('Tidak ada siswa baru yang perlu ditagihkan pada kelas tersebut.'); return; }
      setBills((current) => [...newBills, ...current]);
      notify(newBills.length + ' tagihan dibuat untuk ' + values.className + '.');
    }

    if (modal.kind === 'payment') {
      const bill = bills.find((item) => item.id === values.billId);
      const amount = Number(values.amount || 0);
      if (!bill || amount <= 0 || amount > remainingAmount(bill)) {
        notify('Nominal pembayaran harus lebih dari nol dan tidak boleh melebihi sisa tagihan.');
        return;
      }
      const duplicateReference = payments.some((item) => item.reference && item.reference.toLowerCase() === String(values.reference || '').trim().toLowerCase());
      if (duplicateReference) { notify('Nomor referensi transaksi sudah pernah digunakan.'); return; }
      setPayments((current) => [{
        id: 'BYR-' + String(values.date || todayISO()).slice(0, 4) + '-' + String(Date.now()).slice(-6),
        billId: bill.id, student: bill.student, nis: bill.nis, className: bill.className,
        item: bill.item, amount, date: values.date, method: values.method,
        reference: String(values.reference || '').trim(),
        proofName: values.proof?.name || '', status: 'Menunggu Verifikasi'
      }, ...current]);
      notify('Pembayaran dicatat dan masuk antrean verifikasi.');
    }

    setModal(null);
  }

  function decidePayment(payment, approved) {
    if (!payment || payment.status !== 'Menunggu Verifikasi') {
      notify('Transaksi ini sudah pernah diproses.');
      setDetail(null);
      return;
    }
    const bill = bills.find((item) => item.id === payment.billId);
    if (approved && (!bill || Number(payment.amount) > remainingAmount(bill))) {
      notify('Pembayaran tidak dapat disetujui karena sisa tagihan sudah berubah.');
      setDetail(null);
      return;
    }
    const reason = approved ? '' : (window.prompt('Alasan penolakan pembayaran:', 'Bukti atau referensi belum sesuai') || 'Bukti atau referensi belum sesuai');
    setPayments((current) => current.map((item) => item.id === payment.id
      ? { ...item, status: approved ? 'Terverifikasi' : 'Ditolak', decisionNote: reason, verifiedAt: approved ? todayISO() : '' }
      : item));
    if (approved) {
      setBills((current) => current.map((item) => item.id === payment.billId
        ? { ...item, paidAmount: Math.min(Number(item.amount || 0), Number(item.paidAmount || 0) + Number(payment.amount || 0)) }
        : item));
      setReceipts((current) => current.some((item) => item.paymentId === payment.id) ? current : [{
        id: 'KWT-' + String(payment.date || todayISO()).slice(0, 4) + '-' + String(Date.now()).slice(-6),
        paymentId: payment.id, billId: payment.billId, student: payment.student, nis: payment.nis,
        className: payment.className, item: payment.item, amount: Number(payment.amount || 0),
        date: payment.date, method: payment.method
      }, ...current]);
      notify('Pembayaran disetujui. Saldo tagihan diperbarui dan kuitansi diterbitkan.');
    } else {
      notify('Pembayaran ditolak. Tagihan tetap memiliki sisa yang harus dibayar.');
    }
    setDetail(null);
  }

  function toggleHonorComponent(component) {
    const nextStatus = component.status === 'Aktif' ? 'Nonaktif' : 'Aktif';
    setHonorComponents((current) => current.map((item) => item.id === component.id ? { ...item, status: nextStatus } : item));
    notify('Komponen honor ' + nextStatus.toLowerCase() + '.');
  }

  function toggleTariff(tariff) {
    const nextStatus = tariff.status === 'Aktif' ? 'Nonaktif' : 'Aktif';
    setTariffs((current) => current.map((item) => item.id === tariff.id ? { ...item, status: nextStatus } : item));
    notify('Status tarif diubah menjadi ' + nextStatus + '.');
  }

  function exportCsv(filename, rows) {
    if (!rows.length) { notify('Tidak ada data untuk diekspor.'); return; }
    const columns = Object.keys(rows[0]);
    const quote = (value) => '"' + String(value ?? '').replace(/"/g, '""') + '"';
    const csv = [columns.join(','), ...rows.map((row) => columns.map((key) => quote(row[key])).join(','))].join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
    notify('CSV berhasil dibuat dari data preview.');
  }

  function printReceipt(receipt) {
    const popup = window.open('', '_blank', 'width=720,height=820');
    if (!popup) { notify('Izinkan pop-up browser untuk mencetak kuitansi.'); return; }
    const fields = [
      ['Nomor kuitansi', receipt.id], ['Nama siswa', receipt.student],
      ['NIS', receipt.nis || '—'], ['Kelas', receipt.className],
      ['Pembayaran', receipt.item], ['Tanggal', dateLabel(receipt.date)],
      ['Metode', receipt.method], ['Nomor tagihan', receipt.billId || '—'],
      ['Nomor transaksi', receipt.paymentId || '—']
    ];
    const detailRows = fields.map(([label, value]) => '<tr><td>' + escapeHtml(label) + '</td><td>' + escapeHtml(value) + '</td></tr>').join('');
    popup.document.write('<!doctype html><html><head><meta charset="utf-8"><title>' + escapeHtml(receipt.id) + '</title><style>@page{size:A5 portrait;margin:14mm}body{font-family:Arial,sans-serif;color:#111;font-size:12px}.paper{border:1px solid #333;padding:24px}.school{text-align:center;font-weight:700;font-size:15px}.subtitle{text-align:center;font-size:11px;margin-top:4px}.rule{border:0;border-top:2px solid #222;margin:16px 0}.heading{text-align:center;font-size:16px;font-weight:700;margin:16px 0 4px}.muted{text-align:center;color:#555;font-size:10px}table{width:100%;border-collapse:collapse;margin-top:18px}td{padding:7px 4px;border-bottom:1px solid #ddd;vertical-align:top}td:first-child{width:38%;color:#555}.amount{text-align:right;font-size:19px;font-weight:700;margin-top:22px}.sign{text-align:right;margin-top:42px;line-height:1.7}.foot{margin-top:28px;color:#666;font-size:10px}</style></head><body><main class="paper"><div class="school">SMK TUTWURI HANDAYANI</div><div class="subtitle">BUKTI PENERIMAAN PEMBAYARAN</div><hr class="rule"><div class="heading">KUITANSI</div><div class="muted">' + escapeHtml(receipt.id) + '</div><table>' + detailRows + '</table><div class="amount">Jumlah diterima: ' + escapeHtml(money(receipt.amount)) + '</div><div class="sign">Petugas penerima,<br><br><br><strong>( ________________________ )</strong></div><div class="foot">Dokumen ini dibuat dari simulasi preview SIAKAD.</div></main><script>window.onload=function(){window.print();};</script></body></html>');
    popup.document.close();
  }

  function moduleHeader(title, actionLabel, onAction, Icon = Plus, secondaryAction = null) {
    return (
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-base font-bold text-ink">{title}</h2>
        <div className="flex flex-wrap gap-2">
          {secondaryAction && <button type="button" onClick={secondaryAction.onClick} className="button-secondary min-h-10 gap-2"><secondaryAction.icon size={15}/>{secondaryAction.label}</button>}
          {actionLabel && <button type="button" onClick={onAction} className="button-primary min-h-10 shrink-0 gap-2"><Icon size={16}/>{actionLabel}</button>}
        </div>
      </div>
    );
  }

  function searchBar(placeholder) {
    return <label className="relative block min-w-0 flex-1"><Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={placeholder} className="field-control min-h-10 pl-9"/></label>;
  }

  const filteredTariffs = useMemo(() => tariffs.filter((item) =>
    [item.id, item.name, item.category, item.period].join(' ').toLowerCase().includes(search.toLowerCase()) &&
    (statusFilter === 'Semua' || item.status === statusFilter)
  ), [tariffs, search, statusFilter]);

  const filteredBills = useMemo(() => bills.filter((item) =>
    [item.id, item.student, item.nis, item.className, item.item, item.period].join(' ').toLowerCase().includes(search.toLowerCase()) &&
    (statusFilter === 'Semua' || billStatus(item, payments) === statusFilter)
  ), [bills, payments, search, statusFilter]);

  const filteredOverdueBills = useMemo(() => overdueBills.filter((item) =>
    [item.id, item.student, item.nis, item.className, item.item].join(' ').toLowerCase().includes(search.toLowerCase())
  ), [overdueBills, search]);

  const filteredPayments = useMemo(() => payments.filter((item) =>
    [item.id, item.student, item.className, item.item, item.reference].join(' ').toLowerCase().includes(search.toLowerCase()) &&
    (statusFilter === 'Semua' || item.status === statusFilter)
  ), [payments, search, statusFilter]);

  const filteredReceipts = useMemo(() => receipts.filter((item) =>
    [item.id, item.student, item.nis, item.className, item.item, item.paymentId].join(' ').toLowerCase().includes(search.toLowerCase())
  ), [receipts, search]);

  function renderDashboard() {
    const paidBills = bills.filter((item) => billStatus(item, payments) === 'Lunas').length;
    const waitingCount = pendingPayments.length;
    return (
      <div className="space-y-5">
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Penerimaan terverifikasi" value={money(verifiedIncome)} helper={receipts.length + ' kuitansi diterbitkan'} icon={Wallet} tone="emerald"/>
          <StatCard label="Menunggu verifikasi" value={money(pendingAmount)} helper={waitingCount + ' transaksi menunggu'} icon={ShieldCheck} tone="amber"/>
          <StatCard label="Sisa tagihan" value={money(unpaidAmount)} helper={unpaidBills.length + ' tagihan belum lunas'} icon={CreditCard} tone="violet"/>
          <StatCard label="Tunggakan jatuh tempo" value={money(overdueAmount)} helper={overdueBills.length + ' tagihan melewati jatuh tempo'} icon={AlertTriangle} tone="amber"/>
          <StatCard label="Total honor periode ini" value={money(payrolls.filter((item) => item.period === currentMonth()).reduce((sum, item) => sum + item.net, 0))} helper={payrolls.filter((item) => item.period === currentMonth()).length + ' penggajian disusun'} icon={Wallet} tone="blue"/>
        </section>
        <section className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between gap-2"><h2 className="text-sm font-bold text-ink">Pembayaran perlu diverifikasi</h2><Status value={waitingCount + ' menunggu'}/></div>
            {pendingPayments.length ? <div className="space-y-2">{pendingPayments.slice(0, 5).map((item) => <div key={item.id} className="flex items-center gap-3 rounded-xl border border-line p-3"><div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold text-ink">{item.student}</p><p className="mt-0.5 text-[11px] text-muted">{item.item} · {dateLabel(item.date)}</p></div><div className="text-right"><p className="text-xs font-semibold tabular-nums text-ink">{money(item.amount)}</p><Status value={item.status}/></div><button type="button" onClick={() => openModule('verifikasi')} className="icon-button" aria-label="Buka verifikasi"><ChevronRight size={16}/></button></div>)}</div> : <Empty>Tidak ada pembayaran menunggu verifikasi.</Empty>}
            {pendingPayments.length > 5 && <button type="button" onClick={() => openModule('verifikasi')} className="mt-3 text-xs font-semibold text-brand-700">Lihat semua transaksi</button>}
          </div>
          <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
            <h2 className="mb-3 text-sm font-bold text-ink">Status tagihan siswa</h2>
            <div className="space-y-3">
              {['Lunas', 'Belum Dibayar', 'Sebagian Dibayar', 'Menunggu Verifikasi', 'Terlambat'].map((status) => {
                const count = bills.filter((item) => {
                  const value = billStatus(item, payments);
                  return status === 'Terlambat' ? value.includes('Terlambat') : value === status;
                }).length;
                const percent = bills.length ? Math.round(count / bills.length * 100) : 0;
                return <div key={status}><div className="mb-1 flex justify-between gap-3 text-xs"><span className="text-slate-600">{status}</span><strong className="tabular-nums text-ink">{count} tagihan · {percent}%</strong></div><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-600" style={{ width: percent + '%' }}/></div></div>;
              })}
            </div>
            <p className="mt-4 text-xs text-muted">{paidBills} tagihan telah lunas dari total {bills.length} tagihan pada data preview.</p>
          </div>
        </section>
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {MODULES.map((item) => { const Icon = item.icon; return <button key={item.id} type="button" onClick={() => openModule(item.id)} className="group flex min-h-16 items-center gap-3 rounded-xl border border-line bg-white p-4 text-left transition hover:border-brand-200 hover:bg-brand-50/30"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><Icon size={19}/></span><span className="min-w-0 flex-1 text-sm font-semibold text-ink">{item.title}</span><ChevronRight size={16} className="text-muted"/></button>; })}
        </section>
      </div>
    );
  }

  const filteredHonorComponents = useMemo(() => honorComponents.filter((item) =>
    [item.id, item.name, item.category, item.type, item.description].join(' ').toLowerCase().includes(search.toLowerCase()) &&
    (statusFilter === 'Semua' || item.status === statusFilter)
  ), [honorComponents, search, statusFilter]);

  const filteredPayrolls = useMemo(() => payrolls.filter((item) =>
    [item.id, item.employeeName, item.identity, item.position, item.period].join(' ').toLowerCase().includes(search.toLowerCase())
  ), [payrolls, search]);

  function renderHonorComponents() {
    const groups = ['Gaji Bulanan', 'Jabatan', 'Tugas Tambahan', 'Tenaga Kependidikan', 'Kegiatan Rutin', 'Petugas Sekolah', 'Potongan', 'Pokja'];
    return <div className="space-y-4">
      {moduleHeader('Pengaturan Tarif Honor', null, null)}
      <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs leading-5 text-sky-900">
        Atur tarif satu kali di sini. Saat menyusun gaji, sistem mengalikan JP, hari hadir, dan tugas tambahan dengan tarif yang sudah ditetapkan.
      </div>
      {groups.map((group) => {
        const rows = honorRates.filter((item) => item.group === group);
        if (!rows.length) return null;
        return <section key={group} className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
          <div className="border-b border-line px-4 py-3"><h3 className="text-sm font-bold text-ink">{group}</h3></div>
          <div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left text-sm">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3">Komponen</th><th className="px-4 py-3">Satuan</th><th className="px-4 py-3">Tarif default</th><th className="px-4 py-3">Perhitungan</th></tr></thead>
            <tbody className="divide-y divide-line">{rows.map((item) => <tr key={item.id}>
              <td className="px-4 py-3 font-semibold text-ink">{item.name}</td>
              <td className="px-4 py-3 whitespace-nowrap text-muted">{item.unit}</td>
              <td className="w-48 px-4 py-3"><label className="relative block"><span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted">Rp</span><input aria-label={'Tarif ' + item.name} type="text" inputMode="numeric" value={formatThousands(item.rate)} onChange={(event) => setHonorRates((current) => current.map((rate) => rate.id === item.id ? { ...rate, rate: digitValue(event.target.value) } : rate))} className="field-control min-h-10 pl-9 text-right tabular-nums"/></label></td>
              <td className="min-w-56 px-4 py-3 text-xs leading-5 text-muted">{item.formula}</td>
            </tr>)}</tbody>
          </table></div>
        </section>;
      })}
      <div className="rounded-xl border border-line bg-slate-50 p-3 text-xs leading-5 text-muted">
        Potongan awal: Kerukunan Rp5.000 per bulan. Arisan Rp200.000 hanya jika pegawai ikut. Jajan opsional dan default Rp0. Tarif selain ketentuan tersebut masih Rp0 sampai sekolah menetapkannya.
      </div>
    </div>;
  }

  function renderPayroll() {
    return <div className="space-y-4">
      {moduleHeader('Gaji Bulanan', 'Hitung Gaji Bulanan', startPayrollComposer, Plus)}
      <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
        <div className="flex flex-col gap-2 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
          <div><h3 className="text-sm font-bold text-ink">Daftar penggajian</h3><p className="mt-1 text-xs text-muted">Komponen dan potongan diambil dari Pengaturan Tarif Honor.</p></div>
          <button type="button" onClick={() => openModule('komponen-honor')} className="button-secondary min-h-9 gap-2"><Pencil size={14}/>Pengaturan tarif</button>
        </div>
        <div className="p-4">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row">{searchBar('Cari nama pegawai, identitas, jabatan, atau periode...')}<button type="button" onClick={() => exportCsv('gaji-bulanan-preview.csv', filteredPayrolls)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor</button></div>
          <Table><thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{['Pegawai', 'Periode', 'JP', 'Hari hadir', 'Pendapatan', 'Potongan', 'Bersih', 'Status', 'Aksi'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{filteredPayrolls.map((item) => <tr key={item.id}>
            <td className="px-4 py-3 font-semibold text-ink">{item.employeeName}<p className="text-[11px] font-normal text-muted">{item.position || item.identity || item.id}</p></td>
            <td className="px-4 py-3 whitespace-nowrap">{item.period}</td><td className="px-4 py-3 tabular-nums">{item.teachingJp ?? item.lines.find((line) => line.componentId === 'mengajar')?.quantity ?? 0}</td>
            <td className="px-4 py-3 tabular-nums">{item.attendanceDays ?? item.lines.find((line) => line.componentId === 'kehadiran')?.quantity ?? 0}</td>
            <td className="px-4 py-3 tabular-nums">{money(item.earnings)}</td><td className="px-4 py-3 tabular-nums">{money(item.deductions)}</td><td className="px-4 py-3 font-bold tabular-nums">{money(item.net)}</td>
            <td className="px-4 py-3"><Status value={item.status}/></td><td className="px-4 py-3"><div className="flex flex-wrap gap-1"><button type="button" onClick={() => printPayrollDocument(item, 'slip')} className="button-secondary min-h-8 gap-1 px-2 text-xs"><FileText size={13}/>Slip</button>{item.status !== 'Sudah Dibayar'&&<button type="button" onClick={() => markPayrollPaid(item)} className="button-primary min-h-8 px-2 text-xs">Bayar</button>}</div></td>
          </tr>)}</tbody></Table>{!filteredPayrolls.length && <Empty>Belum ada gaji bulanan yang disusun.</Empty>}
        </div>
      </div>
    </div>;
  }

  function renderAttendanceVerification() {
    const selectedRows = attendanceReviewRows.filter((item) => String(item.date).startsWith(reportMonth))
      .filter((item) => [item.employeeName, item.status, item.scheduleSummary].join(' ').toLowerCase().includes(search.toLowerCase()));
    const pending = selectedRows.filter((item) => item.decision === 'MENUNGGU').length;
    return <div className="space-y-4">
      {moduleHeader('Verifikasi Honor Kehadiran', null, null)}
      <div className="flex flex-col gap-2 rounded-2xl border border-line bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <label className="flex items-center gap-2 text-xs font-semibold text-muted"><CalendarDays size={16}/>Periode presensi</label>
        <input type="month" value={reportMonth} onChange={(event) => setReportMonth(event.target.value)} className="field-control min-h-10 sm:w-52"/>
        <span className="text-xs text-muted">{selectedRows.length} catatan · {pending} perlu verifikasi</span>
        <button type="button" onClick={() => exportCsv('verifikasi-honor-kehadiran-' + reportMonth + '.csv', selectedRows.map((item) => ({ tanggal:item.date, pegawai:item.employeeName, presensi:item.status, kanal:item.channel, jadwal:item.scheduleSummary || 'Tidak ada jadwal', keputusan:item.decision, catatan:item.note })))} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor</button>
      </div>
      <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
        <Table><thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{['Tanggal', 'Pegawai', 'Presensi', 'Jadwal mengajar', 'Keputusan honor', 'Verifikasi'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead>
          <tbody className="divide-y divide-line">{selectedRows.map((item) => <tr key={item.key}>
            <td className="px-4 py-3 whitespace-nowrap">{dateLabel(item.date)}<p className="text-[11px] text-muted">{weekdayName(item.date)}</p></td>
            <td className="px-4 py-3 font-semibold text-ink">{item.employeeName}<p className="text-[11px] font-normal text-muted">{item.channel}</p></td>
            <td className="px-4 py-3"><Status value={item.status === 'HADIR' ? 'Hadir' : item.status === 'TERLAMBAT' ? 'Terlambat' : item.status}/></td>
            <td className="min-w-64 px-4 py-3 text-xs leading-5">{item.scheduleCount ? <><strong className="text-emerald-700">{item.scheduleCount} jadwal</strong><p className="text-muted">{item.scheduleSummary}</p></> : <span className="text-amber-700">Tidak ditemukan pada jadwal KBM hari ini</span>}</td>
            <td className="px-4 py-3"><Status value={item.decision === 'LAYAK' ? 'Layak Dibayar' : item.decision === 'TIDAK_LAYAK' ? 'Tidak Layak' : 'Perlu Verifikasi'}/>{item.reviewedBy && <p className="mt-1 text-[10px] text-muted">Oleh {item.reviewedBy}</p>}{item.note && <p className="mt-1 text-[10px] text-muted">{item.note}</p>}</td>
            <td className="px-4 py-3"><div className="flex flex-wrap gap-1">{item.present && <><button type="button" onClick={() => decideAttendance(item, 'LAYAK')} className="button-primary min-h-8 px-2 text-xs">Layak</button><button type="button" onClick={() => decideAttendance(item, 'TIDAK_LAYAK')} className="button-secondary min-h-8 px-2 text-xs">Tidak</button></>}</div></td>
          </tr>)}</tbody></Table>
          {!selectedRows.length && <Empty>Tidak ada data presensi pegawai pada periode ini. Data akan muncul setelah presensi tercatat di menu Presensi Online.</Empty>}
      </div>
      <div className="rounded-xl border border-line bg-slate-50 p-3 text-xs leading-5 text-muted">Perhitungan honor hanya memakai presensi pada hari kerja efektif Senin–Jumat. Tanggal akhir pekan, libur nasional, cuti bersama, libur semester, dan libur khusus sekolah pada Kalender Akademik dikecualikan. Jadwal mengajar hanya menjadi bukti pendukung; bila tidak ditemukan, status menjadi Perlu Verifikasi Bendahara. Presensi manual yang sudah disetujui tetap dapat diverifikasi.</div>
    </div>;
  }

  function renderPokja() {
    const rows = pokjaPayments.filter((item) => [item.employeeName, item.eventName, item.typeName, item.duty].join(' ').toLowerCase().includes(search.toLowerCase()));
    return <div className="space-y-4">
      {moduleHeader('Honor Pokja', 'Tambah Penugasan Pokja', startPokjaComposer, Plus)}
      <div className="rounded-xl border border-line bg-sky-50 p-3 text-xs leading-5 text-sky-900">Honor Pokja terpisah dari gaji bulanan dan hanya dibuat ketika ada kegiatan atau event sekolah.</div>
      <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
        <div className="flex flex-col gap-2 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">{searchBar('Cari nama pegawai, event, atau tugas...')}<button type="button" onClick={() => exportCsv('honor-pokja-preview.csv', rows)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor</button></div>
        <Table><thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{['Event / Pokja', 'Tanggal', 'Pegawai', 'Tugas', 'Volume', 'Tarif', 'Jumlah', 'Status'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{rows.map((item) => <tr key={item.id}>
          <td className="px-4 py-3 font-semibold text-ink">{item.eventName}<p className="text-[11px] font-normal text-muted">{item.typeName}</p></td><td className="px-4 py-3 whitespace-nowrap">{dateLabel(item.date)}</td><td className="px-4 py-3">{item.employeeName}</td><td className="px-4 py-3">{item.duty || '—'}</td><td className="px-4 py-3 tabular-nums">{item.quantity}</td><td className="px-4 py-3 tabular-nums">{money(item.rate)}</td><td className="px-4 py-3 font-semibold tabular-nums">{money(item.amount)}</td><td className="px-4 py-3">{item.status === 'Sudah Dibayar' ? <Status value={item.status}/> : <button type="button" onClick={() => markPokjaPaid(item)} className="button-primary min-h-8 px-2 text-xs">Tandai dibayar</button>}</td>
        </tr>)}</tbody></Table>{!rows.length && <Empty>Belum ada penugasan Pokja.</Empty>}
      </div>
      {pokjaComposerOpen && <div className="modal-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setPokjaComposerOpen(false); }}><section role="dialog" aria-modal="true" className="modal-panel modal-panel-enter max-h-[92vh] w-full max-w-2xl overflow-y-auto">
        <header className="modal-header"><div><h2 className="text-lg font-bold text-ink">Tambah Penugasan Pokja</h2><p className="mt-1 text-xs text-muted">Satu baris untuk satu pegawai dalam satu kegiatan.</p></div><button type="button" onClick={() => setPokjaComposerOpen(false)} className="icon-button" aria-label="Tutup">×</button></header>
        <div className="modal-content grid gap-3 sm:grid-cols-2">
          <label className="block sm:col-span-2"><span className="form-label">Jenis Pokja</span><select value={pokjaForm.typeId} onChange={(event) => { const tariff = honorRates.find((item) => item.id === event.target.value); setPokjaForm((current) => ({ ...current, typeId: event.target.value, rate: String(tariff?.rate || 0) })); }} className="field-control min-h-10">{honorRates.filter((item) => item.kind === 'pokja').map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="block sm:col-span-2"><span className="form-label">Nama kegiatan / event</span><input value={pokjaForm.eventName} onChange={(event) => setPokjaForm((current) => ({ ...current, eventName: event.target.value }))} className="field-control min-h-10" placeholder="Contoh: ASTS Semester Genap"/></label>
          <label><span className="form-label">Tanggal kegiatan</span><input type="date" value={pokjaForm.date} onChange={(event) => setPokjaForm((current) => ({ ...current, date: event.target.value }))} className="field-control min-h-10"/></label>
          <label><span className="form-label">Nama pegawai</span><input value={pokjaForm.employeeName} onChange={(event) => setPokjaForm((current) => ({ ...current, employeeName: event.target.value }))} className="field-control min-h-10" placeholder="Nama guru / staf"/></label>
          <label><span className="form-label">Peran / tugas</span><input value={pokjaForm.duty} onChange={(event) => setPokjaForm((current) => ({ ...current, duty: event.target.value }))} className="field-control min-h-10" placeholder="Ketua, sekretaris, pengawas, dll."/></label>
          <label><span className="form-label">Volume / jumlah tugas</span><input type="number" min="1" value={pokjaForm.quantity} onChange={(event) => setPokjaForm((current) => ({ ...current, quantity: event.target.value }))} className="field-control min-h-10"/></label>
          <label><span className="form-label">Tarif per orang / event</span><input type="text" inputMode="numeric" value={formatThousands(pokjaForm.rate)} onChange={(event) => setPokjaForm((current) => ({ ...current, rate: digitValue(event.target.value) }))} className="field-control min-h-10"/></label>
          <div className="rounded-xl bg-slate-50 p-3 sm:col-span-2"><span className="text-xs text-muted">Perkiraan honor</span><strong className="mt-1 block text-lg tabular-nums text-ink">{money(Number(pokjaForm.quantity || 0) * Number(pokjaForm.rate || 0))}</strong></div>
        </div>
        <footer className="flex justify-end gap-2 border-t border-line px-5 py-4"><button type="button" onClick={() => setPokjaComposerOpen(false)} className="button-secondary min-h-10">Batal</button><button type="button" onClick={savePokjaPayment} className="button-primary min-h-10">Simpan Pokja</button></footer>
      </section></div>}
    </div>;
  }

  function renderPayslips() {
    return <div className="space-y-4">
      {moduleHeader('Slip Gaji / Honorarium', null, null)}
      <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row">{searchBar('Cari pegawai atau nomor dokumen...')}<button type="button" onClick={() => exportCsv('slip-gaji-preview.csv', filteredPayrolls.map((item) => ({ id: item.id, employeeName: item.employeeName, identity: item.identity, position: item.position, period: item.period, earnings: item.earnings, deductions: item.deductions, net: item.net, status: item.status })))} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor</button></div>
        <Table><thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{['Nomor', 'Nama pegawai', 'Periode', 'Total pendapatan', 'Total potongan', 'Diterima bersih', 'Status', 'Cetak'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{filteredPayrolls.map((item) => <tr key={item.id}><td className="px-4 py-3 text-xs font-semibold text-muted">{item.id}</td><td className="px-4 py-3 font-semibold text-ink">{item.employeeName}<p className="text-[11px] font-normal text-muted">{item.position || '—'}</p></td><td className="px-4 py-3">{item.period}</td><td className="px-4 py-3 tabular-nums">{money(item.earnings)}</td><td className="px-4 py-3 tabular-nums">{money(item.deductions)}</td><td className="px-4 py-3 font-bold tabular-nums">{money(item.net)}</td><td className="px-4 py-3"><Status value={item.status}/></td><td className="px-4 py-3"><button type="button" onClick={() => printPayrollDocument(item, 'slip')} className="button-secondary min-h-8 gap-1 px-2.5 text-xs"><Printer size={14}/>Cetak slip</button></td></tr>)}</tbody></Table>{!filteredPayrolls.length && <Empty/>}
      </div>
    </div>;
  }

  function renderAcknowledgements() {
    return <div className="space-y-4">
      {moduleHeader('Tanda Terima Pengambilan Honor', null, null)}
      <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row">{searchBar('Cari nama pegawai atau periode...')}<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="field-control min-h-10 sm:w-56"><option>Semua</option><option>Sudah Dibayar</option><option>Menunggu Pembayaran</option></select></div>
        <Table><thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{['Pegawai', 'Periode', 'Jumlah diterima', 'Pembayaran', 'Status tanda tangan', 'Dokumen'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{filteredPayrolls.filter((item) => statusFilter === 'Semua' || item.status === statusFilter).map((item) => <tr key={item.id}><td className="px-4 py-3 font-semibold text-ink">{item.employeeName}<p className="text-[11px] font-normal text-muted">{item.identity || '—'}</p></td><td className="px-4 py-3">{item.period}</td><td className="px-4 py-3 font-bold tabular-nums">{money(item.net)}</td><td className="px-4 py-3"><Status value={item.status}/></td><td className="px-4 py-3"><Status value={item.receiptStatus || 'Belum Ditandatangani'}/></td><td className="px-4 py-3"><div className="flex flex-wrap gap-1"><button type="button" disabled={item.status !== 'Sudah Dibayar'} onClick={() => printPayrollDocument(item, 'receipt')} title={item.status !== 'Sudah Dibayar' ? 'Tandai pembayaran dilakukan terlebih dahulu' : 'Cetak tanda terima'} className="button-secondary min-h-8 gap-1 px-2 text-xs disabled:cursor-not-allowed disabled:opacity-40"><Printer size={13}/>Cetak lembar</button>{item.status === 'Sudah Dibayar' && item.receiptStatus !== 'Sudah Ditandatangani'&&<button type="button" onClick={() => markReceiptSigned(item)} className="button-primary min-h-8 px-2 text-xs">Tandai bertanda tangan</button>}</div></td></tr>)}</tbody></Table>{!filteredPayrolls.length && <Empty>Belum ada dokumen tanda terima. Susun penggajian terlebih dahulu.</Empty>}
      </div>
      <div className="rounded-xl border border-line bg-slate-50 p-3 text-xs leading-5 text-muted">Lembar tanda terima baru dapat dicetak setelah pembayaran ditandai sudah dilakukan. Dokumen ditandatangani langsung oleh pegawai penerima, Bendahara, dan pejabat yang mengetahui. Tombol “Tandai bertanda tangan” hanya digunakan setelah dokumen fisik benar-benar dikembalikan.</div>
    </div>;
  }

  function renderPayrollReport() {
    const rows = payrolls.filter((item) => item.period === reportMonth);
    const gross = rows.reduce((sum, item) => sum + Number(item.earnings || 0), 0);
    const deductions = rows.reduce((sum, item) => sum + Number(item.deductions || 0), 0);
    const net = rows.reduce((sum, item) => sum + Number(item.net || 0), 0);
    const paid = rows.filter((item) => item.status === 'Sudah Dibayar').length;
    const componentNames = [...new Set(rows.flatMap((payroll) => (payroll.lines || []).map((line) => line.name)))];
    const componentSummary = componentNames.map((name) => ({
      name,
      type: rows.flatMap((payroll) => payroll.lines || []).find((line) => line.name === name)?.type || '—',
      amount: rows.reduce((sum, payroll) => sum + (payroll.lines || []).filter((line) => line.name === name).reduce((lineSum, line) => lineSum + Number(line.amount || 0), 0), 0)
    })).filter((item) => item.amount > 0);
    return <div className="space-y-4">
      {moduleHeader('Laporan Penggajian', null, null)}
      <div className="flex flex-col gap-2 rounded-2xl border border-line bg-white p-4 sm:flex-row sm:items-center sm:justify-between"><label className="flex items-center gap-2 text-xs font-semibold text-muted"><CalendarDays size={16}/>Periode gaji</label><input type="month" value={reportMonth} onChange={(event) => setReportMonth(event.target.value)} className="field-control min-h-10 sm:w-52"/><button type="button" onClick={() => exportCsv('laporan-penggajian-preview.csv', rows.map((item) => ({ pegawai: item.employeeName, identitas: item.identity, jabatan: item.position, periode: item.period, pendapatan: item.earnings, potongan: item.deductions, bersih: item.net, status: item.status, tanggal_bayar: item.paymentDate })))} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor laporan</button></div>
      <div className="rounded-2xl border border-line bg-white p-4 shadow-sm"><h3 className="mb-3 text-sm font-bold text-ink">Rekap periode {reportMonth}</h3><Table><tbody className="divide-y divide-line"><tr><td className="px-4 py-3 text-muted">Jumlah pegawai digaji</td><td className="px-4 py-3 text-right font-semibold">{rows.length}</td></tr><tr><td className="px-4 py-3 text-muted">Sudah dibayar</td><td className="px-4 py-3 text-right font-semibold">{paid}</td></tr><tr><td className="px-4 py-3 text-muted">Total pendapatan / honor</td><td className="px-4 py-3 text-right font-semibold tabular-nums">{money(gross)}</td></tr><tr><td className="px-4 py-3 text-muted">Total potongan</td><td className="px-4 py-3 text-right font-semibold tabular-nums">{money(deductions)}</td></tr><tr><td className="px-4 py-3 font-bold text-ink">Total bersih yang dibayarkan / harus dibayarkan</td><td className="px-4 py-3 text-right text-base font-bold tabular-nums">{money(net)}</td></tr></tbody></Table></div>
      <div className="rounded-2xl border border-line bg-white p-4 shadow-sm"><h3 className="mb-3 text-sm font-bold text-ink">Rincian per komponen</h3><Table><thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{['Komponen honor / potongan', 'Jenis', 'Total periode'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{componentSummary.map((item) => <tr key={item.name}><td className="px-4 py-3 font-semibold text-ink">{item.name}</td><td className="px-4 py-3">{item.type}</td><td className="px-4 py-3 text-right font-semibold tabular-nums">{money(item.amount)}</td></tr>)}</tbody></Table>{!componentSummary.length&&<Empty>Tidak ada penggajian pada periode ini.</Empty>}</div>
    </div>;
  }

  function renderTariffs() {
    return <div className="space-y-4">
      {moduleHeader('Tarif Pembayaran', 'Tambah Tarif', () => openTariffComposer(), Plus)}
      <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row">{searchBar('Cari nama tarif atau kategori...')}<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="field-control min-h-10 sm:w-40"><option>Semua</option><option>Aktif</option><option>Nonaktif</option></select><button type="button" onClick={() => exportCsv('tarif-pembayaran-preview.csv', filteredTariffs)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor</button></div>
        <Table><thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{['Kode', 'Nama tarif', 'Kategori', 'Nominal', 'Periode', 'Status', 'Aksi'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{filteredTariffs.map((item) => <tr key={item.id}><td className="px-4 py-3 text-xs font-semibold text-muted">{item.id}</td><td className="px-4 py-3 font-semibold text-ink">{item.name}</td><td className="px-4 py-3">{item.category}</td><td className="px-4 py-3 font-semibold tabular-nums">{money(item.amount)}</td><td className="px-4 py-3">{item.period}</td><td className="px-4 py-3"><Status value={item.status}/></td><td className="px-4 py-3"><div className="flex gap-1"><button type="button" onClick={() => openTariffComposer(item)} className="icon-button" title="Ubah tarif"><Pencil size={15}/></button><button type="button" onClick={() => toggleTariff(item)} className="icon-button" title={item.status === 'Aktif' ? 'Nonaktifkan' : 'Aktifkan'}><Power size={15}/></button></div></td></tr>)}</tbody></Table>{!filteredTariffs.length && <Empty/>}
      </div>
    </div>;
  }

  function renderBills() {
    return <div className="space-y-4">
      {moduleHeader('Tagihan Siswa', 'Buat Tagihan Per Siswa', createBill, Plus, { label: 'Tagihan Massal per Kelas', icon: Users, onClick: createBulkBill })}
      <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row">{searchBar('Cari siswa, NIS, kelas, atau nomor tagihan...')}<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="field-control min-h-10 sm:w-56"><option>Semua</option>{['Lunas', 'Belum Dibayar', 'Sebagian Dibayar', 'Menunggu Verifikasi', 'Terlambat', 'Sebagian Dibayar · Terlambat'].map((value) => <option key={value}>{value}</option>)}</select><button type="button" onClick={() => exportCsv('tagihan-siswa-preview.csv', filteredBills.map((item) => ({ ...item, sisa: remainingAmount(item), status: billStatus(item, payments) })))} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor</button></div>
        <Table><thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{['No. Tagihan', 'Nama siswa', 'Kelas', 'Pembayaran', 'Periode', 'Nominal', 'Dibayar', 'Sisa', 'Jatuh tempo', 'Status', 'Aksi'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{filteredBills.map((item) => <tr key={item.id}><td className="px-4 py-3 text-xs font-semibold text-muted">{item.id}</td><td className="px-4 py-3 font-semibold text-ink">{item.student}<p className="text-[11px] font-normal text-muted">{item.nis}</p></td><td className="px-4 py-3">{item.className}</td><td className="px-4 py-3">{item.item}</td><td className="px-4 py-3">{item.period}</td><td className="px-4 py-3 font-semibold tabular-nums">{money(item.amount)}</td><td className="px-4 py-3 tabular-nums">{money(item.paidAmount)}</td><td className="px-4 py-3 font-semibold tabular-nums">{money(remainingAmount(item))}</td><td className="px-4 py-3 whitespace-nowrap">{dateLabel(item.dueDate)}</td><td className="px-4 py-3"><Status value={billStatus(item, payments)}/></td><td className="px-4 py-3"><div className="flex gap-1"><button type="button" onClick={() => setDetail({ ...item, bill: true })} className="icon-button" title="Detail tagihan"><Eye size={15}/></button>{remainingAmount(item) > 0 && <button type="button" onClick={() => createPayment(item)} className="button-secondary min-h-8 px-2 text-xs">Catat bayar</button>}</div></td></tr>)}</tbody></Table>{!filteredBills.length && <Empty/>}
      </div>
    </div>;
  }

  function renderOverdue() {
    return <div className="space-y-4">
      {moduleHeader('Daftar Tunggakan', null, null)}
      <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row">{searchBar('Cari nama siswa, NIS, kelas, atau tagihan...')}<button type="button" onClick={() => exportCsv('daftar-tunggakan-preview.csv', filteredOverdueBills.map((item) => ({ ...item, dibayar: item.paidAmount, sisa: remainingAmount(item), status: billStatus(item, payments) })))} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor tunggakan</button></div>
        <Table><thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{['Siswa', 'Kelas', 'Jenis tagihan', 'Periode', 'Jumlah tagihan', 'Dibayar', 'Sisa tunggakan', 'Jatuh tempo', 'Status', 'Aksi'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{filteredOverdueBills.map((item) => <tr key={item.id}><td className="px-4 py-3 font-semibold text-ink">{item.student}<p className="text-[11px] font-normal text-muted">{item.nis}</p></td><td className="px-4 py-3">{item.className}</td><td className="px-4 py-3">{item.item}</td><td className="px-4 py-3">{item.period}</td><td className="px-4 py-3 tabular-nums">{money(item.amount)}</td><td className="px-4 py-3 tabular-nums">{money(item.paidAmount)}</td><td className="px-4 py-3 font-semibold tabular-nums text-rose-700">{money(remainingAmount(item))}</td><td className="px-4 py-3 whitespace-nowrap">{dateLabel(item.dueDate)}</td><td className="px-4 py-3"><Status value={billStatus(item, payments)}/></td><td className="px-4 py-3"><button type="button" onClick={() => createPayment(item)} className="button-secondary min-h-8 px-2.5 text-xs">Catat bayar</button></td></tr>)}</tbody></Table>{!filteredOverdueBills.length && <Empty>Tidak ada tagihan jatuh tempo yang masih tersisa.</Empty>}
      </div>
    </div>;
  }

  function renderVerifications() {
    return <div className="space-y-4">
      {moduleHeader('Verifikasi Pembayaran', 'Catat Pembayaran', () => createPayment(), Plus)}
      <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row">{searchBar('Cari siswa atau nomor referensi...')}<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="field-control min-h-10 sm:w-56"><option>Semua</option><option>Menunggu Verifikasi</option><option>Terverifikasi</option><option>Ditolak</option></select><button type="button" onClick={() => exportCsv('transaksi-pembayaran-preview.csv', filteredPayments)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor</button></div>
        <Table><thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{['Tanggal', 'Nama siswa', 'Pembayaran', 'Metode', 'Referensi', 'Nominal', 'Bukti', 'Status', 'Aksi'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{filteredPayments.map((item) => <tr key={item.id}><td className="px-4 py-3 whitespace-nowrap">{dateLabel(item.date)}</td><td className="px-4 py-3 font-semibold text-ink">{item.student}<p className="text-[11px] font-normal text-muted">{item.className}</p></td><td className="px-4 py-3">{item.item}</td><td className="px-4 py-3">{item.method}</td><td className="px-4 py-3 text-xs text-muted">{item.reference}</td><td className="px-4 py-3 font-semibold tabular-nums">{money(item.amount)}</td><td className="px-4 py-3 text-xs text-muted">{item.proofName || '—'}</td><td className="px-4 py-3"><Status value={item.status}/></td><td className="px-4 py-3"><div className="flex gap-1"><button type="button" onClick={() => setDetail(item)} className="icon-button" title="Detail"><Eye size={16}/></button>{item.status === 'Menunggu Verifikasi' && <><button type="button" onClick={() => decidePayment(item, true)} className="icon-button text-emerald-700" title="Setujui"><Check size={16}/></button><button type="button" onClick={() => decidePayment(item, false)} className="icon-button text-rose-700" title="Tolak"><XCircle size={16}/></button></>}</div></td></tr>)}</tbody></Table>{!filteredPayments.length && <Empty/>}
      </div>
    </div>;
  }

  function renderReceipts() {
    return <div className="space-y-4">
      {moduleHeader('Kuitansi Pembayaran', null, null)}
      <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row">{searchBar('Cari nomor kuitansi, siswa, atau NIS...')}<button type="button" onClick={() => exportCsv('kuitansi-preview.csv', filteredReceipts)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor</button></div>
        <Table><thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{['No. Kuitansi', 'Tanggal', 'Nama siswa', 'Pembayaran', 'Nominal', 'Metode', 'No. Transaksi', 'Aksi'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{filteredReceipts.map((item) => <tr key={item.id}><td className="px-4 py-3 text-xs font-semibold text-muted">{item.id}</td><td className="px-4 py-3 whitespace-nowrap">{dateLabel(item.date)}</td><td className="px-4 py-3 font-semibold text-ink">{item.student}<p className="text-[11px] font-normal text-muted">{item.className} · {item.nis || '—'}</p></td><td className="px-4 py-3">{item.item}</td><td className="px-4 py-3 font-semibold tabular-nums">{money(item.amount)}</td><td className="px-4 py-3">{item.method}</td><td className="px-4 py-3 text-xs text-muted">{item.paymentId}</td><td className="px-4 py-3"><button type="button" onClick={() => printReceipt(item)} className="button-secondary min-h-8 gap-1 px-2.5 text-xs"><Printer size={14}/>Cetak</button></td></tr>)}</tbody></Table>{!filteredReceipts.length && <Empty/>}
      </div>
    </div>;
  }

  function renderReport() {
    const selectedReceipts = receipts.filter((item) => String(item.date || '').startsWith(reportMonth));
    const selectedPayments = payments.filter((item) => String(item.date || '').startsWith(reportMonth));
    const income = selectedReceipts.reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const selectedPending = selectedPayments.filter((item) => item.status === 'Menunggu Verifikasi');
    const breakdown = [...new Set(selectedReceipts.map((item) => item.item))].map((name) => ({
      item: name,
      transactions: selectedReceipts.filter((item) => item.item === name).length,
      amount: selectedReceipts.filter((item) => item.item === name).reduce((sum, item) => sum + Number(item.amount || 0), 0)
    }));
    return <div className="space-y-4">
      {moduleHeader('Laporan Keuangan', null, null)}
      <div className="flex flex-col gap-2 rounded-2xl border border-line bg-white p-4 sm:flex-row sm:items-center sm:justify-between"><label className="flex items-center gap-2 text-xs font-semibold text-muted"><CalendarDays size={16}/>Periode laporan</label><input type="month" value={reportMonth} onChange={(event) => setReportMonth(event.target.value)} className="field-control min-h-10 sm:w-52"/><button type="button" onClick={() => exportCsv('laporan-penerimaan-preview.csv', selectedReceipts)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor penerimaan</button></div>
      <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
        <h3 className="mb-3 text-sm font-bold text-ink">Ringkasan periode {reportMonth}</h3>
        <Table><tbody className="divide-y divide-line">
          <tr><td className="px-4 py-3 text-muted">Penerimaan terverifikasi</td><td className="px-4 py-3 text-right font-semibold tabular-nums">{money(income)}</td></tr>
          <tr><td className="px-4 py-3 text-muted">Transaksi menunggu verifikasi</td><td className="px-4 py-3 text-right font-semibold tabular-nums">{money(selectedPending.reduce((sum, item) => sum + Number(item.amount || 0), 0))} ({selectedPending.length} transaksi)</td></tr>
          <tr><td className="px-4 py-3 text-muted">Sisa seluruh tagihan</td><td className="px-4 py-3 text-right font-semibold tabular-nums">{money(unpaidAmount)}</td></tr>
          <tr><td className="px-4 py-3 text-muted">Sisa tagihan jatuh tempo</td><td className="px-4 py-3 text-right font-semibold tabular-nums">{money(overdueAmount)}</td></tr>
        </tbody></Table>
      </div>
      <div className="rounded-2xl border border-line bg-white p-4 shadow-sm"><h3 className="mb-3 text-sm font-bold text-ink">Penerimaan berdasarkan jenis pembayaran</h3><Table><thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{['Jenis pembayaran', 'Jumlah transaksi', 'Total diterima'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{breakdown.map((item) => <tr key={item.item}><td className="px-4 py-3 font-semibold text-ink">{item.item}</td><td className="px-4 py-3 tabular-nums">{item.transactions}</td><td className="px-4 py-3 text-right font-semibold tabular-nums">{money(item.amount)}</td></tr>)}</tbody></Table>{!breakdown.length && <Empty>Tidak ada penerimaan pada periode ini.</Empty>}</div>
      <div className="rounded-2xl border border-line bg-white p-4 shadow-sm"><h3 className="mb-3 text-sm font-bold text-ink">Rincian penerimaan terverifikasi</h3><Table><thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{['Tanggal', 'Nama siswa', 'Pembayaran', 'Metode', 'Nominal', 'No. Kuitansi'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{selectedReceipts.map((item) => <tr key={item.id}><td className="px-4 py-3">{dateLabel(item.date)}</td><td className="px-4 py-3 font-semibold text-ink">{item.student}</td><td className="px-4 py-3">{item.item}</td><td className="px-4 py-3">{item.method}</td><td className="px-4 py-3 font-semibold tabular-nums">{money(item.amount)}</td><td className="px-4 py-3 text-xs text-muted">{item.id}</td></tr>)}</tbody></Table>{!selectedReceipts.length && <Empty/>}</div>
    </div>;
  }

  function renderDetail() {
    if (!detail) return null;
    const close = () => setDetail(null);
    if (detail.receipt) return null;
    if (detail.bill) {
      const billPayments = payments.filter((item) => item.billId === detail.id);
      return <div className="modal-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}><section role="dialog" aria-modal="true" className="modal-panel modal-panel-enter"><header className="modal-header"><div><h2 className="text-lg font-bold text-ink">Detail tagihan</h2><p className="mt-1 text-xs text-muted">{detail.id}</p></div><button type="button" onClick={close} className="icon-button" aria-label="Tutup">×</button></header><div className="modal-content space-y-3 text-sm"><p><span className="text-muted">Siswa: </span><strong>{detail.student} · {detail.nis}</strong></p><p><span className="text-muted">Kelas: </span><strong>{detail.className}</strong></p><p><span className="text-muted">Jenis tagihan: </span><strong>{detail.item}</strong></p><p><span className="text-muted">Periode: </span><strong>{detail.period}</strong></p><p><span className="text-muted">Jatuh tempo: </span><strong>{dateLabel(detail.dueDate)}</strong></p><p><span className="text-muted">Nominal: </span><strong>{money(detail.amount)}</strong></p><p><span className="text-muted">Sudah dibayar: </span><strong>{money(detail.paidAmount)}</strong></p><p><span className="text-muted">Sisa tagihan: </span><strong>{money(remainingAmount(detail))}</strong></p><Status value={billStatus(detail, payments)}/><div className="border-t border-line pt-3"><h3 className="mb-2 text-xs font-semibold text-ink">Riwayat transaksi</h3>{billPayments.length ? billPayments.map((item) => <div key={item.id} className="flex items-center justify-between gap-3 border-b border-line py-2 text-xs"><span>{dateLabel(item.date)} · {item.method}<span className="block text-muted">{item.id}</span></span><span className="text-right"><strong>{money(item.amount)}</strong><span className="block"><Status value={item.status}/></span></span></div>) : <p className="text-xs text-muted">Belum ada transaksi.</p>}</div></div><footer className="flex justify-end gap-2 border-t border-line px-5 py-4"><button type="button" onClick={close} className="button-secondary min-h-10">Tutup</button>{remainingAmount(detail) > 0 && <button type="button" onClick={() => { close(); createPayment(detail); }} className="button-primary min-h-10">Catat Pembayaran</button>}</footer></section></div>;
    }
    return <div className="modal-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}><section role="dialog" aria-modal="true" className="modal-panel modal-panel-enter"><header className="modal-header"><div><h2 className="text-lg font-bold text-ink">Detail pembayaran</h2><p className="mt-1 text-xs text-muted">{detail.id}</p></div><button type="button" onClick={close} className="icon-button" aria-label="Tutup">×</button></header><div className="modal-content space-y-3 text-sm"><p><span className="text-muted">Siswa: </span><strong>{detail.student}</strong></p><p><span className="text-muted">Kelas: </span><strong>{detail.className}</strong></p><p><span className="text-muted">Tagihan: </span><strong>{detail.item}</strong></p><p><span className="text-muted">Tanggal: </span><strong>{dateLabel(detail.date)}</strong></p><p><span className="text-muted">Metode: </span><strong>{detail.method}</strong></p><p><span className="text-muted">Referensi: </span><strong>{detail.reference}</strong></p><p><span className="text-muted">Nominal: </span><strong>{money(detail.amount)}</strong></p><p><span className="text-muted">Bukti: </span><strong>{detail.proofName || 'Tidak ada lampiran'}</strong></p>{detail.decisionNote&&<p><span className="text-muted">Catatan keputusan: </span>{detail.decisionNote}</p>}<Status value={detail.status}/><div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">Data dan bukti transaksi pada halaman ini hanya simulasi. File bukti asli tidak diunggah ke penyimpanan server.</div></div><footer className="flex justify-end gap-2 border-t border-line px-5 py-4"><button type="button" onClick={close} className="button-secondary min-h-10">Tutup</button>{detail.status === 'Menunggu Verifikasi' && <><button type="button" onClick={() => decidePayment(detail, false)} className="button-secondary min-h-10">Tolak</button><button type="button" onClick={() => decidePayment(detail, true)} className="button-primary min-h-10 gap-2"><Check size={15}/>Setujui</button></>}</footer></section></div>;
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><h1 className="text-2xl font-bold tracking-tight text-ink">{selected?.title || 'Ringkasan Keuangan'}</h1>{selected && <button type="button" onClick={() => openModule('')} className="button-secondary min-h-10 self-start">Kembali ke ringkasan</button>}</header>
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900"><strong>Mode preview.</strong> Data keuangan bersifat simulasi dan disimpan pada browser/perangkat ini, belum terhubung ke database, rekening, sistem pembayaran, atau Google Sheets sekolah. Data siswa yang dapat dipilih juga masih data contoh.</div>
      {notice && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 size={16}/>{notice}</div>}
      {!selected ? renderDashboard() : <section>
        {activeModule === 'tarif' && renderTariffs()}
        {activeModule === 'tagihan' && renderBills()}
        {activeModule === 'tunggakan' && renderOverdue()}
        {activeModule === 'verifikasi' && renderVerifications()}
        {activeModule === 'kuitansi' && renderReceipts()}
        {activeModule === 'laporan' && renderReport()}
        {activeModule === 'komponen-honor' && renderHonorComponents()}
        {activeModule === 'verifikasi-kehadiran' && renderAttendanceVerification()}
        {activeModule === 'penggajian' && renderPayroll()}
        {activeModule === 'pokja' && renderPokja()}
        {activeModule === 'slip-gaji' && renderPayslips()}
        {activeModule === 'tanda-terima' && renderAcknowledgements()}
        {activeModule === 'laporan-penggajian' && renderPayrollReport()}
      </section>}
      {modal && <Modal key={modal.kind + (modal.record?.id || '')} title={modal.title} description="Data simulasi untuk preview. Lampiran yang dipilih hanya menyimpan nama berkas." fields={modal.fields} record={modal.record} onClose={() => setModal(null)} onSubmit={saveModal} submitLabel="Simpan"/>}
      {payrollComposerOpen && <div className="modal-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setPayrollComposerOpen(false); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="payroll-composer-title" className="modal-panel modal-panel-enter max-h-[92vh] w-full max-w-4xl overflow-y-auto">
          <header className="modal-header"><div><h2 id="payroll-composer-title" className="text-lg font-bold text-ink">Hitung Gaji Bulanan</h2><p className="mt-1 text-xs text-muted">Tarif diambil dari pengaturan. JP dan presensi dibaca dari modul terkait.</p></div><button type="button" onClick={() => setPayrollComposerOpen(false)} className="icon-button" aria-label="Tutup">×</button></header>
          <div className="modal-content space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="relative block"><span className="form-label">Nama pegawai *</span><input required autoComplete="off" role="combobox" aria-autocomplete="list" aria-expanded={employeeDropdownOpen} aria-controls="payroll-employee-options" value={employeeSearch} onFocus={() => setEmployeeDropdownOpen(true)} onBlur={() => window.setTimeout(() => setEmployeeDropdownOpen(false), 120)} onChange={(event) => updateEmployeeSearch(event.target.value)} className="field-control min-h-10" placeholder="Cari nama pegawai..."/>{employeeDropdownOpen && <div id="payroll-employee-options" role="listbox" className="absolute inset-x-0 top-full z-30 mt-1 max-h-60 overflow-y-auto rounded-xl border border-line bg-white p-1 shadow-xl">{matchingGtkEmployees.length ? matchingGtkEmployees.map((employee) => <button key={employee.id || employee.fullName} type="button" role="option" aria-selected={payrollForm.employeeId === employee.id} onMouseDown={(event) => event.preventDefault()} onClick={() => selectPayrollEmployee(employee)} className="flex w-full flex-col gap-0.5 rounded-lg px-3 py-2.5 text-left transition hover:bg-brand-50"><span className="text-sm font-semibold text-ink">{employee.fullName}</span><span className="text-[11px] text-muted">{employee.nuptk ? 'NUPTK ' + employee.nuptk : employee.nip ? 'NIP ' + employee.nip : 'Nomor identitas belum diisi'} · {employee.role || 'Jabatan belum diisi'}</span></button>) : <p className="px-3 py-4 text-xs text-muted">{activeGtkEmployees.length ? 'Pegawai tidak ditemukan.' : 'Belum ada Data GTK aktif. Lengkapi data pegawai di menu Staf TU → Data GTK.'}</p>}</div>}</label>
              <label className="block"><span className="form-label">{payrollForm.identityType || 'NUPTK / NIP / NIK'}</span><input readOnly value={payrollForm.identity} className="field-control min-h-10 bg-slate-50 text-slate-600" placeholder="Terisi otomatis setelah memilih pegawai"/></label>
              <label className="block"><span className="form-label">Jabatan / Tugas</span><input readOnly value={payrollForm.position} className="field-control min-h-10 bg-slate-50 text-slate-600" placeholder="Terisi otomatis dari Data GTK"/></label>
              <label className="block"><span className="form-label">Periode gaji *</span><input type="month" required value={payrollForm.period} onChange={(event) => setPayrollForm((current) => ({ ...current, period: event.target.value }))} className="field-control min-h-10"/></label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-line p-3"><label className="block"><span className="form-label">Jumlah JP mengajar</span><input type="number" min="0" value={payrollForm.jp} onChange={(event) => setPayrollForm((current) => ({ ...current, jp: event.target.value }))} className="field-control min-h-10"/></label><p className="mt-2 text-[11px] leading-5 text-muted">{getTeacherLoad(payrollForm.employeeName) ? 'Data diambil dari Pembagian Jam Mengajar Waka Kurikulum dan dapat disesuaikan bila ada koreksi.' : 'Belum ditemukan pada pembagian jam mengajar. Pegawai non-guru dapat dibiarkan 0 JP.'}</p></div>
              <div className="rounded-xl border border-line p-3"><p className="form-label">Honor kehadiran</p><p className="text-xl font-bold tabular-nums text-ink">{getEmployeeAttendanceSummary(payrollForm.employeeName, payrollForm.period).presentDays} hari</p><p className="mt-1 text-[11px] text-muted">{getEmployeeAttendanceSummary(payrollForm.employeeName, payrollForm.period).pendingDays} hari perlu verifikasi Bendahara · {getEmployeeAttendanceSummary(payrollForm.employeeName, payrollForm.period).rejectedDays} tidak layak</p><button type="button" onClick={() => { setPayrollComposerOpen(false); openModule('verifikasi-kehadiran'); }} className="mt-2 text-xs font-semibold text-brand-700">Buka verifikasi kehadiran</button></div>
            </div>
            <div className="rounded-xl border border-line p-3">
              <h3 className="text-sm font-bold text-ink">Honor tugas / jabatan bulanan</h3>
              <p className="mt-1 text-[11px] text-muted">Centang sesuai penugasan pegawai. Tarif otomatis mengikuti menu Pengaturan Tarif Honor.</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">{honorRates.filter((item) => item.kind === 'role').map((item) => <label key={item.id} className="flex min-h-10 items-center gap-2 rounded-lg border border-line px-3 py-2 text-xs"><input type="checkbox" checked={payrollForm.allowances.includes(item.id)} onChange={(event) => setPayrollForm((current) => ({ ...current, allowances: event.target.checked ? [...current.allowances, item.id] : current.allowances.filter((id) => id !== item.id) }))}/><span className="min-w-0 flex-1">{item.name}</span><strong className="tabular-nums">{money(item.rate)}</strong></label>)}</div>
            </div>
            <div className="rounded-xl border border-line p-3">
              <h3 className="text-sm font-bold text-ink">Potongan</h3>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs"><span className="rounded-lg bg-slate-50 px-3 py-2">Kerukunan otomatis: <strong>{money(honorRates.find((item) => item.id === 'kerukunan')?.rate || 0)}</strong></span><label className="flex min-h-10 items-center gap-2 rounded-lg border border-line px-3"><input type="checkbox" checked={payrollForm.arisan} onChange={(event) => setPayrollForm((current) => ({ ...current, arisan: event.target.checked }))}/>Ikut arisan ({money(honorRates.find((item) => item.id === 'arisan')?.rate || 0)})</label></div>
              <label className="mt-3 block sm:max-w-xs"><span className="form-label">Potongan jajan opsional (Rp)</span><input type="text" inputMode="numeric" value={formatThousands(payrollForm.jajan)} onChange={(event) => setPayrollForm((current) => ({ ...current, jajan: digitValue(event.target.value) }))} className="field-control min-h-10"/></label>
            </div>
            <label className="block"><span className="form-label">Catatan penggajian</span><textarea rows={2} value={payrollForm.notes} onChange={(event) => setPayrollForm((current) => ({ ...current, notes: event.target.value }))} className="field-control resize-y" placeholder="Catatan periode atau referensi penugasan"/></label>
            <div className="rounded-xl border border-line bg-slate-50 p-4">
              <h3 className="mb-2 text-sm font-bold text-ink">Perhitungan otomatis</h3>
              <div className="space-y-2">{payrollDraftLines.map((line, index) => <div key={line.componentId + '-' + index} className="flex items-start justify-between gap-3 text-xs"><span className="min-w-0">{line.name}<span className="block text-[10px] text-muted">{line.quantity} × {money(line.rate)}</span></span><strong className={'shrink-0 tabular-nums ' + (line.type === 'Potongan' ? 'text-rose-700' : 'text-ink')}>{line.type === 'Potongan' ? '− ' : ''}{money(line.amount)}</strong></div>)}</div>
              <div className="mt-3 grid gap-3 border-t border-line pt-3 sm:grid-cols-3"><div><p className="text-xs text-muted">Total pendapatan</p><p className="mt-1 font-bold tabular-nums text-emerald-700">{money(payrollEarningsPreview)}</p></div><div><p className="text-xs text-muted">Total potongan</p><p className="mt-1 font-bold tabular-nums text-rose-700">{money(payrollDeductionsPreview)}</p></div><div><p className="text-xs text-muted">Diterima bersih</p><p className="mt-1 text-lg font-bold tabular-nums text-ink">{money(payrollNetPreview)}</p></div></div>
            </div>
          </div>
          <footer className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-4"><button type="button" onClick={() => setPayrollComposerOpen(false)} className="button-secondary min-h-10">Batal</button><button type="button" onClick={savePayroll} className="button-primary min-h-10 gap-2"><Check size={15}/>Simpan gaji bulanan</button></footer>
        </section>
      </div>}
      {renderDetail()}
    </div>
  );
}
