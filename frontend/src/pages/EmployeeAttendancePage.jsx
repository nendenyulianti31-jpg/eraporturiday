import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CalendarDays, CheckCircle2, Clock3, Fingerprint, LocateFixed, LogIn, LogOut, MapPin, ShieldCheck, UserRound, Wifi } from 'lucide-react';
import { gsap } from 'gsap';
import { useAuth } from '../AuthContext.jsx';

const ROLE_LABELS = {
  ADMIN: 'Administrator', STAF_TU: 'Staf Tata Usaha', BENDAHARA: 'Bendahara',
  KEPALA_SEKOLAH: 'Kepala Sekolah', WAKA_KURIKULUM: 'Wakil Kepala Sekolah Bidang Kurikulum',
  WAKA_KESISWAAN: 'Wakil Kepala Sekolah Bidang Kesiswaan', WAKASEK_HUBIN: 'Wakil Kepala Sekolah Bidang Hubin',
  KAPROG: 'Kepala Program Keahlian', GURU_MAPEL: 'Guru', WALI_KELAS: 'Wali Kelas', GURU_BK: 'Guru BK'
};
const fmtDate = (value) => new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(value);
const fmtTime = (value) => new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(value);

function getPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Perangkat tidak menyediakan layanan GPS.'));
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({ accuracy: Math.round(position.coords.accuracy) }),
      (error) => reject(new Error(({ 1: 'Izin lokasi belum diberikan. Aktifkan akses lokasi untuk situs ini.', 2: 'Lokasi belum dapat ditentukan. Aktifkan GPS lalu coba kembali.', 3: 'Permintaan lokasi terlalu lama. Silakan ulangi.' })[error.code] || 'Lokasi perangkat tidak dapat dibaca.')),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  });
}

function StatusCard({ title, value, helper, icon: Icon, tone = 'blue' }) {
  const tones = { blue: 'bg-blue-50 text-blue-700', green: 'bg-emerald-50 text-emerald-700', amber: 'bg-amber-50 text-amber-700' };
  return <div data-attendance-reveal className="rounded-2xl border border-line bg-white p-4 shadow-card transition duration-300 hover:-translate-y-0.5 hover:shadow-md sm:p-5">
    <div className="flex items-center justify-between gap-3"><span className="text-xs font-semibold text-muted">{title}</span><span className={'rounded-xl p-2 ' + tones[tone]}><Icon size={18}/></span></div>
    <p className="mt-3 text-2xl font-bold tracking-tight text-ink tabular-nums">{value}</p><p className="mt-1 text-xs text-muted">{helper}</p>
  </div>;
}

export default function EmployeeAttendancePage() {
  const { user } = useAuth();
  const [now, setNow] = useState(() => new Date());
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [checkIn, setCheckIn] = useState(null);
  const [checkOut, setCheckOut] = useState(null);
  const [accuracy, setAccuracy] = useState(null);
  const roles = useMemo(() => [...new Set((Array.isArray(user?.roles) ? user.roles : []).map((role) => role === 'WAKA_HUMASTRI_KAPROG' ? 'KAPROG' : role))], [user?.roles]);
  const roleLabel = roles.map((role) => ROLE_LABELS[role] || role).join(' · ') || 'Pegawai';
  const fullName = user?.fullName || user?.name || user?.username || 'Pegawai';
  const status = checkOut ? 'Sudah pulang' : checkIn ? 'Sudah masuk' : 'Belum presensi';

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    const root = document.querySelector('.employee-attendance-page');
    if (!root || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const ctx = gsap.context(() => gsap.fromTo('[data-attendance-reveal]', { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: .42, stagger: .06, ease: 'power2.out', clearProps: 'opacity,visibility,transform' }), root);
    return () => ctx.revert();
  }, []);

  async function record(action) {
    if (busy || (action === 'MASUK' && checkIn) || (action === 'PULANG' && (!checkIn || checkOut))) return;
    setBusy(action); setError(''); setMessage('');
    try {
      const point = await getPosition();
      if (point.accuracy > 100) throw new Error('Akurasi GPS masih rendah. Pindah ke area terbuka lalu coba kembali.');
      const entry = { at: new Date().toISOString(), accuracy: point.accuracy };
      if (action === 'MASUK') setCheckIn(entry); else setCheckOut(entry);
      setAccuracy(point.accuracy);
      setMessage(action === 'MASUK' ? 'Presensi masuk berhasil dicatat pada preview ini.' : 'Presensi pulang berhasil dicatat pada preview ini.');
    } catch (e) { setError(e.message || 'Presensi belum berhasil. Silakan coba kembali.'); }
    finally { setBusy(''); }
  }

  return <div className="employee-attendance-page space-y-5 pb-8 sm:space-y-6">
    <section data-attendance-reveal className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-[#102b50] via-[#173e70] to-[#24558c] p-5 text-white shadow-xl sm:p-7 lg:p-8">
      <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full border border-white/10 bg-white/[0.04]"/>
      <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.16em] text-blue-100"><Fingerprint size={14}/> Presensi Online Pegawai</div>
          <p className="mt-5 text-sm text-blue-100">Selamat datang,</p><h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{fullName}</h1>
          <p className="mt-2 text-sm text-blue-100">{roleLabel} · SMK Tutwuri Handayani</p>
        </div>
        <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm lg:min-w-[260px]">
          <div className="flex items-center gap-2 text-xs font-medium text-blue-100"><CalendarDays size={15}/>{fmtDate(now)}</div>
          <p className="mt-2 text-3xl font-bold tabular-nums tracking-tight sm:text-4xl">{fmtTime(now)}</p><p className="mt-1 text-[11px] text-blue-100/80">Waktu perangkat · WIB</p>
        </div>
      </div>
      <div className="relative z-10 mt-6 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[11px] text-blue-50"><UserRound size={13}/>{user?.username || 'Akun aktif'}</span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[11px] text-blue-50"><ShieldCheck size={13}/>Akun terverifikasi</span>
      </div>
    </section>

    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
      <StatusCard title="Status hari ini" value={status} helper="Kehadiran akun ini" icon={CheckCircle2} tone={checkOut ? 'green' : checkIn ? 'amber' : 'blue'}/>
      <StatusCard title="Jam masuk" value={checkIn ? fmtTime(new Date(checkIn.at)) : '—'} helper={checkIn ? 'Presensi masuk tercatat' : 'Belum presensi masuk'} icon={LogIn} tone="green"/>
      <StatusCard title="Jam pulang" value={checkOut ? fmtTime(new Date(checkOut.at)) : '—'} helper={checkOut ? 'Presensi pulang tercatat' : 'Aktif setelah presensi masuk'} icon={LogOut} tone="amber"/>
    </div>

    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
      <section data-attendance-reveal className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
        <div className="flex flex-col gap-2 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div><h2 className="text-sm font-bold text-ink">Catat kehadiran</h2><p className="mt-1 text-xs text-muted">Gunakan HP atau laptop dengan layanan lokasi aktif.</p></div>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-[10px] font-semibold text-emerald-700"><Wifi size={13}/>Online</span>
        </div>
        <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5">
          <button type="button" onClick={() => record('MASUK')} disabled={Boolean(busy) || Boolean(checkIn)} className="flex min-h-36 flex-col items-start justify-between rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-4 text-left transition duration-200 hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-60 sm:p-5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-md"><LogIn size={20}/></span>
            <span className="mt-5"><span className="block text-base font-bold text-emerald-950">{busy === 'MASUK' ? 'Memeriksa lokasi…' : checkIn ? 'Sudah presensi masuk' : 'Presensi Masuk'}</span><span className="mt-1 block text-xs leading-5 text-emerald-800">Catat waktu kedatangan dan lokasi perangkat.</span></span>
          </button>
          <button type="button" onClick={() => record('PULANG')} disabled={Boolean(busy) || !checkIn || Boolean(checkOut)} className="flex min-h-36 flex-col items-start justify-between rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50 to-white p-4 text-left transition duration-200 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-60 sm:p-5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-700 text-white shadow-md"><LogOut size={20}/></span>
            <span className="mt-5"><span className="block text-base font-bold text-blue-950">{busy === 'PULANG' ? 'Memeriksa lokasi…' : checkOut ? 'Sudah presensi pulang' : 'Presensi Pulang'}</span><span className="mt-1 block text-xs leading-5 text-blue-800">Catat waktu pulang setelah presensi masuk.</span></span>
          </button>
        </div>
        {error && <div role="alert" className="mx-4 mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs leading-5 text-rose-800 sm:mx-5"><AlertCircle size={16} className="mt-0.5 shrink-0"/>{error}</div>}
        {message && <div role="status" className="mx-4 mb-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs leading-5 text-emerald-800 sm:mx-5"><CheckCircle2 size={16} className="mt-0.5 shrink-0"/>{message}</div>}
      </section>
      <section data-attendance-reveal className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
        <div className="flex items-center gap-2"><MapPin size={17} className="text-brand-700"/><h2 className="text-sm font-bold text-ink">Validasi lokasi</h2></div>
        <p className="mt-2 text-xs leading-5 text-muted">Lokasi perangkat dibaca saat Anda menekan tombol presensi. Akurasi GPS harus maksimal 100 meter.</p>
        <div className="mt-4 rounded-xl bg-slate-50 p-3"><p className="text-[11px] font-semibold text-muted">Lokasi terakhir</p><p className="mt-1 text-sm font-semibold text-ink">{accuracy !== null ? 'GPS berhasil dibaca' : 'Belum diperiksa'}</p><p className="mt-1 text-[11px] text-muted">{accuracy !== null ? 'Akurasi sekitar ' + accuracy + ' meter' : 'Belum ada data lokasi hari ini.'}</p></div>
        <div className="mt-4 flex items-start gap-2 text-[11px] leading-5 text-muted"><LocateFixed size={15} className="mt-0.5 shrink-0 text-brand-700"/>Validasi radius lokasi sekolah dan penyimpanan server diaktifkan setelah konfigurasi backend.</div>
      </section>
    </div>

    <section data-attendance-reveal className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
      <div className="flex items-center gap-2 border-b border-line p-4 sm:p-5"><Clock3 size={17} className="text-brand-700"/><h2 className="text-sm font-bold text-ink">Riwayat hari ini</h2></div>
      <div className="divide-y divide-line">
        <div className="flex items-center justify-between gap-3 p-4"><div className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><LogIn size={17}/></span><div><p className="text-sm font-semibold text-ink">Presensi masuk</p><p className="text-[11px] text-muted">Waktu kedatangan</p></div></div><span className="text-sm font-semibold tabular-nums text-ink">{checkIn ? fmtTime(new Date(checkIn.at)) : 'Belum ada'}</span></div>
        <div className="flex items-center justify-between gap-3 p-4"><div className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><LogOut size={17}/></span><div><p className="text-sm font-semibold text-ink">Presensi pulang</p><p className="text-[11px] text-muted">Waktu kepulangan</p></div></div><span className="text-sm font-semibold tabular-nums text-ink">{checkOut ? fmtTime(new Date(checkOut.at)) : 'Belum ada'}</span></div>
      </div>
    </section>
    <div className="flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-[11px] leading-5 text-amber-900"><AlertCircle size={16} className="mt-0.5 shrink-0"/><p><strong>Mode preview:</strong> identitas otomatis mengikuti akun login dan GPS perangkat diperiksa. Catatan hanya tersimpan sementara di halaman ini; belum dikirim ke Google Sheets/GAS dan belum memeriksa jarak terhadap titik sekolah.</p></div>
  </div>;
}
