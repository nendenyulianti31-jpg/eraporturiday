import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Activity, AlertCircle, ArrowDownToLine, BookOpen, Check, CheckCircle2, ChevronRight,
  CircleHelp, ClipboardList, Copy, FileText, GraduationCap, LayoutDashboard, Lock, LoaderCircle,
  Plus, RefreshCw, School, Search, Settings2, ShieldCheck, Unlock, Upload, Users,
  UserRound, X, Trash2, Pencil, KeyRound, FileSpreadsheet
} from 'lucide-react';
import { useAuth } from '../AuthContext.jsx';
import { api } from '../api.js';
import { ADMIN_NAV, ENTITY_CONFIG, USER_FIELDS } from '../adminConfig.js';
import { displayBoolean, parseCsv, prettyGroup } from '../utils.js';
import Modal from '../components/Modal.jsx';
import Pagination from '../components/Pagination.jsx';
import AdvancedTableToolbar from '../components/AdvancedTableToolbar.jsx';
import ElectiveGroupsPage from './ElectiveGroupsPage.jsx';
import StudentAccountsPreview from './StudentAccountsPreview.jsx';
import PortalContentAdminPage from './PortalContentAdminPage.jsx';
import { useDeleteManager } from '../components/DeleteManager.jsx';
import { ErrorState, SuccessMessage } from '../components/FeedbackStates.jsx';

const ENTITY_KEYS = Object.keys(ENTITY_CONFIG);
const EMPTY_DATA = { Jurusan: [], Kelas: [], Siswa: [], Mapel: [], Pengampu: [] };

function isActive(value) {
  return value === undefined || value === null || value === true || String(value).toLowerCase() === 'true' || String(value) === '1';
}

function cleanRecord(record, fields) {
  const next = {};
  fields.forEach((field) => {
    let value = record[field.name];
    if (field.type === 'number' && value !== '' && value !== undefined) value = Number(value);
    if (field.type === 'checkbox') value = Boolean(value);
    if (field.name === 'subjectType' && !value) value = 'WAJIB';
    if (field.name === 'roles') value = Array.isArray(value) ? value : [];
    next[field.name] = value === undefined ? '' : value;
  });
  return next;
}

function StatCard({ label, value, helper, icon: Icon, tone = 'blue' }) {
  const tones = { blue: 'bg-brand-50 text-brand-700', green: 'bg-emerald-50 text-emerald-700', amber: 'bg-amber-50 text-amber-700', slate: 'bg-slate-100 text-slate-600' };
  const numberRef = useRef(null);
  useEffect(() => {
    const node = numberRef.current;
    if (!node) return undefined;
    const target = Number(value);
    if (value === null || value === undefined || value === '' || !Number.isFinite(target)) {
      node.textContent = String(value ?? '—');
      return undefined;
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      node.textContent = Math.round(target).toLocaleString('id-ID');
      return undefined;
    }
    const counter = { value: 0 };
    const tween = gsap.to(counter, {
      value: target,
      duration: .85,
      ease: 'power3.out',
      onUpdate: () => { node.textContent = Math.round(counter.value).toLocaleString('id-ID'); }
    });
    return () => tween.kill();
  }, [value]);
  return (
    <div className="min-w-0 rounded-xl border border-line bg-white p-3.5 shadow-sm sm:p-4">
      <div className="flex min-w-0 items-start justify-between gap-2"><p className="min-w-0 text-[11px] font-semibold leading-4 text-muted sm:text-xs">{label}</p><span className={`shrink-0 rounded-lg p-2 ${tones[tone]}`}><Icon size={16} /></span></div>
      <p className="mt-2 text-2xl font-bold tabular-nums tracking-tight text-ink"><span ref={numberRef}>{value}</span></p>
      <p className="mt-1 whitespace-normal break-words text-[10px] leading-4 text-muted">{helper}</p>
    </div>
  );
}


function CompletionDonut({ finalized = 0, drafts = 0, missing = 0, total = 0, percent = 0 }) {
  const circumference = 100;
  const segments = [
    { label: 'FINAL', value: finalized, color: '#16A36A' },
    { label: 'DRAFT', value: drafts, color: '#3B82F6' },
    { label: 'Belum diisi', value: missing, color: '#E7A11A' }
  ];
  let offset = 0;
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
      <div className="relative h-36 w-36 shrink-0" role="img" aria-label={`Kelengkapan nilai ${percent} persen`}>
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
          <circle cx="50" cy="50" r="38" fill="none" stroke="#EEF1F5" strokeWidth="10"/>
          {total > 0 && segments.map((segment) => {
            const portion = Math.max(0, segment.value / total * circumference);
            const currentOffset = offset;
            offset += portion;
            if (!portion) return null;
            return <circle key={segment.label} cx="50" cy="50" r="38" fill="none" stroke={segment.color} strokeWidth="10" strokeDasharray={`${portion} ${circumference - portion}`} strokeDashoffset={-currentOffset} pathLength={circumference}/>;
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-bold tabular-nums tracking-tight text-ink">{percent}%</span>
          <span className="text-[10px] font-semibold uppercase tracking-wide text-muted">FINAL</span>
        </div>
      </div>
      <div className="grid w-full grid-cols-1 gap-2.5">
        {segments.map((segment) => (
          <div key={segment.label} className="flex items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2 text-xs text-muted"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: segment.color }}/>{segment.label}</span>
            <strong className="shrink-0 text-sm tabular-nums text-ink">{segment.value.toLocaleString('id-ID')}</strong>
          </div>
        ))}
        <div className="mt-1 border-t border-line pt-2 text-[10px] text-muted">
          {total.toLocaleString('id-ID')} total entri penilaian
        </div>
      </div>
    </div>
  );
}

function AdminBarList({ items, emptyLabel = 'Belum ada data distribusi.' }) {
  const maximum = Math.max(1, ...items.map((item) => Number(item.value) || 0));
  if (!items.length || items.every((item) => !Number(item.value))) {
    return <div className="rounded-lg bg-canvas px-3 py-7 text-center text-xs text-muted">{emptyLabel}</div>;
  }
  return (
    <div className="space-y-3">
      {items.map((item) => (
        <div key={item.label} className="min-w-0">
          <div className="mb-1.5 flex items-start justify-between gap-3 text-xs">
            <span className="min-w-0 whitespace-normal break-words leading-4 text-slate-600">{item.label}</span>
            <strong className="shrink-0 tabular-nums text-ink">{Number(item.value).toLocaleString('id-ID')}</strong>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-[#2A5CE6] transition-[width] duration-500" style={{ width: `${Math.max(0, Math.min(100, Number(item.value) / maximum * 100))}%` }}/>
          </div>
        </div>
      ))}
    </div>
  );
}

function EmptyState({ title, description }) {
  return <div className="px-5 py-14 text-center"><div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-canvas text-slate-400"><CircleHelp size={20} /></div><p className="mt-3 text-sm font-semibold text-ink">{title}</p><p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-muted">{description}</p></div>;
}

function TableCell({ children, dataLabel }) {
  return <td data-label={dataLabel} className="whitespace-normal px-4 py-3 align-middle text-sm text-slate-600">{children ?? '—'}</td>;
}

export default function AdminPage() {
  const { token, user, switchAccess } = useAuth();
  const { requestDelete } = useDeleteManager();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const section = searchParams.get('section') || 'overview';
  const setSection = (nextSection) => {
    const next = new URLSearchParams(searchParams);
    if (nextSection === 'overview') next.delete('section');
    else next.set('section', nextSection);
    setSearchParams(next);
    setSearch(''); setFilterKey(''); setFilterValue(''); setSortKey(''); setSortDirection('asc');
    setPage(1);
  };
  const [settings, setSettings] = useState(null);
  const [users, setUsers] = useState([]);
  const [records, setRecords] = useState(EMPTY_DATA);
  const [completeness, setCompleteness] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState(null);
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(false);
  const [studentAccountsBusy, setStudentAccountsBusy] = useState(false);
  const userAccountView = searchParams.get('account') === 'students' ? 'students' : 'staff';
  const [studentAccountsPage, setStudentAccountsPage] = useState(1);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [completenessPage, setCompletenessPage] = useState(1);
  const [completenessPageSize, setCompletenessPageSize] = useState(10);
  const [filterKey, setFilterKey] = useState('');
  const [filterValue, setFilterValue] = useState('');
  const [sortKey, setSortKey] = useState('');
  const [sortDirection, setSortDirection] = useState('asc');
  const [resetSecret, setResetSecret] = useState(null);
  const [adminAction, setAdminAction] = useState(null);
  const [adminActionForm, setAdminActionForm] = useState({ password: '' });
  const [adminActionBusy, setAdminActionBusy] = useState(false);
  const [csvClassId, setCsvClassId] = useState('');
  const [csvBusy, setCsvBusy] = useState(false);
  const [csvResult, setCsvResult] = useState('');

  useEffect(() => {
    const dialogId = adminAction ? 'admin-action-title' : resetSecret ? 'reset-secret-title' : ({
      'student-tools': 'student-tools-title',
      'homeroom-profile': 'homeroom-profile-title',
      csv: 'csv-modal-title'
    })[modal?.kind];
    if (!dialogId) return undefined;
    const dialog = document.querySelector(`[aria-labelledby="${dialogId}"]`);
    if (!dialog) return undefined;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const getFocusable = () => [...dialog.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
      .filter((element) => element instanceof HTMLElement && !element.hidden && !element.closest('[hidden], [inert], [aria-hidden="true"]') && element.getAttribute('aria-disabled') !== 'true');
    const focusable = getFocusable();
    (dialog.querySelector('[autofocus]') || focusable[0] || dialog).focus();
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (adminAction) { if (adminActionBusy) return; setAdminAction(null); }
        else if (resetSecret) setResetSecret(null);
        else if (modal?.kind === 'csv' && csvBusy) return;
        else if (modal?.kind === 'homeroom-profile' && busy) return;
        else setModal(null);
        return;
      }
      if (event.key !== 'Tab') return;
      const items = getFocusable();
      if (!items.length) { event.preventDefault(); dialog.focus(); return; }
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [modal?.kind, resetSecret, busy, csvBusy, adminAction?.action, adminActionBusy]);
  const [switchTargetId, setSwitchTargetId] = useState('');
  const [switchToken, setSwitchToken] = useState(['', '', '', '', '', '']);
  const [switchTokenError, setSwitchTokenError] = useState('');
  const [switchErrorShake, setSwitchErrorShake] = useState(false);
  const switchTokenInputRefs = useRef([]);
  const [switchBusy, setSwitchBusy] = useState(false);
  const [logoData, setLogoData] = useState('');
  const [logoBusy, setLogoBusy] = useState(false);
  const [loginImageUrl, setLoginImageUrl] = useState('');
  const [loginImagePreview, setLoginImagePreview] = useState('');
  const [loginImageBusy, setLoginImageBusy] = useState(false);
  const [loginImageError, setLoginImageError] = useState('');

  useEffect(() => {
    if (!loginImagePreview || !loginImagePreview.startsWith('blob:')) return undefined;
    return () => URL.revokeObjectURL(loginImagePreview);
  }, [loginImagePreview]);

  const activeYear = settings?.activeAcademicYear || '2026/2027';
  const activeSemester = settings?.activeSemester || 'GANJIL';

  const refreshAll = useCallback(async (showSpinner = true) => {
    if (showSpinner) setRefreshing(true);
    setLoadError('');
    try {
      const [settingResult, userResult, ...entityResults] = await Promise.all([
        api.getSettings(token),
        api.listUsers(token),
        ...ENTITY_KEYS.map((entity) => api.listEntity(entity, token))
      ]);
      const nextRecords = {};
      ENTITY_KEYS.forEach((entity, index) => { nextRecords[entity] = entityResults[index]?.records || []; });
      setSettings(settingResult.settings || {});
      setLogoData(settingResult.settings?.schoolLogoDataUrl || '');
      setLoginImageUrl(settingResult.settings?.loginImageUrl || '');
      setLoginImagePreview('');
      setLoginImageError('');
      setUsers(userResult.users || []);
      setRecords(nextRecords);
    } catch (error) {
      setLoadError(error.message || 'Data administrasi belum dapat dimuat.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => {
    const handleCommittedDelete = (event) => { if (event.detail?.eventKey === 'admin-entity') refreshAll(false); };
    window.addEventListener('erapor:delete-committed', handleCommittedDelete);
    return () => window.removeEventListener('erapor:delete-committed', handleCommittedDelete);
  }, [refreshAll]);

  const refreshCompleteness = useCallback(async () => {
    try {
      const result = await api.getCompleteness(activeYear, activeSemester, token);
      setCompleteness(result);
    } catch (error) {
      setNotice({ type: 'error', message: error.message || 'Kelengkapan nilai belum dapat dimuat.' });
    }
  }, [activeYear, activeSemester, token]);

  useEffect(() => { refreshAll(false); }, [refreshAll]);
  useEffect(() => { if (settings) refreshCompleteness(); }, [settings, refreshCompleteness]);
  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(null), 4800);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const choices = useMemo(() => {
    const academicYears = Array.isArray(settings?.academicYears) ? settings.academicYears : [activeYear];
    return {
      jurusan: records.Jurusan.filter((item) => isActive(item.isActive)).map((item) => ({ value: item.jurusanId, label: `${item.code} · ${item.name}` })),
      jurusanWithAll: [
        { value: '__ALL__', label: 'Semua Jurusan — buat untuk seluruh jurusan' },
        ...records.Jurusan.filter((item) => isActive(item.isActive)).map((item) => ({ value: item.jurusanId, label: `${item.code} · ${item.name}` }))
      ],
      classes: records.Kelas.filter((item) => isActive(item.isActive)).map((item) => ({ value: item.classId, label: item.className, jurusanId: item.jurusanId || '' })),
      subjects: records.Mapel.filter((item) => isActive(item.isActive) && item.subjectType !== 'PILIHAN').map((item) => ({ value: item.subjectId, label: `${item.code} · ${item.subjectName}${item.jurusanId ? '' : ' · Umum'}`, jurusanId: item.jurusanId || '' })),
      teachers: users.filter((item) => isActive(item.isActive) && item.roles?.includes('GURU_MAPEL')).map((item) => ({ value: item.userId, label: item.fullName })),
      homeroomTeachers: users.filter((item) => isActive(item.isActive) && item.roles?.includes('WALI_KELAS')).map((item) => ({ value: item.userId, label: item.fullName })),
      academicYear: academicYears.map((year) => ({ value: year, label: year })),
      assignments: records.Pengampu
    };
  }, [settings, records, users, activeYear]);

  const lookups = useMemo(() => ({
    jurusan: Object.fromEntries(records.Jurusan.map((item) => [item.jurusanId, item.name])),
    classes: Object.fromEntries(records.Kelas.map((item) => [item.classId, item.className])),
    subjects: Object.fromEntries(records.Mapel.map((item) => [item.subjectId, item.subjectName])),
    teachers: Object.fromEntries(users.map((item) => [item.userId, item.fullName]))
  }), [records, users]);
  const entityFilterColumns = useMemo(() => ENTITY_KEYS.includes(section) ? ENTITY_CONFIG[section].columns.map((key) => ({ key, label: columnLabel(key) })) : [], [section]);
  const userFilterColumns = [{key:'fullName',label:'Nama'},{key:'username',label:'Username / NIS'},{key:'roles',label:'Hak akses'},{key:'isActive',label:'Status'}];
  const activeFilterColumns = section === 'users' ? userFilterColumns : entityFilterColumns;
  const filteredEntityRows = useMemo(() => {
    if (!ENTITY_KEYS.includes(section)) return [];
    const query = search.trim().toLowerCase();
    const filtered = records[section].filter((record) => {
      const matchesSearch = !query || ENTITY_CONFIG[section].columns.some((column) => String(readColumnValue(section,column,record,lookups) ?? '').toLowerCase().includes(query));
      const raw = filterKey ? readColumnValue(section,filterKey,record,lookups) : '';
      return matchesSearch && (!filterKey || !filterValue.trim() || String(raw ?? '').toLowerCase().includes(filterValue.trim().toLowerCase()));
    });
    if (!sortKey) return filtered;
    return [...filtered].sort((a,b) => {
      const av=readColumnValue(section,sortKey,a,lookups), bv=readColumnValue(section,sortKey,b,lookups);
      const an=Number(av), bn=Number(bv);
      const cmp=av!==''&&bv!==''&&Number.isFinite(an)&&Number.isFinite(bn)?an-bn:String(av??'').localeCompare(String(bv??''),'id',{numeric:true,sensitivity:'base'});
      return sortDirection==='desc'?-cmp:cmp;
    });
  },[section,records,search,lookups,filterKey,filterValue,sortKey,sortDirection]);
  const filteredUsers = useMemo(() => {
    const query=search.trim().toLowerCase();
    const filtered=users.filter((item)=>!item.roles?.includes('SISWA')).filter((item)=>{
      const vals={fullName:item.fullName,username:item.username,roles:(item.roles||[]).join(' '),isActive:displayBoolean(item.isActive)};
      return (!query||Object.values(vals).some(v=>String(v??'').toLowerCase().includes(query))) &&
        (!filterKey||!filterValue.trim()||String(vals[filterKey]??'').toLowerCase().includes(filterValue.trim().toLowerCase()));
    });
    if(!sortKey)return filtered;
    return [...filtered].sort((a,b)=>{
      const get=(x)=>sortKey==='roles'?(x.roles||[]).join(' '):sortKey==='isActive'?displayBoolean(x.isActive):x[sortKey];
      const cmp=String(get(a)??'').localeCompare(String(get(b)??''),'id',{numeric:true,sensitivity:'base'});
      return sortDirection==='desc'?-cmp:cmp;
    });
  },[users,search,filterKey,filterValue,sortKey,sortDirection]);
  const filteredStudentUsers = useMemo(() => {
    const query = search.trim().toLowerCase();
    const studentsById = new Map(records.Siswa.map((student) => [String(student.studentId || ''), student]));
    const studentsByNis = new Map(records.Siswa.map((student) => [String(student.nis || '').trim().toLowerCase(), student]));
    const filtered = users.filter((item) => item.roles?.includes('SISWA')).map((item) => {
      const master = studentsById.get(String(item.studentId || '')) || studentsByNis.get(String(item.username || '').trim().toLowerCase());
      return { ...item, masterStudent: master || null, displayStudentName: master?.fullName || item.fullName || '—', displayStudentNis: master?.nis || item.username || '—' };
    }).filter((item) => {
      const values = { fullName: item.displayStudentName, username: item.displayStudentNis, roles: 'SISWA', isActive: displayBoolean(item.isActive) };
      return (!query || Object.values(values).some((value) => String(value ?? '').toLowerCase().includes(query))) &&
        (!filterKey || !filterValue.trim() || String(values[filterKey] ?? '').toLowerCase().includes(filterValue.trim().toLowerCase()));
    });
    if (!sortKey) return filtered;
    return [...filtered].sort((a, b) => {
      const get = (item) => sortKey === 'roles' ? 'SISWA' : sortKey === 'isActive' ? displayBoolean(item.isActive) : sortKey === 'username' ? item.displayStudentNis : item.displayStudentName;
      const cmp = String(get(a) ?? '').localeCompare(String(get(b) ?? ''), 'id', { numeric: true, sensitivity: 'base' });
      return sortDirection === 'desc' ? -cmp : cmp;
    });
  }, [users, records.Siswa, search, filterKey, filterValue, sortKey, sortDirection]);
  const studentUserPageRows = useMemo(() => filteredStudentUsers.slice((studentAccountsPage - 1) * pageSize, studentAccountsPage * pageSize), [filteredStudentUsers, studentAccountsPage, pageSize]);
  const entityPageRows = useMemo(() => filteredEntityRows.slice((page-1)*pageSize,page*pageSize),[filteredEntityRows,page,pageSize]);
  const userPageRows = useMemo(() => filteredUsers.slice((page-1)*pageSize,page*pageSize),[filteredUsers,page,pageSize]);
  const completenessPageRows = useMemo(
    () => (completeness?.classes || []).slice((completenessPage - 1) * completenessPageSize, completenessPage * completenessPageSize),
    [completeness?.classes, completenessPage, completenessPageSize]
  );

  const activeKaprogUsers = useMemo(
    () => users.filter((item) => isActive(item.isActive) && item.roles?.some((role) => ['KAPROG', 'WAKA_HUMASTRI_KAPROG'].includes(role))),
    [users]
  );

  const adminOverview = useMemo(() => {
    const activeStudents = records.Siswa.filter((item) => isActive(item.isActive));
    const activeClasses = records.Kelas.filter((item) => isActive(item.isActive));
    const activeSubjects = records.Mapel.filter((item) => isActive(item.isActive));
    const activeTeachers = users.filter((item) => isActive(item.isActive) && item.roles?.includes('GURU_MAPEL'));
    const activeAssignments = records.Pengampu.filter((item) =>
      (!item.academicYear || String(item.academicYear) === String(activeYear)) &&
      (!item.semester || String(item.semester).toUpperCase() === String(activeSemester).toUpperCase())
    );
    const gradeLevels = ['X', 'XI', 'XII'].map((level) => {
      const levelClasses = activeClasses.filter((item) => String(item.tingkat || '').toUpperCase() === level);
      const ids = new Set(levelClasses.map((item) => String(item.classId)));
      const students = activeStudents.filter((item) => ids.has(String(item.classId))).length;
      return { label: `Kelas ${level}`, value: students, classes: levelClasses.length };
    });
    const mappedStudentCount = gradeLevels.reduce((sum, item) => sum + item.value, 0);
    const unassignedStudents = Math.max(0, activeStudents.length - mappedStudentCount);
    if (unassignedStudents > 0) gradeLevels.push({ label: 'Belum terpetakan', value: unassignedStudents, classes: 0 });

    const classRows = Array.isArray(completeness?.classes) ? completeness.classes : [];
    const totalExpected = classRows.reduce((sum, item) => sum + Math.max(0, Number(item.expected) || 0), 0);
    const totalFinalized = classRows.reduce((sum, item) => sum + Math.max(0, Number(item.finalized) || 0), 0);
    const totalDrafts = classRows.reduce((sum, item) => sum + Math.max(0, Number(item.drafts) || 0), 0);
    const explicitMissing = classRows.reduce((sum, item) => sum + Math.max(0, Number(item.missing) || 0), 0);
    const totalMissing = explicitMissing || Math.max(0, totalExpected - totalFinalized - totalDrafts);
    const completionPercent = totalExpected > 0 ? Math.round(totalFinalized / totalExpected * 100) : 0;
    const attentionClasses = [...classRows]
      .filter((item) => (Number(item.missing) || 0) > 0 || (Number(item.drafts) || 0) > 0)
      .sort((a, b) => (Number(a.completionPercent) || 0) - (Number(b.completionPercent) || 0) || (Number(b.missing) || 0) - (Number(a.missing) || 0))
      .slice(0, 5);

    return {
      activeStudents: activeStudents.length,
      activeClasses: activeClasses.length,
      activeTeachers: activeTeachers.length,
      activeSubjects: activeSubjects.length,
      activeAssignments: activeAssignments.length,
      activeMajors: records.Jurusan.filter((item) => isActive(item.isActive)).length,
      activeUsers: users.filter((item) => isActive(item.isActive)).length,
      gradeLevels,
      classRows,
      totalExpected,
      totalFinalized,
      totalDrafts,
      totalMissing,
      completionPercent,
      attentionClasses
    };
  }, [records, users, activeYear, activeSemester, completeness?.classes]);
  useEffect(() => {
    const total = ENTITY_KEYS.includes(section) ? filteredEntityRows.length : section === 'users' ? filteredUsers.length : 0;
    const maxPage = Math.max(1, Math.ceil(total / pageSize));
    if (page > maxPage) setPage(maxPage);
  }, [section, filteredEntityRows.length, filteredUsers.length, page, pageSize]);

  useEffect(() => {
    const total = completeness?.classes?.length || 0;
    const maxPage = Math.max(1, Math.ceil(total / completenessPageSize));
    if (completenessPage > maxPage) setCompletenessPage(maxPage);
  }, [completeness?.classes?.length, completenessPage, completenessPageSize]);


  function showNotice(message, type = 'success') {
    setNotice({ message, type });
  }

  async function openCreate(entity) {
    const config = ENTITY_CONFIG[entity];
    const fields = config.fields.map((field) => ({
      ...field,
      ...(entity === 'Pengampu' && field.name === 'subjectId' ? { excludeAssigned: true } : {}),
      ...(entity === 'Pengampu' && field.name === 'academicYear' ? { defaultValue: activeYear } : {}),
      ...(entity === 'Pengampu' && field.name === 'semester' ? { defaultValue: activeSemester } : {})
    }));
    setModal({ kind: 'entity', entity, mode: 'create', fields, record: {} });
  }

  async function openHomeroomProfile(record) {
    const teacher = users.find((item) => String(item.userId) === String(record.homeroomTeacherId));
    if (!teacher) {
      showNotice('Akun wali kelas pada kelas ini tidak ditemukan. Periksa kembali penetapan wali kelas.', 'error');
      return;
    }
    if (!teacher.roles?.includes('WALI_KELAS')) {
      showNotice('Akun yang dipilih belum memiliki hak akses Wali Kelas.', 'error');
      return;
    }
    setModal({
      kind: 'homeroom-profile',
      userId: teacher.userId,
      fullName: teacher.fullName,
      username: teacher.username,
      idType: 'NIP',
      idNumber: '',
      loading: true,
      error: ''
    });
    try {
      const result = await api.getAdminHomeroomProfile(teacher.userId, token);
      setModal((current) => current?.kind === 'homeroom-profile' && current.userId === teacher.userId
        ? { ...current, ...(result.profile || {}), loading: false, error: '' }
        : current);
    } catch (error) {
      setModal((current) => current?.kind === 'homeroom-profile' && current.userId === teacher.userId
        ? { ...current, loading: false, error: error.message || 'Identitas wali kelas belum dapat dimuat.' }
        : current);
    }
  }

  async function submitHomeroomProfile(event) {
    event.preventDefault();
    if (modal?.kind !== 'homeroom-profile' || modal.loading || busy) return;
    const target = modal;
    setBusy(true);
    try {
      const result = await api.saveAdminHomeroomProfile({
        userId: target.userId,
        idType: target.idType,
        idNumber: target.idNumber
      }, token);
      setModal(null);
      showNotice('Identitas rapor untuk ' + target.fullName + ' berhasil disimpan.');
      return result;
    } catch (error) {
      setModal((current) => current?.kind === 'homeroom-profile' && current.userId === target.userId
        ? { ...current, error: error.message || 'Identitas wali kelas belum dapat disimpan.' }
        : current);
    } finally {
      setBusy(false);
    }
  }

  async function openEdit(entity, record) {
    const config = ENTITY_CONFIG[entity];
    const editableRecord = entity === 'Mapel' ? {
      ...record,
      subjectGroup: record.subjectType === 'PILIHAN'
        ? 'PILIHAN'
        : ['DASAR_PROGRAM_KEAHLIAN', 'KONSENTRASI_KEAHLIAN'].includes(record.subjectGroup)
          ? 'KEJURUAN'
          : record.subjectGroup || 'UMUM'
    } : record;
    setModal({ kind: 'entity', entity, mode: 'edit', fields: config.fields, record: editableRecord });
  }

  async function submitEntity(values) {
    const { entity, mode, record } = modal;
    const fields = modal.fields;
    const payload = cleanRecord(values, fields);
    if (entity === 'Mapel') {
      // Kelompok PILIHAN juga mengaktifkan alur kelompok lintas kelas.
      payload.subjectType = payload.subjectGroup === 'PILIHAN' ? 'PILIHAN' : 'WAJIB';
    }
    if (entity === 'Kelas' && payload.homeroomTeacherId === '') payload.homeroomTeacherId = '';
    setBusy(true);
    try {
      if (entity === 'Mapel' && mode === 'create' && payload.jurusanId === '__ALL__') {
        const majors = records.Jurusan.filter((item) => isActive(item.isActive));
        if (!majors.length) throw new Error('Belum ada jurusan aktif untuk dibuatkan mata pelajaran.');
        const targets = majors.map((major) => ({
          ...payload,
          code: String(payload.code).trim(),
          jurusanId: major.jurusanId
        })).filter((item) => !records.Mapel.some((existing) =>
          String(existing.code || '').trim().toLowerCase() === item.code.toLowerCase() &&
          String(existing.jurusanId || '') === String(item.jurusanId)
        ));
        if (!targets.length) throw new Error('Mata pelajaran untuk semua jurusan sudah tersedia.');
        for (const item of targets) await api.createEntity('Mapel', item, token);
        setModal(null);
        showNotice(`${targets.length} mata pelajaran berhasil dibuat untuk semua jurusan. kode mapel tetap sama di semua jurusan.`);
      } else {
        if (entity === 'Pengampu' && mode === 'create') {
          const duplicate = records.Pengampu.some((item) =>
            String(item.classId) === String(payload.classId) &&
            String(item.subjectId) === String(payload.subjectId) &&
            String(item.academicYear) === String(payload.academicYear) &&
            String(item.semester) === String(payload.semester)
          );
          if (duplicate) throw new Error('Mata pelajaran tersebut sudah ditugaskan pada kelas dan semester ini. Pilih mata pelajaran lain.');
        }
        if (mode === 'create') await api.createEntity(entity, payload, token);
        else await api.updateEntity(entity, record[ENTITY_CONFIG[entity].key], payload, token);
        setModal(null);
        showNotice(mode === 'create' ? 'Data berhasil ditambahkan.' : 'Perubahan berhasil disimpan.');
      }
      await refreshAll(false);
    } finally {
      setBusy(false);
    }
  }

  function deleteEntity(entity, record) {
    const label = record.fullName || record.subjectName || record.className || record.name || record.code || 'data ini';
    const key = ENTITY_CONFIG[entity].key;
    const id = record[key];
    const previousIndex = records[entity].findIndex((item) => String(item[key]) === String(id));
    requestDelete({
      title: `Hapus ${ENTITY_CONFIG[entity].title.toLowerCase()}?`,
      itemLabel: label,
      scope: ENTITY_CONFIG[entity].title,
      eventKey: 'admin-entity',
      description: 'Data akan disembunyikan dari daftar terlebih dahulu. Anda masih memiliki 6,5 detik untuk Undo sebelum penghapusan dikirim ke server.',
      successMessage: `${label} berhasil dihapus.`,
      onOptimistic: () => setRecords((current) => ({
        ...current,
        [entity]: current[entity].filter((item) => String(item[key]) !== String(id))
      })),
      onUndo: () => setRecords((current) => {
        if (current[entity].some((item) => String(item[key]) === String(id))) return current;
        const restored = [...current[entity]];
        restored.splice(Math.min(Math.max(previousIndex, 0), restored.length), 0, record);
        return { ...current, [entity]: restored };
      }),
      onCommit: () => api.deleteEntity(entity, id, token)
    });
  }

  function requestLogoRemoval() {
    const previousLogo = logoData;
    if (!previousLogo) return;
    requestDelete({
      title: 'Hapus logo sekolah?',
      itemLabel: 'Logo sekolah',
      scope: 'PENGATURAN',
      eventKey: 'admin-logo-draft',
      description: 'Logo akan dihapus dari pratinjau pengaturan. Anda masih bisa Undo selama 6,5 detik. Perubahan baru diterapkan ke sistem setelah Anda menyimpan pengaturan sekolah.',
      successMessage: 'Logo dihapus dari pengaturan sementara. Simpan pengaturan untuk menerapkan perubahan.',
      onOptimistic: () => setLogoData(''),
      onUndo: () => setLogoData(previousLogo),
      onCommit: async () => {}
    });
  }

  function openUserModal(record = null) {
    const fields = record ? USER_FIELDS : [...USER_FIELDS, { name: 'password', label: 'Password awal', type: 'password', required: true }];
    setModal({ kind: 'user', mode: record ? 'edit' : 'create', fields, record: record || {} });
  }

  async function submitUser(values) {
    setBusy(true);
    try {
      const payload = {
        ...values,
        roles: Array.isArray(values.roles) ? values.roles : [],
        jurusanIds: Array.isArray(values.jurusanIds) ? values.jurusanIds : []
      };
      if (payload.roles.includes('KAPROG') && !payload.jurusanIds.length) {
        throw new Error('Pilih minimal satu Program Keahlian untuk akun Kaprog.');
      }
      if (!payload.roles.includes('KAPROG')) payload.jurusanIds = [];
      if (modal.mode === 'create') {
        if (String(payload.password || '').length < 10) throw new Error('Password awal minimal 10 karakter.');
        const result = await api.createUser(payload, token);
        if (result?.user) setUsers((current) => [...current, result.user]);
      } else {
        delete payload.password;
        const result = await api.updateUser({ ...payload, userId: modal.record.userId }, token);
        if (result?.user) setUsers((current) => current.map((item) => item.userId === result.user.userId ? result.user : item));
        else setUsers((current) => current.map((item) => item.userId === modal.record.userId ? { ...item, ...payload } : item));
      }
      setModal(null);
      showNotice(modal.mode === 'create' ? 'Akun berhasil dibuat.' : 'Akun berhasil diperbarui.');
    } finally {
      setBusy(false);
    }
  }

  function updateSwitchTokenDigit(index, rawValue) {
    const digits = String(rawValue || '').replace(/\D/g, '');
    setSwitchToken((current) => {
      const next = [...current];
      if (digits.length > 1) {
        digits.slice(0, 6 - index).split('').forEach((digit, offset) => { next[index + offset] = digit; });
      } else {
        next[index] = digits.slice(0, 1);
      }
      return next;
    });
    setSwitchTokenError('');
    if (digits.length > 1) {
      const nextIndex = Math.min(5, index + digits.length);
      window.setTimeout(() => switchTokenInputRefs.current[nextIndex]?.focus(), 0);
    } else if (digits && index < 5) {
      switchTokenInputRefs.current[index + 1]?.focus();
    }
  }

  function handleSwitchTokenPaste(event) {
    const digits = event.clipboardData?.getData('text')?.replace(/\D/g, '').slice(0, 6) || '';
    if (!digits) return;
    event.preventDefault();
    setSwitchToken(digits.split('').concat(Array(6 - digits.length).fill('')));
    setSwitchTokenError('');
    switchTokenInputRefs.current[Math.min(5, digits.length)]?.focus();
  }

  function handleSwitchTokenKeyDown(event, index) {
    if (event.key === 'Backspace' && !switchToken[index] && index > 0) {
      switchTokenInputRefs.current[index - 1]?.focus();
    } else if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      switchTokenInputRefs.current[index - 1]?.focus();
    } else if (event.key === 'ArrowRight' && index < 5) {
      event.preventDefault();
      switchTokenInputRefs.current[index + 1]?.focus();
    }
  }

  async function handleSwitchAccess(event) {
    event.preventDefault();
    const verificationCode = switchToken.join('');
    if (!switchTargetId || !/^\d{6}$/.test(verificationCode)) {
      setSwitchTokenError('Pilih akun tujuan dan masukkan seluruh 6 digit kode verifikasi.');
      setSwitchErrorShake(true);
      window.setTimeout(() => setSwitchErrorShake(false), 460);
      return;
    }
    const target = users.find((item) => item.userId === switchTargetId);
    if (!target || !isActive(target.isActive) || target.roles?.includes('ADMIN')) {
      setSwitchTokenError('Akun tujuan tidak tersedia untuk Tukar Akses.');
      return;
    }
    setSwitchBusy(true);
    setNotice(null);
    setSwitchTokenError('');
    try {
      await switchAccess(switchTargetId, verificationCode);
      setSwitchToken(['', '', '', '', '', '']);
      // AuthContext updates the active user; ProtectedLayout performs the single
      // role-based redirect. Avoid a competing navigate() during the same render.
    } catch (error) {
      const message = error.message || 'Tukar Akses belum dapat dilakukan.';
      setSwitchTokenError(message);
      setSwitchToken(['', '', '', '', '', '']);
      setSwitchErrorShake(true);
      window.setTimeout(() => {
        setSwitchErrorShake(false);
        switchTokenInputRefs.current[0]?.focus();
      }, 460);
    } finally {
      setSwitchBusy(false);
    }
  }

  function openAdminAction(action, payload = null) {
    setAdminActionForm({ password: '' });
    setAdminAction({ action, payload });
  }

  async function handleProvisionStudentAccounts() {
    const candidates = records.Siswa.filter((student) =>
      isActive(student.isActive) && String(student.nis || '').trim() && String(student.studentId || '').trim()
    );
    const existingStudentUsernames = new Set(users.filter((user) => user.roles?.includes('SISWA')).map((user) => String(user.username || '').trim().toLowerCase()));
    const pending = candidates.filter((student) => !existingStudentUsernames.has(String(student.nis).trim().toLowerCase()));
    if (!pending.length) {
      showNotice('Semua siswa aktif yang memiliki NIS sudah mempunyai akun.', 'success');
      return;
    }
    openAdminAction('provision-students', { pending });
  }

  async function handleResetPassword(targetUser) {
    openAdminAction('reset-password', targetUser);
  }

  async function performResetPassword(targetUser) {
    try {
      const result = await api.resetPassword(targetUser.userId, token);
      const temporaryPassword = String(result?.temporaryPassword || '');
      if (!temporaryPassword) {
        throw new Error('Reset berhasil diproses, tetapi password sementara tidak diterima dari Apps Script. Jangan tutup halaman; coba muat ulang daftar pengguna.');
      }

      setResetSecret({ fullName: targetUser.fullName, password: temporaryPassword });
      showNotice('Password sementara ditampilkan. Simpan sebelum menutup dialog.');
      return true;
    } catch (error) {
      showNotice(error.message || 'Password belum dapat direset.', 'error');
      return false;
    }
  }

  async function handleLogoUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = '';
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
      showNotice('Gunakan gambar PNG, JPG, atau WebP.', 'error'); return;
    }
    if (file.size > 8 * 1024 * 1024) {
      showNotice('Ukuran logo maksimal 8 MB sebelum diproses.', 'error'); return;
    }
    setLogoBusy(true);
    try {
      const source = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('File logo tidak dapat dibaca.'));
        reader.readAsDataURL(file);
      });
      const image = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Gambar logo tidak valid.'));
        img.src = source;
      });
      // Nilai logo disimpan sebagai satu sel di Google Sheets, jadi hasil
      // data URL perlu dijaga di bawah 44 KB (termasuk ruang untuk JSON).
      // Turunkan kualitas dahulu, lalu dimensi bila logo masih terlalu kompleks.
      // Seluruh proses mempertahankan alpha; tidak ada latar putih yang digambar.
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d', { alpha: true });
      if (!context) throw new Error('Browser tidak dapat memproses logo.');
      let encoded = '';
      const maxDataUrlLength = 44000;
      const maxDimensions = [320, 288, 256, 224, 192, 176, 160, 144, 128, 112, 96];
      const qualities = [0.82, 0.72, 0.62, 0.54, 0.46, 0.38, 0.32, 0.26, 0.20];
      for (const maxDimension of maxDimensions) {
        const scale = Math.min(1, maxDimension / Math.max(image.width, image.height));
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);

        for (const quality of qualities) {
          const candidate = canvas.toDataURL('image/webp', quality);
          // Browser lama mungkin tidak mendukung WebP untuk canvas.
          const result = candidate.startsWith('data:image/webp;base64,')
            ? candidate
            : canvas.toDataURL('image/png');
          if (result.length <= maxDataUrlLength) {
            encoded = result;
            break;
          }
          // PNG tidak memiliki parameter kualitas; jika hasil PNG terlalu
          // besar, lanjutkan ke dimensi yang lebih kecil.
          if (!candidate.startsWith('data:image/webp;base64,')) break;
        }
        if (encoded) break;
      }

      if (!encoded) {
        throw new Error('Logo belum bisa dipadatkan ke batas penyimpanan 44 KB. Coba unggah gambar dengan resolusi lebih rendah atau area transparan lebih sederhana.');
      }
      setLogoData(encoded);
      showNotice('Logo berhasil dimuat dengan transparansi tetap terjaga. Klik Simpan Pengaturan agar digunakan.');
    } catch (error) {
      showNotice(error.message || 'Logo gagal diproses.', 'error');
    } finally { setLogoBusy(false); }
  }


  async function handleLoginImageUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = '';
    setLoginImageError('');

    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
      const message = 'Format tidak didukung. Gunakan PNG, JPG, atau WebP.';
      setLoginImageError(message);
      showNotice(message, 'error');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      const message = 'Ukuran gambar maksimal 8 MB sebelum diproses.';
      setLoginImageError(message);
      showNotice(message, 'error');
      return;
    }

    setLoginImageBusy(true);
    const previewUrl = URL.createObjectURL(file);
    setLoginImagePreview(previewUrl);
    try {
      const source = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('File gambar login tidak dapat dibaca.'));
        reader.readAsDataURL(file);
      });

      // FileReader dipakai untuk mengirim data; preview blob sudah tampil tanpa menunggu konversi.
      const image = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Gambar tidak dapat dibuka. Coba file gambar lain.'));
        img.src = source;
      });

      let scale = Math.min(1, 2000 / Math.max(image.width, image.height));
      let encoded = '';
      for (let attempt = 0; attempt < 8; attempt += 1) {
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext('2d', { alpha: false });
        if (!context) throw new Error('Browser tidak dapat memproses gambar.');
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);

        for (const quality of [0.9, 0.86, 0.82, 0.78, 0.74, 0.7, 0.66, 0.62]) {
          encoded = canvas.toDataURL('image/jpeg', quality);
          if (encoded.length <= 700000) break;
        }
        if (encoded.length <= 700000) break;
        scale *= 0.88;
      }
      if (!encoded || encoded.length > 700000) {
        throw new Error('Gambar masih terlalu besar setelah dioptimalkan. Coba pilih gambar lain.');
      }

      const result = await api.uploadLoginImage(encoded, file.name, token);
      if (!result?.loginImageUrl) {
        throw new Error('Server belum mengembalikan alamat gambar. Periksa deployment Apps Script.');
      }
      setLoginImageUrl(result.loginImageUrl);
      // Pertahankan preview lokal agar gambar tetap terlihat meskipun Drive
      // membatasi akses langsung browser ke DOMAIN_WITH_LINK.
      setLoginImagePreview(previewUrl);
      setLoginImageError('');
      showNotice('Gambar sisi kanan login berhasil disimpan dan sekarang aktif.');
    } catch (error) {
      const message = error.message || 'Gambar login gagal diunggah.';
      setLoginImageError(message);
      showNotice(message, 'error');
    } finally {
      setLoginImageBusy(false);
    }
  }

  async function removeLoginImage() {
    if (!loginImageUrl) return;
    openAdminAction('remove-login-image');
  }

  async function performRemoveLoginImage() {
    setLoginImageBusy(true);
    try {
      await api.deleteLoginImage(token);
      setLoginImageUrl('');
      setLoginImagePreview('');
      setLoginImageError('');
      showNotice('Gambar sisi kanan login berhasil dihapus.');
      return true;
    } catch (error) {
      showNotice(error.message || 'Gambar login belum dapat dihapus.', 'error');
      return false;
    } finally {
      setLoginImageBusy(false);
    }
  }

  async function saveSettings(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const years = String(form.get('academicYears') || '').split(',').map((item) => item.trim()).filter(Boolean);
    const payload = {
      schoolName: String(form.get('schoolName') || '').trim(),
      systemName: String(form.get('systemName') || '').trim(),
      schoolAddress: String(form.get('schoolAddress') || '').trim(),
      city: String(form.get('city') || '').trim(),
      reportDate: String(form.get('reportDate') || '').trim(),
      principalName: String(form.get('principalName') || '').trim(),
      principalIdType: String(form.get('principalIdType') || 'NIP').trim(),
      principalId: String(form.get('principalId') || '').trim(),
      principalNip: String(form.get('principalId') || '').trim(),
      schoolLogoDataUrl: logoData,
      academicYears: years.length ? years : [activeYear],
      activeAcademicYear: String(form.get('activeAcademicYear') || activeYear),
      activeSemester: String(form.get('activeSemester') || activeSemester),
    };
    setBusy(true);
    try {
      const result = await api.updateSettings(payload, token);
      const savedSettings = result.settings || payload;
      setSettings(savedSettings);
      window.dispatchEvent(new CustomEvent('school-branding-updated', { detail: {
        systemName: savedSettings.systemName || 'e-Rapor',
        schoolName: savedSettings.schoolName || 'SMK Tutwuri Handayani',
        logo: savedSettings.schoolLogoDataUrl || ''
      } }));
      showNotice('Pengaturan sekolah berhasil disimpan.');
      await refreshCompleteness();
    } catch (error) {
      showNotice(error.message || 'Pengaturan belum dapat disimpan.', 'error');
    } finally {
      setBusy(false);
    }
  }

  function toggleSemesterLock() {
    const currentlyLocked = Boolean(completeness?.locked);
    const nextLocked = !currentlyLocked;
    const classes = Array.isArray(completeness?.classes) ? completeness.classes : [];
    const totals = classes.reduce((sum, item) => ({
      expected: sum.expected + Number(item.expected || 0),
      finalized: sum.finalized + Number(item.finalized || 0),
      drafts: sum.drafts + Number(item.drafts || 0),
      missing: sum.missing + Number(item.missing || 0)
    }), { expected: 0, finalized: 0, drafts: 0, missing: 0 });
    const incomplete = nextLocked && (totals.drafts > 0 || totals.missing > 0);
    const summary = 'Ringkasan nilai semester ' + activeSemester + ' ' + activeYear + ':\\n' +
      'FINAL: ' + totals.finalized + ' dari ' + totals.expected + '\\n' +
      'DRAFT: ' + totals.drafts + '\\n' +
      'Belum diinput: ' + totals.missing;
    openAdminAction('semester-lock', { nextLocked, incomplete, totals, summary });
  }

  async function submitAdminAction() {
    if (!adminAction || adminActionBusy) return;
    const { action, payload } = adminAction;
    if (action === 'provision-students' && (adminActionForm.password.length < 10 || adminActionForm.password.length > 128)) {
      showNotice('Password awal harus 10–128 karakter.', 'error');
      return;
    }
    setAdminActionBusy(true);
    let saved = false;
    try {
      if (action === 'provision-students') {
        setStudentAccountsBusy(true);
        const result = await api.provisionStudentAccounts(payload.pending, adminActionForm.password, token);
        await refreshAll(false);
        showNotice(`Berhasil membuat ${result.createdCount} akun siswa. ${result.skippedCount} akun dilewati karena sudah ada.`);
        saved = true;
      } else if (action === 'reset-password') {
        saved = await performResetPassword(payload);
      } else if (action === 'remove-login-image') {
        saved = await performRemoveLoginImage();
      } else if (action === 'semester-lock') {
        setBusy(true);
        await api.setSemesterLock(activeYear, activeSemester, payload.nextLocked, token, payload.incomplete);
        await refreshCompleteness();
        showNotice(payload.nextLocked ? 'Input nilai berhasil dikunci.' : 'Input nilai berhasil dibuka.');
        saved = true;
      }
      if (saved) setAdminAction(null);
    } catch (error) {
      showNotice(error.message || 'Tindakan belum dapat diselesaikan.', 'error');
    } finally {
      setStudentAccountsBusy(false);
      setLoginImageBusy(false);
      setBusy(false);
      setAdminActionBusy(false);
    }
  }

  function downloadStudentTemplate() {
    const XLSX = window.XLSX;
    if (!XLSX) {
      showNotice('Fitur Excel belum termuat. Periksa koneksi internet lalu muat ulang halaman.', 'error');
      return;
    }
    const headers = ['nis', 'nisn', 'fullName', 'gender', 'kelas', 'birthPlace', 'birthDate', 'address', 'enrollmentYear'];
    const example = ['2026001', '0061234567', 'Nama Siswa', 'L', 'X RPL 1', 'Bandung', '2010-05-17', 'Alamat lengkap', '2026'];
    const sheet = XLSX.utils.aoa_to_sheet([headers, example]);
    sheet['!cols'] = [{ wch: 16 }, { wch: 18 }, { wch: 28 }, { wch: 12 }, { wch: 18 }, { wch: 18 }, { wch: 16 }, { wch: 36 }, { wch: 16 }];
    sheet['!freeze'] = { xSplit: 0, ySplit: 1 };
    const guide = XLSX.utils.aoa_to_sheet([
      ['PANDUAN TEMPLATE IMPOR SISWA'],
      ['Kolom', 'Wajib', 'Keterangan'],
      ['nis', 'Ya', 'Nomor Induk Siswa. Harus unik.'],
      ['nisn', 'Tidak', 'Nomor Induk Siswa Nasional.'],
      ['fullName', 'Ya', 'Nama lengkap siswa.'],
      ['gender', 'Ya', 'Isi L untuk laki-laki atau P untuk perempuan.'],
      ['kelas', 'Ya', 'Nama kelas harus sama persis dengan nama kelas pada menu Data Kelas.'],
      ['birthPlace', 'Tidak', 'Tempat lahir.'],
      ['birthDate', 'Tidak', 'Tanggal lahir dengan format YYYY-MM-DD.'],
      ['address', 'Tidak', 'Alamat siswa.'],
      ['enrollmentYear', 'Tidak', 'Tahun masuk, contoh 2026.'],
      [],
      ['Petunjuk', 'Isi data mulai baris kedua pada sheet Data Siswa. Jangan ubah nama header. Kolom kelas menentukan kelas masing-masing siswa; satu file boleh berisi beberapa kelas. Nama kelas harus sesuai dengan Data Kelas. Maksimal 1.000 siswa per impor. NIS yang sudah terdaftar atau ganda akan ditolak.']
    ]);
    guide['!cols'] = [{ wch: 22 }, { wch: 12 }, { wch: 90 }];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, 'Data Siswa');
    XLSX.utils.book_append_sheet(workbook, guide, 'Panduan');
    XLSX.writeFile(workbook, 'Template_Impor_Siswa_E-Rapor.xlsx');
  }

  async function handleCsv(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setCsvResult('Ukuran file maksimal 10 MB.');
      event.target.value = '';
      return;
    }
    setCsvResult('');
    try {
      const extension = file.name.split('.').pop().toLowerCase();
      let parsed;
      if (['xlsx', 'xls'].includes(extension)) {
        const XLSX = window.XLSX;
        if (!XLSX) throw new Error('Pembaca Excel belum termuat. Periksa koneksi internet lalu muat ulang halaman.');
        const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true, cellFormula: false, cellHTML: false });
        const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
        if (!firstSheet) throw new Error('Sheet Data Siswa tidak ditemukan.');
        parsed = XLSX.utils.sheet_to_json(firstSheet, { defval: '', raw: false, blankrows: false });
      } else if (extension === 'csv') {
        parsed = parseCsv(await file.text());
      } else {
        throw new Error('Gunakan file Excel .xlsx atau .xls, atau CSV.');
      }
      const expectedHeaders = ['nis', 'nisn', 'fullName', 'gender', 'kelas', 'birthPlace', 'birthDate', 'address', 'enrollmentYear'];
      if (!parsed.length) throw new Error('Belum ada baris data siswa pada file.');
      const headers = Object.keys(parsed[0]).map((header) => String(header).trim());
      const hasRequired = ['nis', 'fullName', 'gender', 'kelas'].every((field) => headers.includes(field));
      if (!hasRequired) throw new Error('Header wajib: nis, fullName, gender, dan kelas. Unduh dan gunakan template resmi.');
      const unknownHeaders = headers.filter((header) => !expectedHeaders.includes(header));
      if (unknownHeaders.length) throw new Error(`Kolom tidak dikenal: ${unknownHeaders.join(', ')}. Gunakan template resmi.`);
      parsed = parsed.map((row) => {
        const normalized = {};
        expectedHeaders.forEach((header) => {
          let value = row[header] ?? '';
          if (value instanceof Date && !Number.isNaN(value.getTime())) value = value.toISOString().slice(0, 10);
          normalized[header] = typeof value === 'string' ? value.trim() : value;
        });
        return normalized;
      }).filter((row) => Object.values(row).some((value) => String(value ?? '').trim() !== ''));
      if (!parsed.length) throw new Error('Tidak ada baris siswa yang berisi data.');
      if (parsed.length > 1000) throw new Error('Maksimal 1.000 siswa per impor. Pisahkan file menjadi beberapa bagian.');
      if (parsed.some((row) => !String(row.kelas || '').trim())) throw new Error('Kolom kelas wajib diisi pada setiap baris siswa.');
      setCsvBusy(true);
      const result = await api.importStudents(parsed, '', token);
      setCsvResult(`${result.imported} siswa berhasil diimpor.`);
      showNotice(`${result.imported} siswa berhasil diimpor.`);
      await refreshAll(false);
    } catch (error) {
      setCsvResult(error.message || 'File belum dapat diproses.');
      showNotice(error.message || 'Impor siswa gagal.', 'error');
    } finally {
      setCsvBusy(false);
      event.target.value = '';
    }
  }

  const titleForSection = ADMIN_NAV.find((item) => item.id === section)?.label || 'Administrasi';

  if (loading) {
    return (
      <div className="space-y-5" role="status" aria-label="Memuat data administrasi">
        <div><div className="skeleton-shimmer h-3 w-36 rounded" /><div className="skeleton-shimmer mt-3 h-6 w-56 rounded" /></div>
        <div data-motion-stagger className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((item) => <div key={item} className="rounded-lg border border-line bg-white p-4"><div className="skeleton-shimmer h-3 w-2/3 rounded" /><div className="skeleton-shimmer mt-4 h-8 w-1/3 rounded" /><div className="skeleton-shimmer mt-3 h-3 w-4/5 rounded" /></div>)}
        </div>
        <div className="rounded-lg border border-line bg-white p-4"><div className="skeleton-shimmer h-4 w-40 rounded" />{[0, 1, 2, 3].map((item) => <div key={item} className="skeleton-shimmer mt-4 h-10 w-full rounded" />)}</div>
      </div>
    );
  }

  if (loadError && !settings) {
    return <div className="mx-auto max-w-xl"><ErrorState title="Data administrasi belum dapat dimuat" message={loadError} description="Periksa koneksi dan akses Administrator. Data yang sudah tampil tidak dihapus ketika pembaruan gagal." onRetry={() => refreshAll(false)}/></div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div><h1 className="text-2xl font-semibold tracking-tight text-ink">{titleForSection}</h1></div>
        <button type="button" onClick={() => refreshAll()} disabled={refreshing} title={refreshing ? 'Pembaruan sedang berlangsung' : 'Muat ulang data administrasi'} className="button-secondary inline-flex items-center justify-center gap-2 self-start sm:self-auto"><RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />Perbarui data</button>
      </div>

      {notice?.type === 'error' && <ErrorState title="Perubahan belum berhasil" message={notice.message} description="Periksa data yang diisi dan pesan validasi, lalu perbaiki sebelum mencoba kembali."/>}
      {notice && notice.type !== 'error' && <SuccessMessage message={notice.message} onDismiss={() => setNotice(null)}/>}
      {loadError && settings && <ErrorState title="Pembaruan data belum berhasil" message={loadError} description="Data administrasi sebelumnya tetap ditampilkan. Periksa koneksi atau layanan Apps Script, kemudian muat ulang." onRetry={() => refreshAll(false)}/>}

      <div className="space-y-5">
          {section === 'overview' && (
        <section className="min-w-0 space-y-5">
          <div className="grid min-w-0 grid-cols-2 gap-3 xl:grid-cols-5">
            <StatCard label="Siswa aktif" value={adminOverview.activeStudents} helper="Peserta didik terdaftar" icon={Users}/>
            <StatCard label="Kelas aktif" value={adminOverview.activeClasses} helper="Rombongan belajar" icon={School} tone="green"/>
            <StatCard label="Guru mapel" value={adminOverview.activeTeachers} helper="Akun guru aktif" icon={GraduationCap} tone="slate"/>
            <StatCard label="Mapel aktif" value={adminOverview.activeSubjects} helper="Semua kelompok mapel" icon={BookOpen} tone="amber"/>
            <StatCard label="Penugasan" value={adminOverview.activeAssignments} helper={<><span className="whitespace-nowrap">{activeYear}</span> · {activeSemester === 'GANJIL' ? 'Ganjil' : 'Genap'}</>} icon={ClipboardList}/>
          </div>

          <div className="grid min-w-0 gap-4 xl:grid-cols-[11fr_9fr]">
            <section className="min-w-0 rounded-xl border border-line bg-white p-4 shadow-sm sm:p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-ink">Kelengkapan e-Rapor</h2>
                  <p className="mt-1 text-[11px] text-muted"><span className="whitespace-nowrap">{activeYear}</span> · Semester {activeSemester === 'GANJIL' ? 'Ganjil' : 'Genap'}</p>
                </div>
                <button type="button" onClick={refreshCompleteness} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-brand-700 transition hover:bg-brand-50">
                  <RefreshCw size={13}/> Perbarui
                </button>
              </div>
              {completeness ? (
                adminOverview.totalExpected > 0 ? (
                  <CompletionDonut finalized={adminOverview.totalFinalized} drafts={adminOverview.totalDrafts} missing={adminOverview.totalMissing} total={adminOverview.totalExpected} percent={adminOverview.completionPercent}/>
                ) : (
                  <div className="rounded-lg bg-canvas px-4 py-8 text-center">
                    <p className="text-sm font-semibold text-ink">Belum ada target penilaian</p>
                    <p className="mt-1 text-xs text-muted">Periksa penugasan guru pada periode aktif.</p>
                  </div>
                )
              ) : (
                <div className="rounded-lg bg-canvas px-4 py-8 text-center text-xs text-muted">Memuat kelengkapan nilai…</div>
              )}
            </section>

            <section className="min-w-0 rounded-xl border border-line bg-white p-4 shadow-sm sm:p-5">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700"><Activity size={17}/></span>
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-ink">Periode aktif</h2>
                  <p className="text-[11px] text-muted">Pengaturan akademik saat ini</p>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-canvas p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Tahun ajaran</p>
                  <p className="mt-1 whitespace-nowrap text-lg font-bold tabular-nums text-ink">{activeYear}</p>
                </div>
                <div className="rounded-lg bg-canvas p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Semester</p>
                  <p className="mt-1 text-lg font-bold text-ink">{activeSemester === 'GANJIL' ? 'Ganjil' : 'Genap'}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line px-3 py-2.5">
                <span className="flex min-w-0 items-center gap-2 text-xs font-semibold text-ink">
                  {completeness?.locked ? <Lock size={15} className="shrink-0 text-amber-600"/> : <Unlock size={15} className="shrink-0 text-emerald-600"/>}
                  {completeness?.locked ? 'Input nilai dikunci' : 'Input nilai terbuka'}
                </span>
                <button type="button" onClick={() => setSection('lock')} className="text-xs font-semibold text-brand-700 hover:underline">Pengaturan</button>
              </div>
              <div className="mt-4 grid siakad-auto-grid-compact gap-2 border-t border-line pt-4">
                <div><p className="text-[10px] text-muted">Jurusan</p><p className="mt-1 text-lg font-bold tabular-nums text-ink">{adminOverview.activeMajors}</p></div>
                <div><p className="text-[10px] text-muted">Pengguna</p><p className="mt-1 text-lg font-bold tabular-nums text-ink">{adminOverview.activeUsers}</p></div>
                <div><p className="text-[10px] text-muted">Penugasan</p><p className="mt-1 text-lg font-bold tabular-nums text-ink">{adminOverview.activeAssignments}</p></div>
              </div>
            </section>
          </div>

          <div className="grid min-w-0 gap-4 xl:grid-cols-2">
            <section className="min-w-0 rounded-xl border border-line bg-white p-4 shadow-sm sm:p-5">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-ink">Sebaran siswa per tingkat</h2>
                  <p className="mt-1 text-[11px] text-muted">Berdasarkan kelas aktif</p>
                </div>
                <span className="text-[10px] text-muted">{adminOverview.gradeLevels.reduce((sum, item) => sum + item.classes, 0)} kelas</span>
              </div>
              <AdminBarList items={adminOverview.gradeLevels} emptyLabel="Data tingkat kelas belum tersedia."/>
            </section>

            <section className="min-w-0 rounded-xl border border-line bg-white p-4 shadow-sm sm:p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-ink">Perlu perhatian</h2>
                  <p className="mt-1 text-[11px] text-muted">Kelas dengan nilai belum lengkap</p>
                </div>
                <button type="button" onClick={() => setSection('Pengampu')} className="text-xs font-semibold text-brand-700 hover:underline">Penugasan guru</button>
              </div>
              {adminOverview.attentionClasses.length ? (
                <div className="divide-y divide-line">
                  {adminOverview.attentionClasses.map((item) => (
                    <div key={item.classId} className="flex min-w-0 items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                      <div className="min-w-0 flex-1">
                        <p className="whitespace-normal break-words text-xs font-semibold leading-4 text-ink">{item.className}</p>
                        <p className="mt-1 text-[10px] text-muted">{Number(item.missing) || 0} belum diisi · {Number(item.drafts) || 0} draft</p>
                      </div>
                      <div className="w-24 shrink-0">
                        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-[#E8A317]" style={{width:`${Math.max(0,Math.min(100,Number(item.completionPercent)||0))}%`}}/></div>
                        <p className="mt-1 text-right text-[10px] font-semibold tabular-nums text-ink">{Number(item.completionPercent)||0}%</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-lg bg-canvas px-3 py-7 text-center text-xs text-muted">
                  {adminOverview.classRows.length ? 'Semua kelas sudah mencapai status FINAL.' : 'Belum ada data kelengkapan untuk periode ini.'}
                </div>
              )}
            </section>
          </div>

          <section className="min-w-0 overflow-hidden rounded-xl border border-line bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-4 sm:px-5">
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-ink">Kelengkapan nilai per kelas</h2>
                <p className="mt-1 text-[11px] text-muted">{adminOverview.classRows.length} kelas · {adminOverview.totalExpected.toLocaleString('id-ID')} entri penilaian</p>
              </div>
              <button type="button" onClick={refreshCompleteness} className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-brand-700 transition hover:bg-brand-50">
                <RefreshCw size={13}/> Muat ulang
              </button>
            </div>
            {!completeness ? (
              <div className="px-4 py-9 text-center text-xs text-muted">Memuat data kelengkapan…</div>
            ) : !completeness.classes?.length ? (
              <EmptyState title="Belum ada data penugasan" description="Tambahkan kelas, siswa, mata pelajaran, dan penugasan guru untuk melihat kelengkapan nilai."/>
            ) : (
              <>
                <div className="w-full max-w-full overflow-x-auto" role="region" aria-label="Kelengkapan nilai per kelas" tabIndex={0}>
                  <table className="mobile-card-table mobile-card-table-admin-completeness w-full min-w-[620px] table-auto text-left">
                    <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="px-4 py-3">Kelas</th>
                        <th className="px-4 py-3">Siswa</th>
                        <th className="px-4 py-3">Mapel</th>
                        <th className="px-4 py-3">Final</th>
                        <th className="px-4 py-3">Kelengkapan</th>
                      </tr>
                    </thead>
                    <tbody key={completenessPage} className="divide-y divide-line pagination-content-enter">
                      {completenessPageRows.map((item) => (
                        <tr key={item.classId}>
                          <td data-label="Kelas" className="px-4 py-3"><p className="text-sm font-semibold text-ink">{item.className}</p><p className="text-xs text-muted">{item.jurusan || 'Jurusan belum ditentukan'}</p></td>
                          <TableCell dataLabel="Siswa">{item.studentCount}</TableCell>
                          <TableCell dataLabel="Mapel">{item.subjectCount}</TableCell>
                          <TableCell dataLabel="Nilai final"><span className="font-semibold text-ink">{item.finalized}</span><span className="text-xs text-muted"> / {item.expected}</span></TableCell>
                          <td data-label="Kelengkapan" className="px-4 py-3"><div className="flex min-w-0 flex-wrap items-center gap-3"><div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-500" style={{width:`${Math.max(0,Math.min(100,Number(item.completionPercent)||0))}%`}}/></div><span className="text-xs font-semibold tabular-nums text-ink">{Number(item.completionPercent)||0}%</span></div><p className="mt-1 whitespace-normal text-[10px] leading-4 text-muted">{item.missing} belum diisi · {item.drafts} draft</p></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pagination page={completenessPage} pageSize={completenessPageSize} total={adminOverview.classRows.length}
                  onPageChange={setCompletenessPage}
                  onPageSizeChange={(size) => {setCompletenessPageSize(size);setCompletenessPage(1);}}/>
              </>
            )}
          </section>
        </section>
      )}

      {section === 'portal' && <PortalContentAdminPage />}

      {section === 'settings' && (
        <form onSubmit={saveSettings} className="min-w-0 space-y-4">
          <div className="grid min-w-0 gap-4 xl:grid-cols-12">
            <section className="min-w-0 rounded-xl border border-line bg-white p-4 shadow-sm sm:p-5 xl:col-span-7">
              <div className="mb-4">
                <h2 className="text-sm font-bold text-ink">Identitas Sekolah</h2>
              </div>
              <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                <div className="min-w-0">
                  <label className="form-label">Nama sekolah</label>
                  <input name="schoolName" required defaultValue={settings?.schoolName || 'SMK Tutwuri Handayani'} className="field-control"/>
                </div>
                <div className="min-w-0">
                  <label className="form-label">Nama sistem</label>
                  <input name="systemName" defaultValue={settings?.systemName || 'e-Rapor'} className="field-control"/>
                </div>
                <div className="min-w-0">
                  <label className="form-label">Nama kepala sekolah</label>
                  <input name="principalName" defaultValue={settings?.principalName || ''} className="field-control"/>
                </div>
                <div className="min-w-0">
                  <label className="form-label">Kota penandatanganan</label>
                  <input name="city" defaultValue={settings?.city || ''} className="field-control"/>
                </div>
                <div className="min-w-0 sm:col-span-2">
                  <label className="form-label">Alamat sekolah</label>
                  <textarea name="schoolAddress" rows={2} defaultValue={settings?.schoolAddress || ''} className="field-control"/>
                </div>
                <div className="min-w-0">
                  <label className="form-label">Jenis identitas kepala sekolah</label>
                  <select name="principalIdType" defaultValue={settings?.principalIdType || 'NIP'} className="field-control">
                    <option value="NIP">NIP</option>
                    <option value="NUPTK">NUPTK</option>
                  </select>
                </div>
                <div className="min-w-0">
                  <label className="form-label">Nomor identitas</label>
                  <input name="principalId" defaultValue={settings?.principalId || settings?.principalNip || ''} className="field-control"/>
                </div>
                <div className="min-w-0 sm:col-span-2">
                  <label className="form-label">Tanggal rapor</label>
                  <input name="reportDate" type="date" defaultValue={settings?.reportDate || ''} className="field-control sm:max-w-xs"/>
                </div>
              </div>
            </section>

            <section className="min-w-0 rounded-xl border border-line bg-white p-4 shadow-sm sm:p-5 xl:col-span-5">
              <h2 className="mb-4 text-sm font-bold text-ink">Tampilan & Logo</h2>
              <div className="space-y-4">
                <div className="min-w-0">
                  <label className="form-label">Logo sekolah</label>
                  <div className="flex min-w-0 flex-col gap-3 rounded-lg border border-line bg-canvas/50 p-3 sm:flex-row sm:items-center">
                    <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-white">
                      {logoData ? <img src={logoData} alt="Pratinjau logo sekolah" className="h-full w-full object-contain p-2"/> : <School size={28} className="text-slate-300"/>}
                    </div>
                    <div className="min-w-0 flex-1">
                      <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleLogoUpload} className="block w-full max-w-full text-xs text-muted file:mr-2 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-brand-700"/>
                      <p className="mt-2 text-[10px] text-muted">PNG, JPG, WebP · Maksimal 8 MB</p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        {logoData && <button type="button" onClick={requestLogoRemoval} className="button-secondary min-h-8 px-3 text-xs">Hapus logo</button>}
                        {logoBusy && <span role="status" className="text-[10px] text-muted">Mengoptimalkan…</span>}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="min-w-0">
                  <label className="form-label">Gambar halaman login</label>
                  <div className="min-w-0 rounded-lg border border-line bg-canvas/50 p-3">
                    <div className="mb-3 flex min-h-28 items-center justify-center overflow-hidden rounded-lg border border-line bg-white">
                      {(loginImagePreview || loginImageUrl)
                        ? <img src={loginImagePreview || loginImageUrl} alt="Pratinjau gambar halaman login" className="max-h-44 w-full object-cover"/>
                        : <div className="px-4 py-7 text-center"><School size={24} className="mx-auto text-slate-300"/><p className="mt-2 text-[11px] text-muted">Belum ada gambar</p></div>}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className={`inline-flex min-h-9 max-w-full cursor-pointer items-center gap-2 rounded-lg bg-brand-50 px-3 py-2 text-xs font-semibold text-brand-700 transition hover:bg-brand-100 ${loginImageBusy ? 'pointer-events-none opacity-60' : ''}`}>
                        <Upload size={14}/>
                        {loginImageBusy ? 'Mengunggah…' : loginImageUrl ? 'Ganti gambar' : 'Unggah gambar'}
                        <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleLoginImageUpload} disabled={loginImageBusy} className="sr-only"/>
                      </label>
                      {loginImageUrl && !loginImagePreview && <button type="button" onClick={removeLoginImage} disabled={loginImageBusy} className="button-secondary min-h-9 px-3 text-xs">Hapus</button>}
                      {loginImagePreview && <button type="button" onClick={() => {setLoginImagePreview('');setLoginImageError('');}} disabled={loginImageBusy} className="button-secondary min-h-9 px-3 text-xs">Batalkan</button>}
                    </div>
                    {loginImagePreview && <p className="mt-2 whitespace-normal break-words text-[10px] leading-4 text-amber-800">{loginImageBusy ? 'Gambar sedang diunggah.' : 'Pratinjau belum tersimpan. Pilih ulang gambar untuk mengunggah.'}</p>}
                    {loginImageError && <p role="alert" className="mt-2 whitespace-normal break-words text-xs text-rose-700">{loginImageError}</p>}
                    <p className="mt-2 text-[10px] text-muted">PNG, JPG, WebP · Maksimal 8 MB</p>
                  </div>
                </div>
              </div>
            </section>

            <section className="min-w-0 rounded-xl border border-line bg-white p-4 shadow-sm sm:p-5 xl:col-span-7">
              <h2 className="mb-4 text-sm font-bold text-ink">Periode Akademik</h2>
              <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                <div className="min-w-0 sm:col-span-2">
                  <label className="form-label">Daftar tahun ajaran</label>
                  <input name="academicYears" defaultValue={(settings?.academicYears || [activeYear]).join(', ')} className="field-control"/>
                  <p className="mt-1 text-[10px] text-muted">Pisahkan dengan koma.</p>
                </div>
                <div className="min-w-0">
                  <label className="form-label">Tahun ajaran aktif</label>
                  <input name="activeAcademicYear" required defaultValue={activeYear} className="field-control" placeholder="2026/2027"/>
                </div>
                <div className="min-w-0">
                  <label className="form-label">Semester aktif</label>
                  <select name="activeSemester" defaultValue={activeSemester} className="field-control">
                    <option value="GANJIL">Ganjil</option>
                    <option value="GENAP">Genap</option>
                  </select>
                </div>
              </div>
            </section>

            <section className="min-w-0 rounded-xl border border-line bg-white p-4 shadow-sm sm:p-5 xl:col-span-5">
              <h2 className="mb-4 text-sm font-bold text-ink">Komposisi Nilai Akhir</h2>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-2">
                {['Formatif','Sumatif','ASTS','ASAS'].map((label) => (
                  <div key={label} className="rounded-lg bg-canvas px-3 py-3 text-center">
                    <p className="text-xs font-medium text-muted">{label}</p>
                    <p className="mt-1 text-xl font-bold tabular-nums text-ink">25%</p>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-end">
            <button type="submit" disabled={busy} className="button-primary min-h-11 w-full gap-2 sm:w-auto">
              {busy ? <><LoaderCircle size={15} className="animate-spin"/> Menyimpan…</> : <><Check size={15}/> Simpan pengaturan</>}
            </button>
          </div>
        </form>
      )}

      {section === 'switch' && (
        <section className="max-w-3xl space-y-5">
          <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
            <div className="border-b border-line bg-gradient-to-r from-brand-50/90 via-white to-white p-5 sm:p-6">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-100 text-brand-700 shadow-sm"><KeyRound size={21}/></div>
                <div>
                  <h2 className="text-sm font-semibold text-ink">Tukar Akses Pengguna</h2>
                  <p className="mt-1 text-xs leading-5 text-muted">Buka tampilan sesuai role pengguna untuk membantu pemeriksaan. Kode verifikasi Admin diperiksa langsung oleh Apps Script.</p>
                </div>
              </div>
            </div>
            <form onSubmit={handleSwitchAccess} className="space-y-5 p-5 sm:p-6">
              <div>
                <label className="form-label" htmlFor="switch-target">Pilih akun tujuan</label>
                <select id="switch-target" required value={switchTargetId} onChange={(event) => { setSwitchTargetId(event.target.value); setSwitchTokenError(''); }} className="field-control">
                  <option value="">Pilih pengguna</option>
                  {users.filter((item) => isActive(item.isActive) && !item.roles?.includes('ADMIN') && item.roles?.some((role) => ['GURU_MAPEL', 'WALI_KELAS', 'STAF_TU', 'BENDAHARA'].includes(role))).map((item) => (
                    <option key={item.userId} value={item.userId}>{item.fullName} · @{item.username} · {item.roles.map((role) => ({ GURU_MAPEL: 'Guru Mapel', WALI_KELAS: 'Wali Kelas', STAF_TU: 'Staf TU', BENDAHARA: 'Bendahara' }[role] || role)).join(' + ')}</option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-muted">Akun aktif Guru Mapel, Wali Kelas, Staf TU, atau Bendahara dapat dipilih.</p>
              </div>
              <div>
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <label className="form-label mb-0" htmlFor="switch-token-0">Kode verifikasi Admin</label>
                  <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">6 digit</span>
                </div>
                <div className={`mt-2 flex flex-wrap gap-2.5 sm:gap-3 ${switchErrorShake ? 'token-error-shake' : switchToken.every(Boolean) ? 'token-ready-pop' : ''}`} onPaste={handleSwitchTokenPaste}>
                  {switchToken.map((digit, index) => (
                    <input
                      key={index}
                      ref={(element) => { switchTokenInputRefs.current[index] = element; }}
                      id={index === 0 ? 'switch-token-0' : undefined}
                      type="password"
                      inputMode="numeric"
                      pattern="[0-9]"
                      maxLength={6}
                      autoComplete={index === 0 ? 'one-time-code' : 'off'}
                      aria-label={`Digit ${index + 1} dari 6`}
                      value={digit}
                      disabled={switchBusy}
                      onChange={(event) => updateSwitchTokenDigit(index, event.target.value)}
                      onKeyDown={(event) => handleSwitchTokenKeyDown(event, index)}
                      className={`token-digit h-14 w-11 rounded-xl border-2 bg-white text-center text-xl font-bold tabular-nums text-ink outline-none transition-all sm:h-16 sm:w-[54px] ${switchTokenError ? 'border-red-400 bg-red-50 text-red-700' : digit ? 'border-brand-300 bg-brand-50/50' : 'border-slate-200 hover:border-brand-200'}`}
                    />
                  ))}
                </div>
                <p className={`mt-2 min-h-5 text-[11px] leading-5 ${switchTokenError ? 'font-semibold text-red-600' : 'text-muted'}`} role={switchTokenError ? 'alert' : 'status'}>
                  {switchTokenError || 'Masukkan 6 angka kode verifikasi. Anda dapat menempelkan seluruh kode sekaligus.'}
                </p>
                <p className="text-[11px] text-muted">Kode diverifikasi di Google Apps Script dan tidak disimpan di browser atau sistem. Lima percobaan salah mengunci fitur selama 15 menit.</p>
              </div>
              <div className="rounded-xl border border-amber-100 bg-amber-50/70 p-3 text-xs leading-5 text-amber-900">
                Akses sementara berlaku maksimal 1 jam. Aktivitas dicatat atas Admin yang memulai Tukar Akses dan akun yang sedang digunakan. Klik "Kembali ke Admin" untuk mengakhiri lebih awal.
              </div>
              <div className="flex justify-end">
                <button type="submit" disabled={switchBusy || !switchTargetId || !switchToken.every(Boolean)} className="button-primary min-w-56 gap-2">
                  {switchBusy ? <><LoaderCircle size={16} className="animate-spin"/>Memverifikasi kode…</> : <><ShieldCheck size={16}/>Verifikasi & Tukar Akses</>}
                </button>
              </div>
            </form>
          </div>
          <div className="rounded-xl border border-line bg-white p-4 text-xs leading-5 text-muted">
            Hanya hash dan salt kode verifikasi yang disimpan pada Script Properties. Kode enam digit perlu dikonfigurasi oleh administrator teknis melalui editor Apps Script.
          </div>
        </section>
      )}
      {section === 'studentAccounts' && <StudentAccountsPreview students={records.Siswa} classes={records.Kelas} users={users} onProvisioned={() => refreshAll(false)} />}

      {section === 'users' && (
        <div className="space-y-4">
          {userAccountView === 'staff' && (
            <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
              <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"><div><h2 className="text-sm font-semibold text-ink">Akun Guru & Staf</h2></div><button type="button" onClick={() => openUserModal()} className="button-primary inline-flex items-center justify-center gap-2"><Plus size={16} />Tambah akun</button></div>
              <div className="border-b border-line px-4 py-3 sm:px-5"><AdvancedTableToolbar search={search} onSearch={(v)=>{setSearch(v);setPage(1);setStudentAccountsPage(1);}} columns={userFilterColumns} filterKey={filterKey} onFilterKey={(v)=>{setFilterKey(v);setPage(1);setStudentAccountsPage(1);}} filterValue={filterValue} onFilterValue={(v)=>{setFilterValue(v);setPage(1);setStudentAccountsPage(1);}} sortKey={sortKey} onSortKey={(v)=>{setSortKey(v);setPage(1);setStudentAccountsPage(1);}} sortDirection={sortDirection} onSortDirection={setSortDirection} onReset={()=>{setSearch('');setFilterKey('');setFilterValue('');setSortKey('');setSortDirection('asc');setPage(1);setStudentAccountsPage(1);}} /></div>
              <div className="w-full max-w-full overflow-x-auto" role="region" aria-label="Daftar akun guru dan staf" tabIndex={0}><table className="mobile-card-table mobile-card-table-admin-users w-full min-w-[700px] table-auto text-left"><thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-400"><tr><th className="px-5 py-3">Nama</th><th className="px-4 py-3">Username</th><th className="px-4 py-3">Hak akses</th><th className="px-4 py-3">Status</th><th className="px-5 py-3 text-right">Aksi</th></tr></thead><tbody key={page} className="divide-y divide-line pagination-content-enter">{userPageRows.map((item) => <tr key={item.userId} className="hover:bg-slate-50/70"><td data-label="Nama" className="px-5 py-3"><p className="text-sm font-semibold text-ink">{item.fullName}</p>{item.roles?.includes('KAPROG') && <p className="mt-1 text-[10px] text-brand-700">Program: {(item.jurusanIds || []).map((id) => lookups.jurusan[id] || id).join(', ') || 'Belum ditetapkan'}</p>}</td><td data-label="Username" className="px-4 py-3 text-xs text-muted">{item.username || '—'}</td><td data-label="Hak akses" className="px-4 py-3"><div className="flex flex-wrap gap-1">{item.roles?.map((role) => <span key={role} className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600">{{ ADMIN: 'Admin', STAF_TU: 'Staf Tata Usaha', BENDAHARA: 'Bendahara', KEPALA_TU: 'Kepala TU', KEPALA_SEKOLAH: 'Kepala Sekolah', WAKA_KURIKULUM: 'Waka Kurikulum', WAKA_KESISWAAN: 'Waka Kesiswaan', WAKASEK_HUBIN: 'Wakasek Hubungan Industri', KAPROG: 'Kepala Program Keahlian (Kaprog)', WAKA_HUMASTRI_KAPROG: 'Kepala Program Keahlian (Kaprog)', GURU_MAPEL: 'Guru Mapel / Produktif', WALI_KELAS: 'Wali Kelas', GURU_BK: 'Guru BK' }[role] || role}</span>)}</div></td><td data-label="Status" className="px-4 py-3"><span className={isActive(item.isActive) ? 'rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-700' : 'rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-500'}>{displayBoolean(item.isActive)}</span></td><td data-label="Aksi" className="px-5 py-3"><div className="flex justify-end gap-1"><button type="button" title="Edit akun" onClick={() => openUserModal(item)} className="icon-button"><Pencil size={15} /></button><button type="button" title="Reset password" onClick={() => handleResetPassword(item)} className="icon-button"><KeyRound size={15} /></button></div></td></tr>)}</tbody></table></div>
              <Pagination page={page} pageSize={pageSize} total={filteredUsers.length} onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1); setStudentAccountsPage(1); }} />
              {filteredUsers.length === 0 && <EmptyState title="Belum ada akun guru atau staf" description="Tambahkan akun tenaga pendidik atau kependidikan." />}
            </section>
          )}
          {userAccountView === 'students' && (
            <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
              <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"><div><h2 className="text-sm font-semibold text-ink">Akun Siswa</h2><p className="mt-1 text-xs text-muted">Nama dan NIS diambil otomatis dari Master Siswa.</p></div><button type="button" onClick={handleProvisionStudentAccounts} disabled={studentAccountsBusy || loading} className="button-secondary inline-flex items-center justify-center gap-2 disabled:opacity-60"><GraduationCap size={16} />{studentAccountsBusy ? 'Membuat akun…' : 'Buat akun siswa'}</button></div>
              <div className="w-full max-w-full overflow-x-auto" role="region" aria-label="Daftar akun siswa" tabIndex={0}><table className="mobile-card-table mobile-card-table-admin-users w-full min-w-[620px] table-auto text-left"><thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-400"><tr><th className="px-5 py-3">Nama siswa</th><th className="px-4 py-3">NIS / Username</th><th className="px-4 py-3">Status akun</th><th className="px-5 py-3 text-right">Aksi</th></tr></thead><tbody key={studentAccountsPage} className="divide-y divide-line pagination-content-enter">{studentUserPageRows.map((item) => <tr key={item.userId} className="hover:bg-slate-50/70"><td data-label="Nama siswa" className="px-5 py-3"><p className="text-sm font-semibold text-ink">{item.displayStudentName}</p>{!item.masterStudent && <p className="text-[10px] text-amber-700">Tidak ditemukan di Master Siswa</p>}</td><td data-label="NIS / Username" className="px-4 py-3 text-xs tabular-nums text-muted">{item.displayStudentNis}</td><td data-label="Status akun" className="px-4 py-3"><span className={isActive(item.isActive) ? 'rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-700' : 'rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-500'}>{displayBoolean(item.isActive)}</span></td><td data-label="Aksi" className="px-5 py-3"><div className="flex justify-end gap-1"><button type="button" title="Edit akun siswa" onClick={() => openUserModal(item)} className="icon-button"><Pencil size={15}/></button><button type="button" title="Reset password siswa" onClick={() => handleResetPassword(item)} className="icon-button"><KeyRound size={15}/></button></div></td></tr>)}</tbody></table></div>
              <Pagination page={studentAccountsPage} pageSize={pageSize} total={filteredStudentUsers.length} onPageChange={setStudentAccountsPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1); setStudentAccountsPage(1); }} />
              {filteredStudentUsers.length === 0 && <EmptyState title="Belum ada akun siswa" description="Buat akun dari data siswa aktif yang memiliki NIS." />}
            </section>
          )}
        </div>
      )}

      {section === 'elective' && <ElectiveGroupsPage token={token} />}

      {section === 'Jurusan' && (
        <section className="min-w-0">
          <section className="overflow-hidden rounded-xl border border-line bg-white shadow-sm">
            <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-ink">Program Keahlian</h2>
              </div>
              <button type="button" onClick={() => openCreate('Jurusan')} className="button-primary inline-flex min-h-10 items-center justify-center gap-2">
                <Plus size={15}/> Tambah Jurusan
              </button>
            </div>

            <div className="border-b border-line px-4 py-3 sm:px-5">
              <AdvancedTableToolbar
                search={search}
                onSearch={(value) => {setSearch(value);setPage(1);}}
                columns={entityFilterColumns}
                filterKey={filterKey}
                onFilterKey={(value) => {setFilterKey(value);setPage(1);}}
                filterValue={filterValue}
                onFilterValue={(value) => {setFilterValue(value);setPage(1);}}
                sortKey={sortKey}
                onSortKey={(value) => {setSortKey(value);setPage(1);}}
                sortDirection={sortDirection}
                onSortDirection={(value) => {setSortDirection(value);setPage(1);}}
                onReset={() => {setSearch('');setFilterKey('');setFilterValue('');setSortKey('');setSortDirection('asc');setPage(1);}}
              />
            </div>

            {records.Jurusan.length === 0 ? (
              <EmptyState title="Belum ada jurusan" description="Tambahkan program keahlian pertama untuk mulai mengelola kelas dan mata pelajaran berdasarkan jurusan."/>
            ) : filteredEntityRows.length === 0 ? (
              <EmptyState title="Jurusan tidak ditemukan" description="Coba kata kunci atau filter yang berbeda."/>
            ) : (
              <>
                <div className="w-full max-w-full overflow-x-auto" role="region" aria-label="Daftar program keahlian" tabIndex={0}>
                  <table className="mobile-card-table mobile-card-table-admin-entity w-full min-w-[760px] table-auto text-left">
                    <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="px-4 py-3">Program Keahlian</th>
                        <th className="px-4 py-3">Kode</th>
                        <th className="px-4 py-3 text-center">Kelas</th>
                        <th className="px-4 py-3 text-center">Mapel</th>
                        <th className="px-4 py-3">Kaprog</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody key={page} className="divide-y divide-line pagination-content-enter">
                      {entityPageRows.map((major) => {
                        const relatedClasses = records.Kelas.filter((item) => isActive(item.isActive) && String(item.jurusanId) === String(major.jurusanId));
                        const relatedSubjects = records.Mapel.filter((item) => isActive(item.isActive) && String(item.jurusanId) === String(major.jurusanId));
                        const assignedKaprog = activeKaprogUsers.filter((item) => (item.jurusanIds || []).some((id) => String(id) === String(major.jurusanId)));
                        return (
                          <tr key={major.jurusanId} className="hover:bg-slate-50/70">
                            <td data-label="Program Keahlian" className="min-w-0 px-4 py-3">
                              <p className="whitespace-normal break-words text-sm font-semibold leading-5 text-ink">{major.name}</p>
                            </td>
                            <TableCell dataLabel="Kode">{major.code || '—'}</TableCell>
                            <TableCell dataLabel="Kelas"><span className="font-semibold tabular-nums text-ink">{relatedClasses.length}</span></TableCell>
                            <TableCell dataLabel="Mapel"><span className="font-semibold tabular-nums text-ink">{relatedSubjects.length}</span></TableCell>
                            <td data-label="Kaprog" className="px-4 py-3">
                              {assignedKaprog.length ? (
                                <div className="flex flex-wrap gap-1">
                                  {assignedKaprog.map((item) => <span key={item.userId} className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-medium text-slate-600">{item.fullName}</span>)}
                                </div>
                              ) : <span className="text-xs text-muted">Belum ditetapkan</span>}
                            </td>
                            <td data-label="Status" className="px-4 py-3">
                              <span className={'rounded-full px-2 py-1 text-[10px] font-semibold ' + (isActive(major.isActive) ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500')}>
                                {isActive(major.isActive) ? 'Aktif' : 'Nonaktif'}
                              </span>
                            </td>
                            <td data-label="Aksi" className="px-4 py-3">
                              <div className="flex justify-end gap-1">
                                <button type="button" onClick={() => openEdit('Jurusan', major)} title="Edit jurusan" aria-label={'Edit ' + major.name} className="icon-button"><Pencil size={15}/></button>
                                <button type="button" onClick={() => deleteEntity('Jurusan', major)} title="Hapus jurusan" aria-label={'Hapus ' + major.name} className="icon-button text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 size={15}/></button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <Pagination page={page} pageSize={pageSize} total={filteredEntityRows.length} onPageChange={setPage} onPageSizeChange={(size) => {setPageSize(size);setPage(1);}}/>
              </>
            )}
          </section>
        </section>
      )}

      {section === 'Kelas' && (
        <section className="min-w-0">
          <section className="overflow-hidden rounded-xl border border-line bg-white shadow-sm">
            <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-ink">Daftar Kelas & Wali Kelas</h2>
              </div>
              <button type="button" onClick={() => openCreate('Kelas')} className="button-primary inline-flex min-h-10 items-center justify-center gap-2">
                <Plus size={15}/> Tambah Kelas
              </button>
            </div>

            <div className="border-b border-line px-4 py-3 sm:px-5">
              <AdvancedTableToolbar
                search={search}
                onSearch={(value) => {setSearch(value);setPage(1);}}
                columns={entityFilterColumns}
                filterKey={filterKey}
                onFilterKey={(value) => {setFilterKey(value);setPage(1);}}
                filterValue={filterValue}
                onFilterValue={(value) => {setFilterValue(value);setPage(1);}}
                sortKey={sortKey}
                onSortKey={(value) => {setSortKey(value);setPage(1);}}
                sortDirection={sortDirection}
                onSortDirection={(value) => {setSortDirection(value);setPage(1);}}
                onReset={() => {setSearch('');setFilterKey('');setFilterValue('');setSortKey('');setSortDirection('asc');setPage(1);}}
              />
            </div>

            {records.Kelas.length === 0 ? (
              <EmptyState title="Belum ada kelas" description="Tambahkan rombongan belajar untuk mulai menempatkan siswa dan menetapkan wali kelas."/>
            ) : filteredEntityRows.length === 0 ? (
              <EmptyState title="Kelas tidak ditemukan" description="Coba kata kunci atau filter yang berbeda."/>
            ) : (
              <>
                <div className="w-full max-w-full overflow-x-auto" role="region" aria-label="Daftar kelas dan wali kelas" tabIndex={0}>
                  <table className="mobile-card-table mobile-card-table-admin-entity w-full min-w-[900px] table-auto text-left">
                    <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="px-4 py-3">Nama Kelas</th>
                        <th className="px-4 py-3">Tingkat</th>
                        <th className="px-4 py-3">Jurusan</th>
                        <th className="px-4 py-3 text-center">Siswa</th>
                        <th className="px-4 py-3">Wali Kelas</th>
                        <th className="px-4 py-3">Tahun Ajaran</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody key={page} className="divide-y divide-line pagination-content-enter">
                      {entityPageRows.map((record) => {
                        const studentCount = records.Siswa.filter((student) => isActive(student.isActive) && String(student.classId) === String(record.classId)).length;
                        const homeroom = users.find((item) => String(item.userId) === String(record.homeroomTeacherId));
                        const validHomeroom = homeroom && isActive(homeroom.isActive) && homeroom.roles?.includes('WALI_KELAS');
                        return (
                          <tr key={record.classId} className="hover:bg-slate-50/70">
                            <td data-label="Nama Kelas" className="min-w-0 px-4 py-3">
                              <p className="whitespace-normal break-words text-sm font-semibold leading-5 text-ink">{record.className}</p>
                            </td>
                            <TableCell dataLabel="Tingkat">{record.tingkat || '—'}</TableCell>
                            <TableCell dataLabel="Jurusan">{lookups.jurusan[record.jurusanId] || 'Belum terhubung'}</TableCell>
                            <TableCell dataLabel="Siswa"><span className="font-semibold tabular-nums text-ink">{studentCount}</span></TableCell>
                            <td data-label="Wali Kelas" className="px-4 py-3">
                              {validHomeroom ? (
                                <div className="min-w-0">
                                  <p className="whitespace-normal break-words text-xs font-semibold leading-4 text-ink">{homeroom.fullName}</p>
                                  <p className="mt-1 text-[10px] text-muted">@{homeroom.username}</p>
                                </div>
                              ) : <span className="text-xs font-medium text-amber-700">Belum ditetapkan</span>}
                            </td>
                            <TableCell dataLabel="Tahun Ajaran">{record.academicYear || '—'}</TableCell>
                            <td data-label="Status" className="px-4 py-3">
                              <span className={'rounded-full px-2 py-1 text-[10px] font-semibold ' + (isActive(record.isActive) ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500')}>
                                {isActive(record.isActive) ? 'Aktif' : 'Nonaktif'}
                              </span>
                            </td>
                            <td data-label="Aksi" className="px-4 py-3">
                              <div className="flex justify-end gap-1">
                                <button type="button" onClick={() => openEdit('Kelas', record)} title="Edit kelas" aria-label={'Edit ' + record.className} className="icon-button"><Pencil size={15}/></button>
                                <button type="button" onClick={() => deleteEntity('Kelas', record)} title="Hapus kelas" aria-label={'Hapus ' + record.className} className="icon-button text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 size={15}/></button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <Pagination page={page} pageSize={pageSize} total={filteredEntityRows.length} onPageChange={setPage} onPageSizeChange={(size) => {setPageSize(size);setPage(1);}}/>
              </>
            )}
          </section>
        </section>
      )}

      {ENTITY_KEYS.includes(section) && section !== 'Jurusan' && section !== 'Kelas' && (
        <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
          <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"><div><h2 className="text-sm font-semibold text-ink">{ENTITY_CONFIG[section].title}</h2><p className="mt-1 text-xs text-muted">{ENTITY_CONFIG[section].description}</p></div><div className="flex flex-col gap-2 sm:flex-row">
              {section === 'Siswa' ? <><button type="button" onClick={() => openCreate('Siswa')} className="button-secondary inline-flex items-center justify-center gap-2"><Plus size={15} />Tambah Siswa Manual</button><button type="button" onClick={() => setModal({ kind: 'student-tools' })} className="button-primary inline-flex items-center justify-center gap-2"><FileSpreadsheet size={15} />Impor / Unduh Excel</button></> : <button type="button" onClick={() => openCreate(section)} className="button-primary inline-flex items-center justify-center gap-2"><Plus size={16} />Tambah data</button>}
            </div></div>
          <div className="border-b border-line px-4 py-3 sm:px-5"><AdvancedTableToolbar search={search} onSearch={(v)=>{setSearch(v);setPage(1);}} columns={entityFilterColumns} filterKey={filterKey} onFilterKey={(v)=>{setFilterKey(v);setPage(1);}} filterValue={filterValue} onFilterValue={(v)=>{setFilterValue(v);setPage(1);}} sortKey={sortKey} onSortKey={(v)=>{setSortKey(v);setPage(1);}} sortDirection={sortDirection} onSortDirection={(v)=>{setSortDirection(v);setPage(1);}} onReset={()=>{setSearch('');setFilterKey('');setFilterValue('');setSortKey('');setSortDirection('asc');setPage(1);}} /></div>
          <div className="w-full max-w-full overflow-x-auto" role="region" aria-label="Daftar data administrasi" tabIndex={0}>
            <table className="mobile-card-table mobile-card-table-admin-entity w-full min-w-[720px] table-auto text-left">
              <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <tr>
                  {ENTITY_CONFIG[section].columns.map((column) => (
                    <th key={column} className="px-4 py-3">{columnLabel(column)}</th>
                  ))}
                  <th className="whitespace-nowrap px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody key={page} className="divide-y divide-line pagination-content-enter">
                {entityPageRows.map((record) => (
                  <tr key={record[ENTITY_CONFIG[section].key]} className="hover:bg-slate-50/70">
                    {ENTITY_CONFIG[section].columns.map((column) => (
                      <TableCell key={column} dataLabel={columnLabel(column)}>{renderColumn(section, column, record, lookups)}</TableCell>
                    ))}
                    <td data-label="Aksi" className="whitespace-nowrap px-4 py-3 align-middle">
                      <div className="flex justify-end gap-1">
                        {section === 'Kelas' && record.homeroomTeacherId && <button type="button" onClick={() => openHomeroomProfile(record)} title={'Kelola NIP/NUPTK wali kelas ' + (lookups.teachers[record.homeroomTeacherId] || '')} aria-label="Kelola NIP/NUPTK wali kelas" className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-brand-100 px-2 text-[11px] font-semibold text-brand-700 transition hover:bg-brand-50"><UserRound size={14}/>NIP/NUPTK</button>}
                        <button type="button" onClick={() => openEdit(section, record)} title="Edit" className="icon-button"><Pencil size={15} /></button>
                        <button type="button" onClick={() => deleteEntity(section, record)} title="Hapus" className="icon-button text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 size={15} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div key={page} className="pagination-content-enter"><Pagination page={page} pageSize={pageSize} total={filteredEntityRows.length} onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1); }} /></div>
          {records[section].length === 0 && <EmptyState title="Belum ada data" description="Tambahkan data pertama menggunakan tombol tambah data." />}
          {records[section].length > 0 && filteredEntityRows.length === 0 && <EmptyState title="Data tidak ditemukan" description="Coba kata kunci lain." />}
        </section>
      )}

      {section === 'lock' && (
        <section className="max-w-3xl rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-start gap-3"><div className={`rounded-2xl p-3 ${completeness?.locked ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>{completeness?.locked ? <Lock size={20} /> : <Unlock size={20} />}</div><div><h2 className="text-sm font-semibold text-ink">Status input nilai</h2><p className="mt-1 text-xs leading-5 text-muted">Status ini diperiksa oleh server. Saat semester dikunci, Formatif dan Capaian Kompetensi dibatasi; Sumatif, ASTS, dan ASAS tetap mengikuti aturan pengisian yang berlaku.</p></div></div>
          <div className="mt-6 grid gap-3 rounded-2xl bg-canvas p-4 sm:grid-cols-2"><div><p className="text-[10px] font-bold uppercase tracking-wider text-muted">Tahun ajaran</p><p className="mt-1 text-lg font-semibold text-ink">{activeYear}</p></div><div><p className="text-[10px] font-bold uppercase tracking-wider text-muted">Semester</p><p className="mt-1 text-lg font-semibold text-ink">{activeSemester === 'GANJIL' ? 'Ganjil' : 'Genap'}</p></div></div>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm font-semibold text-ink">{completeness?.locked ? 'Semester sedang dikunci' : 'Input nilai masih terbuka'}</p><p className="mt-1 text-xs text-muted">{completeness?.locked ? 'Formatif dan Capaian Kompetensi terkunci. Sumatif, ASTS, dan ASAS tetap dapat diisi; finalisasi baru mengikuti aturan periode.' : 'Guru dapat menyimpan draft dan finalisasi nilai.'}</p></div><button type="button" disabled={busy || !completeness} title={!completeness ? 'Status kelengkapan semester belum tersedia.' : busy ? 'Perubahan status semester sedang diproses.' : completeness?.locked ? 'Buka kunci input nilai untuk semester aktif.' : 'Kunci input nilai untuk semester aktif.'} onClick={toggleSemesterLock} className={completeness?.locked ? 'button-secondary inline-flex items-center justify-center gap-2' : 'button-primary inline-flex items-center justify-center gap-2'}>{completeness?.locked ? <Lock size={16} /> : <Unlock size={16} />}{busy ? 'Memproses…' : completeness?.locked ? 'Buka kunci semester' : 'Kunci semester'}</button></div>
          <div className="mt-5 rounded-xl border border-amber-100 bg-amber-50/70 p-3 text-xs leading-5 text-amber-800"><ShieldCheck size={15} className="mr-1 inline-block" />Penguncian diterapkan oleh server pada endpoint penilaian. Perubahan status tercatat pada log aktivitas.</div>
        </section>
      )}

      </div>


      {modal?.kind === 'student-tools' && <div className="modal-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}><section role="dialog" aria-modal="true" aria-labelledby="student-tools-title" tabIndex={-1} className="modal-panel modal-panel-enter !max-w-md"><div className="modal-header"><div><h2 id="student-tools-title" className="font-bold text-ink">Kelola data siswa dengan Excel</h2><p className="mt-1 text-sm text-muted">Pilih tindakan yang ingin dilakukan.</p></div><button type="button" onClick={() => setModal(null)} aria-label="Tutup" className="icon-button"><X size={17} /></button></div><div className="modal-content"><div className="grid gap-3"><button type="button" onClick={() => { downloadStudentTemplate(); }} className="flex items-start gap-3 rounded-xl border border-line p-4 text-left transition hover:border-brand-300 hover:bg-brand-50/40"><span className="rounded-lg bg-emerald-50 p-2.5 text-emerald-700"><ArrowDownToLine size={19} /></span><span><span className="block text-sm font-semibold text-ink">Unduh Template Excel</span><span className="mt-1 block text-xs leading-5 text-muted">Download format resmi beserta panduan pengisian data siswa.</span></span></button><button type="button" onClick={() => setModal({ kind: 'csv' })} className="flex items-start gap-3 rounded-xl border border-line p-4 text-left transition hover:border-brand-300 hover:bg-brand-50/40"><span className="rounded-lg bg-brand-50 p-2.5 text-brand-700"><Upload size={19} /></span><span><span className="block text-sm font-semibold text-ink">Impor Data dari Excel</span><span className="mt-1 block text-xs leading-5 text-muted">Unggah file Excel yang sudah diisi untuk menambahkan banyak siswa sekaligus.</span></span></button></div></div><div className="modal-footer"><button type="button" onClick={() => setModal(null)} className="button-secondary">Tutup</button></div></section></div>}
      {modal?.kind === 'homeroom-profile' && (
        <div className="modal-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setModal(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="homeroom-profile-title" tabIndex={-1} className="modal-panel modal-panel-enter !max-w-lg">
            <div className="modal-header">
              <div className="min-w-0">
                <h2 id="homeroom-profile-title" className="font-bold text-ink">Identitas Wali Kelas</h2>
                <p className="mt-1 whitespace-normal break-words text-xs leading-4 text-muted">{modal.fullName} · @{modal.username}</p>
              </div>
              <button type="button" onClick={() => setModal(null)} disabled={busy} aria-label="Tutup" className="icon-button"><X size={17}/></button>
            </div>
            <form onSubmit={submitHomeroomProfile}>
              <div className="modal-content space-y-3">
                <p className="text-xs leading-5 text-muted">Identitas ini digunakan pada bagian tanda tangan rapor untuk guru yang ditetapkan sebagai wali kelas.</p>
                {modal.error && <p role="alert" className="rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-xs leading-5 text-red-700">{modal.error}</p>}
                {modal.loading ? (
                  <div role="status" className="flex min-h-24 items-center justify-center gap-2 text-sm text-muted"><span className="h-4 w-4 animate-spin rounded-full border-2 border-brand-100 border-t-brand-600"/>Memuat identitas yang sudah tersimpan…</div>
                ) : (
                  <>
                    <label className="block">
                      <span className="form-label">Jenis identitas</span>
                      <select className="field-control" value={modal.idType || 'NIP'} disabled={busy} onChange={(event) => setModal((current) => ({ ...current, idType: event.target.value }))}>
                        <option value="NIP">NIP</option>
                        <option value="NUPTK">NUPTK</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className="form-label">{modal.idType || 'NIP'}</span>
                      <input className="field-control" value={modal.idNumber || ''} maxLength={30} disabled={busy} placeholder="Masukkan nomor identitas" onChange={(event) => setModal((current) => ({ ...current, idNumber: event.target.value }))}/>
                    </label>
                    <p className="rounded-lg bg-brand-50 px-3 py-2 text-[11px] leading-5 text-brand-800">Data lama tetap digunakan. Simpan akan memperbarui profil guru yang sama dan otomatis berlaku pada semua kelas yang menggunakan akun wali kelas ini.</p>
                  </>
                )}
              </div>
              <div className="modal-footer">
                <button type="button" onClick={() => setModal(null)} disabled={busy} className="button-secondary">Batal</button>
                <button type="submit" disabled={busy || modal.loading} className="button-primary gap-2"><Check size={15}/>{busy ? 'Menyimpan…' : 'Simpan identitas'}</button>
              </div>
            </form>
          </section>
        </div>
      )}
      {modal?.kind === 'entity' && <Modal title={`${modal.mode === 'create' ? 'Tambah' : 'Edit'} ${ENTITY_CONFIG[modal.entity].title.toLowerCase()}`} description="Isi data sesuai ketentuan sekolah." fields={modal.fields} record={modal.record} choices={choices} onClose={() => setModal(null)} onSubmit={submitEntity} busy={busy} />}
      {modal?.kind === 'user' && <Modal title={modal.mode === 'create' ? 'Tambah akun pengguna' : 'Edit akun pengguna'} description="Akun dapat memiliki beberapa role. Jika memilih Kaprog, tetapkan satu atau lebih Program Keahlian yang menjadi cakupan datanya." fields={modal.fields} record={modal.record} choices={choices} onClose={() => setModal(null)} onSubmit={submitUser} busy={busy} />}
      {modal?.kind === 'csv' && <div className="modal-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget && !csvBusy) { setModal(null); setCsvResult(''); } }}><section role="dialog" aria-modal="true" aria-labelledby="csv-modal-title" tabIndex={-1} className="modal-panel modal-panel-enter !max-w-sm"><div className="modal-header"><div><h2 id="csv-modal-title" className="font-bold text-ink">Impor siswa dari Excel</h2><p className="mt-1 text-xs text-muted">Pilih file berisi data siswa.</p></div><button type="button" onClick={() => { setModal(null); setCsvResult(''); }} disabled={csvBusy} aria-label="Tutup" className="icon-button"><X size={17} /></button></div><div className="modal-content !py-3"><label className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-canvas px-3 py-4 text-center transition hover:border-brand-400 hover:bg-brand-50/40"><Upload className="text-brand-600" size={21} /><span className="text-sm font-semibold text-ink">Pilih file Excel / CSV</span><span className="text-xs text-muted">Maksimal 1.000 siswa · Kolom kelas wajib diisi</span><input type="file" accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv" onChange={handleCsv} disabled={csvBusy} className="sr-only" /></label>{csvBusy && <p role="status" className="mt-2 text-center text-sm text-muted">Mengimpor data siswa…</p>}{csvResult && <p role="status" className="mt-2 rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-700">{csvResult}</p>}</div><div className="modal-footer !py-2"><button type="button" onClick={() => { setModal(null); setCsvResult(''); }} disabled={csvBusy} className="button-secondary">Tutup</button></div></section></div>}
            {adminAction && <div className="modal-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget && !adminActionBusy) setAdminAction(null); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="admin-action-title" tabIndex={-1} className="modal-panel modal-panel-enter !max-w-lg">
          <div className="modal-header"><div><h2 id="admin-action-title" className="text-lg font-bold text-ink">{adminAction.action === 'provision-students' ? 'Buat akun siswa' : adminAction.action === 'reset-password' ? 'Reset password pengguna' : adminAction.action === 'remove-login-image' ? 'Hapus gambar login?' : adminAction.payload.nextLocked ? 'Kunci input nilai semester?' : 'Buka kunci input nilai?'}</h2><p className="mt-1 text-xs text-muted">{adminAction.action === 'provision-students' ? adminAction.payload.pending.length + ' siswa aktif akan dibuatkan akun menggunakan NIS.' : adminAction.action === 'reset-password' ? adminAction.payload.fullName + ' · Password lama tidak berlaku setelah reset.' : adminAction.action === 'remove-login-image' ? 'Area kanan halaman login akan kembali menggunakan latar biru.' : activeSemester + ' · ' + activeYear}</p></div><button type="button" disabled={adminActionBusy} onClick={() => setAdminAction(null)} className="icon-button" aria-label="Tutup"><X size={17}/></button></div>
          <div className="modal-content space-y-3">
            {adminAction.action === 'provision-students' && <><p className="text-xs leading-5 text-muted">Semua akun wajib mengganti password saat login pertama.</p><label className="block"><span className="form-label">Password awal (10–128 karakter)</span><input type="password" autoComplete="new-password" minLength={10} maxLength={128} value={adminActionForm.password} onChange={(event) => setAdminActionForm({ password: event.target.value })} className="field-control min-h-10 w-full" placeholder="Masukkan password awal"/></label></>}
            {adminAction.action === 'reset-password' && <p className="rounded-xl border border-amber-100 bg-amber-50 p-3 text-xs leading-5 text-amber-800">Password lama akan langsung tidak berlaku. Password sementara akan ditampilkan setelah proses berhasil; pastikan dapat disalin dan disimpan.</p>}
            {adminAction.action === 'semester-lock' && <><pre className="whitespace-pre-wrap rounded-xl bg-canvas p-3 text-xs leading-5 text-ink">{adminAction.payload.summary}</pre>{adminAction.payload.nextLocked && adminAction.payload.incomplete && <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">PERINGATAN: Data belum lengkap. Jika tetap mengunci, input nilai akan ditutup untuk semua guru.</p>}{adminAction.payload.nextLocked && !adminAction.payload.incomplete && <p className="text-xs text-muted">Semua nilai sudah FINAL. Input nilai akan dikunci untuk semester aktif.</p>}</>}
            {adminAction.action === 'remove-login-image' && <p className="text-xs leading-5 text-muted">Gambar sisi kanan halaman login akan dihapus dari pengaturan sekolah.</p>}
          </div>
          <div className="modal-footer"><button type="button" disabled={adminActionBusy} onClick={() => setAdminAction(null)} className="button-secondary">Batal</button><button type="button" disabled={adminActionBusy || (adminAction.action === 'provision-students' && (adminActionForm.password.length < 10 || adminActionForm.password.length > 128))} onClick={submitAdminAction} className="button-primary">{adminActionBusy ? 'Memproses…' : adminAction.action === 'provision-students' ? 'Buat akun' : adminAction.action === 'reset-password' ? 'Reset password' : adminAction.action === 'remove-login-image' ? 'Hapus gambar' : adminAction.payload.nextLocked ? 'Kunci semester' : 'Buka kunci semester'}</button></div>
        </section>
      </div>}
      {resetSecret && <div className="modal-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setResetSecret(null); }}><section role="dialog" aria-modal="true" aria-labelledby="reset-secret-title" tabIndex={-1} className="modal-panel modal-panel-enter !max-w-md"><div className="modal-header"><div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-700"><KeyRound size={19} /></div><button type="button" onClick={() => setResetSecret(null)} aria-label="Tutup" className="icon-button"><X size={17} /></button></div><div className="modal-content"><h2 id="reset-secret-title" className="text-lg font-bold text-ink">Password sementara dibuat</h2><p className="mt-1 text-sm leading-6 text-muted">Untuk {resetSecret.fullName}. Bagikan dengan aman. Password ini hanya ditampilkan sekarang.</p><div className="mt-4 flex items-center gap-2 rounded-xl border border-line bg-canvas p-3"><code className="min-w-0 flex-1 break-all text-sm font-semibold text-ink">{resetSecret.password}</code><button type="button" onClick={async () => { try { await navigator.clipboard.writeText(resetSecret.password); showNotice('Password disalin.'); } catch { showNotice('Clipboard tidak tersedia di browser ini.', 'error'); } }} className="icon-button shrink-0" title="Salin password"><Copy size={16} /></button></div></div><div className="modal-footer"><button type="button" onClick={() => setResetSecret(null)} className="button-primary w-full">Saya sudah menyimpan password</button></div></section></div>}
    </div>
  );
}

function columnLabel(column) {
  return ({
    code: 'Kode', name: 'Nama', isActive: 'Status', className: 'Nama kelas', jurusanId: 'Jurusan', tingkat: 'Tingkat', academicYear: 'Tahun ajaran', homeroomTeacherId: 'Wali kelas', nis: 'NIS', fullName: 'Nama siswa', gender: 'JK', classId: 'Kelas', enrollmentYear: 'Tahun masuk', subjectName: 'Mata pelajaran', subjectGroup: 'Kelompok', formativeWeight: 'Formatif', summativeWeight: 'Sumatif', teacherId: 'Guru', subjectId: 'Mapel', semester: 'Semester', minScore: 'Nilai min.', maxScore: 'Nilai maks.', description: 'Deskripsi'
  })[column] || column;
}

function readColumnValue(entity, column, record, lookups) {
  if (column === 'jurusanId') return lookups.jurusan[record.jurusanId] || record.jurusanId;
  if (column === 'classId') return lookups.classes[record.classId] || record.classId;
  if (column === 'subjectId') return lookups.subjects[record.subjectId] || record.subjectId;
  if (column === 'teacherId' || column === 'homeroomTeacherId') return lookups.teachers[record[column]] || record[column];
  return record[column];
}

function renderColumn(entity, column, record, lookups) {
  const value = readColumnValue(entity, column, record, lookups);
  if (column === 'isActive') return <span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${isActive(value) ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{displayBoolean(value)}</span>;
  if (column === 'subjectGroup') return prettyGroup(value);
  if (column === 'gender') return value === 'L' ? 'Laki-laki' : value === 'P' ? 'Perempuan' : '—';
  if (column === 'formativeWeight' || column === 'summativeWeight') return `${value ?? 0}%`;
  if (column === 'semester') return value === 'GANJIL' ? 'Ganjil' : 'Genap';
  if (column === 'description') return <span className="block max-w-[260px] whitespace-normal break-words leading-5" title={value}>{value}</span>;
  return value || '—';
}
