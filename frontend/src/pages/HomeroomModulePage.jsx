import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle, Award, CalendarDays, CheckCircle2, ClipboardList, GraduationCap,
  Save, Search, Users, Plus, LockKeyhole
} from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { EmptyState, ErrorState, SuccessMessage, TableSkeleton } from '../components/FeedbackStates.jsx';

const SECTIONS = {
  absensi: {
    title: 'Absensi',
    description: 'Isi data sakit, izin, dan tanpa keterangan langsung pada tabel setiap siswa.',
    label: 'Data kehadiran'
  },
  p5: {
    title: 'Deskripsi Kokurikuler',
    description: 'Kelola beberapa tema bersama, kemudian isi nilai dan deskripsi setiap siswa pada tabel.',
    label: 'Penilaian kokurikuler'
  },
  ekskul: {
    title: 'Ekstrakurikuler',
    description: 'Isi kegiatan, predikat atau pencapaian, dan keterangan langsung pada tabel siswa.',
    label: 'Data ekstrakurikuler'
  },
  catatan: {
    title: 'Catatan Wali Kelas',
    description: 'Rerata nilai FINAL, jumlah alpa, predikat kokurikuler, dan catatan otomatis seluruh siswa.',
    label: 'Catatan perkembangan siswa'
  }
};

const EXTRACURRICULAR_PREDICATES = ['Sangat Baik', 'Baik', 'Cukup', 'Kurang'];

const DIMENSIONS = [
  'Keimanan dan ketakwaan terhadap Tuhan Yang Maha Esa',
  'Kewargaan',
  'Penalaran kritis',
  'Kreativitas',
  'Kolaborasi',
  'Kemandirian',
  'Kesehatan',
  'Komunikasi'
];

function parseP5Dimension(value = '') {
  try {
    const parsed = JSON.parse(String(value || ''));
    if (parsed && typeof parsed === 'object') return {
      mainDimension: parsed.mainDimension || '',
      growthDimension: parsed.growthDimension || '',
      processScore: parsed.processScore ?? '',
      productScore: parsed.productScore ?? '',
      reflectionScore: parsed.reflectionScore ?? '',
      finalScore: parsed.finalScore ?? ''
    };
  } catch { /* format lama berupa teks biasa */ }
  const legacy = String(value || '').split(',').map((item) => item.trim()).filter(Boolean);
  return { mainDimension: legacy[0] || '', growthDimension: legacy[1] || '', processScore: '', productScore: '', reflectionScore: '', finalScore: '' };
}

function calculateP5Final(values) {
  const parts = [values.processScore, values.productScore, values.reflectionScore].map((value) => value === '' || value === null || value === undefined ? null : Number(value));
  if (parts.some((value) => value === null || !Number.isFinite(value) || value < 0 || value > 100)) return null;
  return Math.round((parts[0] * 0.4 + parts[1] * 0.35 + parts[2] * 0.25) * 100) / 100;
}

function numberLabel(value) {
  if (value === '' || value === null || value === undefined || !Number.isFinite(Number(value))) return '—';
  return Number(value).toLocaleString('id-ID', { maximumFractionDigits: 2 });
}

function generateP5Description(values, studentName, theme) {
  const finalScore = calculateP5Final(values);
  if (finalScore === null) return 'Lengkapi tiga komponen nilai untuk membuat deskripsi.';
  const name = String(studentName || 'peserta didik').trim();
  const level = String(values.achievementLevel || 'Baik').toLowerCase();
  return 'Ananda ' + name + ' menunjukkan capaian ' + level + ' pada tema ' + theme +
    '. Nilai akhir ' + numberLabel(finalScore) + ' diperoleh dari nilai proses ' +
    numberLabel(values.processScore) + ', produk/karya ' + numberLabel(values.productScore) +
    ', dan refleksi ' + numberLabel(values.reflectionScore) + '.';
}

function generateHomeroomNote(studentName, average, alphaDays, predicates = []) {
  const name = String(studentName || 'peserta didik').trim();
  const alpha = Number(alphaDays || 0);
  const predicateText = [...new Set((Array.isArray(predicates) ? predicates : [predicates]).filter(Boolean))];
  const extra = predicateText.length ? ' Predikat kokurikuler: ' + predicateText.join(', ') + '.' : '';
  if (alpha >= 3) {
    return 'Ananda ' + name + ', tingkatkan kedisiplinan kehadiran di sekolah agar tidak tertinggal materi praktik maupun teori. Biasakan hadir tepat waktu dan tunjukkan tanggung jawab sebagai calon tenaga kerja yang andal.' + extra;
  }
  if (average === null || average === undefined || !Number.isFinite(Number(average))) {
    return 'Ananda ' + name + ', terus ikuti kegiatan pembelajaran dengan tekun. Kelengkapan nilai rapor masih perlu diperiksa agar perkembangan belajar dapat dinilai secara menyeluruh.' + extra;
  }
  if (Number(average) >= 85) {
    return 'Ananda ' + name + ', pertahankan prestasi akademik dan kedisiplinan yang sudah sangat baik. Terus kembangkan tanggung jawab serta jadilah teladan positif bagi teman-teman.' + extra;
  }
  if (Number(average) >= 75 && Number(average) <= 84) {
    return 'Ananda ' + name + ', usaha belajar sudah baik. Tingkatkan ketekunan dan fokus dalam pembelajaran serta praktik agar semakin siap menghadapi dunia kerja.' + extra;
  }
  return 'Ananda ' + name + ', jangan mudah menyerah dalam belajar. Lebih aktiflah bertanya, rajin mengulang materi, dan terus latih keterampilan agar berkembang serta siap menghadapi dunia kerja.' + extra;
}

function reportAverage(report) {
  const scores = (report?.grades || [])
    .filter((item) => String(item.grade?.status || '').toUpperCase() === 'FINAL')
    .map((item) => Number(item.grade?.finalScore))
    .filter((score) => Number.isFinite(score) && score >= 0 && score <= 100);
  return scores.length ? Math.round(scores.reduce((sum, value) => sum + value, 0) / scores.length * 100) / 100 : null;
}

function Field({ label, children }) {
  return <label className="block min-w-0"><span className="form-label">{label}</span>{children}</label>;
}

function SummaryCard({ label, value, helper, icon: Icon }) {
  return <div className="rz-kpi-card rounded-xl border border-line bg-white p-3"><div className="flex items-center justify-between gap-2"><span className="rz-kpi-label text-xs text-muted">{label}</span><Icon size={16} className="rz-kpi-icon text-brand-700"/></div><p className="rz-kpi-num mt-2 text-xl font-bold tabular-nums text-ink">{value}</p><p className="rz-card-sub mt-1 text-xs text-muted">{helper}</p></div>;
}

export default function HomeroomModulePage({ section = 'absensi' }) {
  const { token } = useAuth();
  const config = SECTIONS[section] || SECTIONS.absensi;
  const requestRef = useRef(0);
  const tableRequestRef = useRef(0);
  const studentsScopeRef = useRef('');
  const tableReportsScopeRef = useRef('');
  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState('');
  const [students, setStudents] = useState([]);
  const [term, setTerm] = useState(null);
  const [completeness, setCompleteness] = useState(null);
  const [tableReports, setTableReports] = useState({});
  const [tableReportErrors, setTableReportErrors] = useState({});
  const [retryingReportIds, setRetryingReportIds] = useState({});
  const [search, setSearch] = useState('');
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [loadingTableReports, setLoadingTableReports] = useState(false);
  const [savingRows, setSavingRows] = useState({});
  const savingRowLocks = useRef(new Set());
  const [attendanceDrafts, setAttendanceDrafts] = useState({});
  const [p5Drafts, setP5Drafts] = useState({});
  const [extraDrafts, setExtraDrafts] = useState({});
  const [extraSearch, setExtraSearch] = useState('');
  const [noteDrafts, setNoteDrafts] = useState({});
  const [p5Themes, setP5Themes] = useState([]);
  const [themeInput, setThemeInput] = useState('');
  const [themeLoading, setThemeLoading] = useState(false);
  const [savingThemes, setSavingThemes] = useState(false);
  const savingThemesLock = useRef(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const selectedClass = useMemo(() => classes.find((item) => String(item.classId) === String(classId)) || null, [classes, classId]);
  const completenessRow = useMemo(() => (completeness?.classes || []).find((item) => String(item.classId) === String(classId)) || null, [completeness, classId]);
  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase();
    return students.filter((student) => !query || [student.fullName, student.nis].some((value) => String(value || '').toLowerCase().includes(query)));
  }, [students, search]);
  const locked = Boolean(completeness?.locked);

  const loadInitial = useCallback(async () => {
    setLoadingInitial(true);
    setError('');
    try {
      const [classResult, settingResult] = await Promise.all([
        api.homeroomClasses(token),
        api.getSettings(token)
      ]);
      const nextClasses = classResult.classes || [];
      setClasses(nextClasses);
      setTerm({
        academicYear: settingResult.settings?.activeAcademicYear || '',
        semester: settingResult.settings?.activeSemester || 'GANJIL'
      });
      setClassId((current) => current && nextClasses.some((item) => String(item.classId) === String(current))
        ? current : String(nextClasses[0]?.classId || ''));
    } catch (loadError) {
      setError(loadError.message || 'Data wali kelas belum dapat dimuat.');
    } finally {
      setLoadingInitial(false);
    }
  }, [token]);

  useEffect(() => { loadInitial(); }, [loadInitial]);

  useEffect(() => {
    const requestId = ++requestRef.current;
    if (!classId || !term?.academicYear || !term?.semester) {
      setStudents([]);
      setCompleteness(null);
      setTableReports({});
      setTableReportErrors({});
      setLoadingStudents(false);
      return undefined;
    }
    let active = true;
    const nextScope = [classId, term.academicYear, term.semester].join('|');
    if (studentsScopeRef.current !== nextScope) {
      studentsScopeRef.current = nextScope;
      tableReportsScopeRef.current = nextScope;
      setStudents([]);
      setCompleteness(null);
      setTableReports({});
      setTableReportErrors({});
    }
    setLoadingStudents(true);
    setAttendanceDrafts({});
    setP5Drafts({});
    setExtraDrafts({});
    setNoteDrafts({});
    setError('');
    Promise.all([
      api.homeroomStudents(classId, token),
      api.homeroomCompleteness(term, token)
    ]).then(([studentResult, completenessResult]) => {
      if (!active || requestId !== requestRef.current) return;
      setStudents(studentResult.students || []);
      setCompleteness(completenessResult);
    }).catch((loadError) => {
      if (!active || requestId !== requestRef.current) return;
      // Pertahankan daftar siswa/kelengkapan yang pernah tampil jika hanya koneksi yang terputus.
      if (!['OFFLINE', 'NETWORK_ERROR'].includes(loadError.code)) {
        setStudents([]);
        setCompleteness(null);
      }
      setError(loadError.message || 'Daftar siswa belum dapat dimuat.');
    }).finally(() => {
      if (active && requestId === requestRef.current) setLoadingStudents(false);
    });
    return () => { active = false; };
  }, [classId, term, token]);

  useEffect(() => {
    if (!classId || !term?.academicYear || !term?.semester || !students.length) {
      setTableReports({});
      setTableReportErrors({});
      setLoadingTableReports(false);
      return undefined;
    }
    let active = true;
    const requestId = ++tableRequestRef.current;
    const nextScope = [classId, term.academicYear, term.semester].join('|');
    if (tableReportsScopeRef.current !== nextScope) {
      tableReportsScopeRef.current = nextScope;
      setTableReports({});
      setTableReportErrors({});
    }
    setLoadingTableReports(true);
    (async () => {
      for (let index = 0; index < students.length; index += 4) {
        const batch = students.slice(index, index + 4);
        const results = await Promise.all(batch.map(async (student) => {
          try {
            const result = await api.homeroomReport({ studentId: student.studentId, classId, ...term }, token);
            return { id: String(student.studentId), report: result };
          } catch (loadError) {
            return { id: String(student.studentId), error: loadError };
          }
        }));
        if (!active || requestId !== tableRequestRef.current) return;
        const loaded = results.filter((item) => item.report);
        const failed = results.filter((item) => item.error);
        if (failed.length) setTableReportErrors((current) => ({ ...current, ...Object.fromEntries(failed.map((item) => [item.id, item.error.message || 'Data siswa gagal dimuat.'])) }));
        if (loaded.length) setTableReportErrors((current) => { const next = { ...current }; loaded.forEach((item) => delete next[item.id]); return next; });
        if (loaded.length) {
          setTableReports((current) => ({
            ...current,
            ...Object.fromEntries(loaded.map((item) => [item.id, item.report]))
          }));
        }
      }
    })().catch((loadError) => {
      if (active && requestId === tableRequestRef.current) setError(loadError.message || 'Data tabel siswa belum dapat dimuat.');
    }).finally(() => {
      if (active && requestId === tableRequestRef.current) setLoadingTableReports(false);
    });
    return () => { active = false; };
  }, [classId, students, term, token]);

  useEffect(() => {
    if (section !== 'p5' || !classId || !term) {
      setP5Themes([]);
      return undefined;
    }
    let active = true;
    setThemeLoading(true);
    api.homeroomP5ThemeGet(classId, term, token).then((result) => {
      if (!active) return;
      const rawThemes = Array.isArray(result.themes) ? result.themes : (result.theme ? [result.theme] : []);
      const cleaned = [...new Set(rawThemes.map((value) => String(value || '').trim()).filter(Boolean))];
      setP5Themes(cleaned);
    }).catch((loadError) => {
      if (active) setError(loadError.message || 'Tema kokurikuler belum dapat dimuat.');
    }).finally(() => { if (active) setThemeLoading(false); });
    return () => { active = false; };
  }, [section, classId, term, token]);

  const refreshStudentReport = useCallback(async (studentId) => {
    if (!classId || !term || !studentId) return;
    const result = await api.homeroomReport({ studentId, classId, ...term }, token);
    setTableReports((current) => ({ ...current, [String(studentId)]: result }));
  }, [classId, term, token]);

  const retryStudentReport = useCallback(async (studentId) => {
    const id = String(studentId);
    setRetryingReportIds((current) => ({ ...current, [id]: true }));
    try {
      await refreshStudentReport(studentId);
      setTableReportErrors((current) => { const next = { ...current }; delete next[id]; return next; });
    } catch (loadError) {
      setTableReportErrors((current) => ({ ...current, [id]: loadError.message || 'Data siswa gagal dimuat.' }));
    } finally {
      setRetryingReportIds((current) => { const next = { ...current }; delete next[id]; return next; });
    }
  }, [refreshStudentReport]);

  function setRowSaving(key, value) {
    setSavingRows((current) => {
      const next = { ...current };
      if (value) next[key] = true;
      else delete next[key];
      return next;
    });
  }

  async function saveRow(key, operation, successMessage, studentId, clearDraft) {
    if (locked || savingRowLocks.current.has(key)) return;
    savingRowLocks.current.add(key);
    setRowSaving(key, true);
    setError('');
    setNotice('');
    try {
      await operation();
      if (studentId) await refreshStudentReport(studentId);
      if (clearDraft) clearDraft();
      setNotice(successMessage);
    } catch (saveError) {
      setError(saveError.message || 'Data belum dapat disimpan. Periksa kembali isian baris tersebut.');
    } finally {
      savingRowLocks.current.delete(key);
      setRowSaving(key, false);
    }
  }

  async function saveThemes() {
    if (!classId || !term || !p5Themes.length || locked || savingThemesLock.current) return;
    savingThemesLock.current = true;
    setSavingThemes(true);
    setError('');
    setNotice('');
    try {
      const result = await api.homeroomP5ThemeSave({ classId, ...term, themes: p5Themes }, token);
      const nextThemes = Array.isArray(result.themes) ? result.themes : p5Themes;
      setP5Themes(nextThemes);
      setNotice('Daftar tema kokurikuler tersimpan dan berlaku untuk seluruh siswa pada kelas ini.');
    } catch (saveError) {
      setError(saveError.message || 'Daftar tema kokurikuler belum dapat disimpan.');
    } finally {
      savingThemesLock.current = false;
      setSavingThemes(false);
    }
  }

  function addTheme() {
    const theme = themeInput.trim().replace(/\s+/g, ' ');
    if (!theme) return;
    if (theme.length > 150) { setError('Nama tema maksimal 150 karakter.'); return; }
    if (p5Themes.some((item) => item.toLowerCase() === theme.toLowerCase())) { setError('Tema tersebut sudah ada dalam daftar.'); return; }
    if (p5Themes.length >= 10) { setError('Maksimal 10 tema kokurikuler dalam satu kelas dan semester.'); return; }
    setP5Themes((current) => [...current, theme]);
    setThemeInput('');
    setError('');
    setNotice('Tema ditambahkan ke daftar. Tekan Simpan daftar tema untuk menerapkannya pada seluruh siswa.');
  }

  const termLabel = term
    ? term.academicYear + ' · ' + (String(term.semester).toUpperCase() === 'GENAP' ? 'Genap' : 'Ganjil')
    : 'Periode aktif';

  if (loadingInitial) return <div className="space-y-4"><div className="rounded-xl border border-line bg-white p-5"><div className="skeleton-shimmer h-3 w-32 rounded"/><div className="skeleton-shimmer mt-3 h-6 w-48 rounded"/><div className="skeleton-shimmer mt-2 h-3 w-64 max-w-full rounded"/></div><TableSkeleton rows={7} columns={section === 'p5' ? 8 : 6}/></div>;

  return (
    <div className={section === 'absensi' ? "rz-homeroom-attendance space-y-5" : "space-y-5"}>
      <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink sm:text-[22px]">{config.title}</h1>
        </div>
        <span className="rounded-full border border-line bg-white px-3 py-2 text-xs text-muted">{termLabel}</span>
      </div>

      {error && <ErrorState title="Data atau perubahan belum berhasil" message={error} description="Periksa koneksi dan isian. Data tabel yang sudah pernah tampil tetap dipertahankan saat jaringan terputus."/>}
      {notice && <SuccessMessage message={notice}/>}

      {classes.length === 0 ? (
        <EmptyState icon={Users} title="Belum ada kelas tanggung jawab" description="Langkah berikutnya: hubungi Admin agar akun Anda ditetapkan sebagai Wali Kelas pada menu Kelas & Wali."/>
      ) : <>
        <section className="rounded-xl border border-line bg-white p-4 shadow-card sm:p-5">
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
            <Field label="Pilih kelas yang dikelola">
              <select className="field-control form-select" value={classId} onChange={(event) => setClassId(event.target.value)}>
                {classes.map((item) => <option key={item.classId} value={item.classId}>{item.className} · {item.jurusan || 'Program keahlian'}</option>)}
              </select>
            </Field>
            <div className="flex items-center gap-2 rounded-xl bg-canvas px-3.5 py-3 text-xs"><span className="text-muted">Jumlah siswa</span><strong className="text-base tabular-nums text-ink">{students.length}</strong></div>
          </div>
        </section>

        {locked && <div role="alert" className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900"><LockKeyhole size={15}/>Semester sedang dikunci oleh Admin. Tabel tetap dapat dilihat, tetapi penyuntingan dan penyimpanan dinonaktifkan.</div>}

        {loadingStudents || loadingTableReports ? (
          <TableSkeleton rows={8} columns={section === 'p5' ? 9 : section === 'catatan' ? 7 : 6}/>
        ) : students.length === 0 ? (
          <EmptyState icon={Users} title="Belum ada siswa aktif pada kelas ini" description="Langkah berikutnya: periksa menu Siswa di Admin dan pastikan peserta didik pada kelas ini berstatus aktif."/>
        ) : section === 'absensi' ? (
          <section className="overflow-hidden rounded-xl border border-line bg-white shadow-card">
            <div className="flex flex-col gap-2 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
              <div><h2 className="text-sm font-semibold text-ink">Tabel absensi siswa</h2><p className="mt-1 text-xs text-muted">Ubah angka langsung pada baris siswa, kemudian tekan Simpan pada baris yang sama.</p></div>
              <div className="relative w-full sm:max-w-xs"><Search size={15} className="pointer-events-none absolute left-3 top-3.5 text-slate-400"/><input type="search" aria-label="Cari nama siswa atau NIS" className="field-control pl-9" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nama siswa atau NIS…"/></div>
            </div>
            <div className="homeroom-attendance-table-region overflow-x-auto" role="region" aria-label="Tabel absensi siswa" tabIndex={0}>
              <table className="homeroom-attendance-data-table w-full min-w-[850px] border-collapse text-left text-sm">
                <thead className="bg-slate-50 text-muted"><tr><th className="px-3 py-3 text-center font-semibold">No.</th><th className="px-3 py-3 font-semibold">Nama siswa</th><th className="px-3 py-3 font-semibold">NIS</th><th className="px-3 py-3 text-center font-semibold">Sakit</th><th className="px-3 py-3 text-center font-semibold">Izin</th><th className="px-3 py-3 text-center font-semibold">Tanpa keterangan</th><th className="px-3 py-3 text-center font-semibold">Total</th><th className="px-3 py-3 text-right font-semibold">Aksi</th></tr></thead>
                <tbody>
                  {filteredStudents.map((student, index) => {
                    const id = String(student.studentId);
                    const report = tableReports[id];
                    const reportError = tableReportErrors[id];
                    if (!report && reportError) return <tr key={id}>
                      <td className="px-3 py-3 text-center tabular-nums text-muted">{index + 1}</td>
                      <td className="px-3 py-3 font-semibold text-ink">{student.fullName}<span className="mt-1 block text-xs font-normal text-muted">NIS {student.nis || '—'}</span></td>
                      <td colSpan={6} className="px-3 py-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                          <span className="text-rose-700" role="alert">Data absensi belum berhasil dimuat. {reportError}</span>
                          <button type="button" className="button-secondary min-h-10" disabled={Boolean(retryingReportIds[id])} onClick={() => retryStudentReport(id)}>{retryingReportIds[id] ? 'Memuat…' : 'Coba lagi'}</button>
                        </div>
                      </td>
                    </tr>;
                    const attendance = report?.attendance || {};
                    const draft = { sakitDays: String(attendance.sakitDays ?? 0), izinDays: String(attendance.izinDays ?? 0), alphaDays: String(attendance.alphaDays ?? 0), ...(attendanceDrafts[id] || {}) };
                    const total = Number(draft.sakitDays || 0) + Number(draft.izinDays || 0) + Number(draft.alphaDays || 0);
                    const saving = Boolean(savingRows['attendance:' + id]);
                    const invalid = ['sakitDays', 'izinDays', 'alphaDays'].some((field) => draft[field] === '' || !Number.isInteger(Number(draft[field])) || Number(draft[field]) < 0 || Number(draft[field]) > 366);
                    return <tr key={id} className="border-t border-line hover:bg-slate-50">
                      <td data-label="No." className="px-3 py-2.5 text-center tabular-nums text-muted">{index + 1}</td>
                      <td data-label="Nama siswa" className="px-3 py-2.5 font-semibold text-ink">{student.fullName}</td>
                      <td data-label="NIS" className="px-3 py-2.5 tabular-nums text-muted">{student.nis || '—'}</td>
                      {['sakitDays', 'izinDays', 'alphaDays'].map((field) => <td key={field} data-label={field === 'sakitDays' ? 'Sakit' : field === 'izinDays' ? 'Izin' : 'Tanpa keterangan'} className="px-2 py-2 text-center"><input type="number" min="0" max="366" step="1" inputMode="numeric" aria-label={field + ' ' + student.fullName} value={draft[field]} disabled={locked || saving} onChange={(event) => setAttendanceDrafts((current) => ({ ...current, [id]: { ...(current[id] || {}), [field]: event.target.value } }))} className="min-h-10 w-[78px] rounded-md border border-[#dce3ef] bg-white px-2 text-center text-xs font-semibold tabular-nums text-ink outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-50 disabled:bg-slate-50"/></td>)}
                      <td data-label="Total" className="px-3 py-2.5 text-center font-semibold tabular-nums text-ink">{total}</td>
                      <td data-label="Aksi" className="px-3 py-2.5 text-right"><button type="button" disabled={locked || saving || invalid} title={locked ? 'Semester sedang dikunci oleh Admin. Minta Admin membuka kunci sebelum mengubah absensi.' : invalid ? 'Isi setiap jumlah hari dengan bilangan bulat 0 sampai 366.' : saving ? 'Absensi sedang disimpan.' : 'Simpan absensi siswa ini'} onClick={() => saveRow('attendance:' + id, async () => {
                        await api.homeroomAttendanceSave({ studentId: id, classId, ...term, sakitDays: Number(draft.sakitDays), izinDays: Number(draft.izinDays), alphaDays: Number(draft.alphaDays) }, token);
                      }, 'Absensi ' + student.fullName + ' berhasil disimpan.', id, () => setAttendanceDrafts((current) => { const next = { ...current }; delete next[id]; return next; }))} className="button-primary min-h-[44px] px-3 text-xs"><Save size={13} className="mr-1 inline"/>{saving ? 'Menyimpan…' : 'Simpan'}</button></td>
                    </tr>;
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ) : section === 'p5' ? (
          <div className="space-y-4">
            <section className="rounded-xl border border-line bg-white p-4 shadow-card sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div><p className="text-xs font-bold uppercase tracking-[0.13em] text-brand-700">Tema bersama</p><h2 className="mt-1 text-sm font-semibold text-ink">Tema kokurikuler untuk seluruh siswa</h2><p className="mt-1 text-xs leading-5 text-muted">Boleh lebih dari satu tema. Setiap tema akan dibuatkan penilaian terpisah untuk setiap siswa.</p></div>
                <span className="rounded-full bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700">Maksimal 10 tema</span>
              </div>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input className="field-control min-w-0 flex-1" value={themeInput} maxLength={150} placeholder="Masukkan nama tema, lalu klik Tambah tema" onChange={(event) => setThemeInput(event.target.value)} disabled={locked || themeLoading}/>
                <button type="button" className="button-secondary min-h-10 gap-2" disabled={locked || themeLoading || !themeInput.trim()} onClick={addTheme}><Plus size={14}/>Tambah tema</button>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {p5Themes.length ? p5Themes.map((theme, index) => <span key={theme} className="inline-flex items-center gap-2 rounded-full border border-brand-100 bg-brand-50 px-3 py-1.5 text-xs font-medium text-brand-800"><strong>{index + 1}.</strong>{theme}</span>) : <p className="text-xs text-muted">Belum ada tema. Tambahkan setidaknya satu tema untuk membuka tabel nilai kokurikuler.</p>}
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                <p className="text-xs text-muted">Tema berlaku sama untuk semua siswa di kelas dan semester yang dipilih.</p>
                <button type="button" className="button-primary min-h-10 gap-2" disabled={locked || savingThemes || !p5Themes.length} onClick={saveThemes}><Save size={14}/>{savingThemes ? 'Menyimpan tema…' : 'Simpan daftar tema'}</button>
              </div>
            </section>

            {p5Themes.length ? <section className="overflow-hidden rounded-xl border border-line bg-white shadow-card">
              <div className="flex flex-col gap-2 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
                <div><h2 className="text-sm font-semibold text-ink">Tabel nilai dan deskripsi kokurikuler</h2><p className="mt-1 text-xs text-muted">Satu baris untuk setiap pasangan siswa dan tema. Nilai akhir dihitung otomatis.</p></div>
                <div className="relative w-full sm:max-w-xs"><Search size={15} className="pointer-events-none absolute left-3 top-3.5 text-slate-400"/><input aria-label="Cari nama siswa atau NIS" type="search" className="field-control pl-9" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nama siswa atau NIS…"/></div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1360px] border-collapse text-left text-sm">
                  <thead className="bg-slate-50 text-muted"><tr><th className="px-3 py-3 text-center font-semibold">No.</th><th className="px-3 py-3 font-semibold">Nama siswa</th><th className="min-w-[180px] px-3 py-3 font-semibold">Tema</th><th className="px-3 py-3 text-center font-semibold">Proses (40%)</th><th className="px-3 py-3 text-center font-semibold">Produk/Karya (35%)</th><th className="px-3 py-3 text-center font-semibold">Refleksi (25%)</th><th className="px-3 py-3 text-center font-semibold">Nilai akhir</th><th className="px-3 py-3 font-semibold">Predikat</th><th className="min-w-[260px] px-3 py-3 font-semibold">Deskripsi kokurikuler</th><th className="px-3 py-3 text-right font-semibold">Aksi</th></tr></thead>
                  <tbody>
                    {filteredStudents.flatMap((student, studentIndex) => p5Themes.map((theme, themeIndex) => {
                      const id = String(student.studentId);
                      const report = tableReports[id];
                      if (tableReportErrors[id] && !report) {
                        return themeIndex === 0 ? <tr key={id + '|load-error'} className="border-t border-line">
                          <td colSpan={10} className="px-4 py-4">
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                              <div className="min-w-0"><p className="text-sm font-semibold text-ink">{student.fullName} · Data belum termuat</p><p className="mt-1 text-xs text-muted">{tableReportErrors[id]}</p></div>
                              <button type="button" className="button-secondary min-h-[44px] shrink-0 gap-2" disabled={Boolean(retryingReportIds[id])} onClick={() => retryStudentReport(id)}><Search size={14}/>{retryingReportIds[id] ? 'Memuat ulang…' : 'Coba muat ulang'}</button>
                            </div>
                          </td>
                        </tr> : null;
                      }
                      const existing = (report?.p5 || []).find((item) => String(item.theme || '').trim().toLowerCase() === theme.toLowerCase()) || null;
                      const rowKey = id + '|' + theme;
                      const values = parseP5Dimension(existing?.dimension);
                      const draft = { processScore: values.processScore === '' ? '' : String(values.processScore), productScore: values.productScore === '' ? '' : String(values.productScore), reflectionScore: values.reflectionScore === '' ? '' : String(values.reflectionScore), achievementLevel: existing?.achievementLevel || 'Baik', ...(p5Drafts[rowKey] || {}) };
                      const finalScore = calculateP5Final(draft);
                      const description = generateP5Description(draft, student.fullName, theme);
                      const saving = Boolean(savingRows['p5:' + rowKey]);
                      return <tr key={rowKey} className="border-t border-line align-top hover:bg-slate-50">
                        <td data-label="No." className="px-3 py-3 text-center tabular-nums text-muted">{studentIndex + 1}.{themeIndex + 1}</td>
                        <td data-label="Nama siswa" className="px-3 py-3 font-semibold text-ink">{student.fullName}<span className="mt-1 block text-xs font-normal text-muted">NIS {student.nis || '—'}</span></td>
                        <td data-label="Tema" className="px-3 py-3 font-medium text-ink">{theme}</td>
                        {['processScore', 'productScore', 'reflectionScore'].map((field) => <td key={field} data-label={field === 'processScore' ? 'Proses (40%)' : field === 'productScore' ? 'Produk/Karya (35%)' : 'Refleksi (25%)'} className="px-2 py-2 text-center"><input type="number" min="0" max="100" step="0.01" inputMode="decimal" aria-label={field + ' ' + student.fullName + ' ' + theme} placeholder="—" value={draft[field]} disabled={locked || saving} onChange={(event) => setP5Drafts((current) => ({ ...current, [rowKey]: { ...(current[rowKey] || {}), [field]: event.target.value } }))} className="min-h-10 w-[84px] rounded-md border border-[#dce3ef] bg-white px-2 text-center text-xs font-semibold tabular-nums text-ink outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-50 disabled:bg-slate-50"/></td>)}
                        <td data-label="Nilai akhir" className="px-3 py-3 text-center font-bold tabular-nums text-brand-700">{finalScore === null ? '—' : numberLabel(finalScore)}</td>
                        <td data-label="Predikat" className="px-3 py-2"><select className="field-control form-select min-h-10 min-w-[120px] text-xs" value={draft.achievementLevel} disabled={locked || saving} onChange={(event) => setP5Drafts((current) => ({ ...current, [rowKey]: { ...(current[rowKey] || {}), achievementLevel: event.target.value } }))}><option>Sangat Baik</option><option>Baik</option><option>Cukup</option><option>Kurang</option></select></td>
                        <td data-label="Deskripsi" className="max-w-[360px] whitespace-normal px-3 py-3 leading-5 text-muted">{description}</td>
                        <td data-label="Aksi" className="px-3 py-3 text-right"><button type="button" className="button-primary min-h-9 whitespace-nowrap px-3 text-xs" disabled={locked || saving || finalScore === null} title={locked ? 'Semester sedang dikunci oleh Admin.' : finalScore === null ? 'Lengkapi nilai Proses, Produk/Karya, dan Refleksi terlebih dahulu.' : saving ? 'Penilaian sedang disimpan.' : 'Simpan penilaian tema ini'} onClick={() => saveRow('p5:' + rowKey, async () => {
                          await api.homeroomP5Save({ p5Id: existing?.p5Id || '', studentId: id, studentName: student.fullName, classId, ...term, theme, processScore: Number(draft.processScore), productScore: Number(draft.productScore), reflectionScore: Number(draft.reflectionScore), finalScore, achievementLevel: draft.achievementLevel }, token);
                        }, 'Kokurikuler ' + theme + ' untuk ' + student.fullName + ' berhasil disimpan.', id, () => setP5Drafts((current) => { const next = { ...current }; delete next[rowKey]; return next; }))}><Save size={13} className="mr-1 inline"/>{saving ? 'Menyimpan…' : 'Simpan'}</button></td>
                      </tr>;
                    }))}
                  </tbody>
                </table>
              </div>
            </section> : null}
          </div>
        ) : section === 'ekskul' ? (
          <section className="overflow-hidden rounded-xl border border-line bg-white shadow-card">
            <div className="flex flex-col gap-2 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
              <div><h2 className="text-sm font-semibold text-ink">Tabel ekstrakurikuler siswa</h2><p className="mt-1 text-xs text-muted">Setiap kegiatan memiliki baris tersendiri. Baris kosong tersedia untuk menambahkan kegiatan baru.</p></div>
              <div className="relative w-full sm:max-w-xs"><Search size={15} className="pointer-events-none absolute left-3 top-3.5 text-slate-400"/><input type="search" aria-label="Cari nama siswa atau NIS" className="field-control pl-9" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nama siswa atau NIS…"/></div>
            </div>
            <div className="overflow-x-auto" role="region" aria-label="Tabel ekstrakurikuler siswa" tabIndex={0}>
              <table className="w-full min-w-[1120px] border-collapse text-left text-sm">
                <thead className="bg-slate-50 text-muted"><tr><th className="px-3 py-3 text-center font-semibold">No.</th><th className="px-3 py-3 font-semibold">Nama siswa</th><th className="min-w-[180px] px-3 py-3 font-semibold">Nama kegiatan</th><th className="min-w-[180px] px-3 py-3 font-semibold">Predikat / pencapaian</th><th className="min-w-[300px] px-3 py-3 font-semibold">Keterangan</th><th className="px-3 py-3 text-right font-semibold">Aksi</th></tr></thead>
                <tbody>
                  {filteredStudents.flatMap((student, studentIndex) => {
                    const id = String(student.studentId);
                    const report = tableReports[id];
                    if (!report && tableReportErrors[id]) return <tr key={id + '|load-error'} className="border-t border-line">
                      <td colSpan={6} className="px-4 py-4">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0"><p className="text-sm font-semibold text-ink">{student.fullName} · Data belum termuat</p><p className="mt-1 text-xs text-muted">{tableReportErrors[id]}</p></div>
                          <button type="button" className="button-secondary min-h-[44px] shrink-0 gap-2" disabled={Boolean(retryingReportIds[id])} onClick={() => retryStudentReport(id)}><Search size={14}/>{retryingReportIds[id] ? 'Memuat ulang…' : 'Coba muat ulang'}</button>
                        </div>
                      </td>
                    </tr>;
                    const records = report?.extracurriculars || [];
                    const rowItems = [...records.map((item) => ({ item, rowKey: String(item.extracurricularId), isNew: false })), { item: null, rowKey: 'new:' + id, isNew: true }];
                    return rowItems.map(({ item, rowKey, isNew }, rowIndex) => {
                      const draft = { activityName: item?.activityName || '', achievement: item?.achievement || '', description: item?.description || '', ...(extraDrafts[rowKey] || {}) };
                      const saving = Boolean(savingRows['extra:' + rowKey]);
                      return <tr key={rowKey} className="border-t border-line align-top hover:bg-slate-50">
                        <td data-label="No." className="px-3 py-3 text-center tabular-nums text-muted">{rowIndex === 0 ? studentIndex + 1 : ''}</td>
                        <td data-label="Nama siswa" className="px-3 py-3 font-semibold text-ink">{rowIndex === 0 ? student.fullName : <span className="text-muted">↳ {student.fullName}</span>}<span className="mt-1 block text-xs font-normal text-muted">NIS {student.nis || '—'}</span></td>
                        <td data-label="Nama kegiatan" className="px-2 py-2"><input className="field-control min-h-10 text-xs" value={draft.activityName} maxLength={150} placeholder="Nama kegiatan" disabled={locked || saving} onChange={(event) => setExtraDrafts((current) => ({ ...current, [rowKey]: { ...(current[rowKey] || {}), activityName: event.target.value } }))}/></td>
                        <td data-label="Predikat" className="px-2 py-2"><select className="field-control form-select min-h-10 text-xs" value={draft.achievement} disabled={locked || saving} aria-label={'Predikat ekstrakurikuler ' + student.fullName} onChange={(event) => setExtraDrafts((current) => ({ ...current, [rowKey]: { ...(current[rowKey] || {}), achievement: event.target.value } }))}><option value="">Pilih predikat</option>{draft.achievement && !EXTRACURRICULAR_PREDICATES.includes(draft.achievement) && <option value={draft.achievement}>Data lama: {draft.achievement}</option>}{EXTRACURRICULAR_PREDICATES.map((predicate) => <option key={predicate} value={predicate}>{predicate}</option>)}</select></td>
                        <td data-label="Keterangan" className="px-2 py-2"><textarea className="field-control min-h-10 text-xs" rows={2} value={draft.description} placeholder="Keterangan kegiatan" disabled={locked || saving} onChange={(event) => setExtraDrafts((current) => ({ ...current, [rowKey]: { ...(current[rowKey] || {}), description: event.target.value } }))}/></td>
                        <td data-label="Aksi" className="px-3 py-3 text-right"><button type="button" className="button-primary min-h-9 whitespace-nowrap px-3 text-xs" disabled={locked || saving || !draft.activityName.trim() || (isNew && !EXTRACURRICULAR_PREDICATES.includes(draft.achievement))} title={locked ? 'Semester sedang dikunci oleh Admin.' : !draft.activityName.trim() ? 'Isi nama kegiatan terlebih dahulu.' : (isNew && !EXTRACURRICULAR_PREDICATES.includes(draft.achievement)) ? 'Pilih predikat ekstrakurikuler terlebih dahulu.' : 'Simpan kegiatan ekstrakurikuler'} onClick={() => saveRow('extra:' + rowKey, async () => {
                          await api.homeroomExtracurricularSave({ extracurricularId: isNew ? '' : item.extracurricularId, studentId: id, classId, ...term, activityName: draft.activityName.trim(), achievement: draft.achievement, description: draft.description }, token);
                        }, (isNew ? 'Kegiatan baru' : 'Kegiatan') + ' ekstrakurikuler ' + student.fullName + ' berhasil disimpan.', id, () => setExtraDrafts((current) => { const next = { ...current }; delete next[rowKey]; return next; }))}><Save size={13} className="mr-1 inline"/>{saving ? 'Menyimpan…' : isNew ? 'Tambah' : 'Simpan'}</button></td>
                      </tr>;
                    });
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ) : (
          <section className="overflow-hidden rounded-xl border border-line bg-white shadow-card">
            <div className="flex flex-col gap-2 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
              <div><h2 className="text-sm font-semibold text-ink">Tabel catatan wali kelas</h2><p className="mt-1 text-xs text-muted">Catatan otomatis berdasarkan rerata nilai FINAL, alpa, dan predikat semua tema kokurikuler. Dapat disunting langsung.</p></div>
              <div className="relative w-full sm:max-w-xs"><Search size={15} className="pointer-events-none absolute left-3 top-3.5 text-slate-400"/><input type="search" aria-label="Cari nama siswa atau NIS" className="field-control pl-9" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nama siswa atau NIS…"/></div>
            </div>
            <div className="overflow-x-auto" role="region" aria-label="Tabel catatan wali kelas siswa" tabIndex={0}>
              <table className="w-full min-w-[1250px] border-collapse text-left text-sm">
                <thead className="bg-slate-50 text-muted"><tr><th className="px-3 py-3 text-center font-semibold">No.</th><th className="px-3 py-3 font-semibold">Nama siswa</th><th className="px-3 py-3 text-center font-semibold">Rerata nilai rapor</th><th className="px-3 py-3 text-center font-semibold">Tanpa keterangan</th><th className="px-3 py-3 font-semibold">Predikat kokurikuler</th><th className="min-w-[430px] px-3 py-3 font-semibold">Catatan wali kelas otomatis</th><th className="px-3 py-3 text-right font-semibold">Aksi</th></tr></thead>
                <tbody>
                  {filteredStudents.map((student, index) => {
                    const id = String(student.studentId);
                    const report = tableReports[id];
                    const reportError = tableReportErrors[id];
                    if (!report) return <tr key={id + '|report-status'} className="border-t border-line">
                      <td colSpan={7} className="px-4 py-4">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between" aria-live="polite">
                          <div className="min-w-0"><p className="text-sm font-semibold text-ink">{student.fullName} · {reportError ? 'Data belum termuat' : loadingTableReports ? 'Memuat data rapor…' : 'Data rapor belum tersedia'}</p>{reportError && <p className="mt-1 text-xs text-muted">{reportError}</p>}</div>
                          {!loadingTableReports && <button type="button" className="button-secondary min-h-[44px] shrink-0 gap-2" disabled={Boolean(retryingReportIds[id])} onClick={() => retryStudentReport(id)}><Search size={14}/>{retryingReportIds[id] ? 'Memuat ulang…' : 'Coba muat ulang'}</button>}
                        </div>
                      </td>
                    </tr>;
                    const average = report ? reportAverage(report) : null;
                    const alpha = report?.attendance?.alphaDays;
                    const predicates = [...new Set((report?.p5 || []).map((item) => item.achievementLevel).filter(Boolean))];
                    const generated = generateHomeroomNote(student.fullName, average, alpha, predicates);
                    const note = report?.homeroomNote || generated;
                    const draft = noteDrafts[id] ?? note;
                    const saving = Boolean(savingRows['note:' + id]);
                    return <tr key={id} className="border-t border-line align-top hover:bg-slate-50">
                      <td data-label="No." className="px-3 py-3 text-center tabular-nums text-muted">{index + 1}</td>
                      <td data-label="Nama siswa" className="px-3 py-3 font-semibold text-ink">{student.fullName}<span className="mt-1 block text-xs font-normal text-muted">NIS {student.nis || '—'}</span></td>
                      <td data-label="Rerata nilai rapor" className="px-3 py-3 text-center font-semibold tabular-nums">{average === null ? '—' : numberLabel(average)}</td>
                      <td data-label="Tanpa keterangan" className="px-3 py-3 text-center tabular-nums">{alpha === null || alpha === undefined || alpha === '' ? '—' : numberLabel(alpha)}</td>
                      <td data-label="Predikat kokurikuler" className="px-3 py-3">{predicates.length ? predicates.join(', ') : 'Belum dinilai'}</td>
                      <td data-label="Catatan wali kelas" className="px-2 py-2"><textarea aria-label={'Catatan wali kelas ' + student.fullName} className="field-control min-h-24 text-xs leading-5" rows={3} maxLength={2000} value={draft} disabled={locked || saving} onChange={(event) => setNoteDrafts((current) => ({ ...current, [id]: event.target.value }))}/><span className="mt-1 block text-right text-xs text-muted">{draft.length}/2000</span></td>
                      <td data-label="Aksi" className="px-3 py-3 text-right"><button type="button" className="button-primary min-h-9 whitespace-nowrap px-3 text-xs" disabled={locked || saving || !draft.trim() || !report} title={locked ? 'Semester sedang dikunci oleh Admin.' : !report ? 'Data rapor siswa belum termuat.' : !draft.trim() ? 'Tulis catatan wali kelas sebelum menyimpan.' : 'Simpan catatan wali kelas'} onClick={() => saveRow('note:' + id, async () => {
                        await api.homeroomNoteSave({ studentId: id, classId, ...term, note: draft }, token);
                      }, 'Catatan wali kelas ' + student.fullName + ' berhasil disimpan.', id, () => setNoteDrafts((current) => { const next = { ...current }; delete next[id]; return next; }))}><Save size={13} className="mr-1 inline"/>{saving ? 'Menyimpan…' : 'Simpan'}</button></td>
                    </tr>;
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

      </>}
    </div>
  );
}
