import { useState } from 'react';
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
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f5f7fb] px-4 py-10">
      <div className="pointer-events-none absolute -right-28 -top-28 h-80 w-80 rounded-full bg-blue-100/60 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -left-28 h-80 w-80 rounded-full bg-slate-200/60 blur-3xl" />
      <div className="relative grid w-full max-w-[930px] overflow-hidden rounded-[28px] border border-white bg-white shadow-soft lg:grid-cols-[1fr_0.9fr]">
        <section className="hidden flex-col justify-between bg-[#17243a] p-10 text-white lg:flex">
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
