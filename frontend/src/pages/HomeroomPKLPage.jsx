import { useCallback, useEffect, useMemo, useState } from 'react';
import { BriefcaseBusiness, CheckCircle2, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, LockKeyhole, Save, Search, Users } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { EmptyState, ErrorState, SuccessMessage, TableSkeleton, DisabledHint } from '../components/FeedbackStates.jsx';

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
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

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
    if (locked || savingRows[studentId] || !draft.dirty) return;
    const result = calculatePKL(draft);
    if (!result) {
      setError('Lengkapi seluruh 12 aspek dengan angka 0 sampai 100 sebelum menyimpan penilaian ' + row.student.fullName + '.');
      setNotice('');
      return;
    }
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
      setSavingRows((current) => {
        const next = { ...current };
        delete next[studentId];
        return next;
      });
    }
  }

  if (loadingInitial) {
    return <div className="space-y-4">
      <div className="rounded-2xl border border-line bg-white p-5"><div className="skeleton-shimmer h-3 w-32 rounded"/><div className="skeleton-shimmer mt-3 h-6 w-48 rounded"/><div className="skeleton-shimmer mt-2 h-3 w-72 max-w-full rounded"/></div>
      <TableSkeleton rows={8} columns={10}/>
    </div>;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-700">Ruang Wali Kelas · Kelas XII</p>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl"><BriefcaseBusiness size={25}/>Penilaian PKL</h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">Isi 12 aspek Penilaian Industri dan Penilaian Sekolah pada tabel. Nilai akhir serta predikat dihitung otomatis untuk rapor kelas XII semester Ganjil.</p>
        </div>
        <span className="rounded-full border border-line bg-white px-3 py-2 text-[11px] text-muted">{termLabel}</span>
      </div>

      {error && <ErrorState title="Penilaian PKL belum berhasil dimuat" message={error} description="Daftar siswa belum berhasil dibaca. Periksa deployment Apps Script dan sheet PenilaianPKL, lalu coba muat ulang." onRetry={loadRows} retryLabel="Muat ulang daftar siswa"/>}
      {notice && <SuccessMessage message={notice}/>}

      {classes.length === 0 ? (
        <EmptyState icon={Users} title="Belum ada kelas XII yang dikelola" description="Penilaian PKL hanya tersedia untuk kelas XII. Langkah berikutnya: minta Admin menetapkan akun Anda sebagai Wali Kelas pada kelas XII di menu Kelas & Wali."/>
      ) : (
        <>
          <section className="grid gap-3 rounded-2xl border border-line bg-white p-4 shadow-card sm:grid-cols-3 sm:p-5">
            <label className="block min-w-0 sm:col-span-1">
              <span className="form-label">Pilih kelas XII</span>
              <select className="field-control" value={classId} onChange={(event) => setClassId(event.target.value)}>
                {classes.map((item) => <option key={item.classId} value={item.classId}>{item.className} · {item.jurusan || 'Jurusan'}</option>)}
              </select>
            </label>
            <div className="rounded-xl bg-canvas px-4 py-3">
              <p className="text-[11px] text-muted">Jumlah siswa</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-ink">{loadingRows || error ? '—' : rows.length}</p>
            </div>
            <div className="rounded-xl bg-canvas px-4 py-3">
              <p className="text-[11px] text-muted">Penilaian tersimpan</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-ink">{loadingRows || error ? '—' : completedCount} <span className="text-xs font-medium text-muted">/ {loadingRows || error ? '—' : rows.length}</span></p>
            </div>
          </section>

          {locked && <div role="status" className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900"><LockKeyhole size={16} className="mt-0.5 shrink-0"/>Semester Ganjil sedang dikunci oleh Admin. Data PKL tetap dapat dilihat, tetapi tidak dapat diubah atau disimpan.</div>}

          <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
            <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
              <div><h2 className="text-sm font-semibold text-ink">Tabel Penilaian Praktik Kerja Lapangan</h2><p className="mt-1 text-xs text-muted">Lengkapi seluruh aspek untuk memperoleh NA PKL dan predikat.</p></div>
              <label className="relative block w-full sm:max-w-xs">
                <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
                <input className="field-control pl-9" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nama siswa atau NIS…"/>
              </label>
            </div>

            {loadingRows ? <div className="p-3"><TableSkeleton rows={8} columns={12}/></div> : error ? (
              <div className="px-4 py-10 text-center text-xs text-muted">Tabel belum ditampilkan karena data gagal dimuat. Gunakan tombol “Muat ulang daftar siswa” pada pesan kendala di atas.</div>
            ) : rows.length === 0 ? (
              <div className="p-4"><EmptyState icon={Users} title="Belum ada siswa aktif pada kelas ini" description="Data berhasil dibaca, tetapi belum ada siswa aktif pada kelas ini. Periksa data siswa kelas XII pada menu Admin → Siswa."/></div>
            ) : filteredRows.length === 0 ? (
              <div className="p-4"><EmptyState icon={Search} title="Siswa tidak ditemukan" description="Ubah kata kunci pencarian nama atau NIS."/></div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-[2100px] w-full border-collapse text-xs">
                  <thead className="sticky top-0 z-[1] bg-slate-50 text-slate-700">
                    <tr className="border-b border-line">
                      <th rowSpan={3} className="border-r border-line px-3 py-3 text-center">No.</th>
                      <th rowSpan={3} className="border-r border-line px-3 py-3 text-left">NIS</th>
                      <th rowSpan={3} className="border-r border-line px-3 py-3 text-left">Nama Siswa</th>
                      <th colSpan={8} className="border-r border-line bg-brand-50/60 px-3 py-2 text-center font-bold">Penilaian Industri</th>
                      <th colSpan={4} className="border-r border-line bg-slate-100 px-3 py-2 text-center font-bold">Penilaian Sekolah</th>
                      <th colSpan={2} className="border-r border-line bg-amber-50 px-3 py-2 text-center font-bold">NA PKL</th>
                      <th rowSpan={3} className="px-3 py-2 text-center">Aksi</th>
                    </tr>
                    <tr className="border-b border-line">
                      <th colSpan={4} className="border-r border-line px-2 py-2 text-center font-semibold">Aspek Teknis</th>
                      <th colSpan={4} className="border-r border-line px-2 py-2 text-center font-semibold">Aspek Non-Teknis</th>
                      <th colSpan={2} className="border-r border-line px-2 py-2 text-center font-semibold">Pra PKL</th>
                      <th colSpan={2} className="border-r border-line px-2 py-2 text-center font-semibold">Pasca PKL</th>
                      <th rowSpan={2} className="min-w-[110px] border-r border-line bg-amber-50 px-2 py-2 text-center font-semibold">Nilai Akhir</th>
                      <th rowSpan={2} className="min-w-[340px] border-r border-line bg-amber-50 px-2 py-2 text-center font-semibold">Predikat</th>
                    </tr>
                    <tr className="border-b border-line bg-slate-50">
                      {PKL_FIELDS.map((field, index) => <th key={field.key} className={`min-w-[96px] max-w-[112px] px-2 py-2 text-center font-semibold leading-4 ${index === 3 || index === 7 || index === 9 || index === 11 ? 'border-r border-line' : ''}`}>{field.label}</th>)}
                    </tr>
                  </thead>
                  <tbody key={safeCurrentPage + '-' + filteredRows.length}>
                    {pageRows.map((row, rowIndex) => {
                      const studentId = String(row.student.studentId);
                      const draft = drafts[studentId] || EMPTY_SCORES;
                      const calculated = calculatePKL(draft);
                      const isSaving = Boolean(savingRows[studentId]);
                      return (
                        <tr key={studentId} className="pkl-page-row border-b border-line align-top transition-colors hover:bg-slate-50/70"
                          style={{ '--pkl-row-delay': (Math.min(rowIndex, 9) * 32) + 'ms' }}>
                          <td className="border-r border-line px-3 py-3 text-center tabular-nums text-muted">{(safeCurrentPage - 1) * pageSize + rowIndex + 1}</td>
                          <td className="border-r border-line px-3 py-3 tabular-nums text-muted">{row.student.nis || '—'}</td>
                          <td className="border-r border-line px-3 py-3">
                            <div className="min-w-[170px] font-semibold text-ink">{row.student.fullName}</div>
                            {row.pkl?.nilaiAkhir !== undefined && row.pkl?.nilaiAkhir !== null && <span className="mt-1 inline-flex rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-700">Tersimpan</span>}
                            {draft.dirty && <span className="mt-1 inline-flex rounded-full bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-800">Belum disimpan</span>}
                          </td>
                          {PKL_FIELDS.map((field, index) => (
                            <td key={field.key} className={`px-1.5 py-2 text-center ${index === 3 || index === 7 || index === 9 || index === 11 ? 'border-r border-line' : ''}`}>
                              <input
                                type="number" min="0" max="100" step="0.01" inputMode="decimal"
                                value={draft[field.key] ?? ''}
                                disabled={locked || isSaving}
                                onChange={(event) => updateScore(studentId, field.key, event.target.value)}
                                aria-label={field.label + ' · ' + row.student.fullName}
                                title={locked ? 'Semester Ganjil dikunci oleh Admin.' : 'Isi nilai ' + field.label + ' antara 0 sampai 100.'}
                                className="min-h-10 w-[82px] rounded-lg border border-slate-200 bg-white px-2 text-center text-xs font-semibold tabular-nums text-ink outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-50 disabled:cursor-not-allowed disabled:bg-slate-50"
                              />
                            </td>
                          ))}
                          <td className="border-r border-line bg-amber-50/50 px-2 py-3 text-center font-bold tabular-nums text-ink">{calculated ? formatScore(calculated.nilaiAkhir) : '—'}</td>
                          <td className="border-r border-line px-3 py-3">
                            <div className={`min-w-[310px] rounded-lg px-2.5 py-2 text-[11px] leading-5 ${calculated ? calculated.nilaiAkhir >= 78 ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900' : 'bg-slate-50 text-muted'}`}>
                              {calculated ? calculated.predikat : 'Lengkapi 12 aspek untuk menampilkan predikat.'}
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <DisabledHint
                              disabled={locked || !draft.dirty || !calculated || isSaving}
                              message={locked ? 'Semester Ganjil dikunci oleh Admin.' : !draft.dirty ? 'Belum ada perubahan pada baris ini.' : !calculated ? 'Lengkapi seluruh 12 aspek dengan nilai 0–100.' : 'Penyimpanan sedang berlangsung.'}
                            >
                              <button type="button" onClick={() => saveStudent(row)} disabled={locked || !draft.dirty || !calculated || isSaving} className="button-primary min-h-9 gap-1.5 px-3 text-[11px]">
                                <Save size={13}/>{isSaving ? 'Menyimpan…' : 'Simpan'}
                              </button>
                            </DisabledHint>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <div className="flex flex-col gap-3 border-t border-line bg-slate-50 px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
                <span>Menampilkan <strong className="font-semibold text-ink">{firstVisibleRow}–{lastVisibleRow}</strong> dari <strong className="font-semibold text-ink">{filteredRows.length}</strong> siswa · {completedCount} penilaian tersimpan</span>
                <span>{dirtyCount} baris memiliki perubahan yang belum disimpan</span>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <label className="flex items-center gap-2 text-[11px] text-muted">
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
                  <span className="ml-1 whitespace-nowrap text-[10px] text-muted">Halaman {safeCurrentPage} / {totalPages}</span>
                </nav>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
