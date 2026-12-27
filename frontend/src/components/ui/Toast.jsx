import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, LoaderCircle, X } from 'lucide-react';

const ToastContext = createContext(null);
let toastSequence = 0;

export function useToast() {
  const value = useContext(ToastContext);
  if (!value) throw new Error('useToast harus digunakan di dalam ToastProvider.');
  return value;
}

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const timers = useRef(new Map());

  const dismiss = useCallback((id) => {
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    timers.current.delete(id);
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const show = useCallback((type, message, options = {}) => {
    const id = ++toastSequence;
    const duration = options.duration ?? (type === 'error' ? 5200 : 3000);
    setItems((current) => [...current.slice(-3), { id, type, message: String(message || ''), title: options.title || '' }]);
    if (duration > 0 && type !== 'loading') timers.current.set(id, setTimeout(() => dismiss(id), duration));
    return id;
  }, [dismiss]);

  const success = useCallback((message, options) => show('success', message, options), [show]);
  const error = useCallback((message, options) => show('error', message, options), [show]);
  const info = useCallback((message, options) => show('info', message, options), [show]);
  const loading = useCallback((message, options) => show('loading', message, { ...options, duration: 0 }), [show]);

  useEffect(() => {
    const handleCollectionWriteError = (event) => {
      const message = event.detail?.message || 'Perubahan gagal disimpan ke Google Sheets.';
      error(message, { title: 'Penyimpanan gagal' });
    };
    window.addEventListener('erapor:siakad-write-error', handleCollectionWriteError);
    return () => window.removeEventListener('erapor:siakad-write-error', handleCollectionWriteError);
  }, [error]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  return (
    <ToastContext.Provider value={{ success, error, info, loading, dismiss }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-[76px] z-[120] flex flex-col items-center gap-2 px-3 sm:bottom-6" aria-live="polite" aria-atomic="false">
        <div className="flex w-full max-w-md flex-col gap-2">
          {items.map((item) => {
            const Icon = item.type === 'success' ? CheckCircle2 : item.type === 'error' ? AlertCircle : item.type === 'loading' ? LoaderCircle : Info;
            const tone = item.type === 'success' ? 'text-emerald-700 bg-emerald-50' : item.type === 'error' ? 'text-red-700 bg-red-50' : item.type === 'loading' ? 'text-brand-700 bg-brand-50' : 'text-sky-700 bg-sky-50';
            return <div key={item.id} role={item.type === 'error' ? 'alert' : 'status'} aria-atomic="true" className="rz-toast-item pointer-events-auto flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-3 shadow-[0_12px_36px_rgba(15,23,42,.14)] animate-[delete-toast-in_180ms_ease-out]">
              <span aria-hidden="true" className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tone}`}><Icon size={18} className={item.type === 'loading' ? 'animate-spin' : ''}/></span>
              <div className="min-w-0 flex-1"><p className="rz-toast-title text-xs font-semibold text-ink">{item.title || (item.type === 'success' ? 'Berhasil' : item.type === 'error' ? 'Terjadi kesalahan' : item.type === 'loading' ? 'Sedang diproses' : 'Informasi')}</p><p className="rz-toast-message mt-0.5 text-xs leading-5 text-muted">{item.message}</p></div>
              {item.type !== 'loading' && <button type="button" onClick={() => dismiss(item.id)} aria-label="Tutup notifikasi" className="rz-toast-close flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-canvas"><X size={15} aria-hidden="true"/></button>}
            </div>;
          })}
        </div>
      </div>
    </ToastContext.Provider>
  );
}
