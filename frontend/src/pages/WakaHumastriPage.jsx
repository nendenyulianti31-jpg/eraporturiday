import { useMemo, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import Modal from '../components/Modal.jsx';
import {
  Activity, Award, BriefcaseBusiness, Building2, CalendarDays, CheckCircle2,
  ChevronDown, ChevronUp, ClipboardCheck, ClipboardList, Download, GraduationCap,
  Handshake, MapPin, Plus, Search, Users
} from 'lucide-react';

const MODULES = [
  { id: 'pkl', title: 'Penempatan PKL', icon: BriefcaseBusiness },
  { id: 'mitra', title: 'Mitra DUDI', icon: Handshake },
  { id: 'monitoring', title: 'Monitoring PKL', icon: ClipboardCheck },
  { id: 'bkk', title: 'BKK & Tracer Study', icon: Activity },
  { id: 'program', title: 'Program Keahlian', icon: GraduationCap }
];

const INITIAL_PLACEMENTS = [
  { id: 'PKL-026-001', student: 'Muhammad Rizky', nis: '2401001', className: 'XII-RPL.1', program: 'RPL', company: 'PT Digital Solusi Nusantara', schoolMentor: 'Asep Hidayat', industryMentor: 'Rina Amelia', startDate: '2026-07-20', endDate: '2026-12-20', status: 'Selesai' },
  { id: 'PKL-026-002', student: 'Nadia Putri', nis: '2401008', className: 'XII-TKR.1', program: 'TKR', company: 'PT Sinar Otomotif', schoolMentor: 'Dedi Kurniawan', industryMentor: 'Agus Setiawan', startDate: '2026-07-20', endDate: '2026-12-20', status: 'Selesai' },
  { id: 'PKL-026-003', student: 'Fajar Ramadhan', nis: '2402012', className: 'XII-TPM.1', program: 'TPM', company: 'CV Mekanika Presisi', schoolMentor: 'Budi Santoso', industryMentor: 'Hendra Wijaya', startDate: '2026-08-03', endDate: '2026-12-30', status: 'Berjalan' },
  { id: 'PKL-026-004', student: 'Aulia Rahma', nis: '2401022', className: 'XII-RPL.1', program: 'RPL', company: 'PT Aplikasi Mandiri', schoolMentor: 'Asep Hidayat', industryMentor: 'Dewi Kartika', startDate: '2026-08-03', endDate: '2026-12-30', status: 'Perlu Penempatan Ulang' },
  { id: 'PKL-026-005', student: 'Bagas Pratama', nis: '2402018', className: 'XII-TKR.1', program: 'TKR', company: 'Bengkel Prima Motor', schoolMentor: 'Dedi Kurniawan', industryMentor: 'Yusuf Maulana', startDate: '2026-08-03', endDate: '2026-12-30', status: 'Berjalan' }
];

const INITIAL_PARTNERS = [
  { id: 'DUDI-001', name: 'PT Digital Solusi Nusantara', sector: 'Teknologi Informasi', contactPerson: 'Rina Amelia', phone: '0812-3000-1001', address: 'Cimahi', programs: 'PKL, Kunjungan Industri', mouUntil: '2027-06-30', status: 'Aktif' },
  { id: 'DUDI-002', name: 'PT Sinar Otomotif', sector: 'Otomotif', contactPerson: 'Agus Setiawan', phone: '0812-3000-1002', address: 'Bandung', programs: 'PKL, Guru Tamu', mouUntil: '2027-03-31', status: 'Aktif' },
  { id: 'DUDI-003', name: 'CV Mekanika Presisi', sector: 'Manufaktur', contactPerson: 'Hendra Wijaya', phone: '0812-3000-1003', address: 'Kabupaten Bandung Barat', programs: 'PKL, Rekrutmen', mouUntil: '2026-12-31', status: 'Perlu Perpanjangan' },
  { id: 'DUDI-004', name: 'PT Aplikasi Mandiri', sector: 'Teknologi Informasi', contactPerson: 'Dewi Kartika', phone: '0812-3000-1004', address: 'Bandung', programs: 'PKL', mouUntil: '2027-08-31', status: 'Aktif' },
  { id: 'DUDI-005', name: 'Bengkel Prima Motor', sector: 'Otomotif', contactPerson: 'Yusuf Maulana', phone: '0812-3000-1005', address: 'Cimahi', programs: 'PKL, Uji Kompetensi', mouUntil: '2026-11-30', status: 'Perlu Perpanjangan' }
];

const INITIAL_MONITORING = [
  { id: 'MON-001', date: '2026-12-18', student: 'Muhammad Rizky', className: 'XII-RPL.1', company: 'PT Digital Solusi Nusantara', logbook: 'Tervalidasi', schoolVisit: 'Sudah Dikunjungi', note: 'Progres pekerjaan sesuai rencana.' },
  { id: 'MON-002', date: '2026-12-18', student: 'Nadia Putri', className: 'XII-TKR.1', company: 'PT Sinar Otomotif', logbook: 'Menunggu Validasi', schoolVisit: 'Sudah Dikunjungi', note: 'Menunggu konfirmasi jurnal mingguan.' },
  { id: 'MON-003', date: '2026-12-17', student: 'Fajar Ramadhan', className: 'XII-TPM.1', company: 'CV Mekanika Presisi', logbook: 'Tervalidasi', schoolVisit: 'Jadwal Kunjungan', note: 'Kunjungan pembimbing dijadwalkan pekan berikutnya.' },
  { id: 'MON-004', date: '2026-12-16', student: 'Aulia Rahma', className: 'XII-RPL.1', company: 'PT Aplikasi Mandiri', logbook: 'Belum Diisi', schoolVisit: 'Perlu Tindak Lanjut', note: 'Perlu koordinasi dengan mitra terkait pembimbingan.' },
  { id: 'MON-005', date: '2026-12-15', student: 'Bagas Pratama', className: 'XII-TKR.1', company: 'Bengkel Prima Motor', logbook: 'Tervalidasi', schoolVisit: 'Sudah Dikunjungi', note: 'Keterampilan kerja berkembang dengan baik.' }
];

const INITIAL_JOBS = [
  { id: 'BKK-001', title: 'Junior Web Developer', company: 'PT Digital Solusi Nusantara', program: 'RPL', type: 'Full-time', deadline: '2027-01-15', vacancies: 3, status: 'Aktif' },
  { id: 'BKK-002', title: 'Teknisi Kendaraan Ringan', company: 'PT Sinar Otomotif', program: 'TKR', type: 'Full-time', deadline: '2027-01-20', vacancies: 4, status: 'Aktif' },
  { id: 'BKK-003', title: 'Operator Produksi CNC', company: 'CV Mekanika Presisi', program: 'TPM', type: 'Kontrak', deadline: '2027-01-10', vacancies: 2, status: 'Aktif' }
];

const INITIAL_ALUMNI = [
  { id: 'TR-001', name: 'Dian Saputra', graduationYear: '2025', program: 'RPL', status: 'Bekerja', company: 'PT Aplikasi Mandiri', followUp: 'Terhubung' },
  { id: 'TR-002', name: 'Siti Aminah', graduationYear: '2025', program: 'TKR', status: 'Wirausaha', company: 'Usaha mandiri', followUp: 'Terhubung' },
  { id: 'TR-003', name: 'Rangga Pratama', graduationYear: '2024', program: 'TPM', status: 'Melanjutkan Kuliah', company: 'Politeknik Negeri Bandung', followUp: 'Terhubung' },
  { id: 'TR-004', name: 'Nabila Putri', graduationYear: '2024', program: 'RPL', status: 'Belum Terlacak', company: '—', followUp: 'Perlu Dihubungi' }
];

const INITIAL_PROGRAMS = [
  { id: 'PROG-001', program: 'Rekayasa Perangkat Lunak', code: 'RPL', head: 'Asep Hidayat', students: 108, certification: '24 / 30', ukk: 'Dalam Persiapan', teachingFactory: 'Pengembangan aplikasi sekolah', status: 'Aktif' },
  { id: 'PROG-002', program: 'Teknik Kendaraan Ringan', code: 'TKR', head: 'Dedi Kurniawan', students: 126, certification: '18 / 28', ukk: 'Dalam Persiapan', teachingFactory: 'Servis kendaraan ringan', status: 'Aktif' },
  { id: 'PROG-003', program: 'Teknik Pemesinan', code: 'TPM', head: 'Budi Santoso', students: 96, certification: '16 / 24', ukk: 'Perlu Tindak Lanjut', teachingFactory: 'Pembuatan komponen presisi', status: 'Aktif' }
];

const PLACEMENT_FIELDS = [
  { name: 'student', label: 'Nama siswa', required: true },
  { name: 'nis', label: 'NIS', required: true },
  { name: 'className', label: 'Kelas', required: true },
  { name: 'program', label: 'Program keahlian', type: 'select', required: true, options: ['RPL', 'TKR', 'TPM'].map((value) => ({ value, label: value })) },
  { name: 'company', label: 'Mitra / tempat PKL', required: true },
  { name: 'schoolMentor', label: 'Pembimbing sekolah', required: true },
  { name: 'industryMentor', label: 'Pembimbing industri' },
  { name: 'startDate', label: 'Tanggal mulai', type: 'date', required: true },
  { name: 'endDate', label: 'Tanggal selesai', type: 'date', required: true },
  { name: 'status', label: 'Status penempatan', type: 'select', required: true, options: ['Menunggu Penempatan', 'Berjalan', 'Selesai', 'Perlu Penempatan Ulang'].map((value) => ({ value, label: value })) }
];

const PARTNER_FIELDS = [
  { name: 'name', label: 'Nama perusahaan / mitra', required: true },
  { name: 'sector', label: 'Bidang industri', required: true },
  { name: 'contactPerson', label: 'Narahubung', required: true },
  { name: 'phone', label: 'Nomor kontak', required: true },
  { name: 'address', label: 'Alamat', required: true },
  { name: 'programs', label: 'Bentuk kerja sama', required: true },
  { name: 'mouUntil', label: 'Masa berlaku kerja sama sampai', type: 'date', required: true },
  { name: 'status', label: 'Status mitra', type: 'select', required: true, options: ['Aktif', 'Perlu Perpanjangan', 'Tidak Aktif'].map((value) => ({ value, label: value })) }
];

const MONITORING_FIELDS = [
  { name: 'date', label: 'Tanggal monitoring', type: 'date', required: true },
  { name: 'student', label: 'Nama siswa', required: true },
  { name: 'className', label: 'Kelas', required: true },
  { name: 'company', label: 'Tempat PKL', required: true },
  { name: 'logbook', label: 'Status jurnal / logbook', type: 'select', required: true, options: ['Belum Diisi', 'Menunggu Validasi', 'Tervalidasi'].map((value) => ({ value, label: value })) },
  { name: 'schoolVisit', label: 'Status kunjungan sekolah', type: 'select', required: true, options: ['Belum Dijadwalkan', 'Jadwal Kunjungan', 'Sudah Dikunjungi', 'Perlu Tindak Lanjut'].map((value) => ({ value, label: value })) },
  { name: 'note', label: 'Catatan monitoring', type: 'textarea' }
];

const JOB_FIELDS = [
  { name: 'title', label: 'Posisi lowongan', required: true },
  { name: 'company', label: 'Perusahaan', required: true },
  { name: 'program', label: 'Program keahlian', type: 'select', required: true, options: ['RPL', 'TKR', 'TPM', 'Semua Program'].map((value) => ({ value, label: value })) },
  { name: 'type', label: 'Jenis pekerjaan', type: 'select', required: true, options: ['Full-time', 'Kontrak', 'Magang'].map((value) => ({ value, label: value })) },
  { name: 'deadline', label: 'Batas lamaran', type: 'date', required: true },
  { name: 'vacancies', label: 'Jumlah kebutuhan', type: 'number', min: 1, max: 500, required: true },
  { name: 'status', label: 'Status lowongan', type: 'select', required: true, options: ['Aktif', 'Ditutup'].map((value) => ({ value, label: value })) }
];

const ALUMNI_FIELDS = [
  { name: 'status', label: 'Status setelah lulus', type: 'select', required: true, options: ['Bekerja', 'Wirausaha', 'Melanjutkan Kuliah', 'Belum Terlacak'].map((value) => ({ value, label: value })) },
  { name: 'company', label: 'Tempat kerja / perguruan tinggi', required: true },
  { name: 'followUp', label: 'Status penelusuran', type: 'select', required: true, options: ['Terhubung', 'Perlu Dihubungi'].map((value) => ({ value, label: value })) }
];

const PROGRAM_FIELDS = [
  { name: 'head', label: 'Kepala program keahlian', required: true },
  { name: 'students', label: 'Jumlah siswa', type: 'number', min: 0, max: 2000, required: true },
  { name: 'certification', label: 'Progres sertifikasi (contoh: 24 / 30)', required: true },
  { name: 'ukk', label: 'Status UKK', type: 'select', required: true, options: ['Belum Dimulai', 'Dalam Persiapan', 'Berjalan', 'Selesai', 'Perlu Tindak Lanjut'].map((value) => ({ value, label: value })) },
  { name: 'teachingFactory', label: 'Program teaching factory / unggulan', required: true },
  { name: 'status', label: 'Status program', type: 'select', required: true, options: ['Aktif', 'Perlu Evaluasi', 'Tidak Aktif'].map((value) => ({ value, label: value })) }
];

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value + 'T00:00:00');
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}

function Status({ value }) {
  const tone = ['Aktif', 'Selesai', 'Tervalidasi', 'Bekerja', 'Wirausaha', 'Melanjutkan Kuliah', 'Terhubung'].includes(value)
    ? 'bg-emerald-50 text-emerald-700'
    : ['Menunggu Validasi', 'Perlu Perpanjangan', 'Jadwal Kunjungan', 'Perlu Tindak Lanjut', 'Belum Terlacak', 'Dalam Persiapan'].includes(value)
      ? 'bg-amber-50 text-amber-800'
      : ['Tidak Aktif', 'Ditutup', 'Perlu Penempatan Ulang'].includes(value)
        ? 'bg-rose-50 text-rose-700'
        : 'bg-blue-50 text-blue-700';
  return <span className={'inline-flex max-w-full rounded-full px-2.5 py-1 text-[10px] font-semibold ' + tone}>{value || '—'}</span>;
}

function SortButton({ label, column, sort, onSort }) {
  const active = sort.key === column;
  const Icon = active ? (sort.direction === 'asc' ? ChevronUp : ChevronDown) : null;
  return <button type="button" onClick={() => onSort(column)} className="inline-flex items-center gap-1 whitespace-nowrap text-left hover:text-brand-700">{label}{Icon && <Icon size={13}/>}</button>;
}

function DataTable({ children, minWidth = '760px', label }) {
  return <div className="overflow-x-auto border-y border-line" role="region" aria-label={label} tabIndex={0}><table className="w-full text-left text-xs" style={{ minWidth }}>{children}</table></div>;
}

function TableEmpty({ colSpan, children = 'Tidak ada data yang sesuai.' }) {
  return <tr><td colSpan={colSpan} className="px-4 py-10 text-center text-xs text-muted">{children}</td></tr>;
}

export default function WakaHumastriPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeModule = searchParams.get('module') || '';
  const selected = useMemo(() => MODULES.find((item) => item.id === activeModule), [activeModule]);
  const [placements, setPlacements] = useState(INITIAL_PLACEMENTS);
  const [partners, setPartners] = useState(INITIAL_PARTNERS);
  const [monitorings, setMonitorings] = useState(INITIAL_MONITORING);
  const [jobs, setJobs] = useState(INITIAL_JOBS);
  const [alumni, setAlumni] = useState(INITIAL_ALUMNI);
  const [programs, setPrograms] = useState(INITIAL_PROGRAMS);
  const [bkkTab, setBkkTab] = useState('lowongan');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua Status');
  const [sort, setSort] = useState({ key: 'startDate', direction: 'desc' });
  const [modal, setModal] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [notice, setNotice] = useState('');

  const activePlacements = placements.filter((item) => item.status === 'Berjalan').length;
  const placementFollowUp = placements.filter((item) => ['Menunggu Penempatan', 'Perlu Penempatan Ulang'].includes(item.status)).length;
  const activePartners = partners.filter((item) => item.status === 'Aktif').length;
  const partnerRenewal = partners.filter((item) => item.status === 'Perlu Perpanjangan').length;
  const activeJobs = jobs.filter((item) => item.status === 'Aktif').length;
  const tracedAlumni = alumni.filter((item) => item.followUp === 'Terhubung').length;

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
    setStatusFilter('Semua Status');
    setNotice('');
  }

  function sortRows(rows, options) {
    const result = [...rows];
    result.sort((a, b) => {
      const left = a[options.key] ?? '';
      const right = b[options.key] ?? '';
      const compared = typeof left === 'number' && typeof right === 'number'
        ? left - right
        : String(left).localeCompare(String(right), 'id', { numeric: true, sensitivity: 'base' });
      return options.direction === 'asc' ? compared : -compared;
    });
    return result;
  }

  function filterRows(rows, searchable, options = {}) {
    return sortRows(rows.filter((item) => searchable(item) && (statusFilter === 'Semua Status' || (options.status ? options.status(item) : item.status) === statusFilter)), sort);
  }

  const filteredPlacements = useMemo(() => filterRows(placements, (item) => [item.id, item.student, item.nis, item.className, item.program, item.company, item.schoolMentor].join(' ').toLowerCase().includes(query.toLowerCase())), [placements, query, statusFilter, sort]);
  const filteredPartners = useMemo(() => filterRows(partners, (item) => [item.id, item.name, item.sector, item.contactPerson, item.address, item.programs].join(' ').toLowerCase().includes(query.toLowerCase())), [partners, query, statusFilter, sort]);
  const filteredMonitorings = useMemo(() => filterRows(monitorings, (item) => [item.id, item.student, item.className, item.company, item.logbook, item.schoolVisit, item.note].join(' ').toLowerCase().includes(query.toLowerCase()), { status: (item) => item.logbook }), [monitorings, query, statusFilter, sort]);
  const filteredJobs = useMemo(() => filterRows(jobs, (item) => [item.title, item.company, item.program, item.type].join(' ').toLowerCase().includes(query.toLowerCase())), [jobs, query, statusFilter, sort]);
  const filteredAlumni = useMemo(() => filterRows(alumni, (item) => [item.id, item.name, item.program, item.graduationYear, item.company, item.status, item.followUp].join(' ').toLowerCase().includes(query.toLowerCase()), { status: (item) => item.status }), [alumni, query, statusFilter, sort]);
  const filteredPrograms = useMemo(() => filterRows(programs, (item) => [item.program, item.code, item.head, item.teachingFactory, item.ukk].join(' ').toLowerCase().includes(query.toLowerCase())), [programs, query, statusFilter, sort]);

  function toggleSort(key) {
    setSort((current) => ({ key, direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc' }));
  }

  function openCreate(kind) {
    setEditingId(null);
    const today = new Date().toISOString().slice(0, 10);
    const configs = {
      placement: { title: 'Tambah penempatan PKL', fields: PLACEMENT_FIELDS, record: { student: '', nis: '', className: '', program: 'RPL', company: '', schoolMentor: '', industryMentor: '', startDate: today, endDate: '', status: 'Menunggu Penempatan' } },
      partner: { title: 'Tambah mitra DUDI', fields: PARTNER_FIELDS, record: { name: '', sector: '', contactPerson: '', phone: '', address: '', programs: 'PKL', mouUntil: '', status: 'Aktif' } },
      monitoring: { title: 'Tambah monitoring PKL', fields: MONITORING_FIELDS, record: { date: today, student: '', className: '', company: '', logbook: 'Belum Diisi', schoolVisit: 'Belum Dijadwalkan', note: '' } },
      job: { title: 'Tambah lowongan BKK', fields: JOB_FIELDS, record: { title: '', company: '', program: 'Semua Program', type: 'Full-time', deadline: today, vacancies: 1, status: 'Aktif' } }
    };
    const config = configs[kind];
    if (config) setModal({ kind, ...config });
  }

  function openEdit(kind, record) {
    setEditingId(record.id);
    const configs = {
      placement: { title: 'Edit penempatan PKL', fields: PLACEMENT_FIELDS },
      partner: { title: 'Edit mitra DUDI', fields: PARTNER_FIELDS },
      monitoring: { title: 'Edit monitoring PKL', fields: MONITORING_FIELDS },
      job: { title: 'Edit lowongan BKK', fields: JOB_FIELDS },
      alumni: { title: 'Perbarui tracer study alumni', fields: ALUMNI_FIELDS },
      program: { title: 'Edit program keahlian', fields: PROGRAM_FIELDS }
    };
    const config = configs[kind];
    setModal({ kind, ...config, record: { ...record } });
  }

  async function saveModal(values) {
    const clean = { ...values };
    if (modal.kind === 'placement') {
      if (!clean.student?.trim() || !clean.nis?.trim() || !clean.className?.trim() || !clean.company?.trim() || !clean.schoolMentor?.trim()) throw new Error('Lengkapi identitas siswa, mitra PKL, dan pembimbing sekolah.');
      if (clean.endDate && clean.startDate && clean.endDate < clean.startDate) throw new Error('Tanggal selesai tidak boleh lebih awal dari tanggal mulai.');
      clean.student = clean.student.trim();
      clean.company = clean.company.trim();
      clean.nis = clean.nis.trim();
    } else if (modal.kind === 'partner') {
      if (!clean.name?.trim() || !clean.sector?.trim() || !clean.contactPerson?.trim() || !clean.phone?.trim() || !clean.address?.trim()) throw new Error('Lengkapi nama mitra, bidang, narahubung, kontak, dan alamat.');
      clean.name = clean.name.trim();
      clean.contactPerson = clean.contactPerson.trim();
    } else if (modal.kind === 'monitoring') {
      if (!clean.student?.trim() || !clean.company?.trim() || !clean.date) throw new Error('Lengkapi siswa, tempat PKL, dan tanggal monitoring.');
      clean.student = clean.student.trim();
      clean.company = clean.company.trim();
    } else if (modal.kind === 'job') {
      if (!clean.title?.trim() || !clean.company?.trim() || !clean.deadline || Number(clean.vacancies) < 1) throw new Error('Lengkapi posisi, perusahaan, batas lamaran, dan kebutuhan tenaga kerja.');
      clean.vacancies = Number(clean.vacancies);
    } else if (modal.kind === 'alumni') {
      if (!clean.company?.trim()) throw new Error('Tempat kerja atau perguruan tinggi wajib diisi.');
    } else if (modal.kind === 'program') {
      if (!clean.head?.trim() || !clean.teachingFactory?.trim() || !clean.certification?.trim()) throw new Error('Lengkapi kepala program, progres sertifikasi, dan program teaching factory.');
      clean.students = Number(clean.students || 0);
    }

    const setters = {
      placement: setPlacements,
      partner: setPartners,
      monitoring: setMonitorings,
      job: setJobs,
      alumni: setAlumni,
      program: setPrograms
    };
    const setter = setters[modal.kind];
    if (editingId) {
      setter((current) => current.map((item) => item.id === editingId ? { ...item, ...clean } : item));
      notify('Data diperbarui pada simulasi preview.');
    } else {
      setter((current) => [{ ...clean, id: 'SIM-' + String(Date.now()).slice(-5) }, ...current]);
      notify('Data ditambahkan pada simulasi preview.');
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

  function tableTools(placeholder, statusOptions = []) {
    return (
      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="relative min-w-0 flex-1"><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={placeholder} className="field-control min-h-10 w-full pl-9 text-xs"/></label>
        {statusOptions.length > 0 && <select aria-label="Filter status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="field-control min-h-10 sm:w-56"><option>Semua Status</option>{statusOptions.map((value) => <option key={value}>{value}</option>)}</select>}
      </div>
    );
  }

  const summaryItems = [
    ['Siswa dalam program PKL', placements.length, activePlacements + ' sedang PKL', BriefcaseBusiness, 'blue'],
    ['Mitra DUDI aktif', activePartners, partnerRenewal + ' perlu perpanjangan', Handshake, 'green'],
    ['Monitoring perlu perhatian', monitorings.filter((item) => item.logbook !== 'Tervalidasi' || item.schoolVisit === 'Perlu Tindak Lanjut').length, 'Jurnal / kunjungan', ClipboardCheck, 'amber'],
    ['Lowongan BKK aktif', activeJobs, tracedAlumni + ' alumni sudah terhubung', Award, 'violet']
  ];

  const dateFilterLabel = 'Semua Status';

  function renderDashboard() {
    return (
      <div className="space-y-5">
        <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {summaryItems.map(([label, value, hint, Icon, tone]) => {
            const toneMap = { blue: 'text-blue-700 bg-blue-50', green: 'text-emerald-700 bg-emerald-50', amber: 'text-amber-800 bg-amber-50', violet: 'text-violet-700 bg-violet-50' };
            return <div key={label} className="rounded-2xl border border-line bg-white p-4"><div className="flex items-start justify-between gap-2"><span className="text-xs text-muted">{label}</span><span className={'rounded-xl p-2 ' + toneMap[tone]}><Icon size={17}/></span></div><div className="mt-2 text-2xl font-bold tabular-nums text-ink">{value}</div><p className="mt-1 text-[10px] text-muted">{hint}</p></div>;
          })}
        </section>
        <section className="rounded-2xl border border-line bg-white">
          <div className="border-b border-line px-4 py-3"><h2 className="text-sm font-bold text-ink">Penempatan PKL yang perlu diperhatikan</h2></div>
          <DataTable label="Penempatan PKL yang perlu diperhatikan" minWidth="830px">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">Siswa</th><th className="px-3 py-3">Program</th><th className="px-3 py-3">Mitra</th><th className="px-3 py-3">Pembimbing</th><th className="px-3 py-3">Status</th></tr></thead>
            <tbody className="divide-y divide-line">
              {placements.filter((item) => ['Menunggu Penempatan', 'Perlu Penempatan Ulang'].includes(item.status)).map((item) => <tr key={item.id} className="hover:bg-slate-50/70"><td className="px-3 py-3 font-semibold text-ink">{item.student}<span className="block text-[10px] font-normal text-muted">{item.className}</span></td><td className="px-3 py-3">{item.program}</td><td className="px-3 py-3">{item.company}</td><td className="px-3 py-3">{item.schoolMentor}</td><td className="px-3 py-3"><Status value={item.status}/></td></tr>)}
              {placementFollowUp === 0 && <TableEmpty colSpan={5}>Tidak ada penempatan yang perlu ditindaklanjuti.</TableEmpty>}
            </tbody>
          </DataTable>
        </section>
        <section className="rounded-2xl border border-line bg-white">
          <div className="border-b border-line px-4 py-3"><h2 className="text-sm font-bold text-ink">Masa berlaku kerja sama mitra</h2></div>
          <DataTable label="Masa berlaku kerja sama mitra" minWidth="760px">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">Mitra DUDI</th><th className="px-3 py-3">Bidang</th><th className="px-3 py-3">Berlaku Sampai</th><th className="px-3 py-3">Status</th></tr></thead>
            <tbody className="divide-y divide-line">
              {partners.filter((item) => item.status === 'Perlu Perpanjangan').map((item) => <tr key={item.id} className="hover:bg-slate-50/70"><td className="px-3 py-3 font-semibold text-ink">{item.name}</td><td className="px-3 py-3">{item.sector}</td><td className="px-3 py-3">{formatDate(item.mouUntil)}</td><td className="px-3 py-3"><Status value={item.status}/></td></tr>)}
              {partnerRenewal === 0 && <TableEmpty colSpan={4}>Semua kerja sama mitra masih aktif.</TableEmpty>}
            </tbody>
          </DataTable>
        </section>
      </div>
    );
  }

  function renderPlacements() {
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-bold text-ink">Data Penempatan Praktik Kerja Lapangan</h2>
          <div className="flex flex-wrap gap-2"><button type="button" onClick={() => exportCsv('penempatan-pkl-preview.csv', filteredPlacements)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button><button type="button" onClick={() => openCreate('placement')} className="button-primary min-h-10 gap-2"><Plus size={15}/>Tambah Penempatan</button></div>
        </div>
        {tableTools('Cari nama siswa, NIS, kelas, atau mitra...', ['Menunggu Penempatan', 'Berjalan', 'Selesai', 'Perlu Penempatan Ulang'])}
        <DataTable label="Tabel penempatan PKL" minWidth="1260px">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">No.</th><th className="px-3 py-3"><SortButton label="Peserta Didik" column="student" sort={sort} onSort={toggleSort}/></th><th className="px-3 py-3">NIS / Kelas</th><th className="px-3 py-3">Program</th><th className="px-3 py-3">Mitra DUDI</th><th className="px-3 py-3">Pembimbing Sekolah</th><th className="px-3 py-3">Periode PKL</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Aksi</th></tr></thead>
          <tbody className="divide-y divide-line">
            {filteredPlacements.map((item, index) => <tr key={item.id} className="align-top hover:bg-slate-50/70"><td className="px-3 py-3 tabular-nums text-muted">{index+1}</td><td className="px-3 py-3 font-semibold text-ink">{item.student}</td><td className="px-3 py-3">{item.nis}<span className="block text-[10px] text-muted">{item.className}</span></td><td className="px-3 py-3">{item.program}</td><td className="px-3 py-3">{item.company}</td><td className="px-3 py-3">{item.schoolMentor}</td><td className="whitespace-nowrap px-3 py-3">{formatDate(item.startDate)} – {formatDate(item.endDate)}</td><td className="px-3 py-3"><Status value={item.status}/></td><td className="px-3 py-3"><button type="button" onClick={() => openEdit('placement',item)} className="font-semibold text-brand-700 hover:underline">Edit</button></td></tr>)}
            {!filteredPlacements.length && <TableEmpty colSpan={9}>Data penempatan PKL tidak ditemukan.</TableEmpty>}
          </tbody>
        </DataTable>
      </div>
    );
  }

  function renderPartners() {
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><h2 className="text-base font-bold text-ink">Data Mitra Dunia Usaha dan Dunia Industri</h2><div className="flex gap-2"><button type="button" onClick={() => exportCsv('mitra-dudi-preview.csv',filteredPartners)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button><button type="button" onClick={() => openCreate('partner')} className="button-primary min-h-10 gap-2"><Plus size={15}/>Tambah Mitra</button></div></div>
        {tableTools('Cari nama mitra, bidang, atau narahubung...', ['Aktif', 'Perlu Perpanjangan', 'Tidak Aktif'])}
        <DataTable label="Tabel mitra DUDI" minWidth="1160px">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">No.</th><th className="px-3 py-3"><SortButton label="Nama Mitra" column="name" sort={sort} onSort={toggleSort}/></th><th className="px-3 py-3">Bidang Industri</th><th className="px-3 py-3">Narahubung</th><th className="px-3 py-3">Kontak</th><th className="px-3 py-3">Bentuk Kerja Sama</th><th className="px-3 py-3">MoU Berlaku Sampai</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Aksi</th></tr></thead>
          <tbody className="divide-y divide-line">
            {filteredPartners.map((item,index)=><tr key={item.id} className="hover:bg-slate-50/70"><td className="px-3 py-3 text-muted">{index+1}</td><td className="px-3 py-3 font-semibold text-ink">{item.name}<span className="block text-[10px] font-normal text-muted">{item.address}</span></td><td className="px-3 py-3">{item.sector}</td><td className="px-3 py-3">{item.contactPerson}</td><td className="whitespace-nowrap px-3 py-3">{item.phone}</td><td className="px-3 py-3">{item.programs}</td><td className="whitespace-nowrap px-3 py-3">{formatDate(item.mouUntil)}</td><td className="px-3 py-3"><Status value={item.status}/></td><td className="px-3 py-3"><button type="button" onClick={()=>openEdit('partner',item)} className="font-semibold text-brand-700 hover:underline">Edit</button></td></tr>)}
            {!filteredPartners.length && <TableEmpty colSpan={9}>Mitra tidak ditemukan.</TableEmpty>}
          </tbody>
        </DataTable>
      </div>
    );
  }

  function renderMonitoring() {
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><h2 className="text-base font-bold text-ink">Monitoring Pelaksanaan PKL</h2><div className="flex gap-2"><button type="button" onClick={()=>exportCsv('monitoring-pkl-preview.csv',filteredMonitorings)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button><button type="button" onClick={()=>openCreate('monitoring')} className="button-primary min-h-10 gap-2"><Plus size={15}/>Tambah Monitoring</button></div></div>
        {tableTools('Cari nama siswa, kelas, mitra, atau catatan...', ['Belum Diisi', 'Menunggu Validasi', 'Tervalidasi'])}
        <DataTable label="Tabel monitoring PKL" minWidth="1160px">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">No.</th><th className="px-3 py-3"><SortButton label="Tanggal" column="date" sort={sort} onSort={toggleSort}/></th><th className="px-3 py-3">Peserta Didik</th><th className="px-3 py-3">Kelas</th><th className="px-3 py-3">Mitra</th><th className="px-3 py-3">Jurnal / Logbook</th><th className="px-3 py-3">Kunjungan Sekolah</th><th className="px-3 py-3">Catatan</th><th className="px-3 py-3">Aksi</th></tr></thead>
          <tbody className="divide-y divide-line">
            {filteredMonitorings.map((item,index)=><tr key={item.id} className="align-top hover:bg-slate-50/70"><td className="px-3 py-3 text-muted">{index+1}</td><td className="whitespace-nowrap px-3 py-3">{formatDate(item.date)}</td><td className="px-3 py-3 font-semibold text-ink">{item.student}</td><td className="px-3 py-3">{item.className}</td><td className="px-3 py-3">{item.company}</td><td className="px-3 py-3"><Status value={item.logbook}/></td><td className="px-3 py-3"><Status value={item.schoolVisit}/></td><td className="max-w-[220px] whitespace-normal px-3 py-3">{item.note}</td><td className="px-3 py-3"><button type="button" onClick={()=>openEdit('monitoring',item)} className="font-semibold text-brand-700 hover:underline">Edit</button></td></tr>)}
            {!filteredMonitorings.length && <TableEmpty colSpan={9}>Data monitoring tidak ditemukan.</TableEmpty>}
          </tbody>
        </DataTable>
      </div>
    );
  }

  function renderBkk() {
    const isJobs = bkkTab === 'lowongan';
    const rows = isJobs ? filteredJobs : filteredAlumni;
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-lg border border-line bg-slate-50 p-1"><button type="button" onClick={()=>{setBkkTab('lowongan');setQuery('');setStatusFilter('Semua Status');}} className={'rounded-md px-3 py-2 text-xs font-semibold '+(isJobs?'bg-white text-brand-700 shadow-sm':'text-muted')}>Lowongan Kerja</button><button type="button" onClick={()=>{setBkkTab('tracer');setQuery('');setStatusFilter('Semua Status');}} className={'rounded-md px-3 py-2 text-xs font-semibold '+(!isJobs?'bg-white text-brand-700 shadow-sm':'text-muted')}>Tracer Study Alumni</button></div>
          <button type="button" onClick={()=>exportCsv(isJobs?'lowongan-bkk-preview.csv':'tracer-study-preview.csv',rows)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button>
        </div>
        {isJobs ? (
          <>
            <div className="flex justify-end"><button type="button" onClick={()=>openCreate('job')} className="button-primary min-h-10 gap-2"><Plus size={15}/>Tambah Lowongan</button></div>
            {tableTools('Cari posisi, perusahaan, atau program...', ['Aktif', 'Ditutup'])}
            <DataTable label="Tabel lowongan BKK" minWidth="960px">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">No.</th><th className="px-3 py-3"><SortButton label="Posisi" column="title" sort={sort} onSort={toggleSort}/></th><th className="px-3 py-3">Perusahaan</th><th className="px-3 py-3">Program</th><th className="px-3 py-3">Jenis</th><th className="px-3 py-3">Batas Lamaran</th><th className="px-3 py-3">Kebutuhan</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Aksi</th></tr></thead>
              <tbody className="divide-y divide-line">{filteredJobs.map((item,index)=><tr key={item.id} className="hover:bg-slate-50/70"><td className="px-3 py-3 text-muted">{index+1}</td><td className="px-3 py-3 font-semibold text-ink">{item.title}</td><td className="px-3 py-3">{item.company}</td><td className="px-3 py-3">{item.program}</td><td className="px-3 py-3">{item.type}</td><td className="px-3 py-3">{formatDate(item.deadline)}</td><td className="px-3 py-3 text-center">{item.vacancies}</td><td className="px-3 py-3"><Status value={item.status}/></td><td className="px-3 py-3"><button type="button" onClick={()=>openEdit('job',item)} className="font-semibold text-brand-700 hover:underline">Edit</button></td></tr>)}{!filteredJobs.length&&<TableEmpty colSpan={9}>Lowongan tidak ditemukan.</TableEmpty>}</tbody>
            </DataTable>
          </>
        ) : (
          <>
            {tableTools('Cari nama alumni, jurusan, atau perusahaan...', ['Bekerja', 'Wirausaha', 'Melanjutkan Kuliah', 'Belum Terlacak'])}
            <DataTable label="Tabel tracer study alumni" minWidth="930px">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">No.</th><th className="px-3 py-3"><SortButton label="Nama Alumni" column="name" sort={sort} onSort={toggleSort}/></th><th className="px-3 py-3">Tahun Lulus</th><th className="px-3 py-3">Program</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Tempat Kerja / Studi</th><th className="px-3 py-3">Penelusuran</th><th className="px-3 py-3">Aksi</th></tr></thead>
              <tbody className="divide-y divide-line">{filteredAlumni.map((item,index)=><tr key={item.id} className="hover:bg-slate-50/70"><td className="px-3 py-3 text-muted">{index+1}</td><td className="px-3 py-3 font-semibold text-ink">{item.name}</td><td className="px-3 py-3">{item.graduationYear}</td><td className="px-3 py-3">{item.program}</td><td className="px-3 py-3"><Status value={item.status}/></td><td className="px-3 py-3">{item.company}</td><td className="px-3 py-3"><Status value={item.followUp}/></td><td className="px-3 py-3"><button type="button" onClick={()=>openEdit('alumni',item)} className="font-semibold text-brand-700 hover:underline">Perbarui</button></td></tr>)}{!filteredAlumni.length&&<TableEmpty colSpan={8}>Data alumni tidak ditemukan.</TableEmpty>}</tbody>
            </DataTable>
          </>
        )}
      </div>
    );
  }

  function renderPrograms() {
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><h2 className="text-base font-bold text-ink">Monitoring Program Keahlian</h2><button type="button" onClick={()=>exportCsv('monitoring-program-keahlian-preview.csv',filteredPrograms)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button></div>
        {tableTools('Cari program, kepala program, atau program unggulan...',['Aktif','Perlu Evaluasi','Tidak Aktif'])}
        <DataTable label="Tabel monitoring program keahlian" minWidth="1120px">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">No.</th><th className="px-3 py-3"><SortButton label="Program Keahlian" column="program" sort={sort} onSort={toggleSort}/></th><th className="px-3 py-3">Kode</th><th className="px-3 py-3">Kepala Program</th><th className="px-3 py-3">Jumlah Siswa</th><th className="px-3 py-3">Sertifikasi</th><th className="px-3 py-3">UKK</th><th className="px-3 py-3">Teaching Factory / Unggulan</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Aksi</th></tr></thead>
          <tbody className="divide-y divide-line">{filteredPrograms.map((item,index)=><tr key={item.id} className="align-top hover:bg-slate-50/70"><td className="px-3 py-3 text-muted">{index+1}</td><td className="px-3 py-3 font-semibold text-ink">{item.program}</td><td className="px-3 py-3">{item.code}</td><td className="px-3 py-3">{item.head}</td><td className="px-3 py-3 text-center tabular-nums">{item.students}</td><td className="px-3 py-3">{item.certification}</td><td className="px-3 py-3"><Status value={item.ukk}/></td><td className="max-w-[240px] whitespace-normal px-3 py-3">{item.teachingFactory}</td><td className="px-3 py-3"><Status value={item.status}/></td><td className="px-3 py-3"><button type="button" onClick={()=>openEdit('program',item)} className="font-semibold text-brand-700 hover:underline">Edit</button></td></tr>)}{!filteredPrograms.length&&<TableEmpty colSpan={10}>Program keahlian tidak ditemukan.</TableEmpty>}</tbody>
        </DataTable>
        <p className="text-[10px] text-muted">Angka peserta didik, sertifikasi, UKK, dan program unggulan adalah data contoh untuk preview. Kewenangan pembaruan data induk siswa dan aset tetap mengikuti role masing-masing.</p>
      </div>
    );
  }

  if (!selected) return <Navigate to="/dashboard" replace/>;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold tracking-tight text-ink">{selected.title}</h1>
      </header>
      {notice && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 size={16}/>{notice}</div>}
      {activeModule === 'pkl' && renderPlacements()}
      {activeModule === 'mitra' && renderPartners()}
      {activeModule === 'monitoring' && renderMonitoring()}
      {activeModule === 'bkk' && renderBkk()}
      {activeModule === 'program' && renderPrograms()}
      <div className="border-t border-line pt-3 text-[10px] leading-5 text-muted">Mode preview: data mitra, siswa, PKL, alumni, dan program keahlian pada halaman ini masih berupa simulasi browser dan belum tersimpan ke Google Sheets.</div>
      {modal && <Modal key={modal.kind + ':' + (editingId || 'new')} title={modal.title} description="Data contoh untuk simulasi preview." fields={modal.fields} record={modal.record} onClose={() => { setModal(null); setEditingId(null); }} onSubmit={saveModal} submitLabel="Simpan simulasi"/>}
    </div>
  );
}
