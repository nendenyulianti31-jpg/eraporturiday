import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';
import { api } from '../api.js';
import { USER_ROLE_LABELS } from '../adminConfig.js';
import './login-gemini.css';

const THEME_KEY = 'siakad-theme';
const SESSION_KEY = 'siakad-session';
const DEFAULT_SERVICE_KEY = 'siakad-default-service';

function safeRead(key, storageName) {
  try {
    const store = storageName === 'session' ? window.sessionStorage : window.localStorage;
    return store.getItem(key) || '';
  } catch { return ''; }
}
function safeWrite(key, value, storageName) {
  try {
    const store = storageName === 'session' ? window.sessionStorage : window.localStorage;
    if (value === null || value === undefined || value === '') store.removeItem(key);
    else store.setItem(key, String(value));
    return true;
  } catch { return false; }
}
function themeNow() {
  if (typeof document === 'undefined') return 'light';
  return document.documentElement.getAttribute('data-theme') || safeRead(THEME_KEY) || 'light';
}
function rolePath(user) {
  const roles = Array.isArray(user?.roles) ? user.roles : [];
  if (roles.includes('ADMIN')) return '/admin';
  if (roles.length === 1 && roles.includes('SISWA')) return '/siswa';
  if (roles.length) return '/dashboard';
  return '/role-access';
}
function roleText(user) {
  const roles = Array.isArray(user?.roles) ? user.roles : [];
  return roles.map((role) => USER_ROLE_LABELS[role] || role.replaceAll('_', ' ')).join(' · ') || 'Pengguna sekolah';
}
function jakartaNow() {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
  }).formatToParts(now);
  const get = (name) => parts.find((part) => part.type === name)?.value || '00';
  const hour = Number(get('hour')) % 24;
  const minute = Number(get('minute'));
  const day = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  }).format(now);
  return { hour, minutes: hour * 60 + minute, time: get('hour') + ':' + get('minute') + ':' + get('second'), shortTime: get('hour') + ':' + get('minute'), date: day };
}
function greeting(hour) {
  if (hour >= 4 && hour < 11) return 'Selamat pagi';
  if (hour >= 11 && hour < 15) return 'Selamat siang';
  if (hour >= 15 && hour < 18) return 'Selamat sore';
  return 'Selamat malam';
}
function initialOf(user) {
  const words = String(user?.fullName || user?.username || 'SIAKAD').trim().split(/\s+/).filter(Boolean);
  return (words[0]?.[0] || 'S').toUpperCase() + (words[1]?.[0] || '').toUpperCase();
}
function DemoChips({ onFill }) {
  const demos = [
    { label: 'Siswa', username: import.meta.env.VITE_DEMO_SISWA_USERNAME, password: import.meta.env.VITE_DEMO_SISWA_PASSWORD },
    { label: 'Guru', username: import.meta.env.VITE_DEMO_GURU_USERNAME, password: import.meta.env.VITE_DEMO_GURU_PASSWORD },
    { label: 'Admin', username: import.meta.env.VITE_DEMO_ADMIN_USERNAME, password: import.meta.env.VITE_DEMO_ADMIN_PASSWORD }
  ].filter((item) => item.username && item.password);
  if (!import.meta.env.DEV || !demos.length) return null;
  return (
    <div className="demo-section">
      <div className="demo-row">
        <span className="demo-label">Akun pengujian:</span>
        <div className="demo-chips">
          {demos.map((item) => (
            <button type="button" className="chip-btn" key={item.label} onClick={() => onFill(item.username, item.password)}>{item.label}</button>
          ))}
        </div>
      </div>
      <p className="demo-note">Hanya tersedia pada lingkungan pengembangan.</p>
    </div>
  );
}

function ShieldIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l8 3.6v6.2c0 4.4-3.3 7.6-8 9.2-4.7-1.6-8-4.8-8-9.2V6.6L12 3Z"/><path d="M8.5 13.5c1.2-.8 2.4-.8 3.5 0 1.1-.8 2.3-.8 3.5 0"/></svg>;
}
function CalendarIcon() {
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="M9 16l2 2 4-4"/></svg>;
}
function SchoolIcon() {
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l9 4.5-9 4.5-9-4.5L12 3Z"/><path d="M3 12l9 4.5 9-4.5"/><path d="M3 16.5L12 21l9-4.5"/></svg>;
}
function BackIcon() {
  return <svg className="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/></svg>;
}
function EyeIcon({ hidden }) {
  return <svg id="eye-icon" className="icon" viewBox="0 0 24 24" aria-hidden="true">{hidden ? <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></> : <><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c6.5 0 10 8 10 8a17.6 17.6 0 0 1-2.16 3.19"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/><path d="M6.61 6.61A17.8 17.8 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/></>}</svg>;
}
function ThemeIcon({ theme }) {
  return theme === 'dark'
    ? <svg className="icon icon-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
    : <svg className="icon icon-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>;
}

export default function LoginPage() {
  const { user, token, loading, login, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const queryService = useMemo(() => {
    const value = new URLSearchParams(location.search).get('service')?.toLowerCase();
    return value === 'presensi' || value === 'siakad' ? value : '';
  }, [location.search]);
  const [stage, setStage] = useState('login');
  const [stageUser, setStageUser] = useState(null);
  const [username, setUsername] = useState(() => safeRead('erapor.remembered.username'));
  const [password, setPassword] = useState('');
  const [rememberDevice, setRememberDevice] = useState(true);
  const [rememberService, setRememberService] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [busy, setBusy] = useState(false);
  const [submitState, setSubmitState] = useState('idle');
  const [error, setError] = useState('');
  const [activeHint, setActiveHint] = useState('');
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotId, setForgotId] = useState('');
  const [theme, setTheme] = useState(themeNow);
  const [now, setNow] = useState(jakartaNow);
  const [branding, setBranding] = useState({ schoolName: 'SMK Tutwuri Handayani Cimahi', schoolAddress: 'Jl. Encep Kartawiria No. 93, Citeureup, Kec. Cimahi Utara, Kota Cimahi 40512', systemName: 'SIAKAD' });
  const [toast, setToast] = useState('');
  const [devDemo, setDevDemo] = useState({ username: '', password: '' });
  const timerRef = useRef(null);
  const stageUserRef = useRef(null);
  const passwordRef = useRef(null);
  const lastFocusRef = useRef(null);
  const serviceQueryRef = useRef(queryService);
  const autoLaunchRef = useRef('');
  const autoPopupRef = useRef(null);
  const autoLaunchedRef = useRef(false);
  const [loginReady, setLoginReady] = useState(false);
  const isAdmin = (Array.isArray(stageUser?.roles || user?.roles) ? (stageUser?.roles || user?.roles) : []).includes('ADMIN');

  useEffect(() => {
    if (!loading && !loginReady) setLoginReady(true);
  }, [loading, loginReady]);

  useEffect(() => {
    if (user && !stageUser) {
      setStageUser(user);
      setStage('chooser');
    }
  }, [user, stageUser]);

  useEffect(() => {
    if (!loginReady) return undefined;
    let active = true;
    api.getLoginSettings().then((settings) => {
      if (!active) return;
      setBranding((current) => ({
        ...current,
        schoolName: settings?.schoolName || current.schoolName,
        schoolAddress: settings?.schoolAddress || current.schoolAddress
      }));
    }).catch(() => {});
    return () => { active = false; };
  }, [loginReady]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(jakartaNow()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const sync = (event) => setTheme(event.detail || themeNow());
    window.addEventListener('themechange', sync);
    return () => window.removeEventListener('themechange', sync);
  }, []);

  useEffect(() => () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
  }, []);

  useEffect(() => {
    if (!forgotOpen) return undefined;
    lastFocusRef.current = document.activeElement;
    const focusId = window.requestAnimationFrame(() => document.getElementById('forgot-input')?.focus());
    const onEscape = (event) => { if (event.key === 'Escape') setForgotOpen(false); };
    window.addEventListener('keydown', onEscape);
    return () => {
      window.cancelAnimationFrame(focusId);
      window.removeEventListener('keydown', onEscape);
      lastFocusRef.current?.focus?.();
    };
  }, [forgotOpen]);

  useEffect(() => {
    if (!user || !token || stage !== 'chooser' || !autoLaunchRef.current || autoLaunchedRef.current) return undefined;
    const service = autoLaunchRef.current;
    autoLaunchedRef.current = true;
    const popup = autoPopupRef.current;
    autoLaunchRef.current = '';
    if (service === 'siakad') {
      navigate(rolePath(user), { replace: true });
      return undefined;
    }
    let active = true;
    (async () => {
      try {
        if (!popup) throw new Error('Browser memblokir tab baru. Pilih Presensi sekali lagi untuk melanjutkan.');
        const result = await api.issuePresensiSsoTicket(token);
        if (!result?.ticket) throw new Error('Layanan Presensi belum dapat dibuka.');
        const base = String(import.meta.env.VITE_PRESENSI_URL || '').trim();
        const target = new URL(base, window.location.origin);
        if (target.protocol !== 'https:') throw new Error('Alamat Presensi harus menggunakan HTTPS.');
        target.hash = new URLSearchParams({ sso: result.ticket }).toString();
        if (active) {
          popup.location.replace(target.toString());
          navigate(rolePath(user), { replace: true });
        } else {
          try { popup.close(); } catch {}
        }
      } catch (requestError) {
        try { popup?.close?.(); } catch {}
        if (active) {
          setError(requestError?.message || 'Presensi belum dapat dibuka.');
          setStage('chooser');
        }
      }
    })();
    return () => { active = false; };
  }, [user, token, stage, navigate]);

  useEffect(() => {
    const root = document.querySelector('.gemini-login-root');
    if (!root) return undefined;
    const rows = [
      [root.querySelector('#status-row-presensi'), root.querySelector('[data-choose="presensi"]')],
      [root.querySelector('#status-row-siakad'), root.querySelector('[data-choose="siakad"]')]
    ];
    const cleanup = [];
    rows.forEach(([statusRow, card]) => {
      if (!statusRow || !card) return;
      const on = () => statusRow.classList.add('is-highlighted');
      const off = () => statusRow.classList.remove('is-highlighted');
      card.addEventListener('pointerenter', on);
      card.addEventListener('pointerleave', off);
      card.addEventListener('focus', on);
      card.addEventListener('blur', off);
      cleanup.push(() => {
        card.removeEventListener('pointerenter', on);
        card.removeEventListener('pointerleave', off);
        card.removeEventListener('focus', on);
        card.removeEventListener('blur', off);
      });
    });
    return () => cleanup.forEach((fn) => fn());
  }, [stage, stageUser, isAdmin]);

  function showToast(message) {
    setToast(message);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setToast(''), 2500);
  }

  function changeTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    try { window.reatozTheme?.set(next); } catch {}
    document.documentElement.setAttribute('data-theme', next);
    document.documentElement.setAttribute('data-bs-theme', next);
    safeWrite(THEME_KEY, next);
    window.dispatchEvent(new CustomEvent('themechange', { detail: next }));
    setTheme(next);
  }

  function clearQuery() {
    serviceQueryRef.current = '';
    navigate('/login', { replace: true });
  }

  function saveIdentitySession(currentUser) {
    const payload = JSON.stringify({
      userId: currentUser?.userId || '',
      username: currentUser?.username || '',
      fullName: currentUser?.fullName || '',
      roles: Array.isArray(currentUser?.roles) ? currentUser.roles : [],
      savedAt: new Date().toISOString()
    });
    safeWrite(SESSION_KEY, payload, rememberDevice ? 'local' : 'session');
    if (rememberDevice) safeWrite('erapor.remembered.username', username.trim(), 'local');
  }

  function fillDemo(id, pass) {
    setUsername(id);
    setPassword(pass);
    setDevDemo({ username: id, password: pass });
    setError('');
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError('');
    const cleanId = username.trim();
    if (cleanId.length < 3) { setError('Masukkan NIS, NIP, email, atau username sekolah.'); return; }
    if (password.length < 1) { setError('Masukkan kata sandi Anda.'); return; }

    const storedService = safeRead(DEFAULT_SERVICE_KEY);
    const targetService = queryService || storedService || '';
    if (targetService === 'presensi') {
      autoPopupRef.current = window.open('about:blank', '_blank');
      try { if (autoPopupRef.current) autoPopupRef.current.opener = null; } catch {}
    }
    autoLaunchRef.current = targetService;
    autoLaunchedRef.current = false;
    setBusy(true);
    setSubmitState('loading');
    try {
      const signedInUser = await login(cleanId, password);
      stageUserRef.current = signedInUser;
      setStageUser(signedInUser);
      saveIdentitySession(signedInUser);
      if (signedInUser?.mustChangePassword) {
        setSubmitState('done');
        navigate(rolePath(signedInUser), { replace: true });
        return;
      }
      setSubmitState('done');
      timerRef.current = window.setTimeout(() => {
        setStage('chooser');
        setBusy(false);
        setSubmitState('idle');
      }, 420);
    } catch (requestError) {
      try { autoPopupRef.current?.close?.(); } catch {}
      autoPopupRef.current = null;
      autoLaunchRef.current = '';
      autoLaunchedRef.current = false;
      setError(requestError?.message || 'Akun belum dapat diverifikasi. Periksa kembali ID dan kata sandi.');
      setBusy(false);
      setSubmitState('idle');
    }
  }

  function chooseSiakad() {
    if (!stageUser) return;
    if (rememberService) safeWrite(DEFAULT_SERVICE_KEY, 'siakad');
    else safeWrite(DEFAULT_SERVICE_KEY, '');
    navigate(rolePath(stageUser), { replace: true });
  }

  async function choosePresensi() {
    if (!stageUser || isAdmin) return;
    const popup = window.open('about:blank', '_blank');
    if (!popup) { setError('Browser memblokir tab baru. Izinkan pop-up untuk membuka Presensi.'); return; }
    try { popup.opener = null; } catch {}
    const targetBase = String(import.meta.env.VITE_PRESENSI_URL || '').trim();
    if (!targetBase) {
      popup.close();
      setError('Alamat aplikasi Presensi belum dikonfigurasi.');
      return;
    }
    if (rememberService) safeWrite(DEFAULT_SERVICE_KEY, 'presensi');
    else safeWrite(DEFAULT_SERVICE_KEY, '');
    setError('');
    setBusy(true);
    try {
      if (!token) throw new Error('Sesi akun belum siap. Silakan pilih layanan sekali lagi.');
      const result = await api.issuePresensiSsoTicket(token);
      if (!result?.ticket) throw new Error('SIAKAD tidak menerbitkan tiket Presensi.');
      const target = new URL(targetBase, window.location.origin);
      if (target.protocol !== 'https:') throw new Error('Alamat aplikasi Presensi harus menggunakan HTTPS.');
      target.hash = new URLSearchParams({ sso: result.ticket }).toString();
      popup.location.replace(target.toString());
      navigate(rolePath(stageUser), { replace: true });
    } catch (requestError) {
      try { popup.close(); } catch {}
      setError(requestError?.message || 'Presensi belum dapat dibuka. Coba kembali.');
      setBusy(false);
    }
  }

  async function changeAccount() {
    if (user) {
      try { await logout(); } catch {}
    }
    safeWrite(SESSION_KEY, '');
    safeWrite(DEFAULT_SERVICE_KEY, '');
    setStageUser(null);
    setUsername('');
    setPassword('');
    setStage('login');
    setError('');
    setBusy(false);
  }

  const activeUser = stageUser || user;
  const identity = {
    name: branding.schoolName || 'SMK Tutwuri Handayani Cimahi',
    role: roleText(activeUser),
    fullName: activeUser?.fullName || activeUser?.username || '',
    initials: initialOf(activeUser)
  };
  const presensiPriority = now.minutes >= 360 && now.minutes <= 510;
  const deepLink = queryService || safeRead(DEFAULT_SERVICE_KEY);
  const showLoginTitle = queryService === 'presensi' ? 'Masuk ke Presensi' : queryService === 'siakad' ? 'Masuk ke SIAKAD' : 'Masuk ke SIAKAD';
  const devDemo = import.meta.env.DEV ? undefined : null;

  useEffect(() => {
    if (!stageUser || stage !== 'chooser') return undefined;
    const targetService = autoLaunchRef.current;
    if (!targetService || autoLaunchedRef.current) return undefined;
    autoLaunchedRef.current = true;
  }, [stageUser, stage, token]);

  if (loading || !loginReady) {
    return <div className="gemini-login-root"><div className="portal-loading"><span className="portal-loading-ring"/><span>Menyiapkan halaman masuk...</span></div></div>;
  }

  return (
    <div className="gemini-login-root">
      <header id="auth-topbar" className="auth-topbar enter">
        <div className="topbar-inner">
          <button type="button" className="nav-text-btn" onClick={() => navigate('/')}>
            <BackIcon/><span>Kembali ke portal publik</span>
          </button>
          <button type="button" className="icon-btn theme-btn" onClick={changeTheme} aria-label="Ganti mode terang atau gelap">
            <ThemeIcon theme={theme}/>
          </button>
        </div>
      </header>

      <main id="auth-shell" className="auth-shell">
        <div className="split-grid">
          <section className="identity-panel enter delay-1" aria-label="Identitas sekolah dan status layanan">
            <div className="brand-lockup">
              <span className="brand-mark"><ShieldIcon/></span>
              <div><span className="brand-wordmark">SIAKAD</span><span className="brand-sub">SMK Tutwuri Handayani Cimahi</span></div>
            </div>
            <h1 className="identity-heading">Satu akun untuk sekolah Anda.</h1>
            <p className="identity-lead">Masuk sekali untuk mengakses Presensi harian dan layanan akademik SIAKAD.</p>
            <div className="live-clock-block">
              <div id="desktop-clock" className="clock-time">{now.time} WIB</div>
              <div id="desktop-date" className="clock-date">{now.date}</div>
            </div>
            <div className="service-status-card" aria-label="Status layanan sekolah">
              <div className="status-card-head">Status layanan</div>
              <div id="status-row-presensi" className="status-row-item">
                <span className="status-name">Presensi</span><span className="status-state"><span className={isAdmin ? 'dot-warn' : 'dot-ok'}/>{isAdmin ? 'Tidak tersedia untuk Admin' : 'Layanan siap digunakan'}</span>
              </div>
              <div id="status-row-siakad" className="status-row-item">
                <span className="status-name">SIAKAD</span><span className="status-state"><span className="dot-ok"/>{activeUser ? 'Akun terverifikasi' : 'Menunggu autentikasi akun'}</span>
              </div>
            </div>
            <div className="identity-address">
              <span>Jl. Encep Kartawiria No. 93, Citeureup, Kec. Cimahi Utara, Kota Cimahi 40512</span>
              <span className="identity-domain">siakad.smktutwurihandayani.sch.id</span>
              <a href="mailto:siakad@smktutwurihandayani.sch.id">siakad@smktutwurihandayani.sch.id</a>
            </div>
          </section>

          <div className="card-wrap enter delay-2">
            <div className="mobile-identity-head">
              <div className="brand-lockup">
                <span className="brand-mark"><ShieldIcon/></span>
                <div><span className="brand-wordmark">SIAKAD</span><span className="brand-sub">SMK Tutwuri Handayani</span></div>
              </div>
              <span id="mobile-clock" className="mobile-clock">{now.shortTime} WIB</span>
            </div>
            <div className="auth-card">
              {stage === 'login' ? (
                <section id="stage-login" className="stage-panel">
                  <h2 id="login-title" className="card-title">{showLoginTitle}</h2>
                  <p id="login-subtitle" className="card-subtitle">{queryService ? 'Setelah masuk, Anda diarahkan ke layanan pilihan ini.' : 'Gunakan NIS, NIP, atau email sekolah'}</p>
                  {queryService && <div id="deep-link-banner" className="deep-link-banner"><span>Tujuan langsung: {queryService === 'presensi' ? 'Presensi' : 'SIAKAD'}</span><button className="link-btn" type="button" onClick={clearQuery}>Ganti layanan</button></div>}
                  <form id="login-form" className="login-form" onSubmit={submit} noValidate>
                    <div className="field">
                      <label htmlFor="input-id" className="field-label">ID / Email sekolah</label>
                      <input id="input-id" type="text" className="input" autoComplete="username" autoCapitalize="none" spellCheck="false" placeholder="nama@smktutwurihandayani.sch.id" value={username} onChange={(event) => setUsername(event.target.value)} required/>
                      <div className="field-msg" aria-live="polite">{username.length > 0 && username.trim().length < 3 ? 'Mohon masukkan NIS, NIP, atau email sekolah.' : ''}</div>
                    </div>
                    <div className="field">
                      <label htmlFor="input-pass" className="field-label">Kata sandi</label>
                      <div className="input-wrap">
                        <input ref={passwordRef} id="input-pass" type={showPassword ? 'text' : 'password'} className="input has-toggle" autoComplete="current-password" placeholder="Masukkan kata sandi" value={password} onChange={(event) => setPassword(event.target.value)} onKeyDown={(event) => setCapsLock(event.getModifierState?.('CapsLock') || false)} onKeyUp={(event) => setCapsLock(event.getModifierState?.('CapsLock') || false)} required/>
                        <button type="button" id="pw-toggle" className="pw-toggle" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'} aria-pressed={showPassword}><EyeIcon hidden={!showPassword}/></button>
                      </div>
                      <div className={'field-msg' + (capsLock ? ' is-warn' : '')} aria-live="polite">{capsLock ? 'Caps Lock sedang aktif' : error && !error.toLowerCase().includes('akun') ? error : ''}</div>
                    </div>
                    <div className="utility-row">
                      <label className="check-label"><input type="checkbox" className="check-input" checked={rememberDevice} onChange={(event) => setRememberDevice(event.target.checked)}/><span>Ingat saya</span></label>
                      <button type="button" id="forgot-btn" className="link-btn" onClick={() => { setForgotId(username); setForgotOpen(true); }}>Lupa kata sandi</button>
                    </div>
                    {error && <div className="form-error" role="alert">{error}</div>}
                    <button type="submit" id="submit-btn" className={'btn btn-primary' + (submitState === 'done' ? ' is-ok' : '')} disabled={busy}>
                      <span className="submit-mask">
                        <span id="submit-idle" className={'submit-state' + (submitState === 'idle' ? '' : ' is-above')}>Masuk</span>
                        <span id="submit-loading" className={'submit-state' + (submitState === 'loading' ? '' : submitState === 'done' ? ' is-above' : ' is-below')}><span className="spinner" aria-hidden="true"/><span>Memeriksa akun...</span></span>
                        <span id="submit-done" className={'submit-state' + (submitState === 'done' ? '' : ' is-below')}><svg className="icon icon-sm check-draw" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6L9 17l-5-5" strokeWidth="2"/></svg><span>Berhasil masuk</span></span>
                      </span>
                    </button>
                  </form>
                  <DemoChips onFill={fillDemo}/>
                </section>
              ) : (
                <section id="stage-chooser" className="stage-panel">
                  <div className="chooser-stagger s1">
                    <h2 id="chooser-greeting" className="chooser-greeting">{greeting(now.hour)}, {activeUser?.fullName || activeUser?.username || 'Warga sekolah'}</h2>
                    <p id="chooser-role" className="chooser-role">{identity.role} · SMK Tutwuri Handayani Cimahi</p>
                    <p className="chooser-prompt">Pilih layanan yang ingin dibuka</p>
                  </div>
                  <div id="service-stack" className="service-stack">
                    <button type="button" className={'service-card chooser-stagger s2' + (presensiPriority ? ' is-priority' : '') + (deepLink === 'presensi' ? ' is-priority' : '')} data-choose="presensi" onPointerEnter={() => setActiveHint('presensi')} onPointerLeave={() => setActiveHint('')} onFocus={() => setActiveHint('presensi')} onBlur={() => setActiveHint('')} onClick={choosePresensi} disabled={isAdmin || busy}>
                      <span className="svc-icon-box"><CalendarIcon/></span>
                      <span className="svc-body">
                        <span className="svc-head"><span className="svc-title">Presensi</span>{presensiPriority && !isAdmin && <span className="svc-badge">Waktunya presensi masuk</span>}</span>
                        <span className="svc-desc">Absensi masuk dan pulang, riwayat kehadiran, serta pengajuan izin.</span>
                        <span className="svc-status"><span className={isAdmin ? 'dot-warn' : 'dot-ok'}/>{isAdmin ? 'Tidak tersedia untuk akun Admin' : 'Buka layanan Presensi hari ini'}</span>
                      </span>
                      <svg className="icon svc-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>
                    </button>
                    <button type="button" className="service-card chooser-stagger s3" data-choose="siakad" onPointerEnter={() => setActiveHint('siakad')} onPointerLeave={() => setActiveHint('')} onFocus={() => setActiveHint('siakad')} onBlur={() => setActiveHint('')} onClick={chooseSiakad}>
                      <span className="svc-icon-box"><SchoolIcon/></span>
                      <span className="svc-body">
                        <span className="svc-head"><span className="svc-title">SIAKAD</span></span>
                        <span className="svc-desc">Jadwal pelajaran, nilai dan e-Rapor, administrasi, serta layanan sekolah.</span>
                        <span className="svc-status"><span className="dot-accent"/>{activeUser ? 'Akun siap masuk ke ruang akademik' : 'Layanan akademik sekolah'}</span>
                      </span>
                      <svg className="icon svc-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>
                    </button>
                  </div>
                  <div className="chooser-footer chooser-stagger s4">
                    <label className="check-label"><input id="remember-service" type="checkbox" className="check-input" checked={rememberService} onChange={(event) => setRememberService(event.target.checked)}/><span>Ingat dan langsung buka pilihan ini lain kali</span></label>
                    <div className="chooser-logout-row"><button type="button" className="link-btn" onClick={changeAccount}>Ganti akun / Keluar</button></div>
                    {busy && <div className="field-msg">Menyiapkan layanan pilihan...</div>}
                  </div>
                </section>
              )}
            </div>
          </div>
        </div>
      </main>

      {forgotOpen && (
        <div id="forgot-modal" className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="forgot-title" onMouseDown={(event) => { if(event.target === event.currentTarget) setForgotOpen(false); }}>
          <div className="modal-dialog">
            <div className="modal-head"><h2 id="forgot-title" className="modal-title">Bantuan kata sandi</h2><button type="button" className="icon-btn" aria-label="Tutup" onClick={() => setForgotOpen(false)}><svg className="icon" viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12"/></svg></button></div>
            <p className="modal-help">Untuk keamanan akun, pengaturan ulang kata sandi dibantu oleh operator sekolah.</p>
            <div className="forgot-support"><span>ID akun</span><strong>{forgotId || 'Belum diisi'}</strong></div>
            <a className="btn btn-primary" href={'mailto:siakad@smktutwurihandayani.sch.id?subject=' + encodeURIComponent('Bantuan kata sandi SIAKAD') + '&body=' + encodeURIComponent('Nama/ID akun: ' + (forgotId || '[isi ID akun]'))}>Hubungi operator</a>
          </div>
        </div>
      )}
      {toast && <div className="toast-host" role="status" aria-live="polite">{toast}</div>}
    </div>
  );
}
