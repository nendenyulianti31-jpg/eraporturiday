import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarDays, CheckCircle2, FileCheck2, FileText, GraduationCap, LoaderCircle, Upload, UserRound, Users, X } from 'lucide-react';

const emptyValues = (fields, record = {}) => fields.reduce((out, field) => {
  out[field.name] = record[field.name] !== undefined ? record[field.name] : field.defaultValue !== undefined ? field.defaultValue : field.type === 'checkbox' ? true : '';
  return out;
}, {});

function Section({ icon: Icon, title, note, children }) {
  return <section className="rounded-2xl border border-line bg-white p-4 sm:p-5">
    <div className="mb-4 flex items-start gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><Icon size={17} aria-hidden="true"/></span><div><h3 className="text-sm font-bold text-ink">{title}</h3><p className="mt-0.5 text-xs leading-5 text-muted">{note}</p></div></div>
    {children}
  </section>;
}

function Field({ field, value, onChange, onInvalid, invalid = false }) {
  const cls = 'form-control w-full min-h-11 rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink outline-none transition focus:border-brand-600 focus:ring-4 focus:ring-brand-100' + (invalid ? ' rz-field-invalid' : '');
  if (field.type === 'select') return <select className={cls + ' form-select'} value={value ?? ''} required={field.required} onInvalid={onInvalid} aria-invalid={invalid || undefined} onChange={e => onChange(e.target.value)}><option value="">Pilih {field.label.toLowerCase()}</option>{(field.options || []).map(x => <option key={x.value} value={x.value}>{x.label}</option>)}</select>;
  if (field.type === 'textarea') return <textarea className={cls + ' min-h-24 resize-y'} rows={3} value={value ?? ''} required={field.required} onInvalid={onInvalid} aria-invalid={invalid || undefined} placeholder="Tuliskan alamat lengkap" onChange={e => onChange(e.target.value)}/>;
  return <input className={cls} type={field.type || 'text'} value={value ?? ''} required={field.required} onInvalid={onInvalid} aria-invalid={invalid || undefined} autoComplete={field.name === 'phone' ? 'tel' : field.name === 'fullName' ? 'name' : 'off'} onChange={e => onChange(e.target.value)}/>;
}

function InputField({ name, fields, values, update, invalidField = '', onInvalid }) {
  const field = fields[name];
  if (!field) return null;
  const invalid = invalidField === name;
  return <label className="block min-w-0"><span className="form-label rz-form-label">{field.label}{field.required ? ' *' : ''}</span><Field field={field} value={values[name]} invalid={invalid} onInvalid={onInvalid} onChange={value => update(name, value)}/>{invalid && <span className="rz-field-error" role="alert">Kolom ini wajib diisi.</span>}</label>;
}

function DocumentCard({ title, note, file, accept, checked, onFile, onChecked, hasCheckbox = true }) {
  const id = useId();
  return <div className="min-w-0 rounded-xl border border-line bg-slate-50/70 rz-spmb-document-card p-3.5 sm:p-4">
    <div className="flex items-start gap-2.5"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white rz-spmb-document-icon text-brand-700 shadow-sm"><FileText size={16} aria-hidden="true"/></span><div className="min-w-0 flex-1"><p className="text-xs font-bold text-ink">{title}</p><p className="mt-0.5 text-[11px] leading-4 text-muted">{note}</p></div>{file?.name && <CheckCircle2 size={16} aria-hidden="true" className="shrink-0 text-emerald-600"/>}</div>
    {hasCheckbox && <label className="mt-3 flex min-h-9 cursor-pointer items-center gap-2.5 rounded-lg border border-line bg-white rz-spmb-document-check px-3 py-2 text-xs font-medium text-slate-700 rz-check-card"><input type="checkbox" checked={Boolean(checked)} onChange={e => onChecked(e.target.checked)} className="h-4 w-4 rounded border-line text-brand-600"/>Dokumen sudah diterima</label>}
    <input id={id} type="file" accept={accept} className="sr-only" onChange={e => onFile(e.target.files?.[0] || null)}/>
    <label htmlFor={id} className="mt-3 flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-white rz-spmb-document-upload px-3 py-2 text-xs font-semibold text-brand-700 hover:border-brand-400 hover:bg-brand-50/50"><Upload size={14} aria-hidden="true"/>{file?.name ? 'Ganti berkas' : 'Pilih berkas'}</label>
    <p className={'mt-2 break-all text-[11px] leading-4 ' + (file?.name ? 'text-emerald-700' : 'text-muted')}>{file?.name || 'PDF, JPG, PNG, atau WebP · maksimal 500 KB'}</p>
  </div>;
}

export default function ApplicantFormModal({ title, fields, record, onClose, onSubmit, submitLabel = 'Simpan Pendaftar' }) {
  const [values, setValues] = useState(() => emptyValues(fields, record));
  const [error, setError] = useState('');
  const [invalidField, setInvalidField] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const titleId = useId();
  const descriptionId = useId();
  const map = Object.fromEntries(fields.map(field => [field.name, field]));
  const editing = String(title || '').toLowerCase().includes('edit');

  useEffect(() => { setValues(emptyValues(fields, record)); setError(''); setInvalidField(''); }, [fields, record]);
  useEffect(() => {
    const previousActiveElement = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const panel = panelRef.current;
    const frame = window.requestAnimationFrame(() => {
      panel?.querySelector('input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled), button:not(:disabled)')?.focus();
    });
    const keydown = event => {
      if (event.key === 'Escape' && !savingRef.current) {
        event.preventDefault();
        onCloseRef.current?.();
      }
      if (event.key === 'Tab' && panel) {
        const nodes = [...panel.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])')]
          .filter((node) => node.getAttribute('aria-hidden') !== 'true' && node.getClientRects().length > 0);
        if (!nodes.length) return;
        if (event.shiftKey && (document.activeElement === nodes[0] || !panel.contains(document.activeElement))) {
          event.preventDefault();
          nodes[nodes.length - 1].focus();
        } else if (!event.shiftKey && (document.activeElement === nodes[nodes.length - 1] || !panel.contains(document.activeElement))) {
          event.preventDefault();
          nodes[0].focus();
        }
      }
    };
    window.addEventListener('keydown', keydown);
    return () => {
      window.cancelAnimationFrame(frame);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', keydown);
      if (previousActiveElement?.isConnected) previousActiveElement.focus?.();
    };
  }, []);

  const update = (key, value) => {
    setInvalidField(current => current === key ? '' : current);
    setError('');
    setValues(current => ({ ...current, [key]: value }));
  };
  async function submit(event) {
    event.preventDefault();
    if (savingRef.current) return;
    const missing = fields.find(field => field.required && !String(values[field.name] ?? '').trim());
    if (missing) { setInvalidField(missing.name); setError('Lengkapi ' + missing.label + ' terlebih dahulu.'); return; }
    savingRef.current = true; setSaving(true); setError(''); setInvalidField('');
    try { await onSubmit(values); }
    catch (e) { setError(e.message || 'Data pendaftar belum dapat disimpan.'); }
    finally { savingRef.current = false; setSaving(false); }
  }

  const docs = [
    { key: 'kk', file: 'kkFile', title: 'Kartu Keluarga', note: 'Scan Kartu Keluarga' },
    { key: 'akta', file: 'aktaFile', title: 'Akta Kelahiran', note: 'Scan akta kelahiran' },
    { key: 'ijazah', file: 'ijazahFile', title: 'Ijazah / SKL', note: 'Ijazah SMP atau Surat Keterangan Lulus' },
    { key: null, file: 'photoFile', title: 'Pas foto', note: 'Foto terbaru calon peserta didik', hasCheckbox: false }
  ];

  return createPortal(<div className="modal-overlay" onMouseDown={e => { if (e.target === e.currentTarget && !saving) onClose(); }}>
    <form ref={panelRef} role="dialog" aria-modal="true" aria-busy={saving} aria-labelledby={titleId} aria-describedby={descriptionId} onSubmit={submit} className="modal-panel modal-panel-enter spmb-form-panel">
      <header className="spmb-form-header">
        <div className="min-w-0"><span className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[.12em] text-brand-700"><GraduationCap size={13} aria-hidden="true"/> Penerimaan Murid Baru</span><h2 id={titleId} className="text-lg font-bold tracking-tight text-ink sm:text-xl">{title || 'Entri Siswa Baru SPMB'}</h2><p id={descriptionId} className="mt-1 text-xs leading-5 text-muted">Lengkapi biodata calon peserta didik dan berkas persyaratannya.</p></div>
        <button type="button" onClick={onClose} disabled={saving} aria-label="Tutup" className="icon-button shrink-0"><X size={18} aria-hidden="true"/></button>
      </header>

      <div className="spmb-form-content">
        <div className="mb-4 grid gap-3 rounded-2xl border border-brand-100 bg-brand-50/60 p-3.5 sm:grid-cols-[minmax(0,1fr)_minmax(220px,.55fr)] sm:items-center sm:px-4">
          <div className="flex items-start gap-2.5"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-brand-700"><CalendarDays size={16} aria-hidden="true"/></span><div><p className="text-xs font-bold text-ink">Informasi pendaftaran</p><p className="mt-0.5 text-[11px] leading-4 text-muted">Tanggal pendaftaran calon peserta didik.</p></div></div>
          <InputField name="date" fields={map} values={values} update={update} invalidField={invalidField} onInvalid={() => { setInvalidField('date'); setError('Lengkapi ' + map.date.label + ' terlebih dahulu.'); }}/>
        </div>

        <div className="space-y-4">
          <Section icon={UserRound} title="Biodata calon peserta didik" note="Identitas utama sesuai dokumen resmi."><div className="grid gap-3 sm:grid-cols-2">{['fullName','nisn','gender','birthPlace','birthDate','religion'].map(name => <InputField key={name} name={name} fields={map} values={values} update={update} invalidField={invalidField} onInvalid={() => { setInvalidField(name); setError("Lengkapi " + map[name].label + " terlebih dahulu."); }}/>)}</div></Section>
          <Section icon={GraduationCap} title="Asal sekolah dan pilihan program" note="Informasi sekolah sebelumnya dan jurusan yang dipilih."><div className="grid gap-3 sm:grid-cols-2">{['origin','major'].map(name => <InputField key={name} name={name} fields={map} values={values} update={update} invalidField={invalidField} onInvalid={() => { setInvalidField(name); setError("Lengkapi " + map[name].label + " terlebih dahulu."); }}/>)}</div></Section>
          <Section icon={Users} title="Orang tua / wali dan kontak" note="Kontak yang dapat dihubungi selama proses penerimaan."><div className="grid gap-3 sm:grid-cols-2">{['fatherName','motherName','phone','address'].map(name => <div key={name} className={name === 'address' ? 'sm:col-span-2' : ''}><InputField name={name} fields={map} values={values} update={update} invalidField={invalidField} onInvalid={() => { setInvalidField(name); setError("Lengkapi " + map[name].label + " terlebih dahulu."); }}/></div>)}</div></Section>
          <Section icon={FileCheck2} title="Kelengkapan berkas" note="Tandai dokumen yang sudah diterima dan unggah hasil pindai jika tersedia."><div className="grid gap-3 sm:grid-cols-2">{docs.map(item => <DocumentCard key={item.file} title={item.title} note={item.note} file={values[item.file]} accept={map[item.file]?.accept} checked={item.key ? values[item.key] : undefined} hasCheckbox={item.hasCheckbox !== false} onChecked={checked => update(item.key, checked)} onFile={file => { update(item.file, file); if (file && item.key) update(item.key, true); }}/>)}</div></Section>
        </div>
        {error && <p role="alert" className="alert alert--danger mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs leading-5 text-red-700">{error}</p>}
      </div>

      <footer className="spmb-form-footer"><p className="hidden text-[11px] text-muted sm:block"><strong className="text-ink">*</strong> Wajib diisi</p><div className="flex gap-2"><button type="button" onClick={onClose} disabled={saving} className="button-secondary min-h-10">Batal</button><button type="submit" disabled={saving} className="button-primary min-h-10 min-w-36">{saving ? <><LoaderCircle size={15} className="animate-spin" aria-hidden="true"/><span>Menyimpan…</span></> : editing ? 'Simpan Perubahan' : submitLabel}</button></div></footer>
    </form>
  </div>, document.body);
}
