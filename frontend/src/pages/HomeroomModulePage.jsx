import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle, Award, CalendarDays, CheckCircle2, ClipboardList, GraduationCap,
  Save, Search, Users
} from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';

const SECTIONS = {
  absensi: {
    title: 'Absensi',
    description: 'Kelola jumlah hari sakit, izin, dan tanpa keterangan setiap peserta didik.',
    label: 'Data kehadiran'
  },
  p5: {
    title: 'Deskripsi Kokurikuler',
    description: 'Tentukan satu tema untuk seluruh siswa, lalu isi tiga komponen nilai dan deskripsi setiap peserta didik.',
    label: 'Penilaian kokurikuler'
  },
  ekskul: {
    title: 'Ekstrakurikuler',
    description: 'Kelola nama kegiatan, predikat atau pencapaian, serta keterangan ekstrakurikuler siswa.',
    label: 'Data ekstrakurikuler'
  },
  catatan: {
    title: 'Catatan Wali Kelas',
    description: 'Tinjau rerata nilai rapor, jumlah alpa, predikat kokurikuler, dan catatan otomatis.',
    label: 'Catatan perkembangan siswa'
  }
};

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

const emptyAttendance = () => ({ sakitDays: '0', izinDays: '0', alphaDays: '0' });
const emptyExtra = () => ({ extracurricularId: '', activityName: '', achievement: '', description: '' });
const emptyP5 = () => ({ p5Id: '', processScore: '', productScore: '', reflectionScore: '', achievementLevel: 'Baik', mainDimension: '', growthDimension: '' });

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

function formatP5Dimensions(value = '') {
  const parsed = parseP5Dimension(value);
  return [parsed.mainDimension, parsed.growthDimension].filter(Boolean).join(' · ');
}

function calculateP5Final(form) {
  const values = [form.processScore, form.productScore, form.reflectionScore].map((value) => value === '' ? null : Number(value));
  if (values.some((value) => value === null || !Number.isFinite(value) || value < 0 || value > 100)) return null;
  return Math.round((values[0] * 0.4 + values[1] * 0.35 + values[2] * 0.25) * 100) / 100;
}

function generateP5Description(form, studentName, theme) {
  const finalScore = calculateP5Final(form);
  if (finalScore === null) return 'Lengkapi nilai proses, produk/karya, dan refleksi untuk membuat deskripsi kokurikuler.';
  const name = String(studentName || 'peserta didik').trim();
  const level = String(form.achievementLevel || 'Baik').toLowerCase();
  return `Ananda ${name} menunjukkan capaian ${level} pada tema ${theme || 'kokurikuler'}. Nilai akhir ${finalScore} diperoleh dari nilai proses ${Number(form.processScore)}, produk/karya ${Number(form.productScore)}, dan refleksi ${Number(form.reflectionScore)}.`;
}

function generateHomeroomNote(studentName, average, alphaDays, kokurikulerPredicate) {
  const name = String(studentName || 'Ananda').trim();
  const alpha = Number(alphaDays || 0);
  const predicate = kokurikulerPredicate && kokurikulerPredicate !== 'Belum dinilai'
    ? ` Predikat kokurikuler: ${kokurikulerPredicate}.`
    : '';
  if (alpha >= 3) {
    return `Ananda ${name}, tingkatkan kedisiplinan kehadiran di sekolah agar tidak tertinggal materi praktik maupun teori. Biasakan hadir tepat waktu dan tunjukkan tanggung jawab sebagai calon tenaga kerja yang andal.${predicate}`;
  }
  if (average === null || average === undefined || !Number.isFinite(Number(average))) {
    return `Ananda ${name}, terus ikuti kegiatan pembelajaran dengan tekun. Kelengkapan nilai rapor masih perlu diperiksa agar perkembangan belajar dapat dinilai secara menyeluruh.${predicate}`;
  }
  if (Number(average) >= 85) {
    return `Ananda ${name}, pertahankan prestasi akademik dan kedisiplinan yang sudah sangat baik. Terus kembangkan tanggung jawab serta jadilah teladan positif bagi teman-teman.${predicate}`;
  }
  if (Number(average) >= 75 && Number(average) <= 84) {
    return `Ananda ${name}, usaha belajar sudah baik. Tingkatkan ketekunan dan fokus dalam pembelajaran serta praktik agar semakin siap menghadapi dunia kerja.${predicate}`;
  }
  return `Ananda ${name}, jangan mudah menyerah dalam belajar. Lebih aktiflah bertanya, rajin mengulang materi, dan terus latih keterampilan agar berkembang serta siap menghadapi dunia kerja.${predicate}`;
}

function Field({ label, children, hint }) {
  return <label className="block min-w-0"><span className="form-label">{label}</span>{children}{hint && <span className="mt-1 block text-[10px] leading-4 text-muted">{hint}</span>}</label>;
}

function SummaryCard({ label, value, helper, icon: Icon, tone = 'blue' }) {
  const tones = { blue: 'bg-brand-50 text-brand-700', amber: 'bg-amber-50 text-amber-800', green: 'bg-emerald-50 text-emerald-700', red: 'bg-red-50 text-red-700', violet: 'bg-violet-50 text-violet-700' };
  return <section className="rounded-xl border border-line bg-white p-3.5 shadow-card"><div className="flex items-center justify-between gap-2"><span className="text-[11px] font-medium text-muted">{label}</span><span className={`flex h-8 w-8 items-center justify-center rounded-lg ${tones[tone]}`}><Icon size={16}/></span></div><p className="mt-2 text-xl font-bold tabular-nums text-ink">{value}</p><p className="mt-1 text-[10px] text-muted">{helper}</p></section>;
}

function StudentSelector({ students, selectedId, onSelect, search, onSearch, loading }) {
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return students.filter((student) => !query || [student.fullName, student.nis].some((value) => String(value || '').toLowerCase().includes(query)));
  }, [students, search]);
  return (
    <section className="min-w-0 rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
      <div className="flex items-center justify-between gap-2"><h2 className="text-sm font-semibold text-ink">Daftar siswa</h2><span className="rounded-full bg-canvas px-2.5 py-1 text-[10px] font-semibold text-muted">{students.length} siswa</span></div>
      <div className="relative mt-3"><Search size={15} className="pointer-events-none absolute left-3 top-3.5 text-slate-400"/><input type="search" className="field-control pl-9" value={search} onChange={(event) => onSearch(event.target.value)} placeholder="Cari nama siswa atau NIS…"/></div>
      {loading ? <div className="py-9 text-center text-xs text-muted">Memuat daftar siswa…</div>
        : filtered.length ? <div className="mt-2 max-h-[620px] space-y-1 overflow-y-auto">
          {filtered.map((student, index) => (
            <button key={student.studentId} type="button" onClick={() => onSelect(String(student.studentId))}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition ${String(selectedId) === String(student.studentId) ? 'bg-brand-50 ring-1 ring-brand-100' : 'hover:bg-slate-50'}`}>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-[10px] font-bold text-brand-700">{student.fullName?.split(' ').slice(0,2).map((part) => part[0]).join('')}</span>
              <span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold text-ink">{student.fullName}</span><span className="mt-0.5 block text-[10px] text-muted">NIS {student.nis || '—'} · {student.gender || '—'}</span></span>
              {String(selectedId) === String(student.studentId) && <CheckCircle2 size={16} className="shrink-0 text-brand-700"/>}
            </button>
          ))}
        </div> : <p className="py-9 text-center text-xs text-muted">Siswa tidak ditemukan.</p>}
    </section>
  );
}

export default function HomeroomModulePage({ section = 'absensi' }) {
  const { token, user } = useAuth();
  const config = SECTIONS[section] || SECTIONS.absensi;
  const requestRef = useRef(0);
  const tableRequestRef = useRef(0);
  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState('');
  const [students, setStudents] = useState([]);
  const [studentId, setStudentId] = useState('');
  const [term, setTerm] = useState(null);
  const [completeness, setCompleteness] = useState(null);
  const [report, setReport] = useState(null);
  const [search, setSearch] = useState('');
  const [tableReports, setTableReports] = useState({});
  const [loadingTableReports, setLoadingTableReports] = useState(false);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [loadingReport, setLoadingReport] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [attendance, setAttendance] = useState(emptyAttendance);
  const [extraForm, setExtraForm] = useState(emptyExtra);
  const [p5Form, setP5Form] = useState(emptyP5);
  const [p5Theme, setP5Theme] = useState('');
  const [p5ThemeSaved, setP5ThemeSaved] = useState('');
  const [themeLoading, setThemeLoading] = useState(false);
  const [profile, setProfile] = useState({ idType: 'NIP', idNumber: '' });
  const [note, setNote] = useState('');

  const selectedClass = useMemo(() => classes.find((item) => String(item.classId) === String(classId)) || null, [classes, classId]);
  const selectedStudent = useMemo(() => students.find((item) => String(item.studentId) === String(studentId)) || null, [students, studentId]);
  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase();
    return students.filter((student) => !query || [student.fullName, student.nis].some((value) => String(value || '').toLowerCase().includes(query)));
  }, [students, search]);
  const completenessRow = useMemo(() => (completeness?.classes || []).find((item) => String(item.classId) === String(classId)) || null, [completeness, classId]);
  const finalScores = useMemo(() => (report?.grades || []).map((item) => Number(item.finalScore)).filter((score) => Number.isFinite(score) && score >= 0 && score <= 100), [report]);
  const reportAverage = finalScores.length ? Math.round(finalScores.reduce((sum, score) => sum + score, 0) / finalScores.length * 100) / 100 : null;
  const alphaDays = Number(report?.attendance?.alphaDays || 0);
  const kokurikulerPredicate = report?.p5?.[0]?.achievementLevel || 'Belum dinilai';
  const p5FinalScore = calculateP5Final(p5Form);
  const p5Description = generateP5Description(p5Form, selectedStudent?.fullName, p5Theme);
  const locked = Boolean(completeness?.locked);

  const loadInitial = useCallback(async () => {
    setLoadingInitial(true);
    setError('');
    try {
      const [classResult, settingResult, profileResult] = await Promise.all([
        api.homeroomClasses(token),
        api.getSettings(token),
        api.homeroomProfile(token)
      ]);
      const nextClasses = classResult.classes || [];
      setClasses(nextClasses);
      setTerm({
        academicYear: settingResult.settings?.activeAcademicYear || '',
        semester: settingResult.settings?.activeSemester || 'GANJIL'
      });
      setProfile({ idType: profileResult.idType || 'NIP', idNumber: profileResult.idNumber || '' });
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
      setStudentId('');
      setLoadingStudents(false);
      return undefined;
    }
    let active = true;
    setLoadingStudents(true);
    setError('');
    Promise.all([
      api.homeroomStudents(classId, token),
      api.homeroomCompleteness(term, token)
    ]).then(([studentResult, completenessResult]) => {
      if (!active || requestId !== requestRef.current) return;
      const nextStudents = studentResult.students || [];
      setStudents(nextStudents);
      setCompleteness(completenessResult);
      setStudentId((current) => current && nextStudents.some((item) => String(item.studentId) === String(current))
        ? current : '');
    }).catch((loadError) => {
      if (!active || requestId !== requestRef.current) return;
      setStudents([]);
      setCompleteness(null);
      setError(loadError.message || 'Daftar siswa belum dapat dimuat.');
    }).finally(() => {
      if (active && requestId === requestRef.current) setLoadingStudents(false);
    });
    return () => { active = false; };
  }, [classId, term, token]);

  const loadReport = useCallback(async () => {
    if (!classId || !studentId || !term) {
      setReport(null);
      return;
    }
    setLoadingReport(true);
    setError('');
    try {
      const result = await api.homeroomReport({ studentId, classId, ...term }, token);
      setReport(result);
      setTableReports((current) => ({ ...current, [String(studentId)]: result }));
    } catch (loadError) {
      setReport(null);
      setError(loadError.message || 'Data siswa belum dapat dimuat.');
    } finally {
      setLoadingReport(false);
    }
  }, [classId, studentId, term, token]);

  useEffect(() => { loadReport(); }, [loadReport]);

  useEffect(() => {
    if (!classId || !term?.academicYear || !term?.semester || !students.length) {
      setTableReports({});
      setLoadingTableReports(false);
      return undefined;
    }
    let active = true;
    const requestId = ++tableRequestRef.current;
    setTableReports({});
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
    if (!report) return;
    setAttendance({
      sakitDays: String(Number(report.attendance?.sakitDays || 0)),
      izinDays: String(Number(report.attendance?.izinDays || 0)),
      alphaDays: String(Number(report.attendance?.alphaDays || 0))
    });
    const firstP5 = (report.p5 || [])[0];
    if (firstP5) {
      const scores = parseP5Dimension(firstP5.dimension);
      setP5Form({
        p5Id: firstP5.p5Id,
        processScore: scores.processScore === '' ? '' : String(scores.processScore),
        productScore: scores.productScore === '' ? '' : String(scores.productScore),
        reflectionScore: scores.reflectionScore === '' ? '' : String(scores.reflectionScore),
        achievementLevel: firstP5.achievementLevel || 'Baik',
        mainDimension: scores.mainDimension,
        growthDimension: scores.growthDimension
      });
    } else {
      setP5Form(emptyP5());
    }
    setExtraForm(emptyExtra());
    setNote(report.homeroomNote || generateHomeroomNote(report.student?.fullName, reportAverage, report.attendance?.alphaDays, firstP5?.achievementLevel || 'Belum dinilai'));
  }, [report, reportAverage]);

  useEffect(() => {
    if (section !== 'p5' || !classId || !term) return;
    let active = true;
    setThemeLoading(true);
    api.homeroomP5ThemeGet(classId, term, token).then((result) => {
      if (!active) return;
      const theme = String(result.theme || '');
      setP5Theme(theme);
      setP5ThemeSaved(theme);
    }).catch((loadError) => {
      if (active) setError(loadError.message || 'Tema kokurikuler bersama belum dapat dimuat.');
    }).finally(() => { if (active) setThemeLoading(false); });
    return () => { active = false; };
  }, [section, classId, term, token]);

  async function reloadReport() {
    if (!classId || !studentId || !term) return;
    const result = await api.homeroomReport({ studentId, classId, ...term }, token);
    setReport(result);
    setTableReports((current) => ({ ...current, [String(studentId)]: result }));
  }

  async function saveAttendance(event) {
    event.preventDefault();
    if (!selectedStudent || locked) return;
    setSaving(true); setError(''); setNotice('');
    try {
      await api.homeroomAttendanceSave({
        studentId, classId, ...term,
        sakitDays: Number(attendance.sakitDays),
        izinDays: Number(attendance.izinDays),
        alphaDays: Number(attendance.alphaDays)
      }, token);
      setNotice('Data absensi berhasil disimpan.');
      await reloadReport();
    } catch (saveError) {
      setError(saveError.message || 'Data absensi belum dapat disimpan.');
    } finally { setSaving(false); }
  }

  async function saveTheme() {
    if (!classId || !term || !p5Theme.trim() || locked) return;
    setSaving(true); setError(''); setNotice('');
    try {
      const result = await api.homeroomP5ThemeSave({ classId, ...term, theme: p5Theme.trim() }, token);
      setP5Theme(result.theme || p5Theme.trim());
      setP5ThemeSaved(result.theme || p5Theme.trim());
      setNotice('Tema kokurikuler diterapkan untuk seluruh siswa di kelas ini.');
      if (studentId) await reloadReport();
    } catch (saveError) {
      setError(saveError.message || 'Tema bersama belum dapat disimpan.');
    } finally { setSaving(false); }
  }

  async function saveP5(event) {
    event.preventDefault();
    if (!selectedStudent || locked) return;
    if (!p5Theme.trim()) { setError('Tentukan tema kokurikuler untuk seluruh kelas terlebih dahulu.'); return; }
    if (p5FinalScore === null) { setError('Isi ketiga nilai kokurikuler dengan angka 0 sampai 100.'); return; }
    setSaving(true); setError(''); setNotice('');
    try {
      if (p5Theme.trim() !== p5ThemeSaved) {
        const themeResult = await api.homeroomP5ThemeSave({ classId, ...term, theme: p5Theme.trim() }, token);
        setP5ThemeSaved(themeResult.theme || p5Theme.trim());
      }
      await api.homeroomP5Save({
        p5Id: p5Form.p5Id,
        studentId,
        studentName: selectedStudent.fullName,
        classId,
        ...term,
        theme: p5Theme.trim(),
        processScore: Number(p5Form.processScore),
        productScore: Number(p5Form.productScore),
        reflectionScore: Number(p5Form.reflectionScore),
        finalScore: p5FinalScore,
        achievementLevel: p5Form.achievementLevel,
        mainDimension: p5Form.mainDimension,
        growthDimension: p5Form.growthDimension
      }, token);
      setNotice('Nilai dan deskripsi kokurikuler berhasil disimpan.');
      await reloadReport();
    } catch (saveError) {
      setError(saveError.message || 'Data kokurikuler belum dapat disimpan.');
    } finally { setSaving(false); }
  }

  function startEditP5(item) {
    const scores = parseP5Dimension(item.dimension);
    setP5Form({
      p5Id: item.p5Id,
      processScore: scores.processScore === '' ? '' : String(scores.processScore),
      productScore: scores.productScore === '' ? '' : String(scores.productScore),
      reflectionScore: scores.reflectionScore === '' ? '' : String(scores.reflectionScore),
      achievementLevel: item.achievementLevel || 'Baik',
      mainDimension: scores.mainDimension,
      growthDimension: scores.growthDimension
    });
  }

  async function saveExtra(event) {
    event.preventDefault();
    if (!selectedStudent || locked) return;
    setSaving(true); setError(''); setNotice('');
    try {
      await api.homeroomExtracurricularSave({ ...extraForm, studentId, classId, ...term }, token);
      setNotice('Data ekstrakurikuler berhasil disimpan.');
      await reloadReport();
    } catch (saveError) {
      setError(saveError.message || 'Data ekstrakurikuler belum dapat disimpan.');
    } finally { setSaving(false); }
  }

  function startEditExtra(item) {
    setExtraForm({
      extracurricularId: item.extracurricularId,
      activityName: item.activityName || '',
      achievement: item.achievement || '',
      description: item.description || ''
    });
  }

  async function saveNote(event) {
    event.preventDefault();
    if (!selectedStudent || locked) return;
    setSaving(true); setError(''); setNotice('');
    try {
      await api.homeroomNoteSave({ studentId, classId, ...term, note }, token);
      setNotice('Catatan wali kelas berhasil disimpan.');
      await reloadReport();
    } catch (saveError) {
      setError(saveError.message || 'Catatan wali kelas belum dapat disimpan.');
    } finally { setSaving(false); }
  }

  async function saveProfile(event) {
    event.preventDefault();
    setSaving(true); setError(''); setNotice('');
    try {
      const result = await api.homeroomProfileSave(profile, token);
      setProfile(result.profile || profile);
      setNotice('Identitas wali kelas berhasil disimpan.');
    } catch (saveError) {
      setError(saveError.message || 'Identitas wali kelas belum dapat disimpan.');
    } finally { setSaving(false); }
  }

  if (loadingInitial) return <div className="flex min-h-56 items-center justify-center gap-3 rounded-2xl border border-line bg-white p-8 text-sm text-muted"><span className="h-5 w-5 animate-spin rounded-full border-2 border-brand-100 border-t-brand-600"/>Memuat {config.title.toLowerCase()}…</div>;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
        <div><p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-700">Ruang Wali Kelas · {config.label}</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">{config.title}</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-muted">{config.description}</p></div>
        <span className="rounded-full border border-line bg-white px-3 py-2 text-[11px] text-muted">{term?.academicYear || '—'} · {String(term?.semester || 'GANJIL').toUpperCase() === 'GENAP' ? 'Genap' : 'Ganjil'}</span>
      </div>

      {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700"><AlertCircle size={17} className="mt-0.5 shrink-0"/>{error}</div>}
      {notice && <div role="status" className="flex items-start gap-2 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 size={17} className="mt-0.5 shrink-0"/>{notice}</div>}

      {classes.length === 0 ? (
        <section className="rounded-2xl border border-line bg-white px-5 py-12 text-center">
          <Users size={28} className="mx-auto text-slate-400"/>
          <h2 className="mt-3 text-base font-semibold text-ink">Belum ada kelas tanggung jawab</h2>
          <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-muted">Administrator perlu menetapkan akun Anda sebagai wali kelas pada data kelas yang aktif.</p>
        </section>
      ) : <>
        <section className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
            <Field label="Pilih kelas yang dikelola">
              <select className="field-control" value={classId} onChange={(event) => { setClassId(event.target.value); setStudentId(''); }}>
                {classes.map((item) => <option key={item.classId} value={item.classId}>{item.className} · {item.jurusan || 'Program keahlian'}</option>)}
              </select>
            </Field>
            <div className="flex items-center gap-2 rounded-xl bg-canvas px-3.5 py-3 text-xs"><span className="text-muted">Jumlah siswa</span><strong className="text-base tabular-nums text-ink">{students.length}</strong></div>
          </div>
        </section>

        {locked && <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900">Semester sedang dikunci oleh Admin. Data dapat dilihat, tetapi tidak dapat disimpan atau diubah.</div>}

        <div className="space-y-4">
        {section === 'p5' && (
          <section className="rounded-2xl border border-brand-100 bg-white p-4 shadow-card sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-brand-700">Tema bersama</p>
                <h2 className="mt-1 text-sm font-semibold text-ink">Tema kokurikuler untuk seluruh siswa</h2>
                <p className="mt-1 text-[11px] leading-5 text-muted">Tema yang sama berlaku bagi semua peserta didik pada kelas dan semester aktif.</p>
              </div>
              <span className="rounded-full bg-brand-50 px-3 py-1.5 text-[10px] font-semibold text-brand-700">Proses 40% · Produk 35% · Refleksi 25%</span>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
              <Field label="Tema kokurikuler">
                <input className="field-control" value={p5Theme} maxLength={150} placeholder="Contoh: Gaya Hidup Berkelanjutan" onChange={(event) => setP5Theme(event.target.value)} disabled={locked || themeLoading}/>
              </Field>
              <button type="button" className="button-secondary min-h-10 gap-2" disabled={saving || locked || themeLoading || !p5Theme.trim() || p5Theme.trim() === p5ThemeSaved} onClick={saveTheme}>{themeLoading ? 'Memuat…' : saving ? 'Menyimpan…' : 'Terapkan untuk semua siswa'}</button>
            </div>
            <p className="mt-2 text-[10px] text-muted">{p5ThemeSaved ? 'Tema tersimpan untuk kelas: ' + p5ThemeSaved : 'Tema belum disimpan untuk kelas ini.'}</p>
          </section>
        )}

        <section className="min-w-0 rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-ink">Tabel {config.title.toLowerCase()}</h2>
              <p className="mt-1 text-[11px] text-muted">{students.length} siswa · pilih tombol Kelola pada baris untuk mengubah data.</p>
            </div>
            <div className="relative w-full sm:max-w-xs">
              <Search size={15} className="pointer-events-none absolute left-3 top-3.5 text-slate-400"/>
              <input type="search" className="field-control pl-9" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nama siswa atau NIS…" aria-label="Cari nama siswa atau NIS"/>
            </div>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
              <thead className="bg-slate-50 text-muted">
                <tr>
                  <th className="whitespace-nowrap px-3 py-3 font-semibold">No.</th>
                  <th className="whitespace-nowrap px-3 py-3 font-semibold">Nama siswa</th>
                  <th className="whitespace-nowrap px-3 py-3 font-semibold">NIS</th>
                  {section === 'absensi' && <>
                    <th className="whitespace-nowrap px-3 py-3 text-center font-semibold">Sakit</th>
                    <th className="whitespace-nowrap px-3 py-3 text-center font-semibold">Izin</th>
                    <th className="whitespace-nowrap px-3 py-3 text-center font-semibold">Tanpa keterangan</th>
                    <th className="whitespace-nowrap px-3 py-3 text-center font-semibold">Total</th>
                  </>}
                  {section === 'p5' && <>
                    <th className="whitespace-nowrap px-3 py-3 text-center font-semibold">Proses (40%)</th>
                    <th className="whitespace-nowrap px-3 py-3 text-center font-semibold">Produk/Karya (35%)</th>
                    <th className="whitespace-nowrap px-3 py-3 text-center font-semibold">Refleksi (25%)</th>
                    <th className="whitespace-nowrap px-3 py-3 text-center font-semibold">Nilai akhir</th>
                    <th className="whitespace-nowrap px-3 py-3 font-semibold">Predikat</th>
                    <th className="min-w-[260px] px-3 py-3 font-semibold">Deskripsi kokurikuler</th>
                  </>}
                  {section === 'ekskul' && <>
                    <th className="min-w-[160px] px-3 py-3 font-semibold">Nama kegiatan</th>
                    <th className="min-w-[150px] px-3 py-3 font-semibold">Predikat / pencapaian</th>
                    <th className="min-w-[240px] px-3 py-3 font-semibold">Keterangan</th>
                  </>}
                  {section === 'catatan' && <>
                    <th className="whitespace-nowrap px-3 py-3 text-center font-semibold">Rerata nilai rapor</th>
                    <th className="whitespace-nowrap px-3 py-3 text-center font-semibold">Tanpa keterangan</th>
                    <th className="whitespace-nowrap px-3 py-3 font-semibold">Predikat kokurikuler</th>
                    <th className="min-w-[320px] px-3 py-3 font-semibold">Catatan wali kelas otomatis</th>
                  </>}
                  <th className="whitespace-nowrap px-3 py-3 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {loadingStudents || (loadingTableReports && !Object.keys(tableReports).length) ? (
                  <tr><td colSpan={section === 'p5' ? 10 : section === 'absensi' ? 8 : section === 'ekskul' ? 7 : 8} className="px-3 py-10 text-center text-muted">Memuat tabel siswa…</td></tr>
                ) : filteredStudents.length ? filteredStudents.map((student, index) => {
                  const rowReport = tableReports[String(student.studentId)];
                  const rowAttendance = rowReport?.attendance || {};
                  const p5Item = rowReport?.p5?.[0] || null;
                  const p5Values = p5Item ? parseP5Dimension(p5Item.dimension) : {};
                  const extras = rowReport?.extracurriculars || [];
                  const rowScores = (rowReport?.grades || []).map((item) => Number(item.finalScore)).filter((score) => Number.isFinite(score) && score >= 0 && score <= 100);
                  const rowAverage = rowScores.length ? rowScores.reduce((sum, score) => sum + score, 0) / rowScores.length : null;
                  const rowAlpha = Number(rowAttendance.alphaDays || 0);
                  const rowPredicate = p5Item?.achievementLevel || 'Belum dinilai';
                  const rowNote = rowReport ? (rowReport.homeroomNote || generateHomeroomNote(student.fullName, rowAverage, rowAlpha, rowPredicate)) : 'Memuat catatan…';
                  const displayNumber = (value) => value === '' || value === null || value === undefined || !Number.isFinite(Number(value)) ? '—' : Number(value).toLocaleString('id-ID', { maximumFractionDigits: 2 });
                  return (
                    <tr key={student.studentId} className={"border-t border-line align-top transition-colors " + (String(student.studentId) === String(studentId) ? "bg-brand-50/60" : "hover:bg-slate-50")}>
                      <td className="px-3 py-3 tabular-nums text-muted">{index + 1}</td>
                      <td className="px-3 py-3 font-semibold text-ink">{student.fullName}</td>
                      <td className="px-3 py-3 tabular-nums text-muted">{student.nis || '—'}</td>
                      {section === 'absensi' && <>
                        <td className="px-3 py-3 text-center tabular-nums">{displayNumber(rowAttendance.sakitDays)}</td>
                        <td className="px-3 py-3 text-center tabular-nums">{displayNumber(rowAttendance.izinDays)}</td>
                        <td className="px-3 py-3 text-center tabular-nums">{displayNumber(rowAttendance.alphaDays)}</td>
                        <td className="px-3 py-3 text-center font-semibold tabular-nums">{Number(rowAttendance.sakitDays || 0) + Number(rowAttendance.izinDays || 0) + Number(rowAttendance.alphaDays || 0)}</td>
                      </>}
                      {section === 'p5' && <>
                        <td className="px-3 py-3 text-center tabular-nums">{displayNumber(p5Values.processScore)}</td>
                        <td className="px-3 py-3 text-center tabular-nums">{displayNumber(p5Values.productScore)}</td>
                        <td className="px-3 py-3 text-center tabular-nums">{displayNumber(p5Values.reflectionScore)}</td>
                        <td className="px-3 py-3 text-center font-semibold tabular-nums text-ink">{displayNumber(p5Values.finalScore)}</td>
                        <td className="px-3 py-3">{p5Item?.achievementLevel || '—'}</td>
                        <td className="max-w-[360px] whitespace-normal px-3 py-3 text-[11px] leading-5 text-muted">{p5Item?.description || '—'}</td>
                      </>}
                      {section === 'ekskul' && <>
                        <td className="px-3 py-3">{extras.length ? extras.map((item) => item.activityName).filter(Boolean).join(', ') : '—'}</td>
                        <td className="px-3 py-3">{extras.length ? extras.map((item) => item.achievement || '—').join(', ') : '—'}</td>
                        <td className="max-w-[360px] whitespace-normal px-3 py-3 text-[11px] leading-5 text-muted">{extras.length ? extras.map((item) => item.description || '—').join(' · ') : '—'}</td>
                      </>}
                      {section === 'catatan' && <>
                        <td className="px-3 py-3 text-center font-semibold tabular-nums">{displayNumber(rowAverage)}</td>
                        <td className="px-3 py-3 text-center tabular-nums">{displayNumber(rowAlpha)}</td>
                        <td className="px-3 py-3">{rowPredicate}</td>
                        <td className="max-w-[460px] whitespace-normal px-3 py-3 text-[11px] leading-5 text-muted">{rowNote}</td>
                      </>}
                      <td className="px-3 py-3 text-right">
                        <button type="button" onClick={() => setStudentId(String(student.studentId))} className="button-secondary min-h-8 whitespace-nowrap px-3 text-[11px]">{String(student.studentId) === String(studentId) ? 'Terpilih' : 'Kelola'}</button>
                      </td>
                    </tr>
                  );
                }) : (
                  <tr><td colSpan={section === 'p5' ? 10 : section === 'absensi' ? 8 : section === 'ekskul' ? 7 : 8} className="px-3 py-10 text-center text-muted">{search ? 'Siswa tidak ditemukan.' : 'Belum ada siswa pada kelas ini.'}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

          <section className="min-w-0 rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
            {!selectedStudent ? (
              <div className="flex min-h-72 flex-col items-center justify-center rounded-xl border border-dashed border-line bg-canvas/60 px-5 text-center"><Users size={26} className="text-slate-400"/><h2 className="mt-3 text-sm font-semibold text-ink">Pilih siswa</h2><p className="mt-1 max-w-sm text-xs leading-5 text-muted">Pilih nama siswa pada daftar di sebelah kiri untuk mengisi {config.title.toLowerCase()}.</p></div>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line pb-4">
                  <div><p className="text-[10px] font-bold uppercase tracking-[0.13em] text-brand-700">Peserta didik</p><h2 className="mt-1 text-lg font-bold tracking-tight text-ink">{selectedStudent.fullName}</h2><p className="mt-1 text-xs text-muted">NIS {selectedStudent.nis || '—'} · {selectedClass?.className || '—'}</p></div>
                  <span className="rounded-full bg-brand-50 px-3 py-1.5 text-[10px] font-semibold text-brand-700">Siswa terpilih</span>
                </div>
                {loadingReport ? <div className="flex min-h-52 items-center justify-center gap-3 text-sm text-muted"><span className="h-5 w-5 animate-spin rounded-full border-2 border-brand-100 border-t-brand-600"/>Memuat data siswa…</div> : !report ? <div className="py-10 text-center text-xs text-muted">Data rapor siswa belum tersedia.</div> : (
                  <div className="pt-4">
                    {section === 'absensi' && (
                      <form onSubmit={saveAttendance} className="space-y-4">
                        <div><h3 className="text-sm font-semibold text-ink">Rekap ketidakhadiran</h3><p className="mt-1 text-xs text-muted">Jumlah hari diakumulasikan untuk semester aktif.</p></div>
                        <div className="grid gap-3 sm:grid-cols-3">
                          <Field label="Sakit (hari)"><input className="field-control" type="number" min="0" max="366" step="1" required value={attendance.sakitDays} onChange={(event) => setAttendance((current) => ({ ...current, sakitDays: event.target.value }))}/></Field>
                          <Field label="Izin (hari)"><input className="field-control" type="number" min="0" max="366" step="1" required value={attendance.izinDays} onChange={(event) => setAttendance((current) => ({ ...current, izinDays: event.target.value }))}/></Field>
                          <Field label="Tanpa Keterangan / Alpa (hari)"><input className="field-control" type="number" min="0" max="366" step="1" required value={attendance.alphaDays} onChange={(event) => setAttendance((current) => ({ ...current, alphaDays: event.target.value }))}/></Field>
                        </div>
                        <div className="rounded-xl bg-canvas px-3.5 py-3 text-xs text-muted">Total ketidakhadiran: <strong className="text-ink">{Number(attendance.sakitDays || 0) + Number(attendance.izinDays || 0) + Number(attendance.alphaDays || 0)} hari</strong>.</div>
                        <button type="submit" disabled={saving || locked} className="button-primary gap-2"><Save size={15}/>{saving ? 'Menyimpan…' : 'Simpan absensi'}</button>
                      </form>
                    )}

                    {section === 'p5' && (
                      <div className="space-y-4">
                        {(report.p5 || []).length > 0 && (
                          <section className="overflow-hidden rounded-xl border border-line">
                            <div className="border-b border-line px-3 py-3"><h3 className="text-xs font-semibold text-ink">Riwayat nilai dan deskripsi kokurikuler siswa</h3></div>
                            <div className="overflow-x-auto">
                              <table className="w-full min-w-[850px] text-left text-[11px]">
                                <thead className="bg-slate-50 text-muted"><tr>
                                  <th className="px-3 py-2.5 font-semibold">Tema</th><th className="px-3 py-2.5 text-center font-semibold">Proses</th><th className="px-3 py-2.5 text-center font-semibold">Produk/Karya</th><th className="px-3 py-2.5 text-center font-semibold">Refleksi</th><th className="px-3 py-2.5 text-center font-semibold">Nilai akhir</th><th className="px-3 py-2.5 font-semibold">Predikat</th><th className="px-3 py-2.5 font-semibold">Deskripsi</th><th className="px-3 py-2.5 text-right font-semibold">Aksi</th>
                                </tr></thead>
                                <tbody>{(report.p5 || []).map((item) => {
                                  const values = parseP5Dimension(item.dimension);
                                  const cell = (value) => value === '' || value === null || value === undefined ? '—' : Number(value).toLocaleString('id-ID', { maximumFractionDigits: 2 });
                                  return <tr key={item.p5Id} className="border-t border-line align-top">
                                    <td className="px-3 py-3 font-semibold text-ink">{item.theme || p5Theme || '—'}</td><td className="px-3 py-3 text-center tabular-nums">{cell(values.processScore)}</td><td className="px-3 py-3 text-center tabular-nums">{cell(values.productScore)}</td><td className="px-3 py-3 text-center tabular-nums">{cell(values.reflectionScore)}</td><td className="px-3 py-3 text-center font-semibold tabular-nums">{cell(values.finalScore)}</td><td className="px-3 py-3">{item.achievementLevel || '—'}</td><td className="max-w-[280px] whitespace-normal px-3 py-3 leading-5 text-muted">{item.description || '—'}</td><td className="px-3 py-3 text-right"><button type="button" className="button-secondary min-h-8 px-3 text-[11px]" onClick={() => startEditP5(item)}>Ubah</button></td>
                                  </tr>;
                                })}</tbody>
                              </table>
                            </div>
                          </section>
                        )}

                        <form onSubmit={saveP5} className="space-y-4 rounded-xl bg-canvas p-4">
                          <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-sm font-semibold text-ink">{p5Form.p5Id ? 'Ubah penilaian kokurikuler' : 'Penilaian kokurikuler siswa'}</h3><p className="mt-1 text-[11px] text-muted">Masukkan tiga nilai. Nilai akhir dihitung otomatis.</p></div>{p5Form.p5Id && <button type="button" className="text-[11px] font-semibold text-brand-700" onClick={() => setP5Form(emptyP5())}>Batalkan perubahan</button>}</div>
                          <div className="grid gap-3 sm:grid-cols-3">
                            <Field label="Nilai Proses (40%)"><input className="field-control" type="number" min="0" max="100" step="0.01" required value={p5Form.processScore} onChange={(event) => setP5Form((current) => ({ ...current, processScore: event.target.value }))}/></Field>
                            <Field label="Nilai Produk/Karya (35%)"><input className="field-control" type="number" min="0" max="100" step="0.01" required value={p5Form.productScore} onChange={(event) => setP5Form((current) => ({ ...current, productScore: event.target.value }))}/></Field>
                            <Field label="Nilai Refleksi (25%)"><input className="field-control" type="number" min="0" max="100" step="0.01" required value={p5Form.reflectionScore} onChange={(event) => setP5Form((current) => ({ ...current, reflectionScore: event.target.value }))}/></Field>
                          </div>
                          <div className="grid gap-3 sm:grid-cols-[minmax(0,180px)_minmax(0,1fr)]">
                            <div className="rounded-xl border border-brand-100 bg-white p-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Nilai akhir</p><p className="mt-1 text-3xl font-bold tabular-nums text-brand-700">{p5FinalScore === null ? '—' : fmt(p5FinalScore)}</p><p className="mt-1 text-[10px] text-muted">Proses × 40% + Produk × 35% + Refleksi × 25%</p></div>
                            <Field label="Predikat kokurikuler"><select className="field-control bg-white" value={p5Form.achievementLevel} onChange={(event) => setP5Form((current) => ({ ...current, achievementLevel: event.target.value }))}><option>Sangat Baik</option><option>Baik</option><option>Cukup</option><option>Kurang</option></select></Field>
                          </div>
                          <div className="rounded-xl border border-brand-100 bg-white p-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-brand-700">Deskripsi kokurikuler otomatis</p><p className="mt-1 text-xs leading-6 text-ink">{p5Description}</p></div>
                          <button type="submit" disabled={saving || locked || !p5Theme.trim() || p5FinalScore === null || (!p5Form.p5Id && (report.p5 || []).length >= 2)} className="button-primary gap-2"><Save size={15}/>{saving ? 'Menyimpan…' : 'Simpan nilai dan deskripsi'}</button>
                          {!p5Form.p5Id && (report.p5 || []).length >= 2 && <p className="text-[11px] text-amber-800">Maksimal dua catatan kokurikuler per siswa setiap semester. Pilih Ubah pada catatan yang sudah ada.</p>}
                        </form>
                      </div>
                    )}

                    {section === 'ekskul' && (
                      <div className="space-y-4">
                        <div><h3 className="text-sm font-semibold text-ink">Kegiatan ekstrakurikuler</h3><p className="mt-1 text-xs text-muted">Kelola kegiatan, predikat/pencapaian, dan keterangan peserta didik.</p></div>
                        {(report.extracurriculars || []).length > 0 && (
                          <section className="overflow-hidden rounded-xl border border-line">
                            <div className="border-b border-line px-3 py-3"><h3 className="text-xs font-semibold text-ink">Riwayat ekstrakurikuler siswa</h3></div>
                            <div className="overflow-x-auto">
                              <table className="w-full min-w-[620px] text-left text-[11px]">
                                <thead className="bg-slate-50 text-muted"><tr><th className="px-3 py-2.5 font-semibold">Nama kegiatan</th><th className="px-3 py-2.5 font-semibold">Predikat / pencapaian</th><th className="px-3 py-2.5 font-semibold">Keterangan</th><th className="px-3 py-2.5 text-right font-semibold">Aksi</th></tr></thead>
                                <tbody>{(report.extracurriculars || []).map((item) => <tr key={item.extracurricularId} className="border-t border-line align-top">
                                  <td className="px-3 py-3 font-semibold text-ink">{item.activityName || '—'}</td><td className="px-3 py-3">{item.achievement || '—'}</td><td className="max-w-[320px] whitespace-normal px-3 py-3 leading-5 text-muted">{item.description || '—'}</td><td className="px-3 py-3 text-right"><button type="button" onClick={() => startEditExtra(item)} className="button-secondary min-h-8 px-3 text-[11px]">Ubah</button></td>
                                </tr>)}</tbody>
                              </table>
                            </div>
                          </section>
                        )}

                        <form onSubmit={saveExtra} className="space-y-3 rounded-xl bg-canvas p-4">
                          <div className="flex items-center justify-between"><h4 className="text-xs font-semibold text-ink">{extraForm.extracurricularId ? 'Ubah kegiatan' : 'Tambah kegiatan'}</h4>{extraForm.extracurricularId && <button type="button" onClick={() => setExtraForm(emptyExtra())} className="text-[11px] font-semibold text-brand-700">Batal ubah</button>}</div>
                          <Field label="Nama kegiatan"><input className="field-control" required maxLength="150" value={extraForm.activityName} onChange={(event) => setExtraForm((current) => ({ ...current, activityName: event.target.value }))} placeholder="Contoh: Pramuka"/></Field>
                          <Field label="Predikat / pencapaian"><input className="field-control" value={extraForm.achievement} onChange={(event) => setExtraForm((current) => ({ ...current, achievement: event.target.value }))} placeholder="Contoh: Baik"/></Field>
                          <Field label="Keterangan"><textarea className="field-control min-h-20" value={extraForm.description} onChange={(event) => setExtraForm((current) => ({ ...current, description: event.target.value }))} placeholder="Keterangan kegiatan dan perkembangan siswa…"/></Field>
                          <button type="submit" disabled={saving || locked} className="button-primary gap-2"><Save size={15}/>{saving ? 'Menyimpan…' : 'Simpan kegiatan'}</button>
                        </form>
                      </div>
                    )}

                    {section === 'catatan' && (
                      <div className="space-y-4">
                        <div><h3 className="text-sm font-semibold text-ink">Ringkasan perkembangan siswa</h3><p className="mt-1 text-xs text-muted">Data berikut diambil otomatis dari nilai rapor, absensi, dan predikat kokurikuler.</p></div>
                        <form onSubmit={saveNote} className="space-y-3 rounded-xl border border-brand-100 bg-brand-50/40 p-4">
                          <div><h3 className="text-sm font-semibold text-ink">Catatan wali kelas otomatis</h3><p className="mt-1 text-[11px] leading-5 text-muted">Prioritas otomatis: alpa 3 hari atau lebih, lalu rerata nilai ≥85, 75–84, dan di bawah 75. Catatan dapat disesuaikan sebelum disimpan.</p></div>
                          <Field label="Catatan wali kelas"><textarea className="field-control min-h-32 bg-white" required maxLength="2000" value={note} onChange={(event) => setNote(event.target.value)}/></Field>
                          <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-[10px] text-muted">{note.length}/2000 karakter · dibuat dari data saat ini</span><button type="button" className="button-secondary min-h-9 text-xs" onClick={() => setNote(generateHomeroomNote(selectedStudent.fullName, reportAverage, alphaDays, kokurikulerPredicate))}>Buat ulang otomatis</button></div>
                          <button type="submit" disabled={saving || locked} className="button-primary gap-2"><Save size={15}/>{saving ? 'Menyimpan…' : 'Simpan catatan wali kelas'}</button>
                        </form>
                        <details className="rounded-xl border border-line bg-white p-3">
                          <summary className="cursor-pointer text-xs font-semibold text-ink">Identitas wali kelas untuk tanda tangan rapor</summary>
                          <form onSubmit={saveProfile} className="mt-3 grid gap-3 sm:grid-cols-[150px_minmax(0,1fr)_auto] sm:items-end">
                            <Field label="Jenis identitas"><select className="field-control" value={profile.idType} onChange={(event) => setProfile((current) => ({ ...current, idType: event.target.value }))}><option value="NIP">NIP</option><option value="NUPTK">NUPTK</option></select></Field>
                            <Field label={profile.idType}><input className="field-control" value={profile.idNumber} onChange={(event) => setProfile((current) => ({ ...current, idNumber: event.target.value }))} maxLength={30} placeholder="Masukkan nomor identitas"/></Field>
                            <button type="submit" disabled={saving} className="button-primary min-h-10 gap-2"><Save size={14}/>Simpan</button>
                          </form>
                        </details>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </>}
    </div>
  );
}
