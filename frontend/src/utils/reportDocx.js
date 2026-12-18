import {
  AlignmentType, BorderStyle, Document, ImageRun, PageBreak, Packer, Paragraph, Table,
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
const TABLE_WIDTH = 9638; // Base column grid in twips
const DOCX_TABLE_WIDTH = 10466; // 184.6 mm: match F4 print content width
const FONT = 'Arial';
const WIDTH_SCALE = DOCX_TABLE_WIDTH / TABLE_WIDTH;
const scaleWidth = (value) => Math.round(value * WIDTH_SCALE);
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
  width: { size: scaleWidth(width), type: WidthType.DXA },
  borders: options.noBorder ? NO_BORDERS : BORDERS,
  margins: { top: 55, bottom: 55, left: 75, right: 75 },
  columnSpan: options.columnSpan,
  verticalAlign: options.vAlign || VerticalAlign.CENTER,
  children: (Array.isArray(content) ? content : [content]).map((item) =>
    item instanceof Paragraph ? item : para(item, options)
  ),
});
const row = (cells) => new TableRow({ cantSplit: false, children: cells });
const table = (rows, widths, options = {}) => new Table({
  width: { size: options.width ? scaleWidth(options.width) : DOCX_TABLE_WIDTH, type: WidthType.DXA },
  columnWidths: widths.map(scaleWidth),
  layout: 'fixed',
  rows: rows.map((items) => row(items)),
  borders: options.noBorder ? NO_BORDERS : BORDERS,
});
const heading = (label) => para(label, { bold: true, align: AlignmentType.CENTER, size: 10, before: 80, after: 40 });
const blank = (height = 1) => new Paragraph({ spacing: { before: 0, after: height * 20 }, children: [textRun(' ', false, 10)] });
const safe = (value) => value === null || value === undefined || value === '' ? '...........................' : String(value);
const dash = (value) => value === null || value === undefined || value === '' ? '—' : String(value);
const phaseFromClass = (info = {}) => info.phase || (info.tingkat === 'X' ? 'E' : (info.tingkat === 'XI' || info.tingkat === 'XII' ? 'F' : '—'));
const semesterNo = (semester) => semester === 'GENAP' ? '2 (Dua)' : '1 (Satu)';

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

function groupReportGrades(grades = [], pkl = null) {
  return REPORT_GROUPS.map((group) => {
    const items = (grades || []).filter((item) => reportGroupKey(item.subject || {}) === group.key)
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
const formatReportDate = (value) => {
  if (!value) return '...........................';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(value)) ? new Date(String(value) + 'T12:00:00') : new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
};

function competencyText(item) {
  return String(item.grade?.achievementDescription || '').trim() || '—';
}

async function loadLogoBytes(source) {
  if (!source) return null;
  try {
    if (String(source).startsWith('data:')) {
      const base64 = String(source).split(',')[1] || '';
      const binary = atob(base64);
      return Uint8Array.from(binary, (char) => char.charCodeAt(0));
    }
    const response = await fetch(source);
    if (!response.ok) return null;
    return new Uint8Array(await response.arrayBuffer());
  } catch {
    return null;
  }
}

function reportTables(report, logoBytes) {
  const { school = {}, student = {}, class: classInfo = {}, term = {}, grades = [], attendance = {}, extracurriculars = [], p5 = [], pkl = null, homeroomNote = '', homeroomTeacher = {} } = report || {};
  const identityWidths = [1350, 220, 4626, 1440, 220, 1782];
  const identityRows = [
    [['Nama', true], [':', false], [dash(student.fullName), true], ['Kelas', true], [':', false], [dash(classInfo.className), true]],
    [['NIS / NISN', true], [':', false], [dash([student.nis, student.nisn].filter(Boolean).join(' / ')), true], ['Fase', true], [':', false], [phaseFromClass(classInfo), true]],
    [['Nama Sekolah', true], [':', false], [dash(school.schoolName || 'SMK Tutwuri Handayani'), true], ['Semester', true], [':', false], [semesterNo(term.semester), true]],
    [['Alamat', true], [':', false], [dash(school.schoolAddress), true], ['Tahun Pelajaran', true], [':', false], [dash(term.academicYear), true]],
  ].map((values) => values.map((value, index) => cell(para(value[0], { bold: value[1], size: 9.5, align: index === 1 || index === 4 ? AlignmentType.CENTER : AlignmentType.LEFT }), identityWidths[index])));
  const identity = table(identityRows, identityWidths);

  const gradeWidths = [709, 2693, 1417, 4819];
  const gradeRows = [[
    cell(para('No.', { bold: true, align: AlignmentType.CENTER }), gradeWidths[0]),
    cell(para('Mata Pelajaran', { bold: true, align: AlignmentType.CENTER }), gradeWidths[1]),
    cell(para('Nilai Akhir', { bold: true, align: AlignmentType.CENTER }), gradeWidths[2]),
    cell(para('Capaian Kompetensi', { bold: true, align: AlignmentType.CENTER }), gradeWidths[3]),
  ]];
  const reportGroups = groupReportGrades(grades, pkl);
  if (!reportGroups.length) {
    gradeRows.push([cell(para('Belum ada nilai final yang tersedia.', { align: AlignmentType.CENTER }), TABLE_WIDTH, { columnSpan: 4 })]);
  } else {
    reportGroups.forEach((group) => {
      gradeRows.push([cell(para(group.label, { bold: true, size: 10 }), TABLE_WIDTH, { columnSpan: 4 })]);
      group.items.forEach((item, index) => gradeRows.push([
        cell(para(group.items.length > 1 ? String(index + 1) : '', { align: AlignmentType.CENTER }), gradeWidths[0]),
        cell(para(item.subject?.subjectName || '—', { size: 9.5 }), gradeWidths[1]),
        cell(para(item.grade?.finalScore !== '' && item.grade?.finalScore !== null && item.grade?.finalScore !== undefined
          ? Number(item.grade.finalScore).toLocaleString('id-ID', { maximumFractionDigits: 2 })
          : String(item.grade?.status || '').toUpperCase() === 'NOT_STARTED' ? 'Belum diinput' : 'Belum lengkap', { align: AlignmentType.CENTER, bold: true }), gradeWidths[2]),
        cell(competencyText(item).split(/\n+/).filter(Boolean).map((part) => para(part, { size: 9.5 })), gradeWidths[3]),
      ]));
    });
  }
  const gradeTable = table(gradeRows, gradeWidths);

  const p5Rows = [[cell(para('Kokurikuler', { bold: true, align: AlignmentType.CENTER }), TABLE_WIDTH)]];
  (p5 || []).forEach((item, index) => {
    p5Rows.push([cell(para(`Tema/Topik ${index + 1} : ${dash(item?.theme)}${item?.dimension ? ` / ${item.dimension}` : ''}`, { bold: true, size: 9.5 }), TABLE_WIDTH)]);
    p5Rows.push([cell(para((item?.achievementLevel ? item.achievementLevel + '. ' : '') + (item?.description || 'Menunjukkan penguasaan: —. Perlu bimbingan/penguatan: —.'), { size: 9.5 }), TABLE_WIDTH)]);
  });
  if (!(p5 || []).length) p5Rows.push([cell(para('Belum ada data kokurikuler pada semester ini.', { size: 9.5 }), TABLE_WIDTH)]);
  const p5Table = table(p5Rows, [TABLE_WIDTH]);

  const extraWidths = [709, 2976, 5953];
  const extraRows = [[
    cell(para('No', { bold: true, align: AlignmentType.CENTER }), extraWidths[0]),
    cell(para('Kegiatan Ekstrakurikuler', { bold: true, align: AlignmentType.CENTER }), extraWidths[1]),
    cell(para('Keterangan', { bold: true, align: AlignmentType.CENTER }), extraWidths[2]),
  ]];
  (extracurriculars || []).forEach((item, index) => extraRows.push([
    cell(para(String(index + 1), { align: AlignmentType.CENTER }), extraWidths[0]),
    cell(para(item.activityName || '—', { size: 9.5 }), extraWidths[1]),
    cell(para([item.achievement, item.description].filter(Boolean).join(' · ') || '—', { size: 9.5 }), extraWidths[2]),
  ]));
  if (!(extracurriculars || []).length) extraRows.push([cell(para('Belum ada data ekstrakurikuler.', { align: AlignmentType.CENTER, size: 9.5 }), TABLE_WIDTH, { columnSpan: 3 })]);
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
    [cell(para(homeroomNote || '—', { size: 9.5 }), bottomWidths[1])],
  ];
  const bottom = new Table({
    width: { size: DOCX_TABLE_WIDTH, type: WidthType.DXA }, columnWidths: bottomWidths.map(scaleWidth), layout: 'fixed',
    borders: NO_BORDERS,
    rows: [new TableRow({ cantSplit: true, children: [
      new TableCell({ width: { size: scaleWidth(bottomWidths[0]), type: WidthType.DXA }, borders: NO_BORDERS, margins: { top: 0, bottom: 0, left: 0, right: 100 }, children: [table(attendanceRows, [bottomWidths[0]])] }),
      new TableCell({ width: { size: scaleWidth(bottomWidths[1]), type: WidthType.DXA }, borders: NO_BORDERS, margins: { top: 0, bottom: 0, left: 100, right: 0 }, children: [table(noteRows, [bottomWidths[1]])] }),
    ] })],
  });

  const parent = table([[cell(para('Tanggapan Orang Tua/Wali Murid', { bold: true, align: AlignmentType.CENTER }), TABLE_WIDTH)], [cell(para(school.parentResponse || '', { size: 9.5 }), TABLE_WIDTH)]], [TABLE_WIDTH]);

  const cityDate = `${safe(school.city)}, ${formatReportDate(school.reportDate || school.reportMonthYear)}`;
  const signatureWidths = [4819, 4819];
  const signatures = new Table({
    width: { size: DOCX_TABLE_WIDTH, type: WidthType.DXA }, columnWidths: signatureWidths.map(scaleWidth), layout: 'fixed', borders: NO_BORDERS,
    rows: [new TableRow({ cantSplit: true, children: [
      new TableCell({ width: { size: signatureWidths[0], type: WidthType.DXA }, borders: NO_BORDERS, children: [para('Orang Tua/Wali', { align: AlignmentType.CENTER }), blank(10), para('--------------------', { align: AlignmentType.CENTER })] }),
      new TableCell({ width: { size: signatureWidths[1], type: WidthType.DXA }, borders: NO_BORDERS, children: [para('Wali Kelas', { align: AlignmentType.CENTER }), blank(10), para(safe(homeroomTeacher.fullName), { align: AlignmentType.CENTER, bold: true }), para((homeroomTeacher.idType || 'NIP') + '. ' + safe(homeroomTeacher.idNumber || homeroomTeacher.nip), { align: AlignmentType.CENTER, size: 9 })] }),
    ] })],
  });
  const principal = [
    para('Mengetahui,', { align: AlignmentType.CENTER }),
    para('Kepala Sekolah', { align: AlignmentType.CENTER }),
    blank(10),
    para(safe(school.principalName), { align: AlignmentType.CENTER, bold: true }),
    para((school.principalIdType || 'NIP') + '. ' + safe(school.principalId || school.principalNip), { align: AlignmentType.CENTER, size: 9 }),
  ];

  return { identity, gradeTable, p5Table, extraTable, bottom, parent, signatures, principal };
}

function makeReportSections(report, logoBytes, isFirst) {
  const t = reportTables(report, logoBytes);
  return [
    ...(isFirst ? [] : [new Paragraph({ children: [new PageBreak()] })]),
    t.identity,
    para('LAPORAN HASIL BELAJAR (RAPOR)', { bold: true, align: AlignmentType.CENTER, size: 11, before: 100, after: 90 }),
    t.gradeTable,
    t.p5Table,
    t.extraTable,
    t.bottom,
    t.parent,
    blank(4),
    para(`${safe(report?.school?.city)}, ${formatReportDate(report?.school?.reportDate || report?.school?.reportMonthYear)}`, { align: AlignmentType.RIGHT, size: 9, after: 20 }),
    t.signatures,
    ...t.principal,
  ];
}

export async function downloadReportDocx(reports) {
  const reportList = reports || [];
  const sections = reportList.flatMap((report, index) => makeReportSections(report, null, index === 0));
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
  link.download = `Rapor-${cls}-${first.term?.academicYear || ''}.docx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
