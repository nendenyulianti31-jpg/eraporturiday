import { useEffect, useMemo, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight, BookOpen, ChevronDown, Fingerprint, QrCode, GraduationCap, LayoutDashboard, LogOut, Menu, School, Search, Command, CornerDownLeft,
  Settings2, AlertTriangle, Users, UserRoundCheck, X, LockKeyhole, ShieldCheck, ContactRound, ClipboardList, ClipboardCheck, FilePenLine, Eye, Lock, Printer, CalendarDays, Award, PanelLeftClose, PanelLeftOpen, WifiOff, Wifi, BriefcaseBusiness, Wallet, CreditCard, Receipt, BarChart3, FileCheck2, Handshake, Building2, Database, Archive, FileText, Sun, Moon, Folder, FolderOpen
} from 'lucide-react';
import { useAuth } from '../AuthContext.jsx';
import { USER_ROLE_LABELS } from '../adminConfig.js';
import { api } from '../api.js';
import { useSheetCollection } from '../utils/useSheetCollection.js';
import { normalizePklMentorUsername } from '../utils/pklMentorAccess.js';

import { DeleteManagerProvider } from './DeleteManager.jsx';
import { syncSchoolFavicon } from '../utils/schoolBranding.js';
import { ToastProvider } from './ui/Toast.jsx';
import ConfirmActionModal from './ConfirmActionModal.jsx';
import AcademicCalendarMini from './AcademicCalendarMini.jsx';
import BuGuruAvatar from './bu-guru-avatar.svg';
import PakGuruAvatar from './pak-guru-avatar.svg';
import SiswaAvatar from './siswa-avatar.svg';
import SiswiAvatar from './siswi-avatar.svg';

const iconMap = {
  ADMIN: [
    { to: '/admin', label: 'Administrasi', icon: LayoutDashboard }
  ],
  GURU_MAPEL: [
    { to: '/dashboard', label: 'Ringkasan', icon: LayoutDashboard },
    { to: '/presensi-online', label: 'Presensi Online', icon: Fingerprint },
    { to: '/teacher?tab=nilai', label: 'Input Penilaian', icon: Users },
    { to: '/teacher?tab=capaian', label: 'Capaian Kompetensi', icon: FilePenLine },
    { to: '/teacher/learning', label: 'Materi & Tugas', icon: ClipboardList },
    { to: '/teacher/schedule', label: 'Jadwal KBM', icon: CalendarDays },
    { to: '/teacher/attendance-journal', label: 'Administrasi Guru Harian', icon: CalendarDays },
  ],
  KEPALA_TU: [
    { to: '/dashboard', label: 'Ringkasan', icon: LayoutDashboard },
    { to: '/presensi-online', label: 'Presensi Online', icon: Fingerprint },
    { to: '/kepala-tu?module=surat', label: 'Surat Menyurat', icon: FilePenLine }
  ],
  STAF_TU: [
    { to: '/dashboard', label: 'Ringkasan', icon: LayoutDashboard },
    { to: '/presensi-online', label: 'Presensi Online', icon: Fingerprint },
    { to: '/tu?module=master', label: 'Data Master', icon: Users },
    { to: '/tu?module=mutasi', label: 'Mutasi Siswa', icon: ArrowLeftRight },
    { to: '/tu?module=gtk', label: 'Data GTK', icon: Users },
    { to: '/tu?module=tugas', label: 'Tugas dari Kepala TU', icon: ClipboardList },
    { to: '/tu?module=ppdb', label: 'Data Siswa Baru', icon: GraduationCap },
    { to: '/tu?module=dokumen', label: 'Dokumen Siswa', icon: FileText },
    { to: '/tu?module=arsip-dokumen', label: 'Arsip Dokumen Siswa', icon: Archive },
    { to: '/tu?module=presensi', label: 'Rekap Presensi', icon: CalendarDays },
    { to: '/tu?module=buku', label: 'Rekap Buku', icon: Archive },
    { to: '/presensi-monitoring', label: 'Riwayat Audit Presensi', icon: ClipboardCheck }
  ],
  BENDAHARA: [
    { to: '/dashboard', label: 'Ringkasan', icon: LayoutDashboard },
    { to: '/presensi-online', label: 'Presensi Online', icon: Fingerprint },
    { to: '/bendahara?module=tarif', label: 'Tarif Pembayaran', icon: Wallet },
    { to: '/bendahara?module=tagihan', label: 'Tagihan Siswa', icon: CreditCard },
    { to: '/bendahara?module=tunggakan', label: 'Tunggakan', icon: AlertTriangle },
    { to: '/bendahara?module=verifikasi', label: 'Verifikasi Pembayaran', icon: ShieldCheck },
    { to: '/bendahara?module=kuitansi', label: 'Kuitansi', icon: Receipt },
    { to: '/bendahara?module=laporan', label: 'Laporan Keuangan', icon: BarChart3 },
    { to: '/bendahara?module=komponen-honor', label: 'Komponen Honor', icon: Receipt },
    { to: '/bendahara?module=verifikasi-kehadiran', label: 'Verifikasi Honor Kehadiran', icon: ShieldCheck },
    { to: '/bendahara?module=penggajian', label: 'Penggajian', icon: Wallet },
    { to: '/bendahara?module=pokja', label: 'Honor Pokja', icon: Users },
    { to: '/bendahara?module=slip-gaji', label: 'Slip Gaji', icon: FileText },
    { to: '/bendahara?module=tanda-terima', label: 'Tanda Terima Honor', icon: ClipboardCheck },
    { to: '/bendahara?module=laporan-penggajian', label: 'Laporan Penggajian', icon: BarChart3 },
  ],
  WAKA_KURIKULUM: [
    { to: '/dashboard', label: 'Ringkasan', icon: LayoutDashboard },
    { to: '/presensi-online', label: 'Presensi Online', icon: Fingerprint },
    { to: '/waka-kurikulum?module=jadwal', label: 'Jadwal KBM & Bengkel', icon: CalendarDays },
    { to: '/waka-kurikulum?module=beban', label: 'Pembagian Jam Mengajar', icon: Users },
    { to: '/waka-kurikulum?module=erapor', label: 'Monitoring e-Rapor', icon: BookOpen },
    { to: '/waka-kurikulum?module=kalender', label: 'Kalender Akademik', icon: CalendarDays },
    { to: '/waka-kurikulum?module=presensi', label: 'QR Presensi Guru & Pegawai', icon: Fingerprint },
    { to: '/waka-kurikulum?module=aturan', label: 'Aturan Presensi', icon: CalendarDays },
    { to: '/presensi-monitoring', label: 'Monitoring Presensi Pegawai', icon: ClipboardCheck },
    { to: '/presensi-siswa-piket', label: 'QR Presensi Siswa & Guru Piket', icon: QrCode },
  ],
  WAKA_KESISWAAN: [
    { to: '/dashboard', label: 'Ringkasan', icon: LayoutDashboard },
    { to: '/presensi-online', label: 'Presensi Online', icon: Fingerprint },
    { to: '/waka-kesiswaan?module=kedisiplinan', label: 'Kedisiplinan & Poin', icon: ShieldCheck },
    { to: '/waka-kesiswaan?module=ekstrakurikuler', label: 'Ekstrakurikuler', icon: Award },
    { to: '/waka-kesiswaan?module=ppdb', label: 'PPDB / SPMB', icon: ClipboardList },
    { to: '/waka-kesiswaan?module=rekomendasi-bk', label: 'Rekomendasi Peringatan BK', icon: FileText },
    { to: '/presensi-monitoring', label: 'Monitoring Presensi Siswa', icon: ClipboardCheck }
  ],
  KEPALA_SEKOLAH: [
    { to: '/dashboard', label: 'Ringkasan', icon: LayoutDashboard },
    { to: '/presensi-online', label: 'Presensi Online', icon: Fingerprint },
    { to: '/kepala-sekolah?module=persetujuan', label: 'Persetujuan Dokumen', icon: FileCheck2 },
    { to: '/kepala-sekolah?module=monitoring', label: 'Monitoring Sekolah', icon: BarChart3 },
    { to: '/presensi-monitoring', label: 'Ringkasan Presensi', icon: ClipboardCheck }
  ],
  WAKASEK_HUBIN: [
    { to: '/dashboard', label: 'Ringkasan', icon: LayoutDashboard },
    { to: '/presensi-online', label: 'Presensi Online', icon: Fingerprint },
    { to: '/waka-humastri?module=kerjasama', label: 'Kerja Sama Induk (MoU / PKS)', icon: Handshake },
    { to: '/waka-humastri?module=administrasi-pkl', label: 'Pedoman, Kalender & Surat PKL', icon: CalendarDays },
    { to: '/waka-humastri?module=sinkronisasi', label: 'Sinkronisasi & Guru Tamu', icon: Users },
    { to: '/waka-humastri/mitra', label: 'Direktori Mitra DUDI', icon: Building2 },
    { to: '/waka-humastri?module=bkk', label: 'BKK & Tracer Study', icon: BarChart3 },
    { to: '/waka-humastri?module=jobfair', label: 'Job Fair & Rekrutmen Bersama', icon: Users },
    { to: '/waka-humastri?module=pembimbing-hubin', label: 'Penugasan Guru Pembimbing PKL', icon: ClipboardCheck },
    { to: '/waka-humastri?module=tefa', label: 'Monitoring Operasional TeFa & Unit Produksi', icon: BriefcaseBusiness },
    { to: '/waka-humastri?module=program', label: 'Monitoring Program Keahlian', icon: GraduationCap },
    { to: '/presensi-monitoring', label: 'Verifikasi Presensi PKL', icon: ClipboardCheck }
  ],
  KAPROG: [
    { to: '/dashboard', label: 'Ringkasan', icon: LayoutDashboard },
    { to: '/presensi-online', label: 'Presensi Online', icon: Fingerprint },
    { to: '/waka-humastri?module=usulan-mitra', label: 'Usulan Mitra & PKS Jurusan', icon: Handshake },
    { to: '/waka-humastri?module=pkl', label: 'Penempatan PKL Jurusan', icon: BriefcaseBusiness },
    { to: '/kaprog/bengkel-lab', label: 'Pengelolaan Bengkel / Lab', icon: Building2 },
  ],
  GURU_BK: [
    { to: '/dashboard', label: 'Ringkasan', icon: LayoutDashboard },
    { to: '/presensi-online', label: 'Presensi Online', icon: Fingerprint },
    { to: '/guru-bk?module=pembinaan', label: 'Catatan Pembinaan', icon: UserRoundCheck },
    { to: '/guru-bk?module=konseling', label: 'Riwayat Konseling (Rahasia)', icon: ClipboardList },
    { to: '/guru-bk?module=poin', label: 'Poin Pelanggaran & Prestasi', icon: Award },
    { to: '/guru-bk?module=peringatan', label: 'Surat Peringatan', icon: FilePenLine },
  ],
  SISWA: [
    { to: '/dashboard', label: 'Ringkasan', icon: LayoutDashboard },
    { to: '/presensi-online', label: 'Presensi Online', icon: Fingerprint },
    { to: '/siswa', label: 'Portal Siswa', icon: GraduationCap }
  ],
  WALI_KELAS: [
    { to: '/dashboard', label: 'Ringkasan', icon: LayoutDashboard },
    { to: '/presensi-online', label: 'Presensi Online', icon: Fingerprint },
    { to: '/homeroom/completeness', label: 'Monitoring Kelengkapan Rapor', icon: ClipboardCheck },
    { to: '/homeroom/schedule', label: 'Jadwal KBM', icon: CalendarDays },
    { to: '/homeroom/attendance', label: 'Rekap Absensi Rapor', icon: CalendarDays },
    { to: '/homeroom/kokurikuler', label: 'Deskripsi Kokurikuler', icon: GraduationCap },
    { to: '/homeroom/extracurricular', label: 'Ekstrakurikuler', icon: Award },
    { to: '/homeroom/notes', label: 'Catatan Wali Kelas', icon: ClipboardList },
    { to: '/homeroom/pkl', label: 'Penilaian PKL', icon: BriefcaseBusiness },
    { to: '/homeroom/print', label: 'Cetak Rapor', icon: Printer },
    { to: '/presensi-monitoring', label: 'Rekap Presensi Kelas', icon: ClipboardCheck }
  ]
};

const adminMenuGroups = [
  { label: 'Ringkasan', items: [
    { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard }
  ] },
  { label: 'Administrasi', items: [
    { id: 'Jurusan', label: 'Jurusan', icon: GraduationCap },
    { id: 'Kelas', label: 'Kelas & Wali', icon: School },
    { id: 'Siswa', label: 'Siswa', icon: ContactRound },
    { id: 'Mapel', label: 'Mata Pelajaran', icon: BookOpen },
    { id: 'Pengampu', label: 'Penugasan', icon: ClipboardList },
    { id: 'elective', label: 'Mapel Pilihan', icon: Users },
    { id: 'lock', label: 'Kunci Semester', icon: Lock },
    { id: 'settings', label: 'Pengaturan', icon: Settings2 },
    { id: 'portal', label: 'Konten Portal', icon: BookOpen }
  ] },
  { label: 'Pengguna', items: [
    { id: 'users', label: 'Guru & Tendik', icon: Users },
    { id: 'usersStudents', label: 'Siswa', icon: GraduationCap },
    { id: 'switch', label: 'Tukar Akses', icon: ArrowLeftRight }
  ] }
];

const adminPreviewPaths = {
  operatorDapodik: '/operator-dapodik',
  previewTU: '/tu',
  previewKepalaTU: '/kepala-tu',
  previewBendahara: '/bendahara',
  previewKepalaSekolah: '/kepala-sekolah',
  previewWakaKurikulum: '/waka-kurikulum',
  previewWakaKesiswaan: '/waka-kesiswaan',
  previewWakaHumastri: '/waka-humastri?module=kerjasama',
  previewGuruBK: '/guru-bk?module=pembinaan',
  previewSiswa: '/preview-siswa',
  previewPresensi: '/preview-presensi',
  previewPresensiPegawai: '/preview-presensi',
  previewPresensiMonitoring: '/presensi-monitoring',
  previewQrSiswa: '/presensi-siswa-piket'
};

function adminMenuPath(id) {
  if (id === 'presensiOnline') return '/preview-presensi';
  return adminPreviewPaths[id] || (id === 'overview' ? '/admin' : id === 'usersStudents' ? '/admin?section=users&account=students' : id === 'users' ? '/admin?section=users&account=staff' : '/admin?section=' + encodeURIComponent(id));
}

function ProfileAvatar({ gender, roles = [], className = 'h-9 w-9' }) {
  const normalizedGender = String(gender || '').trim().toUpperCase();
  const isFemale = ['P', 'PEREMPUAN', 'F', 'FEMALE'].includes(normalizedGender);
  const isMale = ['L', 'LAKI-LAKI', 'MALE', 'M'].includes(normalizedGender);
  const normalizedRoles = Array.isArray(roles) ? roles.map((role) => String(role || '').trim().toUpperCase()) : [];
  const isStudent = normalizedRoles.some((role) => ['SISWA', 'SISWI', 'MURID', 'STUDENT'].includes(role));

  if (isFemale || isMale) {
    const avatarImage = isStudent
      ? (isFemale ? SiswiAvatar : SiswaAvatar)
      : (isFemale ? BuGuruAvatar : PakGuruAvatar);
    const label = isStudent
      ? (isFemale ? 'Foto Profil Siswi SMK' : 'Foto Profil Siswa SMK')
      : (isFemale ? 'Foto Profil Bu Guru' : 'Foto Profil Pak Guru');
    return <img src={avatarImage} className={className + ' object-contain'} alt={label} draggable="false" />;
  }

  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-label="Avatar profil" xmlns="http://www.w3.org/2000/svg">
      <circle cx="32" cy="32" r="32" fill="#E8EDF3" />
      <path d="M10 61c1.8-12.7 10-19 22-19s20.2 6.3 22 19" fill="#94A3B8"/>
      <path d="M23 28c0-9.2 3.8-15 9-15s9 5.8 9 15v7c0 7.2-4.1 12-9 12s-9-4.8-9-12z" fill="#F1C7A8"/>
      <path d="M21 29c-1-10 3.2-18 11-18s12 8 11 18c-2.7-1-4.6-3.1-5.8-6.1-4.4 4.2-9.5 5.8-16.2 6.1z" fill="#64748B"/>
      <path d="M28 36c1.1 1 2.3 1.5 4 1.5s2.9-.5 4-1.5" fill="none" stroke="#A45F4F" strokeWidth="1.5" strokeLinecap="round"/>
      <circle cx="28.5" cy="30.5" r="1.2" fill="#334155"/><circle cx="35.5" cy="30.5" r="1.2" fill="#334155"/>
    </svg>
  );
}

function roleLabel(roles = []) {
  if (roles.includes('ADMIN')) return roles.length > 1
    ? USER_ROLE_LABELS.ADMIN + ' · ' + roles.filter((role) => role !== 'ADMIN').map((role) => USER_ROLE_LABELS[role] || role).join(' · ')
    : USER_ROLE_LABELS.ADMIN;
  if (roles.includes('GURU_MAPEL') && roles.includes('WALI_KELAS')) return 'Guru Mapel & Wali Kelas';
  if (roles.length) return roles.map((role) => USER_ROLE_LABELS[role] || role).join(' · ');
  return 'Pengguna';
}

export default function AppShell() {
  const { user, token, logout, changePassword, returnToAdmin } = useAuth();
  const [presensiLaunchBusy, setPresensiLaunchBusy] = useState(false);
  const [schoolBranding, setSchoolBranding] = useState({ systemName: 'e-Rapor', schoolName: 'SMK Tutwuri Handayani', logo: '' });
  const [activeTerm, setActiveTerm] = useState({ academicYear: '', semester: '' });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [appSwitcherOpen, setAppSwitcherOpen] = useState(false);
  const appSwitcherRef = useRef(null);
  const [themeMode, setThemeMode] = useState(() => document.documentElement.getAttribute('data-bs-theme') || 'light');
  const [networkOnline, setNetworkOnline] = useState(() => typeof navigator === 'undefined' ? true : navigator.onLine);
  const [desktopSidebarCollapsed, setDesktopSidebarCollapsed] = useState(() => {
    try { return window.localStorage.getItem('erapor.sidebar.collapsed') === '1'; } catch { return false; }
  });
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState('');
  const [sidebarTreeQuery, setSidebarTreeQuery] = useState('');
  const [commandActiveIndex, setCommandActiveIndex] = useState(0);
  const commandInputRef = useRef(null);
  const commandReturnFocusRef = useRef(null);
  const passwordChangePanelRef = useRef(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const mainRef = useRef(null);

  useEffect(() => {
    if (!appSwitcherOpen) return undefined;
    const closeOnPointer = (event) => {
      if (!appSwitcherRef.current?.contains(event.target)) setAppSwitcherOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setAppSwitcherOpen(false);
    };
    document.addEventListener('pointerdown', closeOnPointer);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnPointer);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [appSwitcherOpen]);

  useEffect(() => {
    setSidebarTreeQuery('');
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!user?.mustChangePassword) return undefined;
    const previous = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const frame = window.requestAnimationFrame(() => {
      passwordChangePanelRef.current?.querySelector('input:not([disabled])')?.focus();
    });
    const keepFocusInside = (event) => {
      if (event.key !== 'Tab' || !passwordChangePanelRef.current) return;
      const items = [...passwordChangePanelRef.current.querySelectorAll('input:not([disabled]), button:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])')]
        .filter((item) => item.getClientRects().length > 0);
      if (!items.length) { event.preventDefault(); return; }
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || !passwordChangePanelRef.current.contains(document.activeElement))) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !passwordChangePanelRef.current.contains(document.activeElement))) {
        event.preventDefault(); first.focus();
      }
    };
    window.addEventListener('keydown', keepFocusInside);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('keydown', keepFocusInside);
      document.body.style.overflow = previousOverflow;
      previous?.focus?.();
    };
  }, [user?.mustChangePassword]);

  useEffect(() => {
    const syncTheme = (event) => setThemeMode(event.detail || document.documentElement.getAttribute('data-bs-theme') || 'light');
    window.addEventListener('themechange', syncTheme);
    return () => window.removeEventListener('themechange', syncTheme);
  }, []);

  // Keep the closed mobile drawer out of keyboard and assistive-technology navigation.
  useEffect(() => {
    if (!mobileOpen) return;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [mobileOpen]);

  // Clear any stale page-level scroll lock when navigating between workspaces.
  useEffect(() => {
    document.body.style.removeProperty('overflow');
    document.documentElement.style.removeProperty('overflow');
  }, [location.pathname, location.search]);
  useEffect(() => {
    const onGlobalKeyDown = (event) => {
      const isShortcut = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k';
      if (isShortcut) {
        event.preventDefault();
        setCommandPaletteOpen(true);
        setCommandQuery('');
        setCommandActiveIndex(0);
      }
      if (event.key === 'Escape') setCommandPaletteOpen(false);
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, []);

  useEffect(() => {
    if (!commandPaletteOpen) return;
    commandReturnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const frame = window.requestAnimationFrame(() => commandInputRef.current?.focus());
    return () => {
      window.cancelAnimationFrame(frame);
      if (commandReturnFocusRef.current?.isConnected) commandReturnFocusRef.current.focus();
      commandReturnFocusRef.current = null;
    };
  }, [commandPaletteOpen]);

  useEffect(() => {
    setCommandActiveIndex(0);
  }, [commandQuery]);

  useEffect(() => {
    const syncOnline = () => setNetworkOnline(true);
    const syncOffline = () => setNetworkOnline(false);
    const syncAppNetwork = (event) => setNetworkOnline(Boolean(event.detail?.online));
    window.addEventListener('online', syncOnline);
    window.addEventListener('offline', syncOffline);
    window.addEventListener('erapor:network-status', syncAppNetwork);
    return () => {
      window.removeEventListener('online', syncOnline);
      window.removeEventListener('offline', syncOffline);
      window.removeEventListener('erapor:network-status', syncAppNetwork);
    };
  }, []);
  useEffect(() => {
    try { window.localStorage.setItem('erapor.sidebar.collapsed', desktopSidebarCollapsed ? '1' : '0'); } catch { /* storage may be unavailable */ }
  }, [desktopSidebarCollapsed]);
  useEffect(() => {
    let active = true;
    const applyBranding = (settings = {}) => {
      const branding = {
        systemName: settings.systemName || 'e-Rapor',
        schoolName: settings.schoolName || 'SMK Tutwuri Handayani',
        logo: settings.schoolLogoDataUrl || ''
      };
      setSchoolBranding(branding);
      setActiveTerm({ academicYear: settings.activeAcademicYear || '', semester: settings.activeSemester || '' });
      document.title = `${branding.systemName} | ${branding.schoolName}`;
      syncSchoolFavicon(branding.logo);
    };
    const handleBrandingUpdate = (event) => applyBranding(event.detail || {});
    window.addEventListener('school-branding-updated', handleBrandingUpdate);
    api.getSettings(token).then((result) => {
      if (active) applyBranding(result.settings || {});
    }).catch(() => {});
    return () => {
      active = false;
      window.removeEventListener('school-branding-updated', handleBrandingUpdate);
    };
  }, [token]);
  useEffect(() => {
    const main = mainRef.current;
    if (!main || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo(main, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: .3, ease: 'power2.out', clearProps: 'opacity,transform' });
      main.querySelectorAll('[data-motion-stagger]').forEach((group) => {
        const items = Array.from(group.children).filter((item) => item instanceof HTMLElement);
        if (items.length) gsap.fromTo(items, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: .34, stagger: .055, delay: .035, ease: 'power2.out', clearProps: 'opacity,transform' });
      });
    }, main);
    return () => ctx.revert();
  }, [location.pathname, location.search]);
  const [returningToAdmin, setReturningToAdmin] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [returnAccessError, setReturnAccessError] = useState('');
  const roles = useMemo(() => {
    const rawRoles = Array.isArray(user?.roles) ? user.roles : [];
    return [...new Set(rawRoles.map((role) => role === 'WAKA_HUMASTRI_KAPROG' ? 'KAPROG' : role))];
  }, [user?.roles]);
  const { items: pklMentorAssignments } = useSheetCollection(
    'hubin.mentorAssignments',
    token,
    ['ADMIN', 'WAKASEK_HUBIN', 'GURU_MAPEL'].some((role) => roles.includes(role))
  );
  const currentUsername = normalizePklMentorUsername(user?.username);
  const isAssignedPklMentor = roles.includes('GURU_MAPEL') && Boolean(currentUsername) && pklMentorAssignments.some((item) =>
    normalizePklMentorUsername(item.username) === currentUsername && item.status === 'Aktif'
  );
  const [piketAccessClock, setPiketAccessClock] = useState(Date.now());
  const canBeAssignedPiket = roles.some((role) => ['GURU_MAPEL', 'WALI_KELAS', 'GURU_BK', 'KAPROG', 'WAKASEK_HUBIN', 'WAKA_KESISWAAN'].includes(role));
  const { items: piketDutyAssignments } = useSheetCollection(
    'presensi.piketAssignments',
    token,
    !roles.includes('ADMIN') && roles.some((role) => ['WAKA_KURIKULUM', 'GURU_MAPEL', 'WALI_KELAS', 'GURU_BK', 'KAPROG', 'WAKASEK_HUBIN', 'WAKA_KESISWAAN'].includes(role))
  );
  useEffect(() => {
    const timer = window.setInterval(() => setPiketAccessClock(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);
  const currentPiketUsername = String(user?.username || '').trim().toLowerCase();
  const currentPiketUserId = String(user?.userId || '').trim();
  const currentPiketDate = new Date(piketAccessClock);
  const piketDateKey = [currentPiketDate.getFullYear(), String(currentPiketDate.getMonth() + 1).padStart(2, '0'), String(currentPiketDate.getDate()).padStart(2, '0')].join('-');
  const piketMinute = currentPiketDate.getHours() * 60 + currentPiketDate.getMinutes();
  const piketToMinutes = (value) => {
    const [hour, minute] = String(value || '00:00').split(':').map(Number);
    return (hour || 0) * 60 + (minute || 0);
  };
  const isAssignedStudentPiket = canBeAssignedPiket && piketDutyAssignments.some((item) => {
    const assignedUserId = String(item.teacherUserId || '').trim();
    const belongsToCurrentTeacher = assignedUserId
      ? Boolean(currentPiketUserId) && assignedUserId === currentPiketUserId
      : String(item.username || '').trim().toLowerCase() === currentPiketUsername;
    return belongsToCurrentTeacher &&
    item.status === 'Aktif' &&
    (item.date === 'ALL' || item.date === piketDateKey) &&
    piketMinute >= piketToMinutes(item.startTime || '06:30') &&
    piketMinute <= piketToMinutes(item.endTime || '15:30');
  });
  const isAdmin = roles.includes('ADMIN');
  const routeParams = new URLSearchParams(location.search);
  const isAdminOverview = location.pathname === '/admin' && (!routeParams.get('section') || routeParams.get('section') === 'overview');
  const isRoleOverview = ['/dashboard', '/tu', '/kepala-tu', '/bendahara', '/kepala-sekolah', '/waka-kurikulum', '/waka-kesiswaan', '/waka-humastri'].includes(location.pathname)
    && !routeParams.has('module') && !routeParams.has('tab') && !routeParams.has('section');
  const showAcademicCalendarMini = isAdminOverview || isRoleOverview;
  const adminSection = location.pathname === '/operator-dapodik' ? 'operatorDapodik'
    : location.pathname === '/preview-presensi' ? 'presensiOnline'
    : location.pathname === '/presensi-monitoring' ? 'previewPresensiMonitoring'
    : location.pathname === '/presensi-siswa-piket' ? 'previewQrSiswa'
    : location.pathname === '/preview-siswa' ? 'previewSiswa'
    : location.pathname === '/guru-bk' ? 'previewGuruBK'
     : location.pathname === '/kepala-tu' ? 'previewKepalaTU'
    : location.pathname === '/tu' ? 'previewTU'
    : location.pathname === '/bendahara' ? 'previewBendahara'
    : location.pathname === '/kepala-sekolah' ? 'previewKepalaSekolah'
    : location.pathname === '/waka-kurikulum' ? 'previewWakaKurikulum'
    : location.pathname === '/waka-kesiswaan' ? 'previewWakaKesiswaan'
    : location.pathname === '/waka-humastri' ? 'previewWakaHumastri'
    : (new URLSearchParams(location.search).get('section') || 'overview');
  const activeAdminItem = adminMenuGroups.flatMap((group) => group.items).find((item) => item.id === (adminSection === 'users' && routeParams.get('account') === 'students' ? 'usersStudents' : adminSection));
  const activeAdminGroup = adminMenuGroups.find((group) => group.items.some((item) => item.id === adminSection))?.label || 'Ringkasan';
  // Menu dikelompokkan agar sidebar ringkas; hanya grup aktif yang dibuka.
  const [expandedAdminGroups, setExpandedAdminGroups] = useState(() => new Set(['Operator']));
  useEffect(() => { const activeGroup = adminMenuGroups.find((group) => group.items.some((item) => item.id === adminSection))?.label; if (activeGroup) setExpandedAdminGroups((current) => new Set([...current, activeGroup])); }, [adminSection]);
  function toggleAdminGroup(label) {
    setExpandedAdminGroups((current) => {
      const next = new Set(current);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });
  }
  const navItems = useMemo(() => {
    // Urutan menu tetap konsisten untuk akun dengan lebih dari satu peran.
    // Semua menu Guru ditampilkan terlebih dahulu, lalu menu Wali Kelas.
    const order = [
      '/dashboard',
      '/presensi-online',
      '/siswa',
      '/presensi-monitoring',
      '/presensi-siswa-piket',
      '/teacher?tab=nilai',
      '/teacher?tab=capaian',
      '/teacher/learning',
      '/teacher/attendance-journal',
      '/tu', '/tu?module=master', '/tu?module=mutasi', '/tu?module=ppdb', '/tu?module=dokumen', '/tu?module=arsip-dokumen', '/tu?module=inventaris',
      '/bendahara', '/bendahara?module=tarif', '/bendahara?module=tagihan', '/bendahara?module=tunggakan', '/bendahara?module=verifikasi', '/bendahara?module=kuitansi', '/bendahara?module=laporan', '/bendahara?module=komponen-honor', '/bendahara?module=verifikasi-kehadiran', '/bendahara?module=penggajian', '/bendahara?module=pokja', '/bendahara?module=slip-gaji', '/bendahara?module=tanda-terima', '/bendahara?module=laporan-penggajian',
      '/kepala-sekolah', '/kepala-sekolah?module=persetujuan', '/kepala-sekolah?module=monitoring',
      '/waka-kurikulum', '/waka-kurikulum?module=jadwal', '/waka-kurikulum?module=beban', '/waka-kurikulum?module=erapor', '/waka-kurikulum?module=kalender',
      '/waka-kesiswaan', '/waka-kesiswaan?module=kedisiplinan', '/waka-kesiswaan?module=ekstrakurikuler', '/waka-kesiswaan?module=ppdb',
      '/waka-humastri', '/waka-humastri?module=kerjasama', '/waka-humastri?module=administrasi-pkl', '/waka-humastri?module=sinkronisasi', '/waka-humastri/mitra', '/waka-humastri?module=bkk', '/waka-humastri?module=jobfair', '/waka-humastri?module=pembimbing-hubin', '/waka-humastri?module=tefa', '/waka-humastri?module=program', '/waka-humastri?module=usulan-mitra', '/waka-humastri?module=pkl', '/kaprog/bengkel-lab', '/waka-humastri?module=monitoring-guru', '/waka-humastri?module=pembimbing-industri',
      '/guru-bk?module=pembinaan', '/guru-bk?module=konseling', '/guru-bk?module=poin', '/guru-bk?module=peringatan',
      '/homeroom/completeness',
      '/homeroom/attendance',
      '/homeroom/kokurikuler',
      '/homeroom/extracurricular',
      '/homeroom/notes',
      '/homeroom/pkl',
      '/homeroom/print'
    ];
    const byPath = new Map();
    roles.flatMap((role) => {
      const items = iconMap[role] || [];
      if (!items.length) return [];
      const summary = items.find((item) => item.label === 'Ringkasan') || items[0];
      const attendance = items.find((item) => item.to === '/presensi-online');
      const remaining = items.filter((item) => item !== summary && item !== attendance);
      return [summary, ...(attendance ? [attendance] : []), ...remaining];
    }).forEach((item) => {
      if (!byPath.has(item.to)) byPath.set(item.to, item.to === '/presensi-monitoring' ? { ...item, label: 'Monitoring Presensi' } : item);
    });
    if (isAssignedStudentPiket) {
      byPath.set('/presensi-siswa-piket', { to: '/presensi-siswa-piket', label: 'QR Presensi Siswa (Guru Piket)', icon: QrCode });
    }
    return [...byPath.values()].sort((a, b) => {
      const aIndex = order.indexOf(a.to);
      const bIndex = order.indexOf(b.to);
      return (aIndex < 0 ? order.length : aIndex) - (bIndex < 0 ? order.length : bIndex);
    });
  }, [roles, isAssignedStudentPiket]);
  const staffNavGroups = useMemo(() => {
    // Gabungkan seluruh kelompok menu dari semua role yang dimiliki akun.
    // Dua menu umum selalu berada di urutan pertama untuk setiap role.
    const definitions = [
      { label: 'Ringkasan', match: (item) => item.to === '/dashboard' },
      { label: 'Presensi Online', match: (item) => item.to === '/presensi-online' }
    ];

    if (roles.includes('STAF_TU')) definitions.push(
      { label: 'Tugas dari Kepala TU', match: (item) => item.to === '/tu?module=tugas' },
      { label: 'Data Siswa & GTK', match: (item) => ['/tu?module=master','/tu?module=mutasi','/tu?module=gtk','/tu?module=dokumen','/tu?module=arsip-dokumen'].includes(item.to) },
      { label: 'Administrasi & Rekap', match: (item) => ['/tu?module=ppdb','/tu?module=presensi','/tu?module=buku'].includes(item.to) }
    );

    if (roles.includes('KEPALA_TU')) definitions.push(
      { label: 'Supervisi TU', match: (item) => ['/kepala-tu?module=monitoring','/kepala-tu?module=persetujuan','/kepala-tu?module=laporan'].includes(item.to) },
      { label: 'Administrasi Siswa', match: (item) => ['/kepala-tu?module=master','/kepala-tu?module=mutasi','/kepala-tu?module=ppdb'].includes(item.to) },
      { label: 'Surat & Kepegawaian', match: (item) => ['/kepala-tu?module=surat','/kepala-tu?module=arsip'].includes(item.to) },
      { label: 'Sarana & Prasarana', match: (item) => ['/kepala-tu?module=inventaris','/kepala-tu?module=ruangan'].includes(item.to) }
    );

    if (roles.includes('WAKA_KURIKULUM')) definitions.push(
      { label: 'Pengelolaan Akademik', match: (item) => ['/waka-kurikulum?module=jadwal','/waka-kurikulum?module=beban','/waka-kurikulum?module=erapor','/waka-kurikulum?module=kalender'].includes(item.to) },
      { label: 'Presensi Guru & Siswa', match: (item) => ['/waka-kurikulum?module=presensi','/waka-kurikulum?module=aturan','/presensi-monitoring','/presensi-siswa-piket'].includes(item.to) }
    );

    const generalRoles = ['GURU_MAPEL','WALI_KELAS','BENDAHARA','KEPALA_SEKOLAH','WAKA_KESISWAAN','WAKASEK_HUBIN','KAPROG','GURU_BK','SISWA'];
    if (roles.some((role) => generalRoles.includes(role))) definitions.push(
      { label: 'Pembelajaran', match: (item) => item.to.startsWith('/teacher') },
      { label: 'Pengelolaan Rapor', match: (item) => item.to.startsWith('/homeroom/') },
      { label: 'Monitoring Presensi', match: (item) => ['/presensi-monitoring', '/presensi-siswa-piket'].includes(item.to) },
      { label: 'Kesiswaan & BK', match: (item) => item.to.startsWith('/waka-kesiswaan') || item.to.startsWith('/guru-bk') },
      { label: 'Hubungan Industri & Program Keahlian', match: (item) => item.to.startsWith('/waka-humastri') || item.to.startsWith('/kaprog/') },
      { label: 'Manajemen Sekolah', match: (item) => ['/tu', '/kepala-tu', '/kepala-sekolah', '/waka-kurikulum'].some((path) => item.to === path || item.to.startsWith(path + '?')) },
      { label: 'Keuangan', match: (item) => item.to.startsWith('/bendahara') },
      { label: 'Portal Siswa', match: (item) => item.to === '/siswa' }
    );

    const resolved = definitions.map((group) => ({
      label: group.label,
      items: navItems.filter(group.match)
    }));

    if (isAssignedPklMentor) {
      resolved.find((group) => group.label === 'Hubungan Industri & Program Keahlian')?.items.push(
        { to: '/waka-humastri?module=monitoring-guru', label: 'Monitoring Jurnal & Nilai PKL', icon: ClipboardList },
        { to: '/waka-humastri?module=pembimbing-industri', label: 'Pembimbing Industri', icon: ClipboardCheck }
      );
    }

    const seen = new Set();
    return resolved.map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        if (seen.has(item.to)) return false;
        seen.add(item.to);
        return true;
      })
    })).filter((group) => group.items.length > 0);
  }, [roles, navItems, isAssignedPklMentor]);
  const normalizedSidebarTreeQuery = sidebarTreeQuery.trim().toLocaleLowerCase('id-ID');
  const filterSidebarGroups = (groups) => {
    if (!normalizedSidebarTreeQuery) return groups;
    return groups.flatMap((group) => {
      const groupMatches = group.label.toLocaleLowerCase('id-ID').includes(normalizedSidebarTreeQuery);
      const items = groupMatches
        ? group.items
        : group.items.filter((item) => item.label.toLocaleLowerCase('id-ID').includes(normalizedSidebarTreeQuery));
      return items.length ? [{ ...group, items }] : [];
    });
  };
  const visibleAdminMenuGroups = filterSidebarGroups(adminMenuGroups);
  const visibleStaffNavGroups = filterSidebarGroups(staffNavGroups);

  // Sidebar semua role memakai perilaku yang sama dengan Admin:
  // setiap grup dapat dibuka atau dilipat secara independen.
  const [expandedStaffGroups, setExpandedStaffGroups] = useState(() => new Set(roles.includes('STAF_TU') ? ['Ringkasan', 'Manajemen Sekolah'] : ['Ringkasan']));
  useEffect(() => { const activeGroup = staffNavGroups.find((group) => group.items.some((item) => { const [path, query] = item.to.split('?'); return location.pathname === path && (query ? location.search === '?' + query : !location.search); }))?.label; const groupToOpen = activeGroup || (roles.includes('STAF_TU') && location.pathname === '/tu' ? 'Manajemen Sekolah' : ''); if (groupToOpen) setExpandedStaffGroups((current) => current.has(groupToOpen) ? current : new Set([...current, groupToOpen])); }, [location.pathname, location.search, staffNavGroups, roles]);
  function toggleStaffGroup(label) {
    setExpandedStaffGroups((current) => {
      const next = new Set(current);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });
  }

  const commandItems = useMemo(() => {
    if (isAdmin) {
      return adminMenuGroups.flatMap((group) => group.items.map((item) => ({
        key: item.id,
        label: item.label,
        description: group.label,
        group: group.label,
        icon: item.icon,
        to: adminMenuPath(item.id)
      })));
    }
    return staffNavGroups.flatMap((group) => group.items.map((item) => ({
      key: item.to,
      label: item.label,
      description: group.label,
      group: group.label,
      icon: item.icon,
      to: item.to
    })));
  }, [isAdmin, staffNavGroups]);

  const filteredCommandItems = useMemo(() => {
    const query = commandQuery.trim().toLocaleLowerCase('id-ID');
    if (!query) return commandItems;
    return commandItems.filter((item) =>
      (item.label + ' ' + item.description + ' ' + item.group).toLocaleLowerCase('id-ID').includes(query)
    );
  }, [commandItems, commandQuery]);

  useEffect(() => {
    if (commandActiveIndex >= filteredCommandItems.length) setCommandActiveIndex(0);
  }, [commandActiveIndex, filteredCommandItems.length]);

  const activeLabel = (isAdmin ? activeAdminItem?.label : navItems.find((item) => { const [path, query] = item.to.split('?'); return location.pathname === path && (query ? location.search === `?${query}` : !location.search); })?.label) || (isAdmin ? (isAdminOverview ? 'Ringkasan' : 'Administrasi') : 'Ringkasan');
  // Empat pintasan paling relevan; semua menu lain tetap ada di drawer.
  const mobileLinks = isAdmin
    ? [
        { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
        { id: 'presensiOnline', label: 'Presensi Online', icon: Fingerprint },
        { id: 'Kelas', label: 'Kelas', icon: School },
        { id: 'Mapel', label: 'Mapel', icon: BookOpen },
        { id: 'users', label: 'Pengguna', icon: Users }
      ]
    : (() => {
        const home = navItems.find((item) => item.to === '/dashboard' || item.to === '/siswa');
        const preferredPaths = [
          '/siswa',
          '/teacher?tab=nilai',
          '/homeroom/completeness',
          '/tu?module=master',
          '/bendahara?module=tagihan',
          '/kepala-sekolah?module=monitoring',
          '/waka-kurikulum?module=jadwal',
          '/waka-kesiswaan?module=kedisiplinan',
          '/waka-humastri?module=kerjasama',
          '/guru-bk?module=pembinaan'
        ];
        const primary = preferredPaths
          .map((path) => navItems.find((item) => item.to === path))
          .filter((item) => item && item.to !== home?.to)
          .slice(0, 2);
        const presence = navItems.find((item) => item.to === '/presensi-online');
        return [home, presence, ...primary].filter(Boolean).slice(0, 4);
      })();

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
      setLogoutConfirmOpen(false);
    }
  }

  async function handleReturnToAdmin() {
    setReturningToAdmin(true);
    setReturnAccessError('');
    try {
      await returnToAdmin();
      navigate('/admin', { replace: true });
    } catch (error) {
      setReturnAccessError(error.message || 'Belum dapat kembali ke Admin. Sesi Admin mungkin sudah berakhir.');
    } finally {
      setReturningToAdmin(false);
    }
  }


  async function launchPresensi(event) {
    event?.preventDefault?.();
    setMobileOpen(false);
    const presensiUrl = String(import.meta.env.VITE_PRESENSI_URL || '').trim();
    if (!presensiUrl) {
      window.dispatchEvent(new CustomEvent('erapor:siakad-write-error', { detail: { message: 'Alamat aplikasi Presensi belum dikonfigurasi. Menu belum dapat dibuka.' } }));
      return;
    }

    // Buka tab secara sinkron agar browser tidak memblokir popup setelah proses API selesai.
    const popup = window.open('about:blank', '_blank');
    if (!popup) {
      window.dispatchEvent(new CustomEvent('erapor:siakad-write-error', { detail: { message: 'Browser memblokir tab baru. Izinkan pop-up untuk SIAKAD lalu coba kembali.' } }));
      return;
    }
    try { popup.opener = null; } catch {}

    if (presensiLaunchBusy) { try { popup.close(); } catch {} return; }
    setPresensiLaunchBusy(true);
    try {
      const result = await api.issuePresensiSsoTicket(token);
      if (!result?.ticket) throw new Error('SIAKAD tidak menerbitkan tiket Presensi.');
      const target = new URL(presensiUrl, window.location.origin);
      if (target.protocol !== 'https:') throw new Error('Alamat aplikasi Presensi harus menggunakan HTTPS.');
      target.hash = new URLSearchParams({ sso: result.ticket }).toString();
      popup.location.replace(target.toString());
    } catch (error) {
      try { popup.close(); } catch {}
      window.dispatchEvent(new CustomEvent('erapor:siakad-write-error', { detail: { message: error?.message || 'Presensi belum dapat dibuka. Periksa sesi SIAKAD.' } }));
    } finally {
      setPresensiLaunchBusy(false);
    }
  }

  async function submitPasswordChange(event) {
    event.preventDefault();
    setPasswordError('');
    if (newPassword.length < 10) {
      setPasswordError('Password baru harus memiliki minimal 10 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Konfirmasi password baru belum sama.');
      return;
    }
    setPasswordBusy(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (error) {
      setPasswordError(error.message || 'Password belum dapat diperbarui.');
    } finally {
      setPasswordBusy(false);
    }
  }

  const renderSidebar = (collapsed = false, mobileDrawer = false) => (
    <>
      <div className={"rz-brand siakad-reference-sidebar-brand relative flex shrink-0 items-center border-b border-line transition-all duration-300 " + (collapsed ? "justify-center px-2" : "gap-3 px-4")}>
        {collapsed && !mobileDrawer ? (
          <button
            type="button"
            onClick={() => setDesktopSidebarCollapsed(false)}
            title="Perluas sidebar"
            aria-label="Perluas sidebar"
            aria-pressed="true"
            className="sidebar-collapsed-logo-toggle group relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-transparent bg-transparent p-1 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2"
          >
            <span className="relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl bg-transparent text-brand-700 transition-all duration-200 group-hover:scale-[0.96] group-hover:rounded-lg">
              {schoolBranding.logo ? (
                <img src={schoolBranding.logo} alt="Logo sekolah" className="h-full w-full object-contain transition-opacity duration-150 group-hover:opacity-35" />
              ) : (
                <GraduationCap size={22}/>
              )}
              <span aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-xl bg-[#14325C]/75 text-white opacity-0 transition-all duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
                <PanelLeftOpen size={19} strokeWidth={2}/>
              </span>
            </span>
          </button>
        ) : (
          <>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-transparent text-brand-700">
              {schoolBranding.logo ? <img src={schoolBranding.logo} alt="Logo sekolah" className="h-full w-full object-contain" /> : <GraduationCap size={22} />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="whitespace-normal break-words text-sm font-semibold leading-4 tracking-tight text-ink">{schoolBranding.systemName}</p>
              <p className="whitespace-normal break-words text-xs leading-4 text-muted">{schoolBranding.schoolName}</p>
            </div>
            {!mobileDrawer && (
              <button
                type="button"
                onClick={() => setDesktopSidebarCollapsed(true)}
                title="Ciutkan sidebar"
                aria-label="Ciutkan sidebar"
                aria-pressed="false"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-canvas hover:text-brand-700"
              >
                <PanelLeftClose size={17}/>
              </button>
            )}
          </>
        )}
      </div>

      <div className={"border-b border-line pb-3 " + (collapsed ? "px-2 pt-3" : "px-4 pt-3")}>
        {!collapsed && <div className="mb-2 px-1"><span className="sidebar-section-label">Navigasi</span></div>}
        {collapsed ? (
          <button
            type="button"
            onClick={() => { setCommandPaletteOpen(true); setCommandQuery(''); setCommandActiveIndex(0); }}
            title="Cari menu dan aksi (Ctrl + K)"
            aria-label="Buka pencarian menu"
            className="siakad-reference-command-trigger group mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-line shadow-sm transition-all"
          >
            <Search size={17} className="text-slate-400 transition-colors group-hover:text-brand-600"/>
          </button>
        ) : (
          <div className="siakad-tree-search">
            <Search size={16} aria-hidden="true"/>
            <input
              type="search"
              value={sidebarTreeQuery}
              onChange={(event) => setSidebarTreeQuery(event.target.value)}
              placeholder="Cari menu atau modul…"
              aria-label="Cari menu sidebar"
              className="siakad-tree-search-input"
            />
            {sidebarTreeQuery ? (
              <button type="button" onClick={() => setSidebarTreeQuery('')} aria-label="Hapus pencarian menu" className="siakad-tree-search-clear">
                <X size={14}/>
              </button>
            ) : (
              <button type="button" onClick={() => { setCommandPaletteOpen(true); setCommandQuery(''); setCommandActiveIndex(0); }} title="Pencarian cepat (Ctrl + K)" className="siakad-tree-search-shortcut">
                <Command size={10}/> K
              </button>
            )}
          </div>
        )}
      </div>

      <div className={"sidebar-scroll-area min-h-0 flex-1 overflow-y-auto overscroll-contain py-4 " + (collapsed ? "px-2" : "px-3")}>
        {isAdmin ? (
          collapsed ? (
            <nav className="space-y-2" aria-label="Menu administrator">
              {adminMenuGroups.map((group, groupIndex) => (
                <div key={group.label} className={groupIndex ? "border-t border-line pt-2" : ""}>
                  <div className="space-y-1">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = ((location.pathname === "/preview-presensi" && item.id === "presensiOnline") || (location.pathname.startsWith("/admin") && activeAdminItem?.id === item.id) || (location.pathname === "/operator-dapodik" && item.id === "operatorDapodik") || (location.pathname === "/tu" && item.id === "previewTU") || (location.pathname === "/bendahara" && item.id === "previewBendahara") || (location.pathname === "/kepala-sekolah" && item.id === "previewKepalaSekolah") || (location.pathname === "/waka-kurikulum" && item.id === "previewWakaKurikulum") || (location.pathname === "/waka-kesiswaan" && item.id === "previewWakaKesiswaan") || (location.pathname === "/waka-humastri" && item.id === "previewWakaHumastri") || (location.pathname === "/guru-bk" && item.id === "previewGuruBK") || (location.pathname === "/preview-siswa" && item.id === "previewSiswa"));
                      const to = adminMenuPath(item.id);
                      return (
                        <Link
                          key={item.id}
                          to={to}
                          viewTransition
                          onClick={(event) => { if (item.to === '/presensi-online') { launchPresensi(event); return; } setMobileOpen(false); }}
                          title={item.label}
                          aria-label={item.label}
                          aria-current={active ? "page" : undefined}
                          className="siakad-sidebar-icon-link mx-auto flex h-11 w-11 items-center justify-center rounded-xl transition-all"
                        >
                          <Icon size={19} strokeWidth={1.8}/>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>
          ) : (
            <nav className="rz-nav siakad-tree-nav" aria-label="Menu utama administrator">
              {visibleAdminMenuGroups.length === 0 && <p className="px-2 py-4 text-center text-xs text-muted">Menu tidak ditemukan.</p>}
              {visibleAdminMenuGroups.map((group) => {
                const expanded = Boolean(normalizedSidebarTreeQuery) || expandedAdminGroups.has(group.label);
                const groupActive = group.items.some((item) => item.id === adminSection);
                const groupId = "admin-menu-" + group.label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
                if (group.items.length === 1) {
                  const item = group.items[0];
                  const Icon = item.icon;
                  const active = ((location.pathname === "/preview-presensi" && item.id === "presensiOnline") || (location.pathname.startsWith("/admin") && activeAdminItem?.id === item.id) || (location.pathname === "/operator-dapodik" && item.id === "operatorDapodik") || (location.pathname === "/tu" && item.id === "previewTU") || (location.pathname === "/bendahara" && item.id === "previewBendahara") || (location.pathname === "/kepala-sekolah" && item.id === "previewKepalaSekolah") || (location.pathname === "/waka-kurikulum" && item.id === "previewWakaKurikulum") || (location.pathname === "/waka-kesiswaan" && item.id === "previewWakaKesiswaan") || (location.pathname === "/waka-humastri" && item.id === "previewWakaHumastri") || (location.pathname === "/guru-bk" && item.id === "previewGuruBK") || (location.pathname === "/preview-siswa" && item.id === "previewSiswa"));
                  return (
                    <Link key={item.id} to={adminMenuPath(item.id)} viewTransition onClick={(event) => { if (item.to === '/presensi-online') { launchPresensi(event); return; } setMobileOpen(false); }} aria-current={active ? "page" : undefined}
                      className="nav-link siakad-sidebar-link siakad-tree-root-link flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all">
                      <Icon size={17} strokeWidth={1.8}/>
                      <span className="min-w-0 flex-1 truncate whitespace-nowrap leading-5">{item.label}</span>
                    </Link>
                  );
                }
                return (
                  <div key={group.label} className="siakad-tree-group">
                    <button
                      type="button"
                      aria-expanded={expanded}
                      aria-controls={groupId}
                      onClick={() => toggleAdminGroup(group.label)}
                      className={"siakad-tree-folder " + (groupActive ? "is-active" : "")}
                    >
                      <span className="siakad-tree-folder-icon">{expanded ? <FolderOpen size={15}/> : <Folder size={15}/>}</span>
                      <span className="min-w-0 flex-1 truncate text-left">{group.label}</span>
                      <ChevronDown size={14} className={"siakad-tree-folder-caret " + (expanded ? "is-open" : "")}/>
                    </button>
                    <div id={groupId} aria-hidden={!expanded} className={"admin-nav-collapse " + (expanded ? "is-open" : "")}>
                      <div className="admin-nav-collapse-inner siakad-tree-children">
                        {group.items.map((item) => {
                          const Icon = item.icon;
                          const active = ((location.pathname === "/preview-presensi" && item.id === "presensiOnline") || (location.pathname.startsWith("/admin") && activeAdminItem?.id === item.id) || (location.pathname === "/operator-dapodik" && item.id === "operatorDapodik") || (location.pathname === "/tu" && item.id === "previewTU") || (location.pathname === "/bendahara" && item.id === "previewBendahara") || (location.pathname === "/kepala-sekolah" && item.id === "previewKepalaSekolah") || (location.pathname === "/waka-kurikulum" && item.id === "previewWakaKurikulum") || (location.pathname === "/waka-kesiswaan" && item.id === "previewWakaKesiswaan") || (location.pathname === "/waka-humastri" && item.id === "previewWakaHumastri") || (location.pathname === "/guru-bk" && item.id === "previewGuruBK") || (location.pathname === "/preview-siswa" && item.id === "previewSiswa"));
                          const to = adminMenuPath(item.id);
                          return (
                            <Link
                              key={item.id}
                              to={to}
                              viewTransition
                              onClick={(event) => { if (item.to === '/presensi-online') { launchPresensi(event); return; } setMobileOpen(false); }}
                              aria-current={active ? "page" : undefined}
                              tabIndex={expanded ? 0 : -1}
                              className="nav-link siakad-sidebar-link siakad-tree-leaf group flex min-h-9 items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-all"
                            >
                              <Icon size={17} strokeWidth={1.8}/>
                              <span className="min-w-0 flex-1 truncate whitespace-nowrap leading-5">{item.label}</span>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </nav>
          )
        ) : (
          collapsed ? (
            <nav className="space-y-2" aria-label="Menu pengguna">
              {staffNavGroups.map((group, groupIndex) => (
                <div key={group.label} className={groupIndex ? "border-t border-line pt-2" : ""}>
                  <div className="space-y-1">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const [path, query] = item.to.split("?");
                      const active = location.pathname === path && (query ? location.search === "?" + query : !location.search);
                      return (
                        <Link key={item.to} to={item.to} viewTransition onClick={(event) => { if (item.to === '/presensi-online') { launchPresensi(event); return; } setMobileOpen(false); }}
                          title={item.label} aria-label={item.label} aria-current={active ? "page" : undefined}
                          className="siakad-sidebar-icon-link mx-auto flex h-11 w-11 items-center justify-center rounded-xl transition-all">
                          <Icon size={19} strokeWidth={1.8}/>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>
          ) : (
            <nav className="rz-nav siakad-tree-nav" aria-label="Menu utama pengguna">
              {visibleStaffNavGroups.length === 0 && <p className="px-2 py-4 text-center text-xs text-muted">Menu tidak ditemukan.</p>}
              {visibleStaffNavGroups.map((group) => {
                const expanded = Boolean(normalizedSidebarTreeQuery) || expandedStaffGroups.has(group.label);
                const groupActive = group.items.some((item) => {
                  const [path, query] = item.to.split("?");
                  return location.pathname === path && (query ? location.search === "?" + query : !location.search);
                });
                const groupId = "staff-menu-" + group.label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
                if (group.items.length === 1) {
                  const item = group.items[0];
                  const Icon = item.icon;
                  const [path, query] = item.to.split("?");
                  const active = location.pathname === path && (query ? location.search === "?" + query : !location.search);
                  return (
                    <Link key={item.to} to={item.to} viewTransition onClick={(event) => { if (item.to === '/presensi-online') { launchPresensi(event); return; } setMobileOpen(false); }} aria-current={active ? "page" : undefined}
                      className="nav-link siakad-sidebar-link siakad-tree-root-link flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all">
                      <Icon size={17} strokeWidth={1.8}/>
                      <span className="min-w-0 flex-1 truncate whitespace-nowrap leading-5">{item.label}</span>
                    </Link>
                  );
                }
                return (
                  <div key={group.label} className="siakad-tree-group">
                    <button type="button" aria-expanded={expanded} aria-controls={groupId}
                      onClick={() => toggleStaffGroup(group.label)}
                      className={"siakad-tree-folder " + (groupActive ? "is-active" : "")}>
                      <span className="siakad-tree-folder-icon">{expanded ? <FolderOpen size={15}/> : <Folder size={15}/>}</span>
                      <span className="min-w-0 flex-1 truncate text-left">{group.label}</span>
                      <ChevronDown size={14} className={"siakad-tree-folder-caret " + (expanded ? "is-open" : "")}/>
                    </button>
                    <div id={groupId} aria-hidden={!expanded} className={"admin-nav-collapse " + (expanded ? "is-open" : "")}>
                      <div className="admin-nav-collapse-inner siakad-tree-children">
                        {group.items.map((item) => {
                          const Icon = item.icon;
                          const [path, query] = item.to.split("?");
                          const active = location.pathname === path && (query ? location.search === "?" + query : !location.search);
                          return (
                            <Link key={item.to} to={item.to} viewTransition onClick={(event) => { if (item.to === '/presensi-online') { launchPresensi(event); return; } setMobileOpen(false); }}
                              aria-current={active ? "page" : undefined} tabIndex={expanded ? 0 : -1}
                              className="nav-link siakad-sidebar-link siakad-tree-leaf group flex min-h-9 items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-all">
                              <Icon size={17} strokeWidth={1.8}/>
                              <span className="min-w-0 flex-1 truncate whitespace-nowrap leading-5">{item.label}</span>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </nav>
          )
        )}
      </div>

      <div className={"mt-auto border-t border-line " + (collapsed ? "p-2" : "p-3")}>
        {collapsed ? (
          <div className="flex flex-col items-center gap-2">
            <div title={(user?.fullName || "Pengguna") + " · " + roleLabel(roles)} aria-label={(user?.fullName || "Pengguna") + " · " + roleLabel(user?.roles)}
              className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-canvas">
              <ProfileAvatar gender={user?.gender} roles={roles} className="h-10 w-10"/>
            </div>
            <button type="button" onClick={() => setLogoutConfirmOpen(true)} title="Keluar" aria-label="Keluar"
              className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-600 transition hover:bg-red-50 hover:text-red-700">
              <LogOut size={18}/>
            </button>
          </div>
        ) : (
          <>
            <div className="mb-3 flex items-center gap-3 rounded-xl bg-canvas p-3">
              <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full bg-white"><ProfileAvatar gender={user?.gender} roles={user?.roles} className="h-9 w-9"/></div>
              <div className="min-w-0 flex-1">
                <p className="whitespace-normal break-words text-xs font-semibold leading-4 text-ink">{user?.fullName}</p>
                <p className="whitespace-normal break-words text-xs leading-4 text-muted">{roleLabel(user?.roles)}</p>
              </div>
            </div>
            <button type="button" onClick={() => setLogoutConfirmOpen(true)} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-600 transition hover:bg-red-50 hover:text-red-700"><LogOut size={17}/>Keluar</button>
          </>
        )}
      </div>
    </>
  );

  return (
    <DeleteManagerProvider>
    <ToastProvider>
    <>
    <div className="min-h-screen bg-canvas siakad-reference-shell">
      <aside className={`siakad-reference-sidebar fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-line bg-white transition-[width] duration-200 ease-out lg:flex ${desktopSidebarCollapsed ? 'w-[76px]' : 'w-[252px]'}`}>
        {renderSidebar(desktopSidebarCollapsed, false)}
      </aside>
      <div aria-hidden="true" className={"fixed inset-0 z-40 bg-slate-950/30 transition-opacity duration-200 lg:hidden " + (mobileOpen ? "opacity-100" : "pointer-events-none opacity-0")} onClick={() => setMobileOpen(false)} />
      <aside id="mobile-navigation-drawer" aria-label="Menu navigasi seluler" aria-hidden={!mobileOpen} inert={!mobileOpen} className={`siakad-reference-mobile-drawer fixed inset-y-0 left-0 z-50 flex w-[min(86vw,300px)] flex-col border-r border-line bg-white shadow-menu panel-spring transition-transform lg:hidden ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="absolute right-3 top-4"><button type="button" onClick={() => setMobileOpen(false)} aria-label="Tutup menu navigasi" className="rounded-full p-2 text-muted hover:bg-canvas"><X size={18} aria-hidden="true" /></button></div>
        {renderSidebar(false, true)}
      </aside>
      <div className={`rz-main transition-[padding] duration-200 ease-out ${desktopSidebarCollapsed ? 'lg:pl-[76px]' : 'lg:pl-[252px]'}`}>
        <header className="rz-topbar siakad-reference-topbar sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-line bg-white/90 px-4 backdrop-blur-xl sm:px-7">
          <div className="mobile-header-left flex items-center gap-3">
            <button type="button" onClick={() => setMobileOpen((open) => !open)} className="rounded-xl p-2 text-muted hover:bg-canvas lg:hidden" aria-label={mobileOpen ? "Tutup menu" : "Buka menu"} aria-expanded={mobileOpen} aria-controls="mobile-navigation-drawer"><span aria-hidden="true" className={"menu-morph " + (mobileOpen ? "is-open" : "")}><i /><i /><i /></span></button>
            
            {activeLabel !== 'Kunci Semester' && <span className="mobile-header-title min-w-0 flex-1 truncate px-1 text-xs font-semibold text-ink">{activeLabel}</span>}
            
          </div>
          <div className="mobile-header-meta flex items-center gap-2">
            {activeTerm.academicYear && <div className="mobile-term-pill inline-flex min-w-max shrink-0 flex-nowrap items-center whitespace-nowrap rounded-full border border-line bg-white px-2 py-1.5 text-xs text-muted sm:px-3 sm:text-xs"><span className="shrink-0 whitespace-nowrap font-semibold text-ink">{activeTerm.academicYear}</span><span className="mx-1 text-slate-300">·</span>{activeTerm.semester === "GANJIL" ? "Ganjil" : activeTerm.semester === "GENAP" ? "Genap" : activeTerm.semester}</div>}
            <div className="relative shrink-0" ref={appSwitcherRef}>
              <button
                type="button"
                className="rz-icon-btn"
                aria-label="Pindah layanan"
                aria-haspopup="menu"
                aria-expanded={appSwitcherOpen}
                title="Pindah layanan"
                onClick={() => setAppSwitcherOpen((open) => !open)}
              >
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
                  <circle cx="5" cy="5" r="1.4" fill="currentColor"/>
                  <circle cx="12" cy="5" r="1.4" fill="currentColor"/>
                  <circle cx="19" cy="5" r="1.4" fill="currentColor"/>
                  <circle cx="5" cy="12" r="1.4" fill="currentColor"/>
                  <circle cx="12" cy="12" r="1.4" fill="currentColor"/>
                  <circle cx="19" cy="12" r="1.4" fill="currentColor"/>
                  <circle cx="5" cy="19" r="1.4" fill="currentColor"/>
                  <circle cx="12" cy="19" r="1.4" fill="currentColor"/>
                  <circle cx="19" cy="19" r="1.4" fill="currentColor"/>
                </svg>
              </button>
              {appSwitcherOpen && (
                <div
                  role="menu"
                  aria-label="Pindah layanan"
                  className="absolute right-0 top-[calc(100%+10px)] z-[80] w-[264px] origin-top-right rounded-xl border border-line bg-white p-1.5 siakad-app-switcher-popover text-ink shadow-menu transition duration-200 ease-out"
                  style={{ animation: 'rz-switcher-in 180ms cubic-bezier(0.22, 1, 0.36, 1) both' }}
                >
                  <div className="px-3 pb-2 pt-2 text-[11px] font-semibold uppercase tracking-[.12em] text-muted">Pindah layanan</div>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={roles.includes('ADMIN') || presensiLaunchBusy}
                    onClick={(event) => { setAppSwitcherOpen(false); launchPresensi(event); }}
                    className="flex min-h-14 w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="M9 16l2 2 4-4"/></svg>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-ink">Presensi</span>
                      <span className="mt-0.5 block text-xs text-muted">{roles.includes('ADMIN') ? 'Tidak tersedia untuk akun Admin' : presensiLaunchBusy ? 'Membuka layanan…' : 'Kehadiran dan pengajuan izin'}</span>
                    </span>
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAppSwitcherOpen(false);
                      const userRoles = Array.isArray(user?.roles) ? user.roles : [];
                      navigate(userRoles.includes('ADMIN') ? '/admin' : (userRoles.length === 1 && userRoles.includes('SISWA') ? '/siswa' : '/dashboard'));
                    }}
                    className="flex min-h-14 w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-canvas"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-canvas text-ink">
                      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l9 4.5-9 4.5-9-4.5L12 3Z"/><path d="M3 12l9 4.5 9-4.5M3 16.5L12 21l9-4.5"/></svg>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-ink">SIAKAD</span>
                      <span className="mt-0.5 block text-xs text-muted">Ruang akademik sesuai hak akses</span>
                    </span>
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>
                  </button>
                  <div className="my-1.5 border-t border-line"/>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => { setAppSwitcherOpen(false); navigate('/'); }}
                    className="flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-xs font-medium text-muted transition-colors hover:bg-canvas hover:text-ink"
                  >
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 11l9-8 9 8"/><path d="M9 21V10h6v11"/></svg>
                    Portal publik
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => { setAppSwitcherOpen(false); setLogoutConfirmOpen(true); }}
                    className="flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-xs font-medium text-muted transition-colors hover:bg-canvas hover:text-ink"
                  >
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
                    Keluar dari akun ini
                  </button>
                </div>
              )}
            </div>
            <div className={`mobile-network-indicator flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-xs ${networkOnline ? 'border-line bg-white text-muted' : 'border-amber-200 bg-amber-50 text-amber-800'}`}>
              {networkOnline ? <Wifi size={13} className="text-emerald-600"/> : <WifiOff size={13} className="text-amber-700"/>}
              <span className="mobile-network-label">{networkOnline ? 'Terhubung' : 'Offline'}</span>
            </div>
            <button type="button" className="rz-icon-btn rz-theme-toggle" aria-label={themeMode === 'dark' ? 'Aktifkan tema terang' : 'Aktifkan tema gelap'} title={themeMode === 'dark' ? 'Tema terang' : 'Tema gelap'} onClick={() => { const next = themeMode === 'dark' ? 'light' : 'dark'; window.reatozTheme?.set(next); setThemeMode(next); }}>
              <Sun className="icon-sun" size={18} aria-hidden="true" />
              <Moon className="icon-moon" size={18} aria-hidden="true" />
            </button>
          </div>
        </header>
        {!networkOnline && (
          <div role="status" aria-live="polite" className="sticky top-[68px] z-10 flex items-start gap-2 border-b border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 sm:px-7">
            <WifiOff size={16} className="mt-0.5 shrink-0"/>
            <div className="min-w-0">
              <p className="font-semibold">Koneksi ke server e-Rapor terputus</p>
              <p className="mt-0.5 leading-5">Data yang sudah tampil tetap tersedia. Periksa koneksi internet atau layanan server, lalu sambungkan kembali sebelum menyimpan perubahan.</p>
            </div>
          </div>
        )}
        {user?.isSwitchedAccess && (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-3 sm:px-7">
            <div className="mx-auto flex max-w-[1500px] flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-xs leading-5 text-amber-900">
                <p className="font-semibold">Tukar Akses aktif · {user.fullName}</p>
                <p>Dimulai oleh Admin {user.actingAdminName || 'sekolah'}. Akses sementara berakhir setelah maksimal 1 jam.</p>
                {returnAccessError && <p role="alert" className="mt-1 font-semibold text-red-700">{returnAccessError}</p>}
              </div>
              <button type="button" disabled={returningToAdmin} onClick={handleReturnToAdmin} className="button-secondary min-h-9 shrink-0 gap-2 border-amber-300 bg-white text-amber-900 hover:bg-amber-100">
                <ArrowLeftRight size={15} />{returningToAdmin ? 'Mengembalikan akses…' : 'Kembali ke Admin'}
              </button>
            </div>
          </div>
        )}
        <main ref={mainRef} className="rz-content siakad-reference-main page-enter mx-auto w-full max-w-[1500px] p-4 pb-28 sm:p-6 sm:pb-28 lg:p-8 lg:pb-8">
          {showAcademicCalendarMini ? (
            <div className="siakad-dashboard-layout min-w-0">
              <div className="siakad-dashboard-content min-w-0"><Outlet /></div>
              <aside className="siakad-dashboard-calendar min-w-0 lg:sticky lg:top-[88px]">
                <AcademicCalendarMini />
              </aside>
            </div>
          ) : <Outlet />}
        </main>
      <nav className="mobile-bottom-nav fixed inset-x-0 bottom-0 z-30 border-t border-line lg:hidden" aria-label="Navigasi utama">
        <div className="mx-auto flex min-h-[60px] max-w-2xl items-stretch justify-around gap-1 px-2 pt-1.5">
          {mobileLinks.map((item) => {
            const Icon = item.icon;
            const to = isAdmin ? adminMenuPath(item.id) : item.to;
            const active = isAdmin
              ? (location.pathname.startsWith('/admin') && adminSection === item.id) || (location.pathname === '/tu' && item.id === 'previewTU') || (location.pathname === '/bendahara' && item.id === 'previewBendahara') || (location.pathname === '/kepala-sekolah' && item.id === 'previewKepalaSekolah') || (location.pathname === '/waka-kurikulum' && item.id === 'previewWakaKurikulum') || (location.pathname === '/waka-kesiswaan' && item.id === 'previewWakaKesiswaan') || (location.pathname === '/waka-humastri' && item.id === 'previewWakaHumastri') || (location.pathname === '/preview-siswa' && item.id === 'previewSiswa') || (location.pathname === '/preview-presensi' && item.id === 'presensiOnline')
              : (() => {
                  const [path, query] = item.to.split('?');
                  return location.pathname === path && (query ? location.search === '?' + query : !location.search);
                })();
            return (
              <button key={item.id || item.to} type="button" aria-current={active ? 'page' : undefined}
                onClick={(event) => { if (!isAdmin && item.to === '/presensi-online') { launchPresensi(event); return; } navigate(to, { viewTransition: true }); setMobileOpen(false); }}
                className={"mobile-bottom-link relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-lg px-1 py-1.5 text-xs font-semibold transition-colors " + (active ? "text-brand-700" : "text-slate-500 hover:bg-canvas")}>
                {active && <span aria-hidden="true" className="nav-bottom-shared-pill" style={{ viewTransitionName: "active-bottom-nav" }} />}
                <span className="relative z-10 flex flex-col items-center justify-center gap-1"><Icon size={19} strokeWidth={active ? 2.2 : 1.8} /><span className="max-w-full whitespace-normal break-words text-center leading-3">{item.label}</span></span>
              </button>
            );
          })}
          <button type="button" onClick={() => setMobileOpen(true)} aria-label="Buka semua menu" aria-expanded={mobileOpen} aria-controls="mobile-navigation-drawer"
            className="mobile-bottom-menu flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-lg px-1 py-1.5 text-xs font-semibold text-slate-500 transition-colors hover:bg-canvas">
            <Menu size={19} aria-hidden="true" /><span>Menu</span>
          </button>
        </div>
      </nav>
      </div>
      <ConfirmActionModal
        open={logoutConfirmOpen}
        onClose={() => setLogoutConfirmOpen(false)}
        onConfirm={handleLogout}
        icon={LogOut}
        tone="neutral"
        eyebrow="AKHIRI SESI"
        title="Keluar dari akun?"
        description="Sesi aplikasi akan diakhiri dan Anda akan kembali ke halaman masuk."
        contextCaption="AKUN YANG SEDANG AKTIF"
        contextLabel={user?.fullName || user?.username || 'Akun aktif'}
        note="Pastikan pekerjaan yang sedang dilakukan sudah tersimpan sebelum keluar."
        confirmLabel="Ya, keluar"
        busy={loggingOut}
        busyLabel="Sedang keluar…"
      />
      {user?.mustChangePassword && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm">
          <form ref={passwordChangePanelRef} onSubmit={submitPasswordChange} role="dialog" aria-modal="true" aria-labelledby="password-change-title" aria-describedby="password-change-description" className="rz-password-change-panel w-full max-w-md rounded-3xl bg-white p-6 shadow-menu sm:p-8">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700"><LockKeyhole size={22} /></div>
            <h2 id="password-change-title" className="mt-5 text-xl font-semibold tracking-tight text-ink">Perbarui password Anda</h2>
            <p id="password-change-description" className="mt-2 text-sm leading-6 text-muted">Akun ini menggunakan password awal atau password sementara dari administrator. Buat password baru sebelum melanjutkan.</p>
            <div className="mt-5 space-y-3">
              <div><label htmlFor="password-change-current" className="form-label">Password saat ini</label><input id="password-change-current" type="password" required autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className="field-control form-control" /></div>
              <div><label htmlFor="password-change-new" className="form-label">Password baru</label><input id="password-change-new" type="password" required minLength={10} autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className="field-control" /><p className="mt-1 text-xs text-muted">Minimal 10 karakter.</p></div>
              <div><label htmlFor="password-change-confirm" className="form-label">Ulangi password baru</label><input id="password-change-confirm" type="password" required minLength={10} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="field-control" /></div>
            </div>
            {passwordError && <p role="alert" className="alert alert--danger mt-4 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">{passwordError}</p>}
            <button type="submit" disabled={passwordBusy} className="button-primary mt-5 w-full gap-2">{passwordBusy ? 'Menyimpan…' : 'Simpan password baru'}{!passwordBusy && <ShieldCheck size={16} />}</button>
          </form>
        </div>
      )}
    </div>
    {commandPaletteOpen && (
      <div
        className="command-palette-backdrop"
        onMouseDown={(event) => { if (event.target === event.currentTarget) setCommandPaletteOpen(false); }}
      >
        <section
          role="dialog"
          aria-modal="true"
          aria-labelledby="command-palette-title"
          className="command-palette-panel"
        >
          <div className="command-palette-search">
            <Search size={20} className="shrink-0 text-brand-600"/>
            <input
              ref={commandInputRef}
              type="search"
              role="combobox"
              aria-expanded="true"
              aria-autocomplete="list"
              value={commandQuery}
              onChange={(event) => setCommandQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'ArrowDown') {
                  event.preventDefault();
                  setCommandActiveIndex((current) => Math.min(filteredCommandItems.length - 1, current + 1));
                } else if (event.key === 'ArrowUp') {
                  event.preventDefault();
                  setCommandActiveIndex((current) => Math.max(0, current - 1));
                } else if (event.key === 'Enter' && filteredCommandItems[commandActiveIndex]) {
                  event.preventDefault();
                  navigate(filteredCommandItems[commandActiveIndex].to);
                  setCommandPaletteOpen(false);
                } else if (event.key === 'Escape') {
                  event.preventDefault();
                  setCommandPaletteOpen(false);
                }
              }}
              placeholder="Cari halaman, menu, atau fitur…"
              aria-label="Cari menu dan fitur"
              aria-controls="command-palette-results"
              aria-activedescendant={filteredCommandItems[commandActiveIndex] ? 'command-result-' + commandActiveIndex : undefined}
            />
            <kbd className="command-palette-esc">ESC</kbd>
          </div>
          <div className="command-palette-meta">
            <h2 id="command-palette-title">{commandQuery ? 'Hasil pencarian' : 'Menu dan Aksi Cepat'}</h2>
            <span role="status" aria-live="polite" aria-atomic="true">{filteredCommandItems.length} menu ditemukan</span>
          </div>
          <div id="command-palette-results" role="listbox" aria-label="Hasil menu dan fitur" className="command-palette-results">
            {filteredCommandItems.length ? filteredCommandItems.map((item, index) => {
              const Icon = item.icon;
              return (
                <button
                  id={'command-result-' + index}
                  type="button"
                  key={item.key}
                  role="option"
                  tabIndex={-1}
                  aria-selected={commandActiveIndex === index}
                  onMouseEnter={() => setCommandActiveIndex(index)}
                  onClick={() => {
                    navigate(item.to);
                    setCommandPaletteOpen(false);
                  }}
                  className={'command-palette-result ' + (commandActiveIndex === index ? 'is-active' : '')}
                >
                  <span className="command-result-icon"><Icon size={17}/></span>
                  <span className="min-w-0 flex-1 text-left">
                    <span className="block whitespace-normal break-words text-sm leading-4 font-semibold">{item.label}</span>
                    <span className="mt-0.5 block whitespace-normal break-words text-xs leading-4 text-muted">{item.description}</span>
                  </span>
                  {commandActiveIndex === index && <CornerDownLeft size={15} className="text-brand-600"/>}
                </button>
              );
            }) : (
              <div className="px-5 py-12 text-center">
                <Search size={24} className="mx-auto text-slate-300"/>
                <p className="mt-3 text-sm font-semibold text-ink">Menu tidak ditemukan</p>
                <p className="mt-1 text-xs text-muted">Coba kata kunci lain, misalnya “nilai”, “absensi”, atau “rapor”.</p>
              </div>
            )}
          </div>
          <footer className="command-palette-footer">
            <span><kbd>↑</kbd><kbd>↓</kbd> untuk memilih</span>
            <span><kbd>ENTER</kbd> untuk membuka</span>
            <span><kbd>ESC</kbd> untuk menutup</span>
          </footer>
        </section>
      </div>
    )}
    </>
    </ToastProvider>
    </DeleteManagerProvider>
  );
}
