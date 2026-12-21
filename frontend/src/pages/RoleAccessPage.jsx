import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { BookOpen, LogOut, ShieldCheck, Users } from 'lucide-react';
import { useAuth } from '../AuthContext.jsx';
import { USER_ROLE_GROUPS, USER_ROLE_LABELS } from '../adminConfig.js';

export default function RoleAccessPage() {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);

  if (loading) {
    return <div className="session-loading-screen" role="status"><div className="session-loading-content"><div className="session-spinner"><span className="session-spinner-core" /><span className="session-spinner-orbit" /></div><p className="session-loading-title">Memeriksa sesi pengguna</p></div></div>;
  }
  if (!user) return <Navigate to="/login" replace />;

  const roles = Array.isArray(user.roles) ? user.roles : [];
  if (roles.includes('ADMIN')) return <Navigate to="/admin" replace />;
  if (roles.includes('STAF_TU')) return <Navigate to="/tu" replace />;
  if (roles.includes('BENDAHARA')) return <Navigate to="/bendahara" replace />;
  if (roles.includes('KEPALA_SEKOLAH')) return <Navigate to="/kepala-sekolah" replace />;
  if (roles.includes('WAKA_KURIKULUM')) return <Navigate to="/waka-kurikulum" replace />;
  if (roles.includes('WAKA_KESISWAAN')) return <Navigate to="/waka-kesiswaan" replace />;
  if (roles.includes('GURU_MAPEL')) return <Navigate to="/teacher/overview" replace />;
  if (roles.includes('WALI_KELAS')) return <Navigate to="/homeroom" replace />;

  const assignedRoles = USER_ROLE_GROUPS
    .map((group) => ({ ...group, roles: group.roles.filter((role) => roles.includes(role.value)) }))
    .filter((group) => group.roles.length > 0);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="min-h-screen bg-canvas px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-4xl">
        <header className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-600 text-white"><BookOpen size={22}/></div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-brand-700">SMK Tutwuri Handayani · Cimahi</p>
              <h1 className="mt-1 truncate text-lg font-bold tracking-tight text-ink">Ruang akses SIAKAD</h1>
            </div>
          </div>
          <button type="button" onClick={handleLogout} disabled={loggingOut} className="button-secondary min-h-10 gap-2 self-start sm:self-auto">
            <LogOut size={15}/>{loggingOut ? 'Keluar…' : 'Keluar'}
          </button>
        </header>

        <section className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 rounded-xl bg-white p-2 text-amber-700"><ShieldCheck size={19}/></div>
            <div>
              <h2 className="text-sm font-bold text-amber-950">Akun berhasil masuk, modul peran sedang disiapkan</h2>
              <p className="mt-1 text-xs leading-5 text-amber-900">Akun Anda sudah dikenali dengan hak akses yang ditetapkan. Halaman operasional untuk role ini belum tersedia pada tahap aplikasi saat ini. Akses ke modul Admin, Guru, dan Wali Kelas tidak diberikan otomatis.</p>
            </div>
          </div>
        </section>

        <section className="mt-5 rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center gap-2">
            <Users size={18} className="text-brand-700"/>
            <h2 className="text-sm font-bold text-ink">Identitas akun</h2>
          </div>
          <p className="mt-3 text-base font-semibold text-ink">{user.fullName}</p>
          <p className="mt-0.5 text-xs text-muted">@{user.username}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {roles.map((role) => <span key={role} className="rounded-full bg-brand-50 px-3 py-1.5 text-[11px] font-semibold text-brand-800">{USER_ROLE_LABELS[role] || role}</span>)}
          </div>
        </section>

        <section className="mt-5 space-y-4">
          {assignedRoles.length ? assignedRoles.map((group) => (
            <div key={group.label} className="rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-6">
              <h2 className="text-sm font-bold text-ink">{group.label}</h2>
              <p className="mt-1 text-xs leading-5 text-muted">{group.description}</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {group.roles.map((role) => (
                  <div key={role.value} className="rounded-xl border border-line bg-slate-50/70 p-3">
                    <p className="text-xs font-semibold text-ink">{role.label}</p>
                    <p className="mt-1 text-[11px] leading-5 text-muted">{role.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )) : (
            <div className="rounded-2xl border border-line bg-white p-5 text-sm text-muted">Role akun belum terdaftar pada daftar akses SIAKAD.</div>
          )}
        </section>
        <p className="mt-5 text-center text-[11px] leading-5 text-muted">Hak akses API tetap diperiksa di server. Menu operasional akan ditambahkan bertahap sesuai modul dan cakupan data setiap role.</p>
      </div>
    </div>
  );
}
