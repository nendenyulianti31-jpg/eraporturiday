import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../AuthContext.jsx';
import { api } from '../api.js';
import { useSheetCollection } from '../utils/useSheetCollection.js';
import {
  Bell, BookOpen, CalendarDays, Camera, CheckCircle2, ChevronRight, Clock3,
  CreditCard, FileText, GraduationCap, LocateFixed, MapPin, ShieldCheck, TrendingUp,
  UserRound, Wallet, ClipboardList, Download, Send
} from 'lucide-react';
import AcademicCalendarMini from '../components/AcademicCalendarMini.jsx';

const navItems = [
  { id: 'ringkasan', label: 'Ringkasan', icon: GraduationCap },
  { id: 'profil', label: 'Profil Saya', icon: UserRound },
  { id: 'jadwal', label: 'Jadwal Pelajaran', icon: CalendarDays },
  { id: 'materi-tugas', label: 'Materi & Tugas', icon: ClipboardList },
  { id: 'kehadiran', label: 'Kehadiran', icon: ShieldCheck },
  { id: 'nilai', label: 'Nilai & Rapor', icon: BookOpen },
  { id: 'pembayaran', label: 'Tagihan & Pembayaran', icon: Wallet },
  { id: 'pengumuman', label: 'Pengumuman', icon: Bell }
];

const weekDays = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];

function SectionTitle({ eyebrow, title, description, action }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-700">{eyebrow}</p>}
        <h2 className="mt-1 text-xl font-bold tracking-tight text-ink">{title}</h2>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}

function SummaryCard({ label, value, note, icon: Icon, tone = 'blue' }) {
  const tones = {
    blue: 'bg-blue-50 text-blue-700',
    green: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    violet: 'bg-violet-50 text-violet-700'
  };
  return (
    <div className="rounded-2xl border border-line bg-white p-4 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted">{label}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-ink">{value}</p>
          <p className="mt-1 text-xs text-muted">{note}</p>
        </div>
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tones[tone] || tones.blue}`}>
          <Icon size={19} />
        </span>
      </div>
    </div>
  );
}

function DataRow({ label, value }) {
  return (
    <div className="flex flex-col gap-1 border-b border-line py-3 last:border-0 sm:flex-row sm:items-center sm:justify-between">
      <span className="text-sm text-muted">{label}</span>
      <span className="text-sm font-semibold text-ink sm:text-right">{value}</span>
    </div>
  );
}

export default function StudentPortalPreviewPage() {
  const { user, token } = useAuth();
  const accountRoles = Array.isArray(user?.roles) ? user.roles : [];
  const isAdminPreview = accountRoles.includes('ADMIN');
  const [portalData, setPortalData] = useState({ profile: null, grades: [], schedules: [], announcements: [], payments: [], term: null });
  const [portalLoading, setPortalLoading] = useState(true);
  const [portalError, setPortalError] = useState('');
  const [previewStudents, setPreviewStudents] = useState([]);
  const [previewStudentId, setPreviewStudentId] = useState('');
  const { items: learningMaterials, error: learningMaterialsError } = useSheetCollection('siswa.learningMaterials', token);
  const { items: learningSubmissions, setItems: setLearningSubmissions, error: learningSubmissionsError } = useSheetCollection('siswa.learningSubmissions', token);
  const { items: pklJournalEntries, setItems: setPklJournalEntries, error: pklJournalErrorFromServer } = useSheetCollection('siswa.pklJournal', token);
  const { items: attendanceRecords, error: attendanceError, refresh: refreshAttendanceRecords } = useSheetCollection('presensi.records', token, !isAdminPreview);
  const { items: pklSites, error: pklSitesError } = useSheetCollection('presensi.pklSites', token);

  useEffect(() => {
    if (!isAdminPreview) return undefined;
    let active = true;
    setPortalLoading(true);
    setPortalError('');
    api.staffTuStudents(token).then((result) => {
      if (!active) return;
      const records = Array.isArray(result?.records) ? result.records : [];
      setPreviewStudents(records);
      const first = records.find((item) => item.isActive !== false && String(item.isActive).toLowerCase() !== 'false') || records[0];
      if (!first) {
        setPortalData({ profile: null, grades: [], schedules: [], announcements: [], payments: [], term: null });
        setPortalError('Data siswa belum tersedia pada Master Siswa.');
        setPortalLoading(false);
        return;
      }
      setPreviewStudentId((current) => records.some((item) => String(item.studentId) === String(current))
        ? current
        : String(first.studentId || ''));
    }).catch((error) => {
      if (active) {
        setPortalError(error.message || 'Daftar siswa untuk pratinjau gagal dimuat.');
        setPortalLoading(false);
      }
    });
    return () => { active = false; };
  }, [isAdminPreview, token]);

  useEffect(() => {
    let active = true;
    setPortalLoading(true);
    setPortalError('');
    const request = isAdminPreview
      ? (previewStudentId ? api.studentPortalPreview(previewStudentId, token) : null)
      : api.studentPortalData(token);
    if (!request) {
      setPortalLoading(false);
      return () => { active = false; };
    }
    request.then((result) => {
      if (active) setPortalData(result || { profile: null, grades: [], schedules: [], announcements: [], payments: [], term: null });
    }).catch((error) => {
      if (active) setPortalError(error.message || 'Data portal siswa gagal dimuat dari sistem.');
    }).finally(() => {
      if (active) setPortalLoading(false);
    });
    return () => { active = false; };
  }, [isAdminPreview, previewStudentId, previewStudents.length, token]);
  const studentProfile = portalData.profile || {};
  const studentName = studentProfile.fullName || user?.fullName || user?.name || user?.username || 'Peserta Didik';
  const studentClass = studentProfile.className || user?.className || user?.class || user?.kelas || 'Kelas belum ditetapkan';
  const studentNis = studentProfile.nis || user?.nis || user?.NIS || 'Belum diisi';
  const studentNisn = studentProfile.nisn || user?.nisn || user?.NISN || 'Belum diisi';
  const studentBirthInfo = [studentProfile.birthPlace || user?.birthPlace || user?.birthplace, studentProfile.birthDate || user?.birthDate || user?.tanggalLahir].filter(Boolean).join(', ') || 'Belum diisi';
  const studentGender = ['P', 'PEREMPUAN', 'F', 'FEMALE'].includes(String(studentProfile.gender || user?.gender || '').toUpperCase()) ? 'Perempuan'
    : ['L', 'LAKI-LAKI', 'M', 'MALE'].includes(String(studentProfile.gender || user?.gender || '').toUpperCase()) ? 'Laki-laki' : 'Belum diisi';
  const studentProgram = studentProfile.majorName || user?.jurusanName || user?.programKeahlian || user?.majorName || 'Belum ditetapkan';
  const homeroomTeacher = studentProfile.homeroomTeacherName || user?.homeroomTeacherName || user?.waliKelasName || 'Belum ditetapkan';
  const activeStatus = studentProfile.isActive === false || user?.isActive === false ? 'Tidak aktif' : 'Aktif';
  const classLevel = String(studentClass).toUpperCase().match(/(^|[^A-Z])(XII|XI|X)([^A-Z]|$)/)?.[2] || '';
  const visibleNavItems = classLevel === 'XII'
    ? [...navItems, { id: 'jurnal-pkl', label: 'Presensi & Jurnal PKL', icon: ClipboardList }]
    : navItems;
  const phaseLabel = studentProfile.fase || user?.fase || (classLevel === 'X' ? 'E' : classLevel ? 'F' : 'Belum ditetapkan');
  const [activeSection, setActiveSection] = useState('ringkasan');
  const [selectedDay, setSelectedDay] = useState(['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'][new Date().getDay()]);
  const [selectedAnnouncement, setSelectedAnnouncement] = useState(null);
  const [showPaymentDetails, setShowPaymentDetails] = useState(false);
  const [pklJournalForm, setPklJournalForm] = useState({ date: new Date().toLocaleDateString('en-CA'), activity: '', competency: '', hours: '8', reflection: '' });
  const [pklJournalNotice, setPklJournalNotice] = useState('');
  const [pklJournalError, setPklJournalError] = useState('');
  const [pklJournalBusy, setPklJournalBusy] = useState(false);
  const pklJournalLock = useRef(false);
  const pklAttendanceLock = useRef(false);
  const [pklSelfie, setPklSelfie] = useState('');
  const [pklSiteId, setPklSiteId] = useState('');
  const [pklAttendanceBusy, setPklAttendanceBusy] = useState(false);
  const [pklAttendanceNotice, setPklAttendanceNotice] = useState('');
  const [pklAttendanceError, setPklAttendanceError] = useState('');
  const [learningAnswers, setLearningAnswers] = useState({});
  const [learningSubmittingIds, setLearningSubmittingIds] = useState([]);
  const learningSubmitLocks = useRef(new Set());
  const [learningMessage, setLearningMessage] = useState('');
  const [learningError, setLearningError] = useState('');
  const currentNav = visibleNavItems.find((item) => item.id === activeSection) || visibleNavItems[0];
  const schedules = portalData.schedules || [];
  const grades = portalData.grades || [];
  const announcements = portalData.announcements || [];
  const payments = portalData.payments || [];
  const schedule = useMemo(() => schedules.filter((item) => item.day === selectedDay)
    .sort((a, b) => String(a.start || '').localeCompare(String(b.start || ''))), [schedules, selectedDay]);
  const displaySchedule = useMemo(() => schedule.map((item) => [item.time || ((item.start || '') + '–' + (item.end || '')), item.subject, item.room, item.teacher]), [schedule]);
  const average = useMemo(() => {
    const scores = grades.map((item) => Number(item.score)).filter(Number.isFinite);
    return scores.length ? (scores.reduce((sum, value) => sum + value, 0) / scores.length).toFixed(1) : '—';
  }, [grades]);
  const studentLearningItems = learningMaterials.filter((item) => {
    if (String(item.status || '').toUpperCase() !== 'PUBLISHED') return false;
    if (!isAdminPreview) return true;
    return item.classId
      ? String(item.classId) === String(studentProfile.classId || '')
      : String(item.className || '').trim().toLowerCase() === String(studentClass || '').trim().toLowerCase();
  });
  const studentIdentity = String(isAdminPreview ? (studentProfile.nis || '') : (user?.username || '')).trim().toLowerCase();
  const selectedStudentId = String(studentProfile.studentId || '').trim();
  const activePklSites = useMemo(() => pklSites.filter((site) => String(site.status || 'Aktif').toLowerCase() === 'aktif'), [pklSites]);
  useEffect(() => {
    if (!activePklSites.some((site) => String(site.id) === String(pklSiteId))) {
      setPklSiteId(String(activePklSites[0]?.id || ''));
    }
  }, [activePklSites, pklSiteId]);
  const studentPklJournal = useMemo(() => pklJournalEntries
    .filter((item) => {
      const recordStudentId = String(item.studentId || '').trim();
      return recordStudentId
        ? Boolean(selectedStudentId) && recordStudentId === selectedStudentId
        : Boolean(studentIdentity) && String(item.username || '').trim().toLowerCase() === studentIdentity;
    })
    .sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.createdAt).localeCompare(String(a.createdAt))), [pklJournalEntries, studentIdentity, selectedStudentId]);
  const studentSubmissions = useMemo(() => learningSubmissions.filter((item) => {
    const recordStudentId = String(item.studentId || '').trim();
    return recordStudentId
      ? Boolean(selectedStudentId) && recordStudentId === selectedStudentId
      : Boolean(studentIdentity) && String(item.username || '').trim().toLowerCase() === studentIdentity;
  }), [learningSubmissions, studentIdentity, selectedStudentId]);
  const currentAttendance = attendanceRecords.filter((item) => {
    if (!item.status || !item.date) return false;
    if (!isAdminPreview) return true;
    return String(item.personId || '') === String(studentProfile.studentId || '') ||
      (studentIdentity && String(item.nis || '').trim().toLowerCase() === studentIdentity) ||
      (studentIdentity && String(item.username || '').trim().toLowerCase() === studentIdentity);
  });
  const presentAttendance = currentAttendance.filter((item) => ['HADIR', 'TERLAMBAT'].includes(String(item.status).toUpperCase())).length;
  const attendanceRate = currentAttendance.length ? Math.round(presentAttendance / currentAttendance.length * 1000) / 10 : null;
  const activeBills = payments.filter((item) => Number(item.remainingAmount || 0) > 0);
  const outstandingAmount = activeBills.reduce((sum, item) => sum + Number(item.remainingAmount || 0), 0);


  async function submitLearningAnswer(event, item) {
    event.preventDefault();
    const itemId = String(item.id || '');
    if (isAdminPreview || !itemId || learningSubmitLocks.current.has(itemId)) return;
    const answer = String(learningAnswers[item.id] || '').trim();
    if (answer.length < 3) {
      setLearningError('Jawaban minimal 3 karakter.');
      setLearningMessage('');
      return;
    }
    learningSubmitLocks.current.add(itemId);
    setLearningSubmittingIds((current) => [...current, itemId]);
    try {
      const existing = learningSubmissions.find((row) => row.itemId === item.id && String(row.username || '').toLowerCase() === studentIdentity);
      const result = await setLearningSubmissions((rows) => {
        const submission = {
          id: existing?.id || undefined,
          itemId: item.id,
          username: user?.username || '',
          studentName,
          className: studentClass,
          answer,
          teacherUsername: item.teacherUsername,
          submittedAt: new Date().toISOString()
        };
        return existing
          ? rows.map((row) => row.id === existing.id ? { ...row, ...submission } : row)
          : [submission, ...rows];
      });
      if (!result?.ok) {
        setLearningError(result?.error || 'Jawaban tugas belum berhasil disimpan.');
        setLearningMessage('');
        return;
      }
      setLearningError('');
      setLearningMessage('Jawaban tugas dikirim ke sistem.');
    } catch (failure) {
      setLearningError(failure.message || 'Jawaban tugas belum berhasil disimpan.');
      setLearningMessage('');
    } finally {
      learningSubmitLocks.current.delete(itemId);
      setLearningSubmittingIds((current) => current.filter((id) => id !== itemId));
    }
  }


  const renderLearning = () => (
    <div className="space-y-4">
      <SectionTitle eyebrow="Pembelajaran" title="Materi & Tugas" description="Materi dan tugas dari guru sesuai kelas Anda." />
      {learningError && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">{learningError}</div>}
      {learningMessage && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">{learningMessage}</div>}
      {!studentLearningItems.length ? (
        <section className="rounded-2xl border border-line bg-white p-6 text-center shadow-card">
          <ClipboardList size={28} className="mx-auto text-slate-300" />
          <p className="mt-3 text-sm font-semibold text-ink">Belum ada materi atau tugas</p>
          <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-muted">
            {studentClass === 'Kelas belum ditetapkan'
              ? 'Kelas pada akun siswa belum terhubung. Periksa penempatan kelas melalui Tata Usaha.'
              : 'Materi dan tugas untuk ' + studentClass + ' akan muncul setelah guru membagikannya.'}
          </p>
        </section>
      ) : (
        <div className="space-y-3">
          {studentLearningItems.map((item) => {
            const submission = studentSubmissions.find((entry) => entry.itemId === item.id);
            const overdue = item.type === 'TUGAS' && item.dueDate && item.dueDate < new Date().toISOString().slice(0, 10);
            return (
              <section key={item.id} className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={'badge rz-badge-soft rounded-full px-2.5 py-1 text-[10px] font-bold ' + (item.type === 'TUGAS' ? 'bg-amber-50 text-amber-800' : 'bg-blue-50 text-blue-800')}>{item.type === 'TUGAS' ? 'TUGAS' : 'MATERI'}</span>
                  <span className="text-[11px] text-muted">{item.subjectName} · {item.teacherName}</span>
                  {submission && <span className="badge rz-badge-soft rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">Sudah dikumpulkan</span>}
                  {overdue && !submission && <span className="badge rz-badge-soft rounded-full bg-red-50 px-2.5 py-1 text-[10px] font-semibold text-red-700">Melewati tenggat</span>}
                </div>
                <h3 className="mt-2 text-sm font-bold text-ink">{item.title}</h3>
                {item.description && <p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-slate-600">{item.description}</p>}
                {item.type === 'TUGAS' && <p className="mt-2 text-xs font-semibold text-amber-800">Tenggat: {item.dueDate ? new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'long', year: 'numeric' }).format(new Date(item.dueDate + 'T00:00:00')) : 'Tidak ditentukan'}</p>}
                {item.attachment?.url && <a href={item.attachment.url} target="_blank" rel="noreferrer" download={item.attachment.name} className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-brand-700 hover:text-brand-900"><Download size={14}/>{item.attachment.name}</a>}
                {isAdminPreview && item.type === 'TUGAS' && submission?.answer && <div className="mt-4 rounded-xl bg-canvas p-3 text-xs leading-5 text-slate-600"><strong className="block text-ink">Jawaban siswa</strong><p className="mt-1 whitespace-pre-wrap">{submission.answer}</p></div>}
                {!isAdminPreview && item.type === 'TUGAS' && (
                  <form onSubmit={(event) => submitLearningAnswer(event, item)} className="mt-4 border-t border-line pt-3">
                    <label className="block">
                      <span className="mb-1.5 block text-xs font-semibold text-slate-600">Jawaban / hasil pengerjaan</span>
                      <textarea className="form-input form-control min-h-24 w-full resize-y text-sm" rows={3} value={learningAnswers[item.id] ?? submission?.answer ?? ''} onChange={(event) => setLearningAnswers((current) => ({ ...current, [item.id]: event.target.value }))} placeholder="Tulis jawaban atau keterangan pengumpulan tugas…" />
                    </label>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[10px] text-muted">{submission ? 'Terakhir dikirim: ' + new Date(submission.submittedAt).toLocaleString('id-ID') : 'Belum mengirim jawaban'}</p>
                      <button type="submit" disabled={learningSubmittingIds.includes(String(item.id))} className="button-primary min-h-9 gap-2 px-3 text-xs disabled:cursor-not-allowed disabled:opacity-50"><Send size={14}/>{learningSubmittingIds.includes(String(item.id)) ? 'Mengirim…' : submission ? 'Perbarui Jawaban' : 'Kirim Jawaban'}</button>
                    </div>
                  </form>
                )}
              </section>
            );
          })}
        </div>
      )}
      <p className="text-[10px] leading-5 text-muted">Materi dan jawaban berhasil disimpan. Lampiran dibuka dari penyimpanan sekolah.</p>
    </div>
  );

  async function submitPklJournal(event) {
    event.preventDefault();
    if (pklJournalLock.current || isAdminPreview) return;
    const activity = pklJournalForm.activity.trim();
    const competency = pklJournalForm.competency.trim();
    if (!pklJournalForm.date || activity.length < 5 || competency.length < 3 || Number(pklJournalForm.hours) <= 0) {
      setPklJournalError('Lengkapi tanggal, kegiatan, kompetensi yang dipelajari, dan durasi kegiatan.');
      setPklJournalNotice('');
      return;
    }
    const entry = {
      id: 'JPKL-' + String(Date.now()),
      username: user?.username || '',
      studentIdentity,
      studentName,
      nis: studentNis,
      className: studentClass,
      date: pklJournalForm.date,
      activity,
      competency,
      hours: Number(pklJournalForm.hours),
      reflection: pklJournalForm.reflection.trim(),
      createdAt: new Date().toISOString()
    };
    pklJournalLock.current = true;
    setPklJournalBusy(true);
    try {
      const result = await setPklJournalEntries((rows) => [entry, ...rows]);
      if (!result?.ok) {
        setPklJournalError(result?.error || 'Jurnal PKL belum berhasil disimpan.');
        setPklJournalNotice('');
        return;
      }
      setPklJournalForm((current) => ({ ...current, activity: '', competency: '', reflection: '' }));
      setPklJournalError('');
      setPklJournalNotice('Jurnal kegiatan PKL berhasil disimpan.');
    } catch (failure) {
      setPklJournalError(failure.message || 'Jurnal PKL belum berhasil disimpan.');
      setPklJournalNotice('');
    } finally {
      pklJournalLock.current = false;
      setPklJournalBusy(false);
    }
  }


  async function submitPklAttendance(event) {
    event.preventDefault();
    if (pklAttendanceLock.current) return;
    setPklAttendanceError('');
    setPklAttendanceNotice('');
    if (isAdminPreview) {
      setPklAttendanceError('Mode pratinjau Admin hanya untuk melihat tampilan. Uji presensi melalui akun siswa kelas XII.');
      return;
    }
    if (classLevel !== 'XII') {
      setPklAttendanceError('Presensi PKL hanya tersedia untuk siswa kelas XII.');
      return;
    }
    if (!selectedStudentId || !pklSiteId || !pklSelfie) {
      setPklAttendanceError('Pilih lokasi mitra dan lampirkan selfie terlebih dahulu.');
      return;
    }
    pklAttendanceLock.current = true;
    setPklAttendanceBusy(true);
    try {
      if (!navigator.geolocation) throw new Error('Perangkat tidak menyediakan layanan GPS.');
      const position = await new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(
        (value) => resolve(value),
        (failure) => reject(new Error(failure.code === 1 ? 'Izin lokasi ditolak. Aktifkan GPS untuk presensi PKL.' : 'Lokasi GPS belum dapat dibaca. Aktifkan GPS lalu coba lagi.')),
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
      ));
      const location = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy
      };
      const uploaded = await api.presensiSelfieUpload(pklSelfie, selectedStudentId, token);
      await api.presensiPklSubmit({
        personId: selectedStudentId,
        siteId: pklSiteId,
        ...location,
        selfieFileId: uploaded.fileId,
        action: 'HARIAN',
        workHours: Number(pklJournalForm.hours || 8),
        note: pklJournalForm.activity.trim()
      }, token);
      await refreshAttendanceRecords();
      setPklAttendanceNotice('Presensi PKL hari ini berhasil divalidasi dan disimpan.');
      setPklSelfie('');
    } catch (failure) {
      setPklAttendanceError(failure.message || 'Presensi PKL belum berhasil dicatat.');
    } finally {
      pklAttendanceLock.current = false;
      setPklAttendanceBusy(false);
    }
  }

  function handlePklSelfie(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setPklAttendanceError('Gunakan foto JPG, PNG, atau WebP.');
      return;
    }
    if (file.size > 1200 * 1024) {
      setPklAttendanceError('Ukuran selfie maksimal 1,2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setPklSelfie(String(reader.result || ''));
      setPklAttendanceError('');
    };
    reader.onerror = () => setPklAttendanceError('Foto selfie tidak dapat dibaca.');
    reader.readAsDataURL(file);
  }

  const renderPklJournal = () => (
    <div className="space-y-4">
      <section className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
        <SectionTitle title="Presensi PKL" description="Satu kali setiap hari kerja dari lokasi mitra. Validasi menggunakan GPS, geofence, dan selfie." />
        {(pklAttendanceError || pklSitesError) && <p role="alert" className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-800">{pklAttendanceError || pklSitesError}</p>}
        {pklAttendanceNotice && <p role="status" className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">{pklAttendanceNotice}</p>}
        {isAdminPreview && <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">Mode pratinjau. Presensi hanya dapat dikirim oleh akun siswa kelas XII yang bersangkutan.</p>}
        <form onSubmit={submitPklAttendance} className="grid gap-3 sm:grid-cols-2">
          <label className="block sm:col-span-2"><span className="form-label">Lokasi mitra PKL</span><select required value={pklSiteId} onChange={(event) => setPklSiteId(event.target.value)} className="field-control form-select" disabled={!activePklSites.length || isAdminPreview}><option value="">Pilih lokasi mitra</option>{activePklSites.map((site) => <option key={site.id} value={site.id}>{site.name}</option>)}</select>{!activePklSites.length && <span className="mt-1 block text-[10px] text-muted">Lokasi mitra aktif belum tersedia. Hubungi pembimbing PKL/Hubin.</span>}</label>
          <div className="sm:col-span-2">
            <label className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-canvas p-3 text-center hover:border-brand-300">
              {pklSelfie ? <img src={pklSelfie} alt="Pratinjau selfie PKL" className="max-h-36 rounded-lg object-cover"/> : <Camera size={22} className="text-brand-700"/>}
              <span className="text-xs font-semibold text-ink">{pklSelfie ? 'Ganti selfie' : 'Ambil selfie di lokasi mitra'}</span>
              <span className="text-[10px] text-muted">JPG / PNG / WebP · maksimal 1,2 MB</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" capture="user" onChange={handlePklSelfie} className="sr-only" disabled={isAdminPreview}/>
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-2">
            <p className="flex items-center gap-1.5 text-[10px] leading-5 text-muted"><LocateFixed size={13}/> GPS harus berada dalam radius lokasi mitra.</p>
            <button type="submit" disabled={pklAttendanceBusy || !pklSiteId || !pklSelfie || isAdminPreview} className="button-primary inline-flex min-h-10 items-center gap-2 disabled:opacity-50">{pklAttendanceBusy ? 'Memverifikasi…' : 'Kirim Presensi PKL'}</button>
          </div>
        </form>
      </section>
      <section className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
        <SectionTitle title="Jurnal Harian PKL" description="Catat kegiatan, kompetensi yang dipelajari, dan durasi kegiatan di tempat PKL." />
        {(pklJournalError || pklJournalErrorFromServer) && <p role="alert" className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-800">{pklJournalError || pklJournalErrorFromServer}</p>}
        {pklJournalNotice && <p role="status" className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">{pklJournalNotice}</p>}
        {!isAdminPreview && <form onSubmit={submitPklJournal} className="grid gap-3 sm:grid-cols-2">
          <label className="block"><span className="form-label">Tanggal kegiatan</span><input required type="date" value={pklJournalForm.date} onChange={(event) => setPklJournalForm((current) => ({ ...current, date: event.target.value }))} className="field-control"/></label>
          <label className="block"><span className="form-label">Durasi (jam)</span><input required type="number" min="1" max="24" value={pklJournalForm.hours} onChange={(event) => setPklJournalForm((current) => ({ ...current, hours: event.target.value }))} className="field-control"/></label>
          <label className="block sm:col-span-2"><span className="form-label">Kegiatan yang dilakukan</span><textarea required rows={3} value={pklJournalForm.activity} onChange={(event) => setPklJournalForm((current) => ({ ...current, activity: event.target.value }))} className="field-control" placeholder="Uraikan pekerjaan atau kegiatan hari ini."/></label>
          <label className="block sm:col-span-2"><span className="form-label">Kompetensi yang dipelajari</span><textarea required rows={2} value={pklJournalForm.competency} onChange={(event) => setPklJournalForm((current) => ({ ...current, competency: event.target.value }))} className="field-control" placeholder="Tuliskan keterampilan atau pengetahuan yang diperoleh."/></label>
          <label className="block sm:col-span-2"><span className="form-label">Refleksi / kendala (opsional)</span><textarea rows={2} value={pklJournalForm.reflection} onChange={(event) => setPklJournalForm((current) => ({ ...current, reflection: event.target.value }))} className="field-control" placeholder="Catatan singkat untuk pembimbing."/></label>
          <div className="flex justify-end sm:col-span-2"><button type="submit" disabled={pklJournalBusy} className="button-primary min-h-10 gap-2 disabled:opacity-50"><Send size={15}/>{pklJournalBusy ? 'Menyimpan…' : 'Simpan Jurnal'}</button></div>
        </form>}
      </section>
      <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
        <div className="border-b border-line p-4"><h3 className="text-sm font-bold text-ink">Riwayat Jurnal Saya</h3></div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-muted"><tr>{['Tanggal','Kegiatan','Kompetensi','Durasi','Refleksi'].map((label) => <th key={label} className="px-4 py-3">{label}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">
              {studentPklJournal.map((item) => <tr key={item.id} className="align-top hover:bg-slate-50/70"><td className="whitespace-nowrap px-4 py-3">{item.date}</td><td className="max-w-[260px] whitespace-normal px-4 py-3">{item.activity}</td><td className="max-w-[240px] whitespace-normal px-4 py-3">{item.competency}</td><td className="px-4 py-3 tabular-nums">{item.hours} jam</td><td className="max-w-[220px] whitespace-normal px-4 py-3">{item.reflection || '—'}</td></tr>)}
              {!studentPklJournal.length && <tr><td colSpan={5} className="px-4 py-10 text-center text-xs text-muted">Belum ada jurnal PKL yang dicatat.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );

  const todayDay = ['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'][new Date().getDay()];
  const todaySchedule = schedules.filter((item) => item.day === todayDay).sort((a,b) => String(a.start || '').localeCompare(String(b.start || '')));

  const renderOverview = () => (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-3xl bg-[#14325C] p-5 text-white shadow-soft sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold text-blue-100">
              <GraduationCap size={14} /> Portal Siswa · Tahun Pelajaran {portalData.term?.academicYear || '—'}
            </div>
            <h2 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">Selamat belajar, {studentName}!</h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-blue-100">Pantau jadwal, kehadiran, hasil belajar, dan informasi sekolah dari satu tempat.</p>
            <div className="mt-4 flex flex-wrap gap-2 text-xs">
              <span className="rounded-full bg-white/10 px-3 py-1.5">{studentClass}</span>
              <span className="rounded-full bg-white/10 px-3 py-1.5">NIS {studentNis}</span>
              <span className={'badge rz-badge-soft rounded-full px-3 py-1.5 ' + (activeStatus === 'Aktif' ? 'bg-emerald-400/20 text-emerald-100' : 'bg-rose-400/20 text-rose-100')}>Status {activeStatus}</span>
            </div>
          </div>
          <div className="flex h-20 w-20 shrink-0 items-center justify-center self-start rounded-3xl border border-white/15 bg-white/10 sm:h-24 sm:w-24">
            <UserRound size={42} strokeWidth={1.5} className="text-blue-100" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard label="Kehadiran Semester Ini" value={attendanceRate === null ? '—' : attendanceRate.toLocaleString('id-ID') + '%'} note={currentAttendance.length + ' rekaman presensi'} icon={ShieldCheck} tone="green" />
        <SummaryCard label="Rata-rata Nilai" value={average} note={grades.length + ' mata pelajaran tersimpan'} icon={TrendingUp} tone="blue" />
        <SummaryCard label="Jadwal Hari Ini" value={todaySchedule.length + ' Mapel'} note={todaySchedule.length ? todaySchedule[0].time + ' hingga ' + todaySchedule[todaySchedule.length - 1].time : 'Belum ada jadwal'} icon={CalendarDays} tone="violet" />
        <SummaryCard label="Tagihan Aktif" value={new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(outstandingAmount)} note={activeBills.length + ' tagihan belum lunas'} icon={CreditCard} tone="amber" />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(300px,.7fr)]">
        <section className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold text-ink">Jadwal Pelajaran</h3>
              <p className="mt-1 text-xs text-muted">Ringkasan jadwal hari ini · {todayDay}</p>
            </div>
            <button type="button" onClick={() => setActiveSection('jadwal')} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-800">Lihat jadwal <ChevronRight size={14} /></button>
          </div>
          <div className="space-y-3">
            {todaySchedule.slice(0, 3).map((item) => (
              <div key={item.scheduleId || item.assignmentId + item.start} className="flex gap-3 rounded-xl bg-canvas p-3">
                <div className="w-24 shrink-0 text-xs font-semibold text-brand-700">{item.time}</div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">{item.subject}</p>
                  <p className="mt-1 text-xs text-muted">{item.room} · {item.teacher}</p>
                </div>
              </div>
            ))}
            {!todaySchedule.length && <p className="rounded-xl bg-canvas p-4 text-center text-xs text-muted">Belum ada jadwal pada hari ini.</p>}
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold text-ink">Agenda Terbaru</h3>
              <p className="mt-1 text-xs text-muted">Informasi dari sekolah</p>
            </div>
            <button type="button" onClick={() => setActiveSection('pengumuman')} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-800">Semua <ChevronRight size={14} /></button>
          </div>
          <div className="space-y-3">
            {announcements.slice(0, 2).map((item) => (
              <button type="button" key={item.id} onClick={() => { setSelectedAnnouncement(item.id); setActiveSection('pengumuman'); }} className="block w-full rounded-xl border border-line p-3 text-left transition hover:border-brand-200 hover:bg-blue-50/40">
                <p className="text-[11px] font-semibold text-brand-700">{item.category} · {item.date}</p>
                <p className="mt-1 text-sm font-semibold text-ink">{item.title}</p>
                <p className="mt-1 whitespace-normal break-words text-xs leading-5 text-muted">{item.summary}</p>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );

  const renderProfile = () => (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(300px,.9fr)]">
      <section className="rounded-2xl border border-line bg-white p-5 shadow-card">
        <SectionTitle eyebrow="Identitas peserta didik" title="Profil Saya" description="Informasi identitas yang tercatat di sekolah." />
        <div className="mb-5 flex items-center gap-4 rounded-2xl bg-canvas p-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-100 text-brand-700"><UserRound size={28} /></div>
          <div><p className="font-semibold text-ink">{studentName}</p><p className="mt-1 text-xs text-muted">Siswa · {studentClass}</p></div>
        </div>
        <DataRow label="NIS" value={studentNis} />
        <DataRow label="NISN" value={studentNisn} />
        <DataRow label="Tempat, tanggal lahir" value={studentBirthInfo} />
        <DataRow label="Jenis kelamin" value={studentGender} />
        <DataRow label="Program Keahlian" value={studentProgram} />
        <DataRow label="Wali Kelas" value={homeroomTeacher} />
      </section>
      <section className="rounded-2xl border border-line bg-white p-5 shadow-card">
        <SectionTitle title="Informasi Akademik" description="Penempatan dan periode belajar saat ini." />
        <DataRow label="Kelas" value={studentClass} />
        <DataRow label="Fase" value={phaseLabel} />
        <DataRow label="Tahun Pelajaran" value={user?.academicYear || "2026/2027"} />
        <DataRow label="Semester" value={user?.semester || "Ganjil"} />
        <DataRow label="Status Siswa" value={activeStatus} />
        <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50 p-3 text-xs leading-5 text-blue-800">Perubahan identitas siswa dilakukan melalui petugas Tata Usaha. Hubungi wali kelas apabila terdapat data yang perlu diperbaiki.</div>
      </section>
    </div>
  );

  const renderSchedule = () => (
    <section className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
      <SectionTitle eyebrow="Kegiatan belajar mengajar" title="Jadwal Pelajaran" description={`Jadwal KBM resmi untuk ${studentClass}.`} />
      <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
        {weekDays.map((day) => (
          <button type="button" key={day} onClick={() => setSelectedDay(day)} className={`min-h-10 shrink-0 rounded-xl border px-4 text-sm font-semibold transition ${selectedDay === day ? 'border-brand-600 bg-brand-600 text-white' : 'border-line bg-white text-slate-600 hover:bg-canvas'}`}>{day}</button>
        ))}
      </div>
      <div className="space-y-3">
        {displaySchedule.map((item, index) => (
          <div key={item[0] + item[1]} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-xl border border-line p-3 sm:grid-cols-[120px_minmax(0,1fr)_auto] sm:items-center">
            <div className="flex items-center gap-2 text-xs font-semibold text-brand-700"><Clock3 size={15} />{item[0]}</div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">{item[1]}</p>
              <p className="mt-1 flex flex-wrap items-center gap-1 text-xs text-muted"><MapPin size={12} />{item[2]}</p>
            </div>
            <span className="col-start-2 text-xs text-muted sm:col-auto">{item[3]}</span>
          </div>
        ))}
        {!schedule.length && <p className="rounded-xl bg-canvas p-5 text-center text-sm text-muted">Tidak ada jadwal pada hari ini.</p>}
      </div>
    </section>
  );

  const renderAttendance = () => (
    <div className="space-y-5">
      <section className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
        <SectionTitle title="Riwayat Kehadiran" description="Rekaman presensi yang tersimpan untuk akun siswa ini." />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead><tr className="border-b border-line text-xs text-muted"><th className="py-3 pr-4 font-semibold">Tanggal</th><th className="py-3 pr-4 font-semibold">Kegiatan</th><th className="py-3 font-semibold">Status</th></tr></thead>
            <tbody>
              {currentAttendance.map((row) => {
                const status = String(row.status || '').toUpperCase();
                const label = status === 'HADIR' ? 'Hadir' : status === 'TERLAMBAT' ? 'Terlambat' : status === 'SAKIT' ? 'Sakit' : status === 'IZIN' ? 'Izin' : status === 'ALPA' ? 'Alpa' : status;
                const dateLabel = new Date(String(row.date).slice(0,10) + 'T00:00:00').toLocaleDateString('id-ID', { day:'2-digit', month:'long', year:'numeric' });
                return <tr key={row.id} className="border-b border-line last:border-0">
                  <td className="py-3 pr-4 text-ink">{dateLabel}</td><td className="py-3 pr-4 text-muted">{row.detail || row.channel || 'Kegiatan belajar'}</td>
                  <td className="py-3"><span className={'rz-status-badge ' + (status === 'HADIR' ? 'rz-status-badge--success' : status === 'TERLAMBAT' ? 'rz-status-badge--warning' : ['SAKIT', 'IZIN'].includes(status) ? 'rz-status-badge--info' : status === 'ALPA' ? 'rz-status-badge--danger' : 'rz-status-badge--neutral')}>{label}</span></td>
                </tr>;
              })}
              {!currentAttendance.length && <tr><td colSpan={3} className="py-8 text-center text-xs text-muted">Belum ada rekaman presensi pada sistem.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );

  const renderGrades = () => (
    <div className="space-y-5">
      <section className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
        <SectionTitle title="Hasil Belajar" description="Nilai yang telah disimpan guru pada semester aktif." />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-sm">
            <thead><tr className="border-b border-line text-xs text-muted"><th className="py-3 pr-4 font-semibold">Mata Pelajaran</th><th className="py-3 pr-4 text-center font-semibold">Nilai Akhir</th><th className="py-3 text-right font-semibold">Keterangan</th></tr></thead>
            <tbody>{grades.map((item) => (
              <tr key={item.subject} className="border-b border-line last:border-0">
                <td className="py-3 pr-4 font-medium text-ink">{item.subject}</td>
                <td className="py-3 pr-4 text-center font-bold tabular-nums text-ink">{item.score}</td>
                <td className="py-3 text-right"><span className={'rz-status-badge ' + (/belum|bimbingan/i.test(String(item.status || '')) ? 'rz-status-badge--warning' : /tuntas|sangat baik|\bbaik\b|lulus/i.test(String(item.status || '')) ? 'rz-status-badge--success' : 'rz-status-badge--neutral')}>{item.status}</span></td>
              </tr>
            ))}
              {!grades.length && <tr><td colSpan={3} className="py-8 text-center text-xs text-muted">Belum ada nilai yang disimpan untuk semester aktif.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="mt-4 flex flex-col gap-3 rounded-xl bg-canvas p-4 sm:flex-row sm:items-center sm:justify-between">
          <div><p className="text-sm font-semibold text-ink">Rapor Semester Ganjil</p><p className="mt-1 text-xs text-muted">Pratinjau rapor tersedia setelah wali kelas dan sekolah menyelesaikan finalisasi.</p></div>
          <button type="button" disabled className="min-h-10 cursor-not-allowed rounded-xl border border-line bg-white px-4 text-xs font-semibold text-slate-400">Rapor belum tersedia</button>
        </div>
      </section>
    </div>
  );

  const renderPayments = () => (
    <div className="space-y-5">
      <section className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
        <SectionTitle title="Tagihan Saya" description="Informasi tagihan yang tercatat oleh Bendahara." action={<button type="button" onClick={() => setShowPaymentDetails((value) => !value)} className="min-h-9 rounded-lg border border-line px-3 text-xs font-semibold text-slate-600 hover:bg-canvas">{showPaymentDetails ? 'Sembunyikan rincian' : 'Lihat rincian'}</button>} />
        <div className="space-y-3">
          {payments.map((item) => (
            <div key={item.id} className="flex flex-col gap-3 rounded-xl border border-line p-4 sm:flex-row sm:items-center sm:justify-between">
              <div><p className="text-sm font-semibold text-ink">{item.name} · {item.period}</p><p className="mt-1 text-xs text-muted">Jatuh tempo {item.dueDate ? new Date(item.dueDate + 'T00:00:00').toLocaleDateString('id-ID') : '—'}</p></div>
              <div className="flex items-center justify-between gap-3 sm:justify-end">
                <p className="text-sm font-bold tabular-nums text-ink">{new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(item.amount || 0)}</p>
                <span className={'rz-status-badge ' + (item.status === 'Lunas' ? 'rz-status-badge--success' : item.status === 'Belum Dibayar' || String(item.status || '').toLowerCase().includes('menunggu') ? 'rz-status-badge--warning' : String(item.status || '').toLowerCase().includes('tolak') ? 'rz-status-badge--danger' : 'rz-status-badge--info')}>{item.status}</span>
              </div>
            </div>
          ))}
          {!payments.length && <p className="rounded-xl bg-canvas p-5 text-center text-sm text-muted">Belum ada tagihan yang tercatat untuk NIS ini.</p>}
        </div>
        {showPaymentDetails && <div className="mt-4 rounded-xl bg-blue-50 p-4 text-xs leading-5 text-blue-800">Rincian pembayaran dikelola oleh Bendahara. Informasi ini menampilkan catatan keuangan yang tersimpan untuk NIS Anda.</div>}
      </section>
    </div>
  );

  const renderAnnouncements = () => {
    const selected = announcements.find((item) => item.id === selectedAnnouncement);
    return (
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(280px,.7fr)]">
        <section className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
          <SectionTitle title="Pengumuman Sekolah" description="Informasi akademik dan kegiatan untuk siswa." />
          <div className="space-y-3">
            {announcements.map((item) => (
              <button type="button" key={item.id} onClick={() => setSelectedAnnouncement(item.id)} className={`block w-full rounded-xl border p-4 text-left transition ${selectedAnnouncement === item.id ? 'border-brand-300 bg-blue-50/60' : 'border-line hover:border-brand-200 hover:bg-canvas'}`}>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold"><span className="badge rz-badge-soft rounded-full bg-blue-100 px-2.5 py-1 text-brand-700">{item.category}</span><span className="text-muted">{item.date}</span></div>
                <p className="mt-2 text-sm font-semibold text-ink">{item.title}</p>
                <p className="mt-1 text-xs leading-5 text-muted">{item.summary}</p>
              </button>
            ))}
          </div>
        </section>
        <aside className="rounded-2xl border border-line bg-white p-5 shadow-card">
          {selected ? (
            <>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand-700">{selected.category} · {selected.date}</p>
              <h3 className="mt-3 text-lg font-bold text-ink">{selected.title}</h3>
              <p className="mt-3 text-sm leading-6 text-slate-600">{selected.detail}</p>
              <button type="button" onClick={() => setSelectedAnnouncement(null)} className="mt-5 text-xs font-semibold text-brand-700 hover:text-brand-800">Tutup detail</button>
            </>
          ) : (
            <div className="flex min-h-48 flex-col items-center justify-center text-center">
              <Bell size={28} className="text-slate-300" />
              <p className="mt-3 text-sm font-semibold text-ink">Pilih pengumuman</p>
              <p className="mt-1 max-w-xs text-xs leading-5 text-muted">Detail informasi akan tampil di panel ini.</p>
            </div>
          )}
        </aside>
      </div>
    );
  };

  const renderContent = () => {
    switch (activeSection) {
      case 'profil': return renderProfile();
      case 'jadwal': return renderSchedule();
      case 'materi-tugas': return renderLearning();
      case 'kehadiran': return renderAttendance();
      case 'nilai': return renderGrades();
      case 'pembayaran': return renderPayments();
      case 'pengumuman': return renderAnnouncements();
      case 'jurnal-pkl': return classLevel === 'XII' ? renderPklJournal() : renderOverview();
      default: return (
        <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_300px] xl:items-start">
          <div className="min-w-0">{renderOverview()}</div>
          <aside className="min-w-0 xl:sticky xl:top-4"><AcademicCalendarMini/></aside>
        </div>
      );
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Portal Siswa</h1>
          <p className="mt-1 text-sm text-muted">Informasi akademik dan layanan siswa.</p>
          {isAdminPreview && <select value={previewStudentId} onChange={(event) => setPreviewStudentId(event.target.value)} className="field-control form-select mt-2 min-h-10 min-w-[260px] text-xs" aria-label="Pilih siswa untuk pratinjau">
            <option value="" disabled>Pilih siswa</option>
            {previewStudents.map((item) => <option key={item.studentId} value={item.studentId}>{item.fullName} · {item.nis} · {item.className}</option>)}
          </select>}
        </div>
        <div className="inline-flex items-center gap-2 self-start rounded-xl border border-line bg-white px-3 py-2 text-xs font-medium text-muted">
          <ShieldCheck size={15} className="text-emerald-600" /> Tahun Pelajaran {portalData.term?.academicYear || '—'}
        </div>
      </div>

      <div className="rounded-2xl border border-line bg-white p-2 shadow-card">
        <div className="flex gap-1 overflow-x-auto pb-1" role="tablist" aria-label="Menu portal siswa">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = item.id === activeSection;
            return (
              <button key={item.id} type="button" role="tab" aria-selected={active} onClick={() => setActiveSection(item.id)} className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl px-3 text-xs font-semibold transition ${active ? 'bg-[#14325C] text-white shadow-sm' : 'text-slate-600 hover:bg-canvas hover:text-ink'}`}>
                <Icon size={15} />{item.label}
              </button>
            );
          })}
        </div>
      </div>

      {portalLoading && <div className="rounded-xl bg-canvas p-3 text-xs text-muted">Memuat data siswa dari sistem…</div>}
      {[portalError, attendanceError, learningMaterialsError, learningSubmissionsError, pklJournalErrorFromServer].filter(Boolean).length > 0 && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">{[portalError, attendanceError, learningMaterialsError, learningSubmissionsError, pklJournalErrorFromServer].filter(Boolean).join(' · ')}</div>}
      <div aria-live="polite">
        {renderContent()}
      </div>

    </div>
  );
}
