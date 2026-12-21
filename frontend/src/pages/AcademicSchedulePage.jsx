import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CalendarDays, Clock3, DoorOpen, GraduationCap, Plus, Search, Pencil, Trash2,
  Users, BookOpen, AlertTriangle, CheckCircle2, X, SlidersHorizontal, ChevronDown
} from 'lucide-react';

const DAYS = [
  { value: 'SENIN', label: 'Senin' },
  { value: 'SELASA', label: 'Selasa' },
  { value: 'RABU', label: 'Rabu' },
  { value: 'KAMIS', label: 'Kamis' },
  { value: 'JUMAT', label: 'Jumat' },
  { value: 'SABTU', label: 'Sabtu' }
];

const EMPTY_FORM = {
  day: 'SENIN',
  startPeriod: '1',
  endPeriod: '2',
  classId: '',
  subjectId: '',
  teacherId: '',
  room: ''
};


function SearchableSelect({ label, value, options, onChange, placeholder }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [position, setPosition] = useState(null);
  const triggerRef = useRef(null);
  const dropdownRef = useRef(null);
  const searchRef = useRef(null);

  const selected = options.find((option) => String(option.value) === String(value));
  const filteredOptions = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase('id-ID');
    if (!normalizedQuery) return options;
    return options.filter((option) =>
      String(option.searchText || option.label).toLocaleLowerCase('id-ID').includes(normalizedQuery)
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) return undefined;

    const updatePosition = () => {
      const rect = triggerRef.current && triggerRef.current.getBoundingClientRect();
      if (!rect) return;

      const padding = 12;
      const spaceBelow = window.innerHeight - rect.bottom - padding;
      const spaceAbove = rect.top - padding;
      const placeAbove = spaceBelow < 220 && spaceAbove > spaceBelow;
      const availableSpace = placeAbove ? spaceAbove : spaceBelow;
      const maxHeight = Math.max(132, Math.min(340, availableSpace - 8));
      const width = Math.min(rect.width, window.innerWidth - padding * 2);
      const left = Math.max(padding, Math.min(rect.left, window.innerWidth - width - padding));

      setPosition({
        left: left,
        width: width,
        top: placeAbove ? Math.max(padding, rect.top - maxHeight - 6) : rect.bottom + 6,
        maxHeight: maxHeight
      });
    };

    updatePosition();
    const focusFrame = window.requestAnimationFrame(() => {
      if (searchRef.current) searchRef.current.focus();
    });
    const handlePointerDown = (event) => {
      if (triggerRef.current && triggerRef.current.contains(event.target)) return;
      if (dropdownRef.current && dropdownRef.current.contains(event.target)) return;
      setOpen(false);
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };

    window.addEventListener('resize', updatePosition);
    document.addEventListener('scroll', updatePosition, true);
    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      window.cancelAnimationFrame(focusFrame);
      window.removeEventListener('resize', updatePosition);
      document.removeEventListener('scroll', updatePosition, true);
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  function toggleDropdown() {
    setQuery('');
    setOpen((current) => !current);
  }

  function chooseOption(option) {
    onChange(option.value);
    setQuery('');
    setOpen(false);
  }

  return (
    <div className="relative min-w-0">
      <span className="form-label">{label}</span>
      <button
        ref={triggerRef}
        type="button"
        className="field-control flex w-full items-center justify-between gap-3 text-left"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={toggleDropdown}
      >
        <span className={selected ? 'min-w-0 truncate text-ink' : 'min-w-0 truncate text-slate-400'}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown size={16} className={'shrink-0 text-slate-500 transition-transform ' + (open ? 'rotate-180' : '')} />
      </button>

      {open && position && createPortal(
        <div
          ref={dropdownRef}
          role="dialog"
          aria-label={'Pencarian ' + label}
          className="fixed z-[1300] flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
          style={{ left: position.left, top: position.top, width: position.width, maxHeight: position.maxHeight }}
        >
          <div className="shrink-0 border-b border-slate-100 bg-white p-2.5">
            <div className="relative">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={'Cari ' + label.toLocaleLowerCase('id-ID') + '…'}
                aria-label={'Cari ' + label}
                className="field-control min-h-10 w-full pl-9"
              />
            </div>
          </div>
          <div role="listbox" aria-label={label} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5">
            {filteredOptions.length ? filteredOptions.map((option) => {
              const isSelected = String(option.value) === String(value);
              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => chooseOption(option)}
                  className={'flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition hover:bg-brand-50 ' + (isSelected ? 'bg-brand-50 font-semibold text-brand-800' : 'text-slate-700')}
                >
                  <span className="min-w-0 break-words">{option.label}</span>
                  {isSelected && <CheckCircle2 size={15} className="shrink-0 text-brand-600" />}
                </button>
              );
            }) : (
              <p className="px-3 py-7 text-center text-xs text-muted">Data tidak ditemukan.</p>
            )}
          </div>
          <div className="shrink-0 border-t border-slate-100 px-3 py-2 text-[10px] text-muted">
            {filteredOptions.length} pilihan
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

function active(record) {
  return record?.isActive === undefined || record?.isActive === null ||
    record.isActive === true || String(record.isActive).toLowerCase() === 'true' || String(record.isActive) === '1';
}

function periodsOverlap(a, b) {
  return Number(a.startPeriod) <= Number(b.endPeriod) && Number(b.startPeriod) <= Number(a.endPeriod);
}

function jpCount(item) {
  return Math.max(0, Number(item.endPeriod) - Number(item.startPeriod) + 1);
}

function displayDay(day) {
  return DAYS.find((item) => item.value === day)?.label || day;
}

function displaySemester(semester) {
  return semester === 'GANJIL' ? 'Ganjil' : semester === 'GENAP' ? 'Genap' : semester;
}

function StatCard({ label, value, note, icon: Icon }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-medium text-muted">{label}</p>
        <span className="rounded-xl bg-brand-50 p-2 text-brand-700"><Icon size={17}/></span>
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight text-ink tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-muted">{note}</p>
    </div>
  );
}

export default function AcademicSchedulePage({ activeYear, activeSemester, classes = [], subjects = [], teachers = [] }) {
  const availableClasses = useMemo(() => classes.filter(active), [classes]);
  const availableSubjects = useMemo(() => subjects.filter(active), [subjects]);
  const availableTeachers = useMemo(
    () => teachers.filter((item) => active(item) && item.roles?.includes('GURU_MAPEL')),
    [teachers]
  );

  const [schedules, setSchedules] = useState([]);
  const [dayFilter, setDayFilter] = useState('SEMUA');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [maxWeeklyPeriods, setMaxWeeklyPeriods] = useState(40);
  const [maxInput, setMaxInput] = useState('40');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!modalOpen) return undefined;

    const bodyOverflow = document.body.style.overflow;
    const htmlOverflow = document.documentElement.style.overflow;
    const bodyPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;

    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      const currentPaddingRight = window.getComputedStyle(document.body).paddingRight;
      document.body.style.paddingRight = `calc(${currentPaddingRight} + ${scrollbarWidth}px)`;
    }

    return () => {
      document.body.style.overflow = bodyOverflow;
      document.documentElement.style.overflow = htmlOverflow;
      document.body.style.paddingRight = bodyPaddingRight;
    };
  }, [modalOpen]);

  const year = activeYear || '—';
  const semester = activeSemester || 'GANJIL';

  const inPeriod = useMemo(
    () => schedules.filter((item) => item.academicYear === year && item.semester === semester),
    [schedules, year, semester]
  );

  const getClassName = (id) => availableClasses.find((item) => String(item.classId) === String(id))?.className || 'Kelas tidak ditemukan';
  const getSubjectName = (id) => {
    const subject = availableSubjects.find((item) => String(item.subjectId) === String(id));
    return subject ? (subject.subjectName || subject.code) : 'Mapel tidak ditemukan';
  };
  const getTeacherName = (id) => availableTeachers.find((item) => String(item.userId) === String(id))?.fullName || 'Guru tidak ditemukan';

  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('id-ID');
    return inPeriod
      .filter((item) => dayFilter === 'SEMUA' || item.day === dayFilter)
      .filter((item) => {
        if (!query) return true;
        const text = [
          getClassName(item.classId), getSubjectName(item.subjectId),
          getTeacherName(item.teacherId), item.room, displayDay(item.day)
        ].join(' ').toLocaleLowerCase('id-ID');
        return text.includes(query);
      })
      .sort((a, b) => DAYS.findIndex((item) => item.value === a.day) - DAYS.findIndex((item) => item.value === b.day) ||
        Number(a.startPeriod) - Number(b.startPeriod));
  }, [inPeriod, dayFilter, search, availableClasses, availableSubjects, availableTeachers]);

  const stats = useMemo(() => ({
    schedules: inPeriod.length,
    teachers: new Set(inPeriod.map((item) => item.teacherId)).size,
    rooms: new Set(inPeriod.map((item) => String(item.room || '').trim().toLowerCase()).filter(Boolean)).size,
    periods: inPeriod.reduce((sum, item) => sum + jpCount(item), 0)
  }), [inPeriod]);

  function openCreate() {
    setEditingId('');
    setForm({
      ...EMPTY_FORM,
      classId: availableClasses[0]?.classId || '',
      subjectId: availableSubjects[0]?.subjectId || '',
      teacherId: availableTeachers[0]?.userId || ''
    });
    setFormError('');
    setModalOpen(true);
  }

  function openEdit(item) {
    setEditingId(item.id);
    setForm({
      day: item.day,
      startPeriod: String(item.startPeriod),
      endPeriod: String(item.endPeriod),
      classId: item.classId,
      subjectId: item.subjectId,
      teacherId: item.teacherId,
      room: item.room || ''
    });
    setFormError('');
    setModalOpen(true);
  }

  function submitSchedule(event) {
    event.preventDefault();
    setFormError('');
    const startPeriod = Number(form.startPeriod);
    const endPeriod = Number(form.endPeriod);
    if (!form.classId || !form.subjectId || !form.teacherId || !String(form.room || '').trim()) {
      setFormError('Kelas, mata pelajaran, guru, dan ruangan wajib diisi.');
      return;
    }
    if (!Number.isInteger(startPeriod) || !Number.isInteger(endPeriod) || startPeriod < 1 || endPeriod > 12 || startPeriod > endPeriod) {
      setFormError('Rentang jam pelajaran harus berupa angka 1–12 dan jam selesai tidak boleh lebih awal.');
      return;
    }

    const candidate = {
      ...form,
      startPeriod,
      endPeriod,
      room: String(form.room).trim(),
      academicYear: year,
      semester
    };
    const otherSchedules = inPeriod.filter((item) => item.id !== editingId);
    const overlaps = otherSchedules.filter((item) => item.day === candidate.day && periodsOverlap(item, candidate));

    const teacherConflict = overlaps.find((item) => String(item.teacherId) === String(candidate.teacherId));
    if (teacherConflict) {
      setFormError(getTeacherName(candidate.teacherId) + ' sudah memiliki jadwal pada ' + displayDay(candidate.day) +
        ', JP ' + teacherConflict.startPeriod + '–' + teacherConflict.endPeriod + '.');
      return;
    }

    const roomConflict = overlaps.find((item) => String(item.room || '').trim().toLowerCase() === candidate.room.toLowerCase());
    if (roomConflict) {
      setFormError('Ruangan ' + candidate.room + ' sudah digunakan kelas ' + getClassName(roomConflict.classId) +
        ' pada hari dan jam tersebut.');
      return;
    }

    const classConflict = overlaps.find((item) => String(item.classId) === String(candidate.classId));
    if (classConflict) {
      setFormError(getClassName(candidate.classId) + ' sudah memiliki jadwal lain pada rentang jam tersebut.');
      return;
    }

    const teacherPeriods = otherSchedules
      .filter((item) => String(item.teacherId) === String(candidate.teacherId))
      .reduce((sum, item) => sum + jpCount(item), 0) + jpCount(candidate);
    if (teacherPeriods > maxWeeklyPeriods) {
      setFormError(getTeacherName(candidate.teacherId) + ' akan mencapai ' + teacherPeriods +
        ' JP/minggu, melebihi batas ' + maxWeeklyPeriods + ' JP.');
      return;
    }

    const next = {
      ...candidate,
      id: editingId || (globalThis.crypto?.randomUUID?.() || 'jadwal-' + Date.now() + '-' + Math.random().toString(36).slice(2)),
      updatedAt: new Date().toISOString()
    };
    setSchedules((current) => editingId
      ? current.map((item) => item.id === editingId ? next : item)
      : [...current, next]);
    setModalOpen(false);
    setNotice(editingId ? 'Jadwal berhasil diperbarui pada pratinjau.' : 'Jadwal berhasil ditambahkan pada pratinjau.');
  }

  function removeSchedule(item) {
    if (!window.confirm('Hapus jadwal ' + getClassName(item.classId) + ' · ' + getSubjectName(item.subjectId) + '?')) return;
    setSchedules((current) => current.filter((row) => row.id !== item.id));
    setNotice('Jadwal dihapus dari pratinjau.');
  }

  function applyMaxLoad(event) {
    event.preventDefault();
    const value = Number(maxInput);
    if (!Number.isInteger(value) || value < 1 || value > 60) {
      setNotice('Batas JP harus berupa angka 1–60.');
      return;
    }
    setMaxWeeklyPeriods(value);
    setNotice('Batas beban mengajar diterapkan pada pratinjau.');
  }

  const missingMaster = !availableClasses.length || !availableSubjects.length || !availableTeachers.length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-2xl border border-brand-100 bg-brand-50/70 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
        <div className="flex min-w-0 gap-3">
          <div className="rounded-xl bg-white p-2.5 text-brand-700 shadow-sm"><CalendarDays size={19}/></div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-brand-950">Jadwal KBM · Mode Pratinjau</h2>
            <p className="mt-1 max-w-3xl text-xs leading-5 text-brand-900/80">
              Jadwal dapat dicoba tambah, ubah, dan hapus. Perubahan saat ini hanya berada di browser dan belum disimpan ke Google Sheets.
              Periode mengikuti pengaturan Sekolah &amp; Periode yang sedang aktif.
            </p>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-brand-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-brand-800">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500"/> Belum terhubung ke database
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" data-motion-stagger>
        <StatCard label="Jadwal tersusun" value={stats.schedules} note="Pada periode aktif" icon={CalendarDays}/>
        <StatCard label="Guru terjadwal" value={stats.teachers} note="Guru berbeda" icon={Users}/>
        <StatCard label="Ruangan digunakan" value={stats.rooms} note="Ruang / bengkel / lab" icon={DoorOpen}/>
        <StatCard label="Total jam pelajaran" value={stats.periods} note="Akumulasi JP per minggu" icon={Clock3}/>
      </div>

      <section className="rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <p className="text-xs font-medium text-brand-600">Periode jadwal</p>
            <h3 className="mt-1 text-lg font-semibold text-ink">{year}</h3>
            <p className="text-xs text-muted">Semester {displaySemester(semester)}</p>
          </div>
          <form onSubmit={applyMaxLoad} className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <label className="block">
              <span className="form-label">Batas maksimal beban guru / minggu</span>
              <input type="number" min="1" max="60" value={maxInput} onChange={(event) => setMaxInput(event.target.value)}
                className="field-control min-h-10 w-full sm:w-40" aria-label="Batas JP maksimal per guru per minggu"/>
            </label>
            <button type="submit" className="button-secondary min-h-10 justify-center gap-2"><SlidersHorizontal size={15}/>Terapkan batas</button>
          </form>
        </div>
        <p className="mt-3 rounded-xl bg-canvas px-3 py-2.5 text-[11px] leading-5 text-muted">
          Validasi pratinjau menolak bentrok guru, ruangan, dan kelas pada hari serta rentang JP yang sama. Beban mingguan dihitung dari total JP seluruh jadwal guru pada periode ini.
        </p>
      </section>

      <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:p-5 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-ink">Daftar jadwal mingguan</h3>
            <p className="mt-1 text-xs text-muted">Atur kelas, mata pelajaran, pengampu, jam pelajaran, dan ruang belajar.</p>
          </div>
          <button type="button" onClick={openCreate} disabled={missingMaster} className="button-primary inline-flex min-h-10 items-center justify-center gap-2">
            <Plus size={16}/>Tambah jadwal
          </button>
        </div>

        {notice && <div role="status" className="mx-4 mt-4 flex items-start gap-2 rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-800 sm:mx-5"><CheckCircle2 size={15} className="mt-0.5 shrink-0"/><span className="flex-1">{notice}</span><button type="button" onClick={() => setNotice('')} aria-label="Tutup pemberitahuan"><X size={14}/></button></div>}

        <div className="flex flex-col gap-3 border-b border-line px-4 py-3 sm:px-5">
          <div className="relative max-w-md">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari kelas, mapel, guru, atau ruang…" className="field-control min-h-10 pl-9"/>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={() => setDayFilter('SEMUA')} className={'rounded-lg px-3 py-2 text-xs font-semibold transition ' + (dayFilter === 'SEMUA' ? 'bg-brand-600 text-white' : 'bg-canvas text-slate-600 hover:bg-slate-100')}>Semua hari</button>
            {DAYS.map((day) => <button type="button" key={day.value} onClick={() => setDayFilter(day.value)}
              className={'rounded-lg px-3 py-2 text-xs font-semibold transition ' + (dayFilter === day.value ? 'bg-brand-600 text-white' : 'bg-canvas text-slate-600 hover:bg-slate-100')}>{day.label}</button>)}
          </div>
        </div>

        {missingMaster ? (
          <div className="p-6">
            <div className="flex items-start gap-3 rounded-xl border border-amber-100 bg-amber-50 p-4 text-amber-900">
              <AlertTriangle size={18} className="mt-0.5 shrink-0"/>
              <div><p className="text-sm font-semibold">Master data belum lengkap</p><p className="mt-1 text-xs leading-5">Pastikan sudah ada kelas aktif, mata pelajaran aktif, serta akun guru dengan hak akses Guru Mata Pelajaran. Master data yang digunakan tetap berasal dari e-Rapor.</p></div>
            </div>
          </div>
        ) : filtered.length ? (
          <div className="grid gap-3 p-4 sm:p-5 lg:grid-cols-2" data-motion-stagger>
            {filtered.map((item) => (
              <article key={item.id} className="rounded-xl border border-line bg-white p-4 transition hover:border-brand-200 hover:shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-brand-50 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-brand-700">{displayDay(item.day)}</span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink"><Clock3 size={13}/>JP {item.startPeriod}–{item.endPeriod}</span>
                    </div>
                    <h4 className="mt-3 break-words text-sm font-semibold text-ink">{getSubjectName(item.subjectId)}</h4>
                    <p className="mt-1 text-xs text-muted">{getClassName(item.classId)}</p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button type="button" onClick={() => openEdit(item)} className="icon-button" title="Edit jadwal" aria-label="Edit jadwal"><Pencil size={15}/></button>
                    <button type="button" onClick={() => removeSchedule(item)} className="icon-button text-slate-400 hover:bg-red-50 hover:text-red-600" title="Hapus jadwal" aria-label="Hapus jadwal"><Trash2 size={15}/></button>
                  </div>
                </div>
                <div className="mt-4 grid gap-2 border-t border-line pt-3 sm:grid-cols-2">
                  <div className="flex min-w-0 items-center gap-2 text-xs text-slate-600"><GraduationCap size={14} className="shrink-0 text-slate-400"/><span className="truncate">{getTeacherName(item.teacherId)}</span></div>
                  <div className="flex min-w-0 items-center gap-2 text-xs text-slate-600"><DoorOpen size={14} className="shrink-0 text-slate-400"/><span className="truncate">{item.room}</span></div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="px-5 py-14 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-canvas text-slate-400"><CalendarDays size={21}/></div>
            <h4 className="mt-3 text-sm font-semibold text-ink">{inPeriod.length ? 'Jadwal tidak ditemukan' : 'Belum ada jadwal KBM'}</h4>
            <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-muted">{inPeriod.length ? 'Ubah kata kunci atau filter hari untuk melihat jadwal lainnya.' : 'Mulai dengan menambahkan jadwal kelas. Entri yang dibuat di sini masih berupa data pratinjau.'}</p>
            {!inPeriod.length && <button type="button" onClick={openCreate} disabled={missingMaster} className="button-primary mt-4 inline-flex items-center gap-2"><Plus size={15}/>Tambah jadwal pertama</button>}
          </div>
        )}
        <div className="border-t border-line px-4 py-3 text-[11px] text-muted sm:px-5">
          Menampilkan {filtered.length} dari {inPeriod.length} jadwal pada periode aktif.
        </div>
      </section>

      {modalOpen && createPortal(
        <div className="modal-overlay !fixed !inset-0 !z-[1200] !flex !items-center !justify-center !overflow-hidden !p-3 sm:!p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) setModalOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="academic-schedule-modal-title" className="modal-panel modal-panel-enter !my-auto !flex !h-auto !max-h-[calc(100dvh-1.5rem)] !w-full !max-w-xl !flex-col !overflow-hidden sm:!max-h-[calc(100dvh-3rem)]">
            <div className="modal-header shrink-0">
              <div><h3 id="academic-schedule-modal-title" className="font-bold text-ink">{editingId ? 'Edit jadwal KBM' : 'Tambah jadwal KBM'}</h3><p className="mt-1 text-xs text-muted">{year} · Semester {displaySemester(semester)}</p></div>
              <button type="button" onClick={() => setModalOpen(false)} className="icon-button" aria-label="Tutup"><X size={16}/></button>
            </div>
            <form onSubmit={submitSchedule} className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <div className="modal-content !min-h-0 !flex-1 !overflow-y-auto !overscroll-contain" style={{ WebkitOverflowScrolling: "touch" }}><div className="grid gap-3 sm:grid-cols-2">
                {formError && <p role="alert" className="sm:col-span-2 rounded-lg border border-red-100 bg-red-50 px-3 py-2.5 text-xs leading-5 text-red-700">{formError}</p>}
                <label className="block"><span className="form-label">Hari</span><select className="field-control" value={form.day} onChange={(event) => setForm((current) => ({ ...current, day: event.target.value }))}>{DAYS.map((day) => <option key={day.value} value={day.value}>{day.label}</option>)}</select></label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block"><span className="form-label">Jam mulai (ke-)</span><select className="field-control" value={form.startPeriod} onChange={(event) => setForm((current) => ({ ...current, startPeriod: event.target.value, endPeriod: Math.max(Number(event.target.value), Number(current.endPeriod)) > 12 ? '12' : String(Math.max(Number(event.target.value), Number(current.endPeriod))) }))}>{Array.from({ length: 12 }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1}</option>)}</select></label>
                  <label className="block"><span className="form-label">Jam selesai (ke-)</span><select className="field-control" value={form.endPeriod} onChange={(event) => setForm((current) => ({ ...current, endPeriod: event.target.value }))}>{Array.from({ length: 12 }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1}</option>)}</select></label>
                </div>
                <label className="block"><span className="form-label">Kelas / Rombel</span><select required className="field-control" value={form.classId} onChange={(event) => setForm((current) => ({ ...current, classId: event.target.value }))}><option value="">Pilih kelas</option>{availableClasses.map((item) => <option key={item.classId} value={item.classId}>{item.className}</option>)}</select></label>
                <SearchableSelect
                  label="Mata pelajaran"
                  value={form.subjectId}
                  placeholder="Pilih mata pelajaran"
                  options={availableSubjects.map((item) => ({
                    value: item.subjectId,
                    label: (item.code ? item.code + ' · ' : '') + (item.subjectName || ''),
                    searchText: (item.code || '') + ' ' + (item.subjectName || '')
                  }))}
                  onChange={(value) => setForm((current) => ({ ...current, subjectId: value }))}
                />
                <SearchableSelect
                  label="Guru pengampu"
                  value={form.teacherId}
                  placeholder="Pilih guru"
                  options={availableTeachers.map((item) => ({
                    value: item.userId,
                    label: item.fullName,
                    searchText: item.fullName
                  }))}
                  onChange={(value) => setForm((current) => ({ ...current, teacherId: value }))}
                />
                <label className="block"><span className="form-label">Ruangan / Bengkel / Lab</span><input required maxLength={100} className="field-control" placeholder="Contoh: Lab Komputer 1" value={form.room} onChange={(event) => setForm((current) => ({ ...current, room: event.target.value }))}/></label>
                <div className="sm:col-span-2 rounded-xl bg-canvas px-3 py-2.5 text-[11px] leading-5 text-muted">Durasi jadwal ini: <strong className="text-ink">{Math.max(0, Number(form.endPeriod) - Number(form.startPeriod) + 1)} JP</strong>. Konflik diperiksa sebelum data pratinjau ditambahkan.</div>
              </div></div>
              <div className="modal-footer shrink-0"><button type="button" onClick={() => setModalOpen(false)} className="button-secondary">Batal</button><button type="submit" className="button-primary gap-2"><CheckCircle2 size={15}/>{editingId ? 'Simpan perubahan' : 'Tambah jadwal'}</button></div>
            </form>
          </section>
        </div>,
        document.body
      )}
    </div>
  );
}
