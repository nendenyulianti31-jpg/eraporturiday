import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';
import { api } from '../api.js';
import { useSheetCollection } from '../utils/useSheetCollection.js';
import {
  Search, ClipboardList, CheckCircle2, Clock3, FileText, Users, ArrowLeftRight,
  Package, GraduationCap, Archive, Eye, Check, X, Download, Filter, ChevronRight, Plus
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
  const normalized = String(value || '').trim().toLowerCase();
  const tone = normalized.includes('menunggu') || normalized.includes('pending') || normalized.includes('perlu dilengkapi')
    ? 'warning'
    : ['disetujui', 'selesai', 'diterima', 'aktif', 'terverifikasi'].includes(normalized)
      ? 'success'
      : ['ditolak', 'gagal', 'nonaktif'].includes(normalized)
        ? 'danger'
        : 'neutral';
  return <span className={'rz-status-badge rz-status-badge--' + tone}>{value || '—'}</span>;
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
  useEffect(() => {
    setQuery('');
    setStatus('Semua');
    setSelected(null);
  }, [module]);
  const { items: rows, setItems: setRows, status: rowsStatus, error: rowsError } = useSheetCollection('kepalatu.workspace', token);
  const { items: tasks, setItems: setTasks, status: tasksStatus, error: tasksError } = useSheetCollection('stafftu.tasks', token);
  const { items: mutations, error: mutationsError } = useSheetCollection('stafftu.mutations', token);
  const { items: applicants, setItems: setApplicants, error: applicantsError } = useSheetCollection('stafftu.applicants', token);
  const { items: staffLetters, error: staffLettersError } = useSheetCollection('stafftu.letters', token);
  const { items: staffAssets, error: staffAssetsError } = useSheetCollection('stafftu.assets', token);
  const { items: staffDocuments, error: staffDocumentsError } = useSheetCollection('stafftu.documents', token);
  const { items: staffAttendance, error: staffAttendanceError } = useSheetCollection('stafftu.attendance', token);
  const { items: roomBookings, error: roomBookingsError } = useSheetCollection('stafftu.roomBookings', token);
  const { items: brandingRows, error: brandingError } = useSheetCollection('kepalatu.letterBranding', token);
  const [query,setQuery]=useState('');
  const [status,setStatus]=useState('Semua');
  const [selected,setSelected]=useState(null);
  const [decisionPrompt,setDecisionPrompt]=useState(null);
  const [statusUpdatingIds,setStatusUpdatingIds]=useState([]);
  const [decisionSaving,setDecisionSaving]=useState(false);
  const [taskSaving,setTaskSaving]=useState(false);
  const [letterSaving,setLetterSaving]=useState(false);
  const statusUpdateLocks=useRef(new Set());
  const decisionSaveLock=useRef(false);
  const taskSaveLock=useRef(false);
  const letterSaveLock=useRef(false);
  const brandingActionLocks=useRef(new Set());
  const [brandingBusyFields,setBrandingBusyFields]=useState([]);
  const [taskModal,setTaskModal]=useState(false);
  const [taskForm,setTaskForm]=useState({ title:'', assignee:'Staf TU', unit:'Data Master', due:'', priority:'Normal', detail:'' });
  const [letterModal,setLetterModal]=useState(false);
  const [letterCategory,setLetterCategory]=useState(LETTER_CATEGORIES[0].label);
  const [letterType,setLetterType]=useState(LETTER_CATEGORIES[0].items[0][0]);
  const [letterFields,setLetterFields]=useState({ date: todayDateInput(), recipient: '', identity: '', className: '', purpose: '', notes: '' });
  const [letterRequiresSignature,setLetterRequiresSignature]=useState(true);
  const [letterBranding,setLetterBranding]=useState({});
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
  const roomBookingRows = roomBookings.map((item) => ({ ...item, source:'staff-tu', module:'inventaris', title:item.title || item.activity || item.purpose || 'Peminjaman Ruangan', owner:item.owner || item.requester || item.createdByName || 'Pemohon', unit:item.room || item.location || 'Peminjaman Ruangan', date:item.date || item.startDate || item.createdAt || '', status:item.status || 'Menunggu' }));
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

  const updateStatus = async (id, next) => {
    if (applicants.some((item) => item.id === id) && ['Ditolak', 'Perlu Dilengkapi'].includes(next)) {
      setDecisionPrompt({ id, next, note: '' });
      return;
    }
    const itemId = String(id || '');
    if (!itemId || statusUpdateLocks.current.has(itemId)) return;
    statusUpdateLocks.current.add(itemId);
    setStatusUpdatingIds((current) => [...current, itemId]);
    try {
      let result;
      if (tasks.some((item) => item.id === id)) {
        result = await setTasks((items) => items.map((item) => item.id === id ? {
          ...item, status: next, updatedAt: new Date().toISOString(),
          lastUpdatedBy: user?.fullName || user?.username || 'Kepala TU'
        } : item));
      } else if (applicants.some((item) => item.id === id)) {
        result = await setApplicants((items) => items.map((item) => item.id === id ? {
          ...item, status: next, approvalNote: '',
          decidedAt: new Date().toISOString(),
          decidedBy: user?.fullName || user?.username || 'Kepala TU'
        } : item));
      } else {
        result = await setRows((items) => items.map((item) => item.id === id
          ? { ...item, status: next, updatedAt: new Date().toISOString() }
          : item));
      }
      if (!result?.ok) throw new Error(result?.error || 'Perubahan status belum berhasil disimpan.');
      setSelected(null);
    } catch (error) {
      window.alert(error.message || 'Perubahan status belum berhasil disimpan.');
    } finally {
      statusUpdateLocks.current.delete(itemId);
      setStatusUpdatingIds((current) => current.filter((value) => value !== itemId));
    }
  };

  const saveApplicantDecision = async (event) => {
    event.preventDefault();
    if (decisionSaveLock.current || !decisionPrompt || !String(decisionPrompt.note || '').trim()) return;
    const prompt = decisionPrompt;
    const approvalNote = String(prompt.note).trim();
    decisionSaveLock.current = true;
    setDecisionSaving(true);
    try {
      const result = await setApplicants((items) => items.map((item) => item.id === prompt.id ? {
        ...item,
        status: prompt.next,
        approvalNote,
        decidedAt: new Date().toISOString(),
        decidedBy: user?.fullName || user?.username || 'Kepala TU'
      } : item));
      if (!result?.ok) throw new Error(result?.error || 'Keputusan pendaftar belum berhasil disimpan.');
      setDecisionPrompt(null);
      setSelected(null);
    } catch (error) {
      window.alert(error.message || 'Keputusan pendaftar belum berhasil disimpan.');
    } finally {
      decisionSaveLock.current = false;
      setDecisionSaving(false);
    }
  };


  const openTaskComposer = () => {
    setTaskForm({ title:'', assignee:'Staf TU', unit:'Data Master', due:'', priority:'Normal', detail:'' });
    setTaskModal(true);
  };

  const saveTask = async (event) => {
    event.preventDefault();
    if (taskSaveLock.current) return;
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
    taskSaveLock.current = true;
    setTaskSaving(true);
    try {
      const result = await setTasks([record, ...tasks]);
      if (!result?.ok) throw new Error(result?.error || 'Tugas belum berhasil disimpan.');
      setTaskModal(false);
      setSelected(record);
    } catch (error) {
      window.alert(error.message || 'Tugas belum berhasil disimpan.');
    } finally {
      taskSaveLock.current = false;
      setTaskSaving(false);
    }
  };

  const open=(key)=>{setQuery('');setStatus('Semua');setParams(key?{module:key}:{});};
  const finishBrandingAction = (field) => {
    brandingActionLocks.current.delete(field);
    setBrandingBusyFields((current) => current.filter((item) => item !== field));
  };
  const saveBrandingAsset = async (field, file) => {
    if (!file) return;
    if (!['letterhead','principalSignature','schoolStamp'].includes(field)) return;
    if (brandingActionLocks.current.has(field)) return;
    if (!['image/png','image/jpeg','image/webp'].includes(file.type)) {
      window.alert('Gunakan file gambar PNG, JPG, atau WebP.');
      return;
    }
    if (file.size > 600 * 1024) {
      window.alert('Ukuran gambar maksimal 600 KB.');
      return;
    }
    brandingActionLocks.current.add(field);
    setBrandingBusyFields((current) => [...current, field]);
    const reader = new FileReader();
    reader.onerror = () => {
      finishBrandingAction(field);
      window.alert('Berkas gambar gagal dibaca.');
    };
    reader.onload = async () => {
      try {
        const previousFileId = letterBranding[field]?.fileId || '';
        const saved = await api.uploadKepalaTULetterBranding(field, String(reader.result || ''), file.name, previousFileId, token);
        setLetterBranding((current) => ({ ...current, [field]: saved }));
      } catch (error) {
        window.alert(error.message || 'Gambar gagal disimpan ke penyimpanan.');
      } finally {
        finishBrandingAction(field);
      }
    };
    try {
      reader.readAsDataURL(file);
    } catch (error) {
      finishBrandingAction(field);
      window.alert(error.message || 'Berkas gambar gagal dibaca.');
    }
  };
  const removeBrandingAsset = async (field) => {
    if (!['letterhead','principalSignature','schoolStamp'].includes(field) || brandingActionLocks.current.has(field)) return;
    brandingActionLocks.current.add(field);
    setBrandingBusyFields((current) => [...current, field]);
    try {
      await api.deleteKepalaTULetterBranding(field, token);
      setLetterBranding((current) => ({ ...current, [field]: null }));
    } catch (error) {
      window.alert(error.message || 'Gambar gagal dihapus dari penyimpanan.');
    } finally {
      finishBrandingAction(field);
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
    if (letterSaveLock.current) return;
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
    letterSaveLock.current = true;
    setLetterSaving(true);
    try {
      const result = await setRows((currentRows) => [record, ...currentRows]);
      if (!result?.ok) throw new Error(result?.error || 'Draft surat belum berhasil disimpan.');
      setLetterModal(false);
      setSelected(record);
    } catch (error) {
      window.alert(error.message || 'Draft surat belum berhasil disimpan.');
    } finally {
      letterSaveLock.current = false;
      setLetterSaving(false);
    }
  };

  const hasOpenModal = Boolean(taskModal || letterModal || selected || decisionPrompt);
  useEffect(() => {
    if (!hasOpenModal) return undefined;
    const previousFocus = document.activeElement;
    const focusTopModal = () => {
      const panels = [...document.querySelectorAll('.modal-panel.modal-panel-enter')];
      const panel = panels[panels.length - 1];
      const target = panel?.querySelector('[autofocus], input:not([type="hidden"]), select, textarea, button');
      target?.focus();
    };
    const frame = window.requestAnimationFrame(focusTopModal);
    const onKeyDown = (event) => {
      const panels = [...document.querySelectorAll('.modal-panel.modal-panel-enter')];
      const panel = panels[panels.length - 1];
      if (event.key === 'Escape') {
        event.preventDefault();
        if (decisionPrompt) setDecisionPrompt(null);
        else if (taskModal) setTaskModal(false);
        else if (letterModal) setLetterModal(false);
        else if (selected) setSelected(null);
        return;
      }
      if (event.key !== 'Tab' || !panel) return;
      const items = [...panel.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [href], [tabindex]:not([tabindex="-1"])')];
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
  }, [hasOpenModal, taskModal, letterModal, selected?.id, decisionPrompt?.id]);

  const title=current?.title||'Ringkasan Kepala TU';

  return <div className="rz-kepala-tu-page mx-auto w-full max-w-7xl space-y-5">
    <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div><p className="text-xs font-semibold text-brand-700">KEPALA TATA USAHA</p><h1 className="mt-1 text-xl font-bold tracking-tight text-ink">{title}</h1></div>
      <div className="flex flex-wrap gap-2">{module==='monitoring'&&<button onClick={openTaskComposer} className="button-primary min-h-10 gap-2"><Plus size={15}/>Tugaskan Pekerjaan</button>}{module==='surat'&&<button onClick={openLetterComposer} className="button-primary min-h-10 gap-2"><FileText size={15}/>Buat Surat</button>}</div>
    </header>
    
     {[rowsError,tasksError,mutationsError,applicantsError,staffLettersError,staffAssetsError,staffDocumentsError,staffAttendanceError,roomBookingsError,brandingError].filter(Boolean).length>0&&<div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">{[rowsError,tasksError,mutationsError,applicantsError,staffLettersError,staffAssetsError,staffDocumentsError,staffAttendanceError,roomBookingsError,brandingError].filter(Boolean).join(' · ')}</div>}
    {!current ? <div className="space-y-5">
      <section className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
        <div className="rz-kpi-card rounded-xl border border-line bg-white p-4"><p className="rz-kpi-label text-xs text-muted">Total pekerjaan</p><p className="rz-kpi-num mt-2 text-2xl font-bold tabular-nums">{rows.length + tasks.length}</p></div>
        <div className="rz-kpi-card rounded-xl border border-line bg-white p-4"><p className="rz-kpi-label text-xs text-muted">Menunggu tindak lanjut</p><p className="rz-kpi-num mt-2 text-2xl font-bold tabular-nums">{pending}</p></div>
        <div className="rz-kpi-card rounded-xl border border-line bg-white p-4"><p className="rz-kpi-label text-xs text-muted">Staf terlibat</p><p className="rz-kpi-num mt-2 text-2xl font-bold tabular-nums">{new Set([...rows.map(r=>r.owner), ...tasks.map((task)=>task.assignee)]).size}</p></div>
        <div className="rz-kpi-card rounded-xl border border-line bg-white p-4"><p className="rz-kpi-label text-xs text-muted">Selesai / disetujui</p><p className="rz-kpi-num mt-2 text-2xl font-bold tabular-nums">{rows.filter(r=>['Selesai','Disetujui'].includes(r.status)).length + tasks.filter((task)=>task.status==='Selesai').length}</p></div>
      </section>
      <section className="rounded-xl border border-line bg-white p-4">
        <div className="mb-3 flex items-center justify-between gap-2"><div><h2 className="text-sm font-bold text-ink">Perlu ditindaklanjuti</h2></div><Pill value={pending+' menunggu'}/></div>
        <div className="kepalatu-table-region" role="region" aria-label="Tabel pekerjaan yang perlu ditindaklanjuti" tabIndex={0}><table className="kepalatu-data-table w-full min-w-[720px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-muted"><tr>{['ID','Pekerjaan','Penanggung Jawab','Tenggat','Status','Aksi'].map(x=><th key={x} scope="col" className="px-3 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{pendingItems.map(r=><tr key={r.id}><td className="px-3 py-3 font-semibold">{r.id}</td><td className="px-3 py-3 font-medium">{r.title || '—'}</td><td className="px-3 py-3">{r.assignee || r.owner || '—'}</td><td className="px-3 py-3 whitespace-nowrap">{r.due || '—'}</td><td className="px-3 py-3"><Pill value={r.status}/></td><td className="px-3 py-3"><button onClick={()=>setSelected(r)} className="icon-button" title="Tinjau" aria-label={'Tinjau '+(r.title || r.id)}><Eye size={16}/></button></td></tr>)}</tbody></table></div>{!pendingItems.length&&<div className="kepalatu-empty-state py-10 text-center text-sm text-muted"><CheckCircle2 size={22} className="mx-auto mb-2 opacity-70"/><p className="font-semibold">Tidak ada pekerjaan yang menunggu.</p><p className="mt-1 text-xs">Daftar ini akan terisi saat ada tugas atau pengajuan yang perlu ditinjau.</p></div>}
      </section>

    </div> : <section className="rounded-xl border border-line bg-white p-4">
      {module==='surat'&&<section className="mb-4 rounded-xl border border-line bg-white p-4">
        <div className="mb-3"><h2 className="text-sm font-bold text-ink">Pengaturan Kop & Atribut Surat</h2><p className="mt-1 text-xs text-muted">Unggah gambar yang akan digunakan pada hasil cetak surat. Format PNG, JPG, atau WebP, maksimal 600 KB per gambar.</p></div>
        <div className="grid gap-4 md:grid-cols-3">
          {[[ 'letterhead', 'Kop Surat', 'Gambar kop lengkap sekolah' ],[ 'principalSignature', 'Tanda Tangan Kepala Sekolah', 'Ditampilkan setelah surat disahkan' ],[ 'schoolStamp', 'Cap Sekolah', 'Opsional, dapat dipilih per surat' ]].map(([field,label,hint])=><div key={field} className="min-w-0 rounded-xl border border-line p-3">
            <div className="text-sm font-semibold text-ink">{label}</div><p className="mt-1 min-h-8 text-xs text-muted">{hint}</p>
            {letterBranding[field]?.url?<div className="mt-2 flex min-h-24 items-center justify-center rounded-lg bg-slate-50 p-2"><img src={letterBranding[field].url} alt={label} className="max-h-24 max-w-full object-contain"/></div>:<div className="mt-2 flex min-h-24 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 text-xs text-muted">Belum diunggah</div>}
            {letterBranding[field]?.name&&<p className="mt-2 truncate text-xs text-muted" title={letterBranding[field].name}>{letterBranding[field].name}</p>}
            <input type="file" accept="image/png,image/jpeg,image/webp" disabled={brandingBusyFields.includes(field)} onChange={(event)=>{saveBrandingAsset(field,event.target.files?.[0]);event.target.value='';}} className="mt-3 block w-full text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:font-semibold file:text-brand-700 disabled:cursor-not-allowed disabled:opacity-50" aria-label={'Unggah '+label} aria-busy={brandingBusyFields.includes(field) || undefined}/>
            {brandingBusyFields.includes(field)&&<p role="status" className="mt-2 text-xs font-medium text-brand-700">{letterBranding[field]?.url?'Memproses perubahan…':'Mengunggah…'}</p>}
            {letterBranding[field]?.url&&<button type="button" disabled={brandingBusyFields.includes(field)} onClick={()=>removeBrandingAsset(field)} className="mt-2 text-xs font-semibold text-red-600 disabled:cursor-not-allowed disabled:opacity-50">{brandingBusyFields.includes(field)?'Memproses…':'Hapus gambar'}</button>}
          </div>)}
        </div>
      </section>}
      {module==='surat'&&<div className="mb-4 rounded-xl border border-line bg-slate-50/70 p-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-sm font-semibold text-ink">Katalog Template Surat</h2><p className="mt-1 text-xs text-muted">24 jenis surat, dikelompokkan dalam empat kategori.</p></div><span className="text-xs font-semibold text-brand-700">{LETTER_CATEGORIES.length} kategori · {LETTER_CATEGORIES.reduce((total,item)=>total+item.items.length,0)} template</span></div>
        <div className="mt-3 flex flex-wrap gap-2">{LETTER_CATEGORIES.map((item)=><span key={item.label} className="rounded-full border border-line bg-white px-3 py-1.5 text-xs text-slate-600">{item.label} · {item.items.length}</span>)}</div>
      </div>}
      {module==='monitoring'&&<div className="mb-4 rounded-xl border border-line bg-slate-50 p-3 text-xs text-muted">Tugas yang dibuat di sini akan langsung muncul pada menu <strong>Tugas dari Kepala TU</strong> di akun Staf TU. Status yang dikirim untuk pemeriksaan akan kembali ke daftar ini.</div>}
      <div className="kepalatu-toolbar mb-3 flex flex-col gap-2 lg:flex-row">
        <label className="relative min-w-0 flex-1"><Search size={16} className="absolute left-3 top-3 text-muted"/><input type="search" aria-label="Cari data administrasi" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Cari nomor, pekerjaan, petugas, atau unit..." className="field-control min-h-11 pl-9"/></label>
        <select aria-label="Filter berdasarkan status" value={status} onChange={e=>setStatus(e.target.value)} className="field-control form-select min-h-11 lg:w-56"><option>Semua</option>{[...new Set(activeRows.filter(r=>r.module===module).map(r=>r.status))].map(v=><option key={v}>{v}</option>)}</select>
        <button onClick={()=>exportCsv(visible)} className="button-secondary min-h-11 gap-2"><Download size={15}/>Ekspor CSV</button>
      </div>
      <div className="kepalatu-table-region" role="region" aria-label={'Tabel '+current.title} tabIndex={0}><table className="kepalatu-data-table w-full min-w-[760px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-muted"><tr>{(current.columns||[]).map(x=><th key={x} scope="col" className="px-3 py-3">{x}</th>)}<th scope="col" className="px-3 py-3 text-right">Aksi</th></tr></thead><tbody className="divide-y divide-line">{visible.map(r=><tr key={r.id} className="hover:bg-slate-50/70">{rowCells(r,module).map((cell,i)=><td key={i} className="px-3 py-3">{i===rowCells(r,module).length-1?<Pill value={cell}/>:cell}</td>)}<td className="px-3 py-3 text-right"><button onClick={()=>setSelected(r)} className="icon-button" title="Tinjau detail" aria-label={'Tinjau detail '+(r.title || r.id)}><Eye size={16}/></button></td></tr>)}</tbody></table></div>
      {module==='master'&&masterStatus==='loading'&&<div className="py-8 text-center text-sm text-muted">Memuat data siswa dan GTK…</div>}{module==='master'&&masterStatus==='error'&&<div role="alert" className="py-8 text-center text-sm text-red-700">{masterError}</div>}{!visible.length&&!(module==='master'&&masterStatus==='loading')&&<div className="py-12 text-center text-sm text-muted">Tidak ada data yang cocok.</div>}
    </section>}
    {taskModal&&<ModalPortal><div className="modal-overlay z-[86]" onMouseDown={(event)=>{if(event.target===event.currentTarget&&!taskSaving)setTaskModal(false);}}>
      <form onSubmit={saveTask} aria-busy={taskSaving || undefined} className="modal-panel modal-panel-enter kepalatu-modal-large">
        <div className="modal-header flex items-center justify-between gap-3 border-b border-line"><div className="min-w-0"><p className="text-xs font-semibold text-brand-700">MONITORING TATA USAHA</p><h2 className="mt-1 text-lg font-bold">Tugaskan Pekerjaan</h2></div><button type="button" onClick={()=>setTaskModal(false)} disabled={taskSaving} className="icon-button disabled:opacity-50" aria-label="Tutup"><X size={18}/></button></div>
        <div className="modal-content grid gap-3 sm:grid-cols-2">
          <label className="block sm:col-span-2"><span className="form-label">Nama pekerjaan *</span><input required value={taskForm.title} onChange={(event)=>setTaskForm((old)=>({...old,title:event.target.value}))} className="field-control min-h-10" placeholder="Contoh: Pembaruan data GTK"/></label>
          <label className="block"><span className="form-label">Penanggung jawab *</span><select value={taskForm.assignee} onChange={(event)=>setTaskForm((old)=>({...old,assignee:event.target.value}))} className="field-control form-select min-h-10"><option>Staf TU</option><option>Operator Dapodik</option><option>Petugas Persuratan</option><option>Petugas Inventaris</option><option>Petugas SPMB</option></select></label>
          <label className="block"><span className="form-label">Unit pekerjaan</span><select value={taskForm.unit} onChange={(event)=>setTaskForm((old)=>({...old,unit:event.target.value}))} className="field-control form-select min-h-10">{['Data Master','Data GTK','Surat Menyurat','Inventaris Sarpras','SPMB','Kepegawaian & Arsip','Lainnya'].map((unit)=><option key={unit}>{unit}</option>)}</select></label>
          <label className="block"><span className="form-label">Tenggat *</span><input required type="date" value={taskForm.due} onChange={(event)=>setTaskForm((old)=>({...old,due:event.target.value}))} className="field-control min-h-10"/></label>
          <label className="block"><span className="form-label">Prioritas</span><select value={taskForm.priority} onChange={(event)=>setTaskForm((old)=>({...old,priority:event.target.value}))} className="field-control form-select min-h-10"><option>Normal</option><option>Tinggi</option><option>Mendesak</option></select></label>
          <label className="block sm:col-span-2"><span className="form-label">Instruksi pekerjaan</span><textarea rows={3} value={taskForm.detail} onChange={(event)=>setTaskForm((old)=>({...old,detail:event.target.value}))} className="field-control min-h-24 resize-y" placeholder="Tuliskan instruksi, berkas yang harus diperiksa, atau hasil yang diharapkan."/></label>
        </div>
        <div className="modal-footer flex justify-end gap-2 border-t border-line bg-slate-50"><button type="button" onClick={()=>setTaskModal(false)} disabled={taskSaving} className="button-secondary min-h-10 disabled:opacity-50">Batal</button><button type="submit" disabled={taskSaving} className="button-primary min-h-10 disabled:opacity-50">{taskSaving ? 'Menyimpan…' : 'Simpan & Tugaskan'}</button></div>
      </form>
    </div></ModalPortal>}
    {letterModal&&<ModalPortal><div className="modal-overlay z-[85]" onMouseDown={(event)=>{if(event.target===event.currentTarget&&!letterSaving)setLetterModal(false);}}>
      <form onSubmit={saveLetter} aria-busy={letterSaving || undefined} className="modal-panel modal-panel-enter kepalatu-modal-large">
        <div className="modal-header flex items-center justify-between gap-3 border-b border-line"><div className="min-w-0"><p className="text-xs font-semibold text-brand-700">PERSURATAN KEPALA TU</p><h2 className="mt-1 text-lg font-bold">Buat Surat dari Template</h2></div><button type="button" onClick={()=>setLetterModal(false)} disabled={letterSaving} className="icon-button disabled:opacity-50" aria-label="Tutup"><X size={18}/></button></div>
        <div className="modal-content grid gap-3 sm:grid-cols-2">
          <label className="block"><span className="form-label">Kategori Surat</span><select value={letterCategory} onChange={(event)=>{const next=event.target.value;setLetterCategory(next);const group=LETTER_CATEGORIES.find((item)=>item.label===next);const first=group?.items[0];setLetterType(first?.[0]||'');setLetterRequiresSignature(Boolean(first?.[1]));}} className="field-control form-select min-h-10">{LETTER_CATEGORIES.map((item)=><option key={item.label}>{item.label}</option>)}</select></label>
          <label className="block"><span className="form-label">Jenis Surat</span><select value={letterType} onChange={(event)=>{setLetterType(event.target.value);const group=LETTER_CATEGORIES.find((item)=>item.label===letterCategory);setLetterRequiresSignature(Boolean(group?.items.find((item)=>item[0]===event.target.value)?.[1]));}} className="field-control form-select min-h-10">{(LETTER_CATEGORIES.find((item)=>item.label===letterCategory)?.items||[]).map(([label])=><option key={label}>{label}</option>)}</select></label>
          <label className="block"><span className="form-label">Tanggal Surat</span><input required type="date" value={letterFields.date} onChange={(event)=>setLetterFields((old)=>({...old,date:event.target.value}))} className="field-control min-h-10"/></label>
          <label className="block"><span className="form-label">Nama Penerima / Instansi</span><input required value={letterFields.recipient} onChange={(event)=>setLetterFields((old)=>({...old,recipient:event.target.value}))} className="field-control min-h-10" placeholder="Nama siswa, orang tua, perusahaan, atau instansi"/></label>
          <label className="block"><span className="form-label">NIS / NIP / Identitas (opsional)</span><input value={letterFields.identity} onChange={(event)=>setLetterFields((old)=>({...old,identity:event.target.value}))} className="field-control min-h-10"/></label>
          <label className="block"><span className="form-label">Kelas / Unit (opsional)</span><input value={letterFields.className} onChange={(event)=>setLetterFields((old)=>({...old,className:event.target.value}))} className="field-control min-h-10"/></label>
          <label className="block sm:col-span-2"><span className="form-label">Keperluan / Isi Pokok</span><textarea rows={3} value={letterFields.purpose} onChange={(event)=>setLetterFields((old)=>({...old,purpose:event.target.value}))} className="field-control min-h-24 resize-y"/></label>
          <label className="block sm:col-span-2"><span className="form-label">Catatan tambahan</span><textarea rows={2} value={letterFields.notes} onChange={(event)=>setLetterFields((old)=>({...old,notes:event.target.value}))} className="field-control min-h-20 resize-y"/></label>
          {letterBranding.schoolStamp?.url&&<label className="flex items-center gap-3 rounded-xl border border-line px-3 py-3 text-sm sm:col-span-2"><input type="checkbox" checked={includeStamp} onChange={(event)=>setIncludeStamp(event.target.checked)} className="h-4 w-4 rounded border-line text-brand-600"/><span><strong>Sertakan cap sekolah</strong><span className="mt-0.5 block text-xs text-muted">Opsional untuk surat ini saja.</span></span></label>}
          <div className="rounded-xl bg-slate-50 p-3 text-xs text-muted sm:col-span-2">Nomor surat dibuat otomatis sebagai nomor draft preview. Perlu tanda tangan Kepala Sekolah: {letterRequiresSignature?'Ya':'Tidak'}. Kop surat dan tanda tangan akan digunakan pada hasil cetak; cap mengikuti pilihan di atas.</div>
        </div>
        <div className="modal-footer flex justify-end gap-2 border-t border-line bg-slate-50"><button type="button" onClick={()=>setLetterModal(false)} disabled={letterSaving} className="button-secondary min-h-10 disabled:opacity-50">Batal</button><button type="submit" disabled={letterSaving} className="button-primary min-h-10 disabled:opacity-50">{letterSaving ? 'Menyimpan…' : 'Simpan Draft Surat'}</button></div>
      </form>
    </div></ModalPortal>}
    {selected&&<ModalPortal><div className="modal-overlay z-[80]" onMouseDown={e=>{if(e.target===e.currentTarget)setSelected(null);}}>
      <section role="dialog" aria-modal="true" className="modal-panel modal-panel-enter kepalatu-modal-large">
        <div className="modal-header flex items-start justify-between gap-3 border-b border-line"><div className="min-w-0"><p className="text-xs font-semibold text-brand-700">{selected.id}</p><h2 className="mt-1 text-lg font-bold">{selected.title}</h2></div><button onClick={()=>setSelected(null)} className="icon-button" aria-label="Tutup"><X size={18}/></button></div>
        <div className="modal-content space-y-3 text-sm"><p><span className="text-muted">Penanggung jawab: </span><strong>{selected.assignee || selected.owner}</strong></p><p><span className="text-muted">Unit: </span><strong>{selected.unit}</strong></p><p><span className="text-muted">Tanggal: </span><strong>{selected.date}</strong></p><p><span className="text-muted">Tenggat: </span><strong>{selected.due}</strong></p>{selected.module==='monitoring'&&<><p><span className="text-muted">Prioritas: </span><strong>{selected.priority}</strong></p><p><span className="text-muted">Ditugaskan oleh: </span><strong>{selected.assignedBy || 'Kepala TU'}</strong></p></>}<p><span className="text-muted">Detail: </span>{selected.detail}</p>{selected.source==='operator-dapodik'&&<><p><span className="text-muted">NIS: </span><strong>{selected.nis||'—'}</strong></p><p><span className="text-muted">Nama orang tua / wali: </span><strong>{selected.parentName||'—'}</strong></p><p><span className="text-muted">Sekolah asal / tujuan: </span><strong>{selected.destination||'—'}</strong></p><p><span className="text-muted">Surat permohonan: </span><strong className="break-all">{selected.attachmentName||'Nama berkas tidak tercatat'}</strong></p></>}
          {selected.module==='mutasi'&&<><p><span className="text-muted">Tanggal: </span><strong>{selected.date||'—'}</strong></p><p><span className="text-muted">Nama siswa: </span><strong>{selected.student||selected.studentName||'—'}</strong></p><p><span className="text-muted">Jenis: </span><strong>{normalizeMutationType(selected.type)||'—'}</strong></p><p><span className="text-muted">NIS / Kelas: </span><strong>{(selected.nis||'—')+' · '+(selected.className||'—')}</strong></p><p><span className="text-muted">Sekolah asal / tujuan: </span><strong>{selected.destination||'—'}</strong></p><p><span className="text-muted">Keterangan: </span><strong>{selected.reason||'—'}</strong></p></>}
          {selected.source==='staff-tu'&&selected.requestType==='ppdb'&&<><p><span className="text-muted">NISN: </span><strong>{selected.nisn||'—'}</strong></p><p><span className="text-muted">Asal sekolah: </span><strong>{selected.origin||'—'}</strong></p><p><span className="text-muted">Pilihan jurusan: </span><strong>{selected.major||'—'}</strong></p><p><span className="text-muted">Kontak orang tua: </span><strong>{selected.phone||'—'}</strong></p><p><span className="text-muted">Checklist berkas: </span><strong>{['kk','akta','ijazah','photo'].filter((key)=>selected.docs?.[key]).length}/4 lengkap</strong></p><div className="space-y-1"><span className="text-muted">Berkas:</span>{[['kk','Kartu Keluarga'],['akta','Akta Kelahiran'],['ijazah','Ijazah / SKL'],['photo','Pas Foto']].map(([key,label])=>{const file=(selected.docFiles||selected.documentNames||{})[key];return file?.url?<a key={key} href={file.url} target="_blank" rel="noreferrer" className="block font-semibold text-brand-700 underline">{label}: {file.name}</a>:<span key={key} className="block text-xs text-muted">{label}: {file?.name||'Belum tercatat'}</span>;})}</div></>}
          {selected.source==='waka-kesiswaan'&&selected.requestType==='rekomendasi-bk'&&<><p><span className="text-muted">Nomor rekomendasi BK: </span><strong>{selected.recommendationNo||'—'}</strong></p><p><span className="text-muted">Nama siswa: </span><strong>{selected.student||'—'}</strong></p><p><span className="text-muted">NIS / Kelas: </span><strong>{(selected.nis||'—')+' · '+(selected.className||'—')}</strong></p><p><span className="text-muted">Jenis rekomendasi: </span><strong>{selected.type||'—'}</strong></p><p><span className="text-muted">Dasar: </span><strong>{selected.reason||'—'}</strong></p><p><span className="text-muted">Rekomendasi Guru BK: </span><strong>{selected.recommendation||'—'}</strong></p><p className="rounded-lg bg-slate-50 p-3 text-xs text-muted">Kepala TU memproses surat resmi dan nomor surat. Nomor rekomendasi BK bukan nomor surat sekolah.</p></>}
          {selected.source==='staff-tu'&&(selected.approvalNote||selected.decisionNote)&&<p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800"><strong>Catatan keputusan:</strong> {selected.approvalNote||selected.decisionNote}</p>}{selected.module==='surat'&&<><p><span className="text-muted">Kategori: </span><strong>{selected.letterCategory}</strong></p><p><span className="text-muted">Nomor draft: </span><strong>{selected.number}</strong></p><p><span className="text-muted">Penerima: </span><strong>{selected.recipient}</strong></p></>}<p><span className="text-muted">Status: </span><Pill value={selected.status}/></p></div>
        <div className="modal-footer flex flex-wrap justify-end gap-2 border-t border-line bg-slate-50">
          <button onClick={()=>setSelected(null)} className="button-secondary min-h-10">Tutup</button>
          {selected.source==='waka-kesiswaan'&&selected.requestType==='rekomendasi-bk'&&selected.status==='Disetujui'&&<button onClick={()=>{setSelected(null);open('surat');}} className="button-primary min-h-10 gap-2"><FileText size={15}/>Buka Persuratan Kepala TU</button>}
          {selected.source!=='staff-tu'&&selected.module==='surat'&&selected.status==='Draft'&&<button onClick={()=>updateStatus(selected.id,selected.requiresPrincipalSignature?'Menunggu TTD Kepala Sekolah':'Terbit')} disabled={statusUpdatingIds.includes(String(selected.id))} className="button-primary min-h-10 gap-2"><Check size={15}/>{selected.requiresPrincipalSignature?'Ajukan TTD Kepala Sekolah':'Terbitkan Surat'}</button>}{selected.source!=='staff-tu'&&selected.module==='surat'&&selected.status==='Menunggu TTD Kepala Sekolah'&&<><span className="self-center text-xs font-semibold text-amber-700">Menunggu tanda tangan Kepala Sekolah</span><button onClick={()=>updateStatus(selected.id,'Terbit')} disabled={statusUpdatingIds.includes(String(selected.id))} className="button-primary min-h-10 gap-2"><Check size={15}/>Konfirmasi TTD & Terbitkan</button></>}{selected.source!=='staff-tu'&&selected.module==='surat'&&selected.status==='Terbit'&&<button onClick={async()=>{try{const printable=await api.kepalaTULetterPrint(selected.id,token);setPrintLetter(printable);}catch(error){window.alert(error.message||'Surat tidak dapat dicetak.');}}} disabled={statusUpdatingIds.includes(String(selected.id))} className="button-secondary min-h-10 gap-2"><FileText size={15}/>Pratinjau & Cetak Surat</button>}{selected.source==='staff-tu'&&selected.requestType==='ppdb'&&['persetujuan','ppdb'].includes(selected.module)&&(selected.status.includes('Menunggu')||selected.status.includes('Pending'))&&<><button onClick={()=>updateStatus(selected.id,'Perlu Dilengkapi')} disabled={statusUpdatingIds.includes(String(selected.id))} className="button-secondary min-h-10 gap-2"><X size={15}/>Minta Perbaikan</button><button onClick={()=>updateStatus(selected.id,'Disetujui')} disabled={statusUpdatingIds.includes(String(selected.id))} className="button-primary min-h-10 gap-2"><Check size={15}/>Setujui Verifikasi</button></>}
          {selected.source !== 'staff-tu' && (selected.status.includes('Menunggu')||selected.status.includes('Pending')) && selected.module!=='surat' && selected.module!=='monitoring' && <><button onClick={()=>updateStatus(selected.id,'Ditolak')} disabled={statusUpdatingIds.includes(String(selected.id))} className="button-secondary min-h-10 gap-2"><X size={15}/>Tolak / Kembalikan</button><button onClick={()=>updateStatus(selected.id,selected.module==='monitoring'?'Selesai':'Disetujui')} disabled={statusUpdatingIds.includes(String(selected.id))} className="button-primary min-h-10 gap-2"><Check size={15}/>{selected.requestType==='rekomendasi-bk'?'Terima untuk penerbitan surat':selected.module==='monitoring'?'Tandai Selesai':'Setujui'}</button></>}
          {selected.module==='monitoring'&&selected.status==='Menunggu Pemeriksaan'&&<><button onClick={()=>updateStatus(selected.id,'Revisi')} disabled={statusUpdatingIds.includes(String(selected.id))} className="button-secondary min-h-10 gap-2"><X size={15}/>Kembalikan Revisi</button><button onClick={()=>updateStatus(selected.id,'Selesai')} disabled={statusUpdatingIds.includes(String(selected.id))} className="button-primary min-h-10 gap-2"><CheckCircle2 size={15}/>Setujui Penyelesaian</button></>}
          {selected.module==='monitoring'&&['Ditugaskan','Berjalan','Revisi'].includes(selected.status)&&<button onClick={()=>updateStatus(selected.id,'Dibatalkan')} disabled={statusUpdatingIds.includes(String(selected.id))} className="button-secondary min-h-10">Batalkan Tugas</button>}
          {!selected.status.includes('Menunggu')&&!selected.status.includes('Pending')&&selected.module!=='surat'&&selected.module!=='monitoring'&&selected.module!=='mutasi'&&selected.module!=='persetujuan'&&<button onClick={()=>updateStatus(selected.id,'Selesai')} disabled={statusUpdatingIds.includes(String(selected.id))} className="button-primary min-h-10 gap-2"><CheckCircle2 size={15}/>Tandai Selesai</button>}
        </div>
      </section>
    </div></ModalPortal>}
    {decisionPrompt&&<ModalPortal><div className="modal-overlay z-[95]" onMouseDown={(event)=>{if(event.target===event.currentTarget)setDecisionPrompt(null);}}>
      <form onSubmit={saveApplicantDecision} aria-busy={decisionSaving || undefined} className="modal-panel modal-panel-enter kepalatu-modal-large">
        <div className="modal-header flex items-start justify-between gap-3 border-b border-line">
          <div className="min-w-0"><p className="text-xs font-semibold text-brand-700">VERIFIKASI SPMB</p><h2 className="mt-1 text-lg font-bold text-ink">{decisionPrompt.next==='Ditolak'?'Alasan Penolakan Pendaftar':'Berkas / Perbaikan yang Harus Dilengkapi'}</h2><p className="mt-1 text-xs leading-5 text-muted">Catatan ini akan disimpan bersama keputusan verifikasi.</p></div>
          <button type="button" onClick={()=>setDecisionPrompt(null)} disabled={decisionSaving} className="icon-button shrink-0 disabled:opacity-50" aria-label="Tutup"><X size={18}/></button>
        </div>
        <div className="modal-content">
          <label className="block"><span className="form-label">Catatan keputusan *</span><textarea required rows={5} autoFocus value={decisionPrompt.note} onChange={(event)=>setDecisionPrompt((old)=>({...old,note:event.target.value}))} className="field-control min-h-32 resize-y" placeholder={decisionPrompt.next==='Ditolak'?'Tuliskan alasan penolakan secara jelas…':'Tuliskan dokumen atau perbaikan yang perlu dilengkapi…'}/></label>
        </div>
        <div className="modal-footer flex justify-end gap-2 border-t border-line bg-slate-50">
          <button type="button" onClick={()=>setDecisionPrompt(null)} disabled={decisionSaving} className="button-secondary min-h-10 disabled:opacity-50">Batal</button>
          <button type="submit" disabled={decisionSaving} className="button-primary min-h-10 disabled:opacity-50">{decisionSaving ? 'Menyimpan…' : 'Simpan Keputusan'}</button>
        </div>
      </form>
    </div></ModalPortal>}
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
