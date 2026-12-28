import { useEffect, useMemo, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { CalendarDays, CheckCircle2, Fingerprint, QrCode, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import { useAuth } from '../AuthContext.jsx';
import { api } from '../api.js';
import { useSheetCollection } from '../utils/useSheetCollection.js';

const QR_ROTATION_MS = 15000;
const localDateValue = () => {
  const date = new Date();
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
};
function createNonce() {
  if (!globalThis.crypto?.getRandomValues) throw new Error('Perangkat tidak mendukung pembuat kunci QR yang aman.');
  return Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16))).map((value) => value.toString(16).padStart(2, '0')).join('');
}

export default function StudentAttendanceQrPage() {
  const { user, token } = useAuth();
  const roles = Array.isArray(user?.roles) ? user.roles : [];
  const canManage = roles.includes('WAKA_KURIKULUM');
  // Admin may display and operate the QR session, but only Waka Kurikulum
  // receives the separate Guru Piket assignment-management panel.
  const canAlwaysDisplay = canManage || roles.includes('ADMIN');
  const username = String(user?.username || '').trim().toLowerCase();
  const today = localDateValue();
  const [teacherName, setTeacherName] = useState('');
  const [teacherUsername, setTeacherUsername] = useState('');
  const [dutyDate, setDutyDate] = useState(today);
  const [dutyStart, setDutyStart] = useState('06:30');
  const [dutyEnd, setDutyEnd] = useState('15:30');
  const [action, setAction] = useState('MASUK');
  const [now, setNow] = useState(Date.now());
  const [qrToken, setQrToken] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [assignmentSaving, setAssignmentSaving] = useState(false);
  const savingLock = useRef(false);
  const assignmentSavingLock = useRef(false);
  const currentMinute = new Date(now).getHours() * 60 + new Date(now).getMinutes();
  const minuteValue = (value) => {
    const [hour, minute] = String(value || '00:00').split(':').map(Number);
    return (hour || 0) * 60 + (minute || 0);
  };
  const { items: assignments, setItems: setAssignments, error: assignmentsError } = useSheetCollection('presensi.piketAssignments', token);
  const myDuty = assignments.find((item) => {
    const assignedUserId = String(item.teacherUserId || '').trim();
    const belongsToCurrentTeacher = assignedUserId
      ? Boolean(user?.userId) && assignedUserId === String(user.userId)
      : String(item.username || '').trim().toLowerCase() === username;
    return belongsToCurrentTeacher &&
    item.status === 'Aktif' &&
    (item.date === 'ALL' || item.date === today) &&
    currentMinute >= minuteValue(item.startTime) &&
    currentMinute <= minuteValue(item.endTime);
  });
  const { items: sessions, error: sessionsError } = useSheetCollection('presensi.sessions', token, canAlwaysDisplay || Boolean(myDuty));
  const canDisplayQr = canAlwaysDisplay || Boolean(myDuty);
  const activeSessions = sessions.filter((item) =>
    String(item.target || '') === 'SISWA' &&
    String(item.status || '').toUpperCase() === 'AKTIF' &&
    Number(item.expiresAt || 0) > now
  ).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  const session = activeSessions[0] || null;
  const slot = Math.floor(now / QR_ROTATION_MS);
  const qrValue = useMemo(() => session && qrToken &&
    String(qrToken.sessionId) === String(session.sessionId || session.id)
    ? JSON.stringify({
      app: 'TH-PRESENSI',
      sessionId: session.sessionId || session.id,
      nonce: session.nonce,
      target: 'SISWA',
      action: session.action,
      slot: qrToken.slot,
      signature: qrToken.signature
    }) : '', [session, qrToken]);
  const remaining = Math.max(1, Math.ceil(((slot + 1) * QR_ROTATION_MS - now) / 1000));

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), session ? 250 : 30000);
    return () => window.clearInterval(timer);
  }, [session]);

  useEffect(() => {
    const sessionId = session && (session.sessionId || session.id);
    if (!sessionId) {
      setQrToken(null);
      return undefined;
    }
    let cancelled = false;
    let inFlight = false;
    const refreshToken = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const issued = await api.presensiQrToken(sessionId, token);
        if (!cancelled) {
          setQrToken(issued);
          setError('');
        }
      } catch (failure) {
        if (!cancelled) {
          setQrToken(null);
          setError(failure.message || 'Token QR aman belum dapat diterbitkan server.');
        }
      } finally {
        inFlight = false;
      }
    };
    refreshToken();
    const timer = window.setInterval(refreshToken, 10000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [session && (session.sessionId || session.id), token]);

  async function saveAssignments(next) {
    const result = await setAssignments(next);
    if (!result?.ok) {
      setError(result?.error || 'Perubahan penugasan guru piket gagal disimpan.');
      setNotice('');
      return false;
    }
    setNotice('Perubahan penugasan guru piket berhasil disimpan.');
    setError('');
    return true;
  }

  async function addPiketTeacher(event) {
    event.preventDefault();
    if (assignmentSavingLock.current) return;
    setError('');
    if (minuteValue(dutyEnd) <= minuteValue(dutyStart)) {
      setError('Jam selesai harus lebih besar daripada jam mulai.');
      return;
    }
    const cleanUsername = teacherUsername.trim().toLowerCase();
    if (!cleanUsername) {
      setError('Username akun Guru Piket wajib diisi agar akses sesuai akun login.');
      return;
    }
    if (assignments.some((item) =>
      String(item.username || '').trim().toLowerCase() === cleanUsername && item.date === dutyDate
    )) {
      setError('Akun tersebut sudah dijadwalkan sebagai Guru Piket pada tanggal ini.');
      return;
    }
    const entry = {
      id: 'PIKET-' + String(Date.now()),
      username: cleanUsername,
      fullName: teacherName.trim() || cleanUsername,
      date: dutyDate,
      startTime: dutyStart,
      endTime: dutyEnd,
      status: 'Aktif',
      assignedBy: user?.fullName || user?.username || 'Waka Kurikulum',
      createdAt: new Date().toISOString()
    };
    assignmentSavingLock.current = true;
    setAssignmentSaving(true);
    try {
      const saved = await saveAssignments([entry, ...assignments]);
      if (!saved) return;
      setTeacherName('');
      setTeacherUsername('');
    } finally {
      assignmentSavingLock.current = false;
      setAssignmentSaving(false);
    }
  }

  async function removePiketTeacher(targetUsername, date) {
    if (assignmentSavingLock.current) return;
    const next = assignments.filter((item) => !(
      String(item.username || '').trim().toLowerCase() === String(targetUsername).trim().toLowerCase() &&
      item.date === date
    ));
    assignmentSavingLock.current = true;
    setAssignmentSaving(true);
    try {
      await saveAssignments(next);
    } finally {
      assignmentSavingLock.current = false;
      setAssignmentSaving(false);
    }
  }

  async function startQr() {
    if (savingLock.current) return;
    setError('');
    setNotice('');
    if (session) {
      setError('Masih ada sesi QR siswa yang aktif. Akhiri sesi sebelumnya terlebih dahulu.');
      return;
    }
    try {
      const nonce = createNonce();
      const sessionId = 'SISWA-' + (globalThis.crypto?.randomUUID?.() || nonce);
      const next = {
        id: sessionId,
        sessionId,
        nonce,
        target: 'SISWA',
        action,
        status: 'AKTIF',
        createdAt: new Date().toISOString(),
        expiresAt: Date.now() + (2 * 60 * 60 * 1000),
        createdBy: user?.userId || ''
      };
      savingLock.current = true;
      setSaving(true);
      await api.siakadRecordsSave('presensi.sessions', next, token);
      setNow(Date.now());
      setNotice('QR siswa aktif. Kunci QR berganti setiap 15 detik dan sesi berhasil disimpan.');
    } catch (failure) {
      setError(failure.message || 'Sesi QR siswa belum dapat dibuat.');
    } finally {
      savingLock.current = false;
      setSaving(false);
    }
  }

  async function endQr() {
    if (!session || savingLock.current) return;
    savingLock.current = true;
    setSaving(true);
    try {
      await api.siakadRecordsSave('presensi.sessions', { ...session, status: 'DITUTUP', closedAt: new Date().toISOString() }, token);
      setNotice('Sesi QR siswa ditutup dan dicatat di sistem.');
      setNow(Date.now());
    } catch (failure) {
      setError(failure.message || 'Sesi QR belum dapat ditutup.');
    } finally {
      savingLock.current = false;
      setSaving(false);
    }
  }

  if (!canDisplayQr) {
    return <div className="mx-auto max-w-3xl rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-900">
      <div className="flex items-center gap-2 font-semibold"><ShieldCheck size={18}/> Akses Guru Piket tidak tersedia</div>
      <p className="mt-2">Akun ini belum ditetapkan oleh Waka Kurikulum sebagai Guru Piket pada tanggal dan jam sekarang. Jadwal yang berlaku: {today}.</p>
    </div>;
  }

  return <div className="mx-auto w-full max-w-6xl space-y-5 pb-8">
    <header>
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-brand-700"><Fingerprint size={15}/> Presensi Siswa</div>
      <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink">QR Dinamis Siswa</h1>
      <p className="mt-1 max-w-3xl text-sm leading-6 text-muted">QR ditampilkan oleh Admin, Waka Kurikulum, atau Guru Piket yang sedang bertugas. Siswa memindai dari akun masing-masing.</p>
      {myDuty && <p className="badge rz-badge-soft mt-3 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-700"><CalendarDays size={13}/>Jadwal piket hari ini · {myDuty.startTime}–{myDuty.endTime}</p>}
    </header>
    {notice && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 size={16}/>{notice}</div>}
    {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}
    {(assignmentsError || sessionsError) && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">{[assignmentsError,sessionsError].filter(Boolean).join(' · ')}</div>}
    <div className={canManage ? 'grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(340px,.9fr)]' : 'grid gap-4'}>
      {canManage && <section className="rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
        <div className="flex items-center gap-2"><UserPlus size={18} className="text-brand-700"/><h2 className="text-sm font-bold text-ink">Jadwal Guru Piket</h2></div>
        <p className="mt-1 text-xs leading-5 text-muted">Waka Kurikulum menentukan petugas berdasarkan tanggal. Beberapa guru dapat ditugaskan pada hari yang sama.</p>
        <form onSubmit={addPiketTeacher} className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block"><span className="form-label">Nama Guru Piket</span><input required value={teacherName} onChange={(event) => setTeacherName(event.target.value)} className="field-control form-control" placeholder="Nama lengkap guru"/></label>
          <label className="block"><span className="form-label">Username akun</span><input required value={teacherUsername} onChange={(event) => setTeacherUsername(event.target.value)} className="field-control form-control" placeholder="Contoh: ratna.sari" autoComplete="off"/></label>
          <label className="block"><span className="form-label">Tanggal bertugas</span><input required type="date" value={dutyDate} min={today} onChange={(event) => setDutyDate(event.target.value)} className="field-control form-control"/></label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block"><span className="form-label">Mulai</span><input type="time" required value={dutyStart} onChange={(event) => setDutyStart(event.target.value)} className="field-control form-control"/></label>
            <label className="block"><span className="form-label">Selesai</span><input type="time" required value={dutyEnd} onChange={(event) => setDutyEnd(event.target.value)} className="field-control form-control"/></label>
          </div>
          <div className="sm:col-span-2"><button type="submit" disabled={assignmentSaving} className="button-primary inline-flex min-h-10 items-center gap-2 disabled:opacity-50"><UserPlus size={15}/>{assignmentSaving ? 'Menyimpan…' : 'Tetapkan Guru Piket'}</button></div>
        </form>
        <div className="mt-4 border-t border-line pt-4">
          <div className="mb-2 flex items-center justify-between gap-2"><h3 className="text-xs font-bold text-ink">Jadwal Guru Piket</h3><span className="text-[10px] text-muted">{assignments.length} penugasan</span></div>
          {assignments.length ? <div className="divide-y divide-line">{[...assignments].sort((a,b)=>String(a.date).localeCompare(String(b.date))).map((item) => <div key={normalizePiketUsername(item.username)+'-'+item.date} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate text-xs font-semibold text-ink">{item.fullName || item.username}</p><p className="mt-0.5 truncate text-[10px] text-muted">@{item.username} · {item.date === 'ALL' ? 'Setiap hari' : item.date} · {item.startTime}–{item.endTime}</p></div><button type="button" onClick={() => removePiketTeacher(item.username,item.date)} disabled={assignmentSaving} className="icon-button text-rose-700 disabled:opacity-50" aria-label={'Hapus penugasan ' + item.username}><Trash2 size={15}/></button></div>)}</div>
            : <p className="rounded-xl bg-canvas px-3 py-6 text-center text-xs text-muted">Belum ada jadwal Guru Piket.</p>}
        </div>
        <p className="mt-3 rounded-lg bg-amber-50 p-3 text-[10px] leading-5 text-amber-800">Penugasan berhasil disimpan. Guru Piket yang aktif pada tanggal dan jam tugas dapat menampilkan QR dari akunnya.</p>
      </section>}
      <section className="rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
        <div className="flex items-center gap-2"><QrCode size={18} className="text-brand-700"/><h2 className="text-sm font-bold text-ink">Tampilkan QR Siswa</h2></div>
        <p className="mt-1 text-xs leading-5 text-muted">Satu QR dinamis untuk presensi masuk atau pulang siswa. Sesi memiliki masa aktif terbatas dan diverifikasi server.</p>
        <label className="mt-4 block"><span className="form-label">Jenis presensi</span><select value={action} onChange={(event) => setAction(event.target.value)} className="field-control form-select" disabled={Boolean(session) || saving}><option value="MASUK">Masuk</option><option value="PULANG">Pulang</option></select></label>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={startQr} disabled={Boolean(session) || saving} className="button-primary inline-flex min-h-10 items-center gap-2 disabled:opacity-50"><QrCode size={15}/>Tampilkan QR dinamis</button>
          <button type="button" onClick={() => { endQr(); }} disabled={!session || saving} className="button-secondary min-h-10 disabled:opacity-50">Akhiri sesi</button>
        </div>
        <div className="mt-4 flex min-h-[300px] flex-col items-center justify-center rounded-xl bg-canvas p-4 text-center">
          {session ? <>
            <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">{qrValue ? <QRCodeSVG value={qrValue} size={240} level="M" title="QR dinamis presensi siswa"/> : <p className="py-16 text-center text-xs text-muted">Menyiapkan token QR terverifikasi server…</p>}</div>
            <p className="mt-3 text-sm font-bold text-ink">Presensi Siswa · {session.action === 'MASUK' ? 'Masuk' : 'Pulang'}</p>
            <p className="mt-1 text-xs text-muted">QR diperbarui otomatis dalam <strong className="tabular-nums text-brand-700">{remaining} detik</strong>.</p>
          </> : <>
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-brand-700"><QrCode size={26}/></div>
            <p className="mt-3 text-sm font-bold text-ink">Belum ada QR aktif</p>
            <p className="mt-1 max-w-xs text-xs leading-5 text-muted">Pilih Masuk atau Pulang, lalu tampilkan QR untuk mulai bertugas.</p>
          </>}
        </div>
        <p className="mt-3 text-[10px] leading-5 text-muted">Token QR dan masa sesi diverifikasi oleh GAS. Presensi baru dicatat setelah siswa memindai QR dari akun masing-masing.</p>
      </section>
    </div>
  </div>;
}
