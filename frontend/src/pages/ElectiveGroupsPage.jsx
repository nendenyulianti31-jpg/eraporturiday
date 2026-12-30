import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Check, Pencil, Plus, RefreshCw, Save, Search, Trash2, Users, X } from 'lucide-react';
import { api } from '../api.js';
import { useDeleteManager } from '../components/DeleteManager.jsx';

export default function ElectiveGroupsPage({ token }) {
  const { requestDelete } = useDeleteManager();
  const [groups, setGroups] = useState([]);
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const saveLock = useRef(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [groupQuery, setGroupQuery] = useState('');
  const [query, setQuery] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');
  const [form, setForm] = useState({ groupId: '', groupName: '', subjectId: '', teacherId: '', academicYear: '', semester: 'GANJIL', studentIds: [] });

  async function load() {
    setLoading(true); setError('');
    try {
      const [groupResult, studentResult, classResult, subjectResult, userResult, settingResult] = await Promise.all([
        api.electiveGroups(token), api.listEntity('Siswa', token), api.listEntity('Kelas', token),
        api.listEntity('Mapel', token), api.listUsers(token), api.getSettings(token)
      ]);
      setGroups(groupResult.groups || []);
      setStudents((studentResult.records || []).filter((item) => item.isActive !== false && String(item.isActive).toLowerCase() !== 'false'));
      setClasses((classResult.records || []).filter((item) => item.isActive !== false && String(item.isActive).toLowerCase() !== 'false'));
      setSubjects((subjectResult.records || []).filter((item) => item.isActive !== false && String(item.isActive).toLowerCase() !== 'false' && item.subjectType === 'PILIHAN'));
      setTeachers((userResult.users || []).filter((item) => item.isActive !== false && item.roles?.includes('GURU_MAPEL')));
      setSettings(settingResult.settings || {});
      setForm((current) => ({ ...current, academicYear: current.academicYear || settingResult.settings?.activeAcademicYear || '2026/2027', semester: settingResult.settings?.activeSemester || current.semester || 'GANJIL' }));
    } catch (e) { setError(e.message || 'Data mapel pilihan belum dapat dimuat.'); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, [token]);
  useEffect(() => {
    const handleCommittedDelete = (event) => { if (event.detail?.eventKey === 'elective-group') load(); };
    window.addEventListener('erapor:delete-committed', handleCommittedDelete);
    return () => window.removeEventListener('erapor:delete-committed', handleCommittedDelete);
  }, [token]);

  const selected = useMemo(() => new Set(form.studentIds.map(String)), [form.studentIds]);
  const filteredGroups = useMemo(() => {
    const normalized = groupQuery.trim().toLocaleLowerCase('id-ID');
    if (!normalized) return groups;
    return groups.filter((group) => [group.groupName, group.subjectName, group.teacherName, group.academicYear, group.semester]
      .some((value) => String(value || '').toLocaleLowerCase('id-ID').includes(normalized)));
  }, [groups, groupQuery]);
  const filteredStudents = useMemo(() => students.filter((student) => {
    const q = query.trim().toLowerCase();
    const cls = classes.find((item) => String(item.classId) === String(student.classId));
    return (classFilter === 'ALL' || String(student.classId) === classFilter) &&
      (!q || [student.fullName, student.nis, cls?.className].some((value) => String(value || '').toLowerCase().includes(q)));
  }), [students, classes, query, classFilter]);
  const groupedStudents = useMemo(() => classes.map((cls) => ({ ...cls, students: filteredStudents.filter((student) => String(student.classId) === String(cls.classId)) })).filter((item) => item.students.length), [classes, filteredStudents]);

  function startNew() {
    setError(''); setNotice('');
    setForm({ groupId: '', groupName: '', subjectId: subjects[0]?.subjectId || '', teacherId: teachers[0]?.userId || '', academicYear: settings.activeAcademicYear || '2026/2027', semester: settings.activeSemester || 'GANJIL', studentIds: [] });
    setQuery(''); setClassFilter('ALL');
  }
  function editGroup(group) {
    setError(''); setNotice('');
    setForm({ groupId: group.groupId, groupName: group.groupName, subjectId: group.subjectId, teacherId: group.teacherId, academicYear: group.academicYear, semester: group.semester, studentIds: (group.studentIds || []).map(String) });
    setQuery(''); setClassFilter('ALL');
  }
  function toggleStudent(id) {
    setForm((current) => ({ ...current, studentIds: current.studentIds.map(String).includes(String(id)) ? current.studentIds.filter((item) => String(item) !== String(id)) : [...current.studentIds.map(String), String(id)] }));
  }
  function toggleVisible() {
    const ids = filteredStudents.map((item) => String(item.studentId));
    const allSelected = ids.length && ids.every((id) => selected.has(id));
    setForm((current) => ({ ...current, studentIds: allSelected ? current.studentIds.map(String).filter((id) => !ids.includes(id)) : [...new Set([...current.studentIds.map(String), ...ids])] }));
  }
  async function save(event) {
    event.preventDefault();
    if (saveLock.current) return;
    saveLock.current = true;
    setSaving(true); setError(''); setNotice('');
    try {
      await api.saveElectiveGroup({ ...form, isActive: true }, token);
      setNotice('Kelompok mapel pilihan berhasil disimpan. Daftar peserta sudah diperbarui.');
      setForm((current) => ({ ...current, groupId: '' }));
      await load();
    } catch (e) { setError(e.message || 'Kelompok belum berhasil disimpan.'); }
    finally {
      saveLock.current = false;
      setSaving(false);
    }
  }
  function remove(group) {
    const previousIndex = groups.findIndex((item) => String(item.groupId) === String(group.groupId));
    const wasEditing = String(form.groupId) === String(group.groupId);
    requestDelete({
      title: 'Hapus kelompok mapel pilihan?',
      itemLabel: group.groupName,
      scope: 'MAPEL PILIHAN',
      eventKey: 'elective-group',
      description: 'Kelompok akan disembunyikan dari daftar terlebih dahulu. Anda masih memiliki 6,5 detik untuk Undo sebelum penghapusan dikirim ke server. Kelompok yang sudah memiliki data nilai atau capaian tetap tidak dapat dihapus.',
      successMessage: 'Kelompok ' + group.groupName + ' berhasil dihapus.',
      onOptimistic: () => {
        setGroups((current) => current.filter((item) => String(item.groupId) !== String(group.groupId)));
        if (wasEditing) startNew();
        setError(''); setNotice('');
      },
      onUndo: () => setGroups((current) => {
        if (current.some((item) => String(item.groupId) === String(group.groupId))) return current;
        const restored = [...current];
        restored.splice(Math.min(Math.max(previousIndex, 0), restored.length), 0, group);
        return restored;
      }),
      onCommit: () => api.deleteElectiveGroup(group.groupId, token)
    });
  }

  if (loading) return <div className="rounded-2xl border border-line bg-white p-8 text-center text-sm text-muted">Memuat data kelompok belajar…</div>;
  return <div className="grid gap-5 2xl:grid-cols-[minmax(420px,.95fr)_minmax(0,1.4fr)]">
    <section className="rounded-xl border border-line bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-center justify-between gap-3"><div><h2 className="text-sm font-semibold text-ink">Kelompok yang dibuat</h2><p className="mt-1 text-xs text-muted">{groups.length} kelompok terdaftar</p></div><button type="button" onClick={load} className="icon-button" title="Perbarui"><RefreshCw size={15}/></button></div>
      <button type="button" onClick={startNew} className="button-primary mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2"><Plus size={15}/>Buat kelompok baru</button>
      <div className="mt-4">
      <label className="relative block">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true"/>
        <input className="field-control min-h-[44px] pl-9 form-control" value={groupQuery} onChange={(event) => setGroupQuery(event.target.value)} placeholder="Cari kelompok, mapel, atau guru…" aria-label="Cari kelompok mapel pilihan"/>
      </label>
      <div className="mt-3 overflow-x-auto">
        <table className="data-table w-full min-w-[560px] text-left text-sm">
          <thead><tr><th>Kelompok</th><th>Mata pelajaran & guru</th><th>Peserta</th><th>Periode</th><th>Aksi</th></tr></thead>
          <tbody>
            {filteredGroups.map((group) => (
              <tr key={group.groupId} className={form.groupId === group.groupId ? 'bg-brand-50/50' : ''}>
                <td className="font-semibold text-ink">{group.groupName}</td>
                <td><span className="block font-medium text-ink">{group.subjectName || '—'}</span><span className="text-xs text-muted">{group.teacherName || 'Guru belum ditetapkan'}</span></td>
                <td className="tabular-nums">{Number(group.studentCount || 0).toLocaleString('id-ID')}</td>
                <td><span className="block">{group.academicYear || '—'}</span><span className="text-xs text-muted">{group.semester || '—'}</span></td>
                <td>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => editGroup(group)} className="button-secondary inline-flex min-h-[44px] items-center gap-1.5 px-3 text-xs" aria-label={'Ubah ' + group.groupName}><Pencil size={14}/>Ubah</button>
                    <button type="button" onClick={() => remove(group)} className="button-secondary inline-flex min-h-[44px] items-center gap-1.5 px-3 text-xs text-rose-700" aria-label={'Hapus ' + group.groupName}><Trash2 size={14}/>Hapus</button>
                  </div>
                </td>
              </tr>
            ))}
            {!filteredGroups.length && <tr><td colSpan="5" className="px-4 py-8 text-center text-sm text-muted">{groups.length ? 'Tidak ada kelompok yang cocok dengan pencarian.' : 'Belum ada kelompok mapel pilihan.'}</td></tr>}
          </tbody>
        </table>
      </div>      </div>
    </section>
    <section className="rounded-xl border border-line bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-4"><h2 className="text-sm font-semibold text-ink">{form.groupId ? 'Ubah kelompok & peserta' : 'Buat kelompok mapel pilihan'}</h2></div>
      {error && <div role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-xs text-red-700">{error}</div>}
      {notice && <div role="status" className="mb-3 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-700">{notice}</div>}
      {!subjects.length && <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800">Belum ada mapel yang ditandai sebagai <b>Pilihan</b>. Buka menu Mata Pelajaran, lalu ubah Jenis Mata Pelajaran menjadi Pilihan.</div>}
      <form onSubmit={save} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block sm:col-span-2"><span className="form-label">Nama kelompok</span><input required maxLength={120} className="field-control form-control" placeholder="Contoh: Bahasa Jepang XI" value={form.groupName} onChange={(e) => setForm({ ...form, groupName: e.target.value })}/></label>
          <label className="block"><span className="form-label">Mata pelajaran pilihan</span><select required className="field-control form-select" value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })}><option value="">Pilih mapel</option>{subjects.map((s) => <option key={s.subjectId} value={s.subjectId}>{s.code} · {s.subjectName}</option>)}</select></label>
          <label className="block"><span className="form-label">Guru pengampu</span><select required className="field-control form-select" value={form.teacherId} onChange={(e) => setForm({ ...form, teacherId: e.target.value })}><option value="">Pilih guru</option>{teachers.map((t) => <option key={t.userId} value={t.userId}>{t.fullName}</option>)}</select></label>
          <label className="block"><span className="form-label">Tahun ajaran</span><input required className="field-control form-control" value={form.academicYear} onChange={(e) => setForm({ ...form, academicYear: e.target.value })}/></label>
          <label className="block"><span className="form-label">Semester</span><select className="field-control form-select" value={form.semester} onChange={(e) => setForm({ ...form, semester: e.target.value })}><option value="GANJIL">Ganjil</option><option value="GENAP">Genap</option></select></label>
        </div>
        <div className="border-t border-line pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-sm font-semibold text-ink">Peserta kelompok</h3><p className="mt-1 text-xs text-muted">{form.studentIds.length} siswa dipilih</p></div><button type="button" onClick={toggleVisible} className="button-secondary min-h-[44px] text-xs">{filteredStudents.length && filteredStudents.every((s) => selected.has(String(s.studentId))) ? 'Batalkan pilihan tampil' : 'Pilih semua hasil filter'}</button></div>
          <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_190px]"><label className="relative block"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"/><input className="field-control pl-9 form-control" placeholder="Cari nama atau NIS…" value={query} onChange={(e) => setQuery(e.target.value)}/></label><select className="field-control form-select" value={classFilter} onChange={(e) => setClassFilter(e.target.value)}><option value="ALL">Semua kelas</option>{classes.map((c) => <option key={c.classId} value={c.classId}>{c.className}</option>)}</select></div>
          <div className="mt-3 max-h-[430px] space-y-4 overflow-y-auto rounded-xl border border-line p-3">
            {groupedStudents.map((group) => <div key={group.classId}><div className="mb-2 flex items-center justify-between"><p className="text-xs font-bold text-ink">{group.className}</p><span className="text-xs text-muted">{group.students.filter((s) => selected.has(String(s.studentId))).length}/{group.students.length} dipilih</span></div><div className="grid gap-1 sm:grid-cols-2">{group.students.map((student) => <label key={student.studentId} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-xs hover:bg-canvas"><input type="checkbox" checked={selected.has(String(student.studentId))} onChange={() => toggleStudent(String(student.studentId))} className="h-4 w-4 rounded border-line text-brand-700 focus:ring-brand-500"/><span className="min-w-0 flex-1"><span className="block truncate font-medium text-ink">{student.fullName}</span><span className="text-xs text-muted">NIS {student.nis || '—'}</span></span></label>)}</div></div>)}
            {!groupedStudents.length && <p className="py-8 text-center text-xs text-muted">Tidak ada siswa yang cocok dengan filter.</p>}
          </div>
        </div>
        <div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={startNew} className="button-secondary min-h-[44px]"><X size={14}/>Kosongkan</button><button type="submit" disabled={saving || !subjects.length || !teachers.length || !form.studentIds.length} className="button-primary min-h-[44px]"><Save size={15}/>{saving ? 'Menyimpan…' : 'Simpan kelompok & peserta'}</button></div>
      </form>
    </section>
  </div>;
}
