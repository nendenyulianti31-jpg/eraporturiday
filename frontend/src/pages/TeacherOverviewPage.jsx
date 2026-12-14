import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { Activity, Award, BarChart3, BookOpen, RefreshCw, TrendingDown, TrendingUp, Users } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';

const fmt = (value) => value == null ? '—' : Number(value).toLocaleString('id-ID', { maximumFractionDigits: 2 });
const pct = (n,d) => d ? Math.round(n/d*100) : 0;

export default function TeacherOverviewPage() {
  const { token } = useAuth();
  const [assignments,setAssignments] = useState([]);
  const [subjects,setSubjects] = useState([]);
  const [term,setTerm] = useState(null);
  const [busy,setBusy] = useState(true);
  const [error,setError] = useState('');
  const load = useCallback(async () => {
    setBusy(true); setError('');
    try {
      const result = await api.teacherAssignments(token);
      const list = result.assignments || [];
      setAssignments(list); setTerm(result.term || null);
      const collected = await Promise.all(list.map(async (a) => {
        const data = await api.teacherGradeList(a.class.classId,a.subject.subjectId,token);
        return { assignment:a, students:data.students || [] };
      }));
      setSubjects(collected);
    } catch (e) { setError(e.message || 'Ringkasan nilai belum dapat dimuat.'); }
    finally { setBusy(false); }
  },[token]);
  useEffect(()=>{load();},[load]);

  const stats = useMemo(() => {
    const entries = subjects.flatMap(({assignment,students}) => students.map(({student,grade})=>({assignment,student,grade})));
    const finals = entries.filter(x=>x.grade?.status==='FINAL' && Number.isFinite(Number(x.grade.finalScore)));
    const scores = finals.map(x=>Number(x.grade.finalScore));
    const uniqueStudents = new Set(entries.map(x=>x.student?.studentId).filter(Boolean));
    const uniqueClasses = new Set(entries.map(x=>x.assignment.class?.classId).filter(Boolean));
    const finalCount = entries.filter(x=>x.grade?.status==='FINAL').length;
    const draftCount = entries.filter(x=>x.grade?.status==='DRAFT').length;
    const todoCount = entries.length-finalCount-draftCount;
    const average = scores.length ? scores.reduce((a,b)=>a+b,0)/scores.length : null;
    const highest = finals.reduce((best,x)=>!best || Number(x.grade.finalScore)>Number(best.grade.finalScore)?x:best,null);
    const lowest = finals.reduce((worst,x)=>!worst || Number(x.grade.finalScore)<Number(worst.grade.finalScore)?x:worst,null);
    const distribution = [{label:'A · 90–100',min:90,max:100},{label:'B · 80–89',min:80,max:89.999},{label:'C · 70–79',min:70,max:79.999},{label:'D · 60–69',min:60,max:69.999},{label:'E · <60',min:0,max:59.999}].map(b=>({...b,count:scores.filter(s=>s>=b.min&&s<=b.max).length}));
    const bySubject = new Map();
    entries.forEach(x=>{const key=x.assignment.subject.subjectId; if(!bySubject.has(key))bySubject.set(key,{name:x.assignment.subject.subjectName,classes:new Set(),scores:[],final:0,draft:0,total:0}); const s=bySubject.get(key); s.classes.add(x.assignment.class.classId); s.total++; if(x.grade?.status==='FINAL'){s.final++; if(Number.isFinite(Number(x.grade.finalScore)))s.scores.push(Number(x.grade.finalScore));} else if(x.grade?.status==='DRAFT')s.draft++;});
    return {entries,finals,uniqueStudents,uniqueClasses,assignmentCount:assignments.length,finalCount,draftCount,todoCount,average,highest,lowest,distribution,bySubject:[...bySubject.values()].map(x=>({...x,classes:x.classes.size,average:x.scores.length?x.scores.reduce((a,b)=>a+b,0)/x.scores.length:null,highest:x.scores.length?Math.max(...x.scores):null,lowest:x.scores.length?Math.min(...x.scores):null,progress:pct(x.final,x.total)})).sort((a,b)=>a.name.localeCompare(b.name))};
  },[subjects]);
  const maxBar = Math.max(1,...stats.distribution.map(x=>x.count));
  return <div className="space-y-6">
    <div className="flex justify-end">
      <div className="flex items-center gap-3"><button onClick={load} disabled={busy} className="button-secondary gap-2"><RefreshCw size={15} className={busy?'animate-spin':''}/>Perbarui</button></div>
    </div>
    {error && <div role="alert" className="rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
    {busy ? <div className="rounded-2xl border border-line bg-white p-8 text-center text-sm text-muted">Menghitung ringkasan seluruh penugasan…</div> : <>
      <section className="rounded-2xl border border-line bg-white p-4 sm:p-5">
        <h2 className="text-base font-semibold text-ink">Apa arti status nilai?</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <div className="flex items-start gap-2"><span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-slate-400"/><p className="text-sm leading-5 text-muted"><strong className="text-ink">Belum diisi</strong><br/>Nilai siswa belum disimpan.</p></div>
          <div className="flex items-start gap-2"><span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-blue-600"/><p className="text-sm leading-5 text-muted"><strong className="text-ink">Draft</strong><br/>Nilai sudah disimpan dan masih bisa diperiksa atau diperbaiki.</p></div>
          <div className="flex items-start gap-2"><span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-600"/><p className="text-sm leading-5 text-muted"><strong className="text-ink">Final</strong><br/>Nilai sudah ditetapkan dan masuk ke rapor.</p></div>
        </div>
      </section>
      <div data-motion-stagger className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Metric icon={Activity} label="Rata-rata nilai" value={fmt(stats.average)} numericValue={stats.average} hint={stats.finals.length+' nilai final'} tone="blue"/>
        <Metric icon={Award} label="Nilai tertinggi" value={fmt(stats.highest?.grade.finalScore)} numericValue={stats.highest?.grade.finalScore} hint={stats.highest?.assignment.subject.subjectName || 'Belum ada nilai final'} tone="gold"/>
        <Metric icon={TrendingDown} label="Nilai terendah" value={fmt(stats.lowest?.grade.finalScore)} numericValue={stats.lowest?.grade.finalScore} hint={stats.lowest?.assignment.subject.subjectName || 'Belum ada nilai final'} tone="red"/>
        <Metric icon={Users} label="Siswa terdata" value={fmt(stats.uniqueStudents.size)} numericValue={stats.uniqueStudents.size} hint={stats.entries.length+' entri siswa–mapel'} tone="green"/>
      </div>
      <div data-motion-stagger className="grid gap-4 xl:grid-cols-2">
        <section className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5"><div className="mb-5 flex items-center gap-2"><BarChart3 size={18} className="text-brand-700"/><h2 className="text-base font-semibold text-ink">Distribusi nilai final</h2></div><div className="space-y-3">{stats.distribution.map(item=><div key={item.label} className="grid grid-cols-[90px_1fr_34px] items-center gap-3 text-xs"><span className="text-muted">{item.label}</span><div className="h-3 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-700 transition-all" style={{width:(item.count/maxBar*100)+'%'}}/></div><span className="text-right font-semibold tabular-nums text-ink">{item.count}</span></div>)}</div><p className="mt-4 text-[11px] text-muted">Distribusi dihitung dari nilai yang sudah difinalisasi.</p></section>
        <section className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5"><div className="mb-5 flex items-center gap-2"><TrendingUp size={18} className="text-brand-700"/><h2 className="text-base font-semibold text-ink">Progres penilaian</h2></div><div className="grid grid-cols-3 gap-2">{[['Sudah final',stats.finalCount,'text-emerald-700','bg-emerald-50'],['Draft',stats.draftCount,'text-blue-700','bg-blue-50'],['Belum diisi',stats.todoCount,'text-amber-800','bg-amber-50']].map(([label,value,color,bg])=><div key={label} className={`rounded-xl ${bg} p-3`}><p className="text-xs font-medium text-muted">{label}</p><p className={`mt-1 text-2xl font-semibold tabular-nums ${color}`}>{value}</p><p className="text-xs text-muted">{pct(value,stats.entries.length)}% dari entri</p></div>)}</div><div className="mt-5 h-3 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-emerald-600" style={{width:pct(stats.finalCount,stats.entries.length)+'%'}}/></div><p className="mt-2 text-xs text-muted">{pct(stats.finalCount,stats.entries.length)}% entri siswa–mapel sudah final · {stats.entries.length} total entri.</p></section>
      </div>
      <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-card"><div className="flex items-center gap-2 border-b border-line p-4 sm:px-5"><BookOpen size={18} className="text-brand-700"/><h2 className="text-base font-semibold text-ink">Ringkasan per mata pelajaran</h2></div><div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-xs"><thead className="bg-slate-50 text-muted"><tr>{['Mata pelajaran','Jumlah kelas','Rata-rata','Tertinggi','Terendah','Progres'].map(x=><th key={x} className="px-4 py-3 font-semibold">{x}</th>)}</tr></thead><tbody>{stats.bySubject.map(s=><tr key={s.name} className="border-t border-line"><td className="px-4 py-3 font-semibold text-ink">{s.name}</td><td className="px-4 py-3 tabular-nums">{s.classes}</td><td className="px-4 py-3 tabular-nums">{fmt(s.average)}</td><td className="px-4 py-3 tabular-nums">{fmt(s.highest)}</td><td className="px-4 py-3 tabular-nums">{fmt(s.lowest)}</td><td className="px-4 py-3"><div className="flex items-center gap-2"><div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-700" style={{width:s.progress+'%'}}/></div><span className="tabular-nums">{s.progress}%</span></div></td></tr>)}{!stats.bySubject.length&&<tr><td colSpan="6" className="px-4 py-8 text-center text-muted">Belum ada penugasan aktif.</td></tr>}</tbody></table></div></section>
      <section className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-ink">Statistik keseluruhan penugasan</h2>
          <p className="mt-1 text-xs leading-5 text-muted">Rekap gabungan seluruh kelas dan mata pelajaran yang ditugaskan kepada akun guru ini. Bagian Ringkasan di atas tetap dipertahankan.</p>
        </div>
        <div data-motion-stagger className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Metric icon={Users} label="Jumlah kelas" value={fmt(stats.uniqueClasses.size)} numericValue={stats.uniqueClasses.size} hint="Seluruh kelas penugasan" tone="blue"/>
          <Metric icon={BookOpen} label="Mata pelajaran" value={fmt(stats.bySubject.length)} numericValue={stats.bySubject.length} hint="Mapel berbeda" tone="gold"/>
          <Metric icon={Activity} label="Jumlah penugasan" value={fmt(stats.assignmentCount)} numericValue={stats.assignmentCount} hint="Kelas–mata pelajaran" tone="green"/>
          <Metric icon={Users} label="Peserta didik" value={fmt(stats.uniqueStudents.size)} numericValue={stats.uniqueStudents.size} hint="Siswa unik pada seluruh penugasan" tone="blue"/>
          <Metric icon={BookOpen} label="Total entri penilaian" value={fmt(stats.entries.length)} numericValue={stats.entries.length} hint="Seluruh entri siswa–mapel" tone="blue"/>
          <Metric icon={Award} label="Nilai sudah final" value={fmt(stats.finalCount)} numericValue={stats.finalCount} hint={pct(stats.finalCount,stats.entries.length)+'% dari seluruh entri'} tone="green"/>
          <Metric icon={TrendingUp} label="Nilai masih draft" value={fmt(stats.draftCount)} numericValue={stats.draftCount} hint={pct(stats.draftCount,stats.entries.length)+'% dari seluruh entri'} tone="gold"/>
          <Metric icon={TrendingDown} label="Belum diisi" value={fmt(stats.todoCount)} numericValue={stats.todoCount} hint={pct(stats.todoCount,stats.entries.length)+'% dari seluruh entri'} tone="red"/>
        </div>
      </section>
    </>}
  </div>;
}
function Metric({icon:Icon,label,value,numericValue,hint,tone}) {
 const styles={blue:'bg-blue-50 text-blue-700',gold:'bg-amber-50 text-amber-700',red:'bg-red-50 text-red-700',green:'bg-emerald-50 text-emerald-700'};
 return <section className="rounded-2xl border border-line bg-white p-4 shadow-card"><div className="flex items-start justify-between gap-2"><div><p className="text-xs text-muted">{label}</p><p className="mt-2 text-2xl font-semibold tabular-nums text-ink"><RollingNumber value={numericValue} fallback={value}/></p></div><span className={`flex h-10 w-10 items-center justify-center rounded-xl ${styles[tone]}`}><Icon size={19}/></span></div><p className="mt-2 truncate text-[11px] text-muted">{hint}</p></section>;
}

function RollingNumber({value,fallback}) {
 const numberRef=useRef(null);
 useEffect(()=>{
   const node=numberRef.current;
   if(!node)return;
   const end=Number(value);
   if(value===null||value===undefined||!Number.isFinite(end)){node.textContent=fallback;return;}
   if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){node.textContent=fmt(end);return;}
   const counter={value:0};
   const tween=gsap.to(counter,{value:end,duration:.85,ease:'power3.out',onUpdate:()=>{node.textContent=fmt(counter.value);}});
   return ()=>tween.kill();
 },[value,fallback]);
 return <span ref={numberRef}>{fallback}</span>;
}