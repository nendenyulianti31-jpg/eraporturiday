import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock3, LoaderCircle, RotateCcw, Trash2, X } from 'lucide-react';

const DeleteManagerContext = createContext(null);
const UNDO_WINDOW_MS = 6500;

export function useDeleteManager() {
  const context = useContext(DeleteManagerContext);
  if (!context) throw new Error('useDeleteManager harus digunakan di dalam DeleteManagerProvider.');
  return context;
}

export function DeleteManagerProvider({ children }) {
  const [dialog, setDialog] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const operations = useRef(new Map());
  const timers = useRef(new Map());
  const cleanupTimers = useRef(new Map());
  const sequence = useRef(0);

  const removeNotification = useCallback((id) => {
    setNotifications((current) => current.filter((item) => item.id !== id));
    cleanupTimers.current.delete(id);
  }, []);

  const commitDelete = useCallback(async (id) => {
    const operation = operations.current.get(id);
    if (!operation) return;
    timers.current.delete(id);
    setNotifications((current) => current.map((item) => item.id === id ? { ...item, status: 'deleting' } : item));
    try {
      await operation.onCommit();
      if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('erapor:delete-committed', { detail: { eventKey: operation.eventKey || '', itemLabel: operation.itemLabel || '' } }));
      operations.current.delete(id);
      setNotifications((current) => current.map((item) => item.id === id
        ? { ...item, status: 'success', message: operation.successMessage || 'Data berhasil dihapus.' }
        : item));
      const cleanup = setTimeout(() => removeNotification(id), 2600);
      cleanupTimers.current.set(id, cleanup);
    } catch (error) {
      try { await operation.onUndo?.(); } catch (_) { /* Keep the server error visible even if local recovery fails. */ }
      operations.current.delete(id);
      setNotifications((current) => current.map((item) => item.id === id
        ? { ...item, status: 'error', message: error?.message || 'Data tidak dapat dihapus. Data telah dipulihkan.' }
        : item));
      const cleanup = setTimeout(() => removeNotification(id), 5200);
      cleanupTimers.current.set(id, cleanup);
    }
  }, [removeNotification]);

  const requestDelete = useCallback((options) => {
    if (!options?.onCommit) throw new Error('Aksi hapus memerlukan fungsi onCommit.');
    setDialog(options);
  }, []);

  const confirmDelete = useCallback(() => {
    if (!dialog) return;
    const operation = dialog;
    setDialog(null);
    try {
      operation.onOptimistic?.();
    } catch (error) {
      setNotifications((current) => [{
        id: 'delete-error-' + (++sequence.current),
        label: operation.itemLabel || 'Data',
        status: 'error',
        message: error?.message || 'Data tidak dapat disiapkan untuk dihapus.'
      }, ...current]);
      return;
    }

    const id = 'delete-' + (++sequence.current);
    operations.current.set(id, operation);
    setNotifications((current) => [{
      id,
      label: operation.itemLabel || 'Data',
      scope: operation.scope || 'data',
      status: 'undoable',
      duration: UNDO_WINDOW_MS
    }, ...current]);

    const timer = setTimeout(() => commitDelete(id), UNDO_WINDOW_MS);
    timers.current.set(id, timer);
  }, [dialog, commitDelete]);

  useEffect(() => {
    if (!dialog) return undefined;
    const handleKeyDown = (event) => { if (event.key === 'Escape') setDialog(null); };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [dialog]);

  const undoDelete = useCallback(async (id) => {
    const operation = operations.current.get(id);
    const timer = timers.current.get(id);
    if (!operation || !timer) return;
    clearTimeout(timer);
    timers.current.delete(id);
    operations.current.delete(id);
    try {
      await operation.onUndo?.();
      setNotifications((current) => current.filter((item) => item.id !== id));
    } catch (error) {
      setNotifications((current) => current.map((item) => item.id === id
        ? { ...item, status: 'error', message: error?.message || 'Data belum dapat dipulihkan di tampilan.' }
        : item));
    }
  }, []);

  useEffect(() => () => {
    timers.current.forEach((timer) => clearTimeout(timer));
    cleanupTimers.current.forEach((timer) => clearTimeout(timer));
    timers.current.clear();
    cleanupTimers.current.clear();
    operations.current.clear();
  }, []);

  return (
    <DeleteManagerContext.Provider value={{ requestDelete }}>
      {children}

      {dialog && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[3px] animate-[delete-fade-in_160ms_ease-out]"
          onMouseDown={(event) => { if (event.target === event.currentTarget) setDialog(null); }}>
          <section role="alertdialog" aria-modal="true" aria-labelledby="global-delete-title" aria-describedby="global-delete-description"
            className="relative w-full max-w-[410px] overflow-hidden rounded-2xl border border-white/80 bg-white p-6 shadow-[0_26px_80px_rgba(15,23,42,.24)] animate-[delete-dialog-in_220ms_cubic-bezier(.2,.8,.2,1)]">
            <button type="button" onClick={() => setDialog(null)} aria-label="Tutup dialog"
              className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700">
              <X size={17} />
            </button>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600 ring-1 ring-inset ring-red-100">
              <Trash2 size={21} />
            </div>
            <h2 id="global-delete-title" className="mt-4 text-[17px] font-bold tracking-tight text-ink">
              {dialog.title || 'Hapus data ini?'}
            </h2>
            <p id="global-delete-description" className="mt-2 text-[12px] leading-6 text-muted">
              {dialog.description || 'Data akan disembunyikan terlebih dahulu. Anda masih memiliki waktu untuk membatalkan sebelum penghapusan dikirim ke server.'}
            </p>
            <div className="mt-4 flex items-center gap-3 rounded-xl border border-red-100 bg-red-50/70 p-3">
              <span className="flex h-8 min-w-8 items-center justify-center rounded-lg bg-white px-2 text-[10px] font-extrabold text-red-700 shadow-sm ring-1 ring-red-100">
                {dialog.scope || 'DATA'}
              </span>
              <span className="min-w-0 text-xs font-semibold text-slate-700">{dialog.itemLabel || 'Data terpilih'}</span>
            </div>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => setDialog(null)} className="button-secondary min-h-10 justify-center">Batal</button>
              <button type="button" onClick={confirmDelete} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 text-xs font-bold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-red-700 active:translate-y-0">
                <Trash2 size={15} />Lanjutkan hapus
              </button>
            </div>
          </section>
        </div>
      )}

      <div className="pointer-events-none fixed inset-x-0 bottom-[76px] z-[110] flex flex-col items-center gap-2 px-3 sm:bottom-6">
        <div className="flex w-full max-w-md flex-col gap-2" aria-live="polite" aria-atomic="false">
          {notifications.map((item) => (
            <div key={item.id} className="pointer-events-auto overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_14px_45px_rgba(15,23,42,.16)] animate-[delete-toast-in_220ms_cubic-bezier(.2,.8,.2,1)]">
              <div className="flex items-center gap-3 px-3.5 py-3">
                <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                  item.status === 'success' ? 'bg-emerald-50 text-emerald-600' :
                  item.status === 'error' ? 'bg-red-50 text-red-600' :
                  item.status === 'deleting' ? 'bg-brand-50 text-brand-700' : 'bg-amber-50 text-amber-700'
                }`}>
                  {item.status === 'success' ? <CheckCircle2 size={18} /> :
                   item.status === 'error' ? <AlertCircle size={18} /> :
                   item.status === 'deleting' ? <LoaderCircle size={18} className="animate-spin" /> :
                   <Clock3 size={18} className="animate-pulse" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-ink">
                    {item.status === 'undoable' ? 'Penghapusan dijadwalkan' :
                     item.status === 'deleting' ? 'Sedang menghapus…' :
                     item.status === 'success' ? 'Berhasil dihapus' : item.status === 'error' ? 'Penghapusan gagal' : 'Penghapusan dibatalkan'}
                  </p>
                  <p className="mt-0.5 truncate text-[10px] text-muted">
                    {item.status === 'undoable' ? item.label + ' · Masih bisa dikembalikan' :
                     item.status === 'deleting' ? item.label + ' · Menyelesaikan proses di server' :
                     item.message || item.label}
                  </p>
                </div>
                {item.status === 'undoable' && (
                  <button type="button" onClick={() => undoDelete(item.id)}
                    className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg bg-brand-50 px-3 text-[11px] font-bold text-brand-700 transition hover:bg-brand-100 active:scale-95">
                    <RotateCcw size={13} />Undo
                  </button>
                )}
                {item.status === 'success' && <span className="text-[10px] font-semibold text-emerald-700">Selesai</span>}
              </div>
              {item.status === 'undoable' && <div className="h-[3px] bg-slate-100"><div className="h-full origin-left bg-amber-400 animate-[delete-countdown_6.5s_linear_forwards]" /></div>}
              {item.status === 'deleting' && <div className="h-[3px] overflow-hidden bg-brand-50"><div className="h-full w-1/3 rounded-full bg-brand-600 animate-[delete-indeterminate_1.1s_ease-in-out_infinite]" /></div>}
            </div>
          ))}
        </div>
      </div>

      <style>{`
        @keyframes delete-fade-in { from { opacity: 0 } to { opacity: 1 } }
        @keyframes delete-dialog-in { from { opacity: 0; transform: translateY(10px) scale(.975) } to { opacity: 1; transform: translateY(0) scale(1) } }
        @keyframes delete-toast-in { from { opacity: 0; transform: translateY(12px) scale(.985) } to { opacity: 1; transform: translateY(0) scale(1) } }
        @keyframes delete-countdown { from { transform: scaleX(1) } to { transform: scaleX(0) } }
        @keyframes delete-indeterminate { 0% { transform: translateX(-120%) } 100% { transform: translateX(360%) } }
        @media (prefers-reduced-motion: reduce) { .animate-\\[delete-fade-in_160ms_ease-out\\], .animate-\\[delete-dialog-in_220ms_cubic-bezier\\(\.2\\,\.8\\,\.2\\,1\\)\\], .animate-\\[delete-toast-in_220ms_cubic-bezier\\(\.2\\,\.8\\,\.2\\,1\\)\\] { animation: none !important } }
      `}</style>
    </DeleteManagerContext.Provider>
  );
}
