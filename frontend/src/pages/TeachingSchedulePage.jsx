import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, RefreshCw } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';

const DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const dayOrder = (day) => {
  const index = DAYS.indexOf(day);
  return index < 0 ? DAYS.length : index;
};

export default function TeachingSchedulePage() {
  const { token, user } = useAuth();
  const isHomeroom = user?.roles?.includes('WALI_KELAS');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await api.listTeachingSchedules({}, token);
      setItems(Array.isArray(result?.schedules) ? result.schedules : Array.isArray(result) ? result : []);
    } catch (err) {
      setError(err.message || 'Jadwal KBM belum dapat dimuat.');
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const schedules = useMemo(() => [...items].sort((a, b) =>
    dayOrder(a.day) - dayOrder(b.day) ||
    String(a.startTime || '').localeCompare(String(b.startTime || '')) ||
    String(a.className || '').localeCompare(String(b.className || ''))
  ), [items]);

  return (
    <div className={isHomeroom ? 'rz-homeroom-schedule space-y-4' : 'space-y-4'}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><CalendarDays size={19}/></span>
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-ink">Jadwal KBM</h1>
            {isHomeroom && <p className="mt-0.5 text-sm text-muted">Jadwal pembelajaran kelas yang menjadi tanggung jawab Anda.</p>}
          </div>
        </div>
        <button type="button" className="button-secondary min-h-11 gap-2" onClick={load} disabled={loading} aria-label="Muat ulang jadwal KBM">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''}/>{loading ? 'Memuat…' : 'Muat ulang'}
        </button>
      </div>

      {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
        <span>{error}</span>
        <button type="button" className="button-secondary min-h-10" onClick={load} disabled={loading}>Coba lagi</button>
      </div>}
      <section className="overflow-hidden rounded-xl border border-line bg-white shadow-card">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <span className="text-sm font-semibold text-ink">Daftar jadwal</span>
          <span className="text-xs text-muted" aria-live="polite">{loading ? 'Memuat jadwal…' : error ? 'Data belum tersedia' : `${schedules.length} jadwal`}</span>
        </div>
        {loading ? <div className="space-y-3 p-4" aria-label="Memuat daftar jadwal">
          {[0, 1, 2, 3, 4].map((row) => <div key={row} className="grid grid-cols-3 gap-3 md:grid-cols-7">
            {Array.from({ length: 7 }, (_, cell) => <span key={cell} className="schedule-loading-shimmer h-4 rounded"/>) }
          </div>)}
        </div> :
          schedules.length ? <div className="schedule-table-region overflow-x-auto" role="region" aria-label="Tabel jadwal kegiatan belajar mengajar" tabIndex={0}>
            <table className="schedule-data-table data-table min-w-[760px] w-full">
              <thead><tr><th>Hari</th><th>Waktu</th><th>Kelas</th><th>Mata pelajaran</th><th>Guru</th><th>Ruang</th><th>Jenis</th></tr></thead>
              <tbody>{schedules.map((item, index) => <tr key={item.scheduleId || [item.day,item.startTime,item.classId,item.subjectId,index].join('-')}>
                <td className="font-medium">{item.day || '—'}</td>
                <td className="tabular-nums whitespace-nowrap">{item.startTime || '—'}–{item.endTime || '—'}</td>
                <td>{item.className || item.classId || '—'}</td>
                <td>{item.subjectName || item.subjectId || '—'}</td>
                <td>{item.teacherName || '—'}</td>
                <td>{item.room || '—'}</td>
                <td>{item.learningType || '—'}</td>
              </tr>)}</tbody>
            </table>
          </div> : <div className="px-4 py-12 text-center">
            <CalendarDays size={28} className="mx-auto mb-3 text-muted" aria-hidden="true"/>
            <p className="text-sm font-medium text-ink">Belum ada jadwal KBM</p>
            <p className="mt-1 text-sm text-muted">{error ? 'Periksa koneksi lalu muat ulang jadwal.' : 'Jadwal yang tersedia akan ditampilkan di halaman ini.'}</p>
          </div>}
      </section>
    </div>
  );
}
