const STORAGE_KEY = 'siakad.kepala-tu.approvals.preview.v1';

export function readAdminApprovalPreview() {
  if (typeof window === 'undefined') return [];
  try {
    const value = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

export function upsertAdminApprovalPreview(record) {
  if (!record?.id) return false;
  const rows = readAdminApprovalPreview();
  const next = [record, ...rows.filter((item) => item.id !== record.id)];
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent('siakad:approval-updated', { detail: record }));
    return true;
  } catch {
    return false;
  }
}

export function updateAdminApprovalPreview(id, patch) {
  if (!id) return false;
  const rows = readAdminApprovalPreview();
  const index = rows.findIndex((item) => item.id === id);
  if (index < 0) return false;
  const next = rows.map((item) => item.id === id ? { ...item, ...patch } : item);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent('siakad:approval-updated', { detail: next[index] }));
    return true;
  } catch {
    return false;
  }
}
