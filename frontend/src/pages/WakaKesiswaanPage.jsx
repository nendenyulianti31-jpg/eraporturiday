import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Modal from '../components/Modal.jsx';
import {
  AlertCircle, Award, BadgeCheck, CalendarDays, CheckCircle2, ChevronRight,
  ClipboardCheck, ClipboardList, Clock3, Download, Filter, GraduationCap,
  LayoutDashboard, Plus, Search, ShieldAlert, Users, UserRoundCheck
} from 'lucide-react';

const MODULES = [
  { id: 'kedisiplinan', title: 'Kedisiplinan & Poin', subtitle: 'Catatan pelanggaran dan tindak lanjut pembinaan', icon: ShieldAlert },
  { id: 'ekstrakurikuler', title: 'Ekstrakurikuler', subtitle: 'Kegiatan, pembina, jadwal, dan peserta', icon: Award },
  { id: 'ppdb', title: 'PPDB / SPMB', subtitle: 'Pemantauan tahapan seleksi calon peserta didik', icon: ClipboardCheck }
];

const INITIAL_DISCIPLINE = [
  { id: 'KS-001', student: 'Rafi Maulana', nis: '26018', className: 'X-RPL.1', date: '2026-12-18', category: 'Terlambat', points: 5, followUp: 'Pembinaan awal', status: 'Perlu Tindak Lanjut', note: 'Siswa sudah diarahkan untuk hadir sebelum bel masuk.' },
  { id: 'KS-002', student: 'Dinda Lestari', nis: '26024', className: 'X-TKR.1', date: '2026-12-17', category: 'Tidak memakai atribut lengkap', points: 3, followUp: 'Teguran', status: 'Selesai', note: 'Siswa sudah melengkapi atribut sekolah.' },
  { id: 'KS-003', student: 'Fajar Ramadhan', nis: '25011', className: 'XI-TPM.1', date: '2026-12-16', category: 'Tidak mengikuti kegiatan tanpa keterangan', points: 8, followUp: 'Koordinasi wali kelas', status: 'Dalam Pembinaan', note: 'Perlu koordinasi lanjutan dengan wali kelas.' },
  { id: 'KS-004', student: 'Nadia Putri', nis: '25027', className: 'XI-RPL.1', date: '2026-12-15', category: 'Terlambat', points: 5, followUp: 'Pembinaan awal', status: 'Selesai', note: 'Sudah dilakukan pengingat kedisiplinan.' }
];

const INITIAL_EXTRACURRICULAR = [
  { id: 'EK-001', name: 'Pramuka', coach: 'Dedi Kurniawan', schedule: 'Jumat · 14.00–16.00', location: 'Lapangan sekolah', members: 48, status: 'Aktif', category: 'Wajib' },
  { id: 'EK-002', name: 'Futsal', coach: 'Asep Hidayat', schedule: 'Rabu · 15.30–17.00', location: 'Lapangan futsal', members: 26, status: 'Aktif', category: 'Pilihan' },
  { id: 'EK-003', name: 'Paskibra', coach: 'Siti Nurhaliza', schedule: 'Selasa · 15.30–17.00', location: 'Lapangan upacara', members: 22, status: 'Aktif', category: 'Pilihan' },
  { id: 'EK-004', name: 'Robotika', coach: 'Budi Santoso', schedule: 'Kamis · 15.30–17.00', location: 'Lab RPL', members: 18, status: 'Persiapan', category: 'Pilihan' }
];

const INITIAL_APPLICANTS = [
  { id: 'SPMB-0261', name: 'Aulia Rahma', origin: 'SMP Negeri 1 Cimahi', major: 'RPL', stage: 'Seleksi', status: 'Menunggu Keputusan', note: 'Berkas telah diperiksa oleh TU.' },
  { id: 'SPMB-0262', name: 'Bagas Pratama', origin: 'SMP Negeri 3 Cimahi', major: 'TKR', stage: 'Hasil Seleksi', status: 'Diterima', note: 'Menunggu proses daftar ulang.' },
  { id: 'SPMB-0263', name: 'Citra Maharani', origin: 'MTs Al-Hikmah', major: 'TPM', stage: 'Seleksi', status: 'Cadangan', note: 'Masuk daftar cadangan.' },
  { id: 'SPMB-0264', name: 'Dimas Saputra', origin: 'SMP PGRI Cimahi', major: 'RPL', stage: 'Verifikasi', status: 'Menunggu Dokumen TU', note: 'Menunggu verifikasi kelengkapan dari TU.' }
];

const DISCIPLINE_FIELDS = [
  { name: 'student', label: 'Nama siswa', required: true },
  { name: 'nis', label: 'NIS', required: true },
  { name: 'className', label: 'Kelas', required: true },
  { name: 'date', label: 'Tanggal kejadian', type: 'date', required: true },
  { name: 'category', label: 'Jenis pelanggaran', type: 'select', required: true, options: ['Terlambat', 'Tidak memakai atribut lengkap', 'Tidak mengikuti kegiatan tanpa keterangan', 'Pelanggaran tata tertib', 'Lainnya'].map((value) => ({ value, label: value })) },
  { name: 'points', label: 'Poin pelanggaran', type: 'number', min: 0, max: 100, required: true },
  { name: 'followUp', label: 'Tindak lanjut', type: 'select', required: true, options: ['Teguran', 'Pembinaan awal', 'Koordinasi wali kelas', 'Pemanggilan orang tua', 'Rujukan ke BK'].map((value) => ({ value, label: value })) },
  { name: 'status', label: 'Status', type: 'select', required: true, options: ['Perlu Tindak Lanjut', 'Dalam Pembinaan', 'Selesai'].map((value) => ({ value, label: value })) },
  { name: 'note', label: 'Catatan tindak lanjut', type: 'textarea' }
];

const EXTRACURRICULAR_FIELDS = [
  { name: 'name', label: 'Nama ekstrakurikuler', required: true },
  { name: 'category', label: 'Kategori', type: 'select', required: true, options: ['Wajib', 'Pilihan'].map((value) => ({ value, label: value })) },
  { name: 'coach', label: 'Pembina', required: true },
  { name: 'schedule', label: 'Jadwal kegiatan', required: true },
  { name: 'location', label: 'Lokasi', required: true },
  { name: 'members', label: 'Jumlah anggota', type: 'number', min: 0, max: 500, required: true },
  { name: 'status', label: 'Status kegiatan', type: 'select', required: true, options: ['Aktif', 'Persiapan', 'Tidak Aktif'].map((value) => ({ value, label: value })) }
];

const APPLICANT_FIELDS = [
  { name: 'stage', label: 'Tahapan', type: 'select', required: true, options: ['Verifikasi', 'Seleksi', 'Hasil Seleksi', 'Daftar Ulang'].map((value) => ({ value, label: value })) },
  { name: 'status', label: 'Status hasil', type: 'select', required: true, options: ['Menunggu Dokumen TU', 'Menunggu Keputusan', 'Diterima', 'Cadangan', 'Tidak Diterima', 'Daftar Ulang'].map((value) => ({ value, label: value })) },
  { name: 'note', label: 'Catatan', type: 'textarea' }
];

function dateLabel(value) {
  if (!value) return '—';
  const date = new Date(value + 'T00:00:00');
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}

function Status({ value }) {
  const tone = ['Selesai', 'Aktif', 'Diterima', 'Daftar Ulang'].includes(value)
    ? 'bg-emerald-50 text-emerald-700'
    : ['Perlu Tindak Lanjut', 'Menunggu Keputusan', 'Menunggu Dokumen TU', 'Persiapan'].includes(value)
      ? 'bg-amber-50 text-amber-800'
      : ['Tidak Diterima'].includes(value)
        ? 'bg-rose-50 text-rose-700'
        : 'bg-blue-50 text-blue-700';
  return <span className={'inline-flex max-w-full rounded-full px-2.5 py-1 text-[10px] font-semibold ' + tone}>{value}</span>;
}

function StatCard({ label, value, helper, icon: Icon, tone = 'blue' }) {
  const tones = {
    blue: 'bg-blue-50 text-blue-700',
    amber: 'bg-amber-50 text-amber-800',
    violet: 'bg-violet-50 text-violet-700',
    emerald: 'bg-emerald-50 text-emerald-700'
  };
  return (
    <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-muted">{label}</p>
        <span className={'rounded-xl p-2 ' + tones[tone]}><Icon size={17}/></span>
      </div>
      <p className="mt-3 text-2xl font-bold tracking-tight text-ink tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-muted">{helper}</p>
    </div>
  );
}

function Empty({ children = 'Belum ada data.' }) {
  return <div className="rounded-xl border border-dashed border-slate-200 px-4 py-10 text-center text-xs text-muted">{children}</div>;
}

export default function WakaKesiswaanPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeModule = searchParams.get('module') || '';
  const selected = useMemo(() => MODULES.find((item) => item.id === activeModule), [activeModule]);
  const [discipline, setDiscipline] = useState(INITIAL_DISCIPLINE);
  const [activities, setActivities] = useState(INITIAL_EXTRACURRICULAR);
  const [applicants, setApplicants] = useState(INITIAL_APPLICANTS);
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState('');
  const [modal, setModal] = useState(null);
  const [editingId, setEditingId] = useState(null);

  const openCases = discipline.filter((item) => item.status !== 'Selesai').length;
  const totalPoints = discipline.reduce((sum, item) => sum + Number(item.points || 0), 0);
  const activeActivities = activities.filter((item) => item.status === 'Aktif').length;
  const awaitingDecision = applicants.filter((item) => ['Menunggu Keputusan', 'Menunggu Dokumen TU'].includes(item.status)).length;
  const accepted = applicants.filter((item) => ['Diterima', 'Daftar Ulang'].includes(item.status)).length;

  const filteredDiscipline = useMemo(() => discipline.filter((item) =>
    [item.student, item.nis, item.className, item.category, item.followUp, item.status].join(' ').toLowerCase().includes(query.toLowerCase())
  ), [discipline, query]);

  const filteredActivities = useMemo(() => activities.filter((item) =>
    [item.name, item.coach, item.category, item.location, item.schedule].join(' ').toLowerCase().includes(query.toLowerCase())
  ), [activities, query]);

  const filteredApplicants = useMemo(() => applicants.filter((item) =>
    [item.id, item.name, item.origin, item.major, item.stage, item.status].join(' ').toLowerCase().includes(query.toLowerCase())
  ), [applicants, query]);

  function notify(message) {
    setNotice(message);
    window.setTimeout(() => setNotice(''), 2800);
  }

  function openModule(id) {
    const next = new URLSearchParams(searchParams);
    if (id) next.set('module', id);
    else next.delete('module');
    setSearchParams(next);
    setQuery('');
    setNotice('');
  }

  function openCreate(kind) {
    setEditingId(null);
    const today = new Date().toISOString().slice(0, 10);
    if (kind === 'discipline') {
      setModal({
        kind,
        title: 'Catat pelanggaran siswa',
        fields: DISCIPLINE_FIELDS,
        record: { student: '', nis: '', className: '', date: today, category: 'Terlambat', points: 5, followUp: 'Pembinaan awal', status: 'Perlu Tindak Lanjut', note: '' }
      });
    } else if (kind === 'activity') {
      setModal({
        kind,
        title: 'Tambah ekstrakurikuler',
        fields: EXTRACURRICULAR_FIELDS,
        record: { name: '', category: 'Pilihan', coach: '', schedule: '', location: '', members: 0, status: 'Persiapan' }
      });
    }
  }

  function openEdit(kind, record) {
    setEditingId(record.id);
    const fields = kind === 'discipline' ? DISCIPLINE_FIELDS : kind === 'activity' ? EXTRACURRICULAR_FIELDS : APPLICANT_FIELDS;
    const title = kind === 'discipline' ? 'Edit catatan kedisiplinan' : kind === 'activity' ? 'Edit ekstrakurikuler' : 'Perbarui tahapan PPDB / SPMB';
    setModal({ kind, title, fields, record: { ...record } });
  }

  async function saveModal(values) {
    if (modal?.kind === 'discipline') {
      const clean = {
        ...values,
        student: String(values.student || '').trim(),
        nis: String(values.nis || '').trim(),
        className: String(values.className || '').trim(),
        category: String(values.category || '').trim(),
        points: Number(values.points),
        note: String(values.note || '').trim()
      };
      if (!clean.student || !clean.nis || !clean.className || !clean.category || !Number.isFinite(clean.points) || clean.points < 0) {
        throw new Error('Lengkapi identitas siswa, jenis pelanggaran, dan poin yang valid.');
      }
      if (editingId) {
        setDiscipline((current) => current.map((item) => item.id === editingId ? { ...item, ...clean } : item));
        notify('Catatan kedisiplinan diperbarui pada simulasi preview.');
      } else {
        setDiscipline((current) => [{ ...clean, id: 'KS-' + String(Date.now()).slice(-5) }, ...current]);
        notify('Catatan pelanggaran ditambahkan pada simulasi preview.');
      }
    } else if (modal?.kind === 'activity') {
      const clean = {
        ...values,
        name: String(values.name || '').trim(),
        coach: String(values.coach || '').trim(),
        schedule: String(values.schedule || '').trim(),
        location: String(values.location || '').trim(),
        members: Number(values.members || 0)
      };
      if (!clean.name || !clean.coach || !clean.schedule || !clean.location || !Number.isFinite(clean.members) || clean.members < 0) {
        throw new Error('Lengkapi nama kegiatan, pembina, jadwal, lokasi, dan jumlah anggota.');
      }
      if (editingId) {
        setActivities((current) => current.map((item) => item.id === editingId ? { ...item, ...clean } : item));
        notify('Data ekstrakurikuler diperbarui pada simulasi preview.');
      } else {
        setActivities((current) => [{ ...clean, id: 'EK-' + String(Date.now()).slice(-5) }, ...current]);
        notify('Ekstrakurikuler ditambahkan pada simulasi preview.');
      }
    } else if (modal?.kind === 'applicant') {
      setApplicants((current) => current.map((item) => item.id === editingId ? {
        ...item,
        stage: values.stage,
        status: values.status,
        note: String(values.note || '').trim()
      } : item));
      notify('Tahapan PPDB / SPMB diperbarui pada simulasi preview.');
    }
    setModal(null);
    setEditingId(null);
  }

  function exportCsv(filename, rows) {
    if (!rows.length) {
      notify('Tidak ada data untuk diekspor.');
      return;
    }
    const columns = Object.keys(rows[0]);
    const quote = (value) => '"' + String(value ?? '').replace(/"/g, '""') + '"';
    const csv = [columns.join(','), ...rows.map((row) => columns.map((key) => quote(row[key])).join(','))].join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
    notify('File CSV dibuat dari data simulasi.');
  }

  function renderDashboard() {
    const recentCases = discipline.slice(0, 3);
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <StatCard label="Kasus belum selesai" value={openCases} helper="Perlu tindak lanjut" icon={ShieldAlert} tone="amber"/>
          <StatCard label="Total poin tercatat" value={totalPoints} helper="Catatan contoh" icon={ClipboardList} tone="violet"/>
          <StatCard label="Ekstrakurikuler aktif" value={activeActivities} helper={activities.length + ' kegiatan terdata'} icon={Award} tone="emerald"/>
          <StatCard label="PPDB menunggu keputusan" value={awaitingDecision} helper={accepted + ' pendaftar diterima/daftar ulang'} icon={GraduationCap} tone="blue"/>
        </div>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(280px,.85fr)]">
          <section className="rounded-2xl border border-line bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div><h2 className="text-sm font-bold text-ink">Tindak lanjut kedisiplinan</h2><p className="mt-1 text-[11px] text-muted">Catatan terbaru yang perlu dipantau.</p></div>
              <button type="button" onClick={() => openModule('kedisiplinan')} className="inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-brand-700 hover:underline">Lihat semua<ChevronRight size={14}/></button>
            </div>
            <div className="space-y-2">
              {recentCases.map((item) => (
                <div key={item.id} className="flex min-w-0 items-start gap-3 rounded-xl border border-line p-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700"><AlertCircle size={16}/></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-ink">{item.student} · {item.className}</p>
                    <p className="mt-0.5 text-[11px] text-muted">{item.category} · {item.points} poin · {dateLabel(item.date)}</p>
                  </div>
                  <Status value={item.status}/>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between gap-2"><h2 className="text-sm font-bold text-ink">Ekstrakurikuler</h2><Award size={17} className="text-brand-700"/></div>
            <div className="space-y-3">
              {activities.slice(0, 4).map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3">
                  <div className="min-w-0"><p className="truncate text-xs font-semibold text-ink">{item.name}</p><p className="mt-0.5 text-[10px] text-muted">{item.members} anggota · {item.coach}</p></div>
                  <Status value={item.status}/>
                </div>
              ))}
            </div>
            <button type="button" onClick={() => openModule('ekstrakurikuler')} className="mt-4 flex min-h-9 w-full items-center justify-center gap-1 rounded-lg border border-line text-xs font-semibold text-slate-600 hover:bg-slate-50">Kelola ekstrakurikuler<ChevronRight size={14}/></button>
          </section>
        </div>

        <section className="rounded-2xl border border-line bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between gap-2"><h2 className="text-sm font-bold text-ink">Ringkasan PPDB / SPMB</h2><button type="button" onClick={() => openModule('ppdb')} className="text-xs font-semibold text-brand-700 hover:underline">Buka pemantauan</button></div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: 'Menunggu dokumen TU', value: applicants.filter((item) => item.status === 'Menunggu Dokumen TU').length },
              { label: 'Menunggu keputusan', value: applicants.filter((item) => item.status === 'Menunggu Keputusan').length },
              { label: 'Diterima', value: applicants.filter((item) => item.status === 'Diterima').length },
              { label: 'Cadangan', value: applicants.filter((item) => item.status === 'Cadangan').length }
            ].map((item) => <div key={item.label} className="rounded-xl bg-slate-50 p-3"><p className="text-[10px] text-muted">{item.label}</p><p className="mt-1 text-xl font-bold tabular-nums text-ink">{item.value}</p></div>)}
          </div>
          <p className="mt-3 text-[10px] leading-4 text-muted">Pemeriksaan kelengkapan berkas tetap dilakukan oleh TU. Waka Kesiswaan memantau tahapan dan hasil seleksi.</p>
        </section>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] leading-5 text-amber-900"><strong>Mode preview.</strong> Angka, nama, dan catatan pada halaman ini adalah data contoh. Semua perubahan hanya tersimpan sementara di browser.</div>
      </div>
    );
  }

  function renderDiscipline() {
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="text-base font-bold text-ink">Kedisiplinan & Poin Pelanggaran</h2><p className="mt-1 text-xs text-muted">Catat kejadian, poin, dan tindak lanjut pembinaan siswa.</p></div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => exportCsv('kedisiplinan-preview.csv', filteredDiscipline)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button>
            <button type="button" onClick={() => openCreate('discipline')} className="button-primary min-h-10 gap-2"><Plus size={15}/>Catat Pelanggaran</button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <StatCard label="Catatan kejadian" value={discipline.length} helper="Data contoh" icon={ClipboardList}/>
          <StatCard label="Perlu tindak lanjut" value={openCases} helper="Status belum selesai" icon={Clock3} tone="amber"/>
          <StatCard label="Poin tercatat" value={totalPoints} helper="Akumulasi dari catatan" icon={ShieldAlert} tone="violet"/>
        </div>
        <label className="relative block max-w-md"><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari nama, NIS, kelas, atau jenis pelanggaran..." className="field-control min-h-10 w-full pl-9 text-xs"/></label>
        <div className="space-y-2">
          {filteredDiscipline.map((item) => (
            <article key={item.id} className="rounded-xl border border-line bg-white p-3 shadow-sm">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><ShieldAlert size={17}/></span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-ink">{item.student} <span className="font-normal text-muted">· {item.className}</span></p>
                    <p className="mt-1 text-[11px] text-muted">NIS {item.nis} · {dateLabel(item.date)}</p>
                    <p className="mt-2 text-xs font-semibold text-slate-700">{item.category}</p>
                    <p className="mt-1 text-[11px] leading-5 text-muted">{item.followUp}{item.note ? ' · ' + item.note : ''}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  <span className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-[10px] font-bold text-slate-700">{item.points} poin</span>
                  <Status value={item.status}/>
                  <button type="button" onClick={() => openEdit('discipline', item)} className="button-secondary min-h-9 px-3 text-[11px]">Edit tindak lanjut</button>
                </div>
              </div>
            </article>
          ))}
          {!filteredDiscipline.length && <Empty>Catatan kedisiplinan tidak ditemukan.</Empty>}
        </div>
        <p className="text-[10px] leading-4 text-muted">Data ini berisi catatan kedisiplinan umum. Riwayat konseling rahasia dan intervensi BK tidak ditampilkan pada role Waka Kesiswaan.</p>
      </div>
    );
  }

  function renderExtracurricular() {
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="text-base font-bold text-ink">Pengelolaan Ekstrakurikuler</h2><p className="mt-1 text-xs text-muted">Atur pembina, jadwal, lokasi, dan status kegiatan.</p></div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => exportCsv('ekstrakurikuler-preview.csv', filteredActivities)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button>
            <button type="button" onClick={() => openCreate('activity')} className="button-primary min-h-10 gap-2"><Plus size={15}/>Tambah Kegiatan</button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <StatCard label="Kegiatan terdata" value={activities.length} helper="Semua program" icon={Award}/>
          <StatCard label="Kegiatan aktif" value={activeActivities} helper="Sedang berjalan" icon={CheckCircle2} tone="emerald"/>
          <StatCard label="Jumlah peserta" value={activities.reduce((sum, item) => sum + Number(item.members || 0), 0)} helper="Akumulasi anggota" icon={Users} tone="violet"/>
        </div>
        <label className="relative block max-w-md"><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari kegiatan, pembina, atau lokasi..." className="field-control min-h-10 w-full pl-9 text-xs"/></label>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filteredActivities.map((item) => (
            <article key={item.id} className="rounded-2xl border border-line bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-2"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><Award size={19}/></span><Status value={item.status}/></div>
              <div className="mt-3"><h3 className="text-sm font-bold text-ink">{item.name}</h3><p className="mt-0.5 text-[10px] text-muted">{item.category} · {item.members} anggota</p></div>
              <div className="mt-3 space-y-2 text-[11px] text-slate-600">
                <p className="flex items-start gap-2"><UserRoundCheck size={14} className="mt-0.5 shrink-0 text-muted"/>{item.coach}</p>
                <p className="flex items-start gap-2"><CalendarDays size={14} className="mt-0.5 shrink-0 text-muted"/>{item.schedule}</p>
                <p className="flex items-start gap-2"><GraduationCap size={14} className="mt-0.5 shrink-0 text-muted"/>{item.location}</p>
              </div>
              <button type="button" onClick={() => openEdit('activity', item)} className="button-secondary mt-4 min-h-9 w-full text-[11px]">Edit kegiatan</button>
            </article>
          ))}
        </div>
        {!filteredActivities.length && <Empty>Kegiatan ekstrakurikuler tidak ditemukan.</Empty>}
      </div>
    );
  }

  function renderPpdb() {
    const statuses = [
      { label: 'Menunggu dokumen TU', value: applicants.filter((item) => item.status === 'Menunggu Dokumen TU').length, tone: 'amber' },
      { label: 'Menunggu keputusan', value: applicants.filter((item) => item.status === 'Menunggu Keputusan').length, tone: 'blue' },
      { label: 'Diterima', value: applicants.filter((item) => item.status === 'Diterima').length, tone: 'emerald' },
      { label: 'Cadangan', value: applicants.filter((item) => item.status === 'Cadangan').length, tone: 'violet' }
    ];
    return (
      <div className="space-y-4">
        <div><h2 className="text-base font-bold text-ink">Pemantauan PPDB / SPMB</h2><p className="mt-1 text-xs text-muted">Pantau tahapan seleksi dan hasil penerimaan calon peserta didik.</p></div>
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {statuses.map((item) => <StatCard key={item.label} label={item.label} value={item.value} helper="Data contoh" icon={ClipboardCheck} tone={item.tone}/>)}
        </div>
        <label className="relative block max-w-md"><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari nomor pendaftaran atau nama calon siswa..." className="field-control min-h-10 w-full pl-9 text-xs"/></label>
        <div className="space-y-2">
          {filteredApplicants.map((item) => (
            <article key={item.id} className="rounded-xl border border-line bg-white p-3 shadow-sm">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2"><h3 className="text-xs font-bold text-ink">{item.name}</h3><Status value={item.status}/></div>
                  <p className="mt-1 text-[10px] text-muted">{item.id} · {item.origin}</p>
                  <p className="mt-1 text-[11px] text-slate-600">Pilihan jurusan: <strong>{item.major}</strong> · Tahap: {item.stage}</p>
                  <p className="mt-1 text-[10px] text-muted">{item.note}</p>
                </div>
                <button type="button" onClick={() => openEdit('applicant', item)} className="button-secondary min-h-9 shrink-0 px-3 text-[11px]">Perbarui tahapan</button>
              </div>
            </article>
          ))}
          {!filteredApplicants.length && <Empty>Pendaftar tidak ditemukan.</Empty>}
        </div>
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-[11px] leading-5 text-blue-900"><strong>Pembagian tugas:</strong> verifikasi dokumen dan administrasi pendaftaran dilakukan oleh TU. Waka Kesiswaan memantau proses seleksi, status hasil, dan tindak lanjut penerimaan. Perubahan status di halaman ini masih berupa simulasi.</div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold tracking-tight text-ink">{selected?.title || 'Ringkasan Kesiswaan'}</h1>
        {selected && <button type="button" onClick={() => openModule('')} className="button-secondary min-h-10 self-start">Kembali ke ringkasan</button>}
      </header>
      {notice && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 size={16}/>{notice}</div>}
      {!selected ? renderDashboard() : <section>{activeModule === 'kedisiplinan' && renderDiscipline()}{activeModule === 'ekstrakurikuler' && renderExtracurricular()}{activeModule === 'ppdb' && renderPpdb()}</section>}
      {modal && <Modal key={modal.kind + ':' + (editingId || 'new')} title={modal.title} description="Data contoh untuk simulasi preview." fields={modal.fields} record={modal.record} onClose={() => { setModal(null); setEditingId(null); }} onSubmit={saveModal} submitLabel="Simpan perubahan"/>}
    </div>
  );
}
