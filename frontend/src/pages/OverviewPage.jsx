import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { gsap } from 'gsap';
import {
  Activity, Award, BarChart3, BookOpen, BriefcaseBusiness, CalendarDays, CheckCircle2, ClipboardList,
  FileText, GraduationCap, Handshake, Printer, RefreshCw, TrendingDown, TrendingUp, Users, Wallet, ArrowUpRight
} from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { useSheetCollection } from '../utils/useSheetCollection.js';
import { Link } from 'react-router-dom';
import { DashboardSkeleton, EmptyState, ErrorState } from '../components/FeedbackStates.jsx';

const fmt = (value) => value === null || value === undefined || value === '' || !Number.isFinite(Number(value))
  ? '—'
  : Number(value).toLocaleString('id-ID', { maximumFractionDigits: 2 });
const pct = (value, total) => total > 0 ? Math.round((value / total) * 100) : 0;

function AnimatedNumber({ value, fallback = '—' }) {
  const ref = useRef(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const end = Number(value);
    if (value === null || value === undefined || value === '' || !Number.isFinite(end)) {
      node.textContent = fallback;
      return undefined;
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      node.textContent = fmt(end);
      return undefined;
    }
    const counter = { value: 0 };
    const tween = gsap.to(counter, {
      value: end,
      duration: 1.05,
      ease: 'power3.out',
      onUpdate: () => { node.textContent = fmt(counter.value); }
    });
    return () => tween.kill();
  }, [value, fallback]);
  return <span ref={ref}>{fallback}</span>;
}

function MetricCard({ icon: Icon, label, value, hint, tone = 'blue' }) {
  const tones = {
    blue: 'bg-brand-50 text-brand-700',
    green: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-800',
    red: 'bg-red-50 text-red-700',
    violet: 'bg-violet-50 text-violet-700'
  };
  return (
    <section data-kpi className="min-w-0 rounded-xl border border-line bg-white p-3.5 shadow-card sm:p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted">{label}</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums tracking-tight text-ink sm:text-[26px]">
            <AnimatedNumber value={value} fallback={value === null || value === undefined ? '—' : String(value)} />
          </p>
        </div>
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tones[tone] || tones.blue}`}>
          <Icon size={19} strokeWidth={1.9} />
        </span>
      </div>
      <p className="mt-2 whitespace-normal break-words text-[11px] leading-4 text-muted">{hint}</p>
    </section>
  );
}

function Panel({ title, icon: Icon, subtitle, action, children, className = '' }) {
  return (
    <section className={`min-w-0 rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5 ${className}`}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          {Icon && <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><Icon size={17}/></span>}
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-ink sm:text-base">{title}</h2>
            {subtitle && <p className="mt-1 text-[11px] leading-5 text-muted">{subtitle}</p>}
          </div>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function HorizontalBars({ items = [], valueKey = 'count', maxValue, emptyText = 'Belum ada data untuk ditampilkan.' }) {
  const max = Math.max(1, Number(maxValue || 0), ...items.map((item) => Number(item[valueKey] || 0)));
  if (!items.length || items.every((item) => Number(item[valueKey] || 0) === 0)) {
    return <div className="flex min-h-36 items-center justify-center rounded-xl bg-canvas px-4 text-center text-xs text-muted">{emptyText}</div>;
  }
  return (
    <div className="space-y-3">
      {items.map((item) => {
        const value = Number(item[valueKey] || 0);
        return (
          <div key={item.label} className="grid min-w-0 grid-cols-[minmax(0,92px)_minmax(0,1fr)_34px] items-center gap-2.5 text-xs sm:grid-cols-[minmax(0,110px)_minmax(0,1fr)_40px]">
            <span className="min-w-0 whitespace-normal break-words leading-4 text-muted">{item.label}</span>
            <div className="h-3 overflow-hidden rounded-full bg-slate-100">
              <div data-chart-fill className="h-full origin-left rounded-full bg-gradient-to-r from-brand-600 to-brand-400" style={{ width: `${Math.max(0, Math.min(100, value / max * 100))}%` }}/>
            </div>
            <span className="text-right font-semibold tabular-nums text-ink">{fmt(value)}</span>
          </div>
        );
      })}
    </div>
  );
}

function ProgressRing({ value = 0, label = 'Kelengkapan', detail = '' }) {
  const safe = Math.max(0, Math.min(100, Number(value) || 0));
  const circumference = 2 * Math.PI * 42;
  return (
    <div className="flex min-w-0 flex-col items-center justify-center gap-2 sm:flex-row sm:justify-start sm:gap-5">
      <div className="relative h-32 w-32 shrink-0">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
          <circle cx="50" cy="50" r="42" fill="none" stroke="#eef2f8" strokeWidth="9"/>
          <circle cx="50" cy="50" r="42" fill="none" stroke="currentColor" className="text-brand-600" strokeWidth="9" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - safe / 100)} style={{ transition: 'stroke-dashoffset 900ms cubic-bezier(.16,1,.3,1)' }}/>
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold tabular-nums text-ink">{safe.toLocaleString('id-ID')}%</span>
          <span className="text-[9px] font-semibold uppercase tracking-wider text-muted">Final</span>
        </div>
      </div>
      <div className="min-w-0 flex-1 text-center sm:text-left">
        <p className="text-sm font-bold text-ink">{label}</p>
        <p className="mt-1 max-w-[240px] break-words text-xs leading-5 text-muted">{detail}</p>
      </div>
    </div>
  );
}

function DonutLegend({ values }) {
  const entries = Object.entries(values || {}).filter(([, count]) => Number(count) > 0);
  const total = entries.reduce((sum, [, count]) => sum + Number(count), 0);
  const colors = ['#2a5ce6', '#10a36f', '#e8a317', '#8b5cf6'];
  let running = 0;
  const gradient = entries.map(([label, value], index) => {
    const start = running;
    running += Number(value) / Math.max(1, total) * 100;
    return `${colors[index % colors.length]} ${start}% ${running}%`;
  }).join(', ');
  if (!total) return <div className="flex min-h-36 items-center justify-center rounded-xl bg-canvas px-4 text-center text-xs text-muted">Belum ada predikat kokurikuler.</div>;
  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <div className="relative h-32 w-32 shrink-0 rounded-full" style={{ background: `conic-gradient(${gradient})` }}>
        <div className="absolute inset-[18px] flex flex-col items-center justify-center rounded-full bg-white">
          <span className="text-2xl font-bold tabular-nums text-ink">{total}</span>
          <span className="text-[9px] text-muted">Catatan</span>
        </div>
      </div>
      <div className="grid w-full grid-cols-2 gap-3">
        {entries.map(([label, count], index) => (
          <div key={label} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: colors[index % colors.length] }}/>
            <div className="min-w-0"><p className="whitespace-normal break-words text-[11px] leading-4 text-muted">{label}</p><p className="text-sm font-bold tabular-nums text-ink">{count}</p></div>
          </div>
        ))}
      </div>
    </div>
  );
}

const ROLE_SUMMARY_META = {
  STAF_TU: { label: 'Statistik Tata Usaha' },
  BENDAHARA: { label: 'Statistik Keuangan' },
  KEPALA_SEKOLAH: { label: 'Statistik Eksekutif' },
  WAKA_KURIKULUM: { label: 'Statistik Kurikulum' },
  WAKA_KESISWAAN: { label: 'Statistik Kesiswaan' },
  WAKASEK_HUBIN: { label: 'Statistik Wakasek Hubin' },
  KAPROG: { label: 'Statistik Kepala Program Keahlian' },
  GURU_BK: { label: 'Statistik Bimbingan & Konseling' },
  SISWA: { label: 'Statistik Siswa' }
};

function countWhere(rows, predicate) {
  return rows.filter(predicate).length;
}

function moneyCompact(value) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency', currency: 'IDR', notation: 'compact', maximumFractionDigits: 1
  }).format(Number(value || 0));
}

function buildTeacherStats(subjects, assignments) {
  const entries = subjects.flatMap(({ assignment, students }) => students.map(({ student, grade }) => ({ assignment, student, grade })));
  const finals = entries.filter((item) => item.grade?.status === 'FINAL' && Number.isFinite(Number(item.grade.finalScore)));
  const scores = finals.map((item) => Number(item.grade.finalScore));
  const uniqueStudents = new Set(entries.map((item) => item.student?.studentId).filter(Boolean));
  const finalCount = entries.filter((item) => item.grade?.status === 'FINAL').length;
  const draftCount = entries.filter((item) => item.grade?.status === 'DRAFT').length;
  const missingCount = Math.max(0, entries.length - finalCount - draftCount);
  const distribution = [
    { label: '90–100', min: 90, max: 100, count: 0 },
    { label: '80–89', min: 80, max: 89.999, count: 0 },
    { label: '70–79', min: 70, max: 79.999, count: 0 },
    { label: '60–69', min: 60, max: 69.999, count: 0 },
    { label: '< 60', min: 0, max: 59.999, count: 0 }
  ];
  scores.forEach((score) => {
    const band = distribution.find((item) => score >= item.min && score <= item.max);
    if (band) band.count += 1;
  });
  const bySubject = new Map();
  entries.forEach((item) => {
    const key = String(item.assignment.subject?.subjectId || item.assignment.subject?.subjectName || '');
    if (!bySubject.has(key)) bySubject.set(key, { name: item.assignment.subject?.subjectName || 'Mapel', classes: new Set(), scores: [], total: 0, final: 0, draft: 0 });
    const bucket = bySubject.get(key);
    bucket.classes.add(item.assignment.class?.classId);
    bucket.total += 1;
    if (item.grade?.status === 'FINAL') {
      bucket.final += 1;
      if (Number.isFinite(Number(item.grade.finalScore))) bucket.scores.push(Number(item.grade.finalScore));
    } else if (item.grade?.status === 'DRAFT') bucket.draft += 1;
  });
  return {
    entries,
    assignments: assignments.length,
    uniqueStudents: uniqueStudents.size,
    finalCount,
    draftCount,
    missingCount,
    average: scores.length ? scores.reduce((sum, score) => sum + score, 0) / scores.length : null,
    highest: scores.length ? Math.max(...scores) : null,
    lowest: scores.length ? Math.min(...scores) : null,
    distribution,
    bySubject: [...bySubject.values()].map((item) => ({
      ...item,
      classes: item.classes.size,
      average: item.scores.length ? item.scores.reduce((sum, score) => sum + score, 0) / item.scores.length : null,
      progress: pct(item.final, item.total)
    })).sort((a, b) => a.name.localeCompare(b.name, 'id'))
  };
}

export default function OverviewPage() {
  const { token, user } = useAuth();
  const pageRef = useRef(null);
  const rawRoles = Array.isArray(user?.roles) ? user.roles : [];
  const roles = rawRoles.map((role) => role === 'WAKA_HUMASTRI_KAPROG' ? 'KAPROG' : role);
  const isTeacher = roles.includes('GURU_MAPEL');
  const isHomeroom = roles.includes('WALI_KELAS');
  const hasRole = (role) => roles.includes(role);
  const { items: staffMutations } = useSheetCollection('stafftu.mutations', token, hasRole('STAF_TU'));
  const { items: staffApplicants } = useSheetCollection('stafftu.applicants', token, hasRole('STAF_TU'));
  const { items: financeRows } = useSheetCollection('bendahara.finance', token, hasRole('BENDAHARA'));
  const { items: payrollRows } = useSheetCollection('bendahara.payroll', token, hasRole('BENDAHARA'));
  const { items: principalDocuments } = useSheetCollection('kepalasekolah.documents', token, hasRole('KEPALA_SEKOLAH'));
  const { items: disciplineRows } = useSheetCollection('wakasis.discipline', token, hasRole('WAKA_KESISWAAN'));
  const { items: extracurricularRows } = useSheetCollection('wakasis.extracurricular', token, hasRole('WAKA_KESISWAAN'));
  const { items: kesiswaanApplicants } = useSheetCollection('wakasis.applicants', token, hasRole('WAKA_KESISWAAN'));
  const { items: hubinAgreements } = useSheetCollection('hubin.agreements', token, hasRole('WAKASEK_HUBIN'));
  const { items: hubinPartners } = useSheetCollection('hubin.partners', token, hasRole('WAKASEK_HUBIN'));
  const { items: hubinPrograms } = useSheetCollection('hubin.programs', token, hasRole('WAKASEK_HUBIN'));
  const { items: hubinJobs } = useSheetCollection('hubin.jobs', token, hasRole('WAKASEK_HUBIN'));
  const { items: kaprogAssets } = useSheetCollection('kaprog.workshopAssets', token, hasRole('KAPROG'));
  const { items: kaprogMaintenance } = useSheetCollection('kaprog.maintenance', token, hasRole('KAPROG'));
  const { items: kaprogProcurements } = useSheetCollection('kaprog.procurements', token, hasRole('KAPROG'));
  const { items: kaprogPlacements } = useSheetCollection('hubin.placements', token, hasRole('KAPROG'));
  const { items: kaprogProposals } = useSheetCollection('hubin.proposals', token, hasRole('KAPROG'));
  const { items: bkGuidance } = useSheetCollection('bk.guidance', token, hasRole('GURU_BK'));
  const { items: bkPoints } = useSheetCollection('bk.points', token, hasRole('GURU_BK'));
  const { items: bkWarnings } = useSheetCollection('bk.warnings', token, hasRole('GURU_BK'));
  const { items: studentLearning } = useSheetCollection('siswa.learningMaterials', token, hasRole('SISWA'));
  const { items: studentJournal } = useSheetCollection('siswa.pklJournal', token, hasRole('SISWA'));
  const { items: studentAttendance } = useSheetCollection('presensi.records', token, hasRole('SISWA'));

  const [teacherAssignments, setTeacherAssignments] = useState([]);
  const [teacherSubjects, setTeacherSubjects] = useState([]);
  const [homeroomData, setHomeroomData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errors, setErrors] = useState([]);
  const [staffMaster, setStaffMaster] = useState({ students: [], gtk: [] });
  const [principalSummary, setPrincipalSummary] = useState(null);
  const [kurikulumSummary, setKurikulumSummary] = useState({ schedules: [], reportProgress: [] });
  const [studentSummary, setStudentSummary] = useState(null);

  const load = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true);
    else setLoading(true);
    setErrors([]);
    const tasks = [];
    if (isTeacher) {
      tasks.push((async () => {
        const result = await api.teacherAssignments(token);
        const assignments = result.assignments || [];
        const subjectResults = await Promise.all(assignments.map(async (assignment) => {
          const data = await api.teacherGradeList(assignment.class.classId, assignment.subject.subjectId, token);
          return { assignment, students: data.students || [] };
        }));
        setTeacherAssignments(assignments);
        setTeacherSubjects(subjectResults);
      })());
    } else {
      setTeacherAssignments([]);
      setTeacherSubjects([]);
    }
    if (isHomeroom) {
      tasks.push((async () => {
        const result = await api.homeroomDashboard({}, token);
        setHomeroomData(result);
      })());
    } else {
      setHomeroomData(null);
    }
    const results = await Promise.allSettled(tasks);
    const messages = results.filter((item) => item.status === 'rejected').map((item) => item.reason?.message || 'Sebagian data ringkasan belum dapat dimuat.');
    setErrors(messages);
    // Jangan menghapus ringkasan yang sudah pernah tampil ketika refresh gagal/offline.
    // Data lama tetap terlihat sampai data terbaru berhasil dimuat.
    setLoading(false);
    setRefreshing(false);
  }, [token, isTeacher, isHomeroom]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    let active = true;
    const tasks = [];
    if (hasRole('STAF_TU')) {
      tasks.push(Promise.all([api.staffTuStudents(token), api.staffTuGtk(token)]).then(([students, gtk]) => {
        if (active) setStaffMaster({
          students: students?.records || [],
          gtk: gtk?.records || []
        });
      }));
    } else setStaffMaster({ students: [], gtk: [] });
    if (hasRole('KEPALA_SEKOLAH')) {
      tasks.push(api.kepalaSekolahSummary(token).then((result) => {
        if (active) setPrincipalSummary(result || null);
      }));
    } else setPrincipalSummary(null);
    if (hasRole('WAKA_KURIKULUM')) {
      tasks.push(Promise.all([api.listTeachingSchedules({}, token), api.wakaKurReportProgress(token)]).then(([schedules, progress]) => {
        if (active) setKurikulumSummary({
          schedules: schedules?.schedules || schedules?.records || [],
          reportProgress: progress?.records || []
        });
      }));
    } else setKurikulumSummary({ schedules: [], reportProgress: [] });
    if (hasRole('SISWA')) {
      tasks.push(api.studentPortalData(token).then((result) => {
        if (active) setStudentSummary(result || null);
      }));
    } else setStudentSummary(null);
    Promise.allSettled(tasks).then((results) => {
      if (!active) return;
      const failures = results.filter((item) => item.status === 'rejected')
        .map((item) => item.reason?.message || 'Sebagian statistik ringkasan belum dapat dimuat.');
      if (failures.length) setErrors((current) => [...current, ...failures]);
    });
    return () => { active = false; };
  }, [token, roles.join('|')]);

  const teacherStats = useMemo(
    () => buildTeacherStats(teacherSubjects, teacherAssignments),
    [teacherSubjects, teacherAssignments]
  );
  const homeroom = homeroomData?.summary || null;
  const term = homeroomData?.term || null;
  const distribution = teacherStats.entries.length
    ? teacherStats.distribution
    : (homeroomData?.distribution || []);
  const totalGrades = teacherStats.entries.length
    ? teacherStats.entries.length
    : Number(homeroom?.totalGradeEntries || 0);
  const finalGrades = teacherStats.entries.length
    ? teacherStats.finalCount
    : Number(homeroom?.finalized || 0);
  const draftGrades = teacherStats.entries.length
    ? teacherStats.draftCount
    : Number(homeroom?.drafts || 0);
  const missingGrades = teacherStats.entries.length
    ? teacherStats.missingCount
    : Number(homeroom?.missing || 0);
  const distributionTotal = distribution.reduce((sum, item) => sum + Number(item.count || 0), 0);
  const completionPercent = teacherStats.entries.length
    ? pct(finalGrades, totalGrades)
    : Number(homeroom?.completionPercent || 0);
  const kokurikulerPredicates = homeroomData?.kokurikulerPredicates || {};
  const attendance = homeroomData?.attendance || { sakitDays: 0, izinDays: 0, alphaDays: 0, studentsAlphaThreePlus: 0 };

  useEffect(() => {
    const node = pageRef.current;
    if (!node || loading || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo('[data-dashboard-enter]', { opacity: 0, y: 14 }, {
        opacity: 1, y: 0, duration: .48, stagger: .065, ease: 'power3.out', clearProps: 'opacity,transform'
      });
      gsap.fromTo('[data-chart-fill]', { scaleX: 0 }, {
        scaleX: 1, duration: .9, stagger: .07, delay: .22, ease: 'power3.out', transformOrigin: 'left center'
      });
    }, node);
    return () => ctx.revert();
  }, [loading, teacherStats.entries.length, homeroomData]);

  const finance = {
    tariffs: financeRows.filter((row) => row.recordType === 'tariff' && row.status === 'Aktif'),
    bills: financeRows.filter((row) => row.recordType === 'bill'),
    payments: financeRows.filter((row) => row.recordType === 'payment'),
    receipts: financeRows.filter((row) => row.recordType === 'receipt')
  };
  const pendingBills = finance.bills.filter((row) => Math.max(0, Number(row.amount || 0) - Number(row.paidAmount || 0)) > 0);
  const pendingPayments = finance.payments.filter((row) => row.status === 'Menunggu Verifikasi');
  const verifiedIncome = finance.receipts.reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const disciplineOpen = disciplineRows.filter((row) => row.status !== 'Selesai');
  const kesiswaanPending = kesiswaanApplicants.filter((row) => ['Menunggu Keputusan','Menunggu Dokumen TU','Menunggu Verifikasi'].includes(row.status));
  const activeAgreements = hubinAgreements.filter((row) => row.status === 'Aktif' || row.status === 'Berlaku');
  const activePartners = hubinPartners.filter((row) => row.status === 'Aktif');
  const activePrograms = hubinPrograms.filter((row) => row.status === 'Berjalan' || row.status === 'Aktif');
  const activeJobs = hubinJobs.filter((row) => row.status === 'Aktif' || row.status === 'Terbuka');
  const kaprogOpenMaintenance = kaprogMaintenance.filter((row) => !['Selesai','Ditutup'].includes(row.status));
  const kaprogPendingProcurements = kaprogProcurements.filter((row) => String(row.status || '').toLowerCase().includes('menunggu'));
  const kaprogActivePlacements = kaprogPlacements.filter((row) => ['Berjalan','Aktif','Penempatan'].includes(row.status));
  const bkOpenGuidance = bkGuidance.filter((row) => row.status !== 'Selesai');
  const bkActiveWarnings = bkWarnings.filter((row) => !['Disampaikan','Ditolak','Dibatalkan'].includes(row.status));
  const studentPresentRecords = studentAttendance.filter((row) => ['HADIR','TERLAMBAT'].includes(String(row.status || '').toUpperCase()));
  const studentToday = studentAttendance.filter((row) => String(row.date || '') === new Date().toISOString().slice(0,10));
  const progressRows = kurikulumSummary.reportProgress;
  const startedProgress = progressRows.filter((row) => Number(row.input || 0) > 0).length;
  const avgFinalProgress = progressRows.length ? Math.round(progressRows.reduce((sum,row) => sum + Number(row.final || 0) / Math.max(1,Number(row.subjectCount || 0)),0) / progressRows.length * 100) : null;

  const dynamicStats = {
    STAF_TU: [
      { label: 'Siswa aktif', value: staffMaster.students.filter((row) => row.isActive !== false).length, hint: 'Master siswa Google Sheets', icon: GraduationCap, tone: 'blue' },
      { label: 'GTK terdaftar', value: staffMaster.gtk.length, hint: 'Akun GTK pada Users', icon: Users, tone: 'violet' },
      { label: 'Mutasi menunggu', value: countWhere(staffMutations, (row) => String(row.status || '').toLowerCase().includes('menunggu')), hint: 'Pengajuan di Google Sheets', icon: Activity, tone: 'amber' },
      { label: 'SPMB perlu tindak lanjut', value: countWhere(staffApplicants, (row) => !['Diterima','Terverifikasi','Disetujui'].includes(row.status)), hint: 'Pendaftar tersimpan', icon: ClipboardList, tone: 'red' }
    ],
    BENDAHARA: [
      { label: 'Tarif aktif', value: finance.tariffs.length, hint: 'Konfigurasi tarif tersimpan', icon: Wallet, tone: 'blue' },
      { label: 'Tagihan belum lunas', value: pendingBills.length, hint: 'Tagihan tersimpan', icon: ClipboardList, tone: 'amber' },
      { label: 'Pembayaran menunggu', value: pendingPayments.length, hint: 'Antrean verifikasi', icon: CheckCircle2, tone: 'violet' },
      { label: 'Penerimaan terverifikasi', value: moneyCompact(verifiedIncome), hint: 'Total kuitansi tersimpan', icon: Activity, tone: 'green' }
    ],
    KEPALA_SEKOLAH: [
      { label: 'Siswa aktif', value: principalSummary?.activeStudents ?? '—', hint: 'Master siswa', icon: GraduationCap, tone: 'blue' },
      { label: 'GTK aktif', value: principalSummary?.activeGtk ?? '—', hint: 'Master Users', icon: Users, tone: 'violet' },
      { label: 'Presensi bulan ini', value: principalSummary?.attendanceRecords ?? '—', hint: 'Rekaman valid', icon: CalendarDays, tone: 'green' },
      { label: 'Dokumen menunggu', value: principalSummary?.pendingDocuments ?? '—', hint: 'Persetujuan Kepala Sekolah', icon: ClipboardList, tone: 'amber' }
    ],
    WAKA_KURIKULUM: [
      { label: 'Jadwal KBM', value: kurikulumSummary.schedules.length, hint: 'Jadwal semester aktif', icon: CalendarDays, tone: 'blue' },
      { label: 'Penugasan mengajar', value: teacherAssignments.length || kurikulumSummary.schedules.length, hint: 'Sumber penugasan akademik', icon: Users, tone: 'violet' },
      { label: 'Kelas mulai input rapor', value: progressRows.length ? startedProgress + ' / ' + progressRows.length : '—', hint: 'Progres dari Nilai Google Sheets', icon: BookOpen, tone: 'green' },
      { label: 'Rata-rata finalisasi', value: avgFinalProgress === null ? '—' : avgFinalProgress + '%', hint: 'Persentase final per kelas', icon: CheckCircle2, tone: 'amber' }
    ],
    WAKA_KESISWAAN: [
      { label: 'Catatan kedisiplinan', value: disciplineRows.length, hint: 'Catatan tersimpan', icon: ClipboardList, tone: 'blue' },
      { label: 'Perlu tindak lanjut', value: disciplineOpen.length, hint: 'Kasus belum selesai', icon: Activity, tone: 'amber' },
      { label: 'Ekstrakurikuler aktif', value: countWhere(extracurricularRows, (row) => row.status === 'Aktif'), hint: 'Kegiatan tersimpan', icon: Award, tone: 'green' },
      { label: 'SPMB menunggu', value: kesiswaanPending.length, hint: 'Keputusan atau dokumen', icon: Users, tone: 'violet' }
    ],
    WAKASEK_HUBIN: [
      { label: 'MoU / PKS aktif', value: activeAgreements.length, hint: 'Kerja sama sekolah', icon: Handshake, tone: 'blue' },
      { label: 'Mitra DUDI aktif', value: activePartners.length, hint: 'Direktori mitra', icon: Users, tone: 'violet' },
      { label: 'Program Hubin berjalan', value: activePrograms.length, hint: 'Program dan sinkronisasi', icon: Activity, tone: 'amber' },
      { label: 'Lowongan BKK aktif', value: activeJobs.length, hint: 'Informasi lowongan', icon: BriefcaseBusiness, tone: 'green' }
    ],
    KAPROG: [
      { label: 'Penempatan PKL', value: kaprogActivePlacements.length, hint: 'Penempatan program keahlian', icon: GraduationCap, tone: 'blue' },
      { label: 'Usulan mitra / PKS', value: kaprogProposals.length, hint: 'Usulan jurusan tersimpan', icon: Handshake, tone: 'violet' },
      { label: 'Perawatan terbuka', value: kaprogOpenMaintenance.length, hint: 'Kartu perawatan bengkel/lab', icon: Activity, tone: 'amber' },
      { label: 'Usulan alat / bahan', value: kaprogPendingProcurements.length, hint: 'Antrean Bendahara', icon: BriefcaseBusiness, tone: 'green' }
    ],
    GURU_BK: [
      { label: 'Catatan pembinaan', value: bkGuidance.length, hint: 'Catatan layanan BK', icon: ClipboardList, tone: 'blue' },
      { label: 'Perlu tindak lanjut', value: bkOpenGuidance.length, hint: 'Pembinaan belum selesai', icon: Activity, tone: 'amber' },
      { label: 'Prestasi tercatat', value: countWhere(bkPoints, (row) => row.kind === 'Prestasi'), hint: 'Poin prestasi', icon: Award, tone: 'green' },
      { label: 'Rekomendasi aktif', value: bkActiveWarnings.length, hint: 'Rekomendasi peringatan', icon: FileText, tone: 'violet' }
    ],
    SISWA: [
      { label: 'Kehadiran terekam', value: studentToday.length, hint: 'Rekaman hari ini', icon: CalendarDays, tone: 'blue' },
      { label: 'Rata-rata nilai', value: (() => { const scores = (studentSummary?.grades || []).map((item) => Number(item.score)).filter(Number.isFinite); return scores.length ? fmt(scores.reduce((sum,score)=>sum+score,0)/scores.length) : '—'; })(), hint: 'Semester aktif', icon: BookOpen, tone: 'violet' },
      { label: 'Tugas aktif', value: studentLearning.filter((row) => row.status === 'PUBLISHED').length, hint: 'Materi/tugas tersedia', icon: ClipboardList, tone: 'amber' },
      { label: 'Jurnal PKL', value: studentJournal.length, hint: 'Jurnal tersimpan', icon: Activity, tone: 'green' }
    ]
  };
  const roleSummaryGroups = roles.filter((role) => ROLE_SUMMARY_META[role]).map((role) => ({
    role, label: ROLE_SUMMARY_META[role].label, stats: dynamicStats[role] || [],
    scopeLabel: role === 'KAPROG'
      ? 'Cakupan Program Keahlian: ' + ((user?.jurusanCodes || []).join(', ') || 'Belum ditetapkan oleh Admin')
      : ''
  })).filter((group) => group.stats.length > 0);
  const hasAnyData = teacherSubjects.length > 0 || Boolean(homeroomData) ||
    roleSummaryGroups.some((group) => group.stats.some((item) => item.value !== 0 && item.value !== '—'));
  const periodLabel = term
    ? `${term.academicYear} · ${String(term.semester).toUpperCase() === 'GENAP' ? 'Genap' : 'Ganjil'}`
    : 'Periode aktif';
  const teacherPending = teacherStats.draftCount + teacherStats.missingCount;
  const homeroomPending = Number(homeroom?.drafts || 0) + Number(homeroom?.missing || 0);

  const overviewMetrics = isHomeroom && homeroom ? [
    { label: 'Peserta didik', value: homeroom.studentCount, hint: 'Pada kelas tanggung jawab', icon: GraduationCap, tone: 'blue' },
    { label: 'Kelas wali', value: homeroom.classCount, hint: 'Kelas yang ditangani', icon: Users, tone: 'violet' },
    { label: 'Penugasan mapel', value: homeroom.subjectAssignmentCount, hint: 'Kombinasi kelas dan mapel', icon: BookOpen, tone: 'blue' },
    { label: 'Kelengkapan rapor', value: homeroom.completionPercent, hint: `${fmt(homeroom.finalized)} dari ${fmt(homeroom.totalGradeEntries)} entri FINAL`, icon: CheckCircle2, tone: 'green' }
  ] : isTeacher ? [
    { label: 'Penugasan aktif', value: teacherAssignments.length, hint: 'Kelas dan mata pelajaran', icon: BookOpen, tone: 'blue' },
    { label: 'Siswa terdata', value: teacherStats.uniqueStudents, hint: `${fmt(teacherStats.entries.length)} entri siswa–mapel`, icon: Users, tone: 'violet' },
    { label: 'Rata-rata FINAL', value: teacherStats.average, hint: `${fmt(teacherStats.finalCount)} nilai telah final`, icon: Activity, tone: 'green' },
    { label: 'Belum FINAL', value: teacherPending, hint: 'Draft dan belum diinput', icon: ClipboardList, tone: 'amber' }
  ] : roleSummaryGroups.flatMap((group) => group.stats.map((item) => ({
    ...item,
    key: `${group.role}:${item.label}`,
    hint: `${group.label.replace('Statistik ', '')} · ${item.hint}`
  }))).slice(0, 4);

  const topRoleStatKeys = new Set(overviewMetrics.map((item) => item.key).filter(Boolean));
  const followUps = [
    ...(isTeacher && teacherPending > 0 ? [{
      key: 'teacher',
      label: 'Penilaian belum FINAL',
      detail: `${fmt(teacherStats.draftCount)} draft · ${fmt(teacherStats.missingCount)} belum diinput`,
      count: teacherPending,
      to: '/teacher?tab=nilai'
    }] : []),
    ...(isHomeroom && homeroom && homeroomPending > 0 ? [{
      key: 'homeroom',
      label: 'Kelengkapan rapor kelas',
      detail: `${fmt(homeroom.drafts)} draft · ${fmt(homeroom.missing)} belum diinput`,
      count: homeroomPending,
      to: '/homeroom/completeness'
    }] : [])
  ];

  return (
    <div ref={pageRef} className="space-y-5 sm:space-y-6">
      <header data-dashboard-enter className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">Ringkasan</h1>
          <p className="mt-1 text-xs text-muted">{periodLabel}{roles.length > 1 ? ` · ${roles.length} peran aktif` : ''}</p>
        </div>
        <button type="button" onClick={() => load(true)} disabled={refreshing || loading}
          className="button-secondary min-h-10 gap-2 px-3 text-xs disabled:opacity-50">
          <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''}/> Perbarui
        </button>
      </header>

      {errors.map((message, index) => <div key={index} role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900">{message}</div>)}

      {loading ? (
        <DashboardSkeleton/>
      ) : !hasAnyData && errors.length > 0 ? (
        <ErrorState
          title="Ringkasan belum dapat dimuat"
          message={errors.join(' ')}
          description="Periksa sambungan internet dan penetapan akses akun. Data yang sudah pernah tampil tidak dihapus saat pembaruan gagal."
          onRetry={() => load(false)}
        />
      ) : !hasAnyData ? (
        <EmptyState
          icon={BarChart3}
          title="Belum ada data ringkasan"
          description="Langkah berikutnya: minta Admin memeriksa penugasan Guru Mata Pelajaran atau penetapan Wali Kelas pada kelas aktif."
        />
      ) : (
        <>
          {overviewMetrics.length > 0 && (
            <section data-dashboard-enter className="grid min-w-0 grid-cols-2 gap-3 xl:grid-cols-4">
              {overviewMetrics.map((item) => (
                <MetricCard key={item.key || item.label} icon={item.icon} label={item.label} value={item.value} hint={item.hint} tone={item.tone}/>
              ))}
            </section>
          )}

          {followUps.length > 0 && (
            <section data-dashboard-enter className="rounded-xl border border-line bg-white p-4 shadow-card">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="text-sm font-bold text-ink">Perlu ditindaklanjuti</h2>
                <span className="text-[10px] text-muted">{followUps.length} bagian</span>
              </div>
              <div className="divide-y divide-line">
                {followUps.map((item) => (
                  <Link key={item.key} to={item.to} className="group flex min-h-14 items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-ink group-hover:text-brand-700">{item.label}</p>
                      <p className="mt-1 text-[11px] text-muted">{item.detail}</p>
                    </div>
                    <span className="flex shrink-0 items-center gap-2">
                      <strong className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs tabular-nums text-amber-800">{fmt(item.count)}</strong>
                      <ArrowUpRight size={15} className="text-slate-400 transition group-hover:text-brand-700"/>
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {roleSummaryGroups.length > 0 && (
            <section data-dashboard-enter className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-ink">{roleSummaryGroups.length > 1 ? 'Statistik per peran' : roleSummaryGroups[0].label}</h2>
                  {roleSummaryGroups.length > 1 && <p className="mt-1 text-[11px] text-muted">Seluruh indikator sesuai hak akses akun.</p>}
                </div>
                <span className="text-[11px] text-muted">{roles.length} role aktif</span>
              </div>
              <div className="space-y-4">
                {roleSummaryGroups.map((group) => {
                  const visibleStats = group.stats.filter((item) => !topRoleStatKeys.has(`${group.role}:${item.label}`));
                  if (!visibleStats.length) return null;
                  return (
                    <section key={group.role} className="space-y-2.5">
                      {roleSummaryGroups.length > 1 && <h3 className="text-xs font-bold text-slate-600">{group.label}</h3>}
                      {group.scopeLabel && <p className="text-[11px] text-muted">{group.scopeLabel}</p>}
                      <div data-dashboard-enter className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                        {visibleStats.map((item) => (
                          <MetricCard key={item.label} icon={item.icon} label={item.label} value={item.value} hint={item.hint} tone={item.tone}/>
                        ))}
                      </div>
                    </section>
                  );
                })}
              </div>
              {roleSummaryGroups.some((group) => ['STAF_TU','BENDAHARA','KEPALA_SEKOLAH','WAKA_KURIKULUM','WAKA_KESISWAAN','WAKASEK_HUBIN','KAPROG','GURU_BK'].includes(group.role)) && (
                <p className="text-[10px] text-muted">Sebagian indikator bidang ini masih berupa data contoh pada preview.</p>
              )}
            </section>
          )}

          {isTeacher && (
            <section data-dashboard-enter className="rounded-xl border border-line bg-white px-4 py-3.5 shadow-card">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-ink">Detail penilaian guru</h2>
                <span className="text-[10px] text-muted">{teacherAssignments.length} penugasan aktif · {fmt(teacherStats.uniqueStudents)} siswa</span>
              </div>
              <div className="grid siakad-auto-grid-compact divide-x-0 sm:divide-x divide-line">
                {[
                  ['Rata-rata FINAL', teacherStats.average],
                  ['Tertinggi', teacherStats.highest],
                  ['Terendah', teacherStats.lowest]
                ].map(([label, value]) => (
                  <div key={label} className="min-w-0 px-2 first:pl-0 last:pr-0">
                    <p className="whitespace-normal break-words text-[10px] leading-4 text-muted">{label}</p>
                    <p className="mt-1 text-lg font-bold tabular-nums text-ink">{fmt(value)}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {isHomeroom && homeroom && (
            <p className="px-1 text-[11px] text-muted">Cakupan wali kelas: {fmt(homeroom.studentCount)} siswa · {fmt(homeroom.subjectAssignmentCount)} penugasan mapel.</p>
          )}

          {(isTeacher || (isHomeroom && homeroom)) && (
            <section className="space-y-3">
              <h2 className="px-1 text-sm font-bold text-ink">Analisis penilaian</h2>
              <div data-dashboard-enter className="grid gap-4 xl:grid-cols-2">
              <Panel title="Distribusi nilai final" icon={BarChart3} subtitle="Sebaran nilai berdasarkan entri yang sudah berstatus FINAL.">
              <HorizontalBars items={distribution} emptyText="Belum ada nilai FINAL untuk dibuat grafik."/>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-canvas px-3.5 py-3">
                <span className="text-[11px] text-muted">Total nilai final pada grafik</span>
                <strong className="text-sm tabular-nums text-ink">{fmt(distributionTotal)}</strong>
              </div>
            </Panel>

            {isHomeroom && homeroom ? (
              <Panel title="Kelengkapan rapor" icon={CheckCircle2} subtitle="Perbandingan nilai FINAL, DRAFT, dan yang belum diisi.">
                <div className="grid min-w-0 gap-4">
                  <ProgressRing value={homeroom.completionPercent} label="Sudah final" detail={`${homeroom.finalized} dari ${homeroom.totalGradeEntries} entri penilaian telah difinalisasi.`}/>
                  <div className="grid min-w-0 siakad-auto-grid-compact gap-2">
                    {[
                      ['Final', homeroom.finalized, 'bg-emerald-500', 'text-emerald-700'],
                      ['Draft', homeroom.drafts, 'bg-blue-500', 'text-blue-700'],
                      ['Belum diisi', homeroom.missing, 'bg-amber-500', 'text-amber-800']
                    ].map(([label, value, color, tone]) => (
                      <div key={label} className="flex min-w-0 flex-col items-center gap-1 rounded-xl bg-canvas px-2 py-2.5 text-center">
                        <span className={`h-2.5 w-2.5 rounded-full ${color}`}/>
                        <span className="break-words text-[10px] leading-4 text-muted">{label}</span>
                        <strong className={`max-w-full break-words text-sm tabular-nums ${tone}`}>{fmt(value)}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              </Panel>
            ) : (
              <Panel title="Progres penilaian" icon={TrendingUp} subtitle="Kelengkapan seluruh komponen nilai pada penugasan Anda.">
                <div className="space-y-3">
                  {[
                    ['Final', teacherStats.finalCount, 'bg-emerald-500'],
                    ['Draft', teacherStats.draftCount, 'bg-blue-500'],
                    ['Belum diisi', teacherStats.missingCount, 'bg-amber-500']
                  ].map(([label, value, color]) => (
                    <div key={label}>
                      <div className="mb-1.5 flex justify-between text-xs"><span className="text-muted">{label}</span><strong className="tabular-nums text-ink">{fmt(value)} · {pct(value, teacherStats.entries.length)}%</strong></div>
                      <div className="h-2.5 overflow-hidden rounded-full bg-slate-100"><div data-chart-fill className={`h-full origin-left rounded-full ${color}`} style={{ width: `${pct(value, teacherStats.entries.length)}%` }}/></div>
                    </div>
                  ))}
                </div>
              </Panel>
              )}
              </div>
            </section>
          )}

          {isHomeroom && homeroom && (
            <section className="space-y-3">
              <h2 className="px-1 text-sm font-bold text-ink">Analisis kelas dan pengembangan</h2>
              <>
              <div data-dashboard-enter className="grid gap-4 xl:grid-cols-2">
                <Panel title="Rekap ketidakhadiran" icon={CalendarDays} subtitle="Akumulasi hari sakit, izin, dan tanpa keterangan seluruh kelas wali.">
                  <div className="grid siakad-auto-grid-compact gap-2">
                    {[
                      ['Sakit', attendance.sakitDays, 'bg-blue-50 text-blue-700'],
                      ['Izin', attendance.izinDays, 'bg-amber-50 text-amber-800'],
                      ['Alpa', attendance.alphaDays, 'bg-red-50 text-red-700']
                    ].map(([label, value, tone]) => (
                      <div key={label} className={`rounded-xl p-3 ${tone.split(' ').slice(0,1).join(' ')}`}>
                        <p className="text-[11px] text-muted">{label}</p><p className={`mt-1 text-2xl font-bold tabular-nums ${tone.split(' ').slice(1).join(' ')}`}>{fmt(value)}</p><p className="text-[10px] text-muted">hari</p>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 rounded-xl bg-canvas px-3.5 py-3 text-xs text-muted">
                    <strong className="text-ink">{attendance.studentsWithAlpha}</strong> siswa memiliki catatan alpa. <strong className="text-ink">{attendance.studentsAlphaThreePlus}</strong> siswa mencapai 3 hari atau lebih.
                  </div>
                </Panel>
                <Panel title="Predikat kokurikuler" icon={GraduationCap} subtitle="Komposisi predikat berdasarkan catatan yang sudah disimpan.">
                  <DonutLegend values={kokurikulerPredicates}/>
                  <div className="mt-4 flex flex-wrap justify-between gap-2 rounded-xl bg-canvas px-3.5 py-3 text-[11px]">
                    <span className="text-muted">Siswa dengan data kokurikuler</span>
                    <strong className="tabular-nums text-ink">{homeroom.kokurikulerStudentCount || 0} siswa</strong>
                  </div>
                </Panel>
              </div>

              <div data-dashboard-enter className="grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(280px,.65fr)]">
                <Panel title="Kelengkapan per kelas" icon={Users} subtitle="Progres nilai dan daftar mata pelajaran pada setiap kelas tanggung jawab.">
                  {homeroomData.classes?.length ? (
                    <div className="space-y-4">
                      {homeroomData.classes.map((item) => (
                        <div key={item.classId}>
                          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                            <div><p className="text-xs font-bold text-ink">{item.className}</p><p className="text-[10px] text-muted">{item.jurusan} · {item.studentCount} siswa · {item.subjects?.length ?? item.subjectCount} mapel</p></div>
                            <strong className="text-xs tabular-nums text-brand-700">{fmt(item.completionPercent)}%</strong>
                          </div>
                          <div className="h-2.5 overflow-hidden rounded-full bg-slate-100"><div data-chart-fill className="h-full origin-left rounded-full bg-gradient-to-r from-brand-700 to-cyan-500" style={{ width: `${Math.max(0, Math.min(100, Number(item.completionPercent || 0)))}%` }}/></div>
                          <div className="mt-1 flex justify-between text-[10px] text-muted"><span>{item.finalized}/{item.expected} final</span><span>{item.missing} belum diisi · {item.drafts} draft</span></div>
                          <div className="mt-3">
                            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted">Mata pelajaran</p>
                            {item.subjects?.length ? (
                              <div className="grid gap-1.5 sm:grid-cols-2">
                                {item.subjects.map((subject) => {
                                  const expected = Number(subject.expected || 0);
                                  const entered = Number(subject.entered ?? (Number(subject.finalized || 0) + Number(subject.drafts || 0)));
                                  const finalized = Number(subject.finalized || 0);
                                  const drafts = Number(subject.drafts || 0);
                                  const missing = Number(subject.missing ?? Math.max(0, expected - entered));
                                  const complete = expected > 0 && finalized >= expected;
                                  const hasInput = entered > 0;
                                  return (
                                    <div key={subject.subjectId} className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-line bg-white px-2.5 py-2">
                                      <div className="min-w-0">
                                        <p className="break-words text-[11px] font-semibold leading-4 text-ink">{subject.subjectName}</p>
                                        <p className="mt-0.5 text-[10px] leading-4 text-muted">Final {finalized} · Draft {drafts} · Belum {missing}</p>
                                      </div>
                                      <span className={`shrink-0 rounded-full px-2 py-1 text-[9px] font-semibold ${complete ? 'bg-emerald-50 text-emerald-700' : hasInput ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-600'}`}>
                                        {complete ? 'Lengkap' : hasInput ? 'Ada input' : 'Belum diinput'}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            ) : <p className="text-[11px] text-muted">{Number(item.subjectCount || 0) > 0 ? 'Daftar mata pelajaran belum diterima dari backend. Perbarui deployment Apps Script agar nama mapel tampil.' : 'Belum ada mata pelajaran yang ditugaskan pada kelas ini.'}</p>}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : <p className="py-8 text-center text-xs text-muted">Belum ada kelas yang ditetapkan kepada akun ini.</p>}
                </Panel>
                <Panel title="Aktivitas pengembangan" icon={Award} subtitle="Rekap kegiatan kokurikuler dan ekstrakurikuler.">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between rounded-xl bg-brand-50 px-3.5 py-3"><div><p className="text-xs font-semibold text-brand-900">Kokurikuler</p><p className="mt-0.5 text-[10px] text-brand-700">Siswa terdata</p></div><strong className="text-xl tabular-nums text-brand-800">{fmt(homeroom.kokurikulerStudentCount)}</strong></div>
                    <div className="flex items-center justify-between rounded-xl bg-emerald-50 px-3.5 py-3"><div><p className="text-xs font-semibold text-emerald-900">Ekstrakurikuler</p><p className="mt-0.5 text-[10px] text-emerald-700">Siswa mengikuti kegiatan</p></div><strong className="text-xl tabular-nums text-emerald-800">{fmt(homeroom.extracurricularStudentCount)}</strong></div>
                    <p className="text-[10px] leading-5 text-muted">Jumlah peserta dihitung dari siswa berbeda yang sudah memiliki catatan pada semester aktif.</p>
                  </div>
                </Panel>
              </div>
              </>
            </section>
          )}

          {isTeacher && (
            <Panel title="Ringkasan per mata pelajaran" icon={BookOpen} subtitle="Nilai dan progres finalisasi dari seluruh penugasan Guru.">
              <div className="overflow-x-auto">
                <table className="mobile-card-table mobile-card-table-overview w-full min-w-[650px] text-left text-xs">
                  <thead className="bg-slate-50 text-muted"><tr>{['Mata pelajaran', 'Kelas', 'Rata-rata', 'Tertinggi', 'Terendah', 'Progres'].map((label) => <th key={label} className="px-3 py-3 font-semibold">{label}</th>)}</tr></thead>
                  <tbody>
                    {teacherStats.bySubject.map((subject) => (
                      <tr key={subject.name} className="border-t border-line">
                        <td data-label="Mata pelajaran" className="px-3 py-3 font-semibold text-ink">{subject.name}</td>
                        <td data-label="Kelas" className="px-3 py-3 tabular-nums">{subject.classes}</td>
                        <td data-label="Rata-rata" className="px-3 py-3 tabular-nums">{fmt(subject.average)}</td>
                        <td data-label="Tertinggi" className="px-3 py-3 tabular-nums">{fmt(subject.highest)}</td>
                        <td data-label="Terendah" className="px-3 py-3 tabular-nums">{fmt(subject.lowest)}</td>
                        <td data-label="Progres" className="px-3 py-3"><div className="flex items-center gap-2"><div className="h-2 w-20 overflow-hidden rounded-full bg-slate-100"><div data-chart-fill className="h-full origin-left rounded-full bg-brand-700" style={{ width: `${subject.progress}%` }}/></div><span>{subject.progress}%</span></div></td>
                      </tr>
                    ))}
                    {!teacherStats.bySubject.length && <tr><td data-label="Informasi" colSpan="6" className="px-3 py-8 text-center text-muted">Belum ada penugasan Guru yang aktif.</td></tr>}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}
        </>
      )}
    </div>
  );
}
