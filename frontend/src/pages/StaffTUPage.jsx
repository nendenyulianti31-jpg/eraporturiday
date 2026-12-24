import { useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowLeftRight, Archive, BadgeCheck, BriefcaseBusiness, Building2, CalendarDays,
  Check, CheckCircle2, ChevronRight, ClipboardCheck, ClipboardList, Download,
  Eye, FileCheck2, FilePlus2, FileText, Filter, LayoutDashboard, Mail, Package,
  Pencil, Plus, Search, ShieldCheck, Users, X, XCircle
} from 'lucide-react';
import Modal from '../components/Modal.jsx';
import { DEFAULT_GTK_DIRECTORY, readGtkDirectoryPreview, writeGtkDirectoryPreview } from '../utils/gtkPreviewStore.js';
import { readTuTaskPreview, writeTuTaskPreview } from '../utils/tuTaskPreviewStore.js';
import { readAdminApprovalPreview, upsertAdminApprovalPreview, updateAdminApprovalPreview } from '../utils/adminApprovalPreviewStore.js';

const MUTATIONS_STORAGE_KEY = 'siakad.staff-tu.mutations.preview.v1';
const APPLICANTS_STORAGE_KEY = 'siakad.staff-tu.applicants.preview.v1';

function readStaffTuCollection(key, fallback) {
  if (typeof window === 'undefined') return fallback;
  try {
    const stored = JSON.parse(window.localStorage.getItem(key) || 'null');
    return Array.isArray(stored) ? stored : fallback;
  } catch {
    return fallback;
  }
}

function writeStaffTuCollection(key, rows) {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(key, JSON.stringify(rows));
    return true;
  } catch {
    return false;
  }
}

const MODULES = [
  { id: 'master', title: 'Data Master', subtitle: 'Data siswa dan guru', icon: Users, tone: 'blue' },
  { id: 'tugas', title: 'Tugas dari Kepala TU', subtitle: 'Daftar tugas, tenggat, dan pemeriksaan hasil pekerjaan', icon: ClipboardCheck, tone: 'amber' },
  { id: 'ppdb', title: 'SPMB', subtitle: 'Input data calon siswa dan verifikasi berkas', icon: FileCheck2, tone: 'rose' },
  { id: 'dokumen', title: 'Dokumen Siswa', subtitle: 'Kelola kelengkapan dokumen siswa aktif', icon: FileText, tone: 'blue' },
  { id: 'arsip-dokumen', title: 'Arsip Dokumen Siswa', subtitle: 'Arsip berkas siswa pindah dan lulus', icon: Archive, tone: 'amber' },
  { id: 'gtk', title: 'Data GTK', subtitle: 'Biodata, pendidikan, dan SK guru / tendik', icon: Users, tone: 'blue' },
  { id: 'presensi', title: 'Rekap Presensi', subtitle: 'Impor mesin, izin, sakit, dan rekap bulanan', icon: CalendarDays, tone: 'violet' },
  { id: 'buku', title: 'Rekap Buku Pelajaran', subtitle: 'Rekap koleksi, distribusi, dan ketersediaan buku pelajaran', icon: BookOpen, tone: 'amber' }
];

const INITIAL_TEACHERS = DEFAULT_GTK_DIRECTORY;

const INITIAL_MUTATIONS = [
  { id: 'MTS-026', date: '2026-12-18', student: 'Bagas Saputra', nis: '2502022', className: 'XI-RPL.1', type: 'Pindah Keluar', destination: 'SMK Negeri 1 Bandung', reason: 'Mengikuti orang tua', status: 'Menunggu Verifikasi' },
  { id: 'MTS-025', date: '2026-12-15', student: 'Nadia Putri', nis: '2502040', className: 'XI-TKR.1', type: 'Pindah Masuk', destination: 'SMP/MTs asal: MTs Al-Hikmah', reason: 'Pindah domisili', status: 'Selesai' },
  { id: 'MTS-024', date: '2026-12-10', student: 'Rizky Maulana', nis: '2403008', className: 'XII-TPM.1', type: 'Keluar / Lulus', destination: 'Lulus', reason: 'Menyelesaikan pendidikan', status: 'Selesai' }
];

const INITIAL_LETTERS = [
  { id: 'SM-014', direction: 'Masuk', number: '421/118/SMK-TH/XII/2026', date: '2026-12-18', category: 'Undangan', sender: 'Cabang Dinas Pendidikan', subject: 'Undangan rapat koordinasi', status: 'Diterima' },
  { id: 'SK-032', direction: 'Keluar', number: '421.5/032/SMK-TH/XII/2026', date: '2026-12-19', category: 'Keterangan', sender: 'Orang Tua / Wali', subject: 'Surat keterangan aktif sekolah', status: 'Terkirim' },
  { id: 'SK-031', direction: 'Keluar', number: '421.5/031/SMK-TH/XII/2026', date: '2026-12-17', category: 'Tugas', sender: 'Dinas Pendidikan', subject: 'Surat tugas kegiatan guru', status: 'Draft' }
];

const INITIAL_ASSETS = [
  { id: 'INV-001', code: 'RPL-KOM-001', name: 'Komputer PC', category: 'Komputer', workshop: 'Lab RPL', receivedAt: '2026-07-10', source: 'Pengadaan sekolah', condition: 'Baik', quantity: 24, unit: 'Unit', checkedAt: '2026-12-02' },
  { id: 'INV-002', code: 'TKR-TOO-014', name: 'Dongkrak buaya', category: 'Alat praktik', workshop: 'Bengkel TKR', receivedAt: '2026-08-05', source: 'Bantuan sarpras', condition: 'Perlu Perbaikan', quantity: 3, unit: 'Unit', checkedAt: '2026-11-28' },
  { id: 'INV-003', code: 'TPM-MSN-008', name: 'Mesin bubut', category: 'Mesin', workshop: 'Bengkel TPM', receivedAt: '2025-07-14', source: 'Hibah mitra industri', condition: 'Baik', quantity: 2, unit: 'Unit', checkedAt: '2026-12-03' },
  { id: 'INV-004', code: 'TKR-TOO-021', name: 'Kunci momen', category: 'Alat praktik', workshop: 'Bengkel TKR', receivedAt: '2026-09-03', source: 'Pengadaan sekolah', condition: 'Rusak', quantity: 1, unit: 'Unit', checkedAt: '2026-11-28' },
  { id: 'INV-005', code: 'UM-PRT-002', name: 'Printer laser', category: 'Perangkat kantor', workshop: 'Ruang TU', receivedAt: '2026-06-19', source: 'Pengadaan sekolah', condition: 'Baik', quantity: 2, unit: 'Unit', checkedAt: '2026-12-01' }
];

const INITIAL_APPLICANTS = [
  { id: 'SPMB-0261', date: '2026-12-20', fullName: 'Gilang Ramadhan', nisn: '0101234501', origin: 'SMP Negeri 2 Cimahi', major: 'RPL', phone: '081223450001', address: 'Cimahi', docs: { kk: true, akta: true, ijazah: false, photo: true }, status: 'Perlu Dilengkapi' },
  { id: 'SPMB-0260', date: '2026-12-19', fullName: 'Mutiara Putri', nisn: '0101234502', origin: 'MTs Al-Hikmah', major: 'TKR', phone: '081223450002', address: 'Bandung Barat', docs: { kk: true, akta: true, ijazah: true, photo: true }, status: 'Terverifikasi' },
  { id: 'SPMB-0259', date: '2026-12-18', fullName: 'Rafi Firmansyah', nisn: '0101234503', origin: 'SMP PGRI 1 Cimahi', major: 'TPM', phone: '081223450003', address: 'Cimahi', docs: { kk: true, akta: false, ijazah: false, photo: true }, status: 'Menunggu Verifikasi' },
  { id: 'SPMB-0258', date: '2026-12-17', fullName: 'Salma Nabila', nisn: '0101234504', origin: 'SMP Negeri 5 Bandung', major: 'RPL', phone: '081223450004', address: 'Bandung', docs: { kk: true, akta: true, ijazah: true, photo: true }, status: 'Diterima' }
];

function mapStaffTuStudent(record, classes = []) {
  const classInfo = classes.find((item) => String(item.classId) === String(record.classId));
  const isActive = record.isActive === true || String(record.isActive).toUpperCase() === 'TRUE';
  return {
    ...record,
    id: record.studentId,
    className: classInfo?.className || record.className || 'Belum ditempatkan',
    major: classInfo?.majorCode || classInfo?.majorName || record.major || '—',
    status: isActive ? 'Aktif' : 'Nonaktif'
  };
}

const STATUS_TONES = {
  'Aktif': 'bg-emerald-50 text-emerald-700',
  'Selesai': 'bg-emerald-50 text-emerald-700',
  'Terverifikasi': 'bg-emerald-50 text-emerald-700',
  'Diterima': 'bg-emerald-50 text-emerald-700',
  'Terkirim': 'bg-blue-50 text-blue-700',
  'Menunggu Verifikasi': 'bg-amber-50 text-amber-700',
  'Perlu Dilengkapi': 'bg-amber-50 text-amber-700',
  'Draft': 'bg-slate-100 text-slate-600',
  'Pindah': 'bg-slate-100 text-slate-600',
  'Perlu Perbaikan': 'bg-amber-50 text-amber-700',
  'Rusak': 'bg-rose-50 text-rose-700',
  'Ditolak': 'bg-rose-50 text-rose-700',
  'Disetujui': 'bg-emerald-50 text-emerald-700',
  'Menunggu Persetujuan': 'bg-amber-50 text-amber-700',
  'Menunggu Persetujuan Kepala TU': 'bg-amber-50 text-amber-700',
  'Siap Diajukan': 'bg-blue-50 text-blue-700'
};

const MASTER_FIELDS = {
  siswa: [
    { name: 'nis', label: 'NIS', required: true },
    { name: 'nisn', label: 'NISN' },
    { name: 'fullName', label: 'Nama lengkap', required: true },
    { name: 'classId', label: 'Kelas', type: 'select', required: true },
    { name: 'gender', label: 'Jenis kelamin', type: 'select', required: true, options: [{ value: 'L', label: 'Laki-laki' }, { value: 'P', label: 'Perempuan' }] },
    { name: 'status', label: 'Status', type: 'select', defaultValue: 'Aktif', options: [{ value: 'Aktif', label: 'Aktif' }, { value: 'Nonaktif', label: 'Nonaktif' }] }
  ],
  guru: [
    { name: 'nik', label: 'NIK' },
    { name: 'nip', label: 'NIP' },
    { name: 'nuptk', label: 'NUPTK' },
    { name: 'fullName', label: 'Nama lengkap', required: true },
    { name: 'role', label: 'Jabatan / tugas', required: true },
    { name: 'birthPlace', label: 'Tempat lahir' },
    { name: 'birthDate', label: 'Tanggal lahir', type: 'date' },
    { name: 'education', label: 'Pendidikan terakhir' },
    { name: 'appointmentDate', label: 'Tanggal mulai bertugas', type: 'date' },
    { name: 'phone', label: 'Nomor HP' },
    { name: 'appointmentFile', label: 'SK pengangkatan', type: 'file', accept: '.pdf,.jpg,.jpeg,.png' },
    { name: 'educationFile', label: 'Ijazah terakhir', type: 'file', accept: '.pdf,.jpg,.jpeg,.png' },
    { name: 'status', label: 'Status', type: 'select', options: [{ value: 'Aktif', label: 'Aktif' }, { value: 'Nonaktif', label: 'Nonaktif' }] }
  ]
};

const MUTATION_FIELDS = [
  { name: 'date', label: 'Tanggal pengajuan', type: 'date', required: true },
  { name: 'student', label: 'Nama siswa', required: true },
  { name: 'nis', label: 'NIS' },
  { name: 'className', label: 'Kelas asal' },
  { name: 'type', label: 'Jenis mutasi', type: 'select', required: true, options: [{ value: 'Pindah Masuk', label: 'Pindah Masuk' }, { value: 'Pindah Keluar', label: 'Pindah Keluar' }, { value: 'Keluar / Lulus', label: 'Keluar / Lulus' }] },
  { name: 'destination', label: 'Sekolah tujuan / asal', required: true },
  { name: 'reason', label: 'Alasan mutasi', type: 'textarea' }
];

const LETTER_FIELDS = [
  { name: 'number', label: 'Nomor surat', required: true },
  { name: 'date', label: 'Tanggal surat', type: 'date', required: true },
  { name: 'category', label: 'Jenis surat', type: 'select', required: true, options: [{ value: 'Undangan', label: 'Undangan' }, { value: 'Keterangan', label: 'Keterangan' }, { value: 'Tugas', label: 'Tugas' }, { value: 'Pemberitahuan', label: 'Pemberitahuan' }, { value: 'Permohonan', label: 'Permohonan' }, { value: 'Lainnya', label: 'Lainnya' }] },
  { name: 'sender', label: 'Tujuan / pengirim', required: true },
  { name: 'subject', label: 'Perihal', required: true },
  { name: 'status', label: 'Status', type: 'select', options: [{ value: 'Draft', label: 'Draft' }, { value: 'Diterima', label: 'Diterima' }, { value: 'Terkirim', label: 'Terkirim' }] }
];

const ASSET_FIELDS = [
  { name: 'code', label: 'Kode inventaris', required: true },
  { name: 'name', label: 'Nama barang', required: true },
  { name: 'category', label: 'Kategori', type: 'select', required: true, options: [{ value: 'Komputer', label: 'Komputer' }, { value: 'Alat praktik', label: 'Alat praktik' }, { value: 'Mesin', label: 'Mesin' }, { value: 'Perangkat kantor', label: 'Perangkat kantor' }, { value: 'Perlengkapan', label: 'Perlengkapan' }] },
  { name: 'workshop', label: 'Lokasi bengkel / lab / ruang', required: true },
  { name: 'receivedAt', label: 'Tanggal barang masuk', type: 'date', required: true },
  { name: 'source', label: 'Asal / sumber barang', required: true },
  { name: 'condition', label: 'Kondisi', type: 'select', options: [{ value: 'Baik', label: 'Baik' }, { value: 'Perlu Perbaikan', label: 'Perlu Perbaikan' }, { value: 'Rusak', label: 'Rusak' }] },
  { name: 'quantity', label: 'Jumlah', type: 'number', min: 0, required: true },
  { name: 'unit', label: 'Satuan', defaultValue: 'Unit' },
  { name: 'checkedAt', label: 'Tanggal pemeriksaan', type: 'date' }
];

const APPLICANT_FIELDS = [
  { name: 'date', label: 'Tanggal daftar', type: 'date', required: true },
  { name: 'fullName', label: 'Nama lengkap calon siswa', required: true },
  { name: 'nisn', label: 'NISN', required: true },
  { name: 'gender', label: 'Jenis kelamin', type: 'select', required: true, options: [{ value: 'L', label: 'Laki-laki' }, { value: 'P', label: 'Perempuan' }] },
  { name: 'birthPlace', label: 'Tempat lahir' },
  { name: 'birthDate', label: 'Tanggal lahir', type: 'date' },
  { name: 'religion', label: 'Agama' },
  { name: 'origin', label: 'Asal sekolah', required: true },
  { name: 'major', label: 'Pilihan jurusan', type: 'select', required: true, options: [{ value: 'RPL', label: 'RPL' }, { value: 'TKR', label: 'TKR' }, { value: 'TPM', label: 'TPM' }] },
  { name: 'fatherName', label: 'Nama ayah' },
  { name: 'motherName', label: 'Nama ibu' },
  { name: 'phone', label: 'Nomor HP orang tua', required: true },
  { name: 'address', label: 'Alamat lengkap', type: 'textarea' },
  { name: 'kk', label: 'Kartu Keluarga diterima', type: 'checkbox', defaultValue: false },
  { name: 'kkFile', label: 'Unggah scan Kartu Keluarga', type: 'file', accept: '.pdf,.jpg,.jpeg,.png' },
  { name: 'akta', label: 'Akta Kelahiran diterima', type: 'checkbox', defaultValue: false },
  { name: 'aktaFile', label: 'Unggah scan Akta Kelahiran', type: 'file', accept: '.pdf,.jpg,.jpeg,.png' },
  { name: 'ijazah', label: 'Ijazah / SKL diterima', type: 'checkbox', defaultValue: false },
  { name: 'ijazahFile', label: 'Unggah scan Ijazah SMP / SKL', type: 'file', accept: '.pdf,.jpg,.jpeg,.png' },
  { name: 'photo', label: 'Pas foto diterima', type: 'checkbox', defaultValue: false }
];

const ROOM_BOOKING_FIELDS = [
  { name: 'date', label: 'Tanggal peminjaman', type: 'date', required: true },
  { name: 'room', label: 'Ruangan', required: true, options: [{ value: 'Aula', label: 'Aula' }, { value: 'Lab RPL', label: 'Lab RPL' }, { value: 'Lab TKR', label: 'Lab TKR' }, { value: 'Lab TPM', label: 'Lab TPM' }, { value: 'Ruang Rapat', label: 'Ruang Rapat' }] },
  { name: 'requester', label: 'Peminjam / penanggung jawab', required: true },
  { name: 'activity', label: 'Kegiatan', required: true },
  { name: 'startTime', label: 'Jam mulai', type: 'time', required: true },
  { name: 'endTime', label: 'Jam selesai', type: 'time', required: true },
  { name: 'status', label: 'Status', type: 'select', options: [{ value: 'Menunggu Persetujuan', label: 'Menunggu Persetujuan' }, { value: 'Disetujui', label: 'Disetujui' }, { value: 'Ditolak', label: 'Ditolak' }] }
];

const ATTENDANCE_FIELDS = [
  { name: 'date', label: 'Tanggal', type: 'date', required: true },
  { name: 'name', label: 'Nama', required: true },
  { name: 'group', label: 'Kategori', type: 'select', required: true, options: [{ value: 'Siswa', label: 'Siswa' }, { value: 'Guru', label: 'Guru' }, { value: 'Staf', label: 'Staf' }] },
  { name: 'className', label: 'Kelas / Unit' },
  { name: 'status', label: 'Keterangan', type: 'select', required: true, options: [{ value: 'Sakit', label: 'Sakit' }, { value: 'Izin', label: 'Izin' }, { value: 'Dinas Luar', label: 'Dinas Luar' }, { value: 'Hadir', label: 'Hadir' }] },
  { name: 'time', label: 'Jam / waktu' },
  { name: 'reason', label: 'Catatan' }
];

const INITIAL_ROOM_BOOKINGS = [
  { id: 'RU-001', date: '2026-12-23', room: 'Aula', requester: 'Waka Kesiswaan', activity: 'Rapat pembinaan siswa', startTime: '13:00', endTime: '15:00', status: 'Disetujui' },
  { id: 'RU-002', date: '2026-12-24', room: 'Lab RPL', requester: 'Asep Hidayat', activity: 'Uji praktik', startTime: '08:00', endTime: '11:00', status: 'Menunggu Persetujuan' }
];

const INITIAL_ATTENDANCE = [
  { id: 'PRS-001', date: '2026-12-23', name: 'Dra. Ratna Sari', group: 'Guru', className: 'Guru', status: 'Dinas Luar', time: '08:00', source: 'Input TU' },
  { id: 'PRS-002', date: '2026-12-23', name: 'Aditya Pratama', group: 'Siswa', className: 'X-RPL.1', status: 'Sakit', time: '—', source: 'Input TU' },
  { id: 'PRS-003', date: '2026-12-22', name: 'Asep Hidayat', group: 'Guru', className: 'Guru', status: 'Hadir', time: '07:05', source: 'Fingerprint' }
];

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value + 'T00:00:00');
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}

function StatusPill({ value }) {
  return <span className={'inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ' + (STATUS_TONES[value] || 'bg-slate-100 text-slate-600')}>{value || '—'}</span>;
}

function StatCard({ label, value, helper, icon: Icon, tone = 'blue' }) {
  const tones = {
    blue: 'bg-blue-50 text-blue-700',
    violet: 'bg-violet-50 text-violet-700',
    amber: 'bg-amber-50 text-amber-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    rose: 'bg-rose-50 text-rose-700'
  };
  return (
    <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-muted">{label}</p>
        <span className={'rounded-xl p-2 ' + tones[tone]}><Icon size={17}/></span>
      </div>
      <p className="mt-3 text-2xl font-bold tracking-tight text-ink tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-muted">{helper}</p>
    </div>
  );
}

function EmptyRows({ title = 'Data tidak ditemukan' }) {
  return <div className="px-5 py-12 text-center text-sm text-muted">{title}</div>;
}

function TableWrap({ children }) {
  return <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm">{children}</table></div>;
}

function FieldInput({ label, value, onChange, type = 'text', options, placeholder }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-xs font-semibold text-slate-600">{label}</span>
      {options ? (
        <select value={value} onChange={(event) => onChange(event.target.value)} className="field-control min-h-10">
          {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      ) : (
        <input type={type} value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} className="field-control min-h-10"/>
      )}
    </label>
  );
}

function DetailModal({ title, subtitle, children, onClose, footer }) {
  return (
    <div className="modal-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" className="modal-panel modal-panel-enter">
        <header className="modal-header">
          <div className="min-w-0"><h2 className="text-lg font-bold text-ink">{title}</h2>{subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}</div>
          <button type="button" onClick={onClose} className="icon-button" aria-label="Tutup"><X size={18}/></button>
        </header>
        <div className="modal-content space-y-4">{children}</div>
        {footer && <footer className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-4">{footer}</footer>}
      </section>
    </div>
  );
}

export default function StaffTUPage() {
  const { user, token } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeModule = searchParams.get('module') || '';
  const selected = useMemo(() => MODULES.find((item) => item.id === activeModule), [activeModule]);
  const [students, setStudents] = useState([]);
  const [studentClasses, setStudentClasses] = useState([]);
  const [studentDataStatus, setStudentDataStatus] = useState('loading');
  const [studentDataError, setStudentDataError] = useState('');
  const [teachers, setTeachers] = useState([]);
  const [gtkStatus, setGtkStatus] = useState('loading');
  const [gtkError, setGtkError] = useState('');
  const [tuTasks, setTuTasks] = useState(readTuTaskPreview);
  const [mutations, setMutations] = useState(() => readStaffTuCollection(MUTATIONS_STORAGE_KEY, INITIAL_MUTATIONS));
  const [letters, setLetters] = useState(INITIAL_LETTERS);
  const [assets, setAssets] = useState(INITIAL_ASSETS);
  const [applicants, setApplicants] = useState(() => readStaffTuCollection(APPLICANTS_STORAGE_KEY, INITIAL_APPLICANTS));
  const [roomBookings, setRoomBookings] = useState(INITIAL_ROOM_BOOKINGS);
  const [attendanceRecords, setAttendanceRecords] = useState(INITIAL_ATTENDANCE);
  const [attendanceMonth, setAttendanceMonth] = useState('2026-12');
  const [attendanceCategory, setAttendanceCategory] = useState('Semua');
  const [assetTab, setAssetTab] = useState('barang');
  const [bookType, setBookType] = useState('induk');
  const [masterTab, setMasterTab] = useState('siswa');
  const [letterTab, setLetterTab] = useState('Keluar');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua');
  const [modal, setModal] = useState(null);
  const [detail, setDetail] = useState(null);
  const [notice, setNotice] = useState('');
  const [assetCategory, setAssetCategory] = useState('Semua');
  const [applicantFilter, setApplicantFilter] = useState('Semua');
  const studentFormFields = useMemo(() => MASTER_FIELDS.siswa.map((field) => field.name === 'classId'
    ? {
        ...field,
        options: studentClasses.map((item) => ({
          value: item.classId,
          label: `${item.className} · ${item.majorCode || item.majorName || 'Tanpa jurusan'}${item.isActive ? '' : ' (Nonaktif)'}`
        }))
      }
    : field), [studentClasses]);

  useEffect(() => {
    let active = true;
    if (!token) {
      setStudentDataStatus('error');
      setStudentDataError('Sesi login tidak tersedia. Silakan login ulang.');
      return () => { active = false; };
    }
    setStudentDataStatus('loading');
    setStudentDataError('');
    api.staffTuStudents(token).then((result) => {
      if (!active) return;
      const classes = Array.isArray(result?.classes) ? result.classes : [];
      const records = Array.isArray(result?.records) ? result.records : [];
      setStudentClasses(classes);
      setStudents(records.map((record) => mapStaffTuStudent(record, classes)));
      setStudentDataStatus('ready');
    }).catch((error) => {
      if (!active) return;
      setStudents([]);
      setStudentClasses([]);
      setStudentDataError(error.message || 'Data siswa gagal dimuat dari Google Sheets.');
      setStudentDataStatus('error');
    });
    return () => { active = false; };
  }, [token]);

  useEffect(() => {
    let active = true;
    if (!token) { setGtkStatus('error'); setGtkError('Sesi login tidak tersedia.'); return () => { active = false; }; }
    setGtkStatus('loading'); setGtkError('');
    api.staffTuGtk(token).then((result) => {
      if (!active) return;
      setTeachers((result?.records || []).map((item) => ({ id:item.userId, userId:item.userId, username:item.username, fullName:item.fullName, gender:item.gender, role:(item.roles || []).join(', '), status:item.isActive ? 'Aktif' : 'Nonaktif' })));
      setGtkStatus('ready');
    }).catch((error) => { if (!active) return; setTeachers([]); setGtkError(error.message || 'Data GTK gagal dimuat dari Google Sheets.'); setGtkStatus('error'); });
    return () => { active = false; };
  }, [token]);

  useEffect(() => {
    const refreshTasks = () => setTuTasks(readTuTaskPreview());
    window.addEventListener('storage', refreshTasks);
    window.addEventListener('siakad:tu-tasks-updated', refreshTasks);
    return () => {
      window.removeEventListener('storage', refreshTasks);
      window.removeEventListener('siakad:tu-tasks-updated', refreshTasks);
    };
  }, []);

  useEffect(() => {
    if (!writeStaffTuCollection(MUTATIONS_STORAGE_KEY, mutations)) {
      showNotice('Data mutasi belum dapat disimpan pada penyimpanan browser.');
    }
  }, [mutations]);

  useEffect(() => {
    if (!writeStaffTuCollection(APPLICANTS_STORAGE_KEY, applicants)) {
      showNotice('Data SPMB/SPMB belum dapat disimpan pada penyimpanan browser.');
    }
  }, [applicants]);

  useEffect(() => {
    const refreshApprovals = () => {
      const approvals = readAdminApprovalPreview().filter((item) => item.source === 'staff-tu');
      const byId = new Map(approvals.map((item) => [item.id, item]));
      setMutations((items) => items.map((item) => {
        const approval = byId.get(item.id);
        return approval ? { ...item, status: approval.status, approvalNote: approval.decisionNote || '' } : item;
      }));
      setApplicants((items) => items.map((item) => {
        const approval = byId.get(item.id);
        return approval ? { ...item, status: approval.status, approvalNote: approval.decisionNote || '' } : item;
      }));
    };
    refreshApprovals();
    window.addEventListener('storage', refreshApprovals);
    window.addEventListener('siakad:approval-updated', refreshApprovals);
    return () => {
      window.removeEventListener('storage', refreshApprovals);
      window.removeEventListener('siakad:approval-updated', refreshApprovals);
    };
  }, []);

  const allCount = students.length + teachers.length;
  const waitingMutations = mutations.filter((item) => item.status === 'Menunggu Verifikasi').length;
  const unfinishedApplicants = applicants.filter((item) => !['Terverifikasi', 'Diterima'].includes(item.status)).length;
  const damagedAssets = assets.filter((item) => item.condition !== 'Baik').length;
  const draftLetters = letters.filter((item) => item.status === 'Draft').length;

  function openModule(id) {
    const next = new URLSearchParams(searchParams);
    if (id) next.set('module', id);
    else next.delete('module');
    setSearchParams(next);
    setQuery('');
    setStatusFilter('Semua');
    setDetail(null);
    setModal(null);
  }

  function showNotice(message) {
    setNotice(message);
    window.setTimeout(() => setNotice(''), 3200);
  }

  function openForm(config) {
    setModal(config);
  }

  async function saveForm(values) {
    const current = modal;
    if (!current) return;
    if (current.kind === 'student') {
      const payload = {
        nis: String(values.nis || '').trim(),
        nisn: String(values.nisn || '').trim(),
        fullName: String(values.fullName || '').trim(),
        gender: String(values.gender || '').toUpperCase(),
        classId: String(values.classId || ''),
        isActive: values.status === 'Aktif'
      };
      const result = current.mode === 'edit'
        ? await api.updateStaffTuStudent(current.record.studentId || current.record.id, payload, token)
        : await api.createStaffTuStudent(payload, token);
      const savedStudent = mapStaffTuStudent(result?.record || result, studentClasses);
      setStudents((items) => current.mode === 'edit'
        ? items.map((item) => String(item.id) === String(savedStudent.id) ? savedStudent : item)
        : [savedStudent, ...items]);
      setModal(null);
      showNotice(current.mode === 'edit' ? 'Data siswa berhasil diperbarui di Google Sheets.' : 'Data siswa berhasil ditambahkan ke Google Sheets.');
      return;
    }
    const id = current.record?.id || current.prefix + '-' + String(Date.now()).slice(-5);
    const record = { ...current.record, ...values, id };
    if (current.kind === 'teacher' || current.kind === 'gtk') setTeachers((items) => current.mode === 'edit' ? items.map((item) => item.id === id ? record : item) : [record, ...items]);
    if (current.kind === 'mutation') {
      const mutation = { ...record, status: 'Menunggu Persetujuan Kepala TU' };
      setMutations((items) => current.mode === 'edit' ? items.map((item) => item.id === id ? mutation : item) : [mutation, ...items]);
      const approval = {
        id, module: 'persetujuan', requestType: 'mutasi', source: 'staff-tu',
        title: mutation.type + ' · ' + mutation.student,
        owner: 'Staf TU', unit: 'Mutasi Siswa', date: mutation.date, due: mutation.date,
        priority: 'Normal', status: 'Menunggu Persetujuan Kepala TU',
        detail: mutation.reason || 'Pengajuan mutasi siswa dari Staf TU.',
        student: mutation.student, nis: mutation.nis, className: mutation.className,
        type: mutation.type, destination: mutation.destination, reason: mutation.reason || ''
      };
      if (!upsertAdminApprovalPreview(approval)) showNotice('Pengajuan mutasi gagal dikirim ke Kepala TU. Coba simpan kembali.');
    }
    if (current.kind === 'letter') setLetters((items) => current.mode === 'edit' ? items.map((item) => item.id === id ? record : item) : [record, ...items]);
    if (current.kind === 'asset') setAssets((items) => current.mode === 'edit' ? items.map((item) => item.id === id ? record : item) : [record, ...items]);
    if (current.kind === 'roomBooking') setRoomBookings((items) => current.mode === 'edit' ? items.map((item) => item.id === id ? record : item) : [record, ...items]);
    if (current.kind === 'attendance') setAttendanceRecords((items) => current.mode === 'edit' ? items.map((item) => item.id === id ? record : item) : [{ ...record, source: 'Input TU' }, ...items]);
    if (current.kind === 'applicant') {
      const docs = {
        kk: Boolean(values.kk || values.kkFile?.name),
        akta: Boolean(values.akta || values.aktaFile?.name),
        ijazah: Boolean(values.ijazah || values.ijazahFile?.name),
        photo: Boolean(values.photo)
      };
      const applicant = {
        ...record,
        docFiles: {
          kk: values.kkFile?.name ? { name: values.kkFile.name } : null,
          akta: values.aktaFile?.name ? { name: values.aktaFile.name } : null,
          ijazah: values.ijazahFile?.name ? { name: values.ijazahFile.name } : null
        },
        docs,
        status: Object.values(docs).every(Boolean) ? 'Siap Diajukan' : 'Perlu Dilengkapi'
      };
      delete applicant.kk; delete applicant.akta; delete applicant.ijazah; delete applicant.photo;
      delete applicant.kkFile; delete applicant.aktaFile; delete applicant.ijazahFile;
      setApplicants((items) => current.mode === 'edit' ? items.map((item) => item.id === id ? applicant : item) : [applicant, ...items]);
    }
    setModal(null);
    if (current.kind === 'mutation') {
      showNotice('Pengajuan mutasi dikirim ke menu Persetujuan Administrasi Kepala TU.');
    } else {
      showNotice(current.mode === 'edit' ? 'Perubahan tersimpan pada simulasi preview.' : 'Data ditambahkan ke simulasi preview.');
    }
  }
  function startCreate(kind) {
    const map = {
      siswa: { kind: 'student', prefix: 'S', title: 'Tambah data siswa', fields: studentFormFields },
      guru: { kind: 'teacher', prefix: 'G', title: 'Tambah data guru', fields: MASTER_FIELDS.guru },
      gtk: { kind: 'gtk', prefix: 'GTK', title: 'Entri Data GTK Baru', fields: MASTER_FIELDS.guru },
      mutation: { kind: 'mutation', prefix: 'MTS', title: 'Catat mutasi siswa', fields: MUTATION_FIELDS },
      letter: { kind: 'letter', prefix: 'SK', title: 'Buat / catat surat', fields: LETTER_FIELDS },
      asset: { kind: 'asset', prefix: 'INV', title: 'Tambah inventaris', fields: ASSET_FIELDS },
      applicant: { kind: 'applicant', prefix: 'SPMB', title: 'Entri Siswa Baru SPMB', fields: APPLICANT_FIELDS },
      roomBooking: { kind: 'roomBooking', prefix: 'RU', title: 'Jadwalkan Peminjaman Ruangan', fields: ROOM_BOOKING_FIELDS },
      attendance: { kind: 'attendance', prefix: 'PRS', title: 'Input Keterangan Presensi', fields: ATTENDANCE_FIELDS }
    };
    const config = map[kind];
    openForm({ ...config, mode: 'create', record: {} });
  }

  function editRecord(kind, record) {
    const map = {
      siswa: { kind: 'student', title: 'Edit data siswa', fields: studentFormFields, prefix: 'S' },
      guru: { kind: 'teacher', title: 'Edit data guru', fields: MASTER_FIELDS.guru, prefix: 'G' },
      gtk: { kind: 'gtk', title: 'Edit data GTK', fields: MASTER_FIELDS.guru, prefix: 'GTK' },
      mutation: { kind: 'mutation', title: 'Edit data mutasi', fields: MUTATION_FIELDS, prefix: 'MTS' },
      letter: { kind: 'letter', title: 'Edit surat', fields: LETTER_FIELDS, prefix: 'SK' },
      asset: { kind: 'asset', title: 'Edit inventaris', fields: ASSET_FIELDS, prefix: 'INV' },
      roomBooking: { kind: 'roomBooking', title: 'Edit peminjaman ruangan', fields: ROOM_BOOKING_FIELDS, prefix: 'RU' },
      attendance: { kind: 'attendance', title: 'Edit rekap presensi', fields: ATTENDANCE_FIELDS, prefix: 'PRS' },
      applicant: { kind: 'applicant', title: 'Edit data pendaftar', fields: APPLICANT_FIELDS, prefix: 'SPMB', record: { ...record, kk: record.docs?.kk, akta: record.docs?.akta, ijazah: record.docs?.ijazah, photo: record.docs?.photo, kkFile: record.docFiles?.kk, aktaFile: record.docFiles?.akta, ijazahFile: record.docFiles?.ijazah } }
    };
    const config = map[kind];
    openForm({ ...config, mode: 'edit', record: config.record || record });
  }

  const visibleStudents = useMemo(() => students.filter((item) => [item.fullName, item.nis, item.nisn, item.className, item.major].join(' ').toLowerCase().includes(query.toLowerCase()) && (statusFilter === 'Semua' || item.status === statusFilter)), [students, query, statusFilter]);
  const visibleTeachers = useMemo(() => teachers.filter((item) => [item.fullName, item.nip, item.role].join(' ').toLowerCase().includes(query.toLowerCase()) && (statusFilter === 'Semua' || item.status === statusFilter)), [teachers, query, statusFilter]);
  const visibleMutations = useMemo(() => mutations.filter((item) => [item.id, item.student, item.nis, item.type].join(' ').toLowerCase().includes(query.toLowerCase()) && (statusFilter === 'Semua' || item.status === statusFilter)), [mutations, query, statusFilter]);
  const visibleLetters = useMemo(() => letters.filter((item) => item.direction === letterTab && [item.number, item.sender, item.subject].join(' ').toLowerCase().includes(query.toLowerCase()) && (statusFilter === 'Semua' || item.status === statusFilter)), [letters, letterTab, query, statusFilter]);
  const visibleAssets = useMemo(() => assets.filter((item) => [item.code, item.name, item.workshop, item.category].join(' ').toLowerCase().includes(query.toLowerCase()) && (assetCategory === 'Semua' || item.category === assetCategory) && (statusFilter === 'Semua' || item.condition === statusFilter)), [assets, query, assetCategory, statusFilter]);
  const visibleApplicants = useMemo(() => applicants.filter((item) => [item.id, item.fullName, item.nisn, item.origin, item.major].join(' ').toLowerCase().includes(query.toLowerCase()) && (applicantFilter === 'Semua' || item.status === applicantFilter)), [applicants, query, applicantFilter]);

  function handleAttendanceImport(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const lines = String(reader.result || '').split(/\r?\n/).filter(Boolean);
      if (lines.length < 2) { showNotice('File CSV tidak berisi baris data.'); return; }
      const delimiter = lines[0].includes(';') ? ';' : ',';
      const split = (line) => {
        const values = []; let value = ''; let quoted = false;
        for (let i = 0; i < line.length; i += 1) {
          const char = line[i];
          if (char === '"' && line[i + 1] === '"') { value += '"'; i += 1; }
          else if (char === '"') quoted = !quoted;
          else if (char === delimiter && !quoted) { values.push(value.trim()); value = ''; }
          else value += char;
        }
        values.push(value.trim()); return values;
      };
      const headers = split(lines[0]).map((header) => header.toLowerCase().replace(/[^a-z0-9]/g, ''));
      const indexOf = (...names) => headers.findIndex((header) => names.includes(header));
      const idx = {
        date: indexOf('tanggal', 'date'), name: indexOf('nama', 'name', 'pegawai', 'siswa'),
        group: indexOf('kategori', 'jenis', 'group', 'role'), className: indexOf('kelas', 'class', 'unit'),
        status: indexOf('status', 'kehadiran', 'keterangan'), time: indexOf('jammasuk', 'checkin', 'time', 'waktu')
      };
      const imported = lines.slice(1).map((line, i) => {
        const cols = split(line);
        const get = (key) => idx[key] >= 0 ? cols[idx[key]] || '' : '';
        return {
          id: 'IMP-' + Date.now() + '-' + i, date: get('date'), name: get('name'),
          group: get('group') || 'Guru', className: get('className'), status: get('status') || 'Hadir',
          time: get('time'), source: 'Impor mesin'
        };
      }).filter((row) => row.date && row.name);
      if (!imported.length) { showNotice('Kolom tanggal dan nama tidak ditemukan. Periksa format CSV mesin.'); return; }
      setAttendanceRecords((items) => [...imported, ...items]);
      showNotice(imported.length + ' baris presensi diimpor ke simulasi preview.');
    };
    reader.onerror = () => showNotice('File CSV gagal dibaca.');
    reader.readAsText(file);
    event.target.value = '';
  }

  function submitApplicantForApproval(record) {
    const requiredDocs = ['kk', 'akta', 'ijazah', 'photo'];
    const complete = requiredDocs.every((key) => Boolean(record.docs?.[key]));
    if (!complete) {
      showNotice('Lengkapi checklist KK, Akta, Ijazah/SKL, dan pas foto terlebih dahulu.');
      return;
    }
    const approval = {
      id: record.id, module: 'persetujuan', requestType: 'ppdb', source: 'staff-tu',
      title: 'Verifikasi SPMB · ' + record.fullName,
      owner: 'Staf TU', unit: 'SPMB / SPMB', date: record.date, due: record.date,
      priority: 'Normal', status: 'Menunggu Persetujuan Kepala TU',
      detail: 'Pemeriksaan administrasi pendaftar SPMB/SPMB. Seluruh dokumen wajib telah dicentang oleh Staf TU.',
      fullName: record.fullName, nisn: record.nisn, origin: record.origin, major: record.major,
      phone: record.phone, address: record.address, docs: record.docs,
      documentNames: record.docFiles || {}
    };
    if (!upsertAdminApprovalPreview(approval)) {
      showNotice('Pengajuan SPMB/SPMB gagal dikirim ke Kepala TU. Coba kembali.');
      return;
    }
    const updated = { ...record, status: 'Menunggu Persetujuan Kepala TU', approvalNote: '' };
    setApplicants((items) => items.map((item) => item.id === record.id ? updated : item));
    setDetail({ kind: 'applicant', record: updated });
    showNotice('Berkas SPMB/SPMB dikirim ke Persetujuan Administrasi Kepala TU.');
  }

  function updateMutationStatus(record, status) {
    setMutations((items) => items.map((item) => item.id === record.id ? { ...item, status } : item));
    setDetail(null);
    showNotice('Status mutasi diperbarui pada simulasi preview.');
  }

  function generateNextStudentNis(dateValue) {
    const year = String(dateValue || new Date().toISOString().slice(0, 10)).slice(2, 4);
    const used = new Set([...students.map((item) => String(item.nis || '')), ...applicants.map((item) => String(item.generatedNis || ''))]);
    const serials = [...used].filter((nis) => nis.startsWith(year) && /^\d+$/.test(nis.slice(2))).map((nis) => Number(nis.slice(2)));
    let serial = Math.max(0, ...serials) + 1;
    let candidate = year + String(serial).padStart(5, '0');
    while (used.has(candidate)) {
      serial += 1;
      candidate = year + String(serial).padStart(5, '0');
    }
    return candidate;
  }

  function updateApplicantStatus(record, status) {
    const generatedNis = status === 'Diterima'
      ? (record.generatedNis || generateNextStudentNis(record.date))
      : record.generatedNis;
    const updated = { ...record, status, generatedNis };
    setApplicants((items) => items.map((item) => item.id === record.id ? updated : item));
    updateAdminApprovalPreview(record.id, { status, decisionNote: status === 'Ditolak' ? 'Pendaftaran tidak diterima oleh Staf TU.' : '' });
    setDetail(null);
    showNotice(status === 'Diterima' ? 'Pendaftar diterima. NIS ' + generatedNis + ' dibuat pada simulasi preview.' : 'Status pendaftar diperbarui pada simulasi preview.');
  }

  function toggleDocument(record, key) {
    let updatedRecord = record;
    setApplicants((items) => items.map((item) => {
      if (item.id !== record.id) return item;
      const docs = { ...item.docs, [key]: !item.docs?.[key] };
      const complete = Object.values(docs).every(Boolean);
      const status = ['Diterima', 'Ditolak', 'Disetujui', 'Menunggu Persetujuan Kepala TU'].includes(item.status)
        ? item.status
        : complete ? 'Siap Diajukan' : 'Perlu Dilengkapi';
      updatedRecord = { ...item, docs, status };
      return updatedRecord;
    }));
    setDetail((current) => current?.id === record.id ? { ...current, ...updatedRecord } : current);
  }

  function exportRows(filename, rows) {
    if (!rows.length) { showNotice('Tidak ada data untuk diekspor.'); return; }
    const keys = Object.keys(rows[0]);
    const quote = (value) => '"' + String(value ?? '').replace(/"/g, '""') + '"';
    const csv = [keys.join(','), ...rows.map((row) => keys.map((key) => quote(typeof row[key] === 'object' ? JSON.stringify(row[key]) : row[key])).join(','))].join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' }));
    const anchor = document.createElement('a');
    anchor.href = url; anchor.download = filename; anchor.click(); URL.revokeObjectURL(url);
    showNotice('File CSV berhasil dibuat.');
  }

  function moduleHeader(title, description, actionLabel, onAction, Icon = FilePlus2) {
    return (
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-ink">{title}</h2>
          <p className="mt-1 text-xs leading-5 text-muted">{description}</p>
        </div>
        <button type="button" onClick={onAction} className="button-primary min-h-10 shrink-0 gap-2">
          <Icon size={16}/>{actionLabel}
        </button>
      </div>
    );
  }

  function searchBar(placeholder = 'Cari data...') {
    return (
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <label className="relative min-w-0 flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={placeholder} className="field-control min-h-10 pl-9"/>
        </label>
      </div>
    );
  }

  function renderMaster() {
    const current = masterTab === 'siswa' ? visibleStudents : visibleTeachers;
    const total = masterTab === 'siswa' ? students.length : teachers.length;
    return (
      <div className="space-y-4">
        {moduleHeader('Data Master', 'Kelola data identitas siswa dan guru.', 'Tambah ' + (masterTab === 'siswa' ? 'Siswa' : 'Guru'), () => {
          if (masterTab === 'siswa' && (studentDataStatus !== 'ready' || !studentClasses.some((item) => item.isActive))) {
            showNotice('Data siswa atau daftar kelas aktif belum tersedia dari Google Sheets.');
            return;
          }
          startCreate(masterTab);
        }, Users)}
        {masterTab === 'siswa' && <div role="status" className={'rounded-xl border px-4 py-3 text-xs ' + (studentDataStatus === 'error' ? 'border-rose-200 bg-rose-50 text-rose-800' : 'border-blue-100 bg-blue-50 text-blue-800')}>
          {studentDataStatus === 'loading' ? 'Memuat data siswa dari Google Sheets…' : studentDataStatus === 'error' ? 'Data siswa gagal dimuat: ' + studentDataError + ' Tidak ada data contoh yang ditampilkan.' : 'Terhubung ke Google Sheets · ' + studentClasses.length + ' kelas tersedia untuk penempatan siswa.'}
        </div>}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-line bg-slate-50 p-1">
            {['siswa', 'guru'].map((tab) => <button key={tab} type="button" onClick={() => { setMasterTab(tab); setQuery(''); setStatusFilter('Semua'); }} className={'rounded-lg px-4 py-2 text-xs font-semibold ' + (masterTab === tab ? 'bg-white text-brand-700 shadow-sm' : 'text-muted')}>{tab === 'siswa' ? 'Data Siswa' : 'Data Guru'}</button>)}
          </div>
          <button type="button" onClick={() => exportRows(masterTab === 'siswa' ? 'data-siswa.csv' : 'data-guru-preview.csv', current)} className="button-secondary min-h-9 gap-2"><Download size={15}/>Ekspor CSV</button>
        </div>
        <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row">{searchBar(masterTab === 'siswa' ? 'Cari nama, NIS, NISN, atau kelas...' : 'Cari nama, NIP, atau tugas...')}<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="field-control min-h-10 sm:w-40"><option>Semua</option><option>Aktif</option><option>Nonaktif</option></select></div>
          <TableWrap>
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{(masterTab === 'siswa' ? ['NIS', 'Nama siswa', 'Kelas', 'Jurusan', 'Status'] : ['NIP / NUPTK', 'Nama guru', 'Jabatan / tugas', 'No. HP', 'Status']).map((label) => <th key={label} className="px-4 py-3">{label}</th>)}<th className="px-4 py-3 text-right">Aksi</th></tr></thead>
            <tbody className="divide-y divide-line">
              {current.map((item) => <tr key={item.id} className="hover:bg-slate-50/70">
                {masterTab === 'siswa' ? <><td className="px-4 py-3 text-xs font-medium tabular-nums text-slate-500">{item.nis}</td><td className="px-4 py-3 font-semibold text-ink">{item.fullName}<p className="mt-0.5 text-[11px] font-normal text-muted">NISN {item.nisn || '—'}</p></td><td className="px-4 py-3">{item.className}</td><td className="px-4 py-3">{item.major}</td><td className="px-4 py-3"><StatusPill value={item.status}/></td></> : <><td className="px-4 py-3 text-xs tabular-nums text-slate-500">{item.nip || '—'}</td><td className="px-4 py-3 font-semibold text-ink">{item.fullName}</td><td className="px-4 py-3">{item.role}</td><td className="px-4 py-3">{item.phone || '—'}</td><td className="px-4 py-3"><StatusPill value={item.status}/></td></>}
                <td className="px-4 py-3"><div className="flex justify-end gap-1"><button type="button" onClick={() => setDetail({ kind: masterTab, record: item })} className="icon-button" title="Lihat detail"><Eye size={16}/></button><button type="button" onClick={() => editRecord(masterTab, item)} className="icon-button" title="Edit"><Pencil size={16}/></button></div></td>
              </tr>)}
            </tbody>
          </TableWrap>
          {!current.length && <EmptyRows title={masterTab === 'siswa' && studentDataStatus === 'loading' ? 'Memuat data siswa…' : masterTab === 'siswa' && studentDataStatus === 'error' ? 'Data siswa tidak tersedia.' : undefined}/>}
          <p className="mt-3 text-xs text-muted">Menampilkan {current.length} dari {total} {masterTab === 'siswa' ? 'data Google Sheets' : 'data preview'}.</p>
        </div>
      </div>
    );
  }

  function renderGtk() {
    return (
      <div className="space-y-4">
        {moduleHeader('Data GTK', 'Data akun guru dan pegawai yang tersimpan pada Google Sheets.', '', null, Users)}
        {gtkStatus === 'loading' ? <div className="space-y-2">{[1,2,3,4].map((n) => <div key={n} className="h-12 animate-pulse rounded-lg bg-slate-100"/> )}</div> : gtkStatus === 'error' ? <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">{gtkError}</div> : null}
        <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row">
            {searchBar('Cari nama, NIK, NIP, NUPTK, atau jabatan...')}
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="field-control min-h-10 sm:w-40"><option>Semua</option><option>Aktif</option><option>Nonaktif</option></select>
            <button type="button" onClick={() => exportRows('data-gtk-preview.csv', teachers)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button>
          </div>
          <TableWrap>
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{['Username','Nama GTK','Role / Tugas','Jenis Kelamin','Status'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">{teachers.filter((item) => [item.username,item.fullName,item.role].join(' ').toLowerCase().includes(query.toLowerCase()) && (statusFilter === 'Semua' || item.status === statusFilter)).map((item) => <tr key={item.id} className="hover:bg-slate-50/70">
              <td className="px-4 py-3 text-xs">{item.username || '—'}</td><td className="px-4 py-3 font-semibold text-ink">{item.fullName}</td><td className="px-4 py-3">{item.role}</td><td className="px-4 py-3">{item.gender || '—'}</td><td className="px-4 py-3"><StatusPill value={item.status}/></td>
            </tr>)}</tbody>
          </TableWrap>
          {gtkStatus === 'ready' && !teachers.length && <EmptyRows title="Belum ada akun guru atau pegawai pada Google Sheets."/>}
        </div>
      </div>
    );
  }

  function renderAttendance() {
    const rows = attendanceRecords
      .filter((item) => String(item.date || '').startsWith(attendanceMonth))
      .filter((item) => attendanceCategory === 'Semua' || item.group === attendanceCategory)
      .filter((item) => [item.name,item.className,item.status,item.source].join(' ').toLowerCase().includes(query.toLowerCase()));
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div><h2 className="text-base font-bold text-ink">Rekap Presensi Harian dan Bulanan</h2></div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => startCreate('attendance')} className="button-primary min-h-10 gap-2"><Plus size={15}/>Input Keterangan</button>
            <label className="button-secondary min-h-10 cursor-pointer gap-2"><Download size={15}/>Impor CSV Mesin<input type="file" accept=".csv,text/csv" className="sr-only" onChange={handleAttendanceImport}/></label>
            <button type="button" onClick={() => window.print()} className="button-secondary min-h-10 gap-2"><FileText size={15}/>Cetak Bulanan</button>
            <button type="button" onClick={() => exportRows('rekap-presensi-' + attendanceMonth + '.csv', rows)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button>
          </div>
        </div>
        <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
          <div className="mb-3 grid gap-2 sm:grid-cols-[180px_180px_1fr]">
            <label className="block"><span className="form-label">Bulan rekap</span><input type="month" value={attendanceMonth} onChange={(event) => setAttendanceMonth(event.target.value)} className="field-control min-h-10"/></label>
            <label className="block"><span className="form-label">Kategori</span><select value={attendanceCategory} onChange={(event) => setAttendanceCategory(event.target.value)} className="field-control min-h-10"><option>Semua</option><option>Siswa</option><option>Guru</option><option>Staf</option></select></label>
            {searchBar('Cari nama, kelas, status, atau sumber...')}
          </div>
          <TableWrap><thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{['Tanggal','Nama','Kategori','Kelas / Unit','Keterangan','Jam','Sumber'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">{rows.map((item) => <tr key={item.id} className="hover:bg-slate-50/70"><td className="px-4 py-3 whitespace-nowrap">{formatDate(item.date)}</td><td className="px-4 py-3 font-semibold text-ink">{item.name}</td><td className="px-4 py-3">{item.group}</td><td className="px-4 py-3">{item.className || '—'}</td><td className="px-4 py-3"><StatusPill value={item.status}/></td><td className="px-4 py-3">{item.time || '—'}</td><td className="px-4 py-3 text-xs text-muted">{item.source || 'Input TU'}</td></tr>)}</tbody>
          </TableWrap>
          {!rows.length && <EmptyRows title="Tidak ada presensi pada periode ini"/>}
          <p className="mt-3 text-xs text-muted">Format impor: tanggal, nama, kategori, kelas/unit, status, jam masuk. Preview menerima CSV; format mesin harus disesuaikan saat integrasi.</p>
        </div>
      </div>
    );
  }

  function renderRoomBookings() {
    const rows = roomBookings.filter((item) => [item.id,item.room,item.requester,item.activity].join(' ').toLowerCase().includes(query.toLowerCase()) && (statusFilter === 'Semua' || item.status === statusFilter));
    return (
      <div className="space-y-4">
        {moduleHeader('Peminjaman Ruangan', 'Catat pemakaian aula, ruang rapat, dan laboratorium agar jadwal tidak bertabrakan.', 'Jadwalkan Ruangan', () => startCreate('roomBooking'), Building2)}
        <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row">{searchBar('Cari ruangan, peminjam, kegiatan...')}<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="field-control min-h-10 sm:w-52"><option>Semua</option><option>Menunggu Persetujuan</option><option>Disetujui</option><option>Ditolak</option></select><button type="button" onClick={() => exportRows('peminjaman-ruangan-preview.csv', rows)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button></div>
          <TableWrap><thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{['Tanggal','Ruangan','Peminjam','Kegiatan','Waktu','Status','Aksi'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{rows.map((item) => <tr key={item.id}><td className="px-4 py-3 whitespace-nowrap">{formatDate(item.date)}</td><td className="px-4 py-3 font-semibold">{item.room}</td><td className="px-4 py-3">{item.requester}</td><td className="px-4 py-3">{item.activity}</td><td className="px-4 py-3 whitespace-nowrap">{item.startTime}–{item.endTime}</td><td className="px-4 py-3"><StatusPill value={item.status}/></td><td className="px-4 py-3 text-right"><button type="button" onClick={() => editRecord('roomBooking', item)} className="icon-button" title="Edit jadwal"><Pencil size={16}/></button></td></tr>)}</tbody></TableWrap>
          {!rows.length && <EmptyRows/>}
        </div>
      </div>
    );
  }

  function renderBooks() {
    const books = {
      induk: { title:'Buku Induk Siswa', rows:students.map((item)=>({NIS:item.nis,NISN:item.nisn,Nama:item.fullName,Kelas:item.className,Jurusan:item.major,Status:item.status})) },
      mutasi: { title:'Buku Mutasi Siswa', rows:mutations.map((item)=>({Nomor:item.id,Tanggal:item.date,Nama:item.student,NIS:item.nis,Jenis:item.type,Tujuan:item.destination,Status:item.status})) },
      agenda: { title:'Buku Agenda Surat', rows:letters.map((item)=>({Nomor:item.number,Tanggal:item.date,Arah:item.direction,Jenis:item.category,Perihal:item.subject,Status:item.status})) },
      inventaris: { title:'Buku Inventaris Sarpras', rows:assets.map((item)=>({Kode:item.code,Nama:item.name,Kategori:item.category,Lokasi:item.workshop,Jumlah:item.quantity,Kondisi:item.condition})) }
    };
    const selectedBook=books[bookType];
    const rows=selectedBook.rows.filter((item)=>Object.values(item).join(' ').toLowerCase().includes(query.toLowerCase()));
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div><h2 className="text-base font-bold text-ink">Rekap Buku Administrasi</h2></div>
          <div className="flex flex-wrap gap-2"><button type="button" onClick={()=>exportRows('rekap-'+bookType+'-preview.csv',rows)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button><button type="button" onClick={()=>window.print()} className="button-secondary min-h-10 gap-2"><FileText size={15}/>Cetak</button></div>
        </div>
        <section className="rounded-2xl border border-line bg-white p-4 shadow-sm">
          <div className="mb-3 grid gap-2 sm:grid-cols-[260px_1fr]"><label className="block"><span className="form-label">Jenis buku</span><select value={bookType} onChange={(event)=>{setBookType(event.target.value);setQuery('');}} className="field-control min-h-10"><option value="induk">Buku Induk Siswa</option><option value="mutasi">Buku Mutasi Siswa</option><option value="agenda">Buku Agenda Surat</option><option value="inventaris">Buku Inventaris Sarpras</option></select></label>{searchBar('Cari data dalam buku...')}</div>
          <TableWrap><thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{Object.keys(rows[0]||selectedBook.rows[0]||{}).map((key)=><th key={key} className="px-4 py-3">{key}</th>)}</tr></thead><tbody className="divide-y divide-line">{rows.map((item,index)=><tr key={index}>{Object.values(item).map((value,i)=><td key={i} className="px-4 py-3">{value||'—'}</td>)}</tr>)}</tbody></TableWrap>
          {!rows.length&&<EmptyRows/>}
        </section>
      </div>
    );
  }

  function updateTuTaskStatus(task, nextStatus) {
    const updated = tuTasks.map((item) => item.id === task.id
      ? { ...item, status: nextStatus, updatedAt: new Date().toISOString(), lastUpdatedBy: user?.fullName || user?.name || user?.username || 'Staf TU' }
      : item);
    setTuTasks(updated);
    if (!writeTuTaskPreview(updated)) {
      showNotice('Status tugas belum dapat disimpan. Periksa ruang penyimpanan browser.');
      return;
    }
    showNotice(nextStatus === 'Berjalan' ? 'Tugas dimulai.' : 'Pekerjaan dikirim untuk pemeriksaan Kepala TU.');
  }

  function renderTuTasks() {
    const person = String(user?.fullName || user?.name || user?.username || '').toLowerCase();
    const rows = tuTasks
      .filter((item) => item.assignee === 'Staf TU' || !item.assignee || String(item.assignee).toLowerCase() === person)
      .filter((item) => [item.id, item.title, item.unit, item.priority, item.status].join(' ').toLowerCase().includes(query.toLowerCase()));
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            {searchBar('Cari tugas, unit, atau status...')}
            <button type="button" onClick={() => exportRows('tugas-kepala-tu-preview.csv', rows)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button>
          </div>
          <TableWrap>
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{['ID Tugas','Pekerjaan','Unit','Tenggat','Prioritas','Status','Aksi'].map((label)=><th key={label} className="px-4 py-3">{label}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">{rows.map((item)=><tr key={item.id} className="hover:bg-slate-50/70">
              <td className="px-4 py-3 text-xs font-semibold text-muted">{item.id}</td>
              <td className="min-w-64 px-4 py-3 font-semibold text-ink">{item.title}<p className="mt-1 text-[11px] font-normal text-muted">{item.detail || 'Tidak ada instruksi tambahan.'}</p></td>
              <td className="px-4 py-3">{item.unit}</td>
              <td className="px-4 py-3 whitespace-nowrap">{formatDate(item.due)}</td>
              <td className="px-4 py-3">{item.priority}</td>
              <td className="px-4 py-3"><StatusPill value={item.status}/></td>
              <td className="px-4 py-3"><div className="flex flex-wrap gap-1">{item.status === 'Ditugaskan' && <button type="button" onClick={() => updateTuTaskStatus(item,'Berjalan')} className="button-primary min-h-8 px-2.5 text-xs">Mulai</button>}{['Berjalan','Revisi'].includes(item.status) && <button type="button" onClick={() => updateTuTaskStatus(item,'Menunggu Pemeriksaan')} className="button-primary min-h-8 px-2.5 text-xs">Kirim pemeriksaan</button>}{item.status === 'Menunggu Pemeriksaan' && <span className="self-center text-[11px] text-amber-700">Menunggu Kepala TU</span>}{item.status === 'Selesai' && <StatusPill value="Selesai"/>}{item.status === 'Dibatalkan' && <StatusPill value="Dibatalkan"/>}</div></td>
            </tr>)}</tbody>
          </TableWrap>
          {!rows.length && <EmptyRows/>}
        </div>
      </div>
    );
  }

  function renderMutations() {
    return (
      <div className="space-y-4">
        {moduleHeader('Mutasi Siswa', 'Catat perpindahan siswa dan tindak lanjuti berkas administrasinya.', 'Catat Mutasi', () => startCreate('mutation'), ArrowLeftRight)}
        <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row">{searchBar('Cari nama siswa atau nomor mutasi...')}<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="field-control min-h-10 sm:w-52"><option>Semua</option><option>Menunggu Persetujuan Kepala TU</option><option>Disetujui</option><option>Perlu Dilengkapi</option><option>Ditolak</option></select></div>
          <TableWrap><thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{['Nomor', 'Tanggal', 'Siswa', 'Jenis', 'Tujuan / asal', 'Status', 'Aksi'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{visibleMutations.map((item) => <tr key={item.id} className="hover:bg-slate-50/70"><td className="px-4 py-3 text-xs font-semibold text-slate-500">{item.id}</td><td className="px-4 py-3 whitespace-nowrap">{formatDate(item.date)}</td><td className="px-4 py-3 font-semibold text-ink">{item.student}<p className="text-[11px] font-normal text-muted">{item.nis} · {item.className}</p></td><td className="px-4 py-3">{item.type}</td><td className="px-4 py-3">{item.destination}</td><td className="px-4 py-3"><StatusPill value={item.status}/></td><td className="px-4 py-3 text-right"><button type="button" onClick={() => setDetail({ kind: 'mutation', record: item })} className="button-secondary min-h-8 gap-1 px-2.5 text-xs">Proses <ChevronRight size={13}/></button></td></tr>)}</tbody></TableWrap>
          {!visibleMutations.length && <EmptyRows/>}
        </div>
      </div>
    );
  }

  function renderLetters() {
    return (
      <div className="space-y-4">
        {moduleHeader('Surat Menyurat', 'Pencatatan surat masuk, surat keluar, dan status pengiriman.', 'Tambah Surat', () => { const today = '2026-12-21'; openForm({ kind: 'letter', prefix: letterTab === 'Masuk' ? 'SM' : 'SK', title: letterTab === 'Masuk' ? 'Catat surat masuk' : 'Buat surat keluar', mode: 'create', fields: LETTER_FIELDS, record: { direction: letterTab, date: today, number: letterTab === 'Masuk' ? '' : '421.5/033/SMK-TH/XII/2026', status: letterTab === 'Masuk' ? 'Diterima' : 'Draft' } }); }, Mail)}
        <div className="flex flex-wrap items-center justify-between gap-3"><div className="inline-flex rounded-xl border border-line bg-slate-50 p-1">{['Masuk', 'Keluar'].map((tab) => <button key={tab} type="button" onClick={() => { setLetterTab(tab); setQuery(''); setStatusFilter('Semua'); }} className={'rounded-lg px-4 py-2 text-xs font-semibold ' + (letterTab === tab ? 'bg-white text-brand-700 shadow-sm' : 'text-muted')}>Surat {tab}</button>)}</div><button type="button" onClick={() => exportRows('arsip-surat-' + letterTab.toLowerCase() + '.csv', visibleLetters)} className="button-secondary min-h-9 gap-2"><Download size={15}/>Ekspor CSV</button></div>
        <div className="rounded-2xl border border-line bg-white p-4 shadow-sm"><div className="mb-3 flex flex-col gap-2 sm:flex-row">{searchBar('Cari nomor surat, pengirim, atau perihal...')}<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="field-control min-h-10 sm:w-40"><option>Semua</option><option>Draft</option><option>Diterima</option><option>Terkirim</option></select></div><TableWrap><thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{['Nomor surat', 'Tanggal', 'Jenis', letterTab === 'Masuk' ? 'Pengirim' : 'Tujuan', 'Perihal', 'Status', 'Aksi'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{visibleLetters.map((item) => <tr key={item.id} className="hover:bg-slate-50/70"><td className="px-4 py-3 text-xs font-semibold text-ink">{item.number}</td><td className="px-4 py-3 whitespace-nowrap">{formatDate(item.date)}</td><td className="px-4 py-3">{item.category}</td><td className="px-4 py-3">{item.sender}</td><td className="px-4 py-3 font-medium text-ink">{item.subject}</td><td className="px-4 py-3"><StatusPill value={item.status}/></td><td className="px-4 py-3 text-right"><div className="flex justify-end gap-1"><button type="button" onClick={() => setDetail({ kind: 'letter', record: item })} className="icon-button" title="Lihat surat"><Eye size={16}/></button><button type="button" onClick={() => editRecord('letter', item)} className="icon-button" title="Edit surat"><Pencil size={16}/></button></div></td></tr>)}</tbody></TableWrap>{!visibleLetters.length && <EmptyRows/>}</div>
      </div>
    );
  }

  function renderAssets() {
    return (
      <div className="space-y-4">
        {moduleHeader('Inventaris Sarpras', 'Catat barang masuk, asal barang, lokasi, jumlah, dan kondisi alat praktik.', 'Tambah Barang', () => startCreate('asset'), BriefcaseBusiness)}
        <div className="rounded-2xl border border-line bg-white p-4 shadow-sm"><div className="mb-3 flex flex-col gap-2 sm:flex-row">{searchBar('Cari kode, nama barang, atau lokasi...')}<select value={assetCategory} onChange={(event) => setAssetCategory(event.target.value)} className="field-control min-h-10 sm:w-48"><option>Semua</option>{['Komputer', 'Alat praktik', 'Mesin', 'Perangkat kantor', 'Perlengkapan'].map((v) => <option key={v}>{v}</option>)}</select><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="field-control min-h-10 sm:w-48"><option>Semua</option><option>Baik</option><option>Perlu Perbaikan</option><option>Rusak</option></select></div><TableWrap><thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{['Kode', 'Nama barang', 'Kategori', 'Lokasi', 'Tanggal masuk', 'Sumber', 'Jumlah', 'Kondisi', 'Aksi'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{visibleAssets.map((item) => <tr key={item.id} className="hover:bg-slate-50/70"><td className="px-4 py-3 text-xs font-semibold text-slate-500">{item.code}</td><td className="px-4 py-3 font-semibold text-ink">{item.name}</td><td className="px-4 py-3">{item.category}</td><td className="px-4 py-3">{item.workshop}</td><td className="px-4 py-3 whitespace-nowrap">{formatDate(item.receivedAt)}</td><td className="px-4 py-3">{item.source || '—'}</td><td className="px-4 py-3 tabular-nums">{item.quantity} {item.unit}</td><td className="px-4 py-3"><StatusPill value={item.condition}/></td><td className="px-4 py-3 text-right"><div className="flex justify-end gap-1"><button type="button" onClick={() => setDetail({ kind: 'asset', record: item })} className="icon-button" title="Detail barang"><Eye size={16}/></button><button type="button" onClick={() => editRecord('asset', item)} className="icon-button" title="Edit barang"><Pencil size={16}/></button></div></td></tr>)}</tbody></TableWrap>{!visibleAssets.length && <EmptyRows/>}</div>
      </div>
    );
  }

  function renderApplicants() {
    return (
      <div className="space-y-4">
        {moduleHeader('Verifikasi SPMB/SPMB', 'Periksa kelengkapan dokumen dan hasil verifikasi pendaftar.', 'Tambah Pendaftar', () => startCreate('applicant'), FileCheck2)}
        <div className="rounded-2xl border border-line bg-white p-4 shadow-sm"><div className="mb-3 flex flex-col gap-2 sm:flex-row">{searchBar('Cari nama, nomor daftar, NISN, atau asal sekolah...')}<select value={applicantFilter} onChange={(event) => setApplicantFilter(event.target.value)} className="field-control min-h-10 sm:w-52"><option>Semua</option><option>Perlu Dilengkapi</option><option>Siap Diajukan</option><option>Menunggu Persetujuan Kepala TU</option><option>Disetujui</option><option>Diterima</option><option>Ditolak</option><option>Terverifikasi</option><option>Menunggu Verifikasi</option></select></div><TableWrap><thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{['Nomor daftar', 'Calon siswa', 'Asal sekolah', 'Jurusan', 'Dokumen', 'Status', 'Aksi'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{visibleApplicants.map((item) => <tr key={item.id} className="hover:bg-slate-50/70"><td className="px-4 py-3 text-xs font-semibold text-slate-500">{item.id}<p className="mt-0.5 font-normal">{formatDate(item.date)}</p></td><td className="px-4 py-3 font-semibold text-ink">{item.fullName}<p className="text-[11px] font-normal text-muted">NISN {item.nisn}</p></td><td className="px-4 py-3">{item.origin}</td><td className="px-4 py-3">{item.major}</td><td className="px-4 py-3 text-xs">{Object.values(item.docs).filter(Boolean).length}/4 berkas{item.generatedNis && <p className="mt-0.5 font-semibold text-emerald-700">NIS {item.generatedNis}</p>}</td><td className="px-4 py-3"><StatusPill value={item.status}/></td><td className="px-4 py-3 text-right"><button type="button" onClick={() => setDetail({ kind: 'applicant', record: item })} className="button-secondary min-h-8 gap-1 px-2.5 text-xs">Verifikasi <ChevronRight size={13}/></button></td></tr>)}</tbody></TableWrap>{!visibleApplicants.length && <EmptyRows/>}</div>
      </div>
    );
  }

  function renderStudentDocuments(archived = false) {
    const archivedStatuses = ['Pindah', 'Lulus', 'Nonaktif'];
    const rows = students
      .filter((item) => archived ? archivedStatuses.includes(item.status) : !archivedStatuses.includes(item.status))
      .filter((item) => [item.nis, item.nisn, item.fullName, item.className, item.major].join(' ').toLowerCase().includes(query.toLowerCase()));
    const documentValue = (item, key) => item.docFiles?.[key]?.name || (item.documents?.[key] ? 'Terverifikasi' : 'Belum ada');
    const title = archived ? 'Arsip Dokumen Siswa' : 'Dokumen Siswa';
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-bold text-ink">{title}</h2>
          <button type="button" onClick={() => exportRows(archived ? 'arsip-dokumen-siswa-preview.csv' : 'dokumen-siswa-preview.csv', rows)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button>
        </div>
        <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
          <div className="mb-3">{searchBar('Cari nama siswa, NIS, kelas, atau jurusan...')}</div>
          <TableWrap>
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{['NIS','Nama Siswa','Kelas','KK','Akta','Ijazah / SKL','Pas Foto','Status'].map((label) => <th key={label} className="px-4 py-3">{label}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">
              {rows.map((item) => <tr key={item.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 text-xs tabular-nums text-muted">{item.nis || '—'}</td>
                <td className="px-4 py-3 font-semibold text-ink">{item.fullName}<span className="mt-0.5 block text-[10px] font-normal text-muted">NISN {item.nisn || '—'}</span></td>
                <td className="px-4 py-3">{item.className || 'Belum ditempatkan'}</td>
                <td className="px-4 py-3 text-xs">{documentValue(item, 'kk')}</td>
                <td className="px-4 py-3 text-xs">{documentValue(item, 'akta')}</td>
                <td className="px-4 py-3 text-xs">{documentValue(item, 'ijazah')}</td>
                <td className="px-4 py-3 text-xs">{item.documents?.photo ? 'Terverifikasi' : 'Belum ada'}</td>
                <td className="px-4 py-3"><StatusPill value={item.status}/></td>
              </tr>)}
            </tbody>
          </TableWrap>
          {!rows.length && <EmptyRows title={archived ? 'Belum ada arsip dokumen siswa.' : 'Belum ada dokumen siswa aktif.'}/>}
        </div>
      </div>
    );
  }

  function renderDetail() {
    if (!detail) return null;
    const record = detail.record;
    const close = () => setDetail(null);
    if (detail.kind === 'mutation') return <DetailModal title={record.student} subtitle={record.id + ' · ' + record.type} onClose={close} footer={<>{!['Menunggu Persetujuan Kepala TU','Disetujui','Ditolak'].includes(record.status)&&<button type="button" onClick={() => { setDetail(null); editRecord('mutation', record); }} className="button-secondary min-h-10 gap-2"><Pencil size={15}/>Edit pengajuan</button>}<button type="button" onClick={close} className="button-primary min-h-10">Tutup</button></>}><DetailLine label="Tanggal" value={formatDate(record.date)}/><DetailLine label="NIS / Kelas" value={record.nis + ' · ' + record.className}/><DetailLine label="Sekolah tujuan / asal" value={record.destination}/><DetailLine label="Alasan" value={record.reason}/><DetailLine label="Catatan Kepala TU" value={record.approvalNote}/><DetailLine label="Status" value={<StatusPill value={record.status}/>}/></DetailModal>;
    if (detail.kind === 'applicant') {
      const current = applicants.find((item) => item.id === record.id) || record;
      const docLabels = [{ key: 'kk', label: 'Kartu Keluarga' }, { key: 'akta', label: 'Akta Kelahiran' }, { key: 'ijazah', label: 'Ijazah / SKL' }, { key: 'photo', label: 'Pas foto' }];
      return <DetailModal title={current.fullName} subtitle={current.id + ' · Pendaftar ' + formatDate(current.date)} onClose={close} footer={<>{current.status === 'Disetujui' ? <><button type="button" onClick={() => updateApplicantStatus(current, 'Ditolak')} className="button-secondary min-h-10">Tidak diterima</button><button type="button" onClick={() => updateApplicantStatus(current, 'Diterima')} className="button-primary min-h-10 gap-2"><Check size={15}/>Tetapkan diterima</button></> : current.status === 'Menunggu Persetujuan Kepala TU' ? <span className="self-center text-xs font-semibold text-amber-700">Menunggu keputusan Kepala TU</span> : ['Diterima','Ditolak'].includes(current.status) ? <StatusPill value={current.status}/> : Object.values(current.docs || {}).every(Boolean) ? <button type="button" onClick={() => submitApplicantForApproval(current)} className="button-primary min-h-10 gap-2"><Check size={15}/>{current.status === 'Perlu Dilengkapi' ? 'Ajukan Ulang ke Kepala TU' : 'Ajukan ke Kepala TU'}</button> : <span className="self-center text-xs text-amber-700">Lengkapi semua dokumen sebelum mengajukan.</span>}<button type="button" onClick={close} className="button-secondary min-h-10">Tutup</button></>}><div className="grid gap-3 sm:grid-cols-2"><DetailLine label="NISN" value={current.nisn}/><DetailLine label="NIS hasil generate" value={current.generatedNis || 'Dibuat saat diterima'}/><DetailLine label="Tempat / tanggal lahir" value={(current.birthPlace || '—') + ' / ' + formatDate(current.birthDate)}/><DetailLine label="Nama orang tua" value={(current.fatherName || '—') + ' / ' + (current.motherName || '—')}/><DetailLine label="Berkas scan" value={['kk','akta','ijazah'].map((key)=>current.docFiles?.[key]?.name || 'Belum ada').join(' · ')}/><DetailLine label="Asal sekolah" value={current.origin}/><DetailLine label="Pilihan jurusan" value={current.major}/><DetailLine label="No. HP orang tua" value={current.phone}/></div><DetailLine label="Alamat" value={current.address}/><DetailLine label="Catatan Kepala TU" value={current.approvalNote}/><div className="rounded-xl border border-line p-3"><p className="mb-2 text-xs font-bold text-ink">Checklist dokumen</p><div className="space-y-2">{docLabels.map((doc) => <label key={doc.key} className="flex min-h-10 items-center gap-3 rounded-lg px-2 hover:bg-slate-50"><input type="checkbox" checked={Boolean(current.docs?.[doc.key])} onChange={() => toggleDocument(current, doc.key)} className="h-4 w-4 rounded border-line text-brand-600"/><span className="flex-1 text-sm text-ink">{doc.label}</span>{current.docs?.[doc.key] ? <StatusPill value="Terverifikasi"/> : <StatusPill value="Perlu Dilengkapi"/>}</label>)}</div></div><DetailLine label="Status" value={<StatusPill value={current.status}/>}/></DetailModal>;
    }
    if (detail.kind === 'letter') return <DetailModal title={record.subject} subtitle={record.number} onClose={close} footer={<button type="button" onClick={() => { setDetail(null); editRecord('letter', record); }} className="button-primary min-h-10 gap-2"><Pencil size={15}/>Edit surat</button>}><DetailLine label="Tanggal" value={formatDate(record.date)}/><DetailLine label="Jenis surat" value={record.category}/><DetailLine label={record.direction === 'Masuk' ? 'Pengirim' : 'Tujuan'} value={record.sender}/><DetailLine label="Status" value={<StatusPill value={record.status}/>}/></DetailModal>;
    if (detail.kind === 'asset') return <DetailModal title={record.name} subtitle={record.code} onClose={close} footer={<button type="button" onClick={() => { setDetail(null); editRecord('asset', record); }} className="button-primary min-h-10 gap-2"><Pencil size={15}/>Edit inventaris</button>}><DetailLine label="Kategori" value={record.category}/><DetailLine label="Lokasi" value={record.workshop}/><DetailLine label="Jumlah" value={record.quantity + ' ' + record.unit}/><DetailLine label="Kondisi" value={<StatusPill value={record.condition}/>}/><DetailLine label="Pemeriksaan terakhir" value={formatDate(record.checkedAt)}/></DetailModal>;
    const item = record;
    return <DetailModal title={item.fullName} subtitle={detail.kind === 'siswa' ? 'Data siswa · ' + item.id : 'Data guru · ' + item.id} onClose={close} footer={<button type="button" onClick={() => { setDetail(null); editRecord(detail.kind, item); }} className="button-primary min-h-10 gap-2"><Pencil size={15}/>Edit data</button>}>{detail.kind === 'siswa' ? <><DetailLine label="NIS / NISN" value={item.nis + ' / ' + item.nisn}/><DetailLine label="Kelas" value={item.className}/><DetailLine label="Jurusan" value={item.major}/><DetailLine label="Jenis kelamin" value={item.gender === 'L' ? 'Laki-laki' : 'Perempuan'}/></> : <><DetailLine label="NIP / NUPTK" value={item.nip || '—'}/><DetailLine label="Jabatan / tugas" value={item.role}/><DetailLine label="Nomor HP" value={item.phone || '—'}/></>}<DetailLine label="Status" value={<StatusPill value={item.status}/>}/></DetailModal>;
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div><h1 className="text-2xl font-bold tracking-tight text-ink">{selected?.title || 'Administrasi TU'}</h1></div>
        {selected && <button type="button" onClick={() => openModule('')} className="button-secondary min-h-10 self-start">Kembali ke ringkasan</button>}
      </header>

      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900">
        <strong>Status integrasi.</strong> Data Master Siswa sudah diarahkan ke Google Sheets melalui API GAS. Modul administrasi lainnya pada halaman ini masih berupa simulasi preview.
      </div>

      {notice && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 size={16}/>{notice}</div>}

      {!selected ? (
        <div className="space-y-5">
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Data siswa & guru" value={allCount} helper={students.length + ' siswa · ' + teachers.length + ' guru'} icon={Users}/>
            <StatCard label="Berkas SPMB belum lengkap" value={unfinishedApplicants} helper="Perlu pemeriksaan Staf TU" icon={FileCheck2} tone="amber"/>
            <StatCard label="Dokumen siswa aktif" value={students.filter((item) => item.status === 'Aktif').length} helper="Data induk dikelola Staf TU" icon={Archive} tone="violet"/>
            <StatCard label="Inventaris perlu tindakan" value={damagedAssets} helper="Perbaikan atau rusak" icon={Package} tone="rose"/>
          </section>
          <section>
            <div className="mb-3 flex items-center justify-between gap-2"><div><h2 className="text-base font-bold text-ink">Modul Tata Usaha</h2><p className="mt-1 text-xs text-muted">Pilih modul untuk melihat fungsi dan alur kerjanya.</p></div><span className="rounded-full bg-brand-50 px-3 py-1.5 text-[11px] font-semibold text-brand-700">{MODULES.length} modul</span></div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {MODULES.map((item) => { const Icon = item.icon; return <button key={item.id} type="button" onClick={() => openModule(item.id)} className="group flex min-h-36 items-start gap-3 rounded-2xl border border-line bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><Icon size={20}/></span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-ink">{item.title}</span><span className="mt-1 block text-xs leading-5 text-muted">{item.subtitle}</span><span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-700">Buka modul <ChevronRight size={14}/></span></span></button>; })}
            </div>
          </section>
          <section className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-line bg-white p-4 shadow-sm"><div className="mb-3 flex items-center gap-2"><ClipboardList size={18} className="text-brand-700"/><h2 className="text-sm font-bold text-ink">Perlu ditindaklanjuti</h2></div><div className="space-y-3">{unfinishedApplicants > 0 && <QuickTask title={unfinishedApplicants + ' pendaftar perlu pemeriksaan dokumen'} description="Lengkapi checklist dokumen SPMB/SPMB." onClick={() => openModule('ppdb')}/>} {damagedAssets > 0 && <QuickTask title={damagedAssets + ' inventaris perlu tindakan'} description="Tinjau kondisi sarana bengkel." onClick={() => openModule('inventaris')}/>}</div></div>
            <div className="rounded-2xl border border-line bg-white p-4 shadow-sm"><div className="mb-3 flex items-center gap-2"><LayoutDashboard size={18} className="text-brand-700"/><h2 className="text-sm font-bold text-ink">Fungsi yang tersedia di preview</h2></div><div className="grid gap-2 sm:grid-cols-2">{['Entri data induk siswa dan GTK', 'Pemeriksaan dokumen siswa', 'Pembuatan NIS siswa diterima', 'Tugas dari Kepala TU', 'Ekspor tabel ke CSV'].map((x) => <div key={x} className="flex items-center gap-2 text-xs text-slate-600"><CheckCircle2 size={15} className="shrink-0 text-emerald-600"/>{x}</div>)}</div></div>
          </section>
        </div>
      ) : (
        <section>
          {activeModule === 'tugas' && renderTuTasks()}
          {activeModule === 'master' && renderMaster()}
          {activeModule === 'gtk' && renderGtk()}
          {activeModule === 'presensi' && renderAttendance()}
          {activeModule === 'buku' && renderBooks()}
          {activeModule === 'ruangan' && renderRoomBookings()}
          {activeModule === 'dokumen' && renderStudentDocuments(false)}
          {activeModule === 'arsip-dokumen' && renderStudentDocuments(true)}
          {activeModule === 'inventaris' && renderAssets()}
          {activeModule === 'ppdb' && renderApplicants()}
        </section>
      )}

      {modal && <Modal key={modal.kind + ':' + modal.mode + ':' + (modal.record?.id || 'new')} title={modal.title} description={modal.kind === 'student' ? 'Data disimpan ke database sekolah melalui GAS.' : 'Modul ini masih dalam tahap simulasi preview.'} fields={modal.fields} record={modal.record} onClose={() => setModal(null)} onSubmit={saveForm} submitLabel={modal.kind === 'student' ? 'Simpan ke database' : 'Simpan simulasi'}/>}
      {renderDetail()}
    </div>
  );
}

function DetailLine({ label, value }) {
  return <div className="flex flex-col gap-1 border-b border-line pb-3 last:border-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between"><span className="text-xs font-medium text-muted">{label}</span><span className="text-sm font-semibold text-ink sm:max-w-[65%] sm:text-right">{value || '—'}</span></div>;
}

function QuickTask({ title, description, onClick }) {
  return <button type="button" onClick={onClick} className="flex w-full items-center gap-3 rounded-xl border border-line p-3 text-left transition hover:border-brand-200 hover:bg-brand-50/30"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700"><ClipboardCheck size={17}/></span><span className="min-w-0 flex-1"><span className="block text-xs font-semibold text-ink">{title}</span><span className="mt-0.5 block text-[11px] text-muted">{description}</span></span><ChevronRight size={16} className="shrink-0 text-slate-400"/></button>;
}
