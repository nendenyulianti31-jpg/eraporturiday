import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, Building2, Eye, EyeOff, LockKeyhole, Moon,
  ShieldCheck, Sun, UserRound
} from 'lucide-react';
import { useAuth } from '../AuthContext.jsx';
import { api } from '../api.js';
import { DEFAULT_PORTAL_CONTENT, mergePortalContent } from './portalContentDefaults.js';
import './siakad-login.css';

const REMEMBERED_USERNAME_KEY = 'erapor.remembered.username';

function getRememberedUsername() {
  try { return window.localStorage.getItem(REMEMBERED_USERNAME_KEY) || ''; } catch { return ''; }
}

function landingPath(user) {
  const roles = Array.isArray(user?.roles) ? user.roles : [];
  if (roles.includes('ADMIN')) return '/admin';
  if (roles.length === 1 && roles.includes('SISWA')) return '/siswa';
  if (roles.length) return '/dashboard';
  return '/role-access';
}

function getInitialTheme() {
  if (typeof document === 'undefined') return 'light';
  return document.documentElement.getAttribute('data-theme') || 'light';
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
  const [branding, setBranding] = useState(() => ({
    schoolName: 'SMK Tutwuri Handayani Cimahi',
    schoolAddress: '',
    systemName: 'SIAKAD',
    schoolLogoDataUrl: '',
    portalContent: DEFAULT_PORTAL_CONTENT
  }));
  const [themeMode, setThemeMode] = useState(getInitialTheme);
  const [now, setNow] = useState(() => new Date());
  const pageRef = useRef(null);
  const loginSubmitLock = useRef(false);
  const content = mergePortalContent(branding.portalContent);
  const contact = content.contact || {};

  useEffect(() => {
    let active = true;
    api.getLoginSettings()
      .then((settings) => {
        if (!active) return;
        setBranding((current) => ({
          ...current,
          ...settings,
          portalContent: mergePortalContent(settings?.portalContent)
        }));
      })
      .catch(() => {
        // Branding hanya pelengkap; form autentikasi tetap dapat digunakan.
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const syncTheme = () => setThemeMode(getInitialTheme());
    syncTheme();
    window.addEventListener('themechange', syncTheme);
    return () => window.removeEventListener('themechange', syncTheme);
  }, []);

  useEffect(() => {
    if (!pageRef.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo('.siakad-auth-identity, .siakad-auth-card', { y: 14, opacity: 0 }, {
        y: 0, opacity: 1, duration: .52, stagger: .08, ease: 'power2.out'
      });
      gsap.fromTo('.siakad-auth-control, .siakad-auth-options, .siakad-auth-submit', { y: 7, opacity: 0 }, {
        y: 0, opacity: 1, duration: .3, stagger: .055, delay: .18, ease: 'power2.out'
      });
    }, pageRef);
    return () => ctx.revert();
  }, []);

  if (user) return <Navigate to={landingPath(user)} replace />;

  function toggleTheme() {
    const nextTheme = themeMode === 'dark' ? 'light' : 'dark';
    if (window.reatozTheme?.set) {
      window.reatozTheme.set(nextTheme);
      return;
    }
    document.documentElement.setAttribute('data-theme', nextTheme);
    document.documentElement.setAttribute('data-bs-theme', nextTheme);
    setThemeMode(nextTheme);
  }

  async function submit(event) {
    event.preventDefault();
    if (loginSubmitLock.current || busy) return;
    loginSubmitLock.current = true;
    setError('');
    setBusy(true);
    try {
      try {
        if (rememberUsername) window.localStorage.setItem(REMEMBERED_USERNAME_KEY, username.trim());
        else window.localStorage.removeItem(REMEMBERED_USERNAME_KEY);
      } catch {
        // Preferensi username opsional; kegagalan penyimpanan tidak menghalangi login.
      }
      const signedInUser = await login(username.trim(), password);
      navigate(landingPath(signedInUser), { replace: true });
    } catch (requestError) {
      setError(requestError?.message || 'Tidak dapat masuk. Periksa kembali ID akun dan kata sandi Anda.');
    } finally {
      loginSubmitLock.current = false;
      setBusy(false);
    }
  }

  const schoolName = branding.schoolName || 'SMK Tutwuri Handayani Cimahi';
  const dateLabel = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  }).format(now);
  const clockLabel = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
  }).format(now);

  return (
    <main ref={pageRef} className="siakad-login-page">
      <header className="siakad-auth-topbar">
        <div className="siakad-auth-topbar-inner">
          <button type="button" className="siakad-auth-back" onClick={() => navigate('/')}>
            <ArrowLeft size={17} aria-hidden="true" />
            <span>Kembali ke portal publik</span>
          </button>
          <button
            type="button"
            className="siakad-auth-theme"
            onClick={toggleTheme}
            aria-label={themeMode === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
            title={themeMode === 'dark' ? 'Mode terang' : 'Mode gelap'}
          >
            {themeMode === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
      </header>

      <div className="siakad-auth-shell">
        <div className="siakad-auth-grid">
          <section className="siakad-auth-identity" aria-label="Identitas sekolah dan layanan">
            <div className="siakad-auth-brand">
              <span className="siakad-auth-logo">
                {branding.schoolLogoDataUrl
                  ? <img src={branding.schoolLogoDataUrl} alt={'Logo ' + schoolName} />
                  : <ShieldCheck size={26} strokeWidth={1.7} aria-hidden="true" />}
              </span>
              <span>
                <strong>{branding.systemName || 'SIAKAD'}</strong>
                <small>{schoolName}</small>
              </span>
            </div>

            <div className="siakad-auth-intro">
              <span className="siakad-auth-kicker">SATU AKUN SEKOLAH</span>
              <h1>Satu akun untuk sekolah Anda.</h1>
              <p>Masuk sekali untuk mengakses Presensi harian dan layanan akademik SIAKAD.</p>
            </div>

            <div className="siakad-auth-clock">
              <strong>{clockLabel} WIB</strong>
              <span>{dateLabel}</span>
            </div>

            <div className="siakad-auth-services" aria-label="Layanan sekolah">
              <div className="siakad-auth-services-head">Layanan terintegrasi</div>
              <div className="siakad-auth-service-row">
                <span className="siakad-auth-service-icon"><Building2 size={17} /></span>
                <span><strong>SIAKAD</strong><small>Akademik, e-Rapor, dan administrasi sesuai hak akses.</small></span>
              </div>
              <div className="siakad-auth-service-row">
                <span className="siakad-auth-service-icon"><ShieldCheck size={17} /></span>
                <span><strong>Presensi</strong><small>Dibuka melalui sesi SSO setelah akun sekolah terverifikasi.</small></span>
              </div>
            </div>

            <div className="siakad-auth-address">
              <span>{branding.schoolAddress || contact.fullAddress || contact.address || 'SMK Tutwuri Handayani Cimahi'}</span>
              {contact.email && <a href={'mailto:' + contact.email}>{contact.email}</a>}
            </div>
          </section>

          <section className="siakad-auth-card-wrap" aria-label="Form masuk SIAKAD">
            <div className="siakad-auth-mobile-brand">
              <div className="siakad-auth-brand">
                <span className="siakad-auth-logo">
                  {branding.schoolLogoDataUrl
                    ? <img src={branding.schoolLogoDataUrl} alt={'Logo ' + schoolName} />
                    : <ShieldCheck size={23} strokeWidth={1.7} aria-hidden="true" />}
                </span>
                <span><strong>{branding.systemName || 'SIAKAD'}</strong><small>{schoolName}</small></span>
              </div>
              <span className="siakad-auth-mobile-clock">{clockLabel} WIB</span>
            </div>

            <div className="siakad-auth-card">
              <div className="siakad-auth-card-heading">
                <span className="siakad-auth-kicker">AKSES PENGGUNA</span>
                <h2>Masuk ke SIAKAD</h2>
                <p>{content.login.description || 'Gunakan NIS, NIP, atau email sekolah.'}</p>
              </div>

              <form onSubmit={submit} className="siakad-auth-form">
                <div className="siakad-auth-control">
                  <label htmlFor="siakad-login-username">ID / Email sekolah</label>
                  <div className="siakad-auth-input-wrap">
                    <UserRound size={18} aria-hidden="true" />
                    <input
                      id="siakad-login-username"
                      type="text"
                      autoComplete="username"
                      autoCapitalize="none"
                      spellCheck="false"
                      value={username}
                      onChange={(event) => setUsername(event.target.value)}
                      placeholder="NIS, NIP, atau email sekolah"
                      required
                    />
                  </div>
                </div>

                <div className="siakad-auth-control">
                  <label htmlFor="siakad-login-password">Kata sandi</label>
                  <div className="siakad-auth-input-wrap siakad-auth-password-wrap">
                    <LockKeyhole size={18} aria-hidden="true" />
                    <input
                      id="siakad-login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder="Masukkan kata sandi"
                      required
                    />
                    <button
                      type="button"
                      className="siakad-auth-password-toggle"
                      onClick={() => setShowPassword((visible) => !visible)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                      aria-pressed={showPassword}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <div className="siakad-auth-options">
                  <label>
                    <input type="checkbox" checked={rememberUsername} onChange={(event) => setRememberUsername(event.target.checked)} />
                    <span>Ingat ID akun</span>
                  </label>
                  <span>{content.login.helpText || 'Butuh bantuan? Hubungi operator sekolah.'}</span>
                </div>

                {error && <div className="siakad-auth-error" role="alert">{error}</div>}

                <button type="submit" className="siakad-auth-submit" disabled={busy}>
                  <span>{busy ? 'Memeriksa akun…' : 'Masuk'}</span>
                  {!busy && <ArrowRight size={18} aria-hidden="true" />}
                  {busy && <span className="siakad-auth-spinner" aria-hidden="true" />}
                </button>
              </form>

              <p className="siakad-auth-card-footer">
                Gunakan akun sekolah yang telah diberikan. Reset kata sandi dilakukan melalui operator sekolah.
              </p>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
