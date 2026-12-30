import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen, CheckCircle2, LoaderCircle, RefreshCw, Search, X
} from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { EmptyState, ErrorState } from '../components/FeedbackStates.jsx';

function statusForGrade(grade) {
  const status = String(grade?.status || '').toUpperCase();
  if (status === 'FINAL') return { key: 'FINAL', label: 'Final' };
  if (status === 'DRAFT') return { key: 'DRAFT', label: 'Draft' };
  return { key: 'NOT_STARTED', label: 'Belum diinput' };
}

function subjectsForReport(report) {
  const items = (Array.isArray(report?.grades) ? report.grades : []).map((item, index) => {
    const subject = item?.subject || {};
    const status = statusForGrade(item?.grade);
    return {
      id: String(subject.subjectId || subject.code || subject.subjectName || index),
      name: subject.subjectName || 'Mata Pelajaran',
      ...status
    };
  });

  const pkl = report?.pkl;
  if (pkl?.applicable) {
    const hasScore = pkl.nilaiAkhir !== '' && pkl.nilaiAkhir !== null && pkl.nilaiAkhir !== undefined;
    items.push({
      id: 'pkl',
      name: 'Praktik Kerja Lapangan (PKL)',
      key: hasScore ? 'FINAL' : 'NOT_STARTED',
      label: hasScore ? 'Final' : 'Belum diinput'
    });
  }

  return items.sort((a, b) => a.name.localeCompare(b.name, 'id'));
}

function SubjectStatusModal({ row, onClose }) {
  const titleId = useId();
  const closeButtonRef = useRef(null);

  useEffect(() => {
    const previousActiveElement = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === 'Tab') {
        const panel = document.getElementById(titleId)?.closest('[role="dialog"]');
        const focusable = [...(panel?.querySelectorAll('button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])') || [])];
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      previousActiveElement?.focus?.();
    };
  }, [onClose, titleId]);

  const finalCount = row.finalized;
  const totalCount = row.subjects.length;

  return createPortal(
    <div className="modal-overlay z-[80]" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section role="dialog" aria-modal="true" aria-labelledby={titleId} className="modal-panel modal-panel-enter">
        <header className="modal-header">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-bold tracking-tight text-ink">Rincian mata pelajaran</h2>
            <p className="mt-1 whitespace-normal break-words text-sm leading-5 text-muted">{row.student.fullName} · NIS {row.student.nis || '—'}</p>
          </div>
          <button ref={closeButtonRef} type="button" onClick={onClose} className="icon-button shrink-0" aria-label="Tutup rincian mata pelajaran">
            <X size={18}/>
          </button>
        </header>
        <div className="modal-content max-h-[min(65vh,560px)] overflow-y-auto">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-canvas px-3.5 py-3">
            <span className="text-xs text-muted">Nilai FINAL</span>
            <strong className="text-sm tabular-nums text-ink">{finalCount} dari {totalCount} mapel</strong>
          </div>
          {row.subjects.length ? (
            <div className="divide-y divide-line overflow-hidden rounded-xl border border-line">
              {row.subjects.map((subject) => (
                <div key={subject.id} className="flex min-w-0 items-center justify-between gap-3 px-3.5 py-3">
                  <span className="min-w-0 break-words text-xs font-medium leading-5 text-ink">{subject.name}</span>
                  <StatusBadge status={subject.key}/>
                </div>
              ))}
            </div>
          ) : (
            <p className="rounded-xl bg-canvas px-4 py-8 text-center text-xs text-muted">Belum ada mata pelajaran pada rapor siswa ini.</p>
          )}
          {row.reportError && <p role="alert" className="mt-3 text-xs text-rose-700">{row.reportError}</p>}
        </div>
        <footer className="modal-footer justify-end">
          <button type="button" onClick={onClose} className="button-primary">Tutup</button>
        </footer>
      </section>
    </div>,
    document.body
  );
}

function StatusBadge({ status }) {
  const styles = {
    FINAL: 'badge rz-badge-soft',
    DRAFT: 'badge rz-badge-outline',
    NOT_STARTED: 'badge rz-badge-highlight'
  };
  return <span className={'inline-flex whitespace-nowrap ' + (styles[status] || styles.NOT_STARTED)}>
    {status === 'FINAL' ? 'Final' : status === 'DRAFT' ? 'Draft' : 'Belum diinput'}
  </span>;
}

export default function HomeroomCompletenessPage() {
  const { token } = useAuth();
  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState('');
  const [students, setStudents] = useState([]);
  const [term, setTerm] = useState(null);
  const [completeness, setCompleteness] = useState(null);
  const [reports, setReports] = useState({});
  const [reportErrors, setReportErrors] = useState({});
  const [search, setSearch] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [loadingReports, setLoadingReports] = useState(false);
  const [error, setError] = useState('');
  const [reloadVersion, setReloadVersion] = useState(0);
  const classRequestRef = useRef(0);
  const reportRequestRef = useRef(0);

  const selectedClass = useMemo(
    () => classes.find((item) => String(item.classId) === String(classId)) || null,
    [classes, classId]
  );
  const completenessRow = useMemo(
    () => (completeness?.classes || []).find((item) => String(item.classId) === String(classId)) || null,
    [completeness, classId]
  );
  const periodLabel = term
    ? term.academicYear + ' · ' + (String(term.semester).toUpperCase() === 'GENAP' ? 'Genap' : 'Ganjil')
    : 'Periode aktif';

  const rows = useMemo(() => students.map((student) => {
    const id = String(student.studentId);
    const report = reports[id];
    const subjects = subjectsForReport(report);
    const pending = subjects.filter((item) => item.key !== 'FINAL');
    const finalized = subjects.length - pending.length;
    return {
      id,
      student,
      subjects,
      pending,
      finalized,
      reportLoaded: Object.prototype.hasOwnProperty.call(reports, id),
      reportError: reportErrors[id] || ''
    };
  }), [students, reports, reportErrors]);

  const filteredRows = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('id-ID');
    if (!query) return rows;
    return rows.filter(({ student, pending }) =>
      [student.fullName, student.nis, ...pending.map((item) => item.name)]
        .some((value) => String(value || '').toLocaleLowerCase('id-ID').includes(query))
    );
  }, [rows, search]);

  const incompleteCount = rows.filter((row) => row.reportLoaded && row.pending.length > 0).length;
  const completeCount = rows.filter((row) => row.reportLoaded && row.subjects.length > 0 && row.pending.length === 0).length;
  const selectedStudentRow = rows.find((row) => row.id === selectedStudentId) || null;
  const closeSubjectModal = useCallback(() => setSelectedStudentId(''), []);

  const loadInitial = useCallback(async () => {
    setLoadingInitial(true);
    setError('');
    try {
      const [classResult, settingResult] = await Promise.all([
        api.homeroomClasses(token),
        api.getSettings(token)
      ]);
      const nextClasses = classResult.classes || [];
      setClasses(nextClasses);
      setTerm({
        academicYear: settingResult.settings?.activeAcademicYear || '',
        semester: settingResult.settings?.activeSemester || 'GANJIL'
      });
      setClassId((current) => current && nextClasses.some((item) => String(item.classId) === String(current))
        ? current
        : String(nextClasses[0]?.classId || ''));
    } catch (loadError) {
      setError(loadError.message || 'Data kelas wali belum dapat dimuat.');
    } finally {
      setLoadingInitial(false);
    }
  }, [token]);

  useEffect(() => { loadInitial(); }, [loadInitial]);

  useEffect(() => {
    const requestId = ++classRequestRef.current;
    if (!classId || !term?.academicYear || !term?.semester) {
      setStudents([]);
      setCompleteness(null);
      setReports({});
      setLoadingStudents(false);
      return undefined;
    }

    let active = true;
    setLoadingStudents(true);
    setLoadingReports(false);
    setStudents([]);
    setReports({});
    setReportErrors({});
    setSelectedStudentId('');
    setError('');

    Promise.all([
      api.homeroomStudents(classId, token),
      api.homeroomCompleteness(term, token)
    ]).then(([studentResult, completenessResult]) => {
      if (!active || requestId !== classRequestRef.current) return;
      setStudents(studentResult.students || []);
      setCompleteness(completenessResult);
    }).catch((loadError) => {
      if (!active || requestId !== classRequestRef.current) return;
      setError(loadError.message || 'Daftar siswa belum dapat dimuat.');
    }).finally(() => {
      if (active && requestId === classRequestRef.current) setLoadingStudents(false);
    });

    return () => { active = false; };
  }, [classId, term, token]);

  useEffect(() => {
    const requestId = ++reportRequestRef.current;
    if (!students.length || !classId || !term) {
      setReports({});
      setReportErrors({});
      setLoadingReports(false);
      return undefined;
    }

    let active = true;
    setLoadingReports(true);
    setReports({});
    setReportErrors({});

    (async () => {
      for (let index = 0; index < students.length; index += 4) {
        const batch = students.slice(index, index + 4);
        const results = await Promise.all(batch.map(async (student) => {
          const id = String(student.studentId);
          try {
            const report = await api.homeroomReport({ studentId: student.studentId, classId, ...term }, token);
            return { id, report };
          } catch (loadError) {
            return { id, error: loadError.message || 'Gagal memuat rapor siswa.' };
          }
        }));

        if (!active || requestId !== reportRequestRef.current) return;
        setReports((current) => ({
          ...current,
          ...Object.fromEntries(results.filter((item) => item.report).map((item) => [item.id, item.report]))
        }));
        setReportErrors((current) => ({
          ...current,
          ...Object.fromEntries(results.filter((item) => item.error).map((item) => [item.id, item.error]))
        }));
      }
    })().catch((loadError) => {
      if (active && requestId === reportRequestRef.current) setError(loadError.message || 'Monitoring kelengkapan rapor belum berhasil dimuat.');
    }).finally(() => {
      if (active && requestId === reportRequestRef.current) setLoadingReports(false);
    });

    return () => { active = false; };
  }, [students, classId, term, token, reloadVersion]);

  if (loadingInitial) {
    return <div className="flex min-h-56 items-center justify-center gap-2 text-sm text-muted" role="status">
      <LoaderCircle size={18} className="animate-spin"/> Memuat kelas wali…
    </div>;
  }

  if (!classes.length) {
    return <EmptyState icon={BookOpen} title="Belum ada kelas tanggung jawab" description="Akun ini belum ditetapkan sebagai Wali Kelas." />;
  }

  if (error && !students.length) {
    return <ErrorState title="Monitoring rapor belum dapat dimuat" message={error} onRetry={loadInitial} retryLabel="Coba lagi"/>;
  }

  return (
    <div className="rz-homeroom-completeness space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink">Monitoring Kelengkapan Rapor</h1>
          <p className="mt-1 text-xs text-muted">{periodLabel}</p>
        </div>
        <button type="button" onClick={() => setReloadVersion((value) => value + 1)} disabled={loadingStudents || loadingReports || !students.length}
          className="button-secondary min-h-10 gap-2 disabled:opacity-50" title="Muat ulang data rapor">
          <RefreshCw size={15} className={loadingReports ? 'animate-spin' : ''}/> Muat ulang
        </button>
      </div>

      <section className="rounded-xl border border-line bg-white p-4 shadow-card sm:p-5">
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(240px,320px)]">
          <label className="block min-w-0">
            <span className="form-label">Kelas</span>
            <select className="field-control form-select" value={classId} onChange={(event) => setClassId(event.target.value)}>
              {classes.map((item) => <option key={item.classId} value={item.classId}>{item.className} · {item.jurusan || 'Program keahlian'}</option>)}
            </select>
          </label>
          <label className="relative block min-w-0">
            <span className="form-label">Cari siswa atau mata pelajaran</span>
            <Search size={15} className="pointer-events-none absolute left-3 top-[42px] text-slate-400"/>
            <input className="field-control pl-9" type="search" aria-label="Cari nama siswa, NIS, atau mata pelajaran" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nama, NIS, atau mapel…"/>
          </label>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line pt-3 text-xs">
          <span className="text-muted"><strong className="text-ink">{students.length}</strong> siswa</span>
          <span className="text-emerald-700"><strong>{completenessRow?.finalized ?? '—'}</strong> final</span>
          <span className="text-blue-700"><strong>{completenessRow?.drafts ?? '—'}</strong> draft</span>
          <span className="text-amber-800"><strong>{completenessRow?.missing ?? '—'}</strong> belum diinput</span>
          {selectedClass && <span className="ml-auto text-muted">{selectedClass.className}</span>}
        </div>
      </section>

      {error && <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">{error}</div>}

      {loadingStudents ? (
        <div className="flex min-h-48 items-center justify-center gap-2 text-sm text-muted" role="status"><LoaderCircle size={18} className="animate-spin"/> Memuat daftar siswa…</div>
      ) : !students.length ? (
        <EmptyState icon={BookOpen} title="Belum ada siswa aktif pada kelas ini"/>
      ) : (
        <section className="overflow-hidden rounded-xl border border-line bg-white shadow-card">
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
            <h2 className="text-sm font-semibold text-ink">Status per siswa</h2>
            <span className="text-xs text-muted">{filteredRows.length} dari {rows.length} siswa</span>
          </div>
          {loadingReports && <div className="flex items-center gap-2 border-b border-line bg-slate-50 px-4 py-2 text-xs text-muted" role="status"><LoaderCircle size={14} className="animate-spin"/> Memeriksa nilai tiap siswa…</div>}
          <div className="homeroom-table-region overflow-x-auto" role="region" aria-label="Status kelengkapan rapor setiap siswa" tabIndex={0}>
            <table className="homeroom-data-table w-full min-w-[760px] border-collapse text-left text-sm">
              <thead className="bg-slate-50 text-muted"><tr>
                <th className="w-12 px-3 py-3 text-center font-semibold">No.</th>
                <th className="px-3 py-3 font-semibold">Nama siswa</th>
                <th className="px-3 py-3 text-center font-semibold">Mapel final</th>
                <th className="px-3 py-3 font-semibold">Kelengkapan</th>
                <th className="px-3 py-3 text-right font-semibold">Detail</th>
              </tr></thead>
              <tbody>
                {filteredRows.map((row, index) => {
                  const isLoading = loadingReports && !row.reportLoaded && !row.reportError;
                  const complete = row.reportLoaded && row.subjects.length > 0 && row.pending.length === 0;
                  return (
                    <tr key={row.id} className="border-t border-line align-middle hover:bg-slate-50">
                        <td data-label="No." className="px-3 py-3 text-center tabular-nums text-muted">{index + 1}</td>
                        <td data-label="Nama siswa" className="px-3 py-3">
                          <p className="font-semibold text-ink">{row.student.fullName}</p>
                          <p className="mt-1 text-xs text-muted">NIS {row.student.nis || '—'}</p>
                        </td>
                        <td data-label="Mapel final" className="px-3 py-3 text-center font-semibold tabular-nums text-ink">
                          {isLoading ? '…' : row.reportLoaded ? row.finalized + '/' + row.subjects.length : '—'}
                        </td>
                        <td data-label="Kelengkapan" className="px-3 py-3">
                          {isLoading ? <span className="homeroom-loading-shimmer" aria-label="Memuat status rapor"/> : row.reportError ? <div className="flex flex-wrap items-center gap-2"><span className="text-rose-700" title={row.reportError}>Gagal dimuat</span><button type="button" className="button-secondary min-h-9 px-2 text-xs" onClick={() => setReloadVersion((value) => value + 1)} disabled={loadingReports} aria-label={"Coba muat ulang rapor " + row.student.fullName}>Coba lagi</button></div> : row.reportLoaded && !row.subjects.length ? <span className="text-muted">Belum ada mapel</span> : (
                            <span className={'inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ' + (complete ? 'badge rz-badge-soft' : 'badge rz-badge-highlight')}>
                              {complete ? 'Lengkap' : row.pending.length + ' belum FINAL'}
                            </span>
                          )}
                        </td>
                        <td data-label="Detail" className="px-3 py-3 text-right">
                          <button type="button" disabled={!row.reportLoaded} onClick={() => setSelectedStudentId(row.id)} className="button-secondary min-h-9 gap-1 px-3 text-xs disabled:opacity-50">
                            <BookOpen size={13}/> Lihat mapel
                          </button>
                        </td>
                      </tr>
                  );
                })}
                {!filteredRows.length && <tr><td colSpan={5} className="px-3 py-10 text-center text-xs text-muted">Siswa atau mata pelajaran tidak ditemukan.</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 text-xs text-muted">
            <span>{loadingReports ? "Memeriksa kelengkapan…" : incompleteCount + " siswa belum lengkap"}</span>
            <span>{loadingReports ? "Data belum seluruhnya selesai dimuat" : completeCount + " siswa lengkap"}</span>
          </div>
        </section>
      )}
      {selectedStudentRow && <SubjectStatusModal row={selectedStudentRow} onClose={closeSubjectModal}/>}
    </div>
  );
}
