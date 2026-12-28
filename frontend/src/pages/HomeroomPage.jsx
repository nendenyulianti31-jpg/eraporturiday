import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Award, BookOpenCheck, CalendarDays, CheckCircle2, ClipboardList, FileText, GraduationCap, Printer, Save, Users } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import ReportPrint from '../components/ReportPrint.jsx';
import Pagination from '../components/Pagination.jsx';

const TABS = [
  { id: 'rapor', label: 'Rapor', description: 'Lihat format rapor lengkap dan siapkan cetak PDF atau Word.', icon: FileText },
  { id: 'absensi', label: 'Ketidakhadiran', description: 'Catat jumlah hari sakit, izin, dan tanpa keterangan.', icon: CalendarDays },
  { id: 'ekskul', label: 'Ekstrakurikuler', description: 'Isi kegiatan, pencapaian, dan keterangan ekstrakurikuler.', icon: Award },
  { id: 'p5', label: 'Kokurikuler', description: 'Isi tema, dimensi profil lulusan, tingkat capaian, dan deskripsi perkembangan.', icon: GraduationCap },
  { id: 'catatan', label: 'Catatan wali kelas', description: 'Tuliskan catatan perkembangan dan arahan untuk siswa.', icon: ClipboardList }
];

function emptyExtra() {
  return { extracurricularId: '', activityName: '', achievement: '', description: '' };
}

function emptyP5() {
  return { p5Id: '', theme: '', mainDimension: '', growthDimension: '', achievementLevel: 'Baik', specialNote: '' };
}

function generateKokurikulerDescription(form, studentName) {
  const name = `Ananda ${String(studentName || '').trim()}`.trim();
  const theme = String(form.theme || 'kegiatan kokurikuler').trim();
  const level = String(form.achievementLevel || 'Baik').trim();
  const main = String(form.mainDimension || 'dimensi yang menjadi fokus').trim();
  const growth = String(form.growthDimension || 'dimensi pengembangan').trim();
  const note = String(form.specialNote || '').trim();
  const opening = level === 'Sangat Baik' ? 'menunjukkan capaian yang sangat baik' : level === 'Baik' ? 'menunjukkan capaian yang baik' : level === 'Cukup' ? 'menunjukkan capaian yang cukup dan terus berkembang' : 'sedang mengembangkan capaian dan masih memerlukan pendampingan';
  const first = `Ananda ${name} ${opening} dalam kegiatan ${theme}, terutama pada dimensi ${main}.`;
  const second = note ? ` ${note.replace(/[.!?]+$/, '')}.` : '';
  const last = `Ke depan, Ananda perlu terus mengasah dimensi ${growth} melalui latihan dan keterlibatan aktif.`;
  return `${first}${second} ${last}`.replace(/\s+/g, ' ').trim();
}

function formatP5Dimensions(value = '') {
  const parsed = parseP5Dimension(value);
  return [parsed.mainDimension, parsed.growthDimension].filter(Boolean).join(' · ');
}

function parseP5Dimension(value = '') {
  try {
    const parsed = JSON.parse(String(value || ''));
    if (parsed && typeof parsed === 'object') return { mainDimension: parsed.mainDimension || '', growthDimension: parsed.growthDimension || '' };
  } catch { /* format lama berupa satu daftar dimensi */ }
  const legacy = String(value || '').split(',').map((item) => item.trim()).filter(Boolean);
  return { mainDimension: legacy[0] || '', growthDimension: legacy[1] || '' };
}

function generateHomeroomNote(studentName, average, alphaDays) {
  const name = String(studentName || 'Ananda').trim();
  const score = Number(average);
  const alpha = Number(alphaDays || 0);
  if (alpha >= 3) return `${name}, tingkatkan kedisiplinan kehadiran di sekolah agar tidak tertinggal materi praktik maupun teori. Biasakan hadir tepat waktu dan tunjukkan tanggung jawab sebagai calon tenaga kerja yang andal.`;
  if (score >= 85) return `${name}, pertahankan prestasi akademik dan kedisiplinan yang sudah sangat baik. Terus kembangkan tanggung jawab serta jadilah teladan positif bagi teman-teman.`;
  if (score >= 75 && score <= 84) return `${name}, usaha belajar sudah baik. Tingkatkan ketekunan dan fokus dalam pembelajaran serta praktik agar semakin siap menghadapi dunia kerja.`;
  return `${name}, jangan mudah menyerah dalam belajar. Lebih aktiflah bertanya, rajin mengulang materi, dan terus latih keterampilan agar berkembang serta siap menghadapi dunia kerja.`;
}

function StatCard({ label, value, helper, icon: Icon }) {
  return <div className="rz-kpi-card rounded-2xl border border-line bg-white p-4 shadow-card"><div className="flex items-center justify-between"><span className="rz-kpi-label text-xs font-medium text-muted">{label}</span><span className="rz-kpi-icon flex h-8 w-8 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><Icon size={16} /></span></div><p className="rz-kpi-num mt-3 text-2xl font-semibold tabular-nums tracking-tight text-ink">{value}</p><p className="rz-card-sub mt-1 text-[11px] text-muted">{helper}</p></div>;
}

function Field({ label, children }) {
  return <label className="block"><span className="form-label">{label}</span>{children}</label>;
}

export default function HomeroomPage() {
  const { token } = useAuth();
  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState('');
  const [students, setStudents] = useState([]);
  const [studentId, setStudentId] = useState('');
  const [studentPage, setStudentPage] = useState(1);
  const [studentPageSize, setStudentPageSize] = useState(10);
  const [studentSearch,setStudentSearch]=useState('');
  const [term, setTerm] = useState(null);
  const [completeness, setCompleteness] = useState(null);
  const [report, setReport] = useState(null);
  const [bulkReports, setBulkReports] = useState([]);
  const [activeTab, setActiveTab] = useState('rapor');
  const [attendance, setAttendance] = useState({ sakitDays: 0, izinDays: 0, alphaDays: 0 });
  const [note, setNote] = useState('');
  const [extraForm, setExtraForm] = useState(emptyExtra);
  const [p5Form, setP5Form] = useState(emptyP5);
  const [loading, setLoading] = useState(true);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [loadingReport, setLoadingReport] = useState(false);
  const [saving, setSaving] = useState(false);
  const [printingClass, setPrintingClass] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [profile, setProfile] = useState({ idType: 'NIP', idNumber: '' });
  const [savingProfile, setSavingProfile] = useState(false);
  const classDataRequestRef = useRef(0);
  const reportRequestRef = useRef(0);
  const profileSaveLock = useRef(false);
  const formSaveLock = useRef(false);
  const printClassLock = useRef(false);

  const selectedClass = useMemo(() => classes.find((item) => String(item.classId) === String(classId)) || null, [classes, classId]);
  const selectedSection = TABS.find((tab) => tab.id === activeTab) || TABS[0];
  const selectedStudent = useMemo(() => students.find((item) => String(item.studentId) === String(studentId)) || null, [students, studentId]);
  const filteredStudents=useMemo(()=>{const q=studentSearch.trim().toLowerCase();return students.filter(student=>[student.fullName,student.nis,student.gender==='L'?'Laki-laki':student.gender==='P'?'Perempuan':student.gender].some(value=>String(value??'').toLowerCase().includes(q)));},[students,studentSearch]);
  const visibleStudents=useMemo(()=>filteredStudents.slice((studentPage-1)*studentPageSize,studentPage*studentPageSize),[filteredStudents,studentPage,studentPageSize]);
  useEffect(() => {
    const maxPage = Math.max(1, Math.ceil(filteredStudents.length / studentPageSize));
    if (studentPage > maxPage) setStudentPage(maxPage);
  }, [filteredStudents.length, studentPage, studentPageSize]);
  const completenessRow = useMemo(() => (completeness?.classes || []).find((item) => String(item.classId) === String(classId)) || null, [completeness, classId]);

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [classResult, settingResult, profileResult] = await Promise.all([api.homeroomClasses(token), api.getSettings(token), api.homeroomProfile(token)]);
      setClasses(classResult.classes || []);
      setProfile({ idType: profileResult.idType || 'NIP', idNumber: profileResult.idNumber || '' });
      setTerm({
        academicYear: settingResult.settings?.activeAcademicYear || '',
        semester: settingResult.settings?.activeSemester || 'GANJIL'
      });
      setClassId((current) => current && (classResult.classes || []).some((item) => String(item.classId) === String(current)) ? current : (classResult.classes?.[0]?.classId || ''));
    } catch (loadError) {
      setError(loadError.message || 'Data wali kelas belum dapat dimuat.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  const loadClassData = useCallback(async (currentClassId) => {
    const requestId = ++classDataRequestRef.current;
    if (!currentClassId || !term?.academicYear || !term?.semester) {
      setStudents([]);
      setCompleteness(null);
      setLoadingStudents(false);
      return;
    }
    setLoadingStudents(true);
    setError('');
    setStudentId('');
    setReport(null);
    setBulkReports([]);
    try {
      const [studentResult, completenessResult] = await Promise.all([
        api.homeroomStudents(currentClassId, token),
        api.homeroomCompleteness(term, token)
      ]);
      if (requestId !== classDataRequestRef.current) return;
      setStudents(studentResult.students || []);
      setCompleteness(completenessResult);
    } catch (loadError) {
      if (requestId !== classDataRequestRef.current) return;
      setStudents([]);
      setCompleteness(null);
      setError(loadError.message || 'Daftar siswa belum dapat dimuat.');
    } finally {
      if (requestId === classDataRequestRef.current) setLoadingStudents(false);
    }
  }, [token, term]);

  const loadReport = useCallback(async (currentStudentId, currentClassId) => {
    const requestId = ++reportRequestRef.current;
    if (!currentStudentId || !currentClassId || !term) {
      setReport(null);
      setLoadingReport(false);
      return;
    }
    setLoadingReport(true);
    setError('');
    try {
      const result = await api.homeroomReport({ studentId: currentStudentId, classId: currentClassId, ...term }, token);
      if (requestId !== reportRequestRef.current) return;
      setReport(result);
    } catch (loadError) {
      if (requestId !== reportRequestRef.current) return;
      setReport(null);
      setError(loadError.message || 'Data rapor siswa belum dapat dimuat.');
    } finally {
      if (requestId === reportRequestRef.current) setLoadingReport(false);
    }
  }, [token, term]);

  useEffect(() => { loadInitial(); }, [loadInitial]);
  useEffect(() => { loadClassData(classId); }, [classId, loadClassData]);
  useEffect(() => { loadReport(studentId, classId); }, [studentId, classId, loadReport]);

  useEffect(() => {
    if (!report) return;
    setAttendance({
      sakitDays: Number(report.attendance?.sakitDays || 0),
      izinDays: Number(report.attendance?.izinDays || 0),
      alphaDays: Number(report.attendance?.alphaDays || 0)
    });
    const scored = (report.grades || []).map((item) => Number(item.finalScore)).filter((value) => Number.isFinite(value));
    const average = scored.length ? scored.reduce((sum, value) => sum + value, 0) / scored.length : 0;
    setNote(report.homeroomNote || generateHomeroomNote(report.student?.fullName, average, report.attendance?.alphaDays));
    setExtraForm(emptyExtra());
    setP5Form(emptyP5());
  }, [report]);

  async function reloadReport() {
    await loadReport(studentId, classId);
    setBulkReports([]);
  }

  async function saveProfile(event) {
    event.preventDefault();
    if (profileSaveLock.current) return;
    profileSaveLock.current = true;
    setSavingProfile(true); setError(''); setNotice('');
    try {
      const result = await api.homeroomProfileSave(profile, token);
      setProfile(result.profile || profile);
      setNotice('Identitas wali kelas berhasil disimpan dan akan tampil pada rapor.');
      if (studentId && classId) await loadReport(studentId, classId);
    } catch (saveError) {
      setError(saveError.message || 'Identitas wali kelas belum dapat disimpan.');
    } finally {
      profileSaveLock.current = false;
      setSavingProfile(false);
    }
  }

  async function saveAttendance(event) {
    event.preventDefault();
    if (formSaveLock.current || !selectedStudent || !selectedClass) return;
    formSaveLock.current = true;
    setSaving(true); setError(''); setNotice('');
    try {
      await api.homeroomAttendanceSave({ studentId, classId, ...term, sakitDays: Number(attendance.sakitDays), izinDays: Number(attendance.izinDays), alphaDays: Number(attendance.alphaDays) }, token);
      setNotice('Ketidakhadiran berhasil disimpan.');
      await reloadReport();
    } catch (saveError) { setError(saveError.message || 'Ketidakhadiran belum dapat disimpan.'); }
    finally {
      formSaveLock.current = false;
      setSaving(false);
    }
  }

  async function saveExtra(event) {
    event.preventDefault();
    if (formSaveLock.current || !selectedStudent) return;
    formSaveLock.current = true;
    setSaving(true); setError(''); setNotice('');
    try {
      await api.homeroomExtracurricularSave({ ...extraForm, studentId, classId, ...term }, token);
      setNotice('Data ekstrakurikuler berhasil disimpan.');
      await reloadReport();
    } catch (saveError) { setError(saveError.message || 'Data ekstrakurikuler belum dapat disimpan.'); }
    finally {
      formSaveLock.current = false;
      setSaving(false);
    }
  }

  async function saveP5(event) {
    event.preventDefault();
    if (formSaveLock.current || !selectedStudent) return;
    if (!p5Form.p5Id && (report?.p5 || []).length >= 2) { setError('Maksimal dua tema/topik kokurikuler per siswa setiap semester.'); return; }
    formSaveLock.current = true;
    setSaving(true); setError(''); setNotice('');
    try {
      await api.homeroomP5Save({ p5Id: p5Form.p5Id, theme: p5Form.theme, mainDimension: p5Form.mainDimension, growthDimension: p5Form.growthDimension, achievementLevel: p5Form.achievementLevel, specialNote: p5Form.specialNote, studentName: selectedStudent.fullName, studentId, classId, ...term }, token);
      setNotice('Data kokurikuler berhasil disimpan.');
      await reloadReport();
    } catch (saveError) { setError(saveError.message || 'Data kokurikuler belum dapat disimpan.'); }
    finally {
      formSaveLock.current = false;
      setSaving(false);
    }
  }

  async function saveNote(event) {
    event.preventDefault();
    if (formSaveLock.current || !selectedStudent) return;
    formSaveLock.current = true;
    setSaving(true); setError(''); setNotice('');
    try {
      await api.homeroomNoteSave({ studentId, classId, ...term, note }, token);
      setNotice('Catatan wali kelas berhasil disimpan.');
      await reloadReport();
    } catch (saveError) { setError(saveError.message || 'Catatan belum dapat disimpan.'); }
    finally {
      formSaveLock.current = false;
      setSaving(false);
    }
  }

  async function prepareClassReports() {
    if (printClassLock.current || !students.length || !classId || !term) return;
    printClassLock.current = true;
    setPrintingClass(true); setError(''); setNotice('');
    try {
      const reports = [];
      for (let index = 0; index < students.length; index += 4) {
        const batch = students.slice(index, index + 4);
        const results = await Promise.all(batch.map((student) => api.homeroomReport({ studentId: student.studentId, classId, ...term }, token)));
        reports.push(...results);
      }
      setBulkReports(reports);
      setStudentId(students[0]?.studentId || '');
      setNotice(`Pratinjau rapor kelas siap: ${reports.length} siswa. Data nilai yang tampil hanya nilai final.`);
      setActiveTab('rapor');
    } catch (loadError) {
      setError(loadError.message || 'Rapor kelas belum dapat disiapkan.');
    } finally {
      printClassLock.current = false;
      setPrintingClass(false);
    }
  }

  function startEditExtra(item) {
    setExtraForm({ extracurricularId: item.extracurricularId, activityName: item.activityName || '', achievement: item.achievement || '', description: item.description || '' });
    setActiveTab('ekskul');
  }

  function startEditP5(item) {
    setP5Form({ p5Id: item.p5Id, theme: item.theme || '', ...parseP5Dimension(item.dimension), achievementLevel: item.achievementLevel || 'Baik', specialNote: '' });
    setActiveTab('p5');
  }

  if (loading) return (
    <div className="space-y-4 rounded-lg border border-line bg-white p-5" role="status" aria-label="Memuat ruang wali kelas">
      <div className="skeleton-shimmer h-5 w-52 rounded" />
      <div className="skeleton-shimmer h-3 w-3/4 rounded" />
      <div className="grid gap-3 pt-3 sm:grid-cols-3">
        {[0, 1, 2].map((item) => <div key={item} className="rounded-lg border border-line p-4"><div className="skeleton-shimmer h-4 w-2/3 rounded" /><div className="skeleton-shimmer mt-4 h-8 w-1/3 rounded" /><div className="skeleton-shimmer mt-3 h-3 w-full rounded" /></div>)}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
        <div><p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-700">Ruang Wali Kelas</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Data rapor dan perkembangan siswa</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Pantau kelengkapan nilai, catat ketidakhadiran dan kegiatan siswa, lalu siapkan rapor per siswa atau seluruh kelas.</p></div>
        
      </div>

      <form onSubmit={saveProfile} className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div><h2 className="text-sm font-semibold text-ink">Identitas wali kelas untuk rapor</h2><p className="mt-1 max-w-2xl text-xs leading-5 text-muted">Isi nomor identitas Anda sendiri. Data ini hanya berlaku untuk akun wali kelas yang sedang digunakan.</p></div>
          <span className="rounded-full bg-brand-50 px-2.5 py-1 text-[10px] font-semibold text-brand-700">Profil akun</span>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-[180px_minmax(0,1fr)_auto] sm:items-end">
          <Field label="Jenis identitas"><select className="field-control form-select" value={profile.idType} onChange={event=>setProfile(current=>({...current,idType:event.target.value}))}><option value="NIP">NIP</option><option value="NUPTK">NUPTK</option></select></Field>
          <Field label={profile.idType}><input className="field-control" value={profile.idNumber} onChange={event=>setProfile(current=>({...current,idNumber:event.target.value}))} maxLength={30} placeholder={profile.idType==='NIP'?'Masukkan NIP':'Masukkan NUPTK'} /></Field>
          <button type="submit" disabled={savingProfile} className="button-primary gap-2"><Save size={15}/>{savingProfile?'Menyimpan…':'Simpan identitas'}</button>
        </div>
        <p className="mt-2 text-[11px] text-muted">Nama wali kelas mengikuti nama akun. Nomor dan jenis identitas otomatis dicetak pada tanda tangan rapor PDF dan Word.</p>
      </form>

      {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700"><AlertCircle size={17} className="mt-0.5 shrink-0" />{error}</div>}
      {notice && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 size={17} />{notice}</div>}

      {classes.length === 0 ? <div className="rounded-2xl border border-line bg-white px-5 py-12 text-center"><Users size={28} className="mx-auto text-slate-400" /><h2 className="mt-3 text-base font-semibold text-ink">Belum ada kelas tanggung jawab</h2><p className="mx-auto mt-1 max-w-md text-sm leading-6 text-muted">Administrator perlu menetapkan akun Anda sebagai wali kelas pada data kelas yang aktif.</p></div> : (
        <>
          <section className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div><p className="text-[10px] font-bold uppercase tracking-[0.14em] text-brand-700">Ringkasan kelas</p><h2 className="mt-1 text-sm font-semibold text-ink">{selectedClass?.className || 'Kelas belum dipilih'}</h2></div>
              <span className="rounded-full bg-canvas px-3 py-1.5 text-[11px] font-medium text-muted">{selectedClass?.jurusan || 'Program keahlian'}</span>
            </div>
            {completenessRow && <div className="grid gap-3 sm:grid-cols-4"><StatCard label="Jumlah siswa" value={completenessRow.studentCount} helper="Siswa aktif pada kelas" icon={Users} /><StatCard label="Mata pelajaran" value={completenessRow.subjectCount} helper="Penugasan semester ini" icon={BookOpenCheck} /><StatCard label="Nilai final" value={`${completenessRow.finalized}/${completenessRow.expected}`} helper={`${completenessRow.completionPercent}% lengkap`} icon={CheckCircle2} /><StatCard label="Belum final" value={completenessRow.missing + completenessRow.drafts} helper={`${completenessRow.drafts} draft · ${completenessRow.missing} kosong`} icon={ClipboardList} /></div>}
            {completenessRow && <div className="mt-4"><div className="mb-1.5 flex justify-between text-[11px] text-muted"><span>Kelengkapan nilai final</span><span className="font-semibold text-ink">{completenessRow.completionPercent}%</span></div><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${Math.max(0, Math.min(100, completenessRow.completionPercent))}%` }} /></div></div>}
          </section>

          <section className="no-print rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
              <div><p className="text-[10px] font-bold uppercase tracking-[0.14em] text-brand-700">Langkah 1 · Pilih kelas</p><h2 className="mt-1 text-base font-semibold text-ink">Kelas mana yang akan dikelola?</h2><p className="mt-1 text-xs leading-5 text-muted">Pilih kelas wali terlebih dahulu. Ringkasan siswa dan kelengkapan nilai akan mengikuti kelas ini.</p></div>
              <span className="mt-1 text-[11px] text-muted">Kelas aktif: <strong className="text-ink">{selectedClass?.className || 'Belum dipilih'}</strong></span>
            </div>
            <div className="mt-4 rounded-xl border border-brand-100 bg-brand-50/50 p-3.5 sm:p-4">
              <div className="w-full sm:max-w-[520px]">
                <Field label="Pilih kelas yang akan dikelola">
                  <select className="field-control form-select min-h-[46px] w-full bg-white px-4 text-sm font-medium" value={classId} onChange={(event) => { setStudentId(''); setClassId(event.target.value); setBulkReports([]); setReport(null); setActiveTab('rapor'); }}>
                    {classes.map((item) => <option key={item.classId} value={item.classId}>{item.className} · {item.jurusan || 'Program keahlian'}</option>)}
                  </select>
                </Field>
                <p className="mt-1.5 text-[11px] leading-4 text-muted">Daftar siswa, ringkasan nilai, dan data rapor akan dimuat sesuai kelas yang dipilih.</p>
              </div>
            </div>
          </section>

          <section className="no-print rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div><p className="text-[10px] font-bold uppercase tracking-[0.14em] text-brand-700">Langkah 2 · Bagian rapor</p><h2 className="mt-1 text-base font-semibold text-ink">Apa yang ingin dikelola?</h2><p className="mt-1 text-xs leading-5 text-muted">Pilih bagian rapor yang ingin dikelola. Setelah itu, pilih siswa pada Langkah 3.</p></div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] text-muted">Bagian aktif: <strong className="text-ink">{selectedSection.label}</strong></span>
                {activeTab === 'rapor' && <button type="button" onClick={prepareClassReports} disabled={!students.length || printingClass} className="button-secondary min-h-10 shrink-0 gap-2 bg-white px-3 text-xs"><Printer size={15} />{printingClass ? 'Menyiapkan rapor…' : 'Pratinjau rapor satu kelas'}</button>}
              </div>
            </div>
            <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return <button key={tab.id} type="button" aria-pressed={active} onClick={() => setActiveTab(tab.id)}
                  className={`flex min-h-[104px] flex-col items-start rounded-xl border p-3 text-left transition-all ${active ? 'border-[#8EAAF0] bg-[#EFF4FF] text-[#214BC4] shadow-sm' : 'border-line bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'}`}>
                  <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${active ? 'bg-white text-[#2A5CE6]' : 'bg-canvas text-slate-500'}`}><Icon size={17}/></span>
                  <span className="mt-2 text-xs font-semibold">{tab.label}</span>
                  <span className="mt-1 text-[10px] leading-4 text-muted">{tab.description}</span>
                </button>;
              })}
            </div>
          </section>

          <div className="grid gap-5 xl:grid-cols-[minmax(280px,.72fr)_minmax(0,1.28fr)]">
            <section className="min-w-0 rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
              <div className="flex items-center justify-between gap-2"><h2 className="text-sm font-semibold text-ink">Daftar siswa</h2><span className="rounded-full bg-canvas px-2.5 py-1 text-[10px] font-semibold text-muted">{students.length} siswa</span></div>
              {loadingStudents ? <p className="py-8 text-center text-sm text-muted">Memuat siswa…</p> : students.length === 0 ? <p className="py-8 text-center text-sm text-muted">Belum ada siswa pada kelas ini.</p> : <><div className="mt-3"><input type="search" className="field-control" value={studentSearch} onChange={event=>{setStudentSearch(event.target.value);setStudentPage(1);}} placeholder="Cari nama siswa, NIS, atau jenis kelamin…" aria-label="Cari siswa" /></div><div key={studentPage} className="mt-3 max-h-[640px] space-y-1 overflow-y-auto pagination-page">{visibleStudents.map((student) => <button key={student.studentId} type="button" onClick={() => { setBulkReports([]); setStudentId(String(student.studentId)); }} className={`w-full rounded-xl px-3 py-3 text-left transition ${String(studentId) === String(student.studentId) ? 'bg-brand-50 ring-1 ring-brand-100' : 'hover:bg-slate-50'}`}><span className="block whitespace-normal break-words text-sm font-medium leading-4 text-ink">{student.fullName}</span><span className="mt-0.5 block text-[11px] text-muted">NIS {student.nis || '—'} · {student.gender || '—'}</span></button>)}</div>{filteredStudents.length===0 && <p className="px-2 py-5 text-center text-xs text-muted">Siswa tidak ditemukan.</p>}</>}
              {!loadingStudents && filteredStudents.length > 0 && <Pagination page={studentPage} pageSize={studentPageSize} total={filteredStudents.length} onPageChange={setStudentPage} onPageSizeChange={(size) => { setStudentPageSize(size); setStudentPage(1); }} />}
            </section>

            <section className="min-w-0 rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
              {!selectedStudent ? <div className="flex min-h-[360px] flex-col items-center justify-center rounded-xl border border-dashed border-line bg-canvas/60 px-5 text-center"><div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-brand-700 shadow-sm"><Users size={23} /></div><p className="mt-4 text-[10px] font-bold uppercase tracking-[0.14em] text-brand-700">Langkah 3 · Pilih siswa</p><h2 className="mt-1 text-base font-semibold text-ink">Pilih siswa untuk {selectedSection.label.toLowerCase()}</h2><p className="mt-2 max-w-sm text-xs leading-5 text-muted">{selectedSection.description} Pilih nama siswa dari daftar di sebelah kiri untuk mulai.</p></div> : (
                <>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><h2 className="min-w-0 whitespace-normal break-words text-base font-semibold leading-5 text-ink">{selectedStudent.fullName}</h2><p className="mt-1 text-xs text-muted">NIS {selectedStudent.nis || '—'} · {selectedClass?.className}</p></div>{loadingReport && <span className="text-xs text-muted">Memuat data…</span>}</div>
                  <div className="no-print mt-3 rounded-xl bg-canvas px-3.5 py-3"><p className="text-xs font-semibold text-ink">{selectedSection.label}</p><p className="mt-0.5 text-[11px] leading-5 text-muted">{selectedSection.description}</p></div>

                  {loadingReport ? <div className="py-10 text-center text-sm text-muted">Memuat data rapor siswa…</div> : report && (
                    <div className="mt-4 space-y-4">
                      {activeTab === 'rapor' && <ReportPrint reports={bulkReports.length ? bulkReports : [report]} />}

                      {activeTab === 'absensi' && <form onSubmit={saveAttendance} className="space-y-4"><div><h3 className="text-sm font-semibold text-ink">Ketidakhadiran</h3><p className="mt-1 text-xs text-muted">Masukkan jumlah hari sakit, izin, dan alpa pada semester aktif.</p></div><div className="grid gap-3 sm:grid-cols-3"><Field label="Sakit (hari)"><input className="field-control" type="number" min="0" max="366" step="1" value={attendance.sakitDays} onChange={(event) => setAttendance((current) => ({ ...current, sakitDays: event.target.value }))} /></Field><Field label="Izin (hari)"><input className="field-control" type="number" min="0" max="366" step="1" value={attendance.izinDays} onChange={(event) => setAttendance((current) => ({ ...current, izinDays: event.target.value }))} /></Field><Field label="Alpa (hari)"><input className="field-control" type="number" min="0" max="366" step="1" value={attendance.alphaDays} onChange={(event) => setAttendance((current) => ({ ...current, alphaDays: event.target.value }))} /></Field></div><button type="submit" disabled={saving} className="button-primary gap-2"><Save size={15} />{saving ? 'Menyimpan…' : 'Simpan ketidakhadiran'}</button></form>}

                      {activeTab === 'ekskul' && <div className="space-y-4"><div><h3 className="text-sm font-semibold text-ink">Kegiatan ekstrakurikuler</h3><p className="mt-1 text-xs text-muted">Tambahkan kegiatan, predikat, dan keterangan peserta didik.</p></div>{(report.extracurriculars || []).length > 0 && <div className="space-y-2">{report.extracurriculars.map((item) => <div key={item.extracurricularId} className="flex flex-col gap-2 rounded-xl border border-line p-3 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="text-sm font-semibold text-ink">{item.activityName}</p><p className="mt-1 text-xs text-muted">{item.achievement || 'Tanpa predikat'} · {item.description || 'Tanpa keterangan'}</p></div><button type="button" onClick={() => startEditExtra(item)} className="button-secondary min-h-8 px-3 py-1.5 text-xs">Ubah</button></div>)}</div>}<form onSubmit={saveExtra} className="space-y-3 rounded-xl bg-canvas p-3.5"><div className="flex items-center justify-between"><h4 className="text-xs font-semibold text-ink">{extraForm.extracurricularId ? 'Ubah kegiatan' : 'Tambah kegiatan'}</h4>{extraForm.extracurricularId && <button type="button" onClick={() => setExtraForm(emptyExtra())} className="text-[11px] font-semibold text-brand-700">Batal ubah</button>}</div><Field label="Nama kegiatan"><input className="field-control" required maxLength="150" value={extraForm.activityName} onChange={(event) => setExtraForm((current) => ({ ...current, activityName: event.target.value }))} placeholder="Contoh: Pramuka" /></Field><Field label="Predikat / pencapaian"><input className="field-control" value={extraForm.achievement} onChange={(event) => setExtraForm((current) => ({ ...current, achievement: event.target.value }))} placeholder="Contoh: Baik" /></Field><Field label="Keterangan"><textarea className="field-control min-h-20" value={extraForm.description} onChange={(event) => setExtraForm((current) => ({ ...current, description: event.target.value }))} placeholder="Keterangan kegiatan dan perkembangan siswa…" /></Field><button type="submit" disabled={saving} className="button-primary gap-2"><Save size={15} />{saving ? 'Menyimpan…' : 'Simpan kegiatan'}</button></form></div>}

                      {activeTab === 'p5' && <div className="space-y-4"><div><h3 className="text-sm font-semibold text-ink">Kokurikuler</h3><p className="mt-1 text-xs text-muted">Isi maksimal dua tema/topik per siswa per semester. Pilih dimensi profil lulusan dan tulis hasil pengamatan yang dikaitkan dengan aktivitas nyata.</p></div>{(report.p5 || []).length > 0 && <div className="space-y-2">{report.p5.map((item) => <div key={item.p5Id} className="flex flex-col gap-2 rounded-xl border border-line p-3 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="text-sm font-semibold text-ink">{item.theme}</p><p className="mt-1 text-xs text-muted">{formatP5Dimensions(item.dimension)} · {item.achievementLevel}</p><p className="mt-1 text-xs leading-5 text-muted">{item.description || 'Tanpa deskripsi'}</p></div><button type="button" onClick={() => startEditP5(item)} className="button-secondary min-h-8 px-3 py-1.5 text-xs">Ubah</button></div>)}</div>}<form onSubmit={saveP5} className="space-y-3 rounded-xl bg-canvas p-3.5"><div className="flex items-center justify-between"><h4 className="text-xs font-semibold text-ink">{p5Form.p5Id ? 'Ubah tema/topik kokurikuler' : 'Tambah tema/topik kokurikuler'}</h4>{p5Form.p5Id && <button type="button" onClick={() => setP5Form(emptyP5())} className="text-[11px] font-semibold text-brand-700">Batal ubah</button>}</div><Field label="Tema / topik kegiatan"><input className="field-control" required maxLength="150" value={p5Form.theme} onChange={(event) => setP5Form((current) => ({ ...current, theme: event.target.value }))} placeholder="Contoh: Gerakan 7 Kebiasaan Anak Indonesia Hebat / Bangun Pagi dan Tidur Cepat" /></Field><Field label="Dimensi fokus utama"><select className="field-control form-select" required value={p5Form.mainDimension} onChange={(event) => setP5Form((current) => ({ ...current, mainDimension: event.target.value }))}><option value="">Pilih dimensi utama</option>{['Keimanan dan ketakwaan terhadap Tuhan Yang Maha Esa','Kewargaan','Penalaran kritis','Kreativitas','Kolaborasi','Kemandirian','Kesehatan','Komunikasi'].map((item) => <option key={item}>{item}</option>)}</select></Field><Field label="Dimensi pengembangan"><select className="field-control form-select" required value={p5Form.growthDimension} onChange={(event) => setP5Form((current) => ({ ...current, growthDimension: event.target.value }))}><option value="">Pilih dimensi yang perlu dikuatkan</option>{['Keimanan dan ketakwaan terhadap Tuhan Yang Maha Esa','Kewargaan','Penalaran kritis','Kreativitas','Kolaborasi','Kemandirian','Kesehatan','Komunikasi'].map((item) => <option key={item}>{item}</option>)}</select></Field><Field label="Predikat kokurikuler"><select className="field-control form-select" value={p5Form.achievementLevel} onChange={(event) => setP5Form((current) => ({ ...current, achievementLevel: event.target.value }))}><option>Sangat Baik</option><option>Baik</option><option>Cukup</option><option>Kurang</option></select></Field><Field label="Catatan khusus kokurikuler (opsional)"><textarea className="field-control min-h-20" maxLength="300" value={p5Form.specialNote} onChange={(event) => setP5Form((current) => ({ ...current, specialNote: event.target.value }))} placeholder="Tambahkan pengamatan khusus bila diperlukan." /></Field><div className="rounded-xl border border-brand-100 bg-brand-50/50 p-3"><p className="text-[11px] font-semibold text-brand-800">Pratinjau deskripsi otomatis</p><p className="mt-1 text-xs leading-5 text-ink">{generateKokurikulerDescription(p5Form, selectedStudent.fullName)}</p></div><button type="submit" disabled={saving || (!p5Form.p5Id && (report.p5 || []).length >= 2)} className="button-primary gap-2"><Save size={15} />{saving ? 'Menyimpan…' : 'Simpan kokurikuler'}</button></form></div>}

                      {activeTab === 'catatan' && <form onSubmit={saveNote} className="space-y-4"><div><h3 className="text-sm font-semibold text-ink">Catatan wali kelas</h3><p className="mt-1 text-xs text-muted">Catatan perkembangan, apresiasi, dan arahan untuk peserta didik.</p></div><div className="rounded-xl border border-brand-100 bg-brand-50/50 p-3"><p className="text-[11px] font-semibold text-brand-800">Narasi otomatis berdasarkan nilai dan kehadiran</p><p className="mt-1 text-xs leading-5 text-muted">Narasi dibuat mengikuti prioritas alpa dan rentang rata-rata nilai. Bapak/Ibu tetap dapat menyuntingnya.</p></div><Field label="Catatan wali kelas"><textarea className="field-control min-h-32" required maxLength="2000" value={note} onChange={(event) => setNote(event.target.value)} placeholder="Narasi otomatis akan tampil di sini dan dapat disunting…" /></Field><div className="text-right text-[11px] text-muted">{note.length}/2000 karakter</div><button type="submit" disabled={saving} className="button-primary gap-2"><Save size={15} />{saving ? 'Menyimpan…' : 'Simpan catatan'}</button></form>}
                    </div>
                  )}
                </>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
