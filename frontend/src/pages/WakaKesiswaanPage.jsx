import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Modal from '../components/Modal.jsx';
import { upsertAdminApprovalPreview } from '../utils/adminApprovalPreviewStore.js';
import {
  AlertCircle, Award, CalendarDays, CheckCircle2, ChevronDown, ChevronUp,
  ClipboardCheck, Clock3, Download, FileText, Plus, Search, ShieldAlert, Users
} from 'lucide-react';

const BK_RECOMMENDATION_STORE_KEY = 'erapor.preview.guruBK.v1';

function readBkRecommendations() {
  try {
    const value = JSON.parse(window.localStorage.getItem(BK_RECOMMENDATION_STORE_KEY) || '{}');
    return Array.isArray(value.warnings) ? value.warnings : [];
  } catch {
    return [];
  }
}

function writeBkRecommendations(warnings) {
  try {
    const value = JSON.parse(window.localStorage.getItem(BK_RECOMMENDATION_STORE_KEY) || '{}');
    window.localStorage.setItem(BK_RECOMMENDATION_STORE_KEY, JSON.stringify({ ...value, warnings }));
    window.dispatchEvent(new CustomEvent('siakad:bk-recommendations-updated'));
    return true;
  } catch {
    return false;
  }
}

const MODULES = [
  { id: 'kedisiplinan', title: 'Kedisiplinan & Poin', icon: ShieldAlert },
  { id: 'ekstrakurikuler', title: 'Ekstrakurikuler', icon: Award },
  { id: 'ppdb', title: 'PPDB / SPMB', icon: ClipboardCheck },
  { id: 'rekomendasi-bk', title: 'Rekomendasi Peringatan BK', icon: FileText }
];

const INITIAL_DISCIPLINE = [
  { id: 'KS-001', student: 'Rafi Maulana', nis: '26018', className: 'X-RPL.1', date: '2026-12-18', category: 'Terlambat', points: 5, followUp: 'Pembinaan awal', status: 'Perlu Tindak Lanjut', note: 'Siswa sudah diarahkan untuk hadir sebelum bel masuk.' },
  { id: 'KS-002', student: 'Dinda Lestari', nis: '26024', className: 'X-TKR.1', date: '2026-12-17', category: 'Tidak memakai atribut lengkap', points: 3, followUp: 'Teguran', status: 'Selesai', note: 'Siswa sudah melengkapi atribut sekolah.' },
  { id: 'KS-003', student: 'Fajar Ramadhan', nis: '25011', className: 'XI-TPM.1', date: '2026-12-16', category: 'Tidak mengikuti kegiatan tanpa keterangan', points: 8, followUp: 'Koordinasi wali kelas', status: 'Dalam Pembinaan', note: 'Perlu koordinasi lanjutan dengan wali kelas.' },
  { id: 'KS-004', student: 'Nadia Putri', nis: '25027', className: 'XI-RPL.1', date: '2026-12-15', category: 'Terlambat', points: 5, followUp: 'Pembinaan awal', status: 'Selesai', note: 'Sudah dilakukan pengingat kedisiplinan.' }
];

const INITIAL_EXTRACURRICULAR = [
  { id: 'EK-001', name: 'Pramuka', coach: 'Dedi Kurniawan', schedule: 'Jumat · 14.00–16.00', location: 'Lapangan sekolah', members: 48, status: 'Aktif', category: 'Wajib' },
  { id: 'EK-002', name: 'Futsal', coach: 'Asep Hidayat', schedule: 'Rabu · 15.30–17.00', location: 'Lapangan futsal', members: 26, status: 'Aktif', category: 'Pilihan' },
  { id: 'EK-003', name: 'Paskibra', coach: 'Siti Nurhaliza', schedule: 'Selasa · 15.30–17.00', location: 'Lapangan upacara', members: 22, status: 'Aktif', category: 'Pilihan' },
  { id: 'EK-004', name: 'Robotika', coach: 'Budi Santoso', schedule: 'Kamis · 15.30–17.00', location: 'Lab RPL', members: 18, status: 'Persiapan', category: 'Pilihan' }
];

const INITIAL_APPLICANTS = [
  { id: 'SPMB-0261', name: 'Aulia Rahma', origin: 'SMP Negeri 1 Cimahi', major: 'RPL', stage: 'Seleksi', status: 'Menunggu Keputusan', note: 'Berkas telah diperiksa oleh TU.' },
  { id: 'SPMB-0262', name: 'Bagas Pratama', origin: 'SMP Negeri 3 Cimahi', major: 'TKR', stage: 'Hasil Seleksi', status: 'Diterima', note: 'Menunggu proses daftar ulang.' },
  { id: 'SPMB-0263', name: 'Citra Maharani', origin: 'MTs Al-Hikmah', major: 'TPM', stage: 'Seleksi', status: 'Cadangan', note: 'Masuk daftar cadangan.' },
  { id: 'SPMB-0264', name: 'Dimas Saputra', origin: 'SMP PGRI Cimahi', major: 'RPL', stage: 'Verifikasi', status: 'Menunggu Dokumen TU', note: 'Menunggu verifikasi kelengkapan dari TU.' }
];

const DISCIPLINE_FIELDS = [
  { name: 'student', label: 'Nama siswa', required: true },
  { name: 'nis', label: 'NIS', required: true },
  { name: 'className', label: 'Kelas', required: true },
  { name: 'date', label: 'Tanggal kejadian', type: 'date', required: true },
  { name: 'category', label: 'Jenis pelanggaran', type: 'select', required: true, options: ['Terlambat', 'Tidak memakai atribut lengkap', 'Tidak mengikuti kegiatan tanpa keterangan', 'Pelanggaran tata tertib', 'Lainnya'].map((value) => ({ value, label: value })) },
  { name: 'points', label: 'Poin pelanggaran', type: 'number', min: 0, max: 100, required: true },
  { name: 'followUp', label: 'Tindak lanjut', type: 'select', required: true, options: ['Teguran', 'Pembinaan awal', 'Koordinasi wali kelas', 'Pemanggilan orang tua', 'Rujukan ke BK'].map((value) => ({ value, label: value })) },
  { name: 'status', label: 'Status', type: 'select', required: true, options: ['Perlu Tindak Lanjut', 'Dalam Pembinaan', 'Selesai'].map((value) => ({ value, label: value })) },
  { name: 'note', label: 'Catatan tindak lanjut', type: 'textarea' }
];

const EXTRACURRICULAR_FIELDS = [
  { name: 'name', label: 'Nama ekstrakurikuler', required: true },
  { name: 'category', label: 'Kategori', type: 'select', required: true, options: ['Wajib', 'Pilihan'].map((value) => ({ value, label: value })) },
  { name: 'coach', label: 'Pembina', required: true },
  { name: 'schedule', label: 'Jadwal kegiatan', required: true },
  { name: 'location', label: 'Lokasi', required: true },
  { name: 'members', label: 'Jumlah anggota', type: 'number', min: 0, max: 500, required: true },
  { name: 'status', label: 'Status kegiatan', type: 'select', required: true, options: ['Aktif', 'Persiapan', 'Tidak Aktif'].map((value) => ({ value, label: value })) }
];

const APPLICANT_FIELDS = [
  { name: 'stage', label: 'Tahapan', type: 'select', required: true, options: ['Verifikasi', 'Seleksi', 'Hasil Seleksi', 'Daftar Ulang'].map((value) => ({ value, label: value })) },
  { name: 'status', label: 'Status hasil', type: 'select', required: true, options: ['Menunggu Dokumen TU', 'Menunggu Keputusan', 'Diterima', 'Cadangan', 'Tidak Diterima', 'Daftar Ulang'].map((value) => ({ value, label: value })) },
  { name: 'note', label: 'Catatan', type: 'textarea' }
];

function dateLabel(value) {
  if (!value) return '—';
  const date = new Date(value + 'T00:00:00');
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}

function Status({ value }) {
  const tone = ['Selesai', 'Aktif', 'Diterima', 'Daftar Ulang', 'Disetujui'].includes(value)
    ? 'bg-emerald-50 text-emerald-700'
    : ['Perlu Tindak Lanjut', 'Menunggu Keputusan', 'Menunggu Dokumen TU', 'Persiapan', 'Menunggu Persetujuan Waka Kesiswaan', 'Perlu Revisi'].includes(value)
      ? 'bg-amber-50 text-amber-800'
      : ['Ditolak', 'Tidak Diterima', 'Tidak Aktif'].includes(value)
        ? 'bg-rose-50 text-rose-700'
        : 'bg-blue-50 text-blue-700';
  return <span className={'inline-flex max-w-full rounded-full px-2.5 py-1 text-[10px] font-semibold ' + tone}>{value}</span>;
}

function SortButton({ label, column, sort, onSort }) {
  const active = sort.key === column;
  const Icon = active ? (sort.direction === 'asc' ? ChevronUp : ChevronDown) : null;
  return (
    <button type="button" onClick={() => onSort(column)} className="inline-flex items-center gap-1 whitespace-nowrap text-left hover:text-brand-700">
      {label}{Icon && <Icon size={13}/>}
    </button>
  );
}

function DataTable({ children, minWidth = '760px', label }) {
  return (
    <div className="overflow-x-auto border-y border-line" role="region" aria-label={label} tabIndex={0}>
      <table className="w-full text-left text-xs" style={{ minWidth }}>
        {children}
      </table>
    </div>
  );
}

function TableEmpty({ colSpan, children = 'Tidak ada data yang sesuai.' }) {
  return <tr><td colSpan={colSpan} className="px-4 py-10 text-center text-xs text-muted">{children}</td></tr>;
}

export default function WakaKesiswaanPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeModule = searchParams.get('module') || '';
  const selected = useMemo(() => MODULES.find((item) => item.id === activeModule), [activeModule]);
  const [discipline, setDiscipline] = useState(INITIAL_DISCIPLINE);
  const [activities, setActivities] = useState(INITIAL_EXTRACURRICULAR);
  const [applicants, setApplicants] = useState(INITIAL_APPLICANTS);
  const [bkRecommendations, setBkRecommendations] = useState(() => readBkRecommendations());
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua Status');
  const [sort, setSort] = useState({ key: 'date', direction: 'desc' });
  const [notice, setNotice] = useState('');
  const [modal, setModal] = useState(null);
  const [editingId, setEditingId] = useState(null);

  useEffect(() => {
    const refreshRecommendations = () => setBkRecommendations(readBkRecommendations());
    window.addEventListener('storage', refreshRecommendations);
    window.addEventListener('siakad:bk-recommendations-updated', refreshRecommendations);
    return () => {
      window.removeEventListener('storage', refreshRecommendations);
      window.removeEventListener('siakad:bk-recommendations-updated', refreshRecommendations);
    };
  }, []);

  const openCases = discipline.filter((item) => item.status !== 'Selesai').length;
  const totalPoints = discipline.reduce((sum, item) => sum + Number(item.points || 0), 0);
  const activeActivities = activities.filter((item) => item.status === 'Aktif').length;
  const awaitingDecision = applicants.filter((item) => ['Menunggu Keputusan', 'Menunggu Dokumen TU'].includes(item.status)).length;
  const accepted = applicants.filter((item) => ['Diterima', 'Daftar Ulang'].includes(item.status)).length;

  const filteredDiscipline = useMemo(() => sortRows(
    discipline.filter((item) =>
      [item.student, item.nis, item.className, item.category, item.followUp, item.status].join(' ').toLowerCase().includes(query.toLowerCase()) &&
      (statusFilter === 'Semua Status' || item.status === statusFilter)
    ), sort
  ), [discipline, query, statusFilter, sort]);

  const filteredActivities = useMemo(() => sortRows(
    activities.filter((item) =>
      [item.name, item.coach, item.category, item.location, item.schedule, item.status].join(' ').toLowerCase().includes(query.toLowerCase()) &&
      (statusFilter === 'Semua Status' || item.status === statusFilter)
    ), sort
  ), [activities, query, statusFilter, sort]);

  const filteredApplicants = useMemo(() => sortRows(
    applicants.filter((item) =>
      [item.id, item.name, item.origin, item.major, item.stage, item.status].join(' ').toLowerCase().includes(query.toLowerCase()) &&
      (statusFilter === 'Semua Status' || item.status === statusFilter)
    ), sort
  ), [applicants, query, statusFilter, sort]);

  const filteredBkRecommendations = useMemo(() => sortRows(
    bkRecommendations.filter((item) =>
      [item.letterNo, item.student, item.nis, item.className, item.level, item.reason, item.recommendation, item.status].join(' ').toLowerCase().includes(query.toLowerCase()) &&
      (statusFilter === 'Semua Status' || item.status === statusFilter)
    ), sort
  ), [bkRecommendations, query, statusFilter, sort]);

  function sortRows(rows, options) {
    const sorted = [...rows];
    if (!options.key) return sorted;
    sorted.sort((a, b) => {
      const left = a[options.key] ?? '';
      const right = b[options.key] ?? '';
      const result = typeof left === 'number' && typeof right === 'number'
        ? left - right
        : String(left).localeCompare(String(right), 'id', { numeric: true, sensitivity: 'base' });
      return options.direction === 'asc' ? result : -result;
    });
    return sorted;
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
    setSort({ key: id === 'kedisiplinan' ? 'date' : 'name', direction: 'desc' });
    setNotice('');
  }

  function toggleSort(key) {
    setSort((current) => ({
      key,
      direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc'
    }));
  }

  function reviewBkRecommendation(record, decision) {
    const note = decision === 'Perlu Revisi'
      ? window.prompt('Catatan perbaikan untuk Guru BK:', '')
      : decision === 'Ditolak'
        ? window.prompt('Alasan penolakan (opsional):', '')
        : '';
    if (note === null) return;

    if (decision === 'Disetujui') {
      const request = {
        id: 'BK-REQ-' + record.id,
        module: 'persetujuan',
        requestType: 'rekomendasi-bk',
        source: 'waka-kesiswaan',
        title: 'Penerbitan surat peringatan · ' + record.student,
        owner: 'Waka Kesiswaan',
        unit: 'Administrasi Kesiswaan',
        date: record.date,
        due: record.date,
        priority: 'Normal',
        status: 'Menunggu Penerbitan Kepala TU',
        detail: 'Rekomendasi Guru BK telah disetujui Waka Kesiswaan. Kepala TU diminta menerbitkan surat resmi.',
        student: record.student,
        nis: record.nis,
        className: record.className,
        type: record.level,
        recommendationNo: record.letterNo,
        reason: record.reason,
        recommendation: record.recommendation
      };
      if (!upsertAdminApprovalPreview(request)) {
        notify('Pengajuan penerbitan surat ke Kepala TU belum berhasil disimpan.');
        return;
      }
    }

    const next = bkRecommendations.map((item) => item.id === record.id ? {
      ...item,
      status: decision,
      reviewNote: note.trim(),
      reviewedBy: 'Waka Kesiswaan',
      reviewedAt: new Date().toISOString(),
      forwardedToHeadTu: decision === 'Disetujui' ? true : item.forwardedToHeadTu
    } : item);
    if (!writeBkRecommendations(next)) {
      notify('Keputusan belum dapat disimpan pada penyimpanan preview browser.');
      return;
    }
    setBkRecommendations(next);
    notify(decision === 'Disetujui'
      ? 'Rekomendasi disetujui dan diteruskan ke Kepala TU untuk penerbitan surat resmi.'
      : decision === 'Perlu Revisi'
        ? 'Rekomendasi dikembalikan kepada Guru BK untuk diperbaiki.'
        : 'Rekomendasi ditolak.');
  }

  function openCreate(kind) {
    setEditingId(null);
    const today = new Date().toISOString().slice(0, 10);
    if (kind === 'discipline') {
      setModal({
        kind,
        title: 'Catat pelanggaran siswa',
        fields: DISCIPLINE_FIELDS,
        record: { student: '', nis: '', className: '', date: today, category: 'Terlambat', points: 5, followUp: 'Pembinaan awal', status: 'Perlu Tindak Lanjut', note: '' }
      });
    } else if (kind === 'activity') {
      setModal({
        kind,
        title: 'Tambah ekstrakurikuler',
        fields: EXTRACURRICULAR_FIELDS,
        record: { name: '', category: 'Pilihan', coach: '', schedule: '', location: '', members: 0, status: 'Persiapan' }
      });
    }
  }

  function openEdit(kind, record) {
    setEditingId(record.id);
    const fields = kind === 'discipline' ? DISCIPLINE_FIELDS : kind === 'activity' ? EXTRACURRICULAR_FIELDS : APPLICANT_FIELDS;
    const title = kind === 'discipline' ? 'Edit catatan kedisiplinan' : kind === 'activity' ? 'Edit ekstrakurikuler' : 'Perbarui tahapan PPDB / SPMB';
    setModal({ kind, title, fields, record: { ...record } });
  }

  async function saveModal(values) {
    if (modal?.kind === 'discipline') {
      const clean = {
        ...values,
        student: String(values.student || '').trim(),
        nis: String(values.nis || '').trim(),
        className: String(values.className || '').trim(),
        category: String(values.category || '').trim(),
        points: Number(values.points),
        note: String(values.note || '').trim()
      };
      if (!clean.student || !clean.nis || !clean.className || !clean.category || !Number.isFinite(clean.points) || clean.points < 0) {
        throw new Error('Lengkapi identitas siswa, jenis pelanggaran, dan poin yang valid.');
      }
      if (editingId) {
        setDiscipline((current) => current.map((item) => item.id === editingId ? { ...item, ...clean } : item));
        notify('Catatan kedisiplinan diperbarui pada simulasi preview.');
      } else {
        setDiscipline((current) => [{ ...clean, id: 'KS-' + String(Date.now()).slice(-5) }, ...current]);
        notify('Catatan pelanggaran ditambahkan pada simulasi preview.');
      }
    } else if (modal?.kind === 'activity') {
      const clean = {
        ...values,
        name: String(values.name || '').trim(),
        coach: String(values.coach || '').trim(),
        schedule: String(values.schedule || '').trim(),
        location: String(values.location || '').trim(),
        members: Number(values.members || 0)
      };
      if (!clean.name || !clean.coach || !clean.schedule || !clean.location || !Number.isFinite(clean.members) || clean.members < 0) {
        throw new Error('Lengkapi nama kegiatan, pembina, jadwal, lokasi, dan jumlah anggota.');
      }
      if (editingId) {
        setActivities((current) => current.map((item) => item.id === editingId ? { ...item, ...clean } : item));
        notify('Data ekstrakurikuler diperbarui pada simulasi preview.');
      } else {
        setActivities((current) => [{ ...clean, id: 'EK-' + String(Date.now()).slice(-5) }, ...current]);
        notify('Ekstrakurikuler ditambahkan pada simulasi preview.');
      }
    } else if (modal?.kind === 'applicant') {
      setApplicants((current) => current.map((item) => item.id === editingId ? {
        ...item,
        stage: values.stage,
        status: values.status,
        note: String(values.note || '').trim()
      } : item));
      notify('Tahapan PPDB / SPMB diperbarui pada simulasi preview.');
    }
    setModal(null);
    setEditingId(null);
  }

  function exportCsv(filename, rows) {
    if (!rows.length) {
      notify('Tidak ada data untuk diekspor.');
      return;
    }
    const columns = Object.keys(rows[0]);
    const quote = (value) => '"' + String(value ?? '').replace(/"/g, '""') + '"';
    const csv = [columns.join(','), ...rows.map((row) => columns.map((key) => quote(row[key])).join(','))].join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
    notify('File CSV dibuat dari data simulasi.');
  }

  const summaryRows = [
    { area: 'Kedisiplinan & Poin', total: discipline.length, attention: openCases, detail: totalPoints + ' poin tercatat', action: 'kedisiplinan' },
    { area: 'Ekstrakurikuler', total: activities.length, attention: activities.length - activeActivities, detail: activeActivities + ' kegiatan aktif', action: 'ekstrakurikuler' },
    { area: 'PPDB / SPMB', total: applicants.length, attention: awaitingDecision, detail: accepted + ' diterima / daftar ulang', action: 'ppdb' }
  ];

  function renderDashboard() {
    return (
      <div className="space-y-5">
        <section>
          <h2 className="mb-3 text-sm font-bold text-ink">Ringkasan Kesiswaan</h2>
          <DataTable label="Ringkasan Kesiswaan" minWidth="650px">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                {['Area', 'Jumlah Data', 'Perlu Perhatian', 'Keterangan', 'Aksi'].map((label) => <th key={label} className="px-3 py-3">{label}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {summaryRows.map((item) => (
                <tr key={item.area} className="hover:bg-slate-50/70">
                  <td className="px-3 py-3 font-semibold text-ink">{item.area}</td>
                  <td className="px-3 py-3 tabular-nums">{item.total}</td>
                  <td className="px-3 py-3 tabular-nums">{item.attention}</td>
                  <td className="px-3 py-3 text-muted">{item.detail}</td>
                  <td className="px-3 py-3"><button type="button" onClick={() => setModule(item.action)} className="whitespace-nowrap font-semibold text-brand-700 hover:underline">Buka data</button></td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        </section>

        <section>
          <h2 className="mb-3 text-sm font-bold text-ink">Tindak Lanjut Kedisiplinan Terbaru</h2>
          <DataTable label="Tindak lanjut kedisiplinan terbaru" minWidth="760px">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>{['Tanggal', 'Nama Siswa', 'Kelas', 'Pelanggaran', 'Poin', 'Status'].map((label) => <th key={label} className="px-3 py-3">{label}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-line">
              {discipline.slice(0, 4).map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70">
                  <td className="whitespace-nowrap px-3 py-3">{dateLabel(item.date)}</td>
                  <td className="px-3 py-3 font-semibold text-ink">{item.student}</td>
                  <td className="px-3 py-3">{item.className}</td>
                  <td className="px-3 py-3">{item.category}</td>
                  <td className="px-3 py-3 tabular-nums">{item.points}</td>
                  <td className="px-3 py-3"><Status value={item.status}/></td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        </section>
        <p className="text-[10px] leading-5 text-muted">Seluruh data pada halaman ini adalah simulasi preview dan belum disimpan ke Google Sheets.</p>
      </div>
    );
  }

  function renderDiscipline() {
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-bold text-ink">Data Kedisiplinan & Poin Pelanggaran</h2>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => exportCsv('kedisiplinan-preview.csv', filteredDiscipline)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button>
            <button type="button" onClick={() => openCreate('discipline')} className="button-primary min-h-10 gap-2"><Plus size={15}/>Catat Pelanggaran</button>
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <label className="relative min-w-0 flex-1"><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari nama, NIS, kelas, atau pelanggaran..." className="field-control min-h-10 w-full pl-9 text-xs"/></label>
          <select aria-label="Filter status kedisiplinan" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="field-control min-h-10 sm:w-52"><option>Semua Status</option><option>Perlu Tindak Lanjut</option><option>Dalam Pembinaan</option><option>Selesai</option></select>
        </div>
        <DataTable label="Tabel kedisiplinan dan poin pelanggaran" minWidth="1050px">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-3 py-3">No.</th>
              <th className="px-3 py-3"><SortButton label="Tanggal" column="date" sort={sort} onSort={toggleSort}/></th>
              <th className="px-3 py-3"><SortButton label="Peserta Didik" column="student" sort={sort} onSort={toggleSort}/></th>
              <th className="px-3 py-3">NIS / Kelas</th>
              <th className="px-3 py-3">Jenis Pelanggaran</th>
              <th className="px-3 py-3"><SortButton label="Poin" column="points" sort={sort} onSort={toggleSort}/></th>
              <th className="px-3 py-3">Tindak Lanjut</th>
              <th className="px-3 py-3">Status</th>
              <th className="px-3 py-3">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filteredDiscipline.map((item, index) => (
              <tr key={item.id} className="align-top hover:bg-slate-50/70">
                <td className="px-3 py-3 tabular-nums text-muted">{index + 1}</td>
                <td className="whitespace-nowrap px-3 py-3">{dateLabel(item.date)}</td>
                <td className="px-3 py-3 font-semibold text-ink">{item.student}</td>
                <td className="px-3 py-3"><span className="whitespace-nowrap">{item.nis}</span><span className="block text-[10px] text-muted">{item.className}</span></td>
                <td className="max-w-[240px] whitespace-normal px-3 py-3">{item.category}</td>
                <td className="px-3 py-3 text-center font-semibold tabular-nums">{item.points}</td>
                <td className="px-3 py-3">{item.followUp}</td>
                <td className="px-3 py-3"><Status value={item.status}/></td>
                <td className="px-3 py-3"><button type="button" onClick={() => openEdit('discipline', item)} className="whitespace-nowrap font-semibold text-brand-700 hover:underline">Edit</button></td>
              </tr>
            ))}
            {!filteredDiscipline.length && <TableEmpty colSpan={9}>Catatan kedisiplinan tidak ditemukan.</TableEmpty>}
          </tbody>
        </DataTable>
        <p className="text-[10px] text-muted">Tabel dapat digeser ke samping pada layar kecil. Riwayat konseling rahasia tetap menjadi kewenangan Guru BK.</p>
      </div>
    );
  }

  function renderExtracurricular() {
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-bold text-ink">Data Ekstrakurikuler</h2>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => exportCsv('ekstrakurikuler-preview.csv', filteredActivities)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button>
            <button type="button" onClick={() => openCreate('activity')} className="button-primary min-h-10 gap-2"><Plus size={15}/>Tambah Kegiatan</button>
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <label className="relative min-w-0 flex-1"><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari kegiatan, pembina, atau lokasi..." className="field-control min-h-10 w-full pl-9 text-xs"/></label>
          <select aria-label="Filter status ekstrakurikuler" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="field-control min-h-10 sm:w-44"><option>Semua Status</option><option>Aktif</option><option>Persiapan</option><option>Tidak Aktif</option></select>
        </div>
        <DataTable label="Tabel kegiatan ekstrakurikuler" minWidth="1040px">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-3 py-3">No.</th>
              <th className="px-3 py-3"><SortButton label="Nama Kegiatan" column="name" sort={sort} onSort={toggleSort}/></th>
              <th className="px-3 py-3">Kategori</th>
              <th className="px-3 py-3">Pembina</th>
              <th className="px-3 py-3">Jadwal</th>
              <th className="px-3 py-3">Lokasi</th>
              <th className="px-3 py-3"><SortButton label="Anggota" column="members" sort={sort} onSort={toggleSort}/></th>
              <th className="px-3 py-3">Status</th>
              <th className="px-3 py-3">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filteredActivities.map((item, index) => (
              <tr key={item.id} className="align-top hover:bg-slate-50/70">
                <td className="px-3 py-3 tabular-nums text-muted">{index + 1}</td>
                <td className="px-3 py-3 font-semibold text-ink">{item.name}</td>
                <td className="px-3 py-3">{item.category}</td>
                <td className="px-3 py-3">{item.coach}</td>
                <td className="whitespace-nowrap px-3 py-3">{item.schedule}</td>
                <td className="px-3 py-3">{item.location}</td>
                <td className="px-3 py-3 text-center tabular-nums">{item.members}</td>
                <td className="px-3 py-3"><Status value={item.status}/></td>
                <td className="px-3 py-3"><button type="button" onClick={() => openEdit('activity', item)} className="whitespace-nowrap font-semibold text-brand-700 hover:underline">Edit</button></td>
              </tr>
            ))}
            {!filteredActivities.length && <TableEmpty colSpan={9}>Kegiatan ekstrakurikuler tidak ditemukan.</TableEmpty>}
          </tbody>
        </DataTable>
      </div>
    );
  }

  function renderBkRecommendations() {
    const pendingCount = bkRecommendations.filter((item) => item.status === 'Menunggu Persetujuan Waka Kesiswaan').length;
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-ink">Rekomendasi Peringatan dari Guru BK</h2>
            <p className="mt-1 text-xs text-muted">Waka Kesiswaan memeriksa dan menyetujui rekomendasi. Surat resmi, penomoran, serta arsip tetap ditangani Kepala TU.</p>
          </div>
          <span className="rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">{pendingCount} menunggu pemeriksaan</span>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <label className="relative min-w-0 flex-1"><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari siswa, nomor rekomendasi, atau alasan..." className="field-control min-h-10 w-full pl-9 text-xs"/></label>
          <select aria-label="Filter status rekomendasi BK" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="field-control min-h-10 sm:w-64">
            <option>Semua Status</option>
            {['Draft','Menunggu Persetujuan Waka Kesiswaan','Disetujui','Perlu Revisi','Ditolak'].map((status) => <option key={status}>{status}</option>)}
          </select>
          <button type="button" onClick={() => exportCsv('rekomendasi-bk-preview.csv', filteredBkRecommendations)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button>
        </div>
        <DataTable label="Tabel rekomendasi peringatan BK" minWidth="1180px">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            <tr>{['Nomor Rekomendasi','Tanggal','Nama Siswa','NIS / Kelas','Jenis','Dasar','Rekomendasi','Status','Aksi'].map((label) => <th key={label} className="px-3 py-3">{label}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filteredBkRecommendations.map((item) => <tr key={item.id} className="align-top hover:bg-slate-50/70">
              <td className="whitespace-nowrap px-3 py-3 font-semibold text-ink">{item.letterNo}</td>
              <td className="whitespace-nowrap px-3 py-3">{dateLabel(item.date)}</td>
              <td className="px-3 py-3 font-semibold text-ink">{item.student}</td>
              <td className="px-3 py-3">{item.nis}<span className="block text-[10px] text-muted">{item.className}</span></td>
              <td className="px-3 py-3">{item.level}</td>
              <td className="max-w-[200px] whitespace-normal px-3 py-3">{item.reason}</td>
              <td className="max-w-[220px] whitespace-normal px-3 py-3">{item.recommendation}</td>
              <td className="px-3 py-3"><Status value={item.status}/>{item.forwardedToHeadTu && <span className="mt-1 block text-[10px] font-semibold text-emerald-700">Diteruskan ke Kepala TU</span>}{item.reviewNote && <span className="mt-1 block text-[10px] text-muted">{item.reviewNote}</span>}</td>
              <td className="px-3 py-3">
                {item.status === 'Menunggu Persetujuan Waka Kesiswaan' ? <div className="flex flex-col gap-1">
                  <button type="button" onClick={() => reviewBkRecommendation(item, 'Disetujui')} className="button-primary min-h-8 px-2 text-[11px]">Setujui & teruskan</button>
                  <button type="button" onClick={() => reviewBkRecommendation(item, 'Perlu Revisi')} className="button-secondary min-h-8 px-2 text-[11px]">Minta revisi</button>
                  <button type="button" onClick={() => reviewBkRecommendation(item, 'Ditolak')} className="button-secondary min-h-8 px-2 text-[11px] text-rose-700">Tolak</button>
                </div> : <span className="text-[10px] text-muted">Tidak ada tindakan</span>}
              </td>
            </tr>)}
            {!filteredBkRecommendations.length && <TableEmpty colSpan={9}>Belum ada rekomendasi BK yang sesuai.</TableEmpty>}
          </tbody>
        </DataTable>
      </div>
    );
  }

  function renderPpdb() {
    return (
      <div className="space-y-4">
        <div><h2 className="text-base font-bold text-ink">Pemantauan PPDB / SPMB</h2></div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <label className="relative min-w-0 flex-1"><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari nomor pendaftaran, nama, atau sekolah asal..." className="field-control min-h-10 w-full pl-9 text-xs"/></label>
          <select aria-label="Filter hasil PPDB" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="field-control min-h-10 sm:w-56"><option>Semua Status</option>{['Menunggu Dokumen TU', 'Menunggu Keputusan', 'Diterima', 'Cadangan', 'Tidak Diterima', 'Daftar Ulang'].map((status) => <option key={status}>{status}</option>)}</select>
          <button type="button" onClick={() => exportCsv('ppdb-spmb-preview.csv', filteredApplicants)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button>
        </div>
        <DataTable label="Tabel pemantauan PPDB dan SPMB" minWidth="1030px">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-3 py-3">No.</th>
              <th className="px-3 py-3"><SortButton label="Nomor Pendaftaran" column="id" sort={sort} onSort={toggleSort}/></th>
              <th className="px-3 py-3"><SortButton label="Nama Calon Siswa" column="name" sort={sort} onSort={toggleSort}/></th>
              <th className="px-3 py-3">Sekolah Asal</th>
              <th className="px-3 py-3">Jurusan</th>
              <th className="px-3 py-3">Tahapan</th>
              <th className="px-3 py-3">Status</th>
              <th className="px-3 py-3">Catatan</th>
              <th className="px-3 py-3">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filteredApplicants.map((item, index) => (
              <tr key={item.id} className="align-top hover:bg-slate-50/70">
                <td className="px-3 py-3 tabular-nums text-muted">{index + 1}</td>
                <td className="whitespace-nowrap px-3 py-3 font-semibold text-ink">{item.id}</td>
                <td className="px-3 py-3 font-semibold text-ink">{item.name}</td>
                <td className="px-3 py-3">{item.origin}</td>
                <td className="px-3 py-3">{item.major}</td>
                <td className="px-3 py-3">{item.stage}</td>
                <td className="px-3 py-3"><Status value={item.status}/></td>
                <td className="max-w-[220px] whitespace-normal px-3 py-3 text-muted">{item.note}</td>
                <td className="px-3 py-3"><button type="button" onClick={() => openEdit('applicant', item)} className="whitespace-nowrap font-semibold text-brand-700 hover:underline">Perbarui</button></td>
              </tr>
            ))}
            {!filteredApplicants.length && <TableEmpty colSpan={9}>Pendaftar tidak ditemukan.</TableEmpty>}
          </tbody>
        </DataTable>
        <p className="text-[10px] leading-5 text-muted">Verifikasi kelengkapan berkas tetap dilakukan oleh TU. Waka Kesiswaan memantau tahapan seleksi dan hasil penerimaan.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold tracking-tight text-ink">{selected?.title || 'Ringkasan Kesiswaan'}</h1>
        {selected && <button type="button" onClick={() => setModule('')} className="button-secondary min-h-10 self-start">Kembali</button>}
      </header>
      {notice && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 size={16}/>{notice}</div>}
      {!selected ? renderDashboard() : <section>{activeModule === 'kedisiplinan' && renderDiscipline()}{activeModule === 'ekstrakurikuler' && renderExtracurricular()}{activeModule === 'ppdb' && renderPpdb()}{activeModule === 'rekomendasi-bk' && renderBkRecommendations()}</section>}
      <div className="border-t border-line pt-3 text-[10px] leading-5 text-muted">Mode preview: seluruh data pada modul ini masih berupa simulasi di browser dan belum tersimpan ke Google Sheets.</div>
      {modal && <Modal key={modal.kind + ':' + (editingId || 'new')} title={modal.title} description="Data contoh untuk simulasi preview." fields={modal.fields} record={modal.record} onClose={() => { setModal(null); setEditingId(null); }} onSubmit={saveModal} submitLabel="Simpan perubahan"/>}
    </div>
  );
}
