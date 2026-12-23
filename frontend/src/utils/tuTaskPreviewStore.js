const STORAGE_KEY = 'siakad.kepala-tu.tasks.preview.v1';

export function readTuTaskPreview() {
  if (typeof window === 'undefined') return [];
  try {
    const value = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

export function writeTuTaskPreview(tasks) {
  if (typeof window === 'undefined') return false;
  try {
    const value = Array.isArray(tasks) ? tasks : [];
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent('siakad:tu-tasks-updated', { detail: value }));
    return true;
  } catch {
    return false;
  }
}
