import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Activity, AlertCircle, ArrowDownRight, ArrowUpRight, BarChart3, BookOpen,
  CalendarDays, Check, CheckCircle2, ChevronRight, Clock3, FileCheck2,
  FileText, GraduationCap, ShieldCheck, Users, X, XCircle
} from 'lucide-react';

const MODULES = [
  { id: 'persetujuan', title: 'Persetujuan Dokumen', subtitle: 'Tinjau dokumen yang memerlukan keputusan Kepala Sekolah', icon: FileCheck2 },
  { id: 'monitoring', title: 'Monitoring Sekolah', subtitle: 'Pantau indikator akademik dan operasional sekolah', icon: Activity }
];

const INITIAL_DOCUMENTS = [
  { id: 'DOC-026-018', number: '421.5/018/SMK-TH/XII/2026', title: 'Surat Tugas Kegiatan Guru', category: 'Surat Tugas', submittedBy: 'Waka Kurikulum', date: '2026-12-20', priority: 'Normal', summary: 'Permohonan pengesahan surat tugas untuk kegiatan pengembangan kompetensi guru.', status: 'Menunggu Persetujuan' },
  { id: 'DOC-026-017', number: '421.5/017/SMK-TH/XII/2026', title: 'Permohonan Penggunaan Ruang dan Peralatan', category: 'Permohonan', submittedBy: 'Waka Humastri / Kaprog', date: '2026-12-19', priority: 'Normal', summary: 'Permohonan penggunaan fasilitas sekolah untuk kegiatan kemitraan industri.', status: 'Menunggu Persetujuan' },
  { id: 'DOC-026-016', number: '421.5/016/SMK-TH/XII/2026', title: 'Surat Keterangan Aktif Sekolah', category: 'Surat Keterangan', submittedBy: 'Staf TU', date: '2026-12-18', priority: 'Tinggi', summary: 'Dokumen administrasi siswa yang memerlukan pengesahan Kepala Sekolah.', status: 'Menunggu Persetujuan' },
  { id: 'DOC-026-015', number: '421.5/015/SMK-TH/XII/2026', title: 'Berita Acara Rapat Koordinasi', category: 'Berita Acara', submittedBy: 'Staf TU', date: '2026-12-17', priority: 'Normal', summary: 'Berita acara rapat koordinasi internal sekolah.', status: 'Disetujui' },
  { id: 'DOC-026-014', number: '421.5/014/SMK-TH/XII/2026', title: 'Rencana Kegiatan Sekolah', category: 'Rencana Kegiatan', submittedBy: 'Waka Kesiswaan', date: '2026-12-16', priority: 'Normal', summary: 'Rencana kegiatan pembinaan peserta didik.', status: 'Perlu Revisi' }
];

const ATTENDANCE = [
  { month: 'Jul', attendance: 94, learning: 74 },
  { month: 'Agu', attendance: 95, learning: 78 },
  { month: 'Sep', attendance: 93, learning: 80 },
  { month: 'Okt', attendance: 96, learning: 83 },
  { month: 'Nov', attendance: 95, learning: 86 },
  { month: 'Des', attendance: 97, learning: 89 }
];

const UNITS = [
  { name: 'Kurikulum', indicator: 'Kelengkapan administrasi pembelajaran', progress: 88, status: 'Baik', note: 'Sebagian jurnal dan perangkat ajar perlu dilengkapi.' },
  { name: 'Kesiswaan', indicator: 'Kehadiran dan pembinaan peserta didik', progress: 94, status: 'Baik', note: 'Pemantauan tindak lanjut kasus berjalan.' },
  { name: 'Tata Usaha', indicator: 'Arsip dan layanan administrasi', progress: 91, status: 'Baik', note: 'Beberapa surat masih menunggu pengesahan.' },
  { name: 'Sarana & Prasarana', indicator: 'Kondisi fasilitas dan inventaris', progress: 76, status: 'Perlu Perhatian', note: 'Ada inventaris bengkel yang perlu tindak lanjut.' }
];

function dateLabel(value) {
  if (!value) return '—';
  const date = new Date(value + 'T00:00:00');
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}

function Status({ value }) {
  const tone = value === 'Disetujui' ? 'bg-emerald-50 text-emerald-700' :
    value === 'Menunggu Persetujuan' ? 'bg-amber-50 text-amber-700' :
    value === 'Ditolak' ? 'bg-rose-50 text-rose-700' :
    value === 'Perlu Revisi' ? 'bg-violet-50 text-violet-700' :
    'bg-slate-100 text-slate-600';
  return <span className={'inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ' + tone}>{value}</span>;
}

function StatCard({ label, value, helper, icon: Icon, tone = 'blue', trend }) {
  const tones = { blue: 'bg-blue-50 text-blue-700', violet: 'bg-violet-50 text-violet-700', emerald: 'bg-emerald-50 text-emerald-700', amber: 'bg-amber-50 text-amber-700' };
  return (
    <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3"><p className="text-xs font-medium text-muted">{label}</p><span className={'rounded-xl p-2 ' + tones[tone]}><Icon size={17}/></span></div>
      <p className="mt-3 text-2xl font-bold tracking-tight text-ink tabular-nums">{value}</p>
      <div className="mt-1 flex items-center gap-1 text-xs text-muted">{trend && <span className="inline-flex items-center gap-0.5 font-semibold text-emerald-700"><ArrowUpRight size={13}/>{trend}</span>}{helper}</div>
    </div>
  );
}

export default function KepalaSekolahPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeModule = searchParams.get('module') || '';
  const selected = useMemo(() => MODULES.find((item) => item.id === activeModule), [activeModule]);
  const [documents, setDocuments] = useState(INITIAL_DOCUMENTS);
  const [filter, setFilter] = useState('Semua');
  const [query, setQuery] = useState('');
  const [detail, setDetail] = useState(null);
  const [notice, setNotice] = useState('');
  const [decisionNote, setDecisionNote] = useState('');

  const pending = documents.filter((item) => item.status === 'Menunggu Persetujuan');
  const approved = documents.filter((item) => item.status === 'Disetujui').length;
  const reviewed = documents.filter((item) => ['Disetujui', 'Ditolak', 'Perlu Revisi'].includes(item.status)).length;

  function openModule(id) {
    const next = new URLSearchParams(searchParams);
    if (id) next.set('module', id);
    else next.delete('module');
    setSearchParams(next);
    setQuery('');
    setFilter('Semua');
    setDetail(null);
    setDecisionNote('');
  }

  function notify(message) {
    setNotice(message);
    window.setTimeout(() => setNotice(''), 3000);
  }

  function decideDocument(id, status) {
    setDocuments((current) => current.map((item) => item.id === id ? { ...item, status, decisionNote: decisionNote.trim(), decidedAt: '2026-12-21' } : item));
    setDetail(null);
    setDecisionNote('');
    notify(status === 'Disetujui' ? 'Dokumen disetujui pada simulasi preview.' : status === 'Ditolak' ? 'Dokumen ditolak pada simulasi preview.' : 'Dokumen dikembalikan untuk revisi pada simulasi preview.');
  }

  const filteredDocuments = useMemo(() => documents.filter((item) =>
    [item.id, item.number, item.title, item.category, item.submittedBy].join(' ').toLowerCase().includes(query.toLowerCase()) &&
    (filter === 'Semua' || item.status === filter)
  ), [documents, query, filter]);

  function renderDashboard() {
    return (
      <div className="space-y-5">
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Siswa aktif" value="432" helper="Data contoh sekolah" icon={GraduationCap}/>
          <StatCard label="Tenaga pendidik & kependidikan" value="48" helper="Data contoh sekolah" icon={Users} tone="violet"/>
          <StatCard label="Kehadiran siswa" value="97%" helper="Rekap simulasi bulan ini" icon={CalendarDays} tone="emerald" trend="+2%"/>
          <StatCard label="Perlu persetujuan" value={pending.length} helper="Dokumen menunggu keputusan" icon={FileCheck2} tone="amber"/>
        </section>
        <section className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
          <div className="rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-sm font-bold text-ink">Tren indikator sekolah</h2><p className="mt-1 text-xs text-muted">Kehadiran siswa dan progres administrasi pembelajaran · data simulasi</p></div><span className="rounded-full bg-slate-100 px-3 py-1.5 text-[11px] font-semibold text-slate-600">Jul–Des 2026</span></div>
            <div className="mt-5 flex flex-wrap gap-4 text-xs"><span className="inline-flex items-center gap-2 text-muted"><i className="h-2.5 w-2.5 rounded-full bg-brand-600"/>Kehadiran (%)</span><span className="inline-flex items-center gap-2 text-muted"><i className="h-2.5 w-2.5 rounded-full bg-amber-500"/>Progres pembelajaran (%)</span></div>
            <div className="mt-4 grid grid-cols-6 items-end gap-2 sm:gap-4">
              {ATTENDANCE.map((item) => <div key={item.month} className="flex flex-col items-center gap-2"><div className="flex h-40 w-full items-end justify-center gap-1 rounded-lg bg-slate-50 px-1 pt-2"><div title={'Kehadiran ' + item.attendance + '%'} className="w-1/2 rounded-t-md bg-brand-600 transition-all" style={{ height: item.attendance + '%' }}/><div title={'Progres ' + item.learning + '%'} className="w-1/2 rounded-t-md bg-amber-500 transition-all" style={{ height: item.learning + '%' }}/></div><span className="text-[11px] font-medium text-muted">{item.month}</span></div>)}
            </div>
          </div>
          <div className="rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
            <div className="flex items-center justify-between gap-2"><div><h2 className="text-sm font-bold text-ink">Butuh perhatian</h2><p className="mt-1 text-xs text-muted">Ringkasan tindak lanjut lintas unit</p></div><AlertCircle size={18} className="text-amber-600"/></div>
            <div className="mt-4 space-y-3">
              <button type="button" onClick={() => openModule('persetujuan')} className="flex w-full items-center gap-3 rounded-xl border border-line p-3 text-left transition hover:border-brand-200 hover:bg-brand-50/30"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-700"><FileCheck2 size={17}/></span><span className="min-w-0 flex-1"><strong className="block text-xs text-ink">{pending.length} dokumen menunggu persetujuan</strong><span className="mt-0.5 block text-[11px] text-muted">Tinjau dan berikan keputusan.</span></span><ChevronRight size={15}/></button>
              <div className="flex items-center gap-3 rounded-xl border border-line p-3"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-50 text-violet-700"><BookOpen size={17}/></span><span className="min-w-0 flex-1"><strong className="block text-xs text-ink">Progres pembelajaran 89%</strong><span className="mt-0.5 block text-[11px] text-muted">Indikator monitoring simulasi.</span></span></div>
              <div className="flex items-center gap-3 rounded-xl border border-line p-3"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 text-rose-700"><Activity size={17}/></span><span className="min-w-0 flex-1"><strong className="block text-xs text-ink">1 unit perlu tindak lanjut</strong><span className="mt-0.5 block text-[11px] text-muted">Sarana dan prasarana.</span></span></div>
            </div>
          </div>
        </section>
        <section className="rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-2"><div><h2 className="text-sm font-bold text-ink">Dokumen terbaru</h2><p className="mt-1 text-xs text-muted">Status persetujuan dokumen resmi sekolah</p></div><button type="button" onClick={() => openModule('persetujuan')} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700">Lihat semua<ChevronRight size={14}/></button></div>
          <div className="space-y-2">{documents.slice(0,3).map((item) => <button key={item.id} type="button" onClick={() => { setDetail(item); setDecisionNote(''); }} className="flex w-full flex-col gap-2 rounded-xl border border-line p-3 text-left hover:bg-slate-50 sm:flex-row sm:items-center"><span className="min-w-0 flex-1"><strong className="block text-xs text-ink">{item.title}</strong><span className="mt-0.5 block text-[11px] text-muted">{item.number} · {item.submittedBy}</span></span><Status value={item.status}/></button>)}</div>
        </section>
      </div>
    );
  }

  function renderApprovals() {
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-base font-bold text-ink">Persetujuan Dokumen</h2><p className="mt-1 text-xs leading-5 text-muted">Tinjau dokumen yang diajukan unit kerja sebelum disahkan.</p></div><span className="rounded-full bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-800">{pending.length} menunggu keputusan</span></div>
        <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row"><label className="relative min-w-0 flex-1"><Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari nomor atau nama dokumen..." className="field-control min-h-10 pl-9"/></label><select value={filter} onChange={(event) => setFilter(event.target.value)} className="field-control min-h-10 sm:w-52"><option>Semua</option><option>Menunggu Persetujuan</option><option>Disetujui</option><option>Perlu Revisi</option><option>Ditolak</option></select></div>
          <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{['Tanggal', 'Dokumen', 'Pengaju', 'Prioritas', 'Status', 'Aksi'].map((label) => <th key={label} className="px-4 py-3">{label}</th>)}</tr></thead><tbody className="divide-y divide-line">{filteredDocuments.map((item) => <tr key={item.id} className="hover:bg-slate-50/70"><td className="px-4 py-3 whitespace-nowrap">{dateLabel(item.date)}</td><td className="px-4 py-3"><strong className="block text-xs text-ink">{item.title}</strong><span className="text-[11px] text-muted">{item.number}</span></td><td className="px-4 py-3">{item.submittedBy}</td><td className="px-4 py-3 text-xs">{item.priority}</td><td className="px-4 py-3"><Status value={item.status}/></td><td className="px-4 py-3"><button type="button" onClick={() => { setDetail(item); setDecisionNote(''); }} className="button-secondary min-h-8 gap-1 px-2.5 text-xs">Tinjau<ChevronRight size={13}/></button></td></tr>)}</tbody></table>{!filteredDocuments.length && <div className="py-10 text-center text-sm text-muted">Tidak ada dokumen sesuai pencarian.</div>}</div>
        </div>
        <div className="grid gap-3 sm:grid-cols-3"><div className="rounded-xl border border-line bg-white p-3"><p className="text-xs text-muted">Menunggu</p><p className="mt-1 text-xl font-bold tabular-nums text-ink">{pending.length}</p></div><div className="rounded-xl border border-line bg-white p-3"><p className="text-xs text-muted">Disetujui</p><p className="mt-1 text-xl font-bold tabular-nums text-ink">{approved}</p></div><div className="rounded-xl border border-line bg-white p-3"><p className="text-xs text-muted">Sudah ditinjau</p><p className="mt-1 text-xl font-bold tabular-nums text-ink">{reviewed}</p></div></div>
      </div>
    );
  }

  function renderMonitoring() {
    return (
      <div className="space-y-4">
        <div><h2 className="text-base font-bold text-ink">Monitoring Sekolah</h2><p className="mt-1 text-xs leading-5 text-muted">Indikator ringkas untuk membantu Kepala Sekolah memantau tindak lanjut tiap unit.</p></div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><StatCard label="Kehadiran siswa" value="97%" helper="Data simulasi" icon={CalendarDays} tone="emerald"/><StatCard label="Progres pembelajaran" value="89%" helper="Data simulasi" icon={BookOpen}/><StatCard label="Dokumen ditinjau" value={reviewed} helper="Persetujuan dokumen" icon={FileCheck2} tone="violet"/><StatCard label="Dokumen menunggu" value={pending.length} helper="Perlu keputusan" icon={Clock3} tone="amber"/></div>
        <div className="rounded-2xl border border-line bg-white p-4 shadow-sm"><h3 className="mb-3 text-sm font-bold text-ink">Pemantauan unit kerja</h3><div className="space-y-4">{UNITS.map((unit) => <div key={unit.name}><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-xs font-semibold text-ink">{unit.name}</p><p className="mt-0.5 text-[11px] text-muted">{unit.indicator}</p></div><span className="text-xs font-bold tabular-nums text-ink">{unit.progress}%</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-600" style={{ width: unit.progress + '%' }}/></div><p className="mt-1 text-[11px] text-muted">{unit.note}</p></div>)}</div></div>
        <div className="rounded-2xl border border-line bg-white p-4 shadow-sm"><h3 className="mb-3 text-sm font-bold text-ink">Tren enam bulan</h3><div className="grid grid-cols-6 items-end gap-2 sm:gap-4">{ATTENDANCE.map((item) => <div key={item.month} className="flex flex-col items-center gap-2"><div className="flex h-32 w-full items-end rounded-lg bg-slate-50 p-1"><div className="w-full rounded-t-md bg-brand-600" style={{ height: item.attendance + '%' }}/></div><span className="text-[11px] text-muted">{item.month}</span><span className="text-[10px] font-semibold tabular-nums text-ink">{item.attendance}%</span></div>)}</div></div>
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900"><AlertCircle size={16} className="mt-0.5 shrink-0"/><p>Angka dan progres pada preview merupakan data contoh. Indikator resmi harus ditentukan dari sumber data sekolah dan definisi pelaporan yang disepakati.</p></div>
      </div>
    );
  }

  function renderDetail() {
    if (!detail) return null;
    return (
      <div className="modal-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setDetail(null); }}>
        <section role="dialog" aria-modal="true" className="modal-panel modal-panel-enter">
          <header className="modal-header"><div className="min-w-0"><h2 className="text-lg font-bold text-ink">{detail.title}</h2><p className="mt-1 text-xs text-muted">{detail.number}</p></div><button type="button" onClick={() => setDetail(null)} className="icon-button" aria-label="Tutup"><X size={18}/></button></header>
          <div className="modal-content space-y-3">
            <div className="grid gap-3 sm:grid-cols-2"><div><p className="text-xs text-muted">Jenis dokumen</p><p className="mt-1 text-sm font-semibold text-ink">{detail.category}</p></div><div><p className="text-xs text-muted">Pengaju</p><p className="mt-1 text-sm font-semibold text-ink">{detail.submittedBy}</p></div><div><p className="text-xs text-muted">Tanggal pengajuan</p><p className="mt-1 text-sm font-semibold text-ink">{dateLabel(detail.date)}</p></div><div><p className="text-xs text-muted">Prioritas</p><p className="mt-1 text-sm font-semibold text-ink">{detail.priority}</p></div></div>
            <div className="rounded-xl border border-line bg-slate-50 p-3"><p className="text-xs font-semibold text-ink">Ringkasan / catatan pengajuan</p><p className="mt-1 text-sm leading-6 text-slate-700">{detail.summary}</p></div>
            <div><label className="mb-1.5 block text-xs font-semibold text-muted">Catatan keputusan (opsional)</label><textarea rows={3} value={decisionNote} onChange={(event) => setDecisionNote(event.target.value)} placeholder="Tulis catatan untuk pengaju..." className="field-control min-h-20 resize-y"/></div>
            <div className="flex items-center justify-between gap-2"><span className="text-xs text-muted">Status saat ini</span><Status value={detail.status}/></div>
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">Keputusan dan catatan hanya tersimpan dalam simulasi browser. Belum menjadi tanda tangan elektronik atau pengesahan dokumen resmi.</div>
          </div>
          {detail.status === 'Menunggu Persetujuan' && <footer className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-4"><button type="button" onClick={() => decideDocument(detail.id, 'Perlu Revisi')} className="button-secondary min-h-10">Minta Revisi</button><button type="button" onClick={() => decideDocument(detail.id, 'Ditolak')} className="button-secondary min-h-10 text-rose-700">Tolak</button><button type="button" onClick={() => decideDocument(detail.id, 'Disetujui')} className="button-primary min-h-10 gap-2"><Check size={15}/>Setujui</button></footer>}
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-xs font-semibold text-brand-700">PIMPINAN SEKOLAH</p><h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">{selected?.title || 'Ringkasan Eksekutif'}</h1><p className="mt-1 text-sm text-muted">{selected?.subtitle || 'Pemantauan sekolah dan persetujuan dokumen resmi.'}</p></div>{selected && <button type="button" onClick={() => openModule('')} className="button-secondary min-h-10 self-start">Kembali ke ringkasan</button>}</header>
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900"><strong>Mode preview.</strong> Data dan keputusan di halaman ini adalah simulasi. Belum mengambil data sekolah dari Google Sheets dan belum menerapkan tanda tangan elektronik.</div>
      {notice && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 size={16}/>{notice}</div>}
      {!selected ? renderDashboard() : <section>{activeModule === 'persetujuan' && renderApprovals()}{activeModule === 'monitoring' && renderMonitoring()}</section>}
      {renderDetail()}
    </div>
  );
}
