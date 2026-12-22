const STORAGE_KEY = 'erapor.preview.piketDutyAssignments.v1';

export function normalizePiketUsername(value) {
  return String(value || '').trim().toLowerCase();
}

function localDateValue(value = new Date()) {
  return [value.getFullYear(), String(value.getMonth() + 1).padStart(2, '0'), String(value.getDate()).padStart(2, '0')].join('-');
}

export function readPiketDutyAssignments() {
  if (typeof window === 'undefined') return [];
  try {
    const value = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(value) ? value.filter((item) => item && normalizePiketUsername(item.username)).map((item) => ({
      ...item,
      date: item.date || 'ALL',
      startTime: item.startTime || '06:30',
      endTime: item.endTime || '15:30',
      status: item.status || 'Aktif'
    })) : [];
  } catch {
    return [];
  }
}

export function writePiketDutyAssignments(assignments) {
  if (typeof window === 'undefined') return [];
  const normalized = (Array.isArray(assignments) ? assignments : [])
    .map((item) => ({
      username: String(item?.username || '').trim(),
      fullName: String(item?.fullName || '').trim(),
      date: String(item?.date || 'ALL'),
      startTime: String(item?.startTime || '06:30'),
      endTime: String(item?.endTime || '15:30'),
      status: String(item?.status || 'Aktif')
    }))
    .filter((item) => item.username)
    .filter((item, index, list) => list.findIndex((other) =>
      normalizePiketUsername(other.username) === normalizePiketUsername(item.username) &&
      other.date === item.date
    ) === index);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
  window.dispatchEvent(new CustomEvent('erapor:piket-duty-assignments', { detail: normalized }));
  return normalized;
}

export function isAssignedPiket(username, assignments = readPiketDutyAssignments(), date = localDateValue(), now = new Date()) {
  const normalized = normalizePiketUsername(username);
  const currentMinute = now.getHours() * 60 + now.getMinutes();
  const toMinutes = (value) => {
    const [hour, minute] = String(value || '00:00').split(':').map(Number);
    return (hour || 0) * 60 + (minute || 0);
  };
  return Boolean(normalized) && assignments.some((item) =>
    normalizePiketUsername(item.username) === normalized &&
    item.status === 'Aktif' &&
    (item.date === 'ALL' || item.date === date) &&
    currentMinute >= toMinutes(item.startTime) &&
    currentMinute <= toMinutes(item.endTime)
  );
}
