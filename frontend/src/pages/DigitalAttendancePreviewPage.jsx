import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity, AlertCircle, ArrowDownToLine, BadgeCheck, CalendarDays, Camera,
  Check, CheckCircle2, ChevronRight, Clock3, Compass, Download, FileCheck2,
  FileSpreadsheet, Globe2, GraduationCap, LocateFixed, MapPin, QrCode, Trash2,
  RefreshCw, Search, ShieldCheck, Smartphone, UserCheck, Users, Wallet,
  XCircle
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { gsap } from 'gsap';
import { useAuth } from '../AuthContext.jsx';
import { api } from '../api.js';
import { addAttendanceRecord, readAttendancePreviewStore, removePklSite, savePklSite } from '../utils/attendancePreviewStore.js';

const QR_ROTATION_SECONDS = 15;
const DEFAULT_RADIUS_METERS = 150;

const NAV_ITEMS = [
  { id: 'overview', label: 'Ringkasan', icon: Activity },
  { id: 'school', label: 'Sekolah', icon: MapPin },
  { id: 'lesson', label: 'Per Mata Pelajaran', icon: GraduationCap },
  { id: 'pkl', label: 'PKL / Prakerin', icon: Compass },
  { id: 'dinas', label: 'Dinas Luar Guru', icon: BriefcaseIcon },
  { id: 'piket', label: 'Petugas Piket', icon: UserCheck },
  { id: 'reports', label: 'Rekap & Ekspor', icon: FileSpreadsheet },
  { id: 'settings', label: 'Keamanan QR', icon: ShieldCheck }
];

function BriefcaseIcon(props) {
  return <Wallet {...props} />;
}

const STATUS_OPTIONS = [
  { value: 'HADIR', label: 'Hadir', short: 'H', className: 'bg-emerald-50 text-emerald-700' },
  { value: 'SAKIT', label: 'Sakit', short: 'S', className: 'bg-sky-50 text-sky-700' },
  { value: 'IZIN', label: 'Izin', short: 'I', className: 'bg-amber-50 text-amber-800' },
  { value: 'ALPA', label: 'Alpa', short: 'A', className: 'bg-rose-50 text-rose-700' },
  { value: 'TERLAMBAT', label: 'Terlambat', short: 'T', className: 'bg-orange-50 text-orange-700' },
  { value: 'PULANG_AWAL', label: 'Pulang Awal', short: 'PA', className: 'bg-amber-50 text-amber-800' },
  { value: 'DISPENSASI', label: 'Dispensasi', short: 'D', className: 'bg-violet-50 text-violet-700' }
];

function todayValue() {
  const now = new Date();
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
}

function idValue(prefix = 'PRS') {
  const random = globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2);
  return prefix + '-' + random;
}

function isActive(value) {
  return value === undefined || value === null || value === true ||
    String(value).toLowerCase() === 'true' || String(value) === '1';
}

function distanceMeters(a, b) {
  if (!a || !b) return Number.POSITIVE_INFINITY;
  const radians = (value) => value * Math.PI / 180;
  const earth = 6371000;
  const dLat = radians(b.latitude - a.latitude);
  const dLng = radians(b.longitude - a.longitude);
  const lat1 = radians(a.latitude);
  const lat2 = radians(b.latitude);
  const value = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * earth * Math.asin(Math.sqrt(value));
}

function readCurrentPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Perangkat tidak menyediakan layanan lokasi (GPS).'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
        capturedAt: new Date().toISOString()
      }),
      (error) => {
        const messages = {
          1: 'Izin lokasi ditolak. Aktifkan akses lokasi untuk situs ini.',
          2: 'Lokasi belum dapat ditentukan. Coba aktifkan GPS dan ulangi.',
          3: 'Permintaan lokasi melewati batas waktu. Silakan ulangi.'
        };
        reject(new Error(messages[error.code] || 'Lokasi perangkat belum dapat dibaca.'));
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  });
}

function formatTime(value) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(value));
}

function formatDate(value) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(value + 'T00:00:00'));
}

function downloadCsv(filename, rows) {
  if (!rows.length) return false;
  const headers = Object.keys(rows[0]);
  const quote = (value) => '"' + String(value ?? '').replace(/"/g, '""') + '"';
  const csv = '\uFEFF' + [headers.map(quote).join(','), ...rows.map((row) => headers.map((header) => quote(row[header])).join(','))].join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  return true;
}

function createDemoMaster() {
  const classes = [
    { classId: 'DEMO-X-RPL-1', className: 'X-RPL.1' },
    { classId: 'DEMO-X-TKR-1', className: 'X-TKR.1' },
    { classId: 'DEMO-X-TPM-1', className: 'X-TPM.1' },
    { classId: 'DEMO-XI-RPL-1', className: 'XI-RPL.1' },
    { classId: 'DEMO-XI-TKR-1', className: 'XI-TKR.1' },
    { classId: 'DEMO-XII-TPM-1', className: 'XII-TPM.1' }
  ];
  const students = Array.from({ length: 86 }, (_, index) => {
    const classRecord = classes[index % classes.length];
    return {
      studentId: 'DEMO-STU-' + String(index + 1).padStart(3, '0'),
      nis: 'DEMO' + String(index + 1).padStart(4, '0'),
      fullName: 'Siswa Contoh ' + String(index + 1).padStart(3, '0'),
      classId: classRecord.classId,
      isActive: true
    };
  });
  const teachers = Array.from({ length: 24 }, (_, index) => ({
    userId: 'DEMO-GURU-' + String(index + 1).padStart(2, '0'),
    username: 'gurucontoh' + String(index + 1).padStart(2, '0'),
    fullName: 'Guru Contoh ' + String(index + 1).padStart(2, '0'),
    roles: ['GURU_MAPEL'],
    isActive: true
  }));
  const subjects = [
    { subjectId: 'DEMO-MTK', subjectName: 'Matematika', code: 'MTK' },
    { subjectId: 'DEMO-INF', subjectName: 'Informatika', code: 'INF' },
    { subjectId: 'DEMO-PROD', subjectName: 'Praktik Produktif', code: 'PROD' },
    { subjectId: 'DEMO-BIN', subjectName: 'Bahasa Indonesia', code: 'BIN' }
  ];
  const assignments = classes.slice(0, 3).map((item, index) => ({
    assignmentId: 'DEMO-ASG-' + (index + 1),
    classId: item.classId,
    subjectId: subjects[index].subjectId,
    teacherId: teachers[index].userId
  }));
  return { students, teachers, classes, subjects, assignments };
}

function isGradeTwelve(student, classNames) {
  const classLabel = [
    student.className,
    student.class,
    student.kelas,
    student.tingkat,
    student.grade,
    student.gradeLevel,
    student.level,
    classNames[String(student.classId)]
  ].filter((value) => value !== undefined && value !== null).join(' ').toUpperCase();
  return /(^|[^A-Z0-9])XII([^A-Z0-9]|$)/.test(classLabel) ||
    /(^|[^A-Z0-9])12([^A-Z0-9]|$)/.test(classLabel);
}

function Metric({ label, value, helper, icon: Icon, tone = 'blue' }) {
  const tones = {
    blue: 'bg-brand-50 text-brand-700',
    green: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-800',
    red: 'bg-rose-50 text-rose-700',
    violet: 'bg-violet-50 text-violet-700'
  };
  return (
    <div data-premium-reveal className="attendance-metric">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-muted">{label}</p>
        <span className={'attendance-metric-icon rounded-xl p-2 ' + tones[tone]}><Icon size={17}/></span>
      </div>
      <p className="attendance-metric-value mt-3 text-2xl font-bold tabular-nums tracking-tight text-ink">{Number(value || 0).toLocaleString('id-ID')}</p>
      <p className="mt-1 text-xs text-muted">{helper}</p>
    </div>
  );
}

function SectionCard({ title, description, children, action }) {
  return (
    <section data-premium-reveal className="attendance-panel">
      <div className="attendance-panel-head flex flex-col gap-2 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div><h2 className="text-sm font-semibold text-ink">{title}</h2>{description && <p className="mt-1 text-xs leading-5 text-muted">{description}</p>}</div>
        {action}
      </div>
      <div className="attendance-panel-body p-4 sm:p-5">{children}</div>
    </section>
  );
}

function StatusPill({ status }) {
  const found = STATUS_OPTIONS.find((item) => item.value === status) || STATUS_OPTIONS[0];
  return <span className={'inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold ' + found.className}>{found.label}</span>;
}

export default function DigitalAttendancePreviewPage() {
  const { token } = useAuth();
  const demoMaster = useMemo(() => createDemoMaster(), []);
  const [master, setMaster] = useState({
    students: [], teachers: [], classes: [], subjects: [], assignments: []
  });
  const [masterLoading, setMasterLoading] = useState(true);
  const [masterError, setMasterError] = useState('');
  const [demoMode, setDemoMode] = useState(false);
  const [module, setModule] = useState('overview');
  const [date, setDate] = useState(todayValue());
  const [clock, setClock] = useState(Date.now());
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [records, setRecords] = useState([]);
  const [journalEntries, setJournalEntries] = useState([]);
  const [schoolFence, setSchoolFence] = useState(null);
  const [schoolRadius, setSchoolRadius] = useState(DEFAULT_RADIUS_METERS);
  const [partnerName, setPartnerName] = useState(() => readAttendancePreviewStore().pklSite?.name || '');
  const [partnerAddress, setPartnerAddress] = useState(() => readAttendancePreviewStore().pklSite?.address || '');
  const [partnerFence, setPartnerFence] = useState(() => readAttendancePreviewStore().pklSite || null);
  const [partnerRadius, setPartnerRadius] = useState(() => Number(readAttendancePreviewStore().pklSite?.radius) || Number(readAttendancePreviewStore().rules.defaultGeofenceRadius) || 120);
  const [schoolQrTarget, setSchoolQrTarget] = useState('SISWA');
  const [schoolQrAction, setSchoolQrAction] = useState('MASUK');
  const [selectedAssignment, setSelectedAssignment] = useState('');
  const [selectedStudent, setSelectedStudent] = useState('');
  const [selectedPklStudent, setSelectedPklStudent] = useState('');
  const [selectedTeacher, setSelectedTeacher] = useState('');
  const [scanValue, setScanValue] = useState('');
  const [qrSession, setQrSession] = useState(null);
  const [scanBusy, setScanBusy] = useState(false);
  const [scanCameraOpen, setScanCameraOpen] = useState(false);
  const [scannerStatus, setScannerStatus] = useState('');
  const scanVideoRef = useRef(null);
  const [scanError, setScanError] = useState('');
  const [locationBusy, setLocationBusy] = useState(false);
  const [lastPosition, setLastPosition] = useState(null);
  const [pklNote, setPklNote] = useState('');
  const [pklHours, setPklHours] = useState('8');
  const [pklPhoto, setPklPhoto] = useState('');
  const [pklAction, setPklAction] = useState('MASUK');
  const [journalActivity, setJournalActivity] = useState('');
  const [journalLearning, setJournalLearning] = useState('');
  const [journalPhotoName, setJournalPhotoName] = useState('');
  const [tripDestination, setTripDestination] = useState('');
  const [tripPurpose, setTripPurpose] = useState('');
  const [manualStudent, setManualStudent] = useState('');
  const [manualStatus, setManualStatus] = useState('SAKIT');
  const [manualReason, setManualReason] = useState('');
  const [manualPicket, setManualPicket] = useState('');
  const [reportQuery, setReportQuery] = useState('');
  const [reportClass, setReportClass] = useState('ALL');

  const reloadMaster = useCallback(async () => {
    setMasterLoading(true);
    setMasterError('');
    try {
      const results = await Promise.allSettled([
        api.listEntity('Siswa', token),
        api.listEntity('Kelas', token),
        api.listEntity('Mapel', token),
        api.listEntity('Pengampu', token),
        api.listUsers(token)
      ]);
      const [studentsResult, classesResult, subjectsResult, assignmentsResult, usersResult] = results;
      if (studentsResult.status !== 'fulfilled') {
        throw studentsResult.reason || new Error('Master siswa belum dapat dibaca.');
      }
      const activeStudents = (studentsResult.value.records || []).filter((item) => isActive(item.isActive));
      const activeClasses = classesResult.status === 'fulfilled'
        ? (classesResult.value.records || []).filter((item) => isActive(item.isActive))
        : [];
      const activeSubjects = subjectsResult.status === 'fulfilled'
        ? (subjectsResult.value.records || []).filter((item) => isActive(item.isActive))
        : [];
      const assignments = assignmentsResult.status === 'fulfilled' ? (assignmentsResult.value.records || []) : [];
      const users = usersResult.status === 'fulfilled' ? (usersResult.value.users || []) : [];
      const teachers = users.filter((item) => isActive(item.isActive) &&
        (item.roles || []).some((role) => ['GURU_MAPEL', 'WALI_KELAS', 'GURU_BK', 'WAKA_KURIKULUM', 'WAKA_KESISWAAN', 'WAKASEK_HUBIN', 'KAPROG'].includes(role)));
      setMaster({ students: activeStudents, teachers, classes: activeClasses, subjects: activeSubjects, assignments });
      setDemoMode(false);
      setMasterError(classesResult.status !== 'fulfilled' || subjectsResult.status !== 'fulfilled' || assignmentsResult.status !== 'fulfilled' || usersResult.status !== 'fulfilled'
        ? 'Sebagian master tidak berhasil dibaca. Daftar siswa tetap dimuat, tetapi jadwal/penugasan mungkin belum lengkap.'
        : '');
    } catch (loadError) {
      setMaster(demoMaster);
      setDemoMode(true);
      setMasterError(loadError.message || 'Master belum dapat dibaca. Ditampilkan data contoh untuk menguji alur.');
    } finally {
      setMasterLoading(false);
    }
  }, [token, demoMaster]);

  useEffect(() => { reloadMaster(); }, [reloadMaster]);
  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const root = document.querySelector('.attendance-premium');
    if (!root || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const context = gsap.context(() => {
      const revealItems = gsap.utils.toArray('[data-premium-reveal]');
      gsap.fromTo(revealItems,
        { autoAlpha: 0, y: 16 },
        { autoAlpha: 1, y: 0, duration: 0.48, stagger: 0.055, ease: 'power2.out', clearProps: 'opacity,visibility,transform' }
      );
      gsap.to('.attendance-hero-orbit', {
        rotate: 14, scale: 1.035, duration: 9, repeat: -1, yoyo: true, ease: 'sine.inOut'
      });
    }, root);
    return () => context.revert();
  }, [module]);


  useEffect(() => {
    if (!scanCameraOpen) return undefined;
    let stopped = false;
    let stream = null;
    let scanTimer = null;

    const startScanner = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setScannerStatus('Kamera tidak tersedia pada browser/perangkat ini. Tempel isi QR secara manual.');
        return;
      }
      if (!('BarcodeDetector' in window)) {
        setScannerStatus('Browser belum mendukung pembacaan QR langsung. Gunakan aplikasi kamera HP, lalu tempel isi QR.');
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false
        });
        if (stopped) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        const video = scanVideoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
        const scanFrame = async () => {
          if (stopped) return;
          try {
            const found = await detector.detect(video);
            if (found?.[0]?.rawValue) {
              setScanValue(found[0].rawValue);
              setScannerStatus('QR berhasil dibaca. Lanjutkan validasi lokasi.');
              setScanCameraOpen(false);
              setNotice('QR berhasil dibaca dari kamera.');
              return;
            }
          } catch {
            // Frame belum siap; lanjutkan pemindaian.
          }
          scanTimer = window.setTimeout(scanFrame, 250);
        };
        setScannerStatus('Arahkan kamera belakang ke QR yang tampil pada layar piket/guru.');
        scanFrame();
      } catch (cameraError) {
        setScannerStatus(cameraError.message || 'Kamera tidak dapat diakses. Periksa izin kamera browser.');
      }
    };

    startScanner();
    return () => {
      stopped = true;
      if (scanTimer) window.clearTimeout(scanTimer);
      stream?.getTracks().forEach((track) => track.stop());
      if (scanVideoRef.current) scanVideoRef.current.srcObject = null;
    };
  }, [scanCameraOpen]);

  const students = master.students;
  const teachers = master.teachers;
  const classes = master.classes;
  const subjects = master.subjects;
  const assignments = master.assignments;
  const classNames = useMemo(() => Object.fromEntries(classes.map((item) => [String(item.classId), item.className || item.classId])), [classes]);
  const selectedStudentRecord = students.find((item) => String(item.studentId) === String(selectedStudent)) || students[0] || null;
  const pklStudents = useMemo(() => students.filter((item) => isGradeTwelve(item, classNames)), [students, classNames]);
  const pklStudentRecord = pklStudents.find((item) => String(item.studentId) === String(selectedPklStudent)) || pklStudents[0] || null;
  const selectedTeacherRecord = teachers.find((item) => String(item.userId) === String(selectedTeacher)) || teachers[0] || null;
  const selectedPicketRecord = teachers.find((item) => String(item.userId) === String(manualPicket)) || selectedTeacherRecord;
  const subjectNames = useMemo(() => Object.fromEntries(subjects.map((item) => [String(item.subjectId), item.subjectName || item.code || item.subjectId])), [subjects]);
  const assignmentChoices = useMemo(() => assignments.map((item) => ({
    ...item,
    className: classNames[String(item.classId)] || item.className || 'Kelas belum ditemukan',
    subjectName: subjectNames[String(item.subjectId)] || item.subjectName || 'Mapel belum ditemukan',
    teacherName: teachers.find((teacher) => String(teacher.userId) === String(item.teacherId))?.fullName || 'Guru belum ditentukan'
  })), [assignments, classNames, subjectNames, teachers]);
  const assignmentRecord = assignmentChoices.find((item) => String(item.assignmentId) === String(selectedAssignment)) || assignmentChoices[0] || null;
  const nowSlot = Math.floor(clock / (QR_ROTATION_SECONDS * 1000));
  const secondsRemaining = QR_ROTATION_SECONDS - Math.floor((clock / 1000) % QR_ROTATION_SECONDS);
  const activeQrValue = qrSession ? JSON.stringify({
    app: 'TH-PRESENSI-PREVIEW',
    sessionId: qrSession.sessionId,
    slot: nowSlot,
    nonce: qrSession.nonce,
    target: qrSession.target,
    action: qrSession.action,
    classId: qrSession.classId || '',
    className: qrSession.className || '',
    subjectName: qrSession.subjectName || '',
    partnerName: qrSession.partnerName || '',
    destination: qrSession.destination || '',
    purpose: qrSession.purpose || '',
    attendanceRules: qrSession.attendanceRules || readAttendancePreviewStore().rules
  }) : '';
  const todayRecords = records.filter((item) => item.date === date);
  const presentCount = todayRecords.filter((item) => item.status === 'HADIR').length;
  const absentCount = todayRecords.filter((item) => ['SAKIT', 'IZIN', 'ALPA'].includes(item.status)).length;
  const lateCount = todayRecords.filter((item) => item.status === 'TERLAMBAT').length;

  useEffect(() => {
    if (!selectedStudent && students[0]) setSelectedStudent(String(students[0].studentId));
    if (pklStudents.length && !pklStudents.some((item) => String(item.studentId) === String(selectedPklStudent))) {
      setSelectedPklStudent(String(pklStudents[0].studentId));
    }
    if (!manualStudent && students[0]) setManualStudent(String(students[0].studentId));
    if (!selectedTeacher && teachers[0]) setSelectedTeacher(String(teachers[0].userId));
    if (!manualPicket && teachers[0]) setManualPicket(String(teachers[0].userId));
    if (!selectedAssignment && assignmentChoices[0]) setSelectedAssignment(String(assignmentChoices[0].assignmentId));
  }, [students, pklStudents, selectedPklStudent, teachers, assignmentChoices, selectedStudent, manualStudent, selectedTeacher, manualPicket, selectedAssignment]);

  const captureLocation = useCallback(async (purpose = 'lokasi') => {
    setLocationBusy(true);
    setError('');
    try {
      const position = await readCurrentPosition();
      setLastPosition(position);
      setNotice('Lokasi perangkat berhasil dibaca untuk ' + purpose + '.');
      return position;
    } catch (positionError) {
      setError(positionError.message || 'Lokasi perangkat belum dapat dibaca.');
      throw positionError;
    } finally {
      setLocationBusy(false);
    }
  }, []);

  function configureSchoolFence() {
    if (!lastPosition) {
      setError('Ambil lokasi perangkat terlebih dahulu, lalu simpan sebagai titik sekolah.');
      return;
    }
    setSchoolFence({ latitude: lastPosition.latitude, longitude: lastPosition.longitude });
    setNotice('Titik sekolah tersimpan sementara pada sesi preview ini.');
    setError('');
  }

  function configurePartnerFence() {
    if (!partnerName.trim()) {
      setError('Nama perusahaan atau lokasi mitra PKL wajib diisi.');
      return;
    }
    if (!lastPosition) {
      setError('Ambil lokasi perangkat dari titik perusahaan, lalu simpan sebagai titik mitra.');
      return;
    }
    const site = {
      name: partnerName.trim(),
      address: partnerAddress.trim(),
      latitude: lastPosition.latitude,
      longitude: lastPosition.longitude,
      radius: partnerRadius
    };
    setPartnerFence(site);
    savePklSite(site, 'Admin Preview');
    setNotice('Titik mitra PKL tersimpan pada preview browser ini.');
    setError('');
  }

  function selectPartnerFence(site) {
    setPartnerName(site.name || '');
    setPartnerAddress(site.address || '');
    setPartnerRadius(Number(site.radius) || Number(readAttendancePreviewStore().rules.defaultGeofenceRadius) || 120);
    setPartnerFence(site);
    setLastPosition({
      latitude: Number(site.latitude),
      longitude: Number(site.longitude),
      accuracy: 0,
      capturedAt: new Date().toISOString()
    });
    setNotice('Lokasi mitra ' + site.name + ' dipilih untuk diedit.');
    setError('');
  }

  function deletePartnerFence(site) {
    if (!window.confirm('Hapus titik lokasi mitra ' + site.name + '?')) return;
    const remaining = removePklSite(site.name, 'Admin Preview');
    const selected = remaining[remaining.length - 1] || null;
    setPartnerFence(selected);
    setPartnerName(selected?.name || '');
    setPartnerAddress(selected?.address || '');
    setPartnerRadius(Number(selected?.radius) || Number(readAttendancePreviewStore().rules.defaultGeofenceRadius) || 120);
    setLastPosition(selected ? { latitude: Number(selected.latitude), longitude: Number(selected.longitude), accuracy: 0, capturedAt: new Date().toISOString() } : null);
    setNotice('Lokasi mitra dihapus dari data preview.');
  }

  function openQrSession(target, action, classId = '', extra = {}) {
    if (target === 'MAPEL' && !classId) {
      setError('Pilih penugasan kelas dan mata pelajaran terlebih dahulu.');
      return;
    }
    const session = {
      sessionId: idValue('SES'),
      nonce: globalThis.crypto?.getRandomValues ? Array.from(globalThis.crypto.getRandomValues(new Uint8Array(12))).map((n) => n.toString(16).padStart(2, '0')).join('') : Math.random().toString(36).slice(2),
      target,
      action,
      classId,
      subjectId: extra.subjectId || '',
      subjectName: extra.subjectName || '',
      className: extra.className || '',
      teacherName: extra.teacherName || '',
      partnerName: extra.partnerName || '',
      destination: extra.destination || '',
      purpose: extra.purpose || '',
      attendanceRules: { ...readAttendancePreviewStore().rules },
      startedAt: new Date().toISOString()
    };
    setQrSession(session);
    setScanValue('');
    setScanError('');
    setNotice('Sesi QR preview dibuka. Kode berubah otomatis setiap 15 detik.');
    setError('');
    setModule(target === 'MAPEL' ? 'lesson' : target === 'PKL' ? 'pkl' : target === 'DINAS' ? 'dinas' : 'school');
  }

  async function saveQrAttendance() {
    setScanBusy(true);
    setScanError('');
    try {
      if (!qrSession) throw new Error('Belum ada sesi QR yang aktif.');
      let payload;
      try { payload = JSON.parse(scanValue); } catch { throw new Error('Isi kode hasil scan bukan QR presensi yang valid.'); }
      if (payload.app !== 'TH-PRESENSI-PREVIEW' || payload.sessionId !== qrSession.sessionId || payload.target !== qrSession.target) {
        throw new Error('QR tidak sesuai dengan sesi yang sedang dibuka.');
      }
      if (!Number.isFinite(Number(payload.slot)) || nowSlot - Number(payload.slot) < 0 || nowSlot - Number(payload.slot) > 1) {
        throw new Error('QR sudah kedaluwarsa. Pindai kode terbaru yang tampil di layar.');
      }
      if (payload.nonce !== qrSession.nonce) throw new Error('Kunci QR tidak sesuai dengan sesi ini.');

      const isStaff = ['GURU', 'DINAS'].includes(qrSession.target);
      const person = isStaff ? selectedTeacherRecord : qrSession.target === 'PKL' ? pklStudentRecord : selectedStudentRecord;
      if (!person) throw new Error(isStaff ? 'Data pegawai belum tersedia.' : 'Data siswa belum tersedia.');
      if (qrSession.target === 'MAPEL' && String(person.classId) !== String(qrSession.classId)) {
        throw new Error('Siswa ini bukan anggota kelas pada sesi mata pelajaran tersebut.');
      }
      if (qrSession.target === 'PKL' && !isGradeTwelve(person, classNames)) {
        throw new Error('Presensi PKL hanya untuk siswa kelas XII.');
      }

      const now = new Date();
      const scanMinute = now.getHours() * 60 + now.getMinutes();
      const rules = { ...readAttendancePreviewStore().rules, ...(payload.attendanceRules || {}) };
      const [startHour, startMinute] = String(rules.schoolStartTime || '07:00').split(':').map(Number);
      const lateThreshold = (startHour * 60 + startMinute) + Number(rules.lateToleranceMinutes || 0);
      const [endHour, endMinute] = String(rules.schoolEndTime || '15:00').split(':').map(Number);
      const earlyLeave = qrSession.action === 'PULANG' && (qrSession.target === 'SISWA' || qrSession.target === 'GURU') && scanMinute < (endHour * 60 + endMinute);
      const attendanceStatus = qrSession.action === 'MASUK' && (qrSession.target === 'SISWA' || qrSession.target === 'GURU') && scanMinute > lateThreshold ? 'TERLAMBAT' : earlyLeave ? 'PULANG_AWAL' : 'HADIR';
      const record = {
        id: idValue('ATT'),
        sessionId: payload.sessionId,
        subjectId: qrSession.subjectId || '',
        date,
        timestamp: now.toISOString(),
        personType: isStaff ? 'GURU' : 'SISWA',
        personId: isStaff ? person.userId : person.studentId,
        personName: person.fullName,
        nis: isStaff ? (person.username || '') : (person.nis || ''),
        classId: isStaff ? '' : (person.classId || ''),
        className: isStaff ? 'Pegawai' : (classNames[String(person.classId)] || '—'),
        status: attendanceStatus,
        action: qrSession.action,
        target: qrSession.target,
        channel: 'QR CODE',
        detail: qrSession.target === 'MAPEL'
          ? qrSession.subjectName + ' · ' + qrSession.className
          : qrSession.target === 'PKL'
            ? 'PKL kelas XII · ' + (qrSession.partnerName || 'Mitra industri')
            : qrSession.target === 'DINAS'
              ? (qrSession.destination || 'Dinas luar') + (qrSession.purpose ? ' · ' + qrSession.purpose : '')
              : 'Presensi ' + (qrSession.action === 'MASUK' ? 'masuk sekolah' : 'pulang sekolah'),
        actor: 'Pemindaian QR'
      };
      addAttendanceRecord({ ...record, at: record.timestamp, username: person.username || '', roleLabel: isStaff ? 'Pegawai' : 'Siswa' }, person.fullName);
      setRecords((current) => [record, ...current]);
      setNotice('Presensi ' + person.fullName + ' berhasil dicatat melalui QR.');
      setScanValue('');
    } catch (scanFailure) {
      setScanError(scanFailure.message || 'Presensi belum dapat dicatat.');
    } finally {
      setScanBusy(false);
    }
  }


  function addManualAttendance() {
    setError('');
    const student = students.find((item) => String(item.studentId) === String(manualStudent));
    if (!student) {
      setError('Pilih siswa yang akan dibantu presensinya.');
      return;
    }
    if (manualStatus !== 'HADIR' && !manualReason.trim()) {
      setError('Alasan wajib diisi untuk status selain Hadir.');
      return;
    }
    const actor = selectedPicketRecord?.fullName || 'Petugas Piket';
    const entry = {
      id: idValue('MAN'),
      date,
      timestamp: new Date().toISOString(),
      personType: 'SISWA',
      personId: student.studentId,
      personName: student.fullName,
      nis: student.nis || '',
      classId: student.classId || '',
      className: classNames[String(student.classId)] || '—',
      status: manualStatus,
      action: 'HARIAN',
      channel: 'INPUT MANUAL PETUGAS',
      detail: manualReason.trim() || 'Bantuan presensi oleh petugas piket',
      actor
    };
    addAttendanceRecord({ ...entry, at: entry.timestamp, username: '' }, actor);
    setRecords((current) => [entry, ...current]);
    setNotice('Presensi manual ' + student.fullName + ' dicatat oleh ' + actor + '.');
    setManualReason('');
  }

  async function recordPklAttendance() {
    setError('');
    if (!pklStudentRecord) {
      setError('Pilih siswa peserta PKL.');
      return;
    }
    if (!partnerFence) {
      setError('Titik mitra PKL belum diatur. Atur melalui bagian Lokasi Mitra PKL.');
      return;
    }
    if (!pklPhoto) {
      setError('Selfie wajib dilampirkan untuk presensi PKL.');
      return;
    }
    try {
      const position = await captureLocation('presensi PKL');
      const meters = distanceMeters(position, partnerFence);
      if (meters > partnerRadius) {
        throw new Error('Lokasi berada di luar geofence mitra (' + Math.round(meters) + ' m; batas ' + partnerRadius + ' m).');
      }
      const entry = {
        id: idValue('PKL'),
        date,
        timestamp: new Date().toISOString(),
        personType: 'SISWA',
        personId: pklStudentRecord.studentId,
        personName: pklStudentRecord.fullName,
        nis: pklStudentRecord.nis || '',
        classId: pklStudentRecord.classId || '',
        className: classNames[String(pklStudentRecord.classId)] || '—',
        status: 'HADIR',
        action: pklAction,
        channel: 'GPS MITRA + SELFIE',
        detail: partnerFence.name + ' · ' + pklNote.trim(),
        latitude: position.latitude,
        longitude: position.longitude,
        accuracy: position.accuracy,
        distanceMeters: Math.round(meters),
        photo: pklPhoto,
        hours: pklHours
      };
      addAttendanceRecord({ ...entry, at: entry.timestamp, username: '' }, pklStudentRecord.fullName);
      setRecords((current) => [entry, ...current]);
      setNotice('Presensi PKL ' + pklAction.toLowerCase() + ' berhasil dicatat pada simulasi.');
      setPklNote('');
    } catch (pklFailure) {
      setError(pklFailure.message || 'Presensi PKL belum dapat dicatat.');
    }
  }

  function handlePhoto(event, target) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Lampiran harus berupa foto atau gambar.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Ukuran foto maksimal 5 MB untuk preview.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (target === 'pkl') setPklPhoto(String(reader.result || ''));
      if (target === 'journal') setJournalPhotoName(file.name);
      setError('');
      setNotice('Foto berhasil dipilih. Foto hanya disimpan sementara di preview.');
    };
    reader.onerror = () => setError('Foto tidak dapat dibaca oleh browser.');
    reader.readAsDataURL(file);
  }

  function savePklJournal() {
    if (!pklStudentRecord) {
      setError('Pilih siswa peserta PKL terlebih dahulu.');
      return;
    }
    if (!journalActivity.trim() || !journalLearning.trim()) {
      setError('Kegiatan dan hasil pembelajaran jurnal PKL wajib diisi.');
      return;
    }
    const entry = {
      id: idValue('JRN'),
      date,
      studentId: pklStudentRecord.studentId,
      studentName: pklStudentRecord.fullName,
      nis: pklStudentRecord.nis || '',
      className: classNames[String(pklStudentRecord.classId)] || '—',
      activity: journalActivity.trim(),
      learning: journalLearning.trim(),
      photoName: journalPhotoName,
      createdAt: new Date().toISOString()
    };
    setJournalEntries((current) => [entry, ...current]);
    setJournalActivity('');
    setJournalLearning('');
    setJournalPhotoName('');
    setNotice('Jurnal harian PKL disimpan pada sesi preview.');
    setError('');
  }

  async function recordTeacherTrip() {
    setError('');
    if (!selectedTeacherRecord) {
      setError('Pilih guru yang melakukan dinas luar.');
      return;
    }
    if (!tripDestination.trim() || !tripPurpose.trim()) {
      setError('Tujuan dan keperluan dinas luar wajib diisi.');
      return;
    }
    try {
      const position = await captureLocation('dinas luar');
      setRecords((current) => [{
        id: idValue('DINAS'),
        date,
        timestamp: new Date().toISOString(),
        personType: 'GURU',
        personId: selectedTeacherRecord.userId,
        personName: selectedTeacherRecord.fullName,
        classId: '',
        className: '—',
        status: 'HADIR',
        action: 'DINAS LUAR',
        channel: 'GPS + PERSETUJUAN MANUAL',
        detail: tripDestination.trim() + ' · ' + tripPurpose.trim(),
        latitude: position.latitude,
        longitude: position.longitude,
        accuracy: position.accuracy,
        actor: selectedTeacherRecord.fullName
      }, ...current]);
      setNotice('Catatan dinas luar berhasil dibuat pada simulasi.');
      setTripDestination('');
      setTripPurpose('');
    } catch (tripFailure) {
      setError(tripFailure.message || 'Catatan dinas luar belum dapat dibuat.');
    }
  }

  const filteredRecords = useMemo(() => records.filter((item) => {
    const term = reportQuery.trim().toLowerCase();
    const matchesQuery = !term || [item.personName, item.nis, item.className, item.detail, item.channel, item.actor].join(' ').toLowerCase().includes(term);
    const matchesClass = reportClass === 'ALL' || String(item.classId) === String(reportClass);
    return item.date === date && matchesQuery && matchesClass;
  }), [records, date, reportQuery, reportClass]);

  function exportDailyRecords() {
    const ok = downloadCsv('Rekap_Presensi_Digital_' + date + '.csv', filteredRecords.map((item) => ({
      tanggal: item.date,
      waktu: formatTime(item.timestamp),
      jenis: item.personType,
      nama: item.personName,
      nis_username: item.nis || '',
      kelas: item.className || '',
      status: item.status,
      kegiatan: item.action,
      metode: item.channel,
      catatan: item.detail,
      petugas: item.actor || '',
      latitude: item.latitude ?? '',
      longitude: item.longitude ?? '',
      jarak_meter: item.distanceMeters ?? ''
    })));
    setNotice(ok ? 'File rekap presensi berhasil diunduh.' : 'Belum ada baris presensi untuk diekspor.');
  }

  function exportERaporSummary() {
    const byStudent = new Map();
    records.filter((item) => item.date === date && item.personType === 'SISWA' && item.action !== 'DINAS LUAR').forEach((item) => {
      const current = byStudent.get(String(item.personId)) || {
        studentId: item.personId,
        classId: item.classId || '',
        academicYear: '2026/2027',
        semester: 'GANJIL',
        sakitDays: 0,
        izinDays: 0,
        alphaDays: 0
      };
      if (item.status === 'SAKIT') current.sakitDays += 1;
      if (item.status === 'IZIN') current.izinDays += 1;
      if (item.status === 'ALPA') current.alphaDays += 1;
      byStudent.set(String(item.personId), current);
    });
    const ok = downloadCsv('Format_Absensi_eRapor_' + date + '.csv', Array.from(byStudent.values()));
    setNotice(ok
      ? 'CSV ringkasan dibuat sesuai kolom Absensi e-Rapor (Sakit, Izin, Alfa). Belum dikirim otomatis ke GAS.'
      : 'Belum ada data Sakit/Izin/Alpa untuk diekspor ke format e-Rapor.');
  }

  const selectedDateRecords = records.filter((item) => item.date === date);
  const studentToday = selectedDateRecords.filter((item) => item.personType === 'SISWA');
  const teacherToday = selectedDateRecords.filter((item) => item.personType === 'GURU');
  const qrExpiredText = secondsRemaining + ' detik lagi';

  return (
    <div className="attendance-premium mx-auto w-full max-w-7xl space-y-5 pb-10">
      <style>{"\n.attendance-premium{--att-navy:#122f53;--att-blue:#24558d;--att-gold:#e8a317;--att-mint:#42c7a5;position:relative;color:#172338}\n.attendance-premium .attendance-hero{position:relative;isolation:isolate;overflow:hidden;min-height:218px;border:1px solid rgba(255,255,255,.12);border-radius:28px;padding:clamp(22px,3.5vw,36px);color:#fff;background:radial-gradient(circle at 82% 12%,rgba(64,138,205,.42),transparent 28%),linear-gradient(118deg,#102743 0%,#153d68 53%,#1c4b7c 100%);box-shadow:0 22px 55px -32px rgba(10,35,65,.65)}\n.attendance-premium .attendance-hero:before{content:\"\";position:absolute;inset:0;z-index:-1;opacity:.2;background-image:linear-gradient(rgba(255,255,255,.14) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.14) 1px,transparent 1px);background-size:34px 34px;mask-image:linear-gradient(110deg,black,transparent 78%)}\n.attendance-premium .attendance-hero-orbit{position:absolute;z-index:-1;width:300px;height:300px;right:10%;top:-175px;border:1px solid rgba(255,255,255,.17);border-radius:50%;box-shadow:0 0 0 28px rgba(255,255,255,.035),0 0 0 58px rgba(255,255,255,.025)}\n.attendance-premium .attendance-hero-orbit:after{content:\"\";position:absolute;width:14px;height:14px;right:28px;bottom:45px;border-radius:50%;background:#f0bb49;box-shadow:0 0 28px 8px rgba(232,163,23,.25)}\n.attendance-premium .attendance-hero-content{position:relative;display:flex;align-items:center;justify-content:space-between;gap:28px}\n.attendance-premium .attendance-eyebrow{display:flex;align-items:center;gap:9px;color:#c8d8ea;font-size:10px;font-weight:800;letter-spacing:.18em}\n.attendance-premium .attendance-live-dot{width:8px;height:8px;border-radius:50%;background:#45d6a9;box-shadow:0 0 0 5px rgba(69,214,169,.12);animation:attendancePulse 2s infinite}\n.attendance-premium .attendance-hero h1{margin-top:14px;color:#fff;font-size:clamp(27px,3.5vw,38px);font-weight:800;letter-spacing:-.045em;line-height:1.08}\n.attendance-premium .attendance-hero-copy{max-width:610px;margin-top:10px;color:rgba(232,241,250,.78);font-size:13px;line-height:1.7}\n.attendance-premium .attendance-hero-tags{display:flex;flex-wrap:wrap;gap:8px;margin-top:18px}\n.attendance-premium .attendance-hero-tag{display:inline-flex;align-items:center;gap:7px;border:1px solid rgba(255,255,255,.15);border-radius:999px;padding:7px 11px;background:rgba(255,255,255,.07);color:#e4edf7;font-size:10px;font-weight:650;backdrop-filter:blur(8px)}\n.attendance-premium .attendance-preview-chip{display:inline-flex;align-items:center;gap:6px;border:1px solid rgba(246,194,88,.36);border-radius:999px;padding:6px 10px;background:rgba(232,163,23,.14);color:#ffdc92;font-size:10px;font-weight:800;letter-spacing:.06em}\n.attendance-premium .attendance-clock-panel{min-width:190px;border:1px solid rgba(255,255,255,.17);border-radius:20px;padding:17px 19px;background:rgba(255,255,255,.085);box-shadow:inset 0 1px 0 rgba(255,255,255,.08);backdrop-filter:blur(14px)}\n.attendance-premium .attendance-clock-label{color:#b9cbe0;font-size:9px;font-weight:800;letter-spacing:.16em}\n.attendance-premium .attendance-clock-value{margin-top:5px;color:white;font-size:32px;font-weight:800;letter-spacing:-.05em;font-variant-numeric:tabular-nums}\n.attendance-premium .attendance-clock-date{margin-top:2px;color:#d4e1ef;font-size:11px}\n.attendance-premium .attendance-toolbar{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:14px}\n.attendance-premium .attendance-date-control{display:flex;min-height:42px;align-items:center;gap:9px;border:1px solid #e2e9f0;border-radius:13px;background:#fff;padding:0 13px;color:#244d77;box-shadow:0 4px 14px rgba(25,48,74,.04)}\n.attendance-premium .attendance-date-control input{min-width:0;background:transparent;color:#25364b;font-size:12px;outline:none}\n.attendance-premium .attendance-refresh{min-height:42px!important;border-radius:13px!important;padding-inline:14px!important;background:#fff!important;border-color:#dce5ee!important;box-shadow:0 4px 14px rgba(25,48,74,.04)}\n.attendance-premium .attendance-mode-banner{border:1px solid #f2dba7;border-radius:16px;background:linear-gradient(100deg,#fff9eb,#fffdf7);box-shadow:0 8px 22px -18px rgba(120,81,11,.25)}\n.attendance-premium .attendance-tabs{display:flex;gap:5px;overflow-x:auto;border:1px solid #e2eaf2;border-radius:17px;background:rgba(255,255,255,.85);padding:6px;box-shadow:0 8px 25px -22px rgba(26,54,84,.35);scrollbar-width:thin}\n.attendance-premium .attendance-tab{position:relative;min-height:43px;border:1px solid transparent;border-radius:12px;padding:0 13px;color:#6d7d90;font-size:11px;font-weight:750;transition:color .22s ease,background .22s ease,box-shadow .22s ease,transform .22s ease}\n.attendance-premium .attendance-tab:hover{transform:translateY(-1px);background:#f4f7fb;color:#244e7b}\n.attendance-premium .attendance-tab.is-active{border-color:#dce8f5;background:linear-gradient(180deg,#fff,#f0f6fd);color:#164574;box-shadow:0 5px 14px rgba(25,68,112,.1)}\n.attendance-premium .attendance-tab.is-active:after{content:\"\";position:absolute;bottom:3px;left:14px;right:14px;height:2px;border-radius:9px;background:linear-gradient(90deg,#e8a317,#f4c45d)}\n.attendance-premium .attendance-panel{position:relative;overflow:hidden;border:1px solid #e5ebf1;border-radius:21px;background:linear-gradient(180deg,#fff 0%,#fdfefe 100%);box-shadow:0 10px 28px -24px rgba(18,47,83,.34);transition:transform .25s ease,box-shadow .25s ease,border-color .25s ease}\n.attendance-premium .attendance-panel:before{content:\"\";position:absolute;top:0;left:20px;right:20px;height:2px;border-radius:0 0 4px 4px;background:linear-gradient(90deg,rgba(232,163,23,0),rgba(232,163,23,.62),rgba(36,85,141,.12),transparent);opacity:.8}\n.attendance-premium .attendance-panel:hover{transform:translateY(-2px);border-color:#d7e3ef;box-shadow:0 16px 34px -25px rgba(18,47,83,.42)}\n.attendance-premium .attendance-panel-head{border-color:#edf1f5!important;padding:19px 21px!important}\n.attendance-premium .attendance-panel-head h2{font-size:13px!important;letter-spacing:-.01em}\n.attendance-premium .attendance-panel-body{padding:19px 21px!important}\n.attendance-premium .attendance-metric{position:relative;overflow:hidden;border:1px solid #e4ebf2;border-radius:19px;background:linear-gradient(145deg,#fff 0%,#f9fbfd 100%);padding:17px;box-shadow:0 10px 26px -24px rgba(18,47,83,.45);transition:transform .25s ease,box-shadow .25s ease,border-color .25s ease}\n.attendance-premium .attendance-metric:after{content:\"\";position:absolute;right:-25px;bottom:-39px;width:110px;height:110px;border-radius:50%;background:radial-gradient(circle,rgba(48,110,171,.075),transparent 70%);pointer-events:none}\n.attendance-premium .attendance-metric:hover{transform:translateY(-3px);border-color:#d2dfec;box-shadow:0 16px 27px -22px rgba(18,47,83,.5)}\n.attendance-premium .attendance-metric-icon{border:1px solid rgba(30,80,130,.07);border-radius:13px;padding:10px;box-shadow:inset 0 1px 0 rgba(255,255,255,.8)}\n.attendance-premium .attendance-metric-value{font-size:29px!important;letter-spacing:-.055em}\n.attendance-premium .attendance-qr-frame{position:relative;display:inline-flex;align-items:center;justify-content:center;border:1px solid #dbe5ef;border-radius:25px;padding:13px;background:linear-gradient(145deg,#fff,#f6f9fc);box-shadow:0 16px 34px -24px rgba(17,54,91,.48),inset 0 0 0 5px #fff}\n.attendance-premium .attendance-qr-frame:before{content:\"\";position:absolute;inset:-5px;border:1px solid rgba(232,163,23,.36);border-radius:29px;animation:attendanceQrGlow 3.2s ease-in-out infinite}\n.attendance-premium .attendance-qr-frame svg{display:block;border-radius:10px}\n.attendance-premium .attendance-qr-status{display:inline-flex;align-items:center;gap:7px;border-radius:999px;background:#eaf8f2;padding:6px 10px;color:#14734f;font-size:10px;font-weight:800}\n.attendance-premium .attendance-qr-status:before{content:\"\";width:6px;height:6px;border-radius:50%;background:#23b781;box-shadow:0 0 0 4px rgba(35,183,129,.12)}\n.attendance-premium button:focus-visible,.attendance-premium input:focus-visible,.attendance-premium select:focus-visible,.attendance-premium textarea:focus-visible{outline:3px solid rgba(50,117,184,.24);outline-offset:2px}\n.attendance-premium .attendance-panel table thead{background:#f5f8fb}\n.attendance-premium .attendance-panel table th{font-size:10px;letter-spacing:.07em}\n.attendance-premium .attendance-panel table tbody tr{transition:background .18s ease}\n.attendance-premium .attendance-panel table tbody tr:hover{background:#f7fafd}\n@keyframes attendancePulse{0%,100%{box-shadow:0 0 0 4px rgba(69,214,169,.12)}50%{box-shadow:0 0 0 8px rgba(69,214,169,0)}}\n@keyframes attendanceQrGlow{0%,100%{opacity:.38;transform:scale(1)}50%{opacity:.9;transform:scale(1.012)}}\n@media(max-width:640px){.attendance-premium .attendance-hero{min-height:0;border-radius:22px;padding:21px}.attendance-premium .attendance-hero-content{align-items:flex-start;flex-direction:column;gap:18px}.attendance-premium .attendance-clock-panel{display:flex;align-items:center;justify-content:space-between;gap:14px;width:100%;min-width:0;padding:12px 14px}.attendance-premium .attendance-clock-value{margin:0;font-size:25px}.attendance-premium .attendance-clock-label{max-width:76px}.attendance-premium .attendance-hero-tags{gap:6px}.attendance-premium .attendance-hero-tag{padding:6px 9px}.attendance-premium .attendance-toolbar{align-items:stretch}.attendance-premium .attendance-date-control{flex:1;min-width:0;padding-inline:10px}.attendance-premium .attendance-date-control input{width:100%;font-size:11px}.attendance-premium .attendance-refresh{padding-inline:10px!important}.attendance-premium .attendance-panel{border-radius:18px}.attendance-premium .attendance-panel-head{padding:16px!important}.attendance-premium .attendance-panel-body{padding:16px!important}.attendance-premium .attendance-metric{padding:14px}.attendance-premium .attendance-metric-value{font-size:25px!important}.attendance-premium .attendance-tab{min-height:41px;padding-inline:11px}}\n@media(prefers-reduced-motion:reduce){.attendance-premium *,.attendance-premium *:before,.attendance-premium *:after{scroll-behavior:auto!important;animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}}\n"}</style>
      <header className="attendance-hero" data-premium-reveal>
        <div className="attendance-hero-orbit" aria-hidden="true"/>
        <div className="attendance-hero-content">
          <div className="min-w-0">
            <div className="attendance-eyebrow"><span className="attendance-live-dot"/><span>SMK TUTWURI HANDAYANI</span><span className="hidden text-white/35 sm:inline">/</span><span className="hidden sm:inline">DIGITAL CAMPUS</span></div>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <h1>Presensi Digital</h1>
              <span className="attendance-preview-chip"><ShieldCheck size={12}/> PREVIEW</span>
            </div>
            <p className="attendance-hero-copy">Satu pusat kendali kehadiran siswa dan guru. Pantau presensi sekolah, pembelajaran, kegiatan PKL, hingga dinas luar dalam satu alur.</p>
            <div className="attendance-hero-tags">
              <span className="attendance-hero-tag"><QrCode size={13}/> QR Dinamis</span>
              <span className="attendance-hero-tag"><MapPin size={13}/> Validasi GPS</span>
              <span className="attendance-hero-tag"><ShieldCheck size={13}/> Kontrol Kehadiran</span>
            </div>
          </div>
          <div className="attendance-clock-panel">
            <div>
              <p className="attendance-clock-label">WAKTU SEKARANG</p>
              <p className="attendance-clock-value">{new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(clock))}</p>
            </div>
            <p className="attendance-clock-date">{formatDate(date)}</p>
          </div>
        </div>
      </header>
      <div className="attendance-toolbar" data-premium-reveal>
        <label className="attendance-date-control">
          <CalendarDays size={15}/>
          <span className="sr-only">Tanggal presensi</span>
          <input type="date" value={date} onChange={(event) => setDate(event.target.value)}/>
        </label>
        <button type="button" onClick={reloadMaster} disabled={masterLoading} className="button-secondary attendance-refresh inline-flex items-center gap-2"><RefreshCw size={15} className={masterLoading ? 'animate-spin' : ''}/>Muat master</button>
      </div>

      <div className="attendance-mode-banner rounded-2xl border border-amber-200 bg-amber-50/80 p-4">
        <div className="flex items-start gap-3">
          <ShieldCheck size={20} className="mt-0.5 shrink-0 text-amber-800"/>
          <div>
            <p className="text-sm font-semibold text-amber-950">Mode preview — tidak menyimpan presensi ke server</p>
            <p className="mt-1 text-xs leading-5 text-amber-900">
              Master siswa, kelas, guru, mapel, dan penugasan hanya dibaca. Catatan presensi, koordinat, selfie, QR, serta jurnal PKL yang dicoba di halaman ini hanya berada di memori browser dan hilang saat halaman dimuat ulang. Validasi server-side, tanda tangan QR, penyimpanan foto, dan sinkronisasi GAS belum aktif.
            </p>
          </div>
        </div>
      </div>

      {masterError && (
        <div role="status" className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-700">
          {demoMode ? 'Master SIAKAD tidak berhasil dibaca. ' : ''}
          {masterError} {demoMode ? 'Saat ini digunakan 86 siswa dan 24 guru contoh untuk demonstrasi, bukan data nyata.' : ''}
        </div>
      )}

      {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs leading-5 text-rose-700"><AlertCircle size={16} className="mt-0.5 shrink-0"/>{error}<button type="button" className="ml-auto" onClick={() => setError('')} aria-label="Tutup pesan"><XCircle size={15}/></button></div>}
      {notice && <div role="status" className="flex items-start gap-2 rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-2.5 text-xs leading-5 text-emerald-800"><CheckCircle2 size={16} className="mt-0.5 shrink-0"/>{notice}<button type="button" className="ml-auto" onClick={() => setNotice('')} aria-label="Tutup pemberitahuan"><XCircle size={15}/></button></div>}

      <div className="attendance-tabs flex gap-1 overflow-x-auto rounded-xl border border-line bg-slate-100 p-1" role="tablist" aria-label="Modul Presensi Digital">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <button key={item.id} type="button" role="tab" aria-selected={module === item.id} onClick={() => setModule(item.id)}
              className={'attendance-tab inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg px-3 text-xs font-semibold transition ' + (module === item.id ? 'is-active bg-white text-brand-800 shadow-sm' : 'text-slate-500 hover:text-ink')}>
              <Icon size={15}/>{item.label}
            </button>
          );
        })}
      </div>

      {module === 'overview' && (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Metric label="Siswa aktif" value={students.length} helper={demoMode ? 'Data contoh untuk uji coba' : 'Master SIAKAD · baca saja'} icon={Users}/>
            <Metric label="Guru aktif" value={teachers.length} helper="Pengguna ber-role pendidik" icon={GraduationCap} tone="violet"/>
            <Metric label="Presensi tercatat" value={selectedDateRecords.length} helper="Pada sesi preview tanggal ini" icon={BadgeCheck} tone="green"/>
            <Metric label="Perlu tindak lanjut" value={selectedDateRecords.filter((item) => item.status !== 'HADIR').length} helper="Sakit, izin, alpa, atau terlambat" icon={AlertCircle} tone="amber"/>
          </div>

          <div className="grid gap-4 xl:grid-cols-[1.15fr_.85fr]">
            <SectionCard title="Ringkasan presensi hari ini" description={formatDate(date) + ' · seluruh kegiatan'}>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl bg-emerald-50 p-3"><p className="text-[10px] font-semibold text-emerald-700">Hadir</p><p className="mt-1 text-xl font-bold tabular-nums text-emerald-800">{presentCount}</p></div>
                <div className="rounded-xl bg-amber-50 p-3"><p className="text-[10px] font-semibold text-amber-700">Sakit / Izin / Alpa</p><p className="mt-1 text-xl font-bold tabular-nums text-amber-800">{absentCount}</p></div>
                <div className="rounded-xl bg-orange-50 p-3"><p className="text-[10px] font-semibold text-orange-700">Terlambat</p><p className="mt-1 text-xl font-bold tabular-nums text-orange-800">{lateCount}</p></div>
                <div className="rounded-xl bg-brand-50 p-3"><p className="text-[10px] font-semibold text-brand-700">Jurnal PKL</p><p className="mt-1 text-xl font-bold tabular-nums text-brand-800">{journalEntries.filter((item) => item.date === date).length}</p></div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={() => setModule('school')} className="button-primary inline-flex items-center gap-2"><QrCode size={15}/>Buka presensi sekolah</button>
                <button type="button" onClick={() => setModule('pkl')} className="button-secondary inline-flex items-center gap-2"><Compass size={15}/>Presensi PKL</button>
              </div>
            </SectionCard>
            <SectionCard title="Metode validasi" description="Lapisan yang dipakai tiap skema presensi">
              <div className="space-y-3 text-xs">
                <div className="flex items-start gap-3"><span className="rounded-lg bg-brand-50 p-2 text-brand-700"><QrCode size={16}/></span><div><p className="font-semibold text-ink">QR dinamis + GPS</p><p className="mt-0.5 leading-5 text-muted">QR berganti setiap 15 detik dan diperiksa terhadap sesi serta geofence sekolah.</p></div></div>
                <div className="flex items-start gap-3"><span className="rounded-lg bg-violet-50 p-2 text-violet-700"><Camera size={16}/></span><div><p className="font-semibold text-ink">PKL: GPS mitra + selfie</p><p className="mt-0.5 leading-5 text-muted">Lokasi dibatasi pada titik perusahaan dan foto menjadi bukti presensi dalam simulasi.</p></div></div>
                <div className="flex items-start gap-3"><span className="rounded-lg bg-amber-50 p-2 text-amber-700"><UserCheck size={16}/></span><div><p className="font-semibold text-ink">Petugas piket</p><p className="mt-0.5 leading-5 text-muted">Input manual dengan identitas petugas dan alasan pencatatan.</p></div></div>
              </div>
            </SectionCard>
          </div>

          <SectionCard title="Status integrasi data" description="Kondisi modul terkait pada basis kode saat ini">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {[
                ['Data siswa, kelas, guru', demoMode ? 'Data contoh' : 'Baca master aktif', 'green'],
                ['Jadwal KBM / praktik', assignments.length ? 'Penugasan tersedia' : 'Jadwal rinci belum terhubung', 'amber'],
                ['Dapodik / GTK', 'Belum ada konektor aktif', 'amber'],
                ['e-Rapor / jurnal guru', 'CSV siap diuji · belum sinkron otomatis', 'amber']
              ].map(([label, value, tone]) => <div key={label} className="rounded-xl border border-line p-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted">{label}</p><p className={'mt-2 text-xs font-semibold ' + (tone === 'green' ? 'text-emerald-700' : 'text-amber-700')}>{value}</p></div>)}
            </div>
          </SectionCard>
        </div>
      )}

      {module === 'school' && (
        <div className="grid gap-4 xl:grid-cols-2">
          <SectionCard title="Buka QR presensi sekolah" description="Admin dapat menampilkan QR dinamis Guru/Pegawai maupun Siswa untuk presensi masuk dan pulang.">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block"><span className="form-label">Untuk siapa</span><select value={schoolQrTarget} onChange={(event) => setSchoolQrTarget(event.target.value)} className="field-control"><option value="SISWA">Siswa</option><option value="GURU">Guru & Pegawai</option></select></label>
              <label className="block"><span className="form-label">Jenis presensi</span><select value={schoolQrAction} onChange={(event) => setSchoolQrAction(event.target.value)} className="field-control"><option value="MASUK">Masuk</option><option value="PULANG">Pulang</option></select></label>
            </div>
            <div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={() => openQrSession(schoolQrTarget, schoolQrAction)} className="button-primary inline-flex items-center gap-2"><QrCode size={16}/>Tampilkan QR dinamis</button><button type="button" onClick={() => { setQrSession(null); setScanValue(''); }} className="button-secondary">Akhiri sesi</button></div>
            <div className="mt-4 rounded-xl bg-canvas p-3 text-xs leading-5 text-muted"><p className="font-semibold text-ink">Aturan yang digunakan</p><p className="mt-1">QR berputar tiap {QR_ROTATION_SECONDS} detik · validasi sesi · identitas dari akun login · satu akun tidak boleh memakai sesi yang sama dua kali.</p></div>
          </SectionCard>

          <SectionCard title="QR aktif" description="Siswa/pegawai memindai QR dengan akun masing-masing. Salin kode hanya untuk simulasi pada perangkat yang sama.">
            {qrSession && qrSession.target !== 'MAPEL' ? (
              <div className="flex flex-col items-center text-center">
                <div className="attendance-qr-frame"><QRCodeSVG value={activeQrValue} size={220} level="M" title="QR presensi dinamis preview"/></div>
                <p className="mt-3 text-sm font-semibold text-ink">Presensi {qrSession.target === 'GURU' ? 'Pegawai' : 'Siswa'} · {qrSession.action === 'MASUK' ? 'Masuk' : 'Pulang'}</p>
                <p className="mt-1 text-xs text-muted">Berubah dalam <strong className="tabular-nums text-brand-700">{qrExpiredText}</strong></p>
                <div className="mt-3 w-full rounded-lg bg-canvas p-2 text-left"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Kode sesi</p><code className="mt-1 block break-all text-[10px] text-ink">{activeQrValue}</code></div>
                <button type="button" onClick={() => navigator.clipboard?.writeText(activeQrValue).then(() => setNotice('Isi QR disalin. Tempel pada kolom hasil scan.')).catch(() => setError('Clipboard tidak tersedia.'))} className="button-secondary mt-3 inline-flex items-center gap-2"><Download size={14}/>Salin isi QR</button>
              </div>
            ) : <div className="rounded-xl bg-canvas px-4 py-12 text-center"><QrCode size={26} className="mx-auto text-slate-300"/><p className="mt-2 text-sm font-semibold text-ink">Belum ada QR aktif</p><p className="mt-1 text-xs text-muted">Buka sesi untuk menampilkan QR yang berganti otomatis.</p></div>}
          </SectionCard>

          <SectionCard title="Simulasi scan siswa / guru" description="Untuk simulasi Admin, masukkan hasil pindai QR. Presensi reguler dilakukan dari akun pribadi tanpa GPS.">
            {qrSession && qrSession.target !== 'MAPEL' ? (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  {qrSession.target === 'GURU' ? (
                    <label className="block sm:col-span-2"><span className="form-label">Identitas guru</span><select value={selectedTeacher} onChange={(event) => setSelectedTeacher(event.target.value)} className="field-control">{teachers.map((item) => <option key={item.userId} value={item.userId}>{item.fullName}</option>)}</select></label>
                  ) : (
                    <label className="block sm:col-span-2"><span className="form-label">Identitas siswa pada perangkat pemindai</span><select value={selectedStudent} onChange={(event) => setSelectedStudent(event.target.value)} className="field-control">{students.map((item) => <option key={item.studentId} value={item.studentId}>{item.fullName} · {item.nis || 'Tanpa NIS'}</option>)}</select></label>
                  )}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => { setScannerStatus(''); setScanCameraOpen(true); }} className="button-secondary inline-flex min-h-10 items-center gap-2"><Camera size={15}/>Pindai dengan kamera</button>
                  {scanCameraOpen && <button type="button" onClick={() => setScanCameraOpen(false)} className="button-secondary min-h-10">Tutup kamera</button>}
                </div>
                {scanCameraOpen && <div className="mt-3 rounded-xl border border-line bg-slate-950 p-2">
                  <video ref={scanVideoRef} autoPlay playsInline muted className="max-h-64 w-full rounded-lg object-cover"/>
                  <p className="mt-2 text-center text-[10px] leading-5 text-white/80">{scannerStatus || 'Menyiapkan kamera…'}</p>
                </div>}
                {!scanCameraOpen && scannerStatus && <p role="status" className="mt-2 text-[10px] leading-5 text-muted">{scannerStatus}</p>}
                <label className="mt-3 block"><span className="form-label">Isi QR hasil scan</span><textarea rows={3} value={scanValue} onChange={(event) => setScanValue(event.target.value)} className="field-control font-mono text-[11px]" placeholder="Tempel data hasil scan QR dinamis di sini"/></label>
                {scanError && <p role="alert" className="mt-2 rounded-lg bg-rose-50 p-2 text-xs text-rose-700">{scanError}</p>}
                <button type="button" onClick={saveQrAttendance} disabled={scanBusy || !scanValue.trim()} className="button-primary mt-3 inline-flex min-h-10 items-center gap-2 disabled:opacity-50">{scanBusy ? <RefreshCw size={15} className="animate-spin"/> : <Check size={15}/>}Validasi GPS & catat presensi</button>
              </>
            ) : <p className="rounded-xl bg-canvas p-4 text-xs leading-5 text-muted">Buka sesi QR sekolah terlebih dahulu. Untuk presensi per mata pelajaran, gunakan tab Per Mata Pelajaran.</p>}
          </SectionCard>

          <SectionCard title="Lokasi sekolah" description="Ambil titik dari HP saat berada di gerbang/area sekolah. Koordinat hanya tersimpan di memori preview.">
            <div className="flex flex-wrap items-center gap-2"><button type="button" disabled={locationBusy} onClick={() => captureLocation('titik sekolah').catch(() => {})} className="button-secondary inline-flex min-h-10 items-center gap-2"><LocateFixed size={15}/>{locationBusy ? 'Membaca GPS…' : 'Ambil GPS perangkat'}</button><button type="button" disabled={!lastPosition} onClick={configureSchoolFence} className="button-primary inline-flex min-h-10 items-center gap-2">Jadikan titik sekolah</button></div>
            {schoolFence ? <div className="mt-3 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800"><p className="font-semibold">Geofence aktif untuk preview</p><p className="mt-1 tabular-nums">{schoolFence.latitude.toFixed(6)}, {schoolFence.longitude.toFixed(6)} · radius {schoolRadius} m</p></div> : <p className="mt-3 text-xs text-muted">Belum ada titik sekolah yang ditetapkan.</p>}
            {lastPosition && <p className="mt-2 text-[10px] text-muted">GPS terakhir: {lastPosition.latitude.toFixed(6)}, {lastPosition.longitude.toFixed(6)} · akurasi ±{Math.round(lastPosition.accuracy)} m</p>}
          </SectionCard>
        </div>
      )}

      {module === 'lesson' && (
        <div className="grid gap-4 xl:grid-cols-2">
          <SectionCard title="Presensi per mata pelajaran / praktik bengkel" description="Guru membuka sesi sesuai penugasan. Siswa memindai QR pada jam pelajaran atau praktik.">
            <label className="block"><span className="form-label">Penugasan kelas · mapel · guru</span><select value={selectedAssignment} onChange={(event) => setSelectedAssignment(event.target.value)} className="field-control">{assignmentChoices.map((item) => <option key={item.assignmentId} value={item.assignmentId}>{item.className} · {item.subjectName} · {item.teacherName}</option>)}</select></label>
            {assignmentRecord && <div className="mt-3 grid gap-2 rounded-xl bg-canvas p-3 text-xs sm:grid-cols-3"><div><p className="text-[10px] text-muted">Kelas</p><p className="mt-1 font-semibold text-ink">{assignmentRecord.className}</p></div><div><p className="text-[10px] text-muted">Mapel</p><p className="mt-1 font-semibold text-ink">{assignmentRecord.subjectName}</p></div><div><p className="text-[10px] text-muted">Guru</p><p className="mt-1 font-semibold text-ink">{assignmentRecord.teacherName}</p></div></div>}
            <div className="mt-4 flex flex-wrap gap-2"><button type="button" disabled={!assignmentRecord} onClick={() => openQrSession('MAPEL', 'HADIR', assignmentRecord?.classId, { subjectId: assignmentRecord?.subjectId, subjectName: assignmentRecord?.subjectName, className: assignmentRecord?.className, teacherName: assignmentRecord?.teacherName })} className="button-primary inline-flex min-h-10 items-center gap-2"><QrCode size={15}/>Buka QR sesi pelajaran</button><button type="button" onClick={() => setQrSession(null)} className="button-secondary">Akhiri sesi</button></div>
            {!assignments.length && <p className="mt-3 rounded-lg border border-amber-100 bg-amber-50 p-3 text-xs leading-5 text-amber-800">Data penugasan belum tersedia. Sesi mapel tidak dapat dibuat sampai penugasan kelas dan guru dibaca dari master.</p>}
            <p className="mt-3 text-[11px] leading-5 text-muted">Jadwal blok, jam ke-berapa, ruang, dan status praktik perlu diambil dari modul Jadwal KBM yang belum memiliki kontrak API terstruktur pada GAS saat ini.</p>
          </SectionCard>

          <SectionCard title="QR sesi pelajaran" description="QR berisi identitas sesi dan penugasan. Perubahan token tiap 15 detik.">
            {qrSession?.target === 'MAPEL' ? (
              <div className="flex flex-col items-center text-center">
                <div className="attendance-qr-frame"><QRCodeSVG value={activeQrValue} size={220} level="M" title="QR sesi mata pelajaran preview"/></div>
                <p className="mt-3 text-sm font-semibold text-ink">{qrSession.className} · {qrSession.subjectName}</p>
                <p className="mt-1 text-xs text-muted">Guru: {qrSession.teacherName} · QR berganti dalam {qrExpiredText}</p>
              </div>
            ) : <div className="rounded-xl bg-canvas px-4 py-12 text-center"><QrCode size={26} className="mx-auto text-slate-300"/><p className="mt-2 text-sm font-semibold text-ink">Sesi belum dibuka</p><p className="mt-1 text-xs text-muted">Pilih penugasan, lalu buka QR sesi pelajaran.</p></div>}
          </SectionCard>

          <SectionCard title="Simulasi pemindaian siswa" description="Daftar siswa dibatasi otomatis ke kelas yang sedang menjalankan sesi.">
            {qrSession?.target === 'MAPEL' ? (
              <>
                <label className="block"><span className="form-label">Siswa</span><select value={selectedStudent} onChange={(event) => setSelectedStudent(event.target.value)} className="field-control">{students.filter((item) => String(item.classId) === String(qrSession.classId)).map((item) => <option key={item.studentId} value={item.studentId}>{item.fullName} · {item.nis || 'Tanpa NIS'}</option>)}</select></label>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => { setScannerStatus(''); setScanCameraOpen(true); }} className="button-secondary inline-flex min-h-10 items-center gap-2"><Camera size={15}/>Pindai dengan kamera</button>
                  {scanCameraOpen && <button type="button" onClick={() => setScanCameraOpen(false)} className="button-secondary min-h-10">Tutup kamera</button>}
                </div>
                {scanCameraOpen && <div className="mt-3 rounded-xl border border-line bg-slate-950 p-2">
                  <video ref={scanVideoRef} autoPlay playsInline muted className="max-h-64 w-full rounded-lg object-cover"/>
                  <p className="mt-2 text-center text-[10px] leading-5 text-white/80">{scannerStatus || 'Menyiapkan kamera…'}</p>
                </div>}
                {!scanCameraOpen && scannerStatus && <p role="status" className="mt-2 text-[10px] leading-5 text-muted">{scannerStatus}</p>}
                <label className="mt-3 block"><span className="form-label">Isi QR hasil scan</span><textarea rows={3} value={scanValue} onChange={(event) => setScanValue(event.target.value)} className="field-control font-mono text-[11px]" placeholder="Tempel data hasil scan QR dari layar guru"/></label>
                {scanError && <p role="alert" className="mt-2 rounded-lg bg-rose-50 p-2 text-xs text-rose-700">{scanError}</p>}
                <button type="button" onClick={saveQrAttendance} disabled={scanBusy || !scanValue.trim()} className="button-primary mt-3 inline-flex min-h-10 items-center gap-2 disabled:opacity-50">{scanBusy ? <RefreshCw size={15} className="animate-spin"/> : <Check size={15}/>}Validasi GPS & catat kehadiran</button>
              </>
            ) : <p className="rounded-xl bg-canvas p-4 text-xs leading-5 text-muted">Belum ada sesi mapel yang aktif.</p>}
          </SectionCard>

          <SectionCard title="Presensi sesi mata pelajaran" description="Catatan QR mapel tersimpan dalam daftar preview dan dapat diekspor.">
            <div className="max-h-72 space-y-2 overflow-y-auto">
              {records.filter((item) => item.channel === 'QR MAPEL' && item.date === date).length ? records.filter((item) => item.channel === 'QR MAPEL + GPS' && item.date === date).map((item) => <div key={item.id} className="flex items-center justify-between gap-3 rounded-lg bg-canvas p-3"><div className="min-w-0"><p className="truncate text-xs font-semibold text-ink">{item.personName}</p><p className="mt-1 truncate text-[10px] text-muted">{item.className} · {item.detail}</p></div><div className="shrink-0 text-right"><StatusPill status={item.status}/><p className="mt-1 text-[10px] text-muted">{formatTime(item.timestamp)}</p></div></div>) : <p className="py-7 text-center text-xs text-muted">Belum ada presensi mapel pada tanggal ini.</p>}
            </div>
          </SectionCard>
        </div>
      )}

      {module === 'pkl' && (
        <div className="grid gap-4 xl:grid-cols-2">
          <SectionCard title="Lokasi mitra industri / bengkel" description="Set titik geofence dari perangkat yang berada di lokasi perusahaan.">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block sm:col-span-2"><span className="form-label">Nama mitra / perusahaan</span><input value={partnerName} onChange={(event) => setPartnerName(event.target.value)} className="field-control" placeholder="Contoh: Nama perusahaan tempat PKL"/></label>
              <label className="block sm:col-span-2"><span className="form-label">Alamat (opsional)</span><input value={partnerAddress} onChange={(event) => setPartnerAddress(event.target.value)} className="field-control" placeholder="Alamat lokasi PKL"/></label>
              <label className="block"><span className="form-label">Radius geofence (meter)</span><input type="number" min="20" max="1000" value={partnerRadius} onChange={(event) => setPartnerRadius(Number(event.target.value))} className="field-control"/></label>
            </div>
            <div className="mt-3 flex flex-wrap gap-2"><button type="button" disabled={locationBusy} onClick={() => captureLocation('lokasi mitra PKL').catch(() => {})} className="button-secondary inline-flex min-h-10 items-center gap-2"><LocateFixed size={15}/>Ambil GPS di mitra</button><button type="button" disabled={!lastPosition || !partnerName.trim()} onClick={configurePartnerFence} className="button-primary inline-flex min-h-10 items-center gap-2">Simpan titik mitra</button></div>
            {partnerFence && <div className="mt-3 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800"><p className="font-semibold">{partnerFence.name}</p><p className="mt-1 tabular-nums">{partnerFence.latitude.toFixed(6)}, {partnerFence.longitude.toFixed(6)} · radius {partnerRadius} m</p></div>}
            <div className="mt-4 border-t border-line pt-3">
              <div className="mb-2 flex items-center justify-between gap-2"><h3 className="text-xs font-bold text-ink">Lokasi mitra tersimpan</h3><span className="text-[10px] text-muted">{readAttendancePreviewStore().pklSites.length} lokasi</span></div>
              {readAttendancePreviewStore().pklSites.length ? <div className="space-y-2">{readAttendancePreviewStore().pklSites.map((site) => <div key={site.name} className="flex items-center gap-2 rounded-lg border border-line p-2"><button type="button" onClick={() => selectPartnerFence(site)} className="min-w-0 flex-1 text-left"><span className="block truncate text-xs font-semibold text-ink">{site.name}</span><span className="mt-1 block truncate text-[10px] text-muted">{site.address || 'Alamat belum diisi'} · radius {site.radius} m</span></button><button type="button" onClick={() => deletePartnerFence(site)} className="icon-button text-rose-700" aria-label={'Hapus lokasi ' + site.name}><Trash2 size={14}/></button></div>)}</div> : <p className="rounded-lg bg-canvas p-3 text-center text-[10px] text-muted">Belum ada lokasi mitra tersimpan.</p>}
            </div>
          </SectionCard>

          <SectionCard title="Presensi siswa PKL" description="Masuk/pulang di lokasi mitra wajib melewati geofence dan melampirkan selfie.">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block sm:col-span-2"><span className="form-label">Siswa peserta PKL · kelas XII</span><select value={pklStudentRecord?.studentId || ''} onChange={(event) => setSelectedPklStudent(event.target.value)} className="field-control" disabled={!pklStudents.length}><option value="" disabled>{pklStudents.length ? 'Pilih siswa kelas XII' : 'Belum ada data siswa kelas XII'}</option>{pklStudents.map((item) => <option key={item.studentId} value={item.studentId}>{item.fullName} · {item.nis || 'Tanpa NIS'} · {classNames[String(item.classId)] || item.className || 'Kelas XII'}</option>)}</select><span className="mt-1 block text-[10px] text-muted">{pklStudents.length ? pklStudents.length + ' siswa kelas XII tersedia untuk PKL.' : 'Daftar PKL hanya menampilkan kelas XII. Periksa master kelas/siswa jika data belum tersedia.'}</span></label>
              <label className="block"><span className="form-label">Jenis presensi</span><select value={pklAction} onChange={(event) => setPklAction(event.target.value)} className="field-control"><option value="MASUK">Masuk</option><option value="PULANG">Pulang</option></select></label>
              <label className="block"><span className="form-label">Durasi kerja (jam)</span><input type="number" min="1" max="16" value={pklHours} onChange={(event) => setPklHours(event.target.value)} className="field-control"/></label>
              <label className="block sm:col-span-2"><span className="form-label">Catatan kegiatan singkat</span><textarea rows={2} value={pklNote} onChange={(event) => setPklNote(event.target.value)} className="field-control" placeholder="Contoh: pemeriksaan sistem rem dan servis berkala"/></label>
            </div>
            <label className="mt-3 flex min-h-24 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-canvas p-3 text-center hover:border-brand-300">
              {pklPhoto ? <img src={pklPhoto} alt="Selfie bukti presensi PKL" className="max-h-36 rounded-lg object-cover"/> : <Camera size={22} className="text-brand-700"/>}
              <span className="text-xs font-semibold text-ink">{pklPhoto ? 'Ganti selfie' : 'Ambil selfie / pilih dari galeri'}</span>
              <span className="text-[10px] text-muted">JPG/PNG/WebP · maksimal 5 MB · hanya preview</span>
              <input type="file" accept="image/*" capture="user" onChange={(event) => handlePhoto(event, 'pkl')} className="sr-only"/>
            </label>
            <button type="button" onClick={recordPklAttendance} disabled={!partnerFence || !pklPhoto || !pklStudentRecord} className="button-primary mt-3 inline-flex min-h-10 items-center gap-2 disabled:opacity-50"><CheckCircle2 size={15}/>Validasi GPS + selfie & catat</button>
            {!partnerFence && <p className="mt-2 text-[10px] text-amber-700">Tentukan titik mitra lebih dahulu.</p>}
          </SectionCard>

          <SectionCard title="Jurnal kegiatan harian PKL" description="Siswa menulis pekerjaan, pembelajaran, dan dokumentasi yang dapat dipantau guru pembimbing.">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block sm:col-span-2"><span className="form-label">Kegiatan / pekerjaan yang dilakukan</span><textarea rows={3} value={journalActivity} onChange={(event) => setJournalActivity(event.target.value)} className="field-control" placeholder="Uraikan pekerjaan hari ini"/></label>
              <label className="block sm:col-span-2"><span className="form-label">Hasil / kompetensi yang dipelajari</span><textarea rows={3} value={journalLearning} onChange={(event) => setJournalLearning(event.target.value)} className="field-control" placeholder="Tuliskan hasil pembelajaran atau kendala"/></label>
            </div>
            <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-line px-3 text-xs font-semibold text-ink"><Camera size={15} className="text-brand-700"/>Tambah foto dokumentasi (opsional)<input type="file" accept="image/*" capture="environment" onChange={(event) => handlePhoto(event, 'journal')} className="sr-only"/></label>
            {journalPhotoName && <p className="mt-2 text-[10px] text-muted">Foto dipilih: {journalPhotoName}</p>}
            <button type="button" onClick={savePklJournal} className="button-primary mt-3 inline-flex min-h-10 items-center gap-2"><FileCheck2 size={15}/>Simpan jurnal preview</button>
            <div className="mt-4 space-y-2">
              {journalEntries.filter((item) => item.date === date).map((item) => <div key={item.id} className="rounded-lg bg-canvas p-3"><p className="text-xs font-semibold text-ink">{item.studentName} · {item.className}</p><p className="mt-1 text-xs text-slate-700">{item.activity}</p><p className="mt-1 text-[10px] text-muted">Hasil: {item.learning}</p></div>)}
              {!journalEntries.some((item) => item.date === date) && <p className="py-4 text-center text-xs text-muted">Belum ada jurnal PKL pada tanggal ini.</p>}
            </div>
          </SectionCard>

          <SectionCard title="Pemantauan pembimbing" description="Pantau presensi GPS + selfie dan jurnal harian siswa kelas XII.">
            <div className="grid grid-cols-2 gap-3"><div className="rounded-xl bg-canvas p-3"><p className="text-[10px] text-muted">Presensi PKL</p><p className="mt-1 text-xl font-bold text-ink">{records.filter((item) => item.channel === 'GPS MITRA + SELFIE' && item.date === date).length}</p></div><div className="rounded-xl bg-canvas p-3"><p className="text-[10px] text-muted">Jurnal</p><p className="mt-1 text-xl font-bold text-ink">{journalEntries.filter((item) => item.date === date).length}</p></div></div>
            <div className="mt-3 space-y-2">{records.filter((item) => item.channel === 'GPS MITRA + SELFIE' && item.date === date).map((item) => <div key={item.id} className="flex items-center justify-between gap-2 rounded-lg border border-line p-3"><div><p className="text-xs font-semibold text-ink">{item.personName}</p><p className="mt-1 text-[10px] text-muted">{item.detail}</p></div><span className="text-[10px] font-semibold text-emerald-700">{item.action}</span></div>)}</div>
          </SectionCard>
        </div>
      )}

      {module === 'dinas' && (
        <div className="grid gap-4 xl:grid-cols-2">
          <SectionCard title="Buka QR presensi dinas luar" description="Admin atau petugas menampilkan QR sesuai agenda. Guru/pegawai memindai menggunakan akun masing-masing.">
            <div className="space-y-3">
              <label className="block"><span className="form-label">Tujuan / lokasi dinas</span><input value={tripDestination} onChange={(event) => setTripDestination(event.target.value)} className="field-control" placeholder="Contoh: kunjungan industri / MGMP"/></label>
              <label className="block"><span className="form-label">Keperluan / agenda</span><textarea value={tripPurpose} onChange={(event) => setTripPurpose(event.target.value)} rows={3} className="field-control" placeholder="Uraikan tugas dinas luar"/></label>
              <div className="flex flex-wrap gap-2"><button type="button" onClick={() => openQrSession('DINAS', 'DINAS', '', { destination: tripDestination.trim(), purpose: tripPurpose.trim() })} disabled={!tripDestination.trim() || !tripPurpose.trim()} className="button-primary inline-flex min-h-10 items-center gap-2 disabled:opacity-50"><QrCode size={15}/>Tampilkan QR dinas luar</button><button type="button" onClick={() => { if (qrSession?.target === 'DINAS') setQrSession(null); }} className="button-secondary">Akhiri sesi</button></div>
            </div>
          </SectionCard>
          <SectionCard title="QR aktif dinas luar" description="Pegawai memindai QR ini untuk mencatat kehadiran pada kegiatan dinas.">
            {qrSession?.target === 'DINAS' ? <div className="flex flex-col items-center text-center"><div className="attendance-qr-frame"><QRCodeSVG value={activeQrValue} size={220} level="M" title="QR presensi dinas luar preview"/></div><p className="mt-3 text-sm font-semibold text-ink">{qrSession.destination}</p><p className="mt-1 text-xs text-muted">{qrSession.purpose}</p><p className="mt-2 text-xs text-muted">QR berubah dalam <strong className="tabular-nums text-brand-700">{qrExpiredText}</strong></p><button type="button" onClick={() => navigator.clipboard?.writeText(activeQrValue).then(() => setNotice('Isi QR dinas luar disalin.')).catch(() => setError('Clipboard tidak tersedia.'))} className="button-secondary mt-3 inline-flex items-center gap-2"><Download size={14}/>Salin isi QR</button></div> : <div className="rounded-xl bg-canvas px-4 py-12 text-center"><QrCode size={26} className="mx-auto text-slate-300"/><p className="mt-2 text-sm font-semibold text-ink">QR dinas luar belum aktif</p><p className="mt-1 text-xs text-muted">Lengkapi tujuan dan agenda untuk membuka QR.</p></div>}
          </SectionCard>
          <SectionCard title="Riwayat dinas luar" description="Rekap kegiatan yang dikonfirmasi dengan pemindaian QR.">
            <div className="space-y-2">{records.filter((item) => item.target === 'DINAS' && item.date === date).map((item) => <div key={item.id} className="rounded-lg bg-canvas p-3"><div className="flex items-center justify-between gap-2"><p className="text-xs font-semibold text-ink">{item.personName}</p><p className="text-[10px] text-muted">{formatTime(item.timestamp)}</p></div><p className="mt-1 text-xs text-slate-700">{item.detail}</p></div>)}{!records.some((item) => item.target === 'DINAS' && item.date === date) && <p className="py-8 text-center text-xs text-muted">Belum ada presensi dinas luar.</p>}</div>
          </SectionCard>
        </div>
      )}

      {module === 'piket' && (
        <div className="grid gap-4 xl:grid-cols-2">
          <SectionCard title="Absenkan siswa (perangkat cadangan)" description="Dipakai bila HP siswa bermasalah atau kondisi khusus. Setiap perubahan harus mencatat petugas dan alasan.">
            <div className="space-y-3">
              <label className="block"><span className="form-label">Petugas piket</span><select value={manualPicket} onChange={(event) => setManualPicket(event.target.value)} className="field-control">{teachers.map((item) => <option key={item.userId} value={item.userId}>{item.fullName}</option>)}</select></label>
              <label className="block"><span className="form-label">Siswa</span><select value={manualStudent} onChange={(event) => setManualStudent(event.target.value)} className="field-control">{students.map((item) => <option key={item.studentId} value={item.studentId}>{item.fullName} · {item.nis || 'Tanpa NIS'} · {classNames[String(item.classId)] || '—'}</option>)}</select></label>
              <label className="block"><span className="form-label">Status</span><select value={manualStatus} onChange={(event) => setManualStatus(event.target.value)} className="field-control">{STATUS_OPTIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
              <label className="block"><span className="form-label">Alasan / catatan petugas</span><textarea rows={3} value={manualReason} onChange={(event) => setManualReason(event.target.value)} className="field-control" placeholder="Contoh: HP siswa rusak, surat izin diserahkan ke piket"/></label>
              <button type="button" onClick={addManualAttendance} className="button-primary inline-flex min-h-10 items-center gap-2"><UserCheck size={15}/>Catat presensi manual</button>
            </div>
          </SectionCard>
          <SectionCard title="Riwayat input petugas" description="Sumber dan petugas selalu ditampilkan untuk kebutuhan audit.">
            <div className="space-y-2">{records.filter((item) => item.channel === 'INPUT MANUAL PETUGAS' && item.date === date).map((item) => <div key={item.id} className="rounded-lg border border-line p-3"><div className="flex items-center justify-between gap-2"><p className="text-xs font-semibold text-ink">{item.personName}</p><StatusPill status={item.status}/></div><p className="mt-1 text-[10px] text-muted">{item.className} · oleh {item.actor} · {formatTime(item.timestamp)}</p><p className="mt-1 text-xs text-slate-600">{item.detail}</p></div>)}{!records.some((item) => item.channel === 'INPUT MANUAL PETUGAS' && item.date === date) && <p className="py-8 text-center text-xs text-muted">Belum ada pencatatan manual.</p>}</div>
          </SectionCard>
        </div>
      )}

      {module === 'reports' && (
        <div className="space-y-4">
          <SectionCard title="Rekap presensi" description="Gunakan tanggal, pencarian, dan kelas untuk memeriksa catatan harian.">
            <div className="grid gap-3 sm:grid-cols-[1fr_1fr_1.3fr]">
              <label className="block"><span className="form-label">Tanggal</span><input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="field-control"/></label>
              <label className="block"><span className="form-label">Kelas</span><select value={reportClass} onChange={(event) => setReportClass(event.target.value)} className="field-control"><option value="ALL">Semua kelas</option>{classes.map((item) => <option key={item.classId} value={item.classId}>{item.className}</option>)}</select></label>
              <label className="block"><span className="form-label">Cari nama / NIS / metode</span><div className="relative"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={reportQuery} onChange={(event) => setReportQuery(event.target.value)} className="field-control pl-9" placeholder="Cari data presensi"/></div></label>
            </div>
            <div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={exportDailyRecords} className="button-secondary inline-flex min-h-10 items-center gap-2"><ArrowDownToLine size={15}/>Ekspor CSV presensi</button><button type="button" onClick={exportERaporSummary} className="button-primary inline-flex min-h-10 items-center gap-2"><FileSpreadsheet size={15}/>Ekspor format Absensi e-Rapor</button></div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-xs">
                <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">Waktu</th><th className="px-3 py-3">Nama</th><th className="px-3 py-3">Kelas</th><th className="px-3 py-3">Kegiatan</th><th className="px-3 py-3">Metode</th><th className="px-3 py-3">Status</th></tr></thead>
                <tbody className="divide-y divide-line">{filteredRecords.map((item) => <tr key={item.id}><td className="px-3 py-3 tabular-nums text-muted">{formatTime(item.timestamp)}</td><td className="px-3 py-3 font-semibold text-ink">{item.personName}</td><td className="px-3 py-3 text-muted">{item.className}</td><td className="px-3 py-3 text-muted">{item.action} · {item.detail}</td><td className="px-3 py-3 text-muted">{item.channel}</td><td className="px-3 py-3"><StatusPill status={item.status}/></td></tr>)}{!filteredRecords.length && <tr><td colSpan={6} className="px-3 py-10 text-center text-muted">Tidak ada data presensi pada filter ini.</td></tr>}</tbody>
              </table>
            </div>
          </SectionCard>
          <SectionCard title="Pemetaan ke e-Rapor SMK" description="Struktur sheet Absensi yang tersedia saat ini hanya menyimpan akumulasi sakit, izin, dan alfa.">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-canvas p-3"><p className="text-xs font-semibold text-ink">SAKIT</p><p className="mt-1 text-[10px] text-muted">sakitDays</p></div>
              <div className="rounded-xl bg-canvas p-3"><p className="text-xs font-semibold text-ink">IZIN</p><p className="mt-1 text-[10px] text-muted">izinDays</p></div>
              <div className="rounded-xl bg-canvas p-3"><p className="text-xs font-semibold text-ink">ALPA</p><p className="mt-1 text-[10px] text-muted">alphaDays</p></div>
            </div>
            <p className="mt-3 text-xs leading-5 text-muted">Ekspor CSV menyiapkan kolom studentId, classId, tahun ajaran, semester, sakitDays, izinDays, dan alphaDays. Sinkronisasi langsung belum aman dilakukan sebelum endpoint GAS khusus, aturan agregasi bulanan/semester, serta audit perubahan disiapkan.</p>
          </SectionCard>
        </div>
      )}

      {module === 'settings' && (
        <div className="grid gap-4 xl:grid-cols-2">
          <SectionCard title="Metode presensi" description="Metode dibedakan berdasarkan kebutuhan siswa, pegawai, pembelajaran, dan PKL.">
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between gap-3"><span className="text-muted">Siswa masuk / pulang</span><strong className="text-emerald-700">QR dinamis</strong></div>
              <div className="flex items-center justify-between gap-3"><span className="text-muted">Guru & pegawai masuk / pulang</span><strong className="text-emerald-700">QR Admin & Waka Kurikulum</strong></div>
              <div className="flex items-center justify-between gap-3"><span className="text-muted">Presensi mata pelajaran</span><strong className="text-emerald-700">QR dinamis</strong></div>
              <div className="flex items-center justify-between gap-3"><span className="text-muted">PKL kelas XII</span><strong className="text-emerald-700">GPS mitra + selfie</strong></div>
              <div className="flex items-center justify-between gap-3"><span className="text-muted">Presensi dinas luar</span><strong className="text-emerald-700">QR dinamis</strong></div>
            </div>
          </SectionCard>
          <SectionCard title="Syarat sebelum digunakan resmi" description="Server GAS harus menjadi otoritas validasi ketika presensi benar-benar diaktifkan.">
            <div className="space-y-3 text-xs leading-5 text-muted">
              <p>QR harus ditandatangani oleh server GAS dan kedaluwarsa setelah waktu yang ditentukan.</p>
              <p>Setiap sesi dan akun hanya boleh dicatat satu kali; penolakan duplikat harus dilakukan di server.</p>
              <p>Data penempatan PKL kelas XII harus terhubung ke titik koordinat mitra dan radius geofence.</p>
              <p>Riwayat presensi harus masuk ke Google Sheets melalui API dengan pemeriksaan role dan audit petugas.</p>
            </div>
          </SectionCard>
        </div>
      )}
    </div>
  );
}
