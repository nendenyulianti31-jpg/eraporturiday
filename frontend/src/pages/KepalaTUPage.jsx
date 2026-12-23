import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search, ClipboardList, CheckCircle2, Clock3, FileText, Users, ArrowLeftRight,
  Package, GraduationCap, Archive, Eye, Check, X, Download, Filter, ChevronRight
} from 'lucide-react';

const APPROVALS_STORAGE_KEY = 'siakad.kepala-tu.approvals.preview.v1';
const LETTER_CATEGORIES = [
  { label: 'Administrasi Kesiswaan', items: [
    ['Surat Keterangan Aktif Sekolah', true], ['Surat Keterangan Berkelakuan Baik', true],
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

function readOperatorApprovals() {
  try {
    const value = JSON.parse(window.localStorage.getItem(APPROVALS_STORAGE_KEY) || '[]');
    return Array.isArray(value) ? value : [];
  } catch { return []; }
}

function currentRomanMonth(value) {
  const month = Number(String(value || '').slice(5, 7)) || new Date().getMonth() + 1;
  return ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'][month - 1] || 'I';
}

const SEED = [
  { id:'TU-0261', module:'monitoring', title:'Pembaruan data siswa kelas X RPL.1', owner:'Rina Amelia', unit:'Data Master', date:'2026-12-23', due:'2026-12-24', status:'Berjalan', priority:'Normal', detail:'Pemeriksaan kesesuaian identitas dan penempatan kelas.' },
  { id:'TU-0262', module:'monitoring', title:'Arsip surat masuk dari Cabang Dinas', owner:'Dedi Kurnia', unit:'Surat Menyurat', date:'2026-12-23', due:'2026-12-23', status:'Menunggu Pemeriksaan', priority:'Tinggi', detail:'Surat perlu dicatat, diberi disposisi, dan diteruskan kepada unit terkait.' },
  { id:'ADM-014', module:'persetujuan', title:'Perubahan alamat peserta didik', owner:'Rina Amelia', unit:'Data Master', date:'2026-12-22', due:'2026-12-24', status:'Menunggu Persetujuan', priority:'Normal', detail:'Permohonan perubahan alamat disertai dokumen pendukung.' },
  { id:'ADM-015', module:'persetujuan', title:'Pengajuan pengadaan perlengkapan bengkel', owner:'Agus Setiawan', unit:'Inventaris', date:'2026-12-22', due:'2026-12-26', status:'Menunggu Persetujuan', priority:'Tinggi', detail:'Pengajuan kebutuhan alat praktik untuk kegiatan pembelajaran.' },
  { id:'MUT-008', module:'mutasi', title:'Mutasi masuk - Fajar Ramadhan', owner:'Rina Amelia', unit:'Kelas XI RPL.1', date:'2026-12-20', due:'2026-12-24', status:'Menunggu Persetujuan', priority:'Normal', detail:'Berkas pindah masuk telah diperiksa oleh Staf TU.' },
  { id:'SUR-031', module:'surat', title:'Surat permohonan kerja sama', owner:'Dedi Kurnia', unit:'Surat Keluar', date:'2026-12-23', due:'2026-12-24', status:'Menunggu Disposisi', priority:'Normal', detail:'Surat perlu ditelaah dan diarahkan kepada unit penanggung jawab.' },
  { id:'ARS-012', module:'arsip', title:'Pembaruan arsip kepegawaian', owner:'Siti Nurhaliza', unit:'Kepegawaian', date:'2026-12-19', due:'2026-12-27', status:'Menunggu Pemeriksaan', priority:'Normal', detail:'Pemeriksaan kelengkapan berkas kepegawaian dan masa berlaku dokumen.' },
  { id:'INV-019', module:'inventaris', title:'Perbaikan mesin praktik TKR', owner:'Agus Setiawan', unit:'Bengkel TKR', date:'2026-12-21', due:'2026-12-26', status:'Menunggu Persetujuan', priority:'Tinggi', detail:'Usulan perbaikan aset dan estimasi kebutuhan pemeliharaan.' },
  { id:'PPDB-041', module:'ppdb', title:'Verifikasi berkas calon peserta didik', owner:'Rina Amelia', unit:'SPMB 2027/2028', date:'2026-12-22', due:'2026-12-25', status:'Menunggu Pemeriksaan', priority:'Normal', detail:'Pemeriksaan akhir hasil verifikasi berkas pendaftar.' },
  { id:'MST-021', module:'master', title:'Data peserta didik - NIS 26041', owner:'Rina Amelia', unit:'X TKR.1', date:'2026-12-23', due:'2026-12-25', status:'Perlu Dilengkapi', priority:'Normal', detail:'Terdapat satu kolom administrasi yang perlu dilengkapi.' },
  { id:'LAP-001', module:'laporan', title:'Rekap pekerjaan administrasi', owner:'Kepala TU', unit:'Semua unit', date:'2026-12-23', due:'2026-12-23', status:'Tersedia', priority:'—', detail:'Rekap ringkas aktivitas administrasi periode berjalan.' }
];

const MODULES = {
  monitoring:{ title:'Monitoring Pekerjaan TU', description:'Pantau pembagian tugas, penanggung jawab, tenggat, dan penyelesaian pekerjaan.', action:'Tugaskan Pekerjaan', columns:['ID Tugas','Pekerjaan','Penanggung Jawab','Unit','Tenggat','Status'] },
  persetujuan:{ title:'Persetujuan Administrasi', description:'Periksa pengajuan administrasi sebelum diteruskan ke modul terkait.', action:'', columns:['Nomor','Pengajuan','Diajukan Oleh','Tanggal','Prioritas','Status'] },
  master:{ title:'Data Master Siswa & PTK', description:'Tinjau kelengkapan dan konsistensi data administrasi siswa serta PTK.', action:'', columns:['Nomor','Catatan Pemeriksaan','Petugas','Unit','Tanggal','Status'] },
  mutasi:{ title:'Mutasi Siswa', description:'Tinjau permohonan mutasi masuk, mutasi keluar, dan perubahan status siswa.', action:'', columns:['Nomor Mutasi','Nama / Pengajuan','Diproses Oleh','Kelas / Unit','Tanggal','Status'] },
  surat:{ title:'Surat Menyurat & Disposisi', description:'Tinjau surat masuk dan keluar, lalu berikan disposisi kepada unit terkait.', action:'', columns:['Nomor Surat','Perihal','Petugas','Jenis','Tanggal','Status'] },
  arsip:{ title:'Kepegawaian & Arsip', description:'Awasi kelengkapan arsip administrasi kepegawaian dan dokumen sekolah.', action:'', columns:['Nomor','Dokumen','Petugas','Unit','Tanggal','Status'] },
  inventaris:{ title:'Inventaris & Sarpras', description:'Tinjau kondisi aset, kebutuhan pemeliharaan, dan pengajuan sarana prasarana.', action:'', columns:['Nomor','Pengajuan / Aset','Petugas','Lokasi','Tanggal','Status'] },
  ppdb:{ title:'PPDB / SPMB', description:'Pantau hasil pemeriksaan dokumen pendaftar dan validasi administrasi.', action:'', columns:['Nomor','Pendaftar / Proses','Petugas','Periode','Tanggal','Status'] },
  laporan:{ title:'Laporan Administrasi', description:'Rekap pekerjaan dan hasil layanan administrasi berdasarkan periode.', action:'', columns:['Kategori','Periode','Penanggung Jawab','Jumlah Catatan','Status'] }
};

function rowCells(row, module) {
  if (module === 'monitoring') return [row.id,row.title,row.owner,row.unit,row.due,row.status];
  if (module === 'persetujuan') return [row.id,row.title,row.owner,row.date,row.priority,row.status];
  if (module === 'laporan') return [row.unit,row.date,row.owner,'1 catatan',row.status];
  if (module === 'surat') return [row.number || row.id,row.title,row.owner,row.letterCategory || 'Surat',row.date,row.status];
  if (module === 'mutasi') return [row.id,row.title,row.owner,row.unit,row.date,row.status];
  if (module === 'inventaris') return [row.id,row.title,row.owner,row.unit,row.date,row.status];
  if (module === 'ppdb') return [row.id,row.title,row.owner,row.unit,row.date,row.status];
  return [row.id,row.title,row.owner,row.unit,row.date,row.status];
}

const NAV = [
  ['monitoring','Monitoring Pekerjaan TU'],['persetujuan','Persetujuan Administrasi'],
  ['master','Data Master Siswa & PTK'],['mutasi','Mutasi Siswa'],['surat','Surat Menyurat & Disposisi'],
  ['arsip','Kepegawaian & Arsip'],['inventaris','Inventaris & Sarpras'],['ppdb','PPDB / SPMB'],['laporan','Laporan Administrasi']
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
  const [params,setParams]=useSearchParams();
  const module=params.get('module')||'';
  const [rows,setRows]=useState(() => {
    const shared = readOperatorApprovals();
    const ids = new Set(shared.map((item) => item.id));
    return [...shared, ...SEED.filter((item) => !ids.has(item.id))];
  });
  const [query,setQuery]=useState('');
  const [status,setStatus]=useState('Semua');
  const [selected,setSelected]=useState(null);
  const [letterModal,setLetterModal]=useState(false);
  const [letterCategory,setLetterCategory]=useState(LETTER_CATEGORIES[0].label);
  const [letterType,setLetterType]=useState(LETTER_CATEGORIES[0].items[0][0]);
  const [letterFields,setLetterFields]=useState({ date: '2026-12-23', recipient: '', identity: '', className: '', purpose: '', notes: '' });
  const [letterRequiresSignature,setLetterRequiresSignature]=useState(true);
  const current=MODULES[module];
  const visible=useMemo(()=>rows.filter(r=>(!module||r.module===module)&&[r.id,r.title,r.owner,r.unit,r.letterCategory,r.letterType,r.number].join(' ').toLowerCase().includes(query.toLowerCase())&&(status==='Semua'||r.status===status)),[rows,module,query,status]);
  const pending=rows.filter(r=>r.status.includes('Menunggu')||r.status.includes('Pending')).length;
  useEffect(() => {
    const refresh = () => {
      const shared = readOperatorApprovals();
      setRows((currentRows) => {
        const ids = new Set(currentRows.map((item) => item.id));
        const byId = new Map(shared.map((item) => [item.id, item]));
        return [...shared.filter((item) => !ids.has(item.id)), ...currentRows.map((item) => byId.get(item.id) || item)];
      });
    };
    window.addEventListener('storage', refresh);
    window.addEventListener('siakad:approval-updated', refresh);
    return () => {
      window.removeEventListener('storage', refresh);
      window.removeEventListener('siakad:approval-updated', refresh);
    };
  }, []);
  const updateStatus=(id,next)=>{
    setRows((old)=>old.map((r)=>r.id===id?{...r,status:next}:r));
    const target=rows.find((r)=>r.id===id);
    if(target?.source==='operator-dapodik'){
      try {
        const shared=readOperatorApprovals().map((item)=>item.id===id?{...item,status:next}:item);
        window.localStorage.setItem(APPROVALS_STORAGE_KEY,JSON.stringify(shared));
        window.dispatchEvent(new CustomEvent('siakad:approval-updated'));
      } catch { /* preview storage may be unavailable */ }
    }
    setSelected(null);
  };
  const open=(key)=>{setQuery('');setStatus('Semua');setParams(key?{module:key}:{});};
  const openLetterComposer = () => {
    const category = LETTER_CATEGORIES.find((item) => item.label === letterCategory) || LETTER_CATEGORIES[0];
    const template = category.items.find((item) => item[0] === letterType) || category.items[0];
    setLetterRequiresSignature(Boolean(template[1]));
    setLetterFields({ date: '2026-12-23', recipient: '', identity: '', className: '', purpose: '', notes: '' });
    setLetterModal(true);
  };
  const saveLetter = (event) => {
    event.preventDefault();
    const category = LETTER_CATEGORIES.find((item) => item.label === letterCategory) || LETTER_CATEGORIES[0];
    const template = category.items.find((item) => item[0] === letterType) || category.items[0];
    if (!letterFields.recipient.trim()) return;
    const year = String(letterFields.date || '2026-12-23').slice(0,4);
    const count = rows.filter((item) => item.module === 'surat' && String(item.date || '').startsWith(year)).length + 1;
    const number = '421.5/' + String(count).padStart(3,'0') + '/SMK-TH/' + currentRomanMonth(letterFields.date) + '/' + year;
    const record = {
      id: 'SUR-' + Date.now(), module: 'surat', title: letterType, letterType,
      letterCategory, number, owner: 'Kepala TU', unit: letterCategory,
      date: letterFields.date, due: letterFields.date, priority: 'Normal',
      status: 'Draft', requiresPrincipalSignature: Boolean(template[1]),
      recipient: letterFields.recipient, identity: letterFields.identity, className: letterFields.className,
      purpose: letterFields.purpose, detail: [letterFields.recipient,letterFields.identity,letterFields.className,letterFields.purpose,letterFields.notes].filter(Boolean).join(' · ')
    };
    setRows((currentRows) => [record, ...currentRows]);
    setLetterModal(false);
    setSelected(record);
  };
  const title=current?.title||'Ringkasan Kepala TU';

  return <div className="mx-auto w-full max-w-7xl space-y-5">
    <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div><p className="text-xs font-semibold text-brand-700">KEPALA TATA USAHA</p><h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">{title}</h1></div>
      <div className="flex flex-wrap gap-2">{module==='surat'&&<button onClick={openLetterComposer} className="button-primary min-h-10 gap-2"><FileText size={15}/>Buat Surat</button>}{current&&<button onClick={()=>open('')} className="button-secondary min-h-10 self-start">Kembali ke Ringkasan</button>}</div>
    </header>
    <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900"><strong>Mode preview.</strong> Data dan persetujuan masih simulasi di browser, belum tersimpan ke database SIAKAD.</div>
    {!current ? <div className="space-y-5">
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-line bg-white p-4"><p className="text-xs text-muted">Total pekerjaan</p><p className="mt-2 text-2xl font-bold tabular-nums">{rows.length}</p></div>
        <div className="rounded-2xl border border-line bg-white p-4"><p className="text-xs text-muted">Menunggu tindak lanjut</p><p className="mt-2 text-2xl font-bold tabular-nums">{pending}</p></div>
        <div className="rounded-2xl border border-line bg-white p-4"><p className="text-xs text-muted">Staf terlibat</p><p className="mt-2 text-2xl font-bold tabular-nums">{new Set(rows.map(r=>r.owner)).size}</p></div>
        <div className="rounded-2xl border border-line bg-white p-4"><p className="text-xs text-muted">Selesai / disetujui</p><p className="mt-2 text-2xl font-bold tabular-nums">{rows.filter(r=>['Selesai','Disetujui'].includes(r.status)).length}</p></div>
      </section>
      <section className="rounded-2xl border border-line bg-white p-4">
        <div className="mb-3 flex items-center justify-between gap-2"><div><h2 className="text-sm font-bold text-ink">Perlu ditindaklanjuti</h2></div><Pill value={pending+' menunggu'}/></div>
        <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm"><thead className="bg-slate-50 text-[11px] uppercase text-muted"><tr>{['ID','Pekerjaan','Penanggung Jawab','Tenggat','Status','Aksi'].map(x=><th key={x} className="px-3 py-3">{x}</th>)}</tr></thead><tbody className="divide-y divide-line">{rows.filter(r=>r.status.includes('Menunggu')||r.status.includes('Pending')).map(r=><tr key={r.id}><td className="px-3 py-3 text-xs font-semibold">{r.id}</td><td className="px-3 py-3 font-medium">{r.title}</td><td className="px-3 py-3">{r.owner}</td><td className="px-3 py-3 whitespace-nowrap">{r.due}</td><td className="px-3 py-3"><Pill value={r.status}/></td><td className="px-3 py-3"><button onClick={()=>setSelected(r)} className="icon-button" title="Tinjau"><Eye size={16}/></button></td></tr>)}</tbody></table></div>
      </section>
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {NAV.map(([key,label])=><button key={key} onClick={()=>open(key)} className="flex min-h-16 items-center gap-3 rounded-xl border border-line bg-white p-4 text-left transition hover:border-brand-300 hover:bg-brand-50/30"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-700"><ClipboardList size={18}/></span><span className="min-w-0 flex-1 text-sm font-semibold">{label}</span><ChevronRight size={16} className="text-muted"/></button>)}
      </section>
    </div> : <section className="rounded-2xl border border-line bg-white p-4">
      {module==='surat'&&<div className="mb-4 rounded-xl border border-line bg-slate-50/70 p-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-sm font-semibold text-ink">Katalog Template Surat</h2><p className="mt-1 text-xs text-muted">24 jenis surat, dikelompokkan dalam empat kategori.</p></div><span className="text-xs font-semibold text-brand-700">4 kategori · 24 template</span></div>
        <div className="mt-3 flex flex-wrap gap-2">{LETTER_CATEGORIES.map((item)=><span key={item.label} className="rounded-full border border-line bg-white px-3 py-1.5 text-xs text-slate-600">{item.label} · {item.items.length}</span>)}</div>
      </div>}
      <div className="mb-3 flex flex-col gap-2 lg:flex-row">
        <label className="relative min-w-0 flex-1"><Search size={16} className="absolute left-3 top-3 text-muted"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Cari nomor, pekerjaan, petugas, atau unit..." className="field-control min-h-10 pl-9"/></label>
        <select value={status} onChange={e=>setStatus(e.target.value)} className="field-control min-h-10 lg:w-56"><option>Semua</option>{[...new Set(rows.filter(r=>r.module===module).map(r=>r.status))].map(v=><option key={v}>{v}</option>)}</select>
        <button onClick={()=>exportCsv(visible)} className="button-secondary min-h-10 gap-2"><Download size={15}/>Ekspor CSV</button>
      </div>
      <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-muted"><tr>{(current.columns||[]).map(x=><th key={x} className="px-3 py-3">{x}</th>)}<th className="px-3 py-3 text-right">Aksi</th></tr></thead><tbody className="divide-y divide-line">{visible.map(r=><tr key={r.id} className="hover:bg-slate-50/70">{rowCells(r,module).map((cell,i)=><td key={i} className="px-3 py-3">{i===rowCells(r,module).length-1?<Pill value={cell}/>:cell}</td>)}<td className="px-3 py-3 text-right"><button onClick={()=>setSelected(r)} className="icon-button" title="Tinjau detail"><Eye size={16}/></button></td></tr>)}</tbody></table></div>
      {!visible.length&&<div className="py-12 text-center text-sm text-muted">Tidak ada data yang cocok.</div>}
    </section>}
    {letterModal&&<div className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-950/50 p-4" onMouseDown={(event)=>{if(event.target===event.currentTarget)setLetterModal(false);}}>
      <form onSubmit={saveLetter} className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-line p-5"><div><p className="text-xs font-semibold text-brand-700">PERSURATAN KEPALA TU</p><h2 className="mt-1 text-lg font-bold">Buat Surat dari Template</h2></div><button type="button" onClick={()=>setLetterModal(false)} className="icon-button" aria-label="Tutup"><X size={18}/></button></div>
        <div className="grid gap-3 p-5 sm:grid-cols-2">
          <label className="block"><span className="form-label">Kategori Surat</span><select value={letterCategory} onChange={(event)=>{const next=event.target.value;setLetterCategory(next);const group=LETTER_CATEGORIES.find((item)=>item.label===next);const first=group?.items[0];setLetterType(first?.[0]||'');setLetterRequiresSignature(Boolean(first?.[1]));}} className="field-control min-h-10">{LETTER_CATEGORIES.map((item)=><option key={item.label}>{item.label}</option>)}</select></label>
          <label className="block"><span className="form-label">Jenis Surat</span><select value={letterType} onChange={(event)=>{setLetterType(event.target.value);const group=LETTER_CATEGORIES.find((item)=>item.label===letterCategory);setLetterRequiresSignature(Boolean(group?.items.find((item)=>item[0]===event.target.value)?.[1]));}} className="field-control min-h-10">{(LETTER_CATEGORIES.find((item)=>item.label===letterCategory)?.items||[]).map(([label])=><option key={label}>{label}</option>)}</select></label>
          <label className="block"><span className="form-label">Tanggal Surat</span><input required type="date" value={letterFields.date} onChange={(event)=>setLetterFields((old)=>({...old,date:event.target.value}))} className="field-control min-h-10"/></label>
          <label className="block"><span className="form-label">Nama Penerima / Instansi</span><input required value={letterFields.recipient} onChange={(event)=>setLetterFields((old)=>({...old,recipient:event.target.value}))} className="field-control min-h-10" placeholder="Nama siswa, orang tua, perusahaan, atau instansi"/></label>
          <label className="block"><span className="form-label">NIS / NIP / Identitas (opsional)</span><input value={letterFields.identity} onChange={(event)=>setLetterFields((old)=>({...old,identity:event.target.value}))} className="field-control min-h-10"/></label>
          <label className="block"><span className="form-label">Kelas / Unit (opsional)</span><input value={letterFields.className} onChange={(event)=>setLetterFields((old)=>({...old,className:event.target.value}))} className="field-control min-h-10"/></label>
          <label className="block sm:col-span-2"><span className="form-label">Keperluan / Isi Pokok</span><textarea rows={3} value={letterFields.purpose} onChange={(event)=>setLetterFields((old)=>({...old,purpose:event.target.value}))} className="field-control min-h-24 resize-y"/></label>
          <label className="block sm:col-span-2"><span className="form-label">Catatan tambahan</span><textarea rows={2} value={letterFields.notes} onChange={(event)=>setLetterFields((old)=>({...old,notes:event.target.value}))} className="field-control min-h-20 resize-y"/></label>
          <div className="rounded-xl bg-slate-50 p-3 text-xs text-muted sm:col-span-2">Nomor surat dibuat otomatis sebagai nomor draft preview. Perlu tanda tangan Kepala Sekolah: {letterRequiresSignature?'Ya':'Tidak'}.</div>
        </div>
        <div className="flex justify-end gap-2 border-t border-line bg-slate-50 p-4"><button type="button" onClick={()=>setLetterModal(false)} className="button-secondary min-h-10">Batal</button><button type="submit" className="button-primary min-h-10">Simpan Draft Surat</button></div>
      </form>
    </div>}
    {selected&&<div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4" onMouseDown={e=>{if(e.target===e.currentTarget)setSelected(null);}}>
      <section role="dialog" aria-modal="true" className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-line p-5"><div><p className="text-xs font-semibold text-brand-700">{selected.id}</p><h2 className="mt-1 text-lg font-bold">{selected.title}</h2></div><button onClick={()=>setSelected(null)} className="icon-button" aria-label="Tutup"><X size={18}/></button></div>
        <div className="space-y-3 p-5 text-sm"><p><span className="text-muted">Penanggung jawab: </span><strong>{selected.owner}</strong></p><p><span className="text-muted">Unit: </span><strong>{selected.unit}</strong></p><p><span className="text-muted">Tanggal: </span><strong>{selected.date}</strong></p><p><span className="text-muted">Tenggat: </span><strong>{selected.due}</strong></p><p><span className="text-muted">Detail: </span>{selected.detail}</p>{selected.source==='operator-dapodik'&&<><p><span className="text-muted">NIS: </span><strong>{selected.nis||'—'}</strong></p><p><span className="text-muted">Nama orang tua / wali: </span><strong>{selected.parentName||'—'}</strong></p><p><span className="text-muted">Sekolah asal / tujuan: </span><strong>{selected.destination||'—'}</strong></p><p><span className="text-muted">Surat permohonan: </span><strong className="break-all">{selected.attachmentName||'Nama berkas tidak tercatat'}</strong></p></>}{selected.module==='surat'&&<><p><span className="text-muted">Kategori: </span><strong>{selected.letterCategory}</strong></p><p><span className="text-muted">Nomor draft: </span><strong>{selected.number}</strong></p><p><span className="text-muted">Penerima: </span><strong>{selected.recipient}</strong></p></>}<p><span className="text-muted">Status: </span><Pill value={selected.status}/></p></div>
        <div className="flex flex-wrap justify-end gap-2 border-t border-line bg-slate-50 p-4">
          <button onClick={()=>setSelected(null)} className="button-secondary min-h-10">Tutup</button>
          {selected.module==='surat'&&selected.status==='Draft'&&<button onClick={()=>updateStatus(selected.id,selected.requiresPrincipalSignature?'Menunggu TTD Kepala Sekolah':'Terbit')} className="button-primary min-h-10 gap-2"><Check size={15}/>{selected.requiresPrincipalSignature?'Ajukan TTD Kepala Sekolah':'Terbitkan Surat'}</button>}{selected.module==='surat'&&selected.status==='Menunggu TTD Kepala Sekolah'&&<span className="self-center text-xs font-semibold text-amber-700">Menunggu tanda tangan Kepala Sekolah</span>}{selected.module==='surat'&&selected.status==='Terbit'&&<button onClick={()=>window.print()} className="button-secondary min-h-10 gap-2"><FileText size={15}/>Cetak Surat</button>}{(selected.status.includes('Menunggu')||selected.status.includes('Pending'))&&selected.module!=='surat'&&<><button onClick={()=>updateStatus(selected.id,'Ditolak')} className="button-secondary min-h-10 gap-2"><X size={15}/>Tolak / Kembalikan</button><button onClick={()=>updateStatus(selected.id,selected.module==='monitoring'?'Selesai':'Disetujui')} className="button-primary min-h-10 gap-2"><Check size={15}/>{selected.module==='monitoring'?'Tandai Selesai':'Setujui'}</button></>}
          {!selected.status.includes('Menunggu')&&!selected.status.includes('Pending')&&selected.module!=='surat'&&<button onClick={()=>updateStatus(selected.id,'Selesai')} className="button-primary min-h-10 gap-2"><CheckCircle2 size={15}/>Tandai Selesai</button>}
        </div>
      </section>
    </div>}
  </div>;
}
