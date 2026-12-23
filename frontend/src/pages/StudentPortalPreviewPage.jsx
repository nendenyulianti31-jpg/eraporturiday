import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../AuthContext.jsx';
import {
  Bell, BookOpen, CalendarDays, CheckCircle2, ChevronRight, Clock3,
  CreditCard, FileText, GraduationCap, MapPin, ShieldCheck, TrendingUp,
  UserRound, Wallet, ClipboardList, Download, Send
} from 'lucide-react';
import { readLearningPreviewStore, saveLearningSubmission, learningPreviewUpdateEvent } from '../utils/learningPreviewStore.js';
import AcademicCalendarMini from '../components/AcademicCalendarMini.jsx';

const PKL_JOURNAL_STORAGE_KEY = 'siakad.student.pkl-journal.preview.v1';

function readStudentPklJournal() {
  try {
    const rows = JSON.parse(window.localStorage.getItem(PKL_JOURNAL_STORAGE_KEY) || '[]');
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

const navItems = [
  { id: 'ringkasan', label: 'Ringkasan', icon: GraduationCap },
  { id: 'profil', label: 'Profil Saya', icon: UserRound },
  { id: 'jadwal', label: 'Jadwal Pelajaran', icon: CalendarDays },
  { id: 'materi-tugas', label: 'Materi & Tugas', icon: ClipboardList },
  { id: 'kehadiran', label: 'Kehadiran', icon: ShieldCheck },
  { id: 'nilai', label: 'Nilai & Rapor', icon: BookOpen },
  { id: 'pembayaran', label: 'Tagihan & Pembayaran', icon: Wallet },
  { id: 'pengumuman', label: 'Pengumuman', icon: Bell }
];

const weekDays = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];

const timetable = {
  Senin: [
    ['07.00–08.30', 'Pemrograman Dasar', 'Lab Komputer 1', 'Bu Rina'],
    ['08.30–10.00', 'Bahasa Indonesia', 'Ruang X-RPL.1', 'Pak Dedi'],
    ['10.15–11.45', 'Informatika', 'Lab Komputer 1', 'Pak Arif'],
    ['12.30–14.00', 'Pendidikan Pancasila', 'Ruang X-RPL.1', 'Bu Sari']
  ],
  Selasa: [
    ['07.00–08.30', 'Matematika', 'Ruang X-RPL.1', 'Pak Budi'],
    ['08.30–10.00', 'Dasar-Dasar Kejuruan', 'Lab Komputer 2', 'Bu Rina'],
    ['10.15–11.45', 'Bahasa Inggris', 'Ruang X-RPL.1', 'Bu Maya'],
    ['12.30–14.00', 'PJOK', 'Lapangan', 'Pak Andi']
  ],
  Rabu: [
    ['07.00–08.30', 'Pemrograman Dasar', 'Lab Komputer 1', 'Bu Rina'],
    ['08.30–10.00', 'Sejarah', 'Ruang X-RPL.1', 'Pak Dedi'],
    ['10.15–11.45', 'Seni Budaya', 'Ruang X-RPL.1', 'Bu Sari'],
    ['12.30–14.00', 'Dasar-Dasar Kejuruan', 'Lab Komputer 2', 'Bu Rina']
  ],
  Kamis: [
    ['07.00–08.30', 'Matematika', 'Ruang X-RPL.1', 'Pak Budi'],
    ['08.30–10.00', 'Pendidikan Agama', 'Ruang X-RPL.1', 'Ust. Rahmat'],
    ['10.15–11.45', 'Bahasa Inggris', 'Ruang X-RPL.1', 'Bu Maya'],
    ['12.30–14.00', 'Projek Kreatif', 'Lab Komputer 1', 'Pak Arif']
  ],
  Jumat: [
    ['07.00–08.00', 'Pembiasaan & Literasi', 'Lapangan', 'Wali Kelas'],
    ['08.00–09.30', 'Dasar-Dasar Kejuruan', 'Lab Komputer 2', 'Bu Rina'],
    ['09.45–11.15', 'Bahasa Indonesia', 'Ruang X-RPL.1', 'Pak Dedi']
  ]
};

const grades = [
  { subject: 'Matematika', score: 88, status: 'Tuntas' },
  { subject: 'Bahasa Indonesia', score: 86, status: 'Tuntas' },
  { subject: 'Bahasa Inggris', score: 84, status: 'Tuntas' },
  { subject: 'Pemrograman Dasar', score: 92, status: 'Tuntas' },
  { subject: 'Dasar-Dasar Kejuruan', score: 89, status: 'Tuntas' },
  { subject: 'Pendidikan Pancasila', score: 85, status: 'Tuntas' }
];

const announcements = [
  {
    id: 1,
    category: 'Akademik',
    date: '22 Desember 2026',
    title: 'Pengingat pengumpulan tugas projek',
    summary: 'Pastikan seluruh berkas projek sudah dikumpulkan melalui guru mata pelajaran.',
    detail: 'Pengumpulan projek akhir semester dilakukan melalui guru mata pelajaran masing-masing. Periksa kembali nama file dan kelengkapan tugas sebelum dikirim. Siswa yang mengalami kendala dapat menghubungi guru pengampu.'
  },
  {
    id: 2,
    category: 'Kesiswaan',
    date: '19 Desember 2026',
    title: 'Informasi kegiatan Jumat Bersih',
    summary: 'Setiap kelas membawa perlengkapan kebersihan sesuai pembagian wali kelas.',
    detail: 'Kegiatan Jumat Bersih dilaksanakan bersama di lingkungan sekolah. Ketua kelas diminta mengoordinasikan perlengkapan dan pembagian area bersama wali kelas.'
  },
  {
    id: 3,
    category: 'Sekolah',
    date: '16 Desember 2026',
    title: 'Pembaruan kalender akademik',
    summary: 'Periksa agenda sekolah dan tanggal penting pada kalender akademik.',
    detail: 'Kalender akademik dapat berubah mengikuti kebijakan sekolah dan dinas pendidikan. Gunakan informasi kalender pada aplikasi sebagai rujukan terbaru dan perhatikan pengumuman perubahan.'
  }
];

const payments = [
  { name: 'SPP Desember 2026', due: '10 Desember 2026', amount: 'Rp150.000', status: 'Lunas' },
  { name: 'Kegiatan Semester', due: '20 Desember 2026', amount: 'Rp75.000', status: 'Menunggu verifikasi' },
  { name: 'SPP Januari 2027', due: '10 Januari 2027', amount: 'Rp150.000', status: 'Belum dibayar' }
];

function SectionTitle({ eyebrow, title, description, action }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-700">{eyebrow}</p>}
        <h2 className="mt-1 text-xl font-bold tracking-tight text-ink">{title}</h2>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}

function SummaryCard({ label, value, note, icon: Icon, tone = 'blue' }) {
  const tones = {
    blue: 'bg-blue-50 text-blue-700',
    green: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    violet: 'bg-violet-50 text-violet-700'
  };
  return (
    <div className="rounded-2xl border border-line bg-white p-4 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted">{label}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-ink">{value}</p>
          <p className="mt-1 text-xs text-muted">{note}</p>
        </div>
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tones[tone] || tones.blue}`}>
          <Icon size={19} />
        </span>
      </div>
    </div>
  );
}

function DataRow({ label, value }) {
  return (
    <div className="flex flex-col gap-1 border-b border-line py-3 last:border-0 sm:flex-row sm:items-center sm:justify-between">
      <span className="text-sm text-muted">{label}</span>
      <span className="text-sm font-semibold text-ink sm:text-right">{value}</span>
    </div>
  );
}

export default function StudentPortalPreviewPage() {
  const { user } = useAuth();
  const accountRoles = Array.isArray(user?.roles) ? user.roles : [];
  const isAdminPreview = accountRoles.includes('ADMIN');
  const studentName = user?.fullName || user?.name || user?.username || 'Peserta Didik';
  const studentClass = user?.className || user?.class || user?.kelas || 'Kelas belum ditetapkan';
  const studentNis = user?.nis || user?.NIS || 'Belum diisi';
  const studentNisn = user?.nisn || user?.NISN || 'Belum diisi';
  const studentBirthInfo = [user?.birthPlace || user?.birthplace, user?.birthDate || user?.tanggalLahir].filter(Boolean).join(', ') || 'Belum diisi';
  const studentGender = ['P', 'PEREMPUAN', 'F', 'FEMALE'].includes(String(user?.gender || '').toUpperCase()) ? 'Perempuan'
    : ['L', 'LAKI-LAKI', 'M', 'MALE'].includes(String(user?.gender || '').toUpperCase()) ? 'Laki-laki' : 'Belum diisi';
  const studentProgram = user?.jurusanName || user?.programKeahlian || user?.majorName || 'Belum ditetapkan';
  const homeroomTeacher = user?.homeroomTeacherName || user?.waliKelasName || 'Belum ditetapkan';
  const activeStatus = user?.isActive === false ? 'Tidak aktif' : 'Aktif';
  const classLevel = String(studentClass).toUpperCase().match(/(^|[^A-Z])(XII|XI|X)([^A-Z]|$)/)?.[2] || '';
  const visibleNavItems = classLevel === 'XII'
    ? [...navItems, { id: 'jurnal-pkl', label: 'Jurnal Harian PKL', icon: ClipboardList }]
    : navItems;
  const phaseLabel = user?.fase || (classLevel === 'X' ? 'E' : classLevel ? 'F' : 'Belum ditetapkan');
  const [activeSection, setActiveSection] = useState('ringkasan');
  const [selectedDay, setSelectedDay] = useState('Senin');
  const [selectedAnnouncement, setSelectedAnnouncement] = useState(null);
  const [showPaymentDetails, setShowPaymentDetails] = useState(false);
  const [learningStore, setLearningStore] = useState(() => readLearningPreviewStore());
  const [pklJournalEntries, setPklJournalEntries] = useState(() => readStudentPklJournal());
  const [pklJournalForm, setPklJournalForm] = useState({ date: new Date().toLocaleDateString('en-CA'), activity: '', competency: '', hours: '8', reflection: '' });
  const [pklJournalNotice, setPklJournalNotice] = useState('');
  const [pklJournalError, setPklJournalError] = useState('');
  const [learningAnswers, setLearningAnswers] = useState({});
  const [learningMessage, setLearningMessage] = useState('');
  const [learningError, setLearningError] = useState('');
  const currentNav = visibleNavItems.find((item) => item.id === activeSection) || visibleNavItems[0];
  const schedule = useMemo(() => timetable[selectedDay] || [], [selectedDay]);
  const displaySchedule = useMemo(() => schedule.map(([time, subject, room, teacher]) => [time, subject, room.replace('X-RPL.1', studentClass), teacher]), [schedule, studentClass]);
  const average = useMemo(() => (grades.reduce((sum, item) => sum + item.score, 0) / grades.length).toFixed(1), []);
  const studentLearningItems = useMemo(() => {
    const classId = String(user?.classId || '');
    const className = String(studentClass || '').trim().toLocaleLowerCase('id-ID');
    if (!classId && (!className || className === 'kelas belum ditetapkan')) return [];
    return learningStore.items.filter((item) => {
      if (item.status !== 'PUBLISHED') return false;
      if (classId && item.classId) return String(item.classId) === classId;
      return className && String(item.className || '').trim().toLocaleLowerCase('id-ID') === className;
    });
  }, [learningStore.items, user?.classId, studentClass]);
  const studentIdentity = String(user?.studentId || user?.userId || user?.username || '').toLowerCase();
  const studentPklJournal = useMemo(() => pklJournalEntries
    .filter((item) => String(item.studentIdentity || '').toLowerCase() === studentIdentity)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.createdAt).localeCompare(String(a.createdAt))), [pklJournalEntries, studentIdentity]);
  const studentSubmissions = useMemo(() => learningStore.submissions.filter((item) =>
    String(item.studentId || item.username || '').toLowerCase() === studentIdentity
  ), [learningStore.submissions, studentIdentity]);

  useEffect(() => {
    try {
      window.localStorage.setItem(PKL_JOURNAL_STORAGE_KEY, JSON.stringify(pklJournalEntries));
    } catch {
      setPklJournalError('Jurnal belum dapat disimpan pada penyimpanan browser ini.');
    }
  }, [pklJournalEntries]);

  useEffect(() => {
    const refresh = () => setLearningStore(readLearningPreviewStore());
    const eventName = learningPreviewUpdateEvent();
    refresh();
    window.addEventListener(eventName, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(eventName, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  function submitLearningAnswer(event, item) {
    event.preventDefault();
    const answer = String(learningAnswers[item.id] || '').trim();
    if (answer.length < 3) {
      setLearningError('Jawaban minimal 3 karakter.');
      setLearningMessage('');
      return;
    }
    try {
      saveLearningSubmission({
        itemId: item.id,
        studentId: user?.studentId || user?.userId || '',
        username: user?.username || '',
        studentName,
        classId: user?.classId || '',
        className: studentClass,
        answer
      });
      setLearningStore(readLearningPreviewStore());
      setLearningError('');
      setLearningMessage('Jawaban tugas berhasil dikirim pada preview.');
    } catch (failure) {
      setLearningError(failure.message || 'Jawaban belum dapat disimpan.');
      setLearningMessage('');
    }
  }

  const renderLearning = () => (
    <div className="space-y-4">
      <SectionTitle eyebrow="Pembelajaran" title="Materi & Tugas" description="Materi dan tugas dari guru sesuai kelas Anda." />
      {learningError && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">{learningError}</div>}
      {learningMessage && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">{learningMessage}</div>}
      {!studentLearningItems.length ? (
        <section className="rounded-2xl border border-line bg-white p-6 text-center shadow-card">
          <ClipboardList size={28} className="mx-auto text-slate-300" />
          <p className="mt-3 text-sm font-semibold text-ink">Belum ada materi atau tugas</p>
          <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-muted">
            {studentClass === 'Kelas belum ditetapkan'
              ? 'Kelas pada akun siswa belum terhubung. Periksa penempatan kelas melalui Tata Usaha.'
              : 'Materi dan tugas untuk ' + studentClass + ' akan muncul setelah guru membagikannya.'}
          </p>
        </section>
      ) : (
        <div className="space-y-3">
          {studentLearningItems.map((item) => {
            const submission = studentSubmissions.find((entry) => entry.itemId === item.id);
            const overdue = item.type === 'TUGAS' && item.dueDate && item.dueDate < new Date().toISOString().slice(0, 10);
            return (
              <section key={item.id} className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={'rounded-full px-2.5 py-1 text-[10px] font-bold ' + (item.type === 'TUGAS' ? 'bg-amber-50 text-amber-800' : 'bg-blue-50 text-blue-800')}>{item.type === 'TUGAS' ? 'TUGAS' : 'MATERI'}</span>
                  <span className="text-[11px] text-muted">{item.subjectName} · {item.teacherName}</span>
                  {submission && <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">Sudah dikumpulkan</span>}
                  {overdue && !submission && <span className="rounded-full bg-red-50 px-2.5 py-1 text-[10px] font-semibold text-red-700">Melewati tenggat</span>}
                </div>
                <h3 className="mt-2 text-sm font-bold text-ink">{item.title}</h3>
                {item.description && <p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-slate-600">{item.description}</p>}
                {item.type === 'TUGAS' && <p className="mt-2 text-xs font-semibold text-amber-800">Tenggat: {item.dueDate ? new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'long', year: 'numeric' }).format(new Date(item.dueDate + 'T00:00:00')) : 'Tidak ditentukan'}</p>}
                {item.attachment?.dataUrl && <a href={item.attachment.dataUrl} download={item.attachment.name} className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-brand-700 hover:text-brand-900"><Download size={14}/>{item.attachment.name}</a>}
                {item.type === 'TUGAS' && (
                  <form onSubmit={(event) => submitLearningAnswer(event, item)} className="mt-4 border-t border-line pt-3">
                    <label className="block">
                      <span className="mb-1.5 block text-xs font-semibold text-slate-600">Jawaban / hasil pengerjaan</span>
                      <textarea className="form-input min-h-24 w-full resize-y text-sm" rows={3} value={learningAnswers[item.id] ?? submission?.answer ?? ''} onChange={(event) => setLearningAnswers((current) => ({ ...current, [item.id]: event.target.value }))} placeholder="Tulis jawaban atau keterangan pengumpulan tugas…" />
                    </label>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[10px] text-muted">{submission ? 'Terakhir dikirim: ' + new Date(submission.submittedAt).toLocaleString('id-ID') : 'Belum mengirim jawaban'}</p>
                      <button type="submit" className="button-primary min-h-9 gap-2 px-3 text-xs"><Send size={14}/>{submission ? 'Perbarui Jawaban' : 'Kirim Jawaban'}</button>
                    </div>
                  </form>
                )}
              </section>
            );
          })}
        </div>
      )}
      <p className="text-[10px] leading-5 text-muted">Data ini berasal dari penyimpanan preview pada browser yang sama. Pengumpulan tugas belum tersinkron ke server sekolah.</p>
    </div>
  );

  function submitPklJournal(event) {
    event.preventDefault();
    const activity = pklJournalForm.activity.trim();
    const competency = pklJournalForm.competency.trim();
    if (!pklJournalForm.date || activity.length < 5 || competency.length < 3 || Number(pklJournalForm.hours) <= 0) {
      setPklJournalError('Lengkapi tanggal, kegiatan, kompetensi yang dipelajari, dan durasi dengan benar.');
      setPklJournalNotice('');
      return;
    }
    const entry = {
      id: 'JPKL-' + String(Date.now()),
      studentIdentity,
      studentName,
      className: studentClass,
      date: pklJournalForm.date,
      activity,
      competency,
      hours: Number(pklJournalForm.hours),
      reflection: pklJournalForm.reflection.trim(),
      createdAt: new Date().toISOString()
    };
    setPklJournalEntries((rows) => [entry, ...rows]);
    setPklJournalForm((current) => ({ ...current, activity: '', competency: '', reflection: '' }));
    setPklJournalError('');
    setPklJournalNotice('Jurnal kegiatan PKL tersimpan pada preview browser ini.');
  }

  const renderPklJournal = () => (
    <div className="space-y-4">
      <section className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
        <SectionTitle title="Jurnal Harian PKL" description="Catat kegiatan, kompetensi yang dipelajari, dan durasi kegiatan di tempat PKL." />
        {pklJournalError && <p role="alert" className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-800">{pklJournalError}</p>}
        {pklJournalNotice && <p role="status" className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">{pklJournalNotice}</p>}
        <form onSubmit={submitPklJournal} className="grid gap-3 sm:grid-cols-2">
          <label className="block"><span className="form-label">Tanggal kegiatan</span><input required type="date" value={pklJournalForm.date} onChange={(event) => setPklJournalForm((current) => ({ ...current, date: event.target.value }))} className="field-control"/></label>
          <label className="block"><span className="form-label">Durasi (jam)</span><input required type="number" min="1" max="24" value={pklJournalForm.hours} onChange={(event) => setPklJournalForm((current) => ({ ...current, hours: event.target.value }))} className="field-control"/></label>
          <label className="block sm:col-span-2"><span className="form-label">Kegiatan yang dilakukan</span><textarea required rows={3} value={pklJournalForm.activity} onChange={(event) => setPklJournalForm((current) => ({ ...current, activity: event.target.value }))} className="field-control" placeholder="Uraikan pekerjaan atau kegiatan hari ini."/></label>
          <label className="block sm:col-span-2"><span className="form-label">Kompetensi yang dipelajari</span><textarea required rows={2} value={pklJournalForm.competency} onChange={(event) => setPklJournalForm((current) => ({ ...current, competency: event.target.value }))} className="field-control" placeholder="Tuliskan keterampilan atau pengetahuan yang diperoleh."/></label>
          <label className="block sm:col-span-2"><span className="form-label">Refleksi / kendala (opsional)</span><textarea rows={2} value={pklJournalForm.reflection} onChange={(event) => setPklJournalForm((current) => ({ ...current, reflection: event.target.value }))} className="field-control" placeholder="Catatan singkat untuk pembimbing."/></label>
          <div className="flex justify-end sm:col-span-2"><button type="submit" className="button-primary min-h-10 gap-2"><Send size={15}/>Simpan Jurnal</button></div>
        </form>
      </section>
      <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
        <div className="border-b border-line p-4"><h3 className="text-sm font-bold text-ink">Riwayat Jurnal Saya</h3></div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-muted"><tr>{['Tanggal','Kegiatan','Kompetensi','Durasi','Refleksi'].map((label) => <th key={label} className="px-4 py-3">{label}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">
              {studentPklJournal.map((item) => <tr key={item.id} className="align-top hover:bg-slate-50/70"><td className="whitespace-nowrap px-4 py-3">{item.date}</td><td className="max-w-[260px] whitespace-normal px-4 py-3">{item.activity}</td><td className="max-w-[240px] whitespace-normal px-4 py-3">{item.competency}</td><td className="px-4 py-3 tabular-nums">{item.hours} jam</td><td className="max-w-[220px] whitespace-normal px-4 py-3">{item.reflection || '—'}</td></tr>)}
              {!studentPklJournal.length && <tr><td colSpan={5} className="px-4 py-10 text-center text-xs text-muted">Belum ada jurnal PKL yang dicatat.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );

  const renderOverview = () => (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-3xl bg-[#14325C] p-5 text-white shadow-soft sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold text-blue-100">
              <GraduationCap size={14} /> Portal Siswa · Tahun Ajaran 2026/2027
            </div>
            <h2 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">Selamat belajar, {studentName}!</h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-blue-100">Semangat belajar hari ini. Pantau jadwal, kehadiran, hasil belajar, dan informasi sekolah dari satu tempat.</p>
            <div className="mt-4 flex flex-wrap gap-2 text-xs">
              <span className="rounded-full bg-white/10 px-3 py-1.5">{studentClass}</span>
              <span className="rounded-full bg-white/10 px-3 py-1.5">NIS {studentNis}</span>
              <span className="rounded-full bg-emerald-400/20 px-3 py-1.5 text-emerald-100">Status {activeStatus}</span>
            </div>
          </div>
          <div className="flex h-20 w-20 shrink-0 items-center justify-center self-start rounded-3xl border border-white/15 bg-white/10 sm:h-24 sm:w-24">
            <UserRound size={42} strokeWidth={1.5} className="text-blue-100" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard label="Kehadiran Semester Ini" value="96,2%" note="52 hadir · 2 sakit · 1 izin" icon={ShieldCheck} tone="green" />
        <SummaryCard label="Rata-rata Nilai" value={average} note="6 mata pelajaran ditampilkan" icon={TrendingUp} tone="blue" />
        <SummaryCard label="Jadwal Hari Ini" value="4 Mapel" note="07.00–14.00 WIB" icon={CalendarDays} tone="violet" />
        <SummaryCard label="Tagihan Aktif" value="Rp225.000" note="Termasuk menunggu verifikasi" icon={CreditCard} tone="amber" />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(300px,.7fr)]">
        <section className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold text-ink">Jadwal Pelajaran</h3>
              <p className="mt-1 text-xs text-muted">Ringkasan jadwal hari Senin</p>
            </div>
            <button type="button" onClick={() => setActiveSection('jadwal')} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-800">Lihat jadwal <ChevronRight size={14} /></button>
          </div>
          <div className="space-y-3">
            {timetable.Senin.slice(0, 3).map((item) => (
              <div key={item[0] + item[1]} className="flex gap-3 rounded-xl bg-canvas p-3">
                <div className="w-24 shrink-0 text-xs font-semibold text-brand-700">{item[0]}</div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">{item[1]}</p>
                  <p className="mt-1 text-xs text-muted">{item[2]} · {item[3]}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold text-ink">Pengumuman Terbaru</h3>
              <p className="mt-1 text-xs text-muted">Informasi dari sekolah</p>
            </div>
            <button type="button" onClick={() => setActiveSection('pengumuman')} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-800">Semua <ChevronRight size={14} /></button>
          </div>
          <div className="space-y-3">
            {announcements.slice(0, 2).map((item) => (
              <button type="button" key={item.id} onClick={() => { setSelectedAnnouncement(item.id); setActiveSection('pengumuman'); }} className="block w-full rounded-xl border border-line p-3 text-left transition hover:border-brand-200 hover:bg-blue-50/40">
                <p className="text-[11px] font-semibold text-brand-700">{item.category} · {item.date}</p>
                <p className="mt-1 text-sm font-semibold text-ink">{item.title}</p>
                <p className="mt-1 whitespace-normal break-words text-xs leading-5 text-muted">{item.summary}</p>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );

  const renderProfile = () => (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(300px,.9fr)]">
      <section className="rounded-2xl border border-line bg-white p-5 shadow-card">
        <SectionTitle eyebrow="Identitas peserta didik" title="Profil Saya" description="Informasi identitas yang tercatat di sekolah." />
        <div className="mb-5 flex items-center gap-4 rounded-2xl bg-canvas p-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-100 text-brand-700"><UserRound size={28} /></div>
          <div><p className="font-semibold text-ink">{studentName}</p><p className="mt-1 text-xs text-muted">Siswa · {studentClass}</p></div>
        </div>
        <DataRow label="NIS" value={studentNis} />
        <DataRow label="NISN" value={studentNisn} />
        <DataRow label="Tempat, tanggal lahir" value={studentBirthInfo} />
        <DataRow label="Jenis kelamin" value={studentGender} />
        <DataRow label="Program Keahlian" value={studentProgram} />
        <DataRow label="Wali Kelas" value={homeroomTeacher} />
      </section>
      <section className="rounded-2xl border border-line bg-white p-5 shadow-card">
        <SectionTitle title="Informasi Akademik" description="Penempatan dan periode belajar saat ini." />
        <DataRow label="Kelas" value={studentClass} />
        <DataRow label="Fase" value={phaseLabel} />
        <DataRow label="Tahun Pelajaran" value={user?.academicYear || "2026/2027"} />
        <DataRow label="Semester" value={user?.semester || "Ganjil"} />
        <DataRow label="Status Siswa" value={activeStatus} />
        <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50 p-3 text-xs leading-5 text-blue-800">Perubahan identitas siswa dilakukan melalui petugas Tata Usaha. Hubungi wali kelas apabila terdapat data yang perlu diperbaiki.</div>
      </section>
    </div>
  );

  const renderSchedule = () => (
    <section className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
      <SectionTitle eyebrow="Kegiatan belajar mengajar" title="Jadwal Pelajaran" description={`Contoh jadwal mingguan untuk ${studentClass}. Jadwal resmi belum terhubung ke data sekolah.`} />
      <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
        {weekDays.map((day) => (
          <button type="button" key={day} onClick={() => setSelectedDay(day)} className={`min-h-10 shrink-0 rounded-xl border px-4 text-sm font-semibold transition ${selectedDay === day ? 'border-brand-600 bg-brand-600 text-white' : 'border-line bg-white text-slate-600 hover:bg-canvas'}`}>{day}</button>
        ))}
      </div>
      <div className="space-y-3">
        {displaySchedule.map((item, index) => (
          <div key={item[0] + item[1]} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-xl border border-line p-3 sm:grid-cols-[120px_minmax(0,1fr)_auto] sm:items-center">
            <div className="flex items-center gap-2 text-xs font-semibold text-brand-700"><Clock3 size={15} />{item[0]}</div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">{item[1]}</p>
              <p className="mt-1 flex flex-wrap items-center gap-1 text-xs text-muted"><MapPin size={12} />{item[2]}</p>
            </div>
            <span className="col-start-2 text-xs text-muted sm:col-auto">{item[3]}</span>
          </div>
        ))}
        {!schedule.length && <p className="rounded-xl bg-canvas p-5 text-center text-sm text-muted">Tidak ada jadwal pada hari ini.</p>}
      </div>
      <p className="mt-4 text-xs text-muted">Jadwal pada halaman ini merupakan contoh untuk preview.</p>
    </section>
  );

  const renderAttendance = () => (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <SummaryCard label="Hadir" value="52 hari" note="96,2% dari hari belajar" icon={CheckCircle2} tone="green" />
        <SummaryCard label="Sakit" value="2 hari" note="Dengan keterangan" icon={ShieldCheck} tone="blue" />
        <SummaryCard label="Izin" value="1 hari" note="Dengan keterangan" icon={FileText} tone="amber" />
        <SummaryCard label="Tanpa Keterangan" value="0 hari" note="Tidak ada alpa" icon={Bell} tone="violet" />
      </div>
      <section className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
        <SectionTitle title="Riwayat Kehadiran" description="Contoh rekap kehadiran semester ganjil 2026/2027." />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead><tr className="border-b border-line text-xs text-muted"><th className="py-3 pr-4 font-semibold">Tanggal</th><th className="py-3 pr-4 font-semibold">Kegiatan</th><th className="py-3 font-semibold">Status</th></tr></thead>
            <tbody>
              {[
                ['21 Desember 2026', 'Kegiatan belajar di kelas', 'Hadir'],
                ['18 Desember 2026', 'Kegiatan belajar di kelas', 'Hadir'],
                ['15 Desember 2026', 'Kegiatan belajar di kelas', 'Sakit'],
                ['11 Desember 2026', 'Kegiatan belajar di kelas', 'Hadir'],
                ['08 Desember 2026', 'Kegiatan belajar di kelas', 'Izin']
              ].map((row) => (
                <tr key={row[0]} className="border-b border-line last:border-0">
                  <td className="py-3 pr-4 text-ink">{row[0]}</td><td className="py-3 pr-4 text-muted">{row[1]}</td>
                  <td className="py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${row[2] === 'Hadir' ? 'bg-emerald-50 text-emerald-700' : row[2] === 'Sakit' ? 'bg-blue-50 text-blue-700' : 'bg-amber-50 text-amber-700'}`}>{row[2]}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );

  const renderGrades = () => (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <SummaryCard label="Rata-rata Nilai" value={average} note="Semester ganjil 2026/2027" icon={TrendingUp} tone="blue" />
        <SummaryCard label="Mata Pelajaran" value="6" note="Contoh nilai yang ditampilkan" icon={BookOpen} tone="violet" />
        <SummaryCard label="Status Rapor" value="Dalam proses" note="Menunggu finalisasi sekolah" icon={FileText} tone="amber" />
      </div>
      <section className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
        <SectionTitle title="Hasil Belajar" description="Nilai contoh untuk semester ganjil 2026/2027." />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-sm">
            <thead><tr className="border-b border-line text-xs text-muted"><th className="py-3 pr-4 font-semibold">Mata Pelajaran</th><th className="py-3 pr-4 text-center font-semibold">Nilai Akhir</th><th className="py-3 text-right font-semibold">Keterangan</th></tr></thead>
            <tbody>{grades.map((item) => (
              <tr key={item.subject} className="border-b border-line last:border-0">
                <td className="py-3 pr-4 font-medium text-ink">{item.subject}</td>
                <td className="py-3 pr-4 text-center font-bold tabular-nums text-ink">{item.score}</td>
                <td className="py-3 text-right"><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">{item.status}</span></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        <div className="mt-4 flex flex-col gap-3 rounded-xl bg-canvas p-4 sm:flex-row sm:items-center sm:justify-between">
          <div><p className="text-sm font-semibold text-ink">Rapor Semester Ganjil</p><p className="mt-1 text-xs text-muted">Pratinjau rapor tersedia setelah wali kelas dan sekolah menyelesaikan finalisasi.</p></div>
          <button type="button" disabled className="min-h-10 cursor-not-allowed rounded-xl border border-line bg-white px-4 text-xs font-semibold text-slate-400">Rapor belum tersedia</button>
        </div>
      </section>
    </div>
  );

  const renderPayments = () => (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <SummaryCard label="Tagihan Aktif" value="Rp225.000" note="Perlu ditindaklanjuti" icon={Wallet} tone="amber" />
        <SummaryCard label="Pembayaran Terverifikasi" value="Rp150.000" note="Pada periode contoh" icon={CheckCircle2} tone="green" />
      </div>
      <section className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
        <SectionTitle title="Tagihan Saya" description="Informasi tagihan yang tercatat pada simulasi." action={<button type="button" onClick={() => setShowPaymentDetails((value) => !value)} className="min-h-9 rounded-lg border border-line px-3 text-xs font-semibold text-slate-600 hover:bg-canvas">{showPaymentDetails ? 'Sembunyikan rincian' : 'Lihat rincian'}</button>} />
        <div className="space-y-3">
          {payments.map((item) => (
            <div key={item.name} className="flex flex-col gap-3 rounded-xl border border-line p-4 sm:flex-row sm:items-center sm:justify-between">
              <div><p className="text-sm font-semibold text-ink">{item.name}</p><p className="mt-1 text-xs text-muted">Jatuh tempo {item.due}</p></div>
              <div className="flex items-center justify-between gap-3 sm:justify-end">
                <p className="text-sm font-bold tabular-nums text-ink">{item.amount}</p>
                <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${item.status === 'Lunas' ? 'bg-emerald-50 text-emerald-700' : item.status === 'Belum dibayar' ? 'bg-amber-50 text-amber-700' : 'bg-blue-50 text-blue-700'}`}>{item.status}</span>
              </div>
            </div>
          ))}
        </div>
        {showPaymentDetails && <div className="mt-4 rounded-xl bg-blue-50 p-4 text-xs leading-5 text-blue-800">Rincian pembayaran dan konfirmasi transaksi pada aplikasi sesungguhnya akan dikelola oleh Bendahara. Halaman ini hanya menampilkan contoh informasi tagihan, bukan instruksi pembayaran.</div>}
      </section>
    </div>
  );

  const renderAnnouncements = () => {
    const selected = announcements.find((item) => item.id === selectedAnnouncement);
    return (
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(280px,.7fr)]">
        <section className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
          <SectionTitle title="Pengumuman Sekolah" description="Informasi akademik dan kegiatan untuk siswa." />
          <div className="space-y-3">
            {announcements.map((item) => (
              <button type="button" key={item.id} onClick={() => setSelectedAnnouncement(item.id)} className={`block w-full rounded-xl border p-4 text-left transition ${selectedAnnouncement === item.id ? 'border-brand-300 bg-blue-50/60' : 'border-line hover:border-brand-200 hover:bg-canvas'}`}>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold"><span className="rounded-full bg-blue-100 px-2.5 py-1 text-brand-700">{item.category}</span><span className="text-muted">{item.date}</span></div>
                <p className="mt-2 text-sm font-semibold text-ink">{item.title}</p>
                <p className="mt-1 text-xs leading-5 text-muted">{item.summary}</p>
              </button>
            ))}
          </div>
        </section>
        <aside className="rounded-2xl border border-line bg-white p-5 shadow-card">
          {selected ? (
            <>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand-700">{selected.category} · {selected.date}</p>
              <h3 className="mt-3 text-lg font-bold text-ink">{selected.title}</h3>
              <p className="mt-3 text-sm leading-6 text-slate-600">{selected.detail}</p>
              <button type="button" onClick={() => setSelectedAnnouncement(null)} className="mt-5 text-xs font-semibold text-brand-700 hover:text-brand-800">Tutup detail</button>
            </>
          ) : (
            <div className="flex min-h-48 flex-col items-center justify-center text-center">
              <Bell size={28} className="text-slate-300" />
              <p className="mt-3 text-sm font-semibold text-ink">Pilih pengumuman</p>
              <p className="mt-1 max-w-xs text-xs leading-5 text-muted">Detail informasi akan tampil di panel ini.</p>
            </div>
          )}
        </aside>
      </div>
    );
  };

  const renderContent = () => {
    switch (activeSection) {
      case 'profil': return renderProfile();
      case 'jadwal': return renderSchedule();
      case 'materi-tugas': return renderLearning();
      case 'kehadiran': return renderAttendance();
      case 'nilai': return renderGrades();
      case 'pembayaran': return renderPayments();
      case 'pengumuman': return renderAnnouncements();
      case 'jurnal-pkl': return classLevel === 'XII' ? renderPklJournal() : renderOverview();
      default: return (
        <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_300px] xl:items-start">
          <div className="min-w-0">{renderOverview()}</div>
          <aside className="min-w-0 xl:sticky xl:top-4"><AcademicCalendarMini/></aside>
        </div>
      );
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-ink">Portal Siswa</h1>
            <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-amber-800">Simulasi</span>
          </div>
          <p className="mt-1 text-sm text-muted">Pratinjau menu dan informasi yang dapat diakses siswa.</p>
        </div>
        <div className="inline-flex items-center gap-2 self-start rounded-xl border border-line bg-white px-3 py-2 text-xs font-medium text-muted">
          <ShieldCheck size={15} className="text-emerald-600" /> {isAdminPreview ? "Mode uji coba Admin" : "Mode akun Siswa"}
        </div>
      </div>

      <div className="rounded-2xl border border-line bg-white p-2 shadow-card">
        <div className="flex gap-1 overflow-x-auto pb-1" role="tablist" aria-label="Menu portal siswa">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = item.id === activeSection;
            return (
              <button key={item.id} type="button" role="tab" aria-selected={active} onClick={() => setActiveSection(item.id)} className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl px-3 text-xs font-semibold transition ${active ? 'bg-[#14325C] text-white shadow-sm' : 'text-slate-600 hover:bg-canvas hover:text-ink'}`}>
                <Icon size={15} />{item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div aria-live="polite">
        {renderContent()}
      </div>
      <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/70 px-4 py-3 text-xs leading-5 text-amber-900">
        <span className="font-semibold">Catatan preview:</span> Identitas dasar ditampilkan dari akun yang sedang login. Jadwal, nilai, kehadiran, tagihan, dan pengumuman masih data simulasi dan belum terhubung ke Google Sheets/GAS.
      </div>
    </div>
  );
}
