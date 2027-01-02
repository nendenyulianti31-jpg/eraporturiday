import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { callGas, compressImage, fmtLate, getGps, setPresensiToken, getPresensiToken, clearPresensiToken } from './presensi-api';
import QRCode from 'qrcode';
import { Html5Qrcode } from 'html5-qrcode';

const EASE = 'cubic-bezier(.22,.8,.2,1)';

const STYLES = `
@media (prefers-reduced-motion: reduce) {
  .pm-anim, .pm-anim * { animation: none !important; transition-duration: 0.01ms !important; }
}
@keyframes pmScanBig { 0%,100% { transform: translateY(0); opacity: .9; } 50% { transform: translateY(206px); opacity: 1; } }
@keyframes pmRadar { 0% { transform: scale(.55); opacity: .65; } 100% { transform: scale(1.65); opacity: 0; } }
@keyframes pmBracket { 0% { transform: scale(1.06); opacity: .4; } 100% { transform: scale(1); opacity: 1; } }
@keyframes pmCheck { to { stroke-dashoffset: 0; } }
@keyframes pmQrPop { from { opacity: .2; transform: scale(.72); } to { opacity: 1; transform: scale(1); } }
@keyframes pmRingDraw { from { stroke-dashoffset: var(--ring-c); } }
@keyframes pmPanelIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
.pm-scan { animation: pmScanBig 2.5s ease-in-out infinite; }
.pm-radar { transform-box: fill-box; transform-origin: center; animation: pmRadar 2.2s ${EASE} infinite; }
.pm-bracket { transform-box: fill-box; transform-origin: center; animation: pmBracket 360ms ${EASE} both; }
.pm-circle { stroke-dasharray: 64; stroke-dashoffset: 64; animation: pmCheck 420ms ${EASE} forwards; }
.pm-check { stroke-dasharray: 28; stroke-dashoffset: 28; animation: pmCheck 360ms ${EASE} 80ms forwards; }
.pm-qr-cell { transform-box: fill-box; transform-origin: center; animation: pmQrPop 260ms ${EASE} both; }
.pm-ring-arc { animation: pmRingDraw 620ms ${EASE} both; }
.pm-panel { animation: pmPanelIn 260ms ${EASE} both; }
.pm-pill { transition: transform 240ms ${EASE}; }
.pm-btn { transition: transform 110ms cubic-bezier(.4,0,.2,1), background-color 180ms, opacity 160ms; }
.pm-btn:active:not(:disabled) { transform: scale(.975); }
.pm-anim button:focus-visible, .pm-anim input:focus-visible, .pm-anim select:focus-visible, .pm-anim textarea:focus-visible { outline: 2px solid #163A63; outline-offset: 2px; }
`;

const ICONS = {
  check: 'M5 12l4 4L19 7',
  clock: 'M12 6v6l4 2M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z',
  qr: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM20 14v3M14 20h7',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  history: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2',
  panelOpen: 'M4 4h16v16H4zM9 4v16M13 12h4m-2-2 2 2-2 2',
  moon: 'M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5 8.5 8.5 0 1 0 20.5 14.2z',
  sun: 'M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4m0-12.8L17 7M7 17l-1.4 1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0z',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.2.6.8 1 1.51 1H21a2 2 0 1 1 0 4h-.09c-.7 0-1.3.4-1.51 1z',
  camera: 'M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  mapPin: 'M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
};

const Icon = ({ d, className = 'w-4 h-4 shrink-0' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d={d} />
  </svg>
);

const CrestSvg = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none" className="shrink-0" aria-hidden="true">
    <rect x="1.5" y="1.5" width="25" height="25" rx="7" fill="#163A63" />
    <path d="M14 7l5.5 4.2L17.4 18h-6.8L8.5 11.2 14 7z" stroke="#FFFFFF" strokeWidth="1.5" strokeLinejoin="round" />
    <circle cx="14" cy="13.5" r="1.8" fill="#FFFFFF" />
  </svg>
);

const AnalogClock = ({ wibStr, size = 26 }) => {
  const [hh, mm, ss] = String(wibStr || '00:00:00').split(':').map(Number);
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" className="shrink-0" aria-hidden="true">
      <circle cx="16" cy="16" r="14" fill="#FFFFFF" stroke="rgba(20,21,24,0.14)" strokeWidth="1.4" />
      <circle cx="16" cy="16" r="1.4" fill="#163A63" />
      <line x1="16" y1="16" x2="16" y2="9" stroke="#141518" strokeWidth="1.8" strokeLinecap="round" transform={`rotate(${((hh || 0) % 12) * 30 + (mm || 0) * 0.5} 16 16)`} />
      <line x1="16" y1="16" x2="16" y2="6.5" stroke="#141518" strokeWidth="1.3" strokeLinecap="round" transform={`rotate(${(mm || 0) * 6 + (ss || 0) * 0.1} 16 16)`} />
      <line x1="16" y1="17" x2="16" y2="5.5" stroke="#163A63" strokeWidth="1" strokeLinecap="round" transform={`rotate(${(ss || 0) * 6} 16 16)`} />
    </svg>
  );
};

const RadarDot = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" className="shrink-0" aria-hidden="true">
    <circle className="pm-radar" cx="12" cy="12" r="7" fill="none" stroke="#16653E" strokeWidth="1.6" />
    <circle cx="12" cy="12" r="3.5" fill="#16653E" />
  </svg>
);

const hhmmToMin = (s) => {
  const [h, m] = String(s || '00:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};

const daysInclusive = (startIso, endIso) => {
  const s = Date.parse(String(startIso).slice(0, 10) + 'T00:00:00Z');
  const e = Date.parse(String(endIso).slice(0, 10) + 'T00:00:00Z');
  return isNaN(s) || isNaN(e) || e < s ? 0 : Math.round((e - s) / 86400000) + 1;
};

const todayWibIso = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(d);

function initials(name) {
  const clean = String(name || '').replace(/\b(Jr|Sr|II|III|IV)\b\.?/gi, '').trim();
  const seg = (str) => {
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
      const s = Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(str), (x) => x.segment);
      return s.find((g) => /[\p{L}\p{N}]/u.test(g)) || s[0] || '';
    }
    return Array.from(str)[0] || '';
  };
  const parts = clean.split(/\s+/).filter((p) => /[\p{L}\p{N}]/u.test(p));
  if (!parts.length) return '?';
  return (seg(parts[0]) + (parts.length > 1 ? seg(parts[parts.length - 1]) : '')).toUpperCase();
}

function CountdownRing({ remaining, total }) {
  const r = 14, c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, remaining / Math.max(1, total)));
  return (
    <svg width="36" height="36" viewBox="0 0 36 36" className="shrink-0">
      <circle cx="18" cy="18" r={r} fill="none" stroke="rgba(20,21,24,0.1)" strokeWidth="2.5" />
      <circle
        cx="18" cy="18" r={r} fill="none" stroke="#163A63" strokeWidth="2.5"
        strokeDasharray={c} strokeDashoffset={c * (1 - pct)} strokeLinecap="round"
        transform="rotate(-90 18 18)"
        style={{ transition: 'stroke-dashoffset 250ms linear' }}
      />
      <text x="18" y="21.5" textAnchor="middle" fontSize="10" fontFamily="JetBrains Mono, monospace" fill="#141518">
        {Math.max(0, Math.ceil(remaining))}
      </text>
    </svg>
  );
}

function QrMatrix({ seed, size = 232 }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    if (!seed || seed === 'LOADING') { setSrc(''); return; }
    let active = true;
    QRCode.toDataURL(seed, { width: size * 2, margin: 2, color: { dark: '#141518', light: '#FFFFFF' } })
      .then((url) => { if (active) setSrc(url); })
      .catch(() => {});
    return () => { active = false; };
  }, [seed, size]);

  return (
    <div className="qr-stage relative rounded-2xl border border-black/10 bg-white overflow-hidden shrink-0 shadow-sm p-2" style={{ width: size, height: size }}>
      {src ? <img key={seed} src={src} alt="QR Presensi" className="w-full h-full object-contain pm-qr-cell" /> : <div className="w-full h-full bg-[#F8F8F6] rounded-lg" />}
      <svg viewBox="0 0 120 120" className="pointer-events-none absolute inset-0 w-full h-full" aria-hidden="true">
        <g key={seed} className="pm-bracket" stroke="#163A63" strokeWidth="2.2" fill="none" strokeLinecap="round">
          <path d="M4 16V4h12M104 4h12v12M116 104v12h-12M16 116H4v-12" />
        </g>
      </svg>
      <div className="pm-scan pointer-events-none absolute inset-x-2 top-2" style={{ height: 26, background: 'linear-gradient(to bottom,rgba(22,58,99,0),rgba(22,58,99,0.22))', borderBottom: '2px solid #163A63', borderRadius: 2 }} />
    </div>
  );
}

function decodeQrSessionType(token) {
  try {
    const raw = String(token || '').split('.')[0].replace(/-/g, '+').replace(/_/g, '/');
    const padded = raw + '='.repeat((4 - raw.length % 4) % 4);
    return atob(padded).split('|')[1] || '';
  } catch {
    return '';
  }
}

function fileMimeFor(file) {
  if (file.type) return file.type;
  const ext = String(file.name || '').split('.').pop().toLowerCase();
  return ({ jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })[ext] || 'application/octet-stream';
}

function fileToDataUrl(file, mimeType = fileMimeFor(file)) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || '').replace(/^data:[^;]+;/, `data:${mimeType};`));
    reader.onerror = () => reject(new Error(`Gagal membaca file ${file.name}.`));
    reader.readAsDataURL(file);
  });
}

function parseJournalAttachments(journal) {
  try { return JSON.parse(String(journal?.dokumentasi_file_ids || '[]')); } catch { return []; }
}

function AnimatedNumber({ value = 0 }) {
  const target = Number(value) || 0;
  const [shown, setShown] = useState(target);
  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { setShown(target); return; }
    let raf = 0;
    let start = 0;
    const from = 0;
    const duration = 680;
    const tick = (ts) => {
      if (!start) start = ts;
      const p = Math.min(1, (ts - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(Math.round(from + (target - from) * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return <span className="tabular-nums font-mono">{shown.toLocaleString('id-ID')}</span>;
}

function HistoryDonut({ items }) {
  const total = items.length;
  const hadir = items.filter((r) => r.status === 'Hadir').length;
  const telat = items.filter((r) => r.status === 'Terlambat').length;
  const lain = total - hadir - telat;
  const r = 34, c = 2 * Math.PI * r;
  const pct = total ? Math.round((hadir / total) * 100) : 0;
  const pH = total ? (hadir / total) * c : 0;
  const pT = total ? (telat / total) * c : 0;
  const pL = total ? (lain / total) * c : 0;
  return (
    <div className="flex items-center gap-5 px-5 py-4 border-b border-black/10">
      <svg width="84" height="84" viewBox="0 0 84 84" className="shrink-0">
        <circle cx="42" cy="42" r={r} fill="none" stroke="rgba(20,21,24,0.08)" strokeWidth="7" />
        {pH > 0 && <circle className="pm-ring-arc" style={{ '--ring-c': c }} cx="42" cy="42" r={r} fill="none" stroke="#16653E" strokeWidth="7" strokeDasharray={`${pH} ${c}`} strokeDashoffset={0} strokeLinecap="round" transform="rotate(-90 42 42)" />}
        {pT > 0 && <circle className="pm-ring-arc" style={{ '--ring-c': c }} cx="42" cy="42" r={r} fill="none" stroke="#9A5100" strokeWidth="7" strokeDasharray={`${pT} ${c}`} strokeDashoffset={-pH} strokeLinecap="round" transform="rotate(-90 42 42)" />}
        {pL > 0 && <circle className="pm-ring-arc" style={{ '--ring-c': c }} cx="42" cy="42" r={r} fill="none" stroke="#163A63" strokeWidth="7" strokeDasharray={`${pL} ${c}`} strokeDashoffset={-(pH + pT)} strokeLinecap="round" transform="rotate(-90 42 42)" />}
        <text x="42" y="45.5" textAnchor="middle" fontSize="14" fontWeight="600" fontFamily="JetBrains Mono, monospace" fill="#141518">{pct}%</text>
      </svg>
      <div className="min-w-0 space-y-1.5 text-sm">
        <p className="font-semibold">{total} catatan bulan ini</p>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#52555E] tabular-nums">
          <span className="inline-flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-[#16653E]" />Hadir {hadir}</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-[#9A5100]" />Terlambat {telat}</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-[#163A63]" />Izin/Sakit {lain}</span>
        </div>
      </div>
    </div>
  );
}

function hasAppRole(user, role) {
  const roles = Array.isArray(user?.roles) ? user.roles : [user?.role];
  return roles.includes(role) || (role === 'piket' && user?.is_piket === true);
}

function hasAnyAppRole(user, allowed) {
  return allowed.some((role) => hasAppRole(user, role));
}

export default function App() {
  const [user, setUser] = useState(null);
  const [settings, setSettings] = useState({ jam_masuk: '07:00', jam_pulang: '15:15', kunci_pulang: true, qr_interval: 15, wajib_selfie: true, wa_aktif: false, kegiatan_aktif: 'Reguler', pkl_aktif: false });
  const [offsetMs, setOffsetMs] = useState(0);
  const [now, setNow] = useState(() => new Date());
  const [tab, setTab] = useState('presensi');
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(false);
  const [lastPulse, setLastPulse] = useState('');

  // QR Scanner kamera-first + fallback manual
  const [qrInput, setQrInput] = useState('');
  const [scanOpen, setScanOpen] = useState(false);
  const [scanStatus, setScanStatus] = useState('');
  const [manualOpen, setManualOpen] = useState(false);
  const scannerRef = useRef(null);

  // PKL state
  const [dudiList, setDudiList] = useState([]);
  const [dudiId, setDudiId] = useState('');
  const [selfieData, setSelfieData] = useState('');
  const videoRef = useRef(null);
  const [camOn, setCamOn] = useState(false);

  // Modal pengajuan
  const [reqOpen, setReqOpen] = useState(false);
  const [reqJenis, setReqJenis] = useState('Sakit');
  const [reqMulai, setReqMulai] = useState(() => todayWibIso(new Date()));
  const [reqSelesai, setReqSelesai] = useState(() => todayWibIso(new Date()));
  const [reqAlasan, setReqAlasan] = useState('');
  const [reqFile, setReqFile] = useState('');

  // Data per peran
  const [history, setHistory] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [dailySummary, setDailySummary] = useState(null);
  const [searchQ, setSearchQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua');
  const [page, setPage] = useState(1);
  const [tvMode, setTvMode] = useState(false);
  const [jurnalList, setJurnalList] = useState([]);
  const [jKelas, setJKelas] = useState('');
  const [jMapel, setJMapel] = useState('');
  const [jKegiatan, setJKegiatan] = useState('');
  const [jMateri, setJMateri] = useState('');
  const [jCatatan, setJCatatan] = useState('');
  const [jRefleksi, setJRefleksi] = useState('');
  const [jAbsen, setJAbsen] = useState('');
  const [jFiles, setJFiles] = useState([]);
  const [activeJournal, setActiveJournal] = useState(null);
  const [piketSubTab, setPiketSubTab] = useState('queue');
  const [assistanceUsers, setAssistanceUsers] = useState([]);
  const [manualUserId, setManualUserId] = useState('');
  const [manualType, setManualType] = useState('masuk');
  const [manualReason, setManualReason] = useState('Kendala HP');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    try { return localStorage.getItem('presensi_theme') === 'dark'; } catch { return false; }
  });
  const [isOnline, setIsOnline] = useState(() => typeof navigator === 'undefined' ? true : navigator.onLine);
  const [auditLogs, setAuditLogs] = useState([]);
  const [waLogs, setWaLogs] = useState([]);
  const [requests, setRequests] = useState([]);
  const [qrMeta, setQrMeta] = useState(null);
  const [qrRemS, setQrRemS] = useState(0);
  const [qrType, setQrType] = useState('masuk');
  const [kioskQr, setKioskQr] = useState(false);

  const notify = (msg, kind = 'ok') => {
    setToast({ msg, kind });
    setTimeout(() => setToast(null), 3200);
  };

  useEffect(() => {
    let active = true;
    callGas('time', {}, 0)
      .then((res) => {
        if (!active) return;
        setOffsetMs(Date.parse(res.serverTimeUtc) - Date.now());
        if (res.settings) setSettings(res.settings);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const updateClock = () => {
      setNow(new Date(Date.now() + offsetMs));
      setQrRemS((s) => Math.max(0, s - 1));
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, [offsetMs]);

  // SSO ticket ditangani sekali dari fragment URL, lalu langsung dibersihkan.
  useEffect(() => {
    let active = true;
    let ticket = '';
    try {
      const fragment = new URLSearchParams(String(window.location.hash || '').replace(/^#/, ''));
      ticket = String(fragment.get('sso') || '');
      if (ticket) window.history.replaceState(null, '', window.location.pathname + window.location.search);
    } catch { ticket = ''; }

    if (ticket) {
      callGas('auth.sso.exchange', { ticket }, 0).then((res) => {
        if (!active) return;
        setPresensiToken(res.token);
        setUser(res.user);
        setSettings(res.settings || {});
        setOffsetMs(Date.parse(res.serverTimeUtc) - Date.now());
        setTab(hasAnyAppRole(res.user, ['admin', 'kepsek', 'tu', 'kurikulum', 'walikelas', 'bk', 'piket']) ? 'ringkasan' : 'presensi');
      }).catch((err) => {
        if (!active) return;
        clearPresensiToken();
        notify(err?.message || 'Tiket SSO tidak valid. Buka Presensi kembali dari SIAKAD.', 'err');
      });
      return () => { active = false; };
    }

    let savedToken = '';
    savedToken = getPresensiToken();
    if (!savedToken) return () => { active = false; };
    callGas('me', {}, 0).then((res) => {
      if (!active) return;
      setUser(res.user);
      setSettings(res.settings || {});
      setOffsetMs(Date.parse(res.serverTimeUtc) - Date.now());
      setTab(hasAnyAppRole(res.user, ['admin', 'kepsek', 'tu', 'kurikulum', 'walikelas', 'bk', 'piket']) ? 'ringkasan' : 'presensi');
    }).catch((err) => {
      if (/Sesi berakhir|Akun tidak aktif|tidak ditemukan|Sesi lama|SIAKAD/i.test(String(err.message || ''))) {
        clearPresensiToken();
      }
      if (active) notify(err?.message || 'Sesi tidak dapat dipulihkan. Masuk melalui SIAKAD.', 'err');
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try { localStorage.setItem('presensi_theme', darkMode ? 'dark' : 'light'); } catch {}
  }, [darkMode]);

  useEffect(() => () => { stopScanner(); stopCam(); }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (tvMode) setTvMode(false);
      else if (kioskQr) setKioskQr(false);
      else if (reqOpen) setReqOpen(false);
      else if (scanOpen) stopScanner();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tvMode, kioskQr, reqOpen, scanOpen]);



  const wibStr = useMemo(() => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(now), [now]);
  const wibMin = hhmmToMin(wibStr.slice(0, 5));
  const pulangLocked = settings.kunci_pulang && wibMin < hhmmToMin(settings.jam_pulang);
  const lateHint = wibMin < hhmmToMin(settings.jam_pulang) ? fmtLate(wibMin - hhmmToMin(settings.jam_masuk)) : '';
  const reqDays = daysInclusive(reqMulai, reqSelesai);
  const reqNeedProof = (reqJenis === 'Sakit' && reqDays >= 3) || reqJenis === 'Dinas Luar';

  const navItems = useMemo(() => {
    if (!user) return [];
    const has = (role) => hasAppRole(user, role);
    const base = [];
    if (['admin', 'kepsek', 'tu', 'kurikulum', 'walikelas', 'bk', 'piket'].some(has)) base.push({ id: 'ringkasan', label: 'Ringkasan', icon: ICONS.list });
    base.push({ id: 'presensi', label: 'Presensi', icon: ICONS.check });
    base.push({ id: 'riwayat', label: 'Riwayat saya', icon: ICONS.clock });
    if (['admin', 'piket', 'bk', 'walikelas', 'tu', 'kepsek', 'kurikulum'].some(has)) base.push({ id: 'piket', label: 'Meja piket', icon: ICONS.qr });
    if (['admin', 'kepsek', 'tu', 'kurikulum', 'walikelas', 'bk', 'piket'].some(has)) base.push({ id: 'daftar', label: 'Daftar hadir', icon: ICONS.list });
    if (['mapel', 'kurikulum', 'bk', 'walikelas'].some(has)) base.push({ id: 'jurnal', label: 'Jurnal pembelajaran', icon: ICONS.file });
    if (['admin', 'mapel', 'kurikulum', 'bk', 'walikelas'].some(has)) base.push({ id: 'riwayat-jurnal', label: 'Riwayat jurnal', icon: ICONS.history });
    if (['admin', 'kepsek', 'bk', 'walikelas'].some(has)) base.push({ id: 'bk', label: 'BK & Poin', icon: ICONS.shield });
    if (has('admin')) base.push({ id: 'pengaturan', label: 'Pengaturan', icon: ICONS.settings });
    return base;
  }, [user]);

  useEffect(() => {
    if (!user) return;
    if (tab === 'presensi' && settings.pkl_aktif && settings.kegiatan_aktif === 'PKL' && hasAppRole(user, 'user') && /^(XII|12)\b/i.test(String(user.kelas_unit || '').trim())) {
      callGas('get_dudi').then((r) => { setDudiList(r.items); if (r.items[0] && !dudiId) setDudiId(r.items[0].dudi_id); }).catch(() => {});
    }
    if (tab === 'presensi' || tab === 'riwayat') callGas('my_history').then((r) => setHistory(r.items)).catch(() => {});
    if (tab === 'ringkasan' || tab === 'daftar') {
      callGas('get_daily_summary').then((r) => setDailySummary(r)).catch((e) => notify(e.message, 'err'));
    }
    if (tab === 'daftar') callGas('list_attendance').then((r) => setAttendance(r.items)).catch((e) => notify(e.message, 'err'));
    if (tab === 'jurnal' || tab === 'riwayat-jurnal') callGas('list_jurnal').then((r) => setJurnalList(r.items)).catch((e) => notify(e.message, 'err'));
    if (tab === 'bk') callGas('get_daily_summary').then((r) => setDailySummary(r)).catch(() => {});
    if (tab === 'pengaturan') {
      callGas('list_audit_log').then((r) => setAuditLogs(r.items)).catch(() => {});
      if (hasAnyAppRole(user, ['admin', 'tu'])) callGas('list_wa_log').then((r) => setWaLogs(r.items)).catch(() => {});
    }
    if (tab === 'piket') {
      callGas('list_requests').then((r) => setRequests(r.items)).catch((e) => notify(e.message, 'err'));
      if (hasAnyAppRole(user, ['admin', 'piket', 'bk'])) {
        callGas('list_audit_log').then((r) => setAuditLogs(r.items)).catch(() => {});
        callGas('list_users_for_assistance').then((r) => {
          setAssistanceUsers(r.items);
          if (r.items[0] && !manualUserId) setManualUserId(r.items[0].user_id);
        }).catch(() => {});
      }
      if (hasAnyAppRole(user, ['admin', 'piket'])) {
        const pullQr = () => callGas('qr_token', { type: qrType }).then((m) => { setQrMeta(m); setQrRemS(Math.ceil((m.expiresInMs || 15000) / 1000)); }).catch(() => {});
        pullQr();
        const iv = setInterval(pullQr, 15000);
        return () => clearInterval(iv);
      }
    }
  }, [tab, user, qrType]);

  async function stopScanner() {
    const qr = scannerRef.current;
    scannerRef.current = null;
    if (qr) {
      try {
        if (qr.isScanning) await qr.stop();
        qr.clear();
      } catch {}
    }
    setScanOpen(false);
    setScanStatus('');
  }

  async function startScanner() {
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setScanOpen(true);
      setScanStatus('Kamera memerlukan HTTPS (atau localhost). Gunakan tautan HTTPS saat membuka dari HP.');
      setManualOpen(true);
      return;
    }
    if (!navigator?.mediaDevices?.getUserMedia) {
      setScanOpen(true);
      setScanStatus('Browser ini tidak mendukung akses kamera. Gunakan Chrome/Safari terbaru atau input manual.');
      setManualOpen(true);
      return;
    }
    if (scannerRef.current) {
      await stopScanner();
    }
    setScanOpen(true);
    setScanStatus('Membuka kamera...');

    // Wait until #qr-reader finishes mounting on slower phones
    let el = null;
    for (let i = 0; i < 12; i += 1) {
      el = document.getElementById('qr-reader');
      if (el) break;
      await new Promise((r) => setTimeout(r, 40));
    }
    if (!el) {
      setScanStatus('Area pemindai tidak berhasil dimuat. Tutup pemindai lalu coba lagi atau gunakan input manual.');
      setManualOpen(true);
      return;
    }

    const qrConfig = {
      fps: 10,
      aspectRatio: 1,
      qrbox: (vw, vh) => {
        const size = Math.floor(Math.min(vw, vh) * 0.72);
        const clamped = Math.max(150, Math.min(260, size));
        return { width: clamped, height: clamped };
      },
    };
    const onDecoded = (decodedText) => {
      setQrInput(decodedText);
      stopScanner();
      setLastPulse('QR terbaca — lanjutkan konfirmasi presensi');
    };

    try {
      const qr = new Html5Qrcode('qr-reader');
      scannerRef.current = qr;
      try {
        await qr.start({ facingMode: 'environment' }, qrConfig, onDecoded);
      } catch (firstErr) {
        const name = firstErr?.name || '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          throw firstErr;
        }
        // Fallback for laptops/tablets without rear camera
        const cams = await Html5Qrcode.getCameras();
        if (!cams || !cams.length) throw firstErr;
        await qr.start(cams[0].id, qrConfig, onDecoded);
      }
      setScanStatus('Arahkan kamera ke QR meja piket...');
    } catch (err) {
      scannerRef.current = null;
      const name = err?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setScanStatus('Izin kamera ditolak. Aktifkan izin kamera di pengaturan browser lalu coba lagi.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setScanStatus('Kamera tidak ditemukan pada perangkat ini.');
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        setScanStatus('Kamera sedang dipakai aplikasi lain. Tutup aplikasi kamera lain lalu coba lagi.');
      } else {
        setScanStatus('Kamera tidak dapat dibuka. Pastikan memakai HTTPS atau gunakan input manual.');
      }
      setManualOpen(true);
    }
  }


  function onLogout() {
    stopScanner();
    stopCam();
    clearPresensiToken();
    setUser(null);
  }

  async function startCam() {
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      notify('Kamera selfie memerlukan HTTPS (atau localhost).', 'err');
      return;
    }
    if (!navigator?.mediaDevices?.getUserMedia) {
      notify('Browser ini tidak mendukung akses kamera selfie.', 'err');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setCamOn(true);
    } catch (err) {
      const name = err?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        notify('Izin kamera selfie ditolak di pengaturan browser.', 'err');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        notify('Kamera depan tidak ditemukan pada perangkat ini.', 'err');
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        notify('Kamera sedang dipakai aplikasi lain. Tutup aplikasi tersebut lalu coba lagi.', 'err');
      } else {
        notify('Kamera selfie tidak dapat diakses. Pastikan browser memakai HTTPS.', 'err');
      }
    }
  }

  function stopCam() {
    const s = videoRef.current?.srcObject;
    s?.getTracks().forEach((t) => t.stop());
    setCamOn(false);
  }

  async function snapSelfie() {
    const v = videoRef.current;
    if (!v) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext('2d').drawImage(v, 0, 0);
    setSelfieData(await compressImage(c));
    stopCam();
  }

  async function doCheckin(tipe, metode) {
    setBusy(true);
    try {
      const payload = { tipe, metode, client_time_utc: new Date().toISOString() };
      if (metode === 'qr') payload.qr_token = qrInput.trim();
      else {
        const gps = await getGps();
        Object.assign(payload, gps, { dudi_id: dudiId, foto_base64: selfieData });
      }
      const res = await callGas('checkin', payload);
      setLastPulse(`Tercatat ${res.status} pukul ${res.waktu_wib} WIB${res.mnt_telat ? ' ' + fmtLate(res.mnt_telat) : ''}`);
      setQrInput(''); setSelfieData('');
      const refreshed = await callGas('my_history');
      setHistory(refreshed.items || []);
    } catch (err) {
      notify(err.message, 'err');
    } finally {
      setBusy(false);
    }
  }

  function exportAttendanceCsv() {
    if (!attendance.length) return;
    const cell = (v) => {
      const s = String(v ?? '');
      const safe = /^[=+\-@\t\r\n]/.test(s) ? "'" + s : s;
      return '"' + safe.replace(/"/g, '""') + '"';
    };
    const head = ['Tanggal', 'Waktu WIB', 'User ID', 'Nama', 'Kelas/Unit', 'Tipe', 'Status', 'Mnt Telat', 'Metode', 'Email'];
    const lines = [head.map(cell).join(',')].concat(
      attendance.map((r) => [
        String(r.tanggal).slice(0, 10), r.waktu_wib, r.user_id, r.nama, r.kelas_unit,
        r.tipe, r.status, r.mnt_telat || 0, r.metode, r.email
      ].map(cell).join(','))
    );
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `presensi-${todayWibIso(now)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function submitRequest(e) {
    e.preventDefault();
    if (reqNeedProof && !reqFile) return notify(reqJenis === 'Dinas Luar' ? 'Unggah surat tugas.' : 'Unggah surat dokter (≥ 3 hari).', 'err');
    setBusy(true);
    try {
      await callGas('submit_request', { jenis: reqJenis, tgl_mulai: reqMulai, tgl_selesai: reqSelesai, alasan: reqAlasan, bukti_base64: reqFile });
      notify('Pengajuan dikirim.');
      setReqOpen(false); setReqAlasan(''); setReqFile('');
    } catch (err) {
      notify(err.message, 'err');
    } finally {
      setBusy(false);
    }
  }

  async function submitJournal(e) {
    e.preventDefault();
    if (!jKelas.trim() || !jMapel.trim() || !jKegiatan.trim() || !jMateri.trim()) {
      return notify('Lengkapi kelas, mata pelajaran, kegiatan, dan materi.', 'err');
    }
    if (jFiles.length > 10) return notify('Maksimal 10 file dokumentasi.', 'err');
    const allowedMime = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'];
    if (jFiles.some((f) => f.size > 10 * 1024 * 1024 || !allowedMime.includes(fileMimeFor(f)))) return notify('Setiap file maksimal 10 MB. Format: gambar, PDF, DOC/DOCX, XLS/XLSX.', 'err');
    setBusy(true);
    try {
      const docs = [];
      for (let i = 0; i < jFiles.length; i += 1) {
        const file = jFiles[i];
        const mimeType = fileMimeFor(file);
        setToast({ msg: `Mengunggah dokumentasi ${i + 1}/${jFiles.length}…`, kind: 'ok' });
        const uploaded = await callGas('upload_jurnal_attachment', {
          name: file.name, mimeType, data: await fileToDataUrl(file, mimeType),
        }, 0);
        docs.push(uploaded.attachment);
      }
      await callGas('submit_jurnal', {
        kelas: jKelas, mapel: jMapel, kegiatan: jKegiatan, materi: jMateri,
        catatan_kelas: jCatatan, refleksi_guru: jRefleksi,
        siswa_tidak_hadir: jAbsen, dokumentasi_file_ids: docs,
      }, 0);
      notify('Jurnal pembelajaran tersimpan.');
      setJKegiatan(''); setJMateri(''); setJCatatan(''); setJRefleksi(''); setJAbsen(''); setJFiles([]);
      const refreshed = await callGas('list_jurnal');
      setJurnalList(refreshed.items);
    } catch (err) {
      notify(err.message, 'err');
    } finally {
      setBusy(false);
    }
  }

  async function downloadJournalAttachment(journal, attachment) {
    try {
      const result = await callGas('get_jurnal_attachment', { jurnal_id: journal.id, file_id: attachment.id }, 0);
      const bytes = Uint8Array.from(atob(result.data), (c) => c.charCodeAt(0));
      const blob = new Blob([bytes], { type: result.mimeType || attachment.mimeType || 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = result.name || attachment.name || 'dokumentasi';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      notify(err.message, 'err');
    }
  }

  async function submitManualAttendance(e) {
    e.preventDefault();
    if (!manualUserId) return notify('Pilih pengguna terlebih dahulu.', 'err');
    setBusy(true);
    try {
      const result = await callGas('manual_checkin', { user_id: manualUserId, tipe: manualType, alasan: manualReason });
      notify(`Presensi bantuan tercatat pukul ${result.waktu_wib} WIB.`);
      callGas('list_audit_log').then((r) => setAuditLogs(r.items)).catch(() => {});
      callGas('list_attendance').then((r) => setAttendance(r.items)).catch(() => {});
    } catch (err) {
      notify(err.message, 'err');
    } finally {
      setBusy(false);
    }
  }

  if (!user) {
    return (
      <div className="pm-anim min-h-screen bg-[#F8F8F6] text-[#141518] flex items-center justify-center p-4 font-sans">
        <style>{STYLES}</style>
        <section className="pm-panel w-full max-w-sm bg-white border border-black/10 rounded-xl p-6 space-y-4 text-center">
          <div className="flex items-center justify-center gap-3 text-left">
            <CrestSvg size={40} />
            <div>
              <p className="text-xs text-[#52555E]">SMK Tutwuri Handayani</p>
              <h1 className="text-lg font-semibold leading-tight">Presensi Online</h1>
            </div>
          </div>
          <p className="text-xs text-[#52555E] font-mono tabular-nums">{wibStr} WIB</p>
          <p className="text-sm leading-6 text-[#52555E]">Masuk menggunakan akun sekolah melalui SIAKAD. Buka menu Presensi Online dari SIAKAD agar sesi Anda diverifikasi otomatis.</p>
          {toast && <p role="alert" className={`text-xs ${toast.kind === 'err' ? 'text-[#A41E1E]' : 'text-[#16653E]'}`}>{toast.msg}</p>}
          <a href="https://siakadturiday.vercel.app/login" className="pm-btn w-full min-h-11 py-2.5 rounded-lg bg-[#163A63] hover:bg-[#102C4D] text-white text-sm font-medium inline-flex items-center justify-center">Masuk melalui SIAKAD</a>
        </section>
      </div>
    );
  }

  const jenisOptions = hasAppRole(user, 'user') ? ['Kendala HP', 'Lupa pulang', 'Izin', 'Sakit'] : ['Kendala HP', 'Lupa pulang', 'Izin', 'Sakit', 'Dinas Luar', 'Cuti'];
  const interval = 15;
  const todayIso = todayWibIso(now);
  const todayLeave = history.find((r) => String(r.tanggal).slice(0, 10) === todayIso && ['Izin', 'Sakit', 'Dinas Luar', 'Cuti'].includes(String(r.status)));
  const todayMasuk = history.find((r) => String(r.tanggal).slice(0, 10) === todayIso && r.tipe === 'masuk' && !['Izin', 'Sakit', 'Dinas Luar', 'Cuti'].includes(String(r.status)));
  const todayPulang = history.find((r) => String(r.tanggal).slice(0, 10) === todayIso && r.tipe === 'pulang');
  const isPklSession = settings.kegiatan_aktif === 'PKL';
  const isPklStudent = hasAppRole(user, 'user') && /^(XII|12)\b/i.test(String(user.kelas_unit || '').trim());
  const expectedQrType = todayMasuk ? 'pulang' : 'masuk';
  const scannedQrType = decodeQrSessionType(qrInput);
  const qrMismatch = !!qrInput && !!scannedQrType && scannedQrType !== expectedQrType;

  return (
    <div className="pm-anim min-h-screen bg-[#F8F8F6] text-[#141518] font-sans md:flex">
      <style>{STYLES}</style>

      {/* Desktop Sidebar */}
      <aside className={`hidden md:flex md:flex-col shrink-0 bg-[#F2F2EE] border-r border-black/10 p-3 sticky top-0 h-screen transition-[width] duration-300 ${sidebarCollapsed ? 'w-[68px]' : 'w-[248px]'}`}>
        <button type="button" onClick={() => setSidebarCollapsed((v) => !v)} aria-label={sidebarCollapsed ? 'Buka sidebar' : 'Perkecil sidebar'} title={sidebarCollapsed ? 'Buka sidebar' : 'Perkecil sidebar'} className={`group relative h-11 w-full flex items-center ${sidebarCollapsed ? 'justify-center' : 'gap-2.5 px-1'} rounded-lg hover:bg-black/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#163A63]`}>
          <span className="relative grid place-items-center w-10 h-10 shrink-0">
            <span className="group-hover:opacity-0 group-focus-visible:opacity-0 transition-opacity"><CrestSvg size={40} /></span>
            <span className="absolute inset-0 grid place-items-center rounded-full bg-black/5 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity"><Icon d={ICONS.panelOpen} className="w-6 h-6" /></span>
          </span>
          {!sidebarCollapsed && <span className="min-w-0 text-left"><span className="block text-[11px] text-[#52555E] leading-tight truncate">SMK Tutwuri Handayani</span><span className="block text-sm font-semibold leading-tight">Presensi Online</span></span>}
          {sidebarCollapsed && <span className="fixed left-[78px] z-[100] px-[11px] py-[5px] rounded-lg bg-[#163A63] text-white text-xs opacity-0 pointer-events-none group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity whitespace-nowrap">Buka sidebar</span>}
        </button>
        {!sidebarCollapsed && <div className="flex items-center gap-2 pt-3 px-1"><AnalogClock wibStr={wibStr} size={26} /><p className="text-[11px] font-mono tabular-nums text-[#52555E]">{wibStr} WIB</p><span className={`ml-auto text-[10px] ${isOnline ? 'text-[#16653E]' : 'text-[#9A5100]'}`}>{isOnline ? 'Online' : 'Offline'}</span></div>}
        <nav className="flex-1 py-3 space-y-1 overflow-y-auto">
          {navItems.map((n) => (
            <button key={n.id} onClick={() => { stopScanner(); setTab(n.id); }} aria-current={tab === n.id ? 'page' : undefined} title={sidebarCollapsed ? n.label : undefined}
              className={`pm-btn w-full min-h-10 rounded-lg flex items-center ${sidebarCollapsed ? 'justify-center px-0' : 'gap-2.5 px-3'} text-sm ${tab === n.id ? 'bg-white text-[#163A63] font-medium border border-black/10' : 'text-[#52555E] hover:bg-black/5'}`}>
              <Icon d={n.icon} className="w-5 h-5" />
              {!sidebarCollapsed && <span className="truncate">{n.label}</span>}
            </button>
          ))}
        </nav>
        <div className={`pt-3 border-t border-black/10 flex ${sidebarCollapsed ? 'flex-col items-center' : 'items-center justify-between'} gap-2`}>
          <div className={`flex items-center ${sidebarCollapsed ? 'justify-center' : 'gap-2'} min-w-0`}>
            <span className="w-10 h-10 rounded-full bg-[#163A63] text-white text-xs font-mono font-semibold flex items-center justify-center shrink-0">{initials(user.nama)}</span>
            {!sidebarCollapsed && <div className="min-w-0"><p className="text-xs font-medium truncate">{user.nama}</p><p className="text-[11px] text-[#7E828C] font-mono truncate">{(Array.isArray(user.roles) ? user.roles.join(' · ') : user.role)} · {user.kelas_unit}</p></div>}
          </div>
          <div className={`flex ${sidebarCollapsed ? 'flex-col' : 'items-center'} gap-1`}>
            <button onClick={() => setDarkMode((v) => !v)} title={darkMode ? 'Mode terang' : 'Mode gelap'} aria-label={darkMode ? 'Mode terang' : 'Mode gelap'} className="w-10 h-10 grid place-items-center rounded-lg text-[#52555E] hover:bg-black/5"><Icon d={darkMode ? ICONS.sun : ICONS.moon} className="w-5 h-5" /></button>
            <button onClick={onLogout} title="Keluar" aria-label="Keluar" className="w-10 h-10 grid place-items-center rounded-lg text-[#52555E] hover:bg-black/5"><Icon d={ICONS.logout} className="w-5 h-5" /></button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="md:hidden sticky top-0 z-20 h-14 bg-[#F8F8F6]/95 backdrop-blur border-b border-black/10 px-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0"><CrestSvg size={30} /><div className="min-w-0"><p className="text-sm font-semibold leading-tight truncate">Presensi</p><p className="text-[10px] font-mono tabular-nums text-[#52555E]">{wibStr} WIB · {isOnline ? 'Online' : 'Offline'}</p></div></div>
        <div className="flex items-center gap-1 shrink-0"><button onClick={() => setDarkMode((v) => !v)} className="w-10 h-10 grid place-items-center text-[#52555E]" aria-label={darkMode ? 'Mode terang' : 'Mode gelap'}><Icon d={darkMode ? ICONS.sun : ICONS.moon} className="w-5 h-5" /></button><button onClick={onLogout} className="w-10 h-10 grid place-items-center text-[#52555E]" aria-label="Keluar"><Icon d={ICONS.logout} /></button></div>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-4 md:p-8 pb-24 md:pb-8 max-w-[1200px] w-full mx-auto min-w-0">
        {toast && (
          <div role="status" className={`pm-panel mb-4 px-3.5 py-2.5 rounded-lg text-sm border ${toast.kind === 'err' ? 'bg-[#FEF2F2] border-[#A41E1E]/25 text-[#A41E1E]' : 'bg-[#F0FDF4] border-[#16653E]/25 text-[#16653E]'}`}>
            {toast.msg}
          </div>
        )}

        {tab === 'ringkasan' && (
          <section className="pm-panel space-y-4">
            <div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Ringkasan presensi</h2><p className="text-xs text-[#7E828C] font-mono">{todayIso} · WIB</p></div><span className={`text-xs rounded-full px-2.5 py-1 ${isOnline ? 'bg-[#F0FDF4] text-[#16653E]' : 'bg-[#FEF2F2] text-[#A41E1E]'}`}>{isOnline ? 'Terhubung' : 'Offline'}</span></div>
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
              {[['Hadir', dailySummary?.counts?.hadir], ['Terlambat', dailySummary?.counts?.terlambat], ['Alpa', dailySummary?.counts?.alpa], ['Indikasi bolos', dailySummary?.counts?.bolos]].map(([label, value]) => <div key={label} className="bg-white border border-black/10 rounded-xl p-4 min-w-0"><p className="text-xs text-[#7E828C]">{label}</p><p className="mt-1 text-2xl font-mono font-semibold tabular-nums"><AnimatedNumber value={value || 0} /></p></div>)}
            </div>
            <div className="bg-white border border-black/10 rounded-xl p-4"><h3 className="text-sm font-semibold mb-3">Perlu ditindaklanjuti</h3><div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm"><div><p className="text-xs text-[#7E828C]">Tidak absen pulang</p><p className="font-mono font-semibold">{dailySummary?.counts?.tidak_pulang ?? '—'}</p></div><div><p className="text-xs text-[#7E828C]">Perlu cek</p><p className="font-mono font-semibold">{dailySummary?.counts?.perlu_cek ?? '—'}</p></div><div><p className="text-xs text-[#7E828C]">Pola tidak pulang ≥3x/bulan</p><p className="font-mono font-semibold">{dailySummary?.counts?.pola_3x ?? '—'}</p></div></div></div>
          </section>
        )}

        {tab === 'presensi' && (
          <section className="pm-panel space-y-4">
            <div className="bg-white border border-black/10 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-3"><div className="flex items-center gap-2"><Icon d={isPklSession ? ICONS.mapPin : ICONS.qr} className="w-5 h-5 text-[#163A63]" /><h2 className="text-base font-semibold">{isPklSession ? 'Presensi PKL' : 'Presensi QR Sekolah'}</h2></div><span className="text-xs font-mono tabular-nums text-[#52555E]">{settings.jam_masuk}–{settings.jam_pulang} WIB</span></div>
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#F8F8F6] text-xs text-[#141518] tabular-nums"><span className={`w-1.5 h-1.5 rounded-full shrink-0 ${todayPulang ? 'bg-[#16653E]' : todayMasuk ? 'bg-[#9A5100]' : 'bg-[#7E828C]'}`} /><span className="min-w-0">{todayLeave ? `Status hari ini: ${todayLeave.status}` : todayPulang ? `Presensi hari ini selesai · Masuk ${String(todayMasuk?.waktu_wib || '—').slice(0,5)} · Pulang ${String(todayPulang.waktu_wib).slice(0,5)} WIB` : todayMasuk ? `Masuk ${String(todayMasuk.waktu_wib).slice(0,5)} WIB · ${pulangLocked ? `pulang terkunci sampai ${settings.jam_pulang}` : 'pulang sudah dibuka'}` : 'Hari ini: belum presensi masuk'}</span></div>
              {lastPulse && <div className="px-3.5 py-2.5 rounded-lg bg-[#F0FDF4] border border-[#16653E]/20 text-sm text-[#16653E]" role="status">{lastPulse}</div>}

              {isPklSession ? (
                isPklStudent ? <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-semibold">Lokasi DU/DI dan selfie</h3><span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#16653E] bg-[#F0FDF4] px-2 py-1 rounded-full border border-[#16653E]/20"><RadarDot />GPS aktif</span></div>
                  <label className="block text-sm"><span className="text-xs text-[#52555E]">Lokasi DU/DI</span><select value={dudiId} onChange={(e) => setDudiId(e.target.value)} className="mt-1 w-full min-h-11 px-3 py-2 border border-black/15 rounded-lg text-sm bg-white">{dudiList.map((d) => <option key={d.dudi_id} value={d.dudi_id}>{d.nama} (radius {d.radius_m} m)</option>)}</select></label>
                  <div className="flex flex-wrap items-center gap-2">{!camOn && !selfieData && <button type="button" onClick={startCam} className="pm-btn min-h-11 px-3 py-2 rounded-lg border border-black/15 text-sm inline-flex items-center gap-2"><Icon d={ICONS.camera} />Buka kamera selfie</button>}{camOn && <button type="button" onClick={snapSelfie} className="pm-btn min-h-11 px-3 py-2 rounded-lg bg-[#163A63] text-white text-sm">Ambil selfie</button>}{selfieData && <span className="text-xs text-[#16653E] font-medium">Selfie siap dikirim</span>}</div>
                  <video ref={videoRef} autoPlay playsInline muted className={camOn ? 'w-full max-w-xs rounded-lg border border-black/10' : 'hidden'} />
                  {settings.wajib_selfie && <p className="text-xs text-[#7E828C]">Selfie wajib sebelum presensi PKL dikirim.</p>}
                  {todayLeave ? <div className="p-3 rounded-lg bg-[#F8F8F6] text-sm text-[#52555E]">Hari ini tercatat {todayLeave.status}. Tidak perlu melakukan presensi ulang.</div> : todayPulang ? <div className="p-3 rounded-lg bg-[#F0FDF4] text-[#16653E] text-sm font-medium">Presensi hari ini selesai</div> : todayMasuk && pulangLocked ? <div className="p-3 rounded-lg bg-[#F8F8F6] text-sm text-[#52555E]">Pulang terkunci sampai pukul {settings.jam_pulang} WIB.</div> : <button type="button" disabled={busy || (settings.wajib_selfie && !selfieData) || !dudiId} onClick={() => doCheckin(todayMasuk ? 'pulang' : 'masuk', 'pkl')} className="pm-btn w-full min-h-11 py-3 rounded-lg bg-[#163A63] text-white text-sm font-semibold disabled:opacity-40">{busy ? 'Mencatat…' : todayMasuk ? 'Konfirmasi Catat Pulang' : 'Konfirmasi Catat Masuk'}</button>}
                </div> : <p className="text-sm text-[#9A5100] bg-[#FFF7ED] rounded-lg p-3">Mode kegiatan PKL dipilih. Admin harus mengaktifkan Mode PKL dan hanya siswa Kelas 12 yang dapat mengirim presensi PKL.</p>
              ) : <div className="space-y-3">
                {scanOpen ? <div className="pm-panel rounded-xl border border-black/10 bg-[#141518] p-4 flex flex-col items-center gap-3"><div className="relative w-[240px] min-h-[220px] rounded-xl overflow-hidden bg-[#1D2026] flex items-center justify-center"><div id="qr-reader" className="w-full" /></div><p className="text-xs text-white/80 font-mono text-center">{scanStatus}</p><button type="button" onClick={stopScanner} className="pm-btn min-h-11 px-4 py-2 rounded-lg border border-white/25 text-white text-xs">Tutup kamera</button></div> : <button type="button" onClick={startScanner} className="pm-btn min-h-12 w-full py-3 rounded-xl bg-[#163A63] hover:bg-[#102C4D] text-white text-sm font-medium inline-flex items-center justify-center gap-2"><Icon d={ICONS.qr} /><span>Scan QR presensi</span></button>}
                <div className="pt-1 border-t border-black/5"><button type="button" onClick={() => setManualOpen((v) => !v)} className="text-xs text-[#7E828C] hover:text-[#141518]">{manualOpen ? 'Sembunyikan input token' : 'Kamera bermasalah? Masukkan token manual'}</button>{manualOpen && <input value={qrInput} onChange={(e) => setQrInput(e.target.value.trim())} placeholder="Token QR manual" className="mt-2 w-full min-h-11 px-3 py-2 border border-black/15 rounded-lg text-xs font-mono focus:outline-none focus:border-[#163A63]" />}</div>
                {qrMismatch && <p role="alert" className="text-sm text-[#A41E1E] bg-[#FEF2F2] border border-[#A41E1E]/20 rounded-lg p-3">Sesi QR tidak sesuai. Presensi yang diharapkan adalah {expectedQrType === 'masuk' ? 'Masuk' : 'Pulang'}; pindai QR yang sesuai.</p>}
                {todayLeave ? <div className="p-3 rounded-lg bg-[#F8F8F6] text-sm text-[#52555E]">Hari ini tercatat {todayLeave.status}. Tidak perlu melakukan presensi ulang.</div> : todayPulang ? <div className="p-3 rounded-lg bg-[#F0FDF4] text-[#16653E] text-sm font-medium">Presensi hari ini selesai</div> : todayMasuk && pulangLocked ? <div className="p-3 rounded-lg bg-[#F8F8F6] text-sm text-[#52555E]">Pulang terkunci sampai pukul {settings.jam_pulang} WIB.</div> : <button type="button" disabled={busy || !qrInput.trim() || qrMismatch || !scannedQrType} onClick={() => doCheckin(expectedQrType, 'qr')} className="pm-btn w-full min-h-11 py-3 rounded-lg bg-[#163A63] text-white text-sm font-semibold disabled:opacity-40">{busy ? 'Mencatat…' : todayMasuk ? 'Konfirmasi Catat Pulang' : 'Konfirmasi Catat Masuk'}</button>}
              </div>}
              <div className="flex items-center justify-between gap-3 pt-2 border-t border-black/5 text-xs"><span className="text-[#6B707A]">Kegiatan aktif</span><span className="font-medium text-[#141518]">{settings.kegiatan_aktif || 'Reguler'}</span></div>
            </div>
            <button type="button" onClick={() => { const t = todayWibIso(now); setReqMulai(t); setReqSelesai(t); setReqOpen(true); }} className="pm-btn min-h-11 w-full py-2.5 rounded-xl border border-black/10 bg-white text-sm text-[#52555E] hover:text-[#141518] inline-flex items-center justify-center gap-2"><Icon d={ICONS.file} /><span>Ajukan Kendala HP / Izin / Sakit{!hasAppRole(user, 'user') ? ' / Dinas Luar' : ''}</span></button>
          </section>
        )}

        {tab === 'riwayat' && (
          <section className="pm-panel bg-white border border-black/10 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-black/10 flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold">Riwayat Saya</h2>
              <span className="inline-flex items-center gap-1 text-xs text-[#7E828C] font-mono shrink-0"><Icon d={ICONS.shield} className="w-3.5 h-3.5" />Privat</span>
            </div>
            {history.length > 0 && <HistoryDonut items={history} />}
            {history.length === 0 ? (
              <p className="p-6 text-sm text-center text-[#7E828C]">Belum ada catatan bulan ini.</p>
            ) : (
              <ul className="divide-y divide-black/10">
                {history.map((r) => (
                  <li key={r.id} className="px-5 py-3 flex items-center justify-between gap-3 text-sm">
                    <span className="font-mono tabular-nums shrink-0">{String(r.tanggal).slice(0, 10)} · {r.waktu_wib}</span>
                    <span className="flex items-center gap-2 whitespace-nowrap">
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${r.status === 'Terlambat' ? 'bg-[#9A5100]' : r.status === 'Hadir' ? 'bg-[#16653E]' : 'bg-[#163A63]'}`} />
                      {r.tipe} · {r.status}{r.mnt_telat > 0 ? ` (${fmtLate(r.mnt_telat)})` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {tab === 'piket' && (
          <section className="pm-panel space-y-4">
            <div className="flex gap-5 border-b border-black/10 overflow-x-auto" role="tablist" aria-label="Meja piket">
              <button type="button" role="tab" aria-selected={piketSubTab === 'queue'} onClick={() => setPiketSubTab('queue')} className={`min-h-11 px-1 text-sm border-b-2 whitespace-nowrap ${piketSubTab === 'queue' ? 'border-[#163A63] text-[#163A63] font-semibold' : 'border-transparent text-[#7E828C]'}`}>Antrean & QR Dinamis <span className="ml-1 rounded-full bg-[#F2F2EE] px-1.5 py-0.5 text-[10px] tabular-nums">{requests.filter((r) => r.status_verifikasi === 'Menunggu').length}</span></button>
              {hasAnyAppRole(user, ['admin', 'piket', 'bk']) && <button type="button" role="tab" aria-selected={piketSubTab === 'help'} onClick={() => setPiketSubTab('help')} className={`min-h-11 px-1 text-sm border-b-2 whitespace-nowrap ${piketSubTab === 'help' ? 'border-[#163A63] text-[#163A63] font-semibold' : 'border-transparent text-[#7E828C]'}`}>Bantuan Presensi (Kendala HP) <span className="ml-1 rounded-full bg-[#F2F2EE] px-1.5 py-0.5 text-[10px] tabular-nums">{auditLogs.filter((a) => a.aksi === 'bantuan_presensi_manual').length}</span></button>}
            </div>
            {piketSubTab === 'queue' ? <>
              {hasAnyAppRole(user, ['admin', 'piket']) && <div className="bg-white border border-black/10 rounded-2xl p-5 md:p-6 flex flex-col md:flex-row items-center gap-5">
                <div className="bg-white rounded-2xl p-2 border-2 border-[#163A63] shrink-0"><QrMatrix seed={qrMeta?.token || 'LOADING'} size={typeof window !== 'undefined' && window.innerWidth <= 560 ? 168 : 210} /></div>
                <div className="flex-1 min-w-0 w-full space-y-3">
                  <div className="flex items-center justify-between gap-3"><div className="relative grid grid-cols-2 bg-[#EFEFEB] p-1 rounded-full w-[188px] shrink-0 min-w-[80px]"><span className="pm-pill absolute inset-y-1 left-1 w-[calc(50%-4px)] bg-white rounded-full border border-black/10" style={{ transform: qrType === 'masuk' ? 'translateX(0)' : 'translateX(100%)' }} />{['masuk', 'pulang'].map((t) => <button key={t} type="button" onClick={() => setQrType(t)} className={`relative z-10 min-h-10 px-3 text-sm font-medium capitalize whitespace-nowrap ${qrType === t ? 'text-[#163A63]' : 'text-[#52555E]'}`}>{t}</button>)}</div><CountdownRing remaining={qrRemS} total={interval} /></div>
                  <div className="h-1.5 rounded-full bg-black/5 overflow-hidden"><div className="h-full bg-[#163A63] rounded-full" style={{ width: `${Math.max(0, (qrRemS / Math.max(1, interval)) * 100)}%`, transition: 'width 900ms linear' }} /></div>
                  <p className="text-xs font-mono break-all bg-[#F8F8F6] px-3 py-2.5 rounded-lg border border-black/10 text-[#52555E]">{qrMeta?.token || 'Memuat token…'}</p>
                  <div className="grid grid-cols-3 gap-2 text-center rounded-lg bg-[#F8F8F6] p-2"><div><p className="text-[10px] text-[#7E828C]">Interval</p><p className="text-xs font-mono font-semibold">15 detik</p></div><div><p className="text-[10px] text-[#7E828C]">Sesi</p><p className="text-xs font-mono font-semibold capitalize">{qrType}</p></div><div><p className="text-[10px] text-[#7E828C]">Status</p><p className="text-xs font-semibold">{qrRemS > 0 ? 'Aktif' : 'Memuat'}</p></div></div>
                  <div className="flex flex-wrap gap-2"><button type="button" onClick={() => callGas('qr_token', { type: qrType }).then((m) => { setQrMeta(m); setQrRemS(Math.ceil((m.expiresInMs || 15000) / 1000)); }).catch((e) => notify(e.message, 'err'))} className="pm-btn min-h-10 px-3 rounded-lg border border-black/15 text-xs font-medium">Putar QR sekarang</button><button type="button" onClick={async () => { try { await navigator.clipboard.writeText(qrMeta?.token || ''); notify('Token QR disalin.'); } catch { notify('Clipboard tidak tersedia pada browser ini.', 'err'); } }} className="pm-btn min-h-10 px-3 rounded-lg border border-black/15 text-xs font-medium">Salin token</button><button type="button" onClick={() => setKioskQr(true)} className="pm-btn min-h-10 px-3 rounded-lg bg-[#163A63] text-white text-xs font-medium">Layar penuh / TV lobi</button></div>
                </div>
              </div>}
              <div className="bg-white border border-black/10 rounded-xl overflow-hidden"><div className="px-5 py-3 border-b border-black/10 flex items-center justify-between gap-2"><h2 className="text-sm font-semibold">Antrean validasi</h2><span className="text-xs text-[#7E828C]">{requests.filter((r) => r.status_verifikasi === 'Menunggu').length} menunggu</span></div>
                {requests.filter((r) => r.status_verifikasi === 'Menunggu').length === 0 ? <p className="p-6 text-sm text-center text-[#7E828C]">Tidak ada antrean.</p> : <ul className="divide-y divide-black/10">{requests.filter((r) => r.status_verifikasi === 'Menunggu').map((r) => <li key={r.id} className="px-5 py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-3 text-sm"><div className="min-w-0 flex-1 space-y-0.5"><div className="flex flex-wrap items-center gap-1.5"><span className="font-medium break-words">{r.user_id} · {r.jenis}</span><span className="text-xs text-[#7E828C]">{r.tanpa_surat ? 'Tanpa surat' : 'Ada bukti'}</span></div><p className="text-xs text-[#52555E] tabular-nums">{r.tgl_mulai}{r.jumlah_hari > 1 ? ` – ${r.tgl_selesai} (${r.jumlah_hari} hari)` : ''}</p><p className="text-xs text-[#52555E] break-words">{r.alasan}</p></div><div className="flex gap-2 shrink-0"><button disabled={busy} onClick={() => { setBusy(true); callGas('resolve_request', { id: r.id, approve: true }).then((result) => { setRequests((xs) => xs.filter((x) => x.id !== r.id)); notify(`Disetujui · ${result.added} ditambahkan, ${result.skipped} dilewati.`); }).catch((e) => notify(e.message, 'err')).finally(() => setBusy(false)); }} className="pm-btn min-h-10 px-3 rounded-lg bg-[#163A63] text-white text-xs disabled:opacity-40">Setujui</button><button disabled={busy} onClick={() => { setBusy(true); callGas('resolve_request', { id: r.id, approve: false }).then(() => { setRequests((xs) => xs.filter((x) => x.id !== r.id)); notify('Pengajuan ditolak.'); }).catch((e) => notify(e.message, 'err')).finally(() => setBusy(false)); }} className="pm-btn min-h-10 px-3 rounded-lg border border-black/15 text-xs disabled:opacity-40">Tolak</button></div></li>)}</ul>}
              </div>
            </> : <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <form onSubmit={submitManualAttendance} className="bg-white border border-black/10 rounded-xl p-5 space-y-3"><h2 className="text-sm font-semibold">Bantuan presensi manual</h2><label className="block text-sm"><span className="text-xs text-[#52555E]">Pengguna</span><select value={manualUserId} onChange={(e) => setManualUserId(e.target.value)} required className="mt-1 w-full min-h-11 px-3 py-2 rounded-lg border border-black/15 bg-white"><option value="">Pilih siswa atau staf</option>{assistanceUsers.map((u) => <option key={u.user_id} value={u.user_id}>{u.nama} · {u.user_id} {u.kelas_unit ? `· ${u.kelas_unit}` : ''}</option>)}</select></label><label className="block text-sm"><span className="text-xs text-[#52555E]">Jenis presensi</span><select value={manualType} onChange={(e) => setManualType(e.target.value)} className="mt-1 w-full min-h-11 px-3 py-2 rounded-lg border border-black/15 bg-white"><option value="masuk">Masuk</option><option value="pulang">Pulang</option></select></label><label className="block text-sm"><span className="text-xs text-[#52555E]">Keterangan bantuan</span><textarea value={manualReason} onChange={(e) => setManualReason(e.target.value)} rows={3} className="mt-1 w-full px-3 py-2 border border-black/15 rounded-lg text-sm" /></label><button disabled={busy || !manualUserId} className="pm-btn min-h-11 w-full rounded-lg bg-[#163A63] text-white text-sm font-semibold disabled:opacity-40">{busy ? 'Mencatat…' : 'Catat bantuan presensi'}</button><p className="text-xs text-[#7E828C]">Pencatatan bantuan menggunakan waktu server dan tercatat di Audit Log. Tidak ada penguncian perangkat.</p></form>
              <div className="bg-white border border-black/10 rounded-xl overflow-hidden"><div className="px-5 py-3 border-b border-black/10"><h2 className="text-sm font-semibold">Riwayat Audit Log</h2></div>{auditLogs.length ? <div className="overflow-x-auto"><table className="w-full text-xs text-left"><thead className="bg-[#F2F2EE] text-[#52555E]"><tr><th className="px-3 py-2">Waktu WIB</th><th className="px-3 py-2">Aksi</th><th className="px-3 py-2">Detail</th></tr></thead><tbody className="divide-y divide-black/10">{auditLogs.slice(0,80).map((a,i)=><tr key={`${a.timestamp_wib}-${i}`}><td className="px-3 py-2 whitespace-nowrap font-mono">{a.timestamp_wib}</td><td className="px-3 py-2 whitespace-nowrap">{a.aksi}</td><td className="px-3 py-2 min-w-36">{a.actor_id} · {a.detail}</td></tr>)}</tbody></table></div> : <p className="p-5 text-sm text-[#7E828C]">Belum ada catatan audit.</p>}</div>
            </div>}
          </section>
        )}

        {tab === 'daftar' && (() => {
          const q = searchQ.trim().toLowerCase();
          const filtered = attendance.filter((r) => {
            const okQ = !q || `${r.nama} ${r.kelas_unit}`.toLowerCase().includes(q);
            const okS = statusFilter === 'Semua' || r.status === statusFilter;
            return okQ && okS;
          });
          const perPage = 20;
          const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
          const curPage = Math.min(page, totalPages);
          const pageRows = filtered.slice((curPage - 1) * perPage, curPage * perPage);
          return (
            <section className="pm-panel space-y-4">
              {dailySummary && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                  <div className="bg-white border border-black/10 rounded-xl px-4 py-3">
                    <p className="text-xs text-[#7E828C]">Alpa</p>
                    <p className="text-lg font-mono font-semibold tabular-nums mt-0.5">{dailySummary.counts.alpa}</p>
                  </div>
                  <div className="bg-white border border-black/10 rounded-xl px-4 py-3">
                    <p className="text-xs text-[#7E828C]">Tidak absen pulang</p>
                    <p className="text-lg font-mono font-semibold tabular-nums mt-0.5">{dailySummary.counts.tidak_pulang}</p>
                  </div>
                  <div className="bg-white border border-black/10 rounded-xl px-4 py-3">
                    <p className="text-xs text-[#7E828C]">Perlu cek</p>
                    <p className="text-lg font-mono font-semibold tabular-nums mt-0.5">{dailySummary.counts.perlu_cek}</p>
                  </div>
                  <div className="bg-white border border-black/10 rounded-xl px-4 py-3">
                    <p className="text-xs text-[#7E828C]">Lupa pulang ≥3x/bln</p>
                    <p className="text-lg font-mono font-semibold tabular-nums mt-0.5 text-[#9A5100]">{dailySummary.counts.pola_3x}</p>
                  </div>
                </div>
              )}

              <div className="bg-white border border-black/10 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-black/10 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-semibold">Daftar Hadir</h2>
                      <span className="text-xs text-[#7E828C] tabular-nums">{filtered.length} baris</span>
                    </div>
                    <button type="button" onClick={exportAttendanceCsv} disabled={!attendance.length} className="pm-btn px-3 py-1.5 rounded-lg border border-black/15 text-xs font-medium hover:bg-black/5 disabled:opacity-40">Unduh CSV</button>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input value={searchQ} onChange={(e) => { setSearchQ(e.target.value); setPage(1); }} placeholder="Cari nama atau kelas..." className="flex-1 min-w-0 px-3 py-1.5 border border-black/15 rounded-lg text-xs focus:outline-none focus:border-[#163A63]" />
                    <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="px-3 py-1.5 border border-black/15 rounded-lg text-xs bg-white sm:w-40">
                      {['Semua', 'Hadir', 'Terlambat', 'Izin', 'Sakit', 'Dinas Luar', 'Perlu Cek'].map((st) => <option key={st}>{st}</option>)}
                    </select>
                  </div>
                </div>
                {pageRows.length === 0 ? (
                  <p className="p-6 text-sm text-center text-[#7E828C]">Tidak ada data yang cocok.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-[#F2F2EE] text-xs text-[#52555E]">
                        <tr><th className="px-4 py-2.5">Siswa / Staf</th><th className="px-4 py-2.5">Waktu</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5">Email</th></tr>
                      </thead>
                      <tbody className="divide-y divide-black/10">
                        {pageRows.map((r) => (
                          <tr key={r.id}>
                            <td className="px-4 py-2.5 align-top">
                              <div className="flex items-start gap-2.5 min-w-[160px]">
                                <span className="w-7 h-7 rounded-full bg-[#EBF0F6] text-[#163A63] text-[10px] font-semibold font-mono flex items-center justify-center shrink-0">{initials(r.nama)}</span>
                                <div className="min-w-0">
                                  <p className="font-medium leading-snug break-words">{r.nama}</p>
                                  {r.kelas_unit && <p className="text-[11px] text-[#7E828C] leading-snug break-words">{r.kelas_unit}</p>}
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-2.5 align-top font-mono tabular-nums text-xs whitespace-nowrap">{r.waktu_wib}<br /><span className="text-[#7E828C]">{String(r.tanggal).slice(0, 10)}</span></td>
                            <td className="px-4 py-2.5 align-top whitespace-nowrap">
                              <span className="inline-flex items-center gap-1.5 text-xs"><span className={`w-1.5 h-1.5 rounded-full shrink-0 ${r.status === 'Terlambat' || r.status === 'Perlu Cek' ? 'bg-[#9A5100]' : r.status === 'Hadir' ? 'bg-[#16653E]' : 'bg-[#163A63]'}`} />{r.status}{r.mnt_telat > 0 ? ` (${fmtLate(r.mnt_telat)})` : ''}</span>
                            </td>
                            <td className="px-4 py-2.5 align-top font-mono text-xs text-[#52555E] max-w-[200px]" style={{ overflowWrap: 'anywhere' }}>{r.email}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {totalPages > 1 && (
                  <div className="px-5 py-2.5 border-t border-black/10 flex items-center justify-between text-xs text-[#52555E]">
                    <span className="tabular-nums">Halaman {curPage} / {totalPages}</span>
                    <div className="flex gap-1.5">
                      <button disabled={curPage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="pm-btn px-2.5 py-1 rounded border border-black/15 disabled:opacity-40">Sebelumnya</button>
                      <button disabled={curPage >= totalPages} onClick={() => setPage((p) => p + 1)} className="pm-btn px-2.5 py-1 rounded border border-black/15 disabled:opacity-40">Berikutnya</button>
                    </div>
                  </div>
                )}
              </div>
            </section>
          );
        })()}

        {tab === 'jurnal' && (
          <section className="pm-panel space-y-4">
            <form onSubmit={submitJournal} className="bg-white border border-black/10 rounded-xl p-5 space-y-4">
              <h2 className="text-base font-semibold">Jurnal pembelajaran</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3"><label className="block text-sm"><span className="text-xs text-[#52555E]">Kelas</span><input value={jKelas} onChange={(e) => setJKelas(e.target.value)} required placeholder="Contoh: XII RPL 1" className="mt-1 w-full min-h-11 px-3 py-2 border border-black/15 rounded-lg text-sm" /></label><label className="block text-sm"><span className="text-xs text-[#52555E]">Mata pelajaran</span><input value={jMapel} onChange={(e) => setJMapel(e.target.value)} required placeholder="Mata pelajaran" className="mt-1 w-full min-h-11 px-3 py-2 border border-black/15 rounded-lg text-sm" /></label></div>
              <label className="block text-sm"><span className="text-xs text-[#52555E]">ID siswa tidak hadir</span><input value={jAbsen} onChange={(e) => setJAbsen(e.target.value)} placeholder="Pisahkan dengan koma" className="mt-1 w-full min-h-11 px-3 py-2 border border-black/15 rounded-lg text-xs font-mono" /></label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3"><label className="block text-sm"><span className="text-xs text-[#52555E]">Kegiatan</span><textarea value={jKegiatan} onChange={(e) => setJKegiatan(e.target.value)} required rows={4} className="mt-1 w-full px-3 py-2 border border-black/15 rounded-lg text-sm" /></label><label className="block text-sm"><span className="text-xs text-[#52555E]">Materi</span><textarea value={jMateri} onChange={(e) => setJMateri(e.target.value)} required rows={4} className="mt-1 w-full px-3 py-2 border border-black/15 rounded-lg text-sm" /></label><label className="block text-sm"><span className="text-xs text-[#52555E]">Catatan kelas</span><textarea value={jCatatan} onChange={(e) => setJCatatan(e.target.value)} rows={4} className="mt-1 w-full px-3 py-2 border border-black/15 rounded-lg text-sm" /></label><label className="block text-sm"><span className="text-xs text-[#52555E]">Refleksi guru</span><textarea value={jRefleksi} onChange={(e) => setJRefleksi(e.target.value)} rows={4} className="mt-1 w-full px-3 py-2 border border-black/15 rounded-lg text-sm" /></label></div>
              <div className="space-y-2"><label className="block text-sm font-medium">Dokumentasi</label><label onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); setJFiles((old) => [...old, ...Array.from(e.dataTransfer.files || [])].slice(0, 10)); }} className="flex min-h-24 flex-col items-center justify-center border-2 border-dashed border-black/15 rounded-xl p-4 text-center cursor-pointer hover:bg-black/[0.02]"><Icon d={ICONS.file} className="w-5 h-5 text-[#163A63]"/><span className="mt-1 text-sm">Pilih beberapa file atau seret ke sini</span><span className="text-xs text-[#7E828C]">Gambar, PDF, DOC, XLS · maksimal 10 MB per file</span><input type="file" multiple accept="image/jpeg,image/png,image/webp,.pdf,.doc,.docx,.xls,.xlsx" onChange={(e) => setJFiles(Array.from(e.target.files || []).slice(0,10))} className="sr-only" /></label>{jFiles.length > 0 && <ul className="space-y-1 text-xs text-[#52555E]">{jFiles.map((f,i)=><li key={`${f.name}-${i}`} className="flex justify-between gap-2"><span className="truncate">{f.name}</span><span className="font-mono shrink-0">{(f.size / 1048576).toFixed(1)} MB</span></li>)}</ul>}</div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-black/10 pt-3"><p className="text-xs text-[#7E828C]">{busy ? 'Menyimpan jurnal…' : `Status: ${jFiles.length} lampiran dipilih`}</p><button disabled={busy} className="pm-btn min-h-11 px-5 rounded-lg bg-[#163A63] text-white text-sm font-semibold disabled:opacity-40">{busy ? 'Menyimpan…' : 'Simpan Jurnal Pembelajaran'}</button></div>
            </form>
          </section>
        )}

        {tab === 'riwayat-jurnal' && (
          <section className="pm-panel bg-white border border-black/10 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-black/10 flex items-center justify-between gap-2"><div><h2 className="text-base font-semibold">Riwayat jurnal</h2><p className="text-xs text-[#7E828C]">{hasAppRole(user, 'admin') ? 'Seluruh jurnal guru' : 'Jurnal pribadi'}</p></div><span className="text-xs font-mono text-[#7E828C]">{jurnalList.length} jurnal</span></div>
            {!jurnalList.length ? <p className="p-6 text-sm text-center text-[#7E828C]">Belum ada jurnal pembelajaran.</p> : <div className="overflow-x-auto"><table className="w-full text-sm text-left"><thead className="bg-[#F2F2EE] text-xs text-[#52555E]"><tr><th className="px-4 py-3">Tanggal</th>{hasAppRole(user, 'admin') && <th className="px-4 py-3">Guru</th>}<th className="px-4 py-3">Kelas</th><th className="px-4 py-3">Mata pelajaran</th><th className="px-4 py-3">Kegiatan</th><th className="px-4 py-3">Aksi</th></tr></thead><tbody className="divide-y divide-black/10">{jurnalList.map((j)=><tr key={j.id}><td className="px-4 py-3 font-mono text-xs whitespace-nowrap">{String(j.tanggal).slice(0,10)}</td>{hasAppRole(user, 'admin') && <td className="px-4 py-3 whitespace-nowrap">{j.guru}</td>}<td className="px-4 py-3 whitespace-nowrap">{j.kelas}</td><td className="px-4 py-3 min-w-36">{j.mapel}</td><td className="px-4 py-3 min-w-40 max-w-xs"><span className="line-clamp-2">{j.kegiatan}</span></td><td className="px-4 py-3"><button type="button" onClick={() => setActiveJournal(j)} className="pm-btn min-h-9 px-3 rounded-lg border border-black/15 text-xs font-medium">Detail</button></td></tr>)}</tbody></table></div>}
          </section>
        )}

        {tab === 'bk' && (
          <section className="pm-panel space-y-4">
            <div className="bg-white border border-black/10 rounded-xl overflow-hidden">
              <div className="px-5 py-3 border-b border-black/10 flex items-center justify-between">
                <h2 className="text-sm font-semibold">Deteksi Bolos (Scan Gerbang, Tidak di Kelas)</h2>
                <span className="text-xs tabular-nums text-[#7E828C]">{dailySummary?.bolos?.length || 0} kasus</span>
              </div>
              {!dailySummary?.bolos?.length ? <p className="p-5 text-sm text-[#7E828C]">Tidak ada indikasi bolos hari ini.</p> : (
                <ul className="divide-y divide-black/10 text-sm">
                  {dailySummary.bolos.map((b, i) => (
                    <li key={i} className="px-5 py-3 flex items-center justify-between">
                      <span className="font-medium">{b.user_id} · {b.kelas}</span>
                      <span className="text-xs text-[#9A5100] font-mono">{b.mapel}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="bg-white border border-black/10 rounded-xl overflow-hidden">
              <div className="px-5 py-3 border-b border-black/10"><h2 className="text-sm font-semibold">Poin Disiplin Bulan Ini</h2></div>
              {!dailySummary?.poin_disiplin?.length ? <p className="p-5 text-sm text-[#7E828C]">Belum ada poin pelanggaran.</p> : (
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#F2F2EE] text-xs text-[#52555E]">
                    <tr><th className="px-4 py-2">Nama</th><th className="px-4 py-2">Telat</th><th className="px-4 py-2">Lupa Pulang</th><th className="px-4 py-2">Poin</th></tr>
                  </thead>
                  <tbody className="divide-y divide-black/10">
                    {dailySummary.poin_disiplin.map((p) => (
                      <tr key={p.user_id}>
                        <td className="px-4 py-2 font-medium">{p.nama} <span className="text-xs text-[#7E828C]">{p.kelas_unit}</span></td>
                        <td className="px-4 py-2 font-mono tabular-nums">{p.telat_month}x</td>
                        <td className="px-4 py-2 font-mono tabular-nums">{p.no_pulang_month}x</td>
                        <td className="px-4 py-2 font-mono font-semibold tabular-nums text-[#9A5100]">{p.poin}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        )}

        {tab === 'pengaturan' && (<>
          <form
            onSubmit={(e) => { e.preventDefault(); callGas('update_settings', { settings }).then((r) => { setSettings(r.settings); notify('Pengaturan disimpan.'); }).catch((err) => notify(err.message, 'err')); }}
            className="pm-panel bg-white border border-black/10 rounded-xl p-5 space-y-4 max-w-md"
          >
            <h2 className="text-base font-semibold">Aturan Presensi</h2>
            <label className="block text-sm"><span>Jam Masuk (WIB)</span><input value={settings.jam_masuk} onChange={(e) => setSettings({ ...settings, jam_masuk: e.target.value })} className="mt-1 w-full px-3 py-2 border border-black/15 rounded-lg font-mono tabular-nums" /></label>
            <label className="block text-sm"><span>Jam Pulang (WIB)</span><input value={settings.jam_pulang} onChange={(e) => setSettings({ ...settings, jam_pulang: e.target.value })} className="mt-1 w-full px-3 py-2 border border-black/15 rounded-lg font-mono tabular-nums" /></label>
            <label className="block text-sm"><span>Kegiatan Aktif</span><select value={settings.kegiatan_aktif || 'Reguler'} onChange={(e) => setSettings({ ...settings, kegiatan_aktif: e.target.value })} disabled={!hasAppRole(user, 'admin')} className="mt-1 w-full px-3 py-2 border border-black/15 rounded-lg bg-white disabled:bg-[#F2F2EE]">{['Reguler', 'PKL', 'Ekskul', 'Ibadah', 'Ujian'].map((k) => <option key={k}>{k}</option>)}</select></label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!settings.kunci_pulang} onChange={(e) => setSettings({ ...settings, kunci_pulang: e.target.checked })} />Kunci tombol pulang sebelum jam pulang</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!settings.wajib_selfie} onChange={(e) => setSettings({ ...settings, wajib_selfie: e.target.checked })} />Wajib selfie untuk presensi PKL</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!settings.pkl_aktif} onChange={(e) => setSettings({ ...settings, pkl_aktif: e.target.checked })} />Aktifkan Mode PKL (khusus siswa Kelas 12)</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!settings.wa_aktif} onChange={(e) => setSettings({ ...settings, wa_aktif: e.target.checked })} />Aktifkan notifikasi WA otomatis</label>
            <div className="flex flex-wrap gap-2 pt-1">
              {hasAppRole(user, 'admin') && <button className="pm-btn px-4 py-2 rounded-lg bg-[#163A63] hover:bg-[#102C4D] text-white text-sm font-medium">Simpan</button>}
            </div>
          </form>
          {auditLogs.length > 0 && (
            <div className="mt-4 bg-white border border-black/10 rounded-xl overflow-hidden">
              <div className="px-5 py-3 border-b border-black/10"><h3 className="text-sm font-semibold">Audit Log Terbaru</h3></div>
              <ul className="divide-y divide-black/10 text-xs max-h-60 overflow-y-auto">
                {auditLogs.slice(0, 20).map((a, i) => (
                  <li key={i} className="px-5 py-2 flex justify-between gap-3 font-mono">
                    <span className="truncate">{a.actor_id} · {a.aksi} ({a.detail})</span>
                    <span className="text-[#7E828C] shrink-0">{a.timestamp_wib}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {waLogs.length > 0 && (
            <div className="mt-4 bg-white border border-black/10 rounded-xl overflow-hidden">
              <div className="px-5 py-3 border-b border-black/10"><h3 className="text-sm font-semibold">Log Notifikasi WA</h3></div>
              <ul className="divide-y divide-black/10 text-xs max-h-48 overflow-y-auto">
                {waLogs.slice(0, 15).map((w, i) => (
                  <li key={i} className="px-5 py-2 flex justify-between gap-3 font-mono">
                    <span className="truncate">{w.tujuan} · {w.tipe} · {w.status}</span>
                    <span className="text-[#7E828C] shrink-0">{w.timestamp_wib}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>)}
      </main>

      {/* Mobile Floating Glass Dock — mounted outside #root */}
      {document.getElementById('mobileDock') && createPortal(
        <nav className="mobile-dock md:hidden" aria-label="Navigasi utama">
          {navItems.slice(0, 5).map((n) => (
            <button key={n.id} type="button" aria-current={tab === n.id ? 'page' : undefined} onClick={() => { stopScanner(); setTab(n.id); }} className={`mobile-dock-item ${tab === n.id ? 'is-active' : ''}`} title={n.label}>
              <Icon d={n.icon} className="w-5 h-5 shrink-0" /><span className="dock-label-grid"><span className="dock-label-inner">{n.label}</span></span>
            </button>
          ))}
        </nav>, document.getElementById('mobileDock')
      )}

      {/* Modal Pengajuan */}
      {reqOpen && (
        <div onClick={(e) => { if (e.target === e.currentTarget) setReqOpen(false); }} className="fixed inset-0 z-30 bg-black/30 flex items-center justify-center p-4">
          <form onSubmit={submitRequest} className="pm-panel w-full max-w-sm bg-white rounded-xl border border-black/10 p-5 space-y-3">
            <h3 className="text-base font-semibold">Ajukan Kendala / Izin</h3>
            <select value={reqJenis} onChange={(e) => setReqJenis(e.target.value)} className="w-full px-3 py-2 border border-black/15 rounded-lg text-sm bg-white">
              {jenisOptions.map((j) => <option key={j}>{j}</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs text-[#52555E]">Mulai
                <input type="date" value={reqMulai} onChange={(e) => { setReqMulai(e.target.value); if (e.target.value > reqSelesai) setReqSelesai(e.target.value); }} className="mt-1 w-full px-2.5 py-1.5 border border-black/15 rounded-lg text-xs font-mono tabular-nums" />
              </label>
              <label className="text-xs text-[#52555E]">Selesai
                <input type="date" min={reqMulai} value={reqSelesai} onChange={(e) => setReqSelesai(e.target.value)} className="mt-1 w-full px-2.5 py-1.5 border border-black/15 rounded-lg text-xs font-mono tabular-nums" />
              </label>
            </div>
            <textarea value={reqAlasan} onChange={(e) => setReqAlasan(e.target.value)} required placeholder="Jelaskan singkat..." rows={3} className="w-full px-3 py-2 border border-black/15 rounded-lg text-sm" />
            <div className="space-y-1">
              <p className={`text-[11px] ${reqNeedProof ? 'text-[#9A5100] font-medium' : 'text-[#52555E]'}`}>
                {reqJenis === 'Dinas Luar'
                  ? 'Wajib unggah surat tugas.'
                  : reqJenis === 'Sakit' && reqDays >= 3
                    ? `Wajib surat dokter (${reqDays} hari).`
                    : 'Bukti opsional — sakit 1–2 hari cukup keterangan.'}
              </p>
              <input type="file" accept="image/*" required={reqNeedProof && !reqFile} onChange={async (e) => e.target.files[0] && setReqFile(await compressImage(e.target.files[0]))} className="text-xs w-full" />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setReqOpen(false)} className="pm-btn px-3 py-2 rounded-lg border border-black/15 text-sm">Batal</button>
              <button disabled={busy} className="pm-btn px-3 py-2 rounded-lg bg-[#163A63] text-white text-sm font-medium">Kirim</button>
            </div>
          </form>
        </div>
      )}

      {activeJournal && (
        <div onClick={(e) => { if (e.target === e.currentTarget) setActiveJournal(null); }} className="fixed inset-0 z-40 bg-black/40 flex items-center justify-center p-3 sm:p-5">
          <section role="dialog" aria-modal="true" aria-labelledby="journal-detail-title" className="pm-panel w-full max-w-2xl max-h-[90dvh] overflow-y-auto bg-white rounded-xl border border-black/10 p-5 space-y-4">
            <div className="flex items-start justify-between gap-3"><div><h2 id="journal-detail-title" className="text-base font-semibold">Detail jurnal pembelajaran</h2><p className="text-xs text-[#7E828C]">{String(activeJournal.tanggal).slice(0,10)} · {activeJournal.kelas} · {activeJournal.mapel}</p></div><button type="button" onClick={() => setActiveJournal(null)} aria-label="Tutup detail" className="w-10 h-10 rounded-lg border border-black/10">×</button></div>
            {hasAppRole(user, 'admin') && <p className="text-sm"><span className="text-xs text-[#7E828C]">Guru</span><br/>{activeJournal.guru}</p>}
            {[['Kegiatan',activeJournal.kegiatan],['Materi',activeJournal.materi],['Catatan kelas',activeJournal.catatan_kelas],['Refleksi guru',activeJournal.refleksi_guru],['ID siswa tidak hadir',activeJournal.siswa_tidak_hadir]].map(([label,value])=><div key={label} className="space-y-1"><h3 className="text-xs font-semibold text-[#52555E]">{label}</h3><p className="text-sm whitespace-pre-wrap break-words">{value || '—'}</p></div>)}
            <div className="space-y-2"><h3 className="text-xs font-semibold text-[#52555E]">Dokumentasi</h3>{parseJournalAttachments(activeJournal).length ? parseJournalAttachments(activeJournal).map((a)=><div key={a.id} className="flex items-center justify-between gap-3 rounded-lg border border-black/10 px-3 py-2"><span className="text-sm truncate">{a.name}</span><button type="button" onClick={() => downloadJournalAttachment(activeJournal,a)} className="pm-btn min-h-9 px-3 rounded-lg border border-black/15 text-xs">Unduh</button></div>) : <p className="text-sm text-[#7E828C]">Tidak ada lampiran.</p>}</div>
          </section>
        </div>
      )}

      {tvMode && (
        <div className="fixed inset-0 z-[60] bg-[#F8F8F6] flex flex-col items-center justify-center p-5 gap-5">
          <div className="flex items-center justify-between w-full max-w-4xl"><div><p className="text-xs font-mono text-[#163A63]">SMK Tutwuri Handayani · QR {qrType}</p><h2 className="text-2xl font-semibold">Presensi Online</h2></div><button type="button" onClick={() => setTvMode(false)} className="min-h-11 px-4 rounded-lg border border-black/15 bg-white text-sm">Keluar layar TV</button></div>
          <QrMatrix seed={qrMeta?.token || 'LOADING'} size={Math.min(window.innerWidth * 0.48, window.innerHeight * 0.58, 430)} />
          <div className="flex items-center gap-5"><CountdownRing remaining={qrRemS} total={interval}/><span className="text-xl font-mono tabular-nums">{wibStr} WIB</span></div>
        </div>
      )}

      {/* Kiosk Fullscreen QR */}
      {kioskQr && (
        <div onClick={(e) => { if (e.target === e.currentTarget) setKioskQr(false); }} className="fixed inset-0 z-50 bg-[#F8F8F6] flex flex-col items-center justify-center p-6 gap-6 pm-panel">
          <div className="text-center space-y-1">
            <p className="text-xs font-mono tracking-wider text-[#163A63]">SMK Tutwuri Handayani · {qrType}</p>
            <p className="text-2xl font-mono font-semibold tabular-nums">{wibStr} WIB</p>
          </div>
          <QrMatrix seed={qrMeta?.token || 'LOADING'} size={310} />
          <div className="flex items-center gap-4">
            <CountdownRing remaining={qrRemS} total={interval} />
            <button onClick={() => setKioskQr(false)} className="pm-btn px-4 py-2 rounded-lg border border-black/15 bg-white text-sm font-medium hover:bg-black/5">Tutup layar penuh</button>
          </div>
        </div>
      )}
    </div>
  );
}
