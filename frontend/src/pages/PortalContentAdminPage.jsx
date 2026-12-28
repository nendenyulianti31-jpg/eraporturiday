import { useEffect, useRef, useState } from 'react';
import { Check, Globe, LoaderCircle, Plus, RefreshCw, Save, Trash2 } from 'lucide-react';
import { useAuth } from '../AuthContext.jsx';
import { api } from '../api.js';
import { DEFAULT_PORTAL_CONTENT, mergePortalContent } from './portalContentDefaults.js';

function Field({ label, value, onChange, multiline = false, type = 'text', placeholder = '', rows = 3 }) {
  const common = {
    value: value ?? '',
    onChange: (event) => onChange(event.target.value),
    placeholder,
    className: 'field-control'
  };
  return (
    <label className="block min-w-0">
      <span className="form-label">{label}</span>
      {multiline
        ? <textarea {...common} rows={rows} className="field-control min-h-[82px] resize-y form-control" />
        : <input {...common} type={type} />}
    </label>
  );
}

function ItemEditor({ title, description, items, fields, onChange, onAdd, onRemove }) {
  return (
    <section className="min-w-0 rounded-xl border border-line bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-ink">{title}</h2>
          {description && <p className="mt-1 text-xs leading-5 text-muted">{description}</p>}
        </div>
        <button type="button" onClick={onAdd} className="button-secondary inline-flex min-h-9 items-center gap-2 px-3 text-xs"><Plus size={14} /> Tambah</button>
      </div>
      {items.length ? (
        <div className="space-y-3">
          {items.map((item, index) => (
            <article key={item.id || index} className="min-w-0 rounded-lg border border-line bg-canvas/40 p-3 sm:p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted">{title} {index + 1}</span>
                <button type="button" onClick={() => onRemove(index)} className="icon-button !h-8 !w-8 text-rose-600" aria-label={'Hapus ' + title + ' ' + (index + 1)}><Trash2 size={15} /></button>
              </div>
              <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                {fields.map((field) => (
                  <div key={field.name} className={field.full ? 'sm:col-span-2' : ''}>
                    <Field
                      label={field.label}
                      value={item[field.name]}
                      onChange={(value) => onChange(index, field.name, value)}
                      multiline={field.multiline}
                      rows={field.rows || 3}
                      type={field.type || 'text'}
                      placeholder={field.placeholder || ''}
                    />
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-line px-4 py-8 text-center text-xs text-muted">Belum ada {title.toLowerCase()}. Gunakan tombol Tambah untuk mengisi.</div>
      )}
    </section>
  );
}

const newId = (prefix) => prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);

export default function PortalContentAdminPage() {
  const { token } = useAuth();
  const [content, setContent] = useState(DEFAULT_PORTAL_CONTENT);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const saveLock = useRef(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api.getSettings(token).then((result) => {
      if (active) setContent(mergePortalContent(result?.settings?.portalContent));
    }).catch((requestError) => {
      if (active) setError(requestError.message || 'Konten portal belum dapat dimuat.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [token]);

  function setRoot(key, value) {
    setContent((current) => ({ ...current, [key]: value }));
  }
  function setGroup(group, key, value) {
    setContent((current) => ({ ...current, [group]: { ...current[group], [key]: value } }));
  }
  function updateArrayItem(arrayName, index, key, value) {
    setContent((current) => ({
      ...current,
      [arrayName]: current[arrayName].map((item, itemIndex) => itemIndex === index ? { ...item, [key]: value } : item)
    }));
  }
  function addArrayItem(arrayName, defaults) {
    setContent((current) => ({
      ...current,
      [arrayName]: [...current[arrayName], { id: newId(arrayName), ...defaults }]
    }));
  }
  function removeArrayItem(arrayName, index) {
    setContent((current) => ({
      ...current,
      [arrayName]: current[arrayName].filter((_, itemIndex) => itemIndex !== index)
    }));
  }

  async function save(event) {
    event.preventDefault();
    if (saveLock.current) return;
    saveLock.current = true;
    setSaving(true);
    setNotice('');
    setError('');
    try {
      const result = await api.updateSettings({ portalContent: content }, token);
      setContent(mergePortalContent(result?.settings?.portalContent || content));
      setNotice('Konten portal berhasil disimpan dan akan tampil pada halaman depan.');
    } catch (requestError) {
      setError(requestError.message || 'Konten portal belum berhasil disimpan.');
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="rounded-xl border border-line bg-white p-8 text-center text-sm text-muted"><LoaderCircle className="mx-auto mb-2 animate-spin" size={20} />Memuat konten portal…</div>;
  }

  return (
    <form onSubmit={save} className="min-w-0 space-y-4">
      <section className="rounded-xl border border-line bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="rounded-xl bg-brand-50 p-3 text-brand-700"><Globe size={20} /></span>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-ink">Status Portal Publik</h2>
              <p className="mt-1 text-xs text-muted">Atur apakah beranda publik dapat ditampilkan pengunjung.</p>
            </div>
          </div>
          <label className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-line px-3 text-xs font-semibold text-ink">
            <input type="checkbox" checked={content.published !== false} onChange={(event) => setRoot('published', event.target.checked)} className="form-check-input h-4 w-4 accent-brand-700" />
            Portal dipublikasikan
          </label>
        </div>
      </section>

      <div className="rounded-xl border border-blue-100 bg-blue-50/60 px-4 py-3 text-xs leading-5 text-blue-900">
        <strong>Data otomatis:</strong> jumlah siswa aktif dihitung dari Data Master Siswa, Guru/GTK dihitung dari gabungan profil GTK aktif dan akun GTK yang belum memiliki profil, sedangkan jumlah konsentrasi keahlian dihitung dari Data Master Jurusan. Ubah data pokok melalui menu Administrasi masing-masing; angka di portal akan mengikuti sumber tersebut. Admin mengelola teks, pengumuman, agenda, detail program, unduhan, FAQ, kontak, dan PPDB dari halaman ini.
      </div>

      {error && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs leading-5 text-rose-700">{error}</div>}
      {notice && <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs leading-5 text-emerald-800">{notice}</div>}

      <section className="rounded-xl border border-line bg-white p-4 shadow-sm sm:p-5">
        <h2 className="mb-4 text-sm font-bold text-ink">Beranda & Identitas Konten</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><Field label="Label hero / akreditasi / tahun ajaran" value={content.hero.badge} onChange={(value) => setGroup('hero', 'badge', value)} /></div>
          <div className="sm:col-span-2"><Field label="Deskripsi utama portal" value={content.hero.description} onChange={(value) => setGroup('hero', 'description', value)} multiline rows={3} /></div>
          <div className="sm:col-span-2"><Field label="Tagline footer" value={content.footerTagline} onChange={(value) => setRoot('footerTagline', value)} multiline rows={2} /></div>
        </div>
      </section>

      <section className="rounded-xl border border-line bg-white p-4 shadow-sm sm:p-5">
        <h2 className="mb-4 text-sm font-bold text-ink">Konten Halaman Login</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><Field label="Judul sambutan" value={content.login.title} onChange={(value) => setGroup('login', 'title', value)} /></div>
          <div className="sm:col-span-2"><Field label="Kalimat sambutan" value={content.login.description} onChange={(value) => setGroup('login', 'description', value)} multiline rows={2} /></div>
          <div className="sm:col-span-2"><Field label="Bantuan akun" value={content.login.helpText} onChange={(value) => setGroup('login', 'helpText', value)} /></div>
        </div>
      </section>

      <section className="rounded-xl border border-line bg-white p-4 shadow-sm sm:p-5">
        <h2 className="mb-4 text-sm font-bold text-ink">Kontak & Jam Layanan</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Email resmi" value={content.contact.email} onChange={(value) => setGroup('contact', 'email', value)} type="email" />
          <Field label="Nomor telepon / Helpdesk (opsional)" value={content.contact.phone} onChange={(value) => setGroup('contact', 'phone', value)} />
          <Field label="Jam layanan" value={content.contact.officeHours} onChange={(value) => setGroup('contact', 'officeHours', value)} />
          <Field label="Alamat ringkas" value={content.contact.address} onChange={(value) => setGroup('contact', 'address', value)} />
          <div className="sm:col-span-2"><Field label="Alamat lengkap untuk footer" value={content.contact.fullAddress} onChange={(value) => setGroup('contact', 'fullAddress', value)} /></div>
        </div>
      </section>

      <section className="rounded-xl border border-line bg-white p-4 shadow-sm sm:p-5">
        <h2 className="mb-4 text-sm font-bold text-ink">Kalender Akademik Ringkas</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Judul hitung mundur" value={content.countdown.title} onChange={(value) => setGroup('countdown', 'title', value)} />
          <Field label="Waktu tujuan" value={content.countdown.dateTime} onChange={(value) => setGroup('countdown', 'dateTime', value)} type="datetime-local" />
          <div className="sm:col-span-2"><Field label="Tanggal yang ditampilkan" value={content.countdown.displayDate} onChange={(value) => setGroup('countdown', 'displayDate', value)} /></div>
        </div>
      </section>

      <section className="rounded-xl border border-line bg-white p-4 shadow-sm sm:p-5">
        <h2 className="mb-4 text-sm font-bold text-ink">Informasi PPDB / SPMB</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><Field label="Judul penerimaan siswa baru" value={content.ppdb.title} onChange={(value) => setGroup('ppdb', 'title', value)} /></div>
          <div className="sm:col-span-2"><Field label="Deskripsi PPDB" value={content.ppdb.description} onChange={(value) => setGroup('ppdb', 'description', value)} multiline rows={2} /></div>
          <Field label="Gelombang 1" value={content.ppdb.wave1} onChange={(value) => setGroup('ppdb', 'wave1', value)} />
          <Field label="Gelombang 2" value={content.ppdb.wave2} onChange={(value) => setGroup('ppdb', 'wave2', value)} />
          <div className="sm:col-span-2"><Field label="Persyaratan awal" value={content.ppdb.requirements} onChange={(value) => setGroup('ppdb', 'requirements', value)} multiline rows={2} /></div>
          <div className="sm:col-span-2"><Field label="Catatan / keterangan panitia" value={content.ppdb.note} onChange={(value) => setGroup('ppdb', 'note', value)} multiline rows={2} /></div>
        </div>
      </section>

      <ItemEditor
        title="Papan Pengumuman"
        description="Pengumuman yang ditampilkan pada halaman publik. Untuk menyembunyikan pengumuman, hapus itemnya."
        items={content.announcements}
        fields={[
          { name: 'badge', label: 'Kategori / label' },
          { name: 'title', label: 'Judul pengumuman', full: true },
          { name: 'date', label: 'Tanggal / waktu' },
          { name: 'shortDate', label: 'Tanggal singkat' },
          { name: 'body', label: 'Isi pengumuman', multiline: true, rows: 3, full: true }
        ]}
        onChange={(...args) => updateArrayItem('announcements', ...args)}
        onAdd={() => addArrayItem('announcements', { badge: 'INFO', title: '', date: '', shortDate: '', body: '' })}
        onRemove={(index) => removeArrayItem('announcements', index)}
      />

      <ItemEditor
        title="Agenda Sekolah"
        description="Daftar tanggal kegiatan yang tampil di samping hitung mundur."
        items={content.agenda}
        fields={[
          { name: 'date', label: 'Tanggal' },
          { name: 'tag', label: 'Kategori' },
          { name: 'title', label: 'Nama kegiatan', full: true }
        ]}
        onChange={(...args) => updateArrayItem('agenda', ...args)}
        onAdd={() => addArrayItem('agenda', { date: '', tag: 'Akademik', title: '' })}
        onRemove={(index) => removeArrayItem('agenda', index)}
      />

      <ItemEditor
        title="Konsentrasi Keahlian"
        description="Nama dan ringkasan jurusan mengikuti Data Master Jurusan. Bagian ini mengatur deskripsi, kompetensi, dan prospek kerja."
        items={content.programs}
        fields={[
          { name: 'code', label: 'Kode jurusan' },
          { name: 'years', label: 'Durasi pendidikan' },
          { name: 'name', label: 'Nama tampilan (digunakan jika belum ada di Data Master)', full: true },
          { name: 'summary', label: 'Ringkasan jurusan', multiline: true, rows: 2, full: true },
          { name: 'detail', label: 'Detail kurikulum', multiline: true, rows: 3, full: true },
          { name: 'skillsText', label: 'Kompetensi inti (satu baris per kompetensi)', multiline: true, rows: 4, full: true },
          { name: 'careers', label: 'Prospek kerja', multiline: true, rows: 2, full: true }
        ]}
        onChange={(...args) => updateArrayItem('programs', ...args)}
        onAdd={() => addArrayItem('programs', { code: '', name: '', years: '3 Tahun', summary: '', detail: '', skillsText: '', careers: '' })}
        onRemove={(index) => removeArrayItem('programs', index)}
      />

      <ItemEditor
        title="Layanan Terintegrasi"
        items={content.services}
        fields={[
          { name: 'title', label: 'Nama layanan', full: true },
          { name: 'description', label: 'Deskripsi layanan', multiline: true, rows: 2, full: true }
        ]}
        onChange={(...args) => updateArrayItem('services', ...args)}
        onAdd={() => addArrayItem('services', { title: '', description: '' })}
        onRemove={(index) => removeArrayItem('services', index)}
      />

      <ItemEditor
        title="Pusat Bantuan & Unduhan"
        description="Masukkan alamat PDF publik pada kolom URL agar tautan unduhan aktif. Biarkan kosong untuk menyembunyikan tombol unduhan."
        items={content.downloads}
        fields={[
          { name: 'title', label: 'Nama dokumen', full: true },
          { name: 'description', label: 'Keterangan dokumen' },
          { name: 'url', label: 'URL PDF (https://)' }
        ]}
        onChange={(...args) => updateArrayItem('downloads', ...args)}
        onAdd={() => addArrayItem('downloads', { title: '', description: '', url: '' })}
        onRemove={(index) => removeArrayItem('downloads', index)}
      />

      <ItemEditor
        title="Pertanyaan Umum (FAQ)"
        items={content.faqs}
        fields={[
          { name: 'question', label: 'Pertanyaan', full: true },
          { name: 'answer', label: 'Jawaban', multiline: true, rows: 3, full: true }
        ]}
        onChange={(...args) => updateArrayItem('faqs', ...args)}
        onAdd={() => addArrayItem('faqs', { question: '', answer: '' })}
        onRemove={(index) => removeArrayItem('faqs', index)}
      />

      <div className="sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white/95 p-3 shadow-lg backdrop-blur">
        <div className="min-w-0 text-xs text-muted">Perubahan belum tampil di publik sebelum disimpan.</div>
        <button type="submit" disabled={saving} className="button-primary inline-flex min-h-10 items-center gap-2 px-4 text-xs">
          {saving ? <LoaderCircle size={15} className="animate-spin" /> : <Save size={15} />}
          {saving ? 'Menyimpan…' : 'Simpan Konten Portal'}
        </button>
      </div>
    </form>
  );
}
