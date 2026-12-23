import { useMemo, useState } from 'react';
import { useAuth } from '../AuthContext.jsx';
import { useSearchParams } from 'react-router-dom';
import Modal from '../components/Modal.jsx';
import {
  Award, CheckCircle2, ChevronDown, ChevronUp, ClipboardList, Download,
  FilePenLine, Plus, Search, ShieldAlert, UserRoundCheck
} from 'lucide-react';

const MODULES = [
  { id: 'pembinaan', title: 'Catatan Pembinaan', icon: UserRoundCheck },
  { id: 'konseling', title: 'Riwayat Konseling (Rahasia)', icon: ClipboardList },
  { id: 'poin', title: 'Poin Pelanggaran & Prestasi', icon: Award },
  { id: 'peringatan', title: 'Rekomendasi Peringatan', icon: FilePenLine }
];

const STORE_KEY = 'erapor.preview.guruBK.v1';

const INITIAL_GUIDANCE = [
  { id: 'BK-PB-001', date: '2026-12-18', student: 'Rafi Maulana', nis: '26018', className: 'X-RPL.1', category: 'Kedisiplinan', reason: 'Perlu pembiasaan hadir tepat waktu', action: 'Kesepakatan target kehadiran dan evaluasi mingguan', status: 'Dalam Pembinaan', nextDate: '2026-12-28' },
  { id: 'BK-PB-002', date: '2026-12-17', student: 'Nadia Putri', nis: '25027', className: 'XI-RPL.1', category: 'Karier', reason: 'Eksplorasi pilihan pendidikan setelah lulus', action: 'Pemetaan minat dan informasi jalur pendidikan', status: 'Perlu Tindak Lanjut', nextDate: '2027-01-08' },
  { id: 'BK-PB-003', date: '2026-12-15', student: 'Fajar Ramadhan', nis: '25011', className: 'XI-TPM.1', category: 'Akademik', reason: 'Strategi belajar untuk mata pelajaran produktif', action: 'Rencana belajar mandiri dan koordinasi seperlunya', status: 'Selesai', nextDate: '' }
];

const INITIAL_COUNSELING = [
  { id: 'BK-KS-001', date: '2026-12-18', student: 'Dinda Lestari', nis: '26024', className: 'X-TKR.1', sessionType: 'Individu', topic: 'Adaptasi belajar', privateNote: 'Siswa telah menyampaikan kendala belajar dan menyepakati langkah tindak lanjut.', followUp: 'Pemantauan perkembangan belajar', nextDate: '2027-01-05', status: 'Tindak Lanjut Terjadwal' },
  { id: 'BK-KS-002', date: '2026-12-16', student: 'Bagas Pratama', nis: '26032', className: 'X-TKR.1', sessionType: 'Individu', topic: 'Perencanaan karier', privateNote: 'Diskusi minat, kekuatan, dan pilihan bidang kerja.', followUp: 'Inventori minat dan bakat', nextDate: '2027-01-12', status: 'Berjalan' }
];

const INITIAL_POINTS = [
  { id: 'BK-PT-001', date: '2026-12-18', student: 'Rafi Maulana', nis: '26018', className: 'X-RPL.1', kind: 'Pelanggaran', category: 'Terlambat', points: 5, source: 'Catatan Kesiswaan', note: 'Tercatat pada rekap kedisiplinan.' },
  { id: 'BK-PT-002', date: '2026-12-17', student: 'Dinda Lestari', nis: '26024', className: 'X-TKR.1', kind: 'Prestasi', category: 'Kehadiran penuh', points: 5, source: 'Wali Kelas', note: 'Rekap kedisiplinan kelas.' },
  { id: 'BK-PT-003', date: '2026-12-16', student: 'Fajar Ramadhan', nis: '25011', className: 'XI-TPM.1', kind: 'Pelanggaran', category: 'Tidak mengikuti kegiatan tanpa keterangan', points: 8, source: 'Catatan Kesiswaan', note: 'Perlu ditinjau bersama wali kelas.' }
];

const INITIAL_WARNINGS = [
  { id: 'BK-SP-001', letterNo: 'BK-RKM-001', date: '2026-12-18', student: 'Rafi Maulana', nis: '26018', className: 'X-RPL.1', level: 'Peringatan I', reason: 'Akumulasi catatan kedisiplinan', recommendation: 'Pembinaan lanjutan dan komunikasi dengan wali kelas', status: 'Menunggu Persetujuan Waka Kesiswaan' },
  { id: 'BK-SP-002', letterNo: 'BK-RKM-002', date: '2026-12-10', student: 'Fajar Ramadhan', nis: '25011', className: 'XI-TPM.1', level: 'Teguran Tertulis', reason: 'Ketidakhadiran tanpa keterangan', recommendation: 'Pemantauan kehadiran bersama wali kelas', status: 'Disampaikan' }
];

const GUIDANCE_FIELDS = [
  { name: 'date', label: 'Tanggal pembinaan', type: 'date', required: true },
  { name: 'student', label: 'Nama siswa', required: true },
  { name: 'nis', label: 'NIS', required: true },
  { name: 'className', label: 'Kelas', required: true },
  { name: 'category', label: 'Bidang pembinaan', type: 'select', required: true, options: ['Akademik', 'Kedisiplinan', 'Karier', 'Sosial', 'Pengembangan Diri', 'Lainnya'].map((value) => ({ value, label: value })) },
  { name: 'reason', label: 'Tujuan / alasan pembinaan', type: 'textarea', required: true },
  { name: 'action', label: 'Langkah pembinaan / kesepakatan', type: 'textarea', required: true },
  { name: 'status', label: 'Status', type: 'select', required: true, options: ['Perlu Tindak Lanjut', 'Dalam Pembinaan', 'Selesai'].map((value) => ({ value, label: value })) },
  { name: 'nextDate', label: 'Jadwal tindak lanjut', type: 'date' }
];

const COUNSELING_FIELDS = [
  { name: 'date', label: 'Tanggal konseling', type: 'date', required: true },
  { name: 'student', label: 'Nama siswa', required: true },
  { name: 'nis', label: 'NIS', required: true },
  { name: 'className', label: 'Kelas', required: true },
  { name: 'sessionType', label: 'Jenis layanan', type: 'select', required: true, options: ['Individu', 'Kelompok', 'Konsultasi Wali Kelas', 'Konsultasi Orang Tua'].map((value) => ({ value, label: value })) },
  { name: 'topic', label: 'Topik umum', type: 'select', required: true, options: ['Akademik', 'Kedisiplinan', 'Karier', 'Relasi Sosial', 'Pengembangan Diri', 'Lainnya'].map((value) => ({ value, label: value })) },
  { name: 'privateNote', label: 'Catatan konseling rahasia (akses Guru BK)', type: 'textarea', required: true },
  { name: 'followUp', label: 'Tindak lanjut', type: 'textarea', required: true },
  { name: 'nextDate', label: 'Jadwal konseling berikutnya', type: 'date' },
  { name: 'status', label: 'Status layanan', type: 'select', required: true, options: ['Berjalan', 'Tindak Lanjut Terjadwal', 'Selesai'].map((value) => ({ value, label: value })) }
];

const POINT_FIELDS = [
  { name: 'date', label: 'Tanggal', type: 'date', required: true },
  { name: 'student', label: 'Nama siswa', required: true },
  { name: 'nis', label: 'NIS', required: true },
  { name: 'className', label: 'Kelas', required: true },
  { name: 'kind', label: 'Jenis catatan', type: 'select', required: true, options: ['Pelanggaran', 'Prestasi'].map((value) => ({ value, label: value })) },
  { name: 'category', label: 'Kategori / kejadian', required: true },
  { name: 'points', label: 'Jumlah poin', type: 'number', min: 0, max: 100, required: true },
  { name: 'source', label: 'Sumber data', type: 'select', required: true, options: ['Catatan Kesiswaan', 'Wali Kelas', 'Guru Mapel', 'Pembina Ekstrakurikuler', 'Lainnya'].map((value) => ({ value, label: value })) },
  { name: 'note', label: 'Keterangan', type: 'textarea' }
];

const WARNING_FIELDS = [
  { name: 'letterNo', label: 'Nomor rekomendasi internal', required: true },
  { name: 'date', label: 'Tanggal surat', type: 'date', required: true },
  { name: 'student', label: 'Nama siswa', required: true },
  { name: 'nis', label: 'NIS', required: true },
  { name: 'className', label: 'Kelas', required: true },
  { name: 'level', label: 'Jenis surat', type: 'select', required: true, options: ['Teguran Tertulis', 'Peringatan I', 'Peringatan II', 'Peringatan III'].map((value) => ({ value, label: value })) },
  { name: 'reason', label: 'Dasar / alasan surat', type: 'textarea', required: true },
  { name: 'recommendation', label: 'Rekomendasi pembinaan', type: 'textarea', required: true },
];

function loadStore() {
  if (typeof window === 'undefined') return null;
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORE_KEY) || 'null');
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function saveStore(value) {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent('siakad:bk-recommendations-updated'));
  }
}

function dateLabel(value) {
  if (!value) return '—';
  const date = new Date(value + 'T00:00:00');
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}

function Status({ value }) {
  const tone = ['Selesai', 'Disampaikan', 'Disetujui'].includes(value)
    ? 'bg-emerald-50 text-emerald-700'
    : ['Perlu Tindak Lanjut', 'Dalam Pembinaan', 'Berjalan', 'Tindak Lanjut Terjadwal', 'Menunggu Persetujuan Waka Kesiswaan', 'Draft'].includes(value)
      ? 'bg-amber-50 text-amber-800'
      : ['Dibatalkan'].includes(value)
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

function EmptyRow({ colSpan, children }) {
  return <tr><td colSpan={colSpan} className="px-4 py-10 text-center text-xs text-muted">{children || 'Tidak ada data yang sesuai.'}</td></tr>;
}

export default function GuruBKPage() {
  const { user } = useAuth();
  const isAdminPreview = user?.roles?.includes('ADMIN') === true;
  const [searchParams, setSearchParams] = useSearchParams();
  const activeModule = searchParams.get('module') || 'pembinaan';
  const selected = useMemo(() => MODULES.find((item) => item.id === activeModule), [activeModule]);
  const stored = useMemo(() => loadStore(), []);
  const [guidance, setGuidance] = useState(stored?.guidance || INITIAL_GUIDANCE);
  const [counseling, setCounseling] = useState(stored?.counseling || INITIAL_COUNSELING);
  const [points, setPoints] = useState(stored?.points || INITIAL_POINTS);
  const [warnings, setWarnings] = useState(stored?.warnings || INITIAL_WARNINGS);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua Status');
  const [sort, setSort] = useState({ key: 'date', direction: 'desc' });
  const [modal, setModal] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const refreshRecommendations = () => {
      const latest = loadStore();
      if (Array.isArray(latest?.warnings)) setWarnings(latest.warnings);
    };
    window.addEventListener('storage', refreshRecommendations);
    window.addEventListener('siakad:bk-recommendations-updated', refreshRecommendations);
    return () => {
      window.removeEventListener('storage', refreshRecommendations);
      window.removeEventListener('siakad:bk-recommendations-updated', refreshRecommendations);
    };
  }, []);

  function persist(next) {
    saveStore(next);
  }

  function notify(message) {
    setNotice(message);
    window.setTimeout(() => setNotice(''), 2800);
  }

  function setModule(id) {
    const next = new URLSearchParams(searchParams);
    if (id) next.set('module', id);
    else next.delete('module');
    setSearchParams(next);
    setQuery('');
    setStatusFilter('Semua Status');
    setSort({ key: 'date', direction: 'desc' });
    setNotice('');
  }

  function toggleSort(key) {
    setSort((current) => ({ key, direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc' }));
  }

  function filterRows(rows, searchable, statusValue = (item) => item.status) {
    const term = query.trim().toLowerCase();
    return [...rows].filter((item) =>
      searchable(item).toLowerCase().includes(term) &&
      (statusFilter === 'Semua Status' || statusValue(item) === statusFilter)
    ).sort((a, b) => {
      const left = a[sort.key] ?? '';
      const right = b[sort.key] ?? '';
      const result = typeof left === 'number' && typeof right === 'number'
        ? left - right
        : String(left).localeCompare(String(right), 'id', { numeric: true, sensitivity: 'base' });
      return sort.direction === 'asc' ? result : -result;
    });
  }

  const filteredGuidance = useMemo(() => filterRows(guidance, (item) => [item.student, item.nis, item.className, item.category, item.reason, item.action].join(' ')), [guidance, query, statusFilter, sort]);
  const filteredCounseling = useMemo(() => filterRows(counseling, (item) => [item.student, item.nis, item.className, item.sessionType, item.topic, item.followUp].join(' ')), [counseling, query, statusFilter, sort]);
  const filteredPoints = useMemo(() => filterRows(points, (item) => [item.student, item.nis, item.className, item.kind, item.category, item.source].join(' '), (item) => item.kind), [points, query, statusFilter, sort]);
  const filteredWarnings = useMemo(() => filterRows(warnings, (item) => [item.letterNo, item.student, item.nis, item.className, item.level, item.reason].join(' ')), [warnings, query, statusFilter, sort]);

  const stats = {
    activeGuidance: guidance.filter((item) => item.status !== 'Selesai').length,
    scheduledCounseling: counseling.filter((item) => item.status === 'Tindak Lanjut Terjadwal').length,
    pointsRecorded: points.length,
    waitingWarnings: warnings.filter((item) => item.status === 'Menunggu Persetujuan Waka Kesiswaan').length
  };

  function openCreate(kind) {
    setEditingId(null);
    const today = new Date().toISOString().slice(0, 10);
    const configs = {
      guidance: { title: 'Tambah catatan pembinaan', fields: GUIDANCE_FIELDS, record: { date: today, student: '', nis: '', className: '', category: 'Akademik', reason: '', action: '', status: 'Perlu Tindak Lanjut', nextDate: '' } },
      counseling: { title: 'Tambah riwayat konseling rahasia', fields: COUNSELING_FIELDS, record: { date: today, student: '', nis: '', className: '', sessionType: 'Individu', topic: 'Akademik', privateNote: '', followUp: '', nextDate: '', status: 'Berjalan' } },
      point: { title: 'Catat poin pelanggaran / prestasi', fields: POINT_FIELDS, record: { date: today, student: '', nis: '', className: '', kind: 'Pelanggaran', category: '', points: 0, source: 'Catatan Kesiswaan', note: '' } },
      warning: { title: 'Buat rekomendasi peringatan', fields: WARNING_FIELDS, record: { letterNo: '', date: today, student: '', nis: '', className: '', level: 'Teguran Tertulis', reason: '', recommendation: '', status: 'Draft' } }
    };
    if (configs[kind]) setModal({ kind, ...configs[kind] });
  }

  function openEdit(kind, record) {
    setEditingId(record.id);
    const configs = {
      guidance: { title: 'Edit catatan pembinaan', fields: GUIDANCE_FIELDS },
      counseling: { title: 'Edit riwayat konseling rahasia', fields: COUNSELING_FIELDS },
      point: { title: 'Edit catatan poin', fields: POINT_FIELDS },
      warning: { title: 'Edit rekomendasi peringatan', fields: WARNING_FIELDS }
    };
    setModal({ kind, ...configs[kind], record: { ...record } });
  }

  async function saveModal(values) {
    const clean = { ...values };
    const requiredText = (key) => String(clean[key] ?? '').trim();
    if (modal.kind === 'guidance') {
      if (!requiredText('student') || !requiredText('nis') || !requiredText('className') || !requiredText('reason') || !requiredText('action') || !clean.date) throw new Error('Lengkapi identitas siswa, tanggal, alasan, dan langkah pembinaan.');
      clean.student = requiredText('student');
      clean.nis = requiredText('nis');
      clean.className = requiredText('className');
    } else if (modal.kind === 'counseling') {
      if (!requiredText('student') || !requiredText('nis') || !requiredText('className') || !requiredText('privateNote') || !requiredText('followUp') || !clean.date) throw new Error('Lengkapi identitas siswa, tanggal, catatan rahasia, dan tindak lanjut.');
      clean.student = requiredText('student');
      clean.nis = requiredText('nis');
      clean.className = requiredText('className');
    } else if (modal.kind === 'point') {
      if (!requiredText('student') || !requiredText('nis') || !requiredText('className') || !requiredText('category') || Number(clean.points) < 0) throw new Error('Lengkapi identitas siswa, kategori, dan jumlah poin yang valid.');
      clean.points = Number(clean.points);
    } else if (modal.kind === 'warning') {
      if (!requiredText('letterNo') || !requiredText('student') || !requiredText('nis') || !requiredText('className') || !requiredText('reason') || !requiredText('recommendation') || !clean.date) throw new Error('Lengkapi nomor rekomendasi internal, identitas siswa, tanggal, dasar, dan rekomendasi.');
      if (warnings.some((item) => item.id !== editingId && item.letterNo.toLowerCase() === requiredText('letterNo').toLowerCase())) throw new Error('Nomor rekomendasi sudah digunakan.');
      clean.letterNo = requiredText('letterNo');
      clean.status = editingId ? (warnings.find((item) => item.id === editingId)?.status || 'Draft') : 'Draft';
    }

    const stateMap = {
      guidance: [guidance, setGuidance, 'BK-PB'],
      counseling: [counseling, setCounseling, 'BK-KS'],
      point: [points, setPoints, 'BK-PT'],
      warning: [warnings, setWarnings, 'BK-SP']
    };
    const [current, setter, prefix] = stateMap[modal.kind];
    const record = { ...clean, id: editingId || prefix + '-' + String(Date.now()).slice(-5) };
    const next = editingId
      ? current.map((item) => item.id === editingId ? record : item)
      : [record, ...current];
    setter(next);
    const allNext = {
      guidance: modal.kind === 'guidance' ? next : guidance,
      counseling: modal.kind === 'counseling' ? next : counseling,
      points: modal.kind === 'point' ? next : points,
      warnings: modal.kind === 'warning' ? next : warnings
    };
    persist(allNext);
    notify('Data disimpan pada simulasi preview Guru BK.');
    setModal(null);
    setEditingId(null);
  }

  function exportCsv(filename, rows) {
    if (!rows.length) { notify('Tidak ada data untuk diekspor.'); return; }
    const columns = Object.keys(rows[0]);
    const csv = [columns.join(','), ...rows.map((row) => columns.map((key) => '"' + String(row[key] ?? '').replace(/"/g, '""') + '"').join(','))].join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
    notify('CSV dibuat dari simulasi preview.');
  }

  function tools(placeholder, options = []) {
    return (
      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="relative min-w-0 flex-1"><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={placeholder} className="field-control min-h-10 w-full pl-9 text-xs"/></label>
        {options.length > 0 && <select aria-label="Filter status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="field-control min-h-10 sm:w-64"><option>Semua Status</option>{options.map((value) => <option key={value}>{value}</option>)}</select>}
      </div>
    );
  }

  function renderDashboard() {
    return (
      <div className="space-y-5">
        <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {[
            ['Pembinaan berjalan', stats.activeGuidance, 'Catatan yang belum selesai', UserRoundCheck],
            ['Konseling terjadwal', stats.scheduledCounseling, 'Tindak lanjut yang dijadwalkan', ClipboardList],
            ['Poin tercatat', stats.pointsRecorded, 'Pelanggaran dan prestasi', Award],
            ['Surat menunggu', stats.waitingWarnings, 'Menunggu persetujuan Waka Kesiswaan', FilePenLine]
          ].map(([label,value,hint,Icon]) => <div key={label} className="rounded-xl border border-line bg-white p-4"><div className="flex items-start justify-between gap-2"><span className="text-xs text-muted">{label}</span><span className="rounded-lg bg-slate-50 p-2 text-brand-700"><Icon size={17}/></span></div><div className="mt-2 text-2xl font-bold tabular-nums text-ink">{value}</div><p className="mt-1 text-[10px] text-muted">{hint}</p></div>)}
        </section>
        <section className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs leading-5 text-amber-950">
          <strong>Privasi peserta didik:</strong> Riwayat konseling bersifat rahasia dan hanya untuk Guru BK yang berwenang. Ringkasan dashboard tidak menampilkan isi catatan konseling.
        </section>
        <section className="space-y-2">
          <h2 className="text-sm font-bold text-ink">Pembinaan yang perlu ditindaklanjuti</h2>
          <DataTable label="Pembinaan yang perlu ditindaklanjuti" minWidth="860px">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">Tanggal</th><th className="px-3 py-3">Peserta Didik</th><th className="px-3 py-3">Kelas</th><th className="px-3 py-3">Bidang</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Aksi</th></tr></thead>
            <tbody className="divide-y divide-line">{guidance.filter((item) => item.status !== 'Selesai').map((item)=><tr key={item.id}><td className="whitespace-nowrap px-3 py-3">{dateLabel(item.date)}</td><td className="px-3 py-3 font-semibold text-ink">{item.student}</td><td className="px-3 py-3">{item.className}</td><td className="px-3 py-3">{item.category}</td><td className="px-3 py-3"><Status value={item.status}/></td><td className="px-3 py-3"><button type="button" onClick={() => setModule('pembinaan')} className="font-semibold text-brand-700 hover:underline">Buka catatan</button></td></tr>)}{!guidance.some((item) => item.status !== 'Selesai') && <EmptyRow colSpan={6}>Tidak ada tindak lanjut tertunda.</EmptyRow>}</tbody>
          </DataTable>
        </section>
      </div>
    );
  }

  function renderGuidance() {
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="text-base font-bold text-ink">Catatan Pembinaan</h2><p className="mt-1 text-xs text-muted">Rekam tujuan pembinaan, kesepakatan, dan jadwal tindak lanjut siswa.</p></div>
          <div className="flex gap-2"><button type="button" onClick={() => exportCsv('catatan-pembinaan-preview.csv', filteredGuidance)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button><button type="button" onClick={() => openCreate('guidance')} className="button-primary min-h-10 gap-2"><Plus size={15}/>Tambah Pembinaan</button></div>
        </div>
        {tools('Cari nama siswa, NIS, kelas, atau bidang pembinaan...', ['Perlu Tindak Lanjut', 'Dalam Pembinaan', 'Selesai'])}
        <DataTable label="Tabel catatan pembinaan" minWidth="1120px">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">No.</th><th className="px-3 py-3"><SortButton label="Tanggal" column="date" sort={sort} onSort={toggleSort}/></th><th className="px-3 py-3">Peserta Didik</th><th className="px-3 py-3">NIS / Kelas</th><th className="px-3 py-3">Bidang</th><th className="px-3 py-3">Tujuan Pembinaan</th><th className="px-3 py-3">Tindak Lanjut</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Aksi</th></tr></thead>
          <tbody className="divide-y divide-line">{filteredGuidance.map((item,index)=><tr key={item.id} className="align-top hover:bg-slate-50/70"><td className="px-3 py-3 text-muted">{index+1}</td><td className="px-3 py-3 whitespace-nowrap">{dateLabel(item.date)}</td><td className="px-3 py-3 font-semibold text-ink">{item.student}</td><td className="px-3 py-3">{item.nis}<span className="block text-[10px] text-muted">{item.className}</span></td><td className="px-3 py-3">{item.category}</td><td className="max-w-[220px] whitespace-normal px-3 py-3">{item.reason}</td><td className="max-w-[240px] whitespace-normal px-3 py-3">{item.action}<span className="mt-1 block text-[10px] text-muted">Jadwal: {dateLabel(item.nextDate)}</span></td><td className="px-3 py-3"><Status value={item.status}/></td><td className="px-3 py-3"><button type="button" onClick={() => openEdit('guidance',item)} className="font-semibold text-brand-700 hover:underline">Edit</button></td></tr>)}{!filteredGuidance.length&&<EmptyRow colSpan={9}>Catatan pembinaan tidak ditemukan.</EmptyRow>}</tbody>
        </DataTable>
      </div>
    );
  }

  function renderCounseling() {
    return (
      <div className="space-y-4">
        <section className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs leading-5 text-amber-950">
          <strong>RAHASIA — Guru BK.</strong> Menu ini berisi catatan konseling pribadi. Jangan membagikan layar, mengekspor, atau mencetak data di tempat umum. Pada preview, data hanya tersimpan di browser ini dan belum memiliki perlindungan server.
        </section>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="text-base font-bold text-ink">Riwayat Konseling Rahasia</h2><p className="mt-1 text-xs text-muted">Riwayat layanan dan tindak lanjut; rincian pribadi hanya dibuka pada akun Guru BK.</p></div>
          <button type="button" onClick={() => openCreate('counseling')} className="button-primary min-h-10 gap-2"><Plus size={15}/>Catat Sesi Konseling</button>
        </div>
        {tools('Cari nama siswa, NIS, kelas, topik umum...', ['Berjalan', 'Tindak Lanjut Terjadwal', 'Selesai'])}
        <DataTable label="Tabel riwayat konseling rahasia" minWidth="1020px">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">No.</th><th className="px-3 py-3">Tanggal</th><th className="px-3 py-3">Peserta Didik</th><th className="px-3 py-3">NIS / Kelas</th><th className="px-3 py-3">Jenis Layanan</th><th className="px-3 py-3">Topik Umum</th><th className="px-3 py-3">Tindak Lanjut</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Aksi</th></tr></thead>
          <tbody className="divide-y divide-line">{filteredCounseling.map((item,index)=><tr key={item.id} className="align-top hover:bg-slate-50/70"><td className="px-3 py-3 text-muted">{index+1}</td><td className="px-3 py-3 whitespace-nowrap">{dateLabel(item.date)}</td><td className="px-3 py-3 font-semibold text-ink">{item.student}</td><td className="px-3 py-3">{item.nis}<span className="block text-[10px] text-muted">{item.className}</span></td><td className="px-3 py-3">{item.sessionType}</td><td className="px-3 py-3">{item.topic}</td><td className="max-w-[200px] whitespace-normal px-3 py-3">{item.followUp}<span className="mt-1 block text-[10px] text-muted">Jadwal: {dateLabel(item.nextDate)}</span></td><td className="px-3 py-3"><Status value={item.status}/></td><td className="px-3 py-3"><button type="button" onClick={() => openEdit('counseling',item)} className="font-semibold text-brand-700 hover:underline">Buka / Edit</button></td></tr>)}{!filteredCounseling.length&&<EmptyRow colSpan={9}>Riwayat konseling tidak ditemukan.</EmptyRow>}</tbody>
        </DataTable>
      </div>
    );
  }

  function renderPoints() {
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="text-base font-bold text-ink">Poin Pelanggaran & Prestasi</h2><p className="mt-1 text-xs text-muted">Rekap catatan poin dari Kesiswaan, Wali Kelas, Guru Mapel, dan pembina kegiatan. Data ini belum tersinkron otomatis.</p></div>
          <div className="flex gap-2"><button type="button" onClick={() => exportCsv('poin-pelanggaran-prestasi-preview.csv',filteredPoints)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button><button type="button" onClick={() => openCreate('point')} className="button-primary min-h-10 gap-2"><Plus size={15}/>Tambah Catatan</button></div>
        </div>
        {tools('Cari siswa, NIS, kelas, kategori, atau sumber...', ['Pelanggaran', 'Prestasi'])}
        <DataTable label="Tabel poin pelanggaran dan prestasi" minWidth="1050px">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">No.</th><th className="px-3 py-3">Tanggal</th><th className="px-3 py-3">Peserta Didik</th><th className="px-3 py-3">NIS / Kelas</th><th className="px-3 py-3">Jenis</th><th className="px-3 py-3">Kategori</th><th className="px-3 py-3">Poin</th><th className="px-3 py-3">Sumber</th><th className="px-3 py-3">Aksi</th></tr></thead>
          <tbody className="divide-y divide-line">{filteredPoints.map((item,index)=><tr key={item.id} className="hover:bg-slate-50/70"><td className="px-3 py-3 text-muted">{index+1}</td><td className="px-3 py-3 whitespace-nowrap">{dateLabel(item.date)}</td><td className="px-3 py-3 font-semibold text-ink">{item.student}</td><td className="px-3 py-3">{item.nis}<span className="block text-[10px] text-muted">{item.className}</span></td><td className="px-3 py-3">{item.kind}</td><td className="px-3 py-3">{item.category}</td><td className={'px-3 py-3 text-center font-semibold tabular-nums '+(item.kind==='Prestasi'?'text-emerald-700':'text-rose-700')}>{item.kind==='Prestasi'?'+':'−'}{item.points}</td><td className="px-3 py-3">{item.source}</td><td className="px-3 py-3"><button type="button" onClick={() => openEdit('point',item)} className="font-semibold text-brand-700 hover:underline">Edit</button></td></tr>)}{!filteredPoints.length&&<EmptyRow colSpan={9}>Catatan poin tidak ditemukan.</EmptyRow>}</tbody>
        </DataTable>
      </div>
    );
  }

  function sendWarningForApproval(id) {
    const next = warnings.map((item) => item.id === id ? { ...item, status: 'Menunggu Persetujuan Waka Kesiswaan' } : item);
    setWarnings(next);
    persist({ guidance, counseling, points, warnings: next });
    notify('Rekomendasi dikirim ke antrean Waka Kesiswaan pada simulasi preview. Surat resmi tetap diterbitkan Kepala TU.');
  }

  function renderWarnings() {
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="text-base font-bold text-ink">Rekomendasi Peringatan</h2><p className="mt-1 text-xs text-muted">Guru BK menyusun rekomendasi dan dasar pembinaan. Waka Kesiswaan meninjau rekomendasi; penomoran dan penerbitan surat resmi ditangani Kepala TU.</p></div>
          <div className="flex gap-2"><button type="button" onClick={() => exportCsv('rekomendasi-peringatan-preview.csv',filteredWarnings)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button><button type="button" onClick={() => openCreate('warning')} className="button-primary min-h-10 gap-2"><Plus size={15}/>Buat Rekomendasi</button></div>
        </div>
        {tools('Cari nomor rekomendasi, nama siswa, NIS, atau alasan...', ['Draft', 'Menunggu Persetujuan Waka Kesiswaan', 'Disetujui', 'Disampaikan', 'Dibatalkan'])}
        <DataTable label="Tabel rekomendasi peringatan" minWidth="1150px">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">No.</th><th className="px-3 py-3">Nomor Rekomendasi</th><th className="px-3 py-3">Tanggal</th><th className="px-3 py-3">Peserta Didik</th><th className="px-3 py-3">NIS / Kelas</th><th className="px-3 py-3">Jenis</th><th className="px-3 py-3">Dasar Rekomendasi</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Aksi</th></tr></thead>
          <tbody className="divide-y divide-line">{filteredWarnings.map((item,index)=><tr key={item.id} className="align-top hover:bg-slate-50/70"><td className="px-3 py-3 text-muted">{index+1}</td><td className="px-3 py-3 font-semibold text-ink">{item.letterNo}</td><td className="px-3 py-3 whitespace-nowrap">{dateLabel(item.date)}</td><td className="px-3 py-3">{item.student}</td><td className="px-3 py-3">{item.nis}<span className="block text-[10px] text-muted">{item.className}</span></td><td className="px-3 py-3">{item.level}</td><td className="max-w-[200px] whitespace-normal px-3 py-3">{item.reason}</td><td className="px-3 py-3"><Status value={item.status}/></td><td className="px-3 py-3 whitespace-nowrap"><button type="button" onClick={() => openEdit('warning',item)} className="font-semibold text-brand-700 hover:underline">Edit</button>{item.status === 'Draft' && <button type="button" onClick={() => sendWarningForApproval(item.id)} className="ml-3 font-semibold text-emerald-700 hover:underline">Kirim persetujuan</button>}</td></tr>)}{!filteredWarnings.length&&<EmptyRow colSpan={9}>Rekomendasi peringatan tidak ditemukan.</EmptyRow>}</tbody>
        </DataTable>
      </div>
    );
  }

  if (!selected) return null;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold tracking-tight text-ink">{selected.title}</h1>
      </header>
      {isAdminPreview && (
        <nav aria-label="Navigasi preview Guru BK" className="flex min-w-0 gap-1 overflow-x-auto rounded-xl border border-line bg-white p-1.5 shadow-sm">
          {MODULES.map((item) => {
            const Icon = item.icon;
            const active = activeModule === item.id;
            return (
              <button key={item.id} type="button" onClick={() => setModule(item.id)} aria-current={active ? 'page' : undefined}
                className={'inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition ' + (active ? 'bg-brand-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50 hover:text-ink')}>
                <Icon size={15}/>{item.title}
              </button>
            );
          })}
        </nav>
      )}
      {notice && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 size={16}/>{notice}</div>}
      {activeModule === 'pembinaan' && renderGuidance()}
      {activeModule === 'konseling' && renderCounseling()}
      {activeModule === 'poin' && renderPoints()}
      {activeModule === 'peringatan' && renderWarnings()}
      <div className="border-t border-line pt-3 text-[10px] leading-5 text-muted">Mode preview: data pembinaan, konseling, poin, dan surat peringatan tersimpan sementara pada browser ini dan belum terhubung ke Google Sheets.</div>
      {modal && <Modal key={modal.kind + ':' + (editingId || 'new')} title={modal.title} description={modal.kind === 'counseling' ? 'Data rahasia untuk simulasi preview Guru BK. Belum digunakan untuk catatan peserta didik sebenarnya.' : 'Data contoh untuk simulasi preview.'} fields={modal.fields} record={modal.record} onClose={() => { setModal(null); setEditingId(null); }} onSubmit={saveModal} submitLabel="Simpan catatan"/>}
    </div>
  );
}
