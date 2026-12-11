export function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  const input = String(text || '').replace(/^\uFEFF/, '');
  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (quoted) {
      if (char === '"' && input[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      row.push(field.trim());
      field = '';
    } else if (char === '\n') {
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
      field = '';
    } else if (char !== '\r') {
      field += char;
    }
  }
  row.push(field.trim());
  if (row.some((cell) => cell !== '')) rows.push(row);
  if (rows.length < 2) return [];
  const headers = rows[0].map((header) => header.trim());
  return rows.slice(1).map((values) => Object.fromEntries(headers.map((header, index) => [header, values[index] || ''])));
}

export function displayBoolean(value) {
  return value === true || String(value).toLowerCase() === 'true' || String(value) === '1' ? 'Aktif' : 'Nonaktif';
}

export function prettyGroup(value) {
  return ({
    UMUM: 'Umum',
    KEJURUAN: 'Kejuruan',
    PILIHAN: 'Mata Pelajaran Pilihan',
    MUATAN_LOKAL: 'Muatan Lokal',
    DASAR_PROGRAM_KEAHLIAN: 'Dasar Program Keahlian',
    KONSENTRASI_KEAHLIAN: 'Konsentrasi Keahlian'
  })[value] || value || '—';
}
