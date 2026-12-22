const STORAGE_KEY = 'erapor.preview.attendanceStore.v1';

export const DEFAULT_ATTENDANCE_RULES = {
  schoolStartTime: '07:00',
  lateToleranceMinutes: 10,
  schoolEndTime: '15:00',
  qrRotationSeconds: 15,
  pklGpsMaxAccuracy: 100,
  defaultGeofenceRadius: 120
};

function blankStore() {
  return {
    version: 1,
    events: [],
    requests: [],
    audit: [],
    rules: { ...DEFAULT_ATTENDANCE_RULES },
    pklSite: null,
    pklSites: []
  };
}

export function localDateValue(value = new Date()) {
  return [value.getFullYear(), String(value.getMonth() + 1).padStart(2, '0'), String(value.getDate()).padStart(2, '0')].join('-');
}

export function readAttendancePreviewStore() {
  if (typeof window === 'undefined') return blankStore();
  try {
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '{}');
    return {
      ...blankStore(),
      ...stored,
      events: Array.isArray(stored.events) ? stored.events : [],
      requests: Array.isArray(stored.requests) ? stored.requests : [],
      audit: Array.isArray(stored.audit) ? stored.audit : [],
      rules: { ...DEFAULT_ATTENDANCE_RULES, ...(stored.rules || {}) },
      pklSite: stored.pklSite || null,
      pklSites: Array.isArray(stored.pklSites) ? stored.pklSites : (stored.pklSite ? [stored.pklSite] : [])
    };
  } catch {
    return blankStore();
  }
}

export function writeAttendancePreviewStore(patch = {}) {
  const current = readAttendancePreviewStore();
  const next = {
    ...current,
    ...patch,
    rules: patch.rules ? { ...current.rules, ...patch.rules } : current.rules
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent('erapor:attendance-preview-updated', { detail: next }));
    } catch {
      throw new Error('Penyimpanan preview browser penuh atau tidak tersedia.');
    }
  }
  return next;
}

export function addAttendanceAudit(action, actor, detail = {}) {
  const store = readAttendancePreviewStore();
  const entry = {
    id: 'AUD-' + (globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2)),
    at: new Date().toISOString(),
    action: String(action || 'Perubahan'),
    actor: String(actor || 'Pengguna preview'),
    detail: typeof detail === 'string' ? detail : JSON.stringify(detail)
  };
  writeAttendancePreviewStore({ audit: [entry, ...store.audit].slice(0, 500) });
  return entry;
}

export function addAttendanceRecord(record, actor = 'Pemindai QR') {
  const store = readAttendancePreviewStore();
  const date = record.date || localDateValue();
  const samePerson = (item) =>
    (record.personId && item.personId && String(item.personId) === String(record.personId)) ||
    (record.username && item.username && String(item.username).toLowerCase() === String(record.username).toLowerCase());
  const duplicate = store.events.some((item) => {
    if (record.sessionId && item.sessionId === record.sessionId && samePerson(item)) return true;
    if (!samePerson(item) || item.date !== date || item.target !== record.target || item.action !== record.action) return false;
    if (record.target === 'DINAS') return false;
    if (record.target === 'MAPEL') {
      return String(item.classId || '') === String(record.classId || '') &&
        String(item.subjectId || '') === String(record.subjectId || '');
    }
    return true;
  });
  if (duplicate) return { saved: false, reason: 'duplicate' };
  const entry = {
    ...record,
    id: record.id || 'ATT-' + (globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2)),
    date,
    at: record.at || record.timestamp || new Date().toISOString()
  };
  writeAttendancePreviewStore({
    events: [entry, ...store.events].slice(0, 5000),
    audit: [{
      id: 'AUD-' + (globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2)),
      at: new Date().toISOString(),
      action: 'Presensi tercatat',
      actor,
      detail: JSON.stringify({ personName: entry.personName || entry.fullName, target: entry.target, action: entry.action, status: entry.status })
    }, ...store.audit].slice(0, 500)
  });
  return { saved: true, entry };
}

export function addAttendanceRequest(request) {
  const store = readAttendancePreviewStore();
  const duplicate = store.requests.some((item) =>
    item.username === request.username && item.dateFrom === request.dateFrom &&
    item.dateTo === request.dateTo && item.status === 'Menunggu Verifikasi'
  );
  if (duplicate) return { saved: false, reason: 'duplicate' };
  const entry = {
    ...request,
    id: 'IZN-' + (globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2)),
    createdAt: new Date().toISOString(),
    status: 'Menunggu Verifikasi'
  };
  writeAttendancePreviewStore({
    requests: [entry, ...store.requests].slice(0, 1000),
    audit: [{
      id: 'AUD-' + (globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2)),
      at: new Date().toISOString(),
      action: 'Pengajuan presensi',
      actor: entry.fullName || entry.username,
      detail: JSON.stringify({ requestId: entry.id, type: entry.type, dateFrom: entry.dateFrom, dateTo: entry.dateTo })
    }, ...store.audit].slice(0, 500)
  });
  return { saved: true, entry };
}

export function reviewAttendanceRequest(requestId, status, reviewer, note = '') {
  const store = readAttendancePreviewStore();
  const target = store.requests.find((item) => item.id === requestId);
  if (!target) return false;
  const reviewedAt = new Date().toISOString();
  const nextRequests = store.requests.map((item) => item.id === requestId ? {
    ...item,
    status,
    reviewNote: String(note || '').trim(),
    reviewedBy: reviewer || 'Petugas',
    reviewedAt
  } : item);
  let nextEvents = store.events;
  let generatedAbsenceRows = 0;
  const absenceStatus = target.type === 'Sakit' ? 'SAKIT'
    : target.type === 'Dispensasi' ? 'DISPENSASI'
      : target.type === 'Izin' ? 'IZIN' : '';
  if (status === 'Disetujui' && absenceStatus && target.dateFrom && target.dateTo) {
    const cursor = new Date(target.dateFrom + 'T00:00:00');
    const end = new Date(target.dateTo + 'T00:00:00');
    let days = 0;
    while (cursor <= end && days < 31) {
      const date = localDateValue(cursor);
      const hasRecord = nextEvents.some((item) =>
        item.date === date && item.username && target.username &&
        String(item.username).toLowerCase() === String(target.username).toLowerCase() &&
        (item.target === (target.personType === 'SISWA' ? 'SISWA' : 'GURU') || item.target === 'PKL')
      );
      if (!hasRecord) {
        nextEvents = [{
          id: 'ABS-' + (globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2)),
          at: reviewedAt,
          date,
          target: target.personType === 'SISWA' ? 'SISWA' : 'GURU',
          action: 'HARIAN',
          personType: target.personType,
          personId: target.personId || '',
          personName: target.fullName || target.username || 'Pengguna',
          fullName: target.fullName || '',
          username: target.username || '',
          nis: target.nis || '',
          classId: target.classId || '',
          className: target.className || '',
          roleLabel: target.roleLabel || '',
          status: absenceStatus,
          channel: 'PERSETUJUAN IZIN',
          detail: target.type + ' disetujui' + (target.reason ? ' · ' + target.reason : ''),
          requestId
        }, ...nextEvents];
        generatedAbsenceRows += 1;
      }
      cursor.setDate(cursor.getDate() + 1);
      days += 1;
    }
  }
  let generatedPklRows = 0;
  if (status === 'Disetujui' && target.type === 'Verifikasi PKL' && target.dateFrom && target.dateTo) {
    const cursor = new Date(target.dateFrom + 'T00:00:00');
    const end = new Date(target.dateTo + 'T00:00:00');
    let days = 0;
    while (cursor <= end && days < 31) {
      const date = localDateValue(cursor);
      const hasPklRecord = nextEvents.some((item) =>
        item.date === date && item.target === 'PKL' &&
        ((target.personId && String(item.personId || '') === String(target.personId)) ||
          (target.username && String(item.username || '').toLowerCase() === String(target.username).toLowerCase()))
      );
      if (!hasPklRecord) {
        nextEvents = [{
          id: 'PKL-VER-' + (globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2)),
          at: reviewedAt,
          date,
          target: 'PKL',
          action: 'HARIAN',
          personType: 'SISWA',
          personId: target.personId || '',
          personName: target.fullName || target.username || 'Siswa',
          fullName: target.fullName || '',
          username: target.username || '',
          nis: target.nis || '',
          classId: target.classId || '',
          className: target.className || '',
          status: 'HADIR',
          channel: 'VERIFIKASI MANUAL HUBIN',
          detail: 'Presensi PKL diverifikasi manual' + (note ? ' · ' + note : target.reason ? ' · ' + target.reason : ''),
          requestId,
          verifiedBy: reviewer || 'Wakasek Hubin',
          verifiedAt: reviewedAt
        }, ...nextEvents];
        generatedPklRows += 1;
      }
      cursor.setDate(cursor.getDate() + 1);
      days += 1;
    }
  }
  const audit = [{
    id: 'AUD-' + (globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2)),
    at: reviewedAt,
    action: status === 'Disetujui' ? 'Pengajuan disetujui' : 'Pengajuan ditolak',
    actor: reviewer || 'Petugas',
    detail: JSON.stringify({ requestId, name: target.fullName, type: target.type, note, generatedAbsenceRows, generatedPklRows })
  }, ...store.audit].slice(0, 500);
  writeAttendancePreviewStore({ requests: nextRequests, events: nextEvents.slice(0, 5000), audit });
  return true;
}

export function correctAttendanceRecord(recordId, status, reason, actor) {
  const store = readAttendancePreviewStore();
  const target = store.events.find((item) => item.id === recordId);
  if (!target) return false;
  const events = store.events.map((item) => item.id === recordId ? {
    ...item,
    status,
    correctionReason: String(reason || '').trim(),
    correctedBy: actor || 'Admin',
    correctedAt: new Date().toISOString()
  } : item);
  const audit = [{
    id: 'AUD-' + (globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2)),
    at: new Date().toISOString(),
    action: 'Koreksi presensi',
    actor: actor || 'Admin',
    detail: JSON.stringify({ recordId, personName: target.personName, before: target.status, after: status, reason })
  }, ...store.audit].slice(0, 500);
  writeAttendancePreviewStore({ events, audit });
  return true;
}

export function saveAttendanceRules(rules, actor = 'Waka Kurikulum') {
  const current = readAttendancePreviewStore();
  const nextRules = { ...current.rules, ...rules };
  writeAttendancePreviewStore({ rules: nextRules });
  addAttendanceAudit('Aturan presensi diperbarui', actor, nextRules);
  return nextRules;
}

export function removePklSite(siteName, actor = 'Admin') {
  const current = readAttendancePreviewStore();
  const normalize = (value) => String(value || '').trim().toLowerCase();
  const removed = current.pklSites.find((item) => normalize(item.name) === normalize(siteName));
  const pklSites = current.pklSites.filter((item) => normalize(item.name) !== normalize(siteName));
  const pklSite = pklSites[pklSites.length - 1] || null;
  writeAttendancePreviewStore({ pklSites, pklSite });
  addAttendanceAudit('Lokasi mitra PKL dihapus', actor, { name: removed?.name || siteName });
  return pklSites;
}

export function savePklSite(site, actor = 'Admin') {
  const current = readAttendancePreviewStore();
  const normalize = (value) => String(value || '').trim().toLowerCase();
  const sites = current.pklSites.filter((item) => normalize(item.name) !== normalize(site?.name));
  sites.push(site);
  writeAttendancePreviewStore({ pklSite: site, pklSites: sites });
  addAttendanceAudit('Lokasi mitra PKL diperbarui', actor, {
    name: site?.name,
    radius: site?.radius,
    address: site?.address
  });
  return site;
}
