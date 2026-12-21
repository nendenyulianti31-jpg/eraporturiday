import { useMemo } from 'react';
import { useAuth } from '../AuthContext.jsx';
import { useSearchParams } from 'react-router-dom';
import { ArrowLeftRight, BriefcaseBusiness, ClipboardList, FileCheck2, LayoutDashboard, Mail, Users } from 'lucide-react';

const MODULES = [
  {
    id: 'master',
    title: 'Data Master',
    subtitle: 'Data siswa dan guru',
    icon: Users,
    scope: ['Pengelolaan data master siswa', 'Pengelolaan data master guru']
  },
  {
    id: 'mutasi',
    title: 'Mutasi Siswa',
    subtitle: 'Administrasi perpindahan siswa',
    icon: ArrowLeftRight,
    scope: ['Pengelolaan data mutasi siswa']
  },
  {
    id: 'surat',
    title: 'Surat Menyurat',
    subtitle: 'Administrasi surat sekolah',
    icon: Mail,
    scope: ['Administrasi surat-menyurat']
  },
  {
    id: 'inventaris',
    title: 'Inventaris Bengkel',
    subtitle: 'Sarana dan prasarana bengkel',
    icon: BriefcaseBusiness,
    scope: ['Inventaris sarana dan prasarana bengkel']
  },
  {
    id: 'ppdb',
    title: 'Verifikasi PPDB/SPMB',
    subtitle: 'Pemeriksaan berkas pendaftaran',
    icon: FileCheck2,
    scope: ['Verifikasi berkas PPDB/SPMB']
  }
];

export default function StaffTUPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeModule = searchParams.get('module') || '';
  const selected = useMemo(() => MODULES.find((item) => item.id === activeModule), [activeModule]);

  function openModule(id) {
    const next = new URLSearchParams(searchParams);
    if (id) next.set('module', id);
    else next.delete('module');
    setSearchParams(next);
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-brand-700">TATA USAHA</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">Administrasi TU</h1>
          <p className="mt-1 text-sm text-muted">Pengelolaan administrasi sekolah.</p>
        </div>
        {selected && (
          <button type="button" onClick={() => openModule('')} className="button-secondary min-h-10 self-start">
            Kembali ke ringkasan
          </button>
        )}
      </header>

      {user?.roles?.includes('ADMIN') && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900">
          Mode preview Staf TU. Halaman ini hanya untuk peninjauan tampilan dan belum menyimpan perubahan ke Google Sheets.
        </div>
      )}

      {selected ? (
        <section className="rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
              <selected.icon size={21}/>
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-ink">{selected.title}</h2>
              <p className="mt-1 text-sm text-muted">{selected.subtitle}</p>
            </div>
          </div>
          <div className="mt-5 rounded-xl border border-dashed border-line bg-canvas p-4">
            <p className="text-sm font-semibold text-ink">Ruang modul</p>
            <ul className="mt-2 space-y-2">
              {selected.scope.map((item) => (
                <li key={item} className="flex items-start gap-2 text-sm text-slate-600">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600"/>
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs text-muted">Struktur halaman preview sudah disiapkan. Formulir, kolom data, dan proses penyimpanan akan dibuat setelah rinciannya ditetapkan.</p>
          </div>
        </section>
      ) : (
        <>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {MODULES.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openModule(item.id)}
                  className="group flex min-h-32 items-start gap-3 rounded-2xl border border-line bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><Icon size={19}/></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-ink">{item.title}</span>
                    <span className="mt-1 block text-xs leading-5 text-muted">{item.subtitle}</span>
                    <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-700">Buka modul <span aria-hidden="true">→</span></span>
                  </span>
                </button>
              );
            })}
          </section>
          <section className="rounded-2xl border border-line bg-white p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <LayoutDashboard size={18} className="text-brand-700"/>
              <h2 className="text-sm font-bold text-ink">Ruang kerja Staf TU</h2>
            </div>
            <p className="mt-2 text-sm leading-6 text-muted">Pilih modul untuk membuka ruang kerjanya. Akses data tetap dibatasi sesuai hak Staf TU.</p>
          </section>
        </>
      )}
    </div>
  );
}
