import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, LockKeyhole, School, UserRound } from 'lucide-react';
import { useAuth } from '../AuthContext.jsx';
import { api } from '../api.js';
import { DEFAULT_PORTAL_CONTENT, mergePortalContent } from './portalContentDefaults.js';

const REMEMBERED_USERNAME_KEY = 'erapor.remembered.username';
const LOGIN_IMAGE_URL_CACHE_KEY = 'erapor.login.image.url';

function getCachedLoginImageUrl() {
  try { return window.localStorage.getItem(LOGIN_IMAGE_URL_CACHE_KEY) || ''; } catch { return ''; }
}

function getRememberedUsername() {
  try { return window.localStorage.getItem(REMEMBERED_USERNAME_KEY) || ''; } catch { return ''; }
}

function landingPath(user) {
  const roles = Array.isArray(user?.roles) ? user.roles : [];
  if (roles.includes('ADMIN')) return '/admin';
  if (roles.length) return '/dashboard';
  return '/role-access';
}

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState(getRememberedUsername);
  const [password, setPassword] = useState('');
  const [rememberUsername, setRememberUsername] = useState(() => Boolean(getRememberedUsername()));
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [branding, setBranding] = useState(() => ({ schoolName: 'SMK Tutwuri Handayani', systemName: 'SIAKAD', schoolLogoDataUrl: '', loginImageUrl: getCachedLoginImageUrl(), portalContent: DEFAULT_PORTAL_CONTENT }));
  const pageRef = useRef(null);
  const loginSubmitLock = useRef(false);
  const loginCopy = mergePortalContent(branding.portalContent).login;

  useEffect(() => {
    let active = true;
    api.getLoginSettings()
      .then((settings) => {
        if (!active) return;
        const imageUrl = String(settings?.loginImageUrl || '');
        // Tampilkan URL terakhir sejak render pertama; simpan URL terbaru untuk kunjungan berikutnya.
        try {
          if (imageUrl) window.localStorage.setItem(LOGIN_IMAGE_URL_CACHE_KEY, imageUrl);
          else window.localStorage.removeItem(LOGIN_IMAGE_URL_CACHE_KEY);
        } catch { /* Cache hanya optimasi; login tetap berjalan tanpa localStorage. */ }
        if (imageUrl) {
          // Mulai unduh gambar segera setelah URL branding diterima, dengan prioritas tinggi.
          const image = new window.Image();
          image.fetchPriority = 'high';
          image.decoding = 'async';
          image.src = imageUrl;
        }
        setBranding((current) => ({ ...current, ...settings, portalContent: mergePortalContent(settings?.portalContent) }));
      })
      .catch(() => { /* Login tetap tersedia meski pengaturan branding publik belum dapat dimuat. */ });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!pageRef.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo('.login-reference-card', { y: 14, opacity: 0 }, {
        y: 0, opacity: 1, duration: .55, ease: 'power2.out',
      });
      gsap.fromTo('.login-form-brand, .login-welcome, .login-form-control, .login-options, .login-submit', {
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
    if (loginSubmitLock.current) return;
    loginSubmitLock.current = true;
    setError('');
    setBusy(true);
    try {
      try {
        if (rememberUsername) window.localStorage.setItem(REMEMBERED_USERNAME_KEY, username.trim());
        else window.localStorage.removeItem(REMEMBERED_USERNAME_KEY);
      } catch { /* Login tetap dapat berjalan saat penyimpanan browser dibatasi. */ }
      const signedInUser = await login(username.trim(), password);
      navigate(landingPath(signedInUser), { replace: true });
    } catch (requestError) {
      setError(requestError.message || 'Tidak dapat masuk. Periksa username dan password Anda.');
    } finally {
      loginSubmitLock.current = false;
      setBusy(false);
    }
  }

  return (
    <main ref={pageRef} className="login-page">
      <section className="login-reference-card" aria-label="Masuk ke e-Rapor SMK Tutwuri Handayani">
        <div className="login-form-panel">
          <div className="login-form-content">
            <div className="login-form-brand">
              <div className="login-brand-logo">
                {branding.schoolLogoDataUrl
                  ? <img src={branding.schoolLogoDataUrl} alt={`Logo ${branding.schoolName || 'sekolah'}`} />
                  : <School aria-hidden="true" size={27} strokeWidth={2.2} />}
              </div>
              <div className="login-brand-identity">
                <span className="login-brand-name">{branding.systemName || 'e-Rapor'}</span>
                <span className="login-brand-school">{branding.schoolName || 'SMK Tutwuri Handayani'}</span>
              </div>
            </div>

            <div className="login-welcome">
              <h1>{loginCopy.title}</h1>
              <p>{loginCopy.description}</p>
            </div>

            <form onSubmit={submit} className="login-form">
              <div className="login-input-stack">
                <div className="login-form-control">
                  <label className="sr-only" htmlFor="username">Username</label>
                  <UserRound className="login-input-icon" size={20} aria-hidden="true" />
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
                  <LockKeyhole className="login-input-icon" size={20} aria-hidden="true" />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="login-input login-password-input"
                    placeholder="Password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    className="login-password-toggle"
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  >
                    {showPassword ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
                  </button>
                </div>
              </div>

              <div className="login-options">
                <label className="login-remember">
                  <input
                    type="checkbox"
                    checked={rememberUsername}
                    onChange={(event) => setRememberUsername(event.target.checked)}
                  />
                  <span>Ingat username</span>
                </label>
                <span className="login-help-text">{loginCopy.helpText}</span>
              </div>

              {error && <p role="alert" className="login-error">{error}</p>}

              <button type="submit" disabled={busy} className="login-submit">
                {busy ? 'Memeriksa akun…' : 'Masuk'}
                {!busy && <ArrowRight size={18} aria-hidden="true" />}
              </button>
            </form>

          </div>
        </div>

        <div className={`login-illustration-panel ${branding.loginImageUrl ? 'has-image' : ''}`} aria-hidden="true">
          {branding.loginImageUrl && <img src={branding.loginImageUrl} alt="" className="login-illustration" loading="eager" fetchPriority="high" decoding="async" />}
          <div className="login-visual-accent login-visual-accent-one" />
          <div className="login-visual-accent login-visual-accent-two" />
          <div className="login-visual-glow" />
          <svg className="login-wave-edge" viewBox="0 0 220 1000" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 0 H220 C174 72 158 132 180 205 C204 280 133 337 151 414 C169 492 211 548 172 624 C136 694 155 759 193 824 C220 878 177 940 151 1000 H0 Z" fill="#fff" />
          </svg>
        </div>
      </section>
    </main>
  );
}
