import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  BadgeCheck, BarChart3, CalendarDays, Check, CheckCircle2, ChevronRight,
  CreditCard, Download, Eye, FileText, Filter, Plus, Receipt, Search,
  ShieldCheck, Users, Wallet, XCircle
} from 'lucide-react';
import Modal from '../components/Modal.jsx';

const MODULES = [
  { id: 'tarif', title: 'Tarif Pembayaran', subtitle: 'Atur jenis dan nominal biaya sekolah', icon: Wallet },
  { id: 'tagihan', title: 'Tagihan Siswa', subtitle: 'Buat dan pantau tagihan per siswa', icon: FileText },
  { id: 'verifikasi', title: 'Verifikasi Pembayaran', subtitle: 'Periksa pembayaran yang masuk', icon: ShieldCheck },
  { id: 'kuitansi', title: 'Kuitansi', subtitle: 'Riwayat kuitansi pembayaran', icon: Receipt },
  { id: 'laporan', title: 'Laporan Keuangan', subtitle: 'Rekap pemasukan dan tunggakan', icon: BarChart3 }
];

const INITIAL_TARIFFS = [
  { id: 'TRF-001', name: 'SPP Bulanan', category: 'SPP', amount: 350000, period: 'Bulanan', status: 'Aktif' },
  { id: 'TRF-002', name: 'Praktik Bengkel', category: 'Praktik', amount: 150000, period: 'Per Semester', status: 'Aktif' },
  { id: 'TRF-003', name: 'Daftar Ulang', category: 'Administrasi', amount: 500000, period: 'Tahunan', status: 'Aktif' },
  { id: 'TRF-004', name: 'Kegiatan Sekolah', category: 'Kegiatan', amount: 100000, period: 'Per Kegiatan', status: 'Nonaktif' }
];

const INITIAL_BILLS = [
  { id: 'TAG-2026-1041', student: 'Aditya Pratama', nis: '2601001', className: 'X-RPL.1', item: 'SPP Bulanan', period: 'Desember 2026', amount: 350000, dueDate: '2026-12-10', status: 'Belum Dibayar' },
  { id: 'TAG-2026-1042', student: 'Aulia Rahma', nis: '2601002', className: 'X-RPL.1', item: 'SPP Bulanan', period: 'Desember 2026', amount: 350000, dueDate: '2026-12-10', status: 'Lunas' },
  { id: 'TAG-2026-1043', student: 'Bagas Saputra', nis: '2502015', className: 'XI-TKR.1', item: 'Praktik Bengkel', period: 'Semester Ganjil 2026/2027', amount: 150000, dueDate: '2026-12-22', status: 'Menunggu Verifikasi' },
  { id: 'TAG-2026-1044', student: 'Citra Lestari', nis: '2403011', className: 'XII-TPM.1', item: 'SPP Bulanan', period: 'Desember 2026', amount: 350000, dueDate: '2026-12-10', status: 'Belum Dibayar' },
  { id: 'TAG-2026-1045', student: 'Dimas Firmansyah', nis: '2502022', className: 'XI-RPL.1', item: 'SPP Bulanan', period: 'Desember 2026', amount: 350000, dueDate: '2026-12-10', status: 'Lunas' }
];

const INITIAL_PAYMENTS = [
  { id: 'BYR-2026-031', billId: 'TAG-2026-1043', student: 'Bagas Saputra', className: 'XI-TKR.1', item: 'Praktik Bengkel', amount: 150000, date: '2026-12-20', method: 'Transfer bank', reference: 'TRF-SIM-2031', status: 'Menunggu Verifikasi' },
  { id: 'BYR-2026-030', billId: 'TAG-2026-1045', student: 'Dimas Firmansyah', className: 'XI-RPL.1', item: 'SPP Bulanan', amount: 350000, date: '2026-12-19', method: 'Tunai', reference: 'TUNAI-SIM-2030', status: 'Terverifikasi' },
  { id: 'BYR-2026-029', billId: 'TAG-2026-1042', student: 'Aulia Rahma', className: 'X-RPL.1', item: 'SPP Bulanan', amount: 350000, date: '2026-12-18', method: 'Transfer bank', reference: 'TRF-SIM-2029', status: 'Terverifikasi' }
];

const INITIAL_RECEIPTS = [
  { id: 'KWT-2026-030', paymentId: 'BYR-2026-030', student: 'Dimas Firmansyah', className: 'XI-RPL.1', item: 'SPP Bulanan', amount: 350000, date: '2026-12-19', method: 'Tunai' },
  { id: 'KWT-2026-029', paymentId: 'BYR-2026-029', student: 'Aulia Rahma', className: 'X-RPL.1', item: 'SPP Bulanan', amount: 350000, date: '2026-12-18', method: 'Transfer bank' }
];

const TARIFF_FIELDS = [
  { name: 'name', label: 'Nama pembayaran', required: true },
  { name: 'category', label: 'Kategori', type: 'select', required: true, options: [{ value: 'SPP', label: 'SPP' }, { value: 'Praktik', label: 'Praktik' }, { value: 'Administrasi', label: 'Administrasi' }, { value: 'Kegiatan', label: 'Kegiatan' }, { value: 'Lainnya', label: 'Lainnya' }] },
  { name: 'amount', label: 'Nominal (Rp)', type: 'number', min: 1, required: true },
  { name: 'period', label: 'Periode', type: 'select', required: true, options: [{ value: 'Bulanan', label: 'Bulanan' }, { value: 'Per Semester', label: 'Per Semester' }, { value: 'Tahunan', label: 'Tahunan' }, { value: 'Per Kegiatan', label: 'Per Kegiatan' }] },
  { name: 'status', label: 'Status', type: 'select', options: [{ value: 'Aktif', label: 'Aktif' }, { value: 'Nonaktif', label: 'Nonaktif' }] }
];

const BILL_FIELDS = [
  { name: 'student', label: 'Nama siswa', type: 'select', required: true, options: [{ value: 'Aditya Pratama', label: 'Aditya Pratama' }, { value: 'Aulia Rahma', label: 'Aulia Rahma' }, { value: 'Bagas Saputra', label: 'Bagas Saputra' }, { value: 'Citra Lestari', label: 'Citra Lestari' }, { value: 'Dimas Firmansyah', label: 'Dimas Firmansyah' }] },
  { name: 'className', label: 'Kelas', required: true },
  { name: 'item', label: 'Jenis tagihan', type: 'select', required: true, options: INITIAL_TARIFFS.filter((x) => x.status === 'Aktif').map((x) => ({ value: x.name, label: x.name })) },
  { name: 'period', label: 'Periode tagihan', required: true },
  { name: 'amount', label: 'Nominal (Rp)', type: 'number', min: 1, required: true },
  { name: 'dueDate', label: 'Jatuh tempo', type: 'date', required: true }
];

const TONES = {
  'Aktif': 'bg-emerald-50 text-emerald-700',
  'Lunas': 'bg-emerald-50 text-emerald-700',
  'Terverifikasi': 'bg-emerald-50 text-emerald-700',
  'Belum Dibayar': 'bg-amber-50 text-amber-700',
  'Menunggu Verifikasi': 'bg-amber-50 text-amber-700',
  'Nonaktif': 'bg-slate-100 text-slate-600',
  'Ditolak': 'bg-rose-50 text-rose-700'
};

function money(value) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value || 0));
}

function dateLabel(value) {
  if (!value) return '—';
  const date = new Date(value + 'T00:00:00');
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}

function Status({ value }) {
  return <span className={'inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ' + (TONES[value] || 'bg-slate-100 text-slate-600')}>{value || '—'}</span>;
}

function StatCard({ label, value, helper, icon: Icon, tone = 'blue' }) {
  const tones = { blue: 'bg-blue-50 text-blue-700', amber: 'bg-amber-50 text-amber-700', emerald: 'bg-emerald-50 text-emerald-700', violet: 'bg-violet-50 text-violet-700' };
  return (
    <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3"><p className="text-xs font-medium text-muted">{label}</p><span className={'rounded-xl p-2 ' + tones[tone]}><Icon size={17}/></span></div>
      <p className="mt-3 text-xl font-bold tracking-tight text-ink tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-muted">{helper}</p>
    </div>
  );
}

function Empty({ children = 'Tidak ada data yang sesuai.' }) {
  return <div className="px-5 py-12 text-center text-sm text-muted">{children}</div>;
}

function Table({ children }) {
  return <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm">{children}</table></div>;
}

export default function BendaharaPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeModule = searchParams.get('module') || '';
  const selected = useMemo(() => MODULES.find((item) => item.id === activeModule), [activeModule]);
  const [tariffs, setTariffs] = useState(INITIAL_TARIFFS);
  const [bills, setBills] = useState(INITIAL_BILLS);
  const [payments, setPayments] = useState(INITIAL_PAYMENTS);
  const [receipts, setReceipts] = useState(INITIAL_RECEIPTS);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua');
  const [modal, setModal] = useState(null);
  const [detail, setDetail] = useState(null);
  const [notice, setNotice] = useState('');
  const [reportMonth, setReportMonth] = useState('2026-12');

  const pendingPayments = payments.filter((item) => item.status === 'Menunggu Verifikasi');
  const unpaidBills = bills.filter((item) => item.status === 'Belum Dibayar');
  const verifiedIncome = receipts.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const pendingAmount = pendingPayments.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const unpaidAmount = unpaidBills.reduce((sum, item) => sum + Number(item.amount || 0), 0);

  function openModule(id) {
    const next = new URLSearchParams(searchParams);
    if (id) next.set('module', id);
    else next.delete('module');
    setSearchParams(next);
    setSearch('');
    setStatusFilter('Semua');
    setModal(null);
    setDetail(null);
  }

  function notify(message) {
    setNotice(message);
    window.setTimeout(() => setNotice(''), 2800);
  }

  function createTariff() {
    setModal({ kind: 'tariff', title: 'Tambah tarif pembayaran', fields: TARIFF_FIELDS, record: { status: 'Aktif' } });
  }

  function createBill() {
    setModal({ kind: 'bill', title: 'Buat tagihan siswa', fields: BILL_FIELDS, record: { period: 'Desember 2026', dueDate: '2026-12-31', amount: 350000 } });
  }

  async function saveModal(values) {
    if (!modal) return;
    if (modal.kind === 'tariff') {
      setTariffs((current) => [{ ...values, id: 'TRF-' + String(Date.now()).slice(-5) }, ...current]);
      notify('Tarif ditambahkan ke simulasi preview.');
    }
    if (modal.kind === 'bill') {
      const id = 'TAG-2026-' + String(Date.now()).slice(-4);
      setBills((current) => [{ ...values, id, nis: '—', status: 'Belum Dibayar' }, ...current]);
      notify('Tagihan ditambahkan ke simulasi preview.');
    }
    setModal(null);
  }

  function decidePayment(payment, approved) {
    const nextStatus = approved ? 'Terverifikasi' : 'Ditolak';
    setPayments((current) => current.map((item) => item.id === payment.id ? { ...item, status: nextStatus } : item));
    if (approved) {
      const receiptId = 'KWT-2026-' + String(Date.now()).slice(-5);
      setReceipts((current) => [{
        id: receiptId,
        paymentId: payment.id,
        student: payment.student,
        className: payment.className,
        item: payment.item,
        amount: payment.amount,
        date: payment.date,
        method: payment.method
      }, ...current]);
      setBills((current) => current.map((item) => item.id === payment.billId ? { ...item, status: 'Lunas' } : item));
      notify('Pembayaran disetujui. Kuitansi dibuat pada simulasi preview.');
    } else {
      setBills((current) => current.map((item) => item.id === payment.billId ? { ...item, status: 'Belum Dibayar' } : item));
      notify('Pembayaran ditolak pada simulasi preview.');
    }
    setDetail(null);
  }

  function exportCsv(filename, rows) {
    if (!rows.length) { notify('Tidak ada data untuk diekspor.'); return; }
    const columns = Object.keys(rows[0]);
    const quote = (value) => '"' + String(value ?? '').replace(/"/g, '""') + '"';
    const csv = [columns.join(','), ...rows.map((row) => columns.map((key) => quote(row[key])).join(','))].join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
    notify('CSV dibuat dari data simulasi.');
  }

  function moduleHeader(title, description, actionLabel, onAction, Icon = Plus) {
    return (
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div><h2 className="text-base font-bold text-ink">{title}</h2><p className="mt-1 text-xs leading-5 text-muted">{description}</p></div>
        {actionLabel && <button type="button" onClick={onAction} className="button-primary min-h-10 shrink-0 gap-2"><Icon size={16}/>{actionLabel}</button>}
      </div>
    );
  }

  function searchBar(placeholder) {
    return <label className="relative block min-w-0 flex-1"><Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={placeholder} className="field-control min-h-10 pl-9"/></label>;
  }

  const filteredTariffs = useMemo(() => tariffs.filter((item) => [item.id, item.name, item.category, item.period].join(' ').toLowerCase().includes(search.toLowerCase()) && (statusFilter === 'Semua' || item.status === statusFilter)), [tariffs, search, statusFilter]);
  const filteredBills = useMemo(() => bills.filter((item) => [item.id, item.student, item.nis, item.className, item.item].join(' ').toLowerCase().includes(search.toLowerCase()) && (statusFilter === 'Semua' || item.status === statusFilter)), [bills, search, statusFilter]);
  const filteredPayments = useMemo(() => payments.filter((item) => [item.id, item.student, item.className, item.item, item.reference].join(' ').toLowerCase().includes(search.toLowerCase()) && (statusFilter === 'Semua' || item.status === statusFilter)), [payments, search, statusFilter]);
  const filteredReceipts = useMemo(() => receipts.filter((item) => [item.id, item.student, item.className, item.item].join(' ').toLowerCase().includes(search.toLowerCase())), [receipts, search]);

  function renderDashboard() {
    return (
      <div className="space-y-5">
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Pemasukan terverifikasi" value={money(verifiedIncome)} helper={receipts.length + ' kuitansi diterbitkan'} icon={Wallet} tone="emerald"/>
          <StatCard label="Menunggu verifikasi" value={money(pendingAmount)} helper={pendingPayments.length + ' transaksi menunggu'} icon={ShieldCheck} tone="amber"/>
          <StatCard label="Tagihan belum lunas" value={money(unpaidAmount)} helper={unpaidBills.length + ' tagihan belum dibayar'} icon={CreditCard} tone="violet"/>
          <StatCard label="Jenis tarif aktif" value={tariffs.filter((item) => item.status === 'Aktif').length} helper="Tarif dapat digunakan" icon={Receipt}/>
        </section>
        <section>
          <div className="mb-3"><h2 className="text-base font-bold text-ink">Modul Keuangan</h2><p className="mt-1 text-xs text-muted">Pilih menu untuk mengelola administrasi pembayaran sekolah.</p></div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {MODULES.map((item) => { const Icon = item.icon; return <button key={item.id} type="button" onClick={() => openModule(item.id)} className="group flex min-h-32 items-start gap-3 rounded-2xl border border-line bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-md"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><Icon size={20}/></span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-ink">{item.title}</span><span className="mt-1 block text-xs leading-5 text-muted">{item.subtitle}</span><span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-700">Buka menu <ChevronRight size={14}/></span></span></button>; })}
          </div>
        </section>
        <section className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-line bg-white p-4 shadow-sm"><div className="mb-3 flex items-center gap-2"><ShieldCheck size={18} className="text-brand-700"/><h2 className="text-sm font-bold text-ink">Perlu diverifikasi</h2></div>{pendingPayments.length ? <div className="space-y-2">{pendingPayments.map((item) => <div key={item.id} className="flex items-center gap-3 rounded-xl border border-line p-3"><div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold text-ink">{item.student}</p><p className="mt-0.5 text-[11px] text-muted">{item.item} · {dateLabel(item.date)}</p></div><div className="text-right"><p className="text-xs font-semibold tabular-nums text-ink">{money(item.amount)}</p><Status value={item.status}/></div><button type="button" onClick={() => openModule('verifikasi')} className="icon-button" aria-label="Buka verifikasi"><ChevronRight size={16}/></button></div>)}</div> : <Empty>Tidak ada pembayaran menunggu verifikasi.</Empty>}</div>
          <div className="rounded-2xl border border-line bg-white p-4 shadow-sm"><div className="mb-3 flex items-center gap-2"><BarChart3 size={18} className="text-brand-700"/><h2 className="text-sm font-bold text-ink">Ringkasan status tagihan</h2></div><div className="space-y-3">{['Lunas', 'Belum Dibayar', 'Menunggu Verifikasi'].map((status) => { const count = bills.filter((item) => item.status === status).length; const percent = bills.length ? Math.round(count / bills.length * 100) : 0; return <div key={status}><div className="mb-1 flex justify-between text-xs"><span className="text-slate-600">{status}</span><strong className="tabular-nums text-ink">{count} siswa · {percent}%</strong></div><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-600" style={{ width: percent + '%' }}/></div></div>; })}</div></div>
        </section>
      </div>
    );
  }

  function renderTariffs() {
    return <div className="space-y-4">
      {moduleHeader('Tarif Pembayaran', 'Kelola jenis, nominal, dan periode pembayaran.', 'Tambah Tarif', createTariff, Plus)}
      <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row">{searchBar('Cari nama tarif atau kategori...')}<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="field-control min-h-10 sm:w-40"><option>Semua</option><option>Aktif</option><option>Nonaktif</option></select><button type="button" onClick={() => exportCsv('tarif-pembayaran-preview.csv', filteredTariffs)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor</button></div>
        <Table><thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{['Kode', 'Nama tarif', 'Kategori', 'Nominal', 'Periode', 'Status'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{filteredTariffs.map((item) => <tr key={item.id}><td className="px-4 py-3 text-xs font-semibold text-muted">{item.id}</td><td className="px-4 py-3 font-semibold text-ink">{item.name}</td><td className="px-4 py-3">{item.category}</td><td className="px-4 py-3 font-semibold tabular-nums">{money(item.amount)}</td><td className="px-4 py-3">{item.period}</td><td className="px-4 py-3"><Status value={item.status}/></td></tr>)}</tbody></Table>{!filteredTariffs.length && <Empty/>}
      </div>
    </div>;
  }

  function renderBills() {
    return <div className="space-y-4">
      {moduleHeader('Tagihan Siswa', 'Buat tagihan dan pantau status pembayaran setiap siswa.', 'Buat Tagihan', createBill, Plus)}
      <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row">{searchBar('Cari siswa, NIS, kelas, atau nomor tagihan...')}<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="field-control min-h-10 sm:w-52"><option>Semua</option><option>Lunas</option><option>Belum Dibayar</option><option>Menunggu Verifikasi</option></select><button type="button" onClick={() => exportCsv('tagihan-siswa-preview.csv', filteredBills)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor</button></div>
        <Table><thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{['No. Tagihan', 'Nama siswa', 'Kelas', 'Pembayaran', 'Periode', 'Nominal', 'Jatuh tempo', 'Status'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{filteredBills.map((item) => <tr key={item.id}><td className="px-4 py-3 text-xs font-semibold text-muted">{item.id}</td><td className="px-4 py-3 font-semibold text-ink">{item.student}<p className="text-[11px] font-normal text-muted">{item.nis}</p></td><td className="px-4 py-3">{item.className}</td><td className="px-4 py-3">{item.item}</td><td className="px-4 py-3">{item.period}</td><td className="px-4 py-3 font-semibold tabular-nums">{money(item.amount)}</td><td className="px-4 py-3 whitespace-nowrap">{dateLabel(item.dueDate)}</td><td className="px-4 py-3"><Status value={item.status}/></td></tr>)}</tbody></Table>{!filteredBills.length && <Empty/>}
      </div>
    </div>;
  }

  function renderVerifications() {
    return <div className="space-y-4">
      {moduleHeader('Verifikasi Pembayaran', 'Periksa referensi pembayaran sebelum menyetujui transaksi.', null, null)}
      <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row">{searchBar('Cari siswa atau nomor referensi...')}<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="field-control min-h-10 sm:w-56"><option>Semua</option><option>Menunggu Verifikasi</option><option>Terverifikasi</option><option>Ditolak</option></select></div>
        <Table><thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{['Tanggal', 'Nama siswa', 'Pembayaran', 'Metode', 'Referensi', 'Nominal', 'Status', 'Aksi'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{filteredPayments.map((item) => <tr key={item.id}><td className="px-4 py-3 whitespace-nowrap">{dateLabel(item.date)}</td><td className="px-4 py-3 font-semibold text-ink">{item.student}<p className="text-[11px] font-normal text-muted">{item.className}</p></td><td className="px-4 py-3">{item.item}</td><td className="px-4 py-3">{item.method}</td><td className="px-4 py-3 text-xs text-muted">{item.reference}</td><td className="px-4 py-3 font-semibold tabular-nums">{money(item.amount)}</td><td className="px-4 py-3"><Status value={item.status}/></td><td className="px-4 py-3"><div className="flex gap-1"><button type="button" onClick={() => setDetail(item)} className="icon-button" title="Detail"><Eye size={16}/></button>{item.status === 'Menunggu Verifikasi' && <><button type="button" onClick={() => decidePayment(item, true)} className="icon-button text-emerald-700" title="Setujui"><Check size={16}/></button><button type="button" onClick={() => decidePayment(item, false)} className="icon-button text-rose-700" title="Tolak"><XCircle size={16}/></button></>}</div></td></tr>)}</tbody></Table>{!filteredPayments.length && <Empty/>}
      </div>
    </div>;
  }

  function renderReceipts() {
    return <div className="space-y-4">
      {moduleHeader('Kuitansi Pembayaran', 'Daftar bukti penerimaan dari pembayaran yang sudah diverifikasi.', null, null)}
      <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row">{searchBar('Cari nomor kuitansi atau nama siswa...')}<button type="button" onClick={() => exportCsv('kuitansi-preview.csv', filteredReceipts)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor</button></div>
        <Table><thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{['No. Kuitansi', 'Tanggal', 'Nama siswa', 'Pembayaran', 'Nominal', 'Metode', 'Aksi'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{filteredReceipts.map((item) => <tr key={item.id}><td className="px-4 py-3 text-xs font-semibold text-muted">{item.id}</td><td className="px-4 py-3 whitespace-nowrap">{dateLabel(item.date)}</td><td className="px-4 py-3 font-semibold text-ink">{item.student}<p className="text-[11px] font-normal text-muted">{item.className}</p></td><td className="px-4 py-3">{item.item}</td><td className="px-4 py-3 font-semibold tabular-nums">{money(item.amount)}</td><td className="px-4 py-3">{item.method}</td><td className="px-4 py-3"><button type="button" onClick={() => setDetail({ ...item, receipt: true })} className="button-secondary min-h-8 gap-1 px-2.5 text-xs"><Eye size={14}/>Lihat</button></td></tr>)}</tbody></Table>{!filteredReceipts.length && <Empty/>}
      </div>
    </div>;
  }

  function renderReport() {
    const selectedReceipts = receipts.filter((item) => item.date.startsWith(reportMonth));
    const income = selectedReceipts.reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const selectedPending = pendingPayments.filter((item) => item.date.startsWith(reportMonth));
    return <div className="space-y-4">
      {moduleHeader('Laporan Keuangan', 'Rekap pemasukan terverifikasi, transaksi menunggu, dan tagihan.', null, null)}
      <div className="flex flex-col gap-2 rounded-2xl border border-line bg-white p-4 sm:flex-row sm:items-center sm:justify-between"><label className="flex items-center gap-2 text-xs font-semibold text-muted"><CalendarDays size={16}/>Periode laporan</label><input type="month" value={reportMonth} onChange={(event) => setReportMonth(event.target.value)} className="field-control min-h-10 sm:w-52"/><button type="button" onClick={() => exportCsv('laporan-keuangan-preview.csv', selectedReceipts)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button></div>
      <div className="grid gap-3 sm:grid-cols-3"><StatCard label="Pemasukan terverifikasi" value={money(income)} helper={selectedReceipts.length + ' transaksi'} icon={Wallet} tone="emerald"/><StatCard label="Menunggu verifikasi" value={money(selectedPending.reduce((sum, item) => sum + item.amount, 0))} helper={selectedPending.length + ' transaksi'} icon={ShieldCheck} tone="amber"/><StatCard label="Total tunggakan saat ini" value={money(unpaidAmount)} helper={unpaidBills.length + ' tagihan'} icon={CreditCard} tone="violet"/></div>
      <div className="rounded-2xl border border-line bg-white p-4 shadow-sm"><h3 className="mb-3 text-sm font-bold text-ink">Rincian pemasukan periode {reportMonth}</h3><Table><thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr>{['Tanggal', 'Nama siswa', 'Pembayaran', 'Metode', 'Nominal'].map((x) => <th key={x} className="px-4 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{selectedReceipts.map((item) => <tr key={item.id}><td className="px-4 py-3">{dateLabel(item.date)}</td><td className="px-4 py-3 font-semibold text-ink">{item.student}</td><td className="px-4 py-3">{item.item}</td><td className="px-4 py-3">{item.method}</td><td className="px-4 py-3 font-semibold tabular-nums">{money(item.amount)}</td></tr>)}</tbody></Table>{!selectedReceipts.length && <Empty>Tidak ada pemasukan terverifikasi pada periode ini.</Empty>}</div>
    </div>;
  }

  function renderDetail() {
    if (!detail) return null;
    const close = () => setDetail(null);
    if (detail.receipt) {
      return <div className="modal-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}><section role="dialog" aria-modal="true" className="modal-panel modal-panel-enter"><header className="modal-header"><div><h2 className="text-lg font-bold text-ink">Kuitansi pembayaran</h2><p className="mt-1 text-xs text-muted">{detail.id}</p></div><button type="button" onClick={close} className="icon-button" aria-label="Tutup">×</button></header><div className="modal-content space-y-3"><div className="rounded-xl border border-dashed border-slate-300 p-5 text-center"><p className="text-xs font-semibold uppercase tracking-wider text-brand-700">SMK Tutwuri Handayani</p><p className="mt-1 text-lg font-bold text-ink">BUKTI PEMBAYARAN</p><p className="mt-1 text-xs text-muted">{detail.id}</p></div><div className="space-y-2 text-sm"><p><span className="text-muted">Nama siswa: </span><strong>{detail.student}</strong></p><p><span className="text-muted">Kelas: </span><strong>{detail.className}</strong></p><p><span className="text-muted">Pembayaran: </span><strong>{detail.item}</strong></p><p><span className="text-muted">Tanggal: </span><strong>{dateLabel(detail.date)}</strong></p><p><span className="text-muted">Metode: </span><strong>{detail.method}</strong></p></div><div className="border-t border-line pt-3 text-right"><p className="text-xs text-muted">Jumlah diterima</p><p className="text-xl font-bold text-ink">{money(detail.amount)}</p></div></div><footer className="flex justify-end gap-2 border-t border-line px-5 py-4"><button type="button" onClick={close} className="button-secondary min-h-10">Tutup</button><button type="button" onClick={() => window.print()} className="button-primary min-h-10">Cetak kuitansi</button></footer></section></div>;
    }
    return <div className="modal-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}><section role="dialog" aria-modal="true" className="modal-panel modal-panel-enter"><header className="modal-header"><div><h2 className="text-lg font-bold text-ink">Detail pembayaran</h2><p className="mt-1 text-xs text-muted">{detail.id}</p></div><button type="button" onClick={close} className="icon-button" aria-label="Tutup">×</button></header><div className="modal-content space-y-3"><p><span className="text-xs text-muted">Siswa: </span><strong>{detail.student}</strong></p><p><span className="text-xs text-muted">Kelas: </span><strong>{detail.className}</strong></p><p><span className="text-xs text-muted">Tagihan: </span><strong>{detail.item}</strong></p><p><span className="text-xs text-muted">Tanggal: </span><strong>{dateLabel(detail.date)}</strong></p><p><span className="text-xs text-muted">Metode: </span><strong>{detail.method}</strong></p><p><span className="text-xs text-muted">Referensi: </span><strong>{detail.reference}</strong></p><p><span className="text-xs text-muted">Nominal: </span><strong>{money(detail.amount)}</strong></p><Status value={detail.status}/><div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">Bukti transaksi pada preview ini adalah data contoh, bukan bukti transfer asli.</div></div><footer className="flex justify-end gap-2 border-t border-line px-5 py-4"><button type="button" onClick={close} className="button-secondary min-h-10">Tutup</button>{detail.status === 'Menunggu Verifikasi' && <><button type="button" onClick={() => decidePayment(detail, false)} className="button-secondary min-h-10">Tolak</button><button type="button" onClick={() => decidePayment(detail, true)} className="button-primary min-h-10 gap-2"><Check size={15}/>Setujui</button></>}</footer></section></div>;
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-xs font-semibold text-brand-700">KEUANGAN SEKOLAH</p><h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">{selected?.title || 'Ringkasan Keuangan'}</h1><p className="mt-1 text-sm text-muted">{selected?.subtitle || 'Pusat administrasi pembayaran sekolah.'}</p></div>{selected && <button type="button" onClick={() => openModule('')} className="button-secondary min-h-10 self-start">Kembali ke ringkasan</button>}</header>
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900"><strong>Mode preview.</strong> Data tarif, tagihan, transaksi, dan kuitansi di halaman ini adalah simulasi. Tidak membaca atau mengubah saldo, rekening, atau Google Sheets sekolah.</div>
      {notice && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 size={16}/>{notice}</div>}
      {!selected ? renderDashboard() : <section>{activeModule === 'tarif' && renderTariffs()}{activeModule === 'tagihan' && renderBills()}{activeModule === 'verifikasi' && renderVerifications()}{activeModule === 'kuitansi' && renderReceipts()}{activeModule === 'laporan' && renderReport()}</section>}
      {modal && <Modal key={modal.kind} title={modal.title} description="Data contoh untuk simulasi preview." fields={modal.fields} record={modal.record} onClose={() => setModal(null)} onSubmit={saveModal} submitLabel="Simpan simulasi"/>}
      {renderDetail()}
    </div>
  );
}
