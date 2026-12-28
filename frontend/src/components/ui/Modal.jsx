import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

const sizes = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl', full: 'max-w-6xl' };

export default function Modal({
  open, onClose, title, description, children, footer, size = 'md',
  busy = false, variant = 'dialog', closeOnOverlay = true, className = ''
}) {
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const busyRef = useRef(busy);
  onCloseRef.current = onClose;
  busyRef.current = busy;
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const frame = requestAnimationFrame(() => {
      const target = panelRef.current?.querySelector('[autofocus], input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled), button:not(:disabled)');
      target?.focus();
    });
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !busyRef.current) onCloseRef.current?.();
      if (event.key !== 'Tab') return;
      const items = [...(panelRef.current?.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])') || [])]
        .filter((item) => item.getAttribute('aria-hidden') !== 'true' && item.getClientRects().length > 0);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || !panelRef.current?.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !panelRef.current?.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previous?.isConnected) previous.focus?.();
    };
  }, [open]);

  if (!open) return null;
  const alert = variant === 'alert';
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto rz-shared-modal-backdrop p-3 backdrop-blur-[3px] sm:p-5"
      onMouseDown={(event) => { if (closeOnOverlay && event.target === event.currentTarget && !busy) onClose?.(); }}>
      <section ref={panelRef} role={alert ? 'alertdialog' : 'dialog'} aria-modal="true" aria-busy={busy || undefined}
        aria-labelledby={titleId} aria-describedby={description ? descriptionId : undefined}
        className={`my-auto flex max-h-[min(90dvh,900px)] w-full ${sizes[size] || sizes.md} flex-col overflow-hidden rz-shared-modal-panel rounded-2xl border shadow-[0_24px_72px_rgba(15,23,42,.2)] animate-[modal-in_180ms_ease-out] ${className}`}>
        <header className="rz-shared-modal-header flex shrink-0 items-start justify-between gap-4 border-b px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 id={titleId} className="text-base font-semibold tracking-tight rz-shared-modal-title">{title}</h2>
            {description && <p id={descriptionId} className="mt-1 text-sm leading-5 rz-shared-modal-description">{description}</p>}
          </div>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Tutup dialog"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg rz-shared-modal-close transition disabled:opacity-50">
            <X size={18} aria-hidden="true"/>
          </button>
        </header>
        <div className="rz-shared-modal-body min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
        {footer && <footer className="rz-shared-modal-footer flex shrink-0 flex-col-reverse gap-2 border-t px-5 py-4 sm:flex-row sm:justify-end sm:px-6">{footer}</footer>}
      </section>
    </div>
  );
}
