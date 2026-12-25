import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../AuthContext.jsx';
import { api } from '../api.js';
import { useSheetCollection } from '../utils/useSheetCollection.js';
import {
  AlertTriangle, ArrowDownToLine, ArrowUpDown, BookOpen, Building2, CheckCircle2,
  ClipboardCheck, Database, Download, GraduationCap, History, Search, ShieldCheck,
  Users, X, Save
} from 'lucide-react';
import AcademicCalendarMini from '../components/AcademicCalendarMini.jsx';

function isBrowserFile(value) { return typeof File !== 'undefined' && value instanceof File; }
function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Berkas surat permohonan gagal dibaca.'));
    reader.readAsDataURL(file);
  });
}
async function uploadMutationLetter(file, token) {
  if (!isBrowserFile(file)) throw new Error('Surat permohonan orang tua wajib diunggah.');
  if (!['application/pdf', 'image/jpeg', 'image/png'].includes(file.type)) throw new Error('Surat permohonan harus PDF, JPG, atau PNG.');
  if (file.size > 500 * 1024) throw new Error('Ukuran surat permohonan maksimal 500 KB.');
  return api.uploadStaffTuDocument(await readFileAsDataUrl(file), file.name, token);
}

const MODULES = [
  { id: 'overview', label: 'Ringkasan', icon: Building2 },
  { id: 'sekolah', label: 'Identitas Sekolah', icon: Building2 },
  { id: 'siswa', label: 'Peserta Didik', icon: GraduationCap },
  { id: 'ptk', label: 'PTK', icon: Users },
  { id: 'rombel', label: 'Rombongan Belajar', icon: Database },
  { id: 'penempatan', label: 'Penempatan Rombel', icon: GraduationCap },
  { id: 'periodik', label: 'Pembaruan Data Periodik', icon: Users },
  { id: 'mutasi', label: 'Pengajuan Mutasi', icon: ClipboardCheck },
  { id: 'pembelajaran', label: 'Pembelajaran', icon: BookOpen },
  { id: 'validasi', label: 'Validasi Data', icon: ClipboardCheck },
  { id: 'bridge', label: 'Koneksi Bridge Lokal', icon: Database },
  { id: 'sinkronisasi', label: 'Sinkronisasi', icon: ArrowDownToLine },
  { id: 'riwayat', label: 'Riwayat Aktivitas', icon: History }
];

const CONFIG = {
  sekolah: {
    title: 'Identitas Sekolah',
    key: 'id',
    columns: [
      { key: 'field', label: 'Identitas' },
      { key: 'value', label: 'Nilai di SIAKAD' },
      { key: 'target', label: 'Pemetaan Dapodik' },
      { key: 'status', label: 'Status' }
    ],
    fields: [
      { key: 'field', label: 'Identitas', required: true },
      { key: 'value', label: 'Nilai di SIAKAD' },
      { key: 'target', label: 'Nama field Dapodik' }
    ]
  },
  siswa: {
    title: 'Peserta Didik',
    key: 'id',
    columns: [
      { key: 'nis', label: 'NIS' },
      { key: 'nisn', label: 'NISN' },
      { key: 'fullName', label: 'Nama Peserta Didik' },
      { key: 'className', label: 'Rombel' },
      { key: 'source', label: 'Sumber Data' },
      { key: 'status', label: 'Status Pemetaan' }
    ],
    fields: [
      { key: 'nis', label: 'NIS', required: true },
      { key: 'nisn', label: 'NISN' },
      { key: 'fullName', label: 'Nama lengkap', required: true },
      { key: 'gender', label: 'Jenis kelamin', type: 'select', options: ['Laki-laki', 'Perempuan'] },
      { key: 'className', label: 'Rombel', required: true }
    ]
  },
  ptk: {
    title: 'PTK',
    key: 'id',
    columns: [
      { key: 'fullName', label: 'Nama PTK' },
      { key: 'identityNo', label: 'NIP / NUPTK' },
      { key: 'type', label: 'Jenis PTK' },
      { key: 'status', label: 'Status Pemetaan' }
    ],
    fields: [
      { key: 'fullName', label: 'Nama PTK', required: true },
      { key: 'identityNo', label: 'NIP / NUPTK' },
      { key: 'type', label: 'Jenis PTK', type: 'select', options: ['Guru', 'Tenaga Kependidikan'] }
    ]
  },
  rombel: {
    title: 'Rombongan Belajar',
    key: 'id',
    columns: [
      { key: 'dapodikCode', label: 'Kode Rombel Dapodik' },
      { key: 'className', label: 'Nama Rombel' },
      { key: 'grade', label: 'Tingkat' },
      { key: 'major', label: 'Program Keahlian' },
      { key: 'academicYear', label: 'Tahun Ajaran' },
      { key: 'homeroomTeacher', label: 'Wali Kelas' },
      { key: 'status', label: 'Status Pemetaan' }
    ],
    fields: [
      { key: 'dapodikCode', label: 'Kode Rombel Dapodik' },
      { key: 'className', label: 'Nama rombel', required: true },
      { key: 'grade', label: 'Tingkat', type: 'select', options: ['X', 'XI', 'XII'] },
      { key: 'major', label: 'Program Keahlian' },
      { key: 'academicYear', label: 'Tahun ajaran' },
      { key: 'homeroomTeacher', label: 'Wali kelas' }
    ]
  },
  penempatan: {
    title: 'Penempatan Rombel',
    key: 'id',
    columns: [
      { key: 'nis', label: 'NIS' }, { key: 'studentName', label: 'Nama Siswa' },
      { key: 'className', label: 'Rombel' }, { key: 'major', label: 'Program Keahlian' },
      { key: 'academicYear', label: 'Tahun Ajaran' }, { key: 'status', label: 'Status' }
    ],
    fields: [
      { key: 'studentName', label: 'Nama siswa', required: true },
      { key: 'nis', label: 'NIS', required: true },
      { key: 'className', label: 'Rombel tujuan', required: true },
      { key: 'major', label: 'Program Keahlian', required: true },
      { key: 'academicYear', label: 'Tahun ajaran', required: true },
      { key: 'placementNote', label: 'Catatan penempatan' }
    ]
  },
  periodik: {
    title: 'Pembaruan Data Periodik',
    key: 'id',
    columns: [
      { key: 'nis', label: 'NIS' }, { key: 'fullName', label: 'Nama Siswa' },
      { key: 'address', label: 'Alamat' }, { key: 'parentPhone', label: 'HP Orang Tua' },
      { key: 'assistance', label: 'PIP / KIP' }, { key: 'updatedAt', label: 'Tanggal Pembaruan' }
    ],
    fields: [
      { key: 'nis', label: 'NIS', required: true },
      { key: 'fullName', label: 'Nama siswa', required: true },
      { key: 'address', label: 'Alamat terbaru', type: 'textarea', required: true },
      { key: 'parentPhone', label: 'Nomor HP orang tua / wali' },
      { key: 'assistance', label: 'Status bantuan', required: true, options: ['Tidak menerima', 'PIP', 'KIP', 'PIP dan KIP'] },
      { key: 'height', label: 'Tinggi badan (cm)', type: 'number' },
      { key: 'weight', label: 'Berat badan (kg)', type: 'number' },
      { key: 'updatedAt', label: 'Tanggal pembaruan', type: 'date', required: true },
      { key: 'supportingFile', label: 'Dokumen pendukung (opsional)', type: 'file', accept: '.pdf,.jpg,.jpeg,.png' }
    ]
  },
  mutasi: {
    title: 'Pengajuan Mutasi',
    key: 'id',
    columns: [
      { key: 'date', label: 'Tanggal' }, { key: 'studentName', label: 'Nama Siswa' },
      { key: 'nis', label: 'NIS' }, { key: 'type', label: 'Jenis Mutasi' },
      { key: 'destination', label: 'Sekolah Tujuan / Asal' }, { key: 'status', label: 'Status Persetujuan' }
    ],
    fields: [
      { key: 'date', label: 'Tanggal pengajuan', type: 'date', required: true },
      { key: 'studentName', label: 'Nama siswa', required: true },
      { key: 'nis', label: 'NIS' },
      { key: 'className', label: 'Rombel saat ini' },
      { key: 'type', label: 'Jenis mutasi', required: true, options: ['Pindah Masuk', 'Pindah Keluar', 'Keluar / Lulus'] },
      { key: 'destination', label: 'Sekolah asal / tujuan', required: true },
      { key: 'parentName', label: 'Nama orang tua / wali', required: true },
      { key: 'reason', label: 'Alasan pengajuan', type: 'textarea', required: true },
      { key: 'parentLetter', label: 'Surat permohonan orang tua', type: 'file', accept: '.pdf,.jpg,.jpeg,.png', required: true }
    ]
  },
  pembelajaran: {
    title: 'Pembelajaran',
    key: 'id',
    columns: [
      { key: 'className', label: 'Rombel' },
      { key: 'subject', label: 'Mata Pelajaran' },
      { key: 'teacher', label: 'PTK Pengampu' },
      { key: 'hours', label: 'Jam / Minggu' },
      { key: 'status', label: 'Status Pemetaan' }
    ],
    fields: [
      { key: 'className', label: 'Rombel', required: true },
      { key: 'subject', label: 'Mata pelajaran', required: true },
      { key: 'teacher', label: 'PTK pengampu' },
      { key: 'hours', label: 'Jam per minggu', type: 'number' }
    ]
  }
};

function labelStatus(value) {
  const normalized = String(value || '').toLowerCase();
  if (normalized.includes('lengkap') || normalized === 'terisi' || normalized === 'siap') {
    return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  }
  if (normalized.includes('belum') || normalized.includes('perlu')) {
    return 'border-amber-200 bg-amber-50 text-amber-800';
  }
  if (normalized.includes('gagal') || normalized.includes('error')) {
    return 'border-rose-200 bg-rose-50 text-rose-700';
  }
  return 'border-slate-200 bg-slate-50 text-slate-600';
}

function csvCell(value) {
  return '"' + String(value ?? '').replace(/"/g, '""') + '"';
}

export default function OperatorDapodikPage() {
  const { token } = useAuth();
  const [data, setData] = useState({
    sekolah: [], siswa: [], ptk: [], rombel: [], penempatan: [],
    periodik: [], mutasi: [], pembelajaran: [], validasi: [], riwayat: []
  });
  const [snapshotLoading, setSnapshotLoading] = useState(true);
  const [snapshotError, setSnapshotError] = useState('');
  const { items: dapodikHistory, setItems: setDapodikHistory, error: historyError } = useSheetCollection('operator.dapodik.history', token);
  const { setItems: setMutationRecords, status: mutationStatus, error: mutationSaveError } = useSheetCollection('stafftu.mutations', token);
  const [mutationSaving, setMutationSaving] = useState(false);
  const [activeModule, setActiveModule] = useState('overview');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua Status');
  const [sort, setSort] = useState({ key: '', direction: 'asc' });
  const [modal, setModal] = useState(null);
  const [notice, setNotice] = useState('');
  const [bridgeHelpOpen, setBridgeHelpOpen] = useState(false);
  const [syncScope, setSyncScope] = useState(['sekolah', 'siswa', 'ptk', 'rombel', 'pembelajaran']);
  const [syncMode, setSyncMode] = useState('manual');

  useEffect(() => {
    let active = true;
    setSnapshotLoading(true);
    setSnapshotError('');
    api.operatorDapodikSnapshot(token).then((result) => {
      if (!active) return;
      setData({
        sekolah: result?.sekolah || [],
        siswa: result?.siswa || [],
        ptk: result?.ptk || [],
        rombel: result?.rombel || [],
        penempatan: result?.penempatan || [],
        periodik: result?.periodik || [],
        mutasi: result?.mutasi || [],
        pembelajaran: result?.pembelajaran || [],
        validasi: [],
        riwayat: result?.riwayat || []
      });
    }).catch((failure) => {
      if (active) setSnapshotError(failure.message || 'Data master gagal dimuat dari Google Sheets.');
    }).finally(() => {
      if (active) setSnapshotLoading(false);
    });
    return () => { active = false; };
  }, [token]);

  useEffect(() => {
    if (dapodikHistory.length) setData((current) => ({ ...current, riwayat: dapodikHistory }));
  }, [dapodikHistory]);

  const isDataModule = Boolean(CONFIG[activeModule]);
  const config = CONFIG[activeModule];
  const sourceRows = activeModule === 'validasi' ? data.validasi : activeModule === 'riwayat' ? dapodikHistory : (data[activeModule] || []);

  const filteredRows = useMemo(() => {
    let rows = [...sourceRows];
    const normalized = query.trim().toLocaleLowerCase('id-ID');
    if (normalized) {
      rows = rows.filter((row) => Object.values(row).some((value) =>
        String(value ?? '').toLocaleLowerCase('id-ID').includes(normalized)
      ));
    }
    if (statusFilter !== 'Semua Status') {
      rows = rows.filter((row) => String(row.status || row.result || '') === statusFilter);
    }
    if (sort.key) {
      rows.sort((a, b) => String(a[sort.key] ?? '').localeCompare(String(b[sort.key] ?? ''), 'id-ID', { numeric: true }) * (sort.direction === 'asc' ? 1 : -1));
    }
    return rows;
  }, [sourceRows, query, statusFilter, sort]);

  function setModule(id) {
    setActiveModule(id);
  }

  function pullStudentsFromTu() {
    setNotice('Daftar siswa sudah dibaca langsung dari master Google Sheets. Tidak diperlukan penyalinan lokal.');
  }

  function openCreate() {
    if (activeModule === 'siswa') {
      setNotice('Data identitas siswa dikelola Staf TU. Operator hanya mengambil dan memetakan data ke Dapodik.');
      return;
    }
    const record = {};
    config.fields.forEach((field) => { record[field.key] = ''; });
    setModal({ mode: 'create', record: { ...record, status: 'Belum diperiksa' } });
  }

  function openResubmit(record) {
    if (String(record.status || '').trim() !== 'Perlu Dilengkapi') return;
    setModal({ mode: 'resubmit', original: record, record: {
      date: record.date || '',
      studentName: record.studentName || record.student || '',
      nis: record.nis || '',
      className: record.className || '',
      type: record.type || '',
      destination: record.destination || '',
      parentName: record.parentName || '',
      reason: record.reason || '',
      parentLetter: null
    } });
  }

  function openEdit(record) {
    if (activeModule === 'siswa') {
      setNotice('Perubahan identitas siswa harus dilakukan Staf TU pada Data Induk Siswa.');
      return;
    }
    setModal({ mode: 'edit', record: { ...record } });
  }

  async function saveRecord(event) {
    event.preventDefault();
    if (activeModule !== 'mutasi') {
      setNotice('Data master bersifat baca-saja. Perubahan identitas dilakukan pada modul master yang berwenang.');
      setModal(null);
      return;
    }
    if (mutationSaving) return;
    setMutationSaving(true);
    let uploadedFileId = '';
    try {
      const form = modal.record;
      const isResubmission = modal.mode === 'resubmit';
      if (isResubmission && !isBrowserFile(form.parentLetter)) {
        throw new Error('Unggah surat permohonan terbaru untuk mengajukan ulang.');
      }
      const uploaded = await uploadMutationLetter(form.parentLetter, token);
      uploadedFileId = uploaded?.fileId || '';
      if (!uploadedFileId) throw new Error('Berkas berhasil dikirim tetapi ID Drive tidak diterima.');
      const now = new Date().toISOString();
      const record = {
        id: isResubmission ? modal.original.id : 'MTS-' + String(Date.now()).slice(-8),
        date: form.date,
        student: String(form.studentName || '').trim(),
        studentName: String(form.studentName || '').trim(),
        nis: String(form.nis || '').trim(),
        className: String(form.className || '').trim(),
        type: form.type,
        destination: String(form.destination || '').trim(),
        parentName: String(form.parentName || '').trim(),
        reason: String(form.reason || '').trim(),
        attachmentName: uploaded.name || form.parentLetter.name,
        attachmentDocument: { fileId: uploaded.fileId, name: uploaded.name || form.parentLetter.name, mimeType: uploaded.mimeType || form.parentLetter.type, size: uploaded.size || form.parentLetter.size, url: uploaded.url || '' },
        status: 'Menunggu Persetujuan Kepala TU',
        source: isResubmission ? modal.original.source : 'operator-dapodik',
        createdAt: isResubmission ? modal.original.createdAt : now,
        createdBy: isResubmission ? modal.original.createdBy : 'Operator Dapodik',
        ...(isResubmission ? { approvalNote: '', decidedAt: '', decidedBy: '' } : {})
      };
      const savedRecord = isResubmission ? { ...modal.original, ...record } : record;
      const result = await setMutationRecords((items) => isResubmission
        ? items.map((item) => item.id === savedRecord.id ? savedRecord : item)
        : [savedRecord, ...items]);
      if (!result?.ok) throw new Error(result?.error || 'Pengajuan mutasi gagal disimpan ke Google Sheets.');
      setData((current) => ({ ...current, mutasi: isResubmission
        ? current.mutasi.map((item) => item.id === savedRecord.id ? savedRecord : item)
        : [savedRecord, ...current.mutasi] }));
      setModal(null);
      setNotice(isResubmission
        ? 'Perbaikan mutasi berhasil dikirim ulang kepada Kepala TU. Riwayat pengajuan tetap menggunakan ID yang sama.'
        : 'Pengajuan mutasi dan surat permohonan berhasil dikirim ke Kepala TU. Master siswa tidak diubah.');
    } catch (error) {
      if (uploadedFileId) await api.deleteStaffTuDocument(uploadedFileId, token).catch(() => null);
      setNotice(error.message || 'Pengajuan mutasi gagal disimpan.');
    } finally {
      setMutationSaving(false);
    }
  }

  function updateModalField(key, value) {
    setModal((current) => ({ ...current, record: { ...current.record, [key]: value } }));
  }

  function exportCsv(rows, filename, columns) {
    if (!rows.length) {
      setNotice('Tidak ada baris untuk diekspor.');
      return;
    }
    const csv = [columns.map((column) => csvCell(column.label)).join(','), ...rows.map((row) => columns.map((column) => csvCell(row[column.key])).join(','))].join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
    setNotice('File CSV berhasil diekspor dari data Google Sheets yang sedang ditampilkan.');
  }

  async function runValidation() {
    const issues = [];
    const inspectedAt = new Date().toISOString();
    function check(module, moduleLabel, records, fields) {
      records.forEach((record) => {
        fields.forEach((field) => {
          if (!String(record[field.key] ?? '').trim()) {
            issues.push({
              id: module + '-' + record.id + '-' + field.key,
              module: moduleLabel,
              record: record.fullName || record.className || record.field || record.subject || record.id,
              field: field.label,
              issue: 'Belum diisi atau belum dipetakan',
              status: 'Perlu dilengkapi',
              result: 'Perlu dilengkapi'
            });
          }
        });
      });
    }
    check('sekolah', 'Identitas Sekolah', data.sekolah, [{ key: 'value', label: 'Nilai identitas' }, { key: 'target', label: 'Pemetaan field' }]);
    check('siswa', 'Peserta Didik', data.siswa, [{ key: 'nis', label: 'NIS' }, { key: 'nisn', label: 'NISN' }, { key: 'fullName', label: 'Nama lengkap' }, { key: 'className', label: 'Rombel' }]);
    check('ptk', 'PTK', data.ptk, [{ key: 'fullName', label: 'Nama PTK' }, { key: 'identityNo', label: 'NIP / NUPTK' }]);
    check('rombel', 'Rombongan Belajar', data.rombel, [{ key: 'className', label: 'Nama rombel' }, { key: 'dapodikCode', label: 'Kode rombel Dapodik' }, { key: 'homeroomTeacher', label: 'Wali kelas' }]);
    check('penempatan', 'Penempatan Rombel', data.penempatan, [{ key: 'nis', label: 'NIS' }, { key: 'className', label: 'Rombel tujuan' }, { key: 'major', label: 'Program Keahlian' }]);
    check('pembelajaran', 'Pembelajaran', data.pembelajaran, [{ key: 'className', label: 'Rombel' }, { key: 'subject', label: 'Mata pelajaran' }, { key: 'teacher', label: 'PTK pengampu' }, { key: 'hours', label: 'Jam per minggu' }]);

    const completedAt = new Date().toLocaleString('id-ID');
    const historyEntry = {
      id: 'check-' + Date.now(),
      date: completedAt,
      action: 'Validasi kelengkapan lokal',
      result: issues.length ? 'Perlu dilengkapi' : 'Tidak ditemukan kolom kosong',
      status: issues.length ? 'Perlu dilengkapi' : 'Lolos pemeriksaan dasar'
    };
    const stampedIssues = issues.map((issue) => ({ ...issue, checkedAt: completedAt }));
    setData((current) => ({ ...current, validasi: stampedIssues }));
    const result = await setDapodikHistory((current) => [historyEntry, ...current].slice(0, 100));
    if (!result?.ok) return;
    setActiveModule('validasi');
    setNotice('Pemeriksaan kelengkapan data SIAKAD selesai. Hasil disimpan di Google Sheets; ini bukan validasi resmi atau sinkronisasi Dapodik.');
  }

  const statusOptions = useMemo(() => {
    const values = sourceRows.map((row) => row.status || row.result).filter(Boolean);
    return ['Semua Status', ...Array.from(new Set(values))];
  }, [sourceRows]);

  const columns = activeModule === 'validasi'
    ? [
        { key: 'module', label: 'Modul' }, { key: 'record', label: 'Data' }, { key: 'field', label: 'Kolom' },
        { key: 'issue', label: 'Temuan' }, { key: 'checkedAt', label: 'Diperiksa' }, { key: 'status', label: 'Status' }
      ]
    : activeModule === 'riwayat'
      ? [
          { key: 'date', label: 'Tanggal / Waktu' }, { key: 'action', label: 'Aktivitas' },
          { key: 'result', label: 'Hasil' }, { key: 'status', label: 'Status' }
        ]
      : (config?.columns || []);

  const title = MODULES.find((module) => module.id === activeModule)?.label || 'Operator Dapodik';



  function toggleSyncScope(id) {
    setSyncScope((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-ink">Operator Dapodik</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 font-semibold text-blue-800"><Database size={13}/>Data master Google Sheets</span>
            <span className="text-muted">Bridge Dapodik resmi belum terpasang</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={runValidation} className="button-primary min-h-10 gap-2"><ShieldCheck size={15}/>Validasi Data</button>
          <button type="button" disabled title="Koneksi resmi Dapodik belum dikonfigurasi" className="button-secondary min-h-10 cursor-not-allowed gap-2 opacity-60"><Database size={15}/>Sinkronisasi Dapodik</button>
        </div>
      </header>

      {(snapshotLoading || snapshotError || historyError || mutationSaveError) && <div role={snapshotError || historyError || mutationSaveError ? 'alert' : 'status'} className={'rounded-xl border px-4 py-3 text-xs ' + (snapshotError || historyError || mutationSaveError ? 'border-rose-200 bg-rose-50 text-rose-800' : 'border-line bg-white text-muted')}>{snapshotLoading ? 'Memuat master siswa, GTK, rombel, dan pembelajaran dari Google Sheets…' : [snapshotError, historyError, mutationSaveError].filter(Boolean).join(' · ')}</div>}
      {notice && <div role="status" className="flex items-start gap-2 rounded-xl border border-line bg-white px-3 py-2.5 text-xs text-muted"><CheckCircle2 size={15} className="mt-0.5 shrink-0 text-brand-600"/><span>{notice}</span></div>}

      <nav aria-label="Modul Operator Dapodik" className="flex min-w-0 gap-1 overflow-x-auto rounded-xl border border-line bg-white p-1.5 shadow-sm">
        {MODULES.map((module) => {
          const Icon = module.icon;
          const active = activeModule === module.id;
          return (
            <button key={module.id} type="button" onClick={() => setModule(module.id)} aria-current={active ? 'page' : undefined}
              className={'inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition ' + (active ? 'bg-brand-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50 hover:text-ink')}>
              <Icon size={15}/>{module.label}
            </button>
          );
        })}
      </nav>

      {activeModule === 'overview' ? (
        <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
          <div className="space-y-4">
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              ['Peserta Didik', data.siswa.length],
              ['PTK', data.ptk.length],
              ['Rombongan Belajar', data.rombel.length],
              ['Pembelajaran', data.pembelajaran.length]
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-line bg-white p-4 shadow-sm">
                <p className="text-xs font-medium text-muted">{label}</p>
                <p className="mt-2 text-2xl font-bold tabular-nums text-ink">{value}</p>
              </div>
            ))}
          </section>
          <section className="grid gap-4 lg:grid-cols-[1.2fr_.8fr]">
            <div className="rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
              <h2 className="text-sm font-semibold text-ink">Modul Operator Dapodik</h2>
              <div className="mt-3 divide-y divide-line">
                {MODULES.filter((module) => module.id !== 'overview').map((module) => {
                  const Icon = module.icon;
                  return <button key={module.id} type="button" onClick={() => setModule(module.id)} className="flex min-h-12 w-full items-center gap-3 py-2 text-left text-sm text-ink hover:text-brand-700">
                    <Icon size={17} className="shrink-0 text-brand-700"/><span className="flex-1">{module.label}</span><span className="text-xs text-muted">Buka</span>
                  </button>;
                })}
              </div>
            </div>
            <div className="space-y-3">
              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
                <div className="flex items-center gap-2 text-amber-900"><AlertTriangle size={16}/><h2 className="text-sm font-semibold">Bridge Lokal belum terpasang</h2></div>
                <p className="mt-2 text-xs leading-5 text-amber-900">Bridge lokal belum terpasang. Data siswa, GTK, rombel, penugasan, dan penempatan pada tabel ini berasal dari master SIAKAD di Google Sheets, bukan dari server Dapodik.</p>
                <button type="button" onClick={() => setModule('bridge')} className="mt-3 text-xs font-semibold text-amber-950 underline underline-offset-2">Siapkan koneksi Bridge</button>
              </div>
              <div className="rounded-2xl border border-line bg-white p-4">
                <h2 className="text-sm font-semibold text-ink">Aktivitas terakhir</h2>
                <p className="mt-2 text-xs text-muted">{data.riwayat[0]?.date || 'Belum ada aktivitas pemeriksaan atau sinkronisasi.'}</p>
                <button type="button" onClick={() => setModule('riwayat')} className="mt-3 text-xs font-semibold text-brand-700">Lihat riwayat</button>
              </div>
            </div>
          </section>
          </div>
          <aside className="min-w-0 lg:sticky lg:top-4"><AcademicCalendarMini/></aside>
        </div>
      ) : activeModule === 'bridge' ? (
        <div className="space-y-4">
          <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
            <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <div>
                <h2 className="text-sm font-semibold text-ink">Bridge Lokal Sekolah</h2>
                <p className="mt-1 text-xs text-muted">Aplikasi penghubung di komputer operator yang mengambil data dari Dapodik lokal dan mengirimkannya ke SIAKAD melalui koneksi keluar yang aman.</p>
              </div>
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800"><AlertTriangle size={13}/>Belum terpasang</span>
            </div>
            <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
              <div className="rounded-xl border border-line bg-slate-50 p-4">
                <p className="text-xs font-semibold text-muted">Status agen lokal</p>
                <p className="mt-2 text-lg font-bold text-ink">Tidak terdeteksi</p>
                <p className="mt-1 text-xs leading-5 text-muted">Belum ada agen lokal yang terhubung. Status ini tidak melakukan pemeriksaan jaringan.</p>
              </div>
              <div className="rounded-xl border border-line bg-slate-50 p-4">
                <p className="text-xs font-semibold text-muted">Identitas perangkat</p>
                <p className="mt-2 break-all font-mono text-sm font-semibold text-ink">Belum dipasangkan</p>
                <p className="mt-1 text-xs leading-5 text-muted">ID perangkat dan kode pairing akan diterbitkan oleh backend saat layanan bridge siap.</p>
              </div>
            </div>
            <div className="border-t border-line p-4 sm:p-5">
              <h3 className="text-sm font-semibold text-ink">Alur pemasangan</h3>
              <ol className="mt-3 grid gap-3 sm:grid-cols-3">
                <li className="rounded-xl border border-line p-3"><span className="text-xs font-bold text-brand-700">01</span><p className="mt-1 text-sm font-semibold text-ink">Pasang agen</p><p className="mt-1 text-xs leading-5 text-muted">Instal aplikasi Bridge pada komputer operator yang menjalankan Dapodik.</p></li>
                <li className="rounded-xl border border-line p-3"><span className="text-xs font-bold text-brand-700">02</span><p className="mt-1 text-sm font-semibold text-ink">Pasangkan perangkat</p><p className="mt-1 text-xs leading-5 text-muted">Operator memasukkan kode pairing sekali pakai dari SIAKAD ke agen lokal.</p></li>
                <li className="rounded-xl border border-line p-3"><span className="text-xs font-bold text-brand-700">03</span><p className="mt-1 text-sm font-semibold text-ink">Uji koneksi</p><p className="mt-1 text-xs leading-5 text-muted">Agen memeriksa Web Service Dapodik lokal dan mengirim status ke SIAKAD.</p></li>
              </ol>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={() => setBridgeHelpOpen(true)} className="button-primary min-h-10 gap-2"><ShieldCheck size={15}/>Lihat persiapan koneksi</button>
                <button type="button" disabled title="Installer bridge belum dibuat" className="button-secondary min-h-10 cursor-not-allowed gap-2 opacity-60"><Download size={15}/>Unduh Bridge (belum tersedia)</button>
              </div>
            </div>
          </section>
          <section className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs leading-5 text-amber-900">
            <strong>Status integrasi:</strong> belum ada installer, service lokal, pairing, penyimpanan token, maupun komunikasi jaringan. Jangan memasukkan token Web Service Dapodik ke halaman ini.
          </section>
        </div>
      ) : activeModule === 'sinkronisasi' ? (
        <div className="space-y-4">
          <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
            <div className="border-b border-line p-4 sm:p-5">
              <h2 className="text-sm font-semibold text-ink">Pengaturan penarikan data</h2>
              <p className="mt-1 text-xs text-muted">Arah integrasi tahap awal: Dapodik lokal → Bridge Lokal → SIAKAD. Data Dapodik tidak akan diubah.</p>
            </div>
            <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
              <div>
                <label className="form-label" htmlFor="dapodik-sync-mode">Jadwal pemeriksaan</label>
                <select id="dapodik-sync-mode" value={syncMode} onChange={(event) => setSyncMode(event.target.value)} className="field-control">
                  <option value="manual">Manual oleh Operator</option>
                  <option value="daily">Otomatis setiap hari (setelah bridge aktif)</option>
                  <option value="weekly">Otomatis setiap minggu (setelah bridge aktif)</option>
                </select>
              </div>
              <div className="rounded-xl border border-line bg-slate-50 p-3">
                <p className="text-xs font-semibold text-ink">Mode integrasi</p>
                <p className="mt-1 text-sm font-semibold text-brand-700">Tarik satu arah (read-only)</p>
                <p className="mt-1 text-xs leading-5 text-muted">SIAKAD hanya membaca dan memperbarui salinan data setelah persetujuan operator.</p>
              </div>
            </div>
            <div className="border-t border-line p-4 sm:p-5">
              <h3 className="text-sm font-semibold text-ink">Pilih kelompok data</h3>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {[['sekolah','Identitas Sekolah'],['siswa','Peserta Didik'],['ptk','PTK'],['rombel','Rombongan Belajar'],['pembelajaran','Pembelajaran']].map(([id,label]) => (
                  <label key={id} className="flex min-h-11 items-center gap-3 rounded-lg border border-line px-3 py-2 text-sm text-ink">
                    <input type="checkbox" checked={syncScope.includes(id)} onChange={() => toggleSyncScope(id)} className="h-4 w-4 accent-brand-600"/>
                    {label}
                  </label>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button type="button" disabled title="Bridge Lokal belum terpasang"  className="button-primary min-h-10 gap-2 opacity-60"><ArrowDownToLine size={15}/>Jalankan sinkronisasi</button>
                <span className="text-xs text-muted">{syncScope.length} kelompok data dipilih · {syncMode === 'manual' ? 'Manual' : syncMode === 'daily' ? 'Harian' : 'Mingguan'}</span>
              </div>
            </div>
          </section>
          <section className="rounded-xl border border-line bg-slate-50 p-4 text-xs leading-5 text-muted">
            <strong className="text-ink">Alur persetujuan:</strong> tarik data → bandingkan data lama dan baru → tampilkan data baru, berubah, dan tidak cocok → Operator menyetujui → simpan ke SIAKAD → catat audit log. Tidak ada perubahan otomatis pada database Dapodik.
          </section>
        </div>
      ) : (
      <>
      <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-ink">{title}</h2>
            {activeModule === 'siswa' && <p className="mt-1 text-[11px] text-muted">Data bersumber dari Data Induk Staf TU. Operator tidak mengubah identitas siswa di halaman ini.</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            {activeModule === 'siswa' && <span className="inline-flex min-h-10 items-center rounded-lg border border-line bg-slate-50 px-3 text-xs text-muted">Sumber: master siswa Google Sheets</span>}
            <button type="button" onClick={() => exportCsv(filteredRows, 'dapodik-' + activeModule + '.csv', columns)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button>
          </div>
        </div>

        <div className="flex flex-col gap-2 border-b border-line px-4 py-3 sm:flex-row sm:items-center sm:px-5">
          <label className="relative min-w-0 flex-1">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={'Cari pada ' + title.toLocaleLowerCase('id-ID') + '...'} className="field-control min-h-10 w-full pl-9 text-xs"/>
          </label>
          <select aria-label="Filter status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="field-control min-h-10 sm:w-60">
            {statusOptions.map((status) => <option key={status}>{status}</option>)}
          </select>
        </div>

        <div className="w-full max-w-full overflow-x-auto" role="region" aria-label={'Tabel ' + title} tabIndex={0}>
          <table className="mobile-card-table w-full min-w-[760px] table-auto text-left text-xs">
            <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <tr>
                {columns.map((column) => (
                  <th key={column.key} className="whitespace-nowrap px-4 py-3">
                    <button type="button" onClick={() => setSort((current) => ({ key: column.key, direction: current.key === column.key && current.direction === 'asc' ? 'desc' : 'asc' }))} className="inline-flex items-center gap-1.5 hover:text-brand-700">
                      {column.label}<ArrowUpDown size={12}/>
                    </button>
                  </th>
                ))}
                {activeModule === 'mutasi' && <th className="whitespace-nowrap px-4 py-3">Tindakan</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filteredRows.map((row) => (
                <tr key={row.id} className="align-top transition hover:bg-slate-50/70">
                  {columns.map((column) => (
                    <td key={column.key} data-label={column.label} className="max-w-[280px] whitespace-normal break-words px-4 py-3 leading-5">
                      {column.key === 'status' || column.key === 'result'
                        ? <span className={'inline-flex rounded-full border px-2 py-1 text-[10px] font-semibold ' + labelStatus(row[column.key])}>{row[column.key] || '—'}</span>
                        : (row[column.key] || '—')}
                    </td>
                  ))}
                  {activeModule === 'mutasi' && (
                    <td data-label="Tindakan" className="whitespace-nowrap px-4 py-3">
                      {row.status === 'Perlu Dilengkapi' ? (
                        <button type="button" onClick={() => openResubmit(row)} className="button-secondary min-h-9">Perbaiki & Ajukan Ulang</button>
                      ) : <span className="text-muted">—</span>}
                    </td>
                  )}
                </tr>
              ))}
              {!filteredRows.length && <tr><td colSpan={columns.length + (activeModule === 'mutasi' ? 1 : 0)} className="px-4 py-12 text-center text-sm text-muted">{activeModule === 'validasi' ? 'Belum ada hasil. Jalankan Validasi Data untuk memeriksa kelengkapan.' : activeModule === 'riwayat' ? 'Belum ada riwayat pemeriksaan di Google Sheets.' : 'Data tidak ditemukan.'}</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-2 border-t border-line px-4 py-3 text-[11px] text-muted sm:flex-row sm:items-center sm:justify-between">
          <span>{filteredRows.length} baris ditampilkan</span>
          <span>Data baca-saja dari Google Sheets · Sinkronisasi Dapodik menunggu Bridge lokal</span>
        </div>
      </section>

      <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs leading-5 text-amber-900">
        Pemeriksaan ini hanya mengecek kelengkapan dasar data master yang tersedia di Google Sheets. Pemeriksaan ini bukan validasi resmi Dapodik; struktur field dan proses pertukaran data tetap harus dicocokkan dengan format serta mekanisme Dapodik yang berlaku sebelum integrasi produksi.
      </div>
      </>
      )}
      {bridgeHelpOpen && (
        <div className="modal-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setBridgeHelpOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="bridge-help-title" className="modal-panel modal-panel-enter !max-w-xl">
            <div className="modal-header"><h2 id="bridge-help-title" className="font-bold text-ink">Persiapan Bridge Lokal</h2><button type="button" onClick={() => setBridgeHelpOpen(false)} aria-label="Tutup" className="icon-button"><X size={17}/></button></div>
            <div className="modal-content space-y-3 text-sm leading-6 text-muted">
              <p className="font-semibold text-ink">Yang perlu disiapkan di komputer sekolah:</p>
              <ul className="list-disc space-y-1 pl-5"><li>Aplikasi Dapodik terpasang dan dapat dibuka secara lokal.</li><li>Web Service Dapodik diaktifkan oleh Operator sesuai petunjuk versi Dapodik yang digunakan.</li><li>Token Web Service disimpan hanya pada agen lokal atau secret store backend, bukan browser.</li><li>Komputer bridge memiliki koneksi internet keluar HTTPS ke SIAKAD.</li></ul>
              <p className="rounded-lg border border-line bg-slate-50 p-3 text-xs">Alamat, port, autentikasi, serta struktur endpoint akan ditentukan setelah versi Dapodik dan dokumentasi Web Service yang aktif diverifikasi. Preview ini belum mencoba koneksi apa pun.</p>
            </div>
            <div className="modal-footer"><button type="button" onClick={() => setBridgeHelpOpen(false)} className="button-primary">Mengerti</button></div>
          </section>
        </div>
      )}
      {modal && isDataModule && (
        <div className="modal-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="dapodik-modal-title" className="modal-panel modal-panel-enter !max-w-lg">
            <div className="modal-header">
              <div><h2 id="dapodik-modal-title" className="font-bold text-ink">{modal.mode === 'create' ? 'Tambah ' : modal.mode === 'resubmit' ? 'Perbaiki & Ajukan Ulang ' : 'Edit '}{config.title}</h2></div>
              <button type="button" onClick={() => setModal(null)} aria-label="Tutup" className="icon-button"><X size={17}/></button>
            </div>
            <form onSubmit={saveRecord}>
              <div className="modal-content space-y-3">
                {config.fields.map((field) => (
                  <label key={field.key} className="block">
                    <span className="form-label">{field.label}{field.required ? ' *' : ''}</span>
                    {field.type === 'file' ? (
                      <div className="space-y-1">
                        <input type="file" accept={field.accept || undefined} onChange={(event) => {
                          const file = event.target.files?.[0];
                          updateModalField(field.key, file ? (activeModule === 'mutasi' ? file : { name: file.name, size: file.size, type: file.type }) : null);
                        }} className="field-control file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-brand-700"/>
                        {modal.record[field.key]?.name && <p className="break-all text-[11px] text-muted">{modal.record[field.key].name}</p>}
                        {modal.mode === 'resubmit' && field.key === 'parentLetter' && <p className="text-[11px] text-amber-700">Surat lama tetap tersimpan. Pilih berkas terbaru untuk pengajuan ulang.</p>}
                      </div>
                    ) : field.type === 'textarea' ? (
                      <textarea rows={3} value={modal.record[field.key] || ''} onChange={(event) => updateModalField(field.key, event.target.value)} className="field-control min-h-24 resize-y" required={field.required}/>
                    ) : field.options ? (
                      <select value={modal.record[field.key] || ''} onChange={(event) => updateModalField(field.key, event.target.value)} className="field-control">
                        <option value="">Pilih {field.label.toLowerCase()}</option>
                        {field.options.map((option) => <option key={option}>{option}</option>)}
                      </select>
                    ) : (
                      <input type={field.type || 'text'} min={field.type === 'number' ? '0' : undefined} value={modal.record[field.key] ?? ''} onChange={(event) => updateModalField(field.key, event.target.value)} className="field-control" required={field.required}/>
                    )}
                  </label>
                ))}
              </div>
              <div className="modal-footer">
                <button type="button" onClick={() => setModal(null)} className="button-secondary">Batal</button>
                <button type="submit" disabled={mutationSaving || (activeModule === 'mutasi' && mutationStatus !== 'ready')} className="button-primary gap-2 disabled:cursor-wait disabled:opacity-60"><Save size={15}/>{mutationSaving ? 'Mengirim…' : activeModule === 'mutasi' && mutationStatus !== 'ready' ? 'Memuat data…' : modal.mode === 'resubmit' ? 'Kirim Ulang ke Kepala TU' : activeModule === 'mutasi' ? 'Ajukan ke Kepala TU' : 'Simpan'}</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
