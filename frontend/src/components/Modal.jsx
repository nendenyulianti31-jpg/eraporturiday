import { useEffect, useId, useRef, useState } from 'react';
import { LoaderCircle, X } from 'lucide-react';
import { createPortal } from 'react-dom';

function initialValues(fields, record = {}) {
  return fields.reduce((values, field) => {
    values[field.name] = record[field.name] !== undefined ? record[field.name] :
      field.defaultValue !== undefined ? field.defaultValue :
      field.type === 'checkbox' ? true : field.type === 'multicheck' ? [] : '';
    return values;
  }, {});
}

function FieldControl({ field, value, onChange, onInvalid, choices = [], invalid = false }) {
  const configuredOptions = field.source ? choices : field.options || [];
  const options = field.name === 'roles'
    ? (() => {
        const roleOptions = new Map(configuredOptions.map((option) => [option.value, option]));
        roleOptions.set('STAF_TU', { value: 'STAF_TU', label: 'Staf TU' });
        roleOptions.set('BENDAHARA', { value: 'BENDAHARA', label: 'Bendahara' });
        return [...roleOptions.values()];
      })()
    : configuredOptions;
  if (field.type === 'file') {
    return (
      <div className="space-y-2">
        <input
          type="file"
          accept={field.accept || undefined}
          multiple={Boolean(field.multiple)}
          onChange={(event) => {
            const files = Array.from(event.target.files || []).map((file) => field.upload ? file : ({
              name: file.name, size: file.size, type: file.type, lastModified: file.lastModified
            }));
            onChange(field.multiple ? files : (files[0] || null));
          }}
          className={'field-control form-control file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-brand-700 ' + (invalid ? 'rz-field-invalid' : '')}
          aria-invalid={invalid || undefined}
          aria-label={field.label}
        />
        {value && (Array.isArray(value) ? value.length > 0 : value.name) && (
          <p className="break-all text-xs text-muted">
            {Array.isArray(value) ? value.map((file) => file.name).join(', ') : value.name}
          </p>
        )}
      </div>
    );
  }
  if (field.type === 'checkbox') {
    return (
      <label className={'rz-check-card modal-checkbox-control text-sm text-ink' + (invalid ? ' rz-field-invalid' : '')}>
        <input type="checkbox" checked={Boolean(value)} onChange={(event) => onChange(event.target.checked)} onInvalid={onInvalid} required={field.required} aria-invalid={invalid || undefined} className="form-check-input h-4 w-4 rounded border-line text-brand-600 focus:ring-brand-500" />
        {field.label}
      </label>
    );
  }
  if (field.type === 'multicheck') {
    const selected = Array.isArray(value) ? value : [];
    return (
      <div className={'rz-well p-3' + (invalid ? ' rz-field-invalid' : '')} role="group" aria-required={field.required || undefined} aria-invalid={invalid || undefined}>
        <p className="mb-2 text-xs font-semibold text-muted">{field.label}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {options.map((option) => (
            <label key={option.value} className="rz-check-card flex items-center text-sm text-ink">
              <input type="checkbox" checked={selected.includes(option.value)} aria-invalid={invalid || undefined} onChange={(event) => {
                onChange(event.target.checked ? [...selected, option.value] : selected.filter((item) => item !== option.value));
              }} className="form-check-input h-4 w-4 rounded border-line text-brand-600 focus:ring-brand-500" />
              {option.label}
            </label>
          ))}
        </div>
      </div>
    );
  }
  if (field.type === 'currency') {
    const digits = String(value ?? '').replace(/[^0-9]/g, '');
    const formatted = digits ? new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(Number(digits)) : '';
    return (
      <input
        type="text"
        inputMode="numeric"
        value={formatted}
        onChange={(event) => onChange(event.target.value.replace(/[^0-9]/g, ''))}
        required={field.required}
        onInvalid={onInvalid}
        placeholder={field.placeholder || '0'}
        className={'field-control form-control ' + (invalid ? 'rz-field-invalid' : '')}
        aria-invalid={invalid || undefined}
        aria-label={field.label}
      />
    );
  }
  if (field.type === 'select') {
    return (
      <select value={value ?? ''} onChange={(event) => onChange(event.target.value)} onInvalid={onInvalid} required={field.required} aria-invalid={invalid || undefined} className={'field-control form-select ' + (invalid ? 'rz-field-invalid' : '')}>
        {field.allowEmpty && <option value="">Tidak ditentukan</option>}
        {!field.allowEmpty && <option value="">Pilih {field.label.toLowerCase()}</option>}
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    );
  }
  if (field.type === 'textarea') {
    return <textarea value={value ?? ''} onChange={(event) => onChange(event.target.value)} onInvalid={onInvalid} required={field.required} aria-invalid={invalid || undefined} rows={3} className={'field-control form-control min-h-24 resize-y ' + (invalid ? 'rz-field-invalid' : '')} />;
  }
  return (
    <input
      type={field.type || 'text'}
      value={value ?? ''}
      onChange={(event) => onChange(field.type === 'number' ? event.target.value : event.target.value)}
      required={field.required}
      onInvalid={onInvalid}
      aria-invalid={invalid || undefined}
      placeholder={field.placeholder || undefined}
      min={field.min}
      max={field.max}
      className={'field-control form-control ' + (invalid ? 'rz-field-invalid' : '')}
    />
  );
}

export default function Modal({ title, description, fields, record, choices = {}, submitLabel = 'Simpan', onClose, onSubmit, busy = false, extra = null }) {
  const [values, setValues] = useState(() => initialValues(fields, record));
  const [formError, setFormError] = useState('');
  const [invalidField, setInvalidField] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const panelRef = useRef(null);
  const submittingRef = useRef(false);
  const onCloseRef = useRef(onClose);
  const busyRef = useRef(busy);
  onCloseRef.current = onClose;
  busyRef.current = busy;
  const titleId = useId();
  const descriptionId = useId();
  const fieldsKey = fields.map((field) => field.name + ':' + (field.type || 'text')).join('|');
  const recordKey = JSON.stringify(record || {});

  useEffect(() => {
    setValues(initialValues(fields, record));
    setFormError('');
    setInvalidField('');
  }, [fieldsKey, recordKey]);

  useEffect(() => {
    const previousActiveElement = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const panel = panelRef.current;
    const frame = window.requestAnimationFrame(() => {
      const focusable = panel?.querySelector('input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled), button:not(:disabled)');
      focusable?.focus();
    });

    function onKeyDown(event) {
      if (event.key === 'Escape' && !busyRef.current && !submittingRef.current) {
        event.preventDefault();
        onCloseRef.current?.();
      }
      if (event.key === 'Tab' && panel) {
        const items = [...panel.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])')]
          .filter((item) => item.getAttribute('aria-hidden') !== 'true' && item.getClientRects().length > 0);
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (event.shiftKey && (document.activeElement === first || !panel.contains(document.activeElement))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (document.activeElement === last || !panel.contains(document.activeElement))) {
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
      if (previousActiveElement?.isConnected) previousActiveElement.focus?.();
    };
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    if (busy || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setFormError('');
    setInvalidField('');
    try {
      const missing = fields.find((field) => {
        if (!field.required) return false;
        const value = values[field.name];
        if (field.type === 'checkbox') return !Boolean(value);
        if (field.type === 'multicheck') return !Array.isArray(value) || value.length === 0;
        if (field.type === 'file') return !(Array.isArray(value) ? value.length > 0 : value?.name);
        return !String(value ?? '').trim();
      });
      if (missing) {
        setInvalidField(missing.name);
        setFormError('Lengkapi ' + missing.label + ' terlebih dahulu.');
        return;
      }
      await onSubmit(values);
    } catch (error) {
      setFormError(error.message || 'Data belum dapat disimpan.');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return createPortal(
    <div className="modal-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy && !submitting) onClose(); }}>
      <form ref={panelRef} role="dialog" aria-modal="true" aria-busy={busy || submitting} aria-labelledby={titleId} aria-describedby={description ? descriptionId : undefined} onSubmit={handleSubmit} className="modal-panel modal-panel-enter">
        <div className="modal-header">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-bold tracking-tight text-ink">{title}</h2>
            {description && <p id={descriptionId} className="mt-1 text-sm leading-6 text-muted">{description}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" disabled={busy || submitting} className="icon-button shrink-0"><X size={18} /></button>
        </div>
        <div className="modal-content">
          <div className="grid gap-4 sm:grid-cols-2">
            {fields.filter((field) => !field.visibleWhenRole || (Array.isArray(values.roles) && values.roles.includes(field.visibleWhenRole))).map((field) => (
              <div
                key={field.name}
                className={[
                  'modal-field-row',
                  field.type === 'checkbox' ? 'modal-field-checkbox' : '',
                  field.type === 'textarea' || field.type === 'multicheck' ? 'sm:col-span-2' : ''
                ].filter(Boolean).join(' ')}
              >
                {field.type !== 'checkbox' && field.type !== 'multicheck' && (
                  <label className="modal-field-label form-label">{field.label}{field.required ? ' *' : ''}</label>
                )}
                <FieldControl
                  field={field}
                  value={values[field.name]}
                  onChange={(nextValue) => {
                  setInvalidField((current) => current === field.name ? '' : current);
                  setFormError('');
                  setValues((current) => {
                    const next = { ...current, [field.name]: nextValue };
                    const subjectField = fields.find((item) => item.name === 'subjectId' && item.filterBy === 'classId');
                    if (subjectField && ['classId', 'academicYear', 'semester'].includes(field.name) && current[subjectField.name]) {
                      const selectedClass = (choices.classes || []).find((item) => item.value === next.classId);
                      const currentSubject = (choices.subjects || []).find((item) => item.value === current[subjectField.name]);
                      const wrongMajor = currentSubject && currentSubject.jurusanId && currentSubject.jurusanId !== (selectedClass?.jurusanId || '');
                      const alreadyAssigned = (choices.assignments || []).some((assignment) =>
                        String(assignment.classId) === String(next.classId) &&
                        String(assignment.subjectId) === String(current[subjectField.name]) &&
                        String(assignment.academicYear) === String(next.academicYear) &&
                        String(assignment.semester) === String(next.semester)
                      );
                      if (wrongMajor || alreadyAssigned) next[subjectField.name] = '';
                    }
                    return next;
                  });
                }}
                  invalid={invalidField === field.name}
                  onInvalid={() => {
                    setInvalidField(field.name);
                    setFormError('Lengkapi ' + field.label + ' terlebih dahulu.');
                  }}
                  choices={(() => {
                    const options = choices[field.source] || [];
                    if (!field.filterBy) return options;
                    const selected = (choices.classes || []).find((item) => item.value === values[field.filterBy]);
                    let filtered = options.filter((item) => !item[field.matchBy] || item[field.matchBy] === (selected?.jurusanId || ''));
                    if (field.excludeAssigned && values.classId && values.academicYear && values.semester) {
                      const assignedSubjectIds = new Set((choices.assignments || []).filter((assignment) =>
                        String(assignment.classId) === String(values.classId) &&
                        String(assignment.academicYear) === String(values.academicYear) &&
                        String(assignment.semester) === String(values.semester)
                      ).map((assignment) => String(assignment.subjectId)));
                      filtered = filtered.filter((option) => !assignedSubjectIds.has(String(option.value)));
                    }
                    return filtered;
                  })()}
                />
                {invalidField === field.name && <p className="rz-field-error" role="alert">Kolom ini wajib diisi.</p>}
              </div>
            ))}
            {extra}
          </div>
          {formError && <p role="alert" className="alert alert--danger mt-4 px-3 py-2.5 text-sm">{formError}</p>}
        </div>
        <div className="modal-footer">
          <button type="button" onClick={onClose} disabled={busy || submitting} className="button-secondary btn btn-outline-secondary">Batal</button>
          <button type="submit" disabled={busy || submitting} className="button-primary btn btn-primary">{busy || submitting ? <><LoaderCircle size={15} className="animate-spin" aria-hidden="true"/><span>Menyimpan…</span></> : submitLabel}</button>
        </div>
      </form>
    </div>,
    document.body
  );
}
