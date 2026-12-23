const STORAGE_KEY = 'siakad.student-master.preview.v1';
export const STUDENT_MASTER_UPDATED_EVENT = 'siakad:student-master-updated';

export function readStudentMasterPreview(fallbackRows = []) {
  if (typeof window === 'undefined') return fallbackRows;
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    if (value === null) return fallbackRows;
    const rows = JSON.parse(value);
    return Array.isArray(rows) ? rows : fallbackRows;
  } catch {
    return fallbackRows;
  }
}

export function writeStudentMasterPreview(rows) {
  if (typeof window === 'undefined') return false;
  try {
    const value = Array.isArray(rows) ? rows : [];
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent(STUDENT_MASTER_UPDATED_EVENT, { detail: value }));
    return true;
  } catch {
    return false;
  }
}
