const STORAGE_KEY = 'siakad.gtk.directory.preview.v1';

export function readGtkDirectoryPreview(fallback = []) {
  if (typeof window === 'undefined') return fallback;
  try {
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || 'null');
    return Array.isArray(stored?.employees) ? stored.employees : fallback;
  } catch {
    return fallback;
  }
}

export function writeGtkDirectoryPreview(employees) {
  if (typeof window === 'undefined') return false;
  const payload = {
    employees: Array.isArray(employees) ? employees : [],
    updatedAt: new Date().toISOString()
  };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    window.dispatchEvent(new CustomEvent('siakad:gtk-directory-updated', { detail: payload }));
    return true;
  } catch {
    return false;
  }
}
