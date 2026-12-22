import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CalendarDays, Camera, CheckCircle2, Clock3, Fingerprint, GraduationCap, LogIn, LogOut, QrCode, RefreshCw, ShieldCheck, UserRound, Wifi } from 'lucide-react';
import { gsap } from 'gsap';
import { useAuth } from '../AuthContext.jsx';

const ROLE_LABELS = { ADMIN: 'Administrator', STAF_TU: 'Staf Tata Usaha', BENDAHARA: 'Bendahara', KEPALA_SEKOLAH: 'Kepala Sekolah', WAKA_KURIKULUM: 'Wakil Kepala Sekolah Bidang Kurikulum', WAKA_KESISWAAN: 'Wakil Kepala Sekolah Bidang Kesiswaan', WAKASEK_HUBIN: 'Wakil Kepala Sekolah Bidang Hubin', KAPROG: 'Kepala Program Keahlian', GURU_MAPEL: 'Guru', WALI_KELAS: 'Wali Kelas', GURU_BK: 'Guru BK', SISWA: 'Siswa' };
const fmtDate = (value) => new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(value);
const fmtTime = (value) => new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(value);
const QR_ROTATION_SECONDS = 15;

function StatusCard({ title, value, helper, icon: Icon, tone = 'blue' }) {
  const tones = { blue: 'bg-blue-50 text-blue-700', green: 'bg-emerald-50 text-emerald-700', amber: 'bg-amber-50 text-amber-700' };
  return <div data-attendance-reveal className="rounded-2xl border border-line bg-white p-4 shadow-card transition duration-300 hover:-translate-y-0.5 hover:shadow-md sm:p-5"><div className="flex items-center justify-between gap-3"><span className="text-xs font-semibold text-muted">{title}</span><span className={'rounded-xl p-2 ' + tones[tone]}><Icon size={18}/></span></div><p className="mt-3 text-2xl font-bold tracking-tight text-ink tabular-nums">{value}</p><p className="mt-1 text-xs text-muted">{helper}</p></div>;
}
function isGradeTwelve(user) {
  const label = [user?.className, user?.class, user?.kelas, user?.grade, user?.gradeLevel, user?.tingkat].filter(Boolean).join(' ').toUpperCase();
  return /(^|[^A-Z0-9])XII([^A-Z0-9]|$)/.test(label) || /(^|[^A-Z0-9])12([^A-Z0-9]|$)/.test(label);
}
function parseQr(value) {
  let payload;
  try { payload = JSON.parse(value); } catch { throw new Error('Kode QR tidak terbaca. Arahkan kamera ke QR presensi yang benar.'); }
  if (payload?.app !== 'TH-PRESENSI-PREVIEW' || !payload.sessionId || !payload.nonce) throw new Error('QR bukan kode presensi sekolah yang dikenali.');
  const currentSlot = Math.floor(Date.now() / (QR_ROTATION_SECONDS * 1000));
  const slot = Number(payload.slot);
  if (!Number.isFinite(slot) || slot > currentSlot || currentSlot - slot > 1) throw new Error('QR sudah kedaluwarsa. Pindai QR terbaru yang tampil di layar petugas.');
  if (!['SISWA', 'GURU', 'MAPEL', 'PKL', 'DINAS'].includes(String(payload.target).toUpperCase())) throw new Error('Jenis presensi pada QR tidak dikenali.');
  return payload;
}

export default function EmployeeAttendancePage() {
  const { user } = useAuth();
  const [now, setNow] = useState(() => new Date());
  const [scanOpen, setScanOpen] = useState(false);
  const [scanValue, setScanValue] = useState('');
  const [scanBusy, setScanBusy] = useState(false);
  const [cameraStatus, setCameraStatus] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [records, setRecords] = useState([]);
  const videoRef = useRef(null);
  const roles = useMemo(() => [...new Set((Array.isArray(user?.roles) ? user.roles : []).map((role) => role === 'WAKA_HUMASTRI_KAPROG' ? 'KAPROG' : role))], [user?.roles]);
  const isStudent = roles.includes('SISWA');
  const fullName = user?.fullName || user?.name || user?.username || (isStudent ? 'Siswa' : 'Pegawai');
  const roleLabel = roles.map((role) => ROLE_LABELS[role] || role).join(' · ') || (isStudent ? 'Siswa' : 'Pegawai');
  const currentDate = fmtDate(now);
  const todayRecords = records.filter((item) => new Date(item.at).toDateString() === now.toDateString());
  const schoolRecord = todayRecords.find((item) => item.target === (isStudent ? 'SISWA' : 'GURU') && item.action === 'MASUK');
  const leaveRecord = todayRecords.find((item) => item.target === (isStudent ? 'SISWA' : 'GURU') && item.action === 'PULANG');
  const status = leaveRecord ? 'Sudah pulang' : schoolRecord ? 'Sudah masuk' : 'Belum presensi';
  const gradeTwelve = isGradeTwelve(user);

  useEffect(() => { const timer = window.setInterval(() => setNow(new Date()), 1000); return () => window.clearInterval(timer); }, []);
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
      if (!('BarcodeDetector' in window)) { setCameraStatus('Browser ini belum mendukung pemindaian QR langsung. Gunakan kamera HP atau tempel kode QR pada kolom di bawah.'); return; }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
        if (stopped) { stream.getTracks().forEach((track) => track.stop()); return; }
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream; await video.play();
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
        setCameraStatus('Arahkan kamera ke QR presensi yang ditampilkan petugas.');
        const scanFrame = async () => {
          if (stopped) return;
          try {
            const results = await detector.detect(video);
            if (results?.[0]?.rawValue) { setScanValue(results[0].rawValue); setCameraStatus('QR terbaca. Tekan tombol verifikasi untuk mencatat presensi.'); setScanOpen(false); return; }
          } catch { /* Tunggu frame berikutnya. */ }
          timer = window.setTimeout(scanFrame, 250);
        };
        scanFrame();
      } catch (cameraError) { setCameraStatus(cameraError.message || 'Kamera tidak dapat diakses. Periksa izin kamera browser.'); }
    }
    startCamera();
    return () => { stopped = true; if (timer) window.clearTimeout(timer); stream?.getTracks().forEach((track) => track.stop()); if (videoRef.current) videoRef.current.srcObject = null; };
  }, [scanOpen]);

  function verifyAndRecord() {
    if (scanBusy) return;
    setScanBusy(true); setError(''); setMessage('');
    try {
      const payload = parseQr(scanValue.trim());
      const target = String(payload.target).toUpperCase(), action = String(payload.action || '').toUpperCase();
      if (isStudent) {
        if (!['SISWA', 'MAPEL', 'PKL'].includes(target)) throw new Error('QR ini khusus presensi pegawai. Silakan pindai QR presensi siswa.');
        if (target === 'PKL' && !gradeTwelve) throw new Error('Presensi PKL hanya tersedia untuk siswa kelas XII yang mengikuti PKL.');
        if (target === 'MAPEL' && user?.classId && payload.classId && String(user.classId) !== String(payload.classId)) throw new Error('QR ini untuk kelas lain. Pindai QR sesuai kelas Anda.');
      } else if (!['GURU', 'DINAS'].includes(target)) throw new Error('QR ini khusus presensi siswa. Silakan pindai QR presensi pegawai.');
      if (!['MASUK', 'PULANG', 'HADIR', 'DINAS'].includes(action)) throw new Error('Jenis tindakan pada QR tidak dikenali.');
      if (records.some((item) => item.sessionId === payload.sessionId)) throw new Error('Akun ini sudah menggunakan QR untuk sesi tersebut.');
      const entry = {
        sessionId: payload.sessionId, at: new Date().toISOString(), target, action,
        label: target === 'MAPEL' ? 'Presensi Mata Pelajaran' : target === 'PKL' ? 'Presensi PKL · Kelas XII' : target === 'DINAS' ? 'Presensi Dinas Luar' : (isStudent ? 'Presensi Sekolah Siswa' : 'Presensi Sekolah Pegawai'),
        detail: payload.subjectName ? payload.subjectName + (payload.className ? ' · ' + payload.className : '') : payload.partnerName || payload.destination || (action === 'MASUK' ? 'Masuk' : action === 'PULANG' ? 'Pulang' : 'Hadir'),
        status: 'HADIR'
      };
      setRecords((current) => [entry, ...current]); setMessage('Presensi berhasil diverifikasi pada preview ini.'); setScanValue('');
    } catch (scanError) { setError(scanError.message || 'QR belum dapat diverifikasi.'); }
    finally { setScanBusy(false); }
  }

  return <div className="employee-attendance-page space-y-5 pb-8 sm:space-y-6">
    <section data-attendance-reveal className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-[#102b50] via-[#173e70] to-[#24558c] p-5 text-white shadow-xl sm:p-7 lg:p-8">
      <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full border border-white/10 bg-white/[0.04]"/>
      <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0"><div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.16em] text-blue-100"><Fingerprint size={14}/> {isStudent ? 'Presensi Online Siswa' : 'Presensi Online Pegawai'}</div><p className="mt-5 text-sm text-blue-100">Selamat datang,</p><h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{fullName}</h1><p className="mt-2 text-sm text-blue-100">{roleLabel} · SMK Tutwuri Handayani</p></div>
        <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm lg:min-w-[260px]"><div className="flex items-center gap-2 text-xs font-medium text-blue-100"><CalendarDays size={15}/>{currentDate}</div><p className="mt-2 text-3xl font-bold tabular-nums tracking-tight sm:text-4xl">{fmtTime(now)}</p><p className="mt-1 text-[11px] text-blue-100/80">Waktu perangkat · WIB</p></div>
      </div>
      <div className="relative z-10 mt-6 flex flex-wrap items-center gap-2"><span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[11px] text-blue-50"><UserRound size={13}/>{user?.username || 'Akun aktif'}</span><span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[11px] text-blue-50"><ShieldCheck size={13}/>Identitas mengikuti akun login</span>{isStudent && <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[11px] text-blue-50"><GraduationCap size={13}/>{gradeTwelve ? 'Kelas XII' : 'Siswa'}</span>}</div>
    </section>

    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
      <StatusCard title="Status hari ini" value={status} helper="Kehadiran akun ini" icon={CheckCircle2} tone={leaveRecord ? 'green' : schoolRecord ? 'amber' : 'blue'}/>
      <StatusCard title="Jam masuk" value={schoolRecord ? fmtTime(new Date(schoolRecord.at)) : '—'} helper={schoolRecord ? 'QR masuk tercatat' : 'Belum memindai QR masuk'} icon={LogIn} tone="green"/>
      <StatusCard title="Jam pulang" value={leaveRecord ? fmtTime(new Date(leaveRecord.at)) : '—'} helper={leaveRecord ? 'QR pulang tercatat' : 'Aktif setelah QR masuk'} icon={LogOut} tone="amber"/>
    </div>

    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
      <section data-attendance-reveal className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
        <div className="flex flex-col gap-2 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"><div><h2 className="text-sm font-bold text-ink">Pindai QR presensi</h2><p className="mt-1 text-xs text-muted">Pindai QR yang ditampilkan petugas, guru, atau perusahaan mitra PKL.</p></div><span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-[10px] font-semibold text-emerald-700"><Wifi size={13}/>Siap memindai</span></div>
        <div className="p-4 sm:p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <button type="button" onClick={() => { setError(''); setCameraStatus('Menyiapkan kamera…'); setScanOpen(true); }} className="flex min-h-36 flex-col items-start justify-between rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50 to-white p-4 text-left transition duration-200 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-lg sm:p-5"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-700 text-white shadow-md"><Camera size={20}/></span><span className="mt-5"><span className="block text-base font-bold text-blue-950">Buka Kamera QR</span><span className="mt-1 block text-xs leading-5 text-blue-800">Gunakan kamera belakang HP untuk memindai kode.</span></span></button>
            <div className="flex min-h-36 flex-col justify-between rounded-2xl border border-line bg-canvas p-4 sm:p-5"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-brand-700 shadow-sm"><QrCode size={20}/></span><div className="mt-4"><p className="text-sm font-bold text-ink">Verifikasi kode QR</p><p className="mt-1 text-xs leading-5 text-muted">Tempel kode QR bila kamera browser tidak didukung.</p></div></div>
          </div>
          {scanOpen && <div className="mt-4 overflow-hidden rounded-2xl border border-brand-200 bg-slate-950"><div className="flex items-center justify-between gap-3 px-3 py-2 text-white"><span className="text-xs font-semibold">Pemindai QR</span><button type="button" onClick={() => setScanOpen(false)} className="rounded-lg p-1.5 hover:bg-white/10" aria-label="Tutup kamera"><span className="text-xs">Tutup</span></button></div><video ref={videoRef} muted playsInline className="aspect-video w-full bg-slate-900 object-cover"/><p className="px-3 py-3 text-[11px] leading-5 text-slate-200">{cameraStatus}</p></div>}
          {cameraStatus && !scanOpen && <p className="mt-3 rounded-lg bg-blue-50 px-3 py-2 text-[11px] leading-5 text-blue-800">{cameraStatus}</p>}
          <label className="mt-4 block"><span className="form-label">Isi QR (opsional, untuk uji coba)</span><textarea value={scanValue} onChange={(event) => setScanValue(event.target.value)} rows={3} className="field-control font-mono text-[11px]" placeholder="Tempel isi QR presensi di sini…"/></label>
          <button type="button" onClick={verifyAndRecord} disabled={!scanValue.trim() || scanBusy} className="button-primary mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 disabled:opacity-50"><QrCode size={16}/>{scanBusy ? 'Memverifikasi QR…' : 'Verifikasi & Catat Presensi'}</button>
          {error && <div role="alert" className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs leading-5 text-rose-800"><AlertCircle size={16} className="mt-0.5 shrink-0"/>{error}</div>}
          {message && <div role="status" className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs leading-5 text-emerald-800"><CheckCircle2 size={16} className="mt-0.5 shrink-0"/>{message}</div>}
        </div>
      </section>
      <section data-attendance-reveal className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5"><div className="flex items-center gap-2"><ShieldCheck size={17} className="text-brand-700"/><h2 className="text-sm font-bold text-ink">Aturan presensi QR</h2></div><div className="mt-3 space-y-3 text-xs leading-5 text-muted"><p>Identitas diambil otomatis dari akun yang sedang login. Tidak ada pemilihan nama siswa atau pegawai.</p><p>QR dinamis berganti setiap 15 detik. Gunakan QR terbaru yang ditampilkan petugas.</p><p>{isStudent ? 'QR yang diterima: sekolah, mata pelajaran, dan PKL kelas XII.' : 'QR yang diterima: presensi sekolah pegawai dan dinas luar.'}</p>{isStudent && !gradeTwelve && <p className="rounded-lg bg-amber-50 p-2 text-amber-800">Presensi PKL hanya tersedia setelah kelas pada akun terhubung dan terverifikasi sebagai kelas XII.</p>}</div><div className="mt-4 flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-[11px] leading-5 text-slate-600"><RefreshCw size={15} className="mt-0.5 shrink-0 text-brand-700"/>Setiap QR hanya dapat digunakan satu kali oleh akun ini dalam sesi yang sama.</div></section>
    </div>

    <section data-attendance-reveal className="overflow-hidden rounded-2xl border border-line bg-white shadow-card"><div className="flex items-center justify-between gap-3 border-b border-line p-4 sm:p-5"><div className="flex items-center gap-2"><Clock3 size={17} className="text-brand-700"/><h2 className="text-sm font-bold text-ink">Riwayat presensi hari ini</h2></div><span className="text-[10px] font-semibold text-muted">{todayRecords.length} catatan</span></div><div className="divide-y divide-line">{todayRecords.length ? todayRecords.map((item) => <div key={item.sessionId} className="flex items-center justify-between gap-3 p-4"><div className="flex min-w-0 items-center gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><QrCode size={17}/></span><div className="min-w-0"><p className="truncate text-sm font-semibold text-ink">{item.label}</p><p className="mt-1 truncate text-[11px] text-muted">{item.detail}</p></div></div><div className="shrink-0 text-right"><p className="text-sm font-semibold tabular-nums text-ink">{fmtTime(new Date(item.at))}</p><p className="mt-1 text-[10px] font-semibold text-emerald-700">QR tervalidasi</p></div></div>) : <p className="py-8 text-center text-xs text-muted">Belum ada presensi QR pada hari ini.</p>}</div></section>
    <div className="flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-[11px] leading-5 text-amber-900"><AlertCircle size={16} className="mt-0.5 shrink-0"/><p><strong>Mode preview:</strong> QR diperiksa di browser dan riwayat masih sementara. Validasi tanda tangan QR, pencegahan pemakaian ulang lintas perangkat, dan penyimpanan ke Google Sheets/GAS perlu diaktifkan di server sebelum dipakai sebagai presensi resmi.</p></div>
  </div>;
}
