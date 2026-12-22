const STORAGE_KEY = 'erapor.preview.piketDutyAssignments.v1';

export function normalizePiketUsername(value) {
  return String(value || '').trim().toLowerCase();
}

export function readPiketDutyAssignments() {
  if (typeof window === 'undefined') return [];
  try {
    const value = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(value) ? value.filter((item) => item && normalizePiketUsername(item.username)) : [];
  } catch {
    return [];
  }
}

export function writePiketDutyAssignments(assignments) {
  if (typeof window === 'undefined') return [];
  const normalized = (Array.isArray(assignments) ? assignments : [])
    .map((item) => ({
      username: String(item?.username || '').trim(),
      fullName: String(item?.fullName || '').trim()
    }))
    .filter((item) => item.username)
    .filter((item, index, list) => list.findIndex((other) =>
      normalizePiketUsername(other.username) === normalizePiketUsername(item.username)
    ) === index);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
  window.dispatchEvent(new CustomEvent('erapor:piket-duty-assignments', { detail: normalized }));
  return normalized;
}

export function isAssignedPiket(username, assignments = readPiketDutyAssignments()) {
  const normalized = normalizePiketUsername(username);
  return Boolean(normalized) && assignments.some((item) =>
    normalizePiketUsername(item.username) === normalized
  );
}
