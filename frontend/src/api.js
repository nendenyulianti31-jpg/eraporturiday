const API_URL = import.meta.env.VITE_API_URL;

export class ApiError extends Error {
  constructor(message, code = 'API_ERROR') {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

const WRITE_ACTIONS = new Set([
  'auth.switchAccess.end',
  'admin.settings.update', 'admin.loginImage.upload', 'admin.loginImage.delete', 'admin.users.create', 'admin.users.update', 'admin.users.resetPassword', 'admin.students.accounts.provision',
  'admin.switchAccess.start', 'admin.crud.create', 'admin.crud.update', 'admin.crud.delete',
  'stafftu.students.create', 'stafftu.students.update', 'stafftu.document.upload', 'stafftu.document.delete', 'stafftu.applicants.accept', 'siakad.records.save', 'siakad.records.delete', 'kepalatu.workspace.letterBranding.upload', 'kepalatu.workspace.letterBranding.delete', 'learning.attachment.upload', 'presensi.qr.submit', 'presensi.manual.submit', 'presensi.selfie.upload', 'presensi.pkl.submit', 'presensi.request.review', 'bendahara.payment.decide', 'schedule.save', 'schedule.delete',
  'admin.students.importCsv', 'admin.semester.setLock', 'admin.elective.groups.save', 'admin.elective.groups.delete',
  'teacher.grade.save', 'teacher.grade.save.bulk', 'teacher.grade.finalize', 'teacher.tp.save', 'teacher.tp.assess', 'teacher.tp.assess.bulk',
  'homeroom.profile.update', 'homeroom.pkl.save', 'homeroom.attendance.save', 'homeroom.extracurricular.save', 'homeroom.p5.save', 'homeroom.note.save'
]);
const inFlightWrites = new Map();

function publishNetworkStatus(online, reason = '') {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('erapor:network-status', {
    detail: { online, reason }
  }));
}

export async function apiCall(action, data = {}, token = null) {
  if (!API_URL) {
    throw new ApiError('URL API belum diatur. Isi VITE_API_URL pada .env.local.', 'CONFIG_ERROR');
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    publishNetworkStatus(false, 'browser-offline');
    throw new ApiError(
      'Perangkat sedang offline. Data yang sudah tampil tetap tersedia. Sambungkan internet untuk memuat atau menyimpan perubahan.',
      'OFFLINE'
    );
  }

  const payload = { action, data };
  if (token) payload.token = token;
  const requestKey = WRITE_ACTIONS.has(action) ? JSON.stringify([action, data, token || '']) : null;
  if (requestKey && inFlightWrites.has(requestKey)) return inFlightWrites.get(requestKey);

  const request = (async () => {
  let response;
  const uploadController = action === 'admin.loginImage.upload' ? new AbortController() : null;
  const uploadTimeout = uploadController
    ? setTimeout(() => uploadController.abort(), 90000)
    : null;
  try {
    response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      redirect: 'follow',
      ...(uploadController ? { signal: uploadController.signal } : {})
    });
  } catch (error) {
    if (uploadController?.signal.aborted) {
      throw new ApiError('Server tidak memberi jawaban dalam 90 detik. Periksa log eksekusi Apps Script sebelum mencoba unggah lagi.', 'UPLOAD_TIMEOUT');
    }
    publishNetworkStatus(false, 'request-failed');
    throw new ApiError(
      'Tidak dapat menghubungi server. Periksa koneksi internet Anda. Data yang sudah tampil tetap tersedia dan belum berubah.',
      'NETWORK_ERROR'
    );
  } finally {
    if (uploadTimeout) clearTimeout(uploadTimeout);
  }

  publishNetworkStatus(true, 'request-succeeded');

  let result;
  try {
    result = await response.json();
  } catch {
    throw new ApiError('Respons server bukan JSON. Periksa deployment Web App Apps Script.', 'INVALID_RESPONSE');
  }

  if (!response.ok || !result || result.ok !== true) {
    const error = result?.error || {};
    throw new ApiError(error.message || `Permintaan gagal (HTTP ${response.status}).`, error.code || 'HTTP_ERROR');
  }
  return result.data;
  })();

  if (!requestKey) return request;
  inFlightWrites.set(requestKey, request);
  try {
    return await request;
  } finally {
    if (inFlightWrites.get(requestKey) === request) inFlightWrites.delete(requestKey);
  }
}

async function createLoginProof(password, username, challenge) {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new ApiError('Browser tidak mendukung verifikasi login aman. Gunakan browser terbaru melalui HTTPS.', 'CRYPTO_UNAVAILABLE');
  }
  const textEncoder = new TextEncoder();
  const saltHex = String(challenge.salt || '');
  if (!/^[0-9a-f]{32}$/i.test(saltHex) ||
      !Number.isInteger(Number(challenge.iterations)) ||
      Number(challenge.iterations) < 10000 || Number(challenge.iterations) > 1000000 ||
      !challenge.challengeId || !/^[0-9a-f]{64}$/i.test(String(challenge.nonce || ''))) {
    throw new ApiError('Data verifikasi login tidak valid. Silakan muat ulang halaman.', 'INVALID_CHALLENGE');
  }

  const hexToBytes = (hex) => {
    const bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    }
    return bytes;
  };

  const passwordKey = await subtle.importKey(
    'raw',
    textEncoder.encode(String(password)),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const saltedPassword = await subtle.deriveBits({
    name: 'PBKDF2',
    salt: hexToBytes(saltHex),
    iterations: Number(challenge.iterations),
    hash: 'SHA-256'
  }, passwordKey, 256);

  const saltedPasswordHmacKey = await subtle.importKey(
    'raw',
    saltedPassword,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const clientKey = await subtle.sign('HMAC', saltedPasswordHmacKey, textEncoder.encode('Client Key'));
  const storedKey = await subtle.digest('SHA-256', clientKey);
  const storedKeyHmacKey = await subtle.importKey(
    'raw',
    storedKey,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const normalizedUsername = String(username).trim().toLowerCase();
  const authMessage = challenge.challengeId + '|' + challenge.nonce + '|' + normalizedUsername;
  const serverSignature = await subtle.sign('HMAC', storedKeyHmacKey, textEncoder.encode(authMessage));
  const clientBytes = new Uint8Array(clientKey);
  const signatureBytes = new Uint8Array(serverSignature);
  const proofBytes = new Uint8Array(clientBytes.length);
  for (let i = 0; i < clientBytes.length; i += 1) {
    proofBytes[i] = clientBytes[i] ^ signatureBytes[i];
  }

  let binary = '';
  for (let i = 0; i < proofBytes.length; i += 1) binary += String.fromCharCode(proofBytes[i]);
  return btoa(binary);
}

async function deriveStoredPassword(password, iterations) {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new ApiError('Browser tidak mendukung verifikasi password aman. Gunakan browser terbaru melalui HTTPS.', 'CRYPTO_UNAVAILABLE');
  const encoder = new TextEncoder();
  const saltBytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(saltBytes);
  const salt = Array.from(saltBytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  const key = await subtle.importKey('raw', encoder.encode(String(password)), 'PBKDF2', false, ['deriveBits']);
  const saltedPassword = await subtle.deriveBits({
    name: 'PBKDF2', salt: saltBytes, iterations: Number(iterations), hash: 'SHA-256'
  }, key, 256);
  const hmacKey = await subtle.importKey('raw', saltedPassword, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const clientKey = await subtle.sign('HMAC', hmacKey, encoder.encode('Client Key'));
  const storedKey = await subtle.digest('SHA-256', clientKey);
  let binary = '';
  new Uint8Array(storedKey).forEach((byte) => { binary += String.fromCharCode(byte); });
  return { salt, storedKey: btoa(binary) };
}

export const api = {
  login: async ({ username, password }) => {
    const challenge = await apiCall('auth.challenge', { username });
    const proof = await createLoginProof(password, username, challenge);
    return apiCall('auth.loginProof', { challengeId: challenge.challengeId, proof });
  },
  me: (token) => apiCall('auth.me', {}, token),
  issuePresensiSsoTicket: (token) => apiCall('auth.presensi.sso.issue', {}, token),
  logout: (token) => apiCall('auth.logout', {}, token),
  changePassword: async (currentPassword, newPassword, token) => {
    const challenge = await apiCall('auth.changePassword.challenge', {}, token);
    const [currentProof, nextCredentials] = await Promise.all([
      createLoginProof(currentPassword, challenge.username, challenge),
      deriveStoredPassword(newPassword, challenge.newIterations)
    ]);
    return apiCall('auth.changePassword.proof', {
      challengeId: challenge.challengeId,
      currentProof,
      newSalt: nextCredentials.salt,
      newStoredKey: nextCredentials.storedKey,
      newIterations: Number(challenge.newIterations)
    }, token);
  },
  getSettings: (token) => apiCall('settings.get', {}, token),
  getLoginSettings: () => apiCall('settings.public', {}),
  submitPortalContact: (payload) => apiCall('portal.contact.submit', payload),
  uploadLoginImage: (imageDataUrl, fileName, token) => apiCall('admin.loginImage.upload', { imageDataUrl, fileName }, token),
  deleteLoginImage: (token) => apiCall('admin.loginImage.delete', {}, token),
  updateSettings: (settings, token) => apiCall('admin.settings.update', { settings }, token),
  listUsers: (token) => apiCall('admin.users.list', {}, token),
  provisionStudentAccounts: async (students, password, token) => {
    const iterations = 120000;
    const accounts = await Promise.all(students.map(async (student) => {
      const credentials = await deriveStoredPassword(String(password), iterations);
      return { studentId: student.studentId, nis: String(student.nis || '').trim(),
        passwordSalt: credentials.salt, passwordStoredKey: credentials.storedKey, passwordIterations: iterations };
    }));
    return apiCall('admin.students.accounts.provision', { accounts }, token);
  },
  createUser: async (payload, token) => {
    const iterations = 120000;
    const credentials = await deriveStoredPassword(String(payload.password || ''), iterations);
    const { password, ...safePayload } = payload;
    return apiCall('admin.users.create', {
      ...safePayload,
      passwordSalt: credentials.salt,
      passwordStoredKey: credentials.storedKey,
      passwordIterations: iterations
    }, token);
  },
  updateUser: (payload, token) => apiCall('admin.users.update', payload, token),
  getAdminHomeroomProfile: (userId, token) => apiCall('admin.homeroom.profile.get', { userId }, token),
  saveAdminHomeroomProfile: (payload, token) => apiCall('admin.homeroom.profile.update', payload, token),
  resetPassword: (userId, token) => apiCall('admin.users.resetPassword', { userId }, token),
  startAdminSwitchAccess: (targetUserId, verificationCode, token) => apiCall('admin.switchAccess.start', { targetUserId, pin: verificationCode }, token),
  endAdminSwitchAccess: (token) => apiCall('auth.switchAccess.end', {}, token),
  listEntity: (entity, token) => apiCall('admin.crud.list', { entity }, token),
  staffTuStudents: (token) => apiCall('stafftu.students.list', {}, token),
  staffTuGtk: (token) => apiCall('stafftu.gtk.list', {}, token),
  saveStaffTuGtkProfile: (record, token) => apiCall('siakad.records.save', { moduleKey: 'stafftu.gtkProfiles', record }, token),
  bendaharaStudents: (token) => apiCall('bendahara.students.list', {}, token),
  bendaharaGtk: (token) => apiCall('bendahara.gtk.list', {}, token),
  decideBendaharaPayment: (paymentId, approved, decisionNote, token) => apiCall('bendahara.payment.decide', { paymentId, approved, decisionNote }, token),
  studentPortalData: (token) => apiCall('student.portal.data', {}, token),
  studentPortalPreview: (studentId, token) => apiCall('student.portal.preview', { studentId }, token),
  operatorDapodikSnapshot: (token) => apiCall('operator.dapodik.snapshot', {}, token),
  siakadRecordsList: (moduleKey, token) => apiCall('siakad.records.list', { moduleKey }, token),
  siakadRecordsSave: (moduleKey, record, token) => apiCall('siakad.records.save', { moduleKey, record }, token),
  siakadRecordsDelete: (moduleKey, id, token) => apiCall('siakad.records.delete', { moduleKey, id }, token),
  uploadKepalaTULetterBranding: (field, imageDataUrl, fileName, previousFileId, token) => apiCall('kepalatu.workspace.letterBranding.upload', { field, imageDataUrl, fileName, previousFileId }, token),
  deleteKepalaTULetterBranding: (field, token) => apiCall('kepalatu.workspace.letterBranding.delete', { field }, token),
  uploadLearningAttachment: (assignmentId, fileDataUrl, fileName, token) => apiCall('learning.attachment.upload', { assignmentId, fileDataUrl, fileName }, token),
  uploadStaffTuDocument: (fileDataUrl, fileName, token) => apiCall('stafftu.document.upload', { fileDataUrl, fileName }, token),
  deleteStaffTuDocument: (fileId, token) => apiCall('stafftu.document.delete', { fileId }, token),
  acceptStaffTuApplicant: (id, classId, token) => apiCall('stafftu.applicants.accept', { id, classId }, token),
  presensiQrToken: (sessionId, token) => apiCall('attendance.qr.token', { sessionId }, token),
  presensiQrSubmit: (qrPayload, personId, location, token) => apiCall('presensi.qr.submit', { qrPayload, personId, ...(location || {}) }, token),
  presensiManualSubmit: (record, token) => apiCall('presensi.manual.submit', record, token),
  presensiSelfieUpload: (imageDataUrl, personId, token) => apiCall('presensi.selfie.upload', { imageDataUrl, personId }, token),
  presensiPklSubmit: (record, token) => apiCall('presensi.pkl.submit', record, token),
  presensiRequestReview: (id, status, note, expectedSubmittedAt, token) => apiCall('presensi.request.review', { id, status, note, expectedSubmittedAt }, token),
  createStaffTuStudent: (record, token) => apiCall('stafftu.students.create', { record }, token),
  updateStaffTuStudent: (id, record, token) => apiCall('stafftu.students.update', { id, record }, token),
  createEntity: (entity, record, token) => apiCall('admin.crud.create', { entity, record }, token),
  updateEntity: (entity, id, record, token) => apiCall('admin.crud.update', { entity, id, record }, token),
  deleteEntity: (entity, id, token) => apiCall('admin.crud.delete', { entity, id }, token),
  importStudents: (rows, classId, token) => apiCall('admin.students.importCsv', { rows, classId }, token),
  setSemesterLock: (academicYear, semester, locked, token, confirmIncomplete = false) => apiCall('admin.semester.setLock', { academicYear, semester, locked, confirmIncomplete }, token),
  getCompleteness: (academicYear, semester, token) => apiCall('admin.grade.completeness', { academicYear, semester }, token),
  electiveGroups: (token) => apiCall('admin.elective.groups.list', {}, token),
  saveElectiveGroup: (payload, token) => apiCall('admin.elective.groups.save', payload, token),
  deleteElectiveGroup: (groupId, token) => apiCall('admin.elective.groups.delete', { groupId }, token),
  listTeachingSchedules: (term, token) => apiCall('schedule.list', term || {}, token),
  wakaKurReportProgress: (token) => apiCall('wakakur.reportProgress.list', {}, token),
  kepalaSekolahSummary: (token) => apiCall('kepalasekolah.dashboard.summary', {}, token),
  kepalaTULetterPrint: (id, token) => apiCall('kepalatu.letter.print', { id }, token),
  bendaharaReceiptPrint: (id, token) => apiCall('bendahara.receipt.print', { id }, token),
  saveTeachingSchedule: (record, scheduleId, token) => apiCall('schedule.save', { record, scheduleId: scheduleId || '' }, token),
  deleteTeachingSchedule: (scheduleId, token) => apiCall('schedule.delete', { scheduleId }, token)
};

// API Guru Mata Pelajaran
Object.assign(api, {
  teacherAssignments: (token) => apiCall('teacher.assignments', {}, token),
  teacherGradeList: (classId, subjectId, token) => apiCall('teacher.grade.list', { classId, subjectId }, token),
  teacherReportPreview: (payload, token) => apiCall('teacher.report.preview', payload, token),
  saveTeacherGrade: (payload, token) => apiCall('teacher.grade.save', payload, token),
  saveTeacherGradesBulk: (classId, subjectId, items, token) => apiCall('teacher.grade.save.bulk', { classId, subjectId, items }, token),
  finalizeTeacherGrade: (gradeId, token) => apiCall('teacher.grade.finalize', { gradeId }, token),
  teacherTpList: (classId, subjectId, studentId, token) => apiCall('teacher.tp.list', { classId, subjectId, studentId }, token),
  saveTeacherTp: (payload, token) => apiCall('teacher.tp.save', payload, token),
  deleteTeacherTp: (tpId, classId, subjectId, token) => apiCall('teacher.tp.delete', { tpId, classId, subjectId }, token),
  saveTeacherTpAssessment: (payload, token) => apiCall('teacher.tp.assess', payload, token),
  saveTeacherTpAssessmentsBulk: (items, token) => apiCall('teacher.tp.assess.bulk', { items }, token),

  // API Wali Kelas
  homeroomProfile: (token) => apiCall('homeroom.profile.get', {}, token),
  homeroomProfileSave: (payload, token) => apiCall('homeroom.profile.update', payload, token),
  homeroomClasses: (token) => apiCall('homeroom.classes', {}, token),
  homeroomDashboard: (term, token) => apiCall('homeroom.dashboard', term || {}, token),
  homeroomStudents: (classId, token) => apiCall('homeroom.students', { classId }, token),
  homeroomPKLList: (payload, token) => apiCall('homeroom.pkl.list', payload, token),
  homeroomPKLSave: (payload, token) => apiCall('homeroom.pkl.save', payload, token),
  homeroomP5ThemeGet: (classId, term, token) => apiCall('homeroom.p5.theme.get', { classId, ...(term || {}) }, token),
  homeroomP5ThemeSave: (payload, token) => apiCall('homeroom.p5.theme.save', payload, token),
  homeroomCompleteness: (term, token) => apiCall('homeroom.completeness', term, token),
  homeroomAttendanceSave: (payload, token) => apiCall('homeroom.attendance.save', payload, token),
  homeroomExtracurricularSave: (payload, token) => apiCall('homeroom.extracurricular.save', payload, token),
  homeroomP5Save: (payload, token) => apiCall('homeroom.p5.save', payload, token),
  homeroomNoteSave: (payload, token) => apiCall('homeroom.note.save', payload, token),
  homeroomReport: (payload, token) => apiCall('homeroom.report.get', payload, token)
});
