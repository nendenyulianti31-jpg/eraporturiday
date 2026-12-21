import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, Check, FileText, RefreshCw, Search, Users } from 'lucide-react';
import { useAuth } from '../AuthContext.jsx';
import { api } from '../api.js';

const STATUS_OPTIONS = [
  { value: 'H', label: 'Hadir', short: 'H', active: 'border-emerald-600 bg-emerald-600 text-white' },
  { value: 'S', label: 'Sakit', short: 'S', active: 'border-sky-600 bg-sky-600 text-white' },
  { value: 'I', label: 'Izin', short: 'I', active: 'border-amber-500 bg-amber-500 text-white' },
  { value: 'A', label: 'Alpa', short: 'A', active: 'border-rose-600 bg-rose-600 text-white' },
  { value: 'D', label: 'Dispensasi', short: 'D', active: 'border-violet-600 bg-violet-600 text-white' }
];

const todayValue = () => {
  const now = new Date();
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
};

export default function TeacherAttendanceJournalPage() {
  const { token } = useAuth();
  const [assignments, setAssignments] = useState([]);
  const [selectedKey, setSelectedKey] = useState('');
  const [students, setStudents] = useState([]);
  const [attendance, setAttendance] = useState({});
  const [date, setDate] = useState(todayValue);
  const [period, setPeriod] = useState('1–2');
  const [material, setMaterial] = useState('');
  const [notes, setNotes] = useState('');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [error, setError] = useState('');

  const selected = useMemo(() => assignments.find((item) => item.assignmentId === selectedKey) || null, [assignments, selectedKey]);

  const loadAssignments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await api.teacherAssignments(token);
      const next = (result.assignments || []).filter((item) => item.class && item.subject);
      setAssignments(next);
      setSelectedKey((current) => next.some((item) => item.assignmentId === current) ? current : next[0]?.assignmentId || '');
    } catch (err) {
      setError(err.message || 'Penugasan belum dapat dimuat.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { loadAssignments(); }, [loadAssignments]);

  useEffect(() => {
    if (!selected) {
      setStudents([]);
      setAttendance({});
      return undefined;
    }
    let active = true;
    setRosterLoading(true);
    setError('');
    api.teacherGradeList(selected.class.classId, selected.subject.subjectId, token)
      .then((result) => {
        if (!active) return;
        const nextStudents = result.students || [];
        setStudents(nextStudents);
        setAttendance(Object.fromEntries(nextStudents.map((item) => [item.student.studentId, 'H'])));
      })
      .catch((err) => { if (active) setError(err.message || 'Daftar siswa belum dapat dimuat.'); })
      .finally(() => { if (active) setRosterLoading(false); });
    return () => { active = false; };
  }, [selected, token]);

  const filteredStudents = useMemo(() => {
    const value = query.trim().toLocaleLowerCase('id-ID');
    if (!value) return students;
    return students.filter(({ student }) => [student.fullName, student.nis].some((item) => String(item || '').toLocaleLowerCase('id-ID').includes(value)));
  }, [students, query]);

  const totals = useMemo(() => STATUS_OPTIONS.reduce((result, option) => {
    result[option.value] = students.filter(({ student }) => (attendance[student.studentId] || 'H') === option.value).length;
    return result;
  }, {}), [students, attendance]);

  function setAllPresent() {
    setAttendance(Object.fromEntries(students.map(({ student }) => [student.studentId, 'H'])));
  }

  function markStatus(studentId, status) {
    setAttendance((current) => ({ ...current, [studentId]: status }));
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-4 pb-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">Presensi & Jurnal Mengajar</h1>
          <p className="mt-1 text-xs text-muted sm:text-sm">Catat kehadiran dan materi pembelajaran.</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-semibold text-amber-800">Preview</span>
          <button type="button" onClick={loadAssignments} disabled={loading} aria-label="Muat ulang penugasan" title="Muat ulang" className="icon-button">
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''}/>
          </button>
        </div>
      </header>

      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">{error}</div>}

      <section className="rounded-2xl border border-line bg-white p-3 shadow-sm sm:p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,.8fr)_minmax(0,.7fr)]">
          <label className="min-w-0">
            <span className="mb-1 block text-[11px] font-semibold text-slate-500">Kelas · Mata Pelajaran</span>
            <select value={selectedKey} onChange={(event) => setSelectedKey(event.target.value)} disabled={loading || !assignments.length} className="form-input min-h-11 w-full text-sm">
              {loading && <option value="">Memuat penugasan…</option>}
              {!loading && assignments.length === 0 && <option value="">Belum ada penugasan</option>}
              {assignments.map((item) => <option key={item.assignmentId} value={item.assignmentId}>{item.class.className} · {item.subject.subjectName}</option>)}
            </select>
          </label>
          <label className="min-w-0">
            <span className="mb-1 block text-[11px] font-semibold text-slate-500">Tanggal</span>
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="form-input min-h-11 w-full text-sm"/>
          </label>
          <label className="min-w-0">
            <span className="mb-1 block text-[11px] font-semibold text-slate-500">Jam Pelajaran</span>
            <select value={period} onChange={(event) => setPeriod(event.target.value)} className="form-input min-h-11 w-full text-sm">
              {['1–2','3–4','5–6','7–8','9–10','11–12'].map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
        <div className="border-b border-line p-3 sm:p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <Users size={17} className="text-brand-700"/>
              <h2 className="text-sm font-semibold text-ink">Kehadiran Siswa</h2>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">{students.length}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="relative min-w-0 flex-1 sm:flex-none">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari siswa" aria-label="Cari siswa" className="form-input min-h-9 w-full pl-8 text-xs sm:w-48"/>
              </label>
              <button type="button" onClick={setAllPresent} disabled={!students.length || rosterLoading} className="button-secondary inline-flex min-h-9 items-center gap-1.5 px-3 text-xs">
                <Check size={14}/> Semua Hadir
              </button>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {STATUS_OPTIONS.map((option) => (
              <span key={option.value} className="inline-flex items-center gap-1.5 rounded-lg bg-canvas px-2.5 py-1.5 text-[11px]">
                <span className="font-semibold text-slate-600">{option.label}</span>
                <strong className="tabular-nums text-ink">{totals[option.value] || 0}</strong>
              </span>
            ))}
          </div>
        </div>

        {rosterLoading ? <div className="py-12 text-center text-sm text-muted">Memuat siswa…</div> : students.length === 0 ? (
          <div className="px-4 py-12 text-center text-sm text-muted">Pilih penugasan untuk melihat siswa.</div>
        ) : filteredStudents.length === 0 ? (
          <div className="px-4 py-10 text-center text-sm text-muted">Siswa tidak ditemukan.</div>
        ) : (
          <div className="divide-y divide-line">
            {filteredStudents.map(({ student }, index) => {
              const current = attendance[student.studentId] || 'H';
              return (
                <div key={student.studentId} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2.5 px-3 py-3 transition-colors hover:bg-slate-50/70 sm:px-4">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-[11px] font-bold text-brand-700">{String(index + 1).padStart(2, '0')}</span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-ink sm:text-sm">{student.fullName}</p>
                      <p className="mt-0.5 truncate text-[10px] text-muted">NIS {student.nis || '—'}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {STATUS_OPTIONS.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => markStatus(student.studentId, option.value)}
                        aria-label={option.label + ' - ' + student.fullName}
                        aria-pressed={current === option.value}
                        title={option.label}
                        className={'flex h-9 w-9 items-center justify-center rounded-lg border text-xs font-bold transition sm:h-9 sm:w-10 ' + (current === option.value ? option.active + ' shadow-sm' : 'border-line bg-white text-slate-500 hover:border-slate-300 hover:bg-slate-50')}
                      >{option.short}</button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-line bg-white p-3 shadow-sm sm:p-4">
        <div className="mb-3 flex items-center gap-2">
          <FileText size={17} className="text-brand-700"/>
          <h2 className="text-sm font-semibold text-ink">Jurnal Mengajar</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="min-w-0">
            <span className="mb-1 block text-[11px] font-semibold text-slate-500">Materi Pembelajaran</span>
            <textarea value={material} onChange={(event) => setMaterial(event.target.value)} rows={3} placeholder="Materi yang diajarkan…" className="form-input min-h-24 w-full resize-y text-sm"/>
          </label>
          <label className="min-w-0">
            <span className="mb-1 block text-[11px] font-semibold text-slate-500">Catatan</span>
            <textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={3} placeholder="Catatan pembelajaran…" className="form-input min-h-24 w-full resize-y text-sm"/>
          </label>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
          <span className="text-[11px] text-muted">{students.length} siswa · {totals.H || 0} hadir</span>
          <button type="button" disabled title="Belum aktif pada preview" className="button-primary inline-flex min-h-10 cursor-not-allowed items-center justify-center gap-2 px-4 opacity-60">
            <Check size={15}/> Simpan
          </button>
        </div>
      </section>
    </div>
  );
}
