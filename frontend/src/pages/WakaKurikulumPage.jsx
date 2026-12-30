import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Modal from '../components/Modal.jsx';
import AcademicCalendar from '../components/AcademicCalendar.jsx';
import { QRCodeSVG } from 'qrcode.react';
import { DEFAULT_ATTENDANCE_RULES } from '../utils/attendancePreviewStore.js';
import { useSheetCollection } from '../utils/useSheetCollection.js';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import {
  BookOpen, CalendarDays, CheckCircle2, ChevronRight, Clock3, Download,
  GraduationCap, LayoutDashboard, Search, ShieldCheck, Users, Wrench,
  Plus, Pencil, Trash2, X, Fingerprint, QrCode
} from 'lucide-react';

const MODULES = [
  { id: 'jadwal', title: 'Jadwal KBM & Bengkel', subtitle: 'Pantau jadwal kelas, guru, ruang, dan bengkel', icon: CalendarDays },
  { id: 'beban', title: 'Pembagian Jam Mengajar', subtitle: 'Lihat distribusi jam mengajar per guru', icon: Users },
  { id: 'erapor', title: 'Monitoring e-Rapor', subtitle: 'Pantau progres input nilai dan finalisasi rapor', icon: BookOpen },
  { id: 'kalender', title: 'Kalender Akademik', subtitle: 'Agenda pembelajaran dan kegiatan akademik', icon: Clock3 },
  { id: 'presensi', title: 'QR Presensi Guru & Pegawai', subtitle: 'Tampilkan QR dinamis masuk dan pulang pegawai', icon: Fingerprint },
  { id: 'aturan', title: 'Aturan Presensi', subtitle: 'Atur jam masuk, toleransi terlambat, dan validasi PKL', icon: Clock3 }
];









const DAYS = ['Semua Hari', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];

const SCHEDULE_EDIT_FIELDS = [
  { name: 'day', label: 'Hari', type: 'select', required: true, options: DAYS.filter((day) => day !== 'Semua Hari').map((day) => ({ value: day, label: day })) },
  { name: 'start', label: 'Jam mulai', type: 'time', required: true },
  { name: 'end', label: 'Jam selesai', type: 'time', required: true },
  { name: 'assignmentId', label: 'Penugasan · kelas · mapel · guru', type: 'select', required: true, options: [] },
  { name: 'room', label: 'Ruang / Bengkel', required: true },
  { name: 'type', label: 'Jenis pembelajaran', type: 'select', required: true, options: [{ value: 'Teori', label: 'Teori' }, { value: 'Praktik', label: 'Praktik' }] }
];

const LOAD_EDIT_FIELDS = [
  { name: 'teacher', label: 'Nama guru', required: true },
  { name: 'subject', label: 'Mata pelajaran', required: true },
  { name: 'major', label: 'Kelompok / Program', type: 'select', required: true, options: ['Umum', 'RPL', 'TKR', 'TPM', 'Lintas Jurusan'].map((value) => ({ value, label: value })) },
  { name: 'classes', label: 'Kelas yang diampu', required: true },
  { name: 'jp', label: 'Jumlah JP', type: 'number', min: 1, max: 48, required: true },
  { name: 'status', label: 'Status pembagian', type: 'select', required: true, options: [{ value: 'Terjadwal', label: 'Terjadwal' }, { value: 'Perlu Konfirmasi', label: 'Perlu Konfirmasi' }] }
];


function timeMinutes(value) {
  const [hours, minutes] = String(value || '').replace('.', ':').split(':').map(Number);
  return (hours || 0) * 60 + (minutes || 0);
}

function timeLabel(value) {
  return String(value || '').replace(':', '.');
}

function dateLabel(value) {
  if (!value) return '—';
  const date = new Date(value + 'T00:00:00');
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}

function Status({ value }) {
  const tone = value === 'Terjadwal' || value === 'Final'
    ? 'success'
    : value === 'Perlu Konfirmasi' || value === 'Draft'
      ? 'warning'
      : value === 'Terlaksana'
        ? 'info'
        : 'neutral';
  return <span className={'rz-status-badge rz-status-badge--' + tone}>{value || '—'}</span>;
}

function StatCard({ label, value, helper, icon: Icon, tone = 'blue' }) {
  const tones = { blue: 'bg-blue-50 text-blue-700', violet: 'bg-violet-50 text-violet-700', emerald: 'bg-emerald-50 text-emerald-700', amber: 'bg-amber-50 text-amber-700' };
  return <div className="rz-kpi-card rounded-xl border border-line bg-white p-4 shadow-sm"><div className="flex items-start justify-between gap-3"><p className="rz-kpi-label text-xs font-medium text-muted">{label}</p><span className={'rz-kpi-icon rounded-xl p-2 ' + tones[tone]}><Icon size={17}/></span></div><p className="rz-kpi-num mt-3 text-2xl font-bold tracking-tight text-ink tabular-nums">{value}</p><p className="rz-card-sub mt-1 text-xs text-muted">{helper}</p></div>;
}

function Empty({ text = 'Tidak ada data yang sesuai.' }) {
  return <div className="px-5 py-12 text-center text-sm text-muted">{text}</div>;
}

export default function WakaKurikulumPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeModule = searchParams.get('module') || '';
  const [staffQrAction, setStaffQrAction] = useState('MASUK');
  const [staffQrSession, setStaffQrSession] = useState(null);
  const [staffQrSaving, setStaffQrSaving] = useState(false);
  const staffQrSavingLock = useRef(false);
  const attendanceRulesSavingLock = useRef(false);
  const [attendanceRulesSaving, setAttendanceRulesSaving] = useState(false);
  const scheduleSavingLock = useRef(false);
  const scheduleDeletingLock = useRef(false);
  const [scheduleDeleting, setScheduleDeleting] = useState(false);
  const [staffQrNow, setStaffQrNow] = useState(Date.now());
  const selected = useMemo(() => MODULES.find((item) => item.id === activeModule), [activeModule]);
  const { token, user } = useAuth();
  const { items: agenda, setItems: setAgenda, error: agendaError } = useSheetCollection('wakakur.agenda', token);
  const { items: attendanceConfig, setItems: setAttendanceConfig, error: attendanceConfigError } = useSheetCollection('presensi.config', token);
  const attendanceRules = attendanceConfig[0]?.rules || DEFAULT_ATTENDANCE_RULES;
  const setAttendanceRules = (updater) => {
    const existing = attendanceConfig[0] || {};
    const current = existing.rules || DEFAULT_ATTENDANCE_RULES;
    const next = typeof updater === 'function' ? updater(current) : updater;
    return setAttendanceConfig([{ ...existing, id: 'attendance-rules', rules: next, updatedAt: new Date().toISOString(), updatedBy: user?.fullName || user?.username || 'Waka Kurikulum' }]);
  };
  const [schedules, setSchedules] = useState([]);
  const [scheduleAssignments, setScheduleAssignments] = useState([]);
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const [scheduleSaving, setScheduleSaving] = useState(false);
  const [reportProgress, setReportProgress] = useState([]);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState('');
  const [day, setDay] = useState('Semua Hari');
  const [scheduleFormOpen, setScheduleFormOpen] = useState(false);
  const [scheduleEditModal, setScheduleEditModal] = useState(null);
  const [scheduleEditingId, setScheduleEditingId] = useState(null);
  const [scheduleForm, setScheduleForm] = useState({ day: 'Senin', start: '07:00', end: '08:30', assignmentId: '', room: '', type: 'Teori' });

  const [classFilter, setClassFilter] = useState('Semua Kelas');
  const [loadQuery, setLoadQuery] = useState('');
  const [progressQuery, setProgressQuery] = useState('');
  const [notice, setNotice] = useState('');
  const [calendarMonth, setCalendarMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [agendaForm, setAgendaForm] = useState({ date: new Date().toISOString().slice(0, 10), title: '', category: 'Rapat', description: '' });
  const staffQrSlot = Math.floor(staffQrNow / 15000);
  const staffQrValue = useMemo(() => staffQrSession ? JSON.stringify({
    app: 'TH-PRESENSI', sessionId: staffQrSession.sessionId, nonce: staffQrSession.nonce,
    target: 'GURU', action: staffQrSession.action, slot: staffQrSlot
  }) : '', [staffQrSession, staffQrSlot]);
  const staffQrRemaining = Math.max(1, Math.ceil(((staffQrSlot + 1) * 15000 - staffQrNow) / 1000));

  useEffect(() => {
    if (!staffQrSession) return undefined;
    const timer = window.setInterval(() => setStaffQrNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [staffQrSession]);

  useEffect(() => {
    let active = true;
    async function loadSchedules() {
      setScheduleLoading(true);
      try {
        const result = await api.listTeachingSchedules({}, token);
        if (!active) return;
        setScheduleAssignments(result.assignments || []);
        setSchedules((result.schedules || []).map((item) => ({
          id: item.scheduleId, assignmentId: item.assignmentId, day: item.day,
          start: item.startTime, end: item.endTime, room: item.room,
          type: item.learningType, className: item.className, subject: item.subjectName,
          teacher: item.teacherName
        })));
      } catch (error) {
        if (active) notify(error.message || 'Jadwal KBM gagal dimuat dari server.');
      } finally {
        if (active) setScheduleLoading(false);
      }
    }
    loadSchedules();
    return () => { active = false; };
  }, [token]);

  useEffect(() => {
    let active = true;
    setReportLoading(true);
    api.wakaKurReportProgress(token).then((result) => {
      if (active) setReportProgress(result.records || []);
    }).catch((error) => {
      if (active) setReportError(error.message || 'Monitoring e-Rapor gagal dimuat dari sistem.');
    }).finally(() => {
      if (active) setReportLoading(false);
    });
    return () => { active = false; };
  }, [token]);



  const teacherLoads = useMemo(() => {
    const rows = new Map();
    scheduleAssignments.forEach((assignment) => {
      const key = String(assignment.teacherId) + '|' + String(assignment.subjectId);
      if (!rows.has(key)) rows.set(key, { id: key, teacher: assignment.teacherName, subject: assignment.subjectName, major: (assignment.className || '').split('-')[1] || 'Umum', classes: new Set(), jp: 0, status: 'Perlu Konfirmasi' });
      const row = rows.get(key);
      if (assignment.className) row.classes.add(assignment.className);
      schedules.filter((item) => item.assignmentId === assignment.assignmentId).forEach((item) => {
        row.jp += Math.max(0, timeMinutes(item.end) - timeMinutes(item.start)) / 40;
      });
    });
    return [...rows.values()].map((row) => ({ ...row, classes: [...row.classes].join(', '), jp: Math.round(row.jp * 10) / 10, status: row.jp > 0 ? 'Terjadwal' : 'Perlu Konfirmasi' }));
  }, [scheduleAssignments, schedules]);
  const plannedJp = teacherLoads.reduce((total, item) => total + Number(item.jp || 0), 0);
  const unplannedAssignmentCount = scheduleAssignments.filter((assignment) =>
    !schedules.some((item) => String(item.assignmentId) === String(assignment.assignmentId))
  ).length;
  const scheduledAssignmentCount = Math.max(0, scheduleAssignments.length - unplannedAssignmentCount);
  const scheduleClassOptions = useMemo(() => [...new Set(
    scheduleAssignments.map((item) => String(item.className || '').trim()).filter(Boolean)
  )].sort((a, b) => a.localeCompare(b, 'id-ID', { numeric: true })), [scheduleAssignments]);
  const incompleteFinalizationCount = reportProgress.filter((item) =>
    item.subjectCount > 0 && Number(item.final || 0) < Number(item.subjectCount || 0)
  ).length;
  const classesReady = reportProgress.filter((item) => item.subjectCount > 0 && item.input === item.subjectCount).length;
  const finalProgress = reportProgress.length
    ? Math.round(reportProgress.reduce((total, item) => total + (item.subjectCount ? item.final / item.subjectCount : 0), 0) / reportProgress.length * 100)
    : 0;
  const filteredSchedule = useMemo(() => schedules.filter((item) =>
    (day === 'Semua Hari' || item.day === day) &&
    (classFilter === 'Semua Kelas' || item.className === classFilter)
  ), [schedules, day, classFilter]);
  const filteredLoads = useMemo(() => teacherLoads.filter((item) =>
    [item.teacher, item.subject, item.classes, item.major].join(' ').toLowerCase().includes(loadQuery.toLowerCase())
  ), [teacherLoads, loadQuery]);
  const filteredProgress = useMemo(() => reportProgress.filter((item) =>
    [item.className, item.teacher].join(' ').toLowerCase().includes(progressQuery.toLowerCase())
  ), [reportProgress, progressQuery]);

  function openModule(id) {
    const next = new URLSearchParams(searchParams);
    if (id) next.set('module', id);
    else next.delete('module');
    setSearchParams(next);
    setDay('Semua Hari');
    setClassFilter('Semua Kelas');
    setNotice('');
  }

  function notify(message) {
    setNotice(message);
    window.setTimeout(() => setNotice(''), 2800);
  }

  async function startStaffQrSession() {
    if (staffQrSavingLock.current || staffQrSession) return;
    const bytes = new Uint8Array(16);
    if (!globalThis.crypto?.getRandomValues) {
      notify('Perangkat tidak mendukung pembuat kunci QR yang aman.');
      return;
    }
    globalThis.crypto.getRandomValues(bytes);
    const nonce = Array.from(bytes).map((value) => value.toString(16).padStart(2, '0')).join('');
    const sessionId = 'STAFF-' + (globalThis.crypto.randomUUID?.() || nonce);
    const session = {
      id: sessionId, sessionId, nonce, target: 'GURU', action: staffQrAction,
      status: 'AKTIF', createdAt: new Date().toISOString(),
      expiresAt: Date.now() + (2 * 60 * 60 * 1000),
      createdBy: user?.userId || ''
    };
    staffQrSavingLock.current = true;
    setStaffQrSaving(true);
    try {
      await api.siakadRecordsSave('presensi.sessions', session, token);
      setStaffQrNow(Date.now());
      setStaffQrSession(session);
      notify('Sesi QR pegawai berhasil disimpan dan aktif selama 2 jam.');
    } catch (error) {
      notify(error.message || 'Sesi QR gagal disimpan.');
    } finally {
      staffQrSavingLock.current = false;
      setStaffQrSaving(false);
    }
  }

  async function endStaffQrSession() {
    if (!staffQrSession || staffQrSavingLock.current) return;
    staffQrSavingLock.current = true;
    setStaffQrSaving(true);
    try {
      await api.siakadRecordsSave('presensi.sessions', { ...staffQrSession, status: 'DITUTUP', closedAt: new Date().toISOString() }, token);
      setStaffQrSession(null);
      notify('Sesi QR pegawai diakhiri dan berhasil diperbarui.');
    } catch (error) {
      notify(error.message || 'Sesi QR belum dapat ditutup.');
    } finally {
      staffQrSavingLock.current = false;
      setStaffQrSaving(false);
    }
  }

  function scheduleView(item) {
    const assignment = scheduleAssignments.find((entry) => entry.assignmentId === item.assignmentId);
    return {
      ...item,
      className: assignment?.className || item.className || '',
      subject: assignment?.subjectName || item.subject || '',
      teacher: assignment?.teacherName || item.teacher || ''
    };
  }

  function openScheduleForm(item = null) {
    const record = item ? {
      day: item.day, start: item.start, end: item.end, assignmentId: item.assignmentId,
      room: item.room, type: item.type
    } : {
      day: 'Senin', start: '07:00', end: '08:30',
      assignmentId: scheduleAssignments[0]?.assignmentId || '', room: '', type: 'Teori'
    };
    setScheduleEditingId(item?.id || null);
    setScheduleForm(record);
    if (item) {
      const fields = SCHEDULE_EDIT_FIELDS.map((field) => field.name === 'assignmentId'
        ? { ...field, options: scheduleAssignments.map((entry) => ({ value: entry.assignmentId, label: [entry.className, entry.subjectName, entry.teacherName].filter(Boolean).join(' · ') })) }
        : field);
      setScheduleEditModal({ title: 'Edit Jadwal KBM & Bengkel', fields, record });
      setScheduleFormOpen(false);
    } else {
      setScheduleEditModal(null);
      setScheduleFormOpen(true);
    }
  }

  async function saveScheduleValues(values, editingId = null) {
    if (scheduleSavingLock.current) return 'Jadwal sedang disimpan.';
    const clean = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, String(value ?? '').trim()]));
    if (!clean.assignmentId || !clean.room || !clean.day || !clean.start || !clean.end) {
      return 'Pilih penugasan guru dan lengkapi hari, waktu, serta ruang.';
    }
    if (timeMinutes(clean.end) <= timeMinutes(clean.start)) return 'Jam selesai harus lebih besar daripada jam mulai.';
    const assignment = scheduleAssignments.find((entry) => entry.assignmentId === clean.assignmentId);
    if (!assignment) return 'Penugasan tidak ditemukan. Muat ulang data jadwal.';
    scheduleSavingLock.current = true;
    setScheduleSaving(true);
    try {
      const result = await api.saveTeachingSchedule({
        assignmentId: clean.assignmentId, day: clean.day, startTime: clean.start,
        endTime: clean.end, room: clean.room, learningType: clean.type
      }, editingId || null, token);
      const saved = result.schedule;
      const next = {
        id: saved.scheduleId, assignmentId: saved.assignmentId, day: saved.day,
        start: saved.startTime, end: saved.endTime, room: saved.room, type: saved.learningType,
        className: assignment.className, subject: assignment.subjectName, teacher: assignment.teacherName
      };
      setSchedules((current) => editingId
        ? current.map((item) => item.id === editingId ? next : item)
        : [next, ...current]);
      notify(editingId ? 'Jadwal berhasil diperbarui.' : 'Jadwal berhasil disimpan.');
      setScheduleEditModal(null);
      setScheduleFormOpen(false);
      setScheduleEditingId(null);
      return null;
    } catch (error) {
      return error.message || 'Jadwal gagal disimpan.';
    } finally {
      scheduleSavingLock.current = false;
      setScheduleSaving(false);
    }
  }

  async function saveSchedule(event) {
    event.preventDefault();
    const error = await saveScheduleValues(scheduleForm, null);
    if (error) notify(error);
  }

  async function submitScheduleEdit(values) {
    const error = await saveScheduleValues(values, scheduleEditingId);
    if (error) throw new Error(error);
  }

  async function deleteSchedule(item) {
    if (scheduleDeletingLock.current) return;
    scheduleDeletingLock.current = true;
    setScheduleDeleting(true);
    try {
      if (!window.confirm('Hapus jadwal ' + item.className + ' · ' + item.subject + '?')) return;
      await api.deleteTeachingSchedule(item.id, token);
      setSchedules((current) => current.filter((entry) => entry.id !== item.id));
      notify('Jadwal berhasil dihapus.');
    } catch (error) {
      notify(error.message || 'Jadwal gagal dihapus.');
    } finally {
      scheduleDeletingLock.current = false;
      setScheduleDeleting(false);
    }
  }

  async function saveAgenda(event) {
    event.preventDefault();
    if (!agendaForm.title.trim() || !agendaForm.date) return;
    const result = await setAgenda((current) => [{ ...agendaForm, id: 'K-' + String(Date.now()).slice(-5) }, ...current]);
    if (!result?.ok) return;
    setAgendaForm({ date: new Date().toISOString().slice(0, 10), title: '', category: 'Rapat', description: '' });
    notify('Agenda berhasil disimpan.');
  }

  function exportCsv(filename, rows) {
    if (!rows.length) { notify('Tidak ada data untuk diekspor.'); return; }
    const columns = Object.keys(rows[0]);
    const quote = (value) => '"' + String(value ?? '').replace(/"/g, '""') + '"';
    const csv = [columns.join(','), ...rows.map((row) => columns.map((key) => quote(row[key])).join(','))].join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
    notify('CSV berhasil diekspor.');
  }

  function renderDashboard() {
    return <div className="space-y-5">
      <section className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
        <StatCard label="Penugasan terjadwal" value={scheduleLoading ? '…' : `${scheduledAssignmentCount}/${scheduleAssignments.length}`} helper={scheduleLoading ? 'Mengambil penugasan aktif' : 'Penugasan aktif yang sudah memiliki jadwal KBM'} icon={CalendarDays}/>
        <StatCard label="Jam mengajar terjadwal" value={plannedJp + ' JP'} helper="Akumulasi jadwal yang berhasil disimpan" icon={Users} tone="violet"/>
        <StatCard label="Kelas lengkap input e-Rapor" value={classesReady + '/' + reportProgress.length} helper="Seluruh mapel sudah mulai diinput" icon={BookOpen} tone="emerald"/>
        <StatCard label="Progres finalisasi e-Rapor" value={finalProgress + '%'} helper="Rata-rata progres per kelas" icon={ShieldCheck} tone="amber"/>
      </section>
      <section className="grid gap-4 2xl:grid-cols-[1.2fr_1fr]">
        <div className="rounded-xl border border-line bg-white p-4 shadow-sm sm:p-5">
          <div className="flex items-center justify-between gap-2"><div><h2 className="text-sm font-bold text-ink">Progres e-Rapor per kelas</h2><p className="mt-1 text-xs text-muted">Jumlah mapel final dibandingkan total penugasan dari sistem</p></div></div>
          <div className="mt-4 space-y-3">{reportLoading ? <Empty text="Memuat progres e-Rapor dari sistem…"/> : reportProgress.slice(0,4).map((item) => { const percent = item.subjectCount ? Math.round(item.final / item.subjectCount * 100) : 0; return <div key={item.id}><div className="mb-1 flex justify-between gap-2 text-xs"><span className="font-semibold text-ink">{item.className}</span><span className="tabular-nums text-muted">{item.final}/{item.subjectCount} mapel final</span></div><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-600" style={{ width: percent + '%' }}/></div></div>; })}</div>
        </div>
        <div className="rounded-xl border border-line bg-white p-4 shadow-sm sm:p-5">
          <div className="flex items-center gap-2"><AlertCircleIcon/><h2 className="text-sm font-bold text-ink">Perlu tindak lanjut</h2></div>
          <div className="mt-4 space-y-3">
            <div className="flex w-full items-center gap-3 rounded-xl border border-line p-3"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-700"><Users size={17}/></span><span className="min-w-0 flex-1"><strong className="block text-xs text-ink">{scheduleLoading ? 'Memuat pembagian jam…' : `${unplannedAssignmentCount} pembagian jam belum terjadwal`}</strong><span className="mt-0.5 block text-xs text-muted">{scheduleLoading ? 'Mengambil penugasan dan jadwal dari sistem.' : unplannedAssignmentCount ? 'Periksa jadwal untuk penugasan yang belum memiliki jam KBM.' : 'Semua penugasan yang tersedia sudah memiliki jadwal KBM.'}</span></span></div>
            <div className="flex w-full items-center gap-3 rounded-xl border border-line p-3"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 text-rose-700"><BookOpen size={17}/></span><span className="min-w-0 flex-1"><strong className="block text-xs text-ink">{reportLoading ? 'Memuat progres finalisasi…' : reportError ? 'Progres e-Rapor belum tersedia' : `${incompleteFinalizationCount} kelas belum menyelesaikan finalisasi`}</strong><span className="mt-0.5 block text-xs text-muted">{reportLoading ? 'Mengambil status nilai dari sistem.' : reportError ? reportError : incompleteFinalizationCount ? 'Tinjau mapel yang belum final pada kelas terkait.' : 'Semua kelas dengan penugasan mapel sudah final.'}</span></span></div>
          </div>
        </div>
      </section>
      <section className="rounded-xl border border-line bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center justify-between gap-2"><div><h2 className="text-sm font-bold text-ink">Agenda akademik terdekat</h2><p className="mt-1 text-xs text-muted">Agenda dari sistem</p></div></div>
        <div className="grid gap-2 sm:grid-cols-2">{agenda.slice(0,4).map((item) => <div key={item.id} className="flex items-start gap-3 rounded-xl border border-line p-3"><span className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-lg bg-brand-50 text-brand-700"><strong className="text-sm leading-4">{new Date(item.date + 'T00:00:00').getDate()}</strong><small className="text-xs uppercase">{new Intl.DateTimeFormat('id-ID',{month:'short'}).format(new Date(item.date+'T00:00:00'))}</small></span><span className="min-w-0"><strong className="block text-xs text-ink">{item.title}</strong><small className="mt-1 block text-xs text-muted">{item.category} · {dateLabel(item.date)}</small></span></div>)}</div>
      </section>
    </div>;
  }

  function renderSchedule() {
    return <div className="space-y-4">
      <div><h2 className="text-base font-bold text-ink">Jadwal KBM & Bengkel</h2><p className="mt-1 text-xs text-muted">Pantau keterisian jadwal, ruang teori, laboratorium, dan bengkel.</p></div>
      <div className="rounded-xl border border-line bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row">
          <select value={day} onChange={(event) => setDay(event.target.value)} className="field-control form-select min-h-10 sm:w-44">{DAYS.map((x) => <option key={x}>{x}</option>)}</select>
          <select value={classFilter} onChange={(event) => setClassFilter(event.target.value)} className="field-control form-select min-h-10 sm:w-44"><option value="Semua Kelas">Semua Kelas</option>{scheduleClassOptions.map((className) => <option key={className} value={className}>{className}</option>)}</select>
          <button type="button" onClick={() => exportCsv('jadwal-kbm.csv', filteredSchedule.map((item) => ({ ...scheduleView(item), start: timeLabel(item.start), end: timeLabel(item.end) }))) } className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button>
          <button type="button" onClick={() => openScheduleForm()} className="button-primary min-h-10 gap-2" disabled={!scheduleAssignments.length}><Plus size={15}/>Tambah Jadwal</button>
        </div>
        {scheduleFormOpen && <form onSubmit={saveSchedule} className="mb-4 rounded-xl border border-brand-200 bg-brand-50/30 p-4">
          <div className="mb-3 flex items-center justify-between gap-2"><div><h3 className="text-sm font-bold text-ink">{scheduleEditingId ? 'Edit Jadwal KBM' : 'Tambah Jadwal KBM'}</h3><p className="mt-0.5 text-xs text-muted">Bentrok guru, kelas, dan ruang diperiksa otomatis.</p></div><button type="button" onClick={() => setScheduleFormOpen(false)} className="icon-button" aria-label="Tutup formulir"><X size={16}/></button></div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block"><span className="mb-1 block text-xs font-semibold text-muted">Hari</span><select value={scheduleForm.day} onChange={(e) => setScheduleForm((v) => ({...v,day:e.target.value}))} className="field-control form-select min-h-10">{DAYS.filter((x) => x !== 'Semua Hari').map((x) => <option key={x}>{x}</option>)}</select></label>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-muted">Jam mulai</span><input type="time" required value={scheduleForm.start} onChange={(e) => setScheduleForm((v) => ({...v,start:e.target.value}))} className="field-control min-h-10"/></label>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-muted">Jam selesai</span><input type="time" required value={scheduleForm.end} onChange={(e) => setScheduleForm((v) => ({...v,end:e.target.value}))} className="field-control min-h-10"/></label>
            <label className="block sm:col-span-2"><span className="mb-1 block text-xs font-semibold text-muted">Penugasan · kelas · mapel · guru</span><select required value={scheduleForm.assignmentId} onChange={(e) => setScheduleForm((v) => ({...v,assignmentId:e.target.value}))} className="field-control form-select min-h-10"><option value="">Pilih penugasan aktif</option>{scheduleAssignments.map((item) => <option key={item.assignmentId} value={item.assignmentId}>{[item.className,item.subjectName,item.teacherName].filter(Boolean).join(' · ')}</option>)}</select></label>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-muted">Ruang / Bengkel</span><input required value={scheduleForm.room} onChange={(e) => setScheduleForm((v) => ({...v,room:e.target.value}))} placeholder="Contoh: Lab RPL / Bengkel TKR" className="field-control min-h-10"/></label>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-muted">Jenis pembelajaran</span><select value={scheduleForm.type} onChange={(e) => setScheduleForm((v) => ({...v,type:e.target.value}))} className="field-control form-select min-h-10"><option>Teori</option><option>Praktik</option></select></label>
          </div>
          <div className="mt-3 flex flex-wrap justify-end gap-2"><button type="button" onClick={() => setScheduleFormOpen(false)} className="button-secondary min-h-10">Batal</button><button type="submit" className="button-primary min-h-10 gap-2" disabled={scheduleSaving}><CheckCircle2 size={15}/>{scheduleSaving ? 'Menyimpan…' : 'Simpan Jadwal'}</button></div>
        </form>}
        {scheduleLoading ? <div className="py-10 text-center text-sm text-muted">Memuat jadwal dari sistem…</div> : !scheduleAssignments.length ? <Empty text="Belum ada penugasan guru aktif pada tahun ajaran dan semester ini. Lengkapi Penugasan Guru terlebih dahulu."/> : <div className="overflow-x-auto"><table className="w-full min-w-[790px] text-left text-sm"><thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500"><tr>{['Hari / Waktu', 'Kelas', 'Mata Pelajaran', 'Guru', 'Lokasi', 'Jenis', 'Aksi'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{filteredSchedule.map((rawItem) => { const item = scheduleView(rawItem); return <tr key={item.id}><td className="px-4 py-3 whitespace-nowrap"><strong className="block text-xs text-ink">{item.day}</strong><span className="text-xs text-muted">{timeLabel(item.start)}–{timeLabel(item.end)}</span></td><td className="px-4 py-3 font-semibold text-ink">{item.className}</td><td className="px-4 py-3">{item.subject}</td><td className="px-4 py-3">{item.teacher}</td><td className="px-4 py-3">{item.room}</td><td className="px-4 py-3"><span className="rounded-full bg-slate-100 px-2 py-1 text-xs">{item.type}</span></td><td className="px-4 py-3"><div className="flex gap-1"><button type="button" onClick={() => openScheduleForm(item)} className="icon-button" aria-label="Edit jadwal"><Pencil size={15}/></button><button type="button" onClick={() => deleteSchedule(item)} disabled={scheduleDeleting} aria-busy={scheduleDeleting} className="icon-button text-rose-700 disabled:cursor-not-allowed disabled:opacity-50" aria-label="Hapus jadwal"><Trash2 size={15}/></button></div></td></tr>; })}</tbody></table>{!filteredSchedule.length && <Empty/>}</div>}
      </div>
    </div>;
  }

  function renderTeacherLoad() {
    return <div className="space-y-4">
      <div><h2 className="text-base font-bold text-ink">Pembagian Jam Mengajar</h2><p className="mt-1 text-xs text-muted">Ringkasan jam yang sudah tercantum pada Jadwal KBM aktif. Penugasan dasarnya berasal dari sistem.</p></div>
      <div className="overflow-hidden rounded-xl border border-line bg-white shadow-sm">
        <div className="flex flex-col gap-2 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
          <label className="relative min-w-0 flex-1"><Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={loadQuery} onChange={(event) => setLoadQuery(event.target.value)} className="field-control min-h-10 pl-9" placeholder="Cari nama guru, mapel, atau kelas..."/></label>
          <button type="button" onClick={() => exportCsv('pembagian-jam-mengajar.csv', filteredLoads)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button>
        </div>
        {scheduleLoading ? <Empty text="Memuat penugasan dan jadwal dari sistem…"/> : <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500"><tr>{['Nama guru','Mata pelajaran','Program','Kelas','JP terjadwal','Status'].map((x)=><th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{filteredLoads.map((item)=><tr key={item.id}><td className="px-4 py-3 font-semibold text-ink">{item.teacher}</td><td className="px-4 py-3">{item.subject}</td><td className="px-4 py-3">{item.major}</td><td className="px-4 py-3 text-xs">{item.classes}</td><td className="px-4 py-3 font-bold tabular-nums">{item.jp} JP</td><td className="px-4 py-3"><Status value={item.status}/></td></tr>)}</tbody></table>{!filteredLoads.length&&<Empty text="Belum ada jadwal yang terhubung dengan penugasan aktif."/>}</div>}
      </div>
    </div>;
  }

  function renderRapor() {
    return <div className="space-y-4">
      <div><h2 className="text-base font-bold text-ink">Monitoring e-Rapor</h2><p className="mt-1 text-xs text-muted">Pantau jumlah mapel yang sudah input, masih draft, dan sudah final per kelas.</p></div>
      <div className="rounded-xl border border-line bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row"><label className="relative min-w-0 flex-1"><Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={progressQuery} onChange={(event) => setProgressQuery(event.target.value)} className="field-control min-h-10 pl-9" placeholder="Cari kelas atau guru..."/></label><button type="button" onClick={() => exportCsv('monitoring-erapor.csv', filteredProgress)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button></div>
        <div className="space-y-3">{reportLoading ? <Empty text="Memuat progres e-Rapor dari sistem…"/> : filteredProgress.map((item) => { const percent = item.subjectCount ? Math.round(item.final / item.subjectCount * 100) : 0; return <div key={item.id} className="rounded-xl border border-line p-3"><div className="flex flex-wrap items-center justify-between gap-2"><div><strong className="text-sm text-ink">{item.className}</strong><p className="mt-0.5 text-xs text-muted">Wali kelas: {item.teacher || 'Belum ditetapkan'} · Pembaruan {dateLabel(item.lastUpdate)}</p></div><strong className="text-sm tabular-nums text-ink">{percent}% final</strong></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-600" style={{width:percent+'%'}}/></div><div className="mt-2 flex flex-wrap gap-2 text-xs text-muted"><span>{item.input}/{item.subjectCount} mapel mulai diinput</span><span>·</span><span>{item.draft} draft</span><span>·</span><span>{item.final} final</span></div></div>; })}{!reportLoading && !filteredProgress.length && <Empty text={reportError || 'Belum ada data penilaian pada periode aktif.'}/>}</div>
      </div>
    </div>;
  }

  function renderCalendar() {
    return <AcademicCalendar/>;
  }

  async function saveAttendanceRuleForm(event) {
    event.preventDefault();
    if (attendanceRulesSavingLock.current) return;
    const clean = {
      schoolStartTime: attendanceRules.schoolStartTime,
      lateToleranceMinutes: Number(attendanceRules.lateToleranceMinutes),
      schoolEndTime: attendanceRules.schoolEndTime,
      qrRotationSeconds: 15,
      pklGpsMaxAccuracy: Number(attendanceRules.pklGpsMaxAccuracy),
      defaultGeofenceRadius: Number(attendanceRules.defaultGeofenceRadius)
    };
    if (!Number.isFinite(clean.lateToleranceMinutes) || clean.lateToleranceMinutes < 0 || clean.lateToleranceMinutes > 120 ||
        !Number.isFinite(clean.pklGpsMaxAccuracy) || clean.pklGpsMaxAccuracy < 10 || clean.pklGpsMaxAccuracy > 500 ||
        !Number.isFinite(clean.defaultGeofenceRadius) || clean.defaultGeofenceRadius < 20 || clean.defaultGeofenceRadius > 1000) {
      notify('Periksa kembali angka toleransi, akurasi GPS, dan radius lokasi.');
      return;
    }
    attendanceRulesSavingLock.current = true;
    setAttendanceRulesSaving(true);
    try {
      const result = await setAttendanceRules({ ...clean, qrRotationSeconds: 15 });
      if (!result?.ok) return;
      notify('Aturan presensi berhasil disimpan.');
    } finally {
      attendanceRulesSavingLock.current = false;
      setAttendanceRulesSaving(false);
    }
  }

  function renderAttendanceRules() {
    return <div className="space-y-4">
      <div><h2 className="text-base font-bold text-ink">Aturan Presensi Sekolah</h2><p className="mt-1 text-xs text-muted">Waka Kurikulum mengatur jam acuan dan batas toleransi. Aturan ikut disisipkan ke QR preview yang baru diterbitkan.</p></div>
      <form onSubmit={saveAttendanceRuleForm} className="rounded-xl border border-line bg-white p-4 shadow-sm sm:p-5">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <label className="block"><span className="form-label">Jam masuk sekolah</span><input type="time" required value={attendanceRules.schoolStartTime} onChange={(event) => setAttendanceRules((current) => ({ ...current, schoolStartTime: event.target.value }))} className="field-control"/></label>
          <label className="block"><span className="form-label">Toleransi keterlambatan (menit)</span><input type="number" min="0" max="120" required value={attendanceRules.lateToleranceMinutes} onChange={(event) => setAttendanceRules((current) => ({ ...current, lateToleranceMinutes: event.target.value }))} className="field-control"/></label>
          <label className="block"><span className="form-label">Jam pulang sekolah</span><input type="time" required value={attendanceRules.schoolEndTime} onChange={(event) => setAttendanceRules((current) => ({ ...current, schoolEndTime: event.target.value }))} className="field-control"/></label>
          <label className="block"><span className="form-label">Maksimal akurasi GPS PKL (meter)</span><input type="number" min="10" max="500" required value={attendanceRules.pklGpsMaxAccuracy} onChange={(event) => setAttendanceRules((current) => ({ ...current, pklGpsMaxAccuracy: event.target.value }))} className="field-control"/></label>
          <label className="block"><span className="form-label">Radius default mitra PKL (meter)</span><input type="number" min="20" max="1000" required value={attendanceRules.defaultGeofenceRadius} onChange={(event) => setAttendanceRules((current) => ({ ...current, defaultGeofenceRadius: event.target.value }))} className="field-control"/></label>
          <div className="rounded-xl bg-canvas p-3"><p className="text-xs font-semibold uppercase text-muted">Rotasi QR</p><p className="mt-1 text-lg font-bold text-ink">15 detik</p><p className="text-xs text-muted">Rotasi dan kedaluwarsa diperiksa server.</p></div>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-xl text-xs leading-5 text-muted">Penentuan terlambat: waktu scan melewati jam masuk ditambah toleransi. Contoh 07.00 + toleransi 10 menit, status terlambat mulai 07.11.</p>
          <button type="submit" disabled={attendanceRulesSaving} className="button-primary min-h-10 disabled:opacity-50">{attendanceRulesSaving ? 'Menyimpan…' : 'Simpan Aturan'}</button>
        </div>
        <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-800">Aturan presensi disimpan pada sistem dan digunakan lintas perangkat.</p>
      </form>
    </div>;
  }

  function renderStaffQr() {
    return <div className="space-y-4">
      <div><h2 className="text-base font-bold text-ink">QR Presensi Guru & Pegawai</h2><p className="mt-1 text-xs text-muted">Waka Kurikulum menampilkan satu QR dinamis untuk presensi masuk atau pulang. Guru dan pegawai memindai dari akun masing-masing.</p></div>
      <div className="grid gap-4 xl:grid-cols-2">
        <section className="rounded-xl border border-line bg-white p-4 shadow-sm sm:p-5">
          <h3 className="text-sm font-bold text-ink">Atur sesi presensi</h3>
          <p className="mt-1 text-xs leading-5 text-muted">QR ini khusus guru dan seluruh pegawai sekolah. Presensi siswa dan PKL tidak menggunakan QR pegawai.</p>
          <label className="mt-4 block"><span className="mb-1 block text-xs font-semibold text-muted">Jenis presensi</span><select value={staffQrAction} onChange={(event) => setStaffQrAction(event.target.value)} className="field-control form-select min-h-10" disabled={Boolean(staffQrSession) || staffQrSaving}><option value="MASUK">Masuk</option><option value="PULANG">Pulang</option></select></label>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={startStaffQrSession} disabled={Boolean(staffQrSession) || staffQrSaving} className="button-primary min-h-10 gap-2 disabled:opacity-50"><QrCode size={15}/>{staffQrSaving && !staffQrSession ? 'Menerbitkan QR…' : 'Tampilkan QR dinamis'}</button>
            <button type="button" onClick={endStaffQrSession} disabled={!staffQrSession || staffQrSaving} className="button-secondary min-h-10 disabled:opacity-50">{staffQrSaving && staffQrSession ? 'Mengakhiri sesi…' : 'Akhiri sesi'}</button>
          </div>
          <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-muted"><strong className="text-ink">Cara menggunakan</strong><ol className="mt-1 list-decimal space-y-1 pl-4"><li>Waka Kurikulum membuka QR ini di layar sekolah.</li><li>Guru atau pegawai login dari HP masing-masing.</li><li>Buka menu Presensi Online, pindai QR, lalu verifikasi.</li></ol></div>
          <p className="mt-3 text-xs leading-5 text-muted">Sesi QR, masa aktif, dan validasi presensi diproses oleh server GAS dan sistem.</p>
        </section>
        <section className="flex min-h-[360px] flex-col items-center justify-center rounded-xl border border-line bg-white p-5 text-center shadow-sm">
          {staffQrSession ? <>
            <div className="mb-3 flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700"><Fingerprint size={13}/>QR PRESENSI PEGAWAI AKTIF</div>
            <div className="rounded-xl border border-slate-100 bg-white p-4 shadow-sm"><QRCodeSVG value={staffQrValue} size={240} level="M" title="QR dinamis presensi guru dan pegawai"/></div>
            <p className="mt-4 text-sm font-bold text-ink">Presensi {staffQrSession.action === 'MASUK' ? 'Masuk' : 'Pulang'} Guru & Pegawai</p>
            <p className="mt-1 text-xs text-muted">Kode diperbarui otomatis dalam <strong className="tabular-nums text-brand-700">{staffQrRemaining} detik</strong>.</p>
          </> : <>
            <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-blue-50 text-brand-700"><QrCode size={26}/></div>
            <p className="mt-3 text-sm font-bold text-ink">Belum ada QR aktif</p>
            <p className="mt-1 max-w-xs text-xs leading-5 text-muted">Pilih Masuk atau Pulang, lalu tampilkan QR untuk digunakan oleh guru dan pegawai.</p>
          </>}
        </section>
      </div>
    </div>;
  }

  return <div className="mx-auto w-full max-w-7xl space-y-5">
    <header><h1 className="text-xl font-bold tracking-tight text-ink">{selected?.title || 'Ringkasan Kurikulum'}</h1></header>
    <div className="rounded-xl border border-line bg-white px-4 py-3 text-xs leading-5 text-muted"><strong className="text-ink">Koneksi data:</strong> Jadwal, pembagian jam terjadwal, progres e-Rapor, agenda, dan aturan presensi tersedia.</div>
    {notice && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 size={16}/>{notice}</div>}
    {[agendaError,attendanceConfigError,reportError].filter(Boolean).length>0&&<div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">{[agendaError,attendanceConfigError,reportError].filter(Boolean).join(' · ')}</div>}
    {!selected ? renderDashboard() : <section>{activeModule === 'jadwal' && renderSchedule()}{activeModule === 'beban' && renderTeacherLoad()}{activeModule === 'erapor' && renderRapor()}{activeModule === 'kalender' && renderCalendar()}{activeModule === 'presensi' && renderStaffQr()}{activeModule === 'aturan' && renderAttendanceRules()}</section>}
    {scheduleEditModal && <Modal
      key={'schedule-edit-' + scheduleEditingId}
      title={scheduleEditModal.title}
      description="Perbarui jadwal berdasarkan penugasan aktif. Bentrok guru, kelas, dan ruang diperiksa server."
      fields={scheduleEditModal.fields}
      record={scheduleEditModal.record}
      onClose={() => { setScheduleEditModal(null); setScheduleEditingId(null); }}
      onSubmit={submitScheduleEdit}
      submitLabel="Simpan Perubahan"
    />}

  </div>;
}

function AlertCircleIcon() {
  return <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700"><ShieldCheck size={17}/></span>;
}
