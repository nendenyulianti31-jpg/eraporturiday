import { Printer } from 'lucide-react';

const GROUPS = [
  { key: 'UMUM', label: 'A. Kelompok Mata Pelajaran Umum' },
  { key: 'DASAR_PROGRAM_KEAHLIAN', label: 'B. Dasar Program Keahlian' },
  { key: 'KONSENTRASI_KEAHLIAN', label: 'C. Konsentrasi Keahlian' }
];

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
}

function groupGrades(grades = []) {
  return GROUPS.map((group) => ({
    ...group,
    rows: grades.filter((item) => item.subject?.subjectGroup === group.key)
  })).filter((group) => group.rows.length > 0);
}

function ReportSheet({ report }) {
  if (!report) return null;
  const { school = {}, student = {}, class: classInfo = {}, term = {}, grades = [], attendance = {}, extracurriculars = [], p5 = [], homeroomTeacher = {} } = report;
  const gradeGroups = groupGrades(grades);
  const schoolTitle = school.schoolName || 'SMK Tutwuri Handayani';
  const majorName = classInfo.jurusanName || '—';
  return (
    <article className="report-page">
      <header className="report-school-header">
        {school.schoolLogoUrl ? <img src={school.schoolLogoUrl} alt="Logo sekolah" className="report-logo" /> : <div className="report-logo-fallback">TH</div>}
        <div className="report-school-title">
          <p className="report-school-name">{schoolTitle}</p>
          <p className="report-school-subtitle">LAPORAN HASIL BELAJAR PESERTA DIDIK</p>
          <p className="report-school-address">{school.schoolAddress || 'Cimahi, Jawa Barat'}</p>
        </div>
      </header>

      <div className="report-document-title">
        <h1>RAPOR PESERTA DIDIK</h1>
        <p>TAHUN AJARAN {term.academicYear || '—'} · SEMESTER {term.semester || '—'}</p>
      </div>

      <section className="report-identity">
        <div><span>Nama peserta didik</span><strong>{student.fullName || '—'}</strong></div>
        <div><span>NIS / NISN</span><strong>{student.nis || '—'} / {student.nisn || '—'}</strong></div>
        <div><span>Kelas</span><strong>{classInfo.className || '—'}</strong></div>
        <div><span>Program keahlian</span><strong>{majorName}</strong></div>
        <div><span>Tempat, tanggal lahir</span><strong>{[student.birthPlace, formatDate(student.birthDate)].filter(Boolean).join(', ') || '—'}</strong></div>
        <div><span>Jenis kelamin</span><strong>{student.gender === 'L' ? 'Laki-laki' : student.gender === 'P' ? 'Perempuan' : '—'}</strong></div>
        <div><span>Alamat</span><strong>{student.address || '—'}</strong></div>
        <div><span>Tahun ajaran</span><strong>{term.academicYear || '—'}</strong></div>
      </section>

      <section className="report-section">
        <h2>A. Nilai Akademik</h2>
        {gradeGroups.length === 0 ? <p className="report-empty">Belum ada nilai final yang tersedia untuk rapor ini.</p> : gradeGroups.map((group) => (
          <div className="report-grade-group" key={group.key}>
            <h3>{group.label}</h3>
            <table className="report-table">
              <thead><tr><th style={{ width: '7%' }}>No.</th><th style={{ width: '32%' }}>Mata pelajaran</th><th style={{ width: '13%' }}>Nilai akhir</th><th>Deskripsi capaian pembelajaran</th></tr></thead>
              <tbody>{group.rows.map((item, index) => <tr key={item.grade?.gradeId || `${group.key}-${index}`}><td className="report-center">{index + 1}</td><td>{item.subject?.subjectName || '—'}</td><td className="report-center report-score">{item.grade?.finalScore ?? '—'}</td><td>{item.grade?.achievementDescription || '—'}</td></tr>)}</tbody>
            </table>
          </div>
        ))}
      </section>

      <section className="report-section">
        <h2>B. Projek Penguatan Profil Pelajar Pancasila (P5)</h2>
        {p5.length === 0 ? <p className="report-empty">Belum ada data projek pada semester ini.</p> : <table className="report-table"><thead><tr><th>Tema</th><th>Dimensi</th><th>Tingkat capaian</th><th>Deskripsi</th></tr></thead><tbody>{p5.map((item) => <tr key={item.p5Id}><td>{item.theme}</td><td>{item.dimension}</td><td>{item.achievementLevel}</td><td>{item.description || '—'}</td></tr>)}</tbody></table>}
      </section>
      <section className="report-section">
        <h2>C. Kegiatan Ekstrakurikuler</h2>
        {extracurriculars.length === 0 ? <p className="report-empty">Belum ada data ekstrakurikuler pada semester ini.</p> : <table className="report-table"><thead><tr><th>Nama kegiatan</th><th>Predikat / pencapaian</th><th>Keterangan</th></tr></thead><tbody>{extracurriculars.map((item) => <tr key={item.extracurricularId}><td>{item.activityName}</td><td>{item.achievement || '—'}</td><td>{item.description || '—'}</td></tr>)}</tbody></table>}
      </section>

      <section className="report-section">
        <h2>D. Ketidakhadiran</h2>
        <table className="report-table report-attendance"><thead><tr><th>Keterangan</th><th>Jumlah hari</th></tr></thead><tbody><tr><td>Sakit</td><td className="report-center">{attendance.sakitDays ?? 0}</td></tr><tr><td>Izin</td><td className="report-center">{attendance.izinDays ?? 0}</td></tr><tr><td>Tanpa keterangan (alpa)</td><td className="report-center">{attendance.alphaDays ?? 0}</td></tr></tbody></table>
      </section>

      <section className="report-section">
        <h2>E. Catatan Wali Kelas</h2>
        <div className="report-note">{report.homeroomNote || '—'}</div>
      </section>

      <footer className="report-signatures">
        <div><p>Mengetahui,</p><p>Orang Tua / Wali</p><div className="report-sign-space" /><strong>( ................................ )</strong></div>
        <div><p>Wali Kelas</p><p>{homeroomTeacher.fullName || '—'}</p><div className="report-sign-space" /><strong>( {homeroomTeacher.fullName || '................................'} )</strong></div>
        <div><p>Kepala Sekolah</p><p>{school.principalName || '—'}</p><div className="report-sign-space" /><strong>( {school.principalName || '................................'} )</strong>{school.principalNip && <small>NIP. {school.principalNip}</small>}</div>
      </footer>
    </article>
  );
}

export default function ReportPrint({ reports = [], onPrint }) {
  if (!reports.length) return null;
  return (
    <section className="rounded-2xl border border-line bg-white p-3 shadow-card sm:p-5">
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-sm font-semibold text-ink">Pratinjau rapor</h2><p className="mt-1 text-xs text-muted">{reports.length} lembar · Kertas A4 · Siap cetak atau simpan sebagai PDF</p></div>
        <button type="button" onClick={onPrint || (() => window.print())} className="button-primary gap-2"><Printer size={16} />Cetak / Simpan PDF</button>
      </div>
      <div className="print-area space-y-5">
        {reports.map((report, index) => <ReportSheet key={report.student?.studentId || `report-${index}`} report={report} />)}
      </div>
    </section>
  );
}
