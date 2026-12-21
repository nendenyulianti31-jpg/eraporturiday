import { useMemo, useState } from 'react';
import { useAuth } from '../AuthContext.jsx';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowLeftRight, Archive, BadgeCheck, BriefcaseBusiness, Building2, CalendarDays,
  Check, CheckCircle2, ChevronRight, ClipboardCheck, ClipboardList, Download,
  Eye, FileCheck2, FilePlus2, FileText, Filter, LayoutDashboard, Mail, Package,
  Pencil, Plus, Search, ShieldCheck, Users, XCircle
} from 'lucide-react';
import Modal from '../components/Modal.jsx';

const MODULES = [
  { id: 'master', title: 'Data Master', subtitle: 'Data siswa dan guru', icon: Users, tone: 'blue' },
  { id: 'mutasi', title: 'Mutasi Siswa', subtitle: 'Pindah masuk, pindah keluar, dan kelulusan', icon: ArrowLeftRight, tone: 'violet' },
  { id: 'surat', title: 'Surat Menyurat', subtitle: 'Surat masuk, surat keluar, dan arsip', icon: Mail, tone: 'amber' },
  { id: 'inventaris', title: 'Inventaris Bengkel', subtitle: 'Peralatan, kondisi, dan stok sarana', icon: BriefcaseBusiness, tone: 'emerald' },
  { id: 'ppdb', title: 'Verifikasi PPDB/SPMB', subtitle: 'Pendaftar, dokumen, dan hasil verifikasi', icon: FileCheck2, tone: 'rose' }
];

const INITIAL_STUDENTS = [
  { id: 'S-001', nis: '2601001', nisn: '0098123401', fullName: 'Aditya Pratama', className: 'X-RPL.1', major: 'RPL', gender: 'L', status: 'Aktif' },
  { id: 'S-002', nis: '2601002', nisn: '0098123402', fullName: 'Aulia Rahma', className: 'X-RPL.1', major: 'RPL', gender: 'P', status: 'Aktif' },
  { id: 'S-003', nis: '2502015', nisn: '0087654321', fullName: 'Bagas Saputra', className: 'XI-TKR.1', major: 'TKR', gender: 'L', status: 'Aktif' },
  { id: 'S-004', nis: '2403011', nisn: '0076543210', fullName: 'Citra Lestari', className: 'XII-TPM.1', major: 'TPM', gender: 'P', status: 'Aktif' },
  { id: 'S-005', nis: '2502022', nisn: '0087654399', fullName: 'Dimas Firmansyah', className: 'XI-RPL.1', major: 'RPL', gender: 'L', status: 'Pindah' },
  { id: 'S-006', nis: '2601006', nisn: '0098123406', fullName: 'Fitri Handayani', className: 'X-TKR.1', major: 'TKR', gender: 'P', status: 'Aktif' }
];

const INITIAL_TEACHERS = [
  { id: 'G-001', nip: '198505102010011003', fullName: 'Dra. Ratna Sari', role: 'Guru Matematika', phone: '081234567801', status: 'Aktif' },
  { id: 'G-002', nip: '198703152012121002', fullName: 'Asep Hidayat, S.Pd.', role: 'Guru Produktif RPL', phone: '081234567802', status: 'Aktif' },
  { id: 'G-003', nip: '199001202016032001', fullName: 'Dedi Kurniawan, S.T.', role: 'Guru Produktif TKR', phone: '081234567803', status: 'Aktif' },
  { id: 'G-004', nip: '198812122014042005', fullName: 'Siti Nurhaliza, S.Pd.', role: 'Guru Bahasa Indonesia', phone: '081234567804', status: 'Aktif' }
];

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
  { id: 'INV-001', code: 'RPL-KOM-001', name: 'Komputer PC', category: 'Komputer', workshop: 'Lab RPL', condition: 'Baik', quantity: 24, unit: 'Unit', checkedAt: '2026-12-02' },
  { id: 'INV-002', code: 'TKR-TOO-014', name: 'Dongkrak buaya', category: 'Alat praktik', workshop: 'Bengkel TKR', condition: 'Perlu Perbaikan', quantity: 3, unit: 'Unit', checkedAt: '2026-11-28' },
  { id: 'INV-003', code: 'TPM-MSN-008', name: 'Mesin bubut', category: 'Mesin', workshop: 'Bengkel TPM', condition: 'Baik', quantity: 2, unit: 'Unit', checkedAt: '2026-12-03' },
  { id: 'INV-004', code: 'TKR-TOO-021', name: 'Kunci momen', category: 'Alat praktik', workshop: 'Bengkel TKR', condition: 'Rusak', quantity: 1, unit: 'Unit', checkedAt: '2026-11-28' },
  { id: 'INV-005', code: 'UM-PRT-002', name: 'Printer laser', category: 'Perangkat kantor', workshop: 'Ruang TU', condition: 'Baik', quantity: 2, unit: 'Unit', checkedAt: '2026-12-01' }
];

const INITIAL_APPLICANTS = [
  { id: 'PPDB-0261', date: '2026-12-20', fullName: 'Gilang Ramadhan', nisn: '0101234501', origin: 'SMP Negeri 2 Cimahi', major: 'RPL', phone: '081223450001', address: 'Cimahi', docs: { kk: true, akta: true, ijazah: false, photo: true }, status: 'Perlu Dilengkapi' },
  { id: 'PPDB-0260', date: '2026-12-19', fullName: 'Mutiara Putri', nisn: '0101234502', origin: 'MTs Al-Hikmah', major: 'TKR', phone: '081223450002', address: 'Bandung Barat', docs: { kk: true, akta: true, ijazah: true, photo: true }, status: 'Terverifikasi' },
  { id: 'PPDB-0259', date: '2026-12-18', fullName: 'Rafi Firmansyah', nisn: '0101234503', origin: 'SMP PGRI 1 Cimahi', major: 'TPM', phone: '081223450003', address: 'Cimahi', docs: { kk: true, akta: false, ijazah: false, photo: true }, status: 'Menunggu Verifikasi' },
  { id: 'PPDB-0258', date: '2026-12-17', fullName: 'Salma Nabila', nisn: '0101234504', origin: 'SMP Negeri 5 Bandung', major: 'RPL', phone: '081223450004', address: 'Bandung', docs: { kk: true, akta: true, ijazah: true, photo: true }, status: 'Diterima' }
];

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
  'Ditolak': 'bg-rose-50 text-rose-700'
};

const MASTER_FIELDS = {
  siswa: [
    { name: 'nis', label: 'NIS', required: true },
    { name: 'nisn', label: 'NISN' },
    { name: 'fullName', label: 'Nama lengkap', required: true },
    { name: 'className', label: 'Kelas', required: true },
    { name: 'major', label: 'Jurusan', type: 'select', required: true, options: [{ value: 'RPL', label: 'RPL' }, { value: 'TKR', label: 'TKR' }, { value: 'TPM', label: 'TPM' }] },
    { name: 'gender', label: 'Jenis kelamin', type: 'select', required: true, options: [{ value: 'L', label: 'Laki-laki' }, { value: 'P', label: 'Perempuan' }] },
    { name: 'status', label: 'Status', type: 'select', options: [{ value: 'Aktif', label: 'Aktif' }, { value: 'Pindah', label: 'Pindah' }, { value: 'Lulus', label: 'Lulus' }] }
  ],
  guru: [
    { name: 'nip', label: 'NIP / NUPTK' },
    { name: 'fullName', label: 'Nama lengkap', required: true },
    { name: 'role', label: 'Jabatan / tugas', required: true },
    { name: 'phone', label: 'Nomor HP' },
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
  { name: 'workshop', label: 'Lokasi', required: true },
  { name: 'condition', label: 'Kondisi', type: 'select', options: [{ value: 'Baik', label: 'Baik' }, { value: 'Perlu Perbaikan', label: 'Perlu Perbaikan' }, { value: 'Rusak', label: 'Rusak' }] },
  { name: 'quantity', label: 'Jumlah', type: 'number', min: 0, required: true },
  { name: 'unit', label: 'Satuan', defaultValue: 'Unit' },
  { name: 'checkedAt', label: 'Tanggal pemeriksaan', type: 'date' }
];

const APPLICANT_FIELDS = [
  { name: 'date', label: 'Tanggal daftar', type: 'date', required: true },
  { name: 'fullName', label: 'Nama calon siswa', required: true },
  { name: 'nisn', label: 'NISN', required: true },
  { name: 'origin', label: 'Asal sekolah', required: true },
  { name: 'major', label: 'Pilihan jurusan', type: 'select', required: true, options: [{ value: 'RPL', label: 'RPL' }, { value: 'TKR', label: 'TKR' }, { value: 'TPM', label: 'TPM' }] },
  { name: 'phone', label: 'Nomor HP orang tua', required: true },
  { name: 'address', label: 'Alamat' },
  { name: 'kk', label: 'Kartu Keluarga diterima', type: 'checkbox', defaultValue: false },
  { name: 'akta', label: 'Akta Kelahiran diterima', type: 'checkbox', defaultValue: false },
  { name: 'ijazah', label: 'Ijazah / surat keterangan lulus diterima', type: 'checkbox', defaultValue: false },
  { name: 'photo', label: 'Pas foto diterima', type: 'checkbox', defaultValue: false }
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
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeModule = searchParams.get('module') || '';
  const selected = useMemo(() => MODULES.find((item) => item.id === activeModule), [activeModule]);
  const [students, setStudents] = useState(INITIAL_STUDENTS);
  const [teachers, setTeachers] = useState(INITIAL_TEACHERS);
  const [mutations, setMutations] = useState(INITIAL_MUTATIONS);
  const [letters, setLetters] = useState(INITIAL_LETTERS);
  const [assets, setAssets] = useState(INITIAL_ASSETS);
  const [applicants, setApplicants] = useState(INITIAL_APPLICANTS);
  const [masterTab, setMasterTab] = useState('siswa');
  const [letterTab, setLetterTab] = useState('Keluar');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua');
  const [modal, setModal] = useState(null);
  const [detail, setDetail] = useState(null);
  const [notice, setNotice] = useState('');
  const [assetCategory, setAssetCategory] = useState('Semua');
  const [applicantFilter, setApplicantFilter] = useState('Semua');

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
    const id = current.record?.id || current.prefix + '-' + String(Date.now()).slice(-5);
    const record = { ...current.record, ...values, id };
    if (current.kind === 'student') setStudents((items) => current.mode === 'edit' ? items.map((item) => item.id === id ? record : item) : [record, ...items]);
    if (current.kind === 'teacher') setTeachers((items) => current.mode === 'edit' ? items.map((item) => item.id === id ? record : item) : [record, ...items]);
    if (current.kind === 'mutation') setMutations((items) => current.mode === 'edit' ? items.map((item) => item.id === id ? record : item) : [{ ...record, status: 'Menunggu Verifikasi' }, ...items]);
    if (current.kind === 'letter') setLetters((items) => current.mode === 'edit' ? items.map((item) => item.id === id ? record : item) : [record, ...items]);
    if (current.kind === 'asset') setAssets((items) => current.mode === 'edit' ? items.map((item) => item.id === id ? record : item) : [record, ...items]);
    if (current.kind === 'applicant') {
      const applicant = { ...record, docs: { kk: Boolean(values.kk), akta: Boolean(values.akta), ijazah: Boolean(values.ijazah), photo: Boolean(values.photo) }, status: 'Menunggu Verifikasi' };
      delete applicant.kk; delete applicant.akta; delete applicant.ijazah; delete applicant.photo;
      setApplicants((items) => current.mode === 'edit' ? items.map((item) => item.id === id ? applicant : item) : [applicant, ...items]);
    }
    setModal(null);
    showNotice(current.mode === 'edit' ? 'Perubahan tersimpan pada simulasi preview.' : 'Data ditambahkan ke simulasi preview.');
  }

  function startCreate(kind) {
    const map = {
      siswa: { kind: 'student', prefix: 'S', title: 'Tambah data siswa', fields: MASTER_FIELDS.siswa },
      guru: { kind: 'teacher', prefix: 'G', title: 'Tambah data guru', fields: MASTER_FIELDS.guru },
      mutation: { kind: 'mutation', prefix: 'MTS', title: 'Catat mutasi siswa', fields: MUTATION_FIELDS },
      letter: { kind: 'letter', prefix: 'SK', title: 'Buat / catat surat', fields: LETTER_FIELDS },
      asset: { kind: 'asset', prefix: 'INV', title: 'Tambah inventaris', fields: ASSET_FIELDS },
      applicant: { kind: 'applicant', prefix: 'PPDB', title: 'Tambah pendaftar', fields: APPLICANT_FIELDS }
    };
    const config = map[kind];
    openForm({ ...config, mode: 'create', record: {} });
  }

  function editRecord(kind, record) {
    const map = {
      siswa: { kind: 'student', title: 'Edit data siswa', fields: MASTER_FIELDS.siswa, prefix: 'S' },
      guru: { kind: 'teacher', title: 'Edit data guru', fields: MASTER_FIELDS.guru, prefix: 'G' },
      mutation: { kind: 'mutation', title: 'Edit data mutasi', fields: MUTATION_FIELDS, prefix: 'MTS' },
      letter: { kind: 'letter', title: 'Edit surat', fields: LETTER_FIELDS, prefix: 'SK' },
      asset: { kind: 'asset', title: 'Edit inventaris', fields: ASSET_FIELDS, prefix: 'INV' },
      applicant: { kind: 'applicant', title: 'Edit data pendaftar', fields: APPLICANT_FIELDS, prefix: 'PPDB', record: { ...record, kk: record.docs?.kk, akta: record.docs?.akta, ijazah: record.docs?.ijazah, photo: record.docs?.photo } }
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

  function updateMutationStatus(record, status) {
    setMutations((items) => items.map((item) => item.id === record.id ? { ...item, status } : item));
    setDetail(null);
    showNotice('Status mutasi diperbarui pada simulasi preview.');
  }

  function updateApplicantStatus(record, status) {
    setApplicants((items) => items.map((item) => item.id === record.id ? { ...item, status } : item));
    setDetail(null);
    showNotice('Status pendaftar diperbarui pada simulasi preview.');
  }

  function toggleDocument(record, key) {
    setApplicants((items) => items.map((item) => {
      if (item.id !== record.id) return item;
      const docs = { ...item.docs, [key]: !item.docs?.[key] };
      const complete = Object.values(docs).every(Boolean);
      return { ...item, docs, status: complete ? 'Terverifikasi' : 'Perlu Dilengkapi' };
    }));
    setDetail((current) => current?.id === record.id ? { ...current, docs: { ...current.docs, [key]: !current.docs?.[key] } } : current);
  }

  function exportRows(filename, rows) {
    if (!rows.length) { showNotice('Tidak ada data untuk diekspor.'); return; }
    const keys = Object.keys(rows[0]);
    const quote = (value) => '"' + String(value ?? '').replace(/"/g, '""') + '"';
    const csv = [keys.join(','), ...rows.map((row) => keys.map((key) => quote(typeof row[key] === 'object' ? JSON.stringify(row[key]) : row[key])).join(','))].join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' }));
    const anchor = document.createElement('a');
    anchor.href = url; anchor.download = filename; anchor.click(); URL.revokeObjectURL(url);
    showNotice('File CSV berhasil dibuat dari data simulasi.');
  }

  function moduleHeader(title, description, buttonLabel, onAction, icon: Icon) {
    return (
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-xs font-semibold text-brand-700">MODUL TATA USAHA</p><h2 className="mt-1 text-xl font-bold tracking-tight text-ink">{title}</h2><p className="mt-1 text-sm text-muted">{description}</p></div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => openModule('')} className="button-secondary min-h-10">Ringkasan TU</button>
          {buttonLabel && <button type="button" onClick={onAction} className="button-primary min-h-10 gap-2"><Plus size={16}/>{buttonLabel}</button>}
        </div>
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
        {moduleHeader('Data Master', 'Kelola data identitas siswa dan guru.', 'Tambah ' + (masterTab === 'siswa' ? 'Siswa' : 'Guru'), () => startCreate(masterTab), Users)}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-line bg-slate-50 p-1">
            {['siswa', 'guru'].map((tab) => <button key={tab} type="button" onClick={() => { setMasterTab(tab); setQuery(''); setStatusFilter('Semua'); }} className={'rounded-lg px-4 py-2 text-xs font-semibold ' + (masterTab === tab ? 'bg-white text-brand-700 shadow-sm' : 'text-muted')}>{tab === 'siswa' ? 'Data Siswa' : 'Data Guru'}</button>)}
          </div>
          <button type="button" onClick={() => exportRows(masterTab === 'siswa' ? 'data-siswa-preview.csv' : 'data-guru-preview.csv', current)} className="button-secondary min-h-9 gap-2"><Download size={15}/>Ekspor CSV</button>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <StatCard label={masterTab === 'siswa' ? 'Total siswa' : 'Total guru'} value={total} helper="Data dalam simulasi" icon={Users}/>
          <StatCard label="Aktif" value={(masterTab === 'siswa' ? students : teachers).filter((item) => item.status === 'Aktif').length} helper="Status aktif" icon={CheckCircle2} tone="emerald"/>
          <StatCard label="Nonaktif / mutasi" value={(masterTab === 'siswa' ? students : teachers).filter((item) => item.status !== 'Aktif').length} helper="Perlu perhatian" icon={Filter} tone="amber"/>
        </div>
        <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row">{searchBar(masterTab === 'siswa' ? 'Cari nama, NIS, NISN, atau kelas...' : 'Cari nama, NIP, atau tugas...')}<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="field-control min-h-10 sm:w-40"><option>Semua</option><option>Aktif</option><option>{masterTab === 'siswa' ? 'Pindah' : 'Nonaktif'}</option>{masterTab === 'siswa' && <option>Lulus</option>}</select></div>
          <TableWrap>
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{(masterTab === 'siswa' ? ['NIS', 'Nama siswa', 'Kelas', 'Jurusan', 'Status'] : ['NIP / NUPTK', 'Nama guru', 'Jabatan / tugas', 'No. HP', 'Status']).map((label) => <th key={label} className="px-4 py-3">{label}</th>)}<th className="px-4 py-3 text-right">Aksi</th></tr></thead>
            <tbody className="divide-y divide-line">
              {current.map((item) => <tr key={item.id} className="hover:bg-slate-50/70">
                {masterTab === 'siswa' ? <><td className="px-4 py-3 text-xs font-medium tabular-nums text-slate-500">{item.nis}</td><td className="px-4 py-3 font-semibold text-ink">{item.fullName}<p className="mt-0.5 text-[11px] font-normal text-muted">NISN {item.nisn || '—'}</p></td><td className="px-4 py-3">{item.className}</td><td className="px-4 py-3">{item.major}</td><td className="px-4 py-3"><StatusPill value={item.status}/></td></> : <><td className="px-4 py-3 text-xs tabular-nums text-slate-500">{item.nip || '—'}</td><td className="px-4 py-3 font-semibold text-ink">{item.fullName}</td><td className="px-4 py-3">{item.role}</td><td className="px-4 py-3">{item.phone || '—'}</td><td className="px-4 py-3"><StatusPill value={item.status}/></td></>}
                <td className="px-4 py-3"><div className="flex justify-end gap-1"><button type="button" onClick={() => setDetail({ kind: masterTab, record: item })} className="icon-button" title="Lihat detail"><Eye size={16}/></button><button type="button" onClick={() => editRecord(masterTab, item)} className="icon-button" title="Edit"><Pencil size={16}/></button></div></td>
              </tr>)}
            </tbody>
          </TableWrap>
          {!current.length && <EmptyRows/>}
          <p className="mt-3 text-xs text-muted">Menampilkan {current.length} dari {total} data contoh.</p>
        </div>
      </div>
    );
  }

  function renderMutations() {
    return (
      <div className="space-y-4">
        {moduleHeader('Mutasi Siswa', 'Catat perpindahan siswa dan tindak lanjuti berkas administrasinya.', 'Catat Mutasi', () => startCreate('mutation'), ArrowLeftRight)}
        <div className="grid gap-3 sm:grid-cols-3"><StatCard label="Total pengajuan" value={mutations.length} helper="Mutasi dalam daftar" icon={ClipboardList}/><StatCard label="Menunggu verifikasi" value={waitingMutations} helper="Perlu ditindaklanjuti" icon={CalendarDays} tone="amber"/><StatCard label="Selesai" value={mutations.filter((item) => item.status === 'Selesai').length} helper="Sudah diproses" icon={CheckCircle2} tone="emerald"/></div>
        <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row">{searchBar('Cari nama siswa atau nomor mutasi...')}<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="field-control min-h-10 sm:w-52"><option>Semua</option><option>Menunggu Verifikasi</option><option>Selesai</option><option>Ditolak</option></select></div>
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
        <div className="grid gap-3 sm:grid-cols-3"><StatCard label="Total surat" value={letters.filter((item) => item.direction === letterTab).length} helper={'Surat ' + letterTab.toLowerCase()} icon={Mail}/><StatCard label="Draft" value={letters.filter((item) => item.direction === letterTab && item.status === 'Draft').length} helper="Belum final" icon={FileText} tone="amber"/><StatCard label={letterTab === 'Masuk' ? 'Diterima' : 'Terkirim'} value={letters.filter((item) => item.direction === letterTab && item.status === (letterTab === 'Masuk' ? 'Diterima' : 'Terkirim')).length} helper="Sudah tercatat" icon={CheckCircle2} tone="emerald"/></div>
        <div className="rounded-2xl border border-line bg-white p-4 shadow-sm"><div className="mb-3 flex flex-col gap-2 sm:flex-row">{searchBar('Cari nomor surat, pengirim, atau perihal...')}<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="field-control min-h-10 sm:w-40"><option>Semua</option><option>Draft</option><option>Diterima</option><option>Terkirim</option></select></div><TableWrap><thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{['Nomor surat', 'Tanggal', 'Jenis', letterTab === 'Masuk' ? 'Pengirim' : 'Tujuan', 'Perihal', 'Status', 'Aksi'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{visibleLetters.map((item) => <tr key={item.id} className="hover:bg-slate-50/70"><td className="px-4 py-3 text-xs font-semibold text-ink">{item.number}</td><td className="px-4 py-3 whitespace-nowrap">{formatDate(item.date)}</td><td className="px-4 py-3">{item.category}</td><td className="px-4 py-3">{item.sender}</td><td className="px-4 py-3 font-medium text-ink">{item.subject}</td><td className="px-4 py-3"><StatusPill value={item.status}/></td><td className="px-4 py-3 text-right"><div className="flex justify-end gap-1"><button type="button" onClick={() => setDetail({ kind: 'letter', record: item })} className="icon-button" title="Lihat surat"><Eye size={16}/></button><button type="button" onClick={() => editRecord('letter', item)} className="icon-button" title="Edit surat"><Pencil size={16}/></button></div></td></tr>)}</tbody></TableWrap>{!visibleLetters.length && <EmptyRows/>}</div>
      </div>
    );
  }

  function renderAssets() {
    return (
      <div className="space-y-4">
        {moduleHeader('Inventaris Bengkel', 'Catat barang, lokasi, jumlah, dan kondisi sarana praktik.', 'Tambah Barang', () => startCreate('asset'), BriefcaseBusiness)}
        <div className="grid gap-3 sm:grid-cols-3"><StatCard label="Jenis inventaris" value={assets.length} helper="Item tercatat" icon={Package}/><StatCard label="Kondisi baik" value={assets.filter((item) => item.condition === 'Baik').length} helper="Siap digunakan" icon={CheckCircle2} tone="emerald"/><StatCard label="Perlu tindakan" value={damagedAssets} helper="Perbaikan / rusak" icon={ClipboardCheck} tone="amber"/></div>
        <div className="rounded-2xl border border-line bg-white p-4 shadow-sm"><div className="mb-3 flex flex-col gap-2 sm:flex-row">{searchBar('Cari kode, nama barang, atau lokasi...')}<select value={assetCategory} onChange={(event) => setAssetCategory(event.target.value)} className="field-control min-h-10 sm:w-48"><option>Semua</option>{['Komputer', 'Alat praktik', 'Mesin', 'Perangkat kantor', 'Perlengkapan'].map((v) => <option key={v}>{v}</option>)}</select><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="field-control min-h-10 sm:w-48"><option>Semua</option><option>Baik</option><option>Perlu Perbaikan</option><option>Rusak</option></select></div><TableWrap><thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{['Kode', 'Nama barang', 'Kategori', 'Lokasi', 'Jumlah', 'Kondisi', 'Aksi'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{visibleAssets.map((item) => <tr key={item.id} className="hover:bg-slate-50/70"><td className="px-4 py-3 text-xs font-semibold text-slate-500">{item.code}</td><td className="px-4 py-3 font-semibold text-ink">{item.name}</td><td className="px-4 py-3">{item.category}</td><td className="px-4 py-3">{item.workshop}</td><td className="px-4 py-3 tabular-nums">{item.quantity} {item.unit}</td><td className="px-4 py-3"><StatusPill value={item.condition}/></td><td className="px-4 py-3 text-right"><div className="flex justify-end gap-1"><button type="button" onClick={() => setDetail({ kind: 'asset', record: item })} className="icon-button" title="Detail barang"><Eye size={16}/></button><button type="button" onClick={() => editRecord('asset', item)} className="icon-button" title="Edit barang"><Pencil size={16}/></button></div></td></tr>)}</tbody></TableWrap>{!visibleAssets.length && <EmptyRows/>}</div>
      </div>
    );
  }

  function renderApplicants() {
    return (
      <div className="space-y-4">
        {moduleHeader('Verifikasi PPDB/SPMB', 'Periksa kelengkapan dokumen dan hasil verifikasi pendaftar.', 'Tambah Pendaftar', () => startCreate('applicant'), FileCheck2)}
        <div className="grid gap-3 sm:grid-cols-3"><StatCard label="Total pendaftar" value={applicants.length} helper="Data simulasi" icon={Users}/><StatCard label="Belum lengkap" value={unfinishedApplicants} helper="Perlu pemeriksaan" icon={ClipboardCheck} tone="amber"/><StatCard label="Diterima" value={applicants.filter((item) => item.status === 'Diterima').length} helper="Hasil seleksi" icon={BadgeCheck} tone="emerald"/></div>
        <div className="rounded-2xl border border-line bg-white p-4 shadow-sm"><div className="mb-3 flex flex-col gap-2 sm:flex-row">{searchBar('Cari nama, nomor daftar, NISN, atau asal sekolah...')}<select value={applicantFilter} onChange={(event) => setApplicantFilter(event.target.value)} className="field-control min-h-10 sm:w-52"><option>Semua</option><option>Menunggu Verifikasi</option><option>Perlu Dilengkapi</option><option>Terverifikasi</option><option>Diterima</option><option>Ditolak</option></select></div><TableWrap><thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{['Nomor daftar', 'Calon siswa', 'Asal sekolah', 'Jurusan', 'Dokumen', 'Status', 'Aksi'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{visibleApplicants.map((item) => <tr key={item.id} className="hover:bg-slate-50/70"><td className="px-4 py-3 text-xs font-semibold text-slate-500">{item.id}<p className="mt-0.5 font-normal">{formatDate(item.date)}</p></td><td className="px-4 py-3 font-semibold text-ink">{item.fullName}<p className="text-[11px] font-normal text-muted">NISN {item.nisn}</p></td><td className="px-4 py-3">{item.origin}</td><td className="px-4 py-3">{item.major}</td><td className="px-4 py-3 text-xs">{Object.values(item.docs).filter(Boolean).length}/4 berkas</td><td className="px-4 py-3"><StatusPill value={item.status}/></td><td className="px-4 py-3 text-right"><button type="button" onClick={() => setDetail({ kind: 'applicant', record: item })} className="button-secondary min-h-8 gap-1 px-2.5 text-xs">Verifikasi <ChevronRight size={13}/></button></td></tr>)}</tbody></TableWrap>{!visibleApplicants.length && <EmptyRows/>}</div>
      </div>
    );
  }

  function renderDetail() {
    if (!detail) return null;
    const record = detail.record;
    const close = () => setDetail(null);
    if (detail.kind === 'mutation') return <DetailModal title={record.student} subtitle={record.id + ' · ' + record.type} onClose={close} footer={<><button type="button" onClick={() => updateMutationStatus(record, 'Ditolak')} className="button-secondary min-h-10">Tolak</button><button type="button" onClick={() => updateMutationStatus(record, 'Selesai')} className="button-primary min-h-10 gap-2"><Check size={15}/>Selesaikan</button></>}><DetailLine label="Tanggal" value={formatDate(record.date)}/><DetailLine label="NIS / Kelas" value={record.nis + ' · ' + record.className}/><DetailLine label="Sekolah tujuan / asal" value={record.destination}/><DetailLine label="Alasan" value={record.reason}/><DetailLine label="Status" value={<StatusPill value={record.status}/>}/></DetailModal>;
    if (detail.kind === 'applicant') {
      const current = applicants.find((item) => item.id === record.id) || record;
      const docLabels = [{ key: 'kk', label: 'Kartu Keluarga' }, { key: 'akta', label: 'Akta Kelahiran' }, { key: 'ijazah', label: 'Ijazah / SKL' }, { key: 'photo', label: 'Pas foto' }];
      return <DetailModal title={current.fullName} subtitle={current.id + ' · Pendaftar ' + formatDate(current.date)} onClose={close} footer={<><button type="button" onClick={() => updateApplicantStatus(current, 'Ditolak')} className="button-secondary min-h-10">Tolak</button><button type="button" onClick={() => updateApplicantStatus(current, Object.values(current.docs).every(Boolean) ? 'Diterima' : 'Perlu Dilengkapi')} className="button-primary min-h-10 gap-2"><Check size={15}/>Tetapkan hasil</button></>}><div className="grid gap-3 sm:grid-cols-2"><DetailLine label="NISN" value={current.nisn}/><DetailLine label="Asal sekolah" value={current.origin}/><DetailLine label="Pilihan jurusan" value={current.major}/><DetailLine label="No. HP orang tua" value={current.phone}/></div><DetailLine label="Alamat" value={current.address}/><div className="rounded-xl border border-line p-3"><p className="mb-2 text-xs font-bold text-ink">Checklist dokumen</p><div className="space-y-2">{docLabels.map((doc) => <label key={doc.key} className="flex min-h-10 items-center gap-3 rounded-lg px-2 hover:bg-slate-50"><input type="checkbox" checked={Boolean(current.docs?.[doc.key])} onChange={() => toggleDocument(current, doc.key)} className="h-4 w-4 rounded border-line text-brand-600"/><span className="flex-1 text-sm text-ink">{doc.label}</span>{current.docs?.[doc.key] ? <StatusPill value="Terverifikasi"/> : <StatusPill value="Perlu Dilengkapi"/>}</label>)}</div></div><DetailLine label="Status" value={<StatusPill value={current.status}/>}/></DetailModal>;
    }
    if (detail.kind === 'letter') return <DetailModal title={record.subject} subtitle={record.number} onClose={close} footer={<button type="button" onClick={() => { setDetail(null); editRecord('letter', record); }} className="button-primary min-h-10 gap-2"><Pencil size={15}/>Edit surat</button>}><DetailLine label="Tanggal" value={formatDate(record.date)}/><DetailLine label="Jenis surat" value={record.category}/><DetailLine label={record.direction === 'Masuk' ? 'Pengirim' : 'Tujuan'} value={record.sender}/><DetailLine label="Status" value={<StatusPill value={record.status}/>}/></DetailModal>;
    if (detail.kind === 'asset') return <DetailModal title={record.name} subtitle={record.code} onClose={close} footer={<button type="button" onClick={() => { setDetail(null); editRecord('asset', record); }} className="button-primary min-h-10 gap-2"><Pencil size={15}/>Edit inventaris</button>}><DetailLine label="Kategori" value={record.category}/><DetailLine label="Lokasi" value={record.workshop}/><DetailLine label="Jumlah" value={record.quantity + ' ' + record.unit}/><DetailLine label="Kondisi" value={<StatusPill value={record.condition}/>}/><DetailLine label="Pemeriksaan terakhir" value={formatDate(record.checkedAt)}/></DetailModal>;
    const item = record;
    return <DetailModal title={item.fullName} subtitle={detail.kind === 'siswa' ? 'Data siswa · ' + item.id : 'Data guru · ' + item.id} onClose={close} footer={<button type="button" onClick={() => { setDetail(null); editRecord(detail.kind, item); }} className="button-primary min-h-10 gap-2"><Pencil size={15}/>Edit data</button>}>{detail.kind === 'siswa' ? <><DetailLine label="NIS / NISN" value={item.nis + ' / ' + item.nisn}/><DetailLine label="Kelas" value={item.className}/><DetailLine label="Jurusan" value={item.major}/><DetailLine label="Jenis kelamin" value={item.gender === 'L' ? 'Laki-laki' : 'Perempuan'}/></> : <><DetailLine label="NIP / NUPTK" value={item.nip || '—'}/><DetailLine label="Jabatan / tugas" value={item.role}/><DetailLine label="Nomor HP" value={item.phone || '—'}/></>}<DetailLine label="Status" value={<StatusPill value={item.status}/>}/></DetailModal>;
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-xs font-semibold text-brand-700">TATA USAHA</p><h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">{selected?.title || 'Administrasi TU'}</h1><p className="mt-1 text-sm text-muted">{selected?.subtitle || 'Pusat layanan administrasi sekolah.'}</p></div>
        {selected && <button type="button" onClick={() => openModule('')} className="button-secondary min-h-10 self-start">Kembali ke ringkasan</button>}
      </header>

      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900">
        <strong>Mode preview.</strong> Semua data dan perubahan pada halaman ini adalah simulasi di browser. Tidak ada data Google Sheets yang dibaca atau diubah.
      </div>

      {notice && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 size={16}/>{notice}</div>}

      {!selected ? (
        <div className="space-y-5">
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Data siswa & guru" value={allCount} helper={students.length + ' siswa · ' + teachers.length + ' guru'} icon={Users}/>
            <StatCard label="Mutasi menunggu" value={waitingMutations} helper="Perlu verifikasi TU" icon={ArrowLeftRight} tone="amber"/>
            <StatCard label="Surat dalam draft" value={draftLetters} helper="Belum final / terkirim" icon={Mail} tone="violet"/>
            <StatCard label="Inventaris perlu tindakan" value={damagedAssets} helper="Perbaikan atau rusak" icon={Package} tone="rose"/>
          </section>
          <section>
            <div className="mb-3 flex items-center justify-between gap-2"><div><h2 className="text-base font-bold text-ink">Modul Tata Usaha</h2><p className="mt-1 text-xs text-muted">Pilih modul untuk melihat fungsi dan alur kerjanya.</p></div><span className="rounded-full bg-brand-50 px-3 py-1.5 text-[11px] font-semibold text-brand-700">5 modul</span></div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {MODULES.map((item) => { const Icon = item.icon; return <button key={item.id} type="button" onClick={() => openModule(item.id)} className="group flex min-h-36 items-start gap-3 rounded-2xl border border-line bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><Icon size={20}/></span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-ink">{item.title}</span><span className="mt-1 block text-xs leading-5 text-muted">{item.subtitle}</span><span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-700">Buka modul <ChevronRight size={14}/></span></span></button>; })}
            </div>
          </section>
          <section className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-line bg-white p-4 shadow-sm"><div className="mb-3 flex items-center gap-2"><ClipboardList size={18} className="text-brand-700"/><h2 className="text-sm font-bold text-ink">Perlu ditindaklanjuti</h2></div><div className="space-y-3">{waitingMutations > 0 && <QuickTask title={waitingMutations + ' pengajuan mutasi menunggu verifikasi'} description="Periksa berkas dan tentukan hasil proses." onClick={() => openModule('mutasi')}/>} {unfinishedApplicants > 0 && <QuickTask title={unfinishedApplicants + ' pendaftar perlu pemeriksaan dokumen'} description="Lengkapi checklist dokumen PPDB/SPMB." onClick={() => openModule('ppdb')}/>} {damagedAssets > 0 && <QuickTask title={damagedAssets + ' inventaris perlu tindakan'} description="Tinjau kondisi sarana bengkel." onClick={() => openModule('inventaris')}/>}</div></div>
            <div className="rounded-2xl border border-line bg-white p-4 shadow-sm"><div className="mb-3 flex items-center gap-2"><LayoutDashboard size={18} className="text-brand-700"/><h2 className="text-sm font-bold text-ink">Fungsi yang tersedia di preview</h2></div><div className="grid gap-2 sm:grid-cols-2">{['Tambah dan edit data contoh', 'Pencarian dan filter tabel', 'Lihat detail setiap catatan', 'Proses status mutasi', 'Checklist dokumen PPDB', 'Ekspor tabel ke CSV'].map((x) => <div key={x} className="flex items-center gap-2 text-xs text-slate-600"><CheckCircle2 size={15} className="shrink-0 text-emerald-600"/>{x}</div>)}</div></div>
          </section>
        </div>
      ) : (
        <section>
          {activeModule === 'master' && renderMaster()}
          {activeModule === 'mutasi' && renderMutations()}
          {activeModule === 'surat' && renderLetters()}
          {activeModule === 'inventaris' && renderAssets()}
          {activeModule === 'ppdb' && renderApplicants()}
        </section>
      )}

      {modal && <Modal key={modal.kind + ':' + modal.mode + ':' + (modal.record?.id || 'new')} title={modal.title} description="Data contoh untuk simulasi preview." fields={modal.fields} record={modal.record} onClose={() => setModal(null)} onSubmit={saveForm} submitLabel="Simpan simulasi"/>}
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
