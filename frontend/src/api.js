const API_URL = import.meta.env.VITE_API_URL;

export class ApiError extends Error {
  constructor(message, code = 'API_ERROR') {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

export async function apiCall(action, data = {}, token = null) {
  if (!API_URL) {
    throw new ApiError('URL API belum diatur. Isi VITE_API_URL pada .env.local.', 'CONFIG_ERROR');
  }

  const payload = { action, data };
  if (token) payload.token = token;

  let response;
  try {
    response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      redirect: 'follow'
    });
  } catch {
    throw new ApiError('Tidak dapat menghubungi server. Periksa koneksi dan URL Web App Apps Script.', 'NETWORK_ERROR');
  }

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
}

export const api = {
  login: (credentials) => apiCall('auth.login', credentials),
  me: (token) => apiCall('auth.me', {}, token),
  logout: (token) => apiCall('auth.logout', {}, token),
  changePassword: (currentPassword, newPassword, token) => apiCall('auth.changePassword', { currentPassword, newPassword }, token),
  getSettings: (token) => apiCall('settings.get', {}, token),
  updateSettings: (settings, token) => apiCall('admin.settings.update', { settings }, token),
  listUsers: (token) => apiCall('admin.users.list', {}, token),
  createUser: (payload, token) => apiCall('admin.users.create', payload, token),
  updateUser: (payload, token) => apiCall('admin.users.update', payload, token),
  resetPassword: (userId, token) => apiCall('admin.users.resetPassword', { userId }, token),
  startAdminSwitchAccess: (targetUserId, pin, token) => apiCall('admin.switchAccess.start', { targetUserId, pin }, token),
  endAdminSwitchAccess: (token) => apiCall('auth.switchAccess.end', {}, token),
  startAdminSwitchAccess: (targetUserId, pin, token) => apiCall('admin.switchAccess.start', { targetUserId, pin }, token),
  endAdminSwitchAccess: (token) => apiCall('auth.switchAccess.end', {}, token),
  listEntity: (entity, token) => apiCall('admin.crud.list', { entity }, token),
  createEntity: (entity, record, token) => apiCall('admin.crud.create', { entity, record }, token),
  updateEntity: (entity, id, record, token) => apiCall('admin.crud.update', { entity, id, record }, token),
  deleteEntity: (entity, id, token) => apiCall('admin.crud.delete', { entity, id }, token),
  importStudents: (rows, classId, token) => apiCall('admin.students.importCsv', { rows, classId }, token),
  setSemesterLock: (academicYear, semester, locked, token) => apiCall('admin.semester.setLock', { academicYear, semester, locked }, token),
  getCompleteness: (academicYear, semester, token) => apiCall('admin.grade.completeness', { academicYear, semester }, token)
};

// API Guru Mata Pelajaran
Object.assign(api, {
  teacherAssignments: (token) => apiCall('teacher.assignments', {}, token),
  teacherGradeList: (classId, subjectId, token) => apiCall('teacher.grade.list', { classId, subjectId }, token),
  saveTeacherGrade: (payload, token) => apiCall('teacher.grade.save', payload, token),
  finalizeTeacherGrade: (gradeId, token) => apiCall('teacher.grade.finalize', { gradeId }, token),

  // API Wali Kelas
  homeroomClasses: (token) => apiCall('homeroom.classes', {}, token),
  homeroomStudents: (classId, token) => apiCall('homeroom.students', { classId }, token),
  homeroomCompleteness: (term, token) => apiCall('homeroom.completeness', term, token),
  homeroomAttendanceSave: (payload, token) => apiCall('homeroom.attendance.save', payload, token),
  homeroomExtracurricularSave: (payload, token) => apiCall('homeroom.extracurricular.save', payload, token),
  homeroomP5Save: (payload, token) => apiCall('homeroom.p5.save', payload, token),
  homeroomNoteSave: (payload, token) => apiCall('homeroom.note.save', payload, token),
  homeroomReport: (payload, token) => apiCall('homeroom.report.get', payload, token)
});
