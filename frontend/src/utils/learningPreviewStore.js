const STORAGE_KEY = 'erapor.preview.learning.v1';
const UPDATE_EVENT = 'erapor:learning-preview-updated';

function emptyStore() {
  return { items: [], submissions: [] };
}

export function readLearningPreviewStore() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '{}');
    return {
      items: Array.isArray(parsed.items) ? parsed.items : [],
      submissions: Array.isArray(parsed.submissions) ? parsed.submissions : []
    };
  } catch {
    return emptyStore();
  }
}

function writeLearningPreviewStore(next) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(UPDATE_EVENT));
    return true;
  } catch (error) {
    const message = error?.name === 'QuotaExceededError'
      ? 'Penyimpanan preview browser penuh. Hapus lampiran atau materi lama lalu coba lagi.'
      : 'Data preview belum dapat disimpan pada browser ini.';
    throw new Error(message);
  }
}

export function saveLearningItem(item) {
  const current = readLearningPreviewStore();
  const id = item.id || ('learning-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8));
  const nextItem = { ...item, id, updatedAt: new Date().toISOString() };
  const exists = current.items.some((entry) => entry.id === id);
  const next = {
    ...current,
    items: exists
      ? current.items.map((entry) => entry.id === id ? nextItem : entry)
      : [nextItem, ...current.items]
  };
  writeLearningPreviewStore(next);
  return nextItem;
}

export function deleteLearningItem(itemId) {
  const current = readLearningPreviewStore();
  writeLearningPreviewStore({
    ...current,
    items: current.items.filter((item) => item.id !== itemId),
    submissions: current.submissions.filter((item) => item.itemId !== itemId)
  });
}

export function saveLearningSubmission(submission) {
  const current = readLearningPreviewStore();
  const studentKey = String(submission.studentId || submission.username || '').toLowerCase();
  if (!studentKey) throw new Error('Identitas akun siswa belum tersedia.');
  const existing = current.submissions.find((item) =>
    item.itemId === submission.itemId &&
    String(item.studentId || item.username || '').toLowerCase() === studentKey
  );
  const nextSubmission = {
    ...submission,
    id: existing?.id || ('submission-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8)),
    submittedAt: new Date().toISOString()
  };
  writeLearningPreviewStore({
    ...current,
    submissions: existing
      ? current.submissions.map((item) => item.id === existing.id ? nextSubmission : item)
      : [nextSubmission, ...current.submissions]
  });
  return nextSubmission;
}

export function learningPreviewUpdateEvent() {
  return UPDATE_EVENT;
}
