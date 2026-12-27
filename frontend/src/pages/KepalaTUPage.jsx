import { useEffect, useMemo, useState } from 'react';
import ConfirmActionModal from '../components/ConfirmActionModal.jsx';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';
import { api } from '../api.js';
import { useSheetCollection } from '../utils/useSheetCollection.js';
import {
  Search, ClipboardList, CheckCircle2, Clock3, FileText, Users, ArrowLeftRight,
  Package, GraduationCap, Archive, Eye, Check, X, Download, Filter, ChevronRight, Plus, Pencil
} from 'lucide-react';

function ModalPortal({ children }) {
  return createPortal(children, document.body);
}

const LETTER_CATEGORIES = [
  { label: 'Administrasi Kesiswaan', items: [
    ['Surat SPMB', true], ['Surat Keterangan Aktif Sekolah', true], ['Surat Keterangan Berkelakuan Baik', true],
    ['Surat Teguran / Peringatan', true],
    ['Surat Keterangan Pindah Sekolah', true], ['Surat Keterangan Menerima Siswa Pindahan', true],
    ['Surat Panggilan Orang Tua / Wali', true], ['Surat Keterangan Lulus (SKL)', true],
    ['Surat Keterangan Pengganti Ijazah / Rapor Hilang atau Rusak', true],
    ['Surat Keterangan Penerima Bantuan PIP / KIP', true]
  ]},
  { label: 'Kejuruan & Hubin', items: [
    ['Surat Permohonan PKL', true], ['Surat Pengantar Penyerahan Siswa PKL', true],
    ['Surat Penarikan Siswa PKL', true], ['Surat Permohonan Kunjungan Industri', true],
    ['Surat Permohonan Guru Tamu / Penguji Eksternal UKK', true], ['Draf MoU / PKS dengan IDUKA', true]
  ]},
  { label: 'Kepegawaian (GTK)', items: [
    ['Surat Tugas', true], ['Surat Keterangan Aktif Mengajar / Bekerja', true],
    ['SK Kepala Sekolah', true], ['Surat Rekomendasi / Izin Belajar', true],
    ['Surat Keterangan Pengalaman Kerja (Paklaring)', true]
  ]},
  { label: 'Umum & Kedinasan', items: [
    ['Surat Undangan Rapat', true], ['Surat Pengantar Laporan', true],
    ['Surat Pemberitahuan / Edaran', true], ['Surat Peminjaman Tempat / Barang', true],
    ['Surat Kuasa', true]
  ]}
];

function todayDateInput() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function currentRomanMonth(value) {
  const month = Number(String(value || '').slice(5, 7)) || new Date().getMonth() + 1;
  return ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'][month - 1] || 'I';
}

const MODULES = {
  monitoring:{ title:'Monitoring Pekerjaan TU', description:'Pantau pembagian tugas, penanggung jawab, tenggat, dan penyelesaian pekerjaan.', action:'Tugaskan Pekerjaan', columns:['ID Tugas','Pekerjaan','Penanggung Jawab','Unit','Tenggat','Status'] },
  persetujuan:{ title:'Persetujuan Administrasi', description:'Periksa pengajuan administrasi sebelum diteruskan ke modul terkait.', action:'', columns:['Nomor','Pengajuan','Diajukan Oleh','Tanggal','Prioritas','Status'] },
  master:{ title:'Data Master Siswa & PTK', description:'Tinjau kelengkapan dan konsistensi data administrasi siswa serta PTK.', action:'', columns:['Nomor','Catatan Pemeriksaan','Petugas','Unit','Tanggal','Status'] },
  mutasi:{ title:'Catatan Mutasi Siswa', description:'Daftar murid baru, pindah masuk, pindah keluar, dan keluar sekolah.', action:'', columns:['Tanggal','Nama Siswa','Jenis','NIS','Kelas','Keterangan'] },
  surat:{ title:'Surat Menyurat & Disposisi', description:'Tinjau surat masuk dan keluar, lalu berikan disposisi kepada unit terkait.', action:'', columns:['Nomor Surat','Perihal','Petugas','Jenis','Tanggal','Status'] },
  arsip:{ title:'Kepegawaian & Arsip', description:'Awasi kelengkapan arsip administrasi kepegawaian dan dokumen sekolah.', action:'', columns:['Nomor','Dokumen','Petugas','Unit','Tanggal','Status'] },
  inventaris:{ title:'Inventaris & Sarpras', description:'Tinjau kondisi aset, kebutuhan pemeliharaan, dan pengajuan sarana prasarana.', action:'', columns:['Nomor','Pengajuan / Aset','Petugas','Lokasi','Tanggal','Status'] },
  ppdb:{ title:'Penerimaan Siswa Baru', description:'Tinjau kelengkapan berkas dan hasil verifikasi Staf TU sebelum surat penerimaan diterbitkan.', action:'', columns:['Nomor','Pendaftar / Proses','Petugas','Periode','Tanggal','Status'] },
  laporan:{ title:'Laporan Administrasi', description:'Rekap pekerjaan dan hasil layanan administrasi berdasarkan periode.', action:'', columns:['Kategori','Periode','Penanggung Jawab','Jumlah Catatan','Status'] }
};

function normalizeMutationType(value) {
  const raw = String(value || '').trim();
  const aliases = {
    'mutasi masuk': 'Pindah Masuk',
    'mutasi keluar': 'Pindah Keluar',
    'keluar / lulus': 'Keluar Sekolah',
    'keluar / do': 'Keluar Sekolah',
    'keluar / drop out': 'Keluar Sekolah'
  };
  return aliases[raw.toLocaleLowerCase('id-ID')] || raw;
}

function rowCells(row, module) {
  if (module === 'monitoring') return [row.id,row.title,row.owner,row.unit,row.due,row.status];
  if (module === 'persetujuan') return [row.id,row.title,row.owner,row.date,row.priority,row.status];
  if (module === 'laporan') return [row.unit,row.date,row.owner,'1 catatan',row.status];
  if (module === 'surat') return [row.number || row.id,row.title,row.owner,row.letterCategory || 'Surat',row.date,row.status];
  if (module === 'mutasi') return [row.date,row.student || row.studentName,normalizeMutationType(row.type),row.nis,row.className,row.reason];
  if (module === 'inventaris') return [row.id,row.title,row.owner,row.unit,row.date,row.status];
  if (module === 'ppdb') return [row.id,row.title,row.owner,row.unit,row.date,row.status];
  return [row.id,row.title,row.owner,row.unit,row.date,row.status];
}

const NAV = [
  ['monitoring','Monitoring Pekerjaan TU'],['persetujuan','Persetujuan Administrasi'],
  ['master','Data Master Siswa & PTK'],['mutasi','Catatan Mutasi Siswa'],['surat','Surat Menyurat & Disposisi'],
  ['arsip','Kepegawaian & Arsip'],['inventaris','Inventaris & Sarpras'],['ppdb','SPMB'],['laporan','Laporan Administrasi']
];

function Pill({ value }) {
  const tone = value?.includes('Menunggu') || value?.includes('Pending') || value === 'Perlu Dilengkapi' ? 'bg-amber-50 text-amber-700 border-amber-200'
    : value === 'Disetujui' || value === 'Selesai' ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
    : value === 'Ditolak' ? 'bg-red-50 text-red-700 border-red-200' : 'bg-slate-50 text-slate-600 border-slate-200';
  return <span className={'inline-flex rounded-full border px-2.5 py-1 text-[11px] font-semibold '+tone}>{value}</span>;
}

function exportCsv(rows) {
  const header=['ID','Judul','Penanggung Jawab','Unit','Tanggal','Tenggat','Status'];
  const body=rows.map(r=>[r.id,r.title,r.owner,r.unit,r.date,r.due,r.status]);
  const csv=[header,...body].map(row=>row.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8;'}));
  const a=document.createElement('a'); a.href=url; a.download='laporan-administrasi-kepala-tu.csv'; a.click(); URL.revokeObjectURL(url);
}

export default function KepalaTUPage() {
  const { user, token } = useAuth();
  const [masterStudents,setMasterStudents]=useState([]);
  const [masterGtk,setMasterGtk]=useState([]);
  const [masterStatus,setMasterStatus]=useState('loading');
  const [masterError,setMasterError]=useState('');
  const [params,setParams]=useSearchParams();
  useEffect(() => {
    let active = true;
    if (!token) { setMasterStatus('error'); setMasterError('Sesi login tidak tersedia.'); return () => { active = false; }; }
    setMasterStatus('loading'); setMasterError('');
    Promise.all([api.staffTuStudents(token), api.staffTuGtk(token)]).then(([studentResult, gtkResult]) => {
      if (!active) return;
      const students = (studentResult?.records || []).map((item) => ({
        ...item, id:item.studentId, module:'master', title:item.fullName || 'Siswa',
        owner:'Data Master', unit:item.className || 'Belum ditempatkan',
        date:item.updatedAt || item.createdAt || '', status:item.isActive === false ? 'Nonaktif' : 'Aktif'
      }));
      const gtk = (gtkResult?.records || []).map((item) => ({
        ...item, id:item.id || item.userId, module:'master', title:item.fullName || 'GTK',
        owner:'Data GTK', unit:item.role || (item.roles || []).join(', '),
        date:item.updatedAt || '', status:item.status || item.accountStatus || (item.isActive ? 'Aktif' : 'Nonaktif')
      }));
      setMasterStudents(students);
      setMasterGtk(gtk);
      setMasterStatus('ready');
    }).catch((error) => {
      if (!active) return;
      setMasterStudents([]); setMasterGtk([]);
      setMasterError(error.message || 'Data master gagal dimuat.');
      setMasterStatus('error');
    });
    return () => { active = false; };
  }, [token]);
  const module=params.get('module')||'';
  const { items: rows, setItems: setRows, status: rowsStatus, error: rowsError } = useSheetCollection('kepalatu.workspace', token);
  const { items: tasks, setItems: setTasks, status: tasksStatus, error: tasksError } = useSheetCollection('stafftu.tasks', token);
  const { items: mutations, error: mutationsError } = useSheetCollection('stafftu.mutations', token);
  const { items: applicants, setItems: setApplicants, error: applicantsError } = useSheetCollection('stafftu.applicants', token);
  const { items: staffLetters, error: staffLettersError } = useSheetCollection('stafftu.letters', token);
  const { items: staffAssets, error: staffAssetsError } = useSheetCollection('stafftu.assets', token);
  const { items: staffDocuments, error: staffDocumentsError } = useSheetCollection('stafftu.documents', token);
  const { items: staffAttendance, error: staffAttendanceError } = useSheetCollection('stafftu.attendance', token);
  const { items: roomBookings, setItems: setRoomBookings, error: roomBookingsError } = useSheetCollection('stafftu.roomBookings', token);
  const { items: brandingRows, error: brandingError } = useSheetCollection('kepalatu.letterBranding', token);
  const [query,setQuery]=useState('');
  const [status,setStatus]=useState('Semua');
  const [selected,setSelected]=useState(null);
  const [decisionPrompt,setDecisionPrompt]=useState(null);
  const [taskModal,setTaskModal]=useState(false);
  const [roomBookingModal,setRoomBookingModal]=useState(false);
  const [roomBookingForm,setRoomBookingForm]=useState({ id:'', date:todayDateInput(), room:'Aula', requester:'', activity:'', startTime:'', endTime:'', notes:'' });
  const [taskForm,setTaskForm]=useState({ title:'', assignee:'Staf TU', unit:'Data Master', due:'', priority:'Normal', detail:'' });
  const [letterModal,setLetterModal]=useState(false);
  const [letterCategory,setLetterCategory]=useState(LETTER_CATEGORIES[0].label);
  const [letterType,setLetterType]=useState(LETTER_CATEGORIES[0].items[0][0]);
  const [letterFields,setLetterFields]=useState({ date: todayDateInput(), recipient: '', identity: '', className: '', purpose: '', notes: '' });
  const [letterRequiresSignature,setLetterRequiresSignature]=useState(true);
  const [letterBranding,setLetterBranding]=useState({});
  const [brandingNotice,setBrandingNotice]=useState(null);
  const [brandingBusyField,setBrandingBusyField]=useState('');
  const [brandingDeleteTarget,setBrandingDeleteTarget]=useState(null);
  const [brandingDeleteBusy,setBrandingDeleteBusy]=useState(false);
  const [modalSaving,setModalSaving]=useState('');
  useEffect(() => {
    setLetterBranding(Object.fromEntries(brandingRows.map((item) => [item.field || item.id, item])));
  }, [brandingRows]);
  const [includeStamp,setIncludeStamp]=useState(false);
  const [printLetter,setPrintLetter]=useState(null);
  const current=MODULES[module];
  const legacyMutationRows = rows.filter((item)=>item.module==='persetujuan'&&item.requestType==='mutasi').map((item)=>({ ...item, module:'mutasi', source:'legacy-mutation', type:item.type||item.mutationType||'Riwayat Mutasi Lama', student:item.student||item.studentName||item.fullName||item.title||'', date:item.date||item.createdAt||'', status:'Tercatat' }));
  const mutationRows = [...mutations.map((item) => ({ ...item, module:'mutasi', source:'record', title:(item.type||'Catatan siswa')+' · '+(item.student || item.studentName || ''), owner:'Staf TU', unit:'Mutasi Siswa', date:item.date, status:'Tercatat' })), ...legacyMutationRows];
  const applicantRows = applicants.map((item) => ({ ...item, status: item.status === 'Siap Diajukan' ? 'Menunggu Persetujuan Kepala TU' : item.status, module:'ppdb', requestType:'ppdb', source:'staff-tu', title:'Verifikasi SPMB · '+(item.fullName||''), owner:'Staf TU', unit:'SPMB', date:item.date, due:item.date, priority:'Normal' }));
  const approvalRows = [...rows.filter((item)=>item.module==='persetujuan'&&item.requestType!=='mutasi'), ...applicantRows.map((item)=>({...item,module:'persetujuan'}))];
  const staffLetterRows = staffLetters.map((item) => ({ ...item, source:'staff-tu', module:'surat', title:item.title || item.letterType || item.subject || 'Surat', number:item.number || item.letterNumber || item.id, owner:item.owner || item.createdByName || 'Staf TU', unit:item.unit || item.letterCategory || 'Persuratan', date:item.date || item.createdAt || '', status:item.status || 'Draft' }));
  const staffAssetRows = staffAssets.map((item) => ({ ...item, source:'staff-tu', module:'inventaris', title:item.title || item.name || item.itemName || 'Aset', owner:item.owner || item.pic || item.createdByName || 'Staf TU', unit:item.location || item.workshop || item.room || item.category || 'Sarpras', date:item.date || item.updatedAt || item.createdAt || '', status:item.status || item.condition || 'Tercatat' }));
  const staffDocumentRows = staffDocuments.map((item) => ({ ...item, source:'staff-tu', module:'arsip', title:item.title || item.documentName || item.name || item.fileName || 'Dokumen', owner:item.owner || item.createdByName || 'Staf TU', unit:item.unit || item.category || item.documentType || 'Arsip', date:item.date || item.updatedAt || item.createdAt || '', status:item.status || (item.url || item.fileUrl ? 'Tersimpan' : 'Perlu Dilengkapi') }));
  const staffAttendanceRows = staffAttendance.map((item) => ({ ...item, source:'staff-tu', module:'laporan', title:item.title || item.activity || item.type || 'Administrasi Kehadiran', owner:item.owner || item.employeeName || item.teacherName || item.createdByName || 'Staf TU', unit:item.unit || item.category || 'Kehadiran', date:item.date || item.attendanceDate || item.createdAt || '', status:item.status || 'Tercatat' }));
  const roomBookingRows = roomBookings.map((item) => ({ ...item, source:'room-booking', module:'inventaris', title:item.title || item.activity || item.purpose || 'Peminjaman Ruangan', owner:item.owner || item.requester || item.createdByName || 'Pemohon', unit:item.room || item.location || 'Peminjaman Ruangan', date:item.date || item.startDate || item.createdAt || '', status:'Tercatat' }));
  const suratRows = [...rows.filter((item)=>item.module==='surat'), ...staffLetterRows];
  const arsipRows = [...rows.filter((item)=>item.module==='arsip'), ...staffDocumentRows];
  const inventarisRows = [...rows.filter((item)=>item.module==='inventaris'), ...staffAssetRows, ...roomBookingRows];
  const laporanRows = [...rows.filter((item)=>item.module==='laporan'), ...staffAttendanceRows];
  const masterRows = [...masterStudents, ...masterGtk];
  const activeRows = module==='monitoring' ? tasks : module==='persetujuan' ? approvalRows : module==='master' ? masterRows : module==='mutasi' ? mutationRows : module==='ppdb' ? applicantRows : module==='surat' ? suratRows : module==='arsip' ? arsipRows : module==='inventaris' ? inventarisRows : module==='laporan' ? laporanRows : rows;
  const visible=useMemo(()=>activeRows.filter(r=>(!module||r.module===module)&&[r.id,r.title,r.owner,r.assignee,r.unit,r.letterCategory,r.letterType,r.number,r.date,r.due,r.student,r.studentName,r.nis,r.className,r.destination,r.reason].join(' ').toLowerCase().includes(query.toLowerCase())&&(status==='Semua'||r.status===status)),[activeRows,module,query,status]);
  const pendingItems = [...rows.filter((row)=>row.requestType!=='mutasi'&&(String(row.status||'').includes('Menunggu')||String(row.status||'').includes('Pending')||row.status==='Perlu Dilengkapi')), ...tasks.filter((task)=>!['Selesai','Dibatalkan'].includes(task.status)), ...applicants.filter((item)=>String(item.status||'').includes('Menunggu'))];
  const pending=pendingItems.length;
  useEffect(() => {
    if (!printLetter) return undefined;
    const timer = window.setTimeout(() => window.print(), 180);
    const afterPrint = () => setPrintLetter(null);
    window.addEventListener('afterprint', afterPrint);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('afterprint', afterPrint);
    };
  }, [printLetter]);

  const updateStatus=async (id,next)=>{
    if (tasks.some((item) => item.id === id)) {
      const result = await withModalSaving('record', () => setTasks((items) => items.map((item) => item.id === id ? { ...item, status: next, updatedAt: new Date().toISOString(), lastUpdatedBy: user?.fullName || user?.username || 'Kepala TU' } : item)));
      if (!result?.ok) return;
      setSelected(null); return;
    }
    if (applicants.some((item) => item.id === id)) {
      if (['Ditolak', 'Perlu Dilengkapi'].includes(next)) {
        setDecisionPrompt({ id, next, note: '' });
        return;
      }
      const result = await withModalSaving('record', () => setApplicants((items) => items.map((item) => item.id === id ? {
        ...item, status: next, approvalNote: '',
        decidedAt: new Date().toISOString(),
        decidedBy: user?.fullName || user?.username || 'Kepala TU'
      } : item))); 
      if (!result?.ok) return;
      setSelected(null); return;
    }
    const result = await withModalSaving('record', () => setRows((items) => items.map((item) => item.id === id ? { ...item, status: next, updatedAt: new Date().toISOString() } : item)));
    if (!result?.ok) return;
    setSelected(null);
  };

  const withModalSaving = async (key, action) => {
    if (modalSaving) return null;
    setModalSaving(key);
    try { return await action(); } finally { setModalSaving(''); }
  };

  const saveApplicantDecision = async (event) => {
    event.preventDefault();
    if (!decisionPrompt || !String(decisionPrompt.note || '').trim() || modalSaving) return;
    const approvalNote = String(decisionPrompt.note).trim();
    const result = await withModalSaving('decision', () => setApplicants((items) => items.map((item) => item.id === decisionPrompt.id ? {
      ...item,
      status: decisionPrompt.next,
      approvalNote,
      decidedAt: new Date().toISOString(),
      decidedBy: user?.fullName || user?.username || 'Kepala TU'
    } : item)));
    if (!result?.ok) return;
    setDecisionPrompt(null);
    setSelected(null);
  };

  const openRoomBookingForm = (record = null) => {
    setRoomBookingForm(record ? {
      id: String(record.id || ''),
      date: String(record.date || todayDateInput()),
      room: String(record.room || 'Aula'),
      requester: String(record.requester || ''),
      activity: String(record.activity || record.title || ''),
      startTime: String(record.startTime || ''),
      endTime: String(record.endTime || ''),
      notes: String(record.notes || '')
    } : { id:'', date:todayDateInput(), room:'Aula', requester:'', activity:'', startTime:'', endTime:'', notes:'' });
    setRoomBookingModal(true);
  };

  const saveRoomBooking = async (event) => {
    event.preventDefault();
    const record = {
      ...roomBookingForm,
      id: roomBookingForm.id || 'RU-' + String(Date.now()).slice(-8),
      status: 'Tercatat',
      createdByName: user?.fullName || user?.username || 'Kepala TU'
    };
    if (modalSaving) return;
    const result = await withModalSaving('room', () => setRoomBookings((items) => roomBookingForm.id
      ? items.map((item) => String(item.id) === String(roomBookingForm.id) ? { ...item, ...record } : item)
      : [record, ...items]));
    if (!result?.ok) return;
    setRoomBookingModal(false);
    setSelected({ ...record, source:'room-booking', module:'inventaris', title:record.activity, owner:record.requester, unit:record.room, date:record.date });
  };

  const openTaskComposer = () => {
    setTaskForm({ title:'', assignee:'Staf TU', unit:'Data Master', due:'', priority:'Normal', detail:'' });
    setTaskModal(true);
  };

  const saveTask = async (event) => {
    event.preventDefault();
    if (!taskForm.title.trim() || !taskForm.assignee.trim() || !taskForm.due) return;
    const record = {
      ...taskForm,
      id: 'TUG-' + String(Date.now()).slice(-7),
      module: 'monitoring',
      owner: taskForm.assignee,
      date: new Date().toISOString().slice(0,10),
      status: 'Ditugaskan',
      assignedBy: 'Kepala TU',
      createdAt: new Date().toISOString()
    };
    if (modalSaving) return;
    const result = await withModalSaving('task', () => setTasks([record, ...tasks]));
    if (!result?.ok) return;
    setTaskModal(false);
    setSelected(record);
  };
  const open=(key)=>{setQuery('');setStatus('Semua');setParams(key?{module:key}:{});};
  const saveBrandingAsset = (field, file) => {
    if (!file) return;
    setBrandingNotice(null);
    if (!['image/png','image/jpeg','image/webp'].includes(file.type)) {
      setBrandingNotice({ type: 'error', message: 'Gunakan file gambar PNG, JPG, atau WebP.' });
      return;
    }
    if (file.size > 600 * 1024) {
      setBrandingNotice({ type: 'error', message: 'Ukuran gambar maksimal 600 KB.' });
      return;
    }
    setBrandingBusyField(field);
    const reader = new FileReader();
    reader.onerror = () => {
      setBrandingBusyField('');
      setBrandingNotice({ type: 'error', message: 'Berkas gambar gagal dibaca.' });
    };
    reader.onload = async () => {
      try {
        const previousFileId = letterBranding[field]?.fileId || '';
        const saved = await api.uploadKepalaTULetterBranding(field, String(reader.result || ''), file.name, previousFileId, token);
        setLetterBranding((current) => ({ ...current, [field]: saved }));
        setBrandingNotice({ type: 'success', message: 'Gambar berhasil disimpan.' });
      } catch (error) {
        setBrandingNotice({ type: 'error', message: error.message || 'Gambar gagal disimpan ke penyimpanan.' });
      } finally {
        setBrandingBusyField('');
      }
    };
    reader.readAsDataURL(file);
  };
  const removeBrandingAsset = (field) => {
    if (!letterBranding[field]) return;
    setBrandingNotice(null);
    setBrandingDeleteTarget({ field, label: field === 'letterhead' ? 'Kop Surat' : field === 'principalSignature' ? 'Tanda Tangan Kepala Sekolah' : 'Cap Sekolah' });
  };
  const confirmRemoveBrandingAsset = async () => {
    if (!brandingDeleteTarget || brandingDeleteBusy) return;
    setBrandingDeleteBusy(true);
    try {
      await api.deleteKepalaTULetterBranding(brandingDeleteTarget.field, token);
      setLetterBranding((current) => ({ ...current, [brandingDeleteTarget.field]: null }));
      setBrandingDeleteTarget(null);
      setBrandingNotice({ type: 'success', message: 'Gambar berhasil dihapus.' });
    } catch (error) {
      setBrandingNotice({ type: 'error', message: error.message || 'Gambar gagal dihapus dari penyimpanan.' });
    } finally {
      setBrandingDeleteBusy(false);
    }
  };
  const openLetterComposer = () => {
    const category = LETTER_CATEGORIES.find((item) => item.label === letterCategory) || LETTER_CATEGORIES[0];
    const template = category.items.find((item) => item[0] === letterType) || category.items[0];
    setLetterRequiresSignature(Boolean(template[1]));
    setLetterFields({ date: todayDateInput(), recipient: '', identity: '', className: '', purpose: '', notes: '' });
    setIncludeStamp(false);
    setLetterModal(true);
  };
  const saveLetter = async (event) => {
    event.preventDefault();
    const category = LETTER_CATEGORIES.find((item) => item.label === letterCategory) || LETTER_CATEGORIES[0];
    const template = category.items.find((item) => item[0] === letterType) || category.items[0];
    if (!letterFields.recipient.trim()) return;
    const year = String(letterFields.date || todayDateInput()).slice(0,4);
    const count = [...rows, ...staffLetters].filter((item) => (item.module === 'surat' || item.letterType || item.letterCategory) && String(item.date || item.createdAt || '').startsWith(year)).length + 1;
    const number = '421.5/' + String(count).padStart(3,'0') + '/SMK-TH/' + currentRomanMonth(letterFields.date) + '/' + year;
    const record = {
      id: 'SUR-' + Date.now(), module: 'surat', title: letterType, letterType,
      letterCategory, number, owner: 'Kepala TU', unit: letterCategory,
      date: letterFields.date, due: letterFields.date, priority: 'Normal',
      status: 'Draft', requiresPrincipalSignature: Boolean(template[1]),
      recipient: letterFields.recipient, identity: letterFields.identity, className: letterFields.className,
      purpose: letterFields.purpose, notes: letterFields.notes,
      stampEnabled: Boolean(includeStamp && letterBranding.schoolStamp?.url),
      detail: [letterFields.recipient,letterFields.identity,letterFields.className,letterFields.purpose,letterFields.notes].filter(Boolean).join(' · ')
    };
    if (modalSaving) return;
    const result = await withModalSaving('letter', () => setRows((currentRows) => [record, ...currentRows]));
    if (!result?.ok) return;
    setLetterModal(false);
    setSelected(record);
  };
  const hasOpenModal = Boolean(taskModal || roomBookingModal || letterModal || selected || decisionPrompt);
  useEffect(() => {
    if (!hasOpenModal) return undefined;
    const previousFocus = document.activeElement;

    const getTopModal = () => {
      const panels = [...document.querySelectorAll('.modal-panel.modal-panel-enter')];
      return panels[panels.length - 1] || null;
    };
    const getFocusableItems = (panel) => {
      if (!panel) return [];
      return [...panel.querySelectorAll(
        'a[href], area[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
      )].filter((item) =>
        item.getAttribute('aria-hidden') !== 'true' &&
        !item.closest('[aria-hidden="true"], [inert]') &&
        item.getAttribute('tabindex') !== '-1' &&
        !item.hasAttribute('disabled') &&
        item.getClientRects().length > 0
      );
    };

    const focusTopModal = () => {
      const panel = getTopModal();
      const target = panel?.querySelector('[autofocus]') || getFocusableItems(panel)[0] || panel;
      target?.focus();
    };
    const frame = window.requestAnimationFrame(focusTopModal);

    const onKeyDown = (event) => {
      const panel = getTopModal();
      if (event.key === 'Escape') {
        event.preventDefault();
        if (modalSaving) return;
        if (decisionPrompt) setDecisionPrompt(null);
        else if (taskModal) setTaskModal(false);
        else if (roomBookingModal) setRoomBookingModal(false);
        else if (letterModal) setLetterModal(false);
        else if (selected) setSelected(null);
        return;
      }
      if (event.key !== 'Tab' || !panel) return;

      const items = getFocusableItems(panel);
      if (!items.length) {
        event.preventDefault();
        panel.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const activeIsInside = panel.contains(document.activeElement);

      if (!activeIsInside) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('keydown', onKeyDown);
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, [hasOpenModal, taskModal, roomBookingModal, letterModal, selected?.id, decisionPrompt?.id, modalSaving]);

  const title=current?.title||'Ringkasan Kepala TU';

  return <div className="mx-auto w-full max-w-7xl space-y-5">
    <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div><p className="text-xs font-semibold text-brand-700">KEPALA TATA USAHA</p><h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">{title}</h1></div>
      <div className="flex flex-wrap gap-2">{module==='monitoring'&&<button onClick={openTaskComposer} className="button-primary min-h-10 gap-2"><Plus size={15}/>Tugaskan Pekerjaan</button>}{module==='surat'&&<button onClick={openLetterComposer} className="button-primary min-h-10 gap-2"><FileText size={15}/>Buat Surat</button>}</div>
    </header>
    
     {[rowsError,tasksError,mutationsError,applicantsError,staffLettersError,staffAssetsError,staffDocumentsError,staffAttendanceError,roomBookingsError,brandingError].filter(Boolean).length>0&&<div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">{[rowsError,tasksError,mutationsError,applicantsError,staffLettersError,staffAssetsError,staffDocumentsError,staffAttendanceError,roomBookingsError,brandingError].filter(Boolean).join(' · ')}</div>}
     {brandingNotice&&<div role={brandingNotice.type==='error'?'alert':'status'} className={'rounded-xl border px-4 py-3 text-xs '+(brandingNotice.type==='error'?'border-rose-200 bg-rose-50 text-rose-800':'border-emerald-200 bg-emerald-50 text-emerald-800')}>{brandingNotice.message}</div>}
    {!current ? <div className="space-y-5">
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-line bg-white p-4"><p className="text-xs text-muted">Total pekerjaan</p><p className="mt-2 text-2xl font-bold tabular-nums">{rows.length + tasks.length}</p></div>
        <div className="rounded-2xl border border-line bg-white p-4"><p className="text-xs text-muted">Menunggu tindak lanjut</p><p className="mt-2 text-2xl font-bold tabular-nums">{pending}</p></div>
        <div className="rounded-2xl border border-line bg-white p-4"><p className="text-xs text-muted">Staf terlibat</p><p className="mt-2 text-2xl font-bold tabular-nums">{new Set([...rows.map(r=>r.owner), ...tasks.map((task)=>task.assignee)]).size}</p></div>
        <div className="rounded-2xl border border-line bg-white p-4"><p className="text-xs text-muted">Selesai / disetujui</p><p className="mt-2 text-2xl font-bold tabular-nums">{rows.filter(r=>['Selesai','Disetujui'].includes(r.status)).length + tasks.filter((task)=>task.status==='Selesai').length}</p></div>
      </section>
      <section className="rounded-2xl border border-line bg-white p-4">
        <div className="mb-3 flex items-center justify-between gap-2"><div><h2 className="text-sm font-bold text-ink">Perlu ditindaklanjuti</h2></div><Pill value={pending+' menunggu'}/></div>
        <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm"><thead className="bg-slate-50 text-[11px] uppercase text-muted"><tr>{['ID','Pekerjaan','Penanggung Jawab','Tenggat','Status','Aksi'].map(x=><th key={x} className="px-3 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{pendingItems.map(r=><tr key={r.id}><td className="px-3 py-3 text-xs font-semibold">{r.id}</td><td className="px-3 py-3 font-medium">{r.title}</td><td className="px-3 py-3">{r.owner}</td><td className="px-3 py-3 whitespace-nowrap">{r.due}</td><td className="px-3 py-3"><Pill value={r.status}/></td><td className="px-3 py-3"><button onClick={()=>setSelected(r)} className="icon-button" title="Tinjau"><Eye size={16}/></button></td></tr>)}</tbody></table></div>
      </section>

    </div> : <section className="rounded-2xl border border-line bg-white p-4">
      {module==='surat'&&<section className="mb-4 rounded-xl border border-line bg-white p-4">
        <div className="mb-3"><h2 className="text-sm font-bold text-ink">Pengaturan Kop & Atribut Surat</h2><p className="mt-1 text-xs text-muted">Unggah gambar yang akan digunakan pada hasil cetak surat. Format PNG, JPG, atau WebP, maksimal 600 KB per gambar.</p></div>
        <div className="grid gap-4 md:grid-cols-3">
          {[[ 'letterhead', 'Kop Surat', 'Gambar kop lengkap sekolah' ],[ 'principalSignature', 'Tanda Tangan Kepala Sekolah', 'Ditampilkan setelah surat disahkan' ],[ 'schoolStamp', 'Cap Sekolah', 'Opsional, dapat dipilih per surat' ]].map(([field,label,hint])=><div key={field} className="min-w-0 rounded-xl border border-line p-3">
            <div className="text-sm font-semibold text-ink">{label}</div><p className="mt-1 min-h-8 text-[11px] text-muted">{hint}</p>
            {letterBranding[field]?.url?<div className="mt-2 flex min-h-24 items-center justify-center rounded-lg bg-slate-50 p-2"><img src={letterBranding[field].url} alt={label} className="max-h-24 max-w-full object-contain"/></div>:<div className="mt-2 flex min-h-24 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 text-xs text-muted">Belum diunggah</div>}
            {letterBranding[field]?.name&&<p className="mt-2 truncate text-[11px] text-muted" title={letterBranding[field].name}>{letterBranding[field].name}</p>}
            <input type="file" accept="image/png,image/jpeg,image/webp" disabled={Boolean(brandingBusyField)} onChange={(event)=>{saveBrandingAsset(field,event.target.files?.[0]);event.target.value='';}} className="mt-3 block w-full text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:font-semibold file:text-brand-700" aria-label={'Unggah '+label}/>{brandingBusyField===field&&<p className="mt-1 text-[11px] text-brand-700">Menyimpan gambar…</p>}
            {letterBranding[field]?.url&&<button type="button" onClick={()=>removeBrandingAsset(field)} className="mt-2 text-xs font-semibold text-red-600">Hapus gambar</button>}
          </div>)}
        </div>
      </section>}
      {module==='surat'&&<div className="mb-4 rounded-xl border border-line bg-slate-50/70 p-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-sm font-semibold text-ink">Katalog Template Surat</h2><p className="mt-1 text-xs text-muted">24 jenis surat, dikelompokkan dalam empat kategori.</p></div><span className="text-xs font-semibold text-brand-700">{LETTER_CATEGORIES.length} kategori · {LETTER_CATEGORIES.reduce((total,item)=>total+item.items.length,0)} template</span></div>
        <div className="mt-3 flex flex-wrap gap-2">{LETTER_CATEGORIES.map((item)=><span key={item.label} className="rounded-full border border-line bg-white px-3 py-1.5 text-xs text-slate-600">{item.label} · {item.items.length}</span>)}</div>
      </div>}
      {module==='monitoring'&&<div className="mb-4 rounded-xl border border-line bg-slate-50 p-3 text-xs text-muted">Tugas yang dibuat di sini akan langsung muncul pada menu <strong>Tugas dari Kepala TU</strong> di akun Staf TU. Status yang dikirim untuk pemeriksaan akan kembali ke daftar ini.</div>}
      <div className="mb-3 flex flex-col gap-2 lg:flex-row">
        <label className="relative min-w-0 flex-1"><Search size={16} className="absolute left-3 top-3 text-muted"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Cari nomor, pekerjaan, petugas, atau unit..." className="field-control min-h-10 pl-9"/></label>
        <select value={status} onChange={e=>setStatus(e.target.value)} className="field-control min-h-10 lg:w-56"><option>Semua</option>{[...new Set(activeRows.filter(r=>r.module===module).map(r=>r.status))].map(v=><option key={v}>{v}</option>)}</select>
        {module==='inventaris'&&<button type="button" onClick={()=>openRoomBookingForm()} className="button-primary min-h-10 gap-2"><Plus size={15}/>Atur Jadwal Ruangan</button>}
        <button onClick={()=>exportCsv(visible)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button>
      </div>
      <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-muted"><tr>{(current.columns||[]).map(x=><th key={x} className="px-3 py-3">{x}</th>)}<th className="px-3 py-3 text-right">Aksi</th></tr></thead><tbody className="divide-y divide-line">{visible.map(r=><tr key={r.id} className="hover:bg-slate-50/70">{rowCells(r,module).map((cell,i)=><td key={i} className="px-3 py-3">{i===rowCells(r,module).length-1?<Pill value={cell}/>:cell}</td>)}<td className="px-3 py-3 text-right"><div className="inline-flex items-center gap-1">{r.source==='room-booking'&&<button type="button" onClick={()=>openRoomBookingForm(r)} className="icon-button" title="Atur jadwal"><Pencil size={16}/></button>}<button onClick={()=>setSelected(r)} className="icon-button" title="Tinjau detail"><Eye size={16}/></button></div></td></tr>)}</tbody></table></div>
      {module==='master'&&masterStatus==='loading'&&<div className="py-8 text-center text-sm text-muted">Memuat data siswa dan GTK…</div>}{module==='master'&&masterStatus==='error'&&<div role="alert" className="py-8 text-center text-sm text-red-700">{masterError}</div>}{!visible.length&&!(module==='master'&&masterStatus==='loading')&&<div className="py-12 text-center text-sm text-muted">Tidak ada data yang cocok.</div>}
    </section>}
    {roomBookingModal&&<ModalPortal><div className="modal-overlay z-[87]" onMouseDown={(event)=>{if(event.target===event.currentTarget&&!modalSaving)setRoomBookingModal(false);}}>
      <form onSubmit={saveRoomBooking} tabIndex="-1" role="dialog" aria-modal="true" aria-labelledby="room-booking-modal-title" className="modal-panel modal-panel-enter kepalatu-modal-large">
        <div className="modal-header flex items-center justify-between gap-3 border-b border-line"><div className="min-w-0"><p className="text-xs font-semibold text-brand-700">PENGELOLAAN SARANA PRASARANA</p><h2 id="room-booking-modal-title" className="mt-1 text-lg font-bold">{roomBookingForm.id?'Ubah Jadwal Ruangan':'Atur Jadwal Peminjaman Ruangan'}</h2></div><button type="button" onClick={()=>{if(!modalSaving)setRoomBookingModal(false);}} disabled={Boolean(modalSaving)} className="icon-button" aria-label="Tutup"><X size={18}/></button></div>
        <div className="modal-content grid gap-3 sm:grid-cols-2">
          <label className="block"><span className="form-label">Tanggal *</span><input required type="date" value={roomBookingForm.date} onChange={(event)=>setRoomBookingForm((old)=>({...old,date:event.target.value}))} className="field-control min-h-10"/></label>
          <label className="block"><span className="form-label">Ruangan *</span><select required value={roomBookingForm.room} onChange={(event)=>setRoomBookingForm((old)=>({...old,room:event.target.value}))} className="field-control min-h-10">{['Aula','Lab RPL','Lab TKR','Lab TPM','Ruang Rapat'].map((item)=><option key={item}>{item}</option>)}</select></label>
          <label className="block"><span className="form-label">Peminjam / Penanggung Jawab *</span><input required value={roomBookingForm.requester} onChange={(event)=>setRoomBookingForm((old)=>({...old,requester:event.target.value}))} className="field-control min-h-10"/></label>
          <label className="block"><span className="form-label">Kegiatan *</span><input required value={roomBookingForm.activity} onChange={(event)=>setRoomBookingForm((old)=>({...old,activity:event.target.value}))} className="field-control min-h-10"/></label>
          <label className="block"><span className="form-label">Jam Mulai *</span><input required type="time" value={roomBookingForm.startTime} onChange={(event)=>setRoomBookingForm((old)=>({...old,startTime:event.target.value}))} className="field-control min-h-10"/></label>
          <label className="block"><span className="form-label">Jam Selesai *</span><input required type="time" value={roomBookingForm.endTime} onChange={(event)=>setRoomBookingForm((old)=>({...old,endTime:event.target.value}))} className="field-control min-h-10"/></label>
          <label className="block sm:col-span-2"><span className="form-label">Keterangan Tambahan</span><textarea rows={3} value={roomBookingForm.notes} onChange={(event)=>setRoomBookingForm((old)=>({...old,notes:event.target.value}))} className="field-control min-h-24 resize-y"/></label>
          <p className="rounded-xl bg-slate-50 p-3 text-xs text-muted sm:col-span-2">Jadwal dicatat langsung tanpa proses persetujuan. Sistem tetap memeriksa bentrok ruangan, tanggal, dan jam.</p>
        </div>
        <div className="modal-footer flex justify-end gap-2 border-t border-line bg-slate-50"><button type="button" onClick={()=>{if(!modalSaving)setRoomBookingModal(false);}} disabled={Boolean(modalSaving)} className="button-secondary min-h-10">Batal</button><button type="submit" disabled={Boolean(modalSaving)} className="button-primary min-h-10">{modalSaving==='room'?'Menyimpan…':'Simpan Jadwal'}</button></div>
      </form>
    </div></ModalPortal>}
    {taskModal&&<ModalPortal><div className="modal-overlay z-[86]" onMouseDown={(event)=>{if(event.target===event.currentTarget&&!modalSaving)setTaskModal(false);}}>
      <form onSubmit={saveTask} tabIndex="-1" role="dialog" aria-modal="true" aria-labelledby="task-modal-title" className="modal-panel modal-panel-enter kepalatu-modal-large">
        <div className="modal-header flex items-center justify-between gap-3 border-b border-line"><div className="min-w-0"><p className="text-xs font-semibold text-brand-700">MONITORING TATA USAHA</p><h2 id="task-modal-title" className="mt-1 text-lg font-bold">Tugaskan Pekerjaan</h2></div><button type="button" onClick={()=>{if(!modalSaving)setTaskModal(false);}} disabled={Boolean(modalSaving)} className="icon-button" aria-label="Tutup"><X size={18}/></button></div>
        <div className="modal-content grid gap-3 sm:grid-cols-2">
          <label className="block sm:col-span-2"><span className="form-label">Nama pekerjaan *</span><input required value={taskForm.title} onChange={(event)=>setTaskForm((old)=>({...old,title:event.target.value}))} className="field-control min-h-10" placeholder="Contoh: Pembaruan data GTK"/></label>
          <label className="block"><span className="form-label">Penanggung jawab *</span><select value={taskForm.assignee} onChange={(event)=>setTaskForm((old)=>({...old,assignee:event.target.value}))} className="field-control min-h-10"><option>Staf TU</option><option>Operator Dapodik</option><option>Petugas Persuratan</option><option>Petugas Inventaris</option><option>Petugas SPMB</option></select></label>
          <label className="block"><span className="form-label">Unit pekerjaan</span><select value={taskForm.unit} onChange={(event)=>setTaskForm((old)=>({...old,unit:event.target.value}))} className="field-control min-h-10">{['Data Master','Data GTK','Surat Menyurat','Inventaris Sarpras','SPMB','Kepegawaian & Arsip','Lainnya'].map((unit)=><option key={unit}>{unit}</option>)}</select></label>
          <label className="block"><span className="form-label">Tenggat *</span><input required type="date" value={taskForm.due} onChange={(event)=>setTaskForm((old)=>({...old,due:event.target.value}))} className="field-control min-h-10"/></label>
          <label className="block"><span className="form-label">Prioritas</span><select value={taskForm.priority} onChange={(event)=>setTaskForm((old)=>({...old,priority:event.target.value}))} className="field-control min-h-10"><option>Normal</option><option>Tinggi</option><option>Mendesak</option></select></label>
          <label className="block sm:col-span-2"><span className="form-label">Instruksi pekerjaan</span><textarea rows={3} value={taskForm.detail} onChange={(event)=>setTaskForm((old)=>({...old,detail:event.target.value}))} className="field-control min-h-24 resize-y" placeholder="Tuliskan instruksi, berkas yang harus diperiksa, atau hasil yang diharapkan."/></label>
        </div>
        <div className="modal-footer flex justify-end gap-2 border-t border-line bg-slate-50"><button type="button" onClick={()=>{if(!modalSaving)setTaskModal(false);}} disabled={Boolean(modalSaving)} className="button-secondary min-h-10">Batal</button><button type="submit" disabled={Boolean(modalSaving)} className="button-primary min-h-10">{modalSaving==='task'?'Menyimpan…':'Simpan & Tugaskan'}</button></div>
      </form>
    </div></ModalPortal>}
    {letterModal&&<ModalPortal><div className="modal-overlay z-[85]" onMouseDown={(event)=>{if(event.target===event.currentTarget&&!modalSaving)setLetterModal(false);}}>
      <form onSubmit={saveLetter} tabIndex="-1" role="dialog" aria-modal="true" aria-labelledby="letter-modal-title" className="modal-panel modal-panel-enter kepalatu-modal-large">
        <div className="modal-header flex items-center justify-between gap-3 border-b border-line"><div className="min-w-0"><p className="text-xs font-semibold text-brand-700">PERSURATAN KEPALA TU</p><h2 id="letter-modal-title" className="mt-1 text-lg font-bold">Buat Surat dari Template</h2></div><button type="button" onClick={()=>{if(!modalSaving)setLetterModal(false);}} disabled={Boolean(modalSaving)} className="icon-button" aria-label="Tutup"><X size={18}/></button></div>
        <div className="modal-content grid gap-3 sm:grid-cols-2">
          <label className="block"><span className="form-label">Kategori Surat</span><select value={letterCategory} onChange={(event)=>{const next=event.target.value;setLetterCategory(next);const group=LETTER_CATEGORIES.find((item)=>item.label===next);const first=group?.items[0];setLetterType(first?.[0]||'');setLetterRequiresSignature(Boolean(first?.[1]));}} className="field-control min-h-10">{LETTER_CATEGORIES.map((item)=><option key={item.label}>{item.label}</option>)}</select></label>
          <label className="block"><span className="form-label">Jenis Surat</span><select value={letterType} onChange={(event)=>{setLetterType(event.target.value);const group=LETTER_CATEGORIES.find((item)=>item.label===letterCategory);setLetterRequiresSignature(Boolean(group?.items.find((item)=>item[0]===event.target.value)?.[1]));}} className="field-control min-h-10">{(LETTER_CATEGORIES.find((item)=>item.label===letterCategory)?.items||[]).map(([label])=><option key={label}>{label}</option>)}</select></label>
          <label className="block"><span className="form-label">Tanggal Surat</span><input required type="date" value={letterFields.date} onChange={(event)=>setLetterFields((old)=>({...old,date:event.target.value}))} className="field-control min-h-10"/></label>
          <label className="block"><span className="form-label">Nama Penerima / Instansi</span><input required value={letterFields.recipient} onChange={(event)=>setLetterFields((old)=>({...old,recipient:event.target.value}))} className="field-control min-h-10" placeholder="Nama siswa, orang tua, perusahaan, atau instansi"/></label>
          <label className="block"><span className="form-label">NIS / NIP / Identitas (opsional)</span><input value={letterFields.identity} onChange={(event)=>setLetterFields((old)=>({...old,identity:event.target.value}))} className="field-control min-h-10"/></label>
          <label className="block"><span className="form-label">Kelas / Unit (opsional)</span><input value={letterFields.className} onChange={(event)=>setLetterFields((old)=>({...old,className:event.target.value}))} className="field-control min-h-10"/></label>
          <label className="block sm:col-span-2"><span className="form-label">Keperluan / Isi Pokok</span><textarea rows={3} value={letterFields.purpose} onChange={(event)=>setLetterFields((old)=>({...old,purpose:event.target.value}))} className="field-control min-h-24 resize-y"/></label>
          <label className="block sm:col-span-2"><span className="form-label">Catatan tambahan</span><textarea rows={2} value={letterFields.notes} onChange={(event)=>setLetterFields((old)=>({...old,notes:event.target.value}))} className="field-control min-h-20 resize-y"/></label>
          {letterBranding.schoolStamp?.url&&<label className="flex items-center gap-3 rounded-xl border border-line px-3 py-3 text-sm sm:col-span-2"><input type="checkbox" checked={includeStamp} onChange={(event)=>setIncludeStamp(event.target.checked)} className="h-4 w-4 rounded border-line text-brand-600"/><span><strong>Sertakan cap sekolah</strong><span className="mt-0.5 block text-xs text-muted">Opsional untuk surat ini saja.</span></span></label>}
          <div className="rounded-xl bg-slate-50 p-3 text-xs text-muted sm:col-span-2">Nomor surat dibuat otomatis sebagai nomor draft preview. Perlu tanda tangan Kepala Sekolah: {letterRequiresSignature?'Ya':'Tidak'}. Kop surat dan tanda tangan akan digunakan pada hasil cetak; cap mengikuti pilihan di atas.</div>
        </div>
        <div className="modal-footer flex justify-end gap-2 border-t border-line bg-slate-50"><button type="button" onClick={()=>{if(!modalSaving)setLetterModal(false);}} disabled={Boolean(modalSaving)} className="button-secondary min-h-10">Batal</button><button type="submit" disabled={Boolean(modalSaving)} className="button-primary min-h-10">{modalSaving==='letter'?'Menyimpan…':'Simpan Draft Surat'}</button></div>
      </form>
    </div></ModalPortal>}
    {selected&&<ModalPortal><div className="modal-overlay z-[80]" onMouseDown={e=>{if(e.target===e.currentTarget&&!modalSaving)setSelected(null);}}>
      <section role="dialog" aria-modal="true" aria-labelledby="record-detail-modal-title" tabIndex="-1" className="modal-panel modal-panel-enter kepalatu-modal-large">
        <div className="modal-header flex items-start justify-between gap-3 border-b border-line"><div className="min-w-0"><p className="text-xs font-semibold text-brand-700">{selected.id}</p><h2 id="record-detail-modal-title" className="mt-1 text-lg font-bold">{selected.title}</h2></div><button onClick={()=>{if(!modalSaving)setSelected(null);}} disabled={Boolean(modalSaving)} className="icon-button" aria-label="Tutup"><X size={18}/></button></div>
        <div className="modal-content space-y-3 text-sm"><p><span className="text-muted">Penanggung jawab: </span><strong>{selected.assignee || selected.owner}</strong></p><p><span className="text-muted">Unit: </span><strong>{selected.unit}</strong></p><p><span className="text-muted">Tanggal: </span><strong>{selected.date}</strong></p><p><span className="text-muted">Tenggat: </span><strong>{selected.due}</strong></p>{selected.module==='monitoring'&&<><p><span className="text-muted">Prioritas: </span><strong>{selected.priority}</strong></p><p><span className="text-muted">Ditugaskan oleh: </span><strong>{selected.assignedBy || 'Kepala TU'}</strong></p></>}<p><span className="text-muted">Detail: </span>{selected.detail}</p>{selected.source==='operator-dapodik'&&<><p><span className="text-muted">NIS: </span><strong>{selected.nis||'—'}</strong></p><p><span className="text-muted">Nama orang tua / wali: </span><strong>{selected.parentName||'—'}</strong></p><p><span className="text-muted">Sekolah asal / tujuan: </span><strong>{selected.destination||'—'}</strong></p><p><span className="text-muted">Surat permohonan: </span><strong className="break-all">{selected.attachmentName||'Nama berkas tidak tercatat'}</strong></p></>}
          {selected.module==='mutasi'&&<><p><span className="text-muted">Tanggal: </span><strong>{selected.date||'—'}</strong></p><p><span className="text-muted">Nama siswa: </span><strong>{selected.student||selected.studentName||'—'}</strong></p><p><span className="text-muted">Jenis: </span><strong>{normalizeMutationType(selected.type)||'—'}</strong></p><p><span className="text-muted">NIS / Kelas: </span><strong>{(selected.nis||'—')+' · '+(selected.className||'—')}</strong></p><p><span className="text-muted">Sekolah asal / tujuan: </span><strong>{selected.destination||'—'}</strong></p><p><span className="text-muted">Keterangan: </span><strong>{selected.reason||'—'}</strong></p></>}
          {selected.source==='staff-tu'&&selected.requestType==='ppdb'&&<><p><span className="text-muted">NISN: </span><strong>{selected.nisn||'—'}</strong></p><p><span className="text-muted">Asal sekolah: </span><strong>{selected.origin||'—'}</strong></p><p><span className="text-muted">Pilihan jurusan: </span><strong>{selected.major||'—'}</strong></p><p><span className="text-muted">Kontak orang tua: </span><strong>{selected.phone||'—'}</strong></p><p><span className="text-muted">Checklist berkas: </span><strong>{['kk','akta','ijazah','photo'].filter((key)=>selected.docs?.[key]).length}/4 lengkap</strong></p><div className="space-y-1"><span className="text-muted">Berkas:</span>{[['kk','Kartu Keluarga'],['akta','Akta Kelahiran'],['ijazah','Ijazah / SKL'],['photo','Pas Foto']].map(([key,label])=>{const file=(selected.docFiles||selected.documentNames||{})[key];return file?.url?<a key={key} href={file.url} target="_blank" rel="noreferrer" className="block font-semibold text-brand-700 underline">{label}: {file.name}</a>:<span key={key} className="block text-xs text-muted">{label}: {file?.name||'Belum tercatat'}</span>;})}</div></>}
          {selected.source==='waka-kesiswaan'&&selected.requestType==='rekomendasi-bk'&&<><p><span className="text-muted">Nomor rekomendasi BK: </span><strong>{selected.recommendationNo||'—'}</strong></p><p><span className="text-muted">Nama siswa: </span><strong>{selected.student||'—'}</strong></p><p><span className="text-muted">NIS / Kelas: </span><strong>{(selected.nis||'—')+' · '+(selected.className||'—')}</strong></p><p><span className="text-muted">Jenis rekomendasi: </span><strong>{selected.type||'—'}</strong></p><p><span className="text-muted">Dasar: </span><strong>{selected.reason||'—'}</strong></p><p><span className="text-muted">Rekomendasi Guru BK: </span><strong>{selected.recommendation||'—'}</strong></p><p className="rounded-lg bg-slate-50 p-3 text-xs text-muted">Kepala TU memproses surat resmi dan nomor surat. Nomor rekomendasi BK bukan nomor surat sekolah.</p></>}
          {selected.source==='staff-tu'&&(selected.approvalNote||selected.decisionNote)&&<p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800"><strong>Catatan keputusan:</strong> {selected.approvalNote||selected.decisionNote}</p>}{selected.module==='surat'&&<><p><span className="text-muted">Kategori: </span><strong>{selected.letterCategory}</strong></p><p><span className="text-muted">Nomor draft: </span><strong>{selected.number}</strong></p><p><span className="text-muted">Penerima: </span><strong>{selected.recipient}</strong></p></>}<p><span className="text-muted">Status: </span><Pill value={selected.status}/></p></div>
        <div className="modal-footer flex flex-wrap justify-end gap-2 border-t border-line bg-slate-50">
          <button onClick={()=>{if(!modalSaving)setSelected(null);}} disabled={Boolean(modalSaving)} className="button-secondary min-h-10">Tutup</button>
          {selected.source==='waka-kesiswaan'&&selected.requestType==='rekomendasi-bk'&&selected.status==='Disetujui'&&<button onClick={()=>{setSelected(null);open('surat');}} className="button-primary min-h-10 gap-2"><FileText size={15}/>Buka Persuratan Kepala TU</button>}
          {selected.source!=='staff-tu'&&selected.module==='surat'&&selected.status==='Draft'&&<button onClick={()= disabled={Boolean(modalSaving)}>updateStatus(selected.id,selected.requiresPrincipalSignature?'Menunggu TTD Kepala Sekolah':'Terbit')} className="button-primary min-h-10 gap-2"><Check size={15}/>{selected.requiresPrincipalSignature?'Ajukan TTD Kepala Sekolah':'Terbitkan Surat'}</button>}{selected.source!=='staff-tu'&&selected.module==='surat'&&selected.status==='Menunggu TTD Kepala Sekolah'&&<><span className="self-center text-xs font-semibold text-amber-700">Menunggu tanda tangan Kepala Sekolah</span><button onClick={()= disabled={Boolean(modalSaving)}>updateStatus(selected.id,'Terbit')} className="button-primary min-h-10 gap-2"><Check size={15}/>Konfirmasi TTD & Terbitkan</button></>}{selected.source!=='staff-tu'&&selected.module==='surat'&&selected.status==='Terbit'&&<button onClick={()=>setPrintLetter(selected)} className="button-secondary min-h-10 gap-2"><FileText size={15}/>Pratinjau & Cetak Surat</button>}{selected.source==='staff-tu'&&selected.requestType==='ppdb'&&['persetujuan','ppdb'].includes(selected.module)&&(selected.status.includes('Menunggu')||selected.status.includes('Pending'))&&<><button onClick={()=>updateStatus(selected.id,'Perlu Dilengkapi')} className="button-secondary min-h-10 gap-2"><X size={15}/>Minta Perbaikan</button><button onClick={()= disabled={Boolean(modalSaving)}>updateStatus(selected.id,'Disetujui')} className="button-primary min-h-10 gap-2"><Check size={15}/>Setujui Verifikasi</button></>}
          {selected.source !== 'staff-tu' && (selected.status.includes('Menunggu')||selected.status.includes('Pending')) && selected.module!=='surat' && selected.module!=='monitoring' && <><button onClick={()= disabled={Boolean(modalSaving)}>updateStatus(selected.id,'Ditolak')} className="button-secondary min-h-10 gap-2"><X size={15}/>Tolak / Kembalikan</button><button onClick={()= disabled={Boolean(modalSaving)}>updateStatus(selected.id,selected.module==='monitoring'?'Selesai':'Disetujui')} className="button-primary min-h-10 gap-2"><Check size={15}/>{selected.requestType==='rekomendasi-bk'?'Terima untuk penerbitan surat':selected.module==='monitoring'?'Tandai Selesai':'Setujui'}</button></>}
          {selected.module==='monitoring'&&selected.status==='Menunggu Pemeriksaan'&&<><button onClick={()= disabled={Boolean(modalSaving)}>updateStatus(selected.id,'Revisi')} className="button-secondary min-h-10 gap-2"><X size={15}/>Kembalikan Revisi</button><button onClick={()= disabled={Boolean(modalSaving)}>updateStatus(selected.id,'Selesai')} className="button-primary min-h-10 gap-2"><CheckCircle2 size={15}/>Setujui Penyelesaian</button></>}
          {selected.module==='monitoring'&&['Ditugaskan','Berjalan','Revisi'].includes(selected.status)&&<button onClick={()= disabled={Boolean(modalSaving)}>updateStatus(selected.id,'Dibatalkan')} className="button-secondary min-h-10">Batalkan Tugas</button>}
          {!selected.status.includes('Menunggu')&&!selected.status.includes('Pending')&&selected.module!=='surat'&&selected.module!=='monitoring'&&selected.module!=='mutasi'&&selected.module!=='persetujuan'&&<button onClick={()=>updateStatus(selected.id,'Selesai')} className="button-primary min-h-10 gap-2"><CheckCircle2 size={15}/>Tandai Selesai</button>}
        </div>
      </section>
    </div></ModalPortal>}
    {decisionPrompt&&<ModalPortal><div className="modal-overlay z-[95]" onMouseDown={(event)=>{if(event.target===event.currentTarget&&!modalSaving)setDecisionPrompt(null);}}>
      <form onSubmit={saveApplicantDecision} tabIndex="-1" role="dialog" aria-modal="true" aria-labelledby="applicant-decision-modal-title" className="modal-panel modal-panel-enter kepalatu-modal-large">
        <div className="modal-header flex items-start justify-between gap-3 border-b border-line">
          <div className="min-w-0"><p className="text-xs font-semibold text-brand-700">VERIFIKASI SPMB</p><h2 id="applicant-decision-modal-title" className="mt-1 text-lg font-bold text-ink">{decisionPrompt.next==='Ditolak'?'Alasan Penolakan Pendaftar':'Berkas / Perbaikan yang Harus Dilengkapi'}</h2><p className="mt-1 text-xs leading-5 text-muted">Catatan ini akan disimpan bersama keputusan verifikasi.</p></div>
          <button type="button" onClick={()=>setDecisionPrompt(null)} className="icon-button shrink-0" aria-label="Tutup"><X size={18}/></button>
        </div>
        <div className="modal-content">
          <label className="block"><span className="form-label">Catatan keputusan *</span><textarea required rows={5} autoFocus value={decisionPrompt.note} onChange={(event)=>setDecisionPrompt((old)=>({...old,note:event.target.value}))} className="field-control min-h-32 resize-y" placeholder={decisionPrompt.next==='Ditolak'?'Tuliskan alasan penolakan secara jelas…':'Tuliskan dokumen atau perbaikan yang perlu dilengkapi…'}/></label>
        </div>
        <div className="modal-footer flex justify-end gap-2 border-t border-line bg-slate-50">
          <button type="button" onClick={()=>setDecisionPrompt(null)} className="button-secondary min-h-10">Batal</button>
          <button type="submit" disabled={Boolean(modalSaving)} className="button-primary min-h-10">{modalSaving==='decision'?'Menyimpan…':'Simpan Keputusan'}</button>
        </div>
      </form>
    </div></ModalPortal>}
    <ConfirmActionModal
      open={Boolean(brandingDeleteTarget)}
      onClose={() => { if (!brandingDeleteBusy) setBrandingDeleteTarget(null); }}
      onConfirm={confirmRemoveBrandingAsset}
      title="Hapus gambar atribut surat?"
      description="Gambar yang dipilih akan dihapus dari penyimpanan dan tidak lagi digunakan pada hasil cetak surat."
      contextCaption="Gambar yang akan dihapus"
      contextLabel={brandingDeleteTarget?.label || ''}
      note={brandingNotice?.type === 'error' && brandingDeleteTarget ? brandingNotice.message : ''}
      confirmLabel="Hapus gambar"
      busyLabel="Menghapus…"
      busy={brandingDeleteBusy}
    />
    {printLetter&&<>
      <style>{`@page{size:A4;margin:20mm 25mm;} .letter-print-root{position:fixed;left:-120vw;top:0;width:210mm;background:#fff;color:#000;} .letter-print-document{font-family:'Times New Roman',Times,serif;font-size:12pt;line-height:1.5;color:#000;} .letter-print-document img{max-width:100%;} @media print{html,body{background:#fff!important;}body *{visibility:hidden!important;}.letter-print-root,.letter-print-root *{visibility:visible!important;}.letter-print-root{display:block!important;position:absolute!important;left:0!important;top:0!important;width:100%!important;margin:0!important;padding:0!important;background:#fff!important;}.letter-print-document{font-family:'Times New Roman',Times,serif!important;font-size:12pt!important;line-height:1.5!important;color:#000!important;}.letter-print-document .letter-body{white-space:pre-wrap;}.letter-print-document .letter-head-img{display:block;width:100%;max-height:38mm;object-fit:contain;margin:0 auto 8mm;}.letter-print-document .letter-signature{height:26mm;max-width:42mm;object-fit:contain;}.letter-print-document .letter-stamp{position:absolute;right:22mm;bottom:7mm;width:28mm;height:28mm;object-fit:contain;opacity:.9;}.letter-print-document .letter-sign-area{position:relative;min-height:55mm;page-break-inside:avoid;}`}</style>
      <div className="letter-print-root" aria-hidden="true"><article className="letter-print-document">
        {letterBranding.letterhead?.url?<img src={letterBranding.letterhead.url} alt="Kop surat" className="letter-head-img"/>:<div className="mb-8 border-b-4 border-double border-black pb-3 text-center"><div className="text-xl font-bold uppercase">SMK TUTWURI HANDAYANI</div><div className="text-sm">Kop surat sekolah belum diunggah</div></div>}
        <div className="mb-6 text-right">Cimahi, {new Date((printLetter.date||todayDateInput())+'T00:00:00').toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'})}</div>
        <div className="mb-5"><div>Nomor: {printLetter.number||'—'}</div><div>Perihal: {printLetter.letterType||printLetter.title}</div></div>
        <div className="mb-5">Yth.<br/><strong>{printLetter.recipient||'Penerima Surat'}</strong>{printLetter.className?<><br/>{printLetter.className}</>:null}<br/>di Tempat</div>
        <div className="letter-body text-justify">Dengan hormat,{'\n\n'}{printLetter.purpose||'Dengan ini kami menyampaikan keperluan sebagaimana perihal surat tersebut.'}{printLetter.identity?'\n\nIdentitas: '+printLetter.identity:''}{printLetter.notes?'\n\nCatatan: '+printLetter.notes:''}{'\n\n'}Demikian surat ini disampaikan. Atas perhatian dan kerja samanya, kami ucapkan terima kasih.</div>
        <div className="letter-sign-area mt-8 flex justify-end"><div className="relative w-64 text-center">{printLetter.requiresPrincipalSignature&&<><div>Cimahi, {new Date((printLetter.date||todayDateInput())+'T00:00:00').toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'})}</div><div>Kepala Sekolah,</div>{letterBranding.principalSignature?.url?<img src={letterBranding.principalSignature.url} alt="Tanda tangan Kepala Sekolah" className="letter-signature mx-auto"/>:<div className="h-14"/>}{printLetter.stampEnabled&&letterBranding.schoolStamp?.url&&<img src={letterBranding.schoolStamp.url} alt="Cap sekolah" className="letter-stamp"/>}<div><strong>( __________________________ )</strong></div></>}</div></div>
      </article></div>
    </>}
  </div>;
}
