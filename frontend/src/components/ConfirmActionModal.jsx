import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export default function ConfirmActionModal({
  open,
  onClose,
  onConfirm,
  title,
  description,
  eyebrow = 'KONFIRMASI',
  icon: Icon,
  tone = 'danger',
  contextLabel = '',
  contextCaption = '',
  note = '',
  confirmLabel = 'Konfirmasi',
  busyLabel = 'Memproses…',
  busy = false
}) {
  const [mounted, setMounted] = useState(Boolean(open));
  const [closing, setClosing] = useState(false);
  const panelRef = useRef(null);
  const cancelRef = useRef(null);
  const titleId = useId();
  const descriptionId = useId();
  const noteId = useId();
  const onCloseRef = useRef(onClose);
  const busyRef = useRef(busy);

  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);
  useEffect(() => { busyRef.current = busy; }, [busy]);

  useEffect(() => {
    let timer;
    let frame;
    if (open) {
      setMounted(true);
      setClosing(false);
      frame = window.requestAnimationFrame(() => cancelRef.current?.focus());
    } else if (mounted) {
      setClosing(true);
      timer = window.setTimeout(() => {
        setMounted(false);
        setClosing(false);
      }, 210);
    }
    return () => {
      if (timer) window.clearTimeout(timer);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !busyRef.current) {
        event.preventDefault();
        onCloseRef.current?.();
        return;
      }
      if (event.key !== 'Tab' || !panelRef.current) return;
      const items = [...panelRef.current.querySelectorAll('button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])')]
        .filter((item) => item.getAttribute('aria-hidden') !== 'true');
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
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      previous?.focus?.();
    };
  }, [open]);

  if (!mounted) return null;
  const describedBy = [description ? descriptionId : null, note ? noteId : null].filter(Boolean).join(' ') || undefined;
  const danger = tone === 'danger';
  const accent = danger
    ? { icon: 'confirm-action-icon-danger', button: 'confirm-action-button-danger', eyebrow: 'confirm-action-eyebrow-danger', mark: 'confirm-action-mark-danger' }
    : { icon: 'confirm-action-icon-neutral', button: 'confirm-action-button-neutral', eyebrow: 'confirm-action-eyebrow-neutral', mark: 'confirm-action-mark-neutral' };

  return createPortal(
    <div
      className={'confirm-action-backdrop' + (closing ? ' is-closing' : '')}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy && !closing) onClose?.();
      }}
      aria-hidden={closing}
    >
      <section
        ref={panelRef}
        role="alertdialog"
        aria-modal="true"
        aria-busy={busy || undefined}
        aria-labelledby={titleId}
        aria-describedby={describedBy}
        inert={closing}
        className={'confirm-action-panel' + (closing ? ' is-closing' : '')}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          disabled={busy || closing}
          aria-label="Tutup dialog"
          className="confirm-action-close"
        >
          <X size={18} aria-hidden="true"/>
        </button>

        <div className="confirm-action-main">
          <div aria-hidden="true" className={'confirm-action-icon ' + accent.icon}>
            {Icon && <Icon size={23} strokeWidth={2.1}/>}
            <span className={'confirm-action-icon-mark ' + accent.mark}/>
          </div>
          <div className={'confirm-action-eyebrow ' + accent.eyebrow}>{eyebrow}</div>
          <h2 id={titleId} className="confirm-action-title">{title}</h2>
          {description && <p id={descriptionId} className="confirm-action-description">{description}</p>}

          {contextLabel && (
            <div className="confirm-action-context">
              <span aria-hidden="true" className="confirm-action-context-dot"/>
              <div className="min-w-0 flex-1">
                {contextCaption && <p className="confirm-action-context-caption">{contextCaption}</p>}
                <p className="confirm-action-context-label">{contextLabel}</p>
              </div>
            </div>
          )}

          {note && (
            <div id={noteId} className={'confirm-action-note' + (danger ? ' confirm-action-note-danger' : ' confirm-action-note-neutral')}>
              {note}
            </div>
          )}
        </div>

        <footer className="confirm-action-footer">
          <button
            ref={cancelRef}
            type="button"
            onClick={onClose}
            disabled={busy || closing}
            className="confirm-action-cancel"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy || closing}
            className={'confirm-action-submit ' + accent.button}
          >
            {busy && <span className="confirm-action-spinner" aria-hidden="true"/>}
            {busy ? busyLabel : confirmLabel}
          </button>
        </footer>
      </section>
    </div>,
    document.body
  );
}
