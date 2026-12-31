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

function MetricCard({ icon: Icon, label, value, tone = 'blue' }) {
  const iconTone = tone === 'amber' || tone === 'red'
    ? 'text-amber-700'
    : tone === 'green' ? 'text-emerald-700' : 'text-brand-700';

  return (
    <article data-kpi className="min-w-0 rounded-xl border border-line bg-white px-3 py-3">
      <div className="flex min-w-0 items-center gap-2">
        <span className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-canvas ${iconTone}`}>
          <Icon size={15} strokeWidth={1.9} />
        </span>
        <p className="min-w-0 text-xs font-medium leading-4 text-muted">{label}</p>
      </div>
      <p className="mt-2 text-xl font-bold leading-none tracking-tight tabular-nums text-ink sm:text-2xl">
        <AnimatedNumber value={value} fallback={value === null || value === undefined ? '—' : String(value)} />
      </p>
    </article>
  );
}

const ROLE_SUMMARY_METAconst ROLE_SUMMARY_META = {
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
  const entries = subjects.flatMap(({ assignment, students }) =>
    students.map(({ student, grade }) => ({ assignment, student, grade }))
  );
  const finals = entries.filter((item) =>
    item.grade?.status === 'FINAL' && Number.isFinite(Number(item.grade.finalScore))
  );
  const scores = finals.map((item) => Number(item.grade.finalScore));
  const enteredCount = entries.filter((item) => ['FINAL', 'DRAFT'].includes(item.grade?.status)).length;

  return {
    entries,
    assignments: assignments.length,
    uniqueStudents: new Set(entries.map((item) => item.student?.studentId).filter(Boolean)).size,
    finalCount: finals.length,
    draftCount: entries.filter((item) => item.grade?.status === 'DRAFT').length,
    missingCount: Math.max(0, entries.length - enteredCount),
    average: scores.length ? scores.reduce((sum, score) => sum + score, 0) / scores.length : null
  };
}

export default function OverviewPage()export default function OverviewPage() {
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
      { label: 'Siswa aktif', value: staffMaster.students.filter((row) => row.isActive !== false).length, hint: 'Master siswa', icon: GraduationCap, tone: 'blue' },
      { label: 'GTK terdaftar', value: staffMaster.gtk.length, hint: 'Akun GTK pada Users', icon: Users, tone: 'violet' },
      { label: 'Mutasi menunggu', value: countWhere(staffMutations, (row) => String(row.status || '').toLowerCase().includes('menunggu')), hint: 'Pengajuan di sistem', icon: Activity, tone: 'amber' },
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
      { label: 'Kelas mulai input rapor', value: progressRows.length ? startedProgress + ' / ' + progressRows.length : '—', hint: 'Progres dari Nilai sistem', icon: BookOpen, tone: 'green' },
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

  const dashboardMetricGroups = [
    ...(isTeacher ? [{
      role: 'GURU_MAPEL',
      label: 'Guru Mata Pelajaran',
      stats: [
        { label: 'Penugasan aktif', value: teacherAssignments.length, icon: BookOpen, tone: 'blue' },
        { label: 'Siswa terdata', value: teacherStats.uniqueStudents, icon: Users, tone: 'violet' },
        { label: 'Rata-rata FINAL', value: teacherStats.average, icon: Activity, tone: 'green' },
        { label: 'Belum FINAL', value: teacherStats.draftCount + teacherStats.missingCount, icon: ClipboardList, tone: 'amber' }
      ]
    }] : []),
    ...(isHomeroom && homeroom ? [{
      role: 'WALI_KELAS',
      label: 'Wali Kelas',
      stats: [
        { label: 'Peserta didik', value: homeroom.studentCount, icon: GraduationCap, tone: 'blue' },
        { label: 'Kelas wali', value: homeroom.classCount, icon: Users, tone: 'violet' },
        { label: 'Penugasan mapel', value: homeroom.subjectAssignmentCount, icon: BookOpen, tone: 'blue' },
        { label: 'Kelengkapan rapor', value: homeroom.completionPercent, icon: CheckCircle2, tone: 'green' }
      ]
    }] : []),
    ...roleSummaryGroups
  ];

  const followUps =  const followUps = [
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
    <div ref={pageRef} className="dashboard-page space-y-3">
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
          {dashboardMetricGroups.length > 0 && (
            <div className="space-y-3">
              {dashboardMetricGroups.map((group) => (
                <section key={group.role} data-dashboard-enter className="space-y-2">
                  {dashboardMetricGroups.length > 1 && (
                    <div className="flex min-w-0 flex-wrap items-center justify-between gap-1.5">
                      <h2 className="text-xs font-semibold text-ink">{group.label.replace('Statistik ', '')}</h2>
                      {group.scopeLabel && <p className="text-[11px] text-muted">{group.scopeLabel}</p>}
                    </div>
                  )}
                  <div className="grid min-w-0 grid-cols-2 gap-2 2xl:grid-cols-4">
                    {group.stats.map((item) => (
                      <MetricCard key={item.label} icon={item.icon} label={item.label} value={item.value} tone={item.tone}/>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}

          {followUps.length > 0 && (
            <section data-dashboard-enter className="rounded-xl border border-line bg-white px-3 py-3">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="text-xs font-semibold text-ink">Tindak lanjut</h2>
                
              </div>
              <div className="divide-y divide-line">
                {followUps.map((item) => (
                  <Link key={item.key} to={item.to} className="group flex min-h-12 items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-ink group-hover:text-brand-700">{item.label}</p>
                      <p className="mt-0.5 text-[11px] text-muted">{item.detail}</p>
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

        </>
      )}
    </div>
  );
}
