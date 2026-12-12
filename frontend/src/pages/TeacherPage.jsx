import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle, BookOpen, Check, CheckCircle2, ChevronDown, FilePenLine, LockKeyhole, Save, ShieldCheck, Users } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import Pagination from '../components/Pagination.jsx';
import ReportPrint from '../components/ReportPrint.jsx';
import { useDeleteManager } from '../components/DeleteManager.jsx';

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

function calculatePreview(formativeText, summativeText, astsText, asasText) {
  try {
    const formative = average(parseScores(formativeText));
    const summative = average(parseScores(summativeText));
    const asts = astsText.trim() === '' ? null : Number(astsText);
    const asas = asasText.trim() === '' ? null : Number(asasText);
    if (formative === null || summative === null || asts === null || asas === null ||
        !Number.isFinite(asts) || !Number.isFinite(asas) || asts < 0 || asts > 100 || asas < 0 || asas > 100) return null;
    return Math.round(((formative + summative + asts + asas) / 4) * 100) / 100;
  } catch { return null; }
}

function formatNumericCell(value) {
  if (value === '' || value === null || value === undefined) return '';
  const number = Number(value);
  return Number.isFinite(number) ? number : '';
}

function averageNumericCells(values) {
  const numbers = values.map(formatNumericCell).filter((value) => value !== '');
  return numbers.length ? numbers.reduce((sum, value) => sum + value, 0) / numbers.length : null;
}

function getTpScoreForStudent(tpAchievements, tpId, studentId) {
  const saved = tpAchievements.find((item) =>
    String(item.tpId) === String(tpId) && String(item.studentId) === String(studentId)
  );
  if (!saved) return '';
  const scores = saved.assessmentScores?.length
    ? saved.assessmentScores
    : (saved.score !== undefined && saved.score !== '' ? [saved.score] : []);
  const numericScores = scores.map(formatNumericCell).filter((value) => value !== '');
  return numericScores.length ? numericScores.reduce((sum, value) => sum + value, 0) / numericScores.length : '';
}

function ScorePill({ score }) {
  if (score === null || score === undefined || score === '') return <span className="text-xs text-slate-400">Belum ada nilai</span>;
  return <span className="inline-flex rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-semibold tabular-nums text-brand-700">{Number(score).toLocaleString('id-ID')}</span>;
}

export default function TeacherPage() {
  const { token } = useAuth();
  const { requestDelete } = useDeleteManager();
  const [searchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'nilai';
  const [assignments, setAssignments] = useState([]);
  const [term, setTerm] = useState(null);
  const [locked, setLocked] = useState(false);
  const [activeKey, setActiveKey] = useState('');
  const [rows, setRows] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [studentPage, setStudentPage] = useState(1);
  const [studentPageSize, setStudentPageSize] = useState(10);
  const [studentSearch,setStudentSearch]=useState('');
  const [tpSearch,setTpSearch]=useState(''); const [tpPage,setTpPage]=useState(1); const [tpPageSize,setTpPageSize]=useState(10);
  const [formativeText, setFormativeText] = useState('');
  const [summativeText, setSummativeText] = useState('');
  const [asatText, setAsatText] = useState('');
  const [asasText, setAsasText] = useState('');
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
  const [tpGrid, setTpGrid] = useState({});
  const [tpImportBusy, setTpImportBusy] = useState(false);
  const [tpImportName, setTpImportName] = useState('');
  const [tpSaving, setTpSaving] = useState(false);
  const [editingTpId, setEditingTpId] = useState('');
  const [gradeImportBusy, setGradeImportBusy] = useState(false);
  const [gradeImportPreview, setGradeImportPreview] = useState([]);
  const [gradeImportName, setGradeImportName] = useState('');
  const [gradeImportSaving, setGradeImportSaving] = useState(false);
  const [gradeTableDrafts, setGradeTableDrafts] = useState({});
  const [formativeColumnCount, setFormativeColumnCount] = useState(1);
  const [summativeColumnCount, setSummativeColumnCount] = useState(2);
  const [gradeTableSaving, setGradeTableSaving] = useState(false);
  const [gradeTableSaveProgress, setGradeTableSaveProgress] = useState('');
  const [finalizeTarget, setFinalizeTarget] = useState(null);
  const [finalizingStudentId, setFinalizingStudentId] = useState('');
  const [loadingTpData, setLoadingTpData] = useState(false);
  const [previewReports, setPreviewReports] = useState([]);
  const [previewLoading, setPreviewLoading] = useState(false);


  const [loadingAssignments, setLoadingAssignments] = useState(true);
  const [loadingGrades, setLoadingGrades] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const saveLock = useRef(false);
  const finalizeLock = useRef(false);
  const gradesRequestRef = useRef(0);
  const tpRequestRef = useRef(0);

  const activeAssignment = useMemo(() => assignments.find((item) => item.assignmentId === activeKey) || null, [assignments, activeKey]);
  const selectedRow = useMemo(() => rows.find((item) => String(item.student.studentId) === String(selectedStudentId)) || null, [rows, selectedStudentId]);
  const filteredStudentRows=useMemo(()=>{const q=studentSearch.trim().toLowerCase();return rows.filter(row=>[row.student.fullName,row.student.nis,row.grade?.formativeAverage,row.grade?.summativeAverage,row.grade?.status||'Belum diisi'].some(value=>String(value??'').toLowerCase().includes(q)));},[rows,studentSearch]);
  const visibleRows=useMemo(()=>filteredStudentRows.slice((studentPage-1)*studentPageSize,studentPage*studentPageSize),[filteredStudentRows,studentPage,studentPageSize]);
  useEffect(() => {
    const maxPage = Math.max(1, Math.ceil(filteredStudentRows.length / studentPageSize));
    if (studentPage > maxPage) setStudentPage(maxPage);
  }, [filteredStudentRows.length, studentPage, studentPageSize]);
  const previewScore = calculatePreview(formativeText, summativeText, asatText, asasText);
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
    const requestId = ++gradesRequestRef.current;
    if (!assignment?.class?.classId || !assignment?.subject?.subjectId) {
      setRows([]);
      setSelectedStudentId('');
      setLoadingGrades(false);
      return;
    }
    setLoadingGrades(true);
    setError('');
    try {
      const result = await api.teacherGradeList(assignment.class.classId, assignment.subject.subjectId, token);
      if (requestId !== gradesRequestRef.current) return;
      setRows(result.students || []);
      setStudentPage(1);
      setLocked(Boolean(result.locked));
      setTerm(result.term || null);
      setSelectedStudentId((current) => current && (result.students || []).some((item) => String(item.student.studentId) === String(current)) ? current : '');
    } catch (loadError) {
      if (requestId !== gradesRequestRef.current) return;
      setRows([]);
      setSelectedStudentId('');
      setError(loadError.message || 'Daftar nilai belum dapat dimuat.');
    } finally {
      if (requestId === gradesRequestRef.current) setLoadingGrades(false);
    }
  }, [token]);

  useEffect(() => { loadAssignments(); }, [loadAssignments]);

  const loadTpData = useCallback(async (assignment, studentId) => {
    const requestId = ++tpRequestRef.current;
    if (!assignment?.class?.classId || !assignment?.subject?.subjectId) {
      setTpList([]); setTpAchievements([]); setLoadingTpData(false); return;
    }
    setLoadingTpData(true);
    setTpList([]);
    setTpAchievements([]);
    try {
      const result = await api.teacherTpList(assignment.class.classId, assignment.subject.subjectId, '', token);
      if (requestId !== tpRequestRef.current) return;
      setTpList(result.tps || []);
      setTpAchievements(result.achievements || []);
      setSelectedTpId((current) => current && (result.tps || []).some((tp) => String(tp.tpId) === String(current)) ? current : (result.tps?.[0]?.tpId || ''));
    } catch (loadError) {
      if (requestId !== tpRequestRef.current) return;
      setError(loadError.message || 'Daftar Tujuan Pembelajaran belum dapat dimuat.');
    } finally {
      if (requestId === tpRequestRef.current) setLoadingTpData(false);
    }
  }, [token]);

  useEffect(() => {
    if (['nilai', 'capaian'].includes(activeTab) && activeAssignment) loadTpData(activeAssignment, '');
  }, [activeTab, activeAssignment, loadTpData]);

  useEffect(() => {
    const handleCommittedDelete = (event) => {
      if (event.detail?.eventKey === 'teacher-tp' && activeAssignment) loadTpData(activeAssignment, '');
    };
    window.addEventListener('erapor:delete-committed', handleCommittedDelete);
    return () => window.removeEventListener('erapor:delete-committed', handleCommittedDelete);
  }, [activeAssignment, loadTpData]);

  const selectedTp = tpList.find((tp) => String(tp.tpId) === String(selectedTpId)) || null;
  const selectedTpAchievement = tpAchievements.find((item) => item.tpId === selectedTpId) || null;
  const filteredTpRows = useMemo(() => {
    const q = tpSearch.trim().toLowerCase();
    return rows.map(({student,grade}) => {
      const saved = tpAchievements.find((item) => String(item.tpId) === String(selectedTpId) && String(item.studentId) === String(student.studentId));
      const legacyScores = saved?.assessmentScores?.length ? saved.assessmentScores : (saved?.score !== undefined && saved?.score !== '' ? [saved.score] : []);
      const draft = tpGrid[selectedTpId + ':' + student.studentId] || {scoreText:legacyScores.join(', ')};
      const values = [student.fullName,student.nis,draft.scoreText,grade?.status || 'Belum diisi'];
      return {student,grade,saved,draft,values};
    }).filter(row => !q || row.values.some(value => String(value ?? '').toLowerCase().includes(q)));
  }, [rows, tpAchievements, tpGrid, selectedTpId, tpSearch]);
  const visibleTpRows = useMemo(() => filteredTpRows.slice((tpPage - 1) * tpPageSize, tpPage * tpPageSize), [filteredTpRows, tpPage, tpPageSize]);
  useEffect(() => { setTpPage(1); }, [selectedTpId, activeKey]);
  useEffect(() => { const maxPage = Math.max(1, Math.ceil(filteredTpRows.length / tpPageSize)); if (tpPage > maxPage) setTpPage(maxPage); }, [filteredTpRows.length, tpPage, tpPageSize]);

  useEffect(() => {
    setTpMastery(selectedTpAchievement?.mastery || '');
    setTpGuidance(selectedTpAchievement?.guidance || '');
    setTpScore(selectedTpAchievement?.score === undefined ? '' : String(selectedTpAchievement.score));
  }, [selectedTpId, selectedTpAchievement]);

  useEffect(() => {
    setSelectedStudentId('');
    setRows([]);
    setGradeTableDrafts({});
    setFormativeColumnCount(1);
    setSummativeColumnCount(2);
    setStudentPage(1);
    if (activeAssignment) loadGrades(activeAssignment);
  }, [activeAssignment, loadGrades]);

  useEffect(() => {
    if (!selectedRow) {
      setFormativeText('');
      setSummativeText('');
      setAsatText('');
      setAsasText('');
      setDescriptionSource('AUTO');
      setDescription('');
      return;
    }
    const grade = selectedRow.grade;
    const tpFormativeScores = tpList.map((tp) => tpAchievements.find((item) => String(item.tpId) === String(tp.tpId) && String(item.studentId) === String(selectedRow.student.studentId))?.score).filter((score) => score !== undefined && score !== null && score !== '').map(Number);
    setFormativeText(tpList.length ? tpFormativeScores.join(', ') : (grade?.formativeScores || []).join(', '));
    setSummativeText((grade?.summativeScores || []).join(', '));
    setAsatText(grade?.asatScore === undefined || grade?.asatScore === null ? '' : String(grade.asatScore));
    setAsasText(grade?.asasScore === undefined || grade?.asasScore === null ? '' : String(grade.asasScore));
    setDescriptionSource(grade?.descriptionSource || 'AUTO');
    setDescription(grade?.achievementDescription || '');
  }, [selectedRow, tpList, tpAchievements]);

  useEffect(() => {
    if (!rows.length || loadingTpData) return;
    setGradeTableDrafts((current) => {
      const next = { ...current };
      rows.forEach(({ student, grade }) => {
        const studentId = String(student.studentId);
        if (current[studentId]?.dirty) return;
        const formativeScores = tpList.length
          ? tpList.map((tp) => getTpScoreForStudent(tpAchievements, tp.tpId, studentId))
          : (grade?.formativeScores || []).map((value) => String(value));
        next[studentId] = {
          formativeScores: formativeScores.map((value) => value === '' ? '' : String(value)),
          summativeScores: (grade?.summativeScores || []).map((value) => String(value)),
          asatScore: grade?.asatScore === undefined || grade?.asatScore === null ? '' : String(grade.asatScore),
          asasScore: grade?.asasScore === undefined || grade?.asasScore === null ? '' : String(grade.asasScore),
          descriptionSource: grade?.descriptionSource || 'AUTO',
          achievementDescription: grade?.achievementDescription || '',
          dirty: false
        };
      });
      return next;
    });
    if (tpList.length) {
      setFormativeColumnCount(tpList.length);
    } else {
      setFormativeColumnCount((current) => Math.max(current, 1, ...rows.map(({ grade }) => grade?.formativeScores?.length || 0)));
    }
    setSummativeColumnCount((current) => Math.max(current, 2, ...rows.map(({ grade }) => grade?.summativeScores?.length || 0)));
  }, [rows, tpList, tpAchievements, loadingTpData]);

  const gradeTableRows = useMemo(() => rows.map(({ student, grade }) => {
    const studentId = String(student.studentId);
    const draft = gradeTableDrafts[studentId] || {
      formativeScores: tpList.length ? tpList.map((tp) => getTpScoreForStudent(tpAchievements, tp.tpId, studentId)).map((value) => value === '' ? '' : String(value)) : (grade?.formativeScores || []).map(String),
      summativeScores: (grade?.summativeScores || []).map(String),
      asatScore: grade?.asatScore === undefined || grade?.asatScore === null ? '' : String(grade.asatScore),
      asasScore: grade?.asasScore === undefined || grade?.asasScore === null ? '' : String(grade.asasScore),
      descriptionSource: grade?.descriptionSource || 'AUTO',
      achievementDescription: grade?.achievementDescription || '',
      dirty: false
    };
    const formativeScores = tpList.length
      ? tpList.map((tp) => getTpScoreForStudent(tpAchievements, tp.tpId, studentId))
      : draft.formativeScores.slice(0, formativeColumnCount);
    const summativeScores = draft.summativeScores.slice(0, summativeColumnCount);
    const formativeAverage = averageNumericCells(formativeScores);
    const summativeAverage = averageNumericCells(summativeScores);
    const asatScore = formatNumericCell(draft.asatScore);
    const asasScore = formatNumericCell(draft.asasScore);
    const allTpComplete = !tpList.length || tpList.every((tp) => getTpScoreForStudent(tpAchievements, tp.tpId, studentId) !== '');
    const finalScore = [formativeAverage, summativeAverage, asatScore, asasScore].some((value) => value === null || value === '') || !allTpComplete
      ? null : Math.round(((formativeAverage + summativeAverage + asatScore + asasScore) / 4) * 100) / 100;
    return { student, grade, draft, formativeScores, summativeScores, formativeAverage, summativeAverage, asatScore, asasScore, finalScore, allTpComplete };
  }), [rows, gradeTableDrafts, tpList, tpAchievements, formativeColumnCount, summativeColumnCount]);

  const gradeTableDirtyCount = useMemo(
    () => gradeTableRows.filter((row) => row.draft.dirty && row.grade?.status !== 'FINAL').length,
    [gradeTableRows]
  );

  function updateGradeTableCell(studentId, field, index, value) {
    setGradeTableDrafts((current) => {
      const existing = current[String(studentId)] || gradeTableRows.find((row) => String(row.student.studentId) === String(studentId))?.draft || {};
      const nextValues = [...(existing[field] || [])];
      nextValues[index] = value;
      return {
        ...current,
        [String(studentId)]: { ...existing, [field]: nextValues, dirty: true }
      };
    });
  }

  function updateGradeTableComponent(studentId, field, value) {
    setGradeTableDrafts((current) => ({
      ...current,
      [String(studentId)]: { ...(current[String(studentId)] || gradeTableRows.find((row) => String(row.student.studentId) === String(studentId))?.draft || {}), [field]: value, dirty: true }
    }));
  }

  function requestRemoveGradeColumn(kind) {
    const isFormative = kind === 'formatif';
    if (isFormative && tpList.length) return;
    const count = isFormative ? formativeColumnCount : summativeColumnCount;
    if (count <= 1) return;
    const snapshot = gradeTableDrafts;
    const label = (isFormative ? 'F' : 'U') + count;
    requestDelete({
      title: 'Hapus kolom nilai?',
      itemLabel: 'Kolom ' + label,
      scope: 'INPUT NILAI',
      description: 'Kolom ' + label + ' akan dihapus dari tabel sementara beserta isi pada kolom tersebut. Setelah masa Undo, perubahan ini tetap menjadi draf sampai Anda menekan Simpan semua draft.',
      onOptimistic: () => {
        if (isFormative) setFormativeColumnCount((value) => Math.max(1, value - 1));
        else setSummativeColumnCount((value) => Math.max(1, value - 1));
        setGradeTableDrafts((current) => Object.fromEntries(Object.entries(current).map(([id, draft]) => {
          const key = isFormative ? 'formativeScores' : 'summativeScores';
          const values = draft[key] || [];
          const removedValue = values[count - 1] ?? '';
          return [id, {
            ...draft,
            [key]: values.slice(0, count - 1),
            dirty: Boolean(draft.dirty || String(removedValue).trim() !== '')
          }];
        })));
      },
      onUndo: () => {
        if (isFormative) setFormativeColumnCount(count);
        else setSummativeColumnCount(count);
        setGradeTableDrafts(snapshot);
      },
      onCommit: async () => {}
    });
  }

  async function saveGradeTableDrafts() {
    if (gradeTableSaving || locked || !activeAssignment) return;
    const pending = gradeTableRows.filter((row) => row.draft.dirty && row.grade?.status !== 'FINAL');
    if (!pending.length) return;
    setGradeTableSaving(true);
    setGradeTableSaveProgress('Menyiapkan penyimpanan…');
    setError('');
    setNotice('');
    let saved = 0;
    let failed = null;
    try {
      const prepared = pending.map((row) => {
        const parseColumnValues = (values, label) => values.map((value) => String(value ?? '').trim()).filter(Boolean).map((value) => {
          const number = Number(value.replace(',', '.'));
          if (!Number.isFinite(number) || number < 0 || number > 100) throw new Error(row.student.fullName + ': ' + label + ' harus berada pada rentang 0–100.');
          return number;
        });
        const asatRaw = String(row.draft.asatScore ?? '').trim();
        const asasRaw = String(row.draft.asasScore ?? '').trim();
        const asatScore = asatRaw === '' ? '' : Number(asatRaw.replace(',', '.'));
        const asasScore = asasRaw === '' ? '' : Number(asasRaw.replace(',', '.'));
        if ((asatScore !== '' && (!Number.isFinite(asatScore) || asatScore < 0 || asatScore > 100)) ||
            (asasScore !== '' && (!Number.isFinite(asasScore) || asasScore < 0 || asasScore > 100))) {
          throw new Error(row.student.fullName + ': nilai ASTS dan ASAS harus berada pada rentang 0–100.');
        }
        return {
          row,
          payload: {
            classId: activeAssignment.class.classId,
            subjectId: activeAssignment.subject.subjectId,
            studentId: row.student.studentId,
            formativeScores: tpList.length ? [] : parseColumnValues(row.draft.formativeScores.slice(0, formativeColumnCount), 'Formatif'),
            summativeScores: parseColumnValues(row.draft.summativeScores.slice(0, summativeColumnCount), 'Sumatif'),
            asatScore,
            asasScore,
            descriptionSource: row.draft.descriptionSource || 'AUTO',
            achievementDescription: row.draft.achievementDescription
          }
        };
      });

      for (let index = 0; index < prepared.length; index += 1) {
        const item = prepared[index];
        setGradeTableSaveProgress('Menyimpan ' + (index + 1) + ' dari ' + prepared.length + ' siswa…');
        try {
          await api.saveTeacherGrade(item.payload, token);
          saved += 1;
          setGradeTableDrafts((current) => ({
            ...current,
            [String(item.row.student.studentId)]: { ...(current[String(item.row.student.studentId)] || {}), dirty: false }
          }));
        } catch (saveError) {
          failed = { row: item.row, error: saveError };
          break;
        }
      }

      await loadGrades(activeAssignment);
      if (failed) {
        setNotice(saved + ' dari ' + prepared.length + ' draft berhasil disimpan.');
        setError('Belum berhasil menyimpan ' + failed.row.student.fullName + ': ' + (failed.error.message || 'terjadi kesalahan') + '. Isian baris tersebut dan baris berikutnya tetap tersedia untuk diperbaiki.');
      } else {
        setNotice(saved + ' draft nilai berhasil disimpan. Periksa kelengkapan setiap baris sebelum finalisasi.');
      }
    } catch (saveError) {
      setError(saveError.message || 'Nilai belum dapat disimpan. Periksa kembali data sebelum mencoba lagi.');
    } finally {
      setGradeTableSaving(false);
      setGradeTableSaveProgress('');
    }
  }
  async function finalizeGradeRow() {
    if (!finalizeTarget || finalizingStudentId) return;
    const target = finalizeTarget;
    setFinalizingStudentId(String(target.studentId));
    setError('');
    setNotice('');
    try {
      await api.finalizeTeacherGrade(target.gradeId, token);
      setNotice('Nilai ' + target.studentName + ' berhasil difinalisasi.');
      setFinalizeTarget(null);
      await loadGrades(activeAssignment);
    } catch (finalizeError) {
      setError(finalizeError.message || 'Nilai belum dapat difinalisasi. Periksa nilai dan capaian TP siswa.');
    } finally {
      setFinalizingStudentId('');
    }
  }

  function downloadGradeTemplate() {
    const XLSX = window.XLSX;
    if (!XLSX) { setError('Fitur Excel belum termuat. Muat ulang halaman.'); return; }
    const formativeHeaders = tpList.length ? [] : Array.from({ length: 10 }, (_, index) => 'F' + (index + 1));
    const summativeHeaders = Array.from({ length: 10 }, (_, index) => 'U' + (index + 1));
    const headers = ['nis', 'nama_siswa', ...formativeHeaders, ...summativeHeaders, 'asts', 'asas'];
    const data = [
      headers,
      ...rows.filter(({ grade }) => grade?.status !== 'FINAL').map(({ student, grade }) => {
        const draft = gradeTableDrafts[String(student.studentId)] || {};
        const formative = tpList.length ? [] : (draft.formativeScores || grade?.formativeScores || []);
        const summative = draft.summativeScores || grade?.summativeScores || [];
        return [
          student.nis || '', student.fullName,
          ...formativeHeaders.map((_, index) => formative[index] ?? ''),
          ...summativeHeaders.map((_, index) => summative[index] ?? ''),
          draft.asatScore ?? grade?.asatScore ?? '',
          draft.asasScore ?? grade?.asasScore ?? ''
        ];
      })
    ];
    const ws = XLSX.utils.aoa_to_sheet(data);
    ws['!cols'] = headers.map((header) => ({ wch: header === 'nama_siswa' ? 30 : header === 'nis' ? 16 : 11 }));
    ws['!freeze'] = { xSplit: 2, ySplit: 1 };
    const guide = XLSX.utils.aoa_to_sheet([
      ['PANDUAN IMPOR NILAI'],
      ['Kolom', 'Petunjuk'],
      ['nis', 'Identitas siswa. Jangan diubah. Harus sesuai NIS pada aplikasi.'],
      ['nama_siswa', 'Nama siswa sebagai referensi. Jangan diubah.'],
      [tpList.length ? 'Formatif' : 'F1–F10', tpList.length
        ? 'Nilai formatif diambil otomatis dari asesmen pada setiap TP. Input atau koreksi nilai formatif melalui menu Capaian Kompetensi, bukan pada file ini.'
        : 'Masukkan nilai Formatif 1 sampai 10. Kolom yang tidak digunakan boleh dikosongkan. Setiap nilai harus 0–100.'],
      ['U1–U10', 'Masukkan nilai Sumatif/ulangan harian. Kolom yang tidak digunakan boleh dikosongkan. Nilai kosong tidak dihitung sebagai nol.'],
      ['asts', 'Nilai ASTS 0–100. Satu nilai untuk setiap siswa.'],
      ['asas', 'Nilai ASAS 0–100. Satu nilai untuk setiap siswa.'],
      ['Catatan', 'File ini khusus untuk kelas dan mata pelajaran yang sedang dipilih. Hapus baris siswa yang tidak ingin diubah. Nilai FINAL tidak dapat ditimpa. Impor disimpan sebagai DRAFT dan harus diperiksa sebelum finalisasi.']
    ]);
    guide['!cols'] = [{ wch: 24 }, { wch: 115 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Input Nilai');
    XLSX.utils.book_append_sheet(wb, guide, 'Panduan');
    XLSX.writeFile(wb, 'Template_Impor_Nilai.xlsx');
  }

  async function readGradeImport(file) {
    setGradeImportBusy(true);setGradeImportPreview([]);setGradeImportName(file.name);setError('');setNotice('');
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error('Ukuran file maksimal 5 MB.');
      const XLSX=window.XLSX;if(!XLSX)throw new Error('Pembaca Excel belum termuat. Muat ulang halaman.');
      const wb=XLSX.read(await file.arrayBuffer(),{type:'array',cellFormula:false,cellHTML:false});
      const ws=wb.Sheets['Input Nilai'] || wb.Sheets[wb.SheetNames[0]];
      if(!ws)throw new Error('Sheet Input Nilai tidak ditemukan.');
      const parsed=XLSX.utils.sheet_to_json(ws,{defval:'',raw:false,blankrows:false});
      if(!parsed.length)throw new Error('File tidak berisi baris nilai.');
      if(parsed.length>100)throw new Error('Maksimal 100 siswa per impor.');
      const headerNames = Object.keys(parsed[0]).map((value) => String(value).trim());
      const headerMap = Object.fromEntries(headerNames.map((value) => [value.toLowerCase(), value]));
      const headers = Object.keys(headerMap);
      const formativeColumns = headers.filter((value) => /^f\\d+$/.test(value)).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
      const summativeColumns = headers.filter((value) => /^u\\d+$/.test(value)).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
      const astsColumn = headers.includes('asts') ? 'asts' : (headers.includes('asat') ? 'asat' : '');
      const hasFormative = tpList.length > 0 || formativeColumns.length > 0 || headers.includes('formatif');
      const hasSummative = summativeColumns.length > 0 || headers.includes('sumatif');
      if (!headers.includes('nis') || !headers.includes('asas') || !astsColumn || !hasFormative || !hasSummative) {
        throw new Error('Header kolom tidak sesuai. Gunakan template resmi dari tombol Impor / Unduh Excel.');
      }
      const seen = new Set();
      const mapped = parsed.map((item, index) => {
        const nis = String(item[headerMap.nis] || '').trim();
        const found = rows.find((row) => String(row.student.nis || '').trim() === nis);
        if (!nis || !found) throw new Error(`Baris ${index + 2}: NIS "${nis}" tidak ditemukan pada penugasan ini.`);
        if (seen.has(nis)) throw new Error(`Baris ${index + 2}: NIS ${nis} duplikat.`);
        seen.add(nis);
        if (found.grade?.status === 'FINAL') throw new Error(`Baris ${index + 2}: nilai ${found.student.fullName} sudah FINAL dan tidak dapat diubah.`);
        const parseValues = (values, label) => values.map((raw) => String(raw ?? '').trim()).filter(Boolean).map((raw) => {
          const number = Number(raw.replace(',', '.'));
          if (!Number.isFinite(number) || number < 0 || number > 100) throw new Error(`Baris ${index + 2}: nilai ${label} harus 0–100.`);
          return number;
        });
        const parseLegacy = (raw, label) => {
          if (String(raw ?? '').trim() === '') return [];
          return String(raw).split(/[;,]+/).map((value) => value.trim()).filter(Boolean).map((rawValue) => {
            const number = Number(rawValue.replace(',', '.'));
            if (!Number.isFinite(number) || number < 0 || number > 100) throw new Error(`Baris ${index + 2}: nilai ${label} harus 0–100.`);
            return number;
          });
        };
        const formativeScores = tpList.length ? [] : (formativeColumns.length
          ? parseValues(formativeColumns.map((key) => item[headerMap[key]]), 'formatif')
          : parseLegacy(item[headerMap.formatif], 'formatif'));
        const summativeScores = summativeColumns.length
          ? parseValues(summativeColumns.map((key) => item[headerMap[key]]), 'sumatif')
          : parseLegacy(item[headerMap.sumatif], 'sumatif');
        const asatRaw = String(item[headerMap[astsColumn]] ?? '').trim();
        const asasRaw = String(item[headerMap.asas] ?? '').trim();
        const asat = asatRaw === '' ? '' : Number(asatRaw.replace(',', '.'));
        const asas = asasRaw === '' ? '' : Number(asasRaw.replace(',', '.'));
        if ((asat !== '' && (!Number.isFinite(asat) || asat < 0 || asat > 100)) ||
            (asas !== '' && (!Number.isFinite(asas) || asas < 0 || asas > 100))) {
          throw new Error(`Baris ${index + 2}: ASTS/ASAS harus 0–100 atau dikosongkan.`);
        }
        if ((!formativeScores.length && !tpList.length) || !summativeScores.length || asat === '' || asas === '') {
          throw new Error(`Baris ${index + 2}: lengkapi nilai formatif (atau capaian TP), sumatif, ASTS, dan ASAS.`);
        }
        return { studentId: found.student.studentId, studentName: found.student.fullName, nis, formativeScores, summativeScores, asatScore: asat, asasScore: asas };
      });
      setGradeImportPreview(mapped);
      setNotice(`${mapped.length} baris valid. Periksa pratinjau sebelum menyimpan.`);
    } catch(e) {setError(e.message||'File Excel tidak dapat dibaca.');}
    finally {setGradeImportBusy(false);}
  }

  async function saveGradeImport() {
    if(gradeImportSaving||!activeAssignment||!gradeImportPreview.length)return;
    setGradeImportSaving(true);setError('');setNotice('');
    let saved=0;
    try {
      const items=gradeImportPreview.map(item=>({studentId:item.studentId,formativeScores:item.formativeScores,summativeScores:item.summativeScores,asatScore:item.asatScore,asasScore:item.asasScore}));
      const result=await api.saveTeacherGradesBulk(activeAssignment.class.classId,activeAssignment.subject.subjectId,items,token);
      saved=Number(result.saved)||0;
      await loadGrades(activeAssignment);
      if(result.partial || result.failed){
        setGradeImportPreview(gradeImportPreview.slice(saved));
        setNotice(`${saved} draft nilai berhasil disimpan. Data mulai baris ${result.failed?.row||saved+1} belum tersimpan.`);
        setError(`Impor dihentikan pada siswa ${result.failed?.studentId||'yang bermasalah'}: ${result.failed?.message||'validasi gagal'}. Baris yang belum tersimpan tetap berada di pratinjau.`);
      } else {
        setGradeImportPreview([]);setGradeImportName('');
        setNotice(`${saved} draft nilai berhasil disimpan. Silakan periksa tabel dan finalisasi pada baris siswa yang sudah lengkap.`);
      }
    } catch(e) {
      await loadGrades(activeAssignment);
      setError(`Tidak dapat memastikan hasil impor: ${e.message||'terjadi kesalahan'}. Muat ulang daftar nilai sebelum mencoba kembali agar tidak membuat data ganda.`);
    } finally {setGradeImportSaving(false);}
  }

  async function saveDraft(andFinalize = false) {
    if (saveLock.current || !activeAssignment || !selectedRow) return;
    saveLock.current = true;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const formativeScores = parseScores(formativeText);
      const summativeScores = parseScores(summativeText);
      const asatScore = asatText.trim() === '' ? '' : Number(asatText);
      const asasScore = asasText.trim() === '' ? '' : Number(asasText);
      if ((asatScore !== '' && (!Number.isFinite(asatScore) || asatScore < 0 || asatScore > 100)) || (asasScore !== '' && (!Number.isFinite(asasScore) || asasScore < 0 || asasScore > 100))) throw new Error('Nilai ASTS dan ASAS harus berupa angka 0 sampai 100.');
      const result = await api.saveTeacherGrade({
        classId: activeAssignment.class.classId,
        subjectId: activeAssignment.subject.subjectId,
        studentId: selectedRow.student.studentId,
        formativeScores,
        summativeScores,
        asatScore,
        asasScore,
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

  const loadFullStudentReport = useCallback(async (studentId) => {
    if (!activeAssignment?.class?.classId || !activeAssignment?.subject?.subjectId || !studentId || !term) {
      setPreviewReports([]);
      return;
    }
    setPreviewLoading(true);
    setError('');
    try {
      const report = await api.teacherReportPreview({
        studentId,
        assignmentClassId: activeAssignment.class.classId,
        subjectId: activeAssignment.subject.subjectId,
        ...term
      }, token);
      setPreviewReports([report]);
    } catch (loadError) {
      setPreviewReports([]);
      setError(loadError.message || 'Pratinjau rapor lengkap belum dapat dimuat.');
    } finally {
      setPreviewLoading(false);
    }
  }, [activeAssignment, term, token]);

  useEffect(() => {
    if (activeTab === 'preview' && selectedStudentId) loadFullStudentReport(selectedStudentId);
    else setPreviewReports([]);
  }, [activeTab, selectedStudentId, activeKey, loadFullStudentReport]);

  async function prepareAllTeacherReports() {
    if (!activeAssignment?.class?.classId || !activeAssignment?.subject?.subjectId || !rows.length || !term || previewLoading) return;
    setPreviewLoading(true);
    setError('');
    setNotice('');
    try {
      const reports = [];
      for (let index = 0; index < rows.length; index += 4) {
        const batch = rows.slice(index, index + 4);
        const results = await Promise.all(batch.map(({ student }) => api.teacherReportPreview({
          studentId: student.studentId,
          assignmentClassId: activeAssignment.class.classId,
          subjectId: activeAssignment.subject.subjectId,
          ...term
        }, token)));
        reports.push(...results);
      }
      setPreviewReports(reports);
      setNotice(`Pratinjau rapor lengkap berhasil disiapkan untuk ${reports.length} siswa. Hanya nilai berstatus FINAL yang ditampilkan.`);
    } catch (loadError) {
      setPreviewReports([]);
      setError(loadError.message || 'Rapor seluruh siswa belum dapat disiapkan.');
    } finally {
      setPreviewLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-700">Ruang Guru</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Ruang Guru</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Kelola nilai dan capaian belajar siswa untuk setiap mata pelajaran dan kelas yang ditugaskan kepada Anda.</p>
        </div>
        {term && <div className="rounded-xl border border-line bg-white px-3.5 py-2.5 text-xs text-muted"><span className="font-semibold text-ink">{term.academicYear}</span><span className="mx-2 text-slate-300">·</span>{term.semester}</div>}
      </div>

      {['penugasan', 'nilai', 'capaian'].includes(activeTab) && <section aria-label="Tahapan kerja guru" className="rounded-2xl border border-brand-100 bg-brand-50/60 p-4 sm:p-5">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-sm font-semibold text-ink">Alur kerja guru</h2>
          <p className="text-xs text-muted">Ikuti tahapan ini agar data siap masuk ke rapor.</p>
        </div>
        <ol className="mt-3 grid gap-3 sm:grid-cols-3">
          <li className="flex items-start gap-3 rounded-xl bg-white p-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-700">1</span>
            <span><strong className="block text-sm text-ink">Pilih penugasan</strong><span className="mt-1 block text-xs leading-5 text-muted">Tentukan mata pelajaran dan kelas yang akan dikelola.</span></span>
          </li>
          <li className="flex items-start gap-3 rounded-xl bg-white p-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-700">2</span>
            <span><strong className="block text-sm text-ink">Isi nilai & capaian</strong><span className="mt-1 block text-xs leading-5 text-muted">Isi nilai pada tabel atau melalui Excel; asesmen formatif berbasis TP dikelola di Capaian Kompetensi.</span></span>
          </li>
          <li className="flex items-start gap-3 rounded-xl bg-white p-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-700">3</span>
            <span><strong className="block text-sm text-ink">Periksa & finalisasi</strong><span className="mt-1 block text-xs leading-5 text-muted">Periksa hasil. Finalisasi jika semua data sudah benar.</span></span>
          </li>
        </ol>
      </section>}

      {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700"><AlertCircle size={17} className="mt-0.5 shrink-0" />{error}</div>}
      {notice && <div role="status" className="save-confirmation flex items-center gap-2 rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 size={17} />{notice}</div>}

      {locked && <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900"><LockKeyhole size={19} className="mt-0.5 shrink-0" /><div><p className="text-sm font-semibold">Input nilai dikunci administrator</p><p className="mt-1 text-xs leading-5">Anda masih dapat melihat nilai, tetapi tidak dapat menyimpan atau mengubah draft pada semester ini.</p></div></div>}

      {['penugasan', 'nilai', 'capaian'].includes(activeTab) && <section className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
        {loadingAssignments ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" role="status" aria-label="Memuat penugasan">
            {[0, 1, 2].map((item) => <div key={item} className="rounded-lg border border-line p-4"><div className="skeleton-shimmer h-4 w-2/3 rounded" /><div className="skeleton-shimmer mt-3 h-3 w-1/2 rounded" /><div className="skeleton-shimmer mt-4 h-3 w-4/5 rounded" /></div>)}
          </div>
        ) : assignments.length === 0 ? (
          <div className="rounded-xl bg-canvas px-4 py-8 text-center"><Users size={24} className="mx-auto text-slate-400" /><p className="mt-2 text-sm font-semibold text-ink">Belum ada penugasan aktif</p><p className="mt-1 text-xs text-muted">Hubungi administrator untuk menetapkan mapel, kelas, tahun ajaran, dan semester.</p></div>
        ) : (
          <>
          <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div><h2 className="text-base font-semibold text-ink">Penugasan Anda</h2><p className="mt-1 text-sm text-muted">Pilih satu mata pelajaran dan kelas untuk mulai mengelola data.</p></div>
            <p className="text-xs font-medium text-muted">{assignments.length} penugasan tersedia</p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {assignments.map((assignment) => {
              const selected = assignment.assignmentId === activeKey;
              return (
                <button
                  key={assignment.assignmentId}
                  type="button"
                  onClick={() => setActiveKey(assignment.assignmentId)}
                  aria-pressed={selected}
                  className={`flex min-h-[64px] items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 ${selected ? 'border-brand-300 bg-brand-50' : 'border-line bg-white hover:border-slate-300 hover:bg-slate-50'}`}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-ink">{assignment.subject?.subjectName || 'Mapel'}</span>
                    <span className="mt-0.5 block text-xs text-muted">{assignment.class?.className || 'Kelas belum tersedia'}</span>
                  </span>
                  {selected ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand-100 px-2 py-1 text-[11px] font-semibold text-brand-700"><Check size={12} /> Dipilih</span>
                  ) : (
                    <span className="shrink-0 text-xs text-muted">Pilih</span>
                  )}
                </button>
              );
            })}
          </div>
          </>
        )}
      </section>}

      {activeTab === 'nilai' && activeAssignment && (
        <section className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2"><BookOpen size={18} className="text-brand-700"/><h2 className="text-base font-semibold text-ink">Input Penilaian</h2></div>
              <p className="mt-1 text-xs leading-5 text-muted">Isi nilai seluruh siswa langsung pada tabel. Perubahan dapat disimpan sebagai draft bersama-sama.</p>
              <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
                <span className="rounded-lg bg-canvas px-2.5 py-1.5 font-semibold text-ink">{activeAssignment.class?.className}</span>
                <span className="rounded-lg bg-canvas px-2.5 py-1.5 text-muted">{activeAssignment.subject?.subjectName}</span>
                <span className="rounded-lg bg-canvas px-2.5 py-1.5 text-muted">{term?.academicYear || '—'} · {term?.semester || '—'}</span>
                <span className="rounded-lg bg-canvas px-2.5 py-1.5 text-muted">{rows.length} siswa</span>
              </div>
            </div>
            <details className="excel-action-menu relative shrink-0">
              <summary className="button-primary inline-flex cursor-pointer list-none items-center gap-2">⇅ Excel: Unduh / Unggah <ChevronDown size={15}/></summary>
              <div className="excel-action-popover">
                <button type="button" disabled={locked||loadingGrades||loadingTpData||!rows.length} onClick={(event)=>{downloadGradeTemplate();event.currentTarget.closest('details')?.removeAttribute('open');}} className="excel-action-item">↓ Unduh template Excel</button>
                <label className={'excel-action-item cursor-pointer '+(locked||gradeImportBusy||loadingGrades||loadingTpData||gradeTableDirtyCount>0?'pointer-events-none opacity-50':'')}>↑ Unggah file Excel<input type="file" accept=".xlsx,.xls" className="hidden" disabled={locked||gradeImportBusy||loadingGrades||loadingTpData||gradeTableDirtyCount>0} onChange={async e=>{const input=e.currentTarget;const menu=input.closest('details');const file=input.files?.[0];if(file)await readGradeImport(file);input.value='';menu?.removeAttribute('open');}}/></label>
              </div>
            </details>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-canvas px-3.5 py-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ink">Kolom penilaian</p>
              <p className="mt-1 text-[11px] leading-5 text-muted">
                {tpList.length
                  ? 'Formatif ditarik otomatis dari setiap TP di menu Capaian Kompetensi. Nilainya hanya ditampilkan di sini.'
                  : 'Formatif dapat diisi langsung karena penugasan ini belum menggunakan TP.'}
                {' '}Sumatif, ASTS, dan ASAS diisi pada tabel.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!tpList.length && <>
                <button type="button" className="button-secondary min-h-9 px-3 text-xs" disabled={locked||gradeTableSaving||gradeImportPreview.length>0||loadingGrades||loadingTpData||formativeColumnCount>=10} onClick={()=>setFormativeColumnCount((value)=>Math.min(10,value+1))}>+ Formatif</button>
                <button type="button" className="button-secondary min-h-9 px-3 text-xs" disabled={locked||gradeTableSaving||gradeImportPreview.length>0||loadingGrades||loadingTpData||formativeColumnCount<=1} onClick={()=>requestRemoveGradeColumn('formatif')}>− Formatif</button>
              </>}
              <button type="button" className="button-secondary min-h-9 px-3 text-xs" disabled={locked||gradeTableSaving||gradeImportPreview.length>0||loadingGrades||loadingTpData||summativeColumnCount>=10} onClick={()=>setSummativeColumnCount((value)=>Math.min(10,value+1))}>+ Sumatif</button>
              <button type="button" className="button-secondary min-h-9 px-3 text-xs" disabled={locked||gradeTableSaving||gradeImportPreview.length>0||loadingGrades||loadingTpData||summativeColumnCount<=1} onClick={()=>requestRemoveGradeColumn('sumatif')}>− Sumatif</button>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="w-full sm:max-w-xs">
              <label htmlFor="teacher-student-search" className="form-label">Cari siswa</label>
              <input id="teacher-student-search" type="search" className="field-control" value={studentSearch} onChange={event=>{setStudentSearch(event.target.value);setStudentPage(1);}} placeholder="Nama siswa atau NIS…" aria-label="Cari siswa"/>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted">
              <span>{gradeTableDirtyCount} baris belum disimpan</span>
              <button type="button" className="button-primary gap-2" onClick={saveGradeTableDrafts} disabled={locked||gradeTableSaving||gradeImportPreview.length>0||gradeTableDirtyCount===0}>
                <Save size={15}/>{gradeTableSaving ? (gradeTableSaveProgress || 'Menyimpan…') : 'Simpan semua draft'}
              </button>
            </div>
          </div>

          {gradeImportPreview.length>0&&<div className="mt-4 overflow-hidden rounded-xl border border-emerald-200">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-emerald-50 px-3 py-3">
              <div><p className="text-xs font-semibold text-emerald-800">{gradeImportPreview.length} baris Excel valid</p><p className="mt-1 text-[10px] text-emerald-700">Periksa pratinjau berikut sebelum menyimpan sebagai draft.</p></div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="button-secondary min-h-9 px-3 text-xs" disabled={gradeImportSaving} onClick={()=>{setGradeImportPreview([]);setGradeImportName('');}}>Batalkan</button>
                <button type="button" disabled={gradeImportSaving||locked} onClick={saveGradeImport} className="button-primary min-h-9 px-3 text-xs">{gradeImportSaving?'Menyimpan…':'Simpan hasil Excel'}</button>
              </div>
            </div>
            <div className="max-h-60 overflow-auto">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="sticky top-0 bg-canvas text-muted"><tr>{['NIS','Nama siswa','Formatif / TP','Sumatif','ASTS','ASAS'].map(label=><th key={label} className="px-3 py-2 font-semibold">{label}</th>)}</tr></thead>
                <tbody>{gradeImportPreview.slice(0,100).map(item=><tr key={item.studentId} className="border-t border-line"><td className="px-3 py-2 tabular-nums">{item.nis}</td><td className="px-3 py-2 font-medium">{item.studentName}</td><td className="px-3 py-2">{item.formativeScores.length?item.formativeScores.join(', '):(tpList.length?'Otomatis dari TP':'—')}</td><td className="px-3 py-2">{item.summativeScores.join(', ')}</td><td className="px-3 py-2">{item.asatScore}</td><td className="px-3 py-2">{item.asasScore}</td></tr>)}</tbody>
              </table>
            </div>
            {gradeImportPreview.length>100&&<p className="px-3 py-2 text-[11px] text-muted">Menampilkan 100 dari {gradeImportPreview.length} baris valid.</p>}
          </div>}

          <div className="mt-4 overflow-hidden rounded-xl border border-line">
            {loadingGrades || loadingTpData ? (
              <div className="flex items-center justify-center gap-3 px-4 py-12 text-sm text-muted" role="status">
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-brand-100 border-t-brand-600"></span>
                Memuat tabel penilaian…
              </div>
            ) : !rows.length ? (
              <div className="px-4 py-12 text-center text-sm text-muted">Belum ada siswa aktif pada kelas atau kelompok penugasan ini.</div>
            ) : (
              <div className="max-h-[68vh] overflow-auto">
                <table className="w-full min-w-[1120px] border-collapse text-left text-xs">
                  <thead className="sticky top-0 z-10 bg-canvas text-[10px] uppercase tracking-wide text-muted">
                    <tr>
                      <th rowSpan={2} className="w-10 border-b border-line px-3 py-3 text-center">No.</th>
                      <th rowSpan={2} className="w-24 border-b border-line px-3 py-3">NIS</th>
                      <th rowSpan={2} className="min-w-[190px] border-b border-line px-3 py-3">Nama siswa</th>
                      <th colSpan={tpList.length || formativeColumnCount} className="border-b border-line px-3 py-2 text-center">Formatif {tpList.length?'· otomatis dari TP':''}</th>
                      <th colSpan={summativeColumnCount} className="border-b border-line px-3 py-2 text-center">Sumatif</th>
                      <th rowSpan={2} className="w-[82px] border-b border-line px-3 py-3 text-center">ASTS</th>
                      <th rowSpan={2} className="w-[82px] border-b border-line px-3 py-3 text-center">ASAS</th>
                      <th rowSpan={2} className="w-[90px] border-b border-line px-3 py-3 text-center">Nilai akhir</th>
                      <th rowSpan={2} className="w-[100px] border-b border-line px-3 py-3 text-center">Status</th>
                      <th rowSpan={2} className="w-[115px] border-b border-line px-3 py-3 text-center">Aksi</th>
                    </tr>
                    <tr>
                      {Array.from({length:tpList.length || formativeColumnCount},(_,index)=><th key={'f'+index} className="border-b border-line px-2 py-2 text-center" title={tpList[index]?.title || (tpList.length?'Tujuan Pembelajaran':'Nilai formatif')}>{tpList.length?'TP '+(tpList[index]?.sequence || index+1):'F'+(index+1)}</th>)}
                      {Array.from({length:summativeColumnCount},(_,index)=><th key={'u'+index} className="border-b border-line px-2 py-2 text-center">U{index+1}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRows.map(({student},rowIndex)=>{
                      const tableRow=gradeTableRows.find((item)=>String(item.student.studentId)===String(student.studentId));
                      if(!tableRow)return null;
                      const {grade,draft}=tableRow;
                      const isFinal=grade?.status==='FINAL';
                      const disabled=locked||gradeTableSaving||gradeImportPreview.length>0||isFinal;
                      const dirty=Boolean(draft.dirty);
                      const statusLabel=isFinal?'FINAL':grade?.status==='DRAFT'?(dirty?'DRAFT · BELUM DISIMPAN':'DRAFT'):(dirty?'BELUM DISIMPAN':'KOSONG');
                      const statusClass=isFinal?'bg-emerald-50 text-emerald-700':grade?.status==='DRAFT'?'bg-amber-50 text-amber-700':'bg-slate-100 text-slate-500';
                      const canFinalize=grade?.status==='DRAFT'&&!dirty&&tableRow.finalScore!==null&&tableRow.allTpComplete&&!locked;
                      const shownFinal=isFinal?grade.finalScore:tableRow.finalScore;
                      return <tr key={student.studentId} className={'border-t border-line align-middle transition-colors hover:bg-slate-50 '+(isFinal?'bg-emerald-50/20':'')}>
                        <td className="px-3 py-2.5 text-center tabular-nums text-muted">{(studentPage-1)*studentPageSize+rowIndex+1}</td>
                        <td className="px-3 py-2.5 tabular-nums text-muted">{student.nis||'—'}</td>
                        <td className="px-3 py-2.5"><p className="font-semibold text-ink">{student.fullName}</p>{dirty&&<p className="mt-1 text-[10px] font-semibold text-amber-700">Ada perubahan</p>}</td>
                        {Array.from({length:tpList.length || formativeColumnCount},(_,columnIndex)=>{
                          const value=tableRow.formativeScores[columnIndex]??'';
                          return <td key={'f'+columnIndex} className="px-2 py-2 text-center">
                            {tpList.length
                              ? <span className="inline-flex min-h-9 min-w-[54px] items-center justify-center rounded-md bg-canvas px-2 font-semibold tabular-nums text-ink">{value===''?'—':Number(value).toLocaleString('id-ID',{maximumFractionDigits:2})}</span>
                              : <input type="number" min="0" max="100" step="0.01" inputMode="decimal" className="grade-input min-h-10 w-[66px] rounded-lg border border-line bg-white px-1.5 text-center text-xs font-semibold tabular-nums text-ink outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-50 disabled:bg-slate-50" value={draft.formativeScores[columnIndex]??''} disabled={disabled} onChange={(event)=>updateGradeTableCell(student.studentId,'formativeScores',columnIndex,event.target.value)} aria-label={'Formatif '+(columnIndex+1)+' '+student.fullName}/>}
                          </td>;
                        })}
                        {Array.from({length:summativeColumnCount},(_,columnIndex)=><td key={'u'+columnIndex} className="px-2 py-2 text-center">
                          <input type="number" min="0" max="100" step="0.01" inputMode="decimal" className="grade-input min-h-10 w-[66px] rounded-lg border border-line bg-white px-1.5 text-center text-xs font-semibold tabular-nums text-ink outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-50 disabled:bg-slate-50" value={draft.summativeScores[columnIndex]??''} disabled={disabled} onChange={(event)=>updateGradeTableCell(student.studentId,'summativeScores',columnIndex,event.target.value)} aria-label={'Sumatif '+(columnIndex+1)+' '+student.fullName}/>
                        </td>)}
                        <td className="px-2 py-2 text-center"><input type="number" min="0" max="100" step="0.01" inputMode="decimal" className="grade-input min-h-10 w-[70px] rounded-lg border border-line bg-white px-1.5 text-center text-xs font-semibold tabular-nums text-ink outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-50 disabled:bg-slate-50" value={draft.asatScore??''} disabled={disabled} onChange={(event)=>updateGradeTableComponent(student.studentId,'asatScore',event.target.value)} aria-label={'Nilai ASTS '+student.fullName}/></td>
                        <td className="px-2 py-2 text-center"><input type="number" min="0" max="100" step="0.01" inputMode="decimal" className="grade-input min-h-10 w-[70px] rounded-lg border border-line bg-white px-1.5 text-center text-xs font-semibold tabular-nums text-ink outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-50 disabled:bg-slate-50" value={draft.asasScore??''} disabled={disabled} onChange={(event)=>updateGradeTableComponent(student.studentId,'asasScore',event.target.value)} aria-label={'Nilai ASAS '+student.fullName}/></td>
                        <td className="px-2 py-2 text-center font-bold tabular-nums text-ink">{shownFinal===null||shownFinal===undefined||shownFinal===''?'—':Number(shownFinal).toLocaleString('id-ID',{maximumFractionDigits:2})}</td>
                        <td className="px-2 py-2 text-center"><span className={'inline-flex rounded-full px-2 py-1 text-[9px] font-bold '+statusClass}>{statusLabel}</span></td>
                        <td className="px-2 py-2 text-center">{isFinal?<span className="text-[10px] font-semibold text-emerald-700">Terkunci</span>:grade?.status==='DRAFT'?<button type="button" className="button-secondary min-h-8 px-2 text-[10px] text-brand-700" disabled={!canFinalize||finalizingStudentId===String(student.studentId)||gradeTableSaving||gradeImportPreview.length>0} onClick={()=>setFinalizeTarget({studentId:student.studentId,studentName:student.fullName,gradeId:grade.gradeId})}>{finalizingStudentId===String(student.studentId)?'Memproses…':'Finalisasi'}</button>:<span className="text-[10px] text-muted">Simpan draft</span>}</td>
                      </tr>;
                    })}
                    {!filteredStudentRows.length&&<tr><td colSpan={8+(tpList.length||formativeColumnCount)+summativeColumnCount} className="px-4 py-10 text-center text-sm text-muted">Siswa tidak ditemukan.</td></tr>}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[11px] leading-5 text-muted">Nilai akhir dihitung dari rata-rata Formatif, Sumatif, ASTS, dan ASAS. Bobot masing-masing 25%. Kolom Formatif yang bersumber dari TP tidak dapat diedit di sini.</p>
            {gradeTableDirtyCount>0&&<button type="button" className="button-primary gap-2" disabled={locked||gradeTableSaving} onClick={saveGradeTableDrafts}><Save size={15}/>{gradeTableSaving?(gradeTableSaveProgress||'Menyimpan…'):'Simpan semua draft ('+gradeTableDirtyCount+')'}</button>}
          </div>
          <Pagination page={studentPage} pageSize={studentPageSize} total={filteredStudentRows.length} onPageChange={setStudentPage} onPageSizeChange={(size)=>{setStudentPageSize(size);setStudentPage(1);}}/>
          {finalizeTarget&&<div className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm" onMouseDown={(event)=>{if(event.target===event.currentTarget&&!finalizingStudentId)setFinalizeTarget(null);}}>
            <section role="alertdialog" aria-modal="true" aria-labelledby="teacher-finalize-title" className="w-full max-w-sm rounded-2xl border border-line bg-white p-5 shadow-2xl animate-[modal-enter_180ms_ease-out]">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><ShieldCheck size={21}/></div>
              <h2 id="teacher-finalize-title" className="mt-4 text-base font-bold text-ink">Finalisasi nilai siswa?</h2>
              <p className="mt-2 text-xs leading-5 text-muted">Nilai <strong className="text-ink">{finalizeTarget.studentName}</strong> akan dikunci dan tidak dapat diubah lagi setelah finalisasi berhasil.</p>
              <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button type="button" className="button-secondary" disabled={Boolean(finalizingStudentId)} onClick={()=>setFinalizeTarget(null)}>Batal</button>
                <button type="button" className="button-primary gap-2" disabled={Boolean(finalizingStudentId)} onClick={finalizeGradeRow}><ShieldCheck size={15}/>{finalizingStudentId?'Memproses…':'Ya, finalisasi'}</button>
              </div>
            </section>
          </div>}
        </section>
      )}

      {activeTab === 'capaian' && activeAssignment && (
        <section className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h2 className="text-base font-semibold text-ink">Tujuan Pembelajaran & Capaian Kompetensi</h2><p className="mt-1 max-w-3xl text-xs leading-5 text-muted">Alurnya: buat TP, pilih TP yang dinilai, lalu masukkan satu atau beberapa nilai formatif untuk setiap siswa. Sistem menghitung rata-rata per TP dan menggunakannya sebagai komponen nilai formatif mata pelajaran. Anda tidak perlu mengisi ulang uraian penguasaan atau bimbingan.</p><div className="mt-2 flex flex-wrap gap-2 text-[11px]"><span className="rounded-lg border border-line bg-canvas px-2.5 py-1.5 text-ink"><strong>Mapel:</strong> {activeAssignment.subject?.subjectName || "—"}</span><span className="rounded-lg border border-line bg-canvas px-2.5 py-1.5 text-ink"><strong>Tingkat:</strong> {activeAssignment.class?.tingkat ? `Kelas ${activeAssignment.class.tingkat}` : activeAssignment.class?.isElective ? "Kelompok pilihan · mengikuti tingkat peserta" : "—"}</span><span className="rounded-lg border border-line bg-canvas px-2.5 py-1.5 text-ink"><strong>Kelas/kelompok:</strong> {activeAssignment.class?.className || "—"}</span></div></div>
            <span className="rounded-full bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700">{tpList.length} TP · {rows.length} siswa</span>
          </div>
          <div className="mt-4 rounded-xl border border-line bg-canvas p-4"><p className="mb-3 text-xs font-semibold text-ink">Langkah 1 · Buat tujuan pembelajaran</p><div className="grid gap-3 md:grid-cols-[100px_minmax(0,1fr)_auto]">
            <div><label className="form-label">Nomor TP</label><input type="number" min="1" max="99" className="field-control" value={tpSequence} onChange={e=>setTpSequence(e.target.value)} disabled={locked||tpSaving}/></div>
            <div><label className="form-label">Rumusan tujuan pembelajaran</label><input className="field-control" value={tpTitle} onChange={e=>setTpTitle(e.target.value)} placeholder="Contoh: Menerapkan struktur kontrol dalam program" disabled={locked||tpSaving}/></div>
            <div className="flex items-end gap-2">
              {editingTpId && <button type="button" className="button-secondary" onClick={()=>{setEditingTpId('');setTpTitle('');setTpSequence(String(tpList.length+1));}}>Batal</button>}
              <button type="button" disabled={locked||tpSaving||!tpTitle.trim()||!Number(tpSequence)} onClick={async()=>{
                setTpSaving(true);setError('');setNotice('');
                try{await api.saveTeacherTp({tpId:editingTpId||undefined,classId:activeAssignment.class.classId,subjectId:activeAssignment.subject.subjectId,sequence:Number(tpSequence),title:tpTitle.trim()},token);setNotice(editingTpId?'TP berhasil diperbarui.':'TP berhasil ditambahkan.');setEditingTpId('');setTpTitle('');if(!editingTpId)setTpSequence(String(tpList.length+2));await loadTpData(activeAssignment,'');}
                catch(e){setError(e.message||'TP belum dapat disimpan.');}finally{setTpSaving(false);}
              }} className="button-primary whitespace-nowrap">{tpSaving?'Menyimpan…':editingTpId?'Simpan perubahan':'Tambah TP'}</button>
            </div>
          </div></div>
          {tpList.length>0 && <div className="mt-4 rounded-xl border border-line p-4"><p className="mb-3 text-xs font-semibold text-ink">Langkah 2 · Pilih TP yang akan dinilai</p><div className="flex flex-wrap items-center gap-2">
            <label className="text-xs font-semibold text-ink" htmlFor="tp-select">TP yang dinilai</label>
            <select id="tp-select" className="field-control min-w-[240px] flex-1" value={selectedTpId} onChange={e=>setSelectedTpId(e.target.value)}>
              {tpList.map(tp=><option key={tp.tpId} value={tp.tpId}>TP {tp.sequence} — {tp.title}</option>)}
            </select>
            {selectedTp && <>
              <button type="button" disabled={locked||tpSaving} className="button-secondary text-xs" onClick={()=>{setEditingTpId(selectedTp.tpId);setTpSequence(String(selectedTp.sequence));setTpTitle(selectedTp.title);}}>Edit TP</button>
              <button type="button" disabled={locked||tpSaving} className="button-secondary text-xs border-red-200 text-red-700 hover:bg-red-50" onClick={()=>{
                const tpToDelete=selectedTp;
                const previousIndex=tpList.findIndex(item=>String(item.tpId)===String(tpToDelete.tpId));
                requestDelete({
                  title:'Hapus Tujuan Pembelajaran?',
                  itemLabel:`TP ${tpToDelete.sequence} — ${tpToDelete.title}`,
                  scope:'CAPAIAN',
                  eventKey:'teacher-tp',
                  description:'TP akan disembunyikan terlebih dahulu. Anda masih memiliki 6,5 detik untuk Undo sebelum penghapusan diproses. TP yang sudah memiliki capaian siswa atau nilai FINAL tetap akan ditolak oleh sistem.',
                  successMessage:`TP ${tpToDelete.sequence} berhasil dihapus.`,
                  onOptimistic:()=>{
                    setTpList(current=>current.filter(item=>String(item.tpId)!==String(tpToDelete.tpId)));
                    setSelectedTpId(current=>String(current)===String(tpToDelete.tpId)
                      ? (tpList.find(item=>String(item.tpId)!==String(tpToDelete.tpId))?.tpId||'')
                      : current);
                    setEditingTpId('');setTpTitle('');
                    setError('');setNotice('');
                  },
                  onUndo:()=>{
                    setTpList(current=>{
                      if(current.some(item=>String(item.tpId)===String(tpToDelete.tpId)))return current;
                      const restored=[...current];
                      restored.splice(Math.min(Math.max(previousIndex,0),restored.length),0,tpToDelete);
                      return restored;
                    });
                    setSelectedTpId(current=>current||tpToDelete.tpId);
                  },
                  onCommit:async()=>{
                    setTpSaving(true);
                    try{
                      await api.deleteTeacherTp(tpToDelete.tpId,activeAssignment.class.classId,activeAssignment.subject.subjectId,token);
                    }finally{setTpSaving(false);}
                  }
                });
              }}>Hapus TP</button>
            </>}
          </div></div>}
          {selectedTp && <>
            <div className="mt-4 rounded-xl border border-line p-4"><p className="mb-3 text-xs font-semibold text-ink">Langkah 3 · Isi nilai asesmen formatif untuk TP ini</p><div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-canvas p-3">
              <div className="min-w-0"><p className="text-xs font-semibold text-brand-700">TP {selectedTp.sequence}</p><p className="mt-0.5 text-sm font-semibold text-ink">{selectedTp.title}</p></div>
              <div className="flex flex-wrap items-center gap-2">
                <details className="excel-action-menu relative">
                  <summary className="button-primary inline-flex cursor-pointer list-none items-center gap-2">⇅ Impor / Unduh Excel <ChevronDown size={15}/></summary>
                  <div className="excel-action-popover">
                    <button type="button" disabled={locked||tpImportBusy||!rows.length||!selectedTp} className="excel-action-item" onClick={(event)=>{
                      const XLSX=window.XLSX;if(!XLSX){setError('Fitur Excel belum termuat. Muat ulang halaman dan periksa koneksi internet.');return;}
                      const data=[['nis','nama_siswa','nilai_formatif'],...rows.map(({student})=>[student.nis||'',student.fullName,''])];
                      const ws=XLSX.utils.aoa_to_sheet(data);ws['!cols']=[{wch:18},{wch:30},{wch:34}];ws['!freeze']={xSplit:0,ySplit:1};
                      const guide=XLSX.utils.aoa_to_sheet([['PANDUAN IMPOR ASESMEN FORMATIF TP'],['Kolom','Petunjuk'],['nis','Identitas siswa. Jangan diubah. Harus cocok dengan NIS di aplikasi.'],['nama_siswa','Nama siswa untuk referensi; jangan diubah.'],['nilai_formatif','Masukkan satu atau beberapa nilai 0–100, pisahkan dengan koma. Contoh: 80, 85, 90. Sistem menghitung rata-ratanya.'],['Catatan','Template ini khusus TP yang sedang dipilih. Hapus baris siswa yang tidak ingin diimpor. Nilai mapel FINAL tidak dapat diubah.']]);guide['!cols']=[{wch:30},{wch:110}];
                      const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Input Capaian');XLSX.utils.book_append_sheet(wb,guide,'Panduan');XLSX.writeFile(wb,'Template_Impor_Capaian_TP.xlsx');event.currentTarget.closest('details')?.removeAttribute('open');
                    }}>↓ Unduh template capaian</button>
                    <label className={`excel-action-item cursor-pointer ${tpImportBusy?'pointer-events-none opacity-60':''}`}>↑ Impor file Excel<input type="file" accept=".xlsx,.xls" className="hidden" disabled={locked||tpImportBusy} onChange={async e=>{
                      const input=e.currentTarget;const menu=input.closest('details');const file=input.files?.[0];if(!file)return;setTpImportBusy(true);setTpImportName(file.name);setError('');setNotice('');
                      try{if(file.size>10*1024*1024)throw new Error('Ukuran file maksimal 10 MB.');const XLSX=window.XLSX;if(!XLSX)throw new Error('Pembaca Excel belum termuat. Muat ulang halaman.');const wb=XLSX.read(await file.arrayBuffer(),{type:'array',cellFormula:false,cellHTML:false});const ws=wb.Sheets[wb.SheetNames[0]];if(!ws)throw new Error('Sheet Input Capaian tidak ditemukan.');const parsed=XLSX.utils.sheet_to_json(ws,{defval:'',raw:false,blankrows:false});if(!parsed.length)throw new Error('File tidak berisi data.');const required=['nis','nilai_formatif'];const headers=Object.keys(parsed[0]).map(v=>String(v).trim());if(required.some(k=>!headers.includes(k)))throw new Error('Header tidak sesuai. Unduh template resmi.');if(parsed.length>1000)throw new Error('Maksimal 1.000 baris per impor.');const seen=new Set();const mapped=parsed.map((item,index)=>{const nis=String(item.nis||'').trim();const student=rows.find(r=>String(r.student.nis||'').trim()===nis);if(!nis||!student)throw new Error(`Baris ${index+2}: NIS "${nis}" tidak ditemukan pada kelas ini.`);if(seen.has(nis))throw new Error(`Baris ${index+2}: NIS ${nis} duplikat.`);seen.add(nis);const scores=parseScores(String(item.nilai_formatif||''));if(!scores.length)throw new Error(`Baris ${index+2}: masukkan minimal satu nilai formatif.`);if(student.grade?.status==='FINAL')throw new Error(`Baris ${index+2}: nilai mapel siswa sudah FINAL.`);return {studentId:student.student.studentId,scoreText:scores.join(', ')};});const next={...tpGrid};mapped.forEach(item=>{next[selectedTpId+':'+item.studentId]=item;});setTpGrid(next);setNotice(`${mapped.length} baris dari ${file.name} berhasil dibaca. Klik Simpan semua untuk menyimpan ke database.`);menu?.removeAttribute('open');}
                      catch(err){setError(err.message||'File impor tidak dapat dibaca.');}finally{setTpImportBusy(false);input.value='';}
                    }}/></label>
                  </div>
                </details>
                {tpImportName&&<span className="text-[11px] text-muted">{tpImportName}</span>}
              </div>
            </div>
            <div className="mt-4"><input type="search" className="field-control" value={tpSearch} onChange={event=>{setTpSearch(event.target.value);setTpPage(1);}} placeholder="Cari nama siswa, NIS, nilai, atau capaian TP…" aria-label="Cari capaian kompetensi" /></div>
            <div className="mt-3 overflow-x-auto rounded-xl border border-line">
              <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                <thead className="bg-canvas text-[10px] uppercase tracking-wide text-muted"><tr><th className="w-10 px-3 py-3 text-center">No.</th><th className="min-w-[190px] px-3 py-3">Nama siswa / NIS</th><th className="min-w-[260px] px-3 py-3">Nilai asesmen formatif (0–100)</th><th className="w-24 px-3 py-3 text-center">Status</th></tr></thead>
                <tbody>{visibleTpRows.map(({student,grade,saved,draft},index)=>{const gridKey=selectedTp.tpId+':'+student.studentId;const final=grade?.status==='FINAL';return <tr key={student.studentId} className="border-t border-line align-top">
                  <td className="px-3 py-3 text-center tabular-nums text-muted">{(tpPage-1)*tpPageSize+index+1}</td>
                  <td className="px-3 py-3"><p className="font-semibold text-ink">{student.fullName}</p><p className="mt-1 text-[10px] text-muted">NIS {student.nis||'—'}</p></td>
                  <td className="px-3 py-3"><input type="text" inputMode="decimal" className="field-control min-w-[240px] tabular-nums" value={draft.scoreText} disabled={locked||final||tpSaving} placeholder="Contoh: 80, 85, 90" aria-label={`Nilai formatif ${student.fullName}`} onChange={e=>setTpGrid(prev=>({...prev,[gridKey]:{...draft,scoreText:e.target.value}}))}/><p className="mt-1 text-[11px] text-muted">Rata-rata: {(()=>{try{const scores=parseScores(draft.scoreText);return scores.length?average(scores).toLocaleString('id-ID'):'—';}catch{return 'Periksa angka';}})()}</p></td>
                  <td className="px-3 py-3 text-center">{final?<span className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-700">FINAL</span>:saved?<span className="rounded-full bg-blue-50 px-2 py-1 text-[10px] font-semibold text-blue-700">TERSIMPAN</span>:<span className="text-[10px] text-muted">Belum diisi</span>}</td>
                </tr>;})}
                {!filteredTpRows.length&&<tr><td colSpan="4" className="px-4 py-8 text-center text-muted">{rows.length?'Siswa tidak ditemukan.':'Belum ada siswa pada kelas ini.'}</td></tr>}</tbody>
              </table>
            </div>
            <Pagination page={tpPage} pageSize={tpPageSize} total={filteredTpRows.length} onPageChange={setTpPage} onPageSizeChange={(size)=>{setTpPageSize(size);setTpPage(1);}} />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3"><p className="text-[11px] leading-5 text-muted">Langkah 4 · Periksa semua isian, lalu tekan Simpan semua capaian. Perubahan belum tersimpan sebelum tombol ini ditekan. Siswa dengan nilai mapel FINAL dikunci.</p><button type="button" className="button-primary" disabled={locked||tpSaving||rows.length===0||!rows.some(({student})=>{const d=tpGrid[selectedTpId+':'+student.studentId];return d&&String(d.scoreText||'').trim();})} onClick={async()=>{
              setTpSaving(true);setError('');setNotice('');
              try{const pending=rows.map(({student,grade})=>({student,grade,draft:tpGrid[selectedTp.tpId+':'+student.studentId]})).filter(x=>x.draft&&String(x.draft.scoreText||'').trim()&&x.grade?.status!=='FINAL');if(!pending.length)throw new Error('Belum ada nilai formatif yang diisi.');const items=pending.map(item=>({tpId:selectedTp.tpId,studentId:item.student.studentId,scores:parseScores(item.draft.scoreText)}));const result=await api.saveTeacherTpAssessmentsBulk(items,token);savedCount=result.saved;setTpGrid({});await loadTpData(activeAssignment,'');setNotice(`${savedCount} capaian siswa berhasil disimpan.`);}
              catch(e){setError(e.message||'Sebagian capaian belum berhasil disimpan. Periksa kembali data dan simpan ulang.');}finally{setTpSaving(false);}
            }}>{tpSaving?'Menyimpan data…':'Simpan semua capaian'}</button></div></div>
          </>}
          {!selectedTp&&<div className="mt-4 rounded-xl bg-canvas p-5 text-center text-sm text-muted">{tpList.length?'Pilih TP untuk menampilkan tabel capaian.':'Tambahkan TP terlebih dahulu untuk mulai mengisi capaian siswa.'}</div>}
          <p className="mt-4 text-[11px] leading-5 text-muted">Data TP dan penilaiannya tersimpan terpisah untuk setiap guru, mata pelajaran, kelas, tahun ajaran, dan semester. Ringkasan rapor menggunakan capaian TP yang telah disimpan.</p>
        </section>
      )}
      
      {activeTab === 'preview' && <section className="space-y-4 rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
        <div><h2 className="text-base font-semibold text-ink">Pratinjau rapor lengkap</h2><p className="mt-1 text-xs leading-5 text-muted">Tampilan ini mengikuti rapor Wali Kelas: seluruh mata pelajaran yang sudah FINAL, capaian kompetensi, kokurikuler, ekstrakurikuler, kehadiran, dan catatan wali kelas. Guru hanya dapat melihat siswa pada kelas atau kelompok penugasan sendiri.</p></div>
        {assignments.length ? <>
          <div className="no-print grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
            <div><label className="form-label" htmlFor="teacher-preview-assignment">Pilih kelas / penugasan</label><select id="teacher-preview-assignment" className="field-control" value={activeKey} onChange={(event) => { setPreviewReports([]); setSelectedStudentId(''); setActiveKey(event.target.value); }}><option value="">Pilih penugasan</option>{assignments.map((assignment) => <option key={assignment.assignmentId} value={assignment.assignmentId}>{assignment.class?.className || 'Kelas'} · {assignment.subject?.subjectName || 'Mapel'}</option>)}</select></div>
            <div><label className="form-label" htmlFor="teacher-preview-student">Pilih siswa</label><select id="teacher-preview-student" className="field-control" value={selectedStudentId} onChange={(event) => { setSelectedStudentId(event.target.value); setPreviewReports([]); }} disabled={!rows.length}><option value="">Pilih siswa dari kelas</option>{rows.map(({student}) => <option key={student.studentId} value={student.studentId}>{student.fullName} · {student.nis || '—'}</option>)}</select></div>
            <button type="button" onClick={prepareAllTeacherReports} disabled={!rows.length || previewLoading} className="button-secondary gap-2">{previewLoading ? 'Menyiapkan rapor…' : 'Pratinjau semua siswa'}</button>
          </div>
          <div className="no-print rounded-xl bg-canvas px-3.5 py-3 text-xs leading-5 text-muted">{activeAssignment ? <><strong className="text-ink">{activeAssignment.class?.className}</strong> · {activeAssignment.subject?.subjectName} · {loadingGrades ? 'Memuat daftar siswa…' : `${rows.length} siswa pada cakupan penugasan.`}</> : 'Pilih penugasan untuk menampilkan siswa.'} Nilai draft dan nilai yang belum difinalisasi tidak ditampilkan di rapor.</div>
          {previewLoading ? <div className="rounded-xl bg-canvas px-4 py-10 text-center text-sm text-muted">Sedang menyiapkan rapor lengkap…</div> : previewReports.length ? <ReportPrint reports={previewReports} /> : <div className="rounded-xl bg-canvas px-4 py-10 text-center text-sm text-muted">Pilih siswa atau tampilkan seluruh rapor kelas untuk melihat pratinjau.</div>}
        </> : <div className="rounded-xl bg-canvas px-4 py-10 text-center text-sm text-muted">Belum ada penugasan aktif untuk menampilkan rapor.</div>}
      </section>}
      {assignments.length > 0 && <p className="text-[11px] leading-5 text-muted">Nilai akhir dihitung oleh server dengan rata-rata empat komponen, masing-masing 25%. Pemeriksaan akses kelas dan mapel tetap dilakukan oleh Apps Script pada setiap permintaan.</p>}
    </div>
  );
}
