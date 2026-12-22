import { useMemo, useState } from 'react';
import { useAuth } from '../AuthContext.jsx';
import Modal from '../components/Modal.jsx';
import {
  CheckCircle2, ChevronDown, ChevronUp, ClipboardCheck, ClipboardList, Download,
  FileText, Hammer, Package, Plus, Search, ShieldCheck, Wrench
} from 'lucide-react';

const INITIAL_ASSETS = [
  { id: 'INV-RPL-001', code: 'RPL-PC-001', item: 'Komputer praktik', category: 'Komputer & jaringan', quantity: 30, unit: 'Unit', room: 'Lab RPL', program: 'RPL', condition: 'Baik', lastInspection: '2026-12-01' },
  { id: 'INV-TKR-001', code: 'TKR-TOOL-01', item: 'Engine scanner', category: 'Alat ukur / diagnosis', quantity: 4, unit: 'Unit', room: 'Bengkel TKR', program: 'TKR', condition: 'Perlu Perawatan', lastInspection: '2026-11-18' },
  { id: 'INV-TPM-001', code: 'TPM-CNC-01', item: 'Mesin CNC', category: 'Mesin produksi', quantity: 2, unit: 'Unit', room: 'Bengkel TPM', program: 'TPM', condition: 'Baik', lastInspection: '2026-12-02' },
  { id: 'INV-TPM-002', code: 'TPM-MEAS-01', item: 'Jangka sorong', category: 'Alat ukur', quantity: 15, unit: 'Unit', room: 'Bengkel TPM', program: 'TPM', condition: 'Rusak Ringan', lastInspection: '2026-11-10' }
];

const INITIAL_PROCUREMENT = [
  { id: 'PB-001', program: 'RPL', item: 'Filamen PLA 1 kg', category: 'Bahan habis pakai', quantity: 10, unit: 'Roll', reason: 'Praktik pencetakan 3D dan teaching factory RPL.', neededBy: '2027-01-20', urgency: 'Sedang', status: 'Menunggu Bendahara', usageReport: 'Belum Ada' },
  { id: 'PB-002', program: 'TKR', item: 'Oli mesin praktik', category: 'Bahan habis pakai', quantity: 20, unit: 'Liter', reason: 'Perawatan berkala mesin praktik bengkel.', neededBy: '2027-01-15', urgency: 'Tinggi', status: 'Perlu Revisi', usageReport: 'Belum Ada' }
];

const INITIAL_SOPS = [
  { id: 'POS-001', program: 'RPL', code: 'POS-RPL-01', title: 'POS penggunaan komputer dan jaringan', room: 'Lab RPL', scope: 'Pemeriksaan perangkat, penggunaan, dan penyimpanan alat', revision: 'Rev. 02', evidence: 'Foto briefing praktik', trainingDate: '2026-11-05', status: 'Berlaku' },
  { id: 'POS-002', program: 'TKR', code: 'POS-TKR-01', title: 'POS penggunaan alat angkat kendaraan', room: 'Bengkel TKR', scope: 'Pemeriksaan alat sebelum dan sesudah penggunaan', revision: 'Rev. 01', evidence: 'Daftar hadir sosialisasi K3LH', trainingDate: '2026-10-20', status: 'Berlaku' },
  { id: 'POS-003', program: 'TPM', code: 'K3LH-TPM-01', title: 'Dokumentasi K3LH area mesin potong', room: 'Bengkel TPM', scope: 'APD wajib, rambu bahaya, dan prosedur keadaan darurat', revision: 'Rev. 00', evidence: 'Dokumentasi inspeksi area', trainingDate: '2026-09-15', status: 'Perlu Pembaruan' }
];

const INITIAL_MAINTENANCE = [
  { id: 'MT-001', program: 'TPM', asset: 'Mesin CNC TPM-CNC-01', maintenanceType: 'Preventif', lastService: '2026-11-12', nextService: '2027-02-12', damage: 'Pemeriksaan pelumasan dan spindle', action: 'Pembersihan dan pelumasan berkala', status: 'Terjadwal' },
  { id: 'MT-002', program: 'TKR', asset: 'Engine scanner TKR-TOOL-01', maintenanceType: 'Korektif', lastService: '2026-12-02', nextService: '2026-12-28', damage: 'Kabel konektor tidak stabil', action: 'Pemeriksaan konektor dan kalibrasi', status: 'Dalam Perbaikan' },
  { id: 'MT-003', program: 'TPM', asset: 'Jangka sorong TPM-MEAS-01', maintenanceType: 'Korektif', lastService: '2026-11-10', nextService: '2027-01-10', damage: 'Skala ukur aus pada satu unit', action: 'Pisahkan unit rusak dan usulkan penggantian', status: 'Menunggu Suku Cadang' }
];

const INITIAL_ORDERS = [
  { id: 'UP-001', orderNo: 'ORD-2026-017', customer: 'Unit Sarpras Sekolah', program: 'TPM', product: 'Bracket dudukan perangkat', quantity: 12, studentCount: 4, orderDate: '2026-12-03', deadline: '2026-12-28', status: 'Dalam Produksi', note: 'Pemeriksaan ukuran sebelum finishing.' },
  { id: 'UP-002', orderNo: 'ORD-2026-018', customer: 'Mitra DUDI', program: 'RPL', product: 'Aplikasi inventaris sederhana', quantity: 1, studentCount: 5, orderDate: '2026-12-05', deadline: '2027-01-25', status: 'Desain / Pengerjaan', note: 'Pekerjaan berbasis proyek siswa.' },
  { id: 'UP-003', orderNo: 'ORD-2026-019', customer: 'Pelanggan umum', program: 'TKR', product: 'Servis berkala kendaraan', quantity: 2, studentCount: 3, orderDate: '2026-12-10', deadline: '2026-12-22', status: 'Selesai', note: 'Sudah dilakukan pemeriksaan akhir.' }
];

const ASSET_FIELDS = [
  { name: 'program', label: 'Program keahlian', type: 'select', source: 'programs', required: true },
  { name: 'code', label: 'Kode inventaris', required: true },
  { name: 'item', label: 'Nama alat / mesin', required: true },
  { name: 'category', label: 'Kategori', type: 'select', required: true, options: ['Komputer & jaringan', 'Mesin produksi', 'Alat ukur / diagnosis', 'Alat bengkel', 'Peralatan keselamatan', 'Lainnya'].map((value) => ({ value, label: value })) },
  { name: 'quantity', label: 'Jumlah', type: 'number', min: 0, max: 10000, required: true },
  { name: 'unit', label: 'Satuan', required: true },
  { name: 'room', label: 'Bengkel / laboratorium', required: true },
  { name: 'condition', label: 'Kondisi', type: 'select', required: true, options: ['Baik', 'Perlu Perawatan', 'Rusak Ringan', 'Rusak Berat'].map((value) => ({ value, label: value })) },
  { name: 'lastInspection', label: 'Tanggal pemeriksaan terakhir', type: 'date', required: true }
];

const PROCUREMENT_FIELDS = [
  { name: 'program', label: 'Program keahlian', type: 'select', source: 'programs', required: true },
  { name: 'item', label: 'Nama alat / bahan yang diusulkan', required: true },
  { name: 'category', label: 'Kategori kebutuhan', type: 'select', required: true, options: ['Alat praktik', 'Mesin', 'Bahan habis pakai', 'Suku cadang', 'APD / K3LH', 'Lainnya'].map((value) => ({ value, label: value })) },
  { name: 'quantity', label: 'Jumlah kebutuhan', type: 'number', min: 1, max: 10000, required: true },
  { name: 'unit', label: 'Satuan', required: true },
  { name: 'reason', label: 'Alasan / kebutuhan praktik', type: 'textarea', required: true },
  { name: 'neededBy', label: 'Tanggal dibutuhkan', type: 'date', required: true },
  { name: 'urgency', label: 'Prioritas', type: 'select', required: true, options: ['Rendah', 'Sedang', 'Tinggi', 'Mendesak'].map((value) => ({ value, label: value })) }
];

const SOP_FIELDS = [
  { name: 'program', label: 'Program keahlian', type: 'select', source: 'programs', required: true },
  { name: 'code', label: 'Nomor POS / K3LH', required: true },
  { name: 'title', label: 'Nama prosedur / dokumen', required: true },
  { name: 'room', label: 'Bengkel / laboratorium', required: true },
  { name: 'scope', label: 'Ringkasan prosedur dan tata tertib', type: 'textarea', required: true },
  { name: 'revision', label: 'Versi / revisi', required: true },
  { name: 'evidence', label: 'Dokumentasi penerapan K3LH', required: true },
  { name: 'trainingDate', label: 'Tanggal sosialisasi / pemeriksaan', type: 'date', required: true },
  { name: 'status', label: 'Status dokumen', type: 'select', required: true, options: ['Berlaku', 'Perlu Pembaruan', 'Dalam Revisi'].map((value) => ({ value, label: value })) }
];

const MAINTENANCE_FIELDS = [
  { name: 'program', label: 'Program keahlian', type: 'select', source: 'programs', required: true },
  { name: 'asset', label: 'Nama alat / mesin dan kode inventaris', required: true },
  { name: 'maintenanceType', label: 'Jenis perawatan', type: 'select', required: true, options: ['Preventif', 'Korektif'].map((value) => ({ value, label: value })) },
  { name: 'lastService', label: 'Tanggal perawatan / pemeriksaan terakhir', type: 'date', required: true },
  { name: 'nextService', label: 'Jadwal perawatan berikutnya', type: 'date', required: true },
  { name: 'damage', label: 'Catatan kerusakan / kondisi', type: 'textarea', required: true },
  { name: 'action', label: 'Tindakan perbaikan / perawatan', type: 'textarea', required: true },
  { name: 'status', label: 'Status', type: 'select', required: true, options: ['Terjadwal', 'Dalam Perbaikan', 'Menunggu Suku Cadang', 'Selesai'].map((value) => ({ value, label: value })) }
];

const ORDER_FIELDS = [
  { name: 'orderNo', label: 'Nomor order', required: true },
  { name: 'customer', label: 'Pemesan / pelanggan', required: true },
  { name: 'program', label: 'Program keahlian', type: 'select', source: 'programs', required: true },
  { name: 'product', label: 'Produk / jasa', required: true },
  { name: 'quantity', label: 'Jumlah order', type: 'number', min: 1, max: 10000, required: true },
  { name: 'studentCount', label: 'Jumlah siswa terlibat', type: 'number', min: 0, max: 200, required: true },
  { name: 'orderDate', label: 'Tanggal order', type: 'date', required: true },
  { name: 'deadline', label: 'Target selesai', type: 'date', required: true },
  { name: 'status', label: 'Status produksi / jasa', type: 'select', required: true, options: ['Diterima', 'Desain / Pengerjaan', 'Dalam Produksi', 'Pemeriksaan Kualitas', 'Selesai', 'Ditunda'].map((value) => ({ value, label: value })) },
  { name: 'note', label: 'Catatan alur produksi / jasa', type: 'textarea' }
];

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value + 'T00:00:00');
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}

function Badge({ value }) {
  const tone = ['Baik', 'Berlaku', 'Selesai'].includes(value)
    ? 'bg-emerald-50 text-emerald-700'
    : ['Perlu Perawatan', 'Rusak Ringan', 'Perlu Pembaruan', 'Terjadwal', 'Menunggu Bendahara', 'Dalam Produksi', 'Pemeriksaan Kualitas', 'Dalam Perbaikan', 'Menunggu Suku Cadang'].includes(value)
      ? 'bg-amber-50 text-amber-800'
      : ['Rusak Berat', 'Ditolak'].includes(value)
        ? 'bg-rose-50 text-rose-700'
        : 'bg-blue-50 text-blue-700';
  return <span className={'inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold ' + tone}>{value || '—'}</span>;
}

function SortButton({ label, column, sort, onSort }) {
  const active = sort.key === column;
  const Icon = active ? (sort.direction === 'asc' ? ChevronUp : ChevronDown) : null;
  return <button type="button" onClick={() => onSort(column)} className="inline-flex items-center gap-1 whitespace-nowrap text-left hover:text-brand-700">{label}{Icon && <Icon size={13}/>}</button>;
}

function DataTable({ children, minWidth = '760px', label }) {
  return <div className="overflow-x-auto border-y border-line" role="region" aria-label={label} tabIndex={0}><table className="w-full text-left text-xs" style={{ minWidth }}>{children}</table></div>;
}

function EmptyRow({ colSpan, children }) {
  return <tr><td colSpan={colSpan} className="px-4 py-10 text-center text-xs text-muted">{children || 'Tidak ada data yang sesuai.'}</td></tr>;
}

export default function BengkelLabPage() {
  const { user } = useAuth();
  const roles = Array.isArray(user?.roles) ? user.roles : [];
  const isAdmin = roles.includes('ADMIN');
  const allowedProgramCodes = isAdmin
    ? ['RPL', 'TKR', 'TPM']
    : Array.isArray(user?.jurusanCodes)
      ? user.jurusanCodes.map((code) => String(code || '').trim().toUpperCase()).filter(Boolean)
      : [];
  const programOptions = allowedProgramCodes.map((code) => ({ value: code, label: code }));
  const defaultProgram = allowedProgramCodes[0] || '';
  const [activeSection, setActiveSection] = useState('inventaris');
  const [inventoryView, setInventoryView] = useState('assets');
  const [assets, setAssets] = useState(INITIAL_ASSETS);
  const [procurements, setProcurements] = useState(INITIAL_PROCUREMENT);
  const [sops, setSops] = useState(INITIAL_SOPS);
  const [maintenance, setMaintenance] = useState(INITIAL_MAINTENANCE);
  const [orders, setOrders] = useState(INITIAL_ORDERS);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua Status');
  const [sort, setSort] = useState({ key: 'code', direction: 'asc' });
  const [modal, setModal] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [notice, setNotice] = useState('');

  function notify(message) {
    setNotice(message);
    window.setTimeout(() => setNotice(''), 2800);
  }

  function setSection(section) {
    setActiveSection(section);
    setQuery('');
    setStatusFilter('Semua Status');
    setNotice('');
  }

  function sortRows(rows, key = sort.key) {
    const result = [...rows];
    result.sort((a, b) => {
      const left = a[key] ?? '';
      const right = b[key] ?? '';
      const compared = typeof left === 'number' && typeof right === 'number'
        ? left - right
        : String(left).localeCompare(String(right), 'id', { numeric: true, sensitivity: 'base' });
      return sort.direction === 'asc' ? compared : -compared;
    });
    return result;
  }

  function filterRows(rows, fields, statusField = 'status') {
    const term = query.toLowerCase();
    return sortRows(rows.filter((row) =>
      fields.some((field) => String(row[field] ?? '').toLowerCase().includes(term)) &&
      (statusFilter === 'Semua Status' || String(row[statusField] || '') === statusFilter)
    ));
  }

  const scopedRows = (rows) => rows.filter((row) => allowedProgramCodes.includes(String(row.program || '').trim().toUpperCase()));
  const filteredAssets = useMemo(() => filterRows(scopedRows(assets), ['code', 'item', 'category', 'room', 'condition'], 'condition'), [assets, query, statusFilter, sort, allowedProgramCodes]);
  const filteredProcurements = useMemo(() => filterRows(scopedRows(procurements), ['id', 'item', 'category', 'reason', 'unit', 'urgency']), [procurements, query, statusFilter, sort, allowedProgramCodes]);
  const filteredSops = useMemo(() => filterRows(scopedRows(sops), ['code', 'title', 'room', 'scope', 'revision', 'evidence']), [sops, query, statusFilter, sort, allowedProgramCodes]);
  const filteredMaintenance = useMemo(() => filterRows(scopedRows(maintenance), ['id', 'asset', 'maintenanceType', 'damage', 'action']), [maintenance, query, statusFilter, sort, allowedProgramCodes]);
  const filteredOrders = useMemo(() => filterRows(scopedRows(orders), ['orderNo', 'customer', 'program', 'product', 'note']), [orders, query, statusFilter, sort, allowedProgramCodes]);

  function toggleSort(key) {
    setSort((current) => ({ key, direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc' }));
  }

  function openCreate(kind) {
    setEditingId(null);
    const today = new Date().toISOString().slice(0, 10);
    const configs = {
      asset: { title: 'Tambah inventaris alat / mesin', fields: ASSET_FIELDS, record: { program: defaultProgram, code: '', item: '', category: 'Alat bengkel', quantity: 1, unit: 'Unit', room: '', condition: 'Baik', lastInspection: today } },
      procurement: { title: 'Usulkan kebutuhan alat / bahan praktik', fields: PROCUREMENT_FIELDS, record: { program: defaultProgram, item: '', category: 'Bahan habis pakai', quantity: 1, unit: '', reason: '', neededBy: today, urgency: 'Sedang' } },
      sop: { title: 'Tambah POS / dokumen K3LH', fields: SOP_FIELDS, record: { program: defaultProgram, code: '', title: '', room: '', scope: '', revision: 'Rev. 00', evidence: '', trainingDate: today, status: 'Berlaku' } },
      maintenance: { title: 'Tambah kartu perawatan / kerusakan', fields: MAINTENANCE_FIELDS, record: { program: defaultProgram, asset: '', maintenanceType: 'Preventif', lastService: today, nextService: '', damage: '', action: '', status: 'Terjadwal' } },
      order: { title: 'Catat order Unit Produksi / TeFa', fields: ORDER_FIELDS, record: { orderNo: '', customer: '', program: defaultProgram, product: '', quantity: 1, studentCount: 1, orderDate: today, deadline: '', status: 'Diterima', note: '' } }
    };
    if (configs[kind]) setModal({ kind, ...configs[kind], record: { ...configs[kind].record }, fields: configs[kind].fields });
  }

  function openEdit(kind, record) {
    setEditingId(record.id);
    const configs = {
      asset: { title: 'Edit data inventaris', fields: ASSET_FIELDS },
      procurement: { title: 'Edit usulan kebutuhan', fields: PROCUREMENT_FIELDS },
      sop: { title: 'Edit POS / dokumentasi K3LH', fields: SOP_FIELDS },
      maintenance: { title: 'Edit kartu perawatan / perbaikan', fields: MAINTENANCE_FIELDS },
      order: { title: 'Edit order produksi / jasa', fields: ORDER_FIELDS }
    };
    setModal({ kind, ...configs[kind], record: { ...record } });
  }

  async function saveModal(values) {
    const clean = { ...values };
    if (!allowedProgramCodes.includes(String(clean.program || '').trim().toUpperCase())) throw new Error('Program keahlian tidak termasuk cakupan akun Kaprog ini.');
    if (modal.kind === 'asset') {
      if (!clean.code?.trim() || !clean.item?.trim() || !clean.room?.trim() || Number(clean.quantity) < 0) throw new Error('Lengkapi kode, nama alat, lokasi, dan jumlah inventaris.');
      clean.quantity = Number(clean.quantity);
    } else if (modal.kind === 'procurement') {
      if (!clean.item?.trim() || !clean.unit?.trim() || !clean.reason?.trim() || !clean.neededBy || Number(clean.quantity) < 1) throw new Error('Lengkapi nama kebutuhan, jumlah, satuan, alasan, dan tanggal dibutuhkan.');
      clean.quantity = Number(clean.quantity);
      clean.status = editingId ? (procurements.find((item) => item.id === editingId)?.status || 'Menunggu Bendahara') : 'Menunggu Bendahara';
      clean.usageReport = editingId ? (procurements.find((item) => item.id === editingId)?.usageReport || 'Belum Ada') : 'Belum Ada';
    } else if (modal.kind === 'sop') {
      if (!clean.code?.trim() || !clean.title?.trim() || !clean.room?.trim() || !clean.scope?.trim() || !clean.evidence?.trim()) throw new Error('Lengkapi nomor, nama POS/K3LH, lokasi, prosedur, dan dokumentasi penerapan.');
    } else if (modal.kind === 'maintenance') {
      if (!clean.asset?.trim() || !clean.damage?.trim() || !clean.action?.trim() || !clean.lastService || !clean.nextService) throw new Error('Lengkapi alat/mesin, jadwal servis, kondisi kerusakan, dan tindakannya.');
    } else if (modal.kind === 'order') {
      if (!clean.orderNo?.trim() || !clean.customer?.trim() || !clean.product?.trim() || !clean.deadline || Number(clean.quantity) < 1) throw new Error('Lengkapi nomor order, pelanggan, produk/jasa, target selesai, dan jumlah.');
      clean.quantity = Number(clean.quantity);
      clean.studentCount = Number(clean.studentCount || 0);
    }

    const setters = { asset: setAssets, procurement: setProcurements, sop: setSops, maintenance: setMaintenance, order: setOrders };
    const setter = setters[modal.kind];
    if (editingId) {
      setter((current) => current.map((item) => item.id === editingId ? { ...item, ...clean } : item));
      notify(modal.kind === 'procurement' ? 'Usulan kebutuhan diperbarui pada simulasi preview.' : 'Data berhasil diperbarui pada simulasi preview.');
    } else {
      const idPrefix = { asset: 'INV', procurement: 'PB', sop: 'POS', maintenance: 'MT', order: 'UP' }[modal.kind];
      const id = idPrefix + '-' + String(Date.now()).slice(-5);
      setter((current) => [{ ...clean, id }, ...current]);
      notify(modal.kind === 'procurement' ? 'Usulan sudah masuk antrean Bendahara pada simulasi preview.' : 'Data baru ditambahkan pada simulasi preview.');
    }
    setModal(null);
    setEditingId(null);
  }

  function exportCsv(filename, rows) {
    if (!rows.length) { notify('Tidak ada data untuk diekspor.'); return; }
    const columns = Object.keys(rows[0]);
    const quote = (value) => '"' + String(value ?? '').replace(/"/g, '""') + '"';
    const csv = [columns.join(','), ...rows.map((row) => columns.map((key) => quote(row[key])).join(','))].join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
    notify('CSV dibuat dari data simulasi preview.');
  }

  function tools(placeholder, options = []) {
    return (
      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="relative min-w-0 flex-1"><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={placeholder} className="field-control min-h-10 w-full pl-9 text-xs"/></label>
        {options.length > 0 && <select aria-label="Filter status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="field-control min-h-10 sm:w-56"><option>Semua Status</option>{options.map((value) => <option key={value}>{value}</option>)}</select>}
      </div>
    );
  }

  function renderHeader(title, description, rows, filename, onAdd, addLabel) {
    return (
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div><h2 className="text-base font-bold text-ink">{title}</h2><p className="mt-1 text-xs text-muted">{description}</p></div>
        <div className="flex gap-2">
          <button type="button" onClick={() => exportCsv(filename, rows)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button>
          <button type="button" onClick={onAdd} className="button-primary min-h-10 gap-2"><Plus size={15}/>{addLabel}</button>
        </div>
      </div>
    );
  }

  function renderInventoryAssets() {
    return (
      <>
        {renderHeader('Buku Induk Inventaris Alat & Mesin', 'Catat aset praktik, jumlah, lokasi, kondisi, dan pemeriksaan terakhir.', filteredAssets, 'inventaris-bengkel-lab-preview.csv', () => openCreate('asset'), 'Tambah Inventaris')}
        {tools('Cari kode inventaris, nama alat, atau lokasi...', ['Baik', 'Perlu Perawatan', 'Rusak Ringan', 'Rusak Berat'])}
        <DataTable label="Tabel buku induk inventaris" minWidth="1080px">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">No.</th><th className="px-3 py-3"><SortButton label="Kode Inventaris" column="code" sort={sort} onSort={toggleSort}/></th><th className="px-3 py-3">Program</th><th className="px-3 py-3">Alat / Mesin</th><th className="px-3 py-3">Kategori</th><th className="px-3 py-3">Jumlah</th><th className="px-3 py-3">Lokasi</th><th className="px-3 py-3">Kondisi</th><th className="px-3 py-3">Pemeriksaan Terakhir</th><th className="px-3 py-3">Aksi</th></tr></thead>
          <tbody className="divide-y divide-line">{filteredAssets.map((item,index)=><tr key={item.id} className="hover:bg-slate-50/70"><td className="px-3 py-3 text-muted">{index+1}</td><td className="px-3 py-3 font-semibold text-ink">{item.code}</td><td className="px-3 py-3">{item.program}</td><td className="px-3 py-3">{item.item}</td><td className="px-3 py-3">{item.category}</td><td className="px-3 py-3 text-center tabular-nums">{item.quantity} {item.unit}</td><td className="px-3 py-3">{item.room}</td><td className="px-3 py-3"><Badge value={item.condition}/></td><td className="px-3 py-3 whitespace-nowrap">{formatDate(item.lastInspection)}</td><td className="px-3 py-3"><button type="button" onClick={() => openEdit('asset',item)} className="font-semibold text-brand-700 hover:underline">Edit</button></td></tr>)}{!filteredAssets.length&&<EmptyRow colSpan={10}>Inventaris tidak ditemukan.</EmptyRow>}</tbody>
        </DataTable>
      </>
    );
  }

  function renderProcurements() {
    return (
      <>
        {renderHeader('Usulan Pengadaan Alat & Bahan Praktik', 'Usulan dari Kaprog masuk ke antrean verifikasi Bendahara; status pada preview belum mengirim transaksi ke sistem keuangan.', filteredProcurements, 'usulan-pengadaan-preview.csv', () => openCreate('procurement'), 'Usulkan Kebutuhan')}
        {tools('Cari nama alat/bahan, kategori, atau alasan...', ['Menunggu Bendahara', 'Perlu Revisi', 'Disetujui', 'Ditolak'])}
        <DataTable label="Tabel usulan pengadaan bengkel dan laboratorium" minWidth="1100px">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">No.</th><th className="px-3 py-3">Program</th><th className="px-3 py-3">Kebutuhan</th><th className="px-3 py-3">Kategori</th><th className="px-3 py-3">Jumlah</th><th className="px-3 py-3">Alasan</th><th className="px-3 py-3">Dibutuhkan</th><th className="px-3 py-3">Prioritas</th><th className="px-3 py-3">Status Bendahara</th><th className="px-3 py-3">Laporan Penggunaan</th><th className="px-3 py-3">Aksi</th></tr></thead>
          <tbody className="divide-y divide-line">{filteredProcurements.map((item,index)=><tr key={item.id} className="align-top hover:bg-slate-50/70"><td className="px-3 py-3 text-muted">{index+1}</td><td className="px-3 py-3">{item.program}</td><td className="px-3 py-3 font-semibold text-ink">{item.item}</td><td className="px-3 py-3">{item.category}</td><td className="px-3 py-3 text-center">{item.quantity} {item.unit}</td><td className="max-w-[240px] whitespace-normal px-3 py-3">{item.reason}</td><td className="px-3 py-3 whitespace-nowrap">{formatDate(item.neededBy)}</td><td className="px-3 py-3">{item.urgency}</td><td className="px-3 py-3"><Badge value={item.status}/></td><td className="px-3 py-3">{item.usageReport || 'Belum Ada'}</td><td className="px-3 py-3"><button type="button" onClick={() => openEdit('procurement',item)} className="font-semibold text-brand-700 hover:underline">Edit</button></td></tr>)}{!filteredProcurements.length&&<EmptyRow colSpan={11}>Belum ada usulan pengadaan.</EmptyRow>}</tbody>
        </DataTable>
      </>
    );
  }

  function renderPosK3lh() {
    return (
      <>
        {renderHeader('Prosedur Operasi Standar (POS) & K3LH', 'Kelola prosedur penggunaan alat, tata tertib ruang praktik, dan bukti penerapan keselamatan kerja.', filteredSops, 'pos-k3lh-preview.csv', () => openCreate('sop'), 'Tambah POS / K3LH')}
        {tools('Cari nomor, prosedur, bengkel/lab, atau dokumentasi...', ['Berlaku', 'Perlu Pembaruan', 'Dalam Revisi'])}
        <DataTable label="Tabel POS dan K3LH" minWidth="1120px">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">No.</th><th className="px-3 py-3">Program</th><th className="px-3 py-3">Nomor Dokumen</th><th className="px-3 py-3">POS / K3LH</th><th className="px-3 py-3">Lokasi</th><th className="px-3 py-3">Ringkasan Prosedur</th><th className="px-3 py-3">Revisi</th><th className="px-3 py-3">Dokumentasi</th><th className="px-3 py-3">Sosialisasi Terakhir</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Aksi</th></tr></thead>
          <tbody className="divide-y divide-line">{filteredSops.map((item,index)=><tr key={item.id} className="align-top hover:bg-slate-50/70"><td className="px-3 py-3 text-muted">{index+1}</td><td className="px-3 py-3">{item.program}</td><td className="px-3 py-3">{item.code}</td><td className="px-3 py-3 font-semibold text-ink">{item.title}</td><td className="px-3 py-3">{item.room}</td><td className="max-w-[240px] whitespace-normal px-3 py-3">{item.scope}</td><td className="px-3 py-3">{item.revision}</td><td className="px-3 py-3">{item.evidence}</td><td className="px-3 py-3 whitespace-nowrap">{formatDate(item.trainingDate)}</td><td className="px-3 py-3"><Badge value={item.status}/></td><td className="px-3 py-3"><button type="button" onClick={() => openEdit('sop',item)} className="font-semibold text-brand-700 hover:underline">Edit</button></td></tr>)}{!filteredSops.length&&<EmptyRow colSpan={11}>Dokumen POS/K3LH tidak ditemukan.</EmptyRow>}</tbody>
        </DataTable>
      </>
    );
  }

  function renderMaintenance() {
    return (
      <>
        {renderHeader('Kartu Kendali Perawatan & Perbaikan', 'Catat perawatan berkala (preventif), kerusakan, tindakan perbaikan, dan jadwal servis berikutnya.', filteredMaintenance, 'maintenance-repair-preview.csv', () => openCreate('maintenance'), 'Tambah Catatan')}
        {tools('Cari alat/mesin, jenis perawatan, atau kerusakan...', ['Terjadwal', 'Dalam Perbaikan', 'Menunggu Suku Cadang', 'Selesai'])}
        <DataTable label="Tabel perawatan dan perbaikan alat" minWidth="1120px">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">No.</th><th className="px-3 py-3">Program</th><th className="px-3 py-3">Alat / Mesin</th><th className="px-3 py-3">Jenis</th><th className="px-3 py-3">Servis Terakhir</th><th className="px-3 py-3">Jadwal Berikutnya</th><th className="px-3 py-3">Kerusakan / Kondisi</th><th className="px-3 py-3">Tindakan</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Aksi</th></tr></thead>
          <tbody className="divide-y divide-line">{filteredMaintenance.map((item,index)=><tr key={item.id} className="align-top hover:bg-slate-50/70"><td className="px-3 py-3 text-muted">{index+1}</td><td className="px-3 py-3">{item.program}</td><td className="px-3 py-3 font-semibold text-ink">{item.asset}</td><td className="px-3 py-3">{item.maintenanceType}</td><td className="px-3 py-3 whitespace-nowrap">{formatDate(item.lastService)}</td><td className="px-3 py-3 whitespace-nowrap">{formatDate(item.nextService)}</td><td className="max-w-[220px] whitespace-normal px-3 py-3">{item.damage}</td><td className="max-w-[220px] whitespace-normal px-3 py-3">{item.action}</td><td className="px-3 py-3"><Badge value={item.status}/></td><td className="px-3 py-3"><button type="button" onClick={() => openEdit('maintenance',item)} className="font-semibold text-brand-700 hover:underline">Edit</button></td></tr>)}{!filteredMaintenance.length&&<EmptyRow colSpan={10}>Belum ada catatan perawatan.</EmptyRow>}</tbody>
        </DataTable>
      </>
    );
  }

  function renderProduction() {
    return (
      <>
        {renderHeader('Administrasi Unit Produksi / Teaching Factory', 'Catat alur order, produk/jasa, target penyelesaian, dan keterlibatan siswa dalam pekerjaan produksi.', filteredOrders, 'unit-produksi-tefa-preview.csv', () => openCreate('order'), 'Tambah Order')}
        {tools('Cari nomor order, pelanggan, produk, atau jurusan...', ['Diterima', 'Desain / Pengerjaan', 'Dalam Produksi', 'Pemeriksaan Kualitas', 'Selesai', 'Ditunda'])}
        <DataTable label="Tabel order unit produksi dan teaching factory" minWidth="1180px">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">No.</th><th className="px-3 py-3">Nomor Order</th><th className="px-3 py-3">Pemesan</th><th className="px-3 py-3">Program</th><th className="px-3 py-3">Produk / Jasa</th><th className="px-3 py-3">Jumlah</th><th className="px-3 py-3">Siswa Terlibat</th><th className="px-3 py-3">Tanggal Order</th><th className="px-3 py-3">Target Selesai</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Aksi</th></tr></thead>
          <tbody className="divide-y divide-line">{filteredOrders.map((item,index)=><tr key={item.id} className="align-top hover:bg-slate-50/70"><td className="px-3 py-3 text-muted">{index+1}</td><td className="px-3 py-3 font-semibold text-ink">{item.orderNo}</td><td className="px-3 py-3">{item.customer}</td><td className="px-3 py-3">{item.program}</td><td className="px-3 py-3">{item.product}<span className="block text-[10px] text-muted">{item.note}</span></td><td className="px-3 py-3 text-center">{item.quantity}</td><td className="px-3 py-3 text-center">{item.studentCount}</td><td className="px-3 py-3 whitespace-nowrap">{formatDate(item.orderDate)}</td><td className="px-3 py-3 whitespace-nowrap">{formatDate(item.deadline)}</td><td className="px-3 py-3"><Badge value={item.status}/></td><td className="px-3 py-3"><button type="button" onClick={() => openEdit('order',item)} className="font-semibold text-brand-700 hover:underline">Edit</button></td></tr>)}{!filteredOrders.length&&<EmptyRow colSpan={11}>Belum ada order unit produksi.</EmptyRow>}</tbody>
        </DataTable>
      </>
    );
  }

  if (allowedProgramCodes.length === 0) {
    return (
      <div className="mx-auto w-full max-w-3xl rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
        <h2 className="font-bold">Program Keahlian belum ditetapkan</h2>
        <p className="mt-1 leading-6">Hubungi Admin untuk menetapkan satu atau lebih program keahlian pada akun Kaprog ini. Data bengkel/lab belum ditampilkan sebelum penetapan disimpan.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div><h1 className="text-2xl font-bold tracking-tight text-ink">Pengelolaan Bengkel / Lab</h1><p className="mt-1 text-xs text-muted">Administrasi sarana praktik, keselamatan kerja, perawatan alat, dan aktivitas unit produksi jurusan.</p></div>
      </header>
      {notice && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 size={16}/>{notice}</div>}
      <div className="flex flex-wrap gap-2 border-b border-line pb-3">
        {[
          ['inventaris','Inventaris & Pengadaan',Package],
          ['pos','POS & K3LH',ShieldCheck],
          ['maintenance','Perawatan & Perbaikan',Wrench],
          ['production','Unit Produksi / TeFa',Hammer]
        ].map(([key,label,Icon])=><button key={key} type="button" onClick={()=>{setSection(key);if(key!=='inventaris')setInventoryView('assets');}} className={'inline-flex min-h-10 items-center gap-2 rounded-lg border px-3 text-xs font-semibold transition '+(activeSection===key?'border-[#D8E4FF] bg-[#EFF4FF] text-[#214BC4]':'border-line text-slate-600 hover:bg-slate-50')}><Icon size={15}/>{label}</button>)}
      </div>
      {activeSection === 'inventaris' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={()=>{setInventoryView('assets');setQuery('');setStatusFilter('Semua Status');}} className={'rounded-lg px-3 py-2 text-xs font-semibold '+(inventoryView==='assets'?'bg-slate-100 text-ink':'text-muted hover:bg-slate-50')}>Buku Induk Inventaris</button>
            <button type="button" onClick={()=>{setInventoryView('procurement');setQuery('');setStatusFilter('Semua Status');}} className={'rounded-lg px-3 py-2 text-xs font-semibold '+(inventoryView==='procurement'?'bg-slate-100 text-ink':'text-muted hover:bg-slate-50')}>Usulan Pengadaan</button>
          </div>
          {inventoryView === 'assets' ? renderInventoryAssets() : renderProcurements()}
        </div>
      )}
      {activeSection === 'pos' && <div className="space-y-4">{renderPosK3lh()}</div>}
      {activeSection === 'maintenance' && <div className="space-y-4">{renderMaintenance()}</div>}
      {activeSection === 'production' && <div className="space-y-4">{renderProduction()}</div>}
      <div className="border-t border-line pt-3 text-[10px] leading-5 text-muted">Cakupan program akun ini: {allowedProgramCodes.join(', ')}. Data masih berupa simulasi browser. Usulan pengadaan belum dikirim ke Google Sheets atau modul Bendahara.</div>
      {modal && <Modal key={modal.kind + ':' + (editingId || 'new')} title={modal.title} description="Data contoh untuk simulasi preview." fields={modal.fields} record={modal.record} choices={{ programs: programOptions }} onClose={()=>{setModal(null);setEditingId(null);}} onSubmit={saveModal} submitLabel="Simpan data"/>}
    </div>
  );
}
