import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen, CalendarClock, CheckCircle2, ClipboardList, Download, FileUp,
  LoaderCircle, Paperclip, Pencil, Plus, Search, Send, Trash2, X
} from 'lucide-react';
import { useAuth } from '../AuthContext.jsx';
import { api } from '../api.js';
import { useSheetCollection } from '../utils/useSheetCollection.js';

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
      reject(new Error('Ukuran lampiran maksimal 1,5 MB.'));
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
  return <section className={'rounded-xl border border-line bg-white p-4 shadow-card sm:p-5 ' + className}>{children}</section>;
}

export default function TeacherLearningMaterialsPage() {
  const { token, user } = useAuth();
  const [assignments, setAssignments] = useState([]);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState('');
  const { items: materials, setItems: setMaterials, status: materialsStatus, error: materialsError, refresh: refreshMaterials } = useSheetCollection('siswa.learningMaterials', token);
  const { items: submissions, status: submissionsStatus, error: submissionsError, refresh: refreshSubmissions } = useSheetCollection('siswa.learningSubmissions', token);
  const store = { items: materials, submissions };
  const [form, setForm] = useState(EMPTY_FORM);
  const [attachment, setAttachment] = useState(null);
  const [editingId, setEditingId] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('SEMUA');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const saveSubmitLock = useRef(false);
  const [deletingIds, setDeletingIds] = useState([]);
  const deleteLocks = useRef(new Set());
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const modalPanelRef = useRef(null);
  const createButtonRef = useRef(null);
  const savingRef = useRef(false);
  savingRef.current = saving;

  const teacherName = user?.fullName || user?.name || user?.username || 'Guru';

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
    if (!showForm) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const panel = modalPanelRef.current;
    const focusable = panel?.querySelector('input:not([type="hidden"]), select, textarea, button');
    const frame = window.requestAnimationFrame(() => focusable?.focus());

    function onKeyDown(event) {
      if (event.key === 'Escape' && !savingRef.current) {
        event.preventDefault();
        setShowForm(false);
      }
      if (event.key === 'Tab' && panel) {
        const items = [...panel.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [href], [tabindex]:not([tabindex="-1"])')]
          .filter((item) => item.getAttribute('aria-hidden') !== 'true' && item.getClientRects().length > 0);
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
      createButtonRef.current?.focus();
    };
  }, [showForm]);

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
    setFormError('');
    setShowForm(false);
  }

  function openCreateForm() {
    setForm(EMPTY_FORM);
    setAttachment(null);
    setEditingId('');
    setFormError('');
    setError('');
    setNotice('');
    setShowForm(true);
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
    setFormError('');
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
      setFormError('');
    } catch (failure) {
      setFormError(failure.message);
    }
  }

  async function handleSave(event) {
    event.preventDefault();
    if (saveSubmitLock.current) return;
    if (!selectedAssignment) {
      setFormError('Pilih penugasan kelas dan mata pelajaran terlebih dahulu.');
      return;
    }
    if (form.title.trim().length < 3) {
      setFormError('Judul minimal 3 karakter.');
      return;
    }
    if (form.type === 'TUGAS' && form.dueDate && form.dueDate < new Date().toISOString().slice(0, 10)) {
      setFormError('Tenggat tugas tidak boleh di tanggal yang sudah lewat.');
      return;
    }
    saveSubmitLock.current = true;
    setSaving(true);
    setFormError('');
    setError('');
    setNotice('');
    try {
      let savedAttachment = attachment;
      if (attachment?.dataUrl) {
        savedAttachment = await api.uploadLearningAttachment(
          selectedAssignment.assignmentId, attachment.dataUrl, attachment.name, token
        );
      }
      const record = {
        id: editingId || undefined,
        assignmentId: selectedAssignment.assignmentId,
        classId: selectedAssignment.class.classId,
        className: selectedAssignment.class.className || selectedAssignment.class.name || 'Kelas',
        subjectId: selectedAssignment.subject.subjectId,
        subjectName: selectedAssignment.subject.subjectName || selectedAssignment.subject.name || 'Mata Pelajaran',
        teacherUsername: user?.username || '',
        teacherUserId: user?.userId || '',
        teacherName,
        type: form.type,
        title: form.title.trim(),
        description: form.description.trim(),
        dueDate: form.type === 'TUGAS' ? form.dueDate : '',
        attachment: savedAttachment ? {
          name: savedAttachment.name, type: savedAttachment.type, size: savedAttachment.size,
          fileId: savedAttachment.fileId || '', url: savedAttachment.url || ''
        } : null,
        status: form.status
      };
      const result = await setMaterials((current) => editingId
        ? current.map((item) => item.id === editingId ? { ...item, ...record } : item)
        : [record, ...current]);
      if (!result?.ok) throw new Error(result.error || 'Materi/tugas belum dapat disimpan.');
      setNotice(editingId ? 'Materi/tugas berhasil berhasil diperbarui.' : 'Materi/tugas berhasil dibagikan melalui sistem.');
      resetForm();
    } catch (failure) {
      setFormError(failure.message || 'Materi/tugas belum dapat disimpan.');
    } finally {
      saveSubmitLock.current = false;
      setSaving(false);
    }
  }

  async function handleDelete(item) {
    const itemId = String(item.id || '');
    if (!itemId || deleteLocks.current.has(itemId)) return;
    deleteLocks.current.add(itemId);
    setDeletingIds((current) => [...current, itemId]);
    try {
      if (!window.confirm('Hapus materi/tugas "' + item.title + '"?')) return;
      const result = await setMaterials((items) => items.filter((entry) => entry.id !== item.id));
      if (!result?.ok) {
        setError(result?.error || 'Materi/tugas belum berhasil dihapus.');
        return;
      }
      setNotice('Materi/tugas berhasil dihapus.');
      setError('');
    } catch (failure) {
      setError(failure.message || 'Materi/tugas belum berhasil dihapus.');
    } finally {
      deleteLocks.current.delete(itemId);
      setDeletingIds((current) => current.filter((id) => id !== itemId));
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
          <h1 className="mt-1 text-xl font-bold tracking-tight text-ink">Materi &amp; Tugas</h1>
        </div>
        <button ref={createButtonRef} type="button" onClick={openCreateForm} className="button-primary min-h-11 gap-2">
          <Plus size={16}/> Buat Materi / Tugas
        </button>
      </div>

      {Boolean(error || materialsError || submissionsError) && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error || materialsError || submissionsError}</div>}
      {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div>}

      <Panel>
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-600">Penugasan kelas dan mapel</span>
            <select className="form-input form-select w-full" value={selectedAssignmentId} onChange={(event) => setSelectedAssignmentId(event.target.value)} disabled={loading || !assignments.length}>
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
            <select className="form-input form-select w-full" value={filter} onChange={(event) => setFilter(event.target.value)}>
              <option value="SEMUA">Semua</option>
              <option value="MATERI">Materi</option>
              <option value="TUGAS">Tugas</option>
            </select>
          </label>
        </div>
      </Panel>

      {showForm && createPortal(
        <div
          className="modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !savingRef.current) setShowForm(false);
          }}
        >
          <form
            ref={modalPanelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="learning-item-modal-title"
            onSubmit={handleSave}
            className="modal-panel modal-panel-enter"
          >
            <div className="modal-header">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-700">
                  {editingId ? 'Perbarui konten kelas' : 'Konten pembelajaran'}
                </p>
                <h2 id="learning-item-modal-title" className="mt-1 text-lg font-bold tracking-tight text-ink">
                  {editingId ? 'Edit Materi / Tugas' : 'Buat Materi / Tugas'}
                </h2>
                <p className="mt-1 text-xs leading-5 text-muted">
                  {selectedAssignment
                    ? (selectedAssignment.class.className || selectedAssignment.class.name) + ' · ' + (selectedAssignment.subject.subjectName || selectedAssignment.subject.name)
                    : 'Pilih penugasan terlebih dahulu.'}
                </p>
              </div>
              <button type="button" onClick={resetForm} disabled={saving} className="icon-button shrink-0" aria-label="Tutup modal">
                <X size={18}/>
              </button>
            </div>

            <div className="modal-content space-y-4">
              {formError && (
                <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs leading-5 text-red-800">
                  {formError}
                </div>
              )}

              <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-3">
                <p className="text-xs font-bold uppercase tracking-wide text-blue-800">Dibagikan ke</p>
                <p className="mt-1 text-sm font-semibold text-blue-950">
                  {selectedAssignment
                    ? (selectedAssignment.class.className || selectedAssignment.class.name) + ' · ' + (selectedAssignment.subject.subjectName || selectedAssignment.subject.name)
                    : 'Belum ada penugasan aktif'}
                </p>
                <p className="mt-1 text-xs leading-5 text-blue-800">Konten hanya ditujukan untuk siswa pada kelas penugasan ini.</p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="form-label">Jenis konten</span>
                  <select className="field-control form-select" value={form.type} onChange={(event) => setForm((current) => ({ ...current, type: event.target.value, dueDate: event.target.value === 'TUGAS' ? current.dueDate : '' }))}>
                    <option value="MATERI">Materi pembelajaran</option>
                    <option value="TUGAS">Tugas siswa</option>
                  </select>
                </label>
                {form.type === 'TUGAS' ? (
                  <label className="block">
                    <span className="form-label">Tenggat pengumpulan</span>
                    <input type="date" className="field-control" min={new Date().toISOString().slice(0, 10)} value={form.dueDate} onChange={(event) => setForm((current) => ({ ...current, dueDate: event.target.value }))}/>
                  </label>
                ) : (
                  <div className="flex flex-col justify-end rounded-xl bg-canvas px-3 py-3">
                    <p className="text-xs font-semibold text-slate-700">Materi pembelajaran</p>
                    <p className="mt-1 text-xs text-muted">Siswa dapat membaca dan mengunduh bahan belajar.</p>
                  </div>
                )}
              </div>

              <label className="block">
                <span className="form-label">Judul {form.type === 'TUGAS' ? 'tugas' : 'materi'} <span className="text-red-600">*</span></span>
                <input className="field-control" value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} placeholder={form.type === 'MATERI' ? 'Contoh: Pengenalan Dasar Pemrograman' : 'Contoh: Latihan Struktur Percabangan'} required minLength={3} maxLength={120}/>
              </label>

              <label className="block">
                <span className="form-label">{form.type === 'TUGAS' ? 'Petunjuk pengerjaan' : 'Ringkasan materi'} </span>
                <textarea className="field-control min-h-32 w-full resize-y" rows={5} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} placeholder={form.type === 'MATERI' ? 'Tuliskan pokok bahasan, tujuan pembelajaran, atau catatan untuk siswa…' : 'Tuliskan instruksi, langkah pengerjaan, dan ketentuan pengumpulan…'} maxLength={4000}/>
                <span className="mt-1 block text-right text-xs text-muted">{form.description.length}/4000 karakter</span>
              </label>

              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3">
                <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-line bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-brand-300 hover:bg-blue-50/50">
                  <Paperclip size={15}/> {attachment ? 'Ganti lampiran' : 'Pilih lampiran materi/tugas'}
                  <input type="file" className="sr-only" accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp,.txt" onChange={handleAttachment}/>
                </label>
                {attachment ? (
                  <div className="mt-3 flex items-center justify-between gap-3 rounded-lg bg-white p-2.5">
                    <span className="flex min-w-0 items-center gap-2 text-xs text-slate-600">
                      <FileUp size={15} className="shrink-0 text-brand-700"/>
                      <span className="min-w-0 break-all">{attachment.name}<span className="ml-1 text-muted">· {formatBytes(attachment.size)}</span></span>
                    </span>
                    <button type="button" onClick={() => setAttachment(null)} className="icon-button h-9 w-9 shrink-0 text-red-600" aria-label="Hapus lampiran"><X size={15}/></button>
                  </div>
                ) : (
                  <p className="mt-2 text-center text-xs leading-5 text-muted">PDF, Word, gambar, atau TXT · maksimal 1,5 MB per file</p>
                )}
              </div>
              <p className="text-xs leading-5 text-muted">Formulir ini fleksibel dan dapat digulir. Judul dan petunjuk akan tetap tersimpan saat guru berpindah bagian formulir.</p>
            </div>

            <div className="modal-footer">
              <button type="button" onClick={resetForm} disabled={saving} className="button-secondary">Batal</button>
              <button type="submit" disabled={saving || !selectedAssignment} className="button-primary gap-2">
                {saving ? <LoaderCircle size={15} className="animate-spin"/> : <CheckCircle2 size={15}/>}
                {saving ? 'Menyimpan…' : editingId ? 'Simpan Perubahan' : 'Bagikan'}
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-ink">Konten pembelajaran</h2>
          <p className="mt-1 text-xs text-muted">{visibleItems.length} materi/tugas pada penugasan ini</p>
        </div>
        <label className="relative block w-full sm:max-w-xs">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
          <input className="form-input form-control w-full pl-9" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari judul atau deskripsi…"/>
        </label>
      </div>

      {loading ? (
        <div className="flex min-h-32 items-center justify-center gap-2 text-sm text-muted"><LoaderCircle size={18} className="animate-spin"/> Memuat penugasan…</div>
      ) : !assignments.length ? (
        <Panel><div className="py-8 text-center"><BookOpen size={28} className="mx-auto text-slate-300"/><p className="mt-3 text-sm font-semibold text-ink">Belum ada penugasan mengajar</p><p className="mt-1 text-xs text-muted">Minta Admin atau Waka Kurikulum memeriksa penugasan kelas dan mata pelajaran Anda.</p></div></Panel>
      ) : materialsStatus === 'loading' ? (
        <Panel>
          <div className="flex min-h-32 items-center justify-center gap-2 text-sm text-muted" role="status">
            <LoaderCircle size={18} className="animate-spin"/> Memuat materi dan tugas…
          </div>
        </Panel>
      ) : materialsStatus === 'error' ? (
        <Panel>
          <div className="flex flex-col items-center py-9 text-center">
            <BookOpen size={28} className="text-rose-500"/>
            <p className="mt-3 text-sm font-semibold text-ink">Materi dan tugas gagal dimuat</p>
            <p className="mt-1 max-w-md text-xs text-muted">{materialsError || 'Periksa koneksi dan coba muat ulang data.'}</p>
            <button type="button" onClick={() => Promise.all([refreshMaterials(), refreshSubmissions()])} className="button-secondary mt-4 gap-2">
              <LoaderCircle size={15}/> Muat ulang data
            </button>
          </div>
        </Panel>
      ) : !visibleItems.length ? (
        <Panel>
          <div className="flex flex-col items-center py-9 text-center">
            <ClipboardList size={28} className="text-slate-300"/>
            <p className="mt-3 text-sm font-semibold text-ink">Belum ada materi atau tugas</p>
            <button ref={createButtonRef} type="button" onClick={openCreateForm} disabled={!selectedAssignment || loading} className="button-primary mt-4 min-h-11 gap-2 disabled:opacity-50">
              <Plus size={16}/> Tambah Materi / Tugas
            </button>
          </div>
        </Panel>
      ) : (
        <div className="space-y-3">
          {visibleItems.map((item) => (
            <Panel key={item.id}>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={'badge ' + (item.type === 'TUGAS' ? 'rz-badge-highlight' : 'rz-badge-outline')}>{item.type === 'TUGAS' ? 'TUGAS' : 'MATERI'}</span>
                    <span className="text-xs text-muted">{item.className} · {item.subjectName}</span>
                  </div>
                  <h3 className="mt-2 text-sm font-bold text-ink">{item.title}</h3>
                  {item.description && <p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-slate-600">{item.description}</p>}
                  {item.type === 'TUGAS' && <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800"><CalendarClock size={14}/> Tenggat: {displayDate(item.dueDate)}</p>}
                  {item.attachment && <a href={item.attachment.dataUrl} download={item.attachment.name} className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-brand-700 hover:text-brand-900"><Download size={14}/>{item.attachment.name} <span className="font-normal text-muted">({formatBytes(item.attachment.size)})</span></a>}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {item.type === 'TUGAS' && <span className="rounded-lg bg-canvas px-2.5 py-1.5 text-xs text-muted">{submissionsStatus === 'loading' ? 'Memuat jawaban…' : submissionsStatus === 'error' ? 'Jawaban tidak tersedia' : countSubmissions(item.id) + ' jawaban'}</span>}
                  <button type="button" onClick={() => beginEdit(item)} className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-line p-2 text-slate-600 hover:bg-canvas sm:min-h-0 sm:min-w-0" title="Edit"><Pencil size={15}/></button>
                  <button type="button" onClick={() => handleDelete(item)} disabled={deletingIds.includes(String(item.id))} className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-line p-2 text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-0 sm:min-w-0" title="Hapus" aria-label={deletingIds.includes(String(item.id)) ? 'Menghapus materi atau tugas' : 'Hapus'}>{deletingIds.includes(String(item.id)) ? <LoaderCircle size={15} className="animate-spin"/> : <Trash2 size={15}/>}</button>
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
                          <p className="text-xs text-muted">{new Date(submission.submittedAt).toLocaleString('id-ID')}</p>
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
    </div>
  );
}
