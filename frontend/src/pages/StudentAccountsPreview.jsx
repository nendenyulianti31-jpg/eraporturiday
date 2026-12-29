import { useMemo, useRef, useState } from 'react';
import { useAuth } from '../AuthContext.jsx';
import { api } from '../api.js';
import {
  AlertTriangle, CheckCircle2, KeyRound, Search, ShieldCheck, UserPlus, Users, X
} from 'lucide-react';

function isActive(value) {
  return value === undefined || value === null || value === true ||
    String(value).toLowerCase() === 'true' || String(value) === '1';
}

function userRoles(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed;
    } catch { /* use a simple comma-separated role value */ }
    return value.split(',').map((item) => item.trim()).filter(Boolean);
  }
  return [];
}

function Stat({ label, value, helper, icon: Icon, tone = 'blue' }) {
  const tones = {
    blue: 'bg-brand-50 text-brand-700',
    green: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    slate: 'bg-slate-100 text-slate-600'
  };
  return (
    <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-muted">{label}</p>
        <span className={'rounded-xl p-2 ' + tones[tone]}><Icon size={17}/></span>
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight text-ink">{Number(value || 0).toLocaleString('id-ID')}</p>
      <p className="mt-1 text-xs text-muted">{helper}</p>
    </div>
  );
}

function statusPresentation(status) {
  if (status === 'Siap dibuat') return { label: status, className: 'rz-status-badge--success' };
  if (status === 'Akun sudah ada') return { label: status, className: 'rz-status-badge--info' };
  return { label: status, className: 'rz-status-badge--warning' };
}

export default function StudentAccountsPreview({ students = [], classes = [], users = [], onProvisioned = () => {} }) {
  const { token } = useAuth();
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [createModal, setCreateModal] = useState(false);
  const [initialPassword, setInitialPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const provisionLock = useRef(false);

  const classNames = useMemo(
    () => Object.fromEntries(classes.map((item) => [String(item.classId), item.className || item.classId])),
    [classes]
  );
  const userByUsername = useMemo(
    () => new Map(users.map((item) => [String(item.username || '').trim().toLowerCase(), item])),
    [users]
  );

  const analysis = useMemo(() => {
    const activeStudents = students.filter((item) => isActive(item.isActive));
    const nisCounts = new Map();
    activeStudents.forEach((student) => {
      const nis = String(student.nis || '').trim().toLowerCase();
      if (nis) nisCounts.set(nis, (nisCounts.get(nis) || 0) + 1);
    });
    return activeStudents.map((student) => {
      const studentId = String(student.studentId || '').trim();
      const nis = String(student.nis || '').trim();
      const existing = userByUsername.get(nis.toLowerCase()) || null;
      const existingIsStudent = userRoles(existing?.roles).includes('SISWA');
      let status = 'Siap dibuat';
      if (existingIsStudent) status = 'Akun sudah ada';
      else if (!studentId) status = 'ID siswa belum tersedia';
      else if (!nis) status = 'NIS belum diisi';
      else if (!String(student.classId || '').trim()) status = 'Kelas belum ditetapkan';
      else if ((nisCounts.get(nis.toLowerCase()) || 0) > 1) status = 'NIS terduplikasi';
      else if (existing) status = 'Username sudah digunakan role lain';
      return {
        ...student,
        studentId,
        nis,
        className: classNames[String(student.classId)] || 'Kelas belum dikenali',
        status
      };
    });
  }, [students, classNames, userByUsername]);

  const filteredRows = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return analysis;
    return analysis.filter((student) => [
      student.fullName, student.nis, student.className, student.status
    ].some((value) => String(value || '').toLowerCase().includes(normalized)));
  }, [analysis, query]);

  const readyRows = analysis.filter((student) => student.status === 'Siap dibuat');
  const generatedRows = analysis.filter((student) => student.status === 'Akun sudah ada');
  const blockedRows = analysis.length - readyRows.length - generatedRows.length;

  async function provisionAccounts(event) {
    event.preventDefault();
    if (provisionLock.current) return;
    provisionLock.current = true;
    setError('');
    setNotice('');
    if (initialPassword.length < 8) {
      setError('Password awal minimal 8 karakter.');
      return;
    }
    if (!readyRows.length) {
      setError('Tidak ada siswa yang siap dibuatkan akun.');
      return;
    }
    setSaving(true);
    try {
      const result = await api.provisionStudentAccounts(
        readyRows.map((student) => ({ studentId: student.studentId, nis: student.nis })),
        initialPassword,
        token
      );
      setCreateModal(false);
      setInitialPassword('');
      await onProvisioned();
      const skipped = Array.isArray(result?.skipped) ? result.skipped.length : 0;
      setNotice((result?.created || 0) + ' akun siswa berhasil dibuat di sistem.' +
        (skipped ? ' ' + skipped + ' akun dilewati karena sudah terdaftar.' : '') +
        ' Username menggunakan NIS dan akun wajib mengganti password saat login pertama.');
    } catch (failure) {
      setError(failure.message || 'Akun siswa belum dapat dibuat.');
    } finally {
      provisionLock.current = false;
      setSaving(false);
    }
  }

  return (
    <section className="space-y-5">
      <div className="flex flex-col gap-3 rounded-2xl border border-blue-100 bg-blue-50/70 p-4 sm:flex-row sm:items-start">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-brand-700"><ShieldCheck size={20}/></div>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-ink">Pembuatan akun siswa</h2>
          <p className="mt-1 text-xs leading-5 text-muted">Akun dibuat langsung melalui GAS. Username menggunakan NIS, password di-hash sebelum dikirim, dan akun wajib mengganti password saat login pertama.</p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Siswa aktif" value={analysis.length} helper="Dibaca dari master sistem" icon={Users}/>
        <Stat label="Siap dibuat" value={readyRows.length} helper="NIS unik dan kelas terisi" icon={CheckCircle2} tone="green"/>
        <Stat label="Akun sudah ada" value={generatedRows.length} helper="Ditemukan pada daftar Users" icon={KeyRound} tone="blue"/>
        <Stat label="Perlu diperiksa" value={blockedRows} helper="Data tidak lengkap atau bentrok" icon={AlertTriangle} tone="amber"/>
      </div>

      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">{error}</div>}
      {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">{notice}</div>}

      <div className="rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-ink">Pemeriksaan siswa dan akun</h3>
            <p className="mt-1 text-xs leading-5 text-muted">Siswa dengan NIS kosong/ganda, kelas kosong, atau username bentrok tidak dapat dibuatkan akun.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <label className="relative block w-full sm:w-64">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
              <input value={query} onChange={(event) => setQuery(event.target.value)} className="field-control form-control min-h-10 !pl-9" placeholder="Cari nama, NIS, kelas…"/>
            </label>
            <button type="button" onClick={() => { setError(''); setNotice(''); setCreateModal(true); }} disabled={!readyRows.length || saving} className="button-primary min-h-10 gap-2 disabled:opacity-50">
              <UserPlus size={16}/>Buat {readyRows.length.toLocaleString('id-ID')} akun
            </button>
          </div>
        </div>

        <div className="mt-4 w-full max-w-full overflow-x-auto" role="region" aria-label="Pemeriksaan siswa dan akun" tabIndex={0}>
          <table className="mobile-card-table mobile-card-table-admin-entity w-full min-w-[620px] table-auto text-left">
            <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <tr><th className="px-4 py-3">Siswa</th><th className="px-4 py-3">Kelas</th><th className="px-4 py-3">Username</th><th className="px-4 py-3">Status pemeriksaan</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filteredRows.map((student) => {
                const status = statusPresentation(student.status);
                return <tr key={student.studentId || student.nis || student.fullName}>
                  <td data-label="Siswa" className="px-4 py-3"><p className="text-sm font-semibold text-ink">{student.fullName || 'Tanpa nama'}</p><p className="text-xs text-muted">NIS: {student.nis || 'Belum diisi'}</p></td>
                  <td data-label="Kelas" className="px-4 py-3 text-sm text-slate-600">{student.className}</td>
                  <td data-label="Username" className="px-4 py-3 text-sm text-slate-600">{student.nis || '—'}</td>
                  <td data-label="Status pemeriksaan" className="px-4 py-3"><span className={'rz-status-badge ' + status.className}>{status.label}</span></td>
                </tr>;
              })}
              {!filteredRows.length && <tr><td colSpan={4} className="px-5 py-12 text-center text-sm text-muted">Tidak ada siswa yang cocok dengan pencarian.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {createModal && <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/50 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setCreateModal(false); }}>
        <form onSubmit={provisionAccounts} className="w-full max-w-md overflow-hidden rounded-2xl border border-line bg-white shadow-2xl">
          <header className="flex items-center justify-between border-b border-line px-5 py-4"><div><h3 className="text-base font-bold text-ink">Buat akun siswa</h3><p className="mt-1 text-xs text-muted">{readyRows.length} siswa siap diproses.</p></div><button type="button" className="icon-button" onClick={() => setCreateModal(false)} disabled={saving} aria-label="Tutup"><X size={18}/></button></header>
          <div className="space-y-3 p-5">
            <label className="block"><span className="form-label">Password awal bersama *</span><input type="password" autoComplete="new-password" minLength={8} required value={initialPassword} onChange={(event) => setInitialPassword(event.target.value)} className="field-control min-h-11 form-control" placeholder="Minimal 8 karakter"/></label>
            <p className="rounded-xl bg-canvas p-3 text-xs leading-5 text-muted">Username setiap siswa adalah NIS. Password di-hash sebelum berhasil disimpan; nilai teks password tidak disimpan sebagai data akun. Semua siswa wajib mengganti password saat login pertama.</p>
            {error && <p role="alert" className="text-xs text-rose-700">{error}</p>}
          </div>
          <footer className="flex justify-end gap-2 border-t border-line bg-slate-50 px-5 py-4"><button type="button" onClick={() => setCreateModal(false)} disabled={saving} className="button-secondary min-h-10">Batal</button><button type="submit" disabled={saving || initialPassword.length < 8} className="button-primary min-h-10 disabled:opacity-50">{saving ? 'Membuat akun…' : 'Buat akun'}</button></footer>
        </form>
      </div>}
    </section>
  );
}
