import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Modal from '../components/Modal.jsx';
import AcademicCalendar from '../components/AcademicCalendar.jsx';
import { QRCodeSVG } from 'qrcode.react';
import { readAttendancePreviewStore, saveAttendanceRules } from '../utils/attendancePreviewStore.js';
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

const SCHEDULES = [
  { id: 'J-001', day: 'Senin', start: '07.00', end: '08.30', className: 'X-RPL.1', subject: 'Informatika', teacher: 'Ratna Sari', room: 'Lab RPL', type: 'Teori' },
  { id: 'J-002', day: 'Senin', start: '08.30', end: '10.00', className: 'X-TKR.1', subject: 'Dasar-dasar Otomotif', teacher: 'Dedi Kurniawan', room: 'Bengkel TKR', type: 'Praktik' },
  { id: 'J-003', day: 'Senin', start: '10.15', end: '11.45', className: 'XI-RPL.1', subject: 'Pemrograman Web', teacher: 'Asep Hidayat', room: 'Lab RPL', type: 'Praktik' },
  { id: 'J-004', day: 'Selasa', start: '07.00', end: '08.30', className: 'X-TPM.1', subject: 'Dasar Teknik Mesin', teacher: 'Budi Santoso', room: 'Bengkel TPM', type: 'Praktik' },
  { id: 'J-005', day: 'Selasa', start: '08.30', end: '10.00', className: 'X-RPL.1', subject: 'Matematika', teacher: 'Ratna Sari', room: 'Ruang  X-RPL.1', type: 'Teori' },
  { id: 'J-006', day: 'Rabu', start: '07.00', end: '08.30', className: 'XI-TKR.1', subject: 'Pemeliharaan Mesin', teacher: 'Dedi Kurniawan', room: 'Bengkel TKR', type: 'Praktik' },
  { id: 'J-007', day: 'Rabu', start: '08.30', end: '10.00', className: 'XII-TPM.1', subject: 'Teknik Pemesinan', teacher: 'Budi Santoso', room: 'Bengkel TPM', type: 'Praktik' },
  { id: 'J-008', day: 'Kamis', start: '07.00', end: '08.30', className: 'X-TKR.1', subject: 'Matematika', teacher: 'Ratna Sari', room: 'Ruang X-TKR.1', type: 'Teori' },
  { id: 'J-009', day: 'Kamis', start: '08.30', end: '10.00', className: 'XI-RPL.1', subject: 'Basis Data', teacher: 'Asep Hidayat', room: 'Lab RPL', type: 'Praktik' },
  { id: 'J-010', day: 'Jumat', start: '07.00', end: '08.30', className: 'X-RPL.1', subject: 'Bahasa Indonesia', teacher: 'Siti Nurhaliza', room: 'Ruang X-RPL.1', type: 'Teori' },
  { id: 'J-011', day: 'Jumat', start: '08.30', end: '10.00', className: 'XII-TKR.1', subject: 'Sistem Kelistrikan', teacher: 'Dedi Kurniawan', room: 'Bengkel TKR', type: 'Praktik' }
];

const TEACHER_LOADS = [
  { id: 'T-001', teacher: 'Ratna Sari', subject: 'Matematika', major: 'Umum', classes: 'X-RPL.1, X-TKR.1', jp: 26, status: 'Terjadwal' },
  { id: 'T-002', teacher: 'Asep Hidayat', subject: 'Produktif RPL', major: 'RPL', classes: 'XI-RPL.1, XII-RPL.1', jp: 28, status: 'Terjadwal' },
  { id: 'T-003', teacher: 'Dedi Kurniawan', subject: 'Produktif TKR', major: 'TKR', classes: 'X-TKR.1, XI-TKR.1', jp: 30, status: 'Terjadwal' },
  { id: 'T-004', teacher: 'Budi Santoso', subject: 'Produktif TPM', major: 'TPM', classes: 'X-TPM.1, XII-TPM.1', jp: 24, status: 'Terjadwal' },
  { id: 'T-005', teacher: 'Siti Nurhaliza', subject: 'Bahasa Indonesia', major: 'Umum', classes: 'X-RPL.1, XI-RPL.1, XII-TPM.1', jp: 22, status: 'Perlu Konfirmasi' },
  { id: 'T-006', teacher: 'Rina Puspitasari', subject: 'Bahasa Inggris', major: 'Umum', classes: 'X-TKR.1, XI-TKR.1', jp: 20, status: 'Terjadwal' },
  { id: 'T-007', teacher: 'Agus Setiawan', subject: 'Projek Kreatif', major: 'Lintas Jurusan', classes: 'XI-RPL.1, XI-TKR.1', jp: 16, status: 'Perlu Konfirmasi' }
];

const RAPOR_PROGRESS = [
  { id: 'R-001', className: 'X-RPL.1', subjectCount: 14, input: 12, draft: 2, final: 10, teacher: 'Asep Hidayat', lastUpdate: '2026-12-20' },
  { id: 'R-002', className: 'X-TKR.1', subjectCount: 14, input: 10, draft: 3, final: 7, teacher: 'Dedi Kurniawan', lastUpdate: '2026-12-20' },
  { id: 'R-003', className: 'X-TPM.1', subjectCount: 14, input: 14, draft: 0, final: 14, teacher: 'Budi Santoso', lastUpdate: '2026-12-21' },
  { id: 'R-004', className: 'XI-RPL.1', subjectCount: 16, input: 13, draft: 2, final: 11, teacher: 'Asep Hidayat', lastUpdate: '2026-12-21' },
  { id: 'R-005', className: 'XI-TKR.1', subjectCount: 16, input: 11, draft: 4, final: 7, teacher: 'Dedi Kurniawan', lastUpdate: '2026-12-19' },
  { id: 'R-006', className: 'XII-TPM.1', subjectCount: 16, input: 16, draft: 0, final: 16, teacher: 'Budi Santoso', lastUpdate: '2026-12-21' }
];

const AGENDA = [
  { id: 'K-001', date: '2026-12-22', title: 'Batas pengumpulan nilai semester', category: 'Penilaian', description: 'Pengingat penyelesaian input dan pemeriksaan nilai oleh guru mata pelajaran.' },
  { id: 'K-002', date: '2026-12-23', title: 'Rapat evaluasi pembelajaran', category: 'Rapat', description: 'Evaluasi pelaksanaan pembelajaran dan tindak lanjut akhir semester.' },
  { id: 'K-003', date: '2026-12-24', title: 'Pemeriksaan finalisasi e-Rapor', category: 'e-Rapor', description: 'Pemeriksaan kelengkapan data sebelum rapor dicetak.' },
  { id: 'K-004', date: '2026-12-28', title: 'Pembagian rapor', category: 'Kegiatan Sekolah', description: 'Pelaksanaan pembagian hasil belajar semester.' }
];

const TEACHING_SCHEDULE_STORAGE_KEY = 'siakad.waka-kurikulum.schedule.preview.v1';

function readTeachingSchedulePreview() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(TEACHING_SCHEDULE_STORAGE_KEY) || 'null');
    return {
      schedules: Array.isArray(saved?.schedules) ? saved.schedules : SCHEDULES,
      teacherLoads: Array.isArray(saved?.teacherLoads) ? saved.teacherLoads : TEACHER_LOADS
    };
  } catch {
    return { schedules: SCHEDULES, teacherLoads: TEACHER_LOADS };
  }
}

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
const CLASSES = ['Semua Kelas', 'X-RPL.1', 'X-TKR.1', 'X-TPM.1', 'XI-RPL.1', 'XI-TKR.1', 'XII-TPM.1'];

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
  const tone = value === 'Terjadwal' || value === 'Final' ? 'bg-emerald-50 text-emerald-700' :
    value === 'Perlu Konfirmasi' || value === 'Draft' ? 'bg-amber-50 text-amber-700' :
    value === 'Terlaksana' ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-600';
  return <span className={'inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ' + tone}>{value}</span>;
}

function StatCard({ label, value, helper, icon: Icon, tone = 'blue' }) {
  const tones = { blue: 'bg-blue-50 text-blue-700', violet: 'bg-violet-50 text-violet-700', emerald: 'bg-emerald-50 text-emerald-700', amber: 'bg-amber-50 text-amber-700' };
  return <div className="rounded-2xl border border-line bg-white p-4 shadow-sm"><div className="flex items-start justify-between gap-3"><p className="text-xs font-medium text-muted">{label}</p><span className={'rounded-xl p-2 ' + tones[tone]}><Icon size={17}/></span></div><p className="mt-3 text-2xl font-bold tracking-tight text-ink tabular-nums">{value}</p><p className="mt-1 text-xs text-muted">{helper}</p></div>;
}

function Empty({ text = 'Tidak ada data yang sesuai.' }) {
  return <div className="px-5 py-12 text-center text-sm text-muted">{text}</div>;
}

export default function WakaKurikulumPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeModule = searchParams.get('module') || '';
  const [staffQrAction, setStaffQrAction] = useState('MASUK');
  const [staffQrSession, setStaffQrSession] = useState(null);
  const [staffQrNow, setStaffQrNow] = useState(Date.now());
  const [attendanceRules, setAttendanceRules] = useState(() => readAttendancePreviewStore().rules);
  const selected = useMemo(() => MODULES.find((item) => item.id === activeModule), [activeModule]);
  const { token } = useAuth();
  const [schedules, setSchedules] = useState([]);
  const [scheduleAssignments, setScheduleAssignments] = useState([]);
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const [scheduleSaving, setScheduleSaving] = useState(false);
  const [teacherLoads, setTeacherLoads] = useState(() => readTeachingSchedulePreview().teacherLoads);
  const [day, setDay] = useState('Semua Hari');
  const [scheduleFormOpen, setScheduleFormOpen] = useState(false);
  const [scheduleEditModal, setScheduleEditModal] = useState(null);
  const [scheduleEditingId, setScheduleEditingId] = useState(null);
  const [scheduleForm, setScheduleForm] = useState({ day: 'Senin', start: '07:00', end: '08:30', assignmentId: '', room: '', type: 'Teori' });
  const [loadFormOpen, setLoadFormOpen] = useState(false);
  const [loadEditModal, setLoadEditModal] = useState(null);
  const [loadEditingId, setLoadEditingId] = useState(null);
  const [loadForm, setLoadForm] = useState({ teacher: '', subject: '', major: 'Umum', classes: '', jp: 0, status: 'Terjadwal' });
  const [classFilter, setClassFilter] = useState('Semua Kelas');
  const [loadQuery, setLoadQuery] = useState('');
  const [progressQuery, setProgressQuery] = useState('');
  const [agenda, setAgenda] = useState(AGENDA);
  const [notice, setNotice] = useState('');
  const [calendarMonth, setCalendarMonth] = useState('2026-12');
  const [agendaForm, setAgendaForm] = useState({ date: '2026-12-29', title: '', category: 'Rapat', description: '' });
  const staffQrSlot = Math.floor(staffQrNow / 15000);
  const staffQrValue = useMemo(() => staffQrSession ? JSON.stringify({
    app: 'TH-PRESENSI-PREVIEW', sessionId: staffQrSession.sessionId, nonce: staffQrSession.nonce,
    target: 'GURU', action: staffQrSession.action, slot: staffQrSlot,
    attendanceRules: staffQrSession.attendanceRules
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



  const plannedJp = teacherLoads.reduce((total, item) => total + Number(item.jp || 0), 0);
  const classesReady = RAPOR_PROGRESS.filter((item) => item.input === item.subjectCount).length;
  const finalProgress = Math.round(RAPOR_PROGRESS.reduce((total, item) => total + item.final / item.subjectCount, 0) / RAPOR_PROGRESS.length * 100);
  const filteredSchedule = useMemo(() => schedules.filter((item) =>
    (day === 'Semua Hari' || item.day === day) &&
    (classFilter === 'Semua Kelas' || item.className === classFilter)
  ), [schedules, day, classFilter]);
  const filteredLoads = useMemo(() => teacherLoads.filter((item) =>
    [item.teacher, item.subject, item.classes, item.major].join(' ').toLowerCase().includes(loadQuery.toLowerCase())
  ), [teacherLoads, loadQuery]);
  const filteredProgress = useMemo(() => RAPOR_PROGRESS.filter((item) =>
    [item.className, item.teacher].join(' ').toLowerCase().includes(progressQuery.toLowerCase())
  ), [progressQuery]);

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

  function startStaffQrSession() {
    const bytes = new Uint8Array(12);
    if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes);
    const nonce = globalThis.crypto?.getRandomValues
      ? Array.from(bytes).map((value) => value.toString(16).padStart(2, '0')).join('')
      : Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
    setStaffQrNow(Date.now());
    setStaffQrSession({
      sessionId: 'STAFF-' + (globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2)),
      nonce, action: staffQrAction, attendanceRules: { ...attendanceRules }
    });
    notify('QR dinamis presensi pegawai ditampilkan. Kode berganti setiap 15 detik.');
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
    const clean = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, String(value ?? '').trim()]));
    if (!clean.assignmentId || !clean.room || !clean.day || !clean.start || !clean.end) {
      return 'Pilih penugasan guru dan lengkapi hari, waktu, serta ruang.';
    }
    if (timeMinutes(clean.end) <= timeMinutes(clean.start)) return 'Jam selesai harus lebih besar daripada jam mulai.';
    const assignment = scheduleAssignments.find((entry) => entry.assignmentId === clean.assignmentId);
    if (!assignment) return 'Penugasan tidak ditemukan. Muat ulang data jadwal.';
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
      notify(editingId ? 'Jadwal berhasil diperbarui di Google Sheets.' : 'Jadwal berhasil disimpan ke Google Sheets.');
      setScheduleEditModal(null);
      setScheduleFormOpen(false);
      setScheduleEditingId(null);
      return null;
    } catch (error) {
      return error.message || 'Jadwal gagal disimpan.';
    } finally {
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
    if (!window.confirm('Hapus jadwal ' + item.className + ' · ' + item.subject + '?')) return;
    try {
      await api.deleteTeachingSchedule(item.id, token);
      setSchedules((current) => current.filter((entry) => entry.id !== item.id));
      notify('Jadwal berhasil dihapus dari Google Sheets.');
    } catch (error) {
      notify(error.message || 'Jadwal gagal dihapus.');
    }
  }

  function openLoadForm(item = null) {
    const record = item ? { ...item } : { teacher: '', subject: '', major: 'Umum', classes: '', jp: 0, status: 'Terjadwal' };
    setLoadEditingId(item?.id || null);
    setLoadForm(record);
    if (item) {
      setLoadEditModal({ title: 'Edit Pembagian Jam Mengajar', fields: LOAD_EDIT_FIELDS, record });
      setLoadFormOpen(false);
    } else {
      setLoadEditModal(null);
      setLoadFormOpen(true);
    }
  }

  function saveLoadValues(values, editingId = null) {
    const clean = { ...values, teacher: String(values.teacher || '').trim(), subject: String(values.subject || '').trim(), major: String(values.major || '').trim(), classes: String(values.classes || '').trim(), jp: Number(values.jp) };
    if (!clean.teacher || !clean.subject || !clean.classes || !Number.isFinite(clean.jp) || clean.jp <= 0) {
      return 'Lengkapi guru, mata pelajaran, kelas, dan jumlah JP.';
    }
    const duplicate = teacherLoads.some((item) => item.id !== editingId && item.teacher.toLowerCase() === clean.teacher.toLowerCase() && item.subject.toLowerCase() === clean.subject.toLowerCase() && item.classes.toLowerCase() === clean.classes.toLowerCase());
    if (duplicate) return 'Pembagian untuk guru, mapel, dan kelas tersebut sudah ada.';
    if (editingId) {
      setTeacherLoads((current) => current.map((item) => item.id === editingId ? { ...item, ...clean } : item));
      notify('Pembagian jam mengajar diperbarui pada simulasi preview.');
      setLoadEditModal(null);
    } else {
      setTeacherLoads((current) => [{ ...clean, id: 'T-' + String(Date.now()).slice(-5) }, ...current]);
      notify('Pembagian jam mengajar ditambahkan pada simulasi preview.');
      setLoadFormOpen(false);
    }
    setLoadEditingId(null);
    return null;
  }

  function saveLoad(event) {
    event.preventDefault();
    const error = saveLoadValues(loadForm, null);
    if (error) notify(error);
  }

  async function submitLoadEdit(values) {
    const error = saveLoadValues(values, loadEditingId);
    if (error) throw new Error(error);
  }

  function deleteLoad(item) {
    if (!window.confirm('Hapus pembagian jam mengajar ' + item.teacher + ' · ' + item.subject + '?')) return;
    setTeacherLoads((current) => current.filter((entry) => entry.id !== item.id));
    notify('Pembagian jam mengajar dihapus dari simulasi preview.');
  }

  function saveAgenda(event) {
    event.preventDefault();
    if (!agendaForm.title.trim() || !agendaForm.date) return;
    setAgenda((current) => [{ ...agendaForm, id: 'K-' + String(Date.now()).slice(-5) }, ...current]);
    setAgendaForm({ date: '2026-12-29', title: '', category: 'Rapat', description: '' });
    notify('Agenda ditambahkan pada simulasi preview.');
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
    notify('CSV dibuat dari data simulasi.');
  }

  function renderDashboard() {
    return <div className="space-y-5">
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Jadwal terisi" value="92%" helper="Slot KBM contoh" icon={CalendarDays}/>
        <StatCard label="Jam mengajar terjadwal" value={plannedJp + ' JP'} helper="Akumulasi data guru contoh" icon={Users} tone="violet"/>
        <StatCard label="Kelas lengkap input e-Rapor" value={classesReady + '/' + RAPOR_PROGRESS.length} helper="Seluruh mapel sudah mulai diinput" icon={BookOpen} tone="emerald"/>
        <StatCard label="Progres finalisasi e-Rapor" value={finalProgress + '%'} helper="Rata-rata progres per kelas" icon={ShieldCheck} tone="amber"/>
      </section>
      <section className="grid gap-4 xl:grid-cols-[1.2fr_1fr]">
        <div className="rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
          <div className="flex items-center justify-between gap-2"><div><h2 className="text-sm font-bold text-ink">Progres e-Rapor per kelas</h2><p className="mt-1 text-xs text-muted">Jumlah mapel yang sudah final dibandingkan total mapel · data simulasi</p></div><button type="button" onClick={() => openModule('erapor')} className="text-xs font-semibold text-brand-700">Lihat detail <ChevronRight size={14} className="inline"/></button></div>
          <div className="mt-4 space-y-3">{RAPOR_PROGRESS.slice(0,4).map((item) => { const percent = Math.round(item.final / item.subjectCount * 100); return <div key={item.id}><div className="mb-1 flex justify-between gap-2 text-xs"><span className="font-semibold text-ink">{item.className}</span><span className="tabular-nums text-muted">{item.final}/{item.subjectCount} mapel final</span></div><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-600" style={{ width: percent + '%' }}/></div></div>; })}</div>
        </div>
        <div className="rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
          <div className="flex items-center gap-2"><AlertCircleIcon/><h2 className="text-sm font-bold text-ink">Perlu tindak lanjut</h2></div>
          <div className="mt-4 space-y-3">
            <button type="button" onClick={() => openModule('beban')} className="flex w-full items-center gap-3 rounded-xl border border-line p-3 text-left hover:bg-slate-50"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-700"><Users size={17}/></span><span className="min-w-0 flex-1"><strong className="block text-xs text-ink">2 pembagian jam perlu konfirmasi</strong><span className="mt-0.5 block text-[11px] text-muted">Pastikan jadwal mengajar sudah sesuai.</span></span><ChevronRight size={15}/></button>
            <button type="button" onClick={() => openModule('erapor')} className="flex w-full items-center gap-3 rounded-xl border border-line p-3 text-left hover:bg-slate-50"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 text-rose-700"><BookOpen size={17}/></span><span className="min-w-0 flex-1"><strong className="block text-xs text-ink">4 kelas belum menyelesaikan finalisasi</strong><span className="mt-0.5 block text-[11px] text-muted">Tinjau progres mapel dan wali kelas.</span></span><ChevronRight size={15}/></button>
          </div>
        </div>
      </section>
      <section className="rounded-2xl border border-line bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center justify-between gap-2"><div><h2 className="text-sm font-bold text-ink">Agenda akademik terdekat</h2><p className="mt-1 text-xs text-muted">Agenda contoh pada preview</p></div><button type="button" onClick={() => openModule('kalender')} className="text-xs font-semibold text-brand-700">Buka kalender <ChevronRight size={14} className="inline"/></button></div>
        <div className="grid gap-2 sm:grid-cols-2">{agenda.slice(0,4).map((item) => <div key={item.id} className="flex items-start gap-3 rounded-xl border border-line p-3"><span className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-lg bg-brand-50 text-brand-700"><strong className="text-sm leading-4">{new Date(item.date + 'T00:00:00').getDate()}</strong><small className="text-[9px] uppercase">{new Intl.DateTimeFormat('id-ID',{month:'short'}).format(new Date(item.date+'T00:00:00'))}</small></span><span className="min-w-0"><strong className="block text-xs text-ink">{item.title}</strong><small className="mt-1 block text-[11px] text-muted">{item.category} · {dateLabel(item.date)}</small></span></div>)}</div>
      </section>
    </div>;
  }

  function renderSchedule() {
    return <div className="space-y-4">
      <div><h2 className="text-base font-bold text-ink">Jadwal KBM & Bengkel</h2><p className="mt-1 text-xs text-muted">Pantau keterisian jadwal, ruang teori, laboratorium, dan bengkel.</p></div>
      <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row">
          <select value={day} onChange={(event) => setDay(event.target.value)} className="field-control min-h-10 sm:w-44">{DAYS.map((x) => <option key={x}>{x}</option>)}</select>
          <select value={classFilter} onChange={(event) => setClassFilter(event.target.value)} className="field-control min-h-10 sm:w-44">{CLASSES.map((x) => <option key={x}>{x}</option>)}</select>
          <button type="button" onClick={() => exportCsv('jadwal-kbm-preview.csv', filteredSchedule)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button>
          <button type="button" onClick={() => openScheduleForm()} className="button-primary min-h-10 gap-2"><Plus size={15}/>Tambah Jadwal</button>
        </div>
        {scheduleFormOpen && <form onSubmit={saveSchedule} className="mb-4 rounded-xl border border-brand-200 bg-brand-50/30 p-4">
          <div className="mb-3 flex items-center justify-between gap-2"><div><h3 className="text-sm font-bold text-ink">{scheduleEditingId ? 'Edit Jadwal KBM' : 'Tambah Jadwal KBM'}</h3><p className="mt-0.5 text-[11px] text-muted">Bentrok guru, kelas, dan ruang diperiksa otomatis.</p></div><button type="button" onClick={() => setScheduleFormOpen(false)} className="icon-button" aria-label="Tutup formulir"><X size={16}/></button></div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block"><span className="mb-1 block text-xs font-semibold text-muted">Hari</span><select value={scheduleForm.day} onChange={(e) => setScheduleForm((v) => ({...v,day:e.target.value}))} className="field-control min-h-10">{DAYS.filter((x) => x !== 'Semua Hari').map((x) => <option key={x}>{x}</option>)}</select></label>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-muted">Jam mulai</span><input type="time" required value={scheduleForm.start} onChange={(e) => setScheduleForm((v) => ({...v,start:e.target.value}))} className="field-control min-h-10"/></label>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-muted">Jam selesai</span><input type="time" required value={scheduleForm.end} onChange={(e) => setScheduleForm((v) => ({...v,end:e.target.value}))} className="field-control min-h-10"/></label>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-muted">Kelas</span><input required value={scheduleForm.className} onChange={(e) => setScheduleForm((v) => ({...v,className:e.target.value}))} placeholder="Contoh: X-RPL.1" className="field-control min-h-10"/></label>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-muted">Mata pelajaran</span><input required value={scheduleForm.subject} onChange={(e) => setScheduleForm((v) => ({...v,subject:e.target.value}))} placeholder="Nama mata pelajaran" className="field-control min-h-10"/></label>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-muted">Guru pengampu</span><input required list="waka-teacher-list" value={scheduleForm.teacher} onChange={(e) => setScheduleForm((v) => ({...v,teacher:e.target.value}))} placeholder="Pilih / ketik nama guru" className="field-control min-h-10"/><datalist id="waka-teacher-list">{[...new Set(teacherLoads.map((item) => item.teacher))].map((name) => <option key={name} value={name}/>)}</datalist></label>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-muted">Ruang / Bengkel</span><input required value={scheduleForm.room} onChange={(e) => setScheduleForm((v) => ({...v,room:e.target.value}))} placeholder="Contoh: Lab RPL / Bengkel TKR" className="field-control min-h-10"/></label>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-muted">Jenis pembelajaran</span><select value={scheduleForm.type} onChange={(e) => setScheduleForm((v) => ({...v,type:e.target.value}))} className="field-control min-h-10"><option>Teori</option><option>Praktik</option></select></label>
          </div>
          <div className="mt-3 flex flex-wrap justify-end gap-2"><button type="button" onClick={() => setScheduleFormOpen(false)} className="button-secondary min-h-10">Batal</button><button type="submit" className="button-primary min-h-10 gap-2"><CheckCircle2 size={15}/>Simpan Jadwal</button></div>
        </form>}
        <div className="overflow-x-auto"><table className="w-full min-w-[790px] text-left text-sm"><thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{['Hari / Waktu', 'Kelas', 'Mata Pelajaran', 'Guru', 'Lokasi', 'Jenis', 'Aksi'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{filteredSchedule.map((item) => <tr key={item.id}><td className="px-4 py-3 whitespace-nowrap"><strong className="block text-xs text-ink">{item.day}</strong><span className="text-[11px] text-muted">{timeLabel(item.start)}–{timeLabel(item.end)}</span></td><td className="px-4 py-3 font-semibold text-ink">{item.className}</td><td className="px-4 py-3">{item.subject}</td><td className="px-4 py-3">{item.teacher}</td><td className="px-4 py-3">{item.room}</td><td className="px-4 py-3"><span className="rounded-full bg-slate-100 px-2 py-1 text-[11px]">{item.type}</span></td><td className="px-4 py-3"><div className="flex gap-1"><button type="button" onClick={() => openScheduleForm(item)} className="icon-button" aria-label="Edit jadwal"><Pencil size={15}/></button><button type="button" onClick={() => deleteSchedule(item)} className="icon-button text-rose-700" aria-label="Hapus jadwal"><Trash2 size={15}/></button></div></td></tr>)}</tbody></table>{!filteredSchedule.length && <Empty/>}</div>
      </div>
    </div>;
  }

  function renderTeacherLoad() {
    return <div className="space-y-4">
      <div><h2 className="text-base font-bold text-ink">Pembagian Jam Mengajar</h2><p className="mt-1 text-xs text-muted">Ringkasan jam terjadwal dan sebaran kelas per guru. Angka bukan batas beban kerja resmi.</p></div>
      <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row"><label className="relative min-w-0 flex-1"><Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={loadQuery} onChange={(event) => setLoadQuery(event.target.value)} className="field-control min-h-10 pl-9" placeholder="Cari nama guru, mapel, atau kelas..."/></label><button type="button" onClick={() => exportCsv('pembagian-jam-mengajar-preview.csv', filteredLoads)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button><button type="button" onClick={() => openLoadForm()} className="button-primary min-h-10 gap-2"><Plus size={15}/>Tambah Pembagian</button></div>
        {loadFormOpen && <form onSubmit={saveLoad} className="mb-4 rounded-xl border border-brand-200 bg-brand-50/30 p-4">
          <div className="mb-3 flex items-center justify-between gap-2"><div><h3 className="text-sm font-bold text-ink">{loadEditingId ? 'Edit Pembagian Jam' : 'Tambah Pembagian Jam Mengajar'}</h3><p className="mt-0.5 text-[11px] text-muted">Isi guru, mapel, kelas, dan jumlah JP sesuai pembagian kurikulum.</p></div><button type="button" onClick={() => setLoadFormOpen(false)} className="icon-button" aria-label="Tutup formulir"><X size={16}/></button></div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block"><span className="mb-1 block text-xs font-semibold text-muted">Nama guru</span><input required list="waka-load-teachers" value={loadForm.teacher} onChange={(e) => setLoadForm((v) => ({...v,teacher:e.target.value}))} placeholder="Pilih / ketik nama guru" className="field-control min-h-10"/><datalist id="waka-load-teachers">{[...new Set(teacherLoads.map((item) => item.teacher))].map((name) => <option key={name} value={name}/>)}</datalist></label>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-muted">Mata pelajaran</span><input required value={loadForm.subject} onChange={(e) => setLoadForm((v) => ({...v,subject:e.target.value}))} placeholder="Nama mata pelajaran" className="field-control min-h-10"/></label>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-muted">Kelompok / Program</span><select value={loadForm.major} onChange={(e) => setLoadForm((v) => ({...v,major:e.target.value}))} className="field-control min-h-10"><option>Umum</option><option>RPL</option><option>TKR</option><option>TPM</option><option>Lintas Jurusan</option></select></label>
            <label className="block sm:col-span-2"><span className="mb-1 block text-xs font-semibold text-muted">Kelas yang diampu</span><input required value={loadForm.classes} onChange={(e) => setLoadForm((v) => ({...v,classes:e.target.value}))} placeholder="Contoh: X-RPL.1, XI-RPL.1" className="field-control min-h-10"/></label>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-muted">Jumlah JP</span><input required type="number" min="1" max="48" value={loadForm.jp} onChange={(e) => setLoadForm((v) => ({...v,jp:e.target.value}))} className="field-control min-h-10"/></label>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-muted">Status pembagian</span><select value={loadForm.status} onChange={(e) => setLoadForm((v) => ({...v,status:e.target.value}))} className="field-control min-h-10"><option>Terjadwal</option><option>Perlu Konfirmasi</option></select></label>
          </div>
          <div className="mt-3 flex flex-wrap justify-end gap-2"><button type="button" onClick={() => setLoadFormOpen(false)} className="button-secondary min-h-10">Batal</button><button type="submit" className="button-primary min-h-10 gap-2"><CheckCircle2 size={15}/>Simpan Pembagian</button></div>
        </form>}
        <div className="overflow-x-auto"><table className="w-full min-w-[790px] text-left text-sm"><thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{['Nama guru', 'Mata pelajaran', 'Kelompok', 'Kelas', 'Total JP', 'Status', 'Aksi'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{filteredLoads.map((item) => <tr key={item.id}><td className="px-4 py-3 font-semibold text-ink">{item.teacher}</td><td className="px-4 py-3">{item.subject}</td><td className="px-4 py-3">{item.major}</td><td className="px-4 py-3 text-xs">{item.classes}</td><td className="px-4 py-3 font-bold tabular-nums">{item.jp} JP</td><td className="px-4 py-3"><Status value={item.status}/></td><td className="px-4 py-3"><div className="flex gap-1"><button type="button" onClick={() => openLoadForm(item)} className="icon-button" aria-label="Edit pembagian"><Pencil size={15}/></button><button type="button" onClick={() => deleteLoad(item)} className="icon-button text-rose-700" aria-label="Hapus pembagian"><Trash2 size={15}/></button></div></td></tr>)}</tbody></table>{!filteredLoads.length && <Empty/>}</div>
      </div>
    </div>;
  }

  function renderRapor() {
    return <div className="space-y-4">
      <div><h2 className="text-base font-bold text-ink">Monitoring e-Rapor</h2><p className="mt-1 text-xs text-muted">Pantau jumlah mapel yang sudah input, masih draft, dan sudah final per kelas.</p></div>
      <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row"><label className="relative min-w-0 flex-1"><Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={progressQuery} onChange={(event) => setProgressQuery(event.target.value)} className="field-control min-h-10 pl-9" placeholder="Cari kelas atau guru..."/></label><button type="button" onClick={() => exportCsv('monitoring-erapor-preview.csv', filteredProgress)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button></div>
        <div className="space-y-3">{filteredProgress.map((item) => { const percent = Math.round(item.final / item.subjectCount * 100); return <div key={item.id} className="rounded-xl border border-line p-3"><div className="flex flex-wrap items-center justify-between gap-2"><div><strong className="text-sm text-ink">{item.className}</strong><p className="mt-0.5 text-[11px] text-muted">Koordinator contoh: {item.teacher} · Pembaruan {dateLabel(item.lastUpdate)}</p></div><strong className="text-sm tabular-nums text-ink">{percent}% final</strong></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-600" style={{width:percent+'%'}}/></div><div className="mt-2 flex flex-wrap gap-2 text-[11px] text-muted"><span>{item.input}/{item.subjectCount} mapel mulai diinput</span><span>·</span><span>{item.draft} draft</span><span>·</span><span>{item.final} final</span></div></div>; })}{!filteredProgress.length && <Empty/>}</div>
      </div>
    </div>;
  }

  function renderCalendar() {
    return <AcademicCalendar/>;
  }

  function saveAttendanceRuleForm(event) {
    event.preventDefault();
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
    const saved = saveAttendanceRules(clean, 'Waka Kurikulum');
    setAttendanceRules(saved);
    notify('Aturan presensi tersimpan pada preview browser ini.');
  }

  function renderAttendanceRules() {
    return <div className="space-y-4">
      <div><h2 className="text-base font-bold text-ink">Aturan Presensi Sekolah</h2><p className="mt-1 text-xs text-muted">Waka Kurikulum mengatur jam acuan dan batas toleransi. Aturan ikut disisipkan ke QR preview yang baru diterbitkan.</p></div>
      <form onSubmit={saveAttendanceRuleForm} className="rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <label className="block"><span className="form-label">Jam masuk sekolah</span><input type="time" required value={attendanceRules.schoolStartTime} onChange={(event) => setAttendanceRules((current) => ({ ...current, schoolStartTime: event.target.value }))} className="field-control"/></label>
          <label className="block"><span className="form-label">Toleransi keterlambatan (menit)</span><input type="number" min="0" max="120" required value={attendanceRules.lateToleranceMinutes} onChange={(event) => setAttendanceRules((current) => ({ ...current, lateToleranceMinutes: event.target.value }))} className="field-control"/></label>
          <label className="block"><span className="form-label">Jam pulang sekolah</span><input type="time" required value={attendanceRules.schoolEndTime} onChange={(event) => setAttendanceRules((current) => ({ ...current, schoolEndTime: event.target.value }))} className="field-control"/></label>
          <label className="block"><span className="form-label">Maksimal akurasi GPS PKL (meter)</span><input type="number" min="10" max="500" required value={attendanceRules.pklGpsMaxAccuracy} onChange={(event) => setAttendanceRules((current) => ({ ...current, pklGpsMaxAccuracy: event.target.value }))} className="field-control"/></label>
          <label className="block"><span className="form-label">Radius default mitra PKL (meter)</span><input type="number" min="20" max="1000" required value={attendanceRules.defaultGeofenceRadius} onChange={(event) => setAttendanceRules((current) => ({ ...current, defaultGeofenceRadius: event.target.value }))} className="field-control"/></label>
          <div className="rounded-xl bg-canvas p-3"><p className="text-[10px] font-semibold uppercase text-muted">Rotasi QR</p><p className="mt-1 text-lg font-bold text-ink">15 detik</p><p className="text-[10px] text-muted">Tetap selama preview ini.</p></div>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-xl text-[10px] leading-5 text-muted">Penentuan terlambat: waktu scan melewati jam masuk ditambah toleransi. Contoh 07.00 + toleransi 10 menit, status terlambat mulai 07.11.</p>
          <button type="submit" className="button-primary min-h-10">Simpan Aturan</button>
        </div>
        <p className="mt-3 rounded-lg bg-amber-50 p-3 text-[10px] leading-5 text-amber-800">Aturan masih disimpan pada browser preview. Untuk berlaku pada semua perangkat dan menjadi dasar resmi presensi, aturan harus dipindahkan ke Google Sheets dan divalidasi oleh GAS.</p>
      </form>
    </div>;
  }

  function renderStaffQr() {
    return <div className="space-y-4">
      <div><h2 className="text-base font-bold text-ink">QR Presensi Guru & Pegawai</h2><p className="mt-1 text-xs text-muted">Waka Kurikulum menampilkan satu QR dinamis untuk presensi masuk atau pulang. Guru dan pegawai memindai dari akun masing-masing.</p></div>
      <div className="grid gap-4 xl:grid-cols-2">
        <section className="rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
          <h3 className="text-sm font-bold text-ink">Atur sesi presensi</h3>
          <p className="mt-1 text-xs leading-5 text-muted">QR ini khusus guru dan seluruh pegawai sekolah. Presensi siswa dan PKL tidak menggunakan QR pegawai.</p>
          <label className="mt-4 block"><span className="mb-1 block text-xs font-semibold text-muted">Jenis presensi</span><select value={staffQrAction} onChange={(event) => setStaffQrAction(event.target.value)} className="field-control min-h-10" disabled={Boolean(staffQrSession)}><option value="MASUK">Masuk</option><option value="PULANG">Pulang</option></select></label>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={startStaffQrSession} disabled={Boolean(staffQrSession)} className="button-primary min-h-10 gap-2 disabled:opacity-50"><QrCode size={15}/>Tampilkan QR dinamis</button>
            <button type="button" onClick={() => { setStaffQrSession(null); notify('Sesi QR pegawai diakhiri.'); }} disabled={!staffQrSession} className="button-secondary min-h-10 disabled:opacity-50">Akhiri sesi</button>
          </div>
          <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-muted"><strong className="text-ink">Cara menggunakan</strong><ol className="mt-1 list-decimal space-y-1 pl-4"><li>Waka Kurikulum membuka QR ini di layar sekolah.</li><li>Guru atau pegawai login dari HP masing-masing.</li><li>Buka menu Presensi Online, pindai QR, lalu verifikasi.</li></ol></div>
          <p className="mt-3 text-[10px] leading-5 text-amber-700">Mode preview: token dan riwayat belum disimpan ke Google Sheets. Validasi tanda tangan dan anti-duplikasi harus dilakukan oleh server GAS sebelum digunakan resmi.</p>
        </section>
        <section className="flex min-h-[360px] flex-col items-center justify-center rounded-2xl border border-line bg-white p-5 text-center shadow-sm">
          {staffQrSession ? <>
            <div className="mb-3 flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-[10px] font-semibold text-emerald-700"><Fingerprint size={13}/>QR PRESENSI PEGAWAI AKTIF</div>
            <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm"><QRCodeSVG value={staffQrValue} size={240} level="M" title="QR dinamis presensi guru dan pegawai"/></div>
            <p className="mt-4 text-sm font-bold text-ink">Presensi {staffQrSession.action === 'MASUK' ? 'Masuk' : 'Pulang'} Guru & Pegawai</p>
            <p className="mt-1 text-xs text-muted">Kode diperbarui otomatis dalam <strong className="tabular-nums text-brand-700">{staffQrRemaining} detik</strong>.</p>
          </> : <>
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-brand-700"><QrCode size={26}/></div>
            <p className="mt-3 text-sm font-bold text-ink">Belum ada QR aktif</p>
            <p className="mt-1 max-w-xs text-xs leading-5 text-muted">Pilih Masuk atau Pulang, lalu tampilkan QR untuk digunakan oleh guru dan pegawai.</p>
          </>}
        </section>
      </div>
    </div>;
  }

  return <div className="mx-auto w-full max-w-7xl space-y-5">
    <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><h1 className="text-2xl font-bold tracking-tight text-ink">{selected?.title || 'Ringkasan Kurikulum'}</h1></div>{selected && <button type="button" onClick={() => openModule('')} className="button-secondary min-h-10 self-start">Kembali ke ringkasan</button>}</header>
    <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900"><strong>Mode preview.</strong> Jadwal, jam mengajar, progres, dan agenda menggunakan data contoh. Belum membaca atau mengubah Google Sheets.</div>
    {notice && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 size={16}/>{notice}</div>}
    {!selected ? renderDashboard() : <section>{activeModule === 'jadwal' && renderSchedule()}{activeModule === 'beban' && renderTeacherLoad()}{activeModule === 'erapor' && renderRapor()}{activeModule === 'kalender' && renderCalendar()}{activeModule === 'presensi' && renderStaffQr()}{activeModule === 'aturan' && renderAttendanceRules()}</section>}
    {scheduleEditModal && <Modal
      key={'schedule-edit-' + scheduleEditingId}
      title={scheduleEditModal.title}
      description="Perbarui hari, waktu, kelas, mapel, guru, dan ruang. Sistem akan memeriksa bentrok jadwal."
      fields={scheduleEditModal.fields}
      record={scheduleEditModal.record}
      onClose={() => { setScheduleEditModal(null); setScheduleEditingId(null); }}
      onSubmit={submitScheduleEdit}
      submitLabel="Simpan Perubahan"
    />}
    {loadEditModal && <Modal
      key={'load-edit-' + loadEditingId}
      title={loadEditModal.title}
      description="Perbarui penugasan guru, mata pelajaran, kelas, dan jumlah jam pelajaran."
      fields={loadEditModal.fields}
      record={loadEditModal.record}
      onClose={() => { setLoadEditModal(null); setLoadEditingId(null); }}
      onSubmit={submitLoadEdit}
      submitLabel="Simpan Perubahan"
    />}
  </div>;
}

function AlertCircleIcon() {
  return <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700"><ShieldCheck size={17}/></span>;
}
