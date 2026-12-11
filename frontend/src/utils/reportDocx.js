import {
  AlignmentType, BorderStyle, Document, Packer, Paragraph, Table,
  TableCell, TableRow, TextRun, VerticalAlign, WidthType
} from 'docx';

const BORDER = { style: BorderStyle.SINGLE, size: 6, color: '000000' };
const BORDERS = { top: BORDER, bottom: BORDER, left: BORDER, right: BORDER };
const NO_BORDERS = {
  top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
};
const TABLE_WIDTH = 9638; // ±17 cm
const FONT = 'Arial';
const pt = (value) => Math.round(value * 2);
const textRun = (text, bold = false, size = 10) => new TextRun({
  text: String(text ?? ''),
  bold,
  font: FONT,
  size: pt(size),
});
const para = (text, options = {}) => new Paragraph({
  alignment: options.align || AlignmentType.LEFT,
  spacing: { before: options.before ?? 0, after: options.after ?? 0, line: 240 },
  children: Array.isArray(text) ? text : [textRun(text, options.bold, options.size || 10)],
});
const cell = (content, width, options = {}) => new TableCell({
  width: { size: width, type: WidthType.DXA },
  borders: options.noBorder ? NO_BORDERS : BORDERS,
  margins: { top: 55, bottom: 55, left: 75, right: 75 },
  verticalAlign: options.vAlign || VerticalAlign.CENTER,
  children: (Array.isArray(content) ? content : [content]).map((item) =>
    item instanceof Paragraph ? item : para(item, options)
  ),
});
const row = (cells) => new TableRow({ children: cells });
const table = (rows, widths, options = {}) => new Table({
  width: { size: options.width || TABLE_WIDTH, type: WidthType.DXA },
  columnWidths: widths,
  layout: 'fixed',
  rows: rows.map((items) => row(items)),
  borders: options.noBorder ? NO_BORDERS : BORDERS,
});
const heading = (label) => para(label, { bold: true, align: AlignmentType.CENTER, size: 10, before: 80, after: 40 });
const blank = (height = 1) => new Paragraph({ spacing: { before: 0, after: height * 20 }, children: [textRun(' ', false, 10)] });
const safe = (value) => value === null || value === undefined || value === '' ? '...........................' : String(value);
const phaseFromClass = (info = {}) => info.phase || (info.tingkat === 'X' ? 'E' : (info.tingkat === 'XI' || info.tingkat === 'XII' ? 'F' : '...........................'));
const semesterNo = (semester) => semester === 'GENAP' ? '2 (Dua)' : '1 (Satu)';
const semesterName = (semester) => semester === 'GENAP' ? 'GENAP' : 'GASAL';

const REPORT_GROUPS = [
  { key: 'UMUM', label: 'A. Umum' },
  { key: 'KEJURUAN', label: 'B. Kejuruan' },
  { key: 'PILIHAN', label: 'C. Mata Pelajaran Pilihan' },
  { key: 'MUATAN_LOKAL', label: 'D. Muatan Lokal' },
];

function reportGroupKey(subject = {}) {
  const group = String(subject.subjectGroup || '').toUpperCase();
  if (group === 'PILIHAN' || String(subject.subjectType || '').toUpperCase() === 'PILIHAN') return 'PILIHAN';
  if (group === 'MUATAN_LOKAL') return 'MUATAN_LOKAL';
  if (group === 'UMUM') return 'UMUM';
  return 'KEJURUAN';
}

function groupReportGrades(grades = []) {
  return REPORT_GROUPS.map((group) => ({
    ...group,
    items: (grades || []).filter((item) => reportGroupKey(item.subject || {}) === group.key)
      .sort((a, b) => String(a.subject?.subjectName || '').localeCompare(String(b.subject?.subjectName || ''), 'id')),
  })).filter((group) => group.items.length);
}
const formatReportDate = (value) => {
  if (!value) return '...........................';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(value)) ? new Date(String(value) + 'T12:00:00') : new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
};

function competencyText(item) {
  const existing = String(item.grade?.achievementDescription || '').trim();
  const score = Number(item.grade?.finalScore);
  const subject = item.subject?.subjectName || 'mata pelajaran';
  if (!Number.isFinite(score)) return existing || '...........................';
  const mastery = existing && /menunjukkan (penguasaan|pemahaman)|menguasai|mampu menerapkan/i.test(existing)
    ? existing
    : score >= 88
      ? `Menunjukkan penguasaan yang sangat baik dalam kompetensi ${subject}.`
      : score >= 78
        ? `Menunjukkan penguasaan yang baik dalam kompetensi ${subject}.`
        : `Menunjukkan penguasaan awal dalam kompetensi dasar ${subject}.`;
  const guidance = score < 78
    ? `Perlu bimbingan lebih lanjut dalam memahami dan menerapkan kompetensi ${subject}.`
    : score < 88
      ? `Masih perlu bimbingan/penguatan dalam meningkatkan ketelitian dan kemandirian saat menerapkan kompetensi ${subject}.`
      : `Masih perlu bimbingan/penguatan untuk memperluas penerapan kompetensi ${subject} pada situasi yang lebih beragam.`;
  if (/perlu bimbingan|perlu bantuan|perlu penguatan/i.test(mastery)) return mastery;
  return `${mastery.replace(/[. ]+$/, '')}. ${guidance}`;
}

function reportTables(report) {
  const { school = {}, student = {}, class: classInfo = {}, term = {}, grades = [], attendance = {}, extracurriculars = [], p5 = [], homeroomNote = '', homeroomTeacher = {} } = report || {};
  const identityWidths = [1350, 220, 4626, 1440, 220, 1782];
  const identityRows = [
    [['Nama', true], [':', false], [safe(student.fullName), true], ['Kelas', true], [':', false], [safe(classInfo.className), true]],
    [['NIS / NISN', true], [':', false], [safe([student.nis, student.nisn].filter(Boolean).join(' / ')), true], ['Fase', true], [':', false], [phaseFromClass(classInfo), true]],
    [['Nama Sekolah', true], [':', false], [safe(school.schoolName), true], ['Semester', true], [':', false], [semesterNo(term.semester), true]],
    [['Alamat', true], [':', false], [safe(school.schoolAddress), true], ['Tahun Pelajaran', true], [':', false], [safe(term.academicYear), true]],
  ].map((values) => values.map((value, index) => cell(para(value[0], { bold: value[1], size: 9.5, align: index === 1 || index === 4 ? AlignmentType.CENTER : AlignmentType.LEFT }), identityWidths[index])));
  const identity = table(identityRows, identityWidths);

  const gradeWidths = [709, 2693, 1417, 4819];
  const gradeSections = [];
  const reportGroups = groupReportGrades(grades);
  if (!reportGroups.length) {
    const emptyRows = [
      [
        cell(para('No', { bold: true, align: AlignmentType.CENTER }), gradeWidths[0]),
        cell(para('Mata Pelajaran', { bold: true, align: AlignmentType.CENTER }), gradeWidths[1]),
        cell(para('Nilai Akhir', { bold: true, align: AlignmentType.CENTER }), gradeWidths[2]),
        cell(para('Capaian Kompetensi', { bold: true, align: AlignmentType.CENTER }), gradeWidths[3]),
      ],
      [cell(para('Belum ada nilai final.', { align: AlignmentType.CENTER }), TABLE_WIDTH)],
    ];
    gradeSections.push(table(emptyRows, gradeWidths));
  } else {
    reportGroups.forEach((group) => {
      const gradeRows = [[
        cell(para('No', { bold: true, align: AlignmentType.CENTER }), gradeWidths[0]),
        cell(para('Mata Pelajaran', { bold: true, align: AlignmentType.CENTER }), gradeWidths[1]),
        cell(para('Nilai Akhir', { bold: true, align: AlignmentType.CENTER }), gradeWidths[2]),
        cell(para('Capaian Kompetensi', { bold: true, align: AlignmentType.CENTER }), gradeWidths[3]),
      ]];
      group.items.forEach((item, index) => gradeRows.push([
        cell(para(String(index + 1), { align: AlignmentType.CENTER }), gradeWidths[0]),
        cell(para(item.subject?.subjectName || '...........................', { size: 9.5 }), gradeWidths[1]),
        cell(para(item.grade?.finalScore ?? '...........................', { align: AlignmentType.CENTER, bold: true }), gradeWidths[2]),
        cell(competencyText(item).split(/(?<=[.!?])\s+/).filter(Boolean).map((part) => para(part, { size: 9.5 })), gradeWidths[3]),
      ]));
      gradeSections.push(para(group.label, { bold: true, size: 10, before: 75, after: 35 }));
      gradeSections.push(table(gradeRows, gradeWidths));
    });
  }

  const p5Rows = [[cell(para('Kokurikuler', { bold: true, align: AlignmentType.CENTER }), TABLE_WIDTH)]];
  (p5 || []).forEach((item, index) => {
    p5Rows.push([cell(para(`Tema/Topik ${index + 1} : ${safe(item?.theme)}${item?.dimension ? ` / ${item.dimension}` : ''}`, { bold: true, size: 9.5 }), TABLE_WIDTH)]);
    p5Rows.push([cell(para(item?.description || 'Menunjukkan penguasaan: ...........................\\nPerlu bimbingan/penguatan: ...........................', { size: 9.5 }), TABLE_WIDTH)]);
  });
  const p5Table = table(p5Rows, [TABLE_WIDTH]);

  const extraWidths = [709, 2976, 5953];
  const extraRows = [[
    cell(para('No', { bold: true, align: AlignmentType.CENTER }), extraWidths[0]),
    cell(para('Kegiatan Ekstrakurikuler', { bold: true, align: AlignmentType.CENTER }), extraWidths[1]),
    cell(para('Keterangan', { bold: true, align: AlignmentType.CENTER }), extraWidths[2]),
  ]];
  (extracurriculars || []).forEach((item, index) => extraRows.push([
    cell(para(String(index + 1), { align: AlignmentType.CENTER }), extraWidths[0]),
    cell(para(item.activityName || '...........................', { size: 9.5 }), extraWidths[1]),
    cell(para([item.achievement, item.description].filter(Boolean).join(' — ') || '...........................', { size: 9.5 }), extraWidths[2]),
  ]));
  extraRows.push([cell(para(' ', { size: 9.5 }), extraWidths[0]), cell(para(' ', { size: 9.5 }), extraWidths[1]), cell(para(' ', { size: 9.5 }), extraWidths[2])]);
  const extraTable = table(extraRows, extraWidths);

  const bottomWidths = [4144, 5494];
  const attendanceRows = [
    [cell(para('Kehadiran', { bold: true, align: AlignmentType.CENTER }), bottomWidths[0])],
    [cell(para('Sakit : ' + (attendance.sakitDays ?? 0) + ' hari', { size: 9.5 }), bottomWidths[0])],
    [cell(para('Izin : ' + (attendance.izinDays ?? 0) + ' hari', { size: 9.5 }), bottomWidths[0])],
    [cell(para('Tanpa Keterangan : ' + (attendance.alphaDays ?? 0) + ' hari', { size: 9.5 }), bottomWidths[0])],
  ];
  const noteRows = [
    [cell(para('Catatan Wali Kelas', { bold: true, align: AlignmentType.CENTER }), bottomWidths[1])],
    [cell(para(homeroomNote || '...........................', { size: 9.5 }), bottomWidths[1])],
  ];
  const bottom = new Table({
    width: { size: TABLE_WIDTH, type: WidthType.DXA }, columnWidths: bottomWidths, layout: 'fixed',
    borders: NO_BORDERS,
    rows: [new TableRow({ children: [
      new TableCell({ width: { size: bottomWidths[0], type: WidthType.DXA }, borders: NO_BORDERS, margins: { top: 0, bottom: 0, left: 0, right: 100 }, children: [table(attendanceRows, [bottomWidths[0]])] }),
      new TableCell({ width: { size: bottomWidths[1], type: WidthType.DXA }, borders: NO_BORDERS, margins: { top: 0, bottom: 0, left: 100, right: 0 }, children: [table(noteRows, [bottomWidths[1]])] }),
    ] })],
  });

  const parent = table([[cell(para('Tanggapan Orang Tua/Wali Murid', { bold: true, align: AlignmentType.CENTER }), TABLE_WIDTH)], [cell(para(school.parentResponse || ' ', { size: 9.5 }), TABLE_WIDTH)]], [TABLE_WIDTH]);

  const cityDate = `${safe(school.city)}, ${formatReportDate(school.reportDate || school.reportMonthYear)}`;
  const signatureWidths = [4819, 4819];
  const signatures = new Table({
    width: { size: TABLE_WIDTH, type: WidthType.DXA }, columnWidths: signatureWidths, layout: 'fixed', borders: NO_BORDERS,
    rows: [new TableRow({ children: [
      new TableCell({ width: { size: signatureWidths[0], type: WidthType.DXA }, borders: NO_BORDERS, children: [para('Orang Tua/Wali', { align: AlignmentType.CENTER }), blank(10), para('--------------------', { align: AlignmentType.CENTER })] }),
      new TableCell({ width: { size: signatureWidths[1], type: WidthType.DXA }, borders: NO_BORDERS, children: [para(cityDate, { align: AlignmentType.CENTER }), para('Wali Kelas', { align: AlignmentType.CENTER }), blank(10), para(safe(homeroomTeacher.fullName), { align: AlignmentType.CENTER, bold: true }), para((homeroomTeacher.idType || 'NIP') + '. ' + safe(homeroomTeacher.idNumber || homeroomTeacher.nip), { align: AlignmentType.CENTER, size: 9 })] }),
    ] })],
  });
  const principal = [
    para('Mengetahui,', { align: AlignmentType.CENTER }),
    para('Kepala Sekolah', { align: AlignmentType.CENTER }),
    blank(10),
    para(safe(school.principalName), { align: AlignmentType.CENTER, bold: true }),
    para((school.principalIdType || 'NIP') + '. ' + safe(school.principalId || school.principalNip), { align: AlignmentType.CENTER, size: 9 }),
  ];

  return { identity, gradeSections, p5Table, extraTable, bottom, parent, signatures, principal, semester: semesterName(term.semester) };
}

function makeReportSections(report) {
  const t = reportTables(report);
  return [
    t.identity,
    para(`LAPORAN HASIL BELAJAR (RAPOR) SEMESTER ${t.semester}`, { bold: true, align: AlignmentType.CENTER, size: 11, before: 100, after: 90 }),
    ...t.gradeSections,
    t.p5Table,
    t.extraTable,
    t.bottom,
    t.parent,
    blank(4),
    t.signatures,
    ...t.principal,
  ];
}

export async function downloadReportDocx(reports) {
  const sections = (reports || []).flatMap((report) => makeReportSections(report));
  const doc = new Document({
    sections: [{
      properties: {
        page: {
          size: { width: 11906, height: 18709 },
          margin: { left: 720, right: 720, top: 720, bottom: 720 },
        },
      },
      children: sections,
    }],
    styles: {
      default: { document: { run: { font: FONT, size: pt(10) }, paragraph: { spacing: { after: 0 } } } },
    },
  });
  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const first = reports?.[0] || {};
  const cls = String(first.class?.className || 'Kelas').replace(/[^a-z0-9-_]+/gi, '-');
  link.download = `Rapor-${cls}-${first.term?.academicYear || ''}-${semesterName(first.term?.semester)}.docx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
