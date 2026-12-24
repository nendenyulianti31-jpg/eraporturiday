import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, RefreshCw } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';

const DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export default function TeachingSchedulePage() {
  const { token } = useAuth();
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

  const schedules = [...items].sort((a, b) =>
    DAYS.indexOf(a.day) - DAYS.indexOf(b.day) ||
    String(a.startTime || '').localeCompare(String(b.startTime || '')) ||
    String(a.className || '').localeCompare(String(b.className || ''))
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><CalendarDays size={19}/></span>
          <div><h1 className="text-lg font-semibold text-ink">Jadwal KBM</h1><p className="text-xs text-muted">Jadwal aktif sesuai penugasan dan kelas yang menjadi kewenangan akun.</p></div>
        </div>
        <button type="button" className="button-secondary min-h-10 gap-2" onClick={load} disabled={loading}><RefreshCw size={14} className={loading ? 'animate-spin' : ''}/>Muat ulang</button>
      </div>

      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <span className="text-sm font-semibold text-ink">Daftar jadwal</span>
          <span className="text-xs text-muted">{loading ? 'Memuat…' : `${schedules.length} jadwal`}</span>
        </div>
        {loading ? <div className="px-4 py-12 text-center text-sm text-muted">Memuat jadwal dari server…</div> :
          schedules.length ? <div className="overflow-x-auto"><table className="data-table min-w-[760px] w-full">
            <thead><tr><th>Hari</th><th>Waktu</th><th>Kelas</th><th>Mata pelajaran</th><th>Guru</th><th>Ruang</th><th>Jenis</th></tr></thead>
            <tbody>{schedules.map((item, index) => <tr key={item.scheduleId || index}>
              <td className="font-medium">{item.day || '—'}</td>
              <td className="tabular-nums">{item.startTime || '—'}–{item.endTime || '—'}</td>
              <td>{item.className || item.classId || '—'}</td>
              <td>{item.subjectName || item.subjectId || '—'}</td>
              <td>{item.teacherName || '—'}</td>
              <td>{item.room || '—'}</td>
              <td>{item.learningType || '—'}</td>
            </tr>)}</tbody>
          </table></div> : <div className="px-4 py-12 text-center text-sm text-muted">Belum ada jadwal KBM yang tersedia untuk akun ini.</div>}
      </section>
    </div>
  );
}
