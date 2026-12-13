import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, GraduationCap } from 'lucide-react';
import { useAuth } from '../AuthContext.jsx';

function landingPath(user) {
  if (user?.roles?.includes('ADMIN')) return '/admin';
  if (user?.roles?.includes('GURU_MAPEL')) return '/teacher/overview';
  if (user?.roles?.includes('WALI_KELAS')) return '/homeroom';
  return '/login';
}

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pageRef = useRef(null);

  useEffect(() => {
    if (!pageRef.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo('.login-form-panel', { y: 16, opacity: 0 }, {
        y: 0, opacity: 1, duration: .65, ease: 'power3.out',
      });
      gsap.fromTo('.login-field', { y: 8, opacity: 0 }, {
        y: 0, opacity: 1, duration: .35, stagger: .08, delay: .18, ease: 'power2.out',
      });
    }, pageRef);
    return () => ctx.revert();
  }, []);

  if (user) return <Navigate to={landingPath(user)} replace />;

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const signedInUser = await login(username, password);
      navigate(landingPath(signedInUser), { replace: true });
    } catch (requestError) {
      setError(requestError.message || 'Tidak dapat masuk. Periksa username dan password.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main ref={pageRef} className="login-page relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10 sm:px-6">
      <div className="login-sky-background pointer-events-none absolute inset-0" aria-hidden="true" />
      <div className="login-sky-blob login-sky-blob-one pointer-events-none absolute" aria-hidden="true" />
      <div className="login-sky-blob login-sky-blob-two pointer-events-none absolute" aria-hidden="true" />
      <div className="login-sky-blob login-sky-blob-three pointer-events-none absolute" aria-hidden="true" />
      <div className="login-sky-haze pointer-events-none absolute inset-0" aria-hidden="true" />

      <section className="login-form-panel relative z-10 w-full max-w-[430px] rounded-[26px] border border-white/75 bg-white/85 px-7 py-8 shadow-[0_24px_80px_rgba(39,91,155,.18)] backdrop-blur-2xl sm:px-10 sm:py-10">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-[18px] bg-gradient-to-br from-[#2A5CE6] to-[#78B7ED] text-white shadow-lg shadow-blue-200/70">
            <GraduationCap size={28} strokeWidth={1.9} />
          </div>
          <p className="text-[15px] font-bold tracking-tight text-[#172B4D]">e-Rapor</p>
          <p className="mt-1 text-xs text-slate-500">SMK Tutwuri Handayani</p>
        </div>

        <div className="mb-7 text-center">
          <h1 className="text-[26px] font-semibold tracking-[-.035em] text-[#17233E]">Selamat datang</h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">Masuk menggunakan akun sekolah Anda.</p>
        </div>

        <form onSubmit={submit} className="space-y-5">
          <div className="login-field">
            <label htmlFor="username" className="mb-2 block text-xs font-semibold text-slate-600">Username</label>
            <input
              id="username"
              autoComplete="username"
              required
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              className="login-input"
              placeholder="Masukkan username"
            />
          </div>

          <div className="login-field">
            <label htmlFor="password" className="mb-2 block text-xs font-semibold text-slate-600">Password</label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="login-input pr-12"
                placeholder="Masukkan password"
              />
              <button
                type="button"
                onClick={() => setShowPassword((current) => !current)}
                aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-slate-400 transition hover:text-[#2A5CE6]"
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>

          {error && <p role="alert" className="rounded-xl border border-red-100 bg-red-50 px-3 py-2.5 text-sm text-red-700">{error}</p>}

          <button type="submit" disabled={busy} className="login-submit flex w-full items-center justify-center gap-2">
            {busy ? 'Memeriksa akun…' : 'Masuk'}
            {!busy && <ArrowRight size={17} />}
          </button>
        </form>

        <p className="mt-7 text-center text-[11px] leading-5 text-slate-400">
          Gunakan akun sekolah yang terdaftar. Jaga kerahasiaan password Anda.
        </p>
      </section>
    </main>
  );
}
