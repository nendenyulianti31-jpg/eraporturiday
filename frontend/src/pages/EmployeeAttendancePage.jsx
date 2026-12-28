import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle, CalendarDays, Camera, CheckCircle2, Clock3, FileCheck2,
  Fingerprint, GraduationCap, LogIn, LogOut, MapPin, QrCode,
  ShieldCheck, UserRound, Wifi
} from 'lucide-react';
import { gsap } from 'gsap';
import { useAuth } from '../AuthContext.jsx';
import { api } from '../api.js';
import { useSheetCollection } from '../utils/useSheetCollection.js';

const ROLE_LABELS = { ADMIN: 'Administrator', KEPALA_TU: 'Kepala Tata Usaha', STAF_TU: 'Staf Tata Usaha', BENDAHARA: 'Bendahara', KEPALA_SEKOLAH: 'Kepala Sekolah', WAKA_KURIKULUM: 'Wakil Kepala Sekolah Bidang Kurikulum', WAKA_KESISWAAN: 'Wakil Kepala Sekolah Bidang Kesiswaan', WAKASEK_HUBIN: 'Wakil Kepala Sekolah Bidang Hubin', KAPROG: 'Kepala Program Keahlian', GURU_MAPEL: 'Guru', WALI_KELAS: 'Wali Kelas', GURU_BK: 'Guru BK', SISWA: 'Siswa' };
const fmtDate = (value) => new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(value);
const fmtTime = (value) => new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(value);
const QR_ROTATION_SECONDS = 15;
const localDateValue = (date = new Date()) => [
  date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')
].join('-');


function StatusCard({ title, value, helper, icon: Icon, tone = 'blue' }) {
  const tones = { blue: 'bg-blue-50 text-blue-700', green: 'bg-emerald-50 text-emerald-700', amber: 'bg-amber-50 text-amber-700' };
  return <div data-attendance-reveal className="rounded-2xl border border-line bg-white p-4 shadow-card transition duration-300 hover:-translate-y-0.5 hover:shadow-md sm:p-5"><div className="flex items-center justify-between gap-3"><span className="text-xs font-semibold text-muted">{title}</span><span className={'rounded-xl p-2 ' + tones[tone]}><Icon size={18}/></span></div><p className="mt-3 text-2xl font-bold tracking-tight text-ink tabular-nums">{value}</p><p className="mt-1 text-xs text-muted">{helper}</p></div>;
}
function isGradeTwelve(user) {
  const label = [user?.className, user?.class, user?.kelas, user?.grade, user?.gradeLevel, user?.tingkat].filter(Boolean).join(' ').toUpperCase();
  return /(^|[^A-Z0-9])XII([^A-Z0-9]|$)/.test(label) || /(^|[^A-Z0-9])12([^A-Z0-9]|$)/.test(label);
}
function filterAttendanceEventsForIdentity(items, identityTarget, user, studentProfile) {
  const isStudent = identityTarget === 'SISWA';
  const allowedTargets = isStudent ? ['SISWA', 'MAPEL', 'PKL'] : ['GURU', 'DINAS'];
  const employeeTypes = ['GURU', 'PEGAWAI', 'DINAS'];
  const studentId = String(studentProfile?.studentId || '').trim();
  const nis = String(studentProfile?.nis || '').trim().toLowerCase();
  const userId = String(user?.userId || '').trim();
  const username = String(user?.username || '').trim().toLowerCase();

  return (Array.isArray(items) ? items : []).filter((item) => {
    const target = String(item.target || '').trim().toUpperCase();
    if (!allowedTargets.includes(target)) return false;
    const personType = String(item.personType || '').trim().toUpperCase();
    if (isStudent ? (personType && personType !== 'SISWA') : (personType && !employeeTypes.includes(personType))) return false;

    const personId = String(item.personId || '').trim();
    if (personId) {
      const expectedId = isStudent ? studentId : userId;
      return Boolean(expectedId) && personId === expectedId;
    }

    if (isStudent && nis && String(item.nis || '').trim()) {
      return String(item.nis).trim().toLowerCase() === nis;
    }
    return Boolean(username) && String(item.username || '').trim().toLowerCase() === username;
  });
}

function filterAttendanceRequestsForIdentity(items, identityTarget, user, studentProfile, hasDualIdentity) {
  const studentId = String(studentProfile?.studentId || '').trim();
  const nis = String(studentProfile?.nis || '').trim().toLowerCase();
  const userId = String(user?.userId || '').trim();
  const username = String(user?.username || '').trim().toLowerCase();
  return (Array.isArray(items) ? items : []).filter((item) => {
    const personType = String(item.personType || '').trim().toUpperCase();
    if (personType && personType !== identityTarget) return false;
    const personId = String(item.personId || '').trim();
    if (personId) {
      const expectedId = identityTarget === 'PEGAWAI' ? userId : studentId;
      return Boolean(expectedId) && personId === expectedId;
    }
    if (identityTarget === 'SISWA' && nis && String(item.nis || '').trim()) {
      return String(item.nis).trim().toLowerCase() === nis;
    }
    if (!username || String(item.username || '').trim().toLowerCase() !== username) return false;
    // For multi-role accounts, ambiguous legacy requests without personType
    // cannot safely be attributed to either the student or employee identity.
    return Boolean(personType) || !hasDualIdentity;
  });
}

function filterStudentPklRequests(items, studentProfile, user) {
  const studentId = String(studentProfile?.studentId || '').trim();
  const username = String(user?.username || '').trim().toLowerCase();
  return (Array.isArray(items) ? items : []).filter((item) => {
    if (String(item.type || '').trim() !== 'Verifikasi PKL') return false;
    const personType = String(item.personType || '').trim().toUpperCase();
    if (personType && personType !== 'SISWA') return false;
    const personId = String(item.personId || '').trim();
    if (personId) return Boolean(studentId) && personId === studentId;
    return Boolean(username) && String(item.username || '').trim().toLowerCase() === username;
  });
}

function parseQr(value) {
  let payload;
  try { payload = JSON.parse(value); } catch { throw new Error('Kode QR tidak terbaca. Arahkan kamera ke QR presensi yang benar.'); }
  if (payload?.app !== 'TH-PRESENSI' || !payload.sessionId || !payload.nonce || !payload.signature) throw new Error('QR bukan kode presensi sekolah bertanda tangan server yang dikenali.');
  const slot = Number(payload.slot);
  if (!Number.isSafeInteger(slot) || slot < 0) throw new Error('QR tidak memiliki periode rotasi yang valid.');
  if (!['SISWA', 'GURU', 'MAPEL', 'DINAS'].includes(String(payload.target).toUpperCase())) throw new Error('Jenis presensi pada QR tidak dikenali.');
  // Freshness is authoritative on the server: device clocks can drift from the
  // server clock, so the client must not reject a valid signed QR by local time.
  return payload;
}
function getCurrentPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Perangkat tidak menyediakan layanan GPS.'));
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: Math.round(position.coords.accuracy)
      }),
      (failure) => reject(new Error(({ 1: 'Izin lokasi belum diberikan. Aktifkan GPS dan izin lokasi situs.', 2: 'Lokasi belum dapat ditentukan. Periksa GPS lalu ulangi.', 3: 'Permintaan lokasi terlalu lama. Silakan ulangi.' })[failure.code] || 'Lokasi perangkat tidak dapat dibaca.')),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  });
}
function readImage(file, maxBytes) {
  return new Promise((resolve, reject) => {
    if (!file?.type?.startsWith('image/')) return reject(new Error('Lampiran harus berupa foto atau gambar.'));
    if (file.size > maxBytes) return reject(new Error('Ukuran foto terlalu besar untuk diunggah ke penyimpanan.'));
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Foto tidak dapat dibaca oleh browser.'));
    reader.readAsDataURL(file);
  });
}

export default function EmployeeAttendancePage() {
  const { user, token } = useAuth();
  const roles = useMemo(() => [...new Set((Array.isArray(user?.roles) ? user.roles : []).map((role) => role === 'WAKA_HUMASTRI_KAPROG' ? 'KAPROG' : role))], [user?.roles]);
  const isStudent = roles.includes('SISWA');
  const canAttendAsEmployee = roles.some((role) => [
    'ADMIN', 'GURU_MAPEL', 'WALI_KELAS', 'GURU_BK', 'STAF_TU', 'KEPALA_TU',
    'BENDAHARA', 'KEPALA_SEKOLAH', 'WAKA_KURIKULUM', 'WAKA_KESISWAAN',
    'WAKASEK_HUBIN', 'KAPROG'
  ].includes(role));
  const fullName = user?.fullName || user?.name || user?.username || (isStudent ? 'Siswa' : 'Pegawai');
  const roleLabel = roles.map((role) => ROLE_LABELS[role] || role).join(' · ') || (isStudent ? 'Siswa' : 'Pegawai');
  const [now, setNow] = useState(() => new Date());
  const [activeTab, setActiveTab] = useState('PRESENSI');
  const hasDualAttendanceIdentity = isStudent && canAttendAsEmployee;
  const [attendanceIdentityTarget, setAttendanceIdentityTarget] = useState(isStudent ? 'SISWA' : 'GURU');
  const [scanOpen, setScanOpen] = useState(false);
  const [scanValue, setScanValue] = useState('');
  const [scanBusy, setScanBusy] = useState(false);
  const [cameraStatus, setCameraStatus] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [requestType, setRequestType] = useState('Izin');
  const [requestPersonType, setRequestPersonType] = useState(isStudent ? 'SISWA' : 'PEGAWAI');
  const [requestDateFrom, setRequestDateFrom] = useState(localDateValue());
  const [requestDateTo, setRequestDateTo] = useState(localDateValue());
  const [requestReason, setRequestReason] = useState('');
  const [requestAttachment, setRequestAttachment] = useState(null);
  const [pklRequestDateFrom, setPklRequestDateFrom] = useState(localDateValue());
  const [pklRequestDateTo, setPklRequestDateTo] = useState(localDateValue());
  const [pklRequestReason, setPklRequestReason] = useState('');
  const [pklRequestAttachment, setPklRequestAttachment] = useState(null);
  const [requestBusy, setRequestBusy] = useState(false);
  const [pklPhoto, setPklPhoto] = useState('');
  const [pklBusy, setPklBusy] = useState(false);
  const [selectedPklSiteId, setSelectedPklSiteId] = useState('');
  const [studentProfile, setStudentProfile] = useState(null);
  const [profileError, setProfileError] = useState('');
  const videoRef = useRef(null);
  const scanSubmitLock = useRef(false);
  const requestSubmitLock = useRef(false);
  const pklSubmitLock = useRef(false);

  const { items: accountEvents, error: eventsError, refresh: refreshEvents } = useSheetCollection('presensi.records', token);
  const { items: requestRecords, setItems: setMyRequests, error: requestsError } = useSheetCollection('presensi.requests', token);
  const { items: pklSites, error: sitesError } = useSheetCollection('presensi.pklSites', token, isStudent);
  const canReadAttendanceConfig = roles.some((role) => ['WAKA_KURIKULUM', 'KEPALA_SEKOLAH'].includes(role));
  const { items: attendanceConfig, error: configError } = useSheetCollection('presensi.config', token, canReadAttendanceConfig);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!isStudent || !token) {
      setStudentProfile(null);
      setProfileError('');
      return undefined;
    }
    let active = true;
    api.studentPortalData(token).then((result) => {
      if (active) {
        setStudentProfile(result?.profile || null);
        setProfileError('');
      }
    }).catch((failure) => {
      if (active) setProfileError(failure.message || 'Data siswa gagal dimuat dari sistem.');
    });
    return () => { active = false; };
  }, [isStudent, token]);

  const activePklSites = pklSites.filter((site) => String(site.status || 'Aktif').toLowerCase() === 'aktif');
  const studentCompany = [
    studentProfile?.pklCompanyName, studentProfile?.companyName,
    user?.pklCompanyName, user?.companyName, user?.mitraName, user?.dudiName, user?.pklCompany
  ].find(Boolean);
  useEffect(() => {
    if (!activePklSites.length) {
      setSelectedPklSiteId('');
      return;
    }
    const matched = studentCompany
      ? activePklSites.find((site) => String(site.name || '').trim().toLowerCase() === String(studentCompany).trim().toLowerCase())
      : null;
    const selectedExists = activePklSites.some((site) => String(site.id) === String(selectedPklSiteId));
    if (matched && !selectedExists) setSelectedPklSiteId(matched.id);
    else if (!selectedExists && activePklSites.length === 1) setSelectedPklSiteId(activePklSites[0].id);
  }, [activePklSites, selectedPklSiteId, studentCompany]);

  const studentData = { ...(user || {}), ...(studentProfile || {}) };
  const gradeTwelve = isGradeTwelve(studentData);
  const pklSite = activePklSites.find((site) => String(site.id) === String(selectedPklSiteId)) || null;
  const rules = attendanceConfig[0]?.rules || {
    schoolStartTime: '07:00', schoolEndTime: '15:00',
    lateToleranceMinutes: 0, qrRotationSeconds: QR_ROTATION_SECONDS,
    defaultGeofenceRadius: 120, pklGpsMaxAccuracy: 100
  };
  const currentDate = fmtDate(now);
  const dateKey = localDateValue(now);
  const schoolTarget = hasDualAttendanceIdentity ? attendanceIdentityTarget : (isStudent ? 'SISWA' : 'GURU');
  const studentAccountEventsForUser = filterAttendanceEventsForIdentity(accountEvents, 'SISWA', user, studentProfile);
  const employeeAccountEventsForUser = filterAttendanceEventsForIdentity(accountEvents, 'GURU', user, studentProfile);
  const accountEventsForUser = schoolTarget === 'GURU' ? employeeAccountEventsForUser : studentAccountEventsForUser;
  const todayRecords = accountEventsForUser.filter((item) => String(item.date || '').slice(0, 10) === dateKey);
  const studentTodayRecords = studentAccountEventsForUser.filter((item) => String(item.date || '').slice(0, 10) === dateKey);
  const schoolRecord = todayRecords.find((item) => {
    const target = String(item.target || '').toUpperCase();
    return target !== 'PKL' && schoolTargets.includes(target) &&
      ['MASUK', 'HARIAN'].includes(String(item.action || '').toUpperCase()) &&
      !['PULANG', 'PULANG_AWAL'].includes(String(item.status || '').toUpperCase());
  });
  const leaveRecord = todayRecords.find((item) => {
    const target = String(item.target || '').toUpperCase();
    return target !== 'PKL' && schoolTargets.includes(target) &&
      ['PULANG', 'PULANG_AWAL'].includes(String(item.action || '').toUpperCase());
  });
  const pklRecord = studentTodayRecords.find((item) => String(item.target || '').toUpperCase() === 'PKL');
  const status = leaveRecord ? 'Sudah pulang' : schoolRecord ? (schoolRecord.status === 'TERLAMBAT' ? 'Terlambat' : 'Sudah masuk') : 'Belum presensi';
  const requestIdentityTarget = hasDualAttendanceIdentity ? requestPersonType : (isStudent ? 'SISWA' : 'PEGAWAI');
  const myPklRequests = filterStudentPklRequests(requestRecords, studentProfile, user);
  const myRequestsForUser = filterAttendanceRequestsForIdentity(
    requestRecords, requestIdentityTarget, user, studentProfile, hasDualAttendanceIdentity
  );
  const myRequests = myRequestsForUser;
  const pklAttendanceDone = Boolean(pklRecord);
  const fmtRecent = accountEventsForUser
    .slice()
    .sort((a, b) => String(b.timestamp || b.at || '').localeCompare(String(a.timestamp || a.at || '')))
    .slice(0, 12);

  useEffect(() => {
    const root = document.querySelector('.employee-attendance-page');
    if (!root || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const ctx = gsap.context(() => gsap.fromTo('[data-attendance-reveal]', { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: .42, stagger: .06, ease: 'power2.out', clearProps: 'opacity,visibility,transform' }), root);
    return () => ctx.revert();
  }, []);

  useEffect(() => {
    if (!scanOpen) return undefined;
    let stopped = false, stream = null, timer = null;
    async function startCamera() {
      if (!navigator.mediaDevices?.getUserMedia) { setCameraStatus('Kamera tidak tersedia. Masukkan kode QR secara manual sebagai alternatif.'); return; }
      if (!('BarcodeDetector' in window)) { setCameraStatus('Browser ini belum mendukung pemindaian QR langsung. Tempel kode QR pada kolom di bawah.'); return; }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
        if (stopped) { stream.getTracks().forEach((track) => track.stop()); return; }
        const video = videoRef.current;
        if (!video) {
          stream.getTracks().forEach((track) => track.stop());
          stream = null;
          return;
        }
        video.srcObject = stream;
        await video.play();
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
        setCameraStatus('Arahkan kamera ke QR presensi yang ditampilkan petugas.');
        const scanFrame = async () => {
          if (stopped) return;
          try {
            const results = await detector.detect(video);
            if (results?.[0]?.rawValue) {
              setScanValue(results[0].rawValue);
              setCameraStatus('QR terbaca. Tekan tombol verifikasi untuk mencatat presensi.');
              setScanOpen(false);
              return;
            }
          } catch { /* Tunggu frame berikutnya. */ }
          timer = window.setTimeout(scanFrame, 250);
        };
        scanFrame();
      } catch (cameraError) {
        stream?.getTracks().forEach((track) => track.stop());
        stream = null;
        if (videoRef.current) videoRef.current.srcObject = null;
        setCameraStatus(cameraError.message || 'Kamera tidak dapat diakses. Periksa izin kamera browser.');
      }
    }
    startCamera();
    return () => {
      stopped = true;
      if (timer) window.clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
      if (videoRef.current) videoRef.current.srcObject = null;
    };
  }, [scanOpen]);

  async function verifyAndRecord() {
    if (scanSubmitLock.current) return;
    scanSubmitLock.current = true;
    setScanBusy(true);
    setError('');
    setMessage('');
    try {
      const payload = parseQr(scanValue.trim());
      const target = String(payload.target).toUpperCase();
      if (['SISWA', 'MAPEL'].includes(target) && !isStudent) {
        throw new Error('Akun ini tidak memiliki identitas siswa untuk QR tersebut.');
      }
      if (['GURU', 'DINAS'].includes(target) && !canAttendAsEmployee) {
        throw new Error('Akun ini tidak memiliki identitas pegawai untuk QR tersebut.');
      }
      const position = await getCurrentPosition();
      const result = await api.presensiQrSubmit(scanValue.trim(), undefined, {
        latitude: position.latitude,
        longitude: position.longitude,
        accuracy: position.accuracy
      }, token);
      await refreshEvents();
      if (hasDualAttendanceIdentity) {
        setAttendanceIdentityTarget(['SISWA', 'MAPEL'].includes(target) ? 'SISWA' : 'GURU');
      }
      const savedStatus = String(result?.record?.status || '').toUpperCase();
      setMessage(savedStatus === 'TERLAMBAT'
        ? 'Presensi berhasil dicatat dengan status terlambat.'
        : savedStatus === 'PULANG_AWAL'
          ? 'Presensi pulang tercatat sebelum jam pulang sekolah.'
          : 'Presensi berhasil diverifikasi dan berhasil disimpan.');
      setScanValue('');
    } catch (scanError) {
      setError(scanError.message || 'QR belum dapat diverifikasi.');
    } finally {
      scanSubmitLock.current = false;
      setScanBusy(false);
    }
  }

  async function handleRequestAttachment(event, setAttachment = setRequestAttachment) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      await readImage(file, 1024 * 1024);
      setAttachment({ name: file.name });
      setMessage('Nama berkas pendukung dicatat. Unggahan file belum diaktifkan untuk pengajuan ini.');
      setError('');
    } catch (failure) { setError(failure.message); }
  }

  async function submitLeaveRequest(event, typeOverride = '') {
    event.preventDefault();
    if (requestSubmitLock.current) return;
    setError('');
    setMessage('');
    const isPklVerification = typeOverride === 'Verifikasi PKL';
    const selectedDateFrom = isPklVerification ? pklRequestDateFrom : requestDateFrom;
    const selectedDateTo = isPklVerification ? pklRequestDateTo : requestDateTo;
    const selectedReason = isPklVerification ? pklRequestReason : requestReason;
    const selectedAttachment = isPklVerification ? pklRequestAttachment : requestAttachment;
    if (!selectedReason.trim() || selectedReason.trim().length < 5) {
      setError(isPklVerification ? 'Keterangan kendala minimal 5 karakter.' : 'Alasan pengajuan minimal 5 karakter.');
      return;
    }
    if (!selectedDateFrom || !selectedDateTo || selectedDateTo < selectedDateFrom) {
      setError('Tanggal selesai harus sama atau setelah tanggal mulai.');
      return;
    }
    requestSubmitLock.current = true;
    setRequestBusy(true);
    try {
      const requestIdentity = isPklVerification ? 'SISWA' : requestPersonType;
      const record = {
        id: 'REQ-' + String(Date.now()),
        username: user?.username || '',
        personId: requestIdentity === 'SISWA' ? (studentProfile?.studentId || '') : (user?.userId || ''),
        personName: requestIdentity === 'SISWA' ? (studentProfile?.fullName || fullName) : fullName,
        roleLabel: requestIdentity === 'SISWA' ? 'Siswa' : roleLabel,
        personType: requestIdentity,
        nis: requestIdentity === 'SISWA' ? (studentProfile?.nis || user?.nis || '') : '',
        classId: requestIdentity === 'SISWA' ? (studentProfile?.classId || user?.classId || '') : '',
        className: requestIdentity === 'SISWA' ? (studentProfile?.className || user?.className || user?.class || user?.kelas || '') : '',
        type: typeOverride || requestType,
        dateFrom: selectedDateFrom,
        dateTo: selectedDateTo,
        reason: selectedReason.trim(),
        attachmentName: selectedAttachment?.name || '',
        status: 'Menunggu Verifikasi',
        createdAt: new Date().toISOString()
      };
      const result = await setMyRequests((items) => [record, ...items]);
      if (!result?.ok) throw new Error(result?.error || 'Pengajuan belum dapat disimpan.');
      if (isPklVerification) {
        setPklRequestReason('');
        setPklRequestAttachment(null);
      } else {
        setRequestReason('');
        setRequestAttachment(null);
      }
      setMessage('Pengajuan berhasil dikirim.');
    } catch (failure) {
      setError(failure.message || 'Pengajuan belum dapat disimpan.');
    } finally {
      requestSubmitLock.current = false;
      setRequestBusy(false);
    }
  }

  async function handlePklPhoto(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await readImage(file, 1200 * 1024);
      setPklPhoto(dataUrl);
      setError('');
      setMessage('Selfie siap diunggah ke penyimpanan saat presensi disimpan.');
    } catch (failure) { setError(failure.message); }
  }

  async function recordPklAttendance() {
    if (pklSubmitLock.current) return;
    setError('');
    setMessage('');
    if (!isStudent || !gradeTwelve) {
      setError('Presensi PKL digital hanya tersedia untuk akun siswa kelas XII.');
      return;
    }
    if (!pklSite) {
      setError('Pilih lokasi mitra PKL yang sesuai dengan penempatan Anda.');
      return;
    }
    if (!pklPhoto) {
      setError('Selfie wajib dilampirkan untuk presensi PKL.');
      return;
    }
    if (pklAttendanceDone) {
      setError('Presensi PKL hari ini sudah tercatat.');
      return;
    }
    pklSubmitLock.current = true;
    setPklBusy(true);
    try {
      const position = await getCurrentPosition();
      const uploaded = await api.presensiSelfieUpload(pklPhoto, token);
      const result = await api.presensiPklSubmit({
        siteId: pklSite.id,
        latitude: position.latitude,
        longitude: position.longitude,
        accuracy: position.accuracy,
        selfieFileId: uploaded.fileId,
        note: pklNote.trim()
      }, token);
      await refreshEvents();
      setPklPhoto('');
      setPklNote('');
      setMessage('Presensi PKL berhasil divalidasi dan dicatat.');
      return result;
    } catch (failure) {
      setError(failure.message || 'Presensi PKL belum dapat dicatat.');
    } finally {
      pklSubmitLock.current = false;
      setPklBusy(false);
    }
  }

  const statusLabel = (value) => value === 'TERLAMBAT' ? 'Terlambat' : value === 'PULANG_AWAL' ? 'Pulang Awal' : value === 'HADIR' ? 'Hadir' : value;
  const myRecentEvents = fmtRecent;

  return <div className="employee-attendance-page space-y-5 pb-8 sm:space-y-6">
    <section data-attendance-reveal className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-brand-700">Presensi Online</p>
          <h1 className="mt-1 whitespace-normal break-words text-xl font-bold tracking-tight leading-6 text-ink">{fullName}</h1>
          <p className="mt-1 text-xs text-muted">{roleLabel}{isStudent && gradeTwelve ? ' · Kelas XII' : ''}</p>
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-canvas px-3 py-2 text-sm tabular-nums text-ink sm:shrink-0">
          <CalendarDays size={15} className="text-brand-700"/>
          <span>{currentDate}</span>
          <span className="text-slate-300">·</span>
          <strong className="font-semibold">{fmtTime(now)}</strong>
        </div>
      </div>
    </section>

    {(eventsError || requestsError || sitesError || configError || profileError) && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs leading-5 text-rose-800">{[eventsError, requestsError, sitesError, configError, profileError].filter(Boolean).join(' · ')}</div>}
    <div role="tablist" aria-label="Bagian presensi" className={'grid gap-2 rounded-xl border border-line bg-white p-1.5 ' + (isStudent && gradeTwelve ? 'grid-cols-3' : 'grid-cols-2')}>
      <button id="tab-presensi" type="button" role="tab" aria-selected={activeTab === 'PRESENSI'} aria-controls="presensi-panel" onClick={() => { setActiveTab('PRESENSI'); setError(''); setMessage(''); setCameraStatus(''); }} className={'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 text-xs font-semibold transition sm:text-sm ' + (activeTab === 'PRESENSI' ? 'bg-brand-700 text-white shadow-sm' : 'text-slate-600 hover:bg-canvas')}>
        <QrCode size={16}/> Presensi
      </button>
      <button id="tab-pengajuan" type="button" role="tab" aria-selected={activeTab === 'PENGAJUAN'} aria-controls="pengajuan-panel" onClick={() => { setActiveTab('PENGAJUAN'); setError(''); setMessage(''); setCameraStatus(''); }} className={'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 text-xs font-semibold transition sm:text-sm ' + (activeTab === 'PENGAJUAN' ? 'bg-brand-700 text-white shadow-sm' : 'text-slate-600 hover:bg-canvas')}>
        <FileCheck2 size={16}/> Pengajuan
      </button>
      {isStudent && gradeTwelve && <button id="tab-pkl" type="button" role="tab" aria-selected={activeTab === 'PKL'} aria-controls="pkl-panel" onClick={() => { setActiveTab('PKL'); setError(''); setMessage(''); setCameraStatus(''); }} className={'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 text-xs font-semibold transition sm:text-sm ' + (activeTab === 'PKL' ? 'bg-brand-700 text-white shadow-sm' : 'text-slate-600 hover:bg-canvas')}><MapPin size={16}/> Presensi PKL</button>}
    </div>

    {activeTab === 'PRESENSI' && (
      <div id="presensi-panel" role="tabpanel" aria-labelledby="tab-presensi" className="space-y-5">
    {hasDualAttendanceIdentity && <label className="block max-w-xs"><span className="form-label">Tampilkan status sebagai</span><select value={attendanceIdentityTarget} onChange={(event) => setAttendanceIdentityTarget(event.target.value)} className="field-control form-select"><option value="SISWA">Siswa</option><option value="GURU">Pegawai</option></select></label>}
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
      <StatusCard title="Status hari ini" value={status} helper={schoolRecord ? (schoolRecord.status === 'TERLAMBAT' ? 'Melewati batas toleransi' : 'Kehadiran akun ini') : 'Belum presensi masuk'} icon={CheckCircle2} tone={leaveRecord ? 'green' : schoolRecord?.status === 'TERLAMBAT' ? 'amber' : schoolRecord ? 'green' : 'blue'}/>
      <StatusCard title="Jam masuk" value={schoolRecord ? fmtTime(new Date(schoolRecord.at)) : '—'} helper={schoolRecord ? statusLabel(schoolRecord.status) : 'Belum memindai QR masuk'} icon={LogIn} tone="green"/>
      <StatusCard title="Jam pulang" value={leaveRecord ? fmtTime(new Date(leaveRecord.at)) : '—'} helper={leaveRecord ? 'Presensi pulang tercatat' : 'Aktif setelah QR pulang'} icon={LogOut} tone="amber"/>
    </div>

    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
      <section data-attendance-reveal className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
        <div className="flex flex-col gap-2 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"><div><h2 className="text-sm font-bold text-ink">Pindai QR presensi</h2><p className="mt-1 text-xs text-muted">Identitas otomatis mengikuti akun yang login.</p></div><span className="badge rz-badge-soft inline-flex w-fit items-center gap-1.5"><Wifi size={13}/>Siap memindai</span></div>
        <div className="p-4 sm:p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <button type="button" onClick={() => { setError(''); setCameraStatus('Menyiapkan kamera…'); setScanOpen(true); }} className="flex min-h-36 flex-col items-start justify-between rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50 to-white p-4 text-left transition duration-200 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-lg sm:p-5"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-700 text-white shadow-md"><Camera size={20}/></span><span className="mt-5"><span className="block text-base font-bold text-blue-950">Buka Kamera QR</span><span className="mt-1 block text-xs leading-5 text-blue-800">Gunakan kamera belakang HP untuk memindai kode.</span></span></button>
            <div className="flex min-h-36 flex-col justify-between rounded-2xl border border-line bg-canvas p-4 sm:p-5"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-brand-700 shadow-sm"><QrCode size={20}/></span><div className="mt-4"><p className="text-sm font-bold text-ink">Verifikasi kode QR</p><p className="mt-1 text-xs leading-5 text-muted">Tempel kode QR bila kamera browser tidak didukung.</p></div></div>
          </div>
          {scanOpen && <div className="mt-4 overflow-hidden rounded-2xl border border-brand-200 bg-slate-950"><div className="flex items-center justify-between gap-3 px-3 py-2 text-white"><span className="text-xs font-semibold">Pemindai QR</span><button type="button" onClick={() => setScanOpen(false)} className="rounded-lg p-1.5 hover:bg-white/10" aria-label="Tutup kamera"><span className="text-xs">Tutup</span></button></div><video ref={videoRef} muted playsInline className="aspect-video w-full bg-slate-900 object-cover"/><p className="px-3 py-3 text-[11px] leading-5 text-slate-200">{cameraStatus}</p></div>}
          {cameraStatus && !scanOpen && <p className="mt-3 rounded-lg bg-blue-50 px-3 py-2 text-[11px] leading-5 text-blue-800">{cameraStatus}</p>}
          <label className="mt-4 block"><span className="form-label">Isi QR (opsional jika kamera tidak tersedia)</span><textarea value={scanValue} onChange={(event) => setScanValue(event.target.value)} rows={3} className="field-control font-mono text-[11px]" placeholder="Tempel isi QR presensi di sini…"/></label>
          <button type="button" onClick={verifyAndRecord} disabled={!scanValue.trim() || scanBusy} className="button-primary mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 disabled:opacity-50"><QrCode size={16}/>{scanBusy ? 'Memverifikasi QR…' : 'Verifikasi & Catat Presensi'}</button>
          {error && <div role="alert" className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs leading-5 text-rose-800"><AlertCircle size={16} className="mt-0.5 shrink-0"/>{error}</div>}
          {message && <div role="status" className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs leading-5 text-emerald-800"><CheckCircle2 size={16} className="mt-0.5 shrink-0"/>{message}</div>}
        </div>
      </section>
      <section data-attendance-reveal className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5"><div className="flex items-center gap-2"><ShieldCheck size={17} className="text-brand-700"/><h2 className="text-sm font-bold text-ink">Aturan presensi QR</h2></div><div className="mt-3 space-y-2 text-xs leading-5 text-muted"><p>Jam masuk <strong className="text-ink">{rules.schoolStartTime}</strong> · toleransi {rules.lateToleranceMinutes} menit</p><p>Jam pulang <strong className="text-ink">{rules.schoolEndTime}</strong></p><p>QR berganti setiap {rules.qrRotationSeconds || QR_ROTATION_SECONDS} detik</p></div></section>
    </div>



    <section data-attendance-reveal className="overflow-hidden rounded-2xl border border-line bg-white shadow-card"><div className="flex items-center justify-between gap-3 border-b border-line p-4 sm:p-5"><div className="flex items-center gap-2"><Clock3 size={17} className="text-brand-700"/><h2 className="text-sm font-bold text-ink">Riwayat presensi</h2></div><span className="text-[10px] font-semibold text-muted">{myRecentEvents.length} catatan terakhir</span></div><div className="divide-y divide-line">{myRecentEvents.length ? myRecentEvents.map((item) => <div key={item.id} className="flex items-center justify-between gap-3 p-4"><div className="flex min-w-0 items-center gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">{item.target==='PKL'?<MapPin size={17}/>:<QrCode size={17}/>}</span><div className="min-w-0"><p className="whitespace-normal break-words text-sm font-semibold leading-4 text-ink">{item.target==='PKL'?'Presensi PKL':item.label || 'Presensi Sekolah'}</p><p className="mt-1 whitespace-normal break-words text-[11px] leading-4 text-muted">{item.detail || item.action}</p><p className="mt-1 text-[10px] text-muted">{item.date}</p></div></div><div className="shrink-0 text-right"><p className="text-sm font-semibold tabular-nums text-ink">{fmtTime(new Date(item.at || item.timestamp))}</p><p className={'badge mt-1 inline-flex whitespace-nowrap '+(item.status==='TERLAMBAT'||item.status==='PULANG_AWAL'?'rz-badge-highlight':item.status==='HADIR'?'rz-badge-soft':'rz-badge-outline')}>{item.status==='TERLAMBAT'?'Terlambat':item.status==='HADIR'?'Hadir':item.status}</p></div></div>) : <p className="py-8 text-center text-xs text-muted">Belum ada presensi pada akun ini.</p>}</div></section>

      </div>
    )}

    {activeTab === 'PKL' && isStudent && gradeTwelve && (
      <div id="pkl-panel" role="tabpanel" aria-labelledby="tab-pkl" className="space-y-5">
        {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800">{error}</div>}
        {message && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-800">{message}</div>}
      <section data-attendance-reveal className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
        <div className="flex items-center gap-2"><MapPin size={17} className="text-brand-700"/><h2 className="text-sm font-bold text-ink">Presensi PKL kelas XII</h2></div>
        <p className="mt-1 text-xs leading-5 text-muted">Presensi harian mandiri di lokasi mitra menggunakan GPS dan selfie.</p>
        {pklSite ? <div className="mt-3 rounded-xl bg-canvas p-3"><p className="text-xs font-semibold text-ink">{pklSite.name}</p><p className="mt-1 text-[10px] text-muted">{pklSite.address || 'Lokasi mitra'} · Radius {pklSite.radius} m</p></div> : <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">{activePklSites.length ? 'Pilih lokasi mitra PKL yang sesuai dengan penempatan Anda.' : 'Lokasi mitra PKL belum tersedia di sistem.'}</p>}
        {activePklSites.length > 1 && <label className="mt-3 block"><span className="form-label">Lokasi mitra PKL</span><select value={selectedPklSiteId} onChange={(event) => setSelectedPklSiteId(event.target.value)} className="field-control form-select"><option value="">Pilih lokasi</option>{activePklSites.map((site) => <option key={site.id} value={site.id}>{site.name} · {site.address || 'Lokasi mitra'}</option>)}</select></label>}
        <div className="mt-4">
          <label className="block"><span className="form-label">Catatan kegiatan (opsional)</span><input value={pklNote} onChange={(event)=>setPklNote(event.target.value)} className="field-control" placeholder="Ringkasan kegiatan hari ini"/></label>
        </div>
        <label className="mt-3 flex min-h-24 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-canvas p-3 text-center hover:border-brand-300">
          {pklPhoto ? <img src={pklPhoto} alt="Selfie presensi PKL" className="max-h-36 rounded-lg object-cover"/> : <Camera size={22} className="text-brand-700"/>}
          <span className="text-xs font-semibold text-ink">{pklPhoto ? 'Ganti selfie' : 'Ambil selfie / pilih dari galeri'}</span>
          <span className="text-[10px] text-muted">Foto maksimal 1,2 MB</span>
          <input type="file" accept="image/*" capture="user" onChange={handlePklPhoto} className="sr-only"/>
        </label>
        <button type="button" onClick={recordPklAttendance} disabled={!pklSite || !pklPhoto || pklBusy || pklAttendanceDone} className="button-primary mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 disabled:opacity-50"><MapPin size={15}/>{pklBusy ? 'Memeriksa GPS…' : 'Validasi GPS + selfie & catat'}</button>
        {pklRecord && <p className="mt-3 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800">Presensi PKL tercatat pukul {fmtTime(new Date(pklRecord.at || pklRecord.timestamp))}. {pklRecord.activityNote ? 'Catatan: ' + pklRecord.activityNote : ''}</p>}
      </section>
        <section data-attendance-reveal className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
          <div className="flex items-center gap-2"><FileCheck2 size={17} className="text-brand-700"/><h2 className="text-sm font-bold text-ink">Verifikasi PKL</h2></div>
          <form onSubmit={(event) => submitLeaveRequest(event, 'Verifikasi PKL')} className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="block"><span className="form-label">Tanggal mulai</span><input type="date" required min={dateKey} value={pklRequestDateFrom} onChange={(event)=>{setPklRequestDateFrom(event.target.value);if(pklRequestDateTo<event.target.value)setPklRequestDateTo(event.target.value);}} className="field-control"/></label>
            <label className="block"><span className="form-label">Tanggal selesai</span><input type="date" required min={pklRequestDateFrom} value={pklRequestDateTo} onChange={(event)=>setPklRequestDateTo(event.target.value)} className="field-control"/></label>
            <label className="block"><span className="form-label">Bukti pendukung</span><input type="file" accept="image/*" onChange={(event)=>handleRequestAttachment(event, setPklRequestAttachment)} className="field-control min-h-10 text-xs"/></label>
            <label className="block sm:col-span-2"><span className="form-label">Kendala GPS / lokasi</span><textarea required minLength={5} rows={3} value={pklRequestReason} onChange={(event)=>setPklRequestReason(event.target.value)} className="field-control" placeholder="Jelaskan kendala saat presensi PKL…"/></label>
            <div className="sm:col-span-2"><button type="submit" disabled={requestBusy} className="button-primary inline-flex min-h-10 items-center gap-2 disabled:opacity-50"><FileCheck2 size={15}/>{requestBusy ? 'Mengirim…' : 'Ajukan Verifikasi PKL'}</button></div>
          </form>
          <div className="mt-4 border-t border-line pt-4"><h3 className="text-xs font-bold text-ink">Status verifikasi PKL</h3><div className="mt-2 space-y-2">
            {myPklRequests.slice(0,5).map((item)=><div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-canvas p-3"><div><p className="text-xs font-semibold text-ink">{item.dateFrom}{item.dateTo!==item.dateFrom?' – '+item.dateTo:''}</p><p className="mt-1 text-[10px] text-muted">{item.reason}</p></div><span className={'badge '+(item.status==='Disetujui'?'rz-badge-soft':item.status==='Ditolak'?'rz-badge-coral':'rz-badge-highlight')}>{item.status}</span></div>)}
            {!myPklRequests.length && <p className="py-4 text-center text-xs text-muted">Belum ada pengajuan verifikasi.</p>}
          </div></div>
        </section>
      </div>
    )}

    {activeTab === 'PENGAJUAN' && (
      <div id="pengajuan-panel" role="tabpanel" aria-labelledby="tab-pengajuan" className="space-y-5">
        {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800">{error}</div>}
        {message && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-800">{message}</div>}


    <section data-attendance-reveal className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
      <div className="flex items-center gap-2"><FileCheck2 size={17} className="text-brand-700"/><h2 className="text-sm font-bold text-ink">Izin, Sakit & Dispensasi</h2></div>
      <p className="mt-1 text-xs leading-5 text-muted">Ajukan izin, sakit, atau dispensasi sesuai tanggal.</p>
      <form onSubmit={submitLeaveRequest} className="mt-4 grid gap-3 sm:grid-cols-2">
        {isStudent && canAttendAsEmployee && <label className="block"><span className="form-label">Ajukan sebagai</span><select value={requestPersonType} onChange={(event) => setRequestPersonType(event.target.value)} className="field-control form-select"><option value="SISWA">Siswa</option><option value="PEGAWAI">Pegawai</option></select></label>}
        <label className="block"><span className="form-label">Jenis pengajuan</span><select value={requestType} onChange={(event)=>setRequestType(event.target.value)} className="field-control form-select"><option>Izin</option><option>Sakit</option><option>Dispensasi</option></select></label>
        <label className="block"><span className="form-label">Tanggal mulai</span><input type="date" required min={dateKey} value={requestDateFrom} onChange={(event)=>{setRequestDateFrom(event.target.value);if(requestDateTo<event.target.value)setRequestDateTo(event.target.value);}} className="field-control"/></label>
        <label className="block"><span className="form-label">Tanggal selesai</span><input type="date" required min={requestDateFrom} value={requestDateTo} onChange={(event)=>setRequestDateTo(event.target.value)} className="field-control"/></label>
        <label className="block"><span className="form-label">Bukti pendukung (opsional)</span><input type="file" accept="image/*" onChange={handleRequestAttachment} className="field-control min-h-10 text-xs"/></label>
        <label className="block sm:col-span-2"><span className="form-label">Alasan pengajuan</span><textarea required minLength={5} rows={3} value={requestReason} onChange={(event)=>setRequestReason(event.target.value)} className="field-control" placeholder="Jelaskan alasan izin, sakit, atau dispensasi…"/></label>
        {requestAttachment && <p className="text-[10px] text-muted sm:col-span-2">Lampiran: {requestAttachment.name}</p>}
        <div className="sm:col-span-2"><button type="submit" disabled={requestBusy} className="button-primary inline-flex min-h-10 items-center gap-2 disabled:opacity-50"><FileCheck2 size={15}/>{requestBusy?'Mengirim…':'Kirim Pengajuan'}</button></div>
      </form>
      <div className="mt-4 border-t border-line pt-4"><h3 className="text-xs font-bold text-ink">Status pengajuan saya</h3><div className="mt-2 space-y-2">{myRequests.filter((item) => item.type !== 'Verifikasi PKL').slice(0,5).map((item)=><div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-canvas p-3"><div><p className="text-xs font-semibold text-ink">{item.type}{hasDualAttendanceIdentity ? ' · ' + (item.personType === 'SISWA' ? 'Siswa' : item.personType === 'PEGAWAI' ? 'Pegawai' : 'Identitas lama') : ''} · {item.dateFrom}{item.dateTo!==item.dateFrom?' – '+item.dateTo:''}</p><p className="mt-1 text-[10px] text-muted">{item.reason}</p></div><span className={'rz-status-badge '+(item.status==='Disetujui'?'rz-status-badge--success':item.status==='Ditolak'?'rz-status-badge--danger':'rz-status-badge--warning')}>{item.status}</span></div>)}{!myRequests.some((item) => item.type !== 'Verifikasi PKL')&&<p className="py-5 text-center text-xs text-muted">Belum ada pengajuan.</p>}</div></div>
    </section>


      </div>
    )}

  </div>;
}
