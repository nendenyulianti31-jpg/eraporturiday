/**
 * e-Rapor SMK Tutwuri Handayani
 * Backend Google Apps Script + Google Sheets.
 * Seluruh otorisasi dilakukan di server. Jangan mengirim atau menyimpan password plaintext.
 */

const APP = Object.freeze({
  NAME: 'e-Rapor SMK Tutwuri Handayani',
  SESSION_TTL_SECONDS: 21600,
  SWITCH_ACCESS_TTL_SECONDS: 3600,
  REFERENCE_CACHE_SECONDS: 300,
  USER_CACHE_SECONDS: 60,
  DEFAULT_PASSWORD_ITERATIONS: 120000,
  MAX_REQUEST_BYTES: 900000,
  ROLES: Object.freeze([
    'ADMIN', 'STAF_TU', 'KEPALA_TU', 'BENDAHARA', 'KEPALA_SEKOLAH',
    'WAKASEK_HUBIN', 'WAKA_KURIKULUM', 'WAKA_KESISWAAN', 'KAPROG',
    'GURU_MAPEL', 'WALI_KELAS', 'GURU_BK', 'SISWA'
  ]),
  SEMESTERS: Object.freeze(['GANJIL', 'GENAP']),
  SUBJECT_GROUPS: Object.freeze(['UMUM', 'KEJURUAN', 'PILIHAN', 'MUATAN_LOKAL', 'DASAR_PROGRAM_KEAHLIAN', 'KONSENTRASI_KEAHLIAN'])
});

/** Kolom sheet adalah kontrak database. Urutan kolom tidak boleh diubah tanpa migrasi. */
const SCHEMAS = Object.freeze({
  Pengaturan: ['settingKey', 'settingValue', 'settingType', 'updatedAt', 'updatedBy'],
  Users: ['userId', 'username', 'fullName', 'roles', 'passwordSalt', 'passwordHash', 'passwordAlgorithm', 'isActive', 'mustChangePassword', 'createdAt', 'updatedAt', 'gender', 'jurusanIds'],
  Jurusan: ['jurusanId', 'code', 'name', 'isActive', 'createdAt', 'updatedAt'],
  Kelas: ['classId', 'className', 'jurusanId', 'tingkat', 'academicYear', 'homeroomTeacherId', 'isActive', 'createdAt', 'updatedAt'],
  Siswa: ['studentId', 'nis', 'nisn', 'fullName', 'gender', 'birthPlace', 'birthDate', 'address', 'classId', 'enrollmentYear', 'isActive', 'createdAt', 'updatedAt'],
  Mapel: ['subjectId', 'code', 'subjectName', 'subjectGroup', 'jurusanId', 'formativeWeight', 'summativeWeight', 'isActive', 'createdAt', 'updatedAt', 'subjectType', 'kkm'],
  Pengampu: ['assignmentId', 'teacherId', 'subjectId', 'classId', 'academicYear', 'semester', 'createdAt', 'createdBy'],
  Nilai: ['gradeId', 'studentId', 'subjectId', 'classId', 'teacherId', 'academicYear', 'semester', 'formativeScores', 'summativeScores', 'formativeAverage', 'summativeAverage', 'finalScore', 'achievementDescription', 'descriptionSource', 'status', 'finalizedAt', 'finalizedBy', 'createdAt', 'updatedAt', 'updatedBy'],
  NilaiAsesmen: ['assessmentId', 'studentId', 'subjectId', 'classId', 'teacherId', 'academicYear', 'semester', 'asatScore', 'asasScore', 'createdAt', 'updatedAt'],
  TujuanPembelajaran: ['tpId', 'assignmentId', 'teacherId', 'subjectId', 'classId', 'academicYear', 'semester', 'sequence', 'title', 'isActive', 'createdAt', 'updatedAt'],
  CapaianTP: ['achievementId', 'tpId', 'assignmentId', 'teacherId', 'subjectId', 'classId', 'studentId', 'academicYear', 'semester', 'score', 'mastery', 'guidance', 'createdAt', 'updatedAt', 'assessmentScores'],
  TemplateCP: ['templateId', 'subjectId', 'subjectGroup', 'minScore', 'maxScore', 'description', 'isActive', 'createdAt', 'updatedAt'],
  Absensi: ['attendanceId', 'studentId', 'classId', 'academicYear', 'semester', 'sakitDays', 'izinDays', 'alphaDays', 'updatedAt', 'updatedBy'],
  Ekskul: ['extracurricularId', 'studentId', 'classId', 'academicYear', 'semester', 'activityName', 'achievement', 'description', 'createdAt', 'updatedAt', 'createdBy'],
  P5: ['p5Id', 'studentId', 'classId', 'academicYear', 'semester', 'theme', 'dimension', 'achievementLevel', 'description', 'createdAt', 'updatedAt', 'createdBy'],
  CatatanWali: ['noteId', 'studentId', 'classId', 'academicYear', 'semester', 'homeroomTeacherId', 'note', 'createdAt', 'updatedAt'],
  Log: ['logId', 'actorUserId', 'action', 'entity', 'entityId', 'detailsJson', 'createdAt'],
  KelompokMapelPilihan: ['groupId', 'groupName', 'subjectId', 'teacherId', 'academicYear', 'semester', 'isActive', 'createdAt', 'updatedAt', 'createdBy'],
  PesertaMapelPilihan: ['participantId', 'groupId', 'studentId', 'createdAt', 'createdBy'],
  PenilaianPKL: [
    'pklId', 'studentId', 'classId', 'academicYear', 'semester',
    'penguasaanTeori', 'penguasaanPraktik', 'kualitasPekerjaan', 'maintenanceRepair',
    'disiplin', 'kreatifMotivasi', 'tanggungJawab', 'keselamatanKerja',
    'pembekalanPFM', 'bimbinganLaporan', 'laporan', 'presentasi',
    'nilaiAkhir', 'predikat', 'createdAt', 'updatedAt', 'createdBy', 'updatedBy'
  ],
  JadwalKBM: ['scheduleId', 'assignmentId', 'day', 'startTime', 'endTime', 'room', 'learningType', 'academicYear', 'semester', 'createdAt', 'updatedAt', 'createdBy'],
  DataSIAKAD: ['recordId', 'moduleKey', 'payloadJson', 'createdAt', 'createdBy', 'updatedAt', 'updatedBy']
});

const PRIMARY_KEYS = Object.freeze({
  Pengaturan: 'settingKey', Users: 'userId', Jurusan: 'jurusanId', Kelas: 'classId',
  Siswa: 'studentId', Mapel: 'subjectId', Pengampu: 'assignmentId', Nilai: 'gradeId', NilaiAsesmen: 'assessmentId',
  TemplateCP: 'templateId', TujuanPembelajaran: 'tpId', CapaianTP: 'achievementId', Absensi: 'attendanceId', Ekskul: 'extracurricularId',
  P5: 'p5Id', CatatanWali: 'noteId', Log: 'logId',
  KelompokMapelPilihan: 'groupId', PesertaMapelPilihan: 'participantId',
  PenilaianPKL: 'pklId', JadwalKBM: 'scheduleId', DataSIAKAD: 'recordId'
});

const ADMIN_CRUD_ENTITIES = Object.freeze(['Jurusan', 'Kelas', 'Siswa', 'Mapel', 'Pengampu', 'TemplateCP']);
const GTK_ACCOUNT_ROLES = Object.freeze(['GURU_MAPEL','WALI_KELAS','GURU_BK','KAPROG','KEPALA_TU','STAF_TU','BENDAHARA','KEPALA_SEKOLAH','WAKA_KURIKULUM','WAKA_KESISWAAN','WAKASEK_HUBIN']);
const SIAKAD_MODULE_ACCESS = Object.freeze({
  'stafftu.gtkProfiles': { read: ['ADMIN', 'STAF_TU', 'KEPALA_TU'], write: ['ADMIN', 'STAF_TU'] },
  'stafftu.mutations': { read: ['ADMIN', 'STAF_TU', 'KEPALA_TU'], write: ['ADMIN', 'KEPALA_TU'] },
  'stafftu.letters': { read: ['ADMIN', 'STAF_TU', 'KEPALA_TU'], write: ['ADMIN', 'STAF_TU', 'KEPALA_TU'] },
  'stafftu.applicants': { read: ['ADMIN', 'STAF_TU', 'KEPALA_TU', 'WAKA_KESISWAAN'], write: ['ADMIN', 'STAF_TU', 'KEPALA_TU'] },
  'stafftu.documents': { read: ['ADMIN', 'STAF_TU', 'KEPALA_TU'], write: ['ADMIN', 'STAF_TU'] },
  'stafftu.books': { read: ['ADMIN', 'STAF_TU', 'KEPALA_TU'], write: ['ADMIN', 'STAF_TU'] },
  'stafftu.attendance': { read: ['ADMIN', 'STAF_TU', 'KEPALA_TU'], write: ['ADMIN', 'STAF_TU'] },
  'stafftu.assets': { read: ['ADMIN', 'STAF_TU', 'KEPALA_TU'], write: ['ADMIN', 'STAF_TU'] },
  'stafftu.roomBookings': { read: ['ADMIN', 'STAF_TU', 'KEPALA_TU'], write: ['ADMIN', 'STAF_TU'] },
  'stafftu.tasks': { read: ['ADMIN', 'STAF_TU', 'KEPALA_TU'], write: ['ADMIN', 'STAF_TU', 'KEPALA_TU'] },
  'kepalatu.workspace': { read: ['ADMIN', 'KEPALA_TU'], write: ['ADMIN', 'KEPALA_TU'] },
  'kepalatu.letterBranding': { read: ['ADMIN', 'KEPALA_TU'], write: ['ADMIN', 'KEPALA_TU'] },
  'kepalasekolah.documents': { read: ['ADMIN', 'KEPALA_SEKOLAH'], write: ['ADMIN', 'KEPALA_SEKOLAH'] },
  'operator.dapodik.history': { read: ['ADMIN'], write: ['ADMIN'] },
  'bendahara.finance': { read: ['ADMIN', 'BENDAHARA', 'KEPALA_SEKOLAH'], write: ['ADMIN', 'BENDAHARA'] },
  'bendahara.payroll': { read: ['ADMIN', 'BENDAHARA', 'KEPALA_SEKOLAH'], write: ['ADMIN', 'BENDAHARA'] },
  'wakakur.agenda': { read: ['ADMIN', 'WAKA_KURIKULUM', 'KEPALA_SEKOLAH', 'BENDAHARA', 'STAF_TU', 'KEPALA_TU', 'WAKA_KESISWAAN', 'WAKASEK_HUBIN', 'KAPROG', 'GURU_MAPEL', 'WALI_KELAS', 'GURU_BK', 'SISWA'], write: ['ADMIN', 'WAKA_KURIKULUM'] },
  'wakakur.attendanceRules': { read: ['ADMIN', 'WAKA_KURIKULUM'], write: ['ADMIN', 'WAKA_KURIKULUM'] },
  'wakasis.discipline': { read: ['ADMIN', 'WAKA_KESISWAAN', 'KEPALA_SEKOLAH'], write: ['ADMIN', 'WAKA_KESISWAAN'] },
  'wakasis.extracurricular': { read: ['ADMIN', 'WAKA_KESISWAAN'], write: ['ADMIN', 'WAKA_KESISWAAN'] },
  'wakasis.applicants': { read: ['ADMIN', 'WAKA_KESISWAAN', 'STAF_TU'], write: ['ADMIN', 'WAKA_KESISWAAN'] },
  'hubin.mentorAssignments': { read: ['ADMIN', 'WAKASEK_HUBIN', 'KAPROG', 'GURU_MAPEL'], write: ['ADMIN', 'WAKASEK_HUBIN'] },
  'hubin.placements': { read: ['ADMIN', 'WAKASEK_HUBIN', 'KAPROG'], write: ['ADMIN', 'WAKASEK_HUBIN', 'KAPROG'] },
  'hubin.alumni': { read: ['ADMIN', 'WAKASEK_HUBIN'], write: ['ADMIN', 'WAKASEK_HUBIN'] },
  'hubin.partners': { read: ['ADMIN', 'WAKASEK_HUBIN', 'KAPROG'], write: ['ADMIN', 'WAKASEK_HUBIN', 'KAPROG'] },
  'hubin.monitorings': { read: ['ADMIN', 'WAKASEK_HUBIN', 'KAPROG'], write: ['ADMIN', 'WAKASEK_HUBIN', 'KAPROG'] },
  'hubin.jobs': { read: ['ADMIN', 'WAKASEK_HUBIN'], write: ['ADMIN', 'WAKASEK_HUBIN'] },
  'hubin.jobFairs': { read: ['ADMIN', 'WAKASEK_HUBIN'], write: ['ADMIN', 'WAKASEK_HUBIN'] },
  'hubin.agreements': { read: ['ADMIN', 'WAKASEK_HUBIN', 'KAPROG'], write: ['ADMIN', 'WAKASEK_HUBIN', 'KAPROG'] },
  'hubin.pklAdmin': { read: ['ADMIN', 'WAKASEK_HUBIN'], write: ['ADMIN', 'WAKASEK_HUBIN'] },
  'hubin.synchronizations': { read: ['ADMIN', 'WAKASEK_HUBIN'], write: ['ADMIN', 'WAKASEK_HUBIN'] },
  'hubin.proposals': { read: ['ADMIN', 'WAKASEK_HUBIN', 'KAPROG'], write: ['ADMIN', 'WAKASEK_HUBIN', 'KAPROG'] },
  'hubin.tefa': { read: ['ADMIN', 'WAKASEK_HUBIN', 'KAPROG'], write: ['ADMIN', 'WAKASEK_HUBIN', 'KAPROG'] },
  'hubin.programs': { read: ['ADMIN', 'WAKASEK_HUBIN', 'KAPROG'], write: ['ADMIN', 'WAKASEK_HUBIN', 'KAPROG'] },
  'kaprog.workshopAssets': { read: ['ADMIN', 'KAPROG'], write: ['ADMIN', 'KAPROG'] },
  'kaprog.procurements': { read: ['ADMIN', 'KAPROG', 'BENDAHARA', 'KEPALA_SEKOLAH'], write: ['ADMIN', 'KAPROG', 'BENDAHARA'] },
  'kaprog.sops': { read: ['ADMIN', 'KAPROG', 'KEPALA_SEKOLAH'], write: ['ADMIN', 'KAPROG'] },
  'kaprog.maintenance': { read: ['ADMIN', 'KAPROG', 'KEPALA_SEKOLAH'], write: ['ADMIN', 'KAPROG'] },
  'kaprog.orders': { read: ['ADMIN', 'KAPROG', 'WAKASEK_HUBIN', 'KEPALA_SEKOLAH'], write: ['ADMIN', 'KAPROG'] },
  'bk.guidance': { read: ['ADMIN', 'GURU_BK'], write: ['ADMIN', 'GURU_BK'] },
  'bk.counseling': { read: ['ADMIN', 'GURU_BK'], write: ['ADMIN', 'GURU_BK'] },
  'bk.points': { read: ['ADMIN', 'GURU_BK', 'WAKA_KESISWAAN'], write: ['ADMIN', 'GURU_BK', 'WAKA_KESISWAAN'] },
  'bk.warnings': { read: ['ADMIN', 'GURU_BK', 'WAKA_KESISWAAN'], write: ['ADMIN', 'GURU_BK', 'WAKA_KESISWAAN'] },
  'siswa.pklJournal': { read: ['ADMIN', 'SISWA', 'WALI_KELAS', 'WAKASEK_HUBIN'], write: ['ADMIN', 'SISWA'] },
  'siswa.learningMaterials': { read: ['ADMIN', 'SISWA', 'GURU_MAPEL'], write: ['ADMIN', 'GURU_MAPEL'] },
  'siswa.learningSubmissions': { read: ['ADMIN', 'SISWA', 'GURU_MAPEL'], write: ['ADMIN', 'SISWA'] },
  'presensi.config': { read: ['ADMIN', 'WAKA_KURIKULUM', 'KEPALA_SEKOLAH'], write: ['ADMIN', 'WAKA_KURIKULUM'] },
  'presensi.sessions': { read: ['ADMIN', 'SISWA', 'WAKA_KURIKULUM', 'GURU_MAPEL', 'WALI_KELAS', 'GURU_BK', 'KAPROG', 'WAKASEK_HUBIN', 'WAKA_KESISWAAN'], write: ['ADMIN', 'WAKA_KURIKULUM', 'GURU_MAPEL', 'WALI_KELAS', 'GURU_BK', 'KAPROG', 'WAKASEK_HUBIN', 'WAKA_KESISWAAN'] },
  'presensi.piketAssignments': { read: ['ADMIN', 'WAKA_KURIKULUM', 'GURU_MAPEL', 'WALI_KELAS', 'GURU_BK', 'KAPROG', 'WAKASEK_HUBIN', 'WAKA_KESISWAAN'], write: ['ADMIN', 'WAKA_KURIKULUM'] },
  'presensi.pklSites': { read: ['ADMIN', 'SISWA', 'WAKA_KURIKULUM', 'WAKASEK_HUBIN', 'KAPROG'], write: ['ADMIN', 'WAKA_KURIKULUM', 'WAKASEK_HUBIN'] },
  'presensi.requests': { read: ['ADMIN', 'SISWA', 'GURU_MAPEL', 'WALI_KELAS', 'GURU_BK', 'STAF_TU', 'KEPALA_TU', 'WAKA_KURIKULUM', 'WAKA_KESISWAAN', 'BENDAHARA', 'KEPALA_SEKOLAH'], write: ['ADMIN', 'SISWA', 'GURU_MAPEL', 'WALI_KELAS', 'GURU_BK', 'STAF_TU'] },
  'presensi.audit': { read: ['ADMIN', 'STAF_TU', 'KEPALA_TU', 'WAKA_KURIKULUM', 'WAKA_KESISWAAN', 'WAKASEK_HUBIN', 'KEPALA_SEKOLAH'], write: ['ADMIN', 'STAF_TU', 'WAKA_KURIKULUM'] },
  'presensi.records': { read: ['ADMIN', 'SISWA', 'WAKA_KURIKULUM', 'KEPALA_TU', 'STAF_TU', 'BENDAHARA', 'WALI_KELAS', 'GURU_MAPEL', 'GURU_BK', 'KEPALA_SEKOLAH', 'WAKA_KESISWAAN', 'WAKASEK_HUBIN', 'KAPROG'], write: ['ADMIN', 'WAKA_KURIKULUM', 'STAF_TU'] }
});
const REFERENCE_SHEETS = Object.freeze(['Pengaturan', 'Jurusan', 'Kelas', 'Mapel', 'Pengampu', 'TemplateCP', 'KelompokMapelPilihan', 'PesertaMapelPilihan']);

/** Endpoint publik hanya untuk auth.challenge dan auth.loginProof. Aksi lain wajib memiliki token sesi valid. */
function doPost(e) {
  try {
    const request = parseRequest_(e);
    const action = String(request.action || '').trim();
    if (!action) throw apiError_('BAD_REQUEST', 'Aksi API wajib diisi.');

    let data;
    if (action === 'auth.challenge') {
      data = createLoginChallenge_(request.data || {});
    } else if (action === 'auth.loginProof') {
      data = loginWithProof_(request.data || {});
    } else if (action === 'settings.public') {
      data = getPublicLoginSettings_();
    } else {
      const user = authenticate_(request.token);
      if (action === 'auth.me') {
        data = { user: publicUser_(user) };
      } else if (action === 'auth.logout') {
        logout_(request.token);
        data = { loggedOut: true };
      } else if (action === 'auth.changePassword.challenge') {
        data = createPasswordChangeChallenge_(user);
      } else if (action === 'auth.changePassword.proof') {
        data = changeOwnPasswordWithProof_(request.data || {}, user);
      } else if (action === 'auth.switchAccess.end') {
        data = endAdminSwitchAccess_(user, request.token);
      } else {
        data = dispatchAuthenticated_(action, request.data || {}, user);
      }
    }
    return jsonResponse_({ ok: true, data: data, error: null });
  } catch (error) {
    const normalized = normalizeError_(error);
    return jsonResponse_({ ok: false, data: null, error: normalized });
  }
}

function parseRequest_(e) {
  if (!e || !e.postData || typeof e.postData.contents !== 'string') {
    throw apiError_('BAD_REQUEST', 'Kirim permintaan melalui POST dengan body JSON bertipe text/plain.');
  }
  if (e.postData.contents.length > APP.MAX_REQUEST_BYTES) {
    throw apiError_('PAYLOAD_TOO_LARGE', 'Ukuran permintaan melebihi batas.');
  }
  try {
    return JSON.parse(e.postData.contents);
  } catch (error) {
    throw apiError_('BAD_JSON', 'Body permintaan bukan JSON yang valid.');
  }
}

function jsonResponse_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function normalizeError_(error) {
  if (error && error.apiCode) {
    return { code: error.apiCode, message: error.message || 'Permintaan tidak dapat diproses.' };
  }
  console.error(error && error.stack ? error.stack : error);
  return { code: 'INTERNAL_ERROR', message: 'Terjadi kesalahan pada server. Periksa log Apps Script.' };
}

function apiError_(code, message) {
  const error = new Error(message);
  error.apiCode = code;
  return error;
}

function dispatchAuthenticated_(action, data, user) {
  switch (action) {
    case 'settings.get':
      return { settings: getPublicSettings_() };
    case 'admin.settings.update':
      requireRole_(user, ['ADMIN']);
      return updateSchoolSettings_(data, user);
    case 'admin.loginImage.upload':
      requireRole_(user, ['ADMIN']);
      return uploadLoginImage_(data, user);
    case 'admin.loginImage.delete':
      requireRole_(user, ['ADMIN']);
      return deleteLoginImage_(user);
    case 'admin.users.list':
      requireRole_(user, ['ADMIN']);
      return listUsers_();
    case 'admin.users.create':
      requireRole_(user, ['ADMIN']);
      return createUser_(data, user);
    case 'admin.students.accounts.provision':
      requireRole_(user, ['ADMIN']);
      return provisionStudentAccounts_(data, user);
    case 'admin.users.update':
      requireRole_(user, ['ADMIN']);
      return updateUser_(data, user);
    case 'admin.users.resetPassword':
      requireRole_(user, ['ADMIN']);
      return resetUserPassword_(data, user);
    case 'admin.homeroom.profile.get':
      requireRole_(user, ['ADMIN']);
      return getAdminHomeroomProfile_(data);
    case 'admin.homeroom.profile.update':
      requireRole_(user, ['ADMIN']);
      return updateAdminHomeroomProfile_(data, user);
    case 'admin.switchAccess.start':
      requireRole_(user, ['ADMIN']);
      return startAdminSwitchAccess_(data, user);
    case 'admin.elective.groups.list':
      requireRole_(user, ['ADMIN']);
      return listElectiveGroups_();
    case 'admin.elective.groups.save':
      requireRole_(user, ['ADMIN']);
      return saveElectiveGroup_(data, user);
    case 'admin.elective.groups.delete':
      requireRole_(user, ['ADMIN']);
      return deleteElectiveGroup_(data, user);
    case 'stafftu.students.list':
      requireRole_(user, ['STAF_TU']);
      return staffTuListStudents_();
    case 'stafftu.gtk.list':
      requireRole_(user, ['STAF_TU', 'KEPALA_TU']);
      return staffTuListGtk_(true);
    case 'bendahara.students.list':
      requireRole_(user, ['BENDAHARA']);
      return bendaharaListStudents_();
    case 'bendahara.gtk.list':
      requireRole_(user, ['BENDAHARA']);
      return bendaharaListGtk_();
    case 'stafftu.students.create':
      requireRole_(user, ['STAF_TU']);
      return adminCreateEntity_({ entity: 'Siswa', record: data.record || {} }, user);
    case 'stafftu.students.update':
      requireRole_(user, ['STAF_TU']);
      return adminUpdateEntity_({ entity: 'Siswa', id: data.id, record: data.record || {} }, user);
    case 'stafftu.document.upload':
      requireRole_(user, ['ADMIN', 'STAF_TU']);
      return uploadStaffTuDocument_(data, user);
    case 'stafftu.document.delete':
      requireRole_(user, ['ADMIN', 'STAF_TU']);
      return deleteStaffTuDocument_(data, user);
    case 'stafftu.applicants.accept':
      requireRole_(user, ['ADMIN', 'STAF_TU']);
      return acceptStaffTuApplicant_(data, user);
    case 'kepalatu.workspace.letterBranding.upload':
      requireRole_(user, ['ADMIN', 'KEPALA_TU']);
      return uploadKepalaTULetterBranding_(data, user);
    case 'kepalatu.workspace.letterBranding.delete':
      requireRole_(user, ['ADMIN', 'KEPALA_TU']);
      return deleteKepalaTULetterBranding_(data, user);
    case 'learning.attachment.upload':
      requireRole_(user, ['ADMIN', 'GURU_MAPEL']);
      return uploadLearningAttachment_(data, user);
    case 'siakad.records.list':
      return listSIAKADRecords_(data, user);
    case 'siakad.records.save':
      return saveSIAKADRecord_(data, user);
    case 'siakad.records.delete':
      return deleteSIAKADRecord_(data, user);
    case 'schedule.list':
      requireRole_(user, ['ADMIN', 'KEPALA_SEKOLAH', 'WAKA_KURIKULUM', 'GURU_MAPEL', 'WALI_KELAS', 'BENDAHARA']);
      return listTeachingSchedules_(data, user);
    case 'wakakur.reportProgress.list':
      requireRole_(user, ['ADMIN', 'WAKA_KURIKULUM', 'KEPALA_SEKOLAH']);
      return listWakaReportProgress_();
    case 'kepalasekolah.dashboard.summary':
      requireRole_(user, ['ADMIN', 'KEPALA_SEKOLAH']);
      return getKepalaSekolahDashboardSummary_();
    case 'operator.dapodik.snapshot':
      requireRole_(user, ['ADMIN']);
      return getOperatorDapodikSnapshot_();
    case 'student.portal.data':
      requireRole_(user, ['ADMIN', 'SISWA']);
      return getStudentPortalData_(user);
    case 'presensi.qr.submit':
      requireRole_(user, ['ADMIN', 'SISWA', 'GURU_MAPEL', 'WALI_KELAS', 'GURU_BK', 'STAF_TU', 'KEPALA_TU', 'BENDAHARA', 'KEPALA_SEKOLAH', 'WAKA_KURIKULUM', 'WAKA_KESISWAAN', 'WAKASEK_HUBIN', 'KAPROG']);
      return submitPresensiQr_(data, user);
    case 'presensi.manual.submit':
      requireRole_(user, ['ADMIN', 'WAKA_KURIKULUM', 'STAF_TU']);
      return submitManualPresensi_(data, user);
    case 'presensi.request.review':
      requireRole_(user, ['ADMIN', 'WAKA_KURIKULUM', 'WAKA_KESISWAAN', 'WAKASEK_HUBIN', 'WALI_KELAS']);
      return reviewPresensiRequest_(data, user);
    case 'presensi.selfie.upload':
      requireRole_(user, ['ADMIN', 'SISWA', 'WAKA_KURIKULUM']);
      return uploadPresensiSelfie_(data, user);
    case 'presensi.pkl.submit':
      requireRole_(user, ['ADMIN', 'SISWA', 'WAKA_KURIKULUM']);
      return submitPklPresensi_(data, user);
    case 'schedule.save':
      requireRole_(user, ['WAKA_KURIKULUM']);
      return saveTeachingSchedule_(data, user);
    case 'schedule.delete':
      requireRole_(user, ['WAKA_KURIKULUM']);
      return deleteTeachingSchedule_(data, user);
    case 'admin.crud.list':
      requireRole_(user, ['ADMIN']);
      return adminListEntity_(data);
    case 'admin.crud.create':
      requireRole_(user, ['ADMIN']);
      return adminCreateEntity_(data, user);
    case 'admin.crud.update':
      requireRole_(user, ['ADMIN']);
      return adminUpdateEntity_(data, user);
    case 'admin.crud.delete':
      requireRole_(user, ['ADMIN']);
      return adminDeleteEntity_(data, user);
    case 'admin.students.importCsv':
      requireRole_(user, ['ADMIN']);
      return importStudents_(data, user);
    case 'admin.semester.setLock':
      requireRole_(user, ['ADMIN']);
      return setSemesterLock_(data, user);
    case 'admin.grade.completeness':
      requireRole_(user, ['ADMIN']);
      return getGradeCompleteness_(data, null);
    case 'teacher.assignments':
      requireRole_(user, ['GURU_MAPEL']);
      return getTeacherAssignments_(data, user);
    case 'teacher.grade.list':
      requireRole_(user, ['GURU_MAPEL']);
      return getTeacherGradeList_(data, user);
    case 'teacher.report.preview':
      requireRole_(user, ['GURU_MAPEL']);
      return getTeacherStudentReport_(data, user);
    case 'teacher.tp.list':
      requireRole_(user, ['GURU_MAPEL']);
      return getTeacherTpList_(data, user);
    case 'teacher.tp.save':
      requireRole_(user, ['GURU_MAPEL']);
      return saveTeacherTp_(data, user);
    case 'teacher.tp.delete':
      requireRole_(user, ['GURU_MAPEL']);
      return deleteTeacherTp_(data, user);
    case 'teacher.tp.assess':
      requireRole_(user, ['GURU_MAPEL']);
      return saveTeacherTpAssessment_(data, user);
    case 'teacher.tp.assess.bulk':
      requireRole_(user, ['GURU_MAPEL']);
      return saveTeacherTpAssessmentsBulk_(data, user);
    case 'teacher.grade.save':
      requireRole_(user, ['GURU_MAPEL']);
      return saveTeacherGrade_(data, user);
    case 'teacher.grade.save.bulk':
      requireRole_(user, ['GURU_MAPEL']);
      return saveTeacherGradesBulk_(data, user);
    case 'teacher.grade.finalize':
      requireRole_(user, ['GURU_MAPEL']);
      return finalizeTeacherGrade_(data, user);
    case 'homeroom.classes':
      requireRole_(user, ['WALI_KELAS']);
      return getHomeroomClasses_(user);
    case 'homeroom.dashboard':
      requireRole_(user, ['WALI_KELAS']);
      return getHomeroomDashboard_(data, user);
    case 'homeroom.p5.theme.get':
      requireRole_(user, ['WALI_KELAS']);
      return getHomeroomP5Theme_(data, user);
    case 'homeroom.p5.theme.save':
      requireRole_(user, ['WALI_KELAS']);
      return saveHomeroomP5Theme_(data, user);
    case 'homeroom.students':
      requireRole_(user, ['WALI_KELAS']);
      return getHomeroomStudents_(data, user);
    case 'homeroom.pkl.list':
      requireRole_(user, ['WALI_KELAS']);
      return getHomeroomPKLList_(data, user);
    case 'homeroom.pkl.save':
      requireRole_(user, ['WALI_KELAS']);
      return saveHomeroomPKL_(data, user);
    case 'homeroom.completeness':
      requireRole_(user, ['WALI_KELAS']);
      return getGradeCompleteness_(data, user);
    case 'homeroom.attendance.save':
      requireRole_(user, ['WALI_KELAS']);
      return saveAttendance_(data, user);
    case 'homeroom.extracurricular.save':
      requireRole_(user, ['WALI_KELAS']);
      return saveExtracurricular_(data, user);
    case 'homeroom.p5.save':
      requireRole_(user, ['WALI_KELAS']);
      return saveP5_(data, user);
    case 'homeroom.note.save':
      requireRole_(user, ['WALI_KELAS']);
      return saveHomeroomNote_(data, user);
    case 'homeroom.profile.get':
      requireRole_(user, ['WALI_KELAS']);
      return getHomeroomProfile_(user);
    case 'homeroom.profile.update':
      requireRole_(user, ['WALI_KELAS']);
      return updateHomeroomProfile_(data, user);
    case 'homeroom.report.get':
      requireRole_(user, ['WALI_KELAS']);
      return getStudentReport_(data, user);
    default:
      throw apiError_('NOT_FOUND', 'Aksi API tidak dikenal.');
  }
}

/* Jadwal KBM bersama: sumber data terpusat untuk Waka Kurikulum, guru, dan wali kelas. */

function getStudentPortalData_(user) {
  const student = getStudentRecordForAccount_(user);
  if (!student) throw apiError_('NOT_FOUND', 'Data siswa untuk akun ini belum tersedia. Pastikan username akun sama dengan NIS.');
  const classRow = getRows_('Kelas').find(function (item) { return String(item.classId) === String(student.classId); }) || {};
  const major = getRows_('Jurusan').find(function (item) { return String(item.jurusanId) === String(classRow.jurusanId); }) || {};
  const teacher = getRows_('Users').find(function (item) { return String(item.userId) === String(classRow.homeroomTeacherId); }) || {};
  const term = getActiveTerm_({});
  const subjects = getRows_('Mapel');
  const grades = getRows_('Nilai').filter(function (item) {
    return String(item.studentId) === String(student.studentId) &&
      String(item.academicYear || '') === term.academicYear &&
      String(item.semester || '').toUpperCase() === term.semester;
  }).map(function (item) {
    const subject = subjects.find(function (entry) { return String(entry.subjectId) === String(item.subjectId); }) || {};
    return {
      subject: subject.subjectName || subject.code || 'Mata Pelajaran',
      score: item.finalScore === '' || item.finalScore === null ? null : Number(item.finalScore),
      status: item.status || 'Dalam Proses',
      achievementDescription: item.achievementDescription || ''
    };
  });
  const assignments = getRows_('Pengampu').filter(function (item) {
    return String(item.classId) === String(student.classId) &&
      String(item.academicYear || '') === term.academicYear &&
      String(item.semester || '').toUpperCase() === term.semester;
  });
  const schedules = getRows_('JadwalKBM').filter(function (item) {
    return String(item.academicYear || '') === term.academicYear &&
      String(item.semester || '').toUpperCase() === term.semester &&
      assignments.some(function (assignment) { return String(assignment.assignmentId) === String(item.assignmentId); });
  }).map(function (item) {
    const assignment = assignments.find(function (entry) { return String(entry.assignmentId) === String(item.assignmentId); }) || {};
    const subject = subjects.find(function (entry) { return String(entry.subjectId) === String(assignment.subjectId); }) || {};
    const teacherRow = getRows_('Users').find(function (entry) { return String(entry.userId) === String(assignment.teacherId); }) || {};
    return {
      day: item.day, start: item.startTime, end: item.endTime,
      time: item.startTime + '–' + item.endTime, subject: subject.subjectName || subject.code || '',
      room: item.room || '', teacher: teacherRow.fullName || '', learningType: item.learningType || ''
    };
  });
  const announcements = getRows_('DataSIAKAD').filter(function (row) { return String(row.moduleKey) === 'wakakur.agenda'; })
    .map(parseSIAKADPayload_)
    .filter(function (item) { return !item.classId || String(item.classId) === String(student.classId); })
    .map(function (item) { return { id: item.id, category: item.category || 'Akademik', date: item.date || '', title: item.title || '', summary: item.description || '', detail: item.description || '' }; })
    .sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
  const financeRows = getRows_('DataSIAKAD').filter(function (row) { return String(row.moduleKey) === 'bendahara.finance'; }).map(parseSIAKADPayload_);
  const bills = financeRows.filter(function (item) { return item.recordType === 'bill' && String(item.nis || '') === String(student.nis || ''); });
  const payments = bills.map(function (bill) {
    const paid = Number(bill.paidAmount || 0);
    const total = Number(bill.amount || 0);
    const remaining = Math.max(0, total - paid);
    return {
      id: bill.id, name: bill.item || 'Tagihan', period: bill.period || '',
      dueDate: bill.dueDate || '', amount: total, paidAmount: paid,
      remainingAmount: remaining, status: remaining <= 0 ? 'Lunas' : paid > 0 ? 'Sebagian Dibayar' : 'Belum Dibayar'
    };
  });
  return {
    term: term,
    profile: {
      studentId: student.studentId, fullName: student.fullName, nis: student.nis, nisn: student.nisn,
      gender: student.gender, birthPlace: student.birthPlace, birthDate: student.birthDate,
      address: student.address, classId: student.classId,
      className: classRow.className || '', majorName: major.name || major.code || '',
      homeroomTeacherName: teacher.fullName || '', isActive: student.isActive !== false
    },
    grades: grades,
    schedules: schedules,
    announcements: announcements,
    payments: payments
  };
}

function getOperatorDapodikSnapshot_() {
  const term = getActiveTerm_({});
  const settings = getSettingsObject_();
  const students = getRows_('Siswa');
  const users = getRows_('Users');
  const classes = getRows_('Kelas');
  const majors = getRows_('Jurusan');
  const subjects = getRows_('Mapel');
  const assignments = getRows_('Pengampu').filter(function (row) {
    return String(row.academicYear || '') === term.academicYear &&
      String(row.semester || '').toUpperCase() === term.semester;
  });
  const schedules = getRows_('JadwalKBM').filter(function (row) {
    return String(row.academicYear || '') === term.academicYear &&
      String(row.semester || '').toUpperCase() === term.semester;
  });
  const usersById = Object.create(null);
  users.forEach(function (row) { usersById[String(row.userId)] = row; });
  const classesById = Object.create(null);
  classes.forEach(function (row) { classesById[String(row.classId)] = row; });
  const majorsById = Object.create(null);
  majors.forEach(function (row) { majorsById[String(row.jurusanId)] = row; });
  const subjectsById = Object.create(null);
  subjects.forEach(function (row) { subjectsById[String(row.subjectId)] = row; });
  const durationHours = function (start, end) {
    const from = String(start || '').split(':').map(Number);
    const to = String(end || '').split(':').map(Number);
    if (from.length < 2 || to.length < 2) return 0;
    const minutes = ((to[0] || 0) * 60 + (to[1] || 0)) - ((from[0] || 0) * 60 + (from[1] || 0));
    return minutes > 0 ? minutes / 60 : 0;
  };
  const staffTuMutations = getRows_('DataSIAKAD').filter(function (row) {
    return String(row.moduleKey) === 'stafftu.mutations';
  }).map(parseSIAKADPayload_);
  const placements = getRows_('DataSIAKAD').filter(function (row) {
    return String(row.moduleKey) === 'hubin.placements';
  }).map(parseSIAKADPayload_);
  const history = getRows_('DataSIAKAD').filter(function (row) {
    return String(row.moduleKey) === 'operator.dapodik.history';
  }).map(parseSIAKADPayload_);
  const school = [
    { id: 'school-name', field: 'Nama Sekolah', value: settings.schoolName || '', target: 'nama', status: settings.schoolName ? 'Terisi dari Pengaturan' : 'Belum diisi' },
    { id: 'school-npsn', field: 'NPSN', value: settings.schoolNpsn || settings.npsn || '', target: 'npsn', status: settings.schoolNpsn || settings.npsn ? 'Terisi dari Pengaturan' : 'Belum tersedia di Pengaturan' },
    { id: 'school-address', field: 'Alamat Sekolah', value: settings.schoolAddress || '', target: 'alamat_jalan', status: settings.schoolAddress ? 'Terisi dari Pengaturan' : 'Belum diisi' },
    { id: 'school-year', field: 'Tahun Ajaran Aktif', value: term.academicYear, target: 'semester_id', status: 'Terisi dari Pengaturan' }
  ];
  const studentRows = students.map(function (student) {
    const classRow = classesById[String(student.classId)] || {};
    return {
      id: student.studentId, studentId: student.studentId,
      nis: student.nis || '', nisn: student.nisn || '', fullName: student.fullName || '',
      gender: student.gender || '', classId: student.classId || '',
      className: classRow.className || '', source: 'Google Sheets · Siswa',
      status: student.nis && student.nisn && student.fullName && classRow.className ? 'Siap dipetakan' : 'Perlu dilengkapi'
    };
  });
  const staffRows = users.filter(function (row) {
    return toBoolean_(row.isActive) && normalizeRoleList_(row.roles).some(function (role) { return role !== 'SISWA'; });
  }).map(function (row) {
    const roles = normalizeRoleList_(row.roles);
    const isTeacher = roles.some(function (role) { return ['GURU_MAPEL', 'WALI_KELAS', 'GURU_BK'].indexOf(role) !== -1; });
    return {
      id: row.userId, userId: row.userId, fullName: row.fullName || '',
      username: row.username || '', identityNo: row.nip || row.nuptk || '',
      type: isTeacher ? 'Guru' : 'Tenaga Kependidikan',
      roles: roles.join(', '), status: (row.nip || row.nuptk) ? 'Identitas GTK terisi' : 'NIP/NUPTK belum tersedia di Users'
    };
  });
  const classRows = classes.map(function (classRow) {
    const major = majorsById[String(classRow.jurusanId)] || {};
    const homeroom = usersById[String(classRow.homeroomTeacherId)] || {};
    return {
      id: classRow.classId, classId: classRow.classId,
      className: classRow.className || '', grade: classRow.tingkat || '',
      major: major.code || major.name || '', academicYear: classRow.academicYear || '',
      homeroomTeacher: homeroom.fullName || '',
      dapodikCode: classRow.dapodikCode || '',
      status: classRow.className && classRow.homeroomTeacherId ? 'Data rombel tersedia' : 'Wali kelas atau nama rombel perlu dilengkapi'
    };
  });
  const learningRows = assignments.map(function (assignment) {
    const classRow = classesById[String(assignment.classId)] || {};
    const subject = subjectsById[String(assignment.subjectId)] || {};
    const teacher = usersById[String(assignment.teacherId)] || {};
    const hours = schedules.filter(function (item) { return String(item.assignmentId) === String(assignment.assignmentId); })
      .reduce(function (sum, item) { return sum + durationHours(item.startTime, item.endTime); }, 0);
    return {
      id: assignment.assignmentId, assignmentId: assignment.assignmentId,
      className: classRow.className || '', subject: subject.subjectName || '',
      teacher: teacher.fullName || '', hours: hours,
      academicYear: term.academicYear, semester: term.semester,
      status: classRow.className && subject.subjectName && teacher.fullName ? 'Penugasan aktif' : 'Perlu dilengkapi'
    };
  });
  const placementRows = placements.map(function (item) {
    const student = students.find(function (row) {
      return String(row.nis || '') === String(item.nis || '') ||
        String(row.studentId || '') === String(item.studentId || '');
    }) || {};
    const classRow = classesById[String(student.classId || item.classId || '')] || {};
    const major = majorsById[String(classRow.jurusanId || '')] || {};
    return {
      id: item.id || item.placementId || item.nis || makeId_(),
      nis: student.nis || item.nis || '',
      studentName: student.fullName || item.studentName || item.name || '',
      className: classRow.className || item.className || '',
      major: major.code || item.program || '',
      academicYear: item.academicYear || term.academicYear,
      status: item.status || 'Belum ditetapkan'
    };
  });
  const mutationRows = staffTuMutations.map(function (item) {
    return Object.assign({}, item, {
      id: item.id || item.mutationId || makeId_(),
      studentName: item.studentName || item.fullName || item.name || '',
      status: item.status || 'Menunggu'
    });
  });
  const periodikRows = students.map(function (student) {
    return {
      id: student.studentId, nis: student.nis || '', fullName: student.fullName || '',
      address: student.address || '', gender: student.gender || '',
      birthPlace: student.birthPlace || '', birthDate: student.birthDate || '',
      updatedAt: student.updatedAt || '',
      status: student.address ? 'Data tersedia pada master siswa' : 'Alamat belum diisi pada master siswa'
    };
  });
  return {
    term: term,
    sekolah: school,
    siswa: studentRows,
    ptk: staffRows,
    rombel: classRows,
    pembelajaran: learningRows,
    penempatan: placementRows,
    periodik: periodikRows,
    mutasi: mutationRows,
    validasi: [],
    riwayat: history
  };
}

function getKepalaSekolahDashboardSummary_() {
  const students = getRows_('Siswa');
  const users = getRows_('Users');
  const activeStudents = students.filter(function (row) {
    const status = String(row.status || '').toLowerCase();
    return row.isActive !== false && ['pindah', 'keluar', 'nonaktif', 'lulus'].indexOf(status) === -1;
  });
  const activeGtk = users.filter(function (row) {
    const roles = normalizeRoleList_(row.roles);
    return row.isActive !== false && roles.some(function (role) { return role !== 'SISWA'; });
  });
  const moduleRows = getRows_('DataSIAKAD');
  const parse = function (row) {
    try { return JSON.parse(String(row.payloadJson || '{}')); } catch (error) { return {}; }
  };
  const attendance = moduleRows.filter(function (row) { return String(row.moduleKey) === 'presensi.records'; }).map(parse);
  const now = new Date();
  const month = Utilities.formatDate(now, Session.getScriptTimeZone(), 'yyyy-MM');
  const monthAttendance = attendance.filter(function (row) { return String(row.date || row.timestamp || '').slice(0, 7) === month; });
  const validAttendance = monthAttendance.filter(function (row) { return !row.status || ['VALID', 'HADIR', 'TERVERIFIKASI', 'VALIDATED'].indexOf(String(row.status).toUpperCase()) !== -1; });
  const documents = moduleRows.filter(function (row) { return String(row.moduleKey) === 'kepalasekolah.documents'; }).map(parse);
  const pendingDocuments = documents.filter(function (row) { return String(row.status || '').toLowerCase().indexOf('menunggu') !== -1; }).length;
  const tasks = moduleRows.filter(function (row) { return String(row.moduleKey) === 'stafftu.tasks'; }).map(parse);
  const openTasks = tasks.filter(function (row) { return ['Selesai', 'Dibatalkan'].indexOf(String(row.status || '')) === -1; }).length;
  const agendas = moduleRows.filter(function (row) { return String(row.moduleKey) === 'wakakur.agenda'; }).map(parse);
  const upcomingAgendas = agendas.filter(function (row) { return String(row.date || '') >= Utilities.formatDate(now, Session.getScriptTimeZone(), 'yyyy-MM-dd'); }).length;
  return {
    period: month, activeStudents: activeStudents.length, activeGtk: activeGtk.length,
    attendanceRecords: validAttendance.length, totalAttendanceRecords: monthAttendance.length,
    pendingDocuments: pendingDocuments, openTasks: openTasks, upcomingAgendas: upcomingAgendas
  };
}

function listWakaReportProgress_() {
  const term = getActiveTerm_({});
  const classes = getRows_('Kelas').filter(function (row) { return String(row.academicYear || '').trim() === term.academicYear && row.isActive !== false; });
  const assignments = getRows_('Pengampu').filter(function (row) {
    return String(row.academicYear || '').trim() === term.academicYear && String(row.semester || '').trim().toUpperCase() === term.semester;
  });
  const grades = getRows_('Nilai').filter(function (row) {
    return String(row.academicYear || '').trim() === term.academicYear && String(row.semester || '').trim().toUpperCase() === term.semester;
  });
  const users = getRows_('Users');
  const byClass = Object.create(null);
  assignments.forEach(function (assignment) {
    const key = String(assignment.classId || '');
    if (!key) return;
    if (!byClass[key]) byClass[key] = { subjectIds: Object.create(null), assignments: [] };
    byClass[key].subjectIds[String(assignment.subjectId || '')] = true;
    byClass[key].assignments.push(assignment);
  });
  return {
    term: term,
    records: classes.map(function (classRow) {
      const grouped = byClass[String(classRow.classId)] || { subjectIds: {}, assignments: [] };
      const classGrades = grades.filter(function (grade) { return String(grade.classId) === String(classRow.classId); });
      const uniqueInput = Object.create(null);
      classGrades.forEach(function (grade) {
        const key = String(grade.subjectId || '');
        if (!key) return;
        uniqueInput[key] = grade;
      });
      const input = Object.keys(uniqueInput).length;
      const finalCount = Object.keys(uniqueInput).filter(function (key) {
        return String(uniqueInput[key].status || '').toUpperCase() === 'FINAL' || Boolean(uniqueInput[key].finalizedAt);
      }).length;
      const total = Object.keys(grouped.subjectIds).length;
      const latest = classGrades.reduce(function (value, grade) {
        const candidate = String(grade.updatedAt || grade.finalizedAt || '');
        return candidate > value ? candidate : value;
      }, '');
      const homeroom = users.find(function (item) { return String(item.userId) === String(classRow.homeroomTeacherId || ''); });
      return {
        id: classRow.classId, classId: classRow.classId, className: classRow.className,
        subjectCount: total, input: input, draft: Math.max(0, input - finalCount), final: finalCount,
        teacher: homeroom ? homeroom.fullName : '', lastUpdate: latest
      };
    })
  };
}

function listTeachingSchedules_(data, user) {
  const term = getActiveTerm_(data || {});
  const roles = normalizeRoleList_(user.roles);
  let rows = getRows_('JadwalKBM').filter(function (row) {
    return String(row.academicYear || '').trim() === term.academicYear && String(row.semester || '').trim().toUpperCase() === term.semester;
  });
  const canViewAll = ['ADMIN', 'KEPALA_SEKOLAH', 'WAKA_KURIKULUM'].some(function (role) {
    return roles.indexOf(role) !== -1;
  });
  if (!canViewAll) {
    const allowedAssignments = Object.create(null);
    const assignmentsForTerm = getRows_('Pengampu').filter(function (item) {
      return String(item.academicYear || '').trim() === term.academicYear && String(item.semester || '').trim().toUpperCase() === term.semester;
    });
    if (roles.indexOf('GURU_MAPEL') !== -1) {
      // Gunakan sumber penugasan yang sama dengan modul Guru Mapel agar
      // filter jadwal konsisten dengan validasi assignment pada input nilai.
      const teacherAssignments = getTeacherAssignments_(data || {}, user).assignments;
      teacherAssignments.forEach(function (item) {
        allowedAssignments[String(item.assignmentId)] = true;
      });
    }
    if (roles.indexOf('WALI_KELAS') !== -1) {
      const ownClasses = getHomeroomClassRecords_(user).map(function (item) { return String(item.classId); });
      assignmentsForTerm.filter(function (item) {
        return ownClasses.indexOf(String(item.classId)) !== -1;
      }).forEach(function (item) { allowedAssignments[String(item.assignmentId)] = true; });
    }
    rows = rows.filter(function (row) { return Boolean(allowedAssignments[String(row.assignmentId)]); });
  }
  const assignments = getRows_('Pengampu');
  const classes = getRows_('Kelas');
  const subjects = getRows_('Mapel');
  const users = getRows_('Users');
  const assignmentCatalog = canViewAll ? assignments.filter(function (item) {
    return String(item.academicYear || '').trim() === term.academicYear && String(item.semester || '').trim().toUpperCase() === term.semester;
  }).map(function (item) {
    const classRecord = classes.find(function (entry) { return String(entry.classId) === String(item.classId); });
    const subject = subjects.find(function (entry) { return String(entry.subjectId) === String(item.subjectId); });
    const teacher = users.find(function (entry) { return String(entry.userId) === String(item.teacherId); });
    return {
      assignmentId: item.assignmentId, classId: item.classId, className: classRecord ? classRecord.className : '',
      subjectId: item.subjectId, subjectName: subject ? subject.subjectName : '',
      teacherId: item.teacherId, teacherName: teacher ? teacher.fullName : ''
    };
  }) : [];
  return {
    term: term,
    assignments: assignmentCatalog,
    schedules: rows.map(function (row) {
      const assignment = assignments.find(function (item) { return String(item.assignmentId) === String(row.assignmentId); });
      const classRecord = assignment && classes.find(function (item) { return String(item.classId) === String(assignment.classId); });
      const subject = assignment && subjects.find(function (item) { return String(item.subjectId) === String(assignment.subjectId); });
      const teacher = assignment && users.find(function (item) { return String(item.userId) === String(assignment.teacherId); });
      return {
        scheduleId: row.scheduleId, assignmentId: row.assignmentId, day: row.day,
        startTime: row.startTime, endTime: row.endTime, room: row.room, learningType: row.learningType,
        classId: assignment ? assignment.classId : '', className: classRecord ? classRecord.className : '',
        subjectId: assignment ? assignment.subjectId : '', subjectName: subject ? subject.subjectName : '',
        teacherId: assignment ? assignment.teacherId : '', teacherName: teacher ? teacher.fullName : ''
      };
    })
  };
}

function saveTeachingSchedule_(data, user) {
  const input = data.record || {};
  const scheduleId = String(data.scheduleId || '').trim();
  const day = requiredString_(input.day, 'Hari', 12);
  const startTime = requiredString_(input.startTime, 'Jam mulai', 5);
  const endTime = requiredString_(input.endTime, 'Jam selesai', 5);
  const room = requiredString_(input.room, 'Ruang/bengkel', 80);
  const learningType = requiredString_(input.learningType, 'Jenis pembelajaran', 20);
  const assignmentId = requiredString_(input.assignmentId, 'Penugasan guru', 80);
  const validDays = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const validTypes = ['Teori', 'Praktik'];
  if (validDays.indexOf(day) === -1 || validTypes.indexOf(learningType) === -1 ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime)) {
    throw apiError_('VALIDATION_ERROR', 'Hari, jam, atau jenis pembelajaran tidak valid.');
  }
  const start = Number(startTime.slice(0, 2)) * 60 + Number(startTime.slice(3));
  const end = Number(endTime.slice(0, 2)) * 60 + Number(endTime.slice(3));
  if (end <= start) throw apiError_('VALIDATION_ERROR', 'Jam selesai harus lebih besar daripada jam mulai.');
  const term = getActiveTerm_(data);
  return withWriteLock_(function () {
    const assignment = findByField_('Pengampu', 'assignmentId', assignmentId, false);
    if (!assignment || String(assignment.academicYear || '').trim() !== term.academicYear || String(assignment.semester || '').trim().toUpperCase() !== term.semester) {
      throw apiError_('INVALID_ASSIGNMENT', 'Penugasan guru tidak ditemukan pada tahun ajaran dan semester aktif.');
    }
    const existing = scheduleId ? findById_('JadwalKBM', scheduleId) : null;
    if (scheduleId && !existing) throw apiError_('NOT_FOUND', 'Jadwal tidak ditemukan.');
    const allAssignments = getRows_('Pengampu');
    const rows = getRows_('JadwalKBM');
    const conflict = rows.find(function (row) {
      if (String(row.scheduleId) === scheduleId || row.day !== day ||
          String(row.academicYear) !== term.academicYear || String(row.semester) !== term.semester) return false;
      const other = allAssignments.find(function (item) { return String(item.assignmentId) === String(row.assignmentId); });
      if (!other) return false;
      const otherStart = Number(String(row.startTime).slice(0, 2)) * 60 + Number(String(row.startTime).slice(3));
      const otherEnd = Number(String(row.endTime).slice(0, 2)) * 60 + Number(String(row.endTime).slice(3));
      if (start >= otherEnd || end <= otherStart) return false;
      return String(other.teacherId) === String(assignment.teacherId) ||
        String(other.classId) === String(assignment.classId) || String(row.room).toLowerCase() === room.toLowerCase();
    });
    if (conflict) throw apiError_('SCHEDULE_CONFLICT', 'Jadwal bentrok pada guru, kelas, atau ruang yang sama.');
    const now = nowIso_();
    const record = {
      scheduleId: scheduleId || makeId_(), assignmentId: assignmentId, day: day,
      startTime: startTime, endTime: endTime, room: room, learningType: learningType,
      academicYear: term.academicYear, semester: term.semester,
      createdAt: existing ? existing.createdAt : now, updatedAt: now,
      createdBy: existing ? existing.createdBy : user.userId
    };
    if (existing) writeRecord_('JadwalKBM', existing._rowNumber, record);
    else appendRecords_('JadwalKBM', [record]);
    addLog_(user, existing ? 'UPDATE' : 'CREATE', 'JadwalKBM', record.scheduleId, { assignmentId: assignmentId });
    return { schedule: record };
  });
}

function deleteTeachingSchedule_(data, user) {
  const scheduleId = requiredString_(data.scheduleId, 'ID jadwal', 80);
  return withWriteLock_(function () {
    const existing = findById_('JadwalKBM', scheduleId);
    if (!existing) throw apiError_('NOT_FOUND', 'Jadwal tidak ditemukan.');
    deleteRecord_('JadwalKBM', existing._rowNumber);
    addLog_(user, 'DELETE', 'JadwalKBM', scheduleId, {});
    return { deleted: true, scheduleId: scheduleId };
  });
}

/* Autentikasi, sesi, dan otorisasi                                            */

/**
 * Tahap 1 login: kirim salt + nonce acak. Password dan hash tidak pernah dikirim.
 * PBKDF2 dikerjakan browser melalui Web Crypto, bukan oleh waktu eksekusi Apps Script.
 */
function createLoginChallenge_(data) {
  const username = String(data.username || '').trim().toLowerCase();
  if (!username || username.length > 60) {
    throw apiError_('INVALID_CREDENTIALS', 'Username atau password salah.');
  }
  assertLoginNotLocked_(username);

  const user = findUniqueUserByField_('username', username, true);
  if (!user || !toBoolean_(user.isActive)) {
    throw apiError_('INVALID_CREDENTIALS', 'Username atau password salah.');
  }

  const parts = String(user.passwordAlgorithm || '').split('$');
  const iterations = Number(parts[1]);
  if (parts.length !== 3 || ['PBKDF2-HMAC-SHA256', 'SCRAM-PBKDF2-HMAC-SHA256'].indexOf(parts[0]) === -1 ||
      !Number.isInteger(iterations) || iterations < 10000 || iterations > 1000000 ||
      parts[2] !== '32' || !/^[0-9a-f]{32}$/i.test(String(user.passwordSalt || ''))) {
    throw apiError_('AUTH_CONFIG_ERROR', 'Konfigurasi autentikasi akun tidak valid. Hubungi administrator.');
  }

  const challengeId = randomToken_();
  const nonce = randomHex_(32);
  const cacheKey = loginChallengeCacheKey_(challengeId);
  CacheService.getScriptCache().put(cacheKey, JSON.stringify({
    userId: String(user.userId),
    username: username,
    nonce: nonce,
    salt: String(user.passwordSalt),
    iterations: iterations,
    issuedAt: Date.now()
  }), 120);

  return {
    challengeId: challengeId,
    nonce: nonce,
    salt: String(user.passwordSalt),
    iterations: iterations,
    algorithm: 'SCRAM-PBKDF2-HMAC-SHA256'
  };
}

/**
 * Tahap 2 login: browser mengirim SCRAM-style client proof yang terikat pada nonce.
 * Server merekonstruksi ClientKey dan membandingkan StoredKey; tidak menjalankan PBKDF2.
 */
function loginWithProof_(data) {
  const challengeId = String(data.challengeId || '');
  const proof = String(data.proof || '');
  if (challengeId.length < 40 || challengeId.length > 100 || !/^[A-Za-z0-9+/]{43}=$/.test(proof)) {
    throw apiError_('INVALID_CREDENTIALS', 'Username atau password salah.');
  }

  const cache = CacheService.getScriptCache();
  const key = loginChallengeCacheKey_(challengeId);
  const raw = cache.get(key);
  if (!raw) throw apiError_('CHALLENGE_EXPIRED', 'Permintaan login kedaluwarsa. Silakan coba masuk kembali.');
  cache.remove(key); // setiap challenge hanya boleh dipakai sekali

  let challenge;
  try {
    challenge = JSON.parse(raw);
  } catch (error) {
    throw apiError_('INVALID_CREDENTIALS', 'Username atau password salah.');
  }

  const username = String(challenge.username || '');
  assertLoginNotLocked_(username);
  const user = findUniqueUserByField_('username', username, true);
  if (!user || !toBoolean_(user.isActive) || String(user.userId) !== String(challenge.userId)) {
    recordLoginFailure_(username);
    throw apiError_('INVALID_CREDENTIALS', 'Username atau password salah.');
  }

  // Batalkan challenge bila password/salt akun berubah setelah challenge diterbitkan.
  const parts = String(user.passwordAlgorithm || '').split('$');
  const iterations = Number(parts[1]);
  const isLegacy = parts[0] === 'PBKDF2-HMAC-SHA256';
  const isScram = parts[0] === 'SCRAM-PBKDF2-HMAC-SHA256';
  if ((!isLegacy && !isScram) || !Number.isInteger(iterations) ||
      iterations < 10000 || iterations > 1000000 || iterations !== Number(challenge.iterations) ||
      String(user.passwordSalt) !== String(challenge.salt)) {
    throw apiError_('CHALLENGE_EXPIRED', 'Data login berubah. Silakan coba masuk kembali.');
  }

  // Untuk akun lama, ubah salted-password menjadi StoredKey di memori sebelum verifikasi.
  // Akun SCRAM baru sudah menyimpan StoredKey, bukan salted-password yang bisa dipakai ulang.
  let storedKeyBytes;
  if (isLegacy) {
    const legacySaltedPassword = Utilities.base64Decode(String(user.passwordHash || ''));
    const legacyClientKey = Utilities.computeHmacSha256Signature(
      Utilities.newBlob('Client Key', 'text/plain').getBytes(),
      legacySaltedPassword
    );
    storedKeyBytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, legacyClientKey);
  } else {
    storedKeyBytes = Utilities.base64Decode(String(user.passwordHash || ''));
  }

  const authMessage = challengeId + '|' + String(challenge.nonce) + '|' + username;
  const serverSignature = Utilities.computeHmacSha256Signature(
    Utilities.newBlob(authMessage, 'text/plain').getBytes(),
    storedKeyBytes
  );
  const clientProof = Utilities.base64Decode(proof);
  if (clientProof.length !== 32 || serverSignature.length !== 32) {
    recordLoginFailure_(username);
    throw apiError_('INVALID_CREDENTIALS', 'Username atau password salah.');
  }
  const recoveredClientKey = clientProof.map(function (byte, index) {
    return byte ^ serverSignature[index];
  });
  const recoveredStoredKey = Utilities.base64Encode(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, recoveredClientKey)
  );
  const expectedStoredKey = Utilities.base64Encode(storedKeyBytes);
  if (!constantTimeEquals_(recoveredStoredKey, expectedStoredKey)) {
    recordLoginFailure_(username);
    throw apiError_('INVALID_CREDENTIALS', 'Username atau password salah.');
  }

  let effectiveUser = user;
  if (isLegacy) {
    effectiveUser = withWriteLock_(function () {
      const currentMatches = getRows_('Users').filter(function (row) {
        return String(row.userId) === String(user.userId);
      });
      if (currentMatches.length > 1) throw apiError_('DATA_INCONSISTENT', 'ID pengguna terduplikasi. Migrasi kredensial login dibatalkan.');
      const current = currentMatches[0] || null;
      if (!current) throw apiError_('UNAUTHENTICATED', 'Akun tidak aktif atau tidak ditemukan.');
      if (String(current.passwordHash) === String(user.passwordHash) &&
          String(current.passwordAlgorithm) === String(user.passwordAlgorithm)) {
        const next = Object.assign({}, current, {
          passwordHash: expectedStoredKey,
          passwordAlgorithm: 'SCRAM-PBKDF2-HMAC-SHA256$' + iterations + '$32',
          updatedAt: nowIso_()
        });
        writeRecord_('Users', current._rowNumber, next);
        invalidateReferenceCache_('Users');
        return next;
      }
      if (String(current.passwordHash) === expectedStoredKey &&
          String(current.passwordAlgorithm || '').indexOf('SCRAM-PBKDF2-HMAC-SHA256$') === 0) {
        return current; // login paralel sudah menyelesaikan migrasi
      }
      throw apiError_('CHALLENGE_EXPIRED', 'Password akun berubah. Silakan coba masuk kembali.');
    });
  }
  cache.remove(loginFailureCacheKey_(username));
  return createLoginSession_(effectiveUser);
}

function loginChallengeCacheKey_(challengeId) {
  return 'auth:challenge:' + sha256Base64_(challengeId);
}

function loginFailureCacheKey_(username) {
  return 'auth:failures:' + sha256Base64_(String(username || '').toLowerCase());
}

function assertLoginNotLocked_(username) {
  const raw = CacheService.getScriptCache().get(loginFailureCacheKey_(username));
  if (!raw) return;
  let state = {};
  try { state = JSON.parse(raw); } catch (error) { state = {}; }
  const lockUntil = Number(state.lockUntil || 0);
  if (lockUntil > Date.now()) {
    const seconds = Math.ceil((lockUntil - Date.now()) / 1000);
    throw apiError_('LOGIN_LOCKED', 'Terlalu banyak percobaan login. Coba kembali dalam ' + seconds + ' detik.');
  }
}

function recordLoginFailure_(username) {
  const cache = CacheService.getScriptCache();
  const key = loginFailureCacheKey_(username);
  let state = {};
  try { state = JSON.parse(cache.get(key) || '{}'); } catch (error) { state = {}; }
  const now = Date.now();
  const attempts = Number(state.failedAttempts || 0) + 1;
  const next = attempts >= 5
    ? { failedAttempts: 0, lockUntil: now + (15 * 60 * 1000) }
    : { failedAttempts: attempts, lockUntil: 0 };
  cache.put(key, JSON.stringify(next), 900);
}

function createLoginSession_(user) {
  const token = randomToken_();
  const session = {
    userId: user.userId,
    userUpdatedAt: String(user.updatedAt || ''),
    issuedAt: Date.now(),
    expiresAt: Date.now() + (APP.SESSION_TTL_SECONDS * 1000)
  };
  CacheService.getScriptCache().put(sessionCacheKey_(token), JSON.stringify(session), APP.SESSION_TTL_SECONDS);
  return { token: token, expiresIn: APP.SESSION_TTL_SECONDS, user: publicUser_(user) };
}

function authenticate_(token) {
  if (typeof token !== 'string' || token.length < 40 || token.length > 200) {
    throw apiError_('UNAUTHENTICATED', 'Sesi tidak valid. Silakan masuk kembali.');
  }
  const cache = CacheService.getScriptCache();
  const raw = cache.get(sessionCacheKey_(token));
  if (!raw) throw apiError_('SESSION_EXPIRED', 'Sesi berakhir atau tidak ditemukan. Silakan masuk kembali.');
  let session;
  try {
    session = JSON.parse(raw);
  } catch (error) {
    cache.remove(sessionCacheKey_(token));
    throw apiError_('SESSION_EXPIRED', 'Sesi tidak valid. Silakan masuk kembali.');
  }
  if (!session.expiresAt || Date.now() > Number(session.expiresAt)) {
    cache.remove(sessionCacheKey_(token));
    throw apiError_('SESSION_EXPIRED', 'Sesi berakhir. Silakan masuk kembali.');
  }
  const user = findUniqueUserByField_('userId', session.userId, false);
  if (!user || !toBoolean_(user.isActive)) {
    cache.remove(sessionCacheKey_(token));
    throw apiError_('UNAUTHENTICATED', 'Akun tidak aktif atau tidak ditemukan.');
  }
  if (!session.userUpdatedAt || String(session.userUpdatedAt) !== String(user.updatedAt || '')) {
    cache.remove(sessionCacheKey_(token));
    throw apiError_('SESSION_REVOKED', 'Data akun atau password telah berubah. Silakan login kembali.');
  }

  if (session.isSwitchedAccess) {
    const adminUser = findUniqueUserByField_('userId', session.actingAdminUserId, false);
    if (!adminUser || !toBoolean_(adminUser.isActive) || parseJsonArray_(adminUser.roles).indexOf('ADMIN') === -1 ||
        String(session.actingAdminUpdatedAt || '') !== String(adminUser.updatedAt || '')) {
      cache.remove(sessionCacheKey_(token));
      throw apiError_('UNAUTHENTICATED', 'Sesi Tukar Akses dibatalkan karena akun Admin asal tidak aktif atau berubah. Silakan login kembali.');
    }
    const effectiveUser = Object.assign({}, user, {
      _isSwitchedAccess: true,
      _actingAdminUserId: adminUser.userId,
      _actingAdminName: adminUser.fullName,
      _switchExpiresAt: session.expiresAt,
      _session: session
    });
    const remainingSeconds = Math.max(1, Math.ceil((Number(session.expiresAt) - Date.now()) / 1000));
    cache.put(sessionCacheKey_(token), JSON.stringify(session), remainingSeconds);
    return effectiveUser;
  }

  // Sesi normal diperpanjang bergulir hingga 6 jam sejak aktivitas terakhir.
  session.expiresAt = Date.now() + (APP.SESSION_TTL_SECONDS * 1000);
  cache.put(sessionCacheKey_(token), JSON.stringify(session), APP.SESSION_TTL_SECONDS);
  return Object.assign({}, user, { _session: session });
}

function logout_(token) {
  CacheService.getScriptCache().remove(sessionCacheKey_(token));
}

function createPasswordChangeChallenge_(user) {
  if (user._isSwitchedAccess) throw apiError_('FORBIDDEN', 'Perubahan password tidak tersedia selama Tukar Akses.');
  const challengeId = randomToken_(), nonce = randomHex_(32), newIterations = getPasswordIterations_();
  const currentIterations = Number(String(user.passwordAlgorithm || '').split('$')[1]);
  if (!Number.isInteger(currentIterations) || currentIterations < 10000 || currentIterations > 1000000) throw apiError_('AUTH_CONFIG_ERROR', 'Konfigurasi password akun tidak valid.');
  CacheService.getScriptCache().put('password-change:' + sha256Base64_(challengeId), JSON.stringify({ userId: String(user.userId), username: String(user.username).toLowerCase(), nonce: nonce, salt: String(user.passwordSalt || ''), iterations: currentIterations }), 120);
  return { challengeId: challengeId, nonce: nonce, username: String(user.username).toLowerCase(), salt: String(user.passwordSalt || ''), iterations: currentIterations, newIterations: newIterations };
}

function changeOwnPasswordWithProof_(data, user) {
  if (user._isSwitchedAccess) throw apiError_('FORBIDDEN', 'Perubahan password tidak tersedia selama Tukar Akses.');
  const challengeId = String(data.challengeId || ''), proof = String(data.currentProof || ''), newSalt = String(data.newSalt || ''), newStoredKey = String(data.newStoredKey || ''), newIterations = Number(data.newIterations);
  if (challengeId.length < 40 || challengeId.length > 100 || !/^[A-Za-z0-9+/]{43}=$/.test(proof) || !/^[0-9a-f]{32}$/i.test(newSalt) || !/^[A-Za-z0-9+/]{43}=$/.test(newStoredKey) || newIterations !== getPasswordIterations_()) throw apiError_('VALIDATION_ERROR', 'Data perubahan password tidak valid.');
  const cache = CacheService.getScriptCache(), cacheKey = 'password-change:' + sha256Base64_(challengeId), raw = cache.get(cacheKey);
  if (!raw) throw apiError_('CHALLENGE_EXPIRED', 'Permintaan perubahan password kedaluwarsa. Silakan coba kembali.');
  cache.remove(cacheKey);
  let challenge; try { challenge = JSON.parse(raw); } catch (error) { throw apiError_('INVALID_CREDENTIALS', 'Password saat ini salah.'); }
  if (String(challenge.userId) !== String(user.userId) || String(challenge.username) !== String(user.username).toLowerCase() || String(challenge.salt) !== String(user.passwordSalt) || Number(challenge.iterations) !== Number(String(user.passwordAlgorithm || '').split('$')[1])) throw apiError_('CHALLENGE_EXPIRED', 'Data akun berubah. Silakan coba kembali.');
  const parts = String(user.passwordAlgorithm || '').split('$'), isLegacy = parts[0] === 'PBKDF2-HMAC-SHA256', isScram = parts[0] === 'SCRAM-PBKDF2-HMAC-SHA256';
  if ((!isLegacy && !isScram) || Number(parts[1]) !== Number(challenge.iterations)) throw apiError_('AUTH_CONFIG_ERROR', 'Konfigurasi password akun tidak valid.');
  let storedKeyBytes;
  if (isLegacy) { const saltedPassword = Utilities.base64Decode(String(user.passwordHash || '')); const clientKey = Utilities.computeHmacSha256Signature(Utilities.newBlob('Client Key', 'text/plain').getBytes(), saltedPassword); storedKeyBytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, clientKey); }
  else storedKeyBytes = Utilities.base64Decode(String(user.passwordHash || ''));
  const authMessage = challengeId + '|' + String(challenge.nonce) + '|' + String(challenge.username);
  const serverSignature = Utilities.computeHmacSha256Signature(Utilities.newBlob(authMessage, 'text/plain').getBytes(), storedKeyBytes), clientProof = Utilities.base64Decode(proof);
  if (clientProof.length !== 32 || serverSignature.length !== 32) throw apiError_('INVALID_CREDENTIALS', 'Password saat ini salah.');
  const recoveredClientKey = clientProof.map(function (byte, index) { return byte ^ serverSignature[index]; });
  const recoveredStoredKey = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, recoveredClientKey));
  if (!constantTimeEquals_(recoveredStoredKey, Utilities.base64Encode(storedKeyBytes))) throw apiError_('INVALID_CREDENTIALS', 'Password saat ini salah.');
  return withWriteLock_(function () {
    const currentMatches = getRows_('Users').filter(function (row) { return String(row.userId) === String(user.userId); });
    if (currentMatches.length > 1) throw apiError_('DATA_INCONSISTENT', 'userId akun terduplikasi. Perubahan password dibatalkan.');
    const current = currentMatches[0] || null;
    if (!current || !toBoolean_(current.isActive) || String(current.passwordSalt) !== String(user.passwordSalt) || String(current.passwordHash) !== String(user.passwordHash)) throw apiError_('CONFLICT', 'Data akun berubah. Muat ulang halaman dan coba kembali.');
    const next = Object.assign({}, current, { passwordSalt: newSalt, passwordHash: newStoredKey, passwordAlgorithm: 'SCRAM-PBKDF2-HMAC-SHA256$' + newIterations + '$32', mustChangePassword: false, updatedAt: nowIso_() });
    writeRecord_('Users', current._rowNumber, next); invalidateReferenceCache_('Users');
    try { addLog_(user, 'CHANGE_PASSWORD', 'Users', user.userId, {}); }
    catch (auditError) { invalidateReferenceCache_('Users'); rollbackSingleRecordAfterAuditFailure_('Users', 'userId', next, current, auditError, 'Perubahan password'); }
    return { changed: true };
  });
}

function sessionCacheKey_(token) {
  return 'session:' + sha256Base64_(token);
}

function normalizeRoleCode_(role) {
  const code = String(role || '').trim().toUpperCase();
  // Kompatibilitas data lama: akun yang sebelumnya memakai role gabungan tetap menjadi Kaprog.
  return code === 'WAKA_HUMASTRI_KAPROG' ? 'KAPROG' : code;
}

function normalizeRoleList_(roles) {
  const source = Array.isArray(roles) ? roles : parseJsonArray_(roles);
  // Role lama yang sudah dihapus tidak dikirim lagi sebagai hak akses aktif.
  return Array.from(new Set(source.map(normalizeRoleCode_).filter(function (role) {
    return Boolean(role) && APP.ROLES.indexOf(role) !== -1;
  })));
}

function requireRole_(user, allowedRoles) {
  const roles = normalizeRoleList_(user.roles);
  const permitted = allowedRoles.some(function (role) { return roles.indexOf(normalizeRoleCode_(role)) !== -1; });
  if (!permitted) throw apiError_('FORBIDDEN', 'Akun tidak memiliki hak untuk menjalankan aksi ini.');
}

/**
 * Otorisasi cakupan data Kaprog.
 * Endpoint yang membaca/menulis data per jurusan wajib memanggil helper ini,
 * atau requireKaprogClassAccess_ bila konteksnya berdasarkan classId.
 */
function requireKaprogJurusanAccess_(user, jurusanId) {
  const roles = normalizeRoleList_(user && user.roles);
  const id = String(jurusanId || '').trim();
  if (!id) throw apiError_('VALIDATION_ERROR', 'Program Keahlian wajib ditentukan.');
  const major = findByIdCached_('Jurusan', id);
  if (!major || !toBoolean_(major.isActive)) throw apiError_('NOT_FOUND', 'Program Keahlian tidak ditemukan atau tidak aktif.');
  if (roles.indexOf('ADMIN') !== -1) return major;
  if (roles.indexOf('KAPROG') === -1) throw apiError_('FORBIDDEN', 'Akun tidak memiliki role Kaprog.');
  const assignedIds = parseJsonArray_(user.jurusanIds).map(function (value) { return String(value); });
  if (assignedIds.indexOf(id) === -1) {
    throw apiError_('FORBIDDEN', 'Akses Kaprog hanya berlaku untuk Program Keahlian yang ditetapkan Admin.');
  }
  return major;
}

function requireKaprogClassAccess_(user, classId) {
  const classRecord = findByIdCached_('Kelas', String(classId || '').trim());
  if (!classRecord || !toBoolean_(classRecord.isActive)) throw apiError_('NOT_FOUND', 'Kelas tidak ditemukan atau tidak aktif.');
  requireKaprogJurusanAccess_(user, classRecord.jurusanId);
  return classRecord;
}

function normalizeProfileGender_(value) {
  const normalized = String(value === null || value === undefined ? '' : value).trim().toUpperCase();
  if (!normalized) return '';
  if (['L', 'LAKI-LAKI', 'LAKI LAKI', 'MALE', 'M'].indexOf(normalized) !== -1) return 'L';
  if (['P', 'PEREMPUAN', 'FEMALE', 'F'].indexOf(normalized) !== -1) return 'P';
  throw apiError_('VALIDATION_ERROR', 'Jenis kelamin harus Laki-laki atau Perempuan.');
}

function publicUser_(user) {
  const roles = normalizeRoleList_(user.roles);
  const jurusanIds = parseJsonArray_(user.jurusanIds);
  const jurusanRows = roles.indexOf('KAPROG') !== -1 && jurusanIds.length
    ? getReferenceRows_('Jurusan')
    : [];
  const jurusanCodes = jurusanRows
    .filter(function (major) { return jurusanIds.indexOf(String(major.jurusanId)) !== -1 && toBoolean_(major.isActive); })
    .map(function (major) { return String(major.code || '').trim().toUpperCase(); })
    .filter(Boolean);
  return {
    userId: user.userId,
    username: user.username,
    fullName: user.fullName,
    gender: normalizeProfileGender_(user.gender),
    roles: roles,
    jurusanIds: jurusanIds,
    jurusanCodes: jurusanCodes,
    isActive: toBoolean_(user.isActive),
    mustChangePassword: toBoolean_(user.mustChangePassword),
    isSwitchedAccess: Boolean(user._isSwitchedAccess),
    actingAdminName: user._isSwitchedAccess ? String(user._actingAdminName || '') : '',
    switchExpiresAt: user._isSwitchedAccess ? Number(user._switchExpiresAt || 0) : null
  };
}

/**
 * Konfigurasi kode verifikasi Tukar Akses.
 * Isi Script Property ADMIN_SWITCH_TOKEN_SETUP dengan kode angka 6 digit,
 * jalankan fungsi ini sekali dari editor, lalu property plaintext dihapus.
 * Hanya hash + salt + parameter yang tersimpan setelah fungsi selesai.
 */
function configureAdminSwitchTokenFromProperties() {
  const properties = PropertiesService.getScriptProperties();
  const accessToken = String(properties.getProperty('ADMIN_SWITCH_TOKEN_SETUP') || '');
  if (!/^\d{6}$/.test(accessToken)) {
    throw new Error('ADMIN_SWITCH_TOKEN_SETUP wajib berisi kode angka tepat 6 digit.');
  }
  const salt = randomHex_(16);
  // Kode verifikasi 6 digit diverifikasi server-side, dibatasi 5 percobaan salah / 15 menit,
  // dan tidak pernah disimpan dalam bentuk plaintext.
  const iterations = 10000;
  const hash = hashPassword_(accessToken, salt, iterations);
  properties.setProperties({
    ADMIN_SWITCH_PIN_SALT: salt,
    ADMIN_SWITCH_PIN_HASH: hash,
    ADMIN_SWITCH_PIN_ITERATIONS: String(iterations)
  });
  properties.deleteProperty('ADMIN_SWITCH_TOKEN_SETUP');
  properties.deleteProperty('ADMIN_SWITCH_PIN_SETUP');
  properties.deleteProperty('ADMIN_SWITCH_PIN_FAILURES');
  console.log('Kode verifikasi Tukar Akses berhasil disimpan sebagai hash + salt. Kode plaintext telah dihapus.');
  return { configured: true };
}

// Alias untuk kompatibilitas jika fungsi konfigurasi lama masih tersimpan di daftar Run.
function configureAdminSwitchPinFromProperties() {
  return configureAdminSwitchTokenFromProperties();
}

function verifyAdminSwitchPin_(pin, adminUserId) {
  const properties = PropertiesService.getScriptProperties();
  const salt = String(properties.getProperty('ADMIN_SWITCH_PIN_SALT') || '');
  const expectedHash = String(properties.getProperty('ADMIN_SWITCH_PIN_HASH') || '');
  const iterations = Number(properties.getProperty('ADMIN_SWITCH_PIN_ITERATIONS') || 0);
  if (!salt || !expectedHash || !Number.isInteger(iterations) || iterations < 10000 || iterations > 1000000) {
    throw apiError_('TOKEN_NOT_CONFIGURED', 'Kode verifikasi Tukar Akses belum dikonfigurasi di Apps Script.');
  }

  const now = Date.now();
  const failureKey = 'ADMIN_SWITCH_PIN_FAILURES_' + String(adminUserId);
  let state = {};
  try { state = JSON.parse(properties.getProperty(failureKey) || '{}'); } catch (error) { state = {}; }
  if (Number(state.lockUntil || 0) > now) {
    const waitSeconds = Math.ceil((Number(state.lockUntil) - now) / 1000);
    throw apiError_('TOKEN_LOCKED', 'Terlalu banyak kode verifikasi yang salah. Coba kembali dalam ' + waitSeconds + ' detik.');
  }

  const verifyStartedAt = Date.now();
  const suppliedToken = String(pin || '');
  const validFormat = /^\d{6}$/.test(suppliedToken);
  const actualHash = validFormat ? hashPassword_(suppliedToken, salt, iterations) : '';
  const tokenVerifyMs = Date.now() - verifyStartedAt;
  console.log('[SWITCH_TOKEN_TIMING] verify=' + tokenVerifyMs + 'ms iterations=' + iterations);
  if (!validFormat || !constantTimeEquals_(actualHash, expectedHash)) {
    const failedAttempts = Number(state.failedAttempts || 0) + 1;
    const nextState = failedAttempts >= 5
      ? { failedAttempts: 0, lockUntil: now + (15 * 60 * 1000) }
      : { failedAttempts: failedAttempts, lockUntil: 0 };
    properties.setProperty(failureKey, JSON.stringify(nextState));
    if (failedAttempts >= 5) {
      throw apiError_('TOKEN_LOCKED', 'Kode verifikasi salah 5 kali. Tukar Akses dikunci selama 15 menit.');
    }
    throw apiError_('INVALID_TOKEN', 'Kode verifikasi tidak sesuai. Periksa kembali 6 angka yang dimasukkan.');
  }
  properties.deleteProperty(failureKey);
}

function startAdminSwitchAccess_(data, adminUser) {
  if (adminUser._isSwitchedAccess) throw apiError_('FORBIDDEN', 'Tidak dapat memulai Tukar Akses dari sesi yang sedang dialihkan.');
  verifyAdminSwitchPin_(data.pin, adminUser.userId);

  const targetUserId = requiredString_(data.targetUserId, 'Akun tujuan', 100);
  const targetUser = findUniqueUserByField_('userId', targetUserId, false);
  if (!targetUser || !toBoolean_(targetUser.isActive)) {
    throw apiError_('NOT_FOUND', 'Akun tujuan tidak ditemukan atau tidak aktif.');
  }
  if (toBoolean_(targetUser.mustChangePassword)) {
    throw apiError_('CONFLICT', 'Akun tujuan masih wajib mengganti password. Selesaikan login normal akun tersebut sebelum menggunakan Tukar Akses.');
  }
  const targetRoles = parseJsonArray_(targetUser.roles);
  if (targetRoles.indexOf('ADMIN') !== -1 || !targetRoles.some(function (role) {
    return role === 'GURU_MAPEL' || role === 'WALI_KELAS';
  })) {
    throw apiError_('VALIDATION_ERROR', 'Tukar Akses hanya tersedia untuk akun Guru Mapel atau Wali Kelas yang aktif.');
  }
  if (String(targetUser.userId) === String(adminUser.userId)) {
    throw apiError_('VALIDATION_ERROR', 'Pilih akun selain akun Admin yang sedang digunakan.');
  }

  const token = randomToken_();
  const now = Date.now();
  const expiresAt = now + (APP.SWITCH_ACCESS_TTL_SECONDS * 1000);
  const session = {
    userId: targetUser.userId,
    userUpdatedAt: String(targetUser.updatedAt || ''),
    isSwitchedAccess: true,
    actingAdminUserId: adminUser.userId,
    actingAdminUpdatedAt: String(adminUser.updatedAt || ''),
    issuedAt: now,
    expiresAt: expiresAt
  };
  CacheService.getScriptCache().put(sessionCacheKey_(token), JSON.stringify(session), APP.SWITCH_ACCESS_TTL_SECONDS);

  addLog_(adminUser, 'START_SWITCH_ACCESS', 'Users', targetUser.userId, {
    targetUsername: targetUser.username,
    targetRoles: targetRoles,
    expiresAt: new Date(expiresAt).toISOString()
  });

  const switchedUser = Object.assign({}, targetUser, {
    _isSwitchedAccess: true,
    _actingAdminUserId: adminUser.userId,
    _actingAdminName: adminUser.fullName,
    _switchExpiresAt: expiresAt
  });
  return {
    token: token,
    expiresIn: APP.SWITCH_ACCESS_TTL_SECONDS,
    user: publicUser_(switchedUser)
  };
}

function endAdminSwitchAccess_(switchedUser, switchedToken) {
  if (!switchedUser._isSwitchedAccess || !switchedUser._actingAdminUserId) {
    throw apiError_('FORBIDDEN', 'Sesi ini tidak sedang menggunakan Tukar Akses.');
  }
  const admin = findUniqueUserByField_('userId', switchedUser._actingAdminUserId, false);
  const originalAdminUpdatedAt = switchedUser._session && switchedUser._session.actingAdminUpdatedAt;
  if (!admin || !toBoolean_(admin.isActive) || parseJsonArray_(admin.roles).indexOf('ADMIN') === -1 ||
      !originalAdminUpdatedAt || String(admin.updatedAt || '') !== String(originalAdminUpdatedAt)) {
    CacheService.getScriptCache().remove(sessionCacheKey_(switchedToken));
    throw apiError_('UNAUTHENTICATED', 'Sesi Tukar Akses dibatalkan karena akun Admin asal tidak aktif atau telah berubah. Silakan login kembali.');
  }

  const adminToken = randomToken_();
  const now = Date.now();
  const adminSession = {
    userId: admin.userId,
    userUpdatedAt: String(admin.updatedAt || ''),
    issuedAt: now,
    expiresAt: now + (APP.SESSION_TTL_SECONDS * 1000)
  };
  CacheService.getScriptCache().put(sessionCacheKey_(adminToken), JSON.stringify(adminSession), APP.SESSION_TTL_SECONDS);
  CacheService.getScriptCache().remove(sessionCacheKey_(switchedToken));
  addLog_(switchedUser, 'END_SWITCH_ACCESS', 'Users', switchedUser.userId, {
    returnedToAdminUserId: admin.userId,
    returnedToAdminUsername: admin.username
  });
  return { token: adminToken, expiresIn: APP.SESSION_TTL_SECONDS, user: publicUser_(admin) };
}

function hashPassword_(password, saltHex, iterations) {
  const passwordBytes = Utilities.newBlob(String(password), 'text/plain').getBytes();
  const saltBytes = hexToBytes_(saltHex);
  const blockBytes = saltBytes.concat([0, 0, 0, 1]);
  let u = Utilities.computeHmacSha256Signature(blockBytes, passwordBytes);
  const derived = u.slice();
  for (let round = 1; round < iterations; round += 1) {
    u = Utilities.computeHmacSha256Signature(u, passwordBytes);
    for (let index = 0; index < derived.length; index += 1) {
      derived[index] = derived[index] ^ u[index];
    }
  }
  return Utilities.base64Encode(derived);
}

function verifyPassword_(password, user) {
  const algorithmParts = String(user.passwordAlgorithm || '').split('$');
  if (algorithmParts.length !== 3) return false;
  const algorithm = algorithmParts[0];
  const iterations = Number(algorithmParts[1]);
  if (!['PBKDF2-HMAC-SHA256', 'SCRAM-PBKDF2-HMAC-SHA256'].includes(algorithm) ||
      !Number.isInteger(iterations) || iterations < 10000 || iterations > 1000000) return false;

  const saltedPassword = hashPassword_(password, String(user.passwordSalt || ''), iterations);
  if (algorithm === 'PBKDF2-HMAC-SHA256') {
    return constantTimeEquals_(saltedPassword, String(user.passwordHash || ''));
  }
  return constantTimeEquals_(createStoredPasswordKey_(saltedPassword), String(user.passwordHash || ''));
}

function createStoredPasswordKey_(saltedPasswordBase64) {
  const saltedPasswordBytes = Utilities.base64Decode(String(saltedPasswordBase64));
  const clientKey = Utilities.computeHmacSha256Signature(
    Utilities.newBlob('Client Key', 'text/plain').getBytes(),
    saltedPasswordBytes
  );
  const storedKey = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, clientKey);
  return Utilities.base64Encode(storedKey);
}
function createPasswordCredentials_(password) {
  validatePassword_(password);
  const saltHex = randomHex_(16);
  const iterations = getPasswordIterations_();
  const saltedPassword = hashPassword_(password, saltHex, iterations);
  return {
    passwordSalt: saltHex,
    passwordHash: createStoredPasswordKey_(saltedPassword),
    passwordAlgorithm: 'SCRAM-PBKDF2-HMAC-SHA256$' + iterations + '$32'
  };
}
function validatePassword_(password) {
  if (typeof password !== 'string' || password.length < 10 || password.length > 128) {
    throw apiError_('VALIDATION_ERROR', 'Password harus memiliki 10 sampai 128 karakter.');
  }
}

function getPasswordIterations_() {
  return APP.DEFAULT_PASSWORD_ITERATIONS;
}

function constantTimeEquals_(left, right) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

/* Setup spreadsheet, skema, dan pembacaan batch                              */

function setupApp() {
  const spreadsheet = getSpreadsheet_();
  ensureSheets_();
  ensureDefaultSettings_();
  console.log('Setup selesai untuk spreadsheet: ' + spreadsheet.getName());
  return { spreadsheetName: spreadsheet.getName(), sheets: Object.keys(SCHEMAS) };
}

function getSpreadsheet_() {
  const properties = PropertiesService.getScriptProperties();
  let spreadsheetId = properties.getProperty('SPREADSHEET_ID');
  if (!spreadsheetId) {
    const active = SpreadsheetApp.getActiveSpreadsheet();
    if (!active) {
      throw new Error('Script Property SPREADSHEET_ID belum diisi dan tidak ada spreadsheet aktif.');
    }
    spreadsheetId = active.getId();
    properties.setProperty('SPREADSHEET_ID', spreadsheetId);
  }
  return SpreadsheetApp.openById(spreadsheetId);
}

function ensureSheets_() {
  const spreadsheet = getSpreadsheet_();
  Object.keys(SCHEMAS).forEach(function (sheetName) {
    let sheet = spreadsheet.getSheetByName(sheetName);
    if (!sheet) sheet = spreadsheet.insertSheet(sheetName);
    const expected = SCHEMAS[sheetName];
    const lastColumn = sheet.getLastColumn();
    if (sheet.getLastRow() === 0 || lastColumn === 0) {
      sheet.getRange(1, 1, 1, expected.length).setValues([expected]);
      sheet.setFrozenRows(1);
      return;
    }
    const actualFull = sheet.getRange(1, 1, 1, Math.max(lastColumn, expected.length)).getValues()[0].map(String);
    const actual = actualFull.slice(0, Math.min(lastColumn, expected.length));
    const expectedPrefix = expected.slice(0, actual.length);
    if (actual.join('|') === expectedPrefix.join('|') && actual.length < expected.length) {
      sheet.getRange(1, actual.length + 1, 1, expected.length - actual.length).setValues([expected.slice(actual.length)]);
    } else if (actualFull.slice(0, expected.length).join('|') !== expected.join('|')) {
      throw new Error('Header sheet ' + sheetName + ' tidak sesuai skema. Jangan mengubah urutan kolom secara manual.');
    }
    sheet.setFrozenRows(1);
  });
}

function ensureDefaultSettings_() {
  const defaults = {
    activeAcademicYear: { value: '2026/2027', type: 'STRING' },
    activeSemester: { value: 'GANJIL', type: 'STRING' },
    academicYears: { value: ['2026/2027'], type: 'JSON' },
    schoolName: { value: 'SMK Tutwuri Handayani', type: 'STRING' },
    schoolAddress: { value: '', type: 'STRING' },
    principalName: { value: '', type: 'STRING' },
    principalNip: { value: '', type: 'STRING' },
    schoolLogoUrl: { value: '', type: 'STRING' },
    systemName: { value: 'e-Rapor', type: 'STRING' },
    schoolLogoDataUrl: { value: '', type: 'STRING' },
    loginImageUrl: { value: '', type: 'STRING' },
    loginImageFileId: { value: '', type: 'STRING' },
    formativeWeight: { value: 25, type: 'NUMBER' },
    summativeWeight: { value: 25, type: 'NUMBER' },
    asatWeight: { value: 25, type: 'NUMBER' },
    asasWeight: { value: 25, type: 'NUMBER' }
  };
  withWriteLock_(function () {
    Object.keys(defaults).forEach(function (key) {
      if (!findByField_('Pengaturan', 'settingKey', key, false)) {
        putSetting_(key, defaults[key].value, defaults[key].type, 'SYSTEM');
      }
    });
  });
}

function getSheet_(sheetName) {
  if (!SCHEMAS[sheetName]) throw new Error('Nama sheet tidak terdaftar: ' + sheetName);
  const sheet = getSpreadsheet_().getSheetByName(sheetName);
  if (!sheet) throw new Error('Sheet ' + sheetName + ' belum dibuat. Jalankan setupApp().');
  return sheet;
}

/** Satu pembacaan getValues untuk satu sheet, lalu bentuk objek di memori. */
function getRows_(sheetName) {
  const sheet = getSheet_(sheetName);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const values = sheet.getRange(2, 1, lastRow - 1, SCHEMAS[sheetName].length).getValues();
  const headers = SCHEMAS[sheetName];
  return values.map(function (row, index) {
    const record = { _rowNumber: index + 2 };
    headers.forEach(function (header, column) {
      record[header] = normalizeCell_(row[column]);
    });
    return record;
  }).filter(function (record) {
    return Boolean(record[PRIMARY_KEYS[sheetName]]);
  });
}

function getReferenceRows_(sheetName) {
  if (REFERENCE_SHEETS.indexOf(sheetName) === -1) return getRows_(sheetName);
  const cache = CacheService.getScriptCache();
  const key = 'ref:' + sheetName;
  const cached = cache.get(key);
  if (cached) {
    try { return JSON.parse(cached); } catch (error) { cache.remove(key); }
  }
  const rows = getRows_(sheetName);
  // CacheService memiliki batas ukuran per item. Kegagalan cache tidak boleh
  // menggagalkan pembacaan data referensi yang sebenarnya berhasil.
  try {
    cache.put(key, JSON.stringify(rows), APP.REFERENCE_CACHE_SECONDS);
  } catch (cacheError) {
    // Lanjutkan dengan data langsung dari spreadsheet.
  }
  return rows;
}

function invalidateReferenceCache_(sheetName) {
  const cache = CacheService.getScriptCache();
  cache.remove('ref:' + sheetName);
  if (sheetName === 'Users') cache.remove('users:rows:v1');
}

function findUniqueUserByField_(fieldName, value, caseInsensitive) {
  const target = caseInsensitive ? String(value).trim().toLowerCase() : String(value);
  const matches = getCachedUserRows_().filter(function (row) {
    const candidate = caseInsensitive ? String(row[fieldName] || '').trim().toLowerCase() : String(row[fieldName]);
    return candidate === target;
  });
  if (matches.length > 1) {
    throw apiError_('DATA_INCONSISTENT', 'Data akun Users memiliki duplikasi pada kolom ' + fieldName + '. Hubungi administrator untuk memperbaikinya.');
  }
  return matches[0] || null;
}

function findByField_(sheetName, fieldName, value, useCache) {
  // Cache akun singkat agar setiap request tidak membaca ulang seluruh sheet Users.
  const rows = sheetName === 'Users'
    ? getCachedUserRows_()
    : (useCache ? getReferenceRows_(sheetName) : getRows_(sheetName));
  const target = String(value);
  const matches = rows.filter(function (row) { return String(row[fieldName]) === target; });
  if (matches.length > 1) {
    throw apiError_('DATA_INCONSISTENT', 'Ditemukan data ganda pada sheet ' + sheetName + ' untuk kolom ' + fieldName + '. Periksa data sebelum melanjutkan.');
  }
  return matches[0] || null;
}

function getCachedUserRows_() {
  const cache = CacheService.getScriptCache();
  const key = 'users:rows:v1';
  const cached = cache.get(key);
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch (error) {
      cache.remove(key);
    }
  }

  const rows = getRows_('Users');
  // CacheService memiliki batas ukuran per item; kegagalan cache tidak boleh menggagalkan login.
  try {
    cache.put(key, JSON.stringify(rows), APP.USER_CACHE_SECONDS);
  } catch (error) {
    console.warn('Cache akun tidak dapat disimpan; menggunakan data langsung dari sheet Users.');
  }
  return rows;
}

function findById_(sheetName, id) {
  return findByField_(sheetName, PRIMARY_KEYS[sheetName], id, false);
}

function normalizeCell_(value) {
  if (value instanceof Date) return value.toISOString();
  return value;
}

function recordValues_(sheetName, record) {
  return SCHEMAS[sheetName].map(function (field) {
    const value = record[field];
    if (value === undefined || value === null) return '';
    return value;
  });
}

function appendRecords_(sheetName, records) {
  if (!records.length) return;
  const sheet = getSheet_(sheetName);
  const startRow = Math.max(sheet.getLastRow(), 1) + 1;
  const rows = records.map(function (record) { return recordValues_(sheetName, record); });
  sheet.getRange(startRow, 1, rows.length, SCHEMAS[sheetName].length).setValues(rows);
  invalidateReferenceCache_(sheetName);
}

function deleteRecord_(sheetName, rowNumber) {
  getSheet_(sheetName).deleteRow(rowNumber);
  invalidateReferenceCache_(sheetName);
}

function writeRecord_(sheetName, rowNumber, record) {
  getSheet_(sheetName).getRange(rowNumber, 1, 1, SCHEMAS[sheetName].length)
    .setValues([recordValues_(sheetName, record)]);
  invalidateReferenceCache_(sheetName);
}

function withWriteLock_(callback) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw apiError_('BUSY', 'Server sedang memproses perubahan lain. Coba kembali.');
  try {
    return callback();
  } finally {
    lock.releaseLock();
  }
}

function nowIso_() {
  return new Date().toISOString();
}

function makeId_() {
  return Utilities.getUuid();
}

function randomToken_() {
  return Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
}

function randomHex_(byteCount) {
  const compact = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').toLowerCase();
  return compact.slice(0, byteCount * 2);
}

function hexToBytes_(hex) {
  if (!/^[0-9a-f]+$/i.test(hex) || hex.length % 2 !== 0) throw new Error('Format salt tidak valid.');
  const bytes = [];
  for (let index = 0; index < hex.length; index += 2) bytes.push(parseInt(hex.slice(index, index + 2), 16));
  return bytes;
}

function sha256Base64_(value) {
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value, Utilities.Charset.UTF_8);
  return Utilities.base64EncodeWebSafe(digest).replace(/=+$/g, '');
}

function toBoolean_(value) {
  return value === true || String(value).toLowerCase() === 'true' || String(value) === '1';
}

function parseJsonArray_(value) {
  try {
    const result = JSON.parse(String(value || '[]'));
    return Array.isArray(result) ? result : [];
  } catch (error) {
    return [];
  }
}

function parseJsonValue_(value) {
  try { return JSON.parse(String(value)); } catch (error) { return value; }
}

function asFiniteNumber_(value, label, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max) {
    throw apiError_('VALIDATION_ERROR', label + ' harus berupa angka ' + min + ' sampai ' + max + '.');
  }
  return number;
}

function requiredString_(value, label, maxLength) {
  const text = String(value === undefined || value === null ? '' : value).trim();
  if (!text) throw apiError_('VALIDATION_ERROR', label + ' wajib diisi.');
  if (text.length > maxLength) throw apiError_('VALIDATION_ERROR', label + ' maksimal ' + maxLength + ' karakter.');
  return text;
}

function addLog_(user, action, entity, entityId, details) {
  const actorUserId = user ? (user._actingAdminUserId || user.userId) : 'SYSTEM';
  const auditDetails = Object.assign({}, details || {});
  if (user && user._isSwitchedAccess) {
    auditDetails.accessMode = 'ADMIN_SWITCH_ACCESS';
    auditDetails.accessedAsUserId = user.userId;
    auditDetails.accessedAsUsername = user.username;
  }
  appendRecords_('Log', [{
    logId: makeId_(), actorUserId: actorUserId, action: action,
    entity: entity || '', entityId: entityId || '', detailsJson: JSON.stringify(auditDetails), createdAt: nowIso_()
  }]);
}

/* Pengaturan sekolah dan tahun ajaran                                         */

function getSettingsObject_() {
  const rows = getReferenceRows_('Pengaturan');
  const settings = Object.create(null);
  rows.forEach(function (row) {
    const key = String(row.settingKey || '').trim();
    if (!key || Object.prototype.hasOwnProperty.call(settings, key)) {
      throw apiError_('DATA_INCONSISTENT', 'Pengaturan tidak dapat dibaca karena terdapat kunci kosong atau duplikat pada sheet Pengaturan. Periksa data sebelum melanjutkan.');
    }
    settings[key] = parseJsonValue_(row.settingValue);
  });
  return settings;
}

// Hanya kirim pengaturan yang dibutuhkan antarmuka umum. Profil NIP/NUPTK
// wali kelas disimpan dengan key per-user dan tidak boleh ikut tersebar ke semua role.
function getPublicSettings_() {
  const all = getSettingsObject_();
  const allowed = [
    'activeAcademicYear', 'activeSemester', 'academicYears',
    'schoolName', 'systemName', 'schoolAddress', 'city', 'reportDate',
    'principalName', 'principalNip', 'principalIdType', 'principalId',
    'schoolLogoUrl', 'schoolLogoDataUrl', 'loginImageUrl', 'parentResponse'
  ];
  const result = {};
  allowed.forEach(function (key) {
    if (Object.prototype.hasOwnProperty.call(all, key)) result[key] = all[key];
  });

  // Login banner ditampilkan melalui data URL yang dibaca server-side.
  // Ini menghindari ketergantungan pada izin berbagi Drive DOMAIN_WITH_LINK
  // yang tidak dapat diakses browser pengunjung tanpa login Google.
  const loginImageFileId = String(all.loginImageFileId || '');
  if (loginImageFileId) {
    try {
      const blob = DriveApp.getFileById(loginImageFileId).getBlob();
      const contentType = blob.getContentType() || 'image/jpeg';
      const supportedType = /^image\/(jpeg|png|webp)$/i.test(contentType) ? contentType : 'image/jpeg';
      result.loginImageUrl = 'data:' + supportedType + ';base64,' + Utilities.base64Encode(blob.getBytes());
    } catch (error) {
      console.warn('Gambar login tersimpan tetapi tidak dapat dibaca: ' + error.message);
    }
  }
  return result;
}

function putSetting_(key, value, type, userId) {
  const current = findByField_('Pengaturan', 'settingKey', key, false);
  const record = {
    settingKey: key, settingValue: JSON.stringify(value), settingType: type || typeof value,
    updatedAt: nowIso_(), updatedBy: userId || 'SYSTEM'
  };
  if (current) writeRecord_('Pengaturan', current._rowNumber, record);
  else appendRecords_('Pengaturan', [record]);
  invalidateReferenceCache_('Pengaturan');
}


function getPublicLoginSettings_() {
  const settings = getPublicSettings_();
  return {
    schoolName: settings.schoolName || 'SMK Tutwuri Handayani',
    systemName: settings.systemName || 'e-Rapor',
    schoolLogoDataUrl: settings.schoolLogoDataUrl || '',
    loginImageUrl: settings.loginImageUrl || ''
  };
}

function getLoginImageFolder_() {
  const folderId = '1twWTvKYefpLY1ABfd0ycLKHH8gzEIpQD';
  const properties = PropertiesService.getScriptProperties();
  try {
    const folder = DriveApp.getFolderById(folderId);
    if (folder.isTrashed()) throw new Error('Folder penyimpanan gambar login berada di Sampah.');
    properties.setProperty('LOGIN_IMAGE_FOLDER_ID', folderId);
    return folder;
  } catch (error) {
    const detail = String(error && error.message ? error.message : error || 'Akses ditolak').slice(0, 180);
    throw new Error('Folder Google Drive gambar login tidak dapat diakses. Pastikan akun Google yang menjalankan/deploy Apps Script memiliki akses Editor ke folder ' + folderId + '. Detail: ' + detail);
  }
}

// Jalankan satu kali secara manual dari editor Apps Script untuk menguji akses folder dan izin Drive.
function authorizeLoginImageDriveAccess_() {
  const folder = getLoginImageFolder_();
  const access = folder.getSharingAccess();
  Logger.log('Akses Google Drive siap. Folder: ' + folder.getName() + ' | ID: ' + folder.getId() + ' | Akses berbagi: ' + access);
  return folder.getId();
}

function uploadLoginImage_(data, user) {
  const dataUrl = String(data.imageDataUrl || '');
  if (dataUrl.length > 800000) {
    throw apiError_('PAYLOAD_TOO_LARGE', 'Gambar terlalu besar setelah dioptimalkan. Pilih gambar lain.');
  }
  const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/);
  if (!match) throw apiError_('VALIDATION_ERROR', 'Format gambar login tidak valid. Gunakan JPG, PNG, atau WebP.');
  const mimeType = match[1];
  const bytes = Utilities.base64Decode(match[2]);
  if (!bytes || !bytes.length || bytes.length > 600000) {
    throw apiError_('PAYLOAD_TOO_LARGE', 'Ukuran gambar login maksimal 600 KB setelah optimasi.');
  }

  const rawName = String(data.fileName || 'login-background');
  const safeBaseName = rawName.replace(/\.[^.]*$/, '').replace(/[^A-Za-z0-9._ -]/g, '_').slice(0, 80) || 'login-background';
  const safeName = safeBaseName + '.jpg';
  const blob = Utilities.newBlob(bytes, mimeType, safeName);
  let file;
  try {
    // File mewarisi izin akses dari folder penyimpanan sekolah.
    // Jangan memanggil setSharing() pada file satu per satu karena kebijakan Workspace
    // dapat melarang perubahan izin file meskipun folder sudah dibagikan.
    file = getLoginImageFolder_().createFile(blob);
  } catch (error) {
    const detail = String(error && error.message ? error.message : error || 'Kesalahan Google Drive').slice(0, 220);
    console.error('UPLOAD_LOGIN_IMAGE_DRIVE: ' + detail);
    if (file) {
      try { file.setTrashed(true); } catch (cleanupError) { console.warn('File gambar login sementara tidak dapat dibersihkan.'); }
    }
    throw apiError_('DRIVE_UPLOAD_FAILED', 'Gambar gagal disimpan ke Google Drive. Detail: ' + detail);
  }

  const newFileId = file.getId();
  const newImageUrl = 'https://drive.google.com/uc?export=view&id=' + encodeURIComponent(newFileId);
  let previousFileId = '';
  try {
    withWriteLock_(function () {
      const current = getSettingsObject_();
      previousFileId = String(current.loginImageFileId || '');
      try {
        putSetting_('loginImageFileId', newFileId, 'STRING', user.userId);
        putSetting_('loginImageUrl', newImageUrl, 'STRING', user.userId);
      } catch (saveError) {
        try {
          putSetting_('loginImageFileId', previousFileId, 'STRING', user.userId);
          putSetting_('loginImageUrl', String(current.loginImageUrl || ''), 'STRING', user.userId);
        } catch (rollbackError) {
          console.error('Pemulihan pengaturan gambar login gagal: ' + rollbackError.message);
        }
        throw saveError;
      }
    });
  } catch (error) {
    try { file.setTrashed(true); } catch (cleanupError) { console.warn('Gambar login baru tidak dapat dibersihkan setelah penyimpanan gagal.'); }
    throw error;
  }

  if (previousFileId && previousFileId !== newFileId) {
    try { DriveApp.getFileById(previousFileId).setTrashed(true); }
    catch (cleanupError) { console.warn('Gambar login lama tidak dapat dipindahkan ke Sampah: ' + cleanupError.message); }
  }
  try { addLog_(user, 'UPLOAD_LOGIN_IMAGE', 'Pengaturan', '', { fileId: newFileId }); }
  catch (logError) { console.warn('Log unggah gambar login tidak dapat ditulis: ' + logError.message); }
  return { loginImageUrl: dataUrl };
}

function deleteLoginImage_(user) {
  let oldFileId = '';
  withWriteLock_(function () {
    const current = getSettingsObject_();
    oldFileId = String(current.loginImageFileId || '');
    try {
      putSetting_('loginImageFileId', '', 'STRING', user.userId);
      putSetting_('loginImageUrl', '', 'STRING', user.userId);
    } catch (saveError) {
      try {
        putSetting_('loginImageFileId', oldFileId, 'STRING', user.userId);
        putSetting_('loginImageUrl', String(current.loginImageUrl || ''), 'STRING', user.userId);
      } catch (rollbackError) {
        console.error('Pemulihan pengaturan gambar login gagal: ' + rollbackError.message);
      }
      throw saveError;
    }
  });
  if (oldFileId) {
    try { DriveApp.getFileById(oldFileId).setTrashed(true); }
    catch (cleanupError) { console.warn('Gambar login lama tidak dapat dipindahkan ke Sampah: ' + cleanupError.message); }
  }
  try { addLog_(user, 'DELETE_LOGIN_IMAGE', 'Pengaturan', '', {}); }
  catch (logError) { console.warn('Log penghapusan gambar login tidak dapat ditulis: ' + logError.message); }
  return { loginImageUrl: '' };
}

function updateSchoolSettings_(data, user) {
  const allowed = ['schoolName', 'systemName', 'schoolAddress', 'city', 'reportDate', 'principalName', 'principalIdType', 'principalId', 'principalNip', 'schoolLogoDataUrl', 'schoolLogoUrl', 'academicYears', 'activeAcademicYear', 'activeSemester'];
  const updates = data.settings || {};
  const keys = Object.keys(updates);
  if (!keys.length || keys.some(function (key) { return allowed.indexOf(key) === -1; })) {
    throw apiError_('VALIDATION_ERROR', 'Pengaturan yang dikirim tidak valid.');
  }

  return withWriteLock_(function () {
    // Susun dan validasi seluruh perubahan sebelum menyentuh sheet.
    const settingsNow = getSettingsObject_();

    const normalized = {};
    keys.forEach(function (key) {
      let value = updates[key];
      if (key === 'activeSemester') {
        value = String(value).toUpperCase();
        if (APP.SEMESTERS.indexOf(value) === -1) throw apiError_('VALIDATION_ERROR', 'Semester aktif harus GANJIL atau GENAP.');
      }
      if (key === 'activeAcademicYear') value = requiredString_(value, 'Tahun ajaran aktif', 20);
      if (key === 'academicYears') {
        if (!Array.isArray(value) || value.length < 1 || value.length > 20) throw apiError_('VALIDATION_ERROR', 'Daftar tahun ajaran harus berisi 1 sampai 20 item.');
        value = Array.from(new Set(value.map(function (year) { return requiredString_(year, 'Tahun ajaran', 20); })));
      }
      if (key === 'schoolName') value = requiredString_(value, 'Nama sekolah', 150);
      if (key === 'principalIdType') {
        value = String(value).toUpperCase();
        if (['NIP', 'NUPTK'].indexOf(value) === -1) throw apiError_('VALIDATION_ERROR', 'Jenis identitas kepala sekolah harus NIP atau NUPTK.');
      }
      if (key === 'systemName' && value !== '') value = requiredString_(value, 'Nama sistem', 60);
      if (key === 'schoolLogoDataUrl' && value !== '') {
        value = String(value);
        const prefix = 'data:image/jpeg;base64,';
        if (value.length > 48000 || value.indexOf(prefix) !== 0 || !/^[A-Za-z0-9+/]+=*$/.test(value.slice(prefix.length))) {
          throw apiError_('VALIDATION_ERROR', 'Data logo tidak valid atau terlalu besar. Unggah ulang gambar logo.');
        }
      }
      if (typeof value === 'string' && key !== 'schoolLogoDataUrl' && value.length > 500) {
        throw apiError_('VALIDATION_ERROR', 'Nilai pengaturan terlalu panjang.');
      }
      normalized[key] = value;
    });

    // Pastikan tahun aktif tetap tercantum dalam daftar tahun ajaran.
    if (normalized.activeAcademicYear !== undefined) {
      const baseYears = normalized.academicYears !== undefined
        ? normalized.academicYears
        : (Array.isArray(settingsNow.academicYears) ? settingsNow.academicYears.slice() : []);
      const years = baseYears.slice();
      if (years.indexOf(normalized.activeAcademicYear) === -1) years.push(normalized.activeAcademicYear);
      normalized.academicYears = years;
    } else if (normalized.academicYears !== undefined) {
      const activeYear = String(settingsNow.activeAcademicYear || '');
      if (activeYear && normalized.academicYears.indexOf(activeYear) === -1) normalized.academicYears.push(activeYear);
    }

    // Simpan snapshot baris sebelum perubahan agar kegagalan di tengah proses
    // dapat dipulihkan tanpa menghapus pengaturan yang sudah ada.
    const settingsRowsBefore = getRows_('Pengaturan');
    const previousByKey = Object.create(null);
    settingsRowsBefore.forEach(function (row) {
      if (Object.prototype.hasOwnProperty.call(normalized, row.settingKey)) {
        previousByKey[String(row.settingKey)] = row;
      }
    });

    try {
      Object.keys(normalized).forEach(function (key) {
        const value = normalized[key];
        putSetting_(key, value, typeof value === 'string' ? 'STRING' : 'JSON', user.userId);
      });
      const scoreWeights = getScoreWeights_();
      addLog_(user, 'UPDATE_SETTINGS', 'Pengaturan', '', { keys: keys, scoreWeights: scoreWeights });
      return { settings: getSettingsObject_() };
    } catch (writeError) {
      // Pulihkan baris lama dahulu, baru hapus baris baru dari bawah ke atas
      // agar nomor baris yang tersimpan tidak bergeser saat proses pemulihan.
      const rollbackErrors = [];
      Object.keys(previousByKey).reverse().forEach(function (key) {
        try {
          writeRecord_('Pengaturan', previousByKey[key]._rowNumber, previousByKey[key]);
        } catch (rollbackError) {
          rollbackErrors.push(rollbackError && rollbackError.message ? rollbackError.message : String(rollbackError));
        }
      });
      const originalKeys = Object.create(null);
      Object.keys(previousByKey).forEach(function (key) { originalKeys[key] = true; });
      getRows_('Pengaturan').filter(function (row) {
        return Object.prototype.hasOwnProperty.call(normalized, row.settingKey) &&
          !Object.prototype.hasOwnProperty.call(originalKeys, String(row.settingKey));
      }).sort(function (a, b) {
        return b._rowNumber - a._rowNumber;
      }).forEach(function (row) {
        try {
          deleteRecord_('Pengaturan', row._rowNumber);
        } catch (rollbackError) {
          rollbackErrors.push(rollbackError && rollbackError.message ? rollbackError.message : String(rollbackError));
        }
      });
      invalidateReferenceCache_('Pengaturan');
      if (rollbackErrors.length) {
        throw apiError_('SAVE_INCONSISTENT', 'Pembaruan pengaturan gagal dan pemulihan otomatis tidak tuntas. Periksa pengaturan sekolah sebelum mencoba ulang. Detail: ' +
          (writeError && writeError.message ? writeError.message : String(writeError)) + ' / Pemulihan: ' + rollbackErrors.join('; '));
      }
      throw writeError;
    }
  });
}

function getActiveTerm_(data) {
  const settings = getSettingsObject_();
  const academicYear = requiredString_(data.academicYear || settings.activeAcademicYear, 'Tahun ajaran', 20);
  const semester = String(data.semester || settings.activeSemester || '').toUpperCase();
  if (APP.SEMESTERS.indexOf(semester) === -1) throw apiError_('VALIDATION_ERROR', 'Semester harus GANJIL atau GENAP.');
  return { academicYear: academicYear, semester: semester };
}

function semesterLockKey_(academicYear, semester) {
  return 'lock:' + academicYear + ':' + semester;
}

function isSemesterLocked_(academicYear, semester) {
  const row = findByField_('Pengaturan', 'settingKey', semesterLockKey_(academicYear, semester), true);
  return row ? toBoolean_(parseJsonValue_(row.settingValue)) : false;
}

function assertSemesterOpen_(academicYear, semester) {
  if (isSemesterLocked_(academicYear, semester)) {
    throw apiError_('SEMESTER_LOCKED', 'Input nilai untuk semester ini sedang dikunci oleh admin.');
  }
}

function setSemesterLock_(data, user) {
  const term = getActiveTerm_(data);
  if (typeof data.locked !== 'boolean') throw apiError_('VALIDATION_ERROR', 'Status locked harus true atau false.');
  return withWriteLock_(function () {
    // Penguncian harus berdasarkan ringkasan kelengkapan terbaru di server,
    // bukan hanya konfirmasi dari browser.
    const completeness = data.locked ? getGradeCompleteness_(term, null) : null;
    const totals = completeness ? completeness.classes.reduce(function (sum, item) {
      sum.expected += Number(item.expected || 0);
      sum.finalized += Number(item.finalized || 0);
      sum.drafts += Number(item.drafts || 0);
      sum.missing += Number(item.missing || 0);
      return sum;
    }, { expected: 0, finalized: 0, drafts: 0, missing: 0 }) : null;
    if (data.locked && totals && (totals.drafts > 0 || totals.missing > 0) && data.confirmIncomplete !== true) {
      throw apiError_('CONFIRM_INCOMPLETE',
        'Semester belum lengkap. FINAL: ' + totals.finalized + '/' + totals.expected +
        ', DRAFT: ' + totals.drafts + ', belum diinput: ' + totals.missing +
        '. Tinjau ringkasan kelengkapan dan konfirmasi kembali jika tetap ingin mengunci.');
    }
    const lockKey = semesterLockKey_(term.academicYear, term.semester);
    const previousLock = findByField_('Pengaturan', 'settingKey', lockKey, true);
    putSetting_(lockKey, data.locked, 'BOOLEAN', user.userId);
    try {
      addLog_(user, data.locked ? 'LOCK_SEMESTER' : 'UNLOCK_SEMESTER', 'Pengaturan', lockKey,
        Object.assign({}, term, totals || {}));
    } catch (auditError) {
      try {
        if (previousLock) {
          writeRecord_('Pengaturan', previousLock._rowNumber, previousLock);
        } else {
          const insertedLock = findByField_('Pengaturan', 'settingKey', lockKey, true);
          if (insertedLock) deleteRecord_('Pengaturan', insertedLock._rowNumber);
        }
        invalidateReferenceCache_('Pengaturan');
      } catch (rollbackError) {
        throw apiError_('SAVE_INCONSISTENT', 'Perubahan status kunci semester tersimpan tetapi audit log gagal dan pemulihan juga gagal. Periksa status kunci semester ini. Detail: ' +
          (auditError && auditError.message ? auditError.message : String(auditError)) + ' / Pemulihan: ' +
          (rollbackError && rollbackError.message ? rollbackError.message : String(rollbackError)));
      }
      throw apiError_('AUDIT_LOG_FAILED', 'Perubahan kunci semester dibatalkan karena audit log gagal. Status sebelumnya telah dipulihkan.');
    }
    return { academicYear: term.academicYear, semester: term.semester, locked: data.locked, completeness: totals };
  });
}


/** Buat akun SISWA dari master siswa aktif. Username=NIS; hash password dibuat di browser. */
function provisionStudentAccounts_(data, actor) {
  const items = Array.isArray(data.accounts) ? data.accounts : [];
  if (!items.length || items.length > 300) {
    throw apiError_('VALIDATION_ERROR', 'Daftar akun siswa kosong atau melebihi batas 300 akun.');
  }

  return withWriteLock_(function () {
    const students = getRows_('Siswa').filter(function (row) { return toBoolean_(row.isActive); });
    const users = getRows_('Users');
    const studentByNis = Object.create(null);
    students.forEach(function (student) {
      const nis = String(student.nis || '').trim();
      if (!nis) return;
      if (studentByNis[nis]) {
        throw apiError_('DATA_INCONSISTENT', 'NIS terduplikasi pada master siswa: ' + nis);
      }
      studentByNis[nis] = student;
    });

    const existingByUsername = Object.create(null);
    users.forEach(function (user) {
      const key = String(user.username || '').trim().toLowerCase();
      if (key) existingByUsername[key] = user;
    });

    const seen = Object.create(null);
    const records = [];
    const skipped = [];
    items.forEach(function (item) {
      const nis = String(item.nis || '').trim();
      const student = studentByNis[nis];
      if (!nis || !student || String(student.studentId) !== String(item.studentId || '')) {
        throw apiError_('VALIDATION_ERROR', 'Data akun tidak cocok dengan master siswa aktif. Muat ulang data siswa.');
      }
      if (seen[nis]) throw apiError_('DUPLICATE', 'NIS muncul lebih dari sekali: ' + nis);
      seen[nis] = true;

      const existing = existingByUsername[nis.toLowerCase()];
      if (existing) {
        if (normalizeRoleList_(existing.roles).indexOf('SISWA') !== -1) {
          skipped.push({ nis: nis, reason: 'Akun sudah ada' });
          return;
        }
        throw apiError_('DUPLICATE', 'NIS ' + nis + ' sudah digunakan akun non-siswa.');
      }

      const salt = String(item.passwordSalt || '');
      const storedKey = String(item.passwordStoredKey || '');
      const iterations = Number(item.passwordIterations);
      if (!/^[0-9a-f]{32}$/i.test(salt) ||
          !/^[A-Za-z0-9+/=]{40,50}$/.test(storedKey) ||
          !Number.isInteger(iterations) || iterations !== getPasswordIterations_()) {
        throw apiError_('VALIDATION_ERROR', 'Kredensial salah satu akun siswa tidak valid. Silakan ulangi proses.');
      }

      const now = nowIso_();
      records.push({
        userId: makeId_(),
        username: nis,
        fullName: String(student.fullName || '').trim(),
        roles: JSON.stringify(['SISWA']),
        isActive: true,
        mustChangePassword: true,
        createdAt: now,
        updatedAt: now,
        gender: normalizeProfileGender_(student.gender),
        jurusanIds: JSON.stringify([]),
        passwordSalt: salt,
        passwordHash: storedKey,
        passwordAlgorithm: 'SCRAM-PBKDF2-HMAC-SHA256$' + iterations + '$32'
      });
    });

    if (records.length) {
      appendRecords_('Users', records);
      addLog_(actor, 'PROVISION_STUDENT_ACCOUNTS', 'Users', '', {
        created: records.length,
        skipped: skipped.length
      });
    }
    return { created: records.length, skipped: skipped };
  });
}
function listUsers_() {
  return { users: getRows_('Users').map(publicUser_) };
}

function normalizeRoles_(roles) {
  if (!Array.isArray(roles) || !roles.length) throw apiError_('VALIDATION_ERROR', 'Pilih minimal satu role.');
  const unique = normalizeRoleList_(roles);
  if (!unique.length) throw apiError_('VALIDATION_ERROR', 'Pilih minimal satu role yang masih tersedia.');
  if (unique.some(function (role) { return APP.ROLES.indexOf(role) === -1; })) {
    throw apiError_('VALIDATION_ERROR', 'Role pengguna tidak dikenal.');
  }
  return unique;
}

function normalizeKaprogJurusanIds_(jurusanIds, roles) {
  const roleList = Array.isArray(roles) ? roles : normalizeRoleList_(roles);
  if (roleList.indexOf('KAPROG') === -1) return [];
  const source = Array.isArray(jurusanIds) ? jurusanIds : parseJsonArray_(jurusanIds);
  const unique = Array.from(new Set(source.map(function (id) {
    return String(id || '').trim();
  }).filter(Boolean)));
  if (!unique.length) {
    throw apiError_('VALIDATION_ERROR', 'Akun Kaprog wajib memiliki minimal satu Program Keahlian.');
  }
  const activeMajors = getReferenceRows_('Jurusan').filter(function (major) {
    return toBoolean_(major.isActive);
  });
  const validIds = activeMajors.map(function (major) { return String(major.jurusanId); });
  const invalid = unique.filter(function (id) { return validIds.indexOf(id) === -1; });
  if (invalid.length) {
    throw apiError_('VALIDATION_ERROR', 'Program Keahlian Kaprog tidak ditemukan atau sudah tidak aktif. Periksa kembali pilihan jurusan.');
  }
  return unique;
}

function createUser_(data, actor) {
  const username = requiredString_(data.username, 'Username', 60).toLowerCase();
  if (!/^[a-z0-9._-]{3,60}$/.test(username)) throw apiError_('VALIDATION_ERROR', 'Username harus 3-60 karakter: huruf kecil, angka, titik, garis bawah, atau tanda hubung.');
  const fullName = requiredString_(data.fullName, 'Nama lengkap', 150);
  const roles = normalizeRoles_(data.roles);

  // Password diturunkan di browser melalui Web Crypto. Server hanya menerima
  // salt + StoredKey, bukan password asli, agar pembuatan akun tidak membebani GAS.
  let credentials;
  if (data.passwordSalt && data.passwordStoredKey && data.passwordIterations) {
    const salt = String(data.passwordSalt);
    const storedKey = String(data.passwordStoredKey);
    const iterations = Number(data.passwordIterations);
    if (!/^[0-9a-f]{32}$/i.test(salt) || !/^[A-Za-z0-9+/=]{40,50}$/.test(storedKey) ||
        !Number.isInteger(iterations) || iterations !== getPasswordIterations_()) {
      throw apiError_('VALIDATION_ERROR', 'Data kredensial password tidak valid. Silakan coba kembali.');
    }
    credentials = {
      passwordSalt: salt,
      passwordHash: storedKey,
      passwordAlgorithm: 'SCRAM-PBKDF2-HMAC-SHA256$' + iterations + '$32'
    };
  } else {
    // Kompatibilitas untuk klien lama.
    credentials = createPasswordCredentials_(String(data.password || ''));
  }

  return withWriteLock_(function () {
    if (getRows_('Users').some(function (row) {
      return String(row.username || '').trim().toLowerCase() === username;
    })) {
      throw apiError_('DUPLICATE', 'Username sudah digunakan.');
    }
    const jurusanIds = normalizeKaprogJurusanIds_(data.jurusanIds, roles);
    const now = nowIso_();
    const record = Object.assign({
      userId: makeId_(), username: username, fullName: fullName, roles: JSON.stringify(roles),
      isActive: true, mustChangePassword: toBoolean_(data.mustChangePassword), createdAt: now, updatedAt: now,
      gender: normalizeProfileGender_(data.gender), jurusanIds: JSON.stringify(jurusanIds)
    }, credentials);
    appendRecords_('Users', [record]);
    CacheService.getScriptCache().remove('users:rows:v1');
    try {
      addLog_(actor, 'CREATE', 'Users', record.userId, { username: username, roles: roles });
    } catch (auditError) {
      invalidateReferenceCache_('Users');
      rollbackSingleRecordAfterAuditFailure_('Users', 'userId', record, null, auditError, 'Pembuatan akun');
    }
    return { user: publicUser_(record) };
  });
}

function updateUser_(data, actor) {
  const userId = requiredString_(data.userId, 'ID pengguna', 80);
  return withWriteLock_(function () {
    const userRows = getRows_('Users');
    const userMatches = userRows.filter(function (row) { return String(row.userId) === userId; });
    if (!userMatches.length) throw apiError_('NOT_FOUND', 'Pengguna tidak ditemukan.');
    if (userMatches.length > 1) throw apiError_('DATA_INCONSISTENT', 'ID pengguna terduplikasi pada sheet Users. Perbaiki data akun sebelum mengubahnya.');
    const current = userMatches[0];
    const next = Object.assign({}, current);
    if (data.username !== undefined) {
      next.username = requiredString_(data.username, 'Username', 60).toLowerCase();
      if (!/^[a-z0-9._-]{3,60}$/.test(next.username)) throw apiError_('VALIDATION_ERROR', 'Username harus 3-60 karakter: huruf kecil, angka, titik, garis bawah, atau tanda hubung.');
    }
    if (data.fullName !== undefined) next.fullName = requiredString_(data.fullName, 'Nama lengkap', 150);
    if (data.gender !== undefined) next.gender = normalizeProfileGender_(data.gender);
    if (data.roles !== undefined) next.roles = JSON.stringify(normalizeRoles_(data.roles));
    if (data.isActive !== undefined) next.isActive = data.isActive === true || String(data.isActive).toLowerCase() === 'true';
    const currentRoles = normalizeRoleList_(current.roles);
    const nextRoles = normalizeRoleList_(next.roles);
    const nextJurusanIds = normalizeKaprogJurusanIds_(
      data.jurusanIds !== undefined ? data.jurusanIds : parseJsonArray_(current.jurusanIds),
      nextRoles
    );
    next.jurusanIds = JSON.stringify(nextJurusanIds);
    const disablingAccount = toBoolean_(current.isActive) && !toBoolean_(next.isActive);
    const removingTeacherRole = currentRoles.indexOf('GURU_MAPEL') !== -1 && nextRoles.indexOf('GURU_MAPEL') === -1;
    const removingHomeroomRole = currentRoles.indexOf('WALI_KELAS') !== -1 && nextRoles.indexOf('WALI_KELAS') === -1;
    if (disablingAccount || removingTeacherRole || removingHomeroomRole) {
      const activeTerm = getActiveTerm_({});
      const activeTeacherAssignments = getRows_('Pengampu').filter(function (assignment) {
        return String(assignment.teacherId) === userId &&
          String(assignment.academicYear) === String(activeTerm.academicYear) &&
          String(assignment.semester) === String(activeTerm.semester) &&
          (Boolean(electiveGroupById_(assignment.classId)) ||
            (findByIdCached_('Kelas', assignment.classId) && toBoolean_(findByIdCached_('Kelas', assignment.classId).isActive)));
      });
      const activeHomeroomClasses = getRows_('Kelas').filter(function (classRecord) {
        return String(classRecord.homeroomTeacherId) === userId && toBoolean_(classRecord.isActive);
      });
      if ((disablingAccount || removingTeacherRole) && activeTeacherAssignments.length) {
        throw apiError_('CONFLICT', 'Akun masih memiliki ' + activeTeacherAssignments.length + ' penugasan mengajar pada semester aktif. Alihkan penugasan kepada guru lain sebelum menonaktifkan akun atau menghapus role Guru Mapel.');
      }
      if ((disablingAccount || removingHomeroomRole) && activeHomeroomClasses.length) {
        throw apiError_('CONFLICT', 'Akun masih menjadi wali kelas untuk ' + activeHomeroomClasses.length + ' kelas aktif. Tetapkan wali kelas pengganti sebelum menonaktifkan akun atau menghapus role Wali Kelas.');
      }
    }
    if (currentRoles.indexOf('ADMIN') !== -1 && (!toBoolean_(next.isActive) || nextRoles.indexOf('ADMIN') === -1)) {
      const activeAdminCount = getRows_('Users').filter(function (row) { return toBoolean_(row.isActive) && parseJsonArray_(row.roles).indexOf('ADMIN') !== -1; }).length;
      if (activeAdminCount <= 1) throw apiError_('CONFLICT', 'Tidak dapat menonaktifkan atau menghapus role ADMIN terakhir.');
    }
    const normalizedNextUsername = String(next.username || '').trim().toLowerCase();
    const usernameMatches = userRows.filter(function (row) {
      return String(row.username || '').trim().toLowerCase() === normalizedNextUsername;
    });
    if (usernameMatches.length > 1 || usernameMatches.some(function (row) { return String(row.userId) !== userId; })) {
      throw apiError_('DUPLICATE', 'Username sudah digunakan atau terduplikasi pada sheet Users.');
    }
    next.updatedAt = nowIso_();
    writeRecord_('Users', current._rowNumber, next);
    invalidateReferenceCache_('Users');
    try {
      addLog_(actor, 'UPDATE', 'Users', userId, { fields: ['username', 'fullName', 'gender', 'roles', 'jurusanIds', 'isActive'].filter(function (field) { return data[field] !== undefined; }) });
    } catch (auditError) {
      invalidateReferenceCache_('Users');
      rollbackSingleRecordAfterAuditFailure_('Users', 'userId', next, current, auditError, 'Perubahan akun');
    }
    return { user: publicUser_(next) };
  });
}

function resetUserPassword_(data, actor) {
  const userId = requiredString_(data.userId, 'ID pengguna', 80);
  const temporaryPassword = randomToken_().slice(0, 18) + 'aA7!';
  const credentials = createPasswordCredentials_(temporaryPassword);
  return withWriteLock_(function () {
    const userMatches = getRows_('Users').filter(function (row) { return String(row.userId) === userId; });
    if (!userMatches.length) throw apiError_('NOT_FOUND', 'Pengguna tidak ditemukan.');
    if (userMatches.length > 1) throw apiError_('DATA_INCONSISTENT', 'ID pengguna terduplikasi pada sheet Users. Reset password dibatalkan.');
    const current = userMatches[0];
    const next = Object.assign({}, current, credentials, { mustChangePassword: true, updatedAt: nowIso_() });
    writeRecord_('Users', current._rowNumber, next);
    invalidateReferenceCache_('Users');
    try {
      addLog_(actor, 'RESET_PASSWORD', 'Users', userId, {});
    } catch (auditError) {
      invalidateReferenceCache_('Users');
      rollbackSingleRecordAfterAuditFailure_('Users', 'userId', next, current, auditError, 'Reset password');
    }
    return { userId: userId, temporaryPassword: temporaryPassword, mustChangePassword: true };
  });
}

/* CRUD master data khusus admin                                               */

function assertAdminEntity_(entity) {
  if (ADMIN_CRUD_ENTITIES.indexOf(entity) === -1) throw apiError_('BAD_REQUEST', 'Entitas tidak tersedia pada CRUD admin.');
}

function staffTuListGtk_(includeProfiles) {
  const allowedRoles = GTK_ACCOUNT_ROLES;
  const users = getRows_('Users').filter(function (row) {
    return normalizeRoleList_(row.roles).some(function (role) { return allowedRoles.indexOf(role) !== -1; });
  }).map(function (row) {
    const item = publicUser_(row);
    return { userId:item.userId, username:item.username, fullName:item.fullName, gender:item.gender, roles:item.roles, isActive:item.isActive };
  });
  const profiles = includeProfiles ? getRows_('DataSIAKAD').filter(function (row) {
    return String(row.moduleKey || '') === 'stafftu.gtkProfiles';
  }).map(function (row) {
    const profile = parseSIAKADPayload_(row);
    if (!profile.id) profile.id = String(row.recordId).replace('stafftu.gtkProfiles::', '');
    const linkedUser = users.find(function (item) {
      return String(item.userId) === String(profile.linkedUserId || '');
    });
    return Object.assign({}, profile, {
      userId: linkedUser ? linkedUser.userId : '',
      username: linkedUser ? linkedUser.username : '',
      gender: profile.gender || (linkedUser && linkedUser.gender) || '',
      accountLinked: Boolean(linkedUser),
      accountStatus: linkedUser ? (linkedUser.isActive ? 'Aktif' : 'Nonaktif') : 'Belum ditautkan',
      roles: linkedUser ? linkedUser.roles : []
    });
  }) : [];
  const linkedIds = Object.create(null);
  profiles.forEach(function (profile) {
    if (profile.linkedUserId) linkedIds[String(profile.linkedUserId)] = true;
  });
  users.forEach(function (item) {
    if (linkedIds[String(item.userId)]) return;
    profiles.push({
      id: String(item.userId), linkedUserId: String(item.userId), userId: item.userId,
      username: item.username, fullName: item.fullName, gender: item.gender,
      role: item.roles.join(', '), roles: item.roles, status: item.isActive ? 'Aktif' : 'Nonaktif',
      accountLinked: true, accountStatus: item.isActive ? 'Aktif' : 'Nonaktif', source: 'Users'
    });
  });
  profiles.sort(function (a, b) { return String(a.fullName || '').localeCompare(String(b.fullName || ''), 'id'); });
  return { records: includeProfiles ? profiles : users };
}

function bendaharaListStudents_() {
  const classes = getRows_('Kelas').map(function (classRecord) {
    return { classId: classRecord.classId, className: classRecord.className };
  });
  const classById = Object.create(null);
  classes.forEach(function (item) { classById[String(item.classId)] = item; });
  const records = getRows_('Siswa').map(function (student) {
    const classInfo = classById[String(student.classId)] || {};
    return {
      studentId: student.studentId,
      nis: student.nis || '',
      fullName: student.fullName || '',
      classId: student.classId || '',
      className: classInfo.className || 'Belum ditempatkan',
      isActive: toBoolean_(student.isActive)
    };
  });
  return { entity: 'Siswa', primaryKey: 'studentId', records: records, classes: classes };
}

function bendaharaListGtk_() {
  const result = staffTuListGtk_(true);
  const records = (result.records || []).map(function (item) {
    return {
      id: item.id || item.userId || '',
      userId: item.userId || '',
      username: item.username || '',
      fullName: item.fullName || '',
      nik: item.nik || '',
      nip: item.nip || '',
      nuptk: item.nuptk || '',
      role: item.role || (item.roles || []).join(', '),
      roles: item.roles || [],
      status: item.status || (item.accountStatus === 'Nonaktif' ? 'Nonaktif' : 'Aktif')
    };
  });
  return { records: records };
}

function staffTuListStudents_() {
  const majors = getRows_('Jurusan');
  const classes = getRows_('Kelas');
  const majorById = Object.create(null);
  const classById = Object.create(null);
  majors.forEach(function (major) { majorById[String(major.jurusanId)] = major; });
  const classOptions = classes.map(function (classRecord) {
    const major = majorById[String(classRecord.jurusanId)] || {};
    const item = {
      classId: classRecord.classId,
      className: classRecord.className,
      jurusanId: classRecord.jurusanId,
      majorCode: major.code || '',
      majorName: major.name || '',
      tingkat: String(classRecord.tingkat || ''),
      academicYear: String(classRecord.academicYear || ''),
      isActive: toBoolean_(classRecord.isActive)
    };
    classById[String(item.classId)] = item;
    return item;
  });
  const records = getRows_('Siswa').map(function (student) {
    const item = Object.assign({}, student);
    delete item._rowNumber;
    const classInfo = classById[String(item.classId)] || {};
    item.className = classInfo.className || 'Belum ditempatkan';
    item.major = classInfo.majorCode || classInfo.majorName || '—';
    return item;
  });
  return { entity: 'Siswa', primaryKey: 'studentId', records: records, classes: classOptions };
}


function assertStaffTuDocumentUpload_(document) {
  const fileId = requiredString_(document && document.fileId, 'Dokumen siswa', 160);
  let file;
  try { file = DriveApp.getFileById(fileId); }
  catch (error) { throw apiError_('VALIDATION_ERROR', 'Dokumen siswa tidak ditemukan di Google Drive.'); }
  if (String(file.getDescription() || '').indexOf('SIAKAD_STAF_TU_DOCUMENT:') !== 0) {
    throw apiError_('FORBIDDEN', 'Dokumen bukan unggahan resmi modul Staf TU.');
  }
  const folder = getLoginImageFolder_();
  const parents = file.getParents();
  let belongsToSchoolFolder = false;
  while (parents.hasNext()) {
    if (String(parents.next().getId()) === String(folder.getId())) { belongsToSchoolFolder = true; break; }
  }
  if (!belongsToSchoolFolder) throw apiError_('FORBIDDEN', 'Dokumen tidak berada pada folder dokumen sekolah.');
  return true;
}

function assertStaffTuPhotoUpload_(document) {
  const fileId = requiredString_(document && document.fileId, 'Berkas pas foto', 160);
  let file;
  try { file = DriveApp.getFileById(fileId); }
  catch (error) { throw apiError_('VALIDATION_ERROR', 'Berkas pas foto tidak ditemukan di Google Drive.'); }
  const description = String(file.getDescription() || '');
  if (description.indexOf('SIAKAD_STAF_TU_DOCUMENT:') !== 0) {
    throw apiError_('FORBIDDEN', 'Berkas pas foto bukan unggahan resmi modul Staf TU.');
  }
  const mimeType = String(file.getMimeType() || '').toLowerCase();
  if (['image/jpeg', 'image/png', 'image/webp'].indexOf(mimeType) === -1) {
    throw apiError_('VALIDATION_ERROR', 'Pas foto harus berupa JPG, PNG, atau WebP.');
  }
  const folder = getLoginImageFolder_();
  const parents = file.getParents();
  let belongsToSchoolFolder = false;
  while (parents.hasNext()) {
    if (String(parents.next().getId()) === String(folder.getId())) {
      belongsToSchoolFolder = true;
      break;
    }
  }
  if (!belongsToSchoolFolder) {
    throw apiError_('FORBIDDEN', 'Berkas pas foto tidak berada pada folder dokumen sekolah.');
  }
  return true;
}

function uploadStaffTuDocument_(data, user) {
  const dataUrl = String(data.fileDataUrl || '');
  if (!dataUrl || dataUrl.length > 800000) throw apiError_('PAYLOAD_TOO_LARGE', 'Ukuran berkas maksimal 550 KB.');
  const match = dataUrl.match(/^data:(application\/pdf|image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/);
  if (!match) throw apiError_('VALIDATION_ERROR', 'Format berkas harus PDF, JPG, PNG, atau WebP.');
  const bytes = Utilities.base64Decode(match[2]);
  if (!bytes || !bytes.length || bytes.length > 550000) throw apiError_('PAYLOAD_TOO_LARGE', 'Ukuran berkas maksimal 550 KB.');
  const rawName = String(data.fileName || 'dokumen');
  const safeName = rawName.replace(/[^A-Za-z0-9._ -]/g, '_').slice(0, 100) || 'dokumen';
  let file;
  try { file = getLoginImageFolder_().createFile(Utilities.newBlob(bytes, match[1], safeName)); }
  catch (error) { throw apiError_('DRIVE_UPLOAD_FAILED', 'Berkas gagal disimpan ke Google Drive sekolah.'); }
  try {
    file.setDescription('SIAKAD_STAF_TU_DOCUMENT:' + String(user.userId || ''));
  } catch (error) {
    try { file.setTrashed(true); } catch (cleanupError) { console.warn('Berkas gagal dibersihkan setelah penanda keamanan gagal.'); }
    throw apiError_('DRIVE_UPLOAD_FAILED', 'Berkas gagal diamankan setelah diunggah ke Google Drive sekolah.');
  }
  try {
    addLog_(user, 'UPLOAD', 'DokumenStafTU', file.getId(), { fileName: safeName, mimeType: match[1], size: bytes.length });
  } catch (error) {
    try { file.setTrashed(true); } catch (cleanupError) { console.warn('Berkas gagal dibersihkan setelah audit gagal.'); }
    throw apiError_('AUDIT_LOG_FAILED', 'Unggahan dibatalkan karena audit log gagal.');
  }
  return {
    fileId: file.getId(), name: safeName, mimeType: match[1], size: bytes.length,
    url: 'https://drive.google.com/uc?export=download&id=' + encodeURIComponent(file.getId())
  };
}

function staffTuDocumentValueReferencesFile_(value, fileId, depth) {
  // Jika struktur terlalu dalam untuk diperiksa, anggap masih direferensikan.
  // Pemeriksaan penghapusan harus fail-closed agar berkas tidak hilang karena batas rekursi.
  if (depth > 12) return true;
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return value.indexOf(fileId) !== -1;
  if (Array.isArray(value)) {
    return value.some(function (item) {
      return staffTuDocumentValueReferencesFile_(item, fileId, depth + 1);
    });
  }
  if (typeof value === 'object') {
    return Object.keys(value).some(function (key) {
      if (String(key).toLowerCase() === 'fileid' && String(value[key] || '') === fileId) return true;
      return staffTuDocumentValueReferencesFile_(value[key], fileId, depth + 1);
    });
  }
  return false;
}

function staffTuDocumentIsReferenced_(fileId) {
  // Semua dokumen GTK, pendaftar SPMB, dan arsip siswa disimpan sebagai
  // payload modul di DataSIAKAD. Periksa seluruh modul agar file bersama
  // tidak terhapus hanya karena satu formulir mengganti lampirannya.
  return getRows_('DataSIAKAD').some(function (row) {
    const payload = String(row.payloadJson || '');
    if (!payload) return false;
    if (payload.indexOf(fileId) === -1) return false;
    try {
      return staffTuDocumentValueReferencesFile_(JSON.parse(payload), fileId, 0);
    } catch (error) {
      // Payload yang tidak dapat dibaca diperlakukan sebagai referensi
      // potensial: lebih aman mempertahankan berkas daripada menghapusnya.
      return true;
    }
  });
}

function deleteStaffTuDocument_(data, user) {
  const fileId = requiredString_(data.fileId, 'ID berkas', 160);
  return withWriteLock_(function () {
    if (staffTuDocumentIsReferenced_(fileId)) {
      return { deleted: false, referenced: true, fileId: fileId,
        message: 'Berkas masih digunakan oleh data GTK, SPMB, atau arsip siswa sehingga dipertahankan.' };
    }
    let file;
    try {
      file = DriveApp.getFileById(fileId);
      if (String(file.getDescription() || '').indexOf('SIAKAD_STAF_TU_DOCUMENT:') !== 0) {
        throw apiError_('FORBIDDEN', 'Berkas bukan dokumen yang dikelola modul Staf TU.');
      }
      const folder = getLoginImageFolder_();
      const parents = file.getParents();
      let belongsToSchoolFolder = false;
      while (parents.hasNext()) {
        if (String(parents.next().getId()) === String(folder.getId())) { belongsToSchoolFolder = true; break; }
      }
      if (!belongsToSchoolFolder) throw apiError_('FORBIDDEN', 'Berkas tidak berada pada folder dokumen sekolah.');
      file.setTrashed(true);
    } catch (error) {
      if (error && error.apiCode) throw error;
      throw apiError_('DRIVE_DELETE_FAILED', 'Berkas tidak dapat dihapus dari Google Drive.');
    }
    try { addLog_(user, 'DELETE', 'DokumenStafTU', fileId, {}); }
    catch (error) { console.warn('Audit penghapusan dokumen Staf TU tidak berhasil ditulis.'); }
    return { deleted: true, fileId: fileId };
  });
}

function staffTuFindStudentDocumentArchiveRows_(studentId) {
  const targetId = String(studentId || '').trim();
  if (!targetId) return [];
  return getRows_('DataSIAKAD').filter(function (row) {
    if (String(row.moduleKey || '') !== 'stafftu.documents') return false;
    const payload = parseSIAKADPayload_(row);
    return String(payload.studentId || payload.id || '').trim() === targetId;
  });
}

function acceptStaffTuApplicant_(data, user) {
  const applicantId = requiredString_(data.id, 'ID pendaftar', 160);
  const classId = requiredString_(data.classId, 'Kelas masuk', 100);
  return withWriteLock_(function () {
    const recordId = 'stafftu.applicants::' + applicantId;
    const rows = getRows_('DataSIAKAD').filter(function (row) {
      return String(row.moduleKey) === 'stafftu.applicants' && String(row.recordId) === recordId;
    });
    if (rows.length > 1) throw apiError_('DATA_INCONSISTENT', 'ID pendaftar terduplikasi.');
    if (!rows.length) throw apiError_('NOT_FOUND', 'Data pendaftar tidak ditemukan.');
    const applicantRow = rows[0];
    const applicant = parseSIAKADPayload_(applicantRow);

    if (String(applicant.status || '') === 'Diterima' && applicant.studentId) {
      const existingStudent = findUniqueEntityById_('Siswa', applicant.studentId);
      if (!existingStudent) {
        throw apiError_('DATA_INCONSISTENT', 'Pendaftar sudah diterima tetapi data master siswanya tidak ditemukan.');
      }

      // Backfill arsip untuk penerimaan lama yang terjadi sebelum arsip dokumen
      // otomatis dibuat. Baris yang sudah ada tidak pernah ditimpa.
      const archiveRecordId = 'stafftu.documents::' + applicant.studentId;
      const archiveRows = staffTuFindStudentDocumentArchiveRows_(applicant.studentId);
      if (archiveRows.length > 1) {
        throw apiError_('DATA_INCONSISTENT', 'Arsip dokumen siswa terduplikasi. Periksa DataSIAKAD sebelum melanjutkan.');
      }
      if (!archiveRows.length) {
        const sourceFiles = applicant.docFiles || {};
        ['kk', 'akta', 'ijazah', 'photo'].forEach(function (key) {
          const document = sourceFiles[key];
          if (document && document.fileId) assertStaffTuDocumentUpload_(document);
        });
        const sourceDocs = applicant.docs || {};
        const now = nowIso_();
        const studentDocuments = {
          id: applicant.studentId,
          studentId: applicant.studentId,
          nis: existingStudent.nis || applicant.generatedNis || '',
          fullName: existingStudent.fullName || applicant.fullName || '',
          documents: {
            kk: Boolean(sourceDocs.kk),
            akta: Boolean(sourceDocs.akta),
            ijazah: Boolean(sourceDocs.ijazah),
            photo: Boolean(sourceDocs.photo)
          },
          files: sourceFiles,
          sourceApplicantId: applicantId,
          createdAt: now,
          updatedAt: now,
          updatedBy: user.fullName || user.username || user.userId
        };
        appendRecords_('DataSIAKAD', [{
          recordId: archiveRecordId,
          moduleKey: 'stafftu.documents',
          payloadJson: JSON.stringify(studentDocuments),
          createdAt: now,
          createdBy: user.userId,
          updatedAt: now,
          updatedBy: user.userId
        }]);
        addLog_(user, 'BACKFILL_SPMB_DOCUMENT_ARCHIVE', 'Siswa', applicant.studentId, {
          applicantId: applicantId,
          nis: studentDocuments.nis
        });
      }
      return { applicant: applicant, student: existingStudent, alreadyAccepted: true,
        archiveCreated: archiveRows.length === 0 };
    }
    if (String(applicant.status || '') !== 'Disetujui') {
      throw apiError_('CONFLICT', 'Pendaftar harus disetujui Kepala TU sebelum ditetapkan sebagai siswa.');
    }
    const docs = applicant.docs || {};
    if (!['kk', 'akta', 'ijazah', 'photo'].every(function (key) { return Boolean(docs[key]); })) {
      throw apiError_('VALIDATION_ERROR', 'Kelengkapan berkas pendaftar belum terpenuhi.');
    }
    if (applicant.docFiles && applicant.docFiles.photo && applicant.docFiles.photo.fileId) {
      assertStaffTuPhotoUpload_(applicant.docFiles.photo);
    }

    const classRecord = findUniqueEntityById_('Kelas', classId);
    if (!classRecord || !toBoolean_(classRecord.isActive)) throw apiError_('VALIDATION_ERROR', 'Kelas masuk tidak ditemukan atau tidak aktif.');
    if (String(classRecord.tingkat || '').toUpperCase() !== 'X') {
      throw apiError_('VALIDATION_ERROR', 'Siswa baru SPMB harus ditempatkan pada kelas X.');
    }
    const major = findUniqueEntityById_('Jurusan', classRecord.jurusanId);
    if (!major || !toBoolean_(major.isActive) ||
        String(major.code || '').trim().toUpperCase() !== String(applicant.major || '').trim().toUpperCase()) {
      throw apiError_('VALIDATION_ERROR', 'Jurusan kelas masuk harus sesuai pilihan jurusan pendaftar.');
    }

    const registrationDate = String(applicant.date || '').slice(0, 10);
    const yearCode = /^\d{4}-\d{2}-\d{2}$/.test(registrationDate)
      ? registrationDate.slice(2, 4) : String(new Date().getFullYear()).slice(2, 4);
    const usedNis = Object.create(null);
    getRows_('Siswa').forEach(function (student) {
      const value = String(student.nis || '').trim();
      if (value) usedNis[value] = true;
    });
    getRows_('DataSIAKAD').filter(function (row) {
      return String(row.moduleKey) === 'stafftu.applicants';
    }).forEach(function (row) {
      const item = parseSIAKADPayload_(row);
      const value = String(item.generatedNis || '').trim();
      if (value) usedNis[value] = true;
    });
    let serial = 1;
    let nis = yearCode + String(serial).padStart(5, '0');
    while (usedNis[nis]) {
      serial += 1;
      if (serial > 99999) throw apiError_('CONFLICT', 'Nomor NIS tahun ini sudah mencapai batas.');
      nis = yearCode + String(serial).padStart(5, '0');
    }

    const now = nowIso_();
    const student = {
      studentId: makeId_(), nis: nis, nisn: String(applicant.nisn || '').trim(),
      fullName: requiredString_(applicant.fullName, 'Nama siswa', 150),
      gender: String(applicant.gender || '').toUpperCase(),
      birthPlace: String(applicant.birthPlace || '').trim(), birthDate: String(applicant.birthDate || ''),
      address: String(applicant.address || '').trim(), classId: classId,
      enrollmentYear: String(classRecord.academicYear || '').slice(0, 4),
      isActive: true, createdAt: now, updatedAt: now
    };
    normalizeEntityDefaults_('Siswa', student);
    validateEntityRecord_('Siswa', student, null);
    assertUniqueEntity_('Siswa', student, null);

    const updatedApplicant = Object.assign({}, applicant, {
      status: 'Diterima', generatedNis: nis, studentId: student.studentId,
      assignedClassId: classId, assignedClassName: classRecord.className,
      acceptedAt: now, acceptedBy: user.fullName || user.username || user.userId
    });
    const updatedApplicantRow = Object.assign({}, applicantRow, {
      payloadJson: JSON.stringify(updatedApplicant), updatedAt: now, updatedBy: user.userId
    });

    const documentFiles = applicant.docFiles || {};
    ['kk', 'akta', 'ijazah', 'photo'].forEach(function (key) {
      const document = documentFiles[key];
      if (document && document.fileId) assertStaffTuDocumentUpload_(document);
    });
    const studentDocuments = {
      id: student.studentId, studentId: student.studentId, nis: student.nis,
      fullName: student.fullName, documents: {
        kk: Boolean(docs.kk), akta: Boolean(docs.akta),
        ijazah: Boolean(docs.ijazah), photo: Boolean(docs.photo)
      },
      files: documentFiles, sourceApplicantId: applicantId,
      createdAt: now, updatedAt: now,
      updatedBy: user.fullName || user.username || user.userId
    };
    const studentDocumentsRow = {
      recordId: 'stafftu.documents::' + student.studentId,
      moduleKey: 'stafftu.documents', payloadJson: JSON.stringify(studentDocuments),
      createdAt: now, createdBy: user.userId, updatedAt: now, updatedBy: user.userId
    };
    let studentCreated = false;
    let documentsCreated = false;
    let applicantUpdated = false;
    try {
      appendRecords_('Siswa', [student]);
      studentCreated = true;
      appendRecords_('DataSIAKAD', [studentDocumentsRow]);
      documentsCreated = true;
      writeRecord_('DataSIAKAD', applicantRow._rowNumber, updatedApplicantRow);
      applicantUpdated = true;
      addLog_(user, 'ACCEPT_SPMB', 'Siswa', student.studentId, {
        applicantId: applicantId, nis: nis, classId: classId
      });
    } catch (error) {
      let rollbackError = null;
      if (applicantUpdated) {
        try { writeRecord_('DataSIAKAD', applicantRow._rowNumber, applicantRow); }
        catch (restoreError) { rollbackError = restoreError; }
      }
      if (documentsCreated) {
        try {
          const insertedDocuments = getRows_('DataSIAKAD').filter(function (row) {
            return String(row.moduleKey) === 'stafftu.documents' && String(row.recordId) === studentDocumentsRow.recordId;
          });
          insertedDocuments.forEach(function (row) { deleteRecord_('DataSIAKAD', row._rowNumber); });
        } catch (removeError) { rollbackError = rollbackError || removeError; }
      }
      if (studentCreated) {
        try {
          const inserted = findUniqueEntityById_('Siswa', student.studentId);
          if (inserted) deleteRecord_('Siswa', inserted._rowNumber);
        } catch (removeError) { rollbackError = rollbackError || removeError; }
      }
      if (rollbackError) {
        throw apiError_('SAVE_INCONSISTENT', 'Penerimaan SPMB gagal dan pemulihan otomatis tidak tuntas. Periksa master Siswa, arsip dokumen, dan daftar pendaftar.');
      }
      throw error;
    }
    return { applicant: updatedApplicant, student: student, alreadyAccepted: false };
  });
}

function uploadLearningAttachment_(data, user) {
  const assignmentId = requiredString_(data.assignmentId, 'Penugasan', 120);
  if (normalizeRoleList_(user.roles).indexOf('ADMIN') === -1) {
    const assignment = getRows_('Pengampu').find(function (item) {
      return String(item.assignmentId) === assignmentId && String(item.teacherId) === String(user.userId);
    });
    if (!assignment) throw apiError_('FORBIDDEN', 'Lampiran hanya dapat diunggah untuk penugasan guru sendiri.');
  }
  const dataUrl = String(data.fileDataUrl || '');
  if (dataUrl.length > 2200000) throw apiError_('PAYLOAD_TOO_LARGE', 'Lampiran terlalu besar. Batas maksimal 1,5 MB.');
  const match = dataUrl.match(/^data:(application\/pdf|image\/(?:jpeg|png|webp)|text\/plain);base64,([A-Za-z0-9+/]+={0,2})$/);
  if (!match) throw apiError_('VALIDATION_ERROR', 'Format lampiran tidak didukung. Gunakan PDF, JPG, PNG, WebP, atau teks.');
  const bytes = Utilities.base64Decode(match[2]);
  if (!bytes || !bytes.length || bytes.length > 1500000) throw apiError_('PAYLOAD_TOO_LARGE', 'Ukuran lampiran maksimal 1,5 MB.');
  const rawName = String(data.fileName || 'materi-pembelajaran');
  const safeName = rawName.replace(/[^A-Za-z0-9._ -]/g, '_').slice(0, 100) || 'materi-pembelajaran';
  const blob = Utilities.newBlob(bytes, match[1], safeName);
  let file;
  try { file = getLoginImageFolder_().createFile(blob); }
  catch (error) { throw apiError_('DRIVE_UPLOAD_FAILED', 'Lampiran gagal disimpan ke Google Drive.'); }
  try {
    addLog_(user, 'UPLOAD', 'LampiranPembelajaran', file.getId(), { assignmentId: assignmentId, fileName: safeName });
  } catch (error) {
    try { file.setTrashed(true); } catch (cleanupError) { console.warn('Lampiran gagal dibersihkan setelah audit gagal.'); }
    throw error;
  }
  return {
    name: safeName, type: match[1], size: bytes.length, fileId: file.getId(),
    url: 'https://drive.google.com/uc?export=download&id=' + encodeURIComponent(file.getId())
  };
}

function uploadKepalaTULetterBranding_(data, user) {
  const allowedFields = ['letterhead', 'principalSignature', 'schoolStamp'];
  const field = requiredString_(data.field, 'Jenis gambar', 40);
  if (allowedFields.indexOf(field) === -1) throw apiError_('VALIDATION_ERROR', 'Jenis gambar surat tidak dikenal.');
  const dataUrl = String(data.imageDataUrl || '');
  if (dataUrl.length > 800000) throw apiError_('PAYLOAD_TOO_LARGE', 'Gambar terlalu besar. Optimalkan gambar sebelum diunggah.');
  const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/);
  if (!match) throw apiError_('VALIDATION_ERROR', 'Format gambar tidak valid. Gunakan JPG, PNG, atau WebP.');
  const bytes = Utilities.base64Decode(match[2]);
  if (!bytes || !bytes.length || bytes.length > 600000) throw apiError_('PAYLOAD_TOO_LARGE', 'Ukuran gambar maksimal 600 KB setelah optimasi.');
  const safeName = String(data.fileName || field).replace(/\.[^.]*$/, '').replace(/[^A-Za-z0-9._ -]/g, '_').slice(0, 70) || field;
  const blob = Utilities.newBlob(bytes, match[1], safeName + '.' + (match[1] === 'image/png' ? 'png' : match[1] === 'image/webp' ? 'webp' : 'jpg'));
  let file;
  try {
    file = getLoginImageFolder_().createFile(blob);
  } catch (error) {
    const detail = String(error && error.message ? error.message : error).slice(0, 180);
    throw apiError_('DRIVE_UPLOAD_FAILED', 'Gambar surat gagal disimpan ke Google Drive. Detail: ' + detail);
  }
  const record = {
    id: field, field: field, name: file.getName(), fileId: file.getId(),
    url: 'https://drive.google.com/uc?export=view&id=' + encodeURIComponent(file.getId()),
    mimeType: match[1], updatedAt: nowIso_(), updatedBy: user.userId
  };
  try {
    saveSIAKADRecord_({ moduleKey: 'kepalatu.letterBranding', record: record }, user);
  } catch (error) {
    try { file.setTrashed(true); } catch (cleanupError) { console.warn('Gambar surat yatim tidak dapat dibersihkan: ' + cleanupError.message); }
    throw error;
  }
  const previousFileId = String(data.previousFileId || '');
  if (previousFileId && previousFileId !== record.fileId) {
    try { DriveApp.getFileById(previousFileId).setTrashed(true); } catch (cleanupError) { console.warn('Gambar surat lama tidak dapat dipindahkan ke Sampah.'); }
  }
  return record;
}

function deleteKepalaTULetterBranding_(data, user) {
  const field = requiredString_(data.field, 'Jenis gambar', 40);
  const allowedFields = ['letterhead', 'principalSignature', 'schoolStamp'];
  if (allowedFields.indexOf(field) === -1) throw apiError_('VALIDATION_ERROR', 'Jenis gambar surat tidak dikenal.');
  const current = listSIAKADRecords_({ moduleKey: 'kepalatu.letterBranding' }, user).records.find(function (item) { return item.id === field; });
  if (!current) return { deleted: true, field: field };
  if (current.fileId) {
    try { DriveApp.getFileById(current.fileId).setTrashed(true); }
    catch (error) { throw apiError_('DRIVE_DELETE_FAILED', 'Gambar belum dapat dihapus dari Google Drive.'); }
  }
  deleteSIAKADRecord_({ moduleKey: 'kepalatu.letterBranding', id: field }, user);
  return { deleted: true, field: field };
}

function getPresensiModuleRows_(moduleKey) {
  return getRows_('DataSIAKAD').filter(function (row) {
    return String(row.moduleKey || '') === String(moduleKey);
  }).map(function (row) {
    const record = parseSIAKADPayload_(row);
    if (!record.id) record.id = String(row.recordId || '');
    record._rowNumber = row._rowNumber;
    return record;
  });
}

function getPresensiConfig_() {
  return getPresensiModuleRows_('presensi.config').find(function (row) {
    return String(row.id) === 'attendance-rules';
  }) || { rules: {} };
}

function savePresensiRecord_(record, user) {
  return withWriteLock_(function () {
    const attendanceRows = getRows_('DataSIAKAD').filter(function (row) {
      return String(row.moduleKey || '') === 'presensi.records';
    });
    const selfieFileId = String(record.selfieFileId || '').trim();
    if (selfieFileId && attendanceRows.some(function (row) {
      const existing = parseSIAKADPayload_(row);
      return String(existing.selfieFileId || '').trim() === selfieFileId;
    })) {
      throw apiError_('SELFIE_ALREADY_USED', 'Foto selfie ini sudah pernah digunakan untuk presensi PKL. Silakan unggah selfie baru.');
    }
    const sameAttendanceAlreadyExists = attendanceRows.some(function (row) {
      const existing = parseSIAKADPayload_(row);
      const samePersonDateTarget = String(existing.personId || '') === String(record.personId || '') &&
        String(existing.date || '') === String(record.date || '') &&
        String(existing.target || '') === String(record.target || '');
      if (!samePersonDateTarget) return false;
      return String(existing.action || '') === String(record.action || '');
    });
    if (sameAttendanceAlreadyExists) {
      throw apiError_('DUPLICATE_ATTENDANCE', 'Presensi untuk orang ini sudah tercatat pada tanggal dan sesi tersebut.');
    }
    const recordId = 'presensi.records::' + record.id;
    const duplicateIds = attendanceRows.filter(function (row) {
      return String(row.recordId) === recordId;
    });
    if (duplicateIds.length) throw apiError_('DUPLICATE_ATTENDANCE', 'ID catatan presensi sudah digunakan.');
    const now = nowIso_();
    appendRecords_('DataSIAKAD', [{
      recordId: recordId, moduleKey: 'presensi.records', payloadJson: JSON.stringify(record),
      createdAt: now, createdBy: user.userId, updatedAt: now, updatedBy: user.userId
    }]);
    try { addLog_(user, 'CREATE', 'Presensi', record.id, { target: record.target, action: record.action, status: record.status, date: record.date }); }
    catch (error) { console.warn('Log audit presensi tidak dapat ditulis.'); }
    return { saved: true, record: record };
  });
}

function getAttendancePerson_(data, user, target) {
  const roles = normalizeRoleList_(user.roles);
  const userIsAdmin = roles.indexOf('ADMIN') !== -1;
  const mayManageOthers = userIsAdmin ||
    roles.indexOf('WAKA_KURIKULUM') !== -1 ||
    roles.indexOf('STAF_TU') !== -1;
  const attendanceTarget = String(target || '').toUpperCase();
  if (['SISWA', 'MAPEL', 'PKL', 'GURU', 'DINAS'].indexOf(attendanceTarget) === -1) {
    throw apiError_('VALIDATION_ERROR', 'Jenis presensi tidak dikenal.');
  }

  // Employee sessions must resolve the authenticated employee first, including
  // accounts that also carry a SISWA role.
  if (['GURU', 'DINAS'].indexOf(attendanceTarget) !== -1 && !data.personId) {
    const employeeRoles = [
      'ADMIN', 'GURU_MAPEL', 'WALI_KELAS', 'GURU_BK', 'STAF_TU', 'KEPALA_TU',
      'BENDAHARA', 'KEPALA_SEKOLAH', 'WAKA_KURIKULUM', 'WAKA_KESISWAAN',
      'WAKASEK_HUBIN', 'KAPROG'
    ];
    if (!employeeRoles.some(function (role) { return roles.indexOf(role) !== -1; })) {
      throw apiError_('FORBIDDEN', 'Akun ini tidak memiliki akses presensi pegawai.');
    }
    const employee = getRows_('Users').find(function (row) { return String(row.userId) === String(user.userId); }) || {};
    if (!employee.userId) throw apiError_('NOT_FOUND', 'Akun pegawai tidak ditemukan pada master Users.');
    return {
      personType: 'GURU', personId: employee.userId,
      personName: employee.fullName || user.fullName || user.username,
      fullName: employee.fullName || user.fullName || user.username,
      username: employee.username || user.username,
      roleLabel: parseJsonArray_(employee.roles).join(', '), target: attendanceTarget
    };
  }

  if (roles.indexOf('SISWA') !== -1 && !userIsAdmin) {
    if (['SISWA', 'MAPEL', 'PKL'].indexOf(attendanceTarget) === -1) {
      throw apiError_('FORBIDDEN', 'Akun siswa tidak dapat mengisi presensi pegawai.');
    }
    const student = getStudentRecordForAccount_(user);
    if (!student) throw apiError_('NOT_FOUND', 'Data siswa untuk akun ini belum ditemukan.');
    if (data.personId && String(data.personId) !== String(student.studentId)) {
      throw apiError_('FORBIDDEN', 'Akun siswa hanya dapat mengisi presensi dirinya sendiri.');
    }
    const classRow = getRows_('Kelas').find(function (row) { return String(row.classId) === String(student.classId); }) || {};
    return {
      personType: 'SISWA', personId: student.studentId, personName: student.fullName,
      fullName: student.fullName, username: user.username, nis: student.nis,
      classId: student.classId, className: classRow.className || '',
      enrollmentYear: student.enrollmentYear, target: attendanceTarget
    };
  }

  if (!mayManageOthers) throw apiError_('FORBIDDEN', 'Akun ini tidak memiliki kewenangan memilih orang lain untuk presensi.');
  const personId = requiredString_(data.personId, 'Identitas orang', 100);
  if (['SISWA', 'MAPEL', 'PKL'].indexOf(attendanceTarget) !== -1) {
    const student = getRows_('Siswa').find(function (row) { return String(row.studentId) === personId; });
    if (!student) throw apiError_('NOT_FOUND', 'Data siswa tidak ditemukan pada master Google Sheets.');
    const classRow = getRows_('Kelas').find(function (row) { return String(row.classId) === String(student.classId); }) || {};
    return {
      personType: 'SISWA', personId: student.studentId, personName: student.fullName,
      fullName: student.fullName, username: '', nis: student.nis,
      classId: student.classId, className: classRow.className || '',
      enrollmentYear: student.enrollmentYear, target: attendanceTarget
    };
  }
  const staff = getRows_('Users').find(function (row) { return String(row.userId) === personId; });
  if (!staff) throw apiError_('NOT_FOUND', 'Data pegawai tidak ditemukan pada master akun Google Sheets.');
  return {
    personType: 'GURU', personId: staff.userId, personName: staff.fullName,
    fullName: staff.fullName, username: staff.username,
    roleLabel: parseJsonArray_(staff.roles).join(', '), target: attendanceTarget
  };
}

function haversineMeters_(leftLat, leftLng, rightLat, rightLng) {
  const rad = Math.PI / 180;
  const dLat = (rightLat - leftLat) * rad;
  const dLng = (rightLng - leftLng) * rad;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(leftLat * rad) * Math.cos(rightLat * rad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function assertInsideSchoolFence_(data, config) {
  const fence = config.schoolFence || {};
  const lat = Number(data.latitude);
  const lng = Number(data.longitude);
  const accuracy = Number(data.accuracy);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 ||
      !Number.isFinite(lng) || lng < -180 || lng > 180) {
    throw apiError_('LOCATION_REQUIRED', 'Koordinat GPS wajib valid untuk presensi.');
  }
  const maxAccuracy = Number((config.rules || {}).pklGpsMaxAccuracy || 100);
  if (!Number.isFinite(accuracy) || accuracy <= 0 || accuracy > maxAccuracy) {
    throw apiError_('LOCATION_ACCURACY', 'Akurasi GPS belum mencukupi. Coba ambil lokasi di area terbuka.');
  }
  if (!Number.isFinite(Number(fence.latitude)) || !Number.isFinite(Number(fence.longitude))) {
    throw apiError_('SCHOOL_GEOFENCE_NOT_SET', 'Titik geofence sekolah belum diatur. Atur melalui menu Keamanan QR.');
  }
  const radius = Number(fence.radius || (config.rules || {}).defaultGeofenceRadius || 120);
  const distance = haversineMeters_(Number(fence.latitude), Number(fence.longitude), lat, lng);
  if (distance > radius) throw apiError_('OUTSIDE_GEOFENCE', 'Lokasi berada di luar area presensi sekolah (' + Math.round(distance) + ' m dari titik sekolah).');
  return { distanceMeters: Math.round(distance), accuracy: Number.isFinite(accuracy) ? accuracy : null };
}

function findActivePresensiSession_(payload) {
  const session = getPresensiModuleRows_('presensi.sessions').find(function (row) {
    return String(row.id || row.sessionId) === String(payload.sessionId) &&
      String(row.status || '').toUpperCase() === 'AKTIF';
  });
  if (!session) throw apiError_('SESSION_NOT_FOUND', 'Sesi presensi tidak ditemukan atau sudah ditutup.');
  if (String(session.nonce || '') !== String(payload.nonce || '')) throw apiError_('INVALID_QR', 'Kunci QR tidak sesuai dengan sesi server.');
  const slot = Number(payload.slot);
  const currentSlot = Math.floor(Date.now() / 15000);
  if (!Number.isInteger(slot) || currentSlot - slot < 0 || currentSlot - slot > 1) throw apiError_('EXPIRED_QR', 'QR telah kedaluwarsa. Pindai kode terbaru.');
  if (String(session.target || '') !== String(payload.target || '') || String(session.action || '') !== String(payload.action || '')) {
    throw apiError_('INVALID_QR', 'QR tidak sesuai dengan sesi presensi yang aktif.');
  }
  if (String(session.target || '') === 'SISWA') {
    const creator = getRows_('Users').find(function (item) {
      return String(item.userId || '') === String(session.createdBy || '');
    });
    if (!creator || !toBoolean_(creator.isActive)) {
      throw apiError_('SESSION_NOT_ALLOWED', 'Akun pembuat sesi QR sudah tidak aktif.');
    }
    const creatorRoles = normalizeRoleList_(creator.roles);
    const canManageAllSessions = creatorRoles.indexOf('ADMIN') !== -1 || creatorRoles.indexOf('WAKA_KURIKULUM') !== -1;
    if (!canManageAllSessions && !hasActivePiketAssignment_(creator.username, new Date())) {
      throw apiError_('SESSION_NOT_ALLOWED', 'Masa tugas Guru Piket untuk sesi QR ini sudah berakhir.');
    }
  }
  const expiresAt = Number(session.expiresAt || 0);
  if (expiresAt && Date.now() > expiresAt) throw apiError_('SESSION_EXPIRED', 'Masa sesi presensi telah berakhir.');
  return session;
}

function submitPresensiQr_(data, user) {
  let payload;
  try { payload = typeof data.qrPayload === 'string' ? JSON.parse(data.qrPayload) : data.qrPayload; }
  catch (error) { throw apiError_('INVALID_QR', 'QR presensi tidak dapat dibaca.'); }
  if (!payload || payload.app !== 'TH-PRESENSI') throw apiError_('INVALID_QR', 'QR bukan kode presensi sekolah.');
  const session = findActivePresensiSession_(payload);
  const target = String(session.target || '');
  const person = getAttendancePerson_(data, user, target);
  if (target === 'MAPEL' && String(person.classId || '') !== String(session.classId || '')) {
    throw apiError_('FORBIDDEN', 'Siswa bukan anggota kelas pada sesi mata pelajaran.');
  }
  if (target === 'PKL') throw apiError_('USE_PKL_CHECKIN', 'Gunakan alur presensi PKL dengan lokasi mitra dan selfie.');
  const attendanceConfig = getPresensiConfig_();
  if (target === 'SISWA' || target === 'MAPEL' || target === 'GURU') {
    assertInsideSchoolFence_(data, attendanceConfig);
  } else if (target === 'DINAS') {
    const latitude = Number(data.latitude);
    const longitude = Number(data.longitude);
    const accuracy = Number(data.accuracy);
    const maxAccuracy = Number((attendanceConfig.rules || {}).pklGpsMaxAccuracy || 100);
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
        !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      throw apiError_('LOCATION_REQUIRED', 'Koordinat GPS untuk presensi dinas luar tidak valid.');
    }
    if (!Number.isFinite(accuracy) || accuracy <= 0 || accuracy > maxAccuracy) {
      throw apiError_('LOCATION_ACCURACY', 'Akurasi GPS belum mencukupi untuk mencatat dinas luar.');
    }
  }
  const date = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  const action = String(session.action || 'MASUK').toUpperCase();
  const nowDate = new Date();
  const currentMinute = Number(Utilities.formatDate(nowDate, Session.getScriptTimeZone(), 'H')) * 60 +
    Number(Utilities.formatDate(nowDate, Session.getScriptTimeZone(), 'm'));
  const rules = getPresensiConfig_().rules || {};
  const startParts = String(rules.schoolStartTime || '07:00').split(':').map(Number);
  const endParts = String(rules.schoolEndTime || '15:00').split(':').map(Number);
  const lateThreshold = (Number(startParts[0] || 7) * 60 + Number(startParts[1] || 0)) + Number(rules.lateToleranceMinutes || 0);
  const endMinute = Number(endParts[0] || 15) * 60 + Number(endParts[1] || 0);
  const status = action === 'PULANG' && currentMinute < endMinute ? 'PULANG_AWAL'
    : action === 'MASUK' && currentMinute > lateThreshold && (target === 'SISWA' || target === 'GURU') ? 'TERLAMBAT'
    : 'HADIR';
  const prior = getPresensiModuleRows_('presensi.records').some(function (row) {
    return String(row.personId || '') === String(person.personId) &&
      String(row.date || '') === date &&
      String(row.target || '') === target &&
      String(row.action || '') === action;
  });
  if (prior) throw apiError_('DUPLICATE_ATTENDANCE', 'Presensi untuk sesi ini sudah tercatat.');
  const now = nowIso_();
  const record = Object.assign({}, person, {
    id: makeId_(), date: date, timestamp: now, at: now,
    target: target, action: action, status: status,
    channel: 'QR DINAMIS + GPS', sessionId: session.id || session.sessionId,
    latitude: Number(data.latitude), longitude: Number(data.longitude),
    locationAccuracy: Number(data.accuracy || 0), locationVerified: true,
    classId: session.classId || person.classId || '',
    className: session.className || person.className || '',
    subjectId: session.subjectId || '', subjectName: session.subjectName || '',
    actorUserId: user.userId
  });
  return savePresensiRecord_(record, user);
}

function reviewPresensiRequest_(data, user) {
  const requestId = requiredString_(data.id, 'ID pengajuan', 160);
  const nextStatus = String(data.status || '').trim();
  if (['Disetujui', 'Ditolak', 'Perlu Dilengkapi'].indexOf(nextStatus) === -1) {
    throw apiError_('VALIDATION_ERROR', 'Status keputusan tidak valid.');
  }
  const note = String(data.note || '').slice(0, 1000);
  return withWriteLock_(function () {
    const row = getRows_('DataSIAKAD').find(function (item) {
      return String(item.moduleKey) === 'presensi.requests' && String(item.recordId) === 'presensi.requests::' + requestId;
    });
    if (!row) throw apiError_('NOT_FOUND', 'Pengajuan presensi tidak ditemukan.');
    const request = parseSIAKADPayload_(row);
    const roles = normalizeRoleList_(user.roles);
    const isAdmin = roles.indexOf('ADMIN') !== -1;
    const currentStatus = String(request.status || '').trim();
    if (['Disetujui', 'Ditolak'].indexOf(currentStatus) !== -1) {
      throw apiError_('CONFLICT', 'Pengajuan presensi ini sudah diputuskan dan tidak dapat diverifikasi ulang.');
    }
    const allowed = isAdmin ||
      (request.personType === 'SISWA' && roles.indexOf('WAKA_KESISWAAN') !== -1) ||
      (request.personType !== 'SISWA' && roles.indexOf('WAKA_KURIKULUM') !== -1) ||
      (request.type === 'Verifikasi PKL' && roles.indexOf('WAKASEK_HUBIN') !== -1) ||
      (roles.indexOf('WALI_KELAS') !== -1 && String(request.classId || '') === String(user.classId || ''));
    if (!allowed) throw apiError_('FORBIDDEN', 'Role ini tidak berwenang memutuskan pengajuan presensi tersebut.');
    request.status = nextStatus;
    request.reviewNote = note;
    request.reviewedAt = nowIso_();
    request.reviewedBy = user.fullName || user.username;
    writeRecord_('DataSIAKAD', row._rowNumber, Object.assign({}, row, {
      payloadJson: JSON.stringify(request), updatedAt: nowIso_(), updatedBy: user.userId
    }));
    try {
      appendRecords_('DataSIAKAD', [{
        recordId: 'presensi.audit::' + makeId_(), moduleKey: 'presensi.audit',
        payloadJson: JSON.stringify({
          id: makeId_(), action: 'Verifikasi pengajuan presensi', requestId: requestId,
          status: nextStatus, performedBy: user.fullName || user.username,
          date: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd'),
          detail: request.personName + ' · ' + request.type + ' · ' + nextStatus
        }),
        createdAt: nowIso_(), createdBy: user.userId, updatedAt: nowIso_(), updatedBy: user.userId
      }]);
    } catch (error) { console.warn('Audit verifikasi pengajuan presensi gagal ditulis: ' + error.message); }
    return { id: requestId, request: request };
  });
}

function submitManualPresensi_(data, user) {
  const target = String(data.target || 'SISWA');
  const person = getAttendancePerson_(data, user, target);
  const date = requiredString_(data.date, 'Tanggal presensi', 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw apiError_('VALIDATION_ERROR', 'Format tanggal presensi tidak valid.');
  const status = String(data.status || '').toUpperCase();
  const allowed = ['HADIR', 'SAKIT', 'IZIN', 'ALPA', 'TERLAMBAT', 'PULANG_AWAL', 'DISPENSASI'];
  if (allowed.indexOf(status) === -1) throw apiError_('VALIDATION_ERROR', 'Status presensi manual tidak valid.');
  const reason = requiredString_(data.reason || (status === 'HADIR' ? 'Input manual petugas piket' : ''), 'Alasan presensi', 500);
  const actor = getRows_('Users').find(function (row) { return String(row.userId) === String(user.userId); }) || {};
  const record = Object.assign({}, person, {
    id: makeId_(), date: date, timestamp: nowIso_(), at: nowIso_(),
    target: target, action: String(data.action || 'HARIAN').toUpperCase(), status: status,
    channel: 'INPUT MANUAL PETUGAS', detail: reason, actorUserId: user.userId,
    actor: actor.fullName || user.fullName || user.username,
    classId: data.classId || person.classId || '', className: data.className || person.className || '',
    latitude: Number.isFinite(Number(data.latitude)) ? Number(data.latitude) : null,
    longitude: Number.isFinite(Number(data.longitude)) ? Number(data.longitude) : null,
    locationAccuracy: Number.isFinite(Number(data.accuracy)) ? Number(data.accuracy) : null,
    locationVerified: target === 'DINAS' ? Boolean(Number.isFinite(Number(data.latitude)) && Number.isFinite(Number(data.longitude))) : false
  });
  return savePresensiRecord_(record, user);
}

function uploadPresensiSelfie_(data, user) {
  const roles = normalizeRoleList_(user.roles);
  const isStudentAccount = roles.indexOf('SISWA') !== -1 && roles.indexOf('ADMIN') === -1;
  const student = isStudentAccount
    ? getStudentRecordForAccount_(user)
    : getRows_('Siswa').find(function (row) { return String(row.studentId) === String(data.personId || ''); });
  if (!student || !isGradeTwelveStudent_({ classId: student.classId })) {
    throw apiError_('FORBIDDEN', 'Selfie presensi PKL hanya dapat diunggah untuk siswa kelas XII yang teridentifikasi.');
  }
  if (isStudentAccount && String(data.personId || student.studentId) !== String(student.studentId)) {
    throw apiError_('FORBIDDEN', 'Akun siswa hanya dapat mengunggah selfie untuk dirinya sendiri.');
  }
  const dataUrl = String(data.imageDataUrl || '');
  if (dataUrl.length > 1800000) throw apiError_('PAYLOAD_TOO_LARGE', 'Foto selfie maksimal 1,2 MB setelah kompresi.');
  const match = dataUrl.match(/^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/);
  if (!match) throw apiError_('VALIDATION_ERROR', 'Format selfie harus JPG, PNG, atau WebP.');
  const bytes = Utilities.base64Decode(match[1]);
  if (!bytes || !bytes.length || bytes.length > 1200000) throw apiError_('PAYLOAD_TOO_LARGE', 'Foto selfie maksimal 1,2 MB setelah kompresi.');
  const safeName = 'presensi-pkl-' + (student ? student.nis : user.username) + '-' + Date.now() + '.jpg';
  const folder = getLoginImageFolder_();
  const file = folder.createFile(Utilities.newBlob(bytes, match[0].indexOf('image/jpeg') === 0 ? 'image/jpeg' : match[0].indexOf('image/png') === 0 ? 'image/png' : 'image/webp', safeName));
  file.setDescription('TH_PRESENSI_PKL_SELFIE|user=' + String(user.userId) + '|person=' + String(student.studentId) + '|created=' + nowIso_());
  try { addLog_(user, 'UPLOAD', 'PresensiPKL', file.getId(), { fileName: safeName }); }
  catch (error) { try { file.setTrashed(true); } catch (cleanupError) {} throw apiError_('AUDIT_LOG_FAILED', 'Unggahan selfie dibatalkan karena audit log gagal.'); }
  return { fileId: file.getId(), fileName: safeName, url: 'https://drive.google.com/uc?export=view&id=' + encodeURIComponent(file.getId()) };
}

function isGradeTwelveStudent_(person) {
  const classRecord = getRows_('Kelas').find(function (row) {
    return String(row.classId) === String(person.classId || '');
  }) || {};
  const level = String(classRecord.tingkat || classRecord.className || person.className || '').toUpperCase();
  return /(^|[^A-Z])XII([^A-Z]|$)/.test(level) || String(classRecord.tingkat || '') === '12';
}

function submitPklPresensi_(data, user) {
  const person = getAttendancePerson_(data, user, 'PKL');
  if (!isGradeTwelveStudent_(person)) throw apiError_('FORBIDDEN', 'Presensi PKL hanya tersedia untuk siswa kelas XII.');
  const siteId = requiredString_(data.siteId, 'Lokasi mitra', 160);
  const site = getPresensiModuleRows_('presensi.pklSites').find(function (row) {
    return String(row.id) === siteId && String(row.status || 'Aktif') === 'Aktif';
  });
  if (!site) throw apiError_('NOT_FOUND', 'Lokasi mitra PKL tidak ditemukan atau tidak aktif.');
  const studentNis = String(person.nis || '').trim().toLowerCase();
  if (!studentNis) throw apiError_('DATA_INCONSISTENT', 'NIS siswa belum tersedia untuk memverifikasi penempatan PKL.');
  const activePlacements = getPresensiModuleRows_('hubin.placements').filter(function (item) {
    return String(item.nis || '').trim().toLowerCase() === studentNis &&
      ['Berjalan', 'Aktif', 'Penempatan'].indexOf(String(item.status || '')) !== -1;
  });
  if (activePlacements.length !== 1) {
    throw apiError_(activePlacements.length ? 'DATA_INCONSISTENT' : 'FORBIDDEN',
      activePlacements.length ? 'Penempatan PKL siswa terdeteksi ganda. Hubungi admin Hubin.' : 'Siswa belum memiliki penempatan PKL aktif.');
  }
  const assignedCompany = String(activePlacements[0].company || '').trim().toLowerCase();
  if (!assignedCompany || assignedCompany !== String(site.name || '').trim().toLowerCase()) {
    throw apiError_('FORBIDDEN', 'Lokasi mitra tidak sesuai dengan penempatan PKL siswa ini.');
  }
  const lat = Number(data.latitude), lng = Number(data.longitude), accuracy = Number(data.accuracy);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    throw apiError_('LOCATION_REQUIRED', 'Koordinat GPS wajib valid untuk presensi PKL.');
  }
  const maxAccuracy = Number((getPresensiConfig_().rules || {}).pklGpsMaxAccuracy || 100);
  if (!Number.isFinite(accuracy) || accuracy <= 0 || accuracy > maxAccuracy) {
    throw apiError_('LOCATION_ACCURACY', 'Akurasi GPS belum mencukupi. Coba lagi di area terbuka.');
  }
  const siteLat = Number(site.latitude), siteLng = Number(site.longitude);
  if (!Number.isFinite(siteLat) || siteLat < -90 || siteLat > 90 || !Number.isFinite(siteLng) || siteLng < -180 || siteLng > 180) {
    throw apiError_('DATA_INCONSISTENT', 'Koordinat lokasi mitra PKL belum valid. Hubungi administrator.');
  }
  const distance = haversineMeters_(siteLat, siteLng, lat, lng);
  const radius = Number(site.radius || 120);
  if (distance > radius) throw apiError_('OUTSIDE_GEOFENCE', 'Lokasi berada di luar geofence mitra PKL (' + Math.round(distance) + ' m).');
  const selfieFileId = requiredString_(data.selfieFileId, 'Selfie PKL', 160);
  let selfie;
  try { selfie = DriveApp.getFileById(selfieFileId); }
  catch (error) { throw apiError_('NOT_FOUND', 'Berkas selfie PKL tidak ditemukan.'); }
  if (selfie.isTrashed()) throw apiError_('NOT_FOUND', 'Berkas selfie tidak tersedia.');
  if (!/^image\\/(jpeg|png|webp)$/i.test(String(selfie.getMimeType() || ''))) {
    throw apiError_('VALIDATION_ERROR', 'Berkas bukti PKL harus berupa foto.');
  }
  const expectedDescription = 'TH_PRESENSI_PKL_SELFIE|user=' + String(user.userId) + '|person=' + String(person.personId) + '|';
  if (String(selfie.getDescription() || '').indexOf(expectedDescription) !== 0) {
    throw apiError_('FORBIDDEN', 'Bukti selfie harus diunggah melalui akun yang sama untuk siswa yang dipilih.');
  }
  const selfieDescription = String(selfie.getDescription() || '');
  const createdMatch = selfieDescription.match(/\|created=([^|]+)$/);
  const selfieCreatedAt = createdMatch ? new Date(createdMatch[1]).getTime() : NaN;
  const selfieAgeMs = Date.now() - selfieCreatedAt;
  if (!Number.isFinite(selfieCreatedAt) || selfieAgeMs < -60000 || selfieAgeMs > 30 * 60 * 1000) {
    throw apiError_('SELFIE_EXPIRED', 'Selfie PKL harus diambil ulang. Foto hanya berlaku selama 30 menit.');
  }
  const parents = selfie.getParents();
  let storedInAttendanceFolder = false;
  while (parents.hasNext()) {
    if (String(parents.next().getId()) === String(getLoginImageFolder_().getId())) storedInAttendanceFolder = true;
  }
  if (!storedInAttendanceFolder) throw apiError_('FORBIDDEN', 'Berkas selfie tidak berada di folder bukti presensi sekolah.');
  const date = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  const action = String(data.action || '').trim().toUpperCase();
  if (['MASUK', 'PULANG'].indexOf(action) === -1) {
    throw apiError_('VALIDATION_ERROR', 'Jenis presensi PKL harus Masuk atau Pulang.');
  }
  const todayRecords = getPresensiModuleRows_('presensi.records').filter(function (row) {
    return String(row.personId || '') === String(person.personId) &&
      String(row.date || '') === date && String(row.target || '') === 'PKL';
  });
  if (todayRecords.some(function (row) { return String(row.action || '').toUpperCase() === 'HARIAN'; })) {
    throw apiError_('LEGACY_ATTENDANCE_EXISTS', 'Presensi PKL hari ini sudah tercatat dengan format lama. Hubungi administrator agar data diperiksa sebelum mencatat Masuk atau Pulang.');
  }
  if (todayRecords.some(function (row) { return String(row.action || '').toUpperCase() === action; })) {
    throw apiError_('DUPLICATE_ATTENDANCE', 'Presensi PKL ' + action.toLowerCase() + ' hari ini sudah tercatat.');
  }
  if (action === 'PULANG' && !todayRecords.some(function (row) { return String(row.action || '').toUpperCase() === 'MASUK'; })) {
    throw apiError_('ATTENDANCE_ORDER', 'Presensi Pulang hanya dapat dicatat setelah presensi Masuk pada hari yang sama.');
  }
  const workHours = Number(data.workHours || 8);
  if (!Number.isFinite(workHours) || workHours < 1 || workHours > 16) {
    throw apiError_('VALIDATION_ERROR', 'Durasi kerja PKL harus antara 1 sampai 16 jam.');
  }
  const now = nowIso_();
  const record = Object.assign({}, person, {
    id: makeId_(), date: date, timestamp: now, at: now, target: 'PKL', action: action, status: 'HADIR',
    channel: 'GPS + SELFIE PKL', siteId: siteId, partnerName: site.name || '',
    latitude: lat, longitude: lng, locationAccuracy: Number.isFinite(accuracy) ? accuracy : null,
    distanceMeters: Math.round(distance), selfieFileId: selfieFileId,
    selfieUrl: 'https://drive.google.com/uc?export=view&id=' + encodeURIComponent(selfieFileId),
    workHours: workHours, activityNote: String(data.note || '').slice(0, 500),
    locationVerified: true, actorUserId: user.userId
  });
  return savePresensiRecord_(record, user);
}

function getSIAKADModulePolicy_(moduleKey, user, action) {
  const key = String(moduleKey || '').trim();
  const policy = SIAKAD_MODULE_ACCESS[key];
  if (!policy) throw apiError_('BAD_REQUEST', 'Modul data SIAKAD tidak terdaftar.');
  const roles = normalizeRoleList_(user && user.roles);
  const allowed = policy[action] || [];
  if (!allowed.some(function (role) { return roles.indexOf(role) !== -1; })) {
    throw apiError_('FORBIDDEN', 'Akun tidak memiliki akses ke data modul ini.');
  }
  return { key: key, roles: roles };
}

function parseSIAKADPayload_(row) {
  try {
    const value = JSON.parse(String(row.payloadJson || '{}'));
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch (error) {
    throw apiError_('DATA_INCONSISTENT', 'Data JSON modul SIAKAD rusak. Periksa baris pada sheet DataSIAKAD.');
  }
}

function getStudentRecordForAccount_(user) {
  const username = String(user && user.username || '').trim();
  if (!username) return null;
  return getRows_('Siswa').find(function (row) {
    return String(row.nis || '').trim() === username || String(row.studentId || '').trim() === String(user.studentId || '');
  }) || null;
}

function hasActivePiketAssignment_(username, at) {
  const normalizedUsername = String(username || '').trim().toLowerCase();
  if (!normalizedUsername) return false;
  const account = getRows_('Users').find(function (item) {
    return String(item.username || '').trim().toLowerCase() === normalizedUsername;
  });
  if (!account || !toBoolean_(account.isActive)) return false;
  const eligibleRoles = ['GURU_MAPEL', 'WALI_KELAS', 'GURU_BK', 'WAKA_KURIKULUM', 'WAKA_KESISWAAN', 'WAKASEK_HUBIN', 'KAPROG'];
  const accountRoles = normalizeRoleList_(account.roles);
  if (!eligibleRoles.some(function (role) { return accountRoles.indexOf(role) !== -1; })) return false;
  const now = at instanceof Date ? at : new Date();
  const today = Utilities.formatDate(now, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  const minute = Number(Utilities.formatDate(now, Session.getScriptTimeZone(), 'H')) * 60 +
    Number(Utilities.formatDate(now, Session.getScriptTimeZone(), 'm'));
  const assignments = getRows_('DataSIAKAD').filter(function (row) {
    return String(row.moduleKey || '') === 'presensi.piketAssignments';
  }).map(parseSIAKADPayload_);
  return assignments.some(function (item) {
    if (String(item.username || '').trim().toLowerCase() !== normalizedUsername) return false;
    if (String(item.status || '') !== 'Aktif' || (String(item.date || '') !== 'ALL' && String(item.date || '') !== today)) return false;
    const start = String(item.startTime || '06:30').split(':').map(Number);
    const end = String(item.endTime || '15:30').split(':').map(Number);
    const startMinute = (Number(start[0]) || 0) * 60 + (Number(start[1]) || 0);
    const endMinute = (Number(end[0]) || 0) * 60 + (Number(end[1]) || 0);
    return minute >= startMinute && minute <= endMinute;
  });
}

function isActiveStudentPiketSessionAllowed_(record, username) {
  return String(record.target || '') === 'SISWA' &&
    String(record.status || '').toUpperCase() === 'AKTIF' &&
    Number(record.expiresAt || 0) > Date.now() &&
    hasActivePiketAssignment_(username, new Date());
}

function listSIAKADRecords_(data, user) {
  const access = getSIAKADModulePolicy_(data.moduleKey, user, 'read');
  const roles = access.roles;
  let records = getRows_('DataSIAKAD').filter(function (row) { return String(row.moduleKey) === access.key; }).map(function (row) {
    const record = parseSIAKADPayload_(row);
    if (!record.id) record.id = String(row.recordId);
    return record;
  });
  if (roles.indexOf('KAPROG') !== -1 && roles.indexOf('ADMIN') === -1 && access.key.indexOf('kaprog.') === 0) {
    const allowedIds = parseJsonArray_(user.jurusanIds).map(String);
    const allowedCodes = getRows_('Jurusan').filter(function (major) {
      return allowedIds.indexOf(String(major.jurusanId)) !== -1 && toBoolean_(major.isActive);
    }).map(function (major) { return String(major.code || '').trim().toUpperCase(); });
    records = records.filter(function (record) {
      return allowedCodes.indexOf(String(record.program || '').trim().toUpperCase()) !== -1;
    });
  }
  if (roles.indexOf('SISWA') !== -1 && roles.indexOf('ADMIN') === -1) {
    const username = String(user.username || '').trim().toLowerCase();
    const student = getStudentRecordForAccount_(user);
    const classId = String(student && student.classId || '');
    if (access.key === 'presensi.records' || access.key === 'presensi.requests') {
      records = records.filter(function (record) {
        return String(record.nis || '').trim().toLowerCase() === username ||
          String(record.username || '').trim().toLowerCase() === username;
      });
    } else if (access.key === 'siswa.pklJournal' || access.key === 'siswa.learningSubmissions') {
      records = records.filter(function (record) {
        return String(record.username || '').trim().toLowerCase() === username;
      });
    } else if (access.key === 'presensi.sessions') {
      records = records.filter(function (record) {
        return isActiveStudentPiketSessionAllowed_(record, username);
      });
    } else if (access.key === 'presensi.pklSites') {
      const placements = getRows_('DataSIAKAD').filter(function (row) { return String(row.moduleKey) === 'hubin.placements'; }).map(parseSIAKADPayload_);
      const currentPlacement = placements.find(function (item) {
        return String(item.nis || '').trim().toLowerCase() === username &&
          ['Berjalan', 'Aktif', 'Penempatan'].indexOf(String(item.status || '')) !== -1;
      });
      const assignedCompany = String(currentPlacement && currentPlacement.company || '').trim().toLowerCase();
      records = assignedCompany ? records.filter(function (site) {
        return String(site.name || '').trim().toLowerCase() === assignedCompany;
      }) : [];
    } else if (access.key === 'siswa.learningMaterials') {
      records = records.filter(function (record) {
        if (String(record.status || '').toUpperCase() !== 'PUBLISHED') return false;
        if (!classId) return String(record.className || '').trim() === String(student && student.className || '').trim();
        return String(record.classId || '') === classId;
      });
    }
  } else if (roles.indexOf('GURU_MAPEL') !== -1 && roles.indexOf('ADMIN') === -1) {
    const username = String(user.username || '').trim().toLowerCase();
    if (access.key === 'presensi.records' || access.key === 'presensi.requests' || access.key === 'presensi.piketAssignments') {
      records = records.filter(function (record) {
        return String(record.username || '').trim().toLowerCase() === username;
      });
    } else if (access.key === 'presensi.sessions') {
      records = records.filter(function (record) { return isActiveStudentPiketSessionAllowed_(record, username); });
    } else if (access.key === 'hubin.mentorAssignments') {
      records = records.filter(function (record) {
        return String(record.username || '').trim().toLowerCase() === username;
      });
    } else if (access.key === 'siswa.learningMaterials') {
      records = records.filter(function (record) {
        return String(record.teacherUsername || '').trim().toLowerCase() === username;
      });
    } else if (access.key === 'siswa.learningSubmissions') {
      records = records.filter(function (record) {
        return String(record.teacherUsername || '').trim().toLowerCase() === username;
      });
    }
  } else {
    const privileged = roles.some(function (role) {
      return ['ADMIN', 'STAF_TU', 'KEPALA_TU', 'BENDAHARA', 'WAKA_KURIKULUM'].indexOf(role) !== -1;
    });
    if (!privileged && (access.key === 'presensi.records' || access.key === 'presensi.requests' || access.key === 'presensi.piketAssignments')) {
      const username = String(user.username || '').trim().toLowerCase();
      records = records.filter(function (record) {
        return String(record.username || '').trim().toLowerCase() === username;
      });
    } else if (!privileged && access.key === 'presensi.sessions') {
      const username = String(user.username || '').trim().toLowerCase();
      records = records.filter(function (record) { return isActiveStudentPiketSessionAllowed_(record, username); });
    }
  }
  return { moduleKey: access.key, records: records };
}

function saveSIAKADRecord_(data, user) {
  const access = getSIAKADModulePolicy_(data.moduleKey, user, 'write');
  const input = data.record;
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw apiError_('VALIDATION_ERROR', 'Data yang disimpan tidak valid.');
  const record = Object.assign({}, input);
  record.id = requiredString_(record.id || makeId_(), 'ID data', 160);
  const roles = access.roles;
  const username = String(user.username || '').trim();
  const isAdmin = roles.indexOf('ADMIN') !== -1;
  if (access.key === 'presensi.requests' && !isAdmin) {
    if (record.username && String(record.username).trim().toLowerCase() !== username.toLowerCase()) throw apiError_('FORBIDDEN', 'Pengajuan hanya boleh dibuat atau diperbarui oleh pemilik akun.');
    record.username = username;
    record.personId = user.userId;
    record.personName = user.fullName || username;
    if (roles.indexOf('SISWA') !== -1) {
      const student = getStudentRecordForAccount_(user);
      if (!student) throw apiError_('NOT_FOUND', 'Data siswa untuk akun ini tidak ditemukan.');
      record.personId = student.studentId;
      record.personName = student.fullName;
      record.nis = student.nis;
      record.classId = student.classId;
    }
  }
  if (access.key === 'siswa.pklJournal' && roles.indexOf('SISWA') !== -1 && !isAdmin) {
    if (record.username && String(record.username).trim().toLowerCase() !== username.toLowerCase()) throw apiError_('FORBIDDEN', 'Jurnal hanya boleh disimpan atas akun siswa yang sedang login.');
    record.username = username;
    const student = getStudentRecordForAccount_(user);
    if (!student) throw apiError_('NOT_FOUND', 'Data siswa untuk akun ini tidak ditemukan.');
    record.studentId = student.studentId;
    record.nis = student.nis;
    record.studentName = student.fullName;
    record.classId = student.classId;
  }
  if (access.key === 'siswa.learningSubmissions' && roles.indexOf('SISWA') !== -1 && !isAdmin) {
    if (record.username && String(record.username).trim().toLowerCase() !== username.toLowerCase()) throw apiError_('FORBIDDEN', 'Pengumpulan hanya boleh dilakukan oleh akun siswa yang sedang login.');
    const parentRows = getRows_('DataSIAKAD').filter(function (row) { return row.moduleKey === 'siswa.learningMaterials'; });
    const parent = parentRows.map(parseSIAKADPayload_).find(function (item) { return String(item.id) === String(record.itemId); });
    const student = getStudentRecordForAccount_(user);
    if (!parent || !student || String(parent.classId || '') !== String(student.classId || '') || String(parent.status || '').toUpperCase() !== 'PUBLISHED') {
      throw apiError_('FORBIDDEN', 'Tugas tidak ditemukan atau tidak ditujukan untuk kelas akun ini.');
    }
    record.username = username;
    record.studentId = student.studentId;
    record.studentName = student.fullName;
    record.classId = student.classId;
    record.className = parent.className || record.className || '';
    record.teacherUsername = parent.teacherUsername;
    record.teacherUserId = parent.teacherUserId;
  }
  if (access.key === 'siswa.learningMaterials' && roles.indexOf('GURU_MAPEL') !== -1 && !isAdmin) {
    if (record.teacherUsername && String(record.teacherUsername).trim().toLowerCase() !== username.toLowerCase()) throw apiError_('FORBIDDEN', 'Guru hanya dapat mengelola materi dan tugas miliknya sendiri.');
    record.teacherUsername = username;
    record.teacherUserId = user.userId;
    const assignment = getRows_('Pengampu').find(function (item) {
      return String(item.assignmentId) === String(record.assignmentId) && String(item.teacherId) === String(user.userId);
    });
    if (!assignment) throw apiError_('FORBIDDEN', 'Penugasan mata pelajaran tidak sesuai akun guru.');
    if (String(record.classId || '') !== String(assignment.classId)) throw apiError_('FORBIDDEN', 'Materi hanya boleh dipasang pada kelas penugasan guru.');
  }
  if (access.key.indexOf('kaprog.') === 0 && access.roles.indexOf('KAPROG') !== -1 && access.roles.indexOf('ADMIN') === -1) {
    const allowedIds = parseJsonArray_(user.jurusanIds).map(String);
    const allowedCodes = getRows_('Jurusan').filter(function (major) {
      return allowedIds.indexOf(String(major.jurusanId)) !== -1 && toBoolean_(major.isActive);
    }).map(function (major) { return String(major.code || '').trim().toUpperCase(); });
    if (allowedCodes.indexOf(String(record.program || '').trim().toUpperCase()) === -1) {
      throw apiError_('FORBIDDEN', 'Program keahlian di luar cakupan akun Kaprog.');
    }
  }
  let recordId = access.key + '::' + record.id;
  return withWriteLock_(function () {
  if (access.key === 'stafftu.gtkProfiles') {
    record.fullName = requiredString_(record.fullName, 'Nama GTK', 160);
    record.role = requiredString_(record.role, 'Jabatan / tugas', 120);
    record.status = String(record.status || 'Aktif') === 'Nonaktif' ? 'Nonaktif' : 'Aktif';
    record.nik = String(record.nik || '').trim();
    record.nip = String(record.nip || '').trim();
    record.nuptk = String(record.nuptk || '').trim();
    record.linkedUserId = String(record.linkedUserId || '').trim();
    if (record.linkedUserId) {
      const linkedUser = findByIdCached_('Users', record.linkedUserId);
      if (!linkedUser) throw apiError_('VALIDATION_ERROR', 'Akun yang ditautkan tidak ditemukan.');
      const linkedRoles = normalizeRoleList_(linkedUser.roles);
      if (!linkedRoles.some(function (role) { return GTK_ACCOUNT_ROLES.indexOf(role) !== -1; })) {
        throw apiError_('VALIDATION_ERROR', 'Akun yang ditautkan harus memiliki role GTK/pegawai yang terdaftar.');
      }
    }
    const existingProfiles = getRows_('DataSIAKAD').filter(function (row) {
      return String(row.moduleKey || '') === 'stafftu.gtkProfiles';
    }).map(parseSIAKADPayload_);
    ['nik', 'nip', 'nuptk'].forEach(function (field) {
      if (!record[field]) return;
      const duplicate = existingProfiles.some(function (item) {
        return String(item.id) !== String(record.id) &&
          String(item[field] || '').trim().toLowerCase() === record[field].toLowerCase();
      });
      if (duplicate) throw apiError_('VALIDATION_ERROR', field.toUpperCase() + ' sudah digunakan pada data GTK lain.');
    });
    const duplicateLink = record.linkedUserId && existingProfiles.some(function (item) {
      return String(item.id) !== String(record.id) && String(item.linkedUserId || '') === record.linkedUserId;
    });
    if (duplicateLink) throw apiError_('VALIDATION_ERROR', 'Akun login tersebut sudah ditautkan ke data GTK lain.');
  }
    if (access.key === 'stafftu.applicants') {
      if (String(record.status || '').trim().toLowerCase() === 'diterima') {
        throw apiError_('FORBIDDEN', 'Status Diterima hanya dapat ditetapkan melalui proses penerimaan SPMB agar data master siswa dibuat secara bersamaan.');
      }
      ['studentId', 'generatedNis', 'assignedClassId', 'assignedClassName', 'acceptedAt', 'acceptedBy'].forEach(function (field) {
        delete record[field];
      });
    }
    let rows;
    if (access.key === 'stafftu.documents') {
      const studentId = requiredString_(record.studentId || record.id, 'ID siswa', 160);
      const masterStudent = findUniqueEntityById_('Siswa', studentId);
      if (!masterStudent) {
        throw apiError_('NOT_FOUND', 'Data master siswa untuk arsip dokumen tidak ditemukan.');
      }
      record.id = studentId;
      record.studentId = studentId;
      record.nis = String(masterStudent.nis || '');
      record.fullName = String(masterStudent.fullName || '');
      recordId = access.key + '::' + studentId;
      rows = staffTuFindStudentDocumentArchiveRows_(studentId);
    } else {
      rows = getRows_('DataSIAKAD').filter(function (row) {
        return String(row.moduleKey) === access.key && String(row.recordId) === recordId;
      });
    }
    const payloadJson = JSON.stringify(record);
    if (payloadJson.length > 40000) throw apiError_('PAYLOAD_TOO_LARGE', 'Satu data modul maksimal 40 KB. Simpan berkas di Drive dan tautkan ID/URL-nya.');
    if (rows.length > 1) throw apiError_('DATA_INCONSISTENT', 'Arsip dokumen siswa terduplikasi. Periksa DataSIAKAD sebelum melanjutkan.');
    const existing = rows[0] || null;
    if (access.key === 'presensi.sessions' && !isAdmin && roles.indexOf('WAKA_KURIKULUM') === -1) {
      const assignedUsername = String(user.username || '').trim().toLowerCase();
      if (String(record.target || '') !== 'SISWA' || !hasActivePiketAssignment_(assignedUsername, new Date())) {
        throw apiError_('FORBIDDEN', 'Hanya Guru Piket yang sedang bertugas dapat mengelola sesi QR siswa.');
      }
      if (existing) {
        const previousSession = parseSIAKADPayload_(existing);
        const immutableFields = ['id', 'sessionId', 'nonce', 'target', 'action', 'createdAt', 'expiresAt', 'createdBy'];
        const changedSessionFields = immutableFields.some(function (field) {
          return JSON.stringify(record[field]) !== JSON.stringify(previousSession[field]);
        });
        if (String(previousSession.createdBy || '') !== String(user.userId || '') ||
            String(previousSession.status || '').toUpperCase() !== 'AKTIF' ||
            String(record.status || '').toUpperCase() !== 'DITUTUP' ||
            changedSessionFields) {
          throw apiError_('FORBIDDEN', 'Guru Piket hanya dapat menutup sesi QR siswa miliknya sendiri yang masih aktif.');
        }
        record.closedAt = nowIso_();
      } else {
        const sessionId = requiredString_(record.sessionId, 'ID sesi QR', 160);
        const nonce = String(record.nonce || '').trim();
        const action = String(record.action || '').toUpperCase();
        if (sessionId !== record.id || !/^[a-f0-9]{32}$/i.test(nonce) ||
            ['MASUK', 'PULANG'].indexOf(action) === -1 ||
            String(record.status || '').toUpperCase() !== 'AKTIF') {
          throw apiError_('VALIDATION_ERROR', 'Data sesi QR siswa tidak valid.');
        }
        record.sessionId = sessionId;
        record.nonce = nonce;
        record.action = action;
        record.status = 'AKTIF';
        record.createdBy = user.userId;
        record.createdAt = nowIso_();
        record.expiresAt = Date.now() + (2 * 60 * 60 * 1000);
      }
    }
    if (access.key === 'presensi.piketAssignments') {
      const assignedUsername = requiredString_(record.username, 'Username Guru Piket', 100).toLowerCase();
      const assignedEmployee = getRows_('Users').find(function (item) {
        return String(item.username || '').trim().toLowerCase() === assignedUsername;
      });
      if (!assignedEmployee || !toBoolean_(assignedEmployee.isActive)) {
        throw apiError_('NOT_FOUND', 'Akun Guru Piket tidak ditemukan atau sudah nonaktif.');
      }
      const assignedRoles = normalizeRoleList_(assignedEmployee.roles);
      const eligibleRoles = [
        'GURU_MAPEL', 'WALI_KELAS', 'GURU_BK', 'WAKA_KURIKULUM',
        'WAKA_KESISWAAN', 'WAKASEK_HUBIN', 'KAPROG'
      ];
      if (!eligibleRoles.some(function (role) { return assignedRoles.indexOf(role) !== -1; })) {
        throw apiError_('VALIDATION_ERROR', 'Penugasan Guru Piket hanya dapat diberikan kepada akun guru/GTK pengajar yang aktif.');
      }
      const dutyDate = String(record.date || '').trim();
      if (dutyDate !== 'ALL') {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dutyDate)) {
          throw apiError_('VALIDATION_ERROR', 'Tanggal Guru Piket harus menggunakan format kalender yang valid.');
        }
        const dutyDateValue = new Date(dutyDate + 'T12:00:00');
        if (isNaN(dutyDateValue.getTime()) ||
            Utilities.formatDate(dutyDateValue, Session.getScriptTimeZone(), 'yyyy-MM-dd') !== dutyDate) {
          throw apiError_('VALIDATION_ERROR', 'Tanggal Guru Piket tidak valid pada kalender.');
        }
      }
      const startTime = String(record.startTime || '').trim();
      const endTime = String(record.endTime || '').trim();
      const validTime = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
      if (!validTime.test(startTime) || !validTime.test(endTime) || startTime >= endTime) {
        throw apiError_('VALIDATION_ERROR', 'Rentang jam Guru Piket tidak valid. Jam selesai harus setelah jam mulai.');
      }
      const dutyStatus = String(record.status || 'Aktif').trim();
      if (['Aktif', 'Nonaktif'].indexOf(dutyStatus) === -1) {
        throw apiError_('VALIDATION_ERROR', 'Status penugasan Guru Piket tidak valid.');
      }
      if (dutyStatus === 'Aktif') {
        const duplicateDuty = getRows_('DataSIAKAD').filter(function (row) {
          return String(row.moduleKey || '') === 'presensi.piketAssignments' &&
            String(row.recordId || '') !== recordId;
        }).map(parseSIAKADPayload_).some(function (item) {
          const sameTeacher = String(item.username || '').trim().toLowerCase() === assignedUsername;
          const activeDuty = String(item.status || '') === 'Aktif';
          const datesOverlap = String(item.date || '') === 'ALL' || dutyDate === 'ALL' ||
            String(item.date || '') === dutyDate;
          return sameTeacher && activeDuty && datesOverlap;
        });
        if (duplicateDuty) {
          throw apiError_('CONFLICT', 'Guru tersebut sudah memiliki penugasan piket aktif pada tanggal yang sama atau mencakup tanggal tersebut.');
        }
      }
      record.username = assignedUsername;
      record.fullName = String(assignedEmployee.fullName || assignedEmployee.username || assignedUsername);
      record.status = dutyStatus;
      record.assignedBy = user.fullName || user.username;
      record.createdAt = existing ? String(parseSIAKADPayload_(existing).createdAt || nowIso_()) : nowIso_();
    }
    if (access.key === 'presensi.requests' && !isAdmin) {
      const protectedReviewFields = ['reviewedAt', 'reviewedBy', 'reviewNote'];
      if (existing) {
        const previousRequest = parseSIAKADPayload_(existing);
        if (String(previousRequest.username || '').trim().toLowerCase() !== username.toLowerCase()) {
          throw apiError_('FORBIDDEN', 'Pengajuan presensi hanya dapat diubah oleh pemilik akun.');
        }
        if (String(record.status || '') !== String(previousRequest.status || '')) {
          throw apiError_('FORBIDDEN', 'Status pengajuan hanya dapat diubah oleh petugas verifikasi.');
        }
        const changedReviewMetadata = protectedReviewFields.some(function (field) {
          return JSON.stringify(record[field]) !== JSON.stringify(previousRequest[field]);
        });
        const immutableRequestFields = ['personType', 'personId', 'personName', 'username', 'nis', 'classId', 'className', 'type', 'date', 'createdAt', 'submittedAt', 'createdBy'];
        const changedIdentityOrScope = immutableRequestFields.some(function (field) {
          return Object.prototype.hasOwnProperty.call(record, field) &&
            JSON.stringify(record[field]) !== JSON.stringify(previousRequest[field]);
        });
        if (changedIdentityOrScope) {
          throw apiError_('FORBIDDEN', 'Identitas, jenis, kelas, dan tanggal pengajuan tidak dapat diubah setelah dikirim.');
        }
        if (changedReviewMetadata) {
          throw apiError_('FORBIDDEN', 'Pemilik pengajuan tidak dapat mengubah catatan atau metadata verifikasi.');
        }
      } else {
        const initialStatus = String(record.status || '').trim();
        if (initialStatus !== 'Menunggu Verifikasi' ||
            protectedReviewFields.some(function (field) { return record[field] !== undefined && record[field] !== null && record[field] !== ''; })) {
          throw apiError_('FORBIDDEN', 'Pengajuan baru harus berstatus Menunggu Verifikasi dan tidak dapat membawa metadata keputusan.');
        }
      }
    }
    if (access.key === 'stafftu.mutations' && roles.indexOf('ADMIN') === -1) {
      if (!existing) {
        throw apiError_('FORBIDDEN', 'Hanya Admin/Operator Dapodik yang dapat membuat pengajuan mutasi.');
      }
      if (roles.indexOf('KEPALA_TU') === -1) {
        throw apiError_('FORBIDDEN', 'Hanya Kepala TU yang dapat memutuskan pengajuan mutasi.');
      }
      const previousMutation = parseSIAKADPayload_(existing);
      const previousStatus = String(previousMutation.status || '').trim();
      const nextStatus = String(record.status || '').trim();
      const allowedDecisions = ['Disetujui', 'Ditolak', 'Perlu Dilengkapi'];
      if (previousStatus !== 'Menunggu Persetujuan Kepala TU' || allowedDecisions.indexOf(nextStatus) === -1) {
        throw apiError_('CONFLICT', 'Pengajuan mutasi ini tidak sedang menunggu keputusan Kepala TU atau status keputusan tidak valid.');
      }
      const editableDecisionFields = ['status', 'approvalNote', 'decidedAt', 'decidedBy'];
      const allMutationKeys = Object.keys(previousMutation).concat(Object.keys(record)).filter(function (key, index, list) {
        return list.indexOf(key) === index;
      });
      const changedOutsideDecision = allMutationKeys.some(function (key) {
        return editableDecisionFields.indexOf(key) === -1 &&
          JSON.stringify(previousMutation[key]) !== JSON.stringify(record[key]);
      });
      if (changedOutsideDecision) {
        throw apiError_('FORBIDDEN', 'Kepala TU hanya dapat mengubah keputusan dan catatan persetujuan, bukan isi pengajuan mutasi.');
      }
    }
    if (access.key === 'stafftu.applicants') {
      const allowedStatuses = ['Perlu Dilengkapi', 'Menunggu Persetujuan Kepala TU', 'Siap Diajukan', 'Disetujui', 'Ditolak'];
      const nextStatus = String(record.status || '').trim();
      if (nextStatus && allowedStatuses.indexOf(nextStatus) === -1) {
        throw apiError_('VALIDATION_ERROR', 'Status pendaftar tidak dikenal.');
      }
      if (existing) {
        const previousStatus = String(parseSIAKADPayload_(existing).status || '').trim();
        if (nextStatus && nextStatus !== previousStatus && roles.indexOf('ADMIN') === -1) {
          const isHeadTuDecision = ['Disetujui', 'Ditolak', 'Perlu Dilengkapi'].indexOf(nextStatus) !== -1;
          const isStaffTuSubmission = roles.indexOf('STAF_TU') !== -1 && ['Menunggu Persetujuan Kepala TU', 'Siap Diajukan'].indexOf(nextStatus) !== -1;
          if (isHeadTuDecision && roles.indexOf('KEPALA_TU') === -1) {
            throw apiError_('FORBIDDEN', 'Keputusan verifikasi SPMB hanya dapat diberikan oleh Kepala TU.');
          }
          if (!isHeadTuDecision && !isStaffTuSubmission) {
            throw apiError_('FORBIDDEN', 'Perubahan status SPMB tidak diizinkan untuk peran ini.');
          }
        }
      } else if (roles.indexOf('ADMIN') === -1 && roles.indexOf('STAF_TU') !== -1 &&
          ['Perlu Dilengkapi', 'Menunggu Persetujuan Kepala TU', 'Siap Diajukan'].indexOf(nextStatus) === -1) {
        throw apiError_('FORBIDDEN', 'Staf TU hanya dapat mengirim pendaftar untuk verifikasi Kepala TU.');
      }
    }
    if (access.key === 'stafftu.applicants' && existing) {
      const previousApplicant = parseSIAKADPayload_(existing);
      if (String(previousApplicant.status || '').trim().toLowerCase() === 'diterima') {
        throw apiError_('FORBIDDEN', 'Data pendaftar yang sudah diterima hanya dapat diubah melalui proses administrasi master siswa.');
      }
      if (record.docs && toBoolean_(record.docs.photo)) {
        if (record.docFiles && record.docFiles.photo && record.docFiles.photo.fileId) {
          assertStaffTuPhotoUpload_(record.docFiles.photo);
        } else if (!toBoolean_(previousApplicant.docs && previousApplicant.docs.photo)) {
          throw apiError_('VALIDATION_ERROR', 'Pas foto harus diunggah ke Google Drive sebelum checklist dinyatakan lengkap.');
        }
      }
    } else if (access.key === 'stafftu.applicants' && record.docs && toBoolean_(record.docs.photo)) {
      if (!record.docFiles || !record.docFiles.photo || !record.docFiles.photo.fileId) {
        throw apiError_('VALIDATION_ERROR', 'Pas foto harus diunggah ke Google Drive sebelum checklist dinyatakan lengkap.');
      }
      assertStaffTuPhotoUpload_(record.docFiles.photo);
    }
    if (access.key === 'stafftu.tasks' && access.roles.indexOf('STAF_TU') !== -1 && access.roles.indexOf('KEPALA_TU') === -1 && access.roles.indexOf('ADMIN') === -1) {
      if (!existing) throw apiError_('FORBIDDEN', 'Staf TU hanya dapat memperbarui tugas yang sudah diberikan Kepala TU.');
      const previous = parseSIAKADPayload_(existing);
      const editable = ['status', 'updatedAt', 'lastUpdatedBy', 'workNote', 'completionNote', 'submissionNote'];
      const allKeys = Object.keys(previous).concat(Object.keys(record)).filter(function (key, index, list) { return list.indexOf(key) === index; });
      const changedForbidden = allKeys.some(function (key) {
        return editable.indexOf(key) === -1 && JSON.stringify(previous[key]) !== JSON.stringify(record[key]);
      });
      if (changedForbidden) throw apiError_('FORBIDDEN', 'Staf TU hanya dapat memperbarui progres dan catatan penyelesaian tugas.');
    }
    const now = nowIso_();
    if (existing) {
      const next = Object.assign({}, existing, { payloadJson: payloadJson, updatedAt: now, updatedBy: user.userId });
      writeRecord_('DataSIAKAD', existing._rowNumber, next);
    } else {
      appendRecords_('DataSIAKAD', [{
        recordId: recordId, moduleKey: access.key, payloadJson: payloadJson,
        createdAt: now, createdBy: user.userId, updatedAt: now, updatedBy: user.userId
      }]);
    }
    try { addLog_(user, existing ? 'UPDATE' : 'CREATE', 'DataSIAKAD:' + access.key, record.id, {}); } catch (error) { console.warn('Audit log DataSIAKAD tidak berhasil ditulis.'); }
    return { moduleKey: access.key, record: record };
  });
}

function deleteSIAKADRecord_(data, user) {
  const access = getSIAKADModulePolicy_(data.moduleKey, user, 'write');
  const id = requiredString_(data.id, 'ID data', 160);
  if (access.key === 'stafftu.mutations' && access.roles.indexOf('ADMIN') === -1) {
    throw apiError_('FORBIDDEN', 'Pengajuan mutasi tidak dapat dihapus oleh Kepala TU.');
  }
  if (access.key === 'stafftu.tasks' && access.roles.indexOf('STAF_TU') !== -1 && access.roles.indexOf('KEPALA_TU') === -1 && access.roles.indexOf('ADMIN') === -1) {
    throw apiError_('FORBIDDEN', 'Staf TU tidak dapat menghapus tugas dari Kepala TU.');
  }
  return withWriteLock_(function () {
    const recordId = access.key + '::' + id;
    const rows = getRows_('DataSIAKAD').filter(function (row) { return String(row.recordId) === recordId && String(row.moduleKey) === access.key; });
    if (rows.length > 1) throw apiError_('DATA_INCONSISTENT', 'ID data modul terduplikasi.');
    if (!rows.length) throw apiError_('NOT_FOUND', 'Data modul tidak ditemukan.');
    const record = parseSIAKADPayload_(rows[0]);
    const roles = access.roles;
    if (roles.indexOf('ADMIN') === -1) {
      if (access.key === 'presensi.requests') {
        if (String(record.username || '').trim().toLowerCase() !== String(user.username || '').trim().toLowerCase()) throw apiError_('FORBIDDEN', 'Akun hanya dapat menghapus pengajuan miliknya sendiri.');
        if (['Disetujui', 'Ditolak'].indexOf(String(record.status || '').trim()) !== -1) throw apiError_('FORBIDDEN', 'Pengajuan yang sudah diputuskan tidak dapat dihapus.');
      } else if (access.key === 'siswa.pklJournal' || access.key === 'siswa.learningSubmissions') {
        if (roles.indexOf('SISWA') === -1 || String(record.username || '').trim().toLowerCase() !== String(user.username || '').trim().toLowerCase()) throw apiError_('FORBIDDEN', 'Akun hanya dapat menghapus catatannya sendiri.');
      } else if (access.key === 'siswa.learningMaterials') {
        if (roles.indexOf('GURU_MAPEL') === -1 || String(record.teacherUsername || '').trim().toLowerCase() !== String(user.username || '').trim().toLowerCase()) throw apiError_('FORBIDDEN', 'Guru hanya dapat menghapus materi miliknya sendiri.');
      }
    }
    deleteRecord_('DataSIAKAD', rows[0]._rowNumber);
    try { addLog_(user, 'DELETE', 'DataSIAKAD:' + access.key, id, {}); } catch (error) { console.warn('Audit log DataSIAKAD tidak berhasil ditulis.'); }
    return { moduleKey: access.key, id: id, deleted: true };
  });
}

function adminListEntity_(data) {
  const entity = String(data.entity || '');
  assertAdminEntity_(entity);
  const rows = getRows_(entity).filter(function (row) { return entity !== 'Pengampu' || !electiveGroupById_(row.classId); }).map(function (row) { delete row._rowNumber; return row; });
  return { entity: entity, primaryKey: PRIMARY_KEYS[entity], records: rows };
}

function adminCreateEntity_(data, user) {
  const entity = String(data.entity || '');
  assertAdminEntity_(entity);
  const input = data.record || {};
  return withWriteLock_(function () {
    const now = nowIso_();
    const record = Object.assign({}, input);
    const pk = PRIMARY_KEYS[entity];
    record[pk] = makeId_();
    if (SCHEMAS[entity].indexOf('createdAt') !== -1) record.createdAt = now;
    if (SCHEMAS[entity].indexOf('updatedAt') !== -1) record.updatedAt = now;
    normalizeEntityDefaults_(entity, record);
    validateEntityRecord_(entity, record, null);
    assertUniqueEntity_(entity, record, null);
    appendRecords_(entity, [record]);
    try { addLog_(user, 'CREATE', entity, record[pk], {}); }
    catch (auditError) { invalidateReferenceCache_(entity); rollbackSingleRecordAfterAuditFailure_(entity, pk, record, null, auditError, 'Pembuatan data ' + entity); }
    delete record._rowNumber;
    return { entity: entity, record: record };
  });
}

function findUniqueEntityById_(entity, id) {
  const pk = PRIMARY_KEYS[entity];
  const matches = getRows_(entity).filter(function (row) {
    return String(row[pk]) === String(id);
  });
  if (matches.length > 1) {
    throw apiError_('DATA_INCONSISTENT', 'ID data ' + entity + ' terduplikasi. Perbaiki data pada sheet sebelum mengubah atau menghapusnya.');
  }
  return matches[0] || null;
}

function adminUpdateEntity_(data, user) {
  const entity = String(data.entity || '');
  assertAdminEntity_(entity);
  const id = requiredString_(data.id, 'ID data', 100);
  const changes = data.record || {};
  const pk = PRIMARY_KEYS[entity];
  const writableFields = SCHEMAS[entity].filter(function (field) {
    return field !== pk && field !== 'createdAt' && field !== 'createdBy';
  });
  Object.keys(changes).forEach(function (field) {
    if (writableFields.indexOf(field) === -1) throw apiError_('VALIDATION_ERROR', 'Kolom ' + field + ' tidak boleh diubah.');
  });
  return withWriteLock_(function () {
    const current = findUniqueEntityById_(entity, id);
    if (!current) throw apiError_('NOT_FOUND', 'Data tidak ditemukan.');
    const next = Object.assign({}, current, changes);
    if (entity === 'Mapel') {
      const references = [
        ['Pengampu', 'subjectId'], ['Nilai', 'subjectId'], ['NilaiAsesmen', 'subjectId'],
        ['TujuanPembelajaran', 'subjectId'], ['CapaianTP', 'subjectId'],
        ['TemplateCP', 'subjectId'], ['KelompokMapelPilihan', 'subjectId']
      ];
      const usedIn = references.filter(function (reference) {
        return getRows_(reference[0]).some(function (row) {
          return String(row[reference[1]]) === String(id);
        });
      }).map(function (reference) { return reference[0]; });
      if (toBoolean_(current.isActive) && !toBoolean_(next.isActive) && usedIn.length) {
        throw apiError_('CONFLICT', 'Mata pelajaran belum dapat dinonaktifkan karena masih digunakan pada: ' + usedIn.join(', ') + '. Pertahankan mapel agar penugasan dan riwayat rapor tetap utuh.');
      }
      if (String(current.subjectGroup) !== String(next.subjectGroup) && usedIn.length) {
        throw apiError_('CONFLICT', 'Kelompok mata pelajaran tidak dapat diubah karena mapel sudah memiliki penugasan atau riwayat akademik pada: ' + usedIn.join(', ') + '. Buat mapel baru jika pengelompokannya memang berbeda.');
      }
    }
    if (entity === 'Jurusan' && toBoolean_(current.isActive) && !toBoolean_(next.isActive)) {
      const activeClasses = getRows_('Kelas').filter(function (classRecord) {
        return String(classRecord.jurusanId) === String(id) && toBoolean_(classRecord.isActive);
      });
      if (activeClasses.length) {
        throw apiError_('CONFLICT', 'Jurusan belum dapat dinonaktifkan karena masih digunakan oleh ' + activeClasses.length + ' kelas aktif. Nonaktifkan atau pindahkan kelas terkait terlebih dahulu.');
      }
    }
    if (entity === 'Kelas' && toBoolean_(current.isActive) && !toBoolean_(next.isActive)) {
      const activeStudents = getRows_('Siswa').filter(function (student) {
        return String(student.classId) === String(id) && toBoolean_(student.isActive);
      });
      if (activeStudents.length) {
        throw apiError_('CONFLICT', 'Kelas belum dapat dinonaktifkan karena masih memiliki ' + activeStudents.length + ' siswa aktif. Pindahkan atau nonaktifkan data siswa terlebih dahulu agar akses wali kelas dan penugasan tidak terputus.');
      }
    }
    if (entity === 'Kelas') {
      const structuralFields = ['tingkat', 'academicYear', 'jurusanId'];
      const structureChanged = structuralFields.some(function (field) {
        return String(current[field] || '') !== String(next[field] || '');
      });
      if (structureChanged) {
        const linkedSheets = ['Siswa', 'Pengampu', 'Nilai', 'NilaiAsesmen', 'TujuanPembelajaran', 'CapaianTP', 'Absensi', 'Ekskul', 'P5', 'CatatanWali'];
        const usedIn = linkedSheets.filter(function (sheetName) {
          return getRows_(sheetName).some(function (row) { return String(row.classId) === String(id); });
        });
        if (usedIn.length) {
          throw apiError_('CONFLICT', 'Tingkat, tahun ajaran, atau jurusan kelas tidak dapat diubah karena kelas sudah terhubung dengan data pada: ' + usedIn.join(', ') + '. Buat kelas baru untuk konteks akademik yang berbeda agar riwayat rapor tetap utuh.');
        }
      }
    }
    if (entity === 'Siswa' && String(current.classId) !== String(next.classId)) {
      assertStudentClassChangeSafe_(id);
    }
    if (entity === 'Pengampu') {
      const assignmentScopeChanged = ['teacherId', 'classId', 'subjectId', 'academicYear', 'semester'].some(function (field) {
        return String(current[field] || '') !== String(next[field] || '');
      });
      if (assignmentScopeChanged) {
        const assignmentGroup = findUniqueEntityById_('KelompokMapelPilihan', current.classId);
        const belongsToAssignment = function (row) {
          const samePeriodAndSubject = String(row.subjectId) === String(current.subjectId) &&
            String(row.academicYear) === String(current.academicYear) &&
            String(row.semester) === String(current.semester);
          if (!samePeriodAndSubject) return false;
          if (String(row.classId) === String(current.classId) || String(row.assignmentId || '') === String(id)) return true;
          return Boolean(assignmentGroup && getRows_('PesertaMapelPilihan').some(function (participant) {
            return String(participant.groupId) === String(current.classId) &&
              String(participant.studentId) === String(row.studentId);
          }));
        };
        const relatedData = [
          ['Nilai', belongsToAssignment],
          ['NilaiAsesmen', belongsToAssignment],
          ['TujuanPembelajaran', function (row) { return String(row.assignmentId) === String(id); }],
          ['CapaianTP', function (row) { return String(row.assignmentId) === String(id); }]
        ];
        const usedIn = relatedData.filter(function (entry) {
          return getRows_(entry[0]).some(entry[1]);
        }).map(function (entry) { return entry[0]; });
        if (usedIn.length) {
          throw apiError_('CONFLICT', 'Penugasan guru tidak dapat dialihkan atau diubah karena sudah memiliki data akademik pada: ' +
            usedIn.join(', ') + '. Buat penugasan baru untuk guru pengganti agar riwayat nilai dan capaian tetap terikat pada guru asal.');
        }
      }
    }
    if (SCHEMAS[entity].indexOf('updatedAt') !== -1) next.updatedAt = nowIso_();
    normalizeEntityDefaults_(entity, next);
    validateEntityRecord_(entity, next, id);
    assertUniqueEntity_(entity, next, id);
    writeRecord_(entity, current._rowNumber, next);
    try { addLog_(user, 'UPDATE', entity, id, { fields: Object.keys(changes) }); }
    catch (auditError) { invalidateReferenceCache_(entity); rollbackSingleRecordAfterAuditFailure_(entity, pk, next, current, auditError, 'Perubahan data ' + entity); }
    delete next._rowNumber;
    return { entity: entity, record: next };
  });
}

function adminDeleteEntity_(data, user) {
  const entity = String(data.entity || '');
  assertAdminEntity_(entity);
  const id = requiredString_(data.id, 'ID data', 100);
  return withWriteLock_(function () {
    const current = findUniqueEntityById_(entity, id);
    if (!current) throw apiError_('NOT_FOUND', 'Data tidak ditemukan.');
    assertCanDeleteEntity_(entity, id);
    if (entity === 'Pengampu') assertCanDeleteAssignment_(current);
    getSheet_(entity).deleteRow(current._rowNumber);
    invalidateReferenceCache_(entity);
    try { addLog_(user, 'DELETE', entity, id, {}); }
    catch (auditError) {
      try { appendRecords_(entity, [current]); invalidateReferenceCache_(entity); }
      catch (rollbackError) { throw apiError_('SAVE_INCONSISTENT', 'Penghapusan ' + entity + ' terjadi tetapi audit log dan pemulihan gagal. Periksa data sebelum mencoba ulang.'); }
      throw apiError_('AUDIT_LOG_FAILED', 'Penghapusan ' + entity + ' dibatalkan karena audit log gagal. Data telah dipulihkan.');
    }
    return { deleted: true, entity: entity, id: id };
  });
}

function normalizeEntityDefaults_(entity, record) {
  // Normalisasi boolean secara konsisten: Boolean('false') bernilai true di JavaScript.
  // Payload dari klien/API dapat mengirim boolean sebagai string.
  if (['Jurusan', 'Kelas', 'Siswa', 'Mapel', 'TemplateCP'].indexOf(entity) !== -1) {
    record.isActive = record.isActive === undefined ? true : toBoolean_(record.isActive);
  }
  if (entity === 'Mapel') {
    record.formativeWeight = record.formativeWeight === undefined || record.formativeWeight === '' ? 40 : Number(record.formativeWeight);
    record.summativeWeight = record.summativeWeight === undefined || record.summativeWeight === '' ? 60 : Number(record.summativeWeight);
    record.subjectType = String(record.subjectGroup || '').toUpperCase() === 'PILIHAN' ? 'PILIHAN' : 'WAJIB';
  }
  if (entity === 'Pengampu') record.semester = String(record.semester || '').toUpperCase();
}

function validateEntityRecord_(entity, record, existingId) {
  if (entity === 'Jurusan') {
    requiredString_(record.code, 'Kode jurusan', 20);
    requiredString_(record.name, 'Nama jurusan', 100);
  } else if (entity === 'Kelas') {
    requiredString_(record.className, 'Nama kelas', 80);
    const classMajor = findUniqueEntityById_('Jurusan', record.jurusanId);
    if (!classMajor || !toBoolean_(classMajor.isActive)) {
      throw apiError_('VALIDATION_ERROR', 'Jurusan kelas tidak ditemukan atau sudah tidak aktif.');
    }
    if (['X', 'XI', 'XII'].indexOf(String(record.tingkat)) === -1) throw apiError_('VALIDATION_ERROR', 'Tingkat kelas harus X, XI, atau XII.');
    requiredString_(record.academicYear, 'Tahun ajaran kelas', 20);
    if (record.homeroomTeacherId && !userHasRole_(record.homeroomTeacherId, 'WALI_KELAS')) {
      throw apiError_('VALIDATION_ERROR', 'Wali kelas harus merupakan pengguna dengan role WALI_KELAS.');
    }
  } else if (entity === 'Siswa') {
    requiredString_(record.nis, 'NIS', 30);
    requiredString_(record.fullName, 'Nama siswa', 150);
    if (['L', 'P'].indexOf(String(record.gender || '').toUpperCase()) === -1) throw apiError_('VALIDATION_ERROR', 'Jenis kelamin harus L atau P.');
    const studentClass = findUniqueEntityById_('Kelas', record.classId);
    if (!studentClass || (toBoolean_(record.isActive) && !toBoolean_(studentClass.isActive))) {
      throw apiError_('VALIDATION_ERROR', 'Siswa aktif harus ditempatkan pada kelas yang masih aktif.');
    }
  } else if (entity === 'Mapel') {
    requiredString_(record.code, 'Kode mapel', 30);
    requiredString_(record.subjectName, 'Nama mapel', 150);
    if (APP.SUBJECT_GROUPS.indexOf(String(record.subjectGroup)) === -1) throw apiError_('VALIDATION_ERROR', 'Kelompok mapel tidak valid.');
    const kkm = asFiniteNumber_(record.kkm, 'KKM mata pelajaran', 0, 100);
    if (!Number.isFinite(kkm)) throw apiError_('VALIDATION_ERROR', 'KKM mata pelajaran wajib diisi.');
    const formative = asFiniteNumber_(record.formativeWeight, 'Bobot formatif', 0, 100);
    const summative = asFiniteNumber_(record.summativeWeight, 'Bobot sumatif', 0, 100);
    if (Math.abs(formative + summative - 100) > 0.001) throw apiError_('VALIDATION_ERROR', 'Bobot formatif dan sumatif harus berjumlah 100%.');
    if (record.jurusanId && !findUniqueEntityById_('Jurusan', record.jurusanId)) throw apiError_('VALIDATION_ERROR', 'Jurusan mapel tidak ditemukan.');
  } else if (entity === 'Pengampu') {
    if (!userHasRole_(record.teacherId, 'GURU_MAPEL')) throw apiError_('VALIDATION_ERROR', 'Guru pengampu harus memiliki role GURU_MAPEL.');
    const assignedSubject = findUniqueEntityById_('Mapel', record.subjectId);
    if (!assignedSubject || !toBoolean_(assignedSubject.isActive)) throw apiError_('VALIDATION_ERROR', 'Mata pelajaran tidak ditemukan atau sudah tidak aktif.');
    const assignedClass = findUniqueEntityById_('Kelas', record.classId);
    if (!assignedClass || !toBoolean_(assignedClass.isActive)) throw apiError_('VALIDATION_ERROR', 'Kelas tidak ditemukan atau sudah tidak aktif.');
    requiredString_(record.academicYear, 'Tahun ajaran pengampu', 20);
    if (APP.SEMESTERS.indexOf(String(record.semester)) === -1) throw apiError_('VALIDATION_ERROR', 'Semester pengampu tidak valid.');
  } else if (entity === 'TemplateCP') {
    if (record.subjectId && !findUniqueEntityById_('Mapel', record.subjectId)) throw apiError_('VALIDATION_ERROR', 'Mapel pada template tidak ditemukan.');
    const min = asFiniteNumber_(record.minScore, 'Nilai minimum', 0, 100);
    const max = asFiniteNumber_(record.maxScore, 'Nilai maksimum', 0, 100);
    if (min > max) throw apiError_('VALIDATION_ERROR', 'Nilai minimum tidak boleh lebih besar dari maksimum.');
    requiredString_(record.description, 'Deskripsi capaian', 1000);
    if (!record.subjectId && APP.SUBJECT_GROUPS.indexOf(String(record.subjectGroup)) === -1 && record.subjectGroup !== 'ALL') {
      throw apiError_('VALIDATION_ERROR', 'Template umum harus menggunakan ALL atau kelompok mapel yang valid.');
    }
  }
}

function assertUniqueEntity_(entity, record, existingId) {
  const fields = entity === 'Jurusan' ? ['code'] :
    entity === 'Siswa' ? ['nis'] : [];
  fields.forEach(function (field) {
    const duplicate = getRows_(entity).find(function (row) {
      return String(row[field]).toLowerCase() === String(record[field]).toLowerCase() &&
        String(row[PRIMARY_KEYS[entity]]) !== String(existingId || '');
    });
    if (duplicate) throw apiError_('DUPLICATE', field + ' sudah digunakan.');
  });
  if (entity === 'Mapel') {
    const duplicateSubject = getRows_('Mapel').find(function (row) {
      return String(row.code || '').toLowerCase() === String(record.code || '').toLowerCase() &&
        String(row.jurusanId || '') === String(record.jurusanId || '') &&
        String(row[PRIMARY_KEYS[entity]]) !== String(existingId || '');
    });
    if (duplicateSubject) throw apiError_('DUPLICATE', 'Kode mapel sudah digunakan pada jurusan tersebut.');
  }
  if (entity === 'Pengampu') {
    const duplicateAssignment = getRows_('Pengampu').find(function (row) {
      return String(row.subjectId) === String(record.subjectId) && String(row.classId) === String(record.classId) &&
        String(row.academicYear) === String(record.academicYear) && String(row.semester) === String(record.semester) &&
        String(row.assignmentId) !== String(existingId || '');
    });
    if (duplicateAssignment) throw apiError_('DUPLICATE', 'Penugasan guru, mapel, kelas, tahun ajaran, dan semester sudah ada.');
  }
}

/**
 * Mencegah perpindahan kelas melalui edit CRUD biasa bila siswa sudah memiliki
 * data akademik/rapor. Perpindahan resmi memerlukan riwayat penempatan dan
 * pemetaan wali kelas per periode; jangan sampai histori lama kehilangan konteks.
 */
function assertStudentClassChangeSafe_(studentId) {
  const dependentSheets = [
    'Nilai', 'NilaiAsesmen', 'CapaianTP', 'Absensi',
    'Ekskul', 'P5', 'CatatanWali', 'PesertaMapelPilihan'
  ];
  const usedIn = dependentSheets.filter(function (sheetName) {
    return getRows_(sheetName).some(function (row) {
      return String(row.studentId) === String(studentId);
    });
  });
  if (usedIn.length) {
    throw apiError_(
      'STUDENT_TRANSFER_REQUIRES_HISTORY',
      'Perpindahan kelas belum dapat dilakukan melalui edit data siswa karena siswa sudah memiliki riwayat pada: ' +
        usedIn.join(', ') +
        '. Fitur perpindahan resmi harus mencatat kelas asal, kelas tujuan, dan periode efektif agar rapor lama tetap utuh.'
    );
  }
}

function assertCanDeleteAssignment_(assignment) {
  const assignmentId = String(assignment.assignmentId);
  const classId = String(assignment.classId);
  const subjectId = String(assignment.subjectId);
  const academicYear = String(assignment.academicYear);
  const semester = String(assignment.semester);
  const group = findUniqueEntityById_('KelompokMapelPilihan', classId);
  const memberIds = group ? getRows_('PesertaMapelPilihan').filter(function (row) {
    return String(row.groupId) === classId;
  }).map(function (row) { return String(row.studentId); }) : [];
  const gradeMatches = function (row) {
    if (String(row.assignmentId || '') === assignmentId) return true;
    if (String(row.subjectId) !== subjectId || String(row.academicYear) !== academicYear ||
        String(row.semester) !== semester) return false;
    if (String(row.classId) === classId) return true;
    return Boolean(group && memberIds.indexOf(String(row.studentId)) !== -1);
  };
  const references = [
    ['Nilai', gradeMatches],
    ['NilaiAsesmen', gradeMatches],
    ['TujuanPembelajaran', function (row) {
      return String(row.assignmentId || '') === assignmentId || String(row.classId || '') === classId &&
        String(row.subjectId) === subjectId && String(row.academicYear) === academicYear &&
        String(row.semester) === semester;
    }],
    ['CapaianTP', function (row) {
      return String(row.assignmentId || '') === assignmentId || String(row.classId || '') === classId &&
        String(row.subjectId) === subjectId && String(row.academicYear) === academicYear &&
        String(row.semester) === semester;
    }]
  ];
  const usedIn = references.filter(function (entry) {
    return getRows_(entry[0]).some(entry[1]);
  }).map(function (entry) { return entry[0]; });
  if (usedIn.length) {
    throw apiError_('CONFLICT', 'Penugasan tidak dapat dihapus karena masih memiliki data pada: ' +
      usedIn.join(', ') + '. Pertahankan penugasan agar nilai dan capaian kompetensi tetap terhubung.');
  }
}

function assertCanDeleteEntity_(entity, id) {
  const references = {
    Jurusan: [['Kelas', 'jurusanId'], ['Mapel', 'jurusanId']],
    Kelas: [['Siswa', 'classId'], ['Pengampu', 'classId'], ['Nilai', 'classId'], ['NilaiAsesmen', 'classId'], ['TujuanPembelajaran', 'classId'], ['CapaianTP', 'classId'], ['Absensi', 'classId'], ['Ekskul', 'classId'], ['P5', 'classId'], ['CatatanWali', 'classId']],
    Siswa: [['Nilai', 'studentId'], ['NilaiAsesmen', 'studentId'], ['CapaianTP', 'studentId'], ['Absensi', 'studentId'], ['Ekskul', 'studentId'], ['P5', 'studentId'], ['CatatanWali', 'studentId'], ['PesertaMapelPilihan', 'studentId']],
    Mapel: [['Pengampu', 'subjectId'], ['Nilai', 'subjectId'], ['NilaiAsesmen', 'subjectId'], ['TujuanPembelajaran', 'subjectId'], ['CapaianTP', 'subjectId'], ['TemplateCP', 'subjectId'], ['KelompokMapelPilihan', 'subjectId']]
  }[entity] || [];
  references.forEach(function (reference) {
    const inUse = getRows_(reference[0]).some(function (row) { return String(row[reference[1]]) === String(id); });
    if (inUse) throw apiError_('CONFLICT', 'Data masih digunakan pada sheet ' + reference[0] + '.');
  });
}

function userHasRole_(userId, role) {
  const user = findUniqueUserByField_('userId', userId);
  return Boolean(user && toBoolean_(user.isActive) && normalizeRoleList_(user.roles).indexOf(normalizeRoleCode_(role)) !== -1);
}

/* Impor siswa batch                                                           */

function importStudents_(data, actor) {
  if (!Array.isArray(data.rows) || !data.rows.length || data.rows.length > 1000) {
    throw apiError_('VALIDATION_ERROR', 'rows harus berisi 1 sampai 1000 data siswa.');
  }
  return withWriteLock_(function () {
    const now = nowIso_();
    const seenNis = Object.create(null);
    const activeClasses = getRows_('Kelas').filter(function (item) {
      return toBoolean_(item.isActive);
    });
    const existingNis = Object.create(null);
    getRows_('Siswa').forEach(function (student) {
      existingNis[String(student.nis || '').trim().toLowerCase()] = true;
    });

    const records = data.rows.map(function (row, index) {
      let classId = String(row.classId || data.classId || '').trim();
      const className = String(row.kelas || row.className || '').trim();
      if (!classId && className) {
        const matches = activeClasses.filter(function (item) {
          return String(item.className || '').trim().toLowerCase() === className.toLowerCase();
        });
        if (matches.length === 0) {
          throw apiError_('VALIDATION_ERROR', 'Kelas "' + className + '" pada baris ' + (index + 2) + ' tidak ditemukan atau tidak aktif. Periksa nama kelas pada menu Data Kelas.');
        }
        if (matches.length > 1) {
          throw apiError_('VALIDATION_ERROR', 'Nama kelas "' + className + '" pada baris ' + (index + 2) + ' tidak unik. Gunakan ID kelas agar tidak ambigu.');
        }
        classId = String(matches[0].classId);
      }
      if (!classId) {
        throw apiError_('VALIDATION_ERROR', 'Kolom kelas wajib diisi pada baris ' + (index + 2) + '.');
      }
      const selectedClass = activeClasses.find(function (item) {
        return String(item.classId) === classId;
      });
      if (!selectedClass) {
        throw apiError_('VALIDATION_ERROR', 'Kelas pada baris ' + (index + 2) + ' tidak ditemukan atau tidak aktif.');
      }

      const record = {
        studentId: makeId_(), nis: requiredString_(row.nis, 'NIS baris ' + (index + 1), 30),
        nisn: String(row.nisn || ''), fullName: requiredString_(row.fullName, 'Nama siswa baris ' + (index + 1), 150),
        gender: String(row.gender || '').toUpperCase(), birthPlace: String(row.birthPlace || ''),
        birthDate: String(row.birthDate || ''), address: String(row.address || ''), classId: classId,
        enrollmentYear: String(row.enrollmentYear || ''), isActive: true, createdAt: now, updatedAt: now
      };
      validateEntityRecord_('Siswa', record, null);
      const nisKey = record.nis.trim().toLowerCase();
      if (seenNis[nisKey] || existingNis[nisKey]) {
        throw apiError_('DUPLICATE', 'NIS duplikat ditemukan pada impor: ' + record.nis);
      }
      seenNis[nisKey] = true;
      return record;
    });
    appendRecords_('Siswa', records);
    try { addLog_(actor, 'IMPORT_CSV', 'Siswa', '', { count: records.length }); }
    catch (auditError) {
      try {
        records.forEach(function (record) {
          const inserted = findById_('Siswa', record.studentId);
          if (inserted) deleteRecord_('Siswa', inserted._rowNumber);
        });
        invalidateReferenceCache_('Siswa');
      } catch (rollbackError) {
        throw apiError_('SAVE_INCONSISTENT', 'Impor siswa tersimpan tetapi audit log dan pemulihan gagal. Periksa data impor sebelum mencoba ulang.');
      }
      throw apiError_('AUDIT_LOG_FAILED', 'Impor siswa dibatalkan karena audit log gagal. Data impor telah dipulihkan.');
    }
    return { imported: records.length };
  });
}

/* Guru mata pelajaran: penugasan, nilai, deskripsi, finalisasi                 */

function listElectiveGroups_() {
  const groups = getRows_('KelompokMapelPilihan').map(function (group) {
    const subject = findByIdCached_('Mapel', group.subjectId);
    const teacher = findById_('Users', group.teacherId);
    const participants = getRows_('PesertaMapelPilihan').filter(function (row) { return String(row.groupId) === String(group.groupId); });
    return Object.assign({}, group, {
      subjectName: subject ? subject.subjectName : '',
      subjectCode: subject ? subject.code : '',
      teacherName: teacher ? teacher.fullName : '',
      studentIds: participants.map(function (row) { return String(row.studentId); }),
      studentCount: participants.length
    });
  });
  return { groups: groups };
}

function saveElectiveGroup_(data, user) {
  const groupName = requiredString_(data.groupName, 'Nama kelompok', 120);
  const subjectId = requiredString_(data.subjectId, 'Mata pelajaran', 100);
  const teacherId = requiredString_(data.teacherId, 'Guru pengampu', 100);
  const academicYear = requiredString_(data.academicYear, 'Tahun ajaran', 20);
  const semester = String(data.semester || '').toUpperCase();
  if (['GANJIL', 'GENAP'].indexOf(semester) === -1) throw apiError_('VALIDATION_ERROR', 'Semester harus Ganjil atau Genap.');
  const electiveSubject = findUniqueEntityById_('Mapel', subjectId);
  if (!electiveSubject || !toBoolean_(electiveSubject.isActive)) throw apiError_('NOT_FOUND', 'Mata pelajaran tidak ditemukan atau tidak aktif.');
  if (String(electiveSubject.subjectType || 'WAJIB').toUpperCase() !== 'PILIHAN') throw apiError_('VALIDATION_ERROR', 'Kelompok hanya dapat dibuat untuk mata pelajaran yang berjenis Pilihan.');
  const teacher = findUniqueUserByField_('userId', teacherId);
  if (!teacher || !toBoolean_(teacher.isActive) || parseJsonArray_(teacher.roles).indexOf('GURU_MAPEL') === -1) throw apiError_('VALIDATION_ERROR', 'Pilih akun guru mata pelajaran yang aktif.');
  const ids = Array.isArray(data.studentIds) ? data.studentIds.map(function (id) { return String(id || '').trim(); }) : [];
  if (!ids.length || ids.length > 1000) throw apiError_('VALIDATION_ERROR', 'Pilih minimal satu siswa (maksimal 1000).');
  const unique = Object.create(null);
  const students = ids.map(function (id) {
    if (!id) throw apiError_('VALIDATION_ERROR', 'ID siswa tidak boleh kosong.');
    if (unique[id]) throw apiError_('DUPLICATE', 'Siswa terpilih lebih dari satu kali.');
    unique[id] = true;
    const student = findUniqueEntityById_('Siswa', id);
    if (!student || !toBoolean_(student.isActive)) throw apiError_('VALIDATION_ERROR', 'Ada siswa yang tidak ditemukan atau tidak aktif.');
    const studentClass = findUniqueEntityById_('Kelas', student.classId);
    if (!studentClass || !toBoolean_(studentClass.isActive)) {
      throw apiError_('VALIDATION_ERROR', 'Siswa ' + String(student.fullName || id) + ' belum memiliki kelas aktif. Perbaiki penempatan kelasnya sebelum memasukkan ke kelompok mapel pilihan.');
    }
    return student;
  });
  return withWriteLock_(function () {
    // Validasi ulang semua referensi setelah memperoleh lock. Data yang lolos
    // pemeriksaan awal bisa berubah ketika permintaan menunggu lock.
    const lockedSubject = findUniqueEntityById_('Mapel', subjectId);
    if (!lockedSubject || !toBoolean_(lockedSubject.isActive) ||
        String(lockedSubject.subjectType || 'WAJIB').toUpperCase() !== 'PILIHAN') {
      throw apiError_('CONFLICT', 'Mata pelajaran berubah atau tidak lagi aktif/berjenis Pilihan. Muat ulang data.');
    }
    const lockedTeacherMatches = getRows_('Users').filter(function (row) {
      return String(row.userId) === teacherId;
    });
    if (lockedTeacherMatches.length > 1) throw apiError_('DATA_INCONSISTENT', 'ID guru terduplikasi pada sheet Users.');
    const lockedTeacher = lockedTeacherMatches[0] || null;
    if (!lockedTeacher || !toBoolean_(lockedTeacher.isActive) ||
        parseJsonArray_(lockedTeacher.roles).indexOf('GURU_MAPEL') === -1) {
      throw apiError_('CONFLICT', 'Akun guru berubah atau tidak lagi aktif sebagai guru mata pelajaran.');
    }
    const lockedStudents = ids.map(function (id) {
      const student = findUniqueEntityById_('Siswa', id);
      if (!student || !toBoolean_(student.isActive)) {
        throw apiError_('CONFLICT', 'Ada siswa yang berubah status atau tidak lagi aktif. Muat ulang daftar siswa.');
      }
      const studentClass = findUniqueEntityById_('Kelas', student.classId);
      if (!studentClass || !toBoolean_(studentClass.isActive)) {
        throw apiError_('CONFLICT', 'Kelas siswa ' + String(student.fullName || id) + ' tidak lagi aktif.');
      }
      return student;
    });
    const groupId = String(data.groupId || makeId_());
    const current = findUniqueEntityById_('KelompokMapelPilihan', groupId);
    if (current && (String(current.subjectId) !== subjectId || String(current.academicYear) !== academicYear || String(current.semester) !== semester)) {
      throw apiError_('CONFLICT', 'Mapel atau periode kelompok yang sudah dibuat tidak dapat diganti. Buat kelompok baru.');
    }
    const duplicateGroup = getRows_('KelompokMapelPilihan').find(function (row) {
      return String(row.groupId) !== groupId && String(row.subjectId) === subjectId &&
        String(row.groupName).toLowerCase() === groupName.toLowerCase() &&
        String(row.academicYear) === academicYear && String(row.semester) === semester;
    });
    if (duplicateGroup) throw apiError_('DUPLICATE', 'Nama kelompok tersebut sudah digunakan untuk mapel dan periode ini.');
    lockedStudents.forEach(function (student) {
      const alreadyInRegularClass = getRows_('Pengampu').some(function (assignment) {
        return String(assignment.classId) === String(student.classId) && String(assignment.subjectId) === subjectId &&
          String(assignment.academicYear) === academicYear && String(assignment.semester) === semester;
      });
      if (alreadyInRegularClass) throw apiError_('CONFLICT', student.fullName + ' sudah memiliki penugasan kelas reguler untuk mata pelajaran ini.');
      const alreadyInOtherGroup = getRows_('PesertaMapelPilihan').some(function (participant) {
        if (String(participant.studentId) !== String(student.studentId) || String(participant.groupId) === groupId) return false;
        const otherGroup = electiveGroupById_(participant.groupId);
        return otherGroup && String(otherGroup.subjectId) === subjectId && String(otherGroup.academicYear) === academicYear && String(otherGroup.semester) === semester;
      });
      if (alreadyInOtherGroup) throw apiError_('CONFLICT', student.fullName + ' sudah terdaftar pada kelompok mapel pilihan ini.');
    });
    const existingMembers = getRows_('PesertaMapelPilihan').filter(function (row) { return String(row.groupId) === groupId; }) .map(function (row) { return String(row.studentId || '').trim(); }).sort();
    const nextMembers = ids.slice().sort();
    const membershipChanged = JSON.stringify(existingMembers) !== JSON.stringify(nextMembers);
    if (current && membershipChanged) {
      const hasLearningData = getRows_('Nilai').some(function (row) {
        return existingMembers.indexOf(String(row.studentId)) !== -1 && String(row.subjectId) === subjectId &&
          String(row.academicYear) === academicYear && String(row.semester) === semester;
      }) || getRows_('NilaiAsesmen').some(function (row) {
        return existingMembers.indexOf(String(row.studentId)) !== -1 && String(row.subjectId) === subjectId &&
          String(row.academicYear) === academicYear && String(row.semester) === semester;
      }) || getRows_('TujuanPembelajaran').some(function (row) {
        return String(row.assignmentId) === String(groupId) || String(row.classId) === String(groupId);
      }) || getRows_('CapaianTP').some(function (row) {
        return String(row.assignmentId) === String(groupId) || String(row.classId) === String(groupId);
      });
      if (hasLearningData) throw apiError_('CONFLICT', 'Peserta kelompok tidak dapat diubah karena kelompok sudah memiliki data nilai atau capaian. Buat kelompok baru untuk perubahan peserta.');

      // Peserta baru juga tidak boleh membawa nilai mapel/periode yang sama dari
      // penugasan lain; kolom classId pada Nilai menyimpan kelas asal siswa,
      // bukan groupId, sehingga nilai lama berpotensi terbaca sebagai nilai kelompok baru.
      const addedMemberIds = nextMembers.filter(function (id) { return existingMembers.indexOf(id) === -1; });
      const hasPriorSubjectData = getRows_('Nilai').some(function (row) {
        return addedMemberIds.indexOf(String(row.studentId)) !== -1 &&
          String(row.subjectId) === subjectId && String(row.academicYear) === academicYear &&
          String(row.semester) === semester;
      }) || getRows_('NilaiAsesmen').some(function (row) {
        return addedMemberIds.indexOf(String(row.studentId)) !== -1 &&
          String(row.subjectId) === subjectId && String(row.academicYear) === academicYear &&
          String(row.semester) === semester;
      }) || getRows_('CapaianTP').some(function (achievement) {
        if (addedMemberIds.indexOf(String(achievement.studentId)) === -1) return false;
        const tp = findUniqueEntityById_('TujuanPembelajaran', achievement.tpId);
        return Boolean(tp && String(tp.subjectId) === subjectId &&
          String(tp.academicYear) === academicYear && String(tp.semester) === semester);
      });
      if (hasPriorSubjectData) {
        throw apiError_('CONFLICT', 'Peserta baru sudah memiliki nilai atau capaian pada mapel dan periode ini dari penugasan sebelumnya. Periksa riwayatnya sebelum memasukkan siswa ke kelompok.');
      }
    }
    // Pergantian guru disinkronkan ke seluruh kelompok mapel/periode yang sama.
    // Jika sudah ada data akademik, jangan pindahkan kepemilikan penugasan karena
    // Nilai dan TP menyimpan teacherId lama untuk menjaga jejak serta narasi rapor.
    const teacherChanged = Boolean(current && String(current.teacherId) !== teacherId);
    const relatedGroups = teacherChanged
      ? getRows_('KelompokMapelPilihan').filter(function (row) {
          return String(row.subjectId) === subjectId &&
            String(row.academicYear) === academicYear &&
            String(row.semester) === semester;
        })
      : [current || { groupId: groupId }];
    const relatedGroupIds = relatedGroups.map(function (row) { return String(row.groupId || '').trim(); });
    if (relatedGroupIds.some(function (id) { return !id; }) ||
        new Set(relatedGroupIds).size !== relatedGroupIds.length) {
      throw apiError_('DATA_INCONSISTENT', 'ID kelompok mapel pilihan kosong atau ganda pada mapel dan periode ini. Periksa data sebelum mengubah penugasan guru.');
    }
    if (teacherChanged) {
      const relatedGroupIds = relatedGroups.map(function (row) { return String(row.groupId); });
      const relatedMemberIds = getRows_('PesertaMapelPilihan').filter(function (row) {
        return relatedGroupIds.indexOf(String(row.groupId)) !== -1;
      }).map(function (row) { return String(row.studentId); });
      const hasAcademicData = getRows_('Nilai').some(function (row) {
        return relatedMemberIds.indexOf(String(row.studentId)) !== -1 &&
          String(row.subjectId) === subjectId && String(row.academicYear) === academicYear &&
          String(row.semester) === semester;
      }) || getRows_('NilaiAsesmen').some(function (row) {
        return relatedMemberIds.indexOf(String(row.studentId)) !== -1 &&
          String(row.subjectId) === subjectId && String(row.academicYear) === academicYear &&
          String(row.semester) === semester;
      }) || getRows_('TujuanPembelajaran').some(function (row) {
        return relatedGroupIds.indexOf(String(row.classId)) !== -1 ||
          relatedGroupIds.indexOf(String(row.assignmentId)) !== -1;
      }) || getRows_('CapaianTP').some(function (row) {
        return relatedGroupIds.indexOf(String(row.classId)) !== -1 ||
          relatedGroupIds.indexOf(String(row.assignmentId)) !== -1;
      });
      if (hasAcademicData) {
        throw apiError_('CONFLICT', 'Guru mapel pilihan tidak dapat diganti karena sudah ada nilai atau capaian TP pada kelompok mapel dan periode ini. Pertahankan guru lama agar riwayat penilaian dan rapor tetap utuh.');
      }
    }

    const relatedGroupIdsForRollback = relatedGroups.map(function (row) { return String(row.groupId); });
    const previousGroup = current ? Object.assign({}, current) : null;
    const previousRelatedGroups = relatedGroups.filter(function (row) { return String(row.groupId) !== groupId; }).map(function (row) { return Object.assign({}, row); });
    const previousAssignments = getRows_('Pengampu').filter(function (row) {
      return relatedGroupIdsForRollback.indexOf(String(row.classId)) !== -1 &&
        String(row.subjectId) === subjectId && String(row.academicYear) === academicYear && String(row.semester) === semester;
    }).map(function (row) { return Object.assign({}, row); });
    const previousParticipants = getRows_('PesertaMapelPilihan').filter(function (row) { return String(row.groupId) === groupId; }).map(function (row) { return Object.assign({}, row); });
    const assignmentSnapshotIds = Object.create(null);
    previousAssignments.forEach(function (row) {
      const id = String(row.assignmentId || '').trim();
      if (!id || assignmentSnapshotIds[id]) {
        throw apiError_('DATA_INCONSISTENT', 'ID penugasan kosong atau terduplikasi pada data yang akan diubah. Perbaiki sheet Pengampu sebelum menyimpan kelompok.');
      }
      assignmentSnapshotIds[id] = true;
    });
    const participantSnapshotIds = Object.create(null);
    const participantStudentIds = Object.create(null);
    previousParticipants.forEach(function (row) {
      const participantId = String(row.participantId || '').trim();
      const studentId = String(row.studentId || '').trim();
      if (!participantId || participantSnapshotIds[participantId] || !studentId || participantStudentIds[studentId]) {
        throw apiError_('DATA_INCONSISTENT', 'Data peserta kelompok memiliki ID kosong/duplikat atau siswa ganda. Perbaiki sheet PesertaMapelPilihan sebelum menyimpan kelompok.');
      }
      participantSnapshotIds[participantId] = true;
      participantStudentIds[studentId] = true;
    });
    try {
      const now = nowIso_();
      const group = {
        groupId: groupId, groupName: groupName, subjectId: subjectId, teacherId: teacherId,
        academicYear: academicYear, semester: semester, isActive: data.isActive !== false,
        createdAt: current ? current.createdAt : now, updatedAt: now, createdBy: current ? current.createdBy : user.userId
      };
      if (current) writeRecord_('KelompokMapelPilihan', current._rowNumber, group);
      else appendRecords_('KelompokMapelPilihan', [group]);
  
      // Pengampu tetap menjadi sumber daftar tugas guru. classId khusus ini hanya dipakai sebagai kunci kelompok;
      // kelas asli siswa tetap tersimpan pada Siswa dan Nilai.
      // Jika guru pada salah satu kelompok diganti, samakan guru untuk seluruh kelompok
      // mapel dan periode yang sama (misalnya kelompok XI dan XII untuk PMKR).
      relatedGroups.forEach(function (relatedGroup) {
        // Kelompok yang sedang diedit sudah ditulis menggunakan objek `group` di atas.
        // Jangan tulis ulang dari snapshot `relatedGroup` yang masih berisi nilai lama,
        // karena itu dapat membatalkan perubahan nama/status kelompok saat guru diganti.
        if (String(relatedGroup.groupId) !== groupId && String(relatedGroup.teacherId) !== teacherId) {
          writeRecord_('KelompokMapelPilihan', relatedGroup._rowNumber, Object.assign({}, relatedGroup, {
            teacherId: teacherId,
            updatedAt: now
          }));
        }
        const assignments = getRows_('Pengampu').filter(function (row) {
          return String(row.classId) === String(relatedGroup.groupId) &&
            String(row.subjectId) === subjectId &&
            String(row.academicYear) === academicYear &&
            String(row.semester) === semester;
        });
        if (assignments.length > 1) {
          throw apiError_('DATA_INCONSISTENT', 'Penugasan kelompok mapel pilihan terduplikasi. Periksa sheet Pengampu sebelum menyimpan kelompok.');
        }
        const assignment = assignments[0] || null;
        if (assignment) {
          if (String(assignment.teacherId) !== teacherId) {
            writeRecord_('Pengampu', assignment._rowNumber, Object.assign({}, assignment, { teacherId: teacherId }));
          }
        } else {
          appendRecords_('Pengampu', [{
            assignmentId: makeId_(), teacherId: teacherId, subjectId: subjectId,
            classId: relatedGroup.groupId, academicYear: academicYear, semester: semester,
            createdAt: now, createdBy: user.userId
          }]);
        }
      });
  
      getRows_('PesertaMapelPilihan').filter(function (row) { return String(row.groupId) === groupId; }).sort(function (a, b) { return b._rowNumber - a._rowNumber; }).forEach(function (row) {
        deleteRecord_('PesertaMapelPilihan', row._rowNumber);
      });
      appendRecords_('PesertaMapelPilihan', lockedStudents.map(function (student) {
        return { participantId: makeId_(), groupId: groupId, studentId: student.studentId, createdAt: now, createdBy: user.userId };
      }));
      addLog_(user, current ? 'UPDATE_ELECTIVE_GROUP' : 'CREATE_ELECTIVE_GROUP', 'KelompokMapelPilihan', groupId, { studentCount: lockedStudents.length, subjectId: subjectId });
      return { group: Object.assign({}, group, { studentIds: ids, studentCount: lockedStudents.length }) };
    } catch (saveError) {
      const rollbackErrors = [];
      const noteRollbackError = function (error) { rollbackErrors.push(error && error.message ? error.message : String(error)); };
      try {
        const savedGroup = findUniqueEntityById_('KelompokMapelPilihan', groupId);
        if (previousGroup) {
          if (savedGroup) writeRecord_('KelompokMapelPilihan', savedGroup._rowNumber, previousGroup);
          else { const restored = Object.assign({}, previousGroup); delete restored._rowNumber; appendRecords_('KelompokMapelPilihan', [restored]); }
        } else if (savedGroup) deleteRecord_('KelompokMapelPilihan', savedGroup._rowNumber);
      } catch (error) { noteRollbackError(error); }
      previousRelatedGroups.forEach(function (snapshot) {
        try {
          const saved = findUniqueEntityById_('KelompokMapelPilihan', snapshot.groupId);
          if (saved) writeRecord_('KelompokMapelPilihan', saved._rowNumber, snapshot);
          else { const restored = Object.assign({}, snapshot); delete restored._rowNumber; appendRecords_('KelompokMapelPilihan', [restored]); }
        } catch (error) { noteRollbackError(error); }
      });
      // Hapus hanya baris baru, satu per satu, lalu pulihkan snapshot berdasarkan ID.
      // Setiap pemulihan berdiri sendiri agar satu kegagalan tidak melewati baris lain.
      const restoreSnapshots = function (sheetName, primaryKey, snapshots, isCurrentRow) {
        const snapshotIds = Object.create(null);
        snapshots.forEach(function (row) { snapshotIds[String(row[primaryKey])] = true; });
        getRows_(sheetName).filter(isCurrentRow).sort(function (a, b) { return b._rowNumber - a._rowNumber; })
          .forEach(function (row) {
            if (snapshotIds[String(row[primaryKey])]) return;
            try { deleteRecord_(sheetName, row._rowNumber); }
            catch (error) { noteRollbackError(error); }
          });
        snapshots.forEach(function (snapshot) {
          try {
            const saved = findUniqueEntityById_(sheetName, snapshot[primaryKey]);
            if (saved) writeRecord_(sheetName, saved._rowNumber, snapshot);
            else {
              const restored = Object.assign({}, snapshot);
              delete restored._rowNumber;
              appendRecords_(sheetName, [restored]);
            }
          } catch (error) { noteRollbackError(error); }
        });
      };
      restoreSnapshots('Pengampu', 'assignmentId', previousAssignments, function (row) {
        return relatedGroupIdsForRollback.indexOf(String(row.classId)) !== -1 &&
          String(row.subjectId) === subjectId && String(row.academicYear) === academicYear && String(row.semester) === semester;
      });
      restoreSnapshots('PesertaMapelPilihan', 'participantId', previousParticipants, function (row) {
        return String(row.groupId) === groupId;
      });
      if (rollbackErrors.length) throw apiError_('SAVE_INCONSISTENT', 'Penyimpanan kelompok mapel pilihan gagal dan pemulihan tidak tuntas. Periksa kelompok, penugasan, dan pesertanya sebelum mencoba ulang. Detail: ' +
        (saveError && saveError.message ? saveError.message : String(saveError)) + ' / Pemulihan: ' + rollbackErrors.join('; '));
      throw apiError_('SAVE_FAILED', 'Penyimpanan kelompok mapel pilihan dibatalkan. Data sebelumnya telah dipulihkan. Detail: ' +
        (saveError && saveError.message ? saveError.message : String(saveError)));
    }
  });
}
function deleteElectiveGroup_(data, user) {
  const groupId = requiredString_(data.groupId, 'ID kelompok', 100);
  return withWriteLock_(function () {
    const group = findById_('KelompokMapelPilihan', groupId);
    if (!group) throw apiError_('NOT_FOUND', 'Kelompok mapel pilihan tidak ditemukan.');
    const participants = getRows_('PesertaMapelPilihan').filter(function (row) { return String(row.groupId) === groupId; });
    const assignments = getRows_('Pengampu').filter(function (row) { return String(row.classId) === groupId; });
    const memberIds = participants.map(function (row) { return String(row.studentId); });
    const groupAssignmentIds = assignments.map(function (row) { return String(row.assignmentId); });
    const used = getRows_('Nilai').some(function (row) {
      return memberIds.indexOf(String(row.studentId)) !== -1 && String(row.subjectId) === String(group.subjectId) &&
        String(row.academicYear) === String(group.academicYear) && String(row.semester) === String(group.semester);
    }) || getRows_('NilaiAsesmen').some(function (row) {
      return memberIds.indexOf(String(row.studentId)) !== -1 && String(row.subjectId) === String(group.subjectId) &&
        String(row.academicYear) === String(group.academicYear) && String(row.semester) === String(group.semester);
    }) || getRows_('TujuanPembelajaran').some(function (row) {
      return String(row.classId) === groupId || groupAssignmentIds.indexOf(String(row.assignmentId)) !== -1;
    }) || getRows_('CapaianTP').some(function (row) {
      return String(row.classId) === groupId || groupAssignmentIds.indexOf(String(row.assignmentId)) !== -1;
    });
    if (used) throw apiError_('CONFLICT', 'Kelompok sudah memiliki data penilaian atau capaian kompetensi. Nonaktifkan kelompok, jangan hapus.');

    const deletedParticipants = [];
    const deletedAssignments = [];
    let groupDeleted = false;
    try {
      participants.slice().sort(function (a, b) { return b._rowNumber - a._rowNumber; }).forEach(function (row) {
        deleteRecord_('PesertaMapelPilihan', row._rowNumber);
        deletedParticipants.push(row);
      });
      assignments.slice().sort(function (a, b) { return b._rowNumber - a._rowNumber; }).forEach(function (row) {
        deleteRecord_('Pengampu', row._rowNumber);
        deletedAssignments.push(row);
      });
      deleteRecord_('KelompokMapelPilihan', group._rowNumber);
      groupDeleted = true;
      addLog_(user, 'DELETE_ELECTIVE_GROUP', 'KelompokMapelPilihan', groupId, {});
    } catch (deleteError) {
      const rollbackErrors = [];
      const noteRollbackError = function (error) {
        rollbackErrors.push(error && error.message ? error.message : String(error));
      };
      // Pulihkan setiap entitas secara terpisah. Kegagalan satu sheet tidak
      // boleh menghentikan pemulihan penugasan atau peserta pada sheet lain.
      if (groupDeleted) {
        try {
          const savedGroup = findById_('KelompokMapelPilihan', groupId);
          if (!savedGroup) {
            const restoredGroup = Object.assign({}, group);
            delete restoredGroup._rowNumber;
            appendRecords_('KelompokMapelPilihan', [restoredGroup]);
          }
        } catch (error) { noteRollbackError(error); }
      }
      deletedAssignments.forEach(function (snapshot) {
        try {
          const saved = findById_('Pengampu', snapshot.assignmentId);
          if (!saved) {
            const restored = Object.assign({}, snapshot);
            delete restored._rowNumber;
            appendRecords_('Pengampu', [restored]);
          }
        } catch (error) { noteRollbackError(error); }
      });
      deletedParticipants.forEach(function (snapshot) {
        try {
          const saved = findById_('PesertaMapelPilihan', snapshot.participantId);
          if (!saved) {
            const restored = Object.assign({}, snapshot);
            delete restored._rowNumber;
            appendRecords_('PesertaMapelPilihan', [restored]);
          }
        } catch (error) { noteRollbackError(error); }
      });
      if (rollbackErrors.length) {
        throw apiError_('SAVE_INCONSISTENT', 'Penghapusan kelompok gagal dan sebagian pemulihan data tidak tuntas. Jangan ulangi penghapusan; periksa kelompok, peserta, dan penugasannya. Detail: ' +
          (deleteError && deleteError.message ? deleteError.message : String(deleteError)) + ' / Pemulihan: ' + rollbackErrors.join('; '));
      }
      throw apiError_('DELETE_FAILED', 'Penghapusan kelompok dibatalkan. Data yang sempat terhapus telah dipulihkan. Detail: ' +
        (deleteError && deleteError.message ? deleteError.message : String(deleteError)));
    }
    return { deleted: true };
  });
}

function getTeacherAssignments_(data, user) {
  const term = getActiveTerm_(data);
  const allAssignments = getReferenceRows_('Pengampu');
  const assignmentIdCounts = Object.create(null);
  allAssignments.forEach(function (row) {
    const id = String(row.assignmentId || '').trim();
    if (id) assignmentIdCounts[id] = (assignmentIdCounts[id] || 0) + 1;
  });
  const assignments = allAssignments.filter(function (row) {
    if (String(row.teacherId) !== String(user.userId) || String(row.academicYear) !== term.academicYear || String(row.semester) !== term.semester) return false;
    const group = electiveGroupById_(row.classId);
    if (group) {
      return String(group.teacherId) === String(row.teacherId) &&
        String(group.subjectId) === String(row.subjectId) &&
        String(group.academicYear) === String(row.academicYear) &&
        String(group.semester) === String(row.semester);
    }
    const classRecord = findByIdCached_('Kelas', row.classId);
    return Boolean(classRecord && toBoolean_(classRecord.isActive));
  });
  const assignmentIds = Object.create(null);
  const assignmentKeys = Object.create(null);
  assignments.forEach(function (row) {
    const assignmentId = String(row.assignmentId || '').trim();
    const keyParts = [row.teacherId, row.classId, row.subjectId, row.academicYear, row.semester]
      .map(function (value) { return String(value || '').trim(); });
    const naturalKey = JSON.stringify(keyParts);
    if (!assignmentId || assignmentIdCounts[assignmentId] !== 1 || assignmentIds[assignmentId] || keyParts.some(function (value) { return !value; }) || assignmentKeys[naturalKey]) {
      throw apiError_('DATA_INCONSISTENT', 'Daftar penugasan tidak dapat ditampilkan karena terdapat ID kosong/duplikat atau penugasan ganda. Periksa sheet Pengampu.');
    }
    assignmentIds[assignmentId] = true;
    assignmentKeys[naturalKey] = true;
  });
  return { term: term, locked: isSemesterLocked_(term.academicYear, term.semester), assignments: enrichAssignments_(assignments), scoreWeights: getScoreWeights_() };
}

function enrichAssignments_(assignments) {
  return assignments.map(function (assignment) {
    const group = electiveGroupById_(assignment.classId);
    const classRecord = group ? null : findByIdCached_('Kelas', assignment.classId);
    const subject = findByIdCached_('Mapel', assignment.subjectId);
    return {
      assignmentId: assignment.assignmentId,
      class: group
        ? { classId: group.groupId, className: group.groupName + ' · Kelompok pilihan', tingkat: '', isElective: true, studentCount: getRows_('PesertaMapelPilihan').filter(function (row) { return String(row.groupId) === String(group.groupId); }).length }
        : classRecord ? { classId: classRecord.classId, className: classRecord.className, tingkat: classRecord.tingkat || '', isElective: false } : null,
      subject: subject ? { subjectId: subject.subjectId, subjectName: subject.subjectName, subjectGroup: subject.subjectGroup, subjectType: subject.subjectType || 'WAJIB', formativeWeight: Number(subject.formativeWeight), summativeWeight: Number(subject.summativeWeight) } : null,
      academicYear: assignment.academicYear,
      semester: assignment.semester
    };
  });
}

function findByIdCached_(sheetName, id) {
  const key = PRIMARY_KEYS[sheetName];
  const matches = getReferenceRows_(sheetName).filter(function (row) {
    return String(row[key]) === String(id);
  });
  if (matches.length > 1) {
    throw apiError_('DATA_INCONSISTENT', 'Ditemukan ID ' + key + ' yang terduplikasi pada sheet ' + sheetName + '. Periksa data master sebelum melanjutkan.');
  }
  return matches[0] || null;
}

function electiveGroupById_(groupId) {
  const matches = getRows_('KelompokMapelPilihan').filter(function (row) {
    return String(row.groupId) === String(groupId);
  });
  if (matches.length > 1) {
    throw apiError_('DATA_INCONSISTENT', 'ID kelompok mapel pilihan terduplikasi. Periksa sheet KelompokMapelPilihan.');
  }
  const group = matches[0] || null;
  return group && toBoolean_(group.isActive) ? group : null;
}

function isElectiveParticipant_(groupId, studentId) {
  const matches = getRows_('PesertaMapelPilihan').filter(function (row) {
    return String(row.groupId) === String(groupId) && String(row.studentId) === String(studentId);
  });
  if (matches.length > 1) {
    throw apiError_('DATA_INCONSISTENT', 'Siswa tercatat lebih dari satu kali sebagai peserta kelompok mapel pilihan. Periksa sheet PesertaMapelPilihan.');
  }
  return matches.length === 1;
}

function requireTeacherAssignment_(user, classId, subjectId, term, studentId) {
  const allAssignments = getReferenceRows_('Pengampu');
  const directMatches = allAssignments.filter(function (row) {
    return String(row.teacherId) === String(user.userId) && String(row.classId) === String(classId) &&
      String(row.subjectId) === String(subjectId) && String(row.academicYear) === String(term.academicYear) &&
      String(row.semester) === String(term.semester);
  });
  if (directMatches.length > 1) {
    throw apiError_('DATA_INCONSISTENT', 'Ditemukan lebih dari satu penugasan guru untuk mapel, kelas, dan semester ini. Periksa sheet Pengampu.');
  }
  let assignment = directMatches[0] || null;
  if (!assignment && studentId) {
    const groupMatches = allAssignments.filter(function (row) {
      if (String(row.teacherId) !== String(user.userId) || String(row.subjectId) !== String(subjectId) ||
          String(row.academicYear) !== String(term.academicYear) || String(row.semester) !== String(term.semester)) return false;
      const group = electiveGroupById_(row.classId);
      return Boolean(group && String(group.teacherId) === String(row.teacherId) &&
        String(group.subjectId) === String(row.subjectId) &&
        String(group.academicYear) === String(row.academicYear) &&
        String(group.semester) === String(row.semester) && isElectiveParticipant_(row.classId, studentId));
    });
    if (groupMatches.length > 1) {
      throw apiError_('DATA_INCONSISTENT', 'Siswa tercatat pada lebih dari satu penugasan kelompok mapel pilihan yang cocok. Periksa sheet Pengampu dan PesertaMapelPilihan.');
    }
    assignment = groupMatches[0] || null;
  }
  if (!assignment) {
    throw apiError_('FORBIDDEN', 'Guru tidak ditugaskan pada mapel, kelas, atau semester tersebut.');
  }
  const assignmentFields = ['assignmentId', 'teacherId', 'classId', 'subjectId', 'academicYear', 'semester'];
  if (assignmentFields.some(function (field) { return !String(assignment[field] || '').trim(); })) {
    throw apiError_('DATA_INCONSISTENT', 'Data penugasan memiliki ID atau referensi wajib yang kosong. Periksa sheet Pengampu.');
  }
  const normalizedAssignmentId = String(assignment.assignmentId).trim();
  const duplicateAssignmentId = allAssignments.filter(function (row) {
    return String(row.assignmentId || '').trim() === normalizedAssignmentId;
  });
  if (duplicateAssignmentId.length > 1) {
    throw apiError_('DATA_INCONSISTENT', 'ID penugasan ditemukan lebih dari satu kali. Periksa sheet Pengampu.');
  }
  const group = electiveGroupById_(assignment.classId);
  if (!group) {
    const classRecord = findByIdCached_('Kelas', assignment.classId);
    if (!classRecord || !toBoolean_(classRecord.isActive)) {
      throw apiError_('FORBIDDEN', 'Penugasan mengarah ke kelas atau kelompok yang tidak aktif.');
    }
  } else if (String(group.teacherId) !== String(assignment.teacherId) ||
      String(group.subjectId) !== String(assignment.subjectId) ||
      String(group.academicYear) !== String(assignment.academicYear) ||
      String(group.semester) !== String(assignment.semester)) {
    throw apiError_('FORBIDDEN', 'Data penugasan tidak sesuai dengan kelompok mapel pilihan. Hubungi administrator.');
  }
  if (group && studentId && !isElectiveParticipant_(group.groupId, studentId)) {
    throw apiError_('FORBIDDEN', 'Siswa bukan peserta kelompok mapel pilihan ini.');
  }
  return assignment;
}
/**
 * TP terikat pada satu penugasan: guru + mapel + kelas/kelompok + tahun ajaran + semester.
 * Dengan demikian TP mapel/tingkat berbeda tidak pernah tercampur.
 */
function getTeacherTpAssignment_(data, user) {
  const term = getActiveTerm_(data);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const subjectId = requiredString_(data.subjectId, 'ID mata pelajaran', 100);
  const assignment = requireTeacherAssignment_(user, classId, subjectId, term);
  return { term: term, assignment: assignment, classId: String(assignment.classId), subjectId: subjectId };
}

function getTeacherTpList_(data, user) {
  const context = getTeacherTpAssignment_(data, user);
  const tps = getRows_('TujuanPembelajaran').filter(function (tp) {
    return String(tp.assignmentId || '').trim() === String(context.assignment.assignmentId || '').trim() &&
      String(tp.teacherId || '').trim() === String(user.userId || '').trim() && toBoolean_(tp.isActive);
  }).sort(function (a, b) { return Number(a.sequence) - Number(b.sequence); }).map(function (tp) {
    const copy = Object.assign({}, tp); delete copy._rowNumber; return copy;
  });
  const tpIds = Object.create(null);
  tps.forEach(function (tp) {
    const id = String(tp.tpId || '').trim();
    if (!id || tpIds[id]) {
      throw apiError_('DATA_INCONSISTENT', 'Daftar TP tidak dapat ditampilkan karena ID TP kosong atau terduplikasi pada penugasan ini. Periksa sheet TujuanPembelajaran.');
    }
    tpIds[id] = true;
  });
  const achievements = getRows_('CapaianTP').filter(function (item) {
    return String(item.assignmentId || '').trim() === String(context.assignment.assignmentId || '').trim() &&
      tpIds[String(item.tpId || '').trim()];
  });
  const achievementKeys = Object.create(null);
  achievements.forEach(function (item) {
    const studentId = String(item.studentId || '').trim();
    const key = JSON.stringify([String(item.tpId || '').trim(), studentId]);
    if (!studentId || achievementKeys[key]) {
      throw apiError_('DATA_INCONSISTENT', 'Capaian TP tidak dapat ditampilkan karena terdapat data siswa kosong atau capaian ganda untuk TP yang sama. Periksa sheet CapaianTP.');
    }
    achievementKeys[key] = true;
  });
  const publicAchievements = achievements.map(function (item) {
    const copy = Object.assign({}, item);
    copy.assessmentScores = parseJsonArray_(item.assessmentScores);
    // Data lama tetap dapat dibaca sebagai satu asesmen formatif.
    if (!copy.assessmentScores.length && item.score !== '' && item.score !== null && item.score !== undefined) {
      copy.assessmentScores = [Number(item.score)];
    }
    delete copy._rowNumber;
    return copy;
  });
  return { term: context.term, assignmentId: context.assignment.assignmentId,
    tps: tps, achievements: publicAchievements };
}

function saveTeacherTp_(data, user) {
  const context = getTeacherTpAssignment_(data, user);
  const title = requiredString_(data.title, 'Rumusan tujuan pembelajaran', 1000);
  const sequence = asFiniteNumber_(data.sequence, 'Nomor TP', 1, 99);
  if (!Number.isInteger(sequence)) {
    throw apiError_('VALIDATION_ERROR', 'Nomor TP harus berupa bilangan bulat antara 1 sampai 99.');
  }
  return withWriteLock_(function () {
    assertSemesterOpen_(context.term.academicYear, context.term.semester);
    // Konteks awal dibaca sebelum lock. Pastikan penugasan belum berubah
    // selama menunggu lock agar TP tidak tersimpan pada penugasan yang dicabut.
    const activeAssignment = requireTeacherAssignment_(user, context.classId, context.subjectId, context.term);
    if (String(activeAssignment.assignmentId) !== String(context.assignment.assignmentId)) {
      throw apiError_('FORBIDDEN', 'Penugasan berubah. Muat ulang daftar mapel dan coba kembali.');
    }
    const all = getRows_('TujuanPembelajaran');
    let current = null;
    if (data.tpId) {
      const matchingTps = all.filter(function (tp) { return String(tp.tpId) === String(data.tpId); });
      if (matchingTps.length > 1) {
        throw apiError_('DATA_INCONSISTENT', 'ID tujuan pembelajaran terduplikasi. Perbaiki sheet TujuanPembelajaran sebelum mengubah TP.');
      }
      current = matchingTps[0] || null;
      if (!current || String(current.assignmentId) !== String(context.assignment.assignmentId) ||
          String(current.teacherId) !== String(user.userId)) {
        throw apiError_('FORBIDDEN', 'TP tidak termasuk penugasan ini.');
      }
    }
    // Setelah ada nilai FINAL, definisi TP untuk penugasan ini menjadi arsip.
    // Perubahan judul/urutan maupun penambahan TP baru dapat mengubah narasi rapor historis.
    const tpElectiveGroup = electiveGroupById_(context.classId);
    const hasFinalGrade = getRows_('Nilai').some(function (grade) {
      const belongsToAssignment = String(grade.classId) === String(context.classId) ||
        (tpElectiveGroup && isElectiveParticipant_(context.classId, grade.studentId));
      return belongsToAssignment &&
        String(grade.teacherId) === String(user.userId) &&
        String(grade.subjectId) === String(context.subjectId) &&
        String(grade.academicYear) === String(context.term.academicYear) &&
        String(grade.semester) === String(context.term.semester) &&
        String(grade.status).toUpperCase() === 'FINAL';
    });
    if (hasFinalGrade) {
      throw apiError_('CONFLICT', 'Definisi TP dikunci karena sudah ada nilai FINAL pada mapel dan kelas ini. Hubungi admin jika perlu koreksi data.');
    }
    const duplicateSequences = all.filter(function (tp) {
      return String(tp.assignmentId) === String(context.assignment.assignmentId) &&
        Number(tp.sequence) === sequence && toBoolean_(tp.isActive) &&
        (!current || String(tp.tpId) !== String(current.tpId));
    });
    if (duplicateSequences.length > 1) {
      throw apiError_('DATA_INCONSISTENT', 'Nomor TP pada penugasan ini sudah terduplikasi. Perbaiki sheet TujuanPembelajaran sebelum menyimpan.');
    }
    if (duplicateSequences.length === 1) throw apiError_('CONFLICT', 'Nomor TP tersebut sudah digunakan pada mapel dan kelas ini.');
    const now = nowIso_();
    const record = {
      tpId: current ? current.tpId : makeId_(), assignmentId: context.assignment.assignmentId,
      teacherId: user.userId, subjectId: context.subjectId, classId: context.classId,
      academicYear: context.term.academicYear, semester: context.term.semester,
      sequence: sequence, title: title, isActive: true,
      createdAt: current ? current.createdAt : now, updatedAt: now
    };
    if (current) writeRecord_('TujuanPembelajaran', current._rowNumber, record);
    else appendRecords_('TujuanPembelajaran', [record]);
    try {
      addLog_(user, current ? 'UPDATE_TP' : 'CREATE_TP', 'TujuanPembelajaran', record.tpId,
        { assignmentId: record.assignmentId, subjectId: record.subjectId, classId: record.classId, sequence: sequence });
    } catch (auditError) {
      rollbackSingleRecordAfterAuditFailure_('TujuanPembelajaran', 'tpId', record, current, auditError, 'Tujuan pembelajaran');
    }
    delete record._rowNumber;
    return { tp: record };
  });
}

function deleteTeacherTp_(data, user) {
  const context = getTeacherTpAssignment_(data, user);
  const tpId = requiredString_(data.tpId, 'ID TP', 100);
  return withWriteLock_(function () {
    assertSemesterOpen_(context.term.academicYear, context.term.semester);
    const activeAssignment = requireTeacherAssignment_(user, context.classId, context.subjectId, context.term);
    if (String(activeAssignment.assignmentId) !== String(context.assignment.assignmentId)) {
      throw apiError_('FORBIDDEN', 'Penugasan berubah. Muat ulang daftar mapel dan coba kembali.');
    }
    const all = getRows_('TujuanPembelajaran');
    const matching = all.filter(function (tp) { return String(tp.tpId) === tpId; });
    if (matching.length > 1) {
      throw apiError_('DATA_INCONSISTENT', 'ID tujuan pembelajaran terduplikasi. Periksa sheet TujuanPembelajaran.');
    }
    const current = matching[0] || null;
    if (!current || String(current.assignmentId) !== String(context.assignment.assignmentId) ||
        String(current.teacherId) !== String(user.userId) || !toBoolean_(current.isActive)) {
      throw apiError_('FORBIDDEN', 'TP tidak ditemukan atau bukan milik penugasan ini.');
    }
    const electiveGroup = electiveGroupById_(context.classId);
    const hasFinalGrade = getRows_('Nilai').some(function (grade) {
      const belongsToAssignment = String(grade.classId) === String(context.classId) ||
        (electiveGroup && isElectiveParticipant_(context.classId, grade.studentId));
      return belongsToAssignment &&
        String(grade.teacherId) === String(user.userId) &&
        String(grade.subjectId) === String(context.subjectId) &&
        String(grade.academicYear) === String(context.term.academicYear) &&
        String(grade.semester) === String(context.term.semester) &&
        String(grade.status).toUpperCase() === 'FINAL';
    });
    if (hasFinalGrade) {
      throw apiError_('CONFLICT', 'TP tidak dapat dihapus karena sudah ada nilai FINAL pada mapel dan kelas ini.');
    }
    const hasAchievements = getRows_('CapaianTP').some(function (item) {
      return String(item.tpId) === tpId &&
        String(item.assignmentId || '') === String(context.assignment.assignmentId);
    });
    if (hasAchievements) {
      throw apiError_('CONFLICT', 'TP tidak dapat dihapus karena sudah memiliki data capaian siswa. Hapus atau koreksi capaian terkait terlebih dahulu.');
    }
    const updated = Object.assign({}, current, { isActive: false, updatedAt: nowIso_() });
    writeRecord_('TujuanPembelajaran', current._rowNumber, updated);
    try {
      addLog_(user, 'DELETE_TP', 'TujuanPembelajaran', tpId, {
        assignmentId: current.assignmentId, subjectId: current.subjectId,
        classId: current.classId, sequence: current.sequence
      });
    } catch (auditError) {
      rollbackSingleRecordAfterAuditFailure_('TujuanPembelajaran', 'tpId', updated, current, auditError, 'Penghapusan tujuan pembelajaran');
    }
    delete updated._rowNumber;
    return { deleted: true, tpId: tpId };
  });
}

function saveTeacherTpAssessment_(data, user) {
  const result = saveTeacherTpAssessmentsBulk_({ items: [data] }, user);
  return { saved: result.saved, item: result.items[0] };
}

function saveTeacherTpAssessmentsBulk_(data, user) {
  const items = Array.isArray(data.items) ? data.items : [];
  if (!items.length) throw apiError_('VALIDATION_ERROR', 'Tidak ada capaian TP untuk disimpan.');
  if (items.length > 1000) throw apiError_('VALIDATION_ERROR', 'Maksimal 1.000 capaian per proses.');

  return withWriteLock_(function () {
    const term = getActiveTerm_({});
    assertSemesterOpen_(term.academicYear, term.semester);

    // Baca setiap sheet satu kali. Seluruh baris divalidasi sebelum ada perubahan,
    // sehingga kesalahan satu siswa tidak meninggalkan impor setengah jalan.
    const tps = getRows_('TujuanPembelajaran');
    const achievements = getRows_('CapaianTP');
    const grades = getRows_('Nilai');
    const students = getRows_('Siswa');
    const subjects = getRows_('Mapel');
    const classes = getRows_('Kelas');
    const assignments = getReferenceRows_('Pengampu');
    const electiveGroups = getRows_('KelompokMapelPilihan');
    const electiveParticipants = getRows_('PesertaMapelPilihan');
    const seen = Object.create(null);
    const updates = [];
    const inserts = [];
    const now = nowIso_();

    items.forEach(function (item, index) {
      const tpId = requiredString_(item.tpId, 'ID TP', 100);
      const studentId = requiredString_(item.studentId, 'ID siswa', 100);
      const uniqueKey = JSON.stringify([tpId, studentId]);
      if (seen[uniqueKey]) throw apiError_('VALIDATION_ERROR', 'TP dan siswa duplikat pada baris ' + (index + 1) + '.');
      seen[uniqueKey] = true;

      const matchingTps = tps.filter(function (row) {
        return String(row.tpId) === tpId;
      });
      if (matchingTps.length > 1) {
        throw apiError_('DATA_INCONSISTENT', 'ID TP ' + tpId + ' ditemukan lebih dari satu kali. Periksa sheet TujuanPembelajaran sebelum menyimpan capaian.');
      }
      const tp = matchingTps[0] || null;
      if (!tp || String(tp.teacherId) !== String(user.userId) ||
          String(tp.academicYear) !== term.academicYear || String(tp.semester) !== term.semester ||
          !toBoolean_(tp.isActive)) {
        throw apiError_('FORBIDDEN', 'TP pada baris ' + (index + 1) + ' bukan milik penugasan aktif Anda.');
      }

      const matchingAssignments = assignments.filter(function (row) {
        return String(row.assignmentId) === String(tp.assignmentId);
      });
      if (matchingAssignments.length > 1) {
        throw apiError_('DATA_INCONSISTENT', 'ID penugasan untuk TP ' + tpId + ' ditemukan lebih dari satu kali. Periksa sheet Pengampu sebelum menyimpan capaian.');
      }
      const assignment = matchingAssignments[0] || null;
      if (!assignment || String(assignment.teacherId) !== String(user.userId) ||
          String(assignment.subjectId) !== String(tp.subjectId) ||
          String(assignment.classId) !== String(tp.classId) ||
          String(assignment.academicYear) !== term.academicYear ||
          String(assignment.semester) !== term.semester) {
        throw apiError_('FORBIDDEN', 'Penugasan TP tidak lagi aktif.');
      }

      const matchingSubjects = subjects.filter(function (row) {
        return String(row.subjectId) === String(tp.subjectId);
      });
      if (matchingSubjects.length > 1) {
        throw apiError_('DATA_INCONSISTENT', 'ID mata pelajaran pada TP ditemukan lebih dari satu kali. Periksa sheet Mapel sebelum menyimpan capaian.');
      }
      const subject = matchingSubjects[0] || null;
      if (!subject || !toBoolean_(subject.isActive)) {
        throw apiError_('FORBIDDEN', 'Mata pelajaran TP pada baris ' + (index + 1) + ' sudah tidak aktif.');
      }
      const matchingStudents = students.filter(function (row) { return String(row.studentId) === studentId; });
      if (matchingStudents.length > 1) {
        throw apiError_('DATA_INCONSISTENT', 'ID siswa ' + studentId + ' ditemukan lebih dari satu kali. Periksa sheet Siswa sebelum menyimpan capaian.');
      }
      const student = matchingStudents[0] || null;
      const matchingGroups = electiveGroups.filter(function (row) { return String(row.groupId) === String(assignment.classId); });
      if (matchingGroups.length > 1) {
        throw apiError_('DATA_INCONSISTENT', 'ID kelompok mapel pilihan ditemukan lebih dari satu kali. Periksa sheet KelompokMapelPilihan sebelum menyimpan capaian.');
      }
      const group = matchingGroups.length && toBoolean_(matchingGroups[0].isActive) ? matchingGroups[0] : null;
      const isParticipant = group && String(group.teacherId) === String(assignment.teacherId) &&
        String(group.subjectId) === String(assignment.subjectId) &&
        String(group.academicYear) === String(assignment.academicYear) &&
        String(group.semester) === String(assignment.semester) &&
        electiveParticipants.filter(function (row) {
          return String(row.groupId) === String(group.groupId) && String(row.studentId) === studentId;
        }).length === 1;
      const matchingClasses = student ? classes.filter(function (row) {
        return String(row.classId) === String(student.classId);
      }) : [];
      if (matchingClasses.length > 1) {
        throw apiError_('DATA_INCONSISTENT', 'ID kelas siswa ditemukan lebih dari satu kali. Periksa sheet Kelas sebelum menyimpan capaian.');
      }
      const studentClass = matchingClasses[0] || null;
      if (!student || !toBoolean_(student.isActive) || !studentClass || !toBoolean_(studentClass.isActive) ||
          (group ? !isParticipant : String(student.classId) !== String(assignment.classId))) {
        throw apiError_('FORBIDDEN', 'Siswa pada baris ' + (index + 1) + ' bukan peserta kelas/kelompok aktif pada penugasan.');
      }

      const matchingGrades = grades.filter(function (row) {
        return String(row.studentId) === studentId && String(row.subjectId) === String(tp.subjectId) &&
          String(row.classId) === String(student.classId) && String(row.academicYear) === term.academicYear &&
          String(row.semester) === term.semester;
      });
      if (matchingGrades.length > 1) {
        throw apiError_('DATA_INCONSISTENT', 'Ditemukan lebih dari satu nilai untuk siswa ' + student.fullName + ' pada mata pelajaran ini. Periksa sheet Nilai sebelum menyimpan capaian TP.');
      }
      const grade = matchingGrades[0] || null;
      if (grade && grade.status === 'FINAL') throw apiError_('GRADE_FINAL', 'Nilai mapel siswa ' + student.fullName + ' sudah FINAL.');

      const rawScores = Array.isArray(item.scores) ? item.scores :
        (Array.isArray(item.assessmentScores) ? item.assessmentScores :
          (item.score === undefined || item.score === '' ? [] : [item.score]));
      if (!rawScores.length || rawScores.length > 50) {
        throw apiError_('VALIDATION_ERROR', 'Setiap TP harus memiliki 1 sampai 50 nilai asesmen formatif.');
      }
      const scores = rawScores.map(function (value) { return asFiniteNumber_(value, 'Nilai asesmen formatif TP', 0, 100); });
      const score = roundNumber_(scores.reduce(function (sum, value) { return sum + value; }, 0) / scores.length, 2);
      // Uraian tidak lagi diketik ulang per siswa; narasi rapor dirangkum dari TP dan rata-rata asesmennya.
      const mastery = 'Rata-rata asesmen formatif: ' + score;
      const guidance = '';
      const matchingAchievements = achievements.filter(function (row) {
        return String(row.tpId) === tpId && String(row.studentId) === studentId;
      });
      if (matchingAchievements.length > 1) {
        throw apiError_('DATA_INCONSISTENT', 'Ditemukan lebih dari satu riwayat capaian untuk TP dan siswa ' + student.fullName + '. Periksa sheet CapaianTP sebelum menyimpan.');
      }
      const current = matchingAchievements[0] || null;
      if (current) {
        const currentAchievementId = String(current.achievementId || '').trim();
        const matchingAchievementIds = currentAchievementId ? achievements.filter(function (row) {
          return String(row.achievementId || '').trim() === currentAchievementId;
        }) : [];
        if (!currentAchievementId || matchingAchievementIds.length !== 1) {
          throw apiError_('DATA_INCONSISTENT', 'ID riwayat capaian TP kosong atau terduplikasi. Perbaiki sheet CapaianTP sebelum menyimpan.');
        }
      }
      if (current && (String(current.assignmentId) !== String(tp.assignmentId) ||
          String(current.teacherId) !== String(user.userId) ||
          String(current.subjectId) !== String(tp.subjectId) ||
          String(current.classId) !== String(tp.classId) ||
          String(current.academicYear) !== String(term.academicYear) ||
          String(current.semester) !== String(term.semester))) {
        throw apiError_('DATA_INCONSISTENT', 'Riwayat capaian TP siswa ' + student.fullName + ' tidak cocok dengan penugasan saat ini. Data perlu diperiksa administrator sebelum diperbarui.');
      }
      const record = {
        achievementId: current ? current.achievementId : makeId_(), tpId: tpId,
        assignmentId: tp.assignmentId, teacherId: user.userId, subjectId: tp.subjectId,
        classId: tp.classId, studentId: studentId, academicYear: term.academicYear,
        semester: term.semester, score: score, mastery: mastery, guidance: guidance,
        assessmentScores: JSON.stringify(scores),
        createdAt: current ? current.createdAt : now, updatedAt: now
      };
      if (current) updates.push({ rowNumber: current._rowNumber, previous: current, record: record });
      else inserts.push(record);
    });

    // Semua validasi lolos. Jika penulisan lintas-baris gagal, pulihkan
    // pembaruan lama dan hapus baris baru yang sempat berhasil ditambahkan.
    try {
      updates.forEach(function (item) {
        writeRecord_('CapaianTP', item.rowNumber, item.record);
      });
      appendRecords_('CapaianTP', inserts);
    } catch (writeError) {
      const rollbackErrors = [];
      updates.slice().reverse().forEach(function (item) {
        try {
          writeRecord_('CapaianTP', item.rowNumber, item.previous);
        } catch (rollbackError) {
          rollbackErrors.push(rollbackError && rollbackError.message ? rollbackError.message : String(rollbackError));
        }
      });
      const insertedIds = Object.create(null);
      inserts.forEach(function (item) { insertedIds[String(item.achievementId)] = true; });
      getRows_('CapaianTP').filter(function (row) {
        return Boolean(insertedIds[String(row.achievementId)]);
      }).sort(function (a, b) {
        return b._rowNumber - a._rowNumber;
      }).forEach(function (row) {
        try {
          deleteRecord_('CapaianTP', row._rowNumber);
        } catch (rollbackError) {
          rollbackErrors.push(rollbackError && rollbackError.message ? rollbackError.message : String(rollbackError));
        }
      });
      if (rollbackErrors.length) {
        throw apiError_('SAVE_INCONSISTENT', 'Penyimpanan capaian TP gagal dan pemulihan otomatis tidak tuntas. Periksa data capaian sebelum mencoba ulang. Detail: ' +
          (writeError && writeError.message ? writeError.message : String(writeError)) + ' / Pemulihan: ' + rollbackErrors.join('; '));
      }
      throw writeError;
    }
    try {
      addLog_(user, 'SAVE_TP_ASSESSMENTS', 'CapaianTP', '', { saved: items.length, inserted: inserts.length, updated: updates.length });
    } catch (auditError) {
      const rollbackErrors = [];
      updates.slice().reverse().forEach(function (item) {
        try {
          const saved = findUniqueEntityById_('CapaianTP', item.record.achievementId);
          if (saved) writeRecord_('CapaianTP', saved._rowNumber, item.previous);
        } catch (rollbackError) {
          rollbackErrors.push(rollbackError && rollbackError.message ? rollbackError.message : String(rollbackError));
        }
      });
      const insertedIds = Object.create(null);
      inserts.forEach(function (item) { insertedIds[String(item.achievementId)] = true; });
      getRows_('CapaianTP').filter(function (row) {
        return Boolean(insertedIds[String(row.achievementId)]);
      }).sort(function (a, b) { return b._rowNumber - a._rowNumber; }).forEach(function (row) {
        try { deleteRecord_('CapaianTP', row._rowNumber); }
        catch (rollbackError) {
          rollbackErrors.push(rollbackError && rollbackError.message ? rollbackError.message : String(rollbackError));
        }
      });
      if (rollbackErrors.length) {
        throw apiError_('SAVE_INCONSISTENT', 'Capaian TP tersimpan tetapi audit log gagal dan pemulihan tidak tuntas. Periksa data capaian sebelum mencoba ulang. Detail: ' +
          (auditError && auditError.message ? auditError.message : String(auditError)) + ' / Pemulihan: ' + rollbackErrors.join('; '));
      }
      throw apiError_('AUDIT_LOG_FAILED', 'Penyimpanan capaian TP dibatalkan karena audit log gagal. Data sebelumnya telah dipulihkan.');
    }
    return { saved: items.length, inserted: inserts.length, updated: updates.length };
  });
}

function getTeacherGradeList_(data, user) {
  const term = getActiveTerm_(data);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const subjectId = requiredString_(data.subjectId, 'ID mata pelajaran', 100);
  const assignment = requireTeacherAssignment_(user, classId, subjectId, term);
  const group = electiveGroupById_(assignment.classId);
  const classRecord = group
    ? { classId: group.groupId, className: group.groupName + ' · Kelompok pilihan' }
    : findUniqueEntityById_('Kelas', classId);
  const subject = findUniqueEntityById_('Mapel', subjectId);
  const memberIds = group ? (function () {
    const ids = [];
    const seenMembers = Object.create(null);
    getRows_('PesertaMapelPilihan').filter(function (row) {
      return String(row.groupId || '').trim() === String(group.groupId || '').trim();
    }).forEach(function (row) {
      const studentId = String(row.studentId || '').trim();
      if (!studentId || seenMembers[studentId]) {
        throw apiError_('DATA_INCONSISTENT', 'Daftar nilai kelompok pilihan tidak dapat ditampilkan karena terdapat peserta dengan ID kosong atau keanggotaan ganda. Periksa sheet PesertaMapelPilihan.');
      }
      seenMembers[studentId] = true;
      ids.push(studentId);
    });
    return ids;
  })() : null;
  const students = getRows_('Siswa').filter(function (row) {
    return toBoolean_(row.isActive) && (group ? memberIds.indexOf(String(row.studentId || '').trim()) !== -1 : String(row.classId || '').trim() === classId);
  });
  const seenStudentIds = Object.create(null);
  students.forEach(function (student) {
    const id = String(student.studentId || '').trim();
    if (!id || seenStudentIds[id]) {
      throw apiError_('DATA_INCONSISTENT', 'Daftar nilai tidak dapat ditampilkan karena ID siswa kosong atau terduplikasi. Periksa sheet Siswa.');
    }
    seenStudentIds[id] = true;
  });
  const gradeMap = Object.create(null);
  const assessmentMap = Object.create(null);
  const studentById = Object.create(null);
  students.forEach(function (student) { studentById[String(student.studentId || '').trim()] = student; });
  getRows_('NilaiAsesmen').filter(function (row) {
    const student = studentById[String(row.studentId || '').trim()];
    return student && String(row.classId || '').trim() === String(student.classId || '').trim() && String(row.subjectId || '').trim() === subjectId &&
      String(row.academicYear || '').trim() === term.academicYear && String(row.semester || '').trim().toUpperCase() === term.semester;
  }).forEach(function (row) {
    const studentKey = String(row.studentId || '').trim();
    if (assessmentMap[studentKey]) {
      throw apiError_('DATA_INCONSISTENT', 'Ditemukan lebih dari satu data asesmen untuk siswa ' + (studentById[studentKey].fullName || studentKey) + '. Periksa sheet NilaiAsesmen.');
    }
    assessmentMap[studentKey] = row;
  });
  getRows_('Nilai').filter(function (row) {
    const student = studentById[String(row.studentId || '').trim()];
    return student && String(row.classId || '').trim() === String(student.classId || '').trim() && String(row.subjectId || '').trim() === subjectId &&
      String(row.academicYear || '').trim() === term.academicYear && String(row.semester || '').trim().toUpperCase() === term.semester;
  }).forEach(function (grade) {
    const studentKey = String(grade.studentId || '').trim();
    if (gradeMap[studentKey]) {
      throw apiError_('DATA_INCONSISTENT', 'Ditemukan lebih dari satu data nilai untuk siswa ' + (studentById[studentKey].fullName || studentKey) + '. Periksa sheet Nilai.');
    }
    gradeMap[studentKey] = publicGrade_(grade);
  });
  return {
    term: term, locked: isSemesterLocked_(term.academicYear, term.semester), scoreWeights: getScoreWeights_(),
    class: classRecord, subject: subject,
    students: students.map(function (student) {
      const grade = gradeMap[String(student.studentId || '').trim()] || null;
      if (grade) {
        const assessment = assessmentMap[String(student.studentId || '').trim()] || null;
        grade.asatScore = assessment ? assessment.asatScore : '';
        grade.asasScore = assessment ? assessment.asasScore : '';
        const components = getGradeComponents_(grade);
        if (components) {
          grade.finalScore = roundNumber_(calculateFinalScore_(components.formative, components.summative, components.asat, components.asas), 2);
        } else if (grade.finalScore !== '' && grade.finalScore !== null && grade.finalScore !== undefined) {
          grade.finalScore = roundNumber_(Number(grade.finalScore), 2);
        }
      }
      return { student: student, grade: grade };
    })
  };
}

function publicGrade_(grade) {
  const copy = Object.assign({}, grade);
  copy.formativeScores = parseJsonArray_(grade.formativeScores);
  copy.summativeScores = parseJsonArray_(grade.summativeScores);
  if (copy.finalScore !== '' && copy.finalScore !== null && copy.finalScore !== undefined && Number.isFinite(Number(copy.finalScore))) {
    copy.finalScore = roundNumber_(Number(copy.finalScore), 2);
  }
  delete copy._rowNumber;
  return copy;
}

function averageScores_(scores, label) {
  if (!Array.isArray(scores) || scores.length > 50) throw apiError_('VALIDATION_ERROR', label + ' harus berupa daftar maksimal 50 nilai.');
  // Preserve empty slots for TP-to-Formatif positional mapping, but do not count blanks as zero.
  const completed = scores.filter(function (score) {
    return score !== '' && score !== null && score !== undefined;
  });
  if (completed.length === 0) return null;
  const values = completed.map(function (score) { return asFiniteNumber_(score, label, 0, 100); });
  return values.reduce(function (sum, value) { return sum + value; }, 0) / values.length;
}

function roundNumber_(value, decimals) {
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function getScoreWeights_() {
  // Bobot nilai adalah ketetapan sistem: setiap komponen bernilai 25%.
  // Pengaturan bobot lama tetap dibiarkan di Sheet untuk kompatibilitas, tetapi tidak lagi digunakan.
  return { formative: 25, summative: 25, asat: 25, asas: 25 };
}

function optionalGradeScore_(value, label) {
  if (value === '' || value === null || value === undefined) return null;
  return asFiniteNumber_(value, label, 0, 100);
}

function getGradeComponents_(grade) {
  if (!grade) return null;
  const values = {
    formative: optionalGradeScore_(grade.formativeAverage, 'Nilai formatif'),
    summative: optionalGradeScore_(grade.summativeAverage, 'Nilai sumatif'),
    asat: optionalGradeScore_(grade.asatScore, 'Nilai ASTS'),
    asas: optionalGradeScore_(grade.asasScore, 'Nilai ASAS')
  };
  if (Object.keys(values).some(function (key) { return values[key] === null; })) return null;
  return values;
}

function calculateFinalScore_(formativeAverage, summativeAverage, asatScore, asasScore) {
  const values = [formativeAverage, summativeAverage, asatScore, asasScore];
  if (values.some(function (value) { return value === null || value === undefined || value === ''; })) return null;
  const numbers = values.map(function (value) { return asFiniteNumber_(value, 'Komponen nilai akhir', 0, 100); });
  // Jangan bulatkan nilai antara; pembulatan hanya dilakukan ketika ditampilkan.
  return numbers.reduce(function (sum, value) { return sum + value; }, 0) / 4;
}

function getAssessmentScores_(studentId, subjectId, classId, term) {
  // Kolom asatScore dipertahankan demi kompatibilitas data lama; penggunaannya sekarang adalah nilai ASTS.
  const matches = getRows_('NilaiAsesmen').filter(function (row) {
    return String(row.studentId || '').trim() === String(studentId || '').trim() && String(row.subjectId || '').trim() === String(subjectId || '').trim() &&
      String(row.classId || '').trim() === String(classId || '').trim() && String(row.academicYear || '').trim() === String(term.academicYear || '').trim() &&
      String(row.semester || '').trim() === String(term.semester || '').trim();
  });
  if (matches.length > 1) {
    throw apiError_('DATA_INCONSISTENT', 'Ditemukan lebih dari satu data ASTS/ASAS untuk siswa, mapel, kelas, dan semester ini. Periksa sheet NilaiAsesmen sebelum menyimpan nilai.');
  }
  return matches[0] || null;
}

function saveAssessmentScores_(data, user, term, classId, subjectId, studentId) {
  const asatScore = data.asatScore === '' || data.asatScore === null || data.asatScore === undefined ? '' : asFiniteNumber_(data.asatScore, 'Nilai ASTS', 0, 100);
  const asasScore = data.asasScore === '' || data.asasScore === null || data.asasScore === undefined ? '' : asFiniteNumber_(data.asasScore, 'Nilai ASAS', 0, 100);
  const current = getAssessmentScores_(studentId, subjectId, classId, term);
  if (current && String(current.teacherId) !== String(user.userId)) {
    throw apiError_('CONFLICT', 'Data ASTS/ASAS siswa ini tercatat atas guru lain. Periksa penugasan sebelum menyimpan nilai.');
  }
  const now = nowIso_();
  const record = { assessmentId: current ? current.assessmentId : makeId_(), studentId: studentId, subjectId: subjectId,
    classId: classId, teacherId: user.userId, academicYear: term.academicYear, semester: term.semester,
    asatScore: asatScore, asasScore: asasScore, createdAt: current ? current.createdAt : now, updatedAt: now };
  if (current) writeRecord_('NilaiAsesmen', current._rowNumber, record);
  else appendRecords_('NilaiAsesmen', [record]);
  delete record._rowNumber;
  return record;
}

function createAchievementDescription_(score, subject) {
  if (score === null || score === undefined) return '';
  const templates = getReferenceRows_('TemplateCP').filter(function (template) {
    if (!toBoolean_(template.isActive)) return false;
    const matchesSubject = template.subjectId && String(template.subjectId) === String(subject.subjectId);
    const matchesGroup = !template.subjectId && (template.subjectGroup === 'ALL' || template.subjectGroup === subject.subjectGroup);
    return (matchesSubject || matchesGroup) && Number(score) >= Number(template.minScore) && Number(score) <= Number(template.maxScore);
  });
  templates.sort(function (left, right) {
    const leftSpecific = left.subjectId ? 1 : 0;
    const rightSpecific = right.subjectId ? 1 : 0;
    return rightSpecific - leftSpecific;
  });
  if (!templates.length) return '';
  const highestPriority = templates[0].subjectId ? 1 : 0;
  const equallySpecific = templates.filter(function (template) {
    return (template.subjectId ? 1 : 0) === highestPriority;
  });
  if (equallySpecific.length > 1) {
    throw apiError_('DATA_INCONSISTENT', 'Ditemukan lebih dari satu template capaian yang cocok untuk mata pelajaran dan rentang nilai ini. Periksa sheet TemplateCP agar deskripsi rapor tidak dipilih secara ambigu.');
  }
  return String(templates[0].description)
    .replace(/\{subjectName\}/g, String(subject.subjectName))
    .replace(/\{score\}/g, String(score));
}

function getStudentTpFormativeScores_(assignment, studentId, term) {
  const activeTps = getRows_('TujuanPembelajaran').filter(function (tp) {
    return String(tp.assignmentId) === String(assignment.assignmentId) &&
      String(tp.teacherId) === String(assignment.teacherId) &&
      String(tp.subjectId) === String(assignment.subjectId) &&
      String(tp.classId) === String(assignment.classId) &&
      String(tp.academicYear) === String(term.academicYear) &&
      String(tp.semester) === String(term.semester) && toBoolean_(tp.isActive);
  }).sort(function (a, b) { return Number(a.sequence) - Number(b.sequence); });
  if (!activeTps.length) return null;

  // Sumber utama nilai TP adalah kolom Formatif pada sheet Nilai.
  // Nomor TP dipetakan ke indeks Formatif yang sama (TP 3 -> F3).
  const student = findUniqueEntityById_('Siswa', studentId);
  const grades = getRows_('Nilai').filter(function (grade) {
    return String(grade.studentId) === String(studentId) &&
      String(grade.subjectId) === String(assignment.subjectId) &&
      String(grade.classId) === String(student ? student.classId : assignment.classId) &&
      String(grade.academicYear) === String(term.academicYear) &&
      String(grade.semester) === String(term.semester);
  });
  if (grades.length > 1) throw apiError_('DATA_INCONSISTENT', 'Ditemukan data nilai ganda saat membaca nilai Formatif untuk TP. Periksa sheet Nilai.');
  if (grades.length) {
    const storedScores = parseJsonArray_(grades[0].formativeScores);
    if (storedScores.length) {
      const mappedScores = [];
      activeTps.forEach(function (tp) {
        const index = Math.max(0, Number(tp.sequence) - 1);
        const value = storedScores[index];
        mappedScores[index] = value === '' || value === null || value === undefined
          ? ''
          : asFiniteNumber_(value, 'Nilai Formatif ' + tp.sequence, 0, 100);
      });
      return mappedScores;
    }
  }

  // Compatibility for older records where values were entered directly in CapaianTP.
  const achievements = getRows_('CapaianTP').filter(function (item) {
    return String(item.studentId) === String(studentId) &&
      String(item.assignmentId) === String(assignment.assignmentId) &&
      String(item.teacherId) === String(assignment.teacherId) &&
      String(item.subjectId) === String(assignment.subjectId) &&
      String(item.classId) === String(assignment.classId) &&
      String(item.academicYear) === String(term.academicYear) &&
      String(item.semester) === String(term.semester);
  });
  const legacyScores = [];
  activeTps.forEach(function (tp) {
    const sequenceIndex = Math.max(0, Number(tp.sequence) - 1);
    const matches = achievements.filter(function (item) { return String(item.tpId) === String(tp.tpId); });
    if (matches.length > 1) throw apiError_('DATA_INCONSISTENT', 'Capaian TP siswa terduplikasi. Periksa sheet CapaianTP.');
    if (!matches.length) { legacyScores[sequenceIndex] = ''; return; }
    const achievement = matches[0];
    const raw = parseJsonArray_(achievement.assessmentScores);
    if (raw.length) {
      const values = raw.map(function (value) { return asFiniteNumber_(value, 'Nilai asesmen formatif TP', 0, 100); });
      legacyScores[sequenceIndex] = values.reduce(function (sum, value) { return sum + value; }, 0) / values.length;
      return;
    }
    legacyScores[sequenceIndex] = achievement.score === '' || achievement.score === null || achievement.score === undefined
      ? ''
      : asFiniteNumber_(achievement.score, 'Nilai capaian TP lama', 0, 100);
  });
  return legacyScores;
}
function saveTeacherGrade_(data, user) {
  const term = getActiveTerm_(data);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const subjectId = requiredString_(data.subjectId, 'ID mapel', 100);
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const formativeScores = data.formativeScores || [];
  const summativeScores = data.summativeScores || [];
  const descriptionSource = String(data.descriptionSource || 'AUTO').toUpperCase();
  if (['AUTO', 'MANUAL'].indexOf(descriptionSource) === -1) throw apiError_('VALIDATION_ERROR', 'Sumber deskripsi harus AUTO atau MANUAL.');
  return withWriteLock_(function () {
    // Penguncian semester hanya menutup Formatif. Sumatif, ASTS, dan ASAS
    // tetap dapat disimpan selama nilai siswa belum FINAL.
    const semesterLocked = isSemesterLocked_(term.academicYear, term.semester);
    const assignment = requireTeacherAssignment_(user, classId, subjectId, term, studentId);
    const student = findUniqueEntityById_('Siswa', studentId);
    const electiveGroup = electiveGroupById_(assignment.classId);
    if (!student || !toBoolean_(student.isActive) || (!electiveGroup && String(student.classId) !== classId) || (electiveGroup && !isElectiveParticipant_(electiveGroup.groupId, studentId))) {
      throw apiError_('FORBIDDEN', 'Siswa tidak terdaftar aktif pada kelas atau kelompok yang ditugaskan.');
    }
    const subject = findUniqueEntityById_('Mapel', subjectId);
    if (!subject || !toBoolean_(subject.isActive)) throw apiError_('NOT_FOUND', 'Mata pelajaran tidak ditemukan atau tidak aktif.');
    const matchingGrades = getRows_('Nilai').filter(function (row) {
      return String(row.studentId) === studentId && String(row.subjectId) === subjectId && String(row.classId) === String(student.classId) &&
        String(row.academicYear || '').trim() === term.academicYear && String(row.semester || '').trim().toUpperCase() === term.semester;
    });
    if (matchingGrades.length > 1) {
      throw apiError_('DATA_INCONSISTENT', 'Ditemukan lebih dari satu data nilai untuk siswa, mapel, kelas, dan semester ini. Periksa sheet Nilai sebelum menyimpan.');
    }
    const current = matchingGrades[0] || null;
    if (current && current.status === 'FINAL') throw apiError_('GRADE_FINAL', 'Nilai sudah difinalisasi dan tidak dapat diubah.');
    if (current && String(current.teacherId) !== String(user.userId)) throw apiError_('FORBIDDEN', 'Draft nilai ini dibuat oleh guru lain.');

    // Saat semester terkunci, Formatif sepenuhnya read-only.
    // Abaikan payload Formatif dari browser dan pertahankan snapshot yang tersimpan.
    // Ini mencegah Sumatif/ASTS/ASAS menimpa atau mengosongkan nilai Formatif.
    const effectiveFormativeScores = semesterLocked
      ? (current ? parseJsonArray_(current.formativeScores) : [])
      : (Array.isArray(formativeScores) ? formativeScores : []);
    const preservedFormativeAverage = semesterLocked && current &&
      current.formativeAverage !== '' && current.formativeAverage !== null &&
      current.formativeAverage !== undefined && Number.isFinite(Number(current.formativeAverage))
      ? asFiniteNumber_(current.formativeAverage, 'Rata-rata formatif tersimpan', 0, 100)
      : null;
    const formativeAverage = semesterLocked
      ? preservedFormativeAverage
      : averageScores_(effectiveFormativeScores, 'Nilai formatif');
    const summativeAverage = averageScores_(summativeScores, 'Nilai sumatif');
    const manualDescription = descriptionSource === 'MANUAL'
      ? requiredString_(data.achievementDescription, 'Deskripsi capaian', 1000)
      : '';
    // Validasi seluruh komponen sebelum penulisan lintas-sheet dimulai.
    const scoreWeights = getScoreWeights_();
    const asatScore = data.asatScore === '' || data.asatScore === null || data.asatScore === undefined
      ? null : asFiniteNumber_(data.asatScore, 'Nilai ASTS', 0, 100);
    const asasScore = data.asasScore === '' || data.asasScore === null || data.asasScore === undefined
      ? null : asFiniteNumber_(data.asasScore, 'Nilai ASAS', 0, 100);
    const finalScore = calculateFinalScore_(formativeAverage, summativeAverage, asatScore, asasScore, scoreWeights);
    const description = descriptionSource === 'MANUAL'
      ? manualDescription
      : createAchievementDescription_(finalScore, subject);
    const now = nowIso_();
    const record = {
      gradeId: current ? current.gradeId : makeId_(), studentId: studentId, subjectId: subjectId,
      classId: String(student.classId), teacherId: user.userId, academicYear: term.academicYear, semester: term.semester,
      formativeScores: JSON.stringify(effectiveFormativeScores), summativeScores: JSON.stringify(summativeScores),
      formativeAverage: formativeAverage === null
        ? (semesterLocked && current ? current.formativeAverage : '')
        : formativeAverage,
      summativeAverage: summativeAverage === null ? '' : summativeAverage,
      finalScore: finalScore === null ? '' : finalScore,
      achievementDescription: description, descriptionSource: descriptionSource,
      status: 'DRAFT', finalizedAt: '', finalizedBy: '',
      createdAt: current ? current.createdAt : now, updatedAt: now, updatedBy: user.userId
    };

    const assessmentBefore = getAssessmentScores_(studentId, subjectId, String(student.classId), term);
    if (assessmentBefore && String(assessmentBefore.teacherId) !== String(user.userId)) {
      throw apiError_('CONFLICT', 'Data ASTS/ASAS siswa ini tercatat atas guru lain. Periksa penugasan sebelum menyimpan nilai.');
    }

    // Simpan nilai utama lebih dahulu. Jika penulisan asesmen gagal,
    // pulihkan nilai utama agar dua sheet tidak tertinggal dalam keadaan berbeda.
    if (current) writeRecord_('Nilai', current._rowNumber, record);
    else appendRecords_('Nilai', [record]);
    let assessment;
    try {
      assessment = saveAssessmentScores_(data, user, term, String(student.classId), subjectId, studentId);
    } catch (assessmentError) {
      try {
        if (current) {
          writeRecord_('Nilai', current._rowNumber, current);
        } else {
          const inserted = findUniqueEntityById_('Nilai', record.gradeId);
          if (inserted) deleteRecord_('Nilai', inserted._rowNumber);
        }
      } catch (rollbackError) {
        throw apiError_('SAVE_INCONSISTENT', 'Penyimpanan asesmen gagal dan pemulihan nilai utama juga gagal. Jangan ulangi impor sebelum memeriksa data siswa ini. Detail: ' +
          (assessmentError && assessmentError.message ? assessmentError.message : String(assessmentError)) + ' / Pemulihan: ' +
          (rollbackError && rollbackError.message ? rollbackError.message : String(rollbackError)));
      }
      throw assessmentError;
    }
    try {
      addLog_(user, current ? 'UPDATE_GRADE_DRAFT' : 'CREATE_GRADE_DRAFT', 'Nilai', record.gradeId, { studentId: studentId, subjectId: subjectId, classId: classId });
    } catch (auditError) {
      const rollbackErrors = [];
      try {
        if (current) writeRecord_('Nilai', current._rowNumber, current);
        else {
          const insertedGrade = findUniqueEntityById_('Nilai', record.gradeId);
          if (insertedGrade) deleteRecord_('Nilai', insertedGrade._rowNumber);
        }
      } catch (rollbackGradeError) {
        rollbackErrors.push('Nilai: ' + (rollbackGradeError && rollbackGradeError.message ? rollbackGradeError.message : String(rollbackGradeError)));
      }
      try {
        if (assessmentBefore) writeRecord_('NilaiAsesmen', assessmentBefore._rowNumber, assessmentBefore);
        else {
          const insertedAssessment = getAssessmentScores_(studentId, subjectId, String(student.classId), term);
          if (insertedAssessment && String(insertedAssessment.teacherId) === String(user.userId)) {
            deleteRecord_('NilaiAsesmen', insertedAssessment._rowNumber);
          }
        }
      } catch (rollbackAssessmentError) {
        rollbackErrors.push('NilaiAsesmen: ' + (rollbackAssessmentError && rollbackAssessmentError.message ? rollbackAssessmentError.message : String(rollbackAssessmentError)));
      }
      if (rollbackErrors.length) {
        throw apiError_('SAVE_INCONSISTENT', 'Audit log gagal dan pemulihan nilai/asesmen tidak tuntas. Periksa kedua data siswa ini sebelum mencoba ulang. Detail: ' +
          (auditError && auditError.message ? auditError.message : String(auditError)) + ' / Pemulihan: ' + rollbackErrors.join('; '));
      }
      throw apiError_('AUDIT_LOG_FAILED', 'Penyimpanan nilai dibatalkan karena audit log gagal. Nilai dan asesmen dikembalikan ke kondisi sebelumnya.');
    }
    delete record._rowNumber;
    record.formativeScores = effectiveFormativeScores;
    record.summativeScores = summativeScores;
    record.asatScore = assessment.asatScore;
    record.asasScore = assessment.asasScore;
    record.scoreWeights = scoreWeights;
    return { grade: record };
  });
}

function saveTeacherGradesBulk_(data, user) {
  const items = Array.isArray(data.items) ? data.items : [];
  if (!items.length) throw apiError_('VALIDATION_ERROR', 'Tidak ada data nilai untuk disimpan.');
  if (items.length > 100) throw apiError_('VALIDATION_ERROR', 'Maksimal 100 siswa per proses impor.');

  const results = [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i] || {};
    try {
      const payload = {
        classId: data.classId,
        subjectId: data.subjectId,
        studentId: item.studentId,
        formativeScores: item.formativeScores || [],
        summativeScores: item.summativeScores || [],
        asatScore: item.asatScore,
        asasScore: item.asasScore,
        descriptionSource: 'AUTO'
      };
      const saved = saveTeacherGrade_(payload, user);
      results.push({ studentId: item.studentId, gradeId: saved.grade.gradeId });
    } catch (error) {
      // Laporkan jumlah dan identitas yang benar-benar tersimpan. Jangan membuat
      // frontend menebak jumlah sukses dari pesan error.
      return {
        saved: results.length,
        items: results,
        partial: true,
        failed: {
          row: i + 1,
          studentId: String(item.studentId || ''),
          message: error && error.message ? error.message : String(error)
        },
        remaining: items.length - i
      };
    }
  }
  return { saved: results.length, items: results, partial: false, failed: null, remaining: 0 };
}

function finalizeTeacherGrade_(data, user) {
  const gradeId = requiredString_(data.gradeId, 'ID nilai', 100);
  return withWriteLock_(function () {
    const grade = findUniqueEntityById_('Nilai', gradeId);
    if (!grade) throw apiError_('NOT_FOUND', 'Draft nilai tidak ditemukan.');
    const duplicateGrades = getRows_('Nilai').filter(function (row) {
      return String(row.studentId) === String(grade.studentId) &&
        String(row.subjectId) === String(grade.subjectId) &&
        String(row.classId) === String(grade.classId) &&
        String(row.academicYear) === String(grade.academicYear) &&
        String(row.semester) === String(grade.semester);
    });
    if (duplicateGrades.length > 1) {
      throw apiError_('DATA_INCONSISTENT', 'Ditemukan lebih dari satu data nilai untuk siswa, mapel, kelas, dan semester ini. Periksa sheet Nilai sebelum finalisasi.');
    }
    const term = { academicYear: String(grade.academicYear), semester: String(grade.semester) };
    assertSemesterOpen_(term.academicYear, term.semester);
    const assignment = requireTeacherAssignment_(user, grade.classId, grade.subjectId, term, grade.studentId);
    if (String(grade.teacherId) !== String(user.userId)) throw apiError_('FORBIDDEN', 'Hanya guru pembuat draft yang dapat melakukan finalisasi.');
    if (String(grade.status).toUpperCase() === 'FINAL') throw apiError_('GRADE_FINAL', 'Nilai sudah difinalisasi.');
    if (String(grade.status).toUpperCase() !== 'DRAFT') throw apiError_('CONFLICT', 'Status nilai tidak valid untuk difinalisasi.');
    const student = findUniqueEntityById_('Siswa', grade.studentId);
    if (!student || !toBoolean_(student.isActive) || String(student.classId) !== String(grade.classId)) {
      throw apiError_('CONFLICT', 'Data siswa atau kelas pada draft nilai sudah berubah. Periksa kembali penempatan siswa.');
    }
    const activeSubject = findUniqueEntityById_('Mapel', grade.subjectId);
    if (!activeSubject || !toBoolean_(activeSubject.isActive)) throw apiError_('CONFLICT', 'Mata pelajaran pada draft nilai tidak aktif atau tidak ditemukan.');
    const assignmentClassId = String(assignment.classId);
    const activeTps = getRows_('TujuanPembelajaran').filter(function (tp) {
      return String(tp.assignmentId) === String(assignment.assignmentId) &&
        String(tp.teacherId) === String(assignment.teacherId) &&
        String(tp.subjectId) === String(assignment.subjectId) &&
        String(tp.classId) === assignmentClassId &&
        String(tp.academicYear) === String(assignment.academicYear) &&
        String(tp.semester) === String(assignment.semester) && toBoolean_(tp.isActive);
    });
    if (activeTps.length) {
      const seenTpIds = Object.create(null);
      activeTps.forEach(function (tp) {
        const key = String(tp.tpId || '').trim();
        if (!key || seenTpIds[key]) {
          throw apiError_('DATA_INCONSISTENT', 'Ditemukan ID tujuan pembelajaran yang kosong atau terduplikasi pada penugasan ini. Periksa sheet TujuanPembelajaran sebelum finalisasi.');
        }
        seenTpIds[key] = true;
      });
      const tpFormativeScores = getStudentTpFormativeScores_(assignment, grade.studentId, term) || [];
      const missing = activeTps.filter(function (tp) {
        const index = Math.max(0, Number(tp.sequence) - 1);
        const value = tpFormativeScores[index];
        return value === '' || value === null || value === undefined;
      });
      if (missing.length) {
        throw apiError_('VALIDATION_ERROR', 'Lengkapi nilai Formatif (' +
          missing.map(function (tp) { return 'Formatif ' + tp.sequence + ' / TP ' + tp.sequence; }).join(', ') +
          ') terlebih dahulu sebelum finalisasi.');
      }
    }
    const assessment = getAssessmentScores_(grade.studentId, grade.subjectId, grade.classId, term);
    if (assessment && String(assessment.teacherId) !== String(user.userId)) {
      throw apiError_('CONFLICT', 'Data ASTS/ASAS tercatat atas guru lain. Periksa riwayat asesmen sebelum finalisasi.');
    }
    if (grade.formativeAverage === '' || grade.formativeAverage === null || grade.formativeAverage === undefined ||
        grade.summativeAverage === '' || grade.summativeAverage === null || grade.summativeAverage === undefined ||
        !assessment || assessment.asatScore === '' || assessment.asasScore === '' || grade.finalScore === '' || grade.finalScore === null || grade.finalScore === undefined) {
      throw apiError_('VALIDATION_ERROR', 'Lengkapi nilai formatif, sumatif, ASTS, dan ASAS sebelum finalisasi.');
    }
    // Data yang tersimpan di Spreadsheet tetap divalidasi ulang saat finalisasi.
    // Nilai kosong/non-numerik di baris lama tidak boleh berubah menjadi NaN lalu FINAL.
    const latestTpFormativeScores = getStudentTpFormativeScores_(assignment, grade.studentId, term);
    const storedFormativeScores = parseJsonArray_(grade.formativeScores);
    const hasStoredFormativeValues = storedFormativeScores.some(function (value) {
      return value !== '' && value !== null && value !== undefined;
    });
    const latestFormativeAverage = hasStoredFormativeValues
      ? averageScores_(storedFormativeScores, 'Nilai Formatif')
      : latestTpFormativeScores === null
        ? asFiniteNumber_(grade.formativeAverage, 'Rata-rata formatif tersimpan', 0, 100)
        : averageScores_(latestTpFormativeScores, 'Nilai Formatif');
    if (latestFormativeAverage === null) {
      throw apiError_('VALIDATION_ERROR', 'Nilai formatif belum tersedia. Lengkapi asesmen formatif pada setiap TP terlebih dahulu.');
    }
    const storedFormative = asFiniteNumber_(latestFormativeAverage, 'Rata-rata formatif tersimpan', 0, 100);
    const storedSummative = asFiniteNumber_(grade.summativeAverage, 'Rata-rata sumatif tersimpan', 0, 100);
    const storedAsat = asFiniteNumber_(assessment.asatScore, 'Nilai ASTS tersimpan', 0, 100);
    const storedAsas = asFiniteNumber_(assessment.asasScore, 'Nilai ASAS tersimpan', 0, 100);
    const weights = getScoreWeights_();
    const finalScore = calculateFinalScore_(storedFormative, storedSummative, storedAsat, storedAsas, weights);
    if (finalScore === null || !Number.isFinite(finalScore)) {
      throw apiError_('DATA_INCONSISTENT', 'Komponen nilai tidak dapat dihitung dengan benar. Periksa data nilai sebelum finalisasi.');
    }
    const subject = activeSubject;
    const achievementDescription = String(grade.descriptionSource || 'AUTO').toUpperCase() === 'AUTO'
      ? createAchievementDescription_(finalScore, subject)
      : grade.achievementDescription;
    const next = Object.assign({}, grade, {
      formativeScores: latestTpFormativeScores === null ? grade.formativeScores : JSON.stringify(latestTpFormativeScores),
      formativeAverage: storedFormative, finalScore: finalScore, achievementDescription: achievementDescription,
      status: 'FINAL', finalizedAt: nowIso_(), finalizedBy: user.userId, updatedAt: nowIso_(), updatedBy: user.userId
    });
    // Finalisasi belum dianggap berhasil sampai audit log tercatat.
    // Jika pencatatan audit gagal, kembalikan status nilai ke snapshot DRAFT.
    writeRecord_('Nilai', grade._rowNumber, next);
    try {
      addLog_(user, 'FINALIZE_GRADE', 'Nilai', gradeId, { studentId: grade.studentId, subjectId: grade.subjectId });
    } catch (auditError) {
      try {
        writeRecord_('Nilai', grade._rowNumber, grade);
      } catch (rollbackError) {
        throw apiError_('SAVE_INCONSISTENT', 'Finalisasi tersimpan tetapi audit log gagal dan pemulihan status DRAFT juga gagal. Periksa nilai siswa ini sebelum melanjutkan. Detail: ' +
          (auditError && auditError.message ? auditError.message : String(auditError)) + ' / Pemulihan: ' +
          (rollbackError && rollbackError.message ? rollbackError.message : String(rollbackError)));
      }
      throw apiError_('AUDIT_LOG_FAILED', 'Finalisasi dibatalkan karena audit log gagal. Nilai dikembalikan ke status DRAFT. Coba lagi setelah koneksi spreadsheet stabil.');
    }
    return { grade: publicGrade_(next) };
  });
}

/* Wali kelas: daftar kelas, kelengkapan, absensi, ekskul, P5, catatan, rapor   */

function getHomeroomClassRecords_(user) {
  const classes = getReferenceRows_('Kelas').filter(function (row) {
    return String(row.homeroomTeacherId) === String(user.userId) && toBoolean_(row.isActive);
  });
  const seen = Object.create(null);
  classes.forEach(function (row) {
    const id = String(row.classId || '').trim();
    if (!id || seen[id]) {
      throw apiError_('DATA_INCONSISTENT', 'Data kelas wali tidak konsisten karena ID kelas kosong atau terduplikasi. Periksa sheet Kelas.');
    }
    seen[id] = true;
  });
  return classes;
}

function getHomeroomClasses_(user) {
  const classes = getHomeroomClassRecords_(user).map(function (classRecord) {
    const major = findByIdCached_('Jurusan', classRecord.jurusanId);
    return { classId: classRecord.classId, className: classRecord.className, tingkat: classRecord.tingkat,
      academicYear: classRecord.academicYear, jurusan: major ? major.name : '' };
  });
  return { classes: classes };
}

function requireHomeroomStudent_(user, studentId, classId) {
  const classRecord = getHomeroomClassRecords_(user).find(function (row) { return String(row.classId || '').trim() === String(classId || '').trim(); });
  if (!classRecord) throw apiError_('FORBIDDEN', 'Wali kelas tidak ditetapkan pada kelas ini.');
  const student = findUniqueEntityById_('Siswa', studentId);
  if (!student || !toBoolean_(student.isActive) || String(student.classId || '').trim() !== String(classId || '').trim()) {
    throw apiError_('FORBIDDEN', 'Siswa tidak aktif atau tidak berada di kelas wali tersebut.');
  }
  return { student: student, classRecord: classRecord };
}

function getHomeroomStudents_(data, user) {
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  if (!getHomeroomClassRecords_(user).some(function (row) { return String(row.classId || '').trim() === classId; })) {
    throw apiError_('FORBIDDEN', 'Kelas bukan tanggung jawab wali kelas ini.');
  }
  const students = getRows_('Siswa').filter(function (row) {
    return String(row.classId || '').trim() === classId && toBoolean_(row.isActive);
  });
  const seen = Object.create(null);
  students.forEach(function (row) {
    const id = String(row.studentId || '').trim();
    if (!id || seen[id]) {
      throw apiError_('DATA_INCONSISTENT', 'Daftar siswa tidak dapat ditampilkan karena ID siswa kosong atau terduplikasi pada kelas ini. Periksa sheet Siswa.');
    }
    seen[id] = true;
  });
  return { students: students };
}

function requirePKLSheetReady_() {
  const spreadsheet = getSpreadsheet_();
  if (!spreadsheet.getSheetByName('PenilaianPKL')) {
    throw apiError_(
      'PKL_SHEET_NOT_READY',
      'Sheet PenilaianPKL belum dibuat. Buka editor Apps Script, jalankan setupApp() satu kali, lalu deploy Web App dengan versi baru.'
    );
  }
}

function requireHomeroomPKLClass_(user, classId, academicYear) {
  const classRecord = getHomeroomClassRecords_(user).find(function (row) {
    return String(row.classId || '').trim() === String(classId || '').trim();
  });
  if (!classRecord) throw apiError_('FORBIDDEN', 'Kelas bukan tanggung jawab wali kelas ini.');
  if (String(classRecord.tingkat || '').toUpperCase() !== 'XII') {
    throw apiError_('FORBIDDEN', 'Penilaian PKL hanya tersedia untuk kelas XII.');
  }
  if (String(classRecord.academicYear || '').trim() && String(classRecord.academicYear).trim() !== String(academicYear || '').trim()) {
    throw apiError_('FORBIDDEN', 'Tahun ajaran penilaian PKL tidak sesuai dengan tahun ajaran kelas.');
  }
  return classRecord;
}

function pklPredicate_(nilaiAkhir) {
  if (Number(nilaiAkhir) >= 78) {
    return 'Tuntas / Sangat Baik — Mampu menerapkan etika kerja dan K3LH secara konsisten, menyelesaikan pekerjaan teknis sesuai POS industri, serta beradaptasi dengan alur kerja baru.';
  }
  return 'Perlu Pendampingan — Sudah menunjukkan sikap kerja dan kehadiran yang baik; perlu pendampingan lanjutan pada ketepatan prosedur teknis lanjutan dan dokumentasi kerja';
}

function getHomeroomPKLList_(data, user) {
  requirePKLSheetReady_();
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_({ academicYear: data.academicYear, semester: 'GANJIL' });
  if (String(data.semester || 'GANJIL').toUpperCase() !== 'GANJIL') {
    throw apiError_('VALIDATION_ERROR', 'Penilaian PKL hanya menggunakan rapor semester Ganjil.');
  }
  const classRecord = requireHomeroomPKLClass_(user, classId, term.academicYear);
  const students = getRows_('Siswa').filter(function (row) {
    return String(row.classId || '').trim() === classId && toBoolean_(row.isActive);
  });
  const seenStudents = Object.create(null);
  students.forEach(function (student) {
    const id = String(student.studentId || '').trim();
    if (!id || seenStudents[id]) {
      throw apiError_('DATA_INCONSISTENT', 'Data siswa kelas XII memiliki ID kosong atau ganda. Periksa sheet Siswa.');
    }
    seenStudents[id] = true;
  });
  const assessments = getRows_('PenilaianPKL').filter(function (row) {
    return String(row.classId || '').trim() === classId &&
      String(row.academicYear || '').trim() === term.academicYear &&
      String(row.semester || '').trim() === 'GANJIL';
  });
  const assessmentByStudent = Object.create(null);
  assessments.forEach(function (row) {
    const id = String(row.studentId || '').trim();
    // Catatan lama siswa yang sudah pindah/tidak aktif tidak ditampilkan pada kelas ini,
    // tetapi tetap dipertahankan di sheet sebagai arsip dan tidak dihapus otomatis.
    if (!seenStudents[id]) return;
    if (assessmentByStudent[id]) {
      throw apiError_('DATA_INCONSISTENT', 'Ditemukan data PKL ganda untuk seorang siswa. Periksa sheet PenilaianPKL sebelum mengubah nilai.');
    }
    const copy = Object.assign({}, row);
    delete copy._rowNumber;
    assessmentByStudent[id] = copy;
  });
  return {
    class: {
      classId: classRecord.classId,
      className: classRecord.className,
      tingkat: classRecord.tingkat,
      jurusanId: classRecord.jurusanId
    },
    term: term,
    locked: isSemesterLocked_(term.academicYear, 'GANJIL'),
    students: students.map(function (student) {
      return {
        student: student,
        pkl: assessmentByStudent[String(student.studentId || '').trim()] || null
      };
    })
  };
}

function saveHomeroomPKL_(data, user) {
  requirePKLSheetReady_();
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_({ academicYear: data.academicYear, semester: 'GANJIL' });
  if (String(data.semester || 'GANJIL').toUpperCase() !== 'GANJIL') {
    throw apiError_('VALIDATION_ERROR', 'Penilaian PKL hanya dapat disimpan untuk semester Ganjil.');
  }
  const owned = requireHomeroomStudent_(user, studentId, classId);
  requireHomeroomPKLClass_(user, classId, term.academicYear);
  const fields = [
    ['penguasaanTeori', 'Penguasaan Teori'],
    ['penguasaanPraktik', 'Penguasaan Praktik'],
    ['kualitasPekerjaan', 'Kualitas Pekerjaan'],
    ['maintenanceRepair', 'Maintenance & Repair'],
    ['disiplin', 'Disiplin'],
    ['kreatifMotivasi', 'Kreatif & Motivasi'],
    ['tanggungJawab', 'Tanggung Jawab'],
    ['keselamatanKerja', 'Keselamatan Kerja'],
    ['pembekalanPFM', 'Pembekalan / PFM'],
    ['bimbinganLaporan', 'Bimbingan Laporan'],
    ['laporan', 'Laporan'],
    ['presentasi', 'Presentasi']
  ];
  const scores = {};
  fields.forEach(function (field) {
    scores[field[0]] = asFiniteNumber_(data[field[0]], 'Nilai ' + field[1], 0, 100);
  });
  const scoreValues = fields.map(function (field) { return scores[field[0]]; });
  const nilaiAkhir = roundNumber_(scoreValues.reduce(function (sum, value) { return sum + value; }, 0) / scoreValues.length, 2);
  const record = Object.assign({
    pklId: makeId_(),
    studentId: studentId,
    classId: classId,
    academicYear: term.academicYear,
    semester: 'GANJIL',
    nilaiAkhir: nilaiAkhir,
    predikat: pklPredicate_(nilaiAkhir),
    createdAt: nowIso_(),
    updatedAt: nowIso_(),
    createdBy: user.userId,
    updatedBy: user.userId
  }, scores);

  return withWriteLock_(function () {
    assertSemesterOpen_(term.academicYear, 'GANJIL');
    const currentOwner = requireHomeroomStudent_(user, studentId, classId);
    requireHomeroomPKLClass_(user, classId, term.academicYear);
    const existingRows = getRows_('PenilaianPKL').filter(function (row) {
      return String(row.studentId || '').trim() === studentId &&
        String(row.classId || '').trim() === classId &&
        String(row.academicYear || '').trim() === term.academicYear &&
        String(row.semester || '').trim() === 'GANJIL';
    });
    if (existingRows.length > 1) {
      throw apiError_('DATA_INCONSISTENT', 'Data PKL siswa ini tercatat lebih dari satu kali. Periksa sheet PenilaianPKL.');
    }
    const previous = existingRows[0] || null;
    if (previous) record.createdBy = previous.createdBy || user.userId;
    const saved = upsertStudentRecord_('PenilaianPKL', 'pklId',
      ['studentId', 'classId', 'academicYear', 'semester'], record);
    try {
      addLog_(user, 'SAVE_PKL_ASSESSMENT', 'PenilaianPKL', saved.pklId, {
        studentId: studentId,
        classId: classId,
        academicYear: term.academicYear,
        nilaiAkhir: nilaiAkhir
      });
    } catch (auditError) {
      rollbackSingleRecordAfterAuditFailure_('PenilaianPKL', 'pklId', saved, previous, auditError, 'Penyimpanan penilaian PKL');
    }
    const clean = Object.assign({}, saved);
    delete clean._rowNumber;
    return { pkl: clean, student: currentOwner.student };
  });
}

function getGradeCompleteness_(data, homeroomUser) {
  const term = getActiveTerm_(data);
  const allowedClasses = homeroomUser ? getHomeroomClassRecords_(homeroomUser) : getReferenceRows_('Kelas').filter(function (row) { return toBoolean_(row.isActive); });
  const classIds = allowedClasses.map(function (row) { return String(row.classId || '').trim(); });
  const classIdSet = Object.create(null);
  classIds.forEach(function (id) {
    if (!id || classIdSet[id]) throw apiError_('DATA_INCONSISTENT', 'ID kelas kosong atau terduplikasi. Perbaiki sheet Kelas sebelum menghitung kelengkapan semester.');
    classIdSet[id] = true;
  });

  // Ambil snapshot sekali agar ringkasan tidak membaca sheet berulang kali
  // untuk setiap kelas, kelompok pilihan, dan peserta.
  const students = getRows_('Siswa').filter(function (row) {
    return classIdSet[String(row.classId || '').trim()] && toBoolean_(row.isActive);
  });
  const studentById = Object.create(null);
  students.forEach(function (student) {
    const id = String(student.studentId || '').trim();
    if (!id || studentById[id]) throw apiError_('DATA_INCONSISTENT', 'ID siswa kosong atau terduplikasi. Perbaiki sheet Siswa sebelum menghitung kelengkapan semester.');
    studentById[id] = student;
  });
  const participants = getRows_('PesertaMapelPilihan');
  const groups = getRows_('KelompokMapelPilihan').filter(function (row) { return toBoolean_(row.isActive); });
  const groupById = Object.create(null);
  groups.forEach(function (group) {
    const id = String(group.groupId || '').trim();
    if (!id || groupById[id]) throw apiError_('DATA_INCONSISTENT', 'ID kelompok mapel pilihan kosong atau terduplikasi. Perbaiki sheet KelompokMapelPilihan.');
    groupById[id] = group;
  });
  const participantKeys = Object.create(null);
  participants.forEach(function (participant) {
    const groupId = String(participant.groupId || '').trim();
    if (!groupById[groupId]) return;
    const studentId = String(participant.studentId || '').trim();
    const key = JSON.stringify([groupId, studentId]);
    if (!studentId || participantKeys[key]) {
      throw apiError_('DATA_INCONSISTENT', 'Peserta kelompok mapel pilihan memiliki ID siswa kosong atau keanggotaan ganda. Perbaiki sheet PesertaMapelPilihan.');
    }
    participantKeys[key] = true;
  });

  function groupMatchesAssignment_(group, assignment) {
    return Boolean(group) &&
      String(group.teacherId) === String(assignment.teacherId) &&
      String(group.subjectId) === String(assignment.subjectId) &&
      String(group.academicYear) === String(assignment.academicYear) &&
      String(group.semester) === String(assignment.semester);
  }
  function groupHasClassParticipant_(groupId, classId) {
    return participants.some(function (participant) {
      if (String(participant.groupId || '').trim() !== String(groupId || '').trim()) return false;
      const student = studentById[String(participant.studentId || '').trim()];
      return Boolean(student && String(student.classId || '').trim() === String(classId || '').trim());
    });
  }

  const assignments = getReferenceRows_('Pengampu').filter(function (row) {
    if (String(row.academicYear) !== term.academicYear || String(row.semester) !== term.semester) return false;
    if (classIdSet[String(row.classId || '').trim()]) return true;
    const group = groupById[String(row.classId || '').trim()];
    if (!groupMatchesAssignment_(group, row)) return false;
    return participants.some(function (participant) {
      if (String(participant.groupId || '').trim() !== String(group.groupId || '').trim()) return false;
      const student = studentById[String(participant.studentId || '').trim()];
      return Boolean(student);
    });
  });
  const assignmentKeys = Object.create(null);
  const assignmentIds = Object.create(null);
  assignments.forEach(function (assignment) {
    const assignmentId = String(assignment.assignmentId || '').trim();
    const keyParts = [assignment.teacherId, assignment.subjectId, assignment.classId, assignment.academicYear, assignment.semester]
      .map(function (value) { return String(value || '').trim(); });
    const key = JSON.stringify(keyParts);
    if (!assignmentId || assignmentIds[assignmentId] || keyParts.some(function (value) { return !value; }) || assignmentKeys[key]) {
      throw apiError_('DATA_INCONSISTENT', 'Penugasan guru memiliki ID kosong/duplikat atau data kunci yang tidak lengkap/ganda. Perbaiki sheet Pengampu sebelum menghitung kelengkapan semester.');
    }
    assignmentIds[assignmentId] = true;
    assignmentKeys[key] = true;
  });

  const grades = getRows_('Nilai').filter(function (row) {
    return String(row.academicYear || '').trim() === term.academicYear && String(row.semester || '').trim().toUpperCase() === term.semester;
  });
  const gradeByKey = Object.create(null);
  grades.forEach(function (grade) {
    const keyParts = [grade.classId, grade.studentId, grade.subjectId].map(function (value) {
      return String(value || '').trim();
    });
    if (keyParts.some(function (value) { return !value; })) {
      throw apiError_('DATA_INCONSISTENT', 'Ditemukan data nilai dengan ID kelas, siswa, atau mata pelajaran kosong. Periksa sheet Nilai sebelum mengunci semester.');
    }
    const key = JSON.stringify(keyParts);
    if (gradeByKey[key]) {
      throw apiError_('DATA_INCONSISTENT', 'Ditemukan data nilai ganda pada kelas, siswa, dan mata pelajaran yang sama. Periksa sheet Nilai sebelum mengunci semester.');
    }
    gradeByKey[key] = grade;
  });

  const result = allowedClasses.map(function (classRecord) {
    const classStudents = students.filter(function (student) {
      return String(student.classId || '').trim() === String(classRecord.classId || '').trim();
    });
    const classAssignments = assignments.filter(function (assignment) {
      if (String(assignment.classId) === String(classRecord.classId)) return true;
      const group = groupById[String(assignment.classId || '').trim()];
      return groupMatchesAssignment_(group, assignment) &&
        groupHasClassParticipant_(group.groupId, classRecord.classId);
    });
    let expected = 0;
    let finalized = 0;
    let drafts = 0;
    const subjectProgressById = Object.create(null);
    classAssignments.forEach(function (assignment) {
      const subjectId = String(assignment.subjectId || '').trim();
      if (!subjectProgressById[subjectId]) {
        const subjectRecord = findByIdCached_('Mapel', subjectId);
        subjectProgressById[subjectId] = {
          subjectId: subjectId,
          subjectName: subjectRecord ? String(subjectRecord.subjectName || '').trim() : 'Mata pelajaran',
          expected: 0,
          finalized: 0,
          drafts: 0
        };
      }
      const subjectProgress = subjectProgressById[subjectId];
      const group = groupById[String(assignment.classId || '').trim()];
      classStudents.forEach(function (student) {
        if (group && !participants.some(function (participant) {
          return String(participant.groupId || '').trim() === String(group.groupId || '').trim() &&
            String(participant.studentId || '').trim() === String(student.studentId || '').trim();
        })) return;
        expected += 1;
        subjectProgress.expected += 1;
        const gradeKey = JSON.stringify([
          String(classRecord.classId || '').trim(),
          String(student.studentId || '').trim(),
          subjectId
        ]);
        const grade = gradeByKey[gradeKey];
        if (grade && grade.status === 'FINAL') {
          finalized += 1;
          subjectProgress.finalized += 1;
        } else if (grade && grade.status === 'DRAFT') {
          drafts += 1;
          subjectProgress.drafts += 1;
        }
      });
    });
    const subjects = Object.keys(subjectProgressById).map(function (subjectId) {
      const item = subjectProgressById[subjectId];
      const entered = item.finalized + item.drafts;
      return {
        subjectId: item.subjectId,
        subjectName: item.subjectName || 'Mata pelajaran',
        expected: item.expected,
        finalized: item.finalized,
        drafts: item.drafts,
        missing: item.expected - entered,
        entered: entered
      };
    }).sort(function (a, b) {
      return a.subjectName.localeCompare(b.subjectName, 'id');
    });
    const major = findByIdCached_('Jurusan', classRecord.jurusanId);
    return {
      classId: classRecord.classId, className: classRecord.className, jurusan: major ? major.name : '',
      studentCount: classStudents.length, subjectCount: classAssignments.length, subjects: subjects, expected: expected,
      finalized: finalized, drafts: drafts, missing: expected - finalized - drafts,
      completionPercent: expected ? roundNumber_(finalized * 100 / expected, 1) : 0
    };
  });
  return { term: term, locked: isSemesterLocked_(term.academicYear, term.semester), classes: result };
}

function getHomeroomDashboard_(data, user) {
  const term = getActiveTerm_(data || {});
  const allowedClasses = getHomeroomClassRecords_(user);
  const classIds = Object.create(null);
  allowedClasses.forEach(function (item) { classIds[String(item.classId || '').trim()] = true; });

  const completeness = getGradeCompleteness_(term, user);
  const students = getRows_('Siswa').filter(function (row) {
    return classIds[String(row.classId || '').trim()] && toBoolean_(row.isActive);
  });
  const studentById = Object.create(null);
  students.forEach(function (student) { studentById[String(student.studentId || '').trim()] = student; });
  const grades = getRows_('Nilai').filter(function (row) {
    return String(row.academicYear) === term.academicYear &&
      String(row.semester) === term.semester &&
      Boolean(studentById[String(row.studentId || '').trim()]);
  });
  const finalGrades = grades.filter(function (row) {
    return String(row.status || '').toUpperCase() === 'FINAL' &&
      Number.isFinite(Number(row.finalScore)) && Number(row.finalScore) >= 0 && Number(row.finalScore) <= 100;
  });
  const finalScores = finalGrades.map(function (row) { return Number(row.finalScore); });
  const attendanceRows = getRows_('Absensi').filter(function (row) {
    return String(row.academicYear || '').trim() === term.academicYear && String(row.semester || '').trim().toUpperCase() === term.semester &&
      Boolean(studentById[String(row.studentId || '').trim()]);
  });
  const extracurricularRows = getRows_('Ekskul').filter(function (row) {
    return String(row.academicYear || '').trim() === term.academicYear && String(row.semester || '').trim().toUpperCase() === term.semester &&
      Boolean(studentById[String(row.studentId || '').trim()]);
  });
  const p5Rows = getRows_('P5').filter(function (row) {
    return String(row.academicYear || '').trim() === term.academicYear && String(row.semester || '').trim().toUpperCase() === term.semester &&
      Boolean(studentById[String(row.studentId || '').trim()]);
  });

  const distribution = [
    { label: 'A · 90–100', min: 90, max: 100, count: 0 },
    { label: 'B · 80–89', min: 80, max: 89.999, count: 0 },
    { label: 'C · 70–79', min: 70, max: 79.999, count: 0 },
    { label: 'D · 60–69', min: 60, max: 69.999, count: 0 },
    { label: 'E · <60', min: 0, max: 59.999, count: 0 }
  ];
  finalScores.forEach(function (score) {
    const band = distribution.find(function (item) { return score >= item.min && score <= item.max; });
    if (band) band.count += 1;
  });

  const attendance = attendanceRows.reduce(function (totals, row) {
    totals.sakitDays += Number(row.sakitDays || 0);
    totals.izinDays += Number(row.izinDays || 0);
    totals.alphaDays += Number(row.alphaDays || 0);
    if (Number(row.alphaDays || 0) > 0) totals.studentsWithAlpha += 1;
    if (Number(row.alphaDays || 0) >= 3) totals.studentsAlphaThreePlus += 1;
    return totals;
  }, { sakitDays: 0, izinDays: 0, alphaDays: 0, studentsWithAlpha: 0, studentsAlphaThreePlus: 0 });

  const predicates = { 'Sangat Baik': 0, 'Baik': 0, 'Cukup': 0, 'Kurang': 0 };
  const kokurikulerScores = [];
  const kokurikulerStudents = Object.create(null);
  p5Rows.forEach(function (row) {
    const level = String(row.achievementLevel || '').trim();
    if (Object.prototype.hasOwnProperty.call(predicates, level)) predicates[level] += 1;
    kokurikulerStudents[String(row.studentId)] = true;
    try {
      const dimension = JSON.parse(String(row.dimension || '{}'));
      const score = Number(dimension.finalScore);
      if (Number.isFinite(score) && score >= 0 && score <= 100) kokurikulerScores.push(score);
    } catch (error) { /* Data kokurikuler lama belum menyimpan komponen nilai. */ }
  });
  const extracurricularStudents = Object.create(null);
  extracurricularRows.forEach(function (row) { extracurricularStudents[String(row.studentId)] = true; });

  const classSummaries = (completeness.classes || []).map(function (item) {
    const classGrades = finalGrades.filter(function (grade) {
      const student = studentById[String(grade.studentId || '').trim()];
      return student && String(student.classId || '') === String(item.classId || '');
    });
    const classScores = classGrades.map(function (grade) { return Number(grade.finalScore); });
    const classAttendance = attendanceRows.filter(function (row) {
      return String(row.classId || '') === String(item.classId || '');
    });
    const classP5 = p5Rows.filter(function (row) { return String(row.classId || '') === String(item.classId || ''); });
    const classExtras = extracurricularRows.filter(function (row) { return String(row.classId || '') === String(item.classId || ''); });
    return Object.assign({}, item, {
      average: classScores.length ? roundNumber_(classScores.reduce(function (sum, score) { return sum + score; }, 0) / classScores.length, 2) : null,
      highest: classScores.length ? Math.max.apply(null, classScores) : null,
      lowest: classScores.length ? Math.min.apply(null, classScores) : null,
      alphaDays: classAttendance.reduce(function (sum, row) { return sum + Number(row.alphaDays || 0); }, 0),
      kokurikulerCount: classP5.length,
      extracurricularCount: classExtras.length
    });
  });

  const expected = (completeness.classes || []).reduce(function (sum, row) { return sum + Number(row.expected || 0); }, 0);
  const finalized = (completeness.classes || []).reduce(function (sum, row) { return sum + Number(row.finalized || 0); }, 0);
  const drafts = (completeness.classes || []).reduce(function (sum, row) { return sum + Number(row.drafts || 0); }, 0);
  const missing = (completeness.classes || []).reduce(function (sum, row) { return sum + Number(row.missing || 0); }, 0);
  const average = finalScores.length ? roundNumber_(finalScores.reduce(function (sum, score) { return sum + score; }, 0) / finalScores.length, 2) : null;
  const subjectAssignmentCount = (completeness.classes || []).reduce(function (sum, row) { return sum + Number(row.subjectCount || 0); }, 0);

  return {
    term: term,
    summary: {
      classCount: allowedClasses.length,
      studentCount: students.length,
      subjectAssignmentCount: subjectAssignmentCount,
      totalGradeEntries: expected,
      finalized: finalized,
      drafts: drafts,
      missing: missing,
      completionPercent: expected ? roundNumber_(finalized * 100 / expected, 1) : 0,
      finalGradeCount: finalScores.length,
      averageFinalScore: average,
      highestFinalScore: finalScores.length ? Math.max.apply(null, finalScores) : null,
      lowestFinalScore: finalScores.length ? Math.min.apply(null, finalScores) : null,
      kokurikulerCount: p5Rows.length,
      kokurikulerStudentCount: Object.keys(kokurikulerStudents).length,
      kokurikulerAverage: kokurikulerScores.length ? roundNumber_(kokurikulerScores.reduce(function (sum, score) { return sum + score; }, 0) / kokurikulerScores.length, 2) : null,
      extracurricularCount: extracurricularRows.length,
      extracurricularStudentCount: Object.keys(extracurricularStudents).length
    },
    distribution: distribution,
    attendance: attendance,
    kokurikulerPredicates: predicates,
    classes: classSummaries,
    locked: completeness.locked
  };
}

function homeroomP5ThemeSettingKey_(classId, term) {
  return 'homeroomP5Theme_' + String(classId || '') + '_' + String(term.academicYear || '') + '_' + String(term.semester || '');
}

function homeroomP5ThemeListFromValue_(value) {
  const raw = typeof value === 'string' ? value.trim() : '';
  if (!raw && (!value || typeof value !== 'object')) return [];
  let candidates = [];
  if (Array.isArray(value)) {
    candidates = value;
  } else if (value && typeof value === 'object') {
    if (Array.isArray(value.themes)) candidates = value.themes;
    else if (value.theme) candidates = [value.theme];
  } else {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) candidates = parsed;
      else if (parsed && Array.isArray(parsed.themes)) candidates = parsed.themes;
      else if (parsed && parsed.theme) candidates = [parsed.theme];
      else candidates = [raw];
    } catch (error) {
      candidates = [raw];
    }
  }
  const seen = Object.create(null);
  return candidates.map(function (item) {
    return String(item === null || item === undefined ? '' : item).trim().replace(/\s+/g, ' ');
  }).filter(function (item) {
    if (!item || item.length > 150) return false;
    const key = item.toLowerCase();
    if (seen[key]) return false;
    seen[key] = true;
    return true;
  }).slice(0, 10);
}

function getHomeroomP5Theme_(data, user) {
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  const classRecord = getHomeroomClassRecords_(user).find(function (item) {
    return String(item.classId || '') === classId;
  });
  if (!classRecord) throw apiError_('FORBIDDEN', 'Kelas bukan tanggung jawab wali kelas ini.');
  const settings = getSettingsObject_();
  const savedValue = settings[homeroomP5ThemeSettingKey_(classId, term)] || '';
  const savedThemes = homeroomP5ThemeListFromValue_(savedValue);
  const historicalThemes = getRows_('P5').filter(function (row) {
    return String(row.classId) === classId && String(row.academicYear) === term.academicYear &&
      String(row.semester) === term.semester && String(row.theme || '').trim();
  }).map(function (row) { return String(row.theme || '').trim(); });
  const themes = homeroomP5ThemeListFromValue_(JSON.stringify(savedThemes.concat(historicalThemes)));
  return { theme: themes[0] || '', themes: themes, configured: Boolean(savedValue), term: term };
}

function saveHomeroomP5Theme_(data, user) {
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  const rawThemes = Array.isArray(data.themes) ? data.themes : (data.theme ? [data.theme] : []);
  const themes = homeroomP5ThemeListFromValue_(JSON.stringify(rawThemes));
  if (!themes.length) throw apiError_('VALIDATION_ERROR', 'Tambahkan setidaknya satu tema kokurikuler.');
  if (rawThemes.length > 10 || themes.length !== rawThemes.filter(function (item) { return String(item || '').trim(); }).length) {
    throw apiError_('VALIDATION_ERROR', 'Daftar tema maksimal 10 tema dan tidak boleh kosong atau duplikat.');
  }
  const classRecord = getHomeroomClassRecords_(user).find(function (item) {
    return String(item.classId || '') === classId;
  });
  if (!classRecord) throw apiError_('FORBIDDEN', 'Kelas bukan tanggung jawab wali kelas ini.');
  return withWriteLock_(function () {
    assertSemesterOpen_(term.academicYear, term.semester);
    const currentClass = getHomeroomClassRecords_(user).find(function (item) {
      return String(item.classId || '') === classId;
    });
    if (!currentClass) throw apiError_('FORBIDDEN', 'Kelas bukan tanggung jawab wali kelas ini.');
    const key = homeroomP5ThemeSettingKey_(classId, term);
    const previous = findByField_('Pengaturan', 'settingKey', key, true);
    const serializedThemes = JSON.stringify({ version: 2, themes: themes });
    try {
      putSetting_(key, serializedThemes, 'STRING', user.userId);
      addLog_(user, 'UPDATE_KOKURIKULER_THEME', 'Pengaturan', key, { classId: classId, academicYear: term.academicYear, semester: term.semester, themeCount: themes.length });
    } catch (writeError) {
      try {
        if (previous) writeRecord_('Pengaturan', previous._rowNumber, previous);
        else {
          const inserted = findByField_('Pengaturan', 'settingKey', key, true);
          if (inserted) deleteRecord_('Pengaturan', inserted._rowNumber);
        }
        invalidateReferenceCache_('Pengaturan');
      } catch (rollbackError) {
        throw apiError_('SAVE_INCONSISTENT', 'Tema kokurikuler gagal disimpan dan pemulihan tidak tuntas. Periksa sheet Pengaturan.');
      }
      throw apiError_('AUDIT_LOG_FAILED', 'Tema kokurikuler dibatalkan karena audit log gagal. Data sebelumnya telah dipulihkan.');
    }
    return { theme: themes[0] || '', themes: themes, configured: true };
  });
}

function rollbackSingleRecordAfterAuditFailure_(sheetName, primaryKey, saved, previous, auditError, label) {
  try {
    if (previous) {
      writeRecord_(sheetName, previous._rowNumber, previous);
    } else {
      const inserted = findUniqueEntityById_(sheetName, saved[primaryKey]);
      if (inserted) deleteRecord_(sheetName, inserted._rowNumber);
    }
  } catch (rollbackError) {
    throw apiError_('SAVE_INCONSISTENT', label + ' tersimpan tetapi audit log gagal dan pemulihan juga gagal. Periksa data sebelum mencoba ulang. Detail: ' +
      (auditError && auditError.message ? auditError.message : String(auditError)) + ' / Pemulihan: ' +
      (rollbackError && rollbackError.message ? rollbackError.message : String(rollbackError)));
  }
  throw apiError_('AUDIT_LOG_FAILED', label + ' dibatalkan karena audit log gagal. Data sebelumnya telah dipulihkan.');
}

function upsertStudentRecord_(sheetName, primaryKey, uniqueFields, record) {
  const matches = getRows_(sheetName).filter(function (row) {
    return uniqueFields.every(function (field) { return String(row[field] === null || row[field] === undefined ? '' : row[field]).trim() === String(record[field] === null || record[field] === undefined ? '' : record[field]).trim(); });
  });
  if (matches.length > 1) {
    throw apiError_('DATA_INCONSISTENT', 'Ditemukan lebih dari satu catatan untuk siswa dan semester ini pada sheet ' + sheetName + '. Periksa data ganda sebelum menyimpan.');
  }
  const existing = matches[0] || null;
  if (existing) {
    record[primaryKey] = existing[primaryKey];
    record.createdAt = existing.createdAt;
    writeRecord_(sheetName, existing._rowNumber, record);
    return record;
  }
  record[primaryKey] = record[primaryKey] || makeId_();
  appendRecords_(sheetName, [record]);
  return record;
}

function saveAttendance_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  requireHomeroomStudent_(user, studentId, classId);
  const attendanceDays = {
    sakitDays: asFiniteNumber_(data.sakitDays, 'Jumlah sakit', 0, 366),
    izinDays: asFiniteNumber_(data.izinDays, 'Jumlah izin', 0, 366),
    alphaDays: asFiniteNumber_(data.alphaDays, 'Jumlah alpa', 0, 366)
  };
  if (Object.keys(attendanceDays).some(function (key) { return !Number.isInteger(attendanceDays[key]); })) {
    throw apiError_('VALIDATION_ERROR', 'Jumlah hari sakit, izin, dan tanpa keterangan harus berupa bilangan bulat.');
  }
  const record = Object.assign({
    studentId: studentId, classId: classId, academicYear: term.academicYear, semester: term.semester,
    updatedAt: nowIso_(), updatedBy: user.userId
  }, attendanceDays);
  return withWriteLock_(function () {
    assertSemesterOpen_(term.academicYear, term.semester);
    // Hak akses diperiksa ulang di dalam lock untuk mencegah perubahan kelas/penugasan saat menunggu.
    requireHomeroomStudent_(user, studentId, classId);
    const previous = getRows_('Absensi').find(function (row) {
      return String(row.studentId === null || row.studentId === undefined ? '' : row.studentId).trim() === studentId.trim() &&
        String(row.classId === null || row.classId === undefined ? '' : row.classId).trim() === classId.trim() &&
        String(row.academicYear === null || row.academicYear === undefined ? '' : row.academicYear).trim() === String(term.academicYear).trim() &&
        String(row.semester === null || row.semester === undefined ? '' : row.semester).trim() === String(term.semester).trim();
    });
    const saved = upsertStudentRecord_('Absensi', 'attendanceId', ['studentId', 'classId', 'academicYear', 'semester'], record);
    try {
      addLog_(user, 'SAVE_ATTENDANCE', 'Absensi', saved.attendanceId, { studentId: studentId });
    } catch (auditError) {
      rollbackSingleRecordAfterAuditFailure_('Absensi', 'attendanceId', saved, previous, auditError, 'Penyimpanan absensi');
    }
    return { attendance: saved };
  });
}

function saveExtracurricular_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  requireHomeroomStudent_(user, studentId, classId);
  const activityName = requiredString_(data.activityName, 'Nama ekstrakurikuler', 150);
  const achievement = String(data.achievement || '').trim();
  const allowedPredicates = ['Sangat Baik', 'Baik', 'Cukup', 'Kurang'];
  const now = nowIso_();
  return withWriteLock_(function () {
    assertSemesterOpen_(term.academicYear, term.semester);
    // Hak akses diperiksa ulang di dalam lock untuk mencegah perubahan kelas/penugasan saat menunggu.
    requireHomeroomStudent_(user, studentId, classId);
    let record;
    let previous = null;
    if (data.extracurricularId) {
      const current = findUniqueEntityById_('Ekskul', data.extracurricularId);
      previous = current;
      if (!current || String(current.studentId) !== String(studentId) || String(current.classId) !== String(classId) || String(current.academicYear) !== String(term.academicYear) || String(current.semester) !== String(term.semester)) throw apiError_('FORBIDDEN', 'Data ekstrakurikuler tidak dapat diubah.');
      if (allowedPredicates.indexOf(achievement) === -1 && achievement !== String(current.achievement || '').trim()) {
        throw apiError_('VALIDATION_ERROR', 'Pilih predikat ekstrakurikuler: Sangat Baik, Baik, Cukup, atau Kurang.');
      }
      record = Object.assign({}, current, { activityName: activityName, achievement: achievement, description: String(data.description || ''), updatedAt: now });
      writeRecord_('Ekskul', current._rowNumber, record);
    } else {
      if (allowedPredicates.indexOf(achievement) === -1) {
        throw apiError_('VALIDATION_ERROR', 'Pilih salah satu predikat ekstrakurikuler: Sangat Baik, Baik, Cukup, atau Kurang.');
      }
      record = { extracurricularId: makeId_(), studentId: studentId, classId: classId, academicYear: term.academicYear,
        semester: term.semester, activityName: activityName, achievement: achievement, description: String(data.description || ''),
        createdAt: now, updatedAt: now, createdBy: user.userId };
      appendRecords_('Ekskul', [record]);
    }
    try {
      addLog_(user, 'SAVE_EXTRACURRICULAR', 'Ekskul', record.extracurricularId, { studentId: studentId });
    } catch (auditError) {
      rollbackSingleRecordAfterAuditFailure_('Ekskul', 'extracurricularId', record, previous, auditError, 'Penyimpanan ekstrakurikuler');
    }
    return { extracurricular: record };
  });
}

function generateKokurikulerNarrative_(data) {
  const studentRecord = findUniqueEntityById_('Siswa', data.studentId);
  const student = String(studentRecord && studentRecord.fullName || data.studentName || 'Peserta didik').trim();
  const theme = requiredString_(data.theme, 'Tema kegiatan', 150);
  const level = requiredString_(data.achievementLevel, 'Predikat kokurikuler', 50);
  if (['Sangat Baik', 'Baik', 'Cukup', 'Kurang'].indexOf(level) === -1) {
    throw apiError_('VALIDATION_ERROR', 'Predikat kokurikuler tidak valid.');
  }

  const hasScores = data.processScore !== undefined && data.productScore !== undefined && data.reflectionScore !== undefined;
  if (hasScores) {
    const processScore = asFiniteNumber_(data.processScore, 'Nilai Proses', 0, 100);
    const productScore = asFiniteNumber_(data.productScore, 'Nilai Produk/Karya', 0, 100);
    const reflectionScore = asFiniteNumber_(data.reflectionScore, 'Nilai Refleksi', 0, 100);
    const finalScore = roundNumber_(processScore * 0.4 + productScore * 0.35 + reflectionScore * 0.25, 2);
    const narrative = 'Ananda ' + student + ' menunjukkan capaian ' + level.toLowerCase() +
      ' pada tema ' + theme + '. Nilai akhir ' + finalScore +
      ' diperoleh dari nilai proses ' + processScore + ', produk/karya ' + productScore +
      ', dan refleksi ' + reflectionScore + '.';
    const special = String(data.specialNote || '').trim().replace(/[.!?]+$/, '');
    return (narrative + (special ? ' ' + special + '.' : '')).split(/\s+/).slice(0, 50).join(' ').replace(/[ ,;:.]+$/, '.') ;
  }

  // Dukungan untuk catatan kokurikuler lama yang masih memakai dimensi fokus/pengembangan.
  const main = String(data.mainDimension || '').trim();
  const growth = String(data.growthDimension || '').trim();
  const opening = level === 'Sangat Baik' ? 'menunjukkan capaian yang sangat baik' :
    level === 'Baik' ? 'menunjukkan capaian yang baik' :
    level === 'Cukup' ? 'menunjukkan capaian yang cukup dan terus berkembang' :
    'sedang mengembangkan capaian dan masih memerlukan pendampingan';
  const first = 'Ananda ' + student + ' ' + opening + ' dalam kegiatan ' + theme +
    (main ? ', terutama pada dimensi ' + main : '') + '.';
  const middle = growth ? ' Ke depan, Ananda perlu terus mengasah dimensi ' + growth + ' melalui latihan dan keterlibatan aktif.' : '';
  const special = String(data.specialNote || '').trim().replace(/[.!?]+$/, '');
  return (first + middle + (special ? ' ' + special + '.' : '')).split(/\s+/).slice(0, 50).join(' ').replace(/[ ,;:.]+$/, '.') ;
}

function generateHomeroomNarrative_(studentId, classId, term) {
  const student = findUniqueEntityById_('Siswa', studentId);
  const grades = getRows_('Nilai').filter(function (row) {
    return String(row.studentId) === studentId && String(row.classId) === classId &&
      String(row.academicYear || '').trim() === term.academicYear && String(row.semester || '').trim().toUpperCase() === term.semester &&
      String(row.status || '').toUpperCase() === 'FINAL';
  }).map(function (row) { return Number(row.finalScore); }).filter(function (score) {
    return Number.isFinite(score) && score >= 0 && score <= 100;
  });
  const average = grades.length ? grades.reduce(function (sum, score) { return sum + score; }, 0) / grades.length : null;
  const attendanceRows = getRows_('Absensi').filter(function (row) {
    return String(row.studentId) === studentId && String(row.classId) === classId &&
      String(row.academicYear || '').trim() === term.academicYear && String(row.semester || '').trim().toUpperCase() === term.semester;
  });
  const alpha = attendanceRows.length ? Number(attendanceRows[0].alphaDays || 0) : 0;
  const p5Rows = getRows_('P5').filter(function (row) {
    return String(row.studentId) === studentId && String(row.classId) === classId &&
      String(row.academicYear || '').trim() === term.academicYear && String(row.semester || '').trim().toUpperCase() === term.semester;
  });
  const predicates = Object.create(null);
  p5Rows.forEach(function (row) {
    const value = String(row.achievementLevel || '').trim();
    if (value) predicates[value] = true;
  });
  const predicateList = Object.keys(predicates);
  const kokurikulerText = predicateList.length ? ' Predikat kokurikuler: ' + predicateList.join(', ') + '.' : '';
  const name = String(student && student.fullName || 'Ananda').trim();
  if (alpha >= 3) {
    return 'Ananda ' + name + ', tingkatkan kedisiplinan kehadiran di sekolah agar tidak tertinggal materi praktik maupun teori. Biasakan hadir tepat waktu dan tunjukkan tanggung jawab sebagai calon tenaga kerja yang andal.' + kokurikulerText;
  }
  if (average === null) {
    return 'Ananda ' + name + ', terus ikuti kegiatan pembelajaran dengan tekun. Kelengkapan nilai rapor masih perlu diperiksa agar perkembangan belajar dapat dinilai secara menyeluruh.' + kokurikulerText;
  }
  if (average >= 85) {
    return 'Ananda ' + name + ', pertahankan prestasi akademik dan kedisiplinan yang sudah sangat baik. Terus kembangkan tanggung jawab serta jadilah teladan positif bagi teman-teman.' + kokurikulerText;
  }
  if (average >= 75 && average <= 84) {
    return 'Ananda ' + name + ', usaha belajar sudah baik. Tingkatkan ketekunan dan fokus dalam pembelajaran serta praktik agar semakin siap menghadapi dunia kerja.' + kokurikulerText;
  }
  return 'Ananda ' + name + ', jangan mudah menyerah dalam belajar. Lebih aktiflah bertanya, rajin mengulang materi, dan terus latih keterampilan agar berkembang serta siap menghadapi dunia kerja.' + kokurikulerText;
}

function saveP5_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  const owned = requireHomeroomStudent_(user, studentId, classId);
  const processScore = asFiniteNumber_(data.processScore, 'Nilai Proses', 0, 100);
  const productScore = asFiniteNumber_(data.productScore, 'Nilai Produk/Karya', 0, 100);
  const reflectionScore = asFiniteNumber_(data.reflectionScore, 'Nilai Refleksi', 0, 100);
  const finalScore = roundNumber_(processScore * 0.4 + productScore * 0.35 + reflectionScore * 0.25, 2);
  const mainDimension = String(data.mainDimension || '').trim();
  const growthDimension = String(data.growthDimension || '').trim();
  const level = requiredString_(data.achievementLevel, 'Predikat kokurikuler', 50);
  if (['Sangat Baik', 'Baik', 'Cukup', 'Kurang'].indexOf(level) === -1) {
    throw apiError_('VALIDATION_ERROR', 'Predikat kokurikuler tidak valid.');
  }

  return withWriteLock_(function () {
    assertSemesterOpen_(term.academicYear, term.semester);
    const currentOwner = requireHomeroomStudent_(user, studentId, classId);
    const settings = getSettingsObject_();
    const sharedThemeValue = settings[homeroomP5ThemeSettingKey_(classId, term)] || '';
    const sharedThemes = homeroomP5ThemeListFromValue_(sharedThemeValue);
    const requestedTheme = requiredString_(data.theme, 'Tema kegiatan', 150);
    if (sharedThemes.length && sharedThemes.map(function (item) { return item.toLowerCase(); }).indexOf(requestedTheme.toLowerCase()) === -1) {
      throw apiError_('VALIDATION_ERROR', 'Tema tidak ditemukan dalam daftar tema kelas. Simpan daftar tema terlebih dahulu.');
    }
    const theme = requestedTheme;
    const dimension = JSON.stringify({
      mainDimension: mainDimension,
      growthDimension: growthDimension,
      processScore: processScore,
      productScore: productScore,
      reflectionScore: reflectionScore,
      finalScore: finalScore
    });
    const record = {
      p5Id: data.p5Id ? requiredString_(data.p5Id, 'ID kokurikuler', 100) : makeId_(),
      studentId: studentId,
      classId: classId,
      academicYear: term.academicYear,
      semester: term.semester,
      theme: theme,
      dimension: dimension,
      achievementLevel: level,
      description: generateKokurikulerNarrative_({
        studentId: studentId,
        studentName: currentOwner.student.fullName,
        theme: theme,
        achievementLevel: level,
        processScore: processScore,
        productScore: productScore,
        reflectionScore: reflectionScore,
        specialNote: data.specialNote || ''
      }),
      createdAt: nowIso_(),
      updatedAt: nowIso_(),
      createdBy: user.userId
    };
    let previous = null;
    let current = null;
    if (data.p5Id) {
      current = findUniqueEntityById_('P5', data.p5Id);
      if (!current || String(current.studentId) !== String(studentId) || String(current.classId) !== String(classId) ||
          String(current.academicYear) !== String(term.academicYear) || String(current.semester) !== String(term.semester)) {
        throw apiError_('FORBIDDEN', 'Data kokurikuler tidak dapat diubah.');
      }
    } else {
      const sameTheme = getRows_('P5').filter(function (row) {
        return String(row.studentId) === studentId && String(row.classId) === classId &&
          String(row.academicYear || '').trim() === term.academicYear && String(row.semester || '').trim().toUpperCase() === term.semester &&
          String(row.theme || '').trim().toLowerCase() === theme.toLowerCase();
      });
      if (sameTheme.length > 1) {
        throw apiError_('DATA_INCONSISTENT', 'Ditemukan data kokurikuler ganda untuk tema ' + theme + '. Periksa sheet P5.');
      }
      current = sameTheme[0] || null;
    }
    if (current) {
      previous = current;
      record.p5Id = current.p5Id;
      record.createdAt = current.createdAt;
      record.createdBy = current.createdBy;
      writeRecord_('P5', current._rowNumber, record);
    } else {
      appendRecords_('P5', [record]);
    }
    try {
      addLog_(user, 'SAVE_P5', 'P5', record.p5Id, {
        studentId: studentId,
        finalScore: finalScore,
        processScore: processScore,
        productScore: productScore,
        reflectionScore: reflectionScore
      });
    } catch (auditError) {
      rollbackSingleRecordAfterAuditFailure_('P5', 'p5Id', record, previous, auditError, 'Penyimpanan kokurikuler');
    }
    return { p5: record, finalScore: finalScore };
  });
}

function saveHomeroomNote_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  requireHomeroomStudent_(user, studentId, classId);
  const note = String(data.note || '').trim() || generateHomeroomNarrative_(studentId, classId, term);
  if (note.length > 2000) throw apiError_('VALIDATION_ERROR', 'Catatan wali kelas maksimal 2.000 karakter.');
  const record = {
    noteId: makeId_(), studentId: studentId, classId: classId, academicYear: term.academicYear,
    semester: term.semester, homeroomTeacherId: user.userId, note: note, createdAt: nowIso_(), updatedAt: nowIso_()
  };
  return withWriteLock_(function () {
    assertSemesterOpen_(term.academicYear, term.semester);
    // Hak akses diperiksa ulang di dalam lock untuk mencegah perubahan kelas/penugasan saat menunggu.
    requireHomeroomStudent_(user, studentId, classId);
    const previous = getRows_('CatatanWali').find(function (row) {
      return String(row.studentId === null || row.studentId === undefined ? '' : row.studentId).trim() === studentId.trim() &&
        String(row.classId === null || row.classId === undefined ? '' : row.classId).trim() === classId.trim() &&
        String(row.academicYear === null || row.academicYear === undefined ? '' : row.academicYear).trim() === String(term.academicYear).trim() &&
        String(row.semester === null || row.semester === undefined ? '' : row.semester).trim() === String(term.semester).trim();
    });
    const saved = upsertStudentRecord_('CatatanWali', 'noteId', ['studentId', 'classId', 'academicYear', 'semester'], record);
    try {
      addLog_(user, 'SAVE_HOMEROOM_NOTE', 'CatatanWali', saved.noteId, { studentId: studentId });
    } catch (auditError) {
      rollbackSingleRecordAfterAuditFailure_('CatatanWali', 'noteId', saved, previous, auditError, 'Penyimpanan catatan wali kelas');
    }
    return { note: saved };
  });
}

function homeroomProfileSettingKey_(userId, field) {
  return 'homeroomProfile_' + String(userId) + '_' + field;
}

function getHomeroomProfileForUser_(profileUser) {
  const settings = getSettingsObject_();
  return {
    idType: String(settings[homeroomProfileSettingKey_(profileUser.userId, 'idType')] || 'NIP'),
    idNumber: String(settings[homeroomProfileSettingKey_(profileUser.userId, 'idNumber')] || '')
  };
}

function getHomeroomProfile_(user) {
  return getHomeroomProfileForUser_(user);
}

function requireHomeroomProfileTargetUser_(data) {
  const targetUserId = requiredString_(data.userId, 'ID wali kelas', 100);
  const targetUser = findUniqueUserByField_('userId', targetUserId, false);
  if (!targetUser) throw apiError_('NOT_FOUND', 'Akun guru atau wali kelas tidak ditemukan.');
  const roles = parseJsonArray_(targetUser.roles);
  if (roles.indexOf('WALI_KELAS') === -1) {
    throw apiError_('FORBIDDEN', 'Identitas rapor hanya dapat dikelola untuk akun yang memiliki peran Wali Kelas.');
  }
  return targetUser;
}

function getAdminHomeroomProfile_(data) {
  const targetUser = requireHomeroomProfileTargetUser_(data);
  return {
    user: publicUser_(targetUser),
    profile: getHomeroomProfileForUser_(targetUser)
  };
}

function saveHomeroomProfileForUser_(data, profileUser, actor, auditAction) {
  const idType = String(data.idType || '').trim().toUpperCase();
  const idNumber = String(data.idNumber || '').trim();
  if (['NIP', 'NUPTK'].indexOf(idType) === -1) {
    throw apiError_('VALIDATION_ERROR', 'Pilih jenis identitas NIP atau NUPTK.');
  }
  if (idNumber.length > 30 || (idNumber && !/^[0-9./ -]+$/.test(idNumber))) {
    throw apiError_('VALIDATION_ERROR', 'Nomor NIP/NUPTK tidak valid. Gunakan angka dan pemisah yang sesuai.');
  }
  return withWriteLock_(function () {
    // Key tetap memakai userId guru yang sama seperti penyimpanan lama.
    // Memindahkan pengelolaan ke Admin tidak memindahkan atau menghapus nilai yang sudah ada.
    const typeKey = homeroomProfileSettingKey_(profileUser.userId, 'idType');
    const numberKey = homeroomProfileSettingKey_(profileUser.userId, 'idNumber');
    const previous = [
      findByField_('Pengaturan', 'settingKey', typeKey, true),
      findByField_('Pengaturan', 'settingKey', numberKey, true)
    ];
    try {
      putSetting_(typeKey, idType, 'STRING', actor.userId);
      putSetting_(numberKey, idNumber, 'STRING', actor.userId);
      addLog_(actor, auditAction || 'UPDATE_PROFILE', 'Users', profileUser.userId, {
        targetUserId: profileUser.userId,
        fields: ['idType', 'idNumber']
      });
    } catch (writeError) {
      const rollbackErrors = [];
      [numberKey, typeKey].forEach(function (key, index) {
        const oldRow = previous[index === 0 ? 1 : 0];
        try {
          if (oldRow) {
            writeRecord_('Pengaturan', oldRow._rowNumber, oldRow);
          } else {
            const inserted = findByField_('Pengaturan', 'settingKey', key, true);
            if (inserted) deleteRecord_('Pengaturan', inserted._rowNumber);
          }
        } catch (rollbackError) {
          rollbackErrors.push(rollbackError && rollbackError.message ? rollbackError.message : String(rollbackError));
        }
      });
      invalidateReferenceCache_('Pengaturan');
      if (rollbackErrors.length) {
        throw apiError_('SAVE_INCONSISTENT', 'Pembaruan profil wali kelas gagal dan pemulihan tidak tuntas. Periksa kembali identitas profil. Detail: ' +
          (writeError && writeError.message ? writeError.message : String(writeError)) + ' / Pemulihan: ' + rollbackErrors.join('; '));
      }
      throw apiError_('AUDIT_LOG_FAILED', 'Pembaruan profil dibatalkan karena penyimpanan atau audit log gagal. Data sebelumnya telah dipulihkan.');
    }
    return { profile: { idType: idType, idNumber: idNumber } };
  });
}

function updateHomeroomProfile_(data, user) {
  return saveHomeroomProfileForUser_(data, user, user, 'UPDATE_PROFILE');
}

function updateAdminHomeroomProfile_(data, actor) {
  const targetUser = requireHomeroomProfileTargetUser_(data);
  return {
    user: publicUser_(targetUser),
    ...saveHomeroomProfileForUser_(data, targetUser, actor, 'ADMIN_UPDATE_HOMEROOM_PROFILE')
  };
}

function getStudentReport_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  const owned = requireHomeroomStudent_(user, studentId, classId);
  return buildStudentReport_(studentId, classId, term, owned);
}

/**
 * Pratinjau rapor lengkap untuk guru mapel.
 * Guru hanya dapat membaca rapor siswa yang berada pada kelas/kelompok
 * yang memang menjadi penugasannya pada semester aktif.
 */
function getTeacherStudentReport_(data, user) {
  const assignmentClassId = requiredString_(data.assignmentClassId || data.classId, 'ID kelas/kelompok penugasan', 100);
  const subjectId = requiredString_(data.subjectId, 'ID mata pelajaran', 100);
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const term = getActiveTerm_(data);

  requireTeacherAssignment_(user, assignmentClassId, subjectId, term, studentId);
  const student = findUniqueEntityById_('Siswa', studentId);
  if (!student || !toBoolean_(student.isActive)) {
    throw apiError_('NOT_FOUND', 'Siswa aktif tidak ditemukan.');
  }
  const classId = String(student.classId || '');
  const classRecord = classId ? findUniqueEntityById_('Kelas', classId) : null;
  if (!classRecord || !toBoolean_(classRecord.isActive)) {
    throw apiError_('FORBIDDEN', 'Data kelas siswa tidak tersedia.');
  }
  const electiveGroup = electiveGroupById_(assignmentClassId);
  if (!electiveGroup && String(assignmentClassId) !== classId) {
    throw apiError_('FORBIDDEN', 'Siswa bukan bagian dari kelas penugasan guru ini.');
  }
  return buildStudentReport_(studentId, classId, term, { student: student, classRecord: classRecord }, {
    subjectId: subjectId,
    teacherId: user.userId,
    assignmentClassId: assignmentClassId
  });
}

function normalizeMergedSubjectKey_(value) {
  return String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function getMergedSubjectDefinitionsForClass_(classRecord) {
  if (!classRecord || String(classRecord.tingkat || '').toUpperCase() !== 'X') return [];
  const major = classRecord.jurusanId ? findUniqueEntityById_('Jurusan', classRecord.jurusanId) : null;
  const majorCode = normalizeMergedSubjectKey_(major ? major.code : '');
  const definitions = [
    {
      id: 'X_IPAS',
      name: 'PIPAS',
      majorCodes: ['*'],
      subjectGroup: 'UMUM',
      sources: [
        { label: 'Kimia', aliases: ['KIMIA', 'KIM'] },
        { label: 'Fisika', aliases: ['FISIKA', 'FIS'] }
      ]
    },
    {
      id: 'X_RPL_DASAR',
      name: 'Dasar-dasar Pemrograman Perangkat Lunak dan Gim',
      majorCodes: ['RPL', 'PPLG'],
      subjectGroup: 'DASAR_PROGRAM_KEAHLIAN',
      sources: [
        { label: 'Pemrograman Dasar', aliases: ['PEMROGRAMANDASAR'] },
        { label: 'Sistem Komputer', aliases: ['SISTEMKOMPUTER', 'SISKOM'] }
      ]
    },
    {
      id: 'X_TKR_DASAR',
      name: 'Dasar-dasar Teknik Kendaraan Ringan',
      majorCodes: ['TKR'],
      subjectGroup: 'DASAR_PROGRAM_KEAHLIAN',
      sources: [
        { label: 'Teknik Dasar Otomotif', aliases: ['TEKNIKDASAROTOMOTIF'] },
        { label: 'Gambar Teknik Otomotif', aliases: ['GAMBARTEKNIKOTOMOTIF', 'GTO'] },
        { label: 'Pekerjaan Dasar Teknik Otomotif', aliases: ['PEKERJAANDASARTEKNIKOTOMOTIF', 'PDTO'] }
      ]
    },
    {
      id: 'X_TPM_DASAR',
      name: 'Dasar-dasar Teknik Mesin',
      majorCodes: ['TPM'],
      subjectGroup: 'DASAR_PROGRAM_KEAHLIAN',
      sources: [
        { label: 'PDTM', aliases: ['PDTM', 'PEKERJAANDASARTEKNIKMESIN'] },
        { label: 'DPTM', aliases: ['DPTM', 'DASARPERANCANGANTEKNIKMESIN'] },
        { label: 'GTM', aliases: ['GTM', 'GAMBARTEKNIKMESIN'] }
      ]
    }
  ];
  return definitions.filter(function (group) {
    return group.majorCodes.indexOf('*') !== -1 || group.majorCodes.indexOf(majorCode) !== -1;
  });
}

function getMergedSourceCandidates_(source, classRecord, subjectRows) {
  const aliases = source.aliases.map(normalizeMergedSubjectKey_);
  const candidates = subjectRows.filter(function (subject) {
    const subjectMajorId = String(subject.jurusanId || '').trim();
    const isSharedOrClassMajor = !subjectMajorId || subjectMajorId === String(classRecord.jurusanId || '').trim();
    if (!isSharedOrClassMajor) return false;
    const nameKey = normalizeMergedSubjectKey_(subject.subjectName);
    const codeKey = normalizeMergedSubjectKey_(subject.code);
    return aliases.indexOf(nameKey) !== -1 || aliases.indexOf(codeKey) !== -1;
  });
  const classSpecific = candidates.filter(function (subject) {
    return String(subject.jurusanId || '').trim() === String(classRecord.jurusanId || '').trim() && String(subject.jurusanId || '').trim() !== '';
  });
  const shared = candidates.filter(function (subject) { return !String(subject.jurusanId || '').trim(); });
  return classSpecific.length ? classSpecific : shared;
}

function resolveMergedSourceSubjects_(definition, classRecord, subjectRows) {
  return definition.sources.map(function (source) {
    const selected = getMergedSourceCandidates_(source, classRecord, subjectRows);
    if (selected.length !== 1) {
      throw apiError_('DATA_INCONSISTENT',
        'Kelompok rapor ' + definition.name + ' belum dapat diproses: sumber ' + source.label +
        (selected.length > 1 ? ' terdaftar lebih dari satu kali.' : ' belum ditemukan pada data Mapel.') +
        ' Periksa nama/kode mapel dan jurusannya tanpa mengubah nilai sumber.');
    }
    return selected[0];
  });
}

/**
 * Bot perangkuman TP lokal untuk seluruh mata pelajaran.
 * Tidak memakai Gemini, API key, UrlFetchApp, atau layanan eksternal.
 * Hanya merangkum pola kompetensi yang dikenali dengan aman. Deskripsi yang
 * tidak dikenali dipertahankan agar bot tidak mengarang atau menghilangkan makna.
 */
function summarizeTpDescriptionsLocally_(descriptions) {
  const items = (descriptions || []).map(function (value) {
    return String(value || '').trim().replace(/[.!?]+$/, '').replace(/\s+/g, ' ').trim();
  }).filter(Boolean);
  if (items.length <= 1) return items[0] || '';

  const rules = [
    {
      key: 'dokumen',
      test: /\b(dokumen|pengolah kata|teks digital|surat resmi)\b/i,
      verbs: /\b(membuat|memformat|menyunting|mengedit|mencetak|mengelola|mengolah|menyusun)\b/i,
      phrase: 'mengolah dokumen teks'
    },
    {
      key: 'presentasi',
      test: /\b(presentasi|slide|paparan)\b/i,
      verbs: /\b(merancang|membuat|menyusun|menyajikan|mengembangkan|mengedit)\b/i,
      phrase: 'merancang dan menyajikan materi presentasi'
    },
    {
      key: 'pemrograman',
      test: /\b(pemrograman|program|perangkat lunak|aplikasi|kode program|algoritma)\b/i,
      verbs: /\b(merancang|membuat|menulis|mengembangkan|menguji|memperbaiki|menyunting|mengimplementasikan)\b/i,
      phrase: 'merancang dan mengembangkan program atau aplikasi'
    },
    {
      key: 'jaringan',
      test: /\b(jaringan komputer|jaringan|server|router|topologi)\b/i,
      verbs: /\b(merancang|membangun|mengonfigurasi|mengkonfigurasi|memasang|mengelola|memelihara|menguji)\b/i,
      phrase: 'merancang, mengonfigurasi, dan mengelola jaringan komputer'
    },
    {
      key: 'data',
      test: /\b(data|basis data|database|informasi)\b/i,
      verbs: /\b(mengumpulkan|memasukkan|mengolah|menganalisis|menyimpan|menyajikan|mengelola)\b/i,
      phrase: 'mengolah dan menyajikan data atau informasi'
    },
    {
      key: 'desain_visual',
      test: /\b(desain grafis|desain visual|gambar digital|ilustrasi|grafis)\b/i,
      verbs: /\b(merancang|membuat|menggambar|mengedit|mengolah|menyusun)\b/i,
      phrase: 'merancang dan mengolah karya visual'
    },
    {
      key: 'perangkat_keras',
      test: /\b(perangkat keras|hardware|komponen komputer|komputer)\b/i,
      verbs: /\b(mengidentifikasi|merakit|memasang|menguji|memperbaiki|merawat|memelihara)\b/i,
      phrase: 'mengenali, merakit, dan merawat perangkat komputer'
    }
  ];

  const recognized = [];
  const unrecognized = [];
  items.forEach(function (item) {
    const matches = rules.filter(function (rule) {
      return rule.test.test(item) && rule.verbs.test(item);
    });
    // Jika satu TP memuat beberapa ranah, jangan dipaksa menjadi satu kategori.
    if (matches.length === 1) {
      if (recognized.indexOf(matches[0].key) === -1) {
        recognized.push(matches[0].key);
      }
    } else {
      unrecognized.push(item);
    }
  });

  const phrases = recognized.map(function (key) {
    const rule = rules.filter(function (candidate) { return candidate.key === key; })[0];
    return rule ? rule.phrase : '';
  }).filter(Boolean);

  // Deskripsi yang belum dikenali tetap dipertahankan secara utuh.
  unrecognized.forEach(function (item) {
    const normalized = item.toLowerCase();
    const duplicate = unrecognized.some(function (other) {
      return other !== item && other.toLowerCase() === normalized;
    });
    if (!duplicate && phrases.indexOf(item) === -1) phrases.push(item);
  });

  const unique = [];
  phrases.forEach(function (phrase) {
    if (phrase && unique.indexOf(phrase) === -1) unique.push(phrase);
  });

  if (!unique.length) return '';

  // Jika ada TP yang belum dikenali, pertahankan kalimat aslinya dan pisahkan
  // sebagai kalimat utuh agar tidak merusak makna atau tata bahasanya.
  if (unrecognized.length) {
    return unique.map(function (phrase) {
      return phrase.replace(/[.!?]+$/, '').trim();
    }).filter(Boolean).join('. ');
  }

  // Untuk frasa kompetensi yang dikenali, gunakan penghubung alami tanpa titik koma.
  if (unique.length === 1) return unique[0];
  if (unique.length === 2) return unique[0] + ' serta ' + unique[1];
  return unique.slice(0, -1).join(', ') + ', serta ' + unique[unique.length - 1];
}

/**
 * Pengujian mandiri bot lokal. Jalankan testLocalTpSummary() dari Apps Script.
 */
function testLocalTpSummary() {
  const tests = [
    {
      name: 'Dokumen dan presentasi',
      descriptions: [
        'Membuat, memformat, menyunting, dan mencetak dokumen teks secara rapi dan terstruktur sesuai kebutuhan administrasi atau akademik.',
        'Merancang, menyusun, dan menyajikan materi presentasi yang informatif, terstruktur, dan menarik secara visual.'
      ]
    },
    {
      name: 'Beberapa TP satu ranah',
      descriptions: [
        'Membuat dokumen teks dengan format yang sesuai.',
        'Menyunting dan mencetak dokumen teks secara rapi.',
        'Mengelola dokumen untuk kebutuhan administrasi.'
      ]
    },
    {
      name: 'Ranah kompetensi berbeda',
      descriptions: [
        'Membuat dan menguji program aplikasi sederhana.',
        'Mengonfigurasi jaringan komputer sesuai kebutuhan.'
      ]
    },
    {
      name: 'Mapel/kompetensi yang belum dikenali',
      descriptions: [
        'Menganalisis hubungan antarbesaran dalam gerak lurus.',
        'Menyelesaikan permasalahan menggunakan konsep persamaan matematika.'
      ]
    }
  ];

  console.log('Memulai pengujian bot perangkuman TP lokal untuk ' + tests.length + ' kondisi.');
  tests.forEach(function (test) {
    const result = summarizeTpDescriptionsLocally_(test.descriptions);
    console.log('UJI: ' + test.name);
    console.log('HASIL: ' + result);
  });
}
function mergeSourceAchievementDescriptions_(sourceItems) {
  const mastery = [];
  const guidance = [];
  function addUnique(target, raw) {
    String(raw || '').split('\n').forEach(function (line) {
      const value = line.trim();
      if (value && value !== '—' && target.indexOf(value) === -1) target.push(value);
    });
  }
  sourceItems.forEach(function (item) {
    addUnique(mastery, item.grade.masteryDescription);
    addUnique(guidance, item.grade.guidanceDescription);
  });
  return [
    mastery.length ? mastery.join('\n') : '',
    guidance.length ? guidance.join('\n') : ''
  ].filter(Boolean).join('\n\n');
}

function buildMergedReportItem_(definition, sourceSubjects, sourceItems, studentId, term) {
  if (sourceItems.length !== sourceSubjects.length) return null;
  const components = sourceItems.map(function (item) { return getGradeComponents_(item.grade); });
  if (components.some(function (value) { return !value; })) return null;
  const componentMean = function (key) {
    return components.reduce(function (sum, value) { return sum + value[key]; }, 0) / components.length;
  };
  const formative = componentMean('formative');
  const summative = componentMean('summative');
  const asts = componentMean('asat');
  const asas = componentMean('asas');
  const finalScore = calculateFinalScore_(formative, summative, asts, asas);
  const subject = {
    subjectId: 'MERGED_' + definition.id,
    code: definition.id,
    subjectName: definition.name,
    subjectGroup: definition.subjectGroup,
    subjectType: 'WAJIB',
    isMerged: true
  };
  const grade = {
    gradeId: 'MERGED_' + definition.id + '_' + studentId + '_' + term.academicYear + '_' + term.semester,
    status: 'FINAL',
    formativeAverage: roundNumber_(formative, 2),
    summativeAverage: roundNumber_(summative, 2),
    asatScore: roundNumber_(asts, 2),
    asasScore: roundNumber_(asas, 2),
    finalScore: roundNumber_(finalScore, 2),
    achievementDescription: mergeSourceAchievementDescriptions_(sourceItems),
    descriptionSource: 'AUTO',
    isMerged: true,
    sourceSubjectIds: sourceSubjects.map(function (source) { return source.subjectId; })
  };
  return { grade: grade, subject: subject };
}

function buildStudentReport_(studentId, classId, term, owned, teacherPreviewOptions) {
  const reportTps = getRows_('TujuanPembelajaran');
  const reportTpAchievements = getRows_('CapaianTP');
  const classRecord = owned.classRecord;
  const teacherPreviewSubjectId = teacherPreviewOptions ? String(teacherPreviewOptions.subjectId || '') : '';
  const allStudentTermGrades = getRows_('Nilai').filter(function (row) {
    return String(row.studentId) === studentId && String(row.classId) === classId &&
      String(row.academicYear || '').trim() === term.academicYear && String(row.semester || '').trim().toUpperCase() === term.semester &&
      (!teacherPreviewSubjectId || String(row.subjectId) === teacherPreviewSubjectId);
  });
  // Guru tetap dapat melihat baris mapelnya saat belum ada nilai yang disimpan,
  // termasuk capaian TP yang sudah diisi lebih dahulu.
  if (teacherPreviewSubjectId && !allStudentTermGrades.length) {
    allStudentTermGrades.push({
      gradeId: 'PREVIEW_' + studentId + '_' + teacherPreviewSubjectId,
      studentId: studentId,
      subjectId: teacherPreviewSubjectId,
      classId: classId,
      teacherId: String(teacherPreviewOptions.teacherId || ''),
      academicYear: term.academicYear,
      semester: term.semester,
      formativeScores: '[]',
      summativeScores: '[]',
      formativeAverage: '',
      summativeAverage: '',
      finalScore: '',
      achievementDescription: '',
      descriptionSource: 'AUTO',
      status: 'NOT_STARTED'
    });
  }
  const reportGradeKeys = Object.create(null);
  allStudentTermGrades.forEach(function (row) {
    const key = String(row.subjectId || '').trim();
    if (!key) throw apiError_('DATA_INCONSISTENT', 'Rapor tidak dapat dibuat karena ditemukan nilai tanpa ID mata pelajaran. Periksa sheet Nilai.');
    if (reportGradeKeys[key]) throw apiError_('DATA_INCONSISTENT', 'Rapor tidak dapat dibuat karena ditemukan nilai ganda untuk siswa ini pada mata pelajaran yang sama. Periksa sheet Nilai.');
    reportGradeKeys[key] = true;
  });

  const subjectRows = getRows_('Mapel');
  // Preview Guru hanya menampilkan mapel penugasannya, bukan kelompok mapel gabungan.
  const mergedDefinitions = teacherPreviewSubjectId ? [] : getMergedSubjectDefinitionsForClass_(classRecord);
  // Validasi kelompok gabungan hanya bila siswa memiliki nilai FINAL pada salah satu sumbernya.
  // Dengan begitu, preview mapel lain (misalnya Informatika) tidak terblokir oleh master PIPAS
  // ketika siswa tersebut belum memiliki nilai Kimia/Fisika yang masuk ke rapor.
  const finalGradeSubjectIds = Object.create(null);
  allStudentTermGrades.forEach(function (row) {
    if (String(row.status || '').toUpperCase() === 'FINAL') {
      finalGradeSubjectIds[String(row.subjectId || '').trim()] = true;
    }
  });
  const resolvedMergedGroups = [];
  mergedDefinitions.forEach(function (definition) {
    const hasFinalSourceGrade = definition.sources.some(function (source) {
      return getMergedSourceCandidates_(source, classRecord, subjectRows).some(function (subject) {
        return Boolean(finalGradeSubjectIds[String(subject.subjectId || '').trim()]);
      });
    });
    if (!hasFinalSourceGrade) return;
    resolvedMergedGroups.push({
      definition: definition,
      sources: resolveMergedSourceSubjects_(definition, classRecord, subjectRows)
    });
  });
  const mergedSourceIds = Object.create(null);
  resolvedMergedGroups.forEach(function (group) {
    group.sources.forEach(function (subject) {
      const subjectId = String(subject.subjectId || '').trim();
      if (mergedSourceIds[subjectId]) {
        throw apiError_('DATA_INCONSISTENT', 'Satu mata pelajaran sumber terpetakan ke lebih dari satu kelompok rapor gabungan. Periksa definisi kelompok mapel kelas X.');
      }
      mergedSourceIds[subjectId] = true;
    });
  });

  const sourceReportItems = allStudentTermGrades.filter(function (row) {
    return teacherPreviewSubjectId
      ? String(row.subjectId || '') === teacherPreviewSubjectId
      : String(row.status || '').toUpperCase() === 'FINAL';
  }).map(function (grade) {
    const subject = findUniqueEntityById_('Mapel', grade.subjectId);
    const gradeAssignments = getReferenceRows_('Pengampu').filter(function (assignment) {
      return String(assignment.teacherId) === String(grade.teacherId) && String(assignment.subjectId) === String(grade.subjectId) &&
        String(assignment.academicYear) === term.academicYear && String(assignment.semester) === term.semester &&
        (String(assignment.classId) === String(classId) || (Boolean(electiveGroupById_(assignment.classId)) && isElectiveParticipant_(assignment.classId, studentId)));
    });
    if (gradeAssignments.length > 1) {
      throw apiError_('DATA_INCONSISTENT', 'Rapor tidak dapat dibuat karena penugasan guru untuk mata pelajaran ini terduplikasi. Periksa sheet Pengampu.');
    }
    const gradeAssignment = gradeAssignments[0] || null;
    const tpClassId = gradeAssignment ? String(gradeAssignment.classId) : String(classId);
    const tpRows = reportTps.filter(function (tp) {
      return String(tp.teacherId) === String(grade.teacherId) && String(tp.subjectId) === String(grade.subjectId) &&
        String(tp.classId) === tpClassId && String(tp.academicYear) === term.academicYear &&
        String(tp.semester) === term.semester && toBoolean_(tp.isActive);
    }).sort(function (a, b) { return Number(a.sequence) - Number(b.sequence); });
    const kkm = subject.kkm === '' || subject.kkm === null || subject.kkm === undefined
      ? null : asFiniteNumber_(subject.kkm, 'KKM mata pelajaran ' + subject.subjectName, 0, 100);
    if (tpRows.length && kkm === null) {
      throw apiError_('DATA_INCONSISTENT', 'KKM untuk mata pelajaran ' + subject.subjectName + ' belum diatur. Administrator harus mengisi KKM pada data Mapel sebelum rapor dapat dibuat.');
    }
    const masteryCandidates = [];
    const guidanceCandidates = [];
    // TP N dipetakan otomatis ke Formatif N. Rapor hanya mengambil satu TP
    // terbaik yang memenuhi KKM dan satu TP terendah yang belum memenuhi KKM.
    const tpFormativeScores = gradeAssignment ? getStudentTpFormativeScores_(gradeAssignment, studentId, term) : null;
    tpRows.forEach(function (tp) {
      const matchingAchievements = reportTpAchievements.filter(function (item) {
        return String(item.tpId) === String(tp.tpId) && String(item.studentId) === String(studentId) &&
          String(item.assignmentId) === String(tp.assignmentId) &&
          String(item.teacherId) === String(tp.teacherId) && String(item.subjectId) === String(tp.subjectId) &&
          String(item.classId) === String(tp.classId) &&
          String(item.academicYear) === String(tp.academicYear) && String(item.semester) === String(tp.semester);
      });
      if (matchingAchievements.length > 1) {
        throw apiError_('DATA_INCONSISTENT', 'Rapor tidak dapat dibuat karena ditemukan capaian TP ganda untuk siswa ini. Periksa sheet CapaianTP.');
      }
      const achievement = matchingAchievements[0] || null;
      const sequenceIndex = Math.max(0, Number(tp.sequence) - 1);
      const formativeValue = tpFormativeScores && tpFormativeScores[sequenceIndex] !== undefined
        ? tpFormativeScores[sequenceIndex]
        : (achievement ? achievement.score : '');
      const average = formativeValue === '' || formativeValue === null || formativeValue === undefined
        ? null : asFiniteNumber_(formativeValue, 'Rata-rata asesmen formatif TP', 0, 100);
      const tpDescription = String(tp.title || '').trim().replace(/[.!?]+$/, '').trim();
      if (average === null || !tpDescription) return;
      const normalizedDescription = tpDescription.charAt(0).toLowerCase() + tpDescription.slice(1);
      const candidate = {
        score: average,
        sequence: Number(tp.sequence) || 0,
        description: normalizedDescription
      };
      if (average >= kkm) masteryCandidates.push(candidate);
      else guidanceCandidates.push(candidate);
    });
    masteryCandidates.sort(function (a, b) {
      return b.score - a.score || a.sequence - b.sequence;
    });
    guidanceCandidates.sort(function (a, b) {
      return a.score - b.score || a.sequence - b.sequence;
    });
    const masteryDescriptions = [];
    if (masteryCandidates.length) {
      const highestMasteryScore = masteryCandidates[0].score;
      const highestMasteryTpDescriptions = masteryCandidates
        .filter(function (candidate) { return candidate.score === highestMasteryScore; })
        .map(function (candidate) { return candidate.description; });
      const joinedMasteryTpDescriptions = summarizeTpDescriptionsLocally_(highestMasteryTpDescriptions);
      const masteryPrefix = highestMasteryScore <= 80
        ? 'Menunjukkan penguasaan yang baik dalam '
        : 'Menunjukkan penguasaan yang sangat baik dalam ';
      masteryDescriptions.push(masteryPrefix + joinedMasteryTpDescriptions + '.');
    }
    const guidanceDescriptions = guidanceCandidates.length
      ? ['Perlu bimbingan dalam ' + guidanceCandidates[0].description + '.'] : [];

    const assessment = getAssessmentScores_(studentId, grade.subjectId, classId, term);
    if (assessment && String(assessment.teacherId || '') !== String(grade.teacherId || '')) {
      throw apiError_('DATA_INCONSISTENT', 'Data ASTS/ASAS tidak cocok dengan guru pemilik nilai sumber. Periksa sheet NilaiAsesmen.');
    }
    const publicGrade = publicGrade_(grade);
    publicGrade.asatScore = assessment ? assessment.asatScore : '';
    publicGrade.asasScore = assessment ? assessment.asasScore : '';
    const components = getGradeComponents_(publicGrade);
    if (components) {
      publicGrade.finalScore = roundNumber_(calculateFinalScore_(components.formative, components.summative, components.asat, components.asas), 2);
    } else if (publicGrade.finalScore !== '' && publicGrade.finalScore !== null && publicGrade.finalScore !== undefined) {
      publicGrade.finalScore = roundNumber_(Number(publicGrade.finalScore), 2);
    }
    const manualDescription = String(publicGrade.achievementDescription || '').trim();
    publicGrade.masteryDescription = masteryDescriptions.length ? masteryDescriptions.join('\n') : '—';
    publicGrade.guidanceDescription = guidanceDescriptions.length ? guidanceDescriptions.join('\n') : '—';
    publicGrade.manualAchievementDescription = manualDescription;
    publicGrade.achievementDescription = [
      masteryDescriptions.length ? publicGrade.masteryDescription : '',
      guidanceDescriptions.length ? publicGrade.guidanceDescription : ''
    ].filter(Boolean).join('\n\n');
    return { grade: publicGrade, subject: subject };
  });

  const reportItemsBySubjectId = Object.create(null);
  sourceReportItems.forEach(function (item) {
    reportItemsBySubjectId[String(item.subject.subjectId)] = item;
  });
  const grades = teacherPreviewSubjectId
    ? sourceReportItems.filter(function (item) {
        return String(item.subject.subjectId || '') === teacherPreviewSubjectId;
      })
    : sourceReportItems.filter(function (item) {
        return !mergedSourceIds[String(item.subject.subjectId)];
      });
  if (!teacherPreviewSubjectId) resolvedMergedGroups.forEach(function (group) {
    const sourceItems = group.sources.map(function (subject) {
      return reportItemsBySubjectId[String(subject.subjectId)];
    }).filter(Boolean);
    const mergedItem = buildMergedReportItem_(group.definition, group.sources, sourceItems, studentId, term);
    if (mergedItem) grades.push(mergedItem);
  });

  const reportGroupOrder = function (subject) {
    if (!subject) return 99;
    const group = String(subject.subjectGroup || '').toUpperCase();
    if (group === 'UMUM') return 0;
    if (group === 'KEJURUAN' || group === 'DASAR_PROGRAM_KEAHLIAN' || group === 'KONSENTRASI_KEAHLIAN') return 1;
    if (group === 'PILIHAN' || String(subject.subjectType || '').toUpperCase() === 'PILIHAN') return 2;
    if (group === 'MUATAN_LOKAL') return 3;
    return 99;
  };
  grades.sort(function (left, right) {
    const leftGroup = reportGroupOrder(left.subject);
    const rightGroup = reportGroupOrder(right.subject);
    if (leftGroup !== rightGroup) return leftGroup - rightGroup;
    return String(left.subject ? left.subject.subjectName : '').localeCompare(String(right.subject ? right.subject.subjectName : ''));
  });
  const matchingAttendance = getRows_('Absensi').filter(function (row) {
    return String(row.studentId) === studentId && String(row.classId) === classId &&
      String(row.academicYear || '').trim() === term.academicYear && String(row.semester || '').trim().toUpperCase() === term.semester;
  });
  if (matchingAttendance.length > 1) {
    throw apiError_('DATA_INCONSISTENT', 'Rapor tidak dapat dibuat karena ditemukan data absensi ganda untuk siswa ini. Periksa sheet Absensi.');
  }
  const attendance = matchingAttendance[0] || { sakitDays: 0, izinDays: 0, alphaDays: 0 };
  const extracurriculars = getRows_('Ekskul').filter(function (row) {
    return String(row.studentId) === studentId && String(row.classId) === classId && String(row.academicYear || '').trim() === term.academicYear && String(row.semester || '').trim().toUpperCase() === term.semester;
  });
  const savedP5Themes = homeroomP5ThemeListFromValue_(getSettingsObject_()[homeroomP5ThemeSettingKey_(classId, term)] || '');
  const p5Records = getRows_('P5').filter(function (row) {
    return String(row.studentId) === studentId && String(row.classId) === classId && String(row.academicYear || '').trim() === term.academicYear && String(row.semester || '').trim().toUpperCase() === term.semester;
  }).map(function (row) {
    return String(row.theme || '').trim() ? row : Object.assign({}, row, { theme: savedP5Themes[0] || '' });
  });
  const matchingNotes = getRows_('CatatanWali').filter(function (row) {
    return String(row.studentId) === studentId && String(row.classId) === classId &&
      String(row.academicYear || '').trim() === term.academicYear && String(row.semester || '').trim().toUpperCase() === term.semester;
  });
  if (matchingNotes.length > 1) {
    throw apiError_('DATA_INCONSISTENT', 'Rapor tidak dapat dibuat karena ditemukan catatan wali kelas ganda untuk siswa ini. Periksa sheet CatatanWali.');
  }
  const note = matchingNotes[0] || null;
  let pklReport = null;
  const pklApplicable = !teacherPreviewSubjectId &&
    String(classRecord.tingkat || '').toUpperCase() === 'XII' &&
    String(term.semester || '').toUpperCase() === 'GANJIL';
  if (pklApplicable) {
    const pklRows = getRows_('PenilaianPKL').filter(function (row) {
      return String(row.studentId || '').trim() === studentId &&
        String(row.classId || '').trim() === classId &&
        String(row.academicYear || '').trim() === String(term.academicYear).trim() &&
        String(row.semester || '').trim() === 'GANJIL';
    });
    if (pklRows.length > 1) {
      throw apiError_('DATA_INCONSISTENT', 'Rapor tidak dapat dibuat karena ditemukan lebih dari satu penilaian PKL untuk siswa ini. Periksa sheet PenilaianPKL.');
    }
    if (pklRows.length) {
      pklReport = Object.assign({}, pklRows[0], { applicable: true });
      delete pklReport._rowNumber;
    } else {
      pklReport = { applicable: true, nilaiAkhir: '', predikat: '' };
    }
  }
  const major = findUniqueEntityById_('Jurusan', owned.classRecord.jurusanId);
  const reportSettings = getSettingsObject_();
  const homeroomUser = owned.classRecord.homeroomTeacherId ? findUniqueUserByField_('userId', owned.classRecord.homeroomTeacherId) : null;
  const homeroomProfile = homeroomUser ? getHomeroomProfile_(homeroomUser) : { idType: 'NIP', idNumber: '' };
  return {
    term: term,
    school: {
      schoolName: reportSettings.schoolName || APP.NAME,
      schoolAddress: reportSettings.schoolAddress || '',
      principalName: reportSettings.principalName || '',
      principalNip: reportSettings.principalNip || '',
      schoolLogoUrl: reportSettings.schoolLogoUrl || '',
      city: reportSettings.city || '',
      reportDate: reportSettings.reportDate || reportSettings.reportMonthYear || '',
      parentResponse: reportSettings.parentResponse || '',
      principalIdType: reportSettings.principalIdType || 'NIP',
      principalId: reportSettings.principalId || reportSettings.principalNip || ''
    },
    student: owned.student,
    class: Object.assign({}, owned.classRecord, { jurusanName: major ? major.name : '' }),
    grades: grades,
    teacherPreview: Boolean(teacherPreviewSubjectId),
    attendance: attendance,
    extracurriculars: extracurriculars,
    p5: p5Records,
    pkl: pklReport,
    homeroomNote: note ? note.note : '',
    homeroomTeacher: homeroomUser ? Object.assign({}, publicUser_(homeroomUser), homeroomProfile, { nip: homeroomProfile.idNumber }) : { fullName: '', idType: 'NIP', idNumber: '', nip: '' }
  };
}
function seedDummyData() {
  setupApp();
  const result = withWriteLock_(function () {
    if (getRows_('Users').length > 0) throw new Error('Seed dibatalkan: sheet Users sudah berisi akun.');

    const adminPassword = randomToken_().slice(0, 16) + 'aA7!';
    const teacherPassword = randomToken_().slice(0, 16) + 'bB8!';
    const homeroomPassword = randomToken_().slice(0, 16) + 'cC9!';
    const now = nowIso_();

    const admin = createSeedUser_('admin', 'Administrator Sekolah', ['ADMIN'], adminPassword, now);
    const teacher = createSeedUser_('guru.rpl', 'Guru Produktif RPL', ['GURU_MAPEL'], teacherPassword, now);
    const homeroom = createSeedUser_('wali.rpl', 'Wali Kelas X RPL 1', ['WALI_KELAS'], homeroomPassword, now);
    appendRecords_('Users', [admin, teacher, homeroom]);

    const majorRpl = { jurusanId: makeId_(), code: 'RPL', name: 'Rekayasa Perangkat Lunak', isActive: true, createdAt: now, updatedAt: now };
    const majorTkr = { jurusanId: makeId_(), code: 'TKR', name: 'Teknik Kendaraan Ringan', isActive: true, createdAt: now, updatedAt: now };
    const majorTpm = { jurusanId: makeId_(), code: 'TPM', name: 'Teknik Pemesinan', isActive: true, createdAt: now, updatedAt: now };
    appendRecords_('Jurusan', [majorRpl, majorTkr, majorTpm]);

    const classRpl = { classId: makeId_(), className: 'X RPL 1', jurusanId: majorRpl.jurusanId, tingkat: 'X', academicYear: '2026/2027', homeroomTeacherId: homeroom.userId, isActive: true, createdAt: now, updatedAt: now };
    const classTkr = { classId: makeId_(), className: 'XI TKR 1', jurusanId: majorTkr.jurusanId, tingkat: 'XI', academicYear: '2026/2027', homeroomTeacherId: '', isActive: true, createdAt: now, updatedAt: now };
    const classTpm = { classId: makeId_(), className: 'XII TPM 1', jurusanId: majorTpm.jurusanId, tingkat: 'XII', academicYear: '2026/2027', homeroomTeacherId: '', isActive: true, createdAt: now, updatedAt: now };
    appendRecords_('Kelas', [classRpl, classTkr, classTpm]);

    const students = [
      seedStudent_('DUMMY-001', 'Siswa Contoh Satu', classRpl.classId, now),
      seedStudent_('DUMMY-002', 'Siswa Contoh Dua', classRpl.classId, now),
      seedStudent_('DUMMY-003', 'Siswa Contoh Tiga', classRpl.classId, now),
      seedStudent_('DUMMY-004', 'Siswa Contoh Empat', classTkr.classId, now),
      seedStudent_('DUMMY-005', 'Siswa Contoh Lima', classTpm.classId, now)
    ];
    appendRecords_('Siswa', students);

    const subjectGeneral = { subjectId: makeId_(), code: 'INF-UM', subjectName: 'Informatika', subjectGroup: 'UMUM', jurusanId: '', formativeWeight: 40, summativeWeight: 60, isActive: true, createdAt: now, updatedAt: now };
    const subjectBase = { subjectId: makeId_(), code: 'DP-RPL', subjectName: 'Dasar Pemrograman', subjectGroup: 'DASAR_PROGRAM_KEAHLIAN', jurusanId: majorRpl.jurusanId, formativeWeight: 40, summativeWeight: 60, isActive: true, createdAt: now, updatedAt: now };
    const subjectFocus = { subjectId: makeId_(), code: 'PW-RPL', subjectName: 'Pemrograman Web', subjectGroup: 'KONSENTRASI_KEAHLIAN', jurusanId: majorRpl.jurusanId, formativeWeight: 40, summativeWeight: 60, isActive: true, createdAt: now, updatedAt: now };
    appendRecords_('Mapel', [subjectGeneral, subjectBase, subjectFocus]);

    appendRecords_('Pengampu', [{ assignmentId: makeId_(), teacherId: teacher.userId, subjectId: subjectFocus.subjectId,
      classId: classRpl.classId, academicYear: '2026/2027', semester: 'GANJIL', createdAt: now, createdBy: admin.userId }]);

    const templates = [
      { minScore: 0, maxScore: 59, description: 'Memerlukan pendampingan untuk memahami konsep dasar {subjectName} dan menerapkannya dalam tugas pembelajaran.' },
      { minScore: 60, maxScore: 74, description: 'Mulai memahami konsep {subjectName}; perlu meningkatkan ketepatan dan kemandirian dalam penerapannya.' },
      { minScore: 75, maxScore: 89, description: 'Menunjukkan pemahaman yang baik pada {subjectName} dan mampu menerapkannya dalam sebagian besar tugas.' },
      { minScore: 90, maxScore: 100, description: 'Menunjukkan penguasaan sangat baik pada {subjectName} serta mampu menerapkan konsep secara mandiri dan konsisten.' }
    ].map(function (item) {
      return { templateId: makeId_(), subjectId: '', subjectGroup: 'ALL', minScore: item.minScore, maxScore: item.maxScore,
        description: item.description, isActive: true, createdAt: now, updatedAt: now };
    });
    appendRecords_('TemplateCP', templates);

    addLog_(null, 'SEED_DUMMY_DATA', 'SYSTEM', '', { accountCount: 3, studentCount: students.length });
    const credentials = [
      { username: 'admin', password: adminPassword, role: 'ADMIN' },
      { username: 'guru.rpl', password: teacherPassword, role: 'GURU_MAPEL' },
      { username: 'wali.rpl', password: homeroomPassword, role: 'WALI_KELAS' }
    ];
    return { seeded: true, userCount: 3, studentCount: students.length, credentials: credentials };
  });
  const credentialLines = result.credentials.map(function (item) {
    return item.role + ' | ' + item.username + ' | ' + item.password;
  }).join('\n');
  try {
    SpreadsheetApp.getUi().alert('Akun dummy dibuat. Simpan password ini sekarang; password tidak disimpan plaintext di sheet.\n\n' + credentialLines);
  } catch (error) {
    console.log('Akun dummy dibuat. Ambil password dari hasil eksekusi fungsi seedDummyData sekarang.');
  }
  return result;
}

/**
 * Buat akun Admin pertama tanpa menambahkan data dummy.
 * Isi Script Properties INITIAL_ADMIN_USERNAME, INITIAL_ADMIN_NAME (opsional),
 * dan INITIAL_ADMIN_PASSWORD, lalu jalankan fungsi ini manual dari editor.
 * Password property dihapus setelah akun berhasil dibuat.
 */
function createInitialAdminFromProperties() {
  setupApp();
  const properties = PropertiesService.getScriptProperties();
  const username = String(properties.getProperty('INITIAL_ADMIN_USERNAME') || 'admin').trim().toLowerCase();
  const fullName = String(properties.getProperty('INITIAL_ADMIN_NAME') || 'Administrator Sekolah').trim();
  const password = String(properties.getProperty('INITIAL_ADMIN_PASSWORD') || '');

  if (!/^[a-z0-9._-]{3,60}$/.test(username)) {
    throw new Error('Username Admin harus 3-60 karakter: huruf kecil, angka, titik, garis bawah, atau tanda hubung.');
  }
  validatePassword_(password);

  const result = withWriteLock_(function () {
    const users = getRows_('Users');
    const hasActiveAdmin = users.some(function (item) {
      return toBoolean_(item.isActive) && parseJsonArray_(item.roles).indexOf('ADMIN') !== -1;
    });
    if (hasActiveAdmin) {
      throw new Error('Akun Admin aktif sudah ada. Pembuatan Admin awal dibatalkan.');
    }
    if (users.some(function (item) { return String(item.username || '').toLowerCase() === username; })) {
      throw new Error('Username sudah digunakan. Ubah INITIAL_ADMIN_USERNAME di Script Properties.');
    }

    const now = nowIso_();
    const record = Object.assign({
      userId: makeId_(),
      username: username,
      fullName: fullName || 'Administrator Sekolah',
      roles: JSON.stringify(['ADMIN']),
      isActive: true,
      mustChangePassword: true,
      createdAt: now,
      updatedAt: now
    }, createPasswordCredentials_(password));

    appendRecords_('Users', [record]);
    addLog_(null, 'BOOTSTRAP_ADMIN', 'Users', record.userId, { username: username });
    return { created: true, username: username, role: 'ADMIN', mustChangePassword: true };
  });

  // Hapus rahasia setelah sukses; password tidak dikembalikan atau dicatat ke log.
  properties.deleteProperty('INITIAL_ADMIN_PASSWORD');
  properties.deleteProperty('INITIAL_ADMIN_USERNAME');
  properties.deleteProperty('INITIAL_ADMIN_NAME');
  return result;
}

/**
 * Seed satu akun Admin saja (tanpa siswa/kelas/mapel dummy).
 * Password dibuat acak, ditampilkan satu kali lewat dialog spreadsheet
 * atau Execution log. Sheet Users harus kosong.
 */
function seedAdminOnly() {
  setupApp();
  const result = withWriteLock_(function () {
    const users = getRows_('Users');
    if (users.length > 0) {
      throw new Error('Seed Admin dibatalkan: sheet Users tidak kosong. Jangan menimpa akun yang sudah ada.');
    }
    const password = randomToken_().slice(0, 20) + 'aA7!';
    const now = nowIso_();
    const admin = createSeedUser_('admin', 'Administrator Sekolah', ['ADMIN'], password, now);
    appendRecords_('Users', [admin]);
    addLog_(null, 'SEED_INITIAL_ADMIN', 'Users', admin.userId, { username: 'admin' });
    return { username: 'admin', password: password, role: 'ADMIN' };
  });

  const message = 'Akun Admin berhasil dibuat. Simpan password ini sekarang; password tidak disimpan dalam bentuk asli di Google Sheets.\\n\\nUsername: ' +
    result.username + '\\nPassword: ' + result.password;
  try {
    SpreadsheetApp.getUi().alert(message);
  } catch (error) {
    console.log(message);
  }
  return { created: true, username: result.username, role: result.role, note: 'Ambil password satu kali dari dialog atau Execution log.' };
}

/**
 * Seed akun saja: hanya menulis ke sheet Users.
 * Tidak membuat/mengubah data Jurusan, Kelas, Siswa, Mapel, Pengampu, atau sheet lain.
 * Jalankan manual satu kali dari editor Apps Script. Password acak ditampilkan satu kali.
 */
function seedUsersOnly() {
  setupApp();
  const result = withWriteLock_(function () {
    if (getRows_('Users').length > 0) {
      throw new Error('Seed dibatalkan: sheet Users sudah berisi akun. Kosongkan hanya jika yakin ini database uji, atau gunakan reset password.');
    }

    const adminPassword = randomToken_().slice(0, 16) + 'aA7!';
    const teacherPassword = randomToken_().slice(0, 16) + 'bB8!';
    const homeroomPassword = randomToken_().slice(0, 16) + 'cC9!';
    const now = nowIso_();

    const accounts = [
      createSeedUser_('admin', 'Administrator Sekolah', ['ADMIN'], adminPassword, now),
      createSeedUser_('guru.rpl', 'Guru Produktif RPL', ['GURU_MAPEL'], teacherPassword, now),
      createSeedUser_('wali.rpl', 'Wali Kelas X RPL 1', ['WALI_KELAS'], homeroomPassword, now)
    ];

    appendRecords_('Users', accounts);
    addLog_(null, 'SEED_USERS_ONLY', 'Users', '', { accountCount: accounts.length });

    return {
      seeded: true,
      userCount: accounts.length,
      credentials: [
        { username: 'admin', password: adminPassword, role: 'ADMIN' },
        { username: 'guru.rpl', password: teacherPassword, role: 'GURU_MAPEL' },
        { username: 'wali.rpl', password: homeroomPassword, role: 'WALI_KELAS' }
      ]
    };
  });

  const credentialLines = result.credentials.map(function (item) {
    return item.role + ' | ' + item.username + ' | ' + item.password;
  }).join('\\n');
  try {
    SpreadsheetApp.getUi().alert('Akun dibuat hanya pada sheet Users. Simpan password berikut sekarang; password tidak disimpan plaintext di sheet.\\n\\n' + credentialLines);
  } catch (error) {
    console.log('Akun Users dibuat. Ambil password dari hasil eksekusi seedUsersOnly sekarang.');
  }
  return result;
}

/**
 * Pemulihan akses Admin: buat atau atur ulang akun pada sheet Users saja.
 * Set Script Properties ADMIN_RECOVERY_USERNAME (opsional, default: admin)
 * dan ADMIN_RECOVERY_PASSWORD (password pilihan pengguna, 10-128 karakter).
 * Password di-hash sebelum disimpan dan property rahasia dihapus setelah berhasil.
 */
function setAdminPasswordFromProperties() {
  setupApp();
  const properties = PropertiesService.getScriptProperties();
  const username = String(properties.getProperty('ADMIN_RECOVERY_USERNAME') || 'admin').trim().toLowerCase();
  const password = String(properties.getProperty('ADMIN_RECOVERY_PASSWORD') || '');
  if (!/^[a-z0-9._-]{3,60}$/.test(username)) {
    throw new Error('Username harus 3-60 karakter: huruf kecil, angka, titik, garis bawah, atau tanda hubung.');
  }
  validatePassword_(password);

  const result = withWriteLock_(function () {
    const users = getRows_('Users');
    const existingMatches = users.filter(function (item) {
      return String(item.username || '').trim().toLowerCase() === username;
    });
    if (existingMatches.length > 1) {
      throw apiError_('DATA_INCONSISTENT', 'Pemulihan Admin dibatalkan karena username terduplikasi pada sheet Users. Periksa data akun terlebih dahulu.');
    }
    const existing = existingMatches[0] || null;
    const credentials = createPasswordCredentials_(password);
    const now = nowIso_();

    if (existing) {
      const next = Object.assign({}, existing, credentials, {
        roles: JSON.stringify(['ADMIN']),
        isActive: true,
        updatedAt: now
      });
      writeRecord_('Users', existing._rowNumber, next);
      invalidateReferenceCache_('Users');
      try { addLog_(null, 'ADMIN_PASSWORD_RECOVERY', 'Users', existing.userId, { username: username, action: 'RESET_EXISTING' }); }
      catch (auditError) { invalidateReferenceCache_('Users'); rollbackSingleRecordAfterAuditFailure_('Users', 'userId', next, existing, auditError, 'Pemulihan akun admin'); }
      return { success: true, username: username, action: 'password-reset' };
    }

    const record = Object.assign({
      userId: makeId_(),
      username: username,
      fullName: 'Administrator Sekolah',
      roles: JSON.stringify(['ADMIN']),
      isActive: true,
      mustChangePassword: false,
      createdAt: now,
      updatedAt: now
    }, credentials);
    appendRecords_('Users', [record]);
    invalidateReferenceCache_('Users');
    try { addLog_(null, 'ADMIN_PASSWORD_RECOVERY', 'Users', record.userId, { username: username, action: 'CREATED' }); }
    catch (auditError) { invalidateReferenceCache_('Users'); rollbackSingleRecordAfterAuditFailure_('Users', 'userId', record, null, auditError, 'Pembuatan akun admin darurat'); }
    return { success: true, username: username, action: 'created' };
  });

  properties.deleteProperty('ADMIN_RECOVERY_PASSWORD');
  properties.deleteProperty('ADMIN_RECOVERY_USERNAME');
  return result;
}

function createSeedUser_(username, fullName, roles, password, now) {
  return Object.assign({ userId: makeId_(), username: username, fullName: fullName, roles: JSON.stringify(roles),
    isActive: true, mustChangePassword: true, createdAt: now, updatedAt: now }, createPasswordCredentials_(password));
}

function seedStudent_(nis, fullName, classId, now) {
  return { studentId: makeId_(), nis: nis, nisn: '', fullName: fullName, gender: 'L', birthPlace: '', birthDate: '',
    address: 'Data dummy untuk pengujian', classId: classId, enrollmentYear: '2026', isActive: true, createdAt: now, updatedAt: now };
}

/* Administrasi pengguna                                                       */

function listUsers_() {
  return { users: getRows_('Users').map(publicUser_) };
}

function normalizeRoles_(roles) {
  if (!Array.isArray(roles) || !roles.length) throw apiError_('VALIDATION_ERROR', 'Pilih minimal satu role.');
  const unique = normalizeRoleList_(roles);
  if (!unique.length) throw apiError_('VALIDATION_ERROR', 'Pilih minimal satu role yang masih tersedia.');
  if (unique.some(function (role) { return APP.ROLES.indexOf(role) === -1; })) {
    throw apiError_('VALIDATION_ERROR', 'Role pengguna tidak dikenal.');
  }
  return unique;
}

function normalizeKaprogJurusanIds_(jurusanIds, roles) {
  const roleList = Array.isArray(roles) ? roles : normalizeRoleList_(roles);
  if (roleList.indexOf('KAPROG') === -1) return [];
  const source = Array.isArray(jurusanIds) ? jurusanIds : parseJsonArray_(jurusanIds);
  const unique = Array.from(new Set(source.map(function (id) {
    return String(id || '').trim();
  }).filter(Boolean)));
  if (!unique.length) {
    throw apiError_('VALIDATION_ERROR', 'Akun Kaprog wajib memiliki minimal satu Program Keahlian.');
  }
  const activeMajors = getReferenceRows_('Jurusan').filter(function (major) {
    return toBoolean_(major.isActive);
  });
  const validIds = activeMajors.map(function (major) { return String(major.jurusanId); });
  const invalid = unique.filter(function (id) { return validIds.indexOf(id) === -1; });
  if (invalid.length) {
    throw apiError_('VALIDATION_ERROR', 'Program Keahlian Kaprog tidak ditemukan atau sudah tidak aktif. Periksa kembali pilihan jurusan.');
  }
  return unique;
}

function createUser_(data, actor) {
  const username = requiredString_(data.username, 'Username', 60).toLowerCase();
  if (!/^[a-z0-9._-]{3,60}$/.test(username)) throw apiError_('VALIDATION_ERROR', 'Username harus 3-60 karakter: huruf kecil, angka, titik, garis bawah, atau tanda hubung.');
  const fullName = requiredString_(data.fullName, 'Nama lengkap', 150);
  const roles = normalizeRoles_(data.roles);

  // Password diturunkan di browser melalui Web Crypto. Server hanya menerima
  // salt + StoredKey, bukan password asli, agar pembuatan akun tidak membebani GAS.
  let credentials;
  if (data.passwordSalt && data.passwordStoredKey && data.passwordIterations) {
    const salt = String(data.passwordSalt);
    const storedKey = String(data.passwordStoredKey);
    const iterations = Number(data.passwordIterations);
    if (!/^[0-9a-f]{32}$/i.test(salt) || !/^[A-Za-z0-9+/=]{40,50}$/.test(storedKey) ||
        !Number.isInteger(iterations) || iterations !== getPasswordIterations_()) {
      throw apiError_('VALIDATION_ERROR', 'Data kredensial password tidak valid. Silakan coba kembali.');
    }
    credentials = {
      passwordSalt: salt,
      passwordHash: storedKey,
      passwordAlgorithm: 'SCRAM-PBKDF2-HMAC-SHA256$' + iterations + '$32'
    };
  } else {
    // Kompatibilitas untuk klien lama.
    credentials = createPasswordCredentials_(String(data.password || ''));
  }

  return withWriteLock_(function () {
    if (getRows_('Users').some(function (row) {
      return String(row.username || '').trim().toLowerCase() === username;
    })) {
      throw apiError_('DUPLICATE', 'Username sudah digunakan.');
    }
    const jurusanIds = normalizeKaprogJurusanIds_(data.jurusanIds, roles);
    const now = nowIso_();
    const record = Object.assign({
      userId: makeId_(), username: username, fullName: fullName, roles: JSON.stringify(roles),
      isActive: true, mustChangePassword: toBoolean_(data.mustChangePassword), createdAt: now, updatedAt: now,
      gender: normalizeProfileGender_(data.gender), jurusanIds: JSON.stringify(jurusanIds)
    }, credentials);
    appendRecords_('Users', [record]);
    CacheService.getScriptCache().remove('users:rows:v1');
    try {
      addLog_(actor, 'CREATE', 'Users', record.userId, { username: username, roles: roles });
    } catch (auditError) {
      invalidateReferenceCache_('Users');
      rollbackSingleRecordAfterAuditFailure_('Users', 'userId', record, null, auditError, 'Pembuatan akun');
    }
    return { user: publicUser_(record) };
  });
}

function updateUser_(data, actor) {
  const userId = requiredString_(data.userId, 'ID pengguna', 80);
  return withWriteLock_(function () {
    const userRows = getRows_('Users');
    const userMatches = userRows.filter(function (row) { return String(row.userId) === userId; });
    if (!userMatches.length) throw apiError_('NOT_FOUND', 'Pengguna tidak ditemukan.');
    if (userMatches.length > 1) throw apiError_('DATA_INCONSISTENT', 'ID pengguna terduplikasi pada sheet Users. Perbaiki data akun sebelum mengubahnya.');
    const current = userMatches[0];
    const next = Object.assign({}, current);
    if (data.username !== undefined) {
      next.username = requiredString_(data.username, 'Username', 60).toLowerCase();
      if (!/^[a-z0-9._-]{3,60}$/.test(next.username)) throw apiError_('VALIDATION_ERROR', 'Username harus 3-60 karakter: huruf kecil, angka, titik, garis bawah, atau tanda hubung.');
    }
    if (data.fullName !== undefined) next.fullName = requiredString_(data.fullName, 'Nama lengkap', 150);
    if (data.gender !== undefined) next.gender = normalizeProfileGender_(data.gender);
    if (data.roles !== undefined) next.roles = JSON.stringify(normalizeRoles_(data.roles));
    if (data.isActive !== undefined) next.isActive = data.isActive === true || String(data.isActive).toLowerCase() === 'true';
    const currentRoles = normalizeRoleList_(current.roles);
    const nextRoles = normalizeRoleList_(next.roles);
    const nextJurusanIds = normalizeKaprogJurusanIds_(
      data.jurusanIds !== undefined ? data.jurusanIds : parseJsonArray_(current.jurusanIds),
      nextRoles
    );
    next.jurusanIds = JSON.stringify(nextJurusanIds);
    const disablingAccount = toBoolean_(current.isActive) && !toBoolean_(next.isActive);
    const removingTeacherRole = currentRoles.indexOf('GURU_MAPEL') !== -1 && nextRoles.indexOf('GURU_MAPEL') === -1;
    const removingHomeroomRole = currentRoles.indexOf('WALI_KELAS') !== -1 && nextRoles.indexOf('WALI_KELAS') === -1;
    if (disablingAccount || removingTeacherRole || removingHomeroomRole) {
      const activeTerm = getActiveTerm_({});
      const activeTeacherAssignments = getRows_('Pengampu').filter(function (assignment) {
        return String(assignment.teacherId) === userId &&
          String(assignment.academicYear) === String(activeTerm.academicYear) &&
          String(assignment.semester) === String(activeTerm.semester) &&
          (Boolean(electiveGroupById_(assignment.classId)) ||
            (findByIdCached_('Kelas', assignment.classId) && toBoolean_(findByIdCached_('Kelas', assignment.classId).isActive)));
      });
      const activeHomeroomClasses = getRows_('Kelas').filter(function (classRecord) {
        return String(classRecord.homeroomTeacherId) === userId && toBoolean_(classRecord.isActive);
      });
      if ((disablingAccount || removingTeacherRole) && activeTeacherAssignments.length) {
        throw apiError_('CONFLICT', 'Akun masih memiliki ' + activeTeacherAssignments.length + ' penugasan mengajar pada semester aktif. Alihkan penugasan kepada guru lain sebelum menonaktifkan akun atau menghapus role Guru Mapel.');
      }
      if ((disablingAccount || removingHomeroomRole) && activeHomeroomClasses.length) {
        throw apiError_('CONFLICT', 'Akun masih menjadi wali kelas untuk ' + activeHomeroomClasses.length + ' kelas aktif. Tetapkan wali kelas pengganti sebelum menonaktifkan akun atau menghapus role Wali Kelas.');
      }
    }
    if (currentRoles.indexOf('ADMIN') !== -1 && (!toBoolean_(next.isActive) || nextRoles.indexOf('ADMIN') === -1)) {
      const activeAdminCount = getRows_('Users').filter(function (row) { return toBoolean_(row.isActive) && parseJsonArray_(row.roles).indexOf('ADMIN') !== -1; }).length;
      if (activeAdminCount <= 1) throw apiError_('CONFLICT', 'Tidak dapat menonaktifkan atau menghapus role ADMIN terakhir.');
    }
    const normalizedNextUsername = String(next.username || '').trim().toLowerCase();
    const usernameMatches = userRows.filter(function (row) {
      return String(row.username || '').trim().toLowerCase() === normalizedNextUsername;
    });
    if (usernameMatches.length > 1 || usernameMatches.some(function (row) { return String(row.userId) !== userId; })) {
      throw apiError_('DUPLICATE', 'Username sudah digunakan atau terduplikasi pada sheet Users.');
    }
    next.updatedAt = nowIso_();
    writeRecord_('Users', current._rowNumber, next);
    invalidateReferenceCache_('Users');
    try {
      addLog_(actor, 'UPDATE', 'Users', userId, { fields: ['username', 'fullName', 'gender', 'roles', 'jurusanIds', 'isActive'].filter(function (field) { return data[field] !== undefined; }) });
    } catch (auditError) {
      invalidateReferenceCache_('Users');
      rollbackSingleRecordAfterAuditFailure_('Users', 'userId', next, current, auditError, 'Perubahan akun');
    }
    return { user: publicUser_(next) };
  });
}

function resetUserPassword_(data, actor) {
  const userId = requiredString_(data.userId, 'ID pengguna', 80);
  const temporaryPassword = randomToken_().slice(0, 18) + 'aA7!';
  const credentials = createPasswordCredentials_(temporaryPassword);
  return withWriteLock_(function () {
    const userMatches = getRows_('Users').filter(function (row) { return String(row.userId) === userId; });
    if (!userMatches.length) throw apiError_('NOT_FOUND', 'Pengguna tidak ditemukan.');
    if (userMatches.length > 1) throw apiError_('DATA_INCONSISTENT', 'ID pengguna terduplikasi pada sheet Users. Reset password dibatalkan.');
    const current = userMatches[0];
    const next = Object.assign({}, current, credentials, { mustChangePassword: true, updatedAt: nowIso_() });
    writeRecord_('Users', current._rowNumber, next);
    invalidateReferenceCache_('Users');
    try {
      addLog_(actor, 'RESET_PASSWORD', 'Users', userId, {});
    } catch (auditError) {
      invalidateReferenceCache_('Users');
      rollbackSingleRecordAfterAuditFailure_('Users', 'userId', next, current, auditError, 'Reset password');
    }
    return { userId: userId, temporaryPassword: temporaryPassword, mustChangePassword: true };
  });
}

/* CRUD master data khusus admin                                               */

function assertAdminEntity_(entity) {
  if (ADMIN_CRUD_ENTITIES.indexOf(entity) === -1) throw apiError_('BAD_REQUEST', 'Entitas tidak tersedia pada CRUD admin.');
}



function adminListEntity_(data) {
  const entity = String(data.entity || '');
  assertAdminEntity_(entity);
  const rows = getRows_(entity).filter(function (row) { return entity !== 'Pengampu' || !electiveGroupById_(row.classId); }).map(function (row) { delete row._rowNumber; return row; });
  return { entity: entity, primaryKey: PRIMARY_KEYS[entity], records: rows };
}

function adminCreateEntity_(data, user) {
  const entity = String(data.entity || '');
  assertAdminEntity_(entity);
  const input = data.record || {};
  return withWriteLock_(function () {
    const now = nowIso_();
    const record = Object.assign({}, input);
    const pk = PRIMARY_KEYS[entity];
    record[pk] = makeId_();
    if (SCHEMAS[entity].indexOf('createdAt') !== -1) record.createdAt = now;
    if (SCHEMAS[entity].indexOf('updatedAt') !== -1) record.updatedAt = now;
    normalizeEntityDefaults_(entity, record);
    validateEntityRecord_(entity, record, null);
    assertUniqueEntity_(entity, record, null);
    appendRecords_(entity, [record]);
    try { addLog_(user, 'CREATE', entity, record[pk], {}); }
    catch (auditError) { invalidateReferenceCache_(entity); rollbackSingleRecordAfterAuditFailure_(entity, pk, record, null, auditError, 'Pembuatan data ' + entity); }
    delete record._rowNumber;
    return { entity: entity, record: record };
  });
}

function findUniqueEntityById_(entity, id) {
  const pk = PRIMARY_KEYS[entity];
  const matches = getRows_(entity).filter(function (row) {
    return String(row[pk]) === String(id);
  });
  if (matches.length > 1) {
    throw apiError_('DATA_INCONSISTENT', 'ID data ' + entity + ' terduplikasi. Perbaiki data pada sheet sebelum mengubah atau menghapusnya.');
  }
  return matches[0] || null;
}

function adminUpdateEntity_(data, user) {
  const entity = String(data.entity || '');
  assertAdminEntity_(entity);
  const id = requiredString_(data.id, 'ID data', 100);
  const changes = data.record || {};
  const pk = PRIMARY_KEYS[entity];
  const writableFields = SCHEMAS[entity].filter(function (field) {
    return field !== pk && field !== 'createdAt' && field !== 'createdBy';
  });
  Object.keys(changes).forEach(function (field) {
    if (writableFields.indexOf(field) === -1) throw apiError_('VALIDATION_ERROR', 'Kolom ' + field + ' tidak boleh diubah.');
  });
  return withWriteLock_(function () {
    const current = findUniqueEntityById_(entity, id);
    if (!current) throw apiError_('NOT_FOUND', 'Data tidak ditemukan.');
    const next = Object.assign({}, current, changes);
    if (entity === 'Mapel') {
      const references = [
        ['Pengampu', 'subjectId'], ['Nilai', 'subjectId'], ['NilaiAsesmen', 'subjectId'],
        ['TujuanPembelajaran', 'subjectId'], ['CapaianTP', 'subjectId'],
        ['TemplateCP', 'subjectId'], ['KelompokMapelPilihan', 'subjectId']
      ];
      const usedIn = references.filter(function (reference) {
        return getRows_(reference[0]).some(function (row) {
          return String(row[reference[1]]) === String(id);
        });
      }).map(function (reference) { return reference[0]; });
      if (toBoolean_(current.isActive) && !toBoolean_(next.isActive) && usedIn.length) {
        throw apiError_('CONFLICT', 'Mata pelajaran belum dapat dinonaktifkan karena masih digunakan pada: ' + usedIn.join(', ') + '. Pertahankan mapel agar penugasan dan riwayat rapor tetap utuh.');
      }
      if (String(current.subjectGroup) !== String(next.subjectGroup) && usedIn.length) {
        throw apiError_('CONFLICT', 'Kelompok mata pelajaran tidak dapat diubah karena mapel sudah memiliki penugasan atau riwayat akademik pada: ' + usedIn.join(', ') + '. Buat mapel baru jika pengelompokannya memang berbeda.');
      }
    }
    if (entity === 'Jurusan' && toBoolean_(current.isActive) && !toBoolean_(next.isActive)) {
      const activeClasses = getRows_('Kelas').filter(function (classRecord) {
        return String(classRecord.jurusanId) === String(id) && toBoolean_(classRecord.isActive);
      });
      if (activeClasses.length) {
        throw apiError_('CONFLICT', 'Jurusan belum dapat dinonaktifkan karena masih digunakan oleh ' + activeClasses.length + ' kelas aktif. Nonaktifkan atau pindahkan kelas terkait terlebih dahulu.');
      }
    }
    if (entity === 'Kelas' && toBoolean_(current.isActive) && !toBoolean_(next.isActive)) {
      const activeStudents = getRows_('Siswa').filter(function (student) {
        return String(student.classId) === String(id) && toBoolean_(student.isActive);
      });
      if (activeStudents.length) {
        throw apiError_('CONFLICT', 'Kelas belum dapat dinonaktifkan karena masih memiliki ' + activeStudents.length + ' siswa aktif. Pindahkan atau nonaktifkan data siswa terlebih dahulu agar akses wali kelas dan penugasan tidak terputus.');
      }
    }
    if (entity === 'Kelas') {
      const structuralFields = ['tingkat', 'academicYear', 'jurusanId'];
      const structureChanged = structuralFields.some(function (field) {
        return String(current[field] || '') !== String(next[field] || '');
      });
      if (structureChanged) {
        const linkedSheets = ['Siswa', 'Pengampu', 'Nilai', 'NilaiAsesmen', 'TujuanPembelajaran', 'CapaianTP', 'Absensi', 'Ekskul', 'P5', 'CatatanWali'];
        const usedIn = linkedSheets.filter(function (sheetName) {
          return getRows_(sheetName).some(function (row) { return String(row.classId) === String(id); });
        });
        if (usedIn.length) {
          throw apiError_('CONFLICT', 'Tingkat, tahun ajaran, atau jurusan kelas tidak dapat diubah karena kelas sudah terhubung dengan data pada: ' + usedIn.join(', ') + '. Buat kelas baru untuk konteks akademik yang berbeda agar riwayat rapor tetap utuh.');
        }
      }
    }
    if (entity === 'Siswa' && String(current.classId) !== String(next.classId)) {
      assertStudentClassChangeSafe_(id);
    }
    if (entity === 'Pengampu') {
      const assignmentScopeChanged = ['teacherId', 'classId', 'subjectId', 'academicYear', 'semester'].some(function (field) {
        return String(current[field] || '') !== String(next[field] || '');
      });
      if (assignmentScopeChanged) {
        const assignmentGroup = findUniqueEntityById_('KelompokMapelPilihan', current.classId);
        const belongsToAssignment = function (row) {
          const samePeriodAndSubject = String(row.subjectId) === String(current.subjectId) &&
            String(row.academicYear) === String(current.academicYear) &&
            String(row.semester) === String(current.semester);
          if (!samePeriodAndSubject) return false;
          if (String(row.classId) === String(current.classId) || String(row.assignmentId || '') === String(id)) return true;
          return Boolean(assignmentGroup && getRows_('PesertaMapelPilihan').some(function (participant) {
            return String(participant.groupId) === String(current.classId) &&
              String(participant.studentId) === String(row.studentId);
          }));
        };
        const relatedData = [
          ['Nilai', belongsToAssignment],
          ['NilaiAsesmen', belongsToAssignment],
          ['TujuanPembelajaran', function (row) { return String(row.assignmentId) === String(id); }],
          ['CapaianTP', function (row) { return String(row.assignmentId) === String(id); }]
        ];
        const usedIn = relatedData.filter(function (entry) {
          return getRows_(entry[0]).some(entry[1]);
        }).map(function (entry) { return entry[0]; });
        if (usedIn.length) {
          throw apiError_('CONFLICT', 'Penugasan guru tidak dapat dialihkan atau diubah karena sudah memiliki data akademik pada: ' +
            usedIn.join(', ') + '. Buat penugasan baru untuk guru pengganti agar riwayat nilai dan capaian tetap terikat pada guru asal.');
        }
      }
    }
    if (SCHEMAS[entity].indexOf('updatedAt') !== -1) next.updatedAt = nowIso_();
    normalizeEntityDefaults_(entity, next);
    validateEntityRecord_(entity, next, id);
    assertUniqueEntity_(entity, next, id);
    writeRecord_(entity, current._rowNumber, next);
    try { addLog_(user, 'UPDATE', entity, id, { fields: Object.keys(changes) }); }
    catch (auditError) { invalidateReferenceCache_(entity); rollbackSingleRecordAfterAuditFailure_(entity, pk, next, current, auditError, 'Perubahan data ' + entity); }
    delete next._rowNumber;
    return { entity: entity, record: next };
  });
}

function adminDeleteEntity_(data, user) {
  const entity = String(data.entity || '');
  assertAdminEntity_(entity);
  const id = requiredString_(data.id, 'ID data', 100);
  return withWriteLock_(function () {
    const current = findUniqueEntityById_(entity, id);
    if (!current) throw apiError_('NOT_FOUND', 'Data tidak ditemukan.');
    assertCanDeleteEntity_(entity, id);
    if (entity === 'Pengampu') assertCanDeleteAssignment_(current);
    getSheet_(entity).deleteRow(current._rowNumber);
    invalidateReferenceCache_(entity);
    try { addLog_(user, 'DELETE', entity, id, {}); }
    catch (auditError) {
      try { appendRecords_(entity, [current]); invalidateReferenceCache_(entity); }
      catch (rollbackError) { throw apiError_('SAVE_INCONSISTENT', 'Penghapusan ' + entity + ' terjadi tetapi audit log dan pemulihan gagal. Periksa data sebelum mencoba ulang.'); }
      throw apiError_('AUDIT_LOG_FAILED', 'Penghapusan ' + entity + ' dibatalkan karena audit log gagal. Data telah dipulihkan.');
    }
    return { deleted: true, entity: entity, id: id };
  });
}

function normalizeEntityDefaults_(entity, record) {
  // Normalisasi boolean secara konsisten: Boolean('false') bernilai true di JavaScript.
  // Payload dari klien/API dapat mengirim boolean sebagai string.
  if (['Jurusan', 'Kelas', 'Siswa', 'Mapel', 'TemplateCP'].indexOf(entity) !== -1) {
    record.isActive = record.isActive === undefined ? true : toBoolean_(record.isActive);
  }
  if (entity === 'Mapel') {
    record.formativeWeight = record.formativeWeight === undefined || record.formativeWeight === '' ? 40 : Number(record.formativeWeight);
    record.summativeWeight = record.summativeWeight === undefined || record.summativeWeight === '' ? 60 : Number(record.summativeWeight);
    record.subjectType = String(record.subjectGroup || '').toUpperCase() === 'PILIHAN' ? 'PILIHAN' : 'WAJIB';
  }
  if (entity === 'Pengampu') record.semester = String(record.semester || '').toUpperCase();
}

function validateEntityRecord_(entity, record, existingId) {
  if (entity === 'Jurusan') {
    requiredString_(record.code, 'Kode jurusan', 20);
    requiredString_(record.name, 'Nama jurusan', 100);
  } else if (entity === 'Kelas') {
    requiredString_(record.className, 'Nama kelas', 80);
    const classMajor = findUniqueEntityById_('Jurusan', record.jurusanId);
    if (!classMajor || !toBoolean_(classMajor.isActive)) {
      throw apiError_('VALIDATION_ERROR', 'Jurusan kelas tidak ditemukan atau sudah tidak aktif.');
    }
    if (['X', 'XI', 'XII'].indexOf(String(record.tingkat)) === -1) throw apiError_('VALIDATION_ERROR', 'Tingkat kelas harus X, XI, atau XII.');
    requiredString_(record.academicYear, 'Tahun ajaran kelas', 20);
    if (record.homeroomTeacherId && !userHasRole_(record.homeroomTeacherId, 'WALI_KELAS')) {
      throw apiError_('VALIDATION_ERROR', 'Wali kelas harus merupakan pengguna dengan role WALI_KELAS.');
    }
  } else if (entity === 'Siswa') {
    requiredString_(record.nis, 'NIS', 30);
    requiredString_(record.fullName, 'Nama siswa', 150);
    if (['L', 'P'].indexOf(String(record.gender || '').toUpperCase()) === -1) throw apiError_('VALIDATION_ERROR', 'Jenis kelamin harus L atau P.');
    const studentClass = findUniqueEntityById_('Kelas', record.classId);
    if (!studentClass || (toBoolean_(record.isActive) && !toBoolean_(studentClass.isActive))) {
      throw apiError_('VALIDATION_ERROR', 'Siswa aktif harus ditempatkan pada kelas yang masih aktif.');
    }
  } else if (entity === 'Mapel') {
    requiredString_(record.code, 'Kode mapel', 30);
    requiredString_(record.subjectName, 'Nama mapel', 150);
    if (APP.SUBJECT_GROUPS.indexOf(String(record.subjectGroup)) === -1) throw apiError_('VALIDATION_ERROR', 'Kelompok mapel tidak valid.');
    const kkm = asFiniteNumber_(record.kkm, 'KKM mata pelajaran', 0, 100);
    if (!Number.isFinite(kkm)) throw apiError_('VALIDATION_ERROR', 'KKM mata pelajaran wajib diisi.');
    const formative = asFiniteNumber_(record.formativeWeight, 'Bobot formatif', 0, 100);
    const summative = asFiniteNumber_(record.summativeWeight, 'Bobot sumatif', 0, 100);
    if (Math.abs(formative + summative - 100) > 0.001) throw apiError_('VALIDATION_ERROR', 'Bobot formatif dan sumatif harus berjumlah 100%.');
    if (record.jurusanId && !findUniqueEntityById_('Jurusan', record.jurusanId)) throw apiError_('VALIDATION_ERROR', 'Jurusan mapel tidak ditemukan.');
  } else if (entity === 'Pengampu') {
    if (!userHasRole_(record.teacherId, 'GURU_MAPEL')) throw apiError_('VALIDATION_ERROR', 'Guru pengampu harus memiliki role GURU_MAPEL.');
    const assignedSubject = findUniqueEntityById_('Mapel', record.subjectId);
    if (!assignedSubject || !toBoolean_(assignedSubject.isActive)) throw apiError_('VALIDATION_ERROR', 'Mata pelajaran tidak ditemukan atau sudah tidak aktif.');
    const assignedClass = findUniqueEntityById_('Kelas', record.classId);
    if (!assignedClass || !toBoolean_(assignedClass.isActive)) throw apiError_('VALIDATION_ERROR', 'Kelas tidak ditemukan atau sudah tidak aktif.');
    requiredString_(record.academicYear, 'Tahun ajaran pengampu', 20);
    if (APP.SEMESTERS.indexOf(String(record.semester)) === -1) throw apiError_('VALIDATION_ERROR', 'Semester pengampu tidak valid.');
  } else if (entity === 'TemplateCP') {
    if (record.subjectId && !findUniqueEntityById_('Mapel', record.subjectId)) throw apiError_('VALIDATION_ERROR', 'Mapel pada template tidak ditemukan.');
    const min = asFiniteNumber_(record.minScore, 'Nilai minimum', 0, 100);
    const max = asFiniteNumber_(record.maxScore, 'Nilai maksimum', 0, 100);
    if (min > max) throw apiError_('VALIDATION_ERROR', 'Nilai minimum tidak boleh lebih besar dari maksimum.');
    requiredString_(record.description, 'Deskripsi capaian', 1000);
    if (!record.subjectId && APP.SUBJECT_GROUPS.indexOf(String(record.subjectGroup)) === -1 && record.subjectGroup !== 'ALL') {
      throw apiError_('VALIDATION_ERROR', 'Template umum harus menggunakan ALL atau kelompok mapel yang valid.');
    }
  }
}

function assertUniqueEntity_(entity, record, existingId) {
  const fields = entity === 'Jurusan' ? ['code'] :
    entity === 'Siswa' ? ['nis'] : [];
  fields.forEach(function (field) {
    const duplicate = getRows_(entity).find(function (row) {
      return String(row[field]).toLowerCase() === String(record[field]).toLowerCase() &&
        String(row[PRIMARY_KEYS[entity]]) !== String(existingId || '');
    });
    if (duplicate) throw apiError_('DUPLICATE', field + ' sudah digunakan.');
  });
  if (entity === 'Mapel') {
    const duplicateSubject = getRows_('Mapel').find(function (row) {
      return String(row.code || '').toLowerCase() === String(record.code || '').toLowerCase() &&
        String(row.jurusanId || '') === String(record.jurusanId || '') &&
        String(row[PRIMARY_KEYS[entity]]) !== String(existingId || '');
    });
    if (duplicateSubject) throw apiError_('DUPLICATE', 'Kode mapel sudah digunakan pada jurusan tersebut.');
  }
  if (entity === 'Pengampu') {
    const duplicateAssignment = getRows_('Pengampu').find(function (row) {
      return String(row.subjectId) === String(record.subjectId) && String(row.classId) === String(record.classId) &&
        String(row.academicYear) === String(record.academicYear) && String(row.semester) === String(record.semester) &&
        String(row.assignmentId) !== String(existingId || '');
    });
    if (duplicateAssignment) throw apiError_('DUPLICATE', 'Penugasan guru, mapel, kelas, tahun ajaran, dan semester sudah ada.');
  }
}

/**
 * Mencegah perpindahan kelas melalui edit CRUD biasa bila siswa sudah memiliki
 * data akademik/rapor. Perpindahan resmi memerlukan riwayat penempatan dan
 * pemetaan wali kelas per periode; jangan sampai histori lama kehilangan konteks.
 */
function assertStudentClassChangeSafe_(studentId) {
  const dependentSheets = [
    'Nilai', 'NilaiAsesmen', 'CapaianTP', 'Absensi',
    'Ekskul', 'P5', 'CatatanWali', 'PesertaMapelPilihan'
  ];
  const usedIn = dependentSheets.filter(function (sheetName) {
    return getRows_(sheetName).some(function (row) {
      return String(row.studentId) === String(studentId);
    });
  });
  if (usedIn.length) {
    throw apiError_(
      'STUDENT_TRANSFER_REQUIRES_HISTORY',
      'Perpindahan kelas belum dapat dilakukan melalui edit data siswa karena siswa sudah memiliki riwayat pada: ' +
        usedIn.join(', ') +
        '. Fitur perpindahan resmi harus mencatat kelas asal, kelas tujuan, dan periode efektif agar rapor lama tetap utuh.'
    );
  }
}

function assertCanDeleteAssignment_(assignment) {
  const assignmentId = String(assignment.assignmentId);
  const classId = String(assignment.classId);
  const subjectId = String(assignment.subjectId);
  const academicYear = String(assignment.academicYear);
  const semester = String(assignment.semester);
  const group = findUniqueEntityById_('KelompokMapelPilihan', classId);
  const memberIds = group ? getRows_('PesertaMapelPilihan').filter(function (row) {
    return String(row.groupId) === classId;
  }).map(function (row) { return String(row.studentId); }) : [];
  const gradeMatches = function (row) {
    if (String(row.assignmentId || '') === assignmentId) return true;
    if (String(row.subjectId) !== subjectId || String(row.academicYear) !== academicYear ||
        String(row.semester) !== semester) return false;
    if (String(row.classId) === classId) return true;
    return Boolean(group && memberIds.indexOf(String(row.studentId)) !== -1);
  };
  const references = [
    ['Nilai', gradeMatches],
    ['NilaiAsesmen', gradeMatches],
    ['TujuanPembelajaran', function (row) {
      return String(row.assignmentId || '') === assignmentId || String(row.classId || '') === classId &&
        String(row.subjectId) === subjectId && String(row.academicYear) === academicYear &&
        String(row.semester) === semester;
    }],
    ['CapaianTP', function (row) {
      return String(row.assignmentId || '') === assignmentId || String(row.classId || '') === classId &&
        String(row.subjectId) === subjectId && String(row.academicYear) === academicYear &&
        String(row.semester) === semester;
    }]
  ];
  const usedIn = references.filter(function (entry) {
    return getRows_(entry[0]).some(entry[1]);
  }).map(function (entry) { return entry[0]; });
  if (usedIn.length) {
    throw apiError_('CONFLICT', 'Penugasan tidak dapat dihapus karena masih memiliki data pada: ' +
      usedIn.join(', ') + '. Pertahankan penugasan agar nilai dan capaian kompetensi tetap terhubung.');
  }
}

function assertCanDeleteEntity_(entity, id) {
  const references = {
    Jurusan: [['Kelas', 'jurusanId'], ['Mapel', 'jurusanId']],
    Kelas: [['Siswa', 'classId'], ['Pengampu', 'classId'], ['Nilai', 'classId'], ['NilaiAsesmen', 'classId'], ['TujuanPembelajaran', 'classId'], ['CapaianTP', 'classId'], ['Absensi', 'classId'], ['Ekskul', 'classId'], ['P5', 'classId'], ['CatatanWali', 'classId']],
    Siswa: [['Nilai', 'studentId'], ['NilaiAsesmen', 'studentId'], ['CapaianTP', 'studentId'], ['Absensi', 'studentId'], ['Ekskul', 'studentId'], ['P5', 'studentId'], ['CatatanWali', 'studentId'], ['PesertaMapelPilihan', 'studentId']],
    Mapel: [['Pengampu', 'subjectId'], ['Nilai', 'subjectId'], ['NilaiAsesmen', 'subjectId'], ['TujuanPembelajaran', 'subjectId'], ['CapaianTP', 'subjectId'], ['TemplateCP', 'subjectId'], ['KelompokMapelPilihan', 'subjectId']]
  }[entity] || [];
  references.forEach(function (reference) {
    const inUse = getRows_(reference[0]).some(function (row) { return String(row[reference[1]]) === String(id); });
    if (inUse) throw apiError_('CONFLICT', 'Data masih digunakan pada sheet ' + reference[0] + '.');
  });
}

function userHasRole_(userId, role) {
  const user = findUniqueUserByField_('userId', userId);
  return Boolean(user && toBoolean_(user.isActive) && normalizeRoleList_(user.roles).indexOf(normalizeRoleCode_(role)) !== -1);
}

/* Impor siswa batch                                                           */

function importStudents_(data, actor) {
  if (!Array.isArray(data.rows) || !data.rows.length || data.rows.length > 1000) {
    throw apiError_('VALIDATION_ERROR', 'rows harus berisi 1 sampai 1000 data siswa.');
  }
  return withWriteLock_(function () {
    const now = nowIso_();
    const seenNis = Object.create(null);
    const activeClasses = getRows_('Kelas').filter(function (item) {
      return toBoolean_(item.isActive);
    });
    const existingNis = Object.create(null);
    getRows_('Siswa').forEach(function (student) {
      existingNis[String(student.nis || '').trim().toLowerCase()] = true;
    });

    const records = data.rows.map(function (row, index) {
      let classId = String(row.classId || data.classId || '').trim();
      const className = String(row.kelas || row.className || '').trim();
      if (!classId && className) {
        const matches = activeClasses.filter(function (item) {
          return String(item.className || '').trim().toLowerCase() === className.toLowerCase();
        });
        if (matches.length === 0) {
          throw apiError_('VALIDATION_ERROR', 'Kelas "' + className + '" pada baris ' + (index + 2) + ' tidak ditemukan atau tidak aktif. Periksa nama kelas pada menu Data Kelas.');
        }
        if (matches.length > 1) {
          throw apiError_('VALIDATION_ERROR', 'Nama kelas "' + className + '" pada baris ' + (index + 2) + ' tidak unik. Gunakan ID kelas agar tidak ambigu.');
        }
        classId = String(matches[0].classId);
      }
      if (!classId) {
        throw apiError_('VALIDATION_ERROR', 'Kolom kelas wajib diisi pada baris ' + (index + 2) + '.');
      }
      const selectedClass = activeClasses.find(function (item) {
        return String(item.classId) === classId;
      });
      if (!selectedClass) {
        throw apiError_('VALIDATION_ERROR', 'Kelas pada baris ' + (index + 2) + ' tidak ditemukan atau tidak aktif.');
      }

      const record = {
        studentId: makeId_(), nis: requiredString_(row.nis, 'NIS baris ' + (index + 1), 30),
        nisn: String(row.nisn || ''), fullName: requiredString_(row.fullName, 'Nama siswa baris ' + (index + 1), 150),
        gender: String(row.gender || '').toUpperCase(), birthPlace: String(row.birthPlace || ''),
        birthDate: String(row.birthDate || ''), address: String(row.address || ''), classId: classId,
        enrollmentYear: String(row.enrollmentYear || ''), isActive: true, createdAt: now, updatedAt: now
      };
      validateEntityRecord_('Siswa', record, null);
      const nisKey = record.nis.trim().toLowerCase();
      if (seenNis[nisKey] || existingNis[nisKey]) {
        throw apiError_('DUPLICATE', 'NIS duplikat ditemukan pada impor: ' + record.nis);
      }
      seenNis[nisKey] = true;
      return record;
    });
    appendRecords_('Siswa', records);
    try { addLog_(actor, 'IMPORT_CSV', 'Siswa', '', { count: records.length }); }
    catch (auditError) {
      try {
        records.forEach(function (record) {
          const inserted = findById_('Siswa', record.studentId);
          if (inserted) deleteRecord_('Siswa', inserted._rowNumber);
        });
        invalidateReferenceCache_('Siswa');
      } catch (rollbackError) {
        throw apiError_('SAVE_INCONSISTENT', 'Impor siswa tersimpan tetapi audit log dan pemulihan gagal. Periksa data impor sebelum mencoba ulang.');
      }
      throw apiError_('AUDIT_LOG_FAILED', 'Impor siswa dibatalkan karena audit log gagal. Data impor telah dipulihkan.');
    }
    return { imported: records.length };
  });
}

/* Guru mata pelajaran: penugasan, nilai, deskripsi, finalisasi                 */

function listElectiveGroups_() {
  const groups = getRows_('KelompokMapelPilihan').map(function (group) {
    const subject = findByIdCached_('Mapel', group.subjectId);
    const teacher = findById_('Users', group.teacherId);
    const participants = getRows_('PesertaMapelPilihan').filter(function (row) { return String(row.groupId) === String(group.groupId); });
    return Object.assign({}, group, {
      subjectName: subject ? subject.subjectName : '',
      subjectCode: subject ? subject.code : '',
      teacherName: teacher ? teacher.fullName : '',
      studentIds: participants.map(function (row) { return String(row.studentId); }),
      studentCount: participants.length
    });
  });
  return { groups: groups };
}

function saveElectiveGroup_(data, user) {
  const groupName = requiredString_(data.groupName, 'Nama kelompok', 120);
  const subjectId = requiredString_(data.subjectId, 'Mata pelajaran', 100);
  const teacherId = requiredString_(data.teacherId, 'Guru pengampu', 100);
  const academicYear = requiredString_(data.academicYear, 'Tahun ajaran', 20);
  const semester = String(data.semester || '').toUpperCase();
  if (['GANJIL', 'GENAP'].indexOf(semester) === -1) throw apiError_('VALIDATION_ERROR', 'Semester harus Ganjil atau Genap.');
  const electiveSubject = findUniqueEntityById_('Mapel', subjectId);
  if (!electiveSubject || !toBoolean_(electiveSubject.isActive)) throw apiError_('NOT_FOUND', 'Mata pelajaran tidak ditemukan atau tidak aktif.');
  if (String(electiveSubject.subjectType || 'WAJIB').toUpperCase() !== 'PILIHAN') throw apiError_('VALIDATION_ERROR', 'Kelompok hanya dapat dibuat untuk mata pelajaran yang berjenis Pilihan.');
  const teacher = findUniqueUserByField_('userId', teacherId);
  if (!teacher || !toBoolean_(teacher.isActive) || parseJsonArray_(teacher.roles).indexOf('GURU_MAPEL') === -1) throw apiError_('VALIDATION_ERROR', 'Pilih akun guru mata pelajaran yang aktif.');
  const ids = Array.isArray(data.studentIds) ? data.studentIds.map(function (id) { return String(id || '').trim(); }) : [];
  if (!ids.length || ids.length > 1000) throw apiError_('VALIDATION_ERROR', 'Pilih minimal satu siswa (maksimal 1000).');
  const unique = Object.create(null);
  const students = ids.map(function (id) {
    if (!id) throw apiError_('VALIDATION_ERROR', 'ID siswa tidak boleh kosong.');
    if (unique[id]) throw apiError_('DUPLICATE', 'Siswa terpilih lebih dari satu kali.');
    unique[id] = true;
    const student = findUniqueEntityById_('Siswa', id);
    if (!student || !toBoolean_(student.isActive)) throw apiError_('VALIDATION_ERROR', 'Ada siswa yang tidak ditemukan atau tidak aktif.');
    const studentClass = findUniqueEntityById_('Kelas', student.classId);
    if (!studentClass || !toBoolean_(studentClass.isActive)) {
      throw apiError_('VALIDATION_ERROR', 'Siswa ' + String(student.fullName || id) + ' belum memiliki kelas aktif. Perbaiki penempatan kelasnya sebelum memasukkan ke kelompok mapel pilihan.');
    }
    return student;
  });
  return withWriteLock_(function () {
    // Validasi ulang semua referensi setelah memperoleh lock. Data yang lolos
    // pemeriksaan awal bisa berubah ketika permintaan menunggu lock.
    const lockedSubject = findUniqueEntityById_('Mapel', subjectId);
    if (!lockedSubject || !toBoolean_(lockedSubject.isActive) ||
        String(lockedSubject.subjectType || 'WAJIB').toUpperCase() !== 'PILIHAN') {
      throw apiError_('CONFLICT', 'Mata pelajaran berubah atau tidak lagi aktif/berjenis Pilihan. Muat ulang data.');
    }
    const lockedTeacherMatches = getRows_('Users').filter(function (row) {
      return String(row.userId) === teacherId;
    });
    if (lockedTeacherMatches.length > 1) throw apiError_('DATA_INCONSISTENT', 'ID guru terduplikasi pada sheet Users.');
    const lockedTeacher = lockedTeacherMatches[0] || null;
    if (!lockedTeacher || !toBoolean_(lockedTeacher.isActive) ||
        parseJsonArray_(lockedTeacher.roles).indexOf('GURU_MAPEL') === -1) {
      throw apiError_('CONFLICT', 'Akun guru berubah atau tidak lagi aktif sebagai guru mata pelajaran.');
    }
    const lockedStudents = ids.map(function (id) {
      const student = findUniqueEntityById_('Siswa', id);
      if (!student || !toBoolean_(student.isActive)) {
        throw apiError_('CONFLICT', 'Ada siswa yang berubah status atau tidak lagi aktif. Muat ulang daftar siswa.');
      }
      const studentClass = findUniqueEntityById_('Kelas', student.classId);
      if (!studentClass || !toBoolean_(studentClass.isActive)) {
        throw apiError_('CONFLICT', 'Kelas siswa ' + String(student.fullName || id) + ' tidak lagi aktif.');
      }
      return student;
    });
    const groupId = String(data.groupId || makeId_());
    const current = findUniqueEntityById_('KelompokMapelPilihan', groupId);
    if (current && (String(current.subjectId) !== subjectId || String(current.academicYear) !== academicYear || String(current.semester) !== semester)) {
      throw apiError_('CONFLICT', 'Mapel atau periode kelompok yang sudah dibuat tidak dapat diganti. Buat kelompok baru.');
    }
    const duplicateGroup = getRows_('KelompokMapelPilihan').find(function (row) {
      return String(row.groupId) !== groupId && String(row.subjectId) === subjectId &&
        String(row.groupName).toLowerCase() === groupName.toLowerCase() &&
        String(row.academicYear) === academicYear && String(row.semester) === semester;
    });
    if (duplicateGroup) throw apiError_('DUPLICATE', 'Nama kelompok tersebut sudah digunakan untuk mapel dan periode ini.');
    lockedStudents.forEach(function (student) {
      const alreadyInRegularClass = getRows_('Pengampu').some(function (assignment) {
        return String(assignment.classId) === String(student.classId) && String(assignment.subjectId) === subjectId &&
          String(assignment.academicYear) === academicYear && String(assignment.semester) === semester;
      });
      if (alreadyInRegularClass) throw apiError_('CONFLICT', student.fullName + ' sudah memiliki penugasan kelas reguler untuk mata pelajaran ini.');
      const alreadyInOtherGroup = getRows_('PesertaMapelPilihan').some(function (participant) {
        if (String(participant.studentId) !== String(student.studentId) || String(participant.groupId) === groupId) return false;
        const otherGroup = electiveGroupById_(participant.groupId);
        return otherGroup && String(otherGroup.subjectId) === subjectId && String(otherGroup.academicYear) === academicYear && String(otherGroup.semester) === semester;
      });
      if (alreadyInOtherGroup) throw apiError_('CONFLICT', student.fullName + ' sudah terdaftar pada kelompok mapel pilihan ini.');
    });
    const existingMembers = getRows_('PesertaMapelPilihan').filter(function (row) { return String(row.groupId) === groupId; }) .map(function (row) { return String(row.studentId || '').trim(); }).sort();
    const nextMembers = ids.slice().sort();
    const membershipChanged = JSON.stringify(existingMembers) !== JSON.stringify(nextMembers);
    if (current && membershipChanged) {
      const hasLearningData = getRows_('Nilai').some(function (row) {
        return existingMembers.indexOf(String(row.studentId)) !== -1 && String(row.subjectId) === subjectId &&
          String(row.academicYear) === academicYear && String(row.semester) === semester;
      }) || getRows_('NilaiAsesmen').some(function (row) {
        return existingMembers.indexOf(String(row.studentId)) !== -1 && String(row.subjectId) === subjectId &&
          String(row.academicYear) === academicYear && String(row.semester) === semester;
      }) || getRows_('TujuanPembelajaran').some(function (row) {
        return String(row.assignmentId) === String(groupId) || String(row.classId) === String(groupId);
      }) || getRows_('CapaianTP').some(function (row) {
        return String(row.assignmentId) === String(groupId) || String(row.classId) === String(groupId);
      });
      if (hasLearningData) throw apiError_('CONFLICT', 'Peserta kelompok tidak dapat diubah karena kelompok sudah memiliki data nilai atau capaian. Buat kelompok baru untuk perubahan peserta.');

      // Peserta baru juga tidak boleh membawa nilai mapel/periode yang sama dari
      // penugasan lain; kolom classId pada Nilai menyimpan kelas asal siswa,
      // bukan groupId, sehingga nilai lama berpotensi terbaca sebagai nilai kelompok baru.
      const addedMemberIds = nextMembers.filter(function (id) { return existingMembers.indexOf(id) === -1; });
      const hasPriorSubjectData = getRows_('Nilai').some(function (row) {
        return addedMemberIds.indexOf(String(row.studentId)) !== -1 &&
          String(row.subjectId) === subjectId && String(row.academicYear) === academicYear &&
          String(row.semester) === semester;
      }) || getRows_('NilaiAsesmen').some(function (row) {
        return addedMemberIds.indexOf(String(row.studentId)) !== -1 &&
          String(row.subjectId) === subjectId && String(row.academicYear) === academicYear &&
          String(row.semester) === semester;
      }) || getRows_('CapaianTP').some(function (achievement) {
        if (addedMemberIds.indexOf(String(achievement.studentId)) === -1) return false;
        const tp = findUniqueEntityById_('TujuanPembelajaran', achievement.tpId);
        return Boolean(tp && String(tp.subjectId) === subjectId &&
          String(tp.academicYear) === academicYear && String(tp.semester) === semester);
      });
      if (hasPriorSubjectData) {
        throw apiError_('CONFLICT', 'Peserta baru sudah memiliki nilai atau capaian pada mapel dan periode ini dari penugasan sebelumnya. Periksa riwayatnya sebelum memasukkan siswa ke kelompok.');
      }
    }
    // Pergantian guru disinkronkan ke seluruh kelompok mapel/periode yang sama.
    // Jika sudah ada data akademik, jangan pindahkan kepemilikan penugasan karena
    // Nilai dan TP menyimpan teacherId lama untuk menjaga jejak serta narasi rapor.
    const teacherChanged = Boolean(current && String(current.teacherId) !== teacherId);
    const relatedGroups = teacherChanged
      ? getRows_('KelompokMapelPilihan').filter(function (row) {
          return String(row.subjectId) === subjectId &&
            String(row.academicYear) === academicYear &&
            String(row.semester) === semester;
        })
      : [current || { groupId: groupId }];
    const relatedGroupIds = relatedGroups.map(function (row) { return String(row.groupId || '').trim(); });
    if (relatedGroupIds.some(function (id) { return !id; }) ||
        new Set(relatedGroupIds).size !== relatedGroupIds.length) {
      throw apiError_('DATA_INCONSISTENT', 'ID kelompok mapel pilihan kosong atau ganda pada mapel dan periode ini. Periksa data sebelum mengubah penugasan guru.');
    }
    if (teacherChanged) {
      const relatedGroupIds = relatedGroups.map(function (row) { return String(row.groupId); });
      const relatedMemberIds = getRows_('PesertaMapelPilihan').filter(function (row) {
        return relatedGroupIds.indexOf(String(row.groupId)) !== -1;
      }).map(function (row) { return String(row.studentId); });
      const hasAcademicData = getRows_('Nilai').some(function (row) {
        return relatedMemberIds.indexOf(String(row.studentId)) !== -1 &&
          String(row.subjectId) === subjectId && String(row.academicYear) === academicYear &&
          String(row.semester) === semester;
      }) || getRows_('NilaiAsesmen').some(function (row) {
        return relatedMemberIds.indexOf(String(row.studentId)) !== -1 &&
          String(row.subjectId) === subjectId && String(row.academicYear) === academicYear &&
          String(row.semester) === semester;
      }) || getRows_('TujuanPembelajaran').some(function (row) {
        return relatedGroupIds.indexOf(String(row.classId)) !== -1 ||
          relatedGroupIds.indexOf(String(row.assignmentId)) !== -1;
      }) || getRows_('CapaianTP').some(function (row) {
        return relatedGroupIds.indexOf(String(row.classId)) !== -1 ||
          relatedGroupIds.indexOf(String(row.assignmentId)) !== -1;
      });
      if (hasAcademicData) {
        throw apiError_('CONFLICT', 'Guru mapel pilihan tidak dapat diganti karena sudah ada nilai atau capaian TP pada kelompok mapel dan periode ini. Pertahankan guru lama agar riwayat penilaian dan rapor tetap utuh.');
      }
    }

    const relatedGroupIdsForRollback = relatedGroups.map(function (row) { return String(row.groupId); });
    const previousGroup = current ? Object.assign({}, current) : null;
    const previousRelatedGroups = relatedGroups.filter(function (row) { return String(row.groupId) !== groupId; }).map(function (row) { return Object.assign({}, row); });
    const previousAssignments = getRows_('Pengampu').filter(function (row) {
      return relatedGroupIdsForRollback.indexOf(String(row.classId)) !== -1 &&
        String(row.subjectId) === subjectId && String(row.academicYear) === academicYear && String(row.semester) === semester;
    }).map(function (row) { return Object.assign({}, row); });
    const previousParticipants = getRows_('PesertaMapelPilihan').filter(function (row) { return String(row.groupId) === groupId; }).map(function (row) { return Object.assign({}, row); });
    const assignmentSnapshotIds = Object.create(null);
    previousAssignments.forEach(function (row) {
      const id = String(row.assignmentId || '').trim();
      if (!id || assignmentSnapshotIds[id]) {
        throw apiError_('DATA_INCONSISTENT', 'ID penugasan kosong atau terduplikasi pada data yang akan diubah. Perbaiki sheet Pengampu sebelum menyimpan kelompok.');
      }
      assignmentSnapshotIds[id] = true;
    });
    const participantSnapshotIds = Object.create(null);
    const participantStudentIds = Object.create(null);
    previousParticipants.forEach(function (row) {
      const participantId = String(row.participantId || '').trim();
      const studentId = String(row.studentId || '').trim();
      if (!participantId || participantSnapshotIds[participantId] || !studentId || participantStudentIds[studentId]) {
        throw apiError_('DATA_INCONSISTENT', 'Data peserta kelompok memiliki ID kosong/duplikat atau siswa ganda. Perbaiki sheet PesertaMapelPilihan sebelum menyimpan kelompok.');
      }
      participantSnapshotIds[participantId] = true;
      participantStudentIds[studentId] = true;
    });
    try {
      const now = nowIso_();
      const group = {
        groupId: groupId, groupName: groupName, subjectId: subjectId, teacherId: teacherId,
        academicYear: academicYear, semester: semester, isActive: data.isActive !== false,
        createdAt: current ? current.createdAt : now, updatedAt: now, createdBy: current ? current.createdBy : user.userId
      };
      if (current) writeRecord_('KelompokMapelPilihan', current._rowNumber, group);
      else appendRecords_('KelompokMapelPilihan', [group]);
  
      // Pengampu tetap menjadi sumber daftar tugas guru. classId khusus ini hanya dipakai sebagai kunci kelompok;
      // kelas asli siswa tetap tersimpan pada Siswa dan Nilai.
      // Jika guru pada salah satu kelompok diganti, samakan guru untuk seluruh kelompok
      // mapel dan periode yang sama (misalnya kelompok XI dan XII untuk PMKR).
      relatedGroups.forEach(function (relatedGroup) {
        // Kelompok yang sedang diedit sudah ditulis menggunakan objek `group` di atas.
        // Jangan tulis ulang dari snapshot `relatedGroup` yang masih berisi nilai lama,
        // karena itu dapat membatalkan perubahan nama/status kelompok saat guru diganti.
        if (String(relatedGroup.groupId) !== groupId && String(relatedGroup.teacherId) !== teacherId) {
          writeRecord_('KelompokMapelPilihan', relatedGroup._rowNumber, Object.assign({}, relatedGroup, {
            teacherId: teacherId,
            updatedAt: now
          }));
        }
        const assignments = getRows_('Pengampu').filter(function (row) {
          return String(row.classId) === String(relatedGroup.groupId) &&
            String(row.subjectId) === subjectId &&
            String(row.academicYear) === academicYear &&
            String(row.semester) === semester;
        });
        if (assignments.length > 1) {
          throw apiError_('DATA_INCONSISTENT', 'Penugasan kelompok mapel pilihan terduplikasi. Periksa sheet Pengampu sebelum menyimpan kelompok.');
        }
        const assignment = assignments[0] || null;
        if (assignment) {
          if (String(assignment.teacherId) !== teacherId) {
            writeRecord_('Pengampu', assignment._rowNumber, Object.assign({}, assignment, { teacherId: teacherId }));
          }
        } else {
          appendRecords_('Pengampu', [{
            assignmentId: makeId_(), teacherId: teacherId, subjectId: subjectId,
            classId: relatedGroup.groupId, academicYear: academicYear, semester: semester,
            createdAt: now, createdBy: user.userId
          }]);
        }
      });
  
      getRows_('PesertaMapelPilihan').filter(function (row) { return String(row.groupId) === groupId; }).sort(function (a, b) { return b._rowNumber - a._rowNumber; }).forEach(function (row) {
        deleteRecord_('PesertaMapelPilihan', row._rowNumber);
      });
      appendRecords_('PesertaMapelPilihan', lockedStudents.map(function (student) {
        return { participantId: makeId_(), groupId: groupId, studentId: student.studentId, createdAt: now, createdBy: user.userId };
      }));
      addLog_(user, current ? 'UPDATE_ELECTIVE_GROUP' : 'CREATE_ELECTIVE_GROUP', 'KelompokMapelPilihan', groupId, { studentCount: lockedStudents.length, subjectId: subjectId });
      return { group: Object.assign({}, group, { studentIds: ids, studentCount: lockedStudents.length }) };
    } catch (saveError) {
      const rollbackErrors = [];
      const noteRollbackError = function (error) { rollbackErrors.push(error && error.message ? error.message : String(error)); };
      try {
        const savedGroup = findUniqueEntityById_('KelompokMapelPilihan', groupId);
        if (previousGroup) {
          if (savedGroup) writeRecord_('KelompokMapelPilihan', savedGroup._rowNumber, previousGroup);
          else { const restored = Object.assign({}, previousGroup); delete restored._rowNumber; appendRecords_('KelompokMapelPilihan', [restored]); }
        } else if (savedGroup) deleteRecord_('KelompokMapelPilihan', savedGroup._rowNumber);
      } catch (error) { noteRollbackError(error); }
      previousRelatedGroups.forEach(function (snapshot) {
        try {
          const saved = findUniqueEntityById_('KelompokMapelPilihan', snapshot.groupId);
          if (saved) writeRecord_('KelompokMapelPilihan', saved._rowNumber, snapshot);
          else { const restored = Object.assign({}, snapshot); delete restored._rowNumber; appendRecords_('KelompokMapelPilihan', [restored]); }
        } catch (error) { noteRollbackError(error); }
      });
      // Hapus hanya baris baru, satu per satu, lalu pulihkan snapshot berdasarkan ID.
      // Setiap pemulihan berdiri sendiri agar satu kegagalan tidak melewati baris lain.
      const restoreSnapshots = function (sheetName, primaryKey, snapshots, isCurrentRow) {
        const snapshotIds = Object.create(null);
        snapshots.forEach(function (row) { snapshotIds[String(row[primaryKey])] = true; });
        getRows_(sheetName).filter(isCurrentRow).sort(function (a, b) { return b._rowNumber - a._rowNumber; })
          .forEach(function (row) {
            if (snapshotIds[String(row[primaryKey])]) return;
            try { deleteRecord_(sheetName, row._rowNumber); }
            catch (error) { noteRollbackError(error); }
          });
        snapshots.forEach(function (snapshot) {
          try {
            const saved = findUniqueEntityById_(sheetName, snapshot[primaryKey]);
            if (saved) writeRecord_(sheetName, saved._rowNumber, snapshot);
            else {
              const restored = Object.assign({}, snapshot);
              delete restored._rowNumber;
              appendRecords_(sheetName, [restored]);
            }
          } catch (error) { noteRollbackError(error); }
        });
      };
      restoreSnapshots('Pengampu', 'assignmentId', previousAssignments, function (row) {
        return relatedGroupIdsForRollback.indexOf(String(row.classId)) !== -1 &&
          String(row.subjectId) === subjectId && String(row.academicYear) === academicYear && String(row.semester) === semester;
      });
      restoreSnapshots('PesertaMapelPilihan', 'participantId', previousParticipants, function (row) {
        return String(row.groupId) === groupId;
      });
      if (rollbackErrors.length) throw apiError_('SAVE_INCONSISTENT', 'Penyimpanan kelompok mapel pilihan gagal dan pemulihan tidak tuntas. Periksa kelompok, penugasan, dan pesertanya sebelum mencoba ulang. Detail: ' +
        (saveError && saveError.message ? saveError.message : String(saveError)) + ' / Pemulihan: ' + rollbackErrors.join('; '));
      throw apiError_('SAVE_FAILED', 'Penyimpanan kelompok mapel pilihan dibatalkan. Data sebelumnya telah dipulihkan. Detail: ' +
        (saveError && saveError.message ? saveError.message : String(saveError)));
    }
  });
}
function deleteElectiveGroup_(data, user) {
  const groupId = requiredString_(data.groupId, 'ID kelompok', 100);
  return withWriteLock_(function () {
    const group = findById_('KelompokMapelPilihan', groupId);
    if (!group) throw apiError_('NOT_FOUND', 'Kelompok mapel pilihan tidak ditemukan.');
    const participants = getRows_('PesertaMapelPilihan').filter(function (row) { return String(row.groupId) === groupId; });
    const assignments = getRows_('Pengampu').filter(function (row) { return String(row.classId) === groupId; });
    const memberIds = participants.map(function (row) { return String(row.studentId); });
    const groupAssignmentIds = assignments.map(function (row) { return String(row.assignmentId); });
    const used = getRows_('Nilai').some(function (row) {
      return memberIds.indexOf(String(row.studentId)) !== -1 && String(row.subjectId) === String(group.subjectId) &&
        String(row.academicYear) === String(group.academicYear) && String(row.semester) === String(group.semester);
    }) || getRows_('NilaiAsesmen').some(function (row) {
      return memberIds.indexOf(String(row.studentId)) !== -1 && String(row.subjectId) === String(group.subjectId) &&
        String(row.academicYear) === String(group.academicYear) && String(row.semester) === String(group.semester);
    }) || getRows_('TujuanPembelajaran').some(function (row) {
      return String(row.classId) === groupId || groupAssignmentIds.indexOf(String(row.assignmentId)) !== -1;
    }) || getRows_('CapaianTP').some(function (row) {
      return String(row.classId) === groupId || groupAssignmentIds.indexOf(String(row.assignmentId)) !== -1;
    });
    if (used) throw apiError_('CONFLICT', 'Kelompok sudah memiliki data penilaian atau capaian kompetensi. Nonaktifkan kelompok, jangan hapus.');

    const deletedParticipants = [];
    const deletedAssignments = [];
    let groupDeleted = false;
    try {
      participants.slice().sort(function (a, b) { return b._rowNumber - a._rowNumber; }).forEach(function (row) {
        deleteRecord_('PesertaMapelPilihan', row._rowNumber);
        deletedParticipants.push(row);
      });
      assignments.slice().sort(function (a, b) { return b._rowNumber - a._rowNumber; }).forEach(function (row) {
        deleteRecord_('Pengampu', row._rowNumber);
        deletedAssignments.push(row);
      });
      deleteRecord_('KelompokMapelPilihan', group._rowNumber);
      groupDeleted = true;
      addLog_(user, 'DELETE_ELECTIVE_GROUP', 'KelompokMapelPilihan', groupId, {});
    } catch (deleteError) {
      const rollbackErrors = [];
      const noteRollbackError = function (error) {
        rollbackErrors.push(error && error.message ? error.message : String(error));
      };
      // Pulihkan setiap entitas secara terpisah. Kegagalan satu sheet tidak
      // boleh menghentikan pemulihan penugasan atau peserta pada sheet lain.
      if (groupDeleted) {
        try {
          const savedGroup = findById_('KelompokMapelPilihan', groupId);
          if (!savedGroup) {
            const restoredGroup = Object.assign({}, group);
            delete restoredGroup._rowNumber;
            appendRecords_('KelompokMapelPilihan', [restoredGroup]);
          }
        } catch (error) { noteRollbackError(error); }
      }
      deletedAssignments.forEach(function (snapshot) {
        try {
          const saved = findById_('Pengampu', snapshot.assignmentId);
          if (!saved) {
            const restored = Object.assign({}, snapshot);
            delete restored._rowNumber;
            appendRecords_('Pengampu', [restored]);
          }
        } catch (error) { noteRollbackError(error); }
      });
      deletedParticipants.forEach(function (snapshot) {
        try {
          const saved = findById_('PesertaMapelPilihan', snapshot.participantId);
          if (!saved) {
            const restored = Object.assign({}, snapshot);
            delete restored._rowNumber;
            appendRecords_('PesertaMapelPilihan', [restored]);
          }
        } catch (error) { noteRollbackError(error); }
      });
      if (rollbackErrors.length) {
        throw apiError_('SAVE_INCONSISTENT', 'Penghapusan kelompok gagal dan sebagian pemulihan data tidak tuntas. Jangan ulangi penghapusan; periksa kelompok, peserta, dan penugasannya. Detail: ' +
          (deleteError && deleteError.message ? deleteError.message : String(deleteError)) + ' / Pemulihan: ' + rollbackErrors.join('; '));
      }
      throw apiError_('DELETE_FAILED', 'Penghapusan kelompok dibatalkan. Data yang sempat terhapus telah dipulihkan. Detail: ' +
        (deleteError && deleteError.message ? deleteError.message : String(deleteError)));
    }
    return { deleted: true };
  });
}

function getTeacherAssignments_(data, user) {
  const term = getActiveTerm_(data);
  const allAssignments = getReferenceRows_('Pengampu');
  const assignmentIdCounts = Object.create(null);
  allAssignments.forEach(function (row) {
    const id = String(row.assignmentId || '').trim();
    if (id) assignmentIdCounts[id] = (assignmentIdCounts[id] || 0) + 1;
  });
  const assignments = allAssignments.filter(function (row) {
    if (String(row.teacherId) !== String(user.userId) || String(row.academicYear) !== term.academicYear || String(row.semester) !== term.semester) return false;
    const group = electiveGroupById_(row.classId);
    if (group) {
      return String(group.teacherId) === String(row.teacherId) &&
        String(group.subjectId) === String(row.subjectId) &&
        String(group.academicYear) === String(row.academicYear) &&
        String(group.semester) === String(row.semester);
    }
    const classRecord = findByIdCached_('Kelas', row.classId);
    return Boolean(classRecord && toBoolean_(classRecord.isActive));
  });
  const assignmentIds = Object.create(null);
  const assignmentKeys = Object.create(null);
  assignments.forEach(function (row) {
    const assignmentId = String(row.assignmentId || '').trim();
    const keyParts = [row.teacherId, row.classId, row.subjectId, row.academicYear, row.semester]
      .map(function (value) { return String(value || '').trim(); });
    const naturalKey = JSON.stringify(keyParts);
    if (!assignmentId || assignmentIdCounts[assignmentId] !== 1 || assignmentIds[assignmentId] || keyParts.some(function (value) { return !value; }) || assignmentKeys[naturalKey]) {
      throw apiError_('DATA_INCONSISTENT', 'Daftar penugasan tidak dapat ditampilkan karena terdapat ID kosong/duplikat atau penugasan ganda. Periksa sheet Pengampu.');
    }
    assignmentIds[assignmentId] = true;
    assignmentKeys[naturalKey] = true;
  });
  return { term: term, locked: isSemesterLocked_(term.academicYear, term.semester), assignments: enrichAssignments_(assignments), scoreWeights: getScoreWeights_() };
}

function enrichAssignments_(assignments) {
  return assignments.map(function (assignment) {
    const group = electiveGroupById_(assignment.classId);
    const classRecord = group ? null : findByIdCached_('Kelas', assignment.classId);
    const subject = findByIdCached_('Mapel', assignment.subjectId);
    return {
      assignmentId: assignment.assignmentId,
      class: group
        ? { classId: group.groupId, className: group.groupName + ' · Kelompok pilihan', tingkat: '', isElective: true, studentCount: getRows_('PesertaMapelPilihan').filter(function (row) { return String(row.groupId) === String(group.groupId); }).length }
        : classRecord ? { classId: classRecord.classId, className: classRecord.className, tingkat: classRecord.tingkat || '', isElective: false } : null,
      subject: subject ? { subjectId: subject.subjectId, subjectName: subject.subjectName, subjectGroup: subject.subjectGroup, subjectType: subject.subjectType || 'WAJIB', formativeWeight: Number(subject.formativeWeight), summativeWeight: Number(subject.summativeWeight) } : null,
      academicYear: assignment.academicYear,
      semester: assignment.semester
    };
  });
}

function findByIdCached_(sheetName, id) {
  const key = PRIMARY_KEYS[sheetName];
  const matches = getReferenceRows_(sheetName).filter(function (row) {
    return String(row[key]) === String(id);
  });
  if (matches.length > 1) {
    throw apiError_('DATA_INCONSISTENT', 'Ditemukan ID ' + key + ' yang terduplikasi pada sheet ' + sheetName + '. Periksa data master sebelum melanjutkan.');
  }
  return matches[0] || null;
}

function electiveGroupById_(groupId) {
  const matches = getRows_('KelompokMapelPilihan').filter(function (row) {
    return String(row.groupId) === String(groupId);
  });
  if (matches.length > 1) {
    throw apiError_('DATA_INCONSISTENT', 'ID kelompok mapel pilihan terduplikasi. Periksa sheet KelompokMapelPilihan.');
  }
  const group = matches[0] || null;
  return group && toBoolean_(group.isActive) ? group : null;
}

function isElectiveParticipant_(groupId, studentId) {
  const matches = getRows_('PesertaMapelPilihan').filter(function (row) {
    return String(row.groupId) === String(groupId) && String(row.studentId) === String(studentId);
  });
  if (matches.length > 1) {
    throw apiError_('DATA_INCONSISTENT', 'Siswa tercatat lebih dari satu kali sebagai peserta kelompok mapel pilihan. Periksa sheet PesertaMapelPilihan.');
  }
  return matches.length === 1;
}

function requireTeacherAssignment_(user, classId, subjectId, term, studentId) {
  const allAssignments = getReferenceRows_('Pengampu');
  const directMatches = allAssignments.filter(function (row) {
    return String(row.teacherId) === String(user.userId) && String(row.classId) === String(classId) &&
      String(row.subjectId) === String(subjectId) && String(row.academicYear) === String(term.academicYear) &&
      String(row.semester) === String(term.semester);
  });
  if (directMatches.length > 1) {
    throw apiError_('DATA_INCONSISTENT', 'Ditemukan lebih dari satu penugasan guru untuk mapel, kelas, dan semester ini. Periksa sheet Pengampu.');
  }
  let assignment = directMatches[0] || null;
  if (!assignment && studentId) {
    const groupMatches = allAssignments.filter(function (row) {
      if (String(row.teacherId) !== String(user.userId) || String(row.subjectId) !== String(subjectId) ||
          String(row.academicYear) !== String(term.academicYear) || String(row.semester) !== String(term.semester)) return false;
      const group = electiveGroupById_(row.classId);
      return Boolean(group && String(group.teacherId) === String(row.teacherId) &&
        String(group.subjectId) === String(row.subjectId) &&
        String(group.academicYear) === String(row.academicYear) &&
        String(group.semester) === String(row.semester) && isElectiveParticipant_(row.classId, studentId));
    });
    if (groupMatches.length > 1) {
      throw apiError_('DATA_INCONSISTENT', 'Siswa tercatat pada lebih dari satu penugasan kelompok mapel pilihan yang cocok. Periksa sheet Pengampu dan PesertaMapelPilihan.');
    }
    assignment = groupMatches[0] || null;
  }
  if (!assignment) {
    throw apiError_('FORBIDDEN', 'Guru tidak ditugaskan pada mapel, kelas, atau semester tersebut.');
  }
  const assignmentFields = ['assignmentId', 'teacherId', 'classId', 'subjectId', 'academicYear', 'semester'];
  if (assignmentFields.some(function (field) { return !String(assignment[field] || '').trim(); })) {
    throw apiError_('DATA_INCONSISTENT', 'Data penugasan memiliki ID atau referensi wajib yang kosong. Periksa sheet Pengampu.');
  }
  const normalizedAssignmentId = String(assignment.assignmentId).trim();
  const duplicateAssignmentId = allAssignments.filter(function (row) {
    return String(row.assignmentId || '').trim() === normalizedAssignmentId;
  });
  if (duplicateAssignmentId.length > 1) {
    throw apiError_('DATA_INCONSISTENT', 'ID penugasan ditemukan lebih dari satu kali. Periksa sheet Pengampu.');
  }
  const group = electiveGroupById_(assignment.classId);
  if (!group) {
    const classRecord = findByIdCached_('Kelas', assignment.classId);
    if (!classRecord || !toBoolean_(classRecord.isActive)) {
      throw apiError_('FORBIDDEN', 'Penugasan mengarah ke kelas atau kelompok yang tidak aktif.');
    }
  } else if (String(group.teacherId) !== String(assignment.teacherId) ||
      String(group.subjectId) !== String(assignment.subjectId) ||
      String(group.academicYear) !== String(assignment.academicYear) ||
      String(group.semester) !== String(assignment.semester)) {
    throw apiError_('FORBIDDEN', 'Data penugasan tidak sesuai dengan kelompok mapel pilihan. Hubungi administrator.');
  }
  if (group && studentId && !isElectiveParticipant_(group.groupId, studentId)) {
    throw apiError_('FORBIDDEN', 'Siswa bukan peserta kelompok mapel pilihan ini.');
  }
  return assignment;
}
/**
 * TP terikat pada satu penugasan: guru + mapel + kelas/kelompok + tahun ajaran + semester.
 * Dengan demikian TP mapel/tingkat berbeda tidak pernah tercampur.
 */
function getTeacherTpAssignment_(data, user) {
  const term = getActiveTerm_(data);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const subjectId = requiredString_(data.subjectId, 'ID mata pelajaran', 100);
  const assignment = requireTeacherAssignment_(user, classId, subjectId, term);
  return { term: term, assignment: assignment, classId: String(assignment.classId), subjectId: subjectId };
}

function getTeacherTpList_(data, user) {
  const context = getTeacherTpAssignment_(data, user);
  const tps = getRows_('TujuanPembelajaran').filter(function (tp) {
    return String(tp.assignmentId || '').trim() === String(context.assignment.assignmentId || '').trim() &&
      String(tp.teacherId || '').trim() === String(user.userId || '').trim() && toBoolean_(tp.isActive);
  }).sort(function (a, b) { return Number(a.sequence) - Number(b.sequence); }).map(function (tp) {
    const copy = Object.assign({}, tp); delete copy._rowNumber; return copy;
  });
  const tpIds = Object.create(null);
  tps.forEach(function (tp) {
    const id = String(tp.tpId || '').trim();
    if (!id || tpIds[id]) {
      throw apiError_('DATA_INCONSISTENT', 'Daftar TP tidak dapat ditampilkan karena ID TP kosong atau terduplikasi pada penugasan ini. Periksa sheet TujuanPembelajaran.');
    }
    tpIds[id] = true;
  });
  const achievements = getRows_('CapaianTP').filter(function (item) {
    return String(item.assignmentId || '').trim() === String(context.assignment.assignmentId || '').trim() &&
      tpIds[String(item.tpId || '').trim()];
  });
  const achievementKeys = Object.create(null);
  achievements.forEach(function (item) {
    const studentId = String(item.studentId || '').trim();
    const key = JSON.stringify([String(item.tpId || '').trim(), studentId]);
    if (!studentId || achievementKeys[key]) {
      throw apiError_('DATA_INCONSISTENT', 'Capaian TP tidak dapat ditampilkan karena terdapat data siswa kosong atau capaian ganda untuk TP yang sama. Periksa sheet CapaianTP.');
    }
    achievementKeys[key] = true;
  });
  const publicAchievements = achievements.map(function (item) {
    const copy = Object.assign({}, item);
    copy.assessmentScores = parseJsonArray_(item.assessmentScores);
    // Data lama tetap dapat dibaca sebagai satu asesmen formatif.
    if (!copy.assessmentScores.length && item.score !== '' && item.score !== null && item.score !== undefined) {
      copy.assessmentScores = [Number(item.score)];
    }
    delete copy._rowNumber;
    return copy;
  });
  return { term: context.term, assignmentId: context.assignment.assignmentId,
    tps: tps, achievements: publicAchievements };
}

function saveTeacherTp_(data, user) {
  const context = getTeacherTpAssignment_(data, user);
  const title = requiredString_(data.title, 'Rumusan tujuan pembelajaran', 1000);
  const sequence = asFiniteNumber_(data.sequence, 'Nomor TP', 1, 99);
  if (!Number.isInteger(sequence)) {
    throw apiError_('VALIDATION_ERROR', 'Nomor TP harus berupa bilangan bulat antara 1 sampai 99.');
  }
  return withWriteLock_(function () {
    assertSemesterOpen_(context.term.academicYear, context.term.semester);
    // Konteks awal dibaca sebelum lock. Pastikan penugasan belum berubah
    // selama menunggu lock agar TP tidak tersimpan pada penugasan yang dicabut.
    const activeAssignment = requireTeacherAssignment_(user, context.classId, context.subjectId, context.term);
    if (String(activeAssignment.assignmentId) !== String(context.assignment.assignmentId)) {
      throw apiError_('FORBIDDEN', 'Penugasan berubah. Muat ulang daftar mapel dan coba kembali.');
    }
    const all = getRows_('TujuanPembelajaran');
    let current = null;
    if (data.tpId) {
      const matchingTps = all.filter(function (tp) { return String(tp.tpId) === String(data.tpId); });
      if (matchingTps.length > 1) {
        throw apiError_('DATA_INCONSISTENT', 'ID tujuan pembelajaran terduplikasi. Perbaiki sheet TujuanPembelajaran sebelum mengubah TP.');
      }
      current = matchingTps[0] || null;
      if (!current || String(current.assignmentId) !== String(context.assignment.assignmentId) ||
          String(current.teacherId) !== String(user.userId)) {
        throw apiError_('FORBIDDEN', 'TP tidak termasuk penugasan ini.');
      }
    }
    // Setelah ada nilai FINAL, definisi TP untuk penugasan ini menjadi arsip.
    // Perubahan judul/urutan maupun penambahan TP baru dapat mengubah narasi rapor historis.
    const tpElectiveGroup = electiveGroupById_(context.classId);
    const hasFinalGrade = getRows_('Nilai').some(function (grade) {
      const belongsToAssignment = String(grade.classId) === String(context.classId) ||
        (tpElectiveGroup && isElectiveParticipant_(context.classId, grade.studentId));
      return belongsToAssignment &&
        String(grade.teacherId) === String(user.userId) &&
        String(grade.subjectId) === String(context.subjectId) &&
        String(grade.academicYear) === String(context.term.academicYear) &&
        String(grade.semester) === String(context.term.semester) &&
        String(grade.status).toUpperCase() === 'FINAL';
    });
    if (hasFinalGrade) {
      throw apiError_('CONFLICT', 'Definisi TP dikunci karena sudah ada nilai FINAL pada mapel dan kelas ini. Hubungi admin jika perlu koreksi data.');
    }
    const duplicateSequences = all.filter(function (tp) {
      return String(tp.assignmentId) === String(context.assignment.assignmentId) &&
        Number(tp.sequence) === sequence && toBoolean_(tp.isActive) &&
        (!current || String(tp.tpId) !== String(current.tpId));
    });
    if (duplicateSequences.length > 1) {
      throw apiError_('DATA_INCONSISTENT', 'Nomor TP pada penugasan ini sudah terduplikasi. Perbaiki sheet TujuanPembelajaran sebelum menyimpan.');
    }
    if (duplicateSequences.length === 1) throw apiError_('CONFLICT', 'Nomor TP tersebut sudah digunakan pada mapel dan kelas ini.');
    const now = nowIso_();
    const record = {
      tpId: current ? current.tpId : makeId_(), assignmentId: context.assignment.assignmentId,
      teacherId: user.userId, subjectId: context.subjectId, classId: context.classId,
      academicYear: context.term.academicYear, semester: context.term.semester,
      sequence: sequence, title: title, isActive: true,
      createdAt: current ? current.createdAt : now, updatedAt: now
    };
    if (current) writeRecord_('TujuanPembelajaran', current._rowNumber, record);
    else appendRecords_('TujuanPembelajaran', [record]);
    try {
      addLog_(user, current ? 'UPDATE_TP' : 'CREATE_TP', 'TujuanPembelajaran', record.tpId,
        { assignmentId: record.assignmentId, subjectId: record.subjectId, classId: record.classId, sequence: sequence });
    } catch (auditError) {
      rollbackSingleRecordAfterAuditFailure_('TujuanPembelajaran', 'tpId', record, current, auditError, 'Tujuan pembelajaran');
    }
    delete record._rowNumber;
    return { tp: record };
  });
}

function deleteTeacherTp_(data, user) {
  const context = getTeacherTpAssignment_(data, user);
  const tpId = requiredString_(data.tpId, 'ID TP', 100);
  return withWriteLock_(function () {
    assertSemesterOpen_(context.term.academicYear, context.term.semester);
    const activeAssignment = requireTeacherAssignment_(user, context.classId, context.subjectId, context.term);
    if (String(activeAssignment.assignmentId) !== String(context.assignment.assignmentId)) {
      throw apiError_('FORBIDDEN', 'Penugasan berubah. Muat ulang daftar mapel dan coba kembali.');
    }
    const all = getRows_('TujuanPembelajaran');
    const matching = all.filter(function (tp) { return String(tp.tpId) === tpId; });
    if (matching.length > 1) {
      throw apiError_('DATA_INCONSISTENT', 'ID tujuan pembelajaran terduplikasi. Periksa sheet TujuanPembelajaran.');
    }
    const current = matching[0] || null;
    if (!current || String(current.assignmentId) !== String(context.assignment.assignmentId) ||
        String(current.teacherId) !== String(user.userId) || !toBoolean_(current.isActive)) {
      throw apiError_('FORBIDDEN', 'TP tidak ditemukan atau bukan milik penugasan ini.');
    }
    const electiveGroup = electiveGroupById_(context.classId);
    const hasFinalGrade = getRows_('Nilai').some(function (grade) {
      const belongsToAssignment = String(grade.classId) === String(context.classId) ||
        (electiveGroup && isElectiveParticipant_(context.classId, grade.studentId));
      return belongsToAssignment &&
        String(grade.teacherId) === String(user.userId) &&
        String(grade.subjectId) === String(context.subjectId) &&
        String(grade.academicYear) === String(context.term.academicYear) &&
        String(grade.semester) === String(context.term.semester) &&
        String(grade.status).toUpperCase() === 'FINAL';
    });
    if (hasFinalGrade) {
      throw apiError_('CONFLICT', 'TP tidak dapat dihapus karena sudah ada nilai FINAL pada mapel dan kelas ini.');
    }
    const hasAchievements = getRows_('CapaianTP').some(function (item) {
      return String(item.tpId) === tpId &&
        String(item.assignmentId || '') === String(context.assignment.assignmentId);
    });
    if (hasAchievements) {
      throw apiError_('CONFLICT', 'TP tidak dapat dihapus karena sudah memiliki data capaian siswa. Hapus atau koreksi capaian terkait terlebih dahulu.');
    }
    const updated = Object.assign({}, current, { isActive: false, updatedAt: nowIso_() });
    writeRecord_('TujuanPembelajaran', current._rowNumber, updated);
    try {
      addLog_(user, 'DELETE_TP', 'TujuanPembelajaran', tpId, {
        assignmentId: current.assignmentId, subjectId: current.subjectId,
        classId: current.classId, sequence: current.sequence
      });
    } catch (auditError) {
      rollbackSingleRecordAfterAuditFailure_('TujuanPembelajaran', 'tpId', updated, current, auditError, 'Penghapusan tujuan pembelajaran');
    }
    delete updated._rowNumber;
    return { deleted: true, tpId: tpId };
  });
}

function saveTeacherTpAssessment_(data, user) {
  const result = saveTeacherTpAssessmentsBulk_({ items: [data] }, user);
  return { saved: result.saved, item: result.items[0] };
}

function saveTeacherTpAssessmentsBulk_(data, user) {
  const items = Array.isArray(data.items) ? data.items : [];
  if (!items.length) throw apiError_('VALIDATION_ERROR', 'Tidak ada capaian TP untuk disimpan.');
  if (items.length > 1000) throw apiError_('VALIDATION_ERROR', 'Maksimal 1.000 capaian per proses.');

  return withWriteLock_(function () {
    const term = getActiveTerm_({});
    assertSemesterOpen_(term.academicYear, term.semester);

    // Baca setiap sheet satu kali. Seluruh baris divalidasi sebelum ada perubahan,
    // sehingga kesalahan satu siswa tidak meninggalkan impor setengah jalan.
    const tps = getRows_('TujuanPembelajaran');
    const achievements = getRows_('CapaianTP');
    const grades = getRows_('Nilai');
    const students = getRows_('Siswa');
    const subjects = getRows_('Mapel');
    const classes = getRows_('Kelas');
    const assignments = getReferenceRows_('Pengampu');
    const electiveGroups = getRows_('KelompokMapelPilihan');
    const electiveParticipants = getRows_('PesertaMapelPilihan');
    const seen = Object.create(null);
    const updates = [];
    const inserts = [];
    const now = nowIso_();

    items.forEach(function (item, index) {
      const tpId = requiredString_(item.tpId, 'ID TP', 100);
      const studentId = requiredString_(item.studentId, 'ID siswa', 100);
      const uniqueKey = JSON.stringify([tpId, studentId]);
      if (seen[uniqueKey]) throw apiError_('VALIDATION_ERROR', 'TP dan siswa duplikat pada baris ' + (index + 1) + '.');
      seen[uniqueKey] = true;

      const matchingTps = tps.filter(function (row) {
        return String(row.tpId) === tpId;
      });
      if (matchingTps.length > 1) {
        throw apiError_('DATA_INCONSISTENT', 'ID TP ' + tpId + ' ditemukan lebih dari satu kali. Periksa sheet TujuanPembelajaran sebelum menyimpan capaian.');
      }
      const tp = matchingTps[0] || null;
      if (!tp || String(tp.teacherId) !== String(user.userId) ||
          String(tp.academicYear) !== term.academicYear || String(tp.semester) !== term.semester ||
          !toBoolean_(tp.isActive)) {
        throw apiError_('FORBIDDEN', 'TP pada baris ' + (index + 1) + ' bukan milik penugasan aktif Anda.');
      }

      const matchingAssignments = assignments.filter(function (row) {
        return String(row.assignmentId) === String(tp.assignmentId);
      });
      if (matchingAssignments.length > 1) {
        throw apiError_('DATA_INCONSISTENT', 'ID penugasan untuk TP ' + tpId + ' ditemukan lebih dari satu kali. Periksa sheet Pengampu sebelum menyimpan capaian.');
      }
      const assignment = matchingAssignments[0] || null;
      if (!assignment || String(assignment.teacherId) !== String(user.userId) ||
          String(assignment.subjectId) !== String(tp.subjectId) ||
          String(assignment.classId) !== String(tp.classId) ||
          String(assignment.academicYear) !== term.academicYear ||
          String(assignment.semester) !== term.semester) {
        throw apiError_('FORBIDDEN', 'Penugasan TP tidak lagi aktif.');
      }

      const matchingSubjects = subjects.filter(function (row) {
        return String(row.subjectId) === String(tp.subjectId);
      });
      if (matchingSubjects.length > 1) {
        throw apiError_('DATA_INCONSISTENT', 'ID mata pelajaran pada TP ditemukan lebih dari satu kali. Periksa sheet Mapel sebelum menyimpan capaian.');
      }
      const subject = matchingSubjects[0] || null;
      if (!subject || !toBoolean_(subject.isActive)) {
        throw apiError_('FORBIDDEN', 'Mata pelajaran TP pada baris ' + (index + 1) + ' sudah tidak aktif.');
      }
      const matchingStudents = students.filter(function (row) { return String(row.studentId) === studentId; });
      if (matchingStudents.length > 1) {
        throw apiError_('DATA_INCONSISTENT', 'ID siswa ' + studentId + ' ditemukan lebih dari satu kali. Periksa sheet Siswa sebelum menyimpan capaian.');
      }
      const student = matchingStudents[0] || null;
      const matchingGroups = electiveGroups.filter(function (row) { return String(row.groupId) === String(assignment.classId); });
      if (matchingGroups.length > 1) {
        throw apiError_('DATA_INCONSISTENT', 'ID kelompok mapel pilihan ditemukan lebih dari satu kali. Periksa sheet KelompokMapelPilihan sebelum menyimpan capaian.');
      }
      const group = matchingGroups.length && toBoolean_(matchingGroups[0].isActive) ? matchingGroups[0] : null;
      const isParticipant = group && String(group.teacherId) === String(assignment.teacherId) &&
        String(group.subjectId) === String(assignment.subjectId) &&
        String(group.academicYear) === String(assignment.academicYear) &&
        String(group.semester) === String(assignment.semester) &&
        electiveParticipants.filter(function (row) {
          return String(row.groupId) === String(group.groupId) && String(row.studentId) === studentId;
        }).length === 1;
      const matchingClasses = student ? classes.filter(function (row) {
        return String(row.classId) === String(student.classId);
      }) : [];
      if (matchingClasses.length > 1) {
        throw apiError_('DATA_INCONSISTENT', 'ID kelas siswa ditemukan lebih dari satu kali. Periksa sheet Kelas sebelum menyimpan capaian.');
      }
      const studentClass = matchingClasses[0] || null;
      if (!student || !toBoolean_(student.isActive) || !studentClass || !toBoolean_(studentClass.isActive) ||
          (group ? !isParticipant : String(student.classId) !== String(assignment.classId))) {
        throw apiError_('FORBIDDEN', 'Siswa pada baris ' + (index + 1) + ' bukan peserta kelas/kelompok aktif pada penugasan.');
      }

      const matchingGrades = grades.filter(function (row) {
        return String(row.studentId) === studentId && String(row.subjectId) === String(tp.subjectId) &&
          String(row.classId) === String(student.classId) && String(row.academicYear) === term.academicYear &&
          String(row.semester) === term.semester;
      });
      if (matchingGrades.length > 1) {
        throw apiError_('DATA_INCONSISTENT', 'Ditemukan lebih dari satu nilai untuk siswa ' + student.fullName + ' pada mata pelajaran ini. Periksa sheet Nilai sebelum menyimpan capaian TP.');
      }
      const grade = matchingGrades[0] || null;
      if (grade && grade.status === 'FINAL') throw apiError_('GRADE_FINAL', 'Nilai mapel siswa ' + student.fullName + ' sudah FINAL.');

      const rawScores = Array.isArray(item.scores) ? item.scores :
        (Array.isArray(item.assessmentScores) ? item.assessmentScores :
          (item.score === undefined || item.score === '' ? [] : [item.score]));
      if (!rawScores.length || rawScores.length > 50) {
        throw apiError_('VALIDATION_ERROR', 'Setiap TP harus memiliki 1 sampai 50 nilai asesmen formatif.');
      }
      const scores = rawScores.map(function (value) { return asFiniteNumber_(value, 'Nilai asesmen formatif TP', 0, 100); });
      const score = roundNumber_(scores.reduce(function (sum, value) { return sum + value; }, 0) / scores.length, 2);
      // Uraian tidak lagi diketik ulang per siswa; narasi rapor dirangkum dari TP dan rata-rata asesmennya.
      const mastery = 'Rata-rata asesmen formatif: ' + score;
      const guidance = '';
      const matchingAchievements = achievements.filter(function (row) {
        return String(row.tpId) === tpId && String(row.studentId) === studentId;
      });
      if (matchingAchievements.length > 1) {
        throw apiError_('DATA_INCONSISTENT', 'Ditemukan lebih dari satu riwayat capaian untuk TP dan siswa ' + student.fullName + '. Periksa sheet CapaianTP sebelum menyimpan.');
      }
      const current = matchingAchievements[0] || null;
      if (current) {
        const currentAchievementId = String(current.achievementId || '').trim();
        const matchingAchievementIds = currentAchievementId ? achievements.filter(function (row) {
          return String(row.achievementId || '').trim() === currentAchievementId;
        }) : [];
        if (!currentAchievementId || matchingAchievementIds.length !== 1) {
          throw apiError_('DATA_INCONSISTENT', 'ID riwayat capaian TP kosong atau terduplikasi. Perbaiki sheet CapaianTP sebelum menyimpan.');
        }
      }
      if (current && (String(current.assignmentId) !== String(tp.assignmentId) ||
          String(current.teacherId) !== String(user.userId) ||
          String(current.subjectId) !== String(tp.subjectId) ||
          String(current.classId) !== String(tp.classId) ||
          String(current.academicYear) !== String(term.academicYear) ||
          String(current.semester) !== String(term.semester))) {
        throw apiError_('DATA_INCONSISTENT', 'Riwayat capaian TP siswa ' + student.fullName + ' tidak cocok dengan penugasan saat ini. Data perlu diperiksa administrator sebelum diperbarui.');
      }
      const record = {
        achievementId: current ? current.achievementId : makeId_(), tpId: tpId,
        assignmentId: tp.assignmentId, teacherId: user.userId, subjectId: tp.subjectId,
        classId: tp.classId, studentId: studentId, academicYear: term.academicYear,
        semester: term.semester, score: score, mastery: mastery, guidance: guidance,
        assessmentScores: JSON.stringify(scores),
        createdAt: current ? current.createdAt : now, updatedAt: now
      };
      if (current) updates.push({ rowNumber: current._rowNumber, previous: current, record: record });
      else inserts.push(record);
    });

    // Semua validasi lolos. Jika penulisan lintas-baris gagal, pulihkan
    // pembaruan lama dan hapus baris baru yang sempat berhasil ditambahkan.
    try {
      updates.forEach(function (item) {
        writeRecord_('CapaianTP', item.rowNumber, item.record);
      });
      appendRecords_('CapaianTP', inserts);
    } catch (writeError) {
      const rollbackErrors = [];
      updates.slice().reverse().forEach(function (item) {
        try {
          writeRecord_('CapaianTP', item.rowNumber, item.previous);
        } catch (rollbackError) {
          rollbackErrors.push(rollbackError && rollbackError.message ? rollbackError.message : String(rollbackError));
        }
      });
      const insertedIds = Object.create(null);
      inserts.forEach(function (item) { insertedIds[String(item.achievementId)] = true; });
      getRows_('CapaianTP').filter(function (row) {
        return Boolean(insertedIds[String(row.achievementId)]);
      }).sort(function (a, b) {
        return b._rowNumber - a._rowNumber;
      }).forEach(function (row) {
        try {
          deleteRecord_('CapaianTP', row._rowNumber);
        } catch (rollbackError) {
          rollbackErrors.push(rollbackError && rollbackError.message ? rollbackError.message : String(rollbackError));
        }
      });
      if (rollbackErrors.length) {
        throw apiError_('SAVE_INCONSISTENT', 'Penyimpanan capaian TP gagal dan pemulihan otomatis tidak tuntas. Periksa data capaian sebelum mencoba ulang. Detail: ' +
          (writeError && writeError.message ? writeError.message : String(writeError)) + ' / Pemulihan: ' + rollbackErrors.join('; '));
      }
      throw writeError;
    }
    try {
      addLog_(user, 'SAVE_TP_ASSESSMENTS', 'CapaianTP', '', { saved: items.length, inserted: inserts.length, updated: updates.length });
    } catch (auditError) {
      const rollbackErrors = [];
      updates.slice().reverse().forEach(function (item) {
        try {
          const saved = findUniqueEntityById_('CapaianTP', item.record.achievementId);
          if (saved) writeRecord_('CapaianTP', saved._rowNumber, item.previous);
        } catch (rollbackError) {
          rollbackErrors.push(rollbackError && rollbackError.message ? rollbackError.message : String(rollbackError));
        }
      });
      const insertedIds = Object.create(null);
      inserts.forEach(function (item) { insertedIds[String(item.achievementId)] = true; });
      getRows_('CapaianTP').filter(function (row) {
        return Boolean(insertedIds[String(row.achievementId)]);
      }).sort(function (a, b) { return b._rowNumber - a._rowNumber; }).forEach(function (row) {
        try { deleteRecord_('CapaianTP', row._rowNumber); }
        catch (rollbackError) {
          rollbackErrors.push(rollbackError && rollbackError.message ? rollbackError.message : String(rollbackError));
        }
      });
      if (rollbackErrors.length) {
        throw apiError_('SAVE_INCONSISTENT', 'Capaian TP tersimpan tetapi audit log gagal dan pemulihan tidak tuntas. Periksa data capaian sebelum mencoba ulang. Detail: ' +
          (auditError && auditError.message ? auditError.message : String(auditError)) + ' / Pemulihan: ' + rollbackErrors.join('; '));
      }
      throw apiError_('AUDIT_LOG_FAILED', 'Penyimpanan capaian TP dibatalkan karena audit log gagal. Data sebelumnya telah dipulihkan.');
    }
    return { saved: items.length, inserted: inserts.length, updated: updates.length };
  });
}

function getTeacherGradeList_(data, user) {
  const term = getActiveTerm_(data);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const subjectId = requiredString_(data.subjectId, 'ID mata pelajaran', 100);
  const assignment = requireTeacherAssignment_(user, classId, subjectId, term);
  const group = electiveGroupById_(assignment.classId);
  const classRecord = group
    ? { classId: group.groupId, className: group.groupName + ' · Kelompok pilihan' }
    : findUniqueEntityById_('Kelas', classId);
  const subject = findUniqueEntityById_('Mapel', subjectId);
  const memberIds = group ? (function () {
    const ids = [];
    const seenMembers = Object.create(null);
    getRows_('PesertaMapelPilihan').filter(function (row) {
      return String(row.groupId || '').trim() === String(group.groupId || '').trim();
    }).forEach(function (row) {
      const studentId = String(row.studentId || '').trim();
      if (!studentId || seenMembers[studentId]) {
        throw apiError_('DATA_INCONSISTENT', 'Daftar nilai kelompok pilihan tidak dapat ditampilkan karena terdapat peserta dengan ID kosong atau keanggotaan ganda. Periksa sheet PesertaMapelPilihan.');
      }
      seenMembers[studentId] = true;
      ids.push(studentId);
    });
    return ids;
  })() : null;
  const students = getRows_('Siswa').filter(function (row) {
    return toBoolean_(row.isActive) && (group ? memberIds.indexOf(String(row.studentId || '').trim()) !== -1 : String(row.classId || '').trim() === classId);
  });
  const seenStudentIds = Object.create(null);
  students.forEach(function (student) {
    const id = String(student.studentId || '').trim();
    if (!id || seenStudentIds[id]) {
      throw apiError_('DATA_INCONSISTENT', 'Daftar nilai tidak dapat ditampilkan karena ID siswa kosong atau terduplikasi. Periksa sheet Siswa.');
    }
    seenStudentIds[id] = true;
  });
  const gradeMap = Object.create(null);
  const assessmentMap = Object.create(null);
  const studentById = Object.create(null);
  students.forEach(function (student) { studentById[String(student.studentId || '').trim()] = student; });
  getRows_('NilaiAsesmen').filter(function (row) {
    const student = studentById[String(row.studentId || '').trim()];
    return student && String(row.classId || '').trim() === String(student.classId || '').trim() && String(row.subjectId || '').trim() === subjectId &&
      String(row.academicYear || '').trim() === term.academicYear && String(row.semester || '').trim().toUpperCase() === term.semester;
  }).forEach(function (row) {
    const studentKey = String(row.studentId || '').trim();
    if (assessmentMap[studentKey]) {
      throw apiError_('DATA_INCONSISTENT', 'Ditemukan lebih dari satu data asesmen untuk siswa ' + (studentById[studentKey].fullName || studentKey) + '. Periksa sheet NilaiAsesmen.');
    }
    assessmentMap[studentKey] = row;
  });
  getRows_('Nilai').filter(function (row) {
    const student = studentById[String(row.studentId || '').trim()];
    return student && String(row.classId || '').trim() === String(student.classId || '').trim() && String(row.subjectId || '').trim() === subjectId &&
      String(row.academicYear || '').trim() === term.academicYear && String(row.semester || '').trim().toUpperCase() === term.semester;
  }).forEach(function (grade) {
    const studentKey = String(grade.studentId || '').trim();
    if (gradeMap[studentKey]) {
      throw apiError_('DATA_INCONSISTENT', 'Ditemukan lebih dari satu data nilai untuk siswa ' + (studentById[studentKey].fullName || studentKey) + '. Periksa sheet Nilai.');
    }
    gradeMap[studentKey] = publicGrade_(grade);
  });
  return {
    term: term, locked: isSemesterLocked_(term.academicYear, term.semester), scoreWeights: getScoreWeights_(),
    class: classRecord, subject: subject,
    students: students.map(function (student) {
      const grade = gradeMap[String(student.studentId || '').trim()] || null;
      if (grade) {
        const assessment = assessmentMap[String(student.studentId || '').trim()] || null;
        grade.asatScore = assessment ? assessment.asatScore : '';
        grade.asasScore = assessment ? assessment.asasScore : '';
        const components = getGradeComponents_(grade);
        if (components) {
          grade.finalScore = roundNumber_(calculateFinalScore_(components.formative, components.summative, components.asat, components.asas), 2);
        } else if (grade.finalScore !== '' && grade.finalScore !== null && grade.finalScore !== undefined) {
          grade.finalScore = roundNumber_(Number(grade.finalScore), 2);
        }
      }
      return { student: student, grade: grade };
    })
  };
}

function publicGrade_(grade) {
  const copy = Object.assign({}, grade);
  copy.formativeScores = parseJsonArray_(grade.formativeScores);
  copy.summativeScores = parseJsonArray_(grade.summativeScores);
  if (copy.finalScore !== '' && copy.finalScore !== null && copy.finalScore !== undefined && Number.isFinite(Number(copy.finalScore))) {
    copy.finalScore = roundNumber_(Number(copy.finalScore), 2);
  }
  delete copy._rowNumber;
  return copy;
}

function averageScores_(scores, label) {
  if (!Array.isArray(scores) || scores.length > 50) throw apiError_('VALIDATION_ERROR', label + ' harus berupa daftar maksimal 50 nilai.');
  // Preserve empty slots for TP-to-Formatif positional mapping, but do not count blanks as zero.
  const completed = scores.filter(function (score) {
    return score !== '' && score !== null && score !== undefined;
  });
  if (completed.length === 0) return null;
  const values = completed.map(function (score) { return asFiniteNumber_(score, label, 0, 100); });
  return values.reduce(function (sum, value) { return sum + value; }, 0) / values.length;
}

function roundNumber_(value, decimals) {
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function getScoreWeights_() {
  // Bobot nilai adalah ketetapan sistem: setiap komponen bernilai 25%.
  // Pengaturan bobot lama tetap dibiarkan di Sheet untuk kompatibilitas, tetapi tidak lagi digunakan.
  return { formative: 25, summative: 25, asat: 25, asas: 25 };
}

function optionalGradeScore_(value, label) {
  if (value === '' || value === null || value === undefined) return null;
  return asFiniteNumber_(value, label, 0, 100);
}

function getGradeComponents_(grade) {
  if (!grade) return null;
  const values = {
    formative: optionalGradeScore_(grade.formativeAverage, 'Nilai formatif'),
    summative: optionalGradeScore_(grade.summativeAverage, 'Nilai sumatif'),
    asat: optionalGradeScore_(grade.asatScore, 'Nilai ASTS'),
    asas: optionalGradeScore_(grade.asasScore, 'Nilai ASAS')
  };
  if (Object.keys(values).some(function (key) { return values[key] === null; })) return null;
  return values;
}

function calculateFinalScore_(formativeAverage, summativeAverage, asatScore, asasScore) {
  const values = [formativeAverage, summativeAverage, asatScore, asasScore];
  if (values.some(function (value) { return value === null || value === undefined || value === ''; })) return null;
  const numbers = values.map(function (value) { return asFiniteNumber_(value, 'Komponen nilai akhir', 0, 100); });
  // Jangan bulatkan nilai antara; pembulatan hanya dilakukan ketika ditampilkan.
  return numbers.reduce(function (sum, value) { return sum + value; }, 0) / 4;
}

function getAssessmentScores_(studentId, subjectId, classId, term) {
  // Kolom asatScore dipertahankan demi kompatibilitas data lama; penggunaannya sekarang adalah nilai ASTS.
  const matches = getRows_('NilaiAsesmen').filter(function (row) {
    return String(row.studentId || '').trim() === String(studentId || '').trim() && String(row.subjectId || '').trim() === String(subjectId || '').trim() &&
      String(row.classId || '').trim() === String(classId || '').trim() && String(row.academicYear || '').trim() === String(term.academicYear || '').trim() &&
      String(row.semester || '').trim() === String(term.semester || '').trim();
  });
  if (matches.length > 1) {
    throw apiError_('DATA_INCONSISTENT', 'Ditemukan lebih dari satu data ASTS/ASAS untuk siswa, mapel, kelas, dan semester ini. Periksa sheet NilaiAsesmen sebelum menyimpan nilai.');
  }
  return matches[0] || null;
}

function saveAssessmentScores_(data, user, term, classId, subjectId, studentId) {
  const asatScore = data.asatScore === '' || data.asatScore === null || data.asatScore === undefined ? '' : asFiniteNumber_(data.asatScore, 'Nilai ASTS', 0, 100);
  const asasScore = data.asasScore === '' || data.asasScore === null || data.asasScore === undefined ? '' : asFiniteNumber_(data.asasScore, 'Nilai ASAS', 0, 100);
  const current = getAssessmentScores_(studentId, subjectId, classId, term);
  if (current && String(current.teacherId) !== String(user.userId)) {
    throw apiError_('CONFLICT', 'Data ASTS/ASAS siswa ini tercatat atas guru lain. Periksa penugasan sebelum menyimpan nilai.');
  }
  const now = nowIso_();
  const record = { assessmentId: current ? current.assessmentId : makeId_(), studentId: studentId, subjectId: subjectId,
    classId: classId, teacherId: user.userId, academicYear: term.academicYear, semester: term.semester,
    asatScore: asatScore, asasScore: asasScore, createdAt: current ? current.createdAt : now, updatedAt: now };
  if (current) writeRecord_('NilaiAsesmen', current._rowNumber, record);
  else appendRecords_('NilaiAsesmen', [record]);
  delete record._rowNumber;
  return record;
}

function createAchievementDescription_(score, subject) {
  if (score === null || score === undefined) return '';
  const templates = getReferenceRows_('TemplateCP').filter(function (template) {
    if (!toBoolean_(template.isActive)) return false;
    const matchesSubject = template.subjectId && String(template.subjectId) === String(subject.subjectId);
    const matchesGroup = !template.subjectId && (template.subjectGroup === 'ALL' || template.subjectGroup === subject.subjectGroup);
    return (matchesSubject || matchesGroup) && Number(score) >= Number(template.minScore) && Number(score) <= Number(template.maxScore);
  });
  templates.sort(function (left, right) {
    const leftSpecific = left.subjectId ? 1 : 0;
    const rightSpecific = right.subjectId ? 1 : 0;
    return rightSpecific - leftSpecific;
  });
  if (!templates.length) return '';
  const highestPriority = templates[0].subjectId ? 1 : 0;
  const equallySpecific = templates.filter(function (template) {
    return (template.subjectId ? 1 : 0) === highestPriority;
  });
  if (equallySpecific.length > 1) {
    throw apiError_('DATA_INCONSISTENT', 'Ditemukan lebih dari satu template capaian yang cocok untuk mata pelajaran dan rentang nilai ini. Periksa sheet TemplateCP agar deskripsi rapor tidak dipilih secara ambigu.');
  }
  return String(templates[0].description)
    .replace(/\{subjectName\}/g, String(subject.subjectName))
    .replace(/\{score\}/g, String(score));
}

function getStudentTpFormativeScores_(assignment, studentId, term) {
  const activeTps = getRows_('TujuanPembelajaran').filter(function (tp) {
    return String(tp.assignmentId) === String(assignment.assignmentId) &&
      String(tp.teacherId) === String(assignment.teacherId) &&
      String(tp.subjectId) === String(assignment.subjectId) &&
      String(tp.classId) === String(assignment.classId) &&
      String(tp.academicYear) === String(term.academicYear) &&
      String(tp.semester) === String(term.semester) && toBoolean_(tp.isActive);
  }).sort(function (a, b) { return Number(a.sequence) - Number(b.sequence); });
  if (!activeTps.length) return null;

  // Sumber utama nilai TP adalah kolom Formatif pada sheet Nilai.
  // Nomor TP dipetakan ke indeks Formatif yang sama (TP 3 -> F3).
  const student = findUniqueEntityById_('Siswa', studentId);
  const grades = getRows_('Nilai').filter(function (grade) {
    return String(grade.studentId) === String(studentId) &&
      String(grade.subjectId) === String(assignment.subjectId) &&
      String(grade.classId) === String(student ? student.classId : assignment.classId) &&
      String(grade.academicYear) === String(term.academicYear) &&
      String(grade.semester) === String(term.semester);
  });
  if (grades.length > 1) throw apiError_('DATA_INCONSISTENT', 'Ditemukan data nilai ganda saat membaca nilai Formatif untuk TP. Periksa sheet Nilai.');
  if (grades.length) {
    const storedScores = parseJsonArray_(grades[0].formativeScores);
    if (storedScores.length) {
      const mappedScores = [];
      activeTps.forEach(function (tp) {
        const index = Math.max(0, Number(tp.sequence) - 1);
        const value = storedScores[index];
        mappedScores[index] = value === '' || value === null || value === undefined
          ? ''
          : asFiniteNumber_(value, 'Nilai Formatif ' + tp.sequence, 0, 100);
      });
      return mappedScores;
    }
  }

  // Compatibility for older records where values were entered directly in CapaianTP.
  const achievements = getRows_('CapaianTP').filter(function (item) {
    return String(item.studentId) === String(studentId) &&
      String(item.assignmentId) === String(assignment.assignmentId) &&
      String(item.teacherId) === String(assignment.teacherId) &&
      String(item.subjectId) === String(assignment.subjectId) &&
      String(item.classId) === String(assignment.classId) &&
      String(item.academicYear) === String(term.academicYear) &&
      String(item.semester) === String(term.semester);
  });
  const legacyScores = [];
  activeTps.forEach(function (tp) {
    const sequenceIndex = Math.max(0, Number(tp.sequence) - 1);
    const matches = achievements.filter(function (item) { return String(item.tpId) === String(tp.tpId); });
    if (matches.length > 1) throw apiError_('DATA_INCONSISTENT', 'Capaian TP siswa terduplikasi. Periksa sheet CapaianTP.');
    if (!matches.length) { legacyScores[sequenceIndex] = ''; return; }
    const achievement = matches[0];
    const raw = parseJsonArray_(achievement.assessmentScores);
    if (raw.length) {
      const values = raw.map(function (value) { return asFiniteNumber_(value, 'Nilai asesmen formatif TP', 0, 100); });
      legacyScores[sequenceIndex] = values.reduce(function (sum, value) { return sum + value; }, 0) / values.length;
      return;
    }
    legacyScores[sequenceIndex] = achievement.score === '' || achievement.score === null || achievement.score === undefined
      ? ''
      : asFiniteNumber_(achievement.score, 'Nilai capaian TP lama', 0, 100);
  });
  return legacyScores;
}
function saveTeacherGrade_(data, user) {
  const term = getActiveTerm_(data);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const subjectId = requiredString_(data.subjectId, 'ID mapel', 100);
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const formativeScores = data.formativeScores || [];
  const summativeScores = data.summativeScores || [];
  const descriptionSource = String(data.descriptionSource || 'AUTO').toUpperCase();
  if (['AUTO', 'MANUAL'].indexOf(descriptionSource) === -1) throw apiError_('VALIDATION_ERROR', 'Sumber deskripsi harus AUTO atau MANUAL.');
  return withWriteLock_(function () {
    // Penguncian semester hanya menutup Formatif. Sumatif, ASTS, dan ASAS
    // tetap dapat disimpan selama nilai siswa belum FINAL.
    const semesterLocked = isSemesterLocked_(term.academicYear, term.semester);
    const assignment = requireTeacherAssignment_(user, classId, subjectId, term, studentId);
    const student = findUniqueEntityById_('Siswa', studentId);
    const electiveGroup = electiveGroupById_(assignment.classId);
    if (!student || !toBoolean_(student.isActive) || (!electiveGroup && String(student.classId) !== classId) || (electiveGroup && !isElectiveParticipant_(electiveGroup.groupId, studentId))) {
      throw apiError_('FORBIDDEN', 'Siswa tidak terdaftar aktif pada kelas atau kelompok yang ditugaskan.');
    }
    const subject = findUniqueEntityById_('Mapel', subjectId);
    if (!subject || !toBoolean_(subject.isActive)) throw apiError_('NOT_FOUND', 'Mata pelajaran tidak ditemukan atau tidak aktif.');
    const matchingGrades = getRows_('Nilai').filter(function (row) {
      return String(row.studentId) === studentId && String(row.subjectId) === subjectId && String(row.classId) === String(student.classId) &&
        String(row.academicYear || '').trim() === term.academicYear && String(row.semester || '').trim().toUpperCase() === term.semester;
    });
    if (matchingGrades.length > 1) {
      throw apiError_('DATA_INCONSISTENT', 'Ditemukan lebih dari satu data nilai untuk siswa, mapel, kelas, dan semester ini. Periksa sheet Nilai sebelum menyimpan.');
    }
    const current = matchingGrades[0] || null;
    if (current && current.status === 'FINAL') throw apiError_('GRADE_FINAL', 'Nilai sudah difinalisasi dan tidak dapat diubah.');
    if (current && String(current.teacherId) !== String(user.userId)) throw apiError_('FORBIDDEN', 'Draft nilai ini dibuat oleh guru lain.');

    // Saat semester terkunci, Formatif sepenuhnya read-only.
    // Abaikan payload Formatif dari browser dan pertahankan snapshot yang tersimpan.
    // Ini mencegah Sumatif/ASTS/ASAS menimpa atau mengosongkan nilai Formatif.
    const effectiveFormativeScores = semesterLocked
      ? (current ? parseJsonArray_(current.formativeScores) : [])
      : (Array.isArray(formativeScores) ? formativeScores : []);
    const preservedFormativeAverage = semesterLocked && current &&
      current.formativeAverage !== '' && current.formativeAverage !== null &&
      current.formativeAverage !== undefined && Number.isFinite(Number(current.formativeAverage))
      ? asFiniteNumber_(current.formativeAverage, 'Rata-rata formatif tersimpan', 0, 100)
      : null;
    const formativeAverage = semesterLocked
      ? preservedFormativeAverage
      : averageScores_(effectiveFormativeScores, 'Nilai formatif');
    const summativeAverage = averageScores_(summativeScores, 'Nilai sumatif');
    const manualDescription = descriptionSource === 'MANUAL'
      ? requiredString_(data.achievementDescription, 'Deskripsi capaian', 1000)
      : '';
    // Validasi seluruh komponen sebelum penulisan lintas-sheet dimulai.
    const scoreWeights = getScoreWeights_();
    const asatScore = data.asatScore === '' || data.asatScore === null || data.asatScore === undefined
      ? null : asFiniteNumber_(data.asatScore, 'Nilai ASTS', 0, 100);
    const asasScore = data.asasScore === '' || data.asasScore === null || data.asasScore === undefined
      ? null : asFiniteNumber_(data.asasScore, 'Nilai ASAS', 0, 100);
    const finalScore = calculateFinalScore_(formativeAverage, summativeAverage, asatScore, asasScore, scoreWeights);
    const description = descriptionSource === 'MANUAL'
      ? manualDescription
      : createAchievementDescription_(finalScore, subject);
    const now = nowIso_();
    const record = {
      gradeId: current ? current.gradeId : makeId_(), studentId: studentId, subjectId: subjectId,
      classId: String(student.classId), teacherId: user.userId, academicYear: term.academicYear, semester: term.semester,
      formativeScores: JSON.stringify(effectiveFormativeScores), summativeScores: JSON.stringify(summativeScores),
      formativeAverage: formativeAverage === null
        ? (semesterLocked && current ? current.formativeAverage : '')
        : formativeAverage,
      summativeAverage: summativeAverage === null ? '' : summativeAverage,
      finalScore: finalScore === null ? '' : finalScore,
      achievementDescription: description, descriptionSource: descriptionSource,
      status: 'DRAFT', finalizedAt: '', finalizedBy: '',
      createdAt: current ? current.createdAt : now, updatedAt: now, updatedBy: user.userId
    };

    const assessmentBefore = getAssessmentScores_(studentId, subjectId, String(student.classId), term);
    if (assessmentBefore && String(assessmentBefore.teacherId) !== String(user.userId)) {
      throw apiError_('CONFLICT', 'Data ASTS/ASAS siswa ini tercatat atas guru lain. Periksa penugasan sebelum menyimpan nilai.');
    }

    // Simpan nilai utama lebih dahulu. Jika penulisan asesmen gagal,
    // pulihkan nilai utama agar dua sheet tidak tertinggal dalam keadaan berbeda.
    if (current) writeRecord_('Nilai', current._rowNumber, record);
    else appendRecords_('Nilai', [record]);
    let assessment;
    try {
      assessment = saveAssessmentScores_(data, user, term, String(student.classId), subjectId, studentId);
    } catch (assessmentError) {
      try {
        if (current) {
          writeRecord_('Nilai', current._rowNumber, current);
        } else {
          const inserted = findUniqueEntityById_('Nilai', record.gradeId);
          if (inserted) deleteRecord_('Nilai', inserted._rowNumber);
        }
      } catch (rollbackError) {
        throw apiError_('SAVE_INCONSISTENT', 'Penyimpanan asesmen gagal dan pemulihan nilai utama juga gagal. Jangan ulangi impor sebelum memeriksa data siswa ini. Detail: ' +
          (assessmentError && assessmentError.message ? assessmentError.message : String(assessmentError)) + ' / Pemulihan: ' +
          (rollbackError && rollbackError.message ? rollbackError.message : String(rollbackError)));
      }
      throw assessmentError;
    }
    try {
      addLog_(user, current ? 'UPDATE_GRADE_DRAFT' : 'CREATE_GRADE_DRAFT', 'Nilai', record.gradeId, { studentId: studentId, subjectId: subjectId, classId: classId });
    } catch (auditError) {
      const rollbackErrors = [];
      try {
        if (current) writeRecord_('Nilai', current._rowNumber, current);
        else {
          const insertedGrade = findUniqueEntityById_('Nilai', record.gradeId);
          if (insertedGrade) deleteRecord_('Nilai', insertedGrade._rowNumber);
        }
      } catch (rollbackGradeError) {
        rollbackErrors.push('Nilai: ' + (rollbackGradeError && rollbackGradeError.message ? rollbackGradeError.message : String(rollbackGradeError)));
      }
      try {
        if (assessmentBefore) writeRecord_('NilaiAsesmen', assessmentBefore._rowNumber, assessmentBefore);
        else {
          const insertedAssessment = getAssessmentScores_(studentId, subjectId, String(student.classId), term);
          if (insertedAssessment && String(insertedAssessment.teacherId) === String(user.userId)) {
            deleteRecord_('NilaiAsesmen', insertedAssessment._rowNumber);
          }
        }
      } catch (rollbackAssessmentError) {
        rollbackErrors.push('NilaiAsesmen: ' + (rollbackAssessmentError && rollbackAssessmentError.message ? rollbackAssessmentError.message : String(rollbackAssessmentError)));
      }
      if (rollbackErrors.length) {
        throw apiError_('SAVE_INCONSISTENT', 'Audit log gagal dan pemulihan nilai/asesmen tidak tuntas. Periksa kedua data siswa ini sebelum mencoba ulang. Detail: ' +
          (auditError && auditError.message ? auditError.message : String(auditError)) + ' / Pemulihan: ' + rollbackErrors.join('; '));
      }
      throw apiError_('AUDIT_LOG_FAILED', 'Penyimpanan nilai dibatalkan karena audit log gagal. Nilai dan asesmen dikembalikan ke kondisi sebelumnya.');
    }
    delete record._rowNumber;
    record.formativeScores = effectiveFormativeScores;
    record.summativeScores = summativeScores;
    record.asatScore = assessment.asatScore;
    record.asasScore = assessment.asasScore;
    record.scoreWeights = scoreWeights;
    return { grade: record };
  });
}

function saveTeacherGradesBulk_(data, user) {
  const items = Array.isArray(data.items) ? data.items : [];
  if (!items.length) throw apiError_('VALIDATION_ERROR', 'Tidak ada data nilai untuk disimpan.');
  if (items.length > 100) throw apiError_('VALIDATION_ERROR', 'Maksimal 100 siswa per proses impor.');

  const results = [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i] || {};
    try {
      const payload = {
        classId: data.classId,
        subjectId: data.subjectId,
        studentId: item.studentId,
        formativeScores: item.formativeScores || [],
        summativeScores: item.summativeScores || [],
        asatScore: item.asatScore,
        asasScore: item.asasScore,
        descriptionSource: 'AUTO'
      };
      const saved = saveTeacherGrade_(payload, user);
      results.push({ studentId: item.studentId, gradeId: saved.grade.gradeId });
    } catch (error) {
      // Laporkan jumlah dan identitas yang benar-benar tersimpan. Jangan membuat
      // frontend menebak jumlah sukses dari pesan error.
      return {
        saved: results.length,
        items: results,
        partial: true,
        failed: {
          row: i + 1,
          studentId: String(item.studentId || ''),
          message: error && error.message ? error.message : String(error)
        },
        remaining: items.length - i
      };
    }
  }
  return { saved: results.length, items: results, partial: false, failed: null, remaining: 0 };
}

function finalizeTeacherGrade_(data, user) {
  const gradeId = requiredString_(data.gradeId, 'ID nilai', 100);
  return withWriteLock_(function () {
    const grade = findUniqueEntityById_('Nilai', gradeId);
    if (!grade) throw apiError_('NOT_FOUND', 'Draft nilai tidak ditemukan.');
    const duplicateGrades = getRows_('Nilai').filter(function (row) {
      return String(row.studentId) === String(grade.studentId) &&
        String(row.subjectId) === String(grade.subjectId) &&
        String(row.classId) === String(grade.classId) &&
        String(row.academicYear) === String(grade.academicYear) &&
        String(row.semester) === String(grade.semester);
    });
    if (duplicateGrades.length > 1) {
      throw apiError_('DATA_INCONSISTENT', 'Ditemukan lebih dari satu data nilai untuk siswa, mapel, kelas, dan semester ini. Periksa sheet Nilai sebelum finalisasi.');
    }
    const term = { academicYear: String(grade.academicYear), semester: String(grade.semester) };
    assertSemesterOpen_(term.academicYear, term.semester);
    const assignment = requireTeacherAssignment_(user, grade.classId, grade.subjectId, term, grade.studentId);
    if (String(grade.teacherId) !== String(user.userId)) throw apiError_('FORBIDDEN', 'Hanya guru pembuat draft yang dapat melakukan finalisasi.');
    if (String(grade.status).toUpperCase() === 'FINAL') throw apiError_('GRADE_FINAL', 'Nilai sudah difinalisasi.');
    if (String(grade.status).toUpperCase() !== 'DRAFT') throw apiError_('CONFLICT', 'Status nilai tidak valid untuk difinalisasi.');
    const student = findUniqueEntityById_('Siswa', grade.studentId);
    if (!student || !toBoolean_(student.isActive) || String(student.classId) !== String(grade.classId)) {
      throw apiError_('CONFLICT', 'Data siswa atau kelas pada draft nilai sudah berubah. Periksa kembali penempatan siswa.');
    }
    const activeSubject = findUniqueEntityById_('Mapel', grade.subjectId);
    if (!activeSubject || !toBoolean_(activeSubject.isActive)) throw apiError_('CONFLICT', 'Mata pelajaran pada draft nilai tidak aktif atau tidak ditemukan.');
    const assignmentClassId = String(assignment.classId);
    const activeTps = getRows_('TujuanPembelajaran').filter(function (tp) {
      return String(tp.assignmentId) === String(assignment.assignmentId) &&
        String(tp.teacherId) === String(assignment.teacherId) &&
        String(tp.subjectId) === String(assignment.subjectId) &&
        String(tp.classId) === assignmentClassId &&
        String(tp.academicYear) === String(assignment.academicYear) &&
        String(tp.semester) === String(assignment.semester) && toBoolean_(tp.isActive);
    });
    if (activeTps.length) {
      const seenTpIds = Object.create(null);
      activeTps.forEach(function (tp) {
        const key = String(tp.tpId || '').trim();
        if (!key || seenTpIds[key]) {
          throw apiError_('DATA_INCONSISTENT', 'Ditemukan ID tujuan pembelajaran yang kosong atau terduplikasi pada penugasan ini. Periksa sheet TujuanPembelajaran sebelum finalisasi.');
        }
        seenTpIds[key] = true;
      });
      const tpFormativeScores = getStudentTpFormativeScores_(assignment, grade.studentId, term) || [];
      const missing = activeTps.filter(function (tp) {
        const index = Math.max(0, Number(tp.sequence) - 1);
        const value = tpFormativeScores[index];
        return value === '' || value === null || value === undefined;
      });
      if (missing.length) {
        throw apiError_('VALIDATION_ERROR', 'Lengkapi nilai Formatif (' +
          missing.map(function (tp) { return 'Formatif ' + tp.sequence + ' / TP ' + tp.sequence; }).join(', ') +
          ') terlebih dahulu sebelum finalisasi.');
      }
    }
    const assessment = getAssessmentScores_(grade.studentId, grade.subjectId, grade.classId, term);
    if (assessment && String(assessment.teacherId) !== String(user.userId)) {
      throw apiError_('CONFLICT', 'Data ASTS/ASAS tercatat atas guru lain. Periksa riwayat asesmen sebelum finalisasi.');
    }
    if (grade.formativeAverage === '' || grade.formativeAverage === null || grade.formativeAverage === undefined ||
        grade.summativeAverage === '' || grade.summativeAverage === null || grade.summativeAverage === undefined ||
        !assessment || assessment.asatScore === '' || assessment.asasScore === '' || grade.finalScore === '' || grade.finalScore === null || grade.finalScore === undefined) {
      throw apiError_('VALIDATION_ERROR', 'Lengkapi nilai formatif, sumatif, ASTS, dan ASAS sebelum finalisasi.');
    }
    // Data yang tersimpan di Spreadsheet tetap divalidasi ulang saat finalisasi.
    // Nilai kosong/non-numerik di baris lama tidak boleh berubah menjadi NaN lalu FINAL.
    const latestTpFormativeScores = getStudentTpFormativeScores_(assignment, grade.studentId, term);
    const storedFormativeScores = parseJsonArray_(grade.formativeScores);
    const hasStoredFormativeValues = storedFormativeScores.some(function (value) {
      return value !== '' && value !== null && value !== undefined;
    });
    const latestFormativeAverage = hasStoredFormativeValues
      ? averageScores_(storedFormativeScores, 'Nilai Formatif')
      : latestTpFormativeScores === null
        ? asFiniteNumber_(grade.formativeAverage, 'Rata-rata formatif tersimpan', 0, 100)
        : averageScores_(latestTpFormativeScores, 'Nilai Formatif');
    if (latestFormativeAverage === null) {
      throw apiError_('VALIDATION_ERROR', 'Nilai formatif belum tersedia. Lengkapi asesmen formatif pada setiap TP terlebih dahulu.');
    }
    const storedFormative = asFiniteNumber_(latestFormativeAverage, 'Rata-rata formatif tersimpan', 0, 100);
    const storedSummative = asFiniteNumber_(grade.summativeAverage, 'Rata-rata sumatif tersimpan', 0, 100);
    const storedAsat = asFiniteNumber_(assessment.asatScore, 'Nilai ASTS tersimpan', 0, 100);
    const storedAsas = asFiniteNumber_(assessment.asasScore, 'Nilai ASAS tersimpan', 0, 100);
    const weights = getScoreWeights_();
    const finalScore = calculateFinalScore_(storedFormative, storedSummative, storedAsat, storedAsas, weights);
    if (finalScore === null || !Number.isFinite(finalScore)) {
      throw apiError_('DATA_INCONSISTENT', 'Komponen nilai tidak dapat dihitung dengan benar. Periksa data nilai sebelum finalisasi.');
    }
    const subject = activeSubject;
    const achievementDescription = String(grade.descriptionSource || 'AUTO').toUpperCase() === 'AUTO'
      ? createAchievementDescription_(finalScore, subject)
      : grade.achievementDescription;
    const next = Object.assign({}, grade, {
      formativeScores: latestTpFormativeScores === null ? grade.formativeScores : JSON.stringify(latestTpFormativeScores),
      formativeAverage: storedFormative, finalScore: finalScore, achievementDescription: achievementDescription,
      status: 'FINAL', finalizedAt: nowIso_(), finalizedBy: user.userId, updatedAt: nowIso_(), updatedBy: user.userId
    });
    // Finalisasi belum dianggap berhasil sampai audit log tercatat.
    // Jika pencatatan audit gagal, kembalikan status nilai ke snapshot DRAFT.
    writeRecord_('Nilai', grade._rowNumber, next);
    try {
      addLog_(user, 'FINALIZE_GRADE', 'Nilai', gradeId, { studentId: grade.studentId, subjectId: grade.subjectId });
    } catch (auditError) {
      try {
        writeRecord_('Nilai', grade._rowNumber, grade);
      } catch (rollbackError) {
        throw apiError_('SAVE_INCONSISTENT', 'Finalisasi tersimpan tetapi audit log gagal dan pemulihan status DRAFT juga gagal. Periksa nilai siswa ini sebelum melanjutkan. Detail: ' +
          (auditError && auditError.message ? auditError.message : String(auditError)) + ' / Pemulihan: ' +
          (rollbackError && rollbackError.message ? rollbackError.message : String(rollbackError)));
      }
      throw apiError_('AUDIT_LOG_FAILED', 'Finalisasi dibatalkan karena audit log gagal. Nilai dikembalikan ke status DRAFT. Coba lagi setelah koneksi spreadsheet stabil.');
    }
    return { grade: publicGrade_(next) };
  });
}

/* Wali kelas: daftar kelas, kelengkapan, absensi, ekskul, P5, catatan, rapor   */

function getHomeroomClassRecords_(user) {
  const classes = getReferenceRows_('Kelas').filter(function (row) {
    return String(row.homeroomTeacherId) === String(user.userId) && toBoolean_(row.isActive);
  });
  const seen = Object.create(null);
  classes.forEach(function (row) {
    const id = String(row.classId || '').trim();
    if (!id || seen[id]) {
      throw apiError_('DATA_INCONSISTENT', 'Data kelas wali tidak konsisten karena ID kelas kosong atau terduplikasi. Periksa sheet Kelas.');
    }
    seen[id] = true;
  });
  return classes;
}

function getHomeroomClasses_(user) {
  const classes = getHomeroomClassRecords_(user).map(function (classRecord) {
    const major = findByIdCached_('Jurusan', classRecord.jurusanId);
    return { classId: classRecord.classId, className: classRecord.className, tingkat: classRecord.tingkat,
      academicYear: classRecord.academicYear, jurusan: major ? major.name : '' };
  });
  return { classes: classes };
}

function requireHomeroomStudent_(user, studentId, classId) {
  const classRecord = getHomeroomClassRecords_(user).find(function (row) { return String(row.classId || '').trim() === String(classId || '').trim(); });
  if (!classRecord) throw apiError_('FORBIDDEN', 'Wali kelas tidak ditetapkan pada kelas ini.');
  const student = findUniqueEntityById_('Siswa', studentId);
  if (!student || !toBoolean_(student.isActive) || String(student.classId || '').trim() !== String(classId || '').trim()) {
    throw apiError_('FORBIDDEN', 'Siswa tidak aktif atau tidak berada di kelas wali tersebut.');
  }
  return { student: student, classRecord: classRecord };
}

function getHomeroomStudents_(data, user) {
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  if (!getHomeroomClassRecords_(user).some(function (row) { return String(row.classId || '').trim() === classId; })) {
    throw apiError_('FORBIDDEN', 'Kelas bukan tanggung jawab wali kelas ini.');
  }
  const students = getRows_('Siswa').filter(function (row) {
    return String(row.classId || '').trim() === classId && toBoolean_(row.isActive);
  });
  const seen = Object.create(null);
  students.forEach(function (row) {
    const id = String(row.studentId || '').trim();
    if (!id || seen[id]) {
      throw apiError_('DATA_INCONSISTENT', 'Daftar siswa tidak dapat ditampilkan karena ID siswa kosong atau terduplikasi pada kelas ini. Periksa sheet Siswa.');
    }
    seen[id] = true;
  });
  return { students: students };
}

function requirePKLSheetReady_() {
  const spreadsheet = getSpreadsheet_();
  if (!spreadsheet.getSheetByName('PenilaianPKL')) {
    throw apiError_(
      'PKL_SHEET_NOT_READY',
      'Sheet PenilaianPKL belum dibuat. Buka editor Apps Script, jalankan setupApp() satu kali, lalu deploy Web App dengan versi baru.'
    );
  }
}

function requireHomeroomPKLClass_(user, classId, academicYear) {
  const classRecord = getHomeroomClassRecords_(user).find(function (row) {
    return String(row.classId || '').trim() === String(classId || '').trim();
  });
  if (!classRecord) throw apiError_('FORBIDDEN', 'Kelas bukan tanggung jawab wali kelas ini.');
  if (String(classRecord.tingkat || '').toUpperCase() !== 'XII') {
    throw apiError_('FORBIDDEN', 'Penilaian PKL hanya tersedia untuk kelas XII.');
  }
  if (String(classRecord.academicYear || '').trim() && String(classRecord.academicYear).trim() !== String(academicYear || '').trim()) {
    throw apiError_('FORBIDDEN', 'Tahun ajaran penilaian PKL tidak sesuai dengan tahun ajaran kelas.');
  }
  return classRecord;
}

function pklPredicate_(nilaiAkhir) {
  if (Number(nilaiAkhir) >= 78) {
    return 'Tuntas / Sangat Baik — Mampu menerapkan etika kerja dan K3LH secara konsisten, menyelesaikan pekerjaan teknis sesuai POS industri, serta beradaptasi dengan alur kerja baru.';
  }
  return 'Perlu Pendampingan — Sudah menunjukkan sikap kerja dan kehadiran yang baik; perlu pendampingan lanjutan pada ketepatan prosedur teknis lanjutan dan dokumentasi kerja';
}

function getHomeroomPKLList_(data, user) {
  requirePKLSheetReady_();
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_({ academicYear: data.academicYear, semester: 'GANJIL' });
  if (String(data.semester || 'GANJIL').toUpperCase() !== 'GANJIL') {
    throw apiError_('VALIDATION_ERROR', 'Penilaian PKL hanya menggunakan rapor semester Ganjil.');
  }
  const classRecord = requireHomeroomPKLClass_(user, classId, term.academicYear);
  const students = getRows_('Siswa').filter(function (row) {
    return String(row.classId || '').trim() === classId && toBoolean_(row.isActive);
  });
  const seenStudents = Object.create(null);
  students.forEach(function (student) {
    const id = String(student.studentId || '').trim();
    if (!id || seenStudents[id]) {
      throw apiError_('DATA_INCONSISTENT', 'Data siswa kelas XII memiliki ID kosong atau ganda. Periksa sheet Siswa.');
    }
    seenStudents[id] = true;
  });
  const assessments = getRows_('PenilaianPKL').filter(function (row) {
    return String(row.classId || '').trim() === classId &&
      String(row.academicYear || '').trim() === term.academicYear &&
      String(row.semester || '').trim() === 'GANJIL';
  });
  const assessmentByStudent = Object.create(null);
  assessments.forEach(function (row) {
    const id = String(row.studentId || '').trim();
    // Catatan lama siswa yang sudah pindah/tidak aktif tidak ditampilkan pada kelas ini,
    // tetapi tetap dipertahankan di sheet sebagai arsip dan tidak dihapus otomatis.
    if (!seenStudents[id]) return;
    if (assessmentByStudent[id]) {
      throw apiError_('DATA_INCONSISTENT', 'Ditemukan data PKL ganda untuk seorang siswa. Periksa sheet PenilaianPKL sebelum mengubah nilai.');
    }
    const copy = Object.assign({}, row);
    delete copy._rowNumber;
    assessmentByStudent[id] = copy;
  });
  return {
    class: {
      classId: classRecord.classId,
      className: classRecord.className,
      tingkat: classRecord.tingkat,
      jurusanId: classRecord.jurusanId
    },
    term: term,
    locked: isSemesterLocked_(term.academicYear, 'GANJIL'),
    students: students.map(function (student) {
      return {
        student: student,
        pkl: assessmentByStudent[String(student.studentId || '').trim()] || null
      };
    })
  };
}

function saveHomeroomPKL_(data, user) {
  requirePKLSheetReady_();
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_({ academicYear: data.academicYear, semester: 'GANJIL' });
  if (String(data.semester || 'GANJIL').toUpperCase() !== 'GANJIL') {
    throw apiError_('VALIDATION_ERROR', 'Penilaian PKL hanya dapat disimpan untuk semester Ganjil.');
  }
  const owned = requireHomeroomStudent_(user, studentId, classId);
  requireHomeroomPKLClass_(user, classId, term.academicYear);
  const fields = [
    ['penguasaanTeori', 'Penguasaan Teori'],
    ['penguasaanPraktik', 'Penguasaan Praktik'],
    ['kualitasPekerjaan', 'Kualitas Pekerjaan'],
    ['maintenanceRepair', 'Maintenance & Repair'],
    ['disiplin', 'Disiplin'],
    ['kreatifMotivasi', 'Kreatif & Motivasi'],
    ['tanggungJawab', 'Tanggung Jawab'],
    ['keselamatanKerja', 'Keselamatan Kerja'],
    ['pembekalanPFM', 'Pembekalan / PFM'],
    ['bimbinganLaporan', 'Bimbingan Laporan'],
    ['laporan', 'Laporan'],
    ['presentasi', 'Presentasi']
  ];
  const scores = {};
  fields.forEach(function (field) {
    scores[field[0]] = asFiniteNumber_(data[field[0]], 'Nilai ' + field[1], 0, 100);
  });
  const scoreValues = fields.map(function (field) { return scores[field[0]]; });
  const nilaiAkhir = roundNumber_(scoreValues.reduce(function (sum, value) { return sum + value; }, 0) / scoreValues.length, 2);
  const record = Object.assign({
    pklId: makeId_(),
    studentId: studentId,
    classId: classId,
    academicYear: term.academicYear,
    semester: 'GANJIL',
    nilaiAkhir: nilaiAkhir,
    predikat: pklPredicate_(nilaiAkhir),
    createdAt: nowIso_(),
    updatedAt: nowIso_(),
    createdBy: user.userId,
    updatedBy: user.userId
  }, scores);

  return withWriteLock_(function () {
    assertSemesterOpen_(term.academicYear, 'GANJIL');
    const currentOwner = requireHomeroomStudent_(user, studentId, classId);
    requireHomeroomPKLClass_(user, classId, term.academicYear);
    const existingRows = getRows_('PenilaianPKL').filter(function (row) {
      return String(row.studentId || '').trim() === studentId &&
        String(row.classId || '').trim() === classId &&
        String(row.academicYear || '').trim() === term.academicYear &&
        String(row.semester || '').trim() === 'GANJIL';
    });
    if (existingRows.length > 1) {
      throw apiError_('DATA_INCONSISTENT', 'Data PKL siswa ini tercatat lebih dari satu kali. Periksa sheet PenilaianPKL.');
    }
    const previous = existingRows[0] || null;
    if (previous) record.createdBy = previous.createdBy || user.userId;
    const saved = upsertStudentRecord_('PenilaianPKL', 'pklId',
      ['studentId', 'classId', 'academicYear', 'semester'], record);
    try {
      addLog_(user, 'SAVE_PKL_ASSESSMENT', 'PenilaianPKL', saved.pklId, {
        studentId: studentId,
        classId: classId,
        academicYear: term.academicYear,
        nilaiAkhir: nilaiAkhir
      });
    } catch (auditError) {
      rollbackSingleRecordAfterAuditFailure_('PenilaianPKL', 'pklId', saved, previous, auditError, 'Penyimpanan penilaian PKL');
    }
    const clean = Object.assign({}, saved);
    delete clean._rowNumber;
    return { pkl: clean, student: currentOwner.student };
  });
}

function getGradeCompleteness_(data, homeroomUser) {
  const term = getActiveTerm_(data);
  const allowedClasses = homeroomUser ? getHomeroomClassRecords_(homeroomUser) : getReferenceRows_('Kelas').filter(function (row) { return toBoolean_(row.isActive); });
  const classIds = allowedClasses.map(function (row) { return String(row.classId || '').trim(); });
  const classIdSet = Object.create(null);
  classIds.forEach(function (id) {
    if (!id || classIdSet[id]) throw apiError_('DATA_INCONSISTENT', 'ID kelas kosong atau terduplikasi. Perbaiki sheet Kelas sebelum menghitung kelengkapan semester.');
    classIdSet[id] = true;
  });

  // Ambil snapshot sekali agar ringkasan tidak membaca sheet berulang kali
  // untuk setiap kelas, kelompok pilihan, dan peserta.
  const students = getRows_('Siswa').filter(function (row) {
    return classIdSet[String(row.classId || '').trim()] && toBoolean_(row.isActive);
  });
  const studentById = Object.create(null);
  students.forEach(function (student) {
    const id = String(student.studentId || '').trim();
    if (!id || studentById[id]) throw apiError_('DATA_INCONSISTENT', 'ID siswa kosong atau terduplikasi. Perbaiki sheet Siswa sebelum menghitung kelengkapan semester.');
    studentById[id] = student;
  });
  const participants = getRows_('PesertaMapelPilihan');
  const groups = getRows_('KelompokMapelPilihan').filter(function (row) { return toBoolean_(row.isActive); });
  const groupById = Object.create(null);
  groups.forEach(function (group) {
    const id = String(group.groupId || '').trim();
    if (!id || groupById[id]) throw apiError_('DATA_INCONSISTENT', 'ID kelompok mapel pilihan kosong atau terduplikasi. Perbaiki sheet KelompokMapelPilihan.');
    groupById[id] = group;
  });
  const participantKeys = Object.create(null);
  participants.forEach(function (participant) {
    const groupId = String(participant.groupId || '').trim();
    if (!groupById[groupId]) return;
    const studentId = String(participant.studentId || '').trim();
    const key = JSON.stringify([groupId, studentId]);
    if (!studentId || participantKeys[key]) {
      throw apiError_('DATA_INCONSISTENT', 'Peserta kelompok mapel pilihan memiliki ID siswa kosong atau keanggotaan ganda. Perbaiki sheet PesertaMapelPilihan.');
    }
    participantKeys[key] = true;
  });

  function groupMatchesAssignment_(group, assignment) {
    return Boolean(group) &&
      String(group.teacherId) === String(assignment.teacherId) &&
      String(group.subjectId) === String(assignment.subjectId) &&
      String(group.academicYear) === String(assignment.academicYear) &&
      String(group.semester) === String(assignment.semester);
  }
  function groupHasClassParticipant_(groupId, classId) {
    return participants.some(function (participant) {
      if (String(participant.groupId || '').trim() !== String(groupId || '').trim()) return false;
      const student = studentById[String(participant.studentId || '').trim()];
      return Boolean(student && String(student.classId || '').trim() === String(classId || '').trim());
    });
  }

  const assignments = getReferenceRows_('Pengampu').filter(function (row) {
    if (String(row.academicYear) !== term.academicYear || String(row.semester) !== term.semester) return false;
    if (classIdSet[String(row.classId || '').trim()]) return true;
    const group = groupById[String(row.classId || '').trim()];
    if (!groupMatchesAssignment_(group, row)) return false;
    return participants.some(function (participant) {
      if (String(participant.groupId || '').trim() !== String(group.groupId || '').trim()) return false;
      const student = studentById[String(participant.studentId || '').trim()];
      return Boolean(student);
    });
  });
  const assignmentKeys = Object.create(null);
  const assignmentIds = Object.create(null);
  assignments.forEach(function (assignment) {
    const assignmentId = String(assignment.assignmentId || '').trim();
    const keyParts = [assignment.teacherId, assignment.subjectId, assignment.classId, assignment.academicYear, assignment.semester]
      .map(function (value) { return String(value || '').trim(); });
    const key = JSON.stringify(keyParts);
    if (!assignmentId || assignmentIds[assignmentId] || keyParts.some(function (value) { return !value; }) || assignmentKeys[key]) {
      throw apiError_('DATA_INCONSISTENT', 'Penugasan guru memiliki ID kosong/duplikat atau data kunci yang tidak lengkap/ganda. Perbaiki sheet Pengampu sebelum menghitung kelengkapan semester.');
    }
    assignmentIds[assignmentId] = true;
    assignmentKeys[key] = true;
  });

  const grades = getRows_('Nilai').filter(function (row) {
    return String(row.academicYear || '').trim() === term.academicYear && String(row.semester || '').trim().toUpperCase() === term.semester;
  });
  const gradeByKey = Object.create(null);
  grades.forEach(function (grade) {
    const keyParts = [grade.classId, grade.studentId, grade.subjectId].map(function (value) {
      return String(value || '').trim();
    });
    if (keyParts.some(function (value) { return !value; })) {
      throw apiError_('DATA_INCONSISTENT', 'Ditemukan data nilai dengan ID kelas, siswa, atau mata pelajaran kosong. Periksa sheet Nilai sebelum mengunci semester.');
    }
    const key = JSON.stringify(keyParts);
    if (gradeByKey[key]) {
      throw apiError_('DATA_INCONSISTENT', 'Ditemukan data nilai ganda pada kelas, siswa, dan mata pelajaran yang sama. Periksa sheet Nilai sebelum mengunci semester.');
    }
    gradeByKey[key] = grade;
  });

  const result = allowedClasses.map(function (classRecord) {
    const classStudents = students.filter(function (student) {
      return String(student.classId || '').trim() === String(classRecord.classId || '').trim();
    });
    const classAssignments = assignments.filter(function (assignment) {
      if (String(assignment.classId) === String(classRecord.classId)) return true;
      const group = groupById[String(assignment.classId || '').trim()];
      return groupMatchesAssignment_(group, assignment) &&
        groupHasClassParticipant_(group.groupId, classRecord.classId);
    });
    let expected = 0;
    let finalized = 0;
    let drafts = 0;
    const subjectProgressById = Object.create(null);
    classAssignments.forEach(function (assignment) {
      const subjectId = String(assignment.subjectId || '').trim();
      if (!subjectProgressById[subjectId]) {
        const subjectRecord = findByIdCached_('Mapel', subjectId);
        subjectProgressById[subjectId] = {
          subjectId: subjectId,
          subjectName: subjectRecord ? String(subjectRecord.subjectName || '').trim() : 'Mata pelajaran',
          expected: 0,
          finalized: 0,
          drafts: 0
        };
      }
      const subjectProgress = subjectProgressById[subjectId];
      const group = groupById[String(assignment.classId || '').trim()];
      classStudents.forEach(function (student) {
        if (group && !participants.some(function (participant) {
          return String(participant.groupId || '').trim() === String(group.groupId || '').trim() &&
            String(participant.studentId || '').trim() === String(student.studentId || '').trim();
        })) return;
        expected += 1;
        subjectProgress.expected += 1;
        const gradeKey = JSON.stringify([
          String(classRecord.classId || '').trim(),
          String(student.studentId || '').trim(),
          subjectId
        ]);
        const grade = gradeByKey[gradeKey];
        if (grade && grade.status === 'FINAL') {
          finalized += 1;
          subjectProgress.finalized += 1;
        } else if (grade && grade.status === 'DRAFT') {
          drafts += 1;
          subjectProgress.drafts += 1;
        }
      });
    });
    const subjects = Object.keys(subjectProgressById).map(function (subjectId) {
      const item = subjectProgressById[subjectId];
      const entered = item.finalized + item.drafts;
      return {
        subjectId: item.subjectId,
        subjectName: item.subjectName || 'Mata pelajaran',
        expected: item.expected,
        finalized: item.finalized,
        drafts: item.drafts,
        missing: item.expected - entered,
        entered: entered
      };
    }).sort(function (a, b) {
      return a.subjectName.localeCompare(b.subjectName, 'id');
    });
    const major = findByIdCached_('Jurusan', classRecord.jurusanId);
    return {
      classId: classRecord.classId, className: classRecord.className, jurusan: major ? major.name : '',
      studentCount: classStudents.length, subjectCount: classAssignments.length, subjects: subjects, expected: expected,
      finalized: finalized, drafts: drafts, missing: expected - finalized - drafts,
      completionPercent: expected ? roundNumber_(finalized * 100 / expected, 1) : 0
    };
  });
  return { term: term, locked: isSemesterLocked_(term.academicYear, term.semester), classes: result };
}

function getHomeroomDashboard_(data, user) {
  const term = getActiveTerm_(data || {});
  const allowedClasses = getHomeroomClassRecords_(user);
  const classIds = Object.create(null);
  allowedClasses.forEach(function (item) { classIds[String(item.classId || '').trim()] = true; });

  const completeness = getGradeCompleteness_(term, user);
  const students = getRows_('Siswa').filter(function (row) {
    return classIds[String(row.classId || '').trim()] && toBoolean_(row.isActive);
  });
  const studentById = Object.create(null);
  students.forEach(function (student) { studentById[String(student.studentId || '').trim()] = student; });
  const grades = getRows_('Nilai').filter(function (row) {
    return String(row.academicYear) === term.academicYear &&
      String(row.semester) === term.semester &&
      Boolean(studentById[String(row.studentId || '').trim()]);
  });
  const finalGrades = grades.filter(function (row) {
    return String(row.status || '').toUpperCase() === 'FINAL' &&
      Number.isFinite(Number(row.finalScore)) && Number(row.finalScore) >= 0 && Number(row.finalScore) <= 100;
  });
  const finalScores = finalGrades.map(function (row) { return Number(row.finalScore); });
  const attendanceRows = getRows_('Absensi').filter(function (row) {
    return String(row.academicYear || '').trim() === term.academicYear && String(row.semester || '').trim().toUpperCase() === term.semester &&
      Boolean(studentById[String(row.studentId || '').trim()]);
  });
  const extracurricularRows = getRows_('Ekskul').filter(function (row) {
    return String(row.academicYear || '').trim() === term.academicYear && String(row.semester || '').trim().toUpperCase() === term.semester &&
      Boolean(studentById[String(row.studentId || '').trim()]);
  });
  const p5Rows = getRows_('P5').filter(function (row) {
    return String(row.academicYear || '').trim() === term.academicYear && String(row.semester || '').trim().toUpperCase() === term.semester &&
      Boolean(studentById[String(row.studentId || '').trim()]);
  });

  const distribution = [
    { label: 'A · 90–100', min: 90, max: 100, count: 0 },
    { label: 'B · 80–89', min: 80, max: 89.999, count: 0 },
    { label: 'C · 70–79', min: 70, max: 79.999, count: 0 },
    { label: 'D · 60–69', min: 60, max: 69.999, count: 0 },
    { label: 'E · <60', min: 0, max: 59.999, count: 0 }
  ];
  finalScores.forEach(function (score) {
    const band = distribution.find(function (item) { return score >= item.min && score <= item.max; });
    if (band) band.count += 1;
  });

  const attendance = attendanceRows.reduce(function (totals, row) {
    totals.sakitDays += Number(row.sakitDays || 0);
    totals.izinDays += Number(row.izinDays || 0);
    totals.alphaDays += Number(row.alphaDays || 0);
    if (Number(row.alphaDays || 0) > 0) totals.studentsWithAlpha += 1;
    if (Number(row.alphaDays || 0) >= 3) totals.studentsAlphaThreePlus += 1;
    return totals;
  }, { sakitDays: 0, izinDays: 0, alphaDays: 0, studentsWithAlpha: 0, studentsAlphaThreePlus: 0 });

  const predicates = { 'Sangat Baik': 0, 'Baik': 0, 'Cukup': 0, 'Kurang': 0 };
  const kokurikulerScores = [];
  const kokurikulerStudents = Object.create(null);
  p5Rows.forEach(function (row) {
    const level = String(row.achievementLevel || '').trim();
    if (Object.prototype.hasOwnProperty.call(predicates, level)) predicates[level] += 1;
    kokurikulerStudents[String(row.studentId)] = true;
    try {
      const dimension = JSON.parse(String(row.dimension || '{}'));
      const score = Number(dimension.finalScore);
      if (Number.isFinite(score) && score >= 0 && score <= 100) kokurikulerScores.push(score);
    } catch (error) { /* Data kokurikuler lama belum menyimpan komponen nilai. */ }
  });
  const extracurricularStudents = Object.create(null);
  extracurricularRows.forEach(function (row) { extracurricularStudents[String(row.studentId)] = true; });

  const classSummaries = (completeness.classes || []).map(function (item) {
    const classGrades = finalGrades.filter(function (grade) {
      const student = studentById[String(grade.studentId || '').trim()];
      return student && String(student.classId || '') === String(item.classId || '');
    });
    const classScores = classGrades.map(function (grade) { return Number(grade.finalScore); });
    const classAttendance = attendanceRows.filter(function (row) {
      return String(row.classId || '') === String(item.classId || '');
    });
    const classP5 = p5Rows.filter(function (row) { return String(row.classId || '') === String(item.classId || ''); });
    const classExtras = extracurricularRows.filter(function (row) { return String(row.classId || '') === String(item.classId || ''); });
    return Object.assign({}, item, {
      average: classScores.length ? roundNumber_(classScores.reduce(function (sum, score) { return sum + score; }, 0) / classScores.length, 2) : null,
      highest: classScores.length ? Math.max.apply(null, classScores) : null,
      lowest: classScores.length ? Math.min.apply(null, classScores) : null,
      alphaDays: classAttendance.reduce(function (sum, row) { return sum + Number(row.alphaDays || 0); }, 0),
      kokurikulerCount: classP5.length,
      extracurricularCount: classExtras.length
    });
  });

  const expected = (completeness.classes || []).reduce(function (sum, row) { return sum + Number(row.expected || 0); }, 0);
  const finalized = (completeness.classes || []).reduce(function (sum, row) { return sum + Number(row.finalized || 0); }, 0);
  const drafts = (completeness.classes || []).reduce(function (sum, row) { return sum + Number(row.drafts || 0); }, 0);
  const missing = (completeness.classes || []).reduce(function (sum, row) { return sum + Number(row.missing || 0); }, 0);
  const average = finalScores.length ? roundNumber_(finalScores.reduce(function (sum, score) { return sum + score; }, 0) / finalScores.length, 2) : null;
  const subjectAssignmentCount = (completeness.classes || []).reduce(function (sum, row) { return sum + Number(row.subjectCount || 0); }, 0);

  return {
    term: term,
    summary: {
      classCount: allowedClasses.length,
      studentCount: students.length,
      subjectAssignmentCount: subjectAssignmentCount,
      totalGradeEntries: expected,
      finalized: finalized,
      drafts: drafts,
      missing: missing,
      completionPercent: expected ? roundNumber_(finalized * 100 / expected, 1) : 0,
      finalGradeCount: finalScores.length,
      averageFinalScore: average,
      highestFinalScore: finalScores.length ? Math.max.apply(null, finalScores) : null,
      lowestFinalScore: finalScores.length ? Math.min.apply(null, finalScores) : null,
      kokurikulerCount: p5Rows.length,
      kokurikulerStudentCount: Object.keys(kokurikulerStudents).length,
      kokurikulerAverage: kokurikulerScores.length ? roundNumber_(kokurikulerScores.reduce(function (sum, score) { return sum + score; }, 0) / kokurikulerScores.length, 2) : null,
      extracurricularCount: extracurricularRows.length,
      extracurricularStudentCount: Object.keys(extracurricularStudents).length
    },
    distribution: distribution,
    attendance: attendance,
    kokurikulerPredicates: predicates,
    classes: classSummaries,
    locked: completeness.locked
  };
}

function homeroomP5ThemeSettingKey_(classId, term) {
  return 'homeroomP5Theme_' + String(classId || '') + '_' + String(term.academicYear || '') + '_' + String(term.semester || '');
}

function homeroomP5ThemeListFromValue_(value) {
  const raw = typeof value === 'string' ? value.trim() : '';
  if (!raw && (!value || typeof value !== 'object')) return [];
  let candidates = [];
  if (Array.isArray(value)) {
    candidates = value;
  } else if (value && typeof value === 'object') {
    if (Array.isArray(value.themes)) candidates = value.themes;
    else if (value.theme) candidates = [value.theme];
  } else {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) candidates = parsed;
      else if (parsed && Array.isArray(parsed.themes)) candidates = parsed.themes;
      else if (parsed && parsed.theme) candidates = [parsed.theme];
      else candidates = [raw];
    } catch (error) {
      candidates = [raw];
    }
  }
  const seen = Object.create(null);
  return candidates.map(function (item) {
    return String(item === null || item === undefined ? '' : item).trim().replace(/\s+/g, ' ');
  }).filter(function (item) {
    if (!item || item.length > 150) return false;
    const key = item.toLowerCase();
    if (seen[key]) return false;
    seen[key] = true;
    return true;
  }).slice(0, 10);
}

function getHomeroomP5Theme_(data, user) {
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  const classRecord = getHomeroomClassRecords_(user).find(function (item) {
    return String(item.classId || '') === classId;
  });
  if (!classRecord) throw apiError_('FORBIDDEN', 'Kelas bukan tanggung jawab wali kelas ini.');
  const settings = getSettingsObject_();
  const savedValue = settings[homeroomP5ThemeSettingKey_(classId, term)] || '';
  const savedThemes = homeroomP5ThemeListFromValue_(savedValue);
  const historicalThemes = getRows_('P5').filter(function (row) {
    return String(row.classId) === classId && String(row.academicYear) === term.academicYear &&
      String(row.semester) === term.semester && String(row.theme || '').trim();
  }).map(function (row) { return String(row.theme || '').trim(); });
  const themes = homeroomP5ThemeListFromValue_(JSON.stringify(savedThemes.concat(historicalThemes)));
  return { theme: themes[0] || '', themes: themes, configured: Boolean(savedValue), term: term };
}

function saveHomeroomP5Theme_(data, user) {
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  const rawThemes = Array.isArray(data.themes) ? data.themes : (data.theme ? [data.theme] : []);
  const themes = homeroomP5ThemeListFromValue_(JSON.stringify(rawThemes));
  if (!themes.length) throw apiError_('VALIDATION_ERROR', 'Tambahkan setidaknya satu tema kokurikuler.');
  if (rawThemes.length > 10 || themes.length !== rawThemes.filter(function (item) { return String(item || '').trim(); }).length) {
    throw apiError_('VALIDATION_ERROR', 'Daftar tema maksimal 10 tema dan tidak boleh kosong atau duplikat.');
  }
  const classRecord = getHomeroomClassRecords_(user).find(function (item) {
    return String(item.classId || '') === classId;
  });
  if (!classRecord) throw apiError_('FORBIDDEN', 'Kelas bukan tanggung jawab wali kelas ini.');
  return withWriteLock_(function () {
    assertSemesterOpen_(term.academicYear, term.semester);
    const currentClass = getHomeroomClassRecords_(user).find(function (item) {
      return String(item.classId || '') === classId;
    });
    if (!currentClass) throw apiError_('FORBIDDEN', 'Kelas bukan tanggung jawab wali kelas ini.');
    const key = homeroomP5ThemeSettingKey_(classId, term);
    const previous = findByField_('Pengaturan', 'settingKey', key, true);
    const serializedThemes = JSON.stringify({ version: 2, themes: themes });
    try {
      putSetting_(key, serializedThemes, 'STRING', user.userId);
      addLog_(user, 'UPDATE_KOKURIKULER_THEME', 'Pengaturan', key, { classId: classId, academicYear: term.academicYear, semester: term.semester, themeCount: themes.length });
    } catch (writeError) {
      try {
        if (previous) writeRecord_('Pengaturan', previous._rowNumber, previous);
        else {
          const inserted = findByField_('Pengaturan', 'settingKey', key, true);
          if (inserted) deleteRecord_('Pengaturan', inserted._rowNumber);
        }
        invalidateReferenceCache_('Pengaturan');
      } catch (rollbackError) {
        throw apiError_('SAVE_INCONSISTENT', 'Tema kokurikuler gagal disimpan dan pemulihan tidak tuntas. Periksa sheet Pengaturan.');
      }
      throw apiError_('AUDIT_LOG_FAILED', 'Tema kokurikuler dibatalkan karena audit log gagal. Data sebelumnya telah dipulihkan.');
    }
    return { theme: themes[0] || '', themes: themes, configured: true };
  });
}

function rollbackSingleRecordAfterAuditFailure_(sheetName, primaryKey, saved, previous, auditError, label) {
  try {
    if (previous) {
      writeRecord_(sheetName, previous._rowNumber, previous);
    } else {
      const inserted = findUniqueEntityById_(sheetName, saved[primaryKey]);
      if (inserted) deleteRecord_(sheetName, inserted._rowNumber);
    }
  } catch (rollbackError) {
    throw apiError_('SAVE_INCONSISTENT', label + ' tersimpan tetapi audit log gagal dan pemulihan juga gagal. Periksa data sebelum mencoba ulang. Detail: ' +
      (auditError && auditError.message ? auditError.message : String(auditError)) + ' / Pemulihan: ' +
      (rollbackError && rollbackError.message ? rollbackError.message : String(rollbackError)));
  }
  throw apiError_('AUDIT_LOG_FAILED', label + ' dibatalkan karena audit log gagal. Data sebelumnya telah dipulihkan.');
}

function upsertStudentRecord_(sheetName, primaryKey, uniqueFields, record) {
  const matches = getRows_(sheetName).filter(function (row) {
    return uniqueFields.every(function (field) { return String(row[field] === null || row[field] === undefined ? '' : row[field]).trim() === String(record[field] === null || record[field] === undefined ? '' : record[field]).trim(); });
  });
  if (matches.length > 1) {
    throw apiError_('DATA_INCONSISTENT', 'Ditemukan lebih dari satu catatan untuk siswa dan semester ini pada sheet ' + sheetName + '. Periksa data ganda sebelum menyimpan.');
  }
  const existing = matches[0] || null;
  if (existing) {
    record[primaryKey] = existing[primaryKey];
    record.createdAt = existing.createdAt;
    writeRecord_(sheetName, existing._rowNumber, record);
    return record;
  }
  record[primaryKey] = record[primaryKey] || makeId_();
  appendRecords_(sheetName, [record]);
  return record;
}

function saveAttendance_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  requireHomeroomStudent_(user, studentId, classId);
  const attendanceDays = {
    sakitDays: asFiniteNumber_(data.sakitDays, 'Jumlah sakit', 0, 366),
    izinDays: asFiniteNumber_(data.izinDays, 'Jumlah izin', 0, 366),
    alphaDays: asFiniteNumber_(data.alphaDays, 'Jumlah alpa', 0, 366)
  };
  if (Object.keys(attendanceDays).some(function (key) { return !Number.isInteger(attendanceDays[key]); })) {
    throw apiError_('VALIDATION_ERROR', 'Jumlah hari sakit, izin, dan tanpa keterangan harus berupa bilangan bulat.');
  }
  const record = Object.assign({
    studentId: studentId, classId: classId, academicYear: term.academicYear, semester: term.semester,
    updatedAt: nowIso_(), updatedBy: user.userId
  }, attendanceDays);
  return withWriteLock_(function () {
    assertSemesterOpen_(term.academicYear, term.semester);
    // Hak akses diperiksa ulang di dalam lock untuk mencegah perubahan kelas/penugasan saat menunggu.
    requireHomeroomStudent_(user, studentId, classId);
    const previous = getRows_('Absensi').find(function (row) {
      return String(row.studentId === null || row.studentId === undefined ? '' : row.studentId).trim() === studentId.trim() &&
        String(row.classId === null || row.classId === undefined ? '' : row.classId).trim() === classId.trim() &&
        String(row.academicYear === null || row.academicYear === undefined ? '' : row.academicYear).trim() === String(term.academicYear).trim() &&
        String(row.semester === null || row.semester === undefined ? '' : row.semester).trim() === String(term.semester).trim();
    });
    const saved = upsertStudentRecord_('Absensi', 'attendanceId', ['studentId', 'classId', 'academicYear', 'semester'], record);
    try {
      addLog_(user, 'SAVE_ATTENDANCE', 'Absensi', saved.attendanceId, { studentId: studentId });
    } catch (auditError) {
      rollbackSingleRecordAfterAuditFailure_('Absensi', 'attendanceId', saved, previous, auditError, 'Penyimpanan absensi');
    }
    return { attendance: saved };
  });
}

function saveExtracurricular_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  requireHomeroomStudent_(user, studentId, classId);
  const activityName = requiredString_(data.activityName, 'Nama ekstrakurikuler', 150);
  const achievement = String(data.achievement || '').trim();
  const allowedPredicates = ['Sangat Baik', 'Baik', 'Cukup', 'Kurang'];
  const now = nowIso_();
  return withWriteLock_(function () {
    assertSemesterOpen_(term.academicYear, term.semester);
    // Hak akses diperiksa ulang di dalam lock untuk mencegah perubahan kelas/penugasan saat menunggu.
    requireHomeroomStudent_(user, studentId, classId);
    let record;
    let previous = null;
    if (data.extracurricularId) {
      const current = findUniqueEntityById_('Ekskul', data.extracurricularId);
      previous = current;
      if (!current || String(current.studentId) !== String(studentId) || String(current.classId) !== String(classId) || String(current.academicYear) !== String(term.academicYear) || String(current.semester) !== String(term.semester)) throw apiError_('FORBIDDEN', 'Data ekstrakurikuler tidak dapat diubah.');
      if (allowedPredicates.indexOf(achievement) === -1 && achievement !== String(current.achievement || '').trim()) {
        throw apiError_('VALIDATION_ERROR', 'Pilih predikat ekstrakurikuler: Sangat Baik, Baik, Cukup, atau Kurang.');
      }
      record = Object.assign({}, current, { activityName: activityName, achievement: achievement, description: String(data.description || ''), updatedAt: now });
      writeRecord_('Ekskul', current._rowNumber, record);
    } else {
      if (allowedPredicates.indexOf(achievement) === -1) {
        throw apiError_('VALIDATION_ERROR', 'Pilih salah satu predikat ekstrakurikuler: Sangat Baik, Baik, Cukup, atau Kurang.');
      }
      record = { extracurricularId: makeId_(), studentId: studentId, classId: classId, academicYear: term.academicYear,
        semester: term.semester, activityName: activityName, achievement: achievement, description: String(data.description || ''),
        createdAt: now, updatedAt: now, createdBy: user.userId };
      appendRecords_('Ekskul', [record]);
    }
    try {
      addLog_(user, 'SAVE_EXTRACURRICULAR', 'Ekskul', record.extracurricularId, { studentId: studentId });
    } catch (auditError) {
      rollbackSingleRecordAfterAuditFailure_('Ekskul', 'extracurricularId', record, previous, auditError, 'Penyimpanan ekstrakurikuler');
    }
    return { extracurricular: record };
  });
}

function generateKokurikulerNarrative_(data) {
  const studentRecord = findUniqueEntityById_('Siswa', data.studentId);
  const student = String(studentRecord && studentRecord.fullName || data.studentName || 'Peserta didik').trim();
  const theme = requiredString_(data.theme, 'Tema kegiatan', 150);
  const level = requiredString_(data.achievementLevel, 'Predikat kokurikuler', 50);
  if (['Sangat Baik', 'Baik', 'Cukup', 'Kurang'].indexOf(level) === -1) {
    throw apiError_('VALIDATION_ERROR', 'Predikat kokurikuler tidak valid.');
  }

  const hasScores = data.processScore !== undefined && data.productScore !== undefined && data.reflectionScore !== undefined;
  if (hasScores) {
    const processScore = asFiniteNumber_(data.processScore, 'Nilai Proses', 0, 100);
    const productScore = asFiniteNumber_(data.productScore, 'Nilai Produk/Karya', 0, 100);
    const reflectionScore = asFiniteNumber_(data.reflectionScore, 'Nilai Refleksi', 0, 100);
    const finalScore = roundNumber_(processScore * 0.4 + productScore * 0.35 + reflectionScore * 0.25, 2);
    const narrative = 'Ananda ' + student + ' menunjukkan capaian ' + level.toLowerCase() +
      ' pada tema ' + theme + '. Nilai akhir ' + finalScore +
      ' diperoleh dari nilai proses ' + processScore + ', produk/karya ' + productScore +
      ', dan refleksi ' + reflectionScore + '.';
    const special = String(data.specialNote || '').trim().replace(/[.!?]+$/, '');
    return (narrative + (special ? ' ' + special + '.' : '')).split(/\s+/).slice(0, 50).join(' ').replace(/[ ,;:.]+$/, '.') ;
  }

  // Dukungan untuk catatan kokurikuler lama yang masih memakai dimensi fokus/pengembangan.
  const main = String(data.mainDimension || '').trim();
  const growth = String(data.growthDimension || '').trim();
  const opening = level === 'Sangat Baik' ? 'menunjukkan capaian yang sangat baik' :
    level === 'Baik' ? 'menunjukkan capaian yang baik' :
    level === 'Cukup' ? 'menunjukkan capaian yang cukup dan terus berkembang' :
    'sedang mengembangkan capaian dan masih memerlukan pendampingan';
  const first = 'Ananda ' + student + ' ' + opening + ' dalam kegiatan ' + theme +
    (main ? ', terutama pada dimensi ' + main : '') + '.';
  const middle = growth ? ' Ke depan, Ananda perlu terus mengasah dimensi ' + growth + ' melalui latihan dan keterlibatan aktif.' : '';
  const special = String(data.specialNote || '').trim().replace(/[.!?]+$/, '');
  return (first + middle + (special ? ' ' + special + '.' : '')).split(/\s+/).slice(0, 50).join(' ').replace(/[ ,;:.]+$/, '.') ;
}

function generateHomeroomNarrative_(studentId, classId, term) {
  const student = findUniqueEntityById_('Siswa', studentId);
  const grades = getRows_('Nilai').filter(function (row) {
    return String(row.studentId) === studentId && String(row.classId) === classId &&
      String(row.academicYear || '').trim() === term.academicYear && String(row.semester || '').trim().toUpperCase() === term.semester &&
      String(row.status || '').toUpperCase() === 'FINAL';
  }).map(function (row) { return Number(row.finalScore); }).filter(function (score) {
    return Number.isFinite(score) && score >= 0 && score <= 100;
  });
  const average = grades.length ? grades.reduce(function (sum, score) { return sum + score; }, 0) / grades.length : null;
  const attendanceRows = getRows_('Absensi').filter(function (row) {
    return String(row.studentId) === studentId && String(row.classId) === classId &&
      String(row.academicYear || '').trim() === term.academicYear && String(row.semester || '').trim().toUpperCase() === term.semester;
  });
  const alpha = attendanceRows.length ? Number(attendanceRows[0].alphaDays || 0) : 0;
  const p5Rows = getRows_('P5').filter(function (row) {
    return String(row.studentId) === studentId && String(row.classId) === classId &&
      String(row.academicYear || '').trim() === term.academicYear && String(row.semester || '').trim().toUpperCase() === term.semester;
  });
  const predicates = Object.create(null);
  p5Rows.forEach(function (row) {
    const value = String(row.achievementLevel || '').trim();
    if (value) predicates[value] = true;
  });
  const predicateList = Object.keys(predicates);
  const kokurikulerText = predicateList.length ? ' Predikat kokurikuler: ' + predicateList.join(', ') + '.' : '';
  const name = String(student && student.fullName || 'Ananda').trim();
  if (alpha >= 3) {
    return 'Ananda ' + name + ', tingkatkan kedisiplinan kehadiran di sekolah agar tidak tertinggal materi praktik maupun teori. Biasakan hadir tepat waktu dan tunjukkan tanggung jawab sebagai calon tenaga kerja yang andal.' + kokurikulerText;
  }
  if (average === null) {
    return 'Ananda ' + name + ', terus ikuti kegiatan pembelajaran dengan tekun. Kelengkapan nilai rapor masih perlu diperiksa agar perkembangan belajar dapat dinilai secara menyeluruh.' + kokurikulerText;
  }
  if (average >= 85) {
    return 'Ananda ' + name + ', pertahankan prestasi akademik dan kedisiplinan yang sudah sangat baik. Terus kembangkan tanggung jawab serta jadilah teladan positif bagi teman-teman.' + kokurikulerText;
  }
  if (average >= 75 && average <= 84) {
    return 'Ananda ' + name + ', usaha belajar sudah baik. Tingkatkan ketekunan dan fokus dalam pembelajaran serta praktik agar semakin siap menghadapi dunia kerja.' + kokurikulerText;
  }
  return 'Ananda ' + name + ', jangan mudah menyerah dalam belajar. Lebih aktiflah bertanya, rajin mengulang materi, dan terus latih keterampilan agar berkembang serta siap menghadapi dunia kerja.' + kokurikulerText;
}

function saveP5_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  const owned = requireHomeroomStudent_(user, studentId, classId);
  const processScore = asFiniteNumber_(data.processScore, 'Nilai Proses', 0, 100);
  const productScore = asFiniteNumber_(data.productScore, 'Nilai Produk/Karya', 0, 100);
  const reflectionScore = asFiniteNumber_(data.reflectionScore, 'Nilai Refleksi', 0, 100);
  const finalScore = roundNumber_(processScore * 0.4 + productScore * 0.35 + reflectionScore * 0.25, 2);
  const mainDimension = String(data.mainDimension || '').trim();
  const growthDimension = String(data.growthDimension || '').trim();
  const level = requiredString_(data.achievementLevel, 'Predikat kokurikuler', 50);
  if (['Sangat Baik', 'Baik', 'Cukup', 'Kurang'].indexOf(level) === -1) {
    throw apiError_('VALIDATION_ERROR', 'Predikat kokurikuler tidak valid.');
  }

  return withWriteLock_(function () {
    assertSemesterOpen_(term.academicYear, term.semester);
    const currentOwner = requireHomeroomStudent_(user, studentId, classId);
    const settings = getSettingsObject_();
    const sharedThemeValue = settings[homeroomP5ThemeSettingKey_(classId, term)] || '';
    const sharedThemes = homeroomP5ThemeListFromValue_(sharedThemeValue);
    const requestedTheme = requiredString_(data.theme, 'Tema kegiatan', 150);
    if (sharedThemes.length && sharedThemes.map(function (item) { return item.toLowerCase(); }).indexOf(requestedTheme.toLowerCase()) === -1) {
      throw apiError_('VALIDATION_ERROR', 'Tema tidak ditemukan dalam daftar tema kelas. Simpan daftar tema terlebih dahulu.');
    }
    const theme = requestedTheme;
    const dimension = JSON.stringify({
      mainDimension: mainDimension,
      growthDimension: growthDimension,
      processScore: processScore,
      productScore: productScore,
      reflectionScore: reflectionScore,
      finalScore: finalScore
    });
    const record = {
      p5Id: data.p5Id ? requiredString_(data.p5Id, 'ID kokurikuler', 100) : makeId_(),
      studentId: studentId,
      classId: classId,
      academicYear: term.academicYear,
      semester: term.semester,
      theme: theme,
      dimension: dimension,
      achievementLevel: level,
      description: generateKokurikulerNarrative_({
        studentId: studentId,
        studentName: currentOwner.student.fullName,
        theme: theme,
        achievementLevel: level,
        processScore: processScore,
        productScore: productScore,
        reflectionScore: reflectionScore,
        specialNote: data.specialNote || ''
      }),
      createdAt: nowIso_(),
      updatedAt: nowIso_(),
      createdBy: user.userId
    };
    let previous = null;
    let current = null;
    if (data.p5Id) {
      current = findUniqueEntityById_('P5', data.p5Id);
      if (!current || String(current.studentId) !== String(studentId) || String(current.classId) !== String(classId) ||
          String(current.academicYear) !== String(term.academicYear) || String(current.semester) !== String(term.semester)) {
        throw apiError_('FORBIDDEN', 'Data kokurikuler tidak dapat diubah.');
      }
    } else {
      const sameTheme = getRows_('P5').filter(function (row) {
        return String(row.studentId) === studentId && String(row.classId) === classId &&
          String(row.academicYear || '').trim() === term.academicYear && String(row.semester || '').trim().toUpperCase() === term.semester &&
          String(row.theme || '').trim().toLowerCase() === theme.toLowerCase();
      });
      if (sameTheme.length > 1) {
        throw apiError_('DATA_INCONSISTENT', 'Ditemukan data kokurikuler ganda untuk tema ' + theme + '. Periksa sheet P5.');
      }
      current = sameTheme[0] || null;
    }
    if (current) {
      previous = current;
      record.p5Id = current.p5Id;
      record.createdAt = current.createdAt;
      record.createdBy = current.createdBy;
      writeRecord_('P5', current._rowNumber, record);
    } else {
      appendRecords_('P5', [record]);
    }
    try {
      addLog_(user, 'SAVE_P5', 'P5', record.p5Id, {
        studentId: studentId,
        finalScore: finalScore,
        processScore: processScore,
        productScore: productScore,
        reflectionScore: reflectionScore
      });
    } catch (auditError) {
      rollbackSingleRecordAfterAuditFailure_('P5', 'p5Id', record, previous, auditError, 'Penyimpanan kokurikuler');
    }
    return { p5: record, finalScore: finalScore };
  });
}

function saveHomeroomNote_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  requireHomeroomStudent_(user, studentId, classId);
  const note = String(data.note || '').trim() || generateHomeroomNarrative_(studentId, classId, term);
  if (note.length > 2000) throw apiError_('VALIDATION_ERROR', 'Catatan wali kelas maksimal 2.000 karakter.');
  const record = {
    noteId: makeId_(), studentId: studentId, classId: classId, academicYear: term.academicYear,
    semester: term.semester, homeroomTeacherId: user.userId, note: note, createdAt: nowIso_(), updatedAt: nowIso_()
  };
  return withWriteLock_(function () {
    assertSemesterOpen_(term.academicYear, term.semester);
    // Hak akses diperiksa ulang di dalam lock untuk mencegah perubahan kelas/penugasan saat menunggu.
    requireHomeroomStudent_(user, studentId, classId);
    const previous = getRows_('CatatanWali').find(function (row) {
      return String(row.studentId === null || row.studentId === undefined ? '' : row.studentId).trim() === studentId.trim() &&
        String(row.classId === null || row.classId === undefined ? '' : row.classId).trim() === classId.trim() &&
        String(row.academicYear === null || row.academicYear === undefined ? '' : row.academicYear).trim() === String(term.academicYear).trim() &&
        String(row.semester === null || row.semester === undefined ? '' : row.semester).trim() === String(term.semester).trim();
    });
    const saved = upsertStudentRecord_('CatatanWali', 'noteId', ['studentId', 'classId', 'academicYear', 'semester'], record);
    try {
      addLog_(user, 'SAVE_HOMEROOM_NOTE', 'CatatanWali', saved.noteId, { studentId: studentId });
    } catch (auditError) {
      rollbackSingleRecordAfterAuditFailure_('CatatanWali', 'noteId', saved, previous, auditError, 'Penyimpanan catatan wali kelas');
    }
    return { note: saved };
  });
}

function homeroomProfileSettingKey_(userId, field) {
  return 'homeroomProfile_' + String(userId) + '_' + field;
}

function getHomeroomProfileForUser_(profileUser) {
  const settings = getSettingsObject_();
  return {
    idType: String(settings[homeroomProfileSettingKey_(profileUser.userId, 'idType')] || 'NIP'),
    idNumber: String(settings[homeroomProfileSettingKey_(profileUser.userId, 'idNumber')] || '')
  };
}

function getHomeroomProfile_(user) {
  return getHomeroomProfileForUser_(user);
}

function requireHomeroomProfileTargetUser_(data) {
  const targetUserId = requiredString_(data.userId, 'ID wali kelas', 100);
  const targetUser = findUniqueUserByField_('userId', targetUserId, false);
  if (!targetUser) throw apiError_('NOT_FOUND', 'Akun guru atau wali kelas tidak ditemukan.');
  const roles = parseJsonArray_(targetUser.roles);
  if (roles.indexOf('WALI_KELAS') === -1) {
    throw apiError_('FORBIDDEN', 'Identitas rapor hanya dapat dikelola untuk akun yang memiliki peran Wali Kelas.');
  }
  return targetUser;
}

function getAdminHomeroomProfile_(data) {
  const targetUser = requireHomeroomProfileTargetUser_(data);
  return {
    user: publicUser_(targetUser),
    profile: getHomeroomProfileForUser_(targetUser)
  };
}

function saveHomeroomProfileForUser_(data, profileUser, actor, auditAction) {
  const idType = String(data.idType || '').trim().toUpperCase();
  const idNumber = String(data.idNumber || '').trim();
  if (['NIP', 'NUPTK'].indexOf(idType) === -1) {
    throw apiError_('VALIDATION_ERROR', 'Pilih jenis identitas NIP atau NUPTK.');
  }
  if (idNumber.length > 30 || (idNumber && !/^[0-9./ -]+$/.test(idNumber))) {
    throw apiError_('VALIDATION_ERROR', 'Nomor NIP/NUPTK tidak valid. Gunakan angka dan pemisah yang sesuai.');
  }
  return withWriteLock_(function () {
    // Key tetap memakai userId guru yang sama seperti penyimpanan lama.
    // Memindahkan pengelolaan ke Admin tidak memindahkan atau menghapus nilai yang sudah ada.
    const typeKey = homeroomProfileSettingKey_(profileUser.userId, 'idType');
    const numberKey = homeroomProfileSettingKey_(profileUser.userId, 'idNumber');
    const previous = [
      findByField_('Pengaturan', 'settingKey', typeKey, true),
      findByField_('Pengaturan', 'settingKey', numberKey, true)
    ];
    try {
      putSetting_(typeKey, idType, 'STRING', actor.userId);
      putSetting_(numberKey, idNumber, 'STRING', actor.userId);
      addLog_(actor, auditAction || 'UPDATE_PROFILE', 'Users', profileUser.userId, {
        targetUserId: profileUser.userId,
        fields: ['idType', 'idNumber']
      });
    } catch (writeError) {
      const rollbackErrors = [];
      [numberKey, typeKey].forEach(function (key, index) {
        const oldRow = previous[index === 0 ? 1 : 0];
        try {
          if (oldRow) {
            writeRecord_('Pengaturan', oldRow._rowNumber, oldRow);
          } else {
            const inserted = findByField_('Pengaturan', 'settingKey', key, true);
            if (inserted) deleteRecord_('Pengaturan', inserted._rowNumber);
          }
        } catch (rollbackError) {
          rollbackErrors.push(rollbackError && rollbackError.message ? rollbackError.message : String(rollbackError));
        }
      });
      invalidateReferenceCache_('Pengaturan');
      if (rollbackErrors.length) {
        throw apiError_('SAVE_INCONSISTENT', 'Pembaruan profil wali kelas gagal dan pemulihan tidak tuntas. Periksa kembali identitas profil. Detail: ' +
          (writeError && writeError.message ? writeError.message : String(writeError)) + ' / Pemulihan: ' + rollbackErrors.join('; '));
      }
      throw apiError_('AUDIT_LOG_FAILED', 'Pembaruan profil dibatalkan karena penyimpanan atau audit log gagal. Data sebelumnya telah dipulihkan.');
    }
    return { profile: { idType: idType, idNumber: idNumber } };
  });
}

function updateHomeroomProfile_(data, user) {
  return saveHomeroomProfileForUser_(data, user, user, 'UPDATE_PROFILE');
}

function updateAdminHomeroomProfile_(data, actor) {
  const targetUser = requireHomeroomProfileTargetUser_(data);
  return {
    user: publicUser_(targetUser),
    ...saveHomeroomProfileForUser_(data, targetUser, actor, 'ADMIN_UPDATE_HOMEROOM_PROFILE')
  };
}

function getStudentReport_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  const owned = requireHomeroomStudent_(user, studentId, classId);
  return buildStudentReport_(studentId, classId, term, owned);
}

/**
 * Pratinjau rapor lengkap untuk guru mapel.
 * Guru hanya dapat membaca rapor siswa yang berada pada kelas/kelompok
 * yang memang menjadi penugasannya pada semester aktif.
 */
function getTeacherStudentReport_(data, user) {
  const assignmentClassId = requiredString_(data.assignmentClassId || data.classId, 'ID kelas/kelompok penugasan', 100);
  const subjectId = requiredString_(data.subjectId, 'ID mata pelajaran', 100);
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const term = getActiveTerm_(data);

  requireTeacherAssignment_(user, assignmentClassId, subjectId, term, studentId);
  const student = findUniqueEntityById_('Siswa', studentId);
  if (!student || !toBoolean_(student.isActive)) {
    throw apiError_('NOT_FOUND', 'Siswa aktif tidak ditemukan.');
  }
  const classId = String(student.classId || '');
  const classRecord = classId ? findUniqueEntityById_('Kelas', classId) : null;
  if (!classRecord || !toBoolean_(classRecord.isActive)) {
    throw apiError_('FORBIDDEN', 'Data kelas siswa tidak tersedia.');
  }
  const electiveGroup = electiveGroupById_(assignmentClassId);
  if (!electiveGroup && String(assignmentClassId) !== classId) {
    throw apiError_('FORBIDDEN', 'Siswa bukan bagian dari kelas penugasan guru ini.');
  }
  return buildStudentReport_(studentId, classId, term, { student: student, classRecord: classRecord }, {
    subjectId: subjectId,
    teacherId: user.userId,
    assignmentClassId: assignmentClassId
  });
}

function normalizeMergedSubjectKey_(value) {
  return String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function getMergedSubjectDefinitionsForClass_(classRecord) {
  if (!classRecord || String(classRecord.tingkat || '').toUpperCase() !== 'X') return [];
  const major = classRecord.jurusanId ? findUniqueEntityById_('Jurusan', classRecord.jurusanId) : null;
  const majorCode = normalizeMergedSubjectKey_(major ? major.code : '');
  const definitions = [
    {
      id: 'X_IPAS',
      name: 'PIPAS',
      majorCodes: ['*'],
      subjectGroup: 'UMUM',
      sources: [
        { label: 'Kimia', aliases: ['KIMIA', 'KIM'] },
        { label: 'Fisika', aliases: ['FISIKA', 'FIS'] }
      ]
    },
    {
      id: 'X_RPL_DASAR',
      name: 'Dasar-dasar Pemrograman Perangkat Lunak dan Gim',
      majorCodes: ['RPL', 'PPLG'],
      subjectGroup: 'DASAR_PROGRAM_KEAHLIAN',
      sources: [
        { label: 'Pemrograman Dasar', aliases: ['PEMROGRAMANDASAR'] },
        { label: 'Sistem Komputer', aliases: ['SISTEMKOMPUTER', 'SISKOM'] }
      ]
    },
    {
      id: 'X_TKR_DASAR',
      name: 'Dasar-dasar Teknik Kendaraan Ringan',
      majorCodes: ['TKR'],
      subjectGroup: 'DASAR_PROGRAM_KEAHLIAN',
      sources: [
        { label: 'Teknik Dasar Otomotif', aliases: ['TEKNIKDASAROTOMOTIF'] },
        { label: 'Gambar Teknik Otomotif', aliases: ['GAMBARTEKNIKOTOMOTIF', 'GTO'] },
        { label: 'Pekerjaan Dasar Teknik Otomotif', aliases: ['PEKERJAANDASARTEKNIKOTOMOTIF', 'PDTO'] }
      ]
    },
    {
      id: 'X_TPM_DASAR',
      name: 'Dasar-dasar Teknik Mesin',
      majorCodes: ['TPM'],
      subjectGroup: 'DASAR_PROGRAM_KEAHLIAN',
      sources: [
        { label: 'PDTM', aliases: ['PDTM', 'PEKERJAANDASARTEKNIKMESIN'] },
        { label: 'DPTM', aliases: ['DPTM', 'DASARPERANCANGANTEKNIKMESIN'] },
        { label: 'GTM', aliases: ['GTM', 'GAMBARTEKNIKMESIN'] }
      ]
    }
  ];
  return definitions.filter(function (group) {
    return group.majorCodes.indexOf('*') !== -1 || group.majorCodes.indexOf(majorCode) !== -1;
  });
}

function getMergedSourceCandidates_(source, classRecord, subjectRows) {
  const aliases = source.aliases.map(normalizeMergedSubjectKey_);
  const candidates = subjectRows.filter(function (subject) {
    const subjectMajorId = String(subject.jurusanId || '').trim();
    const isSharedOrClassMajor = !subjectMajorId || subjectMajorId === String(classRecord.jurusanId || '').trim();
    if (!isSharedOrClassMajor) return false;
    const nameKey = normalizeMergedSubjectKey_(subject.subjectName);
    const codeKey = normalizeMergedSubjectKey_(subject.code);
    return aliases.indexOf(nameKey) !== -1 || aliases.indexOf(codeKey) !== -1;
  });
  const classSpecific = candidates.filter(function (subject) {
    return String(subject.jurusanId || '').trim() === String(classRecord.jurusanId || '').trim() && String(subject.jurusanId || '').trim() !== '';
  });
  const shared = candidates.filter(function (subject) { return !String(subject.jurusanId || '').trim(); });
  return classSpecific.length ? classSpecific : shared;
}

function resolveMergedSourceSubjects_(definition, classRecord, subjectRows) {
  return definition.sources.map(function (source) {
    const selected = getMergedSourceCandidates_(source, classRecord, subjectRows);
    if (selected.length !== 1) {
      throw apiError_('DATA_INCONSISTENT',
        'Kelompok rapor ' + definition.name + ' belum dapat diproses: sumber ' + source.label +
        (selected.length > 1 ? ' terdaftar lebih dari satu kali.' : ' belum ditemukan pada data Mapel.') +
        ' Periksa nama/kode mapel dan jurusannya tanpa mengubah nilai sumber.');
    }
    return selected[0];
  });
}

/**
 * Bot perangkuman TP lokal untuk seluruh mata pelajaran.
 * Tidak memakai Gemini, API key, UrlFetchApp, atau layanan eksternal.
 * Hanya merangkum pola kompetensi yang dikenali dengan aman. Deskripsi yang
 * tidak dikenali dipertahankan agar bot tidak mengarang atau menghilangkan makna.
 */
function summarizeTpDescriptionsLocally_(descriptions) {
  const items = (descriptions || []).map(function (value) {
    return String(value || '').trim().replace(/[.!?]+$/, '').replace(/\s+/g, ' ').trim();
  }).filter(Boolean);
  if (items.length <= 1) return items[0] || '';

  const rules = [
    {
      key: 'dokumen',
      test: /\b(dokumen|pengolah kata|teks digital|surat resmi)\b/i,
      verbs: /\b(membuat|memformat|menyunting|mengedit|mencetak|mengelola|mengolah|menyusun)\b/i,
      phrase: 'mengolah dokumen teks'
    },
    {
      key: 'presentasi',
      test: /\b(presentasi|slide|paparan)\b/i,
      verbs: /\b(merancang|membuat|menyusun|menyajikan|mengembangkan|mengedit)\b/i,
      phrase: 'merancang dan menyajikan materi presentasi'
    },
    {
      key: 'pemrograman',
      test: /\b(pemrograman|program|perangkat lunak|aplikasi|kode program|algoritma)\b/i,
      verbs: /\b(merancang|membuat|menulis|mengembangkan|menguji|memperbaiki|menyunting|mengimplementasikan)\b/i,
      phrase: 'merancang dan mengembangkan program atau aplikasi'
    },
    {
      key: 'jaringan',
      test: /\b(jaringan komputer|jaringan|server|router|topologi)\b/i,
      verbs: /\b(merancang|membangun|mengonfigurasi|mengkonfigurasi|memasang|mengelola|memelihara|menguji)\b/i,
      phrase: 'merancang, mengonfigurasi, dan mengelola jaringan komputer'
    },
    {
      key: 'data',
      test: /\b(data|basis data|database|informasi)\b/i,
      verbs: /\b(mengumpulkan|memasukkan|mengolah|menganalisis|menyimpan|menyajikan|mengelola)\b/i,
      phrase: 'mengolah dan menyajikan data atau informasi'
    },
    {
      key: 'desain_visual',
      test: /\b(desain grafis|desain visual|gambar digital|ilustrasi|grafis)\b/i,
      verbs: /\b(merancang|membuat|menggambar|mengedit|mengolah|menyusun)\b/i,
      phrase: 'merancang dan mengolah karya visual'
    },
    {
      key: 'perangkat_keras',
      test: /\b(perangkat keras|hardware|komponen komputer|komputer)\b/i,
      verbs: /\b(mengidentifikasi|merakit|memasang|menguji|memperbaiki|merawat|memelihara)\b/i,
      phrase: 'mengenali, merakit, dan merawat perangkat komputer'
    }
  ];

  const recognized = [];
  const unrecognized = [];
  items.forEach(function (item) {
    const matches = rules.filter(function (rule) {
      return rule.test.test(item) && rule.verbs.test(item);
    });
    // Jika satu TP memuat beberapa ranah, jangan dipaksa menjadi satu kategori.
    if (matches.length === 1) {
      if (recognized.indexOf(matches[0].key) === -1) {
        recognized.push(matches[0].key);
      }
    } else {
      unrecognized.push(item);
    }
  });

  const phrases = recognized.map(function (key) {
    const rule = rules.filter(function (candidate) { return candidate.key === key; })[0];
    return rule ? rule.phrase : '';
  }).filter(Boolean);

  // Deskripsi yang belum dikenali tetap dipertahankan secara utuh.
  unrecognized.forEach(function (item) {
    const normalized = item.toLowerCase();
    const duplicate = unrecognized.some(function (other) {
      return other !== item && other.toLowerCase() === normalized;
    });
    if (!duplicate && phrases.indexOf(item) === -1) phrases.push(item);
  });

  const unique = [];
  phrases.forEach(function (phrase) {
    if (phrase && unique.indexOf(phrase) === -1) unique.push(phrase);
  });

  if (!unique.length) return '';

  // Jika ada TP yang belum dikenali, pertahankan kalimat aslinya dan pisahkan
  // sebagai kalimat utuh agar tidak merusak makna atau tata bahasanya.
  if (unrecognized.length) {
    return unique.map(function (phrase) {
      return phrase.replace(/[.!?]+$/, '').trim();
    }).filter(Boolean).join('. ');
  }

  // Untuk frasa kompetensi yang dikenali, gunakan penghubung alami tanpa titik koma.
  if (unique.length === 1) return unique[0];
  if (unique.length === 2) return unique[0] + ' serta ' + unique[1];
  return unique.slice(0, -1).join(', ') + ', serta ' + unique[unique.length - 1];
}

/**
 * Pengujian mandiri bot lokal. Jalankan testLocalTpSummary() dari Apps Script.
 */
function testLocalTpSummary() {
  const tests = [
    {
      name: 'Dokumen dan presentasi',
      descriptions: [
        'Membuat, memformat, menyunting, dan mencetak dokumen teks secara rapi dan terstruktur sesuai kebutuhan administrasi atau akademik.',
        'Merancang, menyusun, dan menyajikan materi presentasi yang informatif, terstruktur, dan menarik secara visual.'
      ]
    },
    {
      name: 'Beberapa TP satu ranah',
      descriptions: [
        'Membuat dokumen teks dengan format yang sesuai.',
        'Menyunting dan mencetak dokumen teks secara rapi.',
        'Mengelola dokumen untuk kebutuhan administrasi.'
      ]
    },
    {
      name: 'Ranah kompetensi berbeda',
      descriptions: [
        'Membuat dan menguji program aplikasi sederhana.',
        'Mengonfigurasi jaringan komputer sesuai kebutuhan.'
      ]
    },
    {
      name: 'Mapel/kompetensi yang belum dikenali',
      descriptions: [
        'Menganalisis hubungan antarbesaran dalam gerak lurus.',
        'Menyelesaikan permasalahan menggunakan konsep persamaan matematika.'
      ]
    }
  ];

  console.log('Memulai pengujian bot perangkuman TP lokal untuk ' + tests.length + ' kondisi.');
  tests.forEach(function (test) {
    const result = summarizeTpDescriptionsLocally_(test.descriptions);
    console.log('UJI: ' + test.name);
    console.log('HASIL: ' + result);
  });
}
function mergeSourceAchievementDescriptions_(sourceItems) {
  const mastery = [];
  const guidance = [];
  function addUnique(target, raw) {
    String(raw || '').split('\n').forEach(function (line) {
      const value = line.trim();
      if (value && value !== '—' && target.indexOf(value) === -1) target.push(value);
    });
  }
  sourceItems.forEach(function (item) {
    addUnique(mastery, item.grade.masteryDescription);
    addUnique(guidance, item.grade.guidanceDescription);
  });
  return [
    mastery.length ? mastery.join('\n') : '',
    guidance.length ? guidance.join('\n') : ''
  ].filter(Boolean).join('\n\n');
}

function buildMergedReportItem_(definition, sourceSubjects, sourceItems, studentId, term) {
  if (sourceItems.length !== sourceSubjects.length) return null;
  const components = sourceItems.map(function (item) { return getGradeComponents_(item.grade); });
  if (components.some(function (value) { return !value; })) return null;
  const componentMean = function (key) {
    return components.reduce(function (sum, value) { return sum + value[key]; }, 0) / components.length;
  };
  const formative = componentMean('formative');
  const summative = componentMean('summative');
  const asts = componentMean('asat');
  const asas = componentMean('asas');
  const finalScore = calculateFinalScore_(formative, summative, asts, asas);
  const subject = {
    subjectId: 'MERGED_' + definition.id,
    code: definition.id,
    subjectName: definition.name,
    subjectGroup: definition.subjectGroup,
    subjectType: 'WAJIB',
    isMerged: true
  };
  const grade = {
    gradeId: 'MERGED_' + definition.id + '_' + studentId + '_' + term.academicYear + '_' + term.semester,
    status: 'FINAL',
    formativeAverage: roundNumber_(formative, 2),
    summativeAverage: roundNumber_(summative, 2),
    asatScore: roundNumber_(asts, 2),
    asasScore: roundNumber_(asas, 2),
    finalScore: roundNumber_(finalScore, 2),
    achievementDescription: mergeSourceAchievementDescriptions_(sourceItems),
    descriptionSource: 'AUTO',
    isMerged: true,
    sourceSubjectIds: sourceSubjects.map(function (source) { return source.subjectId; })
  };
  return { grade: grade, subject: subject };
}

function buildStudentReport_(studentId, classId, term, owned, teacherPreviewOptions) {
  const reportTps = getRows_('TujuanPembelajaran');
  const reportTpAchievements = getRows_('CapaianTP');
  const classRecord = owned.classRecord;
  const teacherPreviewSubjectId = teacherPreviewOptions ? String(teacherPreviewOptions.subjectId || '') : '';
  const allStudentTermGrades = getRows_('Nilai').filter(function (row) {
    return String(row.studentId) === studentId && String(row.classId) === classId &&
      String(row.academicYear || '').trim() === term.academicYear && String(row.semester || '').trim().toUpperCase() === term.semester &&
      (!teacherPreviewSubjectId || String(row.subjectId) === teacherPreviewSubjectId);
  });
  // Guru tetap dapat melihat baris mapelnya saat belum ada nilai yang disimpan,
  // termasuk capaian TP yang sudah diisi lebih dahulu.
  if (teacherPreviewSubjectId && !allStudentTermGrades.length) {
    allStudentTermGrades.push({
      gradeId: 'PREVIEW_' + studentId + '_' + teacherPreviewSubjectId,
      studentId: studentId,
      subjectId: teacherPreviewSubjectId,
      classId: classId,
      teacherId: String(teacherPreviewOptions.teacherId || ''),
      academicYear: term.academicYear,
      semester: term.semester,
      formativeScores: '[]',
      summativeScores: '[]',
      formativeAverage: '',
      summativeAverage: '',
      finalScore: '',
      achievementDescription: '',
      descriptionSource: 'AUTO',
      status: 'NOT_STARTED'
    });
  }
  const reportGradeKeys = Object.create(null);
  allStudentTermGrades.forEach(function (row) {
    const key = String(row.subjectId || '').trim();
    if (!key) throw apiError_('DATA_INCONSISTENT', 'Rapor tidak dapat dibuat karena ditemukan nilai tanpa ID mata pelajaran. Periksa sheet Nilai.');
    if (reportGradeKeys[key]) throw apiError_('DATA_INCONSISTENT', 'Rapor tidak dapat dibuat karena ditemukan nilai ganda untuk siswa ini pada mata pelajaran yang sama. Periksa sheet Nilai.');
    reportGradeKeys[key] = true;
  });

  const subjectRows = getRows_('Mapel');
  // Preview Guru hanya menampilkan mapel penugasannya, bukan kelompok mapel gabungan.
  const mergedDefinitions = teacherPreviewSubjectId ? [] : getMergedSubjectDefinitionsForClass_(classRecord);
  // Validasi kelompok gabungan hanya bila siswa memiliki nilai FINAL pada salah satu sumbernya.
  // Dengan begitu, preview mapel lain (misalnya Informatika) tidak terblokir oleh master PIPAS
  // ketika siswa tersebut belum memiliki nilai Kimia/Fisika yang masuk ke rapor.
  const finalGradeSubjectIds = Object.create(null);
  allStudentTermGrades.forEach(function (row) {
    if (String(row.status || '').toUpperCase() === 'FINAL') {
      finalGradeSubjectIds[String(row.subjectId || '').trim()] = true;
    }
  });
  const resolvedMergedGroups = [];
  mergedDefinitions.forEach(function (definition) {
    const hasFinalSourceGrade = definition.sources.some(function (source) {
      return getMergedSourceCandidates_(source, classRecord, subjectRows).some(function (subject) {
        return Boolean(finalGradeSubjectIds[String(subject.subjectId || '').trim()]);
      });
    });
    if (!hasFinalSourceGrade) return;
    resolvedMergedGroups.push({
      definition: definition,
      sources: resolveMergedSourceSubjects_(definition, classRecord, subjectRows)
    });
  });
  const mergedSourceIds = Object.create(null);
  resolvedMergedGroups.forEach(function (group) {
    group.sources.forEach(function (subject) {
      const subjectId = String(subject.subjectId || '').trim();
      if (mergedSourceIds[subjectId]) {
        throw apiError_('DATA_INCONSISTENT', 'Satu mata pelajaran sumber terpetakan ke lebih dari satu kelompok rapor gabungan. Periksa definisi kelompok mapel kelas X.');
      }
      mergedSourceIds[subjectId] = true;
    });
  });

  const sourceReportItems = allStudentTermGrades.filter(function (row) {
    return teacherPreviewSubjectId
      ? String(row.subjectId || '') === teacherPreviewSubjectId
      : String(row.status || '').toUpperCase() === 'FINAL';
  }).map(function (grade) {
    const subject = findUniqueEntityById_('Mapel', grade.subjectId);
    const gradeAssignments = getReferenceRows_('Pengampu').filter(function (assignment) {
      return String(assignment.teacherId) === String(grade.teacherId) && String(assignment.subjectId) === String(grade.subjectId) &&
        String(assignment.academicYear) === term.academicYear && String(assignment.semester) === term.semester &&
        (String(assignment.classId) === String(classId) || (Boolean(electiveGroupById_(assignment.classId)) && isElectiveParticipant_(assignment.classId, studentId)));
    });
    if (gradeAssignments.length > 1) {
      throw apiError_('DATA_INCONSISTENT', 'Rapor tidak dapat dibuat karena penugasan guru untuk mata pelajaran ini terduplikasi. Periksa sheet Pengampu.');
    }
    const gradeAssignment = gradeAssignments[0] || null;
    const tpClassId = gradeAssignment ? String(gradeAssignment.classId) : String(classId);
    const tpRows = reportTps.filter(function (tp) {
      return String(tp.teacherId) === String(grade.teacherId) && String(tp.subjectId) === String(grade.subjectId) &&
        String(tp.classId) === tpClassId && String(tp.academicYear) === term.academicYear &&
        String(tp.semester) === term.semester && toBoolean_(tp.isActive);
    }).sort(function (a, b) { return Number(a.sequence) - Number(b.sequence); });
    const kkm = subject.kkm === '' || subject.kkm === null || subject.kkm === undefined
      ? null : asFiniteNumber_(subject.kkm, 'KKM mata pelajaran ' + subject.subjectName, 0, 100);
    if (tpRows.length && kkm === null) {
      throw apiError_('DATA_INCONSISTENT', 'KKM untuk mata pelajaran ' + subject.subjectName + ' belum diatur. Administrator harus mengisi KKM pada data Mapel sebelum rapor dapat dibuat.');
    }
    const masteryCandidates = [];
    const guidanceCandidates = [];
    // TP N dipetakan otomatis ke Formatif N. Rapor hanya mengambil satu TP
    // terbaik yang memenuhi KKM dan satu TP terendah yang belum memenuhi KKM.
    const tpFormativeScores = gradeAssignment ? getStudentTpFormativeScores_(gradeAssignment, studentId, term) : null;
    tpRows.forEach(function (tp) {
      const matchingAchievements = reportTpAchievements.filter(function (item) {
        return String(item.tpId) === String(tp.tpId) && String(item.studentId) === String(studentId) &&
          String(item.assignmentId) === String(tp.assignmentId) &&
          String(item.teacherId) === String(tp.teacherId) && String(item.subjectId) === String(tp.subjectId) &&
          String(item.classId) === String(tp.classId) &&
          String(item.academicYear) === String(tp.academicYear) && String(item.semester) === String(tp.semester);
      });
      if (matchingAchievements.length > 1) {
        throw apiError_('DATA_INCONSISTENT', 'Rapor tidak dapat dibuat karena ditemukan capaian TP ganda untuk siswa ini. Periksa sheet CapaianTP.');
      }
      const achievement = matchingAchievements[0] || null;
      const sequenceIndex = Math.max(0, Number(tp.sequence) - 1);
      const formativeValue = tpFormativeScores && tpFormativeScores[sequenceIndex] !== undefined
        ? tpFormativeScores[sequenceIndex]
        : (achievement ? achievement.score : '');
      const average = formativeValue === '' || formativeValue === null || formativeValue === undefined
        ? null : asFiniteNumber_(formativeValue, 'Rata-rata asesmen formatif TP', 0, 100);
      const tpDescription = String(tp.title || '').trim().replace(/[.!?]+$/, '').trim();
      if (average === null || !tpDescription) return;
      const normalizedDescription = tpDescription.charAt(0).toLowerCase() + tpDescription.slice(1);
      const candidate = {
        score: average,
        sequence: Number(tp.sequence) || 0,
        description: normalizedDescription
      };
      if (average >= kkm) masteryCandidates.push(candidate);
      else guidanceCandidates.push(candidate);
    });
    masteryCandidates.sort(function (a, b) {
      return b.score - a.score || a.sequence - b.sequence;
    });
    guidanceCandidates.sort(function (a, b) {
      return a.score - b.score || a.sequence - b.sequence;
    });
    const masteryDescriptions = [];
    if (masteryCandidates.length) {
      const highestMasteryScore = masteryCandidates[0].score;
      const highestMasteryTpDescriptions = masteryCandidates
        .filter(function (candidate) { return candidate.score === highestMasteryScore; })
        .map(function (candidate) { return candidate.description; });
      const joinedMasteryTpDescriptions = summarizeTpDescriptionsLocally_(highestMasteryTpDescriptions);
      const masteryPrefix = highestMasteryScore <= 80
        ? 'Menunjukkan penguasaan yang baik dalam '
        : 'Menunjukkan penguasaan yang sangat baik dalam ';
      masteryDescriptions.push(masteryPrefix + joinedMasteryTpDescriptions + '.');
    }
    const guidanceDescriptions = guidanceCandidates.length
      ? ['Perlu bimbingan dalam ' + guidanceCandidates[0].description + '.'] : [];

    const assessment = getAssessmentScores_(studentId, grade.subjectId, classId, term);
    if (assessment && String(assessment.teacherId || '') !== String(grade.teacherId || '')) {
      throw apiError_('DATA_INCONSISTENT', 'Data ASTS/ASAS tidak cocok dengan guru pemilik nilai sumber. Periksa sheet NilaiAsesmen.');
    }
    const publicGrade = publicGrade_(grade);
    publicGrade.asatScore = assessment ? assessment.asatScore : '';
    publicGrade.asasScore = assessment ? assessment.asasScore : '';
    const components = getGradeComponents_(publicGrade);
    if (components) {
      publicGrade.finalScore = roundNumber_(calculateFinalScore_(components.formative, components.summative, components.asat, components.asas), 2);
    } else if (publicGrade.finalScore !== '' && publicGrade.finalScore !== null && publicGrade.finalScore !== undefined) {
      publicGrade.finalScore = roundNumber_(Number(publicGrade.finalScore), 2);
    }
    const manualDescription = String(publicGrade.achievementDescription || '').trim();
    publicGrade.masteryDescription = masteryDescriptions.length ? masteryDescriptions.join('\n') : '—';
    publicGrade.guidanceDescription = guidanceDescriptions.length ? guidanceDescriptions.join('\n') : '—';
    publicGrade.manualAchievementDescription = manualDescription;
    publicGrade.achievementDescription = [
      masteryDescriptions.length ? publicGrade.masteryDescription : '',
      guidanceDescriptions.length ? publicGrade.guidanceDescription : ''
    ].filter(Boolean).join('\n\n');
    return { grade: publicGrade, subject: subject };
  });

  const reportItemsBySubjectId = Object.create(null);
  sourceReportItems.forEach(function (item) {
    reportItemsBySubjectId[String(item.subject.subjectId)] = item;
  });
  const grades = teacherPreviewSubjectId
    ? sourceReportItems.filter(function (item) {
        return String(item.subject.subjectId || '') === teacherPreviewSubjectId;
      })
    : sourceReportItems.filter(function (item) {
        return !mergedSourceIds[String(item.subject.subjectId)];
      });
  if (!teacherPreviewSubjectId) resolvedMergedGroups.forEach(function (group) {
    const sourceItems = group.sources.map(function (subject) {
      return reportItemsBySubjectId[String(subject.subjectId)];
    }).filter(Boolean);
    const mergedItem = buildMergedReportItem_(group.definition, group.sources, sourceItems, studentId, term);
    if (mergedItem) grades.push(mergedItem);
  });

  const reportGroupOrder = function (subject) {
    if (!subject) return 99;
    const group = String(subject.subjectGroup || '').toUpperCase();
    if (group === 'UMUM') return 0;
    if (group === 'KEJURUAN' || group === 'DASAR_PROGRAM_KEAHLIAN' || group === 'KONSENTRASI_KEAHLIAN') return 1;
    if (group === 'PILIHAN' || String(subject.subjectType || '').toUpperCase() === 'PILIHAN') return 2;
    if (group === 'MUATAN_LOKAL') return 3;
    return 99;
  };
  grades.sort(function (left, right) {
    const leftGroup = reportGroupOrder(left.subject);
    const rightGroup = reportGroupOrder(right.subject);
    if (leftGroup !== rightGroup) return leftGroup - rightGroup;
    return String(left.subject ? left.subject.subjectName : '').localeCompare(String(right.subject ? right.subject.subjectName : ''));
  });
  const matchingAttendance = getRows_('Absensi').filter(function (row) {
    return String(row.studentId) === studentId && String(row.classId) === classId &&
      String(row.academicYear || '').trim() === term.academicYear && String(row.semester || '').trim().toUpperCase() === term.semester;
  });
  if (matchingAttendance.length > 1) {
    throw apiError_('DATA_INCONSISTENT', 'Rapor tidak dapat dibuat karena ditemukan data absensi ganda untuk siswa ini. Periksa sheet Absensi.');
  }
  const attendance = matchingAttendance[0] || { sakitDays: 0, izinDays: 0, alphaDays: 0 };
  const extracurriculars = getRows_('Ekskul').filter(function (row) {
    return String(row.studentId) === studentId && String(row.classId) === classId && String(row.academicYear || '').trim() === term.academicYear && String(row.semester || '').trim().toUpperCase() === term.semester;
  });
  const savedP5Themes = homeroomP5ThemeListFromValue_(getSettingsObject_()[homeroomP5ThemeSettingKey_(classId, term)] || '');
  const p5Records = getRows_('P5').filter(function (row) {
    return String(row.studentId) === studentId && String(row.classId) === classId && String(row.academicYear || '').trim() === term.academicYear && String(row.semester || '').trim().toUpperCase() === term.semester;
  }).map(function (row) {
    return String(row.theme || '').trim() ? row : Object.assign({}, row, { theme: savedP5Themes[0] || '' });
  });
  const matchingNotes = getRows_('CatatanWali').filter(function (row) {
    return String(row.studentId) === studentId && String(row.classId) === classId &&
      String(row.academicYear || '').trim() === term.academicYear && String(row.semester || '').trim().toUpperCase() === term.semester;
  });
  if (matchingNotes.length > 1) {
    throw apiError_('DATA_INCONSISTENT', 'Rapor tidak dapat dibuat karena ditemukan catatan wali kelas ganda untuk siswa ini. Periksa sheet CatatanWali.');
  }
  const note = matchingNotes[0] || null;
  let pklReport = null;
  const pklApplicable = !teacherPreviewSubjectId &&
    String(classRecord.tingkat || '').toUpperCase() === 'XII' &&
    String(term.semester || '').toUpperCase() === 'GANJIL';
  if (pklApplicable) {
    const pklRows = getRows_('PenilaianPKL').filter(function (row) {
      return String(row.studentId || '').trim() === studentId &&
        String(row.classId || '').trim() === classId &&
        String(row.academicYear || '').trim() === String(term.academicYear).trim() &&
        String(row.semester || '').trim() === 'GANJIL';
    });
    if (pklRows.length > 1) {
      throw apiError_('DATA_INCONSISTENT', 'Rapor tidak dapat dibuat karena ditemukan lebih dari satu penilaian PKL untuk siswa ini. Periksa sheet PenilaianPKL.');
    }
    if (pklRows.length) {
      pklReport = Object.assign({}, pklRows[0], { applicable: true });
      delete pklReport._rowNumber;
    } else {
      pklReport = { applicable: true, nilaiAkhir: '', predikat: '' };
    }
  }
  const major = findUniqueEntityById_('Jurusan', owned.classRecord.jurusanId);
  const reportSettings = getSettingsObject_();
  const homeroomUser = owned.classRecord.homeroomTeacherId ? findUniqueUserByField_('userId', owned.classRecord.homeroomTeacherId) : null;
  const homeroomProfile = homeroomUser ? getHomeroomProfile_(homeroomUser) : { idType: 'NIP', idNumber: '' };
  return {
    term: term,
    school: {
      schoolName: reportSettings.schoolName || APP.NAME,
      schoolAddress: reportSettings.schoolAddress || '',
      principalName: reportSettings.principalName || '',
      principalNip: reportSettings.principalNip || '',
      schoolLogoUrl: reportSettings.schoolLogoUrl || '',
      city: reportSettings.city || '',
      reportDate: reportSettings.reportDate || reportSettings.reportMonthYear || '',
      parentResponse: reportSettings.parentResponse || '',
      principalIdType: reportSettings.principalIdType || 'NIP',
      principalId: reportSettings.principalId || reportSettings.principalNip || ''
    },
    student: owned.student,
    class: Object.assign({}, owned.classRecord, { jurusanName: major ? major.name : '' }),
    grades: grades,
    teacherPreview: Boolean(teacherPreviewSubjectId),
    attendance: attendance,
    extracurriculars: extracurriculars,
    p5: p5Records,
    pkl: pklReport,
    homeroomNote: note ? note.note : '',
    homeroomTeacher: homeroomUser ? Object.assign({}, publicUser_(homeroomUser), homeroomProfile, { nip: homeroomProfile.idNumber }) : { fullName: '', idType: 'NIP', idNumber: '', nip: '' }
  };
}
function seedDummyData() {
  setupApp();
  const result = withWriteLock_(function () {
    if (getRows_('Users').length > 0) throw new Error('Seed dibatalkan: sheet Users sudah berisi akun.');

    const adminPassword = randomToken_().slice(0, 16) + 'aA7!';
    const teacherPassword = randomToken_().slice(0, 16) + 'bB8!';
    const homeroomPassword = randomToken_().slice(0, 16) + 'cC9!';
    const now = nowIso_();

    const admin = createSeedUser_('admin', 'Administrator Sekolah', ['ADMIN'], adminPassword, now);
    const teacher = createSeedUser_('guru.rpl', 'Guru Produktif RPL', ['GURU_MAPEL'], teacherPassword, now);
    const homeroom = createSeedUser_('wali.rpl', 'Wali Kelas X RPL 1', ['WALI_KELAS'], homeroomPassword, now);
    appendRecords_('Users', [admin, teacher, homeroom]);

    const majorRpl = { jurusanId: makeId_(), code: 'RPL', name: 'Rekayasa Perangkat Lunak', isActive: true, createdAt: now, updatedAt: now };
    const majorTkr = { jurusanId: makeId_(), code: 'TKR', name: 'Teknik Kendaraan Ringan', isActive: true, createdAt: now, updatedAt: now };
    const majorTpm = { jurusanId: makeId_(), code: 'TPM', name: 'Teknik Pemesinan', isActive: true, createdAt: now, updatedAt: now };
    appendRecords_('Jurusan', [majorRpl, majorTkr, majorTpm]);

    const classRpl = { classId: makeId_(), className: 'X RPL 1', jurusanId: majorRpl.jurusanId, tingkat: 'X', academicYear: '2026/2027', homeroomTeacherId: homeroom.userId, isActive: true, createdAt: now, updatedAt: now };
    const classTkr = { classId: makeId_(), className: 'XI TKR 1', jurusanId: majorTkr.jurusanId, tingkat: 'XI', academicYear: '2026/2027', homeroomTeacherId: '', isActive: true, createdAt: now, updatedAt: now };
    const classTpm = { classId: makeId_(), className: 'XII TPM 1', jurusanId: majorTpm.jurusanId, tingkat: 'XII', academicYear: '2026/2027', homeroomTeacherId: '', isActive: true, createdAt: now, updatedAt: now };
    appendRecords_('Kelas', [classRpl, classTkr, classTpm]);

    const students = [
      seedStudent_('DUMMY-001', 'Siswa Contoh Satu', classRpl.classId, now),
      seedStudent_('DUMMY-002', 'Siswa Contoh Dua', classRpl.classId, now),
      seedStudent_('DUMMY-003', 'Siswa Contoh Tiga', classRpl.classId, now),
      seedStudent_('DUMMY-004', 'Siswa Contoh Empat', classTkr.classId, now),
      seedStudent_('DUMMY-005', 'Siswa Contoh Lima', classTpm.classId, now)
    ];
    appendRecords_('Siswa', students);

    const subjectGeneral = { subjectId: makeId_(), code: 'INF-UM', subjectName: 'Informatika', subjectGroup: 'UMUM', jurusanId: '', formativeWeight: 40, summativeWeight: 60, isActive: true, createdAt: now, updatedAt: now };
    const subjectBase = { subjectId: makeId_(), code: 'DP-RPL', subjectName: 'Dasar Pemrograman', subjectGroup: 'DASAR_PROGRAM_KEAHLIAN', jurusanId: majorRpl.jurusanId, formativeWeight: 40, summativeWeight: 60, isActive: true, createdAt: now, updatedAt: now };
    const subjectFocus = { subjectId: makeId_(), code: 'PW-RPL', subjectName: 'Pemrograman Web', subjectGroup: 'KONSENTRASI_KEAHLIAN', jurusanId: majorRpl.jurusanId, formativeWeight: 40, summativeWeight: 60, isActive: true, createdAt: now, updatedAt: now };
    appendRecords_('Mapel', [subjectGeneral, subjectBase, subjectFocus]);

    appendRecords_('Pengampu', [{ assignmentId: makeId_(), teacherId: teacher.userId, subjectId: subjectFocus.subjectId,
      classId: classRpl.classId, academicYear: '2026/2027', semester: 'GANJIL', createdAt: now, createdBy: admin.userId }]);

    const templates = [
      { minScore: 0, maxScore: 59, description: 'Memerlukan pendampingan untuk memahami konsep dasar {subjectName} dan menerapkannya dalam tugas pembelajaran.' },
      { minScore: 60, maxScore: 74, description: 'Mulai memahami konsep {subjectName}; perlu meningkatkan ketepatan dan kemandirian dalam penerapannya.' },
      { minScore: 75, maxScore: 89, description: 'Menunjukkan pemahaman yang baik pada {subjectName} dan mampu menerapkannya dalam sebagian besar tugas.' },
      { minScore: 90, maxScore: 100, description: 'Menunjukkan penguasaan sangat baik pada {subjectName} serta mampu menerapkan konsep secara mandiri dan konsisten.' }
    ].map(function (item) {
      return { templateId: makeId_(), subjectId: '', subjectGroup: 'ALL', minScore: item.minScore, maxScore: item.maxScore,
        description: item.description, isActive: true, createdAt: now, updatedAt: now };
    });
    appendRecords_('TemplateCP', templates);

    addLog_(null, 'SEED_DUMMY_DATA', 'SYSTEM', '', { accountCount: 3, studentCount: students.length });
    const credentials = [
      { username: 'admin', password: adminPassword, role: 'ADMIN' },
      { username: 'guru.rpl', password: teacherPassword, role: 'GURU_MAPEL' },
      { username: 'wali.rpl', password: homeroomPassword, role: 'WALI_KELAS' }
    ];
    return { seeded: true, userCount: 3, studentCount: students.length, credentials: credentials };
  });
  const credentialLines = result.credentials.map(function (item) {
    return item.role + ' | ' + item.username + ' | ' + item.password;
  }).join('\n');
  try {
    SpreadsheetApp.getUi().alert('Akun dummy dibuat. Simpan password ini sekarang; password tidak disimpan plaintext di sheet.\n\n' + credentialLines);
  } catch (error) {
    console.log('Akun dummy dibuat. Ambil password dari hasil eksekusi fungsi seedDummyData sekarang.');
  }
  return result;
}

/**
 * Buat akun Admin pertama tanpa menambahkan data dummy.
 * Isi Script Properties INITIAL_ADMIN_USERNAME, INITIAL_ADMIN_NAME (opsional),
 * dan INITIAL_ADMIN_PASSWORD, lalu jalankan fungsi ini manual dari editor.
 * Password property dihapus setelah akun berhasil dibuat.
 */
function createInitialAdminFromProperties() {
  setupApp();
  const properties = PropertiesService.getScriptProperties();
  const username = String(properties.getProperty('INITIAL_ADMIN_USERNAME') || 'admin').trim().toLowerCase();
  const fullName = String(properties.getProperty('INITIAL_ADMIN_NAME') || 'Administrator Sekolah').trim();
  const password = String(properties.getProperty('INITIAL_ADMIN_PASSWORD') || '');

  if (!/^[a-z0-9._-]{3,60}$/.test(username)) {
    throw new Error('Username Admin harus 3-60 karakter: huruf kecil, angka, titik, garis bawah, atau tanda hubung.');
  }
  validatePassword_(password);

  const result = withWriteLock_(function () {
    const users = getRows_('Users');
    const hasActiveAdmin = users.some(function (item) {
      return toBoolean_(item.isActive) && parseJsonArray_(item.roles).indexOf('ADMIN') !== -1;
    });
    if (hasActiveAdmin) {
      throw new Error('Akun Admin aktif sudah ada. Pembuatan Admin awal dibatalkan.');
    }
    if (users.some(function (item) { return String(item.username || '').toLowerCase() === username; })) {
      throw new Error('Username sudah digunakan. Ubah INITIAL_ADMIN_USERNAME di Script Properties.');
    }

    const now = nowIso_();
    const record = Object.assign({
      userId: makeId_(),
      username: username,
      fullName: fullName || 'Administrator Sekolah',
      roles: JSON.stringify(['ADMIN']),
      isActive: true,
      mustChangePassword: true,
      createdAt: now,
      updatedAt: now
    }, createPasswordCredentials_(password));

    appendRecords_('Users', [record]);
    addLog_(null, 'BOOTSTRAP_ADMIN', 'Users', record.userId, { username: username });
    return { created: true, username: username, role: 'ADMIN', mustChangePassword: true };
  });

  // Hapus rahasia setelah sukses; password tidak dikembalikan atau dicatat ke log.
  properties.deleteProperty('INITIAL_ADMIN_PASSWORD');
  properties.deleteProperty('INITIAL_ADMIN_USERNAME');
  properties.deleteProperty('INITIAL_ADMIN_NAME');
  return result;
}

/**
 * Seed satu akun Admin saja (tanpa siswa/kelas/mapel dummy).
 * Password dibuat acak, ditampilkan satu kali lewat dialog spreadsheet
 * atau Execution log. Sheet Users harus kosong.
 */
function seedAdminOnly() {
  setupApp();
  const result = withWriteLock_(function () {
    const users = getRows_('Users');
    if (users.length > 0) {
      throw new Error('Seed Admin dibatalkan: sheet Users tidak kosong. Jangan menimpa akun yang sudah ada.');
    }
    const password = randomToken_().slice(0, 20) + 'aA7!';
    const now = nowIso_();
    const admin = createSeedUser_('admin', 'Administrator Sekolah', ['ADMIN'], password, now);
    appendRecords_('Users', [admin]);
    addLog_(null, 'SEED_INITIAL_ADMIN', 'Users', admin.userId, { username: 'admin' });
    return { username: 'admin', password: password, role: 'ADMIN' };
  });

  const message = 'Akun Admin berhasil dibuat. Simpan password ini sekarang; password tidak disimpan dalam bentuk asli di Google Sheets.\\n\\nUsername: ' +
    result.username + '\\nPassword: ' + result.password;
  try {
    SpreadsheetApp.getUi().alert(message);
  } catch (error) {
    console.log(message);
  }
  return { created: true, username: result.username, role: result.role, note: 'Ambil password satu kali dari dialog atau Execution log.' };
}

/**
 * Seed akun saja: hanya menulis ke sheet Users.
 * Tidak membuat/mengubah data Jurusan, Kelas, Siswa, Mapel, Pengampu, atau sheet lain.
 * Jalankan manual satu kali dari editor Apps Script. Password acak ditampilkan satu kali.
 */
function seedUsersOnly() {
  setupApp();
  const result = withWriteLock_(function () {
    if (getRows_('Users').length > 0) {
      throw new Error('Seed dibatalkan: sheet Users sudah berisi akun. Kosongkan hanya jika yakin ini database uji, atau gunakan reset password.');
    }

    const adminPassword = randomToken_().slice(0, 16) + 'aA7!';
    const teacherPassword = randomToken_().slice(0, 16) + 'bB8!';
    const homeroomPassword = randomToken_().slice(0, 16) + 'cC9!';
    const now = nowIso_();

    const accounts = [
      createSeedUser_('admin', 'Administrator Sekolah', ['ADMIN'], adminPassword, now),
      createSeedUser_('guru.rpl', 'Guru Produktif RPL', ['GURU_MAPEL'], teacherPassword, now),
      createSeedUser_('wali.rpl', 'Wali Kelas X RPL 1', ['WALI_KELAS'], homeroomPassword, now)
    ];

    appendRecords_('Users', accounts);
    addLog_(null, 'SEED_USERS_ONLY', 'Users', '', { accountCount: accounts.length });

    return {
      seeded: true,
      userCount: accounts.length,
      credentials: [
        { username: 'admin', password: adminPassword, role: 'ADMIN' },
        { username: 'guru.rpl', password: teacherPassword, role: 'GURU_MAPEL' },
        { username: 'wali.rpl', password: homeroomPassword, role: 'WALI_KELAS' }
      ]
    };
  });

  const credentialLines = result.credentials.map(function (item) {
    return item.role + ' | ' + item.username + ' | ' + item.password;
  }).join('\\n');
  try {
    SpreadsheetApp.getUi().alert('Akun dibuat hanya pada sheet Users. Simpan password berikut sekarang; password tidak disimpan plaintext di sheet.\\n\\n' + credentialLines);
  } catch (error) {
    console.log('Akun Users dibuat. Ambil password dari hasil eksekusi seedUsersOnly sekarang.');
  }
  return result;
}

/**
 * Pemulihan akses Admin: buat atau atur ulang akun pada sheet Users saja.
 * Set Script Properties ADMIN_RECOVERY_USERNAME (opsional, default: admin)
 * dan ADMIN_RECOVERY_PASSWORD (password pilihan pengguna, 10-128 karakter).
 * Password di-hash sebelum disimpan dan property rahasia dihapus setelah berhasil.
 */
function setAdminPasswordFromProperties() {
  setupApp();
  const properties = PropertiesService.getScriptProperties();
  const username = String(properties.getProperty('ADMIN_RECOVERY_USERNAME') || 'admin').trim().toLowerCase();
  const password = String(properties.getProperty('ADMIN_RECOVERY_PASSWORD') || '');
  if (!/^[a-z0-9._-]{3,60}$/.test(username)) {
    throw new Error('Username harus 3-60 karakter: huruf kecil, angka, titik, garis bawah, atau tanda hubung.');
  }
  validatePassword_(password);

  const result = withWriteLock_(function () {
    const users = getRows_('Users');
    const existingMatches = users.filter(function (item) {
      return String(item.username || '').trim().toLowerCase() === username;
    });
    if (existingMatches.length > 1) {
      throw apiError_('DATA_INCONSISTENT', 'Pemulihan Admin dibatalkan karena username terduplikasi pada sheet Users. Periksa data akun terlebih dahulu.');
    }
    const existing = existingMatches[0] || null;
    const credentials = createPasswordCredentials_(password);
    const now = nowIso_();

    if (existing) {
      const next = Object.assign({}, existing, credentials, {
        roles: JSON.stringify(['ADMIN']),
        isActive: true,
        updatedAt: now
      });
      writeRecord_('Users', existing._rowNumber, next);
      invalidateReferenceCache_('Users');
      try { addLog_(null, 'ADMIN_PASSWORD_RECOVERY', 'Users', existing.userId, { username: username, action: 'RESET_EXISTING' }); }
      catch (auditError) { invalidateReferenceCache_('Users'); rollbackSingleRecordAfterAuditFailure_('Users', 'userId', next, existing, auditError, 'Pemulihan akun admin'); }
      return { success: true, username: username, action: 'password-reset' };
    }

    const record = Object.assign({
      userId: makeId_(),
      username: username,
      fullName: 'Administrator Sekolah',
      roles: JSON.stringify(['ADMIN']),
      isActive: true,
      mustChangePassword: false,
      createdAt: now,
      updatedAt: now
    }, credentials);
    appendRecords_('Users', [record]);
    invalidateReferenceCache_('Users');
    try { addLog_(null, 'ADMIN_PASSWORD_RECOVERY', 'Users', record.userId, { username: username, action: 'CREATED' }); }
    catch (auditError) { invalidateReferenceCache_('Users'); rollbackSingleRecordAfterAuditFailure_('Users', 'userId', record, null, auditError, 'Pembuatan akun admin darurat'); }
    return { success: true, username: username, action: 'created' };
  });

  properties.deleteProperty('ADMIN_RECOVERY_PASSWORD');
  properties.deleteProperty('ADMIN_RECOVERY_USERNAME');
  return result;
}

function createSeedUser_(username, fullName, roles, password, now) {
  return Object.assign({ userId: makeId_(), username: username, fullName: fullName, roles: JSON.stringify(roles),
    isActive: true, mustChangePassword: true, createdAt: now, updatedAt: now }, createPasswordCredentials_(password));
}

function seedStudent_(nis, fullName, classId, now) {
  return { studentId: makeId_(), nis: nis, nisn: '', fullName: fullName, gender: 'L', birthPlace: '', birthDate: '',
    address: 'Data dummy untuk pengujian', classId: classId, enrollmentYear: '2026', isActive: true, createdAt: now, updatedAt: now };
}
