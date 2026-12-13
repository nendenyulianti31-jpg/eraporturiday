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
      gsap.fromTo('.login-reference-card', { y: 18, opacity: 0 }, {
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
    <main ref={pageRef} className="login-page relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-8 sm:px-6">
      <div className="login-sky-background pointer-events-none absolute inset-0" aria-hidden="true" />
      <div className="login-sky-blob login-sky-blob-one pointer-events-none absolute" aria-hidden="true" />
      <div className="login-sky-blob login-sky-blob-two pointer-events-none absolute" aria-hidden="true" />
      <div className="login-sky-blob login-sky-blob-three pointer-events-none absolute" aria-hidden="true" />
      <div className="login-sky-haze pointer-events-none absolute inset-0" aria-hidden="true" />

      <section className="login-reference-card relative z-10 grid w-full max-w-[1180px] overflow-hidden rounded-[26px] border border-white/80 bg-white shadow-[0_24px_80px_rgba(39,67,130,.16)] lg:grid-cols-[1.02fr_.98fr]">
        <div className="flex min-w-0 flex-col justify-center px-7 py-10 sm:px-12 sm:py-14 lg:px-16 lg:py-16">
          <div className="mb-12 flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#7042ed] text-white">
              <GraduationCap size={19} strokeWidth={2} />
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight text-[#1c2033]">e-Rapor</p>
              <p className="text-[11px] text-slate-500">SMK Tutwuri Handayani</p>
            </div>
          </div>

          <div className="mb-9">
            <h1 className="text-[32px] font-bold leading-[1.12] tracking-[-.04em] text-[#171923] sm:text-[38px]">Selamat datang,<br />Selamat kembali</h1>
            <p className="mt-3 text-sm text-slate-500">Silakan masuk untuk mengelola penilaian dan rapor sekolah.</p>
          </div>

          <form onSubmit={submit} className="max-w-[430px] space-y-4">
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
                  className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-slate-400 transition hover:text-[#7042ed]"
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            {error && <p role="alert" className="rounded-xl border border-red-100 bg-red-50 px-3 py-2.5 text-sm text-red-700">{error}</p>}

            <button type="submit" disabled={busy} className="login-submit flex w-full max-w-[190px] items-center justify-center gap-2">
              {busy ? 'Memeriksa akun…' : 'Masuk'}
              {!busy && <ArrowRight size={17} />}
            </button>
          </form>

          <p className="mt-12 text-[11px] leading-5 text-slate-400">Gunakan akun sekolah yang terdaftar. Jaga kerahasiaan password Anda.</p>
        </div>

        <div className="login-illustration-panel relative hidden min-h-[680px] p-2.5 lg:block">
          <img
            src="/images/login-teachers.svg"
            alt="Ilustrasi bapak dan ibu guru sedang mengerjakan penilaian dan rapor melalui e-Rapor"
            className="h-full min-h-[680px] w-full rounded-[18px] object-cover"
          />
        </div>
      </section>
    </main>
  );
}
