import { useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle, ArrowRight, ArrowUpRight, BookOpen, Building2, CalendarDays,
  Car, CheckCircle2, ChevronDown, Clock, Cog, Eye, EyeOff, FileText,
  GraduationCap, KeyRound, Laptop, Mail, MapPin, Menu, MonitorSmartphone,
  Phone, ShieldCheck, Users, X
} from 'lucide-react';
import { useAuth } from '../AuthContext.jsx';
import { api } from '../api.js';
import { DEFAULT_PORTAL_CONTENT, mergePortalContent } from './portalContentDefaults.js';
import './portal-landing.css';

const REMEMBERED_USERNAME_KEY = 'erapor.remembered.username';
function readRememberedUsername() {
  try { return window.localStorage.getItem(REMEMBERED_USERNAME_KEY) || ''; } catch { return ''; }
}

function destinationFor(user) {
  const roles = Array.isArray(user?.roles) ? user.roles : [];
  if (roles.includes('ADMIN')) return '/admin';
  if (roles.length === 1 && roles.includes('SISWA')) return '/siswa';
  return roles.length ? '/dashboard' : '/role-access';
}

function detectAccountFormat(value) {
  const normalized = String(value || '').trim().toLowerCase();
  if (!normalized) return '';
  if (/^\d{15,18}$/.test(normalized) || normalized.includes('nip') || normalized.includes('guru')) return 'Format akun mirip NIP Guru / Staf';
  if (/^\d{8,12}$/.test(normalized) || normalized.includes('nisn') || normalized.includes('siswa')) return 'Format akun mirip NISN Siswa';
  if (normalized.includes('@')) return 'Format email sekolah';
  return '';
}

function formatCountdown(dateTime) {
  const target = new Date(dateTime || '').getTime();
  const remaining = Number.isFinite(target) ? Math.max(0, target - Date.now()) : 0;
  return {
    days: Math.floor(remaining / 86400000),
    hours: Math.floor((remaining / 3600000) % 24),
    minutes: Math.floor((remaining / 60000) % 60),
    seconds: Math.floor((remaining / 1000) % 60)
  };
}

function normalizeProgramCode(value) {
  const code = String(value || '').trim().toUpperCase();
  return code === 'TPM' ? 'TP' : code;
}

function resolvePrograms(masterPrograms, configuredPrograms) {
  const iconByCode = { RPL: Laptop, TKR: Car, TP: Cog };
  const configured = Array.isArray(configuredPrograms) ? configuredPrograms : [];
  const hasMasterSource = Array.isArray(masterPrograms);
  const master = hasMasterSource ? masterPrograms.filter((item) => item?.code && item?.name) : [];
  const source = hasMasterSource ? master : configured;
  return source.map((item, index) => {
    const code = String(item.code || '').trim().toUpperCase();
    const matching = configured.find((entry) => normalizeProgramCode(entry.code) === normalizeProgramCode(code))
      || configured.find((entry) => String(entry.name || '').toLowerCase() === String(item.name || '').toLowerCase());
    const chosen = matching || item;
    const skillsText = chosen.skillsText || '';
    return {
      ...chosen,
      key: chosen.id || code || String(index),
      code: code || String(chosen.code || ''),
      name: master.length ? item.name : (chosen.name || item.name || ''),
      years: chosen.years || '3 Tahun',
      summary: chosen.summary || 'Informasi program keahlian akan diperbarui oleh Admin.',
      detail: chosen.detail || 'Rincian kurikulum belum ditambahkan.',
      careers: chosen.careers || 'Informasi prospek kerja belum ditambahkan.',
      skills: Array.isArray(chosen.skills) ? chosen.skills : String(skillsText).split(/\r?\n/).map((line) => line.trim()).filter(Boolean),
      icon: chosen.icon || iconByCode[normalizeProgramCode(code)] || Building2
    };
  });
}

function PortalLogo({ compact = false, src = '', name = 'sekolah' }) {
  return (
    <span className={compact ? 'portal-logo portal-logo-compact' : 'portal-logo'} aria-hidden="true">
      {src ? <img src={src} alt={'Logo ' + name} /> : <ShieldCheck size={compact ? 19 : 23} strokeWidth={1.7} />}
    </span>
  );
}

function SectionHeading({ eyebrow, title, description }) {
  return (
    <div className="portal-section-heading">
      <div className="portal-eyebrow">{eyebrow}</div>
      <h2>{title}</h2>
      {description && <p>{description}</p>}
    </div>
  );
}

export default function PortalLandingPage() {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState(readRememberedUsername);
  const [password, setPassword] = useState('');
  const [rememberUsername, setRememberUsername] = useState(() => Boolean(readRememberedUsername()));
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [publicInfo, setPublicInfo] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeModal, setActiveModal] = useState(null);
  const [activeAnnouncement, setActiveAnnouncement] = useState(null);
  const [activeProgram, setActiveProgram] = useState(null);
  const [countdown, setCountdown] = useState(() => formatCountdown(DEFAULT_PORTAL_CONTENT.countdown.dateTime));
  const [scrolled, setScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState('beranda');
  const [expandedFaq, setExpandedFaq] = useState(-1);
  const [publicCheckResult, setPublicCheckResult] = useState('');
  const [publicCheckValue, setPublicCheckValue] = useState('');
  const loginInputRef = useRef(null);

  useEffect(() => {
    const updateScroll = () => {
      setScrolled(window.scrollY > 20);
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const progress = Math.min(1, window.scrollY / maxScroll);
      const bar = document.querySelector('.portal-scroll-progress');
      if (bar) bar.style.transform = 'scaleX(' + progress + ')';
    };
    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    return () => window.removeEventListener('scroll', updateScroll);
  }, []);

  useEffect(() => {
    const logo = publicInfo?.schoolLogoDataUrl;
    if (!logo) return undefined;
    let cancelled = false;
    const image = new Image();
    image.onload = () => {
      if (cancelled) return;
      // Chrome/Edge lebih konsisten membaca PNG sebagai favicon. Render ulang
      // ke PNG kecil sambil mempertahankan alpha/transparansi logo sumber.
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 128;
      const context = canvas.getContext('2d');
      if (!context) return;
      context.clearRect(0, 0, 128, 128);
      const scale = Math.min(112 / image.width, 112 / image.height);
      const width = image.width * scale;
      const height = image.height * scale;
      context.drawImage(image, (128 - width) / 2, (128 - height) / 2, width, height);
      const png = canvas.toDataURL('image/png');
      document.querySelectorAll('link[rel~="icon"], link[rel="shortcut icon"]').forEach((link) => {
        link.type = 'image/png';
        link.href = png;
      });
      document.querySelectorAll('link[rel="apple-touch-icon"]').forEach((link) => {
        link.href = png;
      });
    };
    image.onerror = () => {};
    image.src = logo;
    return () => { cancelled = true; };
  }, [publicInfo?.schoolLogoDataUrl]);

  useEffect(() => {
    const sectionTargets = [
      ['beranda', '#beranda .portal-hero'],
      ['pengumuman', '#pengumuman'],
      ['jurusan', '#jurusan'],
      ['layanan', '#layanan'],
      ['panduan', '#panduan'],
      ['kontak', '#kontak']
    ].map(([id, selector]) => ({ id, element: document.querySelector(selector) }))
      .filter((item) => item.element);
    const updateActiveSection = () => {
      const marker = window.scrollY + (document.querySelector('.portal-header')?.offsetHeight || 80) + 48;
      let current = sectionTargets[0]?.id || 'beranda';
      sectionTargets.forEach(({ id, element }) => {
        if (element.getBoundingClientRect().top + window.scrollY <= marker) current = id;
      });
      setActiveSection(current);
    };
    updateActiveSection();
    window.addEventListener('scroll', updateActiveSection, { passive: true });
    window.addEventListener('resize', updateActiveSection);
    return () => {
      window.removeEventListener('scroll', updateActiveSection);
      window.removeEventListener('resize', updateActiveSection);
    };
  }, [publicInfo]);

  useEffect(() => {
    let active = true;
    api.getLoginSettings().then((result) => {
      if (active) setPublicInfo(result || {});
    }).catch(() => {
      if (active) setPublicInfo(null);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    setCountdown(formatCountdown(portalContent.countdown.dateTime));
    const interval = window.setInterval(() => setCountdown(formatCountdown(portalContent.countdown.dateTime)), 1000);
    return () => window.clearInterval(interval);
  }, [publicInfo?.portalContent?.countdown?.dateTime]);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const elements = document.querySelectorAll('.portal-reveal');
    if (!('IntersectionObserver' in window)) {
      elements.forEach((element) => element.classList.add('is-visible'));
      return undefined;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -24px 0px' });
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!activeModal) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (event) => {
      if (event.key === 'Escape') closeModal();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [activeModal]);

  const portalContent = mergePortalContent(publicInfo?.portalContent);
  const contact = {
    ...portalContent.contact,
    email: portalContent.contact.email || '',
    address: portalContent.contact.address || publicInfo?.schoolAddress || '',
    fullAddress: portalContent.contact.fullAddress || publicInfo?.schoolAddress || portalContent.contact.address || ''
  };
  const schoolName = publicInfo?.schoolName || 'SMK Tutwuri Handayani Cimahi';
  const activeYear = publicInfo?.activeAcademicYear || '';
  const activeSemester = publicInfo?.activeSemester || '';
  const semesterNote = activeSemester && activeYear
    ? 'Semester ' + (activeSemester === 'GANJIL' ? 'Ganjil' : 'Genap') + ' ' + activeYear
    : activeYear || 'Periode akademik belum diatur';
  const publicStats = publicInfo?.publicStats || {};
  const programs = resolvePrograms(publicStats.programs, portalContent.programs);
  const announcements = portalContent.announcements || [];
  const agenda = portalContent.agenda || [];
  const faqs = portalContent.faqs || [];
  const services = portalContent.services || [];
  const downloads = portalContent.downloads || [];
  const ppdb = portalContent.ppdb;
  const countdownDateValid = Number.isFinite(new Date(portalContent.countdown.dateTime || '').getTime());

  if (loading) {
    return <div className="portal-loading"><span className="portal-loading-ring" /><span>Memeriksa sesi pengguna…</span></div>;
  }
  if (user) return <Navigate to={destinationFor(user)} replace />;
  if (portalContent.published === false && location.pathname !== '/login') {
    return <Navigate to="/login" replace />;
  }

  function openModal(name, value) {
    setPublicCheckResult('');
    setPublicCheckValue('');
    if (name === 'announcement') setActiveAnnouncement(value || announcements[0] || null);
    if (name === 'program') setActiveProgram(value || programs[0] || null);
    setActiveModal(name);
  }

  function closeModal() {
    setActiveModal(null);
  }

  function focusLogin() {
    setMobileMenuOpen(false);
    document.getElementById('portal-login-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => loginInputRef.current?.focus(), 420);
  }

  async function submitLogin(event) {
    event.preventDefault();
    setLoginError('');
    setBusy(true);
    try {
      if (rememberUsername) {
        try { window.localStorage.setItem(REMEMBERED_USERNAME_KEY, username.trim()); } catch { /* optional browser preference */ }
      } else {
        try { window.localStorage.removeItem(REMEMBERED_USERNAME_KEY); } catch { /* optional browser preference */ }
      }
      const signedInUser = await login(username.trim(), password);
      navigate(destinationFor(signedInUser), { replace: true });
    } catch (error) {
      setLoginError(error?.message || 'Tidak dapat masuk. Periksa kembali akun dan kata sandi Anda.');
    } finally {
      setBusy(false);
    }
  }

  function submitPublicCheck(event) {
    event.preventDefault();
    setPublicCheckResult('Layanan pengecekan ini belum terhubung dengan arsip data sekolah. Silakan hubungi Tata Usaha untuk verifikasi.');
  }

  function scrollToSection(event, id) {
    event.preventDefault();
    setMobileMenuOpen(false);
    setActiveSection(id);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  const detectedFormat = detectAccountFormat(username);
  const countdownItems = [
    { label: 'Hari', value: countdown.days },
    { label: 'Jam', value: countdown.hours },
    { label: 'Menit', value: countdown.minutes },
    { label: 'Detik', value: countdown.seconds }
  ];

  return (
    <div className="portal-page">
      <div className="portal-utility-bar">
        <div className="portal-container portal-utility-inner">
          <div className="portal-utility-details">
            {contact.officeHours && <span><Clock size={13} /> {contact.officeHours}</span>}
            {contact.email && <a href={'mailto:' + contact.email}><Mail size={13} /> {contact.email}</a>}
            {contact.address && <span className="portal-address-mini"><MapPin size={13} /> {contact.address}</span>}
          </div>
          <div className="portal-utility-links">
            <button type="button" onClick={() => openModal('graduation')}>Cek Kelulusan</button>
            <button type="button" onClick={() => openModal('diploma')}>Verifikasi Ijazah</button>
            <button type="button" className="portal-utility-ppdb" onClick={() => openModal('ppdb')}>PPDB / SPMB</button>
          </div>
        </div>
      </div>

      <header className={'portal-header' + (scrolled ? ' is-scrolled' : '')}>
        <div className="portal-container portal-header-inner">
          <a className="portal-brand" href="#beranda" onClick={(event) => scrollToSection(event, 'beranda')}>
            <PortalLogo src={publicInfo?.schoolLogoDataUrl} name={schoolName} />
            <span className="portal-brand-copy">
              <span className="portal-brand-kicker">SIAKAD</span>
              <strong>{schoolName}</strong>
            </span>
          </a>
          <nav className="portal-nav" aria-label="Navigasi utama">
            <a className={activeSection === 'beranda' ? 'is-active' : ''} href="#beranda" onClick={(event) => scrollToSection(event, 'beranda')}>Beranda</a>
            <a className={activeSection === 'pengumuman' ? 'is-active' : ''} href="#pengumuman" onClick={(event) => scrollToSection(event, 'pengumuman')}>Pengumuman</a>
            <a className={activeSection === 'jurusan' ? 'is-active' : ''} href="#jurusan" onClick={(event) => scrollToSection(event, 'jurusan')}>Jurusan</a>
            <a className={activeSection === 'layanan' ? 'is-active' : ''} href="#layanan" onClick={(event) => scrollToSection(event, 'layanan')}>Layanan</a>
            <a className={activeSection === 'panduan' ? 'is-active' : ''} href="#panduan" onClick={(event) => scrollToSection(event, 'panduan')}>Panduan</a>
            <a className={activeSection === 'kontak' ? 'is-active' : ''} href="#kontak" onClick={(event) => scrollToSection(event, 'kontak')}>Kontak</a>
            <button type="button" className="portal-button portal-button-forest portal-nav-login" onClick={focusLogin}>Masuk Portal</button>
          </nav>
          <button
            type="button"
            className="portal-mobile-menu-button"
            aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((open) => !open)}
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
        {mobileMenuOpen && (
          <nav className="portal-mobile-nav" aria-label="Navigasi seluler">
            <a href="#pengumuman" onClick={(event) => scrollToSection(event, 'pengumuman')}>Pengumuman</a>
            <a href="#jurusan" onClick={(event) => scrollToSection(event, 'jurusan')}>Jurusan</a>
            <a href="#layanan" onClick={(event) => scrollToSection(event, 'layanan')}>Layanan</a>
            <a href="#panduan" onClick={(event) => scrollToSection(event, 'panduan')}>Panduan</a>
            <a href="#kontak" onClick={(event) => scrollToSection(event, 'kontak')}>Kontak</a>
            <button type="button" onClick={focusLogin}>Masuk Portal <ArrowRight size={15} /></button>
          </nav>
        )}
        <div className="portal-scroll-progress" />
      </header>

      <main id="beranda">
        <section className="portal-hero">
          <svg className="portal-hero-blueprint" viewBox="0 0 1200 520" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <defs><pattern id="portal-grid" width="44" height="44" patternUnits="userSpaceOnUse"><path d="M44 0H0V44" fill="none" stroke="#fff" strokeWidth=".6" /></pattern></defs>
            <rect width="1200" height="520" fill="url(#portal-grid)" />
            <line x1="0" y1="120" x2="1200" y2="120" stroke="#C99A3B" strokeWidth=".8" strokeDasharray="5 7" />
            <circle cx="960" cy="120" r="95" fill="none" stroke="#C99A3B" strokeWidth=".7" />
          </svg>
          <div className="portal-container portal-hero-grid">
            <div className="portal-hero-copy">
              <div className="portal-accreditation"><span /> {portalContent.hero.badge}</div>
              <h1>Sistem Informasi Akademik<br /><em>{schoolName}</em></h1>
              <p>{portalContent.hero.description}</p>
              <div className="portal-hero-actions">
                <button type="button" className="portal-button portal-button-gold" onClick={() => openModal('ppdb')}>Info PPDB / SPMB <ArrowRight size={15} /></button>
                <button type="button" className="portal-button portal-button-outline-light" onClick={() => openModal('graduation')}>Cek Kelulusan</button>
                <button type="button" className="portal-button portal-button-outline-light" onClick={() => openModal('diploma')}>Verifikasi Ijazah</button>
              </div>
              <div className="portal-program-chips">
                <span>Konsentrasi Keahlian:</span>
                {programs.map((program) => <a key={program.key} href="#jurusan" onClick={(event) => scrollToSection(event, 'jurusan')}>{program.code.split(' / ')[1]}</a>)}
              </div>
            </div>

            <section id="portal-login-card" className="portal-login-card" aria-label="Masuk ke Portal SIAKAD">
              <div className="portal-login-heading">
                <div>
                  <h2>{portalContent.login.title || 'Masuk ke Portal SIAKAD'}</h2>
                  <p>{portalContent.login.description || 'Satu pintu untuk Guru, Staf, Siswa, dan Pengelola Sekolah.'}</p>
                </div>
                <span>SSO</span>
              </div>
              <form onSubmit={submitLogin} className="portal-login-form">
                <div className="portal-field">
                  <div className="portal-label-row">
                    <label htmlFor="portal-login-id">NIP / NISN / Email / Username</label>
                    {detectedFormat && <span className="portal-detected-badge">{detectedFormat}</span>}
                  </div>
                  <input
                    ref={loginInputRef}
                    id="portal-login-id"
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    type="text"
                    autoComplete="username"
                    placeholder="Masukkan akun sekolah"
                    required
                  />
                </div>
                <div className="portal-field">
                  <label htmlFor="portal-login-password">Kata Sandi</label>
                  <div className="portal-password-wrap">
                    <input
                      id="portal-login-password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Masukkan kata sandi"
                      required
                    />
                    <button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}>
                      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                </div>
                <div className="portal-login-options">
                  <label><input type="checkbox" checked={rememberUsername} onChange={(event) => setRememberUsername(event.target.checked)} /> Ingat username</label>
                  <button type="button" onClick={() => openModal('reset')}>Lupa kata sandi?</button>
                </div>
                {loginError && <div className="portal-login-error" role="alert"><AlertCircle size={15} /> {loginError}</div>}
                <button type="submit" disabled={busy} className="portal-button portal-button-forest portal-submit-login">
                  {busy ? 'MEMVERIFIKASI…' : 'MASUK SEKARANG'} {!busy && <ArrowRight size={16} />}
                </button>
              </form>
            </section>
          </div>
        </section>

        <section className="portal-stats-wrap" aria-label="Ringkasan sekolah">
          <div className="portal-container">
            <div className="portal-stats-strip portal-reveal">
              <div className="portal-stat"><span className="portal-stat-icon"><Users size={19} /></span><div><strong>{publicStats.activeStudents === undefined ? '—' : Number(publicStats.activeStudents).toLocaleString('id-ID')}</strong><span>Siswa Aktif</span></div></div>
              <div className="portal-stat"><span className="portal-stat-icon"><GraduationCap size={20} /></span><div><strong>{publicStats.activeGtk === undefined ? '—' : Number(publicStats.activeGtk).toLocaleString('id-ID')}</strong><span>Guru & Tenaga Kependidikan</span></div></div>
              <div className="portal-stat"><span className="portal-stat-icon"><Building2 size={19} /></span><div><strong>{programs.length.toLocaleString('id-ID')}</strong><span>Konsentrasi Keahlian</span></div></div>
              <div className="portal-stat"><span className="portal-stat-icon portal-stat-icon-gold"><MonitorSmartphone size={19} /></span><div><strong>{activeYear || '—'}</strong><span>Tahun Ajaran Aktif</span></div></div>
            </div>
            <div className="portal-semester-note">{semesterNote}</div>
          </div>
        </section>

        <section id="pengumuman" className="portal-container portal-announcement-section portal-anchor">
          <div className="portal-announcement-layout">
            <div className="portal-reveal">
              <SectionHeading eyebrow="Informasi Sekolah" title="Papan Pengumuman & Agenda Terdekat" description="Pembaruan informasi sekolah" />
              <div className="portal-announcement-box">
                <div className="portal-card-topline"><span>Papan Pengumuman Digital</span><span className="portal-status-dot">TERBARU</span></div>
                <div className="portal-announcement-list">
                  {announcements.map((item, index) => (
                    <button type="button" key={item.title} onClick={() => openModal('announcement', item)} className={index === 0 ? 'portal-announcement-item portal-announcement-important' : 'portal-announcement-item'}>
                      <span className={'portal-announcement-badge badge-' + item.badge.toLowerCase()}>{item.badge}</span>
                      <span className="portal-announcement-content"><strong>{item.title}</strong><small>{item.date}</small></span>
                      <span className="portal-announcement-date">{item.shortDate}</span>
                    </button>
                  ))}
                </div>
                {!announcements.length && <p className="px-3 py-6 text-center text-xs text-muted">Belum ada pengumuman yang dipublikasikan.</p>}
              </div>
            </div>
            <aside className="portal-calendar-card portal-reveal">
              <div className="portal-card-topline"><span>Kalender Akademik Ringkas</span>{countdownDateValid && <span className="portal-countdown-tag">COUNTDOWN</span>}</div>
              {countdownDateValid ? (
                <>
                  <div className="portal-countdown-title">{portalContent.countdown.title}</div>
                  <div className="portal-countdown-date">{portalContent.countdown.displayDate}</div>
                  <div className="portal-countdown-grid">
                    {countdownItems.map((item) => <div className="portal-countdown-cell" key={item.label}><strong>{String(item.value).padStart(2, '0')}</strong><span>{item.label}</span></div>)}
                  </div>
                </>
              ) : <p className="text-xs text-muted">Belum ada tanggal penting yang diatur.</p>}
              <div className="portal-agenda-heading"><CalendarDays size={15} /> Agenda Sekolah</div>
              <div className="portal-agenda-list">
                {agenda.map((item) => <div className="portal-agenda-item" key={item.title}><span className="portal-agenda-date">{item.date}</span><strong>{item.title}</strong><small>{item.tag}</small></div>)}
              </div>
            </aside>
          </div>
        </section>

        <section id="jurusan" className="portal-program-section portal-anchor">
          <div className="portal-container">
            <SectionHeading eyebrow="Program Pendidikan" title={'Konsentrasi Keahlian' + (programs.length ? ' (' + programs.map((item) => item.code).join(', ') + ')' : '')} description="Informasi program keahlian sekolah." />
            <div className="portal-program-grid">
              {programs.map((program) => {
                const Icon = program.icon;
                return (
                  <article className="portal-program-card portal-reveal" key={program.key}>
                    <div className="portal-program-top"><span>{program.code}</span><span>{program.years || '—'}</span></div>
                    <div className="portal-program-icon"><Icon size={24} strokeWidth={1.7} /></div>
                    <h3>{program.name}</h3>
                    <p>{program.summary}</p>
                    <button type="button" onClick={() => openModal('program', program)} className="portal-text-link">Lihat detail kurikulum <ArrowUpRight size={15} /></button>
                  </article>
                );
              })}
              {!programs.length && <p className="col-span-full rounded-lg border border-dashed border-line bg-white p-6 text-center text-xs text-muted">Data konsentrasi keahlian aktif belum tersedia.</p>}
            </div>
          </div>
        </section>

        <section id="layanan" className="portal-container portal-service-section portal-anchor">
          <SectionHeading eyebrow="Ekosistem Portal" title="Layanan Terintegrasi" description="Akses berdasarkan peran dan kewenangan pengguna yang terdaftar." />
          <div className="portal-service-grid">
            {services.map((service, index) => {
              const ServiceIcon = [GraduationCap, BookOpen, ClipboardIcon][index % 3];
              return <article className="portal-service-card portal-reveal" key={service.id || service.title}><span><ServiceIcon /></span><h3>{service.title}</h3><p>{service.description}</p></article>;
            })}
            {!services.length && <p className="col-span-full text-xs text-muted">Informasi layanan belum dipublikasikan.</p>}
          </div>
        </section>

        <section id="panduan" className="portal-container portal-guide-section portal-anchor">
          <div className="portal-guide-layout">
            <div className="portal-guide-panel portal-reveal">
              <SectionHeading eyebrow="Dukungan Akademik" title="Pusat Bantuan, FAQ & Unduhan" />
              <div className="portal-download-list">
                {downloads.map((item) => (
                  <div className="portal-download-item" key={item.id || item.title}>
                    <span><FileText size={18} /><span><strong>{item.title}</strong><small>{item.description}</small></span></span>
                    {item.url ? <a href={item.url} target="_blank" rel="noreferrer"><Download size={13} /> Buka PDF</a> : <em>Belum tersedia</em>}
                  </div>
                ))}
                {!downloads.length && <p className="text-xs text-muted">Belum ada dokumen publik.</p>}
              </div>
              <div className="portal-faq-wrap">
                <h3>Panduan Penggunaan (FAQ)</h3>
                <div className="portal-faq-list">
                  {faqs.map((item, index) => (
                    <div className={'portal-faq-item' + (expandedFaq === index ? ' is-open' : '')} key={item.question}>
                      <button type="button" onClick={() => setExpandedFaq((current) => current === index ? -1 : index)} aria-expanded={expandedFaq === index}>
                        <span>{item.question}</span><ChevronDown size={17} />
                      </button>
                      {expandedFaq === index && <p>{item.answer}</p>}
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <aside id="kontak" className="portal-contact-card portal-reveal portal-anchor">
              <span className="portal-contact-icon"><Phone size={20} /></span>
              <h3>Butuh Bantuan Login?</h3>
              <p>Jika mengalami kendala akses atau perlu verifikasi data akun, hubungi Helpdesk IT & Tata Usaha sekolah.</p>
              <div className="portal-contact-details">
                {contact.officeHours && <div><span>Jam Layanan</span><strong>{contact.officeHours}</strong></div>}
                {contact.phone && <div><span>Telepon</span><a href={'tel:' + contact.phone}>{contact.phone}</a></div>}
                {contact.email && <div><span>Email Resmi</span><a href={'mailto:' + contact.email}>{contact.email}</a></div>}
              </div>
              {contact.email && <a href={'mailto:' + contact.email + '?subject=Bantuan%20Login%20SIAKAD'} className="portal-button portal-button-forest portal-contact-button"><Mail size={16} /> Hubungi Helpdesk IT / TU</a>}
            </aside>
          </div>
        </section>

        <section className="portal-container portal-ppdb-banner-wrap">
          <div className="portal-ppdb-banner portal-reveal">
            <div className="portal-ppdb-banner-icon"><GraduationCap size={25} /></div>
            <div><h2>{ppdb.title}</h2><p>{ppdb.description}</p></div>
            <button type="button" className="portal-button portal-button-gold" onClick={() => openModal('ppdb')}>Lihat Info PPDB <ArrowRight size={15} /></button>
          </div>
        </section>
      </main>

      <footer className="portal-footer">
        <div className="portal-container">
          <div className="portal-footer-grid">
            <div className="portal-footer-brand">
              <div className="portal-footer-brand-line"><PortalLogo compact src={publicInfo?.schoolLogoDataUrl} name={schoolName} /><span><small>SIAKAD</small><strong>{schoolName}</strong></span></div>
              <p>{portalContent.footerTagline}</p>
            </div>
            <div><h3>Tautan Cepat</h3><a href="#beranda" onClick={(event) => scrollToSection(event, 'beranda')}>Website Utama</a><a href="#pengumuman" onClick={(event) => scrollToSection(event, 'pengumuman')}>Papan Pengumuman</a><a href="#jurusan" onClick={(event) => scrollToSection(event, 'jurusan')}>Konsentrasi Keahlian</a><a href="#layanan" onClick={(event) => scrollToSection(event, 'layanan')}>Layanan Terintegrasi</a></div>
            <div><h3>Akses Publik</h3><button type="button" onClick={() => openModal('ppdb')}>Info PPDB / SPMB</button><button type="button" onClick={() => openModal('graduation')}>Cek Kelulusan</button><button type="button" onClick={() => openModal('diploma')}>Verifikasi Ijazah</button><a href="#panduan" onClick={(event) => scrollToSection(event, 'panduan')}>Panduan & Unduhan</a></div>
            <div><h3>Alamat & Kontak</h3><p>{contact.fullAddress}</p>{contact.email && <a href={'mailto:' + contact.email}>{contact.email}</a>}<p>{contact.officeHours}</p></div>
          </div>
          <div className="portal-footer-bottom"><span>Hak Cipta © {new Date().getFullYear()} SIAKAD {schoolName}</span><span>Portal Akademik Terpadu</span></div>
        </div>
      </footer>

      {activeModal && (
        <div className="portal-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeModal(); }}>
          <section className="portal-modal" role="dialog" aria-modal="true" aria-labelledby="portal-modal-title">
            <header className="portal-modal-header">
              <div>
                <div className="portal-modal-eyebrow">SIAKAD {schoolName}</div>
                <h2 id="portal-modal-title">
                  {activeModal === 'ppdb' ? ppdb.title :
                    activeModal === 'graduation' ? 'Cek Kelulusan Siswa' :
                    activeModal === 'diploma' ? 'Verifikasi Ijazah / SKL' :
                    activeModal === 'reset' ? 'Reset Kata Sandi' :
                    activeModal === 'announcement' ? activeAnnouncement?.title :
                    activeProgram?.name || 'Detail Program Keahlian'}
                </h2>
              </div>
              <button type="button" onClick={closeModal} aria-label="Tutup modal"><X size={20} /></button>
            </header>
            <div className="portal-modal-content">
              {activeModal === 'ppdb' && (
                <>
                  <p className="portal-modal-lead">{ppdb.description}</p>
                  <div className="portal-ppdb-modal-grid">
                    <div><small>Gelombang 1</small><strong>{ppdb.wave1}</strong></div>
                    <div><small>Gelombang 2</small><strong>{ppdb.wave2}</strong></div>
                    <div><small>Pilihan Keahlian</small><strong>{programs.map((item) => item.code).join(', ') || 'Belum ditetapkan'}</strong></div>
                  </div>
                  <p>{ppdb.requirements}</p>
                  {ppdb.note && <p className="portal-modal-note">{ppdb.note}</p>}
                </>
              )}
              {(activeModal === 'graduation' || activeModal === 'diploma') && (
                <>
                  <p className="portal-modal-lead">{activeModal === 'graduation' ? 'Pengecekan status kelulusan siswa berdasarkan NISN.' : 'Pengecekan nomor seri ijazah atau Surat Keterangan Lulus.'}</p>
                  <form className="portal-public-check-form" onSubmit={submitPublicCheck}>
                    <label htmlFor="portal-public-check">{activeModal === 'graduation' ? 'NISN (8–12 digit)' : 'Nomor Seri Ijazah'}</label>
                    <div><input id="portal-public-check" value={publicCheckValue} onChange={(event) => setPublicCheckValue(event.target.value)} placeholder={activeModal === 'graduation' ? 'Masukkan NISN' : 'Masukkan nomor seri'} required /><button type="submit">Periksa</button></div>
                    {publicCheckResult && <p role="status"><AlertCircle size={15} /> {publicCheckResult}</p>}
                  </form>
                </>
              )}
              {activeModal === 'reset' && (
                <>
                  <p className="portal-modal-lead">Pemulihan akses akun SIAKAD diproses oleh Operator IT/TU sekolah untuk menjaga keamanan data akademik.</p>
                  <div className="portal-reset-note"><KeyRound size={19} /><span>Hubungi Unit TU & Operator IT melalui email resmi sekolah. Sertakan nama lengkap dan NIP/NISN; jangan pernah mengirimkan kata sandi.</span></div>
                  <a className="portal-button portal-button-forest portal-modal-action" href={'mailto:' + contact.email + '?subject=Permintaan%20Reset%20Password%20SIAKAD'}><Mail size={16} /> Hubungi Helpdesk</a>
                </>
              )}
              {activeModal === 'announcement' && (
                <>
                  <span className={'portal-announcement-badge badge-' + String(activeAnnouncement?.badge || 'INFO').toLowerCase()}>{activeAnnouncement?.badge}</span>
                  <div className="portal-modal-date"><CalendarDays size={15} /> {activeAnnouncement?.date}</div>
                  <p>{activeAnnouncement?.body}</p>
                </>
              )}
              {activeModal === 'program' && (
                <>
                  <span className="portal-program-modal-code">{activeProgram?.code}</span>
                  <p className="portal-modal-lead">{activeProgram?.detail}</p>
                  <h3>Kompetensi Inti</h3>
                  <ul className="portal-skill-list">{(activeProgram?.skills || []).map((skill) => <li key={skill}><CheckCircle2 size={15} /> {skill}</li>)}</ul>
                  <h3>Prospek Kerja</h3><p>{activeProgram?.careers}</p>
                </>
              )}
            </div>
            <footer className="portal-modal-footer"><button type="button" className="portal-button portal-button-outline" onClick={closeModal}>Tutup</button></footer>
          </section>
        </div>
      )}
    </div>
  );
}

function ClipboardIcon() {
  return <FileText size={21} />;
}
