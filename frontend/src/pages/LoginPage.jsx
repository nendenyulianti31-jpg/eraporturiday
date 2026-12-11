import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, GraduationCap, ShieldCheck } from 'lucide-react';
import { useAuth } from '../AuthContext.jsx';

function landingPath(user) {
  if (user?.roles?.includes('ADMIN')) return '/admin';
  if (user?.roles?.includes('GURU_MAPEL')) return '/teacher';
  if (user?.roles?.includes('WALI_KELAS')) return '/homeroom';
  return '/login';
}

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pageRef = useRef(null);

  useEffect(() => {
    if (!pageRef.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
      tl.fromTo('.login-orb', { scale: .82, opacity: 0 }, { scale: 1, opacity: 1, duration: .9, stagger: .12 })
        .fromTo('.login-brand-panel', { x: -24, opacity: 0 }, { x: 0, opacity: 1, duration: .65 }, '-=.55')
        .fromTo('.login-form-panel', { y: 22, opacity: 0 }, { y: 0, opacity: 1, duration: .62 }, '-=.48')
        .fromTo('.login-field', { y: 10, opacity: 0 }, { y: 0, opacity: 1, duration: .34, stagger: .08 }, '-=.3');
    }, pageRef);
    return (
    <div ref={pageRef} className="login-page relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10 sm:px-6">
      <div className="login-orb pointer-events-none absolute -right-32 -top-36 h-[34rem] w-[34rem] rounded-full bg-white/25 blur-3xl" />
      <div className="login-orb pointer-events-none absolute -bottom-44 -left-36 h-[34rem] w-[34rem] rounded-full bg-[#8EAAF0]/55 blur-3xl" />
      <div className="login-orb pointer-events-none absolute right-[18%] top-[12%] h-32 w-32 rounded-full border border-white/30 bg-white/10 blur-xl" />
      <div className="login-card relative grid w-full max-w-[1020px] overflow-hidden rounded-[30px] border border-white/70 bg-white/90 shadow-[0_32px_100px_rgba(27,65,150,.22)] backdrop-blur-xl lg:grid-cols-[1.03fr_.97fr]">
        <section className="login-brand-panel relative hidden min-h-[650px] flex-col justify-between overflow-hidden bg-gradient-to-br from-[#2A5CE6] via-[#4777E9] to-[#8EAAF0] p-10 text-white lg:flex xl:p-12">
          <div className="absolute inset-0 opacity-20" style={{backgroundImage:'linear-gradient(rgba(255,255,255,.24) 1px, transparent 1px),linear-gradient(90deg,rgba(255,255,255,.24) 1px,transparent 1px)',backgroundSize:'34px 34px'}} />
          <div className="absolute -bottom-24 -right-20 h-80 w-80 rounded-full border border-white/20" />
          <div className="relative flex items-center gap-3"><div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/25 bg-white/15 shadow-lg backdrop-blur"><GraduationCap size={25} /></div><div><p className="text-base font-bold tracking-tight">e-Rapor</p><p className="text-xs text-white/75">SMK Tutwuri Handayani</p></div></div>
          <div className="relative max-w-md"><p className="mb-4 inline-flex rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.22em] text-white/90">Portal akademik sekolah</p><h1 className="text-[42px] font-semibold leading-[1.12] tracking-[-.045em] xl:text-5xl">Seluruh proses akademik, lebih tertata.</h1><p className="mt-5 max-w-sm text-sm leading-7 text-white/80">Kelola penugasan, penilaian, capaian kompetensi, dan rapor dalam satu ruang kerja sekolah.</p></div>
          <div className="relative flex items-center justify-between border-t border-white/25 pt-5 text-xs text-white/80"><span className="flex items-center gap-2"><ShieldCheck size={15}/>Akses aman sesuai peran</span><span>TA 2026/2027</span></div>
        </section>
        <section className="login-form-panel flex flex-col justify-center p-7 sm:p-10 lg:p-12 xl:p-14">
          <div className="mb-9 flex items-center gap-3 lg:hidden"><div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2A5CE6] to-[#8EAAF0] text-white shadow-lg shadow-blue-200"><GraduationCap size={23}/></div><div><p className="text-sm font-bold text-ink">e-Rapor</p><p className="text-xs text-muted">SMK Tutwuri Handayani</p></div></div>
          <div className="mb-8"><p className="text-xs font-bold uppercase tracking-[.2em] text-[#2A5CE6]">Selamat datang kembali</p><h2 className="mt-3 text-[30px] font-semibold tracking-[-.04em] text-[#17233E]">Masuk ke akun Anda</h2><p className="mt-2 text-sm leading-6 text-slate-500">Gunakan akun sekolah yang diberikan administrator.</p></div>
          <form onSubmit={submit} className="space-y-5">
            <div className="login-field"><label htmlFor="username" className="mb-2 block text-xs font-bold text-slate-600">Username</label><input id="username" autoComplete="username" required value={username} onChange={(event) => setUsername(event.target.value)} className="login-input" placeholder="Masukkan username" /></div>
            <div className="login-field"><label htmlFor="password" className="mb-2 block text-xs font-bold text-slate-600">Password</label><div className="relative"><input id="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} className="login-input pr-12" placeholder="Masukkan password" /><button type="button" onClick={() => setShowPassword((current) => !current)} aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'} className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-slate-400 transition hover:text-[#2A5CE6]">{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div></div>
            <label className="login-field flex cursor-pointer items-start gap-2.5 text-xs leading-5 text-slate-600"><input type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#2A5CE6] focus:ring-[#2A5CE6]" /><span><strong className="font-semibold text-slate-800">Tetap masuk di perangkat ini</strong><span className="block text-[11px] text-slate-400">Pilih hanya pada komputer pribadi.</span></span></label>
            {error && <p role="alert" className="rounded-xl border border-red-100 bg-red-50 px-3 py-2.5 text-sm text-red-700">{error}</p>}
            <button type="submit" disabled={busy} className="login-submit flex w-full items-center justify-center gap-2">{busy ? 'Memeriksa akun…' : 'Masuk ke aplikasi'}{!busy && <ArrowRight size={17}/>}</button>
          </form>
          <p className="mt-8 border-t border-slate-100 pt-5 text-center text-[11px] leading-5 text-slate-400">Gunakan akun sekolah yang terdaftar. Jangan membagikan password kepada orang lain.</p>
        </section>
      </div>
    </div>
  );rt { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, GraduationCap, ShieldCheck } from 'lucide-react';
import { useAuth } from '../AuthContext.jsx';

function landingPath(user) {
  if (user?.roles?.includes('ADMIN')) return '/admin';
  if (user?.roles?.includes('GURU_MAPEL')) return '/teacher';
  if (user?.roles?.includes('WALI_KELAS')) return '/homeroom';
  return '/login';
}

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pageRef = useRef(null);

  useEffect(() => {
    if (!pageRef.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
      tl.fromTo('.login-orb', { scale: .82, opacity: 0 }, { scale: 1, opacity: 1, duration: .9, stagger: .12 })
        .fromTo('.login-brand-panel', { x: -24, opacity: 0 }, { x: 0, opacity: 1, duration: .65 }, '-=.55')
        .fromTo('.login-form-panel', { y: 22, opacity: 0 }, { y: 0, opacity: 1, duration: .62 }, '-=.48')
        .fromTo('.login-field', { y: 10, opacity: 0 }, { y: 0, opacity: 1, duration: .34, stagger: .08 }, '-=.3');
    }, pageRef);
    return () => ctx.revert();
  }, []);

  if (user) return <Navigate to={landingPath(user)} replace />;

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const signedInUser = await login(username, password, rememberMe);
      navigate(landingPath(signedInUser), { replace: true });
    } catch (requestError) {
      setError(requestError.message || 'Tidak dapat masuk. Periksa username dan password.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-canvas px-4 py-10">
      <div className="pointer-events-none absolute -right-28 -top-28 h-80 w-80 rounded-full bg-blue-100/60 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -left-28 h-80 w-80 rounded-full bg-slate-200/60 blur-3xl" />
      <div className="relative grid w-full max-w-[930px] overflow-hidden rounded-[28px] border border-white bg-white shadow-soft lg:grid-cols-[1fr_0.9fr]">
        <section className="hidden flex-col justify-between bg-brand-600 p-10 text-white lg:flex">
          <div className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10"><GraduationCap size={24} /></div><div><p className="text-sm font-semibold">e-Rapor</p><p className="text-xs text-white/55">SMK Tutwuri Handayani</p></div></div>
          <div className="max-w-sm"><p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-blue-200">Portal akademik sekolah</p><h1 className="text-4xl font-semibold leading-[1.15] tracking-tight">Rapor sekolah, dalam satu ruang.</h1><p className="mt-4 text-sm leading-6 text-white/65">Kelola data akademik, proses penilaian, dan administrasi rapor melalui satu akun sekolah.</p></div>
          <div className="flex items-center gap-2 text-xs text-white/55"><ShieldCheck size={15} />Akses sesuai peran dan penugasan</div>
        </section>
        <section className="p-7 sm:p-10 lg:p-12">
          <div className="mb-9 flex items-center gap-3 lg:hidden"><div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-600 text-white"><GraduationCap size={22} /></div><div><p className="text-sm font-semibold text-ink">e-Rapor</p><p className="text-xs text-muted">SMK Tutwuri Handayani</p></div></div>
          <div className="mb-8"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-600">Selamat datang</p><h2 className="mt-2 text-2xl font-semibold tracking-tight text-ink">Masuk ke akun Anda</h2><p className="mt-2 text-sm text-muted">Gunakan username dan password yang diberikan administrator.</p></div>
          <form onSubmit={submit} className="space-y-5">
            <div><label htmlFor="username" className="mb-2 block text-xs font-semibold text-slate-600">Username</label><input id="username" autoComplete="username" required value={username} onChange={(event) => setUsername(event.target.value)} className="field-control" placeholder="Masukkan username" /></div>
            <div><label htmlFor="password" className="mb-2 block text-xs font-semibold text-slate-600">Password</label><div className="relative"><input id="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} className="field-control pr-12" placeholder="Masukkan password" /><button type="button" onClick={() => setShowPassword((current) => !current)} aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-400 hover:text-ink">{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></div>
            <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-5 text-slate-600">
              <input type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" />
              <span><strong className="font-semibold text-ink">Tetap masuk di perangkat ini</strong><span className="block text-[11px] text-slate-400">Pilih hanya pada komputer pribadi. Sesi berakhir setelah 6 jam tidak aktif.</span></span>
            </label>
            {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700">{error}</p>}
            <button type="submit" disabled={busy} className="button-primary flex w-full items-center justify-center gap-2 py-3">{busy ? 'Memeriksa akun…' : 'Masuk'}{!busy && <ArrowRight size={16} />}</button>
          </form>
          <p className="mt-8 text-center text-[11px] leading-5 text-slate-400">Gunakan akun sekolah yang terdaftar. Jangan membagikan password kepada orang lain.</p>
        </section>
      </div>
    </div>
  );
}
