import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, FileCheck2, Printer, RefreshCw, Search, Users } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import ReportPrint from '../components/ReportPrint.jsx';
import { EmptyState, ErrorState, SuccessMessage, TableSkeleton } from '../components/FeedbackStates.jsx';

function StatCard({ label, value, helper, icon: Icon, tone = 'blue' }) {
  const tones = {
    blue: 'bg-brand-50 text-brand-700',
    green: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-800',
    red: 'bg-red-50 text-red-700'
  };
  return (
    <section className="rounded-xl border border-line bg-white p-4 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted">{label}</span>
        <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${tones[tone]}`}><Icon size={17}/></span>
      </div>
      <p className="mt-3 text-2xl font-semibold tabular-nums tracking-tight text-ink">{value}</p>
      <p className="mt-1 text-xs text-muted">{helper}</p>
    </section>
  );
}

function StudentItem({ student, index, selected, onPreview, loading }) {
  return (
    <div className={`flex items-center gap-2 rounded-xl px-2 py-2.5 transition ${selected ? 'bg-brand-50 ring-1 ring-brand-100' : 'hover:bg-slate-50'}`}>
      <button type="button" onClick={onPreview} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-xs font-bold text-brand-700">{index + 1}</span>
        <span className="min-w-0">
          <span className="block whitespace-normal break-words text-sm font-semibold leading-4 text-ink">{student.fullName}</span>
          <span className="mt-0.5 block text-xs text-muted">NIS {student.nis || '—'}</span>
        </span>
      </button>
      <button type="button" disabled={loading} title={loading ? 'Pratinjau siswa sedang disiapkan.' : 'Buat pratinjau rapor siswa ini'} onClick={onPreview} className="button-secondary min-h-9 shrink-0 px-3 text-xs">
        {loading ? 'Memuat…' : 'Preview'}
      </button>
    </div>
  );
}

export default function HomeroomPrintPage() {
  const { token } = useAuth();
  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState('');
  const [students, setStudents] = useState([]);
  const [term, setTerm] = useState(null);
  const [completeness, setCompleteness] = useState(null);
  const [search, setSearch] = useState('');
  const [reports, setReports] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [loadingStudentId, setLoadingStudentId] = useState('');
  const [preparingClass, setPreparingClass] = useState(false);
  const [partialReports, setPartialReports] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const classRequestRef = useRef(0);
  const reportRequestRef = useRef(0);

  const selectedClass = useMemo(
    () => classes.find((item) => String(item.classId) === String(classId)) || null,
    [classes, classId]
  );
  const completenessRow = useMemo(
    () => (completeness?.classes || []).find((item) => String(item.classId) === String(classId)) || null,
    [completeness, classId]
  );
  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return students;
    return students.filter((student) =>
      [student.fullName, student.nis].some((value) => String(value || '').toLowerCase().includes(query))
    );
  }, [students, search]);
  const readyGradeCount = Number(completenessRow?.finalized || 0);
  const expectedGradeCount = Number(completenessRow?.expected || 0);
  const completionPercent = Number(completenessRow?.completionPercent || 0);
  const remainingGradeCount = Number(completenessRow?.missing || 0) + Number(completenessRow?.drafts || 0);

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
      const nextTerm = {
        academicYear: settingResult.settings?.activeAcademicYear || '',
        semester: settingResult.settings?.activeSemester || 'GANJIL'
      };
      setTerm(nextTerm);
      setClassId((current) => current && nextClasses.some((item) => String(item.classId) === String(current))
        ? current
        : String(nextClasses[0]?.classId || ''));
    } catch (loadError) {
      setError(loadError.message || 'Data cetak rapor belum dapat dimuat.');
    } finally {
      setLoadingInitial(false);
    }
  }, [token]);

  useEffect(() => { loadInitial(); }, [loadInitial]);

  useEffect(() => {
    const requestId = ++classRequestRef.current;
    reportRequestRef.current += 1;
    setLoadingStudentId('');
    setPreparingClass(false);
    if (!classId || !term?.academicYear || !term?.semester) {
      setStudents([]);
      setCompleteness(null);
      setLoadingStudents(false);
      setReports([]);
      return undefined;
    }
    let active = true;
    setLoadingStudents(true);
    setError('');
    setNotice('');
    setReports([]);
    setPartialReports(false);
    setSelectedStudentId('');
    Promise.all([
      api.homeroomStudents(classId, token),
      api.homeroomCompleteness(term, token)
    ]).then(([studentResult, completenessResult]) => {
      if (!active || requestId !== classRequestRef.current) return;
      setStudents(studentResult.students || []);
      setCompleteness(completenessResult);
    }).catch((loadError) => {
      if (!active || requestId !== classRequestRef.current) return;
      if (!['OFFLINE', 'NETWORK_ERROR'].includes(loadError.code)) {
        setStudents([]);
        setCompleteness(null);
      }
      setError(loadError.message || 'Daftar siswa atau kelengkapan rapor belum dapat dimuat.');
    }).finally(() => {
      if (active && requestId === classRequestRef.current) setLoadingStudents(false);
    });
    return () => { active = false; };
  }, [classId, term, token]);

  async function prepareStudentReport(student) {
    if (!student || !classId || !term) return;
    const requestId = ++reportRequestRef.current;
    setReports([]);
    setPartialReports(false);
    setLoadingStudentId(String(student.studentId));
    setSelectedStudentId(String(student.studentId));
    setError('');
    setNotice('');
    try {
      const result = await api.homeroomReport({
        studentId: student.studentId,
        classId,
        ...term
      }, token);
      if (requestId !== reportRequestRef.current) return;
      setReports([result]);
      setNotice(`Pratinjau rapor ${student.fullName} siap. Periksa seluruh data sebelum dicetak.`);
    } catch (loadError) {
      if (requestId !== reportRequestRef.current) return;
      setReports([]);
      setError(loadError.message || 'Pratinjau rapor siswa belum dapat dimuat.');
    } finally {
      if (requestId === reportRequestRef.current) setLoadingStudentId('');
    }
  }

  async function prepareClassReports() {
    if (!students.length || !classId || !term || preparingClass) return;
    const requestId = ++reportRequestRef.current;
    setReports([]);
    setPartialReports(false);
    setPreparingClass(true);
    setError('');
    setNotice('');
    setSelectedStudentId('');
    try {
      const preparedReports = [];
      const failedStudents = [];
      for (let index = 0; index < students.length; index += 4) {
        if (requestId !== reportRequestRef.current) return;
        const batch = students.slice(index, index + 4);
        const results = await Promise.allSettled(batch.map((student) => api.homeroomReport({
          studentId: student.studentId,
          classId,
          ...term
        }, token)));
        results.forEach((result, batchIndex) => {
          if (result.status === 'fulfilled') preparedReports.push(result.value);
          else failedStudents.push(batch[batchIndex]?.fullName || 'Siswa');
        });
      }
      if (requestId !== reportRequestRef.current) return;
      setReports(preparedReports);
      if (failedStudents.length) {
        setPartialReports(true);
        setError(`${failedStudents.length} dari ${students.length} rapor gagal dimuat: ${failedStudents.slice(0, 5).join(', ')}${failedStudents.length > 5 ? ', dan lainnya' : ''}. Rapor yang berhasil tetap tersedia untuk diperiksa.`);
        setNotice(`Pratinjau sebagian siap: ${preparedReports.length} dari ${students.length} rapor.`);
      } else {
        setPartialReports(false);
        setNotice(`Pratinjau seluruh kelas siap: ${preparedReports.length} rapor. Pastikan data setiap siswa sudah benar sebelum mencetak.`);
      }
    } catch (loadError) {
      if (requestId !== reportRequestRef.current) return;
      setReports([]);
      setError(loadError.message || 'Rapor seluruh kelas belum dapat disiapkan.');
    } finally {
      if (requestId === reportRequestRef.current) setPreparingClass(false);
    }
  }

  if (loadingInitial) {
    return <div className="space-y-4"><div className="rounded-xl border border-line bg-white p-5"><div className="skeleton-shimmer h-3 w-28 rounded"/><div className="skeleton-shimmer mt-3 h-6 w-44 rounded"/><div className="skeleton-shimmer mt-2 h-3 w-72 max-w-full rounded"/></div><TableSkeleton rows={7} columns={5}/></div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink sm:text-[22px]">Cetak Rapor</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={loadInitial} disabled={loadingInitial} title={loadingInitial ? 'Data kelas sedang dimuat.' : 'Muat ulang data kelas dan siswa'} className="button-secondary gap-2">
            <RefreshCw size={15} className={loadingInitial ? 'animate-spin' : ''}/>Perbarui
          </button>
          <button type="button" onClick={prepareClassReports} disabled={!students.length || loadingStudents || preparingClass || Boolean(loadingStudentId)} title={!students.length ? 'Belum ada siswa untuk dipratinjau.' : loadingStudents ? 'Daftar siswa sedang dimuat.' : loadingStudentId ? 'Pratinjau siswa sedang disiapkan.' : preparingClass ? 'Pratinjau sedang disiapkan.' : 'Siapkan pratinjau rapor seluruh kelas'} className="button-primary gap-2">
            <Printer size={15}/>{preparingClass ? 'Menyiapkan rapor…' : 'Pratinjau seluruh kelas'}
          </button>
        </div>
      </div>

      {error && <ErrorState title="Pratinjau rapor belum berhasil" message={error} description="Periksa sambungan internet dan kelengkapan rapor. Pratinjau yang sudah berhasil dibuat tetap tersedia saat jaringan terputus."/>}
      {notice && <SuccessMessage message={notice}/>}

      {classes.length === 0 ? (
        <EmptyState icon={Users} title="Belum ada kelas tanggung jawab" description="Langkah berikutnya: minta Admin menetapkan kelas pada akun Anda di menu Kelas & Wali."/>
      ) : <>
        <section className="rounded-xl border border-line bg-white p-4 shadow-card sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div><h2 className="text-sm font-semibold text-ink">Pengaturan cetak</h2><p className="mt-1 text-xs text-muted">Semester mengikuti periode aktif sekolah. Ukuran cetak rapor menggunakan F4 potret.</p></div>
            <span className="rounded-full bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700">F4 · Potret</span>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            <label className="block"><span className="form-label">Kelas</span><select className="field-control form-select" value={classId} onChange={(event) => setClassId(event.target.value)}>{classes.map((item) => <option key={item.classId} value={item.classId}>{item.className} · {item.jurusan || 'Program keahlian'}</option>)}</select></label>
            <label className="block"><span className="form-label">Semester</span><input className="field-control form-control" value={term ? `${term.semester === 'GENAP' ? 'Genap' : 'Ganjil'} · ${term.academicYear}` : '—'} readOnly/></label>
            <label className="block"><span className="form-label">Ukuran kertas</span><input className="field-control form-control" value="F4 / Folio · Potret" readOnly/></label>
          </div>
        </section>

        <div data-motion-stagger className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <StatCard label="Jumlah siswa" value={students.length} helper={selectedClass?.className || 'Kelas terpilih'} icon={Users}/>
          <StatCard label="Mata pelajaran" value={completenessRow?.subjectCount ?? '—'} helper="Penugasan pada semester ini" icon={FileCheck2}/>
          <StatCard label="Nilai final" value={`${readyGradeCount}/${expectedGradeCount}`} helper={`${completionPercent}% entri nilai lengkap`} icon={CheckCircle2} tone="green"/>
          <StatCard label="Belum final" value={remainingGradeCount} helper={`${completenessRow?.drafts || 0} draft · ${completenessRow?.missing || 0} kosong`} icon={AlertCircle} tone="amber"/>
        </div>

        <div className="grid gap-5 xl:grid-cols-[minmax(280px,.72fr)_minmax(0,1.28fr)]">
          <section className="min-w-0 rounded-xl border border-line bg-white p-4 shadow-card sm:p-5">
            <div className="flex items-center justify-between gap-2"><h2 className="text-sm font-semibold text-ink">Daftar siswa</h2><span className="rounded-full bg-canvas px-2.5 py-1 text-xs font-semibold text-muted">{students.length} siswa</span></div>
            <div className="relative mt-3"><Search size={15} className="pointer-events-none absolute left-3 top-3.5 text-slate-400"/><input type="search" className="field-control pl-9 form-control" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nama siswa atau NIS…" aria-label="Cari nama siswa atau NIS"/></div>
            {loadingStudents ? <TableSkeleton rows={7} columns={3}/>
              : students.length === 0 ? <EmptyState icon={Users} title="Belum ada siswa aktif" description="Periksa data siswa pada kelas ini di menu Admin → Siswa."/>
              : filteredStudents.length === 0 ? <EmptyState icon={Search} title="Siswa tidak ditemukan" description="Ubah kata kunci pencarian nama atau NIS."/>
              : <div className="mt-2 max-h-[620px] space-y-1 overflow-y-auto">{filteredStudents.map((student, index) => <StudentItem key={student.studentId} student={student} index={index} selected={String(selectedStudentId) === String(student.studentId)} loading={loadingStudentId === String(student.studentId)} onPreview={() => prepareStudentReport(student)}/>)}</div>}
          </section>

          <section className="min-w-0 rounded-xl border border-line bg-white p-4 shadow-card sm:p-5">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-sm font-semibold text-ink">Pratinjau rapor</h2><p className="mt-1 text-xs text-muted">{reports.length ? `${reports.length} siswa · F4 potret · seluruh kelompok mata pelajaran` : 'Pilih siswa atau pratinjau seluruh kelas.'}</p></div>{preparingClass && <span className="text-xs text-muted">Menyiapkan rapor…</span>}</div>
            {reports.length ? <div className="mt-4"><ReportPrint reports={reports} onPrint={() => window.print()} allowExport={!partialReports}/></div>
              : <div className="mt-4 flex min-h-72 flex-col items-center justify-center rounded-xl border border-dashed border-line bg-canvas/60 px-5 text-center"><span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-brand-700 shadow-sm"><Printer size={23}/></span><h3 className="mt-4 text-sm font-semibold text-ink">Belum ada rapor yang dipratinjau</h3><p className="mt-2 max-w-sm text-xs leading-5 text-muted">Pilih siswa pada daftar di sebelah kiri, atau gunakan tombol Pratinjau seluruh kelas untuk menyiapkan semua rapor.</p></div>}
          </section>
        </div>
      </>}
    </div>
  );
}
