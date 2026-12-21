import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, Check, ClipboardCheck, Clock3, FileText, RefreshCw, Save, Search, Users } from 'lucide-react';
import { useAuth } from '../AuthContext.jsx';
import { api } from '../api.js';

const STATUS_OPTIONS = [
  { value: 'H', label: 'Hadir', short: 'H', className: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  { value: 'S', label: 'Sakit', short: 'S', className: 'border-sky-200 bg-sky-50 text-sky-700' },
  { value: 'I', label: 'Izin', short: 'I', className: 'border-amber-200 bg-amber-50 text-amber-700' },
  { value: 'A', label: 'Alpa', short: 'A', className: 'border-rose-200 bg-rose-50 text-rose-700' },
  { value: 'D', label: 'Dispensasi', short: 'D', className: 'border-violet-200 bg-violet-50 text-violet-700' }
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
  const [previewNotice, setPreviewNotice] = useState(false);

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
      setError(err.message || 'Jadwal mengajar belum dapat dimuat.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { loadAssignments(); }, [loadAssignments]);

  useEffect(() => {
    if (!selected) {
      setStudents([]);
      setAttendance({});
      return;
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
    <div className="mx-auto w-full max-w-7xl space-y-5 pb-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-brand-700"><CalendarDays size={15}/> AKADEMIK</div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Presensi & Jurnal Mengajar</h1>
          <p className="mt-1 text-sm text-muted">Catat kehadiran siswa dan kegiatan pembelajaran setiap pertemuan.</p>
        </div>
        <button type="button" onClick={loadAssignments} disabled={loading} className="button-secondary inline-flex min-h-10 items-center justify-center gap-2">
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''}/> Muat ulang
        </button>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900">
        <Clock3 size={16} className="mt-0.5 shrink-0"/>
        <p>Mode preview. Daftar kelas dan siswa dibaca dari data penugasan, sedangkan presensi dan jurnal pada halaman ini belum disimpan ke Google Sheets.</p>
      </div>

      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

      <section className="rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex items-center gap-2"><CalendarDays size={17} className="text-brand-700"/><h2 className="text-sm font-semibold text-ink">Pertemuan hari ini</h2></div>
        {loading ? <div className="py-10 text-center text-sm text-muted">Memuat penugasan…</div> : assignments.length === 0 ? (
          <div className="rounded-xl bg-canvas px-4 py-8 text-center text-sm text-muted">Belum ada penugasan mengajar pada periode aktif.</div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="sm:col-span-2 lg:col-span-2"><span className="mb-1.5 block text-xs font-semibold text-slate-600">Kelas dan mata pelajaran</span>
              <select value={selectedKey} onChange={(event) => setSelectedKey(event.target.value)} className="form-input min-h-11 w-full">
                {assignments.map((item) => <option key={item.assignmentId} value={item.assignmentId}>{item.class.className} · {item.subject.subjectName}</option>)}
              </select>
            </label>
            <label><span className="mb-1.5 block text-xs font-semibold text-slate-600">Tanggal</span><input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="form-input min-h-11 w-full"/></label>
            <label><span className="mb-1.5 block text-xs font-semibold text-slate-600">Jam pelajaran</span><select value={period} onChange={(event) => setPeriod(event.target.value)} className="form-input min-h-11 w-full">{['1–2','3–4','5–6','7–8','9–10','11–12'].map((item) => <option key={item}>{item}</option>)}</select></label>
          </div>
        )}
        {selected && <div className="mt-4 flex flex-wrap gap-2 text-xs">
          <span className="rounded-lg bg-brand-50 px-3 py-2 font-semibold text-brand-800">{selected.class.className}</span>
          <span className="rounded-lg bg-slate-100 px-3 py-2 font-medium text-slate-700">{selected.subject.subjectName}</span>
          <span className="rounded-lg bg-slate-100 px-3 py-2 font-medium text-slate-700">{selected.academicYear} · {selected.semester}</span>
        </div>}
      </section>

      <section className="rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="text-sm font-semibold text-ink">Presensi siswa</h2><p className="mt-1 text-xs text-muted">{students.length} siswa pada kelas terpilih</p></div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={setAllPresent} disabled={!students.length || rosterLoading} className="button-secondary inline-flex min-h-9 items-center gap-2 text-xs"><Check size={14}/> Tandai semua hadir</button>
            <label className="relative block"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari siswa…" className="form-input min-h-9 w-full pl-9 text-xs sm:w-52"/></label>
          </div>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {STATUS_OPTIONS.map((option) => <div key={option.value} className="rounded-xl border border-line bg-canvas px-3 py-2"><div className="flex items-center justify-between gap-2"><span className="text-xs text-muted">{option.label}</span><span className="text-sm font-bold tabular-nums text-ink">{totals[option.value] || 0}</span></div></div>)}
        </div>

        {rosterLoading ? <div className="py-10 text-center text-sm text-muted">Memuat daftar siswa…</div> : students.length === 0 ? (
          <div className="rounded-xl bg-canvas px-4 py-10 text-center text-sm text-muted">Pilih penugasan untuk menampilkan daftar siswa.</div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[720px] border-collapse text-left">
              <thead className="bg-slate-50"><tr className="text-[11px] font-semibold uppercase tracking-wide text-slate-500"><th className="w-14 px-3 py-3 text-center">No</th><th className="px-3 py-3">Nama siswa</th><th className="w-32 px-3 py-3">NIS</th><th className="px-3 py-3">Kehadiran</th></tr></thead>
              <tbody className="divide-y divide-line">
                {filteredStudents.map(({ student }, index) => {
                  const current = attendance[student.studentId] || 'H';
                  return <tr key={student.studentId} className="hover:bg-slate-50/70"><td className="px-3 py-3 text-center text-xs text-muted">{index + 1}</td><td className="px-3 py-3 text-sm font-medium text-ink">{student.fullName}</td><td className="px-3 py-3 text-xs tabular-nums text-muted">{student.nis || '—'}</td><td className="px-3 py-3"><div className="flex flex-wrap gap-1.5">{STATUS_OPTIONS.map((option) => <button key={option.value} type="button" onClick={() => markStatus(student.studentId, option.value)} aria-pressed={current === option.value} className={'min-h-8 rounded-lg border px-2.5 text-[11px] font-semibold transition ' + (current === option.value ? option.className + ' ring-1 ring-current/20' : 'border-line bg-white text-slate-500 hover:bg-slate-50')}>{option.label}</button>)}</div></td></tr>;
                })}
              </tbody>
            </table>
            {filteredStudents.length === 0 && <div className="px-4 py-8 text-center text-sm text-muted">Siswa tidak ditemukan.</div>}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex items-center gap-2"><FileText size={17} className="text-brand-700"/><h2 className="text-sm font-semibold text-ink">Jurnal mengajar</h2></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="sm:col-span-2"><span className="mb-1.5 block text-xs font-semibold text-slate-600">Materi / bahasan pembelajaran</span><textarea value={material} onChange={(event) => setMaterial(event.target.value)} rows={3} placeholder="Tuliskan materi yang disampaikan pada pertemuan ini…" className="form-input min-h-24 w-full resize-y"/></label>
          <label className="sm:col-span-2"><span className="mb-1.5 block text-xs font-semibold text-slate-600">Catatan kegiatan belajar mengajar</span><textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={3} placeholder="Catatan singkat proses pembelajaran…" className="form-input min-h-24 w-full resize-y"/></label>
        </div>
        <div className="mt-4 flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs text-muted"><Users size={14} className="mr-1 inline-block"/> {students.length} siswa · {Object.values(attendance).filter((value) => value === 'H').length} hadir</span>
          <button type="button" disabled className="button-primary inline-flex min-h-11 cursor-not-allowed items-center justify-center gap-2 opacity-60" title="Penyimpanan aktif setelah backend GAS modul presensi disiapkan"><Save size={15}/> Simpan presensi & jurnal</button>
        </div>
      </section>
    </div>
  );
}
