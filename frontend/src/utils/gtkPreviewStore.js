const STORAGE_KEY = 'siakad.gtk.directory.preview.v1';

export const DEFAULT_GTK_DIRECTORY = [
  { id: 'G-001', nip: '198505102010011003', nuptk: '', fullName: 'Dra. Ratna Sari', role: 'Guru Matematika', phone: '081234567801', status: 'Aktif' },
  { id: 'G-002', nip: '198703152012121002', nuptk: '', fullName: 'Asep Hidayat, S.Pd.', role: 'Guru Produktif RPL', phone: '081234567802', status: 'Aktif' },
  { id: 'G-003', nip: '199001202016032001', nuptk: '', fullName: 'Dedi Kurniawan, S.T.', role: 'Guru Produktif TKR', phone: '081234567803', status: 'Aktif' },
  { id: 'G-004', nip: '198812122014042005', nuptk: '', fullName: 'Siti Nurhaliza, S.Pd.', role: 'Guru Bahasa Indonesia', phone: '081234567804', status: 'Aktif' }
];

export function readGtkDirectoryPreview(fallback = DEFAULT_GTK_DIRECTORY) {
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
