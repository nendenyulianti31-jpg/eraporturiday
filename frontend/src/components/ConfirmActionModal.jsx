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

    function getFocusableItems() {
      const panel = panelRef.current;
      if (!panel) return [];
      return [...panel.querySelectorAll(
        'a[href], area[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
      )].filter((item) =>
        item.getAttribute('aria-hidden') !== 'true' &&
        !item.closest('[aria-hidden="true"], [inert]') &&
        item.getAttribute('tabindex') !== '-1' &&
        !item.hasAttribute('disabled') &&
        item.getClientRects().length > 0
      );
    }

    const focusFrame = window.requestAnimationFrame(() => {
      const target = cancelRef.current || getFocusableItems()[0] || panelRef.current;
      target?.focus();
    });

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !busyRef.current) {
        event.preventDefault();
        onCloseRef.current?.();
        return;
      }
      if (event.key !== 'Tab' || !panelRef.current) return;

      const items = getFocusableItems();
      if (!items.length) {
        event.preventDefault();
        panelRef.current.focus();
        return;
      }

      const first = items[0];
      const last = items[items.length - 1];
      const activeIsInside = panelRef.current.contains(document.activeElement);

      if (!activeIsInside) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, [open]);

  if (!mounted) return null;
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
        tabIndex="-1"
        aria-labelledby={titleId}
        aria-describedby={[description && descriptionId, note && noteId].filter(Boolean).join(" ") || undefined}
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
          <X size={18}/>
        </button>

        <div className="confirm-action-main">
          <div className={'confirm-action-icon ' + accent.icon}>
            {Icon && <Icon size={23} strokeWidth={2.1}/>}
            <span className={'confirm-action-icon-mark ' + accent.mark}/>
          </div>
          <div className={'confirm-action-eyebrow ' + accent.eyebrow}>{eyebrow}</div>
          <h2 id={titleId} className="confirm-action-title">{title}</h2>
          {description && <p id={descriptionId} className="confirm-action-description">{description}</p>}

          {contextLabel && (
            <div className="confirm-action-context">
              <span className="confirm-action-context-dot"/>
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
