import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  AlertCircle, ArrowRight, ArrowUpRight, BookOpen, Building2, CalendarCheck,
  CalendarDays, Car, CheckCircle2, ChevronDown, Clock, Cog, Download,
  ExternalLink, Eye, EyeOff, FileText, GraduationCap, KeyRound, Laptop,
  Mail, MapPin, Menu, MonitorSmartphone, Phone, QrCode, Search, ShieldCheck,
  Users, Wrench, X
} from 'lucide-react';
import { useAuth } from '../AuthContext.jsx';
import './portal-landing.css';

const REMEMBERED_USERNAME_KEY = 'erapor.remembered.username';
const SCHOOL_EMAIL = 'admin@smktutwuri-cimahi.sch.id';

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
  if (/^\d{15,18}$/.test(normalized) || normalized.includes('nip') || normalized.includes('guru')) {
    return 'Format akun mirip NIP Guru / Staf';
  }
  if (/^\d{8,12}$/.test(normalized) || normalized.includes('nisn') || normalized.includes('siswa')) {
    return 'Format akun mirip NISN Siswa';
  }
  if (normalized.includes('@')) return 'Format email sekolah';
  return '';
}

const announcements = [
  {
    badge: 'PENTING',
    title: 'Batas Input Nilai Rapor Semester Ganjil',
    date: 'Maksimal 28 Desember 2026 · Pukul 23.59 WIB',
    shortDate: '28 Des',
    body: 'Seluruh Guru Mata Pelajaran dan Wali Kelas wajib menyelesaikan pengisian nilai Kurikulum Merdeka, deskripsi capaian kompetensi, serta validasi presensi pada aplikasi e-Rapor sebelum batas waktu finalisasi.'
  },
  {
    badge: 'AKADEMIK',
    title: 'Jadwal Pembagian Rapor Semester Ganjil',
    date: 'Rabu, 30 Desember 2026 · Pukul 08.00 WIB',
    shortDate: '30 Des',
    body: 'Pembagian rapor dilakukan oleh Wali Kelas kepada siswa sesuai jadwal dan arahan sekolah. Silakan mengikuti informasi lanjutan dari Wali Kelas masing-masing.'
  },
  {
    badge: 'PKL',
    title: 'Persiapan & Pembekalan PKL Kelas XI',
    date: 'Senin, 4 Januari 2027 · Aula Utama',
    shortDate: '04 Jan',
    body: 'Siswa kelas XI konsentrasi keahlian RPL, TKR, dan TP mengikuti pengarahan persiapan Praktik Kerja Lapangan sesuai jadwal yang ditetapkan sekolah.'
  }
];

const programs = [
  {
    key: 'rpl',
    code: '01 / RPL',
    name: 'Rekayasa Perangkat Lunak',
    summary: 'Pemrograman web & mobile, basis data, dan rekayasa aplikasi industri.',
    icon: Laptop,
    skills: ['Pemrograman Web Frontend & Backend', 'Pengembangan Aplikasi Mobile', 'Basis Data Relasional & Integrasi API', 'Version Control dan Deployment'],
    careers: 'Web Developer, Mobile App Developer, Software Tester (QA), IT Support Specialist, Database Administrator.',
    detail: 'Membekali siswa dengan kemampuan analisis kebutuhan sistem, perancangan UI/UX, pemrograman web dan mobile, pengelolaan basis data, hingga pengujian perangkat lunak berstandar industri.'
  },
  {
    key: 'tkr',
    code: '02 / TKR',
    name: 'Teknik Kendaraan Ringan',
    summary: 'Perawatan mesin, sistem kelistrikan otomotif, chasis, dan diagnostik kendaraan.',
    icon: Car,
    skills: ['Perawatan dan Overhaul Mesin Kendaraan', 'Sistem Kelistrikan Bodi & Engine Management', 'Pemeliharaan Chasis, Rem & Suspensi', 'Diagnostik Scanner EFI dan Servis Berkala'],
    careers: 'Teknisi Otomotif, Service Advisor, Foreman/Mekanik Industri, Quality Control Otomotif.',
    detail: 'Fokus pada pemeliharaan, perbaikan, dan diagnostik kendaraan ringan roda empat yang mencakup mesin, sistem pemindah tenaga, chasis, serta kelistrikan otomotif modern.'
  },
  {
    key: 'tp',
    code: '03 / TP',
    name: 'Teknik Pemesinan',
    summary: 'Pembubutan, frais, pengoperasian mesin CNC, dan gambar teknik manufaktur.',
    icon: Cog,
    skills: ['Gambar Teknik Manufaktur & CAD', 'Pekerjaan Mesin Bubut dan Frais Presisi', 'Pemrograman dan Pengoperasian Mesin CNC', 'Pengukuran Presisi dan Kontrol Kualitas'],
    careers: 'Operator/Programmer CNC, Teknisi Bubut & Frais, Quality Inspector Manufaktur, Drafter Teknik.',
    detail: 'Melatih ketelitian dan penguasaan proses manufaktur logam presisi mulai dari pembacaan gambar teknik, pengoperasian mesin bubut/frais, hingga pemrograman dan operasi mesin CNC.'
  }
];

const agenda = [
  { date: '28 Des 2026', title: 'Batas Input Nilai e-Rapor', tag: 'e-Rapor' },
  { date: '30 Des 2026', title: 'Pembagian Rapor Semester Ganjil', tag: 'Akademik' },
  { date: '04 Jan 2027', title: 'Masuk Semester Genap', tag: 'Kalender' }
];

const faqs = [
  {
    question: 'Bagaimana cara reset password yang lupa?',
    answer: 'Gunakan tautan Lupa kata sandi pada kartu login untuk melihat petunjuk bantuan. Permintaan reset akun ditangani oleh Operator IT/TU setelah identitas pengguna diverifikasi.'
  },
  {
    question: 'Bagaimana panduan singkat login pertama kali?',
    answer: 'Masukkan NIP untuk Guru/Staf atau NISN untuk Siswa pada kolom akun. Akun sekolah yang menggunakan email dapat memasukkan alamat email terdaftar. Gunakan kata sandi yang diberikan oleh Admin sekolah.'
  },
  {
    question: 'Siapa yang dapat dihubungi jika akun terkunci?',
    answer: 'Hubungi Unit Tata Usaha dan Operator IT pada jam layanan Senin–Jumat, pukul 07.00–15.00 WIB melalui email resmi sekolah.'
  }
];

const countdownTarget = new Date('2027-01-04T07:00:00+07:00').getTime();

function formatCountdown() {
  const remaining = Math.max(0, countdownTarget - Date.now());
  return {
    days: Math.floor(remaining / 86400000),
    hours: Math.floor((remaining / 3600000) % 24),
    minutes: Math.floor((remaining / 60000) % 60),
    seconds: Math.floor((remaining / 1000) % 60)
  };
}

function PortalLogo({ compact = false }) {
  return (
    <span className={compact ? 'portal-logo portal-logo-compact' : 'portal-logo'} aria-hidden="true">
      <ShieldCheck size={compact ? 19 : 23} strokeWidth={1.7} />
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
  const [username, setUsername] = useState(readRememberedUsername);
  const [password, setPassword] = useState('');
  const [rememberUsername, setRememberUsername] = useState(() => Boolean(readRememberedUsername()));
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeModal, setActiveModal] = useState(null);
  const [activeAnnouncement, setActiveAnnouncement] = useState(announcements[0]);
  const [activeProgram, setActiveProgram] = useState(programs[0]);
  const [countdown, setCountdown] = useState(formatCountdown);
  const [scrolled, setScrolled] = useState(false);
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
    const interval = window.setInterval(() => setCountdown(formatCountdown()), 1000);
    return () => {
      window.removeEventListener('scroll', updateScroll);
      window.clearInterval(interval);
    };
  }, []);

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

  if (loading) {
    return <div className="portal-loading"><span className="portal-loading-ring" /><span>Memeriksa sesi pengguna…</span></div>;
  }
  if (user) return <Navigate to={destinationFor(user)} replace />;

  function openModal(name, value) {
    setPublicCheckResult('');
    setPublicCheckValue('');
    if (name === 'announcement') setActiveAnnouncement(value || announcements[0]);
    if (name === 'program') setActiveProgram(value || programs[0]);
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
            <span><Clock size={13} /> Senin–Jumat, 07.00–15.00 WIB</span>
            <a href={'mailto:' + SCHOOL_EMAIL}><Mail size={13} /> {SCHOOL_EMAIL}</a>
            <span className="portal-address-mini"><MapPin size={13} /> Jl. Sangkuriang No. 23, Cipageran, Cimahi Utara</span>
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
            <PortalLogo />
            <span className="portal-brand-copy">
              <span className="portal-brand-kicker">SIAKAD</span>
              <strong>SMK Tutwuri Handayani Cimahi</strong>
            </span>
          </a>
          <nav className="portal-nav" aria-label="Navigasi utama">
            <a className="is-active" href="#beranda" onClick={(event) => scrollToSection(event, 'beranda')}>Beranda</a>
            <a href="#pengumuman" onClick={(event) => scrollToSection(event, 'pengumuman')}>Pengumuman</a>
            <a href="#jurusan" onClick={(event) => scrollToSection(event, 'jurusan')}>Jurusan</a>
            <a href="#layanan" onClick={(event) => scrollToSection(event, 'layanan')}>Layanan</a>
            <a href="#panduan" onClick={(event) => scrollToSection(event, 'panduan')}>Panduan</a>
            <a href="#kontak" onClick={(event) => scrollToSection(event, 'kontak')}>Kontak</a>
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
              <div className="portal-accreditation"><span /> Terakreditasi A • Tahun Ajaran 2026/2027</div>
              <h1>Sistem Informasi Akademik<br /><em>SMK Tutwuri Handayani Cimahi</em></h1>
              <p>Kelola data akademik, presensi, e-Rapor Kurikulum Merdeka, dan administrasi PKL dalam satu portal terintegrasi.</p>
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
                  <h2>Masuk ke Portal SIAKAD</h2>
                  <p>Satu pintu untuk Guru, Staf, Siswa, dan Pengelola Sekolah.</p>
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
              <div className="portal-stat"><span className="portal-stat-icon"><Users size={19} /></span><div><strong>86</strong><span>Siswa Aktif</span></div></div>
              <div className="portal-stat"><span className="portal-stat-icon"><GraduationCap size={20} /></span><div><strong>24</strong><span>Guru & Tenaga Kependidikan</span></div></div>
              <div className="portal-stat"><span className="portal-stat-icon"><Building2 size={19} /></span><div><strong>3</strong><span>Konsentrasi Keahlian</span></div></div>
              <div className="portal-stat"><span className="portal-stat-icon portal-stat-icon-gold"><MonitorSmartphone size={19} /></span><div><strong>1 Portal</strong><span>Akademik Terintegrasi</span></div></div>
            </div>
            <div className="portal-semester-note">Semester Ganjil 2026/2027</div>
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
              </div>
            </div>
            <aside className="portal-calendar-card portal-reveal">
              <div className="portal-card-topline"><span>Kalender Akademik Ringkas</span><span className="portal-countdown-tag">COUNTDOWN</span></div>
              <div className="portal-countdown-title">Awal Masuk Semester Genap</div>
              <div className="portal-countdown-date">Senin, 4 Januari 2027 • 07.00 WIB</div>
              <div className="portal-countdown-grid">
                {countdownItems.map((item) => <div className="portal-countdown-cell" key={item.label}><strong>{String(item.value).padStart(2, '0')}</strong><span>{item.label}</span></div>)}
              </div>
              <div className="portal-agenda-heading"><CalendarDays size={15} /> Agenda Sekolah</div>
              <div className="portal-agenda-list">
                {agenda.map((item) => <div className="portal-agenda-item" key={item.title}><span className="portal-agenda-date">{item.date}</span><strong>{item.title}</strong><small>{item.tag}</small></div>)}
              </div>
            </aside>
          </div>
        </section>

        <section id="jurusan" className="portal-program-section portal-anchor">
          <div className="portal-container">
            <SectionHeading eyebrow="Program Pendidikan" title="Konsentrasi Keahlian (RPL, TKR, TP)" description="Kurikulum Merdeka selaras kebutuhan dunia industri." />
            <div className="portal-program-grid">
              {programs.map((program) => {
                const Icon = program.icon;
                return (
                  <article className="portal-program-card portal-reveal" key={program.key}>
                    <div className="portal-program-top"><span>{program.code}</span><span>3 Tahun</span></div>
                    <div className="portal-program-icon"><Icon size={24} strokeWidth={1.7} /></div>
                    <h3>{program.name}</h3>
                    <p>{program.summary}</p>
                    <button type="button" onClick={() => openModal('program', program)} className="portal-text-link">Lihat detail kurikulum <ArrowUpRight size={15} /></button>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section id="layanan" className="portal-container portal-service-section portal-anchor">
          <SectionHeading eyebrow="Ekosistem Portal" title="Layanan Terintegrasi" description="Akses berdasarkan peran dan kewenangan pengguna yang terdaftar." />
          <div className="portal-service-grid">
            <article className="portal-service-card portal-reveal"><span><GraduationCap size={21} /></span><h3>Siswa</h3><p>Jadwal pelajaran, rekap presensi, nilai e-Rapor, dan informasi administrasi PKL.</p></article>
            <article className="portal-service-card portal-reveal"><span><BookOpen size={21} /></span><h3>Guru & Staf</h3><p>Input nilai Kurikulum Merdeka, jurnal mengajar, presensi, serta administrasi sekolah.</p></article>
            <article className="portal-service-card portal-reveal"><span><ClipboardIcon /></span><h3>Pengelola Sekolah</h3><p>Pengelolaan data akademik, administrasi TU, keuangan, kurikulum, dan layanan sekolah sesuai hak akses.</p></article>
          </div>
        </section>

        <section id="panduan" className="portal-container portal-guide-section portal-anchor">
          <div className="portal-guide-layout">
            <div className="portal-guide-panel portal-reveal">
              <SectionHeading eyebrow="Dukungan Akademik" title="Pusat Bantuan, FAQ & Unduhan" />
              <div className="portal-download-list">
                <div className="portal-download-item"><span><FileText size={18} /><span><strong>Kalender Akademik 2026/2027 PDF</strong><small>Dokumen publik sekolah</small></span></span><em>Segera tersedia</em></div>
                <div className="portal-download-item"><span><FileText size={18} /><span><strong>Panduan Pengguna SIAKAD PDF</strong><small>Panduan akses portal</small></span></span><em>Segera tersedia</em></div>
                <div className="portal-download-item"><span><FileText size={18} /><span><strong>Tata Tertib & Formulir Izin PDF</strong><small>Dokumen layanan sekolah</small></span></span><em>Segera tersedia</em></div>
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
                <div><span>Hari Layanan</span><strong>Senin – Jumat</strong></div>
                <div><span>Jam Operasional</span><strong>07.00 – 15.00 WIB</strong></div>
                <div><span>Unit Layanan</span><strong>TU & Operator IT</strong></div>
                <div><span>Email Resmi</span><a href={'mailto:' + SCHOOL_EMAIL}>{SCHOOL_EMAIL}</a></div>
              </div>
              <a href={'mailto:' + SCHOOL_EMAIL + '?subject=Bantuan%20Login%20SIAKAD'} className="portal-button portal-button-forest portal-contact-button"><Mail size={16} /> Hubungi Helpdesk IT / TU</a>
            </aside>
          </div>
        </section>

        <section className="portal-container portal-ppdb-banner-wrap">
          <div className="portal-ppdb-banner portal-reveal">
            <div className="portal-ppdb-banner-icon"><GraduationCap size={25} /></div>
            <div><h2>PPDB / SPMB Tahun Ajaran 2027/2028</h2><p>Konsentrasi Keahlian RPL, TKR, dan TP — SMK Tutwuri Handayani Cimahi.</p></div>
            <button type="button" className="portal-button portal-button-gold" onClick={() => openModal('ppdb')}>Lihat Info PPDB <ArrowRight size={15} /></button>
          </div>
        </section>
      </main>

      <footer className="portal-footer">
        <div className="portal-container">
          <div className="portal-footer-grid">
            <div className="portal-footer-brand">
              <div className="portal-footer-brand-line"><PortalLogo compact /><span><small>SIAKAD</small><strong>SMK Tutwuri Handayani Cimahi</strong></span></div>
              <p>Terakreditasi A • Kelola data akademik, presensi, e-Rapor Kurikulum Merdeka, dan administrasi PKL.</p>
            </div>
            <div><h3>Tautan Cepat</h3><a href="#beranda" onClick={(event) => scrollToSection(event, 'beranda')}>Website Utama</a><a href="#pengumuman" onClick={(event) => scrollToSection(event, 'pengumuman')}>Papan Pengumuman</a><a href="#jurusan" onClick={(event) => scrollToSection(event, 'jurusan')}>Konsentrasi Keahlian</a><a href="#layanan" onClick={(event) => scrollToSection(event, 'layanan')}>Layanan Terintegrasi</a></div>
            <div><h3>Akses Publik</h3><button type="button" onClick={() => openModal('ppdb')}>Info PPDB / SPMB</button><button type="button" onClick={() => openModal('graduation')}>Cek Kelulusan</button><button type="button" onClick={() => openModal('diploma')}>Verifikasi Ijazah</button><a href="#panduan" onClick={(event) => scrollToSection(event, 'panduan')}>Panduan & Unduhan</a></div>
            <div><h3>Alamat & Kontak</h3><p>Jl. Sangkuriang No. 23, Cipageran, Kec. Cimahi Utara, Kota Cimahi, Jawa Barat 40511</p><a href={'mailto:' + SCHOOL_EMAIL}>{SCHOOL_EMAIL}</a><p>Senin – Jumat, 07.00 – 15.00 WIB</p></div>
          </div>
          <div className="portal-footer-bottom"><span>Hak Cipta © 2026 SIAKAD SMK Tutwuri Handayani Cimahi</span><span>Portal Akademik Terpadu</span></div>
        </div>
      </footer>

      {activeModal && (
        <div className="portal-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeModal(); }}>
          <section className="portal-modal" role="dialog" aria-modal="true" aria-labelledby="portal-modal-title">
            <header className="portal-modal-header">
              <div>
                <div className="portal-modal-eyebrow">SIAKAD SMK Tutwuri Handayani Cimahi</div>
                <h2 id="portal-modal-title">
                  {activeModal === 'ppdb' ? 'Info PPDB / SPMB 2027' :
                    activeModal === 'graduation' ? 'Cek Kelulusan Siswa' :
                    activeModal === 'diploma' ? 'Verifikasi Ijazah / SKL' :
                    activeModal === 'reset' ? 'Reset Kata Sandi' :
                    activeModal === 'announcement' ? activeAnnouncement.title :
                    activeProgram.name}
                </h2>
              </div>
              <button type="button" onClick={closeModal} aria-label="Tutup modal"><X size={20} /></button>
            </header>
            <div className="portal-modal-content">
              {activeModal === 'ppdb' && (
                <>
                  <p className="portal-modal-lead">Penerimaan Peserta Didik Baru SMK Tutwuri Handayani Cimahi Tahun Ajaran 2027/2028.</p>
                  <div className="portal-ppdb-modal-grid"><div><small>Gelombang 1 (Inden)</small><strong>Feb – Apr 2027</strong></div><div><small>Gelombang 2 (Reguler)</small><strong>Mei – Jul 2027</strong></div><div><small>Pilihan Keahlian</small><strong>RPL, TKR, TP</strong></div></div>
                  <p>Dokumen awal: fotokopi Kartu Keluarga, Akta Kelahiran, dan nilai rapor SMP/MTs semester 1–5.</p>
                  <p className="portal-modal-note">Informasi jadwal dan persyaratan final dapat dikonfirmasi kepada panitia PPDB sekolah.</p>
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
                  <a className="portal-button portal-button-forest portal-modal-action" href={'mailto:' + SCHOOL_EMAIL + '?subject=Permintaan%20Reset%20Password%20SIAKAD'}><Mail size={16} /> Hubungi Helpdesk</a>
                </>
              )}
              {activeModal === 'announcement' && (
                <>
                  <span className={'portal-announcement-badge badge-' + activeAnnouncement.badge.toLowerCase()}>{activeAnnouncement.badge}</span>
                  <div className="portal-modal-date"><CalendarDays size={15} /> {activeAnnouncement.date}</div>
                  <p>{activeAnnouncement.body}</p>
                </>
              )}
              {activeModal === 'program' && (
                <>
                  <span className="portal-program-modal-code">{activeProgram.code}</span>
                  <p className="portal-modal-lead">{activeProgram.detail}</p>
                  <h3>Kompetensi Inti</h3>
                  <ul className="portal-skill-list">{activeProgram.skills.map((skill) => <li key={skill}><CheckCircle2 size={15} /> {skill}</li>)}</ul>
                  <h3>Prospek Kerja</h3><p>{activeProgram.careers}</p>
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
