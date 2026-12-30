import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowLeftRight, Archive, BadgeCheck, BookOpen, BriefcaseBusiness, Building2, CalendarDays,
  Check, CheckCircle2, ChevronRight, ClipboardCheck, ClipboardList, Download,
  Eye, FileCheck2, FilePlus2, FileText, Filter, LayoutDashboard, Mail, Package,
  Pencil, Plus, Search, ShieldCheck, Trash2, Users, X, XCircle
} from 'lucide-react';
import Modal from '../components/Modal.jsx';
import ApplicantFormModal from '../components/ApplicantFormModal.jsx';
import { useSheetCollection } from '../utils/useSheetCollection.js';

const MODULES = [
  { id: 'master', title: 'Data Master', subtitle: 'Data siswa dan guru', icon: Users, tone: 'blue' },
  { id: 'tugas', title: 'Tugas dari Kepala TU', subtitle: 'Daftar tugas, tenggat, dan pemeriksaan hasil pekerjaan', icon: ClipboardCheck, tone: 'amber' },
  { id: 'mutasi', title: 'Mutasi Siswa', subtitle: 'Pencatatan murid baru, pindah masuk, pindah keluar, dan keluar sekolah', icon: ArrowLeftRight, tone: 'amber' },
  { id: 'ppdb', title: 'SPMB', subtitle: 'Input data calon siswa dan verifikasi berkas', icon: FileCheck2, tone: 'rose' },
  { id: 'dokumen', title: 'Dokumen Siswa', subtitle: 'Kelola kelengkapan dokumen siswa aktif', icon: FileText, tone: 'blue' },
  { id: 'arsip-dokumen', title: 'Arsip Dokumen Siswa', subtitle: 'Berkas siswa nonaktif yang tetap tersimpan pada data induk', icon: Archive, tone: 'amber' },
  { id: 'gtk', title: 'Data GTK', subtitle: 'Biodata, pendidikan, dan SK guru / tendik', icon: Users, tone: 'blue' },
  { id: 'presensi', title: 'Rekap Presensi', subtitle: 'Impor mesin, izin, sakit, dan rekap bulanan', icon: CalendarDays, tone: 'violet' },
  { id: 'buku', title: 'Rekap Buku Pelajaran', subtitle: 'Rekap koleksi, distribusi, dan ketersediaan buku pelajaran', icon: BookOpen, tone: 'amber' }
];






function isBrowserFile(value) {
  return typeof File !== 'undefined' && value instanceof File;
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Berkas gagal dibaca dari perangkat.'));
    reader.readAsDataURL(file);
  });
}

async function uploadStaffTuDocument(file, token) {
  if (!isBrowserFile(file)) return null;
  if (!['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Format berkas harus PDF, JPG, PNG, atau WebP.');
  }
  if (file.size > 500 * 1024) throw new Error('Ukuran setiap berkas maksimal 500 KB.');
  return api.uploadStaffTuDocument(await readFileAsDataUrl(file), file.name, token);
}

async function cleanupReplacedStaffTuDocuments(fileIds, token) {
  const uniqueIds = [...new Set(fileIds.filter(Boolean))];
  if (!uniqueIds.length) return 0;
  const results = await Promise.allSettled(
    uniqueIds.map((fileId) => api.deleteStaffTuDocument(fileId, token))
  );
  return results.filter((result) =>
    result.status !== 'fulfilled' || result.value?.deleted !== true
  ).length;
}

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
  'Aktif': 'success',
  'Selesai': 'success',
  'Terverifikasi': 'success',
  'Diterima': 'success',
  'Disetujui': 'success',
  'Terkirim': 'info',
  'Siap Diajukan': 'info',
  'Pindah': 'neutral',
  'Menunggu Verifikasi': 'warning',
  'Perlu Dilengkapi': 'warning',
  'Perlu Perbaikan': 'warning',
  'Menunggu Persetujuan': 'warning',
  'Menunggu Persetujuan Kepala TU': 'warning',
  'Menunggu Pemeriksaan': 'warning',
  'Perlu Pemeriksaan': 'warning',
  'Revisi': 'warning',
  'Terlambat': 'warning',
  'Tinggi': 'warning',
  'Mendesak': 'danger',
  'Normal': 'neutral',
  'Berjalan': 'info',
  'Draft': 'neutral',
  'Dibatalkan': 'neutral',
  'Rusak': 'danger',
  'Ditolak': 'danger'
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
    { name: 'gender', label: 'Jenis kelamin', type: 'select', options: [{ value: 'L', label: 'Laki-laki' }, { value: 'P', label: 'Perempuan' }] },
    { name: 'role', label: 'Jabatan / tugas', required: true },
    { name: 'birthPlace', label: 'Tempat lahir' },
    { name: 'birthDate', label: 'Tanggal lahir', type: 'date' },
    { name: 'education', label: 'Pendidikan terakhir' },
    { name: 'appointmentDate', label: 'Tanggal mulai bertugas', type: 'date' },
    { name: 'appointmentFile', label: 'SK Pengangkatan', type: 'file', upload: true, accept: '.pdf,.jpg,.jpeg,.png,.webp' },
    { name: 'educationFile', label: 'Ijazah / Sertifikat Pendidikan', type: 'file', upload: true, accept: '.pdf,.jpg,.jpeg,.png,.webp' },
    { name: 'phone', label: 'Nomor HP' },
    { name: 'status', label: 'Status', type: 'select', options: [{ value: 'Aktif', label: 'Aktif' }, { value: 'Nonaktif', label: 'Nonaktif' }] }
  ]
};

function normalizeMutationType(value) {
  const raw = String(value || '').trim();
  const aliases = {
    'murid baru': 'Murid Baru',
    'pindah masuk': 'Pindah Masuk',
    'mutasi masuk': 'Pindah Masuk',
    'pindah keluar': 'Pindah Keluar',
    'mutasi keluar': 'Pindah Keluar',
    'keluar sekolah': 'Keluar Sekolah',
    'keluar / lulus': 'Keluar Sekolah',
    'keluar / do': 'Keluar Sekolah',
    'keluar / drop out': 'Keluar Sekolah'
  };
  return aliases[raw.toLocaleLowerCase('id-ID')] || raw;
}

const MUTATION_FIELDS = [
  { name: 'date', label: 'Tanggal', type: 'date', required: true },
  { name: 'type', label: 'Jenis pencatatan', type: 'select', required: true, options: [
    { value: 'Murid Baru', label: 'Murid Baru' },
    { value: 'Pindah Masuk', label: 'Pindah Masuk' },
    { value: 'Pindah Keluar', label: 'Pindah Keluar' },
    { value: 'Keluar Sekolah', label: 'Keluar Sekolah' }
  ] },
  { name: 'student', label: 'Nama siswa', required: true },
  { name: 'nis', label: 'NIS' },
  { name: 'className', label: 'Kelas' },
  { name: 'destination', label: 'Sekolah asal / tujuan' },
  { name: 'reason', label: 'Keterangan', type: 'textarea' }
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
  { name: 'kkFile', label: 'Unggah scan Kartu Keluarga', type: 'file', upload: true, accept: '.pdf,.jpg,.jpeg,.png,.webp' },
  { name: 'akta', label: 'Akta Kelahiran diterima', type: 'checkbox', defaultValue: false },
  { name: 'aktaFile', label: 'Unggah scan Akta Kelahiran', type: 'file', upload: true, accept: '.pdf,.jpg,.jpeg,.png,.webp' },
  { name: 'ijazah', label: 'Ijazah / SKL diterima', type: 'checkbox', defaultValue: false },
  { name: 'ijazahFile', label: 'Unggah scan Ijazah SMP / SKL', type: 'file', upload: true, accept: '.pdf,.jpg,.jpeg,.png,.webp' },
  { name: 'photoFile', label: 'Unggah pas foto calon siswa', type: 'file', upload: true, accept: '.jpg,.jpeg,.png,.webp' }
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

const BOOK_FIELDS = [
  { name: 'code', label: 'Kode buku', required: true },
  { name: 'title', label: 'Judul buku', required: true },
  { name: 'subject', label: 'Mata pelajaran', required: true },
  { name: 'author', label: 'Penulis' },
  { name: 'quantity', label: 'Jumlah eksemplar', type: 'number', min: 0, required: true },
  { name: 'condition', label: 'Kondisi', type: 'select', options: [{ value: 'Baik', label: 'Baik' }, { value: 'Perlu Perbaikan', label: 'Perlu Perbaikan' }, { value: 'Rusak', label: 'Rusak' }] },
  { name: 'location', label: 'Lokasi penyimpanan' },
  { name: 'academicYear', label: 'Tahun pengadaan' }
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



function currentMonthInput() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value + 'T00:00:00');
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}

function StatusPill({ value }) {
  const tone = STATUS_TONES[value] || 'neutral';
  return <span className={'rz-status-badge rz-status-badge--' + tone}>{value || '—'}</span>;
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
    <div className="rz-kpi-card rounded-xl border border-line bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <p className="rz-kpi-label text-xs font-medium text-muted">{label}</p>
        <span className={'rz-kpi-icon rounded-xl p-2 ' + tones[tone]}><Icon size={17}/></span>
      </div>
      <p className="rz-kpi-num mt-3 text-2xl font-bold tracking-tight text-ink tabular-nums">{value}</p>
      <p className="rz-card-sub mt-1 text-xs text-muted">{helper}</p>
    </div>
  );
}

function EmptyRows({ title = 'Data tidak ditemukan' }) {
  return <div className="px-5 py-12 text-center text-sm text-muted">{title}</div>;
}

function TableWrap({ children, label = 'Tabel data Staf TU' }) {
  return <div className="staff-tu-table-region overflow-x-auto" role="region" aria-label={label} tabIndex={0}>
    <table className="staff-tu-data-table w-full min-w-[720px] text-left text-sm">{children}</table>
  </div>;
}

function FieldInput({ label, value, onChange, type = 'text', options, placeholder }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-xs font-semibold text-slate-600">{label}</span>
      {options ? (
        <select value={value} onChange={(event) => onChange(event.target.value)} className="field-control form-select min-h-10">
          {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      ) : (
        <input type={type} value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} className="field-control min-h-10"/>
      )}
    </label>
  );
}

function DetailModal({ title, subtitle, children, onClose, footer }) {
  const titleId = useId();
  const descriptionId = useId();
  return (
    <div className="modal-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={subtitle ? descriptionId : undefined} className="modal-panel modal-panel-enter">
        <header className="modal-header">
          <div className="min-w-0"><h2 id={titleId} className="text-lg font-bold text-ink">{title}</h2>{subtitle && <p id={descriptionId} className="mt-1 text-sm text-muted">{subtitle}</p>}</div>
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
  const { items: tuTasks, setItems: setTuTasks, status: tasksStatus, error: tasksError } = useSheetCollection('stafftu.tasks', token);
  const { items: mutations, setItems: setMutations, error: mutationsError } = useSheetCollection('stafftu.mutations', token);
  const { items: letters, setItems: setLetters, error: lettersError } = useSheetCollection('stafftu.letters', token);
  const { items: applicants, setItems: setApplicants, refresh: refreshApplicants, error: applicantsError } = useSheetCollection('stafftu.applicants', token);
  const { items: studentDocumentRecords, setItems: setStudentDocumentRecords, status: documentsStatus, error: documentsError } = useSheetCollection('stafftu.documents', token);
  const { items: bookRecords, setItems: setBookRecords, status: booksStatus, error: booksError } = useSheetCollection('stafftu.books', token);
  const { items: attendanceRecords, setItems: setAttendanceRecords, error: attendanceError } = useSheetCollection('stafftu.attendance', token);
  const { items: assets, setItems: setAssets, status: assetsStatus, error: assetsError } = useSheetCollection('stafftu.assets', token);
  const { items: roomBookings, setItems: setRoomBookings, status: roomBookingsStatus, error: roomBookingsError } = useSheetCollection('stafftu.roomBookings', token);
  const [attendanceMonth, setAttendanceMonth] = useState(currentMonthInput);
  const [attendanceCategory, setAttendanceCategory] = useState('Semua');
  const [assetTab, setAssetTab] = useState('barang');
  const [bookType, setBookType] = useState('pelajaran');
  const [masterTab, setMasterTab] = useState('siswa');
  const [letterTab, setLetterTab] = useState('Keluar');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua');
  const [taskStatusFilter, setTaskStatusFilter] = useState('Semua');
  const [modal, setModal] = useState(null);
  const [detail, setDetail] = useState(null);
  const [notice, setNotice] = useState('');
  const [attendanceImporting, setAttendanceImporting] = useState(false);
  const attendanceImportLock = useRef(false);
  const tuTaskActionLocks = useRef(new Set());
  const [tuTaskBusyIds, setTuTaskBusyIds] = useState([]);
  const [assetCategory, setAssetCategory] = useState('Semua');
  const [applicantFilter, setApplicantFilter] = useState('Semua');
  const studentFormFields = useMemo(() => MASTER_FIELDS.siswa.map((field) => {
    if (field.name === 'classId') {
      return {
        ...field,
        options: studentClasses.map((item) => ({
          value: item.classId,
          label: `${item.className} · ${item.majorCode || item.majorName || 'Tanpa jurusan'}${item.isActive ? '' : ' (Nonaktif)'}`
        }))
      };
    }
    if (field.name === 'status') {
      return { ...field, options: [{ value: 'Aktif', label: 'Aktif' }] };
    }
    return field;
  }), [studentClasses]);

  function buildGtkFormFields(record = {}) {
    const selectedUserId = String(record.linkedUserId || record.userId || '');
    const availableAccounts = teachers.filter((item) =>
      item.userId && Array.isArray(item.roles) && item.roles.length &&
      (item.source === 'Users' || String(item.userId) === selectedUserId)
    );
    const uniqueAccounts = Array.from(new Map(availableAccounts.map((item) => [String(item.userId), item])).values());
    return [
      ...MASTER_FIELDS.guru,
      {
        name: 'linkedUserId',
        label: 'Akun login',
        type: 'select',
        allowEmpty: true,
        options: uniqueAccounts.map((item) => ({
          value: String(item.userId),
          label: String(item.username || item.fullName || item.userId) + ' · ' + (item.roles || []).join(', ') + (item.accountStatus === 'Nonaktif' ? ' (Nonaktif)' : '')
        }))
      }
    ];
  }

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
      setStudentDataError(error.message || 'Data siswa gagal dimuat dari sistem.');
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
      setTeachers((result?.records || []).map((item) => ({ ...item, id:item.id || item.userId, status:item.status || (item.isActive ? 'Aktif' : 'Nonaktif'), role:item.role || (item.roles || []).join(', ') })));
      setGtkStatus('ready');
    }).catch((error) => { if (!active) return; setTeachers([]); setGtkError(error.message || 'Data GTK gagal dimuat dari sistem.'); setGtkStatus('error'); });
    return () => { active = false; };
  }, [token]);


  const allCount = students.length + teachers.length;
  const unfinishedApplicants = applicants.filter((item) => !['Terverifikasi', 'Diterima'].includes(item.status)).length;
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
      showNotice(current.mode === 'edit' ? 'Data siswa berhasil berhasil diperbarui.' : 'Data siswa berhasil ditambahkan ke sistem.');
      return;
    }
    if (current.kind === 'acceptApplicant') {
      const accepted = await api.acceptStaffTuApplicant(current.record.id, values.classId, token);
      if (!accepted?.student || !accepted?.applicant) throw new Error('Server belum mengembalikan data siswa hasil penerimaan.');
      const newStudent = mapStaffTuStudent(accepted.student, studentClasses);
      setStudents((items) => items.some((item) => String(item.id) === String(newStudent.id) || String(item.nis) === String(newStudent.nis))
        ? items.map((item) => String(item.id) === String(newStudent.id) ? newStudent : item)
        : [newStudent, ...items]);
      setModal(null);
      setDetail(null);
      const refreshResult = await refreshApplicants();
      showNotice(refreshResult?.ok === false
        ? 'Siswa ' + newStudent.fullName + ' masuk Data Master dengan NIS ' + newStudent.nis + '. Daftar SPMB belum berhasil dimuat ulang.'
        : 'Siswa ' + newStudent.fullName + ' masuk Data Master dengan NIS ' + newStudent.nis + ' dan kelas ' + newStudent.className + '.');
      return;
    }
    const id = current.record?.id || current.prefix + '-' + String(Date.now());
    const record = { ...current.record, ...values, id };
    if (current.kind === 'teacher' || current.kind === 'gtk') {
      const uploadedFiles = [];
      const oldAppointmentDocument = current.record?.appointmentDocument || null;
      const oldEducationDocument = current.record?.educationDocument || null;
      let appointmentDocument = oldAppointmentDocument;
      let educationDocument = oldEducationDocument;
      let saved;
      try {
        if (isBrowserFile(values.appointmentFile)) {
          appointmentDocument = await uploadStaffTuDocument(values.appointmentFile, token);
          uploadedFiles.push(appointmentDocument);
        }
        if (isBrowserFile(values.educationFile)) {
          educationDocument = await uploadStaffTuDocument(values.educationFile, token);
          uploadedFiles.push(educationDocument);
        }
        const payload = {
          id,
          linkedUserId: String(Object.prototype.hasOwnProperty.call(values, 'linkedUserId') ? values.linkedUserId : (current.record?.linkedUserId || current.record?.userId || '')).trim(),
          nik: String(values.nik || '').trim(),
          nip: String(values.nip || '').trim(),
          nuptk: String(values.nuptk || '').trim(),
          fullName: String(values.fullName || '').trim(),
          gender: String(values.gender || '').toUpperCase(),
          role: String(values.role || '').trim(),
          birthPlace: String(values.birthPlace || '').trim(),
          birthDate: String(values.birthDate || ''),
          education: String(values.education || '').trim(),
          appointmentDate: String(values.appointmentDate || ''),
          phone: String(values.phone || '').trim(),
          appointmentDocument: appointmentDocument,
          educationDocument: educationDocument,
          appointmentFile: appointmentDocument?.name || current.record?.appointmentFile || '',
          educationFile: educationDocument?.name || current.record?.educationFile || '',
          status: String(values.status || 'Aktif')
        };
        saved = await api.saveStaffTuGtkProfile(payload, token);
      } catch (error) {
        await Promise.allSettled(uploadedFiles.map((item) => api.deleteStaffTuDocument(item.fileId, token)));
        throw error;
      }
      const savedProfile = {
        ...current.record, ...(saved?.record || {}),
        id: saved?.record?.id || id,
        linkedUserId: String(Object.prototype.hasOwnProperty.call(values, 'linkedUserId') ? values.linkedUserId : (current.record?.linkedUserId || current.record?.userId || '')).trim(),
        status: String(values.status || 'Aktif'),
        role: String(values.role || '').trim(),
        appointmentDocument: appointmentDocument,
        educationDocument: educationDocument
      };
      setTeachers((items) => {
        const index = items.findIndex((item) =>
          String(item.id || item.userId) === String(savedProfile.id) ||
          (savedProfile.linkedUserId && String(item.userId || item.linkedUserId) === String(savedProfile.linkedUserId))
        );
        if (index < 0) return [savedProfile, ...items];
        return items.map((item, itemIndex) => itemIndex === index ? { ...item, ...savedProfile } : item);
      });
      setModal(null);
      const replacedFileIds = [];
      if (uploadedFiles.length && oldAppointmentDocument?.fileId && appointmentDocument?.fileId !== oldAppointmentDocument.fileId) replacedFileIds.push(oldAppointmentDocument.fileId);
      if (uploadedFiles.length && oldEducationDocument?.fileId && educationDocument?.fileId !== oldEducationDocument.fileId) replacedFileIds.push(oldEducationDocument.fileId);
      const retainedReplacedFiles = await cleanupReplacedStaffTuDocuments(replacedFileIds, token);
      const retainedNotice = retainedReplacedFiles
        ? ' ' + retainedReplacedFiles + ' berkas lama tetap disimpan karena masih dirujuk data lain atau penghapusannya perlu diperiksa.'
        : '';
      try {
        const refreshed = await api.staffTuGtk(token);
        setTeachers((refreshed?.records || []).map((item) => ({
          ...item, id: item.id || item.userId,
          status: item.status || (item.isActive ? 'Aktif' : 'Nonaktif'),
          role: item.role || (item.roles || []).join(', ')
        })));
        setGtkError('');
        setGtkStatus('ready');
        showNotice((current.mode === 'edit' ? 'Data GTK dan berkasnya berhasil diperbarui/Drive.' : 'Data GTK dan berkasnya berhasil disimpan/Drive.') + retainedNotice);
      } catch (refreshError) {
        setGtkError(refreshError.message || 'Data GTK tersimpan, tetapi daftar belum berhasil dimuat ulang.');
        setGtkStatus('ready');
        showNotice('Data GTK sudah tersimpan. Daftar belum berhasil dimuat ulang; coba muat ulang menu.' + retainedNotice);
      }
      return;
    }
    if (current.kind === 'mutation') {
      const mutation = {
        id,
        date: String(values.date || ''),
        type: String(values.type || ''),
        student: String(values.student || values.studentName || '').trim(),
        studentName: String(values.student || values.studentName || '').trim(),
        nis: String(values.nis || '').trim(),
        className: String(values.className || '').trim(),
        destination: String(values.destination || '').trim(),
        reason: String(values.reason || '').trim()
      };
      const result = await setMutations((items) => current.mode === 'edit'
        ? items.map((item) => item.id === id ? mutation : item)
        : [mutation, ...items]);
      if (!result?.ok) return;
    }
    if (current.kind === 'letter') {
      const result = await setLetters((items) => current.mode === 'edit' ? items.map((item) => item.id === id ? record : item) : [record, ...items]);
      if (!result?.ok) return;
    }
    if (current.kind === 'book') {
      const result = await setBookRecords((items) => current.mode === 'edit' ? items.map((item) => item.id === id ? record : item) : [record, ...items]);
      if (!result?.ok) return;
    }
    if (current.kind === 'attendance') {
      const result = await setAttendanceRecords((items) => current.mode === 'edit' ? items.map((item) => item.id === id ? { ...record, source: 'Input TU' } : item) : [{ ...record, source: 'Input TU' }, ...items]);
      if (!result?.ok) return;
    }
    if (current.kind === 'asset') {
      const result = await setAssets((items) => current.mode === 'edit' ? items.map((item) => item.id === id ? record : item) : [record, ...items]);
      if (!result?.ok) return;
    }
    if (current.kind === 'roomBooking') {
      const result = await setRoomBookings((items) => current.mode === 'edit' ? items.map((item) => item.id === id ? record : item) : [record, ...items]);
      if (!result?.ok) return;
    }
    if (current.kind === 'applicant') {
      const uploadedFiles = [];
      const existingDocFiles = current.record?.docFiles || {};
      const savedDocFiles = {};
      try {
        for (const [key, fieldName] of [['kk', 'kkFile'], ['akta', 'aktaFile'], ['ijazah', 'ijazahFile'], ['photo', 'photoFile']]) {
          const selectedFile = values[fieldName];
          if (isBrowserFile(selectedFile)) {
            const uploaded = await uploadStaffTuDocument(selectedFile, token);
            uploadedFiles.push(uploaded);
            savedDocFiles[key] = uploaded;
          } else {
            savedDocFiles[key] = selectedFile?.fileId
              ? selectedFile
              : (existingDocFiles[key] || (selectedFile?.name ? selectedFile : null));
          }
        }
        const docs = {
          kk: Boolean(values.kk || savedDocFiles.kk?.name),
          akta: Boolean(values.akta || savedDocFiles.akta?.name),
          ijazah: Boolean(values.ijazah || savedDocFiles.ijazah?.name),
          photo: Boolean(savedDocFiles.photo?.name || (current.mode === 'edit' && current.record?.docs?.photo))
        };
        const applicant = {
          ...record, docFiles: savedDocFiles, documentNames: savedDocFiles, docs,
          status: Object.values(docs).every(Boolean) ? 'Menunggu Persetujuan Kepala TU' : 'Perlu Dilengkapi'
        };
        delete applicant.kk; delete applicant.akta; delete applicant.ijazah; delete applicant.photo;
        delete applicant.kkFile; delete applicant.aktaFile; delete applicant.ijazahFile; delete applicant.photoFile;
        const result = await setApplicants((items) => current.mode === 'edit'
          ? items.map((item) => item.id === id ? applicant : item)
          : [applicant, ...items]);
        if (!result?.ok) throw new Error(result?.error || 'Data pendaftar gagal berhasil disimpan.');
        const replacedFileIds = [];
        [['kk', 'kkFile'], ['akta', 'aktaFile'], ['ijazah', 'ijazahFile'], ['photo', 'photoFile']].forEach(([key]) => {
          const oldFileId = existingDocFiles[key]?.fileId;
          const newFileId = savedDocFiles[key]?.fileId;
          if (oldFileId && oldFileId !== newFileId && newFileId) replacedFileIds.push(oldFileId);
        });
        const retainedReplacedFiles = await cleanupReplacedStaffTuDocuments(replacedFileIds, token);
        if (retainedReplacedFiles) {
          record._retainedDocumentCount = retainedReplacedFiles;
        }
      } catch (error) {
        await Promise.allSettled(uploadedFiles.map((item) => api.deleteStaffTuDocument(item.fileId, token)));
        throw error;
      }
    }
    setModal(null);
    if (current.kind === 'mutation') {
      showNotice(current.mode === 'edit' ? 'Catatan mutasi berhasil diperbarui.' : 'Catatan mutasi berhasil disimpan.');
    } else {
      const savedMessage = current.mode === 'edit' ? 'Perubahan dikirim ke sistem.' : 'Data ditambahkan ke sistem.';
      const retainedCount = Number(record._retainedDocumentCount || 0);
      showNotice(savedMessage + (retainedCount
        ? ' ' + retainedCount + ' berkas lama tetap disimpan karena masih dirujuk arsip/data lain atau penghapusannya perlu diperiksa.'
        : ''));
    }
  }
  function startCreate(kind) {
    const map = {
      siswa: { kind: 'student', prefix: 'S', title: 'Tambah data siswa', fields: studentFormFields },
      guru: { kind: 'teacher', prefix: 'G', title: 'Tambah data guru', fields: MASTER_FIELDS.guru },
      gtk: { kind: 'gtk', prefix: 'GTK', title: 'Entri Data GTK Baru', fields: buildGtkFormFields({}) },
      mutation: { kind: 'mutation', prefix: 'MTS', title: 'Catat data siswa', fields: MUTATION_FIELDS },
      letter: { kind: 'letter', prefix: 'SK', title: 'Buat / catat surat', fields: LETTER_FIELDS },
      asset: { kind: 'asset', prefix: 'INV', title: 'Tambah inventaris', fields: ASSET_FIELDS },
      applicant: { kind: 'applicant', prefix: 'SPMB', title: 'Entri Siswa Baru SPMB', fields: APPLICANT_FIELDS },
      roomBooking: { kind: 'roomBooking', prefix: 'RU', title: 'Jadwalkan Peminjaman Ruangan', fields: ROOM_BOOKING_FIELDS },
      attendance: { kind: 'attendance', prefix: 'PRS', title: 'Input Keterangan Presensi', fields: ATTENDANCE_FIELDS }
    };
    const config = map[kind];
    openForm({ ...config, mode: 'create', record: kind === 'mutation' ? { date: new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10) } : {} });
  }

  function editRecord(kind, record) {
    const map = {
      siswa: {
        kind: 'student', title: 'Edit data siswa', prefix: 'S',
        fields: studentFormFields.map((field) => field.name === 'status' && record.status === 'Nonaktif'
          ? { ...field, options: [{ value: 'Aktif', label: 'Aktif' }, { value: 'Nonaktif', label: 'Nonaktif' }] }
          : field)
      },
      guru: { kind: 'teacher', title: 'Edit data guru', fields: MASTER_FIELDS.guru, prefix: 'G', record: { ...record, appointmentFile: record.appointmentDocument || (record.appointmentFile ? { name: record.appointmentFile } : null), educationFile: record.educationDocument || (record.educationFile ? { name: record.educationFile } : null) } },
      gtk: { kind: 'gtk', title: 'Edit data GTK', fields: buildGtkFormFields(record), prefix: 'GTK', record: { ...record, appointmentFile: record.appointmentDocument || (record.appointmentFile ? { name: record.appointmentFile } : null), educationFile: record.educationDocument || (record.educationFile ? { name: record.educationFile } : null) } },
      mutation: { kind: 'mutation', title: 'Edit catatan siswa', fields: MUTATION_FIELDS, prefix: 'MTS', record: {
        ...record,
        student: record.student || record.studentName || '',
        type: normalizeMutationType(record.type)
      } },
      letter: { kind: 'letter', title: 'Edit surat', fields: LETTER_FIELDS, prefix: 'SK' },
      asset: { kind: 'asset', title: 'Edit inventaris', fields: ASSET_FIELDS, prefix: 'INV' },
      roomBooking: { kind: 'roomBooking', title: 'Edit peminjaman ruangan', fields: ROOM_BOOKING_FIELDS, prefix: 'RU' },
      attendance: { kind: 'attendance', title: 'Edit rekap presensi', fields: ATTENDANCE_FIELDS, prefix: 'PRS' },
      applicant: { kind: 'applicant', title: 'Edit data pendaftar', fields: APPLICANT_FIELDS, prefix: 'SPMB', record: { ...record, kk: record.docs?.kk, akta: record.docs?.akta, ijazah: record.docs?.ijazah, kkFile: record.docFiles?.kk, aktaFile: record.docFiles?.akta, ijazahFile: record.docFiles?.ijazah, photoFile: record.docFiles?.photo } }
    };
    const config = map[kind];
    openForm({ ...config, mode: 'edit', record: config.record || record });
  }

  const visibleStudents = useMemo(() => students.filter((item) => [item.fullName, item.nis, item.nisn, item.className, item.major].join(' ').toLowerCase().includes(query.toLowerCase()) && (statusFilter === 'Semua' || item.status === statusFilter)), [students, query, statusFilter]);
  const visibleTeachers = useMemo(() => teachers.filter((item) => [item.fullName, item.nip, item.role].join(' ').toLowerCase().includes(query.toLowerCase()) && (statusFilter === 'Semua' || item.status === statusFilter)), [teachers, query, statusFilter]);
  const visibleMutations = useMemo(() => mutations.filter((item) => [item.id, item.date, item.student, item.studentName, item.nis, item.className, item.type, item.destination, item.reason].join(' ').toLowerCase().includes(query.toLowerCase())), [mutations, query]);
  const visibleLetters = useMemo(() => letters.filter((item) => item.direction === letterTab && [item.number, item.sender, item.subject].join(' ').toLowerCase().includes(query.toLowerCase()) && (statusFilter === 'Semua' || item.status === statusFilter)), [letters, letterTab, query, statusFilter]);
  const visibleAssets = useMemo(() => assets.filter((item) => [item.code, item.name, item.workshop, item.category].join(' ').toLowerCase().includes(query.toLowerCase()) && (assetCategory === 'Semua' || item.category === assetCategory) && (statusFilter === 'Semua' || item.condition === statusFilter)), [assets, query, assetCategory, statusFilter]);
  const visibleApplicants = useMemo(() => applicants.filter((item) => [item.id, item.fullName, item.nisn, item.origin, item.major].join(' ').toLowerCase().includes(query.toLowerCase()) && (applicantFilter === 'Semua' || item.status === applicantFilter)), [applicants, query, applicantFilter]);

  function handleAttendanceImport(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || attendanceImportLock.current) return;
    attendanceImportLock.current = true;
    setAttendanceImporting(true);
    const releaseImport = () => {
      attendanceImportLock.current = false;
      setAttendanceImporting(false);
    };
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        try {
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
          const result = await setAttendanceRecords((items) => [...imported, ...items]);
          if (!result?.ok) {
            showNotice(result?.error || 'Data presensi dari CSV belum berhasil disimpan.');
            return;
          }
          showNotice(imported.length + ' baris presensi berhasil disimpan.');
        } catch (error) {
          showNotice(error.message || 'File CSV gagal diproses.');
        } finally {
          releaseImport();
        }
      };
      reader.onerror = () => {
        showNotice('File CSV gagal dibaca.');
        releaseImport();
      };
      reader.readAsText(file);
    } catch (error) {
      showNotice(error.message || 'File CSV tidak dapat dibuka.');
      releaseImport();
    }
  }

  async function submitApplicantForApproval(record) {
    const requiredDocs = ['kk', 'akta', 'ijazah', 'photo'];
    const complete = requiredDocs.every((key) => Boolean(record.docs?.[key]));
    if (!complete) {
      showNotice('Lengkapi checklist KK, Akta, Ijazah/SKL, dan pas foto terlebih dahulu.');
      return;
    }
    const updated = { ...record, status: 'Menunggu Persetujuan Kepala TU', approvalNote: '' };
    const result = await setApplicants((items) => items.map((item) => item.id === record.id ? updated : item));
    if (!result?.ok) return;
    setDetail({ kind: 'applicant', record: updated });
    showNotice('Berkas SPMB dikirim untuk pemeriksaan Kepala TU melalui sistem.');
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

  function openApplicantAcceptance(record) {
    const eligibleClasses = studentClasses.filter((item) =>
      item.isActive &&
      String(item.tingkat || '').toUpperCase() === 'X' &&
      String(item.majorCode || '').trim().toUpperCase() === String(record.major || '').trim().toUpperCase()
    );
    if (!eligibleClasses.length) {
      showNotice('Belum ada kelas X aktif untuk jurusan ' + record.major + '. Buat atau aktifkan kelasnya terlebih dahulu.');
      return;
    }
    openForm({
      kind: 'acceptApplicant', prefix: 'SPMB', title: 'Tetapkan Kelas Siswa Baru',
      mode: 'create', record: record,
      fields: [{
        name: 'classId', label: 'Kelas masuk', type: 'select', required: true,
        options: eligibleClasses.map((item) => ({ value: item.classId, label: item.className + ' · ' + item.majorCode }))
      }]
    });
  }

  async function updateApplicantStatus(record, status) {
    if (status === 'Diterima') {
      openApplicantAcceptance(record);
      return;
    }
    const updated = { ...record, status };
    const result = await setApplicants((items) => items.map((item) => item.id === record.id ? updated : item));
    if (!result?.ok) return;
    setDetail(null);
    showNotice('Status pendaftar diperbarui ke sistem.');
  }

  async function restoreAcceptedApplicantArchive(record) {
    if (String(record.status || '') !== 'Diterima' || !record.studentId) return;
    const result = await api.acceptStaffTuApplicant(
      record.id,
      record.assignedClassId || 'archive-backfill',
      token
    );
    if (!result?.student || !result?.applicant) {
      throw new Error('Server belum mengembalikan data siswa untuk pemeriksaan arsip.');
    }
    setDetail(null);
    showNotice(result.archiveCreated
      ? 'Arsip dokumen siswa ' + result.student.fullName + ' berhasil dipulihkan dari berkas SPMB.'
      : 'Arsip dokumen siswa sudah tersedia. Tidak ada data yang ditimpa.');
  }

  async function toggleDocument(record, key) {
    let updatedRecord = record;
    const result = await setApplicants((items) => items.map((item) => {
      if (item.id !== record.id) return item;
      const docs = { ...item.docs, [key]: !item.docs?.[key] };
      const complete = Object.values(docs).every(Boolean);
      const status = ['Diterima', 'Ditolak', 'Disetujui', 'Menunggu Persetujuan Kepala TU'].includes(item.status)
        ? item.status
        : complete ? 'Siap Diajukan' : 'Perlu Dilengkapi';
      updatedRecord = { ...item, docs, status };
      return updatedRecord;
    }));
    if (!result?.ok) return;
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
        </div>
        {actionLabel && <button type="button" onClick={onAction} className="button-primary min-h-10 shrink-0 gap-2">
          <Icon size={16}/>{actionLabel}
        </button>}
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
    const activeDataStatus = masterTab === 'siswa' ? studentDataStatus : gtkStatus;
    const activeDataError = masterTab === 'siswa' ? studentDataError : gtkError;
    return (
      <div className="space-y-4">
        {moduleHeader('Data Master', 'Kelola data identitas siswa dan guru.', 'Tambah ' + (masterTab === 'siswa' ? 'Siswa' : 'Guru'), () => {
          if (masterTab === 'siswa' && (studentDataStatus !== 'ready' || !studentClasses.some((item) => item.isActive))) {
            showNotice('Data siswa atau daftar kelas aktif belum tersedia dari sistem.');
            return;
          }
          startCreate(masterTab);
        }, Users)}
        <div role="status" aria-live="polite" className={'rounded-xl border px-4 py-3 text-xs ' + (activeDataStatus === 'error' ? 'border-rose-200 bg-rose-50 text-rose-800' : 'border-blue-100 bg-blue-50 text-blue-800')}>
          {activeDataStatus === 'loading'
            ? (masterTab === 'siswa' ? 'Memuat data siswa dari sistem…' : 'Memuat data GTK dari sistem…')
            : activeDataStatus === 'error'
              ? (masterTab === 'siswa' ? 'Data siswa gagal dimuat: ' : 'Data GTK gagal dimuat: ') + activeDataError
              : masterTab === 'siswa'
                ? 'Terhubung ke sistem · ' + studentClasses.length + ' kelas tersedia untuk penempatan siswa.'
                : 'Terhubung ke sistem · ' + teachers.length + ' data GTK tersedia.'}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-line bg-slate-50 p-1">
            {['siswa', 'guru'].map((tab) => <button key={tab} type="button" onClick={() => { setMasterTab(tab); setQuery(''); setStatusFilter('Semua'); }} className={'min-h-[44px] rounded-lg px-4 py-2 text-xs font-semibold ' + (masterTab === tab ? 'bg-white text-brand-700 shadow-sm' : 'text-muted')}>{tab === 'siswa' ? 'Data Siswa' : 'Data Guru'}</button>)}
          </div>
          <button type="button" onClick={() => exportRows(masterTab === 'siswa' ? 'data-siswa.csv' : 'data-guru.csv', current)} className="button-secondary min-h-9 gap-2"><Download size={15}/>Ekspor CSV</button>
        </div>
        <div className="rounded-xl border border-line bg-white p-4 shadow-sm">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row">{searchBar(masterTab === 'siswa' ? 'Cari nama, NIS, NISN, atau kelas...' : 'Cari nama, NIP, atau tugas...')}<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="field-control form-select min-h-10 sm:w-40"><option>Semua</option><option>Aktif</option><option>Nonaktif</option></select></div>
          <TableWrap>
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500"><tr>{(masterTab === 'siswa' ? ['NIS', 'Nama siswa', 'Kelas', 'Jurusan', 'Status'] : ['NIP / NUPTK', 'Nama guru', 'Jabatan / tugas', 'No. HP', 'Status']).map((label) => <th key={label} className="px-4 py-3">{label}</th>)}<th className="px-4 py-3 text-right">Aksi</th></tr></thead>
            <tbody className="divide-y divide-line">
              {current.map((item) => <tr key={item.id} className="hover:bg-slate-50/70">
                {masterTab === 'siswa' ? <><td className="px-4 py-3 text-xs font-medium tabular-nums text-slate-500">{item.nis}</td><td className="px-4 py-3 font-semibold text-ink">{item.fullName}<p className="mt-0.5 text-xs font-normal text-muted">NISN {item.nisn || '—'}</p></td><td className="px-4 py-3">{item.className}</td><td className="px-4 py-3">{item.major}</td><td className="px-4 py-3"><StatusPill value={item.status}/></td></> : <><td className="px-4 py-3 text-xs tabular-nums text-slate-500">{item.nip || '—'}</td><td className="px-4 py-3 font-semibold text-ink">{item.fullName}</td><td className="px-4 py-3">{item.role}</td><td className="px-4 py-3">{item.phone || '—'}</td><td className="px-4 py-3"><StatusPill value={item.status}/></td></>}
                <td className="px-4 py-3"><div className="flex justify-end gap-1"><button type="button" onClick={() => setDetail({ kind: masterTab, record: item })} className="icon-button" title="Lihat detail"><Eye size={16}/></button><button type="button" onClick={() => editRecord(masterTab, item)} className="icon-button" title="Edit"><Pencil size={16}/></button></div></td>
              </tr>)}
            </tbody>
          </TableWrap>
          {!current.length && <EmptyRows title={activeDataStatus === 'loading' ? (masterTab === 'siswa' ? 'Memuat data siswa…' : 'Memuat data GTK…') : activeDataStatus === 'error' ? (masterTab === 'siswa' ? 'Data siswa tidak tersedia.' : 'Data GTK tidak tersedia.') : undefined}/>}
          <p className="mt-3 text-xs text-muted">Menampilkan {current.length} dari {total} data sistem.</p>
        </div>
      </div>
    );
  }

  function renderGtk() {
    return (
      <div className="space-y-4">
        {moduleHeader('Data GTK', 'Data induk guru dan tenaga kependidikan.', 'Tambah GTK', () => startCreate('gtk'), Users)}
        {gtkStatus === 'loading' ? <div className="space-y-2">{[1,2,3,4].map((n) => <div key={n} className="h-12 animate-pulse rounded-lg bg-slate-100"/> )}</div> : gtkStatus === 'error' ? <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">{gtkError}</div> : null}
        <div className="rounded-xl border border-line bg-white p-4 shadow-sm">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row">
            {searchBar('Cari nama, NIK, NIP, NUPTK, atau jabatan...')}
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="field-control form-select min-h-10 sm:w-40"><option>Semua</option><option>Aktif</option><option>Nonaktif</option></select>
            <button type="button" onClick={() => exportRows('data-gtk.csv', teachers)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button>
          </div>
          <TableWrap>
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500"><tr>{['Nama GTK','NIP / NUPTK','Jabatan / Tugas','Akun Login','Status','Aksi'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">{teachers.filter((item) => [item.username,item.fullName,item.nik,item.nip,item.nuptk,item.role].join(' ').toLowerCase().includes(query.toLowerCase()) && (statusFilter === 'Semua' || item.status === statusFilter)).map((item) => <tr key={item.id} className="hover:bg-slate-50/70">
              <td className="px-4 py-3"><div className="font-semibold text-ink">{item.fullName}</div><div className="text-xs text-muted">{item.nik || 'NIK belum diisi'}</div></td>
              <td className="px-4 py-3 text-xs">{[item.nip, item.nuptk].filter(Boolean).join(' / ') || '—'}</td>
              <td className="px-4 py-3">{item.role || (item.roles || []).join(', ') || '—'}</td>
              <td className="px-4 py-3 text-xs">{item.username || 'Belum ditautkan'}</td>
              <td className="px-4 py-3"><StatusPill value={item.status}/></td>
              <td className="px-4 py-3"><button type="button" onClick={() => editRecord('gtk', item)} className="icon-button" title="Edit data GTK"><Pencil size={16}/></button></td>
            </tr>)}</tbody>
          </TableWrap>
          {gtkStatus === 'ready' && !teachers.length && <EmptyRows title="Belum ada akun guru atau pegawai pada sistem."/>}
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
            <label className={'button-secondary min-h-10 gap-2 ' + (attendanceImporting ? 'cursor-not-allowed opacity-60' : 'cursor-pointer')}><Download size={15}/>{attendanceImporting ? 'Mengimpor…' : 'Impor CSV Mesin'}<input type="file" accept=".csv,text/csv" className="sr-only" disabled={attendanceImporting} onChange={handleAttendanceImport}/></label>
            <button type="button" onClick={() => window.print()} className="button-secondary min-h-10 gap-2"><FileText size={15}/>Cetak Bulanan</button>
            <button type="button" onClick={() => exportRows('rekap-presensi-' + attendanceMonth + '.csv', rows)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button>
          </div>
        </div>
        <div className="rounded-xl border border-line bg-white p-4 shadow-sm">
          <div className="mb-3 grid gap-2 sm:grid-cols-[180px_180px_1fr]">
            <label className="block"><span className="form-label">Bulan rekap</span><input type="month" value={attendanceMonth} onChange={(event) => setAttendanceMonth(event.target.value)} className="field-control min-h-10"/></label>
            <label className="block"><span className="form-label">Kategori</span><select value={attendanceCategory} onChange={(event) => setAttendanceCategory(event.target.value)} className="field-control form-select min-h-10"><option>Semua</option><option>Siswa</option><option>Guru</option><option>Staf</option></select></label>
            {searchBar('Cari nama, kelas, status, atau sumber...')}
          </div>
          <TableWrap><thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500"><tr>{['Tanggal','Nama','Kategori','Kelas / Unit','Keterangan','Jam','Sumber'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead>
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
        <div className="rounded-xl border border-line bg-white p-4 shadow-sm">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row">{searchBar('Cari ruangan, peminjam, kegiatan...')}<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="field-control form-select min-h-10 sm:w-52"><option>Semua</option><option>Menunggu Persetujuan</option><option>Disetujui</option><option>Ditolak</option></select><button type="button" onClick={() => exportRows('peminjaman-ruangan.csv', rows)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button></div>
          <TableWrap><thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500"><tr>{['Tanggal','Ruangan','Peminjam','Kegiatan','Waktu','Status','Aksi'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{rows.map((item) => <tr key={item.id}><td className="px-4 py-3 whitespace-nowrap">{formatDate(item.date)}</td><td className="px-4 py-3 font-semibold">{item.room}</td><td className="px-4 py-3">{item.requester}</td><td className="px-4 py-3">{item.activity}</td><td className="px-4 py-3 whitespace-nowrap">{item.startTime}–{item.endTime}</td><td className="px-4 py-3"><StatusPill value={item.status}/></td><td className="px-4 py-3 text-right"><button type="button" onClick={() => editRecord('roomBooking', item)} className="icon-button" title="Edit jadwal"><Pencil size={16}/></button></td></tr>)}</tbody></TableWrap>
          {!rows.length && <EmptyRows/>}
        </div>
      </div>
    );
  }

  function renderBooks() {
    const rows = bookRecords.filter((item) =>
      [item.code, item.title, item.subject, item.author, item.location, item.condition].join(' ').toLowerCase().includes(query.toLowerCase())
    );
    return (
      <div className="space-y-4">
        {moduleHeader('Rekap Buku Pelajaran', 'Kelola koleksi, distribusi, dan ketersediaan buku pelajaran.', 'Tambah Buku', () => openForm({ kind: 'book', prefix: 'BKU', title: 'Tambah Buku Pelajaran', mode: 'create', fields: BOOK_FIELDS }), BookOpen)}
        <section className="rounded-xl border border-line bg-white p-4 shadow-sm">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            {searchBar('Cari judul, penulis, mata pelajaran, atau kode buku...')}
            <button type="button" onClick={() => exportRows('rekap-buku-pelajaran.csv', rows)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button>
          </div>
          <TableWrap>
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500"><tr>{['Kode Buku','Judul Buku','Mata Pelajaran','Penulis','Jumlah','Kondisi','Lokasi','Aksi'].map((key)=><th key={key} className="px-4 py-3">{key}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">
              {rows.map((item) => <tr key={item.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 text-xs font-semibold text-muted">{item.code}</td>
                <td className="px-4 py-3 font-semibold text-ink">{item.title}</td>
                <td className="px-4 py-3">{item.subject}</td>
                <td className="px-4 py-3">{item.author || '—'}</td>
                <td className="px-4 py-3 tabular-nums">{item.quantity ?? 0}</td>
                <td className="px-4 py-3"><StatusPill value={item.condition || 'Belum diperiksa'}/></td>
                <td className="px-4 py-3">{item.location || '—'}</td>
                <td className="px-4 py-3 text-right"><button type="button" onClick={() => openForm({ kind: 'book', prefix: 'BKU', title: 'Edit Buku Pelajaran', mode: 'edit', fields: BOOK_FIELDS, record: item })} className="icon-button" title="Edit buku"><Pencil size={16}/></button></td>
              </tr>)}
            </tbody>
          </TableWrap>
          {!rows.length && <EmptyRows title={booksStatus === 'loading' ? 'Memuat koleksi buku dari sistem…' : 'Belum ada data koleksi buku pelajaran di sistem.'}/>}
        </section>
      </div>
    );
  }

  async function updateTuTaskStatus(task, nextStatus) {
    const taskId = String(task?.id || '');
    if (!taskId || tuTaskActionLocks.current.has(taskId)) return;
    tuTaskActionLocks.current.add(taskId);
    setTuTaskBusyIds((current) => current.includes(taskId) ? current : [...current, taskId]);
    try {
      const latestTask = tuTasks.find((item) => String(item.id) === taskId);
      if (!latestTask || latestTask.status === nextStatus) return;
      const allowedTransition = (latestTask.status === 'Ditugaskan' && nextStatus === 'Berjalan') ||
        (['Berjalan', 'Revisi'].includes(latestTask.status) && nextStatus === 'Menunggu Pemeriksaan');
      if (!allowedTransition) return;
      const updated = tuTasks.map((item) => String(item.id) === taskId
        ? { ...item, status: nextStatus, updatedAt: new Date().toISOString(), lastUpdatedBy: user?.fullName || user?.name || user?.username || 'Staf TU' }
        : item);
      const result = await setTuTasks(updated);
      if (!result?.ok) return;
      showNotice(nextStatus === 'Berjalan' ? 'Tugas berhasil diperbarui.' : 'Pekerjaan dikirim untuk pemeriksaan Kepala TU melalui sistem.');
    } finally {
      tuTaskActionLocks.current.delete(taskId);
      setTuTaskBusyIds((current) => current.filter((id) => id !== taskId));
    }
  }

  function renderTuTasks() {
    const person = String(user?.fullName || user?.name || user?.username || '').toLowerCase();
    const now = new Date();
    const todayKey = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
    const assignedRows = tuTasks
      .filter((item) => item.assignee === 'Staf TU' || !item.assignee || String(item.assignee).toLowerCase() === person)
      .filter((item) => [item.id, item.title, item.unit, item.priority, item.status].join(' ').toLowerCase().includes(query.toLowerCase()));
    const rows = assignedRows.filter((item) => taskStatusFilter === 'Semua' || item.status === taskStatusFilter);
    const openTasks = assignedRows.filter((item) => !['Selesai', 'Dibatalkan'].includes(item.status));
    const overdueCount = openTasks.filter((item) => item.due && item.due < todayKey).length;
    const completedCount = assignedRows.filter((item) => item.status === 'Selesai').length;
    const statusOptions = ['Ditugaskan', 'Berjalan', 'Revisi', 'Menunggu Pemeriksaan', 'Selesai', 'Dibatalkan'];
    return (
      <div className="space-y-4">
        <section className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4" aria-label="Ringkasan tugas">
          <StatCard label="Tugas ditampilkan" value={assignedRows.length} helper="Sesuai penugasan dan pencarian" icon={ClipboardList}/>
          <StatCard label="Belum selesai" value={openTasks.length} helper="Masih perlu dikerjakan atau diperiksa" icon={ClipboardCheck} tone="amber"/>
          <StatCard label="Melewati tenggat" value={overdueCount} helper="Tugas aktif dengan tanggal lewat" icon={CalendarDays} tone="rose"/>
          <StatCard label="Selesai" value={completedCount} helper="Pekerjaan disetujui Kepala TU" icon={CheckCircle2} tone="emerald"/>
        </section>
        <div className="rounded-xl border border-line bg-white p-4 shadow-sm">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">{searchBar('Cari tugas, unit, atau status...')}</div>
            <select aria-label="Filter status tugas" value={taskStatusFilter} onChange={(event) => setTaskStatusFilter(event.target.value)} className="field-control form-select min-h-10 sm:w-56">
              <option value="Semua">Semua status ({assignedRows.length})</option>
              {statusOptions.map((status) => <option key={status} value={status}>{status} ({assignedRows.filter((item) => item.status === status).length})</option>)}
            </select>
            <button type="button" onClick={() => exportRows('tugas-kepala-tu.csv', rows)} className="button-secondary min-h-10 shrink-0 gap-2"><Download size={15}/>Ekspor CSV</button>
          </div>
          {tasksStatus === 'loading' ? (
            <div className="space-y-2 py-2" role="status" aria-live="polite" aria-label="Memuat daftar tugas">
              {[0, 1, 2].map((item) => <div key={item} className="h-12 animate-pulse rounded-lg bg-slate-100"/>)}
            </div>
          ) : (
            <>
              <TableWrap label="Daftar tugas dari Kepala TU">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500"><tr>{['ID Tugas','Pekerjaan','Unit','Tenggat','Prioritas','Status','Aksi'].map((label)=><th key={label} className="px-4 py-3">{label}</th>)}</tr></thead>
                <tbody className="divide-y divide-line">{rows.map((item)=>{
                  const isOpen = !['Selesai', 'Dibatalkan'].includes(item.status);
                  const isOverdue = Boolean(isOpen && item.due && item.due < todayKey);
                  const isDueToday = Boolean(isOpen && item.due && item.due === todayKey);
                  return <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 text-xs font-semibold text-muted">{item.id}</td>
                    <td className="min-w-64 px-4 py-3 font-semibold text-ink">{item.title}<p className="mt-1 text-xs font-normal text-muted">{item.detail || 'Tidak ada instruksi tambahan.'}</p></td>
                    <td className="px-4 py-3">{item.unit || '—'}</td>
                    <td className="px-4 py-3 whitespace-nowrap"><span>{formatDate(item.due)}</span>{isOverdue && <span className="ml-2 inline-flex align-middle"><StatusPill value="Terlambat"/></span>}{isDueToday && <span className="staff-tu-due-today ml-2 inline-flex align-middle rounded-full px-2 py-0.5 text-xs font-semibold">Hari ini</span>}</td>
                    <td className="px-4 py-3"><StatusPill value={item.priority || 'Normal'}/></td>
                    <td className="px-4 py-3"><StatusPill value={item.status}/></td>
                    <td className="px-4 py-3"><div className="flex flex-wrap gap-1">{item.status === 'Ditugaskan' && <button type="button" onClick={() => updateTuTaskStatus(item,'Berjalan')} disabled={tuTaskBusyIds.includes(String(item.id))} aria-busy={tuTaskBusyIds.includes(String(item.id)) || undefined} className="button-primary min-h-8 px-2.5 text-xs disabled:cursor-not-allowed disabled:opacity-50">{tuTaskBusyIds.includes(String(item.id)) ? 'Menyimpan…' : 'Mulai'}</button>}{['Berjalan','Revisi'].includes(item.status) && <button type="button" onClick={() => updateTuTaskStatus(item,'Menunggu Pemeriksaan')} disabled={tuTaskBusyIds.includes(String(item.id))} aria-busy={tuTaskBusyIds.includes(String(item.id)) || undefined} className="button-primary min-h-8 px-2.5 text-xs disabled:cursor-not-allowed disabled:opacity-50">{tuTaskBusyIds.includes(String(item.id)) ? 'Mengirim…' : 'Kirim pemeriksaan'}</button>}{item.status === 'Menunggu Pemeriksaan' && <span className="self-center text-xs text-amber-700">Menunggu Kepala TU</span>}{item.status === 'Selesai' && <StatusPill value="Selesai"/>}{item.status === 'Dibatalkan' && <StatusPill value="Dibatalkan"/>}</div></td>
                  </tr>;
                })}</tbody>
              </TableWrap>
              {!rows.length && <EmptyRows title={taskStatusFilter !== 'Semua' ? 'Tidak ada tugas dengan status tersebut.' : 'Belum ada tugas yang sesuai dengan pencarian.'}/>}
            </>
          )}
        </div>
      </div>
    );
  }

  function renderMutations() {
    return (
      <div className="space-y-4">
        {moduleHeader('Mutasi Siswa', 'Catat murid baru, pindah masuk, pindah keluar, dan keluar sekolah.', 'Tambah Data', () => startCreate('mutation'), ArrowLeftRight)}
        {mutationsError && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">{mutationsError}</div>}
        <div className="rounded-xl border border-line bg-white p-4 shadow-sm">
          <div className="mb-3">{searchBar('Cari nama, NIS, tanggal, atau jenis pencatatan...')}</div>
          <TableWrap>
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>{['Tanggal', 'Nama Siswa', 'NIS', 'Kelas', 'Jenis', 'Sekolah Asal / Tujuan', 'Keterangan', 'Aksi'].map((label) => <th key={label} className="px-4 py-3">{label}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-line">
              {visibleMutations.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70">
                  <td className="whitespace-nowrap px-4 py-3">{formatDate(item.date)}</td>
                  <td className="px-4 py-3 font-semibold text-ink">{item.student || item.studentName || '—'}</td>
                  <td className="px-4 py-3 tabular-nums">{item.nis || '—'}</td>
                  <td className="px-4 py-3">{item.className || '—'}</td>
                  <td className="px-4 py-3">{normalizeMutationType(item.type) || '—'}</td>
                  <td className="px-4 py-3">{item.destination || '—'}</td>
                  <td className="max-w-[260px] whitespace-normal px-4 py-3">{item.reason || '—'}</td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => editRecord('mutation', item)} className="icon-button" title="Edit catatan"><Pencil size={15}/></button>
                      <button type="button" onClick={async () => {
                        if (!window.confirm('Hapus catatan mutasi siswa ini?')) return;
                        const result = await setMutations((items) => items.filter((row) => String(row.id) !== String(item.id)));
                        if (!result?.ok) showNotice(result?.error || 'Catatan gagal dihapus.');
                        else showNotice('Catatan berhasil dihapus.');
                      }} className="icon-button text-rose-600" title="Hapus catatan"><Trash2 size={15}/></button>
                    </div>
                  </td>
                </tr>
              ))}
              {!visibleMutations.length && <tr><td colSpan={8}><EmptyRows title="Belum ada catatan mutasi siswa."/></td></tr>}
            </tbody>
          </TableWrap>
        </div>
      </div>
    );
  }

  function renderLetters() {
    return (
      <div className="space-y-4">
        {moduleHeader('Surat Menyurat', 'Pencatatan surat masuk, surat keluar, dan status pengiriman.', 'Tambah Surat', () => { const today = todayDateInput(); openForm({ kind: 'letter', prefix: letterTab === 'Masuk' ? 'SM' : 'SK', title: letterTab === 'Masuk' ? 'Catat surat masuk' : 'Buat surat keluar', mode: 'create', fields: LETTER_FIELDS, record: { direction: letterTab, date: today, number: '', status: letterTab === 'Masuk' ? 'Diterima' : 'Draft' } }); }, Mail)}
        <div className="flex flex-wrap items-center justify-between gap-3"><div className="inline-flex rounded-xl border border-line bg-slate-50 p-1">{['Masuk', 'Keluar'].map((tab) => <button key={tab} type="button" onClick={() => { setLetterTab(tab); setQuery(''); setStatusFilter('Semua'); }} className={'rounded-lg px-4 py-2 text-xs font-semibold ' + (letterTab === tab ? 'bg-white text-brand-700 shadow-sm' : 'text-muted')}>Surat {tab}</button>)}</div><button type="button" onClick={() => exportRows('arsip-surat-' + letterTab.toLowerCase() + '.csv', visibleLetters)} className="button-secondary min-h-9 gap-2"><Download size={15}/>Ekspor CSV</button></div>
        <div className="rounded-xl border border-line bg-white p-4 shadow-sm"><div className="mb-3 flex flex-col gap-2 sm:flex-row">{searchBar('Cari nomor surat, pengirim, atau perihal...')}<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="field-control form-select min-h-10 sm:w-40"><option>Semua</option><option>Draft</option><option>Diterima</option><option>Terkirim</option></select></div><TableWrap><thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500"><tr>{['Nomor surat', 'Tanggal', 'Jenis', letterTab === 'Masuk' ? 'Pengirim' : 'Tujuan', 'Perihal', 'Status', 'Aksi'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{visibleLetters.map((item) => <tr key={item.id} className="hover:bg-slate-50/70"><td className="px-4 py-3 text-xs font-semibold text-ink">{item.number}</td><td className="px-4 py-3 whitespace-nowrap">{formatDate(item.date)}</td><td className="px-4 py-3">{item.category}</td><td className="px-4 py-3">{item.sender}</td><td className="px-4 py-3 font-medium text-ink">{item.subject}</td><td className="px-4 py-3"><StatusPill value={item.status}/></td><td className="px-4 py-3 text-right"><div className="flex justify-end gap-1"><button type="button" onClick={() => setDetail({ kind: 'letter', record: item })} className="icon-button" title="Lihat surat"><Eye size={16}/></button><button type="button" onClick={() => editRecord('letter', item)} className="icon-button" title="Edit surat"><Pencil size={16}/></button></div></td></tr>)}</tbody></TableWrap>{!visibleLetters.length && <EmptyRows/>}</div>
      </div>
    );
  }

  function renderAssets() {
    return (
      <div className="space-y-4">
        {moduleHeader('Inventaris Sarpras', 'Catat barang masuk, asal barang, lokasi, jumlah, dan kondisi alat praktik.', 'Tambah Barang', () => startCreate('asset'), BriefcaseBusiness)}
        <div className="rounded-xl border border-line bg-white p-4 shadow-sm"><div className="mb-3 flex flex-col gap-2 sm:flex-row">{searchBar('Cari kode, nama barang, atau lokasi...')}<select value={assetCategory} onChange={(event) => setAssetCategory(event.target.value)} className="field-control form-select min-h-10 sm:w-48"><option>Semua</option>{['Komputer', 'Alat praktik', 'Mesin', 'Perangkat kantor', 'Perlengkapan'].map((v) => <option key={v}>{v}</option>)}</select><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="field-control form-select min-h-10 sm:w-48"><option>Semua</option><option>Baik</option><option>Perlu Perbaikan</option><option>Rusak</option></select></div><TableWrap><thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500"><tr>{['Kode', 'Nama barang', 'Kategori', 'Lokasi', 'Tanggal masuk', 'Sumber', 'Jumlah', 'Kondisi', 'Aksi'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{visibleAssets.map((item) => <tr key={item.id} className="hover:bg-slate-50/70"><td className="px-4 py-3 text-xs font-semibold text-slate-500">{item.code}</td><td className="px-4 py-3 font-semibold text-ink">{item.name}</td><td className="px-4 py-3">{item.category}</td><td className="px-4 py-3">{item.workshop}</td><td className="px-4 py-3 whitespace-nowrap">{formatDate(item.receivedAt)}</td><td className="px-4 py-3">{item.source || '—'}</td><td className="px-4 py-3 tabular-nums">{item.quantity} {item.unit}</td><td className="px-4 py-3"><StatusPill value={item.condition}/></td><td className="px-4 py-3 text-right"><div className="flex justify-end gap-1"><button type="button" onClick={() => setDetail({ kind: 'asset', record: item })} className="icon-button" title="Detail barang"><Eye size={16}/></button><button type="button" onClick={() => editRecord('asset', item)} className="icon-button" title="Edit barang"><Pencil size={16}/></button></div></td></tr>)}</tbody></TableWrap>{!visibleAssets.length && <EmptyRows/>}</div>
      </div>
    );
  }

  function renderApplicants() {
    return (
      <div className="space-y-4">
        {moduleHeader('Verifikasi SPMB/SPMB', 'Periksa kelengkapan dokumen dan hasil verifikasi pendaftar.', 'Tambah Pendaftar', () => startCreate('applicant'), FileCheck2)}
        <div className="rounded-xl border border-line bg-white p-4 shadow-sm"><div className="mb-3 flex flex-col gap-2 sm:flex-row">{searchBar('Cari nama, nomor daftar, NISN, atau asal sekolah...')}<select value={applicantFilter} onChange={(event) => setApplicantFilter(event.target.value)} className="field-control form-select min-h-10 sm:w-52"><option>Semua</option><option>Perlu Dilengkapi</option><option>Siap Diajukan</option><option>Menunggu Persetujuan Kepala TU</option><option>Disetujui</option><option>Diterima</option><option>Ditolak</option><option>Terverifikasi</option><option>Menunggu Verifikasi</option></select></div><TableWrap><thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500"><tr>{['Nomor daftar', 'Calon siswa', 'Asal sekolah', 'Jurusan', 'Dokumen', 'Status', 'Aksi'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{visibleApplicants.map((item) => <tr key={item.id} className="hover:bg-slate-50/70"><td className="px-4 py-3 text-xs font-semibold text-slate-500">{item.id}<p className="mt-0.5 font-normal">{formatDate(item.date)}</p></td><td className="px-4 py-3 font-semibold text-ink">{item.fullName}<p className="text-xs font-normal text-muted">NISN {item.nisn}</p></td><td className="px-4 py-3">{item.origin}</td><td className="px-4 py-3">{item.major}</td><td className="px-4 py-3 text-xs">{Object.values(item.docs).filter(Boolean).length}/4 berkas{item.generatedNis && <p className="mt-0.5 font-semibold text-emerald-700">NIS {item.generatedNis}</p>}</td><td className="px-4 py-3"><StatusPill value={item.status}/></td><td className="px-4 py-3 text-right"><button type="button" onClick={() => setDetail({ kind: 'applicant', record: item })} className="button-secondary min-h-8 gap-1 px-2.5 text-xs">Verifikasi <ChevronRight size={13}/></button></td></tr>)}</tbody></TableWrap>{!visibleApplicants.length && <EmptyRows/>}</div>
      </div>
    );
  }

  async function updateStudentDocument(student, key, checked) {
    const result = await setStudentDocumentRecords((items) => {
      // Baca arsip terbaru di dalam antrean tulis. Ini mencegah dua checklist
      // yang diklik berdekatan saling menimpa perubahan satu sama lain.
      const existing = items.find((item) =>
        String(item.studentId || item.id) === String(student.id)
      );
      const next = {
        ...(existing || {}),
        id: existing?.id || student.id,
        studentId: student.id,
        nis: student.nis,
        fullName: student.fullName,
        documents: {
          ...(existing?.documents || existing?.docs || {}),
          [key]: Boolean(checked)
        },
        files: existing?.files || existing?.docFiles || {},
        updatedAt: new Date().toISOString(),
        updatedBy: user?.fullName || user?.username || ''
      };
      return existing
        ? items.map((item) => String(item.studentId || item.id) === String(student.id) ? next : item)
        : [next, ...items];
    });
    if (!result?.ok) return;
  }

  function renderStudentDocuments(archived = false) {
    const archivedStatuses = ['Nonaktif'];
    const rows = students
      .filter((item) => archived ? archivedStatuses.includes(item.status) : !archivedStatuses.includes(item.status))
      .filter((item) => [item.nis, item.nisn, item.fullName, item.className, item.major].join(' ').toLowerCase().includes(query.toLowerCase()));
    const documentRecord = (student) => {
      const entry = studentDocumentRecords.find((item) => String(item.studentId || item.id) === String(student.id)) || {};
      return {
        ...entry,
        documents: entry.documents || entry.docs || {},
        files: entry.files || entry.docFiles || {}
      };
    };
    const documentKeys = [{ key: 'kk', label: 'KK' }, { key: 'akta', label: 'Akta' }, { key: 'ijazah', label: 'Ijazah / SKL' }, { key: 'photo', label: 'Pas Foto' }];
    const title = archived ? 'Arsip Dokumen Siswa' : 'Dokumen Siswa';
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-bold text-ink">{title}</h2>
          <button type="button" onClick={() => exportRows(archived ? 'arsip-dokumen-siswa.csv' : 'dokumen-siswa.csv', rows.map((item) => ({ ...item, documentChecklist: documentRecord(item).documents || {} })))} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button>
        </div>
        {documentsError && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">{documentsError}</div>}
        <div className="rounded-xl border border-line bg-white p-4 shadow-sm">
          <div className="mb-3">{searchBar('Cari nama siswa, NIS, kelas, atau jurusan...')}</div>
          <TableWrap>
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500"><tr>{['NIS','Nama Siswa','Kelas',...documentKeys.map((item)=>item.label),'Status'].map((label) => <th key={label} className="px-4 py-3">{label}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">
              {rows.map((item) => {
                const docs = documentRecord(item).documents || {};
                return <tr key={item.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 text-xs tabular-nums text-muted">{item.nis || '—'}</td>
                  <td className="px-4 py-3 font-semibold text-ink">{item.fullName}<span className="mt-0.5 block text-xs font-normal text-muted">NISN {item.nisn || '—'}</span></td>
                  <td className="px-4 py-3">{item.className || 'Belum ditempatkan'}</td>
                  {documentKeys.map((doc) => { const file = documentRecord(item).files?.[doc.key]; return <td key={doc.key} className="px-4 py-3 text-center"><div className="flex flex-col items-center gap-1"><label className="inline-flex items-center gap-2 text-xs"><input type="checkbox" checked={Boolean(docs[doc.key])} disabled={documentsStatus !== 'ready'} onChange={(event) => updateStudentDocument(item, doc.key, event.target.checked)} className="h-4 w-4 rounded border-line text-brand-600 rz-form-checkbox"/><span>{docs[doc.key] ? 'Lengkap' : 'Belum'}</span></label>{file?.url && <a href={file.url} target="_blank" rel="noreferrer" className="text-xs font-semibold text-brand-700 underline">Buka berkas</a>}</div></td>; })}
                  <td className="px-4 py-3"><StatusPill value={item.status}/></td>
                </tr>;
              })}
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
    if (detail.kind === 'applicant') {
      const current = applicants.find((item) => item.id === record.id) || record;
      const docLabels = [{ key: 'kk', label: 'Kartu Keluarga' }, { key: 'akta', label: 'Akta Kelahiran' }, { key: 'ijazah', label: 'Ijazah / SKL' }, { key: 'photo', label: 'Pas foto' }];
      return <DetailModal title={current.fullName} subtitle={current.id + ' · Pendaftar ' + formatDate(current.date)} onClose={close} footer={<>{current.status === 'Disetujui' ? <button type="button" onClick={() => updateApplicantStatus(current, 'Diterima')} className="button-primary min-h-10 gap-2"><Check size={15}/>Tetapkan diterima</button> : current.status === 'Menunggu Persetujuan Kepala TU' ? <span className="self-center text-xs font-semibold text-amber-700">Menunggu keputusan Kepala TU</span> : current.status === 'Diterima' ? <><StatusPill value={current.status}/><button type="button" onClick={() => restoreAcceptedApplicantArchive(current)} className="button-secondary min-h-10">Pulihkan arsip dokumen</button></> : current.status === 'Ditolak' ? <StatusPill value={current.status}/> : Object.values(current.docs || {}).every(Boolean) ? <button type="button" onClick={() => submitApplicantForApproval(current)} className="button-primary min-h-10 gap-2"><Check size={15}/>{current.status === 'Perlu Dilengkapi' ? 'Ajukan Ulang ke Kepala TU' : 'Ajukan ke Kepala TU'}</button> : <span className="self-center text-xs text-amber-700">Lengkapi semua dokumen sebelum mengajukan.</span>}<button type="button" onClick={close} className="button-secondary min-h-10">Tutup</button></>}><div className="grid gap-3 sm:grid-cols-2"><DetailLine label="NISN" value={current.nisn}/><DetailLine label="NIS hasil generate" value={current.generatedNis || 'Dibuat saat diterima'}/><DetailLine label="Tempat / tanggal lahir" value={(current.birthPlace || '—') + ' / ' + formatDate(current.birthDate)}/><DetailLine label="Nama orang tua" value={(current.fatherName || '—') + ' / ' + (current.motherName || '—')}/><DetailLine label="Berkas scan" value={<div className="space-y-1">{[['kk','Kartu Keluarga'],['akta','Akta Kelahiran'],['ijazah','Ijazah / SKL'],['photo','Pas foto']].map(([key,label])=>{const file=current.docFiles?.[key];return file?.url?<a key={key} href={file.url} target="_blank" rel="noreferrer" className="block font-semibold text-brand-700 underline">{label}: {file.name}</a>:<span key={key} className="block text-muted">{label}: {file?.name||'Belum ada'}</span>;})}</div>}/><DetailLine label="Asal sekolah" value={current.origin}/><DetailLine label="Pilihan jurusan" value={current.major}/><DetailLine label="No. HP orang tua" value={current.phone}/></div><DetailLine label="Alamat" value={current.address}/><DetailLine label="Catatan Kepala TU" value={current.approvalNote}/><div className="rounded-xl border border-line p-3"><p className="mb-2 text-xs font-bold text-ink">Checklist dokumen</p><div className="space-y-2">{docLabels.map((doc) => <label key={doc.key} className="flex min-h-10 items-center gap-3 rounded-lg px-2 hover:bg-slate-50"><input type="checkbox" checked={Boolean(current.docs?.[doc.key])} disabled={doc.key === 'photo' && !current.docFiles?.photo && !current.docs?.photo} onChange={() => toggleDocument(current, doc.key)} className="h-4 w-4 rounded border-line text-brand-600 rz-form-checkbox disabled:cursor-not-allowed disabled:opacity-50"/><span className="flex-1 text-sm text-ink">{doc.label}</span>{current.docs?.[doc.key] ? <StatusPill value="Terverifikasi"/> : <StatusPill value="Perlu Dilengkapi"/>}</label>)}</div></div><DetailLine label="Status" value={<StatusPill value={current.status}/>}/></DetailModal>;
    }
    if (detail.kind === 'letter') return <DetailModal title={record.subject} subtitle={record.number} onClose={close} footer={<button type="button" onClick={() => { setDetail(null); editRecord('letter', record); }} className="button-primary min-h-10 gap-2"><Pencil size={15}/>Edit surat</button>}><DetailLine label="Tanggal" value={formatDate(record.date)}/><DetailLine label="Jenis surat" value={record.category}/><DetailLine label={record.direction === 'Masuk' ? 'Pengirim' : 'Tujuan'} value={record.sender}/><DetailLine label="Status" value={<StatusPill value={record.status}/>}/></DetailModal>;
    if (detail.kind === 'asset') return <DetailModal title={record.name} subtitle={record.code} onClose={close} footer={<button type="button" onClick={() => { setDetail(null); editRecord('asset', record); }} className="button-primary min-h-10 gap-2"><Pencil size={15}/>Edit inventaris</button>}><DetailLine label="Kategori" value={record.category}/><DetailLine label="Lokasi" value={record.workshop}/><DetailLine label="Jumlah" value={record.quantity + ' ' + record.unit}/><DetailLine label="Kondisi" value={<StatusPill value={record.condition}/>}/><DetailLine label="Pemeriksaan terakhir" value={formatDate(record.checkedAt)}/></DetailModal>;
    const item = record;
    return <DetailModal title={item.fullName} subtitle={detail.kind === 'siswa' ? 'Data siswa · ' + item.id : 'Data guru · ' + item.id} onClose={close} footer={<button type="button" onClick={() => { setDetail(null); editRecord(detail.kind, item); }} className="button-primary min-h-10 gap-2"><Pencil size={15}/>Edit data</button>}>{detail.kind === 'siswa' ? <><DetailLine label="NIS / NISN" value={item.nis + ' / ' + item.nisn}/><DetailLine label="Kelas" value={item.className}/><DetailLine label="Jurusan" value={item.major}/><DetailLine label="Jenis kelamin" value={item.gender === 'L' ? 'Laki-laki' : 'Perempuan'}/></> : <><DetailLine label="NIP / NUPTK" value={item.nip || '—'}/><DetailLine label="Jabatan / tugas" value={item.role}/><DetailLine label="Nomor HP" value={item.phone || '—'}/><DetailLine label="SK Pengangkatan" value={item.appointmentDocument?.url ? <a href={item.appointmentDocument.url} target="_blank" rel="noreferrer" className="font-semibold text-brand-700 underline">{item.appointmentDocument.name}</a> : (item.appointmentFile || '—')}/><DetailLine label="Ijazah / Sertifikat" value={item.educationDocument?.url ? <a href={item.educationDocument.url} target="_blank" rel="noreferrer" className="font-semibold text-brand-700 underline">{item.educationDocument.name}</a> : (item.educationFile || '—')}/></>}<DetailLine label="Status" value={<StatusPill value={item.status}/>}/></DetailModal>;
  }

  return (
    <div className="rz-staff-tu-page mx-auto w-full max-w-7xl space-y-5">
      <header><h1 className="text-xl font-bold tracking-tight text-ink">{selected?.title || 'Administrasi TU'}</h1></header>

      {notice && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 size={16}/>{notice}</div>}
      {[tasksError, mutationsError, lettersError, applicantsError, documentsError, booksError, attendanceError, assetsError, roomBookingsError].filter(Boolean).length > 0 && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">{[tasksError, mutationsError, lettersError, applicantsError, documentsError, booksError, attendanceError, assetsError, roomBookingsError].filter(Boolean).join(' · ')}</div>}

      {!selected ? (
        <div className="space-y-5">
          <section className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
            <StatCard label="Data siswa & guru" value={allCount} helper={students.length + ' siswa · ' + teachers.length + ' guru'} icon={Users}/>
            <StatCard label="Berkas SPMB belum lengkap" value={unfinishedApplicants} helper="Perlu pemeriksaan Staf TU" icon={FileCheck2} tone="amber"/>
            <StatCard label="Dokumen siswa aktif" value={students.filter((item) => item.status === 'Aktif').length} helper="Data induk dikelola Staf TU" icon={Archive} tone="violet"/>
            <StatCard label="Tugas belum selesai" value={tuTasks.filter((item) => !['Selesai','Dibatalkan'].includes(item.status)).length} helper="Tugas dari Kepala TU" icon={ClipboardList} tone="rose"/>
          </section>
          {unfinishedApplicants > 0 && (
            <section className="grid gap-4">
              <div className="rounded-xl border border-line bg-white p-4 shadow-sm">
                <div className="mb-3 flex items-center gap-2">
                  <ClipboardList size={18} className="text-brand-700"/>
                  <h2 className="text-sm font-bold text-ink">Perlu ditindaklanjuti</h2>
                </div>
                <QuickTask title={unfinishedApplicants + ' pendaftar perlu pemeriksaan dokumen'} description="Lengkapi checklist dokumen SPMB."/>
              </div>
            </section>
          )}
        </div>
      ) : (
        <section>
          {activeModule === 'tugas' && renderTuTasks()}
          {activeModule === 'mutasi' && renderMutations()}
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

      {modal?.kind === 'applicant' ? <ApplicantFormModal key={modal.kind + ':' + modal.mode + ':' + (modal.record?.id || 'new')} title={modal.title} fields={modal.fields} record={modal.record} onClose={() => setModal(null)} onSubmit={saveForm} submitLabel={modal.mode === 'edit' ? 'Simpan Perubahan' : 'Simpan Pendaftar'}/> : modal && <Modal key={modal.kind + ':' + modal.mode + ':' + (modal.record?.id || 'new')} title={modal.title} description="Data berhasil disimpan." fields={modal.fields} record={modal.record} onClose={() => setModal(null)} onSubmit={saveForm} submitLabel="Simpan"/>}
      {renderDetail()}
    </div>
  );
}

function DetailLine({ label, value }) {
  return <div className="flex flex-col gap-1 border-b border-line pb-3 last:border-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between"><span className="text-xs font-medium text-muted">{label}</span><span className="text-sm font-semibold text-ink sm:max-w-[65%] sm:text-right">{value || '—'}</span></div>;
}

function QuickTask({ title, description }) {
  return <div className="flex w-full items-center gap-3 rounded-xl border border-line p-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700"><ClipboardCheck size={17}/></span><span className="min-w-0 flex-1"><span className="block text-xs font-semibold text-ink">{title}</span><span className="mt-0.5 block text-xs text-muted">{description}</span></span></div>;
}
