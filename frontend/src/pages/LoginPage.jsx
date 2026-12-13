import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, GraduationCap } from 'lucide-react';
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
  const [rememberMe, setRememberMe] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pageRef = useRef(null);

  useEffect(() => {
    if (!pageRef.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo('.login-reference-card', { y: 14, opacity: 0 }, {
        y: 0, opacity: 1, duration: .55, ease: 'power2.out',
      });
      gsap.fromTo('.login-form-brand, .login-welcome, .login-form-control, .login-options, .login-submit, .login-footer', {
        y: 8, opacity: 0,
      }, {
        y: 0, opacity: 1, duration: .32, stagger: .055, delay: .12, ease: 'power2.out',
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
    <main ref={pageRef} className="login-page">
      <section className="login-reference-card">
        <div className="login-form-panel">
          <div className="login-form-content">
            <div className="login-form-brand">
              <GraduationCap aria-hidden="true" size={15} strokeWidth={2.5} />
              <span>e-Rapor</span>
            </div>

            <div className="login-welcome">
              <h1>Holla,<br />Welcome Back</h1>
              <p>Hey, welcome back to your special place</p>
            </div>

            <form onSubmit={submit} className="login-form">
              <div className="login-input-stack">
                <div className="login-form-control">
                  <label className="sr-only" htmlFor="username">Username</label>
                  <input
                    id="username"
                    autoComplete="username"
                    required
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    className="login-input"
                    placeholder="Username"
                  />
                </div>

                <div className="login-form-control">
                  <label className="sr-only" htmlFor="password">Password</label>
                  <input
                    id="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="login-input"
                    placeholder="Password"
                  />
                </div>
              </div>

              <div className="login-options">
                <label className="login-remember">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(event) => setRememberMe(event.target.checked)}
                  />
                  <span>Remember me</span>
                </label>
                <span className="login-help-text">Akses akun sekolah</span>
              </div>

              {error && <p role="alert" className="login-error">{error}</p>}

              <button type="submit" disabled={busy} className="login-submit">
                {busy ? 'Memeriksa…' : 'Sign In'}
                {!busy && <ArrowRight size={16} aria-hidden="true" />}
              </button>
            </form>

            <p className="login-footer">SMK Tutwuri Handayani · e-Rapor</p>
          </div>
        </div>

        <div className="login-illustration-panel">
          <img
            src="/images/login-teachers.svg"
            alt="Bapak dan ibu guru sedang mengerjakan rapor sekolah melalui laptop"
            className="login-illustration"
          />
        </div>
      </section>
    </main>
  );
}
