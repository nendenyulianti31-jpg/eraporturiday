import { createPortal } from 'react-dom';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BriefcaseBusiness, CheckCircle2, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Eye, LockKeyhole, Save, Search, Users, X } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { EmptyState, ErrorState, SuccessMessage, TableSkeleton } from '../components/FeedbackStates.jsx';

const PKL_GROUPS = [
  {
    label: 'Aspek Teknis',
    group: 'industri',
    fields: [
      { key: 'penguasaanTeori', label: 'Penguasaan Teori' },
      { key: 'penguasaanPraktik', label: 'Penguasaan Praktik' },
      { key: 'kualitasPekerjaan', label: 'Kualitas Pekerjaan' },
      { key: 'maintenanceRepair', label: 'Maintenance & Repair' }
    ]
  },
  {
    label: 'Aspek Non-Teknis',
    group: 'industri',
    fields: [
      { key: 'disiplin', label: 'Disiplin' },
      { key: 'kreatifMotivasi', label: 'Kreatif & Motivasi' },
      { key: 'tanggungJawab', label: 'Tanggung Jawab' },
      { key: 'keselamatanKerja', label: 'Keselamatan Kerja' }
    ]
  },
  {
    label: 'Pra PKL',
    group: 'sekolah',
    fields: [
      { key: 'pembekalanPFM', label: 'Pembekalan / PFM' },
      { key: 'bimbinganLaporan', label: 'Bimbingan Laporan' }
    ]
  },
  {
    label: 'Pasca PKL',
    group: 'sekolah',
    fields: [
      { key: 'laporan', label: 'Laporan' },
      { key: 'presentasi', label: 'Presentasi' }
    ]
  }
];

const PKL_FIELDS = PKL_GROUPS.flatMap((group) => group.fields);
const EMPTY_SCORES = Object.fromEntries(PKL_FIELDS.map((field) => [field.key, '']));
const PASS_PREDICATE = 'Tuntas / Sangat Baik — Mampu menerapkan etika kerja dan K3LH secara konsisten, menyelesaikan pekerjaan teknis sesuai POS industri, serta beradaptasi dengan alur kerja baru.';
const SUPPORT_PREDICATE = 'Perlu Pendampingan — Sudah menunjukkan sikap kerja dan kehadiran yang baik; perlu pendampingan lanjutan pada ketepatan prosedur teknis lanjutan dan dokumentasi kerja';

function draftFromRecord(record) {
  return { ...EMPTY_SCORES, ...PKL_FIELDS.reduce((values, field) => {
    const value = record?.[field.key];
    values[field.key] = value === null || value === undefined ? '' : String(value);
    return values;
  }, {}), dirty: false };
}

function calculatePKL(values) {
  const numbers = PKL_FIELDS.map((field) => {
    const raw = values?.[field.key];
    if (raw === '' || raw === null || raw === undefined) return null;
    const value = Number(String(raw).replace(',', '.'));
    return Number.isFinite(value) && value >= 0 && value <= 100 ? value : null;
  });
  if (numbers.length !== 12 || numbers.some((value) => value === null)) return null;
  const score = Math.round((numbers.reduce((sum, value) => sum + value, 0) / numbers.length) * 100) / 100;
  return { nilaiAkhir: score, predikat: score >= 78 ? PASS_PREDICATE : SUPPORT_PREDICATE };
}

function formatScore(value) {
  if (value === '' || value === null || value === undefined || !Number.isFinite(Number(value))) return '—';
  return Number(value).toLocaleString('id-ID', { maximumFractionDigits: 2 });
}

function calculateGroupAverage(values, groupName) {
  const fields = PKL_GROUPS.filter((group) => group.group === groupName).flatMap((group) => group.fields);
  const numbers = fields.map((field) => {
    const raw = values?.[field.key];
    if (raw === '' || raw === null || raw === undefined) return null;
    const value = Number(String(raw).replace(',', '.'));
    return Number.isFinite(value) && value >= 0 && value <= 100 ? value : null;
  });
  const entered = numbers.filter((value) => value !== null);
  return {
    average: entered.length
      ? Math.round((entered.reduce((sum, value) => sum + value, 0) / entered.length) * 100) / 100
      : null,
    entered: entered.length,
    total: fields.length
  };
}

function getShortPredicate(calculated) {
  if (!calculated) return 'Belum lengkap';
  return calculated.nilaiAkhir >= 78 ? 'Tuntas / Sangat Baik' : 'Perlu Pendampingan';
}

export default function HomeroomPKLPage() {
  const { token } = useAuth();
  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState('');
  const [academicYear, setAcademicYear] = useState('');
  const [rows, setRows] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [search, setSearch] = useState('');
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [locked, setLocked] = useState(false);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadingRows, setLoadingRows] = useState(false);
  const [savingRows, setSavingRows] = useState({});
  const savingRowLocks = useRef(new Set());
  const assessmentDialogRef = useRef(null);
  const dialogReturnFocusRef = useRef(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [activeStudentId, setActiveStudentId] = useState('');

  const selectedClass = useMemo(
    () => classes.find((item) => String(item.classId) === String(classId)) || null,
    [classes, classId]
  );
  const effectiveAcademicYear = selectedClass?.academicYear || academicYear;
  const termLabel = effectiveAcademicYear ? effectiveAcademicYear + ' · Ganjil' : 'Semester Ganjil';
  const filteredRows = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('id-ID');
    if (!query) return rows;
    return rows.filter(({ student }) =>
      [student?.fullName, student?.nis].some((value) => String(value || '').toLocaleLowerCase('id-ID').includes(query))
    );
  }, [rows, search]);
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const pageRows = useMemo(() => {
    const start = (safeCurrentPage - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [filteredRows, pageSize, safeCurrentPage]);
  const firstVisibleRow = filteredRows.length ? (safeCurrentPage - 1) * pageSize + 1 : 0;
  const lastVisibleRow = Math.min(safeCurrentPage * pageSize, filteredRows.length);
  const pageNumbers = useMemo(() => {
    const end = Math.min(totalPages, Math.max(5, safeCurrentPage + 2));
    const start = Math.max(1, Math.min(safeCurrentPage - 2, end - 4));
    return Array.from({ length: end - start + 1 }, (_, index) => start + index);
  }, [safeCurrentPage, totalPages]);
  const completedCount = useMemo(() => rows.filter(({ pkl }) => Boolean(pkl && pkl.nilaiAkhir !== '' && pkl.nilaiAkhir !== null && pkl.nilaiAkhir !== undefined)).length, [rows]);
  const activeStudentIndex = filteredRows.findIndex((row) => String(row.student.studentId) === String(activeStudentId));
  const activeStudentRow = activeStudentIndex >= 0 ? filteredRows[activeStudentIndex] : null;
  const activeStudentDraft = activeStudentRow
    ? drafts[String(activeStudentRow.student.studentId)] || EMPTY_SCORES
    : EMPTY_SCORES;
  const activeStudentCalculation = activeStudentRow ? calculatePKL(activeStudentDraft) : null;
  const activeIndustryAverage = activeStudentRow ? calculateGroupAverage(activeStudentDraft, 'industri') : null;
  const activeSchoolAverage = activeStudentRow ? calculateGroupAverage(activeStudentDraft, 'sekolah') : null;
  const dirtyCount = useMemo(() => Object.values(drafts).filter((draft) => draft?.dirty).length, [drafts]);

  const loadInitial = useCallback(async () => {
    setLoadingInitial(true);
    setError('');
    try {
      const [classResult, settingResult] = await Promise.all([
        api.homeroomClasses(token),
        api.getSettings(token)
      ]);
      const year = settingResult.settings?.activeAcademicYear || '';
      const gradeTwelveClasses = (classResult.classes || []).filter((item) => String(item.tingkat || '').toUpperCase() === 'XII');
      setAcademicYear(year);
      setClasses(gradeTwelveClasses);
      setClassId((current) => current && gradeTwelveClasses.some((item) => String(item.classId) === String(current))
        ? current
        : String(gradeTwelveClasses[0]?.classId || ''));
    } catch (loadError) {
      setError(loadError.message || 'Daftar kelas XII belum dapat dimuat.');
    } finally {
      setLoadingInitial(false);
    }
  }, [token]);

  useEffect(() => {
    setCurrentPage(1);
  }, [classId, search, pageSize]);

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  useEffect(() => { loadInitial(); }, [loadInitial]);

  const loadRows = useCallback(async () => {
    if (!classId || !effectiveAcademicYear) {
      setRows([]);
      setDrafts({});
      setLocked(false);
      return;
    }
    setRows([]);
    setDrafts({});
    setLocked(false);
    setLoadingRows(true);
    setError('');
    try {
      const result = await api.homeroomPKLList({
        classId,
        academicYear: effectiveAcademicYear,
        semester: 'GANJIL'
      }, token);
      const nextRows = result.students || [];
      setRows(nextRows);
      setLocked(Boolean(result.locked));
      setDrafts(Object.fromEntries(nextRows.map(({ student, pkl }) => [
        String(student.studentId),
        draftFromRecord(pkl)
      ])));
    } catch (loadError) {
      setError(loadError.message || 'Daftar penilaian PKL belum dapat dimuat.');
    } finally {
      setLoadingRows(false);
    }
  }, [classId, effectiveAcademicYear, token]);

  useEffect(() => {
    if (!activeStudentId) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusFrame = window.requestAnimationFrame(() => {
      assessmentDialogRef.current?.querySelector('input:not([disabled]), button:not([disabled])')?.focus();
    });
    const handleDialogKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setActiveStudentId('');
        return;
      }
      if (event.key !== 'Tab' || !assessmentDialogRef.current) return;
      const focusable = [...assessmentDialogRef.current.querySelectorAll(
        'input:not([disabled]), button:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
      )].filter((element) => element.getClientRects().length > 0);
      if (!focusable.length) { event.preventDefault(); return; }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !assessmentDialogRef.current.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !assessmentDialogRef.current.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', handleDialogKeyDown);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleDialogKeyDown);
      if (dialogReturnFocusRef.current?.isConnected) dialogReturnFocusRef.current.focus();
      dialogReturnFocusRef.current = null;
    };
  }, [activeStudentId]);

  useEffect(() => { loadRows(); }, [loadRows]);

  function updateScore(studentId, field, value) {
    const id = String(studentId);
    setDrafts((current) => ({
      ...current,
      [id]: {
        ...(current[id] || EMPTY_SCORES),
        [field]: value,
        dirty: true
      }
    }));
    setNotice('');
  }

  async function saveStudent(row) {
    const studentId = String(row.student.studentId);
    const draft = drafts[studentId] || EMPTY_SCORES;
    if (locked || savingRowLocks.current.has(studentId) || !draft.dirty) return;
    const result = calculatePKL(draft);
    if (!result) {
      setError('Lengkapi seluruh 12 aspek dengan angka 0 sampai 100 sebelum menyimpan penilaian ' + row.student.fullName + '.');
      setNotice('');
      return;
    }
    savingRowLocks.current.add(studentId);
    setSavingRows((current) => ({ ...current, [studentId]: true }));
    setError('');
    setNotice('');
    try {
      const saved = await api.homeroomPKLSave({
        studentId,
        classId,
        academicYear: effectiveAcademicYear,
        semester: 'GANJIL',
        ...Object.fromEntries(PKL_FIELDS.map((field) => [field.key, Number(String(draft[field.key]).replace(',', '.'))]))
      }, token);
      setRows((current) => current.map((item) => String(item.student.studentId) === studentId
        ? { ...item, pkl: saved.pkl }
        : item));
      setDrafts((current) => ({ ...current, [studentId]: draftFromRecord(saved.pkl) }));
      setNotice('Penilaian PKL ' + row.student.fullName + ' berhasil disimpan. Nilai akhir ' + formatScore(saved.pkl?.nilaiAkhir) + ' · ' + (Number(saved.pkl?.nilaiAkhir) >= 78 ? 'Tuntas / Sangat Baik' : 'Perlu Pendampingan') + '.');
    } catch (saveError) {
      setError(saveError.message || 'Penilaian PKL belum berhasil disimpan. Periksa kembali seluruh nilai.');
    } finally {
      savingRowLocks.current.delete(studentId);
      setSavingRows((current) => {
        const next = { ...current };
        delete next[studentId];
        return next;
      });
    }
  }

  if (loadingInitial) {
    return <div className="space-y-4">
      <div className="rounded-xl border border-line bg-white p-5"><div className="skeleton-shimmer h-3 w-32 rounded"/><div className="skeleton-shimmer mt-3 h-6 w-48 rounded"/><div className="skeleton-shimmer mt-2 h-3 w-72 max-w-full rounded"/></div>
      <TableSkeleton rows={8} columns={10}/>
    </div>;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-ink sm:text-[22px]"><BriefcaseBusiness size={25}/>Penilaian PKL</h1>
        </div>
        <span className="rounded-full border border-line bg-white px-3 py-2 text-xs text-muted">{termLabel}</span>
      </div>

      {error && <ErrorState title="Penilaian PKL belum berhasil dimuat" message={error} description="Daftar siswa belum berhasil dibaca. Periksa deployment Apps Script dan sheet PenilaianPKL, lalu coba muat ulang." onRetry={loadRows} retryLabel="Muat ulang daftar siswa"/>}
      {notice && <SuccessMessage message={notice}/>}

      {classes.length === 0 ? (
        <EmptyState icon={Users} title="Belum ada kelas XII yang dikelola" description="Penilaian PKL hanya tersedia untuk kelas XII. Langkah berikutnya: minta Admin menetapkan akun Anda sebagai Wali Kelas pada kelas XII di menu Kelas & Wali."/>
      ) : (
        <>
          <section className="grid gap-3 rounded-xl border border-line bg-white p-4 shadow-card sm:grid-cols-3 sm:p-5">
            <label className="block min-w-0 sm:col-span-1">
              <span className="form-label">Pilih kelas XII</span>
              <select className="field-control form-select" value={classId} onChange={(event) => setClassId(event.target.value)}>
                {classes.map((item) => <option key={item.classId} value={item.classId}>{item.className} · {item.jurusan || 'Jurusan'}</option>)}
              </select>
            </label>
            <div className="rounded-xl bg-canvas px-4 py-3">
              <p className="text-xs text-muted">Jumlah siswa</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-ink">{loadingRows || error ? '—' : rows.length}</p>
            </div>
            <div className="rounded-xl bg-canvas px-4 py-3">
              <p className="text-xs text-muted">Penilaian tersimpan</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-ink">{loadingRows || error ? '—' : completedCount} <span className="text-xs font-medium text-muted">/ {loadingRows || error ? '—' : rows.length}</span></p>
            </div>
          </section>

          {locked && <div role="status" className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900"><LockKeyhole size={16} className="mt-0.5 shrink-0"/>Semester Ganjil sedang dikunci oleh Admin. Data PKL tetap dapat dilihat, tetapi tidak dapat diubah atau disimpan.</div>}

          <section className="overflow-hidden rounded-xl border border-line bg-white shadow-card">
            <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
              <div><h2 className="text-sm font-semibold text-ink">Tabel Penilaian Praktik Kerja Lapangan</h2><p className="mt-1 text-xs text-muted">Lengkapi seluruh aspek untuk memperoleh NA PKL dan predikat.</p></div>
              <label className="relative block w-full sm:max-w-xs">
                <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
                <input type="search" aria-label="Cari nama siswa atau NIS" className="field-control pl-9" value={search} onChange={(event) => { setActiveStudentId(''); setSearch(event.target.value); }} placeholder="Cari nama siswa atau NIS…"/>
              </label>
            </div>

            {loadingRows ? <div className="p-3"><TableSkeleton rows={8} columns={12}/></div> : error ? (
              <div className="px-4 py-10 text-center text-xs text-muted">Tabel belum ditampilkan karena data gagal dimuat. Gunakan tombol “Muat ulang daftar siswa” pada pesan kendala di atas.</div>
            ) : rows.length === 0 ? (
              <div className="p-4"><EmptyState icon={Users} title="Belum ada siswa aktif pada kelas ini" description="Data berhasil dibaca, tetapi belum ada siswa aktif pada kelas ini. Periksa data siswa kelas XII pada menu Admin → Siswa."/></div>
            ) : filteredRows.length === 0 ? (
              <div className="p-4"><EmptyState icon={Search} title="Siswa tidak ditemukan" description="Ubah kata kunci pencarian nama atau NIS."/></div>
            ) : (
              <div className="overflow-x-auto" role="region" aria-label="Tabel penilaian PKL siswa" tabIndex={0}>
                <table className="w-full min-w-[760px] border-collapse text-sm">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr className="border-b border-line">
                      <th className="w-12 px-3 py-3 text-center font-semibold">No.</th>
                      <th className="min-w-[220px] px-3 py-3 text-left font-semibold">Nama Siswa</th>
                      <th className="w-36 px-3 py-3 text-center font-semibold">Rerata Industri</th>
                      <th className="w-36 px-3 py-3 text-center font-semibold">Rerata Sekolah</th>
                      <th className="w-28 bg-amber-50/70 px-3 py-3 text-center font-semibold">NA PKL</th>
                      <th className="min-w-[175px] px-3 py-3 text-left font-semibold">Predikat</th>
                      <th className="w-28 px-3 py-3 text-center font-semibold">Aksi</th>
                    </tr>
                  </thead>
                  <tbody key={safeCurrentPage + '-' + filteredRows.length}>
                    {pageRows.map((row, rowIndex) => {
                      const studentId = String(row.student.studentId);
                      const draft = drafts[studentId] || EMPTY_SCORES;
                      const calculated = calculatePKL(draft);
                      const industry = calculateGroupAverage(draft, 'industri');
                      const school = calculateGroupAverage(draft, 'sekolah');
                      const isSaving = Boolean(savingRows[studentId]);
                      const isDirty = Boolean(draft.dirty);
                      return (
                        <tr
                          key={studentId}
                          className="pkl-page-row border-b border-line align-middle transition-colors hover:bg-slate-50/70 last:border-0"
                          style={{ '--pkl-row-delay': (Math.min(rowIndex, 9) * 32) + 'ms' }}
                        >
                          <td data-label="No." className="px-3 py-3 text-center tabular-nums text-muted">{(safeCurrentPage - 1) * pageSize + rowIndex + 1}</td>
                          <td data-label="Nama siswa" className="px-3 py-3">
                            <div className="font-semibold text-ink">{row.student.fullName}</div>
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                              <span className="tabular-nums">NIS {row.student.nis || '—'}</span>
                              {row.pkl?.nilaiAkhir !== undefined && row.pkl?.nilaiAkhir !== null && (
                                <span className="rz-status-badge rz-status-badge--success inline-flex items-center gap-1"><CheckCircle2 size={10}/>Tersimpan</span>
                              )}
                              {isDirty && <span className="rz-status-badge rz-status-badge--warning">Draft berubah</span>}
                            </div>
                          </td>
                          <td data-label="Rerata industri" className="px-3 py-3 text-center">
                            <div className="font-semibold tabular-nums text-ink">{formatScore(industry.average)}</div>
                            <div className="mt-0.5 text-xs text-muted">{industry.entered}/{industry.total} aspek</div>
                          </td>
                          <td data-label="Rerata sekolah" className="px-3 py-3 text-center">
                            <div className="font-semibold tabular-nums text-ink">{formatScore(school.average)}</div>
                            <div className="mt-0.5 text-xs text-muted">{school.entered}/{school.total} aspek</div>
                          </td>
                          <td data-label="Nilai akhir PKL" className="bg-amber-50/40 px-3 py-3 text-center">
                            <span className="font-bold tabular-nums text-ink">{calculated ? formatScore(calculated.nilaiAkhir) : '—'}</span>
                          </td>
                          <td data-label="Predikat" className="px-3 py-3">
                            <span className={'rz-status-badge ' + (calculated ? calculated.nilaiAkhir >= 78 ? 'rz-status-badge--success' : 'rz-status-badge--warning' : 'rz-status-badge--neutral')}>
                              {getShortPredicate(calculated)}
                            </span>
                          </td>
                          <td data-label="Aksi" className="px-3 py-3 text-center">
                            <button
                              type="button"
                              onClick={(event) => { dialogReturnFocusRef.current = event.currentTarget; setError(''); setNotice(''); setActiveStudentId(studentId); }}
                              className="button-secondary inline-flex min-h-9 items-center gap-1.5 px-3 text-xs"
                              title={locked ? 'Lihat rincian nilai PKL siswa' : isDirty ? 'Lanjutkan draft penilaian siswa' : 'Isi atau edit 12 aspek penilaian'}
                            >
                              <Eye size={13}/>{isDirty ? 'Lanjutkan' : row.pkl ? 'Edit' : 'Isi'}
                            </button>
                            {isSaving && <span className="mt-1 block text-xs text-muted">Menyimpan…</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <div className="flex flex-col gap-3 border-t border-line bg-slate-50 px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                <span>Menampilkan <strong className="font-semibold text-ink">{firstVisibleRow}–{lastVisibleRow}</strong> dari <strong className="font-semibold text-ink">{filteredRows.length}</strong> siswa · {completedCount} penilaian tersimpan</span>
                <span>{dirtyCount} baris memiliki perubahan yang belum disimpan</span>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <label className="flex items-center gap-2 text-xs text-muted">
                  Baris per halaman
                  <select
                    value={pageSize}
                    onChange={(event) => setPageSize(Number(event.target.value))}
                    className="min-h-9 rounded-lg border border-line bg-white px-2.5 text-xs font-semibold text-ink outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-50"
                    aria-label="Jumlah siswa per halaman"
                  >
                    {[10, 25, 50].map((size) => <option key={size} value={size}>{size}</option>)}
                  </select>
                </label>
                <nav className="flex flex-wrap items-center gap-1.5" aria-label="Navigasi halaman penilaian PKL">
                  <button type="button" onClick={() => setCurrentPage(1)} disabled={safeCurrentPage === 1} title="Halaman pertama" aria-label="Halaman pertama" className="pagination-control"><ChevronsLeft size={15}/></button>
                  <button type="button" onClick={() => setCurrentPage((page) => Math.max(1, page - 1))} disabled={safeCurrentPage === 1} title="Halaman sebelumnya" aria-label="Halaman sebelumnya" className="pagination-control"><ChevronLeft size={15}/></button>
                  {pageNumbers.map((page) => (
                    <button
                      key={page}
                      type="button"
                      onClick={() => setCurrentPage(page)}
                      aria-current={safeCurrentPage === page ? 'page' : undefined}
                      className={`pagination-page ${safeCurrentPage === page ? 'is-active' : ''}`}
                    >{page}</button>
                  ))}
                  <button type="button" onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))} disabled={safeCurrentPage === totalPages} title="Halaman berikutnya" aria-label="Halaman berikutnya" className="pagination-control"><ChevronRight size={15}/></button>
                  <button type="button" onClick={() => setCurrentPage(totalPages)} disabled={safeCurrentPage === totalPages} title="Halaman terakhir" aria-label="Halaman terakhir" className="pagination-control"><ChevronsRight size={15}/></button>
                  <span className="ml-1 whitespace-nowrap text-xs text-muted">Halaman {safeCurrentPage} / {totalPages}</span>
                </nav>
              </div>
            </div>
          </section>
        </>
      )}

      {activeStudentRow && createPortal(
        <div
          className="pkl-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setActiveStudentId('');
          }}
        >
          <section
            ref={assessmentDialogRef}
            className="pkl-assessment-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pkl-modal-title"
          >
            <header className="flex flex-col gap-3 border-b border-line bg-white px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-700">Penilaian PKL · {selectedClass?.className || 'Kelas XII'}</p>
                <h2 id="pkl-modal-title" className="mt-1 whitespace-normal break-words text-lg font-semibold leading-5 text-ink">{activeStudentRow.student.fullName}</h2>
                <p className="mt-0.5 text-xs text-muted">NIS {activeStudentRow.student.nis || '—'} · Siswa {activeStudentIndex + 1} dari {filteredRows.length}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveStudentId(String(filteredRows[activeStudentIndex - 1].student.studentId))}
                  disabled={activeStudentIndex <= 0}
                  className="button-secondary min-h-9 gap-1.5 px-3 text-xs"
                  title="Siswa sebelumnya"
                ><ChevronLeft size={14}/>Sebelumnya</button>
                <button
                  type="button"
                  onClick={() => setActiveStudentId(String(filteredRows[activeStudentIndex + 1].student.studentId))}
                  disabled={activeStudentIndex >= filteredRows.length - 1}
                  className="button-secondary min-h-9 gap-1.5 px-3 text-xs"
                  title="Siswa berikutnya"
                >Berikutnya<ChevronRight size={14}/></button>
                <button type="button" onClick={() => setActiveStudentId('')} className="ml-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line text-slate-500 transition hover:bg-slate-50 hover:text-ink" aria-label="Tutup penilaian PKL"><X size={17}/></button>
              </div>
            </header>

            <div className="pkl-assessment-modal-body space-y-5 px-4 py-5 sm:px-6">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-line bg-canvas px-3 py-2.5">
                  <p className="text-xs text-muted">Rerata Industri</p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-ink">{formatScore(activeIndustryAverage.average)}</p>
                  <p className="text-xs text-muted">{activeIndustryAverage.entered}/{activeIndustryAverage.total} aspek terisi</p>
                </div>
                <div className="rounded-xl border border-line bg-canvas px-3 py-2.5">
                  <p className="text-xs text-muted">Rerata Sekolah</p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-ink">{formatScore(activeSchoolAverage.average)}</p>
                  <p className="text-xs text-muted">{activeSchoolAverage.entered}/{activeSchoolAverage.total} aspek terisi</p>
                </div>
                <div className="rounded-xl border border-amber-100 bg-amber-50/60 px-3 py-2.5">
                  <p className="text-xs text-muted">Nilai Akhir PKL</p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-ink">{activeStudentCalculation ? formatScore(activeStudentCalculation.nilaiAkhir) : '—'}</p>
                  <p className="text-xs text-muted">Rerata 12 aspek</p>
                </div>
                <div className="rounded-xl border border-line bg-canvas px-3 py-2.5">
                  <p className="text-xs text-muted">Kelengkapan</p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-ink">{PKL_FIELDS.filter((field) => activeStudentDraft[field.key] !== '' && activeStudentDraft[field.key] !== null && activeStudentDraft[field.key] !== undefined).length}/12</p>
                  <p className="text-xs text-muted">aspek terisi</p>
                </div>
              </div>

              {locked && <div role="status" className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-900"><LockKeyhole size={15} className="mt-0.5 shrink-0"/>Semester Ganjil dikunci. Rincian nilai hanya dapat dilihat.</div>}
              {error && <div role="alert" className="rounded-xl border border-red-100 bg-red-50 px-3 py-2.5 text-xs leading-5 text-red-700">{error}</div>}
              {notice && <SuccessMessage message={notice}/>}

              <section className="space-y-3">
                <div>
                  <h3 className="text-sm font-semibold text-ink">A. Penilaian Industri</h3>
                  <p className="mt-0.5 text-xs text-muted">Delapan aspek penilaian dari tempat praktik kerja lapangan.</p>
                </div>
                <div className="grid gap-3 xl:grid-cols-2">
                  {PKL_GROUPS.filter((group) => group.group === 'industri').map((group) => (
                    <div key={group.label} className="rounded-xl border border-line bg-white p-3 sm:p-4">
                      <h4 className="text-xs font-semibold text-ink">{group.label}</h4>
                      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {group.fields.map((field) => (
                          <label key={field.key} className="block min-w-0">
                            <span className="mb-1.5 block text-xs font-medium leading-4 text-slate-600">{field.label}</span>
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="0.01"
                              inputMode="decimal"
                              value={activeStudentDraft[field.key] ?? ''}
                              autoFocus={field.key === PKL_FIELDS[0].key}
                              disabled={locked || Boolean(savingRows[String(activeStudentRow.student.studentId)])}
                              onChange={(event) => updateScore(String(activeStudentRow.student.studentId), field.key, event.target.value)}
                              placeholder="0–100"
                              aria-label={field.label + ' · ' + activeStudentRow.student.fullName}
                              className="field-control min-h-11 text-sm tabular-nums"
                            />
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="space-y-3">
                <div>
                  <h3 className="text-sm font-semibold text-ink">B. Penilaian Sekolah</h3>
                  <p className="mt-0.5 text-xs text-muted">Penilaian pembekalan, bimbingan, laporan, dan presentasi.</p>
                </div>
                <div className="grid gap-3 xl:grid-cols-2">
                  {PKL_GROUPS.filter((group) => group.group === 'sekolah').map((group) => (
                    <div key={group.label} className="rounded-xl border border-line bg-white p-3 sm:p-4">
                      <h4 className="text-xs font-semibold text-ink">{group.label}</h4>
                      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {group.fields.map((field) => (
                          <label key={field.key} className="block min-w-0">
                            <span className="mb-1.5 block text-xs font-medium leading-4 text-slate-600">{field.label}</span>
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="0.01"
                              inputMode="decimal"
                              value={activeStudentDraft[field.key] ?? ''}
                              disabled={locked || Boolean(savingRows[String(activeStudentRow.student.studentId)])}
                              onChange={(event) => updateScore(String(activeStudentRow.student.studentId), field.key, event.target.value)}
                              placeholder="0–100"
                              aria-label={field.label + ' · ' + activeStudentRow.student.fullName}
                              className="field-control min-h-11 text-sm tabular-nums"
                            />
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-xl border border-line bg-slate-50 p-3 sm:p-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h3 className="text-xs font-semibold text-ink">Predikat otomatis</h3>
                    <p className="mt-1 text-xs leading-5 text-muted">Batas ketuntasan 78. Predikat baru ditetapkan setelah seluruh 12 aspek terisi.</p>
                  </div>
                  <span className={'rz-status-badge ' + (activeStudentCalculation ? activeStudentCalculation.nilaiAkhir >= 78 ? 'rz-status-badge--success' : 'rz-status-badge--warning' : 'rz-status-badge--neutral')}>
                    {getShortPredicate(activeStudentCalculation)}
                  </span>
                </div>
                <p className="mt-3 text-xs leading-6 text-ink">
                  {activeStudentCalculation ? activeStudentCalculation.predikat : 'Lengkapi seluruh 12 aspek untuk melihat kalimat predikat yang akan dimasukkan ke rapor.'}
                </p>
              </section>
            </div>

            <footer className="pkl-modal-footer flex items-center justify-between gap-4 border-t border-line bg-white px-4 py-3 sm:px-6">
              <div className="min-w-0 flex-1 whitespace-normal break-words text-xs leading-5 text-muted" aria-live="polite">
                {activeStudentDraft.dirty ? 'Ada perubahan yang belum disimpan.' : activeStudentRow.pkl ? 'Penilaian terakhir sudah tersimpan.' : 'Belum ada penilaian tersimpan.'}
              </div>
              <div className="flex shrink-0 items-center justify-end gap-2">
                <button type="button" onClick={() => setActiveStudentId('')} className="button-secondary min-h-10 px-4 text-xs">Tutup</button>
                <div
                  className="inline-flex"
                  title={locked ? 'Semester Ganjil dikunci oleh Admin.' : !activeStudentDraft.dirty ? 'Belum ada perubahan pada penilaian ini.' : !activeStudentCalculation ? 'Lengkapi seluruh 12 aspek dengan nilai 0–100.' : savingRows[String(activeStudentRow.student.studentId)] ? 'Penyimpanan sedang berlangsung.' : undefined}
                >
                  <button
                    type="button"
                    onClick={() => saveStudent(activeStudentRow)}
                    disabled={locked || !activeStudentDraft.dirty || !activeStudentCalculation || Boolean(savingRows[String(activeStudentRow.student.studentId)])}
                    className="button-primary min-h-10 gap-2 whitespace-nowrap px-4 text-xs"
                    aria-label={savingRows[String(activeStudentRow.student.studentId)] ? 'Menyimpan penilaian PKL' : 'Simpan Penilaian'}
                  >
                    <Save size={14}/>
                    {savingRows[String(activeStudentRow.student.studentId)] ? 'Menyimpan…' : 'Simpan Penilaian'}
                  </button>
                </div>
              </div>
            </footer>
          </section>
        </div>,
        document.body
      )}
    </div>
  );
}
