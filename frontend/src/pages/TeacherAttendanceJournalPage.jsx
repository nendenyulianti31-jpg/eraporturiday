import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarDays, Check, ClipboardList, FileText, Link2, RefreshCw,
  Search, UploadCloud, Users, X
} from 'lucide-react';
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

const formatFileSize = (size) => size < 1024 * 1024
  ? Math.max(1, Math.round(size / 1024)) + ' KB'
  : (size / (1024 * 1024)).toFixed(1) + ' MB';

export default function TeacherAttendanceJournalPage() {
  const { token } = useAuth();
  const [assignments, setAssignments] = useState([]);
  const [selectedKey, setSelectedKey] = useState('');
  const [students, setStudents] = useState([]);
  const [attendance, setAttendance] = useState({});
  const [date, setDate] = useState(todayValue);
  const [period, setPeriod] = useState('1–2');
  const [activity, setActivity] = useState('');
  const [material, setMaterial] = useState('');
  const [classNotes, setClassNotes] = useState('');
  const [reflection, setReflection] = useState('');
  const [documentationUrl, setDocumentationUrl] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState('attendance');
  const [loading, setLoading] = useState(true);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [error, setError] = useState('');

  const selected = useMemo(() => assignments.find((item) => item.assignmentId === selectedKey) || null, [assignments, selectedKey]);
  const weekday = useMemo(() => {
    const parsed = new Date(date + 'T00:00:00');
    return Number.isNaN(parsed.getTime()) ? '—' : new Intl.DateTimeFormat('id-ID', { weekday: 'long' }).format(parsed);
  }, [date]);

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
        setAttendance(Object.fromEntries(nextStudents.map((item) => [item.student.studentId, ''])));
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
    result[option.value] = students.filter(({ student }) => attendance[student.studentId] === option.value).length;
    return result;
  }, {}), [students, attendance]);

  function setAllPresent() {
    setAttendance(Object.fromEntries(students.map(({ student }) => [student.studentId, 'H'])));
  }

  function markStatus(studentId, status) {
    setAttendance((current) => ({ ...current, [studentId]: status }));
  }

  function addAttachments(event) {
    const picked = Array.from(event.target.files || []);
    const tooLarge = picked.filter((file) => file.size > 10 * 1024 * 1024);
    if (tooLarge.length) setError('Ukuran setiap berkas dokumentasi maksimal 10 MB.');
    else if (picked.length) setError('');
    setAttachments((current) => {
      const valid = picked.filter((file) => file.size <= 10 * 1024 * 1024);
      const combined = [...current, ...valid];
      return combined.filter((file, index) => combined.findIndex((item) => item.name === file.name && item.size === file.size && item.lastModified === file.lastModified) === index);
    });
    event.target.value = '';
  }

  function removeAttachment(indexToRemove) {
    setAttachments((current) => current.filter((_, index) => index !== indexToRemove));
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-4 pb-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">Administrasi Guru Harian</h1>
          <p className="mt-1 text-xs text-muted sm:text-sm">Presensi, jurnal, dan dokumentasi pembelajaran.</p>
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
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1.55fr)_minmax(0,.8fr)_minmax(0,.8fr)]">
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
            <input type="date" value={date} onChange={(event) => { setDate(event.target.value); setAttendance(Object.fromEntries(students.map(({ student }) => [student.studentId, '']))); }} className="form-input min-h-11 w-full text-sm"/>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <div className="min-w-0">
              <span className="mb-1 block text-[11px] font-semibold text-slate-500">Hari</span>
              <div className="flex min-h-11 items-center gap-2 rounded-lg border border-line bg-canvas px-3 text-sm font-semibold capitalize text-ink"><CalendarDays size={15} className="shrink-0 text-brand-700"/><span className="truncate">{weekday}</span></div>
            </div>
            <label className="min-w-0">
              <span className="mb-1 block text-[11px] font-semibold text-slate-500">Jam</span>
              <select value={period} onChange={(event) => setPeriod(event.target.value)} className="form-input min-h-11 w-full text-sm">
                {['1–2','3–4','5–6','7–8','9–10','11–12'].map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
          </div>
        </div>
      </section>

      <div className="flex gap-1 rounded-xl border border-line bg-slate-100 p-1" role="tablist" aria-label="Administrasi guru harian">
        <button type="button" role="tab" aria-selected={activeTab === 'attendance'} onClick={() => setActiveTab('attendance')} className={'flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg px-3 text-xs font-semibold transition sm:text-sm ' + (activeTab === 'attendance' ? 'bg-white text-brand-800 shadow-sm' : 'text-slate-500 hover:text-ink')}>
          <Users size={15}/> Presensi
        </button>
        <button type="button" role="tab" aria-selected={activeTab === 'journal'} onClick={() => setActiveTab('journal')} className={'flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg px-3 text-xs font-semibold transition sm:text-sm ' + (activeTab === 'journal' ? 'bg-white text-brand-800 shadow-sm' : 'text-slate-500 hover:text-ink')}>
          <ClipboardList size={15}/> Jurnal & Dokumentasi
        </button>
      </div>

      {activeTab === 'attendance' ? (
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
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px]"><span className="font-semibold text-slate-600">Belum</span><strong className="tabular-nums text-ink">{Math.max(0, students.length - Object.values(totals).reduce((sum, value) => sum + value, 0))}</strong></span>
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
                const current = attendance[student.studentId] || '';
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
      ) : (
        <section className="space-y-3">
          <div className="rounded-2xl border border-line bg-white p-3 shadow-sm sm:p-4">
            <div className="mb-3 flex items-center gap-2">
              <ClipboardList size={17} className="text-brand-700"/>
              <h2 className="text-sm font-semibold text-ink">Jurnal Pembelajaran</h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="min-w-0">
                <span className="mb-1 block text-[11px] font-semibold text-slate-500">Kegiatan</span>
                <textarea value={activity} onChange={(event) => setActivity(event.target.value)} rows={3} placeholder="Kegiatan pembelajaran hari ini…" className="form-input min-h-24 w-full resize-y text-sm"/>
              </label>
              <label className="min-w-0">
                <span className="mb-1 block text-[11px] font-semibold text-slate-500">Materi</span>
                <textarea value={material} onChange={(event) => setMaterial(event.target.value)} rows={3} placeholder="Materi yang diajarkan…" className="form-input min-h-24 w-full resize-y text-sm"/>
              </label>
              <label className="min-w-0">
                <span className="mb-1 block text-[11px] font-semibold text-slate-500">Catatan Kelas</span>
                <textarea value={classNotes} onChange={(event) => setClassNotes(event.target.value)} rows={3} placeholder="Kondisi atau catatan kelas…" className="form-input min-h-24 w-full resize-y text-sm"/>
              </label>
              <label className="min-w-0">
                <span className="mb-1 block text-[11px] font-semibold text-slate-500">Refleksi Guru</span>
                <textarea value={reflection} onChange={(event) => setReflection(event.target.value)} rows={3} placeholder="Evaluasi singkat pembelajaran hari ini…" className="form-input min-h-24 w-full resize-y text-sm"/>
              </label>
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-white p-3 shadow-sm sm:p-4">
            <div className="mb-3 flex items-center gap-2">
              <FileText size={17} className="text-brand-700"/>
              <h2 className="text-sm font-semibold text-ink">Dokumentasi</h2>
            </div>
            <label className="block">
              <span className="mb-1 block text-[11px] font-semibold text-slate-500">Link Dokumentasi</span>
              <div className="relative">
                <Link2 size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
                <input type="url" value={documentationUrl} onChange={(event) => setDocumentationUrl(event.target.value)} placeholder="https://…" className="form-input min-h-10 w-full pl-9 text-sm"/>
              </div>
            </label>
            <div className="mt-3">
              <span className="mb-1.5 block text-[11px] font-semibold text-slate-500">Upload Dokumentasi</span>
              <label className="flex min-h-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-4 text-center transition hover:border-brand-400 hover:bg-brand-50/40">
                <UploadCloud size={20} className="text-brand-700"/>
                <span className="text-xs font-semibold text-ink">Pilih foto atau dokumen</span>
                <span className="text-[10px] text-muted">Gambar, PDF, DOC, XLS · Maks. 10 MB per file</span>
                <input type="file" multiple accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx" onChange={addAttachments} className="sr-only"/>
              </label>
              {attachments.length > 0 && (
                <div className="mt-2 space-y-1.5">
                  {attachments.map((file, index) => (
                    <div key={file.name + file.lastModified + index} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2">
                      <FileText size={15} className="shrink-0 text-brand-700"/>
                      <span className="min-w-0 flex-1 truncate text-xs font-medium text-ink">{file.name}</span>
                      <span className="shrink-0 text-[10px] text-muted">{formatFileSize(file.size)}</span>
                      <button type="button" onClick={() => removeAttachment(index)} aria-label={'Hapus ' + file.name} className="icon-button !h-7 !w-7"><X size={13}/></button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white px-3 py-3">
        <span className="text-[11px] text-muted">{selected ? selected.class.className + ' · ' + selected.subject.subjectName : 'Belum ada kelas dipilih'} · {students.length} siswa · {totals.H || 0} hadir</span>
        <button type="button" disabled title="Penyimpanan akan diaktifkan setelah backend GAS administrasi harian disiapkan." className="button-primary inline-flex min-h-10 cursor-not-allowed items-center justify-center gap-2 px-4 opacity-60">
          <Check size={15}/> Simpan Administrasi Harian
        </button>
      </div>
    </div>
  );
}
