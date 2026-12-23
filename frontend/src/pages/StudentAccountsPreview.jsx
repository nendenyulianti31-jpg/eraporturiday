import { useMemo, useState } from 'react';
import {
  AlertTriangle, CheckCircle2, Clipboard, KeyRound, RefreshCw, Search,
  ShieldCheck, UserPlus, Users, XCircle
} from 'lucide-react';

function isActive(value) {
  return value === undefined || value === null || value === true ||
    String(value).toLowerCase() === 'true' || String(value) === '1';
}

function makeTemporaryPassword() {
  const cryptoApi = globalThis.crypto;
  if (!cryptoApi?.getRandomValues) {
    throw new Error('Browser tidak menyediakan generator acak yang aman. Gunakan browser terbaru melalui HTTPS.');
  }

  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';
  const limit = Math.floor(256 / alphabet.length) * alphabet.length;
  let password = '';

  while (password.length < 14) {
    const bytes = new Uint8Array(32);
    cryptoApi.getRandomValues(bytes);
    for (const byte of bytes) {
      if (byte >= limit) continue;
      password += alphabet[byte % alphabet.length];
      if (password.length === 14) break;
    }
  }

  return password;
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
        <span className={`rounded-xl p-2 ${tones[tone]}`}><Icon size={17} /></span>
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight text-ink">{Number(value || 0).toLocaleString('id-ID')}</p>
      <p className="mt-1 text-xs text-muted">{helper}</p>
    </div>
  );
}

function statusPresentation(status) {
  if (status === 'ready') return { label: 'Siap dibuat', className: 'bg-emerald-50 text-emerald-700' };
  if (status === 'generated') return { label: 'Simulasi dibuat', className: 'bg-blue-50 text-blue-700' };
  return { label: status, className: 'bg-amber-50 text-amber-800' };
}

export default function StudentAccountsPreview({ students = [], classes = [], users = [] }) {
  const [accounts, setAccounts] = useState([]);
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const classNames = useMemo(
    () => Object.fromEntries(classes.map((item) => [String(item.classId), item.className || item.classId])),
    [classes]
  );

  const accountByStudentId = useMemo(
    () => new Map(accounts.map((item) => [String(item.studentId), item])),
    [accounts]
  );

  const analysis = useMemo(() => {
    const activeStudents = students.filter((item) => isActive(item.isActive));
    const nisCounts = new Map();
    activeStudents.forEach((student) => {
      const nis = String(student.nis || '').trim().toLowerCase();
      if (nis) nisCounts.set(nis, (nisCounts.get(nis) || 0) + 1);
    });

    const occupiedUsernames = new Set(
      users.map((item) => String(item.username || '').trim().toLowerCase()).filter(Boolean)
    );

    return activeStudents.map((student) => {
      const studentId = String(student.studentId || '').trim();
      const nis = String(student.nis || '').trim();
      const normalizedNis = nis.toLowerCase();
      const existingSimulation = accountByStudentId.get(studentId);
      let status = 'Siap dibuat';

      if (existingSimulation) status = 'generated';
      else if (!studentId) status = 'ID siswa belum tersedia';
      else if (!nis) status = 'NIS belum diisi';
      else if (!String(student.classId || '').trim()) status = 'Kelas belum ditetapkan';
      else if ((nisCounts.get(normalizedNis) || 0) > 1) status = 'NIS terduplikasi';
      else if (occupiedUsernames.has(normalizedNis)) status = 'Username sudah digunakan';

      return {
        ...student,
        studentId,
        nis,
        className: classNames[String(student.classId)] || 'Kelas belum dikenali',
        account: existingSimulation || null,
        status
      };
    });
  }, [students, users, classNames, accountByStudentId]);

  const filteredRows = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return analysis;
    return analysis.filter((student) => [
      student.fullName, student.nis, student.className, student.status
    ].some((value) => String(value || '').toLowerCase().includes(normalizedQuery)));
  }, [analysis, query]);

  const readyRows = analysis.filter((student) => student.status === 'Siap dibuat');
  const generatedRows = analysis.filter((student) => student.status === 'generated');
  const blockedRows = analysis.length - readyRows.length - generatedRows.length;

  function simulateAccountCreation() {
    setError('');
    setNotice('');
    try {
      const nextAccounts = readyRows.map((student) => ({
        studentId: student.studentId,
        nis: student.nis,
        fullName: student.fullName || 'Tanpa nama',
        classId: student.classId,
        className: student.className,
        username: student.nis,
        temporaryPassword: makeTemporaryPassword(),
        mustChangePassword: true,
        status: 'SIMULASI'
      }));

      if (!nextAccounts.length) {
        setNotice('Tidak ada siswa yang siap dibuatkan akun. Periksa data atau akun yang sudah terdaftar.');
        return;
      }

      setAccounts((current) => [...current, ...nextAccounts]);
      setNotice(`${nextAccounts.length} akun simulasi dibuat. Tidak ada data yang dikirim ke server.`);
    } catch (generationError) {
      setError(generationError.message || 'Kredensial simulasi belum dapat dibuat.');
    }
  }

  async function copyCredential(account) {
    const text = `Nama: ${account.fullName}\nNIS: ${account.nis}\nUsername: ${account.username}\nPassword awal: ${account.temporaryPassword}\nWajib ganti password saat login pertama.`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(account.studentId);
      window.setTimeout(() => setCopiedId((current) => current === account.studentId ? '' : current), 1800);
    } catch {
      setError('Clipboard tidak tersedia. Salin username dan password secara manual dari daftar simulasi.');
    }
  }

  function clearSimulation() {
    setAccounts([]);
    setCopiedId('');
    setError('');
    setNotice('Hasil simulasi dihapus dari halaman ini. Data siswa tidak berubah.');
  }

  return (
    <section className="space-y-5">
      <div className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 sm:flex-row sm:items-start">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-amber-700"><ShieldCheck size={20} /></div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-amber-950">Mode preview · simulasi akun siswa</h2>
            <span className="rounded-full bg-amber-200/70 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-amber-900">Tidak tersimpan</span>
          </div>
          <p className="mt-1 text-xs leading-5 text-amber-900">
            Daftar siswa dibaca dari Data Siswa. Tombol pembuatan hanya menghasilkan contoh kredensial di halaman browser ini;
            tidak memanggil API pembuatan pengguna, tidak menulis ke Google Apps Script/Sheets, dan akun tidak dapat dipakai untuk login.
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Siswa aktif" value={analysis.length} helper="Data siswa yang diperiksa" icon={Users} />
        <Stat label="Siap dibuat" value={readyRows.length} helper="NIS unik dan kelas terisi" icon={CheckCircle2} tone="green" />
        <Stat label="Simulasi dibuat" value={generatedRows.length} helper="Hanya tersimpan di halaman ini" icon={KeyRound} tone="blue" />
        <Stat label="Perlu diperiksa" value={blockedRows} helper="Data tidak lengkap atau bentrok" icon={AlertTriangle} tone="amber" />
      </div>

      <div className="rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-ink">Aturan akun siswa yang direncanakan</h3>
            <p className="mt-1 text-xs leading-5 text-muted">Simulasi ini menggambarkan alur yang akan diintegrasikan ke backend uji setelah tersedia.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={simulateAccountCreation} disabled={readyRows.length === 0} className="button-primary inline-flex items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-50">
              <UserPlus size={16} />Buat {readyRows.length.toLocaleString('id-ID')} akun simulasi
            </button>
            {accounts.length > 0 && <button type="button" onClick={clearSimulation} className="button-secondary inline-flex items-center justify-center gap-2"><RefreshCw size={15} />Reset simulasi</button>}
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl bg-canvas p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-muted">Username</p><p className="mt-1 text-sm font-semibold text-ink">NIS siswa</p></div>
          <div className="rounded-xl bg-canvas p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-muted">Password awal</p><p className="mt-1 text-sm font-semibold text-ink">Acak dan unik</p></div>
          <div className="rounded-xl bg-canvas p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-muted">Login pertama</p><p className="mt-1 text-sm font-semibold text-ink">Wajib ganti password</p></div>
          <div className="rounded-xl bg-canvas p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-muted">Pengaitan data</p><p className="mt-1 text-sm font-semibold text-ink">Student ID + kelas</p></div>
        </div>

        {error && <div role="alert" className="mt-4 rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-xs leading-5 text-red-700">{error}</div>}
        {notice && <div role="status" className="mt-4 rounded-lg border border-emerald-100 bg-emerald-50 px-3 py-2 text-xs leading-5 text-emerald-800">{notice}</div>}
      </div>

      <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div><h3 className="text-sm font-semibold text-ink">Pemeriksaan siswa dan akun</h3><p className="mt-1 text-xs text-muted">Siswa dengan NIS kosong/ganda, kelas kosong, atau username bentrok tidak dapat dibuatkan akun.</p></div>
          <label className="relative block w-full sm:max-w-xs">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} className="field-control !pl-9" placeholder="Cari nama, NIS, kelas…" />
          </label>
        </div>

        <div className="w-full max-w-full overflow-x-auto" role="region" aria-label="Pemeriksaan siswa dan akun" tabIndex={0}>
          <table className="mobile-card-table mobile-card-table-admin-entity w-full min-w-[620px] table-auto text-left">
            <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <tr><th className="px-4 py-3">Siswa</th><th className="px-4 py-3">Kelas</th><th className="px-4 py-3">Username</th><th className="px-4 py-3">Status pemeriksaan</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filteredRows.map((student) => {
                const status = statusPresentation(student.status === 'Siap dibuat' ? 'ready' : student.status === 'generated' ? 'generated' : student.status);
                return (
                  <tr key={student.studentId || student.nis || student.fullName}>
                    <td data-label="Siswa" className="px-4 py-3"><p className="text-sm font-semibold text-ink">{student.fullName || 'Tanpa nama'}</p><p className="text-xs text-muted">NIS: {student.nis || 'Belum diisi'}</p></td>
                    <td data-label="Kelas" className="px-4 py-3 text-sm text-slate-600">{student.className}</td>
                    <td data-label="Username" className="px-4 py-3 text-sm text-slate-600">{student.nis || '—'}</td>
                    <td data-label="Status pemeriksaan" className="px-4 py-3"><span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${status.className}`}>{status.label}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filteredRows.length === 0 && <div className="px-5 py-12 text-center text-sm text-muted">Tidak ada siswa yang cocok dengan pencarian.</div>}
        </div>
      </div>

      {accounts.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
          <div className="border-b border-line p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-blue-50 p-2.5 text-blue-700"><KeyRound size={18} /></div>
              <div><h3 className="text-sm font-semibold text-ink">Kredensial simulasi</h3><p className="mt-1 text-xs leading-5 text-muted">Password hanya contoh dan tidak valid untuk masuk. Pada integrasi backend nanti, kredensial riil harus diserahkan satu kali secara aman.</p></div>
            </div>
          </div>
          <div className="w-full max-w-full overflow-x-auto" role="region" aria-label="Kredensial akun simulasi" tabIndex={0}>
            <table className="mobile-card-table mobile-card-table-admin-users w-full min-w-[680px] table-auto text-left">
              <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <tr><th className="px-4 py-3">Siswa</th><th className="px-4 py-3">Username</th><th className="px-4 py-3">Password contoh</th><th className="px-4 py-3 text-right">Aksi</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {accounts.map((account) => (
                  <tr key={account.studentId}>
                    <td data-label="Siswa" className="px-4 py-3"><p className="text-sm font-semibold text-ink">{account.fullName}</p><p className="text-xs text-muted">{account.className} · {account.nis}</p></td>
                    <td data-label="Username" className="px-4 py-3"><code className="text-xs font-semibold text-ink">{account.username}</code></td>
                    <td data-label="Password contoh" className="px-4 py-3"><code className="break-all text-xs text-slate-600">{account.temporaryPassword}</code><p className="mt-1 text-[10px] text-emerald-700">Wajib ganti saat login pertama</p></td>
                    <td data-label="Aksi" className="px-4 py-3 text-right"><button type="button" onClick={() => copyCredential(account)} className="icon-button" title="Salin kredensial simulasi" aria-label={`Salin kredensial ${account.fullName}`}>{copiedId === account.studentId ? <CheckCircle2 size={16} /> : <Clipboard size={16} />}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] leading-5 text-slate-600">
        <XCircle size={14} className="mr-1 inline-block text-slate-500" />
        Belum ada akun siswa yang benar-benar dibuat. Pemetaan studentId, penyimpanan hash password, aturan wajib ganti password, reset/nonaktif akun, dan pembatasan akses per siswa masih harus diuji pada GAS khusus preview.
      </div>
    </section>
  );
}
