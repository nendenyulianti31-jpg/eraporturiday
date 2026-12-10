import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle, BookOpen, Check, CheckCircle2, ChevronDown, FilePenLine, LockKeyhole, Save, ShieldCheck, Users } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import Pagination from '../components/Pagination.jsx';
import AdvancedTableToolbar from '../components/AdvancedTableToolbar.jsx';

function formatGroup(value) {
  return ({
    UMUM: 'Umum',
    DASAR_PROGRAM_KEAHLIAN: 'Dasar Program Keahlian',
    KONSENTRASI_KEAHLIAN: 'Konsentrasi Keahlian'
  })[value] || value || 'Kelompok mapel';
}

function parseScores(value) {
  if (!String(value || '').trim()) return [];
  return String(value).split(/[;,\n]+/).map((item) => item.trim()).filter(Boolean).map((item) => {
    const number = Number(item.replace(',', '.'));
    if (!Number.isFinite(number) || number < 0 || number > 100) throw new Error('Setiap nilai harus berupa angka 0 sampai 100.');
    return number;
  });
}

function average(values) {
  return values.length ? values.reduce((sum, item) => sum + item, 0) / values.length : null;
}

function calculatePreview(formativeText, summativeText, assignment) {
  try {
    const formative = average(parseScores(formativeText));
    const summative = average(parseScores(summativeText));
    if (formative === null || summative === null || !assignment?.subject) return null;
    const subject = assignment.subject;
    return Math.round((formative * Number(subject.formativeWeight) / 100 + summative * Number(subject.summativeWeight) / 100) * 100) / 100;
  } catch {
    return null;
  }
}

function ScorePill({ score }) {
  if (score === null || score === undefined || score === '') return <span className="text-xs text-slate-400">Belum ada nilai</span>;
  return <span className="inline-flex rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-semibold tabular-nums text-brand-700">{Number(score).toLocaleString('id-ID')}</span>;
}

export default function TeacherPage() {
  const { token } = useAuth();
  const [searchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'penugasan';
  const [assignments, setAssignments] = useState([]);
  const [term, setTerm] = useState(null);
  const [locked, setLocked] = useState(false);
  const [activeKey, setActiveKey] = useState('');
  const [rows, setRows] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [studentPage, setStudentPage] = useState(1);
  const [studentPageSize, setStudentPageSize] = useState(10);
  const [studentSearch,setStudentSearch]=useState(''); const [studentFilterKey,setStudentFilterKey]=useState(''); const [studentFilterValue,setStudentFilterValue]=useState(''); const [studentSortKey,setStudentSortKey]=useState(''); const [studentSortDirection,setStudentSortDirection]=useState('asc');
  const [formativeText, setFormativeText] = useState('');
  const [summativeText, setSummativeText] = useState('');
  const [descriptionSource, setDescriptionSource] = useState('AUTO');
  const [description, setDescription] = useState('');
  const [tpList, setTpList] = useState([]);
  const [tpAchievements, setTpAchievements] = useState([]);
  const [selectedTpId, setSelectedTpId] = useState('');
  const [tpSequence, setTpSequence] = useState('1');
  const [tpTitle, setTpTitle] = useState('');
  const [tpMastery, setTpMastery] = useState('');
  const [tpGuidance, setTpGuidance] = useState('');
  const [tpScore, setTpScore] = useState('');
  const [tpSaving, setTpSaving] = useState(false);
  const [editingTpId, setEditingTpId] = useState('');

  const [loadingAssignments, setLoadingAssignments] = useState(true);
  const [loadingGrades, setLoadingGrades] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const saveLock = useRef(false);
  const finalizeLock = useRef(false);

  const activeAssignment = useMemo(() => assignments.find((item) => item.assignmentId === activeKey) || null, [assignments, activeKey]);
  const selectedRow = useMemo(() => rows.find((item) => item.student.studentId === selectedStudentId) || null, [rows, selectedStudentId]);
  const studentFilterColumns=[{key:'fullName',label:'Nama siswa'},{key:'nis',label:'NIS'},{key:'formativeAverage',label:'Rata-rata formatif'},{key:'summativeAverage',label:'Rata-rata sumatif'},{key:'status',label:'Status nilai'}];
  const filteredStudentRows=useMemo(()=>{
    const list=rows.filter(({student,grade})=>{
      const values={fullName:student.fullName,nis:student.nis,formativeAverage:grade?.formativeAverage,summativeAverage:grade?.summativeAverage,status:grade?.status||'Belum diisi'};
      const q=studentSearch.trim().toLowerCase();
      return (!q||Object.values(values).some(v=>String(v??'').toLowerCase().includes(q)))&&(!studentFilterKey||!studentFilterValue.trim()||String(values[studentFilterKey]??'').toLowerCase().includes(studentFilterValue.trim().toLowerCase()));
    });
    if(!studentSortKey)return list;
    return [...list].sort((a,b)=>{const get=x=>studentSortKey==='fullName'?x.student.fullName:studentSortKey==='nis'?x.student.nis:studentSortKey==='status'?(x.grade?.status||'Belum diisi'):x.grade?.[studentSortKey];const av=get(a),bv=get(b);const cmp=Number.isFinite(Number(av))&&av!==''&&bv!==''?Number(av)-Number(bv):String(av??'').localeCompare(String(bv??''),'id',{numeric:true,sensitivity:'base'});return studentSortDirection==='desc'?-cmp:cmp;});
  },[rows,studentSearch,studentFilterKey,studentFilterValue,studentSortKey,studentSortDirection]);
  const visibleRows=useMemo(()=>filteredStudentRows.slice((studentPage-1)*studentPageSize,studentPage*studentPageSize),[filteredStudentRows,studentPage,studentPageSize]);
  useEffect(() => {
    const maxPage = Math.max(1, Math.ceil(filteredStudentRows.length / studentPageSize));
    if (studentPage > maxPage) setStudentPage(maxPage);
  }, [filteredStudentRows.length, studentPage, studentPageSize]);
  const previewScore = calculatePreview(formativeText, summativeText, activeAssignment);
  const canEdit = Boolean(activeAssignment && !locked && !selectedRow?.grade?.status?.includes('FINAL'));

  const loadAssignments = useCallback(async () => {
    setLoadingAssignments(true);
    setError('');
    try {
      const result = await api.teacherAssignments(token);
      setAssignments(result.assignments || []);
      setTerm(result.term || null);
      setLocked(Boolean(result.locked));
      setActiveKey((current) => current && (result.assignments || []).some((item) => item.assignmentId === current) ? current : (result.assignments?.[0]?.assignmentId || ''));
    } catch (loadError) {
      setError(loadError.message || 'Penugasan guru belum dapat dimuat.');
    } finally {
      setLoadingAssignments(false);
    }
  }, [token]);

  const loadGrades = useCallback(async (assignment) => {
    if (!assignment?.class?.classId || !assignment?.subject?.subjectId) {
      setRows([]);
      return;
    }
    setLoadingGrades(true);
    setError('');
    try {
      const result = await api.teacherGradeList(assignment.class.classId, assignment.subject.subjectId, token);
      setRows(result.students || []);
      setStudentPage(1);
      setLocked(Boolean(result.locked));
      setTerm(result.term || null);
      setSelectedStudentId((current) => current && (result.students || []).some((item) => item.student.studentId === current) ? current : '');
    } catch (loadError) {
      setRows([]);
      setSelectedStudentId('');
      setError(loadError.message || 'Daftar nilai belum dapat dimuat.');
    } finally {
      setLoadingGrades(false);
    }
  }, [token]);

  useEffect(() => { loadAssignments(); }, [loadAssignments]);

  const loadTpData = useCallback(async (assignment, studentId) => {
    if (!assignment?.class?.classId || !assignment?.subject?.subjectId) {
      setTpList([]); setTpAchievements([]); return;
    }
    try {
      const result = await api.teacherTpList(assignment.class.classId, assignment.subject.subjectId, studentId || '', token);
      setTpList(result.tps || []);
      setTpAchievements(result.achievements || []);
      setSelectedTpId((current) => current && (result.tps || []).some((tp) => tp.tpId === current) ? current : (result.tps?.[0]?.tpId || ''));
    } catch (loadError) {
      setError(loadError.message || 'Daftar Tujuan Pembelajaran belum dapat dimuat.');
    }
  }, [token]);

  useEffect(() => {
    if (activeTab === 'capaian' && activeAssignment) loadTpData(activeAssignment, selectedStudentId);
  }, [activeTab, activeAssignment, selectedStudentId, loadTpData]);

  const selectedTp = tpList.find((tp) => tp.tpId === selectedTpId) || null;
  const selectedTpAchievement = tpAchievements.find((item) => item.tpId === selectedTpId) || null;

  useEffect(() => {
    setTpMastery(selectedTpAchievement?.mastery || '');
    setTpGuidance(selectedTpAchievement?.guidance || '');
    setTpScore(selectedTpAchievement?.score === undefined ? '' : String(selectedTpAchievement.score));
  }, [selectedTpId, selectedTpAchievement]);

  useEffect(() => {
    setSelectedStudentId('');
    setRows([]);
    if (activeAssignment) loadGrades(activeAssignment);
  }, [activeAssignment, loadGrades]);

  useEffect(() => {
    if (!selectedRow) {
      setFormativeText('');
      setSummativeText('');
      setDescriptionSource('AUTO');
      setDescription('');
      return;
    }
    const grade = selectedRow.grade;
    setFormativeText((grade?.formativeScores || []).join(', '));    setSummativeText((grade?.summativeScores || []).join(', '));
    setDescriptionSource(grade?.descriptionSource || 'AUTO');
    setDescription(grade?.achievementDescription || '');
  }, [selectedRow]);

  async function saveDraft(andFinalize = false) {
    if (saveLock.current || !activeAssignment || !selectedRow) return;
    saveLock.current = true;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const formativeScores = parseScores(formativeText);
      const summativeScores = parseScores(summativeText);
      const result = await api.saveTeacherGrade({
        classId: activeAssignment.class.classId,
        subjectId: activeAssignment.subject.subjectId,
        studentId: selectedRow.student.studentId,
        formativeScores,
        summativeScores,
        descriptionSource,
        achievementDescription: descriptionSource === 'MANUAL' ? description : undefined
      }, token);
      if (andFinalize) {
        await api.finalizeTeacherGrade(result.grade.gradeId, token);
        setNotice('Nilai berhasil difinalisasi. Nilai final tidak dapat diubah.');
      } else {
        setNotice('Draft nilai berhasil disimpan.');
      }
      await loadGrades(activeAssignment);
    } catch (saveError) {
      setError(saveError.message || 'Nilai belum dapat disimpan.');
    } finally {
      setSaving(false);
      saveLock.current = false;
    }
  }

  async function finalizeExisting() {
    if (finalizeLock.current || !selectedRow?.grade?.gradeId) return;
    if (!window.confirm(`Finalisasi nilai ${selectedRow.student.fullName}? Nilai final tidak bisa diubah.`)) return;
    finalizeLock.current = true;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await api.finalizeTeacherGrade(selectedRow.grade.gradeId, token);
      setNotice('Nilai berhasil difinalisasi.');
      await loadGrades(activeAssignment);
    } catch (finalizeError) {
      setError(finalizeError.message || 'Finalisasi belum berhasil.');
    } finally {
      setSaving(false);
      finalizeLock.current = false;
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-700">Ruang Guru</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Penilaian mata pelajaran</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Pilih penugasan untuk mengisi nilai formatif dan sumatif, memeriksa nilai akhir, lalu menyimpan draft atau melakukan finalisasi.</p>
        </div>
        {term && <div className="rounded-xl border border-line bg-white px-3.5 py-2.5 text-xs text-muted"><span className="font-semibold text-ink">{term.academicYear}</span><span className="mx-2 text-slate-300">·</span>{term.semester}</div>}
      </div>

      {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700"><AlertCircle size={17} className="mt-0.5 shrink-0" />{error}</div>}
      {notice && <div role="status" className="save-confirmation flex items-center gap-2 rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 size={17} />{notice}</div>}

      {locked && <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900"><LockKeyhole size={19} className="mt-0.5 shrink-0" /><div><p className="text-sm font-semibold">Input nilai dikunci administrator</p><p className="mt-1 text-xs leading-5">Anda masih dapat melihat nilai, tetapi tidak dapat menyimpan atau mengubah draft pada semester ini.</p></div></div>}

      {activeTab === 'penugasan' && <section className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
        <div className="mb-4 flex items-center gap-2"><BookOpen size={18} className="text-brand-700" /><h2 className="text-sm font-semibold text-ink">Penugasan saya</h2></div>
        {loadingAssignments ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" role="status" aria-label="Memuat penugasan">
            {[0, 1, 2].map((item) => <div key={item} className="rounded-lg border border-line p-4"><div className="skeleton-shimmer h-4 w-2/3 rounded" /><div className="skeleton-shimmer mt-3 h-3 w-1/2 rounded" /><div className="skeleton-shimmer mt-4 h-3 w-4/5 rounded" /></div>)}
          </div>
        ) : assignments.length === 0 ? (
          <div className="rounded-xl bg-canvas px-4 py-8 text-center"><Users size={24} className="mx-auto text-slate-400" /><p className="mt-2 text-sm font-semibold text-ink">Belum ada penugasan aktif</p><p className="mt-1 text-xs text-muted">Hubungi administrator untuk menetapkan mapel, kelas, tahun ajaran, dan semester.</p></div>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3 stagger-once">
            {assignments.map((assignment) => {
              const selected = assignment.assignmentId === activeKey;
              return (
                <button key={assignment.assignmentId} type="button" onClick={() => setActiveKey(assignment.assignmentId)} className={`rounded-xl border p-3.5 text-left transition ${selected ? 'border-brand-300 bg-brand-50 ring-2 ring-brand-100' : 'border-line bg-white hover:border-slate-300 hover:bg-slate-50'}`}>
                  <div className="flex items-start justify-between gap-2"><span className="text-sm font-semibold text-ink">{assignment.subject?.subjectName || 'Mapel'}</span>{selected && <Check size={16} className="text-brand-700" />}</div>
                  <p className="mt-1 text-xs text-muted">{assignment.class?.className || 'Kelas belum tersedia'}</p>
                  <p className="mt-2 text-[11px] text-slate-500">{formatGroup(assignment.subject?.subjectGroup)} · Formatif {assignment.subject?.formativeWeight ?? 0}% / Sumatif {assignment.subject?.summativeWeight ?? 0}%</p>
                </button>
              );
            })}
          </div>
        )}
      </section>}

      {activeAssignment && ['nilai', 'capaian'].includes(activeTab) && (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(330px,.9fr)]">
          <section className="min-w-0 rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><h2 className="text-base font-semibold text-ink">{activeAssignment.subject?.subjectName}</h2><p className="mt-1 text-xs text-muted">{activeAssignment.class?.className} · {formatGroup(activeAssignment.subject?.subjectGroup)}</p></div>
              <span className="rounded-full bg-canvas px-3 py-1.5 text-xs font-medium text-muted">{rows.length} siswa</span>
            </div>
            <div className="mt-3"><AdvancedTableToolbar search={studentSearch} onSearch={v=>{setStudentSearch(v);setStudentPage(1);}} columns={studentFilterColumns} filterKey={studentFilterKey} onFilterKey={v=>{setStudentFilterKey(v);setStudentPage(1);}} filterValue={studentFilterValue} onFilterValue={v=>{setStudentFilterValue(v);setStudentPage(1);}} sortKey={studentSortKey} onSortKey={v=>{setStudentSortKey(v);setStudentPage(1);}} sortDirection={studentSortDirection} onSortDirection={v=>{setStudentSortDirection(v);setStudentPage(1);}} onReset={()=>{setStudentSearch('');setStudentFilterKey('');setStudentFilterValue('');setStudentSortKey('');setStudentSortDirection('asc');setStudentPage(1);}} /></div><div key={studentPage} className="mt-4 overflow-hidden rounded-xl border border-line pagination-page">
              <div className="hidden grid-cols-[minmax(0,1fr)_90px_90px_82px] gap-3 bg-canvas px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wide text-muted sm:grid"><span>Nama siswa</span><span>Formatif</span><span>Sumatif</span><span>Status</span></div>
              {loadingGrades ? (
                <div className="space-y-2 p-3" role="status" aria-label="Memuat daftar siswa">
                  {[0, 1, 2].map((item) => <div key={item} className="flex items-center gap-3 rounded-lg border border-line p-3"><div className="skeleton-shimmer h-10 w-10 rounded-full" /><div className="min-w-0 flex-1"><div className="skeleton-shimmer h-3.5 w-1/2 rounded" /><div className="skeleton-shimmer mt-2 h-3 w-1/3 rounded" /></div></div>)}
                </div>
              ) : rows.length === 0 ? <div className="py-8 text-center text-sm text-muted">Belum ada siswa aktif pada kelas ini.</div> : visibleRows.map(({ student, grade }) => (
                <button key={student.studentId} type="button" onClick={() => setSelectedStudentId(student.studentId)} className={`grid min-h-[76px] w-full grid-cols-1 gap-1 border-t border-line px-4 py-4 text-left transition-colors first:border-t-0 hover:bg-canvas sm:min-h-0 sm:grid-cols-[minmax(0,1fr)_90px_90px_82px] sm:items-center sm:gap-3 ${selectedStudentId === student.studentId ? 'bg-brand-50' : 'bg-white hover:bg-slate-50'}`}>
                  <span className="min-w-0"><span className="block truncate text-sm font-medium text-ink">{student.fullName}</span><span className="mt-0.5 block text-[11px] text-muted">NIS {student.nis || '—'}</span></span>
                  <span className="text-xs text-muted sm:hidden">Formatif: {grade?.formativeAverage ?? '—'} · Sumatif: {grade?.summativeAverage ?? '—'}</span>
                  <span className="hidden sm:block"><ScorePill score={grade?.formativeAverage} /></span>
                  <span className="hidden sm:block"><ScorePill score={grade?.summativeAverage} /></span>
                  <span className={`w-fit rounded-full px-2.5 py-1 text-[10px] font-semibold ${grade?.status === 'FINAL' ? 'bg-emerald-50 text-emerald-700' : grade?.status === 'DRAFT' ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-500'}`}>{grade?.status || 'KOSONG'}</span>
                </button>
              ))}
            </div>
            <Pagination page={studentPage} pageSize={studentPageSize} total={filteredStudentRows.length} onPageChange={setStudentPage} onPageSizeChange={(size) => { setStudentPageSize(size); setStudentPage(1); }} />
          </section>

          <section className="min-w-0 rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
            <div className="flex items-center gap-2"><FilePenLine size={18} className="text-brand-700" /><h2 className="text-base font-semibold text-ink">Input nilai</h2></div>
            {!selectedRow ? (
              <div className="flex min-h-[260px] flex-col items-center justify-center text-center"><div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-canvas text-slate-400"><ChevronDown size={22} /></div><p className="mt-3 text-sm font-semibold text-ink">Pilih siswa terlebih dahulu</p><p className="mt-1 max-w-xs text-xs leading-5 text-muted">Pilih nama siswa pada daftar untuk melihat nilai dan membuka formulir penilaian.</p></div>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="rounded-xl bg-canvas p-3.5"><p className="text-sm font-semibold text-ink">{selectedRow.student.fullName}</p><p className="mt-1 text-xs text-muted">NIS {selectedRow.student.nis || '—'} · {activeAssignment.class?.className}</p><div className="mt-3 flex flex-wrap items-center gap-2"><span className="text-xs text-muted">Nilai akhir</span><span className="text-xl font-semibold tabular-nums text-ink">{previewScore === null ? (selectedRow.grade?.finalScore ?? '—') : previewScore.toLocaleString('id-ID')}</span><span className="text-[10px] text-muted">Formatif {activeAssignment.subject?.formativeWeight}% · Sumatif {activeAssignment.subject?.summativeWeight}%</span></div></div>
                {selectedRow.grade?.status === 'FINAL' ? (
                  <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4"><div className="flex items-center gap-2 text-sm font-semibold text-emerald-800"><ShieldCheck size={17} />Nilai sudah final</div><p className="mt-2 text-xs leading-5 text-emerald-800">Nilai akhir {selectedRow.grade.finalScore}. Finalisasi tercatat pada {selectedRow.grade.finalizedAt ? new Date(selectedRow.grade.finalizedAt).toLocaleString('id-ID') : '—'}. Nilai final tidak dapat diubah.</p><div className="mt-3 space-y-2 text-xs text-emerald-900"><p>Formatif: {(selectedRow.grade.formativeScores || []).join(', ') || '—'}</p><p>Sumatif: {(selectedRow.grade.summativeScores || []).join(', ') || '—'}</p><p>{selectedRow.grade.achievementDescription || 'Deskripsi belum tersedia.'}</p></div></div>
                ) : (
                  <>
                    {activeTab !== 'capaian' && <>
                    <div><label className="form-label">Nilai formatif</label><input className="field-control grade-input tabular-nums" value={formativeText} onChange={(event) => setFormativeText(event.target.value)} disabled={!canEdit || saving} placeholder="Contoh: 80, 85, 90" /><p className="mt-1 text-[11px] text-muted">Pisahkan beberapa nilai dengan koma. Rentang setiap nilai 0–100.</p></div>
                    <div><label className="form-label">Nilai sumatif</label><input className="field-control grade-input tabular-nums" value={summativeText} onChange={(event) => setSummativeText(event.target.value)} disabled={!canEdit || saving} placeholder="Contoh: 82, 88" /><p className="mt-1 text-[11px] text-muted">Boleh memasukkan beberapa asesmen sumatif.</p></div>
                    </>}
                    {activeTab !== 'nilai' && activeTab !== 'capaian' && <div className="rounded-xl border border-line p-3.5"><p className="text-xs font-semibold text-ink">Deskripsi capaian pembelajaran</p><div className="mt-3 flex flex-wrap gap-4 text-xs"><label className="flex items-center gap-2"><input type="radio" name="descriptionSource" checked={descriptionSource === 'AUTO'} onChange={() => setDescriptionSource('AUTO')} disabled={!canEdit || saving} />Otomatis dari template</label><label className="flex items-center gap-2"><input type="radio" name="descriptionSource" checked={descriptionSource === 'MANUAL'} onChange={() => setDescriptionSource('MANUAL')} disabled={!canEdit || saving} />Edit manual</label></div>{descriptionSource === 'MANUAL' ? <textarea className="field-control mt-3 min-h-24" value={description} onChange={(event) => setDescription(event.target.value)} disabled={!canEdit || saving} placeholder="Tuliskan deskripsi capaian pembelajaran siswa…" /> : <p className="mt-3 text-xs leading-5 text-muted">Sistem memilih template CP berdasarkan nilai akhir dan rentang nilai yang dikelola administrator.</p>}</div>}
                    <div className="flex flex-col gap-2 sm:flex-row"><button type="button" disabled={!canEdit || saving} onClick={() => saveDraft(false)} className="button-secondary flex-1 gap-2"><Save size={16} />{saving ? 'Menyimpan…' : 'Simpan draft'}</button><button type="button" disabled={!canEdit || saving || previewScore === null} onClick={() => saveDraft(true)} className="button-primary flex-1 gap-2"><ShieldCheck size={16} />Simpan & finalisasi</button></div>
                    {selectedRow.grade?.status === 'DRAFT' && <button type="button" disabled={!canEdit || saving} onClick={finalizeExisting} className="w-full rounded-xl px-3 py-2 text-xs font-semibold text-brand-700 hover:bg-brand-50">Finalisasi draft yang tersimpan</button>}
                  </>
                )}
              </div>
            )}
          </section>
        </div>
      )}
      {activeTab === 'capaian' && activeAssignment && (
        <section className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h2 className="text-base font-semibold text-ink">Tujuan Pembelajaran & Capaian Kompetensi</h2><p className="mt-1 max-w-2xl text-xs leading-5 text-muted">Daftar TP dikelola oleh guru pemilik penugasan ini. Setiap siswa memiliki nilai ketercapaian, penguasaan, dan bagian yang masih perlu bimbingan untuk setiap TP.</p></div>
            <span className="rounded-full bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700">{tpList.length} TP</span>
          </div>
          <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(260px,.85fr)_minmax(0,1.15fr)]">
            <div className="space-y-3">
              <div className="rounded-xl border border-line p-3.5">
                <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-semibold text-ink">{editingTpId ? 'Ubah Tujuan Pembelajaran' : 'Tambah Tujuan Pembelajaran'}</h3>{editingTpId && <button type="button" className="text-xs font-semibold text-muted hover:text-ink" onClick={() => {setEditingTpId('');setTpTitle('');setTpSequence(String(tpList.length+1));}}>Batal ubah</button>}</div>
                <div className="mt-3 grid grid-cols-[84px_minmax(0,1fr)] gap-2">
                  <div><label className="form-label">Nomor TP</label><input type="number" min="1" max="99" className="field-control" value={tpSequence} onChange={(e)=>setTpSequence(e.target.value)} disabled={locked||tpSaving}/></div>
                  <div><label className="form-label">Rumusan tujuan pembelajaran</label><input className="field-control" value={tpTitle} onChange={(e)=>setTpTitle(e.target.value)} placeholder="Contoh: Menerapkan struktur kontrol..." disabled={locked||tpSaving}/></div>
                </div>
                <button type="button" disabled={locked||tpSaving||!tpTitle.trim()||!Number(tpSequence)} onClick={async()=>{
                  setTpSaving(true);setError('');setNotice('');
                  try {
                    await api.saveTeacherTp({tpId:editingTpId||undefined,classId:activeAssignment.class.classId,subjectId:activeAssignment.subject.subjectId,sequence:Number(tpSequence),title:tpTitle.trim()},token);
                    setNotice(editingTpId?'Tujuan Pembelajaran berhasil diperbarui.':'Tujuan Pembelajaran berhasil ditambahkan.');
                    setEditingTpId('');setTpTitle('');if(!editingTpId)setTpSequence(String(tpList.length+2));
                    await loadTpData(activeAssignment,selectedStudentId);
                  } catch(e){setError(e.message||'TP belum dapat disimpan.');}
                  finally{setTpSaving(false);}
                }} className="button-primary mt-3 w-full">{tpSaving?'Menyimpan…':editingTpId?'Simpan perubahan TP':'Tambah TP'}</button>
              </div>
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Daftar TP penugasan ini</h3>
                {tpList.length ? tpList.map((tp)=>(
                  <div key={tp.tpId} className={`rounded-xl border p-3 transition ${selectedTpId===tp.tpId?'border-brand-300 bg-brand-50':'border-line bg-white'}`}>
                    <button type="button" className="w-full text-left" onClick={()=>setSelectedTpId(tp.tpId)}><p className="text-xs font-semibold text-brand-700">TP {tp.sequence}</p><p className="mt-1 text-sm font-medium text-ink">{tp.title}</p><p className="mt-1 text-[11px] text-muted">{tpAchievements.some(a=>a.tpId===tp.tpId)?'Capaian siswa terpilih sudah diisi':'Belum ada capaian untuk siswa terpilih'}</p></button>
                    <button type="button" disabled={locked} className="mt-2 text-[11px] font-semibold text-brand-700 hover:underline" onClick={()=>{setEditingTpId(tp.tpId);setTpSequence(String(tp.sequence));setTpTitle(tp.title);}}>Ubah TP</button>
                  </div>
                )) : <p className="rounded-xl bg-canvas p-4 text-xs leading-5 text-muted">Belum ada TP. Tambahkan rumusan TP di atas. Daftar ini hanya berlaku untuk penugasan guru dan mapel yang sedang dipilih.</p>}
              </div>
            </div>
            <div className="rounded-xl border border-line p-3.5">
              <h3 className="text-sm font-semibold text-ink">Capaian per siswa</h3>
              {!selectedRow ? <p className="mt-3 rounded-lg bg-canvas p-4 text-xs text-muted">Pilih siswa pada daftar di atas untuk mengisi capaian setiap TP.</p> : !selectedTp ? <p className="mt-3 rounded-lg bg-canvas p-4 text-xs text-muted">Tambahkan TP terlebih dahulu.</p> : (
                <>
                  <div className="mt-2 rounded-lg bg-canvas p-3"><p className="text-xs font-semibold text-ink">{selectedRow.student.fullName}</p><p className="mt-1 text-xs text-muted">TP {selectedTp.sequence} · {selectedTp.title}</p></div>
                  {selectedRow.grade?.status==='FINAL' ? <p className="mt-3 rounded-lg border border-amber-100 bg-amber-50 p-3 text-xs text-amber-800">Nilai mapel sudah final. Capaian TP hanya dapat dilihat dan tidak dapat diubah.</p> : (
                    <div className="mt-3 space-y-3">
                      <div><label className="form-label">Nilai ketercapaian TP (0–100)</label><input type="number" min="0" max="100" className="field-control tabular-nums" value={tpScore} onChange={(e)=>setTpScore(e.target.value)} placeholder="Contoh: 85" disabled={locked||tpSaving}/></div>
                      <div><label className="form-label">Menunjukkan penguasaan</label><textarea className="field-control min-h-20" value={tpMastery} onChange={(e)=>setTpMastery(e.target.value)} placeholder="Jelaskan kompetensi yang sudah dikuasai siswa berdasarkan TP ini." disabled={locked||tpSaving}/></div>
                      <div><label className="form-label">Perlu bimbingan/penguatan</label><textarea className="field-control min-h-20" value={tpGuidance} onChange={(e)=>setTpGuidance(e.target.value)} placeholder="Jelaskan aspek yang masih perlu dilatih atau dibimbing." disabled={locked||tpSaving}/></div>
                      <button type="button" disabled={locked||tpSaving||tpScore===''||!tpMastery.trim()||!tpGuidance.trim()} className="button-primary w-full" onClick={async()=>{
                        setTpSaving(true);setError('');setNotice('');
                        try {
                          await api.saveTeacherTpAssessment({tpId:selectedTp.tpId,studentId:selectedRow.student.studentId,score:Number(tpScore),mastery:tpMastery.trim(),guidance:tpGuidance.trim()},token);
                          setNotice('Capaian TP untuk siswa berhasil disimpan.');
                          await loadTpData(activeAssignment,selectedStudentId);
                        } catch(e){setError(e.message||'Capaian TP belum dapat disimpan.');}
                        finally{setTpSaving(false);}
                      }}>{tpSaving?'Menyimpan…':'Simpan capaian TP'}</button>
                    </div>
                  )}
                  {selectedTpAchievement && <div className="mt-4 rounded-lg border border-line p-3 text-xs leading-5"><p className="font-semibold text-ink">Capaian tersimpan · Nilai {selectedTpAchievement.score}</p><p className="mt-2"><strong>Penguasaan:</strong> {selectedTpAchievement.mastery}</p><p className="mt-2"><strong>Perlu bimbingan:</strong> {selectedTpAchievement.guidance}</p></div>}
                </>
              )}
            </div>
          </div>
          <p className="mt-4 text-[11px] leading-5 text-muted">Ringkasan rapor akan mengambil capaian TP yang sudah diisi untuk siswa tersebut. TP dan penilaiannya tersimpan terpisah dari guru lain, meskipun nama mapelnya sama.</p>
        </section>
      )}
      {activeTab === 'preview' && activeAssignment && <section className="space-y-4 rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-base font-semibold text-ink">Pratinjau rapor mata pelajaran</h2><p className="mt-1 text-xs leading-5 text-muted">Pratinjau ini menampilkan hasil belajar dari mapel yang Anda ampu. Nilai yang masuk rapor hanya nilai berstatus FINAL.</p></div><button type="button" onClick={() => window.print()} className="no-print button-primary gap-2"><FilePenLine size={15} />Cetak / Simpan PDF</button></div>
        <div className="no-print max-w-md"><label className="form-label" htmlFor="teacher-preview-student">Pilih siswa</label><select id="teacher-preview-student" className="field-control" value={selectedStudentId} onChange={(event) => setSelectedStudentId(event.target.value)}><option value="">Pilih siswa dari kelas</option>{rows.map(({student}) => <option key={student.studentId} value={student.studentId}>{student.fullName} · {student.nis || '—'}</option>)}</select></div>
        {selectedRow ? <div className="print-area overflow-hidden rounded-xl border border-slate-300 bg-white text-slate-900"><div className="border-b border-slate-300 px-5 py-5 text-center"><p className="text-xs font-semibold uppercase tracking-widest">SMK Tutwuri Handayani</p><h3 className="mt-2 text-lg font-bold">RINGKASAN HASIL BELAJAR</h3><p className="mt-1 text-xs">Tahun Ajaran {term?.academicYear || '—'} · Semester {term?.semester === 'GENAP' ? 'Genap' : 'Ganjil'}</p></div><div className="grid gap-2 border-b border-slate-200 px-5 py-4 text-sm sm:grid-cols-2"><p><span className="text-slate-500">Nama:</span> <strong>{selectedRow.student.fullName}</strong></p><p><span className="text-slate-500">NIS:</span> <strong>{selectedRow.student.nis || '—'}</strong></p><p><span className="text-slate-500">Kelas:</span> <strong>{activeAssignment.class?.className || '—'}</strong></p><p><span className="text-slate-500">Mata pelajaran:</span> <strong>{activeAssignment.subject?.subjectName || '—'}</strong></p></div><div className="p-5"><table className="w-full border-collapse text-sm"><thead><tr className="bg-slate-50"><th className="border border-slate-300 p-2 text-left">Mata Pelajaran</th><th className="w-24 border border-slate-300 p-2 text-center">Nilai Akhir</th><th className="border border-slate-300 p-2 text-left">Capaian Kompetensi</th></tr></thead><tbody><tr><td className="border border-slate-300 p-2">{activeAssignment.subject?.subjectName}</td><td className="border border-slate-300 p-2 text-center font-semibold tabular-nums">{selectedRow.grade?.status === 'FINAL' ? selectedRow.grade.finalScore : '—'}</td><td className="border border-slate-300 p-2 leading-6">{selectedRow.grade?.status === 'FINAL' ? (selectedRow.grade.achievementDescription || '—') : 'Nilai belum difinalisasi.'}</td></tr></tbody></table><p className="mt-3 text-[11px] text-slate-500">Status: {selectedRow.grade?.status === 'FINAL' ? 'Final — siap masuk rapor' : selectedRow.grade?.status === 'DRAFT' ? 'Draft — belum tampil pada rapor resmi' : 'Belum ada nilai'}</p></div></div> : <div className="rounded-xl bg-canvas px-4 py-10 text-center text-sm text-muted">Pilih siswa untuk melihat pratinjau hasil belajarnya.</div>}
      </section>}
      {assignments.length > 0 && <p className="text-[11px] leading-5 text-muted">Nilai akhir dihitung oleh server berdasarkan bobot mapel. Pemeriksaan akses kelas dan mapel tetap dilakukan oleh Apps Script pada setiap permintaan.</p>}
    </div>
  );
}
