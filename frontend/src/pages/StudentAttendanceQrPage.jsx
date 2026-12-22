import { useEffect, useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { CalendarDays, CheckCircle2, Fingerprint, QrCode, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import { useAuth } from '../AuthContext.jsx';
import {
  normalizePiketUsername, readPiketDutyAssignments, writePiketDutyAssignments, isAssignedPiket
} from '../utils/piketDutyAccess.js';
import { addAttendanceAudit, localDateValue, readAttendancePreviewStore } from '../utils/attendancePreviewStore.js';

const QR_ROTATION_MS = 15000;
function createNonce() {
  if (globalThis.crypto?.getRandomValues) return Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16))).map((value) => value.toString(16).padStart(2, '0')).join('');
  return Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
}

export default function StudentAttendanceQrPage() {
  const { user } = useAuth();
  const roles = Array.isArray(user?.roles) ? user.roles : [];
  const canManage = roles.includes('WAKA_KURIKULUM');
  const canAlwaysDisplay = canManage || roles.includes('ADMIN');
  const username = normalizePiketUsername(user?.username);
  const today = localDateValue();
  const [assignments, setAssignments] = useState(() => readPiketDutyAssignments());
  const [teacherName, setTeacherName] = useState('');
  const [teacherUsername, setTeacherUsername] = useState('');
  const [dutyDate, setDutyDate] = useState(today);
  const [dutyStart, setDutyStart] = useState('06:30');
  const [dutyEnd, setDutyEnd] = useState('15:30');
  const [action, setAction] = useState('MASUK');
  const [session, setSession] = useState(null);
  const [now, setNow] = useState(Date.now());
  const clockNow = new Date(now);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const currentMinute = clockNow.getHours() * 60 + clockNow.getMinutes();
  const minuteValue = (value) => {
    const [hour, minute] = String(value || '00:00').split(':').map(Number);
    return (hour || 0) * 60 + (minute || 0);
  };
  const myDuty = assignments.find((item) =>
    normalizePiketUsername(item.username) === username &&
    item.status === 'Aktif' &&
    (item.date === 'ALL' || item.date === today) &&
    currentMinute >= minuteValue(item.startTime) &&
    currentMinute <= minuteValue(item.endTime)
  );
  const canDisplayQr = canAlwaysDisplay || Boolean(myDuty);
  const slot = Math.floor(now / QR_ROTATION_MS);
  const previewStore = readAttendancePreviewStore();
  const qrValue = useMemo(() => session ? JSON.stringify({
    app: 'TH-PRESENSI-PREVIEW',
    sessionId: session.sessionId,
    nonce: session.nonce,
    target: 'SISWA',
    action: session.action,
    slot,
    attendanceRules: session.attendanceRules
  }) : '', [session, slot]);
  const remaining = Math.max(1, Math.ceil(((slot + 1) * QR_ROTATION_MS - now) / 1000));

  useEffect(() => {
    const refresh = () => setAssignments(readPiketDutyAssignments());
    window.addEventListener('storage', refresh);
    window.addEventListener('erapor:piket-duty-assignments', refresh);
    return () => {
      window.removeEventListener('storage', refresh);
      window.removeEventListener('erapor:piket-duty-assignments', refresh);
    };
  }, []);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), session ? 250 : 30000);
    return () => window.clearInterval(timer);
  }, [session]);

  function saveAssignments(next) {
    setAssignments(writePiketDutyAssignments(next));
  }
  function addPiketTeacher(event) {
    event.preventDefault();
    setError('');
    const cleanUsername = teacherUsername.trim();
    if (minuteValue(dutyEnd) <= minuteValue(dutyStart)) {
      setError('Jam selesai harus lebih besar daripada jam mulai.');
      return;
    }
    if (!cleanUsername) {
      setError('Username akun Guru Piket wajib diisi agar akses sesuai akun login.');
      return;
    }
    if (assignments.some((item) =>
      normalizePiketUsername(item.username) === normalizePiketUsername(cleanUsername) && item.date === dutyDate
    )) {
      setError('Akun tersebut sudah dijadwalkan sebagai Guru Piket pada tanggal ini.');
      return;
    }
    const entry = {
      username: cleanUsername,
      fullName: teacherName.trim() || cleanUsername,
      date: dutyDate,
      startTime: dutyStart,
      endTime: dutyEnd,
      status: 'Aktif'
    };
    saveAssignments([...assignments, entry]);
    addAttendanceAudit('Jadwal Guru Piket ditambahkan', user?.fullName || user?.username, entry);
    setTeacherName('');
    setTeacherUsername('');
    setNotice('Jadwal Guru Piket berhasil disimpan pada preview ini.');
  }
  function removePiketTeacher(targetUsername, date) {
    const target = assignments.find((item) => normalizePiketUsername(item.username) === normalizePiketUsername(targetUsername) && item.date === date);
    saveAssignments(assignments.filter((item) => !(normalizePiketUsername(item.username) === normalizePiketUsername(targetUsername) && item.date === date)));
    addAttendanceAudit('Jadwal Guru Piket dicabut', user?.fullName || user?.username, target || { username: targetUsername, date });
    setNotice('Jadwal Guru Piket dihapus dari preview.');
  }
  function startQr() {
    const bytes = new Uint8Array(16);
    if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes);
    const nonce = globalThis.crypto?.getRandomValues
      ? Array.from(bytes).map((value) => value.toString(16).padStart(2, '0')).join('')
      : createNonce();
    setNow(Date.now());
    setSession({
      sessionId: 'SISWA-' + (globalThis.crypto?.randomUUID?.() || createNonce()),
      nonce,
      action,
      attendanceRules: { ...previewStore.rules }
    });
    setNotice('QR presensi siswa aktif dan berganti otomatis setiap 15 detik.');
    setError('');
  }

  if (!canDisplayQr) {
    return <div className="mx-auto max-w-3xl rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-900">
      <div className="flex items-center gap-2 font-semibold"><ShieldCheck size={18}/> Akses Guru Piket tidak tersedia</div>
      <p className="mt-2">Akun ini belum ditetapkan oleh Waka Kurikulum untuk bertugas pada hari ini. Jadwal yang berlaku: {today}.</p>
    </div>;
  }

  return <div className="mx-auto w-full max-w-6xl space-y-5 pb-8">
    <header>
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-brand-700"><Fingerprint size={15}/> Presensi Siswa</div>
      <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink">QR Dinamis Siswa</h1>
      <p className="mt-1 max-w-3xl text-sm leading-6 text-muted">QR ditampilkan oleh Admin, Waka Kurikulum, atau Guru Piket yang sedang bertugas. Siswa memindai dari akun masing-masing.</p>
      {myDuty && <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-700"><CalendarDays size={13}/>Jadwal piket hari ini · {myDuty.startTime}–{myDuty.endTime}</p>}
    </header>
    {notice && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 size={16}/>{notice}</div>}
    {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}
    <div className={canManage ? 'grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(340px,.9fr)]' : 'grid gap-4'}>
      {canManage && <section className="rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
        <div className="flex items-center gap-2"><UserPlus size={18} className="text-brand-700"/><h2 className="text-sm font-bold text-ink">Jadwal Guru Piket</h2></div>
        <p className="mt-1 text-xs leading-5 text-muted">Waka Kurikulum menentukan petugas berdasarkan tanggal. Beberapa guru dapat ditugaskan pada hari yang sama.</p>
        <form onSubmit={addPiketTeacher} className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block"><span className="form-label">Nama Guru Piket</span><input required value={teacherName} onChange={(event) => setTeacherName(event.target.value)} className="field-control" placeholder="Nama lengkap guru"/></label>
          <label className="block"><span className="form-label">Username akun</span><input required value={teacherUsername} onChange={(event) => setTeacherUsername(event.target.value)} className="field-control" placeholder="Contoh: ratna.sari" autoComplete="off"/></label>
          <label className="block"><span className="form-label">Tanggal bertugas</span><input required type="date" value={dutyDate} min={today} onChange={(event) => setDutyDate(event.target.value)} className="field-control"/></label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block"><span className="form-label">Mulai</span><input type="time" required value={dutyStart} onChange={(event) => setDutyStart(event.target.value)} className="field-control"/></label>
            <label className="block"><span className="form-label">Selesai</span><input type="time" required value={dutyEnd} onChange={(event) => setDutyEnd(event.target.value)} className="field-control"/></label>
          </div>
          <div className="sm:col-span-2"><button type="submit" className="button-primary inline-flex min-h-10 items-center gap-2"><UserPlus size={15}/>Tetapkan Guru Piket</button></div>
        </form>
        <div className="mt-4 border-t border-line pt-4">
          <div className="mb-2 flex items-center justify-between gap-2"><h3 className="text-xs font-bold text-ink">Jadwal Guru Piket</h3><span className="text-[10px] text-muted">{assignments.length} penugasan</span></div>
          {assignments.length ? <div className="divide-y divide-line">{[...assignments].sort((a,b)=>String(a.date).localeCompare(String(b.date))).map((item) => <div key={normalizePiketUsername(item.username)+'-'+item.date} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate text-xs font-semibold text-ink">{item.fullName || item.username}</p><p className="mt-0.5 truncate text-[10px] text-muted">@{item.username} · {item.date === 'ALL' ? 'Setiap hari' : item.date} · {item.startTime}–{item.endTime}</p></div><button type="button" onClick={() => removePiketTeacher(item.username,item.date)} className="icon-button text-rose-700" aria-label={'Hapus penugasan ' + item.username}><Trash2 size={15}/></button></div>)}</div>
            : <p className="rounded-xl bg-canvas px-3 py-6 text-center text-xs text-muted">Belum ada jadwal Guru Piket.</p>}
        </div>
        <p className="mt-3 rounded-lg bg-amber-50 p-3 text-[10px] leading-5 text-amber-800">Mode preview: jadwal tersimpan di browser ini. Akses lintas perangkat akan aktif setelah penugasan disimpan ke Apps Script/Google Sheets.</p>
      </section>}
      <section className="rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
        <div className="flex items-center gap-2"><QrCode size={18} className="text-brand-700"/><h2 className="text-sm font-bold text-ink">Tampilkan QR Siswa</h2></div>
        <p className="mt-1 text-xs leading-5 text-muted">Satu QR untuk presensi masuk atau pulang siswa di area sekolah.</p>
        <label className="mt-4 block"><span className="form-label">Jenis presensi</span><select value={action} onChange={(event) => setAction(event.target.value)} className="field-control" disabled={Boolean(session)}><option value="MASUK">Masuk</option><option value="PULANG">Pulang</option></select></label>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={startQr} disabled={Boolean(session)} className="button-primary inline-flex min-h-10 items-center gap-2 disabled:opacity-50"><QrCode size={15}/>Tampilkan QR dinamis</button>
          <button type="button" onClick={() => { setSession(null); setNotice('Sesi QR Siswa diakhiri.'); }} disabled={!session} className="button-secondary min-h-10 disabled:opacity-50">Akhiri sesi</button>
        </div>
        <div className="mt-4 flex min-h-[300px] flex-col items-center justify-center rounded-xl bg-canvas p-4 text-center">
          {session ? <>
            <div className="rounded-2xl border border-line bg-white p-4 shadow-sm"><QRCodeSVG value={qrValue} size={240} level="M" title="QR dinamis presensi siswa"/></div>
            <p className="mt-3 text-sm font-bold text-ink">Presensi Siswa · {session.action === 'MASUK' ? 'Masuk' : 'Pulang'}</p>
            <p className="mt-1 text-xs text-muted">QR diperbarui otomatis dalam <strong className="tabular-nums text-brand-700">{remaining} detik</strong>.</p>
          </> : <>
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-brand-700"><QrCode size={26}/></div>
            <p className="mt-3 text-sm font-bold text-ink">Belum ada QR aktif</p>
            <p className="mt-1 max-w-xs text-xs leading-5 text-muted">Pilih Masuk atau Pulang, lalu tampilkan QR untuk mulai bertugas.</p>
          </>}
        </div>
        <p className="mt-3 text-[10px] leading-5 text-muted">Token ini hanya untuk simulasi. QR belum ditandatangani server dan presensi belum disimpan permanen.</p>
      </section>
    </div>
  </div>;
}
