import React from 'react';
import { Download, Printer } from 'lucide-react';
import { downloadReportDocx } from '../utils/reportDocx.js';

const REPORT_GROUPS = [
  { key: 'UMUM', label: 'A. Umum' },
  { key: 'KEJURUAN', label: 'B. Kejuruan' },
  { key: 'PILIHAN', label: 'C. Mata Pelajaran Pilihan' },
  { key: 'MUATAN_LOKAL', label: 'D. Muatan Lokal' }
];

function parseKokurikulerDetails(value = '') {
  try {
    const parsed = JSON.parse(String(value || ''));
    if (parsed && typeof parsed === 'object') return {
      dimensions: [parsed.mainDimension, parsed.growthDimension].filter(Boolean).join(' · '),
      processScore: parsed.processScore ?? '',
      productScore: parsed.productScore ?? '',
      reflectionScore: parsed.reflectionScore ?? '',
      finalScore: parsed.finalScore ?? ''
    };
  } catch { /* format lama berupa teks biasa */ }
  return { dimensions: String(value || ''), processScore: '', productScore: '', reflectionScore: '', finalScore: '' };
}

function reportGroupKey(subject = {}) {
  const group = String(subject.subjectGroup || '').toUpperCase();
  if (group === 'PILIHAN' || String(subject.subjectType || '').toUpperCase() === 'PILIHAN') return 'PILIHAN';
  if (group === 'MUATAN_LOKAL') return 'MUATAN_LOKAL';
  if (group === 'UMUM') return 'UMUM';
  return 'KEJURUAN';
}

function groupReportGrades(grades = [], pkl = null) {
  return REPORT_GROUPS.map((group) => {
    const items = grades.filter((item) => reportGroupKey(item.subject || {}) === group.key)
      .sort((a, b) => String(a.subject?.subjectName || '').localeCompare(String(b.subject?.subjectName || ''), 'id'));
    if (group.key === 'KEJURUAN' && pkl?.applicable) {
      const hasScore = pkl.nilaiAkhir !== '' && pkl.nilaiAkhir !== null && pkl.nilaiAkhir !== undefined;
      const pklItem = {
        isPKL: true,
        subject: { subjectName: 'Praktik Kerja Lapangan (PKL)', code: 'PKL', subjectGroup: 'KEJURUAN' },
        grade: {
          gradeId: pkl.pklId || 'PKL-' + (pkl.studentId || 'student'),
          finalScore: hasScore ? Number(pkl.nilaiAkhir) : '',
          status: hasScore ? 'FINAL' : 'NOT_STARTED',
          achievementDescription: pkl.predikat || 'Penilaian PKL belum diinput.'
        }
      };
      const normalize = (value) => String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      const pkkIndex = items.findIndex((item) => {
        const name = normalize(item.subject?.subjectName);
        const code = normalize(item.subject?.code);
        return name.includes('PRODUKKREATIF') || name.includes('KEWIRAUSAHAAN') ||
          name === 'KIK' || code === 'KIK' || code === 'PKK';
      });
      items.splice(pkkIndex < 0 ? items.length : pkkIndex + 1, 0, pklItem);
    }
    return { ...group, items };
  }).filter((group) => group.items.length);
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
}

function formatReportDate(value) {
  if (!value) return '...........................';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(value)) ? new Date(String(value) + 'T12:00:00') : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
}

function semesterLabel(semester) {
  return semester === 'GENAP' ? 'GENAP' : 'GASAL';
}

function semesterNumber(semester) {
  return semester === 'GENAP' ? '2 (Dua)' : '1 (Satu)';
}

function phaseFromClass(classInfo = {}) {
  if (classInfo.phase) return classInfo.phase;
  return classInfo.tingkat === 'X' ? 'E' : classInfo.tingkat === 'XI' || classInfo.tingkat === 'XII' ? 'F' : '—';
}

function competencyParagraphs(value) {
  const parts = String(value || '—').split(/\n+/).map(part => part.trim()).filter(Boolean);
  return <div className="report-competency">{parts.length ? parts.map((part, index) => <p key={index}>{part}</p>) : <p>—</p>}</div>;
}

function ReportFirstPage({ report }) {
  if (!report) return null;
  const {
    school = {}, student = {}, class: classInfo = {}, term = {},
    grades = [], attendance = {}, extracurriculars = [], p5 = [], pkl = null,
    homeroomNote = ''
  } = report;
  const schoolTitle = school.schoolName || 'SMK Tutwuri Handayani';
  const address = school.schoolAddress || '—';

  return (
    <article className="report-page report-first-page">
      <table className="report-identity-table">
        <colgroup>
          <col className="identity-label" /><col className="identity-colon" /><col className="identity-value identity-value-left" />
          <col className="identity-label identity-label-right" /><col className="identity-colon" /><col className="identity-value identity-value-right" />
        </colgroup>
        <tbody>
          <tr><th>Nama</th><td>:</td><td>{student.fullName || '—'}</td><th>Kelas</th><td>:</td><td>{classInfo.className || '—'}</td></tr>
          <tr><th>NIS / NISN</th><td>:</td><td>{[student.nis, student.nisn].filter(Boolean).join(' / ') || '—'}</td><th>Fase</th><td>:</td><td>{phaseFromClass(classInfo)}</td></tr>
          <tr><th>Nama Sekolah</th><td>:</td><td>{schoolTitle}</td><th>Semester</th><td>:</td><td>{semesterNumber(term.semester)}</td></tr>
          <tr><th>Alamat</th><td>:</td><td className="identity-address">{address}</td><th>Tahun Pelajaran</th><td>:</td><td>{term.academicYear || '—'}</td></tr>
        </tbody>
      </table>

      <h1 className="report-main-title">LAPORAN HASIL BELAJAR (RAPOR)</h1>

      <table className="report-table report-grade-table">
        <colgroup><col style={{ width: '7.35%' }} /><col style={{ width: '27.94%' }} /><col style={{ width: '14.71%' }} /><col style={{ width: '50%' }} /></colgroup>
        <thead><tr><th className="report-center">No.</th><th>Mata Pelajaran</th><th className="report-center">Nilai Akhir</th><th>Capaian Kompetensi</th></tr></thead>
        <tbody>
          {groupReportGrades(grades, pkl).length ? groupReportGrades(grades, pkl).map((group) => (
            <React.Fragment key={group.key}>
              <tr className="report-grade-group"><th colSpan="4">{group.label}</th></tr>
              {group.items.map((item, index) => (
                <tr key={item.grade?.gradeId || (group.key + '-grade-' + index)}>
                  <td className="report-center">{group.items.length > 1 ? index + 1 : ''}</td>
                  <td>{item.subject?.subjectName || '—'}</td>
                  <td className="report-center report-score">
                    {item.grade?.finalScore !== '' && item.grade?.finalScore !== null && item.grade?.finalScore !== undefined
                      ? Number(item.grade.finalScore).toLocaleString('id-ID', { maximumFractionDigits: 2 })
                      : String(item.grade?.status || '').toUpperCase() === 'NOT_STARTED' ? 'Belum diinput' : 'Belum lengkap'}
                    {String(item.grade?.status || '').toUpperCase() !== 'FINAL' && <span className="no-print mt-1 block text-[9px] font-bold tracking-wide text-amber-700">{String(item.grade?.status || '').toUpperCase() === 'DRAFT' ? 'DRAFT' : 'BELUM DIINPUT'}</span>}
                  </td>
                  <td className="report-competency">{competencyParagraphs(item.grade?.achievementDescription)}</td>
                </tr>
              ))}
            </React.Fragment>
          )) : <tr><td colSpan="4" className="report-center">Belum ada nilai final yang tersedia.</td></tr>}
        </tbody>
      </table>

      <section className="report-kokurikuler">
        <h2>Kokurikuler</h2>
        {p5.length ? p5.map((item, index) => {
          const details = parseKokurikulerDetails(item.dimension);
          return (
            <div className="report-kokurikuler-item" key={item.p5Id || `kokurikuler-${index}`}>
              <h3>Tema/Topik {index + 1} : {item.theme || '—'}{details.dimensions ? ` / ${details.dimensions}` : ''}</h3>
              {(details.processScore !== '' || details.productScore !== '' || details.reflectionScore !== '') && (
                <table className="report-table" style={{ margin: '5px 0 7px', fontSize: '8.5pt' }}>
                  <thead><tr><th>Proses (40%)</th><th>Produk/Karya (35%)</th><th>Refleksi (25%)</th><th>Nilai Akhir</th></tr></thead>
                  <tbody><tr>
                    <td className="report-center">{details.processScore === '' ? '—' : details.processScore}</td>
                    <td className="report-center">{details.productScore === '' ? '—' : details.productScore}</td>
                    <td className="report-center">{details.reflectionScore === '' ? '—' : details.reflectionScore}</td>
                    <td className="report-center"><strong>{details.finalScore === '' ? '—' : details.finalScore}</strong></td>
                  </tr></tbody>
                </table>
              )}
              <p>{item.achievementLevel ? <strong>{item.achievementLevel}. </strong> : null}{item.description || 'Belum ada deskripsi kokurikuler.'}</p>
            </div>
          );
        }) : <p className="report-empty">Belum ada data kokurikuler pada semester ini.</p>}
      </section>

      <section className="report-extra-section">
        <table className="report-table report-extra-table">
          <colgroup><col style={{ width: '7.35%' }} /><col style={{ width: '30.88%' }} /><col style={{ width: '61.77%' }} /></colgroup>
          <thead><tr><th className="report-center">No</th><th>Kegiatan Ekstrakurikuler</th><th>Keterangan</th></tr></thead>
          <tbody>
            {extracurriculars.length ? extracurriculars.map((item, index) => (
              <tr key={item.extracurricularId || `extra-${index}`}>
                <td className="report-center">{index + 1}</td>
                <td>{item.activityName || '—'}</td>
                <td>{[item.achievement, item.description].filter(Boolean).join(' · ') || '—'}</td>
              </tr>
            )) : <tr><td colSpan="3" className="report-center">Belum ada data ekstrakurikuler.</td></tr>}
          </tbody>
        </table>
      </section>

      <div className="report-bottom-grid">
        <section>
          <h2>Kehadiran</h2>
          <table className="report-table report-attendance-table">
            <tbody>
              <tr><th>Sakit</th><td>{attendance.sakitDays ?? 0} hari</td></tr>
              <tr><th>Izin</th><td>{attendance.izinDays ?? 0} hari</td></tr>
              <tr><th>Tanpa Keterangan</th><td>{attendance.alphaDays ?? 0} hari</td></tr>
            </tbody>
          </table>
        </section>
        <section>
          <h2>Catatan Wali Kelas</h2>
          <div className="report-homeroom-note">{homeroomNote || '—'}</div>
        </section>
      </div>
      <div className="report-footer-blocks"><ReportSignatures report={report} /></div>
    </article>
  );
}

function ReportSignatures({ report }) {
  const { school = {}, homeroomTeacher = {} } = report;
  const city = school.city || '...........................';
  const reportDate = formatReportDate(school.reportDate || school.reportMonthYear);
  return <>
    <section className="report-parent-response">
      <h2>Tanggapan Orang Tua/Wali Murid</h2>
      <div className="report-parent-response-writing">{school.parentResponse || ''}</div>
    </section>
    <p className="report-signing-date">{city}, {reportDate}</p>
    <div className="report-signature-pair">
      <section><p>Orang Tua/Wali</p><div className="report-signature-space" /><p className="report-signature-name">( ........................................ )</p></section>
      <section><p>Wali Kelas</p><div className="report-signature-space" /><p className="report-signature-name">{homeroomTeacher.fullName || '...........................'}</p><p className="report-nip">{homeroomTeacher.idType || 'NIP'}. {homeroomTeacher.idNumber || homeroomTeacher.nip || '...........................'}</p></section>
    </div>
    <section className="report-principal-signature">
      <p>Mengetahui,</p><p>Kepala Sekolah</p><div className="report-principal-space" />
      <p className="report-signature-name">{school.principalName || '...........................'}</p>
      <p className="report-nip">{school.principalIdType || 'NIP'}. {school.principalId || school.principalNip || '................................'}</p>
    </section>
  </>;
}

export default function ReportPrint({ reports = [], onPrint, allowExport = true }) {
  if (!reports.length) return null;
  const isTeacherPreview = reports.some((report) => report.teacherPreview);
  const hasUnfinalizedTeacherGrade = isTeacherPreview && reports.some((report) =>
    (report.grades || []).some((item) => String(item.grade?.status || '').toUpperCase() !== 'FINAL')
  );
  return (
    <section className="rounded-2xl border border-line bg-white p-3 shadow-card sm:p-5">
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-sm font-semibold text-ink">Pratinjau rapor</h2><p className="mt-1 text-xs text-muted">{reports.length} siswa · F4 potret · {isTeacherPreview ? 'sesuai mapel penugasan' : 'seluruh mapel'}</p></div>
        {allowExport && !isTeacherPreview && <div className="flex flex-wrap gap-2"><button type="button" disabled={hasUnfinalizedTeacherGrade} onClick={() => downloadReportDocx(reports)} className="button-primary gap-2 disabled:cursor-not-allowed disabled:opacity-50"><Download size={16} />Unduh Word (.docx)</button><button type="button" disabled={hasUnfinalizedTeacherGrade} onClick={onPrint || (() => window.print())} className="button-secondary gap-2 disabled:cursor-not-allowed disabled:opacity-50"><Printer size={16} />Cetak / Simpan PDF</button></div>}
        {!allowExport && <p role="status" className="w-full rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">Pratinjau belum lengkap karena sebagian data siswa gagal dimuat. Unduh Word dan cetak PDF dinonaktifkan. Muat ulang data kelas sampai seluruh siswa berhasil ditampilkan.</p>}
        {allowExport && hasUnfinalizedTeacherGrade && <p className="w-full text-xs leading-5 text-amber-800">Nilai DRAFT tetap terlihat di pratinjau. Unduh Word dan cetak PDF aktif setelah seluruh nilai pada pratinjau berstatus FINAL.</p>}
      </div>
      <div className="print-area space-y-5">
        {reports.map((report, index) => (
          <React.Fragment key={report.student?.studentId || `report-${index}`}>
            <ReportFirstPage report={report} />
          </React.Fragment>
        ))}
      </div>
    </section>
  );
}
