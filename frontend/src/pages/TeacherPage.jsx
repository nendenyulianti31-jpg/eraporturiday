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

function formatSemester(value) {
  const normalized = String(value || '').trim().toUpperCase();
  if (['GANJIL', 'GASAL', '1', 'SEMESTER 1'].includes(normalized)) return 'Semester 1';
  if (['GENAP', '2', 'SEMESTER 2'].includes(normalized)) return 'Semester 2';
  return value || '—';
}

function getNextTpSequence(savedTps = [], draftTps = []) {
  const used = new Set(
    [...savedTps, ...draftTps]
      .map((item) => Number(item.sequence))
      .filter((sequence) => Number.isInteger(sequence) && sequence > 0)
  );
  let next = 1;
  while (used.has(next)) next += 1;
  return next;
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

function getFormativeScoreSlots(savedScores, tpList, tpAchievements, studentId) {
  const scores = (Array.isArray(savedScores) ? savedScores : [])
    .map((value) => value === null || value === undefined ? '' : String(value));
  const maxTpSequence = Math.max(0, ...(tpList || []).map((tp) => Number(tp.sequence) || 0));
  while (scores.length < maxTpSequence) scores.push('');
  (tpList || []).forEach((tp) => {
    const index = Math.max(0, Number(tp.sequence || 1) - 1);
    if (scores[index] !== '' && scores[index] !== undefined) return;
    const legacyScore = getTpScoreForStudent(tpAchievements || [], tp.tpId, studentId);
    if (legacyScore !== '') scores[index] = String(legacyScore);
  });
  return scores;
}

function ScorePill({ score }) {
  if (score === null || score === undefined || score === '') return <span className="text-xs text-slate-400">Belum ada nilai</span>;
  return <span className="inline-flex rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-semibold tabular-nums text-brand-700">{Number(score).toLocaleString('id-ID')}</span>;
}

export default function TeacherPage() {
  const { token } = useAuth();
  const { requestDelete } = useDeleteManager();
  const [searchParams, setSearchParams] = useSearchParams();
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
  const [tpDefinitionDrafts, setTpDefinitionDrafts] = useState([]);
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
  const [multiGradePreview, setMultiGradePreview] = useState([]);
  const [multiGradeImportName, setMultiGradeImportName] = useState('');
  const [multiGradeBusy, setMultiGradeBusy] = useState(false);
  const [multiGradeSaving, setMultiGradeSaving] = useState(false);
  const [gradeTableDrafts, setGradeTableDrafts] = useState({});
  const [formativeColumnCount, setFormativeColumnCount] = useState(1);
  const [summativeColumnCount, setSummativeColumnCount] = useState(2);
  const [gradeTableSaving, setGradeTableSaving] = useState(false);
  const [activeGradeComponent, setActiveGradeComponent] = useState('Formatif');
  const [gradeTableSaveProgress, setGradeTableSaveProgress] = useState('');
  const [finalizeTarget, setFinalizeTarget] = useState(null);
  const [finalizingStudentId, setFinalizingStudentId] = useState('');
  const [bulkFinalizeTarget, setBulkFinalizeTarget] = useState(null);
  const [bulkFinalizing, setBulkFinalizing] = useState(false);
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
  const tpDefinitionDraftIdRef = useRef(0);
  const tpDefinitionAssignmentRef = useRef('');

  const activeAssignment = useMemo(() => assignments.find((item) => item.assignmentId === activeKey) || null, [assignments, activeKey]);
  const classOptions = useMemo(() => {
    const unique = new Map();
    assignments.forEach((item) => {
      const classId = item.class?.classId;
      if (classId && !unique.has(String(classId))) unique.set(String(classId), item.class);
    });
    return [...unique.values()];
  }, [assignments]);
  const selectedClassAssignments = useMemo(
    () => assignments.filter((item) => String(item.class?.classId || '') === String(activeAssignment?.class?.classId || '')),
    [assignments, activeAssignment]
  );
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
      const loadedTps = [...(result.tps || [])].sort((a, b) => Number(a.sequence) - Number(b.sequence));
      setTpList(loadedTps);
      setTpAchievements(result.achievements || []);
      setSelectedTpId((current) => current && loadedTps.some((tp) => String(tp.tpId) === String(current)) ? current : (loadedTps[0]?.tpId || ''));
      const nextSequence = getNextTpSequence(loadedTps);
      if (tpDefinitionAssignmentRef.current !== assignment.assignmentId) {
        tpDefinitionAssignmentRef.current = assignment.assignmentId;
        setTpDefinitionDrafts([]);
        setTpSequence(String(nextSequence));
        setTpTitle('');
        setEditingTpId('');
      }
    } catch (loadError) {
      if (requestId !== tpRequestRef.current) return;
      setError(loadError.message || 'Daftar Tujuan Pembelajaran belum dapat dimuat.');
    } finally {
      if (requestId === tpRequestRef.current) setLoadingTpData(false);
    }
  }, [token]);

  useEffect(() => {
    if (['nilai', 'capaian', 'preview'].includes(activeTab) && activeAssignment) loadTpData(activeAssignment, '');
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
    const sequenceIndex = Math.max(0, Number(selectedTp?.sequence || 1) - 1);
    return rows.map(({student,grade}) => {
      const saved = tpAchievements.find((item) => String(item.tpId) === String(selectedTpId) && String(item.studentId) === String(student.studentId));
      const storedScores = grade?.formativeScores || [];
      const legacyScore = getTpScoreForStudent(tpAchievements, selectedTpId, student.studentId);
      const score = storedScores.length ? (storedScores[sequenceIndex] ?? '') : legacyScore;
      const draft = { scoreText: score === '' || score === null || score === undefined ? '' : String(score) };
      const values = [student.fullName,student.nis,draft.scoreText,grade?.status || 'Belum diisi'];
      return {student,grade,saved,draft,values};
    }).filter(row => !q || row.values.some(value => String(value ?? '').toLowerCase().includes(q)));
  }, [rows, tpAchievements, selectedTpId, selectedTp, tpSearch]);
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
    const savedFormativeScores = Array.isArray(grade?.formativeScores) ? grade.formativeScores : [];
    const mergedFormativeScores = getFormativeScoreSlots(savedFormativeScores, tpList, tpAchievements, selectedRow.student.studentId);
    setFormativeText(mergedFormativeScores.join(', '));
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
        const savedFormativeScores = (grade?.formativeScores || []).map((value) => value === '' || value === null || value === undefined ? '' : String(value));
        const formativeScores = getFormativeScoreSlots(savedFormativeScores, tpList, tpAchievements, studentId);
        next[studentId] = {
          formativeScores: formativeScores.map((value) => value === '' ? '' : String(value)),
          summativeScores: (grade?.summativeScores || []).map((value) => value === null || value === undefined ? '' : String(value)),
          asatScore: grade?.asatScore === undefined || grade?.asatScore === null ? '' : String(grade.asatScore),
          asasScore: grade?.asasScore === undefined || grade?.asasScore === null ? '' : String(grade.asasScore),
          descriptionSource: grade?.descriptionSource || 'AUTO',
          achievementDescription: grade?.achievementDescription || '',
          dirty: false
        };
      });
      return next;
    });
    const maxTpSequence = Math.max(0, ...tpList.map((tp) => Number(tp.sequence) || 0));
    setFormativeColumnCount((current) => Math.max(current, 1, maxTpSequence, ...rows.map(({ grade }) => grade?.formativeScores?.length || 0)));
    setSummativeColumnCount((current) => Math.max(current, 2, ...rows.map(({ grade }) => grade?.summativeScores?.length || 0)));
  }, [rows, tpList, tpAchievements, loadingTpData]);

  const gradeTableRows = useMemo(() => rows.map(({ student, grade }) => {
    const studentId = String(student.studentId);
    const defaultFormativeScores = getFormativeScoreSlots(grade?.formativeScores, tpList, tpAchievements, studentId);
    const draft = gradeTableDrafts[studentId] || {
      formativeScores: defaultFormativeScores,
      summativeScores: (grade?.summativeScores || []).map((value) => value === null || value === undefined ? '' : String(value)),
      asatScore: grade?.asatScore === undefined || grade?.asatScore === null ? '' : String(grade.asatScore),
      asasScore: grade?.asasScore === undefined || grade?.asasScore === null ? '' : String(grade.asasScore),
      descriptionSource: grade?.descriptionSource || 'AUTO',
      achievementDescription: grade?.achievementDescription || '',
      dirty: false
    };
    const maxTpSequence = Math.max(0, ...tpList.map((tp) => Number(tp.sequence) || 0));
    const formativeScores = (draft.formativeScores || defaultFormativeScores)
      .slice(0, Math.max(1, formativeColumnCount, maxTpSequence));
    const summativeScores = Array.from(
      { length: summativeColumnCount },
      (_, index) => draft.summativeScores?.[index] ?? ''
    );
    const formativeAverage = averageNumericCells(formativeScores);
    const summativeAverage = averageNumericCells(summativeScores);
    const asatScore = formatNumericCell(draft.asatScore);
    const asasScore = formatNumericCell(draft.asasScore);
    const allTpComplete = !tpList.length || tpList.every((tp) => formatNumericCell(formativeScores[Math.max(0, Number(tp.sequence) - 1)]) !== '');
    const finalScore = [formativeAverage, summativeAverage, asatScore, asasScore].some((value) => value === null || value === '') || !allTpComplete
      ? null : Math.round(((formativeAverage + summativeAverage + asatScore + asasScore) / 4) * 100) / 100;
    return { student, grade, draft, formativeScores, summativeScores, formativeAverage, summativeAverage, asatScore, asasScore, finalScore, allTpComplete };
  }), [rows, gradeTableDrafts, tpList, tpAchievements, formativeColumnCount, summativeColumnCount]);

  const gradeTableDirtyCount = useMemo(
    () => gradeTableRows.filter((row) => row.draft.dirty && row.grade?.status !== 'FINAL').length,
    [gradeTableRows]
  );

  const activeComponentFilledCount = useMemo(() => gradeTableRows.filter((row) => {
    if (activeGradeComponent === 'Formatif') return row.formativeAverage !== null;
    if (activeGradeComponent === 'Sumatif') return row.summativeAverage !== null;
    if (activeGradeComponent === 'ASTS') return row.asatScore !== '' && row.asatScore !== null;
    return row.asasScore !== '' && row.asasScore !== null;
  }).length, [gradeTableRows, activeGradeComponent]);
  const finalizableCount = useMemo(
    () => gradeTableRows.filter((row) => row.finalScore !== null && row.grade?.status !== 'FINAL').length,
    [gradeTableRows]
  );


  function addTpDefinitionToDrafts() {
    if (locked || tpSaving || editingTpId || !activeAssignment) return;
    const sequence = Number(tpSequence);
    const title = tpTitle.trim();
    if (!Number.isInteger(sequence) || sequence < 1 || sequence > 99) {
      setError('Nomor TP harus berupa bilangan bulat 1 sampai 99.');
      return;
    }
    if (!title) {
      setError('Rumusan tujuan pembelajaran harus diisi terlebih dahulu.');
      return;
    }
    if (tpList.some((tp) => Number(tp.sequence) === sequence)) {
      setError('Nomor TP ' + sequence + ' sudah tersimpan. Gunakan nomor lain.');
      return;
    }
    if (tpDefinitionDrafts.some((item) => Number(item.sequence) === sequence)) {
      setError('Nomor TP ' + sequence + ' sudah ada dalam daftar yang belum disimpan.');
      return;
    }
    const newDraft = {
      draftId: 'tp-draft-' + (++tpDefinitionDraftIdRef.current),
      sequence: String(sequence),
      title
    };
    setTpDefinitionDrafts((current) => [...current, newDraft]);
    setTpSequence(String(getNextTpSequence(tpList, [...tpDefinitionDrafts, newDraft])));
    setTpTitle('');
    setError('');
    setNotice('');
  }

  function updateTpDefinitionDraft(draftId, field, value) {
    setTpDefinitionDrafts((current) => current.map((item) =>
      item.draftId === draftId ? { ...item, [field]: value } : item
    ));
    setError('');
  }

  function removeTpDefinitionDraft(draft) {
    const previous = tpDefinitionDrafts;
    const index = previous.findIndex((item) => item.draftId === draft.draftId);
    requestDelete({
      title: 'Hapus baris TP dari daftar?',
      itemLabel: 'TP ' + draft.sequence + ' — ' + draft.title,
      scope: 'DRAFT TP',
      description: 'Baris ini belum disimpan ke data TP. Baris akan dihapus sementara dan dapat dikembalikan dengan Undo.',
      successMessage: 'Baris TP dihapus dari daftar sementara.',
      onOptimistic: () => setTpDefinitionDrafts((current) => current.filter((item) => item.draftId !== draft.draftId)),
      onUndo: () => setTpDefinitionDrafts((current) => {
        if (current.some((item) => item.draftId === draft.draftId)) return current;
        const restored = [...current];
        restored.splice(Math.min(Math.max(index, 0), restored.length), 0, draft);
        return restored;
      }),
      onCommit: async () => {}
    });
  }

  async function saveTpDefinitionDrafts() {
    if (locked || tpSaving || !activeAssignment) return;
    if (!tpDefinitionDrafts.length) {
      setError('Tambahkan minimal satu tujuan pembelajaran ke daftar sebelum menyimpan.');
      return;
    }
    const invalid = tpDefinitionDrafts.find((item) =>
      !Number.isInteger(Number(item.sequence)) ||
      Number(item.sequence) < 1 ||
      Number(item.sequence) > 99 ||
      !String(item.title || '').trim()
    );
    if (invalid) {
      setError('Lengkapi nomor dan rumusan untuk setiap baris TP, atau hapus baris yang tidak digunakan.');
      return;
    }
    const sequences = tpDefinitionDrafts.map((item) => Number(item.sequence));
    if (new Set(sequences).size !== sequences.length) {
      setError('Nomor TP pada daftar sementara tidak boleh ada yang sama.');
      return;
    }
    const duplicateSaved = tpDefinitionDrafts.find((item) =>
      tpList.some((tp) => Number(tp.sequence) === Number(item.sequence))
    );
    if (duplicateSaved) {
      setError('Nomor TP ' + duplicateSaved.sequence + ' sudah tersimpan. Ubah nomor tersebut sebelum menyimpan.');
      return;
    }
    setTpSaving(true);
    setError('');
    setNotice('');
    let savedCount = 0;
    let failedDraft = null;
    const savedDraftIds = [];
    try {
      const orderedDrafts = [...tpDefinitionDrafts].sort((a, b) => Number(a.sequence) - Number(b.sequence));
      for (let index = 0; index < orderedDrafts.length; index += 1) {
        const item = orderedDrafts[index];
        try {
          await api.saveTeacherTp({
            classId: activeAssignment.class.classId,
            subjectId: activeAssignment.subject.subjectId,
            sequence: Number(item.sequence),
            title: item.title.trim()
          }, token);
          savedCount += 1;
          savedDraftIds.push(item.draftId);
        } catch (saveError) {
          failedDraft = { item, error: saveError };
          break;
        }
      }

      if (savedDraftIds.length) {
        setTpDefinitionDrafts((current) => current.filter((item) => !savedDraftIds.includes(item.draftId)));
        await loadTpData(activeAssignment, '');
      }
      if (failedDraft) {
        setNotice(savedCount ? savedCount + ' TP berhasil disimpan.' : '');
        setError('TP ' + failedDraft.item.sequence + ' belum berhasil disimpan: ' + (failedDraft.error.message || 'terjadi kesalahan') + '. Baris tersebut dan baris setelahnya tetap ada untuk diperbaiki.');
      } else {
        setNotice(savedCount + ' TP berhasil disimpan. Tujuan pembelajaran sudah tersedia untuk dipilih pada penilaian capaian.');
        setTpSequence(String(getNextTpSequence(tpList, tpDefinitionDrafts)));
      }
    } catch (saveError) {
      setError(saveError.message || 'Daftar TP belum dapat disimpan.');
    } finally {
      setTpSaving(false);
    }
  }

  function updateGradeTableCell(studentId, field, index, value) {
    setGradeTableDrafts((current) => {
      const existing = current[String(studentId)] || gradeTableRows.find((row) => String(row.student.studentId) === String(studentId))?.draft || {};
      const nextValues = [...(existing[field] || [])];
      while (nextValues.length <= index) nextValues.push('');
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

  function requestRemoveGradeColumn(kind, requestedIndex) {
    const isFormative = kind === 'formatif';
    if (isFormative && tpList.length) return;
    const count = isFormative ? formativeColumnCount : summativeColumnCount;
    if (count <= 1) return;
    const columnIndex = Number.isInteger(requestedIndex) ? requestedIndex : count - 1;
    if (columnIndex < 0 || columnIndex >= count) return;
    const snapshot = gradeTableDrafts;
    const label = (isFormative ? 'F' : 'U') + (columnIndex + 1);
    requestDelete({
      title: 'Hapus kolom nilai?',
      itemLabel: 'Kolom ' + label,
      scope: 'INPUT NILAI',
      description: 'Kolom ' + label + ' akan dihapus dari tabel sementara beserta isi pada kolom tersebut. Setelah masa Undo, perubahan ini tetap menjadi draf sampai Anda menekan Simpan Draft.',
      onOptimistic: () => {
        if (isFormative) setFormativeColumnCount((value) => Math.max(1, value - 1));
        else setSummativeColumnCount((value) => Math.max(1, value - 1));
        setGradeTableDrafts((current) => Object.fromEntries(Object.entries(current).map(([id, draft]) => {
          const key = isFormative ? 'formativeScores' : 'summativeScores';
          const values = draft[key] || [];
          const removedValue = values[columnIndex] ?? '';
          const hasShiftedValues = values.slice(columnIndex + 1).some((value) => String(value ?? '').trim() !== '');
          return [id, {
            ...draft,
            [key]: values.filter((_, index) => index !== columnIndex),
            dirty: Boolean(draft.dirty || String(removedValue).trim() !== '' || hasShiftedValues)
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
    if (gradeTableSaving || locked || !activeAssignment) return false;
    const pending = gradeTableRows.filter((row) => row.draft.dirty && row.grade?.status !== 'FINAL');
    if (!pending.length) return true;
    setGradeTableSaving(true);
    setGradeTableSaveProgress('Menyiapkan penyimpanan…');
    setError('');
    setNotice('');
    let saved = 0;
    let failed = null;
    try {
      const prepared = pending.map((row) => {
        const parseColumnValues = (values, label) => values.map((value) => {
          const raw = String(value ?? '').trim();
          if (!raw) return '';
          const number = Number(raw.replace(',', '.'));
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
            formativeScores: parseColumnValues(row.draft.formativeScores.slice(0, Math.max(1, formativeColumnCount, ...tpList.map((tp) => Number(tp.sequence) || 0))), 'Formatif'),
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
        return false;
      } else {
        setNotice(saved + ' draft nilai berhasil disimpan. Periksa kelengkapan setiap baris sebelum finalisasi.');
        return true;
      }
    } catch (saveError) {
      setError(saveError.message || 'Nilai belum dapat disimpan. Periksa kembali data sebelum mencoba lagi.');
      return false;
    } finally {
      setGradeTableSaving(false);
      setGradeTableSaveProgress('');
    }
  }
  function openBulkFinalize() {
    if (!finalizableCount) {
      setError('Belum ada siswa dengan nilai lengkap pada keempat komponen untuk difinalisasi.');
      return;
    }
    setBulkFinalizeTarget({
      readyCount: finalizableCount,
      incompleteCount: gradeTableRows.filter((row) => row.finalScore === null && row.grade?.status !== 'FINAL').length,
      dirtyCount: gradeTableDirtyCount
    });
  }

  async function confirmBulkFinalize() {
    if (!bulkFinalizeTarget || bulkFinalizing || !activeAssignment) return;
    setBulkFinalizing(true);
    setError('');
    setNotice('');
    try {
      const draftsSaved = await saveGradeTableDrafts();
      if (!draftsSaved) return;

      const latest = await api.teacherGradeList(activeAssignment.class.classId, activeAssignment.subject.subjectId, token);
      const latestRows = latest.students || [];
      const latestTp = tpList.length
        ? await api.teacherTpList(activeAssignment.class.classId, activeAssignment.subject.subjectId, '', token)
        : { tps: [], achievements: [] };
      const currentTps = latestTp.tps || [];
      const currentAchievements = latestTp.achievements || [];
      const ready = latestRows.filter(({ student, grade }) => {
        if (!grade?.gradeId || grade.status === 'FINAL') return false;
        const studentId = String(student.studentId);
        const storedFormative = grade.formativeScores || [];
        const formativeValues = currentTps.length
          ? currentTps.map((tp) => storedFormative[Math.max(0, Number(tp.sequence) - 1)] ?? '')
          : storedFormative;
        const allTpComplete = !currentTps.length || currentTps.every(
          (tp) => formatNumericCell(storedFormative[Math.max(0, Number(tp.sequence) - 1)]) !== ''
        );
        return averageNumericCells(formativeValues) !== null &&
          allTpComplete &&
          averageNumericCells(grade.summativeScores || []) !== null &&
          formatNumericCell(grade.asatScore) !== '' &&
          formatNumericCell(grade.asasScore) !== '';
      });

      if (!ready.length) {
        setBulkFinalizeTarget(null);
        setError('Belum ada nilai lengkap yang dapat difinalisasi. Pastikan Formatif, Sumatif, ASTS, ASAS, dan capaian TP sudah terisi.');
        return;
      }

      let finalized = 0;
      let failedStudent = '';
      for (let index = 0; index < ready.length; index += 1) {
        const item = ready[index];
        setGradeTableSaveProgress('Memfinalisasi ' + (index + 1) + ' dari ' + ready.length + ' siswa…');
        try {
          await api.finalizeTeacherGrade(item.grade.gradeId, token);
          finalized += 1;
        } catch (finalizeError) {
          failedStudent = item.student.fullName + ': ' + (finalizeError.message || 'gagal difinalisasi');
          break;
        }
      }

      await loadGrades(activeAssignment);
      setBulkFinalizeTarget(null);
      if (failedStudent) {
        setNotice(finalized + ' siswa berhasil difinalisasi.');
        setError('Proses berhenti pada ' + failedStudent + '. Periksa data siswa tersebut sebelum mencoba kembali.');
      } else {
        const remaining = latestRows.length - finalized - latestRows.filter((item) => item.grade?.status === 'FINAL').length;
        setNotice(finalized + ' siswa berhasil difinalisasi.' + (remaining > 0 ? ' ' + remaining + ' siswa yang belum lengkap tetap berstatus draft/kosong.' : ' Semua siswa pada penugasan ini sudah FINAL.'));
      }
    } catch (finalizeError) {
      setError(finalizeError.message || 'Penilaian belum dapat difinalisasi. Periksa kelengkapan nilai dan capaian TP.');
    } finally {
      setBulkFinalizing(false);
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
    const formativeHeaders = Array.from({ length: Math.max(10, tpList.length) }, (_, index) => 'F' + (index + 1));
    const summativeHeaders = Array.from({ length: 10 }, (_, index) => 'U' + (index + 1));
    const headers = ['nis', 'nama_siswa', ...formativeHeaders, ...summativeHeaders, 'asts', 'asas'];
    const data = [
      headers,
      ...rows.filter(({ grade }) => grade?.status !== 'FINAL').map(({ student, grade }) => {
        const draft = gradeTableDrafts[String(student.studentId)] || {};
        const formative = draft.formativeScores || grade?.formativeScores || [];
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
      ['F1–F' + Math.max(10, tpList.length), 'Masukkan nilai Formatif sesuai nomor TP. TP 1 terhubung ke F1, TP 2 ke F2, dan seterusnya. Kolom yang belum digunakan boleh dikosongkan. Setiap nilai harus 0–100.'],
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
      const formativeColumns = headers.filter((value) => /^f\d+$/.test(value)).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
      const summativeColumns = headers.filter((value) => /^u\d+$/.test(value)).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
      const astsColumn = headers.includes('asts') ? 'asts' : (headers.includes('asat') ? 'asat' : '');
      const hasFormative = formativeColumns.length > 0 || headers.includes('formatif');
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
        const parseValues = (values, label, preserveSlots = false) => values.map((raw) => {
          const text = String(raw ?? '').trim();
          if (!text) return preserveSlots ? '' : null;
          const number = Number(text.replace(',', '.'));
          if (!Number.isFinite(number) || number < 0 || number > 100) throw new Error(`Baris ${index + 2}: nilai ${label} harus 0–100.`);
          return number;
        }).filter((value) => value !== null);
        const parseLegacy = (raw, label, preserveSlots = false) => {
          if (String(raw ?? '').trim() === '') return [];
          return String(raw).split(/[;,]/).map((value) => value.trim()).map((rawValue) => {
            if (!rawValue) return preserveSlots ? '' : null;
            const number = Number(rawValue.replace(',', '.'));
            if (!Number.isFinite(number) || number < 0 || number > 100) throw new Error(`Baris ${index + 2}: nilai ${label} harus 0–100.`);
            return number;
          }).filter((value) => value !== null);
        };
        const formativeScores = formativeColumns.length
          ? parseValues(formativeColumns.map((key) => item[headerMap[key]]), 'formatif', true)
          : parseLegacy(item[headerMap.formatif], 'formatif', true);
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
        if (!formativeScores.some((value) => value !== '') || !summativeScores.some((value) => value !== '') || asat === '' || asas === '') {
          throw new Error(`Baris ${index + 2}: lengkapi setidaknya satu nilai Formatif, Sumatif, ASTS, dan ASAS.`);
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


  function normalizeImportLabel(value) {
    return String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
  }

  async function downloadAllAssignmentsGradeTemplate() {
    const XLSX = window.XLSX;
    if (!XLSX) { setError('Fitur Excel belum termuat. Muat ulang halaman.'); return; }
    if (!assignments.length) { setError('Tidak ada penugasan aktif untuk dibuatkan template.'); return; }
    setMultiGradeBusy(true); setError(''); setNotice('');
    try {
      const headers = ['kelas', 'mata_pelajaran', 'nis', 'nama_siswa',
        ...Array.from({ length: 10 }, (_, i) => 'F' + (i + 1)),
        ...Array.from({ length: 10 }, (_, i) => 'U' + (i + 1)), 'asts', 'asas'];
      const data = [headers];
      for (const assignment of assignments) {
        const result = await api.teacherGradeList(assignment.class.classId, assignment.subject.subjectId, token);
        (result.students || []).filter(({ grade }) => grade?.status !== 'FINAL').forEach(({ student, grade }) => {
          const formative = grade?.formativeScores || [];
          const summative = grade?.summativeScores || [];
          data.push([
            assignment.class.className, assignment.subject.subjectName, student.nis || '', student.fullName || '',
            ...Array.from({ length: 10 }, (_, i) => formative[i] ?? ''),
            ...Array.from({ length: 10 }, (_, i) => summative[i] ?? ''),
            grade?.asatScore ?? '', grade?.asasScore ?? ''
          ]);
        });
      }
      if (data.length === 1) throw new Error('Tidak ada siswa dengan nilai yang dapat diimpor pada penugasan aktif.');
      const ws = XLSX.utils.aoa_to_sheet(data);
      ws['!cols'] = headers.map((h) => ({ wch: h === 'nama_siswa' ? 30 : h === 'mata_pelajaran' ? 28 : h === 'kelas' ? 18 : 11 }));
      ws['!freeze'] = { xSplit: 4, ySplit: 1 };
      const guide = XLSX.utils.aoa_to_sheet([
        ['PANDUAN IMPOR NILAI SEMUA PENUGASAN'],
        ['Kolom', 'Petunjuk'],
        ['kelas', 'Nama kelas sesuai penugasan guru. Jangan diubah.'],
        ['mata_pelajaran', 'Nama mata pelajaran sesuai penugasan guru. Jangan diubah.'],
        ['nis', 'NIS siswa. Jangan diubah. Harus sesuai dengan kelas dan penugasan.'],
        ['nama_siswa', 'Nama siswa sebagai referensi.'],
        ['F1–F10', 'Nilai Formatif sesuai nomor TP. Kolom yang tidak digunakan boleh dikosongkan.'],
        ['U1–U10', 'Nilai Sumatif/ulangan harian. Kolom yang tidak digunakan boleh dikosongkan.'],
        ['asts / asas', 'Nilai ASTS dan ASAS 0–100.'],
        ['Penting', 'Jangan mengganti nama kelas atau mata pelajaran. Satu file dapat memuat semua mapel dan kelas yang diampu. File akan diperiksa dan ditampilkan dalam preview sebelum dikonfirmasi. Data FINAL tidak dapat ditimpa.']
      ]);
      guide['!cols'] = [{ wch: 24 }, { wch: 115 }];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Semua Penugasan');
      XLSX.utils.book_append_sheet(wb, guide, 'Panduan');
      XLSX.writeFile(wb, 'Template_Impor_Semua_Penugasan.xlsx');
      setNotice('Template seluruh penugasan berhasil diunduh.');
    } catch (e) {
      setError(e.message || 'Template semua penugasan belum dapat dibuat.');
    } finally { setMultiGradeBusy(false); }
  }

  async function readMultiAssignmentGradeImport(file) {
    setMultiGradeBusy(true); setMultiGradePreview([]); setMultiGradeImportName(file.name); setError(''); setNotice('');
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error('Ukuran file maksimal 5 MB.');
      const XLSX = window.XLSX;
      if (!XLSX) throw new Error('Pembaca Excel belum termuat. Muat ulang halaman.');
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellFormula: false, cellHTML: false });
      const ws = wb.Sheets['Semua Penugasan'] || wb.Sheets[wb.SheetNames[0]];
      if (!ws) throw new Error('Sheet Semua Penugasan tidak ditemukan.');
      const parsed = XLSX.utils.sheet_to_json(ws, { defval: '', raw: false, blankrows: false });
      if (!parsed.length) throw new Error('File tidak berisi baris nilai.');
      if (parsed.length > 1000) throw new Error('Maksimal 1.000 baris siswa per file.');
      const firstHeaders = Object.keys(parsed[0]).map((v) => String(v).trim().toLowerCase());
      if (!['kelas', 'mata_pelajaran', 'nis', 'nama_siswa', 'asts', 'asas'].every((h) => firstHeaders.includes(h)) ||
          !firstHeaders.some((h) => /^f\d+$/.test(h)) || !firstHeaders.some((h) => /^u\d+$/.test(h))) {
        throw new Error('Header tidak sesuai. Unduh dan gunakan template Semua Penugasan.');
      }
      const headerMap = Object.fromEntries(Object.keys(parsed[0]).map((v) => [String(v).trim().toLowerCase(), v]));
      const formativeColumns = firstHeaders.filter((h) => /^f\d+$/.test(h)).sort((a,b)=>Number(a.slice(1))-Number(b.slice(1)));
      const summativeColumns = firstHeaders.filter((h) => /^u\d+$/.test(h)).sort((a,b)=>Number(a.slice(1))-Number(b.slice(1)));
      const assignmentByLabel = new Map(assignments.map((a) => [
        normalizeImportLabel(a.class.className) + '|' + normalizeImportLabel(a.subject.subjectName), a
      ]));
      const rosterCache = new Map();
      const seen = new Set();
      const mapped = [];
      for (let index = 0; index < parsed.length; index++) {
        const item = parsed[index];
        const className = String(item[headerMap.kelas] || '').trim();
        const subjectName = String(item[headerMap.mata_pelajaran] || '').trim();
        const nis = String(item[headerMap.nis] || '').trim();
        const assignment = assignmentByLabel.get(normalizeImportLabel(className) + '|' + normalizeImportLabel(subjectName));
        if (!assignment) throw new Error('Baris ' + (index + 2) + ': kelas atau mata pelajaran tidak termasuk penugasan akun guru ini.');
        if (!nis) throw new Error('Baris ' + (index + 2) + ': NIS wajib diisi.');
        const uniqueKey = assignment.assignmentId + '|' + nis;
        if (seen.has(uniqueKey)) throw new Error('Baris ' + (index + 2) + ': NIS ' + nis + ' duplikat pada ' + subjectName + ' — ' + className + '.');
        seen.add(uniqueKey);
        if (!rosterCache.has(assignment.assignmentId)) {
          const result = await api.teacherGradeList(assignment.class.classId, assignment.subject.subjectId, token);
          rosterCache.set(assignment.assignmentId, result.students || []);
        }
        const found = rosterCache.get(assignment.assignmentId).find((row) => String(row.student.nis || '').trim() === nis);
        if (!found) throw new Error('Baris ' + (index + 2) + ': NIS ' + nis + ' tidak ditemukan pada ' + subjectName + ' — ' + className + '.');
        if (found.grade?.status === 'FINAL') throw new Error('Baris ' + (index + 2) + ': nilai ' + found.student.fullName + ' sudah FINAL dan tidak dapat diubah.');
        const parseValues = (columns, label, preserveSlots) => columns.map((key) => {
          const raw = String(item[headerMap[key]] ?? '').trim();
          if (!raw) return preserveSlots ? '' : null;
          const value = Number(raw.replace(',', '.'));
          if (!Number.isFinite(value) || value < 0 || value > 100) throw new Error('Baris ' + (index + 2) + ': nilai ' + label + ' harus 0–100.');
          return value;
        }).filter((v) => v !== null);
        const formativeScores = parseValues(formativeColumns, 'Formatif', true);
        const summativeScores = parseValues(summativeColumns, 'Sumatif', false);
        const astsRaw = String(item[headerMap.asts] ?? '').trim();
        const asasRaw = String(item[headerMap.asas] ?? '').trim();
        const astsScore = astsRaw ? Number(astsRaw.replace(',', '.')) : '';
        const asasScore = asasRaw ? Number(asasRaw.replace(',', '.')) : '';
        if ((astsScore !== '' && (!Number.isFinite(astsScore) || astsScore < 0 || astsScore > 100)) ||
            (asasScore !== '' && (!Number.isFinite(asasScore) || asasScore < 0 || asasScore > 100))) {
          throw new Error('Baris ' + (index + 2) + ': ASTS dan ASAS harus 0–100 atau dikosongkan.');
        }
        if (!formativeScores.some((v) => v !== '') || !summativeScores.length || astsScore === '' || asasScore === '') {
          throw new Error('Baris ' + (index + 2) + ': lengkapi minimal satu Formatif, satu Sumatif, ASTS, dan ASAS.');
        }
        mapped.push({
          assignmentId: assignment.assignmentId, classId: assignment.class.classId, subjectId: assignment.subject.subjectId,
          className: assignment.class.className, subjectName: assignment.subject.subjectName,
          studentId: found.student.studentId, studentName: found.student.fullName, nis,
          formativeScores, summativeScores, asatScore: astsScore, asasScore: asasScore
        });
      }
      setMultiGradePreview(mapped);
      setNotice(mapped.length + ' baris valid dari ' + new Set(mapped.map((x) => x.assignmentId)).size + ' penugasan. Periksa preview sebelum impor.');
    } catch (e) {
      setMultiGradePreview([]);
      setError(e.message || 'File Excel tidak dapat divalidasi.');
    } finally { setMultiGradeBusy(false); }
  }

  async function saveMultiAssignmentGradeImport() {
    if (multiGradeSaving || !multiGradePreview.length || locked) return;
    setMultiGradeSaving(true); setError(''); setNotice('');
    try {
      const grouped = new Map();
      multiGradePreview.forEach((item) => {
        if (!grouped.has(item.assignmentId)) grouped.set(item.assignmentId, {
          classId: item.classId, subjectId: item.subjectId, items: []
        });
        grouped.get(item.assignmentId).items.push({
          studentId: item.studentId, formativeScores: item.formativeScores,
          summativeScores: item.summativeScores, asatScore: item.asatScore, asasScore: item.asasScore
        });
      });
      const result = await api.importTeacherGradesMulti([...grouped.values()], token);
      await loadAssignments();
      if (result.partial) {
        const remainingKeys = new Set();
        [...grouped.entries()].forEach(([assignmentId, group], groupIndex) => {
          const savedInGroup = Number(result.groups?.[groupIndex]?.saved) || 0;
          group.items.slice(savedInGroup).forEach((item) => remainingKeys.add(assignmentId + '|' + item.studentId));
        });
        setMultiGradePreview(multiGradePreview.filter((item) => remainingKeys.has(item.assignmentId + '|' + item.studentId)));
        if (activeAssignment) await loadGrades(activeAssignment);
        setError('Impor berhenti setelah ' + result.saved + ' dari ' + result.total + ' baris tersimpan. Baris yang belum tersimpan tetap berada di preview agar dapat diperiksa. Kelompok penugasan ke-' + result.failedGroup + ' gagal pada siswa ' + (result.failed?.studentId || '—') + ': ' + (result.failed?.message || 'validasi server gagal') + '.');
      } else {
        setMultiGradePreview([]);
        setMultiGradeImportName('');
        setNotice(result.saved + ' nilai draft berhasil diimpor dari ' + grouped.size + ' penugasan. Periksa kembali tabel nilai sebelum finalisasi.');
        if (activeAssignment) await loadGrades(activeAssignment);
      }
    } catch (e) {
      setError('Impor belum dapat diselesaikan: ' + (e.message || 'kesalahan server') + '. Muat ulang daftar nilai sebelum mencoba kembali.');
    } finally { setMultiGradeSaving(false); }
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
      {activeTab !== 'nilai' && <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-700">Ruang Guru</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Ruang Guru</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Kelola nilai dan capaian belajar siswa untuk setiap mata pelajaran dan kelas yang ditugaskan kepada Anda.</p>
        </div>
        {term && <div className="rounded-xl border border-line bg-white px-3.5 py-2.5 text-xs text-muted"><span className="font-semibold text-ink">{term.academicYear}</span><span className="mx-2 text-slate-300">·</span>{term.semester}</div>}
      </div>}

      {['penugasan', 'capaian'].includes(activeTab) && <section aria-label="Tahapan kerja guru" className="rounded-2xl border border-brand-100 bg-brand-50/60 p-4 sm:p-5">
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

      {activeTab === 'nilai' && <section aria-label="Pilihan kelas, mata pelajaran, dan semester" className="rounded-xl border border-line bg-white p-4 shadow-card sm:p-5">
        {loadingAssignments ? (
          <div className="flex items-center justify-center gap-3 py-4 text-sm text-muted" role="status"><span className="h-5 w-5 animate-spin rounded-full border-2 border-brand-100 border-t-brand-600"></span>Memuat penugasan…</div>
        ) : assignments.length ? (
          <div className="grid gap-3 md:grid-cols-3">
            <div><label className="form-label" htmlFor="teacher-grade-class">KELAS</label><select id="teacher-grade-class" className="field-control" value={activeAssignment?.class?.classId || ''} onChange={(event) => {
              const nextClass = event.target.value;
              const nextAssignment = assignments.find((item) => String(item.class?.classId) === String(nextClass) && String(item.subject?.subjectId) === String(activeAssignment?.subject?.subjectId))
                || assignments.find((item) => String(item.class?.classId) === String(nextClass));
              if (nextAssignment) setActiveKey(nextAssignment.assignmentId);
            }}>{classOptions.map((item) => <option key={item.classId} value={item.classId}>{item.className}</option>)}</select></div>
            <div><label className="form-label" htmlFor="teacher-grade-subject">MATA PELAJARAN</label><select id="teacher-grade-subject" className="field-control" value={activeAssignment?.assignmentId || ''} onChange={(event) => setActiveKey(event.target.value)} disabled={!selectedClassAssignments.length}>{selectedClassAssignments.map((item) => <option key={item.assignmentId} value={item.assignmentId}>{item.subject?.subjectName || 'Mata pelajaran'}</option>)}</select></div>
            <div><label className="form-label" htmlFor="teacher-grade-semester">SEMESTER</label><select id="teacher-grade-semester" className="field-control" value={term?.semester || ''} disabled><option value={term?.semester || ''}>{formatSemester(term?.semester)}</option></select></div>
          </div>
        ) : (
          <div className="rounded-lg bg-canvas px-4 py-6 text-center text-sm text-muted">Belum ada penugasan aktif. Hubungi administrator untuk menetapkan kelas dan mata pelajaran.</div>
        )}
      </section>}

      {['penugasan', 'capaian'].includes(activeTab) && <section className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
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
        <>
        <div className="flex flex-col gap-3 rounded-xl border border-brand-200 bg-brand-50/70 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-bold text-brand-900">Input Penilaian</p>
            <p className="mt-1 text-xs leading-5 text-brand-800">CP/TP, Formatif, Sumatif, ASTS, dan ASAS dapat diisi kapan saja, dalam urutan apa pun. Setiap TP terhubung dengan nilai Formatif bernomor sama.</p>
          </div>
          <span className="shrink-0 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-brand-800">Bebas urutan input</span>
        </div>
        {locked && <div role="alert" className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-amber-950">
          <LockKeyhole size={18} className="mt-0.5 shrink-0 text-amber-700" />
          <div>
            <p className="text-sm font-bold">Input nilai sedang dikunci oleh Admin.</p>
            <p className="mt-1 text-xs leading-5">Kolom Formatif dan Sumatif dinonaktifkan karena semester {formatSemester(term?.semester || activeAssignment.semester)} tahun ajaran {term?.academicYear || activeAssignment.academicYear} sedang dikunci. Minta Admin membuka kunci melalui menu Admin → Kunci Semester, lalu muat ulang halaman ini.</p>
          </div>
        </div>}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            {label:'JUMLAH SISWA',value:rows.length},
            {label:'SUDAH DIISI',value:activeComponentFilledCount},
            {label:'BELUM LENGKAP',value:Math.max(0,rows.length-activeComponentFilledCount)},
            {label:'STATUS PENILAIAN',value:gradeTableDirtyCount || gradeTableRows.some(row=>row.grade?.status==='DRAFT')?'DRAFT':'SIAP DIPERIKSA'}
          ].map((item)=><div key={item.label} className="rounded-xl border border-line bg-white px-4 py-3 shadow-card"><p className="text-[10px] font-semibold tracking-wide text-muted">{item.label}</p><p className="mt-1 text-xl font-bold tabular-nums text-ink">{item.value}</p></div>)}
        </div>

        <section className="rounded-xl border border-line bg-white p-4 shadow-card sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0"><h2 className="text-base font-bold text-ink">Daftar Nilai Siswa</h2><p className="mt-0.5 text-xs text-muted">Gunakan tabel untuk mengisi atau memperbaiki nilai secara langsung.</p></div>
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              <input type="search" className="field-control min-h-10 w-full sm:w-52" value={studentSearch} onChange={event=>{setStudentSearch(event.target.value);setStudentPage(1);}} placeholder="Cari nama siswa atau NIS…" aria-label="Cari siswa"/>
              <details className="excel-action-menu relative shrink-0">
                <summary className="inline-flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-lg bg-[#14325C] px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-[#102849]">⇅ Excel: Unduh / Unggah <ChevronDown size={15}/></summary>
                <div className="excel-action-popover">
                  <button type="button" disabled={locked||loadingGrades||loadingTpData||!rows.length||multiGradeBusy} onClick={(event)=>{downloadGradeTemplate();event.currentTarget.closest('details')?.removeAttribute('open');}} className="excel-action-item">↓ Unduh template mapel/kelas ini</button>
                  <label className={'excel-action-item cursor-pointer '+(locked||gradeImportBusy||loadingGrades||loadingTpData||gradeTableDirtyCount>0||multiGradePreview.length?'pointer-events-none opacity-50':'')}>↑ Unggah Excel mapel/kelas ini<input type="file" accept=".xlsx,.xls" className="hidden" disabled={locked||gradeImportBusy||loadingGrades||loadingTpData||gradeTableDirtyCount>0||multiGradePreview.length>0} onChange={async e=>{const input=e.currentTarget;const menu=input.closest('details');const file=input.files?.[0];if(file)await readGradeImport(file);input.value='';menu?.removeAttribute('open');}}/></label>
                  <div className="my-1 border-t border-line"></div>
                  <button type="button" disabled={locked||multiGradeBusy||!assignments.length||gradeTableDirtyCount>0} onClick={(event)=>{downloadAllAssignmentsGradeTemplate();event.currentTarget.closest('details')?.removeAttribute('open');}} className="excel-action-item">↓ Unduh template semua penugasan</button>
                  <label className={'excel-action-item cursor-pointer '+(locked||multiGradeBusy||gradeTableDirtyCount>0||gradeImportPreview.length?'pointer-events-none opacity-50':'')}>↑ Unggah satu Excel semua penugasan<input type="file" accept=".xlsx,.xls" className="hidden" disabled={locked||multiGradeBusy||gradeTableDirtyCount>0||gradeImportPreview.length>0} onChange={async e=>{const input=e.currentTarget;const menu=input.closest('details');const file=input.files?.[0];if(file)await readMultiAssignmentGradeImport(file);input.value='';menu?.removeAttribute('open');}}/></label>
                </div>
              </details>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Komponen penilaian">
              {['Formatif','Sumatif','ASTS','ASAS'].map((component)=><button key={component} type="button" role="tab" aria-selected={activeGradeComponent===component} onClick={()=>setActiveGradeComponent(component)} className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${activeGradeComponent===component?'bg-[#14325C] text-white':'bg-canvas text-muted hover:bg-slate-100'}`}>{component}</button>)}
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div><h3 className="text-sm font-bold text-ink">Nilai {activeGradeComponent}</h3><p className="mt-1 text-[11px] text-muted">{activeGradeComponent==='Formatif'?'Rata-rata seluruh nilai formatif dihitung otomatis.':activeGradeComponent==='Sumatif'?'Rata-rata seluruh nilai sumatif dihitung otomatis.':'Masukkan satu nilai '+activeGradeComponent+' untuk setiap siswa.'}</p></div>
            <div className="flex items-center gap-2">
              {activeGradeComponent==='Formatif'&&<button type="button" className="button-secondary min-h-9 px-3 text-xs" disabled={locked||gradeTableSaving||bulkFinalizing||formativeColumnCount>=10||gradeImportPreview.length>0} onClick={()=>setFormativeColumnCount(v=>Math.min(10,v+1))}>＋ Tambah kolom</button>}
              {activeGradeComponent==='Sumatif'&&<button type="button" className="button-secondary min-h-9 px-3 text-xs" disabled={locked||gradeTableSaving||bulkFinalizing||summativeColumnCount>=10||gradeImportPreview.length>0} onClick={()=>setSummativeColumnCount(v=>Math.min(10,v+1))}>＋ Tambah kolom</button>}
            </div>
          </div>

          {multiGradePreview.length>0&&<div className="mt-4 overflow-hidden rounded-xl border border-blue-200">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-blue-50 px-3 py-3">
              <div><p className="text-xs font-semibold text-blue-900">Preview semua penugasan · {multiGradePreview.length} baris valid</p><p className="mt-1 text-[10px] text-blue-800">{new Set(multiGradePreview.map((item)=>item.assignmentId)).size} kombinasi kelas dan mata pelajaran. Belum ada nilai yang disimpan.</p></div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="button-secondary min-h-9 px-3 text-xs" disabled={multiGradeSaving} onClick={()=>{setMultiGradePreview([]);setMultiGradeImportName('');}}>Batalkan</button>
                <button type="button" disabled={multiGradeSaving||locked} onClick={saveMultiAssignmentGradeImport} className="button-primary min-h-9 px-3 text-xs">{multiGradeSaving?'Mengimpor…':'Konfirmasi impor semua'}</button>
              </div>
            </div>
            <div className="max-h-72 overflow-auto">
              <table className="w-full min-w-[900px] text-left text-xs">
                <thead className="sticky top-0 bg-canvas text-muted"><tr>{['Kelas','Mata pelajaran','NIS','Nama siswa','Formatif','Sumatif','ASTS','ASAS'].map(label=><th key={label} className="px-3 py-2 font-semibold">{label}</th>)}</tr></thead>
                <tbody>{multiGradePreview.slice(0,150).map((item,index)=><tr key={item.assignmentId+'-'+item.studentId+'-'+index} className="border-t border-line"><td className="px-3 py-2">{item.className}</td><td className="px-3 py-2">{item.subjectName}</td><td className="px-3 py-2 tabular-nums">{item.nis}</td><td className="px-3 py-2 font-medium">{item.studentName}</td><td className="px-3 py-2">{item.formativeScores.filter(v=>v!=='').join(', ')}</td><td className="px-3 py-2">{item.summativeScores.join(', ')}</td><td className="px-3 py-2">{item.asatScore}</td><td className="px-3 py-2">{item.asasScore}</td></tr>)}</tbody>
              </table>
            </div>
            {multiGradePreview.length>150&&<p className="px-3 py-2 text-[11px] text-muted">Menampilkan 150 dari {multiGradePreview.length} baris valid.</p>}
          </div>}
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

          <div className="mt-3 overflow-hidden rounded-lg border border-line">
            {loadingGrades || loadingTpData ? <div className="flex items-center justify-center gap-3 px-4 py-12 text-sm text-muted" role="status"><span className="h-5 w-5 animate-spin rounded-full border-2 border-brand-100 border-t-brand-600"></span>Memuat tabel penilaian…</div> : !rows.length ? <div className="px-4 py-12 text-center text-sm text-muted">Belum ada siswa aktif pada kelas atau kelompok penugasan ini.</div> : (
              <div className="max-h-[68vh] overflow-auto">
                <table className="w-full min-w-[650px] border-collapse text-left text-xs">
                  <thead className="sticky top-0 z-10 bg-canvas text-[10px] text-muted"><tr>
                    <th className="w-12 border-b border-line px-3 py-3 text-center">No.</th><th className="w-24 border-b border-line px-3 py-3">NIS</th><th className="min-w-[190px] border-b border-line px-3 py-3">Nama Siswa</th>
                    {(activeGradeComponent==='Formatif'?Array.from({length:Math.max(formativeColumnCount,...tpList.map(tp=>Number(tp.sequence)||0),1)},(_,i)=>'F'+(i+1)):activeGradeComponent==='Sumatif'?Array.from({length:summativeColumnCount},(_,i)=>'U'+(i+1)):[activeGradeComponent]).map((label,index)=>{
                      const canDelete = activeGradeComponent==='Formatif' ? (!tpList.length && formativeColumnCount>1) : activeGradeComponent==='Sumatif' ? summativeColumnCount>1 : false;
                      const sequence = index + 1;
                      const hasTp = activeGradeComponent==='Formatif' && tpList.some(tp=>Number(tp.sequence)===sequence);
                       return <th key={label} className="border-b border-line px-2 py-3 text-center"><div className="flex flex-col items-center justify-center gap-0.5"><span>{label}</span>{hasTp&&<span className="text-[9px] font-medium text-muted">TP {sequence}</span>}{canDelete&&<button type="button" title={'Hapus kolom '+label} aria-label={'Hapus kolom '+label} onClick={()=>requestRemoveGradeColumn(activeGradeComponent==='Formatif'?'formatif':'sumatif',index)} className="inline-flex h-5 w-5 items-center justify-center rounded-full text-sm font-bold leading-none text-red-600 hover:bg-red-50">×</button>}</div></th>;
                    })}
                    <th className="w-24 border-b border-line px-2 py-3 text-center">Rata-rata</th>
                  </tr></thead>
                  <tbody>
                    {visibleRows.map(({student},rowIndex)=>{const row=gradeTableRows.find(item=>String(item.student.studentId)===String(student.studentId));if(!row)return null;const {grade,draft}=row;const isFinal=grade?.status==='FINAL';const disabled=locked||gradeTableSaving||bulkFinalizing||loadingGrades||loadingTpData||gradeImportPreview.length>0||isFinal;const fields=activeGradeComponent==='Formatif'?'formativeScores':activeGradeComponent==='Sumatif'?'summativeScores':null;const cells=activeGradeComponent==='Formatif'?row.formativeScores:activeGradeComponent==='Sumatif'?row.summativeScores:[activeGradeComponent==='ASTS'?row.asatScore:row.asasScore];const avg=activeGradeComponent==='Formatif'?row.formativeAverage:activeGradeComponent==='Sumatif'?row.summativeAverage:cells[0];return <tr key={student.studentId} className="border-t border-line hover:bg-slate-50">
                      <td className="px-3 py-2.5 text-center tabular-nums text-muted">{(studentPage-1)*studentPageSize+rowIndex+1}</td><td className="px-3 py-2.5 tabular-nums text-muted">{student.nis||'—'}</td><td className="px-3 py-2.5"><span className="font-semibold text-ink">{student.fullName}</span>{draft.dirty&&<span className="mt-1 block text-[10px] font-semibold text-amber-700">Ada perubahan</span>}</td>
                      {cells.map((value,index)=><td key={index} className="px-2 py-2 text-center"><input type="number" min="0" max="100" step="0.01" inputMode="decimal" className="grade-input min-h-9 w-[62px] rounded-md border border-line bg-white px-1 text-center text-xs font-semibold tabular-nums outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-50 disabled:bg-slate-50" value={activeGradeComponent==='Formatif'?draft.formativeScores[index]??'':activeGradeComponent==='Sumatif'?draft.summativeScores[index]??'':activeGradeComponent==='ASTS'?draft.asatScore??'':draft.asasScore??''} disabled={disabled||bulkFinalizing} onChange={event=>fields?updateGradeTableCell(student.studentId,fields,index,event.target.value):updateGradeTableComponent(student.studentId,activeGradeComponent==='ASTS'?'asatScore':'asasScore',event.target.value)} aria-label={activeGradeComponent+' '+student.fullName}/></td>)}
                      <td className="px-2 py-2 text-center font-bold tabular-nums text-brand-700">{avg===null||avg===undefined||avg===''?'—':Number(avg).toLocaleString('id-ID',{maximumFractionDigits:2})}</td>
                    </tr>})}
                    {!filteredStudentRows.length&&<tr><td colSpan={4 + (activeGradeComponent==='Formatif' ? (Math.max(formativeColumnCount,...tpList.map(tp=>Number(tp.sequence)||0),1)) : activeGradeComponent==='Sumatif' ? summativeColumnCount : 1)} className="px-4 py-10 text-center text-sm text-muted">Siswa tidak ditemukan.</td></tr>}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <div className="mt-3 flex flex-col gap-3 border-t border-line pt-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted">Periksa nilai sebelum menyimpan perubahan.</p>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <span className="mr-1 text-[11px] text-muted">{gradeTableDirtyCount} baris belum disimpan</span>
              <button type="button" className="button-secondary min-h-10 px-4 text-xs" onClick={saveGradeTableDrafts} disabled={locked||gradeTableSaving||bulkFinalizing||loadingGrades||loadingTpData||gradeImportPreview.length>0||gradeTableDirtyCount===0}>
                <Save size={14} className="mr-1.5"/>{gradeTableSaving && !bulkFinalizing ? (gradeTableSaveProgress || 'Menyimpan…') : 'Simpan Draft'}
              </button>
              <button type="button" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#14325C] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#102849] disabled:cursor-not-allowed disabled:opacity-50" onClick={openBulkFinalize} disabled={locked||gradeTableSaving||bulkFinalizing||loadingGrades||loadingTpData||gradeImportPreview.length>0||finalizableCount===0}>
                <ShieldCheck size={14}/>{bulkFinalizing ? (gradeTableSaveProgress || 'Memproses…') : 'Simpan Penilaian'}
              </button>
            </div>
          </div>
          <p className="mt-2 text-[11px] leading-5 text-muted">Nilai akhir dihitung dari rata-rata Formatif, Sumatif, ASTS, dan ASAS; masing-masing berbobot 25%. Semua komponen dapat diisi dalam urutan apa pun. TP membaca nilai Formatif bernomor sama ketika nilai tersebut tersedia.</p>
          <Pagination page={studentPage} pageSize={studentPageSize} total={filteredStudentRows.length} onPageChange={setStudentPage} onPageSizeChange={(size)=>{setStudentPageSize(size);setStudentPage(1);}}/>
          {bulkFinalizeTarget&&<div className="fixed inset-0 z-[96] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm" onMouseDown={(event)=>{if(event.target===event.currentTarget&&!bulkFinalizing)setBulkFinalizeTarget(null);}}>
            <section role="alertdialog" aria-modal="true" aria-labelledby="teacher-bulk-finalize-title" className="w-full max-w-md rounded-2xl border border-line bg-white p-5 shadow-2xl animate-[modal-enter_180ms_ease-out]">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><ShieldCheck size={21}/></div>
              <h2 id="teacher-bulk-finalize-title" className="mt-4 text-base font-bold text-ink">Simpan dan finalisasi penilaian?</h2>
              <p className="mt-2 text-xs leading-5 text-muted">Draft yang belum disimpan akan disimpan terlebih dahulu. Setelah itu, <strong className="text-ink">{bulkFinalizeTarget.readyCount} siswa</strong> dengan seluruh komponen nilai lengkap akan difinalisasi dan dikunci. <strong className="text-ink">{bulkFinalizeTarget.incompleteCount} siswa</strong> yang belum lengkap tetap dapat dilanjutkan nanti.</p>
              <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button type="button" className="button-secondary" disabled={bulkFinalizing} onClick={()=>setBulkFinalizeTarget(null)}>Batal</button>
                <button type="button" className="button-primary gap-2" disabled={bulkFinalizing} onClick={confirmBulkFinalize}><ShieldCheck size={15}/>{bulkFinalizing ? (gradeTableSaveProgress || 'Memproses…') : 'Ya, simpan penilaian'}</button>
              </div>
            </section>
          </div>}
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
        </>
      )}

      {activeTab === 'capaian' && activeAssignment && (
        <section className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h2 className="text-base font-semibold text-ink">Capaian Kompetensi</h2><p className="mt-1 max-w-3xl text-xs leading-5 text-muted">Kelola tujuan pembelajaran dan lihat capaian setiap siswa. Nilai Formatif ditautkan ke TP dengan nomor yang sama. CP/TP dan nilai dapat diisi kapan saja tanpa urutan wajib.</p><div className="mt-2 flex flex-wrap gap-2 text-[11px]"><span className="rounded-lg border border-line bg-canvas px-2.5 py-1.5 text-ink"><strong>Mapel:</strong> {activeAssignment.subject?.subjectName || "—"}</span><span className="rounded-lg border border-line bg-canvas px-2.5 py-1.5 text-ink"><strong>Tingkat:</strong> {activeAssignment.class?.tingkat ? `Kelas ${activeAssignment.class.tingkat}` : activeAssignment.class?.isElective ? "Kelompok pilihan · mengikuti tingkat peserta" : "—"}</span><span className="rounded-lg border border-line bg-canvas px-2.5 py-1.5 text-ink"><strong>Kelas/kelompok:</strong> {activeAssignment.class?.className || "—"}</span></div></div>
            <span className="rounded-full bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700">{tpList.length} TP · {rows.length} siswa</span>
          </div>
          {loadingGrades || loadingTpData ? <div className="mt-4 flex items-center justify-center gap-3 rounded-xl border border-line px-4 py-8 text-sm text-muted"><span className="h-5 w-5 animate-spin rounded-full border-2 border-brand-100 border-t-brand-600"></span>Memuat data Capaian Kompetensi…</div> : <>
          <div className="mt-4 rounded-xl border border-line bg-canvas p-4">
            <p className="mb-3 text-xs font-semibold text-ink">Daftar Tujuan Pembelajaran</p>
            <div className="grid gap-3 md:grid-cols-[110px_minmax(0,1fr)_auto]">
              <div><label className="form-label">Nomor TP / Formatif</label><input type="number" min="1" max="99" className="field-control" value={tpSequence} onChange={e=>setTpSequence(e.target.value)} disabled={locked||tpSaving||Boolean(editingTpId)}/></div>
              <div><label className="form-label">Rumusan tujuan pembelajaran</label><input className="field-control" value={tpTitle} onChange={e=>setTpTitle(e.target.value)} placeholder="Contoh: Menerapkan struktur kontrol dalam program" disabled={locked||tpSaving}/></div>
              <div className="flex items-end gap-2">
                {editingTpId ? <>
                  <button type="button" className="button-secondary" disabled={tpSaving} onClick={()=>{setEditingTpId('');setTpTitle('');setTpSequence(String(Math.max(0,...tpList.map(tp=>Number(tp.sequence)||0))+1));}}>Batal</button>
                  <button type="button" disabled={locked||tpSaving||!tpTitle.trim()||!Number(tpSequence)} onClick={async()=>{
                    setTpSaving(true);setError('');setNotice('');
                    try{await api.saveTeacherTp({tpId:editingTpId,classId:activeAssignment.class.classId,subjectId:activeAssignment.subject.subjectId,sequence:Number(tpSequence),title:tpTitle.trim()},token);setNotice('Tujuan pembelajaran berhasil diperbarui.');setEditingTpId('');setTpTitle('');await loadTpData(activeAssignment,'');}
                    catch(e){setError(e.message||'TP belum dapat diperbarui.');}finally{setTpSaving(false);}
                  }} className="button-primary whitespace-nowrap">{tpSaving?'Menyimpan…':'Simpan perubahan'}</button>
                </> : <button type="button" disabled={locked||tpSaving||!tpTitle.trim()||!Number(tpSequence)} onClick={addTpDefinitionToDrafts} className="button-primary whitespace-nowrap">＋ Tambah ke daftar</button>}
              </div>
            </div>
            <p className="mt-2 text-[11px] leading-5 text-muted">{editingTpId?'Nomor TP tetap agar pasangan nilai Formatif tidak berubah.':'Nomor TP terhubung dengan nilai Formatif bernomor sama. TP dapat dibuat dengan nomor berapa pun dan tidak wajib berurutan.'}</p>
            {tpDefinitionDrafts.length>0&&<div className="mt-4 overflow-hidden rounded-lg border border-line bg-white">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2.5">
                <div><p className="text-xs font-semibold text-ink">Daftar TP yang belum disimpan</p><p className="mt-0.5 text-[11px] text-muted">Isi beberapa TP terlebih dahulu, lalu simpan sekaligus.</p></div>
                <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-semibold text-amber-800">{tpDefinitionDrafts.length} baris draft</span>
              </div>
              <div className="divide-y divide-slate-100">
                {tpDefinitionDrafts.map((item,index)=><div key={item.draftId} className="grid gap-2 px-3 py-3 md:grid-cols-[110px_minmax(0,1fr)_auto] md:items-end">
                  <div><label className="form-label">Formatif {item.sequence} · TP {item.sequence}</label><input type="number" min="1" max="99" className="field-control min-h-10" value={item.sequence} disabled={locked||tpSaving} onChange={e=>updateTpDefinitionDraft(item.draftId,'sequence',e.target.value)}/></div>
                  <div><label className="form-label">Rumusan tujuan pembelajaran</label><input className="field-control min-h-10" value={item.title} disabled={locked||tpSaving} placeholder="Tulis rumusan TP…" onChange={e=>updateTpDefinitionDraft(item.draftId,'title',e.target.value)}/></div>
                  <button type="button" className="button-secondary min-h-10 px-3 text-xs text-red-700" disabled={locked||tpSaving} onClick={()=>removeTpDefinitionDraft(item)}>Hapus</button>
                </div>)}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-slate-50 px-3 py-3">
                <button type="button" className="button-secondary min-h-10 px-3 text-xs" disabled={locked||tpSaving||tpDefinitionDrafts.length>=20} onClick={()=>{
                  const nextSequence=getNextTpSequence(tpList,tpDefinitionDrafts);
                  setTpDefinitionDrafts(current=>[...current,{draftId:'tp-draft-'+(++tpDefinitionDraftIdRef.current),sequence:String(nextSequence),title:''}]);
                }}>＋ Tambah baris TP</button>
                <button type="button" className="button-primary min-h-10 px-4 text-xs" disabled={locked||tpSaving||tpDefinitionDrafts.length===0} onClick={saveTpDefinitionDrafts}>{tpSaving?'Menyimpan TP…':'Simpan daftar TP ('+tpDefinitionDrafts.length+')'}</button>
              </div>
            </div>}
          </div>
          {tpList.length>0 && <div className="mt-4 rounded-xl border border-line p-4">
            <div className="mb-3"><p className="text-xs font-semibold text-ink">Daftar Capaian Tujuan Pembelajaran</p><p className="mt-1 text-[11px] leading-5 text-muted">Sistem memasangkan TP dan nilai Formatif secara otomatis berdasarkan nomor yang sama. Tidak perlu memilih TP. Nilai Formatif 1 terhubung ke TP 1, Formatif 2 ke TP 2, dan seterusnya.</p></div>
            <div className="overflow-x-auto rounded-xl border border-line">
              <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                <thead className="bg-canvas text-[10px] uppercase tracking-wide text-muted">
                  <tr><th className="w-10 px-3 py-3 text-center">No.</th><th className="min-w-[180px] px-3 py-3">Nama siswa / NIS</th>
                    {tpList.map(tp=><th key={tp.tpId} className="min-w-[190px] px-3 py-3 align-top"><div className="font-semibold text-ink">Formatif {tp.sequence} · TP {tp.sequence}</div><div className="mt-1 normal-case tracking-normal text-muted">{tp.title}</div><div className="mt-2 flex gap-2 normal-case tracking-normal"><button type="button" disabled={locked||tpSaving} className="text-brand-700 hover:underline" onClick={()=>{setEditingTpId(tp.tpId);setTpSequence(String(tp.sequence));setTpTitle(tp.title);window.scrollTo({top:0,behavior:'smooth'});}}>Edit</button><button type="button" disabled={locked||tpSaving} className="text-red-700 hover:underline" onClick={()=>{const tpToDelete=tp;const previousIndex=tpList.findIndex(item=>String(item.tpId)===String(tpToDelete.tpId));requestDelete({title:'Hapus Tujuan Pembelajaran?',itemLabel:`TP ${tpToDelete.sequence} — ${tpToDelete.title}`,scope:'CAPAIAN',eventKey:'teacher-tp',description:'TP akan disembunyikan terlebih dahulu. Anda masih memiliki 6,5 detik untuk Undo sebelum penghapusan diproses. TP yang sudah memiliki capaian siswa atau nilai FINAL tetap akan ditolak oleh sistem.',successMessage:`TP ${tpToDelete.sequence} berhasil dihapus.`,onOptimistic:()=>{setTpList(current=>current.filter(item=>String(item.tpId)!==String(tpToDelete.tpId)));setEditingTpId('');setTpTitle('');setError('');setNotice('');},onUndo:()=>{setTpList(current=>{if(current.some(item=>String(item.tpId)===String(tpToDelete.tpId)))return current;const restored=[...current];restored.splice(Math.min(Math.max(previousIndex,0),restored.length),0,tpToDelete);return restored;});},onCommit:async()=>{setTpSaving(true);try{await api.deleteTeacherTp(tpToDelete.tpId,activeAssignment.class.classId,activeAssignment.subject.subjectId,token);}finally{setTpSaving(false);}}});}}>Hapus</button></div></th>)}
                  </tr>
                </thead>
                <tbody>{visibleTpRows.map(({student,grade},index)=>{const final=grade?.status==='FINAL';return <tr key={student.studentId} className="border-t border-line align-top">
                  <td className="px-3 py-3 text-center tabular-nums text-muted">{(tpPage-1)*tpPageSize+index+1}</td>
                  <td className="px-3 py-3"><p className="font-semibold text-ink">{student.fullName}</p><p className="mt-1 text-[10px] text-muted">NIS {student.nis||'—'}</p><span className={final?'mt-2 inline-flex rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-700':'mt-2 inline-flex rounded-full bg-slate-100 px-2 py-1 text-[10px] text-muted'}>{final?'FINAL':'DRAFT / BELUM FINAL'}</span></td>
                  {tpList.map(tp=>{const scoreIndex=Math.max(0,Number(tp.sequence||1)-1);const score=grade?.formativeScores?.[scoreIndex]??'';const savedAchievement=tpAchievements.find(item=>String(item.tpId)===String(tp.tpId)&&String(item.studentId)===String(student.studentId));const legacyScore=savedAchievement?getTpScoreForStudent(tpAchievements,tp.tpId,student.studentId):'';const value=score!==''?score:legacyScore;const filled=value!==''&&value!==null&&value!==undefined;return <td key={tp.tpId} className="px-3 py-3"><div className={filled?'inline-flex min-w-16 justify-center rounded-lg bg-brand-50 px-3 py-2 text-xs font-semibold tabular-nums text-brand-700':'text-xs text-muted'}>{filled?Number(value).toLocaleString('id-ID',{maximumFractionDigits:2}):'Belum diisi'}</div><p className="mt-1 text-[10px] text-muted">Diambil otomatis dari Formatif {tp.sequence}</p></td>;})}
                </tr>;})}
                {!visibleTpRows.length&&<tr><td colSpan={tpList.length+2} className="px-4 py-8 text-center text-muted">{rows.length?'Siswa tidak ditemukan.':'Belum ada siswa pada kelas ini.'}</td></tr>}</tbody>
              </table>
            </div>
            <Pagination page={tpPage} pageSize={tpPageSize} total={filteredTpRows.length} onPageChange={setTpPage} onPageSizeChange={(size)=>{setTpPageSize(size);setTpPage(1);}} />
            <p className="mt-3 text-[11px] leading-5 text-muted">Nilai pada setiap kolom dibaca otomatis dari Formatif dengan nomor yang sama pada menu Input Penilaian. Untuk memperbaiki nilai, buka Input Penilaian dan ubah kolom Formatif terkait.</p>
          </div>}
          {!tpList.length&&<div className="mt-4 rounded-xl bg-canvas p-5 text-center text-sm text-muted">Belum ada TP. Susun daftar tujuan pembelajaran di bagian atas. Setelah disimpan, seluruh pasangan TP dan Formatif akan tampil otomatis di sini.</div>}
          <p className="mt-4 text-[11px] leading-5 text-muted">Data TP dan penilaiannya tersimpan terpisah untuk setiap guru, mata pelajaran, kelas, tahun ajaran, dan semester. Ringkasan rapor menggunakan capaian TP yang telah disimpan.</p>
          </>}
        </section>
      )}
      
      {activeTab === 'preview' && <section className="space-y-4 rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
        <div><h2 className="text-base font-semibold text-ink">Pratinjau rapor mata pelajaran</h2><p className="mt-1 text-xs leading-5 text-muted">Rapor menampilkan hanya mata pelajaran sesuai penugasan guru yang dipilih. Nilai DRAFT dan capaian yang sudah tersimpan tetap ditampilkan untuk pemeriksaan; statusnya diberi penanda DRAFT.</p></div>
        {assignments.length ? <>
          <div className="no-print grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
            <div><label className="form-label" htmlFor="teacher-preview-assignment">Pilih kelas / penugasan</label><select id="teacher-preview-assignment" className="field-control" value={activeKey} onChange={(event) => { setPreviewReports([]); setSelectedStudentId(''); setActiveKey(event.target.value); }}><option value="">Pilih penugasan</option>{assignments.map((assignment) => <option key={assignment.assignmentId} value={assignment.assignmentId}>{assignment.class?.className || 'Kelas'} · {assignment.subject?.subjectName || 'Mapel'}</option>)}</select></div>
            <div><label className="form-label" htmlFor="teacher-preview-student">Pilih siswa</label><select id="teacher-preview-student" className="field-control" value={selectedStudentId} onChange={(event) => { setSelectedStudentId(event.target.value); setPreviewReports([]); }} disabled={!rows.length}><option value="">Pilih siswa dari kelas</option>{rows.map(({student}) => <option key={student.studentId} value={student.studentId}>{student.fullName} · {student.nis || '—'}</option>)}</select></div>
            <button type="button" onClick={prepareAllTeacherReports} disabled={!rows.length || previewLoading} className="button-secondary gap-2">{previewLoading ? 'Menyiapkan rapor…' : 'Pratinjau semua siswa'}</button>
          </div>
          <div className="no-print rounded-xl bg-canvas px-3.5 py-3 text-xs leading-5 text-muted">{activeAssignment ? <><strong className="text-ink">{activeAssignment.class?.className}</strong> · {activeAssignment.subject?.subjectName} · {loadingGrades ? 'Memuat daftar siswa…' : `${rows.length} siswa pada cakupan penugasan.`}</> : 'Pilih penugasan untuk menampilkan siswa.'} Preview ini hanya untuk mapel penugasan terpilih, termasuk nilai DRAFT yang sudah tersimpan.</div>
          {previewLoading ? <div className="rounded-xl bg-canvas px-4 py-10 text-center text-sm text-muted">Sedang menyiapkan rapor…</div> : previewReports.length ? <ReportPrint reports={previewReports} /> : <div className="rounded-xl bg-canvas px-4 py-10 text-center text-sm text-muted">Pilih siswa atau tampilkan seluruh rapor kelas untuk melihat pratinjau.</div>}
        </> : <div className="rounded-xl bg-canvas px-4 py-10 text-center text-sm text-muted">Belum ada penugasan aktif untuk menampilkan rapor.</div>}
      </section>}
      {assignments.length > 0 && <p className="text-[11px] leading-5 text-muted">Nilai akhir dihitung oleh server dengan rata-rata empat komponen, masing-masing 25%. Pemeriksaan akses kelas dan mapel tetap dilakukan oleh Apps Script pada setiap permintaan.</p>}
    </div>
  );
}
