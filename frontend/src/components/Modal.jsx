import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

function initialValues(fields, record = {}) {
  return fields.reduce((values, field) => {
    values[field.name] = record[field.name] !== undefined ? record[field.name] :
      field.defaultValue !== undefined ? field.defaultValue :
      field.type === 'checkbox' ? true : field.type === 'multicheck' ? [] : '';
    return values;
  }, {});
}

function FieldControl({ field, value, onChange, choices = [] }) {
  const options = field.source ? choices : field.options || [];
  if (field.type === 'checkbox') {
    return (
      <label className="flex items-center gap-3 rounded-xl border border-line px-3 py-3 text-sm text-ink">
        <input type="checkbox" checked={Boolean(value)} onChange={(event) => onChange(event.target.checked)} className="h-4 w-4 rounded border-line text-brand-600 focus:ring-brand-500" />
        {field.label}
      </label>
    );
  }
  if (field.type === 'multicheck') {
    const selected = Array.isArray(value) ? value : [];
    return (
      <div className="rounded-xl border border-line p-3">
        <p className="mb-2 text-xs font-semibold text-muted">{field.label}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {options.map((option) => (
            <label key={option.value} className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" checked={selected.includes(option.value)} onChange={(event) => {
                onChange(event.target.checked ? [...selected, option.value] : selected.filter((item) => item !== option.value));
              }} className="h-4 w-4 rounded border-line text-brand-600 focus:ring-brand-500" />
              {option.label}
            </label>
          ))}
        </div>
      </div>
    );
  }
  if (field.type === 'select') {
    return (
      <select value={value ?? ''} onChange={(event) => onChange(event.target.value)} required={field.required} className="field-control">
        {field.allowEmpty && <option value="">Tidak ditentukan</option>}
        {!field.allowEmpty && <option value="">Pilih {field.label.toLowerCase()}</option>}
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    );
  }
  if (field.type === 'textarea') {
    return <textarea value={value ?? ''} onChange={(event) => onChange(event.target.value)} required={field.required} rows={3} className="field-control min-h-24 resize-y" />;
  }
  return (
    <input
      type={field.type || 'text'}
      value={value ?? ''}
      onChange={(event) => onChange(field.type === 'number' ? event.target.value : event.target.value)}
      required={field.required}
      min={field.min}
      max={field.max}
      className="field-control"
    />
  );
}

export default function Modal({ title, description, fields, record, choices = {}, submitLabel = 'Simpan', onClose, onSubmit, busy = false, extra = null }) {
  const [values, setValues] = useState(() => initialValues(fields, record));
  const [formError, setFormError] = useState('');

  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');
    try {
      await onSubmit(values);
    } catch (error) {
      setFormError(error.message || 'Data belum dapat disimpan.');
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <form onSubmit={handleSubmit} className="modal-panel-enter max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl bg-white p-5 shadow-menu sm:rounded-2xl sm:p-7">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-ink">{title}</h2>
            {description && <p className="mt-1 text-sm text-muted">{description}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="rounded-full p-2 text-muted transition hover:bg-canvas hover:text-ink"><X size={18} /></button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {fields.map((field) => (
            <div key={field.name} className={field.type === 'textarea' || field.type === 'multicheck' ? 'sm:col-span-2' : ''}>
              {field.type !== 'checkbox' && field.type !== 'multicheck' && <label className="mb-1.5 block text-xs font-semibold text-muted">{field.label}{field.required ? ' *' : ''}</label>}
              <FieldControl field={field} value={values[field.name]} onChange={(nextValue) => setValues((current) => ({ ...current, [field.name]: nextValue }))} choices={choices[field.source] || []} />
            </div>
          ))}
          {extra}
        </div>
        {formError && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</p>}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className="button-secondary">Batal</button>
          <button type="submit" disabled={busy} className="button-primary">{busy ? 'Menyimpan…' : submitLabel}</button>
        </div>
      </form>
    </div>
  );
}
