import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';
import { useSheetCollection } from '../utils/useSheetCollection.js';
import Modal from '../components/Modal.jsx';
import {
  AlertCircle, Award, CalendarDays, CheckCircle2, ChevronDown, ChevronUp,
  ClipboardCheck, Clock3, Download, FileText, Plus, Search, ShieldAlert, Users
} from 'lucide-react';

const MODULES = [
  { id: 'kedisiplinan', title: 'Kedisiplinan & Poin', icon: ShieldAlert },
  { id: 'ekstrakurikuler', title: 'Ekstrakurikuler', icon: Award },
  { id: 'ppdb', title: 'PPDB / SPMB', icon: ClipboardCheck },
  { id: 'rekomendasi-bk', title: 'Rekomendasi Peringatan BK', icon: FileText }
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
    ? 'success'
    : ['Perlu Tindak Lanjut', 'Menunggu Keputusan', 'Menunggu Dokumen TU', 'Persiapan', 'Menunggu Persetujuan Waka Kesiswaan', 'Perlu Revisi'].includes(value)
      ? 'warning'
      : ['Ditolak', 'Tidak Diterima', 'Tidak Aktif'].includes(value)
        ? 'danger'
        : value === 'Cadangan'
          ? 'info'
          : 'neutral';
  return <span className={'rz-status-badge rz-status-badge--' + tone}>{value || '—'}</span>;
}

function SortButton({ label, column, sort, onSort }) {
  const active = sort.key === column;
  const Icon = active ? (sort.direction === 'asc' ? ChevronUp : ChevronDown) : null;
  return (
    <button type="button" onClick={() => onSort(column)} aria-label={`Urutkan ${label} ${active && sort.direction === 'asc' ? 'menurun' : 'menaik'}`} aria-pressed={active} className="inline-flex min-h-11 items-center gap-1 whitespace-nowrap text-left hover:text-brand-700">
      {label}{Icon && <Icon size={13}/>}
    </button>
  );
}

function DataTable({ children, minWidth = '760px', label }) {
  return (
    <div className="kesiswaan-table-region" role="region" aria-label={label} tabIndex={0}>
      <table className="kesiswaan-data-table w-full text-left text-sm" style={{ minWidth }}>
        {children}
      </table>
    </div>
  );
}

function TableEmpty({ colSpan, children = 'Tidak ada data yang sesuai.' }) {
  return <tr><td colSpan={colSpan} className="px-4 py-10 text-center text-sm text-muted">{children}</td></tr>;
}

function TableLoading({ colSpan, rows = 3 }) {
  return <tr><td colSpan={colSpan} className="px-4 py-4"><div className="kesiswaan-table-loading space-y-3" role="status" aria-label="Memuat data">
    <span className="sr-only">Memuat data dari sistem…</span>
    {Array.from({ length: rows }, (_, index) => <span key={index} className="kesiswaan-skeleton-row" />)}
  </div></td></tr>;
}

export default function WakaKesiswaanPage() {
  const { user, token } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeModule = searchParams.get('module') || '';
  const selected = useMemo(() => MODULES.find((item) => item.id === activeModule), [activeModule]);
  const { items: discipline, setItems: setDiscipline, status: disciplineStatus, error: disciplineError } = useSheetCollection('wakasis.discipline', token);
  const { items: activities, setItems: setActivities, status: activitiesStatus, error: activitiesError } = useSheetCollection('wakasis.extracurricular', token);
  const { items: applicants, setItems: setApplicants, status: applicantsStatus, error: applicantsError } = useSheetCollection('wakasis.applicants', token);
  const { items: bkRecommendations, setItems: setBkRecommendations, status: bkStatus, error: bkError } = useSheetCollection('bk.warnings', token);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua Status');
  const [sort, setSort] = useState({ key: 'date', direction: 'desc' });
  const [notice, setNotice] = useState('');
  const [modal, setModal] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const modalSaveLock = useRef(false);
  const noticeTimerRef = useRef(null);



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
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    setNotice(message);
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice('');
      noticeTimerRef.current = null;
    }, 2800);
  }

  useEffect(() => () => {
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
  }, []);

  useEffect(() => {
    setQuery('');
    setStatusFilter('Semua Status');
    setSort({ key: activeModule === 'kedisiplinan' || activeModule === 'rekomendasi-bk' ? 'date' : activeModule === 'ppdb' ? 'id' : 'name', direction: 'desc' });
    setNotice('');
    setModal(null);
    setEditingId(null);
  }, [activeModule]);

  function setModule(id) {
    const next = new URLSearchParams(searchParams);
    if (id) next.set('module', id);
    else next.delete('module');
    setSearchParams(next);
  }

  function toggleSort(key) {
    setSort((current) => ({
      key,
      direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc'
    }));
  }

  function reviewBkRecommendation(record, decision) {
    const noteLabel = decision === 'Perlu Revisi'
      ? 'Catatan perbaikan untuk Guru BK'
      : decision === 'Ditolak' ? 'Alasan penolakan (opsional)' : 'Catatan keputusan (opsional)';
    const title = decision === 'Disetujui'
      ? 'Setujui rekomendasi BK'
      : decision === 'Perlu Revisi' ? 'Minta perbaikan rekomendasi' : 'Tolak rekomendasi BK';
    setEditingId(record.id);
    setModal({
      kind: 'bk-review', title, decision, recordId: record.id,
      description: 'Periksa informasi rekomendasi. Keputusan akan dicatat pada riwayat rekomendasi.',
      fields: [{ name: 'note', label: noteLabel, type: 'textarea' }],
      record: { note: record.reviewNote || '' }
    });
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
    if (modalSaveLock.current) return;
    modalSaveLock.current = true;
    try {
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
        const result = await setDiscipline((current) => current.map((item) => item.id === editingId ? { ...item, ...clean } : item));
        if (!result?.ok) return;
        notify('Catatan kedisiplinan berhasil diperbarui.');
      } else {
        const result = await setDiscipline((current) => [{ ...clean, id: 'KS-' + String(Date.now()).slice(-5) }, ...current]);
        if (!result?.ok) return;
        notify('Catatan pelanggaran ditambahkan di sistem.');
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
        const result = await setActivities((current) => current.map((item) => item.id === editingId ? { ...item, ...clean } : item));
        if (!result?.ok) return;
        notify('Data ekstrakurikuler berhasil diperbarui.');
      } else {
        const result = await setActivities((current) => [{ ...clean, id: 'EK-' + String(Date.now()).slice(-5) }, ...current]);
        if (!result?.ok) return;
        notify('Ekstrakurikuler ditambahkan di sistem.');
      }
    } else if (modal?.kind === 'applicant') {
      const result = await setApplicants((current) => current.map((item) => item.id === editingId ? {
        ...item,
        stage: values.stage,
        status: values.status,
        note: String(values.note || '').trim()
      } : item));
      if (!result?.ok) return;
      notify('Tahapan PPDB / SPMB berhasil diperbarui.');
    } else if (modal?.kind === 'bk-review') {
      const note = String(values.note || '').trim();
      const result = await setBkRecommendations((items) => items.map((item) => String(item.id) === String(modal.recordId) ? {
        ...item,
        status: modal.decision,
        reviewNote: note,
        reviewedBy: user?.fullName || user?.username || 'Waka Kesiswaan',
        reviewedAt: new Date().toISOString(),
        forwardedToHeadTu: modal.decision === 'Disetujui' ? true : item.forwardedToHeadTu
      } : item));
      if (!result?.ok) throw new Error(result?.error || 'Keputusan rekomendasi belum berhasil disimpan.');
      notify(modal.decision === 'Disetujui'
        ? 'Rekomendasi disetujui dan tersimpan untuk proses surat.'
        : modal.decision === 'Perlu Revisi'
          ? 'Rekomendasi dikembalikan kepada Guru BK untuk diperbaiki.'
          : 'Rekomendasi ditolak.');
    }
      setModal(null);
      setEditingId(null);
    } finally {
      modalSaveLock.current = false;
    }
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
    notify('File CSV dibuat dari data yang sedang ditampilkan dari sistem.');
  }

  const summaryRows = [
    { area: 'Kedisiplinan & Poin', total: disciplineStatus === 'loading' ? '…' : discipline.length, attention: disciplineStatus === 'loading' ? '…' : openCases, detail: disciplineStatus === 'loading' ? 'Memuat catatan' : totalPoints + ' poin tercatat', action: 'kedisiplinan' },
    { area: 'Ekstrakurikuler', total: activitiesStatus === 'loading' ? '…' : activities.length, attention: activitiesStatus === 'loading' ? '…' : activities.length - activeActivities, detail: activitiesStatus === 'loading' ? 'Memuat kegiatan' : activeActivities + ' kegiatan aktif', action: 'ekstrakurikuler' },
    { area: 'PPDB / SPMB', total: applicantsStatus === 'loading' ? '…' : applicants.length, attention: applicantsStatus === 'loading' ? '…' : awaitingDecision, detail: applicantsStatus === 'loading' ? 'Memuat pendaftar' : accepted + ' diterima / daftar ulang', action: 'ppdb' }
  ];
  const recentDiscipline = useMemo(() => sortRows(discipline, { key: 'date', direction: 'desc' }).slice(0, 4), [discipline]);

  function renderDashboard() {
    return (
      <div className="space-y-5">
        <section>
          <h2 className="mb-3 text-sm font-bold text-ink">Ringkasan Kesiswaan</h2>
          <DataTable label="Ringkasan Kesiswaan" minWidth="650px">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                {['Area', 'Jumlah Data', 'Perlu Perhatian', 'Keterangan', 'Aksi'].map((label) => <th key={label} scope="col" className="px-3 py-3">{label}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {summaryRows.map((item) => (
                <tr key={item.area} className="hover:bg-slate-50/70">
                  <td className="px-3 py-3 font-semibold text-ink">{item.area}</td>
                  <td className="px-3 py-3 tabular-nums">{item.total}</td>
                  <td className="px-3 py-3 tabular-nums">{item.attention}</td>
                  <td className="px-3 py-3 text-muted">{item.detail}</td>
                  <td className="px-3 py-3"><button type="button" onClick={() => setModule(item.action)} className="button-secondary min-h-11 whitespace-nowrap px-3 text-xs">Buka modul</button></td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        </section>

        <section>
          <h2 className="mb-3 text-sm font-bold text-ink">Tindak Lanjut Kedisiplinan Terbaru</h2>
          <DataTable label="Tindak lanjut kedisiplinan terbaru" minWidth="760px">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>{['Tanggal', 'Nama Siswa', 'Kelas', 'Pelanggaran', 'Poin', 'Status'].map((label) => <th key={label} className="px-3 py-3">{label}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-line">
              {disciplineStatus === 'loading' ? <TableLoading colSpan={6}/> : recentDiscipline.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70">
                  <td className="whitespace-nowrap px-3 py-3">{dateLabel(item.date)}</td>
                  <td className="px-3 py-3 font-semibold text-ink">{item.student}</td>
                  <td className="px-3 py-3">{item.className}</td>
                  <td className="px-3 py-3">{item.category}</td>
                  <td className="px-3 py-3 tabular-nums">{item.points}</td>
                  <td className="px-3 py-3"><Status value={item.status}/></td>
                </tr>
              ))}
              {disciplineStatus !== 'loading' && !recentDiscipline.length && <TableEmpty colSpan={6}>Belum ada catatan kedisiplinan.</TableEmpty>}
            </tbody>
          </DataTable>
        </section>
        
      </div>
    );
  }

  function renderDiscipline() {
    return (
      <div className="kesiswaan-module-view space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-bold text-ink">Data Kedisiplinan & Poin Pelanggaran</h2>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => exportCsv('kedisiplinan-preview.csv', filteredDiscipline)} className="button-secondary min-h-11 gap-2"><Download size={15}/>Ekspor CSV</button>
            <button type="button" onClick={() => openCreate('discipline')} className="button-primary min-h-11 gap-2"><Plus size={15}/>Catat Pelanggaran</button>
          </div>
        </div>
        <div className="kesiswaan-toolbar flex flex-col gap-2 sm:flex-row">
          <label className="relative min-w-0 flex-1"><span className="sr-only">Cari nama, NIS, kelas, atau pelanggaran</span><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input type="search" aria-label="Cari nama, NIS, kelas, atau pelanggaran" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari nama, NIS, kelas, atau pelanggaran..." className="field-control min-h-11 w-full pl-9"/></label>
          <select aria-label="Filter status kedisiplinan" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="field-control form-select min-h-11 sm:w-52"><option>Semua Status</option><option>Perlu Tindak Lanjut</option><option>Dalam Pembinaan</option><option>Selesai</option></select>
        </div>
        <DataTable label="Tabel kedisiplinan dan poin pelanggaran" minWidth="1050px">
          <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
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
            {disciplineStatus === 'loading' ? <TableLoading colSpan={9}/> : filteredDiscipline.map((item, index) => (
              <tr key={item.id} className="align-top hover:bg-slate-50/70">
                <td className="px-3 py-3 tabular-nums text-muted">{index + 1}</td>
                <td className="whitespace-nowrap px-3 py-3">{dateLabel(item.date)}</td>
                <td className="px-3 py-3 font-semibold text-ink">{item.student}</td>
                <td className="px-3 py-3"><span className="whitespace-nowrap">{item.nis}</span><span className="block text-xs text-muted">{item.className}</span></td>
                <td className="max-w-[240px] whitespace-normal px-3 py-3">{item.category}</td>
                <td className="px-3 py-3 text-center font-semibold tabular-nums">{item.points}</td>
                <td className="px-3 py-3">{item.followUp}</td>
                <td className="px-3 py-3"><Status value={item.status}/></td>
                <td className="px-3 py-3"><button type="button" onClick={() => openEdit('discipline', item)} className="button-secondary min-h-11 whitespace-nowrap px-3 text-xs">Edit</button></td>
              </tr>
            ))}
            {disciplineStatus !== 'loading' && !filteredDiscipline.length && <TableEmpty colSpan={9}>Catatan kedisiplinan tidak ditemukan.</TableEmpty>}
          </tbody>
        </DataTable>
        <p className="text-xs text-muted">Tabel dapat digeser ke samping pada layar kecil. Riwayat konseling rahasia tetap menjadi kewenangan Guru BK.</p>
      </div>
    );
  }

  function renderExtracurricular() {
    return (
      <div className="kesiswaan-module-view space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-bold text-ink">Data Ekstrakurikuler</h2>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => exportCsv('ekstrakurikuler-preview.csv', filteredActivities)} className="button-secondary min-h-11 gap-2"><Download size={15}/>Ekspor CSV</button>
            <button type="button" onClick={() => openCreate('activity')} className="button-primary min-h-11 gap-2"><Plus size={15}/>Tambah Kegiatan</button>
          </div>
        </div>
        <div className="kesiswaan-toolbar flex flex-col gap-2 sm:flex-row">
          <label className="relative min-w-0 flex-1"><span className="sr-only">Cari kegiatan, pembina, atau lokasi</span><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input type="search" aria-label="Cari kegiatan, pembina, atau lokasi" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari kegiatan, pembina, atau lokasi..." className="field-control min-h-11 w-full pl-9"/></label>
          <select aria-label="Filter status ekstrakurikuler" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="field-control form-select min-h-11 sm:w-44"><option>Semua Status</option><option>Aktif</option><option>Persiapan</option><option>Tidak Aktif</option></select>
        </div>
        <DataTable label="Tabel kegiatan ekstrakurikuler" minWidth="1040px">
          <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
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
            {activitiesStatus === 'loading' ? <TableLoading colSpan={9}/> : filteredActivities.map((item, index) => (
              <tr key={item.id} className="align-top hover:bg-slate-50/70">
                <td className="px-3 py-3 tabular-nums text-muted">{index + 1}</td>
                <td className="px-3 py-3 font-semibold text-ink">{item.name}</td>
                <td className="px-3 py-3">{item.category}</td>
                <td className="px-3 py-3">{item.coach}</td>
                <td className="whitespace-nowrap px-3 py-3">{item.schedule}</td>
                <td className="px-3 py-3">{item.location}</td>
                <td className="px-3 py-3 text-center tabular-nums">{item.members}</td>
                <td className="px-3 py-3"><Status value={item.status}/></td>
                <td className="px-3 py-3"><button type="button" onClick={() => openEdit('activity', item)} className="button-secondary min-h-11 whitespace-nowrap px-3 text-xs">Edit</button></td>
              </tr>
            ))}
            {activitiesStatus !== 'loading' && !filteredActivities.length && <TableEmpty colSpan={9}>Kegiatan ekstrakurikuler tidak ditemukan.</TableEmpty>}
          </tbody>
        </DataTable>
      </div>
    );
  }

  function renderBkRecommendations() {
    const pendingCount = bkRecommendations.filter((item) => item.status === 'Menunggu Persetujuan Waka Kesiswaan').length;
    return (
      <div className="kesiswaan-module-view space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-ink">Rekomendasi Peringatan dari Guru BK</h2>
            <p className="mt-1 text-xs text-muted">Waka Kesiswaan memeriksa dan menyetujui rekomendasi. Surat resmi, penomoran, serta arsip tetap ditangani Kepala TU.</p>
          </div>
          <span className="rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">{pendingCount} menunggu pemeriksaan</span>
        </div>
        <div className="kesiswaan-toolbar flex flex-col gap-2 sm:flex-row">
          <label className="relative min-w-0 flex-1"><span className="sr-only">Cari siswa, nomor rekomendasi, atau alasan</span><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input type="search" aria-label="Cari siswa, nomor rekomendasi, atau alasan" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari siswa, nomor rekomendasi, atau alasan..." className="field-control min-h-11 w-full pl-9"/></label>
          <select aria-label="Filter status rekomendasi BK" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="field-control form-select min-h-11 sm:w-64">
            <option>Semua Status</option>
            {['Draft','Menunggu Persetujuan Waka Kesiswaan','Disetujui','Perlu Revisi','Ditolak'].map((status) => <option key={status}>{status}</option>)}
          </select>
          <button type="button" onClick={() => exportCsv('rekomendasi-bk-preview.csv', filteredBkRecommendations)} className="button-secondary min-h-11 gap-2"><Download size={15}/>Ekspor CSV</button>
        </div>
        <DataTable label="Tabel rekomendasi peringatan BK" minWidth="1180px">
          <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>{['Nomor Rekomendasi','Tanggal','Nama Siswa','NIS / Kelas','Jenis','Dasar','Rekomendasi','Status','Aksi'].map((label) => <th key={label} className="px-3 py-3">{label}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-line">
            {bkStatus === 'loading' ? <TableLoading colSpan={9}/> : filteredBkRecommendations.map((item) => <tr key={item.id} className="align-top hover:bg-slate-50/70">
              <td className="whitespace-nowrap px-3 py-3 font-semibold text-ink">{item.letterNo}</td>
              <td className="whitespace-nowrap px-3 py-3">{dateLabel(item.date)}</td>
              <td className="px-3 py-3 font-semibold text-ink">{item.student}</td>
              <td className="px-3 py-3">{item.nis}<span className="block text-xs text-muted">{item.className}</span></td>
              <td className="px-3 py-3">{item.level}</td>
              <td className="max-w-[200px] whitespace-normal px-3 py-3">{item.reason}</td>
              <td className="max-w-[220px] whitespace-normal px-3 py-3">{item.recommendation}</td>
              <td className="px-3 py-3"><Status value={item.status}/>{item.forwardedToHeadTu && <span className="mt-1 block text-xs font-semibold text-emerald-700">Diteruskan ke Kepala TU</span>}{item.reviewNote && <span className="mt-1 block text-xs text-muted">{item.reviewNote}</span>}</td>
              <td className="px-3 py-3">
                {item.status === 'Menunggu Persetujuan Waka Kesiswaan' ? <div className="flex min-w-40 flex-col gap-1.5">
                  <button type="button" onClick={() => reviewBkRecommendation(item, 'Disetujui')} className="button-primary min-h-11 px-2 text-xs">Setujui & teruskan</button>
                  <button type="button" onClick={() => reviewBkRecommendation(item, 'Perlu Revisi')} className="button-secondary min-h-11 px-2 text-xs">Minta revisi</button>
                  <button type="button" onClick={() => reviewBkRecommendation(item, 'Ditolak')} className="button-secondary min-h-11 px-2 text-xs text-rose-700">Tolak</button>
                </div> : <span className="text-xs text-muted">Tidak ada tindakan</span>}
              </td>
            </tr>)}
            {bkStatus !== 'loading' && !filteredBkRecommendations.length && <TableEmpty colSpan={9}>Belum ada rekomendasi BK yang sesuai.</TableEmpty>}
          </tbody>
        </DataTable>
      </div>
    );
  }

  function renderPpdb() {
    return (
      <div className="kesiswaan-module-view space-y-4">
        <div><h2 className="text-base font-bold text-ink">Pemantauan PPDB / SPMB</h2></div>
        <div className="kesiswaan-toolbar flex flex-col gap-2 sm:flex-row">
          <label className="relative min-w-0 flex-1"><span className="sr-only">Cari nomor pendaftaran, nama, atau sekolah asal</span><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input type="search" aria-label="Cari nomor pendaftaran, nama, atau sekolah asal" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari nomor pendaftaran, nama, atau sekolah asal..." className="field-control min-h-11 w-full pl-9"/></label>
          <select aria-label="Filter hasil PPDB" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="field-control form-select min-h-11 sm:w-56"><option>Semua Status</option>{['Menunggu Dokumen TU', 'Menunggu Keputusan', 'Diterima', 'Cadangan', 'Tidak Diterima', 'Daftar Ulang'].map((status) => <option key={status}>{status}</option>)}</select>
          <button type="button" onClick={() => exportCsv('ppdb-spmb-preview.csv', filteredApplicants)} className="button-secondary min-h-11 gap-2"><Download size={15}/>Ekspor CSV</button>
        </div>
        <DataTable label="Tabel pemantauan PPDB dan SPMB" minWidth="1030px">
          <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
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
            {applicantsStatus === 'loading' ? <TableLoading colSpan={9}/> : filteredApplicants.map((item, index) => (
              <tr key={item.id} className="align-top hover:bg-slate-50/70">
                <td className="px-3 py-3 tabular-nums text-muted">{index + 1}</td>
                <td className="whitespace-nowrap px-3 py-3 font-semibold text-ink">{item.id}</td>
                <td className="px-3 py-3 font-semibold text-ink">{item.name}</td>
                <td className="px-3 py-3">{item.origin}</td>
                <td className="px-3 py-3">{item.major}</td>
                <td className="px-3 py-3">{item.stage}</td>
                <td className="px-3 py-3"><Status value={item.status}/></td>
                <td className="max-w-[220px] whitespace-normal px-3 py-3 text-muted">{item.note}</td>
                <td className="px-3 py-3"><button type="button" onClick={() => openEdit('applicant', item)} className="button-secondary min-h-11 whitespace-nowrap px-3 text-xs">Perbarui</button></td>
              </tr>
            ))}
            {applicantsStatus !== 'loading' && !filteredApplicants.length && <TableEmpty colSpan={9}>Pendaftar tidak ditemukan.</TableEmpty>}
          </tbody>
        </DataTable>
        <p className="text-xs leading-5 text-muted">Verifikasi kelengkapan berkas tetap dilakukan oleh TU. Waka Kesiswaan memantau tahapan seleksi dan hasil penerimaan.</p>
      </div>
    );
  }

  return (
    <div className="rz-waka-kesiswaan-page mx-auto w-full max-w-7xl space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-xl font-bold tracking-tight text-ink">{selected?.title || 'Ringkasan Kesiswaan'}</h1>
        {selected && <button type="button" onClick={() => setModule('')} className="button-secondary min-h-11 gap-2 self-start"><ChevronDown size={15} className="rotate-90"/>Kembali ke Ringkasan</button>}
      </header>
      {notice && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 size={16}/>{notice}</div>}
      {[disciplineError,activitiesError,applicantsError,bkError].filter(Boolean).length > 0 && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{[disciplineError,activitiesError,applicantsError,bkError].filter(Boolean).join(' · ')}</div>}
      {!selected ? renderDashboard() : <section>{activeModule === 'kedisiplinan' && renderDiscipline()}{activeModule === 'ekstrakurikuler' && renderExtracurricular()}{activeModule === 'ppdb' && renderPpdb()}{activeModule === 'rekomendasi-bk' && renderBkRecommendations()}</section>}

      {modal && <Modal key={modal.kind + ':' + (editingId || 'new')} title={modal.title} description={modal.description || 'Lengkapi informasi berikut, lalu simpan.'} fields={modal.fields} record={modal.record} onClose={() => { setModal(null); setEditingId(null); }} onSubmit={saveModal} submitLabel={modal.kind === 'discipline' ? (editingId ? 'Simpan perubahan' : 'Catat pelanggaran') : modal.kind === 'activity' ? (editingId ? 'Simpan perubahan' : 'Tambah kegiatan') : modal.kind === 'bk-review' ? (modal.decision === 'Disetujui' ? 'Setujui & teruskan' : modal.decision === 'Perlu Revisi' ? 'Kirim permintaan revisi' : 'Tolak rekomendasi') : 'Simpan perubahan'}/>}
    </div>
  );
}
