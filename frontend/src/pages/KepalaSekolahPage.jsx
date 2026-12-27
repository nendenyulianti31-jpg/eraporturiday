import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';
import { api } from '../api.js';
import { useSheetCollection } from '../utils/useSheetCollection.js';
import {
  Activity, AlertCircle, ArrowDownRight, ArrowUpRight, BarChart3, BookOpen,
  CalendarDays, Check, CheckCircle2, ChevronRight, Clock3, FileCheck2,
  FileText, GraduationCap, ShieldCheck, Users, X, XCircle
} from 'lucide-react';

const MODULES = [
  { id: 'persetujuan', title: 'Persetujuan Dokumen', subtitle: 'Tinjau dokumen yang memerlukan keputusan Kepala Sekolah', icon: FileCheck2 },
  { id: 'monitoring', title: 'Monitoring Sekolah', subtitle: 'Pantau indikator akademik dan operasional sekolah', icon: Activity }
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
  const { token } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeModule = searchParams.get('module') || '';
  const selected = useMemo(() => MODULES.find((item) => item.id === activeModule), [activeModule]);
  const { items: documents, setItems: setDocuments, error: documentsError } = useSheetCollection('kepalasekolah.documents', token);
  const { items: attendanceEvents, error: attendanceError } = useSheetCollection('presensi.records', token);
  const { items: tasks, error: tasksError } = useSheetCollection('stafftu.tasks', token);
  const { items: agendas, error: agendasError } = useSheetCollection('wakakur.agenda', token);
  const [summary, setSummary] = useState(null);
  const [summaryError, setSummaryError] = useState('');
  const [summaryLoading, setSummaryLoading] = useState(true);
  useEffect(() => {
    let active = true;
    api.kepalaSekolahSummary(token).then((result) => { if (active) setSummary(result); })
      .catch((error) => { if (active) setSummaryError(error.message || 'Ringkasan gagal dimuat dari sistem.'); })
      .finally(() => { if (active) setSummaryLoading(false); });
    return () => { active = false; };
  }, [token]);
  const [filter, setFilter] = useState('Semua');
  const [query, setQuery] = useState('');
  const [detail, setDetail] = useState(null);
  const [notice, setNotice] = useState('');
  const [decisionNote, setDecisionNote] = useState('');
  const [decisionBusy, setDecisionBusy] = useState(false);
  const decisionBusyRef = useRef(false);

  useEffect(() => {
    if (!detail) return undefined;
    const dialog = document.querySelector('.modal-overlay [role="dialog"]');
    if (!dialog) return undefined;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const getFocusable = () => [...dialog.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
      .filter((element) => element instanceof HTMLElement && !element.hidden && !element.closest('[hidden], [inert], [aria-hidden="true"]') && element.getAttribute('aria-disabled') !== 'true');
    const focusable = getFocusable();
    (dialog.querySelector('[autofocus]') || focusable[0] || dialog).focus();
    const onKeyDown = (event) => {
      if (event.key === 'Escape') { if (!decisionBusyRef.current) { event.preventDefault(); setDetail(null); } return; }
      if (event.key !== 'Tab') return;
      const items = getFocusable();
      if (!items.length) { event.preventDefault(); dialog.focus(); return; }
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [detail]);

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

  async function decideDocument(id, status) {
    if (decisionBusyRef.current) return;
    decisionBusyRef.current = true;
    setDecisionBusy(true);
    try {
      const result = await setDocuments((current) => current.map((item) => item.id === id ? { ...item, status, decisionNote: decisionNote.trim(), decidedAt: new Date().toISOString(), decidedBy: 'Kepala Sekolah' } : item));
      if (!result?.ok) return;
      setDetail(null);
      setDecisionNote('');
      notify(status === 'Disetujui' ? 'Dokumen disetujui dan berhasil disimpan.' : status === 'Ditolak' ? 'Dokumen ditolak dan berhasil disimpan.' : 'Dokumen dikembalikan untuk revisi di sistem.');
    } finally {
      decisionBusyRef.current = false;
      setDecisionBusy(false);
    }
  }

  const filteredDocuments = useMemo(() => documents.filter((item) =>
    [item.id, item.number, item.title, item.category, item.submittedBy].join(' ').toLowerCase().includes(query.toLowerCase()) &&
    (filter === 'Semua' || item.status === filter)
  ), [documents, query, filter]);

  const monthlyAttendance = useMemo(() => {
    const rows = new Map();
    attendanceEvents.forEach((item) => {
      const rawDate = String(item.date || item.timestamp || '').slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) return;
      const month = rawDate.slice(0, 7);
      rows.set(month, (rows.get(month) || 0) + 1);
    });
    return [...rows.entries()].sort((a,b) => a[0].localeCompare(b[0])).slice(-6).map(([month,count]) => ({
      month: new Intl.DateTimeFormat('id-ID', { month: 'short' }).format(new Date(month + '-01T00:00:00')),
      count
    }));
  }, [attendanceEvents]);

  function renderDashboard() {
    const studentCount = summary?.activeStudents ?? 0;
    const gtkCount = summary?.activeGtk ?? 0;
    return (
      <div className="space-y-5">
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Siswa aktif" value={summaryLoading ? '…' : studentCount} helper="Master siswa" icon={GraduationCap}/>
          <StatCard label="Tenaga pendidik & kependidikan" value={summaryLoading ? '…' : gtkCount} helper="Akun GTK aktif" icon={Users} tone="violet"/>
          <StatCard label="Rekaman presensi bulan ini" value={summaryLoading ? '…' : summary?.attendanceRecords ?? 0} helper="Catatan tersimpan" icon={CalendarDays} tone="emerald"/>
          <StatCard label="Perlu persetujuan" value={pending.length} helper="Dokumen menunggu keputusan" icon={FileCheck2} tone="amber"/>
        </section>
        <section className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
          <div className="rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
            <div><h2 className="text-sm font-bold text-ink">Rekaman presensi per bulan</h2><p className="mt-1 text-xs text-muted">Jumlah catatan presensi yang berhasil disimpan.</p></div>
            {monthlyAttendance.length ? <div className="mt-5 grid grid-cols-6 items-end gap-2 sm:gap-4">
              {monthlyAttendance.map((item) => {
                const max = Math.max(1, ...monthlyAttendance.map((row) => row.count));
                const height = Math.max(6, item.count / max * 100);
                return <div key={item.month} className="flex flex-col items-center gap-2"><div className="flex h-40 w-full items-end justify-center rounded-lg bg-slate-50 px-1 pt-2"><div title={item.count + ' rekaman'} className="w-2/3 rounded-t-md bg-brand-600 transition-all" style={{ height: height + '%' }}/></div><span className="text-[11px] font-medium text-muted">{item.month}</span><span className="text-[10px] tabular-nums text-muted">{item.count}</span></div>;
              })}
            </div> : <div className="py-12 text-center text-sm text-muted">Belum ada rekaman presensi pada sistem.</div>}
          </div>
          <div className="rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
            <div className="flex items-center justify-between gap-2"><div><h2 className="text-sm font-bold text-ink">Butuh perhatian</h2><p className="mt-1 text-xs text-muted">Tindak lanjut berdasarkan catatan aktual.</p></div><AlertCircle size={18} className="text-amber-600"/></div>
            <div className="mt-4 space-y-3">
              <div className="flex w-full items-center gap-3 rounded-xl border border-line p-3"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-700"><FileCheck2 size={17}/></span><span className="min-w-0 flex-1"><strong className="block text-xs text-ink">{pending.length} dokumen menunggu persetujuan</strong><span className="mt-0.5 block text-[11px] text-muted">Perlu ditinjau.</span></span></div>
              <div className="flex items-center gap-3 rounded-xl border border-line p-3"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-50 text-violet-700"><BookOpen size={17}/></span><span className="min-w-0 flex-1"><strong className="block text-xs text-ink">{tasks.filter((item) => !['Selesai','Dibatalkan'].includes(item.status)).length} tugas TU belum selesai</strong><span className="mt-0.5 block text-[11px] text-muted">Tugas yang tercatat di sistem.</span></span></div>
              <div className="flex items-center gap-3 rounded-xl border border-line p-3"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700"><CalendarDays size={17}/></span><span className="min-w-0 flex-1"><strong className="block text-xs text-ink">{agendas.length} agenda akademik</strong><span className="mt-0.5 block text-[11px] text-muted">Agenda yang dicatat Waka Kurikulum.</span></span></div>
            </div>
          </div>
        </section>
        <section className="rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-2"><div><h2 className="text-sm font-bold text-ink">Dokumen terbaru</h2><p className="mt-1 text-xs text-muted">Status persetujuan dokumen resmi sekolah</p></div></div>
          <div className="space-y-2">{documents.slice(0,3).map((item) => <button key={item.id} type="button" onClick={() => { setDetail(item); setDecisionNote(''); }} className="flex w-full flex-col gap-2 rounded-xl border border-line p-3 text-left hover:bg-slate-50 sm:flex-row sm:items-center"><span className="min-w-0 flex-1"><strong className="block text-xs text-ink">{item.title}</strong><span className="mt-0.5 block text-[11px] text-muted">{item.number} · {item.submittedBy}</span></span><Status value={item.status}/></button>)}</div>
          {!documents.length && <div className="py-8 text-center text-sm text-muted">Belum ada dokumen yang perlu diproses.</div>}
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
      </div>
    );
  }

  function renderMonitoring() {
    const items = [
      { name: 'Persetujuan dokumen', value: pending.length, detail: 'Dokumen menunggu keputusan Kepala Sekolah' },
      { name: 'Tugas tata usaha', value: tasks.filter((item) => !['Selesai','Dibatalkan'].includes(item.status)).length, detail: 'Tugas yang belum selesai' },
      { name: 'Agenda akademik', value: agendas.length, detail: 'Agenda yang tersimpan' },
      { name: 'Catatan presensi', value: attendanceEvents.length, detail: 'Seluruh catatan presensi yang tersedia' }
    ];
    return (
      <div className="space-y-4">
        <div><h2 className="text-base font-bold text-ink">Monitoring Sekolah</h2><p className="mt-1 text-xs leading-5 text-muted">Indikator ini dihitung dari data aktual yang tersedia di sistem.</p></div>
        <div className="grid gap-3 sm:grid-cols-2">
          {items.map((item) => <div key={item.name} className="rounded-2xl border border-line bg-white p-4 shadow-sm"><p className="text-xs font-semibold text-muted">{item.name}</p><p className="mt-2 text-2xl font-bold tabular-nums text-ink">{item.value}</p><p className="mt-1 text-xs text-muted">{item.detail}</p></div>)}
        </div>
        <div className="rounded-2xl border border-line bg-white p-4 shadow-sm"><h3 className="mb-3 text-sm font-bold text-ink">Rekaman presensi per bulan</h3>{monthlyAttendance.length ? <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">{monthlyAttendance.map((item) => <div key={item.month} className="rounded-xl bg-slate-50 p-3 text-center"><p className="text-xs text-muted">{item.month}</p><p className="mt-1 text-lg font-bold tabular-nums text-ink">{item.count}</p></div>)}</div> : <p className="py-8 text-center text-sm text-muted">Belum ada data presensi untuk dimonitor.</p>}</div>
      </div>
    );
  }

  function renderDetail() {
    if (!detail) return null;
    return (
      <div className="modal-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget && !decisionBusy) setDetail(null); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="principal-document-title" tabIndex={-1} className="modal-panel modal-panel-enter">
          <header className="modal-header"><div className="min-w-0"><h2 id="principal-document-title" className="text-lg font-bold text-ink">{detail.title}</h2><p className="mt-1 text-xs text-muted">{detail.number}</p></div><button type="button" onClick={() => { if (!decisionBusy) setDetail(null); }} disabled={decisionBusy} className="icon-button" aria-label="Tutup"><X size={18}/></button></header>
          <div className="modal-content space-y-3">
            <div className="grid gap-3 sm:grid-cols-2"><div><p className="text-xs text-muted">Jenis dokumen</p><p className="mt-1 text-sm font-semibold text-ink">{detail.category}</p></div><div><p className="text-xs text-muted">Pengaju</p><p className="mt-1 text-sm font-semibold text-ink">{detail.submittedBy}</p></div><div><p className="text-xs text-muted">Tanggal pengajuan</p><p className="mt-1 text-sm font-semibold text-ink">{dateLabel(detail.date)}</p></div><div><p className="text-xs text-muted">Prioritas</p><p className="mt-1 text-sm font-semibold text-ink">{detail.priority}</p></div></div>
            <div className="rounded-xl border border-line bg-slate-50 p-3"><p className="text-xs font-semibold text-ink">Ringkasan / catatan pengajuan</p><p className="mt-1 text-sm leading-6 text-slate-700">{detail.summary}</p></div>
            <div><label className="mb-1.5 block text-xs font-semibold text-muted">Catatan keputusan (opsional)</label><textarea rows={3} value={decisionNote} onChange={(event) => setDecisionNote(event.target.value)} placeholder="Tulis catatan untuk pengaju..." className="field-control min-h-20 resize-y"/></div>
            <div className="flex items-center justify-between gap-2"><span className="text-xs text-muted">Status saat ini</span><Status value={detail.status}/></div>
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">Keputusan berhasil disimpan. Pengesahan akhir tetap mengikuti proses administrasi sekolah.</div>
          </div>
          {detail.status === 'Menunggu Persetujuan' && <footer className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-4"><button type="button" disabled={decisionBusy} onClick={() => decideDocument(detail.id, 'Perlu Revisi')} className="button-secondary min-h-10">Minta Revisi</button><button type="button" disabled={decisionBusy} onClick={() => decideDocument(detail.id, 'Ditolak')} className="button-secondary min-h-10 text-rose-700">Tolak</button><button type="button" disabled={decisionBusy} onClick={() => decideDocument(detail.id, 'Disetujui')} className="button-primary min-h-10 gap-2"><Check size={15}/>{decisionBusy ? 'Menyimpan…' : 'Setujui'}</button></footer>}
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5">
      <header><h1 className="text-2xl font-bold tracking-tight text-ink">{selected?.title || 'Ringkasan Eksekutif'}</h1></header>
      {[documentsError,attendanceError,tasksError,agendasError,summaryError].filter(Boolean).length>0&&<div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">{[documentsError,attendanceError,tasksError,agendasError,summaryError].filter(Boolean).join(' · ')}</div>}
      {notice && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 size={16}/>{notice}</div>}
      {!selected ? renderDashboard() : <section>{activeModule === 'persetujuan' && renderApprovals()}{activeModule === 'monitoring' && renderMonitoring()}</section>}
      {renderDetail()}
    </div>
  );
}
