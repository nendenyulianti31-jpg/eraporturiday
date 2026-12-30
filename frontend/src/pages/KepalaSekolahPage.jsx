import { useEffect, useMemo, useRef, useState } from 'react';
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
  const tone = value === 'Disetujui' ? 'success' :
    value === 'Menunggu Persetujuan' ? 'warning' :
    value === 'Ditolak' ? 'danger' :
    value === 'Perlu Revisi' ? 'info' :
    'neutral';
  return <span className={'rz-status-badge rz-status-badge--' + tone}>{value || '—'}</span>;
}

function StatCard({ label, value, helper, icon: Icon, tone = 'blue', trend }) {
  const tones = { blue: 'bg-blue-50 text-blue-700', violet: 'bg-violet-50 text-violet-700', emerald: 'bg-emerald-50 text-emerald-700', amber: 'bg-amber-50 text-amber-700' };
  return (
    <div className="rz-kpi-card rounded-xl border border-line bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3"><p className="rz-kpi-label text-xs font-medium text-muted">{label}</p><span className={'rz-kpi-icon rounded-xl p-2 ' + tones[tone]}><Icon size={17}/></span></div>
      <p className="rz-kpi-num mt-3 text-2xl font-bold tracking-tight text-ink tabular-nums">{value}</p>
      <div className="rz-card-sub mt-1 flex items-center gap-1 text-xs text-muted">{trend && <span className="inline-flex items-center gap-0.5 font-semibold text-emerald-700"><ArrowUpRight size={13}/>{trend}</span>}{helper}</div>
    </div>
  );
}

export default function KepalaSekolahPage() {
  const { token, user } = useAuth();
  const isAdminPreview = (Array.isArray(user?.roles) ? user.roles : []).includes('ADMIN');
  const [searchParams, setSearchParams] = useSearchParams();
  const activeModule = searchParams.get('module') || '';
  const selected = useMemo(() => MODULES.find((item) => item.id === activeModule), [activeModule]);
  const { items: documents, setItems: setDocuments, status: documentsStatus, error: documentsError } = useSheetCollection('kepalasekolah.documents', token);
  const { items: attendanceEvents, status: attendanceStatus, error: attendanceError } = useSheetCollection('presensi.records', token, !isAdminPreview);
  const { items: tasks, status: tasksStatus, error: tasksError } = useSheetCollection('stafftu.tasks', token);
  const { items: agendas, status: agendasStatus, error: agendasError } = useSheetCollection('wakakur.agenda', token);
  const [summary, setSummary] = useState(null);
  const [summaryError, setSummaryError] = useState('');
  const [summaryLoading, setSummaryLoading] = useState(true);
  useEffect(() => {
    let active = true;
    if (!token) {
      setSummaryLoading(false);
      setSummaryError('Sesi login tidak tersedia.');
      return () => { active = false; };
    }
    setSummaryLoading(true);
    setSummaryError('');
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
  const decisionLock = useRef(false);
  const detailPanelRef = useRef(null);
  const noticeTimerRef = useRef(null);
  const [decisionBusy, setDecisionBusy] = useState(false);

  const pending = documents.filter((item) => item.status === 'Menunggu Persetujuan');
  const collectionsLoading = [documentsStatus, tasksStatus, agendasStatus, ...(!isAdminPreview ? [attendanceStatus] : [])].some((status) => status === 'loading');
  const unresolvedTasks = tasks.filter((item) => !['Selesai','Dibatalkan'].includes(item.status));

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
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    setNotice(message);
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice('');
      noticeTimerRef.current = null;
    }, 3000);
  }

  useEffect(() => () => {
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
  }, []);

  useEffect(() => {
    if (!detail) return undefined;
    const previousFocus = document.activeElement;
    const panel = detailPanelRef.current;
    const focusableSelector = 'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])';
    const frame = window.requestAnimationFrame(() => panel?.querySelector(focusableSelector)?.focus());
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (!decisionLock.current) setDetail(null);
        return;
      }
      if (event.key !== 'Tab' || !panel) return;
      const items = [...panel.querySelectorAll(focusableSelector)];
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('keydown', onKeyDown);
      previousFocus?.focus?.();
    };
  }, [detail?.id]);

  async function decideDocument(id, status) {
    if (decisionLock.current) return;
    decisionLock.current = true;
    setDecisionBusy(true);
    try {
      const result = await setDocuments((current) => current.map((item) => item.id === id ? { ...item, status, decisionNote: decisionNote.trim(), decidedAt: new Date().toISOString(), decidedBy: 'Kepala Sekolah' } : item));
      if (!result?.ok) throw new Error(result?.error || 'Keputusan belum berhasil disimpan.');
      setDetail(null);
      setDecisionNote('');
      notify(status === 'Disetujui' ? 'Dokumen disetujui dan berhasil disimpan.' : status === 'Ditolak' ? 'Dokumen ditolak dan berhasil disimpan.' : 'Dokumen dikembalikan untuk revisi di sistem.');
    } catch (error) {
      notify(error?.message || 'Keputusan gagal disimpan. Silakan coba kembali.');
    } finally {
      decisionLock.current = false;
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
        <section className={'grid gap-3 sm:grid-cols-2 ' + (isAdminPreview ? '2xl:grid-cols-4' : '2xl:grid-cols-5')}>
          <StatCard label="Siswa aktif" value={summaryLoading ? '…' : studentCount} helper="Master siswa" icon={GraduationCap}/>
          <StatCard label="Tenaga pendidik & kependidikan" value={summaryLoading ? '…' : gtkCount} helper="Akun GTK aktif" icon={Users} tone="violet"/>
          {!isAdminPreview && <StatCard label="Rekaman presensi bulan ini" value={summaryLoading ? '…' : summary?.attendanceRecords ?? 0} helper="Catatan tersimpan" icon={CalendarDays} tone="emerald"/>}
          <StatCard label="Perlu persetujuan" value={pending.length} helper="Dokumen menunggu keputusan" icon={FileCheck2} tone="amber"/>
          <StatCard label="Total payroll bulan ini" value={summaryLoading ? '…' : new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(summary?.payrollSummary?.totalNet || 0)} helper={summary?.payrollSummary ? `${summary.payrollSummary.paid} dari ${summary.payrollSummary.records} pembayaran selesai` : 'Ringkasan penggajian'} icon={Activity} tone="emerald"/>
        </section>
        <section className={'grid gap-4 ' + (isAdminPreview ? 'grid-cols-1' : '2xl:grid-cols-[1.35fr_1fr]')}>
          {!isAdminPreview && <div className="rounded-xl border border-line bg-white p-4 shadow-sm sm:p-5">
            <div><h2 className="text-sm font-bold text-ink">Rekaman presensi per bulan</h2><p className="mt-1 text-xs text-muted">Jumlah catatan presensi yang berhasil disimpan.</p></div>
            {monthlyAttendance.length ? <div className="mt-5 grid grid-cols-6 items-end gap-2 sm:gap-4">
              {monthlyAttendance.map((item) => {
                const max = Math.max(1, ...monthlyAttendance.map((row) => row.count));
                const height = Math.max(6, item.count / max * 100);
                return <div key={item.month} className="flex flex-col items-center gap-2"><div className="flex h-40 w-full items-end justify-center rounded-lg bg-slate-50 px-1 pt-2"><div title={item.count + ' rekaman'} className="w-2/3 rounded-t-md bg-brand-600 transition-all" style={{ height: height + '%' }}/></div><span className="text-xs font-medium text-muted">{item.month}</span><span className="text-xs tabular-nums text-muted">{item.count}</span></div>;
              })}
            </div> : <div className="py-12 text-center text-sm text-muted">Belum ada rekaman presensi pada sistem.</div>}
          </div>}
          <div className="rounded-xl border border-line bg-white p-4 shadow-sm sm:p-5">
            <div className="flex items-center justify-between gap-2"><div><h2 className="text-sm font-bold text-ink">Butuh perhatian</h2><p className="mt-1 text-xs text-muted">Tindak lanjut berdasarkan catatan aktual.</p></div><AlertCircle size={18} className="text-amber-600"/></div>
            <div className="mt-4 space-y-3">
              <div className="flex w-full items-center gap-3 rounded-xl border border-line p-3"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-700"><FileCheck2 size={17}/></span><span className="min-w-0 flex-1"><strong className="block text-xs text-ink">{pending.length} dokumen menunggu persetujuan</strong><span className="mt-0.5 block text-xs text-muted">Perlu ditinjau.</span></span></div>
              <div className="flex items-center gap-3 rounded-xl border border-line p-3"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-50 text-violet-700"><BookOpen size={17}/></span><span className="min-w-0 flex-1"><strong className="block text-xs text-ink">{tasksStatus === 'loading' ? 'Memuat tugas…' : `${unresolvedTasks.length} tugas TU belum selesai`}</strong><span className="mt-0.5 block text-xs text-muted">Tugas yang tercatat di sistem.</span></span></div>
              <div className="flex items-center gap-3 rounded-xl border border-line p-3"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700"><CalendarDays size={17}/></span><span className="min-w-0 flex-1"><strong className="block text-xs text-ink">{agendasStatus === 'loading' ? 'Memuat agenda…' : `${agendas.length} agenda akademik`}</strong><span className="mt-0.5 block text-xs text-muted">Agenda yang dicatat Waka Kurikulum.</span></span></div>
            </div>
          </div>
        </section>
        <section className="grid gap-3 sm:grid-cols-2">
          {MODULES.map(({ id, title, subtitle, icon: Icon }) => <button key={id} type="button" onClick={() => openModule(id)} className="kepsek-module-card flex min-h-24 items-center gap-3 rounded-xl border border-line bg-white p-4 text-left transition-colors">
            <span className="kepsek-module-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"><Icon size={20}/></span>
            <span className="min-w-0 flex-1"><strong className="block text-sm font-bold text-ink">{title}</strong><span className="mt-1 block text-xs leading-5 text-muted">{subtitle}</span></span>
            <ChevronRight size={18} className="shrink-0 text-muted"/>
          </button>)}
        </section>
        <section className="rounded-xl border border-line bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-2"><div><h2 className="text-sm font-bold text-ink">Dokumen terbaru</h2><p className="mt-1 text-xs text-muted">Status persetujuan dokumen resmi sekolah</p></div></div>
          <div className="space-y-2">{documentsStatus === 'loading' ? <div className="kepsek-loading-state" role="status" aria-label="Memuat dokumen terbaru"><span className="kepsek-skeleton-line"/><span className="kepsek-skeleton-line"/><span className="kepsek-skeleton-line"/></div> : documents.slice(0,3).map((item) => <button key={item.id} type="button" onClick={() => { setDetail(item); setDecisionNote(''); }} className="flex w-full flex-col gap-2 rounded-xl border border-line p-3 text-left hover:bg-slate-50 sm:flex-row sm:items-center"><span className="min-w-0 flex-1"><strong className="block text-xs text-ink">{item.title}</strong><span className="mt-0.5 block text-xs text-muted">{item.number} · {item.submittedBy}</span></span><Status value={item.status}/></button>)}</div>
          {documentsStatus === 'ready' && !documents.length && <div className="py-8 text-center text-sm text-muted">Belum ada dokumen yang tercatat.</div>}
        </section>
      </div>
    );
  }

  function renderApprovals() {
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-base font-bold text-ink">Persetujuan Dokumen</h2><p className="mt-1 text-xs leading-5 text-muted">Tinjau dokumen yang diajukan unit kerja sebelum disahkan.</p></div><span className="rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">{documentsStatus === 'loading' ? 'Memuat data…' : `${pending.length} menunggu keputusan`}</span></div>
        <div className="rounded-xl border border-line bg-white p-4 shadow-sm">
          <div className="kepsek-toolbar mb-3 flex flex-col gap-2 sm:flex-row"><label className="relative min-w-0 flex-1"><span className="sr-only">Cari nomor atau nama dokumen</span><Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input type="search" aria-label="Cari nomor atau nama dokumen" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari nomor atau nama dokumen..." className="field-control min-h-11 pl-9 form-control"/></label><select aria-label="Filter status dokumen" value={filter} onChange={(event) => setFilter(event.target.value)} className="field-control form-select min-h-11 sm:w-52"><option>Semua</option><option>Menunggu Persetujuan</option><option>Disetujui</option><option>Perlu Revisi</option><option>Ditolak</option></select></div>
          <div className="kepsek-table-region" role="region" aria-label="Tabel persetujuan dokumen" tabIndex={0}>{documentsStatus === 'loading' ? <div className="kepsek-loading-state" role="status" aria-live="polite"><span className="kepsek-skeleton-line"/><span className="kepsek-skeleton-line"/><span className="kepsek-skeleton-line"/><span className="kepsek-skeleton-line"/><span className="sr-only">Memuat daftar dokumen…</span></div> : <><table aria-label="Daftar persetujuan dokumen" className="kepsek-data-table w-full min-w-[760px] text-left text-sm"><thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-muted"><tr>{['Tanggal', 'Dokumen', 'Pengaju', 'Prioritas', 'Status', 'Aksi'].map((label) => <th key={label} scope="col" className="px-4 py-3">{label}</th>)}</tr></thead><tbody className="divide-y divide-line">{filteredDocuments.map((item) => <tr key={item.id} className="hover:bg-slate-50/70"><td className="px-4 py-3 whitespace-nowrap">{dateLabel(item.date)}</td><td className="px-4 py-3"><strong className="block text-xs text-ink">{item.title || '—'}</strong><span className="text-xs text-muted">{item.number || '—'}</span></td><td className="px-4 py-3">{item.submittedBy || '—'}</td><td className="px-4 py-3 text-sm">{item.priority || '—'}</td><td className="px-4 py-3"><Status value={item.status}/></td><td className="px-4 py-3"><button type="button" onClick={() => { setDetail(item); setDecisionNote(''); }} className="button-secondary min-h-11 gap-1 px-3 text-xs" aria-label={'Tinjau '+(item.title || item.number || item.id)}>Tinjau<ChevronRight size={13}/></button></td></tr>)}</tbody></table>{!filteredDocuments.length && <div className="py-10 text-center text-sm text-muted">Tidak ada dokumen sesuai pencarian.</div>}</>}</div>
        </div>
      </div>
    );
  }

  function renderMonitoring() {
    const items = [
      { name: 'Persetujuan dokumen', value: pending.length, detail: 'Dokumen menunggu keputusan Kepala Sekolah' },
      { name: 'Tugas tata usaha', value: tasksStatus === 'loading' ? '…' : unresolvedTasks.length, detail: 'Tugas yang belum selesai' },
      { name: 'Agenda akademik', value: agendasStatus === 'loading' ? '…' : agendas.length, detail: 'Agenda yang tersimpan' },
      ...(!isAdminPreview ? [{ name: 'Catatan presensi', value: attendanceStatus === 'loading' ? '…' : attendanceEvents.length, detail: 'Seluruh catatan presensi yang tersedia' }] : [])
    ];
    return (
      <div className="space-y-4">
        <div><h2 className="text-base font-bold text-ink">Monitoring Sekolah</h2><p className="mt-1 text-xs leading-5 text-muted">Indikator ini dihitung dari data aktual yang tersedia di sistem.</p></div>
        <div className="grid gap-3 sm:grid-cols-2">
          {items.map((item) => <div key={item.name} className="rounded-xl border border-line bg-white p-4 shadow-sm"><p className="text-xs font-semibold text-muted">{item.name}</p><p className="mt-2 text-2xl font-bold tabular-nums text-ink">{item.value}</p><p className="mt-1 text-xs text-muted">{item.detail}</p></div>)}
        </div>
        {!isAdminPreview && <div className="rounded-xl border border-line bg-white p-4 shadow-sm"><h3 className="mb-3 text-sm font-bold text-ink">Rekaman presensi per bulan</h3>{monthlyAttendance.length ? <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">{monthlyAttendance.map((item) => <div key={item.month} className="rounded-xl bg-slate-50 p-3 text-center"><p className="text-xs text-muted">{item.month}</p><p className="mt-1 text-lg font-bold tabular-nums text-ink">{item.count}</p></div>)}</div> : <p className="py-8 text-center text-sm text-muted">Belum ada data presensi untuk dimonitor.</p>}</div>}
      </div>
    );
  }

  function renderDetail() {
    if (!detail) return null;
    return (
      <div className="modal-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget && !decisionBusy) setDetail(null); }}>
        <section ref={detailPanelRef} role="dialog" aria-modal="true" aria-labelledby="kepsek-document-dialog-title" className="modal-panel modal-panel-enter">
          <header className="modal-header"><div className="min-w-0"><h2 id="kepsek-document-dialog-title" className="text-lg font-bold text-ink">{detail.title}</h2><p className="mt-1 text-xs text-muted">{detail.number}</p></div><button type="button" onClick={() => setDetail(null)} disabled={decisionBusy} className="icon-button disabled:opacity-50" aria-label="Tutup"><X size={18}/></button></header>
          <div className="modal-content space-y-3">
            <div className="grid gap-3 sm:grid-cols-2"><div><p className="text-xs text-muted">Jenis dokumen</p><p className="mt-1 text-sm font-semibold text-ink">{detail.category}</p></div><div><p className="text-xs text-muted">Pengaju</p><p className="mt-1 text-sm font-semibold text-ink">{detail.submittedBy}</p></div><div><p className="text-xs text-muted">Tanggal pengajuan</p><p className="mt-1 text-sm font-semibold text-ink">{dateLabel(detail.date)}</p></div><div><p className="text-xs text-muted">Prioritas</p><p className="mt-1 text-sm font-semibold text-ink">{detail.priority}</p></div></div>
            <div className="rounded-xl border border-line bg-slate-50 p-3"><p className="text-xs font-semibold text-ink">Ringkasan / catatan pengajuan</p><p className="mt-1 text-sm leading-6 text-slate-700">{detail.summary}</p></div>
            <div><label className="mb-1.5 block text-xs font-semibold text-muted">Catatan keputusan (opsional)</label><textarea rows={3} value={decisionNote} onChange={(event) => setDecisionNote(event.target.value)} aria-label="Catatan keputusan untuk pengaju (opsional)" placeholder="Tulis catatan untuk pengaju..." className="field-control min-h-24 resize-y form-control" /></div>
            <div className="flex items-center justify-between gap-2"><span className="text-xs text-muted">Status saat ini</span><Status value={detail.status}/></div>
            <div className="kepsek-decision-hint rounded-xl border border-line bg-slate-50 p-3 text-xs leading-5 text-muted">Catatan keputusan akan disimpan bersama status dokumen dan nama pejabat yang memprosesnya.</div>
          </div>
          {detail.status === 'Menunggu Persetujuan' && <footer className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-4"><button type="button" disabled={decisionBusy} onClick={() => decideDocument(detail.id, 'Perlu Revisi')} className="button-secondary min-h-11 disabled:cursor-not-allowed disabled:opacity-50">{decisionBusy ? 'Menyimpan…' : 'Minta Revisi'}</button><button type="button" disabled={decisionBusy} onClick={() => decideDocument(detail.id, 'Ditolak')} className="button-secondary min-h-11 text-rose-700 disabled:cursor-not-allowed disabled:opacity-50">{decisionBusy ? 'Menyimpan…' : 'Tolak'}</button><button type="button" disabled={decisionBusy} onClick={() => decideDocument(detail.id, 'Disetujui')} className="button-primary min-h-11 gap-2 disabled:cursor-not-allowed disabled:opacity-50"><Check size={15}/>{decisionBusy ? 'Menyimpan…' : 'Setujui'}</button></footer>}
        </section>
      </div>
    );
  }

  return (
    <div className="rz-kepala-sekolah-page mx-auto w-full max-w-7xl space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><h1 className="text-xl font-bold tracking-tight text-ink">{selected?.title || 'Ringkasan Eksekutif'}</h1>{selected && <button type="button" onClick={() => openModule('')} className="button-secondary min-h-11 gap-2 self-start"><ChevronRight size={15} className="rotate-180"/>Kembali ke Ringkasan</button>}</header>
      {[documentsError,attendanceError,tasksError,agendasError,summaryError].filter(Boolean).length>0&&<div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">{[documentsError,attendanceError,tasksError,agendasError,summaryError].filter(Boolean).join(' · ')}</div>}
      {notice && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 size={16}/>{notice}</div>}
      {!selected ? renderDashboard() : <section>{activeModule === 'persetujuan' && renderApprovals()}{activeModule === 'monitoring' && renderMonitoring()}</section>}
      {renderDetail()}
    </div>
  );
}
