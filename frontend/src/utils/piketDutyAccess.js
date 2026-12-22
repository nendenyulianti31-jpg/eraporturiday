const STORAGE_KEY = 'erapor.preview.pklMentorAssignments.v1';

export function normalizePklMentorUsername(value) {
  return String(value || '').trim().toLowerCase();
}

export function readPklMentorAssignments() {
  if (typeof window === 'undefined') return [];
  try {
    const value = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(value) ? value.filter((item) => item && item.username) : [];
  } catch {
    return [];
  }
}

export function writePklMentorAssignments(assignments) {
  if (typeof window === 'undefined') return [];
  const safeAssignments = Array.isArray(assignments) ? assignments : [];
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(safeAssignments));
  window.dispatchEvent(new CustomEvent('erapor:pkl-mentor-assignments', { detail: safeAssignments }));
  return safeAssignments;
}
