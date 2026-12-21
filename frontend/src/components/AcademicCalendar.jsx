import { useMemo, useState } from 'react';
import {
  CalendarDays, ChevronLeft, ChevronRight, Plus, Search, X, MapPin,
  Pencil, Trash2, ExternalLink, BookOpen, Landmark
} from 'lucide-react';

const SOURCE_LINKS = {
  jabar: 'https://disdikkbb.org/jawa-barat-tetapkan-pedoman-dan-kalender-pendidikan-tahun-ajaran-2026-2027/',
  jabarDocument: 'https://drive.google.com/drive/mobile/folders/1lemsBgEgwk1Ron9B9WoLhjvaVw3zhWlM?usp=sharing',
  ministry: 'https://pusmendik.kemendikdasmen.go.id/produk'
};

const OFFICIAL_EVENTS = [
  { id: 'JBR-01', title: 'Daftar ulang SPMB SMA/SMK Jalur Maung', startDate: '2026-06-09', endDate: '2026-06-10', source: 'jabar', category: 'SPMB', description: 'Jadwal daftar ulang SPMB SMA/SMK Jalur Maung sesuai pedoman kalender pendidikan Jawa Barat.' },
  { id: 'JBR-02', title: 'Daftar ulang SPMB SMA/SMK Tahap I', startDate: '2026-06-26', endDate: '2026-06-29', source: 'jabar', category: 'SPMB', description: 'Jadwal daftar ulang SPMB SMA/SMK Tahap I.' },
  { id: 'JBR-03', title: 'Daftar ulang SPMB SMA/SMK Tahap II', startDate: '2026-07-13', endDate: '2026-07-14', source: 'jabar', category: 'SPMB', description: 'Jadwal daftar ulang SPMB SMA/SMK Tahap II.' },
  { id: 'JBR-04', title: 'Penyelarasan Kurikulum SMK', startDate: '2026-07-14', endDate: '2026-07-14', source: 'jabar', category: 'Kurikulum', description: 'Penyelarasan kurikulum SMK dengan industri.' },
  { id: 'JBR-05', title: 'Hari pertama masuk sekolah Semester 1', startDate: '2026-07-15', endDate: '2026-07-15', source: 'jabar', category: 'Awal semester', description: 'Hari pertama masuk sekolah Tahun Ajaran 2026/2027.' },
  { id: 'JBR-06', title: 'MPLS', startDate: '2026-07-15', endDate: '2026-07-17', source: 'jabar', category: 'Kegiatan sekolah', description: 'Masa Pengenalan Lingkungan Sekolah.' },
  { id: 'JBR-07', title: 'MPLS', startDate: '2026-07-20', endDate: '2026-07-21', source: 'jabar', category: 'Kegiatan sekolah', description: 'Lanjutan Masa Pengenalan Lingkungan Sekolah.' },
  { id: 'JBR-08', title: 'Survei Lingkungan Belajar (Sulingjar)', startDate: '2026-08-03', endDate: '2026-08-31', source: 'jabar', category: 'Asesmen', description: 'Pelaksanaan Sulingjar bagi kepala satuan pendidikan dan pendidik semua jenjang.' },
  { id: 'JBR-09', title: 'Hari Proklamasi Kemerdekaan RI', startDate: '2026-08-17', endDate: '2026-08-17', source: 'jabar', category: 'Libur nasional', description: 'Libur Hari Proklamasi Kemerdekaan Republik Indonesia.' },
  { id: 'JBR-10', title: 'Maulid Nabi Muhammad SAW', startDate: '2026-08-25', endDate: '2026-08-25', source: 'jabar', category: 'Libur nasional', description: 'Libur Maulid Nabi Muhammad SAW sebagaimana tercantum pada pedoman kalender pendidikan Jawa Barat.' },
  { id: 'JBR-11', title: 'Hari Guru Nasional', startDate: '2026-11-25', endDate: '2026-11-25', source: 'jabar', category: 'Peringatan', description: 'Peringatan Hari Guru Nasional.' },
  { id: 'JBR-12', title: 'Uji Kompetensi Keahlian (UKK) kelas XII/XIII', startDate: '2026-11-09', endDate: '2026-12-11', source: 'jabar', category: 'Asesmen SMK', description: 'Rentang UKK 2026 bagi kelas XII dan XIII SMK sesuai pedoman kalender pendidikan Jawa Barat.' },
  { id: 'JBR-13', title: 'Asesmen Sumatif Akhir Semester', startDate: '2026-11-30', endDate: '2026-12-11', source: 'jabar', category: 'Asesmen', description: 'Rentang Asesmen Sumatif Akhir Semester.' },
  { id: 'JBR-14', title: 'Hari Disabilitas Internasional', startDate: '2026-12-03', endDate: '2026-12-03', source: 'jabar', category: 'Peringatan', description: 'Peringatan Hari Disabilitas Internasional.' },
  { id: 'JBR-15', title: 'Penetapan dan pembagian rapor Semester 1', startDate: '2026-12-23', endDate: '2026-12-23', source: 'jabar', category: 'Rapor', description: 'Penetapan dan pembagian rapor Semester 1 Tahun Ajaran 2026/2027.' },
  { id: 'JBR-16', title: 'Cuti bersama Hari Natal', startDate: '2026-12-24', endDate: '2026-12-24', source: 'jabar', category: 'Libur', description: 'Cuti bersama Hari Natal.' },
  { id: 'JBR-17', title: 'Libur Hari Natal', startDate: '2026-12-25', endDate: '2026-12-25', source: 'jabar', category: 'Libur', description: 'Libur Hari Natal.' },
  { id: 'JBR-18', title: 'Libur Semester 1', startDate: '2026-12-28', endDate: '2027-01-08', source: 'jabar', category: 'Libur semester', description: 'Perkiraan libur Semester 1.' },
  { id: 'JBR-19', title: 'Hari pertama masuk sekolah Semester 2', startDate: '2027-01-11', endDate: '2027-01-11', source: 'jabar', category: 'Awal semester', description: 'Hari pertama masuk sekolah Semester 2.' },
  { id: 'JBR-20', title: 'Libur awal Ramadan 1448 H (perkiraan)', startDate: '2027-02-08', endDate: '2027-02-12', source: 'jabar', category: 'Libur keagamaan', tentative: true, description: 'Perkiraan libur awal Ramadan. Kepastian tanggal menyesuaikan penetapan pemerintah.' },
  { id: 'JBR-21', title: 'Penumbuhan Budi Pekerti / Pesantren Ramadan', startDate: '2027-02-15', endDate: '2027-03-05', source: 'jabar', category: 'Kegiatan sekolah', description: 'Kegiatan Penumbuhan Budi Pekerti/Pesantren Ramadan.' },
  { id: 'JBR-22', title: 'Libur Idulfitri 1448 H (perkiraan)', startDate: '2027-03-08', endDate: '2027-03-19', source: 'jabar', category: 'Libur keagamaan', tentative: true, description: 'Perkiraan libur Idulfitri 1448 H sesuai pedoman Jawa Barat.' },
  { id: 'JBR-23', title: 'Asesmen Sumatif Akhir Jenjang SMA/SMK', startDate: '2027-03-22', endDate: '2027-04-02', source: 'jabar', category: 'Asesmen', tentative: true, description: 'Perkiraan rentang Asesmen Sumatif Akhir Jenjang SMA/SMK/SMALB pada daftar kegiatan kalender Jawa Barat. Sekolah perlu mengonfirmasi jadwal final.' },
  { id: 'JBR-24', title: 'Uji Kompetensi Keahlian SMK', startDate: '2027-03-29', endDate: '2027-04-30', source: 'jabar', category: 'Asesmen SMK', tentative: true, description: 'Perkiraan waktu UKK SMK/SMALB. Pelaksanaan dapat disesuaikan dengan pengaturan PKL dan UKK sekolah.' },
  { id: 'JBR-25', title: 'Hari Buruh Internasional', startDate: '2027-05-01', endDate: '2027-05-01', source: 'jabar', category: 'Libur nasional', description: 'Libur Hari Buruh.' },
  { id: 'JBR-26', title: 'Hari Pendidikan Nasional', startDate: '2027-05-02', endDate: '2027-05-02', source: 'jabar', category: 'Peringatan', description: 'Peringatan Hari Pendidikan Nasional.' },
  { id: 'JBR-27', title: 'Perkiraan penetapan kelulusan SMA/SMK', startDate: '2027-05-03', endDate: '2027-05-03', source: 'jabar', category: 'Kelulusan', tentative: true, description: 'Perkiraan penetapan kelulusan SMA/SMK; dokumen menyatakan menunggu ketetapan Kemendikdasmen.' },
  { id: 'JBR-28', title: 'Kenaikan Isa Almasih', startDate: '2027-05-06', endDate: '2027-05-06', source: 'jabar', category: 'Libur nasional', description: 'Libur Kenaikan Isa Almasih sesuai daftar pada pedoman kalender pendidikan Jawa Barat.' },
  { id: 'JBR-29', title: 'Libur Hari Raya Waisak (perkiraan)', startDate: '2027-05-16', endDate: '2027-05-16', source: 'jabar', category: 'Libur keagamaan', tentative: true, description: 'Tanggal perkiraan sebagaimana dicantumkan pada pedoman kalender pendidikan Jawa Barat.' },
  { id: 'JBR-30', title: 'Perkiraan Hari Raya Iduladha 1448 H', startDate: '2027-05-17', endDate: '2027-05-17', source: 'jabar', category: 'Hari besar keagamaan', tentative: true, description: 'Tanggal perkiraan sebagaimana dicantumkan pada pedoman kalender pendidikan Jawa Barat.' },
  { id: 'JBR-31', title: 'Hari Lahir Pancasila', startDate: '2027-06-01', endDate: '2027-06-01', source: 'jabar', category: 'Libur nasional', description: 'Libur Hari Lahir Pancasila.' },
  { id: 'JBR-32', title: 'Asesmen Sumatif Akhir Tahun / Akhir Fase', startDate: '2027-06-07', endDate: '2027-06-18', source: 'jabar', category: 'Asesmen', tentative: true, description: 'Perkiraan asesmen sumatif akhir tahun/sumatif akhir fase.' },
  { id: 'JBR-33', title: 'Penetapan dan pembagian rapor Semester 2', startDate: '2027-06-25', endDate: '2027-06-25', source: 'jabar', category: 'Rapor', description: 'Penetapan dan pembagian rapor Semester 2. Untuk kelas akhir mengikuti rapat penentuan kelulusan.' },
  { id: 'JBR-34', title: 'Libur akhir Tahun Ajaran 2026/2027', startDate: '2027-06-28', endDate: '2027-07-09', source: 'jabar', category: 'Libur semester', description: 'Masa libur akhir tahun ajaran sekaligus persiapan administrasi tahun ajaran berikutnya.' },
  { id: 'KMD-01', title: 'Pendaftaran TKA dan AN 2026', startDate: '2026-07-27', endDate: '2026-09-27', source: 'national', category: 'TKA / AN', description: 'Pendaftaran peserta TKA dan Asesmen Nasional jenjang SMA/MA/SMK/MAK.' },
  { id: 'KMD-02', title: 'Simulasi TKA dan AN', startDate: '2026-09-21', endDate: '2026-09-27', source: 'national', category: 'TKA / AN', description: 'Simulasi TKA dan Asesmen Nasional.' },
  { id: 'KMD-03', title: 'Gladi bersih TKA dan AN', startDate: '2026-10-05', endDate: '2026-10-18', source: 'national', category: 'TKA / AN', description: 'Gladi bersih TKA dan Asesmen Nasional, gelombang 1 dan 2.' },
  { id: 'KMD-04', title: 'Pelaksanaan utama TKA dan AN', startDate: '2026-10-26', endDate: '2026-11-08', source: 'national', category: 'TKA / AN', description: 'Pelaksanaan utama TKA dan AN jenjang SMA/MA/SMK/MAK, gelombang reguler dan khusus.' },
  { id: 'KMD-05', title: 'Pelaksanaan susulan TKA dan AN', startDate: '2026-11-16', endDate: '2026-11-29', source: 'national', category: 'TKA / AN', description: 'Pelaksanaan susulan TKA dan AN jenjang SMA/MA/SMK/MAK.' },
  { id: 'KMD-06', title: 'Pengumuman hasil TKA 2026', startDate: '2026-12-23', endDate: '2026-12-23', source: 'national', category: 'TKA / AN', description: 'Pengumuman hasil TKA Tahun 2026 dan penerbitan SHTKA resmi.' }
];

const WEEKDAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const FILTERS = [
  { value: 'all', label: 'Semua agenda' },
  { value: 'jabar', label: 'Jawa Barat' },
  { value: 'national', label: 'Kemendikdasmen' },
  { value: 'school', label: 'Agenda sekolah' }
];

function dateKey(date) {
  return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
}

function parseDate(value) {
  const parts = String(value || '').split('-').map(Number);
  return new Date(parts[0], (parts[1] || 1) - 1, parts[2] || 1);
}

function formatDate(value, options = { day: 'numeric', month: 'long', year: 'numeric' }) {
  return new Intl.DateTimeFormat('id-ID', options).format(parseDate(value));
}

function shiftDate(date, amount) {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + amount);
  return next;
}

function sourceLabel(source) {
  if (source === 'jabar') return 'Provinsi Jawa Barat';
  if (source === 'national') return 'Kemendikdasmen';
  return 'Agenda Sekolah';
}

function sourceTone(source) {
  if (source === 'jabar') return {
    pill: 'border-amber-200 bg-amber-50 text-amber-800',
    dot: 'bg-amber-500',
    marker: 'bg-amber-500'
  };
  if (source === 'national') return {
    pill: 'border-blue-200 bg-blue-50 text-blue-800',
    dot: 'bg-blue-600',
    marker: 'bg-blue-600'
  };
  return {
    pill: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    dot: 'bg-emerald-600',
    marker: 'bg-emerald-600'
  };
}

function newDraft(date) {
  const key = dateKey(date);
  return { title: '', startDate: key, endDate: key, category: 'Kegiatan Sekolah', description: '' };
}

export default function AcademicCalendar() {
  const today = useMemo(() => new Date(), []);
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(() => new Date(today.getFullYear(), today.getMonth(), today.getDate()));
  const [events, setEvents] = useState(OFFICIAL_EVENTS);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [dialog, setDialog] = useState(null);
  const [activeEvent, setActiveEvent] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState(() => newDraft(new Date()));

  const monthName = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(month);
  const monthStart = dateKey(new Date(month.getFullYear(), month.getMonth(), 1));
  const monthEnd = dateKey(new Date(month.getFullYear(), month.getMonth() + 1, 0));
  const rangeLabel = formatDate(monthStart, { day: 'numeric', month: 'long' }) + ' – ' + formatDate(monthEnd, { day: 'numeric', month: 'long', year: 'numeric' });

  const visibleEvents = useMemo(() => events.filter((event) => {
    const sourceMatch = filter === 'all' || event.source === filter;
    const text = [event.title, event.description, event.category, sourceLabel(event.source)].join(' ').toLowerCase();
    return sourceMatch && (!query || text.includes(query.toLowerCase()));
  }), [events, filter, query]);

  const calendarDays = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
    const start = shiftDate(first, -first.getDay());
    const end = shiftDate(last, 6 - last.getDay());
    const days = [];
    for (let current = start; current <= end; current = shiftDate(current, 1)) days.push(current);
    return days;
  }, [month]);

  const selectedEvents = visibleEvents.filter((event) => event.startDate <= dateKey(selectedDate) && event.endDate >= dateKey(selectedDate));
  const monthEventCount = visibleEvents.filter((event) => event.startDate <= monthEnd && event.endDate >= monthStart).length;

  function navigateMonth(direction) {
    const nextMonth = new Date(month.getFullYear(), month.getMonth() + direction, 1);
    setMonth(nextMonth);
    setSelectedDate(nextMonth);
  }

  function goToday() {
    const current = new Date();
    setMonth(new Date(current.getFullYear(), current.getMonth(), 1));
    setSelectedDate(new Date(current.getFullYear(), current.getMonth(), current.getDate()));
  }

  function openCreate(date = selectedDate) {
    setEditingId(null);
    setDraft(newDraft(date));
    setDialog('form');
  }

  function openEvent(event) {
    setActiveEvent(event);
    setDialog('detail');
  }

  function openEdit(event) {
    setActiveEvent(event);
    setEditingId(event.id);
    setDraft({
      title: event.title,
      startDate: event.startDate,
      endDate: event.endDate,
      category: event.category || 'Kegiatan Sekolah',
      description: event.description || ''
    });
    setDialog('form');
  }

  function saveAgenda(event) {
    event.preventDefault();
    if (!draft.title.trim() || !draft.startDate || !draft.endDate) return;
    if (draft.endDate < draft.startDate) {
      window.alert('Tanggal selesai tidak boleh lebih awal dari tanggal mulai.');
      return;
    }
    const next = {
      id: editingId || 'SCH-' + String(Date.now()),
      title: draft.title.trim(),
      startDate: draft.startDate,
      endDate: draft.endDate,
      source: 'school',
      category: draft.category,
      description: draft.description.trim()
    };
    setEvents((current) => editingId
      ? current.map((item) => item.id === editingId ? next : item)
      : [...current, next]
    );
    setMonth(new Date(parseDate(next.startDate).getFullYear(), parseDate(next.startDate).getMonth(), 1));
    setSelectedDate(parseDate(next.startDate));
    setDialog(null);
    setActiveEvent(null);
    setEditingId(null);
  }

  function deleteAgenda() {
    if (!activeEvent || activeEvent.source !== 'school') return;
    if (!window.confirm('Hapus agenda sekolah ini dari preview?')) return;
    setEvents((current) => current.filter((item) => item.id !== activeEvent.id));
    setDialog(null);
    setActiveEvent(null);
  }

  function closeDialog() {
    setDialog(null);
    setActiveEvent(null);
    setEditingId(null);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <div className="w-[58px] shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 text-center">
              <div className="border-b border-slate-200 py-1 text-[9px] font-semibold uppercase tracking-wide text-slate-500">
                {new Intl.DateTimeFormat('id-ID', { month: 'short' }).format(today).replace('.', '')}
              </div>
              <div className="py-1 text-xl font-bold leading-6 text-slate-900">{today.getDate()}</div>
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold capitalize tracking-tight text-slate-900 sm:text-xl">{monthName}</h2>
              <p className="mt-0.5 text-xs text-slate-500">{rangeLabel} · {monthEventCount} agenda</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {searchOpen && (
              <label className="relative min-w-[150px] flex-1 sm:flex-none">
                <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
                <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari agenda..." className="field-control min-h-9 w-full pl-9 text-xs sm:w-44"/>
              </label>
            )}
            <button type="button" onClick={() => { setSearchOpen((value) => !value); if (searchOpen) setQuery(''); }} className="icon-button h-9 w-9" aria-label="Cari agenda"><Search size={16}/></button>
            <div className="flex items-center overflow-hidden rounded-lg border border-slate-200 bg-white">
              <button type="button" onClick={() => navigateMonth(-1)} className="flex h-9 w-9 items-center justify-center text-slate-600 transition hover:bg-slate-50" aria-label="Bulan sebelumnya"><ChevronLeft size={16}/></button>
              <button type="button" onClick={goToday} className="h-9 border-x border-slate-200 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50">Hari ini</button>
              <button type="button" onClick={() => navigateMonth(1)} className="flex h-9 w-9 items-center justify-center text-slate-600 transition hover:bg-slate-50" aria-label="Bulan berikutnya"><ChevronRight size={16}/></button>
            </div>
            <button type="button" onClick={() => openCreate()} className="flex min-h-9 items-center justify-center gap-2 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-700">
              <Plus size={14}/> Agenda Baru
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {FILTERS.map((item) => (
              <button key={item.value} type="button" onClick={() => setFilter(item.value)} className={'rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ' + (filter === item.value ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50')}>
                {item.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-500">
            <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-blue-600"/>Kemendikdasmen</span>
            <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-amber-500"/>Jawa Barat</span>
            <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-emerald-600"/>Sekolah</span>
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="grid grid-cols-7 border-b border-slate-200 bg-white">
          {WEEKDAYS.map((day) => <div key={day} className="border-r border-slate-100 px-1 py-2.5 text-center text-[10px] font-bold text-slate-700 last:border-r-0 sm:text-xs">{day}</div>)}
        </div>
        <div className="grid grid-cols-7">
          {calendarDays.map((date) => {
            const key = dateKey(date);
            const inMonth = date.getMonth() === month.getMonth();
            const isToday = key === dateKey(today);
            const isSelected = key === dateKey(selectedDate);
            const dayEvents = visibleEvents.filter((event) => event.startDate <= key && event.endDate >= key);
            return (
              <div key={key} className={'min-w-0 min-h-[84px] border-b border-r border-slate-100 p-1.5 transition-colors sm:min-h-[112px] sm:p-2 ' + (!inMonth ? 'bg-slate-50/90' : 'bg-white') + (isSelected ? ' ring-1 ring-inset ring-blue-200' : '')}>
                <button type="button" onClick={() => setSelectedDate(date)} className={'mb-1 flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-medium transition sm:h-7 sm:w-7 sm:text-xs ' + (isToday ? 'bg-slate-900 font-bold text-white' : isSelected ? 'bg-blue-50 font-bold text-blue-700' : inMonth ? 'text-slate-700 hover:bg-slate-100' : 'text-slate-400 hover:bg-slate-100')}>
                  {date.getDate()}
                </button>
                <div className="space-y-1">
                  {dayEvents.slice(0, 2).map((event) => {
                    const tone = sourceTone(event.source);
                    return (
                      <button key={event.id} type="button" onClick={() => openEvent(event)} title={event.title + ' · ' + sourceLabel(event.source)} className={'block w-full truncate rounded px-1 py-1 text-left text-[9px] font-semibold leading-3 transition hover:brightness-95 sm:px-1.5 sm:text-[10px] ' + tone.pill}>
                        {event.title}
                      </button>
                    );
                  })}
                  {dayEvents.length > 2 && <div className="px-1 text-[9px] font-medium text-slate-500">+{dayEvents.length - 2} agenda</div>}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Agenda tanggal {formatDate(dateKey(selectedDate))}</h3>
              <p className="mt-0.5 text-[11px] text-slate-500">{selectedEvents.length} agenda pada tanggal ini</p>
            </div>
            <button type="button" onClick={() => openCreate(selectedDate)} className="button-secondary min-h-8 gap-1.5 px-2.5 text-[11px]"><Plus size={13}/> Tambah agenda</button>
          </div>
          {selectedEvents.length > 0 ? (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {selectedEvents.map((event) => {
                const tone = sourceTone(event.source);
                return (
                  <button key={event.id} type="button" onClick={() => openEvent(event)} className="flex min-w-0 items-start gap-2.5 rounded-lg border border-slate-200 p-2.5 text-left transition hover:bg-slate-50">
                    <span className={'mt-1 h-2.5 w-2.5 shrink-0 rounded-full ' + tone.dot}/>
                    <span className="min-w-0 flex-1">
                      <strong className="block truncate text-xs text-slate-800">{event.title}</strong>
                      <span className="mt-0.5 block text-[10px] text-slate-500">{sourceLabel(event.source)} · {event.category}</span>
                    </span>
                    {event.tentative && <span className="shrink-0 rounded bg-amber-50 px-1.5 py-0.5 text-[9px] font-semibold text-amber-700">Perkiraan</span>}
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="py-5 text-center text-xs text-slate-500">Tidak ada agenda pada tanggal ini.</p>
          )}
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 lg:w-[300px]">
          <h3 className="text-xs font-bold text-slate-800">Sumber kalender</h3>
          <div className="mt-2 space-y-2">
            <a href={SOURCE_LINKS.jabarDocument} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-2 text-[11px] font-medium text-blue-700 hover:underline"><span className="inline-flex items-center gap-1.5"><MapPin size={13}/> Pedoman Dinas Pendidikan Jawa Barat</span><ExternalLink size={12}/></a>
            <a href={SOURCE_LINKS.ministry} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-2 text-[11px] font-medium text-blue-700 hover:underline"><span className="inline-flex items-center gap-1.5"><Landmark size={13}/> Linimasa TKA Kemendikdasmen</span><ExternalLink size={12}/></a>
            <a href={SOURCE_LINKS.jabar} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-2 text-[11px] font-medium text-blue-700 hover:underline"><span className="inline-flex items-center gap-1.5"><BookOpen size={13}/> Ringkasan kalender Jabar 2026/2027</span><ExternalLink size={12}/></a>
          </div>
          <p className="mt-3 border-t border-slate-100 pt-2.5 text-[10px] leading-4 text-slate-500">Agenda resmi Kemendikdasmen ditandai biru, kalender Provinsi Jawa Barat ditandai kuning, dan agenda buatan sekolah ditandai hijau. Tanggal bertanda “Perkiraan” perlu dikonfirmasi kembali melalui edaran terbaru.</p>
        </div>
      </div>

      {dialog === 'form' && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center overflow-y-auto bg-slate-950/50 p-3 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) closeDialog(); }}>
          <form onSubmit={saveAgenda} className="my-auto w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl sm:p-5">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div><h3 className="text-base font-bold text-slate-900">{editingId ? 'Edit agenda sekolah' : 'Tambah agenda sekolah'}</h3><p className="mt-1 text-xs text-slate-500">Agenda ini hanya tersimpan pada simulasi preview.</p></div>
              <button type="button" onClick={closeDialog} className="icon-button h-8 w-8" aria-label="Tutup"><X size={16}/></button>
            </div>
            <div className="space-y-3">
              <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-600">Nama agenda</span><input required autoFocus value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} className="field-control min-h-10" placeholder="Contoh: Rapat koordinasi kurikulum"/></label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-600">Tanggal mulai</span><input type="date" required value={draft.startDate} onChange={(event) => setDraft((current) => ({ ...current, startDate: event.target.value, endDate: current.endDate < event.target.value ? event.target.value : current.endDate }))} className="field-control min-h-10"/></label>
                <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-600">Tanggal selesai</span><input type="date" required min={draft.startDate} value={draft.endDate} onChange={(event) => setDraft((current) => ({ ...current, endDate: event.target.value }))} className="field-control min-h-10"/></label>
              </div>
              <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-600">Kategori</span><select value={draft.category} onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value }))} className="field-control min-h-10"><option>Kegiatan Sekolah</option><option>Rapat</option><option>Penilaian</option><option>e-Rapor</option><option>PKL / UKK</option><option>Libur</option><option>Lainnya</option></select></label>
              <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-600">Keterangan</span><textarea rows={3} value={draft.description} onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))} className="field-control min-h-20 resize-y" placeholder="Keterangan tambahan (opsional)"/></label>
            </div>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={closeDialog} className="button-secondary min-h-10">Batal</button>
              <button type="submit" className="button-primary min-h-10 gap-2"><Plus size={14}/>{editingId ? 'Simpan perubahan' : 'Simpan agenda'}</button>
            </div>
          </form>
        </div>
      )}

      {dialog === 'detail' && activeEvent && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center overflow-y-auto bg-slate-950/50 p-3 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) closeDialog(); }}>
          <div className="my-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className={'inline-flex rounded-full border px-2 py-1 text-[10px] font-semibold ' + sourceTone(activeEvent.source).pill}>{sourceLabel(activeEvent.source)}</span>
                <h3 className="mt-2 text-base font-bold text-slate-900">{activeEvent.title}</h3>
              </div>
              <button type="button" onClick={closeDialog} className="icon-button h-8 w-8" aria-label="Tutup"><X size={16}/></button>
            </div>
            <p className="mt-3 text-xs text-slate-600">{formatDate(activeEvent.startDate)}{activeEvent.endDate !== activeEvent.startDate ? ' – ' + formatDate(activeEvent.endDate) : ''}</p>
            <p className="mt-1 text-[11px] text-slate-500">{activeEvent.category}{activeEvent.tentative ? ' · Tanggal perkiraan' : ''}</p>
            <p className="mt-3 whitespace-pre-line text-sm leading-6 text-slate-700">{activeEvent.description}</p>
            {activeEvent.source === 'school' ? (
              <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
                <button type="button" onClick={deleteAgenda} className="button-secondary min-h-10 gap-1.5 text-rose-700"><Trash2 size={14}/>Hapus</button>
                <div className="flex gap-2"><button type="button" onClick={closeDialog} className="button-secondary min-h-10">Tutup</button><button type="button" onClick={() => openEdit(activeEvent)} className="button-primary min-h-10 gap-1.5"><Pencil size={14}/>Edit agenda</button></div>
              </div>
            ) : (
              <div className="mt-5 flex justify-end"><button type="button" onClick={closeDialog} className="button-secondary min-h-10">Tutup</button></div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
