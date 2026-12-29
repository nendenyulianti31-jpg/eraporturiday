import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity, AlertCircle, CalendarDays, Check, CheckCircle2, ClipboardList,
  Download, FileClock, Search, ShieldCheck, X
} from 'lucide-react';
import { useAuth } from '../AuthContext.jsx';
import { api } from '../api.js';
import { useSheetCollection } from '../utils/useSheetCollection.js';

const STATUS_LABELS = {
  HADIR: 'Hadir', TERLAMBAT: 'Terlambat', SAKIT: 'Sakit', IZIN: 'Izin',
  ALPA: 'Alpa', DISPENSASI: 'Dispensasi', PULANG_AWAL: 'Pulang Awal', 'MENUNGGU VERIFIKASI': 'Menunggu Verifikasi', 'PERLU DILENGKAPI': 'Perlu Dilengkapi', 'Perlu Dilengkapi': 'Perlu Dilengkapi'
};
const statusTone = (status) => ({
  HADIR: 'success',
  TERLAMBAT: 'warning',
  SAKIT: 'info',
  IZIN: 'info',
  ALPA: 'danger',
  DISPENSASI: 'neutral',
  PULANG_AWAL: 'warning',
  'Menunggu Verifikasi': 'warning',
  'Perlu Dilengkapi': 'info'
}[status] || 'neutral');
const localDateValue = (date = new Date()) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
const fmtDate = (value) => value ? new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(value + 'T00:00:00')) : '—';
const fmtTime = (value) => value ? new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' }).format(new Date(value)) : '—';
const quote = (value) => '"' + String(value ?? '').replace(/"/g, '""') + '"';

function exportCsv(filename, rows) {
  if (!rows.length) return false;
  const columns = Object.keys(rows[0]);
  const csv = '\uFEFF' + [columns.map(quote).join(','), ...rows.map((row) => columns.map((key) => quote(row[key])).join(','))].join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
  return true;
}

function Metric({ label, value, detail, icon: Icon, tone = 'blue' }) {
  const tones = { blue: 'bg-blue-50 text-blue-700', green: 'bg-emerald-50 text-emerald-700', amber: 'bg-amber-50 text-amber-800', violet: 'bg-violet-50 text-violet-700' };
  return <div className="rounded-2xl border border-line bg-white p-4 shadow-sm"><div className="flex items-center justify-between gap-3"><span className="text-xs font-semibold text-muted">{label}</span><span className={'rounded-xl p-2 ' + tones[tone]}><Icon size={17}/></span></div><p className="mt-3 text-2xl font-bold tabular-nums text-ink">{value}</p><p className="mt-1 text-[11px] text-muted">{detail}</p></div>;
}

function StatusPill({ value }) {
  return <span className={'rz-status-badge rz-status-badge--' + statusTone(value)}>{STATUS_LABELS[value] || value}</span>;
}

function filterVisibleAttendanceEvents(records, roles) {
  const activeRoles = Array.isArray(roles) ? roles : [];
  const has = (role) => activeRoles.includes(role);
  // GAS blocks Admin from attendance records, including multi-role Admin accounts.
  if (has('ADMIN')) return [];
  if (['STAF_TU', 'KEPALA_TU', 'KEPALA_SEKOLAH', 'WAKA_KURIKULUM'].some(has)) return records;

  return records.filter((item) => {
    const personType = String(item.personType || '').trim().toUpperCase();
    const target = String(item.target || '').trim().toUpperCase();
    const belongsToHomeroom = has('WALI_KELAS');
    const belongsToKesiswaan = has('WAKA_KESISWAAN') && (personType === 'SISWA' || target === 'PKL');
    const belongsToHubin = has('WAKASEK_HUBIN') && target === 'PKL';
    return belongsToHomeroom || belongsToKesiswaan || belongsToHubin;
  });
}

function filterVisibleAttendanceAudit(records, roles) {
  const activeRoles = Array.isArray(roles) ? roles : [];
  const has = (role) => activeRoles.includes(role);
  if (has('ADMIN')) return [];
  if (['STAF_TU', 'KEPALA_TU', 'KEPALA_SEKOLAH', 'WAKA_KESISWAAN'].some(has)) return records;

  return records.filter((item) => {
    const target = String(item.target || '').trim().toUpperCase();
    const personType = String(item.personType || '').trim().toUpperCase();
    const type = String(item.type || '').trim().toUpperCase();
    const description = [item.action, item.detail, item.target, item.personType, item.type]
      .map((value) => String(value || '')).join(' ');
    const isEmployeeOrCurriculumAudit =
      ['GURU', 'PEGAWAI', 'DINAS'].includes(target) ||
      ['GURU', 'PEGAWAI', 'DINAS'].includes(personType) ||
      /pegawai|guru|piket|aturan/i.test(description);
    const isPklAudit =
      target === 'PKL' || type === 'VERIFIKASI PKL' || /pkl/i.test(description);
    return (has('WAKA_KURIKULUM') && isEmployeeOrCurriculumAudit) ||
      (has('WAKASEK_HUBIN') && isPklAudit);
  });
}


export default function AttendanceMonitoringPage() {
  const { user, token } = useAuth();
  const roles = Array.isArray(user?.roles) ? user.roles : [];
  const isAdmin = roles.includes('ADMIN');
  const isKurikulum = roles.includes('WAKA_KURIKULUM');
  const isKesiswaan = roles.includes('WAKA_KESISWAAN');
  const isPrincipal = roles.includes('KEPALA_SEKOLAH') || roles.includes('KEPALA_TU');
  // Staff TU has read-only access to requests; review decisions stay with the assigned roles.
  const isStaffTu = roles.includes('STAF_TU');
  const isHomeroom = roles.includes('WALI_KELAS');
  const isHubin = roles.includes('WAKASEK_HUBIN');
  const canReadAttendanceAudit = !isAdmin && roles.some((role) => ['STAF_TU', 'KEPALA_TU', 'WAKA_KURIKULUM', 'WAKA_KESISWAAN', 'WAKASEK_HUBIN', 'KEPALA_SEKOLAH'].includes(role));
  const { items: events, setItems: setEvents, refresh: refreshEvents, error: eventsError } = useSheetCollection('presensi.records', token, !isAdmin);
  const { items: requests, refresh: refreshRequests, error: requestsError } = useSheetCollection('presensi.requests', token, !isAdmin);
  const { items: audit, refresh: refreshAudit, error: auditError } = useSheetCollection('presensi.audit', token, canReadAttendanceAudit);
  const store = { events, requests, audit };
  const [date, setDate] = useState(localDateValue());
  const [periodMode, setPeriodMode] = useState('day');
  const [month, setMonth] = useState(localDateValue().slice(0, 7));
  const [query, setQuery] = useState('');
  const [requestFilter, setRequestFilter] = useState('Menunggu Verifikasi');
  const [section, setSection] = useState('presensi');
  const [correctionId, setCorrectionId] = useState('');
  const [correctionStatus, setCorrectionStatus] = useState('HADIR');
  const [correctionReason, setCorrectionReason] = useState('');
  const [savingCorrection, setSavingCorrection] = useState(false);
  const [reviewNote, setReviewNote] = useState('');
  const [reviewingRequestId, setReviewingRequestId] = useState('');
  const reviewRequestLock = useRef(false);
  const correctionLock = useRef(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const visibleEvents = useMemo(
    () => filterVisibleAttendanceEvents(store.events, roles),
    [store.events, roles]
  );

  const dayEvents = useMemo(() => visibleEvents.filter((item) => periodMode === 'month' ? String(item.date || '').startsWith(month) : item.date === date), [visibleEvents, date, periodMode, month]);
  const filteredEvents = useMemo(() => dayEvents.filter((item) =>
    [item.personName, item.fullName, item.username, item.nis, item.className, item.detail, item.target, item.action, item.status]
      .join(' ').toLowerCase().includes(query.toLowerCase())
  ), [dayEvents, query]);
  const visibleRequests = useMemo(() => store.requests.filter((item) => {
    if (isAdmin) return false;
    if (isPrincipal || isKurikulum || isStaffTu) return true;
    const belongsToKesiswaan = isKesiswaan && item.personType === 'SISWA' && item.type !== 'Verifikasi PKL';
    const belongsToHubin = isHubin && item.type === 'Verifikasi PKL';
    const belongsToHomeroom = isHomeroom;
    return belongsToKesiswaan || belongsToHubin || belongsToHomeroom;
  }).filter((item) => requestFilter === 'Semua Status' || item.status === requestFilter), [store.requests, isAdmin, isPrincipal, isKesiswaan, isKurikulum, isHubin, isHomeroom, requestFilter]);

  const todayRows = visibleEvents.filter((item) => item.date === localDateValue());
  const totalRecorded = todayRows.length;
  const lateCount = todayRows.filter((item) => item.status === 'TERLAMBAT').length;
  const absentRequests = visibleRequests.filter((item) => item.status === 'Menunggu Verifikasi').length;
  const approvedRequests = store.requests.filter((item) => item.status === 'Disetujui').length;
  const classCounts = useMemo(() => {
    const rows = new Map();
    dayEvents.filter((item) => item.personType === 'SISWA').forEach((item) => {
      const key = item.className || 'Kelas belum ditautkan';
      const current = rows.get(key) || { className: key, hadir: 0, terlambat: 0, izin: 0, sakit: 0, alpa: 0 };
      if (item.status === 'HADIR') current.hadir += 1;
      else if (item.status === 'TERLAMBAT') current.terlambat += 1;
      else if (item.status === 'IZIN') current.izin += 1;
      else if (item.status === 'SAKIT') current.sakit += 1;
      else if (item.status === 'ALPA') current.alpa += 1;
      rows.set(key, current);
    });
    return [...rows.values()].sort((a,b)=>a.className.localeCompare(b.className,'id'));
  }, [dayEvents]);

  const heading = isPrincipal ? 'Ringkasan Presensi Sekolah'
      : isKesiswaan ? 'Monitoring Presensi Siswa'
        : isKurikulum ? 'Monitoring Presensi Guru & Pegawai'
          : isHubin ? 'Monitoring Presensi PKL'
            : isHomeroom ? 'Presensi Kelas Wali'
              : roles.includes('STAF_TU') ? 'Riwayat Presensi & Audit' : 'Monitoring Presensi';

  function refreshNotice(text) {
    setMessage(text);
    setError('');
  }

  function canReview(request) {
    const isOwnRequest = String(request.username || '').trim().toLowerCase() === String(user?.username || '').trim().toLowerCase();
    if (isAdmin || isOwnRequest) return false;
    const isPklVerification = request.type === 'Verifikasi PKL';
    // Wali Kelas may review student requests only; GAS rechecks assigned-class scope.
    return (isKesiswaan && request.personType === 'SISWA' && !isPklVerification) ||
      (isKurikulum && request.personType !== 'SISWA') ||
      (isHubin && isPklVerification) ||
      (isHomeroom && request.personType === 'SISWA' && !isPklVerification);
  }

  async function handleReview(request, status) {
    if (!canReview(request) || reviewingRequestId || reviewRequestLock.current) return;
    const submittedAt = String(request.submittedAt || request.createdAt || '');
    if (!submittedAt) {
      setError('Versi pengajuan tidak tersedia. Muat ulang daftar sebelum memprosesnya.');
      return;
    }
    if (status === 'Perlu Dilengkapi' && !reviewNote.trim()) {
      setError('Isi catatan pemeriksa sebelum mengembalikan pengajuan untuk dilengkapi.');
      return;
    }
    reviewRequestLock.current = true;
    setReviewingRequestId(String(request.id));
    try {
      await api.presensiRequestReview(request.id, status, reviewNote, submittedAt, token);
      await refreshRequests();
      setReviewNote('');
      refreshNotice(
        status === 'Disetujui'
          ? 'Pengajuan berhasil disetujui dan tercatat di sistem.'
          : status === 'Ditolak'
            ? 'Pengajuan ditolak dan tercatat di sistem.'
            : 'Pengajuan dikembalikan kepada pemilik untuk dilengkapi.'
      );
    } catch (failure) {
      setError(failure.message || 'Keputusan belum dapat disimpan.');
    } finally {
      setReviewingRequestId('');
      reviewRequestLock.current = false;
    }
  }

  async function saveCorrection(event) {
    event.preventDefault();
    if (savingCorrection || correctionLock.current) return;
    setError('');
    setMessage('');
    if (!correctionId || !correctionReason.trim()) {
      setError('Pilih catatan dan isi alasan koreksi.');
      return;
    }
    const current = events.find((item) => String(item.id) === String(correctionId));
    if (!current) {
      setError('Catatan presensi tidak ditemukan di sistem.');
      return;
    }
    correctionLock.current = true;
    setSavingCorrection(true);
    try {
      const eventResult = await setEvents((items) => items.map((item) => String(item.id) === String(correctionId) ? {
        ...item,
        status: correctionStatus,
        correctionReason: correctionReason.trim()
      } : item));
      if (!eventResult?.ok) throw new Error(eventResult?.error || 'Koreksi presensi gagal disimpan.');

      // Backend writes the correction and its immutable audit entry under one lock.
      // Refresh both collections from the server; never issue a second audit write.
      const [eventsRefresh, auditRefresh] = await Promise.all([refreshEvents(), refreshAudit()]);
      setCorrectionId('');
      setCorrectionReason('');
      if (!eventsRefresh?.ok || (canReadAttendanceAudit && !auditRefresh?.ok)) {
        refreshNotice('Koreksi tersimpan bersama audit. Tampilan belum sepenuhnya tersinkron; muat ulang data.');
      } else {
        refreshNotice('Koreksi presensi dan jejak audit berhasil disimpan.');
      }
    } catch (failure) {
      setError(failure.message || 'Koreksi presensi gagal disimpan.');
    } finally {
      correctionLock.current = false;
      setSavingCorrection(false);
    }
  }

  function handleExport() {
    const rows = filteredEvents.map((item) => ({
      tanggal: item.date, waktu: fmtTime(item.at || item.timestamp),
      nama: item.personName || item.fullName, username: item.username || '',
      nis: item.nis || '', kelas: item.className || '',
      jenis: item.target || '', aksi: item.action || '', status: item.status || '',
      metode: item.channel || '', catatan: item.detail || '',
      koreksi_oleh: item.correctedBy || '', alasan_koreksi: item.correctionReason || ''
    }));
    if (!exportCsv('rekap-presensi-' + (periodMode === 'month' ? month : date) + '.csv', rows)) setError('Belum ada data pada periode ini untuk diekspor.');
    else setMessage('CSV rekap presensi berhasil diekspor.');
  }

  const showRequests = !isAdmin && (isPrincipal || isStaffTu || isKesiswaan || isKurikulum || isHomeroom || isHubin);
  const showAudit = !isAdmin && (isPrincipal || roles.includes('STAF_TU') || isKurikulum || isKesiswaan || isHubin);
  const showCorrections = !isAdmin && isKurikulum;
  const canSeeAllEvents = !isAdmin && isPrincipal;
  const visibleAudit = useMemo(
    () => filterVisibleAttendanceAudit(store.audit, roles),
    [store.audit, roles]
  );

  return <div className="mx-auto w-full max-w-7xl space-y-5 pb-8">
    <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
      <div><div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-brand-700"><Activity size={15}/> Presensi Digital</div><h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">{heading}</h1><p className="mt-1 text-xs text-muted">Data kehadiran, pengajuan, dan koreksi berhasil disimpan.</p></div>
      <div className="flex flex-wrap items-end gap-2"><div className="flex rounded-lg border border-line bg-white p-1"><button type="button" onClick={() => setPeriodMode('day')} className={'rounded-md px-3 py-2 text-xs font-semibold '+(periodMode==='day'?'bg-brand-700 text-white':'text-muted')}>Harian</button><button type="button" onClick={() => setPeriodMode('month')} className={'rounded-md px-3 py-2 text-xs font-semibold '+(periodMode==='month'?'bg-brand-700 text-white':'text-muted')}>Bulanan</button></div>{periodMode==='day'?<label className="block"><span className="form-label">Tanggal rekap</span><input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="field-control min-h-10"/></label>:<label className="block"><span className="form-label">Bulan rekap</span><input type="month" value={month} onChange={(event) => setMonth(event.target.value)} className="field-control min-h-10"/></label>}</div>
    </header>
    <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900"><strong>Data tersambung.</strong> Presensi, pengajuan, koreksi, dan audit tersedia. Keputusan pengajuan diproses dan diperiksa oleh server GAS.</div>
    {message && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800"><CheckCircle2 size={15}/>{message}</div>}
    {error && <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800"><AlertCircle size={15}/>{error}</div>}

    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Metric label={periodMode==='month'?'Presensi tercatat bulan ini':'Presensi tercatat hari ini'} value={dayEvents.length} detail={isPrincipal && !isAdmin ? 'Seluruh aktivitas pada periode' : 'Sesuai kewenangan akun'} icon={CalendarDays}/>
      <Metric label="Terlambat" value={dayEvents.filter((item)=>item.status==='TERLAMBAT').length} detail="Berdasarkan jam dan toleransi" icon={FileClock} tone="amber"/>
      <Metric label="Pengajuan menunggu" value={absentRequests} detail="Perlu verifikasi petugas" icon={ClipboardList} tone="violet"/>
      <Metric label="Pengajuan disetujui" value={approvedRequests} detail="Status keputusan dari sistem" icon={ShieldCheck} tone="green"/>
    </section>

    

    <div className="flex flex-wrap gap-2 border-b border-line pb-3">
      <button type="button" onClick={()=>setSection('presensi')} className={'min-h-9 rounded-lg px-3 text-xs font-semibold '+(section==='presensi'?'bg-brand-700 text-white':'border border-line bg-white text-muted')}>Rekap Presensi</button>
      {showRequests && <button type="button" onClick={()=>setSection('pengajuan')} className={'min-h-9 rounded-lg px-3 text-xs font-semibold '+(section==='pengajuan'?'bg-brand-700 text-white':'border border-line bg-white text-muted')}>Izin & Sakit</button>}
      {showCorrections && <button type="button" onClick={()=>setSection('koreksi')} className={'min-h-9 rounded-lg px-3 text-xs font-semibold '+(section==='koreksi'?'bg-brand-700 text-white':'border border-line bg-white text-muted')}>Koreksi Presensi</button>}
      {showAudit && <button type="button" onClick={()=>setSection('audit')} className={'min-h-9 rounded-lg px-3 text-xs font-semibold '+(section==='audit'?'bg-brand-700 text-white':'border border-line bg-white text-muted')}>Audit Aktivitas</button>}
    </div>

    {section==='presensi' && <div className="space-y-4">
      <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <label className="relative min-w-0 flex-1"><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={query} onChange={(event)=>setQuery(event.target.value)} className="field-control min-h-10 pl-9" placeholder="Cari nama, NIS, kelas, atau status..."/></label>
          <button type="button" onClick={handleExport} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button>
        </div>
        <div className="overflow-x-auto"><table className="w-full min-w-[820px] text-left text-xs">
          <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wide text-slate-500"><tr>{['Waktu','Nama','NIS / Username','Kelas','Jenis','Aksi','Status','Metode'].map((item)=><th key={item} className="px-3 py-3">{item}</th>)}</tr></thead>
          <tbody className="divide-y divide-line">{filteredEvents.map((item)=><tr key={item.id}>
            <td className="whitespace-nowrap px-3 py-3 tabular-nums">{fmtTime(item.at || item.timestamp)}</td>
            <td className="px-3 py-3 font-semibold text-ink">{item.personName || item.fullName || '—'}</td>
            <td className="px-3 py-3">{item.nis || item.username || '—'}</td>
            <td className="px-3 py-3">{item.className || (item.personType==='GURU'?'Pegawai':'—')}</td>
            <td className="px-3 py-3">{item.target || '—'}</td>
            <td className="px-3 py-3">{item.action || '—'}</td>
            <td className="px-3 py-3"><StatusPill value={item.status}/>{item.correctionReason && <p className="mt-1 max-w-36 text-[10px] text-muted">Koreksi: {item.correctionReason}</p>}</td>
            <td className="px-3 py-3">{item.channel || '—'}</td>
          </tr>)}
          {!filteredEvents.length && <tr><td colSpan="8" className="px-4 py-10 text-center text-xs text-muted">Belum ada presensi tercatat pada tanggal ini di sistem.</td></tr>}</tbody>
        </table></div>
      </div>
      {classCounts.length>0 && <div className="rounded-2xl border border-line bg-white p-4 shadow-sm"><h2 className="text-sm font-bold text-ink">Rekap siswa per kelas</h2><div className="mt-3 overflow-x-auto"><table className="w-full min-w-[620px] text-left text-xs"><thead className="bg-slate-50 text-[10px] uppercase text-muted"><tr>{['Kelas','Hadir','Terlambat','Izin','Sakit','Alpa'].map((x)=><th key={x} className="px-3 py-2">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{classCounts.map((item)=><tr key={item.className}><td className="px-3 py-3 font-semibold text-ink">{item.className}</td><td className="px-3 py-3">{item.hadir}</td><td className="px-3 py-3">{item.terlambat}</td><td className="px-3 py-3">{item.izin}</td><td className="px-3 py-3">{item.sakit}</td><td className="px-3 py-3">{item.alpa}</td></tr>)}</tbody></table></div></div>}
    </div>}

    {section==='pengajuan' && showRequests && <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-sm font-bold text-ink">Pengajuan Izin, Sakit & Dispensasi</h2><p className="mt-1 text-xs text-muted">Pengajuan dari akun siswa atau pegawai dan tindak lanjut sesuai kewenangan.</p></div><select value={requestFilter} onChange={(event)=>setRequestFilter(event.target.value)} className="field-control form-select min-h-9 sm:w-52"><option>Menunggu Verifikasi</option><option>Perlu Dilengkapi</option><option>Disetujui</option><option>Ditolak</option><option>Semua Status</option></select></div>
      <div className="space-y-3">{visibleRequests.map((item)=><div key={item.id} className="rounded-xl border border-line p-3 sm:p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-sm font-semibold text-ink">{item.fullName} <span className="text-xs font-normal text-muted">· {item.type}</span></p><p className="mt-1 text-[11px] text-muted">{fmtDate(item.dateFrom)}{item.dateTo!==item.dateFrom?' – '+fmtDate(item.dateTo):''} · {item.className || item.roleLabel || '—'}</p></div><StatusPill value={item.status}/></div><p className="mt-3 whitespace-pre-wrap text-xs leading-5 text-slate-700">{item.reason}</p>{item.attachmentName && <p className="mt-2 text-[10px] text-muted">Lampiran: {item.attachmentName}</p>}{item.reviewNote && <p className="mt-2 text-[10px] text-muted">Catatan pemeriksa: {item.reviewNote}</p>}
        {canReview(item) && item.status==='Menunggu Verifikasi' && <div className="mt-3 flex flex-col gap-2 sm:flex-row"><input value={reviewNote} onChange={(event)=>setReviewNote(event.target.value)} className="field-control min-h-9 flex-1" placeholder="Catatan pemeriksa (wajib jika dikembalikan)"/><button type="button" disabled={Boolean(reviewingRequestId)} onClick={()=>handleReview(item,'Disetujui')} className="button-primary min-h-9 gap-2">{reviewingRequestId===String(item.id)?'Memproses...':<><Check size={14}/>Setujui</>}</button><button type="button" disabled={Boolean(reviewingRequestId)} onClick={()=>handleReview(item,'Perlu Dilengkapi')} className="button-secondary min-h-9 gap-2 text-amber-800">{reviewingRequestId===String(item.id)?'Memproses...':'Minta Dilengkapi'}</button><button type="button" disabled={Boolean(reviewingRequestId)} onClick={()=>handleReview(item,'Ditolak')} className="button-secondary min-h-9 gap-2 text-rose-700">{reviewingRequestId===String(item.id)?'Memproses...':<><X size={14}/>Tolak</>}</button></div>}
      </div>)}
      {!visibleRequests.length && <div className="py-10 text-center text-xs text-muted">Belum ada pengajuan dengan status ini.</div>}</div>
    </div>}

    {section==='koreksi' && showCorrections && <div className="grid gap-4 xl:grid-cols-[.9fr_1.1fr]">
      <form onSubmit={saveCorrection} className="rounded-2xl border border-line bg-white p-4 shadow-sm">
        <h2 className="text-sm font-bold text-ink">Koreksi Status Presensi</h2><p className="mt-1 text-xs leading-5 text-muted">Pilih catatan presensi, status pengganti, dan alasan. Setiap koreksi disimpan bersama jejak audit di sistem.</p>
        <label className="mt-4 block"><span className="form-label">Catatan presensi</span><select value={correctionId} onChange={(event)=>setCorrectionId(event.target.value)} className="field-control form-select"><option value="">Pilih catatan</option>{visibleEvents.filter((item)=>item.date===date).map((item)=><option key={item.id} value={item.id}>{item.personName || item.fullName} · {item.action} · {fmtTime(item.at||item.timestamp)}</option>)}</select></label>
        <label className="mt-3 block"><span className="form-label">Status baru</span><select value={correctionStatus} onChange={(event)=>setCorrectionStatus(event.target.value)} className="field-control form-select">{['HADIR','TERLAMBAT','SAKIT','IZIN','ALPA','DISPENSASI'].map((item)=><option key={item} value={item}>{STATUS_LABELS[item]}</option>)}</select></label>
        <label className="mt-3 block"><span className="form-label">Alasan koreksi wajib</span><textarea value={correctionReason} onChange={(event)=>setCorrectionReason(event.target.value)} rows={3} className="field-control" placeholder="Contoh: bukti surat izin telah diverifikasi."/></label>
        <button type="submit" disabled={savingCorrection} className="button-primary mt-4 min-h-10 w-full">{savingCorrection ? 'Menyimpan...' : 'Simpan Koreksi'}</button>
      </form>
      <div className="rounded-2xl border border-line bg-white p-4 shadow-sm"><h2 className="text-sm font-bold text-ink">Riwayat koreksi</h2><div className="mt-3 space-y-2">{store.audit.filter((item)=>item.action==='Koreksi presensi').slice(0,12).map((item)=><div key={item.id} className="rounded-lg bg-canvas p-3"><p className="text-xs font-semibold text-ink">{item.actor || item.performedBy || item.reviewedBy}</p><p className="mt-1 text-[10px] leading-5 text-muted">{item.detail}</p><p className="mt-1 text-[10px] text-muted">{fmtTime(item.at || item.createdAt)}</p></div>)}{!store.audit.some((item)=>item.action==='Koreksi presensi')&&<p className="py-8 text-center text-xs text-muted">Belum ada koreksi.</p>}</div></div>
    </div>}

    {section==='audit' && showAudit && <div className="rounded-2xl border border-line bg-white p-4 shadow-sm"><div className="flex items-center gap-2"><ShieldCheck size={17} className="text-brand-700"/><h2 className="text-sm font-bold text-ink">Audit Aktivitas Presensi</h2></div><p className="mt-1 text-xs text-muted">Mencatat pembuatan jadwal, perubahan aturan, pengajuan, persetujuan, presensi, dan koreksi di sistem.</p><div className="mt-3 divide-y divide-line">{visibleAudit.slice(0,100).map((item)=><div key={item.id} className="py-3"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-semibold text-ink">{item.action}</p><span className="text-[10px] tabular-nums text-muted">{fmtDate(item.date || localDateValue(new Date(item.at || item.createdAt)))} · {fmtTime(item.at)}</span></div><p className="mt-1 text-[11px] text-muted">Oleh: {item.actor || item.performedBy || item.actorUserId || '—'}</p><p className="mt-1 break-all text-[10px] leading-5 text-slate-600">{item.detail}</p></div>)}{!visibleAudit.length&&<p className="py-8 text-center text-xs text-muted">Belum ada aktivitas audit.</p>}</div></div>}
  </div>;
}
