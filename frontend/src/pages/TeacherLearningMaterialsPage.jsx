import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen, CalendarClock, CheckCircle2, ClipboardList, Download, FileUp,
  LoaderCircle, Paperclip, Pencil, Plus, Search, Send, Trash2, X
} from 'lucide-react';
import { useAuth } from '../AuthContext.jsx';
import { api } from '../api.js';
import {
  deleteLearningItem, readLearningPreviewStore, saveLearningItem, learningPreviewUpdateEvent
} from '../utils/learningPreviewStore.js';

const EMPTY_FORM = {
  type: 'MATERI',
  title: '',
  description: '',
  dueDate: '',
  status: 'PUBLISHED'
};
const MAX_FILE_BYTES = 1500000;

function readAttachment(file) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve(null);
    if (file.size > MAX_FILE_BYTES) {
      reject(new Error('Ukuran lampiran maksimal 1,5 MB untuk preview browser.'));
      return;
    }
    const allowed = /^(application\/pdf|image\/(png|jpeg|webp)|application\/(vnd\.|msword)|text\/plain)/i.test(file.type);
    if (!allowed) {
      reject(new Error('Format yang didukung: PDF, Word, gambar, atau teks.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve({ name: file.name, type: file.type, size: file.size, dataUrl: String(reader.result || '') });
    reader.onerror = () => reject(new Error('Lampiran tidak dapat dibaca.'));
    reader.readAsDataURL(file);
  });
}

function displayDate(value) {
  if (!value) return 'Tanpa tenggat';
  const date = new Date(value + 'T00:00:00');
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('id-ID', {
    day: '2-digit', month: 'long', year: 'numeric'
  }).format(date);
}

function formatBytes(value) {
  if (!value) return '';
  return value < 1024 * 1024 ? Math.max(1, Math.round(value / 1024)) + ' KB' : (value / (1024 * 1024)).toFixed(1) + ' MB';
}

function Panel({ children, className = '' }) {
  return <section className={'rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5 ' + className}>{children}</section>;
}

export default function TeacherLearningMaterialsPage() {
  const { token, user } = useAuth();
  const [assignments, setAssignments] = useState([]);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState('');
  const [store, setStore] = useState(() => readLearningPreviewStore());
  const [form, setForm] = useState(EMPTY_FORM);
  const [attachment, setAttachment] = useState(null);
  const [editingId, setEditingId] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('SEMUA');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const teacherName = user?.fullName || user?.name || user?.username || 'Guru';
  const refreshStore = useCallback(() => setStore(readLearningPreviewStore()), []);

  useEffect(() => {
    let active = true;
    async function loadAssignments() {
      setLoading(true);
      setError('');
      try {
        const result = await api.teacherAssignments(token);
        const rows = (result.assignments || []).filter((item) => item.assignmentId && item.class && item.subject);
        if (active) {
          setAssignments(rows);
          setSelectedAssignmentId((current) => current || rows[0]?.assignmentId || '');
        }
      } catch (failure) {
        if (active) setError(failure.message || 'Penugasan guru belum dapat dimuat.');
      } finally {
        if (active) setLoading(false);
      }
    }
    loadAssignments();
    return () => { active = false; };
  }, [token]);

  useEffect(() => {
    refreshStore();
    const eventName = learningPreviewUpdateEvent();
    window.addEventListener(eventName, refreshStore);
    window.addEventListener('storage', refreshStore);
    return () => {
      window.removeEventListener(eventName, refreshStore);
      window.removeEventListener('storage', refreshStore);
    };
  }, [refreshStore]);

  const selectedAssignment = useMemo(
    () => assignments.find((item) => String(item.assignmentId) === String(selectedAssignmentId)) || null,
    [assignments, selectedAssignmentId]
  );
  const myItems = useMemo(() => store.items.filter((item) =>
    String(item.teacherUsername || '').toLowerCase() === String(user?.username || '').toLowerCase()
  ), [store.items, user?.username]);
  const visibleItems = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('id-ID');
    return myItems.filter((item) => {
      const matchesAssignment = !selectedAssignmentId || String(item.assignmentId) === String(selectedAssignmentId);
      const matchesFilter = filter === 'SEMUA' || item.type === filter;
      const matchesSearch = !query || [item.title, item.description, item.subjectName, item.className]
        .join(' ').toLocaleLowerCase('id-ID').includes(query);
      return matchesAssignment && matchesFilter && matchesSearch;
    });
  }, [myItems, selectedAssignmentId, filter, search]);

  function resetForm() {
    setForm(EMPTY_FORM);
    setAttachment(null);
    setEditingId('');
    setShowForm(false);
  }

  function beginEdit(item) {
    setEditingId(item.id);
    setForm({
      type: item.type || 'MATERI',
      title: item.title || '',
      description: item.description || '',
      dueDate: item.dueDate || '',
      status: item.status || 'PUBLISHED'
    });
    setAttachment(item.attachment || null);
    setShowForm(true);
    setError('');
    setNotice('');
  }

  async function handleAttachment(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const next = await readAttachment(file);
      setAttachment(next);
      setError('');
    } catch (failure) {
      setError(failure.message);
    }
  }

  function handleSave(event) {
    event.preventDefault();
    if (saving) return;
    if (!selectedAssignment) {
      setError('Pilih penugasan kelas dan mata pelajaran terlebih dahulu.');
      return;
    }
    if (form.title.trim().length < 3) {
      setError('Judul minimal 3 karakter.');
      return;
    }
    if (form.type === 'TUGAS' && form.dueDate && form.dueDate < new Date().toISOString().slice(0, 10)) {
      setError('Tenggat tugas tidak boleh di tanggal yang sudah lewat.');
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      saveLearningItem({
        id: editingId || undefined,
        assignmentId: selectedAssignment.assignmentId,
        classId: selectedAssignment.class.classId,
        className: selectedAssignment.class.className || selectedAssignment.class.name || 'Kelas',
        subjectId: selectedAssignment.subject.subjectId,
        subjectName: selectedAssignment.subject.subjectName || selectedAssignment.subject.name || 'Mata Pelajaran',
        teacherUsername: user?.username || '',
        teacherName,
        type: form.type,
        title: form.title.trim(),
        description: form.description.trim(),
        dueDate: form.type === 'TUGAS' ? form.dueDate : '',
        attachment,
        status: form.status
      });
      refreshStore();
      setNotice(editingId ? 'Materi/tugas berhasil diperbarui pada preview.' : 'Materi/tugas berhasil dibagikan pada preview.');
      resetForm();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setSaving(false);
    }
  }

  function handleDelete(item) {
    if (!window.confirm('Hapus "' + item.title + '" beserta jawaban siswa pada data preview?')) return;
    try {
      deleteLearningItem(item.id);
      refreshStore();
      setNotice('Materi/tugas dihapus dari preview.');
      setError('');
    } catch (failure) {
      setError(failure.message);
    }
  }

  function countSubmissions(itemId) {
    return store.submissions.filter((submission) => submission.itemId === itemId).length;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-700">Guru Mapel / Guru Produktif</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">Materi &amp; Tugas</h1>
          <p className="mt-1 text-sm text-muted">Bagikan bahan belajar dan tugas ke kelas sesuai penugasan mengajar Anda.</p>
        </div>
        <button type="button" onClick={() => { setShowForm(true); setForm(EMPTY_FORM); setEditingId(''); setAttachment(null); setError(''); }} className="button-primary min-h-11 gap-2">
          <Plus size={16}/> Buat Materi / Tugas
        </button>
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900">
        <span className="font-semibold">Mode preview:</span> data dan lampiran tersimpan di browser yang sama. Belum disinkronkan ke GAS/Google Sheets atau perangkat lain.
      </div>

      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}
      {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div>}

      <Panel>
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-600">Penugasan kelas dan mapel</span>
            <select className="form-input w-full" value={selectedAssignmentId} onChange={(event) => setSelectedAssignmentId(event.target.value)} disabled={loading || !assignments.length}>
              {assignments.map((item) => (
                <option key={item.assignmentId} value={item.assignmentId}>
                  {(item.class.className || item.class.name || 'Kelas') + ' · ' + (item.subject.subjectName || item.subject.name || 'Mapel')}
                </option>
              ))}
              {!assignments.length && <option value="">Belum ada penugasan aktif</option>}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-600">Jenis konten</span>
            <select className="form-input w-full" value={filter} onChange={(event) => setFilter(event.target.value)}>
              <option value="SEMUA">Semua</option>
              <option value="MATERI">Materi</option>
              <option value="TUGAS">Tugas</option>
            </select>
          </label>
        </div>
      </Panel>

      {showForm && (
        <Panel>
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-ink">{editingId ? 'Edit Materi / Tugas' : 'Buat Materi / Tugas'}</h2>
              <p className="mt-1 text-xs text-muted">{selectedAssignment ? (selectedAssignment.class.className || selectedAssignment.class.name) + ' · ' + (selectedAssignment.subject.subjectName || selectedAssignment.subject.name) : 'Pilih penugasan terlebih dahulu.'}</p>
            </div>
            <button type="button" onClick={resetForm} className="rounded-lg p-2 text-slate-500 hover:bg-canvas" aria-label="Tutup formulir"><X size={18}/></button>
          </div>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-600">Jenis</span>
                <select className="form-input w-full" value={form.type} onChange={(event) => setForm((current) => ({ ...current, type: event.target.value }))}>
                  <option value="MATERI">Materi pembelajaran</option>
                  <option value="TUGAS">Tugas siswa</option>
                </select>
              </label>
              {form.type === 'TUGAS' && (
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-slate-600">Tenggat pengumpulan</span>
                  <input type="date" className="form-input w-full" min={new Date().toISOString().slice(0, 10)} value={form.dueDate} onChange={(event) => setForm((current) => ({ ...current, dueDate: event.target.value }))}/>
                </label>
              )}
            </div>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-600">Judul</span>
              <input className="form-input w-full" value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} placeholder={form.type === 'MATERI' ? 'Contoh: Pengenalan Dasar Pemrograman' : 'Contoh: Latihan Struktur Percabangan'} required maxLength={120}/>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-600">Petunjuk / Deskripsi</span>
              <textarea className="form-input min-h-28 w-full resize-y" rows={4} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} placeholder="Tuliskan tujuan belajar, instruksi, atau cara mengerjakan…" maxLength={4000}/>
            </label>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-line px-3 text-xs font-semibold text-slate-700 hover:bg-canvas">
                <Paperclip size={15}/> Lampirkan file
                <input type="file" className="sr-only" accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp,.txt" onChange={handleAttachment}/>
              </label>
              {attachment ? (
                <span className="inline-flex items-center gap-2 text-xs text-slate-600"><FileUp size={14}/>{attachment.name} · {formatBytes(attachment.size)}
                  <button type="button" onClick={() => setAttachment(null)} className="rounded p-1 text-red-600 hover:bg-red-50" aria-label="Hapus lampiran"><X size={14}/></button>
                </span>
              ) : <span className="text-xs text-muted">PDF, Word, gambar, atau TXT · maks. 1,5 MB</span>}
            </div>
            <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-3">
              <button type="button" onClick={resetForm} className="button-secondary min-h-10">Batal</button>
              <button type="submit" disabled={saving || !selectedAssignment} className="button-primary min-h-10 gap-2">
                {saving ? <LoaderCircle size={15} className="animate-spin"/> : <CheckCircle2 size={15}/>}
                {saving ? 'Menyimpan…' : editingId ? 'Simpan Perubahan' : 'Bagikan'}
              </button>
            </div>
          </form>
        </Panel>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-ink">Konten pembelajaran</h2>
          <p className="mt-1 text-xs text-muted">{visibleItems.length} materi/tugas pada penugasan ini</p>
        </div>
        <label className="relative block w-full sm:max-w-xs">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
          <input className="form-input w-full pl-9" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari judul atau deskripsi…"/>
        </label>
      </div>

      {loading ? (
        <div className="flex min-h-32 items-center justify-center gap-2 text-sm text-muted"><LoaderCircle size={18} className="animate-spin"/> Memuat penugasan…</div>
      ) : !assignments.length ? (
        <Panel><div className="py-8 text-center"><BookOpen size={28} className="mx-auto text-slate-300"/><p className="mt-3 text-sm font-semibold text-ink">Belum ada penugasan mengajar</p><p className="mt-1 text-xs text-muted">Minta Admin atau Waka Kurikulum memeriksa penugasan kelas dan mata pelajaran Anda.</p></div></Panel>
      ) : !visibleItems.length ? (
        <Panel><div className="py-8 text-center"><ClipboardList size={28} className="mx-auto text-slate-300"/><p className="mt-3 text-sm font-semibold text-ink">Belum ada materi atau tugas</p><p className="mt-1 text-xs text-muted">Bagikan materi pertama untuk kelas dan mata pelajaran terpilih.</p></div></Panel>
      ) : (
        <div className="space-y-3">
          {visibleItems.map((item) => (
            <Panel key={item.id}>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={'rounded-full px-2.5 py-1 text-[10px] font-bold ' + (item.type === 'TUGAS' ? 'bg-amber-50 text-amber-800' : 'bg-blue-50 text-blue-800')}>{item.type === 'TUGAS' ? 'TUGAS' : 'MATERI'}</span>
                    <span className="text-[11px] text-muted">{item.className} · {item.subjectName}</span>
                  </div>
                  <h3 className="mt-2 text-sm font-bold text-ink">{item.title}</h3>
                  {item.description && <p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-slate-600">{item.description}</p>}
                  {item.type === 'TUGAS' && <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800"><CalendarClock size={14}/> Tenggat: {displayDate(item.dueDate)}</p>}
                  {item.attachment && <a href={item.attachment.dataUrl} download={item.attachment.name} className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-brand-700 hover:text-brand-900"><Download size={14}/>{item.attachment.name} <span className="font-normal text-muted">({formatBytes(item.attachment.size)})</span></a>}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {item.type === 'TUGAS' && <span className="rounded-lg bg-canvas px-2.5 py-1.5 text-[11px] text-muted">{countSubmissions(item.id)} jawaban</span>}
                  <button type="button" onClick={() => beginEdit(item)} className="rounded-lg border border-line p-2 text-slate-600 hover:bg-canvas" title="Edit"><Pencil size={15}/></button>
                  <button type="button" onClick={() => handleDelete(item)} className="rounded-lg border border-line p-2 text-red-600 hover:bg-red-50" title="Hapus"><Trash2 size={15}/></button>
                </div>
              </div>
              {item.type === 'TUGAS' && countSubmissions(item.id) > 0 && (
                <div className="mt-4 border-t border-line pt-3">
                  <p className="mb-2 text-xs font-bold text-slate-600">Jawaban siswa</p>
                  <div className="space-y-2">
                    {store.submissions.filter((submission) => submission.itemId === item.id).map((submission) => (
                      <div key={submission.id} className="rounded-xl bg-canvas p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-ink">{submission.studentName || submission.username || 'Siswa'}</p>
                          <p className="text-[10px] text-muted">{new Date(submission.submittedAt).toLocaleString('id-ID')}</p>
                        </div>
                        <p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-slate-600">{submission.answer || 'Tidak ada teks jawaban.'}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Panel>
          ))}
        </div>
      )}
      <p className="text-[10px] leading-5 text-muted">Catatan: penyimpanan lokal hanya untuk uji alur. Pada versi operasional, materi, lampiran, tugas, dan pengumpulan harus dipindahkan ke backend agar tersinkron antarakun dan perangkat.</p>
    </div>
  );
}
